"use strict";
// Pure logic, no DOM. UMD: module.exports under Node, window.VocabCore in the
// browser. Sections, in order: CONFIG, Text, Progress, Distractors, Selector,
// Round, Storage, Stats.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./words.js"));
  else root.VocabCore = factory(root.VocabWords);
})(typeof self !== "undefined" ? self : this, function (Words) {

  // ------------------------------------------------------------------
  // CONFIG — every tunable number lives here.
  // ------------------------------------------------------------------
  var CONFIG = {
    ROUND_SIZE: 10,          // first-attempt questions per round (retries come on top)
    NEW_PER_ROUND: 3,        // brand-new words introduced per round, at most
    MAX_LEARNING: 12,        // words in progress at once; new ones wait until some are known
    REVIEW_PER_ROUND: 1,     // already-mastered words mixed in for review
    OPTIONS: 4,              // multiple-choice options (1 right + 3 wrong)
    KNOW_STREAK: 2,          // correct first attempts in a row, per direction, to "know" a word
    TYPED_STREAK: 1,         // correct typed answers in a row (after knowing) to master it
    COIN_CHOICE: 1,          // coins for a correct multiple-choice first attempt
    COIN_TYPED: 2,           // coins for a correct typed first attempt
    COIN_PERFECT: 5,         // bonus for a round with every first attempt correct
    COIN_LEARNED: 3,         // bonus each time a word reaches "known" or "mastered"
    ROUNDS_KEPT: 300,        // round history entries kept in storage
    UNREADABLE_COPIES: 5,    // set-aside copies of unreadable saves kept before a start-over is refused
    STORAGE_KEY: "vocab.v1",
    SCHEMA: 1
  };

  var byId = {};
  Words.list.forEach(function (w) { byId[w.id] = w; });

  // A words.js from before pages (a half-finished update can pair it with this
  // file) has no page list. Then every word is practised, and Storage refuses
  // to load or save, so the mismatch can never overwrite saved progress.
  var PAGES_OK = Array.isArray(Words.pages) && Words.pages.indexOf(Words.currentPage) !== -1;
  var PAGES = PAGES_OK ? Words.pages : [];
  var DEFAULT_PAGE = PAGES_OK ? Words.currentPage : 0;

  // ------------------------------------------------------------------
  // Text — answer normalisation for typed English.
  // ------------------------------------------------------------------
  var Text = {
    normalize: function (s) {
      return String(s == null ? "" : s)
        .toLowerCase()
        .replace(/[‘’ʼ]/g, "'")
        .replace(/[.,!?;:"\-\u2010-\u2014]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    },
    // The prompt shows the Hebrew, so another word sharing one of those
    // translations is also a right answer (לאסוף: collect or gather).
    isCorrectTyped: function (word, typed) {
      var t = Text.normalize(typed);
      if (t === Text.normalize(word.en)) return true;
      if ((word.alt || []).some(function (a) { return Text.normalize(a) === t; })) return true;
      var keys = word.he.map(Text.glossKey);
      return Words.list.some(function (o) {
        return Text.normalize(o.en) === t && o.he.some(function (h) { return keys.indexOf(Text.glossKey(h)) !== -1; });
      });
    },
    // Hebrew glosses compared without the "..." / "(...)" decorations.
    glossKey: function (he) {
      return String(he).replace(/\([^)]*\)/g, "").replace(/\.+/g, "").replace(/\s+/g, " ").trim()
        .replace(/ [בלמ]$/, ""); // "לטפל ב..." means the same as "לטפל"
    }
  };

  // ------------------------------------------------------------------
  // Progress — per-word, per-direction streaks. First attempts only:
  // retries never touch progress or coins (math rule I1, carried over).
  // ------------------------------------------------------------------
  var KINDS = ["enHe", "heEn", "typed"];

  function emptyWord() {
    return { enHe: { c: 0, w: 0, s: 0 }, heEn: { c: 0, w: 0, s: 0 }, typed: { c: 0, w: 0, s: 0 }, lastWrongAt: 0, lastAt: 0 };
  }

  var Progress = {
    get: function (state, id) { return state.words[id] || null; },
    // 0 new · 1 learning · 2 known (both directions) · 3 mastered (also typed)
    level: function (state, id) {
      var p = state.words[id];
      if (!p) return 0;
      var known = p.enHe.s >= CONFIG.KNOW_STREAK && p.heEn.s >= CONFIG.KNOW_STREAK;
      if (!known) return 1;
      return p.typed.s >= CONFIG.TYPED_STREAK ? 3 : 2;
    },
    // Which question a word needs next.
    nextKind: function (state, id, typingOn) {
      var p = state.words[id];
      if (!p || p.enHe.s < CONFIG.KNOW_STREAK) return "enHe";
      if (p.heEn.s < CONFIG.KNOW_STREAK) return "heEn";
      if (typingOn && p.typed.s < CONFIG.TYPED_STREAK) return "typed";
      return null; // fully done — Selector picks a review kind
    },
    // Mutates `state` (callers pass Storage.save's clone). Returns the level change.
    record: function (state, id, kind, correct, now) {
      if (KINDS.indexOf(kind) === -1) throw new Error("bad kind " + kind);
      var before = Progress.level(state, id);
      var p = state.words[id] || (state.words[id] = emptyWord());
      var k = p[kind];
      if (correct) { k.c += 1; k.s += 1; }
      else { k.w += 1; k.s = 0; p.lastWrongAt = now; }
      p.lastAt = now;
      return { before: before, after: Progress.level(state, id) };
    }
  };

  // ------------------------------------------------------------------
  // Distractors — wrong options that are plausible but never also right.
  // ------------------------------------------------------------------
  function shuffle(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function linked(groups, id) {
    var out = [];
    groups.forEach(function (g) {
      if (g.indexOf(id) !== -1) g.forEach(function (x) { if (x !== id && out.indexOf(x) === -1) out.push(x); });
    });
    return out;
  }

  var Distractors = {
    // True when `other` must never be offered as a wrong option for `target`:
    // listed as a synonym, or any shared Hebrew gloss, or the same English.
    clashes: function (target, other) {
      if (target.id === other.id) return true;
      if (Text.normalize(target.en) === Text.normalize(other.en)) return true;
      if (linked(Words.avoid, target.id).indexOf(other.id) !== -1) return true;
      var tk = target.he.map(Text.glossKey);
      return other.he.some(function (h) { return tk.indexOf(Text.glossKey(h)) !== -1; });
    },
    // Returns `count` word ids (target excluded): look-alikes first, then the
    // same part of speech, then anything. Displayed texts stay distinct.
    pick: function (targetId, count, rng) {
      var target = byId[targetId];
      var chosen = [];
      var seenText = {};
      seenText[target.en] = true;
      seenText[target.he[0]] = true;
      function tryAdd(w) {
        if (chosen.length >= count || !w || chosen.indexOf(w.id) !== -1) return;
        if (Distractors.clashes(target, w)) return;
        if (chosen.some(function (cid) { return Distractors.clashes(byId[cid], w); })) return;
        if (seenText[w.en] || seenText[w.he[0]]) return;
        seenText[w.en] = true; seenText[w.he[0]] = true;
        chosen.push(w.id);
      }
      shuffle(linked(Words.families, targetId), rng).slice(0, 2).forEach(function (id) { tryAdd(byId[id]); });
      // The target's own page first, so the wrong options are words she is
      // learning now; the other pages only fill a gap.
      var samePage = Words.list.filter(function (w) { return w.page === target.page; });
      shuffle(samePage.filter(function (w) { return w.pos === target.pos; }), rng).forEach(tryAdd);
      shuffle(samePage, rng).forEach(tryAdd);
      shuffle(Words.list, rng).forEach(tryAdd);
      return chosen;
    }
  };

  // ------------------------------------------------------------------
  // Selector — which words go into a round.
  // ------------------------------------------------------------------
  var Selector = {
    // The page being practised: a page number, or 0 for every page. Anything
    // else (a missing or stale setting) means the current page.
    page: function (settings) {
      var p = settings ? settings.page : undefined;
      return p === 0 || PAGES.indexOf(p) !== -1 ? p : DEFAULT_PAGE;
    },
    pageWords: function (settings) {
      var p = Selector.page(settings);
      return Words.list.filter(function (w) { return p === 0 || w.page === p; });
    },
    // "Only marked" counts only where something is marked: on a page with no
    // highlighted words it would otherwise leave nothing to practise.
    markedOnly: function (settings) {
      return !!(settings && settings.onlyMarked) && Selector.pageWords(settings).some(function (w) { return w.marked; });
    },
    pool: function (settings) {
      var only = Selector.markedOnly(settings);
      return Selector.pageWords(settings).filter(function (w) { return !only || w.marked; });
    },
    pickWords: function (state, rng) {
      var settings = state.settings;
      var pool = shuffle(Selector.pool(settings), rng);
      var markedRank = function (w) { return settings.markedFirst && w.marked ? 0 : 1; };
      var learning = [], fresh = [], done = [];
      pool.forEach(function (w) {
        var lv = Progress.level(state, w.id);
        var needs = Progress.nextKind(state, w.id, settings.typing);
        if (lv === 0) fresh.push(w);
        else if (needs) learning.push(w);
        else done.push(w);
      });
      // Learning words: missed the last time first, then the longest-unasked —
      // so every word in progress keeps coming back (ranking by "ever missed"
      // starved never-missed words for dozens of rounds; review 2026-10-29).
      var missedLast = function (w) { var p = state.words[w.id]; return p.lastWrongAt > 0 && p.lastWrongAt === p.lastAt ? 0 : 1; };
      learning.sort(function (a, b) {
        if (missedLast(a) !== missedLast(b)) return missedLast(a) - missedLast(b);
        var pa = state.words[a.id], pb = state.words[b.id];
        if (pa.lastAt !== pb.lastAt) return pa.lastAt - pb.lastAt;
        return markedRank(a) - markedRank(b);
      });
      fresh.sort(function (a, b) { return markedRank(a) - markedRank(b); });
      done.sort(function (a, b) { return state.words[a.id].lastAt - state.words[b.id].lastAt; });

      var size = CONFIG.ROUND_SIZE;
      var picked = [];
      function take(list, n) {
        for (var i = 0; i < list.length && n > 0 && picked.length < size; i++) {
          if (picked.indexOf(list[i]) === -1) { picked.push(list[i]); n--; }
        }
      }
      // A small working set, so each word comes back often enough to stick.
      var room = Math.max(0, CONFIG.MAX_LEARNING - learning.length);
      take(fresh, Math.min(CONFIG.NEW_PER_ROUND, room));
      take(done, CONFIG.REVIEW_PER_ROUND);
      take(learning, size);
      take(fresh, Math.max(0, room - CONFIG.NEW_PER_ROUND)); // first rounds: fill up to the working set
      take(done, size);
      take(fresh, size); // only when nothing else is left to ask
      return shuffle(picked, rng);
    }
  };

  // ------------------------------------------------------------------
  // Round — a list of items; each answered exactly once (idempotent by index).
  // ------------------------------------------------------------------
  function makeItem(state, w, rng, retry) {
    var kind = Progress.nextKind(state, w.id, state.settings.typing);
    if (!kind) {
      var review = state.settings.typing ? ["enHe", "heEn", "typed"] : ["enHe", "heEn"];
      kind = review[Math.floor(rng() * review.length)];
    }
    var item = { wordId: w.id, kind: kind, retry: !!retry, answered: false, correct: null };
    if (kind !== "typed") {
      item.options = shuffle([w.id].concat(Distractors.pick(w.id, CONFIG.OPTIONS - 1, rng)), rng);
    }
    return item;
  }

  var Round = {
    create: function (state, now, rng) {
      var words = Selector.pickWords(state, rng);
      return {
        id: "r" + now.toString(36) + Math.floor(rng() * 1e6).toString(36),
        startedAt: now,
        idx: 0,
        coins: 0,
        items: words.map(function (w) { return makeItem(state, w, rng, false); })
      };
    },
    current: function (round) { return round.items[round.idx] || null; },
    // True when every question in the round belongs to the page being practised.
    fitsPage: function (round, settings) {
      var p = Selector.page(settings);
      return p === 0 || round.items.every(function (i) { return byId[i.wordId] && byId[i.wordId].page === p; });
    },
    // True when leaving `page` selected would throw away an unfinished round.
    wouldDrop: function (state, page) {
      var r = state.active;
      if (!r) return false;
      var s = { page: page };
      return !Round.fitsPage(r, s) && !Round.allAnswered(r);
    },
    allAnswered: function (round) {
      return round.items.length > 0 && round.items.every(function (i) { return i.answered === true; });
    },
    // Closes a round that no longer belongs to the practised page. Its answers
    // are already saved (coins and progress are written per answer); a round
    // with every question answered is finished properly, so its history entry
    // and perfect bonus are not lost. An unfinished one is dropped.
    closeIfOffPage: function (state, now) {
      var r = state.active;
      if (!r || Round.fitsPage(r, state.settings)) return;
      if (Round.allAnswered(r)) Round.finish(state, now);
      else state.active = null;
    },
    setPage: function (state, page, now) {
      state.settings.page = page;
      Round.closeIfOffPage(state, now);
    },
    // Mutates `state` (and state.active). `answer` is a word id (choice) or text (typed).
    answer: function (state, answer, now, rng) {
      var round = state.active;
      var item = round && Round.current(round);
      if (!item || item.answered) return null; // already scored — never twice
      var word = byId[item.wordId];
      var correct = item.kind === "typed" ? Text.isCorrectTyped(word, answer) : answer === word.id;
      item.answered = true;
      item.correct = correct;
      item.given = String(answer);
      var res = { correct: correct, coins: 0, levelUp: null, word: word, kind: item.kind };
      if (!item.retry) {
        var change = Progress.record(state, word.id, item.kind, correct, now);
        if (correct) res.coins += item.kind === "typed" ? CONFIG.COIN_TYPED : CONFIG.COIN_CHOICE;
        if (change.after > change.before && change.after >= 2) {
          res.coins += CONFIG.COIN_LEARNED;
          res.levelUp = change.after;
          (round.levelUps || (round.levelUps = [])).push({ wordId: word.id, level: change.after });
        }
      }
      if (!correct && !item.retry) {
        // Ask it again once at the end of the round, same direction, no coins.
        var again = { wordId: word.id, kind: item.kind, retry: true, answered: false, correct: null };
        if (item.options) again.options = shuffle(item.options, rng);
        round.items.push(again);
      }
      round.coins += res.coins;
      state.coins += res.coins;
      return res;
    },
    advance: function (state) {
      var round = state.active;
      if (round && round.items[round.idx] && round.items[round.idx].answered) round.idx += 1;
      return round ? Round.current(round) : null;
    },
    isOver: function (round) { return !round || round.idx >= round.items.length; },
    // Closes the round into history; perfect bonus once. Idempotent by round id.
    finish: function (state, now) {
      var round = state.active;
      if (!round) return null;
      var firsts = round.items.filter(function (i) { return !i.retry; });
      var right = firsts.filter(function (i) { return i.correct; }).length;
      var perfect = firsts.length > 0 && right === firsts.length;
      var bonus = perfect ? CONFIG.COIN_PERFECT : 0;
      var already = state.rounds.some(function (r) { return r.id === round.id; });
      if (!already) {
        state.coins += bonus;
        round.coins += bonus;
        state.rounds.push({ id: round.id, at: now, right: right, total: firsts.length, coins: round.coins });
        if (state.rounds.length > CONFIG.ROUNDS_KEPT) state.rounds = state.rounds.slice(-CONFIG.ROUNDS_KEPT);
      }
      state.active = null;
      return { right: right, total: firsts.length, coins: round.coins, perfect: perfect, bonus: bonus,
        levelUps: round.levelUps || [] };
    }
  };

  // ------------------------------------------------------------------
  // Storage — localStorage, mutate-a-clone-then-write. A failed write leaves
  // `state` exactly as it was (math rule 6, carried over).
  // ------------------------------------------------------------------
  function freshState() {
    return {
      schema: CONFIG.SCHEMA,
      coins: 0,
      words: {},
      rounds: [],
      active: null,
      settings: { markedFirst: true, onlyMarked: false, typing: true, sound: true, speech: true, page: DEFAULT_PAGE }
    };
  }

  function upgrade(raw, now) {
    var s = freshState();
    if (!raw || typeof raw !== "object") return s;
    if (typeof raw.coins === "number" && raw.coins >= 0) s.coins = raw.coins;
    if (raw.words && typeof raw.words === "object") {
      Object.keys(raw.words).forEach(function (id) {
        if (!byId[id]) return; // a word removed from the list — drop its progress
        var p = raw.words[id], e = emptyWord();
        KINDS.forEach(function (k) {
          if (p && p[k]) ["c", "w", "s"].forEach(function (f) { if (typeof p[k][f] === "number") e[k][f] = p[k][f]; });
        });
        if (p && typeof p.lastWrongAt === "number") e.lastWrongAt = p.lastWrongAt;
        if (p && typeof p.lastAt === "number") e.lastAt = p.lastAt;
        s.words[id] = e;
      });
    }
    if (Array.isArray(raw.rounds)) {
      s.rounds = raw.rounds.filter(function (r) { return r && typeof r === "object"; }).slice(-CONFIG.ROUNDS_KEPT);
    }
    if (raw.settings && typeof raw.settings === "object") {
      Object.keys(s.settings).forEach(function (k) {
        if (typeof raw.settings[k] === "boolean" && typeof s.settings[k] === "boolean") s.settings[k] = raw.settings[k];
      });
      // A saved page that still exists is kept; a save from before pages
      // existed has none and starts on the current page.
      if (raw.settings.page === 0 || PAGES.indexOf(raw.settings.page) !== -1) s.settings.page = raw.settings.page;
    }
    // A saved round survives only if every word in it still exists.
    var known = function (i) {
      return i && byId[i.wordId] && (!i.options || (Array.isArray(i.options) && i.options.every(function (id) { return byId[id]; })));
    };
    // ...and belongs to the page being practised (after the update that added
    // a page, an unfinished round of the old page is not asked any more).
    if (raw.active && Array.isArray(raw.active.items) && raw.active.items.every(known)) {
      s.active = raw.active;
      if (typeof s.active.coins !== "number" || !(s.active.coins >= 0)) s.active.coins = 0;
      Round.closeIfOffPage(s, typeof now === "number" ? now : (typeof raw.active.startedAt === "number" ? raw.active.startedAt : 0));
    }
    return s;
  }

  function Storage(backend) {
    this.backend = backend;
    this.state = freshState();
    this.loadError = null;
  }
  Storage.prototype.load = function (now) {
    if (!PAGES_OK) { this.loadError = "mismatch"; return this.state; }
    var raw;
    try {
      var txt = this.backend.getItem(CONFIG.STORAGE_KEY);
      if (!txt) return this.state;
      raw = JSON.parse(txt);
      if (raw && raw.schema > CONFIG.SCHEMA) { this.loadError = "tooNew"; return this.state; }
    } catch (e) {
      this.loadError = "corrupt";
      // Keep the unreadable copy aside rather than overwrite it on the next save.
      // One copy, written once: a later incident never overwrites it, and
      // repeated launches never pile up copies until storage is full.
      var aside = CONFIG.STORAGE_KEY + ".corrupt";
      try { if (this.backend.getItem(aside) == null) this.backend.setItem(aside, this.backend.getItem(CONFIG.STORAGE_KEY)); } catch (e2) { /* best effort */ }
      return this.state;
    }
    // The saved text is readable. If reading it into a state fails, that is a
    // fault in this code, not in the data: never save over it.
    try { this.state = upgrade(raw, now); } catch (e3) { this.loadError = "unreadable"; }
    return this.state;
  };
  // The one way out of "unreadable" from inside the app, and only on an explicit
  // reset: the saved text is first copied aside (and the copy checked), then a
  // fresh state replaces it. If the copy cannot be made, nothing changes.
  Storage.prototype.startOver = function () {
    if (this.loadError !== "unreadable") return { ok: false };
    var aside = CONFIG.STORAGE_KEY + ".unreadable";
    try {
      var txt = this.backend.getItem(CONFIG.STORAGE_KEY);
      if (txt == null) return { ok: false };
      // An earlier incident's copy is never overwritten: use the first free
      // slot, and go on only once a slot holds exactly this text.
      var kept = false;
      for (var n = 1; n <= CONFIG.UNREADABLE_COPIES && !kept; n++) {
        var key = n === 1 ? aside : aside + "." + n;
        if (this.backend.getItem(key) == null) this.backend.setItem(key, txt);
        kept = this.backend.getItem(key) === txt;
      }
      if (!kept) return { ok: false };
      var fresh = freshState();
      this.backend.setItem(CONFIG.STORAGE_KEY, JSON.stringify(fresh));
      this.state = fresh;
      this.loadError = null;
      return { ok: true };
    } catch (e) {
      return { ok: false };
    }
  };
  // mutator(clone) may return a value; save() returns { ok, value }.
  Storage.prototype.save = function (mutator) {
    if (this.loadError === "tooNew" || this.loadError === "mismatch" || this.loadError === "unreadable") return { ok: false, value: undefined };
    var clone = JSON.parse(JSON.stringify(this.state));
    var value = mutator ? mutator(clone) : undefined;
    try {
      this.backend.setItem(CONFIG.STORAGE_KEY, JSON.stringify(clone));
    } catch (e) {
      return { ok: false, value: value };
    }
    this.state = clone;
    return { ok: true, value: value };
  };

  // ------------------------------------------------------------------
  // Stats
  // ------------------------------------------------------------------
  var Stats = {
    // Counts the words being practised (the page, and only the marked ones if set).
    counts: function (state) {
      var out = { total: 0, learning: 0, known: 0, mastered: 0 };
      Selector.pool(state.settings).forEach(function (w) {
        out.total += 1;
        var lv = Progress.level(state, w.id);
        if (lv === 1) out.learning += 1;
        if (lv === 2) out.known += 1;
        if (lv === 3) out.mastered += 1;
      });
      return out;
    }
  };

  return {
    CONFIG: CONFIG, Words: Words, pages: PAGES, byId: byId, Text: Text, Progress: Progress,
    Distractors: Distractors, Selector: Selector, Round: Round,
    Storage: Storage, freshState: freshState, upgrade: upgrade, Stats: Stats, shuffle: shuffle
  };
});

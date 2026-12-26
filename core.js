"use strict";
// Pure logic, no DOM. UMD: module.exports under Node, window.VocabCore in the
// browser. Sections, in order: CONFIG, Text, Progress, Distractors, Selector,
// Round, Storage, Writing, Unseen, Exam, Verbs, Stats.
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
    SCHEMA: 1,
    // Writing tasks: sentences needed and points per part (from the school sheet).
    WRITING_PARTS: { positive: { need: 5, points: 8 }, negative: { need: 2, points: 6 }, question: { need: 2, points: 6 } },
    WRITING_MIN_WORDS: 2,    // fewer words than this is not counted as a sentence
    WRITING_MAX_CHARS: 3000, // longest saved text per task
    WRITING_KEY: "vocab.writing.v1", // the pupil's texts: a separate key, so they never touch the word progress
    WRITING_SCHEMA: 1,
    // Reading (unseen) in the format of the school test: a text with numbered
    // lines and questions that name the lines. Switched on 2026-12-26, after
    // Marat sent the previous test. Only texts written for this app are shown.
    UNSEEN_ENABLED: true,
    UNSEEN_LINE_CHARS: 66,   // longest printed line of a reading text; the line numbers depend on it
    UNSEEN_NUMBER_EVERY: 5,  // which line numbers are printed bold (all are shown)
    // "Test format" vocabulary exercises (from the school test)
    EXAM_SET: 10,            // words in one matching / gap-filling exercise
    BANK_SENTENCES: 6,       // sentences in the "write six sentences" exercise
    BANK_PER_SENTENCE: 2,    // bank items each sentence must use
    // Irregular verbs practice
    VERB_ROUND: 10,          // verbs asked in one round (missed ones come once more at the end)
    VERB_WEAK_PER_ROUND: 5,  // at most this many of the verbs she missed before, per round
    VERB_WEAK_MAX: 30,       // longest remembered list of missed verbs
    VERB_NEXT_DELAY_MS: 400  // Enter is ignored this long after an answer, so the feedback is seen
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
  // Writing — free-text tasks. The app cannot mark sentences; it only counts
  // roughly, so the pupil sees how far she is from the 5 / 2 / 2 target.
  // ------------------------------------------------------------------
  var PART_KEYS = ["positive", "negative", "question"];
  // Only Past Simple sentences are counted, because that is what the tasks
  // ask for: "How are you?" and "I am fine." add nothing. Misspelt negatives
  // (didnt, did'nt, dident) still count: correcting them is the marker's job.
  var PAST_NEGATIVE = /\b(?:did|was|were|could)n[',]?t\b|\bdid[',]nt\b|\bdident\b|\b(?:did|was|were|could)\s+not\b/;
  var PAST_HELPER = /\b(?:did|was|were|could)\b/;
  var NOT_PAST_ED = { bed: 1, red: 1, need: 1, feed: 1, speed: 1, seed: 1, weed: 1, indeed: 1, hundred: 1, shed: 1 };
  var IRREGULAR_PAST = {};
  ("was were had did could went came saw ate got took made gave bought brought thought taught caught found felt left met " +
   "told said knew grew flew drew threw wrote rode drove spoke broke woke chose froze stole ran swam sang rang drank began " +
   "sat stood understood forgot heard held kept slept swept wept paid sent spent lent built lost won wore tore sold read put " +
   "cut hit let hurt cost shut fell became blew hid slid lit shook fed led fought meant dealt dreamt learnt burnt spelt " +
   "hung dug stuck struck swung shot shone rose lay laid overslept beat set upset sank quit spilt bent stung").split(" ").forEach(function (v) { IRREGULAR_PAST[v] = true; });
  var NOT_BEFORE_BIT = { a: 1, little: 1, every: 1, one: 1, tiny: 1, the: 1, last: 1, by: 1, each: 1, this: 1, that: 1, small: 1 };
  var PRESENT_BE = { am: 1, is: 1, are: 1, "i'm": 1, "it's": 1 };
  var INTENSIFIER = { so: 1, very: 1, really: 1, too: 1 };
  function hasPastVerb(words) {
    return words.some(function (w, i) {
      if (IRREGULAR_PAST[w] === true) return true;
      // "The dog bit me", but not "a bit cold" / "a little bit"
      if (w === "bit") return i > 0 && NOT_BEFORE_BIT[words[i - 1]] !== 1;
      if (!/^[a-z]{2,}ed$/.test(w) || NOT_PAST_ED[w] === 1) return false;
      // "I am tired", "I am so excited": an adjective, not a past verb
      var before = INTENSIFIER[words[i - 1]] === 1 ? words[i - 2] : words[i - 1];
      return PRESENT_BE[before] !== 1;
    });
  }
  var writingTasks = (Array.isArray(Words.writing) ? Words.writing : []).filter(function (t) {
    return t && typeof t.id === "string" && typeof t.title === "string";
  });
  var Writing = {
    parts: PART_KEYS,
    tasks: writingTasks,
    task: function (id) {
      for (var i = 0; i < writingTasks.length; i++) if (writingTasks[i].id === id) return writingTasks[i];
      return null;
    },
    // A sentence ends at . ! ? or a line break. It is a question if it ends
    // with "?" and has did / was / were / could; negative if it has didn't /
    // wasn't / weren't / couldn't (or "did not"...); positive if it has a past
    // verb (-ed or a common irregular one). Anything else is not counted, so
    // greetings and present-tense sentences never make a part look complete.
    count: function (text) {
      var out = { positive: 0, negative: 0, question: 0 };
      var s = String(text == null ? "" : text)
        // "8 p.m." keeps its full stop only where a new sentence clearly starts
        .replace(/(\d)\s?([apAP])\.\s?[mM]\.(?=\s+[A-Z]|\s*$)/g, "$1$2m.")
        .replace(/(\d)\s?([apAP])\.\s?[mM]\.?/g, "$1$2m")
        .toLowerCase()
        .replace(/[‘’ʼ`´]/g, "'")
        .replace(/\u2026/g, ".")
        .replace(/(\d)[.:](?=\d)/g, "$1");             // 5.50, 8:30
      var re = /([^.!?\n]+)([.!?]*)/g, m;
      while ((m = re.exec(s))) {
        var body = m[1];
        var words = body.match(/[a-z0-9']+/g) || [];
        if (words.length < CONFIG.WRITING_MIN_WORDS) continue;
        if (m[2].indexOf("?") !== -1) { if (PAST_HELPER.test(body.replace(/n[',]?t\b/g, "")) || hasPastVerb(words)) out.question += 1; }
        else if (PAST_NEGATIVE.test(body)) out.negative += 1;
        else if (hasPastVerb(words)) out.positive += 1;
      }
      return out;
    }
  };

  // The typed texts and answers live under their own key. Nothing is dropped
  // on load, even if its task no longer exists. A saved value that this code
  // cannot read fully is copied aside first; if that copy cannot be made,
  // saving stays blocked so the value is never overwritten.
  function readTexts(txt) {
    // -> { texts, clean } or null. `clean` is false if some entry was not a string.
    var raw = null;
    try { raw = JSON.parse(txt); } catch (e) { return null; }
    // Saved by a newer version, whatever its shape: never treated as damaged.
    if (raw && typeof raw === "object" && raw.schema > CONFIG.WRITING_SCHEMA) return { texts: {}, clean: false, tooNew: true };
    if (!raw || typeof raw !== "object" || !raw.texts || typeof raw.texts !== "object" || Array.isArray(raw.texts)) return null;
    var out = { texts: {}, clean: true, tooNew: false };
    Object.keys(raw.texts).forEach(function (id) {
      if (typeof raw.texts[id] === "string") out.texts[id] = raw.texts[id]; else out.clean = false;
    });
    return out;
  }
  function WritingStore(backend) {
    this.backend = backend;
    this.texts = {};
    this.blocked = false;
  }
  WritingStore.prototype.load = function () {
    var inMemory = this.texts;
    this.texts = {};
    this.blocked = false;
    this.replaceOnce = null;
    var txt;
    try { txt = this.backend.getItem(CONFIG.WRITING_KEY); } catch (e) { this.blocked = true; return this; }
    // Nothing saved: if the device emptied its storage while the app was open,
    // the texts still in memory are kept, and the next save writes them back.
    if (txt == null || txt === "") { this.texts = inMemory; return this; }
    var read = readTexts(txt);
    if (read && read.tooNew) { this.blocked = true; return this; }
    if (read && read.clean) { this.texts = read.texts; return this; }
    // Not (only) something this code wrote: keep it aside, go on only if a copy exists.
    var aside = CONFIG.WRITING_KEY + ".corrupt";
    var kept = false;
    try {
      for (var n = 1; n <= CONFIG.UNREADABLE_COPIES && !kept; n++) {
        var key = n === 1 ? aside : aside + "." + n;
        if (this.backend.getItem(key) == null) this.backend.setItem(key, txt);
        kept = this.backend.getItem(key) === txt;
      }
    } catch (e2) { kept = false; }
    if (!kept) { this.blocked = true; return this; }
    if (read) this.texts = read.texts; // the readable entries are still shown
    this.replaceOnce = txt;           // exactly this value may be written over
    return this;
  };
  WritingStore.prototype.get = function (id) {
    return Object.prototype.hasOwnProperty.call(this.texts, id) ? this.texts[id] : "";
  };
  // Writes one entry. The saved value is read again first, so another open
  // copy of the app (a second tab) never loses what it saved meanwhile.
  WritingStore.prototype.set = function (id, text) {
    if (this.blocked) return { ok: false };
    var base = this.texts;
    try {
      var txt = this.backend.getItem(CONFIG.WRITING_KEY);
      if (txt != null && txt !== "" && txt !== this.replaceOnce) {
        var read = readTexts(txt);
        if (!read || !read.clean || read.tooNew) return { ok: false }; // changed under us into something unreadable
        base = read.texts;
      }
    } catch (e0) { return { ok: false }; }
    var clone = {};
    Object.keys(base).forEach(function (k) { clone[k] = base[k]; });
    var t = String(text == null ? "" : text).slice(0, CONFIG.WRITING_MAX_CHARS);
    if (t === "") delete clone[id]; else clone[id] = t;
    try {
      this.backend.setItem(CONFIG.WRITING_KEY, JSON.stringify({ schema: CONFIG.WRITING_SCHEMA, texts: clone }));
    } catch (e) {
      return { ok: false };
    }
    this.texts = clone;
    this.replaceOnce = null;
    return { ok: true };
  };

  // ------------------------------------------------------------------
  // Unseen — reading texts with questions. The app marks the closed questions
  // (choice, multi, true/false); typed answers are for a person or Claude.
  // Answers are saved in the WritingStore under "u/<text id>/<question>[/<item>]".
  // ------------------------------------------------------------------
  var UNSEEN_TYPES = ["choice", "multi", "tf", "open", "complete", "think"];
  var unseenTexts = (Array.isArray(Words.unseens) ? Words.unseens : []).filter(function (u) {
    return u && typeof u.id === "string" && typeof u.title === "string" && Array.isArray(u.text) && Array.isArray(u.questions) &&
      u.questions.every(function (q) { return q && UNSEEN_TYPES.indexOf(q.type) !== -1; });
  });
  // Breaks a text into the printed lines the questions refer to. Pure and
  // fixed-width, so "lines 7-10" means the same on every screen. A paragraph in
  // capitals is a sub-heading and takes one numbered line, as in the test.
  function wrapLines(paragraphs) {
    var out = [];
    paragraphs.forEach(function (p, pi) {
      var sub = p === p.toUpperCase();
      var words = String(p).split(/\s+/).filter(Boolean), line = "", first = true;
      function push() {
        out.push({ n: out.length + 1, text: line, sub: sub, first: first && pi > 0 });
        first = false; line = "";
      }
      words.forEach(function (w) {
        if (line !== "" && (line + " " + w).length > CONFIG.UNSEEN_LINE_CHARS) push();
        line = line === "" ? w : line + " " + w;
      });
      if (line !== "") push();
    });
    return out;
  }
  var Unseen = {
    texts: unseenTexts,
    // The texts offered on screen: only those whose text is in the app.
    shown: unseenTexts.filter(function (u) { return u.text.length > 0; }),
    lines: function (u) { return wrapLines(u.text); },
    // "(lines 7-10)" for a question, or "" if it names no lines
    lineRef: function (q) {
      if (!Array.isArray(q.lines)) return "";
      return q.lines[0] === q.lines[1] ? "line " + q.lines[0] : "lines " + q.lines[0] + "-" + q.lines[1];
    },
    text: function (id) {
      for (var i = 0; i < unseenTexts.length; i++) if (unseenTexts[i].id === id) return unseenTexts[i];
      return null;
    },
    key: function (id, qi, item) { return "u/" + id + "/" + qi + (item == null ? "" : "/" + item); },
    isClosed: function (q) { return q.type === "choice" || q.type === "multi" || q.type === "tf"; },
    // multi answers are saved as sorted option numbers, "0,2"
    multiValue: function (indexes) {
      return indexes.slice().sort(function (a, b) { return a - b; }).join(",");
    },
    started: function (u, store) {
      return u.questions.some(function (q, qi) {
        if (q.type === "tf") return q.items.some(function (it, i) { return store.get(Unseen.key(u.id, qi, i)) !== ""; });
        return store.get(Unseen.key(u.id, qi)) !== "";
      });
    },
    // -> { right, total, questions: [ null (typed) | { right: bool, answered: bool, items?: [bool|null] } ] }
    // One point per choice, per multi (all or nothing) and per true/false sentence.
    mark: function (u, store) {
      var out = { right: 0, total: 0, questions: [] };
      u.questions.forEach(function (q, qi) {
        if (!Unseen.isClosed(q)) { out.questions.push(null); return; }
        if (q.type === "tf") {
          var items = q.items.map(function (it, i) {
            var v = store.get(Unseen.key(u.id, qi, i));
            out.total += 1;
            if (v !== "T" && v !== "F") return null;
            var ok = (v === "T") === it[1];
            if (ok) out.right += 1;
            return ok;
          });
          out.questions.push({ right: items.every(function (x) { return x === true; }), answered: items.every(function (x) { return x !== null; }), items: items });
          return;
        }
        var val = store.get(Unseen.key(u.id, qi));
        var want = q.type === "choice" ? String(q.answer) : Unseen.multiValue(q.answers);
        out.total += 1;
        if (val === want) out.right += 1;
        out.questions.push({ right: val === want, answered: val !== "" });
      });
      return out;
    }
  };

  // ------------------------------------------------------------------
  // Exam — vocabulary exercises in the format of the school test: match words
  // to English definitions, fill gaps from a word bank, and write sentences
  // with two bank items each. Content is in words.js (exam, examAvoid, banks).
  // ------------------------------------------------------------------
  var examData = (Words.exam && typeof Words.exam === "object") ? Words.exam : {};
  var examWords = Words.list.filter(function (w) {
    var e = examData[w.id];
    return e && typeof e.def === "string" && typeof e.gap === "string" && e.gap.indexOf("___") !== -1;
  });
  var bankSets = (Array.isArray(Words.banks) ? Words.banks : []).filter(function (b) {
    return b && typeof b.id === "string" && Array.isArray(b.items) && b.items.every(function (id) { return !!byId[id]; });
  });
  function pairIn(list, a, b) {
    return (list || []).some(function (g) { return g.indexOf(a) !== -1 && g.indexOf(b) !== -1; });
  }
  function shareHebrew(a, b) {
    return a.he.some(function (h) { return b.he.indexOf(h) !== -1; });
  }
  // One word form as a pattern: charge -> charge(s|d), charging; carry -> carries.
  function formPattern(word, verb) {
    if (word === "*") return "[a-z']+(?:\\s+[a-z']+)?"; // one or two words in between
    var w = word.toLowerCase().replace(/[^a-z'-]/g, "");
    var out;
    if (/[^aeiou]e$/.test(w)) out = w.slice(0, -1) + "(?:e|es|ed|ing)";
    else if (/e$/.test(w)) out = w + (verb ? "(?:s|d|ing)?" : "s?"); // lie -> lied, agree -> agreed; but fee is not "feed"
    else if (/[^aeiou]y$/.test(w)) out = w.slice(0, -1) + "(?:y|ies|ied|ying)";
    else out = w + "(?:s|es|ed|ing)?";
    return out.replace(/-/g, "[\\s-]?");                          // hi-tech, hi tech, hitech
  }
  var Exam = {
    words: examWords,
    def: function (id) { return examData[id] ? examData[id].def : ""; },
    gap: function (id) { return examData[id] ? examData[id].gap : ""; },
    // Two words that must not share an exercise: one could fairly answer for the other.
    clash: function (a, b) {
      return pairIn(Words.avoid, a.id, b.id) || pairIn(Words.examAvoid, a.id, b.id) || shareHebrew(a, b);
    },
    // -> CONFIG.EXAM_SET words of the practised page (all pages if it has too
    // few with exam content), no two of which clash; [] if there are not enough.
    pick: function (settings, rng) {
      var page = Selector.page(settings);
      var pool = examWords.filter(function (w) { return page === 0 || w.page === page; });
      if (pool.length < CONFIG.EXAM_SET) pool = examWords;
      var out = [];
      shuffle(pool, rng).forEach(function (w) {
        if (out.length < CONFIG.EXAM_SET && !out.some(function (o) { return Exam.clash(o, w); })) out.push(w);
      });
      return out.length === CONFIG.EXAM_SET ? out : [];
    },
    // An exercise: the words in asking order, and `bank`, the same words in the
    // order their definitions (or the bank) are printed.
    create: function (settings, rng) {
      var words = Exam.pick(settings, rng);
      return { words: words.map(function (w) { return w.id; }), bank: shuffle(words, rng).map(function (w) { return w.id; }) };
    },
    // answers: { wordId: chosen wordId } -> { right, total, items: { wordId: true|false|null } }
    mark: function (set, answers) {
      var out = { right: 0, total: set.words.length, items: {} };
      set.words.forEach(function (id) {
        var a = answers ? answers[id] : "";
        out.items[id] = a ? a === id : null;
        if (a === id) out.right += 1;
      });
      return out;
    },
    banks: bankSets,
    bank: function (id) {
      for (var i = 0; i < bankSets.length; i++) if (bankSets[i].id === id) return bankSets[i];
      return null;
    },
    bankKey: function (id, n) { return "b/" + id + "/" + n; },
    // Which bank items a sentence uses (roughly: regular verb and plural forms,
    // plus the forms listed in words.js). -> array of word ids
    used: function (sentence, itemIds) {
      var s = " " + String(sentence == null ? "" : sentence).toLowerCase().replace(/[\u2018\u2019\u02bc`\u00b4]/g, "'") + " ";
      return itemIds.filter(function (id) {
        var w = byId[id];
        if (!w) return false;
        var forms = [w.en].concat(w.alt || [], (Words.forms && Words.forms[id]) || []);
        return forms.some(function (f) {
          var verb = w.pos === "v" || w.pos === "phr";
          var parts = f.split(/\s+/).map(function (x) { return formPattern(x, verb); });
          return new RegExp("[^a-z]" + parts.join("[\\s-]+") + "[^a-z]").test(s);
        });
      });
    },
    // sentences: array of strings -> { rows: [[ids]], once: n, repeated: [ids] }
    // `once` counts the items used in exactly one sentence.
    bankReport: function (bank, sentences) {
      var seen = {}, rows = [];
      for (var i = 0; i < CONFIG.BANK_SENTENCES; i++) {
        var ids = Exam.used(sentences[i] || "", bank.items);
        ids.forEach(function (id) { seen[id] = (seen[id] || 0) + 1; });
        rows.push(ids);
      }
      var once = 0, repeated = [];
      bank.items.forEach(function (id) { if (seen[id] === 1) once += 1; else if (seen[id] > 1) repeated.push(id); });
      return { rows: rows, once: once, repeated: repeated };
    }
  };

  // ------------------------------------------------------------------
  // Verbs — irregular verbs practice: base form <-> Past Simple, by choosing
  // or by typing. Nothing here touches the word progress. The only thing kept
  // is the list of verbs she missed ("weak"), a string in the WritingStore.
  // ------------------------------------------------------------------
  var verbGroups = (Array.isArray(Words.verbGroups) ? Words.verbGroups : []).filter(function (g) {
    return g && typeof g.name === "string" && Array.isArray(g.verbs) &&
      g.verbs.every(function (v) { return v && typeof v.base === "string" && typeof v.past === "string"; });
  });
  var verbList = [], verbByBase = {};
  verbGroups.forEach(function (g) { g.verbs.forEach(function (v) { verbList.push(v); verbByBase[v.base] = v; }); });
  // cut -> cutt, begin -> beginn; keep -> keep, draw -> draw
  function doubled(w) {
    var short = /^[^aeiou]*[aeiou][^aeiouwxy]$/.test(w) || /^(begin|began|forget|forgot)$/.test(w);
    return short ? w + w.charAt(w.length - 1) : w;
  }
  // Made-up "wrong" forms that are real English words: never offered as wrong
  // ("lied" is the past of the other "lie"; "costed" and "waked" are accepted).
  var REAL_WORDS = ["lied", "costed", "waked", "seed", "sawed", "felled", "founded", "singed", "wined", "sated", "sited", "meted", "putted", "fitted", "teared", "felted", "payed", "flied"];
  function uniquePush(arr, x, banned) {
    if (arr.indexOf(x) === -1 && banned.indexOf(x) === -1) arr.push(x);
  }
  var Verbs = {
    groups: verbGroups,
    list: verbList,
    byBase: function (base) { return Object.prototype.hasOwnProperty.call(verbByBase, base) ? verbByBase[base] : null; },
    modes: ["choice", "toPast", "toBase"],
    // The usual wrong forms: "breaked" (as if regular) and "broked" (-ed on the past form).
    // Short verbs double the last letter, as pupils write them: cutted, runned.
    regular: function (base) {
      if (/e$/.test(base)) return base + "d";
      if (/[^aeiou]y$/.test(base)) return base.slice(0, -1) + "ied";
      return doubled(base) + "ed";
    },
    overPast: function (past) { return /e$/.test(past) ? past + "d" : doubled(past) + "ed"; },
    answer: function (item) {
      var v = verbByBase[item.base];
      return item.dir === "toPast" ? v.past : v.base;
    },
    shown: function (item) {
      var v = verbByBase[item.base];
      return item.dir === "toPast" ? v.base : v.past;
    },
    // CONFIG.OPTIONS answers to choose from, the right one among them.
    options: function (v, dir, rng) {
      var right = dir === "toPast" ? v.past : v.base;
      var out = [right], banned = REAL_WORDS;
      if (dir === "toPast") {
        uniquePush(out, Verbs.regular(v.base), banned);
        if (v.past !== v.base) uniquePush(out, Verbs.overPast(v.past), banned);
      }
      // Other verbs: first those that start with the same letter (so the first
      // letter does not give the answer away), then the same group, then any.
      var others = verbList.filter(function (o) { return o !== v; });
      var letter = others.filter(function (o) { return o.base.charAt(0) === v.base.charAt(0); });
      var same = others.filter(function (o) { return letter.indexOf(o) === -1 && o.group === v.group; });
      var rest = others.filter(function (o) { return letter.indexOf(o) === -1 && same.indexOf(o) === -1; });
      shuffle(letter, rng).concat(shuffle(same, rng), shuffle(rest, rng)).forEach(function (o) {
        if (out.length < CONFIG.OPTIONS) uniquePush(out, dir === "toPast" ? o.past : o.base, banned);
      });
      return shuffle(out.slice(0, CONFIG.OPTIONS), rng);
    },
    // A round: the weak verbs first (some of them), then others, in random order.
    // mode "choice": four options, both directions mixed; "toPast" / "toBase": typed.
    create: function (mode, weak, rng) {
      // "cut - cut": asking for the base form would only repeat the word shown
      function fits(v) { return mode !== "toBase" || v.base !== v.past; }
      var weakVerbs = shuffle((weak || []).map(Verbs.byBase).filter(Boolean).filter(fits), rng).slice(0, CONFIG.VERB_WEAK_PER_ROUND);
      var others = shuffle(verbList.filter(function (v) { return weakVerbs.indexOf(v) === -1 && fits(v); }), rng);
      var picked = shuffle(weakVerbs.concat(others).slice(0, CONFIG.VERB_ROUND), rng);
      return {
        mode: mode,
        items: picked.map(function (v) {
          var dir = mode === "toPast" || mode === "toBase" ? mode : (v.base !== v.past && rng() < 0.5 ? "toBase" : "toPast");
          var item = { base: v.base, dir: dir, kind: mode === "choice" ? "choice" : "typed", retry: false };
          if (item.kind === "choice") item.options = Verbs.options(v, dir, rng);
          return item;
        })
      };
    },
    check: function (item, answer) {
      // "to break" and "broke." are the right word with something around it
      var a = String(answer == null ? "" : answer).toLowerCase().replace(/[.,!?]+\s*$/, "").replace(/\s+/g, " ").trim();
      if (item.dir === "toBase") a = a.replace(/^to /, ""); // "to break" is the base form too
      return a !== "" && a === Verbs.answer(item);
    },
    // The weak list is saved as "break,say,lie": newest miss first.
    weakKey: "v/weak",
    parseWeak: function (text) {
      var out = [];
      String(text == null ? "" : text).split(",").forEach(function (b) {
        if (Verbs.byBase(b) && out.indexOf(b) === -1) out.push(b);
      });
      return out;
    },
    nextWeak: function (weak, base, right) {
      var out = weak.filter(function (b) { return b !== base; });
      if (!right && Verbs.byBase(base)) out.unshift(base);
      return out.slice(0, CONFIG.VERB_WEAK_MAX);
    }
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
    Storage: Storage, freshState: freshState, upgrade: upgrade, Stats: Stats, shuffle: shuffle,
    Writing: Writing, WritingStore: WritingStore, Unseen: Unseen, Exam: Exam, Verbs: Verbs
  };
});

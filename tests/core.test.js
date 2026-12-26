"use strict";
var test = require("node:test");
var assert = require("node:assert/strict");
var Core = require("../core.js");
var CONFIG = Core.CONFIG;

function seeded(seed) { // mulberry32
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function memBackend() {
  var mem = {};
  return { mem: mem, getItem: function (k) { return k in mem ? mem[k] : null; }, setItem: function (k, v) { mem[k] = String(v); } };
}

// ---------------- Text ----------------
test("typed answers: case, spaces and punctuation forgiven; look-alikes are not", function () {
  var w = Core.byId["take-care-of"];
  assert.ok(Core.Text.isCorrectTyped(w, "  Take  care OF. "));
  assert.ok(!Core.Text.isCorrectTyped(w, "take care"));
  assert.ok(!Core.Text.isCorrectTyped(Core.byId.excited, "exciting"));
  assert.ok(Core.Text.isCorrectTyped(Core.byId.excited, "Excited"));
  assert.ok(!Core.Text.isCorrectTyped(Core.byId.excited, ""));
});

test("typed answers: a word with the same Hebrew counts (לאסוף: collect or gather)", function () {
  assert.ok(Core.Text.isCorrectTyped(Core.byId.gather, "collect"));
  assert.ok(Core.Text.isCorrectTyped(Core.byId.collect, "gather"));
  assert.ok(Core.Text.isCorrectTyped(Core.byId.gather, "get together"));
  // A listed near-synonym without a shared translation is still not accepted.
  assert.ok(!Core.Text.isCorrectTyped(Core.byId.amazing, "fantastic"));
});

// ---------------- Distractors ----------------
test("wrong options never also fit the question, are distinct, and are always 3", function () {
  var rng = seeded(7);
  Core.Words.list.forEach(function (w) {
    for (var n = 0; n < 40; n++) {
      var picks = Core.Distractors.pick(w.id, CONFIG.OPTIONS - 1, rng);
      assert.equal(picks.length, CONFIG.OPTIONS - 1, w.id);
      assert.equal(new Set(picks).size, picks.length, w.id + " duplicate option");
      var all = [w.id].concat(picks);
      for (var i = 0; i < all.length; i++) {
        for (var j = i + 1; j < all.length; j++) {
          assert.ok(!Core.Distractors.clashes(Core.byId[all[i]], Core.byId[all[j]]), w.id + ": " + all[i] + " vs " + all[j]);
          assert.notEqual(Core.byId[all[i]].he[0], Core.byId[all[j]].he[0]);
        }
      }
    }
  });
});

test("the known synonym pairs never meet; look-alikes do show up", function () {
  var rng = seeded(11);
  var sawExciting = false;
  for (var n = 0; n < 200; n++) {
    assert.ok(Core.Distractors.pick("collect", 3, rng).indexOf("gather") === -1);
    assert.ok(Core.Distractors.pick("amazing", 3, rng).indexOf("fantastic") === -1);
    assert.ok(Core.Distractors.pick("take-care-of", 3, rng).indexOf("treat") === -1);
    if (Core.Distractors.pick("excited", 3, rng).indexOf("exciting") !== -1) sawExciting = true;
  }
  assert.ok(sawExciting, "excited should be tested against exciting");
});

// ---------------- Progress ----------------
test("levels: known needs KNOW_STREAK both ways; mastered also needs typing; a miss resets that direction", function () {
  var s = Core.freshState();
  assert.equal(Core.Progress.level(s, "calm"), 0);
  for (var i = 0; i < CONFIG.KNOW_STREAK; i++) Core.Progress.record(s, "calm", "enHe", true, 1);
  assert.equal(Core.Progress.level(s, "calm"), 1);
  assert.equal(Core.Progress.nextKind(s, "calm", true), "heEn");
  for (i = 0; i < CONFIG.KNOW_STREAK; i++) Core.Progress.record(s, "calm", "heEn", true, 2);
  assert.equal(Core.Progress.level(s, "calm"), 2);
  assert.equal(Core.Progress.nextKind(s, "calm", true), "typed");
  assert.equal(Core.Progress.nextKind(s, "calm", false), null);
  Core.Progress.record(s, "calm", "typed", true, 3);
  assert.equal(Core.Progress.level(s, "calm"), 3);
  Core.Progress.record(s, "calm", "heEn", false, 4);
  assert.equal(Core.Progress.level(s, "calm"), 1);
  assert.equal(s.words.calm.lastWrongAt, 4);
});

// ---------------- Round ----------------
function playRound(s, rng, answerFn) {
  s.active = Core.Round.create(s, 1000, rng);
  var results = [];
  while (!Core.Round.isOver(s.active)) {
    var item = Core.Round.current(s.active);
    results.push(Core.Round.answer(s, answerFn(item), 2000, rng));
    Core.Round.advance(s);
  }
  return { results: results, summary: Core.Round.finish(s, 3000) };
}
function rightAnswer(item) { return item.kind === "typed" ? Core.byId[item.wordId].en : item.wordId; }
function wrongAnswer(item) { return item.kind === "typed" ? "zzz" : item.options.filter(function (o) { return o !== item.wordId; })[0]; }

test("a perfect round: ROUND_SIZE unique words, coins per answer + perfect bonus, history once", function () {
  var s = Core.freshState();
  var r = playRound(s, seeded(1), rightAnswer);
  assert.equal(r.results.length, CONFIG.ROUND_SIZE);
  var ids = r.results.map(function (x) { return x.word.id; });
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(r.summary.perfect);
  assert.equal(s.coins, CONFIG.ROUND_SIZE * CONFIG.COIN_CHOICE + CONFIG.COIN_PERFECT);
  assert.equal(s.rounds.length, 1);
  assert.equal(s.active, null);
});

test("first round with 'marked first' only uses highlighted words; 'only marked' never leaves them", function () {
  var s = Core.freshState();
  s.settings.page = 1; // the page with highlighted words
  var round = Core.Round.create(s, 1, seeded(2));
  round.items.forEach(function (i) { assert.ok(Core.byId[i.wordId].marked, i.wordId); });
  var s2 = Core.freshState();
  s2.settings.page = 1;
  s2.settings.onlyMarked = true;
  var rng = seeded(3);
  for (var n = 0; n < 30; n++) {
    var r = playRound(s2, rng, function (it) { return rng() < 0.7 ? rightAnswer(it) : wrongAnswer(it); });
    r.results.forEach(function (x) { assert.ok(x.word.marked, x.word.id); });
  }
});

test("a miss: no coins, progress reset, asked again once at the end; the retry never scores", function () {
  var s = Core.freshState();
  var rng = seeded(4);
  s.active = Core.Round.create(s, 1, rng);
  var first = Core.Round.current(s.active);
  var res = Core.Round.answer(s, wrongAnswer(first), 2, rng);
  assert.equal(res.correct, false);
  assert.equal(res.coins, 0);
  assert.equal(s.active.items.length, CONFIG.ROUND_SIZE + 1);
  var retry = s.active.items[s.active.items.length - 1];
  assert.equal(retry.wordId, first.wordId);
  assert.ok(retry.retry);
  var before = JSON.stringify(s.words);
  s.active.idx = s.active.items.length - 1;
  var coins = s.coins;
  // A wrong retry does not queue yet another retry (no endless rounds).
  Core.Round.answer(s, wrongAnswer(retry), 3, rng);
  assert.equal(s.active.items.length, CONFIG.ROUND_SIZE + 1);
  assert.equal(JSON.stringify(s.words), before, "retries never touch progress");
  assert.equal(s.coins, coins);
});

test("answering the same item twice scores once; finish twice records once", function () {
  var s = Core.freshState();
  var rng = seeded(5);
  s.active = Core.Round.create(s, 1, rng);
  var item = Core.Round.current(s.active);
  assert.ok(Core.Round.answer(s, rightAnswer(item), 2, rng));
  assert.equal(Core.Round.answer(s, rightAnswer(item), 2, rng), null);
  assert.equal(s.coins, CONFIG.COIN_CHOICE);
  var saved = JSON.parse(JSON.stringify(s.active));
  Core.Round.finish(s, 3);
  s.active = saved; // e.g. a stale tab finishing the same round
  Core.Round.finish(s, 4);
  assert.equal(s.rounds.length, 1);
});

test("many rounds of a steady learner: every word eventually mastered, coins never negative", function () {
  var s = Core.freshState();
  var rng = seeded(6);
  s.settings.page = 0; // every page
  assert.equal(Core.Stats.counts(s).total, Core.Words.list.length);
  for (var n = 0; n < 800 && Core.Stats.counts(s).mastered < Core.Words.list.length; n++) {
    playRound(s, rng, function (it) { return rng() < 0.85 ? rightAnswer(it) : wrongAnswer(it); });
  }
  assert.equal(Core.Stats.counts(s).mastered, Core.Words.list.length, "stuck after " + n + " rounds");
  assert.ok(s.coins > 0);
});

// ---------------- Pages ----------------
function pageOfId(id) { return Core.byId[id].page; }

test("pages: a fresh install practises only the current page — asked words and wrong options alike", function () {
  var s = Core.freshState();
  var cur = Core.Words.currentPage;
  assert.equal(s.settings.page, cur);
  assert.equal(Core.Stats.counts(s).total, Core.Words.list.filter(function (w) { return w.page === cur; }).length);
  var rng = seeded(21);
  for (var n = 0; n < 60; n++) {
    s.active = Core.Round.create(s, n + 1, rng);
    assert.equal(s.active.items.length, CONFIG.ROUND_SIZE);
    s.active.items.forEach(function (it) {
      assert.equal(pageOfId(it.wordId), cur, it.wordId);
      (it.options || []).forEach(function (o) { assert.equal(pageOfId(o), cur, it.wordId + " option " + o); });
    });
    while (!Core.Round.isOver(s.active)) {
      var item = Core.Round.current(s.active);
      Core.Round.answer(s, rng() < 0.8 ? rightAnswer(item) : wrongAnswer(item), n + 2, rng);
      Core.Round.advance(s);
    }
    Core.Round.finish(s, n + 3);
  }
  Object.keys(s.words).forEach(function (id) { assert.equal(pageOfId(id), cur, id); });
});

test("pages: 'only marked' on a page with nothing marked still gives a full round", function () {
  var s = Core.freshState();
  s.settings.onlyMarked = true;
  assert.equal(Core.Selector.markedOnly(s.settings), false);
  assert.equal(Core.Selector.pool(s.settings).length, 86);
  assert.equal(Core.Round.create(s, 1, seeded(22)).items.length, CONFIG.ROUND_SIZE);
  s.settings.page = 1;
  assert.equal(Core.Selector.markedOnly(s.settings), true);
  assert.equal(Core.Selector.pool(s.settings).length, 53);
  s.settings.page = 0;
  assert.equal(Core.Selector.pool(s.settings).length, 53);
});

test("pages: a save from before pages moves to the current page and keeps every bit of old progress", function () {
  // Exactly what version 0.1.2 wrote: no settings.page.
  var old = Core.freshState();
  delete old.settings.page;
  old.settings.typing = false;
  old.coins = 41;
  for (var i = 0; i < CONFIG.KNOW_STREAK; i++) {
    Core.Progress.record(old, "calm", "enHe", true, 5);
    Core.Progress.record(old, "calm", "heEn", true, 6);
  }
  Core.Progress.record(old, "adjust", "enHe", false, 7);
  var b = memBackend();
  b.setItem(CONFIG.STORAGE_KEY, JSON.stringify(old));
  var st = new Core.Storage(b);
  st.load();
  assert.equal(st.loadError, null);
  assert.equal(st.state.settings.page, Core.Words.currentPage);
  assert.equal(st.state.settings.typing, false);
  assert.equal(st.state.coins, 41);
  assert.deepEqual(st.state.words, old.words);
  // ...and it survives the next save and reload.
  assert.ok(st.save(function (s) { s.coins += 1; }).ok);
  var again = new Core.Storage(b);
  again.load();
  assert.deepEqual(again.state.words, old.words);
  assert.equal(Core.Progress.level(again.state, "calm"), 2);
  // Going back to page 1 shows that progress again.
  again.state.settings.page = 1;
  assert.equal(Core.Stats.counts(again.state).known, 1);
  assert.equal(Core.Stats.counts(again.state).total, 87);
});

test("pages: a chosen page is kept across reload; a page that does not exist falls back to the current one", function () {
  [1, 2, 0].forEach(function (p) {
    var s = Core.freshState();
    s.settings.page = p;
    assert.equal(Core.upgrade(JSON.parse(JSON.stringify(s))).settings.page, p);
  });
  [7, -1, "1", null, true, 1.5].forEach(function (bad) {
    var s = Core.freshState();
    s.settings.page = bad;
    assert.equal(Core.upgrade(JSON.parse(JSON.stringify(s))).settings.page, Core.Words.currentPage, String(bad));
    assert.equal(Core.Selector.page(s.settings), Core.Words.currentPage, String(bad));
  });
  // A boolean setting is never overwritten by the page, nor the page by a boolean.
  var odd = Core.freshState();
  odd.settings.sound = 2;
  assert.equal(Core.upgrade(JSON.parse(JSON.stringify(odd))).settings.sound, true);
});

test("pages: an unfinished round from another page is dropped — on update and on a page switch — keeping what was answered", function () {
  var old = Core.freshState();
  old.settings.page = 1;
  old.settings.onlyMarked = true;
  var rng = seeded(23);
  old.active = Core.Round.create(old, 1, rng);
  Core.Round.answer(old, rightAnswer(Core.Round.current(old.active)), 2, rng);
  var answered = old.active.items[0].wordId;
  delete old.settings.page; // what 0.1.2 wrote
  var s = Core.upgrade(JSON.parse(JSON.stringify(old)));
  assert.equal(s.active, null);
  assert.equal(s.coins, CONFIG.COIN_CHOICE);
  assert.equal(s.words[answered].enHe.s, 1);
  assert.equal(s.rounds.length, 0, "an unfinished round leaves no history entry");
  assert.equal(Core.Round.wouldDrop(old, 2), true);
  assert.equal(Core.Round.wouldDrop(old, 1), false);
  assert.equal(Core.Round.wouldDrop(old, 0), false);
  // Every question answered but the round not closed (app shut on the last
  // feedback screen): it is finished, not dropped — history entry and perfect bonus paid once.
  [function (st) { delete st.settings.page; return Core.upgrade(JSON.parse(JSON.stringify(st)), 77); },
   function (st) { var c = JSON.parse(JSON.stringify(st)); Core.Round.setPage(c, 2, 77); return c; }].forEach(function (leave, k) {
    var done = Core.freshState();
    done.settings.page = 1;
    done.active = Core.Round.create(done, 1, rng);
    while (Core.Round.current(done.active)) {
      Core.Round.answer(done, rightAnswer(Core.Round.current(done.active)), 2, rng);
      if (done.active.idx < done.active.items.length - 1) Core.Round.advance(done); else break;
    }
    assert.ok(Core.Round.allAnswered(done.active), "path " + k);
    assert.equal(Core.Round.wouldDrop(done, 2), false, "nothing is thrown away, so no question to ask");
    var coinsBefore = done.coins;
    var after = leave(done);
    assert.equal(after.active, null, "path " + k);
    assert.equal(after.rounds.length, 1, "path " + k);
    assert.equal(after.rounds[0].at, 77);
    assert.equal(after.rounds[0].right, CONFIG.ROUND_SIZE);
    assert.equal(after.coins, coinsBefore + CONFIG.COIN_PERFECT, "path " + k);
    // Loading the result again pays nothing more.
    assert.equal(Core.upgrade(JSON.parse(JSON.stringify(after)), 78).coins, after.coins);
  });
  // The same round is kept when its page is still the one practised, or all pages are.
  [1, 0].forEach(function (p) {
    var same = JSON.parse(JSON.stringify(old));
    same.settings.page = p;
    assert.ok(Core.upgrade(same).active, "page " + p);
  });
  // Switching page in settings: a round of the page left behind goes, a matching one stays.
  var t = Core.freshState();
  t.active = Core.Round.create(t, 1, rng);
  Core.Round.setPage(t, 0);
  assert.ok(t.active);
  Core.Round.setPage(t, 2);
  assert.ok(t.active);
  Core.Round.setPage(t, 1);
  assert.equal(t.active, null);
  assert.equal(t.settings.page, 1);
  // A round over all pages that happens to hold page-1 words goes when page 2 is chosen.
  var u = Core.freshState();
  u.settings.page = 0;
  u.active = Core.Round.create(u, 1, rng);
  u.active.items[0].wordId = "calm";
  Core.Round.setPage(u, 2);
  assert.equal(u.active, null);
});

test("storage: saved progress is never overwritten when it cannot be read into a state", function () {
  var b = memBackend();
  var saved = JSON.stringify({ schema: 1, coins: 41, words: { calm: { enHe: { c: 2, w: 0, s: 2 } } }, rounds: [], active: null, settings: {} });
  b.setItem(CONFIG.STORAGE_KEY, saved);
  // (a) upgrade() throws on readable data: a code fault, not corrupt data.
  var rounds = [];
  Object.defineProperty(rounds, "filter", { value: function () { throw new Error("boom"); } });
  var trap = { getItem: function () { return "{}"; }, setItem: b.setItem };
  var realParse = JSON.parse;
  var st = new Core.Storage(trap);
  JSON.parse = function () { return { schema: 1, rounds: rounds }; };
  try { st.load(); } finally { JSON.parse = realParse; }
  assert.equal(st.loadError, "unreadable");
  assert.equal(st.save(function (s) { s.coins = 1; }).ok, false);
  assert.equal(b.getItem(CONFIG.STORAGE_KEY), saved);
  assert.equal(b.getItem(CONFIG.STORAGE_KEY + ".corrupt"), null);
  // The way out is an explicit start-over, which first keeps the saved text aside.
  var failing = { getItem: b.getItem, setItem: function () { throw new Error("full"); } };
  st.backend = failing;
  assert.equal(st.startOver().ok, false);
  assert.equal(st.loadError, "unreadable");
  assert.equal(b.getItem(CONFIG.STORAGE_KEY), saved);
  st.backend = b;
  assert.equal(st.startOver().ok, true);
  assert.equal(b.getItem(CONFIG.STORAGE_KEY + ".unreadable"), saved);
  assert.equal(st.loadError, null);
  assert.ok(st.save(function (s) { s.coins = 3; }).ok);
  assert.equal(JSON.parse(b.getItem(CONFIG.STORAGE_KEY)).coins, 3);
  // A second incident never overwrites the first copy, and never starts over without its own.
  var second = saved.replace("41", "42");
  b.setItem(CONFIG.STORAGE_KEY, second);
  st.loadError = "unreadable";
  assert.equal(st.startOver().ok, true);
  assert.equal(b.getItem(CONFIG.STORAGE_KEY + ".unreadable"), saved);
  assert.equal(b.getItem(CONFIG.STORAGE_KEY + ".unreadable.2"), second);
  for (var k = 3; k <= CONFIG.UNREADABLE_COPIES; k++) b.setItem(CONFIG.STORAGE_KEY + ".unreadable." + k, "other " + k);
  var third = saved.replace("41", "43");
  b.setItem(CONFIG.STORAGE_KEY, third);
  st.loadError = "unreadable";
  assert.equal(st.startOver().ok, false, "no free slot: refuse rather than lose the save");
  assert.equal(b.getItem(CONFIG.STORAGE_KEY), third);
  Object.keys(b.mem).forEach(function (key) { if (key.indexOf(".unreadable.") !== -1) delete b.mem[key]; });
  // Damaged history entries are skipped, so they cannot make a healthy save unreadable.
  var dmg = Core.freshState();
  dmg.settings.page = 1;
  dmg.active = Core.Round.create(dmg, 1, seeded(41));
  dmg.active.items.forEach(function (it) { it.answered = true; it.correct = true; });
  dmg.rounds = [null, 7, "x", { id: "r1", at: 1, right: 1, total: 1, coins: 1 }];
  delete dmg.settings.page;
  var healed = Core.upgrade(JSON.parse(JSON.stringify(dmg)), 9);
  assert.equal(healed.rounds.length, 2);
  assert.equal(healed.active, null);
  // A healthy or merely mismatched storage cannot be started over this way.
  assert.equal(new Core.Storage(b).startOver().ok, false);
  b.setItem(CONFIG.STORAGE_KEY, saved);
  delete b.mem[CONFIG.STORAGE_KEY + ".unreadable"];
  // (b) this core.js paired with a words.js from before pages (half-finished update).
  var path = require("path");
  var Module = require("module");
  var corePath = path.join(__dirname, "..", "core.js");
  var wordsPath = path.join(__dirname, "..", "words.js");
  var realWords = require.cache[wordsPath], realCore = require.cache[corePath];
  var oldWords = { list: Core.Words.list.filter(function (w) { return w.page === 1; }).map(function (w) {
    return { id: w.id, en: w.en, he: w.he, pos: w.pos, marked: w.marked };
  }), families: [], avoid: [], idOf: Core.Words.idOf };
  var fake = new Module(wordsPath); fake.exports = oldWords; fake.loaded = true;
  require.cache[wordsPath] = fake;
  delete require.cache[corePath];
  var Skewed;
  try { Skewed = require("../core.js"); } finally { require.cache[wordsPath] = realWords; require.cache[corePath] = realCore; }
  assert.notEqual(Skewed, Core);
  var st2 = new Skewed.Storage(b);
  st2.load();
  assert.equal(st2.loadError, "mismatch");
  assert.equal(st2.save(function (s) { s.coins = 1; }).ok, false);
  assert.equal(st2.startOver().ok, false);
  assert.equal(b.getItem(CONFIG.STORAGE_KEY), saved);
  assert.deepEqual(Skewed.pages, []); // the settings screen lists only "all pages"
  // It still runs (every word it has, nothing saved) instead of crashing.
  assert.equal(Skewed.Round.create(Skewed.freshState(), 1, seeded(31)).items.length, CONFIG.ROUND_SIZE);
});

test("typed: the new page's awkward spellings can be typed on an iPad", function () {
  assert.ok(Core.Text.isCorrectTyped(Core.byId["cant-wait"], "can’t wait"));
  assert.ok(Core.Text.isCorrectTyped(Core.byId["cant-wait"], "Can't wait"));
  assert.ok(!Core.Text.isCorrectTyped(Core.byId["cant-wait"], "cant wait"));
  assert.ok(Core.Text.isCorrectTyped(Core.byId.congratulations, "congratulations"));
  assert.ok(Core.Text.isCorrectTyped(Core.byId["hi-tech-company"], "hi tech company"));
  assert.ok(Core.Text.isCorrectTyped(Core.byId["false"], "incorrect"));
  // Other spellings a pupil may fairly type.
  assert.ok(Core.Text.isCorrectTyped(Core.byId["stomach-ache"], "stomachache"));
  assert.ok(Core.Text.isCorrectTyped(Core.byId["hi-tech-company"], "High-Tech company"));
  assert.ok(Core.Text.isCorrectTyped(Core.byId["hi-tech-company"], "hitech company"));
  assert.ok(Core.Text.isCorrectTyped(Core.byId.everyday, "every day"));
  assert.ok(Core.Text.isCorrectTyped(Core.byId["a-shame"], "shame"));
  assert.ok(!Core.Text.isCorrectTyped(Core.byId["stomach-ache"], "stomach"));
  assert.ok(!Core.Text.isCorrectTyped(Core.byId.shop, "shopping mall"));
});

test("social media and social network are never options against each other", function () {
  var rng = seeded(24);
  for (var n = 0; n < 300; n++) {
    assert.ok(Core.Distractors.pick("social-media", 3, rng).indexOf("social-network") === -1);
    assert.ok(Core.Distractors.pick("social-network", 3, rng).indexOf("social-media") === -1);
  }
});

// ---------------- Storage ----------------
test("storage: failed write leaves state untouched; reload round-trips; unknown words dropped", function () {
  var b = memBackend();
  var st = new Core.Storage(b);
  st.load();
  assert.ok(st.save(function (s) { s.coins = 5; }).ok);
  var broken = { getItem: b.getItem, setItem: function () { throw new Error("quota"); } };
  st.backend = broken;
  var res = st.save(function (s) { s.coins = 99; s.settings.typing = false; });
  assert.equal(res.ok, false);
  assert.equal(st.state.coins, 5);
  assert.equal(st.state.settings.typing, true);

  var raw = JSON.parse(b.mem[CONFIG.STORAGE_KEY]);
  raw.words = { calm: { enHe: { c: 1, w: 0, s: 1 } }, "no-such-word": { enHe: { c: 9, w: 0, s: 9 } } };
  b.mem[CONFIG.STORAGE_KEY] = JSON.stringify(raw);
  var st2 = new Core.Storage(b);
  st2.load();
  assert.equal(st2.state.coins, 5);
  assert.equal(st2.state.words.calm.enHe.s, 1);
  assert.equal(st2.state.words.calm.heEn.s, 0);
  assert.ok(!st2.state.words["no-such-word"]);
});

test("storage: corrupt data is kept aside; a newer schema is never overwritten", function () {
  var b = memBackend();
  b.mem[CONFIG.STORAGE_KEY] = "{not json";
  var st = new Core.Storage(b);
  st.load();
  assert.equal(st.loadError, "corrupt");
  assert.equal(b.mem[CONFIG.STORAGE_KEY + ".corrupt"], "{not json");
  // A second incident (or relaunch) neither overwrites the first copy nor adds another.
  b.mem[CONFIG.STORAGE_KEY] = "{other junk";
  new Core.Storage(b).load();
  new Core.Storage(b).load();
  assert.equal(b.mem[CONFIG.STORAGE_KEY + ".corrupt"], "{not json");
  assert.equal(Object.keys(b.mem).length, 2);

  var b2 = memBackend();
  b2.mem[CONFIG.STORAGE_KEY] = JSON.stringify({ schema: CONFIG.SCHEMA + 1, coins: 50 });
  var st2 = new Core.Storage(b2);
  st2.load();
  assert.equal(st2.loadError, "tooNew");
  assert.equal(st2.save(function (s) { s.coins = 0; }).ok, false);
  assert.equal(JSON.parse(b2.mem[CONFIG.STORAGE_KEY]).coins, 50);
});

// ---------------- Writing ----------------
test("writing: points on the sheet add up to the test's 20, and 5 / 2 / 2 sentences", function () {
  var p = CONFIG.WRITING_PARTS;
  assert.equal(p.positive.points + p.negative.points + p.question.points, 20);
  assert.deepEqual([p.positive.need, p.negative.need, p.question.need], [5, 2, 2]);
});

test("writing store: texts are saved under their own key and never touch the word progress", function () {
  var b = memBackend();
  var st = new Core.Storage(b); st.load(1);
  st.save(function (s) { s.coins = 7; });
  var before = b.mem[CONFIG.STORAGE_KEY];
  var w = new Core.WritingStore(b).load();
  assert.equal(w.get("unforgettable-day"), "");
  assert.ok(w.set("unforgettable-day", "I went to Haifa.").ok);
  assert.ok(w.set("new-experience", "I tried sushi.").ok);
  assert.equal(b.mem[CONFIG.STORAGE_KEY], before);
  var again = new Core.WritingStore(b).load();
  assert.equal(again.get("unforgettable-day"), "I went to Haifa.");
  assert.equal(again.get("new-experience"), "I tried sushi.");
  // an emptied text is removed; the other stays
  assert.ok(again.set("unforgettable-day", "").ok);
  assert.deepEqual(JSON.parse(b.mem[CONFIG.WRITING_KEY]).texts, { "new-experience": "I tried sushi." });
  // odd ids are plain data
  assert.equal(again.get("constructor"), "");
  assert.equal(again.get("__proto__"), "");
});

test("writing store: a text of a task that no longer exists is kept", function () {
  var b = memBackend();
  b.mem[CONFIG.WRITING_KEY] = JSON.stringify({ schema: 1, texts: { "old-task": "I was there.", "new-experience": "x y" } });
  var w = new Core.WritingStore(b).load();
  assert.ok(w.set("new-experience", "I tried sushi.").ok);
  assert.equal(JSON.parse(b.mem[CONFIG.WRITING_KEY]).texts["old-task"], "I was there.");
});

test("writing store: a failed write changes nothing; a long text is cut at the limit", function () {
  var b = memBackend();
  var w = new Core.WritingStore(b).load();
  w.set("new-experience", "I tried sushi.");
  var real = b.setItem;
  b.setItem = function () { throw new Error("full"); };
  assert.equal(w.set("new-experience", "lost").ok, false);
  assert.equal(w.get("new-experience"), "I tried sushi.");
  b.setItem = real;
  var long = new Array(CONFIG.WRITING_MAX_CHARS + 50).join("a");
  assert.ok(w.set("new-experience", long).ok);
  assert.equal(w.get("new-experience").length, CONFIG.WRITING_MAX_CHARS);
});

test("writing store: an unreadable saved value is copied aside before anything is written over it", function () {
  ["not json {", JSON.stringify({ schema: 1, texts: ["a"] }), JSON.stringify({ schema: 1, texts: { a: 5, b: "kept text" } }), JSON.stringify("text")].forEach(function (bad) {
    var b = memBackend();
    b.mem[CONFIG.WRITING_KEY] = bad;
    var w = new Core.WritingStore(b).load();
    assert.equal(w.blocked, false);
    assert.equal(b.mem[CONFIG.WRITING_KEY + ".corrupt"], bad);
    assert.equal(b.mem[CONFIG.WRITING_KEY], bad, "load itself must not rewrite the value");
    // the readable entries of a half-readable value are still shown
    assert.equal(w.get("b"), bad.indexOf("kept text") !== -1 ? "kept text" : "");
    assert.ok(w.set("new-experience", "I tried sushi.").ok);
    assert.equal(new Core.WritingStore(b).load().get("b"), bad.indexOf("kept text") !== -1 ? "kept text" : "");
  });
  // a second, different incident gets its own copy
  var b2 = memBackend();
  b2.mem[CONFIG.WRITING_KEY + ".corrupt"] = "first";
  b2.mem[CONFIG.WRITING_KEY] = "second {";
  new Core.WritingStore(b2).load();
  assert.equal(b2.mem[CONFIG.WRITING_KEY + ".corrupt"], "first");
  assert.equal(b2.mem[CONFIG.WRITING_KEY + ".corrupt.2"], "second {");
});

test("writing store: when no copy can be made, or the value is from a newer version, saving is blocked", function () {
  var b = memBackend();
  b.mem[CONFIG.WRITING_KEY] = "broken {";
  b.setItem = function () { throw new Error("full"); };
  var w = new Core.WritingStore(b).load();
  assert.equal(w.blocked, true);
  assert.equal(w.set("new-experience", "x").ok, false);
  assert.equal(b.mem[CONFIG.WRITING_KEY], "broken {");

  var b2 = memBackend();
  var newer = JSON.stringify({ schema: CONFIG.WRITING_SCHEMA + 1, texts: { a: "b" } });
  b2.mem[CONFIG.WRITING_KEY] = newer;
  var w2 = new Core.WritingStore(b2).load();
  assert.equal(w2.blocked, true);
  assert.equal(w2.set("a", "c").ok, false);
  assert.equal(b2.mem[CONFIG.WRITING_KEY], newer);

  var b3 = memBackend();
  b3.getItem = function () { throw new Error("denied"); };
  assert.equal(new Core.WritingStore(b3).load().blocked, true);
});

test("writing store: two open copies of the app do not erase each other's texts", function () {
  var b = memBackend();
  var one = new Core.WritingStore(b).load();
  var two = new Core.WritingStore(b).load();
  assert.ok(two.set("unforgettable-day", "I went to Haifa.").ok);
  assert.ok(one.set("new-experience", "I tried sushi.").ok);
  assert.deepEqual(JSON.parse(b.mem[CONFIG.WRITING_KEY]).texts, { "unforgettable-day": "I went to Haifa.", "new-experience": "I tried sushi." });
  assert.equal(one.get("unforgettable-day"), "I went to Haifa.");
  // the saved value turned unreadable behind our back: nothing is written over it
  b.mem[CONFIG.WRITING_KEY] = "broken {";
  assert.equal(one.set("new-experience", "x").ok, false);
  assert.equal(b.mem[CONFIG.WRITING_KEY], "broken {");
  // storage was emptied (not broken): the texts in memory are written back
  delete b.mem[CONFIG.WRITING_KEY];
  assert.ok(two.set("last-birthday", "We ate cake.").ok);
  assert.equal(JSON.parse(b.mem[CONFIG.WRITING_KEY]).texts["unforgettable-day"], "I went to Haifa.");
});

// ---------------- Unseen ----------------
function answerAll(u, store, right) {
  u.questions.forEach(function (q, qi) {
    if (q.type === "choice") store.set(Core.Unseen.key(u.id, qi), String(right ? q.answer : (q.answer + 1) % q.options.length));
    if (q.type === "multi") store.set(Core.Unseen.key(u.id, qi), Core.Unseen.multiValue(right ? q.answers.slice().reverse() : [q.answers[0]]));
    if (q.type === "tf") q.items.forEach(function (it, i) { store.set(Core.Unseen.key(u.id, qi, i), (it[1] === right) ? "T" : "F"); });
  });
}
test("unseen: closed questions are marked; all right, all wrong, nothing answered", function () {
  Core.Unseen.texts.forEach(function (u) {
    var store = new Core.WritingStore(memBackend()).load();
    assert.equal(Core.Unseen.started(u, store), false);
    var none = Core.Unseen.mark(u, store);
    assert.equal(none.right, 0);
    assert.ok(none.total >= 2, u.id + ": too few closed points");
    none.questions.forEach(function (r, qi) {
      assert.equal(r === null, !Core.Unseen.isClosed(u.questions[qi]));
      if (r) assert.equal(r.answered, false);
    });
    answerAll(u, store, true);
    assert.equal(Core.Unseen.started(u, store), true);
    var all = Core.Unseen.mark(u, store);
    assert.equal(all.right, all.total, u.id);
    assert.ok(all.questions.every(function (r) { return r === null || (r.right && r.answered); }));
    answerAll(u, store, false);
    var bad = Core.Unseen.mark(u, store);
    assert.equal(bad.right, 0, u.id);
    assert.ok(bad.questions.every(function (r) { return r === null || (!r.right && r.answered); }));
  });
});

test("unseen: a half-answered true/false list scores only what is right, and answers of two texts do not mix", function () {
  var u = Core.Unseen.text("true-story-a");
  var store = new Core.WritingStore(memBackend()).load();
  var qi = 0; // the true/false question
  assert.equal(u.questions[qi].type, "tf");
  store.set(Core.Unseen.key(u.id, qi, 0), "F"); // right
  store.set(Core.Unseen.key(u.id, qi, 1), "F"); // wrong
  var r = Core.Unseen.mark(u, store);
  assert.equal(r.right, 1);
  assert.deepEqual(r.questions[qi], { right: false, answered: false, items: [true, false, null, null] });
  assert.equal(Core.Unseen.mark(Core.Unseen.text("true-story-b"), store).right, 0);
  assert.equal(Core.Unseen.started(Core.Unseen.text("true-story-b"), store), false);
  assert.equal(Core.Unseen.text("nope"), null);
});

test("unseen: only texts that are in the app are shown, with fixed numbered lines", function () {
  assert.equal(CONFIG.UNSEEN_ENABLED, true);
  assert.ok(Core.Unseen.shown.length >= 5);
  Core.Unseen.shown.forEach(function (u) {
    assert.ok(u.text.length > 0 && !u.page, u.id);
    var lines = Core.Unseen.lines(u);
    lines.forEach(function (l, i) {
      assert.equal(l.n, i + 1);
      assert.ok(l.text.length > 0 && l.text.length <= CONFIG.UNSEEN_LINE_CHARS, u.id + " line " + l.n);
    });
    // nothing lost or reordered by the wrapping
    assert.equal(lines.map(function (l) { return l.text; }).join(" "), u.text.join(" ").replace(/\s+/g, " "));
    assert.equal(lines[0].first, false);
  });
  var l = Core.Unseen.lines({ text: ["aaa bbb", "TITLE", "ccc"] });
  assert.deepEqual(l.map(function (x) { return [x.n, x.text, x.sub, x.first]; }),
    [[1, "aaa bbb", false, false], [2, "TITLE", true, true], [3, "ccc", false, true]]);
  assert.equal(Core.Unseen.lineRef({ lines: [7, 10] }), "lines 7-10");
  assert.equal(Core.Unseen.lineRef({ lines: [4, 4] }), "line 4");
  assert.equal(Core.Unseen.lineRef({}), "");
});

test("unseen: every question of a shown text names lines that hold its answer", function () {
  Core.Unseen.shown.forEach(function (u) {
    var lines = Core.Unseen.lines(u);
    assert.equal(u.questions.length, 6, u.id);
    u.questions.forEach(function (q, qi) {
      var where = u.id + " q" + (qi + 1);
      assert.ok(["choice", "open", "complete"].indexOf(q.type) !== -1, where + ": the test has only these types");
      assert.ok(Array.isArray(q.lines) && q.lines[0] >= 1 && q.lines[0] <= q.lines[1] && q.lines[1] <= lines.length, where);
      var inside = lines.slice(q.lines[0] - 1, q.lines[1]).map(function (l) { return l.text; }).join(" ");
      assert.ok(typeof q.ev === "string" && q.ev.length >= 8 && inside.indexOf(q.ev) !== -1, where + ": \"" + q.ev + "\" is not in " + Core.Unseen.lineRef(q));
      var m = /lines (\d+)-(\d+)/.exec(q.q);
      if (m) assert.deepEqual([Number(m[1]), Number(m[2])], q.lines, where + ": the question text names other lines");
    });
  });
});

// ---------------- Exam (test-format vocabulary) ----------------
test("exam: an exercise has ten different words of the practised page, none of which clash", function () {
  var E = Core.Exam;
  for (var seed = 1; seed <= 300; seed++) {
    var set = E.create({ page: 2 }, seeded(seed));
    assert.equal(set.words.length, CONFIG.EXAM_SET);
    assert.deepEqual(set.words.slice().sort(), set.bank.slice().sort());
    assert.equal(Object.keys(set.words.reduce(function (o, id) { o[id] = 1; return o; }, {})).length, CONFIG.EXAM_SET);
    set.words.forEach(function (a, i) {
      assert.equal(Core.byId[a].page, 2);
      set.words.slice(i + 1).forEach(function (b) {
        assert.equal(E.clash(Core.byId[a], Core.byId[b]), false, a + " with " + b);
      });
    });
  }
  // page 1 has no test-format content yet: the exercise falls back to the words that have
  assert.equal(E.create({ page: 1 }, seeded(5)).words.length, CONFIG.EXAM_SET);
  assert.equal(E.create({ page: 0 }, seeded(5)).words.length, CONFIG.EXAM_SET);
  assert.equal(E.clash(Core.byId["contract"], Core.byId["deal"]), true);
  assert.equal(E.clash(Core.byId["fee"], Core.byId["bill"]), true);
  assert.equal(E.clash(Core.byId["fee"], Core.byId["carrot"]), false);
  // pairs where one word also fits the other's gap sentence (found by the review, 2026-12-26)
  [["a-shame", "horrible"], ["a-shame", "clear"], ["originally", "in-fact"], ["plenty-of", "adequate"], ["essential", "adequate"],
   ["advertisement", "offer"], ["charge", "offer"], ["invention", "design"], ["assume", "agree"], ["false", "secret"],
   ["shop-assistant", "shop"], ["be-wrong", "lie"]].forEach(function (p) {
    assert.equal(E.clash(Core.byId[p[0]], Core.byId[p[1]]), true, p.join(" / "));
  });
});

test("exam: marking counts only the right choices and knows an unanswered row", function () {
  var E = Core.Exam;
  var set = E.create({ page: 2 }, seeded(7));
  var none = E.mark(set, {});
  assert.equal(none.right, 0);
  assert.equal(none.total, CONFIG.EXAM_SET);
  set.words.forEach(function (id) { assert.equal(none.items[id], null); });
  var answers = {};
  set.words.forEach(function (id) { answers[id] = id; });
  assert.equal(E.mark(set, answers).right, CONFIG.EXAM_SET);
  answers[set.words[0]] = set.words[1];
  answers[set.words[2]] = "";
  var r = E.mark(set, answers);
  assert.equal(r.right, CONFIG.EXAM_SET - 2);
  assert.equal(r.items[set.words[0]], false);
  assert.equal(r.items[set.words[2]], null);
  assert.equal(r.items[set.words[1]], true);
  assert.equal(E.mark(set, null).right, 0);
});

test("exam: the bank check finds changed verb forms and does not find words inside other words", function () {
  var E = Core.Exam;
  var items = E.bank("bank-2").items;
  assert.deepEqual(E.used("I picked up my gloves.", items), ["glove", "pick-up"]);
  assert.deepEqual(E.used("She SOLVED the problem at the Shopping Mall", items), ["solve", "shopping-mall"]);
  assert.deepEqual(E.used("He is solving it.", items), ["solve"]);
  assert.deepEqual(E.used("The flagship was unlucky.", items), []);
  assert.deepEqual(E.used("", items), []);
  assert.deepEqual(E.used(null, items), []);
  assert.deepEqual(E.used("I didn\u2019t lie; she was lying and they got back.", ["lie", "get-back"]), ["lie", "get-back"]);
  assert.deepEqual(E.used("I like it and I believe her.", ["lie"]), []);
  assert.deepEqual(E.used("We were wrong, so some soup.", ["be-wrong", "so"]), ["be-wrong", "so"]);
  assert.deepEqual(E.used("I have a stomachache and a credit-card.", ["stomach-ache", "credit-card"]), ["stomach-ache", "credit-card"]);
  // Past Simple is what she will write: every bank verb is found in its past form
  [["She lied to me yesterday.", "lie"], ["We agreed with him.", "agree"], ["He refused to come.", "refuse"],
   ["I convinced my mom.", "convince"], ["She solved it.", "solve"], ["My dad picked me up at five.", "pick-up"],
   ["He picked up the phone.", "pick-up"], ["I breathed slowly.", "breathe"], ["They offered me a job.", "offer"],
   ["The doctor operated on him.", "operate"], ["They charged us ten shekels.", "charge"], ["The ball rolled away.", "roll"],
   ["I assumed she was asleep.", "assume"], ["It occurred last year.", "occur"], ["We got back late.", "get-back"],
   ["I got my money back.", "get-back"], ["She missed a chance.", "miss-a-chance"], ["She missed her chance.", "miss-a-chance"],
   ["I was wrong.", "be-wrong"], ["I wasn't wrong.", "be-wrong"], ["She designed a dress.", "design"],
   ["I tore the paper.", "tear"], ["He works at a hi tech company.", "hi-tech-company"], ["a high-tech company", "hi-tech-company"]
  ].forEach(function (x) { assert.deepEqual(E.used(x[0], [x[1]]), [x[1]], x[0]); });
  assert.deepEqual(E.used("I like some of the agreement.", ["lie", "so", "agree"]), []);
  assert.deepEqual(E.used("I feed my cat.", ["fee"]), []);
  assert.deepEqual(E.used("He stepped back and we shopped. Two fees.", ["step", "shop", "fee"]), ["step", "shop", "fee"]);
  assert.equal(E.bank("nope"), null);
  assert.equal(E.bankKey("bank-1", 3), "b/bank-1/3");
});

test("exam: the bank report counts items used once and names repeated ones", function () {
  var E = Core.Exam;
  var bank = E.bank("bank-2");
  var rep = E.bankReport(bank, ["I was lucky and found my glove.", "The engineer solved it.", "", "A lucky flag."]);
  assert.equal(rep.rows.length, CONFIG.BANK_SENTENCES);
  assert.deepEqual(rep.rows[0], ["lucky", "glove"]);
  assert.deepEqual(rep.rows[1], ["solve", "engineer"]);
  assert.deepEqual(rep.rows[2], []);
  assert.deepEqual(rep.repeated, ["lucky"]);
  assert.equal(rep.once, 4);
  assert.equal(E.bankReport(bank, []).once, 0);
});

test("writing: only Past Simple sentences are counted, as positive, negative or question", function () {
  var c = Core.Writing.count;
  assert.deepEqual(c(""), { positive: 0, negative: 0, question: 0 });
  assert.deepEqual(c(null), { positive: 0, negative: 0, question: 0 });
  assert.deepEqual(c("Hi Dana,\nI went to Eilat. We swam in the sea! It was great."), { positive: 3, negative: 0, question: 0 });
  // iPad curly apostrophe, "did not", misspellings, was / were / could
  assert.deepEqual(c("I didn’t see dolphins. We did not eat fish. He didnt come. It wasn't hot. They weren't late. I couldn't sleep. It was not fun. I did'nt go. He didn,t come. We dident eat."),
    { positive: 0, negative: 10, question: 0 });
  // a negative question is a question; "!?" too
  assert.deepEqual(c("Did you have fun? Didn't you go?  What did you do!? Were you there? Was it fun?"), { positive: 0, negative: 0, question: 5 });
  // sentences on separate lines without a full stop still count; one word does not
  assert.deepEqual(c("I visited my aunt\nWe ate pizza\nOk.\nWent."), { positive: 2, negative: 0, question: 0 });
  assert.deepEqual(c("We waited... Then we left."), { positive: 2, negative: 0, question: 0 });
  assert.deepEqual(c("I did nothing. She was notable."), { positive: 2, negative: 0, question: 0 });
});

test("writing: greetings, sign-offs and present-tense sentences never make a part look complete", function () {
  var c = Core.Writing.count;
  var zero = { positive: 0, negative: 0, question: 0 };
  assert.deepEqual(c("Hi Dana!\nDear Dana,\nHello Dana. Good bye!\nYour friend, Noa\nKisses, Noa\nSee you soon!\nLove, Noa\nWrite back soon!"), zero);
  assert.deepEqual(c("How are you? I am fine. Thank you for your message! I don't like fish. Do you like it? I can't swim. I need a bed. It is red."), zero);
  // the reviewer's letter: two real past sentences, not seven
  assert.deepEqual(c("Hi Dana!\nHow are you? I am fine. Thank you for your message!\nI went to Eilat. We swam.\nGood bye!\nYour friend, Noa\nKisses, Noa"),
    { positive: 2, negative: 0, question: 0 });
  // prices, times and one-letter words do not split or swallow sentences
  assert.deepEqual(c("It cost 5.50 shekels. We ate at 8:30 p.m. and left\u2026 Then we went home."), { positive: 3, negative: 0, question: 0 });
  assert.deepEqual(c("I got an A. My mom was happy."), { positive: 2, negative: 0, question: 0 });
  assert.deepEqual(c("From there we walked. Dear grandma came too."), { positive: 2, negative: 0, question: 0 });
});

test("writing store: a value saved by a newer version is never written over, whatever its shape", function () {
  [{ schema: 2, items: [1] }, { schema: 2, texts: { a: "b" } }, { schema: 9 }].forEach(function (v) {
    var b = memBackend();
    var newer = JSON.stringify(v);
    b.mem[CONFIG.WRITING_KEY] = newer;
    var w = new Core.WritingStore(b).load();
    assert.equal(w.blocked, true);
    assert.equal(w.set("a", "c").ok, false);
    assert.equal(b.mem[CONFIG.WRITING_KEY], newer);
    assert.equal(b.mem[CONFIG.WRITING_KEY + ".corrupt"], undefined);
  });
  // ...also when it appears while the app is open
  var b2 = memBackend();
  var w2 = new Core.WritingStore(b2).load();
  b2.mem[CONFIG.WRITING_KEY] = JSON.stringify({ schema: 2, items: [] });
  assert.equal(w2.set("a", "c").ok, false);
  assert.equal(b2.mem[CONFIG.WRITING_KEY], JSON.stringify({ schema: 2, items: [] }));
});

test("writing: adjectives and look-alike words are not past verbs; subject questions and p.m. are handled", function () {
  var c = Core.Writing.count;
  assert.deepEqual(c("I am tired. I am so excited! It is a bit cold. I'm very bored."), { positive: 0, negative: 0, question: 0 });
  assert.deepEqual(c("I was tired. We visited Haifa. I overslept. The boat sank."), { positive: 4, negative: 0, question: 0 });
  assert.deepEqual(c("What happened to you? Who went with you? How are you?"), { positive: 0, negative: 0, question: 2 });
  assert.deepEqual(c("We arrived at 8 p.m. Then we ate pizza."), { positive: 2, negative: 0, question: 0 });
  assert.deepEqual(c("We ate at 8:30 p.m. and went home."), { positive: 1, negative: 0, question: 0 });
  // a full model answer gives exactly 5 / 2 / 2
  assert.deepEqual(c("Hi Dana!\nLast week I went to Eilat. We stayed in a hotel. I swam in the sea. We ate fish. It was great.\n" +
    "I didn't see dolphins. We didn't visit the museum.\nDid you have a good week? Where did you go?\nLove, Noa"),
    { positive: 5, negative: 2, question: 2 });
});

test("writing store: reloading after the device emptied its storage keeps the texts in memory", function () {
  var b = memBackend();
  var w = new Core.WritingStore(b).load();
  w.set("new-experience", "I tried sushi.");
  delete b.mem[CONFIG.WRITING_KEY];
  w.load();
  assert.equal(w.get("new-experience"), "I tried sushi.");
  assert.ok(w.set("last-birthday", "We ate cake.").ok);
  assert.deepEqual(JSON.parse(b.mem[CONFIG.WRITING_KEY]).texts, { "new-experience": "I tried sushi.", "last-birthday": "We ate cake." });
});

// ---------------- Verbs ----------------
test("verbs: the book's list - 75 verbs in 16 groups, no verb twice, Hebrew for each", function () {
  var V = Core.Verbs;
  assert.equal(V.groups.length, 16);
  assert.equal(V.list.length, 75);
  var bases = {}, pasts = {};
  V.list.forEach(function (v) {
    assert.match(v.base, /^[a-z]+$/);
    assert.match(v.past, /^[a-z]+$/);
    assert.ok(/[\u0590-\u05FF]/.test(v.he), v.base);
    assert.ok(!bases[v.base], "twice: " + v.base);
    assert.ok(!pasts[v.past], "two verbs with the past form " + v.past);
    bases[v.base] = true; pasts[v.past] = true;
    assert.equal(V.byBase(v.base), v);
  });
  V.groups.filter(function (g) { return g.name === "stay the same"; })[0].verbs.forEach(function (v) { assert.equal(v.base, v.past); });
  [["say", "said"], ["break", "broke"], ["bite", "bit"], ["lie", "lay"], ["go", "went"], ["teach", "taught"], ["read", "read"]].forEach(function (p) {
    assert.equal(V.byBase(p[0]).past, p[1]);
  });
  assert.equal(V.byBase("constructor"), null);
  assert.equal(V.byBase("nope"), null);
});

test("verbs: a round has ten different verbs, starts with missed ones, and every choice has one right answer", function () {
  var V = Core.Verbs;
  for (var seed = 1; seed <= 200; seed++) {
    var mode = V.modes[seed % 3];
    var weak = ["say", "break", "lie", "nope", "go", "buy", "win", "cut"];
    var r = V.create(mode, weak, seeded(seed));
    assert.equal(r.items.length, CONFIG.VERB_ROUND);
    var seen = {};
    r.items.forEach(function (it) {
      assert.ok(V.byBase(it.base) && !seen[it.base], it.base);
      seen[it.base] = true;
      assert.equal(it.retry, false);
      var verb = V.byBase(it.base);
      // "cut - cut" is never asked towards the base form: the word shown would be the answer
      if (verb.base === verb.past) assert.equal(it.dir, "toPast", it.base);
      if (mode === "choice") {
        // no made-up wrong form that is a real word, and none that is another verb's form
        it.options.forEach(function (o) {
          assert.ok(["lied", "costed", "waked", "seed", "sawed", "felled", "founded", "singed", "putted"].indexOf(o) === -1, it.base + ": " + o);
        });
        if (it.dir === "toBase") {
          var sameLetter = V.list.filter(function (o) { return o !== verb && o.base.charAt(0) === verb.base.charAt(0); }).length;
          var shown = it.options.filter(function (o) { return o !== verb.base && o.charAt(0) === verb.base.charAt(0); }).length;
          assert.equal(shown, Math.min(sameLetter, CONFIG.OPTIONS - 1), it.base + ": the first letter gives the answer away");
        }
        assert.equal(it.kind, "choice");
        assert.equal(it.options.length, CONFIG.OPTIONS);
        assert.equal(new Set(it.options).size, CONFIG.OPTIONS, it.base + ": repeated option");
        assert.equal(it.options.filter(function (o) { return V.check(it, o); }).length, 1, it.base + ": " + it.options.join(","));
      } else {
        assert.equal(it.kind, "typed");
        assert.equal(it.dir, mode);
      }
    });
    var weakIn = r.items.filter(function (it) { return weak.indexOf(it.base) !== -1; }).length;
    assert.ok(weakIn >= CONFIG.VERB_WEAK_PER_ROUND, "missed verbs come back: " + weakIn);
  }
  assert.equal(V.create("toPast", null, seeded(3)).items.length, CONFIG.VERB_ROUND);
});

test("verbs: checking a typed answer, and the usual wrong forms as options", function () {
  var V = Core.Verbs;
  var toPast = { base: "break", dir: "toPast", kind: "typed" };
  assert.equal(V.shown(toPast), "break");
  assert.equal(V.answer(toPast), "broke");
  assert.equal(V.check(toPast, " Broke "), true);
  assert.equal(V.check(toPast, "breaked"), false);
  assert.equal(V.check(toPast, "broked"), false);
  assert.equal(V.check(toPast, ""), false);
  assert.equal(V.check(toPast, null), false);
  var toBase = { base: "lie", dir: "toBase", kind: "typed" };
  assert.equal(V.shown(toBase), "lay");
  assert.equal(V.check(toBase, "lie"), true);
  assert.equal(V.check(toBase, "lay"), false);
  assert.equal(V.check(toPast, "broke."), true);
  assert.equal(V.check(toBase, "to lie"), true);
  assert.equal(V.check(toBase, "to"), false);
  assert.equal(V.check(toPast, "to broke"), false);
  assert.equal(V.overPast("began"), "beganned");
  // past -> present: the same-form verbs she missed do not use up the places of her other misses
  for (var w = 1; w <= 50; w++) {
    var rr = V.create("toBase", ["cut", "read", "put", "hit", "let", "say"], seeded(w));
    assert.ok(rr.items.some(function (it) { return it.base === "say"; }), "seed " + w);
  }
  assert.equal(V.regular("cut"), "cutted");
  assert.equal(V.regular("run"), "runned");
  assert.equal(V.regular("swim"), "swimmed");
  assert.equal(V.regular("begin"), "beginned");
  assert.equal(V.regular("keep"), "keeped");
  assert.equal(V.regular("draw"), "drawed");
  assert.equal(V.overPast("got"), "gotted");
  // lie -> "lied" is a real past form (of the other "lie"): never shown as wrong
  for (var s = 1; s <= 50; s++) assert.equal(V.options(V.byBase("lie"), "toPast", seeded(s)).indexOf("lied"), -1);
  assert.equal(V.regular("say"), "sayed");
  assert.equal(V.regular("fly"), "flied");
  assert.equal(V.regular("drive"), "drived");
  assert.equal(V.overPast("broke"), "broked");
  assert.equal(V.overPast("went"), "wented");
  var opts = V.options(V.byBase("say"), "toPast", seeded(1));
  assert.ok(opts.indexOf("said") !== -1 && opts.indexOf("sayed") !== -1);
});

test("verbs: the list of missed verbs - newest first, a right answer removes, unknown text is ignored", function () {
  var V = Core.Verbs;
  assert.deepEqual(V.parseWeak("say,break,nope,say,,constructor"), ["say", "break"]);
  assert.deepEqual(V.parseWeak(""), []);
  assert.deepEqual(V.parseWeak(null), []);
  assert.deepEqual(V.nextWeak(["say", "break"], "go", false), ["go", "say", "break"]);
  assert.deepEqual(V.nextWeak(["say", "break"], "break", false), ["break", "say"]);
  assert.deepEqual(V.nextWeak(["say", "break"], "say", true), ["break"]);
  assert.deepEqual(V.nextWeak(["say"], "nope", false), ["say"]);
  var long = V.list.map(function (v) { return v.base; });
  assert.equal(V.nextWeak(long, "say", false).length, CONFIG.VERB_WEAK_MAX);
  // kept in the texts store as an ordinary string, next to the texts
  var store = new Core.WritingStore(memBackend()).load();
  store.set("unforgettable-day", "I went.");
  store.set(V.weakKey, ["say", "go"].join(","));
  assert.deepEqual(V.parseWeak(new Core.WritingStore(store.backend).load().get(V.weakKey)), ["say", "go"]);
  assert.equal(store.get("unforgettable-day"), "I went.");
});

test("writing: 'bit' counts as a past verb, 'a bit' does not", function () {
  var c = Core.Writing.count;
  assert.deepEqual(c("The dog bit me."), { positive: 1, negative: 0, question: 0 });
  assert.deepEqual(c("It is a bit cold. I am a little bit sad."), { positive: 0, negative: 0, question: 0 });
  assert.deepEqual(c("Every bit helps. It is one bit of news. Bit by bit."), { positive: 0, negative: 0, question: 0 });
  assert.deepEqual(c("A snake bit him."), { positive: 1, negative: 0, question: 0 });
});

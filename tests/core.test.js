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

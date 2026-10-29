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
  var round = Core.Round.create(s, 1, seeded(2));
  round.items.forEach(function (i) { assert.ok(Core.byId[i.wordId].marked, i.wordId); });
  var s2 = Core.freshState();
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
  for (var n = 0; n < 400 && Core.Stats.counts(s).mastered < Core.Words.list.length; n++) {
    playRound(s, rng, function (it) { return rng() < 0.85 ? rightAnswer(it) : wrongAnswer(it); });
  }
  assert.equal(Core.Stats.counts(s).mastered, Core.Words.list.length, "stuck after " + n + " rounds");
  assert.ok(s.coins > 0);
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

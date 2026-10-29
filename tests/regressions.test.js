"use strict";
// Regressions from the independent review (2026-10-29, Opus fallback for Fable).
var test = require("node:test");
var assert = require("node:assert/strict");
var Core = require("../core.js");

function seeded(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Finding 1: with real, increasing timestamps a learning word must not be
// skipped for many rounds in a row (it used to starve behind ever-missed words).
test("no learning word waits more than a few rounds to be asked", function () {
  [0.9, 0.7, 0.5].forEach(function (acc, k) {
    var s = Core.freshState();
    var rng = seeded(100 + k);
    var waiting = {}; var worst = 0; var worstId = null; var clock = 1;
    for (var n = 0; n < 300; n++) {
      s.active = Core.Round.create(s, clock, rng);
      var asked = {};
      while (!Core.Round.isOver(s.active)) {
        var it = Core.Round.current(s.active);
        asked[it.wordId] = true;
        var ok = rng() < acc;
        var a = it.kind === "typed" ? (ok ? Core.byId[it.wordId].en : "zz") : (ok ? it.wordId : it.options.filter(function (o) { return o !== it.wordId; })[0]);
        Core.Round.answer(s, a, ++clock, rng);
        Core.Round.advance(s);
      }
      Core.Round.finish(s, ++clock);
      Core.Words.list.forEach(function (w) {
        var learning = Core.Progress.level(s, w.id) >= 1 && Core.Progress.nextKind(s, w.id, true);
        waiting[w.id] = asked[w.id] || !learning ? 0 : (waiting[w.id] || 0) + 1;
        if (waiting[w.id] > worst) { worst = waiting[w.id]; worstId = w.id; }
      });
    }
    assert.ok(worst <= 4, "accuracy " + acc + ": " + worstId + " waited " + worst + " rounds");
  });
});

// Finding 2: a saved round pointing at a word id that no longer exists (as an
// option, not just as the asked word) must be dropped, not crash the screen.
test("a saved round with an unknown option id is dropped on load", function () {
  var s = Core.freshState();
  s.active = Core.Round.create(s, 1, seeded(1));
  s.active.items[0].options[1] = "no-such-word";
  assert.equal(Core.upgrade(JSON.parse(JSON.stringify(s))).active, null);
});

// Finding 3: gentle (עדין) and soft (רך) are each a fair translation of the other.
test("gentle and soft are never options against each other", function () {
  var rng = seeded(3);
  for (var n = 0; n < 300; n++) {
    assert.ok(Core.Distractors.pick("gentle", 3, rng).indexOf("soft") === -1);
    assert.ok(Core.Distractors.pick("soft", 3, rng).indexOf("gentle") === -1);
  }
});

// Finding 4: shared meanings with a trailing preposition, and hyphens.
test("typed: 'take care of' is right for treat (לטפל); hyphens count as spaces", function () {
  assert.ok(Core.Text.isCorrectTyped(Core.byId.treat, "take care of"));
  assert.ok(Core.Text.isCorrectTyped(Core.byId["get-together"], "get-together"));
  assert.ok(!Core.Text.isCorrectTyped(Core.byId.treat, "take it easy"));
});

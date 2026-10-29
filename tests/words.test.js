"use strict";
var test = require("node:test");
var assert = require("node:assert/strict");
var Words = require("../words.js");
var Core = require("../core.js");

test("the page: 87 words, 53 highlighted, ids unique, every entry complete", function () {
  assert.equal(Words.list.length, 87);
  assert.equal(Words.list.filter(function (w) { return w.marked; }).length, 53);
  var ids = {};
  Words.list.forEach(function (w) {
    assert.ok(!ids[w.id], "duplicate id " + w.id);
    ids[w.id] = true;
    assert.ok(w.en.trim() === w.en && w.en.length > 0, "bad en " + JSON.stringify(w.en));
    assert.ok(Array.isArray(w.he) && w.he.length > 0, w.id + " has no Hebrew");
    w.he.forEach(function (h) { assert.ok(/[֐-׿]/.test(h), w.id + ": not Hebrew: " + h); });
    assert.ok(["v", "n", "adj", "adv", "phr"].indexOf(w.pos) !== -1, w.id + " bad pos " + w.pos);
  });
  // The page is one alphabetical list (add → variety); keeps a typo'd edit visible.
  var sorted = Words.list.map(function (w) { return w.en; }).slice().sort();
  assert.deepEqual(Words.list.map(function (w) { return w.en; }), sorted);
});

test("every family / avoid reference names a real word", function () {
  Words.families.concat(Words.avoid).forEach(function (group) {
    assert.ok(group.length >= 2);
    group.forEach(function (id) { assert.ok(Core.byId[id], "unknown id " + id); });
  });
});

test("words sharing a Hebrew translation are exactly the known pairs (so an edit can't add one silently)", function () {
  var byGloss = {};
  Words.list.forEach(function (w) {
    w.he.forEach(function (h) {
      var k = Core.Text.glossKey(h);
      (byGloss[k] = byGloss[k] || []).push(w.id);
    });
  });
  var shared = Object.keys(byGloss).filter(function (k) { return byGloss[k].length > 1; })
    .map(function (k) { return k + ": " + byGloss[k].join(" + "); }).sort();
  assert.deepEqual(shared, [
    "לאסוף: collect + gather",
    "להתאסף: gather + get-together",
    "לטפל: take-care-of + treat"
  ]);
});

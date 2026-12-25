"use strict";
var test = require("node:test");
var assert = require("node:assert/strict");
var Words = require("../words.js");
var Core = require("../core.js");

test("the pages: 87 words (53 highlighted) + 86 words (none highlighted), ids unique, every entry complete", function () {
  var onPage = function (p) { return Words.list.filter(function (w) { return w.page === p; }); };
  assert.deepEqual(Words.pages, [1, 2]);
  assert.equal(Words.currentPage, 2);
  assert.equal(onPage(1).length, 87);
  assert.equal(onPage(1).filter(function (w) { return w.marked; }).length, 53);
  assert.equal(onPage(2).length, 86);
  assert.equal(onPage(2).filter(function (w) { return w.marked; }).length, 0);
  assert.equal(Words.list.length, 87 + 86);
  var ids = {};
  Words.list.forEach(function (w) {
    assert.ok(!ids[w.id], "duplicate id " + w.id);
    ids[w.id] = true;
    assert.ok(w.en.trim() === w.en && w.en.length > 0, "bad en " + JSON.stringify(w.en));
    assert.ok(Array.isArray(w.he) && w.he.length > 0, w.id + " has no Hebrew");
    w.he.forEach(function (h) { assert.ok(/[֐-׿]/.test(h), w.id + ": not Hebrew: " + h); });
    assert.ok(["v", "n", "adj", "adv", "phr"].indexOf(w.pos) !== -1, w.id + " bad pos " + w.pos);
    // Ids go into HTML attributes and storage keys: plain letters and hyphens only.
    assert.ok(/^[a-z]+(-[a-z]+)*$/.test(w.id), "bad id " + w.id);
    // A typed answer must be typeable: no brackets in the English.
    assert.ok(!/[()\[\]]/.test(w.en), "brackets in " + w.en);
  });
  // The same English never appears on two pages (a typed answer would be ambiguous).
  // The same goes for the extra accepted spellings.
  var ens = [];
  Words.list.forEach(function (w) { [w.en].concat(w.alt).forEach(function (e) { ens.push(Core.Text.normalize(e)); }); });
  assert.equal(new Set(ens).size, ens.length);
  // Each page is one alphabetical list (add → variety, a shame → website), capitals
  // aside ("Congratulations!"); keeps a typo'd edit visible.
  Words.pages.forEach(function (p) {
    var en = onPage(p).map(function (w) { return w.en; });
    var sorted = en.slice().sort(function (a, b) { var x = a.toLowerCase(), y = b.toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; });
    assert.deepEqual(en, sorted);
  });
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
    "לא נכון: false + incorrect",
    "לאסוף: collect + gather",
    "להתאסף: gather + get-together",
    "לטפל: take-care-of + treat"
  ]);
});

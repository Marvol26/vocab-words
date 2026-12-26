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

test("writing tasks: the two school tasks plus at least five more, ids fixed and unique, every field filled", function () {
  var tasks = Words.writing;
  assert.ok(tasks.length >= 7, "expected the 2 school tasks and at least 5 more");
  assert.deepEqual(tasks.slice(0, 2).map(function (t) { return t.id; }), ["unforgettable-day", "new-experience"]);
  var ids = {};
  tasks.forEach(function (t) {
    assert.match(t.id, /^[a-z]+(-[a-z]+)*$/, "bad id " + t.id);
    assert.ok(!ids[t.id], "duplicate id " + t.id);
    ids[t.id] = true;
    ["title", "prompt", "positive", "negative", "question", "he"].forEach(function (f) {
      assert.ok(typeof t[f] === "string" && t[f].trim() === t[f] && t[f].length > 3, t.id + ": bad " + f);
    });
    assert.ok(!/[\u0590-\u05FF]/.test(t.title + t.prompt + t.positive + t.negative + t.question), t.id + ": Hebrew in the English text");
    assert.ok(/[\u0590-\u05FF]/.test(t.he), t.id + ": no Hebrew help");
  });
  assert.equal(Core.Writing.tasks.length, tasks.length);
  assert.equal(Core.Writing.task("new-experience").title, "A New Experience");
  assert.equal(Core.Writing.task("nope"), null);
});

test("unseen sets: six on the workbook texts (no copied text) and at least five new texts, every question complete", function () {
  var all = Words.unseens;
  assert.equal(Core.Unseen.texts.length, all.length, "a set was filtered out as malformed");
  var book = all.filter(function (u) { return u.page; });
  var extra = all.filter(function (u) { return !u.page; });
  assert.equal(book.length, 6);
  assert.ok(extra.length >= 5);
  var ids = {};
  all.forEach(function (u) {
    assert.match(u.id, /^[a-z]+(-[a-z]+)*$/, "bad id " + u.id);
    assert.ok(!ids[u.id], "duplicate id " + u.id);
    ids[u.id] = true;
    assert.ok(u.kind === "story" || u.kind === "article", u.id);
    if (u.page) {
      // the publisher's text must never be pasted into this public app
      assert.deepEqual(u.text, [], u.id + ": a workbook set must not carry the text");
      assert.ok(u.page >= 58 && u.page <= 63 && (u.set === 1 || u.set === 2), u.id);
    } else {
      var words = u.text.join(" ").split(/\s+/).length;
      assert.ok(words >= 150 && words <= 260, u.id + ": " + words + " words");
      assert.ok(u.glossary.length >= 3, u.id);
      u.glossary.forEach(function (g) {
        assert.ok(u.text.join(" ").toLowerCase().indexOf(g[0].toLowerCase()) !== -1, u.id + ": glossary word not in the text: " + g[0]);
        assert.ok(/[\u0590-\u05FF]/.test(g[1]), u.id + ": no Hebrew for " + g[0]);
      });
    }
    assert.ok(u.questions.length >= 5, u.id);
    if (u.page) assert.equal(u.questions[u.questions.length - 1].type, "think", u.id + ": the opinion question comes last");
    var types = {};
    u.questions.forEach(function (q, qi) {
      var where = u.id + " q" + (qi + 1);
      types[q.type] = true;
      assert.ok(typeof q.q === "string" && q.q.length > 5 && !/[\u0590-\u05FF]/.test(q.q), where);
      if (q.type === "choice") {
        assert.equal(q.options.length, 4, where);
        assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, where);
      } else if (q.type === "multi") {
        assert.equal(q.options.length, 5, where);
        assert.equal(q.answers.length, 2, where);
        assert.ok(q.answers[0] !== q.answers[1] && q.answers.every(function (a) { return Number.isInteger(a) && a >= 0 && a < 5; }), where);
        assert.match(q.q, /TWO/, where);
      } else if (q.type === "tf") {
        assert.equal(q.items.length, 4, where);
        q.items.forEach(function (it) { assert.ok(typeof it[0] === "string" && typeof it[1] === "boolean", where); });
        var trues = q.items.filter(function (it) { return it[1]; }).length;
        assert.ok(trues >= 1 && trues <= 3, where + ": all true or all false gives the answer away");
      } else if (q.type === "open" || q.type === "complete") {
        assert.ok(typeof q.key === "string" && q.key.length > 3, where + ": no model answer");
        if (q.type === "complete") assert.match(q.q, /\.\.\.$/, where);
      } else {
        assert.equal(q.type, "think", where);
      }
      if (q.options) assert.equal(new Set(q.options).size, q.options.length, where + ": repeated option");
    });
    assert.ok((types.choice || types.multi) && (u.page ? types.tf : true) && (types.open || types.complete), u.id + ": needs closed and typed questions");
    // test format: circle, answer, complete - all three in every shown text
    if (!u.page) assert.ok(types.choice && types.open && types.complete, u.id);
  });
});

test("exam content: every word of page 2 has a definition and a gap sentence that do not give the word away", function () {
  var page2 = Words.list.filter(function (w) { return w.page === 2; });
  assert.equal(Core.Exam.words.length, page2.length);
  assert.deepEqual(Object.keys(Words.exam).filter(function (id) { return !Core.byId[id]; }), [], "content for a word that is not in the list");
  var defs = {};
  page2.forEach(function (w) {
    var e = Words.exam[w.id];
    assert.ok(e, w.en);
    assert.ok(e.def.length >= 6 && !/[\u0590-\u05FF]/.test(e.def), w.en);
    assert.ok(!defs[e.def], "same definition twice: " + e.def);
    defs[e.def] = true;
    assert.equal(e.gap.split("___").length, 2, w.en + ": exactly one gap");
    // the school uses American spelling
    assert.ok(!/colour|favourite|\bmaths\b|programme|\bgrey\b|\bfilm starts|\bcinema\b|\bMum\b|\bpupils?\b/.test(e.def + " " + e.gap), w.en + ": British spelling");
    // the first word of the item must not appear in its own definition or sentence
    var key = w.en.toLowerCase().replace(/[^a-z ]/g, "").split(" ").filter(function (x) { return x.length > 3; });
    key.forEach(function (k) {
      assert.ok(e.gap.toLowerCase().indexOf(k) === -1, w.en + ": the sentence contains the word");
      if (w.en.indexOf(" ") === -1) assert.ok(e.def.toLowerCase().indexOf(k) === -1, w.en + ": the definition contains the word");
    });
  });
  Words.examAvoid.forEach(function (p) {
    assert.equal(p.length, 2);
    p.forEach(function (id) { assert.ok(Core.byId[id], "unknown word in EXAM_AVOID: " + id); });
  });
  Object.keys(Words.forms).forEach(function (id) { assert.ok(Core.byId[id], "unknown word in FORMS: " + id); });
});

test("exam content: six banks of twelve different words, no word in two banks", function () {
  assert.equal(Core.Exam.banks.length, Words.banks.length, "a bank was filtered out as malformed");
  assert.equal(Words.banks.length, 6);
  var seen = {};
  Words.banks.forEach(function (b) {
    assert.match(b.id, /^bank-[0-9]+$/);
    assert.equal(b.items.length, 12, b.id);
    b.items.forEach(function (id) {
      assert.ok(Core.byId[id], b.id + ": unknown word " + id);
      assert.ok(!seen[id], id + " is in two banks");
      seen[id] = true;
      // each item is found in a plain sentence that uses it
      assert.deepEqual(Core.Exam.used("We saw " + Core.byId[id].en + " there.", [id]), [id], id);
    });
  });
});

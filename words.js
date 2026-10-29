"use strict";
// Word list — transcribed from the "NEW WORDS" page (English/IMG_3142.JPG).
// Content, not UI text: edit freely, then run `npm test` (tests/words.test.js
// checks every id/gloss/family/avoid reference) and `node tools/bump-version.js`.
//
// Fields: en (as printed), he (first = main translation, rest = alternatives,
// from the handwritten notes), pos (v/n/adj/adv/phr — used to pick plausible
// wrong options), marked (highlighted orange on the page), and an optional 5th
// field: a fixed id. Progress is stored by id, and the id is derived from `en`,
// so when respelling a word that has progress, keep its old id as the 5th field
// (e.g. ["directions", [...], "n", true, "direction"]).
//
// FAMILIES: look-alike words, offered as wrong options for each other — this is
// what makes multiple choice real practice (excited vs exciting).
// AVOID: same or near-same Hebrew meaning — never offered as wrong options for
// each other, because then a "wrong" option would actually be right.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.VocabWords = factory();
})(typeof self !== "undefined" ? self : this, function () {
  var W = [
    ["add", ["להוסיף"], "v", false],
    ["adjust", ["להסתגל", "לכוונן"], "v", true],
    ["admire", ["להעריץ"], "v", true],
    ["adventure", ["הרפתקה"], "n", false],
    ["amazing", ["מדהים"], "adj", false],
    ["annual", ["שנתי"], "adj", true],
    ["blog", ["יומן רשת", "בלוג"], "n", true],
    ["business", ["עסק"], "n", true],
    ["calm", ["רגוע"], "adj", true],
    ["capable", ["מסוגל"], "adj", true],
    ["careless", ["חסר זהירות"], "adj", true],
    ["cause", ["לגרום"], "v", true],
    ["century", ["מאה שנה"], "n", true],
    ["chance", ["הזדמנות", "סיכוי"], "n", false],
    ["check", ["לבדוק"], "v", false],
    ["cheerful", ["עליז", "שמח"], "adj", true],
    ["click", ["ללחוץ (בעכבר)"], "v", true],
    ["collect", ["לאסוף"], "v", false],
    ["collection", ["אוסף"], "n", false],
    ["communicate", ["לתקשר"], "v", true],
    ["communication", ["תקשורת"], "n", true],
    ["concert", ["קונצרט", "הופעה"], "n", false],
    ["confident", ["בטוח בעצמו"], "adj", true],
    ["cooking", ["בישול"], "n", false],
    ["cousin", ["בן דוד", "בת דודה"], "n", false],
    ["create", ["ליצור"], "v", false],
    ["crowded", ["צפוף", "הומה אדם"], "adj", false],
    ["delicious", ["טעים"], "adj", false],
    ["develop", ["לפתח"], "v", true],
    ["direct", ["לכוון"], "v", true],
    ["directions", ["הוראות דרך", "הנחיות"], "n", true],
    ["discount", ["הנחה"], "n", false],
    ["dish", ["צלחת", "מנה"], "n", true],
    ["download", ["להוריד (מהאינטרנט)"], "v", true],
    ["downtown", ["מרכז העיר"], "n", false],
    ["dressed", ["לבוש"], "adj", true],
    ["each other", ["אחד את השני"], "phr", true],
    ["entire", ["שלם", "כל ה..."], "adj", true],
    ["excited", ["נרגש"], "adj", false],
    ["exciting", ["מרגש"], "adj", false],
    ["expensive", ["יקר"], "adj", true],
    ["extra", ["נוסף"], "adj", true],
    ["factory", ["מפעל"], "n", false],
    ["fantastic", ["נהדר", "פנטסטי"], "adj", false],
    ["festival", ["פסטיבל"], "n", false],
    ["finally", ["לבסוף", "סוף סוף"], "adv", false],
    ["flour", ["קמח"], "n", false],
    ["for sale", ["למכירה"], "phr", false],
    ["gather", ["לאסוף", "להתאסף"], "v", true],
    ["gentle", ["עדין"], "adj", true],
    ["get together", ["להיפגש", "להתאסף"], "phr", true],
    ["handbag", ["תיק יד"], "n", false],
    ["illegal", ["לא חוקי"], "adj", true],
    ["ingredient", ["מרכיב"], "n", true],
    ["kind", ["טוב לב", "נחמד"], "adj", true],
    ["land", ["לנחות"], "v", false],
    ["last", ["להימשך"], "v", true],
    ["locate", ["לאתר"], "v", true],
    ["location", ["מיקום", "אתר"], "n", true],
    ["look around", ["להסתכל מסביב"], "phr", false],
    ["loud", ["רועש", "חזק (קול)"], "adj", true],
    ["major", ["עיקרי", "מרכזי"], "adj", true],
    ["make sure", ["לוודא"], "phr", false],
    ["northern", ["צפוני"], "adj", false],
    ["part of", ["חלק מ..."], "phr", false],
    ["percent", ["אחוז"], "n", true],
    ["polite", ["מנומס"], "adj", true],
    ["possibly", ["אולי", "ייתכן"], "adv", false],
    ["practical", ["מעשי", "שימושי"], "adj", true],
    ["quite", ["די", "למדי"], "adv", true],
    ["right now", ["ברגע זה", "עכשיו"], "phr", false],
    ["row", ["שורה"], "n", true],
    ["separate", ["נפרד", "מופרד"], "adj", true],
    ["soft", ["רך"], "adj", false],
    ["sound good", ["נשמע טוב"], "phr", true],
    ["sound like", ["נשמע כמו"], "phr", true],
    ["take care of", ["לטפל ב...", "לדאוג ל..."], "phr", true],
    ["take it easy", ["לקחת בקלות", "להירגע"], "phr", false],
    ["taste", ["טעם"], "n", true],
    ["tradition", ["מסורת"], "n", true],
    ["traditional", ["מסורתי"], "adj", true],
    ["treat", ["להתייחס", "לטפל"], "v", true],
    ["unpleasant", ["לא נעים"], "adj", true],
    ["upset", ["נסער", "מוטרד"], "adj", true],
    ["used to", ["נהג ל... (פעם)"], "phr", true],
    ["valuable", ["בעל ערך", "יקר ערך"], "adj", true],
    ["variety", ["מגוון"], "n", false]
  ];

  var FAMILIES = [
    ["excited", "exciting"],
    ["tradition", "traditional"],
    ["collect", "collection"],
    ["communicate", "communication"],
    ["direct", "directions"],
    ["locate", "location"],
    ["sound good", "sound like"],
    ["take care of", "take it easy"],
    ["adjust", "admire", "add"],
    ["capable", "careless"],
    ["cause", "chance"],
    ["download", "downtown"],
    ["possibly", "polite", "practical"]
  ];

  var AVOID = [
    ["collect", "gather"],
    ["gather", "get together"],
    ["amazing", "fantastic"],
    ["take care of", "treat"],
    ["expensive", "valuable"],
    ["check", "make sure"],
    ["kind", "gentle"],
    ["calm", "take it easy"],
    ["gentle", "soft"]
  ];

  function idOf(en) { return en.replace(/\s+/g, "-"); }

  var list = W.map(function (w) {
    return { id: w[4] || idOf(w[0]), en: w[0], he: w[1], pos: w[2], marked: w[3] };
  });

  // Groups name words by their English, resolved through the list so a fixed id
  // (5th field) is honoured; an unknown name stays visible to the words test.
  function idByEn(en) {
    for (var i = 0; i < list.length; i++) if (list[i].en === en) return list[i].id;
    return "unknown:" + en;
  }

  return {
    list: list,
    families: FAMILIES.map(function (f) { return f.map(idByEn); }),
    avoid: AVOID.map(function (p) { return p.map(idByEn); }),
    idOf: idOf
  };
});

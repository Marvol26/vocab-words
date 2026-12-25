"use strict";
// Word lists — one per "NEW WORDS" page. PAGE1: English/IMG_3142.JPG (87 words,
// 53 highlighted). PAGE2: the REVIEW "NEW WORDS" page added 2026-12-25 (86 words,
// none highlighted). The app practises one page at a time (settings.page);
// CURRENT_PAGE is the one a new or updated install starts on.
// Content, not UI text: edit freely, then run `npm test` (tests/words.test.js
// checks every id/gloss/family/avoid reference) and `node tools/bump-version.js`.
//
// Fields: en (as printed), he (first = main translation, rest = alternatives,
// from the handwritten notes), pos (v/n/adj/adv/phr — used to pick plausible
// wrong options), marked (highlighted orange on the page), and an optional 5th
// field: a fixed id. Progress is stored by id, and the id is derived from `en`,
// so when respelling a word that has progress, keep its old id as the 5th field
// (e.g. ["directions", [...], "n", true, "direction"]). An optional 6th field
// lists other English spellings accepted as a typed answer (use null for the
// 5th when there is no fixed id): ["stomach ache", [...], "n", false, null, ["stomachache"]].
//
// FAMILIES: look-alike words, offered as wrong options for each other — this is
// what makes multiple choice real practice (excited vs exciting).
// AVOID: same or near-same Hebrew meaning — never offered as wrong options for
// each other, because then a "wrong" option would actually be right.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.VocabWords = factory();
})(typeof self !== "undefined" ? self : this, function () {
  var PAGE1 = [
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

  var PAGE2 = [
    ["a shame", ["חבל"], "phr", false, null, ["shame"]],
    ["achievement", ["הישג"], "n", false],
    ["adequate", ["הולם", "מספיק טוב"], "adj", false],
    ["advertisement", ["פרסומת"], "n", false],
    ["agree", ["להסכים"], "v", false],
    ["assume", ["להניח"], "v", false],
    ["be unable to", ["לא להיות מסוגל ל..."], "phr", false],
    ["be wrong", ["לטעות"], "phr", false],
    ["bill", ["חשבון (לתשלום)"], "n", false],
    ["blind", ["עיוור"], "adj", false],
    ["brave", ["אמיץ"], "adj", false],
    ["breathe", ["לנשום"], "v", false],
    ["can't wait", ["מחכה בקוצר רוח", "לא יכול לחכות"], "phr", false, "cant-wait"],
    ["capital", ["עיר בירה"], "n", false],
    ["carrot", ["גזר"], "n", false],
    ["charge", ["לגבות תשלום", "להטעין"], "v", false],
    ["clear", ["ברור"], "adj", false],
    ["Congratulations!", ["מזל טוב", "ברכות"], "phr", false, "congratulations"],
    ["contract", ["חוזה"], "n", false],
    ["convince", ["לשכנע"], "v", false],
    ["credit card", ["כרטיס אשראי"], "n", false],
    ["deal", ["עסקה"], "n", false],
    ["department store", ["חנות כלבו"], "n", false],
    ["design", ["עיצוב", "לעצב"], "n", false],
    ["despite", ["למרות"], "phr", false],
    ["digital", ["דיגיטלי"], "adj", false],
    ["engineer", ["מהנדס"], "n", false],
    ["enormous", ["עצום", "ענקי"], "adj", false],
    ["essential", ["חיוני", "הכרחי"], "adj", false],
    ["everyday", ["יומיומי", "בכל יום"], "adj", false, null, ["every day"]],
    ["experience", ["ניסיון", "חוויה"], "n", false],
    ["expert", ["מומחה"], "n", false],
    ["extremely", ["באופן קיצוני", "מאוד"], "adv", false],
    ["false", ["לא נכון", "שקרי"], "adj", false],
    ["fee", ["תשלום", "עמלה"], "n", false],
    ["flag", ["דגל"], "n", false],
    ["get back", ["לחזור", "לקבל בחזרה"], "phr", false],
    ["global warming", ["התחממות גלובלית"], "n", false],
    ["glove", ["כפפה"], "n", false],
    ["hi-tech company", ["חברת הייטק"], "n", false, null, ["high-tech company", "hitech company", "hightech company"]],
    ["horrible", ["נורא", "איום"], "adj", false],
    ["human being", ["בן אדם"], "n", false],
    ["in fact", ["למעשה", "בעצם"], "phr", false],
    ["in time", ["בזמן"], "phr", false],
    ["incorrect", ["שגוי", "לא נכון"], "adj", false],
    ["insect", ["חרק"], "n", false],
    ["invention", ["המצאה"], "n", false],
    ["iron", ["ברזל", "מגהץ"], "n", false],
    ["lie", ["לשקר", "לשכב"], "v", false],
    ["literature", ["ספרות"], "n", false],
    ["lucky", ["בר מזל"], "adj", false],
    ["miss a chance", ["לפספס הזדמנות", "להחמיץ הזדמנות"], "phr", false],
    ["natural", ["טבעי"], "adj", false],
    ["occur", ["לקרות", "להתרחש"], "v", false],
    ["offer", ["להציע", "הצעה"], "v", false],
    ["operate", ["להפעיל", "לנתח"], "v", false],
    ["originally", ["במקור"], "adv", false],
    ["pick up", ["להרים", "לבוא לקחת"], "phr", false],
    ["plenty of", ["הרבה", "שפע של"], "phr", false],
    ["positive", ["חיובי"], "adj", false],
    ["quite a few", ["לא מעט", "די הרבה"], "phr", false],
    ["refuse", ["לסרב"], "v", false],
    ["regular", ["רגיל", "קבוע"], "adj", false],
    ["roll", ["לגלגל", "להתגלגל"], "v", false],
    ["secret", ["סוד"], "n", false],
    ["sense", ["חוש", "תחושה"], "n", false],
    ["series", ["סדרה"], "n", false],
    ["shop", ["חנות"], "n", false],
    ["shop assistant", ["מוכר בחנות", "זבן"], "n", false],
    ["shopping mall", ["קניון"], "n", false],
    ["so", ["לכן", "כל כך"], "adv", false],
    ["social media", ["מדיה חברתית"], "n", false],
    ["social network", ["רשת חברתית"], "n", false],
    ["solve", ["לפתור"], "v", false],
    ["somehow", ["איכשהו"], "adv", false],
    ["source", ["מקור"], "n", false],
    ["step", ["צעד", "שלב"], "n", false],
    ["stomach ache", ["כאב בטן"], "n", false, null, ["stomachache"]],
    ["such as", ["כגון", "כמו"], "phr", false],
    ["surprise", ["הפתעה"], "n", false],
    ["tear", ["דמעה", "לקרוע"], "n", false],
    ["technology", ["טכנולוגיה"], "n", false],
    ["title", ["כותרת", "תואר"], "n", false],
    ["traffic light", ["רמזור"], "n", false],
    ["unkind", ["לא נחמד", "לא אדיב"], "adj", false],
    ["website", ["אתר אינטרנט"], "n", false]
  ];

  var PAGES = [[1, PAGE1], [2, PAGE2]];
  var CURRENT_PAGE = 2;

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
    ["possibly", "polite", "practical"],
    // page 2
    ["shop", "shop assistant", "shopping mall"],
    ["in fact", "in time"],
    ["incorrect", "insect", "invention"],
    ["experience", "expert", "extremely"],
    ["contract", "convince"],
    ["be unable to", "be wrong"],
    ["false", "fee", "flag"],
    ["solve", "somehow", "source"],
    ["tear", "technology"],
    ["engineer", "enormous", "essential"],
    ["capital", "carrot", "charge"],
    ["secret", "sense", "series"],
    ["deal", "design", "despite"]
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
    ["gentle", "soft"],
    // page 2
    ["false", "incorrect"],
    ["social media", "social network"],
    ["bill", "charge"],
    ["bill", "fee"],
    ["fee", "charge"],
    ["plenty of", "quite a few"],
    ["shop", "department store"],
    ["everyday", "regular"],
    ["unkind", "unpleasant"],
    ["horrible", "unpleasant"],
    ["enormous", "major"],
    ["essential", "major"],
    ["extremely", "quite"],
    ["be wrong", "incorrect"],
    ["be wrong", "false"],
    ["lie", "false"],
    ["source", "originally"],
    ["kind", "unkind"],
    ["chance", "miss a chance"],
    ["capable", "be unable to"],
    ["get back", "pick up"]
  ];

  function idOf(en) { return en.replace(/\s+/g, "-"); }

  var list = [];
  PAGES.forEach(function (pg) {
    pg[1].forEach(function (w) {
      list.push({ id: w[4] || idOf(w[0]), en: w[0], he: w[1], pos: w[2], marked: w[3], page: pg[0], alt: w[5] || [] });
    });
  });

  // Groups name words by their English, resolved through the list so a fixed id
  // (5th field) is honoured; an unknown name stays visible to the words test.
  function idByEn(en) {
    for (var i = 0; i < list.length; i++) if (list[i].en === en) return list[i].id;
    return "unknown:" + en;
  }

  return {
    list: list,
    pages: PAGES.map(function (pg) { return pg[0]; }),
    currentPage: CURRENT_PAGE,
    families: FAMILIES.map(function (f) { return f.map(idByEn); }),
    avoid: AVOID.map(function (p) { return p.map(idByEn); }),
    idOf: idOf
  };
});

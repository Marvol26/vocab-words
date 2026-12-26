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

  // ------------------------------------------------------------------
  // Writing tasks (Past Simple). Tasks 1-2 are the school's own sheet
  // ("Writing Task - Past Simple", added 2026-12-25); the rest are extra
  // practice in the same format. Never delete or rename an id: the pupil's
  // saved text is stored under it. How many sentences each part needs, and
  // its points, are in core.js CONFIG.WRITING_PARTS.
  // ------------------------------------------------------------------
  var WRITING = [
    { id: "unforgettable-day", title: "An Unforgettable Day",
      prompt: "Write a message to a friend about an unforgettable day you had. It could be a school trip, a family day, a special event, or an adventure with friends.",
      positive: "Describe where you went, who you went with, what you did, and what made the day special.",
      negative: "Describe something you didn't do or something that didn't happen as planned.",
      question: "Ask your friend about a special day he/she had.",
      he: "הודעה לחברה על יום בלתי נשכח: טיול, יום משפחתי, אירוע מיוחד או הרפתקה עם חברים." },
    { id: "new-experience", title: "A New Experience",
      prompt: "Write a message to a friend about something new you tried for the first time. It could be a new sport, a hobby, a food, an activity, or a new place you visited.",
      positive: "Describe what you tried, when and where you did it, who was with you, and how you felt about the experience.",
      negative: "Describe something you didn't enjoy or something that went wrong.",
      question: "Ask your friend about new things he/she tried.",
      he: "הודעה לחברה על משהו חדש שניסית בפעם הראשונה: ספורט, תחביב, אוכל, פעילות או מקום חדש." },
    { id: "last-birthday", title: "My Last Birthday",
      prompt: "Write a message to a friend about your last birthday. It could be a party at home, a day out with your family, or a celebration with friends.",
      positive: "Describe how you celebrated, who came, what you ate, and what presents you got.",
      negative: "Describe something you didn't get or something that didn't happen as planned.",
      question: "Ask your friend about his/her last birthday.",
      he: "הודעה לחברה על יום ההולדת האחרון שלך: איך חגגת, מי בא, מה אכלתם ואילו מתנות קיבלת." },
    { id: "weekend-trip", title: "A Weekend Trip",
      prompt: "Write a message to a friend about a trip you took at the weekend. It could be a day at the beach, a hike, a visit to another city, or a visit to relatives.",
      positive: "Describe where you went, how you got there, who you went with, and what you saw.",
      negative: "Describe something you didn't see or something you didn't have time to do.",
      question: "Ask your friend about his/her weekend.",
      he: "הודעה לחברה על טיול בסוף השבוע: לאן נסעת, איך הגעת, עם מי ומה ראית." },
    { id: "everything-went-wrong", title: "A Day When Everything Went Wrong",
      prompt: "Write a message to a friend about a day when everything went wrong. It could be a day at school, a day at home, or a day out.",
      positive: "Describe what happened in the morning, what went wrong, how you felt, and how the day ended.",
      negative: "Describe things you didn't do or things that didn't work.",
      question: "Ask your friend about a bad day he/she had.",
      he: "הודעה לחברה על יום שבו הכול השתבש: מה קרה בבוקר, מה השתבש, איך הרגשת ואיך היום נגמר." },
    { id: "summer-holiday", title: "My Summer Holiday",
      prompt: "Write a message to a friend about your last summer holiday. It could be a holiday abroad, a holiday in Israel, a summer camp, or a holiday at home.",
      positive: "Describe where you were, what you did, who you met, and what you enjoyed most.",
      negative: "Describe something you didn't do or a place you didn't visit.",
      question: "Ask your friend about his/her summer holiday.",
      he: "הודעה לחברה על החופש הגדול האחרון: איפה היית, מה עשית, את מי פגשת וממה הכי נהנית." },
    { id: "film-or-show", title: "A Great Film or Show",
      prompt: "Write a message to a friend about a film or a TV series you watched. It could be at the cinema, at home, or at a friend's house.",
      positive: "Describe what you watched, when and where you watched it, who watched it with you, and what you thought about it.",
      negative: "Describe something you didn't like or something you didn't understand.",
      question: "Ask your friend about a film or a series he/she watched.",
      he: "הודעה לחברה על סרט או סדרה שראית: מה ראית, מתי ואיפה, עם מי ומה חשבת." },
    { id: "shopping-mall", title: "A Day at the Shopping Mall",
      prompt: "Write a message to a friend about a day you spent at the shopping mall. It could be with your family or with friends.",
      positive: "Describe who was with you, which shops you visited, what you bought, and what you ate.",
      negative: "Describe something you didn't buy or something you didn't find.",
      question: "Ask your friend about his/her last shopping trip.",
      he: "הודעה לחברה על יום בקניון: מי היה איתך, באילו חנויות הייתם, מה קנית ומה אכלתם." },
    // The task of the previous school test (photo, 2026-12-26).
    { id: "problem-solved", title: "A Problem I Had to Solve",
      prompt: "Write a message to a friend about a problem you had and how you solved it. It could be a problem at school, at home, during a trip, or while spending time with friends.",
      positive: "Describe what happened, when and where it happened, who helped you, and how you solved the problem.",
      negative: "Describe what you didn't do or what didn't work when you tried to solve the problem.",
      question: "Ask your friend about a problem he/she had and how he/she solved it.",
      he: "הודעה לחברה על בעיה שהייתה לך ואיך פתרת אותה: מה קרה, מתי ואיפה, מי עזר לך ואיך פתרת." }
  ];

  // ------------------------------------------------------------------
  // Unseen texts (reading comprehension), written for this app in the style
  // of the workbook's "Read On" pages (Unit 2). Never delete or rename an id,
  // or change the order of a text's questions: the pupil's answers are saved
  // by id and question number.
  // Question types: choice (one answer), multi (several answers), tf (true /
  // false list), open and complete (typed; `key` is the model answer),
  // think (opinion; no key). A set with `page` is about a workbook text and
  // is not shown in the app (it has no text).
  // The texts shown are in the format of the school test (seen 2026-12-26):
  // numbered lines, and only choice / open / complete questions. `lines` is
  // the line range printed with the question and `ev` a phrase of the text
  // inside those lines that gives the answer (a test checks it). The line
  // numbers come from core.js wrapLines: after editing a text, run the tests.
  // ------------------------------------------------------------------
  var UNSEENS = [
    // ---- Question sets on the workbook's own texts (Unit 2, pages 58-63).
    // The texts belong to the publisher and are NOT copied here: `page` tells
    // the pupil where to read. Only these questions were written for the app.
    { id: "true-story-a", title: "A True Story?", page: 58, set: 1, kind: "story", text: [],
      questions: [
        { type: "tf", q: "Write T (True) or F (False) for each sentence.", items: [
          ["George Washington was the second president of the USA.", false],
          ["Before Washington, the USA was a part of England.", true],
          ["George got the axe when he was six years old.", true],
          ["The trees were in front of the house.", false]] },
        { type: "choice", q: "What did George do with the axe?",
          options: ["He gave it to his father.", "He cut down a tree.", "He lost it outside.", "He cut wood for the house."], answer: 1 },
        { type: "complete", q: "George's father was upset because ...", key: "someone cut down his favorite tree." },
        { type: "open", q: "What was more important to George's father than a thousand trees?", key: "Telling the truth." },
        { type: "choice", q: "Who was Mason Weems?",
          options: ["Washington's father", "a president", "a writer", "Washington's son"], answer: 2 },
        { type: "think", q: "Is it sometimes hard to tell the truth? Why?" }
      ] },
    { id: "true-story-b", title: "A True Story?", page: 58, set: 2, kind: "story", text: [],
      questions: [
        { type: "open", q: "Why did people tell many stories and write many books about Washington?", key: "Because he was very famous (a very popular president)." },
        { type: "choice", q: "How did George answer his father's question?",
          options: ["He said he didn't know.", "He told the truth.", "He said another boy did it.", "He didn't answer."], answer: 1 },
        { type: "multi", q: "Circle the TWO correct answers. What do we learn about the story of the tree?",
          options: ["It isn't true.", "Washington wrote it.", "Weems invented it.", "It happened in 1799.", "Washington's father told it."], answers: [0, 2] },
        { type: "complete", q: "Weems decided to write a book about Washington because ...", key: "after Washington died, many people wanted to learn more about his life." },
        { type: "tf", q: "Write T (True) or F (False) for each sentence.", items: [
          ["Washington died in 1797.", false],
          ["Weems wrote his book when Washington was still alive.", false],
          ["In the story, George's father forgave him immediately.", true],
          ["Today we know that the story about the tree really happened.", false]] },
        { type: "think", q: "Why do you think people like stories about famous people?" }
      ] },
    { id: "strange-plants-a", title: "The Strangest Plants - Amazing Facts", page: 60, set: 1, kind: "article", text: [],
      questions: [
        { type: "choice", q: "How many types of plants are there?",
          options: ["about 4,000", "about 40,000", "more than 400,000", "40 million"], answer: 2 },
        { type: "complete", q: "The leaves of the giant water lily look like ...", key: "large plates (lying on the water)." },
        { type: "tf", q: "Write T (True) or F (False) for each sentence.", items: [
          ["The giant water lily grows in South America.", true],
          ["Its leaves are three meters wide.", true],
          ["Its flower opens in the morning.", false],
          ["Its flower is white.", true]] },
        { type: "open", q: "Where does the Venus flytrap get its food from?", key: "From the air and the ground, and also from flies." },
        { type: "choice", q: "What happens when a fly lands on the leaves of the Venus flytrap?",
          options: ["The leaves open wide.", "The leaves close very quickly.", "The fly escapes.", "The plant becomes smaller."], answer: 1 },
        { type: "think", q: "Which plant in the article is the strangest in your opinion? Why?" }
      ] },
    { id: "strange-plants-b", title: "The Strangest Plants - Amazing Facts", page: 60, set: 2, kind: "article", text: [],
      questions: [
        { type: "open", q: "What is another name for the shy plant?", key: "Touch-me-not." },
        { type: "multi", q: "Circle the TWO correct answers. When does the shy plant make itself smaller?",
          options: ["when somebody touches it", "when the sun sets", "when there is a loud noise close to it", "when it rains", "when a fly lands on it"], answers: [0, 2] },
        { type: "complete", q: "The shy plant makes itself smaller because this way ...", key: "it is harder for animals to eat it." },
        { type: "choice", q: "What is the shape of the shy plant's flowers?",
          options: ["plates", "mouths", "balls", "teeth"], answer: 2 },
        { type: "tf", q: "Write T (True) or F (False) for each sentence.", items: [
          ["The leaves of the Venus flytrap are like mouths with teeth.", true],
          ["A fly can easily escape from the Venus flytrap.", false],
          ["The shy plant has white flowers.", false],
          ["Sick people can feel better if they eat the leaves of the shy plant.", true]] },
        { type: "open", q: "Which plant has huge leaves that help it get enough sunlight?", key: "The giant water lily." },
        { type: "think", q: "Would you like to grow a Venus flytrap at home? Why or why not?" }
      ] },
    { id: "true-movies-a", title: "True Stories, Exciting Movies: The Blind Side", page: 62, set: 1, kind: "article", text: [],
      questions: [
        { type: "choice", q: "Where do the Tuhoys see Michael for the first time?",
          options: ["at a football game", "at their daughter's school", "at their house", "at an airport"], answer: 1 },
        { type: "complete", q: "Michael was picking up pieces of food that other people left because ...", key: "he was homeless (and poor)." },
        { type: "tf", q: "Write T (True) or F (False) for each sentence.", items: [
          ["The movie uses the names of the real people.", true],
          ["Michael is seventeen when the Tuhoys meet him.", true],
          ["At the beginning, Michael's grades at school are high.", false],
          ["The private teacher teaches Michael 40 hours a week.", true]] },
        { type: "open", q: "What will happen if Michael doesn't improve his grades?", key: "The school won't let him continue playing football." },
        { type: "choice", q: "What does Michael become in the end?",
          options: ["a teacher", "a professional football player", "a volleyball player", "a movie maker"], answer: 1 },
        { type: "think", q: "Why do you think the Tuhoys helped Michael?" }
      ] },
    { id: "true-movies-b", title: "True Stories, Exciting Movies: The Terminal", page: 62, set: 2, kind: "article", text: [],
      questions: [
        { type: "tf", q: "Write T (True) or F (False) for each sentence.", items: [
          ["The real refugee was from Iran.", true],
          ["The real refugee spent 18 months inside the terminal.", false],
          ["Steven Spielberg got the idea for the movie from a true story.", true],
          ["In the movie, the airport is in France.", false]] },
        { type: "multi", q: "Circle the TWO correct answers. Why is Viktor stuck in the airport?",
          options: ["The airport in his home country is closed.", "He has no money for a ticket.", "He doesn't have an American passport.", "He lost his suitcase.", "He doesn't want to go home."], answers: [0, 2] },
        { type: "complete", q: "Viktor improves his English by ...", key: "reading newspapers and magazines." },
        { type: "open", q: "Who becomes Viktor's friends in the terminal?", key: "Some of the workers." },
        { type: "choice", q: "What makes Viktor's situation even worse?",
          options: ["He speaks very poor English.", "He has no friends.", "The war ends.", "He is ill."], answer: 0 },
        { type: "open", q: "When is Viktor able to go home?", key: "When the war in his home country ends (after nine months in the terminal)." },
        { type: "think", q: "What would be the hardest thing for you about living in an airport?" }
      ] },

    // ---- Extra practice: new texts written for this app.
    { id: "dog-who-waited", title: "The Dog Who Waited", kind: "story",
      text: [
        "Hachiko was a dog from Japan. He was born in 1923. A few months later, Professor Hidesaburo Ueno took him to his home in Tokyo. The professor loved the dog very much and called him Hachi.",
        "Every morning, Professor Ueno walked to Shibuya train station and took the train to work. Every afternoon, at exactly the same time, Hachiko left the house and waited for him at the station. Then they walked home together.",
        "One day in May 1925, the professor didn't come back. He died suddenly at work. Hachiko didn't understand what happened. He waited at the station that afternoon, but the professor didn't get off the train.",
        "Hachiko didn't stop waiting. He came back to the station every day for almost ten years. At first, the workers at the station weren't kind to him. Later, a newspaper published an article about the loyal dog, and Hachiko became famous. People from all over Japan came to see him and brought him food.",
        "Hachiko died in 1935. Today there is a statue of him next to Shibuya station. It is a popular place to meet friends."
      ],
      glossary: [["suddenly", "פתאום"], ["loyal", "נאמן"], ["statue", "פסל"]],
      questions: [
        { type: "choice", q: "What do we learn in lines 1-3?", lines: [1, 3], ev: "A few months later",
          options: ["Hachiko was born in Tokyo.", "The professor got the dog when it was very young.", "The professor had many dogs.", "Hachiko didn't like his new home."], answer: 1 },
        { type: "open", q: "What did Hachiko do every afternoon?", lines: [4, 7], ev: "waited for him at the station",
          key: "He left the house and waited for the professor at the station." },
        { type: "complete", q: "On that day in May 1925, the professor didn't get off the train because ...", lines: [8, 11], ev: "He died suddenly at work",
          key: "he died suddenly at work." },
        { type: "choice", q: "At first, the workers at the station ... .", lines: [13, 14], ev: "weren't kind to him",
          options: ["gave Hachiko food", "weren't nice to Hachiko", "wrote an article about Hachiko", "took Hachiko home"], answer: 1 },
        { type: "open", q: "What happened after the newspaper published the article? Name TWO things.", lines: [14, 16], ev: "Hachiko became famous",
          key: "1. Hachiko became famous. 2. People from all over Japan came to see him (and brought him food)." },
        { type: "complete", q: "Today, people remember Hachiko because there is ...", lines: [17, 18], ev: "a statue of him",
          key: "a statue of him next to Shibuya station." }
      ] },

    { id: "inventions-by-mistake", title: "Inventions by Mistake", kind: "article",
      text: [
        "Most inventions are the result of hard work and many experiments. However, some of the things we use every day were invented by mistake. Here are two examples.",
        "THE MICROWAVE OVEN",
        "In 1945, an American engineer, Percy Spencer, worked with a machine that made radar waves. One day, he stood next to the machine and felt something strange in his pocket. There was a chocolate bar in it, and it melted! Spencer was surprised, but he wasn't upset. He wanted to understand what happened, so he put some popcorn next to the machine. A few seconds later, the popcorn started to jump. Spencer understood that the machine could cook food very quickly. The first microwave ovens were enormous and extremely expensive, so only restaurants bought them.",
        "STICKY NOTES",
        "In 1968, a scientist, Spencer Silver, tried to make a very strong glue. He didn't succeed. In fact, his glue was very weak: it stuck to paper, but it came off easily. For years, nobody knew what to do with it. Then, in 1974, another worker at the company, Art Fry, had a problem. He sang in a choir, and the pieces of paper in his song book always fell out. He put Silver's glue on small pieces of paper, and they stayed in the book. That was the beginning of sticky notes."
      ],
      glossary: [["melted", "נמס"], ["glue", "דבק"], ["weak", "חלש"], ["choir", "מקהלה"]],
      questions: [
        { type: "choice", q: "What do we learn in lines 1-3?", lines: [1, 3], ev: "were invented by mistake",
          options: ["All inventions are the result of mistakes.", "Inventors don't work hard.", "Some things we use were invented by accident.", "Experiments are not important."], answer: 2 },
        { type: "open", q: "How did Percy Spencer know that something strange happened?", lines: [5, 9], ev: "it melted",
          key: "The chocolate bar in his pocket melted." },
        { type: "complete", q: "Spencer put some popcorn next to the machine because he wanted ...", lines: [9, 12], ev: "wanted to understand what happened",
          key: "to understand what happened." },
        { type: "choice", q: "Only restaurants bought the first microwave ovens because the ovens ... .", lines: [12, 13], ev: "extremely expensive",
          options: ["cooked only popcorn", "were too small", "were very big and cost a lot of money", "were dangerous"], answer: 2 },
        { type: "open", q: "Why wasn't Spencer Silver's glue a success at first? Give TWO reasons.", lines: [15, 18], ev: "nobody knew what to do with it",
          key: "1. It was very weak / it came off easily (he wanted a very strong glue). 2. Nobody knew what to do with it." },
        { type: "complete", q: "Art Fry put the glue on small pieces of paper because ...", lines: [18, 22], ev: "always fell out",
          key: "the pieces of paper in his song book always fell out." }
      ] },

    { id: "is-it-true", title: "Is It True?", kind: "article",
      text: [
        "People say many things about animals. We hear these \"facts\" from friends, on TV and on social media, and we believe them. But are they true? Let's check three of them.",
        "GOLDFISH",
        "Many people say that a goldfish forgets everything after three seconds. This is false. Scientists taught goldfish to push a small button to get food, and the fish remembered how to do it months later.",
        "BATS",
        "\"Blind as a bat\" is a common expression in English, but it is incorrect. Bats aren't blind. All bats can see, and some of them see very well. Many bats also use sound to find their way in the dark. They make noises and listen to the echo that comes back.",
        "OSTRICHES",
        "People believe that ostriches put their heads in the sand when they are afraid. They don't. Ostriches make their nests in the ground, and several times a day they put their heads down to turn their eggs. From far away, it looks like their heads are in the sand. When an ostrich is really in danger, it runs away - at 70 kilometers an hour!"
      ],
      glossary: [["blind", "עיוור"], ["echo", "הד"], ["ostrich", "יען"], ["nest", "קן"]],
      questions: [
        { type: "choice", q: "What do we learn in lines 1-3?", lines: [1, 3], ev: "we believe them",
          options: ["People don't believe what they hear about animals.", "People believe things about animals without checking them.", "Animals are popular on social media.", "Everything people say about animals is false."], answer: 1 },
        { type: "open", q: "How do we know that goldfish have a good memory?", lines: [5, 8], ev: "remembered how to do it months later",
          key: "Scientists taught goldfish to push a button to get food, and the fish remembered how to do it months later." },
        { type: "complete", q: "The expression \"Blind as a bat\" is incorrect because ...", lines: [10, 13], ev: "Bats aren't blind",
          key: "bats aren't blind / all bats can see." },
        { type: "choice", q: "Many bats find their way in the dark by ... .", lines: [10, 13], ev: "use sound",
          options: ["using only their eyes", "using sound", "following other bats", "flying very slowly"], answer: 1 },
        { type: "open", q: "Why does it look like ostriches put their heads in the sand?", lines: [15, 19], ev: "turn their eggs",
          key: "Because they put their heads down to turn their eggs (their nests are in the ground)." },
        { type: "complete", q: "When an ostrich is really in danger, it ...", lines: [19, 20], ev: "it runs away",
          key: "runs away (at 70 kilometers an hour)." }
      ] },

    { id: "swam-for-her-life", title: "The Girl Who Swam for Her Life", kind: "story",
      text: [
        "Yusra Mardini grew up in Syria. Her father was a swimming coach, and she started swimming when she was only three years old. She dreamed of swimming in the Olympic Games.",
        "Then a war started in Syria, and life became dangerous. In 2015, when Yusra was seventeen, she and her sister Sara decided to leave the country. They traveled to Turkey and got on a small boat to Greece. The boat was made for six or seven people, but there were about twenty people on it.",
        "In the middle of the sea, the engine stopped, and water started to come into the boat. Most of the people on the boat couldn't swim. Yusra and Sara didn't wait. Together with two other people, they jumped into the cold water and pushed the boat for more than three hours. Finally, they reached Greece. Everyone on the boat survived.",
        "The sisters continued to Germany, and Yusra didn't forget her dream. She found a swimming club in Berlin and trained very hard. Only one year later, in 2016, she swam at the Olympic Games in Brazil as a member of the first Refugee Olympic Team.",
        "Yusra didn't win a medal, but millions of people heard her story. Later, she wrote a book about her life, and there is also a movie about the two sisters."
      ],
      glossary: [["coach", "מאמן"], ["engine", "מנוע"], ["survived", "שרדו"], ["refugee", "פליט"]],
      questions: [
        { type: "choice", q: "What do we learn in lines 1-3?", lines: [1, 3], ev: "swimming coach",
          options: ["Yusra's father taught swimming.", "Yusra started swimming at school.", "Yusra's father swam in the Olympic Games.", "Yusra didn't like swimming as a child."], answer: 0 },
        { type: "open", q: "Why did Yusra and her sister decide to leave Syria?", lines: [4, 6], ev: "life became dangerous",
          key: "Because a war started and life became dangerous." },
        { type: "complete", q: "The boat was too full: it was made for six or seven people, but ...", lines: [6, 8], ev: "about twenty people",
          key: "there were about twenty people on it." },
        { type: "open", q: "What went wrong in the middle of the sea? Name TWO things.", lines: [9, 10], ev: "the engine stopped",
          key: "1. The engine stopped. 2. Water started to come into the boat." },
        { type: "choice", q: "What did Yusra and Sara do to save the people on the boat?", lines: [11, 14], ev: "pushed the boat",
          options: ["They called for help.", "They fixed the engine.", "They pushed the boat for hours.", "They swam to Greece alone."], answer: 2 },
        { type: "complete", q: "In Berlin, Yusra didn't forget her dream. She ...", lines: [15, 18], ev: "trained very hard",
          key: "found a swimming club and trained very hard." }
      ] },

    { id: "sandwich-story", title: "Who Invented the Sandwich?", kind: "story",
      text: [
        "Millions of people eat sandwiches every day - at school, at work and on trips. But where does the name \"sandwich\" come from? The source of the name is not a food. It is a person!",
        "John Montagu lived in England in the 18th century. He was an important man, and his title was the Earl of Sandwich. Sandwich is a small town in the south of England.",
        "According to a famous story, the Earl loved playing cards. One night in 1762, he played for many hours and didn't want to stop for dinner. He asked his servant to bring him some meat between two pieces of bread. This way, he could eat with one hand and play with the other, and his cards didn't get dirty. His friends saw the idea and liked it. They asked for \"the same as Sandwich\". Soon, people all over London asked for \"a sandwich\".",
        "Is the story true? Nobody really knows. Some writers say that the Earl didn't play cards so much. They believe that he was a very busy man and ate at his desk while he worked.",
        "One thing is certain: the Earl didn't invent the food. People ate bread with meat or cheese thousands of years before him. The Earl only gave it its name."
      ],
      glossary: [["title", "תואר"], ["servant", "משרת"], ["certain", "בטוח"]],
      questions: [
        { type: "choice", q: "What do we learn in lines 1-3?", lines: [1, 3], ev: "It is a person",
          options: ["Sandwiches are popular only at school.", "The name \"sandwich\" comes from a person.", "A sandwich is a food from England.", "Nobody eats sandwiches at work."], answer: 1 },
        { type: "open", q: "What kind of place is Sandwich?", lines: [4, 6], ev: "a small town",
          key: "A small town in the south of England." },
        { type: "complete", q: "One night in 1762, the Earl didn't want to stop for dinner because ...", lines: [7, 9], ev: "loved playing cards",
          key: "he wanted to continue playing cards / he loved playing cards." },
        { type: "open", q: "Why was meat between two pieces of bread a good idea for the Earl? Give TWO reasons.", lines: [9, 11], ev: "didn't get dirty",
          key: "1. He could eat with one hand and play with the other. 2. His cards didn't get dirty." },
        { type: "choice", q: "Some writers believe that the Earl ... .", lines: [14, 16], ev: "ate at his desk",
          options: ["played cards every night", "didn't like sandwiches", "ate at his desk because he was busy", "invented the story himself"], answer: 2 },
        { type: "complete", q: "The Earl didn't invent the food. He only ...", lines: [17, 19], ev: "gave it its name",
          key: "gave it its name." }
      ] }
  ];

  // ------------------------------------------------------------------
  // Test-format vocabulary (from the previous school test, photo 2026-12-26):
  // "match the words to their meanings" and "choose the best word from the
  // bank for each gap". For each word: [definition, sentence with ___].
  // The sentence must take the word exactly as printed (no -ed, -s), and no
  // other word of the list should fit it. Where another word could fit, the
  // pair goes into EXAM_AVOID (or is already in AVOID): such words are never
  // put in the same exercise.
  // ------------------------------------------------------------------
  var EXAM = {
    "a shame": ["something that makes you feel sorry or disappointed", "It's ___ that you can't come to my party - I really wanted to see you."],
    "achievement": ["something good that you manage to do after a lot of effort", "Getting 100 on the test was a great ___, and her parents were proud of her hard work."],
    "adequate": ["good enough for what you need", "One small sandwich is not ___ for a long day of hiking."],
    "advertisement": ["a picture, short video or text that tries to make people buy something", "I saw an ___ for new sneakers on TV, and now I want to buy them."],
    "agree": ["to have the same opinion as another person", "I think the movie was great, but my sister doesn't ___ with me."],
    "assume": ["to think that something is true without checking it", "Her light is off, so I ___ she is already asleep."],
    "be unable to": ["to not have the ability to do something", "Without my glasses, I will ___ read the board."],
    "be wrong": ["to say or think something that is not correct", "Check the answer again. I am not sure about it, and I may ___."],
    "bill": ["a piece of paper that shows how much money you have to pay", "After the meal, the waiter brought us the ___."],
    "blind": ["not able to see", "The ___ man walks with a guide dog because he can't see."],
    "brave": ["not afraid to do dangerous or difficult things", "The ___ firefighter ran into the burning house to save the child."],
    "breathe": ["to take air into your body and let it out", "It is hard to ___ at the top of a very high mountain."],
    "can't wait": ["to feel very excited about something that is going to happen soon", "We are flying to London next week. I ___!"],
    "capital": ["the main city of a country, where its government is", "Paris is the ___ of France."],
    "carrot": ["a long orange vegetable that grows under the ground", "My rabbit loves to eat a fresh ___."],
    "charge": ["to ask people to pay money for something", "The hotel doesn't ___ extra for breakfast."],
    "clear": ["easy to understand, see or hear", "The teacher's explanation was very ___, so everyone understood it."],
    "Congratulations!": ["what you say to someone when something good has happened to them", "You won first prize? ___"],
    "contract": ["a written agreement between people or companies", "The football player signed a three-year ___ with his new team."],
    "convince": ["to make someone believe something or agree to do something", "She tried to ___ her brother to lend her his bike."],
    "credit card": ["a small plastic card that you use to pay for things", "I don't have any cash. Can I pay by ___?"],
    "deal": ["an agreement, especially when people buy or sell something", "Two tickets for the price of one is a really good ___."],
    "department store": ["a very big place to buy things, with a different part for each kind of thing", "You can buy clothes, toys and furniture in the same ___."],
    "design": ["the way something is planned and made; how it looks", "I love the ___ of this dress - the shape and the colors are beautiful."],
    "despite": ["without being stopped by something", "We enjoyed the picnic ___ the cold wind."],
    "digital": ["using computer technology and not film or paper", "A ___ camera doesn't need film - the photos go straight to a memory card."],
    "engineer": ["a person whose job is to plan and build machines, roads or bridges", "My aunt is an ___. She plans bridges and tunnels."],
    "enormous": ["very, very big", "An elephant is an ___ animal."],
    "essential": ["very important and necessary", "Water is ___ for all living things."],
    "everyday": ["normal and usual; used or happening daily", "Don't wear your best dress - just wear your ___ clothes."],
    "experience": ["knowledge or skill that you get from doing something for a long time", "She has ten years of ___ as a teacher."],
    "expert": ["a person who knows a lot about one subject", "Ask Dan about computers - he is a real ___."],
    "extremely": ["very, very much", "It was ___ hot yesterday - 42 degrees!"],
    "false": ["not true or not real", "He gave the police a ___ name because he didn't want them to find him."],
    "fee": ["money that you pay to join something or to get a service", "The entrance ___ to the museum is 30 shekels."],
    "flag": ["a piece of cloth with colors and shapes that is the symbol of a country", "The ___ of Israel is blue and white."],
    "get back": ["to return to a place", "We left early in the morning and didn't ___ until midnight."],
    "global warming": ["the slow rise in the temperature of the Earth", "Because of ___, the ice at the North Pole is melting."],
    "glove": ["a piece of clothing that covers your hand", "I lost one ___ in the snow, and now my left hand is freezing."],
    "hi-tech company": ["a business that makes computers, software or other modern technology", "My dad writes computer programs at a ___."],
    "horrible": ["very bad or very unpleasant", "The soup tasted ___, so nobody finished it."],
    "human being": ["a person - a man, a woman or a child", "Dogs can hear sounds that no ___ can hear."],
    "in fact": ["really; used when you add surprising information", "He looks young, but ___ he is almost fifty."],
    "in time": ["early enough; not too late", "The ambulance arrived ___ to save the man's life."],
    "incorrect": ["wrong; not right", "Three of your answers are ___. Please try again."],
    "insect": ["a very small animal with six legs, such as a fly or an ant", "A bee is an ___ that makes honey."],
    "invention": ["a new thing that someone has made for the first time", "The telephone was Alexander Graham Bell's most famous ___."],
    "iron": ["a strong, hard, gray metal", "The old gate is made of ___, so it is very heavy."],
    "lie": ["to say something that you know is not true", "Tell me the truth. Don't ___ to me."],
    "literature": ["books, stories and poems", "Poems, stories and plays are all kinds of ___."],
    "lucky": ["having good things happen to you by chance", "You are ___ - you got the last ticket!"],
    "miss a chance": ["to not use an opportunity to do something", "Go and talk to the singer now! Don't ___ to get her autograph."],
    "natural": ["coming from plants, animals or the earth, and not made by people", "This juice is 100% ___ - there is no sugar or color in it."],
    "occur": ["to happen", "Earthquakes ___ in Japan almost every year."],
    "offer": ["to say that you are ready to give something or to do something for someone", "When you see an old woman on the bus, you should ___ her your seat."],
    "operate": ["to make a machine work; also, what a doctor does to fix something inside the body", "The doctors will ___ on his knee tomorrow morning."],
    "originally": ["at the beginning; at first", "My family is ___ from Morocco, but we live in Haifa now."],
    "pick up": ["to lift something; to go and get someone or something", "Please ___ your clothes from the floor."],
    "plenty of": ["a lot of; more than enough", "Don't hurry - we have ___ time before the movie starts."],
    "positive": ["hopeful; thinking about the good side of things", "Don't be so negative - try to be more ___."],
    "quite a few": ["a fairly large number of", "___ students were sick, so the class was half empty."],
    "refuse": ["to say that you will not do something", "If they ask you to do something dangerous, you should ___."],
    "regular": ["normal and usual", "Is this a special price or the ___ price?"],
    "roll": ["to move by turning over and over, like a ball", "The ball started to ___ down the hill."],
    "secret": ["something that you don't tell other people", "Can you keep a ___? I'll tell you who my brother likes."],
    "sense": ["one of the five abilities of the body: seeing, hearing, smelling, tasting and touching", "Dogs have a very good ___ of smell."],
    "series": ["a TV show with many parts", "We watched all eight episodes of the ___ in one weekend."],
    "shop": ["a building or a room where people buy things", "The little ___ on the corner sells bread and milk."],
    "shop assistant": ["a person whose job is to help customers and sell them things", "I asked the ___ for a bigger size."],
    "shopping mall": ["a large building with many stores, restaurants and sometimes a movie theater", "There are more than 200 stores and a movie theater in the new ___."],
    "so": ["for this reason", "I was very tired, ___ I went to bed early."],
    "social media": ["websites and apps where people share photos, videos and messages", "She posts photos on ___ every day."],
    "social network": ["a website or an app that connects you with friends and other people", "He has thousands of friends on his favorite ___."],
    "solve": ["to find the answer to a problem", "I can't ___ this math problem. Can you help me?"],
    "somehow": ["in some way, but you don't know how", "The door was locked, but the cat ___ got out."],
    "source": ["the place, person or thing that something comes from", "Oranges are a good ___ of vitamin C."],
    "step": ["one movement of your foot when you walk; one stage in a process", "The baby took her first ___ yesterday!"],
    "stomach ache": ["a pain in your belly", "I ate too much chocolate, and now I have a ___."],
    "such as": ["for example", "I like team sports, ___ basketball and football."],
    "surprise": ["something that you did not expect", "We planned a party for Mom, and it was a complete ___ for her."],
    "tear": ["a drop of water that comes from your eye when you cry", "A ___ ran down her face when she heard the sad news."],
    "technology": ["machines and tools that use scientific knowledge, such as computers and phones", "Schools use more ___ today - for example, tablets and smart boards."],
    "title": ["the name of a book, a movie or a song", "What is the ___ of the book you are reading?"],
    "traffic light": ["a light on the road that tells drivers when to stop and when to go", "The driver stopped because the ___ was red."],
    "unkind": ["not nice to other people", "It was ___ of him to laugh at the new student."],
    "website": ["a place on the internet with information about something", "You can buy tickets on the museum's ___."]
  };

  // Pairs that must not share a test-format exercise: one could fairly fill
  // the other's gap, or their definitions are too close.
  var EXAM_AVOID = [
    ["contract", "deal"],
    ["deal", "offer"],
    ["department store", "shopping mall"],
    ["shop", "shopping mall"],
    ["engineer", "expert"],
    ["extremely", "so"],
    ["invention", "achievement"],
    ["achievement", "experience"],
    ["achievement", "surprise"],
    ["secret", "surprise"],
    ["social network", "website"],
    ["social media", "website"],
    ["technology", "social media"],
    ["unkind", "horrible"],
    ["digital", "regular"],
    ["positive", "brave"],
    ["in fact", "somehow"],
    ["human being", "insect"],
    ["expert", "human being"],
    ["agree", "refuse"],
    ["incorrect", "be wrong"],
    ["a shame", "horrible"],
    ["a shame", "clear"],
    ["originally", "in fact"],
    ["plenty of", "adequate"],
    ["essential", "adequate"],
    ["advertisement", "offer"],
    ["charge", "offer"],
    ["invention", "design"],
    ["assume", "agree"],
    ["false", "secret"],
    ["shop assistant", "shop"],
    ["shop assistant", "department store"],
    ["be wrong", "lie"],
    ["regular", "everyday"],
    ["brave", "lucky"],
    ["series", "website"],
    ["incorrect", "horrible"],
    ["natural", "clear"],
    ["shop assistant", "shopping mall"],
    ["hi-tech company", "social network"],
    ["hi-tech company", "website"]
  ];

  // "Write six sentences. Choose two different items from the bank for each
  // sentence." Twelve items per bank. Never delete or rename an id, or change
  // the number of sentences: the pupil's sentences are saved under the id.
  var BANKS = [
    { id: "bank-1", items: ["brave", "carrot", "website", "refuse", "enormous", "shop assistant", "surprise", "convince", "blind", "traffic light", "bill", "agree"] },
    { id: "bank-2", items: ["lucky", "glove", "invention", "solve", "horrible", "shopping mall", "secret", "engineer", "digital", "pick up", "advertisement", "flag"] },
    { id: "bank-3", items: ["design", "stomach ache", "social media", "expert", "experience", "breathe", "natural", "insect", "offer", "credit card", "clear", "series"] },
    { id: "bank-4", items: ["achievement", "contract", "essential", "source", "fee", "operate", "charge", "capital", "literature", "roll", "unkind", "title"] },
    { id: "bank-5", items: ["department store", "deal", "technology", "lie", "false", "human being", "step", "tear", "hi-tech company", "regular", "positive", "assume"] },
    { id: "bank-6", items: ["adequate", "incorrect", "iron", "occur", "sense", "shop", "social network", "global warming", "everyday", "get back", "miss a chance", "be wrong"] }
  ];

  // Forms of a bank item that the rough "which items did you use" check would
  // not find by itself (it knows -s, -ed, -ing).
  // In a form, * stands for one or two words in between ("picked me up").
  var FORMS = {
    "lie": ["lying", "lay"],
    "tear": ["tore", "torn"],
    "get back": ["got back", "gets back", "getting back", "get * back", "got * back"],
    "be wrong": ["was wrong", "were wrong", "am wrong", "is wrong", "are wrong", "been wrong", "wasn't wrong", "weren't wrong", "isn't wrong", "aren't wrong", "was not wrong", "were not wrong", "i'm wrong", "you're wrong"],
    "be unable to": ["was unable to", "were unable to", "am unable to", "is unable to", "are unable to"],
    "occur": ["occurred", "occurring"],
    "pick up": ["pick * up", "picked * up", "picks * up", "picking * up"],
    "miss a chance": ["miss * chance", "missed * chance", "misses * chance", "missing * chance", "miss a * chance", "missed a * chance"],
    "can't wait": ["cant wait", "couldn't wait", "cannot wait"],
    "shop": ["shopping", "shopped"],
    "step": ["stepped", "stepping"],
    "roll": ["rolled", "rolling"]
  };

  // ------------------------------------------------------------------
  // Irregular verbs: the list of the school book (photo, 2026-12-26), in the
  // book's own groups and order. [base form, Past Simple, Hebrew].
  // ------------------------------------------------------------------
  var VERB_GROUPS = [
    ["i \u2192 a", [["begin", "began", "להתחיל"], ["drink", "drank", "לשתות"], ["give", "gave", "לתת"], ["sing", "sang", "לשיר"], ["sit", "sat", "לשבת"], ["swim", "swam", "לשחות"]]],
    ["-ew", [["blow", "blew", "לנשוף"], ["draw", "drew", "לצייר"], ["fly", "flew", "לעוף"], ["grow", "grew", "לגדול"], ["know", "knew", "לדעת"], ["throw", "threw", "לזרוק"]]],
    ["long o (o - e)", [["break", "broke", "לשבור"], ["choose", "chose", "לבחור"], ["drive", "drove", "לנהוג"], ["ride", "rode", "לרכוב"], ["speak", "spoke", "לדבר"], ["steal", "stole", "לגנוב"], ["wake", "woke", "להתעורר"], ["write", "wrote", "לכתוב"]]],
    ["-ought", [["bring", "brought", "להביא"], ["buy", "bought", "לקנות"], ["fight", "fought", "להילחם"], ["think", "thought", "לחשוב"]]],
    ["-aught", [["catch", "caught", "לתפוס"], ["teach", "taught", "ללמד"]]],
    ["-t", [["feel", "felt", "להרגיש"], ["keep", "kept", "לשמור"], ["leave", "left", "לעזוב"], ["mean", "meant", "להתכוון"], ["sleep", "slept", "לישון"], ["sweep", "swept", "לטאטא"]]],
    ["short o", [["forget", "forgot", "לשכוח"], ["get", "got", "לקבל"], ["shoot", "shot", "לירות"]]],
    ["o \u2192 long a (a - e)", [["become", "became", "להפוך ל..."], ["come", "came", "לבוא"]]],
    ["a \u2192 oo", [["stand", "stood", "לעמוד"], ["understand", "understood", "להבין"]]],
    ["-ell \u2192 -old", [["sell", "sold", "למכור"], ["tell", "told", "לספר"]]],
    ["-ay \u2192 -aid", [["pay", "paid", "לשלם"], ["say", "said", "לומר"]]],
    ["short e", [["fall", "fell", "ליפול"], ["feed", "fed", "להאכיל"], ["hold", "held", "להחזיק"], ["meet", "met", "לפגוש"]]],
    ["-ear \u2192 -ore", [["tear", "tore", "לקרוע"], ["wear", "wore", "ללבוש"]]],
    ["d \u2192 t", [["build", "built", "לבנות"], ["lend", "lent", "להלוות"], ["send", "sent", "לשלוח"], ["spend", "spent", "לבלות, להוציא כסף"]]],
    ["stay the same", [["cost", "cost", "לעלות (מחיר)"], ["cut", "cut", "לחתוך"], ["hit", "hit", "להכות"], ["hurt", "hurt", "לפגוע, לכאוב"], ["let", "let", "להרשות"], ["put", "put", "לשים"], ["read", "read", "לקרוא"], ["shut", "shut", "לסגור"]]],
    ["others", [["bite", "bit", "לנשוך"], ["do", "did", "לעשות"], ["eat", "ate", "לאכול"], ["find", "found", "למצוא"], ["go", "went", "ללכת"], ["have", "had", "יש ל..."], ["hear", "heard", "לשמוע"], ["lie", "lay", "לשכב"], ["lose", "lost", "לאבד, להפסיד"], ["take", "took", "לקחת"], ["make", "made", "להכין, לעשות"], ["run", "ran", "לרוץ"], ["see", "saw", "לראות"], ["win", "won", "לנצח"]]]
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

  // { english: value } -> { id: value }
  function byEnKeys(obj, make) {
    var out = {};
    Object.keys(obj).forEach(function (en) { out[idByEn(en)] = make(obj[en]); });
    return out;
  }

  return {
    list: list,
    pages: PAGES.map(function (pg) { return pg[0]; }),
    currentPage: CURRENT_PAGE,
    families: FAMILIES.map(function (f) { return f.map(idByEn); }),
    avoid: AVOID.map(function (p) { return p.map(idByEn); }),
    writing: WRITING,
    unseens: UNSEENS,
    exam: byEnKeys(EXAM, function (v) { return { def: v[0], gap: v[1] }; }),
    examAvoid: EXAM_AVOID.map(function (p) { return p.map(idByEn); }),
    banks: BANKS.map(function (b) { return { id: b.id, items: b.items.map(idByEn) }; }),
    forms: byEnKeys(FORMS, function (v) { return v; }),
    verbGroups: VERB_GROUPS.map(function (g) {
      return { name: g[0], verbs: g[1].map(function (v) { return { base: v[0], past: v[1], he: v[2], group: g[0] }; }) };
    }),
    idOf: idOf
  };
});

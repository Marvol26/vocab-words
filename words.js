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
      he: "הודעה לחברה על יום בקניון: מי היה איתך, באילו חנויות הייתם, מה קנית ומה אכלתם." }
  ];

  // ------------------------------------------------------------------
  // Unseen texts (reading comprehension), written for this app in the style
  // of the workbook's "Read On" pages (Unit 2). Never delete or rename an id,
  // or change the order of a text's questions: the pupil's answers are saved
  // by id and question number.
  // Question types: choice (one answer), multi (several answers), tf (true /
  // false list), open and complete (typed; `key` is the model answer),
  // think (opinion; no key). A set with `page` is about a workbook text.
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
        "Hachiko was a dog from Japan. He was born in 1923, and a year later Professor Hidesaburo Ueno took him to his home in Tokyo. The professor loved the dog very much and called him Hachi.",
        "Every morning, Professor Ueno walked to Shibuya train station and took the train to work. Every afternoon, at exactly the same time, Hachiko left the house and waited for him at the station. Then they walked home together.",
        "One day in May 1925, the professor didn't come back. He died suddenly at work. Hachiko didn't understand what happened. He waited at the station that afternoon, but the professor didn't get off the train.",
        "Hachiko didn't stop waiting. He came back to the station every day for almost ten years. At first, the workers at the station weren't kind to him. Later, a newspaper published an article about the loyal dog, and Hachiko became famous. People from all over Japan came to see him and brought him food.",
        "Hachiko died in 1935. Today there is a statue of him next to Shibuya station. It is a popular place to meet friends."
      ],
      glossary: [["suddenly", "פתאום"], ["loyal", "נאמן"], ["statue", "פסל"]],
      questions: [
        { type: "choice", q: "Why did Hachiko go to the station every afternoon?",
          options: ["to get food from the workers", "to wait for the professor", "to take the train to Tokyo", "to meet other dogs"], answer: 1 },
        { type: "complete", q: "In May 1925, the professor didn't come back because ...", key: "he died suddenly at work." },
        { type: "tf", q: "Write T (True) or F (False) for each sentence.", items: [
          ["The professor took the train to work every morning.", true],
          ["Hachiko waited at the station for almost twenty years.", false],
          ["The workers at the station were always nice to Hachiko.", false],
          ["Hachiko became famous after a newspaper wrote about him.", true]] },
        { type: "open", q: "How do people remember Hachiko today?", key: "There is a statue of him next to Shibuya station." },
        { type: "think", q: "Do you think animals can be good friends? Why or why not?" }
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
        { type: "choice", q: "What is the main idea of this article?",
          options: ["Inventors always work very hard.", "Some useful things were invented by accident.", "Microwave ovens are very expensive.", "Scientists make a lot of mistakes."], answer: 1 },
        { type: "open", q: "How did Percy Spencer know that something strange happened?", key: "The chocolate bar in his pocket melted." },
        { type: "multi", q: "Circle the TWO correct answers. What do we learn about the first microwave ovens?",
          options: ["They were very big.", "They were cheap.", "Restaurants bought them.", "They cooked only popcorn.", "Families used them at home."], answers: [0, 2] },
        { type: "complete", q: "At first, Spencer Silver's glue was not a success because ...", key: "it was very weak (he wanted a strong glue) / it came off easily." },
        { type: "tf", q: "Write T (True) or F (False) for each sentence.", items: [
          ["Percy Spencer was an American engineer.", true],
          ["Spencer was upset when the chocolate melted.", false],
          ["Spencer Silver wanted to make a weak glue.", false],
          ["Art Fry sang in a choir.", true]] },
        { type: "open", q: "Who had the idea to put the glue on small pieces of paper?", key: "Art Fry." },
        { type: "think", q: "Which of the two inventions is more useful to you? Why?" }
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
        { type: "complete", q: "All three \"facts\" in the article are ...", key: "false / not true / incorrect." },
        { type: "tf", q: "Write T (True) or F (False) for each sentence.", items: [
          ["Goldfish remember things for only three seconds.", false],
          ["Scientists taught goldfish to get food by pushing a button.", true],
          ["Bats cannot see.", false],
          ["An ostrich can run very fast.", true]] },
        { type: "open", q: "How do many bats find their way in the dark?", key: "They use sound: they make noises and listen to the echo that comes back." },
        { type: "choice", q: "Why do ostriches put their heads down?",
          options: ["They are afraid.", "They look for food in the sand.", "They turn their eggs.", "They want to sleep."], answer: 2 },
        { type: "think", q: "Do you check if the things you read on social media are true? How?" }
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
        { type: "open", q: "Why did Yusra and her sister leave Syria?", key: "Because a war started and life became dangerous." },
        { type: "choice", q: "What was the problem with the boat at the beginning of the trip?",
          options: ["There were too many people on it.", "It didn't have an engine.", "It was very old.", "Nobody knew the way to Greece."], answer: 0 },
        { type: "complete", q: "Yusra and Sara jumped into the water because ...", key: "the engine stopped and water came into the boat (and most of the people couldn't swim)." },
        { type: "tf", q: "Write T (True) or F (False) for each sentence.", items: [
          ["Yusra learned to swim in Germany.", false],
          ["All the people on the boat reached Greece alive.", true],
          ["Yusra swam at the Olympic Games one year after the boat trip.", true],
          ["Yusra won a medal in Brazil.", false]] },
        { type: "think", q: "What can we learn from Yusra's story?" }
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
        { type: "choice", q: "Where does the name \"sandwich\" come from?",
          options: ["from a kind of bread", "from a card game", "from the title of an English earl", "from a restaurant in London"], answer: 2 },
        { type: "complete", q: "According to the story, the Earl didn't want to stop for dinner because ...", key: "he wanted to continue playing cards." },
        { type: "multi", q: "Circle the TWO correct answers. Why was meat between bread a good idea for the Earl?",
          options: ["He could eat with one hand.", "It was cheap.", "His cards stayed clean.", "He didn't like meat.", "His servant invented it."], answers: [0, 2] },
        { type: "open", q: "What do some writers believe about the Earl?", key: "That he was a very busy man and ate at his desk while he worked (he didn't play cards so much)." },
        { type: "tf", q: "Write T (True) or F (False) for each sentence.", items: [
          ["John Montagu lived in the 18th century.", true],
          ["Sandwich is a big city in the north of England.", false],
          ["The Earl's friends liked his idea.", true],
          ["The Earl was the first person who ate bread with meat.", false]] },
        { type: "think", q: "Do you believe the story about the Earl? Why or why not?" }
      ] }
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
    writing: WRITING,
    unseens: UNSEENS,
    idOf: idOf
  };
});

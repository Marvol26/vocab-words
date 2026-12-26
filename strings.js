"use strict";
window.VocabText = (function () {
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  // English inside the RTL UI: isolate the run AND give it its own direction.
  function en(s) { return '<bdi dir="ltr" lang="en" class="en">' + escapeHtml(s) + "</bdi>"; }
  function bdi(s) { return "<bdi>" + escapeHtml(s) + "</bdi>"; }

  var T = {
    appTitle: "מילים באנגלית",
    loading: "טוענת...",
    saveFailure: "השמירה נכשלה — נסי שוב",
    schemaTooNew: "הגרסה הזו ישנה מדי — צריך לעדכן את האפליקציה",
    mismatch: "העדכון לא הושלם — סגרי את האפליקציה ופתחי אותה שוב. ההתקדמות שמורה",
    unreadable: "לא הצלחנו לקרוא את ההתקדמות. היא שמורה ולא נמחקה — בינתיים אי אפשר לשמור. אפשר להתחיל מחדש ב\"איפוס ההתקדמות\" שבהגדרות",
    corrupt: "לא הצלחנו לקרוא את ההתקדמות השמורה — מתחילות מחדש",
    noStorage: "אין אפשרות לשמור במכשיר הזה — ההתקדמות תימחק כשסוגרים את הדף",

    home: {
      startCta: "בואי נתחיל!",
      resumeCta: "ממשיכות!",
      cardsBtn: "כרטיסיות 📇",
      wordsBtn: "המילים שלי 📊",
      settingsBtn: "הגדרות ⚙️",
      progress: function (c) {
        return "⭐ " + bdi(c.known + c.mastered) + " מתוך " + bdi(c.total) + " מילים" +
          (c.mastered ? " · 👑 " + bdi(c.mastered) + " אלופה" : "");
      },
      onlyMarkedNote: "מתרגלות רק את המילים המסומנות 🟠",
      pageNote: function (p) { return p === 0 ? "מתרגלות את כל הדפים" : "מתרגלות את דף " + bdi(p); },
      allDone: "👑 כל המילים אצלך! אפשר להמשיך לחזור עליהן",
      installBanner: "כדי להתקין: לחצי על שיתוף ⬆️ ואז \"הוספה למסך הבית\""
    },

    question: {
      enHe: "מה הפירוש?",
      heEn: "איך אומרים באנגלית?",
      typed: "כתבי באנגלית:",
      typedPlaceholder: "type here",
      checkBtn: "בדיקה",
      continueBtn: "המשך",
      exitBtn: "יציאה",
      speakLabel: "להשמיע",
      correct: ["כל הכבוד! 🎉", "מעולה! ⭐", "נכון! 🙌", "יופי! 💪"],
      wrong: "כמעט! התשובה הנכונה:",
      youWrote: function (s) { return "כתבת: " + en(s); },
      retryNote: "שאלה חוזרת 🔁",
      levelKnown: "⭐ מילה חדשה אצלך!",
      levelMaster: "👑 אלופה במילה הזו!",
      plusCoins: function (n) { return bdi("+" + n) + " 🪙"; }
    },

    summary: {
      title: "סיימנו סבב! 🎉",
      score: function (r, t) { return "ענית נכון על " + bdi(r) + " מתוך " + bdi(t) + " בפעם הראשונה"; },
      perfect: function (b) { return "סבב מושלם! בונוס " + bdi("+" + b) + " 🪙"; },
      coins: function (n) { return "הרווחת " + bdi(n) + " 🪙"; },
      learnedTitle: "מילים חדשות אצלך:",
      againBtn: "עוד סבב!",
      homeBtn: "למסך הבית"
    },

    cards: {
      title: "כרטיסיות 📇",
      flipHint: "לחצי על הכרטיס כדי לראות את הפירוש",
      prevBtn: "→ הקודם",
      nextBtn: "הבא ←",
      shuffleBtn: "ערבוב 🔀",
      count: function (i, n) { return bdi(i) + " / " + bdi(n); },
      homeBtn: "חזרה"
    },

    words: {
      title: "המילים שלי 📊",
      legend: "👑 אלופה · ⭐ יודעת · 🌱 לומדת · ⚪ עוד לא · 🟠 מסומנת בדף",
      levels: ["⚪", "🌱", "⭐", "👑"],
      levelNames: ["עוד לא", "לומדת", "יודעת", "אלופה"],
      homeBtn: "חזרה"
    },

    settings: {
      title: "הגדרות ⚙️",
      pageLabel: "איזה דף מתרגלות? 📄",
      pageOption: function (p, n) { return (p === 0 ? "כל הדפים" : "דף " + p) + " (" + n + " מילים)"; },
      pageDropConfirm: "יש סבב שלא הסתיים. אם מחליפים דף הוא ייסגר (מה שכבר ענית נשמר). להחליף?",
      noMarkedNote: "בדף הזה אין מילים מסומנות 🟠",
      markedFirst: "קודם המילים המסומנות 🟠",
      onlyMarked: "רק המילים המסומנות 🟠",
      typing: "גם לכתוב את המילה באנגלית ✍️",
      sound: "צלילים 🔔",
      speech: "להשמיע את המילה באנגלית 🔊",
      homeBtn: "חזרה",
      resetBtn: "איפוס ההתקדמות",
      resetConfirm: "בטוחה? כל ההתקדמות והמטבעות יימחקו. הקלידי את המילה מחק:",
      resetWord: "מחק",
      resetDone: "ההתקדמות אופסה",
      versionLabel: function (v) { return "גרסה " + bdi(v); }
    },

    writing: {
      homeBtn: "כתיבה ✍️",
      title: "משימות כתיבה ✍️",
      intro: "בחרי משימה, כתבי הודעה באנגלית, ובסוף העתיקי אותה לבדיקה",
      started: "התחלת ✏️",
      taskNumber: function (n) { return "משימה " + bdi(n); },
      tense: "Write complete sentences using the Past Simple tense:",
      reminder: "Pay attention to correct spelling, irregular verbs, and punctuation.",
      partNames: { positive: "positive sentences (+)", negative: "negative sentences (-)", question: "questions (?)" },
      partNeed: { 2: "TWO", 5: "FIVE" },
      points: function (n) { return n + " points"; },
      counter: function (have, need) { return bdi(have + " / " + need); },
      heHelp: "עזרה בעברית",
      placeholder: "Write your message here...",
      countNote: "נספרים רק משפטים בזמן עבר (Past Simple), ובערך. את הבדיקה האמיתית עושה Claude",
      copyBtn: "העתיקי לבדיקה 📋",
      copied: "הועתק! עכשיו פתחי את Claude, הדביקי ושלחי",
      copyManual: "ההעתקה לא הצליחה. סמני את כל הטקסט כאן והעתיקי אותו:",
      emptyNote: "כתבי קודם את ההודעה",
      blocked: "לא הצלחנו לקרוא את הטקסטים השמורים, ולכן אי אפשר לשמור כאן כרגע",
      saved: "נשמר במכשיר ✓",
      notSaved: "⚠️ הטקסט לא נשמר! העתיקי אותו למקום אחר לפני שאת יוצאת מהמסך",
      listBtn: "לכל המשימות",
      homeBtn2: "למסך הבית",
      // What is copied: her text with a ready marking request for Claude.
      checkRequest: function (task, parts, keys, text) {
        var P = T.writing;
        var lines = [
          "Please check my English writing task. I am an 8th-grade pupil in Israel (a girl) and English is my second language.",
          "Answer in simple Hebrew, in the feminine form, and keep every English sentence in English.",
          "",
          "THE TASK: " + task.title,
          task.prompt,
          P.tense
        ];
        keys.forEach(function (k) {
          lines.push("- " + (P.partNeed[parts[k].need] || parts[k].need) + " " + P.partNames[k] + ": " + task[k] + " (" + P.points(parts[k].points) + ")");
        });
        var total = keys.reduce(function (sum, k) { return sum + parts[k].points; }, 0);
        lines.push(
          P.reminder,
          "",
          "WHAT I ASK YOU TO DO:",
          "1. Give me points for each of the three parts and a total out of " + total + ".",
          "2. For every sentence with a mistake: quote my sentence, show the corrected sentence, and explain the mistake in one short line (spelling, irregular verb, word order, punctuation).",
          "3. Tell me what I did well.",
          "4. Do not write the message for me. Finish with one tip for next time.",
          "",
          "MY TEXT:",
          text
        );
        return lines.join("\n");
      }
    },

    unseen: {
      homeBtn: "הבנת הנקרא 📖",
      title: "הבנת הנקרא (Unseen) 📖",
      intro: "כמו במבחן: טקסט עם מספרי שורות ושש שאלות. בסוף בדקי את התשובות",
      started: "התחלת ✏️",
      bookHeading: "מהחוברת: שאלות חדשות על הטקסטים שלמדתם",
      extraHeading: "תרגול נוסף: טקסטים חדשים",
      setLabel: function (page, set) { return "עמוד " + bdi(page) + " · תרגול " + bdi(set); },
      readInBook: function (page) { return "📖 קראי את הטקסט בחוברת העבודה, עמוד " + bdi(page) + ", ואז עני על השאלות כאן"; },
      instruction: { story: "Read the story and answer the questions that follow.", article: "Read the article and answer the questions that follow." },
      choiceLabel: "Circle the correct answer.",
      completeLabel: "Complete the sentence.",
      completeLines: function (ref) { return "Complete the sentence according to " + ref + "."; },
      modelLabel: "תשובה לדוגמה:",
      points: "(50 points)",
      openLabel: "Answer the question.",
      thinkLabel: "WHAT DO YOU THINK?",
      answerPlaceholder: "Write your answer here...",
      trueBtn: "T",
      falseBtn: "F",
      checkBtn: "בדקי את התשובות ✔️",
      score: function (r, t) { return "בשאלות הסגורות: " + bdi(r + " / " + t) + " נכון"; },
      scoreNote: "השווי את מה שכתבת לתשובות לדוגמה. את האנגלית שלך בודק Claude",
      missing: "יש שאלות שעוד לא ענית עליהן",
      copyBtn: "העתיקי לבדיקה 📋",
      listBtn: "לכל הטקסטים",
      // What is copied: the text, the questions, her answers and the answer key.
      checkRequest: function (u, rows) {
        var hasText = u.text.length > 0;
        var lines = [
          "Please check my English reading-comprehension (unseen) practice. I am an 8th-grade pupil in Israel (a girl) and English is my second language.",
          "Answer in simple Hebrew, in the feminine form, and keep every English sentence in English.",
          "",
          "THE TEXT: " + u.title
        ].concat(hasText ? u.text : ["(The text is in my workbook, page " + u.page + ", and is not included here. Please mark by the answer key below.)"],
          ["", "THE QUESTIONS, MY ANSWERS AND THE ANSWER KEY:"]);
        rows.forEach(function (r, i) {
          lines.push("", (i + 1) + ". " + r.q);
          r.lines.forEach(function (l) { lines.push("   " + l); });
        });
        lines.push(
          "",
          "WHAT I ASK YOU TO DO:",
          hasText
            ? "1. Closed questions (circle, true / false): for each wrong answer, show me the sentence in the text that gives the right answer."
            : "1. Closed questions (circle, true / false): tell me which answers are wrong, and tell me to look for the right answer in the text again.",
          "2. Typed answers: tell me if the content is right (other words than the model answer are fine if the meaning is the same), then correct my English mistakes: quote my answer, show the corrected answer, and explain in one short line.",
          "3. Opinion question: any sensible answer is right; correct only the English.",
          "4. Give me a mark out of 100 and finish with one tip for next time."
        );
        return lines.join("\n");
      }
    },

    exam: {
      homeBtn: "כמו במבחן 📝",
      title: "תרגול כמו במבחן 📝",
      intro: "אותם חלקים ואותו סוג שאלות כמו במבחן",
      parts: {
        reading: { name: "Reading", he: "הבנת הנקרא (Unseen)", points: 50 },
        vocabulary: { name: "Vocabulary", he: "אוצר מילים", points: 30 },
        grammar: { name: "Grammar", he: "דקדוק: כתיבה ב-Past Simple", points: 20 }
      },
      partHead: function (p) { return en(p.name) + " · " + p.he + " · " + bdi(p.points) + " נקודות"; },
      readingBtn: "טקסט ושאלות 📖",
      matchBtn: "התאמת מילה להגדרה",
      gapsBtn: "השלמת משפטים ממחסן מילים",
      banksBtn: "כתיבת משפטים עם מילים מהמחסן",
      grammarBtn: "משימות כתיבה ✍️",
      backBtn: "לתרגול כמו במבחן",
      matchTitle: "Match the words to their meanings",
      matchInstruction: "Choose the letter of the correct definition next to each word. Use each letter once.",
      wordHead: "WORD",
      defHead: "DEFINITION",
      gapsInstruction: "Choose the best word or phrase from the bank for each gap. Use each item once.",
      choose: "—",
      checkBtn: "בדקי את התשובות ✔️",
      showBtn: "הראי לי את התשובות",
      newBtn: "תרגיל חדש 🔄",
      score: function (r, t) { return bdi(r + " / " + t) + " נכון"; },
      perfect: "הכול נכון! 🎉",
      missing: "יש שורות שעוד לא ענית עליהן",
      answerIs: function (a) { return "→ " + a; },
      banksTitle: "כתיבת משפטים עם מילים מהמחסן ✍️",
      banksIntro: "בחרי מחסן מילים וכתבי שישה משפטים, בכל משפט שתי מילים מהמחסן",
      bankNumber: function (n) { return "מחסן " + bdi(n); },
      bankTitle: "Writing",
      bankInstruction: "Write six sentences. Choose two different items from the bank for each sentence. Use each item once. You may change the form of a verb.",
      sentencePlaceholder: "Write your sentence here...",
      usedNote: function (words) { return "זיהינו: " + words; },
      usedNone: "עוד לא זיהינו מילים מהמחסן",
      bankCount: function (n, total) { return "השתמשת ב-" + bdi(n + " / " + total) + " מילים (בערך). את הבדיקה האמיתית עושה Claude"; },
      repeated: function (words) { return "מופיעות יותר מפעם אחת: " + words; },
      emptyNote: "כתבי קודם לפחות משפט אחד",
      allBanksBtn: "לכל המחסנים",
      // What is copied: the bank, her six sentences and a marking request.
      bankRequest: function (items, sentences) {
        var lines = [
          "Please check my English vocabulary writing exercise. I am an 8th-grade pupil in Israel (a girl) and English is my second language.",
          "Answer in simple Hebrew, in the feminine form, and keep every English sentence in English.",
          "",
          "THE TASK: " + T.exam.bankInstruction,
          "THE BANK: " + items.join(" • "),
          "",
          "MY SENTENCES:"
        ];
        sentences.forEach(function (x, i) { lines.push((i + 1) + ". " + (x || "(no sentence)")); });
        lines.push(
          "",
          "WHAT I ASK YOU TO DO:",
          "1. For each sentence: say which two bank items I used, and whether each one is used with the right meaning.",
          "2. Tell me if I used an item twice or did not use an item at all.",
          "3. For every sentence with a mistake: quote my sentence, show the corrected sentence, and explain the mistake in one short line.",
          "4. Do not write the sentences for me. Give me a mark out of 12 (one point for each item used correctly) and one tip for next time."
        );
        return lines.join("\n");
      }
    },

    verbs: {
      homeBtn: "פעלים 🔁",
      examBtn: "פעלים: הווה ↔ עבר 🔁",
      title: "פעלים לא רגילים 🔁",
      intro: "הפעלים מהרשימה בספר: מהווה לעבר ומעבר להווה",
      modes: { choice: "בחירה מתוך ארבע (שני הכיוונים)", toPast: "כתיבה: הווה ← עבר", toBase: "כתיבה: עבר ← הווה" },
      weakNote: function (verbs) { return "פעלים לחיזוק: " + verbs; },
      listHead: "הרשימה מהספר",
      ask: { toPast: "מה צורת העבר (Past Simple)?", toBase: "מה צורת ההווה (צורת הבסיס)?" },
      placeholder: "הקלידי באנגלית",
      checkBtn: "בדיקה",
      nextBtn: "הבא ←",
      exitBtn: "יציאה",
      counter: function (n, total) { return bdi(n + " / " + total); },
      again: "שוב, בלי ניקוד",
      right: "נכון! ✓",
      wrong: "לא נכון ✗",
      pair: function (v) { return en(v.base + " \u2192 " + v.past); },
      doneTitle: "סיימת סבב! 🎉",
      score: function (r, t) { return bdi(r + " / " + t) + " נכון בניסיון הראשון"; },
      perfect: "בלי אף טעות! 🌟",
      mistakesHead: "כדאי לחזור על:",
      againBtn: "עוד סבב",
      menuBtn: "לתפריט הפעלים"
    },

    misc: {
      updateAvailable: "יש גרסה חדשה!",
      reloadBtn: "לעדכן"
    }
  };

  return { T: T, escapeHtml: escapeHtml, en: en, bdi: bdi };
})();

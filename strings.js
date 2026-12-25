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

    misc: {
      updateAvailable: "יש גרסה חדשה!",
      reloadBtn: "לעדכן"
    }
  };

  return { T: T, escapeHtml: escapeHtml, en: en, bdi: bdi };
})();

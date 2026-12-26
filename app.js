"use strict";
(function () {
  var APP_VERSION = "0.5.0";
  var Core = window.VocabCore;
  var CONFIG = Core.CONFIG;
  var T = window.VocabText.T;
  var escapeHtml = window.VocabText.escapeHtml;
  var en = window.VocabText.en;
  var bdi = window.VocabText.bdi;

  var App = {
    storage: null,
    updateAvailable: false,
    feedbackTimer: null,
    lastSummary: null,
    bootWarning: null,
    cards: { order: null, idx: 0, flipped: false },
    writing: null,
    exam: { match: null, gaps: null },
    verbs: { round: null, weak: [], unsaved: false }
  };
  function S() { return App.storage.state; }
  var rng = Math.random;

  // ------------------------------------------------------------------
  // Sound: tiny WebAudio blips (same as the math app), gated by settings.sound.
  // ------------------------------------------------------------------
  var audioCtx = null;
  function ensureAudio() {
    if (audioCtx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { audioCtx = new AC(); } catch (e) { audioCtx = null; }
  }
  document.addEventListener("pointerdown", ensureAudio, { passive: true });
  document.addEventListener("keydown", ensureAudio);
  function blip(pattern) {
    if (!audioCtx || !S().settings.sound) return;
    if (audioCtx.state === "suspended") { audioCtx.resume().catch(function () {}); }
    var t0 = audioCtx.currentTime;
    pattern.forEach(function (step, i) {
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = step[0];
      gain.gain.setValueAtTime(0.0001, t0 + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.18, t0 + i * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.12 + step[1]);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t0 + i * 0.12);
      osc.stop(t0 + i * 0.12 + step[1] + 0.02);
    });
  }
  var SOUNDS = {
    correct: [[660, 0.1], [880, 0.14]],
    wrong: [[330, 0.18]],
    levelUp: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.22]]
  };

  // ------------------------------------------------------------------
  // Speech: the device's own English voice (works offline on iPad, no network).
  // ------------------------------------------------------------------
  var enVoice = null;
  function pickVoice() {
    if (!window.speechSynthesis) return;
    var voices = window.speechSynthesis.getVoices() || [];
    enVoice = voices.filter(function (v) { return /^en[-_]US/i.test(v.lang); })[0] ||
      voices.filter(function (v) { return /^en/i.test(v.lang); })[0] || null;
  }
  if (window.speechSynthesis) {
    pickVoice();
    if ("onvoiceschanged" in window.speechSynthesis) window.speechSynthesis.onvoiceschanged = pickVoice;
  }
  function speak(text, force) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    if (!force && !S().settings.speech) return;
    try {
      window.speechSynthesis.cancel();
      var u = new window.SpeechSynthesisUtterance(text);
      u.lang = "en-US";
      u.rate = 0.85;
      if (enVoice) u.voice = enVoice;
      window.speechSynthesis.speak(u);
    } catch (e) { /* speech is a nicety, never an error */ }
  }
  function speakBtn(wordId) {
    return '<button class="speak" data-speak="' + escapeHtml(wordId) + '" aria-label="' + T.question.speakLabel + '">🔊</button>';
  }
  // One delegated listener for every 🔊 button on any screen.
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-speak]");
    if (!b) return;
    var w = Core.byId[b.getAttribute("data-speak")];
    if (w) speak(w.en, true);
  });

  function heText(w) { return w.he.join(" / "); }

  // ------------------------------------------------------------------
  // Router
  // ------------------------------------------------------------------
  var Screens = {};
  function currentHashScreen() {
    var m = /screen=([a-zA-Z-]+)/.exec(location.hash);
    return m ? m[1] : "home";
  }
  // Routes exactly once per navigation (same rule as the math app).
  function navigate(screen) {
    var target = "#screen=" + screen;
    if (location.hash === target) route();
    else location.hash = target;
  }
  function render(html) { document.getElementById("app").innerHTML = html; }
  function bindAction(name, fn) {
    var els = document.querySelectorAll('[data-action="' + name + '"]');
    for (var i = 0; i < els.length; i++) els[i].addEventListener("click", fn);
  }
  function route() {
    clearTimeout(App.feedbackTimer);
    var name = currentHashScreen();
    // own screens only: "#screen=constructor" must not find Object's
    (Object.prototype.hasOwnProperty.call(Screens, name) ? Screens[name] : Screens.home)();
    refreshUpdateToast();
  }
  window.addEventListener("hashchange", route);

  function save(mutator) {
    var res = App.storage.save(mutator);
    // A load-time problem (too-new data, unreadable data, no storage) stays on
    // screen — a later save must not replace it with the generic message.
    setSaveBanner(res.ok);
    return res;
  }

  function refreshUpdateToast() {
    var el = document.getElementById("update-toast");
    el.style.display = App.updateAvailable && currentHashScreen() === "home" ? "flex" : "none";
  }
  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    var hadController = !!navigator.serviceWorker.controller; // first install is not an "update"
    navigator.serviceWorker.register("sw.js").catch(function () { /* best-effort */ });
    navigator.serviceWorker.addEventListener("message", function (ev) {
      if (ev.data && ev.data.type === "updated" && hadController) {
        App.updateAvailable = true;
        document.getElementById("update-toast-text").textContent = T.misc.updateAvailable;
        refreshUpdateToast();
      }
    });
  }
  function isStandaloneDisplay() {
    return window.matchMedia && window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  }

  // ------------------------------------------------------------------
  // Screen: Home
  // ------------------------------------------------------------------
  Screens.home = function () {
    var state = S();
    var c = Core.Stats.counts(state);
    var page = Core.Selector.page(state.settings);
    var showInstall = !isStandaloneDisplay() && /iPad|iPhone|iPod/.test(navigator.userAgent) && /Safari/.test(navigator.userAgent);
    render(
      '<div class="screen" data-screen="home">' +
        '<div class="hero">🔤</div>' +
        "<h1>" + T.appTitle + "</h1>" +
        '<div class="coin-pill">🪙 ' + bdi(state.coins) + "</div>" +
        '<div class="progress-line">' + (c.mastered === c.total ? T.home.allDone : T.home.progress(c)) + "</div>" +
        '<div class="bar" aria-hidden="true"><span class="bar-known" style="width:' + pct(c.known + c.mastered, c.total) + '%"></span></div>' +
        '<div class="muted">' + T.home.pageNote(page) + "</div>" +
        (Core.Selector.markedOnly(state.settings) ? '<div class="muted">' + T.home.onlyMarkedNote + "</div>" : "") +
        '<div><button class="big" data-action="play">' + (state.active ? T.home.resumeCta : T.home.startCta) + "</button></div>" +
        '<div class="row">' +
          '<button class="secondary" data-action="nav-cards">' + T.home.cardsBtn + "</button>" +
          '<button class="secondary" data-action="nav-words">' + T.home.wordsBtn + "</button>" +
          (hasWriting() ? '<button class="secondary" data-action="nav-writing">' + T.writing.homeBtn + "</button>" : "") +
          (hasVerbs() ? '<button class="secondary" data-action="nav-verbs">' + T.verbs.homeBtn + "</button>" : "") +
          (hasExam() ? '<button class="secondary" data-action="nav-exam">' + T.exam.homeBtn + "</button>" : "") +
        "</div>" +
        (showInstall ? '<div id="install-banner">' + T.home.installBanner + "</div>" : "") +
        '<button class="ghost" data-action="nav-settings">' + T.home.settingsBtn + "</button>" +
      "</div>"
    );
    bindAction("play", startOrResume);
    bindAction("nav-cards", function () { App.cards.order = null; navigate("cards"); });
    bindAction("nav-words", function () { navigate("words"); });
    bindAction("nav-writing", function () { navigate("writing"); });
    bindAction("nav-exam", function () { navigate("exam"); });
    bindAction("nav-verbs", function () { navigate("verbs"); });
    bindAction("nav-settings", function () { navigate("settings"); });
  };
  function pct(a, b) { return b ? Math.round((100 * a) / b) : 0; }

  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Enter" || ev.repeat || currentHashScreen() !== "home") return;
    var tag = document.activeElement && document.activeElement.tagName;
    if (tag === "INPUT" || tag === "BUTTON") return;
    startOrResume();
  });

  function startOrResume() {
    if (!S().active) {
      var res = save(function (s) { s.active = Core.Round.create(s, Date.now(), rng); });
      if (!res.ok) return;
    }
    navigate("round");
  }

  // ------------------------------------------------------------------
  // Screen: Round (one question at a time)
  // ------------------------------------------------------------------
  Screens.round = function () {
    var state = S();
    if (!state.active) { navigate("home"); return; }
    // Reloaded during feedback: that item is already scored — move on.
    var item = Core.Round.current(state.active);
    if (item && item.answered) { save(function (s) { Core.Round.advance(s); }); state = S(); item = Core.Round.current(state.active); }
    if (!item) { finishRound(); return; }
    paintQuestion(item);
  };

  function dotsHtml(round) {
    var html = "";
    round.items.forEach(function (it, i) {
      var cls = "dot";
      if (it.retry) cls += " retry-slot";
      if (it.answered) cls += it.correct ? " done" : " miss";
      if (i === round.idx) cls += " now";
      html += '<span class="' + cls + '"></span>';
    });
    return '<div class="dots" aria-hidden="true">' + html + "</div>";
  }

  function paintQuestion(item) {
    var state = S();
    var w = Core.byId[item.wordId];
    var prompt, body;
    if (item.kind === "enHe") {
      prompt = '<div class="prompt-en">' + en(w.en) + " " + speakBtn(w.id) + "</div>";
    } else {
      prompt = '<div class="prompt-he">' + escapeHtml(heText(w)) + "</div>";
    }
    if (item.kind === "typed") {
      body =
        '<form class="typed" data-form="typed" autocomplete="off">' +
          '<input id="typed-input" dir="ltr" lang="en" autocapitalize="none" autocorrect="off" spellcheck="false" ' +
          'autocomplete="off" enterkeyhint="done" placeholder="' + T.question.typedPlaceholder + '" />' +
          '<button type="submit" data-action="check">' + T.question.checkBtn + "</button>" +
        "</form>";
    } else {
      body = '<div class="options" dir="' + (item.kind === "heEn" ? "ltr" : "rtl") + '">';
      item.options.forEach(function (id, i) {
        var o = Core.byId[id];
        var label = item.kind === "enHe" ? escapeHtml(heText(o)) : en(o.en);
        body += '<button class="option" data-option="' + escapeHtml(id) + '"><span class="key">' + (i + 1) + "</span>" + label + "</button>";
      });
      body += "</div>";
    }
    render(
      '<div class="screen compact" data-screen="round">' +
        '<div class="topbar">' +
          '<button class="ghost" data-action="exit">' + T.question.exitBtn + "</button>" +
          dotsHtml(state.active) +
          '<div class="coin-pill">🪙 ' + bdi(state.coins) + "</div>" +
        "</div>" +
        '<div class="card question">' +
          (item.retry ? '<div class="muted">' + T.question.retryNote + "</div>" : "") +
          '<div class="ask">' + T.question[item.kind] + "</div>" +
          prompt +
          body +
          '<div id="feedback" class="feedback" aria-live="polite"></div>' +
        "</div>" +
      "</div>"
    );
    bindAction("exit", function () { navigate("home"); });
    var opts = document.querySelectorAll("[data-option]");
    for (var i = 0; i < opts.length; i++) {
      opts[i].addEventListener("click", function (ev) { submit(ev.currentTarget.getAttribute("data-option")); });
    }
    var form = document.querySelector('[data-form="typed"]');
    if (form) {
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var v = document.getElementById("typed-input").value;
        if (Core.Text.normalize(v) === "") return; // empty is not an answer
        submit(v);
      });
      document.getElementById("typed-input").focus();
    }
    if (item.kind === "enHe") speak(w.en);
  }

  // Keys 1–4 pick an option; Enter continues after a wrong answer.
  document.addEventListener("keydown", function (ev) {
    if (currentHashScreen() !== "round") return;
    if (ev.repeat) { if (ev.key === "Enter") ev.preventDefault(); return; } // a held Enter must not skip the answer
    var cont = document.querySelector('[data-action="continue"]');
    if (ev.key === "Enter" && cont) { ev.preventDefault(); cont.click(); return; }
    if (/^[1-9]$/.test(ev.key) && document.activeElement && document.activeElement.tagName !== "INPUT") {
      var opts = document.querySelectorAll("[data-option]:not([disabled])");
      var b = opts[Number(ev.key) - 1];
      if (b) b.click();
    }
  });

  function submit(answer) {
    var res = save(function (s) { return Core.Round.answer(s, answer, Date.now(), rng); });
    if (!res.ok || !res.value) return; // save failed (banner shown) or already answered
    showFeedback(res.value, answer);
  }

  function showFeedback(r, answer) {
    var w = r.word;
    var opts = document.querySelectorAll("[data-option]");
    for (var i = 0; i < opts.length; i++) {
      var id = opts[i].getAttribute("data-option");
      opts[i].disabled = true;
      if (id === w.id) opts[i].classList.add("right");
      else if (id === answer) opts[i].classList.add("wrong");
    }
    var input = document.getElementById("typed-input");
    if (input) { input.disabled = true; input.classList.add(r.correct ? "right" : "wrong"); }
    var check = document.querySelector('[data-action="check"]');
    if (check) check.disabled = true;

    var fb = document.getElementById("feedback");
    var extra = r.levelUp === 3 ? T.question.levelMaster : r.levelUp === 2 ? T.question.levelKnown : "";
    if (r.correct) {
      var cheer = T.question.correct[Math.floor(rng() * T.question.correct.length)];
      fb.innerHTML = '<div class="good">' + cheer + (r.coins ? " " + T.question.plusCoins(r.coins) : "") + "</div>" +
        (extra ? '<div class="levelup">' + extra + "</div>" : "");
      blip(r.levelUp ? SOUNDS.levelUp : SOUNDS.correct);
      if (r.kind !== "enHe") speak(w.en);
      App.feedbackTimer = setTimeout(nextQuestion, extra ? 1600 : 900);
    } else {
      fb.innerHTML =
        '<div class="miss-box">' +
          "<div>" + T.question.wrong + "</div>" +
          '<div class="pair">' + en(w.en) + " " + speakBtn(w.id) + ' <span class="eq">=</span> ' + escapeHtml(heText(w)) + "</div>" +
          (r.kind === "typed" ? '<div class="muted">' + T.question.youWrote(answer) + "</div>" : "") +
        "</div>" +
        '<button data-action="continue">' + T.question.continueBtn + "</button>";
      blip(SOUNDS.wrong);
      speak(w.en);
      bindAction("continue", nextQuestion);
      document.querySelector('[data-action="continue"]').focus();
    }
  }

  function nextQuestion() {
    clearTimeout(App.feedbackTimer);
    var res = save(function (s) { return Core.Round.advance(s); });
    if (!res.ok) return;
    if (Core.Round.isOver(S().active)) finishRound();
    else Screens.round();
  }

  function finishRound() {
    var res = save(function (s) { return Core.Round.finish(s, Date.now()); });
    if (!res.ok) return;
    App.lastSummary = res.value;
    if (res.value && res.value.perfect) blip(SOUNDS.levelUp);
    navigate("summary");
  }

  // ------------------------------------------------------------------
  // Screen: Summary
  // ------------------------------------------------------------------
  Screens.summary = function () {
    var s = App.lastSummary;
    if (!s) { navigate("home"); return; }
    var learned = s.levelUps.map(function (u) {
      var w = Core.byId[u.wordId];
      return "<li>" + (u.level === 3 ? "👑 " : "⭐ ") + en(w.en) + " = " + escapeHtml(heText(w)) + "</li>";
    }).join("");
    render(
      '<div class="screen" data-screen="summary">' +
        "<h1>" + T.summary.title + "</h1>" +
        '<div class="card">' +
          "<p>" + T.summary.score(s.right, s.total) + "</p>" +
          (s.perfect ? '<p class="good">' + T.summary.perfect(s.bonus) + "</p>" : "") +
          '<p class="coin-pill">' + T.summary.coins(s.coins) + "</p>" +
          (learned ? "<h3>" + T.summary.learnedTitle + '</h3><ul class="learned">' + learned + "</ul>" : "") +
        "</div>" +
        '<div class="row">' +
          '<button class="big" data-action="again">' + T.summary.againBtn + "</button>" +
          '<button class="secondary" data-action="home">' + T.summary.homeBtn + "</button>" +
        "</div>" +
      "</div>"
    );
    bindAction("again", function () { App.lastSummary = null; startOrResume(); });
    bindAction("home", function () { App.lastSummary = null; navigate("home"); });
  };

  // ------------------------------------------------------------------
  // Screen: Cards (browse and listen; no scoring)
  // ------------------------------------------------------------------
  Screens.cards = function () {
    var state = S();
    var pool = Core.Selector.pool(state.settings);
    var poolKey = Core.Selector.page(state.settings) + "|" + Core.Selector.markedOnly(state.settings) + "|" + pool.length;
    if (!App.cards.order || App.cards.poolKey !== poolKey) {
      App.cards.poolKey = poolKey;
      App.cards.order = pool.map(function (w) { return w.id; });
      App.cards.idx = 0;
      App.cards.flipped = false;
    }
    var n = App.cards.order.length;
    var w = Core.byId[App.cards.order[App.cards.idx]];
    render(
      '<div class="screen" data-screen="cards">' +
        "<h2>" + T.cards.title + "</h2>" +
        '<div class="muted">' + T.cards.count(App.cards.idx + 1, n) + "</div>" +
        '<div class="card flashcard' + (App.cards.flipped ? " flipped" : "") + '" data-action="flip" role="button" tabindex="0">' +
          (w.marked ? '<span class="mark" title="🟠">🟠</span>' : "") +
          '<div class="prompt-en">' + en(w.en) + "</div>" +
          '<div class="back">' + (App.cards.flipped ? escapeHtml(heText(w)) : '<span class="muted">' + T.cards.flipHint + "</span>") + "</div>" +
        "</div>" +
        '<div class="row">' + speakBtn(w.id) + "</div>" +
        '<div class="row">' +
          '<button class="secondary" data-action="prev">' + T.cards.prevBtn + "</button>" +
          '<button class="secondary" data-action="next">' + T.cards.nextBtn + "</button>" +
        "</div>" +
        '<div class="row">' +
          '<button class="ghost" data-action="shuffle">' + T.cards.shuffleBtn + "</button>" +
          '<button class="ghost" data-action="home">' + T.cards.homeBtn + "</button>" +
        "</div>" +
      "</div>"
    );
    function move(d) { App.cards.idx = (App.cards.idx + d + n) % n; App.cards.flipped = false; Screens.cards(); }
    bindAction("flip", function (ev) {
      if (ev.target.closest("[data-speak]")) return;
      App.cards.flipped = !App.cards.flipped;
      Screens.cards();
    });
    bindAction("prev", function () { move(-1); });
    bindAction("next", function () { move(1); });
    bindAction("shuffle", function () { App.cards.order = Core.shuffle(App.cards.order, rng); App.cards.idx = 0; App.cards.flipped = false; Screens.cards(); });
    bindAction("home", function () { navigate("home"); });
    if (!App.cards.flipped) speak(w.en);
  };

  // ------------------------------------------------------------------
  // Screen: Words (everything, with its level)
  // ------------------------------------------------------------------
  Screens.words = function () {
    var state = S();
    var rows = Core.Selector.pool(state.settings).map(function (w) {
      var lv = Core.Progress.level(state, w.id);
      return '<tr class="lv' + lv + '">' +
        '<td class="lv" title="' + T.words.levelNames[lv] + '">' + T.words.levels[lv] + "</td>" +
        '<td class="mk">' + (w.marked ? "🟠" : "") + "</td>" +
        '<td class="w-en">' + en(w.en) + "</td>" +
        "<td>" + speakBtn(w.id) + "</td>" +
        '<td class="w-he">' + escapeHtml(heText(w)) + "</td>" +
      "</tr>";
    }).join("");
    render(
      '<div class="screen top" data-screen="words">' +
        "<h2>" + T.words.title + "</h2>" +
        '<div class="muted">' + T.words.legend + "</div>" +
        '<div class="card"><table class="words">' + rows + "</table></div>" +
        '<button class="secondary" data-action="home">' + T.words.homeBtn + "</button>" +
      "</div>"
    );
    bindAction("home", function () { navigate("home"); });
  };

  // ------------------------------------------------------------------
  // Screens: Writing (task list) and Write (one task). Free text, saved on
  // the device under its own key; nothing is marked and nothing is sent.
  // ------------------------------------------------------------------
  // After a half-finished update the files can be from two versions: then these
  // screens are simply not offered, and the word practice still works.
  function hasWriting() { return !!(App.writing && Core.Writing && T.writing && Core.Writing.tasks.length); }
  function hasUnseen() { return !!(CONFIG.UNSEEN_ENABLED && App.writing && Core.Unseen && T.unseen && Core.Unseen.shown && Core.Unseen.shown.length); }
  function hasExam() { return !!(Core.Exam && T.exam && Core.Exam.words.length >= CONFIG.EXAM_SET); }
  function hasVerbs() { return !!(Core.Verbs && T.verbs && Core.Verbs.list.length >= CONFIG.VERB_ROUND); }
  function hasBanks() { return !!(hasExam() && App.writing && Core.Exam.banks.length); }

  // Saves one typed text or answer and says so next to the field: the banner
  // at the bottom of the screen is hidden behind the iPad keyboard.
  function saveText(key, value) {
    var ok = App.writing.set(key, value).ok;
    setSaveBanner(ok);
    var el = document.getElementById("save-status");
    if (el) {
      el.textContent = ok ? T.writing.saved : T.writing.notSaved;
      el.className = "save-status" + (ok ? "" : " bad");
    }
    return ok;
  }
  // Copies `request`; if the device refuses, shows it in a box to copy by hand.
  function copyForChecking(request) {
    var msg = document.getElementById("copy-msg");
    var manual = document.getElementById("copy-manual-box");
    manual.innerHTML = "";
    copyText(request, function (ok) {
      if (!document.body.contains(msg)) return; // she already left this screen
      if (ok) { msg.textContent = T.writing.copied; return; }
      msg.textContent = T.writing.copyManual;
      manual.innerHTML = '<textarea id="copy-manual" dir="ltr" readonly></textarea>';
      var ta = manual.firstChild;
      ta.value = request;
      ta.focus();
      ta.select();
    });
  }

  Screens.writing = function () {
    if (!hasWriting()) { navigate("home"); return; }
    App.writing.load(); // another open copy of the app may have saved since
    var items = Core.Writing.tasks.map(function (t, i) {
      return '<button class="task" data-task="' + escapeHtml(t.id) + '">' +
        "<span>" + '<span class="num">' + T.writing.taskNumber(i + 1) + "</span> " + en(t.title) + "</span>" +
        (App.writing.get(t.id) ? '<span class="muted">' + T.writing.started + "</span>" : "") +
      "</button>";
    }).join("");
    render(
      '<div class="screen top" data-screen="writing">' +
        "<h2>" + T.writing.title + "</h2>" +
        '<div class="muted">' + T.writing.intro + "</div>" +
        (App.writing.blocked ? '<div class="muted">' + T.writing.blocked + "</div>" : "") +
        '<div class="tasks">' + items + "</div>" +
        '<button class="secondary" data-action="home">' + T.writing.homeBtn2 + "</button>" +
      "</div>"
    );
    var btns = document.querySelectorAll("[data-task]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener("click", function (ev) { navigate("write&task=" + ev.currentTarget.getAttribute("data-task")); });
    }
    bindAction("home", function () { navigate("home"); });
  };

  function setSaveBanner(ok) {
    var banner = document.getElementById("save-failure-banner");
    var msg = ok ? (App.bootWarning || "") : T.saveFailure + (App.bootWarning ? " · " + App.bootWarning : "");
    banner.textContent = msg;
    banner.style.display = msg ? "block" : "none";
  }

  function copyText(text, done) {
    function fallback() {
      var ok = false;
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, text.length);
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch (e) { ok = false; }
      done(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
    } else fallback();
  }

  Screens.write = function () {
    if (!hasWriting()) { navigate("home"); return; }
    App.writing.load(); // another open copy of the app may have saved since
    var m = /task=([a-z0-9-]+)/.exec(location.hash);
    var task = m ? Core.Writing.task(m[1]) : null;
    if (!task) { navigate("writing"); return; }
    var parts = CONFIG.WRITING_PARTS;
    var partRows = Core.Writing.parts.map(function (k) {
      return '<li data-part="' + k + '">' +
        "<b>" + escapeHtml((T.writing.partNeed[parts[k].need] || parts[k].need) + " " + T.writing.partNames[k]) + ":</b> " +
        escapeHtml(task[k]) + " (" + escapeHtml(T.writing.points(parts[k].points)) + ") " +
        '<span class="count" data-count="' + k + '"></span>' +
      "</li>";
    }).join("");
    render(
      '<div class="screen top" data-screen="write">' +
        '<div class="card writing">' +
          '<div class="sheet" lang="en">' +
            "<h3>" + escapeHtml(task.title) + "</h3>" +
            "<p>" + escapeHtml(task.prompt) + "</p>" +
            "<p>" + escapeHtml(T.writing.tense) + "</p>" +
            '<ul class="parts">' + partRows + "</ul>" +
            "<p>" + escapeHtml(T.writing.reminder) + "</p>" +
          "</div>" +
          "<details><summary>" + T.writing.heHelp + "</summary><p>" + escapeHtml(task.he || "") + "</p></details>" +
          (App.writing.blocked ? '<div class="muted">' + T.writing.blocked + "</div>" : "") +
          '<div id="save-status" class="save-status" aria-live="polite"></div>' +
          '<textarea id="write-text" dir="ltr" lang="en" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off" ' +
            'maxlength="' + CONFIG.WRITING_MAX_CHARS + '" placeholder="' + escapeHtml(T.writing.placeholder) + '"></textarea>' +
          '<div class="muted">' + T.writing.countNote + "</div>" +
          '<div class="row"><button data-action="copy">' + T.writing.copyBtn + "</button></div>" +
          '<div id="copy-msg" class="muted" aria-live="polite"></div>' +
          '<div id="copy-manual-box"></div>' +
        "</div>" +
        '<div class="row">' +
          '<button class="secondary" data-action="list">' + T.writing.listBtn + "</button>" +
          '<button class="ghost" data-action="home">' + T.writing.homeBtn2 + "</button>" +
        "</div>" +
      "</div>"
    );
    var box = document.getElementById("write-text");
    box.value = App.writing.get(task.id);
    function paintCounts() {
      var c = Core.Writing.count(box.value);
      Core.Writing.parts.forEach(function (k) {
        var li = document.querySelector('[data-part="' + k + '"]');
        li.className = c[k] >= parts[k].need ? "full" : "";
        li.querySelector("[data-count]").innerHTML = T.writing.counter(c[k], parts[k].need);
      });
    }
    paintCounts();
    box.addEventListener("input", function () {
      // Saved on every change: closing the app in the middle loses nothing.
      saveText(task.id, box.value);
      paintCounts();
    });
    bindAction("copy", function () {
      if (box.value.trim() === "") {
        document.getElementById("copy-manual-box").innerHTML = "";
        document.getElementById("copy-msg").textContent = T.writing.emptyNote;
        return;
      }
      copyForChecking(T.writing.checkRequest(task, parts, Core.Writing.parts, box.value.trim()));
    });
    bindAction("list", function () { navigate("writing"); });
    bindAction("home", function () { navigate("home"); });
  };

  // ------------------------------------------------------------------
  // Screens: Unseens (list) and Unseen (one text with its questions). The
  // closed questions are marked here; typed answers go to "copy for checking".
  // ------------------------------------------------------------------
  Screens.unseens = function () {
    if (!hasUnseen()) { navigate("home"); return; }
    App.writing.load(); // another open copy of the app may have saved since
    function item(u) {
      return '<button class="task" data-task="' + escapeHtml(u.id) + '">' +
        "<span>" + en(u.title) + "</span>" +
        (Core.Unseen.started(u, App.writing) ? '<span class="muted">' + T.unseen.started + "</span>" : "") +
      "</button>";
    }
    var items = Core.Unseen.shown.map(item).join("");
    render(
      '<div class="screen top" data-screen="unseens">' +
        "<h2>" + T.unseen.title + "</h2>" +
        '<div class="muted">' + T.unseen.intro + "</div>" +
        (App.writing.blocked ? '<div class="muted">' + T.writing.blocked + "</div>" : "") +
        '<div class="tasks">' + items + "</div>" +
        '<div class="row">' +
          (hasExam() ? '<button class="secondary" data-action="exam">' + T.exam.backBtn + "</button>" : "") +
          '<button class="ghost" data-action="home">' + T.writing.homeBtn2 + "</button>" +
        "</div>" +
      "</div>"
    );
    var btns = document.querySelectorAll("[data-task]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener("click", function (ev) { navigate("unseen&task=" + ev.currentTarget.getAttribute("data-task")); });
    }
    bindAction("exam", function () { navigate("exam"); });
    bindAction("home", function () { navigate("home"); });
  };

  var LETTERS = "abcdefgh";
  Screens.unseen = function () {
    if (!hasUnseen()) { navigate("home"); return; }
    var m = /task=([a-z0-9-]+)/.exec(location.hash);
    var u = m ? Core.Unseen.text(m[1]) : null;
    if (!u || !u.text.length) { navigate("unseens"); return; }
    App.writing.load();
    var U = Core.Unseen, store = App.writing;
    function key(qi, item) { return U.key(u.id, qi, item); }
    function verdict(id) { return '<span class="verdict" data-verdict="' + id + '"></span>'; }

    // Printed lines with their numbers, as in the test: the questions name lines.
    var paragraphs = '<div class="lined">' + U.lines(u).map(function (l) {
      return '<div class="ln' + (l.sub ? " sub" : "") + (l.first ? " gap" : "") + '">' +
        '<span class="no' + (l.n % CONFIG.UNSEEN_NUMBER_EVERY === 0 ? " five" : "") + '">' + l.n + "</span>" +
        '<span class="lt">' + escapeHtml(l.text) + "</span></div>";
    }).join("") + "</div>";
    var glossary = (u.glossary || []).map(function (g) {
      return escapeHtml(g[0]) + " = " + '<bdi dir="rtl" lang="he">' + escapeHtml(g[1]) + "</bdi>";
    }).join(" &nbsp;·&nbsp; ");

    // " (lines 7-10)" after a question, unless the question names its lines itself
    function refTail(q) {
      var ref = U.lineRef(q);
      return ref && !/\blines? \d/.test(q.q) ? " (" + ref + ")" : "";
    }
    var questions = u.questions.map(function (q, qi) {
      var head, body = "";
      if (q.type === "choice" || q.type === "multi") {
        head = (q.type === "choice" ? escapeHtml(T.unseen.choiceLabel) + "<br />" : "") +
          '<span style="font-weight:normal">' + escapeHtml(q.q + refTail(q)) + "</span> " + verdict(qi);
        var saved = store.get(key(qi)).split(",");
        body = q.options.map(function (o, oi) {
          return '<label class="opt"><input type="' + (q.type === "choice" ? "radio" : "checkbox") + '" name="q' + qi + '" data-q="' + qi + '" value="' + oi + '"' +
            (saved.indexOf(String(oi)) !== -1 ? " checked" : "") + " /> " + LETTERS.charAt(oi) + ". " + escapeHtml(o) + "</label>";
        }).join("");
      } else if (q.type === "tf") {
        head = escapeHtml(q.q);
        body = q.items.map(function (it, i) {
          var v = store.get(key(qi, i));
          return '<div class="tf-row"><span>' + (i + 1) + ". " + escapeHtml(it[0]) + "</span>" +
            '<span class="tf-btns">' +
              '<button class="tf' + (v === "T" ? " on" : "") + '" data-tf="' + qi + "/" + i + '" data-v="T">' + escapeHtml(T.unseen.trueBtn) + "</button>" +
              '<button class="tf' + (v === "F" ? " on" : "") + '" data-tf="' + qi + "/" + i + '" data-v="F">' + escapeHtml(T.unseen.falseBtn) + "</button>" +
              verdict(qi + "/" + i) +
            "</span></div>";
        }).join("");
      } else {
        var ref = U.lineRef(q);
        var label = q.type === "complete" ? (ref ? T.unseen.completeLines(ref) : T.unseen.completeLabel) : q.type === "open" ? T.unseen.openLabel : T.unseen.thinkLabel;
        head = escapeHtml(label) + "<br />" + '<span style="font-weight:normal">' + escapeHtml(q.q + (q.type === "open" ? refTail(q) : "")) + "</span>";
        body = '<textarea class="short" data-typed="' + qi + '" dir="ltr" lang="en" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off" ' +
          'maxlength="' + CONFIG.WRITING_MAX_CHARS + '" placeholder="' + escapeHtml(T.unseen.answerPlaceholder) + '"></textarea>' +
          '<div class="model" data-model="' + qi + '"></div>';
      }
      return '<div class="q ' + q.type + '"><div class="qhead">' + (q.type === "think" ? "" : (qi + 1) + ". ") + head + "</div>" + body + "</div>";
    }).join("");

    render(
      '<div class="screen top" data-screen="unseen">' +
        '<div class="card writing">' +
          '<div class="sheet" lang="en">' +
            "<p><b>READING</b> " + escapeHtml(T.unseen.points) + "</p>" +
            "<p><i>" + escapeHtml(T.unseen.instruction[u.kind] || T.unseen.instruction.article) + "</i></p>" +
            "<h3>" + escapeHtml(u.title) + "</h3>" +
            paragraphs +
          "</div>" +
          (u.page ? "<div><b>" + T.unseen.readInBook(u.page) + "</b></div>" : "") +
          (glossary ? '<div class="glossary" lang="en">' + glossary + "</div>" : "") +
          (store.blocked ? '<div class="muted">' + T.writing.blocked + "</div>" : "") +
          questions +
          '<div id="save-status" class="save-status" aria-live="polite"></div>' +
          '<div class="row">' +
            '<button data-action="check">' + T.unseen.checkBtn + "</button>" +
            '<button class="secondary" data-action="copy">' + T.unseen.copyBtn + "</button>" +
          "</div>" +
          '<div id="check-msg" aria-live="polite"></div>' +
          '<div id="copy-msg" class="muted" aria-live="polite"></div>' +
          '<div id="copy-manual-box"></div>' +
        "</div>" +
        '<div class="row">' +
          '<button class="secondary" data-action="list">' + T.unseen.listBtn + "</button>" +
          '<button class="ghost" data-action="home">' + T.writing.homeBtn2 + "</button>" +
        "</div>" +
      "</div>"
    );

    // A changed answer is no longer "checked": the marks are cleared.
    function clearMarks() {
      var vs = document.querySelectorAll("[data-verdict]");
      for (var i = 0; i < vs.length; i++) { vs[i].textContent = ""; vs[i].className = "verdict"; }
      document.getElementById("check-msg").textContent = "";
      var ms = document.querySelectorAll("[data-model]");
      for (var j = 0; j < ms.length; j++) ms[j].textContent = "";
    }
    function setVerdict(id, ok) {
      var el = document.querySelector('[data-verdict="' + id + '"]');
      if (!el) return;
      el.textContent = ok === null ? "" : ok ? "✓" : "✗";
      el.className = "verdict" + (ok === null ? "" : ok ? " ok" : " no");
    }

    var typed = document.querySelectorAll("[data-typed]");
    for (var t = 0; t < typed.length; t++) {
      typed[t].value = store.get(key(Number(typed[t].getAttribute("data-typed"))));
      typed[t].addEventListener("input", function (ev) {
        saveText(key(Number(ev.currentTarget.getAttribute("data-typed"))), ev.currentTarget.value);
      });
    }
    var picks = document.querySelectorAll("[data-q]");
    for (var p = 0; p < picks.length; p++) {
      picks[p].addEventListener("change", function (ev) {
        var qi = Number(ev.currentTarget.getAttribute("data-q"));
        var on = [];
        var group = document.querySelectorAll('[data-q="' + qi + '"]');
        for (var g = 0; g < group.length; g++) if (group[g].checked) on.push(Number(group[g].value));
        saveText(key(qi), U.multiValue(on));
        clearMarks();
      });
    }
    var tfs = document.querySelectorAll("[data-tf]");
    for (var b = 0; b < tfs.length; b++) {
      tfs[b].addEventListener("click", function (ev) {
        var id = ev.currentTarget.getAttribute("data-tf").split("/");
        var v = ev.currentTarget.getAttribute("data-v");
        if (!saveText(key(Number(id[0]), Number(id[1])), v)) return;
        var pair = document.querySelectorAll('[data-tf="' + id.join("/") + '"]');
        for (var k = 0; k < pair.length; k++) pair[k].classList.toggle("on", pair[k].getAttribute("data-v") === v);
        clearMarks();
      });
    }

    bindAction("check", function () {
      var res = U.mark(u, store);
      var allAnswered = true;
      res.questions.forEach(function (r, qi) {
        if (!r) { if (u.questions[qi].type !== "think" && store.get(key(qi)).trim() === "") allAnswered = false; return; }
        if (!r.answered) allAnswered = false;
        if (r.items) r.items.forEach(function (ok, i) { setVerdict(qi + "/" + i, ok); });
        else setVerdict(qi, r.answered ? r.right : null);
      });
      // The model answers of the typed questions, to compare with her own.
      u.questions.forEach(function (q, qi) {
        var el = document.querySelector('[data-model="' + qi + '"]');
        // only where she wrote an answer: one tap must not give all the answers away
        if (el && q.key && store.get(key(qi)).trim() !== "") el.innerHTML = '<bdi dir="rtl" lang="he">' + escapeHtml(T.unseen.modelLabel) + "</bdi> " + escapeHtml(q.key);
      });
      document.getElementById("check-msg").innerHTML =
        '<div class="good">' + T.unseen.score(res.right, res.total) + "</div>" +
        '<div class="muted">' + T.unseen.scoreNote + (allAnswered ? "" : " · " + T.unseen.missing) + "</div>";
    });

    bindAction("copy", function () {
      var res = U.mark(u, store);
      var rows = u.questions.map(function (q, qi) {
        var lines = [];
        if (q.type === "choice" || q.type === "multi") {
          var letters = function (v) {
            return v === "" ? "(no answer)" : v.split(",").map(function (x) { return LETTERS.charAt(Number(x)); }).join(", ");
          };
          q.options.forEach(function (o, oi) { lines.push(LETTERS.charAt(oi) + ". " + o); });
          lines.push("My answer: " + letters(store.get(key(qi))));
          lines.push("Correct answer: " + letters(q.type === "choice" ? String(q.answer) : U.multiValue(q.answers)));
        } else if (q.type === "tf") {
          q.items.forEach(function (it, i) {
            lines.push((i + 1) + ". " + it[0] + " | my answer: " + (store.get(key(qi, i)) || "(no answer)") + " | correct: " + (it[1] ? "T" : "F"));
          });
        } else {
          lines.push("My answer: " + (store.get(key(qi)).trim() || "(no answer)"));
          lines.push(q.type === "think" ? "(opinion question)" : "Model answer: " + q.key);
        }
        return { q: q.q, lines: lines };
      });
      rows.push({ q: "Closed questions marked by the app: " + res.right + " / " + res.total, lines: [] });
      copyForChecking(T.unseen.checkRequest(u, rows));
    });
    bindAction("list", function () { navigate("unseens"); });
    bindAction("home", function () { navigate("home"); });
  };

  // ------------------------------------------------------------------
  // Screens: "like the test" — the parts of the school test in its own format.
  // Exam (the list of parts), Match and Gaps (marked here; nothing is saved),
  // Banks and Bank (six sentences from a word bank; saved, checked by Claude).
  // ------------------------------------------------------------------
  Screens.exam = function () {
    if (!hasExam()) { navigate("home"); return; }
    var P = T.exam.parts;
    function part(p, buttons) { return buttons ? '<div class="muted part-head">' + T.exam.partHead(p) + "</div>" + buttons : ""; }
    function btn(action, label) { return '<button class="task" data-action="' + action + '"><span>' + label + "</span></button>"; }
    render(
      '<div class="screen top" data-screen="exam">' +
        "<h2>" + T.exam.title + "</h2>" +
        '<div class="muted">' + T.exam.intro + "</div>" +
        '<div class="tasks">' +
          part(P.reading, hasUnseen() ? btn("unseens", T.exam.readingBtn) : "") +
          part(P.vocabulary, btn("match", T.exam.matchBtn) + btn("gaps", T.exam.gapsBtn) + (hasBanks() ? btn("banks", T.exam.banksBtn) : "")) +
          part(P.grammar, (hasWriting() ? btn("writing", T.exam.grammarBtn) : "") + (hasVerbs() ? btn("verbs", T.verbs.examBtn) : "")) +
        "</div>" +
        '<button class="secondary" data-action="home">' + T.writing.homeBtn2 + "</button>" +
      "</div>"
    );
    ["unseens", "match", "gaps", "banks", "writing", "verbs", "home"].forEach(function (name) {
      bindAction(name, function () { navigate(name); });
    });
  };

  var BANK_LETTERS = "ABCDEFGHIJKLMNOP";
  // One matching or gap-filling exercise. It lives in memory only: leaving and
  // coming back shows the same exercise, "new exercise" makes another.
  function examScreen(mode) {
    if (!hasExam()) { navigate("home"); return; }
    var E = Core.Exam;
    var st = App.exam[mode];
    var page = Core.Selector.page(S().settings);
    // a new exercise also when the practised page was changed in Settings
    if (!st || st.page !== page || st.set.words.length !== CONFIG.EXAM_SET) {
      st = App.exam[mode] = { page: page, set: E.create(S().settings, Math.random), answers: {}, checked: false, shown: false };
    }
    if (st.set.words.length !== CONFIG.EXAM_SET) { navigate("exam"); return; }
    var set = st.set;
    function word(id) { return Core.byId[id]; }
    function select(id) {
      var opts = '<option value="">' + escapeHtml(T.exam.choose) + "</option>" + set.bank.map(function (bid, i) {
        var label = mode === "match" ? BANK_LETTERS.charAt(i) : word(bid).en;
        return '<option value="' + escapeHtml(bid) + '"' + (st.answers[id] === bid ? " selected" : "") + ">" + escapeHtml(label) + "</option>";
      }).join("");
      return '<select data-word="' + escapeHtml(id) + '" dir="ltr" lang="en">' + opts + "</select>";
    }
    function tail(id) { return ' <span class="verdict" data-verdict="' + escapeHtml(id) + '"></span><span class="answer" data-answer="' + escapeHtml(id) + '"></span>'; }
    var rows, sheet;
    if (mode === "match") {
      rows = set.words.map(function (id, i) {
        return '<div class="xrow"><span class="xn">' + (i + 1) + ".</span>" + select(id) + "<b>" + escapeHtml(word(id).en) + "</b>" + tail(id) + "</div>";
      }).join("");
      var defs = set.bank.map(function (bid, i) {
        return '<div class="xdef"><b>' + BANK_LETTERS.charAt(i) + ".</b> " + escapeHtml(E.def(bid)) + "</div>";
      }).join("");
      sheet = "<h3>" + escapeHtml(T.exam.matchTitle) + "</h3>" +
        "<p>" + escapeHtml(T.exam.matchInstruction) + "</p>" +
        '<div class="xcols"><div><div class="xhead">' + escapeHtml(T.exam.wordHead) + "</div>" + rows + "</div>" +
        '<div><div class="xhead">' + escapeHtml(T.exam.defHead) + "</div>" + defs + "</div></div>";
    } else {
      rows = set.words.map(function (id, i) {
        var parts = E.gap(id).split("___");
        return '<div class="xrow gap"><span class="xn">' + (i + 1) + ".</span><span>" +
          escapeHtml(parts[0]) + select(id) + escapeHtml(parts.slice(1).join("___")) + tail(id) + "</span></div>";
      }).join("");
      sheet = "<p><b>" + escapeHtml(T.exam.gapsInstruction) + "</b></p>" +
        '<div class="bank">' + set.bank.map(function (bid) { return "<span>" + escapeHtml(word(bid).en) + "</span>"; }).join(" • ") + "</div>" + rows;
    }
    render(
      '<div class="screen top" data-screen="' + mode + '">' +
        '<div class="card writing">' +
          '<div class="sheet" lang="en"><p><b>VOCABULARY</b></p>' + sheet + "</div>" +
          '<div class="row">' +
            '<button data-action="check">' + T.exam.checkBtn + "</button>" +
            '<button class="secondary" data-action="show">' + T.exam.showBtn + "</button>" +
            '<button class="secondary" data-action="new">' + T.exam.newBtn + "</button>" +
          "</div>" +
          '<div id="check-msg" aria-live="polite"></div>' +
        "</div>" +
        '<div class="row">' +
          '<button class="secondary" data-action="exam">' + T.exam.backBtn + "</button>" +
          '<button class="ghost" data-action="home">' + T.writing.homeBtn2 + "</button>" +
        "</div>" +
      "</div>"
    );
    function paint() {
      var res = E.mark(set, st.answers);
      set.words.forEach(function (id) {
        var v = document.querySelector('[data-verdict="' + id + '"]');
        var a = document.querySelector('[data-answer="' + id + '"]');
        var ok = res.items[id];
        v.textContent = !st.checked || ok === null ? "" : ok ? "✓" : "✗";
        v.className = "verdict" + (!st.checked || ok === null ? "" : ok ? " ok" : " no");
        var right = mode === "match" ? BANK_LETTERS.charAt(set.bank.indexOf(id)) : word(id).en;
        a.textContent = st.shown && ok !== true ? " " + T.exam.answerIs(right) : "";
      });
      var msg = document.getElementById("check-msg");
      if (!st.checked) { msg.innerHTML = ""; return; }
      var missing = set.words.some(function (id) { return res.items[id] === null; });
      msg.innerHTML = '<div class="good">' + (res.right === res.total ? T.exam.perfect : T.exam.score(res.right, res.total)) + "</div>" +
        (missing ? '<div class="muted">' + T.exam.missing + "</div>" : "");
    }
    var sels = document.querySelectorAll("select[data-word]");
    for (var i = 0; i < sels.length; i++) {
      sels[i].addEventListener("change", function (ev) {
        st.answers[ev.currentTarget.getAttribute("data-word")] = ev.currentTarget.value;
        st.checked = false; st.shown = false; // a changed answer is no longer "checked"
        paint();
      });
    }
    paint();
    bindAction("check", function () { st.checked = true; paint(); });
    bindAction("show", function () { st.checked = true; st.shown = true; paint(); });
    bindAction("new", function () { App.exam[mode] = null; examScreen(mode); window.scrollTo(0, 0); });
    bindAction("exam", function () { navigate("exam"); });
    bindAction("home", function () { navigate("home"); });
  }
  Screens.match = function () { examScreen("match"); };
  Screens.gaps = function () { examScreen("gaps"); };

  function bankSentences(bank) {
    var out = [];
    for (var n = 0; n < CONFIG.BANK_SENTENCES; n++) out.push(App.writing.get(Core.Exam.bankKey(bank.id, n)));
    return out;
  }
  Screens.banks = function () {
    if (!hasBanks()) { navigate("home"); return; }
    App.writing.load(); // another open copy of the app may have saved since
    var items = Core.Exam.banks.map(function (b, i) {
      var started = bankSentences(b).some(function (x) { return x !== ""; });
      return '<button class="task" data-task="' + escapeHtml(b.id) + '">' +
        "<span>" + '<span class="num">' + T.exam.bankNumber(i + 1) + "</span> " +
          en(b.items.slice(0, 4).map(function (id) { return Core.byId[id].en; }).join(", ") + "...") + "</span>" +
        (started ? '<span class="muted">' + T.writing.started + "</span>" : "") +
      "</button>";
    }).join("");
    render(
      '<div class="screen top" data-screen="banks">' +
        "<h2>" + T.exam.banksTitle + "</h2>" +
        '<div class="muted">' + T.exam.banksIntro + "</div>" +
        (App.writing.blocked ? '<div class="muted">' + T.writing.blocked + "</div>" : "") +
        '<div class="tasks">' + items + "</div>" +
        '<div class="row">' +
          '<button class="secondary" data-action="exam">' + T.exam.backBtn + "</button>" +
          '<button class="ghost" data-action="home">' + T.writing.homeBtn2 + "</button>" +
        "</div>" +
      "</div>"
    );
    var btns = document.querySelectorAll("[data-task]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener("click", function (ev) { navigate("bank&task=" + ev.currentTarget.getAttribute("data-task")); });
    }
    bindAction("exam", function () { navigate("exam"); });
    bindAction("home", function () { navigate("home"); });
  };

  Screens.bank = function () {
    if (!hasBanks()) { navigate("home"); return; }
    App.writing.load();
    var m = /task=([a-z0-9-]+)/.exec(location.hash);
    var bank = m ? Core.Exam.bank(m[1]) : null;
    if (!bank) { navigate("banks"); return; }
    var E = Core.Exam;
    function name(id) { return Core.byId[id].en; }
    var rows = "";
    for (var n = 0; n < CONFIG.BANK_SENTENCES; n++) {
      rows += '<div class="q"><div class="qhead">' + (n + 1) + ".</div>" +
        '<textarea class="short" data-sentence="' + n + '" dir="ltr" lang="en" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off" ' +
          'maxlength="' + CONFIG.WRITING_MAX_CHARS + '" placeholder="' + escapeHtml(T.exam.sentencePlaceholder) + '"></textarea>' +
        '<div class="muted used" data-used="' + n + '" dir="rtl"></div></div>';
    }
    render(
      '<div class="screen top" data-screen="bank">' +
        '<div class="card writing">' +
          '<div class="sheet" lang="en">' +
            "<h3>" + escapeHtml(T.exam.bankTitle) + "</h3>" +
            "<p>" + escapeHtml(T.exam.bankInstruction) + "</p>" +
            '<div class="bank">' + bank.items.map(function (id) { return '<span data-item="' + escapeHtml(id) + '">' + escapeHtml(name(id)) + "</span>"; }).join(" • ") + "</div>" +
          "</div>" +
          (App.writing.blocked ? '<div class="muted">' + T.writing.blocked + "</div>" : "") +
          '<div id="save-status" class="save-status" aria-live="polite"></div>' +
          rows +
          '<div class="muted" id="bank-count"></div>' +
          '<div class="row"><button data-action="copy">' + T.writing.copyBtn + "</button></div>" +
          '<div id="copy-msg" class="muted" aria-live="polite"></div>' +
          '<div id="copy-manual-box"></div>' +
        "</div>" +
        '<div class="row">' +
          '<button class="secondary" data-action="list">' + T.exam.allBanksBtn + "</button>" +
          '<button class="ghost" data-action="home">' + T.writing.homeBtn2 + "</button>" +
        "</div>" +
      "</div>"
    );
    var boxes = document.querySelectorAll("[data-sentence]");
    function values() {
      var out = [];
      for (var i = 0; i < boxes.length; i++) out.push(boxes[i].value);
      return out;
    }
    function paint() {
      var rep = E.bankReport(bank, values());
      rep.rows.forEach(function (ids, n) {
        var el = document.querySelector('[data-used="' + n + '"]');
        if (boxes[n].value.trim() === "") { el.innerHTML = ""; return; }
        el.innerHTML = ids.length ? T.exam.usedNote(en(ids.map(name).join(", "))) + (ids.length === CONFIG.BANK_PER_SENTENCE ? " ✓" : "") : T.exam.usedNone;
      });
      var seen = {};
      rep.rows.forEach(function (ids) { ids.forEach(function (id) { seen[id] = true; }); });
      bank.items.forEach(function (id) {
        document.querySelector('[data-item="' + id + '"]').className = seen[id] ? "done" : "";
      });
      document.getElementById("bank-count").innerHTML = T.exam.bankCount(rep.once, bank.items.length) +
        (rep.repeated.length ? "<br />" + T.exam.repeated(en(rep.repeated.map(name).join(", "))) : "");
    }
    for (var b = 0; b < boxes.length; b++) {
      boxes[b].value = App.writing.get(E.bankKey(bank.id, b));
      boxes[b].addEventListener("input", function (ev) {
        saveText(E.bankKey(bank.id, Number(ev.currentTarget.getAttribute("data-sentence"))), ev.currentTarget.value);
        paint();
      });
    }
    paint();
    bindAction("copy", function () {
      var vals = values().map(function (x) { return x.trim(); });
      if (vals.every(function (x) { return x === ""; })) {
        document.getElementById("copy-manual-box").innerHTML = "";
        document.getElementById("copy-msg").textContent = T.exam.emptyNote;
        return;
      }
      copyForChecking(T.exam.bankRequest(bank.items.map(name), vals));
    });
    bindAction("list", function () { navigate("banks"); });
    bindAction("home", function () { navigate("home"); });
  };

  // ------------------------------------------------------------------
  // Screens: Verbs (menu and the book's list) and Verbround (one round:
  // base form <-> Past Simple). A round lives in memory only; the list of
  // missed verbs is saved so the next round starts with them.
  // ------------------------------------------------------------------
  // While the list cannot be saved it is kept in memory, so misses still count in this visit.
  function verbWeak() {
    return App.writing && !App.verbs.unsaved ? Core.Verbs.parseWeak(App.writing.get(Core.Verbs.weakKey)) : App.verbs.weak;
  }
  function setVerbWeak(list) {
    App.verbs.weak = list;
    App.verbs.unsaved = !(App.writing && App.writing.set(Core.Verbs.weakKey, list.join(",")).ok);
  }
  Screens.verbs = function () {
    if (!hasVerbs()) { navigate("home"); return; }
    if (App.writing) App.writing.load();
    var V = Core.Verbs;
    var weak = verbWeak();
    var modes = V.modes.map(function (m) {
      return '<button class="task" data-mode="' + m + '"><span>' + T.verbs.modes[m] + "</span></button>";
    }).join("");
    var groups = V.groups.map(function (g) {
      return '<div class="vgroup"><div class="vname" dir="ltr" lang="en">' + escapeHtml(g.name) + "</div>" +
        g.verbs.map(function (v) {
          return '<div class="vrow"><span dir="ltr" lang="en"><b>' + escapeHtml(v.base) + "</b> \u2013 " + escapeHtml(v.past) + "</span>" +
            '<span class="muted">' + escapeHtml(v.he || "") + "</span></div>";
        }).join("") + "</div>";
    }).join("");
    render(
      '<div class="screen top" data-screen="verbs">' +
        "<h2>" + T.verbs.title + "</h2>" +
        '<div class="muted">' + T.verbs.intro + "</div>" +
        '<div class="tasks">' + modes + "</div>" +
        (weak.length ? '<div class="muted">' + T.verbs.weakNote(en(weak.join(", "))) + "</div>" : "") +
        '<div class="row">' +
          (hasExam() ? '<button class="secondary" data-action="exam">' + T.exam.backBtn + "</button>" : "") +
          '<button class="ghost" data-action="home">' + T.writing.homeBtn2 + "</button>" +
        "</div>" +
        "<h3>" + T.verbs.listHead + "</h3>" +
        '<div class="vlist">' + groups + "</div>" +
      "</div>"
    );
    var btns = document.querySelectorAll("[data-mode]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener("click", function (ev) { startVerbRound(ev.currentTarget.getAttribute("data-mode")); });
    }
    bindAction("exam", function () { navigate("exam"); });
    bindAction("home", function () { navigate("home"); });
  };
  function startVerbRound(mode) {
    var round = Core.Verbs.create(mode, verbWeak(), Math.random);
    round.idx = 0; round.right = 0; round.total = round.items.length; round.mistakes = [];
    App.verbs.round = round;
    if (currentHashScreen() === "verbround") Screens.verbround(); else navigate("verbround");
  }
  Screens.verbround = function () {
    var round = App.verbs.round;
    if (!hasVerbs() || !round) { navigate(hasVerbs() ? "verbs" : "home"); return; }
    var V = Core.Verbs;
    if (round.idx >= round.items.length) {
      var missed = round.mistakes.map(function (b) { return "<div>" + T.verbs.pair(V.byBase(b)) + "</div>"; }).join("");
      render(
        '<div class="screen" data-screen="verbround">' +
          '<div class="hero">🔁</div>' +
          "<h2>" + T.verbs.doneTitle + "</h2>" +
          '<div class="good">' + (round.right === round.total ? T.verbs.perfect : T.verbs.score(round.right, round.total)) + "</div>" +
          (missed ? '<div class="card"><div class="muted">' + T.verbs.mistakesHead + "</div>" + missed + "</div>" : "") +
          '<div class="row">' +
            '<button data-action="again">' + T.verbs.againBtn + "</button>" +
            '<button class="secondary" data-action="menu">' + T.verbs.menuBtn + "</button>" +
          "</div>" +
        "</div>"
      );
      bindAction("again", function () { startVerbRound(round.mode); });
      bindAction("menu", function () { App.verbs.round = null; navigate("verbs"); });
      return;
    }
    var item = round.items[round.idx];
    var v = V.byBase(item.base);
    var body;
    if (item.kind === "typed") {
      body =
        '<form class="typed" data-form="typed" autocomplete="off">' +
          '<input id="typed-input" dir="ltr" lang="en" autocapitalize="none" autocorrect="off" spellcheck="false" ' +
          'autocomplete="off" enterkeyhint="done" placeholder="' + escapeHtml(T.verbs.placeholder) + '" />' +
          '<button type="submit" data-action="check">' + T.verbs.checkBtn + "</button>" +
        "</form>";
    } else {
      body = '<div class="options" dir="ltr">' + item.options.map(function (o) {
        return '<button class="option" data-option="' + escapeHtml(o) + '">' + en(o) + "</button>";
      }).join("") + "</div>";
    }
    render(
      '<div class="screen compact" data-screen="verbround">' +
        '<div class="topbar">' +
          '<button class="ghost" data-action="exit">' + T.verbs.exitBtn + "</button>" +
          '<div class="muted">' + (item.retry ? T.verbs.again : T.verbs.counter(Math.min(round.idx + 1, round.total), round.total)) + "</div>" +
        "</div>" +
        '<div class="muted">' + T.verbs.ask[item.dir] + "</div>" +
        '<div class="prompt-en">' + en(V.shown(item)) + "</div>" +
        // past -> present: the Hebrew would give the answer away, so it comes with the feedback
        '<div class="muted" id="verb-he">' + (item.dir === "toPast" ? escapeHtml(v.he || "") : "&nbsp;") + "</div>" +
        body +
        '<div class="feedback" id="verb-feedback" aria-live="polite"></div>' +
      "</div>"
    );
    function next() {
      clearTimeout(App.feedbackTimer);
      if (App.verbs.round !== round || round.items[round.idx] !== item) return;
      round.idx += 1;
      if (currentHashScreen() === "verbround") Screens.verbround();
    }
    // The answered state is kept on the item, so coming back to this screen
    // (back / forward) shows the result and never lets it be answered twice.
    function paintDone(el, auto) {
      var ok = item.ok;
      if (el) el.classList.add(ok ? "right" : "wrong");
      var all = document.querySelectorAll("[data-option]");
      for (var i = 0; i < all.length; i++) all[i].disabled = true;
      var input = document.getElementById("typed-input");
      if (input) input.readOnly = true; // not disabled: that would close the iPad keyboard
      // Typed: the check button becomes "next" and stays enabled, so Enter moves
      // on (a form whose button is disabled does not submit on Enter).
      var check = document.querySelector("[data-action=check]");
      if (check) check.textContent = T.verbs.nextBtn;
      document.getElementById("verb-he").textContent = v.he || "";
      var fb = document.getElementById("verb-feedback");
      fb.innerHTML = '<div class="' + (ok ? "good" : "bad") + '">' + (ok ? T.verbs.right : T.verbs.wrong) + " " + T.verbs.pair(v) + "</div>" +
        (auto || check ? "" : '<button data-action="next">' + T.verbs.nextBtn + "</button>");
      if (auto) App.feedbackTimer = setTimeout(next, 900);
      else bindAction("next", next);
    }
    function answer(value, el) {
      if (item.done) return;
      item.done = true;
      item.doneAt = Date.now();
      item.given = String(value);
      var ok = item.ok = V.check(item, value);
      if (!item.retry) {
        if (ok) round.right += 1; else round.mistakes.push(item.base);
        if (App.writing && !App.verbs.unsaved) App.writing.load(); // another open copy may have added misses
        setVerbWeak(V.nextWeak(verbWeak(), item.base, ok));
        // a missed verb comes once more at the end, for no score
        if (!ok) {
          var again = { base: item.base, dir: item.dir, kind: item.kind, retry: true };
          if (item.options) again.options = Core.shuffle(item.options, Math.random);
          round.items.push(again);
        }
      }
      // Typed: no timer. The next question comes on Enter or "next", inside her
      // own tap, so the iPad keeps the keyboard open.
      paintDone(el, ok && item.kind === "choice");
    }
    var opts = document.querySelectorAll("[data-option]");
    for (var i = 0; i < opts.length; i++) {
      opts[i].addEventListener("click", function (ev) { answer(ev.currentTarget.getAttribute("data-option"), ev.currentTarget); });
    }
    var form = document.querySelector('[data-form="typed"]');
    var input = document.getElementById("typed-input");
    if (form) {
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        if (item.done) {
          // a held Enter must not skip the feedback
          if (Date.now() - item.doneAt >= CONFIG.VERB_NEXT_DELAY_MS) next();
          return;
        }
        if (input.value.trim() === "") return;
        answer(input.value, input);
      });
      input.focus();
    }
    if (item.done) {
      if (input) input.value = item.given;
      var chosen = null;
      for (var c = 0; c < opts.length; c++) if (opts[c].getAttribute("data-option") === item.given) chosen = opts[c];
      paintDone(input || chosen, false);
    }
    bindAction("exit", function () { App.verbs.round = null; navigate("verbs"); });
  };

  // ------------------------------------------------------------------
  // Screen: Settings
  // ------------------------------------------------------------------
  var TOGGLES = ["markedFirst", "onlyMarked", "typing", "speech", "sound"];
  Screens.settings = function () {
    var st = S().settings;
    // The two "marked" toggles mean nothing on a page with no highlighted words.
    var hasMarked = Core.Selector.pageWords(st).some(function (w) { return w.marked; });
    var toggles = TOGGLES.map(function (k) {
      var off = !hasMarked && (k === "markedFirst" || k === "onlyMarked");
      return '<label class="toggle' + (off ? " off" : "") + '"><input type="checkbox" data-setting="' + k + '"' + (st[k] ? " checked" : "") + (off ? " disabled" : "") + " /> " + T.settings[k] + "</label>";
    }).join("") + (hasMarked ? "" : '<div class="muted">' + T.settings.noMarkedNote + "</div>");
    var curPage = Core.Selector.page(st);
    var pageOptions = Core.pages.concat([0]).map(function (p) {
      var n = Core.Selector.pageWords({ page: p }).length;
      return '<option value="' + p + '"' + (p === curPage ? " selected" : "") + ">" + T.settings.pageOption(p, n) + "</option>";
    }).join("");
    var pagePicker = '<label class="toggle">' + T.settings.pageLabel + ' <select id="page-select">' + pageOptions + "</select></label>";
    render(
      '<div class="screen" data-screen="settings">' +
        "<h2>" + T.settings.title + "</h2>" +
        '<div class="card settings">' + pagePicker + toggles + "</div>" +
        '<button class="secondary" data-action="home">' + T.settings.homeBtn + "</button>" +
        '<details class="card reset"><summary>' + T.settings.resetBtn + "</summary>" +
          "<p>" + T.settings.resetConfirm + "</p>" +
          '<input id="reset-word" autocomplete="off" /> <button class="danger" data-action="reset">' + T.settings.resetBtn + "</button>" +
          '<div id="reset-msg" class="muted"></div>' +
        "</details>" +
        '<div class="muted">' + T.settings.versionLabel(APP_VERSION) + "</div>" +
      "</div>"
    );
    var boxes = document.querySelectorAll("[data-setting]");
    for (var i = 0; i < boxes.length; i++) {
      boxes[i].addEventListener("change", function (ev) {
        var k = ev.currentTarget.getAttribute("data-setting");
        var v = ev.currentTarget.checked;
        // A round already in progress keeps its questions; new settings apply from the next round.
        if (!save(function (s) { s.settings[k] = v; }).ok) ev.currentTarget.checked = !v;
      });
    }
    document.getElementById("page-select").addEventListener("change", function (ev) {
      var sel = ev.currentTarget;
      var p = Number(sel.value);
      // An unfinished round from another page is dropped (Round.setPage) — ask first.
      if (!Core.Round.wouldDrop(S(), p) || window.confirm(T.settings.pageDropConfirm)) {
        save(function (s) { Core.Round.setPage(s, p, Date.now()); });
      }
      Screens.settings(); // shows what was really saved, and which toggles apply
    });
    bindAction("home", function () { navigate("home"); });
    bindAction("reset", function () {
      if (document.getElementById("reset-word").value.trim() !== T.settings.resetWord) return;
      if (App.storage.loadError === "unreadable") {
        // Saving is blocked; an explicit reset keeps a copy aside and starts over.
        if (App.storage.startOver().ok) {
          App.bootWarning = null;
          save();
          document.getElementById("reset-msg").textContent = T.settings.resetDone;
        } else {
          document.getElementById("reset-msg").textContent = T.saveFailure;
        }
        return;
      }
      var res = save(function (s) {
        var keep = s.settings;
        var f = Core.freshState();
        Object.keys(f).forEach(function (k) { s[k] = f[k]; });
        s.settings = keep;
      });
      if (res.ok) document.getElementById("reset-msg").textContent = T.settings.resetDone;
    });
  };

  // ------------------------------------------------------------------
  // Boot
  // ------------------------------------------------------------------
  function boot() {
    document.title = T.appTitle;
    var backend;
    try { backend = window.localStorage; } catch (e) { backend = null; }
    if (!backend) {
      App.bootWarning = T.noStorage;
      var mem = {};
      backend = { getItem: function (k) { return k in mem ? mem[k] : null; }, setItem: function (k, v) { mem[k] = String(v); } };
    }
    App.storage = new Core.Storage(backend);
    App.storage.load(Date.now());
    App.writing = Core.WritingStore ? new Core.WritingStore(backend).load() : null;
    if (App.storage.loadError === "tooNew") App.bootWarning = T.schemaTooNew;
    else if (App.storage.loadError === "mismatch") App.bootWarning = T.mismatch;
    else if (App.storage.loadError === "unreadable") App.bootWarning = T.unreadable;
    else if (App.storage.loadError === "corrupt") App.bootWarning = T.corrupt;
    if (App.bootWarning) {
      var banner = document.getElementById("save-failure-banner");
      banner.textContent = App.bootWarning;
      banner.style.display = "block";
    }
    // Ask the browser not to evict progress under storage pressure (best effort).
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    document.querySelector('[data-action="reload-for-update"]').textContent = T.misc.reloadBtn;
    document.querySelector('[data-action="reload-for-update"]').addEventListener("click", function () { location.reload(); });
    route();
    registerServiceWorker();
  }
  boot();
})();

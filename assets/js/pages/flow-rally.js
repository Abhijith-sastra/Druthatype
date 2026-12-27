(function (root) {
  "use strict";

  var engine = root.DRUTHA && root.DRUTHA.flowRallyEngine;

  var els = {};
  var run = null;
  var selectedDifficulty = "standard";
  var running = false;
  var finished = false;
  var started = false;
  var startTime = 0;
  var timerId = 0;
  var wordEls = [];
  var wordCharEls = [];
  var lastResult = null;

  function doc() {
    return typeof document !== "undefined" ? document : null;
  }

  function byId(id) {
    return doc().getElementById(id);
  }

  function store() {
    return root.DRUTHA && root.DRUTHA.storage;
  }

  function getJSON(key, fallback) {
    var storage = store();
    return storage && typeof storage.getJSON === "function" ? storage.getJSON(key, fallback) : fallback;
  }

  function setJSON(key, value) {
    var storage = store();
    return storage && typeof storage.setJSON === "function" ? storage.setJSON(key, value) : false;
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function includes(list, value) {
    return asArray(list).indexOf(value) !== -1;
  }

  function now() {
    return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
  }

  function text(id, value) {
    var element = byId(id);
    if (element) {
      element.textContent = value;
    }
  }

  function show(element, visible) {
    if (element) {
      element.hidden = !visible;
    }
  }

  function setBodyTypingFocus(active) {
    if (doc().body) {
      doc().body.classList.toggle("is-typing-focus", active);
    }
  }

  function clearNode(element) {
    while (element && element.firstChild) {
      element.removeChild(element.firstChild);
    }
  }

  function formatTime(seconds) {
    var safe = Math.max(0, Math.floor(Number(seconds) || 0));
    var minutes = Math.floor(safe / 60);
    var secs = safe % 60;
    return minutes + ":" + (secs < 10 ? "0" : "") + secs;
  }

  function cacheElements() {
    els.game = byId("fr-game");
    els.gateContainer = byId("fr-keyboard-gate");
    els.typingArea = byId("fr-typing-area");
    els.caret = byId("fr-caret");
    els.input = byId("fr-input");
    els.buffer = byId("fr-buffer");
    els.passageTitle = byId("fr-passage-title");
    els.wpm = byId("fr-wpm");
    els.accuracy = byId("fr-accuracy");
    els.progress = byId("fr-progress");
    els.time = byId("fr-time");
    els.progressBar = byId("fr-progress-bar");
    els.startOverlay = byId("fr-start-overlay");
    els.startButton = byId("fr-start");
    els.resultOverlay = byId("fr-result-overlay");
    els.finalWpm = byId("fr-final-wpm");
    els.finalAccuracy = byId("fr-final-accuracy");
    els.finalSummary = byId("fr-final-summary");
    els.newBest = byId("fr-new-best");
    els.form = byId("fr-leaderboard-form");
    els.nameInput = byId("fr-player-name");
    els.submitButton = byId("fr-submit-score");
    els.submitStatus = byId("fr-submit-status");
    els.playAgainButton = byId("fr-play-again");
    els.difficultyButtons = doc().querySelectorAll("[data-difficulty]");
  }

  function updateDifficultyButtons() {
    var i;
    for (i = 0; i < els.difficultyButtons.length; i += 1) {
      var button = els.difficultyButtons[i];
      var active = button.getAttribute("data-difficulty") === selectedDifficulty;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.disabled = running && !finished;
    }
  }

  function elapsedMs() {
    if (!started || !startTime) {
      return 0;
    }
    return Math.max(0, now() - startTime);
  }

  function currentStats() {
    return engine.calculateStats(run, elapsedMs());
  }

  function updateHud() {
    var stats = currentStats();

    text("fr-wpm", String(stats.wpm));
    text("fr-accuracy", stats.accuracy + "%");
    text("fr-progress", stats.progress + "%");
    text("fr-time", formatTime(stats.elapsedMs / 1000));
    if (run && run.passage) {
      text("fr-passage-title", run.passage.title);
    }

    if (els.progressBar) {
      els.progressBar.style.width = Math.min(100, stats.progress) + "%";
    }

    if (els.buffer) {
      var word = engine.getCurrentWord(run);
      els.buffer.textContent = !running || finished ? "Type to begin" : (word || "Race complete");
      els.buffer.className = run && engine.isWordIncorrect(run) ? "badge badge--danger" : "badge badge--secondary";
    }
  }

  function paintWord(wordIndex) {
    var word = run.words[wordIndex];
    var wordElement = wordEls[wordIndex];
    var spans = wordCharEls[wordIndex];
    var buffer = String(run.buffer || "");
    var i;
    var state;

    if (!wordElement || !spans) return;

    if (wordIndex < run.wordIndex) {
      wordElement.className = "word word--done";
      for (i = 0; i < spans.length; i += 1) {
        spans[i].className = "char char--correct";
      }
      return;
    }

    if (wordIndex > run.wordIndex) {
      wordElement.className = "word";
      for (i = 0; i < spans.length; i += 1) {
        spans[i].className = "char char--pending";
      }
      return;
    }

    wordElement.className = "word" + (engine.isWordIncorrect(run) ? " word--incorrect" : " word--current");
    for (i = 0; i < word.length; i += 1) {
      if (i < buffer.length) {
        state = buffer.charAt(i) === word.charAt(i) ? "correct" : "wrong";
      } else {
        state = "pending";
      }
      spans[i].className = "char char--" + state;
    }
  }

  function paintAll() {
    var i;
    for (i = 0; i < run.words.length; i += 1) {
      paintWord(i);
    }
    updateCaret();
  }

  function updateCaret() {
    var wordIndex = run ? run.wordIndex : 0;
    var word = run ? engine.getCurrentWord(run) : "";
    var wordElement = wordEls[wordIndex];
    var spans = wordCharEls[wordIndex];
    var anchor;
    var x;
    var y;
    var height;

    if (!els.caret || !els.typingArea) return;

    if (!wordElement || !word) {
      els.caret.style.opacity = "0";
      return;
    }

    if (run.buffer.length < word.length && spans && spans[run.buffer.length]) {
      anchor = spans[run.buffer.length];
      x = wordElement.offsetLeft + anchor.offsetLeft;
      y = wordElement.offsetTop + anchor.offsetTop;
      height = anchor.offsetHeight;
    } else {
      anchor = wordElement;
      x = wordElement.offsetLeft + wordElement.offsetWidth;
      y = wordElement.offsetTop;
      height = wordElement.offsetHeight;
    }

    els.caret.style.opacity = "1";
    els.caret.style.transform = "translate(" + x + "px," + y + "px)";
    els.caret.style.height = Math.max(1, height) + "px";
  }

  function scrollActiveIntoView() {
    var wordIndex = run ? run.wordIndex : 0;
    var wordElement = wordEls[wordIndex];
    var scroller = root.DRUTHA && root.DRUTHA.scrollIntoPlay;

    if (wordElement && scroller) {
      scroller(wordElement, { behavior: "auto" });
    }
  }

  function renderPassage() {
    var i;
    var j;
    var wordElement;
    var span;

    if (!els.typingArea || !run) return;

    clearNode(els.typingArea);
    wordEls = [];
    wordCharEls = [];

    for (i = 0; i < run.words.length; i += 1) {
      wordElement = doc().createElement("span");
      wordElement.className = "word";
      wordCharEls[i] = [];

      for (j = 0; j < run.words[i].length; j += 1) {
        span = doc().createElement("span");
        span.className = "char char--pending";
        span.textContent = run.words[i].charAt(j);
        wordElement.appendChild(span);
        wordCharEls[i].push(span);
      }

      els.typingArea.appendChild(wordElement);
      wordEls.push(wordElement);
    }

    if (els.caret) {
      els.typingArea.appendChild(els.caret);
    }

    paintAll();
  }

  function startTimer() {
    if (started) return;

    started = true;
    if (run) {
      run.started = true;
    }
    startTime = now();
    timerId = setInterval(updateTimer, 250);
    updateHud();
  }

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = 0;
    }
  }

  function updateTimer() {
    if (!running || finished) return;
    updateHud();
  }

  function focusInput() {
    if (els.input && !els.input.disabled) {
      els.input.focus();
    }
  }

  function syncInput() {
    if (els.input && run) {
      els.input.value = String(run.buffer || "");
    }
  }

  function pressKey(key) {
    var value = String(key === undefined || key === null ? "" : key);
    var result;
    var completedIndex;

    if (!running || finished || !run || value.length !== 1) return false;

    if (!started) {
      startTimer();
    }

    completedIndex = run.wordIndex;
    result = engine.applyChar(run, value);
    syncInput();

    if (result.wordCompleted) {
      paintWord(completedIndex);
      paintWord(run.wordIndex);
    } else {
      paintWord(run.wordIndex);
    }

    updateCaret();
    scrollActiveIntoView();
    updateHud();

    if (result.ok && (result.correct || result.wordCompleted)) {
      root.DRUTHA.app && root.DRUTHA.app.playClick && root.DRUTHA.app.playClick();
    }

    if (run.finished) {
      finishRun();
    }

    return !!(result && result.ok);
  }

  function pressBackspace() {
    var result;

    if (!running || finished || !run) return false;

    if (!started) {
      return false;
    }

    result = engine.applyBackspace(run);
    syncInput();
    paintAll();
    updateHud();

    if (result && result.moved) {
      scrollActiveIntoView();
    }

    return !!(result && result.moved);
  }

  function unlockPodiumChampion() {
    var unlocked = asArray(getJSON("achievements", []));
    if (includes(unlocked, "podium-champion")) return;
    unlocked.push("podium-champion");
    setJSON("achievements", unlocked);
  }

  function leaderboardService() {
    return root.DRUTHA && root.DRUTHA.leaderboardService;
  }

  function recordRun() {
    var dateUtils = root.DRUTHA && root.DRUTHA.dateUtils;
    var daily = root.DRUTHA && root.DRUTHA.dailyChallenge;
    var ach = root.DRUTHA && root.DRUTHA.achievements;
    var today = dateUtils && dateUtils.toLocalDateKey ? dateUtils.toLocalDateKey() : "";
    var challenge = daily && daily.getDailyChallenge ? daily.getDailyChallenge(today) : null;
    var progress = getJSON("daily_challenge_progress", {}) || {};
    var completedGames;
    var history;
    var bests;
    var oldBest;
    var streak;
    var unlocked;
    var context;
    var earned;
    var merged;
    var stats = lastResult && lastResult.stats ? lastResult.stats : currentStats();
    var newBest = false;

    if (progress.dateKey !== today) {
      progress = { dateKey: today, completedGames: [] };
    }

    completedGames = asArray(progress.completedGames || progress.completedChallengeIds || []);
    if (engine.isDailyChallengeComplete && engine.isDailyChallengeComplete(challenge, run)) {
      if (!includes(completedGames, challenge.id)) {
        completedGames.push(challenge.id);
      }
    }
    progress.completedGames = completedGames;
    setJSON("daily_challenge_progress", progress);

    history = asArray(getJSON("history", []));
    history.push({
      game: "flow-rally",
      difficulty: selectedDifficulty,
      passageId: run && run.passage ? run.passage.id : "",
      passageTitle: run && run.passage ? run.passage.title : "",
      timestamp: Date.now(),
      dateKey: today,
      wpm: stats.wpm,
      accuracy: stats.accuracy,
      correctChars: stats.correctChars,
      totalKeystrokes: stats.totalKeystrokes,
      finished: run ? run.finished : false
    });
    setJSON("history", history);

    bests = getJSON("personal_bests", {}) || {};
    oldBest = bests.flowRally || {};
    newBest = stats.wpm > (Number(oldBest.bestWpm) || 0) || stats.accuracy > (Number(oldBest.bestAccuracy) || 0);
    bests.flowRally = {
      bestWpm: Math.max(Number(oldBest.bestWpm) || 0, stats.wpm),
      bestAccuracy: Math.max(Number(oldBest.bestAccuracy) || 0, stats.accuracy)
    };
    setJSON("personal_bests", bests);

    streak = dateUtils && dateUtils.updateStreak ? dateUtils.updateStreak(store(), today) : getJSON("streak", {});

    unlocked = asArray(getJSON("achievements", []));
    if (ach && typeof ach.getNewAchievements === "function") {
      context = {
        history: history,
        personalBests: bests,
        streak: streak,
        dailyProgress: progress,
        dailyChallengeCompleted: includes(completedGames, challenge && challenge.id)
      };
      earned = ach.getNewAchievements(context, unlocked);
      merged = typeof ach.mergeAchievements === "function" ? ach.mergeAchievements(unlocked, earned) : unlocked.concat(earned);
      if (earned.length) {
        setJSON("achievements", merged);
      }
    }

    lastResult = {
      stats: stats,
      difficulty: selectedDifficulty,
      passage: run && run.passage ? run.passage : null,
      newBest: newBest,
      challengeCompleted: includes(completedGames, challenge && challenge.id)
    };

    return lastResult;
  }

  function finishRun() {
    var stats;

    if (finished) return;

    finished = true;
    running = false;
    stopTimer();
    setBodyTypingFocus(false);

    stats = engine.calculateStats(run, elapsedMs());
    recordRun();

    if (els.input) {
      els.input.disabled = true;
    }

    text("fr-final-wpm", stats.wpm + " WPM");
    text("fr-final-accuracy", stats.accuracy + "%");
    text("fr-final-summary", stats.wpm + " WPM · " + stats.accuracy + "% · " + (engine.getPreset(selectedDifficulty).label || selectedDifficulty));
    show(els.newBest, !!(lastResult && lastResult.newBest));

    if (els.submitStatus) {
      els.submitStatus.textContent = "";
    }
    if (els.nameInput) {
      els.nameInput.value = "";
      els.nameInput.removeAttribute("aria-invalid");
    }
    if (els.submitButton) {
      els.submitButton.disabled = false;
    }

    show(els.resultOverlay, true);
    updateDifficultyButtons();
    updateHud();
  }

  function startRun() {
    if (!engine || running) return;

    run = engine.createRun({
      difficulty: selectedDifficulty,
      seed: Date.now()
    });
    finished = false;
    started = false;
    startTime = 0;
    lastResult = null;

    renderPassage();

    show(els.startOverlay, false);
    show(els.resultOverlay, false);
    if (els.input) {
      els.input.disabled = false;
      els.input.value = "";
    }

    running = true;
    setBodyTypingFocus(true);
    updateDifficultyButtons();
    updateHud();
    focusInput();
  }

  function handleKeyDown(event) {
    if (!event) return;

    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    if (event.key === "Backspace") {
      event.preventDefault();
      pressBackspace();
      return;
    }

    if (event.key && event.key.length === 1) {
      event.preventDefault();
      pressKey(event.key);
    }
  }

  function submitScore(event) {
    var validator = root.DRUTHA && root.DRUTHA.nameValidator;
    var factory = leaderboardService();
    var config = root.DRUTHA_CONFIG || {};
    var validation;
    var service;
    var stats;
    var payload;

    event.preventDefault();
    if (!lastResult || !validator || !factory) return;

    stats = lastResult.stats;

    validation = validator.validateDisplayName(els.nameInput ? els.nameInput.value : "");
    if (!validation.valid) {
      if (els.submitStatus) els.submitStatus.textContent = validation.reason || "Enter a valid name.";
      if (els.nameInput) els.nameInput.setAttribute("aria-invalid", "true");
      return;
    }

    service = factory.createLeaderboardService({
      endpoint: config.leaderboardEndpoint || "",
      fetchImpl: typeof fetch === "function" ? fetch.bind(window) : null
    });

    if (!service.isConfigured()) {
      if (els.submitStatus) els.submitStatus.textContent = "Leaderboard endpoint is not configured yet.";
      return;
    }

    payload = {
      game: "flow-rally",
      difficulty: selectedDifficulty,
      fullName: validation.sanitized,
      primaryMetric: stats.wpm,
      secondaryMetric: stats.accuracy,
      metricsDisplay: stats.wpm + " WPM · " + stats.accuracy + "% · " + (engine.getPreset(selectedDifficulty).label || selectedDifficulty)
    };

    if (els.submitButton) els.submitButton.disabled = true;
    if (els.submitStatus) els.submitStatus.textContent = "Submitting…";

    service.submitScore(payload).then(function (result) {
      if (els.submitButton) els.submitButton.disabled = false;

      if (result.status === "accepted") {
        if (els.nameInput) els.nameInput.removeAttribute("aria-invalid");
        if (result.rank === 1) {
          if (els.submitStatus) els.submitStatus.textContent = "New #1 Record!";
        } else if (result.rank >= 1 && result.rank <= 3) {
          if (els.submitStatus) els.submitStatus.textContent = "Accepted — Top-3 Podium Rank #" + result.rank;
        } else {
          if (els.submitStatus) els.submitStatus.textContent = "Accepted — Rank #" + (result.rank === null ? "—" : result.rank);
        }
        if (result.rank >= 1 && result.rank <= 3) {
          unlockPodiumChampion();
        }
      } else {
        if (els.submitStatus) els.submitStatus.textContent = result.reason || "Submission failed.";
      }
    });
  }

  function bindEvents() {
    var i;

    for (i = 0; i < els.difficultyButtons.length; i += 1) {
      els.difficultyButtons[i].addEventListener("click", function () {
        if (running && !finished) return;
        selectedDifficulty = this.getAttribute("data-difficulty") || "standard";
        updateDifficultyButtons();
      });
    }

    els.startButton.addEventListener("click", startRun);
    if (els.playAgainButton) {
      els.playAgainButton.addEventListener("click", startRun);
    }
    els.startOverlay.addEventListener("click", function (event) {
      if (event.target === els.startOverlay) startRun();
    });
    els.typingArea.addEventListener("click", focusInput);
    if (els.input) {
      els.input.addEventListener("keydown", handleKeyDown);
    }
    if (els.form) {
      els.form.addEventListener("submit", submitScore);
    }
  }

  function mountKeyboardGate() {
    var gate = root.DRUTHA && root.DRUTHA.keyboardGate;

    if (!gate || !gate.shouldGate || !gate.shouldGate()) {
      show(els.game, true);
      return;
    }

    show(els.game, false);
    gate.mountKeyboardGate(els.gateContainer, function () {
      show(els.gateContainer, false);
      show(els.game, true);
    });
  }

  function init() {
    var documentRef = doc();

    if (!documentRef || !engine) return;

    cacheElements();
    if (!els.typingArea || !els.input) return;

    if (!els.caret) {
      els.caret = doc().createElement("span");
      els.caret.id = "fr-caret";
      els.caret.className = "caret";
      els.caret.setAttribute("aria-hidden", "true");
    }

    updateDifficultyButtons();
    updateHud();
    bindEvents();
    mountKeyboardGate();
  }

  function boot() {
    var documentRef = doc();

    if (!documentRef) return;

    if (documentRef.readyState === "loading") {
      documentRef.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  }

  root.DRUTHA = root.DRUTHA || {};
  root.DRUTHA.pages = root.DRUTHA.pages || {};
  root.DRUTHA.pages.flowRally = {
    init: init,
    startRun: startRun,
    finishRun: finishRun,
    recordRun: recordRun,
    pressKey: pressKey,
    pressBackspace: pressBackspace,
    getState: function () {
      return {
        running: running,
        finished: finished,
        started: started,
        wordIndex: run ? run.wordIndex : 0,
        buffer: run ? run.buffer : "",
        selectedDifficulty: selectedDifficulty,
        lastResult: lastResult
      };
    }
  };

  boot();
})(typeof window !== "undefined" ? window : globalThis);

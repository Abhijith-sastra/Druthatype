(function (root) {
  "use strict";

  var engine = root.DRUTHA && root.DRUTHA.precisionTestEngine;

  var els = {};
  var run = null;
  var selectedDifficulty = "standard";
  var selectedDuration = 1;
  var running = false;
  var finished = false;
  var started = false;
  var startTime = 0;
  var timerId = 0;
  var streamText = "";
  var chars = [];
  var charEls = [];
  var cursor = 0;
  var wrongMarked = false;
  var correctKeystrokes = 0;
  var totalKeystrokes = 0;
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
    var safe = Math.max(0, Math.ceil(Number(seconds) || 0));
    var minutes = Math.floor(safe / 60);
    var secs = safe % 60;
    return minutes + ":" + (secs < 10 ? "0" : "") + secs;
  }

  function cacheElements() {
    els.game = byId("pt-game");
    els.gateContainer = byId("pt-keyboard-gate");
    els.typingArea = byId("pt-typing-area");
    els.caret = byId("pt-caret");
    els.input = byId("pt-input");
    els.buffer = byId("pt-buffer");
    els.time = byId("pt-time");
    els.wpm = byId("pt-wpm");
    els.accuracy = byId("pt-accuracy");
    els.progress = byId("pt-progress");
    els.progressBar = byId("pt-progress-bar");
    els.startOverlay = byId("pt-start-overlay");
    els.startButton = byId("pt-start");
    els.resultOverlay = byId("pt-result-overlay");
    els.finalWpm = byId("pt-final-wpm");
    els.finalAccuracy = byId("pt-final-accuracy");
    els.finalSummary = byId("pt-final-summary");
    els.newBest = byId("pt-new-best");
    els.hofSection = byId("pt-hof-section");
    els.hofNote = byId("pt-hof-note");
    els.form = byId("pt-leaderboard-form");
    els.nameInput = byId("pt-player-name");
    els.submitButton = byId("pt-submit-score");
    els.submitStatus = byId("pt-submit-status");
    els.playAgainButton = byId("pt-play-again");
    els.difficultyButtons = doc().querySelectorAll("[data-difficulty]");
    els.durationButtons = doc().querySelectorAll("[data-duration]");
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

  function updateDurationButtons() {
    var i;
    for (i = 0; i < els.durationButtons.length; i += 1) {
      var button = els.durationButtons[i];
      var active = Number(button.getAttribute("data-duration")) === selectedDuration;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.disabled = running && !finished;
    }
  }

  function elapsedMs() {
    if (!started || !startTime) {
      return 0;
    }

    var duration = run ? run.durationSeconds * 1000 : 0;
    return Math.min(Math.max(0, now() - startTime), duration);
  }

  function currentStats() {
    return engine.calculateStats({
      elapsedMs: elapsedMs(),
      correctChars: cursor,
      correctKeystrokes: correctKeystrokes,
      totalKeystrokes: totalKeystrokes
    });
  }

  function updateHud() {
    var stats = currentStats();
    var duration = run ? run.durationSeconds : selectedDuration * 60;
    var remaining = started ? Math.max(0, duration - elapsedMs() / 1000) : duration;
    var progress = charEls.length ? Math.round((cursor / charEls.length) * 100) : 0;

    text("pt-time", formatTime(remaining));
    text("pt-wpm", String(stats.wpm));
    text("pt-accuracy", stats.accuracy + "%");
    text("pt-progress", progress + "%");

    if (els.progressBar) {
      els.progressBar.style.width = Math.min(100, progress) + "%";
    }

    if (els.buffer) {
      els.buffer.textContent = !running || finished ? "Type to begin" : (started ? "Keep going" : "First keystroke starts the clock");
      els.buffer.className = "badge badge--secondary";
    }
  }

  function paintIndex(index) {
    var element = charEls[index];
    var ch;
    var state;

    if (!element) return;

    ch = chars[index];
    state = index < cursor ? "correct" : (index === cursor && wrongMarked ? "wrong" : "pending");
    element.className = "char " + (ch === " " ? "char--space " : "") + "char--" + state;
  }

  function updateCaret() {
    var element = charEls[cursor];

    if (!els.caret) return;

    if (!element || !els.typingArea) {
      els.caret.style.opacity = "0";
      return;
    }

    els.caret.style.opacity = "1";
    els.caret.style.transform = "translate(" + element.offsetLeft + "px," + element.offsetTop + "px)";
    els.caret.style.height = Math.max(1, element.offsetHeight) + "px";
  }

  function scrollActiveIntoView() {
    var element = charEls[cursor];
    var scroller = root.DRUTHA && root.DRUTHA.scrollIntoPlay;

    if (element && scroller) {
      scroller(element, { behavior: "auto" });
    }
  }

  function renderStream() {
    var i;
    var span;

    if (!els.typingArea) return;

    clearNode(els.typingArea);
    chars = streamText.split("");
    charEls = [];

    for (i = 0; i < chars.length; i += 1) {
      span = doc().createElement("span");
      span.className = "char char--pending" + (chars[i] === " " ? " char--space" : "");
      span.textContent = chars[i];
      els.typingArea.appendChild(span);
      charEls.push(span);
    }

    if (els.caret) {
      els.typingArea.appendChild(els.caret);
    }

    for (i = 0; i < chars.length; i += 1) {
      paintIndex(i);
    }

    updateCaret();
  }

  function appendMoreWords() {
    var more;
    var addition;

    if (!run || !engine.appendWords) return;

    more = engine.appendWords(run, 120);
    if (!more || !more.length) return;

    addition = more.join(" ");
    if (streamText && streamText.charAt(streamText.length - 1) !== " ") {
      streamText += " ";
    }
    streamText += addition;
    renderStream();
  }

  function startTimer() {
    if (started) return;

    started = true;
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

    if (elapsedMs() >= (run ? run.durationSeconds * 1000 : selectedDuration * 60000)) {
      finishRun();
      return;
    }

    updateHud();
  }

  function focusInput() {
    if (els.input && !els.input.disabled) {
      els.input.focus();
    }
  }

  function pressKey(key) {
    var value = String(key === undefined || key === null ? "" : key);
    var expected;

    if (!running || finished || !run || !charEls.length) return false;

    if (!started && value.length === 1) {
      startTimer();
    }

    if (!started || value.length !== 1) {
      return false;
    }

    expected = chars[cursor];

    if (value === expected) {
      correctKeystrokes += 1;
      totalKeystrokes += 1;
      wrongMarked = false;
      cursor += 1;
      paintIndex(cursor - 1);
      paintIndex(cursor);
      updateCaret();
      scrollActiveIntoView();
      updateHud();
      root.DRUTHA.app && root.DRUTHA.app.playClick && root.DRUTHA.app.playClick();

      if (cursor >= chars.length && elapsedMs() < run.durationSeconds * 1000) {
        appendMoreWords();
        updateCaret();
        updateHud();
      }
      return true;
    }

    totalKeystrokes += 1;
    wrongMarked = true;
    paintIndex(cursor);
    updateHud();
    return false;
  }

  function pressBackspace() {
    if (!running || finished || !run) return false;

    if (!started) {
      return false;
    }

    totalKeystrokes += 1;

    if (wrongMarked) {
      wrongMarked = false;
      paintIndex(cursor);
      updateHud();
      return true;
    }

    if (cursor > 0) {
      cursor -= 1;
      wrongMarked = false;
      paintIndex(cursor);
      updateCaret();
      scrollActiveIntoView();
      updateHud();
      return true;
    }

    updateHud();
    return false;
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

  function dailyContext(progress, challenge) {
    var dateUtils = root.DRUTHA && root.DRUTHA.dateUtils;
    var today = dateUtils && dateUtils.toLocalDateKey ? dateUtils.toLocalDateKey() : "";

    return {
      progress: progress,
      today: today,
      challenge: challenge
    };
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
    var stats;
    var newBest = false;

    stats = lastResult && lastResult.stats ? lastResult.stats : currentStats();

    if (progress.dateKey !== today) {
      progress = { dateKey: today, completedGames: [] };
    }

    completedGames = asArray(progress.completedGames || progress.completedChallengeIds || []);
    if (engine.isDailyChallengeComplete && engine.isDailyChallengeComplete(challenge, stats, selectedDuration)) {
      if (!includes(completedGames, challenge.id)) {
        completedGames.push(challenge.id);
      }
    }
    progress.completedGames = completedGames;
    setJSON("daily_challenge_progress", progress);

    history = asArray(getJSON("history", []));
    history.push({
      game: "precision-test",
      difficulty: selectedDifficulty,
      durationMode: selectedDuration,
      timestamp: Date.now(),
      dateKey: today,
      wpm: stats.wpm,
      accuracy: stats.accuracy,
      correctChars: stats.correctChars,
      totalKeystrokes: stats.totalKeystrokes
    });
    setJSON("history", history);

    bests = getJSON("personal_bests", {}) || {};
    oldBest = bests.precisionTest || {};
    newBest = stats.wpm > (Number(oldBest.bestWpm) || 0) || stats.accuracy > (Number(oldBest.bestAccuracy) || 0);
    bests.precisionTest = {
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
      durationMode: selectedDuration,
      difficulty: selectedDifficulty,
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

    stats = engine.calculateStats({
      elapsedMs: elapsedMs(),
      correctChars: cursor,
      correctKeystrokes: correctKeystrokes,
      totalKeystrokes: totalKeystrokes
    });

    if (els.input) {
      els.input.disabled = true;
    }

    recordRun();

    text("pt-final-wpm", stats.wpm + " WPM");
    text("pt-final-accuracy", stats.accuracy + "%");
    text("pt-final-summary", stats.wpm + " WPM · " + stats.accuracy + "% · " + selectedDuration + " min · " + (engine.getPreset(selectedDifficulty).label || selectedDifficulty));
    show(els.newBest, !!(lastResult && lastResult.newBest));

    var eligible = engine.isHofEligible(stats);
    show(els.hofSection, eligible);
    if (els.hofNote) {
      els.hofNote.textContent = eligible
        ? "Accuracy gate passed — submit this result to the Hall of Fame."
        : "Hall of Fame submission unlocks at 85% accuracy.";
    }
    if (els.submitStatus) {
      els.submitStatus.textContent = "";
    }
    if (els.nameInput) {
      els.nameInput.value = "";
      els.nameInput.removeAttribute("aria-invalid");
    }
    if (els.submitButton) {
      els.submitButton.disabled = !eligible;
    }

    show(els.resultOverlay, true);
    updateHud();
    updateDifficultyButtons();
    updateDurationButtons();
  }

  function startRun() {
    if (!engine || running) return;

    run = engine.createRun({
      difficulty: selectedDifficulty,
      durationMode: selectedDuration,
      seed: Date.now()
    });
    streamText = asArray(run.words).join(" ");
    cursor = 0;
    wrongMarked = false;
    correctKeystrokes = 0;
    totalKeystrokes = 0;
    started = false;
    startTime = 0;
    finished = false;
    running = true;
    lastResult = null;

    clearNode(els.typingArea);
    renderStream();

    show(els.startOverlay, false);
    show(els.resultOverlay, false);
    show(els.hofSection, false);
    if (els.input) {
      els.input.disabled = false;
      els.input.value = "";
    }

    setBodyTypingFocus(true);
    updateDifficultyButtons();
    updateDurationButtons();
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
    if (!engine.isHofEligible(stats)) {
      if (els.submitStatus) els.submitStatus.textContent = "Accuracy must be at least 85% to submit.";
      return;
    }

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
      game: "precision-test",
      difficulty: selectedDifficulty,
      durationMode: selectedDuration,
      fullName: validation.sanitized,
      primaryMetric: stats.wpm,
      secondaryMetric: stats.accuracy,
      metricsDisplay: stats.wpm + " WPM · " + stats.accuracy + "% · " + selectedDuration + " min · " + (engine.getPreset(selectedDifficulty).label || selectedDifficulty)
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

    for (i = 0; i < els.durationButtons.length; i += 1) {
      els.durationButtons[i].addEventListener("click", function () {
        if (running && !finished) return;
        selectedDuration = engine.normalizeDurationMode(this.getAttribute("data-duration"));
        updateDurationButtons();
        updateHud();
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
      els.caret.id = "pt-caret";
      els.caret.className = "caret";
      els.caret.setAttribute("aria-hidden", "true");
    }

    updateDifficultyButtons();
    updateDurationButtons();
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
  root.DRUTHA.pages.precisionTest = {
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
        cursor: cursor,
        selectedDifficulty: selectedDifficulty,
        selectedDuration: selectedDuration,
        lastResult: lastResult
      };
    }
  };

  boot();
})(typeof window !== "undefined" ? window : globalThis);

(function (root) {
  "use strict";

  var engine = root.DRUTHA && root.DRUTHA.sparshaMasteryEngine;

  var els = {};
  var selectedDifficulty = "standard";
  var selectedLevel = 1;
  var mastery = {};
  var level = null;
  var chars = [];
  var charEls = [];
  var keyEls = {};
  var cursor = 0;
  var wrongMarked = false;
  var correctKeystrokes = 0;
  var totalKeystrokes = 0;
  var running = false;
  var finished = false;
  var started = false;
  var startTime = 0;
  var timerId = 0;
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

  function loadMastery() {
    var bests = getJSON("personal_bests", {}) || {};
    mastery = bests.sparshaMastery || {};
  }

  function cacheElements() {
    els.game = byId("sm-game");
    els.gateContainer = byId("sm-keyboard-gate");
    els.levels = byId("sm-levels");
    els.keyboard = byId("sm-keyboard");
    els.drill = byId("sm-drill");
    els.input = byId("sm-input");
    els.buffer = byId("sm-buffer");
    els.levelLabel = byId("sm-level-label");
    els.accuracy = byId("sm-accuracy");
    els.wpm = byId("sm-wpm");
    els.time = byId("sm-time");
    els.progress = byId("sm-progress");
    els.progressBar = byId("sm-progress-bar");
    els.startOverlay = byId("sm-start-overlay");
    els.startButton = byId("sm-start");
    els.resultOverlay = byId("sm-result-overlay");
    els.finalLevel = byId("sm-final-level");
    els.finalAccuracy = byId("sm-final-accuracy");
    els.finalWpm = byId("sm-final-wpm");
    els.finalThreshold = byId("sm-final-threshold");
    els.passBadge = byId("sm-pass-badge");
    els.hofSection = byId("sm-hof-section");
    els.hofNote = byId("sm-hof-note");
    els.form = byId("sm-leaderboard-form");
    els.nameInput = byId("sm-player-name");
    els.submitButton = byId("sm-submit-score");
    els.submitStatus = byId("sm-submit-status");
    els.playAgainButton = byId("sm-play-again");
    els.difficultyButtons = doc().querySelectorAll("[data-difficulty]");
  }

  function keyElement(id) {
    return keyEls[id] || (doc() && doc().querySelector('[data-key-id="' + id + '"]'));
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
    return engine.calculateStats({
      elapsedMs: elapsedMs(),
      correctChars: cursor,
      correctKeystrokes: correctKeystrokes,
      totalKeystrokes: totalKeystrokes
    });
  }

  function updateHud() {
    var stats = currentStats();
    var progress = chars.length ? Math.round((cursor / chars.length) * 100) : 0;

    text("sm-level-label", level ? ("Level " + level.id + " — " + level.title) : "Select a level");
    text("sm-accuracy", stats.accuracy + "%");
    text("sm-wpm", String(stats.wpm));
    text("sm-time", formatTime(elapsedMs() / 1000));
    text("sm-progress", progress + "%");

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

  function renderDrill() {
    var i;
    var span;

    if (!els.drill) return;

    clearNode(els.drill);
    chars = level && level.text ? level.text.split("") : [];
    charEls = [];

    for (i = 0; i < chars.length; i += 1) {
      span = doc().createElement("span");
      span.className = "char char--pending" + (chars[i] === " " ? " char--space" : "");
      span.textContent = chars[i];
      els.drill.appendChild(span);
      charEls.push(span);
    }

    for (i = 0; i < chars.length; i += 1) {
      paintIndex(i);
    }

    updateCaret();
    highlightExpected();
  }

  function updateCaret() {
    var element = charEls[cursor];
    var caret;

    if (!els.drill) return;

    caret = els.drill.querySelector(".caret");
    if (!caret) {
      caret = doc().createElement("span");
      caret.className = "caret";
      caret.setAttribute("aria-hidden", "true");
      els.drill.appendChild(caret);
    }

    if (!element) {
      caret.style.opacity = "0";
      return;
    }

    caret.style.opacity = "1";
    caret.style.transform = "translate(" + element.offsetLeft + "px," + element.offsetTop + "px)";
    caret.style.height = Math.max(1, element.offsetHeight) + "px";
  }

  function clearKeyHighlights() {
    var id;
    for (id in keyEls) {
      if (Object.prototype.hasOwnProperty.call(keyEls, id)) {
        keyEls[id].classList.remove("key--active", "key--correct", "key--wrong");
      }
    }
  }

  function shiftKeyFor(keyId) {
    var element = keyElement(keyId);
    var rowIndex;
    var colIndex;
    var row;
    var half;

    if (!element) return "key-shift-right";

    rowIndex = Number(element.getAttribute("data-row"));
    colIndex = Number(element.getAttribute("data-col"));
    row = engine.KEY_ROWS[rowIndex] || [];
    half = row.length / 2;

    return colIndex < half ? "key-shift-left" : "key-shift-right";
  }

  function highlightExpected() {
    var expected = engine.expectedChar(level && level.text, cursor);
    var info = expected ? engine.getKeyInfo(expected) : null;
    var target;
    var shiftId;

    clearKeyHighlights();

    if (!info) return;

    target = keyElement(info.id);
    if (target) {
      target.classList.add("key--active");
    }

    if (info.shift) {
      shiftId = shiftKeyFor(info.id);
      target = keyElement(shiftId);
      if (target) {
        target.classList.add("key--active");
      }
    }
  }

  function flashKey(info, state) {
    var ids = [];
    var i;
    var element;

    if (!info) return;

    ids.push(info.id);
    if (info.shift) {
      ids.push(shiftKeyFor(info.id));
    }

    for (i = 0; i < ids.length; i += 1) {
      element = keyElement(ids[i]);
      if (!element) continue;
      element.classList.add("key--" + state);
      (function (el) {
        setTimeout(function () {
          el.classList.remove("key--correct", "key--wrong");
        }, 160);
      })(element);
    }
  }

  function scrollActiveIntoView() {
    var element = charEls[cursor];
    var scroller = root.DRUTHA && root.DRUTHA.scrollIntoPlay;

    if (element && scroller) {
      scroller(element, { behavior: "auto" });
    }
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
    updateHud();
  }

  function focusInput() {
    if (els.input && !els.input.disabled) {
      els.input.focus();
    }
  }

  function finishDrill() {
    var stats;
    var result;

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
    result = engine.evaluateDrill({
      level: selectedLevel,
      difficulty: selectedDifficulty,
      stats: stats
    });

    if (els.input) {
      els.input.disabled = true;
    }

    recordResult(result, stats);
    renderResult(result, stats);
    renderLevelButtons();
    highlightExpected();
  }

  function recordResult(result, stats) {
    var dateUtils = root.DRUTHA && root.DRUTHA.dateUtils;
    var daily = root.DRUTHA && root.DRUTHA.dailyChallenge;
    var ach = root.DRUTHA && root.DRUTHA.achievements;
    var today = dateUtils && dateUtils.toLocalDateKey ? dateUtils.toLocalDateKey() : "";
    var challenge = daily && daily.getDailyChallenge ? daily.getDailyChallenge(today) : null;
    var progress = getJSON("daily_challenge_progress", {}) || {};
    var completedGames;
    var history;
    var bests;
    var oldMastery;
    var streak;
    var unlocked;
    var context;
    var earned;
    var merged;

    lastResult = {
      result: result,
      stats: stats,
      passed: result.passed
    };

    if (result.passed) {
      bests = getJSON("personal_bests", {}) || {};
      oldMastery = bests.sparshaMastery || {};
      bests.sparshaMastery = oldMastery;
      bests.sparshaMastery[engine.levelKey(result.level)] = true;
      bests.sparshaMastery.bestAccuracy = Math.max(Number(oldMastery.bestAccuracy) || 0, stats.accuracy);
      setJSON("personal_bests", bests);
      mastery = bests.sparshaMastery;
    }

    if (progress.dateKey !== today) {
      progress = { dateKey: today, completedGames: [] };
    }

    completedGames = asArray(progress.completedGames || progress.completedChallengeIds || []);
    if (engine.isDailyChallengeComplete && engine.isDailyChallengeComplete(challenge, { result: result, stats: stats, passed: result.passed })) {
      if (!includes(completedGames, challenge.id)) {
        completedGames.push(challenge.id);
      }
    }
    progress.completedGames = completedGames;
    setJSON("daily_challenge_progress", progress);

    history = asArray(getJSON("history", []));
    history.push({
      game: "sparsha-mastery",
      difficulty: selectedDifficulty,
      level: result.level,
      timestamp: Date.now(),
      dateKey: today,
      wpm: stats.wpm,
      accuracy: stats.accuracy,
      passed: result.passed
    });
    setJSON("history", history);

    streak = dateUtils && dateUtils.updateStreak ? dateUtils.updateStreak(store(), today) : getJSON("streak", {});

    unlocked = asArray(getJSON("achievements", []));
    if (ach && typeof ach.getNewAchievements === "function") {
      context = {
        history: history,
        personalBests: getJSON("personal_bests", {}) || {},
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
  }

  function renderResult(result, stats) {
    var canSubmit = result.passed && result.level === 4 && stats.accuracy >= 85;

    text("sm-final-level", "Level " + result.level + " — " + result.title);
    text("sm-final-accuracy", stats.accuracy + "%");
    text("sm-final-wpm", stats.wpm + " WPM");
    text("sm-final-threshold", "Needed " + result.threshold + "% on " + (engine.getPreset(result.difficulty).label || result.difficulty));
    show(els.passBadge, result.passed);
    if (els.passBadge) {
      els.passBadge.textContent = result.passed ? "Level passed" : "Level not passed";
      els.passBadge.className = result.passed ? "badge badge--success" : "badge badge--danger";
    }

    show(els.hofSection, canSubmit);
    if (els.hofNote) {
      els.hofNote.textContent = canSubmit
        ? "Level 4 passed — submit this mastery result to the Hall of Fame."
        : (result.passed ? "Pass Level 4 to unlock Hall of Fame submission." : "Improve accuracy to pass this level.");
    }
    if (els.submitStatus) {
      els.submitStatus.textContent = "";
    }
    if (els.nameInput) {
      els.nameInput.value = "";
      els.nameInput.removeAttribute("aria-invalid");
    }
    if (els.submitButton) {
      els.submitButton.disabled = !canSubmit;
    }

    show(els.resultOverlay, true);
    updateHud();
  }

  function selectLevel(nextLevel) {
    var target = Number(nextLevel);

    if (running && !finished) return;
    if (!engine.isLevelUnlocked(mastery, target)) return;

    selectedLevel = target;
    level = engine.getLevel(selectedLevel);
    text("sm-start-level", String(selectedLevel));
    loadDrillState();
    renderLevelButtons();
    renderDrill();
    updateHud();
    updateDifficultyButtons();
  }

  function loadDrillState() {
    cursor = 0;
    wrongMarked = false;
    correctKeystrokes = 0;
    totalKeystrokes = 0;
    started = false;
    startTime = 0;
    finished = false;
    running = false;
    lastResult = null;
    stopTimer();
  }

  function startRun() {
    if (!engine || running || !level) return;

    loadDrillState();
    running = true;
    renderDrill();

    show(els.startOverlay, false);
    show(els.resultOverlay, false);
    show(els.hofSection, false);
    if (els.input) {
      els.input.disabled = false;
      els.input.value = "";
    }

    setBodyTypingFocus(true);
    updateDifficultyButtons();
    updateHud();
    focusInput();
  }

  function pressKey(key) {
    var value = String(key === undefined || key === null ? "" : key);
    var expected;
    var actualInfo;
    var expectedInfo;

    if (!running || finished || !level || !charEls.length) return false;

    if (!started && value.length === 1) {
      startTimer();
    }

    if (!started || value.length !== 1) {
      return false;
    }

    expected = chars[cursor];
    actualInfo = engine.getKeyInfo(value);
    expectedInfo = engine.getKeyInfo(expected);

    if (value === expected) {
      correctKeystrokes += 1;
      totalKeystrokes += 1;
      wrongMarked = false;
      cursor += 1;
      paintIndex(cursor - 1);
      paintIndex(cursor);
      updateCaret();
      highlightExpected();
      scrollActiveIntoView();
      updateHud();
      flashKey(actualInfo, "correct");
      root.DRUTHA.app && root.DRUTHA.app.playClick && root.DRUTHA.app.playClick();

      if (cursor >= chars.length) {
        finishDrill();
      }
      return true;
    }

    totalKeystrokes += 1;
    wrongMarked = true;
    paintIndex(cursor);
    highlightExpected();
    updateHud();
    flashKey(actualInfo, "wrong");
    flashKey(expectedInfo, "wrong");
    return false;
  }

  function pressBackspace() {
    if (!running || finished || !level) return false;

    if (!started) {
      return false;
    }

    totalKeystrokes += 1;

    if (wrongMarked) {
      wrongMarked = false;
      paintIndex(cursor);
      highlightExpected();
      updateHud();
      return true;
    }

    if (cursor > 0) {
      cursor -= 1;
      wrongMarked = false;
      paintIndex(cursor);
      updateCaret();
      highlightExpected();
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

  function submitScore(event) {
    var validator = root.DRUTHA && root.DRUTHA.nameValidator;
    var factory = leaderboardService();
    var config = root.DRUTHA_CONFIG || {};
    var validation;
    var service;
    var result;
    var stats;
    var payload;

    event.preventDefault();
    if (!lastResult || !lastResult.passed || !validator || !factory) return;

    result = lastResult.result;
    stats = lastResult.stats;

    if (!(result.passed && result.level === 4 && stats.accuracy >= 85)) {
      if (els.submitStatus) els.submitStatus.textContent = "Pass Level 4 with at least 85% accuracy to submit.";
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
      game: "sparsha-mastery",
      difficulty: selectedDifficulty,
      level: 4,
      fullName: validation.sanitized,
      primaryMetric: stats.accuracy,
      secondaryMetric: stats.wpm,
      metricsDisplay: stats.accuracy + "% · " + stats.wpm + " WPM · Lvl 4 · " + (engine.getPreset(result.difficulty).label || result.difficulty)
    };

    if (els.submitButton) els.submitButton.disabled = true;
    if (els.submitStatus) els.submitStatus.textContent = "Submitting…";

    service.submitScore(payload).then(function (submitResult) {
      if (els.submitButton) els.submitButton.disabled = false;

      if (submitResult.status === "accepted") {
        if (els.nameInput) els.nameInput.removeAttribute("aria-invalid");
        if (submitResult.rank === 1) {
          if (els.submitStatus) els.submitStatus.textContent = "New #1 Record!";
        } else if (submitResult.rank >= 1 && submitResult.rank <= 3) {
          if (els.submitStatus) els.submitStatus.textContent = "Accepted — Top-3 Podium Rank #" + submitResult.rank;
        } else {
          if (els.submitStatus) els.submitStatus.textContent = "Accepted — Rank #" + (submitResult.rank === null ? "—" : submitResult.rank);
        }
        if (submitResult.rank >= 1 && submitResult.rank <= 3) {
          unlockPodiumChampion();
        }
      } else {
        if (els.submitStatus) els.submitStatus.textContent = submitResult.reason || "Submission failed.";
      }
    });
  }

  function renderKeyboardMap() {
    var map = doc().createElement("div");
    var rowIndex;
    var colIndex;
    var rowEl;
    var keyEl;
    var item;
    var classes;

    if (!els.keyboard || !engine.KEY_ROWS) return;

    keyEls = {};
    map.className = "keyboard-map";
    map.setAttribute("aria-label", "Sparsha Mastery keyboard map");

    for (rowIndex = 0; rowIndex < engine.KEY_ROWS.length; rowIndex += 1) {
      rowEl = doc().createElement("div");
      rowEl.className = "keyboard-row";

      for (colIndex = 0; colIndex < engine.KEY_ROWS[rowIndex].length; colIndex += 1) {
        item = engine.KEY_ROWS[rowIndex][colIndex];
        keyEl = doc().createElement("span");
        classes = "key";

        if (item.wide) classes += " key--wide";
        if (item.space) classes += " key--space";
        if (item.bump) classes += " key--bump";
        if (item.muted) classes += " key--muted";
        if (item.finger === "pinky") classes += " key--pinky";
        if (item.finger === "ring") classes += " key--ring";
        if (item.finger === "middle") classes += " key--middle";
        if (item.finger === "index-l") classes += " key--index-l";
        if (item.finger === "index-r") classes += " key--index-r";
        if (item.finger === "thumb") classes += " key--thumb";

        keyEl.className = classes;
        keyEl.setAttribute("data-key-id", item.id);
        keyEl.setAttribute("data-row", String(rowIndex));
        keyEl.setAttribute("data-col", String(colIndex));
        keyEl.setAttribute("aria-label", item.label + " key, " + item.finger + " finger");
        keyEl.textContent = item.space ? "Space" : item.label;

        keyEls[item.id] = keyEl;
        rowEl.appendChild(keyEl);
      }

      map.appendChild(rowEl);
    }

    clearNode(els.keyboard);
    els.keyboard.appendChild(map);
  }

  function renderLevelButtons() {
    var i;
    var button;
    var icon;
    var meta;
    var title;
    var summary;
    var unlocked;

    if (!els.levels) return;

    clearNode(els.levels);

    for (i = 0; i < engine.LEVELS.length; i += 1) {
      var item = engine.LEVELS[i];
      unlocked = engine.isLevelUnlocked(mastery, item.id);

      button = doc().createElement("button");
      button.type = "button";
      button.className = "level-button" + (item.id === selectedLevel ? " is-active" : "");
      button.setAttribute("data-level", String(item.id));
      button.disabled = !unlocked || (running && !finished);
      button.setAttribute("aria-disabled", unlocked ? "false" : "true");

      meta = doc().createElement("span");
      meta.className = "level-button__meta";

      title = doc().createElement("span");
      title.className = "level-button__title";
      title.textContent = "Level " + item.id + " — " + item.title;

      summary = doc().createElement("span");
      summary.className = "level-button__text";
      summary.textContent = unlocked
        ? item.summary + (mastery[engine.levelKey(item.id)] ? " · Passed" : "")
        : "Pass Level " + (item.id - 1) + " to unlock";

      meta.appendChild(title);
      meta.appendChild(summary);

      icon = doc().createElement("svg");
      icon.setAttribute("aria-hidden", "true");
      var use = doc().createElement("use");
      use.setAttribute("href", unlocked ? "../../assets/icons/sprite.svg#icon-check" : "../../assets/icons/sprite.svg#icon-lock");
      icon.appendChild(use);

      button.appendChild(meta);
      button.appendChild(icon);
      button.addEventListener("click", function () {
        selectLevel(Number(this.getAttribute("data-level")));
      });

      els.levels.appendChild(button);
    }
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

  function bindEvents() {
    var i;

    for (i = 0; i < els.difficultyButtons.length; i += 1) {
      els.difficultyButtons[i].addEventListener("click", function () {
        if (running && !finished) return;
        selectedDifficulty = this.getAttribute("data-difficulty") || "standard";
        updateDifficultyButtons();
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
    els.drill.addEventListener("click", focusInput);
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
    if (!els.drill || !els.input || !els.keyboard || !els.levels) return;

    loadMastery();
    selectedLevel = engine.isLevelUnlocked(mastery, 1) ? 1 : 1;
    level = engine.getLevel(selectedLevel);
    text("sm-start-level", String(selectedLevel));

    renderKeyboardMap();
    renderLevelButtons();
    renderDrill();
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
  root.DRUTHA.pages.sparshaMastery = {
    init: init,
    startRun: startRun,
    finishDrill: finishDrill,
    selectLevel: selectLevel,
    pressKey: pressKey,
    pressBackspace: pressBackspace,
    renderKeyboardMap: renderKeyboardMap,
    getState: function () {
      return {
        running: running,
        finished: finished,
        started: started,
        cursor: cursor,
        selectedLevel: selectedLevel,
        selectedDifficulty: selectedDifficulty,
        mastery: mastery,
        lastResult: lastResult
      };
    }
  };

  boot();
})(typeof window !== "undefined" ? window : globalThis);

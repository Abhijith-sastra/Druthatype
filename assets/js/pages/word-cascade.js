(function (root) {
  "use strict";

  var engine = root.DRUTHA && root.DRUTHA.wordCascadeEngine;
  var WORD_HEIGHT = 36;

  var els = {};
  var state = null;
  var selectedDifficulty = "standard";
  var running = false;
  var paused = false;
  var gameOver = false;
  var rafId = 0;
  var lastTime = 0;
  var wordElements = {};
  var partialIds = [];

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

  function cacheElements() {
    els.arena = byId("wc-arena");
    els.game = byId("wc-game");
    els.gateContainer = byId("wc-keyboard-gate");
    els.lanes = byId("wc-lanes");
    els.laneElements = els.lanes ? Array.prototype.slice.call(els.lanes.children) : [];
    els.input = byId("wc-input");
    els.buffer = byId("wc-buffer");
    els.score = byId("wc-score");
    els.level = byId("wc-level");
    els.lives = byId("wc-lives");
    els.words = byId("wc-words");
    els.pauseButton = byId("wc-pause");
    els.startOverlay = byId("wc-start-overlay");
    els.pauseOverlay = byId("wc-pause-overlay");
    els.gameoverOverlay = byId("wc-gameover-overlay");
    els.startButton = byId("wc-start");
    els.resumeButton = byId("wc-resume");
    els.playAgainButton = byId("wc-play-again");
    els.finalScore = byId("wc-final-score");
    els.finalSummary = byId("wc-final-summary");
    els.newBest = byId("wc-new-best");
    els.form = byId("wc-leaderboard-form");
    els.nameInput = byId("wc-player-name");
    els.submitButton = byId("wc-submit-score");
    els.submitStatus = byId("wc-submit-status");
    els.difficultyButtons = doc().querySelectorAll("[data-difficulty]");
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

  function now() {
    return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
  }

  function updateHud() {
    if (!state) {
      text("wc-score", "0");
      text("wc-level", "1");
      text("wc-lives", "3");
      text("wc-words", "0");
      return;
    }

    text("wc-score", String(state.score));
    text("wc-level", String(state.level));
    text("wc-lives", String(state.lives));
    text("wc-words", String(state.wordsDestroyed));
  }

  function text(id, value) {
    var element = byId(id);
    if (element) {
      element.textContent = value;
    }
  }

  function updatePauseButton() {
    if (!els.pauseButton) return;
    els.pauseButton.disabled = !running || gameOver;
    els.pauseButton.textContent = paused ? "Resume" : "Pause";
  }

  function updateDifficultyButtons() {
    var i;
    for (i = 0; i < els.difficultyButtons.length; i += 1) {
      var button = els.difficultyButtons[i];
      var active = button.getAttribute("data-difficulty") === selectedDifficulty;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.disabled = running && !gameOver;
    }
  }

  function updateBufferDisplay(buffer, invalid) {
    if (!els.buffer) return;

    if (!running || gameOver || !buffer) {
      els.buffer.textContent = "Type next word";
      els.buffer.className = "badge badge--secondary";
      return;
    }

    els.buffer.textContent = buffer;
    els.buffer.className = invalid ? "badge badge--danger" : "badge badge--secondary";
  }

  function clearWordElements() {
    var id;
    for (id in wordElements) {
      if (Object.prototype.hasOwnProperty.call(wordElements, id)) {
        if (wordElements[id] && wordElements[id].parentNode) {
          wordElements[id].parentNode.removeChild(wordElements[id]);
        }
      }
    }
    wordElements = {};
    partialIds = [];
  }

  function clearArena() {
    clearWordElements();
    if (els.lanes) {
      var i;
      for (i = 0; i < els.laneElements.length; i += 1) {
        while (els.laneElements[i].firstChild) {
          els.laneElements[i].removeChild(els.laneElements[i].firstChild);
        }
      }
    }
  }

  function spawnScorePop(falling, gained) {
    var laneElement = els.laneElements[falling.lane];
    var pop;

    if (!laneElement || !els.arena) return;

    pop = doc().createElement("span");
    pop.className = "score-pop";
    pop.textContent = "+" + gained;
    pop.style.left = (laneElement.offsetLeft + laneElement.offsetWidth / 2 - 12) + "px";
    pop.style.top = Math.max(8, falling.y) + "px";
    els.arena.appendChild(pop);
    setTimeout(function () {
      if (pop.parentNode) {
        pop.parentNode.removeChild(pop);
      }
    }, 700);
  }

  function findStateWord(id) {
    var i;
    for (i = 0; i < state.words.length; i += 1) {
      if (state.words[i].id === id) {
        return state.words[i];
      }
    }
    return null;
  }

  function removeWordElement(id) {
    var element = wordElements[id];
    if (element && element.parentNode) {
      element.parentNode.removeChild(element);
    }
    delete wordElements[id];
  }

  function updatePartialHighlights(ids) {
    var id;
    var active = {};
    var i;

    partialIds = asArray(ids);
    for (i = 0; i < partialIds.length; i += 1) {
      active[partialIds[i]] = true;
    }

    for (id in wordElements) {
      if (Object.prototype.hasOwnProperty.call(wordElements, id)) {
        wordElements[id].classList.toggle("falling-word--partial", !!active[id]);
      }
    }
  }

  function spawnWord() {
    var falling = engine.spawnWord(state);
    var laneElement = els.laneElements[falling.lane];
    var element;

    if (!laneElement) return;

    element = doc().createElement("div");
    element.className = "falling-word";
    element.textContent = falling.word;
    element.dataset.wordId = String(falling.id);
    element.style.top = falling.y + "px";
    laneElement.appendChild(element);
    wordElements[falling.id] = element;
  }

  function handleHit(match) {
    var falling = findStateWord(match.hitId);
    var result = engine.hitWord(state, match.hitId);

    if (!result) return;

    removeWordElement(result.id);
    if (falling) {
      spawnScorePop(falling, result.scoreGained);
    }

    if (els.input) {
      els.input.value = "";
    }

    updatePartialHighlights([]);
    updateBufferDisplay("");
    updateHud();
    root.DRUTHA.app && root.DRUTHA.app.playClick && root.DRUTHA.app.playClick();
  }

  function handleInput() {
    var buffer = els.input ? els.input.value : "";
    var match;

    if (buffer !== buffer.toLowerCase()) {
      buffer = buffer.toLowerCase();
      els.input.value = buffer;
    }

    if (!running || gameOver || !state) {
      updateBufferDisplay(buffer, false);
      return;
    }

    match = engine.matchWordBuffer(buffer, state.words);

    if (match.status === "hit") {
      handleHit(match);
      return;
    }

    updatePartialHighlights(match.matchingIds);
    updateBufferDisplay(buffer, match.status === "invalid");
  }

  function missWord(word) {
    var result = engine.missWord(state, word.id);
    removeWordElement(word.id);
    updateHud();
    root.DRUTHA.app && root.DRUTHA.app.playClick && root.DRUTHA.app.playClick();

    if (result && result.gameOver) {
      finishRun();
    }
  }

  function tick(timestamp) {
    var delta;
    var arenaHeight;
    var i;

    rafId = 0;
    if (!running || paused || gameOver || !state) {
      return;
    }

    delta = Math.min(100, Math.max(0, timestamp - lastTime));
    lastTime = timestamp;
    arenaHeight = els.arena ? els.arena.clientHeight : 544;

    state.spawnIn -= delta;
    while (state.spawnIn <= 0) {
      var remainder = state.spawnIn;
      spawnWord();
      state.spawnIn += remainder;
      if (state.words.length > 80) {
        break;
      }
    }

    for (i = state.words.length - 1; i >= 0; i -= 1) {
      var word = state.words[i];
      var element = wordElements[word.id];

      word.y += delta * (arenaHeight / word.fallMs);
      if (element) {
        element.style.top = word.y + "px";
      }

      if (word.y >= arenaHeight - WORD_HEIGHT) {
        missWord(word);
        if (gameOver) {
          break;
        }
      }
    }

    if (running && !paused && !gameOver) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function includesDaily(list, challenge) {
    return challenge && (includes(list, challenge.id) || includes(list, challenge.game));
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
    var oldCascade;
    var streak;
    var unlocked;
    var context;
    var earned;
    var merged;
    var newBestScore = false;

    if (progress.dateKey !== today) {
      progress = { dateKey: today, completedGames: [] };
    }

    completedGames = asArray(progress.completedGames || progress.completedChallengeIds || []);
    if (challenge && challenge.game === "word-cascade" && state.score >= Number(challenge.criteria && challenge.criteria.minScore || 0)) {
      if (!includes(completedGames, challenge.id)) {
        completedGames.push(challenge.id);
      }
      progress.completedGames = completedGames;
    }
    setJSON("daily_challenge_progress", progress);

    history = asArray(getJSON("history", []));
    history.push({
      game: "word-cascade",
      difficulty: selectedDifficulty,
      timestamp: Date.now(),
      dateKey: today,
      score: state.score,
      level: state.level,
      wordsDestroyed: state.wordsDestroyed
    });
    setJSON("history", history);

    bests = getJSON("personal_bests", {}) || {};
    oldCascade = bests.wordCascade || {};
    newBestScore = state.score > (Number(oldCascade.bestScore) || 0);
    bests.wordCascade = {
      bestScore: Math.max(Number(oldCascade.bestScore) || 0, state.score),
      bestLevel: Math.max(Number(oldCascade.bestLevel) || 0, state.level)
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
        dailyChallengeCompleted: includesDaily(completedGames, challenge)
      };
      earned = ach.getNewAchievements(context, unlocked);
      merged = typeof ach.mergeAchievements === "function" ? ach.mergeAchievements(unlocked, earned) : unlocked.concat(earned);
      if (earned.length) {
        setJSON("achievements", merged);
      }
    }

    return {
      newBestScore: newBestScore,
      challengeCompleted: includesDaily(completedGames, challenge)
    };
  }

  function finishRun() {
    var result;

    running = false;
    paused = false;
    gameOver = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }

    setBodyTypingFocus(false);
    show(els.pauseOverlay, false);
    show(els.gameoverOverlay, true);
    if (els.input) {
      els.input.disabled = true;
    }
    updatePauseButton();
    updateDifficultyButtons();

    result = recordRun();

    text("wc-final-score", state.score + " pts");
    text("wc-final-summary", "Level " + state.level + " · " + state.wordsDestroyed + " words · " + selectedDifficulty);
    show(els.newBest, result.newBestScore);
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
  }

  function startRun() {
    if (!engine || running) return;

    state = engine.createRun({ difficulty: selectedDifficulty });
    gameOver = false;
    paused = false;
    running = true;

    clearArena();
    updateHud();
    updateBufferDisplay("");
    updatePartialHighlights([]);

    show(els.startOverlay, false);
    show(els.pauseOverlay, false);
    show(els.gameoverOverlay, false);
    if (els.input) {
      els.input.disabled = false;
      els.input.value = "";
    }

    setBodyTypingFocus(true);
    updatePauseButton();
    updateDifficultyButtons();
    focusInput();
    lastTime = now();
    rafId = requestAnimationFrame(tick);
  }

  function focusInput() {
    if (els.input && !els.input.disabled) {
      els.input.focus();
    }
  }

  function togglePause() {
    if (!running || gameOver) return;

    if (paused) {
      paused = false;
      show(els.pauseOverlay, false);
      setBodyTypingFocus(true);
      lastTime = now();
      rafId = requestAnimationFrame(tick);
    } else {
      paused = true;
      show(els.pauseOverlay, true);
      setBodyTypingFocus(false);
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    updatePauseButton();
  }

  function clearBuffer() {
    if (els.input) {
      els.input.value = "";
    }
    updatePartialHighlights([]);
    updateBufferDisplay("");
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
    var preset;
    var payload;

    event.preventDefault();
    if (!state || !validator || !factory) return;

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

    preset = engine.getPreset(selectedDifficulty);
    payload = {
      game: "word-cascade",
      difficulty: selectedDifficulty,
      fullName: validation.sanitized,
      primaryMetric: state.score,
      secondaryMetric: state.level,
      metricsDisplay: state.score + " pts · Lvl " + state.level + " · " + preset.label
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
        if (running && !gameOver) return;
        selectedDifficulty = this.getAttribute("data-difficulty") || "standard";
        updateDifficultyButtons();
      });
    }

    els.startButton.addEventListener("click", startRun);
    els.startOverlay.addEventListener("click", function (event) {
      if (event.target === els.startOverlay) startRun();
    });
    els.resumeButton.addEventListener("click", function () {
      if (paused) togglePause();
    });
    els.pauseOverlay.addEventListener("click", function (event) {
      if (event.target === els.pauseOverlay && paused) togglePause();
    });
    els.playAgainButton.addEventListener("click", startRun);
    els.pauseButton.addEventListener("click", togglePause);
    els.form.addEventListener("submit", submitScore);
    els.input.addEventListener("input", handleInput);

    els.arena.addEventListener("click", function () {
      if (running && !paused && !gameOver) focusInput();
    });

    doc().addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        if (running && !gameOver) {
          if (els.input && els.input.value) {
            clearBuffer();
          } else {
            togglePause();
          }
        }
      }
    });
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
    if (!els.arena || !els.input || !els.lanes) return;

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
  root.DRUTHA.pages.wordCascade = {
    init: init,
    startRun: startRun,
    handleInput: handleInput,
    recordRun: recordRun
  };

  boot();
})(typeof window !== "undefined" ? window : globalThis);

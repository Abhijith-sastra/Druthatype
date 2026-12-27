(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }

  root.DRUTHA = root.DRUTHA || {};
  root.DRUTHA.precisionTestEngine = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var DIFFICULTY_PRESETS = {
    easy: {
      id: "easy",
      label: "Easy",
      pool: "easy"
    },
    standard: {
      id: "standard",
      label: "Standard",
      pool: "standard"
    },
    hard: {
      id: "hard",
      label: "Hard",
      pool: "hard"
    }
  };

  var DURATION_MODES = [1, 3, 5];
  var WORDS_PER_MINUTE_CAPACITY = 90;

  var EASY_WORDS = [
    "cat", "dog", "sun", "run", "hop", "jam", "map", "box", "red", "big",
    "sky", "ice", "fox", "owl", "pen", "cup", "hat", "leg", "arm", "ear",
    "eye", "toe", "lip", "rib", "jaw", "knee", "heel", "palm", "chin", "neck",
    "tree", "leaf", "bird", "fish", "frog", "deer", "bear", "lion", "wolf", "duck",
    "goat", "crab", "seal", "swan", "toad", "hawk", "moth", "ant", "bee", "fly",
    "book", "desk", "lamp", "door", "wall", "roof", "chair", "table", "clock", "phone",
    "road", "path", "gate", "fence", "yard", "river", "stone", "cloud", "rain", "snow",
    "fire", "wind", "star", "moon", "light", "dark", "warm", "cold", "fast", "slow",
    "play", "work", "rest", "jump", "walk", "talk", "read", "write", "draw", "sing"
  ];

  var STANDARD_WORDS = [
    "about", "above", "after", "again", "along", "among", "answer", "around", "before", "below",
    "between", "beyond", "bring", "carry", "change", "choose", "close", "course", "create", "daily",
    "dance", "demand", "design", "detail", "divide", "double", "during", "either", "enough", "except",
    "expect", "familiar", "family", "follow", "forest", "friend", "garden", "gather", "gentle", "ground",
    "happen", "honest", "honour", "island", "itself", "journey", "kitchen", "little", "listen", "market",
    "matter", "minute", "modern", "moment", "morning", "mother", "mountain", "moving", "nature", "notice",
    "number", "office", "online", "orange", "parent", "people", "person", "planet", "police", "public",
    "reason", "record", "remain", "result", "school", "season", "second", "service", "simple", "single",
    "society", "special", "speech", "spirit", "spread", "square", "story", "street", "student", "summer",
    "system", "teacher", "thought", "thunder", "travel", "twenty", "window", "winter", "wonder", "writer"
  ];

  var HARD_WORDS = [
    "Drutha!", "API,", "flow;", "2026", "Node.js", "TypeRacer?", "well-known", "e-mail", "C++", "state-of-the-art",
    "QWERTY", "JSON:", "CSS;", "HTML?", "10:30", "user@example.com", "DruthaType", "localhost", "Ctrl+Z", "Esc",
    "Shift", "Enter", "Backspace", "Tab", "Space", "Home", "End", "Arrow", "CapsLock", "F1",
    "compile", "runtime", "server", "client", "browser", "typing", "keyboard", "finger", "accuracy", "speed",
    "Drutha!", "Sparsha", "Precision", "Cascade", "Rally", "Mastery", "Hall-of-Fame", "localStorage", "session", "promise",
    "0.75rem", "1120px", "--color-accent", "cache", "debug", "commit", "branch", "merge", "deploy", "offline",
    "#FFFFFF", "rgb(0,0,0)", "<=85%", ">=90%", "1/3/5", "ES5", "UMD", "JSON.stringify", "querySelector", "getElementById"
  ];

  function normalizeDifficulty(value) {
    var difficulty = String(value || "standard").toLowerCase();
    return DIFFICULTY_PRESETS[difficulty] ? difficulty : "standard";
  }

  function normalizeDurationMode(value) {
    var mode = Number(value);
    return DURATION_MODES.indexOf(mode) !== -1 ? mode : 1;
  }

  function getPreset(difficulty) {
    return DIFFICULTY_PRESETS[normalizeDifficulty(difficulty)];
  }

  function targetWordsForDuration(durationMode) {
    return normalizeDurationMode(durationMode) * WORDS_PER_MINUTE_CAPACITY;
  }

  function poolForDifficulty(difficulty) {
    var preset = getPreset(difficulty);

    if (preset.pool === "easy") {
      return EASY_WORDS;
    }

    if (preset.pool === "hard") {
      return HARD_WORDS;
    }

    return STANDARD_WORDS;
  }

  function defaultSeed(options) {
    var preset = getPreset(options && options.difficulty);
    var mode = normalizeDurationMode(options && options.durationMode);
    var seed = 2166136261;
    var text = preset.id + ":" + mode;
    var i;

    for (i = 0; i < text.length; i += 1) {
      seed = ((seed ^ text.charCodeAt(i)) * 16777619) >>> 0;
    }

    return seed || 1;
  }

  function makeRng(seed) {
    var state = (Number(seed) >>> 0) || 1;

    return function () {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function generateWords(difficulty, count, seed) {
    var pool = poolForDifficulty(difficulty);
    var rng = makeRng(seed);
    var words = [];
    var i;

    for (i = 0; i < count; i += 1) {
      words.push(pool[Math.floor(rng() * pool.length)]);
    }

    return words;
  }

  function createRun(options) {
    var opts = options || {};
    var difficulty = normalizeDifficulty(opts.difficulty);
    var durationMode = normalizeDurationMode(opts.durationMode);
    var seed = opts.seed === undefined || opts.seed === null ? defaultSeed(opts) : Number(opts.seed);
    var words = generateWords(difficulty, targetWordsForDuration(durationMode), seed);

    return {
      difficulty: difficulty,
      durationMode: durationMode,
      durationSeconds: durationMode * 60,
      words: words,
      wordIndex: 0,
      charIndex: 0,
      chunkIndex: 1,
      seed: seed || 1,
      started: false,
      finished: false
    };
  }

  function appendWords(state, count) {
    var amount = Math.max(1, Number(count) || 120);
    var more;

    if (!state) {
      return [];
    }

    state.chunkIndex = (Number(state.chunkIndex) || 1) + 1;
    more = generateWords(state.difficulty, amount, (Number(state.seed) || 1) + state.chunkIndex * 7919);
    state.words = asArray(state.words).concat(more);
    return more;
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function calculateWpm(correctChars, elapsedMs) {
    var minutes = Number(elapsedMs) / 60000;

    if (!minutes || minutes <= 0) {
      return 0;
    }

    return Math.max(0, Math.round(((Number(correctChars) || 0) / 5) / minutes));
  }

  function calculateAccuracy(correctKeystrokes, totalKeystrokes) {
    var total = Number(totalKeystrokes) || 0;

    if (total <= 0) {
      return 0;
    }

    return Math.round(((Number(correctKeystrokes) || 0) / total) * 100);
  }

  function calculateStats(input) {
    var stats = input || {};
    var elapsedMs = Number(stats.elapsedMs) || 0;
    var correctChars = Number(stats.correctChars) || 0;
    var correctKeystrokes = Number(stats.correctKeystrokes) || 0;
    var totalKeystrokes = Number(stats.totalKeystrokes) || 0;

    return {
      wpm: calculateWpm(correctChars, elapsedMs),
      accuracy: calculateAccuracy(correctKeystrokes, totalKeystrokes),
      correctChars: correctChars,
      correctKeystrokes: correctKeystrokes,
      totalKeystrokes: totalKeystrokes,
      elapsedMs: elapsedMs
    };
  }

  function isHofEligible(stats) {
    return Number(stats && stats.accuracy) >= 85;
  }

  function isDailyChallengeComplete(challenge, stats, durationMode) {
    var criteria;

    if (!challenge || challenge.game !== "precision-test" || !stats) {
      return false;
    }

    criteria = challenge.criteria || {};

    if (criteria.durationMode !== undefined && Number(criteria.durationMode) !== normalizeDurationMode(durationMode)) {
      return false;
    }

    if (criteria.minAccuracy !== undefined && Number(stats.accuracy) < Number(criteria.minAccuracy)) {
      return false;
    }

    if (criteria.minWpm !== undefined && Number(stats.wpm) < Number(criteria.minWpm)) {
      return false;
    }

    return true;
  }

  return {
    DIFFICULTY_PRESETS: DIFFICULTY_PRESETS,
    DURATION_MODES: DURATION_MODES,
    EASY_WORDS: EASY_WORDS,
    STANDARD_WORDS: STANDARD_WORDS,
    HARD_WORDS: HARD_WORDS,
    normalizeDifficulty: normalizeDifficulty,
    normalizeDurationMode: normalizeDurationMode,
    getPreset: getPreset,
    targetWordsForDuration: targetWordsForDuration,
    poolForDifficulty: poolForDifficulty,
    createRun: createRun,
    appendWords: appendWords,
    calculateWpm: calculateWpm,
    calculateAccuracy: calculateAccuracy,
    calculateStats: calculateStats,
    isHofEligible: isHofEligible,
    isDailyChallengeComplete: isDailyChallengeComplete
  };
});

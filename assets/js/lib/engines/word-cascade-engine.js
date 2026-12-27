(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }

  root.DRUTHA = root.DRUTHA || {};
  root.DRUTHA.wordCascadeEngine = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var WORD_BANK = [
    "early", "great", "happy", "large", "small", "young", "game", "good", "hand",
    "idea", "just", "late", "life", "make", "many", "much", "only", "over",
    "part", "play", "road", "some", "such", "take", "time", "word", "year",
    "ash", "ask", "awe", "bad", "bag", "bar", "bat",
    "accept", "attack", "bottle", "camera", "coffee", "design", "dragon", "enough",
    "finger", "gather", "impact", "keeper", "lesson", "lovely", "method", "motion",
    "number", "parent", "policy", "pursue", "reduce", "report", "rubber", "second",
    "shadow", "sleeve", "spring", "street", "subtle", "system", "theory", "treaty",
    "urgent", "village", "weapon", "yellow", "because", "between", "citizen", "complex",
    "context", "counter", "digital", "element", "example", "forward", "history", "however",
    "journey", "kingdom", "language", "natural", "nothing", "perhaps", "quality", "question",
    "remember", "sentence", "several", "special", "student", "thought", "through", "together",
    "tomorrow", "universe", "whatever", "whenever"
  ];

  var SHORT_WORDS = WORD_BANK.filter(function (word) {
    return word.length <= 5;
  });

  var LONG_WORDS = WORD_BANK.filter(function (word) {
    return word.length >= 6;
  });

  var LANES = [0, 1, 2, 3, 4, 5];
  var MAX_LEVEL = 10;
  var WORDS_PER_LEVEL = 8;

  var DIFFICULTY_PRESETS = {
    easy: {
      id: "easy",
      label: "Easy",
      lives: 4,
      spawnMultiplier: 1.25,
      fallMultiplier: 1.25,
      scoreMultiplier: 1,
      pool: "short"
    },
    standard: {
      id: "standard",
      label: "Standard",
      lives: 3,
      spawnMultiplier: 1,
      fallMultiplier: 1,
      scoreMultiplier: 1,
      pool: "mixed"
    },
    hard: {
      id: "hard",
      label: "Hard",
      lives: 2,
      spawnMultiplier: 1,
      fallMultiplier: 1,
      scoreMultiplier: 1.5,
      pool: "long",
      levelOffset: 2
    }
  };

  function normalizeDifficulty(value) {
    var difficulty = String(value || "standard").toLowerCase();
    return DIFFICULTY_PRESETS[difficulty] ? difficulty : "standard";
  }

  function getPreset(difficulty) {
    return DIFFICULTY_PRESETS[normalizeDifficulty(difficulty)];
  }

  function clampLevel(level) {
    var value = Number(level) || 1;
    return Math.max(1, Math.min(MAX_LEVEL, Math.floor(value)));
  }

  function effectiveLevel(level, difficulty) {
    var preset = getPreset(difficulty);
    var base = clampLevel(level);

    if (preset.levelOffset) {
      return Math.min(MAX_LEVEL, base + preset.levelOffset);
    }

    return base;
  }

  function baseSpawnMs(level) {
    return Math.max(800, 2600 - (clampLevel(level) - 1) * 180);
  }

  function baseFallMs(level) {
    return Math.max(3000, 9000 - (clampLevel(level) - 1) * 600);
  }

  function spawnIntervalMs(level, difficulty) {
    var preset = getPreset(difficulty);
    return Math.round(baseSpawnMs(effectiveLevel(level, difficulty)) * preset.spawnMultiplier);
  }

  function fallDurationMs(level, difficulty) {
    var preset = getPreset(difficulty);
    return Math.round(baseFallMs(effectiveLevel(level, difficulty)) * preset.fallMultiplier);
  }

  function scoreForWord(word, difficulty) {
    var preset = getPreset(difficulty);
    return Math.round(String(word || "").length * 10 * preset.scoreMultiplier);
  }

  function levelForWordsDestroyed(wordsDestroyed) {
    var count = Math.max(0, Number(wordsDestroyed) || 0);
    return Math.min(MAX_LEVEL, Math.floor(count / WORDS_PER_LEVEL) + 1);
  }

  function wordPoolFor(difficulty, level) {
    var preset = getPreset(difficulty);

    if (preset.pool === "short") {
      return SHORT_WORDS;
    }

    if (preset.pool === "long") {
      return LONG_WORDS;
    }

    return clampLevel(level) <= 3 ? SHORT_WORDS : WORD_BANK;
  }

  function randomIndex(length, random) {
    var rand = typeof random === "function" ? random : Math.random;
    return Math.floor(rand() * length);
  }

  function pickLane(activeCounts, random) {
    var counts = [];
    var i;
    var lane;
    var min = Infinity;
    var candidates = [];

    for (i = 0; i < LANES.length; i += 1) {
      lane = LANES[i];
      counts[lane] = Number(activeCounts && activeCounts[lane]) || 0;
      if (counts[lane] < min) {
        min = counts[lane];
        candidates = [lane];
      } else if (counts[lane] === min) {
        candidates.push(lane);
      }
    }

    return candidates[randomIndex(candidates.length, random)];
  }

  function activeCounts(state) {
    var counts = [0, 0, 0, 0, 0, 0];
    var words = state && state.words ? state.words : [];
    var i;

    for (i = 0; i < words.length; i += 1) {
      var lane = Number(words[i] && words[i].lane);
      if (lane >= 0 && lane < LANES.length) {
        counts[lane] += 1;
      }
    }

    return counts;
  }

  function normalizeWordValue(value) {
    if (value && typeof value === "object") {
      return String(value.word || "").toLowerCase();
    }

    return String(value || "").toLowerCase();
  }

  function pickWord(activeWords, difficulty, level, random) {
    var pool = wordPoolFor(difficulty, level);
    var used = {};
    var candidates = [];
    var i;

    for (i = 0; i < (activeWords || []).length; i += 1) {
      used[normalizeWordValue(activeWords[i])] = true;
    }

    for (i = 0; i < pool.length; i += 1) {
      if (!used[pool[i]]) {
        candidates.push(pool[i]);
      }
    }

    if (!candidates.length) {
      candidates = pool.slice();
    }

    return candidates[randomIndex(candidates.length, random)];
  }

  function matchEntries(activeWords) {
    var entries = [];
    var i;

    for (i = 0; i < (activeWords || []).length; i += 1) {
      var item = activeWords[i];
      var id = item && typeof item === "object" && item.id !== undefined ? item.id : i;
      entries.push({
        id: id,
        word: normalizeWordValue(item)
      });
    }

    return entries;
  }

  function matchWordBuffer(buffer, activeWords) {
    var normalized = String(buffer || "").toLowerCase();
    var entries = matchEntries(activeWords);
    var partialIds = [];
    var i;

    if (!normalized) {
      return { status: "none", matchingIds: [], hitId: null };
    }

    for (i = 0; i < entries.length; i += 1) {
      if (entries[i].word === normalized) {
        return { status: "hit", matchingIds: [entries[i].id], hitId: entries[i].id };
      }
    }

    for (i = 0; i < entries.length; i += 1) {
      if (entries[i].word.indexOf(normalized) === 0) {
        partialIds.push(entries[i].id);
      }
    }

    if (partialIds.length) {
      return { status: "partial", matchingIds: partialIds, hitId: null };
    }

    return { status: "invalid", matchingIds: [], hitId: null };
  }

  function createRun(options) {
    var opts = options || {};
    var difficulty = normalizeDifficulty(opts.difficulty);
    var preset = getPreset(difficulty);

    return {
      difficulty: difficulty,
      score: 0,
      wordsDestroyed: 0,
      lives: preset.lives,
      level: 1,
      nextId: 1,
      spawnIn: Number(opts.spawnIn) || 600,
      words: [],
      random: typeof opts.random === "function" ? opts.random : Math.random
    };
  }

  function spawnWord(state, options) {
    var opts = options || {};
    var counts = activeCounts(state);
    var lane = typeof opts.lane === "number" ? opts.lane : pickLane(counts, state.random);
    var word = typeof opts.word === "string" ? opts.word : pickWord(state.words, state.difficulty, state.level, state.random);
    var falling = {
      id: state.nextId,
      word: word,
      lane: lane,
      y: Number(opts.y) || -36,
      fallMs: fallDurationMs(state.level, state.difficulty),
      spawnMs: spawnIntervalMs(state.level, state.difficulty)
    };

    state.nextId += 1;
    state.words.push(falling);
    state.spawnIn = falling.spawnMs;

    return falling;
  }

  function findWordIndex(state, id) {
    var i;

    for (i = 0; i < state.words.length; i += 1) {
      if (state.words[i].id === id) {
        return i;
      }
    }

    return -1;
  }

  function hitWord(state, id) {
    var index = findWordIndex(state, id);
    var word;
    var scoreGained;
    var previousLevel;

    if (index === -1) {
      return null;
    }

    word = state.words.splice(index, 1)[0];
    scoreGained = scoreForWord(word.word, state.difficulty);
    previousLevel = state.level;

    state.score += scoreGained;
    state.wordsDestroyed += 1;
    state.level = levelForWordsDestroyed(state.wordsDestroyed);

    return {
      id: word.id,
      word: word.word,
      lane: word.lane,
      scoreGained: scoreGained,
      totalScore: state.score,
      previousLevel: previousLevel,
      level: state.level,
      wordsDestroyed: state.wordsDestroyed
    };
  }

  function missWord(state, id) {
    var index = findWordIndex(state, id);
    var word;

    if (index === -1) {
      return null;
    }

    word = state.words.splice(index, 1)[0];
    state.lives = Math.max(0, state.lives - 1);

    return {
      id: word.id,
      word: word.word,
      lane: word.lane,
      lives: state.lives,
      gameOver: state.lives <= 0
    };
  }

  function isGameOver(state) {
    return !state || state.lives <= 0;
  }

  return {
    WORD_BANK: WORD_BANK,
    SHORT_WORDS: SHORT_WORDS,
    LONG_WORDS: LONG_WORDS,
    LANES: LANES,
    MAX_LEVEL: MAX_LEVEL,
    WORDS_PER_LEVEL: WORDS_PER_LEVEL,
    DIFFICULTY_PRESETS: DIFFICULTY_PRESETS,
    normalizeDifficulty: normalizeDifficulty,
    getPreset: getPreset,
    effectiveLevel: effectiveLevel,
    baseSpawnMs: baseSpawnMs,
    baseFallMs: baseFallMs,
    spawnIntervalMs: spawnIntervalMs,
    fallDurationMs: fallDurationMs,
    scoreForWord: scoreForWord,
    levelForWordsDestroyed: levelForWordsDestroyed,
    wordPoolFor: wordPoolFor,
    pickLane: pickLane,
    pickWord: pickWord,
    matchWordBuffer: matchWordBuffer,
    createRun: createRun,
    activeCounts: activeCounts,
    spawnWord: spawnWord,
    hitWord: hitWord,
    missWord: missWord,
    isGameOver: isGameOver
  };
});

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }

  root.DRUTHA = root.DRUTHA || {};
  root.DRUTHA.sparshaMasteryEngine = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var LEVELS = [
    {
      id: 1,
      title: "Home Row",
      summary: "a s d f j k l ; and spacebar patterns",
      text: "asdf jkl; fds a;lkj asdf jkl; ;lkj a; sdf a;lkj asdf jkl; fds a;lkj ;asdf jkl; asd fjk; l; askj dfjkl; asdf jkl; fds a;lkj jkl;"
    },
    {
      id: 2,
      title: "Top Row + Home Row",
      summary: "adds q w e r t y u i o p",
      text: "qwer tyui op asdf jkl; qwer poiu ytrewq asdf jkl; ;lkj asdf poiu ytrewq qwer asdf jkl; poiu ytrewq ;lkj asdf qwer tyui op ;asdf jkl; qwer asdf jkl;"
    },
    {
      id: 3,
      title: "Bottom Row + Previous",
      summary: "adds z x c v b n m , . /",
      text: "zxcv bnm, . / asdf jkl; qwer tyui op zxcv bnm, . / ;lkj asdf qwer zxcv bnm, . / poiu ytrewq asdf jkl; zxcv, . / bnm; qwer asdf zxcv bnm, . / jkl;"
    },
    {
      id: 4,
      title: "Full Keyboard + Numbers & Shift",
      summary: "capitals, digits 0-9, and basic punctuation",
      text: "Drutha 2026! Type fast; Caps off. QWERTY UI ready? Yes - 12:30 p.m. Sparsha L4: shift+3 = #, shift+7 = &, shift+/ = ?. JSON ok; flow; go!"
    }
  ];

  var DIFFICULTY_PRESETS = {
    easy: {
      id: "easy",
      label: "Easy",
      passAccuracy: 85
    },
    standard: {
      id: "standard",
      label: "Standard",
      passAccuracy: 90
    },
    hard: {
      id: "hard",
      label: "Hard",
      passAccuracy: 96
    }
  };

  var BACKTICK = String.fromCharCode(96);

  var SHIFTED_SYMBOLS = {
    "!": "1",
    "@": "2",
    "#": "3",
    "$": "4",
    "%": "5",
    "^": "6",
    "&": "7",
    "*": "8",
    "(": "9",
    ")": "0",
    "_": "-",
    "+": "=",
    "{": "[",
    "}": "]",
    "|": "\\",
    ":": ";",
    '"': "'",
    "<": ",",
    ">": ".",
    "?": "/"
  };

  SHIFTED_SYMBOLS["~"] = BACKTICK;

  function key(id, label, finger, options) {
    var item = {
      id: id,
      label: label,
      finger: finger
    };
    var opts = options || {};

    if (opts.wide) item.wide = true;
    if (opts.space) item.space = true;
    if (opts.home) item.home = true;
    if (opts.bump) item.bump = true;
    if (opts.muted) item.muted = true;

    return item;
  }

  var KEY_ROWS = [
    [
      key("key-backquote", BACKTICK, "pinky"),
      key("key-1", "1", "pinky"),
      key("key-2", "2", "ring"),
      key("key-3", "3", "middle"),
      key("key-4", "4", "index-l"),
      key("key-5", "5", "index-l"),
      key("key-6", "6", "index-r"),
      key("key-7", "7", "index-r"),
      key("key-8", "8", "middle"),
      key("key-9", "9", "ring"),
      key("key-0", "0", "pinky"),
      key("key-minus", "-", "pinky"),
      key("key-equal", "=", "pinky"),
      key("key-backspace", "Backspace", "pinky", { wide: true, muted: true })
    ],
    [
      key("key-tab", "Tab", "pinky", { wide: true, muted: true }),
      key("key-q", "Q", "pinky"),
      key("key-w", "W", "ring"),
      key("key-e", "E", "middle"),
      key("key-r", "R", "index-l"),
      key("key-t", "T", "index-l"),
      key("key-y", "Y", "index-r"),
      key("key-u", "U", "index-r"),
      key("key-i", "I", "middle"),
      key("key-o", "O", "ring"),
      key("key-p", "P", "pinky"),
      key("key-bracket-left", "[", "pinky"),
      key("key-bracket-right", "]", "pinky"),
      key("key-backslash", "\\", "pinky", { wide: true })
    ],
    [
      key("key-caps", "Caps", "pinky", { wide: true, muted: true }),
      key("key-a", "A", "pinky"),
      key("key-s", "S", "ring"),
      key("key-d", "D", "middle"),
      key("key-f", "F", "index-l", { home: true, bump: true }),
      key("key-g", "G", "index-l"),
      key("key-h", "H", "index-r"),
      key("key-j", "J", "index-r", { home: true, bump: true }),
      key("key-k", "K", "middle"),
      key("key-l", "L", "ring"),
      key("key-semicolon", ";", "pinky"),
      key("key-quote", "'", "pinky"),
      key("key-enter", "Enter", "pinky", { wide: true, muted: true })
    ],
    [
      key("key-shift-left", "Shift", "pinky", { wide: true, muted: true }),
      key("key-z", "Z", "pinky"),
      key("key-x", "X", "ring"),
      key("key-c", "C", "middle"),
      key("key-v", "V", "index-l"),
      key("key-b", "B", "index-l"),
      key("key-n", "N", "index-r"),
      key("key-m", "M", "index-r"),
      key("key-comma", ",", "middle"),
      key("key-period", ".", "ring"),
      key("key-slash", "/", "pinky"),
      key("key-shift-right", "Shift", "pinky", { wide: true, muted: true })
    ],
    [
      key("key-control-left", "Ctrl", "thumb", { muted: true }),
      key("key-alt-left", "Alt", "thumb", { muted: true }),
      key("key-space", "Space", "thumb", { space: true }),
      key("key-alt-right", "Alt", "thumb", { muted: true }),
      key("key-control-right", "Ctrl", "thumb", { muted: true })
    ]
  ];

  var KEY_BY_ID = {};
  var i;
  var j;

  for (i = 0; i < KEY_ROWS.length; i += 1) {
    for (j = 0; j < KEY_ROWS[i].length; j += 1) {
      KEY_BY_ID[KEY_ROWS[i][j].id] = KEY_ROWS[i][j];
    }
  }

  var PUNCT_KEY_NAMES = {
    "-": "minus",
    "=": "equal",
    "[": "bracket-left",
    "]": "bracket-right",
    "\\": "backslash",
    ";": "semicolon",
    "'": "quote",
    ",": "comma",
    ".": "period",
    "/": "slash"
  };

  PUNCT_KEY_NAMES[BACKTICK] = "backquote";

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function normalizeDifficulty(value) {
    var difficulty = String(value || "standard").toLowerCase();
    return DIFFICULTY_PRESETS[difficulty] ? difficulty : "standard";
  }

  function getPreset(difficulty) {
    return DIFFICULTY_PRESETS[normalizeDifficulty(difficulty)];
  }

  function getPassThreshold(difficulty) {
    return Number(getPreset(difficulty).passAccuracy) || 90;
  }

  function getLevel(level) {
    var index = Number(level) - 1;

    if (index < 0 || index >= LEVELS.length) {
      return null;
    }

    return LEVELS[index];
  }

  function levelKey(level) {
    return "level" + Number(level) + "Completed";
  }

  function isLevelUnlocked(mastery, level) {
    var current = Number(level);

    if (current <= 1) {
      return true;
    }

    if (current > LEVELS.length) {
      return false;
    }

    mastery = mastery || {};
    return mastery[levelKey(current - 1)] === true;
  }

  function unlockedLevels(mastery) {
    var levels = [];
    var level;

    for (level = 1; level <= LEVELS.length; level += 1) {
      if (isLevelUnlocked(mastery, level)) {
        levels.push(level);
      }
    }

    return levels;
  }

  function isPassing(accuracy, difficulty) {
    return Number(accuracy) >= getPassThreshold(difficulty);
  }

  function calculateAccuracy(correctKeystrokes, totalKeystrokes) {
    var total = Number(totalKeystrokes) || 0;

    if (total <= 0) {
      return 0;
    }

    return Math.round(((Number(correctKeystrokes) || 0) / total) * 100);
  }

  function calculateWpm(correctChars, elapsedMs) {
    var minutes = Number(elapsedMs) / 60000;

    if (!minutes || minutes <= 0) {
      return 0;
    }

    return Math.max(0, Math.round(((Number(correctChars) || 0) / 5) / minutes));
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

  function evaluateDrill(input) {
    var result = input || {};
    var stats = result.stats || calculateStats(result);
    var difficulty = normalizeDifficulty(result.difficulty);
    var threshold = getPassThreshold(difficulty);
    var level = getLevel(result.level);

    return {
      level: level ? level.id : 0,
      title: level ? level.title : "",
      difficulty: difficulty,
      threshold: threshold,
      passed: isPassing(stats.accuracy, difficulty),
      stats: stats
    };
  }

  function isDailyChallengeComplete(challenge, result) {
    var stats;

    if (!challenge || challenge.game !== "sparsha-mastery" || !result) {
      return false;
    }

    stats = result.stats || calculateStats(result);

    if (challenge.criteria && challenge.criteria.minAccuracy !== undefined) {
      return Number(stats.accuracy) >= Number(challenge.criteria.minAccuracy) && result.passed !== false;
    }

    return Number(stats.accuracy) >= 92;
  }

  function expectedChar(text, index) {
    var value = String(text || "");
    var cursor = Number(index) || 0;

    if (cursor < 0 || cursor >= value.length) {
      return "";
    }

    return value.charAt(cursor);
  }

  function getKeyInfo(char) {
    var value = String(char === undefined || char === null ? "" : char);
    var lower;
    var shifted;
    var keyId;
    var label;
    var shift = false;

    if (!value) {
      return null;
    }

    if (value === " ") {
      return {
        id: "key-space",
        label: "Space",
        finger: "thumb",
        shift: false
      };
    }

    if (/[A-Z]/.test(value)) {
      lower = value.toLowerCase();
      keyId = "key-" + lower;
      label = value;
      shift = true;
    } else if (Object.prototype.hasOwnProperty.call(SHIFTED_SYMBOLS, value)) {
      lower = SHIFTED_SYMBOLS[value];
      keyId = "key-" + lower.replace(/[^a-z0-9]/g, function (match) {
        return PUNCT_KEY_NAMES[match] || match;
      });
      label = value;
      shift = true;
    } else {
      lower = value.toLowerCase();
      keyId = "key-" + lower.replace(/[^a-z0-9]/g, function (match) {
        return PUNCT_KEY_NAMES[match] || match;
      });
      label = value;
      shift = /[A-Z]/.test(value);
    }

    if (!KEY_BY_ID[keyId]) {
      if (/^[0-9]$/.test(lower)) {
        keyId = "key-" + lower;
      } else if (lower === " ") {
        keyId = "key-space";
      }
    }

    if (!KEY_BY_ID[keyId]) {
      return null;
    }

    return {
      id: keyId,
      label: label,
      finger: KEY_BY_ID[keyId].finger,
      shift: shift
    };
  }

  return {
    LEVELS: LEVELS,
    DIFFICULTY_PRESETS: DIFFICULTY_PRESETS,
    KEY_ROWS: KEY_ROWS,
    SHIFTED_SYMBOLS: SHIFTED_SYMBOLS,
    normalizeDifficulty: normalizeDifficulty,
    getPreset: getPreset,
    getPassThreshold: getPassThreshold,
    getLevel: getLevel,
    levelKey: levelKey,
    isLevelUnlocked: isLevelUnlocked,
    unlockedLevels: unlockedLevels,
    isPassing: isPassing,
    calculateAccuracy: calculateAccuracy,
    calculateWpm: calculateWpm,
    calculateStats: calculateStats,
    evaluateDrill: evaluateDrill,
    isDailyChallengeComplete: isDailyChallengeComplete,
    expectedChar: expectedChar,
    getKeyInfo: getKeyInfo
  };
});

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }

  root.DRUTHA = root.DRUTHA || {};
  root.DRUTHA.flowRallyEngine = factory();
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

  var PASSAGES = {
    easy: [
      {
        id: "easy-morning",
        title: "Morning page",
        text: "Morning light spills across the desk while a fresh page waits for steady hands calm breath and one honest attempt at finding rhythm before the day rush begins with soft keys and patient eyes today."
      },
      {
        id: "easy-room",
        title: "Quiet room",
        text: "A quiet room a warm drink and ten patient minutes can turn shaky letters into smooth confident sentences when you return to the home row after every reach without looking down at the keyboard today."
      },
      {
        id: "easy-drills",
        title: "Small drills",
        text: "Small drills beat long frustration because clean reps build trust in your fingers and make the next sentence feel lighter when you keep your eyes up and your pace even from start to finish today."
      }
    ],
    standard: [
      {
        id: "standard-practice",
        title: "Daily practice",
        text: "The best typing sessions feel less like performance and more like practice because you are training patience accuracy and rhythm at the same time every single day while your fingers learn to relax. When a word goes wrong you slow down fix it and keep going instead of rushing ahead and losing the thread."
      },
      {
        id: "standard-habits",
        title: "Compounding habits",
        text: "Good habits compound quietly so a short daily block can improve confidence more than one long weekend of tense correction and wasted effort because consistency gives your hands a map they can trust under pressure even when the passage gets longer and the punctuation gets busier near the end today."
      },
      {
        id: "standard-accuracy",
        title: "Visible accuracy",
        text: "Accuracy is a skill you can see because every clean word makes the next one easier and every rescued typo teaches your hands where the edge really is so you finish stronger than you started and remember the rhythm after the screen goes quiet for the next session tomorrow today."
      }
    ],
    hard: [
      {
        id: "hard-deploy",
        title: "Deploy postmortem",
        text: "At 09:30 the deploy pipeline failed because cache-layer v2.4 returned HTTP 503; rollback took 4m 12s while engineers checked the edge router, DNS TTL, and TLS cert expiry. The postmortem noted that retries, timeouts, and stale sessions amplified the outage before the fix reached production. Later, monitoring dashboards showed latency spikes across three regions, so the team added alerts for queue depth, error rate, and certificate renewal and documented the runbook steps for next time."
      },
      {
        id: "hard-archway",
        title: "Lantern archway",
        text: "Beneath the archway, lantern-light trembled over cobblestones while merchants argued about saffron, salt, and the price of silence before dawn. A cartwheel rang once, twice, then faded into rain; somewhere above the rooftops a bell counted the hours in a voice older than the bridge itself. By sunrise the square had emptied, leaving chalk arrows, dropped cloves, and one blue scarf hooked on the iron gate while the first tram sighed awake beyond the river."
      },
      {
        id: "hard-notebook",
        title: "Margin proofs",
        text: "In the margins of the notebook, equations collided with grocery lists: 3.14 beside eggs, x^2 beside tea, a half-finished proof drying next to a recipe for soup that needed 20 minutes at 180C. The margins had learned patience; ink softened into graphite, graphite into rumor, rumor into a map of rooms nobody had cleaned. She underlined the proof twice, then wrote 'buy salt' in the corner where certainty used to live before the kettle sang."
      }
    ]
  };

  function normalizeDifficulty(value) {
    var difficulty = String(value || "standard").toLowerCase();
    return DIFFICULTY_PRESETS[difficulty] ? difficulty : "standard";
  }

  function getPreset(difficulty) {
    return DIFFICULTY_PRESETS[normalizeDifficulty(difficulty)];
  }

  function normalizePassage(passage) {
    var text = String(passage && passage.text || "").trim().replace(/\s+/g, " ");
    return {
      id: String(passage && passage.id || "passage"),
      title: String(passage && passage.title || "Passage"),
      text: text,
      words: text ? text.split(" ") : []
    };
  }

  function getPassages(difficulty) {
    var list = PASSAGES[normalizeDifficulty(difficulty)] || PASSAGES.standard;
    return list.map(normalizePassage);
  }

  function makeRng(seed) {
    var state = (Number(seed) >>> 0) || 1;

    return function () {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function defaultSeed(options) {
    var preset = getPreset(options && options.difficulty);
    var seed = 2166136261;
    var text = preset.id + ":" + (options && options.passageIndex || 0);
    var i;

    for (i = 0; i < text.length; i += 1) {
      seed = ((seed ^ text.charCodeAt(i)) * 16777619) >>> 0;
    }

    return seed || 1;
  }

  function createRun(options) {
    var opts = options || {};
    var difficulty = normalizeDifficulty(opts.difficulty);
    var passages = getPassages(difficulty);
    var seed = opts.seed === undefined || opts.seed === null ? defaultSeed(opts) : Number(opts.seed);
    var rng = makeRng(seed);
    var passageIndex = Number(opts.passageIndex);
    var passage;

    if (!(passageIndex >= 0 && passageIndex < passages.length)) {
      passageIndex = Math.floor(rng() * passages.length);
    }

    passage = passages[passageIndex];

    return {
      difficulty: difficulty,
      passageIndex: passageIndex,
      passage: passage,
      words: passage.words,
      wordIndex: 0,
      buffer: "",
      incorrect: false,
      started: false,
      finished: false,
      correctKeystrokes: 0,
      totalKeystrokes: 0,
      completedChars: 0
    };
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function getCurrentWord(state) {
    return state && state.words ? String(state.words[state.wordIndex] || "") : "";
  }

  function correctPrefixLength(word, buffer) {
    var i = 0;
    var value = String(buffer || "");

    while (i < word.length && i < value.length && word.charAt(i) === value.charAt(i)) {
      i += 1;
    }

    return i;
  }

  function isWordIncorrect(state) {
    var word = getCurrentWord(state);
    var buffer = String(state && state.buffer || "");

    if (!word) {
      return false;
    }

    if (buffer.length > word.length) {
      return true;
    }

    if (buffer.length === word.length) {
      return buffer !== word;
    }

    return word.slice(0, buffer.length) !== buffer;
  }

  function streamLength(state) {
    return state && state.words ? state.words.join(" ").length : 0;
  }

  function correctCharsForProgress(state) {
    var total = streamLength(state);
    var word;
    var prefix;
    var value;

    if (!state || state.finished) {
      return total;
    }

    value = Math.max(0, Number(state.completedChars) || 0);
    word = getCurrentWord(state);
    prefix = correctPrefixLength(word, state.buffer);
    value += prefix;

    return Math.min(total, value);
  }

  function calculateProgress(state) {
    var total = streamLength(state);

    if (!state || !total) {
      return 0;
    }

    if (state.finished) {
      return 100;
    }

    return Math.max(0, Math.min(100, Math.round((correctCharsForProgress(state) / total) * 100)));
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

  function calculateStats(state, elapsedMs) {
    var correctChars = correctCharsForProgress(state);
    var correctKeystrokes = Number(state && state.correctKeystrokes) || 0;
    var totalKeystrokes = Number(state && state.totalKeystrokes) || 0;

    return {
      wpm: calculateWpm(correctChars, elapsedMs),
      accuracy: calculateAccuracy(correctKeystrokes, totalKeystrokes),
      correctChars: correctChars,
      correctKeystrokes: correctKeystrokes,
      totalKeystrokes: totalKeystrokes,
      elapsedMs: Number(elapsedMs) || 0,
      progress: calculateProgress(state),
      finished: !!(state && state.finished)
    };
  }

  function applyChar(state, char) {
    var value = String(char === undefined || char === null ? "" : char);
    var word;
    var pos;
    var expected;
    var hasNext;

    if (!state || state.finished || !value) {
      return { ok: false, finished: !!(state && state.finished) };
    }

    word = getCurrentWord(state);
    if (!word) {
      return { ok: false, finished: true };
    }

    state.totalKeystrokes += 1;
    pos = String(state.buffer || "").length;

    if (value === " ") {
      if (state.buffer === word) {
        hasNext = state.wordIndex < state.words.length - 1;
        state.correctKeystrokes += 1;
        state.completedChars += word.length + (hasNext ? 1 : 0);
        state.wordIndex += 1;
        state.buffer = "";
        state.incorrect = false;

        if (state.wordIndex >= state.words.length) {
          state.finished = true;
        }

        return {
          ok: true,
          advanced: true,
          wordCompleted: true,
          finished: state.finished
        };
      }

      state.incorrect = true;
      return { ok: false, blocked: true, incorrect: true, finished: false };
    }

    if (pos >= word.length) {
      state.incorrect = true;
      return { ok: false, blocked: true, incorrect: true, finished: false };
    }

    expected = word.charAt(pos);
    state.buffer += value;

    if (value === expected) {
      state.correctKeystrokes += 1;
    }

    state.incorrect = isWordIncorrect(state);

    if (
      state.wordIndex === state.words.length - 1 &&
      state.buffer === word
    ) {
      state.completedChars += word.length;
      state.wordIndex += 1;
      state.buffer = "";
      state.finished = true;

      return {
        ok: true,
        correct: true,
        incorrect: false,
        advanced: true,
        wordCompleted: true,
        finished: true
      };
    }

    return {
      ok: true,
      correct: value === expected,
      incorrect: state.incorrect,
      wordCompleted: false,
      finished: false
    };
  }

  function applyBackspace(state) {
    var word;
    var prev;

    if (!state || state.finished) {
      return { ok: false, moved: false };
    }

    state.totalKeystrokes += 1;

    if (String(state.buffer || "").length > 0) {
      state.buffer = state.buffer.slice(0, -1);
      state.incorrect = isWordIncorrect(state);
      return { ok: true, moved: true, wordIndex: state.wordIndex };
    }

    if (state.wordIndex > 0) {
      state.wordIndex -= 1;
      prev = state.words[state.wordIndex];
      state.completedChars = Math.max(0, (Number(state.completedChars) || 0) - (prev.length + (state.wordIndex < state.words.length - 1 ? 1 : 0)));
      state.buffer = "";
      state.incorrect = false;
      if (state.finished) {
        state.finished = false;
      }
      return { ok: true, moved: true, wordIndex: state.wordIndex };
    }

    return { ok: true, moved: false, wordIndex: state.wordIndex };
  }

  function isDailyChallengeComplete(challenge, state) {
    if (!challenge || challenge.game !== "flow-rally" || !state) {
      return false;
    }

    if (challenge.criteria && challenge.criteria.mustFinish === true) {
      return state.finished === true;
    }

    return false;
  }

  return {
    DIFFICULTY_PRESETS: DIFFICULTY_PRESETS,
    PASSAGES: PASSAGES,
    normalizeDifficulty: normalizeDifficulty,
    getPreset: getPreset,
    getPassages: getPassages,
    createRun: createRun,
    getCurrentWord: getCurrentWord,
    correctPrefixLength: correctPrefixLength,
    isWordIncorrect: isWordIncorrect,
    streamLength: streamLength,
    correctCharsForProgress: correctCharsForProgress,
    calculateProgress: calculateProgress,
    calculateWpm: calculateWpm,
    calculateAccuracy: calculateAccuracy,
    calculateStats: calculateStats,
    applyChar: applyChar,
    applyBackspace: applyBackspace,
    isDailyChallengeComplete: isDailyChallengeComplete
  };
});

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }

  root.DRUTHA = root.DRUTHA || {};
  root.DRUTHA.dailyChallenge = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var CHALLENGE_POOL = [
    {
      id: "cascade-150",
      game: "word-cascade",
      title: "Cascade 150",
      description: "Score at least 150 points in a single Word Cascade run.",
      criteria: { minScore: 150 }
    },
    {
      id: "sharp-minute",
      game: "precision-test",
      title: "Sharp Minute",
      description: "Hit at least 98% accuracy in a 1-min Precision Test.",
      criteria: { durationMode: 1, minAccuracy: 98 }
    },
    {
      id: "endurance-tempo",
      game: "precision-test",
      title: "Endurance Tempo",
      description: "Reach 35 WPM or more in a 3-min Precision Test.",
      criteria: { durationMode: 3, minWpm: 35 }
    },
    {
      id: "clean-touch",
      game: "sparsha-mastery",
      title: "Clean Touch",
      description: "Pass any Sparsha Mastery level with at least 92% accuracy.",
      criteria: { minAccuracy: 92 }
    },
    {
      id: "finish-line",
      game: "flow-rally",
      title: "Finish Line",
      description: "Complete any Flow Rally passage without quitting.",
      criteria: { mustFinish: true }
    }
  ];

  function hashDateKey(dateKey) {
    var value = String(dateKey || "");
    var hash = 0;
    var i;

    for (i = 0; i < value.length; i += 1) {
      hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
    }

    return hash;
  }

  function cloneChallenge(challenge) {
    var criteria = {};
    var key;

    for (key in challenge.criteria) {
      if (Object.prototype.hasOwnProperty.call(challenge.criteria, key)) {
        criteria[key] = challenge.criteria[key];
      }
    }

    return {
      id: challenge.id,
      game: challenge.game,
      title: challenge.title,
      description: challenge.description,
      criteria: criteria
    };
  }

  function getDailyChallenge(dateKey) {
    var hash = hashDateKey(dateKey);
    return cloneChallenge(CHALLENGE_POOL[hash % CHALLENGE_POOL.length]);
  }

  function getChallengeById(id) {
    var i;

    for (i = 0; i < CHALLENGE_POOL.length; i += 1) {
      if (CHALLENGE_POOL[i].id === id) {
        return cloneChallenge(CHALLENGE_POOL[i]);
      }
    }

    return null;
  }

  return {
    CHALLENGE_POOL: CHALLENGE_POOL,
    getDailyChallenge: getDailyChallenge,
    getChallengeById: getChallengeById,
    hashDateKey: hashDateKey
  };
});

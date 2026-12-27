(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }

  root.DRUTHA = root.DRUTHA || {};
  root.DRUTHA.achievements = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var ACHIEVEMENTS = [
    {
      id: "first-keystroke",
      name: "First Keystroke",
      description: "Complete your first session in any game."
    },
    {
      id: "all-rounder",
      name: "All-Rounder",
      description: "Complete at least one session in all 4 games."
    },
    {
      id: "cascade-survivor",
      name: "Cascade Survivor",
      description: "Reach Level 5 or higher in Word Cascade."
    },
    {
      id: "laser-focus",
      name: "Laser Focus",
      description: "Finish Precision Test or Flow Rally with at least 98% accuracy."
    },
    {
      id: "speed-demon",
      name: "Speed Demon",
      description: "Hit at least 60 WPM in Precision Test or Flow Rally."
    },
    {
      id: "sparsha-graduate",
      name: "Sparsha Graduate",
      description: "Pass all 4 levels of Sparsha Mastery."
    },
    {
      id: "three-day-tempo",
      name: "3-Day Tempo",
      description: "Maintain a 3-day practice streak."
    },
    {
      id: "daily-victor",
      name: "Daily Victor",
      description: "Complete a Daily Challenge."
    },
    {
      id: "podium-champion",
      name: "Podium Champion",
      description: "Finish Rank #1, #2, or #3 on the public Hall of Fame."
    }
  ];

  var GAME_IDS = ["word-cascade", "precision-test", "sparsha-mastery", "flow-rally"];
  var SPEED_GAMES = ["precision-test", "flow-rally"];

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function includes(list, value) {
    return list.indexOf(value) !== -1;
  }

  function normalizeGame(game) {
    var value = String(game || "");

    if (value === "wordCascade") return "word-cascade";
    if (value === "precisionTest") return "precision-test";
    if (value === "sparshaMastery") return "sparsha-mastery";
    if (value === "flowRally") return "flow-rally";

    return value;
  }

  function historyGames(history) {
    var games = [];
    var i;

    for (i = 0; i < history.length; i += 1) {
      var game = normalizeGame(history[i] && history[i].game);
      if (game && !includes(games, game)) {
        games.push(game);
      }
    }

    return games;
  }

  function hasGame(history, game) {
    return includes(historyGames(history), game);
  }

  function numberOrZero(value) {
    var number = Number(value);
    return isNaN(number) ? 0 : number;
  }

  function historyMetricAtLeast(history, games, field, minimum) {
    var i;

    for (i = 0; i < history.length; i += 1) {
      var entry = history[i] || {};
      if (includes(games, normalizeGame(entry.game)) && numberOrZero(entry[field]) >= minimum) {
        return true;
      }
    }

    return false;
  }

  function personalBest(context, gameKey, field) {
    var bests = context.personalBests || {};
    var game = bests[gameKey] || {};
    return numberOrZero(game[field]);
  }

  function sparshaCompleted(context) {
    var bests = (context.personalBests || {}).sparshaMastery || {};
    var levels = context.sparshaCompletedLevels || context.completedSparshaLevels || [];

    return bests.level1Completed === true &&
      bests.level2Completed === true &&
      bests.level3Completed === true &&
      bests.level4Completed === true ||
      (includes(asArray(levels), 1) &&
        includes(asArray(levels), 2) &&
        includes(asArray(levels), 3) &&
        includes(asArray(levels), 4));
  }

  function dailyChallengeCompleted(context) {
    var progress = context.dailyProgress || context.dailyChallengeProgress || {};
    var completed = asArray(progress.completedGames || progress.completedChallengeIds || []);
    var challengeId = context.dailyChallengeId || context.challengeId;

    return context.dailyChallengeCompleted === true ||
      context.dailyChallengeComplete === true ||
      completed.length > 0 ||
      (challengeId && includes(completed, challengeId));
  }

  function podiumRank(context) {
    var submission = context.submission || context.leaderboardResult || context.submitResult || {};
    var candidates = [
      context.podiumRank,
      context.rank,
      context.leaderboardRank,
      context.submissionRank,
      submission.rank
    ];
    var i;

    for (i = 0; i < candidates.length; i += 1) {
      var rank = Number(candidates[i]);
      if (!isNaN(rank) && rank >= 1 && rank <= 3) {
        return true;
      }
    }

    return context.podiumChampion === true;
  }

  function isEarned(id, context) {
    var history = asArray(context.history);
    var streak = context.streak || {};

    if (id === "first-keystroke") {
      return history.length > 0;
    }

    if (id === "all-rounder") {
      var games = historyGames(history);
      return GAME_IDS.every(function (game) {
        return includes(games, game);
      });
    }

    if (id === "cascade-survivor") {
      return historyMetricAtLeast(history, ["word-cascade"], "level", 5) ||
        personalBest(context, "wordCascade", "bestLevel") >= 5;
    }

    if (id === "laser-focus") {
      return historyMetricAtLeast(history, SPEED_GAMES, "accuracy", 98) ||
        personalBest(context, "precisionTest", "bestAccuracy") >= 98 ||
        personalBest(context, "flowRally", "bestAccuracy") >= 98;
    }

    if (id === "speed-demon") {
      return historyMetricAtLeast(history, SPEED_GAMES, "wpm", 60) ||
        personalBest(context, "precisionTest", "bestWpm") >= 60 ||
        personalBest(context, "flowRally", "bestWpm") >= 60;
    }

    if (id === "sparsha-graduate") {
      return sparshaCompleted(context);
    }

    if (id === "three-day-tempo") {
      return numberOrZero(streak.current) >= 3 || numberOrZero(streak.longest) >= 3;
    }

    if (id === "daily-victor") {
      return dailyChallengeCompleted(context);
    }

    if (id === "podium-champion") {
      return podiumRank(context);
    }

    return false;
  }

  function evaluateAchievements(context) {
    var earned = [];
    var safeContext = context || {};
    var i;

    for (i = 0; i < ACHIEVEMENTS.length; i += 1) {
      if (isEarned(ACHIEVEMENTS[i].id, safeContext)) {
        earned.push(ACHIEVEMENTS[i].id);
      }
    }

    return earned;
  }

  function getNewAchievements(context, unlockedIds) {
    var unlocked = asArray(unlockedIds);
    var earned = evaluateAchievements(context);
    var result = [];
    var i;

    for (i = 0; i < earned.length; i += 1) {
      if (!includes(unlocked, earned[i])) {
        result.push(earned[i]);
      }
    }

    return result;
  }

  function mergeAchievements(existingIds, newIds) {
    var merged = [];
    var i;

    for (i = 0; i < ACHIEVEMENTS.length; i += 1) {
      var id = ACHIEVEMENTS[i].id;
      if (includes(asArray(existingIds), id) || includes(asArray(newIds), id)) {
        merged.push(id);
      }
    }

    return merged;
  }

  function getAchievementById(id) {
    var i;

    for (i = 0; i < ACHIEVEMENTS.length; i += 1) {
      if (ACHIEVEMENTS[i].id === id) {
        return ACHIEVEMENTS[i];
      }
    }

    return null;
  }

  return {
    ACHIEVEMENTS: ACHIEVEMENTS,
    GAME_IDS: GAME_IDS,
    evaluateAchievements: evaluateAchievements,
    getNewAchievements: getNewAchievements,
    mergeAchievements: mergeAchievements,
    getAchievementById: getAchievementById
  };
});

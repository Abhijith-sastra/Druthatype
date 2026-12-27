(function (root) {
  "use strict";

  function doc() {
    return typeof document !== "undefined" ? document : null;
  }

  function store() {
    return root.DRUTHA && root.DRUTHA.storage;
  }

  function dateUtils() {
    return root.DRUTHA && root.DRUTHA.dateUtils;
  }

  function dailyChallenge() {
    return root.DRUTHA && root.DRUTHA.dailyChallenge;
  }

  function achievements() {
    return root.DRUTHA && root.DRUTHA.achievements;
  }

  function leaderboardService() {
    return root.DRUTHA && root.DRUTHA.leaderboardService;
  }

  function getJSON(key, fallback) {
    var storage = store();
    return storage && typeof storage.getJSON === "function" ? storage.getJSON(key, fallback) : fallback;
  }

  function setJSON(key, value) {
    var storage = store();
    return storage && typeof storage.setJSON === "function" ? storage.setJSON(key, value) : false;
  }

  function text(id, value) {
    var documentRef = doc();
    var element = documentRef && documentRef.getElementById(id);
    if (element) {
      element.textContent = value;
    }
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function includes(list, value) {
    return asArray(list).indexOf(value) !== -1;
  }

  function dailyState() {
    var dateKey = dateUtils() && dateUtils().toLocalDateKey ? dateUtils().toLocalDateKey() : "";
    var challenge = dailyChallenge() && dailyChallenge().getDailyChallenge ? dailyChallenge().getDailyChallenge(dateKey) : null;
    var progress = getJSON("daily_challenge_progress", {}) || {};
    var completedGames = asArray(progress.completedGames || progress.completedChallengeIds || []);
    var completed = !!(
      challenge &&
      progress.dateKey === dateKey &&
      (includes(completedGames, challenge.id) || includes(completedGames, challenge.game))
    );

    return {
      dateKey: dateKey,
      challenge: challenge,
      progress: progress,
      completedGames: completedGames,
      completed: completed
    };
  }

  function refreshAchievements(state) {
    var engine = achievements();
    var unlocked;
    var context;
    var earned;
    var merged;

    if (!engine || typeof engine.evaluateAchievements !== "function") {
      return asArray(getJSON("achievements", []));
    }

    unlocked = asArray(getJSON("achievements", []));
    context = {
      history: asArray(getJSON("history", [])),
      personalBests: getJSON("personal_bests", {}) || {},
      streak: getJSON("streak", {}) || {},
      dailyProgress: state.progress || {},
      dailyChallengeCompleted: !!(state && state.completed)
    };

    earned = typeof engine.getNewAchievements === "function"
      ? engine.getNewAchievements(context, unlocked)
      : engine.evaluateAchievements(context).filter(function (id) {
          return unlocked.indexOf(id) === -1;
        });

    if (!earned.length) {
      return unlocked;
    }

    merged = typeof engine.mergeAchievements === "function"
      ? engine.mergeAchievements(unlocked, earned)
      : unlocked.concat(earned);

    setJSON("achievements", merged);

    return merged;
  }

  function renderDaily(state) {
    var challenge = state.challenge;

    if (!challenge) {
      text("daily-name", "Daily challenge unavailable");
      text("daily-description", "Date utilities are still loading.");
      text("daily-status", "Offline");
      return;
    }

    text("daily-name", challenge.title);
    text("daily-description", challenge.description);
    text("daily-link", "Open " + challenge.title);

    var link = doc().getElementById("daily-link");
    if (link) {
      link.setAttribute("href", "../games/" + challenge.game + "/index.html");
    }

    text("daily-status", state.completed ? "Completed" : "Today");
    var status = doc().getElementById("daily-status");
    if (status) {
      status.className = state.completed ? "badge badge--success" : "badge badge--accent";
    }
  }

  function formatPersonalBest(game, bests) {
    var cascade = bests.wordCascade || {};
    var precision = bests.precisionTest || {};
    var sparsha = bests.sparshaMastery || {};
    var flow = bests.flowRally || {};

    if (game === "word-cascade") {
      return Number(cascade.bestScore) > 0
        ? cascade.bestScore + " pts · Lvl " + (cascade.bestLevel || 1)
        : "No runs yet";
    }

    if (game === "precision-test") {
      return Number(precision.bestWpm) > 0 || Number(precision.bestAccuracy) > 0
        ? (precision.bestWpm || 0) + " WPM · " + (precision.bestAccuracy || 0) + "%"
        : "No tests yet";
    }

    if (game === "sparsha-mastery") {
      var level = 1;
      if (sparsha.level4Completed) level = 4;
      else if (sparsha.level3Completed) level = 3;
      else if (sparsha.level2Completed) level = 2;
      else if (sparsha.level1Completed) level = 1;

      return sparsha.level1Completed || sparsha.level2Completed || sparsha.level3Completed || sparsha.level4Completed
        ? "Level " + level + " progress" + (Number(sparsha.bestAccuracy) > 0 ? " · " + sparsha.bestAccuracy + "%" : "")
        : "Level 1 ready";
    }

    return Number(flow.bestWpm) > 0 || Number(flow.bestAccuracy) > 0
      ? (flow.bestWpm || 0) + " WPM · " + (flow.bestAccuracy || 0) + "%"
      : "No races yet";
  }

  function renderAchievementList(unlocked) {
    var documentRef = doc();
    var list = documentRef && documentRef.getElementById("achievement-list");
    var engine = achievements();
    var meta = engine && engine.ACHIEVEMENTS ? engine.ACHIEVEMENTS : [];
    var i;
    var li;
    var nameEl;
    var descEl;
    var statusEl;
    var earned;

    if (!list) return;
    clearNode(list);

    for (i = 0; i < meta.length; i += 1) {
      earned = includes(unlocked, meta[i].id);
      li = documentRef.createElement("li");
      li.className = "achievement-item" + (earned ? " is-unlocked" : "");

      nameEl = documentRef.createElement("span");
      nameEl.className = "achievement-item__name";
      nameEl.textContent = meta[i].name;

      descEl = documentRef.createElement("span");
      descEl.className = "achievement-item__desc";
      descEl.textContent = meta[i].description;

      statusEl = documentRef.createElement("span");
      statusEl.className = "achievement-item__status";
      statusEl.textContent = earned ? "Earned" : "Locked";

      li.appendChild(nameEl);
      li.appendChild(descEl);
      li.appendChild(statusEl);
      list.appendChild(li);
    }
  }

  function renderProgress(state) {
    var history = asArray(getJSON("history", []));
    var streak = getJSON("streak", {}) || {};
    var unlocked = refreshAchievements(state);
    var bests = getJSON("personal_bests", {}) || {};

    text("stat-sessions", String(history.length));
    text("stat-streak", String(Number(streak.current) || 0));
    text("stat-longest", String(Number(streak.longest) || 0));
    text("achievement-count", unlocked.length + (unlocked.length === 1 ? " badge" : " badges"));

    text("best-word-cascade", formatPersonalBest("word-cascade", bests));
    text("best-precision-test", formatPersonalBest("precision-test", bests));
    text("best-sparsha-mastery", formatPersonalBest("sparsha-mastery", bests));
    text("best-flow-rally", formatPersonalBest("flow-rally", bests));

    renderAchievementList(unlocked);
  }

  function clearNode(element) {
    while (element && element.firstChild) {
      element.removeChild(element.firstChild);
    }
  }

  function appendText(parent, tagName, className, value) {
    var element = doc().createElement(tagName);
    if (className) element.className = className;
    element.textContent = value;
    parent.appendChild(element);
    return element;
  }

  function renderHofMessage(message) {
    var container = doc().getElementById("hof-preview-list");
    if (!container) return;
    clearNode(container);
    appendText(container, "p", "card__text", message);
  }

  function renderHofRecord(parent, gameLabel, record) {
    var row = doc().createElement("div");
    row.className = "flex items-center justify-between gap-3";

    var name = doc().createElement("strong");
    name.textContent = record.fullName || "Anonymous";

    var detail = doc().createElement("span");
    detail.className = "text-muted text-sm";
    detail.textContent = gameLabel + " · " + (record.metricsDisplay || (record.primaryMetric + " " + (record.secondaryMetric || "")));

    row.appendChild(name);
    row.appendChild(detail);
    parent.appendChild(row);
  }

  function renderHallOfFamePreview() {
    var container = doc().getElementById("hof-preview-list");
    var config = root.DRUTHA_CONFIG || {};
    var factory = leaderboardService();
    var service;

    if (!container) return;

    if (!factory || typeof factory.createLeaderboardService !== "function" || !config.leaderboardEndpoint) {
      renderHofMessage("Leaderboard is not configured yet. Scores stay local until the backend endpoint is added.");
      return;
    }

    service = factory.createLeaderboardService({
      endpoint: config.leaderboardEndpoint,
      fetchImpl: typeof fetch === "function" ? fetch.bind(window) : null
    });

    if (!service.isConfigured()) {
      renderHofMessage("Leaderboard is not configured yet.");
      return;
    }

    clearNode(container);
    appendText(container, "p", "card__text", "Loading public #1 scores…");

    var games = [
      ["Word Cascade", "word-cascade"],
      ["Precision Test", "precision-test"],
      ["Sparsha Mastery", "sparsha-mastery"],
      ["Flow Rally", "flow-rally"]
    ];

    Promise.all(games.map(function (item) {
      return service.fetchLeaderboard(item[1]).then(function (result) {
        return { label: item[0], result: result };
      });
    })).then(function (results) {
      clearNode(container);
      var found = 0;
      var unavailable = 0;

      results.forEach(function (entry) {
        var records = entry.result && entry.result.records ? entry.result.records : [];
        var champion = null;
        var i;

        for (i = 0; i < records.length; i += 1) {
          if (Number(records[i].rank) === 1) {
            champion = records[i];
            break;
          }
        }

        if (!champion && records.length) {
          champion = records[0];
        }

        if (champion) {
          found += 1;
          renderHofRecord(container, entry.label, champion);
        } else if (!entry.result || entry.result.status !== "ok") {
          unavailable += 1;
        }
      });

      if (!found) {
        renderHofMessage(unavailable ? "Leaderboard is unavailable right now." : "No public #1 scores yet.");
      }
    }).catch(function () {
      renderHofMessage("Leaderboard is unavailable right now.");
    });
  }

  function init() {
    var documentRef = doc();
    var state;

    if (!documentRef) return;

    state = dailyState();
    renderDaily(state);
    renderProgress(state);
    renderHallOfFamePreview();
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
  root.DRUTHA.pages.hub = {
    init: init,
    dailyState: dailyState,
    refreshAchievements: refreshAchievements
  };

  boot();
})(typeof window !== "undefined" ? window : globalThis);

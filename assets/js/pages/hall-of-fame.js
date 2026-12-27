(function () {
  "use strict";

  var root = typeof window !== "undefined" ? window : globalThis;
  var doc = root.document;

  var GAMES = [
    { id: "word-cascade", label: "Word Cascade" },
    { id: "precision-test", label: "Precision Test" },
    { id: "sparsha-mastery", label: "Sparsha Mastery" },
    { id: "flow-rally", label: "Flow Rally" }
  ];

  var RANK_META = {
    1: { badge: "Champion", badgeClass: "badge--rank-1", nameClass: "hof-name--rank-1", icon: "icon-crown", iconClass: "hof-rank-icon--rank-1", rowClass: "hof-row--rank-1" },
    2: { badge: "Runner-Up", badgeClass: "badge--rank-2", nameClass: "hof-name--rank-2", icon: "icon-medal", iconClass: "hof-rank-icon--rank-2", rowClass: "hof-row--rank-2" },
    3: { badge: "Podium", badgeClass: "badge--rank-3", nameClass: "hof-name--rank-3", icon: "icon-medal", iconClass: "hof-rank-icon--rank-3", rowClass: "hof-row--rank-3" }
  };

  var els = {};
  var service = null;
  var recordsByGame = {};
  var loadStateByGame = {};
  var selectedGame = "word-cascade";
  var selectedDifficulty = "all";

  function byId(id) {
    return doc.getElementById(id);
  }

  function gameLabel(gameId) {
    var i;
    for (i = 0; i < GAMES.length; i += 1) {
      if (GAMES[i].id === gameId) return GAMES[i].label;
    }
    return gameId;
  }

  function leaderboardFactory() {
    return root.DRUTHA && root.DRUTHA.leaderboardService;
  }

  function getService() {
    var factory = leaderboardFactory();
    var config = root.DRUTHA_CONFIG || {};

    if (!factory) return null;
    if (!service) {
      service = factory.createLeaderboardService({
        endpoint: config.leaderboardEndpoint || "",
        fetchImpl: typeof fetch === "function" ? fetch.bind(root) : null
      });
    }
    return service;
  }

  function setStatus(message) {
    if (els.status) els.status.textContent = message || "";
  }

  function clearNode(node) {
    while (node && node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function difficultyLabel(difficulty) {
    if (difficulty === "easy") return "Easy";
    if (difficulty === "hard") return "Hard";
    return "Standard";
  }

  function filteredRecords() {
    var records = recordsByGame[selectedGame] || [];
    if (selectedDifficulty === "all") return records;
    return records.filter(function (record) {
      return String(record.difficulty || "").toLowerCase() === selectedDifficulty;
    });
  }

  function makeRankIcon(meta) {
    var svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    var use = doc.createElementNS("http://www.w3.org/2000/svg", "use");

    svg.setAttribute("class", "hof-rank-icon " + meta.iconClass);
    svg.setAttribute("aria-hidden", "true");
    use.setAttribute("href", "../assets/icons/sprite.svg#" + meta.icon);
    svg.appendChild(use);
    return svg;
  }

  function renderRow(record, index) {
    var tr = doc.createElement("tr");
    var rank = typeof record.rank === "number" ? record.rank : index + 1;
    var meta = RANK_META[rank];
    var rankCell = doc.createElement("td");
    var playerCell = doc.createElement("td");
    var resultCell = doc.createElement("td");
    var nameEl;
    var badge;

    if (meta) {
      tr.className = meta.rowClass;
      rankCell.appendChild(makeRankIcon(meta));
    }

    rankCell.appendChild(doc.createTextNode(String(rank)));

    nameEl = doc.createElement("span");
    nameEl.className = "hof-name" + (meta ? " " + meta.nameClass : "");
    nameEl.textContent = String(record.fullName || "Anonymous");
    playerCell.appendChild(nameEl);

    if (meta) {
      badge = doc.createElement("span");
      badge.className = "badge " + meta.badgeClass + " hof-badge";
      badge.textContent = meta.badge;
      playerCell.appendChild(badge);
    }

    resultCell.textContent = String(record.metricsDisplay || "—");
    resultCell.className = "hof-result";

    tr.appendChild(rankCell);
    tr.appendChild(playerCell);
    tr.appendChild(resultCell);
    return tr;
  }

  function showEmpty(title, message, retry) {
    var card = doc.createElement("section");
    var body = doc.createElement("div");
    var kicker = doc.createElement("p");
    var heading = doc.createElement("h2");
    var text = doc.createElement("p");
    var button;

    card.className = "card hof-empty";
    body.className = "card__body stack-3";
    kicker.className = "card__kicker";
    kicker.textContent = "Hall of Fame";
    heading.textContent = title;
    text.className = "card__text";
    text.textContent = message;

    body.appendChild(kicker);
    body.appendChild(heading);
    body.appendChild(text);

    if (retry) {
      button = doc.createElement("button");
      button.className = "btn btn--secondary";
      button.type = "button";
      button.textContent = "Try again";
      button.addEventListener("click", function () {
        loadGame(selectedGame, true);
      });
      body.appendChild(button);
    }

    card.appendChild(body);
    clearNode(els.empty);
    els.empty.appendChild(card);
  }

  function render() {
    var records = filteredRecords();
    var i;

    clearNode(els.body);
    clearNode(els.empty);

    if (els.tableCard) els.tableCard.hidden = records.length === 0;

    if (loadStateByGame[selectedGame] === "loading") {
      setStatus("Loading " + gameLabel(selectedGame) + " leaderboard…");
      return;
    }

    if (loadStateByGame[selectedGame] === "unconfigured") {
      setStatus("Leaderboard is not connected yet.");
      showEmpty(
        "No leaderboard yet",
        "Scores will appear here once the DruthaType backend is deployed and connected. Finish a run in any game to be ready.",
        false
      );
      return;
    }

    if (loadStateByGame[selectedGame] === "unavailable") {
      setStatus("Leaderboard is unreachable right now.");
      showEmpty(
        "Leaderboard offline",
        "We could not reach the scoreboard. Check your connection and try again.",
        true
      );
      return;
    }

    if (records.length === 0) {
      setStatus("No scores yet.");
      showEmpty(
        "No scores yet",
        "Be the first name on the " + gameLabel(selectedGame) +
          (selectedDifficulty === "all" ? "" : " " + difficultyLabel(selectedDifficulty)) +
          " board — finish a run and submit your score.",
        false
      );
      return;
    }

    setStatus(records.length + (records.length === 1 ? " record" : " records") +
      " for " + gameLabel(selectedGame) +
      (selectedDifficulty === "all" ? "" : " · " + difficultyLabel(selectedDifficulty)) + ".");

    for (i = 0; i < records.length; i += 1) {
      els.body.appendChild(renderRow(records[i], i));
    }
  }

  function loadGame(gameId, force) {
    var lb = getService();

    if (!lb || !lb.isConfigured()) {
      loadStateByGame[gameId] = "unconfigured";
      if (gameId === selectedGame) render();
      return;
    }

    if (!force && loadStateByGame[gameId] === "ok") {
      if (gameId === selectedGame) render();
      return;
    }

    if (loadStateByGame[gameId] === "loading") return;

    loadStateByGame[gameId] = "loading";
    if (gameId === selectedGame) render();

    lb.fetchLeaderboard(gameId).then(function (result) {
      if (result.status === "ok") {
        recordsByGame[gameId] = result.records || [];
        loadStateByGame[gameId] = "ok";
      } else {
        loadStateByGame[gameId] = "unavailable";
      }
      if (gameId === selectedGame) render();
    });
  }

  function selectGame(gameId) {
    selectedGame = gameId;
    render();
    loadGame(gameId, false);
  }

  function selectDifficulty(difficulty) {
    selectedDifficulty = difficulty;
    render();
  }

  function bindPills(containerId, attribute, onSelect) {
    var container = byId(containerId);
    var buttons;
    var i;

    if (!container) return;
    buttons = container.querySelectorAll(".pill");
    for (i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function (event) {
        var button = event.currentTarget;
        var value = button.getAttribute(attribute);
        var j;

        for (j = 0; j < buttons.length; j += 1) {
          buttons[j].classList.remove("is-active");
          buttons[j].setAttribute("aria-pressed", "false");
        }
        button.classList.add("is-active");
        button.setAttribute("aria-pressed", "true");
        onSelect(value);
      });
    }
  }

  function init() {
    els.status = byId("hof-status");
    els.body = byId("hof-body");
    els.tableCard = byId("hof-table-card");
    els.empty = byId("hof-empty");

    if (!els.body || !els.empty) return;

    bindPills("hof-games", "data-game", selectGame);
    bindPills("hof-difficulties", "data-difficulty", selectDifficulty);

    var i;
    for (i = 0; i < GAMES.length; i += 1) {
      loadGame(GAMES[i].id, false);
    }
  }

  if (doc.readyState === "loading") {
    doc.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

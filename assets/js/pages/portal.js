(function (root) {
  "use strict";
  function doc() { return typeof document !== "undefined" ? document : null; }
  function store() { return root.DRUTHA && root.DRUTHA.storage; }
  function getJSON(key, fallback) { var s = store(); return s && typeof s.getJSON === "function" ? s.getJSON(key, fallback) : fallback; }
  function initGallery() {
    var d = doc(); if (!d) return;
    var modal = d.getElementById("portal-modal"), img = d.getElementById("portal-modal-image"), cap = d.getElementById("portal-modal-caption"), close = d.getElementById("portal-modal-close"), items = d.querySelectorAll(".gallery-item"), i, lastTrigger = null;
    function open(item) {
      if (!modal || !img) return;
      lastTrigger = item;
      var source = item.getAttribute("data-src") || (item.querySelector("img") && item.querySelector("img").getAttribute("src")) || "";
      img.setAttribute("src", source); img.setAttribute("alt", item.getAttribute("data-alt") || item.getAttribute("data-title") || "Gallery image");
      if (cap) cap.textContent = item.getAttribute("data-title") || "";
      modal.hidden = false; if (close) close.focus();
    }
    function closeModal() {
      if (modal) modal.hidden = true;
      if (lastTrigger && typeof lastTrigger.focus === "function") lastTrigger.focus();
      lastTrigger = null;
    }
    for (i = 0; i < items.length; i += 1) {
      items[i].addEventListener("click", function () { open(this); });
      items[i].addEventListener("keydown", function (event) { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(this); } });
    }
    if (close) close.addEventListener("click", closeModal);
    if (modal) modal.addEventListener("click", function (event) { if (event.target === modal) closeModal(); });
    d.addEventListener("keydown", function (event) { if (event.key === "Escape") closeModal(); });
  }
  function initResults() {
    var d = doc(); if (!d) return;
    var el = d.getElementById("local-summary"); if (!el) return;
    var history = getJSON("history", []), bests = getJSON("personal_bests", {}), streak = getJSON("streak", {}), ach = getJSON("achievements", []);
    var sessions = Array.isArray(history) ? history.length : 0;
    var streakValue = streak && (streak.currentStreak || streak.current || streak.days) || 0;
    var achCount = Array.isArray(ach) ? ach.length : (ach && typeof ach === "object" ? Object.keys(ach).length : 0);
    var parts = [];
    if (bests && typeof bests === "object") {
      if (bests.wordCascade && bests.wordCascade.bestScore) parts.push("Word Cascade " + bests.wordCascade.bestScore);
      if (bests.precisionTest && bests.precisionTest.bestWpm) parts.push("Precision " + bests.precisionTest.bestWpm + " WPM");
      if (parts.length) parts.unshift("Best: ");
    }
    el.textContent = "";
    var p1 = d.createElement("p");
    p1.innerHTML = "";
    var strong1 = d.createElement("strong"); strong1.textContent = String(sessions);
    var strong2 = d.createElement("strong"); strong2.textContent = String(streakValue);
    var strong3 = d.createElement("strong"); strong3.textContent = String(achCount);
    p1.appendChild(document.createTextNode(""));
    p1.appendChild(strong1); p1.appendChild(document.createTextNode(" local sessions · "));
    p1.appendChild(strong2); p1.appendChild(document.createTextNode(" day streak · "));
    p1.appendChild(strong3); p1.appendChild(document.createTextNode(" achievements unlocked"));
    if (parts.length) p1.appendChild(document.createTextNode(" · " + parts.join(" · ")));
    p1.appendChild(document.createTextNode("."));
    var p2 = d.createElement("p"); p2.className = "text-muted"; p2.textContent = "Stored only on this device; nothing is sent until you choose to submit a Hall of Fame score.";
    el.appendChild(p1); el.appendChild(p2);
  }
  function init() { initGallery(); initResults(); }
  if (doc() && doc().readyState === "loading") doc().addEventListener("DOMContentLoaded", init); else init();
})(typeof window !== "undefined" ? window : globalThis);

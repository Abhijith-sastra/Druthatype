(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }

  root.DRUTHA = root.DRUTHA || {};
  root.DRUTHA.dateUtils = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function pad2(value) {
    return String(value).length === 1 ? "0" + value : String(value);
  }

  function toLocalDateKey(date) {
    var value = date instanceof Date ? date : new Date();

    if (isNaN(value.getTime())) {
      return "";
    }

    return value.getFullYear() + "-" +
      pad2(value.getMonth() + 1) + "-" +
      pad2(value.getDate());
  }

  function parseLocalDateKey(dateKey) {
    var parts = String(dateKey || "").split("-");
    var year;
    var month;
    var day;

    if (parts.length !== 3) {
      return null;
    }

    year = Number(parts[0]);
    month = Number(parts[1]);
    day = Number(parts[2]);

    if (!year || !month || !day) {
      return null;
    }

    return new Date(year, month - 1, day);
  }

  function shiftLocalDateKey(dateKey, days) {
    var date = parseLocalDateKey(dateKey);

    if (!date) {
      return "";
    }

    date.setDate(date.getDate() + days);
    return toLocalDateKey(date);
  }

  function getYesterdayKey(dateKey) {
    return shiftLocalDateKey(dateKey || toLocalDateKey(), -1);
  }

  function isYesterday(dateKey, referenceDate) {
    var referenceKey = referenceDate instanceof Date
      ? toLocalDateKey(referenceDate)
      : String(referenceDate || toLocalDateKey());

    return dateKey === getYesterdayKey(referenceKey);
  }

  function readJSON(store, key, fallback) {
    if (!store) return fallback;

    if (typeof store.getJSON === "function") {
      return store.getJSON(key, fallback);
    }

    if (typeof store.getItem === "function") {
      try {
        var raw = store.getItem(key);
        if (raw === null || raw === undefined || raw === "") return fallback;
        return JSON.parse(raw);
      } catch (err) {
        return fallback;
      }
    }

    return fallback;
  }

  function writeJSON(store, key, value) {
    if (!store) return false;

    if (typeof store.setJSON === "function") {
      return store.setJSON(key, value);
    }

    if (typeof store.setItem === "function") {
      try {
        store.setItem(key, JSON.stringify(value));
        return true;
      } catch (err) {
        return false;
      }
    }

    return false;
  }

  function updateStreak(store, dateKey) {
    var today = dateKey || toLocalDateKey();
    var yesterday = getYesterdayKey(today);
    var currentStreak = readJSON(store, "streak", {}) || {};
    var previousKey = String(currentStreak.lastDateKey || "");
    var current = Number(currentStreak.current) || 0;
    var longest = Number(currentStreak.longest) || 0;
    var nextCurrent;

    if (previousKey === today) {
      nextCurrent = current > 0 ? current : 1;
    } else if (previousKey === yesterday) {
      nextCurrent = current + 1;
    } else {
      nextCurrent = 1;
    }

    longest = Math.max(longest, nextCurrent);

    var nextStreak = {
      current: nextCurrent,
      longest: longest,
      lastDateKey: today
    };

    writeJSON(store, "streak", nextStreak);

    return {
      current: nextCurrent,
      longest: longest,
      lastDateKey: today,
      isNewDay: previousKey !== today,
      continued: previousKey === yesterday
    };
  }

  return {
    toLocalDateKey: toLocalDateKey,
    getYesterdayKey: getYesterdayKey,
    shiftLocalDateKey: shiftLocalDateKey,
    isYesterday: isYesterday,
    updateStreak: updateStreak
  };
});

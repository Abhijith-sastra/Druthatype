(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }

  root.DRUTHA = root.DRUTHA || {};
  root.DRUTHA.storage = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var PREFIX = "drutha_";

  function getLocalStorage() {
    try {
      if (typeof window === "undefined" || !window.localStorage) {
        return null;
      }
      return window.localStorage;
    } catch (err) {
      return null;
    }
  }

  function toStorageKey(key) {
    var value = String(key || "");
    return value.indexOf(PREFIX) === 0 ? value : PREFIX + value;
  }

  function getItem(key) {
    var storage = getLocalStorage();
    if (!storage) return null;

    try {
      return storage.getItem(toStorageKey(key));
    } catch (err) {
      return null;
    }
  }

  function setItem(key, value) {
    var storage = getLocalStorage();
    if (!storage) return false;

    try {
      storage.setItem(toStorageKey(key), String(value));
      return true;
    } catch (err) {
      return false;
    }
  }

  function removeItem(key) {
    var storage = getLocalStorage();
    if (!storage) return false;

    try {
      storage.removeItem(toStorageKey(key));
      return true;
    } catch (err) {
      return false;
    }
  }

  function getJSON(key, fallback) {
    var raw = getItem(key);
    if (raw === null || raw === undefined || raw === "") {
      return fallback === undefined ? null : fallback;
    }

    try {
      return JSON.parse(raw);
    } catch (err) {
      return fallback === undefined ? null : fallback;
    }
  }

  function setJSON(key, value) {
    try {
      return setItem(key, JSON.stringify(value));
    } catch (err) {
      return false;
    }
  }

  function isAvailable() {
    return getLocalStorage() !== null;
  }

  function keys() {
    var storage = getLocalStorage();
    var result = [];
    var i;

    if (!storage) return result;

    try {
      for (i = 0; i < storage.length; i += 1) {
        var key = storage.key(i);
        if (key && key.indexOf(PREFIX) === 0) {
          result.push(key);
        }
      }
    } catch (err) {
      return [];
    }

    return result;
  }

  function clear() {
    var allKeys = keys();
    var i;

    for (i = 0; i < allKeys.length; i += 1) {
      removeItem(allKeys[i]);
    }
  }

  return {
    PREFIX: PREFIX,
    isAvailable: isAvailable,
    getItem: getItem,
    setItem: setItem,
    removeItem: removeItem,
    getJSON: getJSON,
    setJSON: setJSON,
    keys: keys,
    clear: clear
  };
});

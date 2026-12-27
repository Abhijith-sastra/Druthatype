(function (root) {
  "use strict";

  var state = {
    initialized: false,
    soundEnabled: false,
    audioContext: null
  };

  function doc() {
    return typeof document !== "undefined" ? document : null;
  }

  function storage() {
    return root.DRUTHA && root.DRUTHA.storage;
  }

  function readPreference(key, fallback) {
    var store = storage();

    if (store && typeof store.getItem === "function") {
      var value = store.getItem(key);
      if (value !== null && value !== undefined) {
        return value;
      }
    }

    return fallback;
  }

  function writePreference(key, value) {
    var store = storage();

    if (store && typeof store.setItem === "function") {
      return store.setItem(key, String(value));
    }

    return false;
  }

  function getTheme() {
    var documentRef = doc();
    var theme = documentRef && documentRef.documentElement.getAttribute("data-theme");

    return theme === "light" ? "light" : "dark";
  }

  function setTheme(theme) {
    var nextTheme = theme === "light" ? "light" : "dark";
    var documentRef = doc();

    if (!documentRef) return nextTheme;

    documentRef.documentElement.setAttribute("data-theme", nextTheme);
    writePreference("theme", nextTheme);
    updateThemeButtons(nextTheme);

    return nextTheme;
  }

  function updateThemeButtons(theme) {
    var documentRef = doc();
    var buttons;
    var i;

    if (!documentRef) return;

    buttons = documentRef.querySelectorAll("[data-theme-toggle]");

    for (i = 0; i < buttons.length; i += 1) {
      buttons[i].setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
      buttons[i].setAttribute("data-theme-state", theme);
    }
  }

  function isSoundEnabled() {
    return readPreference("sound", "false") === "true";
  }

  function setSoundEnabled(enabled) {
    state.soundEnabled = !!enabled;
    writePreference("sound", state.soundEnabled ? "true" : "false");
    updateSoundButtons(state.soundEnabled);

    if (state.soundEnabled) {
      playClick();
    }

    return state.soundEnabled;
  }

  function updateSoundButtons(enabled) {
    var documentRef = doc();
    var buttons;
    var i;
    var j;
    var icons;

    if (!documentRef) return;

    buttons = documentRef.querySelectorAll("[data-sound-toggle]");

    for (i = 0; i < buttons.length; i += 1) {
      buttons[i].setAttribute("aria-pressed", enabled ? "true" : "false");
      buttons[i].setAttribute("data-sound-state", enabled ? "on" : "off");

      icons = buttons[i].querySelectorAll("[data-icon-on], [data-icon-off]");
      for (j = 0; j < icons.length; j += 1) {
        icons[j].hidden = icons[j].getAttribute("data-icon-on") !== null ? !enabled : enabled;
      }
    }
  }

  function getAudioContext() {
    var AudioContextCtor = root.AudioContext || root.webkitAudioContext;

    if (!AudioContextCtor) {
      return null;
    }

    try {
      if (!state.audioContext) {
        state.audioContext = new AudioContextCtor();
      }

      if (state.audioContext.state === "suspended" && typeof state.audioContext.resume === "function") {
        state.audioContext.resume();
      }

      return state.audioContext;
    } catch (err) {
      return null;
    }
  }

  function playClick() {
    var context;
    var oscillator;
    var gain;

    if (!isSoundEnabled()) {
      return false;
    }

    context = getAudioContext();
    if (!context) {
      return false;
    }

    try {
      oscillator = context.createOscillator();
      gain = context.createGain();

      oscillator.type = "square";
      oscillator.frequency.setValueAtTime(180, context.currentTime);
      gain.gain.setValueAtTime(0.035, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.02);

      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(context.currentTime);
      oscillator.stop(context.currentTime + 0.02);

      return true;
    } catch (err) {
      return false;
    }
  }

  function initThemeToggle() {
    var buttons = doc().querySelectorAll("[data-theme-toggle]");
    var i;

    updateThemeButtons(getTheme());

    for (i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function () {
        setTheme(getTheme() === "dark" ? "light" : "dark");
      });
    }
  }

  function initSoundToggle() {
    var buttons = doc().querySelectorAll("[data-sound-toggle]");
    var i;

    state.soundEnabled = isSoundEnabled();
    updateSoundButtons(state.soundEnabled);

    for (i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function () {
        setSoundEnabled(!isSoundEnabled());
      });
    }
  }

  function closeNav(nav) {
    var toggles;
    var i;

    if (!nav) return;

    nav.classList.remove("is-open");
    toggles = doc().querySelectorAll("[data-nav-toggle]");
    for (i = 0; i < toggles.length; i += 1) {
      toggles[i].setAttribute("aria-expanded", "false");
    }
  }

  function initMobileNav() {
    var documentRef = doc();
    var nav = documentRef.querySelector("[data-nav]");
    var toggles = documentRef.querySelectorAll("[data-nav-toggle]");
    var closers = documentRef.querySelectorAll("[data-nav-close]");
    var links = nav ? nav.querySelectorAll("a") : [];
    var i;

    function isMobileNav() {
      var limit = documentRef.documentElement.getAttribute("data-section") === "institute" ? 1152 : 896;
      return window.innerWidth <= limit;
    }

    function closeForBreakpoint() {
      if (!isMobileNav()) {
        closeNav(nav);
      }
    }

    for (i = 0; i < toggles.length; i += 1) {
      toggles[i].addEventListener("click", function () {
        var isOpen = nav && nav.classList.contains("is-open");
        if (nav) {
          nav.classList.toggle("is-open", !isOpen);
        }
        this.setAttribute("aria-expanded", isOpen ? "false" : "true");
      });
    }

    for (i = 0; i < closers.length; i += 1) {
      closers[i].addEventListener("click", function () {
        closeNav(nav);
      });
    }

    for (i = 0; i < links.length; i += 1) {
      links[i].addEventListener("click", function () {
        closeNav(nav);
      });
    }

    documentRef.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeNav(nav);
      }
    });

    documentRef.addEventListener("click", function (event) {
      if (!nav || !nav.classList.contains("is-open")) return;
      var target = event.target;
      if (nav.contains(target)) return;
      var actions = documentRef.querySelector(".header-actions");
      if (actions && actions.contains(target)) return;
      closeNav(nav);
    });

    window.addEventListener("resize", closeForBreakpoint);
  }

  function init() {
    var documentRef = doc();

    if (state.initialized || !documentRef) {
      return;
    }

    state.initialized = true;
    initThemeToggle();
    initSoundToggle();
    initMobileNav();
  }

  function boot() {
    var documentRef = doc();

    if (!documentRef) {
      return;
    }

    if (documentRef.readyState === "loading") {
      documentRef.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  }

  boot();

  root.DRUTHA = root.DRUTHA || {};
  root.DRUTHA.app = {
    init: init,
    getTheme: getTheme,
    setTheme: setTheme,
    isSoundEnabled: isSoundEnabled,
    setSoundEnabled: setSoundEnabled,
    playClick: playClick
  };
})(typeof window !== "undefined" ? window : globalThis);

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }

  var api = factory();
  root.DRUTHA = root.DRUTHA || {};
  root.DRUTHA.scrollIntoPlay = api.scrollIntoPlay;
  root.DRUTHA.prefersReducedMotion = api.prefersReducedMotion;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function prefersReducedMotion() {
    var win = typeof window !== "undefined" ? window : null;

    try {
      return !!(win && win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (err) {
      return false;
    }
  }

  function getBehavior(options) {
    if (options && options.behavior) {
      return options.behavior;
    }

    return prefersReducedMotion() ? "auto" : "smooth";
  }

  function scrollIntoPlay(element, options) {
    var win = typeof window !== "undefined" ? window : null;

    if (!element || !win) {
      return false;
    }

    try {
      if (typeof element.scrollIntoView === "function") {
        element.scrollIntoView({
          behavior: getBehavior(options),
          block: "center",
          inline: "nearest"
        });
        return true;
      }
    } catch (err) {
      // Fall through to manual scrolling.
    }

    try {
      var rect = element.getBoundingClientRect();
      var top = win.pageYOffset + rect.top - (win.innerHeight - rect.height) / 2;
      win.scrollTo(0, Math.max(0, top));
      return true;
    } catch (err) {
      return false;
    }
  }

  return {
    scrollIntoPlay: scrollIntoPlay,
    prefersReducedMotion: prefersReducedMotion
  };
});

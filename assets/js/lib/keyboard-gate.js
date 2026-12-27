(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }

  root.DRUTHA = root.DRUTHA || {};
  root.DRUTHA.keyboardGate = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var overridden = false;

  function getWindow() {
    return typeof window !== "undefined" ? window : null;
  }

  function shouldGate() {
    var win = getWindow();
    var coarse = false;

    if (!win || overridden) {
      return false;
    }

    try {
      coarse = !!(win.matchMedia && win.matchMedia("(pointer: coarse)").matches);
    } catch (err) {
      coarse = false;
    }

    return coarse && win.innerWidth < 768;
  }

  function markOverride() {
    overridden = true;
    return true;
  }

  function resetOverride() {
    overridden = false;
  }

  function hideGate(gate) {
    if (gate && gate.parentNode) {
      gate.parentNode.removeChild(gate);
    }
  }

  function createGateElement(onContinue) {
    var doc = getWindow().document;
    var gate = doc.createElement("section");
    var iconWrap = doc.createElement("div");
    var title = doc.createElement("h2");
    var text = doc.createElement("p");
    var actions = doc.createElement("div");
    var button = doc.createElement("button");

    gate.className = "keyboard-gate";
    gate.setAttribute("role", "alert");

    iconWrap.className = "keyboard-gate__icon";
    iconWrap.textContent = "KBD";

    title.className = "keyboard-gate__title";
    title.textContent = "Physical keyboard recommended";

    text.className = "keyboard-gate__text";
    text.textContent = "DruthaType games play best with a physical keyboard. Touch screens can make timed typing frustrating.";

    actions.className = "keyboard-gate__actions";

    button.type = "button";
    button.className = "btn btn--primary";
    button.textContent = "I have a physical keyboard connected — show the game anyway";
    button.addEventListener("click", function () {
      markOverride();
      hideGate(gate);
      if (typeof onContinue === "function") {
        onContinue();
      }
    });

    actions.appendChild(button);
    gate.appendChild(iconWrap);
    gate.appendChild(title);
    gate.appendChild(text);
    gate.appendChild(actions);

    return gate;
  }

  function mountKeyboardGate(container, onContinue) {
    var target = container;

    if (!shouldGate()) {
      return { visible: false, gate: null };
    }

    if (typeof target === "string") {
      target = getWindow().document.querySelector(target);
    }

    if (!target) {
      return { visible: false, gate: null };
    }

    var gate = createGateElement(onContinue);
    target.appendChild(gate);

    return { visible: true, gate: gate };
  }

  return {
    shouldGate: shouldGate,
    mountKeyboardGate: mountKeyboardGate,
    markOverride: markOverride,
    resetOverride: resetOverride
  };
});

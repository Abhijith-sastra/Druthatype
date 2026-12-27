(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }

  root.DRUTHA = root.DRUTHA || {};
  root.DRUTHA.nameValidator = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var NAME_PATTERN = /^[a-zA-Z0-9 ._-]+$/;

  function sanitize(input) {
    return String(input === null || input === undefined ? "" : input)
      .trim()
      .replace(/\s+/g, " ");
  }

  function validateDisplayName(input) {
    var sanitized = sanitize(input);

    if (!sanitized) {
      return {
        valid: false,
        sanitized: "",
        reason: "Name is required."
      };
    }

    if (sanitized.length < 2 || sanitized.length > 40) {
      return {
        valid: false,
        sanitized: sanitized,
        reason: "Name must be 2-40 characters."
      };
    }

    if (!NAME_PATTERN.test(sanitized)) {
      return {
        valid: false,
        sanitized: sanitized,
        reason: "Name can only contain letters, numbers, spaces, periods, underscores, and hyphens."
      };
    }

    return {
      valid: true,
      sanitized: sanitized,
      reason: null
    };
  }

  return {
    validateDisplayName: validateDisplayName,
    sanitize: sanitize
  };
});

(function (root) {
  var config = {
    leaderboardEndpoint: "https://script.google.com/macros/s/AKfycbyyPAEKoFExAEeUt2xG2eHi9Lvbo-Gy5hw-gLc0Ewn3cU-wKFB8W6GArW_d5pjxH6t0RA/exec"
  };

  if (typeof module === "object" && module.exports) {
    module.exports = config;
  }

  if (root) {
    root.DRUTHA_CONFIG = config;
  }
})(typeof window !== "undefined" ? window : globalThis);

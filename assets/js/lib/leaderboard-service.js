(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }

  root.DRUTHA = root.DRUTHA || {};
  root.DRUTHA.leaderboardService = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function unavailable(reason) {
    return {
      status: "unavailable",
      reason: reason || "Leaderboard is unavailable.",
      isNewRecord: false,
      rank: null
    };
  }

  function unavailableFetch(reason) {
    var result = unavailable(reason);
    result.records = [];
    return result;
  }

  function rejected(reason) {
    return {
      status: "rejected",
      reason: reason || "The leaderboard rejected this submission.",
      isNewRecord: false,
      rank: null
    };
  }

  function accepted(data) {
    return {
      status: "accepted",
      reason: null,
      isNewRecord: !!(data && data.isNewRecord),
      rank: data && typeof data.rank === "number" ? data.rank : null
    };
  }

  function safeJson(response) {
    if (!response || typeof response.json !== "function") {
      return Promise.resolve({});
    }

    return response.json().catch(function () {
      return {};
    });
  }

  function defaultFetch() {
    if (typeof window !== "undefined" && typeof window.fetch === "function") {
      return window.fetch.bind(window);
    }

    return null;
  }

  function createLeaderboardService(options) {
    var settings = options || {};
    var endpoint = String(settings.endpoint || "").trim();
    var fetchImpl = typeof settings.fetchImpl === "function" ? settings.fetchImpl : defaultFetch();

    function isConfigured() {
      return endpoint.length > 0;
    }

    function fetchLeaderboard(gameId) {
      var separator;
      var url;

      if (!isConfigured() || !fetchImpl) {
        return Promise.resolve(unavailableFetch("Leaderboard endpoint is not configured."));
      }

      separator = endpoint.indexOf("?") === -1 ? "?" : "&";
      url = endpoint + separator + "action=leaderboard&game=" + encodeURIComponent(gameId);

      try {
        return Promise.resolve(fetchImpl(url, {
          method: "GET"
        })).then(function (response) {
          return safeJson(response).then(function (data) {
            if (!response || !response.ok) {
              return unavailableFetch("Leaderboard request failed.");
            }

            return {
              status: "ok",
              records: data && Array.isArray(data.records) ? data.records : []
            };
          });
        }).catch(function () {
          return unavailableFetch("Leaderboard is unreachable.");
        });
      } catch (err) {
        return Promise.resolve(unavailableFetch("Leaderboard is unreachable."));
      }
    }

    function submitScore(payload) {
      var body;

      if (!isConfigured() || !fetchImpl) {
        return Promise.resolve(unavailable("Leaderboard endpoint is not configured."));
      }

      try {
        body = JSON.stringify(payload || {});
      } catch (err) {
        return Promise.resolve(rejected("Invalid leaderboard payload."));
      }

      try {
        return Promise.resolve(fetchImpl(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "text/plain;charset=utf-8"
          },
          body: body
        })).then(function (response) {
          return safeJson(response).then(function (data) {
            if (!response || !response.ok || (data && data.rejected)) {
              return rejected(data && data.reason);
            }

            return accepted(data || {});
          });
        }).catch(function () {
          return unavailable("Leaderboard is unreachable.");
        });
      } catch (err) {
        return Promise.resolve(unavailable("Leaderboard is unreachable."));
      }
    }

    return {
      isConfigured: isConfigured,
      fetchLeaderboard: fetchLeaderboard,
      submitScore: submitScore
    };
  }

  return {
    createLeaderboardService: createLeaderboardService
  };
});

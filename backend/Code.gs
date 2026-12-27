const SHEET_NAME = 'Scores';
const LEADERBOARD_CACHE_TTL = 600;

const VALID_DIFFICULTIES = { easy: true, standard: true, hard: true };

const GAME_RULES = {
  'word-cascade': {
    label: 'pts',
    maxPrimary: 25000,
    minSecondary: 1,
    maxSecondary: 10
  },
  'precision-test': {
    label: 'WPM',
    maxPrimary: 220,
    minSecondary: 85,
    maxSecondary: 100
  },
  'sparsha-mastery': {
    label: '%',
    maxPrimary: 100,
    minSecondary: 0,
    maxSecondary: 220
  },
  'flow-rally': {
    label: 'WPM',
    maxPrimary: 220,
    minSecondary: 0,
    maxSecondary: 100
  }
};

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function normalizeTimestamp(val) {
  if (val instanceof Date) return val.toISOString();
  const parsed = Date.parse(String(val));
  if (!Number.isNaN(parsed)) return new Date(parsed).toISOString();
  return String(val || '');
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow([
      'Timestamp', 'Game', 'Difficulty', 'FullName',
      'PrimaryMetric', 'SecondaryMetric', 'MetricsDisplay'
    ]);
  }
  return sheet;
}

function sortRecords(records) {
  return records.sort(function (a, b) {
    if (b.primaryMetric !== a.primaryMetric) return b.primaryMetric - a.primaryMetric;
    if (b.secondaryMetric !== a.secondaryMetric) return b.secondaryMetric - a.secondaryMetric;
    return String(a.timestamp).localeCompare(String(b.timestamp));
  });
}

function loadGameRecords(sheet, game) {
  const rows = sheet.getDataRange().getValues().slice(1);
  const filtered = rows
    .filter(function (row) { return String(row[1]) === game; })
    .map(function (row) {
      return {
        timestamp: normalizeTimestamp(row[0]),
        game: String(row[1]),
        difficulty: String(row[2] || 'standard'),
        fullName: String(row[3]),
        primaryMetric: Number(row[4]),
        secondaryMetric: Number(row[5]),
        metricsDisplay: String(row[6] || '')
      };
    });
  return sortRecords(filtered);
}

function leaderboardCacheKey(game) {
  return 'lb_' + game;
}

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'leaderboard';
  const game = (e && e.parameter && e.parameter.game) || '';
  if (action !== 'leaderboard' || !GAME_RULES[game]) {
    return jsonResponse({ records: [] });
  }

  const cache = CacheService.getScriptCache();
  const cacheKey = leaderboardCacheKey(game);
  const cached = cache.get(cacheKey);
  if (cached) {
    return jsonResponse({ records: JSON.parse(cached) });
  }

  const ranked = loadGameRecords(getSheet(), game)
    .slice(0, 50)
    .map(function (rec, idx) {
      return Object.assign({}, rec, { rank: idx + 1 });
    });
  cache.put(cacheKey, JSON.stringify(ranked), LEADERBOARD_CACHE_TTL);
  return jsonResponse({ records: ranked });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(5000);
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ rejected: true, reason: 'Empty request body.' });
    }
    const body = JSON.parse(e.postData.contents);
    const game = String(body.game || '');
    const rule = GAME_RULES[game];
    if (!rule) {
      return jsonResponse({ rejected: true, reason: 'Unknown game ID.' });
    }

    const difficulty = String(body.difficulty || 'standard').toLowerCase();
    if (!VALID_DIFFICULTIES[difficulty]) {
      return jsonResponse({ rejected: true, reason: 'Invalid difficulty level.' });
    }

    const fullName = String(body.fullName || '').trim().replace(/\s+/g, ' ');
    if (fullName.length < 2 || fullName.length > 40 || !/^[a-zA-Z0-9 ._-]+$/.test(fullName)) {
      return jsonResponse({ rejected: true, reason: 'Enter a valid name (2-40 letters, numbers, spaces, . _ -).' });
    }

    const primary = Number(body.primaryMetric);
    const secondary = Number(body.secondaryMetric);
    if (!Number.isFinite(primary) || primary <= 0 || primary > rule.maxPrimary) {
      return jsonResponse({ rejected: true, reason: 'Score failed validation bounds.' });
    }
    if (!Number.isFinite(secondary) || secondary < rule.minSecondary || secondary > rule.maxSecondary) {
      return jsonResponse({ rejected: true, reason: 'Secondary metric failed validation bounds.' });
    }

    const sheet = getSheet();
    const nowIso = new Date().toISOString();
    const rawDisplay = String(body.metricsDisplay || (primary + ' ' + rule.label));
    const metricsDisplay = rawDisplay.replace(/[<>]/g, '').slice(0, 60);
    sheet.appendRow([nowIso, game, difficulty, fullName, primary, secondary, metricsDisplay]);
    CacheService.getScriptCache().remove(leaderboardCacheKey(game));

    const rankedAfter = loadGameRecords(sheet, game);
    let rank = rankedAfter.length;
    for (let i = 0; i < rankedAfter.length; i++) {
      if (
        rankedAfter[i].timestamp === nowIso &&
        rankedAfter[i].fullName === fullName &&
        rankedAfter[i].primaryMetric === primary
      ) {
        rank = i + 1;
        break;
      }
    }

    return jsonResponse({
      rejected: false,
      isNewRecord: rank === 1,
      rank: rank
    });
  } catch (err) {
    return jsonResponse({ rejected: true, reason: 'Invalid submission payload.' });
  } finally {
    lock.releaseLock();
  }
}

# DruthaType Leaderboard Backend

Google Apps Script + Google Sheets backend for the Hall of Fame and score
submission. No server, no database — one Sheet, one Web App deployment.

## Files

- `Code.gs` — the entire backend. Handles `doGet` (leaderboard reads) and
  `doPost` (score submissions with validation).

## One-time setup (~5 minutes)

1. Go to <https://sheets.google.com> and create a new blank spreadsheet.
   Name it anything (e.g. "DruthaType Scores").

2. In the Sheet, open **Extensions → Apps Script**.

3. Delete the default `Code.gs` contents and paste the full contents of
   `backend/Code.gs` from this repo.

4. Save (Ctrl+S). The script is bound to the spreadsheet, so
   `SpreadsheetApp.getActiveSpreadsheet()` resolves automatically — no ID
   configuration needed.

5. Click **Deploy → New deployment**:
   - Type: **Web app**
   - Description: anything (e.g. "DruthaType leaderboard")
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click **Deploy**, authorize the script when prompted, and copy the
     **Web app URL** (ends in `/exec`).

6. In `assets/js/config.js`, set:

   ```js
   leaderboardEndpoint: "https://script.google.com/macros/s/XXXXXXXX/exec"
   ```

   Paste the `/exec` URL exactly as copied.

## How it works

- `GET <endpoint>?action=leaderboard&game=<game-id>` returns the top 50
  records for that game, sorted by primary metric desc → secondary metric
  desc → timestamp asc. Each record gets a `rank` field.
- `POST <endpoint>` accepts a JSON body:
  `{ game, difficulty, fullName, primaryMetric, secondaryMetric, metricsDisplay }`
  Validates game ID, difficulty (`easy|standard|hard`), name (2–40 chars,
  safe charset), and per-game score bounds before appending a row to the
  `Scores` sheet. Returns `{ rejected, isNewRecord, rank }`.
- The `Scores` sheet is created automatically on first write, with headers:
  `Timestamp, Game, Difficulty, FullName, PrimaryMetric, SecondaryMetric, MetricsDisplay`.

## Per-game validation bounds

| Game            | Primary (max) | Secondary range | Label |
|-----------------|---------------|-----------------|-------|
| word-cascade    | 25000 pts     | 1–10            | pts   |
| precision-test  | 220 WPM       | 85–100          | WPM   |
| sparsha-mastery | 100 %         | 0–220           | %     |
| flow-rally      | 220 WPM       | 0–100           | WPM   |

## Notes

- The client POSTs with `Content-Type: text/plain` — Apps Script reads
  `e.postData.contents` regardless, and this avoids CORS preflight.
- Deployments expire if the script's authorization is revoked; re-deploy
  (Manage deployments → edit → New version) if the endpoint starts failing.
- Until `leaderboardEndpoint` is set, the Hall of Fame shows a clean
  "not connected" state and score submissions report "not configured" —
  nothing breaks.

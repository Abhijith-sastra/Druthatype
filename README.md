# DruthaType

A free typing-practice platform — an institute portal plus four browser-based
typing games with a live leaderboard. Pure static HTML/CSS/ES5-JavaScript —
no build step, no frameworks, no server.

**Live:** https://abhijith-sastra.github.io/Druthatype/

## What's inside

### Institute portal
- Landing page with programs, methodology, WPM skill tiers, and FAQ
- About, Founder, Courses, FAQ, Contact, Gallery, Privacy Policy pages
- Consistent Deep Teal & Alabaster design system (`assets/css/tokens.css`)

### Typing Games (`/typing-games/`)
| Game | Path | Style |
|---|---|---|
| Word Cascade | `games/word-cascade/` | Falling words — type before they land |
| Precision Test | `games/precision-test/` | Timed passages, accuracy-first |
| Sparsha Mastery | `games/sparsha-mastery/` | Level-based Devanagari drills |
| Flow Rally | `games/flow-rally/` | Speed passages with live tempo |

Each game has Easy / Standard / Hard difficulties, a results screen with
name submission to the leaderboard, and progress stored in `localStorage`.

### Hall of Fame (`/hall-of-fame/`)
Live global leaderboards per game and difficulty, with Top-3 podium display.

### Typing Tips (`/typing-tips/`)
Finger-placement diagrams, posture guide, 10 practice habits, WPM benchmarks.

## Architecture

```
index.html, about/, courses/, ...   # static pages (no build)
assets/css/                          # design tokens + component styles
assets/js/
  config.js                          # leaderboardEndpoint lives here
  lib/engines/                       # per-game pure game engines (ES5)
  lib/leaderboard-service.js         # fetch wrapper for the backend
  pages/                             # per-page UI modules
backend/Code.gs                      # Google Apps Script leaderboard API
backend/README.md                    # backend deployment guide
```

## Leaderboard backend

Scores are stored in a Google Sheet via a Google Apps Script Web App
(`backend/Code.gs`). The deployed endpoint URL is configured in
`assets/js/config.js` → `leaderboardEndpoint`. Until configured, the site
runs fully — leaderboards show a clean "not connected" state and progress
stays local.

See `backend/README.md` for the one-time deployment steps (~5 min).

## Development

No build tools required — serve the folder statically:

```bash
# any static server works, e.g.:
python -m http.server 8000
# or
npx serve .
```

Then open `http://localhost:8000/`.

### Conventions

- Vanilla HTML/CSS/JS only — ES5 syntax in `assets/js/` (no `let`/`const`/arrow functions in page code).
- Theme tokens live in `assets/css/tokens.css` (`:root` + `[data-theme]`); never hardcode colors in components.
- All names/scores render via `textContent` (XSS-safe); the backend validates and sanitizes submissions.
- Progress uses `localStorage` via `assets/js/lib/storage.js`.

## Deployment

Live at **https://abhijith-sastra.github.io/Druthatype/** — hosted free on
GitHub Pages. Every push to `main` auto-deploys within ~1 minute; no build
step or CI config needed.

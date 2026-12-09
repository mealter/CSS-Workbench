# Browser caching and application updates

## Findings (production, 2026-12-09)
- **Headers:** Netlify serves every HTML, JS, CSS and image file with `Cache-Control: public,max-age=0,must-revalidate` plus an ETag. `admin.html` is `no-store` and `leaderboard.html` is `no-cache`.
  - **Normal navigation and refresh:** the browser revalidates each file (a 304 when unchanged), so a new page load already gets the current deploy. Ctrl+Shift+R is not needed for that.
  - **No other cache layer:** there is no service worker, and no `immutable` or long `max-age` anywhere, so heuristic caching does not apply.
- **The real gap is pages left open.** A tab opened before a deploy keeps running the old JavaScript, including the old synchronisation code, until it is reloaded. Nothing told it a deploy had happened. Students keep lesson tabs open for hours, so this is the realistic way outdated sync code keeps talking to a newer API.
- **Mixed versions were possible:** asset URLs had no version. A deploy landing between the HTML request and its script requests, or any intermediate cache ignoring revalidation, could pair new HTML with an old script.

## What changed
- **Content-stamped assets:** `ops/stamp-assets.mjs` rewrites every local script and stylesheet reference in `index.html`, `admin.html` and `leaderboard.html` to `name.js?v=<content hash>`. It writes the app version into `<meta name="wb-version">` and `public/version.json`.
  - **What the version covers:** all public files and the server code, so an API-only change also counts as a new version.
  - **Safeguards:** `tests/asset-version.test.mjs` fails on stale stamps, and `ops/12-cutover.ps1 -Stage release` refuses to deploy them. After changing `public/`, `server/` or `netlify/functions/`, run `node ops/stamp-assets.mjs` and commit.
- **Headers:** `/` and `/index.html` are explicitly `no-cache` and `/version.json` is `no-store`. Assets keep revalidating; no immutable caching is used, because Netlify serves a path's latest file whatever its query string, so revalidation remains the safe choice.
- **Update notice** (`public/app-update.js`, on all three pages): the page compares its own version with `/version.json`.
  - **When it checks:** 20 s after opening, every 10 minutes while visible, and on becoming visible or coming back online. This is a static file, not a function call, so it doesn't use the analytics budget.
  - **What it shows:** when a newer version exists, an Uzbek banner — "Platformaning yangi versiyasi tayyor. Yangilash ishingizni o‘chirmaydi." with **Yangilash** and **Keyinroq** (snoozes for 30 minutes).
  - **Never automatic:** it never reloads by itself and never touches localStorage.
  - **Student page guard:** "Yangilash" first waits (up to 20 s) for the server to confirm every change. If coursework is unsynced (offline, conflict or save error), or a weekly test is unfinished, it refuses with an explanation and reloads nothing. Drafts stay in localStorage as before.
  - **Teacher page guard:** a typed password or an unsaved rename blocks the reload.
  - **Leaderboard:** nothing to save, so it reloads directly.
- **Monitoring:** API requests carry an `X-WB-Version` header. The function logs `{"event":"workbench_client","action":"getSession","version":…}` on page loads, and `version:"legacy"` for saves from pages older than this release. The log contains no identity. Legacy lines stop once every old tab has been reloaded.

## Limits
- **Old tabs:** pages opened before this release do not contain the notice. They update at their next reload, logout or new login; the `legacy` log lines show whether any are still syncing.
- **Weekly tests:** an unfinished weekly test blocks "Yangilash" until it is submitted. Its answers stay saved on the device either way.

Tests: `tests/app-update-browser.mjs` (screenshots in `docs/update-screenshots/`) and `tests/asset-version.test.mjs`.

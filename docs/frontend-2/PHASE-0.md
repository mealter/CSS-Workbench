# Phase 0 — foundations: results

Date: 9 December 2026. Branch `frontend-modernization` (local, not pushed). Nothing was deployed. Production, its database, `netlify/functions`, `server/`, `db/` and every `public/*.js` engine are unchanged.

## What exists now

- **`/v2/`** — `web2/integrated/` is built by `npm run build:v2` into `public/v2/`, which is committed. Netlify keeps publishing `public/` with no build step.
- **Real engines, unchanged.** The page loads the same engine files as the classic page, in the same order, with the same content stamps: curriculum, course checks, HTML engine, progress summary, activity, `account.js` and the update notice. `weekly.js` is not loaded yet; weekly tests move in phase 4.
- **What works in `/v2/`.** All of these run through the unchanged `account.js`, with the same storage keys and server calls as the classic page:
  - sign-in and registration;
  - forced password change;
  - session restore;
  - autosave, offline drafts, the 409 merge and the conflict choice;
  - recovery copies and their "↺" restore buttons;
  - the activity notice and activity tracking;
  - logout across tabs;
  - the update notice and its unsaved-work guard.
- **Home screen.** It shows real progress, computed by `summarizeCourses` on the live state. "Davom etish" opens the next unfinished exercise in the classic editor (`/#<topic>-<n>`), because the editor moves in phase 3.
- **Access.** `/v2/` is linked from nowhere and carries `noindex` (meta tag and `X-Robots-Tag`). A test fails if any classic page ever links to it. See the first blocker below.

## DOM ownership (the React ↔ `account.js` boundary)

| Owner | What | Rule |
|---|---|---|
| Engines (`account.js`, the activity notice) | All 40 elements `account.js` looks up, plus `#activityInfo`, `#activityNotice`, `#activityOk` and `#v2EditorHost` | Static markup in `web2/integrated/index.html`. React never renders, re-renders, removes or changes them or their attributes. |
| React | Only the children of `[data-react-slot]` elements: backdrop, clock, nav, sync icon, screen | Slots carry no ids and start empty. There is one React root; the other slots are portals. |
| React reads the engines | `#app`, `#who`, `#sync`, `#pending`, `#resolve`, `#percent` | One `MutationObserver` feeds a read-only `useSyncExternalStore` (`src/legacy/accountView.ts`). |
| Coursework state | `{done, code, answers}` | Lives in a module outside React (`src/legacy/coursework.ts`). It is passed to `createAccount` as `read`/`restore`. React writes only through `setCode`/`setDone`/`setAnswers`, which call `account.changed()` exactly where the classic `saveStore()` does. |

The engines start once per page (`bootEngines()` is memoised). React mounting, unmounting or remounting cannot create a second account, tracker, listener, timer or Web Lock. `tests/v2-build.test.mjs` enforces the markup rules: every id `account.js` uses exists exactly once, the slots are empty and id-free, and the script order matches the classic page.

## Safety checks — `tests/v2-integration.mjs`: ALL PASS

The checks run against a fresh, disposable database on a localhost PostgreSQL cluster, through the real API handler, using synthetic accounts.

| # | Requirement | What the test does | Result |
|---|---|---|---|
| 1 | Remounting cannot erase unsaved work | Edits offline, remounts the whole React tree 5 times, checks the draft and the pending notice, then reconnects and checks the server. | PASS (boots, accounts, trackers = 1/1/1) |
| 2 | Listeners are not registered twice | Counts window/document listeners for pagehide, visibilitychange, storage, online, offline, freeze and keydown before and after 10 remounts. | PASS (identical, and the same as the classic page except the classic page's own keyboard shortcut) |
| 3 | Activity is not tracked twice | Counts uploads in the first 45 s after 10 remounts. | PASS (exactly 1 upload; one tracker) |
| 4 | Navigation does not interrupt a pending save | Delays the server save by 2.5 s, edits, and leaves at once through "Davom etish". | PASS (the save made on leaving reached the server, and the classic editor shows it) |
| 5 | Switching interfaces does not corrupt progress | Completes an exercise in the classic page, opens React, edits there, and returns to the classic page. | PASS (same percentage line, no extra save on opening React (the revision is unchanged), edit visible in the classic editor, completion kept) |
| 6 | Recovery copies stay available | Creates a school-offline vs home edit clash on the same lesson. | PASS (React offers the copy, the classic page in the same browser offers it too, restoring it saves it, and the replaced version is kept) |
| 7 | Session expiry and sign-in again | Clears the session cookie, then edits. | PASS (401 leads to reload and the sign-in form; the draft survives; after signing in the server has the edit) |
| 8 | Classic and React tabs open together | Both tabs edit the same lesson, and React also edits another lesson. | PASS (the other lesson merges, the server keeps one version of the shared lesson and the other is a recovery copy offered in the tab, and logout in one tab signs out the other) |

## Regression

- Node unit suites: **49/49 pass** (the 45 existing tests plus the 4 in `tests/v2-build.test.mjs`).
- Classic browser suites, re-run unchanged on this branch: **all pass**. The suites are browser, sync-browser, auth-browser, app-update-browser, html-browser, weekly-browser, leaderboard-browser, cross-device-sync, recovery-safety and teacher-during-class.
- Build: `npm run verify:v2` (a fresh rebuild is byte-identical to the committed `public/v2`). The stale-build check in `tests/v2-build.test.mjs` runs in the normal `node --test` suite and needs no npm install.

## Performance — `tests/v2-perf.mjs` (data: `perf/phase0.json`)

**Setup.**
- Same stack, browser (Chrome, headless) and synthetic class of 30 students for both interfaces.
- API responses are delayed by 120 ms to model the hosted function and database; static files are served locally with gzip and ETag revalidation, as on Netlify.
- Medians of 3 runs. CPU ×4 is Chrome's CPU throttling, used as a weak school PC.
- Absolute numbers are lower bounds; use them for comparison only.

| Measurement | Classic ×1 | **v2 ×1** | Classic ×4 | **v2 ×4** |
|---|---:|---:|---:|---:|
| First visit: sign-in form usable | 1561 ms | **227 ms** | 1622 ms | **754 ms** |
| First contentful paint | 596 ms | **76 ms** | 628 ms | **268 ms** |
| Login → ready (server confirmed, home painted) | 379 ms | 394 ms | 528 ms | **460 ms** |
| Reload while signed in → ready | 181 ms | 177 ms | 282 ms | 346 ms |
| First-visit transfer (gzip) | 247 KB | 373 KB | — | — |
| Requests: first visit / reload | 17 / 19 | 17 / 19 | — | — |
| External requests (Google Fonts) | 2 | 0 | — | — |
| API calls at login / reload | 2 / 2 | 1 / 1 | — | — |
| JS heap after ready | 2.6 MB | 4.2 MB | 2.6 MB | 4.4 MB |
| DOM nodes / JS listeners | 442 / 83 | 711 / 778 | — | — |
| Idle signed-in page, steady state | version check + 1 activity upload | same | — | — |

**Reading the results.**
- The first visit is much faster. The classic page waits on the render-blocking Google Fonts stylesheet; `/v2/` serves its own fonts and parses the engines with `defer`.
- `/v2/` makes one fewer API call at login and reload only because `weeklyLatest` is not loaded until phase 4. That difference will disappear.
- **Where v2 is worse today:**
  - signed-in reload at CPU ×4: +64 ms;
  - transfer: +126 KB gzip;
  - heap: +1.6 MB.
- The cause is the React and Motion shell bundle: 135 KB gzip JS and 38 KB CSS. The 778 listeners are React's event delegation on 5 containers (one root plus 4 portals), not duplicates (see check 2).
- **Phase 1 targets:**
  - drop Motion from the entry bundle (CSS transitions are enough for the shell);
  - lazy-load screens;
  - get the signed-in reload at CPU ×4 to classic speed or better.

**Classic-only interactions (baseline for later phases).** These interactions do not exist in `/v2/` yet.

| Interaction | Classic ×1 | Classic ×4 | Moves in |
|---|---:|---:|---|
| Lesson navigation (median / max) | 10.5 / 21 ms | 26 / 90 ms | phase 3 |
| Exercise validation, click → result painted (median / max) | 5.2 / 9.6 ms | 11.1 / 34.8 ms | phase 3 |
| Editor keystroke events slower than 16 ms (p95 / max) | 16 / 16 ms | 24 / 24 ms | phase 3 |
| Leaderboard page → rows; slowest search keystroke | 291 ms; 40 ms | 559 ms; 88 ms | phase 1 |
| Teacher login → cards; search filter | 1076 ms; 10 ms | 1354 ms; 38 ms | phase 5 |

Each phase must meet or beat these numbers on the same harness before it asks for approval.

## Architectural decisions taken in phase 0

1. **Engine-owned markup is static HTML, not React.** This is the simplest boundary that cannot drift: React has no code path that touches those elements.
2. **Coursework state lives outside React.** Remounts cannot lose work, and `account.js` keeps calling `read()` on a live object exactly as before.
3. **One boot per page.** The guard protects against StrictMode, remounts and future route changes.
4. **The curriculum comes from the same globals** (`window.TOPICS`, `htmlTopics`). The step flattening is copied verbatim from `public/index.html`; see blocker 2.
5. **No new API calls, no backend change, and no cache-policy change beyond `no-cache` for `/v2/`.** `/v2/assets/*` uses the same revalidating cache as everything else, because `tests/asset-version.test.mjs` requires that nothing is cached as immutable. See blocker 4.
6. **Test hooks.** `window.wbV2Debug` exposes read-only counters plus `edit()` and `remount()`, used by the integration test. `edit()` writes through the same path an editor will use, so it gives no more access than the browser console already does.

## Blockers and decisions for you

1. **"Teacher-only" cannot be enforced without the backend.** Once deployed, `/v2/` is a static page that anyone with the URL can open. It still needs a normal student account, and it uses the same server checks. Real gating would need a server change (out of scope) or Netlify password protection (a paid plan). Options:
   - (a) keep the unlisted, `noindex` URL and share it only with you;
   - (b) deploy `/v2/` only to the staging site until selected-student testing starts. **(Recommended)**
2. **The CSS check runner is inline in `public/index.html`.** `runTests`, `renderInto`, the editor and router, and the step flattening live in the page's inline script, not in a `public/*.js` file. Phase 3 cannot reuse them without first moving that code, unchanged, into a new `public/lesson-engine.js` that the classic page loads. That is a behaviour-preserving refactor of the classic page. It must pass the full classic suite before and after, and needs your approval before phase 3.
3. **Hosted staging run.** Phase 0 was tested on a local staging stack (PostgreSQL 17, the real handler, synthetic accounts). A run on the hosted staging site needs a staging deploy, which needs your approval. It would use the existing `ops/` staging scripts, never `netlify deploy` drafts.
4. **Caching of `/v2/assets/*`.** The file names are content-hashed, so a long-lived cache would be safe and would remove about 15 revalidation requests from every reload. The current policy test forbids `immutable`; I left the policy unchanged. Your call.
5. **Existing browser suites against `/v2/`.** They drive classic-page selectors (`#ta`, `#checkBtn`, …), so the planned `WORKBENCH_UI_PATH` option only becomes useful once `/v2/` has those screens (phase 3). Until then, `tests/v2-integration.mjs` covers the integration risks.

## How to run

```powershell
# local PostgreSQL cluster on 127.0.0.1 (disposable); the tests create and drop their own databases
$env:WORKBENCH_LOCAL_TEST_URL = 'postgres://postgres@127.0.0.1:55432/postgres'
$env:NODE_PATH = "$env:LOCALAPPDATA\WorkbenchTools\test-tools\node_modules"
$env:CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
node tests/v2-stack.mjs            # http://localhost:4173/  (classic: /, React: /v2/, teacher: /admin.html)
node tests/v2-integration.mjs      # safety checks
node tests/v2-perf.mjs             # comparison → docs/frontend-2/perf/phase0.json
cd web2; npm run build:v2          # rebuild public/v2 and re-stamp pages;  npm run verify:v2  checks reproducibility
```

## Test runs (9 December 2026, Chrome 158 headless, Node 20.15, PostgreSQL 17.12 on localhost)

- `node --test tests/*.test.mjs`: 49 pass, 0 fail.
- 10 classic browser suites (listed under Regression): exit 0, ALL PASS.
- `tests/v2-integration.mjs`: 8 checks, ALL PASS.
- `npm run verify:v2`: reproducible, 17 files.
- `tests/v2-perf.mjs`: `perf/phase0.json`.

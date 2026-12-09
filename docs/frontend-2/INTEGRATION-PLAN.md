# Incremental integration plan — React frontend (Web Workbench 2.0)

Status: **proposal for approval.** Nothing here has been started against the live application, and no phase
deploys without your explicit approval.

## Ground rules

1. **No backend changes.** `netlify/functions/api.mjs`, `server/*` and the database stay exactly as they are. The new client calls the same `/api/workbench` actions (`getSession`, `saveProgress`, `login`, `leaderboard`, `weeklyGet`, `activityReport`, …).
2. **The tested engines are reused unchanged, not rewritten.** The new client loads the *same files* from `public/`, as classic scripts with their existing content-hash stamps, and calls the functions they define:

   | Live file | What the React client uses from it |
   |---|---|
   | `account.js` | `createAccount({legacyKey, topics, read, restore, activity})`: sign-in, sync, conflicts, recovery |
   | `activity.js` | `createActivityTracker({prefix, context, editor, request, notice})` |
   | `course-checks.js` | `courseTest()`, `courseLabels`: CSS validation |
   | `html-engine.js` | `htmlCheck()`, `htmlSetPreview()`: HTML preview (`sandbox=""`) and checks |
   | `curriculum.js`, `html-topics.js`, `expanded-topics.js` | `window.TOPICS`, `htmlTopics`, `expandedTopics`: the curriculum |
   | `progress-summary.js` | `summarizeCourses()`: course percentages, including teacher awards |
   | `weekly.js` | `weeklyApi()` and its local draft keys `cssworkbench.weekly.<user>.<test>` |
   | `leaderboard.js` | `window.LeaderboardRank`: competition ranking |
   | `app-update.js` | the update notice and `window.wbUpdateGuard` contract |

   A small typed facade (`web2/src/legacy.ts`) declares these globals for TypeScript. No logic is copied into React.
3. **Same data, same keys.**
   - Coursework stays in the same `{done, code, answers}` store, keyed by the same `topic/step` ids, under the same local key (`cssworkbench.v1`).
   - The old and new interfaces can be used alternately on the same account without migration.
   - Appearance settings use their own key and never touch coursework.
4. **The old interface stays the default** until the last phase. Every phase is reversible by a static change.
5. **Every phase runs the existing suites** (backend, PostgreSQL, sync, recovery, activity, weekly, leaderboard, teacher) plus new browser tests for the screens that phase adds. A phase is "done" only when all of them pass, it has been through the existing staging process, and you have approved it.

## The one real coupling: `createAccount` drives the DOM

`account.js` is not UI-free. It reads and writes about 40 elements by id:
- the sign-in form: `auth`, `credentials`, `username`, `password`, `submitAuth`, `switchAuth`, …
- sync status: `sync`, `pending`, `lastSync`, `percent`, `who`
- the conflict choice: `resolve`, `keepLocal`, `useCloud`, `conflictText`, …
- the recovered-drafts dialog: `recovered`, `recoveredList`, …
- the password change: `passwordDialog`, `changeForm`, …
- `logout` and `manualSync`

**Recommendation: keep the engine byte-identical.** A React component (`AccountHost`) renders elements with exactly those ids, styled in the new design. The engine fills them and attaches its handlers as it does today. React only *observes* them:
- the top-bar sync badge reads `#sync` / `#pending`;
- the app shows or hides the sign-in and conflict views when the engine toggles them.

Because nothing in the engine changes, the existing cross-device sync, recovery-safety and teacher-during-class suites keep proving the behaviour.

A later refactor that splits a DOM-free sync core out of `account.js` would make the React side cleaner, but it changes the synchronisation code. I would only propose it as a separate change, with its own approval and a full regression run. It is **not** part of this plan.

## Delivery shape

- **Same origin.** The React build is served from the same Netlify site under `/v2/`, so the API's origin check, cookies and sessions work unchanged.
- **The build is committed, not built on Netlify.** A script (`npm run build:site` in `web2/`) writes the bundle to `public/v2/`, and that output is committed. Netlify keeps publishing `public/` with no build step, exactly as now. This needs no `netlify.toml` build-command change and no new Netlify settings.
- **`/v2/index.html`** loads the legacy scripts first, then the React bundle. React code is ES modules, so it cannot collide with the legacy globals.
- **Hashing.** Vite already content-hashes its assets. `ops/stamp-assets.mjs` and `tests/asset-version.test.mjs` must be taught to accept (or skip) `public/v2/`. That is a small, reviewable change to tooling, not to the application.
- **Headers.** Add a `netlify.toml` header entry for `/v2/*`: `no-cache` on `index.html`, long-lived cache on hashed assets, and a CSP at least as strict as the current one. It needs a review for the inline style attributes that Motion sets.
- **Size.** Today's prototype sends about 195 KB (gzip) for the shell and 204 KB for the editor, which is prefetched while the browser is idle. I'd measure on a weak school PC before phase 3 and trim (for example, a lighter animation set) if needed.

## Phases

Each phase:
1. builds and runs the full suite locally;
2. goes through staging using the existing `ops/` staging-wave process;
3. waits for your approval;
4. is published through the existing cutover script, with its rollback.

Rough effort is in working sessions.

| # | Phase | What students see | Main risks / checks | Effort |
|---|---|---|---|---|
| 0 | **Foundations** | Nothing. | `/v2/` scaffold; legacy scripts loaded and typed; `AccountHost` with real sign-in, sync badge, conflict and recovery dialogs; asset-stamp and header changes. Tests: login, logout, conflict choice, recovered drafts, password change in `/v2/`. Existing suites unchanged. | 2–3 |
| 1 | **Read-only screens:** homepage, course explorer, Statistika, leaderboard | An opt-in link "Yangi ko‘rinish (sinov)". Progress is read from `getSession`; the leaderboard uses the same `leaderboard` action, categories, periods, privacy toggle and pagination. | Leaderboard semantics must match `leaderboard-pagination` and `class-leaderboard`. No writes in this phase, so it is low risk. | 2–3 |
| 2 | **Topic quizzes** | Quizzes in the new UI. | Answers are written to the same `answers` store and passed only when all answers are correct (`summarizeProgress`). Award overlay. | 1–2 |
| 3 | **Coding workspace** | Exercises in the new UI with CodeMirror. | **Highest risk.** CodeMirror replaces the textarea, so `account.changed()` must fire on the same edits that `saveStore()` fires on today. CSS checks keep using `courseTest()`; the prototype's computed-style checker is dropped. HTML preview and checks keep using `htmlSetPreview()` / `htmlCheck()` with `sandbox=""`. `createActivityTracker` receives CodeMirror's content element, which emits the same `input`/`keydown` events. Full run: cross-device sync, sync-browser, sync-load, recovery-safety, teacher-during-class, html-browser, html-isolation, html-merge-browser, reference solutions, activity-browser, display-scales. | 4–6 |
| 4 | **Weekly test** | Weekly tests in the new UI. | Same `weeklyGet` actions and local draft keys. The unfinished-test reload guard (`wbUpdateGuard.weeklyOpen`) must be kept. Run weekly-browser and weekly-load. | 2 |
| 5 | **Teacher dashboard** | The new roster and profile for teachers. | Reuse the same admin actions as `admin.js` / `admin-activity.js`: completion awards, password reset, activity report. Run teacher-dashboard, teacher-completion, password-reset-browser, postgres-dashboard. | 3–4 |
| 6 | **Make it the default** | `/` serves the new UI; the old UI stays at `/classic/` for one school term. | **Rollback:** point `/` back to the classic page (a static change, published through the existing cutover and rollback scripts). | 1 |
| 7 | **Skins from your artwork** | New appearances in Rice Studio. | Your images go into `web2/src/assets/art/`. Unlocks stay client-side presentation of progress the app already has. Stored unlocks or achievements would need a separate, additive, versioned migration and your approval. | per skin |

## Tests that need a small, test-only change

Several browser suites open the site root (`page.goto(origin)`). To run them against `/v2/` before phase 6, they need an entry-path option, for example `WORKBENCH_UI_PATH=/v2/`. That changes test files only, not the application. I'd add it in phase 0 so every later phase can run the real suites against the new client.

## What stays out of scope

- Any change to `netlify/functions`, `server/`, migrations, authentication, sync or recovery code.
- New API actions or paid services.
- An achievement backend.
- Moving the curriculum out of `public/*.js`. The React build reads it from the same globals, so step IDs can never drift.

## Decisions (owner, 9 December 2026)

1. Commit the compiled output under `public/v2/`, with reproducible builds and automated stale-build checks. Done in phase 0: `npm run build:v2`, `npm run verify:v2`, and `tests/v2-build.test.mjs`.
2. Keep Netlify's existing publishing configuration. No build step was added; `netlify.toml` only gained `no-cache` and `noindex` headers for `/v2/`.
3. Develop under `/v2/`.
4. Teacher-only access first, with selected students later. See PHASE-0.md, blocker 1, for what this can and cannot mean without a backend change.
5. Keep the classic interface for at least 30 days after the default switch (phase 6).

Phase 0 results, the DOM ownership rules, measurements and open blockers: [PHASE-0.md](PHASE-0.md).

### Corrections to the plan above after phase 0

- **Headers.** `/v2/assets/*` keeps the default revalidating cache. The existing policy test forbids `immutable`; this is PHASE-0.md blocker 4.
- **Engine-owned markup.** It is static HTML in `web2/integrated/index.html` rather than a React `AccountHost` component. That is stricter: React has no code path to those elements.
- **`WORKBENCH_UI_PATH`.** It moves to phase 3, when `/v2/` has the classic screens the suites drive.
- **Phase 3 prerequisite.** Move the inline lesson engine (`runTests`, `renderInto`, router, step flattening) from `public/index.html` into `public/lesson-engine.js`, unchanged (PHASE-0.md blocker 2).

### Status after phases 1–5 (9 December 2026)

Phases 1–5 are done and committed; results, the functionality comparison, performance and staging instructions are in
[INTEGRATION-RESULTS.md](INTEGRATION-RESULTS.md). Changes against the corrections above:
- **Headers.** `/v2/assets/*` is now `immutable` (owner-approved), and the cache-policy test was updated to allow it.
- **Lesson engine.** It was extracted into `public/lesson-engine.js` as planned.
- **Suite coverage of `/v2/`.** `WORKBENCH_UI_PATH` was not needed. Per-phase suites compare `/v2/` with the classic page action by action, and the teacher suites take `WB_ADMIN_PATH=/v2/admin.html`.
- **Phase 6 (default switch) has not started.** It needs your personal testing and approval first.


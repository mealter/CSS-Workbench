# Google Sheets–compatible production release — report for approval

Prepared 2026-12-07 by Claude. **Status: approved by the owner and DEPLOYED 2026-12-07 (~10:25 +05).**

| Deploy | ID | State |
|---|---|---|
| Release (Google-compatible) | `6b16423ee7949c99142ff166` | **published (live)** |
| Rollback-safe fallback | `6b164258b79120c912be4b3c` | draft, ready to publish |
| Previous production (`67b732b`) | `6b0cf63f90ba655428e4a3b9` | ready to republish (see §8 caveat) |

Verified after publishing: all 181 release files match the build byte-for-byte (SHA-1 via the Netlify API; the rollback draft matches 114/114). The page title is "Web Workbench" and the HTML course assets are served. `admin.html` returns 404, change-password is hidden, an API call without a session returns 401, and a foreign origin returns 403. Env vars, Apps Script and spreadsheet were not changed. No live student login was performed by Claude. **Published deploy locked** (owner request, 2026-12-07): pushes to `master` still build but do not go live. To ship a later build, unlock in Netlify (Deploys → "Start auto publishing") or publish a specific deploy explicitly; publishing the rollback deploy also works while locked. Log: `ops/reports/10-production-deploy.txt`.
To roll back: `powershell -ExecutionPolicy Bypass -File ops\google-compat\deploy.ps1 -Stage publish -DeployId 6b164258b79120c912be4b3c` (or the Netlify UI → Deploys → that deploy → "Publish deploy").

## 1. What production runs today (verified)

| Item | Value |
|---|---|
| Site | `css-mashqlar` (`https://css-mashqlar.netlify.app`), site id `b28a458d-a253-497e-baf5-ec3c0e919fab` |
| Published deploy | `6b0cf63f90ba655428e4a3b9` (2026-11-30 04:06 UTC) |
| Source | commit `67b732b` "haftalik updated" = current git `HEAD`. All 100 deployed files match `HEAD` byte-for-byte (SHA-1 compared via the Netlify API). Function: `api` (nodejs24.x) |
| Env (names only) | `GAS_URL`, `GAS_SECRET`, `SESSION_SECRET`, `SITE_ORIGIN` |
| Deploy trigger | **Git-linked to `github.com/mealter/CSS-Workbench`, branch `master`**: any push to `master` auto-deploys production |
| Backend | Google Apps Script speaking the `67b732b` protocol (`attempt`/`read`/`create`/`save`/weekly ops). Inferred from the live gateway; the production Apps Script project itself was not opened |

## 2. Why the whole working tree cannot ship

The working tree's gateway (`server/auth.mjs` + rewritten `netlify/functions/api.mjs`) uses **protocol 2**: salt challenge + keyed proof, `authStart`/`authFinish`, `sessionRead`/`sessionInfo`, and teacher operations. The production Apps Script answers a protocol-2 gateway with *HTTP 503 "Hisoblar xizmati yangilanmoqda"* for every login (documented in `docs/STAGING-AND-ROLLBACK.md`). Shipping it would lock every student out unless the production Apps Script is also replaced. You ruled that out for this release.

## 3. The release candidate

Built reproducibly by `node ops/google-compat/build.mjs <outDir>`:

- **Base:** the exact production commit `67b732b` (`git archive`). The gateway's auth, sessions, cookies, weekly tests, leaderboard and Apps Script protocol are byte-identical to production.
- **Overlay (182 files from the working tree):** `public/index.html`, `account.js`, `account.css`, `progress-summary.js`, `weekly.js`, `html-engine.js`, `html-topics.js`, 66 HTML goal images, `server/progress.cjs`.
- **Patches (each asserted to apply exactly once):**
  1. `api.mjs`: after `read`/`create`, derive `htmlTotal`/`htmlPercentage`/`htmlMarks` from the state the legacy script already returns. The shim is pure computation, with no backend call (enforced by a test). Without it, the new client would treat every login as unsynced and send an extra save each time.
  2. `index.html`: hide the **Change password** button, and remove the **Teacher dashboard** link and the "ask your teacher for a temporary password" hint. These need protocol-2 server actions.
- Location: `%LOCALAPPDATA%\WorkbenchRelease\google-compat-20261207-101501\` (266 files, SHA-256 list in `RELEASE-MANIFEST.txt`).
- Rollback-safe fallback, the second build: `%LOCALAPPDATA%\WorkbenchRelease\rollback-safe-20261207-101501\`. It is the production UI and gateway, with only the validator updated so it accepts HTML-course keys. See §6.

## 4. Improvements — safe now vs. must wait

### Safe to deploy now (included)
- **HTML course:** 10 topics, 66 lessons + quizzes, sandboxed live preview (scripts/handlers/frames/remote resources blocked), goal images. All 66 lessons and quizzes solve with the reference solutions.
- **Two-course home page and course pages**, renamed "Web Workbench", and a progress label per course (`CSS: x% · HTML: y%`).
- **Sync robustness:** three-way merge against the last common saved version, so changes on different devices or courses no longer conflict needlessly. Also: per-course conflict choices, skipping corrupt local drafts, tolerating blocked `localStorage`/`sessionStorage`, clearer errors on non-JSON responses, and timeouts.
- Small fixes: attribute syntax highlighting, a divide-by-zero guard in progress summaries, and weekly-test draft keying by student ID (falls back to the username, the same key as today).

### Must wait for the Apps Script upgrade or the Supabase migration
| Feature | Why |
|---|---|
| New login protocol (salt challenge/keyed proof), numeric student IDs, login aliases | Needs the protocol-2 Apps Script |
| Teacher dashboard (`admin.html`), teacher password resets, temporary passwords, forced password change | Protocol-2 Apps Script + new `ADMIN_*` env |
| Student self-service password change | `changePassword` exists only in the protocol-2 backend |
| Teacher grade overrides/undo, display names | Protocol-2 storage |
| HTML columns in the spreadsheet ("HTML Completion (%)", "HTML Quiz Marks") | Legacy script writes CSS columns only. HTML work is stored in the progress JSON and shown to students, but **teachers won't see HTML % in the Sheet** until the upgrade |
| Maintenance switch, structured auth logging, staging markers | Part of the protocol-2 gateway rewrite |
| PostgreSQL/Supabase storage and its rate-limit fix | Supabase migration (staging NO-GO) |

## 5. Compatibility and breaking-change review

| Area | Result |
|---|---|
| Authentication / existing passwords | Gateway auth code is byte-identical to production (test: the only difference is the shim). Same `SESSION_SECRET`/`GAS_SECRET` → existing sessions stay valid, passwords unchanged |
| API protocol to Apps Script | Unchanged. No new ops; the shim never calls the backend |
| Student progress | CSS summary written to the Sheet is identical to production for CSS-only states (empty / partial / full). HTML work lives in the existing JSON cell; even both courses complete = 26.7k chars, so it fits one 40k cell and adds **no new columns**. Header row unchanged (tested). Unchanged re-saves stay no-ops |
| Synchronization | Login/reload/second device trigger **0** extra saves. A full sync test suite passed: stale-summary repair, in-flight edits, offline tab close, pagehide flush. Cross-course offline merge passed. An old browser tab left open across the deploy keeps HTML keys it doesn't know (it re-sends the whole state) |
| Weekly tests / leaderboard | Gateway code unchanged; weekly + leaderboard browser suites and the 20-student weekly load passed |
| Teacher dashboard | Not present in production today; still excluded |
| Spreadsheet data | No migration, no `setup()`, and `migrateCurriculum` (manual-only) is not needed. The release writes only through the existing `save`/`create` ops |

## 6. Isolation tests run (local, simulated Sheets executing the production `Code.gs`)

All run against copies of the build; the build folder itself was never modified.

| Suite | Release | Rollback-safe |
|---|---|---|
| Unit (`node --test`): production contract, CSS-summary parity, two-course round-trip, gateway-diff, weekly, leaderboard, migration | 8/8 | 6/6 |
| `compat-browser` (existing student, HTML lesson, reload, second device, no extra saves, hidden protocol-2 UI) | pass | – |
| `browser` (129-step CSS curriculum, offline, quota, conflict, themes, mobile) | pass | pass |
| `sync-browser`, `weekly-browser`, `leaderboard-browser` | pass | pass |
| `html-isolation`, `html-merge-browser` | pass | – |
| `html-browser` (all 66 HTML lessons) | lessons pass; fails only on the protocol-2 "HTML Completion (%)" column, which is expected | – |
| `sync-load` 30/50 students, `weekly-load` 20 students | 0 failures | – |
| Offline Netlify production build | function `api.mjs` bundles | – |

Not tested: real Google Apps Script quotas or latency, and real browsers or devices beyond headless Chrome.

## 7. Deployment plan (only after your approval)

1. Record the current published deploy `6b0cf63f90ba655428e4a3b9`. No env var changes. No Apps Script changes.
2. Upload **both** builds as *draft* deploys (not published) to `css-mashqlar` with the Netlify CLI. Record both draft IDs.
3. Optional smoke test on the release draft URL with a designated test account. Note: drafts use the production env, so this reads and writes the production Sheet for that one account.
4. Publish the release draft (Netlify "Publish deploy"; seconds, no rebuild).
5. Watch: login, save, weekly submit, function errors.
6. **Git caveat:** the site auto-deploys from `master`. A later push of the old `master` (or of the protocol-2 working tree) would replace this release. Before publishing, either stop auto-publishing in Netlify (a site setting I would change only with your OK), or commit exactly this release tree to `master`.

## 8. Rollback (immediate)

| Option | How | Effect |
|---|---|---|
| A. Rollback-safe draft (recommended) | Publish the prepared rollback-safe draft deploy | Original UI and gateway back. Students who already saved HTML work can still save. Nothing lost |
| B. Original deploy | Publish `6b0cf63f90ba655428e4a3b9` | Exact pre-release state. **Caveat:** students who saved HTML lessons get *422* on saves (their CSS edits stay as local drafts) until A or the release is republished. Spreadsheet data is intact either way, because reads don't validate |

Both are a single "Publish deploy" action: no rebuild, no env change.

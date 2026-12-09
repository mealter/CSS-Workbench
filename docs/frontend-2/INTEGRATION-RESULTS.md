# Web Workbench 2.0 — integration results (phases 1–5)

State on 9 December 2026, branch `frontend-modernization` (local only, not pushed, nothing deployed). The React interface
at `/v2/` now covers every screen of the classic interface. The classic interface at `/` is unchanged and still the
default. Production has not been touched.

| Phase | Commit | Scope |
|---|---|---|
| 1 | `1b0f782` | Read-only screens: home, course explorer, topic pages, Statistika, the reused leaderboard page; immutable hashed assets; lighter bundle |
| — | `80726aa` | Approved extraction: the classic lesson checker, result window and highlighters moved verbatim into `public/lesson-engine.js`, shared by both interfaces |
| 2 | `6aec10b` | Ordinary topic quizzes and the step navigation |
| 3 | `dc83402` | Coding workspace (CSS and HTML lessons) |
| 4 | `f116c0f` | Weekly tests and the weekly leaderboard |
| 5 | `f51fd5b` | Teacher dashboard (`/v2/admin.html`) |
| perf | see `git log` | Weak-PC optimisation of the coding workspace (in-place lesson switch, no re-render per keystroke) |

## How the two interfaces relate

- **One set of engines.** `/v2/` loads exactly the classic engine files in the classic order. These are `account.js` (authentication, sync, recovery, conflicts), `activity.js`, `weekly.js`, `lesson-engine.js`, `app-update.js` and the curriculum files. React only renders screens.
- **No duplicated logic.** Every save goes through the same `account.changed()` calls. Every check runs through the same `runTests` / `htmlCheck`, and every activity event goes through the same tracker.
- **Same addresses and data.** Hash routes have the classic formats, so `/v2/#x` and `/#x` show the same screen. The "Klassik" link in the bar opens the same screen in the classic interface. Coursework IDs, quiz IDs, the saved state format and the server API are unchanged, so a student can switch back and forth freely.
- **Reused pages.** The teacher dashboard and the class leaderboard are the classic pages with their scripts unchanged. They get the Serenity skin and a link shim that keeps navigation inside `/v2/`. `web2/scripts/build-v2.mjs` regenerates them from the classic pages, and a staleness test fails if they drift.

## Consolidated functionality comparison

Legend: **=** behaves identically (verified by a test comparing both interfaces); **=s** same engine code runs unchanged.

| Area | Classic `/` | React `/v2/` | Verified by |
|---|---|---|---|
| Sign-in, sign-out, registration, password change and reset, session restore | account.js | **=s** (engine-owned markup, same ids) | v2-integration, auth-browser |
| Sync, offline queue, conflict resolution, recovery, multi-tab Web Lock | account.js | **=s**, one account and tracker per page whatever React does | v2-integration (remount, double boot), sync suites |
| Activity tracking: visits, checks, coding time, idle, report cadence | activity.js | **=s**, same view/lesson context per screen; editor events reach the tracker | v2-integration, v2-phase3 (coding ≥ 5 s, checks = 1), v2-perf idle |
| Update notice, reload guard, stale-chunk recovery | app-update.js | **=s** plus a stale-chunk "Yangilash" fallback | app-update-browser, v2-integration |
| Home: continue-learning, course cards, weekly cards, leaderboard links | ✓ | **=** (Serenity layout) | v2-phase1, v2-phase4 |
| Course explorer and topic pages (planned topics, new tags, progress) | ✓ | **=** | v2-phase1 |
| Statistika (course percentages) | inside home | own screen, same `progress-summary.js` | v2-phase1 |
| Topic quizzes: answers, check, explanations, retry, done state | ✓ | **=** (same answers saved) | v2-phase2 |
| Step navigation: breadcrumbs, step menu, previous/next, done marks | ✓ | **=** | v2-phase2 |
| Coding workspace: CSS and HTML lessons, checks, stale checks, hint, done box | ✓ | **=** all 215 practice lessons pass with their reference solutions | v2-phase3 |
| Editor: Tab/Shift+Tab, Esc then Tab, smart Enter, Ctrl+Enter, native undo | ✓ | **=** (same textarea + highlight technique, no library) | v2-phase3 |
| Previews (shadow DOM / sandboxed iframe), goal image on demand, title preview, box explorer | ✓ | **=** | v2-phase3 |
| Reset with 3-second confirmation | ✓ | **=** (in /v2/ the pending confirmation is also cancelled when the student opens another lesson) | v2-phase3 |
| Narrow screens: Dars / Kod / Natija tabs | ✓ | **=** | v2-phase3 |
| Weekly tests: start, answer, local draft, reload, submit, results | weekly.js | **=s**, the draft is shared with the classic page | v2-phase4, weekly-browser |
| Update blocked while a weekly test is open | ✓ | **=** | v2-phase4 |
| Weekly leaderboard | weekly.js | **=s**, identical table | v2-phase4 |
| Class leaderboard (student and teacher views, search, pages) | leaderboard.html | **=s** reused page, skinned | v2-phase1, v2-phase5 |
| Teacher dashboard: overview, cards, filters, student detail, activity, rename, reset, bulk, undo, password reset, log | admin.html | **=s** reused page, skinned; classic chart and status colours kept | teacher-during-class, postgres-completion, activity-browser and the dashboard rehearsal, all run against `/v2/admin.html`; v2-phase5 |
| Light/dark | system preference; the class leaderboard also has a colour switch | one Serenity appearance (approved design); the leaderboard's colour switch is hidden | v2-phase5 (dashboard); screenshots |
| Search engines | indexed pages | `noindex` on every `/v2/` page | v2-build, v2-phase5 |

Nothing that classic does is missing from `/v2/`. The only intentional differences are visual (the Serenity design), the
separate Statistika screen, the single appearance (no light/dark switch) and the reset-confirmation detail noted above.

## Performance report

Same machine, same local stack, simulated network latency 120 ms, median of 3 runs. "4×" is Chrome's 4× CPU slowdown,
used as the weak-PC case. Data: `perf/phase0.json` (before), `perf/final.json` (now), produced by `tests/v2-perf.mjs`.

| Measure | Classic 1× | Classic 4× | /v2/ 1× | /v2/ 4× |
|---|---|---|---|---|
| Cold load to sign-in form (ms) | 1480 | 1625 | **208** | **682** |
| First contentful paint (ms) | 564 | 652 | **72** | **240** |
| Cold requests / KB transferred | 18 / 248 | 18 / 248 | 21 / 277 | 21 / 277 |
| Requests to other sites (fonts) | 3 | 3 | **0** | **0** |
| Sign-in to ready (ms) | 357 | 520 | 362 | 539 |
| Warm reload to ready (ms) / KB | 169 / 10.6 | 289 / 10.6 | 190 / 10.4 | 333 / 10.4 |
| JS heap (MB) | 2.6 | 2.6 | 3.5 | 3.7 |
| Requests while idle for 65 s | 2 | — | 4 | — |
| Open another lesson, median / worst (ms) | 10.5 / 23 | 26 / 94 | 11.1 / 29 | 43 / 123 |
| Check code, median (ms) | 6.3 | 9.1 | 3.3 | 17.6 |
| Typing, slow events p50 / p95 (ms) | 16 / 16 | 16 / 24 | 16 / 16 | 16 / 24 |
| Leaderboard page ready (ms) | 277 | 515 | **176** | **297** |
| Teacher sign-in to student cards (ms) | 1067 | 1329 | 1091 | 1430 |
| Teacher filter (ms) | 11 | 43 | 10 | 36 |
| API calls at sign-in / reload | login + weeklyLatest / getSession + weeklyLatest | same | same | same |

Bundle (gzip):
- `/v2/` main JS: 87 KB;
- lesson chunk: 6.6 KB, fetched right after start;
- CSS: 9.8 KB;
- skin for the reused pages: under 1 KB;
- fonts: self-hosted Inter, loaded per Unicode range, plus 27 one-glyph kanji files under 2 KB each.

No dependency was added in phases 1–5, and there is no editor or animation library. Content-hashed assets are cached
for a year; HTML, `version.json`, the API, authentication and student data still revalidate.

What changed for weak PCs during this work:
- **Lessons switch in place.** The workspace stays mounted and updates like the classic page, instead of being rebuilt on every lesson change. Script time per lesson change at 4× fell from 23.5 to 10.6 ms.
- **Typing no longer re-renders React.** Saving a keystroke still goes through `account.changed()` exactly as before, but no screen is re-rendered for it. Typing latency now equals classic.
- **The lesson chunk loads right away** instead of at idle time. The worst first lesson-open at 4× fell from 434 to 123 ms.
- **Code highlighting is cached per lesson.** The example and the read-only file are highlighted once per lesson.

Remaining differences, all well under the 100 ms threshold where a delay becomes noticeable:
- Opening another lesson at 4× is about 15 ms slower than classic. The cost is in React reconciling the larger screen.
- Checking code at 4× is about 8 ms slower than classic, from rendering the results through React.
- While idle for 65 s, `/v2/` makes 4 requests against classic's 2, the same as in phase 0. The API traffic is identical (one activity report); I did not break the difference down further.

## Regression results

Complete existing suite, run on 9 December 2026 after phase 5:

- Unit and build tests: `node --test tests/*.test.mjs`, **51 pass, 0 fail**. The public/v2 build is reproducible and current.
- Browser and integration suites, **all pass**:
  - auth-browser, browser, sync-browser, cross-device-sync, recovery-safety, password-reset-browser;
  - curriculum, html-browser, html-isolation, html-merge-browser, display-scales, badge-layout, ui-review;
  - leaderboard-browser, leaderboard-pagination, class-leaderboard;
  - weekly-browser, app-update-browser, activity-browser, teacher-during-class, classroom-auth-audit, sync-load;
  - postgres-migration, postgres-activity, postgres-completion, postgres-curriculum-expansion.
- PostgreSQL load waves of 1, 5, 10, 20, 30 and 50 students (`WORKBENCH_PG_WAVES=1 node tests/postgres-migration.mjs`): **0 failed requests**, every workflow verified. The 50-student request p95 was 2.4 s on this machine.
- Teacher suites against `/v2/admin.html` (`WB_ADMIN_PATH=/v2/admin.html`): teacher-during-class, postgres-completion, activity-browser and the dashboard rehearsal (`WORKBENCH_PG_DASHBOARD=1`), **all pass**.
- New suites: v2-integration (8 safety items in 7 checks), v2-phase1 (7), v2-phase2 (6), v2-phase3 (7), v2-phase4 (7), v2-phase5 (5), **all pass**. After the performance changes, the unit tests, v2-integration, v2-phase1 to v2-phase5, app-update-browser, weekly-browser and browser were re-run and pass.
- **Pre-existing failure, not caused by this branch:** `tests/weekly-load.mjs` fails identically on the base commit `b14823d`. Its emulated Google Sheets backend (`apps-script/Code.gs`) answers 503 to 20 concurrent weekly submissions. This branch does not touch that test or that backend. The production weekly path (PostgreSQL) passes `weekly-browser` and the load waves.
- Not run: `staging-wave` (needs a hosted staging site; see below).

## Staging access

### Local isolated stack (available now)

Prerequisites, as for the other local suites:
- the disposable local PostgreSQL 17 cluster;
- `NODE_PATH` pointing at the test tools;
- Chrome installed.

```powershell
$env:WORKBENCH_LOCAL_TEST_URL = 'postgres://postgres@127.0.0.1:55432/postgres'
node tests/v2-stack.mjs
```

It prints the address (default `http://localhost:4173/`) and a one-time teacher password, which appears only in your
console. Pages:
- `/` is the classic interface;
- `/v2/` is the new interface;
- `/v2/admin.html` is the teacher dashboard (user `teacher`);
- `/v2/leaderboard.html` is the class leaderboard.

Register as many fictional students as you like on the sign-in screen. The stack is the real server code on a throwaway
database, so nothing reaches production. Stop it with Ctrl+C.

### Hosted staging: blocked, needs an owner decision

The hosted staging site was isolated until 7 December 2026, when its Supabase project became the production database.
There is no isolated hosted database any more, so deploying `/v2/` to the staging site would connect it to real student
data. That would break the "isolated staging only" rule, so I did not deploy.

Options, all free:
1. **A new free Supabase project as staging.** You create it (needs your account), I apply the existing migrations and point the staging site at it. Uses the existing ops scripts (`ops/04-deploy.ps1`, `ops/12-cutover.ps1`) with the staging site only.
2. **Local stack only** (above) for your personal testing until you decide.

Production rollback stays as recorded: `ops/12-cutover.ps1 -Site production -Stage publish -DeployId 6b18f98dec54162b31da7b9c`.

## What did not change

- No changes to `netlify/functions`, `server/`, migrations, authentication, sync, recovery, activity tracking or the API.
- No new dependencies or services, and no achievement backend.
- No change to coursework IDs, quiz IDs or student progress.
- The only configuration changes are the approved `/v2/` headers in `netlify.toml` (no-cache and noindex for the page, immutable for hashed assets) and two file lists in `ops/`.
- React is not the default; `/` is the classic interface. The branch is not pushed and nothing was deployed.

# Student activity analytics

Status: implemented and verified locally on branch `supabase-migration`, 2026-12-08. **Not deployed.** Nothing is committed, and the production database and Netlify environment are untouched. Release requires owner approval (see [Deployment](#deployment-owner-approval-required)).

## What it records

The browser records time spent inside Web Workbench only, in 5-minute slots (Asia/Tashkent days, Monday weeks).

| State | Meaning | Counted as |
| --- | --- | --- |
| **Faol** (active) | The page is visible and focused, and there was an interaction within the last 120 s. Interactions are a key, click, touch, input or change, plus scroll, wheel or pointer movement at most once per second. | Active time. It is split into *Kod yozish* (within 45 s of an editor change in a lesson), *O‘qish va dars* (reading a lesson), *Testlar* (quiz and weekly views) and *Boshqa* (other pages). It is also split into HTML and CSS by the open course. |
| **Harakatsiz** (idle) | Visible and focused, but no interaction for 120 s or more. | Idle time. After 30 minutes the tracker pauses, stops counting and sends nothing more. |
| **Boshqa oynada** (away) | The tab is hidden or the window has lost focus for more than 8 s. A shorter absence counts as continued activity. | Away time. It pauses after 30 minutes. It is not counted while another Workbench tab in the same browser is in use. |
| **Aloqa yo‘q** (disconnected) | No report reached the server within 7.5 minutes of the last one (one late report is tolerated), or the page was closed. | Not counted; shown as *Kuzatilmagan* in reports. |

Statuses on the dashboard are therefore **as of each student's last report (up to about 5 minutes old)**. Every card says when its status was last updated (*Holat yangilangan: 3 daqiqa oldin*), and the page states that it is not a live view.

Accomplishments are derived on the server from the student's own stored work (`progress.original`), never from teacher overlays.

- **Exercises:** practical steps marked done.
- **Topic quizzes:** quizzes marked done with every answer correct.

Each step counts at most once (primary key on student and step), so undo and redo cannot inflate the numbers. Completions that existed before the migration are baselined and never counted. The browser also counts validation attempts and successes, lesson visits (unique per day) and weekly test submissions (from `attempts`).

**Not collected:** keystrokes, code or clipboard contents, mouse coordinates, screenshots, camera, microphone, other sites or applications, browsing history, device fingerprints or third-party trackers. Students see a short Uzbek notice on first sign-in, and again through the *Faollik* button in the top bar. The login form carries a one-line hint.

## How it works

- **Client:** `public/activity.js`.
  - Time comes from the monotonic clock (`performance.now()`), so changing the wall clock has no effect. A gap longer than 30 s between samples while visible, or 200 s while hidden, is treated as sleep and discarded.
  - **Measuring and uploading are separate.** Time is measured continuously, to the millisecond, and summed locally per 5-minute slot. Uploading happens on a coarse schedule: 30 s after the page starts, then about every 300 s (±30 s jitter) in every state. State changes are not uploaded early. After 30 minutes of idle or away time, one last upload is sent and then nothing more until the student returns.
  - Each batch has a uuid. Failed uploads retry with exponential backoff and jitter, starting at 60 s and capped at 15 minutes. A backlog of more than 12 batches (after a long offline period) drains in quick succession.
  - Unsent time is written to localStorage every 15 s, so a crash loses at most about 15 s of measurement. Nothing is lost when an upload is late.
  - A best-effort `keepalive` report is sent on `pagehide` and logout.
  - If the server says analytics are off (404: teacher switch, the owner's server switch or the monthly limit), the tab drops its queue. It then stays silent and checks again only after 12 hours, even across reloads.
  - The queue is persisted per tab in localStorage, guarded by Web Locks. Batches left by a crashed or closed tab are adopted by the next page.
  - The tracker never touches `saveProgress`, and every failure is swallowed.
- **Gateway:** `netlify/functions/api.mjs`, `server/auth.mjs`, `server/postgres.mjs`, `server/activity.mjs`.
  - **`activityReport`** is accepted only for the signed-in student's own session (`expectedUser` must match the cookie). The body is limited to 64 KB, validated against an exact schema, and limited to one report every 2 s per page.
  - **Teacher actions** (`teacherActivityLive`, `teacherActivityStudent`, `teacherActivityInterval`, `teacherActivitySettings`) require the teacher session.
  - **Switches and limits:**
    - **Teacher switch:** *Faollik qaydini o‘chirish/yoqish* on the dashboard sets `activity_meta.enabled`.
    - **Server switch:** the deploy-level `WORKBENCH_ACTIVITY=off` refuses student reports before any database call. Changing an environment variable requires a release.
    - **Monthly cap:** `activity_meta.monthly_cap` (default 20,000 analytics calls per Tashkent calendar month) refuses student reports once reached. Teacher views keep working, and the counter resets with the month. The owner can change the cap with one SQL `UPDATE`.
    - None of these touch coursework, sign-in, sessions or weekly tests. `tests/postgres-activity.mjs` checks sign-in, `saveProgress`, `weeklySubmit` and `weeklyLatest` both with analytics switched off and at the cap.
    - **The cap is an internal counter, not Netlify's meter.** It counts only analytics calls that reach the database step. Netlify bills every function invocation, including calls refused before the database (switch off, cap reached, rate limit, `WORKBENCH_ACTIVITY=off`), failed requests, timeouts, retries, and calls that never reach the cap check (bad session, bad payload). After the switch or the cap stops reporting, each open student page still makes one more refused call before it goes quiet for 12 hours. The real analytics share in *Netlify → Usage → Functions* is therefore somewhat above the dashboard figure.
  - Analytics transactions use a 2 s lock timeout and a 5 s statement timeout. The monthly counter is updated after COMMIT in autocommit, so it never holds a lock during the report.
  - In Google mode, or before `db/002` is applied, every analytics action returns 404 and the tracker stops quietly.
  - Analytics never lock `students` or `progress` rows. A database error in analytics returns 503 for that request only.
- **Server attribution:**
  - **Placement:** each slot is placed on the server clock (`now − sentAt` shift), rounded to a slot, and must not lie in the future.
  - **Rejected slots:** those older than 48 h, and those reporting more time than has elapsed since the slot began.
  - **Merging:** sources are merged per slot and capped at 300 s, in the priority order active (coding, quiz, reading, other) > idle > away. The result is the same whatever order reports arrive in, so tabs and devices cannot add time in parallel.
  - **Locking and idempotency:** one advisory lock per student serializes that student's reports. Batch IDs make retries idempotent.
- **Database:** `db/002-activity.sql`, additive and versioned, schema `workbench`.
  - `activity_slots`: 5-minute rows, kept 35 days.
  - `activity_days`: Tashkent daily aggregates by category and course, kept permanently.
  - `activity_completions`: one row per genuine step.
  - `activity_visits`: unique lesson visits per day, kept 3 days.
  - `activity_batches`: batch IDs for deduplication, kept 7 days.
  - `activity_live`: last known state.
  - `activity_meta`: the feature's start time (earlier days show as "Ma’lumot yo‘q", never as zero), the on/off switch, and the monthly call counter and cap.
  - CHECK constraints bound every value. `workbench_runtime` gets only the grants it needs, and anon, authenticated and service_role get nothing.
  - Old rows are purged in steps of 5000 on about 3% of reports.
- **Teacher dashboard:** `public/admin-activity.js` and `public/activity-report.js`, vanilla JS with the existing light and dark themes, CSP `default-src 'self'` and no `innerHTML`.
  - **Sinf faolligi:** status counts and student cards. Each card shows how old its status is. The page polls every 120 s, only while the overview and the browser tab are visible, refreshes on return, and has a *Yangilash* button. It also shows the switch and this month's usage (*Bu oy: N / 20 000 so‘rov*).
  - **Dars hisoboti:** a chosen day and time range, shown as stacked bars with *Kuzatilmagan* time and sortable.
  - **Faollik tab** (`#oquvchi/<id>/faollik`):
    - Periods: Bugun, Kecha, Bu hafta, O‘tgan hafta, Bu oy, Bu yil, Jami and Sana oralig‘i.
    - Metric cards and the HTML/CSS split.
    - Daily chart (≤ 62 days) and weekly chart (26 weeks).
    - A 53-week heatmap with day details and arrow-key navigation, plus a table view for every chart.
    - Parent report as PDF through the browser print dialog, plus CSV (UTF-8 BOM, `;`) and Excel `.xlsx`, all in Uzbek Latin.

## Accuracy limits (stated in the UI)

- The data measures time in this site only. It is not proof of attention or learning, and a student who reads without touching anything becomes idle after 2 minutes.
- **Known multi-device limitation** (stated on the dashboard, the *Faollik* tab and the parent report): per-slot merging cannot tell exactly when two devices overlapped inside one 5-minute slot. The cap stops wholesale double counting, but time at slot edges can be over-counted by up to one slot.
  - **Two devices coding at the same time for 5 minutes:** reported 600 s, stored 320–430 s.
  - **Two tabs in one browser:** no over-counting, because of the same-browser heartbeat.
- Browsers throttle hidden tabs, so away time is approximate to about a minute. A frozen or closed laptop counts nothing.
- A student can only report about their own session. They could still inflate their own *active* time with automated input, but a 5-minute slot never holds more than 5 minutes.
- Teacher-awarded completions are deliberately excluded from accomplishments, though they still count toward course percentages as before.

## Verification (local, synthetic accounts only)

| Suite | Result |
| --- | --- |
| `node --test tests/*.test.mjs` | **43/43** (16 in `tests/activity.test.mjs`) |
| `tests/postgres-activity.mjs` (disposable PG 17, real gateway in-process) | **ALL PASS (11 groups)**. New group: displaced slot time keeps day totals equal to slot sums; the teacher switch (students get 401, a bad value gets 400) refuses reports with 404, stores nothing and leaves coursework saving; the monthly counter adds 1 per call; at the cap reports are refused while teacher views still work; a new month resets the counter; `WORKBENCH_ACTIVITY=off` refuses without a database call. Earlier groups: feature unavailable before 002; additive guarded migration; accuracy; duplicate, late (30 h) and stale (49 h) uploads; multi-tab and multi-device cap; Tashkent midnight; security (400/401/429, teacher session required); genuine accomplishments; integrity (coursework works while analytics fail); live-state priority and expiry; interval sums; retention under the runtime role; load |
| `tests/activity-browser.mjs` (real Chrome, fake clock, disposable PG) | **ALL PASS (12 scenarios)**. New: **1 hour** (30 min coding, 20 min reading, 10 min untouched) is measured exactly (3120 s active, 1845 s coding, 480 s idle) with **13–14 analytics uploads** (62 coursework saves in the same hour); the **teacher switch** gets the next student upload a 404, the page stops (nothing in 15 min, nothing after a reload), coursework still saves, and switching back on works; polling every **120 s** plus manual refresh; per-card status age. Earlier: 10 min coding = 600 s active and coding; reading, then 120 s thinking allowance, then idle; 4 s switch = no away; 5 min other app and 5 min minimized = 584 s away; 10 h hidden → 1792 s away, then silent (7 requests overnight); 8 h screen on → 120 s active + 1800 s idle; 2 h sleep and ±wall-clock changes not counted; crash → reopen uploads once; 4 min offline uploaded after reconnect and coursework saves while analytics return 500; multi-tab and multi-device; teacher UI with 50 students (cards in ~340 ms), polling only while visible, filters, sorting, interval report, 8 periods, heatmap and keyboard, exports, print report, dark mode, 360 px, student gets 401 on teacher actions |
| `tests/postgres-completion.mjs`, `WORKBENCH_PG_DASHBOARD=1 tests/postgres-migration.mjs`, `tests/auth-browser.mjs`, `tests/sync-browser.mjs` | PASS (rerun after the 300 s change). `sync-browser` treats `activityReport` as a separate channel, like `weeklyLatest`. |
| Other Chrome suites: `browser`, `html-browser`, `html-merge-browser`, `leaderboard-browser`, `weekly-browser`, `badge-layout` (rerun after the 300 s change); `html-isolation`, `display-scales` (first round) | PASS. `badge-layout` first caught the full-length privacy notice pushing the lesson toolbar under the fixed footer at 320 px. The notice is now one sentence with a *Batafsil* expander. |

Screenshots: `docs/activity-screenshots/` (student notice, Sinf faolligi light, dark and 360 px, Dars hisoboti, Faollik tab light, dark and 360 px, parent report PDF).

**Load** (local PG, in-process gateway; `ops/reports/activity-load.json`):

| Students | Save p95 without analytics | Save p95 with analytics |
| --- | --- | --- |
| 20 | 95 ms | 97 ms |
| 30 | 65 ms | 127 ms |
| 50 | 148 ms | 210 ms |

`teacherActivityLive` for 102 students takes 14 ms. Hosted Supabase (Tokyo) adds network latency that these local numbers do not include.

## Free-tier estimate ($0 budget)

The binding limit is **Netlify function calls: 125,000 per month for the whole site** (legacy Free plan). Exceeding it suspends **all** functions, coursework and sign-in included, until the next month. Bandwidth (100 GB), function runtime (100 h) and Supabase (500 MB) are far from their limits (see the end of this section).

**Inputs** (measured unless marked):

| Item | Value | Source |
| --- | --- | --- |
| Analytics uploads per student-hour | **14** (was 42 at 90–120 s) | Chrome, 1 hour = 30 min coding + 20 min reading + 10 min untouched, including the first and the final upload |
| Analytics, conservative | **16 per student-hour** | +15% for retries and extra page loads (assumption) |
| Coursework saves | **≈ 820 per student per month** at current use | Production, read-only aggregate: 7,489 saves by 21 active students between about 25 Nov and 8 Dec (`progress.revision`; counts only, no student data read) |
| Sign-in, session restore, weekly tests | **≈ 300 per student per month** | Assumption: about 3 calls per visit, 2 visits a day, 22 school days, plus logins |
| Teacher dashboard | **≈ 3,000 per month** | 30 polls/h × 2 h/day × 22 days = 1,320, plus student tabs, reports and other teacher pages; counted against the analytics cap |
| Monthly analytics cap | **20,000** (default; owner can change it) | Teacher and student analytics calls together. At the cap, student reports stop until the next month. Netlify also counts refused, failed and retried calls that the cap does not (see *Switches and limits*). |

**Monthly function calls.** *Essential* means coursework plus sign-in, i.e. 1,120 per student at current use, or 2,000 per student at a conservative doubling. *Analytics* covers students plus the teacher, limited by the cap.

| Students | Scenario | Essential | Analytics | Total | Share of 125k |
| --- | --- | --- | --- | --- | --- |
| 20 | Class use (2 h × 22 days), current coursework rate | 22,400 | 17,100 | **39,500** | 32% |
| 30 | Class use, current rate | 33,600 | 20,000 (cap; uncapped 24,100) | **53,600** | 43% |
| 50 | Class use, current rate | 56,000 | 20,000 (cap; uncapped 38,200) | **76,000** | 61% |
| 20 | Heavy (4 h × 30 days), coursework doubled | 40,000 | 20,000 (cap; uncapped 41,400) | **60,000** | 48% |
| 30 | Heavy, coursework doubled | 60,000 | 20,000 (cap; uncapped 60,600) | **80,000** | 64% |
| 50 | Heavy, coursework doubled | 100,000 | 20,000 (cap; uncapped 99,000) | **120,000** | **96%** |

**What this means:**
- **Current class (23 students):** about 45k calls a month in class use (36% of the budget). Heavy use with doubled coursework reaches about 66k (53%), with analytics held at the 20k cap.
- **The cap protects essentials.** Counted analytics calls stop at 20,000 (16% of the budget), so at least about 100,000 calls stay available for coursework and sign-in, after allowing a few thousand uncounted refused calls and retries. That is about 4× today's measured essential load for 23 students, and about 1.8× for 50 students.
- **When the cap is reached:** with 30 or more students in class use, analytics can reach the cap before the month ends. Student reports then stop until the 1st, so later statistics are missing (the dashboard shows this) while coursework is unaffected. Raise the cap only if *Netlify → Usage → Functions* shows room.
- **50 students at heavy use with doubled coursework** exceeds the free plan *even without analytics* if coursework reaches 2,500 per student. Coursework sync, not analytics, is then the main consumer. In that situation, lower the analytics cap (for example to 15,000) or switch analytics off on the dashboard. Both take effect without a release, and coursework is unaffected either way.
- **Watch it:** the dashboard shows *Bu oy: N / 20 000 so‘rov* for analytics. *Netlify → Usage → Functions* shows the site total, so check it weekly in the first month.

**Other resources** (worst case above):
- **Bandwidth:** ≈ 2 KB per call, so ≈ 0.3 GB a month in total.
- **Runtime:** 0.15–0.3 s per call, so ≤ 11 h a month in total.
- **PostgreSQL (≈ 12 MB used of 500 MB):**
  - 5-minute slots, capped by the 35-day retention: ≈ 10 MB for 50 students at 3 h every day.
  - Daily rows: ≈ 4 MB per year.
  - Batch IDs: ≈ 1.5 MB.
  - Total: **under 20 MB** for 50 students.
- **Supabase egress:** negligible.

## Security and privacy review

- **Authorization:**
  - Students report only through their own signed session. A different `expectedUser`, a teacher cookie, a missing or revoked session, or a password-change-pending account gets 401 or 403.
  - Every teacher analytics action requires the teacher session (15-minute cookie); students and anonymous callers get 401.
  - Recovery-only deploys allow the same actions, under the same checks.
- **Input:**
  - Exact key sets, integer arrays and internal consistency: categories sum to active, active + idle + away ≤ 300 s, and HTML + CSS ≤ active.
  - Per request: ≤ 12 batches; ≤ 64 slots and ≤ 60 visits per batch; 64 KB body limit.
  - Lessons must be known step keys or `weekly/<id>`. Teacher ranges are validated and bounded (≤ 3700 days; interval ≤ 7 days and slot-aligned).
  - SQL is fully parameterized, and the dynamic column lists come from a fixed constant.
- **Abuse:** one report per page every 2 s. The per-slot cap and the elapsed-time plausibility check stop inflated totals, the 48 h window stops back-dating, and batch IDs stop replays. Abuse affects only the reporter's own analytics.
- **Isolation:** analytics run in separate tables, without locks on coursework rows. Coursework is proven to keep working while analytics fail (PG test and browser test). The runtime role has minimal grants, cannot drop or alter tables, and cannot read `source_archive`.
- **Privacy:**
  - Only durations, counters, step keys, course, state and a random per-page tab id are stored. No IP address, user agent, keystrokes or content.
  - Retention: 35 days for 5-minute detail, 3 days for visit detail, 7 days for batch IDs. Daily totals are kept so long-range reports and the year heatmap work.
  - The student sees a notice, the dashboard states the limits, and exports cover one student only.
  - The localStorage heartbeat holds only `{tab, at}`.
- **XSS and CSP:** all text goes through `textContent`, there are no inline scripts and styles are set through the CSSOM. The existing CSP is unchanged.
- **Residual risks:** the function-budget risk above; a student's own automated input can raise their own active time; teachers should treat the numbers as indicative.

## Deployment (owner approval required)

**Deployed 2026-12-09:** backup `production-20261209-000903`, 002 applied (cap 20,000), released in `ff5353d`, and confirmed with the password-reset hotfix as deploy `6b18d13714ec8394831a01cf` (owner canary, 13 checks). The steps are kept below for reference. Follow the established release procedure. **Never publish Netlify CLI drafts to production.**

1. **Commit and review.** Commit the activity files on `supabase-migration`, review the diff, then fast-forward `master` and push. Publishing is locked, so this only builds.
2. **Back up production.** Start a disposable local PG 17 cluster, then run:
   ```powershell
   powershell -ExecutionPolicy Bypass -File ops\10-backup-restore.ps1 -Env production -Target postgresql://postgres@127.0.0.1:<port>/postgres
   ```
   It should report row-identical restore results.
3. **Apply `db/002-activity.sql` once, as the schema owner,** using the owner URI from `%LOCALAPPDATA%\css-workbench-production-pg.dpapi`. Use the same pattern `ops/12-cutover.ps1` uses: `Open-SecureBlob`, the CA from `%LOCALAPPDATA%\css-workbench-supabase-ca.crt`, and the `pg` client running the file in one call.
   - The file runs in its own transaction. It refuses to run twice or without schema 001.
   - It only adds tables and grants to `workbench_runtime`, which `workbench_app` belongs to.
   - Then check it: `SELECT version,enabled,monthly_cap FROM workbench.activity_meta` should return `2, true, 20000`, and the counts of existing tables should be unchanged.
   - Either order of steps 3 and 4 is safe. Without the tables, the new code answers analytics with 404 and the tracker stops. Without the new code, the tables are simply unused.
4. **Release:**
   ```powershell
   powershell -ExecutionPolicy Bypass -File ops\12-cutover.ps1 -Site production -Stage release
   ```
   This builds recovery and normal production-context deploys of `origin/master`, publishes the normal one, locks it and probes it.
5. **Owner canary:** `node ops\canary\check.mjs test`. Then check by hand:
   - Keep the `test` student page open for about a minute. *Sinf faolligi* should show `test` with *Holat yangilangan: …* (the first upload leaves 30 s after page load).
   - The *Faollik* tab opens.
   - *Bu oy: N / 20 000 so‘rov* is shown.
6. **Confirm:**
   ```powershell
   powershell -ExecutionPolicy Bypass -File ops\12-cutover.ps1 -Site production -Stage confirm
   ```
7. **First month:** check *Netlify → Usage → Functions* weekly against the estimate above. The analytics share is on the dashboard.

**Rollback:**
- **Code:** publish the previous deploy, which is still compatible with the database and ignores the new tables:
  ```powershell
  powershell -ExecutionPolicy Bypass -File ops\12-cutover.ps1 -Site production -Stage publish -DeployId 6b1729943b506f510722a7eb
  ```
  Then run the owner canary and `-Stage confirm`.
- **Data:** this is not needed for rollback. To remove the feature's data entirely, the owner can drop the seven `workbench.activity_*` tables. No other table references them, and coursework is unaffected.
- **Fastest way to stop analytics** (no release, no database change by hand): the teacher clicks *Faollik qaydini o‘chirish*. Each student browser stops at its next upload (within about 5 minutes), drops its queue and does not ask again for 12 hours. Coursework and sign-in are unaffected.
- **Server-level stop** (needs a release, because environment values are frozen per deploy): set `WORKBENCH_ACTIVITY=off` in the production context, then run `-Stage release`, the canary and `-Stage confirm`. Reports are refused before any database call.
- **Budget:** the owner can lower the cap without a release: `UPDATE workbench.activity_meta SET monthly_cap=15000;`

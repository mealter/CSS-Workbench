# Production cutover plan: Google Sheets → Supabase PostgreSQL

Prepared 2026-12-07 by Claude for owner approval. **The live site and the Google Sheet have not been touched.**
Production today: `css-mashqlar`, live deploy `6b1644e224f24e617d0f4742` (Google-compatible release `fd46507`, Netlify production-context Git build, published deploy locked), Google Sheets + legacy Apps Script `67b732b`.

### Incident 2026-12-07 (fixed before cutover)
The first release publish `6b16423ee7949c99142ff166` was a CLI draft. CLI drafts run in the `deploy-preview` context, and `GAS_SECRET`/`SESSION_SECRET` are production-context-only Netlify secrets, so every API call returned 503 "Xizmat vaqtincha ishlamayapti" from **05:22:39 to 18:32:48 UTC (10:22–23:32 local, about 13 h 10 min)**, per Netlify's `published_at` timestamps. During that time nobody could register, log in or load progress; only tabs opened before 05:22 UTC kept the editor open. The post-deploy check missed it because it used only static pages and unauthenticated responses. No account was partially created: registration fails on the IP hash (needs `SESSION_SECRET`) before Apps Script is called; the spreadsheet was never frozen. Fix: published `6b1644e224f24e617d0f4742`, the production-context Git build of the same commit (identical files), locked. **Rule: production is only ever published from a Netlify production-context build, never a CLI draft.** `6b16423e…` and `6b164258…` must never be republished.

**Deploy success rule (owner, 2026-12-07):** a production deploy counts as working only after the owner's canary account passes `node ops/canary/check.mjs <canary-username>`. The owner runs it in their own terminal, and the password is typed hidden. It checks that the published deploy is a locked production-context build. Then it runs: wrong password → 401; login; authenticated read; write (revision +1); an independent second session reads the write back; a stale-revision save is refused (409); the second session restores the lesson; logout. It writes `ops/reports/13-canary-css-mashqlar.netlify.app.json`, which holds no password. `ops/12-cutover.ps1` enforces this: `freeze` refuses without a PASS report from the last 24 h for the live Google deploy, and after `open`/`publish` the deploy is "NOT CONFIRMED" until `-Stage confirm` finds a PASS made after it was published.

**Work made during the outage (draft recovery).** Reproduced on the exact live release (`fd46507` client, gateway and `Code.gs` on simulated Sheets, in Chrome) by removing the two secrets, as in production: `ops/outage/draft-recovery.mjs`, **9/9 PASS**:
- Registration during the outage shows the reported message and creates no account.
- A tab already open keeps every edit in `localStorage` ("Qurilmada saqlandi. Server hali tasdiqlamadi."). The server is untouched. After recovery the tab uploads the edit by itself with no reload: 9 s in the test. After a 13 h outage the retry back-off is capped at 120 s plus up to 60 s, so about 3 min if the tab and computer stayed on.
- A tab closed during the outage: reopening it while the outage lasts shows the error and keeps the draft. The next visit after recovery, on the same browser, uploads the draft (revision +1).
- If the student saved from another device first, returning to the outage device shows the "Nusxani tanlang" choice instead of overwriting. "Keep local" uploads the outage draft.
- A weekly test submitted during the outage keeps its answers. Resubmitting after recovery records it once, with the same attempt ID.

**What cannot be proven from the server:** drafts live only in each student's browser until that student returns.
- A draft is lost if that browser's site data was cleared, if it was a private/incognito window that was closed, or if a school computer resets its profiles.
- A draft is also overwritten if the student explicitly picks "use the cloud copy".
- Only students with a tab opened **before 05:22 UTC** (10:22 local) could create such drafts, because nobody could log in afterwards.
- How to check the real students (owner, read-only, in the spreadsheet's `Progress` sheet, column `LastUpdated`):
  1. Students with `LastUpdated` today between about 04:00 and 05:22 UTC were active just before the outage. These are the candidates.
  2. After they return, a newer `LastUpdated` with a higher `Revision` shows the upload.
  3. Ask candidates whose row did not change to open the site on the same computer and browser they used that morning.

**Owner decision (2026-12-07): reuse the existing `css-workbench-staging` Supabase project (Tokyo) as the production database.** No new project, no region change; moderate latency accepted. The `Hayda` project is not touched: every script connects only to the pinned project via its stored URI.

### Conversion of the staging database (done 2026-12-07, before approval; no student data involved)
| Step | Result |
|---|---|
| Verified backup of the staging DB before conversion | `WorkbenchBackup\db\staging-20261207-121234.dump.dpapi`: 219 students, 11 tables restored row-identical |
| `ops\12-cutover.ps1 -Site production -Stage convert-db` (guarded: production still on the Google deploy, verified backup < 2 h, staging marker) | In one transaction: all synthetic records removed (219 students, 219 progress, 175 attempts, audit, diagnostics, rate limits, archive); teacher row reset; marker `production`, **not ready**. Schema, roles and grants unchanged; `anon`/`authenticated` still have no access |
| Staging credentials revoked | `workbench_app` password rotated (new one only in `WorkbenchProduction\runtime.dpapi`); the old one is rejected on both pooler ports. The owner URI moved to the production pin; the staging copy was deleted, so staging tooling cannot open the database |
| Staging website isolated | Database URL and CA removed from staging env; staging publishes its maintenance deploy (API 503 before any DB access). Older staging deploys only carry the revoked password and the staging marker, which a `production` database rejects (503) |
| Load-test runners | `postgres-waves`/`staging-wave` abort before creating accounts unless the server reports their 32-hex staging marker; production reports `production` |
| Procedure verified on this exact database | Production `import` stage with the production-shaped synthetic snapshot → apply/verify/activate 7/7; gateway against the hosted DB: all 7 students log in with original passwords, coursework/weekly/leaderboard identical, legacy cookies valid, teacher sees 7; hosted backup + restore check clean; then `convert-db -RehearsalSourceId` reset it to empty (it refuses without that ID) |

## 1. Recommendation

**GO, subject to your approval and the owner steps in §3.** Every remaining NO-GO item from the staging rehearsal is now closed with evidence (§2). Infrastructure cost stays **$0**. Student accounts, passwords, coursework, weekly results and sessions carry over unchanged. Until the site reopens, a single click restores today's Google-backed site with zero data loss.

## 2. Evidence (2026-12-07)

| Check | Result | Report |
|---|---|---|
| Hosted administrator dashboard (staging, real Chrome): student cards, HTML bulk award, undo with exact state, individual award, rename, teacher reset → forced password change, two independent student browsers in sync, permanent ID kept | **PASS** (twice; second run on the clean-built cutover deploy) | `ops/reports/09-dashboard.txt` |
| Backup: `pg_dump 17.12 -Fc` of hosted staging via owner session pooler (70 KB, 37 s), stored DPAPI-encrypted | **PASS** | `ops/reports/10-backup-restore-staging.txt` |
| Restore of the *encrypted copy* with `pg_restore` into a separate empty PostgreSQL 17 target. Row-for-row identical in all 11 tables (218 students, 218 progress, 175 attempts…), sequences, object count, runtime grants, installation pin. The app logs the migrated student in on the restored copy (revision 7 = live) | **PASS** | same |
| Migration fidelity on the **production layout**: live release gateway + legacy `67b732b` Code.gs → real `Export.gs` → importer CLI (marker `production`) → new gateway. 7 production-shaped students: CSS only, HTML only, both courses complete, 60 KB Unicode code (multi-cell JSON), never saved, weekly only, several saves. Original password logs in, wrong password 401, state/revision/timestamps/CSS %/HTML % identical, weekly attempt IDs/scores and leaderboard identical, **cookies issued by today's site stay valid**, saving after cutover works, teacher sees all 7 | **PASS** | `ops/fidelity/*.mjs` |
| Export guards: refuses without freeze flag, while a legacy rate window is open, while a student write lease is active. Importer refuses a wrong spreadsheet ID; re-apply is idempotent; a second `prepare-db` refuses a non-empty target | **PASS** | same, `ops/reports/12-cutover-production.txt` (local rehearsal) |
| Cutover procedure `ops/12-cutover.ps1` on staging: freeze (maintenance deploy 503 + static 200) → open (recovery + normal drafts from a clean `git archive` of the committed branch, publish normal) → migrated-student canary on normal **and** recovery → back to normal | **PASS** | `ops/reports/12-cutover-staging.txt` |
| Each deploy keeps its own env: republishing a deploy after its variable was deleted keeps the old behavior (this is what rollback to the Google deploy relies on) | **PASS** | `ops/reports/11-maintenance-rehearsal.txt` |
| Earlier: hosted import/verify/activate, waves 1–50 (0 failures), rate-limit fix, rollback rehearsal, security checks | PASS (not repeated) | `HANDOFF.md` |

Cost: the Netlify team is on the **legacy Free plan**. It has no deploy credits, auto top-up is off and no payment method is on file. It allows 300 build minutes, 100 GB bandwidth and 125k function calls per month. The database is the existing Free Supabase project (500 MB; 219 synthetic students used 12 MB), so no new project is needed.

**Latency (accepted):** the database is in Tokyo and Netlify functions run in Ohio. Hosted waves with the rate-limit fix had **0 failures up to 50 simultaneous students**, with request p95 ≈ 10 s at 50. Logins take about 4 s. The gateway's database timeouts were not hit. Expect slower saves when a whole class acts at the same second; unsent work stays as a local draft and syncs.

## 3. What you need to do (one-time, ~10 minutes, $0)

1. **Store the teacher credential.** Run this in your own PowerShell. The database URI is already stored, so it only asks for a teacher login name and password: at least 14 characters, with letters and non-letters. Only the scrypt verifier is stored, DPAPI-encrypted; keep the password in your password manager.
   ```powershell
   powershell -ExecutionPolicy Bypass -File ops\12-cutover.ps1 -Site production -Stage store-secrets
   ```
2. **Pick a window:** about 45 minutes outside class time.
3. **Create the canary student and pass the check (required before the window).**
   1. Register it on the live site in the browser, for example `canary_test`, with a password you keep. This tests the real registration page.
   2. Open one lesson, type something, and wait for "Barcha o‘zgarishlar saqlandi".
   3. Run the check below. It must end in `PASS`. The cutover refuses to start without it.
   ```powershell
   node ops\canary\check.mjs canary_test
   ```
4. Optional, cosmetic: rename the Supabase project to `css-workbench` in its settings. Nothing depends on the name.

## 4. Procedure

| Step | Who | What | Production impact | Abort / rollback |
|---|---|---|---|---|
| A. Prepare DB | Claude | **Done**: converted staging database (see top). Before the window Claude re-checks that it is empty, marker `production`, not ready | None | Restore the staging backup only if staging tests must resume |
| B. Dry run (recommended, T−1 day, outside class) | You + Claude | You: Apps Script editor of the production spreadsheet → add file `Export.gs` (from `migration/Export.gs`) → Script Properties `MIGRATION_FROZEN=1` → run `exportWorkbenchSnapshot_` → download → **delete `MIGRATION_FROZEN`**. Claude: importer against a disposable local database only, to find data-quality blockers (extra sheets, stale summaries) before the real window. The snapshot is sealed with DPAPI and the local DB is deleted afterwards | None. The legacy script ignores the flag. Read-only export | Nothing to undo |
| C. Backup (window start) | You | Spreadsheet → File → Make a copy (restricted) | None | – |
| D. Freeze | Claude | `-Stage freeze`: encrypted backup of all production env vars. Adds the PostgreSQL vars, teacher credential and `WORKBENCH_MAINTENANCE=1`. `GAS_URL`, `GAS_SECRET`, `SESSION_SECRET` and `SITE_ORIGIN` stay untouched (PostgreSQL mode uses `GAS_SECRET` as the password-proof secret). Triggers a Netlify production build of `master` (kept unpublished by the lock), checks context `production` + commit, then publishes it | Students see "Xizmat yangilanmoqda" and keep unsent work as local drafts | Publish `6b1644e224f24e617d0f4742` |
| E. Quiet period | – | Wait ≥ 10 min; Apps Script → Executions shows nothing new | – | same |
| F. Export | You | Same as B, but keep `MIGRATION_FROZEN=1`. Send Claude the file path and the spreadsheet ID | None | same |
| G. Import | Claude | `-Stage import -Snapshot <file> -SourceId <id>`: apply → verify (counts + SHA-256 per table) → activate. Then `ops\10-backup-restore.ps1 -Env production -Target <disposable local>` for the first backup and restore check | DB only | Any failure: stay frozen, investigate, or publish `6b1644e2…` (Sheets untouched → zero loss) |
| H. Open | Claude | `-Stage open`: removes maintenance, triggers recovery + normal production builds, publishes normal, **locks** it | Site live on PostgreSQL. Existing cookies stay valid; local drafts sync | Before any student writes: publish `6b1644e2…` |
| I. Canary | You + Claude | **You: `node ops\canary\check.mjs canary_test` must PASS against the new deploy; Claude: `-Stage confirm` (refuses otherwise). Until then the cutover is not complete.** Also in the browser: canary log in, open a lesson, save, weekly test. Teacher: `/admin.html` login, find the canary, reset its password, forced change. Claude: probes and DB counts | – | App defect: publish the recovery deploy (same DB), or fix forward |
| J. Monitor | Claude | First class: errors, latency, rate limits, DB size | – | – |

After the site reopens, going back to Google Sheets is supported **only if no student has written yet**. Claude checks this with SQL; there is no reverse migration. If students have written, the fallback targets are the PostgreSQL recovery deploy and the pg_dump backups. Keep the frozen spreadsheet, `6b1644e2…` and the env backup for at least 2 weeks.

## 5. After cutover

- **Backups:** the Free Supabase plan has no downloadable backups. Run `ops\10-backup-restore.ps1 -Env production -Target <disposable local cluster>` weekly and before any change. It dumps, seals and restore-verifies in about a minute. Restore targets go in a throwaway folder under `%TEMP%` (`initdb`/`pg_ctl` from `%LOCALAPPDATA%\WorkbenchTools\pgsql\bin`).
- **Inactivity pause:** Supabase pauses Free projects after about 7 days without database activity, for example during school holidays. Data is kept. Resume it in the Supabase dashboard before classes restart.
- **Git:** before the window, `supabase-migration` is fast-forwarded into `master` and pushed; with publishing locked this only builds, it does not go live. The cutover script refuses unless `origin/master` equals the cutover commit and each build is production-context at that commit.
- **New to students and teachers:** a self-service password change, plus the teacher dashboard at `/admin.html` (search, resets, awards, undo, weekly corrections). HTML % now appears in the dashboard (it is no longer a Sheet column).

## 6. Deferred until after migration (not blocking)

- Latency tuning (Tokyo database ↔ Ohio functions), deliberately not pursued. Re-measure in the first class.
- Automating weekly backups (manual script for now).

## 7. Completion record (closed 2026-12-08)

- **Cutover confirmed.** The owner's canary `test` passed 13/13 checks against `6b1724a27e1b3e0772246241` at 21:39:35 UTC, after that deploy was published. `-Stage confirm` reported CONFIRMED. The owner also verified the teacher dashboard and completion by hand.
- **Teacher completion fix** (`a63dc97`) went out in that same confirmed release (see `docs/TEACHER-DASHBOARD.md`).
- **GAS_SECRET retired from production (21:47 UTC, Dec 8).**
  - In PostgreSQL mode the gateway used `GAS_SECRET` only as the HMAC key for login proofs, session tags, rate-limit buckets and diagnostic references.
  - A new random `WORKBENCH_PROOF_SECRET` (Netlify secret, production context, scopes builds/functions/runtime; the Free plan rejects other scope sets) replaces it, and `GAS_SECRET` was deleted from the site environment. The new value was never printed or stored outside Netlify.
  - No code change was needed: `server/auth.mjs` already prefers `WORKBENCH_PROOF_SECRET` in PostgreSQL mode.
  - **Effect:** every student is signed out once. Passwords, coursework, drafts, overlays and weekly attempts are unchanged. Teacher sessions are unaffected.
  - Rehearsed first on a disposable PostgreSQL. Verified live: the probe's diagnostic reference changed from `25bd1822…` (old key) to `754dbb04…` (new key) with API 401 as expected.
- **Live after rotation:** normal `6b1729943b506f510722a7eb` (locked), recovery `6b17297ba4a59a27c7c8ee5c`, both commit `a63dc97`. **Confirmed:** the owner canary passed 13/13 against it at 21:52:37 UTC, and `-Stage confirm` reported CONFIRMED.
- **Rollback now:**
  - Use `-Stage publish -DeployId 6b17297ba4a59a27c7c8ee5c` (recovery, same database). Older PostgreSQL deploys (`6b1724a2…`, `6b170b7a…`) still work from their own environment snapshots, with the old key; publishing one signs everyone out again.
  - **The Google Sheets rollback is retired:** student data has changed since the import, so the guard refuses it.
- **Apps Script.** The owner replaced the Script Property `GAS_SECRET` with a new value. The script stays frozen (`MIGRATION_FROZEN=1`). The Google deploy `6b1644e2…` can no longer reach it, which is expected because the Google rollback is retired.
- **Keep:**
  - the original and restricted copies of the spreadsheet, both frozen;
  - the sealed backups (`%LOCALAPPDATA%\WorkbenchBackup\db\production-20261208-003827.dump.dpapi`, the sealed snapshot and the env backup in `%LOCALAPPDATA%\WorkbenchProduction`).
- The owner deleted the plaintext `D:\workbench-private-snapshot.json`. Sealed copies remain in `%LOCALAPPDATA%\WorkbenchProduction`.
- **Ongoing:** weekly `ops\10-backup-restore.ps1`, the Supabase inactivity pause during holidays, and the first-class monitoring in section 5.

**Project status: CLOSED (2026-12-08).** Production runs on Supabase PostgreSQL. The live deploy `6b1729943b506f510722a7eb` is confirmed and locked, on the Netlify Free and Supabase Free plans ($0).

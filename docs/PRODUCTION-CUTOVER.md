# Production cutover plan: Google Sheets → Supabase PostgreSQL

Prepared 2026-12-07 by Claude for owner approval. **Nothing in this plan has touched production yet.**
Production today: `css-mashqlar`, live deploy `6b16423ee7949c99142ff166` (Google-compatible release, published deploy locked), Google Sheets + legacy Apps Script `67b732b`.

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

Cost: the Netlify team is on the **legacy Free plan**. It has no deploy credits, auto top-up is off and no payment method is on file. It allows 300 build minutes, 100 GB bandwidth and 125k function calls per month. Supabase Free allows 2 active projects (staging + production) and 500 MB of database; staging holds 218 students in 12 MB.

## 3. What you need to do (one-time, ~20 minutes, $0)

1. **Create the production database.** In the same **Free** Supabase organization as staging, create the project `css-workbench-production`:
   - Region: **East US (Ohio) — us-east-2**, the region where Netlify runs this site's functions. Staging is in Tokyo, which is the cause of its 5–10 s latency. With both in Ohio, every database round trip stays local. Choosing the region at creation costs nothing.
   - Use a unique database password stored in your password manager.
   - Stop if Supabase asks for billing, a trial or an upgrade.
   - Leave the Data API schemas unchanged; `workbench` is not exposed.
2. **Store the secrets for Claude.** Run this in your own PowerShell. It asks for the project's *session pooler* URI (Connect → Session pooler, port 5432) and a teacher login name and password of at least 14 characters with letters and non-letters. Everything is stored DPAPI-encrypted for your Windows user. The teacher password itself is not stored.
   ```powershell
   powershell -ExecutionPolicy Bypass -File ops\12-cutover.ps1 -Site production -Stage store-secrets
   ```
3. **Pick a window:** about 45 minutes outside class time.
4. **Create a canary student** on the live site before the window, for example `canary_test`, with any password you keep. It is used to check the site after cutover.

## 4. Procedure

| Step | Who | What | Production impact | Abort / rollback |
|---|---|---|---|---|
| A. Prepare DB (any day) | Claude | `ops\12-cutover.ps1 -Site production -Stage prepare-db`: schema, marker `production`, restricted `workbench_app` login (random password, DPAPI). Refuses a non-empty database | None (new empty DB only) | Nothing to undo |
| B. Dry run (recommended, T−1 day, outside class) | You + Claude | You: Apps Script editor of the production spreadsheet → add file `Export.gs` (from `migration/Export.gs`) → Script Properties `MIGRATION_FROZEN=1` → run `exportWorkbenchSnapshot_` → download → **delete `MIGRATION_FROZEN`**. Claude: importer against a disposable local database only, to find data-quality blockers (extra sheets, stale summaries) before the real window. The snapshot is sealed with DPAPI and the local DB is deleted afterwards | None. The legacy script ignores the flag. Read-only export | Nothing to undo |
| C. Backup (window start) | You | Spreadsheet → File → Make a copy (restricted) | None | – |
| D. Freeze | Claude | `-Stage freeze`: encrypted backup of all production env vars. Adds the PostgreSQL vars, teacher credential, `WORKBENCH_PROOF_SECRET` (= existing `GAS_SECRET`) and `WORKBENCH_MAINTENANCE=1`. `GAS_URL`, `GAS_SECRET`, `SESSION_SECRET` and `SITE_ORIGIN` stay untouched. Deploys and publishes a maintenance build | Students see "Xizmat yangilanmoqda" and keep unsent work as local drafts | Publish `6b16423ee7949c99142ff166` |
| E. Quiet period | – | Wait ≥ 10 min; Apps Script → Executions shows nothing new | – | same |
| F. Export | You | Same as B, but keep `MIGRATION_FROZEN=1`. Send Claude the file path and the spreadsheet ID | None | same |
| G. Import | Claude | `-Stage import -Snapshot <file> -SourceId <id>`: apply → verify (counts + SHA-256 per table) → activate. Then `ops\10-backup-restore.ps1 -Env production -Target <disposable local>` for the first backup and restore check | DB only | Any failure: stay frozen, investigate, or publish `6b16423e…` (Sheets untouched → zero loss) |
| H. Open | Claude | `-Stage open`: removes maintenance, builds recovery + normal drafts, publishes normal, **locks** it | Site live on PostgreSQL. Existing cookies stay valid; local drafts sync | Before any student writes: publish `6b16423e…` |
| I. Canary | You + Claude | Canary student: log in, open a lesson, save, weekly test. Teacher: `/admin.html` login, find the canary, reset its password, forced change. Claude: probes and DB counts | – | App defect: publish the recovery deploy (same DB), or fix forward |
| J. Monitor | Claude | First class: errors, latency, rate limits, DB size | – | – |

After the site reopens, going back to Google Sheets is supported **only if no student has written yet**. Claude checks this with SQL; there is no reverse migration. If students have written, the fallback targets are the PostgreSQL recovery deploy and the pg_dump backups. Keep the frozen spreadsheet, `6b16423e…` and the env backup for at least 2 weeks.

## 5. After cutover

- **Backups:** the Free Supabase plan has no downloadable backups. Run `ops\10-backup-restore.ps1 -Env production -Target <disposable local cluster>` weekly and before any change. It dumps, seals and restore-verifies in about a minute. Restore targets go in a throwaway folder under `%TEMP%` (`initdb`/`pg_ctl` from `%LOCALAPPDATA%\WorkbenchTools\pgsql\bin`).
- **Inactivity pause:** Supabase pauses Free projects after about 7 days without database activity, for example during school holidays. Data is kept. Resume it in the Supabase dashboard before classes restart.
- **Git:** production will run `supabase-migration` at the cutover commit. Netlify publishing stays locked, so merging that branch into `master` afterwards builds but does not go live.
- **New to students and teachers:** a self-service password change, plus the teacher dashboard at `/admin.html` (search, resets, awards, undo, weekly corrections). HTML % now appears in the dashboard (it is no longer a Sheet column).

## 6. Deferred until after migration (not blocking)

- Remaining latency tuning. Staging p95 of about 10 s at 50 concurrent students was dominated by the Tokyo↔Ohio distance, which the region choice above removes. Re-measure in the first class.
- Automating weekly backups (manual script for now).

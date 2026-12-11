# CSS Workbench — agent handoff

Last updated: 2026-12-07 (Asia/Tashkent) by Claude, taking over from Codex.
Keep this file current after every milestone. Never write secrets, passwords, verifiers, connection strings or student content here.

## Where things stand (evidence-based)

### Repository
- **Git organized 2026-12-07** (public repo `github.com/mealter/CSS-Workbench`, remote `origin`):
  - `master` = `fd4650785241f2f756548dbfcf08aa177eb0f25f` — exactly the live Google-compatible release (live deploy `6b1644e224f24e617d0f4742`, its production-context Git build; text EOL normalized to LF). Parent `67b732b`.
  - `supabase-migration` = all unfinished Supabase/auth/dashboard work (first commit `1369bc3285f1aa5a8ca41de2b1719ce5f04aae2c`, parent = master release commit). **Local checkout is on this branch.**
  - `ops/reports/` is git-ignored (machine paths/IDs; stays local). Staging marker and Supabase project ref are redacted here (values live in the DPAPI files).
  - Pre-reorganization backup: `%LOCALAPPDATA%\WorkbenchBackup\20261207-102859\` (full worktree copy + `repo.bundle`).
  - Netlify built `master` as deploy `6b1644e224f24e617d0f4742`; **published 2026-12-07 to fix the outage below** (locked).
  - **Never merge `supabase-migration` into `master` while Netlify could publish it**: its protocol-2 gateway 503s every login against the production Apps Script.
- Newest files (6 Dec 2026, ~18:30 UTC): `docs/SUPABASE-MIGRATION.md`, `migration/source.mjs`, `migration/Export.gs`, `tests/migration-export.test.mjs`, `server/postgres.mjs`, `.env.example`. These match Codex's last report (export fix + staging import).

### Verified by Claude on 2026-12-07
- `node --test tests/*.test.mjs` → **23 passed, 0 failed** (Node 22.23, Linux VM on the user's machine, simulated Sheets; no network). The count rose from 21 because `tests/migration-export.test.mjs` (2 tests) was added after the 21/21 report.
- Live staging gateway (`https://css-workbench-staging-a5859462c5.netlify.app`), checked from the built-in browser on the user's PC:
  - `/` and `/admin.html` return 200 (static site is up).
  - (08:50, superseded) `stagingInfo` → HTTP 503 `backend_config` while the frozen Google config was still deployed.
  - **Since 09:11 staging runs on PostgreSQL**: `stagingInfo` → `{"staging":"<staging-marker: WORKBENCH_STAGING_ID in staging.dpapi>","protocol":2,"storage":"postgres"}`. Requests must send `Origin: <staging origin>` or get 403.

### From Codex's documents (not re-verified, no reason to doubt)
- Supabase staging `<staging project ref: see owner URL in css-workbench-staging-pg.dpapi>`: schema created, `workbench_app` restricted role works via transaction pooler :6543, negative privilege checks pass, anon/authenticated have no schema usage.
- Frozen Google staging snapshot imported (apply + independent verify): 8 tables, counts and checksums match; 1 student, 1 progress row, 1 weekly attempt. **Re-verified and activated by Claude 2026-12-07 09:06 (`ready=true`).**
- Local PostgreSQL: migration interruption/resume, dashboard browser scenario, 6 local waves (1–50 students, 0 failures, p95 login→readback 2307 ms at 50) all passed.
- Netlify staging site on mealter Free team, overage accumulation disabled.

## Status — feature freeze in effect (owner, 2026-12-07): finish the migration only
**Plan for approval: `docs/PRODUCTION-CUTOVER.md`. Recommendation GO; nothing done on production yet.**

| # | Essential task | Status |
|---|---|---|
| E1 | Hosted administrator dashboard | **PASS** ×2 (`ops/09-dashboard.ps1` → `ops/reports/09-dashboard.txt`): cards, HTML bulk award, undo, individual award, rename, reset→forced change, 2 student browsers, permanent ID. The staging teacher credential was **rotated** (original bootstrap password unknown): DB `teacher` row has a fresh verifier; password in `staging-teacher.dpapi`; previous row (verifier NULL, version 0 → env-hash fallback) in `teacher-before-rotation.dpapi` |
| E2 | Backup + restore | **PASS** (`ops/10-backup-restore.ps1`): pg_dump 17.12 -Fc of hosted staging → DPAPI-sealed in `%LOCALAPPDATA%\WorkbenchBackup\db\` → pg_restore of the sealed copy into an empty local PG17 → all 11 tables row-identical (md5 per table, UTC), sequences/objects/grants/pin equal; the app logs the migrated student in on the restored copy (rev 7). Tools: `%LOCALAPPDATA%\WorkbenchTools\pgsql\bin` (EDB zip, owner-approved download, valid signatures) |
| E3 | Passwords + progress migrate without loss | **PASS** (`ops/fidelity/legacy-source.mjs` + `postgres-target.mjs`): live release gateway + legacy 67b732b Code.gs → real Export.gs → importer CLI (marker production) → protocol-2 gateway; 7 production-shaped students: original passwords, state/revision/timestamps/CSS%/HTML%, weekly attempts, leaderboard identical; **legacy cookies stay valid**; export guards fire (freeze flag, open rate window, active lease) |
| E4 | Production procedure | **Prepared + validated**: `ops/12-cutover.ps1` (store-secrets / prepare-db / freeze / import / open / publish). prepare-db + import rehearsed on local PG (refuses non-empty target and wrong source ID); freeze + open + publish rehearsed on staging with clean `git archive` builds; migrated-login canary on normal + recovery, dashboard canary on normal. `ops/11-maintenance-rehearsal.ps1` proved env is frozen per deploy (rollback to the Google deploy is safe) |
| E5 | Final plan | `docs/PRODUCTION-CUTOVER.md`, awaiting owner approval |

| E6 | **Owner decision 2026-12-07: reuse the `css-workbench-staging` Supabase project (Tokyo) for production**; no new project, no region work; `Hayda` project untouched | **CONVERTED** (`-Stage convert-db`, see `docs/PRODUCTION-CUTOVER.md` top): pre-conversion backup `WorkbenchBackup\db\staging-20261207-121234.dump.dpapi` (219 students, restore-verified); all synthetic rows removed; teacher row reset; marker `production`, ready=false; schema/grants unchanged; `workbench_app` password rotated (old rejected on 6543 + 5432; new in `%LOCALAPPDATA%\WorkbenchProduction\runtime.dpapi`); owner URI moved to `%LOCALAPPDATA%\css-workbench-production-pg.dpapi` (staging file deleted, `postgres-runtime.dpapi` deleted). Procedure verified on this DB: production import stage + hosted gateway check of 7 synthetic students PASS, hosted backup/restore PASS |

**Staging site now ISOLATED:** publishes maintenance deploy `6b1657523816ee3e4dd98bdc` (API 503); env has WORKBENCH_MAINTENANCE=1 and no WORKBENCH_DATABASE_URL/CA; older staging deploys hold only the revoked password + staging marker. Staging-DB scripts (02, 03, 06, 08, 09, 10 -Env staging) can no longer open the database (owner/runtime files gone). Do **not** re-point staging at this database. Supabase pooler cached the old password ~1–2 min after rotation (new password briefly rejected too) — expect the same after any future rotation.
**Netlify team** = legacy Free plan (no deploy credits, auto top-up off, no payment method).
**%TEMP% gets cleaned mid-session**: Netlify CLI now at `%LOCALAPPDATA%\WorkbenchTools\netlify`, playwright-core at `%LOCALAPPDATA%\WorkbenchTools\test-tools`. From this tool sandbox, local PG data dirs only initialize under %TEMP% (fine for disposable restore targets). Start local PG from Bash, not PowerShell (PowerShell waits on the server's inherited handles).

## Earlier rehearsal objectives (history)
| # | Objective | Status |
|---|---|---|
| 1 | Deploy PostgreSQL build to Netlify staging | **DONE** — current (with rate-limit fix): recovery `6b1637026e8c12249c7f5056`, normal `6b16372913dfff61833ab032` (live). Superseded: `6b16312151a0e9d22bf9d161`/`6b1631e051361552adbe501b` (pre-fix), `6b1635668a18a268c3bf1941`/`6b1635900dbf0ab97173cfbb` (bad first fix — do not restore) |
| 2 | Hosted admin dashboard (`tests/postgres-dashboard.mjs`) | BLOCKED — staging teacher (bootstrap) password not stored on this PC; playwright-core not installed |
| 3 | Migrated student login with original credentials | **DONE** (recovery + normal) |
| 4 | Username change / password reset (hosted) | BLOCKED by #2 |
| 5 | Individual / bulk completion / undo (hosted) | BLOCKED by #2 |
| 6 | Cross-device sync, offline draft recovery (hosted) | BLOCKED by #2 (dashboard script covers 2-device sync) |
| 7 | Waves 1,5,10,20,30,50 | **ALL PASS** after rate-limit fix (1/5/10 pre-fix; 20/30/50 post-fix, 0 failures) |
| 8 | Hosted latency, connection usage, free-tier deltas | Measured (see wave table). Netlify plan/usage UI not checked; ~700 requests + 2 deploys total |
| 9 | Backup (pg_dump) + restore to separate empty target | BLOCKED — pg_dump/pg_restore not installed; no empty restore target exists |
| 10 | Rollback rehearsal preserving post-migration work | **Student path DONE** (normal→recovery→normal via Netlify restore). Teacher-reset/temp-password/offline-draft path BLOCKED by #2 |
| 11 | Final security/integrity checks | **DB + HTTP checks PASS** (`ops/reports/08-security.txt`) |
| 12 | GO/NO-GO | **NO-GO** — #2 (dashboard/teacher paths) and #9 (backup/restore) outstanding; uncommitted fix in `server/postgres.mjs` needs owner review |

## Key finding — FIXED 2026-12-07 09:33 (`server/postgres.mjs`, committed in `1369bc3`)
Fix: rate-limit reservations/releases are queued in `operation()` and run **after COMMIT, in autocommit, on the same connection**; both buckets reserved in one `INSERT … ON CONFLICT … RETURNING` statement (a refused reservation gives back the granted slot). All reservation callers (authStart, teacherStart) already returned immediately after reserving and wrote nothing else, so behavior is unchanged. Result: upsert mean 615 ms → **0.2 ms**, max 12.4 s → **6.6 ms**; 13th wrong login for one name still → 429.
**Do not use a second connection/pool for the limiter**: tried first (deploys `6b16356…`/`6b16359…`) and it deadlocked Supabase's transaction pooler at 30 concurrent logins (every pooled backend held by an open request transaction waiting for its limiter query) → all 30 timed out.
Remaining latency is cross-region (Tokyo DB ↔ Netlify functions): wave-50 request p95 ≈ 10 s, login→readback p95 ≈ 24 s. Co-locating would need a Supabase project in the functions' region (new infra — owner decision).

### Original diagnosis
Wave 30 failed with `login HTTP 503`. `pg_stat_statements`: `INSERT INTO rate_limits … ON CONFLICT DO UPDATE` mean **615 ms, max 12.4 s** (271 calls); `UPDATE rate_limits SET used=greatest(…)` mean 442 ms, max 9.2 s. All logins from one IP update the **same per-IP bucket row** inside the login transaction, so concurrent logins serialize on that row lock; each transaction is long because Netlify functions (likely us-east) talk to Supabase in **ap-northeast-1 (Tokyo)** over several round trips. Queue > `lock_timeout 5s` → rollback → 503. A classroom behind one school NAT IP reproduces this exactly. 0 deadlocks; `workbench_app` backends peaked at 16/60.
Candidate fixes (not implemented — need owner decision): (a) increment rate buckets in their own short autocommit statement before/after the main transaction, or switch the per-IP limit to an append-only/sharded counter; (b) co-locate Netlify functions and the database region (Supabase region change = new project, which was out of scope). After a fix: redeploy staging, rerun waves 20→30→50.

## Waiting on the owner
1. Approve `docs/PRODUCTION-CUTOVER.md`.
2. Run `ops\12-cutover.ps1 -Site production -Stage store-secrets` in their own terminal (teacher login/password only; DB URI already stored).
3. Choose the maintenance window; create a canary student on the live site; do the Apps Script export steps (plan steps B and F).
(Earlier blockers resolved: dashboard (E1), PG tools + restore target (E2), rate-limit fix committed in `1369bc3`; latency accepted by owner.)

## Exact next action
After approval + owner step 2: re-check the converted DB (empty, marker production, not ready), then the dry run (plan step B) against a disposable local DB.

## Operator scripts (all on this PC, secrets only in process memory, reports contain no secrets)
`ops/01-discover.ps1` · `ops/02-verify-activate.ps1 verify|activate` (+`ops/import-stdin.mjs`) · `ops/03-netlify-env.ps1 -RecoveryOnly 1|0` · `ops/04-deploy.ps1 -Label recovery|normal` · `ops/05-migrated-login.ps1` · `ops/06-wave.ps1 -Size N` · `ops/07-rollback.ps1` · `ops/08-security.ps1` · `ops/09-dashboard.ps1` · `ops/10-backup-restore.ps1 -Target <local url> [-Env production]` · `ops/11-maintenance-rehearsal.ps1` · `ops/12-cutover.ps1 -Site staging|production -Stage …` · `ops/fidelity/*.mjs`. Reports in `ops/reports/`. To restore the Google-era staging env, decrypt `netlify-env-before-postgres.dpapi` and re-apply via the Netlify env API, then restore deploy `6b147da58c0cf2ab432ff1b5`.

## Separate track: Google-compatible production release (2026-12-07, awaiting owner approval)
Production `css-mashqlar` = deploy `6b0cf63f90ba655428e4a3b9` = commit `67b732b` (verified byte-identical); Git-linked to `master` (push = deploy). Candidate built by `ops/google-compat/build.mjs` into `%LOCALAPPDATA%\WorkbenchRelease\google-compat-20261207-101501\` + fallback `rollback-safe-20261207-101501\`. All isolation tests pass. Report: `docs/GOOGLE-COMPAT-RELEASE.md`. **Owner approved → DEPLOYED 2026-12-07 as `6b16423ee7949c99142ff166` (BROKEN, see outage) → now live `6b1644e224f24e617d0f4742`; rollback-safe draft `6b164258b79120c912be4b3c`; previous `6b0cf63f90ba655428e4a3b9`.** Env/Apps Script/Sheet untouched. **Published deploy LOCKED** (owner request) → pushes to `master` build but don't auto-publish. Never unlock/publish a protocol-2 build against the production Apps Script (all logins would 503). Browser tests use `NODE_PATH=%TEMP%\css-workbench-test-tools\node_modules` (playwright-core 1.65.1) and Chrome.

## Log
- 2026-12-07 08:50 — Claude: reconstructed state from docs, git, file mtimes; reran 23/23 local tests; probed live staging (503 backend_config). Created this file.
- 2026-12-07 08:55 — Claude: computer use cannot type into terminals (tier "click"), so hosted steps run via operator scripts in `ops/` that the user launches; reports land in `ops/reports/` (no secrets). Created `ops/01-discover.ps1` (read-only: tools, Netlify login/link, locations of DPAPI-protected files). Waiting for the user to run it.
- 2026-12-07 ~09:00 — Claude (now native on Windows, PowerShell): ran `ops/01-discover.ps1` → `ops/reports/01-discover.txt`. Tools: node 20.15.1, npm, git present; netlify/psql/pg_dump/pg_restore/supabase CLIs **missing** from PATH (Netlify CLI exists at `%TEMP%\wb-production-build\node_modules\.bin\netlify.cmd`; Netlify CLI is logged in). Codex's private folder: `%LOCALAPPDATA%\WorkbenchRehearsal-a5859462c5\` (+ `%LOCALAPPDATA%\css-workbench-staging-pg.dpapi`, `css-workbench-supabase-ca.crt`).
  Credential map (contents never printed): `css-workbench-staging-pg.dpapi` = SecureString owner **session-pooler** URL (:5432); `postgres-runtime.dpapi` = SecureString `workbench_app` password; `staging.dpapi` = raw DPAPI JSON {GAS_SECRET, SESSION_SECRET, teacherKey, TEACHER_KEY_SHA256, WORKBENCH_STAGING_ID, ADMIN_USERNAME, ADMIN_PASSWORD_HASH}; `staging-snapshot.dpapi` = raw DPAPI frozen snapshot; `synthetic.dpapi` = synthetic student; `staging-site.json` = Netlify site pin (non-secret).
- 2026-12-07 ~09:05 — Claude: added `ops/02-verify-activate.ps1` + `ops/import-stdin.mjs` (snapshot piped via stdin, secrets only in child env). **Hosted `verify` PASSED** from Windows: 8/8 tables count+checksum match (students 1, progress 1, attempts 1, teacher 1, others 0); `ready=false`. Report: `ops/reports/02-verify.txt`.
- 2026-12-07 ~09:06 — Claude: **`activate` PASSED** (re-verified 8/8, `installation.ready=true`). Report `ops/reports/02-activate.txt`.
- 2026-12-07 ~09:07 — Claude: `ops/03-netlify-env.ps1 -RecoveryOnly 1` on the staging site only (pinned by site_id/name/account). Pre-change env backed up encrypted to `%LOCALAPPDATA%\WorkbenchRehearsal-a5859462c5\netlify-env-before-postgres.dpapi` (restores GAS_URL/GAS_SECRET pairing). Netlify SESSION_SECRET/GAS_SECRET/ADMIN_PASSWORD_HASH/STAGING_ID/SITE_ORIGIN all match `staging.dpapi`. Runtime URL probe as `workbench_app` via :6543 → ready, marker match. Set WORKBENCH_STORAGE/DATABASE_URL/DATABASE_CA_PEM/PROOF_SECRET(=old GAS_SECRET)/RECOVERY_ONLY=1; removed GAS_URL, GAS_SECRET.
- 2026-12-07 09:08 — Claude: **Recovery release deployed: `6b16312151a0e9d22bf9d161`** (`ops/04-deploy.ps1 -Label recovery`, netlify-cli 17.38.1, working tree). `stagingInfo` (with Origin header) → `{"staging":"<staging-marker: WORKBENCH_STAGING_ID in staging.dpapi>","protocol":2,"storage":"postgres"}`. Previous Google-era deploy for reference: `6b147da58c0cf2ab432ff1b5`.
- 2026-12-07 09:09 — Claude: **Objective 3 PASSED on recovery release** (`ops/05-migrated-login.ps1`): migrated synthetic student logs in with original credentials (200, cookie), wrong password → 401, progress revision 1 readable, weekly attemptId preserved, no forced change. Login ~4.6 s.
- 2026-12-07 09:11 — Claude: env RECOVERY_ONLY=0 → **Normal release deployed: `6b1631e051361552adbe501b`**. Same login check passes (~4.0 s). **Objective 1 DONE** (recovery `6b16312151a0e9d22bf9d161`, normal `6b1631e051361552adbe501b`).
- 2026-12-07 09:12–09:15 — Claude: hosted waves via `ops/06-wave.ps1` (reports `ops/reports/06-wave-N.txt`, DB metrics before/after via owner session pooler):

  | N | req | fail | verified | req p95 ms | workflow p95 ms | workbench_app backends after | deadlocks |
  |---:|---:|---:|---:|---:|---:|---:|---:|
  | 1 | 7 | 0 | 1 | 4177 | 9905 | (metrics bug, fixed) | – |
  | 5 | 31 | 0 | 5 | 5926 | 11858 | 7 | 0 |
  | 10 | 61 | 0 | 10 | 7256 | 16968 | 10 | 0 |
  | 20 | 121 | 0 | 20 | 12773 | 20297 | 16 | 0 |
  DB size ~11.9 MB of 500 MB free; max_connections 60. **Latency concern**: Supabase is in ap-northeast-1 (Tokyo); Netlify functions default region is likely us-east-2 → every query crosses the Pacific; p95 grows with concurrency as backends approach the pooler pool size. Wave synthetic accounts are prefixed `pgstage_` (staging DB only).
- 2026-12-07 09:16 — Claude: **wave 30 FAILED**: 100 requests sent, 1 failed (`login HTTP 503`), runner stopped; 30 accounts registered (students now 67). Wave 50 NOT run. Root cause from pg_stat_statements: per-IP `rate_limits` hot row (see "Key finding").
- 2026-12-07 09:19 — Claude: `ops/07-rollback.ps1` — on normal: migrated student saves rev 1→2; Netlify **restore** recovery deploy → login OK, rev 2 present, save → 3; restore normal → rev 3 present, save → 4; weekly attemptId preserved throughout. Normal deploy `6b1631e051361552adbe501b` is published again. The synthetic student's `borders/border-style` code now carries three `/* rollback-rehearsal:… */` comments (staging only).
- 2026-12-07 09:21 — Claude: `ops/08-security.ps1` — workbench_app cannot read source_archive / update installation / create tables / drop / truncate; not superuser/createrole/bypassrls; anon+authenticated lack schema usage; 0 duplicate logins, 0 orphan progress/attempts; admin.html no-store + CSP, X-Frame DENY, nosniff; foreign Origin → 403; no DB URL/verifier/cert patterns in `public/`.
- 2026-12-07 09:23 — Claude: local regression suite on Windows (Node 20.15.1): **23/23 pass**. Nothing committed; no production site/env touched (production `css-mashqlar` untouched); no billing changes.
- 2026-12-07 09:24–09:28 — Claude (owner approved fixing): first fix = separate 1-connection limiter pool. Deployed recovery `6b1635668a18a268c3bf1941` / normal `6b1635900dbf0ab97173cfbb`. Wave 20 PASS (p95 6440 ms) but **wave 30: 30/30 timed out** — pooler-level deadlock (see Key finding). Reverted that design.
- 2026-12-07 09:30 — Claude: second fix = deferred post-COMMIT autocommit on same connection. 23/23 local tests. Deployed recovery `6b1637026e8c12249c7f5056`, normal `6b16372913dfff61833ab032`; migrated login OK on both.
- 2026-12-07 09:31–09:35 — Claude: waves post-fix, 0 rollbacks during waves, 0 deadlocks, workbench_app backends ≤16:

  | N | req | fail | verified | req p95 ms | workflow p95 ms |
  |---:|---:|---:|---:|---:|---:|
  | 20 | 121 | 0 | 20 | 5492 | 15074 |
  | 30 | 181 | 0 | 30 | 6701 | 16556 |
  | 50 | 301 | 0 | 50 | 9975 | 24065 |
  Rate limit check: 12× wrong login → 401, 13th → 429. pg_stat_statements: reservation upsert mean 0.2 ms / max 6.6 ms (315 calls). Staging DB now ~12.9 MB, 217 students (mostly `pgstage_`/`pgrate_` synthetic).
- 2026-12-07 09:36 — Claude: `ops/07-rollback.ps1` (IDs updated to the fixed releases) re-run: normal→recovery→normal, revisions 4→7, all read back, attemptId preserved. Normal `6b16372913dfff61833ab032` published.
- 2026-12-07 11:28–12:05 — Claude (feature freeze; essential tasks only): hosted dashboard PASS (staging teacher credential rotated, DPAPI); pg_dump/pg_restore 17.12 downloaded with owner OK → staging backup sealed, restored row-identical, app login on the restore; production-layout fidelity test PASS (7 students, legacy cookies valid); maintenance/env-snapshot rehearsal PASS; `ops/12-cutover.ps1` rehearsed (local DB stages + staging Netlify stages, canaries PASS); `docs/PRODUCTION-CUTOVER.md` written for approval. Production untouched (still `6b16423e…`, locked).
- 2026-12-07 ~12:10–12:45 — Claude (owner decision: reuse staging Supabase project for production): verified backup → `convert-db` (synthetic data removed, marker production, workbench_app password rotated, owner URI moved to production pin) → staging site isolated (maintenance deploy, DB env removed) → production import stage + hosted gateway check of 7 synthetic students PASS → hosted backup/restore PASS → guard test: `convert-db` without `-RehearsalSourceId` REFUSED on activated data → reset with rehearsal ID. **Final state: DB empty (0 students/progress/attempts/archive), teacher verifier NULL, marker production, ready=false; new runtime credential connects via 6543.** The intermediate rehearsal password was never placed in any Netlify env. Live site still `6b16423e…`, locked.
- 2026-12-07 ~13:00 — **PRODUCTION OUTAGE found by owner canary, fixed.** Root cause: release `6b16423e…` (and draft `6b164258…`) were Netlify CLI drafts = `deploy-preview` context; `GAS_SECRET`/`SESSION_SECRET` are secrets with values in the `production` context only → `key()` threw → every API call 503 "Xizmat vaqtincha ishlamayapti" from ~10:22 local. Post-deploy probe missed it (no-session request 401s before any secret is read). No partial accounts (register hashes the IP with SESSION_SECRET before calling Apps Script); spreadsheet never frozen; Apps Script reachable. Fix: published `6b1644e224f24e617d0f4742` (production-context Git build of `fd46507`; 182 files, all identical after EOL normalization), locked; live probes pass. **Never publish CLI drafts to production; never republish `6b16423e…`/`6b164258…`.** Follow-ups: `server/auth.mjs` proof secret falls back to `GAS_SECRET` (secret values are unreadable, so the cutover no longer copies it; tests 23/23, fidelity PASS); `ops/12-cutover.ps1` production deploys are now Netlify production builds of `origin/master` (verified context+commit, unpublished under lock, then restored), `convert-db` guard pinned to `6b1644e2…`; `docs/PRODUCTION-CUTOVER.md` updated. Supabase cutover still awaits owner approval.
- 2026-12-07 ~18:40–19:10 UTC — Claude: pushed `c1bbec4`; production still locked on `6b1644e2…`. **Outage window corrected from Netlify `published_at`: 05:22:39–18:32:48 UTC (10:22–23:32 local, ~13 h).** Owner rule: deploy success = authenticated DB read+write with the owner's canary, not static/unauthenticated checks → `ops/canary/check.mjs` (owner runs it; hidden password; report `ops/reports/13-canary-<host>.json`, no secrets; self-tested PASS on the release preview, FAIL on a bad login). `ops/12-cutover.ps1`: `freeze` requires a PASS canary report < 24 h for the live deploy; new `-Stage confirm` requires a PASS made after the live deploy was published; `open`/`publish` print NOT CONFIRMED. Outage draft recovery reproduced on the exact release (`ops/outage/draft-recovery.mjs`, secrets removed like production): 9/9 PASS (open tab auto-resync, closed tab resync on next visit, two-device conflict prompt, weekly resubmit once, no partial registration). Real students: unverifiable from the server until they return on the same browser; owner check via `Progress.LastUpdated` described in `docs/PRODUCTION-CUTOVER.md`. **Cutover blocked until the owner's canary PASS + approval.**
- 2026-12-07 ~19:05–19:20 UTC — Claude (owner approved final cutover prep; owner verified canary manually in browser + Sheet): pre-window checks PASS — production DB empty (all data tables 0, teacher row reset), marker `production`, ready=false, no anon/authenticated grants, 11 MB, PG 17.12; Netlify locked on `6b1644e2…`, env = GAS_URL/GAS_SECRET/SESSION_SECRET/SITE_ORIGIN only, Free plan. Committed `853c5bc` (canary gate), pushed `supabase-migration`, fast-forwarded `master` → Netlify production build `6b1703cb04187710aa9321c5` ready, **unpublished**, lock held, live probe unchanged. Waiting on owner: `store-secrets` (teacher credential; `teacher.dpapi` absent), `ops/canary/check.mjs` report for the live deploy (freeze gate), canary username, window time, spreadsheet copy. HANDOFF line left uncommitted on purpose: `freeze` requires HEAD == origin/master.
- 2026-12-07 19:15–19:45 UTC — **Cutover window (owner-approved).** Prereqs verified (teacher.dpapi stored 00:10 local; canary `test` PASS 13/13 vs 6b1644e2 at 19:12 UTC). Rollback guard added to `ops/12-cutover.ps1` (post-import fingerprint of all non-canary student data; `publish` of a Google deploy refused once it changes → use PG recovery deploy). **FROZEN** 19:15 UTC: maintenance deploy `6b1705a87eb2386c0740282c` live (API 503), env backup sealed. Owner export captured 19:32 UTC (`D:\workbench-private-snapshot.json`, sha256 3c2b1e27…, source 1RSObpeYL…, 23 users / 23 progress / 17 weekly attempts; sealed copy in WorkbenchProduction). **Import STOPPED at `apply`: `Progress row 2: summary differs from current curriculum`** — DB rolled back, still empty/not ready. Cause (read-only diagnosis): 5 rows (2,5,12,13,15; last saved Nov 25–30) carry summary columns from the pre-Nov-30 curriculum (totals 30/9/41, percentage /39) and a blank `Topic borders (%)`; completed counts/marks and work JSON are consistent. No other blocker: in-memory projection tolerating only that condition yields 23/23/17. Awaiting owner decision (narrow importer tolerance vs rollback). Site in maintenance.
- 2026-12-07 19:36–19:45 UTC — Owner chose "fix and continue". `2d61b26`: `legacySummary()` in `migration/source.mjs` accepts only pre-2026-11-30 summaries (30/9/41, %/39, counts+marks equal recomputation; blank later derived cells only on such rows); tests 24/24; master pushed (build `6b170aca…` unpublished, lock held). **Import PASS** from the same snapshot: apply/verify/activate, counts + SHA-256 per table equal (students 23, progress 23, attempts 17, teacher 1, others 0). Post-import fingerprint saved (`WorkbenchProduction\post-import-fingerprint.json`; 22 non-canary students). **Independent raw-snapshot check: 0 differences** (accounts 23/23 + identical password hashes, progress revision/timestamp/work JSON 23/23, attempts 17/17); canary `test` revision 11. **Backup+restore PASS**: `production-20261208-003827.dump.dpapi`, 11 tables row-identical, sequences/objects/grants/installation match; local restore cluster deleted. **OPEN**: live `6b170b7afc6ccc678aea7e41` (PostgreSQL, locked), recovery `6b170b61fc98512663aea01f`; probe static 200 / API 401; `/admin.html` 200; diagnostics only the cutover probe. NOT CONFIRMED until owner canary check + dashboard test, then `-Stage confirm`. Rollback: before student writes → `-Stage publish -DeployId 6b1644e224f24e617d0f4742` (guarded by fingerprint); after writes → recovery `6b170b61…` (same DB).
- 2026-12-08 — Claude (owner reported dashboard bugs from manual production admin testing; code fix prepared, **NOT deployed**). **Root cause of 85.7% HTML / 80.6% CSS:** "Barcha mashqlarini yakunlash" only overlays practical steps, and a topic quiz counted only when `done` AND every answer was correct, so a teacher could complete a quiz only by entering answers. 66/77 = 85.7% (HTML 66 practical + 11 quizzes), 104/129 = 80.6% (CSS 104 + 25). **Fix:** an overlay value of exactly `true` on a quiz is a teacher award; `summarizeProgress(…, awards)` counts it on the gateway, PostgreSQL, the student client and the dashboard. No student answers or code are written. PostgreSQL `save` recomputes the summary with the overlay, keeps awards out of `original`, and still 409s browser sessions that do not show the award. Undo is now a stack (50 entries, the old single-object `undo` is read as one entry) that restores exact prior overlay values. Dashboard: actions for all practical, all quizzes, HTML/CSS/both to 100%, per-topic 100%/practical/quizzes, selected complete/incomplete/original, remove all teacher marks; per-step complete/incomplete/original for every task type; aligned quiz answer grid (desktop + 360 px). The Google-backed gateway refuses quiz awards (400). `ops/12-cutover.ps1 -Stage release` = recovery + normal production builds of origin/master, publish + lock, same canary/confirm gate. Tests: Node suite **27/27**; `tests/postgres-completion.mjs` on a disposable PG 17 (API + Chrome) PASS; `postgres-migration` + dashboard rehearsal, `auth-browser`, `sync-browser` PASS. **Production read-only finding:** overlays from the owner's testing on `test`, `akbar` (20 awards) and `an_amiina` (170 awards + 1 answer correction), 7 audit rows 20:51–20:57 UTC Dec 7; old single-entry undo on those 3. The Google rollback guard now refuses (student data changed); PostgreSQL deploys only.
- 2026-12-08 21:39–21:50 UTC — Claude: **cutover CONFIRMED.** The owner canary `test` passed 13/13 against `6b1724a27e1b3e0772246241` at 21:39:35 UTC, and the owner verified the dashboard and completion by hand. The completion fix `a63dc97` was released with `-Stage release` (recovery `6b17248a…`, normal `6b1724a2…`, locked). **GAS_SECRET retirement:** it isn't in the migration snapshot, the repo or git history. The frozen Apps Script rejects every request after its secret check. In PostgreSQL mode it was only the gateway's HMAC proof key, used for session tags, login proofs, rate buckets and diagnostic references. A local rehearsal on a disposable PG passed: old student sessions get 401, re-login works, teacher sessions are kept, code, drafts, weekly attempts and password hashes are unchanged, and register, teacher edit and temporary passwords work. In production a new random `WORKBENCH_PROOF_SECRET` was created (secret, production context, scopes builds/functions/runtime; the Free plan refuses custom scopes and `post_processing` for secrets) and `GAS_SECRET` was deleted from the site environment. Then `-Stage release` built recovery `6b17297ba4a59a27c7c8ee5c` and normal `6b1729943b506f510722a7eb` (commit `a63dc97`), published normal and locked it. The probe returned 401, and the probe's diagnostic reference changed from `25bd1822…` to `754dbb04…`, which shows the new key is in use. Students sign in once more; no data changed. **Pending (owner):** run `node ops\canary\check.mjs test` against `6b1729…`, then Claude runs `-Stage confirm`. Also replace the Apps Script Script Property `GAS_SECRET` with a new random value, and delete `D:\workbench-private-snapshot.json`. Google rollback is retired; rollback = recovery `6b17297b…`.
- 2026-12-08 21:52–22:00 UTC — **MIGRATION PROJECT CLOSED.** Post-rotation owner canary `test` passed 13/13 against `6b1729943b506f510722a7eb` at 21:52:37 UTC, and `-Stage confirm` reported CONFIRMED. The owner replaced the Apps Script Script Property `GAS_SECRET`, deleted the plaintext `D:\workbench-private-snapshot.json`, and had already verified the teacher dashboard by hand. The old value isn't used anywhere anymore: Netlify has `WORKBENCH_PROOF_SECRET`, and old deploys hold it only in their frozen snapshots. **Final state:**
  - Live: normal `6b1729943b506f510722a7eb` (commit `a63dc97`, production context, locked).
  - Rollback: recovery `6b17297ba4a59a27c7c8ee5c` (same DB). The Google rollback is retired.
  - Netlify Free plan, Supabase Free (Tokyo, PG 17.12, schema `workbench`), $0.
  - Kept: sealed DB dumps in `%LOCALAPPDATA%\WorkbenchBackup\db` (latest production `production-20261208-003827`), the sealed snapshots, the env backup and the teacher/runtime credentials in `%LOCALAPPDATA%\WorkbenchProduction`, and both spreadsheet copies (frozen).
  - Closing docs commits pushed with `[skip netlify]`, so no build was triggered.
  - **Ongoing operations, not part of this project:** weekly `ops\10-backup-restore.ps1 -Env production`, resuming Supabase after a holiday pause, and watching the first class. Use `ops/12-cutover.ps1 -Stage release` plus an owner canary and `-Stage confirm` for any future change.
- 2026-12-08 — Claude (side session, owner spec "student activity analytics"): **implemented and verified locally; NOT committed, NOT deployed, production DB and Netlify env untouched.**
  - **Added:** `db/002-activity.sql` (additive, guarded, versioned; 7 `workbench.activity_*` tables, runtime grants only); `server/activity.mjs`; gateway actions `activityReport` (student, own session only) and `teacherActivityLive`, `teacherActivityStudent`, `teacherActivityInterval` (teacher session); client tracker `public/activity.js` (monotonic time, 5-minute slots, batch IDs, backoff, pagehide flush, crash adoption, same-browser tab heartbeat, Uzbek privacy notice); dashboard `public/admin-activity.js` and `public/activity-report.js` (Sinf faolligi, Dars hisoboti, Faollik tab with periods, charts, heatmap, PDF/CSV/XLSX parent report).
  - **Tests:** Node **43/43**; `tests/postgres-activity.mjs` ALL PASS; `tests/activity-browser.mjs` ALL PASS (50 students); postgres-completion, postgres-migration + dashboard, auth-browser and sync-browser PASS.
  - **Docs:** design, accuracy limits, free-tier estimate, security review and deploy/rollback steps are in `docs/ACTIVITY-ANALYTICS.md`.
  - **Resource round (same day, owner request):**
    - Reports every 300 s (±30 s jitter; first at 30 s); local precision unchanged.
    - Teacher view polls every 120 s, has a manual refresh button and shows each student's status age.
    - New admin switch *Faollik qaydini o‘chirish* (`activity_meta.enabled`): student pages stop after the next 404 and hold off for 12 h.
    - Monthly cap `activity_meta.monthly_cap` = 20 000 analytics calls (owner decision, 2026-12-09; Netlify also bills refused, failed and retried calls that this counter does not see), counted after commit. Over the cap, reports are refused and coursework is untouched.
    - Server-level off switch: `WORKBENCH_ACTIVITY=off`, which needs a release.
    - Analytics transactions use a 2 s lock timeout and a 5 s statement timeout. They do not piggyback on coursework saves.
    - Tests: `postgres-activity` ALL PASS (11 groups); `activity-browser` ALL PASS (12 scenarios, including a 1-hour run with 13–14 uploads and the switch); regressions rerun and PASS.
    - Estimate: the current class is ≈45k of 125k calls per month. See `docs/ACTIVITY-ANALYTICS.md`.
  - **Deployed 2026-12-09 (owner approval):**
    - Backup `production-20261209-000903.dump.dpapi` (restore row-identical).
    - 002 rehearsed on the restored copy, then applied to production in 0.45 s with a 3 s lock timeout: version 2, enabled, cap 20 000, runtime-only grants.
    - Commit `ff5353d` released as deploy `6b18cd40b55d17beb8c18767` (locked; previous `6b1729943b506f510722a7eb`).
    - `activity-browser` ALL PASS (12) on the released code.
    - **Confirmed** together with the password-reset hotfix (see below): owner canary PASS, 13 checks, against deploy `6b18d13714ec8394831a01cf` (commit `141783c`) at 2026-12-09T03:58Z. `-Stage confirm` was recorded. Rollback target: `6b18cd40b55d17beb8c18767` (analytics without the fix), or `6b1729943b506f510722a7eb` (before analytics).
- 2026-12-09 — Claude: **teacher password-reset hotfix** (owner report: "nothing visibly happens").
  - **Cause:** every dashboard error went to `#notice` at the top of the page, far above the reset form at the bottom. The page also went inert with no indicator. A short password (server rule 8–128) was rejected by the server with a message the teacher never saw. The server and both reset modes were correct.
  - **Fix** (`public/admin.html`, `admin.js`, `admin.css`):
    - Inline status in the form, with Uzbek messages for too short, blank and mismatched passwords. Invalid input sends no request.
    - "Parol yangilanmoqda..." with a spinner; the button is disabled, so only one request is sent.
    - Success line "O‘quvchi paroli muvaffaqiyatli yangilandi."
    - Errors show "Parolni yangilashda xatolik yuz berdi. Qayta urinib ko‘ring." plus the server reason, and the button is restored.
    - An expired teacher session ends the dashboard with "Seansingiz tugagan. Qayta tizimga kiring."
    - Server rules unchanged.
  - **Test:** new `tests/password-reset-browser.mjs` (PostgreSQL, Chrome, 360 px) covers permanent, manual temporary and generated resets:
    - The new password works; the old one is rejected (401); old sessions end.
    - Progress, weekly attempts and activity rows are byte-identical; the offline draft survives.
    - Also covers the error, network-failure and expired-session paths.
    - Screenshots: `docs/password-reset-screenshots/`.
  - **Regressions:** units 43/43, `auth-browser`, and `postgres-migration` with the dashboard all PASS.
- 2026-12-09 — Claude: **shared class leaderboard** `/leaderboard.html` (owner spec; separate release after the password-reset hotfix).
  - **Files:**
    - New: `public/leaderboard.{html,css,js}` and `server/leaderboard.mjs`.
    - Gateway actions `leaderboard`, `leaderboardProfile`, `leaderboardVisibility` (student session) and `teacherLeaderboard` (teacher session), in `netlify/functions/api.mjs`, `server/auth.mjs` and `server/postgres.mjs`.
    - "🏆 Reyting" links in the student top bar, on the home page and in the dashboard header. CSP header for the page in `netlify.toml`.
    - No schema change: the opt-out flag is `students.metadata.leaderboardHidden`.
  - **Rankings:**
    - Umumiy, HTML and CSS use the curriculum's own completion rules (lifetime; teacher awards counted and shown separately).
    - Faollik, Kod yozish and Mashqlar (genuine only) are filtered by Bugun, Bu hafta, Bu oy, Bu yil or Jami in Asia/Tashkent.
    - Izchillik is the current streak.
    - Ties share a rank.
    - Each student has a private profile with tiles, a yearly heatmap, a 14-day chart and the opt-out switch.
  - **Privacy:**
    - Peers see only the fields listed in `docs/CLASS-LEADERBOARD.md`; the server enforces this.
    - The teacher sees everyone, with opted-out students marked.
    - No identifiers, idle or away time, or session data appear in student responses.
  - **Load:**
    - One request per period, all categories together.
    - Server cache of 60 s per warm function; manual refresh at most once a minute; no polling.
    - The page has no activity tracker, and these calls do not use the 20,000 analytics cap.
    - About 3k Netlify calls a month for the current class.
  - **Tests:** new `tests/class-leaderboard.mjs` ALL PASS (52 synthetic students). Screenshots: `docs/leaderboard-screenshots/`. `tests/preview.mjs` now ignores query strings; the selector in `leaderboard-browser` was updated for the new home-page link.
- 2026-12-09 — Claude: leaderboard released as deploy `6b18d69f4ad87325b2c8a19f` (commit `0d24d96`, locked, previous `6b18d13714ec8394831a01cf`; backup `production-20261209-091719`). Canary/confirm pending at the time of the next change.
- 2026-12-09 — Claude: **client-side pagination** (owner request).
  - **Leaderboard:**
    - 10 per page by default; 10, 20 or 50; the podium on every page.
    - Global and tied ranks kept across pages; search covers all students.
    - Category, period and search reset to page 1; the own-position button opens the right page.
    - No API calls when paging.
  - **Teacher dashboard cards:** 20 per page by default; 10, 20 or 50.
  - **Tests:** new `tests/leaderboard-pagination.mjs` at 23, 52 and 100 students. `class-leaderboard` was updated for the paged own row.
- 2026-12-09 — Claude: **pagination released and CONFIRMED.**
  - Live and locked: deploy `6b18dd41d8ec23f46b8e750a` (commit `d004f99`). Recovery deploy `6b18dd33931a5961e95f6c4d`; previous deploy `6b18d69f4ad87325b2c8a19f` (leaderboard without pagination).
  - Backup `production-20261209-094555`.
  - The owner's canary passed 13 checks; `-Stage confirm` recorded it. This confirms the shared leaderboard as well.
  - Rollback: `ops/12-cutover.ps1 -Site production -Stage publish -DeployId 6b18d69f4ad87325b2c8a19f`.
- 2026-12-09 — Claude: **CSS curriculum expansion** (owner P2): new topics Fonlar (`backgrounds`, 15 exercises / 10 questions), Matnni formatlash (`text-formatting`, 20 / 15) and Matn soyasi (`text-shadow`, 10 / 5), added after Box model. Details in `docs/CSS-EXPANSION.md`.
  - **Assets:** images bundled in `public/bg/*.svg`. Two new check modes in `course-checks.js`: `image` and `same`. 45 goal images.
  - **Progress:**
    - No existing ID changed. The CSS course grew from 129 to 183 steps, so CSS percentages drop for everyone; completed work is unchanged.
    - `teacherList` and the progress snapshots now recompute summaries from the current curriculum instead of trusting the stored summary.
    - "Yangi" markers appear on the home page, the course and topic pages, and the teacher controls.
  - **Tests:**
    - `tests/curriculum.mjs` now expects 183 records and 151 questions, plus 11 controls for the new modes.
    - New `tests/postgres-curriculum-expansion.mjs`.
    - Hardcoded old totals updated in `curriculum-migration`, `teacher-completion`, `postgres-completion` and `html-browser`.
    - All suites pass; `activity-browser` failed once with a sync-conflict message and passed on rerun.
  - **Status:** committed `2eccfef`, not released (waiting for owner approval).
- 2026-12-09 — Claude: **asset versioning + update notice** (owner approved), committed `bb43bfa`, not released.
  - See `docs/CACHING-AND-UPDATES.md`.
  - After changing `public/`, `server/` or `netlify/functions/`, run `node ops/stamp-assets.mjs`; the release script refuses stale stamps.
- 2026-12-09 — Claude: **reliability investigation** (missing coursework / missing activity). See `docs/RELIABILITY-INVESTIGATION.md`.
  - **Production (read-only, anonymous counts):**
    - 11/12 active students reported analytics; the two without reports match pages opened before the analytics release.
    - 3–4 students' whole lesson never reached the server while their analytics kept arriving.
  - **Root cause (reproduced):** a leftover device draft meeting a newer saved copy made the page show the "Nusxani tanlang" prompt, which stopped all saving until the student chose. A close during an in-flight save created such drafts.
  - **Fixes:**
    - Non-blocking automatic merge that keeps the device's differing versions, with a one-click swap per lesson.
    - In-flight state kept in the draft.
    - A final save always attempted on close.
    - Teacher page refreshes on 409.
    - Anonymous `workbench_activity_rejected` log.
  - **Tests:** `tests/recovery-safety.mjs` (owner's 9 safety conditions), `tests/cross-device-sync.mjs`, `tests/teacher-during-class.mjs`.
  - **Student recovery instructions** are in the doc.
- 2026-12-09 ~11:50 — Claude: **reliability fixes + asset versioning released** (owner approved). Canary and confirm pending.
  - Live and locked: deploy `6b18f98dec54162b31da7b9c` (commit `98aa6ba`). Recovery deploy `6b18f975f8fc420f45a15856`; previous deploy `6b18dd41d8ec23f46b8e750a`. Backup `production-20261209-114152` (verified).
  - The CSS curriculum expansion was **held back** by `23608d6` (a revert of `2eccfef`), because `2eccfef` was already on master. Re-apply it after confirmation by reverting `23608d6`.
  - First attempts: one network blip during polling, then `98aa6ba` fixed the stamp check's output leaking into the deploy id. Nothing was published by the failed attempts.
  - Live check: version.json `0296f1cf90ca084a`; `/` no-cache, `/version.json` no-store; stamped script URLs.
  - Rollback: `ops/12-cutover.ps1 -Site production -Stage publish -DeployId 6b18dd41d8ec23f46b8e750a`.
- 2026-12-09 — Owner canary PASS (13 checks) against `6b18f98dec54162b31da7b9c` at 06:50:43Z. **Reliability fixes and asset versioning CONFIRMED** (`-Stage confirm` recorded).
- 2026-12-09 ~12:10 — Claude: **CSS curriculum expansion released** (owner approved; accepts the lower CSS percentages). Canary and confirm pending.
  - Re-applied by `87281a9` (reverts the hold-back `23608d6`).
  - Live and locked: deploy `6b18fea887780135a48c98ad`. Recovery deploy `6b18fe8e134cbe611ae1eae9`; previous deploy `6b18f98dec54162b31da7b9c`. Backup `production-20261209-120812` (verified, 0 mismatches).
  - Live check: version `ad8dfd8c0777a613`; three new topics; images served.
  - Coursework preserved (read-only, counts only): 23 students.
    - Completions 1361 → 1365, quiz answer sets 266 → 267, code 1138 → 1141; the increases are students working during the release, and no count fell.
    - Weekly attempts unchanged (17, same hash). No database migration in this release.
  - CSS steps 129 → 183; class average CSS 39.4%.
  - Rollback: `ops/12-cutover.ps1 -Site production -Stage publish -DeployId 6b18f98dec54162b31da7b9c`.
- 2026-12-09 08:49:50Z — Owner canary PASS (13 checks) against `6b18fea887780135a48c98ad`. **CSS curriculum expansion CONFIRMED** (`-Stage confirm` recorded). Development stopped. Next: UI modernization and responsiveness, to be planned separately.
- 2026-12-11 ~11:59 — Claude: **frontend release** (owner approved "Release now" during a class). Canary and confirm pending.
  - **Contents (commit `ff010a2`, branch `frontend-modernization` fast-forwarded onto master):**
    - React interface at `/v2/` and `/v2/admin.html` (phases 1–5). The classic interface stays the default.
    - UI overhaul.
    - Curriculum code formatting and the "Formatlash" button.
    - Teacher wallpapers (Sozlamalar › Ko‘rinish). The owner keeps all 34 images, licences unverified; see `docs/frontend-2/TEACHER-APPEARANCE.md`.
    - Shared `lesson-engine.js`.
  - **Scope:** no database, API, authentication or sync changes.
  - **Live and locked:** deploy `6b1b9f25f9d9f87eea8e17fa`. Recovery deploy `6b1b9f0de6934d10df972186`; previous deploy `6b18fea887780135a48c98ad`.
  - **Backup:** `production-20261211-115707` (verified, 0 mismatches).
  - **Live check:**
    - version `bbcb19b2687b6130`; probe static 200 / API 401;
    - `/`, `/v2/`, `/admin.html`, `/v2/admin.html` and `/leaderboard.html` load with no script errors; wallpapers served.
  - **Students:** 23 students and 23 progress rows unchanged; 17 weekly attempts unchanged.
  - **Class activity:** all student heartbeats and saves stopped at 11:57:02, before publishing at 11:59:05, which points to the lesson ending.
  - **Rollback:** `ops/12-cutover.ps1 -Site production -Stage publish -DeployId 6b18fea887780135a48c98ad`.
  - **Release run:** made from the worktree, because its HEAD had to equal origin/master. Its log was appended to the main checkout's `ops/reports/12-cutover-production.txt`.
  - **Pending:** run the canary and `-Stage confirm` from the main checkout.
- 2026-12-11 ~12:30 — Claude: **cutover to Web Workbench 2.0 as the only interface** (owner's explicit approval). Canary and confirm pending.
  - **Commit:** `e9b6ed2`; see `docs/frontend-2/CUTOVER.md`.
  - **Pages:**
    - `/`, `/admin.html` and `/leaderboard.html` serve the new interface.
    - `/v2`, `/v2/`, `/v2/index.html`, `/v2/admin.html` and `/v2/leaderboard.html` return **301** to the same page, keeping the query and `#route`.
    - "Klassik interfeys" is removed everywhere.
    - The classic pages moved to `legacy/classic/` (not published; used as a test fixture and as the leaderboard source).
  - **Scope:** no server, database, authentication or sync changes. Same engines, cookie (`Path=/`) and localStorage keys. No service worker.
  - **Tests:** all suites pass, including the new `tests/v2-cutover.mjs`. It covers the canonical pages, redirects, no CSP violations under the emulated production headers, and a classic-page session plus an unsent local draft carried over to the new page.
  - **Live and locked:** deploy `6b1ba6af1a49c2a85bc557a0`. Recovery deploy `6b1ba6989f5c8e01daad0b4f`; previous deploy `6b1b9f25f9d9f87eea8e17fa` (classic default; kept as the emergency rollback, not publicly reachable).
  - **Backup:** `production-20261211-122857` (verified, 0 mismatches; the earlier attempt at 12:27 differed only in `activity_slots` because two students were online).
  - **Live check:**
    - version `a02778c0456a155b`;
    - in a real browser, `/` renders the new sign-in (Serenity, clock) and `/admin.html` the new teacher sign-in; old `/v2/#course/css` lands on `/#course/css`;
    - `/account.css` returns 404; `/admin.html` keeps `no-store` and `default-src 'self'`.
  - **Netlify injection:** Netlify injects `/.netlify/scripts/hud` (a "Powered by Netlify" badge) into deploys built today; this morning's deploy has none.
    - It shows on `/` (bottom right).
    - On `/admin.html` and `/leaderboard.html` our CSP blocks its inline code (2 console messages; our pages are unaffected).
    - Not part of our code; left for an owner decision.
  - **Rollback:** `ops/12-cutover.ps1 -Site production -Stage publish -DeployId 6b1b9f25f9d9f87eea8e17fa`.
  - **Pending:** owner canary `node ops\canary\check.mjs test`, then `-Stage confirm`, both from the main checkout.

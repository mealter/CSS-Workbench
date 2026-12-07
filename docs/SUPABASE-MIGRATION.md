# Supabase migration readiness

**Production decision: NO-GO.** The local PostgreSQL migration and recovery path passed. Hosted connection permissions, quota headroom, latency, backup restoration, historic source-data quality and a real Netlify release switch still require evidence. Use synthetic accounts throughout staging. Production cutover requires separate owner authorization.

## Storage and API inventory

- The existing browser posts actions to the Netlify gateway at /api/workbench. Student identity, aliases, sessions, revision conflicts, teacher actions and weekly-test actions retain the same browser contract. public/account.js owns offline state, revisions and unsent drafts. public/weekly.js retains the attempt identifier for a retry. Keep the original site origin, browser storage keys and permanent IDs at cutover.
- netlify/functions/api.mjs handles progress and weekly workflows. server/auth.mjs selects the provider and authenticates sessions. server/progress.cjs and the course definitions remain the curriculum authority. apps-script/Code.gs is the source provider, including spreadsheet locks, Script Properties, audit records and derived course summaries. Its curriculum refresh callback and Google transport are bypassed in PostgreSQL mode. The existing Google setup guides and mock Google fixtures still apply to that provider.
- Users stores username and encoded verifier. A numerically typed ID may carry significant zeros in its displayed form. PostgreSQL stores the canonical permanent ID and current login separately, preserves the verifier verbatim, and checks alias ownership. The supported verifier includes scrypt N=32768, r=8, p=3, a 16-byte hex salt and 64-byte hex result, optionally wrapped with temporary-password expiry in milliseconds. Student sessions are signed cookies, with credential proof and a revocation nonce on the server. Teacher credentials, session tag, expiry and epoch are distinct. Preserve the existing session and proof signing secrets for session continuity.
- Progress stores counters, percentages, revision, timestamp, original code, completion flags, answers, and teacher override/undo data. Long JSON is continued in numbered cells. PostgreSQL keeps original submissions separately from overrides and retains the per-account revision. Concurrent writes serialize in transactions and stale revision saves receive HTTP 409. The exercise_work view exposes exercise-level records.
- WeeklyTests stores immutable student/attempt IDs, attempt number, submission time, answer digest, topic breakdown and scoring. WeeklyCorrections links versioned edits to the original attempt and student. Leaderboards derive from those records. AdminHistory retains prior and new values. Script Properties include aliases, account metadata, teacher credentials/session, failed login summaries, rate buckets, and curriculum maintenance state. db/001-workbench.sql defines the destination. migration/source.mjs lists exact source headers and validates relationships. The owner-only archive retains the export including formulas and supplementary columns.
- In PostgreSQL mode the application uses a restricted SQL login via server/postgres.mjs. It does not use Supabase Auth or require browser database keys. Public course pages and the Uzbek teacher dashboard keep their existing interface.

## Isolated setup

1. In a **Free** Supabase organization create an empty project named css-workbench-staging. Use a unique database password stored in a password manager. Stop if billing, a trial, or a plan upgrade is required. Check current organization usage and free-project capacity before provisioning. Share only the project reference. [Supabase billing](https://supabase.com/docs/guides/platform/billing-on-supabase)
2. In the project's Connect dialog record the **session pooler** connection details for the operator and **transaction pooler** details for the application. Use TLS with certificate verification. Supply a trusted CA privately via NODE_EXTRA_CA_CERTS if necessary. Use the host/user from Connect, a percent-encoded password, and no query parameters in the Node connection URL. Keep owner credentials off Netlify. [Supabase connection guidance](https://supabase.com/docs/guides/database/connecting-to-postgres)
3. Run npm ci in this checkout. With psql connected as the owner to the confirmed empty staging project, execute the following. Replace the marker with 32 newly generated lowercase hex digits. Use the psql password prompt to set a unique password. Leave the workbench schema outside the project's exposed Data API schemas.

~~~sql
\set ON_ERROR_STOP on
\i db/001-workbench.sql
INSERT INTO workbench.installation(singleton,marker) VALUES(true,'<marker>');
CREATE ROLE workbench_app LOGIN;
GRANT workbench_runtime TO workbench_app;
\password workbench_app
~~~

4. Configure only the isolated Netlify site's private function environment. Set WORKBENCH_STORAGE=postgres, WORKBENCH_STAGING_ID to that marker, SITE_ORIGIN to the exact staging HTTPS origin, and WORKBENCH_DATABASE_URL to the restricted login's transaction-pooler URL (user normally workbench_app.PROJECT_REF). Set SESSION_SECRET, WORKBENCH_PROOF_SECRET, ADMIN_USERNAME and ADMIN_PASSWORD_HASH for staging. For a continuity rehearsal copy the matching secrets from the synthetic source installation. Keep credential values out of the frontend, repository, command history and build output. Omit GAS_URL and GAS_SECRET from this deployment. Hold traffic with WORKBENCH_MAINTENANCE=1 until activation.
5. Populate an isolated source with synthetic students, saved code, quiz results, a corrected weekly attempt and an outstanding temporary password. Exercise the export/import sequence below. Rehearse the compatible recovery deployment on the same staging origin. Confirm the Data API cannot read the private schema and the runtime login cannot read source_archive. Check both providers' free usage and sharing with other sites before every wave.

## Frozen export, import and verification

1. Before any eventual production work, obtain authorization, prepare a PostgreSQL-capable recovery bundle and retain the current deployment, versions and private configuration. Make a private encrypted backup of the complete source workbook and Script Properties/configuration. Restore into an isolated environment and verify its contents before proceeding. Treat the export and SQL dumps as credential-bearing student records. Keep them outside Git, build directories, chat and shared drives.
2. Enable Netlify maintenance, pin the source spreadsheet ID, and set MIGRATION_FROZEN=1 on the Apps Script project running the freeze-aware Code.gs. Disable any older deployments, triggers or external writers that can bypass the freeze. Drain in-flight operations, resolve outstanding synchronization leases, and prevent manual edits. The export checks the pin and freeze flag but cannot enforce external writer isolation.
3. In the bound, authorized spreadsheet editor add migration/Export.gs. Run exportWorkbenchSnapshot_ from the Apps Script editor and download the snapshot in the spreadsheet dialog. Keep the original unchanged. If the editor export exceeds Google execution or dialog limits, keep the source intact and stop pending a rehearsed batch export.
4. In a private operator process set WORKBENCH_SOURCE_ID to the exact frozen workbook ID, WORKBENCH_TARGET_MARKER to the expected marker, and WORKBENCH_MIGRATION_URL to the new target's owner session-pooler URL. For a future separately authorized production destination use the literal marker production and omit WORKBENCH_STAGING_ID on production. Prepare that empty database as in isolated setup. Keep all writers offline. Run:

~~~sh
node migration/import.mjs apply /private/snapshot.json
node migration/import.mjs verify /private/snapshot.json
node migration/import.mjs activate /private/snapshot.json
~~~

Retain the count/checksum reports privately. Apply checks the source structure, IDs, aliases and relationships, archives the snapshot, commits checkpoints in batches and compares canonical SHA-256 digests and counts of every projected table with actual database reads. Resume an interrupted apply with exactly the same snapshot. Activation repeats verification. Unmapped, malformed, ambiguous or inconsistent source evidence blocks release. Investigate in a private copy. Never repair the original simply to satisfy a validator. Sequence IDs assigned to imported audit rows are internal. Preserve audit ordering. Browser-only drafts are held on the original device and absent from either database.

5. Before opening production traffic keep the same HTTPS origin, cookie configuration, SESSION_SECRET, legacy GAS_SECRET value as WORKBENCH_PROOF_SECRET, and teacher configuration. Preserve the frozen source. Enable the verified PostgreSQL release, clear maintenance, then check authorized canaries for pre-cutover sessions, login, alias, password recovery, revision and code, quizzes, attempts, ranking, teacher overlays and draft recovery. Confirm a fresh write on a second device. Monitor latency, conflicts, errors and free quotas. A failed gate keeps the release closed.

## Recovery after a switch

1. Enable maintenance on the active site and drain writers. Retain the current database including every post-cutover write. Take a private encrypted logical backup (pg_dump in custom format via the owner session connection). Capture table counts, revision/timestamp and attempt/correction evidence at this freeze. Rehearse restoring the backup with pg_restore into a separate empty target with required roles and verify before relying on it.
2. Switch to the prebuilt, rehearsed **PostgreSQL-capable** release pointing at the same up-to-date database. Preserve signing keys, restricted role, marker, origin and cookies. Set WORKBENCH_RECOVERY_ONLY=1 to suspend teacher account mutations. Clear maintenance after checks. Students can redeem existing temporary passwords, recover local drafts and continue coursework. Confirm pre/post-cutover IDs, password changes, latest revisions, new weekly attempts, corrections and teacher access before reopening fully.
3. If the database is damaged, stay in maintenance. Restore the latest verified frozen backup to a clean target and reconcile any writes beyond that backup before reopening. If evidence is missing, remain closed. The frozen spreadsheet can only resume service if evidence proves **zero** destination-only writes. No reverse PostgreSQL-to-Sheets migration is implemented.

## Reproducible evidence and hosted release gates

- The regression suite passed 21/21. An offline Netlify production-context build bundled the Functions. Neither operation deployed a site.
- With a disposable PostgreSQL 17 server on 127.0.0.1, set WORKBENCH_LOCAL_TEST_URL to its owner connection and run node tests/postgres-migration.mjs. The test creates a new random database and roles. A forced interruption after student records committed left zero partial progress rows. Resume, repeat apply, independent verification and activation succeeded. The counts matched for 2 students, 2 progress rows, 1 attempt, 1 correction, 4 audit entries, 2 diagnostics, 2 limiter records and 1 teacher row.
- The migrated gateway ran with Google configuration removed. Tests checked an existing signed cookie, displayed ID 0007, alias, multi-cell Unicode code, original and teacher-adjusted results, correction undo, concurrent writes (one success and one conflict), old-session revocation and restricted database permissions. In recovery mode an outstanding source-issued temporary password could be changed and then failed on reuse. A changed credential, post-cutover code revision and corrected weekly result survived the switch.
- Set WORKBENCH_PG_BROWSER=1 with Chrome and the project's browser test dependencies to include teacher search, resets, audit/logout and offline draft recovery at 360px. Set WORKBENCH_PG_WAVES=1 to include the six local HTTP waves. All times below are local wall-clock milliseconds against real PostgreSQL, using the local Functions harness.

| Concurrent students | Requests | Failures | Verified students | Request p95 ms | Login through readback p95 ms |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 7 | 0 | 1 | 173 | 182 |
| 5 | 31 | 0 | 5 | 215 | 373 |
| 10 | 61 | 0 | 10 | 398 | 581 |
| 20 | 121 | 0 | 20 | 763 | 996 |
| 30 | 181 | 0 | 30 | 1147 | 1534 |
| 50 | 301 | 0 | 50 | 1882 | 2307 |

- Hosted staging: **no measurements yet**. Once isolation and quota headroom are confirmed, set STAGING_ORIGIN and WORKBENCH_STAGING_ID privately. Run node tests/postgres-waves.mjs 1, review, then run individual sizes 5, 10, 20, 30 and 50. Each wave checks the isolated host, marker and PostgreSQL provider, registers synthetic users sequentially, runs concurrent login/save/weekly workflows, then checks each saved state, revision and attempt ID. Budget for 6N+1 HTTP calls per wave, database work and any deployment credits. Stop on an error, quota uncertainty, inability to reserve headroom for production, or any requirement to pay. Collect provider function duration, pool pressure, database lock waits, connection counts, HTTP errors and actual quota deltas independently of client latency. Keep credentials and student content out of evidence.
- Release remains gated on successful hosted import/export, negative privilege checks, six safe live waves, backup restoration, actual deployment and recovery rehearsal, same-origin offline draft recovery, and final independently verified source/target reconciliation. A source snapshot with historical formats the importer rejects requires a tested mapping before cutover.

### Administrator dashboard rehearsal

The dashboard scenario runs in Chrome with one teacher context and two independently authenticated student browser contexts. It verifies student cards and both course meters, an HTML course bulk award, undo with exact state comparison, an individual award, alias change, generated password reset, mandatory change, permanent ID retention and two-way coursework synchronization through the editor. Only the synthetic account created for the scenario is edited. Each account name and password is random. The hosted runner checks the pinned staging origin, database marker and PostgreSQL provider before creating accounts.

Local reproduction: set WORKBENCH_PG_DASHBOARD=1 together with WORKBENCH_LOCAL_TEST_URL, CHROME_PATH and the playwright-core dependency as in the local migration test, then run node tests/postgres-migration.mjs. This passed against the disposable PostgreSQL database. Hosted reproduction: on the isolated staging deployment set STAGING_ORIGIN and WORKBENCH_STAGING_ID in the test process, privately supply STAGING_TEACHER_NAME and STAGING_TEACHER_PASSWORD, then run node tests/postgres-dashboard.mjs. Keep the synthetic account for comparison during the recovery rehearsal. The hosted scenario remains pending.

### Hosted staging preflight, 6 December 2026

The owner session pooler accepted a certificate-verified connection to the pinned staging project. Before provisioning, the target contained zero public tables and no workbench schema. The restricted application role connected through the transaction pooler on port 6543. The marker matched, application readiness was false, the role could neither read source_archive nor update checkpoints, and both anon and authenticated lacked schema usage. On serverless deployments supply the trusted Supabase root as multiline WORKBENCH_DATABASE_CA_PEM. The staging owner URI remains private to the operator.

The separate rehearsal workbook and bound Apps Script project matched the original local provisioning record. Its staging-only editor menu prepares a private export after draining earlier requests. Invoking the menu freezes the source by retiring the staging gateway key. Its existing encrypted backup is required to restore the Google staging gateway if a rehearsal needs to restart. Keep the source frozen through migration. This menu is installed in the staging editor only. Import, hosted dashboard tests, load waves and rollback are pending.

### Hosted staging export recovery

Live checks matched the bound workbook, both spreadsheet Script Property pins, and the rehearsal marker. The source remained frozen with its gateway key absent. There were zero active, expired or malformed write leases. The old exporter rejected two expired 10-minute rate counters from the legacy backend and a historical configuration property whose name was SITE_ followed by the staging origin and whose value was that exact origin. The canonical SITE_ORIGIN property was absent. Neither historical counter was a write lease. The new exporter preserves their exact keys and values in the owner-only archive, checks the historic limits, and rejects live or malformed counters. It accepts the historical URL only for the recognized staging origin. Unknown properties, pin mismatches and outstanding leases continue to block export. Editor failures now display the specific failed check.

The automated recovery exported the three source sheets into an owner-only file, verified the local readback against Drive's checksum and stored the local copy encrypted with Windows DPAPI. The temporary staging editor transfer function was removed and its removal verified. The offline PostgreSQL staging import and an independent verification pass agreed on all eight table counts and canonical checksums, including one student, one progress row and one weekly attempt. No new schema or deployment was required. The application readiness flag remained false. Cloud Logging and Apps Script process history returned HTTP 403 with the available authorization, so the original exception trace could not be retrieved. The diagnosis was reproduced from the installed exporter and observed live configuration. Run node --test tests/migration-export.test.mjs for the focused checks.

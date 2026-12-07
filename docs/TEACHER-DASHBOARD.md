# Teacher dashboard release

## Configuration and isolation

The staging username and scrypt verifier are prepared in the operator’s Windows user-encrypted staging configuration. Keep the bootstrap password private and rotate it in **Kabinet parolini yangilash** before sharing the staging URL. Supply `ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH` as Netlify Functions environment variables. The verifier format is the existing student scrypt format, with a fresh 16-byte random salt, N=32768, r=8, p=3 and 64 output bytes. Never put a plaintext password or verifier in the published site. The gateway also requires the existing `GAS_URL`, `GAS_SECRET`, `SESSION_SECRET` and `SITE_ORIGIN` for that environment.

Staging uses an independent spreadsheet and Apps Script deployment. Keep the identical staging marker on the gateway and in Script Properties and keep both spreadsheet ID pins. A gateway with a staging marker cannot authenticate against an unmarked backend. The staging bootstrap password fails the production login strength check. For a future production release, choose an independent administrator credential of at least 14 characters with a letter and a non-letter. Use a password manager. Changes made in the dashboard replace the bootstrap verifier in private Script Properties and terminate the administrator session.

## Storage and recovery

- A login alias resolves to the permanent account ID. Coursework, local drafts, weekly drafts and attempt rows keep their original keys. Both registration and rename reserve existing IDs. Keep Script Properties as part of any disaster-recovery backup.
- Teacher corrections are overlays in the chunked progress JSON. The original code, completion flags and quiz answers remain available. A correction remains authoritative until replaced or removed. Completing practical exercises changes only practical flags. The student and the teacher see the effective course totals. Undo restores the previous overlay for the latest progress edit and preserves subsequent student code.
- **Teacher completion (PostgreSQL, December 2026).** An overlay value of `true` awards completion and `false` withdraws it, for practical steps and topic quizzes alike. A quiz award counts as passed without changing the student's answers, marks or weekly attempts. The student homepage, course and topic indicators, the dashboard and the stored summary all use the same formula (`summarizeProgress` with the overlay). Bulk actions only change steps that are not already in the wanted state, so genuine student completions keep their own label. Every completion action can be undone, newest first, up to 50 steps, and each undo restores the exact previous overlay values. A browser session that does not yet show a teacher change is refused (409) and reloads the corrected state. The Google Sheets backend does not support quiz awards and refuses them.
- An account created before registration timestamps were recorded displays an unknown registration date. The dashboard counts students with recorded login or progress activity during the last seven days. Both course averages include zero-progress accounts.
- **AdminHistory** is created on the first audited action. **WeeklyCorrections** is created on the first weekly correction. Corrections reference the permanent student and attempt IDs. Rankings use the corrected total, while the individual topic breakdown reflects the original submission. An administrator can restore the prior counts by another explicit correction.
- The browser receives no student or administrator password verifier. Generated temporary passwords are shown only in the issuance receipt. Personal and manually assigned passwords are never added to the audit history.
- The backend flushes a pending audit entry before each administrative change and records completion afterward. An interrupted write can leave a pending entry even if the change took effect. If a change times out, reopen the profile and inspect the revision, original result and history before retrying. Keep the staging failure and rollback rehearsal as a release gate.

## Staging release and rollback

1. Confirm that the staging site and Google owner have independent free quota headroom. Stop if testing would consume production capacity or enable billing.
2. Use the pinned synthetic staging workbook. Deploy the dashboard version of **Code.gs** as a separate versioned Apps Script web app under the staging owner. Preserve the staging spreadsheet pins and shared secret. Existing accounts need no migration for this dashboard.
3. Configure the dedicated Netlify staging project to use that exact Apps Script URL and the staging-only admin environment. Build the complete site and function with **WORKBENCH_RECOVERY_ONLY=1**. Record this deployment as the dashboard-compatible recovery release. Then build with the flag set to **0** and record the normal deployment.
4. On staging, verify a synthetic account with an offline code draft, a login alias, a revoked session, an outstanding temporary password, a teacher award and a corrected weekly attempt. Run each authorized wave individually. Check identity, quotas, lock waits, latency and stored state between waves.
5. Rehearse rollback by restoring the recorded **dashboard-compatible recovery** Netlify deployment. Keep the dashboard Apps Script version and all Script Properties. Verify student login, required password change, original draft text, effective totals and leaderboard. Recovery mode prevents new administrator mutations. Return to the recorded normal deployment and verify the same account.
6. An old Apps Script version predating aliases and correction overlays can misread modified accounts or discard correction metadata. Keep older deployments away from the updated workbook once dashboard writes are enabled. Production remains gated on live staging results and a separately authorized release.

## Local verification

Run the Node suite with `node --test (Get-ChildItem tests/*.test.mjs).FullName` in PowerShell. The dashboard test executes the real gateway and Apps Script against synthetic in-memory Sheets. Run `node tests/auth-browser.mjs` with Playwright Core and Chrome available to test the teacher and student screens, including an offline draft. Run `netlify build --offline --context production` from a detached copy of the application to verify bundling without deploying.

## Evidence for this release candidate

| Check | Observed result |
| --- | --- |
| Node regression suite | 21 passed, 0 failed. Uses a simulated spreadsheet and Script Properties with the actual gateway and Apps Script source. |
| Authorization and account identity | The new dashboard test exercised student requests to nine teacher operations, teacher password rotation, session revocation, login alias collisions and a second signed-in device. A separate test verified that a weak bootstrap credential is rejected without matching staging configuration and that the teacher login limit is enforced. |
| Curriculum and assessment integrity | Individual, topic, HTML-wide and all-practical edits used the real curriculum. Tests checked percentages, original code and quiz answers, undo after a later code save, stale revision rejection, an immutable weekly submission and corrected leaderboard scoring. |
| Real Chrome, local service adapter | Teacher and student sessions at a 360 px teacher viewport exercised a bulk HTML award, undo, individual award, temporary password, offline draft recovery and rename. Separate browser runs passed for weekly tests, leaderboard views and cross-course offline conflict resolution. |
| Production-context build | The Netlify CLI completed an offline build from the isolated release copy. |
| Live Google staging | The pre-existing isolated staging bootstrap deployment confirmed the secret and both spreadsheet identity pins. This was a single configuration check. |
| Live Netlify and release rehearsal | Pending Netlify CLI authorization and free-tier quota verification. No live student waves, dashboard deployment or recovery rehearsal were executed for this report. |

**Release decision — NO-GO for production.** Real write contention, failure recovery between an audit entry and its mutation, service quotas and the compatible recovery deployment still require the isolated live rehearsal. No production records were used. No billing, hosting upgrades, trials or automatic recharges were enabled.

## Live staging update, 6 December 2026

The isolated Netlify site is https://css-workbench-staging-a5859462c5.netlify.app on the mealter legacy Free team. The provider reported overage accumulation disabled. Staging uses site-level environment variables with the free plan's default scopes. No repository or billing upgrade was connected.

The historical release created a synthetic student, saved CSS code at revision 1 and recorded a weekly attempt. The compatible recovery release authenticated the same student and returned the original ID, code, completion flag and weekly attempt ID. Both the recovery and normal gateway returned the expected staging marker and protocol. The normal teacher page was served successfully.

The first new Apps Script upload failed on logical OR assignment even though clasp returned success. Replacing that expression with explicit initialization passed both dashboard regressions locally and the staging upload. A direct backend identity check and a second check through the deployed gateway verified the corrected version.

Production decision remains NO-GO. The six controlled load waves and password-reset/offline rollback rehearsal remain pending. The current Google authorization returned HTTP 403 ACCESS_TOKEN_SCOPE_INSUFFICIENT for staging project metrics and execution history. Google owner quota isolation and monitoring need confirmation before load. No live latency distribution or lock measurements have been recorded.

# Student sign-in and teacher password recovery

The Uzbek teacher dashboard is available at `/admin.html`, or through **O‘qituvchi kabineti** on the student sign-in page. A signed-in student can use **Parolni almashtirish**. This release requires coordinated updates to the existing Apps Script web app and the Netlify site. Existing accounts require no migration.

For the current dashboard, use the [teacher dashboard configuration and recovery instructions](TEACHER-DASHBOARD.md). The key-based teacher workflow and release evidence below document the earlier release.

## Findings

These conditions were identified in the previous code and exercised with synthetic records. Determining which condition affected a particular student requires a sign-in attempt on the released version and its diagnostic entry.

| Finding | Classroom symptom | Change |
| --- | --- | --- |
| The gateway trimmed and lowercased the submitted name. Apps Script located a cell and then compared its raw value to that string using strict equality. | A historical mixed-case name, padded cell or value returned by Sheets as a number or boolean could fail lookup or produce a service error. | Registration, sign-in and Sheets lookup now use Unicode NFKC normalization, trim outer whitespace and fold case. Sheets uses displayed identifiers, including visible leading zeros. Internal spaces remain invalid. Legacy digit-only IDs can sign in. New names still begin with a Latin letter and use 3–32 characters. |
| Ten-minute counters included successes. The original implementation used just one digest byte to select a shared counter. | Repeated successful logins or a different student in the same bucket could block a student who had the correct password. | Each account and source has its own counter within a shard. The backend reserves capacity before verification, then releases a successful request's reservation. The limits are 12 per student and 160 per source per window. Teacher resets clear the student's counter. Teacher login has a separate allowance. |
| Sign-in also loaded the progress row. A missing row produced an authentication error. Several other backend failures shared one message. A new registration could overwrite an existing progress row without a matching user row. | A student could see a login failure after supplying valid credentials. An attempted re-registration could put earlier work at risk. | Credential checks, progress data errors, unexpected headers, rate limits, expired sessions and upstream failures have separate paths. Registration refuses names with orphaned progress or weekly results. Ambiguous IDs require review by the sheet owner. |
| Registration and login already used identical scrypt parameters. Verification trusted the stored string's shape and sent the complete stored verifier to Netlify. | A malformed or whitespace-padded credential record could reject the correct password. | Apps Script validates the existing format locally. The gateway receives the salt and derives a keyed proof for comparison. Ordinary login leaves the credential cell untouched. An unsupported credential is flagged for teacher reset. |
| The editor-only reset required access to the bound spreadsheet; the session-only endpoint could still report an old session as valid after a reset. | Teachers had to handle recovery in the script editor. A revoked device could still appear signed in until it requested progress. | The dashboard supports manual and generated temporary passwords. Every student session check verifies the current credential. A successful password change issues a fresh session. |

Passwords remain case-sensitive and whitespace-sensitive. Leading and trailing spaces and Unicode characters are used exactly as entered. Only the stored credential envelope tolerates outer padding. The original scrypt format uses a random 16-byte salt, N=32768, r=8, p=3 and a 64-byte output. New personal passwords must be 8–128 UTF-16 units and contain at least one non-whitespace character.

For legacy boolean cells, the backend uses the underlying true or false value across spreadsheet languages. For numeric IDs, it preserves a digit-only displayed ID such as `0007`. If Sheets already discarded significant digits and the original ID cannot be determined from the cell, the sheet owner must reconcile the record with the original class roster.

## Teacher and student workflows

1. Open **O‘qituvchi kabineti**, enter the teacher key and search by all or part of a username. The dashboard shows up to 20 matching accounts per page, a journal reference and any account issues.
2. Select **Parol berish** beside the intended student. Confirm the displayed username. Choose **Avtomatik yaratish** or **Qo‘lda kiritish**. Manual entry requires confirmation.
3. Confirm the reset. Give the temporary password privately to the student. An automatically generated password is displayed once, until the receipt is dismissed or the session ends. If the response is lost, search again and issue a replacement.
4. The student signs in within 24 hours and enters the temporary password as the current password. Choosing a personal password unlocks the courses, tests and saved progress. Both expiry and the required change are checked on the server.
5. For a routine change, a signed-in student selects **Parolni almashtirish**, enters their current password and confirms the new one. Other sessions lose access. Local drafts remain associated with the same student, including when an offline device needs to sign in again.

## Access and diagnostics

- The teacher key is independent of student accounts. The Netlify function checks a digest of the high-entropy key. The teacher receives a separate HttpOnly, Secure, SameSite=Strict cookie, valid for 15 minutes. Apps Script checks the active server-side session before search, log access, reset and logout. Opening a new teacher session replaces the previous one.
- Student password replacement verifies the current password and expected student identity while holding the per-student write lease. A reset updates the credential in the existing `Users` row. An expiry marker and the new temporary verifier share one cell so the two take effect together. No progress, weekly or leaderboard row needs a credential update.
- **Kirish jurnali** shows the latest 40 recorded credential failures, rejected teacher keys, resets and successful password changes. Match the journal reference beside a student's search result to its timestamp and reason. Wrong passwords and unknown names have distinct private reasons and share the same student-facing message.
- Netlify function logs use event `workbench_auth` with an operation, HTTP status, reason and, where applicable, a keyed account reference. Use these for throttling, configuration, connectivity and backend failures, including when Sheets cannot record an event. Journal and application logs omit passwords, raw usernames and IPs, salts, verifiers, session tokens and request bodies. The application never attempts password recovery from an existing hash.
- A duplicate normalized ID or missing progress row requires the sheet owner to reconcile the original records. Review `Users!A`, `Progress!A` and the student's historical rows. Keep the original identifiers and existing data while establishing the correct ownership. A temporary password can repair a malformed credential once the account and its progress record are unambiguous.

## Release steps

1. Schedule the two releases together between classes. Confirm the existing private spreadsheet backup and current Apps Script version. Keep `SHEET_ID`, `GAS_URL`, `GAS_SECRET`, `SESSION_SECRET`, the production origin and existing spreadsheet tabs. Login and registration use a new gateway-to-script protocol.
2. Generate one teacher key on a trusted computer in a private terminal using Node. This command prints a **new** secret and its configuration digest. Store the first value in the teacher's password manager. Copy only the second value into Netlify under `TEACHER_KEY_SHA256`.

   ```sh
   node -e "const c=require('node:crypto');const k=c.randomBytes(32).toString('base64url');console.log('Teacher key:',k);console.log('TEACHER_KEY_SHA256:',c.createHash('sha256').update(k).digest('hex'))"
   ```

3. In the existing Netlify project, set the digest in the **production** environment, available to **Functions**. The teacher cabinet remains disabled until configured. Student sign-in uses the existing secrets. To replace a lost or disclosed teacher key, generate a new pair, change the digest and redeploy Netlify. [Netlify function environment variables](https://docs.netlify.com/build/functions/environment-variables/)
4. **Redeploy Google Apps Script.** Replace the code in the existing bound project's `Code.gs` with this release. Save, then choose **Deploy → Manage deployments → existing web app → Edit → New version → Deploy**. Keep the existing URL, owner and access settings. This authentication update needs no `setup` or `migrateCurriculum` run. [Google Apps Script versioned deployments](https://developers.google.com/apps-script/concepts/deployments)
5. **Redeploy Netlify** using the full project, including `public/`, `netlify/functions/`, `server/` and `netlify.toml`. Release the frontend and function together. Older frontend tabs can be refreshed. During the interval between deployments, fresh sign-ins and registrations can be unavailable.
6. With a designated test account, verify sign-in, check its existing work, reset it through the teacher cabinet, complete the required password change, and reopen the work. Confirm that a separate, previously signed-in browser must sign in again and that a student session cannot open teacher data. Keep the spreadsheet restricted to its trusted editors.

The authentication changes were tested locally. No deployment, live account lookup, production credential inspection or student-data migration was performed.

## Verification

| Local check | Result |
| --- | --- |
| Automated Node suite | 14 passed, 0 failed. Includes registration, actual scrypt verification against a historical-format fixture, password changes and resets, legacy sheet types, expired temporary passwords, rate limits, concurrent replacement attempts, missing or malformed records, unexpected headers, curriculum migration, weekly scores and leaderboard behavior. |
| Administrator access | Signed-out and student requests denied for search, reset, events, status and logout. Cross-origin requests denied. Logged-out, expired and superseded teacher sessions denied. Missing teacher configuration disables staff access. |
| Preservation | Password resets and changes kept student ID and extra teacher columns, saved code, completed lessons, quiz selections, progress revision, weekly attempts and leaderboard result. Noncanonical IDs retained their stored cell values. |
| Browser recovery, including a 360px teacher screen | Generated and manual resets, wrong current password feedback, forced first change, voluntary change, journal and logout passed. A student with an offline, unsent draft recovered and synchronized its exact text after a reset. |
| Existing browser regressions | All 129 CSS steps passed. Existing account, offline, conflict, quota, theme, mobile layout, progress synchronization and HTML/CSS cross-course draft merge checks passed. |
| Classroom storage simulation | Progress saves for 20, 30 and 50 simultaneous students had 0 failures, with 20/20, 30/30 and 50/50 matching records. A 20-student mixed-course run and a separate 20-student weekly submission plus leaderboard run also had 0 failures. These use simulated Sheets services. |
| Production build | Netlify bundled the function successfully using the offline production context. |

The Node tests execute the real Netlify handler and Apps Script source against local Sheets, Properties and locking adapters. Chrome tests exercise the served interface. Real Google permissions, deployed configuration and the conditions affecting particular classroom accounts still require the release check above.

In the final local simulation, 95% of progress saves completed within 510 ms at 20 students, 674 ms at 30, and 996 ms at 50. The separate 20-student weekly submission run had a 95th-percentile latency of 2.735 seconds. These timings describe the test adapter and local hardware.

## Changed files for this release

| Area | Files |
| --- | --- |
| Gateway, credentials and storage | `netlify/functions/api.mjs`, `server/auth.mjs`, `apps-script/Code.gs` |
| Student sign-in and password changes | `public/index.html`, `public/account.js`, `public/account.css` |
| Teacher cabinet | `public/admin.html`, `public/admin.js`, `public/admin.css` |
| Configuration and instructions | `.env.example`, `netlify.toml`, `README.md`, `docs/AUTHENTICATION.md` |
| Regression coverage and local adapters | `tests/auth.test.mjs`, `tests/auth-browser.mjs`, `tests/backend.test.mjs`, `tests/local-backend.mjs`, `tests/preview.mjs`, `tests/sync-load.mjs`, `tests/weekly-load.mjs` |

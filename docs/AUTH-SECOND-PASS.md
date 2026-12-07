# Authentication release audit · 4 December 2026

**NO-GO for a classroom production rollout. GO for rehearsal on a separate Netlify site and Apps Script deployment using synthetic students.** Both mixed-version combinations failed fresh sign-in. Real Google lock contention and quotas, deployed permissions, the production environment and rollback with outstanding temporary passwords have not been verified. No deployment or access to production student records occurred.

## Findings fixed in the working tree

| Severity | Evidence and effect | Correction |
| --- | --- | --- |
| High | A successful HTTP response containing an empty or unrelated JSON object could become a successful progress receipt. The browser clears its local draft after an acknowledged save. | Validate revision, percentage and timestamp on receipts, and the state maps on snapshots. A malformed response now produces a retryable error. |
| High | The gateway posted its shared secret to the configured backend URL without first validating the destination. An incorrect URL could disclose it. No disclosure was observed. | Require a Google HTTPS Apps Script deployment URL ending in /exec before sending the request. A test confirms that an invalid destination receives zero requests. |
| High | Existing progress reads and saves interpreted fixed column positions without checking the required header sequence. A rearranged sheet could cause a write into an unrelated cell. | Check the base headers before interpreting the row. The regression test substitutes a teacher column and verifies the entire row remains intact on failure. Extra trailing columns remain supported. |
| Medium | A corrupted active teacher-session record with a missing expiry could survive the server-side expiry comparison while its signed cookie was still valid. A corrupted temporary credential with an all-zero expiry could be interpreted as permanent. | Validate the stored teacher tag and integer expiry and reject an invalid temporary expiry. Both cases have regression assertions. |
| Medium | Teacher responses could forward unexpected fields from the private backend. | Select the public response fields per teacher operation. A synthetic private field is filtered from a status response. |
| Low | An upstream HTTP 429 was classified as a generic backend error. | Report a busy Sheets service and log a distinct upstream-throttling reason. Preserve the retryable response for pending drafts. |

## Authentication and isolation

Across the six reachable Git revisions, the recorded password writer used salted scrypt with N=32768, r=8, p=3 and a 64-byte output. Registration and sign-in share the same derivation function. Synthetic accounts using the historical format signed in without a migration. Unknown imported formats and the actual contents of production rows were outside the evidence.

The tests cover mixed case, surrounding whitespace, full-width usernames, Boolean cells, numeric IDs with displayed leading zeros, exact Unicode password bytes, repeated successful logins, per-account throttling and another student continuing on the same IP. Direct teacher operations rejected absent and student credentials, foreign origins, and expired, logged-out or superseded teacher sessions. Testing used authorization contracts and source inspection. It does not establish resistance to every possible attack.

The teacher key travels in the teacher's HTTPS login request. The generated temporary password is deliberately returned once to that teacher. The browser check found neither credential, the teacher digest nor the server secrets in localStorage, sessionStorage or script-readable cookies. Private server configuration is outside the publish directory. Application log tests cover synthetic secrets and verifier markers. Browser developer tools, password managers, extensions and hosting-provider telemetry are separate trust boundaries.

A similar-prefix neighbor retained its credential, live session and both course drafts through a targeted reset. The reset tests also compare saved coursework, quiz selections, revision, weekly rows, leaderboard results and custom user columns. The Chrome recovery test reopened the student's exact unsynchronized draft. Temporary credentials can be entered again during their 24-hour validity before the student completes the change. Those sessions are restricted to changing the password. Completing the change invalidates the temporary credential and previous sessions.

## Results and reproduction

The backend suite contains 17 tests. The new audit cases cover data and transport faults, adjacent accounts, damaged authentication metadata, response filtering and the old/new release matrix against Git revision 67b732b. Browser checks passed for 129 CSS steps, 66 HTML exercises and 11 HTML quizzes, weekly tests, leaderboard views, separate course progress, offline drafts, conflict resolution and cross-device merge. The Netlify offline production build bundled the function.

| Concurrent students | Verified workflows | Failed workflows | Local p95, representative run |
| ---: | ---: | ---: | ---: |
| 20 | 20 | 0 | 1.373 s |
| 30 | 30 | 0 | 1.859 s |
| 50 | 50 | 0 | 2.996 s |
| 100 | 100 | 0 | 5.589 s |

Each workflow signed in on a shared synthetic IP, submitted both course drafts and a weekly attempt concurrently, then read back and checked the revision, state and attempt number. The adapter uses real Node crypto and executes the real Apps Script source with in-memory tables and 30 ms simulated transport delay per call. Its synchronous sheet operations omit real Google scheduling. A separate worker-based simulation modelled script-lock contention with 20 weekly submissions, 20 consistent results, zero failures and a 2.897 s p95. The 100-student result cannot establish live capacity. Fault tests separately injected a timeout, dropped transport, HTTP 429, malformed success receipts and backend unavailability.

Run from the repository root with Node. Browser tests use playwright-core and Chrome. Set NODE_PATH and CHROME_PATH to the local installations. The HTML UI screenshot test writes review images and goal PNGs, so run it in a disposable checkout.

```powershell
$specs = Get-ChildItem tests/*.test.mjs | ForEach-Object FullName
node --test $specs
node tests/classroom-auth-audit.mjs
node tests/weekly-load.mjs
node tests/auth-browser.mjs
node tests/browser.mjs
node tests/html-browser.mjs
node tests/html-merge-browser.mjs
node tests/sync-browser.mjs
node tests/weekly-browser.mjs
node tests/leaderboard-browser.mjs
netlify build --offline --context production
```

## Remaining failure conditions

- Correct credentials can still encounter a failed account or IP budget, an interrupted reservation lasting until the next ten-minute window, an expired temporary password, a concurrently replaced credential, or a missing, ambiguous or damaged user/progress record. Unicode normalization can make two independently entered names ambiguous. Digits previously discarded by Sheets cannot be inferred reliably.
- Progress restoration also needs readable JSON and chunks, a valid revision, timestamp and expected headers. Valid historical accounts require no edits. Corrupted or orphaned records may require owner reconciliation. Registration writes across two tabs. An interruption between writes can leave an orphan that the system refuses to overwrite.
- Wrong production origin, unavailable storage, blocked cookies, disabled JavaScript, network or timeout failures, mismatched gateway versions or secrets, incorrect deployment access, Sheets quotas and script locks can interrupt a correct sign-in or restoration. A valid password cannot repair these conditions. Repeated failures on the same school IP can affect multiple students.
- Human spreadsheet edits and sorts are outside Apps Script locking. Pause them during the release. Apps Script writes, real quota enforcement, browser profiles in the school and production environment settings were not observed. Local testing cannot certify every live account.

## Deployment and rollback

1. Record the current Netlify published deploy ID, Apps Script deployment ID and version. Confirm the existing restricted backup and keep its sheet ID unchanged. Build from the complete reviewed working tree, including newly added server and frontend files. Rehearse the following sequence and reversal against a separate sheet with synthetic historical accounts.
2. Check Netlify Functions runtime settings privately. SITE_ORIGIN must identify the student's production HTTPS origin. GAS_URL must identify the intended existing Google /exec deployment. GAS_SECRET must match the Apps Script property. SESSION_SECRET must be independent and kept stable. Both server secrets must meet the 40-character minimum. TEACHER_KEY_SHA256 must be the 64-character lowercase hex digest of the separate teacher access key. In Apps Script verify SHEET_ID, GAS_SECRET and the existing SITE_ORIGIN used by curriculum maintenance. Actual production settings were not read.
3. Between classes, suspend new classroom activity and hold teacher resets. Save the reviewed Code.gs in the existing bound project. Under **Deploy → Manage deployments**, edit the existing web app, select **New version**, and deploy with the same owner, access and URL. Immediately publish the matching Netlify frontend and function. Mixed-version sign-ins can fail during the gap. This release requires no sheet initialization or account migration. [Apps Script deployments](https://developers.google.com/apps-script/concepts/deployments)
4. Before allowing student activity, verify a designated synthetic account, a private-window session, a password reset and change, an offline draft, a weekly attempt and leaderboard retrieval. Verify the private-window session loses access after reset. Confirm no new auth columns or tabs appeared. Rehearse actual shared-IP load at the intended class size on staging and inspect errors, quotas and lock waits before opening production.
5. **Rollback before classroom use:** hold traffic, republish the recorded prior successful deploy in Netlify, then edit the same Apps Script deployment to point at its recorded prior version. Restore the matching runtime configuration if it changed. Verify sign-in and progress using the designated test account before reopening. [Netlify deploy management](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/)
6. **Rollback after real use:** preserve live Sheets and local drafts. The previous release does not support the new temporary credential envelope, and older curriculum code may reject newer course data. If temporary passwords are outstanding or newer coursework has been saved, keep the compatible backend available and use a tested forward fix or a rollback build that understands both formats. Avoid restoring an older sheet over newer student work. This is a release blocker until the school has rehearsed its chosen recovery path.

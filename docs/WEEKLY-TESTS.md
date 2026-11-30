# Haftalik testlar

The first assessment contains the supplied 30 questions. The gateway keeps the answer key and scores submitted answer IDs. The browser receives shuffled options, stores an unfinished attempt under the signed-in account and retries a submission using the same attempt ID. Answers are locked after submission begins so a retry always describes the same attempt.

The Apps Script creates `WeeklyTests` on the first submission. Every confirmed attempt has its own row with the username, test, score, counts, percentage, timestamp, attempt number, unique attempt ID, answer fingerprint and per-topic scores. The sheet allocates the attempt number and checks idempotency while holding its script lock. The existing course progress remains in `Progress` and does not include weekly tests.

## Local verification

- All 30 questions and four options per question were checked in Chrome. Question navigation, changes, refresh recovery, interrupted submission, retry, retake and the result screen were exercised.
- The gateway tests checked the answer key, randomized option order with stable IDs, correct and incorrect scoring, unanswered questions, rejected score manipulation, duplicate submissions, retakes and preservation of existing progress.
- The 20-student simulation used separate workers and an in-memory Apps Script/Sheets fixture with simulated service latency. Median response was 1,064 ms, the 95th percentile was 1,861 ms, and the slowest was 1,936 ms. All 20 requests succeeded and all 20 rows were consistent. Live Google Sheets and Netlify latency and quotas were not measured.
- The account, existing curriculum, offline synchronization and migration tests passed. The Netlify production-context build completed locally.

Screenshots show the [homepage](../review/weekly/home.png), [results](../review/weekly/result.png), and illustrated questions [14](../review/weekly/question-14.png), [18](../review/weekly/question-18.png), [21](../review/weekly/question-21.png), [23](../review/weekly/question-23.png), [24](../review/weekly/question-24.png), [27](../review/weekly/question-27.png) and [28](../review/weekly/question-28.png). Mobile and theme captures are in `review/weekly`.

## Deploying the update

1. Back up the existing spreadsheet and have students synchronize open work.
2. In the existing spreadsheet, open **Extensions → Apps Script**. Replace the contents of `Code.gs` with the updated `apps-script/Code.gs` and save.
3. Choose **Deploy → Manage deployments**, edit the existing web app, select **New version** and deploy. Keep its existing URL, execution account and access settings. Keep the current Script Properties and Netlify environment variables.
4. Publish the updated repository to the existing Netlify site so that `public` and the `api` function are deployed together. The existing `netlify.toml` supplies the publish and function directories. The server-side question bank must be bundled with the function.
5. Refresh a test account, submit a practice attempt and check the resulting `WeeklyTests` row. The tab and its header are created automatically on the first submission. No initialization or migration of the existing sheets is required.

The Apps Script **must be redeployed** for this feature. Nothing was deployed during development.

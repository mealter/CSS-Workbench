# Haftalik reyting

The leaderboard reads the existing `WeeklyTests` sheet for authenticated students. It displays one result per username. The default uses the first attempt. Students can also select the best or latest attempt. Equal scores share a competition rank, such as 1, 1, 3. The complete table keeps all participants, including students whose first score was zero.

The page requests data when opened, when the test or mode changes, or when the student presses **Yangilash**. Search uses the already loaded results. The page retains the last successful refresh time and the existing table if a refresh of the same selection fails. No background polling or persistent leaderboard cache is used, so a new submission appears on the next refresh.

The service reads the first 11 columns of the weekly results sheet in one operation and returns only usernames and result fields. Attempt records are never copied into another sheet. The current implementation reads all attempt rows and renders all participants at once. Very large sheets may eventually require pagination or a more scalable storage design. Live Google service latency and quotas have not been measured.

## Local verification

- Automated backend checks covered ties, first/best/latest selection, repeat attempts, unique participant counts, averages, highest scores, empty results, unauthorized requests, invalid modes and test IDs, and restricted response fields.
- Chrome checks covered navigation, search, refresh after a new result, ranking modes, current-student highlighting, empty and error states, and mobile and desktop layouts in light and dark themes.
- A simulated 20-student concurrent submission run used independent workers and an in-memory Sheets fixture. All 20 submissions succeeded with consistent rows. Median response was 1,016 ms, the 95th percentile was 1,828 ms, and the maximum was 1,906 ms. Leaderboard retrieval returned all 20 after submission. These timings are local simulation results.
- Existing weekly assessment, account, progress and migration checks and the Netlify production build were run locally.

Screenshots are available for [desktop](../review/leaderboard/desktop.png), [mobile light](../review/leaderboard/light-360.png) and [mobile dark](../review/leaderboard/dark-360.png).

## Deployment

1. Back up the existing spreadsheet and have students finish synchronizing.
2. In the spreadsheet, open **Extensions → Apps Script**. Replace `Code.gs` with the current `apps-script/Code.gs` and save.
3. Choose **Deploy → Manage deployments**, edit the current web app, select **New version**, and deploy. Keep the existing URL, account, access settings and script properties.
4. Publish this repository to the existing Netlify site so the frontend and function are released together. Keep the existing environment variables and `netlify.toml` configuration.
5. Sign in with a test account, open **Haftalik reyting**, select each ranking mode and use **Yangilash**. Confirm it matches the existing `WeeklyTests` rows.

Apps Script **requires another update and redeployment** for the new leaderboard operation. The `WeeklyTests`, `Users` and `Progress` sheets need no migration for this change. Development used simulated data and did not deploy the changes.

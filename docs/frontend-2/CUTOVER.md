# Web Workbench 2.0 replaces the classic interface (11 Dec 2026)

Owner decision: students and teachers get **one** interface. Web Workbench 2.0 is served at the URLs everyone already uses.

| URL | Serves |
|---|---|
| `/` | student interface (built from `web2/integrated/index.html`) |
| `/admin.html` | teacher dashboard (`web2/integrated/admin.html`, including Sozlamalar › Ko‘rinish wallpapers) |
| `/leaderboard.html` | class leaderboard (the classic page with the Serenity skin) |
| `/v2`, `/v2/`, `/v2/index.html`, `/v2/admin.html`, `/v2/leaderboard.html` | **301** to the page above; the query string and the `#route` are kept |

- **"Klassik interfeys" removed:** from the student account menu, student Sozlamalar, the teacher sidebar and the teacher user menu.
- **Bundles:** they stay under `/v2/assets/`, with content-hashed names and immutable caching.

## What carries over unchanged

The new pages run the same engine files as the classic pages: `account.js`, `activity.js`, `weekly.js`, `admin.js`, `lesson-engine.js`, the curriculum and checks. Because of that:

- **Accounts, passwords, sessions:** same API, same `HttpOnly` cookie with `Path=/`. A student or teacher signed in on the classic page is still signed in after the switch, as `tests/v2-cutover.mjs` verifies.
- **Coursework, quizzes, weekly attempts, activity records:** the same server data and the same API calls. No database change.
- **Local drafts and recovery copies:** the same localStorage keys, written by the same `account.js`. A draft left unsent on the classic page is sent from the new page; `tests/v2-cutover.mjs` covers this.
- **Teacher and interface preferences:** `wb.teacher.appearance` and `wb.v2.prefs` were already used by the new pages.
- **Service workers:** none, so nothing has to be unregistered.
- **Open classic tabs:** `app-update.js` sees the new `version.json` and asks the user to reload, which loads the new page.
- **Security headers:** `/admin.html` and `/leaderboard.html` keep their stricter `default-src 'self'` policy. The new pages need nothing from other origins: fonts, wallpapers and bundles are all on the site. The cutover test emulates the production headers and checks that no policy violation occurs.

## Build and source layout

- **Build:** `web2/scripts/build-v2.mjs` writes the three pages to `public/` and the bundles to `public/v2/assets/`. `--verify` compares both locations with a fresh build.
- **Retired classic pages:** kept in `legacy/classic/` (`index.html`, `admin.html`, `leaderboard.html`, `account.css`), outside the published folder, so production cannot serve them. They are used for two things:
  - the leaderboard page is generated from `legacy/classic/leaderboard.html`;
  - the engine test suites still drive them. `tests/preview.mjs` serves them at `/`. `tests/v2-stack.mjs` serves them only under the test-only path `/classic/`, which the comparison suites use to prove that the new pages behave like the classic ones.
- **Header emulation:** `tests/v2-stack.mjs` applies `netlify.toml`'s redirects and headers, so every new-interface test runs under the production Content-Security-Policy.

## Rollback

The previous production deploy, with the classic interface as default, is kept in Netlify's deploy history and is not publicly reachable. Republishing it is the emergency rollback:

```powershell
powershell -ExecutionPolicy Bypass -File ops\12-cutover.ps1 -Site production -Stage publish -DeployId 6b1b9f25f9d9f87eea8e17fa
```

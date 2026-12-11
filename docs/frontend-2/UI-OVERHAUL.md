# Web Workbench 2.0: final UI overhaul (11 December 2026)

Branch `frontend-modernization`, local only. Nothing deployed. The classic interface (`/`, `/admin.html`,
`/leaderboard.html`) is unchanged except for its version stamp.

## Redesigned

**Teacher sign-in** (`/v2/admin.html`, signed out)
- Centered glass card on the Serenity wallpaper (softly dimmed), the same identity as the student sign-in.
- Teacher icon and title, input icons, password visibility toggle.
- Inline validation ("Foydalanuvchi nomini kiriting.", "Parolni kiriting.").
- Busy state ("Tekshirilmoqda…" with a spinner) that lasts exactly as long as admin.js's request.
- Server errors (wrong password, refused access, connection) shown inside the card.
- Responsive down to 390 px.

**Teacher dashboard**, a new shell (`web2/integrated/admin.html`, `admin/shell.ts`, `admin/admin.css`), following the prototype layout (`screenshots/13-teacher.jpg`):
- Persistent sidebar (a top strip under 900 px), top bar with page heading, teacher avatar and dropdown (Mening profilim, Parolni o‘zgartirish, Sozlamalar, Klassik interfeys, Chiqish).
- Sections:
  - **Umumiy:** class KPIs plus a live mirror of today's class activity, and quick actions.
  - **O‘quvchilar:** roster table with search, sort and pagination; HTML and CSS progress; an activity column with its freshness.
  - **Student page:** detail with the password reset beside it.
  - **Sinf faolligi:** every metric, filter and the tracking switch, with the measurement explanation in an info panel.
  - **Haftalik testlar:** where the per-student attempts are.
  - **Hisobotlar:** class interval report.
  - **Reyting:** link to the teacher leaderboard.
  - **Sozlamalar:** interface preferences and the sign-in log.
  - **Profil:** avatar, name, role, cabinet password, logout.
- The engines are still `public/admin.js` and `public/admin-activity.js`, **unchanged**, loaded in the classic order. Every element id of the classic page exists once in the shell (enforced by `tests/v2-build.test.mjs`).
- The shell never calls the API and never writes into engine elements. Its one addition is a marked `[data-shell]` activity cell in each roster row, read from the engine's own activity cards (same request).
- Switching sections makes no requests. Polling keeps the classic rule: it runs while the overview is shown.
- The teacher's name is the one typed at sign-in, kept in sessionStorage (no API returns it). It falls back to "O‘qituvchi".

**Student top bar and account menu**
- Navigation is only Ish stoli, Kurslar, Statistika and Reyting.
- On the right: a compact sync chip (icon plus one word) and the avatar.
- The chip and the avatar open one menu holding:
  - the full sync status, last sync time, the pending flag and the progress line;
  - Mening profilim, Hozir sinxronlash, Sozlamalar, Parolni o‘zgartirish, Faollik qaydi haqida, Klassik interfeys, Chiqish.
- Unsaved, offline, conflict and error states stay visible in the chip without opening the menu (only "Saqlandi" hides its word on phones). The conflict and recovery notices are unchanged.
- All of these elements keep their account.js ids.

**Student profile** (`#profil`)
- Avatar, username, overall/HTML/CSS progress, own exercises (plus teacher-marked count), quizzes, topics, active time, coding time, streak (current and best).
- 14-day activity chart and annual heatmap; leaderboard privacy switch; password change.
- Data comes from the existing `leaderboardProfile` / `leaderboardVisibility` operations only (one request per visit, cached 60 s).

**Settings** (`#sozlamalar`, student and teacher)
- Solid panels and reduced motion. Stored on the device; same keys and theme variables on both interfaces.

## Corrected

- **Home:**
  - leaderboard panel removed (Reyting is in the bar);
  - the nested weekly cards replaced by one compact reminder row (the weekly.js island is unchanged, so its "Haftalik reyting" link stays);
  - the continue panel gains the current topic's progress;
  - course tiles have 12–16 px of padding inside their hover background;
  - panels are equal height.
- **Secondary text:** contrast raised (`--c-ink-muted` #a9a596 → #bdb9a8) on both interfaces.
- **Spacing tokens:** `--sp-1` to `--sp-6` (4, 8, 12, 16, 24 and 32 px), used by every new component.
- **Hover states:** no layout-shifting hovers in the new UI (the classic activity cards' lift is removed in the shell).
- **Student top bar:** fades into the page, so scrolled content no longer shows between its modules.

## Preserved

- Serenity default, wallpaper, Kanagawa colours, Inter, type scale.
- Every engine and server contract: account.js, activity.js, weekly.js, lesson-engine.js, admin.js, admin-activity.js.
- Authentication, sync and conflict recovery, coursework and quiz IDs, progress, and activity measurement.
- No new dependencies, requests, schema or migrations.

## Tests (11 December 2026, local PostgreSQL 55432, synthetic accounts only)

- **Unit:** `node --test tests/*.test.mjs`, 52/52. Includes the new check that `/v2/admin.html` loads the classic engine files in order and keeps every classic id exactly once.
- **Student, /v2/:** v2-integration, v2-phase1 to v2-phase4, v2-perf. All pass.
- **Teacher, /v2/:**
  - Runs with `WB_ADMIN_PATH=/v2/admin.html`: v2-phase5 (now including the shell check: validation, busy state, errors in the card, no requests on section switches, activity column, return from a student page), teacher-during-class, activity-browser, and the PostgreSQL waves (50 students, 0 failed) and dashboard rehearsals. All pass.
- **Classic regression:** activity-browser, teacher-during-class, app-update-browser, weekly-browser, browser. All pass.
- **Suite edits:**
  - The teacher suites gained one line that opens the needed dashboard section. It is a no-op on the classic page.
  - v2-phase1 and v2-integration open the account menu before using its "Klassik interfeys" and "Chiqish".
  - v2-phase5 compares engine text without the shell's decorations.
- **Known, not changed:** admin.js ignores a hash change made while its sign-in request is still running (`run()` is busy). This is classic behaviour.

## Screenshots

In `screenshots/overhaul/`:
- **Resolutions:** 1366×768 by default; 1920×1080 (`-1920`); 125 % Windows text scaling on 1366×768 (`-125pct`); 390 px phone (`-mobile`).
- **Covered:** student sign-in, home, account menu, profile, settings, courses, statistics, workspace. Teacher sign-in (with validation), overview, students, student page, activity, reports, settings, profile and menu.

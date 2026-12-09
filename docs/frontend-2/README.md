# Web Workbench 2.0 — frontend prototype (final design direction)

An isolated, interactive React prototype of the new interface. It runs entirely in the browser with fictional data. It does not call production services, read student data, change the database or deploy anything. The live platform (`public/`, `netlify/`, `server/`) is untouched.

- Branch: `frontend-modernization` (local only, not pushed, so it cannot trigger a Netlify build).
- Code: [`web2/`](../../web2) · Screenshots: [`screenshots/`](screenshots)
- Integration: [INTEGRATION-PLAN.md](INTEGRATION-PLAN.md) · Phase 0 results (the real `/v2/` interface on the existing engines): [PHASE-0.md](PHASE-0.md) · **Phases 1–5 results, comparison, performance and staging: [INTEGRATION-RESULTS.md](INTEGRATION-RESULTS.md)** · Adding artwork: [ARTWORK-BRIEF.md](ARTWORK-BRIEF.md)

## Final direction

- **Identity.** The original Japanese Serenity look stays: Kanagawa palette, translucent Hyprland-style windows, the floating Waybar bar, the Hyprlock sign-in and the current landscape. It is the default appearance.
- **Homepage.** One calm layout with only:
  - a greeting, with today's active time, coding time and streak in a single line;
  - the continue-learning window;
  - the HTML and CSS course cards;
  - the weekly-test reminder, shown only while a test is open.

  Charts, ranking, the fetch panel, achievements and appearance previews live on Statistika, Reyting and Rice Studio. The three experimental layouts from iteration 2 are gone.
- **Readability.** The iteration-2 typography stays: Inter, 16 px body text, 18 px instructions, 16 px editor, 44 px buttons, and nothing smaller than 13 px. The teacher dashboard keeps its larger rows and contextual student profile.
- **Skins.** The appearance architecture and the painted-artwork slot (`web2/src/assets/art/`) are ready for your image folder. Achievement unlocks remain a client-side mock, with no backend.

## Run it

Prerequisites: Node.js 20.

```powershell
cd web2
npm install
npm run dev
```

Open <http://localhost:5174/>. For the production-like build, run `npm run build` and then `npx vite preview --port 4174` (<http://localhost:4174/>).

| Address | Screen |
|---|---|
| `#/login` | Sign-in. Any login opens the student homepage; the login `ustoz` opens the teacher dashboard. |
| `#/desktop` | Student homepage |
| `#/workspace/text-shadow/glow` | Coding workspace (sample exercise with live checks) |
| `#/explorer/css` | Course explorer |
| `#/quiz/borders/quiz-basics` · `#/quiz/weekly` | Topic quiz · weekly test |
| `#/stats` | Statistika |
| `#/leaderboard` | Class leaderboard |
| `#/studio` · `#/studio/achievements` | Rice Studio · achievements |
| `#/teacher` | Teacher dashboard |

Things to try:
- **Workspace:** type `.neon { text-shadow: 0 0 8px #facc15; }` into the editor. The check turns green, and the status line goes Saqlanmagan → Saqlanmoqda → Saqlandi. `Ctrl+Enter` runs the checks. The splitters, maximize, Diqqat rejimi (focus mode) and Qaytarish (reset) all work.
- **Sync badge** (top bar): *Prototip: holatni ko‘rish* shows all six sync states.
- **Rice Studio:** preview a locked theme with *Butun ekranda sinash*. It can be previewed but not equipped.
- **Quiz:** `1`–`4` answer, `Enter` checks, `←`/`→` move between questions.
- **Teacher dashboard:** sort and search the roster, then pick a student. *Parolni tiklash* and *Ota-onaga hisobot* show a busy state on the pressed button only.
- **Sozlamalar** (avatar menu → settings): text size up to 125 %, reduced motion, solid panels.

## Screenshots

All are at browser zoom 100 %.

| | |
|---|---|
| ![](screenshots/01-home.jpg) Homepage, 1920×1080 | ![](screenshots/02-home-laptop.jpg) Homepage, 1366×768 |
| ![](screenshots/04-workspace.jpg) Coding workspace | ![](screenshots/05-workspace-laptop.jpg) Workspace, 1366×768 |
| ![](screenshots/06-explorer.jpg) Course explorer | ![](screenshots/07-quiz.jpg) Topic quiz |
| ![](screenshots/08-weekly-test.jpg) Weekly test | ![](screenshots/09-leaderboard.jpg) Leaderboard |
| ![](screenshots/10-stats.jpg) Statistika | ![](screenshots/11-studio.jpg) Rice Studio |
| ![](screenshots/13-teacher.jpg) Teacher dashboard | ![](screenshots/14-teacher-laptop.jpg) Teacher, 1366×768 |
| ![](screenshots/15-login.jpg) Sign-in | ![](screenshots/17-home-text-125-laptop.jpg) Homepage at 125 % text, 1366×768 |

Also in `screenshots/`: the homepage on a phone (03), achievements (12), and the homepage with solid panels (16). Regenerate them with `npm run shots`; it needs `playwright-core` on `NODE_PATH` and `CHROME_PATH` pointing at Chrome.

## Design system: “Japanese Serenity”

**Idea.** Each screen is a tiling-window desktop, the way Hyprland lays one out. Windows float over a landscape with even gaps between them. A Waybar-style status bar carries workspaces, a clock, sync state and the profile, and the active window gets a thin gradient border. The decoration is deliberately quiet: ink, mist and a little gold.

**Colour tokens.** The palette starts from the brief's Kanagawa colours, refined for contrast:
- Danger is lifted to `#EC7A86` so it reaches 4.5:1 on raised surfaces.
- Text uses three levels: ink, muted and faint.

`npm run contrast` checks every theme against WCAG: at least 7:1 for body text, 4.5:1 for secondary text and status colours, and 3:1 for tertiary text. The editor schemes get the same check. All themes currently pass.

**Typography.**
- **Inter** (variable) for all interface text.
- **JetBrains Mono** only for code, terminal-style window titles, the status line and the fetch panel.

Sizes are semantic tokens in `styles.css` (`text-meta` … `text-h1`). They are set in rem, so the student's text-size setting (94 %, 100 %, 112.5 % or 125 %) scales everything:

| Token | Size | Used for |
|---|---|---|
| `meta` | 13 px | secondary metadata |
| `small` | 14 px | labels, table headers |
| `ui` | 15 px | navigation, buttons |
| `body` | 16 px | body text, student names, table text |
| `lead` | 18 px | exercise instructions |
| `h3` | 22 px | section headings |
| `h2` | 30 px | page headings |
| greeting | 36–48 px | homepage greeting (fluid) |

The editor uses 16 px.
- **Shippori Mincho** for the display greeting and the sparing decorative kanji: workspace numerals 一…七, one per window title, achievement seals.

The Japanese font is cut to the 53 characters actually used. That is 42 KB instead of ~120 unicode-range files that could add up to over 1 MB. Run `npm run kanji` after adding a decorative character.

**Windows.**
- `.win` gives the translucent panel, blur, thin border and the Hyprland active border. The active border appears on hover, on focus, or when the window is marked active.
- Windows open with a short scale-and-fade, staggered by position.
- Reading and coding windows (`data-calm`) are almost opaque and drop the blur.

**Wallpapers.** The current landscape is a generated SVG scene. It stays the default for now, and your artwork will plug into the image slot for new skins. One drawing routine produces:
- seeded mountain ridgelines with mist bands between them;
- a shaded Fuji with a snow cap;
- moon reflections on the lake, tapered ukiyo-e clouds, a pagoda, a torii with its reflection, pine silhouettes and lanterns;
- variants with a city skyline, a synthwave grid, an aurora, a planet, bamboo or petals.

The nine wallpapers add 0 bytes of image assets. The same routine draws the small theme thumbnails in Rice Studio.

**Calm levels.** Each screen decides how much of the wallpaper shows through:
- desktop, Studio and sign-in: 0;
- explorer: 0.35;
- quiz: 0.55;
- workspace: 0.86;
- teacher: 0.9.

Students can dim it further in settings.

**Motion.**
- Springs move the workspace pill, tab indicators and the podium.
- Progress rings and bars fill once.
- Petals and fireflies use only `transform`, about 14 elements, and disappear when reduced motion is on.
- The system's reduced-motion setting is respected, and Sozlamalar (settings) can force it either way.

**Accessibility.**
- Every screen has a focus ring.
- Answer cards are radio buttons, and tabs use `role="tab"`.
- Splitters are keyboard-operable separators.
- Sync status and check results are announced through live regions.
- There are four text sizes, a high-contrast mode, a transparency switch for solid panels, and forced-colours support.
- None of these are locked behind achievements.

## Theme architecture (Rice Studio ready)

A theme is a plain object, `ThemeDefinition` in [`web2/src/theme/types.ts`](../../web2/src/theme/types.ts), with these parts:
- **colours:** 17 semantic tokens;
- **fonts:** UI, mono and display;
- **wallpaper:** default wallpaper id;
- **editor:** default editor scheme id;
- **window:** radius, border, gap and title-bar style;
- **panel:** opacity, blur and saturation;
- **shadows;**
- **decor:** kanji on/off, particles, grain;
- **motion:** easing curve and scale;
- **unlock rule:** `default` or the id of an achievement.

[`apply.ts`](../../web2/src/theme/apply.ts) turns a theme plus the student's effect settings into CSS custom properties. Components only use Tailwind classes that map to those variables (`bg-surface`, `text-muted`, `border-line`, …). No component contains a theme colour. So:
- **A new theme** is one object in [`themes.ts`](../../web2/src/theme/themes.ts), plus a wallpaper spec if it needs new scenery. Eight themes already exist this way: Serenity, Sakura, Tungi Tokio, Tush manzarasi (Dreamscape), Ronin, Samoviy (Celestial), Overclock and Mocha (Catppuccin-inspired).
- **Parts combine independently.** Theme, wallpaper, editor scheme and avatar frame are separate choices. The Studio's live preview applies the draft as variables scoped to its own frame, so the rest of the app does not change until the student equips it.
- **The teacher dashboard** always uses a restrained Serenity: `TEACHER_OVERRIDES` sets near-opaque panels, a smaller radius, and no kanji or particles. Student cosmetics never reach it.
- **The readable editor schemes** (Kanagawa and the light Washi paper scheme) are always unlocked.

Achievements are a mock catalogue in [`progression.ts`](../../web2/src/data/progression.ts). Each one has progress, a goal, a tier and a reward, and the reward points at a theme, wallpaper, editor scheme, frame, bar style, title or badge. Progress is computed from the prototype's numbers. There is no tracking, storage or server logic.

## Responsiveness and performance

Measured on this machine with Chrome against the production build (`vite preview`). The ×4 column uses CDP CPU throttling to stand in for a weak school PC.

| Interaction | ×1 CPU | ×4 CPU |
|---|---|---|
| Homepage → workspace, editor ready (first version) | 549 ms | 878 ms |
| … after the fixes below | **78 ms** | **391 ms** |
| Leaderboard category switch, click → second frame (first version) | ~20 ms | up to 293 ms |
| … after the fixes below | **8–16 ms** | **25–73 ms** |
| Slowest keystroke in the editor, input → next paint (Event Timing API) | 24–32 ms | — |
| Long tasks during the full smoke run | max 80–98 ms, none over 200 ms | — |

Fixes made after measuring:
- **Lazy screens.** A `lazy()` screen always suspends on its first render, and React then holds the fallback for about 300 ms, even if the chunk is already cached. Now every chunk is prefetched while the browser is idle, starting with the editor. Once it arrives, the real component replaces the lazy one, so later navigation never suspends.
- **Screen changes.** The old screen leaves instantly with no exit animation, and the new one mounts in the same frame and fades in.
- **Leaderboard rows** are keyed by student and no longer run layout animations, so changing category updates them in place.
- **Workspace windows** drop `backdrop-filter`, and the wallpaper grain follows the theme's `decor.grain` flag.

Feedback is designed to be immediate:
- buttons react on press;
- network-style actions show a spinner only on the pressed button (password reset, marking complete, report export);
- sync is shown as Saqlanmagan → Saqlanmoqda → Saqlandi, without blocking typing;
- the live preview updates the `<style>` element in place instead of reloading the frame.

Bundle sizes (gzip):

| Part | Size | When it loads |
|---|---|---|
| App shell | 152 KB JS + 43 KB CSS | Always. It includes React, Motion and the curriculum outline. |
| Each secondary screen | 2–6 KB | Lazily, when the screen is needed or while idle. |
| Workspace (CodeMirror with HTML/CSS) | 204 KB | Prefetched while idle. |
| Fonts | Inter variable 47 KB (Latin), JetBrains Mono 40 KB, kanji 42 KB split by glyph | Only the files the page uses. |

`npm run build` then `node scripts/smoke.mjs` runs 17 interaction checks. They cover sign-in, solving an exercise live, sync states, focus mode, quiz keyboard flow, leaderboard pagination, Studio's lock and preview rules, and the teacher busy state. The current result is 17/17 PASS with no console errors.

## Integration

See [INTEGRATION-PLAN.md](INTEGRATION-PLAN.md). In short:
- the same backend and the same tested engines, loaded unchanged;
- the new client served from `/v2/` next to the current pages;
- screens migrated phase by phase, each with the full existing test suite, staging and your approval.

## Limitations of this prototype

- **Data.** All data is fictional and deterministic. Nothing is saved except appearance settings in `localStorage`. Sign-in accepts anything.
- **Exercises.**
  - Only 16 sample exercises open with their real text.
  - The CSS samples are checked live by comparing computed styles. That is not the platform's validator.
  - The HTML samples show their check labels as "integratsiyada" (to be checked after integration).
  - The other 199 practice steps open with a placeholder, although the course tree, explorer and progress show all 260 real steps.
- **Sync.** All sync states are simulated. Conflict recovery is only represented by its status and wording.
- **Art.** The default landscape is the original generated scene. Painted skins wait for your image folder. The image slot is built and tested.
- **Rewards.** Avatar frames, badges and titles are visual placeholders. Achievement progress is mock data.
- **Teacher dashboard.**
  - The page actions (*48-hafta natijalari*, *Sinf hisoboti*) only show a notice.
  - Only the O‘quvchilar (students) section is built.
  - Faollik (activity), Haftalik testlar (weekly tests) and Hisobotlar (reports) in the side menu are placeholders.
  - Reyting (leaderboard) opens the student leaderboard.
  - The temporary password and the report contain sample values only.
- **Leaderboard.** It follows the live categories, periods, competition ranking, zero-exclusion and hidden-student rules, but its period values are generated.
- **Testing coverage.**
  - Tested in Chrome only, at 1920×1080, 1366×768 and 390×844.
  - No screen-reader audit yet.
  - The contrast checks cover theme tokens on solid surfaces. Busy wallpapers behind translucent panels lower effective contrast, which is why the solid-panel switch exists.
- **Language.** The Uzbek interface text should be proofread by a native speaker before integration.
- **Build tools.** The prototype adds front-end dependencies under `web2/` only: React, Vite, Tailwind, Motion, Lucide, Zustand, CodeMirror, Fontsource, plus `subset-font` as a build tool. All are free and open source, and the live site's `package.json` is unchanged.

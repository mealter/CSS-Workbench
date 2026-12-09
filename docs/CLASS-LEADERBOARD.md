# Shared class leaderboard (`/leaderboard.html`)

Signed-in students and the signed-in teacher can open the class leaderboard. Students reach it from **🏆 Reyting** in the top bar and from the *Reyting* card on the home page. The teacher reaches it from **🏆 Reyting** in the dashboard header, which opens `?view=teacher`. The weekly-test ranking is unchanged at `/#leaderboard` and is linked from the leaderboard page.

## Rankings
| Tab | Value | Period filter |
| --- | --- | --- |
| Umumiy natija | Completion of the whole course (HTML + CSS steps), using the curriculum's own summary rules, teacher awards included | none (lifetime) |
| HTML / CSS | Course completion, same rules | none (lifetime) |
| Faollik | Recorded active study time | Bugun, Bu hafta, Bu oy, Bu yil, Jami |
| Kod yozish | Recorded coding time | same |
| Mashqlar | Genuine exercises: the student's own completions, never teacher awards. For a period: first completions recorded by analytics in that period. For *Jami*: all genuine completions in the student's saved work. | same |
| Izchillik | Current streak: consecutive days with at least 1 minute of active study, ending today or yesterday | none |

**Ranking rules:**
- Periods are Asia/Tashkent calendar periods; weeks start on Monday.
- Equal values share a rank (1, 1, 3). A value of zero is listed without a rank.
- Teacher-awarded steps count towards completion, as everywhere else, and are shown separately as "+N o‘qituvchi".
- Activity before analytics started is never invented. The page says from which date activity has been recorded.

## Pagination (client-side)
- **Page size:** the leaderboard shows the podium (top three) on every page, then 10 rows per page. Students can choose 10, 20 or 50, and the choice is remembered in this browser.
- **Controls:** previous, next and page numbers (with … for long ranges), plus "Jami N o‘quvchi · A–B ko‘rsatilmoqda".
- **Ranks:** each row keeps its global rank, and tied ranks continue across page boundaries. Students without a result yet come after the ranked rows.
- **Search** covers every student and shows the matching students' global ranks.
- **Resets:** changing the category, period or search returns to page 1.
- **Own position:** "Sizning o‘rningiz" stays visible while the student's row is on another page; clicking it opens that page and highlights the row.
- **No server calls:** changing pages or page size never calls the server; it uses the period already loaded.
- **Teacher dashboard:** the student cards are paginated the same way (default 20; 10, 20 or 50). Search and sort return to page 1, and the page size is kept after opening a student.
- **Tests:** `tests/leaderboard-pagination.mjs` runs at 23, 52 and 100 synthetic students.

## Privacy (enforced on the server)
- **Peer fields:** a student response contains only display name, HTML/CSS/overall completion, active time, coding time, genuine exercises and quizzes, the teacher-award count and the current streak. It contains no identifiers, idle or away time, sessions, live state, lessons or raw rows; `tests/class-leaderboard.mjs` asserts this.
- **Opting out:** in *Mening profilim*, "Umumiy reytingda ko‘rinmaslik" (`students.metadata.leaderboardHidden`) removes the student from every student's view. The student still sees their own numbers and profile. The teacher view lists everyone and marks hidden students *yashirin*.
- **Profile:** `leaderboardProfile` takes no parameters and always returns the caller's own data: tiles, streaks, a yearly heatmap and a 14-day chart. There is no way to ask for another student's profile.
- **Teacher view:** `teacherLeaderboard` needs the teacher session; a student session gets 401. Teacher rows link to that student's *Faollik* tab in the dashboard. Live monitoring, idle and away time, session history and parent reports stay in the dashboard only.

## Cost and load
- **Requests:** opening the page makes one request for the chosen period, which covers all seven tabs. Each further period is fetched once per page visit. Refresh is manual, at most once a minute. There is no polling.
- **Server:** results are cached for 60 s per warm function, separately for students and the teacher. The server's work is one indexed read of `students`, `progress` and `activity_days`, with a 5 s statement timeout. Nothing locks coursework rows.
- **Isolation:** the page loads no activity tracker, so browsing it adds no study time. Leaderboard calls are not analytics reports and do not count towards the 20,000 analytics cap; the test asserts that the counter stays unchanged.
- **Estimate:** about 3–6 calls per visit. A class of 23 opening it daily uses about 3,000 Netlify function calls a month, roughly 2% of the 125k free plan.

## API
| Action | Who | Body |
| --- | --- | --- |
| `leaderboard` | student session | `{action, period}` |
| `leaderboardProfile` | student session | `{action}` |
| `leaderboardVisibility` | student session | `{action, hidden:boolean}` |
| `teacherLeaderboard` | teacher session | `{action, period}` |

`period` is one of `today`, `week`, `month`, `year` or `all`. Any other body is rejected with 400. These actions need no schema change: they read existing tables plus one metadata key.

## Tests and screenshots
- `tests/class-leaderboard.mjs` runs 52 synthetic students on a disposable local PostgreSQL. It covers:
  - signed-out access and unauthorised actions;
  - exact completion and teacher awards, and exact activity for all five periods;
  - lifetime completion staying unchanged across periods, and tied ranks;
  - search, the refresh cooldown and one request per period;
  - privacy fields, opt-out, the profile, and the teacher view and links;
  - loading, error and empty states, 375 px, and dark and light themes;
  - no activity, budget or report side effects.
- Screenshots are in `docs/leaderboard-screenshots/`.

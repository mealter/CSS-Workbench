# Reliability investigation: missing coursework and missing activity (2026-12-09)

## How this was investigated
- **Production database:** read-only queries in `READ ONLY` transactions. Output was anonymous: counts, times and booleans only, with no names, ids, code or credentials.
- **Local reproduction:** real Chrome against a disposable local PostgreSQL database, using synthetic accounts only.
- **Cross-device test:** two independent browser profiles stand for a home computer and a school computer.

## Problem 1: coursework saved, activity not recorded
- **Data:** analytics started 2026-12-09 at 08:40 (Tashkent). Since then, 12 students saved coursework or logged in. 11 of them have analytics reports, and every genuine completion in saved work is known to analytics (0 missing).
- **The two students with no report at all:**
  - one logged in at 08:34, before the analytics release went live, and saved nothing today;
  - one logged in at 09:48 and saved once, a pattern consistent with a page opened before the analytics release (an older page logs in without reloading).
- **Tracker:** its start, upload, retry and offline queue behaved correctly in every reproduction. Session errors stop it only together with coursework saves.
- **Blind spot (fixed):** reports the server refuses as malformed (400) were dropped without any log. They are now logged anonymously as `workbench_activity_rejected` (status and reason only).
- **Old pages:** `X-WB-Version` logging (`workbench_client`) now shows how many pages are still running older code, and the update notice brings them forward.
- **Conclusion:** analytics did not lose reports from current pages. Old tabs explain the two gaps.
- **The bigger finding:** the data showed the reverse problem — activity recorded while coursework was not saved. That is problem 2.

## Problem 2: coursework missing, especially between home and school
- **Production evidence (today's lesson):**
  - three students visited 13, 15 and 26 lessons and passed 10, 13 and 22 checks, but the server holds **no code at all** for those lessons;
  - a fourth student is missing 11 of 27 visited lessons.
  - Their analytics kept arriving from the same page, so the session and network were fine. One of them was still active at 10:33 with nothing stored since 08:56.
  - The teacher later marked the HTML course (77 steps) complete for some of them, most likely because their progress did not move.
- **Root cause (reproduced):** an unsynced draft left on a computer met a newer saved copy of the same lesson. Typical cases: the tab closed during a save, the page was closed offline, or saves failed during the 2026-12-07 outage.
  - **The prompt blocked saving:** the page showed "Nusxani tanlang" with four buttons and stopped saving until the student chose. Students who ignored the prompt worked the whole lesson without a single save.
  - **Home work looked missing:** while the prompt was open, newer work from the other computer was not shown at all, so home work appeared lost at school.
  - **One button discarded work:** choosing "Shu qurilmadagi nusxani saqlash" overwrote the other computer's version of the clashing lesson.
- **Second defect (reproduced): close during a save.** An edit typed while a save was in flight stayed only in that computer's draft, which later clashed with the saved copy. A tab closed after any earlier failed save did not even try a final save.
- **Teacher dashboard (reproduced):** if the student saved after the teacher opened their page, every teacher action failed with "Jadval yozuvi o‘zgardi" until the page was reopened.
- **Ruled out:**
  - the server would accept every student's current saved state;
  - no teacher override diverges between browser and server;
  - every state is far below the 60 KB final-save limit (largest 35 KB);
  - no save-protocol change was released today;
  - no wrong clocks were found;
  - stale caching alone does not explain it.

## Fixes (`public/account.js`, `public/admin.js`, `netlify/functions/api.mjs`)
- **No blocking prompt:** a clash resolves itself and saving never stops.
  - **Merge:** changes from both computers are merged lesson by lesson.
  - **Clashing lessons:** for a lesson changed differently on both, the server-confirmed copy stays active, so confirmed progress never regresses.
  - **Kept copies:** this computer's differing version is kept in this browser, per account, up to 5 versions per lesson. A later clash adds to the list instead of replacing it.
  - **Notice shown:** "Hozir ochiq turgani — serverda saqlangan nusxa. Quyidagi tugmalardagi nusxalar faqat shu brauzerda saqlangan; tanlasangizgina serverga yuboriladi." Each kept version is a button, "↺ <lesson> — shu qurilmadagi nusxa (date)" or "— avvalgi server nusxasi (date)".
  - **Restoring:** changes only that lesson. The version it replaces is kept as "avvalgi server nusxasi", so pressing again swaps back. A confirmed completion stays completed.
  - **Storage failure:** if the browser cannot store a copy, the old prompt is shown instead, so a version is never dropped silently.
- **Close during a save:** the draft records the save in flight. When the page reopens and that save did reach the server, the draft continues from it, so the edit typed during the save is saved without any clash. Closing a tab now always attempts one final save.
- **Teacher dashboard:** on a 409 it reloads the student and says "O‘quvchi shu payt ishlayapti, ma’lumotlar yangilandi. Amalni yana bir marta bosing." The next press applies.
- **Analytics:** refused reports are logged anonymously.

## Safety verification (`tests/recovery-safety.mjs`, persistent browser profile, passed 5 runs in a row)
| Condition | Result |
|---|---|
| Non-conflicting home and school changes merge | pass: lessons changed on only one computer all reach the server |
| Conflicting lesson code never silently discarded | pass: the school version is kept and offered, with a notice |
| Both versions recoverable | pass: restore, then swap back |
| Successive clashes keep earlier copies | pass: two clashes on one lesson keep v2 and v1 |
| Restoring one lesson leaves other coursework alone | pass: other lessons' code and every completion unchanged |
| Copies survive reload, browser restart, logout and re-login | pass |
| Copies isolated between accounts | pass: another student on the same browser sees none; the first student's copies remain |
| Confirmed server progress cannot silently regress | pass: the server copy stays active on a clash; a restore never removes a confirmed completion |
| Browser-only copies distinguishable from server-confirmed work | pass: notice and button labels (screenshot `docs/update-screenshots/recovery-notice.png`) |

Tests: `tests/recovery-safety.mjs`, `tests/cross-device-sync.mjs` (home and school profiles: immediate close, close during a save, offline work, clash notice and swaps, session expiry) and `tests/teacher-during-class.mjs`.
`tests/browser.mjs` and `tests/html-merge-browser.mjs` now check the automatic merge instead of the old blocking prompt.

## Recovering coursework that may still be on a computer
Unsynced work stays in that browser's storage on that computer. Nothing on the server deletes it. Once this release is live:

1. If the platform is still open in a tab from before the release, close that tab first; closing it keeps its draft. Never clear browsing data, cookies or site data, and do not use a private window.
2. Use the **same computer and the same browser** where the work was done (for example the home computer's Chrome). Do not clear browsing data or use a private window.
3. Open the platform and log in with your own account.
4. Wait until the top bar shows **"Barcha o‘zgarishlar saqlandi"**. The device's work is merged automatically and saved.
5. If a notice appears, the lesson now open is the server copy. Buttons marked **"↺ <lesson> — shu qurilmadagi nusxa"** open this computer's version of that lesson only and save it. The replaced version stays as **"— avvalgi server nusxasi"**, so pressing it switches back. Nothing else changes, and completed lessons stay completed.
6. If the button **"Qurilmadagi qoralamani ochish"** appears, press it to add older drafts from this computer.
7. The teacher can confirm on the dashboard that the lessons now show the student's own code.

Before this release, the same work can be recovered on the old version with **"Shu qurilmadagi nusxani saqlash"**. This overwrites the other computer's version of the clashing lessons, so use it only when this computer has the newer work.

### Uzbek message for students
> **Uyda yoki maktabda qilgan ishingiz ko‘rinmayaptimi?** Ish o‘sha kompyuterning brauzerida saqlanib qolgan bo‘lishi mumkin. O‘sha kompyuterda, o‘sha brauzerda platformani oching va o‘z hisobingiz bilan kiring. Yuqorida “Barcha o‘zgarishlar saqlandi” yozuvi chiqquncha kuting. Brauzer tarixini tozalamang va yashirin (inkognito) oynadan foydalanmang. Agar platforma o‘sha kompyuterda oldindan ochiq qolgan bo‘lsa, avval o‘sha oynani yoping va qayta oching. Ekranda “↺ … — shu qurilmadagi nusxa” tugmasi chiqsa, shu kompyuterdagi nusxa kerak bo‘lgan mashq uchun uni bosing. Kerak bo‘lsa, “avvalgi server nusxasi” tugmasi bilan oldingi holatga qaytasiz. Bajarilgan mashqlar bajarilganligicha qoladi.

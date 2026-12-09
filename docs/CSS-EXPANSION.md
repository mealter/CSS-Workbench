# CSS curriculum expansion: Backgrounds, Text Formatting, Text Shadow

Three topics were added to the CSS course after "Box model". Their coverage follows the W3Schools CSS chapters of the same names; all instructions are original Uzbek (Latin) text, and CSS property names and code stay in English.

| Topic (`id`) | Sections | Exercises | Debug among them | Quiz questions |
| --- | --- | --- | --- | --- |
| Fonlar (`backgrounds`) | Fon rangi va shaffoflik · Fon rasmi va takrorlanish · O‘lcham, qotirish va qisqa yozuv | 15 | 3 | 10 (4+3+3) |
| Matnni formatlash (`text-formatting`) | Matn rangi va tekislash · Vertikal tekislash va bezaklar · Harflar va qatorlar · So‘z oralig‘i va bo‘sh joylar | 20 | 3 | 15 (4+4+4+3) |
| Matn soyasi (`text-shadow`) | Soya asoslari · Bir nechta soya | 10 | 2 | 5 (2+3) |
| **Total** | | **45** | 8 | **30** |

The source is `public/expanded-topics.js`, the reference solutions are in `tests/reference-solutions.json`, and the goal images are `public/goals/<topic>-<step>.png`. The background images are bundled locally in `public/bg/`: `paper.svg`, `stripe.svg`, `tree.svg` and `hills.svg`. No external resources are used.

## Checks
- **Existing engine:** lessons use the same `checks` arrays as the other expanded topics.
- **New mode `image`:** `[sel,'image','bg/tree.svg']` requires the computed `background-image` to point to that bundled file. `url(bg/x.svg)`, `url("/bg/x.svg")` and the `background` shorthand all pass.
- **New mode `same`:** `[sel,'same',property,value]` compares the computed value with the value the browser computes for the wanted declaration on the same element. Equivalent spellings pass: `right top` = `100% 0`, `1.8` = `28.8px` at 16px, and a text-shadow colour may come first or last. Wrong values still fail: a different offset, swapped shadow order, or `!important` on another rule.
- **Test coverage:** `tests/curriculum.mjs` checks every starter (must fail), every reference (must pass, including without the final semicolon) and 11 controls for the new modes. It runs each reference through the real lesson UI and generates the 45 goal images.

## Progress and existing students
- **Existing work:** no exercise or quiz IDs changed. The new keys are only appended, so existing progress, drafts, teacher awards and weekly test history are untouched.
- **Percentages:** completion now counts the new steps. The CSS course grew from 129 to 183 steps (45 exercises + 9 quizzes), so every student's CSS percentage drops even though nothing they did was lost. The course page explains this with a "Yangi" note.
- **Stored summaries:** these were saved by the previous release and would show old totals until each student's next save. `teacherList`, the student snapshot and `teacherDetail` now recompute from the current curriculum.
- **"Yangi" markers:** shown on the topic cards, the topic page, the course page note and the teacher's completion controls.
- **Teacher controls:** the dashboard's per-topic controls include the new topics automatically, and awards remain separate from the student's own record.
- **Counting:** analytics, the leaderboard and genuine-completion counts include the new exercises automatically (same curriculum map). Teacher awards never count as genuine.

Database test: `tests/postgres-curriculum-expansion.mjs`.

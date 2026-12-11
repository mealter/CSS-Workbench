# Code formatting (final pre-release improvement)

## Curriculum

`web2/scripts/format-curriculum.mjs` ran once with Prettier 3 conventions:
- two-space indentation;
- one declaration per line;
- blank lines between rule blocks;
- one selector per line in groups;
- nested HTML indented;
- `<br>` style for void elements.

The convention itself lives in `web2/integrated/format/format-core.mjs`.

**What was formatted:** starter and read-only `html` / `css`, `example`, quiz `code`, and the test reference solutions. Each string literal was replaced at its exact source position. IDs, checks, answers, hints and texts were not touched.

| Result | Count |
|---|---|
| Strings formatted | 315 |
| Already formatted | 420 |
| Deliberately left unchanged | 20 |

A string was only formatted when the change was pure layout:
- **CSS:** identical after normalising whitespace, case and leading zeros.
- **HTML:** identical tags, attributes, comments and text.
- **Whitespace-significant text:** any text with line breaks or repeated spaces had to survive byte for byte.

**Left unchanged on purpose:**
- **Debugging exercises:** 16 starters whose syntax errors are the lesson. Examples: `color = red`, unclosed braces, crossed or unclosed tags, broken quotes.
- **Repairs Prettier would have made:** 2 starters where formatting would have fixed the code itself, by closing tags the student must write.
- **`text-formatting/poem`:** a `white-space: pre` poem.
- **`colors/alpha`:** read-only HTML.
- **Weekly-test snippets:** already formatted. The single difference, `h1, h2` on one line, is what that grouped-selector question is about.

## Verification

- **Reference solutions:** all 215 pass every existing checker, both the 149 CSS and the 66 HTML. Every starter still fails its checks.
- **Rendering:** 228 changed starters and solutions were rendered before and after formatting, with 0 pixel differences. The 185 stored goal images also match.
- **IDs and answers:** no exercise or quiz ID, check, answer or scoring rule changed.
- **Saved student code:** not migrated. Drafts and recovery copies are untouched; only newly opened, unsaved exercises show the new starters.

## "Formatlash" in the editor (/v2/)

- **Where:** a compact toolbar button with an icon, plus Shift+Alt+F. It appears only on the editable file. The label collapses to an icon in narrow panes, and the toolbar wraps instead of clipping its buttons.
- **Loading:** Prettier loads only on first use, from `/v2/assets/format-core-*.js` (412 KB, never preloaded). It makes no external requests, uses no `eval`, and needs no new service.
- **Undo and caret:** only the changed span is replaced, through the browser's native insertText, so Ctrl+Z and Ctrl+Y work. The caret stays beside the same code character.
- **Saving:** the change is one ordinary edit and goes through the existing coursework save. Checks become stale, as after any edit.
- **Invalid code:** it is never changed. A short note says nothing was modified.
- **No automatic formatting:** never on typing, opening a lesson, reloading or syncing.

The classic interface (`/`) is unchanged and remains the rollback path.

Browser test: `tests/v2-format.mjs`. Screenshots: `screenshots/formatting/`.

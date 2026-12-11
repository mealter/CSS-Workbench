# Teacher appearance (Sozlamalar › Ko‘rinish)

The wallpaper can be customised for the teacher only, on `/v2/admin.html`. Japanese Serenity remains the default, and students always see Japanese Serenity.

## What the teacher gets

- **Gallery:** in Sozlamalar there is a "Ko‘rinish" panel with a thumbnail for Japanese Serenity and each of the 34 paintings.
  - The current wallpaper carries a "Tanlangan" badge.
  - The gallery is a radio group, so it can be used with the keyboard.
- **Preview:** clicking a thumbnail previews that wallpaper behind the whole dashboard. Nothing is saved until "Qo‘llash"; "Bekor qilish" cancels.
  - Leaving the section or signing out also cancels an unapplied preview.
- **Dimming:** the "Fonni xiralashtirish" slider applies immediately. Its lowest value is that wallpaper's readability minimum, explained under the slider.
- **Reset:** "Standart ko‘rinishga qaytarish" brings back Japanese Serenity at 90% dimming.
- **Where it applies:** the dashboard and the teacher sign-in screen in the same browser.
  - The sign-in screen dims by a third of the dashboard value, never below the card's readability minimum.
  - With the defaults this gives exactly the approved 30% and 90%.
- **Storage:** the choice is saved in this browser only (localStorage `wb.teacher.appearance`) and survives reloads and browser restarts. It is never sent to the server.
- **Existing switches:** solid panels and reduced motion keep working. Reduced motion also removes the fade-in.

## Assets

The owner's folder held 36 files. 34 are used, and none was a duplicate:
- no files are byte-for-byte identical;
- a visual comparison (difference hash) found no near-duplicates, the closest pair differing in 73 of 256 sample points;
- a contact sheet was reviewed by eye.

**Generator:** `web2/scripts/wallpapers.mjs <folder>`, using ffmpeg as a local development tool only. It produces:
- `public/wallpapers/full/<id>.webp`: at most 2560 px wide, exact aspect ratio, never upscaled.
- `public/wallpapers/thumb/<id>.webp`: 480 px wide.

The total is 8.4 MB, down from about 79 MB of originals. No original file is committed. Pixel art stays lossless with hard edges.

**Loading:**
- Thumbnails load only when the Ko‘rinish panel is opened (about 0.4 MB, `loading="lazy"`).
- During normal use, only the selected full-size wallpaper is downloaded.
- Every file comes from the site itself.

**Readability:** for each wallpaper the generator computes the least dimming at which secondary text (`#bdb9a8`) keeps WCAG AA contrast of 4.5:1:
- against 98% of the dimmed picture, even with no panel behind the text;
- on the sign-in card, against every pixel.

The minimums range from 30% (night scenes) to 80% (snow and bright skies). The slider never goes below them, and stored values are clamped to them.

**Left out:**
- `a_painting_of_flowers_and_a_glass_of_wine.jpg`: alcohol on a screen that may be projected in class.
- `mahorat-error-demo.html`: not an image.

**Notes:**
- `city.gif` is animated, so its first frame is used as a still image.
- `wallhaven-7j3lve.png` had extra data appended after the image; the WebP does not contain it.
- The 800×533 image ("Binafsha shahar") is soft on large screens.

## Redistribution: needs the owner's decision before release

None of the 34 paintings came with licence information. All are marked `license: "unverified"` in the catalog. Most come from wallpaper sites (wallhaven) or have no recorded source.

Two are fan art of commercial franchises (`flags: ["franchise-fan-art"]`):
- **Yuruvchi qasr:** a Studio Ghibli film.
- **Bo‘ri va ritsar:** Dark Souls.

A file in `public/` can be downloaded by anyone who knows its address, even though only teachers see the gallery. Before production, confirm the permissions, or remove the entries you cannot confirm:
1. Delete the item from `wallpaper-catalog.json`.
2. Re-run the generator.

## Architecture

- **Catalog:** `web2/src/theme/wallpaper-catalog.json` (edited by hand) and `wallpaper-assets.json` (generated).
  - Combined in `web2/src/theme/wallpaperCatalog.ts`.
  - Each entry has a stable id, display name, thumbnail and full paths, size, placeholder colour, focus, readability minimums, `audience` (`teacher`/`student`), `unlock` (the same union as `ThemeDefinition.unlock`, today always `default`) and licence flags.
  - `wallpapersFor(audience, isUnlocked)` gives the choices for an audience.
- **Preferences:** `web2/integrated/ui/appearance.ts`, one localStorage key per audience.
  - Panels and motion stay in `ui/theme.ts`, unchanged.
  - The student interface does not import either module, so the catalog is not in the student bundle.
- **Future student wallpapers or achievement unlocks:** give entries `audience: ['student', …]` and an `{ kind: 'achievement' }` unlock, pass an `isUnlocked` check, and render the same gallery for `'student'`. No new data shape is needed. None of this is enabled today.
- **Not changed:** no database, endpoint, API request, authentication or synchronisation changes.

## Tests

- `tests/v2-appearance.mjs`, 11 checks:
  - default Serenity with no wallpaper downloads;
  - the gallery exists only in Ko‘rinish, with thumbnails only;
  - preview and cancel;
  - leaving the section cancels a preview;
  - apply and the current-wallpaper mark;
  - the slider's readability floor;
  - panels and motion switches;
  - a browser restart, checking the sign-in screen, the dashboard, exactly one file downloaded and no external requests;
  - students untouched;
  - reset;
  - validation of bad stored values.
- **Screenshots:** `screenshots/appearance/`.

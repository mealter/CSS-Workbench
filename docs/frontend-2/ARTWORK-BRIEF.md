# Adding your artwork

You will provide the wallpaper and artwork folder. This note covers only how those images plug in. Japanese Serenity keeps its current landscape as the default.

## How an image becomes a wallpaper

1. Pick or add a wallpaper id in [`web2/src/theme/themes.ts`](../../web2/src/theme/themes.ts) (`WALLPAPERS`).
2. Put the optimised files in `web2/src/assets/art/`:
   - `<id>-1280.avif`, `<id>-1920.avif`, `<id>-2560.avif` (and/or `.webp`);
   - `<id>-lqip.webp`: a ~32 px wide preview, shown blurred while the full image loads.
3. That wallpaper now shows the image everywhere it appears: the backdrop, Rice Studio thumbnails and theme cards. If no files exist for an id, it falls back to the generated scene. The loader is [`Artwork.tsx`](../../web2/src/components/Artwork.tsx); I tested it with a temporary file.

When your folder arrives, I'll produce those sizes from your originals. Budget: about 250 KB for the 1920 AVIF and about 400 KB for the 2560 version. Only the active wallpaper loads.

## What helps the layout

- **Shape:** 16:9 landscape, 2560×1440 or larger.
- **Greeting area:** the greeting sits in the upper left over the image, so a calm, darker area there keeps it readable. The interface adds a soft ink wash behind it, but it can't fully rescue a bright sky.
- **Windows:** the windows cover roughly the lower half, so the main subject reads best in the upper middle or upper right.
- **Focus:** if the subject is off-centre, the wallpaper spec's `focus` value keeps it visible when the screen crops the image.

## Licensing

Use only images you have the right to use in the platform: your own work, commissioned work, or work under an open licence. If any image needs an attribution, tell me and I'll add an "About the art" note in Rice Studio.

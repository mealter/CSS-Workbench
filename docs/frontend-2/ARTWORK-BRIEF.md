# Artwork brief — painted wallpapers for Web Workbench 2.0

## Where things stand

The wallpapers in the prototype are still procedural SVG placeholders. You asked for painterly, anime-style environmental art, and I can't produce that here. I don't have an image-generation or painting tool. Another round of code-drawn scenery would be exactly the procedural approximation you said you didn't want, so I haven't made one.

What *is* ready is the slot for real art:
- Put an optimised painting into `web2/src/assets/art/` under a wallpaper's id (for example `kanagawa-dusk-1920.avif`). That wallpaper switches from the placeholder to the painting automatically, everywhere it appears: the backdrop, Rice Studio thumbnails and the homepage unlock card.
- A tiny blurred preview (`<id>-lqip.webp`) paints instantly, so a slow school connection never shows an empty screen.
- I tested this with a temporary image file, then removed it.

## What I need

**Minimum for the next design review:** one painting, the default *Kanagawa shomi* (Kanagawa dusk) scene.
**Better:** three paintings: the default, *Sakura tongi* and *Bambuk tongi*, so the theme system can be judged with real art.

| Priority | Wallpaper id | Theme | Scene |
|---|---|---|---|
| 1 | `kanagawa-dusk` | Yapon osoyishtaligi (default) | Dusk over a still mountain lake. Distant layered mountains in mist, a snow-capped peak, a small temple or pagoda on the far shore, a torii in shallow water, pines, warm stone lanterns, moon low in the sky, long reflections. Deep indigo, muted violet, old gold. |
| 2 | `sakura-dawn` | Sakura | Early morning. A cherry-tree slope above a river, a wooden bridge, soft pink haze, a few petals in the air, a quiet village roofline. |
| 3 | `bamboo-morning` | (wallpaper reward) | A bamboo grove path with stone steps and moss, light shafts through mist, a small shrine gate. Green and gold. |
| 4 | `tokyo-midnight` | Tungi Tokio | A narrow rainy side street at night: shop lanterns, wet reflections, power lines, a cat, no readable signs. |
| 5 | `ronin-ember` | Ronin | Autumn evening at a mountain pass: red maples, a lone path, smoke on the horizon, ember-orange sky. |
| 6–9 | `celestial`, `dreamscape`, `mocha-lake`, `overclock` | Later rewards | Can wait until the first set is approved. |

## Composition rules

The three homepage layouts put text and cards in predictable places. The art has to leave those places calm.

- **Format:** 16:9 landscape. The horizon sits at about 55–65 % of the height.
- **Subject:** the main subject (mountain, temple, bridge) sits in the **right half**, roughly 55–85 % across.
- **Upper left and top centre:** low-detail sky or mist. The greeting is written there in *Ufq* (horizon) and *Ma* (negative space).
- **Bottom third:** darker and lower in contrast. Cards sit there in every layout.
- **Kakemono** (hanging scroll) covers the left 40 % with an opaque panel, so detail there is fine but will be hidden in that layout.
- **No text** anywhere: no signs, signatures, watermarks or logos.
- **Brightness:** behind the greeting area, keep the image dark enough that cream text (`#DCD7BA`) stays readable: average luminance about 25 % or less for the dark themes. The interface adds a soft ink wash behind the greeting, but it can't rescue a bright sky.
- **Mood:** muted Kanagawa colours (`#1F1F28`, `#2A2A37`, `#7E9CD8`, `#957FB8`, `#E6C384`, `#DCD7BA`, with `#C34043` only for small accents like a torii or lanterns). No neon except in *Tokyo* and *Overclock*.

## File delivery

- **Master file:** 3840×2160 PNG or high-quality JPEG, at least 2560×1440, one per scene. Layered PSD/Krita files are welcome but not needed.
- **I convert them to:** AVIF and WebP at 1280, 1920 and 2560 wide, plus a 32 px preview. Budget: about 250 KB for the 1920 AVIF and about 400 KB for the 2560 version.
  - Only the active wallpaper ever loads. Thumbnails load the 1280 version lazily.
  - The conversion adds one free, open-source build tool (`sharp`) to `web2/` only.
- **Focus point:** optional. If the subject sits off-centre, tell me roughly where. It keeps the subject visible when the screen crops the image (`focus` in the wallpaper spec).

## Licence: what is acceptable

**Acceptable:**
- Your own work, or work by a student or teacher who gives written permission to use and modify it in the platform.
- A commission whose licence covers use and modification in the platform and distribution as part of it.
- Public domain or CC0.
- CC BY with an attribution line. I'd add an "About the art" note in Rice Studio.

**Not acceptable:**
- Images from wallpaper sites, Pinterest or social media.
- Anime screenshots or fan art.
- Anything marked "free for personal use".
- Anything without a clear licence.

**AI-generated images:** this is your call. Check the generator's terms, keep a note of the tool and prompt, and be aware that copyright status for such images is unsettled. I won't add them without your explicit decision.

## $0 routes

1. **School-made art.** An art teacher or students paint the scenes. This fits a school platform, and the rewards could credit the artist.
2. **Public-domain ukiyo-e.** Museum open-access collections (for example the Art Institute of Chicago, the Metropolitan Museum and the Rijksmuseum) publish high-resolution CC0 scans of Hiroshige and Hokusai prints.
   - These are genuinely beautiful and very "Kanagawa", but they are woodblock prints, not anime-style painting.
   - Prints by later artists such as Kawase Hasui are **not** public domain everywhere.
   - If you want this route, I can shortlist candidates. Downloading them needs your OK first.
3. **You supply finished art** you already hold the rights to.

Tell me which route you prefer. Once files arrive, wiring and optimising them is a short step, and I will retake the screenshots with the real art.

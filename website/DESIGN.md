# RUIN-1 website: DESIGN.md

The single source of truth for the website's look. Read this whole file before touching the site. A new
session should be able to rebuild the style from this file alone. When the owner changes the style, update
this file in the same commit.

The site lives in `website/` (`index.html`, `style.css`, `main.js`). Shared brand files live in `design/`.

---

## 1. The direction: the approved design (owner, 27 Dec)

**A flat, dark page with hard edges and one red.** The owner designed it in a separate chat and delivered it as a folder
(HANDOFF, reference page, pictures); this page is that design rebuilt, then made smaller (owner, 27 Dec: "it's all too massive, the sections don't even fit on my
screen"; picked option 2 of three, with option 3's specifications). It replaced "Red tunnel" (in
git, 9d4fcf3). A white version was tried and rejected. No fades between parts, no rounded corners.

**The price is €99** (owner), in three places (menu, header, footer). Everything the page says about the synth must be true:
the specifications come from the schema, the shelves and the plugin build. **Still open:** where Buy leads (`#buy` for
now), the licence (row left out), a trailer with sound. macOS and AU are not listed until they exist.

## 2. Colour (variables at the top of `style.css`)

| Hex | Variable | Use |
|---|---|---|
| `#070505` | `--bg` | The page, the oscilloscope |
| `#ff3d17` | `--red` | The one red: Buy, the RUIN step, the picked preset, "Step 1", the oscilloscope's glow |
| `#160300` | `--on` | Text on red |
| `#d2cac7` | `--mut` | Secondary text |

### The skin (owner, 27 Dec, picked from 20 versions made after a moodboard; `assets/skin/`)

No grain anywhere (owner, 27 Dec, from 10 levels). Each texture stays in its own part: **light leak** only in the trailer's band; **red fog** in Demo some presets and Specifications;
**worn paint** on the titles (`h1`, `h2`) only, never on buttons (owner, 27 Dec) or in the red step; **cracked concrete** behind all five steps, the red one
included. The grey concrete is 60% darker than its picture (owner, 27 Dec, from 30 / 45 / 60), so the synth stands out. The synth pictures in the steps have the "close" shadow (dark, short, just under the picture). All textures are our own, drawn in code (`tools/site-skin/`)
with noise (no photos). The cracks stay clear of the text: at 900 px and under they sit at the right edge.

## 3. Type

**Archivo**, slightly wide (`font-stretch: 112%`), 760 for titles (36 px, header 42, footer 60, steps 26), text 16 px.
**Space Grotesk** only inside the RUIN step, its "RUIN it" 150 px, still by far the largest letters. Files in `design/fonts/`,
both SIL OFL, self-hosted.

## 4. Layout

**Every part fits one laptop screen** (checked at 1440 x 780), with wide margins left and right. The column (`--col`) follows the
window's height: 960 px at 780 high, 760 at least, 1110 at most; `--u` scales the pictures and big letters with it. Everything
starts and ends on the column's two edges; only colour bands and the header and footer pictures run to the screen's edges.

## 5. The parts

1. **Header** (`.hero`): `assets/look/monolith.jpg`, as delivered, never a screenshot, with its outer strips mirrored outwards
   to fill the width; under it one line with the words, the price and a normal Buy button. The menu stays on top as a flat dark bar.
2. **Trailer** (`.trailer`): our own video with its own still (`assets/film/trailer.jpg`), play button, bar and the real length; while
   it plays it has the browser's controls. The brighter still and a glow around the screens were suggested, **not approved**.
3. **Demo some presets** (`.de`): six bank presets with their own sub-category; the oscilloscope shows the picked one, at rest from
   `assets/scope/stills.json` (2720 samples a sound at 24 kHz, +-10000, in the list's order), live from the clip while it plays
   (`data-span`: samples across the screen, about two periods). Look: **heat** (owner, 27 Dec, nixie version 6;
   `scope.js`): a hot wire in a glass tube, white and thick in a red haze where the sound is loud, cooling slowly; the shape it just had
   glows on for a moment. Black, red, pink and white, never yellow. The clips:
   `npx tsx tools/site-sounds.ts <dir>`, MP3 at 192k (gains: low haze +3.5, hoover -1, sine sub +6, organ +4.5 dB). One plays at a
   time; the trailer and the presets stop each other.
4. **How To Ruin-1** (`.how`): five steps, OSC, LFO, RUIN, FX, PRESETS. Pictures: **flat, straight-on shots of the real synth, no 3D,
   no tilt** (owner), `assets/steps/`, made by `node tools/site-feature-shots.mjs` from the ▸ Demo sounds (OSC, LFO + FX, RUIN) and
   Low Haze Drone for PRESETS. **Step 3 must stand out:** a full-width red block, the largest letters with the text beside them, the synth as wide as the column.
5. **Specifications** (`.sp`): two columns, no lines. 6. **Footer** (`.ft`): `assets/look/top.jpg`, as delivered, with the price and Buy.

## 7. Phones and tablets

900 px and under: one column, the oscilloscope above the list, the menu's links go. 600 px and under: smaller type, the header's
picture zoomed so the synth fills the width, the footer's picture under its words.

## 8. Motion

Only the oscilloscope while a preset plays, and hovers. Off with `prefers-reduced-motion`.

---

## 9. The owner's taste (likes and dislikes)

(From before the approved design; where they differ, the design wins.)

Likes: the synth in 3D in the header, unlit (true colours), tipped back slightly; pure black; the siren red-orange; the pixel embers; complex layered glows; square buttons; no lines; the video
melting into the dark; the carousel; the synth angled; neon that looks truly neon (gamut edge plus glow);
dark, dangerous, cinematic; restraint.

Dislikes: "ruin" as a slogan; rounded buttons; divider lines; soft amber or "cosy" warm gradients; text covering images;
everything centred on desktop; content hugging the screen edges; colours that are pulled back and tame
when they should be neon; obvious template looks; typical plugin-site clutter (sale banners, loud gradients).

## 10. The reference library (our own "UXKIN")

`references/` is our own hand-picked library of 60 top-tier websites, built for RUIN-1 instead of a paid
service like UXKIN (owner's call). Use it for every design decision, before relying on taste.

- **What each site has** (`references/<site>/`): desktop and phone screenshots of the first screen and
  the whole page (`desktop.webp`, `desktop-full.webp`, `phone.webp`, `phone-full.webp`); `tokens.json`
  with the design measured from the live page (fonts, type sizes and tracking, colour palette by area,
  accent, buttons, section spacing, whether the first screen is dark, measured from the pixels); and
  `DESIGN.md` with what makes it work, what it is a good reference for, and the lesson for RUIN-1.
- **Index:** `references/README.md`, grouped by tag. **`lorn`** (24 sites) = in line with RUIN-1's
  concept: dark, worn, cinematic, analog (Ninja Tune, Warp, A24, Hasselblad, Moog, Blumhouse, ECM ...).
  Other tags: `dark`, `hero`, `product`, `music`, `type-led`, `motion`, `software`, `studio`, `outlier` ...
  Native Instruments and Output are in only as the plugin-site norm to beat.
- **How to use it:** pick the tags that fit the task, read 5 to 8 of those `DESIGN.md` files and look at
  their screenshots, and use them as the brief; name the references used in each pitch. Study patterns,
  never copy a site's branding, images or copy.
- **Rebuild or extend it:** add sites to `references/sites.json` (slug, url, tags, why), run
  `node tools/references.mjs [slug,slug]` to capture them, add notes to `references/notes.json`, then
  `node tools/references-index.mjs` to rewrite the DESIGN.md files and the index. Capturing needs open
  internet access in the cloud environment (the owner set the Default environment to unrestricted);
  some sites block cloud servers (Balenciaga, Saint Laurent, Criterion ...) and were swapped out.

## 11. How we work on the site

- The owner usually asks for several **pitches as PNG images** first, picks one, then gives notes.
  Render pitches on the real site or real assets, desktop and phone, and label each one.
- Check against references in `references/` and measure (sizes, contrast, alignment) instead of eyeballing.
- After a change, check desktop (1440), tablet (820) and phone (390): no errors, no sideways scroll.
- Publish to the website artifact and always give both links (see the root `CLAUDE.md`). Rewrite `../design/` to
  `design/` in **both** `index.html` and `style.css` (the font is loaded from the stylesheet; once it was missed and the
  site fell back to a system font). The published `tuner.js` loads the owner's saved tuning and forces some colours
  over the stylesheet: check the live page with that saved tuning loaded before saying a colour change is done.
- **The tuner is not loaded on this page** (its handles sit on the old header and fire); its file stays online and in
  `backups/live-2026-12-26`. How it worked: (dev only, only in the published preview, never in `website/`; the ◐ button on the left turns it on):
  balls for colours; on the header a **square** for the smoke's **Curves**, an **orange square** for the sparks' Curves
  (applied to the sparks as they look over black, their transparency kept), and on the Buy part a **red square** for
  the fire's Curves (the GIF's frames are decoded with `ImageDecoder` and played under the curves, since scripts only
  ever see a GIF's first frame) and an **orange square** for its sparks' Curves, (RGB, Red, Green, Blue and Brightness, which changes the
  luminance only and keeps the colour; applied in that order) and a **diamond** for the **Vignette** (amount, size,
  roundness, feather). Both apply to the header smoke loop through a WebGL pass over the video. **Save** asks for a name (it
  can't save without one), then stores everything in `tuning/current` and adds a named, timestamped entry to
  `tuning/history/saves`. Hovering Save shows the **last 10 saves** by name and time. Clicking one makes it the **active save** (marked ●):
  it goes to `tuning/current`, so the site shows it and it is the one Claude applies (owner's call: never simply the
  latest; a new save becomes the active one). The
  last 10 are always kept: each save deletes only the ones older than the latest 10, and nothing else clears them
  (owner's call; Claude never clears the saves). When the owner says "apply my saved colours" (or "push" a save), apply the
  **active save** (`tuning/current`, its `name` and `saveId`), never simply the newest to the site for good: the smoke's curves baked into `assets/header-smoke.mp4` and its poster,
  the vignette as a gradient layer over the smoke redrawn to the header's shape (as tried on 15 Nov and then undone by
  the owner), the Buy fire's curves baked into `assets/buy-fire.gif`, the sparks' curves into `sparks.js`; then reset
  the grade in `tuning/current` so it isn't applied twice.
- **Never push to GitHub unless the owner says so.** Commit locally.
- Use the installed design skills (UI review, polish, frontend-design) for reviews and larger changes.

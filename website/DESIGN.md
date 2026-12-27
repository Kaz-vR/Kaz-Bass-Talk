# RUIN-1 website: DESIGN.md

The single source of truth for the website's look. Read this whole file before touching the site. A new
session should be able to rebuild the style from this file alone. When the owner changes the style, update
this file in the same commit.

The site lives in `website/` (`index.html`, `style.css`, `main.js`). Shared brand files live in `design/`.

---

## 1. The direction: "Red tunnel" (owner's mix, 27 Dec)

**A synth found in red light.** On top it stands in red fog, fully visible (owner: people need to see the product); the sounds are
oscilloscope figures, each in its own synth colour; the RUIN page stands in a doorway of light; at Buy the whole synth is
lit, at the end of a tunnel of frames. The owner picked it from 20 mockups: the header of "Red haze", "Hear it" of
"Oscilloscope", everything else of "Red tunnel". It replaced "Film" (one big shot after another, in git). Built from
`website/index.html`, `style.css`, `main.js` (menu, trailer, sounds). All pictures are drawn in code or shot from the synth.

**Mood:** dangerous and cinematic, never cosy, warm-amber or friendly; dark, worn, alive (LORN, root `CLAUDE.md`).

**The price is €99** (owner, 27 Dec; `.price`, in two places). **Stand-ins and placeholders, to replace:** the close-ups in `assets/film/` (the owner will redo the trailer's:
replace the file, keep the name); the hero's line, `.pitch`. "Ruin" is never used as
the slogan (owner's call: it reads as negative).

---

## 2. Colour

All colours are CSS variables at the top of `website/style.css`.

### The warm colours: exactly the synth's own four (owner's call)
Every warm colour on the site is **exactly** one of the synth's four warm colours, never a lighter, darker or less
saturated version and never a new hue: **sand `#c09b6d`, logo orange `#f25d07`, OSC B `#f23005`, OSC A `#f20000`** (the owner's tuner save of 13 Nov).
Glows use them with transparency over black (that is the only way they fade).

| Hex | Variable | Use |
|---|---|---|
| OSC B `#f23005` | `--buy` | Every Buy button (menu, header, Buy part), glow `rgba(242,48,5,.45)` (hover `.75`) |
| OSC A `#f20000` | `--red`, `--deep` | The play outline, active states, the carousel's active cue, arrow hover; the outer edge of glows |
| Logo `#f25d07` | `--logo`, `--hot` | The logo; small labels (Sound, Inside, Specs); keyboard focus ring |
| Sand `#c09b6d` | `--sand` | (reserved) |

**The fire's three colours (owner's pick):** `#f25d07` (hot orange), `#f23005` (red-orange), `#f20000` (red). They are
used for the fire and its light only: the header's smoke light, the Buy part's fire light and all sparks. The
brightest point of a rendered fire is exactly `#f25d07` (never clipped to yellow); sparks cool `#f25d07` → `#f23005` →
`#f20000` → fading into the black.

### Neutrals
| Hex | Use |
|---|---|
| `#000000` | The page (`--page`) |
| `#100d0c` | The cards under the close-ups (`--card`) |
| `#f3eee8` | Headings, the RUIN-1 name (`--head`) |
| `#ece8e4` | Text (`--ink`) |
| `#9b958f` | Body text, ledes (`--soft`) |
| `#7a746f` | Muted text, spec labels (`--mute`) |
| `#4a4542` | Outlines of secondary buttons and arrows |
| `#55504c` | Footer (`--dim`) |

### Neon extras (approved earlier, not in use; would need the owner's OK now that the warm colours are the synth's)
"The other alarms": same voltage as the old alarm red, at the gamut edge, each with a glow and a deep version.
| Name | Neon | Deep | Character |
|---|---|---|---|
| Toxic green | `#17ff4d` | `#0b5e1a` | A radioactive exit sign. Very bright: small labels and status lights only |
| Electric blue | `#236dfe` | `#04338e` | A police strobe or arc welder |
| UV violet | `#9d2bfe` | `#510a89` | A blacklight tube at full burn |
| Neon pink | `#ff1089` | `#780946` | A motel sign at 3 a.m.; heat without alarm |

Visual sheet of the whole palette: ask Claude to render it (the owner keeps a PNG of it).

### The synth's colours (owner's paint-over)
- **Buy buttons: OSC B `#f23005`** (`--buy`, owner's call), see the warm colours above.
- **The synth's modules** (`src/ui/style.css`, "each box its own colour"): OSC A `#f20000`, OSC B `#f23005`,
  amp envelope `#129b82`, filter and filter envelope `#5f64c8`, sub `#6c3a9c`, noise `#c09b6d`; the routing LEDs
  A / B / S / N follow their module. These colours lead every page of the synth (see `docs/ui.md`, tied colours). The wooden cheeks a very dark brown `#1c120d` (the owner's own tuning, saved from the colour tuner).

---

## 3. Light

The light is in the pictures (fog, glow, tunnel), except the doorway round the RUIN page: one CSS frame in `#f25d07` with
an `#f23005` glow, always behind the page, as far out as the window allows. The page is black.
Solid `#f23005` (no glow) is for Buy and the play button of the trailer.

---

## 4. Type

- **Page colour: black.** `#14110F` with shadows was tried again on this layout and taken back the same day (owner, 27 Dec).
- **One typeface: Inter**, the synth's own (owner's call, 26 Dec: consistent with the synth), self-hosted from
  `design/fonts/inter-latin-{200..600}-normal.woff2` (the same files as `src/ui/fonts/`, SIL OFL, licence in
  `design/fonts/OFL-inter.txt`). It replaced Manrope. No Google Fonts link at runtime.
- **Readability on black** (owner's call, 26 Dec, after Apple's and Razer's pages): body text Regular (400), never
  Light; the main text near-white (`--ink`); small lines at least 7:1 on black and only lightly spread (.14-.16em).
- Headings: weight 300, letter-spacing -0.02em. Sizes in section 5.
- The RUIN-1 name: weight 400, very wide tracking (0.40em), 64px on desktop; "SYNTHESIZER" under it at
  13px, weight 500, `#c9c3bd`, spaced by main.js to the width of RUIN-1.
- Body: weight 400, 17px, line-height 1.55, `--soft` `#cfc9c3`; the boxes `--card` `#171412`.
- Spec numbers: weight 300, 52px, a small label under each.
- Buttons: 15px (menu Buy 13px), weight 600, uppercase, tracking 0.08em.

---

## 5. Shapes and spacing

- **Buttons are square. Never rounded** (owner: rounded doesn't fit the synth). This includes the arrows.
  - Main: solid OSC B orange (`--buy`), near-black text, no glow; hover the logo orange. 56px tall beside the price.
  - Secondary: 1px `#4a4542` outline, light text. Same size.
  - Small (menu Buy): height 40px.
  - Arrows: 52 x 52px square outline, hover red outline and glow.
- **No divider lines** anywhere (owner: "I like the removal of the lines"). Separate parts with space.
- **No frames around the video.** It sits in the darkness and becomes part of the background.
- **Every part fits one screen** (owner's pick, 27 Dec, "same page, smaller": everything was too big and took ages to
  scroll through; the denser side-by-side layouts were turned down as crowded). The column (`--col`) follows the window's
  height: 960 px on a 780 px high laptop window, 740 to 1040. The whole page is about 6 screens (it was 9). Check new parts
  against a 1440 x 780 window. Only the hero, "Hear it", the RUIN part and the Buy picture reach the screen's edges.
- **Sizes now** (owner's pick "2 Titles", 27 Dec: polished, easier to read): pitch 60 x `--h` (40px), every part's title 36
  (phone 32), spec numbers 52, card titles 26, sounds 18-19, text 17, small 15. `--gap` 80px between the parts (phone 64).
- **Every part starts with the same title** (`h2`), at the column's left edge: Trailer, Hear it, Features, Specs. No full stops in titles.
- Focus: 2px logo orange outline, 3px offset.

---

## 6. The parts (the owner's order, 27 Dec)

**"The logo" (owner's word)** means the whole lockup: the triangle, **RUIN-1** and **SYNTHESIZER** under it, exactly as
wide as RUIN-1. The triangle alone is "the icon".

1. **Hero** (`.hero`): the synth from the front, sharp and fully lit, in red fog above dark water (`film/hero.jpg`), a little
   right of the middle; the logo, a one-line pitch, Buy and the price in the black on the left. Text is never on the synth.
2. **Trailer** (`.film`, the video in `.trailer`): in the column, its title above, one line in a box beneath it, like the cards (owner, 27 Dec);
   the still, a square "Play trailer" button; plays
   `assets/demo.mp4` (which has no sound yet) with its own controls, then goes back to the still.
3. **Sounds** (`.sounds`, "Hear it"; owner's pick, 27 Dec, "the huge screen, each sound its own colour"): one
   oscilloscope across the page. On the left six bank presets in a list with their length, the picked one a solid bar; on the right its
   figure, big. **Each sound has one of the synth's six colours, exact** (`--own`): Low Haze teal `#129b82` (amp), Reese
   `#f20000` (Osc A), Hoover `#f23005` (Osc B), Bladerunner `#7174da` (filter), Sine Sub `#9f62d8` (sub), Organ `#c09b6d`
   (noise). The bar, figure, grid and play marks follow it. It opens on the Reese. The figure is the sound drawn against
   itself a moment later (`data-delay`, samples at 24 kHz): at rest from `assets/scope/stills.json` (2720 samples a
   sound, +-10000, in the list's order), live from the clip while it plays (`main.js`). Phone: the figure over the list.
   The clips are played by the synth's own engine: `npx tsx tools/site-sounds.ts <dir>`, then MP3 at 192k (gains: low haze
   +3.5, hoover -1, sine sub +6, organ +4.5 dB). One plays at a time; the trailer and the sounds stop each other.
4. **Features** (`#features`): the five tabs told as **five steps** (owner's idea, 27 Dec): 1 Build or pick a sound (OSC), 2 Add some
   movement (LFO), 3 RUIN it, 4 Add FX, 5 Save the sound (PRESETS), all with the same title size, "Step 3" in logo orange. In the synth's own tab order (owner's call): OSC and LFO as a pair of close-ups with the
   text under them; **the RUIN page, the star** (owner's pick "3. Red"): the whole page sharp and readable, in a
   doorway of light in a red room (`film/ruin-light.jpg`) that fades into the black above and below (owner, 27 Dec); then FX and Presets as a pair.
5. **Specs** (`.specs`): four large thin numbers and one line about systems and formats.
6. **Buy** (`.end`): the logo on the left, Buy and the price on the right, then the lit synth at the end of the tunnel
   (`film/buy.jpg`, no text on it). Then the footer.

## 7. Phones and tablets (900px and under)

One column. The menu's links go at 600px.

## 8. Motion

No scroll snapping, no reveals. The figure of the sound that plays, the menu's bar. All off with
`prefers-reduced-motion`.

---

## 9. The owner's taste (likes and dislikes)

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

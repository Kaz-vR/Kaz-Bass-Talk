/**
 * The OSC page laid out on the owner's Grid Kid layout (26 Nov): a fixed 1877.26 x 1032.18 canvas, black gutters (5 px between boxes, 10 px to the wood),
 * every box on the exact px of the layout, 20 px (2 boxes) between and round the controls.
 *
 * Nothing here draws anything new: it moves and resizes the elements the page already has, at their own size
 * (one scale factor for the whole canvas), and `leave()` puts every touched element back, so the other tabs keep
 * their old look until they get theirs.
 */

import { grimePixels, rustWoodPixels, toDataURL } from './texture-rust';
import { cachedTexture } from './texture-cache';

type Rect = [number, number, number, number];

/** screen px per design px: the header strip (1711.04 px wide in the layout) is the old 1200 px page */
export const GRID_SCALE = 1711.04 / 1200;
/** the Grimm layout (the owner's 1682 x 935 screenshot) scaled by F onto the canvas */
const F = 1877.26 / 1682;
/** the frame on the unit grid (owner's call, 17 Dec): the wood 4 units wide, 2 units from the boxes; the header 2 units, the
 * preset bar 3, 2 units; the play bar 1.5 units, the MONO / POLY capitals (0.61 units), 1.5 units; the keyboard 14 units;
 * half a unit between the header, the boxes, the play bar and the keyboard */
const UW = 12 * GRID_SCALE, WOOD_U = 4, HEAD_U = 2 + 3 + 2, BAR_U = 1.5 + 0.61 + 1.5, KB_U = 14;
const WOOD_W = (WOOD_U * UW) / F, WOOD_GAP = (2 * UW) / F, OX = WOOD_GAP + WOOD_W - 108;
/**
 * The unit layout (owner's call, 15 Dec): every box is built on a grid of one unit, the on/off square (12 px on the page, U on the canvas).
 * Inside the box: 1.5 units of padding, then a grid 24 units wide and 16 high; five columns of 4 units with 1 unit between them.
 * A box is therefore 27 x 19 units. The gutter between boxes is half a unit for now (to be decided).
 */
const UNIT = 12;
/** the text of the boxes (owner's font lab, 15 Dec): family, size in px, weight, letter-spacing in px */
const INTER = "'LT Inter', Inter, sans-serif";
const OSC_TEXT: Record<'title' | 'sel' | 'cl' | 'cv' | 'kl' | 'uni', { fam: string; size: number; w: number; ls: number; col: string; coloff?: string }> = {
  title: { fam: INTER, size: 13, w: 600, ls: 1.2, col: '#f20000' },
  sel: { fam: INTER, size: 12, w: 400, ls: 0.8, col: '#ffffff' },
  cl: { fam: INTER, size: 10, w: 500, ls: 1, col: '#a0a0a0' },
  cv: { fam: INTER, size: 11, w: 600, ls: 0.5, col: '#ffffff' },
  kl: { fam: INTER, size: 10, w: 500, ls: 1, col: '#a0a0a0', coloff: '#a0a0a0' },
  uni: { fam: INTER, size: 14, w: 600, ls: 0, col: '#ffffff' },
};
const OSC_TEXT_DEFAULT = JSON.parse(JSON.stringify(OSC_TEXT)) as typeof OSC_TEXT;
// colours the synth's own styles give these labels: a colour is written onto the element only when it differs from these
OSC_TEXT_DEFAULT.cl.col = '#8a8a8a'; OSC_TEXT_DEFAULT.kl.col = '#d8d8d8'; OSC_TEXT_DEFAULT.kl.coloff = '#848484';
/** dev hook for the prototype's font lab tuner: it hands over new values as an event, every box re-places its text */
if (typeof window !== 'undefined') {
  (window as unknown as { ruinOscText: unknown }).ruinOscText = { defaults: OSC_TEXT_DEFAULT, current: OSC_TEXT };
  window.addEventListener('ruin:osc-text', (e) => {
    const v = (e as CustomEvent<Partial<typeof OSC_TEXT>>).detail ?? {};
    for (const k of Object.keys(OSC_TEXT) as (keyof typeof OSC_TEXT)[]) if (v[k]) Object.assign(OSC_TEXT[k], v[k]);
  });
}
const U = UNIT * GRID_SCALE;
const GUTTER = 0.5 * U;
/** the padding inside every box, in units (owner's pick, 16 Dec: 1.25u, was 1.5u; the grid inside stays 24 x 16) */
const PAD = 1.25;
/** how far everything inside a box moves from where it sat with the old 1.5u padding (its positions are written for that) */
const PSH = PAD - 1.5;
/** the boxes' padding in units, for the other tabs (tab-look.ts) */
export const BOX_PAD = PAD;
const BOX_W = (24 + 2 * PAD) * U, BOX_H = (16 + 2 * PAD) * U;
const OLD_REGION_W = 1470 * F;
const REGION_W = 4 * BOX_W + 3 * GUTTER;
/** how much wider and taller the canvas got than the Grid Kid layout */
const DW = REGION_W - OLD_REGION_W;
const KX = REGION_W / OLD_REGION_W;
export const GRID_W = (1682 + 2 * OX) * F + DW;
/** the canvas ends at the keyboard panel's bottom edge (owner's second reference, 10 Dec) */
const HEAD_H = HEAD_U * U, BAR_Y = HEAD_H + 0.5 * U + 2 * BOX_H + GUTTER + 0.5 * U, KB_Y = BAR_Y + BAR_U * U + 0.5 * U;
export const GRID_H = KB_Y + KB_U * U;
const gr = (x: number, y: number, w: number, h: number): Rect => [(x + OX) * F, y * F, w * F, h * F];
const X0 = (108 + OX) * F, Y0 = HEAD_H + 0.5 * U;
const cell = (col: number, row: number): Rect => [X0 + col * (BOX_W + GUTTER), Y0 + row * (BOX_H + GUTTER), BOX_W, BOX_H];
/** the layout's boxes as the page uses them */
const BOX: Record<number, Rect> = {
  5: [gr(108 - WOOD_GAP - WOOD_W, 0, 0, 0)[0], 0, WOOD_W * F, GRID_H], 6: [gr(107, 0, 0, 0)[0], 0, 1470 * F + DW, HEAD_H], 9: [gr(1577 + WOOD_GAP, 0, 0, 0)[0] + DW, 0, WOOD_W * F, GRID_H],
  11: cell(0, 0), 12: cell(1, 0), 13: cell(2, 0), 14: cell(3, 0),
  15: cell(0, 1), 17: cell(1, 1), 37: cell(2, 1), 38: [cell(2, 1)[0] + PAD * U, cell(2, 1)[1] + PAD * U, 24 * U, 16 * U], 39: cell(3, 1),
  40: [gr(107, 0, 0, 0)[0], BAR_Y, 1470 * F + DW, BAR_U * U], 42: [gr(107, 0, 0, 0)[0], KB_Y, 1470 * F + DW, KB_U * U], 43: [gr(107, 0, 0, 0)[0], KB_Y, 223 * F, KB_U * U],
  44: [gr(340, 0, 0, 0)[0], KB_Y + PAD * U, gr(107, 0, 0, 0)[0] + 1470 * F + DW - PAD * U - gr(340, 0, 0, 0)[0], (KB_U - 2 * PAD) * U],
};
const PANELS = { osca: 11, oscb: 12, amp: 13, flt: 14, sub: 15, noise: 17, scope: 37, fenv: 39 } as const;
type PanelKey = keyof typeof PANELS;


// the power switch as a square (owner's pick, 4 Dec, from the look tests): off = an outlined rounded square,
// on = the same square with a filled square inside
const SVG_SQ_OFF = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black'><rect x='2' y='2' width='20' height='20' rx='4' stroke-width='1.6'/></svg>";
const SVG_SQ_ON = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black'><rect x='2' y='2' width='20' height='20' rx='4' stroke-width='1.6'/><rect x='7.5' y='7.5' width='9' height='9' rx='1.5' fill='black' stroke='none'/></svg>";

const SVG_CARET = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'><path d='M0.5 0.5H9.5L5 5.5Z' fill='black'/></svg>";

const d = (v: number): number => v / GRID_SCALE;
const d2 = (v: number): number => Math.round(v * 100) / 100;
const q = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode): T => {
  const e = root.querySelector<T>(sel);
  if (!e) throw new Error(`osc-grid: missing ${sel}`);
  return e;
};
const qo = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode): T | null => root.querySelector<T>(sel);
const qa = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode): T[] => [...root.querySelectorAll<T>(sel)];

/**
 * The owner's new look (10 Dec, references-ui/osc-new-look.png, his Photoshop of the OSC page): flat smooth
 * graphite boxes (no worn dust) with a faint lit edge and a soft shadow into the gaps, a #060606 backdrop and
 * header, the preset name in a dark pill, the titles larger and tighter in a light tint of the box colour, a
 * filled glowing square as the power switch, brighter labels, the "neo" dials (synth-view.ts) and a wider glow
 * on the prints. Sampled from the reference at its size (1 px there is about 1 CSS px here).
 */
const NEW_LOOK = `
/* the page: the corroded near-black painted for its size (paintSurrounds), seen through the boxes' gutters and the header */
.v2.v2.v2.v2 { background: #060606 !important; }
.v2.v2.v2.v2 .osc-page, .v2.v2.v2.v2 .v2-top { background: transparent !important; }
.v2.v2.v2.v2 .osc-page { --knob-style: neo !important; --knob-body: #454545; }
/* version 2 (owner's call, 10 Dec): the synth's own box colours back (--knob-accent: dials, titles and the
   print's line; --sq: the power square; --deep: a darker tone of it under the square and the dial's value),
   and the prototype's lines in the prints (--lines: proto: the neon tube, its tremor and grain, its glowing
   handles and fills; synth-view.ts). Version 1 (git tag osc-look-v1) had the picture's pastel tones and solid lines. */
.v2.v2.v2.v2 .osc-page, .v2.v2.v2.v2 .kb-strip { --neo: 1; }
.v2.v2.v2.v2 .osc-page { --lines: proto; }
.v2.v2.v2.v2 .box-osca { --knob-accent: var(--t-osca, #f20000); --line: var(--t-osca, #f20000); --deep: var(--t-osca-deep, #910000); --sq: var(--t-osca, #f20000); --led-lit: var(--t-osca-lit, #ff3a2a); }
.v2.v2.v2.v2 .box-oscb { --knob-accent: var(--t-oscb, #f23005); --line: var(--t-oscb, #f23005); --deep: var(--t-oscb-deep, #911d03); --sq: var(--t-oscb, #f23005); --led-lit: var(--t-oscb-lit, #ff5c2e); }
.v2.v2.v2.v2 .box-amp { --knob-accent: var(--t-amp, #129b82); --line: var(--t-amp, #129b82); --deep: var(--t-amp-deep, #0b5d4e); --sq: var(--t-amp, #129b82); --led-lit: var(--t-amp-lit, #2fe0bd); }
.v2.v2.v2.v2 .box-flt { --knob-accent: var(--t-filter, #5f64c8); --line: var(--t-filter, #5f64c8); --deep: var(--t-filter-deep, #393c78); --sq: var(--t-filter, #5f64c8); --led-lit: var(--t-filter-lit, #8c91ff); }
.v2.v2.v2.v2 .box-fenv { --knob-accent: var(--t-filter, #5f64c8); --line: var(--t-filter, #5f64c8); --deep: var(--t-filter-deep, #393c78); --sq: var(--t-filter, #5f64c8); --led-lit: var(--t-filter-lit, #8c91ff); }
.v2.v2.v2.v2 .box-sub { --knob-accent: var(--t-sub, #6c3a9c); --line: var(--t-sub, #6c3a9c); --deep: var(--t-sub-deep, #41235e); --sq: var(--t-sub, #6c3a9c); --led-lit: var(--t-sub-lit, #a866f0); }
.v2.v2.v2.v2 .box-noise { --knob-accent: var(--t-noise, #c09b6d); --line: var(--t-noise, #c09b6d); --deep: var(--t-noise-deep, #735d41); --sq: var(--t-noise, #c09b6d); --led-lit: var(--t-noise-lit, #f2cb92); }
.v2.v2.v2.v2 .box-scope { --line: #c8c8c8; --deep: #4a4a4a; }
/* the glow is drawn in the prints themselves */
.v2.v2.v2.v2 .osc-page .disp { filter: drop-shadow(0 0 18px color-mix(in srgb, var(--deep, #000) 38%, transparent)) !important; }
/* the filter's A B S N lights: lit = salmon in a dark red rim, off = a plain dark grey dot */
/* the small round lights (owner's pick, 10 Dec: option 6, frosted glass, glow level 2 of 10): drawn only with smooth
   gradients on a layer four times the light's size (a true circle at any size or position, no clipped corners): off a
   dark glass bead; on a soft highlight, a lit centre fading to the box's colour and a darker rim, a fine grain over the
   lens and a faint glow. Each in its box's colour; the filter's A / B / S / N in the colour of the source they route
   (OSC A, OSC B, SUB, NOISE); LEGATO and SYNC in OSC A's red. */
.v2.v2.v2.v2 .osc-page .gk-led .lamp, .v2.v2.v2.v2 .v2-bottom .led .lamp { position: relative !important; width: 7px !important; height: 7px !important; min-width: 7px !important; border-radius: 50% !important; background: none !important; border: 0 !important; box-shadow: none !important; overflow: visible !important; }
.v2.v2.v2.v2 .osc-page .gk-led .lamp::before, .v2.v2.v2.v2 .v2-bottom .led .lamp::before { content: ''; position: absolute; left: 50%; top: 50%; width: 28px; height: 28px; margin: -14px 0 0 -14px; pointer-events: none; background: radial-gradient(circle at calc(50% - 0.9px) calc(50% - 1.1px), rgba(255,255,255,0.2) 0, rgba(255,255,255,0.11) 0.588px, rgba(255,255,255,0) 1.4px), radial-gradient(circle at 50% 50%, #28282c 0, #1a1a1d 2px, #0e0e10 3.05px, rgba(0,0,0,0.75) 3.35px, transparent 3.8px); }
.v2.v2.v2.v2 .osc-page .gk-led.on .lamp::before, .v2.v2.v2.v2 .v2-bottom .led.on .lamp::before { background: radial-gradient(circle at calc(50% - 0.9px) calc(50% - 1.1px), rgba(255,255,255,0.7) 0, rgba(255,255,255,0.385) 0.756px, rgba(255,255,255,0) 1.8px), radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--lit) 70%, #fff) 0, var(--lit) 1.4px, var(--led) 2.6px, color-mix(in srgb, var(--led) 55%, #000) 3.35px, transparent 3.75px), radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--lit) 5.56%, transparent) 2.8px, color-mix(in srgb, var(--lit) 2.22%, transparent) 5.5px, color-mix(in srgb, var(--lit) 0.67%, transparent) 8.5px, transparent 12.5px); }
.v2.v2.v2.v2 .osc-page .gk-led .lamp::after, .v2.v2.v2.v2 .v2-bottom .led .lamp::after { content: ''; position: absolute; left: 50%; top: 50%; width: 8px; height: 8px; margin: -4px 0 0 -4px; pointer-events: none; background: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><filter id='n' x='0' y='0'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='64' height='64' filter='url(%23n)'/></svg>") 0 0/14px 14px; -webkit-mask: radial-gradient(circle at 50% 50%, #000 3px, transparent 3.5px); mask: radial-gradient(circle at 50% 50%, #000 3px, transparent 3.5px); mix-blend-mode: overlay; opacity: 0.75; }
.v2.v2.v2.v2 .osc-page .gk-led.route.on .lamp, .v2.v2.v2.v2 .v2-bottom .led.on .lamp { box-shadow: 0 0 3px 0.5px color-mix(in srgb, var(--lit) 8.89%, transparent), 0 0 9px 2px color-mix(in srgb, var(--lit) 5.56%, transparent) !important; }
.v2.v2.v2.v2 .osc-page .box-flt .gk-led.route-a { --led: var(--t-osca, #f20000); --lit: var(--t-osca-lit, #ff3a2a); }
.v2.v2.v2.v2 .osc-page .box-flt .gk-led.route-b { --led: var(--t-oscb, #f23005); --lit: var(--t-oscb-lit, #ff5c2e); }
.v2.v2.v2.v2 .osc-page .box-flt .gk-led.route-s { --led: var(--t-sub, #6c3a9c); --lit: var(--t-sub-lit, #a866f0); }
.v2.v2.v2.v2 .osc-page .box-flt .gk-led.route-n { --led: var(--t-noise, #c09b6d); --lit: var(--t-noise-lit, #f2cb92); }
.v2.v2.v2.v2 .osc-page .box-flt .gk-led.route.on .lbl, .v2.v2.v2.v2 .osc-page .box-flt .gk-led.route.on { color: #edebe7 !important; }
/* the boxes, the bar and the keyboard strip: smooth graphite, a 1 px lit edge, 5 px corners, a soft shadow
   (owner's call, 10 Dec, references-ui/osc-glow-ref.webp: all of it about 18 % darker than before) */
.v2.v2.v2.v2 .osc-page > .c, .v2.v2.v2.v2 .v2-bottom, .v2.v2.v2.v2 .kb-strip {
  background: linear-gradient(180deg, var(--t-panel-a, #131313) 0%, var(--t-panel-b, #111111) 100%) !important;
  border: 1px solid #1e1e1e !important; border-top-color: #1c1c1c !important;
  border-radius: 5px !important;
  box-shadow: 0 2px 2px -1px rgba(0,0,0,0.75) !important; }
.v2.v2.v2.v2 .v2-bottom { background: linear-gradient(180deg, var(--t-strip-a, #131313) 0%, var(--t-strip-b, #111111) 100%) !important; } /* (the colour tuner's boxes and strips) */
/* the keys: black keys with a lit left bevel, a dark line and a faint bevel on the right, a shadow cast right and down */
.v2.v2.v2.v2 .kb-keys .key.black:not(.down) { background: linear-gradient(180deg, #020202, #0c0c0c 70%, #0f0f0f 92%, #161616) !important;
  border: 0 !important; border-left: 2px solid #2b2b2b !important;
  box-shadow: inset -3px 0 0 #1f1f1f, inset -4px 0 0 #090909, 3px 3px 3px -1px rgba(0,0,0,0.75) !important; }
.v2.v2.v2.v2 .kb-side { background: none !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; } /* (owner's call, 17 Dec: the keyboard box looks like the other boxes, one surface) */
/* the scope: a lighter inset screen */
.v2.v2.v2.v2 .box-scope .scope-glass { background: #1c1c1c !important; border-radius: 3px !important; box-shadow: inset 0 0 0 1px #1a1a1a, inset 0 1px 4px rgba(0,0,0,0.25) !important; }
.v2.v2.v2.v2 .box-scope .scope-glass::after { background: none !important; }
/* the preset name in a dark pill with a faint edge */
.v2.v2.v2.v2 .v2-top .pre-sel::before { content: ''; position: absolute; z-index: -1; left: var(--pill-l, 49px); top: var(--pill-t, -3px); width: var(--pill-w, 341px); height: var(--pill-h, 33px); box-sizing: border-box;
  background: #151515; border: 1px solid #181818; border-radius: 5px; pointer-events: none; }
/* titles: larger, tighter, a light tint of the box colour */
.v2.v2.v2.v2 .osc-page .c.ob:not(.is-off) .c-title { color: var(--knob-accent) !important; text-shadow: 0 0 1px color-mix(in srgb, var(--deep, #000) 40%, #000), 0 0 2px color-mix(in srgb, var(--deep, #000) 25%, #000) !important; }
/* the white type sits in a thin dark halo */
.v2.v2.v2.v2 .osc-page .c.ob .gk-sel .sel-name { text-shadow: 0 0 1px #000, 0 0 2px rgba(0,0,0,0.8) !important; }
.v2.v2.v2.v2 .osc-page .c.ob .gk-sel .sel-name { color: #ffffff !important; }
/* the power switch (owner's pick, 10 Dec: option 2, backlit frosted, glow level 4 of 10): an 8 px square of frosted
   plastic lit from behind, brightest in the middle (a lit tone of the box's colour) and the box's colour towards its
   edges, a grain over it and a soft glow. Off: the same plastic unlit, a dark lens with a little of the colour in it. */
.v2.v2.v2.v2 .osc-page .gk-rpw::before { -webkit-mask: none !important; mask: none !important; inset: var(--sqy2, 3px) var(--sqi, 3px); translate: var(--sqx, 2px) var(--sqy, 0.3px); border-radius: 1.5px !important;
  background: radial-gradient(circle at 28% 26%, rgba(255,255,255,0.16) 0, transparent 2.2px), linear-gradient(160deg, color-mix(in srgb, var(--sq, var(--knob-accent)) 26%, #1d1d1f), color-mix(in srgb, var(--sq, var(--knob-accent)) 13%, #0a0a0b)) !important; box-shadow: inset 0 0 0 0.6px rgba(0,0,0,0.9) !important; }
.v2.v2.v2.v2 .osc-page .gk-rpw.on::before, .v2.v2.v2.v2 .osc-page .gk-rpw.gk-bar::before { background: radial-gradient(75% 75% at 50% 50%, color-mix(in srgb, var(--led-lit, var(--sq)) 60%, #fff) 0, var(--led-lit, var(--sq)) 40%, var(--sq, var(--knob-accent)) 85%, color-mix(in srgb, var(--sq, var(--knob-accent)) 70%, #000) 100%) !important;
  box-shadow: inset 0 0 0 0.6px color-mix(in srgb, var(--sq, var(--knob-accent)) 50%, #000), 0 0 3px 0.5px color-mix(in srgb, var(--led-lit, var(--sq)) 25.0%, transparent), 0 0 9px 2px color-mix(in srgb, var(--led-lit, var(--sq)) 15.0%, transparent) !important; }
.v2.v2.v2.v2 .osc-page .gk-rpw::after { content: ''; position: absolute; inset: var(--sqy2, 3px) var(--sqi, 3px); translate: var(--sqx, 2px) var(--sqy, 0.3px); border-radius: 1.5px; pointer-events: none; background: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><filter id='n' x='0' y='0'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='64' height='64' filter='url(%23n)'/></svg>") 0 0/10px 10px; mix-blend-mode: overlay; opacity: 0.8; }
/* labels: larger and brighter (the moved-off dials greyer) */
.v2.v2.v2.v2 .osc-page .c.ob .k-label { font-size: 9.2px !important; letter-spacing: 0.7px !important; font-weight: 600 !important; color: #d8d8d8 !important; }
.v2.v2.v2.v2 .osc-page .c.ob .k.off .k-label, .v2.v2.v2.v2 .osc-page .c.ob.is-off .k-label { color: #848484 !important; }
/* (each box's label tone as in the picture: the filter envelope's grey, AMP's a little dimmer, the bottom row brighter;
   the top row's labels 1 px higher, the bottom row's 1 px lower) */
.v2.v2.v2.v2 .osc-page .box-fenv.c.ob .k-label { color: #858585 !important; }
.v2.v2.v2.v2 .osc-page .box-amp.c.ob .k-label { color: #c6c6c6 !important; }
.v2.v2.v2.v2 .osc-page .box-sub.c.ob .k:not(.off) .k-label, .v2.v2.v2.v2 .osc-page .box-noise.c.ob .k:not(.off) .k-label { color: #e6e6e4 !important; }
.v2.v2.v2.v2 .osc-page :is(.box-osca, .box-oscb, .box-amp, .box-flt) .k:not(.uni-dial) .k-label { translate: 0 -1px; }
.v2.v2.v2.v2 .osc-page :is(.box-sub, .box-noise, .box-fenv) .k-label { translate: 0 1px; }
.v2.v2.v2.v2 .osc-page .c.ob .chip-label:not(.k-label) { color: #8a8a8a !important; }
.v2.v2.v2.v2 .osc-page .c.ob:not(.is-off) .chip-val { color: #ffffff !important; }
/* UNI's square: no block, a faint line above and below */
.v2.v2.v2.v2 .osc-page .k.uni-dial .chip, .v2.v2.v2.v2.gk .box-flt .envn-val, .v2.v2.v2.v2 .osc-page .box-flt .envn-val { box-shadow: none !important; border-radius: 0 !important; background: transparent !important; border-top: 1px solid #222222 !important; border-bottom: 1px solid #222222 !important; }
/* the header (owner's picture): the logo a soft orange in a dark red glow, the name without its colour fringe,
   the preset name bold with a dark halo, the sub-line and the tabs brighter */
.v2.v2.v2.v2 .v2-top .brand-name { translate: -0.5px 0; font-weight: 400 !important; color: #f1f3f2 !important; text-shadow: 0 0 5px rgba(255,255,255,0.32), 0 0 14px rgba(255,255,255,0.12) !important; }
.v2.v2.v2.v2 .v2-top .brand-sub { translate: -1px -0.5px; font-weight: 500 !important; font-size: 9.6px !important; letter-spacing: 6.2px !important; }
.v2.v2.v2.v2 .v2-top .pre-name .v2-name { font-weight: 700 !important; color: #ffffff !important; text-shadow: 0 0 2px rgba(0,0,0,0.9), 0 0 4px rgba(0,0,0,0.6) !important; font-size: 14px !important; }
.v2.v2.v2.v2 .v2-top .zoom { color: #a2a2a2 !important; font-size: 10.8px !important; }
.v2.v2.v2.v2 .osc-page .box-flt .envn:not(.on):not(:hover) .envn-val { color: #555555 !important; }
.v2.v2.v2.v2 .v2-bottom { --knob-body: #353535; --knob-style: neo !important; --knob-accent: var(--t-osca, #f20000); --deep: var(--t-osca-deep, #910000); }
.v2.v2.v2.v2 .v2-bottom .k-label { color: #d5d5d5 !important; }
.v2.v2.v2.v2 .v2-bottom .k-fm .k-label { font-weight: 700 !important; letter-spacing: 0.5px !important; }
.v2.v2.v2.v2 .kb-side .kb-w-label { color: #d5d5d5 !important; font-size: 10.4px !important; letter-spacing: 0.75px !important; }
/* the keyboard's side: OCTAVE, its row and TOUCH 2 px further right and bolder, the arrows larger, the wheel labels 1 px lower */
.v2.v2.v2.v2 .kb-side .kb-info { translate: 2px 0; }
.v2.v2.v2.v2 .kb-side .kb-label { font-weight: 700 !important; }
.v2.v2.v2.v2 .kb-side .kb-oct-btn { font-weight: 600 !important; font-size: 14px !important; }
.v2.v2.v2.v2 .kb-side .kb-oct .chip-val { font-size: 12px !important; letter-spacing: -0.2px !important; font-weight: 700 !important; font-variant-numeric: normal !important; translate: -2.5px 1.5px; text-shadow: 0 0 2px #000, 0 0 3px #000 !important; }
.v2.v2.v2.v2 .kb-side .kb-oct-btn:last-child { translate: -2px 0; }
.v2.v2.v2.v2 .kb-side .kb-w-label { font-weight: 700 !important; translate: 1px 1px; }
.v2.v2.v2.v2 .kb-side .kb-w + .kb-w .kb-w-label { translate: 2px 1px; }
.v2.v2.v2.v2 .kb-side .kb-touch { translate: 0 0.5px; }

.v2.v2.v2.v2 .v2-top .brand-sub { color: #a3a3a3 !important; }
.v2.v2.v2.v2 .v2-top .tab:not(.on) { color: #a2a2a2 !important; }
.v2.v2.v2.v2 .v2-bottom .seg:not(.on) { color: #bfc1c0 !important; }
/* the bar (owner's picture): MONO without its glow, the glide dot small and crisp, SYNC lit like the filter's lights,
   the off lights flat dark grey dots, ALL CONTROLS two thin light rings */
.v2.v2.v2.v2 .v2-bottom .seg.on { text-shadow: none !important; }
.v2.v2.v2.v2 .v2-bottom .glide-fill { box-shadow: none !important; }
.v2.v2.v2.v2 .v2-bottom .glide-fill::after { width: 6.5px !important; height: 6.5px !important; top: -2.75px !important; right: -3.25px !important; box-shadow: 0 0 3px rgba(255,255,255,0.35) !important; }
.v2.v2.v2.v2 .v2-bottom .led { --led: var(--t-osca, #f20000); --lit: var(--t-osca-lit, #ff3a2a); }
.v2.v2.v2.v2 .v2-bottom .gear-icon { width: 18px !important; height: 18px !important; translate: -0.5px 0.6px; border: 1px solid #c4c6c5 !important; box-shadow: 0 0 0 1px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(0,0,0,0.55) !important; }
.v2.v2.v2.v2 .v2-bottom .gear-icon::after { inset: 4.5px !important; border: 1px solid #bcbebd !important; background: transparent !important; box-shadow: 0 0 0 1px rgba(0,0,0,0.5) !important; }
.v2.v2.v2.v2.v2 { --ty: 'LT Inter', Inter, sans-serif; }
/* the type, as 8 styles (owner's call, 10 Dec): Inter everywhere but the logo (Space Grotesk); sizes 8 / 9 / 10 / 14 / 15 / 22 only;
   tracking by role, never by item; real weights 400 / 500 / 600; tabular figures on every value.
   1 logo and 2 logo sub: the brand rules at the bottom. */
/* 3 box title */
.v2.v2.v2.v2.v2 .osc-page .c-title { font: 600 10px/1 var(--ty) !important; letter-spacing: 0.08em !important; text-shadow: none !important; }
/* 4 value */
.v2.v2.v2.v2.v2 .chip-val, .v2.v2.v2.v2.v2 .envn-val, .v2.v2.v2.v2.v2 .glide-val, .v2.v2.v2.v2.v2 .ro-val, .v2.v2.v2.v2.v2 .kb-oct .chip-val { font: 500 12px/1 var(--ty) !important; letter-spacing: 0 !important; font-variant-numeric: tabular-nums !important; text-shadow: none !important; }
/* 5 control label (+ tabs, preset name) */
.v2.v2.v2.v2.v2 .k-label, .v2.v2.v2.v2.v2 .envn-label, .v2.v2.v2.v2.v2 .seg, .v2.v2.v2.v2.v2 .v2-bottom .led .lbl, .v2.v2.v2.v2.v2 .v2-bottom .led, .v2.v2.v2.v2.v2 .glide-label, .v2.v2.v2.v2.v2 .gear-label, .v2.v2.v2.v2.v2 .ro-label, .v2.v2.v2.v2.v2 .tab, .v2.v2.v2.v2.v2 .v2-name, .v2.v2.v2.v2.v2 .route .lbl, .v2.v2.v2.v2.v2 .route, .v2.v2.v2.v2.v2 .k-fm .k-label, .v2.v2.v2.v2.v2 .kb-w-label { font: 600 10px/1 var(--ty) !important; letter-spacing: 0.08em !important; text-transform: uppercase !important; text-shadow: none !important; }
.v2.v2.v2.v2.v2 .tab.on { text-shadow: 0 0 10px rgba(255,255,255,0.75), 0 0 2px rgba(255,255,255,0.9) !important; }
/* 6 dropdown */
.v2.v2.v2.v2.v2 .sel-name, .v2.v2.v2.v2.v2 .sel-name option { font: 600 10px/1 var(--ty) !important; letter-spacing: 0.08em !important; text-shadow: none !important; }
/* 7 micro label */
.v2.v2.v2.v2.v2 .ob-chips .chip-label, .v2.v2.v2.v2.v2 .gk-led:not(.route) .lbl, .v2.v2.v2.v2.v2 .kb-label { font: 500 8px/1 var(--ty) !important; letter-spacing: 0.18em !important; text-transform: uppercase !important; text-shadow: none !important; }
/* 8 key label, octave arrows */
.v2.v2.v2.v2.v2 .key .lbl { font: 500 9px/1 var(--ty) !important; letter-spacing: 0 !important; }
.v2.v2.v2.v2.v2 .kb-oct-btn { font: 500 12px/1 var(--ty) !important; }
/* logo stays Space Grotesk */
.v2.v2.v2.v2.v2 .brand-name { font: 400 22px/1 'LT Space', sans-serif !important; letter-spacing: 0.55em !important; }
.v2.v2.v2.v2.v2 .brand-sub { font: 500 8px/1 'LT Space', sans-serif !important; letter-spacing: 0.9em !important; }
`;

const CSS = `
/* the ENV number in UNI's square: a barely darker block with a faint line along its top */
.v2.gk .box-flt .envn-val, .v2 .box-flt .envn-val { background: rgba(0,0,0,0.16) !important; border: 0 !important; border-top: 1px solid rgba(255,255,255,0.043) !important; border-radius: 0 !important; box-sizing: border-box !important; }
.gk-led { display: flex !important; align-items: center !important; padding: 0 !important; margin: 0 !important; gap: 0 !important; white-space: nowrap !important; }
.gk-contents { display: contents !important; }
/* a knob the synth hides (the oscillator's other Shape knob) stays hidden */
.gk-contents[style*="display: none"] { display: none !important; }
/* the wave / type dropdown as in the mock: the word, 6 px, a 9 x 6 chevron, all on one centre line */
.gk-sel { background: transparent !important; border: 0 !important; }
.gk-sel .sel-name { padding: 0 ${d(15)}px 0 0 !important; text-overflow: clip !important; font-weight: 600 !important; letter-spacing: 0.08em !important; }
.c.ob:not(.is-off) .gk-sel .sel-name { color: #f2f2f4 !important; }
/* the Grimm look's type: Inter, labels semibold and bright, values larger */
.v2 .osc-page *, .v2 .v2-bottom *, .v2 .v2-top-right * { font-family: 'LT Inter', Inter, sans-serif !important; }
.v2 .osc-page .c.ob .k-label { font-size: 8px !important; font-weight: 500 !important; color: #b4b4b8 !important; letter-spacing: 1.55px !important; }
.v2 .wood::after { background: none !important; }
/* the Grimm look is the one from before the "Quiet" restyle: worn dust in the boxes, the film over the page, and the old box colours */
.v2.v2.v2 .film { display: none !important; }
/* the keys as in the screenshot: no shadow laid over them, each white key one straight ramp from the dark to near white */
.v2.v2.v2 .kb-keys::after { background: none !important; box-shadow: inset 0 10px 12px -8px rgba(0,0,0,0.9) !important; }
.v2.v2.v2 .kb-keys .key.white:not(.down) { background: linear-gradient(180deg, #040404 0%, #e2e2e0 95%, #dcdcda 97.5%, #8a8a88 100%) !important; }
.v2.v2.v2 .osc-page > .c, .v2.v2.v2 .v2-bottom { background: var(--grimm-panel) 0 0 / 100% 100% no-repeat, #0e0e0f !important; border: 1px solid rgba(255,255,255,0.03) !important; box-shadow: 0 1px 0 rgba(0,0,0,0.9) !important; }
.v2.v2.v2 .kb-side { background: var(--grimm-strip) 0 0 / 100% 100% no-repeat, #0e0e0f !important; border: 1px solid rgba(255,255,255,0.03) !important; box-shadow: 0 1px 0 rgba(0,0,0,0.9) !important; }
.v2.v2.v2 .v2-bottom { background: var(--grimm-bar) 0 0 / 100% 100% no-repeat, #0e0e0f !important; box-shadow: 0 10px 16px rgba(0,0,0,0.85) !important; }
/* each box casts a soft shadow into the gaps (the screenshot's gaps are darker than the backdrop) */
.v2.v2.v2 .osc-page > .c { box-shadow: 0 1px 0 rgba(0,0,0,0.9), 0 5px 7px -3px rgba(0,0,0,0.8) !important; }
/* behind the boxes: the screenshot's near-black, not black (the header bar stays black) */
.v2.v2.v2, .v2.v2.v2 .osc-page { background: #060606 !important; }
.v2.v2.v2 .kb-strip { background: #131314 !important; border: 1px solid rgba(255,255,255,0.03) !important; }
.v2.v2.v2 .osc-page { --knob-style: grimm !important; --knob-body: #454545; }
.v2.v2.v2 .ob-print::after { content: none !important; }
/* the polished mahogany cheeks (texture.ts grimmWood), the colour kept as it is */
.v2.v2.v2 .wood-l { background: var(--grimm-wood-l) 0 0 / 100% 100% no-repeat, #3f1b13 !important; }
.v2.v2.v2 .wood-r { background: var(--grimm-wood-r) 0 0 / 100% 100% no-repeat, #3f1b13 !important; }
.v2.v2.v2 .wood-l, .v2.v2.v2 .wood-r { filter: brightness(var(--t-wood-b, 1)); }
/* the boxes keep the synth's own colours (owner's call, 8 Dec: the new colours back): style.css's --c-red ... --c-sand */
.v2 .osc-page .c.ob .k.off .k-label, .v2 .osc-page .c.ob.is-off .k-label { color: #4a4a50 !important; }
.v2 .osc-page .k.uni-dial .chip-val { font-size: ${d(22)}px !important; font-weight: 400 !important; color: #f2f2f4 !important; }
.v2 .osc-page .envn-val { font-size: ${d(22)}px !important; font-weight: 400 !important; }
.v2 .osc-page .ob-chips .chip-val { font-weight: 500 !important; }
/* the bar's and the header's type as in the screenshot: bolder and tighter */
.v2.v2.v2 .v2-bottom .seg:not(.on) { color: #707074 !important; }
.v2.v2.v2 .v2-bottom .led:not(.on) { color: #cbcbcf !important; }
.v2.v2.v2 .v2-bottom .led.on, .v2.v2.v2 .v2-bottom .glide-label, .v2.v2.v2 .v2-bottom .glide-val, .v2.v2.v2 .v2-bottom .gear-label, .v2.v2.v2 .v2-bottom .ro-label, .v2.v2.v2 .v2-bottom .ro-val { color: #ffffff !important; }
.v2.v2.v2 .v2-bottom .seg, .v2.v2.v2 .v2-bottom .led, .v2.v2.v2 .v2-bottom .glide-label, .v2.v2.v2 .v2-bottom .glide-val, .v2.v2.v2 .v2-bottom .gear-label, .v2.v2.v2 .v2-bottom .ro-label, .v2.v2.v2 .v2-bottom .ro-val { font-weight: 600 !important; letter-spacing: 0.95px !important; }
.v2.v2.v2 .v2-top .v2-name { font-weight: 600 !important; letter-spacing: 2px !important; }
.v2.v2.v2 .v2-top .tab { font-size: 10.15px !important; letter-spacing: 0.2em !important; }
/* the keyboard's side panel type as in the screenshot: semibold and light */
.v2.v2.v2 .kb-side .kb-label, .v2.v2.v2 .kb-side .kb-w-label { font-weight: 600 !important; }
.v2.v2.v2 .kb-side .kb-w-label { color: #cbcbcf !important; }
.v2.v2.v2 .kb-side .kb-oct .chip-val { font-weight: 600 !important; color: #ffffff !important; }
.v2.v2.v2 .kb-side .kb-oct-btn { font-weight: 400 !important; color: #f4f4f6 !important; }
.v2.v2.v2 .kb-side .kb-oct { border: 0 !important; background: transparent !important; box-shadow: none !important; }
.v2.v2.v2 .kb-side .kb-touch-fill { background: #dcdcde !important; }
/* TOUCH: no track; the last note's velocity tick always shows (owner's call, 10 Dec), at full until a note is played */
.v2.v2.v2 .kb-side .kb-touch { background: transparent !important; }
.v2.v2.v2 .kb-side .kb-vel-tick { opacity: 0.8; }
.gk-sel::after { content: '' !important; position: absolute !important; left: auto !important; bottom: auto !important; right: 0 !important; top: 50% !important; width: ${d(9)}px !important; height: ${d(6)}px !important; margin: ${-d(3)}px 0 0 0 !important; padding: 0 !important; border: 0 !important; transform: none !important; background: #9a9aa0; -webkit-mask: url("data:image/svg+xml;utf8,${SVG_CARET}") center/100% 100% no-repeat; mask: url("data:image/svg+xml;utf8,${SVG_CARET}") center/100% 100% no-repeat; }
.c.ob:not(.is-off) .gk-sel::after { background: #d4d4d8; }
/* the header lights as in the mock: an 8 px dot, 6 px, the label at 11 px / 2 px */
.gk-led:not(.route) { gap: ${d(6)}px !important; }
/* the filter's A B S N: the letter 6.5 px after the light, as in the screenshot */
.gk-led.route { gap: ${d(6.5 * F)}px !important; }
.gk-led:not(.route) { --led: var(--knob-accent, #fff); --lit: var(--led-lit, var(--led)); }
.gk-led:not(.route) .lamp { flex: none !important; aspect-ratio: 1 !important; }
.c.ob:not(.is-off) .c-title { color: var(--knob-accent) !important; }
.c.ob .c-title { font-weight: 500 !important; }
.c.ob.is-off .c-title { color: #76767c !important; }
.c.ob .chip-label { color: #76767c !important; }
.c.ob:not(.is-off) .chip-val { color: #e4e4e8 !important; }
.c.ob.is-off .chip-val { color: #76767c !important; }
.gk-led:not(.route) .lbl { font-size: ${d(11)}px !important; letter-spacing: ${d(2)}px !important; }
.v2 .gk-rpw.gk-rpw.gk-rpw { box-sizing: border-box !important; border-radius: 0 !important; border: 0 !important; background: transparent !important; box-shadow: none !important; padding: 0 !important; margin: 0 !important; flex: none !important; order: 0 !important; opacity: 1 !important; transform: none !important; }
.v2 .gk-rpw.gk-rpw.gk-rpw .lamp { display: none !important; }
.gk-rpw::before { content: ''; position: absolute; inset: 0; background: #4a4a50; -webkit-mask: url("data:image/svg+xml;utf8,${SVG_SQ_OFF}") center/100% 100% no-repeat; mask: url("data:image/svg+xml;utf8,${SVG_SQ_OFF}") center/100% 100% no-repeat; }
.gk-rpw.on::before, .gk-rpw.gk-bar::before { background: var(--knob-accent, #fff); -webkit-mask-image: url("data:image/svg+xml;utf8,${SVG_SQ_ON}"); mask-image: url("data:image/svg+xml;utf8,${SVG_SQ_ON}"); }
${NEW_LOOK}
/* the unit layout: the dropdown's arrow, 6.3 x 4.2 px, on the middle of the row */
.v2.v2.v2.v2.v2 .osc-page .gk-sel::after { width: 8px !important; height: 5px !important; top: calc(var(--gk-chev-top, 3.9px) - 0.4px) !important; right: 0 !important; left: auto !important; margin: 0 !important; transform: none !important; translate: none !important; }
.v2.v2.v2.v2.v2 .osc-page .gk-sel .sel-name { padding: 0 !important; border-radius: 0 !important; overflow: visible !important; }
`;

export class OscGrid {
  active = false;
  /** called after the layout changed (the page fits the window again) */
  onChange: () => void = () => {};
  private styleEl: HTMLStyleElement | null = null;
  private saved = new Map<HTMLElement, string | null>();
  private added: [HTMLElement, string][] = [];
  private undo: (() => void)[] = [];
  private pageStyle: Record<string, string> = {};
  private paintTimer = 0;
  private paintedAt = 0;

  constructor(private readonly page: HTMLElement, private readonly osc: HTMLElement) {
    window.addEventListener('resize', () => { if (this.active) this.paintSurrounds(300); });
  }

  /**
   * The wood and the grime round the boxes (texture-rust.ts), painted for the size they are shown at, so a bigger
   * window or a sharper screen gets more detail, never a stretched picture; painted again when that size changes.
   * Kept once painted (texture-cache.ts); the first time they come in a moment after the page shows.
   */
  private paintSurrounds(wait = 30): void {
    clearTimeout(this.paintTimer);
    this.paintTimer = window.setTimeout(() => {
      if (!this.active) return;
      const W = GRID_W / F, H = GRID_H / F, dpr = window.devicePixelRatio || 1;
      const q = Math.round(((this.page.getBoundingClientRect().width * dpr) / W) * 8) / 8; // pixels per unit, in steps of 1/8
      if (q <= 0 || q === this.paintedAt) return;
      this.paintedAt = q;
      const wl = BOX[5][0] / F + WOOD_W, wr = BOX[9][0] / F;
      // under the boxes, the bar, the keyboard and the wood nobody sees it: painted plain there (6 units in from each edge)
      const hidden = [5, 9, 11, 12, 13, 14, 15, 17, 37, 39, 40, 42].map((i): [number, number, number, number] => {
        const [x, y, bw, bh] = BOX[i];
        return [x / F + 6, y / F + 6, bw / F - 12, bh / F - 12];
      });
      // the header's logo and name, preset bar and tabs stay clean, for reading (owner's call, 10 Dec): wear only in the
      // two stretches between them; measured on screen, in units
      const pr = this.page.getBoundingClientRect(), u = W / pr.width;
      const box = (sel: string, pad: number): [number, number, number, number] | null => {
        const e = qo(sel, this.page);
        if (!e) return null;
        const b = e.getBoundingClientRect();
        return [(b.left - pr.left) * u - pad, 0, (b.width) * u + 2 * pad, BOX[11][1] / F];
      };
      const x0 = BOX[6][0] / F, x1 = (BOX[6][0] + BOX[6][2]) / F, lg = box('.v2-logo', 4), br = box('.v2-brand', 8), ps = box('.pre-sel', 8), tb = box('.v2-top-right', 8);
      const clean: [number, number, number, number, number?][] = [];
      if (lg && br) clean.push([x0, 0, br[0] + br[2] - x0, lg[3]]);
      if (ps) clean.push(ps);
      if (tb) clean.push([tb[0], 0, x1 - tb[0], tb[3]]);
      // and none between or round the boxes, the bar and the keyboard (owner's call, 10 Dec): only beside them, by the wood
      clean.push([BOX[11][0] / F - 1, BOX[6][1] / F + BOX[6][3] / F, (BOX[14][0] + BOX[14][2] - BOX[11][0]) / F + 2, H, 1.5]);
      const jobs: (() => void)[] = (['l', 'r'] as const).map((side) => () => {
        const look = 'c'; // (owner's pick of three, 10 Dec: no light wear, an even grain)
        const url = cachedTexture(`rust-wood-${side}${look}:${WOOD_W}x907@${q}`, () => toDataURL(rustWoodPixels(WOOD_W, 907, q, side, side === 'l' ? 7 : 8, look)));
        const el = qo(`.wood-${side}`, this.page);
        if (el && this.active) { el.style.setProperty('background', `var(--t-wood-top, none) 0 0 / 100% 100% no-repeat, url(${url}) 0 0 / 100% 100% no-repeat, #2b130d`, 'important'); el.style.setProperty('background-blend-mode', 'var(--t-wood-bm, normal), normal, normal', 'important'); } // (the colour tuner's wood)
      });
      jobs.push(() => {
        const g = q;
        const url = cachedTexture(`grime:${W.toFixed(1)}x${H.toFixed(1)}@${g}:${clean.map((c) => c.map((v) => Math.round(v ?? 0)).join(',')).join(';')}`, () => toDataURL(grimePixels(W, H, g, 3, [[wl, 1], [wr, -1]], hidden, clean)));
        if (this.active) this.page.style.setProperty('background', `var(--t-bg-img, url(${url}) 0 0 / 100% 100% no-repeat), var(--t-bg, #060606)`, 'important'); // (the colour tuner's background: --t-bg, and --t-bg-img: none to drop the grain)
      });
      const run = (): void => { const j = jobs.shift(); if (!j) { this.page.dataset.surrounds = String(q); return; } j(); setTimeout(run, 0); };
      run();
    }, wait);
  }

  /** lay the OSC page out (again, if it already is) */
  enter(): void {
    if (this.active) this.restore();
    try {
      this.layout();
      this.bloom();
      this.active = true;
      this.paintSurrounds();
      // the page's own CSS changed (the old colours, the dial style): every dial and picture draws again with them
      requestAnimationFrame(() => window.dispatchEvent(new Event('ruin:repaint')));
    } catch (e) {
      console.warn('osc-grid: layout failed, back to the old look', e);
      this.restore();
      this.active = false;
    }
    this.onChange();
  }

  /** every touched element back to how it was */
  leave(): void {
    if (!this.active) return;
    this.restore();
    this.active = false;
    this.onChange();
    requestAnimationFrame(() => window.dispatchEvent(new Event('ruin:repaint')));
  }

  /**
   * The glow on the seven pictures (owner's picture, 10 Dec, references-ui/osc-glow-ref.webp): each picture gets a
   * canvas laid under it that holds the picture blurred twice, a tight bloom and a wide soft halo, screened onto the
   * box, with the sharp picture on top (fitted on the owner's picture: a Gaussian of 2 px at full strength and one of 8.8 px at 0.8, screen). Drawn at
   * the picture's own resolution with the browser's Gaussian blur (smooth, no blocks), only when the picture drew,
   * and kept inside its box. Where the browser has no canvas filter the pictures keep their own glow only.
   */
  private bloom(root: HTMLElement = this.osc): void {
    const PASSES: [number, number][] = [[2.0, 1.0], [8.8, 0.8]];
    const M = Math.ceil(8.8 * 3);
    const dirty = new Set<() => void>();
    let raf = 0;
    const flush = (): void => { raf = 0; for (const f of dirty) f(); dirty.clear(); };
    const mark = (f: () => void): void => { dirty.add(f); if (!raf) raf = requestAnimationFrame(flush); };
    for (const pr of qa('.ob-print', root)) {
      const src = qo('canvas.disp', pr) as HTMLCanvasElement | null;
      const sg = src?.getContext('2d');
      if (!src || !sg) continue;
      const bl = document.createElement('canvas');
      const bg = bl.getContext('2d');
      if (!bg || typeof bg.filter !== 'string') continue;
      bl.className = 'ob-bloom';
      // (none of the pictures' own canvas styling: no background, filter, border or shadow of theirs)
      for (const [k, v] of [['position', 'absolute'], ['pointer-events', 'none'], ['mix-blend-mode', 'screen'], ['background', 'none'], ['filter', 'none'], ['border', '0'], ['box-shadow', 'none'], ['padding', '0'], ['margin', '0'], ['opacity', '1'], ['transform', 'none']]) bl.style.setProperty(k, v, 'important');
      // under the picture: the glow lies beneath a sharp copy, so the lines and the drag points keep their edge
      // (the owner's Photoshop way: the layer twice, the glow only on the lower one)
      src.before(bl);
      if (getComputedStyle(src).position === 'static') { src.style.position = 'relative'; this.undo.push(() => { src.style.position = ''; }); }
      const draw = (): void => {
        const w = src.offsetWidth, h = src.offsetHeight, box = pr.offsetParent as HTMLElement | null;
        if (!w || !h) return;
        const dpr = src.width / w;
        // the halo stops at the box's inner edge
        const l = Math.max(0, Math.min(M, pr.offsetLeft + src.offsetLeft)), t = Math.max(0, Math.min(M, pr.offsetTop + src.offsetTop));
        const r = box ? Math.max(0, Math.min(M, box.clientWidth - pr.offsetLeft - src.offsetLeft - w)) : M;
        const b = box ? Math.max(0, Math.min(M, box.clientHeight - pr.offsetTop - src.offsetTop - h)) : M;
        Object.assign(bl.style, { left: `${src.offsetLeft - l}px`, top: `${src.offsetTop - t}px`, width: `${w + l + r}px`, height: `${h + t + b}px` });
        const bw = Math.round((w + l + r) * dpr), bh = Math.round((h + t + b) * dpr);
        if (bl.width !== bw || bl.height !== bh) { bl.width = bw; bl.height = bh; }
        bg.setTransform(1, 0, 0, 1, 0, 0);
        bg.globalCompositeOperation = 'source-over';
        bg.filter = 'none';
        bg.globalAlpha = 1;
        bg.clearRect(0, 0, bw, bh);
        bg.globalCompositeOperation = 'screen';
        for (const [sigma, k] of PASSES) {
          bg.filter = `blur(${sigma * dpr}px)`;
          bg.globalAlpha = k;
          bg.drawImage(src, l * dpr, t * dpr, w * dpr, h * dpr);
        }
        bg.filter = 'none';
      };
      // whatever draws on the picture marks its glow for the next frame
      const ms = ['clearRect', 'fill', 'stroke', 'fillRect', 'strokeRect', 'drawImage', 'putImageData', 'fillText', 'strokeText'] as const;
      const own = sg as unknown as Record<string, unknown>, proto = CanvasRenderingContext2D.prototype as unknown as Record<string, (...a: unknown[]) => unknown>;
      for (const m of ms) own[m] = function (this: CanvasRenderingContext2D, ...a: unknown[]) { mark(draw); return proto[m].apply(this, a); };
      mark(draw);
      const onResize = (): void => mark(draw);
      window.addEventListener('resize', onResize);
      this.undo.push(() => { for (const m of ms) delete own[m]; bl.remove(); window.removeEventListener('resize', onResize); dirty.delete(draw); });
    }
    this.undo.push(() => { if (raf) cancelAnimationFrame(raf); raf = 0; });
  }

  private layBox: ((p: HTMLElement, k: string, at?: [number, number]) => void) | null = null;
  private bloomed = new WeakSet<HTMLElement>();
  /**
   * The FX page in the OSC page's place (owner's call, 16 Dec: "the FX page in the style of the OSC page"): its eight
   * boxes on the OSC boxes' eight spots, each laid out exactly as an OSC box (the same unit grid, padding, power square,
   * title, dropdown, OCT / SEM / FIN, picture, 4-unit knobs and labels) and its pictures with the same glow. The page
   * must be at the OSC page's scale (12 px to the unit) with its top-left on OSC A's.
   */
  layFx(page: HTMLElement): boolean {
    if (!this.active || !this.layBox) return false;
    if (this.bloomed.has(page)) return true;   // laid out once per layout pass (its own fits follow the font lab and the dropdowns)
    const o = BOX[PANELS.osca], spots = Object.values(PANELS);
    qa(':scope > .c.ob', page).forEach((b, i) => {
      const r = BOX[spots[i]];
      if (r) this.layBox?.(b, b.classList.contains('box-hyper') ? 'fx-hyper' : 'fx', [Math.round(d(r[0])) - Math.round(d(o[0])), Math.round(d(r[1])) - Math.round(d(o[1]))]);
    });
    this.bloomed.add(page); this.bloom(page);
    return true;
  }

  private scope(): HTMLElement[] {
    const roots = [this.osc, ...['.v2-top', '.v2-bottom', '.kb-strip'].map((s) => q(s, this.page)), ...qa('.wood', this.page)];
    return [...roots, ...roots.flatMap((r) => qa('*', r))];
  }

  private restore(): void {
    for (const u of this.undo.reverse()) u();
    this.undo = [];
    this.layBox = null;
    this.bloomed = new WeakSet();
    for (const [el, c] of this.added) el.classList.remove(c);
    this.added = [];
    for (const [el, st] of this.saved) {
      if (st === null) el.removeAttribute('style');
      else el.setAttribute('style', st);
    }
    this.saved.clear();
    this.paintedAt = 0;
    for (const k of Object.keys(this.pageStyle)) this.page.style.setProperty(k, this.pageStyle[k]);
    this.pageStyle = {};
    this.styleEl?.remove();
    this.styleEl = null;
  }

  private ac(el: HTMLElement, ...cls: string[]): void {
    for (const c of cls) if (!el.classList.contains(c)) { el.classList.add(c); this.added.push([el, c]); }
  }

  /**
   * Every box on the unit grid (owner's call, 15 Dec; see UNIT above): the box is 27 x 19 units, 1.5 units of padding, a grid of 24 x 16.
   * Row 1: the on/off square (1 x 1), the title, a divider, the dropdown and its arrow, the chips against the right edge.
   * Rows 12-15: five columns of 4 units (the knobs fill their column exactly), row 16: their labels, the baseline on the grid's bottom.
   * The picture runs 1 unit in from each side of the grid, its middle on the middle of row 7.
   * Text is placed by its glyphs (a capital is exactly 1 unit tall in the title and the dropdown), measured with the font's own metrics.
   */
  private units(panels: Record<PanelKey, HTMLElement>): void {
    const u = UNIT;
    const imp = (el: HTMLElement, k: string, v: string): void => el.style.setProperty(k, v, 'important');
    const ctx = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
    const ink = document.createElement('canvas');
    const fits: (() => void)[] = [];
    type M = { A: number; D: number; lsb: number; rsb: number; w: number; cap: number };
    /** the metrics of `text` in the element's own font at size `fs` and spacing `ls` (px): ascent, descent, side bearings, advance, flat capital height */
    const measure = (el: HTMLElement, text: string, fs: number, ls: number): M => {
      const cs = getComputedStyle(el);
      ctx.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
      (ctx as unknown as { letterSpacing: string }).letterSpacing = '0px';
      const m0 = ctx.measureText(text);
      const cap = ctx.measureText('H').actualBoundingBoxAscent;
      (ctx as unknown as { letterSpacing: string }).letterSpacing = `${ls}px`;
      const w = ctx.measureText(text).width;
      // the side bearings from the drawn ink (the bounding box the browser reports is not exact): the text drawn 8 times larger, its alpha read
      const S = 8, pad = 24, cw = Math.ceil(w * S) + 2 * pad, ch = Math.ceil(fs * S * 2);
      ink.width = cw; ink.height = ch;
      const g = ink.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
      g.clearRect(0, 0, cw, ch); g.font = `${cs.fontWeight} ${fs * S}px ${cs.fontFamily}`; g.fillStyle = '#000';
      (g as unknown as { letterSpacing: string }).letterSpacing = `${ls * S}px`;
      g.textBaseline = 'alphabetic'; g.fillText(text, pad, ch / 2);
      const dat = g.getImageData(0, 0, cw, ch).data;
      let x0 = cw, x1 = -1;
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (dat[(y * cw + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
      const lsb = x1 < 0 ? 0 : (x0 - pad) / S, inkW = x1 < 0 ? w : (x1 + 1 - x0) / S;
      return { A: m0.fontBoundingBoxAscent, D: m0.fontBoundingBoxDescent, lsb, rsb: w - ls - lsb - inkW, w, cap };
    };
    const capRatio = (el: HTMLElement): number => {
      const cs = getComputedStyle(el);
      ctx.font = `${cs.fontWeight} 100px ${cs.fontFamily}`;
      return ctx.measureText('H').actualBoundingBoxAscent / 100;
    };
    /** where the browser really puts the baseline in a line box of height lh (it rounds the font's ascent and descent itself) */
    const baselineOf = (host: HTMLElement, fam: string, w: string, fs: number, ls: number, lh: number): number => {
      const t = document.createElement('div'); t.textContent = 'Hxg';
      Object.assign(t.style, { position: 'absolute', visibility: 'hidden', left: '0px', top: '0px', whiteSpace: 'nowrap', fontFamily: fam, fontWeight: w, fontSize: `${fs}px`, letterSpacing: `${ls}px`, lineHeight: `${lh}px`, padding: '0', margin: '0', textTransform: 'none' });
      const sp = document.createElement('span'); sp.style.cssText = 'display:inline-block;width:0;height:0'; t.appendChild(sp); host.appendChild(t);
      const ruler = document.createElement('div'); ruler.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0;width:1px;height:100px'; host.appendChild(ruler);
      const a = t.getBoundingClientRect(), b = sp.getBoundingClientRect(), k = ruler.getBoundingClientRect().height / 100 || 1; t.remove(); ruler.remove();
      return Math.round(((b.bottom - a.top) / k) * 100) / 100;
    };
    /** a select centres its text in its box using the font's own line height */
    const selectBaseline = (host: HTMLElement, fam: string, w: string, fs: number, ls: number, boxH: number): number => {
      const t = document.createElement('div'); t.textContent = 'Hxg';
      Object.assign(t.style, { position: 'absolute', visibility: 'hidden', left: '0px', top: '0px', whiteSpace: 'nowrap', fontFamily: fam, fontWeight: w, fontSize: `${fs}px`, letterSpacing: `${ls}px`, lineHeight: 'normal', padding: '0', margin: '0', textTransform: 'none' });
      const sp = document.createElement('span'); sp.style.cssText = 'display:inline-block;width:0;height:0'; t.appendChild(sp); host.appendChild(t);
      const ruler = document.createElement('div'); ruler.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0;width:1px;height:100px'; host.appendChild(ruler);
      const a = t.getBoundingClientRect(), b = sp.getBoundingClientRect(), k = ruler.getBoundingClientRect().height / 100 || 1; t.remove(); ruler.remove();
      return Math.floor(Math.round(((boxH - a.height / k) / 2 + (b.bottom - a.top) / k) * 100) / 100);   // the select snaps it down to a whole pixel
    };
    /** a colour from the font lab, only where it differs from the synth's own (the rest keeps its stylesheet, dim states included) */
    const mine = new WeakSet<HTMLElement>();
    const tint = (el: HTMLElement, c: string, def: string): void => {
      if (c.toLowerCase() !== def.toLowerCase()) { imp0(el, 'color', c); mine.add(el); }
      else if (mine.has(el)) { el.style.removeProperty('color'); mine.delete(el); }
    };
    const imp0 = (el: HTMLElement, k: string, v: string): void => el.style.setProperty(k, v, 'important');
    const dimOf = new WeakMap<HTMLElement, boolean>();
    const isDim = (el: HTMLElement): boolean => {
      if (!mine.has(el)) { const m = /\d+/g, n = (getComputedStyle(el).color.match(m) ?? ['255']).map(Number); dimOf.set(el, Math.max(n[0], n[1], n[2]) < 175); }
      return dimOf.get(el) ?? false;
    };
    const textOf = (el: HTMLElement): string => {
      const t = el instanceof HTMLSelectElement ? el.selectedOptions[0]?.textContent ?? '' : el.textContent ?? '';
      return getComputedStyle(el).textTransform === 'uppercase' ? t.trim().toUpperCase() : t.trim();
    };
    /** one box on the unit grid: an OSC box (k its key) or, with `at`, an FX box (k 'fx' or 'fx-hyper') placed at that spot */
    const layPanel = (p: HTMLElement, k: string, at?: [number, number]): void => {
      for (const side of ['left', 'right', 'top', 'bottom']) imp(p, `border-${side}-width`, '1px');
      const [bx, by] = at ?? [Math.round(d(BOX[PANELS[k as PanelKey]][0])), Math.round(d(BOX[PANELS[k as PanelKey]][1]))];
      Object.assign(p.style, { position: 'absolute', left: `${bx}px`, top: `${by}px`, width: `${(24 + 2 * PAD) * u}px`, height: `${(16 + 2 * PAD) * u}px`, boxSizing: 'border-box', overflow: 'visible' });
      if (at) {
        // the classes the OSC boxes get from the old layout pass: the header's parts in the box, the power square, the dropdown
        const hd = qo('.ob-head', p); if (hd) this.ac(hd, 'gk-contents');
        const pw0 = qo(':scope > .ob-head > .power', p); if (pw0) this.ac(pw0, 'gk-rpw');
        const s0 = qo(':scope > .ob-head > .sel', p); if (s0) this.ac(s0, 'gk-sel');
      }
      const cl = p.clientLeft, ct = p.clientTop;
      /** a box in units from the box's top-left corner (outer edge) */
      const pos = (el: HTMLElement, x: number, y: number, w: number | null, h: number | null): void => {
        imp(el, 'position', 'absolute'); imp(el, 'margin', '0'); imp(el, 'box-sizing', 'border-box'); imp(el, 'right', 'auto'); imp(el, 'bottom', 'auto');
        imp(el, 'translate', 'none'); imp(el, 'transform', 'none'); imp(el, 'left', `${(x + PSH) * u - cl}px`); imp(el, 'top', `${(y + PSH) * u - ct}px`);
        if (w != null) imp(el, 'width', `${w * u}px`);
        if (h != null) imp(el, 'height', `${h * u}px`);
      };
      const px = (el: HTMLElement, x: number, y: number, w: number | null, h: number | null): void => { // same, in px
        imp(el, 'position', 'absolute'); imp(el, 'margin', '0'); imp(el, 'box-sizing', 'border-box'); imp(el, 'right', 'auto'); imp(el, 'bottom', 'auto');
        imp(el, 'translate', 'none'); imp(el, 'transform', 'none'); imp(el, 'left', `${x + PSH * u - cl}px`); imp(el, 'top', `${y + PSH * u - ct}px`);
        if (w != null) imp(el, 'width', `${w}px`);
        if (h != null) imp(el, 'height', `${h}px`);
      };
      /** a text line: ink left at x (box px), the baseline on y (box px); a one-unit line box */
      const line = (el: HTMLElement, o: { fs?: number; ls?: number; w?: number; fam?: string; x: number; base: number; mid?: number; cap1?: boolean; right?: boolean; center?: [number, number] }): { inkL: number; inkR: number; fs: number } => {
        if (o.fam) imp(el, 'font-family', o.fam);
        if (o.w) imp(el, 'font-weight', String(o.w));
        let fs = o.fs ?? parseFloat(getComputedStyle(el).fontSize);
        if (o.cap1) fs = u / capRatio(el);
        const ls = o.ls ?? 0;
        imp(el, 'font-size', `${fs}px`); imp(el, 'letter-spacing', `${ls}px`); imp(el, 'line-height', `${u}px`);
        const m = measure(el, textOf(el), fs, ls);
        const inkW = m.w - ls - m.lsb - m.rsb;
        let x = o.x - m.lsb;                                  // ink left on o.x
        if (o.right) x = o.x - inkW - m.lsb;                  // ink right on o.x
        if (o.center) x = (o.center[0] + o.center[1]) / 2 - inkW / 2 - m.lsb; // ink centred between the two
        const cs0 = getComputedStyle(el);
        const bl = el instanceof HTMLSelectElement ? selectBaseline(p, cs0.fontFamily, cs0.fontWeight, fs, ls, u) : baselineOf(p, cs0.fontFamily, cs0.fontWeight, fs, ls, u);   // baseline below the top of a one-unit line box
        const base = o.mid != null ? o.mid + m.cap / 2 : o.base;   // mid: the middle of the capitals on that line
        px(el, x, base - bl, null, u);
        // text snaps to whole layout pixels with left / top: the whole part there, the rest as a translate
        { const X = x + PSH * u - cl, Y = base - bl + PSH * u - ct, X0 = Math.round(X), Y0 = Math.round(Y); imp(el, 'left', `${X0}px`); imp(el, 'top', `${Y0}px`); imp(el, 'translate', `${X - X0}px ${Y - Y0}px`); }
        imp(el, 'display', 'block'); imp(el, 'white-space', 'nowrap'); imp(el, 'width', 'auto'); imp(el, 'padding', '0'); imp(el, 'text-align', 'left');
        return { inkL: x + m.lsb, inkR: x + m.lsb + inkW, fs };
      };
      const T0 = 1.5 * u, ROW1_BASE = 2.5 * u, GRID_BOTTOM = 17.5 * u, RIGHT = 25.5 * u;
      const colX = (c: number): number => (1.5 + 5 * c) * u;
      // --- the scope: no header, no padding, the picture fills the box
      if (k === 'scope') { const g = q('.scope-glass', p); pos(g, 0.75 - PSH, 0.75 - PSH, 25.5 + 2 * PSH, 17.5 + 2 * PSH); /* the scope has no padding: the screen fills the box with the thin border it had before */ const c = qo('canvas', g); if (c) { Object.assign(c.style, { width: '100%', height: '100%', transform: 'none' }); } return; }
      // --- row 1: power, title, divider, dropdown + arrow
      const head = q('.ob-head', p);
      const pw = qo('.ob-head > .power, .ob-head > .ob-bar', p);
      if (pw) { pos(pw, 1.5, 1.5, 1, 1); for (const v of ['--sqi', '--sqy2', '--sqx', '--sqy']) pw.style.setProperty(v, '0px'); }
      const ttl = q('.c-title', head);
      const selWrap = qo('.sel', head), sn = selWrap ? qo<HTMLSelectElement>('select', selWrap) : null;
      let dvd: HTMLElement | null = null;
      if (sn) { dvd = document.createElement('div'); dvd.className = 'gk-dvd'; head.append(dvd); this.undo.push(() => dvd?.remove()); }
      const headFit = (): void => {
        const T = OSC_TEXT, D0 = OSC_TEXT_DEFAULT; tint(ttl, T.title.col, D0.title.col); const t = line(ttl, { fam: T.title.fam, w: T.title.w, fs: T.title.size, ls: T.title.ls, x: 3 * u, base: ROW1_BASE, mid: T0 + u / 2 });
        if (selWrap && sn && dvd) {
          const dx = t.inkR + 0.5 * u;
          Object.assign(dvd.style, { position: 'absolute', left: `${dx + PSH * u - cl}px`, top: `${T0 + PSH * u - ct}px`, width: '1px', height: `${u}px`, background: '#373737', pointerEvents: 'none' });
          imp(selWrap, 'overflow', 'visible'); imp(selWrap, 'border-radius', '0'); imp(selWrap, 'padding', '0');
          imp(sn, 'padding', '0'); imp(sn, 'text-indent', '0'); imp(sn, 'border-radius', '0'); imp(sn, 'overflow', 'visible'); imp(sn, 'text-overflow', 'clip'); imp(sn, 'height', `${u}px`); imp(sn, 'width', '100%'); imp(sn, 'text-align', 'left'); imp(sn, 'margin', '0');
          tint(sn, T.sel.col, D0.sel.col); const txt = line(sn, { fam: T.sel.fam, w: T.sel.w, fs: T.sel.size, ls: T.sel.ls, x: dx + 1 + 0.5 * u, base: ROW1_BASE, mid: T0 + u / 2 });
          // line() put the select itself; the wrapper takes its place and the arrow goes half a unit after the ink
          const left = parseFloat(sn.style.left) + cl - PSH * u, w = txt.inkR + 0.5 * u + 6.3 - left;
          const topY = parseFloat(sn.style.top) + ct - PSH * u;   // where line() put the select: its text baseline sits on the grid line
          px(selWrap, left, topY, w, u); imp(selWrap, 'display', 'block');
          imp(sn, 'left', '0px'); imp(sn, 'top', '0px'); imp(sn, 'position', 'absolute'); imp(sn, 'width', `${w}px`);
          // the text keeps the ink left on the grid: the select's own left is the wrapper's left
          const cs = getComputedStyle(sn);
          void cs;
          selWrap.style.setProperty('--gk-chev-top', `${T0 + (u - 4.2) / 2 - topY}px`);
        }
      };
      fits.push(headFit);
      // --- chips (OCT SEM FIN): label over value, the last label's ink on the grid's right edge, one unit between them
      const chips = qo('.ob-chips', head);
      const chipFit = (): void => {
        if (!chips) return;
        const cs = qa('.chip', chips);
        if (!cs.length) return;
        // the container is only an anchor on the box's corner; each chip is placed by the ink of its label
        for (const [k2, v2] of [['position', 'absolute'], ['left', `${PSH * u - cl}px`], ['top', `${PSH * u - ct}px`], ['width', '0px'], ['height', '0px'], ['margin', '0'], ['translate', 'none'], ['transform', 'none'], ['right', 'auto'], ['bottom', 'auto'], ['overflow', 'visible'], ['pointer-events', 'none']]) imp(chips, k2, v2);
        const T2 = OSC_TEXT, D2 = OSC_TEXT_DEFAULT, LS = T2.cl.ls, LFS = T2.cl.size, VFS = T2.cv.size, VLS = T2.cv.ls;
        const items = cs.map((c) => ({ c, l: q('.chip-label', c), v: q('.chip-val', c) }));
        for (const it of items) {
          imp(it.l, 'font-family', T2.cl.fam); imp(it.l, 'font-weight', String(T2.cl.w)); imp(it.l, 'font-size', `${LFS}px`); imp(it.l, 'letter-spacing', `${LS}px`); imp(it.l, 'line-height', '1'); imp(it.l, 'margin', '0'); imp(it.l, 'padding', '0');
          imp(it.v, 'font-family', T2.cv.fam); imp(it.v, 'font-weight', String(T2.cv.w)); imp(it.v, 'font-size', `${VFS}px`); imp(it.v, 'letter-spacing', `${VLS}px`); imp(it.v, 'line-height', '1'); imp(it.v, 'margin', '0'); imp(it.v, 'padding', '0');
        }
        for (const it of items) { tint(it.l, T2.cl.col, D2.cl.col); tint(it.v, T2.cv.col, D2.cv.col); }
        const ms = items.map((it) => ({ l: measure(it.l, textOf(it.l), LFS, LS), v: measure(it.v, textOf(it.v), VFS, VLS) }));
        const capTop = baselineOf(p, T2.cl.fam, String(T2.cl.w), LFS, LS, LFS) - ms[0].l.cap;   // the cap top below the top of the label's line box
        // from the right: the last label's ink on the grid's right edge, the ink of each label one unit from the next
        let inkR = RIGHT;
        for (let i = items.length - 1; i >= 0; i--) {
          const m = ms[i], wc = Math.max(m.l.w, m.v.w), off = (wc - m.l.w) / 2;
          const left = inkR - off - m.l.w + LS + m.l.rsb;
          Object.assign(items[i].c.style, { position: 'absolute', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', padding: '0', whiteSpace: 'nowrap', pointerEvents: 'auto', flex: 'none' });
          for (const [k2, v2] of [['gap', '4.9px'], ['border', '0'], ['background', 'transparent'], ['margin', '0'], ['width', `${wc}px`], ['height', 'auto'], ['left', `${left}px`], ['top', `${T0 - capTop}px`], ['translate', 'none']]) imp(items[i].c, k2, v2);
          inkR = left + off + m.l.lsb - u;
        }
      };
      fits.push(chipFit);
      // --- PITCH in REPITCH: MIDI COMPENSATE in the knobs' place (owner's design, 22 Dec). Its OCT and SEM take the header
      // chips' columns exactly (a hidden FIN keeps the third), their values on the knob labels' line; the caption's ink on
      // the title's, its labels' line; LINK under the caption, on the values' line.
      const midi = qo('.midi-comp', p);
      const midiFit = (): void => {
        if (!midi || !chips) return;
        this.ac(midi, 'gk-contents');
        const left = q('.midi-comp-left', midi); this.ac(left, 'gk-contents');
        const mc = q('.ob-chips', midi);
        for (const [k2, v2] of [['position', 'absolute'], ['left', `${PSH * u - cl}px`], ['top', `${PSH * u - ct}px`], ['width', '0px'], ['height', '0px'], ['margin', '0'], ['translate', 'none'], ['transform', 'none'], ['right', 'auto'], ['bottom', 'auto'], ['overflow', 'visible'], ['pointer-events', 'none'], ['display', 'block']]) imp(mc, k2, v2);
        const T2 = OSC_TEXT, LFS = T2.cl.size, VFS = T2.cv.size;
        const bLab = baselineOf(p, T2.cl.fam, String(T2.cl.w), LFS, T2.cl.ls, LFS), bVal = baselineOf(p, T2.cv.fam, String(T2.cv.w), VFS, T2.cv.ls, VFS);
        const top = GRID_BOTTOM - bVal - 4.9 - LFS;      // the value's baseline on the knob labels' line
        const hs = qa('.chip', chips), ms = qa('.chip', mc);
        ms.forEach((c, i) => {
          const hc = hs[i]; if (!hc) return;
          for (const sel of ['.chip-label', '.chip-val']) {
            const from = q(sel, hc), to = q(sel, c);
            for (const k2 of ['font-family', 'font-weight', 'font-size', 'letter-spacing', 'line-height', 'margin', 'padding']) imp(to, k2, from.style.getPropertyValue(k2));
          }
          Object.assign(c.style, { position: 'absolute', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', padding: '0', whiteSpace: 'nowrap', pointerEvents: c.style.visibility === 'hidden' ? 'none' : 'auto', flex: 'none' });
          for (const [k2, v2] of [['gap', '4.9px'], ['border', '0'], ['background', 'transparent'], ['margin', '0'], ['width', hc.style.getPropertyValue('width')], ['height', 'auto'], ['left', hc.style.getPropertyValue('left')], ['top', `${top}px`], ['translate', 'none']]) imp(c, k2, v2);
        });
        const cap = q('.midi-comp-label', midi);
        line(cap, { fam: T2.cl.fam, w: T2.cl.w, fs: T2.cl.size, ls: T2.cl.ls, x: 3 * u, base: top + bLab });
        const link = q('.midi-link', midi);
        Object.assign(link.style, { position: 'absolute', width: 'auto', height: 'auto', margin: '0', display: 'flex', alignItems: 'center', whiteSpace: 'nowrap', translate: 'none' });
        const valMid = GRID_BOTTOM - VFS * 0.36;          // the middle of the values' capitals
        link.style.left = `${3 * u - 1 + PSH * u - cl}px`; link.style.top = `${valMid - link.offsetHeight / 2 + PSH * u - ct}px`;
      };
      fits.push(midiFit);
      // --- the picture: 1 unit in from each side of the grid, its middle on the middle of row 7
      const pr = qo('.ob-print', p);
      if (pr) { pos(pr, 2.5, 8 - 3.75, 22, 7.5); imp(pr, 'padding', '0'); imp(pr, 'display', 'block'); const c = qo('canvas.disp', pr); if (c) Object.assign(c.style, { width: '100%', height: '100%', position: 'static', display: 'block' }); }
      // --- the knobs and their labels
      const dials = qo('.ob-dials', p);
      const kLabel = (lab: HTMLElement, col: number): void => {
        line(lab, { fam: OSC_TEXT.kl.fam, w: OSC_TEXT.kl.w, fs: OSC_TEXT.kl.size, ls: OSC_TEXT.kl.ls, x: 0, base: GRID_BOTTOM, center: [colX(col), colX(col) + 4 * u] });
        imp(lab, 'padding', '0');
        const kc = isDim(lab) ? (OSC_TEXT.kl.coloff ?? OSC_TEXT.kl.col) : OSC_TEXT.kl.col, kd = isDim(lab) ? (OSC_TEXT_DEFAULT.kl.coloff ?? OSC_TEXT_DEFAULT.kl.col) : OSC_TEXT_DEFAULT.kl.col;
        tint(lab, kc, kd);
      };
      const labFits: (() => void)[] = [];
      const knobCol = (kk: HTMLElement, col: number): void => {
        this.ac(kk, 'gk-contents');
        const cv = q('canvas.knob', kk); pos(cv, 1.5 + 5 * col, 12.5, 4, 4); imp(cv, 'width', `${4 * u}px`); imp(cv, 'height', `${4 * u}px`);
        const lab = q('.k-label', kk); labFits.push(() => kLabel(lab, col));
        const v = qo('.k-val', kk); if (v) v.style.display = 'none';
      };
      if (dials) this.ac(dials, 'gk-contents');
      const ks = qa('.ob-dials > .k.k-lg', p).filter((e) => (qo('canvas.knob', e)?.getBoundingClientRect().width ?? 0) > 0).filter((e) => qo('.k-label', e)?.textContent?.trim().toLowerCase() !== 'tone' || k !== 'noise');
      // a block (a number, lights) in the first column of knobs: 4 x 4 units with its label under it
      const block = (el: HTMLElement, col: number): void => { pos(el, 1.5 + 5 * col, 12.5, 4, 5); imp(el, 'display', 'block'); imp(el, 'padding', '0'); imp(el, 'min-width', '0'); imp(el, 'max-width', 'none'); imp(el, 'flex', 'none'); imp(el, 'overflow', 'visible'); };
      const numberBlock = (host: HTMLElement, chip: HTMLElement, lab: HTMLElement, col: number): void => {
        block(host, col);
        for (const nv of qa('.chip-val, .envn-val', host)) { imp(nv, 'font-family', OSC_TEXT.uni.fam); imp(nv, 'font-size', `${OSC_TEXT.uni.size}px`); imp(nv, 'font-weight', String(OSC_TEXT.uni.w)); imp(nv, 'letter-spacing', `${OSC_TEXT.uni.ls}px`); }
        if (host.matches('.envn, .uni-dial') && chip.matches('.envn-val, .chip-val')) { imp(chip, 'font-family', OSC_TEXT.uni.fam); imp(chip, 'font-size', `${OSC_TEXT.uni.size}px`); imp(chip, 'font-weight', String(OSC_TEXT.uni.w)); imp(chip, 'letter-spacing', `${OSC_TEXT.uni.ls}px`); }
        for (const [kk, vv] of [['display', 'flex'], ['align-items', 'center'], ['justify-content', 'center'], ['padding', '0'], ['margin', '0'], ['box-sizing', 'border-box']]) imp(chip, kk, vv);
        imp(chip, 'position', 'absolute'); imp(chip, 'left', '0px'); imp(chip, 'top', '0px'); imp(chip, 'width', `${4 * u}px`); imp(chip, 'height', `${4 * u}px`);
        const numFit = (): void => {
          const U2 = OSC_TEXT.uni;
          for (const nv of new Set([...qa('.chip-val, .envn-val', host), chip])) { imp(nv, 'font-family', U2.fam); imp(nv, 'font-size', `${U2.size}px`); imp(nv, 'font-weight', String(U2.w)); imp(nv, 'letter-spacing', `${U2.ls}px`); tint(nv, U2.col, OSC_TEXT_DEFAULT.uni.col); }
        };
        labFits.push(numFit);
        // the label out of the block and onto the box itself, so its position is the box's
        const home = lab.parentElement, next = lab.nextSibling;
        p.appendChild(lab); this.undo.push(() => { home?.insertBefore(lab, next); });
        this.ac(lab, 'k-label');
        labFits.push(() => kLabel(lab, col));
      };
      if (k === 'osca' || k === 'oscb') {
        const uni = q('.k.uni-dial', p); const chip = q('.chip', uni);
        numberBlock(uni, chip, q('.chip-label', uni), 0);
        // the two Shape knobs (pulse width, wavetable position) share one column: the synth shows the one the wave needs
        const all = qa('.ob-dials > .k.k-lg', p); let col = 0, lastShape = false;
        for (const kk of all) { const isShape = qo('.k-label', kk)?.textContent?.trim().toLowerCase() === 'shape'; if (!(isShape && lastShape)) col++; lastShape = isShape; knobCol(kk, col); }
      } else if (k === 'amp' || k === 'fenv') {
        ks.forEach((kk, i) => knobCol(kk, i + 0.5));   // the four knobs in the middle of the box: one unit between them
      } else if (k === 'flt') {
        const routes = qo('.ob-routes', p); if (routes) this.ac(routes, 'gk-contents');
        const es = qo('.envn-stack', p); if (es) this.ac(es, 'gk-contents');
        const en = q('.envn:not(.envn-row)', p);
        numberBlock(en, q('.envn-val', en), q('.envn-label', en), 1);
        ks.forEach((kk, i) => knobCol(kk, i + 2));
      } else if (k === 'sub') {
        ks.forEach((kk, i) => knobCol(kk, 1.5 + i));   // CLIP and LEVEL in the middle of the box, one unit between them
      } else if (k === 'noise') {
        ks.forEach((kk, i) => knobCol(kk, i));   // density, tail, lo cut, level; KEY and DI after them
      } else if (k === 'fx-hyper') {
        // HYPER as OSC A / B: UNI's number in the first column, Rate, Detune and Mix after it, RETRIG's light after them
        const hu = qo('.hyper-uni', p); if (hu) this.ac(hu, 'gk-contents');
        const uni = q('.k.uni-dial', p); numberBlock(uni, q('.chip', uni), q('.chip-label', uni), 0);
        qa('.ob-dials > .k:not(.uni-dial)', p).forEach((kk, i) => knobCol(kk, i + 1));
      } else if (k === 'fx') {
        // the knobs centred in the five columns (one unit between them), as AMP's four and SUB's two; the EQ's three
        // band knobs share their columns (one band shows at a time) and SCALE comes after them
        const slots: HTMLElement[][] = [];
        for (const c of qa(':scope > *', dials ?? p)) {
          if (c.matches('.k') && qo('canvas.knob', c)) slots.push([c]);
          else if (c.matches('.eq-set')) qa(':scope > .k', c).forEach((kk, i) => { (slots[i] ??= []).push(kk); });
        }
        const shown = slots.length, c0 = (5 - shown) / 2;
        slots.forEach((grp, i) => grp.forEach((kk) => knobCol(kk, c0 + i)));
      }
      const refit = (): void => { headFit(); chipFit(); midiFit(); labFits.forEach((f) => f()); ledFit(); };
      // --- lights: positioned by their centre on the unit grid
      const ledFit = (): void => {
        const at = (btn: HTMLElement | null, cx: number, cy: number, right = false, leftEdge = false): void => {
          if (!btn) return;
          this.ac(btn, 'gk-led');
          Object.assign(btn.style, { position: 'absolute', width: 'auto', height: 'auto', margin: '0', display: 'flex', alignItems: 'center', whiteSpace: 'nowrap', translate: 'none' });
          const w = btn.offsetWidth, h = btn.offsetHeight;
          btn.style.left = `${(right ? cx - w : leftEdge ? cx : cx - w / 2) + PSH * u - cl}px`; btn.style.top = `${cy - h / 2 + PSH * u - ct}px`;
        };
        if (k === 'flt') {
          at(qo('.key-led', p), RIGHT, T0 + u / 2, true);
          ['route-a', 'route-b', 'route-s', 'route-n'].forEach((c, i) => at(q('.' + c, p), colX(0) + (1 + 2 * (i % 2)) * u, (14.25 + 1.5 * ((i / 2) | 0)) * u));   // the middle of the pair on the middle of the knob and its label
        }
        if (k === 'sub') at(qo('.direct-out', p), 19 * u, 15 * u, false, true);   // DI to the right of the two knobs
        if (k === 'fx-hyper') at(qo('.hyper-uni > .led', p), RIGHT, 14.5 * u, true);   // RETRIG after Mix, against the grid's right edge, on the knobs' middle
        if (k === 'noise') {
          const kbtn = qo('.ob-corner button', p);
          if (kbtn && kbtn.parentElement !== p) { const home = kbtn.parentElement, next = kbtn.nextSibling; p.appendChild(kbtn); this.undo.push(() => { home?.insertBefore(kbtn, next); }); }
          at(kbtn, colX(4) + 1 * u, 14.25 * u, false, true); at(qo('.direct-out', p), colX(4) + 1 * u, 15.75 * u, false, true);
        }
      };
      refit();
      fits.push(...[refit]);
      const sel2 = sn; if (sel2) { const mo = new MutationObserver(refit); mo.observe(sel2, { childList: true, subtree: true }); sel2.addEventListener('change', refit); this.undo.push(() => { mo.disconnect(); sel2.removeEventListener('change', refit); }); }
      // the chips' values change (OCT -1 to 0): their row is placed by its ink again
      const ch2 = chips; if (ch2) { const mo = new MutationObserver(() => { chipFit(); midiFit(); }); mo.observe(ch2, { childList: true, subtree: true, characterData: true }); this.undo.push(() => mo.disconnect()); }
    };
    this.layBox = layPanel;
    for (const k of Object.keys(PANELS) as PanelKey[]) layPanel(panels[k], k);
    const onText = (): void => { for (const f of fits) f(); };
    window.addEventListener('ruin:osc-text', onText); this.undo.push(() => window.removeEventListener('ruin:osc-text', onText));
    void document.fonts?.ready.then(() => { if (this.active || true) for (const f of fits) f(); });
  }

  private layout(): void {
    const page = this.page, osc = this.osc;
    for (const el of this.scope()) this.saved.set(el, el.getAttribute('style'));
    // the page: the canvas, measured at the layout's scale from the top-left of the window
    for (const p of ['position', 'left', 'top', 'width', 'height', 'padding', 'margin-left', 'transform', 'overflow', 'background']) this.pageStyle[p] = page.style.getPropertyValue(p);
    Object.assign(page.style, { position: 'fixed', left: '0px', top: '0px', marginLeft: '0px', padding: '0px', width: `${d(GRID_W)}px`, height: `${d(GRID_H)}px`, transform: `scale(${GRID_SCALE})`, overflow: 'visible' });
    this.styleEl = document.createElement('style');
    this.styleEl.textContent = CSS;
    document.head.append(this.styleEl);

    const R = (i: number): Rect => BOX[i];
    const S = GRID_SCALE;
    /** the header's centre line below a box's top, and a box's width */
    const HY = 33.5, PW = (k: PanelKey): number => BOX[PANELS[k]][2];
    const put = (el: HTMLElement, r: (number | null)[], org: [number, number] = [0, 0], cl = 0): void => {
      const st = el.style;
      st.position = 'absolute'; st.margin = '0'; st.boxSizing = 'border-box'; st.right = 'auto'; st.bottom = 'auto';
      st.left = `${d((r[0] as number) - org[0]) - cl}px`; st.top = `${d((r[1] as number) - org[1]) - cl}px`;
      if (r[2] != null) st.width = `${d(r[2])}px`;
      if (r[3] != null) st.height = `${d(r[3])}px`;
    };
    /** an element at its own size: left edge x (right edge when `right`), vertically centred on cy */
    const nat = (el: HTMLElement, x: number, cy: number, org: [number, number], cl = 0, right = false): DOMRect => {
      const st = el.style;
      st.display = st.display || 'flex'; st.alignItems = 'center'; st.whiteSpace = 'nowrap'; st.width = 'auto'; st.height = 'auto'; st.lineHeight = st.lineHeight || '1';
      put(el, [x, cy, null, null], org, cl);
      const r = el.getBoundingClientRect();
      st.left = `${d(right ? x - r.width - org[0] : x - org[0])}px`; st.top = `${d(cy - r.height / 2 - org[1])}px`;
      // measured again: the element's real centre on the line (a font or a parent can shift it by a few px)
      const r2 = el.getBoundingClientRect(), off = cy - (r2.top + r2.height / 2);
      if (Math.abs(off) > 0.2) st.top = `${parseFloat(st.top) + d(off)}px`;
      return r2;
    };
    /** lights whose label ink is lined up in the last pass: [button, 'top' = ink top on y | 'mid' = ink centre on y, y, right edge x or null] */
    const lights: [HTMLElement, 'top' | 'mid', number, number | null][] = [];
    const lsPx = (el: HTMLElement): number => parseFloat(getComputedStyle(el).letterSpacing) || 0;

    // --- the wood and the panels
    for (const [sel, i] of [['.wood-l', 5], ['.wood-r', 9]] as const) {
      const w = q(sel, page), r = R(i);
      put(w, r);
      Object.assign(w.style, { backgroundSize: 'cover', backgroundPosition: 'center', objectFit: 'cover' });
    }
    Object.assign(osc.style, { position: 'static', display: 'block', padding: '0', margin: '0' });
    const panels = {} as Record<PanelKey, HTMLElement>, O = {} as Record<PanelKey, [number, number]>;
    for (const [k, i] of Object.entries(PANELS) as [PanelKey, number][]) { panels[k] = q('.box-' + k, osc); const r = R(i); O[k] = [r[0], r[1]]; put(panels[k], r); }

    const imp = (el: HTMLElement, k: string, v: string): void => el.style.setProperty(k, v, 'important');
    const header = (k: PanelKey, o: { sel?: boolean; chips?: boolean; chipsRight?: number }): void => {
      const p = panels[k], [ox, oy] = O[k], cl = p.clientLeft, org: [number, number] = [ox, oy], cy = oy + HY;
      const head = q('.ob-head', p); this.ac(head, 'gk-contents');
      const pw = qo(':scope > .ob-head > .power, :scope > .ob-head > .ob-bar', p);
      if (pw) { this.ac(pw, 'gk-rpw'); if (pw.classList.contains('ob-bar')) this.ac(pw, 'gk-bar'); put(pw, [ox + 13, oy + HY - 10, 20, 20], org, cl); }
      const ttl = q('.c-title', head);
      imp(ttl, 'font-size', `${d(17.15)}px`); imp(ttl, 'letter-spacing', '0.08em'); imp(ttl, 'font-weight', '600'); // (the title the same size as the dropdown text next to it)
      const tr = nat(ttl, ox + 41, cy, org, cl);
      if (o.sel) {
        const s = q('.sel', head); this.ac(s, 'gk-sel');
        const sn = q<HTMLSelectElement>('select', s); imp(sn, 'font-size', `${d(14.29)}px`); imp(sn, 'line-height', '1'); imp(sn, 'letter-spacing', '0.16em'); imp(sn, 'font-weight', '400'); imp(sn, 'font-family', "'LT Space', sans-serif"); /* the LFO page dropdown type */ const cs = getComputedStyle(sn);
        const cx = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
        cx.font = `${cs.fontWeight} ${parseFloat(cs.fontSize) * S}px ${cs.fontFamily}`;
        const ls = (parseFloat(cs.letterSpacing) || 0) * S;
        const fit = (): void => {
          const t = sn.selectedOptions[0]?.textContent ?? '';
          s.style.width = `${d(cx.measureText(t).width + ls * t.length + 15)}px`;
        };
        const x = ox + 43 + tr.width + 18;
        put(s, [x, oy + HY - 10, 0, 20], org, cl); s.style.display = 'flex'; s.style.height = `${d(20)}px`;
        Object.assign(sn.style, { width: '100%', height: '100%' });
        fit();
        // the wave / type changes later (a preset, a click): the box follows the text, so a long name is never cut
        const mo = new MutationObserver(fit); mo.observe(sn, { childList: true, subtree: true });
        sn.addEventListener('change', fit); this.undo.push(() => { mo.disconnect(); sn.removeEventListener('change', fit); });
      }
      if (o.chips) {
        // label over value, flush right on the 2-box margin: a row of chips, 2 boxes apart, packed against the right edge
        const right = o.chipsRight ?? 400, cont = q('.ob-chips', head);
        Object.assign(cont.style, { display: 'flex', flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'flex-start', gap: `${d(18.6)}px`, pointerEvents: 'none' });
        put(cont, [ox, oy + 20, right, null], org, cl); cont.style.height = 'auto';
        const cs = qa('.chip', cont);
        cs.forEach((c, i) => {
          Object.assign(c.style, { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', gap: `${d(7)}px`, padding: '0', whiteSpace: 'nowrap', position: 'static', pointerEvents: 'auto', flex: 'none' });
          imp(c, 'border', '0'); imp(c, 'background', 'transparent'); imp(c, 'width', 'auto'); imp(c, 'height', 'auto'); imp(c, 'margin', '0');
          const l = q('.chip-label', c), v = q('.chip-val', c);
          imp(l, 'font-size', `${d(10.3)}px`); imp(l, 'letter-spacing', `${d(2)}px`); imp(l, 'line-height', '1');
          imp(v, 'font-size', `${d(14.29)}px`); imp(v, 'line-height', '1'); // OCT / SEM / FIN numbers: 10
          if (i === cs.length - 1) c.style.marginRight = `${-lsPx(l) - 1}px`;   // the label's last letter-space is not ink
        });
      }
    };
    const print = (k: PanelKey): void => {
      const p = panels[k], [ox, oy] = O[k], pr = q('.ob-print', p);
      // as in the Grimm screenshot: 100 px tall on the same bottom line (the drawing keeps its own proportions), OSC A's 312 px wide, SUB's 318
      const [px, pw] = k === 'osca' ? [36.8, 348.2] : k === 'sub' ? [33.5, 354.9] : [30, PW(k) - 60];
      put(pr, [ox + px, oy + 70.4, pw, 111.6], [ox, oy], p.clientLeft); Object.assign(pr.style, { padding: '0', display: 'block' });
      const c = qo('canvas', pr); if (c) Object.assign(c.style, { width: '100%', height: '100%', position: 'static', display: 'block' });
    };
    const knobs = (k: PanelKey, xs: number[]): void => {
      const p = panels[k], [ox, oy] = O[k], cl = p.clientLeft, org: [number, number] = [ox, oy];
      this.ac(q('.ob-dials', p), 'gk-contents');
      const ks = qa('.ob-dials > .k.k-lg', p).filter((e) => e.offsetWidth > 0);
      ks.forEach((kk, i) => {
        this.ac(kk, 'gk-contents');
        put(q('canvas.knob', kk), [ox + xs[i], oy + 198, 60, 60], org, cl);
        const lab = q('.k-label', kk); put(lab, [ox + xs[i], oy + 261.4, 60, 20], org, cl);
        Object.assign(lab.style, { display: 'flex', alignItems: 'center', justifyContent: 'center', whiteSpace: 'nowrap', overflow: 'visible', padding: '0', lineHeight: '1' });
        lab.style.paddingLeft = `${lsPx(lab)}px`;
        const v = qo('.k-val', kk); if (v) v.style.display = 'none';
      });
    };
    // knob slots (left edges, canvas px from the box's left): the Grimm screenshot's own spacing per box
    const SLOT_A = [22, 101, 180, 259, 338], SLOT_B = [17, 92.5, 167, 241.5, 316], TOGETHER = [56, 130, 204, 277], SUBPAIR = [141, 218];
    /** the round light and its text at their own size; right edge at dx (left edge when `left`), centre line at dy */
    const ledAt = (k: PanelKey, btn: HTMLElement, dx: number, dy: number, text: string | null, left = false): number => {
      const [ox, oy] = O[k]; this.ac(btn, 'gk-led');
      if (text) {
        let sp = qo('.lbl', btn);
        if (sp) { const old = sp.textContent; sp.textContent = text; this.undo.push(() => { (sp as HTMLElement).textContent = old; }); }
        else {
          const t = [...btn.childNodes].find((n) => n.nodeType === 3) as ChildNode;
          sp = document.createElement('span'); sp.className = 'lbl'; t.replaceWith(sp); sp.textContent = text;
          const made = sp; this.undo.push(() => made.replaceWith(t));
        }
      }
      const par = btn.offsetParent as HTMLElement, pr = par.getBoundingClientRect();
      btn.style.width = 'auto'; btn.style.height = 'auto'; btn.style.position = 'absolute';
      return nat(btn, ox + dx, oy + dy, [pr.left + par.clientLeft * S, pr.top + par.clientTop * S], 0, !left).width;
    };
    /** a label under a 60 px slot, in the knob labels' own style */
    const slotLabel = (lab: HTMLElement): void => {
      this.ac(lab, 'k-label');
      Object.assign(lab.style, { display: 'flex', alignItems: 'center', justifyContent: 'center', height: `${d(20)}px`, width: `${d(60)}px`, lineHeight: '1', margin: '0' });
      lab.style.paddingLeft = `${lsPx(lab)}px`;
    };

    // --- OSC A / B: UNI is the first of five 60 px slots (number in the knob spot, UNI in the label row)
    for (const k of ['osca', 'oscb'] as const) {
      const p = panels[k], [ox, oy] = O[k], cl = p.clientLeft, org: [number, number] = [ox, oy];
      print(k);
      header(k, { sel: true, chips: true, chipsRight: PW(k) - 20 });
      this.ac(q('.ob-dials', p), 'gk-contents');
      const SL = k === 'osca' ? SLOT_A : SLOT_B;
      const uni = q('.k.uni-dial', p);
      put(uni, [ox + SL[0], oy + 198, 60, 60], org, cl);
      Object.assign(uni.style, { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', padding: '0', minWidth: '0', maxWidth: 'none', flex: 'none', boxSizing: 'border-box', overflow: 'visible' });
      uni.style.setProperty('width', `${d(60)}px`, 'important'); uni.style.setProperty('height', `${d(80)}px`, 'important'); uni.style.setProperty('margin', '0', 'important');
      const ch = q('.chip', uni);
      Object.assign(ch.style, { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0', padding: '0' });
      ch.style.setProperty('width', `${d(60)}px`, 'important'); ch.style.setProperty('height', `${d(60)}px`, 'important');
      const lab = q('.chip-label', ch); uni.appendChild(lab); this.undo.push(() => ch.insertBefore(lab, ch.firstChild));
      slotLabel(lab);
      knobs(k, SL.slice(1));
    }
    // --- AMP
    header('amp', {}); print('amp'); knobs('amp', TOGETHER);
    // --- FILTER: lights box, ENV box, then Cutoff, Res, Drive (five 60 px slots)
    {
      const k: PanelKey = 'flt', p = panels[k], [ox, oy] = O[k], cl = p.clientLeft, org: [number, number] = [ox, oy];
      header(k, { sel: true });
      { const kb = q('.key-led', p); ledAt(k, kb, PW(k) - 20, HY, 'KEY'); lights.push([kb, 'mid', oy + HY, ox + PW(k) - 20]); }
      print(k);
      this.ac(q('.ob-dials', p), 'gk-contents'); this.ac(q('.ob-routes', p), 'gk-contents');
      const ledC = (btn: HTMLElement, cx: number, cy: number): void => {
        this.ac(btn, 'gk-led');
        const par = btn.offsetParent as HTMLElement, pr = par.getBoundingClientRect(), o2: [number, number] = [pr.left + par.clientLeft * S, pr.top + par.clientTop * S];
        Object.assign(btn.style, { width: 'auto', height: 'auto', position: 'absolute', flexDirection: 'row' });
        const r = nat(btn, ox + cx, oy + cy, o2, 0, false);
        nat(btn, ox + cx - r.width / 2, oy + cy, o2, 0, false);
      };
      ['route-a', 'route-b', 'route-s', 'route-n'].forEach((c, i) => ledC(q('.' + c, p), 31.5 + 38 * (i % 2), 212.3 + 25.1 * ((i / 2) | 0)));
      const es = q('.envn-stack', p); this.ac(es, 'gk-contents');
      const en = q('.envn', es);
      put(en, [ox + 97, oy + 198, 60, 80], org, cl);
      Object.assign(en.style, { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', gap: '0', padding: '0', margin: '0' });
      en.style.setProperty('width', `${d(60)}px`, 'important'); en.style.setProperty('height', `${d(80)}px`, 'important'); en.style.setProperty('margin', '0', 'important');
      const val = q('.envn-val', en), lab = q('.envn-label', en);
      en.appendChild(lab); this.undo.push(() => en.insertBefore(lab, en.firstChild));
      Object.assign(val.style, { display: 'flex', alignItems: 'center', justifyContent: 'center', height: `${d(60)}px`, width: `${d(60)}px` });
      slotLabel(lab);
      knobs(k, [167, 241.5, 316]);
    }
    // --- SUB, NOISE, FILTER ENVELOPE
    { const k: PanelKey = 'sub', oy = O[k][1];
      header(k, { sel: true, chips: true, chipsRight: PW(k) - 20 }); print(k); knobs(k, SUBPAIR);
      // DI: 2 boxes right of the LEVEL knob (which ends at 280), its middle on the knob's middle line (250)
      const di = q('.direct-out', panels[k]); ledAt(k, di, SUBPAIR[1] + 60 + 20, 228, 'DI', true); lights.push([di, 'mid', oy + 228, null]); }
    { const k: PanelKey = 'noise', p = panels[k], oy = O[k][1]; const corner = q('.ob-corner', p); Object.assign(corner.style, { position: 'static', display: 'block' }); print(k);
      // no Tone knob on this page (still in All controls): Density, Tail, Lo cut, Level in the first four slots; KEY over DI take the fifth
      for (const kk of qa('.ob-dials > .k.k-lg', p)) if (qo('.k-label', kk)?.textContent?.trim().toLowerCase() === 'tone') kk.style.display = 'none';
      header(k, { sel: true, chips: true, chipsRight: PW(k) - 20 }); knobs(k, SLOT_B.slice(0, 4));
      const kb = q('button', corner), db = q('.direct-out', p);
      ledAt(k, kb, 322, 217, 'KEY', true); ledAt(k, db, 322, 239, 'DI', true);
      lights.push([kb, 'mid', oy + 217, null], [db, 'mid', oy + 239, null]); }
    header('fenv', {}); print('fenv'); knobs('fenv', TOGETHER);
    // --- the scope
    { const p = panels.scope, g = q('.scope-glass', p); put(g, R(38), O.scope, p.clientLeft); const c = qo('canvas', g); if (c) Object.assign(c.style, { width: '100%', height: '100%', transform: `translateY(${-d(2.5 * F)}px)` }); }

    // --- the header strip (box 6; the light bar is its middle row): logo against the left edge, preset in the middle, tabs on the right
    {
      const r6 = R(6), top = q('.v2-top', page);
      put(top, r6); top.style.setProperty('height', `${d(r6[3])}px`, 'important'); // (a style rule holds .v2-top at 78 px)
      Object.assign(top.style, { display: 'block', padding: '0', overflow: 'visible', boxSizing: 'border-box' });
      const org: [number, number] = [r6[0], r6[1]], cy = HEAD_H / 2;
      // the lock-up as on the website: RUIN-1 and SYNTHESIZER the same width, the triangle running from the top of the
      // RUIN-1 capitals to the baseline of SYNTHESIZER (Inter: caps start .137 em under the line box, baseline .864 em)
      const logo = q('.v2-logo', top), brand = q('.v2-brand', top), nm = q('.brand-name', brand), sb = q('.brand-sub', brand);
      brand.style.transform = 'none';
      // (x 1.0724 x 1.137, owner's call, 16 Dec: back to its 10 Dec size, logo 37.8 px wide, name 136 px;
      // the logo follows, its height taken from the name and sub below)
      for (const e of [nm, sb]) e.style.setProperty('font-size', `${parseFloat(getComputedStyle(e).fontSize) * 0.88 * 1.0724 * 1.137}px`, 'important');
      nat(brand, r6[0] + 200, cy, org);
      const px = (el: HTMLElement, prop: string): number => parseFloat(getComputedStyle(el).getPropertyValue(prop)) || 0;
      const visN = nm.getBoundingClientRect().width - px(nm, 'letter-spacing') * S;
      const sw0 = sb.getBoundingClientRect().width - 11 * px(sb, 'letter-spacing') * S;
      sb.style.setProperty('letter-spacing', `${(visN - sw0) / 10 / S}px`, 'important');
      const nr = nm.getBoundingClientRect(), fs = px(nm, 'font-size') * S, fs2 = px(sb, 'font-size') * S;
      const capTop = nr.top + 0.137 * fs, base = sb.getBoundingClientRect().top + 0.864 * fs2;
      logo.style.setProperty('--logo-h', `${d(base - capTop) * 1.027}px`); // (x 1.027: the 10 Dec logo, 37.8 px wide)
      logo.style.margin = '0';
      // the triangle's left corner on the OSC A box's left edge (owner's call, 10 Dec)
      put(logo, [R(11)[0], capTop, null, null], org);
      { const tri = qo('svg', logo) ?? logo, dx = R(11)[0] - (tri.getBoundingClientRect().left - page.getBoundingClientRect().left) / (page.getBoundingClientRect().width / GRID_W); logo.style.left = `${parseFloat(logo.style.left) + d(dx)}px`; }
      const lr = logo.getBoundingClientRect();
      const bx = lr.right + 14;
      brand.style.left = `${d(bx - org[0])}px`;
      const ps = q('.pre-sel', top); ps.style.cssText += ';position:absolute;transform:none;width:auto';
      const w0 = ps.getBoundingClientRect().width; nat(ps, r6[0] + r6[2] * 0.46 - w0 / 2, cy, org);
      const tr = q('.v2-top-right', top); tr.style.cssText += ';position:absolute;transform:none;width:auto;display:flex';
      nat(tr, r6[0] + r6[2] - 26.5, cy, org, 0, true);
    }
    // --- the play bar (box 40) and the wheels + piano
    {
      const b = q('.v2-bottom', page); put(b, R(40)); b.style.alignItems = 'center';
      const leds = qa('.led', b), od = leds.find((e) => e.textContent?.trim() === 'Oct down'), sy = leds.find((e) => e.textContent?.trim() === 'Osc B sync');
      const gear = qo('.gear', b), ms = qo('.master', b), fmk = qo('.k-fm', b);
      if (fmk) fmk.style.order = '1';
      if (od) od.style.display = 'none';
      if (sy) {
        sy.style.order = '1';
        const tn = [...sy.childNodes].find((n) => n.nodeType === 3 && n.textContent?.trim()) as Text | undefined;
        if (tn) { const old = tn.textContent; tn.textContent = 'Sync'; this.undo.push(() => { tn.textContent = old; }); }
      }
      if (gear) { gear.style.order = '2'; gear.style.whiteSpace = 'nowrap'; const gl = qo('.gear-label', gear); if (gl) gl.style.whiteSpace = 'nowrap'; }
      if (ms) ms.style.order = '3';
    }
    // --- the bar and the header's middle as in the Grimm screenshot: each part moved onto its x there (screenshot px),
    // measured on screen (margins only, so the bar keeps its own vertical centring)
    {
      const screenX = (host: HTMLElement, hostRect: Rect) => {
        const hr = host.getBoundingClientRect(), k = hr.width / hostRect[2];
        return { k, at: (x: number) => hr.left + ((x + OX) * F - hostRect[0]) * KX * k };
      };
      /** move `el` (by its left margin) so that `probe`'s left edge (or centre) lands on screenshot x */
      const to = (h: { k: number; at: (x: number) => number }, el: HTMLElement | null, x: number, probe: HTMLElement | null = el, centre = false): void => {
        if (!el || !probe) return;
        const r = probe.getBoundingClientRect(), cur = centre ? r.left + r.width / 2 : r.left;
        const ml = parseFloat(getComputedStyle(el).marginLeft) || 0;
        el.style.setProperty('margin-left', `${ml + (h.at(x) - cur) / h.k / S}px`, 'important');
      };
      const b = q('.v2-bottom', page), hb = screenX(b, R(40));
      Object.assign(b.style, { justifyContent: 'flex-start', gap: '0px', paddingLeft: '0px', paddingRight: '0px' });
      for (const c of [...b.children] as HTMLElement[]) { c.style.marginLeft = '0px'; c.style.marginRight = '0px'; c.style.flex = 'none'; }
      const seg = qo('.seg-wrap', b);
      if (seg) { seg.style.gap = '0px'; for (const t of qa('.seg', seg)) { t.style.width = `${d(75 * F)}px`; t.style.padding = '0px'; t.style.flex = 'none'; } }
      to(hb, seg, 127.5);
      const leds = qa('.led', b), leg = leds.find((e) => /legato/i.test(e.textContent ?? '')), syn = leds.find((e) => /sync/i.test(e.textContent ?? ''));
      to(hb, leg ?? null, 312, leg ? qo('.lamp', leg) : null);
      const gl = qo('.glide', b);
      if (gl) {
        gl.style.width = 'auto'; gl.style.gap = '0px';
        to(hb, gl, 424, qo('.glide-label', gl));
        const tr = qo('.glide-track', gl), gv = qo('.glide-val', gl);
        if (tr) { tr.style.flex = 'none'; tr.style.width = `${d((720 - 485) * F)}px`; to(hb, tr, 485); }
        if (gv) { gv.style.flex = 'none'; gv.style.textAlign = 'left'; to(hb, gv, 738); }
      }
      const fmk = qo('.k-fm', b); if (fmk) to(hb, fmk, 928, qo('canvas', fmk));
      to(hb, syn ?? null, 1038, syn ? qo('.lamp', syn) : null);
      const gear = qo('.gear', b); to(hb, gear, 1135.5, gear ? qo('.gear-icon', gear) : null);
      const mst = qo('.master', b);
      if (mst) {
        to(hb, mst, 1305, qo('.ro-label', mst));
        const rv = qo('.ro-val', mst); if (rv) { rv.style.marginLeft = '0px'; to(hb, rv, 1377); }
        const mt = qo('.meter', mst); if (mt) { mt.style.width = `${d(95 * F)}px`; mt.style.marginLeft = '0px'; to(hb, mt, 1455); }
      }
      // the header's middle: the name, the two steps, the divider and the history buttons
      const top = q('.v2-top', page), ht = screenX(top, R(6));
      const nm = qo('.pre-name', top);
      // the preset group is centred by an !important rule (style.css): pinned where it shows now, without the centring,
      // and 5 px higher (the screenshot's name sits on the tabs' line)
      const ps = q('.pre-sel', top), pr = ps.getBoundingClientRect(), tr0 = top.getBoundingClientRect(), u = ht.k * S;
      ps.style.setProperty('transform', 'none', 'important');
      ps.style.setProperty('left', `${(pr.left - tr0.left) / u - top.clientLeft}px`, 'important');
      ps.style.setProperty('top', `${(pr.top - tr0.top) / u - top.clientTop - (5 * F) / S}px`, 'important');
      const row = qo('.pre-row', top);
      if (row) Object.assign(row.style, { justifyContent: 'flex-start', gap: '0px', width: 'auto' });
      // the name right-aligned in a fixed field that ends just before the steps (as it was): BREATHER's last letter at 831,
      // a longer name grows to the left, and the steps never move
      if (nm) for (const [p, v] of [['width', `${d(302 * F)}px`], ['padding', `0 ${d(20.5 * F)}px 0 0`], ['justify-content', 'flex-end'], ['flex', 'none'], ['overflow', 'hidden']]) nm.style.setProperty(p, v, 'important');
      for (const e of [qo('.pre-steps', top), qo('.pre-hist', top)]) if (e) { e.style.setProperty('margin-left', '0px', 'important'); e.style.flex = 'none'; }
      to(ht, nm, 553);
      const steps = qa('.pre-step', top);
      if (steps[0]) { to(ht, steps[0].parentElement, 862, qo('svg', steps[0]), true); }
      if (steps[1]) { to(ht, steps[1], 893, qo('svg', steps[1]), true); }
      const hist = qo('.pre-hist', top);
      to(ht, hist, 930);
      [963, 999, 1036].forEach((x, i) => { const bt = hist ? (qa('button', hist)[i] ?? null) : null; to(ht, bt, x, bt ? qo('svg', bt) : null, true); });
      // the preset selector in the middle of the page (owner's pick, option 2): its box centred on the gutter between the 2nd and 3rd
      // box, the name centred in it, the two steps at its two ends, undo / redo / save after it
      if (nm && steps[0] && steps[1] && hist) {
        const rc = (e: Element): DOMRect => e.getBoundingClientRect();
        const kk = rc(nm).width / nm.offsetWidth || 1;           // screen px per local px
        const MID = (rc(panels.oscb).right + rc(panels.amp).left) / 2, pillW = 341 * kk;   // the box keeps the width it had
        const shift = (el: HTMLElement, dx: number): void => { const cur = parseFloat(el.dataset.dx ?? '0'); el.dataset.dx = String(cur + dx / kk); el.style.setProperty('translate', `${cur + dx / kk}px 0`, 'important'); };
        for (const [pn, v] of [['width', `${pillW / kk}px`], ['padding', '0 45px'], ['justify-content', 'center'], ['box-sizing', 'border-box']]) nm.style.setProperty(pn, v, 'important');
        for (const e of [nm, ...steps, hist]) { e.dataset.dx = '0'; e.style.removeProperty('translate'); }
        const L = MID - pillW / 2, R = MID + pillW / 2;
        shift(nm, L - rc(nm).left);
        ps.style.setProperty('--pill-l', `${(L - rc(ps).left) / kk}px`); ps.style.setProperty('--pill-w', `${pillW / kk}px`);
        shift(steps[0], L + 11 * kk - rc(steps[0]).left);
        shift(steps[1], R - 11 * kk - rc(steps[1]).width - rc(steps[1]).left);
        shift(hist, R + 18 * kk - rc(hist).left);
        // the preset bar 3 units high, 2u under the header's top and 2u above its bottom; the tabs and the logo
        // lock-up centred on it
        const hr = rc(top), cu = hr.height / HEAD_H, pT = hr.top + 2 * U * cu, pH = 3 * U * cu, pC = pT + pH / 2;
        const mid = (e: Element): number => rc(e).top + rc(e).height / 2;
        const lift = (e: HTMLElement | null, dy: number): void => { if (e) e.style.setProperty('top', `${parseFloat(e.style.top || '0') + dy / kk}px`, 'important'); };
        lift(ps, pC - mid(nm));
        ps.style.setProperty('--pill-t', `${(pT - rc(ps).top) / kk}px`); ps.style.setProperty('--pill-h', `${pH / kk}px`);
        const tabs = qo('.v2-top-right', top); if (tabs) lift(tabs, pC - mid(tabs));
        const lg = qo('.v2-logo', top), br = qo('.v2-brand', top);
        if (lg && br) { const r1 = rc(lg), r2 = rc(br), dy = pC - (Math.min(r1.top, r2.top) + Math.max(r1.bottom, r2.bottom)) / 2; lift(lg, dy); lift(br, dy); }
      }
    }
    {
      const ks = q('.kb-strip', page), r42 = R(42);
      put(ks, r42); Object.assign(ks.style, { display: 'block', padding: '0', width: `${d(r42[2])}px` });
      const org: [number, number] = [r42[0], r42[1]], cl = ks.clientLeft;
      const side = q('.kb-side', ks), r43 = R(43);
      put(side, r43, org, cl); Object.assign(side.style, { padding: '0', display: 'block' });
      const wh = q('.kb-wheels', side), info = q('.kb-info', side);
      // the box's padding as in the other boxes (owner's call, 17 Dec): 1.5 units, the wheels and their labels filling the height inside it
      const spc = page.getBoundingClientRect().width / GRID_W, P = PAD * U;
      const k = ((r42[3] - 2 * P) * spc) / wh.getBoundingClientRect().height * 1.005; // (the labels' capitals, not their line box, on the padding)
      put(wh, [r42[0] + P - 0.07 * U, r42[1] + P, null, null], org, side.clientLeft); wh.style.transformOrigin = '0 0'; wh.style.transform = `scale(${k})`;
      const ws = qa('.kb-w', wh);
      if (ws[1]) ws[1].style.marginLeft = `${(parseFloat(getComputedStyle(ws[1]).marginLeft) || 0) - d(2.5 * F) / k}px`;
      for (const l of qa('.kb-w-label', wh)) l.style.paddingLeft = getComputedStyle(l).letterSpacing;
      const ix = r42[0] + P + wh.getBoundingClientRect().width / spc + 10;
      // (OCTAVE's capitals on the padding)
      put(info, [ix + 9 * F, r42[1] + P - 0.23 * U, null, null], org, side.clientLeft); info.style.width = `${d(r43[0] + r43[2] - 20 - ix - 9 * F)}px`;
      // OCTAVE, then its row 2.5 px closer; TOUCH and its bar right under the octave row (owner's call, 10 Dec: not down at the bottom)
      const orow = qo('.kb-oct-row', info), labs = qa('.kb-label', info), touch = qo('.kb-touch', info);
      const mt = (el: HTMLElement | null, px: number) => { if (el) el.style.marginTop = `${(parseFloat(getComputedStyle(el).marginTop) || 0) + d(px * F)}px`; };
      mt(orow, -2.5); mt(labs[1] ?? null, 14); mt(touch, -1.5);
      if (labs[0]) labs[0].style.setProperty('color', '#efeff2', 'important');
      if (labs[1]) labs[1].style.setProperty('color', getComputedStyle(osc).getPropertyValue('--neo').trim() === '1' ? '#cbcbcb' : '#bdbdc1', 'important');
      const r44 = R(44), keys = q('.kb-keys', ks);
      put(keys, r44, org, cl); keys.style.transformOrigin = '0 0';
      // the new look (owner's picture): the keys 0.23 % narrower and 1 px lower, the black keys 5 % wider (still centred on their gap)
      const neo = getComputedStyle(osc).getPropertyValue('--neo').trim() === '1', kx = neo ? 0.99772 : 1;
      keys.style.width = '998px'; keys.style.height = '144px'; keys.style.transform = `scale(${(d(r44[2]) / 998) * kx}, ${d(r44[3]) / 144})`;
      // as in the screenshot: the keys sit 5.6 px further right (the new look: 6.5), the first white key reaching back to the edge, the last one cut off
      const sh = ((neo ? 6.5 : 5.6) * 998) / 1227;
      keys.style.overflow = 'hidden';
      // (narrower keys: the last one still reaches the strip's old right end)
      // (the keys end exactly on the box's padding, owner's call, 17 Dec: the full width, cut there)
      if (neo) keys.style.transform = `scale(${d(r44[2]) / 998}, ${d(r44[3]) / 144})`;
      // as rules, not inline styles: the keyboard redraws its keys when the octave changes
      const w = 100 / Math.max(1, qa('.key.white', keys).length), bw = w * 0.6;
      this.styleEl!.textContent += `.kb-keys .key { margin-left: ${sh}px !important; }
.kb-keys .key:first-child { margin-left: 0 !important; width: calc(${w}% + ${sh}px) !important; }
${neo ? `.kb-keys .key.black { margin-left: calc(${sh}px - ${bw * 0.025}%) !important; width: ${bw * 1.05}% !important; }` : ''}`;
    }
    // --- every header item on one line by its GLYPHS, not its box: a font's ascent and descent sit differently in each
    // element's box (the wave name was 7 px low, the titles 2 px high), so the ink of each text is put on the ring's centre line
    {
      const cx = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
      /** [top, bottom] of the ink of the element's own text, in canvas px */
      const ink = (el: HTMLElement): [number, number] | null => {
        const tn = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent?.trim());
        if (!tn) return null;
        const cs = getComputedStyle(el), rg = document.createRange();
        rg.selectNodeContents(tn);
        const r = rg.getBoundingClientRect();
        if (r.width === 0) return null;
        cx.font = `${cs.fontWeight} ${parseFloat(cs.fontSize) * S}px ${cs.fontFamily}`;
        let txt = (tn.textContent ?? '').trim();
        if (cs.textTransform === 'uppercase') txt = txt.toUpperCase();
        const m = cx.measureText(txt), cap = cx.measureText('H').actualBoundingBoxAscent;
        const base = r.top + m.fontBoundingBoxAscent, desc = /[gjpqy,;()]/.test(txt) ? m.actualBoundingBoxDescent : 0;
        return [base - cap, base + desc];
      };
      /** the wave / type dropdown is a native select: its text sits on the centre of its line box (line-height 1) */
      const inkSel = (sn: HTMLSelectElement): [number, number] => {
        const cs = getComputedStyle(sn), r = sn.getBoundingClientRect();
        cx.font = `${cs.fontWeight} ${parseFloat(cs.fontSize) * S}px ${cs.fontFamily}`;
        let txt = sn.selectedOptions[0]?.textContent ?? '';
        if (cs.textTransform === 'uppercase') txt = txt.toUpperCase();
        const m = cx.measureText(txt), cap = cx.measureText('H').actualBoundingBoxAscent, base = r.top + r.height / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
        return [base - cap, base + (/[gjpqy,;()]/.test(txt) ? m.actualBoundingBoxDescent : 0)];
      };
      // Text snaps to whole layout pixels (1.43 canvas px here) when moved with left / top, so the last nudges are a
      // `translate` (the ink lands where it was measured, not on the nearest pixel)
      const moved = new Map<HTMLElement, [number, number]>();
      const move = (el: HTMLElement, dx: number, dy: number): void => {
        if (Math.abs(dx) < 0.02 && Math.abs(dy) < 0.02) return;
        const m = moved.get(el) ?? [0, 0]; m[0] += dx; m[1] += dy; moved.set(el, m);
        el.style.translate = `${d(m[0])}px ${d(m[1])}px`;
      };
      const shift = (el: HTMLElement, dy: number): void => move(el, 0, dy);
      for (const k of Object.keys(PANELS) as PanelKey[]) {
        const p = panels[k], y = O[k][1] + HY;
        const ti = qo('.ob-head > .c-title', p), sn = qo<HTMLSelectElement>('.sel select.sel-name', p);
        if (sn) { const i = inkSel(sn); shift(sn, y + (getComputedStyle(osc).getPropertyValue('--neo').trim() === '1' ? 2.1 : 0.6) - (i[0] + i[1]) / 2); } // (the new look: 1.5 px lower)
        // the box title on the dropdown's baseline (bottom of the capitals), so they read as one line
        { const i = ti && ink(ti); if (ti && i) { const j = sn ? inkSel(sn) : null; shift(ti, j ? j[1] - i[1] - 0.7 : y + 0.7 - (i[0] + i[1]) / 2); } }
        // the on/off square as tall as the capitals: top on the top line, bottom on the baseline (right edge where it was)
        { const i = ti && ink(ti), pw = qo('.ob-head > .gk-rpw', p) ?? qo('.gk-rpw', p);
          if (i && pw) { const rb = pw.getBoundingClientRect(), sq = (i[1] - i[0]) / S + (1.2), W = rb.width / S, H = rb.height / S, nx = (W - sq) / 2, ny = (H - sq) / 2;
            pw.style.setProperty('--sqi', `${d2(nx)}px`); pw.style.setProperty('--sqy2', `${d2(ny)}px`); pw.style.setProperty('--sqx', `${d2(W - 1 - sq - nx)}px`); pw.style.setProperty('--sqy', `${d2((i[0] - rb.top) / S - ny + (0.0))}px`); } }
        // OCT / SEM / FIN: the top of the label ink on the 2-box margin (the chips' row is packed against the right margin)
        const row = qo('.ob-chips', p), c0 = qo('.ob-chips .chip-label', p), a0 = c0 && ink(c0);
        if (row && a0) shift(row, O[k][1] + 20 - a0[0]);
      }
      // the lights: the filter's KEY on the margin lines, DI and KEY on their knob row's lines (ink, not box)
      for (const [btn, mode, ly, rx] of lights) {
        const lb = q('.lbl', btn), i = ink(lb);
        if (i) shift(btn, mode === 'top' ? ly - i[0] : ly - (i[0] + i[1]) / 2);
        // the round light on the middle of the label's capitals (a font's box centre sits a little off its ink)
        const j = ink(lb), lp = qo('.lamp', btn);
        if (j && lp) { const lr = lp.getBoundingClientRect(); move(lp as HTMLElement, 0, (j[0] + j[1]) / 2 - (lr.top + lr.height / 2)); }
        if (rx != null) {
          const tn = [...lb.childNodes].find((n) => n.nodeType === 3) as ChildNode, rg = document.createRange(); rg.selectNodeContents(tn);
          const dx = rx - (rg.getBoundingClientRect().right - lsPx(lb) * S);
          move(btn, dx, 0);
        }
      }
    }
    // last: each box's edge out to where the screenshot's lit edge is (1.5 px each side; the top row 0 px up and 1 down,
    // the bottom row 2 and 2). The border grows by the same amount, so nothing inside moves; the worn surface fills it all.
    for (const [k, i] of Object.entries(PANELS) as [PanelKey, number][]) {
      const p = panels[k], r = R(i), top = i <= 14 ? 0 : 2, bot = i <= 14 ? 1 : 2, l = 1.5, rt = 1.5, b0 = p.clientLeft;
      const st = p.style;
      st.left = `${d(r[0] - l * F)}px`; st.top = `${d(r[1] - top * F)}px`;
      st.width = `${d(r[2] + (l + rt) * F)}px`; st.height = `${d(r[3] + (top + bot) * F)}px`;
      for (const [side, e] of [['left', l], ['right', rt], ['top', top], ['bottom', bot]] as const) st.setProperty(`border-${side}-width`, `${b0 + d(e * F)}px`, 'important');
      st.setProperty('background-origin', 'border-box', 'important');
    }
    this.units(panels);
    // the page keeps the canvas size; its position and scale are the window fit's (synth-view.ts)
    for (const p of ['position', 'left', 'top']) page.style.removeProperty(p);
    page.style.setProperty('margin-left', this.pageStyle['margin-left']);
    page.style.setProperty('transform', this.pageStyle['transform']);
  }
}

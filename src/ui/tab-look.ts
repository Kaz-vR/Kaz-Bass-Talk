/**
 * The other tabs (LFO, RUIN, FX, PRESETS) in the OSC page's look (owner's pick, 16 Dec: "look 1"): the OSC page's
 * frame stays (header, strip, keyboard, wood, window size) and the tab's own page is laid over the OSC boxes'
 * region, scaled to fit, with the OSC page's type, boxes, power squares, dropdowns and knobs. The tab keeps its
 * own layout and spacing.
 */

import { BOX_PAD } from './osc-grid';

/** sizes in the tab's own pixels: the tab is scaled by --k, so a size divided by it lands at the OSC page's size */
export const TAB_LOOK_CSS = `
.osc-page.tp-hide { visibility: hidden !important; }
/* the FX page on the OSC page's layout (owner's call, 16 Dec): the boxes in the OSC boxes' own colour tokens (DRIVE
   OSC A's red, CRUSH OSC B's, TAPE NOISE's sand, CHORUS AMP's teal, HYPER SUB's purple, REVERB the filter's blue) */
.v2.v2.v2.v2 .tpo { padding: 0 !important; display: block !important; background: transparent !important; }
.v2.v2.v2.v2 .tpo > .c.ob { --sq: var(--knob-accent); --line: var(--knob-accent); --deep: color-mix(in srgb, var(--knob-accent) 60%, #000); --led-lit: color-mix(in srgb, var(--knob-accent) 75%, #fff); }
.v2.v2.v2.v2 .tpo > .box-dist { --knob-accent: var(--t-osca, #f20000); --line: var(--t-osca, #f20000); --deep: var(--t-osca-deep, #910000); --sq: var(--t-osca, #f20000); --led-lit: var(--t-osca-lit, #ff3a2a); }
.v2.v2.v2.v2 .tpo > .box-crush { --knob-accent: var(--t-oscb, #f23005); --line: var(--t-oscb, #f23005); --deep: var(--t-oscb-deep, #911d03); --sq: var(--t-oscb, #f23005); --led-lit: var(--t-oscb-lit, #ff5c2e); }
.v2.v2.v2.v2 .tpo > .box-tape { --knob-accent: var(--t-noise, #c09b6d); --line: var(--t-noise, #c09b6d); --deep: var(--t-noise-deep, #735d41); --sq: var(--t-noise, #c09b6d); --led-lit: var(--t-noise-lit, #f2cb92); }
.v2.v2.v2.v2 .tpo > .box-chorus { --knob-accent: var(--t-amp, #129b82); --line: var(--t-amp, #129b82); --deep: var(--t-amp-deep, #0b5d4e); --sq: var(--t-amp, #129b82); --led-lit: var(--t-amp-lit, #2fe0bd); }
.v2.v2.v2.v2 .tpo > .box-hyper { --knob-accent: var(--t-sub, #6c3a9c); --line: var(--t-sub, #6c3a9c); --deep: var(--t-sub-deep, #41235e); --sq: var(--t-sub, #6c3a9c); --led-lit: var(--t-sub-lit, #a866f0); }
.v2.v2.v2.v2 .tpo > .box-reverb { --knob-accent: var(--t-filter, #5f64c8); --line: var(--t-filter, #5f64c8); --deep: var(--t-filter-deep, #393c78); --sq: var(--t-filter, #5f64c8); --led-lit: var(--t-filter-lit, #8c91ff); }
.v2.v2.v2.v2 .tpo .disp { filter: drop-shadow(0 0 18px color-mix(in srgb, var(--deep, #000) 38%, transparent)) !important; }
.v2.v2.v2.v2 .tpo .k-val { display: none !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg { min-height: 0 !important; max-height: none !important; }
/* the LFO page on the OSC page's unit grid (owner's call, 16 Dec): four 27u columns with 0.5u gutters (the OSC
   boxes' own width), the four small LFOs 14u tall and CUSTOM LFO and TARGET the rest, every box with the OSC boxes'
   padding all round; every power switch the OSC page's 1u square */
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.lfo-all { grid-template-columns: repeat(4, calc(var(--u) * (24 + 2 * var(--pad)))) !important; grid-template-rows: calc(var(--u) * (32 + 4 * var(--pad) + 0.5 - 0.5 - 14)) calc(var(--u) * 14) !important; gap: calc(var(--u) * 0.5) !important; padding: 0 !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.lfo-all > :is(.lfo5-main, .lfo5-settings) { padding: calc(var(--u) * var(--pad)) !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.lfo-all > .mb { padding: calc(var(--u) * var(--pad)) !important; grid-template-rows: var(--u) minmax(0, 1fr) auto !important; row-gap: calc(var(--u) * 0.5) !important; align-content: stretch !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.lfo-all > .c > .ob-head { height: var(--u) !important; min-height: 0 !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.lfo-all .ob-head > :is(.power, .ob-bar) { width: var(--u) !important; min-width: var(--u) !important; height: var(--u) !important; }

/* the small LFOs: HZ / SYNC left of the three knobs, RETRIG right of them, the row centred (owner's call, 16 Dec) */
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.lfo-all > .mb .ob-dials { justify-content: center !important; align-items: center !important; gap: calc(var(--u) * 0.25) !important; min-width: 0 !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.lfo-all > .mb { grid-template-columns: minmax(0, 1fr) !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.lfo-all > .mb .lfo-sync-col { display: contents !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.lfo-all > .mb .lfo-sync-col > .fx-kinds { order: -1; margin-right: calc(var(--u) * 0.25); }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.lfo-all > .mb .lfo-sync-col > .led { order: 99; margin-left: calc(var(--u) * 0.25); }
/* TARGET's bottom row: DEPTH and SMOOTH on the left, RETRIGGER and SHIFT on the right, both pulled in toward the middle */
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.lfo-all > .lfo5-settings .lfo5-bottom { justify-content: space-evenly !important; padding-left: 0 !important; padding-right: 0 !important; }

/* CUSTOM LFO's editor fills the box below its header, one unit in from each side (as every picture on the OSC page) */
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.lfo-all > .lfo5-main .ob-print { display: block !important; flex: 1 1 0 !important; min-height: 0 !important; margin: calc(var(--u) * 0.75) 0 0 !important; padding: 0 !important; overflow: visible !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.lfo-all > .lfo5-main .lfo5-edit { width: auto !important; height: 100% !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.lfo-all > .lfo5-main .lfo5-edit canvas { width: 100% !important; height: 100% !important; }

/* RUIN and PRESETS on the OSC page's unit grid (owner's call, 16 Dec), at its own scale (12 px to the unit): the
   columns the OSC boxes' (26.5 units, 0.5-unit gutters), every box with their padding, the header one unit tall */
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.grind-page.ruin-a { grid-template-rows: calc(var(--u) * 12) calc(var(--u) * (32 + 4 * var(--pad) + 0.5 - 0.5 - 12)) !important; gap: calc(var(--u) * 0.5) !important; padding: 0 !important; margin: 0 !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.grind-page .gr-chain { grid-template-columns: repeat(8, calc(var(--u) * (12 + var(--pad) - 0.25))) !important; gap: calc(var(--u) * 0.5) !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.grind-page .gr-edit { grid-template-columns: repeat(8, calc(var(--u) * (12 + var(--pad) - 0.25))) !important; gap: calc(var(--u) * 0.5) !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.grind-page :is(.gr-node, .gr-edit > .c.ob) { padding: calc(var(--u) * var(--pad)) !important; box-sizing: border-box !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.grind-page .gr-node-head { height: var(--u) !important; min-height: 0 !important; margin: 0 0 calc(var(--u) * 0.5) !important; padding: 0 !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.grind-page .gr-edit > .c.ob > .ob-head, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.grind-page .gr-row-head { height: var(--u) !important; min-height: 0 !important; margin-top: 0 !important; padding-top: 0 !important; }
/* RUIN's on / off rocker: two units tall (the switch itself, 0.4 of its drawing), its middle on the title row's, its right edge on the grid's */
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.grind-page .gr-master .gr-rocker { width: calc(var(--u) * 3.25) !important; height: calc(var(--u) * 2) !important; margin: calc(var(--u) * -0.5) 0 !important; margin-left: auto !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.grind-page .gr-master .gr-rocker svg { margin: -48px 0 0 -30px !important; transform: rotate(-90deg) scale(0.4) !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.preset-page { grid-template-columns: calc(var(--u) * (24 + 2 * var(--pad))) calc(var(--u) * (48 + 4 * var(--pad) + 0.5)) calc(var(--u) * (24 + 2 * var(--pad))) !important; gap: calc(var(--u) * 0.5) !important; padding: 0 !important; margin: 0 !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.preset-page > .pp-col { padding: calc(var(--u) * var(--pad)) !important; box-sizing: border-box !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.preset-page .pp-head { height: var(--u) !important; min-height: 0 !important; padding: 0 !important; margin-top: 0 !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.preset-page { grid-template-rows: minmax(0, 1fr) !important; overflow: hidden; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg.preset-page > .pp-col { min-height: 0 !important; height: auto !important; }

.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg * { font-family: 'LT Inter', Inter, sans-serif !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg { --knob-style: neo !important; --knob-body: #454545; --neo: 1; --lines: proto; background: transparent !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg :is(.c, .pp-col, .gr-node) { background: linear-gradient(180deg, #131313 0%, #111111 100%) !important; border: 1px solid #1e1e1e !important; border-top-color: #1c1c1c !important; border-radius: 5px !important; box-shadow: 0 2px 2px -1px rgba(0,0,0,0.75) !important; background-image: linear-gradient(180deg, #131313 0%, #111111 100%) !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg :is(.c, .pp-col, .gr-node)::before, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg :is(.c, .pp-col, .gr-node)::after { display: none !important; }
/* the header: the power square, the title in the box colour, a divider, the white dropdown with the big triangle */
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .ob-head, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-head, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .gr-node-head { align-items: center !important; gap: calc(var(--u) * 0.5) !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .ob-head > .power, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .ob-head > .ob-bar, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-head > .ob-bar, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .gr-node-head > .power { flex: none !important; width: var(--u) !important; min-width: var(--u) !important; height: var(--u) !important; border-radius: 1.5px !important; border: 0 !important; padding: 0 !important; margin: 0 !important;
  background: radial-gradient(75% 75% at 50% 50%, color-mix(in srgb, var(--knob-accent, #f20000) 55%, #fff) 0, var(--knob-accent, #f20000) 45%, color-mix(in srgb, var(--knob-accent, #f20000) 70%, #000) 100%) !important;
  box-shadow: inset 0 0 0 0.6px color-mix(in srgb, var(--knob-accent, #f20000) 50%, #000), 0 0 3px 0.5px color-mix(in srgb, var(--knob-accent, #f20000) 25%, transparent), 0 0 9px 2px color-mix(in srgb, var(--knob-accent, #f20000) 15%, transparent) !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg :is(.ob-head, .gr-node-head) > .power:not(.on) { background: linear-gradient(160deg, color-mix(in srgb, var(--knob-accent) 26%, #1d1d1f), color-mix(in srgb, var(--knob-accent) 13%, #0a0a0b)) !important; box-shadow: inset 0 0 0 0.6px #000 !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .gr-node-head > .power::before, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .gr-node-head > .power::after, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .ob-head > .power::before, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .ob-head > .power::after, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .ob-head > .ob-bar::before, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .ob-head > .ob-bar::after { display: none !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .c-title, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-title, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .gr-node-name { font-size: calc(13px / var(--k)) !important; font-weight: 600 !important; letter-spacing: calc(1.2px / var(--k)) !important; color: var(--knob-accent, #f20000) !important; text-transform: uppercase !important; text-shadow: none !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg :is(.c.is-off .ob-head > .c-title, .gr-node.is-off .gr-node-name) { color: #76767c !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .ob-head > .c-title + .sel, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .ob-head > .c-title + .lfo5-nums { border-left: 1px solid #343434; padding-left: calc(var(--u) * 0.5) !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .sel-name, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .lfo5-shape-name, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-sort, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-sort * { font-size: calc(12px / var(--k)) !important; font-weight: 400 !important; letter-spacing: calc(0.8px / var(--k)) !important; color: #ffffff !important; text-transform: uppercase; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg select.sel-name { appearance: none !important; -webkit-appearance: none !important; background-image: none !important; padding-right: calc(12px / var(--k)) !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .sel { position: relative; background: none !important; border: 0 !important; box-shadow: none !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .sel::after, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .lfo5-shape-btn::after { content: '' !important; position: absolute !important; right: 0 !important; top: 50% !important; left: auto !important; bottom: auto !important; width: calc(8px / var(--k)) !important; height: calc(5px / var(--k)) !important; margin-top: calc(-2.5px / var(--k)) !important; border: 0 !important; transform: none !important; background: #d4d4d8 !important;
  -webkit-mask: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'><path d='M0.5 0.5H9.5L5 5.5Z' fill='black'/></svg>") center/100% 100% no-repeat !important; pointer-events: none; display: block !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .lfo5-shape-btn { position: relative; padding-right: calc(14px / var(--k)) !important; background: none !important; border: 0 !important; box-shadow: none !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .lfo5-shape-caret, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .sel .sel-caret, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .lfo-target-arrow { display: none !important; }
/* labels grey, values and anything you can click white */
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .k-label, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .lfo5-heads span, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .gr-sub, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .gr-empty-n, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-count, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .fx-kind-sep { font-size: calc(10px / var(--k)) !important; font-weight: 500 !important; letter-spacing: calc(1px / var(--k)) !important; color: #a0a0a0 !important; text-transform: uppercase !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .fx-kind, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .led, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .led .lbl, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .gr-roll, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .seg { font-size: calc(10px / var(--k)) !important; font-weight: 500 !important; letter-spacing: calc(1px / var(--k)) !important; color: #a0a0a0 !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .fx-kind.on, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .led.on, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .led.on .lbl, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .gr-roll { color: #ffffff !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .chip-val, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .k-val, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .lfo5-rate-sel, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .fx-val, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .num-val { font-size: calc(11px / var(--k)) !important; font-weight: 600 !important; letter-spacing: calc(0.5px / var(--k)) !important; color: #ffffff !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .chip-label { font-size: calc(10px / var(--k)) !important; font-weight: 500 !important; color: #a0a0a0 !important; letter-spacing: calc(1px / var(--k)) !important; }
/* the prints glow in their box colour */
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg canvas:not(.knob) { filter: drop-shadow(0 0 calc(14px / var(--k)) color-mix(in srgb, var(--knob-accent, #888) 22%, transparent)); }
/* presets: names you can click white, the selected one in the shelf colour's square, counts grey */
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-shelf, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-shelf-name, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-item, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-name { font-size: calc(12px / var(--k)) !important; font-weight: 400 !important; letter-spacing: calc(0.4px / var(--k)) !important; color: #ffffff !important; text-transform: none !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-shelf:not(.on) .pp-shelf-name { color: #d8d8d8 !important; }
/* preset names (owner's call, 17 Dec): the fine look a sharp (retina) screen gives them. Light text on dark draws heavier on a
   standard screen, so there the names take the Light weight, which looks like the Regular on a sharp screen; smoothing as on a Mac */
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-name { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
@media (max-resolution: 1.5dppx) { .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-name { font-weight: 300 !important; } }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-shelf.on .pp-shelf-name { font-weight: 600 !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-shelf::before { background: var(--shelf, var(--knob-accent)) !important; box-shadow: 0 0 6px var(--shelf, var(--knob-accent)) !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-sub, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-meta, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-empty, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-detail-empty { color: #a0a0a0 !important; font-size: calc(10px / var(--k)) !important; letter-spacing: calc(1px / var(--k)) !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .tp-dense .k-label { font-size: calc(9px / var(--k)) !important; letter-spacing: calc(0.4px / var(--k)) !important; white-space: nowrap !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-shelf:not(.on)::before { opacity: 0 !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-big-name { font-size: calc(14px / var(--k)) !important; font-weight: 600 !important; letter-spacing: calc(1.2px / var(--k)) !important; color: #ffffff !important; text-transform: uppercase !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-text { color: #a0a0a0 !important; font-size: calc(11px / var(--k)) !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .pp-bar-label { color: #a0a0a0 !important; font-size: calc(9px / var(--k)) !important; letter-spacing: calc(1px / var(--k)) !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .gr-x { color: #a0a0a0 !important; }
/* buttons: no boxes, white type */
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .lfo5-num { color: #a0a0a0 !important; font-size: calc(11px / var(--k)) !important; font-weight: 600 !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .lfo5-num.on { color: #ffffff !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .lfo5-arrow, .v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .gr-plus { color: #d4d4d8 !important; }
.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2 .tpg .gr-plus { font-weight: 200 !important; }
`;

/**
 * Lay `el` (a tab's page) over the OSC boxes' region (OSC A's top-left to the filter envelope's bottom-right),
 * scaled to fit its natural size (1200 wide; `fill` stretches it to the region's height).
 */
export function placeTab(osc: HTMLElement, el: HTMLElement, mode: 'fit' | 'fill' | 'unit', cls: 'tpg' | 'tpo' = 'tpg'): void {
  const a = osc.querySelector<HTMLElement>('.box-osca'), z = osc.querySelector<HTMLElement>('.box-fenv');
  if (!a || !z) return;
  const fill = mode === 'fill';
  for (const p of ['position', 'left', 'top', 'width', 'height', 'transform', 'transform-origin', 'margin', 'z-index', 'box-sizing']) el.style.removeProperty(p);
  el.classList.remove('tpg', 'tpo');
  // natural size: the old page's width, its own height
  Object.assign(el.style, { position: 'absolute', width: '1200px', height: fill ? '' : 'auto', visibility: 'hidden', margin: '0' });
  const natW = 1200, natH = Math.max(1, el.offsetHeight);
  const par = (el.offsetParent as HTMLElement | null) ?? el.parentElement!;
  const pr = par.getBoundingClientRect(), s = pr.width / Math.max(1, par.offsetWidth);
  const ar = a.getBoundingClientRect(), zr = z.getBoundingClientRect();
  const L = (ar.left - pr.left) / s, T = (ar.top - pr.top) / s, W = (zr.right - ar.left) / s, H = (zr.bottom - ar.top) / s, u = ar.height / (16 + 2 * BOX_PAD) / s;
  // 'unit': the OSC page's own scale, 12 px to the unit, so every size on the page is the OSC boxes' size
  const k = mode === 'unit' ? u / 12 : fill ? W / natW : Math.min(W / natW, H / natH);
  el.style.setProperty('width', `${W / k}px`, 'important');
  el.style.setProperty('height', `${H / k}px`, 'important'); // (the old pages' height is an important 452px)
  Object.assign(el.style, { left: `${L}px`, top: `${T}px`, transform: `scale(${k})`, transformOrigin: '0 0', zIndex: '5', visibility: '', boxSizing: 'border-box' });
  if (cls === 'tpo') {
    // laid out by the OSC page's own layout (osc-grid.ts layFx): none of this file's look
    el.classList.add('tpo');
    el.style.setProperty('--u', `${u / k}px`);
    el.style.setProperty('--k', String(k));
    return;
  }
  markBoxes(el);
  el.classList.add('tpg');
  el.style.setProperty('--u', `${u / k}px`);
  el.style.setProperty('--k', String(k));
  el.style.setProperty('--pad', String(BOX_PAD));
  alignHeads(el);
  watch(el);
}

const watched = new WeakSet<HTMLElement>();
/** boxes the tab builds again (a preset shelf, a chain slot) get their colour and marks too */
function watch(el: HTMLElement): void {
  if (watched.has(el)) return;
  watched.add(el);
  let raf = 0;
  new MutationObserver(() => {
    if (raf || !el.classList.contains('tpg')) return;
    raf = requestAnimationFrame(() => { raf = 0; if (el.classList.contains('tpg')) markBoxes(el); });
  }).observe(el, { childList: true, subtree: true });
  el.addEventListener('click', () => requestAnimationFrame(() => { if (el.classList.contains('tpg')) alignHeads(el); }));
}

/** each box's colour (its own, else its old colour bar's) and the boxes with many knobs (smaller labels) */
export function markBoxes(el: HTMLElement): void {
  const on = el.classList.contains('tpg');
  el.classList.remove('tpg'); // the old colour bars read as they were
  for (const bx of el.querySelectorAll<HTMLElement>('.c, .pp-col, .gr-node')) {
    const acc = getComputedStyle(bx).getPropertyValue('--knob-accent').trim();
    const bar = bx.querySelector<HTMLElement>('.ob-bar, .power');
    const bc = bar ? getComputedStyle(bar).backgroundColor : '';
    if (bar && bc && bc !== 'rgba(0, 0, 0, 0)' && !bx.dataset.tpAcc && (!acc || bx.classList.contains('pp-col') || bx.classList.contains('box-wob'))) {
      bx.style.setProperty('--knob-accent', bc);
      bx.dataset.tpAcc = '1';
    }
    bx.classList.toggle('tp-dense', [...bx.querySelectorAll<HTMLElement>('.k:not(.k-tiny)')].filter((q) => q.offsetParent).length >= 5);
  }
  if (on) el.classList.add('tpg');
  alignHeads(el);
}

/** TARGET's DEPTH and OFFSET headings each right above their column of knobs (moved by what is left over, so it holds at any size).
 *  Each of the four custom LFOs has its own TARGET rows: each heading row is lined up with its own knobs, when it shows. */
function alignHeads(el: HTMLElement): void {
  for (const hb of el.querySelectorAll<HTMLElement>('.lfo5-heads')) {
    if (!hb.offsetParent) continue;
    const row = hb.parentElement?.querySelector<HTMLElement>('.lfo5-row .lfo5-dials');
    if (!row) continue;
    const knobs = [...row.querySelectorAll<HTMLElement>('.k')].filter((k) => k.offsetParent);
    [...hb.querySelectorAll<HTMLElement>(':scope > span')].forEach((h, i) => {
      const kn = knobs[i];
      if (!kn) return;
      h.style.translate = '';
      const hr = h.getBoundingClientRect(), kr = kn.getBoundingClientRect(), sc = hr.width / Math.max(1, h.offsetWidth) || 1;
      h.style.translate = `${(kr.left + kr.width / 2 - (hr.left + hr.width / 2)) / sc}px 0`;
    });
  }
}

/** a tab's page back to its own look */
export function unplaceTab(el: HTMLElement): void {
  if (!el.classList.contains('tpg') && !el.classList.contains('tpo')) return;
  el.classList.remove('tpg', 'tpo');
  for (const p of ['position', 'left', 'top', 'width', 'height', 'transform', 'transform-origin', 'margin', 'z-index', 'box-sizing', 'visibility', '--u', '--k']) el.style.removeProperty(p);
}

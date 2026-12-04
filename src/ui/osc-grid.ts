/**
 * The OSC page laid out on the owner's Grid Kid layout (26 Nov): a fixed 1877.26 x 1032.18 canvas, black gutters (5 px between boxes, 10 px to the wood),
 * every box on the exact px of the layout, 20 px (2 boxes) between and round the controls.
 *
 * Nothing here draws anything new: it moves and resizes the elements the page already has, at their own size
 * (one scale factor for the whole canvas), and `leave()` puts every touched element back, so the other tabs keep
 * their old look until they get theirs.
 */

type Rect = [number, number, number, number];

/** screen px per design px: the header strip (1711.04 px wide in the layout) is the old 1200 px page */
export const GRID_SCALE = 1711.04 / 1200;
export const GRID_W = 1877.26;
export const GRID_H = 1032.18;

/** the layout's boxes as the page uses them (Grid Kid, unrounded values) */
const BOX: Record<number, Rect> = {
  5: [0, 0, 81.97, 1032.18], 6: [91.97, 0, 1695.28, 103.35], 9: [1797.25, 0, 80.01, 1032.18],
  11: [91.97, 108.35, 420.07, 320.06], 12: [517.04, 108.35, 420.07, 320.06], 13: [942.11, 108.35, 420.07, 320.06], 14: [1367.18, 108.35, 420.07, 320.06],
  15: [91.97, 433.41, 420.07, 320.06], 17: [517.04, 433.41, 420.07, 320.06], 37: [942.11, 433.41, 420.07, 320.06], 38: [953.16, 444.48, 397.97, 297.91],
  39: [1367.18, 433.41, 420.07, 320.06], 40: [91.97, 758.47, 1695.28, 62.01], 42: [91.97, 825.48, 420.07, 206.7], 43: [91.97, 825.48, 280.05, 206.7],
  44: [374.81, 825.48, 1412.44, 206.7],
};
const PANELS = { osca: 11, oscb: 12, amp: 13, flt: 14, sub: 15, noise: 17, scope: 37, fenv: 39 } as const;
type PanelKey = keyof typeof PANELS;


// the power switch as a pill toggle (owner's pick, 4 Dec, from the look tests): off = an outlined pill with the
// knob at the left, on = a filled pill with the knob cut out at the right
const SVG_PILL_OFF = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black'><rect x='1.5' y='6' width='21' height='12' rx='6' stroke-width='1.5'/><circle cx='8' cy='12' r='3.2' fill='black' stroke='none'/></svg>";
const SVG_PILL_ON = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path fill-rule='evenodd' fill='black' d='M7.5 6h9a6 6 0 0 1 0 12h-9a6 6 0 0 1 0-12zM16 8.4a3.6 3.6 0 1 0 0 7.2a3.6 3.6 0 1 0 0-7.2z'/></svg>";

const SVG_CARET = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 9 6'><path d='M1 1l3.5 3.5L8 1' fill='none' stroke='black' stroke-width='1.5'/></svg>";

const d = (v: number): number => v / GRID_SCALE;
const q = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode): T => {
  const e = root.querySelector<T>(sel);
  if (!e) throw new Error(`osc-grid: missing ${sel}`);
  return e;
};
const qo = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode): T | null => root.querySelector<T>(sel);
const qa = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode): T[] => [...root.querySelectorAll<T>(sel)];

const CSS = `
.gk-led { display: flex !important; align-items: center !important; padding: 0 !important; margin: 0 !important; gap: 0 !important; white-space: nowrap !important; }
.gk-contents { display: contents !important; }
/* the wave / type dropdown as in the mock: the word, 6 px, a 9 x 6 chevron, all on one centre line */
.gk-sel { background: transparent !important; border: 0 !important; }
.gk-sel .sel-name { padding: 0 ${d(15)}px 0 0 !important; text-overflow: clip !important; font-weight: 500 !important; letter-spacing: 0 !important; }
.c.ob:not(.is-off) .gk-sel .sel-name { color: #e4e4e8 !important; }
.gk-sel::after { content: '' !important; position: absolute !important; left: auto !important; bottom: auto !important; right: 0 !important; top: 50% !important; width: ${d(9)}px !important; height: ${d(6)}px !important; margin: ${-d(3)}px 0 0 0 !important; padding: 0 !important; border: 0 !important; transform: none !important; background: #9a9aa0; -webkit-mask: url("data:image/svg+xml;utf8,${SVG_CARET}") center/100% 100% no-repeat; mask: url("data:image/svg+xml;utf8,${SVG_CARET}") center/100% 100% no-repeat; }
.c.ob:not(.is-off) .gk-sel::after { background: #d4d4d8; }
/* the header lights as in the mock: an 8 px dot, 6 px, the label at 11 px / 2 px */
.gk-led:not(.route) { gap: ${d(6)}px !important; }
.gk-led:not(.route) .lamp { width: ${d(8)}px !important; height: ${d(8)}px !important; min-width: 0 !important; border: 0 !important; border-radius: 50% !important; background: #2a2a2e !important; box-shadow: none !important; margin: 0 !important; }
.gk-led.on:not(.route) .lamp { background: var(--knob-accent, #fff) !important; box-shadow: 0 0 ${d(6)}px var(--knob-accent, #fff) !important; }
.gk-led:not(.route) .lamp { flex: none !important; aspect-ratio: 1 !important; }
.c.ob:not(.is-off) .c-title { color: #cfcfd4 !important; }
.c.ob.is-off .c-title { color: #76767c !important; }
.c.ob .chip-label { color: #76767c !important; }
.c.ob:not(.is-off) .chip-val { color: #e4e4e8 !important; }
.c.ob.is-off .chip-val { color: #76767c !important; }
.gk-led:not(.route) .lbl { font-size: ${d(11)}px !important; letter-spacing: ${d(2)}px !important; }
.v2 .gk-rpw.gk-rpw.gk-rpw { box-sizing: border-box !important; border-radius: 0 !important; border: 0 !important; background: transparent !important; box-shadow: none !important; padding: 0 !important; margin: 0 !important; flex: none !important; order: 0 !important; opacity: 1 !important; transform: none !important; }
.v2 .gk-rpw.gk-rpw.gk-rpw .lamp { display: none !important; }
.gk-rpw::before { content: ''; position: absolute; inset: 0; background: #4a4a50; -webkit-mask: url("data:image/svg+xml;utf8,${SVG_PILL_OFF}") center/100% 100% no-repeat; mask: url("data:image/svg+xml;utf8,${SVG_PILL_OFF}") center/100% 100% no-repeat; }
.gk-rpw.on::before, .gk-rpw.gk-bar::before { background: var(--knob-accent, #fff); -webkit-mask-image: url("data:image/svg+xml;utf8,${SVG_PILL_ON}"); mask-image: url("data:image/svg+xml;utf8,${SVG_PILL_ON}"); }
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

  constructor(private readonly page: HTMLElement, private readonly osc: HTMLElement) {}

  /** lay the OSC page out (again, if it already is) */
  enter(): void {
    if (this.active) this.restore();
    try {
      this.layout();
      this.active = true;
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
  }

  private scope(): HTMLElement[] {
    const roots = [this.osc, ...['.v2-top', '.v2-bottom', '.kb-strip'].map((s) => q(s, this.page)), ...qa('.wood', this.page)];
    return [...roots, ...roots.flatMap((r) => qa('*', r))];
  }

  private restore(): void {
    for (const u of this.undo.reverse()) u();
    this.undo = [];
    for (const [el, c] of this.added) el.classList.remove(c);
    this.added = [];
    for (const [el, st] of this.saved) {
      if (st === null) el.removeAttribute('style');
      else el.setAttribute('style', st);
    }
    this.saved.clear();
    for (const k of Object.keys(this.pageStyle)) this.page.style.setProperty(k, this.pageStyle[k]);
    this.pageStyle = {};
    this.styleEl?.remove();
    this.styleEl = null;
  }

  private ac(el: HTMLElement, ...cls: string[]): void {
    for (const c of cls) if (!el.classList.contains(c)) { el.classList.add(c); this.added.push([el, c]); }
  }

  private layout(): void {
    const page = this.page, osc = this.osc;
    for (const el of this.scope()) this.saved.set(el, el.getAttribute('style'));
    // the page: the canvas, measured at the layout's scale from the top-left of the window
    for (const p of ['position', 'left', 'top', 'width', 'height', 'padding', 'margin-left', 'transform', 'overflow']) this.pageStyle[p] = page.style.getPropertyValue(p);
    Object.assign(page.style, { position: 'fixed', left: '0px', top: '0px', marginLeft: '0px', padding: '0px', width: `${d(GRID_W)}px`, height: `${d(GRID_H)}px`, transform: `scale(${GRID_SCALE})`, overflow: 'visible' });
    this.styleEl = document.createElement('style');
    this.styleEl.textContent = CSS;
    document.head.append(this.styleEl);

    const R = (i: number): Rect => BOX[i];
    const S = GRID_SCALE;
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
      const p = panels[k], [ox, oy] = O[k], cl = p.clientLeft, org: [number, number] = [ox, oy], cy = oy + 30;
      const head = q('.ob-head', p); this.ac(head, 'gk-contents');
      const pw = qo(':scope > .ob-head > .power, :scope > .ob-head > .ob-bar', p);
      if (pw) { this.ac(pw, 'gk-rpw'); if (pw.classList.contains('ob-bar')) this.ac(pw, 'gk-bar'); put(pw, [ox + 20, oy + 20, 20, 20], org, cl); }
      const ttl = q('.c-title', head); imp(ttl, 'font-size', `${d(15)}px`); imp(ttl, 'letter-spacing', `${d(5)}px`);
      const tr = nat(ttl, ox + 60, cy, org, cl);
      if (o.sel) {
        const s = q('.sel', head); this.ac(s, 'gk-sel');
        const sn = q<HTMLSelectElement>('select', s); imp(sn, 'font-size', `${d(14)}px`); imp(sn, 'line-height', '1'); imp(sn, 'letter-spacing', '0'); imp(sn, 'font-weight', '500'); const cs = getComputedStyle(sn);
        const cx = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
        cx.font = `${cs.fontWeight} ${parseFloat(cs.fontSize) * S}px ${cs.fontFamily}`;
        const ls = (parseFloat(cs.letterSpacing) || 0) * S;
        const fit = (): void => {
          const t = sn.selectedOptions[0]?.textContent ?? '';
          s.style.width = `${d(cx.measureText(t).width + ls * t.length + 15)}px`;
        };
        const x = ox + 60 + tr.width + 18;
        put(s, [x, oy + 20, 0, 20], org, cl); s.style.display = 'flex'; s.style.height = `${d(20)}px`;
        Object.assign(sn.style, { width: '100%', height: '100%' });
        fit();
        // the wave / type changes later (a preset, a click): the box follows the text, so a long name is never cut
        const mo = new MutationObserver(fit); mo.observe(sn, { childList: true, subtree: true });
        sn.addEventListener('change', fit); this.undo.push(() => { mo.disconnect(); sn.removeEventListener('change', fit); });
      }
      if (o.chips) {
        // label over value, flush right on the 2-box margin: a row of chips, 2 boxes apart, packed against the right edge
        const right = o.chipsRight ?? 400, cont = q('.ob-chips', head);
        Object.assign(cont.style, { display: 'flex', flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'flex-start', gap: `${d(20)}px`, pointerEvents: 'none' });
        put(cont, [ox, oy + 20, right, null], org, cl); cont.style.height = 'auto';
        const cs = qa('.chip', cont);
        cs.forEach((c, i) => {
          Object.assign(c.style, { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', gap: `${d(7)}px`, padding: '0', whiteSpace: 'nowrap', position: 'static', pointerEvents: 'auto', flex: 'none' });
          imp(c, 'border', '0'); imp(c, 'background', 'transparent'); imp(c, 'width', 'auto'); imp(c, 'height', 'auto'); imp(c, 'margin', '0');
          const l = q('.chip-label', c), v = q('.chip-val', c);
          imp(l, 'font-size', `${d(9)}px`); imp(l, 'letter-spacing', `${d(2)}px`); imp(l, 'line-height', '1');
          imp(v, 'font-size', `${d(15)}px`); imp(v, 'line-height', '1');
          if (i === cs.length - 1) c.style.marginRight = `${-lsPx(l)}px`;   // the label's last letter-space is not ink
        });
      }
    };
    const print = (k: PanelKey): void => {
      const p = panels[k], [ox, oy] = O[k], pr = q('.ob-print', p);
      put(pr, [ox + 20, oy + 70, 380, 130], [ox, oy], p.clientLeft); Object.assign(pr.style, { padding: '0', display: 'block' });
      const c = qo('canvas', pr); if (c) Object.assign(c.style, { width: '100%', height: '100%', position: 'static', display: 'block' });
    };
    const knobs = (k: PanelKey, xs: number[]): void => {
      const p = panels[k], [ox, oy] = O[k], cl = p.clientLeft, org: [number, number] = [ox, oy];
      this.ac(q('.ob-dials', p), 'gk-contents');
      const ks = qa('.ob-dials > .k.k-lg', p).filter((e) => e.offsetWidth > 0);
      ks.forEach((kk, i) => {
        this.ac(kk, 'gk-contents');
        put(q('canvas.knob', kk), [ox + xs[i], oy + 220, 60, 60], org, cl);
        const lab = q('.k-label', kk); put(lab, [ox + xs[i], oy + 280, 60, 20], org, cl);
        Object.assign(lab.style, { display: 'flex', alignItems: 'center', justifyContent: 'center', whiteSpace: 'nowrap', overflow: 'visible', padding: '0', lineHeight: '1' });
        lab.style.paddingLeft = `${lsPx(lab)}px`;
        const v = qo('.k-val', kk); if (v) v.style.display = 'none';
      });
    };
    const even = (n: number): number[] => { const w = n * 60 + (n - 1) * 20, x0 = 20 + (380 - w) / 2; return Array.from({ length: n }, (_, i) => x0 + i * 80); };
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
      header(k, { sel: true, chips: true, chipsRight: 400 });
      this.ac(q('.ob-dials', p), 'gk-contents');
      const uni = q('.k.uni-dial', p);
      put(uni, [ox + 20, oy + 220, 60, 60], org, cl);
      Object.assign(uni.style, { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', padding: '0', minWidth: '0', maxWidth: 'none', flex: 'none', boxSizing: 'border-box', overflow: 'visible' });
      uni.style.setProperty('width', `${d(60)}px`, 'important'); uni.style.setProperty('height', `${d(80)}px`, 'important'); uni.style.setProperty('margin', '0', 'important');
      const ch = q('.chip', uni);
      Object.assign(ch.style, { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0', padding: '0' });
      ch.style.setProperty('width', `${d(60)}px`, 'important'); ch.style.setProperty('height', `${d(60)}px`, 'important');
      const lab = q('.chip-label', ch); uni.appendChild(lab); this.undo.push(() => ch.insertBefore(lab, ch.firstChild));
      slotLabel(lab);
      knobs(k, [100, 180, 260, 340]);
    }
    // --- AMP
    header('amp', {}); print('amp'); knobs('amp', even(4));
    // --- FILTER: lights box, ENV box, then Cutoff, Res, Drive (five 60 px slots)
    {
      const k: PanelKey = 'flt', p = panels[k], [ox, oy] = O[k], cl = p.clientLeft, org: [number, number] = [ox, oy];
      header(k, { sel: true });
      { const kb = q('.key-led', p); ledAt(k, kb, 400, 30, 'KEY'); lights.push([kb, 'top', oy + 20, ox + 400]); }
      print(k);
      this.ac(q('.ob-dials', p), 'gk-contents'); this.ac(q('.ob-routes', p), 'gk-contents');
      const ledC = (btn: HTMLElement, cx: number, cy: number): void => {
        this.ac(btn, 'gk-led');
        const par = btn.offsetParent as HTMLElement, pr = par.getBoundingClientRect(), o2: [number, number] = [pr.left + par.clientLeft * S, pr.top + par.clientTop * S];
        Object.assign(btn.style, { width: 'auto', height: 'auto', position: 'absolute', flexDirection: 'row' });
        const r = nat(btn, ox + cx, oy + cy, o2, 0, false);
        nat(btn, ox + cx - r.width / 2, oy + cy, o2, 0, false);
      };
      ['route-a', 'route-b', 'route-s', 'route-n'].forEach((c, i) => ledC(q('.' + c, p), 20 + 15 + 30 * (i % 2), 235 + 10 + 30 * ((i / 2) | 0)));
      const es = q('.envn-stack', p); this.ac(es, 'gk-contents');
      const en = q('.envn', es);
      put(en, [ox + 100, oy + 220, 60, 80], org, cl);
      Object.assign(en.style, { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', gap: '0', padding: '0', margin: '0' });
      en.style.setProperty('width', `${d(60)}px`, 'important'); en.style.setProperty('height', `${d(80)}px`, 'important'); en.style.setProperty('margin', '0', 'important');
      const val = q('.envn-val', en), lab = q('.envn-label', en);
      en.appendChild(lab); this.undo.push(() => en.insertBefore(lab, en.firstChild));
      Object.assign(val.style, { display: 'flex', alignItems: 'center', justifyContent: 'center', height: `${d(60)}px`, width: `${d(60)}px` });
      slotLabel(lab);
      knobs(k, [180, 260, 340]);
    }
    // --- SUB, NOISE, FILTER ENVELOPE
    { const k: PanelKey = 'sub', oy = O[k][1];
      header(k, { sel: true, chips: true, chipsRight: 400 }); print(k); knobs(k, even(2));
      // DI: 2 boxes right of the LEVEL knob (which ends at 280), its middle on the knob's middle line (250)
      const di = q('.direct-out', panels[k]); ledAt(k, di, even(2)[1] + 60 + 20, 250, 'DI', true); lights.push([di, 'mid', oy + 250, null]); }
    { const k: PanelKey = 'noise', p = panels[k], oy = O[k][1]; const corner = q('.ob-corner', p); Object.assign(corner.style, { position: 'static', display: 'block' }); print(k);
      // no Tone knob on this page (still in All controls): Density, Tail, Lo cut, Level in the first four slots; KEY over DI take the fifth
      for (const kk of qa('.ob-dials > .k.k-lg', p)) if (qo('.k-label', kk)?.textContent?.trim().toLowerCase() === 'tone') kk.style.display = 'none';
      header(k, { sel: true, chips: true, chipsRight: 400 }); knobs(k, [20, 100, 180, 260]);
      const kb = q('button', corner), db = q('.direct-out', p);
      ledAt(k, kb, 340, 240, 'KEY', true); ledAt(k, db, 340, 260, 'DI', true);
      lights.push([kb, 'mid', oy + 240, null], [db, 'mid', oy + 260, null]); }
    header('fenv', {}); print('fenv'); knobs('fenv', even(4));
    // --- the scope
    { const p = panels.scope, g = q('.scope-glass', p); put(g, R(38), O.scope, p.clientLeft); const c = qo('canvas', g); if (c) Object.assign(c.style, { width: '100%', height: '100%' }); }

    // --- the header strip (box 6; the light bar is its middle row): logo against the left edge, preset in the middle, tabs on the right
    {
      const r6 = R(6), top = q('.v2-top', page);
      put(top, r6);
      Object.assign(top.style, { display: 'block', padding: '0', overflow: 'visible', boxSizing: 'border-box' });
      const org: [number, number] = [r6[0], r6[1]], cy = 34.45 * 1.5;
      // the lock-up as on the website: RUIN-1 and SYNTHESIZER the same width, the triangle running from the top of the
      // RUIN-1 capitals to the baseline of SYNTHESIZER (Inter: caps start .137 em under the line box, baseline .864 em)
      const logo = q('.v2-logo', top), brand = q('.v2-brand', top), nm = q('.brand-name', brand), sb = q('.brand-sub', brand);
      brand.style.transform = 'none'; nat(brand, r6[0] + 200, cy, org);
      const px = (el: HTMLElement, prop: string): number => parseFloat(getComputedStyle(el).getPropertyValue(prop)) || 0;
      const visN = nm.getBoundingClientRect().width - px(nm, 'letter-spacing') * S;
      const sw0 = sb.getBoundingClientRect().width - 11 * px(sb, 'letter-spacing') * S;
      sb.style.setProperty('letter-spacing', `${(visN - sw0) / 10 / S}px`, 'important');
      const nr = nm.getBoundingClientRect(), fs = px(nm, 'font-size') * S, fs2 = px(sb, 'font-size') * S;
      const capTop = nr.top + 0.137 * fs, base = sb.getBoundingClientRect().top + 0.864 * fs2;
      logo.style.setProperty('--logo-h', `${d(base - capTop)}px`);
      logo.style.margin = '0';
      put(logo, [r6[0], capTop, null, null], org);
      const lr = logo.getBoundingClientRect();
      const bx = lr.right + 14;
      brand.style.left = `${d(bx - org[0])}px`;
      const ps = q('.pre-sel', top); ps.style.cssText += ';position:absolute;transform:none;width:auto';
      const w0 = ps.getBoundingClientRect().width; nat(ps, r6[0] + r6[2] / 2 - w0 / 2, cy, org);
      const tr = q('.v2-top-right', top); tr.style.cssText += ';position:absolute;transform:none;width:auto;display:flex';
      nat(tr, r6[0] + r6[2] - 6, cy, org, 0, true);
    }
    // --- the play bar (box 40) and the wheels + piano
    { const b = q('.v2-bottom', page); put(b, R(40)); b.style.alignItems = 'center'; }
    {
      const ks = q('.kb-strip', page), r42 = R(42);
      put(ks, r42); Object.assign(ks.style, { display: 'block', padding: '0', width: `${d(1695.28)}px` });
      const org: [number, number] = [r42[0], r42[1]], cl = ks.clientLeft;
      const side = q('.kb-side', ks), r43 = R(43);
      put(side, r43, org, cl); Object.assign(side.style, { padding: '0', display: 'block' });
      const wh = q('.kb-wheels', side), info = q('.kb-info', side);
      const k = (206.7 - 40) / wh.getBoundingClientRect().height;
      put(wh, [r43[0] + 20, r43[1] + 20, null, null], org, side.clientLeft); wh.style.transformOrigin = '0 0'; wh.style.transform = `scale(${k})`;
      const ix = r43[0] + 20 + wh.getBoundingClientRect().width + 10;
      put(info, [ix, r43[1] + 20, null, null], org, side.clientLeft); info.style.width = `${d(r43[0] + r43[2] - 20 - ix)}px`;
      const r44 = R(44), keys = q('.kb-keys', ks);
      put(keys, r44, org, cl); keys.style.transformOrigin = '0 0';
      keys.style.width = '998px'; keys.style.height = '144px'; keys.style.transform = `scale(${d(r44[2]) / 998}, ${d(r44[3]) / 144})`;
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
        const p = panels[k], y = O[k][1] + 30;
        { const ti = qo('.ob-head > .c-title', p), i = ti && ink(ti); if (ti && i) shift(ti, y + 1.8 - (i[0] + i[1]) / 2); }
        const sn = qo<HTMLSelectElement>('.sel select.sel-name', p);
        if (sn) { const i = inkSel(sn); shift(sn, y - (i[0] + i[1]) / 2); }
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
    // the page keeps the canvas size; its position and scale are the window fit's (synth-view.ts)
    for (const p of ['position', 'left', 'top']) page.style.removeProperty(p);
    page.style.setProperty('margin-left', this.pageStyle['margin-left']);
    page.style.setProperty('transform', this.pageStyle['transform']);
  }
}

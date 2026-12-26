// DEV ONLY colour tuner for the owner, on the published prototype (never in the synth's source): a ball on each colour we
// are deciding opens saturation, brightness and hex; Save (with undo / redo beside it) stores the values for Claude.
// The colours change live in the running synth: each box's accent, the routing lights, the logo and the wood.
(() => {
  const START = { logo: '#f25d07', osca: '#f20000', oscb: '#f23005', amp: '#129b82', filter: '#7174da', sub: '#9f62d8', noise: '#c09b6d', wood: '#261c17', panel: '#161616', strip: '#161616', bg: '#000000', knob: '#636363', phaser: '#c258a4', bevL: '#ffffff', bevLa: .23, bevD: '#000000', bevDa: .6, shad: '#000000', shadA: 1, tint: '#f20000', tintA: .05 };
  // the knob's bevel layers: each has a transparency (0..1) beside its colour; the colour edge follows each knob's own box colour
  const AL = { bevL: 'bevLa', bevD: 'bevDa', shad: 'shadA', tint: 'tintA' };
  const NAME = { logo: 'Logo', osca: 'OSC A', oscb: 'OSC B', amp: 'Amp envelope', filter: 'Filter + filter envelope', sub: 'Sub', noise: 'Noise', wood: 'Wood', panel: 'Boxes (all boxes, the play bar and the keyboard strip)', strip: 'Strips (play bar + keyboard)', bg: 'Background', knob: 'Knobs', phaser: 'Pink (the pitch shifter on FX and the phaser on RUIN)', bevL: 'Knob: thin light edge (top)', bevD: 'Knob: thin dark edge (bottom)', shad: 'Knob: shadow underneath', tint: 'Knobs: coloured top edge (opacity, every knob on the OSC page)' };
  const BOXES = { osca: ['.box-osca', '.route-a'], oscb: ['.box-oscb', '.route-b'], amp: ['.box-amp'], filter: ['.box-flt', '.box-fenv'], sub: ['.box-sub', '.route-s'], noise: ['.box-noise', '.route-n'] };
  const col = { ...START };
  const store = { get: (k) => { try { return JSON.parse(localStorage.getItem('ptuner:' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('ptuner:' + k, JSON.stringify(v)); } catch {} } };
  // ---- colour maths (HSL, 0..1)
  const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const rgb2hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
  const rgb2hsl = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const d = mx - mn, s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, s, l]; };
  const hsl2rgb = (h, s, l) => { if (!s) return [l, l, l]; const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; return [f(h + 1 / 3), f(h), f(h - 1 / 3)]; };
  const hsl = (h) => rgb2hsl(...hex2rgb(h));

  // ---- apply to the running synth
  const live = document.createElement('style'); document.head.append(live);
  // the wood: its grain turned grey and lifted, then multiplied by the colour, so its average is the colour and the grain stays
  const WOOD_GREY = 200;
  // the colour layer sits beside each cheek (not inside it: the cheek's grey filter would grey it too), over it exactly
  const woodOverlay = () => { for (const w of document.querySelectorAll('.v2 .wood')) { let o = w.nextElementSibling;
    if (!o?.classList.contains('tw-wood')) { o = document.createElement('i'); o.className = 'tw-wood'; w.after(o); }
    const cs = getComputedStyle(w); Object.assign(o.style, { left: cs.left, right: cs.right, top: cs.top, width: cs.width, height: cs.height }); } };
  // ---- the worn textures, recoloured: every pixel keeps its difference from the texture's average (so the dust, scratches,
  // mottling and lit rim stay exactly where they are) and the average becomes your colour; brighter colours get a little
  // more contrast so the detail doesn't wash out
  const TEX = { panel: ['--grimm-panel', '--dust', '--dust-node', '--dust-wide'], strip: ['--grimm-bar', '--grimm-strip'] };
  const origTex = {}; let tintSeq = 0;
  const shiftTo = (hex, from, base) => rgb2hex(...hex2rgb(from).map((v, i) => v * hex2rgb(hex)[i] / Math.max(.004, hex2rgb(base)[i])));
  const loadTex = (v) => origTex[v] ??= new Promise((res) => { const pg = document.querySelector('.v2'), raw = pg && pg.style.getPropertyValue(v).trim(), m = /^url\(["']?(.*?)["']?\)$/.exec(raw || '');
    if (!m) { delete origTex[v]; return res(null); } const im = new Image(); im.onload = () => { const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d'); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, cv.width, cv.height), mean = [0, 0, 0]; for (let i = 0; i < d.data.length; i += 4) for (let c = 0; c < 3; c++) mean[c] += d.data[i + c];
      res({ raw, d, mean: mean.map((x) => x / (d.data.length / 4)) }); }; im.onerror = () => res(null); im.src = m[1]; });
  const tinted = (o, hex) => { const t = hex2rgb(hex).map((v) => v * 255), L = (t[0] + t[1] + t[2]) / 3, gain = 1 + L / 48, cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.width = o.d.width; cv.height = o.d.height; const out = g.createImageData(cv.width, cv.height);
    for (let i = 0; i < o.d.data.length; i += 4) { for (let c = 0; c < 3; c++) out.data[i + c] = t[c] + (o.d.data[i + c] - o.mean[c]) * gain; out.data[i + 3] = o.d.data[i + 3]; }
    g.putImageData(out, 0, 0); return `url(${cv.toDataURL()})`; };
  const tintAll = async () => { try { await tintAll2(); } catch (e) { console.log('TINT ERR', e && e.message); } };
  const tintAll2 = async (tries = 0) => { const my = ++tintSeq, pg = document.querySelector('.v2');
    // the tuner can load before the synth has built its page and set its textures: ask again until they are there
    if (!pg || !pg.style.getPropertyValue('--grimm-panel')) { if (tries < 50) setTimeout(() => { if (my === tintSeq) tintAll2(tries + 1); }, 200); return; }
    for (const [k, vars] of Object.entries(TEX)) for (const v of vars) { const o = await loadTex(v); if (!o || my !== tintSeq) continue;
      pg.style.setProperty(v, col[k].toLowerCase() === START[k].toLowerCase() ? o.raw : tinted(o, col[k])); } };
  let repaintQueued = false;
  const apply = () => {
    // the OSC page's colours lead: setting the shared names moves every tied box too (LFOs, RUIN, FX, the routes)
    const TIE = { osca: 'red', oscb: 'orange', amp: 'green', filter: 'blue', sub: 'purple', noise: 'sand', phaser: 'phaser' };
    const rules = [`.v2.v2.v2{${Object.entries(TIE).map(([k, n]) => `--c-${n}:${col[k]}`).join(';')}}`];
    // the boxes and bars (every page's boxes, the play bar, the keyboard strip and the wheels' side), the background
    // black (round the boxes, the header bar), the knobs' caps
    const V = '.v2.v2.v2';
    // each surface is set on its own, and only once you change it from the synth's own: until then its worn texture stays.
    // (V5 is stronger than the OSC page's own rules, so these win there too)
    const V5 = '.v2.v2.v2.v2.v2', moved = (k) => col[k].toLowerCase() !== START[k].toLowerCase(), flat = (c) => `background:${c}!important;background-image:none!important`;
    // one colour for every box, the play bar and the keyboard strip: the Boxes ball on the scope (the Strips ball is gone; owner, 26 Dec)
    col.strip = moved('panel') ? col.panel : START.strip;
    // boxes and strips keep their worn texture: its colour is shifted to yours (tintAll below), the dust, scratches and rim stay
    if (moved('strip')) rules.push(`${V5} .kb-strip{${flat(col.strip)}}`);   // (exactly your colour: owner, 26 Dec)
    if (moved('bg')) rules.push(`html,body,.v2-wrap,${V5},${V5} .osc-page,${V5} .v2-top,${V5} .v2-main{${flat(col.bg)}}`);
    // the boxes and the play bar are a plain graphite gradient on the OSC page: its two ends are shifted to your colour
    // (exactly your colour, flat: the same setting gives the same colour on the boxes, the play bar and the keyboard strip; owner, 26 Dec)
    if (moved('panel')) rules.push(`.v2.v2.v2{--t-panel-a:${col.panel};--t-panel-b:${col.panel}}`);
    if (moved('strip')) rules.push(`.v2.v2.v2{--t-strip-a:${col.strip};--t-strip-b:${col.strip}}`);
    // the page's own painted background (the worn grain) reads these two: the colour, and "no grain" once you move it
    if (moved('bg')) rules.push(`.v2.v2.v2{--t-bg:${col.bg};--t-bg-img:none}`);
    // the wood cheeks: your colour laid over the grain (keeps its light and dark), then brightened or darkened to your colour's lightness
    if (moved('wood')) rules.push(`.v2.v2.v2{--t-wood-top:linear-gradient(${col.wood},${col.wood});--t-wood-bm:color;--t-wood-b:${Math.max(.3, Math.min(3.5, hsl(col.wood)[2] / Math.max(.02, hsl(START.wood)[2])))}}`);
    rules.push(`.v2.v2.v2{--kb-light-c:${col.bevL};--kb-light-a:${col.bevLa};--kb-dark-c:${col.bevD};--kb-dark-a:${col.bevDa};--kb-shadow-c:${col.shad};--kb-shadow-a:${col.shadA}}${V} .osc-page{--kb-tint-a:${col.tintA}}`);
    if (moved('knob')) rules.push(`${V5},${V5} .osc-page{--knob-body:${col.knob}!important}`);
    // the wood is left alone: it is coloured in code now (the Grimm wood). Bleaching it here and tinting it back with a
    // layer beside it made it white whenever that layer went missing (owner's white-wood bug, 27 Nov to 7 Dec)
    rules.push(`.v2 .v2-logo svg path{stroke:${col.logo}!important}.v2 .v2-logo svg path[fill]{fill:${col.logo}!important}`);
    // the OSC page's boxes read --t-<box> (set only for a colour you moved, so the page keeps its own colours until then), with a darker and a lighter tone of it
    const mixH = (h, o, t) => rgb2hex(...hex2rgb(h).map((v, i) => v * (1 - t) + hex2rgb(o)[i] * t)), tv = [];
    for (const k of ['osca', 'oscb', 'amp', 'filter', 'sub', 'noise']) if (moved(k)) tv.push(`--t-${k}:${col[k]}`, `--t-${k}-deep:${mixH(col[k], '#000000', .4)}`, `--t-${k}-lit:${mixH(col[k], '#ffffff', .25)}`);
    if (tv.length) rules.push(`.v2.v2.v2{${tv.join(';')}}`);
    live.textContent = rules.join('\n'); tintAll();
    balls.forEach((bl) => (bl.style.background = col[bl.dataset.k]));
    if (!repaintQueued) { repaintQueued = true; requestAnimationFrame(() => { repaintQueued = false; dispatchEvent(new Event('ruin:repaint')); }); }
  };

  // ---- undo / redo: every finished change is a step
  const hist = [{ ...col }]; let at = 0;
  const step = () => { const now = JSON.stringify(col); if (now === JSON.stringify(hist[at])) return; hist.splice(at + 1); hist.push({ ...col }); at = hist.length - 1; arrows(); };
  const go = (d) => { const n = at + d; if (n < 0 || n >= hist.length) return; at = n; Object.assign(col, hist[at]); apply(); panelSync?.(); arrows(); };

  // ---- UI
  const UI = document.createElement('style'); UI.textContent = `
  .tb{position:fixed;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #000,0 2px 8px #000;cursor:pointer;z-index:9000;padding:0}
  .tb:hover{transform:scale(1.25)}
  .tp{position:fixed;z-index:9100;width:260px;padding:16px;background:#0d0b0a;border:1px solid #3a3330;box-shadow:0 12px 40px #000;font:500 12px system-ui,sans-serif;color:#ece8e4;letter-spacing:.04em}
  .tp h4{font-weight:600;font-size:12px;letter-spacing:.18em;text-transform:uppercase;margin:0 0 12px;display:flex;align-items:center;gap:10px;cursor:grab}.tp h4 i{width:22px;height:22px;display:inline-block;border:1px solid #fff3}.tp h4:after{content:'⠿';margin-left:auto;color:#55504c;font-size:14px}
  .tp label{display:block;margin-top:12px;color:#9b958f;font-size:10px;letter-spacing:.2em;text-transform:uppercase}.tp label b{float:right;color:#ece8e4;font-weight:500}
  .tp input[type=range]{width:100%;margin-top:8px;accent-color:#f23005}.tp input[type=text]{width:100%;box-sizing:border-box;margin-top:8px;height:34px;padding:0 10px;background:#000;border:1px solid #4a4542;color:#ece8e4;font:500 14px ui-monospace,monospace;letter-spacing:.06em}
  .tp .row2{display:flex;justify-content:space-between;margin-top:14px}.tp button{height:28px;padding:0 12px;background:none;border:1px solid #4a4542;color:#ece8e4;font:600 10px system-ui;letter-spacing:.18em;text-transform:uppercase;cursor:pointer}
  .tbar{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:9200;display:flex;gap:6px;box-shadow:0 4px 20px #000}
  .tsave{height:40px;padding:0 22px;background:#ece8e4;color:#000;border:0;font:600 12px system-ui,sans-serif;letter-spacing:.22em;text-transform:uppercase;cursor:grab}
  .tsave.ok{background:#129b82}.tarr{width:40px;height:40px;background:#ece8e4;color:#000;border:0;font:600 16px system-ui;cursor:pointer;padding:0}.tarr:disabled{opacity:.3;cursor:default}
  .tmsg{position:fixed;top:60px;left:50%;transform:translateX(-50%);z-index:9200;max-width:560px;padding:10px 14px;background:#0d0b0a;border:1px solid #3a3330;font:400 12px system-ui;color:#ece8e4;display:none;white-space:pre-wrap}
  .ttog{position:fixed;left:10px;top:50%;transform:translateY(-50%);z-index:9300;width:30px;height:30px;border-radius:50%;border:1px solid #4a4542;background:#0d0b0a;color:#9b958f;font:600 13px system-ui;cursor:pointer;opacity:.55;display:grid;place-items:center;padding:0}
  .ttog:hover{opacity:1;color:#ece8e4}
  body.tuner-off .tb,body.tuner-off .tp,body.tuner-off .tbar,body.tuner-off .tmsg{display:none!important}`;
  document.head.append(UI);
  const draggable = (el, handle, key, onClick) => { let sx, sy, ox, oy, moved = false, down = false; handle.style.touchAction = 'none';
    handle.addEventListener('pointerdown', (e) => { if (e.target.closest('input,.tarr,.tp button')) return; down = true; moved = false; sx = e.clientX; sy = e.clientY; const r = el.getBoundingClientRect(); ox = r.left; oy = r.top; handle.setPointerCapture(e.pointerId); });
    handle.addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (!moved && Math.hypot(dx, dy) < 4) return; moved = true;
      Object.assign(el.style, { left: `${Math.max(0, Math.min(innerWidth - el.offsetWidth, ox + dx))}px`, top: `${Math.max(0, Math.min(innerHeight - el.offsetHeight, oy + dy))}px`, transform: 'none' }); });
    handle.addEventListener('pointerup', (e) => { if (!down) return; down = false; if (moved) { if (key) store.set(key, [el.style.left, el.style.top]); } else onClick?.(e); }); };

  // balls: on each box's header (right end), the logo and the two cheeks; they follow the synth as it scales or scrolls
  const balls = [];
  const SPOTS = [['logo', '.v2-logo', 1, 0], ['osca', '.box-osca', .9, .08], ['oscb', '.box-oscb', .9, .08], ['amp', '.box-amp', .9, .08], ['filter', '.box-flt', .9, .08],
    ['sub', '.box-sub', .9, .08], ['noise', '.box-noise', .9, .08], ['filter', '.box-fenv', .9, .08],
    ['panel', '.box-scope', .5, .5], ['bg', '.v2-brand', 1, .5], ['knob', '.box-amp canvas.knob', .5, .5], ['bevL', '.box-amp canvas.knob@1', .5, .5], ['bevD', '.box-amp canvas.knob@2', .5, .5], ['shad', '.box-amp canvas.knob@3', .5, .5], ['tint', '.box-amp canvas.knob@3', 1.6, .5], ['phaser', '.box-phaser', .9, .08],
    ['wood', '.wood-l', .5, .5], ['wood', '.wood-r', .5, .5]];   // (the Wood balls, back on the two cheeks: owner, 26 Dec)
  for (const [k, sel, fx, fy] of SPOTS) { const b = document.createElement('button'); b.className = 'tb'; b.title = NAME[k]; b.dataset.k = k; b.dataset.sel = sel; b.dataset.fx = fx; b.dataset.fy = fy;
    b.style.background = col[k]; // each ball shows its colour from the start
    b.addEventListener('click', (e) => { e.stopPropagation(); open(k, b); }); document.body.append(b); balls.push(b); }
  const place = () => { for (const b of balls) { const [s1, s2] = b.dataset.sel.split('|'), [sb, si = '0'] = s1.split('@'), e = document.querySelectorAll(sb)[+si], r0 = e?.getBoundingClientRect();
      // a ball can take its x from one part and its y from another (the boxes' ball: under the scope, on the long bar)
      const r = r0 && s2 ? (() => { const y = document.querySelector(s2)?.getBoundingClientRect(); return y ? { left: r0.left, width: r0.width, top: y.top, height: y.height } : null; })() : r0;
      if (!r || !r.width || getComputedStyle(e).visibility === 'hidden' || e.offsetParent === null) { b.style.visibility = 'hidden'; continue; }
      b.style.visibility = ''; b.style.left = `${r.left + r.width * b.dataset.fx}px`; b.style.top = `${r.top + r.height * b.dataset.fy}px`; }
    if (document.querySelector('.tw-wood')) woodOverlay();
    requestAnimationFrame(place); };

  // the menu
  let panel = null, panelSync = null;
  const open = (k, anchor) => { panel?.remove(); panel = document.createElement('div'); panel.className = 'tp';
    panel.innerHTML = `<h4><i></i>${NAME[k]}</h4>${k === 'tint' ? '' : `<label>Saturation <b class="sv"></b></label><input type="range" class="s" min="0" max="100" step="1"><label>Brightness <b class="lv"></b></label><input type="range" class="l" min="0" max="100" step="1"><label>Hex</label><input type="text" class="hx" maxlength="7" spellcheck="false">`}${AL[k] ? `<label>Transparency (100 = solid) <b class="av"></b></label><input type="range" class="a" min="0" max="100" step="1">` : ''}<div class="row2"><button class="rs">Reset</button><button class="cl">Close</button></div>`;
    document.body.append(panel); const r = anchor.getBoundingClientRect(), keep = store.get('panel');
    if (keep) [panel.style.left, panel.style.top] = keep; else { panel.style.left = `${Math.min(innerWidth - 280, Math.max(10, r.right + 12))}px`; panel.style.top = `${Math.min(innerHeight - 300, Math.max(60, r.top - 20))}px`; }
    const $ = (q) => panel.querySelector(q); draggable(panel, $('h4'), 'panel');
    let hue = hsl(col[k])[0];
    const show = () => { if ($('.a')) { $('.a').value = Math.round(col[AL[k]] * 100); $('.av').textContent = $('.a').value; } if (!$('.s')) { $('h4 i').style.background = col[k]; return; } const [, s2, l2] = hsl(col[k]); $('.s').value = Math.round(s2 * 100); $('.l').value = Math.round(l2 * 100); $('.sv').textContent = $('.s').value; $('.lv').textContent = $('.l').value; $('.hx').value = col[k]; $('h4 i').style.background = col[k]; };
    panelSync = () => { if (panel) { hue = hsl(col[k])[0]; show(); } };
    if ($('.a')) { $('.a').addEventListener('input', () => { col[AL[k]] = $('.a').value / 100; $('.av').textContent = $('.a').value; apply(); }); $('.a').addEventListener('change', step); }
    const slide = () => { col[k] = rgb2hex(...hsl2rgb(hue, $('.s').value / 100, $('.l').value / 100)); $('.sv').textContent = $('.s').value; $('.lv').textContent = $('.l').value; $('.hx').value = col[k]; $('h4 i').style.background = col[k]; apply(); };
    if ($('.s')) { $('.s').addEventListener('input', slide); $('.l').addEventListener('input', slide); $('.s').addEventListener('change', step); $('.l').addEventListener('change', step); }
    $('.hx')?.addEventListener('input', () => { const m = /^#?([0-9a-f]{6})$/i.exec($('.hx').value.trim()); if (!m) return; col[k] = '#' + m[1].toLowerCase(); hue = hsl(col[k])[0]; show(); apply(); step(); });
    $('.rs').addEventListener('click', () => { col[k] = START[k]; if (AL[k]) col[AL[k]] = START[AL[k]]; hue = hsl(col[k])[0]; show(); apply(); step(); });
    $('.cl').addEventListener('click', () => { panel.remove(); panel = null; panelSync = null; });
    panel.addEventListener('click', (e) => e.stopPropagation()); show(); };
  document.addEventListener('click', (e) => { if (panel && !e.target.closest('.tbar,.ttog')) { panel.remove(); panel = null; panelSync = null; } });

  // Save, with undo / redo to its right; the whole bar moves when you drag Save
  const bar = document.createElement('div'); bar.className = 'tbar';
  const save = document.createElement('button'); save.className = 'tsave'; save.textContent = 'Save colours';
  const back = document.createElement('button'); back.className = 'tarr'; back.textContent = '↶'; back.title = 'Undo';
  const fwd = document.createElement('button'); fwd.className = 'tarr'; fwd.textContent = '↷'; fwd.title = 'Redo';
  bar.append(save, back, fwd); document.body.append(bar);
  const arrows = () => { back.disabled = at <= 0; fwd.disabled = at >= hist.length - 1; };
  back.addEventListener('click', (e) => { e.stopPropagation(); go(-1); }); fwd.addEventListener('click', (e) => { e.stopPropagation(); go(1); });
  const msg = document.createElement('div'); msg.className = 'tmsg'; document.body.append(msg);
  const kb = store.get('save'); if (kb) Object.assign(bar.style, { left: kb[0], top: kb[1], transform: 'none' });
  let db = null;
  const doSave = async () => { const data = { colors: { ...col }, savedAt: new Date().toISOString() };
    try { if (!db) throw new Error('no store'); await db.doc('tuning/current').set(data); save.textContent = 'Saved ✓'; save.classList.add('ok'); msg.style.display = 'none'; setTimeout(() => { save.textContent = 'Save colours'; save.classList.remove('ok'); }, 2200); }
    catch { const txt = Object.entries(col).map(([k, v]) => `${NAME[k]}: ${v}`).join('\n'); try { await navigator.clipboard.writeText(txt); } catch {}
      msg.textContent = `Couldn't save here. Your colours (also copied, paste them to Claude):\n${txt}`; msg.style.display = 'block'; } };
  draggable(bar, save, 'save', doSave); save.addEventListener('click', (e) => e.stopPropagation());
  // the switch on the far left: off by default (the synth as it is); on shows the balls, the menu and Save
  const tog = document.createElement('button'); tog.className = 'ttog'; tog.title = 'Colour tuner on / off'; tog.textContent = '◐'; document.body.append(tog);
  const setOff = (off) => { document.body.classList.toggle('tuner-off', off); store.set('tunerOff', off); };
  setOff(store.get('tunerOff') ?? true);
  tog.addEventListener('click', (e) => { e.stopPropagation(); setOff(!document.body.classList.contains('tuner-off')); });

const GK_BOXES = [[10,'#ffc2c2',91.97,108.35,420.07,320.06],[11,'#ffbdbd',91.97,108.35,420.07,320.06],[1,'#5d6475',0,0,81.97,1032.18],[2,'#14b8a6',0,0,81.97,1032.18],[3,'#ffb020',0,0,81.97,1032.18],[8,'#ff7a45',1797.25,0,80.01,1032.18],[4,'#292605',0,0,81.97,1032.18],[5,'#5e380d',0,0,81.97,1032.18],[12,'#22c55e',517.04,108.35,420.07,320.06],[13,'#75ffa8',942.11,108.35,420.07,320.06],[14,'#2f6bff',1367.18,108.35,420.07,320.06],[9,'#5e380d',1797.25,0,80.01,1032.18],[6,'#c9ced8',91.97,0,1695.28,103.35],[7,'#eef0f4',91.97,34.45,1695.28,34.45],[15,'#f5b3ff',91.97,433.41,420.07,320.06],[16,'#ffb020',517.04,433.41,420.07,320.06],[17,'#fbf8ac',517.04,433.41,420.07,320.06],[18,'#22c55e',537.04,443.41,20,20],[28,'#ff7a45',617.06,643.45,60.01,60.01],[30,'#ff7a45',777.08,643.45,60.01,60.01],[27,'#ff7a45',537.04,643.45,60.01,60.01],[26,'#c9ced8',537.04,493.42,380.07,130.02],[29,'#ff7a45',697.07,643.45,60.01,60.01],[19,'#14b8a6',577.05,443.41,70.01,20],[32,'#ffb020',537.04,703.46,60.01,20],[33,'#ef4444',617.06,703.46,60.01,20],[34,'#2f6bff',697.07,703.46,60.01,20],[35,'#d946ef',777.08,703.46,60.01,20],[20,'#ef4444',667.06,443.41,70.01,20],[24,'#ffb020',887.1,463.42,10,10],[22,'#ffb020',887.1,443.41,10,10],[23,'#eef0f4',897.11,443.41,20,10],[36,'#22c55e',857.1,703.46,60.01,20],[31,'#ff7a45',857.1,643.45,60.01,60.01],[25,'#eef0f4',897.11,463.42,20,10],[21,'#14b8a6',827.09,443.41,40.01,20],[37,'#ff7a45',942.11,433.41,420.07,320.06],[38,'#40485e',953.16,434.48,397.97,287.91],[39,'#ef4444',1367.18,433.41,420.07,320.06],[40,'#5d6475',91.97,758.47,1695.28,62.01],[41,'#e9adff',91.97,779.14,1695.28,20.67],[42,'#eef0f4',91.97,825.48,420.07,206.7],[43,'#1d2230',91.97,825.48,280.05,206.7],[44,'#22c55e',374.81,825.48,1412.44,206.7]];
  // ---- the Grid tuner: the Grid Kid layout drawn over the OSC page as real elements (not a picture), with the 10 px grid on
  // every box, a square round every knob slot and the gap between them. The slider sets its opacity; it changes nothing else yet.
  const GK_S = 1711.04 / 1200, GK_W = 1877.26, GK_H = 1032.18;
  const GK_PANELS = { osca: 11, oscb: 12, amp: 13, filter: 14, sub: 15, noise: 17, scope: 37, fenv: 39 };
  const GK_SEL = { osca: '.box-osca', oscb: '.box-oscb', amp: '.box-amp', filter: '.box-flt', sub: '.box-sub', noise: '.box-noise', fenv: '.box-fenv' };
  const gk = { on: false, op: .5, ...(store.get('grid') || {}) };
  const NS = 'http://www.w3.org/2000/svg';
  const sv = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent?.append(e); return e; };
  let gkSvg = null, gkDyn = null;
  const gkBuild = (page) => {
    gkSvg = sv('svg', { viewBox: `0 0 ${GK_W} ${GK_H}`, class: 'gk-ov' });
    const root = sv('g', { class: 'gk-root' }, gkSvg);
    for (const [id, color, x, y, w, h] of GK_BOXES) { sv('rect', { x, y, width: w, height: h, fill: color }, root);
      const t = sv('g', {}, root); sv('rect', { x, y, width: id > 9 ? 19 : 13, height: 14, fill: '#2a2e3a' }, t);
      const tx = sv('text', { x: x + 3, y: y + 11, fill: '#fff', 'font-size': 11, 'font-family': 'system-ui,sans-serif', 'font-weight': 600 }, t); tx.textContent = id; }
    const grid = sv('path', { fill: 'none', stroke: 'rgba(255,235,0,.9)', 'stroke-width': .8 }, root); let dd = '';
    for (const id of Object.values(GK_PANELS)) { const b = GK_BOXES.find((q) => q[0] === id); const [, , x, y, w, h] = b;
      for (let i = 0; i <= Math.floor(w / 10); i++) dd += `M${x + i * 10} ${y}V${y + h}`;
      for (let j = 0; j <= Math.floor(h / 10); j++) dd += `M${x} ${y + j * 10}H${x + w}`; }
    grid.setAttribute('d', dd);
    gkDyn = sv('g', {}, root); page.append(gkSvg); };
  const gkDraw = () => {
    const page = document.querySelector('.v2'); if (!page) return;
    const grid = parseFloat(page.style.width) > 1300 && parseFloat(page.style.width) < 1400; // the page is on the Grid Kid canvas (the OSC tab)
    if (!gk.on || !grid) { if (gkSvg) gkSvg.style.display = 'none'; return; }
    if (!gkSvg || !gkSvg.isConnected) gkBuild(page);
    Object.assign(gkSvg.style, { display: '', width: GK_W / GK_S + 'px', height: GK_H / GK_S + 'px' }); gkSvg.firstChild.setAttribute('opacity', gk.op);
    const pr = page.getBoundingClientRect(), u = pr.width / GK_W; gkDyn.replaceChildren();
    const sq = (x, y) => sv('rect', { x, y, width: 60, height: 60, fill: 'none', stroke: '#00ffff', 'stroke-width': 1.6 }, gkDyn);
    for (const [k, sel] of Object.entries(GK_SEL)) { const p = document.querySelector(sel); if (!p) continue; const pb = GK_BOXES.find((q) => q[0] === GK_PANELS[k]);
      const slots = [...p.querySelectorAll('canvas.knob')].filter((c) => c.getBoundingClientRect().width > 0).map((c) => { const r = c.getBoundingClientRect(); return [(r.left - pr.left) / u, (r.top - pr.top) / u]; });
      for (const sel2 of ['.uni-dial', '.envn']) { const e = [...p.querySelectorAll(sel2)].find((x) => x.getBoundingClientRect().width > 0); if (e) { const r = e.getBoundingClientRect(); slots.push([(r.left - pr.left) / u, (r.top - pr.top) / u]); } }
      if (k === 'filter') slots.push([pb[2] + 20, pb[3] + 210]); // the four routing lights' box
      slots.sort((a, b) => a[0] - b[0]);
      slots.forEach(([x, y], i) => { sq(x, y); const n = slots[i + 1]; if (!n || Math.abs(n[1] - y) > 5) return; const g = n[0] - x - 60;
        if (g > 1) { sv('rect', { x: x + 60, y, width: g, height: 60, fill: 'rgba(255,0,200,.55)' }, gkDyn); const t = sv('text', { x: x + 60 + g / 2, y: y + 74, fill: '#fff', stroke: '#000', 'stroke-width': .5, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, 'font-family': 'system-ui,sans-serif' }, gkDyn); t.textContent = Math.round(g); } }); }
  };
  const gkUI = document.createElement('style'); gkUI.textContent = `
  .gk-ov{position:absolute;left:0;top:0;z-index:8999;pointer-events:none;overflow:visible}
  .gtog{position:fixed;left:10px;top:calc(50% + 40px);transform:translateY(-50%);z-index:9300;width:30px;height:30px;border-radius:50%;border:1px solid #4a4542;background:#0d0b0a;color:#9b958f;font:600 14px system-ui;cursor:pointer;opacity:.55;display:grid;place-items:center;padding:0}
  .gtog:hover,.gtog.on{opacity:1;color:#ece8e4}.gtog.on{border-color:#00ffff}
  .gpan{position:fixed;left:48px;top:calc(50% + 40px);transform:translateY(-50%);z-index:9300;width:200px;padding:12px 14px;background:#0d0b0a;border:1px solid #3a3330;box-shadow:0 8px 30px #000;font:500 11px system-ui,sans-serif;color:#ece8e4;letter-spacing:.04em;display:none}
  .gpan.show{display:block}.gpan label{display:block;color:#9b958f;font-size:10px;letter-spacing:.2em;text-transform:uppercase}.gpan label b{float:right;color:#ece8e4;font-weight:500}.gpan input{width:100%;margin-top:8px;accent-color:#00ffff}`;
  document.head.append(gkUI);
  const gtog = document.createElement('button'); gtog.className = 'gtog'; gtog.title = 'Grid tuner on / off'; gtog.textContent = '▦'; document.body.append(gtog);
  const gpan = document.createElement('div'); gpan.className = 'gpan'; gpan.innerHTML = '<label>Grid overlay opacity <b class="gv"></b></label><input type="range" min="0" max="100" step="1">'; document.body.append(gpan);
  const gr = gpan.querySelector('input'), gv = gpan.querySelector('.gv');
  const gkSync = () => { gtog.classList.toggle('on', gk.on); gpan.classList.toggle('show', gk.on); gr.value = Math.round(gk.op * 100); gv.textContent = gr.value + '%'; if (!gk.on && gkSvg) gkSvg.style.display = 'none'; };
  gtog.addEventListener('click', (e) => { e.stopPropagation(); gk.on = !gk.on; store.set('grid', gk); gkSync(); });
  gr.addEventListener('input', () => { gk.op = gr.value / 100; gv.textContent = gr.value + '%'; store.set('grid', gk); });
  gpan.addEventListener('click', (e) => e.stopPropagation());
  gkSync(); const gkLoop = () => { gkDraw(); requestAnimationFrame(gkLoop); }; requestAnimationFrame(gkLoop);

  arrows(); requestAnimationFrame(place);
  // start from the saved colours, if any; until then the synth's own (only the colours you touch are overridden)
  (async () => { try { db = await window.claude?.use?.('db'); } catch { db = null; }
    if (!db) return; try { const s = await db.doc('tuning/current').get(); const v = s.exists ? s.data() : null;
      if (v?.colors) { Object.assign(col, v.colors); if (['#1a1a1a', '#141416', '#232324'].includes(String(col.knob).toLowerCase())) col.knob = START.knob; if (String(col.sub).toLowerCase() === '#6c3a9c') col.sub = START.sub; for (const k of ['panel', 'strip']) if (['#0a0a0b', '#050505', '#070707', '#080808', '#0a0a0a'].includes(String(col[k]).toLowerCase())) col[k] = START[k]; if (['#454545', '#494949', '#575757'].includes(String(col.knob).toLowerCase())) col.knob = START.knob; if (String(col.wood).toLowerCase() === '#1c120d') col.wood = START.wood; if (['#5f64c8'].includes(String(col.filter).toLowerCase())) col.filter = START.filter; if (['#8349bc', '#6c3a9c'].includes(String(col.sub).toLowerCase())) col.sub = START.sub; if (String(col.phaser).toLowerCase() === '#aa418e') col.phaser = START.phaser; /* (old starting values read as the new defaults, owner's picks 26 Dec) */ hist[0] = { ...col }; apply(); } } catch {} })();
})();

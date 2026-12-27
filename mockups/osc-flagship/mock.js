const V = new URLSearchParams(location.search).get('v') || 'a';
document.documentElement.dataset.v = V;
const COL = { osca: '#f20000', oscb: '#f23005', amp: '#129b82', flt: '#7174da', sub: '#9f62d8', noise: '#c09b6d', scope: '#e9e6e1' };
// the trace inks: each box's own hue, lifted for a thin line on black
const INK = { osca: '#ff3a30', oscb: '#ff6a2e', amp: '#27c9a8', flt: '#8f93ff', sub: '#b77cf2', noise: '#dcb581', scope: '#f3f0ea' };
let uid = 0; const id = (p) => `${p}${++uid}`;
const f1 = (n) => (+n).toFixed(1), f2 = (n) => (+n).toFixed(2);
const path = (pts, close) => 'M' + pts.map(([x, y]) => `${f2(x)} ${f2(y)}`).join('L') + (close ? 'Z' : '');
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/* ───────── knobs ───────── */
const A0 = -135, A1 = 135, rad = (d) => (d - 90) * Math.PI / 180;
const pt = (c, r, d) => [c + r * Math.cos(rad(d)), c + r * Math.sin(rad(d))];
const arc = (c, r, a, b) => { const [x0, y0] = pt(c, r, a), [x1, y1] = pt(c, r, b); return `M${f2(x0)} ${f2(y0)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${f2(x1)} ${f2(y1)}`; };
function knob(v, tone, size, mod = 0) {
  const c = size / 2, a = A0 + (A1 - A0) * v, col = INK[tone], g = id('g');
  if (V === 'a') {
    const R = c - 2, r = c - 7.5;
    return `<svg class="kn" width="${size}" height="${size}"><defs>
      <linearGradient id="${g}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b8b8b"/><stop offset=".12" stop-color="#5a5a5a"/><stop offset="1" stop-color="#232323"/></linearGradient>
      <linearGradient id="${g}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a5a5a"/><stop offset="1" stop-color="#3b3b3b"/></linearGradient>
      <filter id="${g}s" x="-60%" y="-60%" width="220%" height="240%"><feGaussianBlur stdDeviation="3"/></filter></defs>
      <path d="${arc(c, R, A0, A1)}" class="trk"/>
      ${v > .004 ? `<path d="${arc(c, R, A0, a)}" stroke="${col}" class="val"/>` : ''}${mod ? `<path d="${arc(c, R, a + 4, a + (A1 - A0) * mod)}" stroke="#fff" class="val" opacity=".6"/>` : ''}
      <circle cx="${c}" cy="${c + 5}" r="${r - .5}" fill="#000" opacity=".75" filter="url(#${g}s)"/>
      <circle cx="${c}" cy="${c}" r="${r + 1}" fill="#050505"/>
      <circle cx="${c}" cy="${c}" r="${r}" fill="url(#${g}b)"/><circle cx="${c}" cy="${c}" r="${r - 1.25}" fill="url(#${g}f)"/>
      <path d="${path([pt(c, r - 9, a), pt(c, r - 2.5, a)])}" stroke="${col}" stroke-width="2.25" stroke-linecap="round"/></svg>`;
  }
  if (V === 'b') {
    const R = c - 1.5; const [x, y] = pt(c, R, a);
    return `<svg class="kn" width="${size}" height="${size}"><path d="${arc(c, R, A0, A1)}" class="trk"/>
      ${v > .004 ? `<path d="${arc(c, R, A0, a)}" stroke="${col}" class="val"/>` : ''}${mod ? `<path d="${arc(c, R, a + 8, a + (A1 - A0) * mod)}" stroke="#fff" class="val" opacity=".55"/>` : ''}<circle cx="${f2(x)}" cy="${f2(y)}" r="2.75" fill="#fff"/></svg>`;
  }
  // c: black knurled cap on a skirt, 21 LEDs in the plate round it
  const N = 21, R = c - 2, r = c - 8; let leds = '';
  for (let i = 0; i < N; i++) { const d = A0 + (A1 - A0) * i / (N - 1), [x, y] = pt(c, R, d), on = v > .004 && i / (N - 1) <= v + .012, md = !on && mod && i / (N - 1) <= v + mod + .012;
    leds += `<circle cx="${f2(x)}" cy="${f2(y)}" r="1.15" fill="${on ? col : md ? '#d9d6d2' : '#070707'}"${on ? ` style="filter:drop-shadow(0 0 1.6px ${col})"` : ''}/>`; }
  const teeth = 48; let kn = '';
  for (let i = 0; i < teeth; i++) { const d = i * 360 / teeth, lit = .5 + .5 * Math.cos((d) * Math.PI / 180); kn += `<path d="${path([pt(c, r - 2.6, d), pt(c, r - .2, d)])}" stroke="rgba(255,255,255,${f2(.05 + .3 * lit * lit)})" stroke-width=".7"/>`; }
  return `<svg class="kn" width="${size}" height="${size}"><defs>
    <radialGradient id="${g}c" cx=".5" cy=".12" r="1"><stop offset="0" stop-color="#3f3d3b"/><stop offset=".55" stop-color="#201f1e"/><stop offset="1" stop-color="#121111"/></radialGradient>
    <linearGradient id="${g}e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7d7974"/><stop offset=".35" stop-color="#2b2927"/><stop offset="1" stop-color="#0d0c0c"/></linearGradient>
    <filter id="${g}s" x="-60%" y="-60%" width="220%" height="260%"><feGaussianBlur stdDeviation="3.4"/></filter></defs>${leds}
    <circle cx="${c}" cy="${c + 6}" r="${r - 1}" fill="#000" opacity=".8" filter="url(#${g}s)"/>
    <circle cx="${c}" cy="${c}" r="${r + .6}" fill="#040404"/><circle cx="${c}" cy="${c}" r="${r}" fill="#131212"/>${kn}
    <circle cx="${c}" cy="${c}" r="${r - 3}" fill="url(#${g}e)"/><circle cx="${c}" cy="${c}" r="${r - 3.9}" fill="url(#${g}c)"/>
    <path d="${path([pt(c, r - 10, a), pt(c, r - 4.6, a)])}" stroke="#f4f1ec" stroke-width="1.9" stroke-linecap="round"/></svg>`;
}

/* ───────── traces ───────── */
const frac = (x) => x - Math.floor(x);
const saw = (x) => 1 - 2 * frac(x), pulse = (x) => (frac(x) < .4 ? .86 : -.86);
function wavePts(fn, n, w, h, amp, ph = 0) {
  const P = [], N = 660, mid = h / 2; let prev = null;
  for (let i = 0; i <= N; i++) { const x = i / N, y = fn(x * n * .9998 + ph); if (prev !== null && Math.abs(y - prev) > .8) P.push([x * w, mid - prev * amp]); P.push([x * w, mid - y * amp]); prev = y; }
  return P;
}
function lineTrace(pts, tone, o = {}) {
  const c = INK[tone], d = path(pts), g = id('t');
  const w = o.w ?? (V === 'b' ? 1.5 : V === 'c' ? 1.6 : 1.75);
  const bloom = V === 'b' ? `<path d="${d}" stroke="${c}" stroke-width="3" opacity=".35" filter="url(#${g}b)"/>`
    : `<path d="${d}" stroke="${c}" stroke-width="5" opacity="${V === 'a' ? .5 : .32}" filter="url(#${g}w)"/><path d="${d}" stroke="${c}" stroke-width="2.6" opacity="${V === 'a' ? .75 : .5}" filter="url(#${g}b)"/>`;
  return `<defs><filter id="${g}w" x="-20%" y="-60%" width="140%" height="220%" filterUnits="userSpaceOnUse" x="-40" y="-40" width="460" height="300"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="${g}b" filterUnits="userSpaceOnUse" x="-40" y="-40" width="460" height="300"><feGaussianBlur stdDeviation="${V === 'b' ? 3 : 2.4}"/></filter></defs>
    <g fill="none" stroke-linejoin="round" stroke-linecap="round">${bloom}<path d="${d}" stroke="${c}" stroke-width="${w}"/>${V === 'a' ? `<path d="${d}" stroke="#fff" stroke-width=".7" opacity=".55"/>` : ''}</g>`;
}
function area(pts, base, tone, top = .3) {
  const g = id('a');
  return `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${INK[tone]}" stop-opacity="${top}"/><stop offset="1" stop-color="${INK[tone]}" stop-opacity="0"/></linearGradient></defs>
    <path d="${path([[pts[0][0], base], ...pts, [pts[pts.length - 1][0], base]], 1)}" fill="url(#${g})"/>`;
}
/** c: the screen's hatch, one hair every 3 px from the centre line to the curve */
function hatch(pts, base, tone, w, op = .34) {
  let s = '', j = 0; for (let x = 1; x < w; x += 3) { while (j < pts.length - 1 && pts[j][0] < x) j++; if (pts[j][0] < x) break; s += `M${x} ${f1(base)}V${f1(pts[j][1])}`; }
  return `<path d="${s}" stroke="${INK[tone]}" stroke-width="1" opacity="${op}"/>`;
}
const ghost = (pts, tone, op) => `<path d="${path(pts)}" fill="none" stroke="${INK[tone]}" stroke-width="1" opacity="${op}" stroke-linejoin="round"/>`;
const grid = (w, h, xs, ys) => `<path class="grid" d="${xs.map((x) => `M${Math.round(x) + .5} 0V${h}`).join('')}${ys.map((y) => `M0 ${Math.round(y) + .5}H${w}`).join('')}"/>`;

const PRINT = {
  osca(w, h) { const a = h * .34, m = wavePts(saw, 3, w, h, a);
    return ghost(wavePts(saw, 3, w, h, a * .92, .07), 'osca', .3) + ghost(wavePts(saw, 3, w, h, a * .92, -.07), 'osca', .3) + (V === 'c' ? hatch(m, h / 2, 'osca', w) : V === 'b' ? area2(m, h, 'osca') : '') + lineTrace(m, 'osca'); },
  oscb(w, h) { const m = wavePts(pulse, 3, w, h, h * .34); return (V === 'c' ? hatch(m, h / 2, 'oscb', w) : V === 'b' ? area2(m, h, 'oscb') : '') + lineTrace(m, 'oscb'); },
  sub(w, h) { const m = wavePts((x) => Math.sin(2 * Math.PI * x), 1.5, w, h, h * .32); return (V === 'c' ? hatch(m, h / 2, 'sub', w) : V === 'b' ? area2(m, h, 'sub') : '') + lineTrace(m, 'sub'); },
  noise(w, h) { seed = 4021; const N = 330, y = []; let low = 0; for (let i = 0; i <= N; i++) { low = low * .8 + (rnd() - .5) * .05; y[i] = low; }
    for (let k = 0; k < 17; k++) { const i = 8 + Math.floor(rnd() * (N - 16)), s = (rnd() < .5 ? -1 : 1) * (.18 + .82 * rnd() ** 1.5); y[i] += s; y[i + 1] -= s * .45; y[i + 2] += s * .16; }
    const m = y.map((v, i) => [i / N * w, h / 2 - v * h * .31]); return lineTrace(m, 'noise', { w: 1.3 }); },
  env(w, h, tone, e) { // attack, decay, hold, release on one time axis, bends as in the engine's default
    const pad = 6, top = h * .16, base = h * .86, W = w - pad * 2, xa = pad + W * e.a, xd = xa + W * e.d, xs = xd + W * e.h, xr = xs + W * e.r, ys = base - (base - top) * e.s, P = [];
    const seg = (x0, y0, x1, y1, k) => { for (let i = 0; i <= 40; i++) { const t = i / 40, q = k ? (1 - Math.exp(-k * t)) / (1 - Math.exp(-k)) : t; P.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * q]); } const q = k ? (1 - Math.exp(-k * .42)) / (1 - Math.exp(-k)) : .42; return [x0 + (x1 - x0) * .42, y0 + (y1 - y0) * q]; };
    const b1 = seg(pad, base, xa, top, .8), b2 = seg(xa, top, xd, ys, 2.6), k = P.length; P.push([xs, ys]); const b3 = seg(xs, ys, xr, base, 2.6);
    const dot = ([x, y]) => V === 'b' ? `<circle cx="${f1(x)}" cy="${f1(y)}" r="3.5" fill="#000" stroke="#fff" stroke-width="1.5"/>` : V === 'c' ? `<rect x="${f1(x - 3)}" y="${f1(y - 3)}" width="6" height="6" fill="#fff"/>` : `<circle cx="${f1(x)}" cy="${f1(y)}" r="6.5" fill="${INK[tone]}" opacity=".28"/><circle cx="${f1(x)}" cy="${f1(y)}" r="3.4" fill="#fff"/>`;
    const bend = ([x, y]) => V === 'c' ? `<rect x="${f1(x - 2)}" y="${f1(y - 2)}" width="4" height="4" fill="#0a0a0a" stroke="${INK[tone]}"/>` : `<circle cx="${f1(x)}" cy="${f1(y)}" r="2.4" fill="#0b0b0b" stroke="${INK[tone]}" stroke-width="1.25"/>`;
    const px = xd + (xs - xd) * .4; // where the held note is now
    return `<path d="M0 ${Math.round(base) + .5}H${w}" class="axis"/><path d="M${f1(xs)} ${f1(ys)}V${f1(base)}" class="axis dash"/>` + (V === 'c' ? hatch(P, base, tone, xr, .3) : area(P, base, tone, V === 'b' ? .22 : .3)) + lineTrace(P, tone)
      + `<path d="M${f1(px)} ${f1(ys)}V${f1(base)}" stroke="${INK[tone]}" opacity=".7"/>` + [b2, b3].map(bend).join('') + [[xa, top], [xd, ys], [xs, ys], [xr, base]].map(dot).join(''); },
  flt(w, h) { const fc = 221, P = [], lx = (f) => Math.log(f / 20) / Math.log(1000) * w, y = (db) => h * .30 - db * h * .0165;
    for (let i = 0; i <= 330; i++) { const f = 20 * 1000 ** (i / 330), r = f / fc, m = (q) => 1 / Math.sqrt((1 - r * r) ** 2 + (r / q) ** 2); const yy = y(20 * Math.log10(m(.56) * m(1.9))); P.push([i / 330 * w, Math.min(h, yy)]); if (yy >= h) break; }
    const dots = [100, 1000, 10000], bx = lx(fc), by = P[Math.round(bx / w * 330)][1];
    return grid(w, h, dots.map(lx), []) + dots.map((f, i) => `<text x="${f1(lx(f) + 6)}" y="${h - 7}" class="tick">${['100', '1k', '10k'][i]}</text>`).join('')
      + (V === 'c' ? hatch(P, h, 'flt', w, .28) : area(P, h, 'flt', V === 'b' ? .24 : .34)) + lineTrace(P, 'flt')
      + (V === 'c' ? `<rect x="${f1(bx - 4)}" y="${f1(by - 4)}" width="8" height="8" fill="#fff"/>` : V === 'b' ? `<circle cx="${f1(bx)}" cy="${f1(by)}" r="4.5" fill="#000" stroke="#fff" stroke-width="1.5"/>` : `<circle cx="${f1(bx)}" cy="${f1(by)}" r="9" fill="${INK.flt}" opacity=".3"/><circle cx="${f1(bx)}" cy="${f1(by)}" r="4.4" fill="#fff"/>`); },
  scope(w, h) { // the sound itself: both oscillators through the filter, plus the sub
    const tone = (x, ph) => { let s = .95 * Math.sin(2 * Math.PI * x * .5); for (let k = 1; k < 26; k++) { const g = 1 / (1 + (k / 4.2) ** 2.4); for (const d of [-.05, 0, .05]) s += g * .26 / k * Math.sin(2 * Math.PI * k * (x + d * ph)); s += g * .5 * Math.sin(Math.PI * k * .4) / k * Math.cos(2 * Math.PI * k * (x * 1.5 + .2 + ph * .11)); } return s; };
    const mk = (ph) => { const P = []; for (let i = 0; i <= 420; i++) P.push([i / 420 * w, h / 2 - tone(i / 420 * 4, ph) * h * .235]); return P; };
    const m = mk(1); let s = grid(w, h, [1, 2, 3, 4, 5, 6, 7].map((i) => i * w / 8), [h / 4, h * 3 / 4]) + `<path class="grid mid" d="M0 ${Math.round(h / 2) + .5}H${w}"/>`;
    for (const [p, o] of [[1.9, .1], [1.65, .14], [1.4, .2], [1.2, .28]]) s += ghost(mk(p), 'scope', o);
    return s + lineTrace(m, 'scope', { w: 1.8 }); },
};
function area2(pts, h, tone) { const g = id('a'); return `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="${h}" gradientUnits="userSpaceOnUse"><stop offset=".12" stop-color="${INK[tone]}" stop-opacity=".26"/><stop offset=".5" stop-color="${INK[tone]}" stop-opacity="0"/><stop offset=".88" stop-color="${INK[tone]}" stop-opacity=".26"/></linearGradient></defs><path d="${path([[0, h / 2], ...pts, [pts[pts.length - 1][0], h / 2]], 1)}" fill="url(#${g})"/>`; }
const print = (w, h, inner) => `<svg class="print" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`;

/* ───────── parts ───────── */
const G = { a: { w: 330, h: 112, k: 46 }, b: { w: 330, h: 116, k: 54 }, c: { w: 338, h: 116, k: 54 } }[V];
const T = (s) => V === 'b' ? s : s.toUpperCase();
const chev = `<svg class="chev" width="8" height="5"><path d="M.75 .75L4 4L7.25 .75" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const arrow = (d) => `<svg class="arr" width="7" height="12"><path d="${d < 0 ? 'M6 1L1 6L6 11' : 'M1 1L6 6L1 11'}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const K = (label, v, val, tone, off, mod) => `<div class="c${off ? ' idle' : ''}"><div class="kw">${knob(v, tone, G.k, mod)}${V === 'b' ? `<span class="kv">${val}</span>` : ''}</div><div class="kl">${T(label)}</div>${V === 'b' ? '' : `<div class="kv">${val}</div>`}</div>`;
const NUM = (label, val, unit = '') => `<div class="c num"><div class="kw"><div class="well" style="width:${G.k}px;height:${G.k}px"><svg class="ud up" width="8" height="5"><path d="M.75 4.25L4 1L7.25 4.25" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg><b>${val}</b><svg class="ud" width="8" height="5"><path d="M.75 .75L4 4L7.25 .75" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div><div class="kl">${T(label)}</div>${V === 'b' ? '' : `<div class="kv">${unit}</div>`}</div>`;
const LED = (label, on, tone) => `<button class="led${on ? ' on' : ''}" style="--c:${INK[tone]}"><i></i>${label}</button>`;
const pitch = (o) => `<div class="pitch">${o.map(([l, v]) => `<span><em>${T(l)}</em><b>${v}</b></span>`).join('')}</div>`;
function mod(key, tone, title, menu, right, body, row, cls = '') {
  const head = title ? `<header><button class="pw"></button><h2>${T(title)}</h2>${menu ? `<button class="menu">${T(menu)}${chev}</button>` : ''}<div class="r">${right || ''}</div></header>` : '';
  const h = key === 'scope' ? SCOPE_H : G.h, w = key === 'scope' ? SCOPE_W : G.w;
  const p = `<div class="glass">${V === 'c' ? head : ''}${print(w, h, body(w, h))}</div>`;
  return `<section class="m ${key} ${cls}" style="--c:${INK[tone]};--d:${COL[tone]}">${V === 'c' ? '' : head}${p}${row ? `<div class="row">${row}</div>` : ''}</section>`;
}
const [SCOPE_W, SCOPE_H] = { a: [330, 232], b: [330, 232], c: [338, 240] }[V];
const ADSR = { amp: { a: .012, d: .36, h: .34, r: .24, s: .7 }, fenv: { a: .012, d: .32, h: .38, r: .24, s: .1 } };
const lbl = V === 'b' ? ['Attack', 'Decay', 'Sustain', 'Release'] : ['A', 'D', 'S', 'R'];
const OUT = {
  osca: mod('osca', 'osca', 'Osc A', 'Saw', pitch([['Oct', '0'], ['Sem', '0'], ['Fin', '0']]), PRINT.osca, NUM('Uni', 3) + K('Detune', .246, '12 ct', 'osca') + K('Spread', .85, '85%', 'osca') + K('Shape', 0, '–', 'osca', 1) + K('Level', .65, '65%', 'osca')),
  oscb: mod('oscb', 'oscb', 'Osc B', 'Pulse', pitch([['Oct', '0'], ['Sem', '+7'], ['Fin', '0']]), PRINT.oscb, NUM('Uni', 1) + K('Detune', .269, '15 ct', 'oscb', 1) + K('Spread', .5, '50%', 'oscb', 1) + K('Shape', .39, '40%', 'oscb') + K('Level', .3, '30%', 'oscb')),
  amp: mod('amp', 'amp', 'Amp', '', '', (w, h) => PRINT.env(w, h, 'amp', ADSR.amp), K(lbl[0], .131, '2 ms', 'amp') + K(lbl[1], .605, '400 ms', 'amp') + K(lbl[2], .7, '70%', 'amp') + K(lbl[3], .521, '150 ms', 'amp'), 'four'),
  flt: mod('flt', 'flt', 'Filter', V === 'b' ? 'Low-pass 24' : 'Low-pass 24', LED(T('Key'), 1, 'flt'), PRINT.flt, `<div class="c routes"><div class="kw"><div class="rt">${LED('A', 1, 'osca')}${LED('B', 1, 'oscb')}${LED('S', 0, 'sub')}${LED('N', 0, 'noise')}</div></div><div class="kl">${T('In')}</div></div>` + NUM('Env', '+1.5', 'oct') + K('Cutoff', .348, '221 Hz', 'flt', 0, .15) + K('Res', .25, '25%', 'flt') + K('Drive', .55, '55%', 'flt')),
  sub: mod('sub', 'sub', 'Sub', 'Sine', LED('DI', 1, 'sub'), PRINT.sub, NUM('Oct', '−1') + '<i class="c"></i>' + K('Clip', 0, '0 dB', 'sub') + '<i class="c"></i>' + K('Level', .5, '50%', 'sub')),
  noise: mod('noise', 'noise', 'Noise', 'Dust', LED(T('Key'), 0, 'noise') + LED('DI', 0, 'noise'), PRINT.noise, NUM('Oct', '0') + K('Density', .5, '50%', 'noise') + K('Tail', .564, '500 ms', 'noise', 1) + K('Lo cut', 0, 'Off', 'noise') + K('Level', .3, '30%', 'noise')),
  scope: mod('scope', 'scope', '', '', '', PRINT.scope, ''),
  fenv: mod('fenv', 'flt', V === 'b' ? 'Filter env' : 'Filter env', '', '', (w, h) => PRINT.env(w, h, 'flt', ADSR.fenv), K(lbl[0], .131, '2 ms', 'flt') + K(lbl[1], .576, '300 ms', 'flt') + K(lbl[2], .1, '10%', 'flt') + K(lbl[3], .521, '150 ms', 'flt'), 'four'),
};
const icon = (d, w = 16) => `<svg class="ic" width="${w}" height="16" viewBox="0 0 16 16"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const logo = `<svg class="mark" viewBox="1.3 2.3 49.4 45.4" fill="none"><path d="M26 4 L49 46 H3 Z" stroke="#f25d07" stroke-width="3.4" stroke-linejoin="round"/><path d="M27 14 L19 30 H25 L20 42 L32 25 H26 L31 14 Z" fill="#f25d07"/></svg>`;
const top_ = `<div class="top"><div class="brand">${logo}<div><strong>RUIN-1</strong><small>SYNTHESIZER</small></div></div>
  <div class="preset"><button class="nav">${arrow(-1)}</button><button class="name">${V === 'b' ? 'Basement Pulse' : 'BASEMENT PULSE'}</button><button class="nav">${arrow(1)}</button><div class="tools"><button class="tool">${icon('M3 6.5H9.75A3.25 3.25 0 0 1 9.75 13H6M5.75 3.75L3 6.5L5.75 9.25')}</button><button class="tool dis">${icon('M13 6.5H6.25A3.25 3.25 0 0 0 6.25 13H10M10.25 3.75L13 6.5L10.25 9.25')}</button><button class="tool">${icon('M3 4A1 1 0 0 1 4 3H10.75L13 5.25V12A1 1 0 0 1 12 13H4A1 1 0 0 1 3 12ZM5.5 3V6H9.75V3M5.25 13V9.25H10.75V13')}</button></div></div>
  <nav>${['Osc', 'LFO', 'Ruin', 'FX', 'Presets'].map((t, i) => `<button class="${i ? '' : 'on'}">${T(t)}</button>`).join('')}<button class="zoom">100%</button></nav></div>`;
let segs = ''; for (let i = 0; i < 24; i++) segs += `<i class="${i < 15 ? 'on' : ''}${i > 20 ? ' hot' : ''}"></i>`;
const bar = `<div class="bar"><div><div class="seg"><button class="on">${T('Mono')}</button><button>${T('Poly')}</button></div>${LED(T('Legato'), 0, 'scope')}</div>
  <div><label>${T('Glide')}</label><div class="sl"><i></i></div><output>0 ms</output></div>
  <div class="fmc"><div class="fm">${(() => { const k = G.k; return knob(0, 'oscb', V === 'c' ? 38 : 32); })()}<label>FM</label><output>0%</output></div>${LED(T('Sync'), 0, 'osca')}<button class="all">${icon('M2 5H7.5M11.5 5H14M2 11H4.5M8.5 11H14M9.5 3A2 2 0 1 1 9.5 7A2 2 0 1 1 9.5 3M6.5 9A2 2 0 1 1 6.5 13A2 2 0 1 1 6.5 9')}${T('All controls')}</button></div>
  <div><label>${T('Master')}</label><output class="mst">−2.9 dB</output><div class="meter"><div>${segs}</div><div>${segs.replace('on"', 'on"')}</div></div></div></div>`;
function keys() {
  const n = 22, W = KB_W, H = KB_H, gap = 2, w = (W - gap * (n - 1)) / n, bl = { 0: 1, 1: 1, 3: 1, 4: 1, 5: 1 }, shift = { 0: -.09, 1: .09, 3: -.12, 4: 0, 5: .12 }; let s = '', b = '';
  for (let i = 0; i < n; i++) { const x = i * (w + gap), on = i === 7;
    s += `<div class="wk${on ? ' dn' : ''}" style="left:${f2(x)}px;width:${f2(w)}px">${i % 7 === 0 ? `<span>C${1 + i / 7}</span>` : ''}</div>`;
    if (bl[i % 7] && i < n - 1) { const bw = w * .56; b += `<div class="bk" style="left:${f2(x + w + gap / 2 - bw / 2 + shift[i % 7] * bw)}px;width:${f2(bw)}px"><i></i></div>`; } }
  return `<div class="keys" style="width:${W}px;height:${H}px">${s}${b}<div class="fall"></div></div>`;
}
const [KB_W, KB_H] = { a: [1218, 136], b: [1218, 144], c: [1212, 138] }[V];
const wheel = (l, y) => `<div class="wh"><div class="slot"><div class="rib"></div><i style="top:${y}%"></i></div><label>${T(l)}</label></div>`;
const kb = `<div class="kb"><div class="side">${wheel('Pitch', 50)}${wheel('Mod', 91)}<div class="kinfo"><div><label>${T('Octave')}</label><div class="oct"><button>${arrow(-1)}</button><b>C1</b><button>${arrow(1)}</button></div></div><div><label>${T('Touch')}</label><div class="touch"><div><i style="width:60%"></i><u style="left:78%"></u></div><output>60%</output></div></div></div></div>${keys()}</div>`;
document.getElementById('app').innerHTML = (`<div class="synth"><i class="ck l"></i><i class="ck r"></i>${top_}<main>${['osca', 'oscb', 'amp', 'flt', 'sub', 'noise', 'scope', 'fenv'].map((k) => OUT[k]).join('')}</main>${bar}${kb}</div>`);

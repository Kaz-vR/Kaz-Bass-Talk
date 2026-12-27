// shared drawing core: the synth's real controls and values, layers, light, shaders. Every version draws its own page with it.
const W = 1600, H = 1000, R = 2, TAU = Math.PI * 2;
const FONTS = { Archivo: ['archivo', '100 900', '62% 125%'], ISerif: ['instrument-serif-400', '400'], Mono: ['share-tech-mono-400', '400'], VT: ['vt323-400', '400'], Stencil: ['saira-stencil-one-400', '400'], Mich: ['michroma-400', '400'], Anton: ['anton-400', '400'], SpaceM: ['space-mono-400', '400'] };
const FAM = { Manrope: ['manrope', [300, 400, 500, 600]], Jost: ['jost', [300, 400, 500, 600]], Plex: ['ibm-plex-mono', [400, 500, 600]], PlexC: ['ibm-plex-sans-condensed', [400, 500, 600]], Saira: ['saira-condensed', [400, 500, 600]], Tight: ['inter-tight', [400, 500, 600]], Osw: ['oswald', [400, 500]] };
async function fonts() { const l = [];
  for (const [n, [f, w, s]] of Object.entries(FONTS)) l.push(new FontFace(n, `url(fonts/${f}.woff2)`, { weight: w, ...(s ? { stretch: s } : {}) }));
  for (const [n, [f, ws]] of Object.entries(FAM)) for (const w of ws) l.push(new FontFace(n, `url(fonts/${f}-${w}.woff2)`, { weight: '' + w }));
  l.push(new FontFace('Grotesk', 'url(fonts/space-grotesk.woff2)', { weight: '300 700' }));
  await Promise.all(l.map(async (f) => { await f.load(); document.fonts.add(f); })); }

// the sound shown: the owner's own "Basement Pulse"
const D = {
  a: { n: 'OSC A', sel: 'SAW', num: [['OCT', '0'], ['SEM', '0'], ['FIN', '0']], big: ['UNI', '3'], k: [['DETUNE', .246, '12', 'ct'], ['SPREAD', .85, '85', '%'], ['SHAPE', 0, '0', '%', 1], ['LEVEL', .65, '65', '%']] },
  b: { n: 'OSC B', sel: 'PULSE', num: [['OCT', '0'], ['SEM', '+7'], ['FIN', '0']], big: ['UNI', '1'], k: [['DETUNE', .269, '15', 'ct', 1], ['SPREAD', .5, '50', '%', 1], ['SHAPE', .39, '40', '%'], ['LEVEL', .3, '30', '%']] },
  amp: { n: 'AMP', k: [['ATTACK', .131, '2', 'ms'], ['DECAY', .605, '400', 'ms'], ['SUSTAIN', .7, '70', '%'], ['RELEASE', .521, '150', 'ms']] },
  flt: { n: 'FILTER', sel: 'LOW-PASS 24', lamps: [['KEY', 1]], big: ['ENV', '+1.5'], route: [['A', 1], ['B', 1], ['S', 0], ['N', 0]], k: [['CUTOFF', .348, '221', 'Hz'], ['RES', .25, '25', '%'], ['DRIVE', .55, '55', '%']] },
  sub: { n: 'SUB', sel: 'SINE', lamps: [['DI', 1]], big: ['OCT', '−1'], k: [['CLIP', 0, '0', 'dB'], ['LEVEL', .5, '50', '%']] },
  noise: { n: 'NOISE', sel: 'DUST', lamps: [['KEY', 0], ['DI', 0]], big: ['OCT', '0'], k: [['DENSITY', .5, '50', '%'], ['TAIL', .564, '500', 'ms', 1], ['LO CUT', 0, '20', 'Hz'], ['LEVEL', .3, '30', '%']] },
  fenv: { n: 'FILTER ENV', k: [['ATTACK', .131, '2', 'ms'], ['DECAY', .576, '300', 'ms'], ['SUSTAIN', .1, '10', '%'], ['RELEASE', .521, '150', 'ms']] },
};
const PRESET = 'Basement Pulse', TABS = ['OSC', 'LFO', 'RUIN', 'FX', 'PRESETS'];

/* the pictures' curves: t 0..1 in, value out (waves -1..1, envelopes and filter 0..1) */
const fr = (x) => x - Math.floor(x), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
let sd = 7; const srand = (s) => { sd = s; }, rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
const DUST = (() => { srand(4021); const N = 600, y = []; let l = 0; for (let i = 0; i <= N; i++) { l = l * .8 + (rnd() - .5) * .05; y[i] = l; } for (let k = 0; k < 26; k++) { const i = 8 + Math.floor(rnd() * (N - 16)), s = (rnd() < .5 ? -1 : 1) * (.2 + .8 * rnd() ** 1.4); y[i] += s; y[i + 1] -= s * .45; y[i + 2] += s * .18; } return y; })();
const envf = (a, d, h, r, s) => (t) => { const E = (x, k) => (1 - Math.exp(-k * x)) / (1 - Math.exp(-k)); if (t < a) return E(t / a, .8); if (t < a + d) return 1 - (1 - s) * E((t - a) / d, 2.6); if (t < a + d + h) return s; if (t < a + d + h + r) return s * (1 - E((t - a - d - h) / r, 2.6)); return 0; };
const ENV = { amp: [.03, .33, .34, .24, .7], fenv: [.03, .30, .36, .24, .1] };
const F = {
  a: (t, n = 3, p = 0) => 1 - 2 * fr(t * n * .9999 + p), b: (t, n = 3) => (fr(t * n * .9999) < .4 ? .9 : -.9), sub: (t, n = 1.5) => Math.sin(TAU * t * n), noise: (t) => DUST[Math.round(clamp(t) * 600)],
  amp: envf(...ENV.amp), fenv: envf(...ENV.fenv),
  flt: (t) => { const f = 20 * 1000 ** t, r = f / 221, m = (q) => 1 / Math.sqrt((1 - r * r) ** 2 + (r / q) ** 2); return clamp((20 * Math.log10(m(.56) * m(1.9)) + 42) / 50, -.02, 1.2); },
  scope: (t, ph = 1, n = 4) => { const x = t * n; let s = .95 * Math.sin(TAU * x * .5); for (let k = 1; k < 26; k++) { const g = 1 / (1 + (k / 4.2) ** 2.4); for (const d of [-.05, 0, .05]) s += g * .26 / k * Math.sin(TAU * k * (x + d * ph)); s += g * .5 * Math.sin(Math.PI * k * .4) / k * Math.cos(TAU * k * (x * 1.5 + .2 + ph * .11)); } return s / 1.9; },
};
/** points of a curve in a box. Waves are centred, envelopes and the filter stand on the floor. */
function pts(k, x, y, w, h, o = {}) { const N = o.N || Math.max(200, Math.round(w * 1.5)), P = [], uni = k === 'amp' || k === 'fenv' || k === 'flt', f = o.f || F[k]; let q = null;
  for (let i = 0; i <= N; i++) { const t = i / N, v = f(t), X = x + t * w; if (uni && k === 'flt' && v <= 0 && q !== null) { P.push([X, y + h]); break; } if (!uni && k !== 'noise' && k !== 'scope' && q !== null && Math.abs(v - q) > .9) P.push([X, y + h / 2 - q * h / 2]); P.push([X, uni ? y + h - v * h : y + h / 2 - v * h / 2]); q = v; } return P; }
const HND = (k, x, y, w, h) => { const [a, d, hh, r, s] = ENV[k]; const e = F[k], at = (t) => [x + t * w, y + h - e(t) * h]; return { main: [at(a), at(a + d), at(a + d + hh), at(a + d + hh + r)], bend: [at(a + d * .4), at(a + d + hh + r * .4)], play: at(a + d + hh * .4) }; };

/* layers */
function L(w = W, h = H, s = R) { const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s); const g = c.getContext('2d', { willReadFrequently: false }); g.scale(s, s); g.lineCap = 'round'; g.lineJoin = 'round'; g.textBaseline = 'alphabetic'; return g; }
function trace(g, P, close) { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); }
function stroke(g, P, c, w = 1.5, a = 1) { g.save(); g.globalAlpha *= a; g.strokeStyle = c; g.lineWidth = w; trace(g, P); g.stroke(); g.restore(); }
function fillUnder(g, P, base, c) { g.save(); g.fillStyle = c; trace(g, [[P[0][0], base], ...P, [P[P.length - 1][0], base]], 1); g.fill(); g.restore(); }
function T(g, s, x, y, o = {}) { g.save(); g.font = `${o.w || 400} ${o.s || 12}px ${o.f || 'Tight'}`; if (o.st) g.fontStretch = ({ '87%': 'semi-condensed', '75%': 'condensed', '95%': 'normal', '100%': 'normal', '105%': 'normal', '110%': 'semi-expanded', '125%': 'expanded' })[o.st] || 'normal'; g.letterSpacing = (o.ls || 0) + 'px'; g.textAlign = 'left'; g.fillStyle = o.c || '#fff'; if (o.al != null) g.globalAlpha *= o.al; const m = g.measureText(s), wd = m.width - (o.ls || 0); const X = o.a === 'c' ? x - wd / 2 : o.a === 'r' ? x - wd : x; if (o.stroke) { g.strokeStyle = o.c; g.lineWidth = o.stroke; g.strokeText(s, X, y); } else g.fillText(s, X, y); g.restore(); return wd; }
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const box = (g, x, y, w, h, r, c, lw) => { rr(g, x, y, w, h, r); if (lw) { g.strokeStyle = c; g.lineWidth = lw; g.stroke(); } else { g.fillStyle = c; g.fill(); } };
const disc = (g, x, y, r, c, lw) => { g.beginPath(); g.arc(x, y, r, 0, TAU); if (lw) { g.strokeStyle = c; g.lineWidth = lw; g.stroke(); } else { g.fillStyle = c; g.fill(); } };
const line = (g, x0, y0, x1, y1, c, w = 1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
const lin = (g, x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach(([o, c]) => q.addColorStop(o, c)); return q; };
const rad = (g, x, y, r0, r1, ...s) => { const q = g.createRadialGradient(x, y, r0, x, y, r1); s.forEach(([o, c]) => q.addColorStop(o, c)); return q; };
const ang = (v) => (-225 + 270 * v) * Math.PI / 180; // dial: 0 at lower left, 1 at lower right
const arc = (g, x, y, r, v0, v1, c, w) => { g.beginPath(); g.arc(x, y, r, ang(v0), ang(v1)); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
const pol = (x, y, r, v) => [x + r * Math.cos(ang(v)), y + r * Math.sin(ang(v))];
/** src drawn onto g, optionally blurred, with a blend mode */
function put(g, src, o = {}) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = o.m || 'source-over'; g.globalAlpha = o.a ?? 1; if (o.blur) g.filter = `blur(${o.blur * R}px)`; const c = src.canvas || src; g.drawImage(c, 0, 0, g.canvas.width, g.canvas.height); g.restore(); }
/** light: a layer of lit things with its bloom */
function glow(g, src, b = [[2, .8], [8, .7], [28, .5]]) { for (const [r, a] of b) put(g, src, { blur: r, a, m: 'lighter' }); put(g, src, { m: 'lighter' }); }

/* icons in a 16 px square centred on x, y */
const IC = { undo: 'M3 6.5H9.75A3.25 3.25 0 0 1 9.75 13H6M5.75 3.75L3 6.5L5.75 9.25', redo: 'M13 6.5H6.25A3.25 3.25 0 0 0 6.25 13H10M10.25 3.75L13 6.5L10.25 9.25', save: 'M3 4A1 1 0 0 1 4 3H10.75L13 5.25V12A1 1 0 0 1 12 13H4A1 1 0 0 1 3 12ZM5.5 3V6H9.75V3M5.25 13V9.25H10.75V13', all: 'M2 5H7.5M11.5 5H14M2 11H4.5M8.5 11H14M9.5 3A2 2 0 1 1 9.5 7A2 2 0 1 1 9.5 3M6.5 9A2 2 0 1 1 6.5 13A2 2 0 1 1 6.5 9', l: 'M10 3L5 8L10 13', r: 'M6 3L11 8L6 13', d: 'M5 6.7L8 9.7L11 6.7', u: 'M5 9.3L8 6.3L11 9.3' };
const ic = (g, k, x, y, c, w = 1.3, s = 1) => { g.save(); g.translate(x - 8 * s, y - 8 * s); g.scale(s, s); g.strokeStyle = c; g.lineWidth = w; g.stroke(new Path2D(IC[k])); g.restore(); };
const logo = (g, x, y, h, c, fill) => { g.save(); g.translate(x, y); g.scale(h / 45.4, h / 45.4); g.translate(-1.3, -2.3); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 3.4; g.stroke(new Path2D('M26 4 L49 46 H3 Z')); g.fill(new Path2D('M27 14 L19 30 H25 L20 42 L32 25 H26 L31 14 Z')); g.restore(); };
/** 22 white keys, C1..C4; cb(kind, x, y, w, h, i, down) white first, then black */
function keys(x, y, w, h, cb, o = {}) { const n = 22, gap = o.gap ?? 2, kw = (w - gap * (n - 1)) / n, bl = { 0: -.09, 1: .09, 3: -.12, 4: 0, 5: .12 }, bh = h * (o.bh || .62), bw = kw * (o.bw || .56);
  for (let i = 0; i < n; i++) cb('w', x + i * (kw + gap), y, kw, h, i, i === 7);
  for (let i = 0; i < n - 1; i++) if (bl[i % 7] !== undefined) cb('b', x + i * (kw + gap) + kw + gap / 2 - bw / 2 + bl[i % 7] * bw, y, bw, bh, i, false); }

/* shaders */
const NOISE = `precision highp float; uniform vec2 res; uniform sampler2D t0; uniform sampler2D t1; uniform sampler2D t2;
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);} vec2 h2(vec2 p){return vec2(h1(p),h1(p+17.7));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;mat2 m=mat2(.8,.6,-.6,.8);for(int i=0;i<7;i++){s+=a*vn(p);p=m*p*2.03+11.3;a*=.5;}return s;}
float rdg(vec2 p){float a=.5,s=0.;mat2 m=mat2(.8,.6,-.6,.8);for(int i=0;i<6;i++){s+=a*(1.-abs(2.*vn(p)-1.));p=m*p*2.1+7.1;a*=.5;}return s;}
float vor(vec2 p,out vec2 id){vec2 i=floor(p),f=fract(p);float d=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h2(i+g);float q=length(g+o-f);if(q<d){d=q;id=i+g;}}return d;}
vec4 tx(sampler2D t,vec2 u){return texture2D(t,vec2(u.x,u.y));}
`;
/** run a fragment shader. main() gets uv 0..1 (y down), px in page units; write to gl_FragColor. tex: canvases as t0..t2 */
function shade(body, tex = [], w = W, h = H, s = R) { const c = document.createElement('canvas'); c.width = w * s; c.height = h * s; const g = c.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false }); const sh = (t, src) => { const o = g.createShader(t); g.shaderSource(o, src); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); return o; };
  const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0,1);}')); g.attachShader(p, sh(g.FRAGMENT_SHADER, NOISE.replace('precision highp float;', 'precision highp float; varying vec2 v;') + body)); g.linkProgram(p); g.useProgram(p);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); const a = g.getAttribLocation(p, 'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0); g.uniform2f(g.getUniformLocation(p, 'res'), w, h);
  tex.forEach((t, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, t.canvas || t); for (const [k, q] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, q); g.uniform1i(g.getUniformLocation(p, 't' + i), i); });
  g.viewport(0, 0, c.width, c.height); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); return c; }
const VERSIONS = {};
async function run(v) { await fonts(); const out = VERSIONS[v](); const c = out.canvas || out; c.style.cssText = `width:${W}px;height:${H}px;display:block`; document.body.append(c); document.title = 'ok'; }

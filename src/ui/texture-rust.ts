/**
 * The OSC page's surroundings (owner's reference, 10 Dec, `references-ui/osc-wood-ref.webp`): weathered, rust-stained dark
 * wood for the cheeks and a corroded near-black for the space round the boxes and the header. All code, no picture: each
 * texture is painted for the size it is shown at (`w` x `h` in layout units, `ppu` pixels per unit), with every feature
 * sized in layout units, so a wider or taller cheek or page gets more wood or more grime, never a stretched picture.
 * Matched to the reference by its numbers: colour, contrast, how far the grain runs across and down, how the wear is spread.
 */

/** a hash of a lattice point, 0..1 */
function hash(i: number, j: number, s: number): number {
  let h = (i * 374761393 + j * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** smooth value noise, unbounded (no tiling), cells `cx` across and `cy` down */
function vn(x: number, y: number, cx: number, cy: number, s: number): number {
  const fx = x / cx, fy = y / cy, i = Math.floor(fx), j = Math.floor(fy);
  let u = fx - i, v = fy - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** fractal value noise: `o` octaves from cells `cx` x `cy`, each half the size, 0..1 */
function fbm(x: number, y: number, cx: number, cy: number, s: number, o = 4): number {
  let t = 0, a = 1, n = 0;
  for (let k = 0; k < o; k++) {
    t += a * vn(x, y, cx, cy, s + k * 101);
    n += a;
    a *= 0.5;
    cx *= 0.5;
    cy *= 0.5;
  }
  return t / n;
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** a seeded random stream */
function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) >>> 0) / 4294967296;
}

export type RGB = Float32Array; // r, g, b per pixel, 0..255

/** quantiles (0.5 %, 5 %, 10 % ... 95 %, 99.5 %) of the reference's brightness, the tone curve the textures end on */
const Q_AT = [0.005, ...Array.from({ length: 19 }, (_, k) => (k + 1) * 0.05), 0.995];
const WOOD_Q = [18.3, 22, 23.3, 24, 25, 25.7, 26.3, 26.7, 27.3, 27.7, 28.3, 28.3, 29.3, 29.3, 30.3, 31, 31.7, 33, 34.3, 36.7, 46];

/** a field's own quantiles mapped onto a target's: same shapes, the reference's tones */
function toneMap(L: Float32Array, target: number[]): void {
  const n = L.length, step = Math.max(1, Math.floor(n / 40000)), sm: number[] = [];
  for (let i = 0; i < n; i += step) sm.push(L[i]);
  sm.sort((a, b) => a - b);
  const src = Q_AT.map((q) => sm[Math.min(sm.length - 1, Math.floor(q * sm.length))]);
  for (let i = 0; i < n; i++) {
    const v = L[i];
    let k = 0;
    while (k < src.length - 2 && v > src[k + 1]) k++;
    const a = src[k], b = src[k + 1], t = b > a ? (v - a) / (b - a) : 0;
    L[i] = target[k] + (target[k + 1] - target[k]) * t; // (linear past both ends)
  }
}

/** a separable box blur of radius `r` px, twice (close to a gaussian) */
function blur(L: Float32Array, w: number, h: number, r: number): void {
  if (r <= 0) return;
  const T = new Float32Array(L.length), k = Math.max(1, Math.round(r));
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, c = 0;
      for (let d = -k; d <= k; d++) { const xx = x + d; if (xx >= 0 && xx < w) { s += L[y * w + xx]; c++; } }
      T[y * w + x] = s / c;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, c = 0;
      for (let d = -k; d <= k; d++) { const yy = y + d; if (yy >= 0 && yy < h) { s += T[yy * w + x]; c++; } }
      L[y * w + x] = s / c;
    }
  }
}

/**
 * A wooden cheek, `w` x `h` layout units. `side` is where the instrument is (its edge in shadow). Dark vertical
 * streaks warped slowly sideways, long fibres, broad blotches, rough crusted patches (lighter rust with dark pits,
 * more of them near the top), the odd crack, a nail head now and then and a thin scratch; softened like a photo and
 * put on the reference's own tones and colours.
 */
export function rustWoodPixels(w: number, h: number, ppu: number, side: 'l' | 'r', seed = 7): { pw: number; ph: number; px: RGB } {
  const pw = Math.max(1, Math.round(w * ppu)), ph = Math.max(1, Math.round(h * ppu)), L = new Float32Array(pw * ph);
  const r = rng(seed * 7919 + 13), S = seed * 31, P = WOOD;
  const nails: [number, number, number][] = [], scratches: [number, number, number, number][] = [];
  for (let k = 0; k < Math.max(1, Math.round(h / 450)); k++) if (r() < 0.75) nails.push([w * (0.35 + r() * 0.35), r() * h, 4 + r() * 1.2]);
  for (let k = 0; k < Math.max(1, Math.round(h / 500)); k++) scratches.push([r() * w, r() * h, (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.4), 25 + r() * 40]);
  const rnd = rng(seed * 104729 + 1);
  for (let py = 0; py < ph; py++) {
    const y = (py + 0.5) / ppu;
    const warp = (vn(0, y, 1, 50, S + 1) - 0.5) * P.warp + (vn(0, y, 1, 12, S + 2) - 0.5) * P.warp * 0.3;
    const top = Math.exp(-y / P.topFall);
    for (let qx = 0; qx < pw; qx++) {
      const x = (qx + 0.5) / ppu, xw = x + warp + (vn(x, y, 10, 30, S + 4) - 0.5) * P.wiggle;
      let l = 0;
      l += (fbm(xw, y, P.streakX, P.streakY, S + 10, 3) - 0.5) * P.streak;          // dark and light streaks down the board
      l += (fbm(xw, y, P.fibX, P.fibY, S + 11, 2) - 0.5) * P.fib;                    // fibres
      l += (fbm(x, y, P.blotX, P.blotY, S + 12, 2) - 0.5) * P.blot;                  // broad blotches
      l += (fbm(x, y, P.roughS, P.roughS * 1.5, S + 15, 3) - 0.5) * P.rough;         // a rough surface everywhere
      l -= smooth(P.frT, P.frT + 0.06, fbm(x, y, 2.4, 3.2, S + 16, 3)) * P.freckle * vn(x, y, 14, 30, S + 17); // dark freckles
      const cr = vn(xw, y, 2.2, 40, S + 13);
      l -= smooth(0.88, 0.98, cr) * P.crack * vn(x, y, 20, 70, S + 14);             // cracks
      // rough crusted patches: lighter rust, dark pits, hard-edged
      const pm = fbm(x + (vn(x, y, 5, 8, S + 20) - 0.5) * 5, y, P.patchX, P.patchY, S + 21, 4) + top * P.topRough;
      const m = smooth(P.patchT, P.patchT + 0.08, pm);
      if (m > 0) {
        const c = fbm(x, y, P.crustS, P.crustS * 1.4, S + 22, 3);
        l += m * ((c - 0.5) * P.crust + P.patchLift);
        l -= m * smooth(0.66, 0.76, fbm(x, y, 1.5, 2, S + 23, 2)) * P.pit;
      }
      for (const [nx, ny, nr] of nails) {
        const dd = Math.hypot(x - nx, y - ny);
        if (dd < nr * 1.8) {
          const ring = smooth(nr, nr * 0.8, dd), hl = Math.max(0, 1 - Math.hypot(x - nx + nr * 0.35, y - ny + nr * 0.35) / (nr * 0.8));
          l += ring * (-0.6 + hl * 5) - smooth(nr * 1.6, nr * 0.95, dd) * (1 - ring) * 2.5;
        }
      }
      for (const [sx, sy, a, len] of scratches) {
        const dx = x - sx, dy = y - sy, t = dx * Math.cos(a) + dy * Math.sin(a);
        if (t < 0 || t > len) continue;
        const dist = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a));
        if (dist < 0.55) l += (1 - dist / 0.55) * 2.2 * Math.sin((Math.PI * t) / len) * (0.4 + vn(t, 0, 3, 1, S + 40));
      }
      L[py * pw + qx] = l + (rnd() - 0.5) * P.noise;
    }
  }
  blur(L, pw, ph, P.soft * ppu);
  toneMap(L, WOOD_Q);
  const px = new Float32Array(pw * ph * 3), cn = rng(seed * 31337 + 7);
  for (let py = 0; py < ph; py++) for (let qx = 0; qx < pw; qx++) {
    const x = (qx + 0.5) / ppu, inner = side === 'l' ? w - x : x, outer = side === 'l' ? x : w - x;
    const e = 1 - 0.8 * Math.exp(-inner / 0.9) - 0.25 * Math.exp(-inner / 4) - 0.5 * Math.exp(-outer / 1);
    const l = Math.min(60, Math.max(12, L[py * pw + qx])), o = (py * pw + qx) * 3, ch = (cn() - 0.5) * 2;
    // the reference's colour for its brightness (fitted on its wood), a little chroma noise
    px[o] = (-0.0163 * l * l + 2.2346 * l - 2.66 + ch * 1.5) * e;
    px[o + 1] = (0.0064 * l * l + 0.5548 * l + 1.41) * e;
    px[o + 2] = (0.0099 * l * l + 0.2106 * l + 1.25 - ch * 0.8) * e;
  }
  return { pw, ph, px };
}

/** the wood's knobs, in layout units and relative strengths (tuned against the reference) */
export const WOOD = {
  warp: 2, wiggle: 1.2, streakX: 3.4, streakY: 70, streak: 0.45, fibX: 1.4, fibY: 20, fib: 0.08, blotX: 30, blotY: 70, blot: 0.55,
  roughS: 0.75, rough: 0.31, frT: 0.66, freckle: 1.1,
  crack: 0.5, patchX: 14, patchY: 24, patchT: 0.52, topRough: 0.5, topFall: 35, crustS: 2.5, crust: 0.8, patchLift: 0.3, pit: 0.6,
  noise: 0.12, soft: 0.5,
};

/**
 * The space round the boxes: a flat near-black (6, 6, 6), corroded in patches (mostly clean at the top): soft
 * brown-grey stains, light flecks, rust-orange spots, small round pits and the odd scratch. `shadows` are the edges
 * that cast a shadow onto it ([x in units, +1 = falls to the right, -1 = to the left]: the wood's inner edges); `hidden`
 * are the rectangles ([x, y, w, h] in units) something solid covers, left plain (a quicker paint).
 */
export function grimePixels(
  w: number, h: number, ppu: number, seed = 3, shadows: [number, number][] = [], hidden: [number, number, number, number][] = [],
): { pw: number; ph: number; px: RGB } {
  const pw = Math.max(1, Math.round(w * ppu)), ph = Math.max(1, Math.round(h * ppu)), n = pw * ph;
  const S = seed * 37, rnd = rng(seed * 7717 + 5), P = GRIME, r = rng(seed * 5003 + 11);
  const L = new Float32Array(n).fill(6), W = new Float32Array(n), C = new Float32Array(n);
  // where it is worn: soft and large, so worked out every 4 units and blended in between
  const G = 4, cw = Math.ceil(w / G) + 2, chh = Math.ceil(h / G) + 2, cg = new Float32Array(cw * chh);
  for (let j = 0; j < chh; j++) for (let k = 0; k < cw; k++) {
    const x = k * G, y = j * G;
    cg[j * cw + k] = smooth(P.covT, P.covT + 0.2, fbm(x, y, P.covS, P.covS * 1.4, S + 1, 3) + P.down * smooth(P.downFrom, P.downTo, y));
  }
  for (let py = 0; py < ph; py++) {
    const y = (py + 0.5) / ppu, fy = y / G, j = Math.floor(fy), ty = fy - j;
    const skip = hidden.filter(([, hy, , hh]) => y >= hy && y < hy + hh);
    for (let qx = 0; qx < pw; qx++) {
      const x = (qx + 0.5) / ppu, i = py * pw + qx, fx = x / G, k = Math.floor(fx), tx = fx - k, o = j * cw + k;
      if (skip.length && skip.some(([hx, , hw]) => x >= hx && x < hx + hw)) continue;
      const cov = (cg[o] * (1 - tx) + cg[o + 1] * tx) * (1 - ty) + (cg[o + cw] * (1 - tx) + cg[o + cw + 1] * tx) * ty;
      C[i] = cov;
      if (cov < 0.002) continue;
      const wx = x + (vn(x, y, 6, 6, S + 2) - 0.5) * 5, wy = y + (vn(x, y, 6, 6, S + 3) - 0.5) * 5;
      const st = fbm(wx, wy, P.stainS, P.stainS * 1.3, S + 4, 3), amt = 0.35 + 1.1 * fbm(x, y, 22, 30, S + 9, 2);                       // stains
      const fl = fbm(wx, wy, P.flakeS, P.flakeS * 1.2, S + 5, 3);                       // flecks and hollows
      const ru = smooth(P.rustT, P.rustT + 0.16, fbm(wx, wy, P.rustS, P.rustS * 1.3, S + 6, 3)); // rust spots
      L[i] += cov * amt * ((st - 0.5) * P.stain + smooth(0.6, 0.66, fl) * P.flake - smooth(0.4, 0.34, fl) * P.hollow + ru * P.rust + (vn(x, y, 1, 1, S + 8) - 0.5) * P.fine);
      W[i] = cov * (P.warm * smooth(0.45, 0.65, st) + ru * P.rustWarm);
    }
  }
  // pits: rings with a dark middle, a few per 1000 square units, more where it is worn
  for (let k = 0, m = Math.round(((w * h) / 1000) * P.pits); k < m; k++) {
    const cx = r() * w, cy = r() * h, pr = 1.2 + r() * 1.6, R = pr * 1.4;
    for (let py = Math.max(0, Math.floor((cy - R) * ppu)); py < Math.min(ph, Math.ceil((cy + R) * ppu)); py++)
      for (let qx = Math.max(0, Math.floor((cx - R) * ppu)); qx < Math.min(pw, Math.ceil((cx + R) * ppu)); qx++) {
        const i = py * pw + qx, dd = Math.hypot((qx + 0.5) / ppu - cx, (py + 0.5) / ppu - cy);
        if (dd >= R) continue;
        const c = C[i];
        L[i] += c * (Math.exp(-(((dd - pr) / (pr * 0.25)) ** 2)) * 3.5 - smooth(pr * 0.8, 0, dd) * 1.8);
        W[i] += c * 0.4;
      }
  }
  // scratches: thin light lines
  for (let k = 0, m = Math.round(((w * h) / 100000) * P.scratches); k < m; k++) {
    const sx = r() * w, sy = r() * h, a = r() * Math.PI, len = 10 + r() * 30, steps = Math.ceil(len * ppu * 2);
    for (let t = 0; t <= steps; t++) {
      const u = t / steps, qx = Math.floor((sx + Math.cos(a) * len * u) * ppu), py = Math.floor((sy + Math.sin(a) * len * u) * ppu);
      if (qx >= 0 && qx < pw && py >= 0 && py < ph) L[py * pw + qx] = Math.max(L[py * pw + qx], 6 + 3 * Math.sin(Math.PI * u) * (C[py * pw + qx] * 0.6 + 0.4));
    }
  }
  blur(L, pw, ph, P.soft * ppu);
  const px = new Float32Array(n * 3);
  for (let py = 0; py < ph; py++) for (let qx = 0; qx < pw; qx++) {
    const x = (qx + 0.5) / ppu, i = py * pw + qx;
    let l = L[i];
    if (rnd() < 0.0008) l += 3 + rnd() * 8;
    for (const [ex, dir] of shadows) {
      const dd = (x - ex) * dir;
      if (dd >= 0 && dd < 14) l *= 1 - 0.68 * Math.exp(-dd / P.shadow);
    }
    l = Math.max(0, l);
    const wm = Math.min(1, W[i]);
    px[i * 3] = l * (1 + 0.55 * wm); px[i * 3 + 1] = l * (1 + 0.05 * wm); px[i * 3 + 2] = l * (1 - 0.3 * wm);
  }
  return { pw, ph, px };
}

/** the grime's knobs, in layout units and strengths (tuned against the reference) */
export const GRIME = {
  covS: 38, covT: 0.41, down: 1, downFrom: 150, downTo: 600, stainS: 14, stain: 11, flakeS: 3.2, flake: 5.5, hollow: 3.5,
  rustS: 20, rustT: 0.7, rust: 5, rustWarm: 0.9, warm: 0.15, fine: 0.5, pits: 0.35, scratches: 6, shadow: 5, soft: 0.5,
};

/** pixels to a picture */
export function toDataURL({ pw, ph, px }: { pw: number; ph: number; px: RGB }): string {
  const cv = document.createElement('canvas');
  cv.width = pw;
  cv.height = ph;
  const g = cv.getContext('2d')!, img = g.createImageData(pw, ph);
  for (let i = 0, n = pw * ph; i < n; i++) {
    img.data[i * 4] = px[i * 3];
    img.data[i * 4 + 1] = px[i * 3 + 1];
    img.data[i * 4 + 2] = px[i * 3 + 2];
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return cv.toDataURL();
}

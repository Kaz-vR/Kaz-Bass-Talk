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
const WOOD_Q = [18.3, 22, 23.3, 24, 25, 25.7, 26.3, 26.7, 27.3, 27.7, 28.3, 28.3, 29.3, 29.3, 30.3, 31, 31.7, 32.8, 33.8, 35.2, 39.5]; // (its lightest 10 % held back a little: owner, 10 Dec)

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
export function rustWoodPixels(w: number, h: number, ppu: number, side: 'l' | 'r', seed = 7, look = ''): { pw: number; ph: number; px: RGB } {
  // (looks to choose from, owner, 10 Dec: 'a' its light patches held down, 'b' no light wear at all (only darker wear,
  // the grain carries the light), 'c' as b with an even, quieter grain)
  const noLight = look === 'b' || look === 'c';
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
      l += (fbm(x, y, P.blotX, P.blotY, S + 12, 2) - 0.5) * P.blot * (look === 'c' ? 0.3 : 1); // broad blotches
      l += (fbm(x, y, P.roughS, P.roughS * 1.5, S + 15, 3) - 0.5) * P.rough;         // a rough surface everywhere
      l -= smooth(P.frT, P.frT + 0.06, fbm(x, y, 2.4, 3.2, S + 16, 3)) * P.freckle * vn(x, y, 14, 30, S + 17); // dark freckles
      const cr = vn(xw, y, 2.2, 40, S + 13);
      l -= smooth(0.88, 0.98, cr) * P.crack * vn(x, y, 20, 70, S + 14);             // cracks
      // rough crusted patches: lighter rust, dark pits, hard-edged
      const pm = fbm(x + (vn(x, y, 5, 8, S + 20) - 0.5) * 5, y, P.patchX, P.patchY, S + 21, 4) + top * P.topRough;
      const m = smooth(P.patchT, P.patchT + 0.08, pm);
      if (m > 0) {
        const c = fbm(x, y, P.crustS, P.crustS * 1.4, S + 22, 3);
        l += m * (noLight ? Math.min(0, (c - 0.5) * P.crust) : (c - 0.5) * P.crust + P.patchLift);
        l -= m * smooth(0.66, 0.76, fbm(x, y, 1.5, 2, S + 23, 2)) * P.pit;
      }
      for (const [nx, ny, nr] of nails) {
        const dd = Math.hypot(x - nx, y - ny);
        if (dd < nr * 1.8) {
          const ring = smooth(nr, nr * 0.8, dd), hl = Math.max(0, 1 - Math.hypot(x - nx + nr * 0.35, y - ny + nr * 0.35) / (nr * 0.8));
          l += ring * (-0.6 + hl * (noLight ? 0 : 5)) - smooth(nr * 1.6, nr * 0.95, dd) * (1 - ring) * 2.5;
        }
      }
      for (const [sx, sy, a, len] of noLight ? [] : scratches) {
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
  // the light end held down: above the knee it rises only a little (a: hard, b: gently)
  const knee = look === 'a' ? 29.5 : noLight ? 31 : 99, keep = look === 'a' ? 0.25 : 0.5;
  for (let i = 0; i < L.length; i++) if (L[i] > knee) L[i] = knee + (L[i] - knee) * keep;
  const px = new Float32Array(pw * ph * 3), cn = rng(seed * 31337 + 7);
  for (let py = 0; py < ph; py++) for (let qx = 0; qx < pw; qx++) {
    const x = (qx + 0.5) / ppu, inner = side === 'l' ? w - x : x, outer = side === 'l' ? x : w - x;
    const e = 1 - 0.8 * Math.exp(-inner / 0.9) - 0.25 * Math.exp(-inner / 4) - 0.5 * Math.exp(-outer / 1);
    const l = Math.min(60, Math.max(12, L[py * pw + qx])), o = (py * pw + qx) * 3, ch = (cn() - 0.5) * 2;
    // the reference's colour for its brightness (fitted on its wood), a little chroma noise
    const c0 = -0.0163 * l * l + 2.2346 * l - 2.66 + ch * 1.5, c1 = 0.0064 * l * l + 0.5548 * l + 1.41, c2 = 0.0099 * l * l + 0.2106 * l + 1.25 - ch * 0.8;
    // then darker and less saturated (owner's second reference, 10 Dec, `references-ui/osc-wood-ref2.webp`): each
    // channel's average and spread moved from the first reference's wood onto the second's
    const k = look === 'c' ? 0.6 : 1;
    px[o] = (WOOD_TO[0][1] + (c0 - WOOD_TO[0][0]) * WOOD_TO[0][2] * k) * e;
    px[o + 1] = (WOOD_TO[1][1] + (c1 - WOOD_TO[1][0]) * WOOD_TO[1][2] * k) * e;
    px[o + 2] = (WOOD_TO[2][1] + (c2 - WOOD_TO[2][0]) * WOOD_TO[2][2] * k) * e;
  }
  // the wood's own colour, exactly (owner's pick, 26 Dec, option 1: L* 11, a muted dark walnut): the average across the
  // middle of the cheek is set to WOOD_AVG, every pixel keeping its difference from it (the grain, the shaded edges)
  {
    const M = [0, 0, 0]; let N = 0;
    for (let py = 0; py < ph; py++) for (let qx = Math.floor(pw * 0.2); qx < Math.ceil(pw * 0.8); qx++) { const o = (py * pw + qx) * 3; M[0] += px[o]; M[1] += px[o + 1]; M[2] += px[o + 2]; N++; }
    for (let o = 0; o < px.length; o += 3) for (let c = 0; c < 3; c++) px[o + c] += WOOD_AVG[c] - M[c] / N;
  }
  return { pw, ph, px };
}
/** the wood's average colour, #261c17 (owner's pick, 26 Dec) */
export const WOOD_AVG: [number, number, number] = [38, 28, 23];

/** per channel: the first reference's wood average, the second's, and the spread's ratio (second / first) */
const WOOD_TO: [number, number, number][] = [[47.3, 29.1, (1.12 * 3.13) / 6.12], [22.1, 16.9, (1.15 * 2.51) / 4.69], [15.3, 13.0, (1.2 * 2.27) / 4.18]] // (x 1.12-1.2: measured on screen, after the edges);

/** the wood's knobs, in layout units and relative strengths (tuned against the reference) */
export const WOOD = {
  warp: 2, wiggle: 1.2, streakX: 3.4, streakY: 70, streak: 0.45, fibX: 1.4, fibY: 20, fib: 0.08, blotX: 30, blotY: 70, blot: 0.55,
  roughS: 0.75, rough: 0.31, frT: 0.66, freckle: 1.1,
  crack: 0.5, patchX: 14, patchY: 24, patchT: 0.52, topRough: 0.5, topFall: 35, crustS: 2.5, crust: 0.45, patchLift: 0, pit: 0.6,
  noise: 0.12, soft: 0.5,
};

/**
 * The space round the boxes: dark painted metal (6, 6, 6) with a fine even grain, corroded in places like real wear,
 * not noise: patches where the paint has gone with a crisp edge, a lit rim on the top-left and a shadow on the
 * bottom-right (a height field lit from the top left), rust inside them (warm, mottled, pitted), chips of paint
 * flaking round their edges, faint rust runs below and the odd fine scratch. Mostly clean at the top. `shadows` are
 * the edges that cast a shadow onto it ([x in units, +1 = falls to the right, -1 = to the left]: the wood's inner
 * edges); `hidden` are the rectangles ([x, y, w, h] in units) something solid covers, left plain (a quicker paint);
 * `clean` are rectangles kept free of wear (behind the header's logo, preset bar and tabs, for reading; round the boxes),
 * the wear stopping `fade` units (default 10) short of them.
 */
export function grimePixels(
  w: number, h: number, ppu: number, seed = 3, shadows: [number, number][] = [], hidden: [number, number, number, number][] = [],
  clean: [number, number, number, number, number?][] = [],
): { pw: number; ph: number; px: RGB } {
  const pw = Math.max(1, Math.round(w * ppu)), ph = Math.max(1, Math.round(h * ppu)), n = pw * ph;
  const S = seed * 37, P = GRIME, rnd = rng(seed * 7717 + 5), r = rng(seed * 5003 + 11);
  const Hgt = new Float32Array(n), Ru = new Float32Array(n), Fl = new Float32Array(n), Pt = new Float32Array(n), vis = new Uint8Array(n);
  // where it can wear: large and soft, worked out every 4 units and blended
  const G = 4, cw = Math.ceil(w / G) + 2, chh = Math.ceil(h / G) + 2, cg = new Float32Array(cw * chh);
  for (let j = 0; j < chh; j++) for (let k = 0; k < cw; k++) {
    const x = k * G, y = j * G;
    cg[j * cw + k] = fbm(x, y, P.covS, P.covS * 1.3, S + 1, 3) + P.down * smooth(P.downFrom, P.downTo, y);
  }
  const edge = P.edge / ppu; // the patch edge's width, about a pixel
  for (let py = 0; py < ph; py++) {
    const y = (py + 0.5) / ppu, fy = y / G, j = Math.floor(fy), ty = fy - j;
    const skip = hidden.filter(([, hy, , hh]) => y >= hy - 2 && y < hy + hh + 2);
    for (let qx = 0; qx < pw; qx++) {
      const x = (qx + 0.5) / ppu, i = py * pw + qx;
      if (skip.length && skip.some(([hx, , hw]) => x >= hx - 2 && x < hx + hw + 2)) continue;
      vis[i] = 1;
      const fx = x / G, k = Math.floor(fx), tx = fx - k, o = j * cw + k;
      const cov = (cg[o] * (1 - tx) + cg[o + 1] * tx) * (1 - ty) + (cg[o + cw] * (1 - tx) + cg[o + cw + 1] * tx) * ty;
      if (cov < P.covT - 0.25) continue;
      // the patches: a warped noise cut at a level that falls as the wear rises, so they grow out of the worn areas
      const wx = x + (vn(x, y, 11, 11, S + 2) - 0.5) * 9, wy = y + (vn(x, y, 11, 11, S + 3) - 0.5) * 9;
      let cl = 0;
      for (const [cx, cy, cw2, ch2, fade] of clean) {
        const dx = Math.max(cx - x, x - cx - cw2, 0), dy = Math.max(cy - y, y - cy - ch2, 0);
        cl = Math.max(cl, 1 - smooth(0, fade ?? P.cleanFade, Math.hypot(dx, dy)));
      }
      const pv = fbm(wx, wy, P.patchS, P.patchS * 1.2, S + 4, 5) + (cov - P.covT) * P.grow - cl * 0.6;
      const t = P.patchT, patch = smooth(t - edge * 0.04, t + edge * 0.04, pv);
      // chips of paint flaking just outside the edge
      const near = smooth(t - 0.07, t - 0.01, pv) * (1 - patch);
      const chip = near > 0 ? smooth(0.6 - edge * 0.05, 0.6 + edge * 0.05, fbm(wx * 1.3, wy * 1.3, P.chipS, P.chipS, S + 5, 3)) * near : 0;
      Hgt[i] = -patch * 1 + chip * 0.7;
      if (patch > 0) {
        Ru[i] = patch * (0.55 + 0.45 * fbm(x, y, 3.5, 4, S + 6, 3));
        Pt[i] = patch * smooth(0.7, 0.78, fbm(x, y, 0.9, 0.9, S + 7, 2));
      }
      Fl[i] = chip;
    }
  }
  // rust runs: below a patch, faint and fading, only in some columns
  const decay = Math.exp(-1 / (P.run * ppu)), run = new Float32Array(pw), Rn = new Float32Array(n);
  const col = new Float32Array(pw);
  for (let qx = 0; qx < pw; qx++) col[qx] = smooth(0.55, 0.8, vn((qx + 0.5) / ppu, 0, 1.4, 1, S + 8));
  for (let py = 0; py < ph; py++) for (let qx = 0; qx < pw; qx++) {
    const i = py * pw + qx;
    run[qx] = Math.max(Ru[i], run[qx] * decay);
    Rn[i] = run[qx] * col[qx] * (1 - Ru[i]);
  }
  // fine scratches, a few
  const scr = new Float32Array(n);
  for (let k = 0, m = Math.round(((w * h) / 100000) * P.scratches); k < m; k++) {
    const sx = r() * w, sy = r() * h, a = r() * Math.PI, len = 8 + r() * 26, steps = Math.ceil(len * ppu * 2);
    for (let q = 0; q <= steps; q++) {
      const u = q / steps, qx = Math.floor((sx + Math.cos(a) * len * u) * ppu), py = Math.floor((sy + Math.sin(a) * len * u) * ppu);
      if (qx >= 0 && qx < pw && py >= 0 && py < ph) scr[py * pw + qx] = Math.max(scr[py * pw + qx], Math.sin(Math.PI * u));
    }
  }
  const px = new Float32Array(n * 3), lx = Math.max(1, Math.round(ppu * 0.8));
  for (let py = 0; py < ph; py++) {
    const y = (py + 0.5) / ppu;
    for (let qx = 0; qx < pw; qx++) {
      const i = py * pw + qx, x = (qx + 0.5) / ppu;
      let l = 6 + (rnd() - 0.5) * P.grain, R = 1, B = 1;
      if (vis[i]) {
        // lit from the top left: a slope facing it is lighter
        const up = py >= lx && qx >= lx ? Hgt[i - lx * pw - lx] : Hgt[i];
        const sh = (Hgt[i] - up) * P.light;
        const ru = Ru[i], fl = Fl[i];
        l += sh;
        l += ru * (P.rustL - 6 + (rnd() - 0.5) * 1.2) - Pt[i] * P.pit;
        l += fl * P.chipL + Rn[i] * P.runL + scr[i] * P.scrL;
        const warm = Math.min(1, ru * 0.9 + Rn[i] * 0.8);
        R = 1 + 0.55 * warm; B = 1 - 0.3 * warm;
      }
      for (const [ex, dir] of shadows) {
        const dd = (x - ex) * dir;
        if (dd >= 0 && dd < 14) l *= 1 - 0.68 * Math.exp(-dd / P.shadow);
      }
      l = Math.max(0, l);
      px[i * 3] = l * R; px[i * 3 + 1] = l * (R + B) * 0.5 * 1.02; px[i * 3 + 2] = l * B;
      void y;
    }
  }
  return { pw, ph, px };
}

/** the grime's knobs, in layout units and strengths */
export const GRIME = {
  covS: 60, covT: 0.55, down: 0.35, downFrom: 120, downTo: 600, grow: 0.6, patchS: 22, patchT: 0.66, edge: 1.2, chipS: 3,
  rustL: 8.2, pit: 3, chipL: 3.2, runL: 1.4, scrL: 2.2, light: 6, grain: 0.7, run: 14, scratches: 6, shadow: 5, cleanFade: 10,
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

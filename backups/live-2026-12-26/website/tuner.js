// DEV ONLY colour tuner for the owner (lives only in the published preview, never in website/): a ball on each colour we
// are deciding opens saturation, brightness and hex; Save (top of the screen) stores the values for Claude to read.
(() => {
  const START = { logo: '#f25d07', buy: '#f23005', osca: '#f20000', oscb: '#f23005', amp: '#129b82', filter: '#5f64c8', sub: '#6c3a9c', noise: '#c09b6d', wood: '#1c120d', panel: '#0a0a0b', bg: '#000000', knob: '#232324' };
  const store = { get: (k) => { try { return JSON.parse(localStorage.getItem('tuner:' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('tuner:' + k, JSON.stringify(v)); } catch {} } };
  // drag an element by a handle; a press that doesn't move stays a click. Positions are remembered per viewer.
  const draggable = (el, handle, key, onClick) => { let sx, sy, ox, oy, moved = false, down = false;
    handle.style.cursor = 'grab'; handle.style.touchAction = 'none';
    handle.addEventListener('pointerdown', (e) => { if (e.target.closest('input,.tarr,button:not(.tsave)') && e.target !== handle) return; down = true; moved = false; sx = e.clientX; sy = e.clientY; const r = el.getBoundingClientRect(); ox = r.left; oy = r.top; handle.setPointerCapture(e.pointerId); });
    handle.addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (!moved && Math.hypot(dx, dy) < 4) return; moved = true;
      Object.assign(el.style, { left: `${Math.max(0, Math.min(innerWidth - el.offsetWidth, ox + dx))}px`, top: `${Math.max(0, Math.min(innerHeight - el.offsetHeight, oy + dy))}px`, transform: 'none' }); });
    handle.addEventListener('pointerup', (e) => { if (!down) return; down = false; if (moved) { if (key) store.set(key, [el.style.left, el.style.top]); } else onClick?.(e); });
  };
  const NAME = { logo: 'Logo', buy: 'Buy buttons', osca: 'OSC A', oscb: 'OSC B', amp: 'Amp envelope', filter: 'Filter + filter envelope', sub: 'Sub', noise: 'Noise', wood: 'Wood', panel: 'Boxes and bars', bg: 'Background black', knob: 'Knobs' };
  // where each colour sits in the synth picture (image pixels, 2716 x 1500), and which colour it is
  const REG = [['osca', 158, 168, 591, 446], ['oscb', 761, 168, 591, 446], ['amp', 1364, 168, 591, 446], ['filter', 1967, 168, 591, 446], ['sub', 158, 626, 591, 446],
    ['noise', 761, 626, 591, 446], ['filter', 1967, 626, 591, 446], ['wood', 0, 0, 134, 1500], ['wood', 2582, 0, 134, 1500], ['logo', 158, 58, 84, 77]];
  // the dark neutrals (owner's call): the boxes and bars, the background black, the knobs' caps. Where they are in the
  // picture (image px), and a ball for each: on the long bar under the scope, right of the logo, on the amp's A knob.
  const GEO = {"keys": [544, 1194, 1996, 288], "boxes": [[158, 168, 591, 446], [761, 168, 591, 446], [1364, 168, 591, 446], [1967, 168, 591, 446], [158, 626, 591, 446], [761, 626, 591, 446], [1364, 626, 591, 446], [1967, 626, 591, 446], [158, 1080, 2400, 92], [158, 1180, 2400, 320], [176, 1194, 352, 288]], "knobs": [[246, 464, 92, 92], [342, 464, 92, 92], [438, 464, 92, 92], [534, 464, 92, 92], [630, 464, 92, 92], [849, 464, 92, 92], [945, 464, 92, 92], [1041, 464, 92, 92], [1137, 464, 92, 92], [1233, 464, 92, 92], [1449, 464, 92, 92], [1559, 464, 92, 92], [1669, 464, 92, 92], [1779, 464, 92, 92], [2215, 464, 92, 92], [2325, 464, 92, 92], [2435, 464, 92, 92], [353, 922, 92, 92], [463, 922, 92, 92], [791, 922, 92, 92], [901, 922, 92, 92], [1011, 922, 92, 92], [1121, 922, 92, 92], [1231, 922, 92, 92], [2052, 922, 92, 92], [2162, 922, 92, 92], [2272, 922, 92, 92], [2382, 922, 92, 92]], "panel": [158, 0, 2400, 1500]};
  const NBALLS = [["panel", 1660, 1126], ["bg", 1028, 77], ["knob", 1495, 510]];
  const NEUTRAL = new Set(['panel', 'bg', 'knob']);
  const col = { ...START };
  // ---- colour maths (HSL, 0..1)
  const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const rgb2hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
  const rgb2hsl = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const d = mx - mn, s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, s, l]; };
  const hsl2rgb = (h, s, l) => { if (!s) return [l, l, l]; const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; return [f(h + 1 / 3), f(h), f(h - 1 / 3)]; };
  const hsl = (h) => rgb2hsl(...hex2rgb(h));

  // ---- the website's own parts: logos (SVG files, redrawn in the colour) and the Buy buttons
  const logoSvg = (c, tight) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${tight ? '1.3 2.3 49.4 45.4' : '0 0 52 52'}" fill="none"><path d="M26 4 L49 46 H3 Z" stroke="${c}" stroke-width="3.4" stroke-linejoin="round"/><path d="M27 14 L19 30 H25 L20 42 L32 25 H26 L31 14 Z" fill="${c}"/></svg>`)}`;
  const css = document.createElement('style'); document.head.append(css);
  const applySite = () => {
    for (const im of document.querySelectorAll('img[src*="logo"], img[data-logo]')) { im.dataset.logo = im.dataset.logo || (im.getAttribute('src').includes('tight') ? 't' : 'f'); im.src = logoSvg(col.logo, im.dataset.logo === 't'); }
    const [r, g, b] = hex2rgb(col.buy).map((v) => Math.round(v * 255));
    css.textContent = `.b1{background:${col.buy}!important;box-shadow:0 0 24px rgba(${r},${g},${b},.45)!important}.b1:hover{box-shadow:0 0 36px rgba(${r},${g},${b},.75)!important}`;
  };

  // ---- the synth picture: drawn on a canvas, each region's coloured pixels moved to the new colour
  const fig = document.querySelector('.hero .synth'), img = fig?.querySelector('img');
  let cv, g, src, W, H, S = 0.5, mask = null;
  const setupPicture = () => {
    // the picture keeps the site's own angle and shadows (the .synth img rule, applied to the canvas's wrapper)
    const wrap = document.createElement('div'); wrap.className = 'tw';
    cv = document.createElement('canvas'); Object.assign(cv.style, { display: 'block', width: '100%', height: 'auto' });
    W = Math.round(img.naturalWidth * S); H = Math.round(img.naturalHeight * S); cv.width = W; cv.height = H; g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, W, H); src = g.getImageData(0, 0, W, H); img.style.display = 'none'; wrap.append(cv); fig.append(wrap);
    // a ball on each region of the picture (the first of each colour, plus the second wood cheek and filter envelope)
    // which pixels are which dark neutral: knob caps (inside a knob's circle), box panels (inside a box, at the box's
    // own dark grey), background (inside the synth's panel, near black); everything else (screens, text) is left alone
    mask = new Uint8Array(W * H); const sd = src.data, near = (i, c, t) => Math.abs(sd[i] - c[0]) <= t && Math.abs(sd[i + 1] - c[1]) <= t && Math.abs(sd[i + 2] - c[2]) <= t;
    const P = hex2rgb(START.panel).map((v) => v * 255), K = hex2rgb(START.knob).map((v) => v * 255);
    const sc = (v) => Math.round(v * S), inR = (x, y, [rx, ry, rw, rh]) => x >= sc(rx) && x < sc(rx + rw) && y >= sc(ry) && y < sc(ry + rh);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, n = sd[i] + sd[i + 1] + sd[i + 2], neutral = Math.max(sd[i], sd[i + 1], sd[i + 2]) - Math.min(sd[i], sd[i + 1], sd[i + 2]) < 14;
      if (!neutral || !inR(x, y, GEO.panel) || inR(x, y, GEO.keys)) continue; // the piano keys stay as they are
      const kn = GEO.knobs.find(([kx, ky, kw]) => (x - sc(kx + kw / 2)) ** 2 + (y - sc(ky + kw / 2)) ** 2 <= (sc(kw) * 0.36) ** 2);
      if (kn) { if (near(i, K, 16)) mask[y * W + x] = 3; continue; }
      if (GEO.boxes.some((b) => inR(x, y, b))) { if (near(i, P, 7)) mask[y * W + x] = 2; continue; }
      if (n <= 18) mask[y * W + x] = 1; }
    for (const [k, x, y] of NBALLS) ball(k, wrap, `${(x / 2716) * 100}%`, `${(y / 1500) * 100}%`);
    for (const [k, x, y, w, h] of REG) ball(k, wrap, `${((x + w / 2) / 2716) * 100}%`, `${((y + (k === 'wood' ? h * .5 : h * .22)) / 1500) * 100}%`);
    drawPicture();
  };
  let queued = false;
  const drawPicture = () => { if (!src || queued) return; queued = true; requestAnimationFrame(() => { queued = false;
    const out = new ImageData(new Uint8ClampedArray(src.data), W, H), d = out.data;
    for (const [k, x0, y0, w0, h0] of REG) { if (col[k] === START[k] || NEUTRAL.has(k)) continue;
      const [oh, os, ol] = hsl(START[k]), [nh, ns, nl] = hsl(col[k]), wood = k === 'wood';
      const x1 = Math.round((x0 + w0) * S), y1 = Math.round((y0 + h0) * S);
      for (let y = Math.round(y0 * S); y < y1; y++) for (let x = Math.round(x0 * S); x < x1; x++) { const i = (y * W + x) * 4;
        let [h, s, l] = rgb2hsl(src.data[i] / 255, src.data[i + 1] / 255, src.data[i + 2] / 255);
        if (!wood) { const dh = Math.min(Math.abs(h - oh), 1 - Math.abs(h - oh)); if (s < .25 || dh > .085 || l < .04) continue; } // only this colour's own pixels
        h = (h + nh - oh + 1) % 1; s = Math.max(0, Math.min(1, os ? s * ns / os : ns));
        l = nl >= ol ? l + (1 - l) * (nl - ol) / Math.max(.001, 1 - ol) : l * nl / Math.max(.001, ol);
        const [r, gg, b] = hsl2rgb(h, s, l); d[i] = r * 255; d[i + 1] = gg * 255; d[i + 2] = b * 255; } }
    // the dark neutrals: shifted by the difference between the new colour and the old one (keeps their grain and shading)
    const KEYS = [null, 'bg', 'panel', 'knob'], dl = KEYS.map((k) => k && col[k] !== START[k] ? hex2rgb(col[k]).map((v, j) => (v - hex2rgb(START[k])[j]) * 255) : null);
    if (mask && dl.some(Boolean)) for (let p = 0; p < mask.length; p++) { const m = mask[p]; if (!m || !dl[m]) continue; const i = p * 4, t = dl[m];
      d[i] = src.data[i] + t[0]; d[i + 1] = src.data[i + 1] + t[1]; d[i + 2] = src.data[i + 2] + t[2]; }
    g.putImageData(out, 0, 0); }); };

  // ---- the header background (the smoke loop): colour curves and a vignette, drawn over the video by a small WebGL pass
  const ID = () => [[0, 0], [1, 1]];
  const C0 = () => ({ rgb: ID(), r: ID(), g: ID(), b: ID(), lum: ID() });
  const GRADE0 = { curves: C0(), vig: { amount: 0, size: 50, round: 50, feather: 50 }, sparks: C0(), buyFire: C0(), buySparks: C0() };   // curves = the header smoke's, sparks = the header sparks', buyFire / buySparks = the Buy part's
  const grade = JSON.parse(JSON.stringify(GRADE0));
  const setGrade = (g2) => { const n = JSON.parse(JSON.stringify(g2 || GRADE0)); grade.curves = { ...GRADE0.curves, ...n.curves }; grade.vig = { ...GRADE0.vig, ...n.vig }; grade.sparks = { ...GRADE0.sparks, ...n.sparks }; grade.buyFire = { ...GRADE0.buyFire, ...n.buyFire }; grade.buySparks = { ...GRADE0.buySparks, ...n.buySparks }; };
  const isId = () => JSON.stringify(grade) === JSON.stringify(GRADE0);
  // a curve through its points: monotone cubic (no overshoot, as in Photoshop's and Lightroom's curves), as 256 values
  const curveLut = (pts) => { const P = [...pts].sort((a, b) => a[0] - b[0]), n = P.length, out = new Float32Array(256);
    const dx = [], m = [], t = []; for (let i = 0; i < n - 1; i++) { dx[i] = Math.max(1e-6, P[i + 1][0] - P[i][0]); m[i] = (P[i + 1][1] - P[i][1]) / dx[i]; }
    t[0] = m[0] ?? 0; t[n - 1] = m[n - 2] ?? 0; for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : 3 * (dx[i - 1] + dx[i]) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
    for (let k = 0; k < 256; k++) { const x = k / 255; let y;
      if (x <= P[0][0]) y = P[0][1]; else if (x >= P[n - 1][0]) y = P[n - 1][1];
      else { let i = 0; while (x > P[i + 1][0]) i++; const h = dx[i], u = (x - P[i][0]) / h, u2 = u * u, u3 = u2 * u;
        y = (2 * u3 - 3 * u2 + 1) * P[i][1] + (u3 - 2 * u2 + u) * h * t[i] + (-2 * u3 + 3 * u2) * P[i + 1][1] + (u3 - u2) * h * t[i + 1]; }
      out[k] = Math.max(0, Math.min(1, y)); } return out; };
  const hb = document.querySelector('.hero .hero-bg'), vid = hb?.querySelector('video'), spk = document.querySelector('.hero canvas.sparks');
  const eb = document.querySelector('.end .end-bg'), eimg = eb?.querySelector('img'), espk = document.querySelector('.end canvas.sparks');
  // one WebGL pass over an element: curves (Red, Green, Blue, then RGB, then Brightness) and, for the smoke, the vignette.
  // The smoke pass draws the video cover-fitted; the sparks pass draws the sparks canvas as it would look over black
  // (premultiplied), curved, keeping its transparency, and hides the original.
  const makePass = ({ el, after, getSrc, cover, premult, curves, vig, hideOrig }) => {
    const cv = document.createElement('canvas'); cv.className = 'tgrade' + (premult ? ' tgrade-sp' : ''); after.after(cv);
    const gl = cv.getContext('webgl', { premultipliedAlpha: !!premult, preserveDrawingBuffer: true, alpha: !!premult }); if (!gl) return null;
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision mediump float; varying vec2 v; uniform sampler2D V, L; uniform vec2 sc, off, asp; uniform vec4 vg; uniform float pm;
      vec4 l0(float x){ return texture2D(L, vec2((x * 255. + .5) / 256., .25)); } float l1(float x){ return texture2D(L, vec2((x * 255. + .5) / 256., .75)).r; }
      void main(){ vec4 t = texture2D(V, off + v * sc); vec3 c = pm > .5 ? t.rgb * t.a : t.rgb;
        c = vec3(l0(c.r).r, l0(c.g).g, l0(c.b).b);                    // the Red, Green and Blue curves
        c = vec3(l0(c.r).a, l0(c.g).a, l0(c.b).a);                    // then the RGB curve (all three together)
        float y = dot(c, vec3(.2126, .7152, .0722)), y2 = l1(y);      // then Brightness: the luminance only, the colour kept
        c = y > .002 ? c * (y2 / y) : vec3(y2);
        vec2 q = (v - .5) * 2.; q.x *= mix(1., asp.x / asp.y, vg.z);  // the vignette: round 0 = the frame's shape, 1 = a circle
        float d = length(q) / length(vec2(mix(1., asp.x / asp.y, vg.z), 1.));
        float mk = smoothstep(vg.y, vg.y + vg.w * (1.15 - vg.y) + .001, d);
        c = vg.x < 0. ? c * (1. + vg.x * mk) : c + (1. - c) * vg.x * mk;
        gl_FragColor = pm > .5 ? vec4(clamp(c, 0., 1.), t.a) : vec4(clamp(c, 0., 1.), 1.); }`));
    gl.linkProgram(pr); gl.useProgram(pr);
    const bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const ap = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
    const U = {}; for (const u of ['V', 'L', 'sc', 'off', 'asp', 'vg', 'pm']) U[u] = gl.getUniformLocation(pr, u);
    const mk = (unit) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const texV = mk(0), texL = mk(1); gl.uniform1i(U.V, 0); gl.uniform1i(U.L, 1); gl.uniform1f(U.pm, premult ? 1 : 0);
    let on = false, lutKey = '';
    const frame = () => { requestAnimationFrame(frame);
      const C = curves(), V = vig ? vig() : GRADE0.vig, now = JSON.stringify([C, V]) !== JSON.stringify([GRADE0.curves, GRADE0.vig]);
      if (now !== on) { on = now; cv.style.display = on ? 'block' : 'none'; if (hideOrig) hideOrig.style.opacity = on ? '0' : ''; } if (!on) return;
      const src = getSrc(); if (!src) return; const [el2, vw, vh] = src;
      const r = el.getBoundingClientRect(), dpr = premult ? 1 : Math.min(devicePixelRatio || 1, 1.5), cw = premult ? el2.width : Math.round(r.width * dpr), ch = premult ? el2.height : Math.round(r.height * dpr);
      if (!cw || !ch) return; if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
      gl.viewport(0, 0, cw, ch);
      const k = cover ? Math.max(cw / vw, ch / vh) : 1, sx = cover ? cw / (vw * k) : 1, sy = cover ? ch / (vh * k) : 1;
      gl.uniform2f(U.sc, sx, sy); gl.uniform2f(U.off, (1 - sx) / 2, (1 - sy) / 2); gl.uniform2f(U.asp, cw, ch);
      gl.uniform4f(U.vg, V.amount / 100, V.size / 100, V.round / 100, V.feather / 100);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texV); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el2); } catch { return; }
      const key = JSON.stringify(C); if (key !== lutKey) { lutKey = key; const a = ['r', 'g', 'b', 'rgb'].map((c) => curveLut(C[c])), lm = curveLut(C.lum), d = new Uint8Array(256 * 2 * 4);
        for (let i = 0; i < 256; i++) { for (let j = 0; j < 4; j++) d[i * 4 + j] = Math.round(a[j][i] * 255); d[(256 + i) * 4] = Math.round(lm[i] * 255); d[(256 + i) * 4 + 3] = 255; }
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texL); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); }
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    requestAnimationFrame(frame); return cv; };
  const gradeDirty = () => {};
  const setupGrade = () => {
    let poster = null; if (vid.poster) { poster = new Image(); poster.src = vid.poster; }
    // the smoke: drawn over the video (and under the site's own vignette layer and the sparks)
    makePass({ el: hb, after: vid, cover: true, curves: () => grade.curves, vig: () => grade.vig,
      getSrc: () => (vid.readyState >= 2 && vid.videoWidth ? [vid, vid.videoWidth, vid.videoHeight] : poster?.complete && poster.naturalWidth ? [poster, poster.naturalWidth, poster.naturalHeight] : null) });
    if (spk) makePass({ el: spk, after: spk, premult: true, curves: () => grade.sparks, hideOrig: spk, getSrc: () => [spk, spk.width, spk.height] });
    // the Buy part: its fire and its sparks. The fire is a GIF, and a page's scripts only ever see a GIF's first frame,
    // so its frames are decoded here (ImageDecoder) and played on the tuner's own clock under the curves
    // the live fire (fire.html in an iframe, for now): its canvas is graded directly, the grade drawn over the iframe
    const efr = eb?.querySelector('iframe');
    if (efr) makePass({ el: eb, after: efr, cover: true, curves: () => grade.buyFire,
      getSrc: () => { const c = efr.contentDocument?.querySelector('canvas'); return c && eb.classList.contains('live') ? [c, c.width, c.height] : null; } });
    else if (eimg && 'ImageDecoder' in window) { const fr = []; let total = 0;
      (async () => { try { const r = await fetch(eimg.currentSrc || eimg.src), d = new ImageDecoder({ data: r.body, type: 'image/gif' }); await d.tracks.ready;
        const n = d.tracks.selectedTrack.frameCount; for (let k = 0; k < n; k++) { const f = (await d.decode({ frameIndex: k })).image, dur = (f.duration || 100000) / 1000;
          fr.push([await createImageBitmap(f, { imageOrientation: 'flipY' }), total, dur]); /* WebGL's flip does not apply to bitmaps */ total += dur; f.close(); } } catch {} })();
      makePass({ el: eb, after: eimg, cover: true, curves: () => grade.buyFire,
        getSrc: () => { if (!total || fr.length < 2) return null; const t = performance.now() % total; const f = fr.find(([, s0, d]) => t >= s0 && t < s0 + d) || fr[0]; return [f[0], f[0].width, f[0].height]; } }); }
    if (espk) makePass({ el: espk, after: espk, premult: true, curves: () => grade.buySparks, hideOrig: espk, getSrc: () => [espk, espk.width, espk.height] });
  };

  // the two shapes on the header: a square for the curves, a diamond for the vignette
  const CH = { rgb: ['RGB', '#ece8e4'], r: ['Red', '#f20000'], g: ['Green', '#2fbf71'], b: ['Blue', '#4a7bff'], lum: ['Brightness', '#9b958f'] };
  let chan = 'rgb';
  const openCurves = (anchor, which = 'curves', title = 'Curves · header smoke') => { const P = mkPanel(title, anchor); const CV = () => grade[which];
    P.body.innerHTML = `<div class="tch">${Object.entries(CH).map(([k, [n]]) => `<button data-c="${k}">${n}</button>`).join('')}</div><canvas class="tcv" width="496" height="496"></canvas><p class="thint">Click to add a point, drag to move, double-click or drag out to remove.</p><div class="row2"><button class="rc">Reset curve</button><button class="ra">Reset all</button><button class="cl">Close</button></div>`;
    const cv2 = P.body.querySelector('.tcv'), g2 = cv2.getContext('2d'), N = 496, pad = 0;
    const toPx = ([x, y]) => [x * N, (1 - y) * N], fromEv = (e) => { const r = cv2.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height]; };
    const draw = () => { g2.clearRect(0, 0, N, N); g2.fillStyle = '#000'; g2.fillRect(0, 0, N, N); g2.strokeStyle = '#2a2624'; g2.lineWidth = 1;
      for (let i = 1; i < 4; i++) { g2.beginPath(); g2.moveTo(i * N / 4, 0); g2.lineTo(i * N / 4, N); g2.moveTo(0, i * N / 4); g2.lineTo(N, i * N / 4); g2.stroke(); }
      g2.strokeStyle = '#3a3532'; g2.beginPath(); g2.moveTo(0, N); g2.lineTo(N, 0); g2.stroke();
      for (const k of Object.keys(CH)) if (k !== chan && JSON.stringify(CV()[k]) !== JSON.stringify(ID())) { const L = curveLut(CV()[k]); g2.strokeStyle = CH[k][1] + '55'; g2.lineWidth = 2; g2.beginPath(); for (let i = 0; i < 256; i++) g2[i ? 'lineTo' : 'moveTo'](i / 255 * N, (1 - L[i]) * N); g2.stroke(); }
      const L = curveLut(CV()[chan]); g2.strokeStyle = CH[chan][1]; g2.lineWidth = 3; g2.beginPath(); for (let i = 0; i < 256; i++) g2[i ? 'lineTo' : 'moveTo'](i / 255 * N, (1 - L[i]) * N); g2.stroke();
      for (const p of CV()[chan]) { const [x, y] = toPx(p); g2.fillStyle = '#000'; g2.strokeStyle = CH[chan][1]; g2.lineWidth = 3; g2.beginPath(); g2.rect(x - 7, y - 7, 14, 14); g2.fill(); g2.stroke(); }
      P.body.querySelectorAll('.tch button').forEach((b) => b.classList.toggle('on', b.dataset.c === chan)); };
    let drag = -1;
    const hit = (q) => CV()[chan].findIndex((p) => Math.hypot((p[0] - q[0]) * 248, (p[1] - q[1]) * 248) < 9);
    cv2.addEventListener('pointerdown', (e) => { const q = fromEv(e), pts = CV()[chan]; let i = hit(q);
      if (i < 0) { q[0] = Math.max(0, Math.min(1, q[0])); q[1] = Math.max(0, Math.min(1, q[1])); pts.push(q); pts.sort((a, b) => a[0] - b[0]); i = pts.indexOf(q); }
      drag = i; cv2.setPointerCapture(e.pointerId); gradeDirty(); draw(); });
    cv2.addEventListener('pointermove', (e) => { if (drag < 0) return; const pts = CV()[chan], q = fromEv(e), lo = drag > 0 ? pts[drag - 1][0] + .01 : 0, hi = drag < pts.length - 1 ? pts[drag + 1][0] - .01 : 1;
      const out = pts.length > 2 && drag > 0 && drag < pts.length - 1 && (q[1] < -.12 || q[1] > 1.12);
      pts[drag] = out ? [Math.max(lo, Math.min(hi, q[0])), q[1] < 0 ? -1 : 2] : [Math.max(lo, Math.min(hi, q[0])), Math.max(0, Math.min(1, q[1]))];
      if (!out) { gradeDirty(); draw(); } else { const keep = CV()[chan]; CV()[chan] = keep.filter((_, j) => j !== drag); gradeDirty(); draw(); CV()[chan] = keep; } });
    cv2.addEventListener('pointerup', () => { if (drag < 0) return; const pts = CV()[chan]; if (pts[drag] && (pts[drag][1] < 0 || pts[drag][1] > 1)) pts.splice(drag, 1); drag = -1; gradeDirty(); draw(); step(); });
    cv2.addEventListener('dblclick', (e) => { const pts = CV()[chan], i = hit(fromEv(e)); if (i > 0 && i < pts.length - 1) { pts.splice(i, 1); gradeDirty(); draw(); step(); } });
    P.body.querySelectorAll('.tch button').forEach((b) => b.addEventListener('click', () => { chan = b.dataset.c; draw(); }));
    P.body.querySelector('.rc').addEventListener('click', () => { CV()[chan] = ID(); gradeDirty(); draw(); step(); });
    P.body.querySelector('.ra').addEventListener('click', () => { grade[which] = C0(); gradeDirty(); draw(); step(); });
    panelSync = draw; draw(); };
  const VS = [['amount', 'Amount', -100, 100, 'darker ← → lighter'], ['size', 'Size (midpoint)', 0, 100, ''], ['round', 'Roundness', 0, 100, 'frame ← → circle'], ['feather', 'Feather', 0, 100, '']];
  const openVig = (anchor) => { const P = mkPanel('Vignette · header smoke', anchor);
    P.body.innerHTML = VS.map(([k, n, a, b, h]) => `<label>${n} <b class="v-${k}"></b></label><input type="range" class="r-${k}" min="${a}" max="${b}" step="1">${h ? `<p class="thint">${h}</p>` : ''}`).join('') + `<div class="row2"><button class="rs">Reset</button><button class="cl">Close</button></div>`;
    const show = () => VS.forEach(([k]) => { P.body.querySelector('.r-' + k).value = grade.vig[k]; P.body.querySelector('.v-' + k).textContent = grade.vig[k]; });
    VS.forEach(([k]) => { const r = P.body.querySelector('.r-' + k); r.addEventListener('input', () => { grade.vig[k] = +r.value; P.body.querySelector('.v-' + k).textContent = r.value; }); r.addEventListener('change', step); });
    P.body.querySelector('.rs').addEventListener('click', () => { grade.vig = { ...GRADE0.vig }; show(); step(); });
    panelSync = show; show(); };
  // a menu shell like the colour menus (draggable by its title, remembered position)
  const mkPanel = (title, anchor) => { panel?.remove(); panel = document.createElement('div'); panel.className = 'tp tp-wide';
    panel.innerHTML = `<h4>${title}</h4><div class="tbody"></div>`; document.body.append(panel);
    const r = anchor.getBoundingClientRect(), keep = store.get('panel2');
    if (keep) [panel.style.left, panel.style.top] = keep; else { panel.style.left = `${Math.min(innerWidth - 300, Math.max(10, r.right + 12))}px`; panel.style.top = `${Math.min(innerHeight - 440, Math.max(60, r.top - 20))}px`; }
    draggable(panel, panel.querySelector('h4'), 'panel2'); panel.addEventListener('click', (e) => e.stopPropagation());
    const body = panel.querySelector('.tbody'); setTimeout(() => body.querySelector('.cl')?.addEventListener('click', () => { panel.remove(); panel = null; panelSync = null; }));
    return { body }; };
  const shape = (cls, title, onOpen, left, top, host = hb.parentElement) => { const b = document.createElement('button'); b.className = 'tsh ' + cls; b.title = title; Object.assign(b.style, { left, top });
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); onOpen(b); }); host.append(b); };
  if (hb && vid) { setupGrade(); shape('tsq', 'Curves (header smoke)', (b) => openCurves(b), '3%', '18%'); shape('tdia', 'Vignette (header smoke)', openVig, '3%', '26%');
    if (spk) shape('tsq tsp', 'Curves (header sparks)', (b) => openCurves(b, 'sparks', 'Curves · header sparks'), '3%', '34%'); }
  // the Buy part: a red square for the fire's curves, an orange one for its sparks'
  if (eb) { const end = eb.parentElement;
    if (eimg) shape('tsq', 'Curves (Buy fire)', (b) => openCurves(b, 'buyFire', 'Curves · Buy fire'), '3%', '30%', end);
    if (espk) shape('tsq tsp', 'Curves (Buy sparks)', (b) => openCurves(b, 'buySparks', 'Curves · Buy sparks'), '3%', '38%', end); }

  // ---- balls and the little menu
  const UI = document.createElement('style'); UI.textContent = `
  .synth .tw{position:relative;transform:rotateX(3deg);transform-origin:50% 50%;filter:drop-shadow(0 50px 60px rgba(0,0,0,.95)) drop-shadow(0 0 40px rgba(255,40,20,.18))}
  /* tuner on: the flat, recolourable picture with its balls; tuner off: the 3D synth */
  body:not(.tuner-off) .synth .synth3d{display:none!important} body.tuner-off .synth .tw{display:none}
  body.tuner-off .tb,body.tuner-off .tsh,body.tuner-off .tp,body.tuner-off .tbar,body.tuner-off .tmsg{display:none!important}
  .ttog{position:fixed;left:10px;top:50%;transform:translateY(-50%);z-index:120;width:30px;height:30px;border-radius:50%;border:1px solid #4a4542;background:#0d0b0a;color:#9b958f;font:600 13px Manrope,system-ui;cursor:pointer;opacity:.55;display:grid;place-items:center;padding:0}
  .ttog:hover{opacity:1;color:#ece8e4;border-color:#9b958f}
  .tp h4{cursor:grab}.tp h4:after{content:'⠿';margin-left:auto;color:#55504c;font-size:14px}`;
  UI.textContent += `
  .tb{position:absolute;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #000,0 2px 8px #000;cursor:pointer;z-index:60;padding:0}
  .tb:hover{transform:scale(1.25)}
  .tp{position:fixed;z-index:100;width:260px;padding:16px;background:#0d0b0a;border:1px solid #3a3330;box-shadow:0 12px 40px #000;font:500 12px Manrope,system-ui;color:#ece8e4;letter-spacing:.04em}
  .tp h4{font-weight:600;font-size:12px;letter-spacing:.18em;text-transform:uppercase;margin-bottom:12px;display:flex;align-items:center;gap:10px}.tp h4 i{width:22px;height:22px;display:inline-block;border:1px solid #fff3}
  .tp label{display:block;margin-top:12px;color:#9b958f;font-size:10px;letter-spacing:.2em;text-transform:uppercase}.tp label b{float:right;color:#ece8e4;font-weight:500}
  .tp input[type=range]{width:100%;margin-top:8px;accent-color:#f23005}.tp input[type=text]{width:100%;margin-top:8px;height:34px;padding:0 10px;background:#000;border:1px solid #4a4542;color:#ece8e4;font:500 14px ui-monospace,monospace;letter-spacing:.06em}
  .tp .row2{display:flex;justify-content:space-between;margin-top:14px}.tp button{height:28px;padding:0 12px;background:none;border:1px solid #4a4542;color:#ece8e4;font:600 10px Manrope;letter-spacing:.18em;text-transform:uppercase;cursor:pointer}
  .tbar{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:110;display:flex;gap:6px}
  .tarr{width:40px;height:40px;background:#ece8e4;color:#000;border:0;font:600 16px system-ui;cursor:pointer;padding:0;box-shadow:0 4px 20px #000}.tarr:disabled{opacity:.3;cursor:default}
  .tsave{position:relative;height:40px;padding:0 22px;background:#ece8e4;color:#000;border:0;font:600 12px Manrope,system-ui;letter-spacing:.22em;text-transform:uppercase;cursor:pointer;box-shadow:0 4px 20px #000}
  .tsave.ok{background:#05a688;color:#000}
  canvas.tgrade{position:absolute;inset:0;width:100%;height:100%;display:none}
  .tsh{position:absolute;width:18px;height:18px;margin:-9px 0 0 -9px;border:2px solid #fff;box-shadow:0 0 0 1px #000,0 2px 8px #000;cursor:pointer;z-index:60;padding:0}
  .tsh.tsq{background:linear-gradient(135deg,#000 0%,#000 30%,#ece8e4 100%)}.tsh.tsq.tsp{background:linear-gradient(135deg,#000 0%,#000 30%,#f25d07 100%);border-color:#f25d07}
  canvas.tgrade-sp{z-index:1;pointer-events:none}
  .end > canvas.tgrade{position:absolute!important;z-index:0!important}
  /* the site makes every child of a part full width (.end > * { width: 100% }): the tuner's shapes keep their own size wherever the cascade puts them */
  .tsh.tsh{position:absolute!important;width:18px!important;height:18px!important;min-width:0!important;max-width:none!important;padding:0!important;margin:-9px 0 0 -9px!important;z-index:60!important;box-sizing:border-box}
  .tsh.tsq.tfire{background:linear-gradient(135deg,#000 0%,#000 30%,#f20000 100%);border-color:#f20000}
  .tbar:not(:hover) .tsaves,.tbar.naming .tsaves{display:none}
  .tname{flex-basis:100%;display:flex;gap:6px;padding:8px;background:#0d0b0a;border:1px solid #3a3330;box-shadow:0 8px 30px #000}.tname[hidden]{display:none}
  .tname input{flex:1;min-width:0;height:34px;padding:0 10px;background:#000;border:1px solid #4a4542;color:#ece8e4;font:500 13px Manrope,system-ui}
  .tname button{height:34px;padding:0 12px;background:#ece8e4;color:#000;border:0;font:600 10px Manrope;letter-spacing:.18em;text-transform:uppercase;cursor:pointer}.tname button:disabled{opacity:.35;cursor:default}.tname .nc{background:none;color:#9b958f;border:1px solid #4a4542}
  .tsh.tdia{transform:rotate(45deg);background:radial-gradient(circle,#ece8e4 0 25%,#000 75%)}
  .tsh.tsq:hover{transform:scale(1.25)}.tsh.tdia:hover{transform:rotate(45deg) scale(1.25)}
  .tp.tp-wide{width:290px}.tp .tcv{width:248px;height:248px;display:block;margin-top:10px;border:1px solid #3a3330;cursor:crosshair;touch-action:none}
  .tp .tch{display:flex;gap:4px;flex-wrap:wrap}.tp .tch button{height:24px;padding:0 7px;font-size:9px;letter-spacing:.12em;border-color:#3a3330;color:#9b958f}.tp .tch button.on{border-color:#ece8e4;color:#ece8e4}
  .tp .thint{margin-top:6px;color:#6f6964;font-size:10px;letter-spacing:.02em}.tp .row2{gap:6px}
  .tbar{flex-wrap:wrap;width:min(420px,92vw);justify-content:center}
  .tsaves{flex-basis:100%;max-height:min(420px,70vh);overflow:auto;background:#0d0b0a;border:1px solid #3a3330;box-shadow:0 8px 30px #000;font:500 12px Manrope,system-ui;color:#ece8e4}
  .tsaves:empty{display:none}.tsaves h5{font:600 10px Manrope;letter-spacing:.2em;text-transform:uppercase;color:#9b958f;padding:8px 10px 4px}
  .tsv{display:flex;align-items:center;border-top:1px solid #1d1a18}.tsv .ld{flex:1;display:flex;justify-content:space-between;gap:12px;text-align:left;background:none;border:0;color:#ece8e4;font:500 12px Manrope,system-ui;padding:9px 10px;cursor:pointer}.tsv .ld b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tsv .ld span{color:#6f6964;font:500 11px ui-monospace,monospace;white-space:nowrap}
  .tsv .ld:hover{background:#1a1614}.tsv.on .ld b{color:#f25d07}.tsv.on .ld b::before{content:'● ';font-size:9px;vertical-align:1px}.tsv .x{width:34px;height:32px;background:none;border:0;color:#6f6964;font:600 14px system-ui;cursor:pointer}.tsv .x:hover{color:#f20000}.tmsg{position:fixed;top:58px;left:50%;transform:translateX(-50%);z-index:110;max-width:560px;padding:10px 14px;background:#0d0b0a;border:1px solid #3a3330;font:400 12px Manrope;color:#ece8e4;display:none;white-space:pre-wrap}`;
  document.head.append(UI);
  const balls = [];
  const ball = (k, parent, left, top) => { const b = document.createElement('button'); b.className = 'tb'; b.title = NAME[k]; b.dataset.k = k;
    Object.assign(b.style, { left, top, background: col[k] }); if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); open(k, b); }); parent.append(b); balls.push(b); };
  const refresh = () => { balls.forEach((b) => (b.style.background = col[b.dataset.k])); applySite(); drawPicture(); gradeDirty(); };
  // undo / redo: every finished change is a step
  const snap = () => JSON.parse(JSON.stringify({ c: col, g: grade }));
  const hist = [snap()]; let at = 0, panelSync = null;
  const step = () => { if (JSON.stringify(snap()) === JSON.stringify(hist[at])) return; hist.splice(at + 1); hist.push(snap()); at = hist.length - 1; arrows(); };
  const setState = (st) => { Object.assign(col, st.c); setGrade(st.g); refresh(); panelSync?.(); };
  const go = (d) => { const n = at + d; if (n < 0 || n >= hist.length) return; at = n; setState(hist[at]); arrows(); };
  let panel = null;
  const open = (k, anchor) => { panel?.remove(); const [, s, l] = hsl(col[k]);
    panel = document.createElement('div'); panel.className = 'tp';
    panel.innerHTML = `<h4><i></i>${NAME[k]}</h4><label>Saturation <b class="sv"></b></label><input type="range" class="s" min="0" max="100" step="1"><label>Brightness <b class="lv"></b></label><input type="range" class="l" min="0" max="100" step="1"><label>Hex</label><input type="text" class="hx" maxlength="7" spellcheck="false"><div class="row2"><button class="rs">Reset</button><button class="cl">Close</button></div>`;
    document.body.append(panel);
    const r = anchor.getBoundingClientRect(), keep = store.get('panel');
    if (keep) [panel.style.left, panel.style.top] = keep; // where you last dragged a menu to
    else { panel.style.left = `${Math.min(innerWidth - 280, Math.max(10, r.right + 12))}px`; panel.style.top = `${Math.min(innerHeight - 300, Math.max(60, r.top - 20))}px`; }
    const $ = (q) => panel.querySelector(q), sw = $('h4 i');
    draggable(panel, $('h4'), 'panel');
    const show = () => { const [, s2, l2] = hsl(col[k]); $('.s').value = Math.round(s2 * 100); $('.l').value = Math.round(l2 * 100); $('.sv').textContent = Math.round(s2 * 100); $('.lv').textContent = Math.round(l2 * 100); $('.hx').value = col[k]; sw.style.background = col[k]; };
    const fromSliders = () => { const [h] = hsl(col[k]); col[k] = rgb2hex(...hsl2rgb(h, $('.s').value / 100, $('.l').value / 100)); $('.sv').textContent = $('.s').value; $('.lv').textContent = $('.l').value; $('.hx').value = col[k]; sw.style.background = col[k]; refresh(); };
    // keep the hue exact while sliding: remember it from the colour as it was when the menu opened or the hex was typed
    let hue = hsl(col[k])[0]; const slide = () => { col[k] = rgb2hex(...hsl2rgb(hue, $('.s').value / 100, $('.l').value / 100)); $('.sv').textContent = $('.s').value; $('.lv').textContent = $('.l').value; $('.hx').value = col[k]; sw.style.background = col[k]; refresh(); };
    $('.s').addEventListener('input', slide); $('.l').addEventListener('input', slide); $('.s').addEventListener('change', step); $('.l').addEventListener('change', step);
    panelSync = () => { if (panel) { hue = hsl(col[k])[0]; show(); } };
    $('.hx').addEventListener('input', () => { const v = $('.hx').value.trim(); const m = /^#?([0-9a-f]{6})$/i.exec(v); if (!m) return; col[k] = '#' + m[1].toLowerCase(); hue = hsl(col[k])[0]; const [, s2, l2] = hsl(col[k]); $('.s').value = Math.round(s2 * 100); $('.l').value = Math.round(l2 * 100); $('.sv').textContent = $('.s').value; $('.lv').textContent = $('.l').value; sw.style.background = col[k]; refresh(); step(); });
    $('.rs').addEventListener('click', () => { col[k] = START[k]; hue = hsl(col[k])[0]; show(); refresh(); step(); });
    $('.cl').addEventListener('click', () => { panel.remove(); panel = null; });
    panel.addEventListener('click', (e) => e.stopPropagation()); show(); void fromSliders; void s; void l; };
  document.addEventListener('click', (e) => { if (e.target.closest('.tbar,.ttog')) return; panel?.remove(); panel = null; panelSync = null; });

  // balls on the website's own colours
  const near = (sel, k, dx = '100%', dy = '0%') => { const e = document.querySelector(sel); if (!e) return; const host = e.parentElement;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    const er = e.getBoundingClientRect(), hr = host.getBoundingClientRect();
    ball(k, host, `${er.left - hr.left + er.width * parseFloat(dx) / 100}px`, `${er.top - hr.top + er.height * parseFloat(dy) / 100}px`); };
  near('.hero .lockup .mark', 'logo'); near('.nav .nav-logo img', 'logo'); near('.hero .b1', 'buy'); near('.nav .b1', 'buy', '0%', '0%');

  // ---- Save, at the top of the screen
  const bar = document.createElement('div'); bar.className = 'tbar';
  const save = document.createElement('button'); save.className = 'tsave'; save.textContent = 'Save';
  const back = document.createElement('button'); back.className = 'tarr'; back.textContent = '↶'; back.title = 'Undo';
  const fwd = document.createElement('button'); fwd.className = 'tarr'; fwd.textContent = '↷'; fwd.title = 'Redo';
  bar.append(save, back, fwd); document.body.append(bar);
  const arrows = () => { back.disabled = at <= 0; fwd.disabled = at >= hist.length - 1; };
  back.addEventListener('click', (e) => { e.stopPropagation(); go(-1); }); fwd.addEventListener('click', (e) => { e.stopPropagation(); go(1); }); arrows();
  const msg = document.createElement('div'); msg.className = 'tmsg'; document.body.append(msg);
  let db = null;
  const keepSave = store.get('save'); if (keepSave) Object.assign(bar.style, { left: keepSave[0], top: keepSave[1], transform: 'none' });
  // the toggle on the far left: shows and hides the balls, the menu and Save
  const tog = document.createElement('button'); tog.className = 'ttog'; tog.title = 'Colour tuner on / off (on shows the flat picture to recolour)'; tog.textContent = '◐'; document.body.append(tog);
  // off by default: the page shows the 3D synth; the left button switches the tuner (and its flat picture) on
  const setOff = (off) => { document.body.classList.toggle('tuner-off', off); store.set('tunerOff', off); };
  setOff(store.get('tunerOff') ?? true);
  tog.addEventListener('click', (e) => { e.stopPropagation(); setOff(!document.body.classList.contains('tuner-off')); });
  draggable(bar, save, 'save', () => askName());
  save.addEventListener('click', (e) => e.stopPropagation()); // moving or pressing Save keeps the open menu open
  // Save asks for a name first (owner's call: easier to find again); Enter or the button saves, Escape cancels
  const namer = document.createElement('form'); namer.className = 'tname'; namer.hidden = true;
  namer.innerHTML = '<input type="text" maxlength="60" placeholder="Name this save" spellcheck="false" required><button type="submit">Save</button><button type="button" class="nc">Cancel</button>';
  const nIn = namer.querySelector('input'), nOk = namer.querySelector('button[type=submit]');
  ['click', 'pointerdown'].forEach((ev) => namer.addEventListener(ev, (e) => e.stopPropagation()));
  const askName = () => { namer.hidden = false; nIn.value = ''; nOk.disabled = true; bar.classList.add('naming'); setTimeout(() => nIn.focus()); };
  const closeName = () => { namer.hidden = true; bar.classList.remove('naming'); };
  nIn.addEventListener('input', () => { nOk.disabled = !nIn.value.trim(); });
  nIn.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeName(); });
  namer.querySelector('.nc').addEventListener('click', closeName);
  namer.addEventListener('submit', (e) => { e.preventDefault(); const n = nIn.value.trim(); if (!n) return; closeName(); doSave(n); });
  const KEEP = 10; let curId = null;   // the active save: the one the site shows and Claude applies (owner's call)   // the latest 10 saves are always kept; older ones are deleted on each save
  const doSave = async (name) => {
    const data = { name, colors: { ...col }, grade: JSON.parse(JSON.stringify(grade)), savedAt: new Date().toISOString() };
    try { if (!db) throw new Error('no store'); const ref = await savesCol().add(data); curId = ref.id; await db.doc('tuning/current').set({ ...data, saveId: ref.id });
      try { const all = await savesCol().orderBy('savedAt', 'desc').limit(200).get(); for (const d of all.docs.slice(KEEP)) await savesCol().doc(d.id).delete(); } catch {}
      listSaves(); save.textContent = 'Saved ✓'; save.classList.add('ok'); msg.style.display = 'none'; setTimeout(() => { save.textContent = 'Save'; save.classList.remove('ok'); }, 2200); }
    catch { const txt = Object.entries(col).map(([k, v]) => `${NAME[k]}: ${v}`).join('\n') + (isId() ? '' : `\nHeader grade: ${JSON.stringify(grade)}`); try { await navigator.clipboard.writeText(txt); } catch {}
      msg.textContent = `Couldn't save here. Your colours (also copied, paste them to Claude):\n${txt}`; msg.style.display = 'block'; }
  };
  (async () => { try { db = await window.claude?.use?.('db'); } catch { db = null; }
    if (!db) return; try { const s = await db.doc('tuning/current').get(); const v = s.exists ? s.data() : null; if (v?.colors) { curId = v.saveId || null; Object.assign(col, v.colors, { buy: START.buy }); setGrade(v.grade); hist[0] = snap(); refresh(); }   /* Buy is OSC B, fixed (owner's call): an older save never overrides it */ } catch {} listSaves(); })();
  // the latest 10 saves, shown while the pointer is over Save: each by its name and time; click one to go back to it
  const savesCol = () => db.doc('tuning/history').collection('saves');
  const list = document.createElement('div'); list.className = 'tsaves'; bar.append(namer, list);
  list.addEventListener('click', (e) => e.stopPropagation()); list.addEventListener('pointerdown', (e) => e.stopPropagation());
  const when = (iso) => { const d = new Date(iso); return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + '  ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }); };
  const listSaves = async () => { if (!db) return; let snapQ; try { snapQ = await savesCol().orderBy('savedAt', 'desc').limit(KEEP).get(); } catch { return; }
    list.innerHTML = snapQ.docs.length ? '<h5>Last 10 saves · ● active (click one to make it active)</h5>' : '';
    for (const d of snapQ.docs) { const v = d.data(), row = document.createElement('div'); row.className = 'tsv';
      row.innerHTML = `<button class="ld" title="Go back to this save"><b></b><span></span></button>`;
      row.querySelector('.ld b').textContent = v.name || 'Unnamed'; row.querySelector('.ld span').textContent = when(v.savedAt);
      row.classList.toggle('on', d.id === curId); row.title = d.id === curId ? 'The active save: the site shows this one' : 'Make this the active save';
      row.querySelector('.ld').addEventListener('click', async () => { setState({ c: { ...col, ...v.colors, buy: START.buy }, g: v.grade }); step();
        try { await db.doc('tuning/current').set({ ...v, saveId: d.id }); curId = d.id; list.querySelectorAll('.tsv').forEach((r) => r.classList.toggle('on', r === row)); } catch {} });
      list.append(row); } };

  applySite();
  if (img) { if (img.complete && img.naturalWidth) setupPicture(); else img.addEventListener('load', setupPicture, { once: true }); }
})();

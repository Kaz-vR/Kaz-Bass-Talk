// RUIN-1 website: the menu, the trailer and the sounds.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];

// The menu: a dark bar once the page scrolls; the link of the part you are in lights up.
{
  const nav = $('.nav'), links = $$('.links a');
  const onScroll = () => {
    nav.classList.toggle('small', scrollY > 40);
    let cur = '';
    for (const a of links) if ($(a.hash).getBoundingClientRect().top < innerHeight * 0.4) cur = a.hash;
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = '#buy';
    links.forEach((a) => a.classList.toggle('on', a.hash === cur));
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

// The sounds: one plays at a time and stops at its end. The sound itself is a plain <audio>; its figure is drawn from the
// same file, decoded, at the moment being heard (if it can't be decoded, the still figure stays).
const audio = new Audio(); audio.preload = 'none';
const waves = new Map();
let now = null, ctx = null;
const rows = $$('.snd');
const btn = (row) => $('button', row);
const decode = async (src) => {
  if (waves.has(src)) return;
  waves.set(src, null);
  try { ctx ??= new OfflineAudioContext(1, 1, 24000); waves.set(src, await ctx.decodeAudioData(await (await fetch(src)).arrayBuffer())); } catch { /* the still waveform stays */ }
};
const label = (row, on) => { row.classList.toggle('on', on); if (!on) row.classList.remove('live'); btn(row).setAttribute('aria-pressed', on); btn(row).setAttribute('aria-label', `${on ? 'Pause' : 'Play'} ${$('.snd-n', row).textContent}`); };
const draw = () => {
  if (!now || audio.paused) return;
  const buf = waves.get(btn(now).dataset.src);
  if (buf && !still) {
    const cv = $('canvas', now), d = Math.min(devicePixelRatio || 1, 2), W = Math.round(cv.clientWidth * d);
    if (cv.width !== W) cv.width = cv.height = W;
    const g = cv.getContext('2d'), a = buf.getChannelData(0), n = 2600, late = +btn(now).dataset.delay, c = W / 2;
    const at = Math.max(0, Math.min(a.length - n - late - 1, Math.round(audio.currentTime * buf.sampleRate)));
    let top = 0.02; for (let k = 0; k < n + late; k++) top = Math.max(top, Math.abs(a[at + k]));
    g.fillStyle = '#010505'; g.fillRect(0, 0, W, W);
    g.strokeStyle = 'rgba(18,155,130,.11)'; g.lineWidth = d; g.beginPath();
    for (let k = -3; k <= 3; k++) { const p = c + k * W / 6; g.moveTo(p, 0); g.lineTo(p, W); g.moveTo(0, p); g.lineTo(W, p); }
    g.stroke();
    // the sound against itself a moment later: left to right now, bottom to top then
    // drawn as a beam draws it: the faster it moves, the fainter the line; a wide teal glow under a thin bright core
    const s = W * 0.383 / top, X = (k) => c + a[at + k] * s, Y = (k) => c - a[at + k + late] * s, L = 6, beam = Array.from({ length: L }, () => new Path2D());
    for (let k = 1; k < n; k++) {
      const x = X(k - 1), y = Y(k - 1), x2 = X(k), y2 = Y(k), light = Math.min(1, Math.max(0.15, 1.3 / (1 + Math.hypot(x2 - x, y2 - y) * 600 / W / 7)));
      const p = beam[Math.round(light * (L - 1))]; p.moveTo(x, y); p.lineTo(x2, y2);
    }
    g.lineCap = 'round'; g.globalCompositeOperation = 'lighter';
    for (const [w, col, al] of [[15, '#129b82', 0.07], [7, '#129b82', 0.25], [2.6, '#cfeee7', 1]]) {
      g.strokeStyle = col; g.lineWidth = Math.max(w * W / 600, d);
      beam.forEach((p, k) => { g.globalAlpha = al * Math.max(k, 0.7) / (L - 1); g.stroke(p); });
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; now.classList.add('live');
  }
  requestAnimationFrame(draw);
};
const stop = () => { audio.pause(); if (now) label(now, false); };
rows.forEach((row) => btn(row).addEventListener('click', () => {
  if (now === row && !audio.paused) return stop();
  const src = btn(row).dataset.src;
  if (now !== row) { stop(); now = row; audio.src = src; }
  $('.trailer video').pause();
  label(row, true); decode(src);
  audio.play().then(() => requestAnimationFrame(draw)).catch((e) => { if (e.name !== 'AbortError') label(row, false); });
}));
audio.addEventListener('ended', () => now && label(now, false));

// The trailer: the still until it is pressed, then the video with its own controls; back to the still at the end.
{
  const box = $('.trailer'), v = $('video', box);
  $('.trailer-b', box).addEventListener('click', () => {
    stop(); box.classList.add('playing'); v.controls = true;
    v.play().then(() => v.focus()).catch(() => { box.classList.remove('playing'); v.controls = false; });
  });
  v.addEventListener('ended', () => { box.classList.remove('playing'); v.controls = false; v.load(); });
}

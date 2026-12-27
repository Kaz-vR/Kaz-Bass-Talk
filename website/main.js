// RUIN-1 website: the menu, the trailer and the presets.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];

// The menu: a dark bar once the page scrolls; the link of the part you are in lights up.
{
  const nav = $('.nav'), links = $$('.links a');
  const onScroll = () => {
    nav.classList.toggle('small', scrollY > 40);
    let cur = '';
    for (const a of links) if ($(a.hash).getBoundingClientRect().top < innerHeight * 0.2) cur = a.hash;
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = '';
    links.forEach((a) => a.classList.toggle('on', a.hash === cur));
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

// The presets: one plays at a time and stops at its end. The sound itself is a plain <audio>; the oscilloscope is drawn from
// the same file, decoded, at the moment being heard (at rest, or if it can't be decoded: the still in stills.json).
const audio = new Audio(); audio.preload = 'none';
const rows = $$('.snd'), btn = (row) => $('button', row), scope = $('.scope'), waves = new Map();
const STILL = 2720, GHOSTS = 8; // samples kept for each still; the older lines that stay on the glass
let now = $('.snd.pick'), playing = false, ctx = null, stills = null, last = null, old = [];
const RED = getComputedStyle(document.documentElement).getPropertyValue('--red').trim();
// where the line starts: the sound (smoothed) crossing zero upwards, so it stands still on the screen
const trigger = (a, at, reach) => {
  const L = 48; let s = 0, was = 0; for (let k = 0; k < L; k++) s += a[at + k] || 0;
  for (let k = 0; k < reach; k++) { if (k && was < 0 && s >= 0) return at + k; was = s; s += (a[at + k + L] || 0) - (a[at + k] || 0); }
  return at;
};
const line = (a, from, span, W, H, top) => {
  const p = new Path2D(), n = Math.min(span, Math.round(W)), s = H * 0.31 / top;
  for (let k = 0; k <= n; k++) p.lineTo(k / n * W, H / 2 - (a[from + Math.round(k / n * span)] || 0) * s);
  return p;
};
const figure = (a, at, live) => {
  last = [a, at, live];
  const d = Math.min(devicePixelRatio || 1, 2), W = scope.clientWidth, H = scope.clientHeight, g = scope.getContext('2d');
  if (!W) return; // not on screen
  if (scope.width !== Math.round(W * d) || scope.height !== Math.round(H * d)) { scope.width = Math.round(W * d); scope.height = Math.round(H * d); old = []; }
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
  // the grid: ten by eight fields inside the screen
  const x0 = 8, w = W - 16, h = Math.round(H * 0.82), y0 = (H - h) / 2;
  g.save(); g.translate(x0, y0); g.lineWidth = 1;
  for (let k = 0; k <= 10; k++) { g.strokeStyle = `rgba(255,255,255,${k === 5 ? 0.16 : 0.06})`; g.beginPath(); g.moveTo(k * w / 10, 0); g.lineTo(k * w / 10, h); g.stroke(); }
  for (let k = 0; k <= 8; k++) { g.strokeStyle = `rgba(255,255,255,${k === 4 ? 0.16 : 0.06})`; g.beginPath(); g.moveTo(0, k * h / 8); g.lineTo(w, k * h / 8); g.stroke(); }
  const span = +btn(now).dataset.span, from = trigger(a, at, 1000);
  let top = 0.02; for (let k = 0; k < span; k++) top = Math.max(top, Math.abs(a[from + k] || 0));
  const p = line(a, from, span, w, h, top);
  if (!live) old = Array.from({ length: GHOSTS }, (_, k) => line(a, Math.max(0, from - (GHOSTS - k) * Math.round(span / 160)), span, w, h, top));
  g.lineJoin = 'round'; g.strokeStyle = RED; g.lineWidth = 2.4;
  old.forEach((o, k) => { g.globalAlpha = 0.04 + 0.26 * k / GHOSTS; g.stroke(o); });
  // the glow: only the shadow of the line, the line itself is drawn off the screen
  for (const [lw, al, blur] of [[12, 0.4, 22], [6, 0.85, 7]]) { g.globalAlpha = al; g.lineWidth = lw; g.shadowColor = RED; g.shadowBlur = blur * d; g.shadowOffsetX = 4000 * d; g.save(); g.translate(-4000, 0); g.stroke(p); g.restore(); }
  g.shadowColor = 'transparent'; g.globalAlpha = 1; g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(p); g.restore();
  if (live) { old.push(p); if (old.length > GHOSTS) old.shift(); }
};
const rest = () => stills && figure(stills.subarray(rows.indexOf(now) * STILL, (rows.indexOf(now) + 1) * STILL), 0, false);
fetch('assets/scope/stills.json').then((r) => r.json()).then((b) => { stills = Float32Array.from(b, (v) => v / 10000); if (!last) rest(); }).catch(() => { /* no still, the figure comes with the sound */ });
addEventListener('resize', () => last && figure(...last));
const decode = async (src) => {
  if (waves.has(src)) return;
  waves.set(src, null);
  try { ctx ??= new OfflineAudioContext(1, 1, 24000); waves.set(src, await ctx.decodeAudioData(await (await fetch(src)).arrayBuffer())); } catch { /* the still stays */ }
};
const label = (row, on) => { row.classList.toggle('on', on); btn(row).setAttribute('aria-pressed', on); btn(row).setAttribute('aria-label', `${on ? 'Pause' : 'Play'} ${$('.snd-n', row).textContent}`); };
const draw = () => {
  playing = !audio.paused; if (!playing) return;
  const buf = waves.get(btn(now).dataset.src);
  if (buf && !still) {
    const a = buf.getChannelData(0);
    figure(a, Math.max(0, Math.min(a.length - 4000, Math.round(audio.currentTime * buf.sampleRate))), true);
  }
  requestAnimationFrame(draw);
};
const stop = () => { audio.pause(); label(now, false); };
rows.forEach((row) => btn(row).addEventListener('click', () => {
  if (now === row && !audio.paused) return stop();
  const src = btn(row).dataset.src;
  if (now !== row) { stop(); rows.forEach((r) => r.classList.toggle('pick', r === row)); now = row; rest(); }
  if (!audio.src.endsWith(src)) audio.src = src;
  $('.trailer video').pause();
  label(row, true); decode(src);
  audio.play().then(() => { if (!playing) draw(); }).catch((e) => { if (e.name !== 'AbortError') label(row, false); });
}));
audio.addEventListener('ended', () => { label(now, false); rest(); });

// The trailer: the still until it is pressed, then the video with its own controls; back to the still at the end.
{
  const box = $('.trailer'), v = $('video', box);
  $('.trailer-b', box).addEventListener('click', () => {
    stop(); box.classList.add('playing'); v.controls = true;
    v.play().then(() => v.focus()).catch(() => { box.classList.remove('playing'); v.controls = false; });
  });
  v.addEventListener('ended', () => { box.classList.remove('playing'); v.controls = false; v.load(); });
}

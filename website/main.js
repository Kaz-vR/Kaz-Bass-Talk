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
const STILL = 2720, POINTS = 420; // samples kept for each still; points in the line
let now = $('.snd.pick'), playing = false, ctx = null, stills = null; const screen = longExposure(scope), tops = new WeakMap();
// One screen of the sound from `at`: it may start wherever the sound (smoothed) crosses zero upwards, and takes the start that looks
// most like the line before it, so it stands still. Quiet moments stay small.
const figure = (a, at, live) => {
  const span = +btn(now).dataset.span, L = 48, was = live && screen.last(); let s = 0, before = 0, best = null;
  if (!tops.has(a)) { let m = 0.02; for (const v of a) m = Math.max(m, Math.abs(v)); tops.set(a, m); }
  const take = (from) => {
    const w = new Float32Array(POINTS + 1); let top = tops.get(a) * 0.4, off = 0;
    for (let k = 0; k < span; k += 2) top = Math.max(top, Math.abs(a[from + k] || 0));
    for (let k = 0; k <= POINTS; k++) { const x = from + k / POINTS * span, i = Math.floor(x), v = a[i] || 0; w[k] = (v + ((a[i + 1] || 0) - v) * (x - i)) / top; if (was) off += Math.abs(w[k] - was[k]); }
    if (!best || off < best.off) best = { w, off };
  };
  for (let k = 0; k < L; k++) s += a[at + k] || 0;
  for (let k = 0; k < 1000; k++) { if (k && before < 0 && s >= 0) { take(at + k); if (!was) break; } before = s; s += (a[at + k + L] || 0) - (a[at + k] || 0); }
  if (!best) take(at);
  const t = performance.now(); if (!live) screen.clear();
  if (was) { const f = Math.exp((seen - t) / 38); best.w.forEach((v, k) => { best.w[k] = v + (was[k] - v) * f; }); }
  seen = t; screen.add(best.w, t);
};
let seen = 0, shown = false;
const rest = () => stills && (shown = true) && figure(stills.subarray(rows.indexOf(now) * STILL, (rows.indexOf(now) + 1) * STILL), 0, false);
fetch('assets/scope/stills.json').then((r) => r.json()).then((b) => { stills = Float32Array.from(b, (v) => v / 10000); if (!shown && !playing) rest(); }).catch(() => { /* no still, the figure comes with the sound */ });
addEventListener('resize', screen.paint);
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
    figure(a, Math.max(0, Math.min(a.length - 3000, Math.round(audio.currentTime * buf.sampleRate))), true);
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

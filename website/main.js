// RUIN-1 website: the menu, the trailer and the sounds.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];

// The menu: a dark bar once the page scrolls; the link of the part you are in lights up.
{
  const nav = $('.nav'), links = $$('.links a');
  const onScroll = () => {
    nav.classList.toggle('small', scrollY > 40);
    let cur = '';
    for (const a of links) if ($(a.hash).getBoundingClientRect().top < innerHeight * 0.2) cur = a.hash;
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = '#buy';
    links.forEach((a) => a.classList.toggle('on', a.hash === cur));
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

// The sounds: one plays at a time and stops at its end. The sound itself is a plain <audio>; its figure is drawn from the
// same file, decoded, at the moment being heard (at rest, or if it can't be decoded: the still in stills.json).
const audio = new Audio(); audio.preload = 'none';
const rows = $$('.snd'), btn = (row) => $('button', row), scope = $('.scope'), waves = new Map();
const N = 2600, STILL = 2720; // samples in one figure; samples kept for each still
let now = $('.snd.pick'), playing = false, ctx = null, stills = null, last = null;
const figure = (a, at, late) => {
  last = [a, at, late];
  const d = Math.min(devicePixelRatio || 1, 2), W = Math.round(scope.clientWidth * d), g = scope.getContext('2d'), col = getComputedStyle(now).getPropertyValue('--own');
  if (!W) return; // not on screen
  if (scope.width !== W) scope.width = scope.height = W;
  g.clearRect(0, 0, W, W);
  let top = 0.02; for (let k = 0; k < N + late; k++) top = Math.max(top, Math.abs(a[at + k]));
  // the sound against itself a moment later: left to right now, bottom to top then; drawn as a beam draws it, the faster it
  // moves the fainter the line. Only the sound's own colour, never added up, so it stays exact.
  const c = W / 2, s = W * 0.4 / top, L = 6, beam = Array.from({ length: L }, () => new Path2D());
  for (let k = 1; k < N; k++) {
    const x = c + a[at + k - 1] * s, y = c - a[at + k - 1 + late] * s, x2 = c + a[at + k] * s, y2 = c - a[at + k + late] * s;
    const p = beam[Math.round(Math.min(1, Math.max(0.15, 1.3 / (1 + Math.hypot(x2 - x, y2 - y) * 600 / W / 7))) * (L - 1))];
    p.moveTo(x, y); p.lineTo(x2, y2);
  }
  g.lineCap = 'round'; g.strokeStyle = col;
  for (const [w, al] of [[19, 0.07], [9, 0.25], [3, 1]]) {
    g.lineWidth = Math.max(w * W / 575, d);
    beam.forEach((p, k) => { g.globalAlpha = al * Math.max(k, 0.7) / (L - 1); g.stroke(p); });
  }
  g.globalAlpha = 1;
};
const rest = () => stills && figure(stills.subarray(rows.indexOf(now) * STILL, (rows.indexOf(now) + 1) * STILL), 0, +btn(now).dataset.delay);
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
    const a = buf.getChannelData(0), late = +btn(now).dataset.delay;
    figure(a, Math.max(0, Math.min(a.length - N - late - 1, Math.round(audio.currentTime * buf.sampleRate))), late);
  }
  requestAnimationFrame(draw);
};
const stop = () => { audio.pause(); label(now, false); };
rows.forEach((row) => btn(row).addEventListener('click', () => {
  if (now === row && !audio.paused) return stop();
  const src = btn(row).dataset.src;
  if (now !== row) { stop(); rows.forEach((r) => r.classList.toggle('pick', r === row)); now = row; $('.sounds').style.setProperty('--c', getComputedStyle(row).getPropertyValue('--own')); rest(); }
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

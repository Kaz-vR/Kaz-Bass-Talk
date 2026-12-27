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

// The sounds: one plays at a time and stops at its end. The sound itself is a plain <audio>; its line is drawn from the
// same file, decoded, at the moment being heard (if it can't be decoded, the still waveform stays).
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
    const cv = $('canvas', now), d = Math.min(devicePixelRatio || 1, 2), W = Math.round(cv.clientWidth * d), H = Math.round(cv.clientHeight * d);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext('2d'), a = buf.getChannelData(0), n = Math.round(buf.sampleRate * 0.09);
    // start on a rising zero crossing, so the line stands still enough to read, as a scope does
    let at = Math.max(1, Math.min(a.length - n * 2, Math.round(audio.currentTime * buf.sampleRate)));
    for (let k = 0; k < n; k++) if (a[at + k - 1] < 0 && a[at + k] >= 0) { at += k; break; }
    g.clearRect(0, 0, W, H); g.strokeStyle = getComputedStyle(cv).color; g.lineWidth = 2.5 * d; g.lineJoin = 'round';
    g.beginPath();
    for (let x = 0; x <= W; x += d) g.lineTo(x, H / 2 - Math.max(-1, Math.min(1, a[at + Math.floor(x / W * (n - 1))] * 1.6)) * H * 0.46);
    g.stroke(); now.classList.add('live');
  }
  requestAnimationFrame(draw);
};
const stop = () => { audio.pause(); if (now) label(now, false); };
rows.forEach((row) => btn(row).addEventListener('click', () => {
  if (now === row && !audio.paused) return stop();
  const src = btn(row).dataset.src;
  if (now !== row) { stop(); rows.forEach((r) => r.classList.toggle('open', r === row)); now = row; audio.src = src; }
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

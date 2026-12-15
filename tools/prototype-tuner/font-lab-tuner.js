// DEV ONLY (tools/ is never shipped): the font lab, live on the prototype. One card per text style of the unit-grid boxes;
// a change re-places the text of ALL 8 boxes (src/ui/osc-grid.ts listens to the 'ruin:osc-text' event).
// Save stores the values (db tuning/fontlab) so Claude can bake them into OSC_TEXT; Copy puts them on the clipboard.
(() => {
  const FAMS = [["'LT Inter', Inter, sans-serif", 'Inter'], ["'LT Space', sans-serif", 'Space Grotesk']];
  const G = [
    ['title', 'Box titles', 'OSC A, OSC B, AMP, FILTER, SUB, NOISE, FILTER ENV'],
    ['sel', 'Dropdowns', 'SAW, LOW-PASS 24, WHITE NOISE …'],
    ['cl', 'Small labels (OCT / SEM / FIN)', 'the headers above the pitch numbers'],
    ['cv', 'Pitch numbers', 'the numbers under OCT / SEM / FIN'],
    ['kl', 'Knob labels', 'DETUNE, SPREAD … (dim colour = knob off)'],
    ['uni', 'Number blocks', 'UNI and the ENV number'],
  ];
  const store = { get: (k) => { try { return JSON.parse(localStorage.getItem('fltuner:' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('fltuner:' + k, JSON.stringify(v)); } catch {} } };
  let DEF = null; const cur = {};
  const css = document.createElement('style'); css.textContent = `
  .fl{position:fixed;z-index:9150;top:60px;left:54px;width:330px;max-height:calc(100vh - 80px);display:none;flex-direction:column;background:#0d0b0a;border:1px solid #3a3330;box-shadow:0 12px 40px #000;font:500 12px system-ui,sans-serif;color:#ece8e4;letter-spacing:.03em}
  .fl.show{display:flex}
  .fl-h{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid #2a2523;cursor:grab;touch-action:none}
  .fl-h b{font-weight:600;font-size:11px;letter-spacing:.2em;text-transform:uppercase;flex:1}
  .fl button{height:26px;padding:0 10px;background:none;border:1px solid #4a4542;color:#ece8e4;font:600 10px system-ui;letter-spacing:.14em;text-transform:uppercase;cursor:pointer}
  .fl .sv{background:#ece8e4;color:#000;border-color:#ece8e4}.fl .sv.ok{background:#129b82;border-color:#129b82;color:#fff}
  .fl-grid{padding:10px 14px;border-bottom:1px solid #2a2523;font-size:11px}.fl-grid label{display:flex;align-items:center;gap:8px;cursor:pointer}
  .fl-gov{position:absolute;left:-1px;top:-1px;width:324px;height:228px;pointer-events:none;z-index:50;box-sizing:border-box;border:18px solid rgba(239,68,68,.28)}
  .fl-gov i{position:absolute;left:0;top:0;width:288px;height:192px;background-image:linear-gradient(90deg,rgba(255,255,255,.22) 1px,transparent 1px),linear-gradient(rgba(255,255,255,.22) 1px,transparent 1px);background-size:12px 12px;outline:1px solid rgba(255,255,255,.35)}
  .fl-list{overflow:auto;padding:6px 14px 14px}
  .fl-card{padding:12px 0;border-bottom:1px solid #221e1c}
  .fl-card h5{margin:0;display:flex;align-items:center;gap:8px;font:600 11px system-ui;letter-spacing:.14em;text-transform:uppercase}.fl-card h5 span{flex:1}
  .fl-card.mod h5:after{content:'';width:7px;height:7px;border-radius:50%;background:#f25d07}
  .fl-note{margin:4px 0 6px;color:#8c8580;font-size:10.5px}
  .fl-r{display:grid;grid-template-columns:62px 1fr 52px;align-items:center;gap:8px;margin-top:6px}
  .fl-r label{color:#9b958f;font-size:9.5px;letter-spacing:.16em;text-transform:uppercase}
  .fl-r input[type=range]{width:100%;accent-color:#f25d07;margin:0}
  .fl-r input[type=number],.fl-r select{width:100%;box-sizing:border-box;height:24px;background:#000;border:1px solid #4a4542;color:#ece8e4;font:500 11px ui-monospace,monospace;padding:0 4px}
  .fl-r select{grid-column:2 / 4;font-family:system-ui}.fl-r input[type=color]{width:52px;height:24px;padding:0;border:1px solid #4a4542;background:#000}
  .fl-tog{position:fixed;left:10px;top:calc(50% + 120px);transform:translateY(-50%);z-index:9300;width:30px;height:30px;border-radius:50%;border:1px solid #4a4542;background:#0d0b0a;color:#9b958f;font:600 10px system-ui;cursor:pointer;opacity:.55;display:grid;place-items:center;padding:0}
  .fl-tog:hover,.fl-tog.on{opacity:1;color:#ece8e4}.fl-tog.on{border-color:#f25d07}
  .fl-msg{position:fixed;top:60px;left:400px;z-index:9200;max-width:420px;padding:10px 14px;background:#0d0b0a;border:1px solid #3a3330;font:400 12px system-ui;color:#ece8e4;display:none;white-space:pre-wrap}`;
  document.head.append(css);
  const panel = document.createElement('div'); panel.className = 'fl';
  panel.innerHTML = '<div class="fl-h"><b>Font lab tuner</b><button class="ra">Reset all</button><button class="cp">Copy</button><button class="sv">Save</button></div><div class="fl-grid"><label><input type="checkbox" class="gc"> show the 1-box grid (on every box)</label></div><div class="fl-list"></div>';
  document.body.append(panel);
  const msg = document.createElement('div'); msg.className = 'fl-msg'; document.body.append(msg);
  const list = panel.querySelector('.fl-list'), cards = {};
  const push = () => { store.set('values', cur); dispatchEvent(new CustomEvent('ruin:osc-text', { detail: JSON.parse(JSON.stringify(cur)) })); requestAnimationFrame(() => dispatchEvent(new Event('ruin:repaint'))); };
  const same = (k) => JSON.stringify(cur[k]) === JSON.stringify(DEF[k]);
  const sync = () => { for (const [k] of G) { const c = cards[k], v = cur[k], q = (s) => c.querySelector(s);
    q('.fam').value = v.fam; q('.size').value = v.size; q('.sizen').value = v.size; q('.w').value = v.w; q('.wn').value = v.w; q('.ls').value = v.ls; q('.lsn').value = v.ls; q('.col').value = v.col;
    if (q('.coloff')) q('.coloff').value = v.coloff; c.classList.toggle('mod', !same(k)); } };
  const build = () => {
    for (const [k, name, note] of G) {
      const c = document.createElement('div'); c.className = 'fl-card'; cards[k] = c;
      c.innerHTML = `<h5><span>${name}</span><button class="rs">Reset</button></h5><div class="fl-note">${note}</div>
      <div class="fl-r"><label>Font</label><select class="fam">${FAMS.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></div>
      <div class="fl-r"><label>Size</label><input type="range" class="size" min="4" max="30" step="0.02"><input type="number" class="sizen" step="0.01"></div>
      <div class="fl-r"><label>Weight</label><input type="range" class="w" min="300" max="700" step="100"><input type="number" class="wn" step="100"></div>
      <div class="fl-r"><label>Spacing</label><input type="range" class="ls" min="-1" max="4" step="0.05"><input type="number" class="lsn" step="0.05"></div>
      <div class="fl-r"><label>Colour</label><input type="color" class="col"></div>
      ${k === 'kl' ? '<div class="fl-r"><label>Dim colour</label><input type="color" class="coloff"></div>' : ''}`;
      list.append(c);
      const q = (s) => c.querySelector(s), set = (p, v) => { cur[k][p] = v; sync(); push(); };
      q('.fam').addEventListener('change', () => set('fam', q('.fam').value));
      for (const [p, r, n] of [['size', '.size', '.sizen'], ['w', '.w', '.wn'], ['ls', '.ls', '.lsn']]) {
        q(r).addEventListener('input', () => set(p, +q(r).value));
        q(n).addEventListener('change', () => { const v = parseFloat(q(n).value); if (!isNaN(v)) set(p, v); });
      }
      q('.col').addEventListener('input', () => set('col', q('.col').value));
      if (q('.coloff')) q('.coloff').addEventListener('input', () => set('coloff', q('.coloff').value));
      q('.rs').addEventListener('click', () => { cur[k] = JSON.parse(JSON.stringify(DEF[k])); sync(); push(); });
    }
    sync();
  };
  // the 1-box grid on every box: red frame = the 1.5u padding, white lines = the 24 x 16 unit grid
  const gridOn = () => panel.querySelector('.gc').checked;
  const panelsOf = () => [...document.querySelectorAll('[class*="box-"]')].filter((e) => [...e.classList].some((c) => /^box-(osca|oscb|amp|flt|fenv|sub|noise|scope)$/.test(c)));
  const grid = () => { const on = gridOn(); for (const e of panelsOf()) { let g = e.querySelector(':scope > .fl-gov'); if (on && !g) { g = document.createElement('div'); g.className = 'fl-gov'; g.innerHTML = '<i></i>'; e.append(g); } else if (!on && g) g.remove(); } };
  panel.querySelector('.gc').addEventListener('change', () => { store.set('grid', gridOn()); grid(); });
  setInterval(() => { if (gridOn()) grid(); }, 700);
  if (store.get('grid')) { panel.querySelector('.gc').checked = true; }
  const text = () => JSON.stringify(cur, null, 1);
  panel.querySelector('.ra').addEventListener('click', () => { for (const [k] of G) cur[k] = JSON.parse(JSON.stringify(DEF[k])); sync(); push(); });
  panel.querySelector('.cp').addEventListener('click', async () => { try { await navigator.clipboard.writeText(text()); msg.textContent = 'Copied.'; } catch { msg.textContent = text(); } msg.style.display = 'block'; setTimeout(() => { msg.style.display = 'none'; }, 2500); });
  let db = null; const sv = panel.querySelector('.sv');
  sv.addEventListener('click', async () => {
    try { if (!db) throw new Error('no store'); await db.doc('tuning/fontlab').set({ values: JSON.stringify(cur), savedAt: new Date().toISOString() }); sv.textContent = 'Saved ✓'; sv.classList.add('ok'); setTimeout(() => { sv.textContent = 'Save'; sv.classList.remove('ok'); }, 1600); }
    catch { try { await navigator.clipboard.writeText(text()); } catch {} msg.textContent = "Couldn't save here. The values are copied, paste them to Claude:\n" + text(); msg.style.display = 'block'; }
  });
  const tog = document.createElement('button'); tog.className = 'fl-tog'; tog.title = 'Font lab tuner on / off'; tog.textContent = 'FL'; document.body.append(tog);
  const show = (on) => { panel.classList.toggle('show', on); tog.classList.toggle('on', on); store.set('open', on); if (on) sync(); };
  tog.addEventListener('click', (e) => { e.stopPropagation(); show(!panel.classList.contains('show')); });
  { const h = panel.querySelector('.fl-h'); let down = false, sx, sy, ox, oy;
    h.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; down = true; sx = e.clientX; sy = e.clientY; const r = panel.getBoundingClientRect(); ox = r.left; oy = r.top; h.setPointerCapture(e.pointerId); });
    h.addEventListener('pointermove', (e) => { if (!down) return; Object.assign(panel.style, { left: `${Math.max(0, Math.min(innerWidth - 60, ox + e.clientX - sx))}px`, top: `${Math.max(0, Math.min(innerHeight - 40, oy + e.clientY - sy))}px` }); });
    h.addEventListener('pointerup', () => { down = false; }); }
  // the synth's module starts after this script: wait for its defaults
  const wait = setInterval(() => {
    const h = window.ruinOscText; if (!h) return; clearInterval(wait);
    DEF = JSON.parse(JSON.stringify(h.defaults));
    for (const [k] of G) cur[k] = JSON.parse(JSON.stringify(DEF[k]));
    const saved = store.get('values'); if (saved) for (const [k] of G) if (saved[k]) Object.assign(cur[k], saved[k]);
    build(); if (store.get('values')) push(); if (store.get('open')) show(true);
    (async () => { try { db = await window.claude?.use?.('db'); } catch { db = null; } })();
  }, 100);
})();

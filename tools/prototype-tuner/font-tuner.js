// DEV ONLY font tuner for the owner, on the published prototype (never in the synth's source; tools/ is never shipped):
// a panel with one card per text style of the OSC page. Everything that shares a style is linked: change a card and every
// piece of text it names moves together (hover a card to see them outlined). Family, size, weight, tracking and case per
// style; undo / redo; Save stores the values (db tuning/fonts) so Claude can bake them into the code.
// The values below are the synth's own (the 8 styles, 10 Dec): untouched cards add no rule at all.
(() => {
  const S = '.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2.v2';
  const IN = 'LT Inter', SP = 'LT Space';
  const DEF = {
    logo:    { name: 'Logo', note: 'RUIN-1', sel: '.brand-name', fam: SP, size: 22, weight: 400, track: 0.55, caps: 'upper' },
    logosub: { name: 'Logo sub', note: 'SYNTHESIZER', sel: '.brand-sub', fam: SP, size: 8, weight: 500, track: 0.9, caps: 'upper' },
    title:   { name: 'Box titles', note: 'OSC A, OSC B, AMP, FILTER, SUB, NOISE, FILTER ENV', sel: '.osc-page .c-title', fam: IN, size: 12, weight: 600, track: 0.08, caps: 'asis' },
    pitch:   { name: 'OCT / SEM / FIN values', note: 'the numbers under OCT, SEM, FIN (and the OCT of SUB and NOISE)', sel: '.ob-chips .chip-val', fam: IN, size: 10, weight: 500, track: 0, caps: 'asis' },
    value:   { name: 'Values', note: 'UNI, ENV, octave, glide ms, master dB, octave arrows', sel: '.uni-dial .chip-val, .envn-val, .glide-val, .ro-val, .kb-oct .chip-val, .kb-oct-btn', fam: IN, size: 12, weight: 500, track: 0, caps: 'asis' },
    label:   { name: 'Control labels', note: 'knob names, A B S N, MONO / POLY, LEGATO, SYNC, GLIDE, ALL CONTROLS, MASTER, FM, tabs, preset name, PITCH / MOD', sel: '.k-label, .envn-label, .seg, .v2-bottom .led .lbl, .v2-bottom .led, .glide-label, .gear-label, .ro-label, .tab, .v2-name, .route .lbl, .route, .k-fm .k-label, .kb-w-label', fam: IN, size: 10, weight: 600, track: 0.08, caps: 'upper' },
    drop:    { name: 'Dropdowns', note: 'SAW, SINE, LOW-PASS 24, WHITE NOISE', sel: '.sel-name, .sel-name option', fam: SP, size: 10, weight: 400, track: 0.16, caps: 'asis' },
    micro:   { name: 'Micro labels', note: 'OCT / SEM / FIN headers, KEY, DI, OCTAVE, TOUCH', sel: '.ob-chips .chip-label, .gk-led:not(.route) .lbl, .kb-label', fam: IN, size: 8, weight: 500, track: 0.18, caps: 'upper' },
    keys:    { name: 'Key labels', note: 'C1, C2, C3, C4 on the keys', sel: '.key .lbl', fam: IN, size: 9, weight: 500, track: 0, caps: 'asis' },
  };
  const ORDER = Object.keys(DEF);
  const CAPS = { asis: 'none', upper: 'uppercase', lower: 'lowercase' };
  const FAMS = [[IN, 'Inter'], [SP, 'Space Grotesk']];
  const WEIGHTS = [300, 400, 500, 600, 700];
  const store = { get: (k) => { try { return JSON.parse(localStorage.getItem('ftuner:' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('ftuner:' + k, JSON.stringify(v)); } catch {} } };
  const cur = {}; for (const k of ORDER) cur[k] = { fam: DEF[k].fam, size: DEF[k].size, weight: DEF[k].weight, track: DEF[k].track, caps: DEF[k].caps };
  const merge = (v) => { for (const k of ORDER) if (v?.[k]) Object.assign(cur[k], v[k]); };
  merge(store.get('values'));
  const clone = () => JSON.parse(JSON.stringify(cur));
  const sameAs = (k) => Object.keys(cur[k]).every((p) => cur[k][p] === DEF[k][p]);

  // ---- apply: a rule per card, only for what you moved
  const orig = new WeakMap();
  const live = document.createElement('style'); document.head.append(live);
  const apply = () => {
    const rules = [];
    for (const k of ORDER) {
      const d = DEF[k], c = cur[k], decl = [];
      if (c.fam !== d.fam) decl.push(`font-family:'${c.fam}',Inter,sans-serif`);
      if (c.size !== d.size) decl.push(`font-size:${c.size}px`);
      if (c.weight !== d.weight) decl.push(`font-weight:${c.weight}`);
      if (c.track !== d.track) decl.push(`letter-spacing:${c.track}em`);
      if (c.caps !== d.caps) decl.push(`text-transform:${CAPS[c.caps]}`);
      if (decl.length) rules.push(d.sel.split(',').map((s) => `${S} ${s.trim()}`).join(',') + `{${decl.join('!important;')}!important}`);
    }
    live.textContent = rules.join('\n');
    // the synth's layout code writes some sizes inline (beats any stylesheet), so write inline on the members too
    const PR = { fam: 'font-family', size: 'font-size', weight: 'font-weight', track: 'letter-spacing', caps: 'text-transform' };
    for (const k of ORDER) {
      const d = DEF[k], c = cur[k];
      for (const e of document.querySelectorAll(d.sel.split(',').map((x) => `${S} ${x.trim()}`).join(','))) {
        const o = orig.get(e) || {}; orig.set(e, o);
        for (const p of Object.keys(PR)) {
          const val = p === 'fam' ? `'${c.fam}',Inter,sans-serif` : p === 'size' ? `${c.size}px` : p === 'weight' ? `${c.weight}` : p === 'track' ? `${c.track}em` : CAPS[c.caps];
          if (c[p] !== d[p]) {
            if (!(p in o)) o[p] = [e.style.getPropertyValue(PR[p]), e.style.getPropertyPriority(PR[p])];
            e.style.setProperty(PR[p], val, 'important');
          } else if (p in o) { const [v, pr] = o[p]; if (v) e.style.setProperty(PR[p], v, pr); else e.style.removeProperty(PR[p]); delete o[p]; }
        }
      }
    }
    save.classList.toggle('dirty', true);
    requestAnimationFrame(() => dispatchEvent(new Event('ruin:repaint')));
  };

  // ---- undo / redo
  const hist = [clone()]; let at = 0;
  const step = () => { const now = JSON.stringify(cur); if (now === JSON.stringify(hist[at])) return; hist.splice(at + 1); hist.push(clone()); at = hist.length - 1; arrows(); store.set('values', cur); };
  const go = (d) => { const n = at + d; if (n < 0 || n >= hist.length) return; at = n; for (const k of ORDER) Object.assign(cur[k], hist[at][k]); sync(); apply(); arrows(); store.set('values', cur); };

  // ---- UI
  const css = document.createElement('style'); css.textContent = `
  .fp{position:fixed;z-index:9150;top:60px;right:14px;width:330px;max-height:calc(100vh - 80px);display:none;flex-direction:column;background:#0d0b0a;border:1px solid #3a3330;box-shadow:0 12px 40px #000;font:500 12px system-ui,sans-serif;color:#ece8e4;letter-spacing:.03em}
  .fp.show{display:flex}
  .fp-h{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid #2a2523;cursor:grab;touch-action:none}
  .fp-h b{font-weight:600;font-size:11px;letter-spacing:.2em;text-transform:uppercase;flex:1}
  .fp-h button,.fp-card button{height:26px;padding:0 10px;background:none;border:1px solid #4a4542;color:#ece8e4;font:600 10px system-ui;letter-spacing:.16em;text-transform:uppercase;cursor:pointer}
  .fp-h button:disabled{opacity:.3;cursor:default}.fp-h .sv{background:#ece8e4;color:#000;border-color:#ece8e4}.fp-h .sv.ok{background:#129b82;border-color:#129b82;color:#fff}
  .fp-list{overflow:auto;padding:6px 14px 14px}
  .fp-card{padding:12px 0;border-bottom:1px solid #221e1c}
  .fp-card h5{margin:0;display:flex;align-items:center;gap:8px;font:600 11px system-ui;letter-spacing:.16em;text-transform:uppercase}.fp-card h5 span{flex:1}
  .fp-card h5 em{font-style:normal;color:#8c8580;font-weight:500;letter-spacing:.06em;text-transform:none}
  .fp-card.mod h5:after{content:'';width:7px;height:7px;border-radius:50%;background:#f25d07}
  .fp-note{margin:4px 0 8px;color:#8c8580;font-size:10.5px;line-height:1.4;letter-spacing:.02em}
  .fp-r{display:grid;grid-template-columns:62px 1fr 52px;align-items:center;gap:8px;margin-top:6px}
  .fp-r label{color:#9b958f;font-size:9.5px;letter-spacing:.18em;text-transform:uppercase}
  .fp-r input[type=range]{width:100%;accent-color:#f25d07;margin:0}
  .fp-r input[type=number],.fp-r select{width:100%;box-sizing:border-box;height:24px;background:#000;border:1px solid #4a4542;color:#ece8e4;font:500 11px ui-monospace,monospace;padding:0 4px}
  .fp-r select{grid-column:2 / 4;font-family:system-ui}
  .fp-seg{grid-column:2 / 4;display:flex}.fp-seg button{flex:1;border-radius:0;margin-left:-1px}.fp-seg button.on{background:#ece8e4;color:#000}
  .fp-tog{position:fixed;left:10px;top:calc(50% + 80px);transform:translateY(-50%);z-index:9300;width:30px;height:30px;border-radius:50%;border:1px solid #4a4542;background:#0d0b0a;color:#9b958f;font:600 12px system-ui;cursor:pointer;opacity:.55;display:grid;place-items:center;padding:0}
  .fp-tog:hover,.fp-tog.on{opacity:1;color:#ece8e4}.fp-tog.on{border-color:#f25d07}
  .fp-msg{position:fixed;top:60px;right:360px;z-index:9200;max-width:420px;padding:10px 14px;background:#0d0b0a;border:1px solid #3a3330;font:400 12px system-ui;color:#ece8e4;display:none;white-space:pre-wrap}`;
  document.head.append(css);
  const hi = document.createElement('style'); document.head.append(hi);

  const panel = document.createElement('div'); panel.className = 'fp';
  panel.innerHTML = `<div class="fp-h"><b>Font tuner</b><button class="un" title="Undo">↶</button><button class="re" title="Redo">↷</button><button class="sv">Save</button></div><div class="fp-list"></div>`;
  document.body.append(panel);
  const msg = document.createElement('div'); msg.className = 'fp-msg'; document.body.append(msg);
  const list = panel.querySelector('.fp-list'), un = panel.querySelector('.un'), re = panel.querySelector('.re'), save = panel.querySelector('.sv');
  const cards = {};
  const count = (k) => { let n = 0; for (const e of document.querySelectorAll(DEF[k].sel.split(',').map((s) => `${S} ${s.trim()}`).join(','))) if (e.getClientRects().length) n++; return n; };
  const num = (v, p) => (Math.round(v * 1000) / 1000).toString();
  for (const k of ORDER) {
    const d = DEF[k], c = document.createElement('div'); c.className = 'fp-card';
    c.innerHTML = `<h5><span>${d.name}</span><em class="n"></em><button class="rs" title="Back to the synth's own">Reset</button></h5><div class="fp-note">${d.note}</div>
      <div class="fp-r"><label>Font</label><select class="fam">${FAMS.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></div>
      <div class="fp-r"><label>Size</label><input type="range" class="size" min="6" max="40" step="0.5"><input type="number" class="sizen" min="4" max="80" step="0.5"></div>
      <div class="fp-r"><label>Weight</label><input type="range" class="weight" min="300" max="700" step="100"><input type="number" class="weightn" min="300" max="700" step="100"></div>
      <div class="fp-r"><label>Tracking</label><input type="range" class="track" min="-0.1" max="1" step="0.005"><input type="number" class="trackn" min="-0.2" max="2" step="0.005"></div>
      <div class="fp-r"><label>Case</label><div class="fp-seg"><button data-c="asis">As typed</button><button data-c="upper">CAPS</button><button data-c="lower">lower</button></div></div>`;
    list.append(c); cards[k] = c;
    const $ = (q) => c.querySelector(q);
    const set = (p, v) => { cur[k][p] = v; sync(); apply(); };
    $('.fam').addEventListener('change', () => { set('fam', $('.fam').value); step(); });
    for (const [p, r, n] of [['size', '.size', '.sizen'], ['weight', '.weight', '.weightn'], ['track', '.track', '.trackn']]) {
      $(r).addEventListener('input', () => set(p, +$(r).value)); $(r).addEventListener('change', step);
      $(n).addEventListener('change', () => { const v = parseFloat($(n).value); if (!isNaN(v)) { set(p, v); step(); } });
    }
    c.querySelectorAll('.fp-seg button').forEach((b) => b.addEventListener('click', () => { set('caps', b.dataset.c); step(); }));
    $('.rs').addEventListener('click', () => { Object.assign(cur[k], { fam: d.fam, size: d.size, weight: d.weight, track: d.track, caps: d.caps }); sync(); apply(); step(); });
    // hover: outline everything this card links
    c.addEventListener('mouseenter', () => { hi.textContent = d.sel.split(',').map((s) => `${S} ${s.trim()}`).join(',') + '{outline:1px solid #00e5ff!important;outline-offset:2px}'; });
    c.addEventListener('mouseleave', () => { hi.textContent = ''; });
  }
  const sync = () => {
    for (const k of ORDER) {
      const c = cards[k], v = cur[k], $ = (q) => c.querySelector(q);
      $('.fam').value = v.fam;
      $('.size').value = v.size; $('.sizen').value = num(v.size);
      $('.weight').value = v.weight; $('.weightn').value = v.weight;
      $('.track').value = v.track; $('.trackn').value = num(v.track);
      c.querySelectorAll('.fp-seg button').forEach((b) => b.classList.toggle('on', b.dataset.c === v.caps));
      c.classList.toggle('mod', !sameAs(k));
      $('.n').textContent = `${count(k)} linked`;
    }
  };
  const arrows = () => { un.disabled = at <= 0; re.disabled = at >= hist.length - 1; };
  un.addEventListener('click', () => go(-1)); re.addEventListener('click', () => go(1));

  // save: the db (tuning/fonts) if the page has one, else the values copied for Claude
  let db = null;
  const out = () => ORDER.map((k) => { const v = cur[k]; return `${DEF[k].name}: ${v.fam === SP ? 'Space Grotesk' : 'Inter'} ${v.size}px, weight ${v.weight}, tracking ${v.track}em, ${v.caps === 'asis' ? 'as typed' : v.caps === 'upper' ? 'caps' : 'lowercase'}${sameAs(k) ? '' : '  (changed)'}`; }).join('\n');
  save.addEventListener('click', async () => {
    const data = { fonts: clone(), savedAt: new Date().toISOString() };
    try { if (!db) throw new Error('no store'); await db.doc('tuning/fonts').set(data); save.textContent = 'Saved ✓'; save.classList.add('ok'); msg.style.display = 'none'; setTimeout(() => { save.textContent = 'Save'; save.classList.remove('ok'); }, 1600); }
    catch { try { await navigator.clipboard.writeText(out()); } catch {} msg.textContent = `Couldn't save here. Your fonts (also copied, paste them to Claude):\n${out()}`; msg.style.display = 'block'; }
  });

  // the switch on the far left, under the grid tuner's
  const tog = document.createElement('button'); tog.className = 'fp-tog'; tog.title = 'Font tuner on / off'; tog.textContent = 'Aa'; document.body.append(tog);
  const show = (on) => { panel.classList.toggle('show', on); tog.classList.toggle('on', on); store.set('open', on); if (on) sync(); };
  tog.addEventListener('click', (e) => { e.stopPropagation(); show(!panel.classList.contains('show')); });
  // drag by the header
  { const h = panel.querySelector('.fp-h'); let down = false, sx, sy, ox, oy;
    h.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; down = true; sx = e.clientX; sy = e.clientY; const r = panel.getBoundingClientRect(); ox = r.left; oy = r.top; h.setPointerCapture(e.pointerId); });
    h.addEventListener('pointermove', (e) => { if (!down) return; Object.assign(panel.style, { left: `${Math.max(0, Math.min(innerWidth - 60, ox + e.clientX - sx))}px`, top: `${Math.max(0, Math.min(innerHeight - 40, oy + e.clientY - sy))}px`, right: 'auto' }); });
    h.addEventListener('pointerup', () => { if (!down) return; down = false; store.set('pos', [panel.style.left, panel.style.top]); });
    const p = store.get('pos'); if (p) Object.assign(panel.style, { left: p[0], top: p[1], right: 'auto' }); }

  sync(); apply(); arrows(); save.classList.remove('dirty');
  setInterval(() => { if (panel.classList.contains('show')) for (const k of ORDER) cards[k].querySelector('.n').textContent = `${count(k)} linked`; }, 1500);
  if (store.get('open')) show(true);
  (async () => { try { db = await window.claude?.use?.('db'); } catch { db = null; }
    if (!db) return; try { const s = await db.doc('tuning/fonts').get(); const v = s.exists ? s.data() : null;
      if (v?.fonts && !store.get('values')) { merge(v.fonts); hist[0] = clone(); sync(); apply(); } } catch {} })();
})();

// ECLIPSE: sources on the left, the black sun in the middle (the scope and the preset live in it), shaping on the right
VERSIONS[1] = () => {
  const cx = 800, cy = 384, r0 = 262, ink = '#f6ebe0', dim = '#a08b7e', low = '#6b5a51', S = 'ISerif', M = 'Manrope';
  const bg = shade(`void main(){ vec2 p=v*res; vec2 c=vec2(${cx}.,${cy}.); vec2 d=p-c; float a=atan(d.y,d.x), l=length(d);
    float sun=${r0}.+4.; vec2 mo=c+vec2(20.,-15.); float moon=length(p-mo)-${r0 - 6}.; float s=l-sun;
    float dirw=.5+.5*dot(normalize(d),normalize(vec2(-.8,.6)));
    float cres=smoothstep(2.5,-2.5,s)*smoothstep(-2.,9.,moon); float th=clamp(moon/42.,0.,1.);
    vec3 hot=mix(vec3(1.,.11,.05),vec3(1.,.72,.28),smoothstep(.05,.95,th)); vec3 col=hot*cres*(1.05+.45*th);
    float o=max(s,0.); float ray=fbm(vec2(a*3.2,l*.004))*.75+fbm(vec2(a*11.,l*.012+4.))*.35; float w=pow(dirw,1.7);
    col+=vec3(1.,.20,.07)*exp(-o/13.)*step(0.,s)*(.10+1.25*w); col+=vec3(.92,.10,.05)*exp(-o/(46.+90.*w*ray))*step(0.,s)*(.05+.75*w); col+=vec3(.55,.035,.03)*exp(-o/(190.+240.*ray*w))*step(0.,s)*(.10+.62*w);
    float q=fbm(p*.0045+vec2(0.,3.)); col+=vec3(.16,.012,.012)*q*smoothstep(1200.,100.,l)*.55;
    float in_=smoothstep(0.,-1.,l-sun+0.); col+=vec3(.5,.05,.03)*exp((l-sun)/16.)*in_*w*.35*(1.-cres);
    col=1.-exp(-col*1.35); col+=(h1(p*2.+3.)-.5)*.022; gl_FragColor=vec4(col,1.); }`);
  const O = L(), g = L(), E = L(); put(O, bg);
  // a soft dark seat under the two columns so type stays crisp on the light
  O.save(); for (const [x, a, b] of [[0, .82, 0], [1070, 0, .82]]) { O.fillStyle = lin(O, x, 0, x + 530, 0, [0, `rgba(3,1,1,${a})`], [x ? .35 : .65, `rgba(3,1,1,${.62})`], [1, `rgba(3,1,1,${b})`]); O.fillRect(x, 0, 530, 1000); }
  O.restore();
  const cap = (n) => n === 'RES' ? 'Res' : n[0] + n.slice(1).toLowerCase();
  const fire = (k) => lin(E, k[0], 0, k[1], 0, [0, '#ffc46b'], [.45, '#ff5a22'], [1, '#d3141c']);
  const dial = (x, y, r, v, idle) => { disc(g, x, y, r, 'rgba(255,190,150,.13)', 1); disc(g, x, y, r - 3.5, '#050202');
    g.save(); g.globalAlpha = .5; disc(g, x, y, r - 4, 'rgba(255,170,120,.22)', .7); g.restore();
    const N = 60; for (let i = 0; i < N * v; i++) { const t = i / N, th = Math.sin(Math.PI * clamp(t / Math.max(v, .01))) ** .7; arc(E, x, y, r - .6, t, Math.min(v, t + 1.6 / N), idle ? 'rgba(150,120,105,.5)' : `hsl(${mix(4, 34, th)} 100% ${mix(50, 66, th)}%)`, idle ? 1.2 : 1.2 + 2.2 * th); }
    const [ax, ay] = pol(x, y, r - 9, v), [bx, by] = pol(x, y, r - 5, v); line(idle ? g : E, ax, ay, bx, by, idle ? '#6b5a51' : '#fff1dc', 1.6); };
  const par = (p, x, y, r) => { const [n, v, a, u, idle] = p; dial(x, y, r, v, idle); T(g, cap(n), x, y + r + 15, { f: M, s: 10.5, w: 500, a: 'c', c: idle ? low : dim }); T(g, a + (u === '%' ? '%' : ' ' + u), x, y + r + 29, { f: M, s: 11.5, w: 500, a: 'c', c: idle ? low : ink }); };
  const num = (b, x, y) => { T(g, b[1], x, y + 8, { f: S, s: 30, a: 'c', c: ink }); ic(g, 'u', x, y - 21, low, 1.2, .8); ic(g, 'd', x, y + 18, low, 1.2, .8); };
  const lamp = (n, on, x, y) => { on ? disc(E, x, y, 2.6, '#ff6a2a') : disc(g, x, y, 2.4, '#5d4c44', 1); return T(g, n, x + 9, y + 3.6, { f: M, s: 10.5, w: 500, c: on ? ink : dim }) + 9; };
  const title = (m, x, y, xr) => { disc(E, x + 4, y - 7, 3.6, '#ff7a35'); const w = T(g, m.n[0] + m.n.slice(1).toLowerCase().replace(' a', ' A').replace(' b', ' B'), x + 18, y, { f: S, s: 27, c: ink }); if (m.sel) { const q = T(g, m.sel[0] + m.sel.slice(1).toLowerCase(), x + 30 + w, y - 1, { f: M, s: 13, w: 400, c: '#d9c8bb' }); ic(g, 'd', x + 41 + w + q, y - 4, dim, 1.3, .85); }
    if (m.num) { let X = xr; for (const [n, a] of [...m.num].reverse()) { const w1 = T(g, a, X, y - 1, { f: M, s: 14, w: 600, a: 'r', c: ink }); const w2 = T(g, n[0] + n.slice(1).toLowerCase(), X - w1 - 5, y - 1, { f: M, s: 11, a: 'r', c: dim }); X -= w1 + w2 + 20; } }
    if (m.lamps) { let X = xr; for (const [n, on] of [...m.lamps].reverse()) { const t = n === 'KEY' ? 'Key' : n, w1 = t === 'DI' ? 11 : 20; lamp(t, on, X - w1 - 9, y - 5); X -= w1 + 28; } } };
  const pic = (k, x, y, w, h) => { const P = pts(k, x, y, w, h); if (k === 'a') for (const q of [.06, -.06]) stroke(E, pts('a', x, y, w, h, { f: (t) => .93 * F.a(t, 3, q) }), '#d3141c', 1, .5);
    if (k === 'amp' || k === 'fenv' || k === 'flt') { fillUnder(g, P, y + h, lin(g, 0, y, 0, y + h, [0, 'rgba(255,80,30,.30)'], [1, 'rgba(160,10,20,0)'])); line(g, x, y + h, x + w, y + h, 'rgba(255,190,150,.16)'); }
    stroke(E, P, fire([x, x + w]), 1.7); if (ENV[k]) { const q = HND(k, x, y, w, h); q.main.forEach(([a, b]) => { disc(g, a, b, 4, '#0a0303'); disc(E, a, b, 3.4, '#ffe9cf'); }); q.bend.forEach(([a, b]) => { disc(E, a, b, 2.6, '#ff8a4a', 1.2); }); }
    if (k === 'flt') { const X = x + w * .348, Y = y + h - F.flt(.348) * h; disc(E, X, Y, 4.4, '#ffe9cf'); disc(E, X, Y, 9, 'rgba(255,140,70,.6)', 1); [['100', .233], ['1k', .566], ['10k', .9]].forEach(([n, t]) => { line(g, x + w * t, y - 4, x + w * t, y + h, 'rgba(255,190,150,.08)'); T(g, n, x + w * t + 5, y + h - 6, { f: M, s: 9.5, c: dim }); }); } };
  // left: four sources
  const X = 56, Wd = 452; [['a', 86], ['b', 242], ['sub', 398], ['noise', 554]].forEach(([k, y], i) => { const m = D[k]; if (i) line(g, X, y - 6, X + Wd, y - 6, 'rgba(255,190,150,.12)'); title(m, X, y + 26, X + Wd); pic(k, X, y + 48, 142, 74);
    num(m.big, X + 184, y + 72); T(g, m.big[0][0] + m.big[0].slice(1).toLowerCase(), X + 184, y + 112, { f: M, s: 10.5, w: 500, a: 'c', c: dim });
    const c = [246, 306, 366, 426]; if (k === 'sub') { par(m.k[0], X + 306, y + 74, 23); par(m.k[1], X + 426, y + 74, 23); } else m.k.forEach((p, j) => par(p, X + c[j], y + 74, 23)); });
  // right: filter, its envelope, the amp
  const Z = 1092; [['flt', 86], ['fenv', 298], ['amp', 510]].forEach(([k, y], i) => { const m = D[k]; if (i) line(g, Z, y - 6, Z + Wd, y - 6, 'rgba(255,190,150,.12)'); title(m, Z, y + 26, Z + Wd); pic(k, Z, y + 44, Wd, 58); const Y = y + 134;
    if (k === 'flt') { m.route.forEach(([n, on], j) => lamp(n, on, Z + 8 + (j % 2) * 34, Y - 12 + (j >> 1) * 24)); T(g, m.big[1], Z + 146, Y + 9, { f: S, s: 30, a: 'c', c: ink }); ic(g, 'u', Z + 146, Y - 21, low, 1.2, .8); ic(g, 'd', Z + 146, Y + 19, low, 1.2, .8); T(g, 'Env oct', Z + 146, Y + 41, { f: M, s: 10.5, w: 500, a: 'c', c: dim }); arc(E, Z + 244, Y, 27.5, .348, .498, '#fff1dc', 1.4); m.k.forEach((p, j) => par(p, Z + 244 + j * 91, Y, 23)); T(g, 'Input', Z + 5, Y + 41, { f: M, s: 10.5, w: 500, c: dim }); }
    else m.k.forEach((p, j) => par(p, Z + 26 + j * 133.3, Y, 23)); });
  // in the black sun
  T(g, PRESET, cx, cy - 92, { f: S, s: 47, a: 'c', c: '#fff6ec', ls: -.5 }); ic(g, 'l', cx - 186, cy - 107, dim, 1.4); ic(g, 'r', cx + 186, cy - 107, dim, 1.4);
  for (const [p, a] of [[1.9, .12], [1.6, .2], [1.3, .3]]) stroke(E, pts('scope', cx - 226, cy - 58, 452, 128, { f: (t) => F.scope(t, p) * smooth(0, .16, t) * smooth(1, .84, t) }), '#ff5a22', 1.1, a);
  stroke(E, pts('scope', cx - 226, cy - 58, 452, 128, { f: (t) => F.scope(t) * smooth(0, .16, t) * smooth(1, .84, t) }), lin(E, cx - 226, 0, cx + 226, 0, [0, '#d3141c'], [.3, '#ff9a4a'], [.5, '#fff0d8'], [.7, '#ff9a4a'], [1, '#d3141c']), 2.1);
  ic(g, 'undo', cx - 44, cy + 128, ink, 1.3); ic(g, 'redo', cx, cy + 128, low, 1.3); ic(g, 'save', cx + 44, cy + 128, ink, 1.3);
  // header
  logo(g, X, 24, 33, '#f25d07'); T(g, 'RUIN-1', X + 54, 43, { f: 'Grotesk', s: 21, w: 400, ls: 9.5, c: '#fff' }); T(g, 'SYNTHESIZER', X + 54, 57, { f: 'Grotesk', s: 8, ls: 6.6, c: dim });
  { let x = Z + Wd; x -= T(g, '100%', x, 46, { f: M, s: 12, a: 'r', c: dim }) + 34; [...TABS].reverse().forEach((t) => { const s = t.length < 4 && t !== 'OSC' ? t : t[0] + t.slice(1).toLowerCase(), on = t === 'OSC', w = T(g, s, x, 46, { f: M, s: 13, w: on ? 600 : 400, a: 'r', c: on ? '#fff' : '#c8b5a8' }); if (on) line(E, x - w, 55, x, 55, '#ff6a2a', 1.5); x -= w + 26; }); }
  // the play line
  const y = 744; line(g, X, y - 24, X + 430, y - 24, 'rgba(255,190,150,.0)'); T(g, 'Mono', X, y + 4, { f: M, s: 13, w: 600, c: '#fff' }); line(E, X, y + 12, X + 34, y + 12, '#ff6a2a', 1.5); T(g, 'Poly', X + 54, y + 4, { f: M, s: 13, c: dim }); lamp('Legato', 0, X + 116, y);
  T(g, 'Glide', X + 214, y + 4, { f: M, s: 13, c: dim }); line(g, X + 262, y, X + 480, y, 'rgba(255,190,150,.25)', 1.2); disc(E, X + 262, y, 4.5, '#ffe9cf'); T(g, '0 ms', X + 496, y + 4, { f: M, s: 13, w: 500, c: ink });
  dial(700, y, 14, 0); T(g, 'FM', 724, y + 4, { f: M, s: 13, c: dim }); T(g, '0%', 748, y + 4, { f: M, s: 13, w: 500, c: ink }); lamp('Sync', 0, 808, y); ic(g, 'all', 908, y, ink, 1.2); T(g, 'All controls', 922, y + 4, { f: M, s: 13, c: ink });
  T(g, 'Master', Z, y + 4, { f: M, s: 13, c: dim }); T(g, '−2.9 dB', Z + 52, y + 4, { f: M, s: 13, w: 500, c: ink }); for (const o of [-3.5, 3.5]) { line(g, Z + 124, y + o, Z + Wd, y + o, 'rgba(255,190,150,.16)', 2); line(E, Z + 124, y + o, Z + 124 + 208, y + o, lin(E, Z + 124, 0, Z + 340, 0, [0, '#8e0f14'], [1, '#ffb25a']), 2); }
  // hands: wheels, octave, touch, keys lit from the eclipse
  const ky = 786, kh = 176; [['Pitch', .5, X], ['Mod', .04, X + 46]].forEach(([n, v, x]) => { box(g, x, ky, 28, 146, 14, '#080303'); box(g, x, ky, 28, 146, 14, 'rgba(255,180,140,.2)', 1); const yy = ky + 12 + (1 - v) * 122; line(E, x + 7, yy, x + 21, yy, '#ffd9b0', 2.4); T(g, n, x + 14, ky + 168, { f: M, s: 11, a: 'c', c: dim }); });
  T(g, 'Octave', X + 98, ky + 11, { f: M, s: 11, c: dim }); T(g, 'C1', X + 126, ky + 44, { f: S, s: 27, a: 'c', c: ink }); ic(g, 'l', X + 102, ky + 35, dim, 1.3, .85); ic(g, 'r', X + 150, ky + 35, dim, 1.3, .85); T(g, 'Touch', X + 98, ky + 112, { f: M, s: 11, c: dim }); line(g, X + 98, ky + 126, X + 156, ky + 126, 'rgba(255,190,150,.2)', 2); line(E, X + 98, ky + 126, X + 133, ky + 126, '#ff8a4a', 2); line(E, X + 143, ky + 121, X + 143, ky + 131, '#fff1dc', 1.4); T(g, '60%', X + 98, ky + 146, { f: M, s: 11.5, w: 500, c: ink });
  keys(X + 186, ky, 1488 - 186, kh, (t, x, yy, w, h, i, dn) => { const m = x + w / 2, near = Math.exp(-(((m - 700) / 420) ** 2)); if (t === 'w') { rr(g, x, yy, w, h, [0, 0, 5, 5]); g.fillStyle = dn ? lin(g, 0, yy, 0, yy + h, [0, '#ffb25a'], [.35, '#f2441b'], [1, '#6d0a12']) : lin(g, 0, yy, 0, yy + h, [0, `rgb(${40 + 95 * near},${12 + 20 * near},${10 + 8 * near})`], [.55, `rgb(${22 + 26 * near},${9 + 5 * near},8)`], [1, '#1a0d0b']); g.fill(); g.strokeStyle = `rgba(255,${150 + 40 * near},120,${.13 + .3 * near})`; g.lineWidth = 1; g.stroke(); if (dn) { E.globalAlpha = .5; box(E, x + 3, yy + h * .64, w - 6, h * .36 - 3, 3, '#b3240f'); E.globalAlpha = 1; } if (i % 7 === 0) T(g, 'C' + (1 + i / 7), m, yy + h - 12, { f: M, s: 11, w: 500, a: 'c', c: dn ? '#fff' : dim }); }
    else { rr(g, x, yy, w, h, [0, 0, 4, 4]); g.fillStyle = '#030101'; g.fill(); g.strokeStyle = `rgba(255,150,110,${.16 + .45 * near})`; g.lineWidth = 1; g.stroke(); line(g, x + 4, yy + h - 5, x + w - 4, yy + h - 5, `rgba(255,170,120,${.15 + .5 * near})`, 1.2); } });
  glow(O, E, [[1.5, .6], [6, .6], [20, .4]]); put(O, g); put(O, E, { a: .9 }); return O;
};

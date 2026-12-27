// The oscilloscope's picture, "heat" (owner, 27 Dec, nixie version 6): a hot wire in a glass tube. Where the sound is loud the wire
// burns white and thick in a red haze; it heats up at once and cools slowly, and the shape it just had glows on for a moment.
// The light is drawn on a hidden canvas (red channel: the wire, green channel: the haze); a small shader spreads the haze and turns
// light into colour: black, deep red, the page's red, pink, white. Never yellow. Without WebGL: the same wire, plain.
const hotWire = (el) => {
  const MS = 40, FULL = 1.7, KEEP = 7 * MS; // time between the shapes that glow on; the light that is full white; how long shapes are kept
  const gl = el.getContext('webgl', { alpha: false, antialias: false });
  const light = document.createElement('canvas'), g = light.getContext('2d'), small = [4, 14, 40].map((by) => ({ by, c: document.createElement('canvas') }));
  let past = [], at = {};
  const setup = () => {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;u.y=1.-u.y;gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 u;uniform sampler2D a,b,c,d;uniform vec2 s;uniform float t;
float blur(sampler2D x,vec2 px,float r){float v=0.,w=0.;for(int j=-3;j<=3;j++)for(int i=-3;i<=3;i++){vec2 o=vec2(i,j);float k=exp(-dot(o,o)/(2.*r*r));v+=k*texture2D(x,u+o*px).g;w+=k;}return v/w;}
vec3 hot(float v){vec3 k=mix(vec3(0),vec3(70,8,3),clamp(v/.18,0.,1.));k=mix(k,vec3(200,34,12),clamp((v-.18)/.27,0.,1.));k=mix(k,vec3(255,61,23),clamp((v-.45)/.25,0.,1.));
k=mix(k,vec3(255,120,88),clamp((v-.7)/.3,0.,1.));k=mix(k,vec3(255,214,202),clamp((v-1.)/.35,0.,1.));return mix(k,vec3(255,250,248),clamp((v-1.35)/.35,0.,1.));}
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float cloud(vec2 p){float v=0.,k=.52;for(int i=0;i<4;i++){vec2 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);v+=k*mix(mix(h(q),h(q+vec2(1,0)),f.x),mix(h(q+vec2(0,1)),h(q+1.),f.x),f.y);p=p*2.+17.;k*=.5;}return v;}
float line(float x,float w){float k=(u.x-x)/w;return exp(-k*k);}
void main(){float haze=.55*blur(b,8./s,1.)+.9*blur(c,14./s,1.85)+1.9*blur(d,40./s,2.)+.8*blur(d,vec2(34,60)/s,1.);
float v=${FULL.toFixed(1)}*(texture2D(a,u).r+haze*(.55+.9*cloud((u*s+vec2(0,t*80.))/130.)))+.02;
float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5,e=abs(u.x*2.-1.);
vec3 k=hot(v+n*.012)*(1.-.6*smoothstep(.82,1.,e));
float glass=(line(.045,.008)*60.+line(.965,.004)*40.)*smoothstep(0.,.12,u.y)*smoothstep(1.,.85,u.y);
gl_FragColor=vec4((vec3(7,5,5)+k+glass*vec3(1.,.74,.68)+n*(3.+7.*min(v,1.)))/255.,1.);}`));
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    ['a', 'b', 'c', 'd'].forEach((n, k) => {
      gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.uniform1i(gl.getUniformLocation(prog, n), k);
      for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
      for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR);
    });
    at = { s: gl.getUniformLocation(prog, 's'), t: gl.getUniformLocation(prog, 't') };
  };
  if (gl) setup();
  const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
  // the wire (w) and its heat (h) as they were at `t`, between the two moments kept around it
  const then = (t) => {
    let k = past.length - 1; while (k > 0 && past[k].t > t) k--;
    const a = past[k], b = past[k + 1], f = b ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0;
    return f ? { w: mix(a.w, b.w, f), h: mix(a.h, b.h, f) } : a;
  };
  const even = (a, r) => { // each point becomes the average of the points around it
    const n = a.length, o = new Float32Array(n), v = (k) => a[Math.max(0, Math.min(n - 1, k))]; let s = 0; for (let k = -r; k <= r; k++) s += v(k);
    for (let k = 0; k < n; k++) { o[k] = s / (2 * r + 1); s += v(k + r + 1) - v(k - r); } return o;
  };
  // how hot each part of the wire gets: where the sound is loud and where the line lingers
  const heat = (w) => {
    const slope = w.map((v, k) => Math.abs((w[k + 1] ?? v) - (w[k - 1] ?? v))); let top = 1e-3; for (const v of slope) top = Math.max(top, v);
    const calm = even(slope.map((v) => 1 - v / top), 12);
    return even(even(w.map((v, k) => 0.5 * Math.abs(v) + 0.5 * calm[k] * Math.abs(v) ** 0.6), 4), 4).map((v) => Math.min(1.35, Math.max(0.1, v * 1.35)));
  };
  const paint = () => {
    const d = Math.min(devicePixelRatio || 1, 2), W = el.clientWidth, H = el.clientHeight, w = Math.round(W * d), h = Math.round(H * d);
    if (!W || !past.length) return; // not on screen, or nothing to show yet
    const z = Math.min(1.4, Math.max(0.7, H / 348)); // drawn for a screen 348 px high
    for (const [c, x, y] of [[el, w, h], [light, w, h], ...small.map((m) => [m.c, Math.ceil(W * 2 / m.by / z), Math.ceil(H * 2 / m.by / z)])]) if (c.width !== x || c.height !== y) { c.width = x; c.height = y; }
    g.setTransform(d, 0, 0, d, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = gl ? '#000' : '#070505'; g.fillRect(0, 0, W, H); g.lineJoin = 'round';
    const now = past[past.length - 1].t;
    // one wire, as bright as `lit` says for its heat, in the red or the green channel
    const stroke = ({ w: a, h: b }, how, width, green, lit) => {
      const n = a.length - 1, p = g.createLinearGradient(0, 0, W, 0);
      for (let k = 0; k <= 60; k++) { const v = Math.min(1, lit(b[Math.round(k / 60 * n)]) / FULL); p.addColorStop(k / 60, gl ? `rgb(${green ? 0 : Math.round(v * 255)},${green ? Math.round(v * 255) : 0},0)` : `rgba(${how === 'lighten' ? '255,61,23' : '255,235,230'},${v})`); }
      g.globalCompositeOperation = gl ? how : 'source-over'; g.strokeStyle = p; g.lineWidth = width * z; g.beginPath();
      for (let k = 0; k <= n; k++) g.lineTo(k / n * W, H / 2 - a[k] * H * 0.29);
      g.stroke();
    };
    const was = Array.from({ length: 8 }, (_, i) => then(now - i * MS)), still = past.length === 1;
    if (!still) for (let i = 7; i > 0; i--) stroke(was[i], 'lighten', 2.5, false, (v) => v * 0.55 * 0.72 ** (i - 1));
    if (gl) for (let i = 5; i >= 0; i--) stroke(was[i], 'lighter', 6.5, true, (v) => v * 0.5 * 0.62 ** i);
    if (!gl) stroke(was[0], 'lighten', 6.5, false, (v) => v);
    stroke(was[0], gl ? 'lighten' : 'lighter', 2.5, false, (v) => 0.3 + v * 1.1);
    if (gl) stroke(was[0], 'lighter', 6.5, false, (v) => v * 0.55);
    if (!gl) { el.getContext('2d').drawImage(light, 0, 0); return; }
    if (gl.isContextLost()) return;
    small.forEach(({ c }, k) => { const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(k ? small[k - 1].c : light, 0, 0, c.width, c.height); });
    [light, ...small.map((m) => m.c)].forEach((c, k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); });
    gl.uniform2f(at.s, W * 2 / z, H * 2 / z); gl.uniform1f(at.t, still ? 0 : now / 1000 % 600); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  if (gl) { el.addEventListener('webglcontextlost', (e) => e.preventDefault()); el.addEventListener('webglcontextrestored', () => { setup(); paint(); }); }
  return {
    paint, clear: () => { past = []; }, last: () => past.length ? past[past.length - 1].w : null,
    add: (w, t) => {
      const l = past[past.length - 1]; let h = heat(w);
      if (l) h = h.map((v, k) => v + (l.h[k] - v) * Math.exp((l.t - t) * (v > l.h[k] ? 0.0229 : 0.00348))); // hot at once, cold slowly
      past.push({ w, h, t }); while (past.length > 2 && past[1].t < t - KEEP) past.shift(); paint();
    },
  };
};

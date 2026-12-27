// The oscilloscope's picture, "long exposure" (owner, 27 Dec): a white-hot line, and behind it the ribbon of where the line just
// was. The light is added up on a hidden canvas (red channel: light, blue channel: grid); a small shader spreads the glow and
// turns light into colour: black, deep red, the page's red, pink, white. Never yellow. Without WebGL: the same lines, plain.
const longExposure = (el) => {
  const SHEETS = 22, STEP = 0.0045, MS = 12; // lines in the ribbon; how far each lies to the left (of the width) and back in time
  const gl = el.getContext('webgl', { alpha: false, antialias: false });
  const light = document.createElement('canvas'), g = light.getContext('2d'), small = [4, 14].map((by) => ({ by, c: document.createElement('canvas') }));
  let past = [], prog = null, at = {};
  const setup = () => {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;u.y=1.-u.y;gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 u;uniform sampler2D a,b,c;uniform vec2 s;
float blur(sampler2D t,vec2 px,float r){float v=0.,w=0.;for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){vec2 o=vec2(x,y);float k=exp(-dot(o,o)/(2.*r*r));v+=k*texture2D(t,u+o*px).r;w+=k;}return v/w;}
vec3 hot(float v){vec3 k=mix(vec3(0),vec3(70,8,3),clamp(v/.18,0.,1.));k=mix(k,vec3(200,34,12),clamp((v-.18)/.27,0.,1.));k=mix(k,vec3(255,61,23),clamp((v-.45)/.25,0.,1.));
k=mix(k,vec3(255,120,88),clamp((v-.7)/.3,0.,1.));k=mix(k,vec3(255,214,202),clamp((v-1.)/.35,0.,1.));return mix(k,vec3(255,250,248),clamp((v-1.35)/.35,0.,1.));}
void main(){vec4 l=texture2D(a,u);float v=1.6*(l.r+.38*blur(b,4./s,.6)+.32*blur(b,8./s,1.1)+.46*blur(c,14./s,1.8));
float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;vec3 k=hot(v+n*.012);
gl_FragColor=vec4((vec3(7,5,5)+k+l.b*255.*(1.-min(v,1.))+n*(3.+9.*min(v,1.)))/255.,1.);}`));
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    ['a', 'b', 'c'].forEach((n, k) => {
      gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.uniform1i(gl.getUniformLocation(prog, n), k);
      for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
      for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR);
    });
    at = { s: gl.getUniformLocation(prog, 's') };
  };
  if (gl) setup();
  // the line as it was `t` ms ago, between the two moments kept around it
  const then = (t) => {
    let k = past.length - 1; while (k > 0 && past[k].t > t) k--;
    const a = past[k], b = past[Math.min(k + 1, past.length - 1)], f = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0;
    return f ? a.w.map((v, i) => v + (b.w[i] - v) * f) : a.w;
  };
  const paint = () => {
    const d = Math.min(devicePixelRatio || 1, 2), W = el.clientWidth, H = el.clientHeight, w = Math.round(W * d), h = Math.round(H * d);
    if (!W || !past.length) return; // not on screen, or nothing to show yet
    for (const [c, x, y] of [[el, w, h], [light, w, h], ...small.map((m) => [m.c, Math.ceil(W / m.by * 2), Math.ceil(H / m.by * 2)])]) if (c.width !== x || c.height !== y) { c.width = x; c.height = y; }
    g.setTransform(d, 0, 0, d, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round';
    // the grid: ten by eight fields
    const gh = Math.round(H * 0.82), y0 = Math.round((H - gh) / 2), line = (a, x, y, lw, lh) => { g.fillStyle = `rgba(${gl ? '0,0,255' : '255,255,255'},${a})`; g.fillRect(Math.round(x), Math.round(y), lw, lh); };
    for (let k = 0; k <= 10; k++) line(k === 5 ? 0.08 : 0.035, 8 + k * (W - 17) / 10, y0, 1, gh);
    for (let k = 0; k <= 8; k++) line(k === 4 ? 0.08 : 0.035, 8, y0 + k * (gh - 1) / 8, W - 16, 1);
    const now = past[past.length - 1].t;
    // on a narrow screen the lines lie closer together, so each gives less light
    g.lineWidth = 1.6; if (!gl) g.globalCompositeOperation = 'source-over';
    for (let i = SHEETS - 1; i >= 0; i--) {
      const v = then(now - i * MS), n = v.length - 1, s = H * 0.33 * (1 - 0.028 * i), x0 = -i * STEP * W;
      g.strokeStyle = gl ? '#f00' : i ? '#ff3d17' : '#fff'; g.globalAlpha = (i ? 0.4 * (1 - i / 26) * Math.min(1, W / 505) : 1) / (gl ? 1.6 : 1); g.beginPath();
      for (let k = 0; k <= n; k++) g.lineTo(x0 + k / n * W, H / 2 - v[k] * s);
      if (x0) g.lineTo(W + 2, H / 2 - v[n] * s); // each line runs on to the right edge
      g.stroke();
    }
    if (!gl) {
      const o = el.getContext('2d'); o.globalCompositeOperation = 'source-over'; o.drawImage(light, 0, 0); return;
    }
    if (gl.isContextLost()) return;
    small.forEach(({ c }, k) => { const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(k ? small[k - 1].c : light, 0, 0, c.width, c.height); });
    [light, ...small.map((m) => m.c)].forEach((c, k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); });
    gl.uniform2f(at.s, W * 2, H * 2); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  if (gl) { el.addEventListener('webglcontextlost', (e) => e.preventDefault()); el.addEventListener('webglcontextrestored', () => { setup(); paint(); }); }
  return {
    paint, clear: () => { past = []; }, last: () => past.length ? past[past.length - 1].w : null,
    add: (w, t) => { past.push({ w, t }); while (past.length > 2 && past[1].t < t - SHEETS * MS) past.shift(); paint(); },
  };
};

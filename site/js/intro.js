/* The loading screen. Every star on the site (one per 1,000 visits) flies in and gathers into
   the logo. When the page is ready the logo flies up to its place in the menu and the stars
   rush outwards past the viewer. Intro.play() returns false when there is nothing to play. */
(() => {
  const root = document.documentElement, box = document.getElementById('intro');
  const api = window.Intro = { on: false, play: () => false };
  if (!box || !window.ASTRON_MASK || !root.classList.contains('loading')) return;
  const canvas = box.querySelector('canvas'), logo = box.querySelector('img'), note = box.querySelector('p'), num = box.querySelector('b');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return;

  const SPREAD = .9, FLY = .85, FORMED = 1.5, HOLD = 2.15, LEAVE = 1.15; // seconds
  // Each star is two points: its head, and a tail that is a moment behind. Drawn as a line they
  // make a streak while the star is moving and nothing once it has stopped.
  const VERT = `
attribute vec2 aTarget; attribute vec3 aSeed; attribute float aEnd;
uniform vec2 uRes, uC; uniform float uT, uRel, uS, uFar, uDpr, uDim; uniform mediump float uPass;
varying float vA; varying float vT;
vec2 place(float t, out float a, out float r){
  a = clamp((t-aSeed.x*${SPREAD.toFixed(2)})/${FLY.toFixed(2)}, 0., 1.);
  float e = 1.-pow(1.-a, 3.);
  vec2 tg = aTarget*uS;
  float ang = atan(tg.y, tg.x)+(1.-e)*(1.-e)*(2.2+aSeed.y*1.6);
  vec2 p = vec2(cos(ang), sin(ang))*mix(uFar*(.75+.7*aSeed.z), length(tg), e);
  r = clamp((t-uRel)/${LEAVE.toFixed(2)}, 0., 1.);
  float pull = sin(clamp(r/.26, 0., 1.)*3.14159), k = pow(max(r-.14, 0.)/.86, 2.6);
  vec2 dir = normalize(tg+(aSeed.yz-.5)*uS*.85+vec2(.001));
  return uC+p*(1.-.14*pull)+dir*k*uFar*(.7+1.9*aSeed.z);
}
void main(){
  float a, r; vec2 p = place(uT-aEnd*.05, a, r);
  float tw = .72+.28*sin(uT*(2.+aSeed.y*5.)+aSeed.z*90.);
  float alpha = smoothstep(0., .12, a)*(1.-smoothstep(.5, 1., r))*tw;
  vT = aSeed.z; gl_PointSize = 1.;
  if(uPass<.5) vA = alpha*(1.-aEnd)*.6;
  else {
    vA = alpha*mix(1., uDim, step(.999, a)*step(r, .001));
    if(aEnd>.5) p = vec2(-9999.);
    float s = (1.15+1.5*aSeed.z*aSeed.z)*(1.+2.6*r*r); if(fract(aSeed.y*37.)>.985) s *= 2.1;
    gl_PointSize = max(s*uDpr*clamp(uS/560., .62, 1.), 1.2);
  }
  gl_Position = vec4(p.x/uRes.x*2.-1., 1.-p.y/uRes.y*2., 0., 1.);
}`;
  const FRAG = `
precision mediump float; varying float vA; varying float vT; uniform mediump float uPass;
void main(){
  float a = vA; if(uPass>.5) a *= smoothstep(1., .2, length(gl_PointCoord-.5)*2.);
  vec3 c = mix(vec3(.38,.74,1.), vec3(.95,.985,1.), smoothstep(.35, 1., vT));
  gl_FragColor = vec4(c*a, a);
}`;
  const compile = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog); gl.useProgram(prog);
  const u = {};
  for (const n of ['uRes', 'uC', 'uT', 'uRel', 'uS', 'uFar', 'uDpr', 'uDim', 'uPass']) u[n] = gl.getUniformLocation(prog, n);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);

  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // Where each star ends up: a point picked from the solid parts of the logo. The logo's shape
  // comes from js/logo-mask.js, so this works wherever the page is opened from. x runs from -.5 to .5.
  const mask = window.ASTRON_MASK;
  function fromMask(n) {
    const raw = atob(mask.bits), solid = [];
    for (let i = 0; i < mask.w * mask.h; i++) if (raw.charCodeAt(i >> 3) & (128 >> (i & 7))) solid.push(i);
    const out = new Float32Array(n * 2);
    for (let k = 0; k < n; k++) {
      const i = solid[Math.floor(rnd() * solid.length)];
      out[k * 2] = (i % mask.w + rnd()) / mask.w - .5; out[k * 2 + 1] = (Math.floor(i / mask.w) + rnd() - mask.h / 2) / mask.w;
    }
    return out;
  }

  api.play = ({ count, ready, onRelease, onEnd }) => {
    if (!root.classList.contains('loading')) return false;
    api.on = true;
    const fmt = new Intl.NumberFormat('en-GB');
    let W = 1, H = 1, S = 1, n = 0, t = 0, last = 0, rel = 1e9, dim = 1, shown = -1;
    let loaded = false, skip = false, shape = false, done = false, frozen = null;
    Promise.resolve(ready).then(() => { loaded = true; }, () => { loaded = true; });

    function layout() {
      W = innerWidth; H = innerHeight;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      S = Math.min(W * .74, 620);
      const tall = S * (shape ? logo.naturalHeight / logo.naturalWidth : mask.h / mask.w);
      if (rel > 1e8) { logo.style.left = (W - S) / 2 + 'px'; logo.style.top = H * .45 - tall / 2 + 'px'; logo.style.width = S + 'px'; }
      note.style.top = H * .45 + tall / 2 + 26 + 'px';
      gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uC, W / 2, H * .45);
      gl.uniform1f(u.uS, S); gl.uniform1f(u.uFar, Math.hypot(W, H) * .62); gl.uniform1f(u.uDpr, dpr);
    }
    function paint() {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(u.uT, t); gl.uniform1f(u.uRel, frozen > HOLD ? HOLD : rel); gl.uniform1f(u.uDim, dim);
      gl.uniform1f(u.uPass, 0); gl.drawArrays(gl.LINES, 0, n * 2);
      gl.uniform1f(u.uPass, 1); gl.drawArrays(gl.POINTS, 0, n * 2);
      const got = clamp((t - .42) / .95, 0, 1), now = Math.round(count * got);
      if (now !== shown) { shown = now; num.textContent = fmt.format(now); box.style.setProperty('--load', got.toFixed(3)); }
      if (t > FORMED) box.classList.add('formed');
    }
    function release() {
      rel = t;
      root.classList.remove('locked');
      box.classList.add('formed', 'out');
      onRelease && onRelease();
      const to = document.querySelector('.nav-logo img');
      if (shape && to) { // the logo flies to where the menu's own copy of it sits
        const a = logo.getBoundingClientRect(), b = to.getBoundingClientRect();
        logo.style.transform = `translate(${b.left - a.left}px,${b.top - a.top}px) scale(${b.width / a.width})`;
      }
    }
    function finish() {
      if (done) return;
      done = true; api.on = false;
      if (rel > 1e8) { root.classList.remove('locked'); onRelease && onRelease(); }
      removeEventListener('resize', layout);
      wake.forEach(type => removeEventListener(type, hurry));
      root.classList.remove('loading');
      box.remove();
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      onEnd && onEnd();
    }
    function frame(at) {
      if (done) return;
      try {
        const dt = Math.min((at - (last || at)) / 1000, .1); last = at;
        if (frozen === null) t += dt; else t = frozen;
        if (rel > 1e8 && frozen === null && (skip || t >= HOLD && (loaded || t > 6))) release();
        dim += ((t > FORMED ? .55 : 1) - dim) * Math.min(1, dt * 5);
        paint();
        if (t - rel > LEAVE + .05) return finish();
        requestAnimationFrame(frame);
      } catch (e) { console.error(e); finish(); }
    }
    // any press, key or scroll skips straight to the page
    const wake = ['pointerdown', 'keydown', 'wheel', 'touchstart'], hurry = () => { skip = true; };
    wake.forEach(type => addEventListener(type, hurry, { passive: true }));
    api.skip = hurry;
    api.freeze = at => { frozen = at; }; // holds one moment still, for checking how it looks (past HOLD, the stars leave)

    function start(points) {
      n = points.length / 2;
      const data = new Float32Array(n * 12);
      for (let i = 0, o = 0; i < n; i++) {
        const x = points[i * 2], y = points[i * 2 + 1];
        // the logo is written from left to right, a little raggedly
        const s = [clamp(.62 * (x + .5) + .38 * rnd(), 0, 1), rnd(), rnd()];
        for (let end = 0; end < 2; end++, o += 6) data.set([x, y, s[0], s[1], s[2], end], o);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      [['aTarget', 2, 0], ['aSeed', 3, 8], ['aEnd', 1, 20]].forEach(([name, size, off]) => {
        const l = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 24, off);
      });
      layout();
      addEventListener('resize', layout);
      requestAnimationFrame(frame);
    }
    const begin = () => {
      try {
        shape = logo.naturalWidth > 0; // without the picture the stars still make the logo, they just have nothing to settle on
        if (!shape) logo.hidden = true;
        start(fromMask(count));
      } catch (e) { console.error(e); finish(); }
    };
    logo.decode ? logo.decode().then(begin, begin) : begin();
    return true;
  };
})();

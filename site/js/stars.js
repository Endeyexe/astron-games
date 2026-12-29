/* One star per 1,000 visits. The stars sit either in one spiral galaxy or in one disc per
   game; every disc has the same density, so its area is proportional to its visits. */
(() => {
  const PER = 1000, TILT = window.Space.TILT, GOLDEN = Math.PI * (3 - Math.sqrt(5));
  const api = window.Stars = { ok: false, counts: [], layout: () => [], draw() {}, resize() {} };
  const { games } = window.ASTRON, stats = window.ASTRON_STATS.games;
  api.counts = games.map(g => Math.round(stats[g.universe].visits / PER));
  const total = api.counts.reduce((a, b) => a + b, 0);

  // Disc centres and radii in CSS pixels for a field of w by h.
  api.layout = (w, h) => {
    const root = api.counts.map(Math.sqrt), out = [];
    if (w >= 820) {
      const inner = Math.min(1240, w * .91), left = (w - inner) / 2;
      const R = Math.min(h * .4, inner * .19), c = R / root[0], y = h * .43;
      out.push({ x: left + R, y, r: R, label: y + R + 18 });
      const start = left + 2 * R + inner * .05, step = (left + inner - start) / 4;
      for (let i = 1; i < 5; i++) out.push({ x: start + step * (i - .5), y, r: root[i] * c, label: y + root[1] * c + 18 });
    } else {
      const R = Math.min(w * .42, h * .23), c = R / root[0];
      out.push({ x: w / 2, y: R + 8, r: R, label: 2 * R + 24 });
      for (let i = 1; i < 5; i++) {
        const row = i > 2 ? 1 : 0, cy = 2 * R + 92 + root[1] * c + row * (2 * root[1] * c + 84);
        out.push({ x: w * (i % 2 ? .27 : .73), y: cy, r: root[i] * c, label: cy + root[1] * c + 12 });
      }
    }
    return out;
  };

  const canvas = document.getElementById('stars');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return;

  const VERT = `
attribute vec3 aGalaxy; attribute vec2 aDisc; attribute vec2 aInfo;
uniform vec2 uRes, uMouse; uniform vec3 uDiscs[5]; uniform float uTime, uMix, uDpr, uSize, uHover, uSpread, uIn;
varying float vA; varying float vT;
void main(){
  int g = int(aInfo.x+.5); vec3 d = uDiscs[0];
  if(g==1) d=uDiscs[1]; else if(g==2) d=uDiscs[2]; else if(g==3) d=uDiscs[3]; else if(g==4) d=uDiscs[4];
  // uIn runs 0 to 1 the first time the field is seen: the stars spiral in from far out, the centre first
  float born = clamp(uIn*1.7-aGalaxy.x*.7, 0., 1.); born = 1.-pow(1.-born, 3.);
  float an = aGalaxy.y + uTime*.10/(.25+aGalaxy.x) - (1.-born)*(1.-born)*2.8;
  vec2 gp = vec2(cos(an), sin(an)*.36)*aGalaxy.x*uSpread*mix(3.4,1.,born) + vec2(0.,aGalaxy.z*uSpread);
  gp = mat2(${Math.cos(TILT).toFixed(4)},${(-Math.sin(TILT)).toFixed(4)},${Math.sin(TILT).toFixed(4)},${Math.cos(TILT).toFixed(4)})*gp + uRes*.5;
  float t = uTime*(.05+.02*aInfo.x); vec2 dp = mat2(cos(t),sin(t),-sin(t),cos(t))*aDisc*d.z + d.xy;
  float m = clamp(uMix*1.7-aInfo.y*.7,0.,1.); m = m*m*(3.-2.*m);
  vec2 p = mix(gp,dp,m);
  vec2 away = dp-gp; p += vec2(-away.y,away.x)*sin(m*3.1416)*.22;
  vec2 k = p-uMouse; float q = dot(k,k);
  p += k/sqrt(q+1.)*exp(-q/5200.)*46.;
  float tw = .5+.5*sin(uTime*(.7+aInfo.y*2.2)+aInfo.y*200.);
  float on = uHover<-.5 ? 1. : mix(.22,1.25,1.-step(.5,abs(uHover-aInfo.x)));
  vA = (.42+.58*tw)*on*smoothstep(0.,.35,born); vT = aInfo.y;
  float s = uSize*(.75+.6*aInfo.y*aInfo.y); if(aInfo.y>.985) s*=2.4;
  gl_PointSize = max(s*uDpr,1.5);
  gl_Position = vec4(p.x/uRes.x*2.-1., 1.-p.y/uRes.y*2., 0., 1.);
}`;
  const FRAG = `
precision mediump float; varying float vA; varying float vT;
void main(){ float d = length(gl_PointCoord-.5)*2.; float a = smoothstep(1.,.25,d)*vA;
  vec3 c = mix(vec3(.38,.74,1.), vec3(.95,.985,1.), smoothstep(.45,1.,vT)); gl_FragColor = vec4(c*a,a); }`;
  const compile = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog); gl.useProgram(prog);

  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const data = new Float32Array(total * 7); let o = 0;
  api.counts.forEach((n, g) => {
    for (let i = 0; i < n; i++) {
      const rad = .04 + .96 * Math.pow(rnd(), .72), arm = rnd() < .5 ? 0 : Math.PI;
      const spread = (rnd() + rnd() + rnd() - 1.5) * (1.25 - .55 * rad);
      const angle = arm - Math.log(rad + .06) * 2.5 + spread;
      const lift = (rnd() + rnd() - 1) * .07 * (1.1 - rad);
      const dr = Math.sqrt((i + .5) / n), da = i * GOLDEN;
      data.set([rad, angle, lift, Math.cos(da) * dr, Math.sin(da) * dr, g, rnd()], o); o += 7;
    }
  });
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  [['aGalaxy', 3, 0], ['aDisc', 2, 12], ['aInfo', 2, 20]].forEach(([n, size, off]) => {
    const l = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 28, off);
  });
  const u = {};
  for (const n of ['uRes', 'uMouse', 'uDiscs', 'uTime', 'uMix', 'uDpr', 'uSize', 'uHover', 'uSpread', 'uIn']) u[n] = gl.getUniformLocation(prog, n);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);

  let W = 1, H = 1, dpr = 1, discs = [];
  api.resize = (w, h) => {
    W = w; H = h; dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    discs = api.layout(W, H);
  };
  api.draw = s => {
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uMouse, s.mx, s.my);
    gl.uniform3fv(u.uDiscs, discs.flatMap(d => [d.x, d.y, d.r]));
    gl.uniform1f(u.uTime, s.time); gl.uniform1f(u.uMix, s.mix); gl.uniform1f(u.uDpr, dpr);
    gl.uniform1f(u.uSize, Math.max(discs[0].r / Math.sqrt(api.counts[0]) * 1.08, 1.6));
    gl.uniform1f(u.uHover, s.hover); gl.uniform1f(u.uSpread, Math.min(W * .47, H * 1.02)); gl.uniform1f(u.uIn, s.birth);
    gl.drawArrays(gl.POINTS, 0, total);
  };
  api.ok = true;
})();

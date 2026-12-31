/* The backdrop: a sky of stars and a ringed planet, drawn in a single fragment shader. A steady sun
   keeps the planet lit; the four-point star that follows the pointer adds its own light on top.
   Below the top of the page the sky fills in (deep): more stars in three layers, and lit clouds of gas.
   Space.draw(state) takes positions in CSS pixels, y measured down from the top. */
(() => {
  const TILT = 18.5 * Math.PI / 180; // the angle of the ring in the Astron logo
  const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uScale, uTime, uK, uGlint, uFade, uDrift, uBig, uKey, uSky, uWarp, uDeep, uFront;
uniform vec4 uPlanet; uniform vec3 uStar; uniform vec2 uPulse;
const float CA = ${Math.cos(TILT).toFixed(5)}, SA = ${Math.sin(TILT).toFixed(5)};
const vec3 DEEP = vec3(.075,.185,.30), ICE = vec3(.70,.88,1.);
const vec3 KEY = vec3(-.551,.451,.702); const vec2 KEYXY = vec2(-.774,.633); // the steady sun, up and to the left

float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
// stretch pulls each star into a vertical streak, for when the page is being scrolled quickly
float specks(vec2 p, float cell, float keep, float stretch){
  vec2 g=floor(p/cell), f=fract(p/cell)-.5; float h=hash(g);
  if(h<keep) return 0.;
  vec2 o=(vec2(hash(g+7.1),hash(g+3.7))-.5)*.7, v=(f-o)*cell; v.y/=stretch; float d=length(v), b=(h-keep)/(1.-keep);
  return smoothstep(1.5,0.,d)*(.25+.75*b)*(.72+.28*sin(uTime*(.6+b*1.8)+h*90.));
}
// A star of the deeper sky, the one that fills in below the top of the page: its own size, a tint
// somewhere between ice blue and warm white, and a slow twinkle. With points on, the brightest ones
// get the four thin points of the star in the logo.
vec3 fleck(vec2 p, float cell, float keep, float size, float stretch, float points){
  vec2 g=floor(p/cell), f=fract(p/cell)-.5; float h=hash(g);
  if(h<keep) return vec3(0.);
  float b=(h-keep)/(1.-keep), tw=.56+.44*sin(uTime*(.5+b*2.1)+h*90.);
  vec2 o=(vec2(hash(g+7.1),hash(g+3.7))-.5)*.7, v=(f-o)*cell; v.y/=stretch;
  float d=length(v), s=size*(.7+.45*b), light=smoothstep(s,0.,d);
  if(points>0.){ vec2 a=abs(v);
    light += exp(-d/(s*1.7))*.22 + (exp(-a.y*1.9-a.x*.2)+exp(-a.x*1.9-a.y*.2))*smoothstep(.4,.9,b)*.55; }
  vec3 tint=mix(vec3(.60,.80,1.),vec3(1.,.94,.86),smoothstep(.55,.95,hash(g+1.3)));
  return tint*light*(.22+.78*b*b)*tw;
}

void main(){
  vec2 p = gl_FragCoord.xy/uScale;
  float r = uPlanet.z;
  vec2 q = (p-uPlanet.xy)/r;
  float R = length(q), sz = sqrt(max(1.-R*R,0.));
  float inside = 1.-smoothstep(1.-1.2/r, 1.+1.2/r, R);
  vec3 S = vec3((uStar.xy-uPlanet.xy)/r, uStar.z);
  vec2 e = (p-uStar.xy)/900.; float le = length(e);

  // empty space, with gas that only shows where the star lights it
  vec2 f = p/900.;
  float gas = fbm(f*2.3 + .9*fbm(f*1.6+uTime*.012) - vec2(0.,uDrift*.25));
  vec3 col = vec3(.0035,.0055,.0075);
  col += DEEP*gas*gas*1.15*exp(-le*2.7)*uFade;
  vec2 dir = e/max(le,1e-4);
  col += DEEP*smoothstep(.42,1.,noise(dir*4.5+vec2(uTime*.06,-uTime*.045)))*exp(-le*3.4)*.16*uFade*uGlint;
  // Every layer of stars slides up with the page as it is scrolled, the far ones slowly and the near ones faster.
  col += ICE*(specks(p-vec2(0.,uDrift*60.),46.,.88,1.+uWarp*1.3)*.13 + specks(p*1.01+vec2(40.,-uDrift*140.),130.,.80,1.+uWarp*3.)*.34)*uSky;
  // The deeper sky: fine dust, a middle layer and a few bright stars, all drifting sideways on their own,
  // over clouds of gas that are faintly lit all the time.
  if(uDeep>.003){
    col += (fleck(p+vec2(uTime*1.1,-uDrift*38.),27.,.62,1.3,1.+uWarp*.9,0.)*.3
          + fleck(p*1.003+vec2(13.+uTime*2.6,-uDrift*105.),66.,.66,1.6,1.+uWarp*2.2,0.)*.62
          + fleck(p+vec2(71.+uTime*5.,-uDrift*230.),190.,.62,2.4,1.+uWarp*1.6,1.)*1.)*uSky*uDeep;
    col += mix(DEEP,vec3(.10,.11,.30),.5*noise(f*.9+5.))*smoothstep(.40,.80,gas)*.5*uSky*uDeep;
  }

  // ring, lying in a plane through the planet
  vec2 w = vec2(CA*q.x+SA*q.y, (CA*q.y-SA*q.x)/uK);
  float rr = length(w);
  vec3 P = vec3(q, -w.y*sqrt(1.-uK*uK)), ringCol = vec3(0.); float ringA = 0.;
  if(uPlanet.w>.002 && rr>1.3 && rr<2.5){
    float edge = smoothstep(1.34,1.46,rr)*smoothstep(2.42,2.26,rr);
    float b = (.3+.7*noise(vec2(rr*19.,3.)))*(.55+.45*noise(vec2(rr*88.,9.)));
    b *= 1.-.9*smoothstep(.045,.012,abs(rr-1.95));
    vec3 D = S-P; float dist=length(D), tca=dot(-P,D/dist), shade=1.;
    if(tca>0. && tca<dist) shade = smoothstep(.86,1.08,sqrt(max(dot(P,P)-tca*tca,0.)));
    float li = shade*.8/(.42+dist*dist*.62);
    float kt = dot(-P,KEY), ks = kt>0. ? smoothstep(.9,1.1,sqrt(max(dot(P,P)-kt*kt,0.))) : 1.;
    li += ks*.46*uKey;
    float wave = (dist-uPulse.x)*4.5; li += uPulse.y*exp(-wave*wave)*.9;
    float ang = atan(w.y,w.x)+uTime*.05/rr;
    vec2 cell = vec2(ang*95., rr*64.); float h = hash(floor(cell));
    float dust = step(.955,h)*smoothstep(.5,.05,length(fract(cell)-.5))*(.5+.5*sin(uTime*2.+h*400.));
    ringCol = (DEEP*(.05+1.1*li) + ICE*li*li*.42)*b + ICE*dust*(.05+li*.8);
    ringA = clamp(b*(.35+li*.8)+dust*.5,0.,.94)*edge*uPlanet.w*uFade*mix(1., smoothstep(uRes.x*.5,uRes.x*.7,p.x), step(761.,uRes.x));
  }
  col = mix(col, ringCol, ringA*step(P.z,0.));

  // planet
  float m = length(S.xy), px = length(p-uStar.xy);
  float lit = mix(smoothstep(-.45,1.,dot(q/max(R,1e-4), S.xy/max(m,1e-4))), 1., smoothstep(1.45,.35,m));
  lit *= (.16+.95*exp(-px/(uRes.y*.62)))*uFade;
  lit = max(lit, smoothstep(-.45,.9,dot(q/max(R,1e-4),KEYXY))*.8*uKey*uFade);
  if(inside>0.){
    vec3 n = vec3(q,sz), L = S-n; float d2 = dot(L,L), diff = max(dot(n,L/sqrt(d2)),0.);
    vec2 lat = vec2(CA*q.x+SA*q.y, CA*q.y-SA*q.x);
    vec2 uv = vec2(lat.x/(.35+sz)*.9+uTime*.02, lat.y*5.);
    float bands = fbm(uv+fbm(uv*1.7)*1.1);
    vec3 body = DEEP*(.12+1.75*bands*bands)*diff*2.2/(.55+d2*.42)*uFade + ICE*pow(diff,3.)*.22/(.5+d2)*uFade;
    float kd = smoothstep(-.12,1.,dot(n,KEY));
    body += (DEEP*(.14+1.75*bands*bands)*kd*1.7 + ICE*pow(kd,6.)*.05)*uKey*uFade;
    float rim = pow(1.-sz,3.2);
    body += (DEEP*1.3+ICE*rim*.9)*rim*lit*.95;
    col = mix(col, vec3(.002,.003,.0045)+body, inside*smoothstep(0.,.12,uFade));
  }
  float reach = clamp(r*.085, 8., 46.);
  col += (DEEP*1.5+ICE*.5)*exp(-max(R-1.,0.)*r/reach)*(1.-inside)*lit*.5;
  col += ICE*exp(-max(R-1.,0.)*r/(reach*.16))*(1.-inside)*lit*.55;

  col = mix(col, ringCol, ringA*step(0.,P.z));

  // the star from the logo: four concave points
  e /= uBig; le /= uBig; vec2 a = abs(e);
  float body4 = smoothstep(0.,.42,1.-(sqrt(a.x/.085)+sqrt(a.y/.125)));
  float halo = .0009/(le*le+.0011)*.55 + exp(-le*5.5)*.07;
  float lines = .0007/(a.x+.0007)*exp(-a.y*11.)*.16 + .0007/(a.y+.0007)*exp(-a.x*9.)*.2;
  // At the top of the page (uFront) the star is always drawn over the planet, and its depth only decides
  // which side of the planet it lights. At the foot of the page it still rises from behind the horizon.
  float seen = max(uFront, mix(1.-inside, 1., smoothstep(-.1,.1,S.z)));
  col += (vec3(1.)*body4*2.2 + mix(ICE,vec3(1.),.35)*(halo+lines))*seen*uGlint;

  col = 1.-exp(-col*1.3);
  col += (hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)/190.;
  gl_FragColor = vec4(col,1.);
}`;
  const canvas = document.getElementById('space');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  const api = window.Space = { ok: false, TILT, draw() {}, resize() {} };
  if (!gl) return;

  const compile = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}');
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'a');
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = {};
  for (const n of ['uRes', 'uScale', 'uTime', 'uK', 'uGlint', 'uFade', 'uDrift', 'uBig', 'uKey', 'uSky', 'uWarp', 'uDeep', 'uFront', 'uPlanet', 'uStar', 'uPulse']) u[n] = gl.getUniformLocation(prog, n);

  let W = 1, H = 1, quality = 1, scale = 1, slow = 0;
  api.resize = () => {
    W = innerWidth; H = innerHeight;
    scale = Math.min(devicePixelRatio || 1, 1.6) * quality;
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  // Drop resolution on machines that cannot hold a smooth frame rate.
  api.pace = ms => {
    if (ms > 200) return;
    slow = Math.max(0, slow + (ms > 40 ? 1 : -1.5)); // 33 ms is a browser capped at 30 frames a second, which is fine
    if (slow > 45 && quality > .7) { quality *= .84; slow = 0; api.resize(); }
  };
  api.draw = s => {
    gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uScale, scale); gl.uniform1f(u.uTime, s.time);
    gl.uniform1f(u.uK, s.k); gl.uniform1f(u.uGlint, s.glint); gl.uniform1f(u.uFade, s.fade); gl.uniform1f(u.uDrift, s.drift); gl.uniform1f(u.uBig, s.big); gl.uniform1f(u.uKey, s.key); gl.uniform1f(u.uSky, s.sky); gl.uniform1f(u.uWarp, s.warp); gl.uniform1f(u.uDeep, s.deep || 0); gl.uniform1f(u.uFront, s.front || 0);
    gl.uniform4f(u.uPlanet, s.x, H - s.y, s.r, s.ring);
    gl.uniform3f(u.uStar, s.sx, H - s.sy, s.sz);
    gl.uniform2f(u.uPulse, s.pulseAt, s.pulse);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  api.ok = true;
  api.resize();
})();

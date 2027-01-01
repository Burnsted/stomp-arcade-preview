/**
 * Makes the Firefly Night glass jar by tracing light through a real jar shape: thick glass, a
 * window's reflection, a cork, garden twine and moss. All original.
 *   node scripts/firefly-jar.mjs     (needs Playwright with Chrome; CHROME=path to use another one)
 * Writes assets/firefly/jar-back, jar-front, jar-glow (.webp, 660 x 810) and small ones (-s, 132 x 162).
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const FRAG = `precision highp float;
uniform vec2 size; uniform int layer;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+7.1;a*=.5;}return s;}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float box(vec2 p,vec2 c,vec2 h,float r){vec2 q=abs(p-c)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float outer(vec2 q){
  float body=box(q,vec2(0.,.80),vec2(.98,.80),.17); body=max(body,length(vec2(max(q.x-.60,0.),max(q.y-1.24,0.)))-.38+min(0.,0.));
  float neck=box(q,vec2(0.,1.75),vec2(.615,.33),.02);
  float d=smin(body,neck,.17);
  d=smin(d,length((q-vec2(.625,2.045))*vec2(1.,.9))-.062,.035);
  d=smin(d,length(q-vec2(.615,1.87))-.028,.03);
  return d;}
float glass(vec3 p){vec2 q=vec2(length(p.xz),p.y);float d=outer(q);float in_=max(d+.052,.135+.05*smoothstep(.2,.95,q.x)*0.-q.y+.05*exp(-q.x*q.x*5.));
  in_=min(in_,max(q.x-.555,1.7-q.y));return max(d,-in_);}
float cork(vec3 p){float r=length(p.xz);float y=p.y;float R=mix(.545,.615,clamp((y-1.95)/.5,0.,1.));return max(box(vec2(r,y),vec2(0.,2.14),vec2(R,.21),.035),-1.)+.014*(fbm(p*13.)-.5);}
float seg(vec3 p,vec3 a,vec3 b){vec3 q=p-a,c=b-a;return length(q-c*clamp(dot(q,c)/dot(c,c),0.,1.));}
vec3 bz(vec3 a,vec3 b,vec3 c,vec3 d,float t){float s=1.-t;return s*s*s*a+3.*s*s*t*b+3.*s*t*t*c+t*t*t*d;}
float loopy(vec3 p,vec3 a,vec3 b,vec3 c,vec3 d,out float along){float m=9.;vec3 o=a;along=0.;for(int i=1;i<=10;i++){float t=float(i)/10.;vec3 n=bz(a,b,c,d,t);vec3 q=p-o,c=n-o;float w=clamp(dot(q,c)/dot(c,c),0.,1.);float e=length(q-c*w);if(e<m){m=e;along=t-.1+.1*w+.012*dot(q-c*w,vec3(.6,1.,-.6))/.033;}o=n;}return m;}
float twine(vec3 p,out float al){ al=0.;float m=9.;float an=atan(p.x,p.z),r=length(p.xz);
  for(int i=0;i<3;i++){float y=1.775-float(i)*.062+.012*sin(an*1.+float(i)*2.);float e=length(vec2(r-.655,p.y-y))-.034;if(e<m){m=e;al=an*13.+float(i)*.37+(p.y-y)*9.;}}
  if(p.z>.3){float t;vec3 k=vec3(.03,1.72,.70);
  float e=loopy(p,k,k+vec3(-.30,.34,.16),k+vec3(-.80,.02,.10),k,t)-.033;if(e<m){m=e;al=t*21.;}
  e=loopy(p,k,k+vec3(.30,.32,.16),k+vec3(.78,-.04,.10),k,t)-.033;if(e<m){m=e;al=t*21.;}
  e=loopy(p,k,k+vec3(-.06,-.20,.12),k+vec3(-.26,-.25,.40),k+vec3(-.27,-.58,.36),t)-.031;if(e<m){m=e;al=t*13.;}
  e=loopy(p,k,k+vec3(.08,-.18,.12),k+vec3(.16,-.32,.40),k+vec3(.31,-.50,.38),t)-.031;if(e<m){m=e;al=t*13.;}
  e=length((p-k-vec3(0.,0.,.03))*vec3(1.,1.15,1.))-.062;if(e<m){m=e;al=p.x*22.+p.y*14.;}}
  return m-.005*sin(al*6.283)+.004*(noise(p*60.)-.5);}
vec3 env(vec3 d){
  vec3 c=vec3(.10,.13,.17)+vec3(.42,.52,.62)*smoothstep(-.1,1.,d.y)+vec3(.10,.13,.05)*smoothstep(.1,-.8,d.y);
  vec2 w=vec2(atan(d.x,d.z),d.y);                                        // a tall window up on the left
  vec2 a=smoothstep(vec2(.30,.42),vec2(.24,.36),abs(w-vec2(-1.12,.28)));float win=a.x*a.y;
  win*=1.-.75*smoothstep(.030,.018,abs(w.x+1.12))-.75*smoothstep(.030,.018,abs(w.y-.34))*step(.03,abs(w.x+1.12));
  c+=vec3(7.5,7.7,7.6)*win;
  a=smoothstep(vec2(.10,.62),vec2(.04,.50),abs(w-vec2(1.42,.16)));c+=vec3(4.6,4.9,5.2)*a.x*a.y;   // a soft strip on the right
  c+=vec3(1.4,1.1,.6)*smoothstep(.22,.0,length(w-vec2(2.5,.5)));
  return c;}
vec3 nG(vec3 p){vec2 e=vec2(.0015,0.);return normalize(vec3(glass(p+e.xyy)-glass(p-e.xyy),glass(p+e.yxy)-glass(p-e.yxy),glass(p+e.yyx)-glass(p-e.yyx)));}
float sol(vec3 p,out float al,out float id){float a;float t=twine(p,a),c=cork(p);al=a;id=t<c?1.:0.;return min(t,c);}
void main(){
  vec2 u=vec2(gl_FragCoord.x/size.x*220.,270.-gl_FragCoord.y/size.y*270.);
  float tl=.17;vec3 f=vec3(0.,-sin(tl),-cos(tl)),up=vec3(0.,cos(tl),-sin(tl)),rt=vec3(1.,0.,0.);
  float S=89.;vec3 ro=rt*((u.x-110.)/S)+up*((241.-u.y)/S)-f*4.;
  // cork and twine first
  float ts=99.,al=0.,id=0.;{float t=2.2;for(int i=0;i<150;i++){vec3 p=ro+f*t;float a,b;float d=p.y<.9?.5:sol(p,a,b);if(p.y<.9&&u.y>200.)break;if(d<.0015){ts=t;al=a;id=b;break;}t+=d*.75;if(t>6.)break;}}
  vec3 L=normalize(vec3(-.62,.70,.62));vec3 sc=vec3(0.);float sa=0.;
  if(ts<90.){vec3 p=ro+f*ts;vec2 e=vec2(.002,0.);float a,b;vec3 n=normalize(vec3(sol(p+e.xyy,a,b)-sol(p-e.xyy,a,b),sol(p+e.yxy,a,b)-sol(p-e.yxy,a,b),sol(p+e.yyx,a,b)-sol(p-e.yyx,a,b)));
    float df=max(dot(n,L),0.),sk=.5+.5*n.y;float sh=1.;{float t=.05;for(int i=0;i<26;i++){float d=sol(p+L*t+n*.01,a,b);sh=min(sh,.5+9.*d/t*.5);t+=clamp(d,.015,.09);}}sh=clamp(sh,0.,1.);sh=smoothstep(.45,1.,sh);
    vec3 base; if(id>.5){float tw=.5+.5*sin(al*6.283);base=mix(vec3(.45,.27,.12),vec3(.80,.62,.38),tw*.75+.25*noise(p*70.));}
    else{float g=fbm(p*vec3(9.,11.,9.)),s=fbm(p*26.+3.),pit=smoothstep(.60,.72,fbm(p*vec3(15.,20.,15.)+9.));base=mix(vec3(.52,.32,.17),vec3(.83,.62,.38),smoothstep(.25,.75,g*.6+s*.4));base=mix(base,vec3(.26,.14,.07),pit*.85);base*=.92+.16*noise(p*90.);}
    float ao=id>.5?1.:mix(.35,1.,smoothstep(2.04,2.15,p.y));
    sc=base*(vec3(1.18,1.08,.92)*df*sh*1.05+vec3(.30,.36,.46)*sk*.85+vec3(.22,.15,.07)*max(-n.y,0.)+vec3(.10))*ao;sc=pow(sc,vec3(.86));sa=1.;}
  // light through the glass: every wall it meets reflects a little, and thick glass tints
  float t=2.2,lenF=0.,lenB=0.;vec3 addF=vec3(0.),addB=vec3(0.);bool in0=glass(ro+f*t)<0.;int hits=0;
  for(int i=0;i<520;i++){vec3 p=ro+f*t;float d=glass(p);float st=max(abs(d)*.7,.0022);
    if(in0){if(p.z>0.)lenF+=st;else lenB+=st;}
    vec3 q=p+f*st;bool now=glass(q)<0.;
    if(now!=in0&&hits<12){hits++;vec3 h=p+f*st*.5;vec3 n=nG(h);n=normalize(n+.028*(vec3(noise(h*3.1),noise(h*3.1+5.),noise(h*3.1+9.))-.5));if(dot(n,f)>0.)n=-n;
      float c=clamp(-dot(n,f),0.,1.);float F=.045+.955*pow(1.-c,4.2);vec3 e=env(reflect(f,n));vec3 add=e*F*(now?1.:.55);
      if(t<ts){if(h.z>0.)addF+=add*1.45;else addB+=add*1.05;}
      in0=now;}
    t+=st;if(t>6.2)break;}
  vec2 q2=vec2(length((ro+f*t).xz),0.);
  float dF=1.-exp(-lenF*1.05),dB=1.-exp(-lenB*.75);
  vec4 o=vec4(0.);
  if(layer==0){float a=min(.62,dB*.55);o=vec4(vec3(.42,.58,.56)*a+addB,a);o.a=min(1.,o.a+max(o.r,max(o.g,o.b))*.8);}
  else if(layer==1){float edge=smoothstep(.18,.95,lenF);float a=min(.72,dF*.60);vec3 tint=mix(vec3(.62,.78,.76),vec3(.09,.19,.20),edge);o=vec4(tint*a+addF,a);o.a=min(1.,o.a+max(o.r,max(o.g,o.b))*.8);
    if(sa>.5&&true){vec3 cov=sc; if(id<.5){float gl=clamp(dF*.3,0.,.35);cov=mix(sc,vec3(.6,.72,.68),(ro+f*ts).y<2.09?gl:0.)+((ro+f*ts).y<2.09?addF*.8:vec3(0.));}o=vec4(cov,1.);}}
  else {float g=dF*.8+dB*.5;float lo=.35+.65*exp(-max(0.,(ro+f*4.).y-.1)*1.1);vec3 w=vec3(1.,.93,.42);float v=g*lo;o=vec4(w*v,v);if(sa>.5){vec3 pp=ro+f*ts;float k=(id>.5?.30:.16)*smoothstep(2.35,1.6,pp.y);o=vec4(w*k,k);}}
  o.rgb=min(o.rgb,vec3(1.));o.a=clamp(max(o.a,max(o.r,max(o.g,o.b))),0.,1.);gl_FragColor=o;}`;
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage();
p.on('console', (m) => console.log(m.text()));
const art = await p.evaluate(async (FRAG) => {
  const W = 1320, H = 1620, gc = document.createElement('canvas'); gc.width = W; gc.height = H;
  const gl = gc.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: true, alpha: true });
  const pr = gl.createProgram();
  [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, FRAG]].forEach(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.log(gl.getShaderInfoLog(o)); gl.attachShader(pr, o); });
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.viewport(0, 0, W, H); gl.uniform2f(gl.getUniformLocation(pr, 'size'), W, H); gl.enable(gl.SCISSOR_TEST);
  const shot = async (layer) => {
    gl.uniform1i(gl.getUniformLocation(pr, 'layer'), layer);
    for (let y = 0; y < H; y += 60) { gl.scissor(0, y, W, 60); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); await new Promise((r) => setTimeout(r, 0)); }
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(gc, 0, 0); return c;
  };
  const back = await shot(0), front = await shot(1), glow = await shot(2);
  /* moss, grass and tiny daisies on the floor of the jar */
  let seed = 11; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, span = (a, z) => a + (z - a) * rnd();
  const bed = document.createElement('canvas'); bed.width = W; bed.height = H;
  const x = bed.getContext('2d'); x.scale(6, 6); x.lineCap = 'round';
  const ex = 110, ey = 229, rx = 80, ry = 13;
  const sh = x.createLinearGradient(0, 216, 0, 246); sh.addColorStop(0, '#27401c'); sh.addColorStop(1, '#3c5a24');
  x.fillStyle = sh; x.beginPath(); x.ellipse(ex, ey + 1, rx, ry + 2, 0, 0, 7); x.fill();
  const tufts = [];
  for (let i = 0; i < 5200; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()); tufts.push([ex + Math.cos(a) * r * rx, ey + Math.sin(a) * r * ry, r]); }
  tufts.sort((q, w) => q[1] - w[1]);
  tufts.forEach(([px, py, r], i) => {
    const mound = 9 * Math.max(0, Math.cos((px - 78) / 26)) * (Math.abs(px - 78) < 40 ? 1 : 0) + 6 * Math.max(0, Math.cos((px - 148) / 20)) * (Math.abs(px - 148) < 31 ? 1 : 0);
    const front = (py - ey) / ry, lift = mound * (1 - r * 0.5), y0 = py - lift, L = 24 + 22 * rnd() + front * 6 - (px - 90) * 0.06 + lift * 1.1;
    x.strokeStyle = `hsl(${span(72, 100)},${span(38, 58)}%,${Math.max(12, L)}%)`; x.lineWidth = span(0.35, 0.8);
    const l = span(1.5, 4.2) * (i % 31 === 0 ? 3.6 : 1), a = -1.57 + span(-0.8, 0.8);
    x.beginPath(); x.moveTo(px, y0); x.quadraticCurveTo(px + Math.cos(a) * l * 0.4, y0 + Math.sin(a) * l * 0.7, px + Math.cos(a) * l, y0 + Math.sin(a) * l); x.stroke();
    if (i === 3000 || i === 3900 || i === 4500) {
      const [fx, fy] = i === 3000 ? [72, 212] : i === 3900 ? [150, 217] : [116, 226];
      x.strokeStyle = '#5d8436'; x.lineWidth = 0.9; x.beginPath(); x.moveTo(fx + 1, fy + 12); x.quadraticCurveTo(fx - 1, fy + 5, fx, fy); x.stroke();
      for (let k = 0; k < 13; k++) { const t = k * 0.4833; x.fillStyle = k % 2 ? '#fbf8ee' : '#e3e2dc'; x.beginPath(); x.ellipse(fx + Math.cos(t) * 3.3, fy + Math.sin(t) * 2.3, 2.7, 1, Math.atan2(Math.sin(t) * 2.3, Math.cos(t) * 3.3), 0, 7); x.fill(); }
      const c = x.createRadialGradient(fx - 0.6, fy - 0.7, 0.1, fx, fy, 1.9); c.addColorStop(0, '#ffe27a'); c.addColorStop(1, '#c98a1a'); x.fillStyle = c; x.beginPath(); x.ellipse(fx, fy, 1.8, 1.4, 0, 0, 7); x.fill();
    }
  });
  const bc = back.getContext('2d'); bc.drawImage(bed, 0, 0);
  const out = (c, w, h, sharp) => { let s = c; while (s.width > w * 2) { const n = document.createElement('canvas'); n.width = s.width / 2; n.height = s.height / 2; const y = n.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(s, 0, 0, n.width, n.height); s = n; } const o = document.createElement('canvas'); o.width = w; o.height = h; const y = o.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(s, 0, 0, w, h); if (sharp) { y.globalAlpha = sharp; y.drawImage(s, 0, 0, w, h); } return o.toDataURL('image/webp', 0.92); };
  const r = {};
  [['back', back], ['front', front], ['glow', glow]].forEach(([n, c]) => { r['jar-' + n] = out(c, 660, 810, 0); if (n !== 'glow') r['jar-' + n + '-s'] = out(c, 132, 162, 0.7); });
  return r;
}, FRAG);
mkdirSync(new URL('../assets/firefly/', import.meta.url), { recursive: true });
for (const name in art) writeFileSync(new URL(`../assets/firefly/${name}.webp`, import.meta.url), Buffer.from(art[name].split(',')[1], 'base64'));
await b.close();

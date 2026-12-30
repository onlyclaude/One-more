// engine.js — WebGL2로 학교를 그립니다. 달빛과 손전등은 그림자를 만들고, 느린 기기에서는 화질을 스스로 낮춥니다.
const Engine = (() => {
  let gl, cv, prog, prog2, U2 = {}, depth, sky, dust, meshes = {}, tex, aoTex, moon, torch, dustVAO, emptyVAO, U = {}, UD = {}, US = {}, UP = {}, UL = {}, flare, flareVAO, flareBuf, lastVP;
  const MD = (v => { const m = Math.hypot(...v); return v.map(q => q / m); })([-.5, .66, .72]);
  // 행렬 (열 우선)
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const persp = (fy, as, n, f) => { const t = 1 / Math.tan(fy / 2); return new Float32Array([t / as, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
  const ortho = (w, h, n, f) => new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (f + n) / (n - f), 1]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = v => { const m = Math.hypot(...v) || 1; return v.map(q => q / m); };
  const view = (e, d, roll = 0) => { let r = norm(cross(d, [0, 1, 0])), u = cross(r, d); if (roll) { const c = Math.cos(roll), s = Math.sin(roll), r2 = r.map((v, i) => v * c + u[i] * s); u = u.map((v, i) => v * c - r[i] * s); r = r2; } return { m: new Float32Array([r[0], u[0], -d[0], 0, r[1], u[1], -d[1], 0, r[2], u[2], -d[2], 0, -dot(r, e), -dot(u, e), dot(d, e), 1]), r, u }; };
  const ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const model = (x, y, z, a, s = 1) => { const c = Math.cos(a) * s, q = Math.sin(a) * s; return new Float32Array([c, 0, -q, 0, 0, s, 0, 0, q, 0, c, 0, x, y, z, 1]); };

  const VS = `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aT;layout(location=3) in float aL;layout(location=4) in vec3 aC;layout(location=5) in vec3 aM;
uniform mat4 uVP,uModel;out vec3 vP,vN;out vec2 vT;flat out float vL;out vec3 vC,vM,vQ;
void main(){vec4 w=uModel*vec4(aP,1.);vP=w.xyz;vQ=aP;vN=mat3(uModel)*aN;vT=aT;vL=aL;vC=aC;vM=aM;gl_Position=uVP*w;}`;
  const POST = `
uniform vec2 uRes;uniform float uTime,uBright;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 finish(vec3 c){
 c*=uBright;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));
 vec2 q=gl_FragCoord.xy/uRes-.5;c*=1.-dot(q,q)*.95;
 c+=(hash(gl_FragCoord.xy+fract(uTime)*91.)-.5)*(.004+.014*max(c.r,max(c.g,c.b)));return c;}`;
  const FS = `#version 300 es
precision highp float;precision highp sampler2DArray;precision highp sampler2DShadow;
/*KIND*/
in vec3 vP,vN;in vec2 vT;flat in float vL;in vec3 vC,vM,vQ;out vec4 o;uniform int uCut;
uniform sampler2DArray uTex;uniform sampler2D uAO;uniform sampler2DShadow uMoonS,uTorS;
uniform mat4 uMoonM,uTorM;uniform vec3 uEye,uMoonD,uTorP,uTorD;uniform float uTor,uTorSh,uFlick,uPower,uGlow,uFade,uRed;uniform vec3 uTint;uniform vec4 uLP[4];uniform vec3 uLC[4];uniform vec4 uLB[4];uniform vec2 uSize;uniform vec4 uYard;uniform int uSN;uniform vec3 uSP[4];uniform vec3 uSD[4];uniform vec4 uSB[4];uniform vec4 uSC[4];
${POST}
void main(){
#ifndef WORLD
 if(uCut==1&&vQ.x<0.)discard;if(uCut==2&&vQ.x>0.)discard;if(uCut==3&&vQ.y>.6+.035*sin(atan(vQ.x,vQ.z)*8.))discard;
 if(uFade<1.&&hash(floor(gl_FragCoord.xy)+3.)>uFade)discard;
#endif
 vec4 t=texture(uTex,vec3(vT,vL),-.4);float al=t.a*vM.z;
#ifndef WORLD
 if(al<.02)discard;
#endif
 vec3 n=normalize(vN);vec3 V=uEye-vP;float dist=length(V);V/=dist;
 vec3 base=pow(t.rgb,vec3(2.2))*vC;if(vL==17.)base*=uTint;
 vec2 gp=abs(n.y)>.5?vP.xz:(abs(n.x)>.5?vP.zy:vP.xy);base*=.45+.8*texture(uTex,vec3(gp*.093,9.)).r;
 float lum=dot(t.rgb,vec3(.33));float lvl=vP.y>3.44?1.:(vP.y<-3.7?3.:(vP.y<-.3?2.:0.)),ly=vP.y-(lvl==1.?3.45:(lvl==2.?-3.45:(lvl==3.?-6.9:0.))),dk=smoothstep(-.42,-.03,vP.y);vec2 lp=vec2(vP.x+lvl*100.,vP.z);
 vec2 ap=(vP.xz+n.xz*.3)/uSize;float ao=1.;bool inMap=ap.x>0.&&ap.y>0.&&ap.x<1.&&ap.y<1.;
 bool yard=vP.x>uYard.x&&vP.z>uYard.y&&vP.x<uYard.z&&vP.z<uYard.w;
 bool outd=(yard||!inMap)&&lvl<2.;
 if(inMap){float m=texture(uAO,vec2(vP.x/uSize.x,(vP.z/uSize.y+lvl)/4.)).r;if(n.y>.5)ao=mix(m,1.,smoothstep(.0,.9,ly));
  if(abs(n.y)<.5&&ly<3.01)ao*=mix(.45,1.,smoothstep(0.,.4,ly))*mix(.5,1.,smoothstep(0.,.45,3.-ly));
  if(n.y<-.5&&ly>2.8)ao*=mix(.45,1.,m);}
 vec3 L=vec3(.0064,.0108,.0162)*(outd?2.9:1.)*(.75+.25*n.y)*dk;vec3 spec=vec3(0.);float gl=vM.x,shin=mix(12.,90.,gl);
 // 달빛
 float ml=dot(n,uMoonD);if(ml>0.&&lvl<2.){vec4 s=uMoonM*vec4(vP+n*.05,1.);vec3 q=s.xyz*.5+.5;float sh=1.;
  if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&q.z<1.){sh=0.;float e=.6/2048.;for(int i=0;i<4;i++)sh+=texture(uMoonS,vec3(q.xy+vec2(i&1,i>>1)*e*2.-e,q.z-.0007));sh*=.25;}
  vec3 mc=vec3(.20,.33,.56)*sh*(outd?1.:.3);L+=mc*ml*.88;spec+=mc*pow(max(dot(n,normalize(uMoonD+V)),0.),shin)*gl*2.;}
 // 손전등
 if(uTor>0.){vec3 d=vP-uTorP;float r=length(d);d/=r;float c=dot(d,uTorD);
  if(c>.8){float a=acos(clamp(c,0.,1.));float cone=smoothstep(.50,.30,a)*.32+smoothstep(.27,.10,a)*.55+smoothstep(.13,.0,a)*.35;cone*=.93+.07*sin(a*58.);
   float at=26./(3.2+r*r*.62);float sh=1.;
   if(uTorSh>0.){vec4 s=uTorM*vec4(vP+n*.02,1.);vec3 q=s.xyz/s.w*.5+.5;sh=texture(uTorS,vec3(q.xy,q.z-.00035));}
   vec3 tc=vec3(1.,.90,.70)*cone*at*sh*uTor;L+=tc*max(dot(n,-d),0.)*.8+tc*.012;
   spec+=tc*pow(max(dot(n,normalize(V-d)),0.),shin)*gl*.55;}}
 // 다른 사람의 손전등. 그 사람이 있는 방과 바로 앞 방까지만 비춤
 for(int i=0;i<uSN;i++){vec2 p=lp+n.xz*.03;vec4 b=uSB[i],e=uSC[i];if((p.x<b.x||p.y<b.y||p.x>b.z||p.y>b.w)&&(p.x<e.x||p.y<e.y||p.x>e.z||p.y>e.w))continue;
  vec3 d=vP-uSP[i];float r=length(d);d/=r;float c=dot(d,uSD[i]);float cone=smoothstep(.86,.95,c)*.5+smoothstep(.95,.995,c)*.6;if(cone<=0.)continue;
  vec3 k=vec3(1.,.90,.70)*cone*17./(3.+r*r*.75)*smoothstep(.25,.6,r);L+=k*max(dot(n,-d),0.)*.8;spec+=k*pow(max(dot(n,normalize(V-d)),0.),shin)*gl*.4;}
 // 비상등처럼 작은 빛
 for(int i=0;i<4;i++){vec4 b=uLB[i];vec2 p=lp-n.xz*.02;if(p.x<b.x||p.y<b.y||p.x>b.z||p.y>b.w)continue;vec3 d=uLP[i].xyz-vP;float r=length(d);float f=clamp(1.-r/uLP[i].w,0.,1.);if(f<=0.)continue;d/=r;
  vec3 c=uLC[i]*f*f*1.1/(.35+r*.5);L+=c*(max(dot(n,d),0.)*.85+.1);spec+=c*pow(max(dot(n,normalize(d+V)),0.),shin*.6)*gl*2.;}
 // 귀신의 눈: 불 없이도 가까운 곳이 붉게 보임
 if(uRed>0.)L+=vec3(.15,.034,.026)*uRed*(.3+.7*max(dot(n,V),0.))*(4./(4.+dist*dist*.05));
 float fr=pow(1.-max(dot(n,V),0.),4.);
 vec3 c=base*L*ao+spec*(.35+lum)*mix(.4,1.,ao)+fr*gl*vec3(.0025,.0045,.007)*ao*dk;
 c+=uTint*(fr*.09+.010)*uGlow;
 float em=vM.y;if(em>2.5)em=uPower*2.2;else if(em>1.5)em=(em-1.)*uFlick*2.2+.02;c+=pow(t.rgb,vec3(1.6))*vC*em;
 float fog=1.-exp(-dist*(outd?.018:.032));c=mix(c,vec3(.0014,.0026,.0038)*(outd?2.2:1.)*dk,fog);
 o=vec4(finish(c),al<.98?clamp(al+dot(spec,vec3(.5)),0.,1.):1.);}`;
  const DV = `#version 300 es
layout(location=0) in vec3 aP;uniform mat4 uVP,uModel;void main(){gl_Position=uVP*uModel*vec4(aP,1.);}`;
  const DF = `#version 300 es
precision mediump float;void main(){}`;
  const SV = `#version 300 es
out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(q,1.,1.);}`;
  const SF = `#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform vec3 uR,uUp,uF,uMoonD;uniform vec2 uTan;${POST}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 d=normalize(uF+uR*q.x*uTan.x+uUp*q.y*uTan.y);float h=max(d.y,0.);
 vec3 c=mix(vec3(.0085,.0145,.021),vec3(.002,.0042,.009),pow(h,.5));float m=dot(d,uMoonD);
 vec2 p=d.xz/(h+.12)*1.4+uTime*.006;float cl=ns(p)*.5+ns(p*2.1+3.)*.28+ns(p*4.3)*.15;cl=smoothstep(.38,.78,cl);
 vec2 sp=floor(d.xz/(d.y+.4)*190.);float st=hash(sp);if(d.y>.02&&st>.9965)c+=vec3(.35,.4,.5)*(st-.9965)*170.*(1.-cl);
 float disc=smoothstep(.99935,.9995,m);vec3 md=vec3(.95,.93,.80)*(.72+.35*ns(d.xy*70.));c=mix(c,md*1.1,disc);
 c+=vec3(.20,.28,.36)*(pow(max(m,0.),900.)*.8+pow(max(m,0.),60.)*.12);
 c=mix(c,vec3(.012,.018,.026)+vec3(.16,.2,.24)*pow(max(m,0.),30.)*.55,cl*.82*smoothstep(0.,.2,h));o=vec4(finish(c),1.);}`;
  const PV = `#version 300 es
layout(location=0) in vec3 aP;uniform mat4 uVP;uniform vec3 uEye,uTorP,uTorD;uniform float uTime,uTor,uPx;out float a;
void main(){vec3 p=aP*7.+vec3(sin(uTime*.21+aP.y*40.),-uTime*.05*(.5+aP.x),cos(uTime*.17+aP.x*40.))*.35;p=mod(p-uEye+3.5,7.)-3.5+uEye;vec3 d=p-uTorP;float r=length(d);float c=dot(d/r,uTorD);
 float B=p.y>3.44?3.45:(p.y<-3.6?-6.9:(p.y<-.02?-3.45:0.));a=smoothstep(.92,.985,c)*uTor*smoothstep(.25,.8,r)*smoothstep(3.6,1.6,r)*step(.03,p.y-B)*step(p.y-B,2.98);gl_Position=uVP*vec4(p,1.);gl_PointSize=clamp(uPx*(.5+aP.z)/gl_Position.w,1.,5.);}`;
  const PF = `#version 300 es
precision mediump float;in float a;out vec4 o;void main(){vec2 q=gl_PointCoord-.5;float f=a*smoothstep(.5,.1,length(q))*.42;if(f<.01)discard;o=vec4(vec3(1.,.92,.75)*f,1.);}`;

  const LV = `#version 300 es
layout(location=0) in vec4 aP;uniform mat4 uVP;uniform float uPx;out float a;void main(){a=aP.w;gl_Position=uVP*vec4(aP.xyz,1.);gl_Position.z-=.02;gl_PointSize=clamp(uPx*(.25+a)/gl_Position.w,3.,220.);}`;
  const LF = `#version 300 es
precision mediump float;in float a;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float d=length(q),f=pow(max(0.,1.-d),2.6)*.55+pow(max(0.,1.-d*4.),1.5)*.9+max(0.,1.-abs(q.y)*24.)*pow(max(0.,1.-abs(q.x)),3.)*.25;o=vec4(vec3(1.,.9,.7)*f*a,1.);}`;
  const joint = (base, px, py, pz, rx, ry = 0, rz = 0) => { const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz); return mul(base, new Float32Array([c * e + d * b * f, a * f, -d * e + c * b * f, 0, -c * f + d * b * e, a * e, d * f + c * b * e, 0, d * a, -b, c * a, 0, px, py, pz, 1])); };
  // 화면 위의 위치. 카메라 뒤면 null
  function project(x, y, z) { const m = lastVP, w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w < .1) return null; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5, .5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5]; }
  function program(v, f, store) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i), k = u.name.replace('[0]', ''); store[k] = gl.getUniformLocation(p, u.name); } return p;
  }
  function upload(m) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW);
    let o = 0;[3, 3, 2, 1, 3, 3].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 60, o); o += n * 4; });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, parts: m.parts, count: m.idx.length };
  }
  function shadowMap(s) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, s, s);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t, f, s };
  }
  function aoMap(W) { // 벽과 가구 둘레가 어두워지는 지도
    const K = 8, w = W.W * K, h = W.H * K * 4, a = new Float32Array(w * h).fill(1);
    for (const [X0, Z0, X1, Z1, s] of W.footprints) { const f = W.fl(X0), x0 = X0 - f * W.OFF, x1 = X1 - f * W.OFF, z0 = Z0 + f * W.H, z1 = Z1 + f * W.H; for (let z = Math.max(0, Math.round(z0 * K)); z < Math.min(h, Math.max(Math.round(z1 * K), Math.round(z0 * K) + 1)); z++) for (let x = Math.max(0, Math.round(x0 * K)); x < Math.min(w, Math.max(Math.round(x1 * K), Math.round(x0 * K) + 1)); x++) a[z * w + x] = Math.min(a[z * w + x], 1 - s); }
    const b = new Float32Array(w * h), R = 2;
    for (let it = 0; it < 3; it++) for (const [src, dst, dx, dz] of [[a, b, 1, 0], [b, a, 0, 1]]) for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -R; k <= R; k++) s += src[Math.min(h - 1, Math.max(0, z + k * dz)) * w + Math.min(w - 1, Math.max(0, x + k * dx))]; dst[z * w + x] = s / (2 * R + 1); }
    const px = new Uint8Array(w * h); for (let i = 0; i < px.length; i++) px[i] = 255 * (.22 + .78 * Math.min(1, a[i]));
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, px); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return t;
  }
  let moonM, yard;
  function init(canvas, world) {
    cv = canvas; gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return false;
    prog = program(VS, FS, U); { // 애플 칩은 버리는 점이 없는 셰이더를 훨씬 빨리 그리므로, 학교 건물은 따로 만든 것으로 그림
      const x = gl.getExtension('WEBGL_debug_renderer_info'), who = x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : ''; if (/apple/i.test(who)) prog2 = program(VS, FS.replace('/*KIND*/', '#define WORLD'), U2); else { prog2 = prog; U2 = U; } } depth = program(DV, DF, UD); sky = program(SV, SF, US); dust = program(PV, PF, UP); flare = program(LV, LF, UL); flareVAO = gl.createVertexArray(); gl.bindVertexArray(flareVAO); flareBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, flareBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    const m = world.mesh(); for (const k in m) meshes[k] = upload(m[k]);
    emptyVAO = gl.createVertexArray(); dustVAO = gl.createVertexArray(); gl.bindVertexArray(dustVAO); const d = new Float32Array(420 * 3).map(() => Math.random()); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    aoTex = aoMap(world); setTextures(world);
    const y = world.ROOMS.find(r => r.kind === 'yard'); yard = [y.x0, y.z0, y.x1, y.z1];
    // 달빛 그림자는 학교가 움직이지 않으므로 한 번만 계산
    moon = shadowMap(2048); torch = shadowMap(1024);
    const c = [world.W / 2, 0, world.H / 2], e = c.map((v, i) => v + MD[i] * 60), vw = view(e, MD.map(v => -v)); moonM = mul(ortho(36, 28, 5, 115), vw.m);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); return true;
  }
  // 정문이 열리는 것처럼 큰 변화가 있을 때만 다시 부름
  function bakeMoon(items) {
    gl.disable(gl.CULL_FACE); gl.bindFramebuffer(gl.FRAMEBUFFER, moon.f); gl.viewport(0, 0, 2048, 2048); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(depth); gl.uniformMatrix4fv(UD.uVP, false, moonM);
    gl.uniformMatrix4fv(UD.uModel, false, ID); drawParts(meshes.solid); drawDepth(items);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  function setTextures(world) {
    const data = Textures.build(world), S = Textures.S; if (tex) gl.deleteTexture(tex); tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, S, S, data.length);
    data.forEach((d, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, d)); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D_ARRAY, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }
  function drawParts(m, list) { gl.bindVertexArray(m.vao); if (!list) return gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); for (const p of list) gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, p.start * 4); }
  const drawDepth = items => { for (const i of items) { gl.uniformMatrix4fv(UD.uModel, false, i.m); drawParts(meshes[i.mesh]); } };
  const ONE = [1, 1, 1];
  // ---- 벽에 가려 절대 안 보이는 덩어리 찾기 ---- 서 있는 칸에서 사방으로 선을 쏴서 닿는 칸만 표시함. 칸마다 한 번만 계산
  const MG = 26, CW = 56 + MG * 2, CH = 38 + MG * 2, seenBy = new Map(); const F3 = [0, 1, 2, 3]; let grid = F3.map(() => new Uint8Array(CW * CH)), stairsAt = null;
  const COS = Float64Array.from({ length: 300 }, (_, r) => Math.cos((r + .37) / 300 * 6.28318)), SIN = Float64Array.from({ length: 300 }, (_, r) => Math.sin((r + .37) / 300 * 6.28318)); let wallV = null, wallH, openAt;
  function table(world) { wallV = F3.map(f => { const a = new Uint8Array(57 * 38); for (let x = 0; x <= 56; x++) for (let z = 0; z < 38; z++) a[x * 38 + z] = world.edge('v', x + f * world.OFF, z) === 'solid' ? 1 : 0; return a; }); wallH = F3.map(f => { const a = new Uint8Array(39 * 56); for (let z = 0; z <= 38; z++) for (let x = 0; x < 56; x++) a[z * 56 + x] = world.edge('h', z, x + f * world.OFF) === 'solid' ? 1 : 0; return a; }); stairsAt = new Uint8Array(56 * 38); for (let z = 0; z < 38; z++) for (let x = 0; x < 56; x++) { const q = world.roomAt(x + .5, z + .5); stairsAt[z * 56 + x] = q && q.kind === 'stairs' ? 1 : 0; } openAt = F3.map(f => { const a = new Uint8Array(56 * 38); for (let z = 0; z < 38; z++) for (let x = 0; x < 56; x++) { const q = world.roomAt(x + .5 + f * world.OFF, z + .5); a[z * 56 + x] = q && (q.kind === 'yard' || q.kind === 'void') ? 1 : 0; } return a; }); }
  function reach(world, x, z) {
    const f = world.fl(x), cx = Math.floor(x), cz = Math.floor(z), key = cx + ',' + cz; let hit = seenBy.get(key); if (hit) return hit; for (const g of grid) g.fill(0);
    const home = world.roomAt(x, z), both = home && (home.kind === 'stairs' || home.kind === 'yard');
    if (!wallV) table(world); // 벽 표를 숫자 배열로 만들어 두고 빠르게 찾음
    const start = both && home.kind === 'yard'; const cast = (F, sx, sz) => { const g = grid[F], g2 = grid[F === 1 ? 0 : 1], V = wallV[F], H = wallH[F], Y = openAt[F]; for (let r = 0; r < 300; r++) { const dx = COS[r], dz = SIN[r]; let i = Math.floor(sx), j = Math.floor(sz), yard = start; const tx = Math.abs(1 / dx), tz = Math.abs(1 / dz), ux = dx > 0 ? 1 : -1, uz = dz > 0 ? 1 : -1; let nx = (dx > 0 ? i + 1 - sx : sx - i) * tx, nz = (dz > 0 ? j + 1 - sz : sz - j) * tz;
      for (let t = 0; t < 70;) { const a = i + MG, b = j + MG; if (a < 0 || b < 0 || a >= CW || b >= CH) break; const k = b * CW + a, out = i < 0 || j < 0 || i >= 56 || j >= 38; g[k] = 1; if (!out && Y[j * 56 + i]) yard = true; if ((yard || out) && F < 2) g2[k] = 1; if (!out && F < 3 && stairsAt[j * 56 + i]) for (let q = 0; q < 3; q++) grid[q][k] = 1; let e = 0; if (nx < nz) { t = nx; nx += tx; const line = dx > 0 ? i + 1 : i; if (line >= 0 && line <= 56 && j >= 0 && j < 38) e = V[line * 38 + j]; i += ux; } else { t = nz; nz += tz; const line = dz > 0 ? j + 1 : j; if (line >= 0 && line <= 38 && i >= 0 && i < 56) e = H[line * 56 + i]; j += uz; } if (e) break; } } };
    const rx = world.rx(cx); for (const [a, b] of [[.5, .5], [.06, .06], [.94, .06], [.06, .94], [.94, .94]]) { cast(f, rx + a, cz + b); if (home && home.kind === 'stairs') for (const q of [0, 1, 2]) if (q !== f) cast(q, rx + a, cz + b); }
    // 칸 표시를 누적합으로 바꿔 덩어리마다 빠르게 확인
    const sum = grid.map(g => { const s = new Int32Array((CW + 1) * (CH + 1)); for (let j = 0; j < CH; j++) { let r = 0; for (let i = 0; i < CW; i++) { r += g[j * CW + i]; s[(j + 1) * (CW + 1) + i + 1] = s[j * (CW + 1) + i + 1] + r; } } return s; }), box = (s, a, b, c, d) => { const q = (v, m) => Math.max(0, Math.min(m, v)); a = q(Math.floor(a) + MG, CW); c = q(Math.ceil(c) + MG, CW); b = q(Math.floor(b) + MG, CH); d = q(Math.ceil(d) + MG, CH); return s[d * (CW + 1) + c] - s[b * (CW + 1) + c] - s[d * (CW + 1) + a] + s[b * (CW + 1) + a]; };
    hit = {}; for (const k of ['solid', 'clear']) hit[k] = Uint8Array.from(meshes[k].parts, p => { const e = .3; let v = 0; if (p.lo[1] < 3.5 && p.hi[1] > -.2) v = box(sum[0], p.lo[0] - e, p.lo[2] - e, p.hi[0] + e, p.hi[2] + e); if (!v && p.hi[1] > 3) v = box(sum[1], p.lo[0] - e, p.lo[2] - e, p.hi[0] + e, p.hi[2] + e); if (!v && p.lo[1] < -3.7) v = box(sum[3], p.lo[0] - e, p.lo[2] - e, p.hi[0] + e, p.hi[2] + e); if (!v && p.lo[1] < -.2 && p.hi[1] > -3.6) v = box(sum[2], p.lo[0] - e, p.lo[2] - e, p.hi[0] + e, p.hi[2] + e); return v > 0 ? 1 : 0; }); if (seenBy.size > 900) seenBy.clear(); seenBy.set(key, hit); return hit;
  }
  function visible(m, vp, eye, far, only = null) {
    const pl = []; for (const [i, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1]]) pl.push([vp[3] + s * vp[i], vp[7] + s * vp[4 + i], vp[11] + s * vp[8 + i], vp[15] + s * vp[12 + i]]);
    const r = []; for (let n = 0; n < m.parts.length; n++) { const p = m.parts[n]; if (only && !only[n]) continue; if (pl.some(q => q[0] * (q[0] > 0 ? p.hi[0] : p.lo[0]) + q[1] * (q[1] > 0 ? p.hi[1] : p.lo[1]) + q[2] * (q[2] > 0 ? p.hi[2] : p.lo[2]) + q[3] < 0)) continue; const dx = Math.max(p.lo[0] - eye[0], 0, eye[0] - p.hi[0]), dz = Math.max(p.lo[2] - eye[2], 0, eye[2] - p.hi[2]), d = dx * dx + dz * dz; if (d > far * far) continue; r.push([d, p]); }
    stat.parts += r.length; return r.sort((a, b) => a[0] - b[0]).map(q => q[1]);
  }
  // s: {eye, dir, roll, fov, torchP, torchD, torch, time, bright, shadow, lights, flick, statueA}
  function render(s, world, scale) {
    const w = Math.max(2, Math.round(cv.clientWidth * scale)), h = Math.max(2, Math.round(cv.clientHeight * scale)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const as = w / h, vw = view(s.eye, s.dir, s.roll), vp = mul(persp(s.fov, as, .06, 130), vw.m);
    lastVP = vp; const seen = s.from ? reach(world, s.from.x, s.from.z) : null; stat.parts = 0; let tM = ID; const tsh = s.shadow && s.torch > 0;
    if (tsh) { tM = mul(persp(1.12, 1, .12, 40), view(s.torchP, s.torchD).m); gl.bindFramebuffer(gl.FRAMEBUFFER, torch.f); gl.viewport(0, 0, 1024, 1024); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(depth); gl.uniformMatrix4fv(UD.uVP, false, tM); gl.uniformMatrix4fv(UD.uModel, false, ID); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); drawParts(meshes.solid, visible(meshes.solid, tM, s.torchP, 22, seen && seen.solid)); drawDepth(s.items.filter(i => !i.noShadow && Math.hypot(i.m[12] - s.eye[0], i.m[14] - s.eye[2]) < 16 && Math.abs(i.m[13] - s.eye[1]) < 4)); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.CULL_FACE);
    const P = new Float32Array(16), C = new Float32Array(12), B = new Float32Array(16).fill(-99); s.lights.forEach((l, i) => { P.set([...l.p, l.r], i * 4); C.set(l.k, i * 3); B.set(l.b, i * 4); }); const sp = s.spots, flat = k => new Float32Array(sp.flatMap(q => q[k]));
    const setup = (pr, U) => { gl.useProgram(pr); [[gl.TEXTURE_2D_ARRAY, tex, 'uTex'], [gl.TEXTURE_2D, aoTex, 'uAO'], [gl.TEXTURE_2D, moon.t, 'uMoonS'], [gl.TEXTURE_2D, torch.t, 'uTorS']].forEach(([k, t, n], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(k, t); gl.uniform1i(U[n], i); });
    gl.uniformMatrix4fv(U.uVP, false, vp); gl.uniformMatrix4fv(U.uModel, false, ID); gl.uniformMatrix4fv(U.uMoonM, false, moonM); gl.uniformMatrix4fv(U.uTorM, false, tM);
    gl.uniform3fv(U.uEye, s.eye); gl.uniform3fv(U.uMoonD, MD); gl.uniform3fv(U.uTorP, s.torchP); gl.uniform3fv(U.uTorD, s.torchD); gl.uniform1f(U.uTor, s.torch); gl.uniform1f(U.uTorSh, tsh ? 1 : 0); gl.uniform1f(U.uFlick, s.flick); gl.uniform1f(U.uPower, s.power); gl.uniform1f(U.uGlow, 0); gl.uniform1f(U.uFade, 1); gl.uniform3fv(U.uTint, ONE);
    gl.uniform2f(U.uSize, world.W, world.H); gl.uniform4fv(U.uYard, yard); gl.uniform2f(U.uRes, w, h); gl.uniform1f(U.uTime, s.time % 100); gl.uniform1f(U.uBright, s.bright); gl.uniform1f(U.uRed, s.red || 0);
    gl.uniform4fv(U.uLP, P); gl.uniform3fv(U.uLC, C); gl.uniform4fv(U.uLB, B);
    gl.uniform1i(U.uSN, sp.length); if (sp.length) { gl.uniform3fv(U.uSP, flat('p')); gl.uniform3fv(U.uSD, flat('d')); gl.uniform4fv(U.uSB, flat('b')); gl.uniform4fv(U.uSC, flat('e')); } };
    setup(prog2, U2);
    const far = 75; drawParts(meshes.solid, visible(meshes.solid, vp, s.eye, far, seen && seen.solid)); if (prog2 !== prog) setup(prog, U);
    for (const i of s.items) { gl.uniformMatrix4fv(U.uModel, false, i.m); gl.uniform3fv(U.uTint, i.tint || ONE); gl.uniform1f(U.uGlow, i.glow || 0); gl.uniform1f(U.uFade, i.fade ?? 1); gl.uniform1i(U.uCut, i.cut || 0); drawParts(meshes[i.mesh]); }
    gl.uniform1i(U.uCut, 0);
    gl.uniformMatrix4fv(U.uModel, false, ID); gl.uniform1f(U.uGlow, 0); gl.uniform1f(U.uFade, 1); gl.uniform3fv(U.uTint, ONE);
    // 하늘
    gl.useProgram(sky); gl.bindVertexArray(emptyVAO); const ty = Math.tan(s.fov / 2); gl.uniform3fv(US.uR, vw.r); gl.uniform3fv(US.uUp, vw.u); gl.uniform3fv(US.uF, s.dir); gl.uniform3fv(US.uMoonD, MD); gl.uniform2f(US.uTan, ty * as, ty); gl.uniform2f(US.uRes, w, h); gl.uniform1f(US.uTime, s.time % 1000); gl.uniform1f(US.uBright, s.bright); gl.disable(gl.CULL_FACE); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.CULL_FACE);
    // 유리, 얼룩, 손자국
    gl.useProgram(prog); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2); drawParts(meshes.clear, visible(meshes.clear, vp, s.eye, 40, seen && seen.clear).reverse()); for (const b of s.blobs) { gl.uniformMatrix4fv(U.uModel, false, b.m); drawParts(meshes[b.mesh]); } gl.uniformMatrix4fv(U.uModel, false, ID); gl.disable(gl.POLYGON_OFFSET_FILL);
    if (s.flares.length) { gl.useProgram(flare); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(flareVAO); gl.bindBuffer(gl.ARRAY_BUFFER, flareBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.flares.flat()), gl.DYNAMIC_DRAW); gl.uniformMatrix4fv(UL.uVP, false, vp); gl.uniform1f(UL.uPx, h * 1.1); gl.drawArrays(gl.POINTS, 0, s.flares.length); }
    if (s.torch > 0) { gl.useProgram(dust); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(dustVAO); gl.uniformMatrix4fv(UP.uVP, false, vp); gl.uniform3fv(UP.uEye, s.eye); gl.uniform3fv(UP.uTorP, s.torchP); gl.uniform3fv(UP.uTorD, s.torchD); gl.uniform1f(UP.uTime, s.time % 1000); gl.uniform1f(UP.uTor, s.torch); gl.uniform1f(UP.uPx, h * .006); gl.drawArrays(gl.POINTS, 0, 420); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
  const stat = { parts: 0 };
  return { stat, reach, init, bakeMoon, model, joint, project, render, norm, cross };
})();

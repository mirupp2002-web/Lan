// Freiluft-Bühne der Serie: Wiese, Tal, Burg und Himmel aus "Sonnenuntergang" mit austauschbarer Handlung.
// Gleicher Bildaufbau wie src/sonne/main.js (dort bleibt alles unverändert, damit das erste Video reproduzierbar ist).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { V3, cl, lerp } from '../util.js';
import { tickAll } from './hd.js';
import { loadAssets } from '../chars.js';
import { U, NOISE, SKY, shared } from '../sonne/glsl.js';
import { buildLand, H } from '../sonne/land.js';
import { buildMeadow } from '../sonne/meadow.js';

// o: dur, cuts, cam(t), sun(t) => [Höhe in Grad, Azimut], center(t) = Mitte der Schatten, shadow = Halbbreite, press(t) => [p1, p2, Radius] (platt gedrücktes Gras), build(api), update(t, api), meadow, overlay, fog(t)
export function makeWiese(o) {
const q = new URLSearchParams(location.search), W = +q.get('w') || 1920, HH = +q.get('h') || 1080, SUB = +(q.get('sub') || 4), GQ = +(q.get('gq') || 1);
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(W, HH); document.body.appendChild(renderer.domElement);
renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.autoClear = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, W / HH, .08, 5000);
const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
const rtS = new THREE.WebGLRenderTarget(W, HH, { ...HF, samples: +(q.get('msaa') ?? 0) }); rtS.depthTexture = new THREE.DepthTexture(W, HH, THREE.FloatType);
const rtF = new THREE.WebGLRenderTarget(W, HH, { ...HF, depthBuffer: false }), rtD = new THREE.WebGLRenderTarget(W, HH, { ...HF, depthBuffer: false }), rtA = new THREE.WebGLRenderTarget(W, HH, { ...HF, depthBuffer: false });
const rtV = new THREE.WebGLRenderTarget(W >> 2, HH >> 2, { ...HF, depthBuffer: false }), rtH = new THREE.WebGLRenderTarget(W >> 1, HH >> 1, { ...HF, depthBuffer: false }), rtB = new THREE.WebGLRenderTarget(W >> 1, HH >> 1, { ...HF, depthBuffer: false });
// Eigene Sonnen-Schattenkarte für Gras und Nebel
const SM = 1536, rtSh = new THREE.WebGLRenderTarget(SM, SM, { depthBuffer: true }); rtSh.depthTexture = new THREE.DepthTexture(SM, SM, THREE.FloatType); U.uShMap.value = rtSh.depthTexture;
const sunCam = new THREE.OrthographicCamera(-7, 7, 4.2, -4.2, .1, 60), depthMat = new THREE.MeshBasicMaterial();
const SR = o.shadow || 1.6, sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR, near: .5, far: 40 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .012; sun.shadow.radius = 2; scene.add(sun, sun.target);
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const quad = (fs, un, o = {}) => { const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: un, depthTest: false, depthWrite: false, toneMapped: false, ...o }); const f = new FullScreenQuad(m); f.u = un; return f };
const RAY = `uniform mat4 uIP, uCW; uniform sampler2D tDepth; varying vec2 vUv; uniform vec3 uCam;
float lin(float z){ float n=.08,f=5000.; return 2.*n*f/(f+n-(z*2.-1.)*(f-n)); }
vec3 dirV(){ vec4 p=uIP*vec4(vUv*2.-1.,1.,1.); return normalize(p.xyz/p.w); }`;
const cu = { uIP: { value: camera.projectionMatrixInverse }, uCW: { value: camera.matrixWorld }, tDepth: { value: rtS.depthTexture }, uCam: { value: camera.position }, uK: { value: 0 }, uSunS: { value: new THREE.Vector3() }, uFog: { value: 1 } };
const passV = quad(`${RAY}${NOISE}${SKY} uniform sampler2D uShMap; uniform mat4 uShMat; uniform float uK, uFog; uniform vec3 uSunS;
  float sv(vec3 p){ vec4 q=uShMat*vec4(p,1.); vec3 c=q.xyz*.5+.5; if(any(lessThan(c.xy,vec2(0.)))||any(greaterThan(c.xy,vec2(1.)))||c.z>1.) return 1.; return texture2D(uShMap,c.xy).r<c.z-.001?0.:1.; }
  void main(){ vec3 dv=dirV(); float z=lin(texture2D(tDepth,vUv).r); float L=min(z/-dv.z,46.); vec3 d=normalize((uCW*vec4(dv,0.)).xyz);
    float j=fract(h21(gl_FragCoord.xy)+uK*.618); float T=1.; vec3 S=vec3(0.); float m=max(dot(d,uSun),0.); float ph=.08+.26*pow(m,6.)+.30*pow(m,40.); vec3 amb=hazeCol(d)*.36;
    const int N=18; float pr=0.; for(int i=0;i<N;i++){ float u=(float(i)+j)/float(N); float s=L*u*u; float ds=L*2.*u/float(N); vec3 p=uCam+d*s; float hy=p.y+.15; 
      float n=.35+1.3*vn3(p*vec3(.38,.9,.38)+vec3(-uT*.22,0.,uT*.10)); float dn=uFog*(.030*exp(-max(hy,0.)*2.1)*n+.0011*exp(-max(hy,0.)*.12)); float a=1.-exp(-dn*ds); float v=sv(p); S+=T*a*(uSunCol*.62*ph*v+amb); T*=1.-a; }
    gl_FragColor=vec4(S,T); }`, { ...cu, ...shared('uT', 'uSun', 'uSunCol', 'uShMap', 'uShMat') });
const passF = quad(`${RAY}${NOISE}${SKY} uniform sampler2D tC, tV; uniform vec2 uPx; uniform vec3 uSunS; uniform float uFog;
  void main(){ float z0=texture2D(tDepth,vUv).r; float z=lin(z0); vec3 dv=dirV(); float r=z/-dv.z; vec3 d=normalize((uCW*vec4(dv,0.)).xyz); vec3 c=texture2D(tC,vUv).rgb;
    if(z<4200.){ float y0=uCam.y+24., y1=max(y0+d.y*r,0.); float hm=26.; float den=.00042+.0026*(abs(y1-y0)>.5?(exp(-y0/hm)-exp(-y1/hm))*hm/(y1-y0):exp(-y0/hm)); float a=1.-exp(-max(r-25.,0.)*den*.62); // Luftperspektive und Talnebel
      vec2 wp=(uCam.xz+d.xz*r); float mist=smoothstep(.40,.75,fbm3(wp*.011+vec2(uT*.02,0.)))*smoothstep(12.,-20.,uCam.y+d.y*r)*smoothstep(70.,240.,r)*.30*(1.-.8*step(dot(vec2(wp.y,abs(wp.x)),vec2(.95,-3.4)),1e5)*smoothstep(.0,.2,dot(normalize(vec2(d.x,d.z)),normalize(uSun.xz))-.93)); a=1.-(1.-a)*(1.-mist); c=mix(c,hazeCol(normalize(vec3(d.x,max(d.y,.0)*.4+.01,d.z)))*.86,min(a,.93)); }
    vec4 v=vec4(0.); float ws=1e-4; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ vec2 o=vUv+vec2(float(i),float(j))*uPx*4.; float zz=lin(texture2D(tDepth,o).r); float w=exp(-abs(log(zz/z))*5.)+.002; v+=texture2D(tV,o)*w; ws+=w; } v/=ws;
    c=c*v.a+v.rgb;
    if(uSunS.z>0.){ vec2 dl=(uSunS.xy-vUv); float g=0.,dc=1.; float jj=h21(gl_FragCoord.xy+uT*37.); for(int i=0;i<22;i++){ vec2 p=vUv+dl*(float(i)+jj)/22.*.95; float s=step(.99999,texture2D(tDepth,p).r)*exp(-dot((p-uSunS.xy)*vec2(1.78,1.),(p-uSunS.xy)*vec2(1.78,1.))*22.); g+=s*dc; dc*=.965; } c+=vec3(1.,.50,.18)*g/22.*.42*uSunS.z; }
    gl_FragColor=vec4(min(c,vec3(40.)),1.); }`, { ...cu, ...shared('uT', 'uSun', 'uSunCol'), tC: { value: rtS.texture }, tV: { value: rtV.texture }, uPx: { value: new THREE.Vector2(1 / W, 1 / HH) } });
const dofU = { uFoc: { value: 5 }, uAp: { value: 0 } };
const COC = `uniform float uFoc, uAp; float coc(float z){ return clamp(uAp*(z-uFoc)/z,-22.,16.); }`; // in Pixeln der halben Auflösung
const passH = quad(`${RAY}${COC} uniform sampler2D tC; void main(){ gl_FragColor=vec4(min(texture2D(tC,vUv).rgb,vec3(18.)),coc(lin(texture2D(tDepth,vUv).r))); }`, { ...cu, ...dofU, tC: { value: rtF.texture } });
const passB = quad(`varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; uniform float uK; void main(){ vec4 c0=texture2D(tC,vUv); float cc=abs(c0.a); vec3 col=c0.rgb; float tot=1., near=0.; 
    const int N=34; for(int i=0;i<N;i++){ float r=sqrt((float(i)+.5)/float(N))*22., a=float(i)*2.39996+uK*1.7; vec4 s=texture2D(tC,vUv+vec2(cos(a),sin(a))*r*uPx); float sc=abs(s.a); float use=s.a>c0.a+.5?min(sc,cc*1.6):sc; float m=smoothstep(r-1.,r+1.,use); float k=(1.+min(dot(s.rgb,vec3(.33)),6.)*.35); col+=mix(col/tot,s.rgb,m)*k; tot+=k; if(s.a<0.) near+=m; }
    gl_FragColor=vec4(col/tot,max(cc,min(near/float(N)*40.,22.))); }`, { tC: { value: rtH.texture }, uPx: { value: new THREE.Vector2(2 / W, 2 / HH) }, uK: cu.uK });
const passM = quad(`varying vec2 vUv; uniform sampler2D tC, tB; uniform float uW; void main(){ vec4 b=texture2D(tB,vUv); vec3 c=mix(texture2D(tC,vUv).rgb,b.rgb,smoothstep(.35,1.5,b.a)); gl_FragColor=vec4(min(c,vec3(30.))*uW,uW); }`, { tC: { value: rtF.texture }, tB: { value: rtB.texture }, uW: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
const bloom = new UnrealBloomPass(new THREE.Vector2(W / 4, HH / 4), .22, .8, 1.5);
const passG = quad(`varying vec2 vUv; uniform sampler2D tC; uniform float uT, uExp; uniform vec2 uRes; uniform vec3 uSunS;
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  vec3 aces(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537, b=v*(.983729*v+.4329510)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
  void main(){ vec2 d=vUv-.5; float r=dot(d,d); vec3 c; c.r=texture2D(tC,vUv+d*.0011*(1.+3.*r)).r; c.g=texture2D(tC,vUv).g; c.b=texture2D(tC,vUv-d*.0011*(1.+3.*r)).b;
    if(uSunS.z>0.){ vec2 q=(vUv-uSunS.xy)*vec2(1.78,1.); c+=vec3(1.,.48,.20)*(.10*exp(-abs(q.y)*70.)*exp(-abs(q.x)*2.6)+.04*exp(-dot(q,q)*9.))*uSunS.z; for(int i=0;i<4;i++){ float k=float(i)*.42-.35; vec2 g=(vUv-mix(vec2(.5),uSunS.xy,-k-.25))*vec2(1.78,1.); float R=.030+.022*float(i); c+=mix(vec3(.9,.45,.2),vec3(.35,.5,.6),float(i)/3.)*smoothstep(R,R*.8,length(g))*.020*uSunS.z; } }
    c=aces(c*uExp); c=pow(c,vec3(1./2.2)); float l=dot(c,vec3(.299,.587,.114));
    c=mix(c,c*vec3(1.05,1.,.92),smoothstep(.25,.9,l)); c+=vec3(.014,.006,.026)*(1.-smoothstep(0.,.45,l)); c=mix(vec3(l),c,1.14); c=mix(c,c*c*(3.-2.*c),.38); c*=1.-r*.62; c+=(h(vUv*uRes+uT*61.)-.5)*.020; gl_FragColor=vec4(c,1.); }`, { tC: { value: rtA.texture }, uT: U.uT, uExp: { value: 1 }, uRes: { value: new THREE.Vector2(W, HH) }, uSunS: cu.uSunS });

let mead; const casters = [], _v = V3(), gh = H;
const cutEnd = t => { for (const c of o.cuts) if (t < c) return c - 1e-4; return 99 };
function setSun(t, k) {
  const [el, az] = o.sun(t), e = el * Math.PI / 180; U.uSun.value.set(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e));
  const low = cl((el - 1) / 5); U.uSunCol.value.setRGB(1, lerp(.40, .52, low), lerp(.12, .23, low)).multiplyScalar(lerp(4.2, 5.4, low));
  const c = o.center(t), ls = V3(U.uSun.value.x, Math.max(U.uSun.value.y, .07), U.uSun.value.z).normalize();
  sunCam.position.copy(c).addScaledVector(V3(ls.x, 0, ls.z).normalize(), -5).addScaledVector(ls, 22); const l = sunCam.position.clone().addScaledVector(ls, -22); sunCam.lookAt(l); sunCam.updateMatrixWorld(true); sunCam.updateProjectionMatrix(); U.uShMat.value.multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse);
  const a = k * 2.4, r = Math.sqrt((k + .5) / SUB); U.uShJit.value.set(Math.cos(a) * r * .0022, Math.sin(a) * r * .0032);
  sun.position.copy(c).addScaledVector(ls, 12).add(V3(Math.cos(a) * r * .22, Math.sin(a) * r * .22, 0)); sun.target.position.copy(c); sun.color.copy(U.uSunCol.value).multiplyScalar(1 / 5); sun.intensity = 5 * 1.9;
}
const api = { scene, casters, camera, renderer, W, HH };
const HAL = [[.5, .333], [.25, .667], [.75, .111], [.125, .444], [.625, .778], [.375, .222], [.875, .556], [.0625, .889], [.5625, .037], [.3125, .37], [.8125, .704], [.1875, .148]];
function frame(t) {
  const c0 = window.CAM || o.cam(t); renderer.setRenderTarget(rtA); renderer.setClearColor(0, 0); renderer.clear();
  for (let k = 0; k < SUB; k++) {
    const tk = Math.min(t + (k + .5) / SUB * .5 / 30, cutEnd(t)); const c = window.CAM || o.cam(tk);
    U.uT.value = tk; setSun(tk, k); const [p1, p2, pr] = o.press(tk); U.uP1.value.set(p1.x, 0, p1.z); U.uP2.value.set(p2.x, 0, p2.z); U.uPR.value = pr; mead.update(tk); o.update(tk, api); tickAll(tk); cu.uFog.value = o.fog ? o.fog(tk) : 1;
    camera.position.copy(c.pos); camera.fov = c.fov; const [jx, jy] = HAL[k % 12]; camera.setViewOffset(W, HH, jx - .5, jy - .5, W, HH); camera.updateProjectionMatrix(); camera.lookAt(c.tgt); if (c.roll) camera.rotateZ(c.roll); camera.updateMatrixWorld(true);
    cu.uK.value = k; dofU.uFoc.value = c.foc || 5; dofU.uAp.value = (c.ap ?? 8) * HH / 1080 * 1.0;
    _v.copy(U.uSun.value).multiplyScalar(1000).add(camera.position).project(camera); const vis = _v.z < 1 ? cl(1.35 - Math.max(Math.abs(_v.x), Math.abs(_v.y))) / 1.0 : 0; cu.uSunS.value.set(_v.x * .5 + .5, _v.y * .5 + .5, Math.min(1, Math.max(0, vis * 2)));
    // Schattenkarte
    const vs = scene.children.map(x => x.visible); scene.children.forEach(x => { if (!casters.includes(x)) x.visible = false }); scene.overrideMaterial = depthMat; renderer.shadowMap.enabled = false; renderer.setRenderTarget(rtSh); renderer.clear(); renderer.render(scene, sunCam); renderer.shadowMap.enabled = true; scene.overrideMaterial = null; scene.children.forEach((x, i) => x.visible = vs[i]);
    renderer.setRenderTarget(rtS); renderer.clear(); renderer.render(scene, camera);
    renderer.setRenderTarget(rtV); passV.render(renderer); renderer.setRenderTarget(rtF); passF.render(renderer); renderer.setRenderTarget(rtH); passH.render(renderer); renderer.setRenderTarget(rtB); passB.render(renderer);
    passM.u.uW.value = 1 / SUB; renderer.setRenderTarget(rtA); passM.render(renderer);
  }
  bloom.renderToScreen = false; bloom.render(renderer, null, rtA, 0, false);
  passG.u.uExp.value = c0.exp || 1; renderer.setRenderTarget(null); passG.render(renderer); return renderer.domElement;
}
const hudC = document.createElement('canvas'); hudC.width = W; hudC.height = HH; const hx = hudC.getContext('2d');
window.KCR_FRAME = (t, qual = .94) => {
  hx.drawImage(frame(t), 0, 0); if (o.overlay) o.overlay(hx, W, HH, t);
  const f = Math.max(1 - t / .6, (t - o.dur + .5) / .5, 0); if (f > 0) { hx.fillStyle = `rgba(0,0,0,${Math.min(1, f)})`; hx.fillRect(0, 0, W, HH) }
  return hudC.toDataURL('image/jpeg', qual);
};
window.KCR_SET = p => { window.CAM = { pos: V3(...p.pos), tgt: V3(...p.tgt), fov: p.fov || 40, ap: 0 } };
window.KCR_DURATION = o.dur;
(async () => {
  U.uSun.value.set(0, .14, .99).normalize(); buildLand(scene); await loadAssets(); mead = buildMeadow(scene, GQ, o.meadow || {}); api.mead = mead; await o.build(api);
  // Umgebungslicht für die Figuren aus dem eigenen Himmel
  const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: shared('uT', 'uSun', 'uSunCol'), vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vD; ${NOISE}${SKY} void main(){ vec3 d=normalize(vD); vec3 c=d.y>0.?min(sky(d,0.),vec3(3.)):mix(hazeCol(d)*.5,vec3(.13,.11,.05),smoothstep(0.,-.25,d.y)); gl_FragColor=vec4(c,1.); }` })));
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, .02).texture; scene.environmentIntensity = 1.0;
  window.KCR_READY = 1;
})().catch(e => console.error('INIT', e.stack || e));
}

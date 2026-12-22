// "Sonnenuntergang": Bildaufbau aus mehreren Teilbildern je Frame (Bewegungsunschärfe, weiche Schatten, Kantenglättung),
// Raymarching-Nebel mit Schattenkarte, Lichtstrahlen, Tiefenschärfe, Bloom, Filmfarben
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { V3, cl, lerp, sm, eio, sstep, curve } from '../util.js';
import { loadAssets } from '../chars.js';
import { U, NOISE, SKY, shared } from './glsl.js';
import { buildLand, H } from './land.js';
import { buildMeadow } from './meadow.js';
import { buildFilm } from './film.js';
import { TL, ZEND, walkZ } from './time.js';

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
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: .5, far: 30 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .012; sun.shadow.radius = 2; scene.add(sun, sun.target);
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

let film, mead, envSet = false; const casters = []; const _v = V3(), _m = new THREE.Matrix4();
const gh = (x, z) => H(x, z);
// Kamerafahrten
function cam(t) {
  if (t < TL.hands) { const u = t / TL.hands, e = sm(u), z = walkZ(t); const pz = z - lerp(5.6, 4.3, e), px = lerp(-1.75, -.75, e); return { pos: V3(px, gh(px, pz) + lerp(.45, 2.0, eio(cl(u * 1.05))), pz), tgt: V3(lerp(.55, .22, e), lerp(1.25, 1.22, e), z + 3), fov: 40, foc: z - pz, ap: 7.5, exp: .92 } }
  if (t < TL.front) { const u = (t - TL.hands) / (TL.front - TL.hands), z = walkZ(t); return { pos: V3(lerp(-.16, .10, u), gh(0, z) + lerp(.80, .72, u), z - 1.55), tgt: V3(lerp(.03, -.01, u), gh(0, z) + .93, z + .1), fov: 31, foc: 1.6, ap: 22, exp: .86 } }
  if (t < TL.sit) { const u = (t - TL.front) / (TL.sit - TL.front), z = walkZ(t); return { pos: V3(lerp(.75, -.35, sm(u)), gh(0, z) + lerp(1.42, 1.60, u), z + lerp(2.75, 2.05, sm(u))), tgt: V3(lerp(0, .06, u), gh(0, z) + lerp(1.42, 1.60, sm(u)), z), fov: 29, foc: lerp(2.75, 2.05, sm(u)), ap: 17, exp: 1.12 } }
  if (t < TL.back) { const u = (t - TL.sit) / (TL.back - TL.sit), e = sm(u); return { pos: V3(lerp(-3.4, -2.9, e), gh(-3, 0) + lerp(1.15, .72, e), lerp(-.7, -1.0, e)), tgt: V3(lerp(.12, .15, e), lerp(1.02, .62, e), ZEND + .35), fov: 36, foc: 3.9, ap: 8, exp: .95 } }
  const u = (t - TL.back) / (TL.dur - TL.back), e = sm(u); const pz = ZEND - lerp(2.7, 3.9, e), px = lerp(.32, -.12, e); return { pos: V3(px, gh(px, pz) + lerp(.95, 1.75, e), pz), tgt: V3(lerp(.10, .02, e), lerp(.86, .75, e), ZEND + 2), fov: lerp(38, 42, e), foc: ZEND - pz, ap: 9, exp: .92 };
}
const elev = t => t < TL.front ? lerp(5.6, 5.0, t / 6) : t < TL.back ? 8.5 : lerp(3.0, 1.35, sm((t - TL.back) / 3.6)); // Sonnenstand in Grad, sinkt am Ende sichtbar
function setSun(t, k) {
  const e = elev(t) * Math.PI / 180, az = t < TL.front ? -.02 : t < TL.sit ? .72 : .02; U.uSun.value.set(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e));
  const low = cl((elev(t) - 1) / 5); U.uSunCol.value.setRGB(1, lerp(.40, .52, low), lerp(.12, .23, low)).multiplyScalar(lerp(4.2, 5.4, low));
  const c = V3(0, .9, t < TL.stop ? walkZ(t) : ZEND), ls = V3(U.uSun.value.x, Math.max(U.uSun.value.y, .07), U.uSun.value.z).normalize();
  sunCam.position.copy(c).add(V3(0, 0, -7)).addScaledVector(ls, 22); sunCam.lookAt(c.x, c.y, c.z - 7); sunCam.updateMatrixWorld(true); sunCam.updateProjectionMatrix(); U.uShMat.value.multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse);
  const a = k * 2.4, r = Math.sqrt((k + .5) / SUB); U.uShJit.value.set(Math.cos(a) * r * .0022, Math.sin(a) * r * .0032);
  sun.position.copy(c).addScaledVector(ls, 12).add(V3(Math.cos(a) * r * .22, Math.sin(a) * r * .22, 0)); sun.target.position.copy(c); sun.color.copy(U.uSunCol.value).multiplyScalar(1 / 5); sun.intensity = 5 * 1.9;
}
function placeButterfly(t) { const b = mead.butter; b.visible = t > 6.2 && t < 11.4; if (!b.visible) return; const top = film.headTop(film.thor, V3()), k = sm((t - 6.4) / (TL.land - 6.4)); const fly = V3(top.x + .62 * (1 - k) + Math.sin(t * 5.1) * .07 * (1 - k), top.y + .30 * Math.sin(Math.PI * k) * (1 - k) + .10 * (1 - k) + Math.sin(t * 7.3) * .05 * (1 - k), top.z + .28 * (1 - k)); b.position.copy(fly).y += .010; b.rotation.set(-.25 * k, lerp(-1.2, .5, k), 0); b.scale.setScalar(1.5); b.flap(k < .98 ? Math.sin(t * 40) * .9 + .35 : .85 + .45 * Math.sin(t * 5.5)) }
const HAL = [[.5, .333], [.25, .667], [.75, .111], [.125, .444], [.625, .778], [.375, .222], [.875, .556], [.0625, .889], [.5625, .037], [.3125, .37], [.8125, .704], [.1875, .148]];
function frame(t) {
  const c0 = window.CAM || cam(t); renderer.setRenderTarget(rtA); renderer.setClearColor(0, 0); renderer.clear();
  for (let k = 0; k < SUB; k++) {
    const tk = Math.min(t + (k + .5) / SUB * .5 / 30, t < TL.hands ? TL.hands - 1e-4 : t < TL.front ? TL.front - 1e-4 : t < TL.sit ? TL.sit - 1e-4 : t < TL.back ? TL.back - 1e-4 : 99); const c = window.CAM || cam(tk);
    U.uT.value = tk; setSun(tk, k); film.update(tk); mead.update(tk); placeButterfly(tk);
    const z = walkZ(tk), s = sm((tk - TL.sit0 - .5) / 1.1); U.uP1.value.set(-lerp(.335, .265, s), 0, z + s * .12); U.uP2.value.set(lerp(.335, .265, s), 0, z + s * .12); U.uPR.value = lerp(.13, .44, s);
    camera.position.copy(c.pos); camera.fov = c.fov; const [jx, jy] = HAL[k % 12]; camera.setViewOffset(W, HH, jx - .5, jy - .5, W, HH); camera.updateProjectionMatrix(); camera.lookAt(c.tgt); camera.updateMatrixWorld(true);
    cu.uK.value = k; dofU.uFoc.value = c.foc || 5; dofU.uAp.value = (c.ap ?? 8) * HH / 1080 * 1.0;
    _v.copy(U.uSun.value).multiplyScalar(1000).add(camera.position).project(camera); const vis = _v.z < 1 ? cl(1.35 - Math.max(Math.abs(_v.x), Math.abs(_v.y))) / 1.0 : 0; cu.uSunS.value.set(_v.x * .5 + .5, _v.y * .5 + .5, Math.min(1, Math.max(0, vis * 2)));
    // Schattenkarte
    const vs = scene.children.map(o => o.visible); scene.children.forEach(o => { if (!casters.includes(o)) o.visible = false }); scene.overrideMaterial = depthMat; renderer.shadowMap.enabled = false; renderer.setRenderTarget(rtSh); renderer.clear(); renderer.render(scene, sunCam); renderer.shadowMap.enabled = true; scene.overrideMaterial = null; scene.children.forEach((o, i) => o.visible = vs[i]);
    renderer.setRenderTarget(rtS); renderer.clear(); renderer.render(scene, camera);
    renderer.setRenderTarget(rtV); passV.render(renderer); renderer.setRenderTarget(rtF); passF.render(renderer); renderer.setRenderTarget(rtH); passH.render(renderer); renderer.setRenderTarget(rtB); passB.render(renderer);
    passM.u.uW.value = 1 / SUB; renderer.setRenderTarget(rtA); passM.render(renderer);
  }
  bloom.renderToScreen = false; bloom.render(renderer, null, rtA, 0, false);
  passG.u.uExp.value = c0.exp || 1; renderer.setRenderTarget(null); passG.render(renderer); return renderer.domElement;
}
const hudC = document.createElement('canvas'); hudC.width = W; hudC.height = HH; const hx = hudC.getContext('2d');
window.KCR_FRAME = (t, qual = .94) => {
  hx.drawImage(frame(t), 0, 0); const k = W / 1920;
  const a = sm((t - TL.text) / .7); if (a > 0) { hx.save(); hx.globalAlpha = a; hx.textAlign = 'center'; hx.fillStyle = '#fff3df'; hx.shadowColor = 'rgba(40,12,0,.55)'; hx.shadowBlur = 26 * k; hx.font = `500 ${46 * k}px "Inter Display", Inter, sans-serif`; hx.letterSpacing = `${1.5 * k}px`; hx.fillText('Kurze LAN-Pause.', W / 2, HH - 58 * k); hx.restore() }
  const f = Math.max(1 - t / .6, (t - TL.dur + .5) / .5, 0); if (f > 0) { hx.fillStyle = `rgba(0,0,0,${Math.min(1, f)})`; hx.fillRect(0, 0, W, HH) }
  return hudC.toDataURL('image/jpeg', qual);
};
window.KCR_SET = o => { window.CAM = { pos: V3(...o.pos), tgt: V3(...o.tgt), fov: o.fov || 40, ap: 0 } };
window.KCR_DURATION = TL.dur; window.KCR_EVENTS = () => ({ TL });
(async () => {
  U.uSun.value.set(0, .14, .99).normalize(); buildLand(scene); await loadAssets(); film = buildFilm(scene); mead = buildMeadow(scene, GQ); casters.push(film.michi.root, film.thor.root);
  // Umgebungslicht für die Figuren aus dem eigenen Himmel
  const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: shared('uT', 'uSun', 'uSunCol'), vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vD; ${NOISE}${SKY} void main(){ vec3 d=normalize(vD); vec3 c=d.y>0.?min(sky(d,0.),vec3(3.)):mix(hazeCol(d)*.5,vec3(.13,.11,.05),smoothstep(0.,-.25,d.y)); gl_FragColor=vec4(c,1.); }` })));
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, .02).texture; scene.environmentIntensity = 1.0;
  window.KCR_READY = 1;
})().catch(e => console.error('INIT', e.stack || e));

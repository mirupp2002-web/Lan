// Kino-Bühne für Innenräume der Serie: mehrere Teilbilder je Frame (Bewegungsunschärfe, weiche Schatten, Kantenglättung),
// Raymarching-Dunst mit Schattenkarte (Lichtbahnen durch Fenster), Tiefenschärfe, Bloom, Filmfarben
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { V3, cl, sm } from '../util.js';
import { tickAll } from './hd.js';
import { U, NOISE, SKY, shared } from '../sonne/glsl.js';

export function makeStage(o) {
  const q = new URLSearchParams(location.search), W = +q.get('w') || 1920, HH = +q.get('h') || 1080, SUB = +(q.get('sub') || 4), FAR = 5000, NEAR = .05;
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(W, HH); document.body.appendChild(renderer.domElement);
  renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.autoClear = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, W / HH, NEAR, FAR), HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const rt = (d, x = {}) => new THREE.WebGLRenderTarget(Math.floor(W / d), Math.floor(HH / d), { ...HF, depthBuffer: false, ...x });
  const rtS = rt(1, { depthBuffer: true }); rtS.depthTexture = new THREE.DepthTexture(W, HH, THREE.FloatType);
  const rtF = rt(1), rtA = rt(1), rtV = rt(4), rtH = rt(2), rtB = rt(2);
  const SM = 2048, rtSh = new THREE.WebGLRenderTarget(SM, SM, { depthBuffer: true }); rtSh.depthTexture = new THREE.DepthTexture(SM, SM, THREE.FloatType); U.uShMap.value = rtSh.depthTexture;
  const sunCam = new THREE.OrthographicCamera(-o.sunR, o.sunR, o.sunR, -o.sunR, .1, 60), depthMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(2560, 2560); Object.assign(sun.shadow.camera, { left: -o.sunR, right: o.sunR, top: o.sunR, bottom: -o.sunR, near: .5, far: 60 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .015; sun.shadow.radius = 2; scene.add(sun, sun.target);
  const quad = (fs, un, x = {}) => { const f = new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: fs, uniforms: un, depthTest: false, depthWrite: false, toneMapped: false, ...x })); f.u = un; return f };
  const RAY = `uniform mat4 uIP, uCW; uniform sampler2D tDepth; varying vec2 vUv; uniform vec3 uCam; float lin(float z){ float n=${NEAR.toFixed(3)},f=${FAR.toFixed(1)}; return 2.*n*f/(f+n-(z*2.-1.)*(f-n)); } vec3 dirV(){ vec4 p=uIP*vec4(vUv*2.-1.,1.,1.); return normalize(p.xyz/p.w); }`;
  const cu = { uIP: { value: camera.projectionMatrixInverse }, uCW: { value: camera.matrixWorld }, tDepth: { value: rtS.depthTexture }, uCam: { value: camera.position }, uK: { value: 0 }, uFog: { value: o.fog ?? .03 }, uAmb: { value: new THREE.Color(...(o.fogAmb || [.1, .08, .08])) } };
  const passV = quad(`${RAY}${NOISE}${SKY} uniform sampler2D uShMap; uniform mat4 uShMat; uniform float uK, uFog; uniform vec3 uAmb;
    float sv(vec3 p){ vec4 q=uShMat*vec4(p,1.); vec3 c=q.xyz*.5+.5; if(any(lessThan(c.xy,vec2(0.)))||any(greaterThan(c.xy,vec2(1.)))||c.z>1.) return 0.; return texture2D(uShMap,c.xy).r<c.z-.001?0.:1.; }
    void main(){ vec3 dv=dirV(); float z=lin(texture2D(tDepth,vUv).r); float L=min(z/-dv.z,${(o.fogDist || 14).toFixed(1)}); vec3 d=normalize((uCW*vec4(dv,0.)).xyz); float j=fract(h21(gl_FragCoord.xy)+uK*.618), T=1.; vec3 S=vec3(0.); float m=max(dot(d,uSun),0.); float ph=.16+${(o.phase ?? .75).toFixed(2)}*pow(m,4.);
      const int N=26; for(int i=0;i<N;i++){ float u=(float(i)+j)/float(N), s=L*u, ds=L/float(N); vec3 p=uCam+d*s; float n=.45+1.1*vn3(p*vec3(.9,1.3,.9)+vec3(-uT*.10,uT*.03,uT*.06)); float a=1.-exp(-uFog*n*ds); S+=T*a*(uSunCol*ph*sv(p)+uAmb); T*=1.-a; } gl_FragColor=vec4(S,T); }`, { ...cu, ...shared('uT', 'uSun', 'uSunCol', 'uShMap', 'uShMat') });
  const px = { value: new THREE.Vector2(1 / W, 1 / HH) };
  const passF = quad(`${RAY} uniform sampler2D tC, tV; uniform vec2 uPx; void main(){ float z=lin(texture2D(tDepth,vUv).r); vec3 c=texture2D(tC,vUv).rgb; vec4 v=vec4(0.); float ws=1e-4; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ vec2 q=vUv+vec2(float(i),float(j))*uPx*4.; float w=exp(-abs(log(lin(texture2D(tDepth,q).r)/z))*5.)+.002; v+=texture2D(tV,q)*w; ws+=w; } v/=ws; gl_FragColor=vec4(min(c*v.a+v.rgb,vec3(40.)),1.); }`, { ...cu, tC: { value: rtS.texture }, tV: { value: rtV.texture }, uPx: px });
  const dofU = { uFoc: { value: 5 }, uAp: { value: 0 } };
  const passH = quad(`${RAY} uniform float uFoc, uAp; uniform sampler2D tC; void main(){ float z=lin(texture2D(tDepth,vUv).r); gl_FragColor=vec4(min(texture2D(tC,vUv).rgb,vec3(18.)),clamp(uAp*(z-uFoc)/z,-22.,18.)); }`, { ...cu, ...dofU, tC: { value: rtF.texture } });
  const passB = quad(`varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; uniform float uK; void main(){ vec4 c0=texture2D(tC,vUv); float cc=abs(c0.a); vec3 col=c0.rgb; float tot=1., near=0.;
    const int N=40; for(int i=0;i<N;i++){ float r=sqrt((float(i)+.5)/float(N))*22., a=float(i)*2.39996+uK*1.7; vec4 s=texture2D(tC,vUv+vec2(cos(a),sin(a))*r*uPx); float sc=abs(s.a); float use=s.a>c0.a+.5?min(sc,cc*1.6):sc; float m=smoothstep(r-1.,r+1.,use); float k=1.+min(dot(s.rgb,vec3(.33)),6.)*.35; col+=mix(col/tot,s.rgb,m)*k; tot+=k; if(s.a<0.) near+=m; }
    gl_FragColor=vec4(col/tot,max(cc,min(near/float(N)*40.,22.))); }`, { tC: { value: rtH.texture }, uPx: { value: new THREE.Vector2(2 / W, 2 / HH) }, uK: cu.uK });
  const passM = quad(`varying vec2 vUv; uniform sampler2D tC, tB; uniform float uW; void main(){ vec4 b=texture2D(tB,vUv); vec3 c=mix(texture2D(tC,vUv).rgb,b.rgb,smoothstep(.35,1.5,b.a)); gl_FragColor=vec4(min(c,vec3(${(o.hi ?? 30).toFixed(1)}))*uW,uW); }`, { tC: { value: rtF.texture }, tB: { value: rtB.texture }, uW: { value: 1 / SUB } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
  const bloom = new UnrealBloomPass(new THREE.Vector2(W / 4, HH / 4), o.bloom ?? .28, .8, o.bloomT ?? 1.4); bloom.renderToScreen = false;
  const passG = quad(`varying vec2 vUv; uniform sampler2D tC; uniform float uT, uExp; uniform vec2 uRes; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    vec3 aces(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537, b=v*(.983729*v+.4329510)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
    void main(){ vec2 d=vUv-.5; float r=dot(d,d); vec3 c; c.r=texture2D(tC,vUv+d*.0011*(1.+3.*r)).r; c.g=texture2D(tC,vUv).g; c.b=texture2D(tC,vUv-d*.0011*(1.+3.*r)).b; c=aces(c*uExp); c=pow(c,vec3(1./2.2)); float l=dot(c,vec3(.299,.587,.114));
      c=mix(c,c*vec3(1.05,1.,.92),smoothstep(.25,.9,l)); c+=vec3(.014,.006,.026)*(1.-smoothstep(0.,.45,l)); c=mix(vec3(l),c,1.12); c=mix(c,c*c*(3.-2.*c),.30); c*=1.-r*.62; c+=(h(vUv*uRes+uT*61.)-.5)*.020; gl_FragColor=vec4(c,1.); }`, { tC: { value: rtA.texture }, uT: U.uT, uExp: { value: 1 }, uRes: { value: new THREE.Vector2(W, HH) } });
  const HAL = [[.5, .333], [.25, .667], [.75, .111], [.125, .444], [.625, .778], [.375, .222], [.875, .556], [.0625, .889]], casters = [];
  const cv = document.createElement('canvas'); cv.width = W; cv.height = HH; const hx = cv.getContext('2d'), ctr = o.center || V3();
  U.uSun.value.copy(o.sunDir).normalize(); U.uSunCol.value.setRGB(...o.sunCol);
  const cutEnd = t => { for (const c of o.cuts) if (t < c) return c - 1e-4; return o.dur };
  function frame(t) {
    const c0 = window.CAM || o.cam(t); renderer.setRenderTarget(rtA); renderer.setClearColor(0, 0); renderer.clear();
    for (let k = 0; k < SUB; k++) {
      const tk = Math.min(t + (k + .5) / SUB * .5 / 30, cutEnd(t)), c = window.CAM || o.cam(tk); U.uT.value = tk; o.update(tk, camera, stage); tickAll(tk);
      const a = k * 2.4, r = Math.sqrt((k + .5) / SUB), ls = U.uSun.value; sun.position.copy(ctr).addScaledVector(ls, 28).add(V3(Math.cos(a) * r * .16, Math.sin(a) * r * .16, 0)); sun.target.position.copy(ctr); sun.color.copy(U.uSunCol.value).multiplyScalar(1 / 5); sun.intensity = 5 * 2.2;
      sunCam.position.copy(ctr).addScaledVector(ls, 28); sunCam.lookAt(ctr); sunCam.updateMatrixWorld(true); U.uShMat.value.multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse);
      camera.position.copy(c.pos); camera.fov = c.fov; const [jx, jy] = HAL[k % 8]; camera.setViewOffset(W, HH, jx - .5, jy - .5, W, HH); camera.updateProjectionMatrix(); camera.lookAt(c.tgt); if (c.roll) camera.rotateZ(c.roll); camera.updateMatrixWorld(true);
      cu.uK.value = k; dofU.uFoc.value = c.foc || 5; dofU.uAp.value = (c.ap ?? 8) * HH / 1080;
      const vs = scene.children.map(x => x.visible); scene.children.forEach(x => { if (!casters.includes(x)) x.visible = false }); scene.overrideMaterial = depthMat; renderer.shadowMap.enabled = false; renderer.setRenderTarget(rtSh); renderer.clear(); renderer.render(scene, sunCam); renderer.shadowMap.enabled = true; scene.overrideMaterial = null; scene.children.forEach((x, i) => x.visible = vs[i]);
      renderer.setRenderTarget(rtS); renderer.clear(); renderer.render(scene, camera);
      for (const [p, target] of [[passV, rtV], [passF, rtF], [passH, rtH], [passB, rtB], [passM, rtA]]) { renderer.setRenderTarget(target); p.render(renderer) }
    }
    bloom.render(renderer, null, rtA, 0, false); passG.u.uExp.value = c0.exp || 1; renderer.setRenderTarget(null); passG.render(renderer); return renderer.domElement;
  }
  const stage = { W, HH, scene, camera, renderer, casters, sun, fog: cu };
  window.KCR_FRAME = (t, qual = .94) => { hx.drawImage(frame(t), 0, 0); if (o.overlay) o.overlay(hx, W, HH, t); const f = Math.max(1 - t / .6, (t - o.dur + .5) / .5, 0); if (f > 0) { hx.fillStyle = `rgba(0,0,0,${Math.min(1, f)})`; hx.fillRect(0, 0, W, HH) } return cv.toDataURL('image/jpeg', qual) };
  window.KCR_SET = p => { window.CAM = { pos: V3(...p.pos), tgt: V3(...p.tgt), fov: p.fov || 40, ap: 0, exp: 1 } };
  window.KCR_DURATION = o.dur; return stage;
}
// Schlusszeile im Stil der Serie
export function caption(x, W, HH, t, t0, text) { const a = sm((t - t0) / .7), k = W / 1920; if (a <= 0) return; x.save(); x.globalAlpha = a; x.textAlign = 'center'; x.fillStyle = '#fff3df'; x.shadowColor = 'rgba(40,12,0,.65)'; x.shadowBlur = 26 * k; x.font = `500 ${46 * k}px "Inter Display", Inter, sans-serif`; x.letterSpacing = `${1.5 * k}px`; x.fillText(text, W / 2, HH - 58 * k); x.restore() }

// Killcam "Cinema": Michi holt ein Ace – fotorealistisch gerendert, rein zeitabhängig (KCR_FRAME(t))
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { loadBase, makeChar, makeRifle, resetPose, ik2, pointBone, aimForward, eyeWorld, headWorld, V3, BASE } from './chars.js';
import { makeMaterials, buildWorld, dustSprite } from './world.js';
import { Points, burst, drawBurst, Confetti, flashTex, sparkTex } from './fx.js';
import { makeHud } from './hud.js';

const q = new URLSearchParams(location.search), W = +q.get('w') || 1920, H = +q.get('h') || 1080;
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
const sm = k => { k = cl(k); return k * k * (3 - 2 * k) };
const eio = k => { k = cl(k); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2 };
const eOut = k => 1 - Math.pow(1 - cl(k), 3);
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const D = 28.6;

// ---------- Drehbuch (Filmzeit in Sekunden) ----------
const KILLS = [
  { id: 'xari', name: 'Xari', aim0: 3.15, ts: 3.9, th: 4.4, pos: [4.4, 0, 10.5], gear: 'cap', hs: true },
  { id: 'loises', name: 'Loises', aim0: 6.45, ts: 7.05, th: 7.55, pos: [-2.6, 0, 12.6], gear: 'hair', hs: true },
  { id: 'lugga', name: 'Lugga', aim0: 9.45, ts: 10.05, th: 10.5, pos: [1.6, .5, 14.6], gear: 'helmet', hs: true },
  { id: 'rupp', name: 'Rupp', aim0: 12.2, ts: 13.2, th: 13.65, pos: [-3.6, 0, 21.6], gear: 'helmet', hs: true },
  { id: 'thorsten', name: 'Thorsten Reichart', aim0: 15.6, ts: 17.0, th: 18.6, pos: [1.0, 0, 27.5], gear: 'helmet', hs: true },
];
const T_ACE = 19.5, T_END = D;
// Zeitlupe: Geschwindigkeitskurve → Weltzeit tw
const SPEED = [[0, 1]];
KILLS.forEach((k, i) => {
  const slow = i === 4 ? .28 : .24;
  SPEED.push([k.ts - (i === 4 ? 1.0 : .15), 1], [k.ts - (i === 4 ? 0.2 : 0), slow], [k.th + (i === 4 ? 2.3 : 1.2), slow], [k.th + (i === 4 ? 3.3 : 2.0), 1]);
});
SPEED.push([22.0, 1], [24.5, .55], [D, .55]);
SPEED.sort((a, b) => a[0] - b[0]);
const spd = t => { for (let i = 1; i < SPEED.length; i++) if (t <= SPEED[i][0]) { const a = SPEED[i - 1], b = SPEED[i]; return lerp(a[1], b[1], (t - a[0]) / Math.max(1e-6, b[0] - a[0])) } return SPEED[SPEED.length - 1][1] };
const TW = [0]; const TWN = 240; for (let i = 1; i <= D * TWN + 4; i++) TW.push(TW[i - 1] + spd((i - .5) / TWN) / TWN);
const tw = t => { const x = cl(t, 0, D) * TWN, i = Math.floor(x); return TW[i] + (TW[Math.min(i + 1, TW.length - 1)] - TW[i]) * (x - i) };

// ---------- Three-Grundaufbau ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H); document.body.appendChild(renderer.domElement);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .78;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0xd8c7a3, .0058);
const camera = new THREE.PerspectiveCamera(40, W / H, .04, 220);
scene.add(camera);

const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: +(q.get('msaa') ?? 4) });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bokeh = new BokehPass(scene, camera, { focus: 10, aperture: .0002, maxblur: .012 }); composer.addPass(bokeh);
const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), .26, .55, .92); composer.addPass(bloom);
composer.addPass(new OutputPass());
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, aberr: { value: .0018 }, vig: { value: .5 }, grain: { value: .05 }, flash: { value: 0 }, fade: { value: 0 }, sat: { value: 1.06 }, res: { value: new THREE.Vector2(W, H) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, aberr, vig, grain, flash, fade, sat; uniform vec2 res; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
  void main(){ vec2 d=vUv-.5; float r=dot(d,d);
    vec3 c; c.r=texture2D(tDiffuse, vUv+d*aberr*(1.+r*3.)).r; c.g=texture2D(tDiffuse, vUv).g; c.b=texture2D(tDiffuse, vUv-d*aberr*(1.+r*3.)).b;
    float l=dot(c, vec3(.299,.587,.114)); c=mix(vec3(l), c, sat);
    // Teal/Orange-Grading
    c=mix(c, c*vec3(1.05,1.0,.93), smoothstep(.2,.9,l)); c=mix(c, c*vec3(.93,1.0,1.07), 1.-smoothstep(.0,.4,l));
    c=(c-.5)*1.06+.5;
    c*=1.-vig*r*1.6;
    float g=h(vUv*res+time*61.)-.5; c+=g*grain*(1.-l*.6);
    c+=flash*vec3(1.,.95,.85); c*=1.-fade;
    gl_FragColor=vec4(max(c,0.),1.); }`,
};
const grade = new ShaderPass(GradeShader); composer.addPass(grade);

// ---------- Welt, Licht ----------
let M, world, sun, key, rim, confetti, dustPts, glowPts, flashSpr, flashLight, tracer, hud;
const chars = {}, guns = {}, victims = [];
const bonePos = {};
async function init() {
  const hdr = await new RGBELoader().loadAsync('/assets/quarry_01_1k.hdr'); hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = hdr; scene.environmentIntensity = .55; scene.background = hdr; scene.backgroundBlurriness = .08; scene.backgroundIntensity = .95;
  await loadBase();
  M = makeMaterials(); world = buildWorld(scene, M);
  sun = new THREE.DirectionalLight(0xffe2b4, 4.2); sun.position.set(-30, 26, -16); sun.target.position.set(0, 0, 14);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); const sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 90; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 2;
  scene.add(sun, sun.target);
  key = new THREE.PointLight(0xfff0e0, 0, 12, 1.6); camera.add(key); key.position.set(.5, .5, .3);
  rim = new THREE.SpotLight(0xffd9a0, 0, 20, .5, .7, 1.2); scene.add(rim, rim.target);
  scene.add(new THREE.HemisphereLight(0xbdd4f0, 0xb89a68, .55));
  // Charaktere
  const mk = (id, o) => { const c = makeChar(id, o); chars[id] = c; scene.add(c.root); const gun = makeRifle(); scene.add(gun); guns[id] = gun; return c };
  mk('michi', { top: 0x45452f, bottom: 0x35332a, vest: 0x3d3a2c, scarf: 0x6b6446, hair: 0x7a5a38, eyes: false, skin: 0xe0b8a4 });
  mk('xari', { headgear: 'cap', helmetColor: 0x12151a, top: 0x1f2a3a, bottom: 0x1a2230, vest: 0x22282e, eyes: false, skin: 0xb98660 });
  mk('loises', { hair: 0x241e1a, top: 0x1f2a3a, bottom: 0x1a2230, vest: 0x22282e, eyes: false, skin: 0xcf9d82 });
  mk('lugga', { headgear: 'helmet', helmetColor: 0x1a2332, top: 0x1f2a3a, bottom: 0x1a2230, vest: 0x22282e, eyes: false, skin: 0xe0ad9e });
  mk('rupp', { headgear: 'helmet', helmetColor: 0x1a2332, top: 0x1f2a3a, bottom: 0x1a2230, vest: 0x22282e, eyes: false, skin: 0xd79a89 });
  mk('thorsten', { headgear: 'helmet', helmetColor: 0x1a2332, top: 0x1f2a3a, bottom: 0x1a2230, vest: 0x22282e, eyes: false, skin: 0xb27766 });
  // Effekte
  const dt = dustSprite(); dustPts = new Points(6000, dt, false); glowPts = new Points(1200, sparkTex(), true); scene.add(dustPts.mesh, glowPts.mesh);
  confetti = new Confetti(500); scene.add(confetti.mesh); confetti2 = new Confetti(420, 21); scene.add(confetti2.mesh);
  flashSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); flashSpr.visible = false; scene.add(flashSpr);
  flashLight = new THREE.PointLight(0xffc070, 0, 14, 1.6); scene.add(flashLight);
  tracer = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe9b0, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); tracer.visible = false; scene.add(tracer);
  hud = makeHud(W, H, KILLS);
  // Viewmodel
  buildViewmodel();
  // Sterbe-Anfangspunkte vorberechnen
  for (const k of KILLS) {
    const c = chars[k.id]; k.c = c; k.root0 = V3(...k.pos);
    k.yaw = Math.atan2(-k.pos[0], -k.pos[2]) + (k.id === 'xari' ? .2 : k.id === 'loises' ? -.25 : .1);
    // Position/Trefferpunkt im lebenden Zustand bei th
    poseVictim(k, k.th, true); k.head0 = headWorld(c, V3()); k.eye0 = eyeWorld(c, V3()); k.chest0 = c.b.Spine2.getWorldPosition(V3());
    k.hit = k.eye0.clone().add(V3(0, .03, 0));
    // Helm-/Mützenstart (Weltmatrix)
    if (c.helmet) { c.helmet.updateWorldMatrix(true, false); k.helm0 = { p: c.helmet.getWorldPosition(V3()), q: c.helmet.getWorldQuaternion(new THREE.Quaternion()) } }
    k.dir = V3(k.pos[0], 0, k.pos[2]).normalize();
  }
  await new Promise(r => { const m = THREE.DefaultLoadingManager; if (m.itemsLoaded >= m.itemsTotal) r(); else m.onLoad = () => r() });
  await new Promise(r => setTimeout(r, 600));
}
let confetti2;

// ---------- Viewmodel ----------
let vm, vmGun, vmFlash;
function buildViewmodel() {
  vm = new THREE.Group(); camera.add(vm); vm.visible = false;
  vmGun = makeRifle(); vmGun.rotation.y = Math.PI; vmGun.position.set(.13, -.15, -.5); vmGun.rotation.x = .01; vm.add(vmGun);
  vmGun.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.renderOrder = 10 } });
  const sleeve = new THREE.MeshStandardMaterial({ color: 0x45452f, roughness: .95 }), glove = new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: .7 });
  const seg = (a, b, r, m) => { const g = new THREE.CylinderGeometry(r, r * .9, a.distanceTo(b), 12); const o = new THREE.Mesh(g, m); o.position.copy(a).add(b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize()); return o };
  const gr = V3(.14, -.2, -.46), gf = V3(.14, -.16, -.9);
  vm.add(seg(V3(.5, -.62, .1), V3(.18, -.24, -.4), .05, sleeve)); vm.add(seg(V3(.18, -.24, -.4), gr, .042, glove));
  const hand1 = new THREE.Mesh(new THREE.BoxGeometry(.075, .09, .1), glove); hand1.position.copy(gr).add(V3(.0, .0, -.0)); vm.add(hand1);
  vm.add(seg(V3(-.25, -.62, .0), V3(.0, -.26, -.62), .05, sleeve)); vm.add(seg(V3(.0, -.26, -.62), gf.clone().add(V3(-.01, -.06, .1)), .042, glove));
  const hand2 = new THREE.Mesh(new THREE.BoxGeometry(.09, .08, .13), glove); hand2.position.copy(gf).add(V3(0, -.04, .06)); vm.add(hand2);
  vm.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.renderOrder = 10; o.frustumCulled = false } });
  vmFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); vmFlash.position.set(.13, -.1, -1.4); vmFlash.scale.set(.45, .45, 1); vmFlash.visible = false; vm.add(vmFlash);
}

// ---------- Posen ----------
const UP = V3(0, 1, 0), _a = V3(), _b = V3(), _c = V3();
const restDir = (p, c) => { const r = BASE.rest; return r[c].wp.clone().sub(r[p].wp).normalize() };
function placeGun(gun, c, aim, ofs = 0, kick = 0) {
  const sh = c.b.RightArm.getWorldPosition(V3());
  const fwd = aim.clone().normalize(), right = V3().crossVectors(UP, fwd).normalize(), up = V3().crossVectors(fwd, right).normalize();
  const m = new THREE.Matrix4().makeBasis(right.clone().negate(), up, fwd); // +x des Objekts = links
  gun.quaternion.setFromRotationMatrix(m);
  gun.position.copy(sh).addScaledVector(fwd, .26 - kick).addScaledVector(right, -.075).addScaledVector(up, -.035 + ofs);
  gun.updateMatrixWorld(true);
  return { fwd, right, up };
}
function holdGun(c, gun, aim, kick = 0) {
  const fr = placeGun(gun, c, aim, 0, kick);
  const grip = gun.localToWorld(gun.userData.grip.clone()).addScaledVector(fr.fwd, -.075).addScaledVector(fr.up, .0);
  const fore = gun.localToWorld(gun.userData.fore.clone()).addScaledVector(fr.fwd, -.07).addScaledVector(fr.up, .01);
  const rs = c.b.RightArm.getWorldPosition(V3()), ls = c.b.LeftArm.getWorldPosition(V3());
  ik2(c.b.RightArm, c.b.RightForeArm, c.b.RightHand, grip, rs.clone().addScaledVector(fr.right, .5).addScaledVector(UP, -.5).addScaledVector(fr.fwd, -.2));
  ik2(c.b.LeftArm, c.b.LeftForeArm, c.b.LeftHand, fore, ls.clone().addScaledVector(fr.right, -.35).addScaledVector(UP, -.55).addScaledVector(fr.fwd, -.1));
  // Hand an die Waffe drehen
  return fr;
}
function setRoot(c, pos, yaw) { c.root.position.copy(pos); c.root.rotation.set(0, yaw, 0); c.root.quaternion.setFromEuler(new THREE.Euler(0, yaw, 0)); c.root.updateMatrixWorld(true) }

// Michi: Zielrichtungen über die Zeit
const MICHI_REST = V3(.08, -.05, 1).normalize();
let michiKeys = null;
function buildMichiKeys() {
  michiKeys = [{ t: 0, d: MICHI_REST.clone() }];
  KILLS.forEach((k, i) => {
    const eye = V3(0, 1.65, 0), d = k.hit.clone().sub(eye).normalize();
    michiKeys.push({ t: k.aim0, d: michiKeys[michiKeys.length - 1].d.clone() }, { t: k.aim0 + (i === 4 ? .9 : .38), d });
    michiKeys.push({ t: k.th + .6, d: d.clone() });
  });
  michiKeys.push({ t: 21.0, d: michiKeys[michiKeys.length - 1].d.clone() }, { t: 22.0, d: V3(0, .05, 1).normalize() });
}
function michiAim(t) {
  if (!michiKeys) buildMichiKeys();
  let a = michiKeys[0], b = michiKeys[0];
  for (let i = 1; i < michiKeys.length; i++) { if (t <= michiKeys[i].t) { a = michiKeys[i - 1]; b = michiKeys[i]; break } a = b = michiKeys[i] }
  const k = a === b ? 1 : eio((t - a.t) / Math.max(1e-6, b.t - a.t));
  const d = a.d.clone().lerp(b.d, k).normalize();
  const tt = tw(t); d.x += Math.sin(tt * 1.3) * .003; d.y += Math.sin(tt * 1.7 + 1) * .003;
  return d.normalize();
}
const fireKick = t => { let k = 0; for (const v of KILLS) { const x = t - v.ts; if (x >= 0 && x < .5) k = Math.max(k, Math.exp(-x * 18) * .07) } return k };

function poseMichi(t) {
  const c = chars.michi, g = guns.michi; resetPose(c);
  const aim = michiAim(t);
  const yaw = Math.atan2(aim.x, aim.z) - .32 * (t < 22 ? 1 : 0);
  const hero = t >= 21.6;
  if (!hero) {
    setRoot(c, V3(0, 0, 0), yaw);
    // Oberkörper in Zielrichtung drehen
    const kick = fireKick(t);
    aimForward(c, 'Spine1', aim, .9, .55); c.root.updateMatrixWorld(true);
    aimForward(c, 'Spine2', aim, .9, .5); c.root.updateMatrixWorld(true);
    holdGun(c, g, aim, kick); aimForward(c, 'Head', aim, .8, 1);
    // Atmen
  } else heroPose(c, g, t);
  c.root.updateMatrixWorld(true);
}
function heroPose(c, g, t) {
  const u = t - 21.6;
  const yaw = Math.PI * 1 + .0; // Michi dreht sich zur Kamera (Blick -z)
  const y = lerp(0, .22, eio(u / 1.1));
  setRoot(c, V3(0, 0, 0), y); c.root.updateMatrixWorld(true);
  const raise = eio((u - .6) / .9);
  // Pose: rechter Arm hoch mit Gewehr, linke Faust an der Brust
  const f = V3(0, 0, 1).applyQuaternion(c.root.quaternion), r = V3(-1, 0, 0).applyQuaternion(c.root.quaternion);
  const rs = c.b.RightArm.getWorldPosition(V3()), ls = c.b.LeftArm.getWorldPosition(V3());
  const hand = rs.clone().addScaledVector(r, -.5).addScaledVector(UP, lerp(-.5, .2, raise)).addScaledVector(f, .12);
  ik2(c.b.RightArm, c.b.RightForeArm, c.b.RightHand, hand, rs.clone().addScaledVector(r, -1).addScaledVector(f, -.3));
  g.position.copy(c.b.RightHand.getWorldPosition(V3())); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r.clone().multiplyScalar(-1), UP.clone(), f.clone()).multiply(new THREE.Matrix4().makeRotationX(lerp(.3, -1.35, raise))));
  g.position.addScaledVector(UP, -.04); g.updateMatrixWorld(true);
  const fist = ls.clone().addScaledVector(r, .12).addScaledVector(f, .22).addScaledVector(UP, lerp(-.5, -.12, raise));
  ik2(c.b.LeftArm, c.b.LeftForeArm, c.b.LeftHand, fist, ls.clone().addScaledVector(r, .5).addScaledVector(UP, -.3).addScaledVector(f, -.4));
  aimForward(c, 'Head', f.clone().addScaledVector(r, lerp(0, -.15, raise)), .6, .8);
}

// Gegner: lebend (Idle) und sterbend (analytisch)
function poseVictim(k, t, aliveOnly = false) {
  const c = k.c, g = guns[k.id]; resetPose(c);
  const tt = tw(t), τ = aliveOnly ? -1 : tw(t) - tw(k.th);
  const base = k.root0, yaw = k.yaw + Math.sin(tt * .7 + k.pos[0]) * .08;
  const alive = τ < 0;
  if (alive) {
    setRoot(c, base.clone().add(V3(Math.sin(tt * .6 + k.pos[2]) * .06, 0, 0)), yaw);
    // Idle: leichte Atmung/Gewichtsverlagerung
    const toM = V3(-base.x, 1.5 - 1.6, -base.z).normalize();
    const aim = toM.clone(); aim.x += Math.sin(tt * .9 + k.pos[0]) * .18; aim.y = -.12 + Math.sin(tt * 1.3) * .02; aim.normalize();
    aimForward(c, 'Spine1', aim, .5, .3); c.root.updateMatrixWorld(true);
    holdGun(c, g, aim, 0);
    aimForward(c, 'Head', V3(-base.x, 0, -base.z).normalize().add(V3(Math.sin(tt * .8) * .12, 0, 0)), .7, 1);
    k.dead = false; if (c.helmet) c.helmet.visible = true;
  } else {
    // Rückwärts-Sturz um die Fußpunkte
    const dir = k.dir.clone(); const axis = V3().crossVectors(UP, dir).normalize(); // Drehachse (horizontal, quer zur Schussrichtung)
    const fall = Math.PI / 2 * .93 * (1 - Math.exp(-τ * 2.3)) + .05 * Math.sin(τ * 9) * Math.exp(-τ * 2.2);
    const slide = .9 * (1 - Math.exp(-τ * 2.4)) + .15 * Math.sin(Math.min(τ, .6) * 3) * 0;
    c.root.position.copy(base).addScaledVector(dir, slide); c.root.position.y = base.y + .13 * Math.sin(Math.min(fall, Math.PI / 2) * 1.0);
    const qy = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
    c.root.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(axis, fall)).multiply(qy);
    c.root.updateMatrixWorld(true);
    const lq = c.root.quaternion, W3 = v => v.clone().applyQuaternion(lq);
    const kk = 1 - Math.exp(-τ * 6), drop = sm((τ - .35) / .7);
    const flail = Math.sin(τ * 11) * Math.exp(-τ * 2.5) * .35;
    const armDir = (s, up) => W3(V3(s * lerp(.35, .95, kk) + flail * .3 * s, lerp(-.2, up, kk) - drop * 1.1 + (1 - Math.exp(-τ * 3)) * 0, lerp(.35, -.1, kk) + flail * .2)).normalize();
    const lowDir = (s) => W3(V3(s * lerp(.4, 1, kk) + .0, lerp(-.5, .35, kk) - drop * 1.0, lerp(.6, .1, kk) + flail * .5)).normalize();
    pointBone(c.b.RightArm, c.b.RightForeArm, armDir(-1, .5)); pointBone(c.b.RightForeArm, c.b.RightHand, lowDir(-1));
    pointBone(c.b.LeftArm, c.b.LeftForeArm, armDir(1, .55)); pointBone(c.b.LeftForeArm, c.b.LeftHand, lowDir(1));
    // Beine knicken ein
    const bend = sm(τ / .5);
    pointBone(c.b.LeftUpLeg, c.b.LeftLeg, W3(V3(.12, -1, lerp(0, .75, bend)).normalize())); pointBone(c.b.LeftLeg, c.b.LeftFoot, W3(V3(.1, -.9, lerp(0, -.9, bend)).normalize()));
    pointBone(c.b.RightUpLeg, c.b.RightLeg, W3(V3(-.14, -1, lerp(0, .5, bend)).normalize())); pointBone(c.b.RightLeg, c.b.RightFoot, W3(V3(-.1, -.95, lerp(0, -.7, bend)).normalize()));
    // Helm/Mütze fliegt weg
    if (c.helmet) {
      if (!k.helmFree) { k.helmFree = true }
      c.helmet.visible = false;
    }
    // Waffe fliegt aus der Hand
    const sd = V3().crossVectors(UP, k.dir).multiplyScalar(k.pos[0] > 0 ? 2.2 : -2.2); const gv = k.dir.clone().multiplyScalar(.8).add(sd).add(V3(0, 3.6, 0)); const gp = k.hit.clone().add(V3(0, -.5, 0));
    const gt = Math.min(τ, 1.4); const gy = gp.y + gv.y * τ - 4.9 * τ * τ;
    g.position.set(gp.x + gv.x * τ * (1 - .0), Math.max(gy, .06), gp.z + gv.z * τ); g.rotation.set(τ * 5.5, τ * 3.1, τ * 7); if (gy < .06) { g.rotation.x = 1.57 + .2; g.rotation.z = .4 }
    g.updateMatrixWorld(true); k.dead = true;
  }
}
function helmetFlight(k, t, helm) {
  const τ = tw(t) - tw(k.th); if (τ < 0 || !k.helm0) { helm.visible = false; return }
  helm.visible = true;
  const v = k.dir.clone().multiplyScalar(-1.6).add(V3(.8 * (k.id === 'rupp' ? -1 : 1), 5.2, 0)); // fliegt nach hinten/oben, von Michi weg → entgegen der Schussrichtung? Schuss kommt von Michi: Helm fliegt vom Schützen weg
  v.copy(k.dir).multiplyScalar(2.2).add(V3((k.id === 'loises' ? -1 : 1) * .9, 5.4, 0));
  let y = k.helm0.p.y + v.y * τ - 4.9 * τ * τ; const floor = .06; const x = k.helm0.p.x + v.x * τ, z = k.helm0.p.z + v.z * τ;
  let rot = τ * 9; if (y < floor) { y = floor; rot = 9 * ((floor - k.helm0.p.y + 4.9 * 0) * 0) + 9 * Math.sqrt(2 * 2) * 0.75 }
  helm.position.set(x, Math.max(y, floor), z); helm.quaternion.copy(k.helm0.q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.min(τ, .9) * 10, Math.min(τ, .9) * 5, 0)));
}

// ---------- Kameras ----------
const hp = {}; // aktuelle Kopfpositionen
function fpsCam(t) { // Michis Augen
  const c = chars.michi; const e = V3(0, 1.66, 0.05); const aim = michiAim(t);
  return { pos: e, tgt: e.clone().add(aim), fov: 70, fps: true };
}
function orbit(center, r, h, a0, a1, u, base) { const a = lerp(a0, a1, u); return V3(center.x + Math.sin(a + base) * r, center.y + h, center.z + Math.cos(a + base) * r) }
const bulletPos = (k, t, from) => from.clone().lerp(k.hit, cl((t - k.ts) / (k.th - k.ts)));
const muzzleAt = (t) => { const g = guns.michi; return g.localToWorld(g.userData.muzzle.clone()) };

function shotFor(t) {
  const K = KILLS, M = chars.michi;
  const mEye = () => V3(0, 1.66, 0);
  // INTRO
  if (t < K[0].aim0) {
    const u = t / K[0].aim0, e = eio(u);
    const pos = V3(lerp(-10, 1.35, e), lerp(10.5, 1.95, e), lerp(-15, -2.6, e)), tgt = V3(lerp(1, .6, e), lerp(1.2, 1.55, e), lerp(18, 9, e));
    return { pos, tgt, fov: lerp(36, 50, e), focus: pos.distanceTo(tgt) * .95, ap: 2e-4, roll: lerp(.05, 0, e) };
  }
  for (let i = 0; i < K.length; i++) {
    const k = K[i], next = K[i + 1], tEnd = next ? next.aim0 : 21.6, vh = k.c.b.Head.getWorldPosition(V3()).add(V3(0, .07, 0)), vEye = k.c ? eyeWorld(k.c, V3()) : null;
    if (t >= tEnd) continue;
    const vpos = k.root0;
    const toV = vEye.clone().sub(V3(0, 1.66, 0)).normalize();
    // gemeinsame Phasen
    const tHit = k.th;
    if (i === 0) {
      if (t < k.ts) return { ...fpsCam(t) }; // FPS-Anvisieren
      if (t < tHit) { const bp = bulletPos(k, t, muzzleAt(k.ts)); const d = k.hit.clone().sub(bp).normalize(); return { pos: bp.clone().addScaledVector(d, -1.1).add(V3(.12, .2, 0)), tgt: bp.clone().addScaledVector(d, 3), fov: 38, focus: 6, ap: 4e-4, bullet: true, shake: .004 } }
      if (t < tHit + 1.65) { const u = (t - tHit) / 1.65; const pos = orbit(vEye, lerp(1.25, .75, eOut(u)), lerp(.05, .0, u), .5, -.7, eio(u), Math.atan2(-k.pos[0], -k.pos[2]) + Math.PI); return { pos, tgt: vEye.clone().lerp(vh, .5), fov: 32, focus: pos.distanceTo(vEye), ap: 7e-4, face: true } }
      { const u = (t - tHit - 1.65) / (tEnd - tHit - 1.65); const pos = V3(lerp(-2.2, -1.2, u), lerp(.45, .7, u), lerp(2.5, 4.2, u)); return { pos, tgt: V3(lerp(3.2, 3.6, u), .5, lerp(8.5, 9.8, u)), fov: 46, focus: 7, ap: 2e-4 } }
    }
    if (i === 1) {
      if (t < k.ts) { const u = (t - k.aim0) / (k.ts - k.aim0); const mh = headWorld(M, V3()); const pos = mh.clone().add(V3(1.15 - u * .1, .02, .55)); return { pos, tgt: mh.clone().add(V3(-.05, -.02, .45)), fov: 28, focus: 1.2, ap: 9e-4, face: true } }
      if (t < tHit) { const bp = bulletPos(k, t, muzzleAt(k.ts)); const d = k.hit.clone().sub(bp).normalize(); const side = V3(0, 1, 0).cross(d).normalize(); return { pos: bp.clone().addScaledVector(side, -1.7).addScaledVector(d, -.4).add(V3(0, .1, 0)), tgt: bp.clone().addScaledVector(d, 1.6), fov: 34, focus: 2, ap: 5e-4, bullet: true } }
      if (t < tHit + 1.7) { const u = (t - tHit) / 1.7; const pos = orbit(vEye, lerp(1.0, .8, u), -.55, -.9, .5, eio(u), Math.atan2(-k.pos[0], -k.pos[2]) + Math.PI); return { pos, tgt: vEye.clone().lerp(vh, .4).add(V3(0, -.05, 0)), fov: 34, focus: pos.distanceTo(vEye), ap: 7e-4, face: true } }
      { const u = (t - tHit - 1.7) / (tEnd - tHit - 1.7); const pos = V3(lerp(1.4, .6, u), lerp(1.7, 1.45, u), lerp(2.2, 3.8, u)); return { pos, tgt: V3(lerp(-1.7, -2.6, u), .6, lerp(11.5, 12.6, u)), fov: 44, focus: 11, ap: 2e-4 } }
    }
    if (i === 2) {
      if (t < k.ts) { const u = (t - k.aim0) / (k.ts - k.aim0); const mh = headWorld(M, V3()); const pos = mh.clone().add(V3(.34, .1 - u * .03, -.55 + u * .1)); return { pos, tgt: mh.clone().add(V3(-.05, -.04, 4)), fov: 38 - u * 6, focus: 3 + u * 10, ap: 5e-4 } }
      if (t < tHit) { const u = (t - k.ts) / (tHit - k.ts); const e = fpsCam(t); return { pos: e.pos, tgt: k.hit.clone().lerp(e.tgt, 0), fov: lerp(30, 7, eio(u)), focus: k.hit.length() * 1.0, ap: 1e-3, fps: true, scope: u } }
      if (t < tHit + 1.0) { const u = (t - tHit) / 1.0; const pos = orbit(vEye, lerp(.9, .7, u), .02, -.35, .25, u, Math.atan2(-k.pos[0], -k.pos[2]) + Math.PI); return { pos, tgt: vEye.clone().lerp(vh, .4), fov: 30, focus: pos.distanceTo(vEye), ap: 7e-4, face: true } }
      { const u = (t - tHit - 1.0) / (tEnd - tHit - 1.0); const e = eio(u); const pos = V3(lerp(-1.5, -5.5, e), lerp(1.2, 7.0, e), lerp(11.3, 4.0, e)); return { pos, tgt: V3(lerp(1.6, 1.3, e), lerp(.8, .3, e), lerp(14.2, 15, e)), fov: lerp(34, 44, e), focus: pos.distanceTo(V3(1.5, .3, 14.8)), ap: 3e-4 } }
    }
    if (i === 3) {
      const rh = vEye;
      if (t < k.ts) { const u = (t - k.aim0) / (k.ts - k.aim0); const pos = rh.clone().add(V3(lerp(1.6, 1.2, u), .05, lerp(.9, .5, u))); pos.y = rh.y; return { pos, tgt: rh.clone().add(V3(0, -.02, 0)), fov: lerp(30, 26, u), focus: pos.distanceTo(rh), ap: 9e-4, face: true } }
      if (t < tHit) { const bp = bulletPos(k, t, muzzleAt(k.ts)); const d = k.hit.clone().sub(bp).normalize(); const pos = k.hit.clone().addScaledVector(d, -.6).add(V3(0, .0, 0)); return { pos: k.hit.clone().add(V3(.55, .12, .5)), tgt: bp.clone().lerp(k.hit, .1), fov: 36, focus: k.hit.distanceTo(bp), ap: 6e-4, bullet: true } }
      if (t < tHit + 1.55) { const u = (t - tHit) / 1.55; const base = Math.atan2(-k.pos[0], -k.pos[2]) + Math.PI; const pos = orbit(vEye, lerp(1.6, .7, eOut(u)), .02, -.2, -.9, eio(u), base); return { pos, tgt: vEye.clone().lerp(vh, .4), fov: lerp(24, 38, eOut(u)), focus: pos.distanceTo(vEye), ap: 7e-4, face: true } }
      { const u = (t - tHit - 1.55) / (tEnd - tHit - 1.55); const pos = V3(lerp(-1.2, -.2, u), lerp(.55, .9, u), lerp(14, 16.5, u)); return { pos, tgt: V3(lerp(-3.6, -3.4, u), .3, 21.4), fov: 42, focus: 6, ap: 2e-4 } }
    }
    if (i === 4) {
      if (t < k.aim0 + 1.3) { const u = (t - k.aim0) / 1.3; const pos = V3(lerp(-2.6, -.9, eio(u)), lerp(2.4, 2.0, u), lerp(-4.2, -2.4, u)); return { pos, tgt: V3(lerp(.4, 1.0, u), 1.0, 22), fov: 42, focus: lerp(7, 21, u), ap: 3e-4 } }
      if (t < k.ts) { const u = (t - k.aim0 - 1.3) / (k.ts - k.aim0 - 1.3); const mh = headWorld(M, V3()); const pos = mh.clone().add(V3(lerp(-.55, -.32, u), lerp(.14, .06, u), lerp(-.5, -.1, u))); return { pos, tgt: mh.clone().add(V3(.1, -.02, 5)), fov: lerp(34, 18, u), focus: lerp(1, 20, eio(u)), ap: 6e-4, fps: false } }
      if (t < tHit) { const u = (t - k.ts) / (tHit - k.ts); const mz = muzzleAt(k.ts); const bp = mz.clone().lerp(k.hit, eio(u) * .98 + .02 * u); const d = k.hit.clone().sub(mz).normalize(); const side = V3(0, 1, 0).cross(d).normalize();
        const pos = bp.clone().addScaledVector(d, lerp(-2.4, -1.0, u)).addScaledVector(side, lerp(.9, .35, u)).add(V3(0, lerp(.4, .15, u), 0)); return { pos, tgt: bp.clone().addScaledVector(d, 4 + 8 * (1 - u)), fov: 46 - 14 * u, focus: bp.distanceTo(pos) + 3, ap: 4e-4, bullet: true, shake: .006 } }
      if (t < tHit + 3.0) { const u = (t - tHit) / 3.0; const base = Math.atan2(-k.pos[0], -k.pos[2]) + Math.PI; const pos = orbit(vEye, lerp(1.5, .85, eOut(u * 2)), lerp(.1, -.1, u), .3, -2.9, eio(u), base); return { pos, tgt: vEye.clone().lerp(vh, .4), fov: lerp(30, 34, u), focus: pos.distanceTo(vEye), ap: 7e-4, face: true } }
      { const u = (t - tHit - 3.0) / (tEnd - tHit - 3.0); const pos = V3(lerp(2.5, 1.2, u), lerp(1.0, 1.3, u), lerp(21.5, 19.5, u)); return { pos, tgt: V3(1, .6, 28), fov: 40, focus: 9, ap: 3e-4 } }
    }
  }
  // FINALE (Hero)
  const u0 = t - 21.6;
  if (u0 < 3.0) { const u = u0 / 3.0; const pos = V3(lerp(2.4, .5, eio(u)), lerp(.5, 1.25, eio(u)), lerp(6.2, 2.6, eio(u))); return { pos, tgt: V3(0, lerp(1.1, 1.62, eio(u)), 0), fov: lerp(40, 30, u), focus: pos.distanceTo(V3(0, 1.4, 0)), ap: 5e-4, hero: true } }
  if (u0 < 5.0) { const u = (u0 - 3.0) / 2.0; const hd = headWorld(M, V3()); const pos = orbit(hd, lerp(1.7, 2.0, u), lerp(.0, .12, u), lerp(-.55, .45, u), 0, eio(u), 0); pos.z = Math.abs(pos.z); return { pos: pos.clone(), tgt: hd.clone().add(V3(0, .0, 0)), fov: 26, focus: pos.distanceTo(hd), ap: 8e-4, hero: true, face: true } }
  { const u = (u0 - 5.0) / 2.0; const pos = V3(lerp(.5, -1.2, eio(u)), lerp(1.4, 2.2, eio(u)), lerp(3.5, 7.8, eio(u))); return { pos, tgt: V3(0, lerp(1.4, 1.2, u), 0), fov: 34, focus: pos.distanceTo(V3(0, 1.4, 0)), ap: 3e-4, hero: true } }
}

// ---------- Frame ----------
const dustBase = (() => { const R = rng(77), a = []; for (let i = 0; i < 2600; i++) a.push([(R() - .5) * 46, R() * 7, -8 + R() * 50, .6 + R() * 1.4, R() * 6.28, R()]); return a })();
let impactBursts = null;
function frame(t) {
  t = cl(t, 0, D);
  const tt = tw(t);
  // Posen
  poseMichi(t);
  for (const k of KILLS) { poseVictim(k, t); if (k.c.helmet) { /* Helm fliegt separat */ } }
  // fliegende Helme
  for (const k of KILLS) { if (!k.helmObj && k.c.helmet && k.helm0) { k.helmObj = k.c.helmet.clone(true); k.helmObj.position.set(0, 0, 0); scene.add(k.helmObj); k.helmObj.visible = false; k.helmObj.scale.copy(k.c.helmet.getWorldScale(V3())); } if (k.helmObj) helmetFlight(k, t, k.helmObj) }
  // lebende Gegner behalten die Waffe in der Hand (Gun wird in poseVictim gesetzt)
  const sh = shotFor(t);
  // Kamera
  const cam = camera;
  cam.position.copy(sh.pos); cam.fov = sh.fov; cam.updateProjectionMatrix();
  let sx = 0, sy = 0; const shake = (sh.shake || 0) + (sh.fps ? .0012 : .0006) + shk(t); if (shake) { sx = (Math.sin(t * 47.3) + Math.sin(t * 31.1 + 1)) * shake; sy = (Math.sin(t * 39.7 + 2) + Math.sin(t * 27.9)) * shake }
  cam.up.set(0, 1, 0); cam.lookAt(sh.tgt); if (sh.roll) cam.rotateZ(sh.roll);
  cam.rotateX(sy); cam.rotateY(sx); cam.updateMatrixWorld(true);
  // Viewmodel
  vm.visible = !!sh.fps && !sh.scope; guns.michi.visible = !(sh.fps); chars.michi.root.visible = !sh.fps;
  if (vm.visible) { const kick = fireKick(t); vmGun.position.set(.13, -.15 + kick * .25, -.5 + kick * 1.6); vmGun.rotation.x = .01 + kick * 2.2; vm.position.set(0, 0, 0) }
  // Mündungsfeuer + Leuchtspur
  glowPts.begin(); dustPts.begin(); flashSpr.visible = false; vmFlash.visible = false; flashLight.intensity = 0; tracer.visible = false;
  for (const k of KILLS) {
    const x = t - k.ts;
    if (x >= -.005 && x < .075) {
      const f = 1 - x / .075; const mz = muzzleAt(k.ts); flashLight.position.copy(mz); flashLight.intensity = 90 * f;
      if (sh.fps && !sh.scope) { vmFlash.visible = true; vmFlash.material.rotation = k.ts * 7; const s = .5 * (.7 + .3 * f); vmFlash.scale.set(s, s, 1) } else { flashSpr.visible = true; flashSpr.position.copy(mz); const s = 1.1 * (.6 + .4 * f); flashSpr.scale.set(s, s, 1); flashSpr.material.rotation = k.ts * 5 }
    }
    if (t >= k.ts && t < k.th + .03) { const mz = muzzleAt(k.ts); const u = cl((t - k.ts) / (k.th - k.ts)); const bp = mz.clone().lerp(k.hit, u), tail = mz.clone().lerp(k.hit, Math.max(0, u - .09));
      tracer.visible = true; const len = bp.distanceTo(tail) + .001; tracer.position.copy(bp).add(tail).multiplyScalar(.5); tracer.scale.set(1, len, 1); tracer.quaternion.setFromUnitVectors(V3(0, 1, 0), bp.clone().sub(tail).normalize()); }
    // Einschlag: Funken/Staub/Schock
    const τ = tw(t) - tw(k.th);
    if (τ >= 0 && τ < 2.5) {
      if (!k.fx) k.fx = { spark: burst(k.ts * 100, 70, { speed: 5, size: .035, life: .6, drag: 1.5, g: -9, dir: null, up: 1 }), dust: burst(k.ts * 31, 70, { speed: 2.2, size: .5, life: 1.8, drag: 2.5, g: .3, grow: 3.5 }), flash: burst(1, 1, { speed: 0, size: 1, life: .25, drag: 0, g: 0 }) };
      drawBurst(glowPts, k.fx.spark, k.hit, τ, { alpha: 1, col: [1, .78, .4] });
      drawBurst(dustPts, k.fx.dust, k.hit.clone().add(V3(0, -.1, 0)), τ * .9, { alpha: .28, col: [.86, .76, .6] });
      if (τ < .1) glowPts.push(k.hit.x, k.hit.y, k.hit.z, .9 * (1 - τ / .1), .8 * (1 - τ / .1), 1, .85, .6);
      // Bodenstaub, wenn die Figur aufschlägt
      if (τ > .35) { const k2 = k.fx2 || (k.fx2 = burst(k.th * 17, 60, { speed: 1.8, size: .6, life: 2.4, drag: 2, g: .2, grow: 3, up: .3 })); drawBurst(dustPts, k2, k.c.root.position.clone().add(k.dir.clone().multiplyScalar(.9)).add(V3(0, .1, 0)), τ - .35, { alpha: .22, col: [.82, .72, .56] }) }
    }
  }
  // schwebender Staub im Sonnenlicht
  for (const d of dustBase) { const x = d[0] + Math.sin(tt * .25 * d[3] + d[4]) * 1.1 + tt * .35, y = d[1] + Math.sin(tt * .3 + d[4]) * .4, z = d[2] + Math.cos(tt * .22 * d[3] + d[4]) * .9; const dx = x - cam.position.x, dy = y - cam.position.y, dz = z - cam.position.z; const dist = Math.hypot(dx, dy, dz); if (dist < 1.2 || dist > 30) continue; dustPts.push(x, y, z, .035 + d[5] * .04, .18 * Math.min(1, (dist - 1.2) / 2), 1, .93, .8) }
  // Konfetti
  const tK = KILLS[4]; const τk = tw(t) - tw(tK.th);
  confetti.update(tK.hit, τk, 1, 1);
  const τf = tw(t) - tw(24.2); confetti2.update(V3(0, 4.2, 0), τf > 0 ? τf : -1, 1.0, 1.0);
  if (τk >= 0 && !tK.glit) tK.glit = 1;
  dustPts.end(H * .5 / Math.tan(cam.fov * Math.PI / 360) * 1.0); glowPts.end(H * .5 / Math.tan(cam.fov * Math.PI / 360) * 1.0);
  // Lichter pro Einstellung
  key.intensity = sh.face || sh.hero ? .7 : .15;
  key.position.set(.6, .45, .2);
  const subj = sh.tgt; rim.position.copy(subj).add(V3(-3.2, 2.4, 6)).multiplyScalar(1); rim.target.position.copy(subj); rim.intensity = sh.face || sh.hero ? 40 : 0;
  // DOF
  bokeh.uniforms.focus.value = sh.focus || 10; bokeh.uniforms.aperture.value = (sh.ap || 3e-4) * (q.get('dof') === null ? 1 : +q.get('dof')); bokeh.uniforms.maxblur.value = .012;
  bokeh.enabled = q.get('dof') !== '0';
  // Grading / Blitze
  let flash = 0; for (const k of KILLS) { const x = t - k.th; if (x >= 0 && x < .12) flash = Math.max(flash, .22 * (1 - x / .12)); const y = t - k.ts; if (y >= 0 && y < .06) flash = Math.max(flash, .08 * (1 - y / .06)) }
  grade.uniforms.flash.value = flash; grade.uniforms.time.value = t; grade.uniforms.fade.value = Math.max(cl(1 - t / .6), cl((t - (D - .7)) / .7));
  grade.uniforms.aberr.value = .0016 + (sh.bullet ? .002 : 0) + flash * .01;
  scene.fog.density = .0058;
  composer.render();
  // HUD
  hud.draw(t, sh, { tw: tt, KILLS, T_ACE, speed: spd(t), D });
  const out = document.createElement('canvas');
  return { gl: renderer.domElement, hud: hud.canvas };
}
const shk = t => { let s = 0; for (const k of KILLS) { const x = t - k.th; if (x >= 0 && x < .5) s += .014 * Math.exp(-x * 7) } return s };

const comp = document.createElement('canvas'); comp.width = W; comp.height = H; const cx = comp.getContext('2d');
window.KCR_FRAME = (t, qual = .92) => { const f = frame(t); cx.drawImage(f.gl, 0, 0); cx.drawImage(f.hud, 0, 0); return comp.toDataURL('image/jpeg', qual) };
window.KCR_DURATION = D;
init().then(() => { window.KCR_READY = 1 }).catch(e => console.error('INIT', e.stack || e));

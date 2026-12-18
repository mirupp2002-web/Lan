// Figuren: Ready-Player-Me-Körper (Mixamo-Skelett) + Foto-Gesichter + Ausrüstung + IK-Posen
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = () => new THREE.Quaternion();
const tl = new THREE.TextureLoader();
export const loadTex = (u, o = {}) => { const t = tl.load(u); t.colorSpace = o.lin ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (o.rep) t.repeat.set(o.rep[0], o.rep[1]); if (o.flipY === false) t.flipY = false; return t };

let BASE = null;
export async function loadBase() {
  const g = await new GLTFLoader().loadAsync('/assets/readyplayer.me.glb');
  g.scene.updateMatrixWorld(true);
  const head = g.scene.getObjectByName('Wolf3D_Head'), le = g.scene.getObjectByName('LeftEye'), re = g.scene.getObjectByName('RightEye');
  const a = V3(), b = V3(); le.getWorldPosition(a); re.getWorldPosition(b);
  const ex = (a.x + b.x) / 2, ey = (a.y + b.y) / 2;
  const pos = head.geometry.attributes.position, uv = new Float32Array(pos.count * 2), v = V3();
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(head.matrixWorld); uv[i * 2] = (v.x - ex + .15) / .3; uv[i * 2 + 1] = (.16 - (v.y - ey)) / .36 }
  // Bind-Pose-Daten: Weltquaternion jedes Knochens
  const rest = {};
  g.scene.traverse(o => { if (o.isBone) { o.updateWorldMatrix(true, false); rest[o.name] = { q: o.quaternion.clone(), wq: o.getWorldQuaternion(Q()), wp: o.getWorldPosition(V3()) } } });
  BASE = { gltf: g, headUV: uv, eyeMid: V3(ex, ey, a.z), rest }; BASE.hairGeo = buildHair();
  return BASE;
}

function buildHair() {
  const head = BASE.gltf.scene.getObjectByName('Wolf3D_Head'), pos = head.geometry.attributes.position, nor = head.geometry.attributes.normal, idx = head.geometry.index;
  const wq = BASE.rest.Head.wq.clone().invert(), wp = BASE.rest.Head.wp;
  const P = [], N = [], U = [], C = [], pos_s = [];
  const v = V3(), n = V3();
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) };
  const rnd = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) };
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(head.matrixWorld).sub(wp).applyQuaternion(wq);
    n.fromBufferAttribute(nor, i).applyQuaternion(wq);
    const y = v.y, fx = Math.abs(v.x), z = v.z;
    let hl = (.04 + .02 * sm(-.05, .0, z)) * (1 - sm(.0, .07, z)) + (.134 - .03 * sm(.035, .088, fx)) * sm(.0, .07, z);
    if (fx > .084 && z > -.03 && z < .045) hl = Math.max(hl, .108);
    hl += (rnd(v.x * 40, v.y * 40, v.z * 40) - .5) * .004;
    const s = y - hl; pos_s.push(s);
    const vol = .005 + .012 * sm(.1, .19, y) + .003 * (rnd(v.x * 9, v.y * 9, v.z * 9) - .5);
    P.push(v.x + n.x * vol, v.y + n.y * vol, v.z + n.z * vol); N.push(n.x, n.y, n.z);
    U.push(BASE.headUV[i * 2], BASE.headUV[i * 2 + 1]);
    C.push(1, 1, 1, Math.min(1, Math.max(0, .5 + s / .016)));
  }
  const ind = [];
  for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2); if (pos_s[a] > -.012 || pos_s[b] > -.012 || pos_s[c] > -.012) ind.push(a, b, c) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(ind);
  return g;
}
function hairTex(col) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d'); const b = new THREE.Color(col);
  x.fillStyle = '#' + b.getHexString(); x.fillRect(0, 0, 512, 512);
  let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5000; i++) { const px = r() * 512, py = r() * 512, l = 20 + r() * 80, k = r(); x.strokeStyle = k < .5 ? `rgba(0,0,0,${.1 + r() * .22})` : `rgba(255,235,200,${.04 + r() * .1})`; x.lineWidth = .6 + r() * 1.3; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - .5) * 8, py + l); x.stroke() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.anisotropy = 8; return t;
}
function hairMat(col) { return mat('hair' + col, () => { const t = hairTex(col); return std({ map: t, bumpMap: t, bumpScale: 1.2, roughness: .62, metalness: 0, vertexColors: true, alphaTest: .5, side: THREE.DoubleSide }) }) }
// Gesichtstextur laden
export function faceTex(id) { return loadTex(`/faces/tex/${id}.jpg`, { flipY: false }) }

const mats = {};
export function mat(name, make) { return mats[name] || (mats[name] = make()) }
const std = (o) => new THREE.MeshStandardMaterial(o);

// ---------- Ausrüstung ----------
function box(w, h, d, m, x = 0, y = 0, z = 0, parent) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; if (parent) parent.add(o); return o }
function cyl(r0, r1, h, m, x, y, z, parent, seg = 16, axis = 'z') { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); o.position.set(x, y, z); if (axis === 'z') o.rotation.x = Math.PI / 2; if (axis === 'x') o.rotation.z = Math.PI / 2; o.castShadow = o.receiveShadow = true; if (parent) parent.add(o); return o }

export function makeRifle() {
  const metal = mat('gunmetal', () => std({ color: 0x222426, metalness: .85, roughness: .38 }));
  const metal2 = mat('gunmetal2', () => std({ color: 0x35383b, metalness: .9, roughness: .3 }));
  const wood = mat('gunwood', () => { const t = loadTex('/assets/hardwood2_diffuse.jpg', { rep: [1, 1] }); return std({ map: t, color: 0x6b3a1a, roughness: .5, metalness: 0 }) });
  const g = new THREE.Group(); // +Z = Mündung, Ursprung = Griffmitte des Pistolengriffs
  box(.045, .07, .34, metal, 0, .045, .05, g);            // Gehäuse
  box(.04, .018, .32, metal2, 0, .088, .05, g);           // Deckel
  cyl(.0095, .0095, .52, metal2, 0, .05, .5, g, 12);      // Lauf
  cyl(.014, .014, .06, metal, 0, .05, .76, g, 12);        // Mündungsbremse
  box(.05, .055, .27, wood, 0, .025, .44, g);             // Handschutz unten
  box(.045, .035, .22, wood, 0, .075, .46, g);            // Handschutz oben
  box(.012, .04, .012, metal, 0, .085, .76, g);           // Korn
  box(.02, .028, .05, metal, 0, .1, .02, g);              // Visier
  box(.035, .11, .035, wood, 0, -.045, -.01, g).rotation.x = .28; // Pistolengriff
  box(.035, .09, .22, wood, 0, .02, -.22, g).rotation.x = -.06;  // Schaft
  box(.04, .12, .03, metal, 0, .035, -.33, g);            // Schaftkappe
  // gebogenes Magazin
  for (let i = 0; i < 6; i++) { const a = i * .11; box(.032, .06, .05, metal2, 0, -.045 - i * .052 + 0, .18 + i * i * .0042 + 0.0, g).rotation.x = -(.1 + i * .07) }
  g.userData.grip = V3(0, -.03, -.0); g.userData.fore = V3(0, -.02, .43); g.userData.muzzle = V3(0, .05, .8);
  return g;
}

export function makeHelmet(color = 0x1c2430) {
  const m = mat('helm' + color, () => std({ color, roughness: .58, metalness: .1 }));
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.SphereGeometry(.112, 48, 24, 0, Math.PI * 2, 0, Math.PI * .5), m); s.scale.set(1.03, .85, 1.2); s.position.set(0, 0, .03); s.castShadow = true; g.add(s);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.112, .006, 8, 48), mat('helmrim', () => std({ color: 0x0c0d0f, roughness: .7 }))); rim.rotation.x = Math.PI / 2; rim.scale.set(1.03, 1.2, 1); rim.position.set(0, 0, .03); g.add(rim);
  box(.045, .03, .035, mat('nvg', () => std({ color: 0x15171a, metalness: .6, roughness: .4 })), 0, .05, .152, g);
  const rl = mat('rail', () => std({ color: 0x0f1012, metalness: .7, roughness: .4 }));
  box(.012, .014, .16, rl, .113, .035, .0, g); box(.012, .014, .16, rl, -.113, .035, .0, g);
  g.position.set(0, .122, 0);
  return g;
}

export function makeCap(color = 0x15171a) {
  const m = mat('cap' + color, () => std({ color, roughness: .95 }));
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.SphereGeometry(.104, 40, 20, 0, Math.PI * 2, 0, Math.PI * .5), m); s.scale.set(1.0, .9, 1.22); s.position.set(0, 0, .03); s.castShadow = true; g.add(s);
  const br = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, .004, 24, 1, false, -Math.PI * .5, Math.PI), m); br.scale.set(1.2, 1, 1.0); br.rotation.y = 0; br.position.set(0, -.002, .125); br.castShadow = true; g.add(br);
  g.position.set(0, .125, 0);
  return g;
}

export function makeVest(color = 0x24282b) {
  const m = mat('vest' + color, () => std({ color, roughness: .9, metalness: 0 }));
  const m2 = mat('pouch' + color, () => std({ color: new THREE.Color(color).multiplyScalar(1.3), roughness: .95 }));
  const g = new THREE.Group();
  box(.31, .27, .14, m, 0, 0, .0, g);
  for (let i = -1; i <= 1; i++) box(.07, .09, .045, m2, i * .09, -.07, .085, g);
  box(.27, .04, .05, m2, 0, .09, .085, g);
  box(.27, .25, .05, m, 0, 0, -.095, g);
  return g;
}

// ---------- Figur ----------
const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftEye', 'RightEye', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];

export function makeChar(id, o = {}) {
  const root = new THREE.Group(); root.name = id;
  const sc = skClone(BASE.gltf.scene); root.add(sc);
  const ch = { id, root, sc, b: {}, skin: null, o, rest: BASE.rest };
  BONES.forEach(n => ch.b[n] = sc.getObjectByName(n));
  sc.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false } });
  const nm = n => sc.getObjectByName(n);
  nm('Wolf3D_Beard').visible = false; nm('Wolf3D_Headwear').visible = false;
  // Gesicht: Foto-Textur + planare Projektion
  const head = nm('Wolf3D_Head'); head.geometry = head.geometry.clone(); head.geometry.setAttribute('uv', new THREE.BufferAttribute(BASE.headUV, 2));
  const tex = faceTex(id);
  head.material = std({ map: tex, roughness: .62, metalness: 0 });
  // Körperhaut an Gesicht angleichen
  const sk = o.skin ? new THREE.Color(o.skin) : new THREE.Color(0xd9a98f);
  const body = nm('Wolf3D_Body'); body.material = body.material.clone(); body.material.color.copy(sk).multiplyScalar(1.0); body.material.roughness = .7;
  ch.skin = sk;
  // Kleidung umfärben
  const fabric = (mm, col, rough = .92) => { const m = mm.clone(); m.map = null; m.color.set(col); m.roughness = rough; m.metalness = 0; if (m.roughnessMap) m.roughnessMap = null; if (m.metalnessMap) m.metalnessMap = null; return m };
  const top = nm('Wolf3D_Outfit_Top'), bot = nm('Wolf3D_Outfit_Bottom'), shoe = nm('Wolf3D_Outfit_Footwear');
  top.material = fabric(top.material, o.top || 0x232a33); bot.material = fabric(bot.material, o.bottom || 0x1d232b); shoe.material = fabric(shoe.material, 0x15130f, .6);
  if (top.material.normalScale) top.material.normalScale.set(.6, .6);
  top.material.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying float vBY;\nvoid main() { vBY = position.y;'); sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying float vBY;\nvoid main() { if (vBY < .905) discard;'); };
  top.material.customProgramCacheKey = () => 'hem';
  // Zubehör
  const hb = ch.b.Head;
  if (o.headgear === 'helmet') { const h = makeHelmet(o.helmetColor || 0x1c2430); hb.add(h); ch.helmet = h }
  else if (o.headgear === 'cap') { const h = makeCap(o.helmetColor || 0x15171a); hb.add(h); ch.helmet = h }
  if (o.hair) { const hh = new THREE.Mesh(BASE.hairGeo, hairMat(o.hair)); hh.castShadow = true; hh.frustumCulled = false; hb.add(hh) }
  if (o.eyes === false) { nm('EyeLeft').visible = false; nm('EyeRight').visible = false }
  const sp = ch.b.Spine2; const vest = makeVest(o.vest || 0x24282b); vest.position.set(0, -.015, .035); sp.add(vest); ch.vest = vest;
  // Halstuch
  const neck = new THREE.Mesh(new THREE.TorusGeometry(.062, .026, 10, 24), std({ color: o.scarf || 0x262a2d, roughness: .95 })); neck.rotation.x = Math.PI / 2; neck.position.set(0, .0, .0); neck.scale.set(1, 1.1, 1); ch.b.Neck.add(neck);
  ch.eyeMid = BASE.eyeMid;
  return ch;
}

// ---------- Pose-Hilfen (Weltraum) ----------
const _q = Q(), _q2 = Q(), _v = V3(), _v2 = V3();
export function resetPose(ch) { for (const n of BONES) ch.b[n].quaternion.copy(BASE.rest[n].q) }
function setWorldQuat(bone, wq) { bone.parent.getWorldQuaternion(_q2); bone.quaternion.copy(_q2.invert().multiply(wq)); bone.updateMatrixWorld(true) }
// Knochen so drehen, dass die Richtung zum Kind auf dir zeigt
export function pointBone(bone, child, dir) {
  bone.updateWorldMatrix(true, true);
  const p = bone.getWorldPosition(_v), c = child.getWorldPosition(_v2), cur = c.sub(p).normalize();
  const d = _q.setFromUnitVectors(cur, dir.clone().normalize());
  const wq = bone.getWorldQuaternion(Q()); setWorldQuat(bone, d.multiply(wq));
}
// Zwei-Knochen-IK (Arm/Bein)
export function ik2(up, mid, end, target, pole) {
  up.updateWorldMatrix(true, true);
  const P = up.getWorldPosition(V3()), M = mid.getWorldPosition(V3()), E = end.getWorldPosition(V3());
  const l1 = P.distanceTo(M), l2 = M.distanceTo(E);
  const dv = target.clone().sub(P); let d = dv.length(); const dir = dv.clone().normalize();
  d = Math.min(Math.max(d, Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-3);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
  const ph = pole.clone().sub(P); ph.sub(dir.clone().multiplyScalar(ph.dot(dir))); if (ph.lengthSq() < 1e-8) ph.set(0, 1, 0); ph.normalize();
  const elbow = P.clone().add(dir.clone().multiplyScalar(a)).add(ph.multiplyScalar(h));
  pointBone(up, mid, elbow.clone().sub(P));
  pointBone(mid, end, P.clone().add(dir.clone().multiplyScalar(d)).sub(elbow));
}
// Knochen-Vorwärtsachse (aus Bind-Pose +Z) auf Zielrichtung drehen, mit Winkelbegrenzung
export function aimForward(ch, name, dir, maxAng = 1.2, k = 1) {
  const bone = ch.b[name], r = BASE.rest[name];
  bone.updateWorldMatrix(true, false);
  const wq = bone.getWorldQuaternion(Q());
  const rootQ = ch.root.getWorldQuaternion(Q()); // Figur steht evtl. gedreht, Bind-Pose zeigt +Z im Figurraum
  const restW = rootQ.clone().multiply(r.wq);
  const fwd = V3(0, 0, 1).applyQuaternion(wq.clone().multiply(restW.clone().invert())).normalize(); // aktuelle Blickrichtung
  const rot = Q().setFromUnitVectors(fwd, dir.clone().normalize());
  const ang = 2 * Math.acos(Math.min(1, Math.abs(rot.w)));
  if (ang > maxAng) { const f = maxAng / ang; rot.slerp(Q(), 1 - f) }
  else if (k < 1) rot.slerp(Q(), 1 - k);
  setWorldQuat(bone, rot.multiply(wq));
}
export const headWorld = (ch, out = V3()) => { ch.b.Head.updateWorldMatrix(true, false); return ch.b.Head.localToWorld(out.set(0, .09, .0)) };
export const eyeWorld = (ch, out = V3()) => { ch.b.Head.updateWorldMatrix(true, false); return ch.b.Head.localToWorld(out.set(0, .088, .084)) };
export { BASE };

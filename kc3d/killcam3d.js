// Killcam 3D: Michi holt auf einem Dust-artigen A-Spot ein Ace.
// Alles ist eine reine Funktion der Zeit t (Sekunden), damit es live läuft und Frame für Frame als Video gerendert werden kann.
// Bauen: cd kc3d && npm i && node build.js  ->  src/kc3d.min.js (global KC3D)
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';

const HW = 1920, HH = 1080;
// ---------- Ablauf (Version 1: Kamerafahrt, Version 2: Gesichter in Nahaufnahme) ----------
const TLS = {
  1: { v: 1, D: 20, SHOT: [4.0, 5.75, 7.5, 9.25, 10.8], AIM0: [3.2, 4.25, 6.0, 7.75, 9.6], IMPACT: 12.6, ACE: 13.2, FINAL: 15.0, aimDur: .55, fallDur: 1.0 },
  2: { v: 2, D: 24, SHOT: [3.85, 6.45, 9.05, 11.65, 14.6], AIM0: [3.4, 6.0, 8.6, 11.2, 14.2], IMPACT: 16.6, ACE: 17.2, FINAL: 19.0, aimDur: .25, fallDur: 2.4 },
};
let D, SHOT, AIM0, IMPACT, ACE, FINAL, TLc;
const useTL = v => { TLc = TLS[v] || TLS[1]; ({ D, SHOT, AIM0, IMPACT, ACE, FINAL } = TLc) };
useTL(1);
// Version 2: Fenster für Gesichts-Nahaufnahmen (vor dem Schuss) und Treffer-Nahaufnahmen
const spotWin = i => [AIM0[i] - (i < 4 ? 1.0 : 1.4), AIM0[i]];
const hitWin = i => [SHOT[i] + .1, SHOT[i] + 1.15];
const inWin = (t, w, e = .12) => cl((t - w[0]) / e) * (1 - cl((t - w[1]) / e));
const MICHI = { id: 'michi', name: 'Michi', pos: [0, 0, 0] };
const VICT = [
  { id: 'xari', name: 'Xari', pos: [5.2, 0, 9.7] },
  { id: 'loises', name: 'Loises', pos: [-6.9, 0, 15] },
  { id: 'lugga', name: 'Lugga', pos: [2.5, 1.2, 18] },
  { id: 'rupp', name: 'Rupp', pos: [10.5, 0, 14] },
  { id: 'thorsten', name: 'Thorsten Reichart', pos: [-1.5, 1.0, 23.5] },
];

// ---------- Hilfen ----------
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => { k = cl(k); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2 };
const eOut = k => 1 - Math.pow(1 - cl(k), 3);
const eIn = k => cl(k) * cl(k);
const back = k => { k = cl(k); const c = 1.6; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2) };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mkRnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c };

// ---------- Prozedurale Texturen ----------
function tex(c, rep = 1) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(rep, rep); return t }
function speckle(g, w, h, n, amt, rnd, dark = '70,48,22', light = '255,238,205') {
  for (let i = 0; i < n; i++) { const r = .5 + rnd() * 2.5; g.fillStyle = `rgba(${rnd() < .5 ? dark : light},${amt * rnd()})`; g.fillRect(rnd() * w, rnd() * h, r, r * (.5 + rnd())) }
}
function blotches(g, w, h, n, rnd, col, a) {
  for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 90; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},${a * rnd()})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2) }
}
function sandstoneTex(base = '#cfae78', seed = 3, brick = true) {
  const rnd = mkRnd(seed), c = mkCanvas(512, 512), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  blotches(g, 512, 512, 40, rnd, '120,85,45', .22); blotches(g, 512, 512, 30, rnd, '255,240,210', .18);
  speckle(g, 512, 512, 9000, .35, rnd);
  if (brick) {
    g.strokeStyle = 'rgba(95,65,35,.45)'; g.lineWidth = 3;
    for (let r = 0; r < 8; r++) {
      const y = r * 64; g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
      for (let x = (r % 2) * 64; x < 512; x += 128) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 64); g.stroke() }
    }
    g.strokeStyle = 'rgba(255,240,210,.25)'; g.lineWidth = 2;
    for (let r = 0; r < 8; r++) { g.beginPath(); g.moveTo(0, r * 64 + 3); g.lineTo(512, r * 64 + 3); g.stroke() }
  }
  return c;
}
function groundTex() {
  const rnd = mkRnd(9), c = mkCanvas(1024, 1024), g = c.getContext('2d');
  g.fillStyle = '#c2a06c'; g.fillRect(0, 0, 1024, 1024);
  blotches(g, 1024, 1024, 120, rnd, '110,80,45', .25); blotches(g, 1024, 1024, 80, rnd, '250,230,190', .2);
  speckle(g, 1024, 1024, 40000, .3, rnd);
  g.strokeStyle = 'rgba(90,62,30,.35)'; g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 256); g.lineTo(1024, i * 256); g.stroke(); g.beginPath(); g.moveTo(i * 256, 0); g.lineTo(i * 256, 1024); g.stroke() }
  for (let i = 0; i < 18; i++) { g.strokeStyle = `rgba(80,55,25,${.15 * rnd()})`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); let x = rnd() * 1024, y = rnd() * 1024; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - .5) * 80; y += (rnd() - .5) * 80; g.lineTo(x, y) } g.stroke() }
  return c;
}
function woodTex(seed = 5) {
  const rnd = mkRnd(seed), c = mkCanvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#8e6738'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '60,38,15' : '170,130,80'},${.25 * rnd()})`; g.fillRect(0, i * 32, 256, 32) }
  for (let i = 0; i < 300; i++) { g.strokeStyle = `rgba(60,36,14,${.25 * rnd()})`; g.lineWidth = 1; const y = rnd() * 256; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + (rnd() - .5) * 6, 170, y + (rnd() - .5) * 6, 256, y); g.stroke() }
  g.strokeStyle = 'rgba(40,24,8,.7)'; g.lineWidth = 3; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(0, i * 32); g.lineTo(256, i * 32); g.stroke() }
  return c;
}
function crateTex() {
  const c = woodTex(7), g = c.getContext('2d');
  g.strokeStyle = '#4a2f14'; g.lineWidth = 26; g.strokeRect(13, 13, 230, 230);
  g.beginPath(); g.moveTo(20, 20); g.lineTo(236, 236); g.moveTo(236, 20); g.lineTo(20, 236); g.lineWidth = 22; g.stroke();
  g.strokeStyle = 'rgba(255,220,160,.18)'; g.lineWidth = 3; g.strokeRect(4, 4, 248, 248);
  return c;
}
function fabricTex() {
  const rnd = mkRnd(21), c = mkCanvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) { g.fillStyle = `rgba(0,0,0,${.05 + .05 * rnd()})`; g.fillRect(0, y, 256, 1) }
  blotches(g, 256, 256, 30, rnd, '0,0,0', .18); speckle(g, 256, 256, 3000, .2, rnd, '0,0,0', '255,255,255');
  return c;
}
function decalA() {
  const c = mkCanvas(512, 512), g = c.getContext('2d'), rnd = mkRnd(4);
  g.font = '900 380px "Arial Black", "DejaVu Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(25,22,18,.85)'; g.fillText('A', 256, 230);
  g.lineWidth = 34; g.strokeStyle = 'rgba(25,22,18,.85)'; g.beginPath(); g.moveTo(90, 450); g.lineTo(430, 450); g.moveTo(370, 400); g.lineTo(440, 450); g.lineTo(370, 500); g.stroke();
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * .6})`; g.fillRect(rnd() * 512, rnd() * 512, 3, 3) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glowTex(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,200,120,.5)') {
  const c = mkCanvas(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, inner); gr.addColorStop(.25, mid); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
function flashTex() {
  const c = mkCanvas(256, 256), g = c.getContext('2d'); g.translate(128, 128);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(.2, 'rgba(255,210,120,.95)'); gr.addColorStop(.6, 'rgba(255,120,30,.35)'); gr.addColorStop(1, 'rgba(255,80,0,0)');
  g.fillStyle = gr; g.beginPath();
  for (let i = 0; i < 16; i++) { const r = i % 2 ? 22 : (i % 4 === 0 ? 128 : 80), a = i * Math.PI / 8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r) }
  g.fill(); return new THREE.CanvasTexture(c);
}
function smokeTex() {
  const c = mkCanvas(128, 128), g = c.getContext('2d'), rnd = mkRnd(8);
  for (let i = 0; i < 26; i++) { const x = 40 + rnd() * 48, y = 40 + rnd() * 48, r = 18 + rnd() * 26, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128) }
  return new THREE.CanvasTexture(c);
}
function ringTex() {
  const c = mkCanvas(256, 256), g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 80, 128, 128, 126);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.7, 'rgba(255,240,200,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

// Box mit Welt-skalierten UVs (Textur kachelt pro Meter)
function wbox(w, h, d, mat, tile = 2, pos = [0, 0, 0]) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile) }
  const m = new THREE.Mesh(g, mat); m.position.set(pos[0] + 0, pos[1], pos[2]); m.castShadow = m.receiveShadow = true; return m;
}
// Box über Min/Max-Ecken
function bx(x0, y0, z0, x1, y1, z1, mat, tile = 2) { return wbox(x1 - x0, y1 - y0, z1 - z0, mat, tile, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]) }

// ---------- Figuren ----------
const TEAM = {
  t: { pants: 0x6a604a, jacket: 0x9a8058, vest: 0x6b6845, glove: 0x3a332b, boot: 0x2e251c, sleeve: 0x8d7650 },
  ct: { pants: 0x4d5f78, jacket: 0x62799a, vest: 0x3c4b5f, glove: 0x2a2f38, boot: 0x1f2329, sleeve: 0x5b7191 },
};
function limb(a, b, r, mat) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(.001, len), 4, 10), mat);
  m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); m.castShadow = true; return m;
}
function gunMesh(ct, mats) {
  const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: ct ? 0x1f2328 : 0x232120, roughness: .45, metalness: .7 });
  const wood = ct ? new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: .6, metalness: .3 }) : mats.wood;
  const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; g.add(m); return m };
  add(new THREE.BoxGeometry(.055, .095, .36), dark, 0, 0, .1);
  add(new THREE.BoxGeometry(.045, .11, .3), wood, 0, -.035, -.2, .12);
  add(new THREE.BoxGeometry(.04, .17, .075), dark, 0, -.12, .15, .38);
  add(new THREE.BoxGeometry(.035, .1, .045), wood, 0, -.09, -.02, -.25);
  add(new THREE.BoxGeometry(.06, .065, .2), wood, 0, -.005, .37);
  add(new THREE.CylinderGeometry(.013, .013, .32, 10), dark, 0, .015, .62, Math.PI / 2);
  add(new THREE.BoxGeometry(.012, .05, .015), dark, 0, .05, .74);
  add(new THREE.BoxGeometry(.03, .025, .12), dark, 0, .06, .08);
  return g;
}
function makeChar(face, team, mats, headScale = 1.3) {
  const faceTex = face && face.tex;
  const P = TEAM[team], ct = team === 'ct';
  const m = c => new THREE.MeshStandardMaterial({ color: c, roughness: .9, map: mats.fabric });
  const pants = m(P.pants), jacket = m(P.jacket), vest = m(P.vest), glove = new THREE.MeshStandardMaterial({ color: P.glove, roughness: .7 }), boot = new THREE.MeshStandardMaterial({ color: P.boot, roughness: .6 }), sleeve = m(P.sleeve);
  const root = new THREE.Group(), fall = new THREE.Group(); root.add(fall);
  const parts = {};
  const leg = x => {
    const g = new THREE.Group(); g.position.set(x, .92, 0);
    g.add(limb(V3(0, 0, 0), V3(0, -.42, .03), .085, pants), limb(V3(0, -.42, .03), V3(0, -.82, -.02), .075, pants));
    const b = new THREE.Mesh(new THREE.BoxGeometry(.13, .11, .28), boot); b.position.set(0, -.87, .05); b.castShadow = true; g.add(b);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(.068, 10, 8), boot); toe.scale.set(1, .8, 1); toe.position.set(0, -.86, .17); g.add(toe);
    const kp = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), mats.pad); kp.scale.set(1.1, 1.2, .6); kp.position.set(0, -.42, .09); g.add(kp);
    return g;
  };
  parts.legL = leg(.11); parts.legR = leg(-.11); fall.add(parts.legL, parts.legR);
  const hips = new THREE.Mesh(new THREE.BoxGeometry(.36, .2, .24), pants); hips.position.y = .95; hips.castShadow = true; fall.add(hips); parts.hips = hips;
  const upper = new THREE.Group(); upper.position.y = 1.0; fall.add(upper); parts.upper = upper;
  const torso = new THREE.Group(); upper.add(torso); parts.torso = torso;
  const tm = new THREE.Mesh(new THREE.CapsuleGeometry(.17, .3, 4, 12), jacket); tm.scale.set(1.18, 1, .78); tm.position.y = .3; tm.castShadow = true; torso.add(tm);
  const vm = new THREE.Mesh(new THREE.BoxGeometry(.4, .4, .28), vest); vm.position.y = .3; vm.castShadow = true; torso.add(vm);
  for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(.1, .12, .06), vest); p.position.set(-.12 + i * .12, .2, .16); torso.add(p) }
  if (ct) { const patch = new THREE.Mesh(new THREE.BoxGeometry(.12, .04, .01), new THREE.MeshStandardMaterial({ color: 0x9fb4cc })); patch.position.set(.1, .42, .145); torso.add(patch) }
  const skinMat = new THREE.MeshStandardMaterial({ color: face ? face.skin : 0xc49274, roughness: .7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: face ? face.hair : 0x2c2219, roughness: .85 });
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.06, .068, .16, 14), skinMat); neck.position.y = .57; torso.add(neck);
  // Gurte, Gürtel, Taschen, Kragen
  const strapM = new THREE.MeshStandardMaterial({ color: 0x1e1c19, roughness: .8 });
  for (const x of [-.12, .12]) { const st = new THREE.Mesh(new THREE.BoxGeometry(.045, .42, .02), strapM); st.position.set(x, .32, .145); st.rotation.z = x * .4; torso.add(st) }
  const belt = new THREE.Mesh(new THREE.BoxGeometry(.4, .06, .27), strapM); belt.position.y = .02; torso.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(.06, .045, .01), new THREE.MeshStandardMaterial({ color: 0x8a8a80, metalness: .9, roughness: .3 })); buckle.position.set(0, .02, .14); torso.add(buckle);
  for (const x of [-.15, .15]) { const pch = new THREE.Mesh(new THREE.BoxGeometry(.08, .1, .07), vest); pch.position.set(x, -.02, .13); torso.add(pch) }
  const collar = new THREE.Mesh(new THREE.TorusGeometry(.085, .03, 8, 16), jacket); collar.rotation.x = Math.PI / 2; collar.position.y = .52; torso.add(collar);
  // Kopf: Hinterkopf + gewölbtes Gesichtsfoto vorne
  const head = new THREE.Group(); head.position.y = .76; head.scale.setScalar(headScale); upper.add(head); parts.head = head;
  const hb = new THREE.Mesh(new THREE.SphereGeometry(.122, 32, 24), skinMat); hb.scale.set(1, 1.2, 1.05); hb.castShadow = true; head.add(hb);
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(.126, 32, 16, 0, Math.PI * 2, 0, 1.05), hairMat); hairTop.scale.set(1, 1.2, 1.05); head.add(hairTop);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(.125, 32, 16, Math.PI - .5, Math.PI + 1.0, 0, 2.05), hairMat); hairBack.scale.set(1, 1.2, 1.05); head.add(hairBack);
  for (const x of [-1, 1]) { const ear = new THREE.Mesh(new THREE.SphereGeometry(.028, 10, 8), skinMat); ear.scale.set(.5, 1, .8); ear.position.set(x * .123, -.01, 0); head.add(ear) }
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: .6, emissive: 0xffffff, emissiveMap: faceTex, emissiveIntensity: .22, transparent: true, depthWrite: false });
  const fg = new THREE.SphereGeometry(.13, 40, 32, Math.PI / 2 - 1.15, 2.3, .16, 2.4);
  const fm = new THREE.Mesh(fg, faceMat); fm.scale.set(1, 1.2, 1.05); fm.renderOrder = 2; head.add(fm); parts.faceMat = faceMat;
  // Arme + Waffe (Zielhaltung)
  const arms = new THREE.Group(); arms.position.y = .45; upper.add(arms); parts.arms = arms;
  const gun = gunMesh(ct, mats); gun.position.set(-.07, -.08, .3); arms.add(gun); parts.gun = gun;
  const hR = V3(-.07, -.15, .28), hL = V3(-.05, -.1, .66);
  arms.add(limb(V3(-.21, 0, 0), V3(-.26, -.25, .06), .058, sleeve), limb(V3(-.26, -.25, .06), hR, .052, sleeve));
  arms.add(limb(V3(.21, 0, 0), V3(.12, -.22, .34), .058, sleeve), limb(V3(.12, -.22, .34), hL, .052, sleeve));
  for (const h of [hR, hL]) { const s = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), glove); s.position.copy(h); arms.add(s) }
  // Siegerpose: Waffe hoch, linke Faust in die Luft
  const win = new THREE.Group(); win.position.y = .45; win.visible = false; upper.add(win); parts.win = win;
  const g2 = gunMesh(ct, mats); g2.position.set(-.2, .05, .12); g2.rotation.x = -1.2; g2.rotation.z = .25; win.add(g2);
  const wR = V3(-.22, .02, .18), fist = V3(.3, .62, .08);
  win.add(limb(V3(-.21, 0, 0), V3(-.3, -.15, .1), .058, sleeve), limb(V3(-.3, -.15, .1), wR, .052, sleeve));
  win.add(limb(V3(.21, 0, 0), V3(.36, .3, .06), .058, sleeve), limb(V3(.36, .3, .06), fist, .052, sleeve));
  for (const h of [wR, fist]) { const s = new THREE.Mesh(new THREE.SphereGeometry(.065, 10, 8), glove); s.position.copy(h); win.add(s) }
  root.traverse(o => { if (o.isMesh) o.castShadow = true });
  for (const k of ['legL', 'legR', 'torso', 'arms', 'head']) parts[k].userData.base = parts[k].position.clone();
  return { root, fall, parts };
}

// ---------- Szene ----------
function buildWorld(scene, mats) {
  const sm = (base, seed, brick = true) => { const c = sandstoneTex(base, seed, brick); return new THREE.MeshStandardMaterial({ map: tex(c), normalMap: normalTex(c, 3), normalScale: new THREE.Vector2(1.2, 1.2), roughness: .95 }) };
  const stone = sm('#cfae78', 3), stone2 = sm('#c59f69', 5), stone3 = sm('#d8bd8d', 6, false);
  const trim = new THREE.MeshStandardMaterial({ map: tex(sandstoneTex('#b8935c', 8, false)), roughness: .9 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x241b13, roughness: 1 });
  const cc = crateTex(), crate = new THREE.MeshStandardMaterial({ map: tex(cc), normalMap: normalTex(cc, 4), roughness: .85 });
  const plank = new THREE.MeshStandardMaterial({ map: tex(woodTex(11)), roughness: .85 });
  const gc = groundTex(), gtex = tex(gc, 1); gtex.repeat.set(30, 30);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshStandardMaterial({ map: gtex, normalMap: normalTex(gc, 2, 30), roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const add = (...ms) => ms.forEach(m => scene.add(m));
  // Linkes Gebäude mit Torbogen (Fassade bei x = -8, schaut zum Spot)
  add(bx(-22, 0, 4, -8.6, 7.5, 13.8, stone), bx(-22, 0, 16.2, -8.6, 7.5, 30, stone), bx(-22, 3.9, 13.8, -8.6, 7.5, 16.2, stone), bx(-22, 0, 13.6, -20, 4, 16.4, dark));
  add(bx(-20, 0, 13.7, -8.6, 3.9, 13.8, dark), bx(-20, 0, 16.2, -8.6, 3.9, 16.3, dark), bx(-20, 3.8, 13.7, -8.6, 3.9, 16.3, dark));
  const sh = new THREE.Shape(); sh.moveTo(4, 0); sh.lineTo(30, 0); sh.lineTo(30, 7.5); sh.lineTo(4, 7.5); sh.lineTo(4, 0);
  const hole = new THREE.Path(); hole.moveTo(13.8, 0); hole.lineTo(16.2, 0); hole.lineTo(16.2, 2.6); hole.absarc(15, 2.6, 1.2, 0, Math.PI, false); hole.lineTo(13.8, 0); sh.holes.push(hole);
  const fg = new THREE.ExtrudeGeometry(sh, { depth: .6, bevelEnabled: false }); const uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2);
  const facade = new THREE.Mesh(fg, stone2); facade.rotation.y = -Math.PI / 2; facade.position.set(-8, 0, 0); facade.castShadow = facade.receiveShadow = true; add(facade);
  add(bx(-8.1, 7.3, 4, -7.7, 7.8, 30, trim, 1), bx(-8.15, 3.9, 13.4, -7.85, 4.25, 16.6, trim, 1));
  for (const [z, s] of [[13.8, 1], [16.2, -1]]) { const d = bx(0, 0, 0, .1, 3, 1.15, plank, 1); d.geometry.translate(0, 0, -.575 * s); const gp = new THREE.Group(); gp.add(d); d.position.set(.05, 1.5, 0); gp.position.set(-8, 0, z); gp.rotation.y = s * 1.1; add(gp) }
  // Rechtes Gebäude mit Fenstern
  add(bx(13, 0, 3, 26, 9.5, 30, stone));
  add(bx(12.8, 9.2, 3, 13.3, 9.7, 30, trim, 1));
  for (const z of [7, 11.5, 16, 20.5, 25]) for (const y of [2.2, 5.8]) {
    if (y < 3 && z === 16) continue;
    add(bx(12.82, y - .1, z - .85, 13.05, y + 1.9, z + .85, trim, 1), bx(12.78, y, z - .7, 12.9, y + 1.7, z + .7, new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: .2, metalness: .6 })));
    add(bx(12.74, y, z - .05, 12.8, y + 1.7, z + .05, plank, 1));
  }
  add(bx(12.7, 0, 15.1, 12.95, 2.6, 16.9, new THREE.MeshStandardMaterial({ color: 0x35596e, roughness: .6, metalness: .4 })));
  // Hintere Mauer mit „A“
  add(bx(-8.6, 0, 29, 13, 5, 30.2, stone2), bx(-8.6, 4.9, 28.8, 13, 5.3, 30.4, trim, 1));
  const dA = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshStandardMaterial({ map: decalA(), transparent: true, roughness: 1, depthWrite: false }));
  dA.position.set(7, 2.4, 28.97); dA.rotation.y = Math.PI; add(dA);
  // Plattform (erhöhter A-Spot)
  add(bx(-6, 0, 20.5, 7, 1, 28.9, stone3, 1.5), bx(-6.1, .95, 20.4, 7.1, 1.06, 29, trim, 1));
  add(bx(-1, 0, 19.6, 1.6, .33, 20.5, trim, 1), bx(-1, .33, 20.05, 1.6, .66, 20.5, trim, 1));
  for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(new THREE.CapsuleGeometry(.16, .45, 4, 8), mats.bag); s.rotation.z = Math.PI / 2; s.position.set(-5.4 + i * .62, 1.22 + (i % 2) * .05, 21); s.castShadow = true; add(s) }
  // Kisten
  const cr = (x, y, z, s, r = 0) => { const m = wbox(s, s, s, crate, s, [x, y + s / 2, z]); m.rotation.y = r; add(m) };
  cr(2.5, 0, 18, 1.2, .05); cr(3.75, 0, 18.3, 1.2, -.1); cr(3.1, 1.2, 18.4, 1.0, .3);
  cr(4.6, 0, 8.4, 1.2, .08); cr(5.75, 0, 8.9, .8, -.2);
  cr(5, 1.06, 24, 1.2, .2); cr(-4.5, 1.06, 25, 1.0, -.15);
  cr(-3.5, 0, 4.5, 1.0, .3); cr(9.5, 0, 22, 1.2, .1);
  // Fässer
  const barrel = new THREE.MeshStandardMaterial({ color: 0x4f6a7a, roughness: .55, metalness: .5 });
  for (const [x, z] of [[9.2, 10.2], [9.8, 10.9], [-5, 10]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, .95, 18), barrel); b.position.set(x, .475, z); b.castShadow = b.receiveShadow = true; add(b) }
  // Niedrige Mauer links von Michi + Begrenzung hinten
  add(bx(-4.6, 0, -3.5, -4, 1.3, 3, stone2), bx(-4.65, 1.25, -3.55, -3.95, 1.4, 3.05, trim, 1));
  add(bx(-22, 0, -16, 26, 6, -14.5, stone), bx(-22, 0, -16, -20.5, 6, 4, stone), bx(24.5, 0, -16, 26, 6, 3, stone));
  // Häuser im Hintergrund
  const rnd = mkRnd(77);
  for (let i = 0; i < 14; i++) { const x = -30 + i * 5.5, h = 6 + rnd() * 7, z = 33 + rnd() * 6; add(bx(x, 0, z, x + 4 + rnd() * 3, h, z + 5, rnd() < .5 ? stone : stone3)) }
  for (let i = 0; i < 8; i++) { const z = -10 + i * 6, h = 8 + rnd() * 6; add(bx(-34, 0, z, -24, h, z + 5.5, stone3)); add(bx(29, 0, z, 38, h, z + 5.5, stone3)) }
  // Stromleitung über dem Spot
  const wire = new THREE.MeshBasicMaterial({ color: 0x222222 });
  const curve = new THREE.QuadraticBezierCurve3(V3(-8, 7.2, 21), V3(2.5, 5.6, 21.5), V3(13, 8.6, 22));
  add(new THREE.Mesh(new THREE.TubeGeometry(curve, 30, .015, 5, false), wire));
}
function buildSky(scene, sunDir) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: sunDir.clone().normalize() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vP; uniform vec3 sun;
      void main(){ float h = clamp(vP.y,0.,1.);
        vec3 top = vec3(.25,.45,.72), hor = vec3(.93,.84,.68);
        vec3 c = mix(hor, top, pow(h,.55));
        float s = max(dot(normalize(vP), sun), 0.);
        c += vec3(1.,.85,.6)*pow(s,8.)*.35 + vec3(1.,.95,.85)*pow(s,400.)*3.;
        c = mix(c, vec3(.82,.72,.56), smoothstep(.06,-.02,vP.y));
        gl_FragColor = vec4(c,1.); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), mat); scene.add(sky);
}

// ---------- Nachbearbeitung (Farbe, Vignette, Zeitlupe, Aberration, Korn, Kinobalken) ----------
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uSlow: { value: 0 }, uCA: { value: 0 }, uTime: { value: 0 }, uFlash: { value: 0 }, uBars: { value: 0 }, uFade: { value: 0 }, uAspect: { value: 16 / 9 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSlow,uCA,uTime,uFlash,uBars,uFade,uAspect; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 d = vUv-.5; float r = length(d*vec2(uAspect,1.));
      float ca = uCA*(.4+r);
      vec3 c = vec3(texture2D(tDiffuse, vUv-d*ca).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv+d*ca).b);
      // warmer Look
      c = pow(c, vec3(1.02,1.,1.06)); c *= vec3(1.04,1.,.94);
      float l = dot(c, vec3(.299,.587,.114));
      c = mix(c, vec3(l)*vec3(.85,.97,1.12), uSlow*.4);
      c = (c-.5)*(1.+.12*uSlow)+.5;
      c *= 1. - smoothstep(.45, 1.25, r)*(.55+.25*uSlow);
      c += uFlash;
      c += (rnd(vUv*vec2(1920.,1080.)+floor(uTime*24.))-.5)*.045;
      if (abs(d.y) > .5-uBars) c = vec3(0.);
      c = mix(c, vec3(0.), uFade);
      gl_FragColor = vec4(c,1.); }`,
};

// ---------- HUD (2D) ----------
const FONT = '"Arial Black", "Segoe UI Black", "DejaVu Sans", sans-serif';
const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath() };
const poly = (ctx, pts) => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath() };
function avatar(ctx, img, x, y, rx, ry) {
  ctx.save(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(x, y, rx + 2, ry + 2, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.clip(); if (img) ctx.drawImage(img, x - rx, y - ry, rx * 2, ry * 2); ctx.restore();
}
function drawHud(ctx, t, imgs, cin) {
  const W = HW, H = HH;
  ctx.save(); ctx.textBaseline = 'middle';
  const hudA = 1 - cin;
  if (hudA > 0) {
    ctx.globalAlpha = hudA;
    ctx.fillStyle = 'rgba(10,10,12,.62)'; rr(ctx, W / 2 - 190, 18, 380, 64, 8); ctx.fill();
    ctx.font = `700 34px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillStyle = '#e8c15a'; ctx.fillText('15', W / 2 - 130, 51); ctx.fillStyle = '#7fb4ff'; ctx.fillText('14', W / 2 + 130, 51);
    const sec = Math.max(0, 41 - Math.floor(t)); ctx.fillStyle = sec < 30 ? '#ff5a5a' : '#fff'; ctx.fillText(`0:${String(sec).padStart(2, '0')}`, W / 2, 51);
    for (let i = 0; i < 5; i++) { ctx.fillStyle = t > (i === 4 ? IMPACT : SHOT[i]) ? 'rgba(120,130,150,.35)' : '#7fb4ff'; rr(ctx, W / 2 + 200 + i * 26, 32, 18, 36, 4); ctx.fill() }
    ctx.fillStyle = '#e8c15a'; rr(ctx, W / 2 - 218, 32, 18, 36, 4); ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(10,10,12,.62)'; rr(ctx, 40, 24, 330, 56, 8); ctx.fill();
    ctx.fillStyle = Math.floor(t * 2) % 2 ? '#ff3b3b' : '#a01e1e'; ctx.beginPath(); ctx.arc(70, 52, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `700 28px ${FONT}`; ctx.fillText('KILLCAM', 92, 53); ctx.fillStyle = '#e8c15a'; ctx.fillText(MICHI.name.toUpperCase(), 252, 53);
    ctx.fillStyle = 'rgba(10,10,12,.55)'; rr(ctx, 40, H - 96, 300, 64, 8); ctx.fill(); rr(ctx, W - 300, H - 96, 260, 64, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(66, H - 74, 22, 8); ctx.fillRect(73, H - 81, 8, 22);
    ctx.font = `700 38px ${FONT}`; ctx.fillText('100', 104, H - 63); ctx.font = `700 22px ${FONT}`; ctx.fillStyle = '#bbb'; ctx.fillText('⛨ 100', 200, H - 63);
    ctx.textAlign = 'right'; ctx.font = `700 38px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(`${30 - SHOT.filter(s => t > s).length}`, W - 150, H - 63);
    ctx.font = `700 24px ${FONT}`; ctx.fillStyle = '#bbb'; ctx.fillText('/ 90', W - 66, H - 61);
    // Fadenkreuz
    let kick = 0; SHOT.forEach(s => { const d = t - s; if (d > 0 && d < .25) kick = Math.max(kick, 1 - d / .25) });
    if (t > 3 && t < SHOT[4] + .05) { ctx.strokeStyle = 'rgba(120,255,120,.9)'; ctx.lineWidth = 3; const g = 8 + kick * 14; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(W / 2 + a * g, H / 2 + b * g); ctx.lineTo(W / 2 + a * (g + 16), H / 2 + b * (g + 16)); ctx.stroke() }) }
    ctx.globalAlpha = 1;
  }
  // Killfeed
  let y = 100; ctx.textAlign = 'left';
  for (let i = 0; i < 5; i++) {
    const d = t - (i === 4 ? IMPACT : SHOT[i]) - .05; if (d < 0) continue;
    const k = eOut(d / .25), v = VICT[i];
    ctx.save(); ctx.globalAlpha = k * (1 - cl((t - FINAL) / .4)); ctx.font = `700 30px ${FONT}`;
    const n1 = MICHI.name, n2 = v.name, w1 = ctx.measureText(n1).width, w2 = ctx.measureText(n2).width;
    const w = 20 + 42 + 12 + w1 + 18 + 92 + 14 + 40 + 14 + w2 + 12 + 42 + 20, x = W - 40 - w + (1 - k) * 60;
    ctx.fillStyle = 'rgba(10,10,12,.72)'; rr(ctx, x, y, w, 58, 6); ctx.fill(); ctx.strokeStyle = '#e0242f'; ctx.lineWidth = 3; ctx.stroke();
    let cx = x + 20;
    avatar(ctx, imgs.michi, cx + 21, y + 29, 19, 23); cx += 54;
    ctx.fillStyle = '#e8c15a'; ctx.fillText(n1, cx, y + 31); cx += w1 + 18;
    ctx.save(); ctx.translate(cx + 14, y + 31); ctx.scale(.42, .42); ctx.fillStyle = '#eee';
    poly(ctx, [[-48, -5], [0, -10], [0, 8], [-48, 18]]); ctx.fill(); ctx.fillRect(0, -11, 84, 17); poly(ctx, [[40, 5], [56, 5], [66, 44], [50, 47]]); ctx.fill(); ctx.fillRect(84, -8, 40, 13); ctx.fillRect(122, -5, 58, 6); ctx.restore();
    cx += 106;
    ctx.save(); ctx.translate(cx + 20, y + 30); ctx.fillStyle = '#eee'; ctx.beginPath(); ctx.ellipse(0, -2, 13, 15, 0, 0, 7); ctx.fill(); ctx.fillRect(-7, 10, 14, 8);
    ctx.fillStyle = '#0a0a0c'; ctx.beginPath(); ctx.arc(-5, -2, 4, 0, 7); ctx.arc(5, -2, 4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e0242f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-20, -16); ctx.lineTo(20, 12); ctx.stroke(); ctx.restore();
    cx += 54; ctx.fillStyle = '#7fb4ff'; ctx.fillText(n2, cx, y + 31); cx += w2 + 12;
    avatar(ctx, imgs[v.id], cx + 21, y + 29, 19, 23);
    ctx.restore(); y += 68;
  }
  // Zeitlupe
  const slow = slowAmt(t);
  if (slow > .05) { ctx.globalAlpha = slow; ctx.textAlign = 'center'; ctx.font = `700 30px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText('◀◀  ZEITLUPE  ×0.1', W / 2, H - 150 - cin * 40); ctx.globalAlpha = 1 }
  // Intro-Titel
  if (TLc.v === 2) nameCards(ctx, t, imgs);
  if (t < 3.2 && TLc.v === 1) {
    const a = cl(t / .5) * (1 - cl((t - 2.6) / .5));
    ctx.globalAlpha = a; ctx.textAlign = 'left'; ctx.font = `900 74px ${FONT}`; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 18;
    ctx.fillText('KILLCAM', 120, H - 230); ctx.font = `700 34px ${FONT}`; ctx.fillStyle = '#e8c15a'; ctx.fillText('A-SPOT  ·  RUNDE 30  ·  1 GEGEN 5', 124, H - 170); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
  // ACE
  const da = t - ACE;
  if (da > 0 && t < FINAL + .3) {
    const out = cl((t - FINAL + .1) / .4), k = back(da / .45);
    ctx.save(); ctx.globalAlpha = 1 - out; ctx.translate(W / 2, H * .66); ctx.scale(k, k); ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,8,10,.7)'; rr(ctx, -470, -120, 940, 250, 18); ctx.fill(); ctx.strokeStyle = '#e8c15a'; ctx.lineWidth = 4; ctx.stroke();
    ctx.font = `900 170px ${FONT}`;
    const g = ctx.createLinearGradient(0, -80, 0, 70); g.addColorStop(0, '#fff6c8'); g.addColorStop(.45, '#f2c94c'); g.addColorStop(1, '#a86a12');
    ctx.fillStyle = g; ctx.shadowColor = 'rgba(255,190,60,.8)'; ctx.shadowBlur = 40; ctx.fillText('ACE', 0, -16); ctx.shadowBlur = 0;
    ctx.save(); ctx.beginPath(); ctx.rect(-300, -100, 600, 170); ctx.clip(); ctx.globalCompositeOperation = 'lighter';
    const sx = -500 + ((da * 900) % 1400), sg = ctx.createLinearGradient(sx - 60, 0, sx + 60, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(.5, 'rgba(255,255,255,.55)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg; ctx.fillText('ACE', 0, -16); ctx.restore();
    ctx.font = `700 34px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(`${MICHI.name.toUpperCase()}  ·  5 KILLS  ·  5 HEADSHOTS`, 0, 88);
    ctx.restore();
  }
  // MVP
  const dm = t - FINAL - .6;
  if (dm > 0) {
    const k = eOut(dm / .6), x = 1100 + (1 - k) * 80;
    ctx.save(); ctx.globalAlpha = k * (1 - cl((t - D + .6) / .4)); ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(8,8,10,.55)'; rr(ctx, x - 40, 330, 760, 400, 16); ctx.fill(); ctx.fillStyle = '#e8c15a'; ctx.fillRect(x - 40, 330, 8, 400);
    ctx.save(); ctx.translate(x + 40, 410); ctx.fillStyle = '#f2c94c'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 18 : 42, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) } ctx.fill(); ctx.restore();
    ctx.font = `700 44px ${FONT}`; ctx.fillStyle = '#f2c94c'; ctx.fillText('MVP DER RUNDE', x + 100, 412);
    ctx.font = `900 130px ${FONT}`; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 20; ctx.fillText(MICHI.name.toUpperCase(), x, 530); ctx.shadowBlur = 0;
    ctx.font = `700 36px ${FONT}`; ctx.fillStyle = '#ddd'; ctx.fillText('5 Kills · 5 Headshots · 0 Schaden', x, 630);
    ctx.font = `700 30px ${FONT}`; ctx.fillStyle = '#e8c15a'; ctx.fillText('ACE auf Dust', x, 685);
    ctx.restore();
  }
  ctx.restore();
}
function nameCards(ctx, t, imgs) {
  const cards = [[-.1, spotWin(0)[0] - .05, MICHI, 'DER SCHÜTZE', '1 GEGEN 5']];
  VICT.forEach((v, i) => cards.push([spotWin(i)[0] + .1, spotWin(i)[1] - .05, v, i < 4 ? 'GEGNER ' + (i + 1) + ' VON 5' : 'LETZTER GEGNER', i < 4 ? 'CT · IM VISIER' : 'CT · GLEICH VORBEI']));
  for (const [a, b, p, sub, sub2] of cards) {
    const k = eOut((t - a) / .3) * (1 - cl((t - b) / .2)); if (k <= 0) continue;
    ctx.save(); ctx.globalAlpha = k; const x = 110 - (1 - k) * 80, y = HH - 330;
    ctx.fillStyle = 'rgba(8,8,10,.7)'; rr(ctx, x, y, 720, 170, 12); ctx.fill();
    ctx.fillStyle = p === MICHI ? '#e8c15a' : '#5a8fd8'; ctx.fillRect(x, y, 10, 170);
    avatar(ctx, imgs[p.id], x + 95, y + 85, 62, 74);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = `700 26px ${FONT}`; ctx.fillStyle = p === MICHI ? '#e8c15a' : '#7fb4ff'; ctx.fillText(sub, x + 185, y + 45);
    ctx.font = `900 ${p.name.length > 12 ? 46 : 64}px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(p.name.toUpperCase(), x + 183, y + 98);
    ctx.font = `700 22px ${FONT}`; ctx.fillStyle = '#bbb'; ctx.fillText(sub2, x + 185, y + 145);
    ctx.restore();
  }
}
function slowAmt(t) {
  let s = cl((t - SHOT[4] + .1) / .2) * (1 - cl((t - IMPACT - 1.8) / .6));
  if (TLc.v === 2) for (let i = 0; i < 4; i++) s = Math.max(s, inWin(t, spotWin(i)) * .7, inWin(t, hitWin(i)) * .8);
  return s;
}
function cinAmt(t) {
  if (TLc.v === 1) return cl(1 - (t - 2.8) / .4) + cl((t - FINAL) / .5);
  let c = Math.max(cl(1 - (t - spotWin(0)[0] + .1) / .3), cl((t - FINAL) / .5));
  for (let i = 0; i < 5; i++) c = Math.max(c, inWin(t, spotWin(i), .15));
  return cl(c);
}

// ---------- Hauptobjekt ----------
// Foto -> Textur mit weichem Rand, dazu Haut- und Haarfarbe aus dem Bild
function prepFace(img) {
  const w = 256, h = 320, c = mkCanvas(w, h), g = c.getContext('2d');
  g.drawImage(img, 0, 0, w, h);
  const avg = (x0, y0, x1, y1) => { const d = g.getImageData(x0 * w, y0 * h, (x1 - x0) * w, (y1 - y0) * h).data; let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++ } return new THREE.Color(`rgb(${r / n | 0},${gg / n | 0},${b / n | 0})`) };
  const skin = avg(.25, .5, .4, .62).lerp(avg(.6, .5, .75, .62), .5), hair = avg(.35, .02, .65, .1);
  g.globalCompositeOperation = 'destination-in';
  g.save(); g.translate(w / 2, h / 2); g.scale(1, h / w);
  const gr = g.createRadialGradient(0, 0, w * .3, 0, 0, w * .5); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.75, 'rgba(0,0,0,.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(-w, -w, w * 2, w * 2); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { tex: t, skin, hair };
}
// Höhenbild -> Normal-Map für Relief
function normalTex(src, strength = 2.5, rep = 1) {
  const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data, c = mkCanvas(w, h), g = c.getContext('2d'), o = g.createImageData(w, h);
  const L = (x, y) => { x = (x + w) % w; y = (y + h) % h; const i = (y * w + x) * 4; return (d[i] + d[i + 1] + d[i + 2]) / 765 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (L(x + 1, y) - L(x - 1, y)) * strength, dy = (L(x, y + 1) - L(x, y - 1)) * strength, n = 1 / Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    o.data[i] = (-dx * n * .5 + .5) * 255; o.data[i + 1] = (dy * n * .5 + .5) * 255; o.data[i + 2] = (n * .5 + .5) * 255; o.data[i + 3] = 255;
  }
  g.putImageData(o, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return t;
}
function create(opts = {}) {
  const variant = opts.variant || 1; useTL(variant);
  const faces = opts.faces || {}, W = opts.width || HW, H = opts.height || HH;
  const glc = mkCanvas(W, H), out = opts.canvas || mkCanvas(W, H), octx = out.getContext('2d');
  out.width = W; out.height = H;
  const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xd9c6a2, 40, 170);
  const camera = new THREE.PerspectiveCamera(50, W / H, .05, 900);
  const sunDir = V3(-22, 30, -26).normalize();
  buildSky(scene, sunDir);
  // Umgebungslicht aus dem Himmel (weichere, realistischere Beleuchtung)
  const skyScene = new THREE.Scene(); buildSky(skyScene, sunDir);
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(300, 16), new THREE.MeshBasicMaterial({ color: 0x9c7c52 })); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -2; skyScene.add(gnd);
  const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(skyScene, .04).texture; scene.environmentIntensity = .55; pmrem.dispose();
  const sun = new THREE.DirectionalLight(0xffe2b8, 3.2); sun.position.copy(sunDir).multiplyScalar(60); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 10, far: 160 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  sun.target.position.set(2, 0, 12); scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0xbcd4f0, 0x9c7a4e, .7));
  const fill = new THREE.PointLight(0xffe0c0, 0, 8, 1.5); scene.add(fill);
  const muzzleLight = new THREE.PointLight(0xffb060, 0, 14, 2); scene.add(muzzleLight);
  const popLight = new THREE.PointLight(0xffe8b0, 0, 25, 1.5); scene.add(popLight);
  const mats = {
    fabric: tex(fabricTex(), 2), skin: new THREE.MeshStandardMaterial({ color: 0xc49274, roughness: .8 }),
    hair: new THREE.MeshStandardMaterial({ color: 0x2c2219, roughness: .9 }), wood: new THREE.MeshStandardMaterial({ map: tex(woodTex(3)), roughness: .6 }),
    bag: new THREE.MeshStandardMaterial({ color: 0xa48c64, roughness: 1, map: null }),
    pad: new THREE.MeshStandardMaterial({ color: 0x1f1f1d, roughness: .6 }),
  };
  buildWorld(scene, mats);
  const faceTex = {}, imgs = {};
  for (const [k, img] of Object.entries(faces)) { faceTex[k] = prepFace(img); imgs[k] = img }
  const michi = makeChar(faceTex.michi, 't', mats, 1.2); michi.root.position.set(...MICHI.pos); scene.add(michi.root);
  const vic = VICT.map(v => { const c = makeChar(faceTex[v.id], 'ct', mats, 1.45); c.root.position.set(...v.pos); scene.add(c.root); return c });
  // weicher Kontaktschatten unter den Füßen
  const aoMat = new THREE.MeshBasicMaterial({ map: glowTex('rgba(0,0,0,.55)', 'rgba(0,0,0,.3)'), transparent: true, depthWrite: false });
  for (const c of [michi, ...vic]) { const ao = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9), aoMat); ao.rotation.x = -Math.PI / 2; ao.position.y = .012; c.root.add(ao); c.parts.ao = ao }
  // Effekte
  const add = (tx, color, blend = THREE.AdditiveBlending) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, color, transparent: true, blending: blend, depthWrite: false, fog: false })); s.visible = false; scene.add(s); return s };
  const fTex = flashTex(), gTex = glowTex(), sTex = smokeTex(), rTex = ringTex();
  const flash = add(fTex, 0xffffff), flashGlow = add(gTex, 0xffc070);
  const tracer = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1, 6), new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); tracer.visible = false; scene.add(tracer);
  const tracerGlow = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1, 8), new THREE.MeshBasicMaterial({ color: 0xff9a40, transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false })); tracerGlow.visible = false; scene.add(tracerGlow);
  const bullet = new THREE.Mesh(new THREE.CapsuleGeometry(.012, .045, 4, 10), new THREE.MeshStandardMaterial({ color: 0xc8873a, metalness: .9, roughness: .25, emissive: 0x331100 })); bullet.visible = false; scene.add(bullet);
  const rings = Array.from({ length: 14 }, () => add(rTex, 0xffffff, THREE.NormalBlending));
  const smoke = Array.from({ length: 40 }, () => add(sTex, 0xd8c3a0, THREE.NormalBlending));
  const shock = add(rTex, 0xffe8c0);
  const popGlow = add(gTex, 0xfff0d0);
  const shells = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .045, 8), new THREE.MeshStandardMaterial({ color: 0xd4a640, metalness: 1, roughness: .3 })); m.visible = false; scene.add(m); return m });
  // Funken (Instanzen)
  const NS = 60;
  const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(.018, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), NS * 5);
  sparks.frustumCulled = false; scene.add(sparks);
  const rS = mkRnd(31), SP = Array.from({ length: NS }, () => { const a = rS() * 6.28, b = (rS() - .3) * 2; return V3(Math.cos(a), b, Math.sin(a)).normalize().multiplyScalar(2 + rS() * 6) });
  // Konfetti (Instanzen)
  const NC = 700, COLS = [0xffd34d, 0xff4d6d, 0x4dd2ff, 0x7dff6b, 0xffffff, 0xb06bff, 0xff9a3d];
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(.07, .045), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .5, metalness: .3, emissive: 0x222222 }), NC);
  conf.frustumCulled = false; scene.add(conf);
  const rC = mkRnd(51), CF = Array.from({ length: NC }, (_, i) => {
    const a = rC() * 6.28, up = .2 + rC() * .9, sp = 2 + rC() * 7;
    conf.setColorAt(i, new THREE.Color(COLS[Math.floor(rC() * COLS.length)]));
    return { v: V3(Math.cos(a) * sp * (1 - up * .5), up * sp * 1.2, Math.sin(a) * sp * (1 - up * .5)), rot: V3(rC() * 6, rC() * 6, rC() * 6), spin: V3((rC() - .5) * 14, (rC() - .5) * 14, (rC() - .5) * 14), rain: V3((rC() - .5) * 9, 3 + rC() * 7, (rC() - .5) * 9), fall: .6 + rC() * .8, ph: rC() * 6 };
  });
  // Staub in der Luft
  const NM = 400, rM = mkRnd(61), mg = new THREE.BufferGeometry(), mp = new Float32Array(NM * 3);
  for (let i = 0; i < NM; i++) { mp[i * 3] = -10 + rM() * 24; mp[i * 3 + 1] = rM() * 6; mp[i * 3 + 2] = -4 + rM() * 32 }
  mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ size: .05, map: gTex, color: 0xfff0d0, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(motes);
  // Postprocessing
  const composer = new EffectComposer(renderer); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));
  const bokeh = new BokehPass(scene, camera, { focus: 1, aperture: .0008, maxblur: .012 }); bokeh.enabled = false; composer.addPass(bokeh);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), .55, .5, .86); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.uAspect.value = W / H; composer.addPass(grade);

  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = V3(1, 1, 1);
  const headW = (c, o = new THREE.Vector3()) => { c.root.updateMatrixWorld(true); return c.parts.head.getWorldPosition(o) };
  const muzzleW = (o = new THREE.Vector3()) => { michi.root.updateMatrixWorld(true); return michi.parts.gun.localToWorld(o.set(0, .015, .79)) };
  const aimChar = (c, target, from) => {
    const p = c.root.position, dx = target.x - p.x, dz = target.z - p.z;
    c.root.rotation.y = Math.atan2(dx, dz);
    const dy = target.y - (p.y + 1.38), hd = Math.hypot(dx, dz);
    c.parts.upper.rotation.x = -Math.atan2(dy, hd);
  };
  const vHead0 = VICT.map((v, i) => { const c = vic[i]; aimChar(c, V3(0, 1.5, 0)); return headW(c, new THREE.Vector3()) });
  // Zielwinkel von Michi zu jedem Kopf
  const yawPitch = p => { const dx = p.x, dz = p.z, dy = p.y - 1.38; return [Math.atan2(dx, dz), -Math.atan2(dy, Math.hypot(dx, dz))] };
  const AIMS = vHead0.map(yawPitch);
  const lerpAng = (a, b, k) => a + (b - a) * k;

  function michiAim(t) {
    let i = 0; while (i < 4 && t > SHOT[i] + .2) i++;
    const prev = i ? AIMS[i - 1] : [AIMS[0][0] - .5, .05], next = AIMS[i];
    const t0 = i ? SHOT[i - 1] + .2 : AIM0[0] - .6, t1 = AIM0[i] + TLc.aimDur;
    const k = ease((t - t0) / (t1 - t0));
    let kick = 0; SHOT.forEach(s => { const d = t - s; if (d > 0 && d < .3) kick = Math.max(kick, Math.sin(cl(d / .3) * Math.PI) * .07) });
    return [lerpAng(prev[0], next[0], k), lerpAng(prev[1], next[1], k) - kick, i];
  }

  function camAt(t, pos, look) { return TLc.v === 2 ? camAt2(t, pos, look) : camAtBase(t, pos, look) }
  function camAtBase(t, pos, look) {
    let fov = 50, roll = 0;
    if (t < 3.2) {
      // Drohnenflug über die Map bis hinter Michis Schulter
      const k = ease(t / 3.2), path = new THREE.CatmullRomCurve3([V3(24, 17, 42), V3(4, 15, 34), V3(-13, 9, 20), V3(-7, 4, 3), V3(-.9, 2.15, -2.6)]);
      path.getPoint(Math.pow(k, .9), pos);
      const [y, p] = AIMS[0], ov = osPos(y - .5, tmp2);
      look.lerpVectors(V3(1, 1.5, 20), V3(ov.x + Math.sin(y - .5) * 10, 1.6, ov.z + Math.cos(y - .5) * 10), eIn(k));
      if (k > .85) pos.lerp(osPos(michiAim(t)[0], tmp2), (k - .85) / .15);
      roll = Math.sin(k * Math.PI) * -.05; fov = lerp(62, 52, k);
      return { fov, roll };
    }
    const [yaw, pitch, cur] = michiAim(t);
    if (t < SHOT[4] + .02) {
      osPos(yaw, pos);
      const h = vHead0[cur]; look.set(Math.sin(yaw) * 20, 1.38 - Math.tan(pitch) * 20, Math.cos(yaw) * 20);
      look.lerp(h, .0);
      // Zoom beim Schuss
      const ds = t - SHOT[cur]; fov = 50 - 22 * ease((t - AIM0[cur]) / .6) + (ds > 0 ? 6 * Math.exp(-ds * 6) : 0);
      if (cur === 4) fov = 50 - 26 * ease((t - AIM0[4]) / 1.0);
      // Zwischenschnitt auf das Opfer (Kill 1 und 3)
      for (const i of [0, 2]) {
        const d = t - SHOT[i]; if (d > .06 && d < .9) {
          const vp = VICT[i].pos, side = V3(Math.cos(AIMS[i][0]), 0, -Math.sin(AIMS[i][0]));
          pos.set(vp[0], vp[1], vp[2]).addScaledVector(side, -(2.6 + d * .6)).add(V3(0, 2.3 + d * .3, 0)).addScaledVector(V3(Math.sin(AIMS[i][0]), 0, Math.cos(AIMS[i][0])), .6);
          look.set(vp[0], vp[1] + .8 - d * .5, vp[2]).addScaledVector(V3(Math.sin(AIMS[i][0]), 0, Math.cos(AIMS[i][0])), .5); fov = 48; roll = .03;
        }
      }
      return { fov, roll };
    }
    if (t < IMPACT) {
      // Bullet-Cam
      const u = (t - SHOT[4]) / (IMPACT - SHOT[4]), m = muzzleW(tmp2).clone(), h = vHead0[4], dir = h.clone().sub(m).normalize();
      const k = 1 - Math.pow(1 - u, 1.7), bp = m.clone().lerp(h, k);
      const side = V3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(side).normalize(), a = u * 4.2 + .6;
      const off = side.clone().multiplyScalar(Math.cos(a) * .22).addScaledVector(up, Math.sin(a) * .22 + .05);
      pos.copy(bp).addScaledVector(dir, -.55 - (1 - u) * .3).add(off);
      look.copy(bp).addScaledVector(dir, 2.5);
      fov = lerp(38, 58, eOut(u)); roll = Math.sin(a) * .25;
      return { fov, roll };
    }
    if (t < FINAL) {
      // Orbit um die Explosion
      const d = t - IMPACT, h = vHead0[4], a = -2.75 - d * .4, r = 4 + d * .8;
      pos.set(h.x + Math.sin(a) * r, h.y + .8 + d * .5, h.z + Math.cos(a) * r);
      look.set(h.x + .2, h.y + 1.0 + d * .2, h.z - .6);
      fov = 55; roll = 0;
      return { fov, roll };
    }
    // Finale: Orbit um Michi
    const d = t - FINAL, a = -.55 + ease(d / 5) * 1.3, v2 = TLc.v === 2, r = (v2 ? 2.1 : 2.9) - ease(d / 5) * (v2 ? .55 : .6);
    pos.set(Math.sin(a) * r, (v2 ? 1.55 : 1.35) + d * .04, Math.cos(a) * r); look.set(-.15 + Math.cos(a) * (v2 ? .45 : .55), v2 ? 1.62 : 1.45, 0 - Math.sin(a) * (v2 ? .45 : .55));
    fov = 38; roll = 0;
    return { fov, roll };
  }
  // Version 2: Gesichter groß. Liefert zusätzlich die Fokusweite für die Tiefenunschärfe.
  const cA = new THREE.Vector3(), cB = new THREE.Vector3(), lA = new THREE.Vector3(), lB = new THREE.Vector3();
  function faceCam(c, k, o, l, dist0 = 1.3, dist1 = .95, sideOff = .32) {
    const h = headW(c, tmp2).clone(), ry = c.root.rotation.y, f = V3(Math.sin(ry), 0, Math.cos(ry)), sd = V3(f.z, 0, -f.x);
    o.copy(h).addScaledVector(f, lerp(dist0, dist1, ease(k))).addScaledVector(sd, lerp(sideOff, sideOff * .4, k)).add(V3(0, -.03, 0));
    l.copy(h).add(V3(0, -.02, 0)); return h;
  }
  function camAt2(t, pos, look) {
    let fov = 50, roll = 0, focus = 0;
    const [yaw] = michiAim(t);
    const os = (o, l) => { osPos(yaw, o); const [y2, p2] = michiAim(t); l.set(Math.sin(y2) * 20, 1.38 - Math.tan(p2) * 20, Math.cos(y2) * 20) };
    // Intro: Michi in Nahaufnahme
    const s0 = spotWin(0)[0];
    if (t < s0) {
      const k = t / s0; faceCam(michi, k, pos, look, 1.25, .8, -.45);
      fov = 34; focus = pos.distanceTo(look); return { fov, roll, focus };
    }
    for (let i = 0; i < 5; i++) {
      const sw = spotWin(i);
      if (t >= sw[0] && t < sw[1]) {
        faceCam(vic[i], (t - sw[0]) / (sw[1] - sw[0]), pos, look, i === 4 ? 1.5 : 1.3, i === 4 ? .85 : .95, i % 2 ? -.32 : .32);
        fov = i === 4 ? 30 : 33; focus = pos.distanceTo(look); return { fov, roll, focus };
      }
      // Reißschwenk zurück über die Schulter
      if (t >= sw[1] && t < sw[1] + .25) {
        const k = eIn((t - sw[1]) / .25);
        faceCam(vic[i], 1, cA, lA, i === 4 ? 1.5 : 1.3, i === 4 ? .85 : .95, i % 2 ? -.32 : .32); os(cB, lB);
        pos.lerpVectors(cA, cB, k); look.lerpVectors(lA, lB, k); fov = lerp(33, 44, k); roll = Math.sin(k * Math.PI) * .12;
        return { fov, roll, focus: 0 };
      }
      if (i < 4) {
        const hw = hitWin(i);
        if (t >= hw[0] && t < hw[1]) {
          const k = (t - hw[0]) / (hw[1] - hw[0]), vp = vic[i].root.position, f = V3(-vp.x, 0, -vp.z).normalize(), sd = V3(f.z, 0, -f.x).multiplyScalar(i % 2 ? 1 : -1);
          const h = headW(vic[i], tmp2);
          pos.set(vp.x, vp.y + 2.3 - k * .3, vp.z).addScaledVector(sd, .35 + k * .2).addScaledVector(f, -1.5 - k * .2);
          look.copy(h); fov = 40; roll = -.04; focus = pos.distanceTo(h); return { fov, roll, focus };
        }
      }
    }
    if (t < SHOT[4] + .02) {
      os(pos, look); const cur = michiAim(t)[2];
      fov = 44 - 16 * ease((t - AIM0[cur] - .1) / .3) + (t > SHOT[cur] ? 6 * Math.exp(-(t - SHOT[cur]) * 6) : 0);
      return { fov, roll, focus: 0 };
    }
    const r = camAtBase(t, pos, look);
    if (t >= FINAL) r.focus = pos.distanceTo(look);
    return r;
  }
  function osPos(yaw, o) { // Über-die-Schulter-Position
    const sx = -1.1, sy = 2.0, sz = -2.7;
    return o.set(Math.cos(yaw) * sx + Math.sin(yaw) * sz, sy, -Math.sin(yaw) * sx + Math.cos(yaw) * sz);
  }

  const pos = new THREE.Vector3(), look = new THREE.Vector3();
  function render(t) {
    useTL(variant); t = ((t % D) + D) % D;
    // ---- Figuren ----
    const [yaw, pitch, cur] = michiAim(t);
    const fin = t >= FINAL;
    michi.root.rotation.y = fin ? -.55 + ease((t - FINAL) / 5) * 1.3 - .1 : yaw; michi.parts.upper.rotation.x = fin ? 0 : pitch;
    michi.parts.upper.position.y = 1.0 + Math.sin(t * 2.2) * .008;
    michi.parts.arms.visible = !fin; michi.parts.win.visible = fin;
    michi.parts.head.rotation.y = 0;
    if (fin) michi.parts.upper.position.y += Math.abs(Math.sin((t - FINAL) * 3)) * .02;
    vic.forEach((c, i) => {
      const v = VICT[i], hitT = i === 4 ? IMPACT : SHOT[i], d = t - hitT;
      c.root.visible = !fin || i < 4;
      aimChar(c, V3(0, 1.5, 0)); c.root.position.set(...v.pos);
      c.fall.rotation.set(0, 0, 0); c.fall.position.set(0, 0, 0);
      for (const k of ['legL', 'legR', 'torso', 'arms', 'head']) { c.parts[k].position.copy(c.parts[k].userData.base); c.parts[k].rotation.set(0, 0, 0) }
      c.parts.head.rotation.set(0, 0, 0);
      c.parts.faceMat.emissiveIntensity = .22;
      if (d < 0) {
        // seitliches Peeken
        if (i === 3) c.root.position.x += Math.sin(t * 2.4) * .5;
        if (i === 1) c.root.position.z += Math.sin(t * 1.7) * .25;
        c.parts.upper.rotation.y = Math.sin(t * 1.3 + i) * .06;
      } else if (i < 4) {
        c.parts.faceMat.emissiveIntensity = .22 + 3 * Math.exp(-d * 14);
        const k = back(d / TLc.fallDur), side = i % 2 ? 1 : -1;
        c.fall.rotation.x = -1.42 * k; c.fall.rotation.z = side * .25 * k;
        c.fall.position.z = -.35 * eOut(d / .5);
        c.parts.head.rotation.x = -.6 * eOut(d / .25);
        c.parts.arms.rotation.x = .8 * eOut(d / .5);
      } else {
        // Thorsten fliegt in Einzelteilen davon (Zeitlupe, kein Blut)
        const tau = d * (d < 1.8 ? .32 : .32 + (d - 1.8) * .3), g = 9.8;
        c.parts.faceMat.emissiveIntensity = .22 + 3 * Math.exp(-d * 6);
        const VEL = { legL: [.9, 2.2, -1.6, 3, 0, 2], legR: [-1.1, 2.4, -1.2, -2, 1, -3], torso: [.2, 3.6, -2.2, -1.5, .5, .4], arms: [-1.8, 3.2, -.6, 2, 3, 1], head: [.6, 5.2, -2.8, -3.2, 2.2, .7] };
        for (const [k, vv] of Object.entries(VEL)) {
          const p = c.parts[k];
          p.position.x += vv[0] * tau; p.position.y += vv[1] * tau - .5 * g * tau * tau * .55; p.position.z += vv[2] * tau;
          p.rotation.set(vv[3] * tau * 2, vv[4] * tau * 2, vv[5] * tau * 2);
        }
      }
    });
    // ---- Kamera ----
    const { fov, roll, focus } = camAt(t, pos, look);
    bokeh.enabled = !!focus; if (focus) bokeh.uniforms.focus.value = focus;
    let shake = 0; SHOT.forEach((s, j) => { const d = t - s; if (d > 0 && d < .35 && j < 4) shake = Math.max(shake, (1 - d / .35) * .03) });
    if (t > IMPACT && t < IMPACT + .6) shake = Math.max(shake, (1 - (t - IMPACT) / .6) * .08);
    pos.x += Math.sin(t * 93) * shake; pos.y += Math.cos(t * 71) * shake;
    camera.position.copy(pos); camera.up.set(Math.sin(roll), Math.cos(roll), 0); camera.lookAt(look); camera.fov = fov; camera.updateProjectionMatrix();
    // ---- Effekte ----
    const mz = muzzleW(new THREE.Vector3());
    flash.visible = flashGlow.visible = tracer.visible = tracerGlow.visible = bullet.visible = false; muzzleLight.intensity = 0;
    rings.forEach(r => r.visible = false); smoke.forEach(s => s.visible = false); shells.forEach(s => s.visible = false);
    let si = 0, ni = 0;
    SHOT.forEach((s, i) => {
      const d = t - s;
      if (d > -.01 && d < .06) {
        flash.visible = flashGlow.visible = true; flash.position.copy(mz); flashGlow.position.copy(mz);
        const f = 1 - cl(d / .06); flash.scale.setScalar(.55 * f + .2); flash.material.rotation = i * 1.7; flashGlow.scale.setScalar(1.6 * f);
        muzzleLight.position.copy(mz); muzzleLight.intensity = 60 * f;
      }
      // Hülse
      if (d > 0 && d < .9 && si < shells.length) {
        const sh = shells[si++], y0 = michi.root.rotation.y, right = V3(-Math.cos(y0), 0, Math.sin(y0));
        sh.visible = true; sh.position.copy(mz).addScaledVector(V3(Math.sin(y0), 0, Math.cos(y0)), -.55).addScaledVector(right, .05 + d * 1.6); sh.position.y += d * 2.2 - 4.9 * d * d;
        if (sh.position.y < .02) sh.position.y = .02; sh.rotation.set(d * 30, d * 12, d * 20);
      }
      // Rauch an der Mündung
      if (d > 0 && d < 1.2) for (let j = 0; j < 3; j++) {
        const sm = smoke[ni++]; if (!sm) break; const dd = d - j * .04; if (dd < 0) continue;
        sm.visible = true; sm.position.copy(mz).add(V3(0, dd * .4, 0)); sm.position.x += Math.sin(j * 2 + dd) * .1;
        sm.scale.setScalar(.15 + dd * .8); sm.material.opacity = .35 * (1 - dd / 1.2); sm.material.color.setHex(0xcfc6b8);
      }
      if (i < 4) {
        // Leuchtspur zum Kopf
        const h = headW(vic[i], tmp); if (d > 0 && d < .08) {
          const a = mz.clone().lerp(vHead0[i], cl(d / .04) * .5), b = mz.clone().lerp(vHead0[i], cl(d / .04));
          for (const tr of [tracer, tracerGlow]) { tr.visible = true; tr.position.lerpVectors(a, b, .5); tr.scale.set(1, a.distanceTo(b) + .01, 1); tr.quaternion.setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize()) }
        }
      }
    });
    // Kugel für die Bullet-Cam
    if (t > SHOT[4] && t < IMPACT) {
      const u = (t - SHOT[4]) / (IMPACT - SHOT[4]), k = 1 - Math.pow(1 - u, 1.7), h = vHead0[4], dir = h.clone().sub(mz).normalize();
      bullet.visible = true; bullet.position.copy(mz).lerp(h, k); bullet.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); bullet.rotation.y += 0;
      const trailLen = 1.2; tracer.visible = tracerGlow.visible = true;
      const a = bullet.position.clone().addScaledVector(dir, -trailLen), b = bullet.position.clone().addScaledVector(dir, -.04);
      for (const tr of [tracer, tracerGlow]) { tr.position.lerpVectors(a, b, .5); tr.scale.set(1, trailLen, 1); tr.quaternion.setFromUnitVectors(V3(0, 1, 0), dir) }
      tracerGlow.material.opacity = .18;
      rings.forEach((r, j) => {
        const rk = (j + 1) / (rings.length + 1); if (rk > k) return; const age = (k - rk) * 6;
        r.visible = true; r.position.copy(mz).lerp(h, rk); r.scale.setScalar(.06 + age * .25); r.material.opacity = .35 * Math.max(0, 1 - age);
      });
    } else tracerGlow.material.opacity = .25;
    // Treffer: Funken + Staub
    const hits = [...SHOT.slice(0, 4), IMPACT];
    let n = 0;
    hits.forEach((ht, i) => {
      const d = t - ht, h = vHead0[i], span = i === 4 ? 1.6 : .55;
      for (let j = 0; j < NS; j++) {
        if (d > 0 && d < span) {
          const dd = i === 4 ? d * .35 : d, v = SP[j];
          tmp.copy(h).addScaledVector(v, dd * (i === 4 ? 1.3 : .8)); tmp.y -= 4.9 * dd * dd;
          M4.compose(tmp, Q, S1.clone().multiplyScalar(1 - d / span)); sparks.setMatrixAt(n++, M4);
        }
      }
      if (d > 0 && d < 1.6) for (let j = 0; j < 4; j++) {
        const sm = smoke[ni++]; if (!sm) break; const dd = i === 4 ? d * .5 : d;
        sm.visible = true; sm.position.copy(h).add(V3(Math.sin(j * 1.9) * dd * .8, dd * .3 + j * .05, Math.cos(j * 1.9) * dd * .8 - dd * .4));
        sm.scale.setScalar(.3 + dd * 1.6); sm.material.opacity = .45 * (1 - d / 1.6); sm.material.color.setHex(0xd8c3a0);
      }
    });
    for (let j = n; j < sparks.count; j++) { M4.makeScale(0, 0, 0); sparks.setMatrixAt(j, M4) }
    sparks.instanceMatrix.needsUpdate = true;
    // Thorsten: Druckwelle + Licht + Konfetti
    const dp = t - IMPACT;
    shock.visible = popGlow.visible = dp > 0 && dp < 1.5; popLight.intensity = 0;
    if (shock.visible) {
      const h = vHead0[4]; shock.position.copy(h); shock.scale.setScalar(.5 + eOut(dp / 1.5) * 7); shock.material.opacity = 1 - dp / 1.5;
      popGlow.position.copy(h); popGlow.scale.setScalar(2.2 * Math.exp(-dp * 4)); popLight.position.copy(h); popLight.intensity = 120 * Math.exp(-dp * 5);
    }
    const h4 = vHead0[4];
    for (let i = 0; i < NC; i++) {
      const c = CF[i];
      if (t < FINAL && dp > 0) {
        const tau = dp * (dp < 1.8 ? .35 : .35 + (dp - 1.8) * .6), k = 1.4, e = 1 - Math.exp(-k * tau);
        tmp.set(h4.x + c.v.x / k * e + Math.sin(tau * 3 + c.ph) * .2, h4.y + (c.v.y + 2.5 / k) / k * e - 2.5 * tau / k, h4.z + c.v.z / k * e);
        Q.setFromEuler(new THREE.Euler(c.rot.x + c.spin.x * tau, c.rot.y + c.spin.y * tau, c.rot.z + c.spin.z * tau));
        M4.compose(tmp, Q, S1);
      } else if (t >= FINAL) {
        const dd = t - FINAL + 2.5, y = c.rain.y - c.fall * dd + 2;
        tmp.set(c.rain.x * .7 + Math.sin(dd * 1.3 + c.ph) * .3, ((y % 9) + 9) % 9 - .5, c.rain.z * .7 + Math.cos(dd + c.ph) * .3);
        Q.setFromEuler(new THREE.Euler(c.rot.x + c.spin.x * dd * .4, c.rot.y + c.spin.y * dd * .4, c.rot.z));
        M4.compose(tmp, Q, S1);
      } else M4.makeScale(0, 0, 0);
      conf.setMatrixAt(i, M4);
    }
    conf.instanceMatrix.needsUpdate = true;
    // Staub schwebt
    const pa = motes.geometry.attributes.position;
    for (let i = 0; i < NM; i++) { pa.setY(i, ((mp[i * 3 + 1] + t * .08 + Math.sin(i + t) * .05) % 6)); pa.setX(i, mp[i * 3] + Math.sin(t * .3 + i) * .2) }
    pa.needsUpdate = true;
    // Licht aufs Gesicht im Finale
    fill.intensity = fin ? 6 : 0; fill.position.set(Math.sin(.6) * 2.4, 1.9, 2.2);
    // ---- Post ----
    const slow = slowAmt(t);
    let fl = 0; SHOT.forEach((s, i) => { const d = t - s; if (d > 0 && d < .08 && i < 4) fl = Math.max(fl, .08 * (1 - d / .08)) });
    if (dp > 0 && dp < .25) fl = Math.max(fl, .55 * (1 - dp / .25));
    const cin = cinAmt(t);
    grade.uniforms.uSlow.value = slow; grade.uniforms.uFlash.value = fl; grade.uniforms.uTime.value = t;
    grade.uniforms.uCA.value = .004 + slow * .01 + (dp > 0 && dp < .5 ? (.5 - dp) * .04 : 0) + (t < 3.2 ? .004 : 0);
    grade.uniforms.uBars.value = .1 * cl(cin);
    grade.uniforms.uFade.value = Math.max(cl(1 - t / .35), cl((t - (D - .5)) / .5));
    bloom.strength = .5 + slow * .3;
    composer.render();
    // ---- HUD ----
    octx.setTransform(1, 0, 0, 1, 0, 0); octx.drawImage(glc, 0, 0, out.width, out.height);
    octx.setTransform(out.width / HW, 0, 0, out.height / HH, 0, 0);
    drawHud(octx, t, imgs, cl(cin));
    const fade = Math.max(cl(1 - t / .35), cl((t - (D - .5)) / .5)); if (fade > 0) { octx.fillStyle = `rgba(0,0,0,${fade})`; octx.fillRect(0, 0, HW, HH) }
    return out;
  }
  function resize(w, h) { out.width = w; out.height = h; renderer.setSize(w, h, false); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2); grade.uniforms.uAspect.value = w / h; camera.aspect = w / h; camera.updateProjectionMatrix() }
  function dispose() { renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss() }
  return { canvas: out, render, resize, dispose, D: TLc.D };
}
function loadFaces(src) {
  return Promise.all(Object.entries(src).map(([k, s]) => new Promise(res => { const i = new Image(); i.onload = () => res([k, i]); i.onerror = () => res([k, null]); i.src = s }))).then(a => Object.fromEntries(a.filter(e => e[1])));
}
// Live abspielen; gibt eine Stopp-Funktion zurück
function play(canvas, facesSrc, opts = {}) {
  let stop = false, raf = 0, kc = null;
  loadFaces(facesSrc).then(faces => {
    if (stop) return;
    const r = canvas.getBoundingClientRect(), w = Math.min(1920, Math.round(r.width * Math.min(devicePixelRatio || 1, 2))) || 1920, h = Math.round(w * 9 / 16);
    canvas.width = w; canvas.height = h;
    kc = create({ faces, canvas, width: w, height: h, variant: opts.variant });
    const t0 = performance.now();
    const loop = now => {
      if (stop) return; const t = (now - t0) / 1000;
      if (opts.loops && t >= TLS[opts.variant || 1].D * opts.loops) { opts.onEnd && opts.onEnd(); return }
      kc.render(t); raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  });
  return () => { stop = true; cancelAnimationFrame(raf); if (kc) kc.dispose() };
}
const durations = { 2: TLS[1].D, 3: TLS[2].D };
export { create, play, loadFaces, durations };

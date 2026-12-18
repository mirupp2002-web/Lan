// Nuke-Außenbereich (Nachbau aus Wahrzeichen: Kühlturm, Silo, Container, Halle, Strahlenschilder)
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { V3, rng, cl, lerp } from './util.js';
import { pbr, mkMat, tex, fbm, toCanvas } from './tex.js';

const M = {};           // Materialien
export const SUN_DIR = V3(-.55, .42, .72).normalize(); // von der Szene zur Sonne

function scaleBoxUV(geo, w, h, d, tile) {
  const uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile) }
  uv.needsUpdate = true; return geo;
}
export function boxT(w, h, d, mat, tile = 3, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(scaleBoxUV(new THREE.BoxGeometry(w, h, d), w, h, d, tile), mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; return m;
}
function cylT(r0, r1, h, mat, x, y, z, seg = 32, tileV = 3) { const g = new THREE.CylinderGeometry(r0, r1, h, seg, 1, false); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * 2 * r0 / tileV, uv.getY(i) * h / tileV); const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m }

// Makro-Variation: großflächige Helligkeitsschwankung gegen sichtbare Kachelung
let macroTex;
function macro(mat, scale = 1 / 70, amt = .4) {
  if (!macroTex) { const W = 256, f = fbm(W, W, { oct: 5, base: 3, seed: 77 }); const a = new Uint8ClampedArray(W * W * 4); for (let i = 0; i < W * W; i++) { a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = f[i] * 255; a[i * 4 + 3] = 255 } macroTex = tex(toCanvas(W, W, a), { srgb: false, aniso: 2 }) }
  mat.onBeforeCompile = sh => {
    sh.uniforms.macroTex = { value: macroTex }; sh.uniforms.macroS = { value: scale }; sh.uniforms.macroA = { value: amt };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform sampler2D macroTex; uniform float macroS, macroA;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n{ float mm=texture2D(macroTex, vWP.xz*macroS).r*.7+texture2D(macroTex, vWP.xz*macroS*3.7+vWP.y*.01).r*.3; diffuseColor.rgb*=1.-macroA*.5+macroA*mm*1.0; }');
  };
  mat.customProgramCacheKey = () => 'macro' + scale + amt;
  return mat;
}

function trefoilCanvas(size = 512, text = 'ACHTUNG') {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), s = size;
  x.fillStyle = '#e8b800'; x.fillRect(0, 0, s, s); x.strokeStyle = '#111'; x.lineWidth = s * .035; x.strokeRect(s * .03, s * .03, s * .94, s * .94);
  x.fillStyle = '#111'; x.beginPath(); x.arc(s / 2, s * .4, s * .09, 0, 7); x.fill();
  for (let i = 0; i < 3; i++) { x.beginPath(); const a0 = -Math.PI / 2 + i * 2 * Math.PI / 3 - Math.PI / 6; x.moveTo(s / 2, s * .4); x.arc(s / 2, s * .4, s * .3, a0, a0 + Math.PI / 3); x.closePath(); x.fill() }
  x.fillStyle = '#e8b800'; x.beginPath(); x.arc(s / 2, s * .4, s * .06, 0, 7); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(s / 2, s * .4, s * .04, 0, 7); x.fill();
  x.fillStyle = '#111'; x.font = `bold ${s * .13}px Arial, sans-serif`; x.textAlign = 'center'; x.fillText(text, s / 2, s * .87);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function hazardCanvas() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#d9a900'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#16140f';
  for (let i = -2; i < 12; i++) { x.beginPath(); x.moveTo(i * 32, 64); x.lineTo(i * 32 + 16, 64); x.lineTo(i * 32 + 48, 0); x.lineTo(i * 32 + 32, 0); x.fill() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function steamTex() {
  const W = 256, f = fbm(W, W, { oct: 5, base: 3, seed: 5, gain: .55 }), a = new Uint8ClampedArray(W * W * 4);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const i = y * W + x, dx = (x / W - .5) * 2, dy = (y / W - .5) * 2, r = Math.hypot(dx, dy); const fall = Math.max(0, 1 - r); const v = Math.max(0, f[i] * 1.6 - .25) * fall * fall; a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = 255; a[i * 4 + 3] = Math.min(255, v * 255 * 1.3) }
  const t = new THREE.CanvasTexture(toCanvas(W, W, a)); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildWorld(scene, renderer) {
  const W = { clock: [], colliders: [] };
  // ---------- Himmel, Sonne, Umgebungslicht ----------
  const sky = new Sky(); sky.scale.setScalar(4500); scene.add(sky);
  const u = sky.material.uniforms; u.turbidity.value = 2.0; u.rayleigh.value = 1.5; u.mieCoefficient.value = .0012; u.mieDirectionalG.value = .92; u.sunPosition.value.copy(SUN_DIR);
  const pm = new THREE.PMREMGenerator(renderer); const envScene = new THREE.Scene(); const sk2 = new Sky(); sk2.scale.setScalar(4500); Object.keys(u).forEach(k => sk2.material.uniforms[k].value = u[k].value && u[k].value.clone ? u[k].value.clone() : u[k].value); envScene.add(sk2);
  scene.environment = pm.fromScene(envScene, 0, .1, 2000).texture; scene.environmentIntensity = .34;
  scene.fog = new THREE.FogExp2(0x9fb2c6, .0011);
  const sun = new THREE.DirectionalLight(0xffecd6, 7.5); sun.position.copy(SUN_DIR).multiplyScalar(80); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  const sc = sun.shadow.camera; sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -36; sc.near = 1; sc.far = 190; sun.shadow.bias = -.0003; sun.shadow.normalBias = .04; sun.shadow.radius = 2.2;
  scene.add(sun, sun.target); W.sun = sun;
  // Wolken (zwei Schichten)
  {
    const S = 1024, f1 = fbm(S, S, { oct: 6, base: 4, seed: 91, gain: .5 }), a = new Uint8ClampedArray(S * S * 4);
    for (let i = 0; i < S * S; i++) { const v = Math.max(0, Math.min(1, (f1[i] - .46) * 3.2)); a[i * 4] = 255; a[i * 4 + 1] = 252; a[i * 4 + 2] = 248; a[i * 4 + 3] = v * 235 }
    const ct = tex(toCanvas(S, S, a), { rep: [3, 3] }); const cm = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshBasicMaterial({ map: ct, transparent: true, depthWrite: false, fog: false, opacity: .9 })); cm.rotation.x = -Math.PI / 2; cm.position.y = 1500; cm.renderOrder = -1; scene.add(cm); W.clouds = cm;
  }

  // ---------- Materialien ----------
  const rep = (x, y) => [x, y];
  M.concrete = macro(mkMat(pbr({ seed: 1, base: [.27, .27, .26], mottle: .13, grain: .06, pits: 900, stain: .5, rough: [.78, .95], bump: 3.0, streak: 40 }), { rep: [1, 1], normalScale: .9 }));
  M.ground = macro(mkMat(pbr({ seed: 2, base: [.21, .21, .20], mottle: .14, grain: .07, pits: 1400, stain: .6, rough: [.7, .95], bump: 3.4, scratches: 80 }), { rep: [1, 1], normalScale: 1.0 }), 1 / 60, .5);
  M.asphalt = macro(mkMat(pbr({ seed: 3, base: [.11, .11, .12], mottle: .12, grain: .22, pits: 2600, rough: [.8, .96], bump: 4.5, scratches: 120 }), { rep: [1, 1], normalScale: 1.1 }), 1 / 50, .5);
  M.wall = macro(mkMat(pbr({ seed: 4, base: [.36, .34, .30], mottle: .1, grain: .05, pits: 500, stain: .8, rough: [.82, .95], bump: 2.4, streak: 120 }), { rep: [1, 1], normalScale: .8 }), 1 / 40, .35);
  M.wallDark = macro(mkMat(pbr({ seed: 5, base: [.30, .30, .30], mottle: .12, grain: .06, pits: 800, stain: .9, rough: [.8, .95], bump: 2.6 }), {}), 1 / 40, .3);
  const cont = (seed, c) => mkMat(pbr({ seed, base: c, mottle: .06, grain: .05, rough: [.45, .75], bump: 1.4, ribs: 1, ribW: 64, wear: .55, wearCol: [.38, .17, .08], scratches: 260, streak: 40 }), { rep: [1, 1], metal: .35, normalScale: .9 });
  M.cBlue = cont(11, [.13, .22, .36]); M.cRed = cont(12, [.42, .15, .1]); M.cGreen = cont(13, [.14, .27, .19]); M.cOrange = cont(14, [.62, .33, .1]); M.cGrey = cont(15, [.36, .38, .39]); M.cYellow = cont(16, [.62, .5, .12]);
  M.rust = mkMat(pbr({ seed: 20, base: [.35, .17, .09], mottle: .25, grain: .1, rough: [.7, .95], bump: 3, wear: .2 }), { metal: .5 });
  M.steel = mkMat(pbr({ seed: 21, base: [.42, .43, .44], mottle: .1, grain: .06, rough: [.35, .65], bump: 1.4, scratches: 200, wear: .08 }), { metal: .85 });
  M.door = mkMat(pbr({ seed: 22, base: [.5, .22, .1], mottle: .1, grain: .05, rough: [.5, .8], bump: 1.2, ribs: 1, ribW: 32, wear: .5, wearCol: [.3, .14, .08], streak: 60 }), { rep: [1, 1], metal: .4 });
  M.yellow = new THREE.MeshStandardMaterial({ color: 0xd8a800, roughness: .5, metalness: .3 });
  M.black = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: .7, metalness: .4 });
  M.glass = new THREE.MeshStandardMaterial({ color: 0x1b2833, roughness: .12, metalness: .6, envMapIntensity: 1.6 });
  M.white = macro(mkMat(pbr({ seed: 24, base: [.5, .5, .48], mottle: .07, grain: .04, stain: .9, rough: [.7, .9], bump: 1.6, streak: 100 }), {}), 1 / 40, .25);
  M.tower = mkMat(pbr({ seed: 25, base: [.56, .55, .52], mottle: .12, grain: .05, stain: 1, rough: [.85, .95], bump: 1.6, streak: 260 }), {});
  M.barrelB = new THREE.MeshStandardMaterial({ color: 0x1c3f7a, roughness: .45, metalness: .5 }); M.barrelR = new THREE.MeshStandardMaterial({ color: 0x8e1d14, roughness: .5, metalness: .5 });
  M.wood = new THREE.MeshStandardMaterial({ map: (() => { const t = new THREE.TextureLoader().load('/assets/hardwood2_diffuse.jpg'); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t })(), color: 0xb08a60, roughness: .8 });
  const hz = hazardCanvas(); M.hazard = new THREE.MeshStandardMaterial({ map: hz, roughness: .6, metalness: .2 });
  W.M = M;
  if (new URLSearchParams(location.search).get('dbg')) { const avg = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 97) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++ } return [r / n | 0, g / n | 0, b / n | 0] }; for (const k of ['ground', 'asphalt', 'concrete', 'wall']) console.log(k, 'map', avg(M[k].map.image), 'rough', avg(M[k].roughnessMap.image), 'normal', avg(M[k].normalMap.image)) }

  // ---------- Boden ----------
  { const pl = new URLSearchParams(location.search).get('plain'); const g0 = M.ground;
    if (pl === '1') M.ground = new THREE.MeshStandardMaterial({ color: 0x777777, roughness: .9 });
    if (pl === '2') M.ground = new THREE.MeshStandardMaterial({ map: g0.map, roughness: .9 });
    if (pl === '3') M.ground = new THREE.MeshStandardMaterial({ map: g0.map, normalMap: g0.normalMap, roughness: .9 });
    if (pl === '4') M.ground = new THREE.MeshStandardMaterial({ map: g0.map, roughnessMap: g0.roughnessMap, roughness: 1 }); }
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), M.ground); gnd.rotation.x = -Math.PI / 2; gnd.receiveShadow = true;
  { const uv = gnd.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 520 / 3.2, uv.getY(i) * 520 / 3.2) } scene.add(gnd);
  // Asphaltstraße quer
  const road = new THREE.Mesh(new THREE.PlaneGeometry(520, 9), M.asphalt); road.rotation.x = -Math.PI / 2; road.position.set(0, .012, 13); road.receiveShadow = true; { const uv = road.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 520 / 3.2, uv.getY(i) * 9 / 3.2) } scene.add(road);
  // Markierungen
  const paint = (w, d, x, z, c, ry = 0, y = .02) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: c, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, transparent: true, opacity: .82 })); m.rotation.x = -Math.PI / 2; m.rotation.z = ry; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m) };
  for (let i = -26; i < 26; i++) paint(2.2, .16, i * 3.4 + 1.2, 13, 0xe9e6d6);
  paint(520, .2, 0, 8.7, 0xd8c34a); paint(520, .2, 0, 17.3, 0xd8c34a);
  paint(.22, 30, -12, -12, 0xe0dcc8); paint(.22, 30, 12, -12, 0xe0dcc8);
  // Risse / Ölflecken
  { const R = rng(31); for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(.5 + R() * 1.6, 20), new THREE.MeshStandardMaterial({ color: 0x0d0d0d, roughness: .25, metalness: 0, transparent: true, opacity: .45, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.rotation.x = -Math.PI / 2; m.position.set((R() - .5) * 46, .018, -10 + R() * 50); m.scale.set(1, .6 + R() * .8, 1); m.rotation.z = R() * 6; scene.add(m) } }

  // ---------- Halle (Norden) ----------
  const hall = new THREE.Group();
  hall.add(boxT(74, 15, 22, M.wall, 3.2, 0, 7.5, -37)); // Korpus
  hall.add(boxT(74.4, 1.5, 22.4, M.wallDark, 3, 0, .75, -37)); // Sockel
  hall.add(boxT(75, .8, 23, M.steel, 3, 0, 15.2, -37)); // Dachkante
  for (const x of [-22, 0, 22]) { // Tore
    const dr = boxT(8.2, 6.6, .3, M.door, 3.2, x, 3.3, -25.85); hall.add(dr);
    hall.add(boxT(9, .5, .5, M.steel, 1, x, 6.8, -25.8)); hall.add(boxT(.5, 6.8, .5, M.steel, 1, x - 4.35, 3.4, -25.8)); hall.add(boxT(.5, 6.8, .5, M.steel, 1, x + 4.35, 3.4, -25.8));
    hall.add(boxT(.3, 6.3, .15, M.black, 1, x, 3.3, -25.68));
  }
  { const g = new THREE.Mesh(new THREE.PlaneGeometry(70, 1.8), M.glass); g.position.set(0, 11.5, -25.88); hall.add(g); for (let i = -17; i <= 17; i++) hall.add(boxT(.14, 1.9, .2, M.steel, 1, i * 2 + 1, 11.5, -25.85, false)) }
  // Strahlenschilder und Hinweistafeln
  const sign = (tx, w, h, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tx, roughness: .55, metalness: .2 })); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; m.castShadow = true; scene.add(m); return m };
  const tf = trefoilCanvas(512, 'STRAHLUNG');
  sign(tf, 4.4, 4.4, -11, 9, -25.7); sign(tf, 2.4, 2.4, 11, 7.8, -25.7); sign(tf, 3, 3, 32, 6.5, -25.7);
  // Rohre, Laufsteg, Treppe
  for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, 70, 14), M.steel); p.rotation.z = Math.PI / 2; p.position.set(0, 8.3 + i * .62, -25.5); p.castShadow = true; hall.add(p) }
  for (let i = -6; i <= 6; i++) hall.add(boxT(.35, 5, .35, M.steel, 1, i * 5.8, 5.8, -25.5, false));
  { const cat = boxT(34, .18, 2, M.steel, 1.5, 12, 4.8, -24.6); hall.add(cat); for (let i = 0; i <= 17; i++) hall.add(boxT(.08, 1.05, .08, M.yellow, 1, -5 + i * 2, 5.4, -23.7, false)); hall.add(boxT(34, .08, .08, M.yellow, 1, 12, 5.9, -23.7, false)); hall.add(boxT(.2, 4.8, .2, M.steel, 1, -5, 2.4, -24, false), boxT(.2, 4.8, .2, M.steel, 1, 29, 2.4, -24, false)) }
  scene.add(hall);

  // ---------- Container ----------
  const caseGeo = new THREE.BoxGeometry(.32, .32, .32), caseMesh = new THREE.InstancedMesh(caseGeo, M.black, 800); let nc = 0; const mt = new THREE.Matrix4();
  const mats = [M.cBlue, M.cRed, M.cGreen, M.cOrange, M.cGrey, M.cYellow, M.cBlue, M.cRed, M.cGreen];
  const container = (x, y, z, ry, mi, len = 12.2) => {
    const g = new THREE.Group(), m = mats[mi % mats.length];
    const b = boxT(len, 2.6, 2.44, m, 3.2, 0, 1.3, 0); g.add(b);
    // Tür-Stirnseite: Rahmen + Riegelstangen
    for (const s of [-1, 1]) { const dx = s * (len / 2 + .02); if (s === 1) { for (let k = -1; k <= 1; k += 2) g.add(boxT(.05, 2.3, .06, M.steel, 1, dx, 1.3, k * .5, false)); for (let k = 0; k < 4; k++) g.add(boxT(.07, .08, 1.9, M.steel, 1, dx, .35 + k * .65, 0, false)) } }
    for (const sx of [-1, 1]) for (const sy of [0, 2.6]) for (const sz of [-1, 1]) { mt.compose(V3(sx * (len / 2 - .1) + 0, sy + (sy ? -.1 : .1), sz * 1.12), new THREE.Quaternion(), V3(1, 1, 1)); const gm = new THREE.Matrix4().makeRotationY(ry); const T = new THREE.Matrix4().makeTranslation(x, y, z); const wm = T.multiply(gm).multiply(mt); caseMesh.setMatrixAt(nc++, wm) }
    g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); return g;
  };
  W.container = container;
  // Stapel rechts (Osten)
  container(30, 0, -6, Math.PI / 2, 0); container(30, 0, 7, Math.PI / 2, 1); container(30, 0, 20, Math.PI / 2, 2); container(30, 2.6, 0, Math.PI / 2, 3); container(30, 2.6, 14, Math.PI / 2, 4); container(30, 5.2, 7, Math.PI / 2, 5, 12.2); container(30, 0, 33, Math.PI / 2, 4);
  container(36, 0, -4, Math.PI / 2, 4); container(36, 0, 10, Math.PI / 2, 0); container(36, 2.6, 3, Math.PI / 2, 1);
  // Links (Westen), kleiner Block + freistehende
  container(-27, 0, -14, 0, 2); container(-27, 2.6, -14, 0.1, 5); container(-20, 0, -17.5, .05, 0); container(-31, 0, 4, Math.PI / 2, 1); container(-31, 2.6, 4, Math.PI / 2 + .05, 4);
  // Freistehend in der Arena
  container(15.5, 0, -14, -.3, 3, 6.1); container(-14, 0, -11, .45, 0, 6.1); container(22, 0, 26, 1.0, 5, 12.2); container(-10, 0, 33, -.12, 2); container(6, 0, 41, .1, 1);
  caseMesh.count = nc; caseMesh.castShadow = true; scene.add(caseMesh);

  // ---------- Silo ----------
  { const s = new THREE.Group(); s.add(cylT(4.6, 4.6, 20, M.white, 0, 10, 0, 40, 3.2)); const roof = new THREE.Mesh(new THREE.ConeGeometry(4.9, 4.2, 40), M.steel); roof.position.y = 22.1; roof.castShadow = true; s.add(roof);
    for (let i = 0; i < 4; i++) s.add((() => { const r = new THREE.Mesh(new THREE.TorusGeometry(4.62, .09, 8, 48), M.steel); r.rotation.x = Math.PI / 2; r.position.y = 3 + i * 5.2; return r })());
    for (let i = 0; i < 3; i++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(4.64, 4.64, 1.4, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xc23b1a, roughness: .6 })); st.position.y = 6 + i * 5.2; s.add(st) }
    for (let i = 0; i < 22; i++) { s.add(boxT(.6, .05, .05, M.steel, 1, 4.75, 1 + i * .9, 0, false)) } s.add(boxT(.05, 20, .05, M.steel, 1, 4.78, 10, .3, false), boxT(.05, 20, .05, M.steel, 1, 4.78, 10, -.3, false));
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 26, 14), M.steel); pipe.rotation.z = Math.PI / 2; pipe.position.set(-14, 6, 2); s.add(pipe);
    s.position.set(-20, 0, 27); scene.add(s); W.silo = s }

  // ---------- Lager links (Westen) ----------
  { const g = new THREE.Group(); g.add(boxT(30, 9, 16, M.wall, 3.2, -52, 4.5, 6)); const roof = new THREE.Mesh(new THREE.BoxGeometry(31, .5, 17), M.steel); roof.position.set(-52, 9.2, 6); roof.castShadow = true; g.add(roof);
    for (let i = 0; i < 4; i++) g.add(boxT(3, 3.6, .2, M.door, 3, -62 + i * 7, 1.8, -2.1)); scene.add(g) }

  // ---------- Kühlturm, Reaktorkuppel, Schornstein (Ferne) ----------
  const towerPts = []; for (let i = 0; i <= 48; i++) { const t = i / 48, y = t * 125, r = 18 + (1 - t) * 0 + Math.pow(Math.abs(t - .74), 2.0) * 82; towerPts.push(new THREE.Vector2(r + (t > .985 ? 0 : 0), y)) }
  const tw = new THREE.Mesh(new THREE.LatheGeometry(towerPts, 72), M.tower); { const uv = tw.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 18, uv.getY(i) * 6) } tw.position.set(70, 0, 215); tw.castShadow = false; scene.add(tw);
  const tw2 = tw.clone(); tw2.position.set(-60, 0, 250); tw2.scale.set(.85, .85, .85); scene.add(tw2);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(26, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), M.white); dome.position.set(-10, 0, 170); scene.add(dome);
  const dome2 = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 40, 40), M.white); dome2.position.set(-10, 20, 170); scene.add(dome2); dome.position.y = 40;
  const chim = new THREE.Mesh(new THREE.CylinderGeometry(3, 4.2, 110, 20), M.wall); chim.position.set(-95, 55, 150); scene.add(chim); for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.15, 3.2, 20), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xd9d9d9 : 0xc82a1c, roughness: .8 })); r.position.set(-95, 98 - i * 7, 150); scene.add(r) }
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(18 + (i % 3) * 8, 10 + (i * 7) % 14, 16 + (i % 4) * 5), i % 2 ? M.wall : M.white); b.position.set(-130 + i * 34, b.geometry.parameters.height / 2, 120 + (i * 29) % 40); scene.add(b) }
  // Dampf aus den Türmen
  const st = steamTex(); const steam = []; const R5 = rng(5);
  for (let k = 0; k < 2; k++) for (let i = 0; i < 46; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, color: 0xf4f6f8, transparent: true, depthWrite: false, opacity: .4, fog: true })); sp.userData = { k, ph: i / 46, r: R5(), a: R5() * 6.28 }; scene.add(sp); steam.push(sp) }
  W.clock.push(t => { for (const sp of steam) { const d = sp.userData, tower = d.k ? tw2 : tw, sc = d.k ? .85 : 1; const u = (d.ph + t * .02) % 1; const top = V3(tower.position.x + Math.sin(d.a) * 14 * sc * (.4 + u), 125 * sc + u * 160 + 4, tower.position.z + Math.cos(d.a) * 14 * sc * (.4 + u) + u * 40); sp.position.copy(top); sp.scale.setScalar((55 + u * 150) * sc * (.7 + d.r * .6)); sp.material.opacity = .5 * Math.sin(Math.min(1, u * 1.2) * Math.PI) * (1 - u * .35); sp.material.rotation = d.a + t * .02 } });

  // ---------- Zaun, Betonsperren, Fässer, Paletten ----------
  const jersey = (x, z, ry) => { const g = new THREE.Group(); const prof = [[-.4, 0], [.4, 0], [.3, .35], [.16, 1.0], [-.16, 1.0], [-.3, .35]]; const sh = new THREE.Shape(prof.map(p => new THREE.Vector2(p[0], p[1]))); const geo = new THREE.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: false }); geo.translate(0, 0, -1.5); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .8, uv.getY(i) * .8); const m = new THREE.Mesh(geo, M.concrete); m.castShadow = m.receiveShadow = true; g.add(m); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g) };
  jersey(-9, -6, .12); jersey(-6.2, -6.3, .05); jersey(9, -7, -.15); jersey(12, -6.4, -.3); jersey(-17, 10, 1.2); jersey(18, 9, .4); jersey(2, 24, .02); jersey(5, 24.2, -.04); jersey(-4, 28, .1);
  const barrel = (x, z, m = M.barrelB, tilt = 0) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.29, .29, .88, 20), m); b.position.set(x, .44, z); if (tilt) { b.rotation.z = tilt; b.position.y = .3; b.position.x += .3 } b.castShadow = b.receiveShadow = true; scene.add(b); for (const y of [.12, .44, .76]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.295, .012, 6, 24), M.black); r.rotation.x = Math.PI / 2; r.position.set(x, y, z); if (!tilt) scene.add(r) } };
  barrel(-12, -4, M.barrelB); barrel(-11.3, -3.5, M.barrelR); barrel(-12.4, -3.2, M.barrelB); barrel(14.5, -3, M.barrelR); barrel(15.3, -3.4, M.barrelB); barrel(15, -2.4, M.barrelR); barrel(-3, 21, M.barrelB); barrel(-2.3, 21.2, M.barrelB); barrel(4.5, 31, M.barrelR);
  const pallet = (x, z, ry, n = 1) => { for (let k = 0; k < n; k++) { const g = new THREE.Group(); for (let i = 0; i < 3; i++) g.add(boxT(1.2, .12, .14, M.wood, 1, 0, .06, -.4 + i * .4)); for (let i = 0; i < 5; i++) g.add(boxT(.1, .02, 1.0, M.wood, 1, -.55 + i * .275, .14, 0)); g.position.set(x, k * .16, z); g.rotation.y = ry + k * .1; scene.add(g) } };
  pallet(8.5, 16, -.2, 4); pallet(-16, 14, 1.4, 2); const crate = (x, z, s, ry) => { const c = boxT(s, s, s, M.wood, 1.2, x, s / 2, z); c.rotation.y = ry; scene.add(c) }; crate(9, 15.4, 1.1, .3);
  // Zaun (Maschendraht) – feine Linien
  { const fm = new THREE.MeshStandardMaterial({ color: 0x555a5e, roughness: .5, metalness: .8 }); const fence = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 3); for (let i = 0; i <= n; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.6, 6), fm); p.position.set(lerp(x0, x1, i / n), 1.3, lerp(z0, z1, i / n)); p.castShadow = true; scene.add(p) } const top = new THREE.Mesh(new THREE.BoxGeometry(L, .04, .04), fm); top.position.set((x0 + x1) / 2, 2.55, (z0 + z1) / 2); top.rotation.y = -Math.atan2(z1 - z0, x1 - x0); scene.add(top); const net = new THREE.Mesh(new THREE.PlaneGeometry(L, 2.4), new THREE.MeshStandardMaterial({ color: 0x777c80, roughness: .6, metalness: .6, transparent: true, opacity: .22, side: THREE.DoubleSide })); net.position.set((x0 + x1) / 2, 1.3, (z0 + z1) / 2); net.rotation.y = -Math.atan2(z1 - z0, x1 - x0); scene.add(net) }; fence(-24, 36, 24, 36); fence(-24, 36, -24, 24) }
  // Lampen, Masten
  const lamp = (x, z) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(.1, .16, 11, 10), M.steel); p.position.set(x, 5.5, z); p.castShadow = true; scene.add(p); const a = boxT(2.2, .12, .12, M.steel, 1, x + 1, 11, z); scene.add(a); const l = boxT(.9, .15, .45, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0d0, emissiveIntensity: 1 }), 1, x + 2, 10.9, z, false); scene.add(l) };
  lamp(-17, -3); lamp(19, 1); lamp(-14, 21); lamp(24, 21);
  // Pylonen
  for (let i = 0; i < 3; i++) { const g = new THREE.Group(); const mm = M.steel; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.18, .35, 38, 6), mm); l.position.set(sx * 3.2, 19, sz * 3.2); l.rotation.set(sz * .045, 0, -sx * .045); g.add(l) } for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(7.2 - k * .8, .25, .25), mm); b.position.y = 6 + k * 7; g.add(b) } const arm = new THREE.Mesh(new THREE.BoxGeometry(24, .5, .5), mm); arm.position.y = 36; g.add(arm); g.position.set(-70 + i * 80, 0, 90 - i * 16); scene.add(g) }
  // Zeitabhängige Updates
  W.update = t => W.clock.forEach(f => f(t));
  return W;
}

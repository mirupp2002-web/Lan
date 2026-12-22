// LAN-Halle: dunkle Lagerhalle mit Tischreihen, die sich zur Disco verwandelt
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { V3, cl, lerp, sm, rng } from './util.js';
import { pbr, mkMat } from './tex.js';
import { smokeTex } from './fx.js';

export const HALL = { x: 15, z0: -13, z1: 15, h: 8.2 };
export const BALL = V3(0, 6.35, 0), TRUSS_Y = 6.9, STAGE_R = 1.35, STAGE_H = .14;
// Gemeinsame Uniforms: Disco-Punkte, Beat, Tanzboden
export const U = { uDots: { value: 0 }, uDotRot: { value: 0 }, uBeat: { value: 0 }, uFloor: { value: 0 }, uScreen: { value: 0 }, uScreenOn: { value: 1 }, uPop: { value: 0 } };
const DOTS = `
uniform float uDots, uDotRot; varying vec3 vWP;
vec3 discoDots(vec3 wp, vec3 n){ if (uDots < .003) return vec3(0.); vec3 d = wp - vec3(0., ${BALL.y.toFixed(2)}, 0.); float L = length(d); d /= L;
  float rows = 41., el = asin(clamp(d.y, -1., 1.)) / 3.14159 + .5, row = floor(el * rows), cn = max(3., floor(74. * cos((row + .5) / rows * 3.14159 - 1.5708)));
  float az = fract(atan(d.z, d.x) / 6.28318 + uDotRot + row * .137) * cn; vec2 c = vec2(fract(az) - .5, fract(el * rows) - .5); float id = floor(az) + row * 37.;
  float h = fract(sin(id * 12.9898) * 43758.5453); float m = 1. - smoothstep(.16, .22, length(c + (h - .5) * .25)); m *= step(.35, h);
  vec3 hue = .55 + .45 * cos(6.28318 * (h * 3. + vec3(0., .33, .67))); float nd = clamp(dot(n, -d) * 1.2 + .15, 0., 1.);
  return mix(vec3(1.), hue, .55) * m * nd * uDots * 60. / (6. + L * L * .12); }`;
// Hängt die Discokugel-Punkte an ein beliebiges Standardmaterial (Umgebung und Figuren)
export function discoPatch(m, extra) {
  const prev = m.onBeforeCompile, pk = m.customProgramCacheKey ? m.customProgramCacheKey.call(m) : '';
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r); Object.assign(sh.uniforms, { uDots: U.uDots, uDotRot: U.uDotRot, uBeat: U.uBeat, uFloor: U.uFloor });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wq = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq;
      #endif
      vWP = (modelMatrix * wq).xyz; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + DOTS + (extra ? extra.head : '')).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 wn = inverseTransformDirection(normal, viewMatrix); totalEmissiveRadiance += diffuseColor.rgb * discoDots(vWP, wn); ${extra ? extra.main : ''} }`);
  };
  m.customProgramCacheKey = () => pk + '|disco' + (extra ? extra.key : ''); return m;
}
const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t };

// Bildschirm-Atlas 4x2: Spielszenen, Scoreboard, GG, Desktop ...
function screenAtlas() {
  return cv(2048, 576, (x, W, H) => {
    const R = rng(21), w = W / 4, h = H / 2;
    for (let i = 0; i < 8; i++) {
      x.save(); x.translate((i % 4) * w, Math.floor(i / 4) * h); x.beginPath(); x.rect(0, 0, w, h); x.clip();
      if (i < 5) {
        const sky = [['#6fa7d8', '#d9e7ef', '#b48a55'], ['#e5a15a', '#f6d9a6', '#7b5b3a'], ['#27406b', '#5b7fb5', '#33402e'], ['#7fb8c9', '#eaf2e4', '#7c8a4a'], ['#5a3f7d', '#e07f6b', '#3b2f3f']][i];
        const g = x.createLinearGradient(0, 0, 0, h * .55); g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = sky[2]; x.fillRect(0, h * .55, w, h);
        for (let k = 0; k < 9; k++) { const bw = 30 + R() * 90, bh = 30 + R() * 100, bx = R() * w; x.fillStyle = `rgba(${40 + R() * 120},${40 + R() * 90},${30 + R() * 70},1)`; x.fillRect(bx, h * .6 - bh, bw, bh + R() * 40) }
        x.fillStyle = '#15171b'; x.beginPath(); x.moveTo(w * .62, h); x.lineTo(w * .66, h * .74); x.lineTo(w * .72, h * .7); x.lineTo(w * .86, h); x.fill();
        x.strokeStyle = '#4dff6a'; x.lineWidth = 3; x.beginPath(); x.moveTo(w / 2 - 14, h / 2); x.lineTo(w / 2 + 14, h / 2); x.moveTo(w / 2, h / 2 - 14); x.lineTo(w / 2, h / 2 + 14); x.stroke();
        x.fillStyle = '#fff'; x.font = 'bold 26px Arial'; x.fillText('100', 18, h - 16); x.fillText('30/90', w - 90, h - 16);
      } else if (i === 5) { x.fillStyle = '#10141c'; x.fillRect(0, 0, w, h); ['MICHI', 'LOISES', 'XARI', 'LUGGA', 'RUPP', 'THORSTEN'].forEach((n, k) => { x.fillStyle = k % 2 ? '#1b2230' : '#232c3d'; x.fillRect(30, 50 + k * 36, w - 60, 32); x.fillStyle = k < 3 ? '#e9b13a' : '#5f9cf2'; x.font = 'bold 22px Arial'; x.fillText(n, 44, 74 + k * 36); x.fillStyle = '#fff'; x.fillText(String([24, 21, 19, 17, 12, 0][k]), w - 90, 74 + k * 36) }) }
      else if (i === 6) { x.fillStyle = '#7a1014'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '900 130px Arial'; x.textAlign = 'center'; x.fillText('GG', w / 2, h * .62) }
      else { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#0c3b8a'); g.addColorStop(1, '#19b3c9'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '900 70px Arial'; x.textAlign = 'center'; x.fillText('LAN 2027', w / 2, h * .55) }
      x.restore();
    }
  });
}
function screenMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: screenAtlas() }, uScreen: U.uScreen, uScreenOn: U.uScreenOn, uBeat: U.uBeat },
    vertexShader: 'attribute float aId; varying vec2 vUv; varying float vId; void main(){ vUv = uv; vId = aId; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D map; uniform float uScreen, uScreenOn, uBeat; varying vec2 vUv; varying float vId;
      float h(float n){ return fract(sin(n * 78.233) * 43758.5453); }
      void main(){ float k = floor(vId * 8.); vec2 uv = (vUv + vec2(mod(k, 4.), 1. - floor(k / 4.))) / vec2(4., 2.); vec3 g = texture2D(map, uv).rgb * 1.25;
        float b = floor(uBeat), f = fract(uBeat), col = floor(vUv.x * 10.); float amp = (.25 + .75 * h(col + b * 7. + vId * 31.)) * (1. - f * .55); float bar = step(vUv.y, amp) * step(.12, fract(vUv.x * 10.)) * step(.15, fract(vUv.y * 12.));
        vec3 hue = .5 + .5 * cos(6.28318 * (vId + b * .17 + vUv.y * .35 + vec3(0., .33, .67))); vec3 p = hue * (bar * 2.6 + .10 + .35 * (1. - f) * step(.5, h(vId * 9. + b)));
        gl_FragColor = vec4(mix(g, p, uScreen) * uScreenOn, 1.); }`,
  });
}

export function buildWorld(scene) {
  const W = { lights: {} }, X = HALL.x, Z0 = HALL.z0, Z1 = HALL.z1, HH = HALL.h, R = rng(5);
  scene.background = new THREE.Color(0x020308); scene.fog = new THREE.FogExp2(0x05070f, .022);
  // ---- Boden: polierter Beton, wird zum leuchtenden Tanzboden ----
  const fp = pbr({ W: 1024, seed: 12, base: [.12, .125, .14], mottle: .3, grain: .06, stain: .5, rough: [.35, .6], bump: .7, scratches: 200 });
  const fm = discoPatch(mkMat(fp, { rep: [7, 7], normalScale: .35 }), {
    key: 'floor', head: 'uniform float uBeat, uFloor; float fh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }', main: `
      vec2 g = vWP.xz / 1.1 + .5, c = floor(g), f = abs(fract(g) - .5); float rr = length(c * 1.1); float inn = step(rr, 5.6) ; float on = smoothstep(rr - .3, rr + .3, uFloor * 6.4);
      float b = floor(uBeat), fr = fract(uBeat); float tile = (1. - smoothstep(.43, .47, max(f.x, f.y))); float hsh = fh(c + b * 3.7); float lit = step(.42, hsh) * (1. - .55 * fr);
      float ring = step(abs(rr - mod(uBeat, 4.) * 1.7), .8);
      vec3 hue = .5 + .5 * cos(6.28318 * (fh(c * 1.7 + floor(b / 2.)) + vec3(0., .33, .67))); hue = pow(hue, vec3(1.6));
      totalEmissiveRadiance += inn * on * tile * hue * (.10 + .62 * lit + .4 * ring * (1. - fr));
      diffuseColor.rgb *= 1. - .75 * inn * on * tile;` });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * X, Z1 - Z0), fm); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, (Z0 + Z1) / 2); floor.receiveShadow = true; scene.add(floor);
  // Spiegelung (halbe Auflösung, weich, additiv)
  const refl = new Reflector(new THREE.PlaneGeometry(2 * X, Z1 - Z0), { textureWidth: 640, textureHeight: 360, clipBias: .003, multisample: 0, shader: {
    name: 'SoftFloor', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uK: { value: .5 } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vU; varying vec3 vW; void main(){ vU = textureMatrix * vec4(position, 1.); vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uK; varying vec4 vU; varying vec3 vW; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 uv = vU.xy / vU.w; vec3 c = vec3(0.); float j = .5; for (int i = -2; i <= 2; i++) for (int k = -3; k <= 3; k++) c += min(texture2D(tDiffuse, uv + vec2(float(i) * .0022, float(k) * .0048)).rgb, vec3(4.)); c /= 35.;
        vec3 v = normalize(cameraPosition - vW); float fr = .10 + .75 * pow(1. - clamp(v.y, 0., 1.), 4.); gl_FragColor = vec4(c * fr * uK, 1.); }` } });
  refl.material.transparent = true; refl.material.blending = THREE.AdditiveBlending; refl.material.depthWrite = false; refl.rotation.x = -Math.PI / 2; refl.position.set(0, .004, (Z0 + Z1) / 2); scene.add(refl); W.refl = refl;
  // ---- Wände, Decke, Träger ----
  const wp = pbr({ W: 1024, seed: 33, base: [.13, .145, .18], mottle: .2, grain: .06, streak: 60, rough: [.6, .85], bump: 1.4, ribs: 1, ribW: 64 });
  const wm = (rx, ry) => discoPatch(mkMat(wp, { rep: [rx, ry], normalScale: .8 }));
  const wall = (w, h, x, y, z, ry, m) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.y = ry; o.receiveShadow = true; scene.add(o); return o };
  wall(2 * X, HH, 0, HH / 2, Z0, 0, wm(7, 2)); wall(2 * X, HH, 0, HH / 2, Z1, Math.PI, wm(7, 2)); wall(Z1 - Z0, HH, -X, HH / 2, (Z0 + Z1) / 2, Math.PI / 2, wm(6, 2)); wall(Z1 - Z0, HH, X, HH / 2, (Z0 + Z1) / 2, -Math.PI / 2, wm(6, 2));
  const dark = discoPatch(new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: .8, metalness: .2 })), steel = discoPatch(new THREE.MeshStandardMaterial({ color: 0x8b9099, roughness: .35, metalness: .85 }));
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(2 * X, Z1 - Z0), dark); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, HH, (Z0 + Z1) / 2); scene.add(ceil);
  const bx = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.applyMatrix4(new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(1, 1, 1))); return g };
  const add = (gs, m, sh = true) => { const o = new THREE.Mesh(mergeGeometries(gs), m); o.castShadow = sh; o.receiveShadow = true; scene.add(o); return o };
  // Traversen (Fachwerk) rechteckig über der Tanzfläche
  { const gs = [], cy = (a, b, r) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 6); g.applyMatrix4(new THREE.Matrix4().compose(a.clone().lerp(b, .5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()), V3(1, 1, 1))); gs.push(g) };
    const truss = (a, b) => { const d = b.clone().sub(a), n = Math.round(d.length() / .5), sd = V3(d.z, 0, d.x).normalize().multiplyScalar(.14); const o = [V3(0, .14, 0).add(sd), V3(0, .14, 0).sub(sd), V3(0, -.14, 0).add(sd), V3(0, -.14, 0).sub(sd)]; o.forEach(q => cy(a.clone().add(q), b.clone().add(q), .025)); for (let i = 0; i < n; i++) { const p = a.clone().lerp(b, i / n), q = a.clone().lerp(b, (i + 1) / n); cy(p.clone().add(o[0]), q.clone().add(o[2]), .012); cy(p.clone().add(o[1]), q.clone().add(o[3]), .012); cy(p.clone().add(o[0]), q.clone().add(o[1]), .012) } };
    const t = TRUSS_Y; truss(V3(-6, t, -5), V3(6, t, -5)); truss(V3(-6, t, 5), V3(6, t, 5)); truss(V3(-6, t, -5), V3(-6, t, 5)); truss(V3(6, t, -5), V3(6, t, 5)); truss(V3(-6, t, 0), V3(6, t, 0)); for (const [x, z] of [[-6, -5], [6, -5], [-6, 5], [6, 5]]) cy(V3(x, t, z), V3(x, HH, z), .02); add(gs, steel, false) }
  // ---- LAN-Tische ----
  const top = [], leg = [], blk = [], scr = [], chairs = [], cans = [], rgb = [], pads = [];
  const M4 = new THREE.Matrix4(), addAt = (arr, g, m) => { const c = g.clone(); c.applyMatrix4(m); arr.push(c) };
  W.tables = [];
  const table = (x, z, ry, n = 2, o = {}) => {
    const m = new THREE.Matrix4().makeRotationY(ry); m.setPosition(x, 0, z); const L = n * .95; W.tables.push({ x, z, ry, L });
    addAt(top, bx(L, .04, .82, 0, .74, 0), m); for (const sx of [-1, 1]) for (const sz of [-1, 1]) addAt(leg, bx(.045, .72, .045, sx * (L / 2 - .06), .36, sz * .34), m);
    if (o.bare) return;
    for (let i = 0; i < n; i++) {
      const lx = (i - (n - 1) / 2) * .95; addAt(blk, bx(.6, .355, .03, lx, 1.09, -.2), m); addAt(blk, bx(.05, .2, .04, lx, .85, -.23), m); addAt(blk, bx(.24, .015, .18, lx, .767, -.2), m);
      const sm_ = m.clone().multiply(new THREE.Matrix4().makeTranslation(lx, 1.09, -.183)); scr.push({ m: sm_, id: R() });
      addAt(blk, bx(.42, .022, .14, lx - .04, .772, .13), m); addAt(blk, bx(.06, .025, .1, lx + .28, .772, .14), m); addAt(pads, bx(.38, .004, .14, lx - .04, .7855, .13), m);
      if (R() < .8) { addAt(blk, bx(.2, .42, .42, lx + .4, .22, -.12), m); rgb.push({ m: m.clone().multiply(new THREE.Matrix4().makeTranslation(lx + .4, .24, .095)), id: R() }) }
      const nc = Math.floor(R() * 3); for (let k = 0; k < nc; k++) cans.push({ m: m.clone().multiply(new THREE.Matrix4().makeTranslation(lx + (R() - .5) * .7, .82, -.02 + R() * .3)), id: R() });
      if (!o.nochair) chairs.push({ x, z, ry, lx: lx + (R() - .5) * .1, d: .75 + R() * .25, a: (R() - .5) * .9 });
    }
  };
  for (const z of [-7.4, -10.2]) for (let i = -2; i <= 2; i++) table(i * 2.75, z, 0, 2, { nochair: z > -8 && Math.abs(i) < 2 });
  for (let i = 0; i < 4; i++) { table(-8.6, -3.6 + i * 2.6, Math.PI / 2, 2); table(8.6, -3.6 + i * 2.6, -Math.PI / 2, 2); }
  for (let i = -2; i <= 2; i++) table(i * 2.75, 11.2, Math.PI, 2);
  const wood = discoPatch(new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: .55 })), black = discoPatch(new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: .5, metalness: .1 }));
  add(top, wood); add(leg, steel); add(blk, black);
  add(pads, new THREE.MeshBasicMaterial({ color: new THREE.Color(.25, .5, 1.1) }), false).castShadow = false;
  { const g = new THREE.PlaneGeometry(.565, .32), im = new THREE.InstancedMesh(g, screenMaterial(), scr.length); const a = new Float32Array(scr.length); scr.forEach((q, i) => { im.setMatrixAt(i, q.m); a[i] = q.id }); g.setAttribute('aId', new THREE.InstancedBufferAttribute(a, 1)); im.frustumCulled = false; scene.add(im) }
  { const g = new THREE.TorusGeometry(.062, .011, 8, 24), mt = new THREE.MeshBasicMaterial(), im = new THREE.InstancedMesh(g, mt, rgb.length * 2), c = new THREE.Color(); rgb.forEach((q, i) => { for (const k of [0, 1]) { im.setMatrixAt(i * 2 + k, q.m.clone().multiply(M4.makeTranslation(0, k * .17 - .09, 0))); c.setHSL(q.id, 1, .5); c.multiplyScalar(2); im.setColorAt(i * 2 + k, c) } }); im.frustumCulled = false; scene.add(im) }
  { const g = new THREE.CylinderGeometry(.032, .032, .125, 14), mt = discoPatch(new THREE.MeshStandardMaterial({ roughness: .3, metalness: .6 })), im = new THREE.InstancedMesh(g, mt, cans.length), c = new THREE.Color(); cans.forEach((q, i) => { im.setMatrixAt(i, q.m); c.set([0x2b8a3e, 0xd03030, 0x2b5fd0, 0xe0e0e0][Math.floor(q.id * 4)]); im.setColorAt(i, c) }); im.frustumCulled = false; scene.add(im) }
  // Bürostühle
  const chairG = () => mergeGeometries([bx(.5, .08, .48, 0, .47, 0), bx(.48, .66, .07, 0, .87, -.25, -.12), bx(.06, .3, .06, 0, .28, 0), bx(.6, .035, .05, 0, .09, 0), bx(.05, .035, .6, 0, .09, 0), bx(.05, .05, .3, .28, .66, .02), bx(.05, .05, .3, -.28, .66, .02), bx(.04, .2, .04, .28, .56, 0), bx(.04, .2, .04, -.28, .56, 0), ...[[.28, 0], [-.28, 0], [0, .28], [0, -.28]].map(([a, b]) => bx(.05, .07, .05, a, .04, b))]);
  const cg = chairG(), chm = discoPatch(new THREE.MeshStandardMaterial({ color: 0x3a1216, roughness: .65 }));
  { const im = new THREE.InstancedMesh(cg, chm, chairs.length); chairs.forEach((c, i) => { const m = new THREE.Matrix4().makeRotationY(c.ry); m.setPosition(c.x, 0, c.z); m.multiply(new THREE.Matrix4().makeTranslation(c.lx, 0, c.d)).multiply(new THREE.Matrix4().makeRotationY(Math.PI + c.a)); im.setMatrixAt(i, m) }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im) }
  W.chair = new THREE.Mesh(cg, discoPatch(new THREE.MeshStandardMaterial({ color: 0xb01c28, roughness: .55 }))); W.chair.castShadow = true; W.chair.visible = false; scene.add(W.chair);
  // Tisch, über den gesprungen / auf dem getanzt wird
  table(-4.6, -3.4, .5, 2, { bare: true }); { const t = W.tables.pop(); const m = new THREE.Matrix4().makeRotationY(t.ry); m.setPosition(t.x, 0, t.z); const gs = [bx(1.9, .04, .82, 0, .74, 0)]; for (const sx of [-1, 1]) for (const sz of [-1, 1]) gs.push(bx(.045, .72, .045, sx * .89, .36, sz * .34)); top.length = 0; const o = add(gs.map(g => { g.applyMatrix4(m); return g }), wood); W.danceTable = V3(t.x, .76, t.z) }
  // Lautsprechertürme + Banner
  { const gs = [], cone = [], lw = []; for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { gs.push(bx(1.05, .95, .8, sx * 5.9, .48 + k * .97, -5.7, 0, -sx * .35)); const m = new THREE.Matrix4().makeRotationY(-sx * .35); m.setPosition(sx * 5.9, .48 + k * .97, -5.7); const c = new THREE.CylinderGeometry(.36, .2, .1, 28, 1, true); c.rotateX(Math.PI / 2); c.translate(0, 0, .4); c.applyMatrix4(m); cone.push(c); const t = new THREE.TorusGeometry(.37, .022, 8, 36); t.translate(0, 0, .42); t.applyMatrix4(m); lw.push(t) }
    add(gs, black); add(cone, discoPatch(new THREE.MeshStandardMaterial({ color: 0x2c2f36, roughness: .4, metalness: .4, side: THREE.DoubleSide }))); W.spkRing = add(lw, new THREE.MeshBasicMaterial({ color: 0x000000 }), false) }
  const ban = cv(1536, 256, (x, w, h) => { x.fillStyle = '#0a0d16'; x.fillRect(0, 0, w, h); x.strokeStyle = '#ff3da8'; x.lineWidth = 8; x.strokeRect(14, 14, w - 28, h - 28); x.font = '900 150px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.shadowColor = '#27c8ff'; x.shadowBlur = 40; x.fillText('LAN-PARTY 2027', w / 2, h / 2 + 8) });
  W.banner = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.2), new THREE.MeshBasicMaterial({ map: ban, color: 0x999999 })); W.banner.position.set(0, 5.1, Z0 + .06); scene.add(W.banner);
  // Neonröhren an der Decke (Kampflicht)
  { const gs = []; for (const x of [-9, -3, 3, 9]) for (const z of [-8, 0, 8]) gs.push(bx(.1, .06, 2.4, x, HH - .5, z)); W.tubes = add(gs, new THREE.MeshBasicMaterial({ color: 0xffffff }), false) }
  // ---- Bühne: Luke, Podest, Stange ----
  W.stage = new THREE.Group(); scene.add(W.stage);
  const pod = new THREE.Mesh(new THREE.CylinderGeometry(STAGE_R, STAGE_R + .06, STAGE_H, 64), discoPatch(new THREE.MeshStandardMaterial({ color: 0x1b1d24, roughness: .25, metalness: .6 }))); pod.position.y = STAGE_H / 2; pod.castShadow = pod.receiveShadow = true; W.stage.add(pod);
  W.ring = new THREE.Mesh(new THREE.TorusGeometry(STAGE_R + .03, .025, 8, 96), new THREE.MeshBasicMaterial({ color: 0xffffff })); W.ring.rotation.x = Math.PI / 2; W.ring.position.y = STAGE_H; W.stage.add(W.ring);
  W.pole = new THREE.Mesh(new THREE.CylinderGeometry(.024, .024, BALL.y + .4, 24), new THREE.MeshStandardMaterial({ color: 0xb4b9c4, roughness: .28, metalness: 1, envMapIntensity: 3 })); W.pole.castShadow = true; scene.add(W.pole);
  W.poleTip = new THREE.Mesh(new THREE.SphereGeometry(.045, 20, 14), W.pole.material); scene.add(W.poleTip);
  W.poleGlow = new THREE.Mesh(new THREE.TorusGeometry(.12, .02, 8, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.2, .4) })); W.poleGlow.rotation.x = Math.PI / 2; scene.add(W.poleGlow);
  // Discokugel
  const bg = new THREE.IcosahedronGeometry(.42, 1); W.ball = new THREE.Group(); W.ball.add(new THREE.Mesh(new THREE.SphereGeometry(.405, 32, 20), new THREE.MeshStandardMaterial({ color: 0x3a3d44, metalness: 1, roughness: .4 })));
  { const rows = 20, l = []; for (let j = 0; j < rows; j++) { const a = (j + .5) / rows * Math.PI, n = Math.max(3, Math.round(40 * Math.sin(a))); for (let i = 0; i < n; i++) l.push([a, i / n * Math.PI * 2]) } const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.058, .058, .012), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .08, envMapIntensity: 3 }), l.length), c = new THREE.Color(); l.forEach(([a, b], i) => { const n = V3(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)); const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(n, V3(), V3(0, 1, 0))); M4.compose(n.clone().multiplyScalar(.415), q, V3(1, 1, 1)); im.setMatrixAt(i, M4); const v = .5 + R() * 1.6; im.setColorAt(i, c.setRGB(v, v, v)) }); W.ball.add(im) }
  W.ball.position.copy(BALL); scene.add(W.ball); W.ballWire = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 3, 6), steel); scene.add(W.ballWire);

  // ---- Licht ----
  const L = W.lights; L.hemi = new THREE.HemisphereLight(0x8fb0ff, 0x2a2430, .6); scene.add(L.hemi);
  L.main = new THREE.SpotLight(0xdfe9ff, 0, 0, .95, .55, 1.4); L.main.position.set(3.5, 7.9, 5.5); L.main.target.position.set(0, 0, 0); L.main.castShadow = true; L.main.shadow.mapSize.set(2048, 2048); L.main.shadow.camera.near = 1; L.main.shadow.camera.far = 22; L.main.shadow.bias = -.0006; L.main.shadow.normalBias = .02; scene.add(L.main, L.main.target);
  L.spot = new THREE.SpotLight(0xfff1dc, 0, 0, .26, .35, 1.2); L.spot.position.set(1.6, 7.6, 8.5); L.spot.target.position.set(0, 1.6, 0); L.spot.castShadow = true; L.spot.shadow.mapSize.set(2048, 2048); L.spot.shadow.camera.near = 2; L.spot.shadow.camera.far = 22; L.spot.shadow.bias = -.0006; L.spot.shadow.normalBias = .02; scene.add(L.spot, L.spot.target);
  L.mov = [[-6, -5, 0xff2d9a], [6, -5, 0x23b7ff], [-6, 5, 0x8a3dff], [6, 5, 0xff8a1f]].map(([x, z, c], i) => { const l = new THREE.SpotLight(c, 0, 0, .34, .6, 1.1); l.position.set(x, TRUSS_Y - .2, z); scene.add(l, l.target); return l });
  L.front = new THREE.SpotLight(0xffffff, 0, 0, .75, .7, 2); scene.add(L.front, L.front.target);
  L.ring = new THREE.PointLight(0xff7ad0, 0, 7, 1.6); L.ring.position.set(0, .5, 0); scene.add(L.ring);
  // Lichtkegel (additiv, Rauch)
  const coneM = () => new THREE.ShaderMaterial({ uniforms: { col: { value: new THREE.Color() }, k: { value: 0 }, map: { value: smokeTex() }, time: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN, vV; varying float vH; varying vec3 vP; void main(){ vH = position.y; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform vec3 col; uniform float k, time; varying vec3 vN, vV; varying float vH; varying vec3 vP; float n(vec3 p){ return .5 + .5 * sin(p.x * 1.7 + time * .5) * sin(p.y * 2.1 - time * .4) * sin(p.z * 1.9 + time * .3); } void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 1.7); float f = pow(1. - vH, 1.3) * smoothstep(0., .03, vH); gl_FragColor = vec4(col * k * e * f * (.6 + .6 * n(vP)), 1.); }' });
  const coneG = new THREE.CylinderGeometry(.02, 1, 1, 48, 1, true); coneG.translate(0, -.5, 0); coneG.scale(1, -1, 1); // Spitze im Ursprung, y = 0..1
  const mkCone = () => { const m = new THREE.Mesh(coneG, coneM()); m.frustumCulled = false; scene.add(m); return m };
  W.cones = L.mov.map(mkCone); W.spotCone = mkCone();
  // Scheinwerferköpfe
  W.heads = [...L.mov, L.spot].map(() => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(.13, .17, .36, 20), black); b.rotation.x = Math.PI / 2; const l = new THREE.Mesh(new THREE.CircleGeometry(.14, 24), new THREE.MeshBasicMaterial()); l.position.z = .185; g.add(b, l); g.lens = l; scene.add(g); return g });
  // Laser
  const NL = 28; W.laser = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), NL * 2); W.laser.frustumCulled = false; W.laser.count = 0; for (let i = 0; i < NL * 2; i++) W.laser.setColorAt(i, new THREE.Color(0)); scene.add(W.laser);
  // Konfetti
  const NC = 900; W.conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(.05, .028), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .4, metalness: .2, emissive: 0x111111 }), NC); { const c = new THREE.Color(); for (let i = 0; i < NC; i++) W.conf.setColorAt(i, c.setHSL(R(), .95, .6)) } W.conf.frustumCulled = false; W.conf.count = 0; scene.add(W.conf);
  const CP = Array.from({ length: NC }, () => ({ x: (R() - .5) * 13, z: (R() - .5) * 11, y: 7 + R() * 5.5, v: .75 + R() * .7, a: R() * 6.28, w: 2 + R() * 6, ax: V3(R() - .5, R() - .5, R() - .5).normalize(), sw: .2 + R() * .3 }));

  const beamTo = (cone, p, dir, len, rad) => { cone.position.copy(p); cone.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); cone.scale.set(rad, len, rad) };
  const Yp = V3(0, 1, 0), col = new THREE.Color();
  // st: { s (Weltzeit), mb (Musikbeat), fight 0..1, lights 0..1, disco 0..1, wild 0..1, pole 0..1, hatch 0..1, spotK, confS, target:V3 }
  W.update = st => {
    const { s, mb, fight, disco, wild } = st, b = Math.max(0, mb), fr = b - Math.floor(b), puls = Math.pow(1 - fr, 1.8), bar = Math.floor(b / 4);
    U.uDots.value = disco * (.8 + .35 * puls); U.uDotRot.value = s * .035; U.uBeat.value = b; U.uFloor.value = st.floor; U.uScreen.value = disco > .02 ? 1 : 0; U.uScreenOn.value = Math.max(fight, disco * .95);
    const flick = fight * (Math.sin(s * 41) * Math.sin(s * 13.7) > .82 ? .55 : 1);
    W.tubes.material.color.setRGB(1.5 * flick, 1.8 * flick, 2.4 * flick); W.banner.material.color.setScalar(.12 + .5 * fight + disco * (.7 + .5 * puls));
    L.hemi.intensity = .05 + .5 * flick + .13 * disco; L.hemi.color.setHSL(disco > .01 ? .72 + .12 * Math.sin(b * .4) : .61, .55, .72); L.main.intensity = 130 * flick; scene.environmentIntensity = .10 + .12 * fight + .10 * disco;
    // Spot auf Thorsten
    const tg = st.target, sp = st.spotK; L.spot.target.position.copy(tg); L.spot.intensity = 40 * sp; L.spot.castShadow = sp > .01; L.main.castShadow = flick > .01;
    const sd = tg.clone().sub(L.spot.position), sl = sd.length(); sd.normalize(); beamTo(W.spotCone, L.spot.position, sd, sl + 2.5, Math.tan(.22) * (sl + 2.5)); const cu = W.spotCone.material.uniforms; cu.col.value.setRGB(1, .93, .8); cu.k.value = sp * .10; cu.time.value = s;
    // Bewegte Scheinwerfer
    L.mov.forEach((l, i) => {
      const sg = i % 2 ? 1 : -1, a = b * Math.PI / 4 * (wild > .5 ? 1 : .5) + i * 1.57, r = 2.6 + 1.6 * Math.sin(b * .39 + i); l.target.position.set(Math.cos(a * sg) * r, 0, Math.sin(a * sg) * r * .8);
      const k = disco * (.35 + .65 * wild) * (.55 + .45 * puls); col.setHSL((.93 + i * .22 + Math.floor(b / 8) * .13) % 1, 1, .55); l.color.copy(col); l.intensity = 26 * k;
      const d = l.target.position.clone().sub(l.position), len = d.length(); d.normalize(); beamTo(W.cones[i], l.position, d, len, Math.tan(.24) * len); const u = W.cones[i].material.uniforms; u.col.value.copy(col); u.k.value = .42 * k; u.time.value = s;
      const h = W.heads[i]; h.position.copy(l.position); h.quaternion.setFromUnitVectors(V3(0, 0, 1), d); h.lens.material.color.copy(col).multiplyScalar(.1 + 4 * k);
    });
    { const h = W.heads[4]; h.position.copy(L.spot.position); h.quaternion.setFromUnitVectors(V3(0, 0, 1), sd); h.lens.material.color.setRGB(1, .95, .85).multiplyScalar(.1 + 3 * sp) }
    // Laserfächer
    const lz = st.laser; let n = 0; if (lz > .01) for (const sx of [-1, 1]) for (let i = 0; i < 14; i++) {
      if ((i + Math.floor(b * 2)) % 7 === 0) continue; const mode = Math.floor(b / 8) % 2; const p = V3(sx * 6.4, 3.05, -5.6), u = i / 13 - .5; const az = -sx * (.55 + (mode ? u * 1.7 : u * .5)) + .25 * Math.sin(b * .8), el = mode ? .10 + .16 * Math.sin(b * .8 + sx) : u * 1.1 + .22 + .2 * Math.sin(b * .8);
      const d = V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), ln = 24, w = .011; M4.compose(p.clone().addScaledVector(d, ln / 2), new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), d), V3(w, w, ln)); W.laser.setMatrixAt(n, M4); col.setHSL(sx > 0 ? .36 : .9, 1, .5).multiplyScalar(1.5 * lz * (.5 + .5 * puls)); W.laser.setColorAt(n, col); n++ }
    W.laser.count = n; W.laser.instanceMatrix.needsUpdate = true; W.laser.instanceColor.needsUpdate = true;
    // Bühne und Stange
    const pk = st.pole, hk = st.hatch, topY = lerp(-.4, BALL.y + .25, pk); W.stage.position.y = lerp(-STAGE_H - .02, 0, hk); W.stage.visible = hk > .001; W.pole.position.y = topY - (BALL.y + .4) / 2; W.pole.visible = pk > .001; W.poleTip.position.set(0, topY, 0); W.poleTip.visible = pk > .001 && pk < .999; W.poleGlow.visible = pk > .001 && disco < .5; W.poleGlow.position.y = lerp(.01, STAGE_H + .01, hk);
    const rc = col.setHSL((.08 + b * .06) % 1, 1, .55); W.ring.material.color.copy(rc).multiplyScalar(disco > .01 ? 1 + 2.2 * puls : 1.6 * hk); L.ring.color.copy(rc); L.ring.intensity = (disco * (1.2 + 2.6 * puls) + (pk > 0 && disco < .01 ? 10 * hk : 0)); W.spkRing.material.color.copy(rc).multiplyScalar(disco * (.3 + 2.5 * puls));
    // Discokugel fährt herunter
    const by = lerp(HH + .6, BALL.y, st.ball); W.ball.position.y = by; W.ballWire.position.set(0, by + 1.9, 0); W.ball.rotation.y = s * .5; W.ball.visible = st.ball > .001; W.ballWire.visible = W.ball.visible;
    // Konfetti ab Party
    const ct = st.confS; if (ct > 0) { const Q = new THREE.Quaternion(), S1 = V3(1, 1, 1); W.conf.count = NC; for (let i = 0; i < NC; i++) { const c = CP[i]; let y = c.y - c.v * ct; if (y < .012) { if (ct < 9) y = .012; else y = .012 } const rest = y <= .013; const tt = rest ? (c.y - .012) / c.v : ct; Q.setFromAxisAngle(c.ax, c.a + tt * c.w); if (rest) Q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, c.a)); M4.compose(V3(c.x + Math.sin(tt * 1.3 + c.a) * c.sw, y, c.z + Math.cos(tt * 1.1 + c.a) * c.sw), Q, S1); W.conf.setMatrixAt(i, M4) } W.conf.instanceMatrix.needsUpdate = true } else W.conf.count = 0;
  };
  return W;
}

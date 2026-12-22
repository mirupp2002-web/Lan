// Figuren: Ready-Player-Me-Körper (Mixamo-Skelett) + Foto-Gesichter + eigene Kleidung/Haare/Bärte
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { V3, rng, cl, lerp, sstep } from './util.js';
import { pbr, mkMat } from './tex.js';
import { buildBody } from './body.js';

const Q = () => new THREE.Quaternion();
export const FACE_IDS = ['michi', 'loises', 'xari', 'lugga', 'rupp', 'thorsten'];
export let BASE = null;
export const FACES = {};
export const HOOKS = { uT: { value: 0 } }; // Aufrüstung (hd.js) lädt ihre eigenen Gesichter mit

async function imgData(url) {
  const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url });
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height);
}
export async function loadAssets() {
  const g = await new GLTFLoader().loadAsync('/assets/readyplayer.me.glb');
  g.scene.updateMatrixWorld(true);
  const head = g.scene.getObjectByName('Wolf3D_Head'), le = g.scene.getObjectByName('LeftEye'), re = g.scene.getObjectByName('RightEye');
  const a = V3(), b = V3(); le.getWorldPosition(a); re.getWorldPosition(b);
  const ex = (a.x + b.x) / 2, ey = (a.y + b.y) / 2;
  const pos = head.geometry.attributes.position, uv = new Float32Array(pos.count * 2), v = V3();
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(head.matrixWorld); uv[i * 2] = (v.x - ex + .15) / .3; uv[i * 2 + 1] = (.16 - (v.y - ey)) / .36 }
  const rest = {};
  g.scene.traverse(o => { if (o.isBone) { o.updateWorldMatrix(true, false); rest[o.name] = { q: o.quaternion.clone(), p: o.position.clone(), wq: o.getWorldQuaternion(Q()), wp: o.getWorldPosition(V3()) } } });
  BASE = { gltf: g, headUV: uv, eyeMid: V3(ex, ey, a.z), rest };
  const info = await (await fetch('/faces/info.json')).json();
  const tl = new THREE.TextureLoader();
  await Promise.all(FACE_IDS.map(async id => {
    const t = await tl.loadAsync(`/faces/${id}.jpg`); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = await imgData(`/faces/${id}_m.png`);
    const im = t.image, cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0);
    const W_ = im.width, H_ = im.height, d = cx.getImageData(Math.round(W_ * .40), Math.round(H_ * .80), Math.round(W_ * .2), Math.round(H_ * .08)).data; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++ }
    FACES[id] = { tex: t, mask: m, info: info[id], neck: [r / n, g / n, b / n] };
  }));
  if (HOOKS.load) await HOOKS.load();
  return BASE;
}
// Erfundenes, gemaltes Gesicht anmelden: Farben [r, g, b], draw(ctx, W, H) malt die Haut, mask(ctx, W, H) malt Bart (rot) und Haar (blau)
export function addFace(id, o) { const W = 600, H = 720, mk = f => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); f(x, W, H); return c }, c = mk(o.draw), t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; FACES[id] = { tex: t, mask: mk(o.mask).getContext('2d').getImageData(0, 0, W, H), info: { skin: o.skin, hair: o.hair, beard: o.beard || o.hair }, neck: o.skin } }
// Maske an UV abfragen (0..1), Kanäle R=Bart, G=gültig, B=Haar
function maskAt(m, u, v, ch) { const x = Math.min(m.width - 1, Math.max(0, Math.round(u * (m.width - 1)))), y = Math.min(m.height - 1, Math.max(0, Math.round(v * (m.height - 1)))); return m.data[(y * m.width + x) * 4 + ch] / 255 }
const col3 = c => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);

// ---------- Materialien ----------
const cache = {};
const memo = (k, f) => cache[k] || (cache[k] = f());
function strandTex(kind) {
  return memo('strand' + kind, () => {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); const R = rng(kind === 'beard' ? 11 : 7);
    x.clearRect(0, 0, S, S);
    const n = kind === 'beard' ? 9000 : 12000;
    for (let i = 0; i < n; i++) { const px = R() * S, py = R() * S, l = (kind === 'beard' ? 6 : 10) + R() * (kind === 'beard' ? 14 : 26); x.strokeStyle = `rgba(255,255,255,${.35 + R() * .65})`; x.lineWidth = .7 + R() * 1.1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (R() - .5) * 3, py + l); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}
function faceMaterial(id) {
  const F = FACES[id], skin = col3(F.info.skin), hair = col3(F.info.hair);
  const m = new THREE.MeshStandardMaterial({ map: F.tex, roughness: .6, metalness: 0, envMapIntensity: .8 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uSkin = { value: skin }; sh.uniforms.uHair = { value: hair };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNO; varying float vBY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNO = normal; vBY = position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNO; varying float vBY; uniform vec3 uSkin; uniform vec3 uHair;')
      .replace('#include <map_fragment>', `if (vBY < 1.598) discard;
      #include <map_fragment>
      { float sw = smoothstep(.5, .88, abs(vNO.x)); vec3 baseC = mix(uHair, uSkin, smoothstep(.39, .44, vMapUv.y)); diffuseColor.rgb = mix(diffuseColor.rgb, baseC, sw); }`);
  };
  m.customProgramCacheKey = () => 'face';
  return m;
}
const fabricCache = {};
function fabric(color, { rough = .9, seed = 3, rep = 6, pattern = '' } = {}) {
  const key = color + '|' + pattern;
  if (fabricCache[key]) return fabricCache[key];
  const P = memo('fabricP' + seed, () => pbr({ W: 512, seed, base: [.9, .9, .9], mottle: .03, grain: .16, rough: [.85, .95], bump: 2.2 }));
  const m = mkMat(P, { rep: [rep, rep], color, normalScale: .8, extra: { roughness: 1 } });
  m.roughness = 1; fabricCache[key] = m;
  if (pattern) { m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <map_fragment>', '#include <map_fragment>\n' + PATTERNS[pattern]);
  }; m.customProgramCacheKey = () => 'fab' + pattern }
  return m;
}
// Muster in Objektkoordinaten der Bind-Pose (T-Pose, Meter)
const PATTERNS = {
  jersey: `{ vec3 p = vOP; float ax = abs(p.x); vec3 white = vec3(.86,.86,.84), maroon = vec3(.20,.035,.04), black = vec3(.025);
    vec3 c = white;
    float collar = smoothstep(1.455, 1.47, p.y) ;
    float vcol = smoothstep(.0,.012, (1.505 - p.y) - ax*.9 ) ;
    c = mix(c, black, collar);
    float sh = step(.07, ax) * step(ax, .115) * step(1.43, p.y); c = mix(c, maroon, sh*.0);
    float cuff = smoothstep(.235, .245, ax) * step(p.y, 1.55); c = mix(c, maroon, cuff);
    float side = step(.17, ax) * step(ax, .2) * step(p.y, 1.30) * step(1.0, p.y) * .0;
    diffuseColor.rgb = c * (diffuseColor.rgb / .9); }`,
  shorts: `{ vec3 p = vOP; float ax = abs(p.x); vec3 white = vec3(.86,.86,.84), maroon = vec3(.20,.035,.04); vec3 c = white;
    float stripe = smoothstep(.18, .185, ax) * (1. - smoothstep(.215, .22, ax)); c = mix(c, maroon, stripe);
    c = mix(c, maroon, step(p.y, 1.0 - .02) * 0.); diffuseColor.rgb = c * (diffuseColor.rgb / .9); }`,
  socks: `{ vec3 p = vOP; vec3 maroon = vec3(.20,.035,.04), white = vec3(.86,.86,.84); float band = smoothstep(.5, .505, p.y) * (1. - smoothstep(.535, .54, p.y)); vec3 c = mix(maroon, white, band); diffuseColor.rgb = c * (diffuseColor.rgb / .9); }`,
};

// ---------- Körper-Shader: Kleidung nach Bind-Pose-Position ----------
const REGION = hd => `
uniform float uMode;
void region(vec3 p, out int id, out float off){
  float ax = abs(p.x), y = p.y; id = 0; off = 0.;
  if (uMode < .5) {            // Taktik: Langarmshirt + Hose
    if (y > .985) { float rn = length(vec2(p.x, p.z + .02)); if (ax < .438 && (y < 1.582 || (rn > .083 && y < 1.64))) { id = 1; off = .010; } }
    else if (y > .115) { id = 2; off = .013; }
  } else if (uMode > 1.5) {    // Natur (Sonnenuntergang): lockeres T-Shirt, kurze (2) oder lange (3) Hose
    bool arm = ax > .185 + max(0., 1.42 - y) * .4; float sl = dot(vec2(ax - .166, y - 1.503), vec2(.507, -.862));
    if (arm) { if (sl < .186) id = 1; }
    else if (y > .889) { ${hd ? 'if (y < 1.555 - .030 * smoothstep(-.02, .035, p.z)) { id = 1; off = .009 * smoothstep(.99, .895, y); }' : 'if (y < 1.555) id = 1;'} }
    else if (uMode > 2.5) { if (y > .05) { id = 2; off = .004; } }
    else if (y > .579) id = 2;
    else if (y > .05 && y < .50) { id = 3; off = .005; }
  } else {                      // Trikot/Schiri: kurze Ärmel, Shorts, Stutzen
    if (y > .985) { float rn = length(vec2(p.x, p.z + .02)); if (ax < .275 && (y < 1.582 || (rn > .083 && y < 1.64))) { id = 1; off = .007; } }
    else if (y > .66) { id = 2; off = .016 + (.985 - y) * .03; }
    else if (y > .12 && y < .52) { id = 3; off = .006; }
  }
}`;
function bodyMaterial(c, mode) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6, metalness: 0, envMapIntensity: .8, side: c.hd ? THREE.DoubleSide : THREE.FrontSide });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uT: HOOKS.uT, uMode: { value: mode }, uSkin: { value: c.skin }, uTop: { value: c.top }, uPants: { value: c.pants }, uSock: { value: c.sock }, uTrim: { value: c.trim }, uDecal: { value: c.decal || null } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; uniform float uT;' + REGION(c.hd)).replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; { int id; float off; region(position, id, off); transformed += normalize(normal) * off; ' + (c.hd ? 'if (id == 1) { float k = smoothstep(1.25, .90, position.y) + smoothstep(.20, .28, abs(position.x)) * .6; transformed += normalize(normal) * k * .0035 * (sin(uT * 2.6 + position.x * 21. + position.y * 13.) + .5 * sin(uT * 4.3 + position.z * 30. - position.y * 24.)); }' : '') + ' }');
    // Hose unter dem Shirt: nur die Tiefe 7 cm nach hinten, damit sie beim Gehen nie durch den Stoff drückt
    if (c.part === 'koerper') sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ float k = smoothstep(.74, .84, position.y) * (1. - step(.185 + max(0., 1.42 - position.y) * .4, abs(position.x))); vec4 q = projectionMatrix * (mvPosition - vec4(0., 0., .07 * k, 0.)); gl_Position.z = q.z / q.w * gl_Position.w; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; uniform vec3 uSkin, uTop, uPants, uSock, uTrim; uniform sampler2D uDecal;' + REGION(c.hd) + `
      float hsh(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      int rid; float roff; region(vOP, rid, roff); float ax = abs(vOP.x), yy = vOP.y;
      vec3 col = uSkin; float cloth = 0.;
      ${c.hd ? 'if (rid == 0 && yy > 1.50 && ax < .12) discard;' : ''}
      ${c.part ? 'bool ar = ax > .185 + max(0., 1.42 - yy) * .4; float slx = dot(vec2(ax - .166, yy - 1.503), vec2(.507, -.862));' : ''}
      ${c.part === 'koerper' ? 'if (ar) { if (slx < .05) discard; rid = 0; } else if (yy > (vOP.z > -.07 ? .905 : 1.02)) discard; else if (yy > .85) rid = 2;' : ''}
      ${c.part === 'shirt' ? `if (yy < .912 + .004 * sin(vOP.x * 34.) + .003 * sin(vOP.z * 47.) || (slx > .1745 && yy > 1.27 && ax > ${c.gut ? '.248' : '.210'}) || (rid != 1 && yy > 1.5)) discard; rid = 1;` : ''}
      if (rid == 1) { col = uTop; cloth = 1.; } else if (rid == 2) { col = uPants; cloth = 1.; } else if (rid == 3) { col = uSock; cloth = 1.; }
      if (uMode > 1.5) { // Natur: Bündchen und Aufdruck (Vorderseite linke, Rückseite rechte Texturhälfte)
        if (rid == 1) { float rn3 = length(vec2(vOP.x, vOP.z + .03)); float co = ${c.hd ? 'smoothstep(.0225, .0205, 1.555 - .030 * smoothstep(-.02, .035, vOP.z) - yy) * (1. - smoothstep(' + (c.gut ? '.096, .098' : '.076, .078') + ', length(vec2(vOP.x, vOP.z + .024))))' : 'smoothstep(1.528, 1.532, yy) * step(ax, .12)'}; float sl = dot(vec2(ax - .166, yy - 1.503), vec2(.507, -.862)); co = max(co, smoothstep(.160, .164, sl) * step(.19, ax)${c.hd ? ' * step(.185 + max(0., 1.42 - yy) * .4, ax)' : ''}); col = mix(col, uTrim, co);
          vec2 du = vec2((vOP.x * (vOP.z > -.02 ? 1. : -1.) + .16) / .32, (yy - 1.12) / .40); if (abs(du.x - .5) < .5 && abs(du.y - .5) < .5) { vec4 dc = texture2D(uDecal, vec2(du.x * .5 + (vOP.z > -.02 ? 0. : .5), du.y)); col = mix(col, dc.rgb, dc.a); } }
        if (rid == 3) col = mix(col, uTrim * 0. + .8, smoothstep(.455, .46, yy) * (1. - smoothstep(.48, .485, yy)));
      } else if (uMode > .5) {
        if (rid == 1) { // Trikot: Kragen, Schulterblende, Ärmelbündchen
          float rn2 = length(vec2(vOP.x, vOP.z + .02)); float coll = smoothstep(1.558, 1.568, yy) * (1. - smoothstep(.115, .13, rn2)); col = mix(col, uTrim, coll);
          float cuff = smoothstep(.245, .252, ax); col = mix(col, uTrim, cuff);
          float yoke = step(1.43, yy) * step(.075, ax) * step(ax, .105); col = mix(col, uTrim, yoke * .0);
        }
        if (rid == 2) { float st = smoothstep(.172, .178, ax) * (1. - smoothstep(.205, .211, ax)); col = mix(col, uTrim, st * step(.01, uTrim.r + uTrim.g + uTrim.b) * .0); }
        if (rid == 3) { float band = smoothstep(.465, .47, yy) * (1. - smoothstep(.505, .51, yy)); col = mix(col, uTrim, band); }
      } else {
        if (rid == 1) { float seam = smoothstep(.0, .01, abs(yy - 1.2) - .004); }
      }
      ${c.hd ? 'if (!gl_FrontFacing) col *= .30; vec2 wv = vec2(vOP.x + vOP.z * .6, vOP.y) * 5200.; float nz = .5 + .28 * sin(wv.x) * sin(wv.y) * (1. - smoothstep(.6, 1.6, length(vViewPosition))) + .3 * (hsh(floor(vOP * 1600.)) - .5);' : 'float nz = hsh(floor(vOP * 220.));'} col *= mix(1., .9 + .16 * nz, cloth);
      diffuseColor.rgb *= col;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.62, .92, cloth);');
  };
  m.customProgramCacheKey = () => 'body' + mode + (c.hd ? 'hd' : '') + (c.part || '') + (c.gut ? 'g' : '');
  return m;
}

// ---------- Haare / Bart: Schalen ----------
function shellSet(id, headMesh, kind, st) {
  const F = FACES[id], g = headMesh.geometry, pos = g.attributes.position, nor = g.attributes.normal, N = st.layers || 9, len = st.len;
  const wq = BASE.rest.Head.wq.clone().invert(), wp = BASE.rest.Head.wp, uv = BASE.headUV;
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) };
  const rnd = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) };
  const w = new Float32Array(pos.count), v = V3(), n = V3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(headMesh.matrixWorld).sub(wp).applyQuaternion(wq); n.fromBufferAttribute(nor, i).applyQuaternion(wq);
    const u = uv[i * 2], vv = uv[i * 2 + 1], nz = n.z, fx = Math.abs(v.x);
    if (kind === 'hair') {
      let hl = (.04 + .02 * sm(-.05, 0, v.z)) * (1 - sm(0, .07, v.z)) + (.134 - .03 * sm(.035, .088, fx)) * sm(0, .07, v.z);
      if (fx > .084 && v.z > -.03 && v.z < .045) hl = Math.max(hl, .108);
      let geo = sm(-.006, .006, v.y - hl); if (st.topBald) geo *= 1 - sm(.09, .13, v.y) * sm(-.03, .03, v.z);
      if (st.sidesOnly) geo = sm(-.006, .006, v.y - hl) * (1 - sm(.1, .15, v.y));
      const ph = maskAt(F.mask, u, vv, 2) * (v.y > .06 ? 1 : 0);
      const front = sm(.15, .55, nz) * sm(-.02, .02, v.y - .06);
      w[i] = st.sidesOnly ? geo * (1 - front * (1 - ph)) * 1 : (geo * (1 - front) + ph * front); w[i] *= sm(-.06, -.036, v.y);
      if (st.photoOnly) w[i] = ph * front + geo * (1 - front) * (st.back ?? 1);
    } else {
      w[i] = maskAt(F.mask, u, vv, 0) * (1 - sm(.55, .88, fx / .1)) * sm(-.05, .1, nz + .2) * sm(-.05, -.034, v.y);
    }
  }
  const group = new THREE.Group(); group.name = kind + 'Shells';
  const baseCol = col3(kind === 'hair' ? (st.color || F.info.hair) : (st.color || F.info.beard || F.info.hair));
  for (let L = 0; L < N; L++) {
    const k = (L + 1) / N, P = new Float32Array(pos.count * 3), C = new Float32Array(pos.count * 4);
    const ind = []; const useV = new Uint8Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const r = rnd(pos.getX(i) * 50, pos.getY(i) * 50, pos.getZ(i) * 50), l = len * (.75 + .5 * r) * (st.lenMap ? st.lenMap(i, w[i]) : 1);
      P[i * 3] = pos.getX(i) + nor.getX(i) * l * k; P[i * 3 + 1] = pos.getY(i) + nor.getY(i) * l * k; P[i * 3 + 2] = pos.getZ(i) + nor.getZ(i) * l * k;
      const shade = .45 + .75 * k, jit = .88 + .24 * r; C[i * 4] = baseCol.r * shade * jit; C[i * 4 + 1] = baseCol.g * shade * jit; C[i * 4 + 2] = baseCol.b * shade * jit; C[i * 4 + 3] = Math.min(1, w[i] * 1.15);
      useV[i] = w[i] > .02 ? 1 : 0;
    }
    const idx = g.index; for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2); if (useV[a] || useV[b] || useV[c]) ind.push(a, b, c) }
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.BufferAttribute(P, 3)); ng.setAttribute('normal', nor); ng.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); ng.setAttribute('color', new THREE.BufferAttribute(C, 4)); ng.setAttribute('skinIndex', g.attributes.skinIndex); ng.setAttribute('skinWeight', g.attributes.skinWeight); ng.setIndex(ind);
    const mt = new THREE.MeshStandardMaterial({ map: strandTex(kind), vertexColors: true, roughness: .85, metalness: 0, alphaTest: .12 + .62 * k * (st.thin || 1), side: THREE.DoubleSide, envMapIntensity: .3 });
    mt.map.repeat.set(st.rep || 14, st.rep || 14);
    const m = new THREE.SkinnedMesh(ng, mt); m.bind(headMesh.skeleton, headMesh.bindMatrix); m.frustumCulled = false; m.castShadow = L > N - 3 && kind === 'hair'; m.receiveShadow = true; group.add(m);
  }
  headMesh.parent.add(group); return group;
}
const HAIRSTYLE = {
  michi: { len: .032, rep: 12, thin: .95 },
  loises: { len: .036, rep: 16, thin: .9 },
  xari: { len: .02, rep: 14, sidesOnly: true },
  lugga: { len: .03, rep: 12, thin: .95 },
  rupp: { len: .02, rep: 14 },
  thorsten: { len: .015, rep: 16, sidesOnly: true, thin: .9 },
  ref: { len: .02, rep: 14 },
};
const BEARDSTYLE = { rupp: { len: .028, rep: 18, layers: 9 }, loises: { len: .007, rep: 24, layers: 5, thin: 1.1 }, xari: { len: .008, rep: 24, layers: 5, thin: 1.1 }, thorsten: { len: .018, rep: 18, layers: 8 } };

// ---------- Ausrüstung ----------
const std = o => new THREE.MeshStandardMaterial(o);
function box(w, h, d, m, x = 0, y = 0, z = 0, parent) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; if (parent) parent.add(o); return o }
export function makeVest(color = 0x24282b) {
  const m = memo('vest' + color, () => std({ color, roughness: .9 })), m2 = memo('pouch' + color, () => std({ color: new THREE.Color(color).multiplyScalar(1.5), roughness: .95 }));
  const g = new THREE.Group(); box(.33, .3, .15, m, 0, 0, .0, g); for (let i = -1; i <= 1; i++) box(.075, .1, .05, m2, i * .095, -.08, .1, g); box(.29, .045, .055, m2, 0, .1, .095, g); box(.29, .27, .05, m, 0, 0, -.1, g); box(.09, .12, .02, m2, 0, .02, -.13, g); return g;
}
export function makeCap(color = 0x15171a, leaf = true) {
  const g = new THREE.Group();
  const tex = memo('capTex', () => { const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.fillStyle = '#0d0e10'; x.fillRect(0, 0, S, S); const R = rng(4);
    const leafAt = (px, py, s, a) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = '#58c24a'; for (let i = -3; i <= 3; i++) { x.save(); x.rotate(i * .33); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(s * .13, -s * .5 * (1 - Math.abs(i) * .1), 0, -s * (1 - Math.abs(i) * .13)); x.quadraticCurveTo(-s * .13, -s * .5 * (1 - Math.abs(i) * .1), 0, 0); x.fill(); x.restore() } x.fillStyle = '#2b5f29'; x.fillRect(-s * .015, 0, s * .03, s * .3); x.restore() };
    for (let i = 0; i < 9; i++) leafAt(R() * S, R() * S, 95 + R() * 35, R() * 6.28);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t });
  const m = std({ map: tex, color: 0x9a9a9a, roughness: .92, envMapIntensity: .35 }), mb = std({ color: 0x101113, roughness: .85, envMapIntensity: .35 });
  const s = new THREE.Mesh(new THREE.SphereGeometry(.108, 40, 20, 0, Math.PI * 2, 0, Math.PI * .52), m); s.scale.set(1.0, .86, 1.12); s.position.set(0, .008, -.004); s.castShadow = true; g.add(s);
  const br = new THREE.Mesh(new THREE.CylinderGeometry(.07, .075, .006, 28, 1, false, -Math.PI * .5, Math.PI), mb); br.scale.set(1.35, 1, 1.05); br.position.set(0, .0, .115); br.castShadow = true; br.rotation.x = -.06; g.add(br);
  const leafD = decalPlane((x, w, h) => { x.translate(w / 2, h * .9); const sz = h * .86; x.fillStyle = '#5fd04f'; for (let i = -4; i <= 4; i++) { x.save(); x.rotate(i * .30); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(sz * .12, -sz * .45 * (1 - Math.abs(i) * .09), 0, -sz * (1 - Math.abs(i) * .1)); x.quadraticCurveTo(-sz * .12, -sz * .45 * (1 - Math.abs(i) * .09), 0, 0); x.fill(); x.restore() } x.fillStyle = '#3a8f31'; x.fillRect(-sz * .02, 0, sz * .04, sz * .22) }, .085, .085, 256);
  leafD.position.set(0, .03, .128); leafD.rotation.x = -.42; g.add(leafD);
  g.position.set(0, .115, 0); return g;
}
function decalPlane(draw, w, h, S = 256) { const c = document.createElement('canvas'); c.width = S; c.height = Math.round(S * h / w); const x = c.getContext('2d'); draw(x, c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2 })); m.castShadow = false; return m }

// ---------- Figur ----------
const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];
const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
export function makeChar(id, o = {}) {
  const root = new THREE.Group(); root.name = id;
  const sc = skClone(BASE.gltf.scene); root.add(sc);
  const ch = { id, root, sc, b: {}, o, fingers: {} };
  BONES.forEach(n => ch.b[n] = sc.getObjectByName(n));
  for (const s of ['Left', 'Right']) for (const f of FINGERS) ch.fingers[s + f] = [1, 2, 3].map(i => sc.getObjectByName(`${s}Hand${f}${i}`));
  sc.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false } });
  const nm = n => sc.getObjectByName(n);
  for (const n of ['Wolf3D_Beard', 'Wolf3D_Headwear', 'Wolf3D_Outfit_Top', 'Wolf3D_Outfit_Bottom']) nm(n).visible = false;
  const head = nm('Wolf3D_Head'); head.geometry = head.geometry.clone(); head.geometry.setAttribute('uv', new THREE.BufferAttribute(BASE.headUV, 2));
  if (FACES[id]) head.material = faceMaterial(id);
  const fid = o.face && FACES[o.face] ? o.face : id, skin = FACES[fid] ? col3(FACES[fid].neck || FACES[fid].info.skin) : new THREE.Color(0xc89078);
  const kind = o.outfit || 'cs';
  // Hände (Rest des RPM-Körpers): Handschuhe oder Haut
  const hands = nm('Wolf3D_Body'); hands.material = new THREE.MeshStandardMaterial({ color: o.gloves ?? skin.clone().multiplyScalar(.9), roughness: o.gloves !== undefined ? .85 : .6, metalness: 0 });
  if (kind === 'natur') { // vom Grundkörper nur die Hände behalten, sonst stechen die Knöchel durch die Kleidung
    const hg = hands.geometry = hands.geometry.clone(), hp = hg.attributes.position, hi = hg.index, keep = []; const wy = i => V3().fromBufferAttribute(hp, i).applyMatrix4(hands.matrixWorld); hands.updateWorldMatrix(true, false);
    for (let i = 0; i < hi.count; i += 3) if (Math.abs(wy(hi.getX(i)).x) > .3) keep.push(hi.getX(i), hi.getX(i + 1), hi.getX(i + 2)); hg.setIndex(keep) }
  nm('EyeLeft').material = nm('EyeLeft').material.clone(); nm('EyeRight').material = nm('EyeRight').material.clone();
  const shoe = nm('Wolf3D_Outfit_Footwear'); shoe.material = shoe.material.clone(); shoe.material.map = null; shoe.material.normalMap = null; shoe.material.color.set(o.shoe ?? 0x16140f); shoe.material.roughness = .55; shoe.material.metalness = 0;
  // Körper
  const bcol = { skin: skin.clone().multiplyScalar(.97), top: new THREE.Color(o.top ?? 0x2b3340), pants: new THREE.Color(o.pants ?? 0x23262c), sock: new THREE.Color(o.sock ?? 0xdedad2), trim: new THREE.Color(o.trim ?? 0x050505) };
  const natur = kind === 'natur'; bcol.decal = o.decal; const bg = buildBody(BASE.rest, head.skeleton, { ...(o.body || {}), natur, long: o.long, hd: !!o.face, part: o.face && natur ? 'koerper' : '' });
  const bodyMesh = new THREE.SkinnedMesh(bg, bodyMaterial({ ...bcol, hd: !!o.face, part: o.face && natur ? 'koerper' : '' }, natur ? (o.long ? 3 : 2) : kind === 'cs' ? 0 : 1)); bodyMesh.bind(head.skeleton, head.bindMatrix); bodyMesh.castShadow = bodyMesh.receiveShadow = true; bodyMesh.frustumCulled = false; head.parent.add(bodyMesh); ch.body = bodyMesh;
  if (o.face && natur) { // HD: Shirt als eigenes, unten offenes Kleidungsstück
    const sg = buildBody(BASE.rest, head.skeleton, { ...(o.body || {}), natur, long: o.long, hd: true, part: 'shirt' }), sm = new THREE.SkinnedMesh(sg, bodyMaterial({ ...bcol, hd: true, part: 'shirt', gut: o.body && o.body.gut }, o.long ? 3 : 2)); sm.bind(head.skeleton, head.bindMatrix); sm.castShadow = sm.receiveShadow = true; sm.frustumCulled = false; head.parent.add(sm); ch.shirt = sm }
  // Haare, Bart
  if (o.face) { /* Strähnen kommen aus hd.js */ }
  else if (FACES[id]) { ch.hair = shellSet(id, head, 'hair', { ...(HAIRSTYLE[id] || {}), ...(o.hair || {}) }); if (BEARDSTYLE[id] || o.beard) ch.beard = shellSet(id, head, 'beard', { ...(BEARDSTYLE[id] || {}), ...(o.beard || {}) }) }
  else if (o.hairColor) { FACES.ref = FACES.ref || { ...FACES.lugga, info: { ...FACES.lugga.info, hair: o.hairColor } }; ch.hair = shellSet('ref', head, 'hair', HAIRSTYLE.ref) }
  // Zubehör
  const hb = ch.b.Head, sp = ch.b.Spine2;
  if (o.cap) { const h = makeCap(); hb.add(h); ch.cap = h }
  if (kind === 'cs') { const v = makeVest(o.vest ?? 0x23272b); v.position.set(0, -.012, .03); sp.add(v); ch.vest = v }
  if (kind === 'kit') {
    const crest = decalPlane((x, w, h) => { x.fillStyle = '#e8e6df'; x.beginPath(); x.arc(w / 2, h / 2, w * .48, 0, 7); x.fill(); x.fillStyle = '#4a0a10'; x.beginPath(); x.arc(w / 2, h / 2, w * .4, 0, 7); x.fill(); x.fillStyle = '#e8e6df'; x.font = `bold ${w * .46}px Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('FC', w / 2, h * .38); x.font = `bold ${w * .52}px Arial`; x.fillText('D', w / 2, h * .68) }, .06, .06, 128); crest.position.set(.095, .06, .122); sp.add(crest);
    const jako = decalPlane((x, w, h) => { x.fillStyle = '#111'; x.font = `bold ${h * .8}px Arial Black, Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('JAKO', w / 2, h / 2) }, .09, .02, 256); jako.position.set(-.09, .07, .121); sp.add(jako);
    const back = decalPlane((x, w, h) => { x.fillStyle = '#2a0408'; x.textAlign = 'center'; x.font = `bold ${h * .15}px Arial`; x.fillText('REICHART', w / 2, h * .18); x.font = `bold ${h * .78}px Arial`; x.fillText('10', w / 2, h * .92) }, .26, .30, 256); back.position.set(0, -.01, -.146); back.rotation.y = Math.PI; sp.add(back);
  }
  ch.skinCol = skin;
  return ch;
}

// ---------- Pose-Hilfen (Weltraum) ----------
const _q = Q(), _q2 = Q(), _v = V3(), _v2 = V3();
export function resetPose(ch) { for (const n of BONES) { ch.b[n].quaternion.copy(BASE.rest[n].q); ch.b[n].position.copy(BASE.rest[n].p) } if (ch.o && ch.o.body && ch.o.body.kurz) ch.b.Head.position.y -= ch.o.body.kurz; for (const k in ch.fingers) for (const b of ch.fingers[k]) b.quaternion.copy(BASE.rest[b.name]?.q || b.quaternion) }
export function setWorldQuat(bone, wq) { bone.parent.getWorldQuaternion(_q2); bone.quaternion.copy(_q2.invert().multiply(wq)); bone.updateMatrixWorld(true) }
export function pointBone(bone, child, dir) {
  bone.updateWorldMatrix(true, true);
  const p = bone.getWorldPosition(_v), c = child.getWorldPosition(_v2), cur = c.sub(p).normalize();
  const d = _q.setFromUnitVectors(cur, dir.clone().normalize());
  const wq = bone.getWorldQuaternion(Q()); setWorldQuat(bone, d.multiply(wq));
}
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
// Drehung in Figurachsen (x=links, y=oben, z=vorn; Figur-Raum = Wurzelgruppe) relativ zur Ruhepose, auf das lokale Bone-Quaternion
export function rotBone(ch, name, rx = 0, ry = 0, rz = 0) {
  const b = ch.b[name], r = BASE.rest[name]; const d = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  const wq = r.wq; const local = wq.clone().invert().multiply(d).multiply(wq); b.quaternion.copy(r.q).multiply(local); b.updateMatrixWorld(true);
}
export function restFingers(ch, side) { for (const f of FINGERS) ch.fingers[side + f].forEach(b => { const r = BASE.rest[b.name]; if (r) b.quaternion.copy(r.q) }) }
export function curlHand(ch, side, amt, thumb = amt) {
  for (const f of FINGERS) { const bones = ch.fingers[side + f], k = f === 'Thumb' ? thumb : amt; bones.forEach((b, i) => { const r = BASE.rest[b.name]; if (!r) return; const wq = r.wq; const ax = V3(1, 0, 0); const ang = (f === 'Thumb' ? .5 : 1.0) * k * (i === 0 ? .8 : 1.1) * (side === 'Left' ? 1 : 1); const d = new THREE.Quaternion().setFromAxisAngle(ax, ang); b.quaternion.copy(r.q).multiply(wq.clone().invert().multiply(d).multiply(wq)) }) }
}
export const headWorld = (ch, out = V3()) => { ch.b.Head.updateWorldMatrix(true, false); return ch.b.Head.localToWorld(out.set(0, .09, .0)) };
export const eyeWorld = (ch, out = V3()) => { ch.b.Head.updateWorldMatrix(true, false); return ch.b.Head.localToWorld(out.set(0, .088, .084)) };

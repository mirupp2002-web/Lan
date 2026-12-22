// Die LAN-Halle: Tische mit Bildschirmen, Stange mit Podest, Discokugel, Lichter, Laser, Konfetti
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { V3, cl, lerp, sm, rng } from '../util.js';
import { pbr, mkMat } from '../tex.js';
import { TL, danceT } from './time.js';

const B = 60 / TL.bpm;
function canvasTex(W, H, draw) { const c = document.createElement('canvas'); c.width = W; c.height = H; draw(c.getContext('2d'), W, H); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
const std = o => new THREE.MeshStandardMaterial(o);
const add = (p, geo, mat, x = 0, y = 0, z = 0, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (shadow) { m.castShadow = true; m.receiveShadow = true } p.add(m); return m };
const glow = (color, op) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });

export function buildHall(scene, renderer) {
  const R = rng(12);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  scene.background = new THREE.Color(0x05060a);
  // Boden, Wände, Decke
  const floorP = pbr({ W: 1024, seed: 5, base: [.14, .13, .125], mottle: .12, grain: .08, rough: [.45, .75], stain: .25 });
  const floor = add(scene, new THREE.PlaneGeometry(26, 26), mkMat(floorP, { rep: [6, 6] }), 0, 0, 0); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
  const wallP = pbr({ W: 1024, seed: 9, base: [.09, .1, .125], mottle: .1, grain: .06, rough: [.85, .95], ribs: 1, ribW: 64 });
  const wallM = mkMat(wallP, { rep: [6, 1.4] });
  for (let i = 0; i < 4; i++) { const w = add(scene, new THREE.PlaneGeometry(26, 7), wallM, 0, 3.5, 0); const a = i * Math.PI / 2; w.position.set(-Math.sin(a) * 11, 3.5, -Math.cos(a) * 11); w.rotation.y = a; w.castShadow = false }
  const ceil = add(scene, new THREE.PlaneGeometry(26, 26), std({ color: 0x0c0d11, roughness: 1 }), 0, 7, 0, false); ceil.rotation.x = Math.PI / 2;
  const truss = std({ color: 0x2a2d33, metalness: .8, roughness: .45 });
  for (const z of [-6, -2, 2, 6]) add(scene, new THREE.BoxGeometry(22, .16, .16), truss, 0, 6.3, z, false);
  // Bildschirme
  const screens = [0, 1, 2, 3].map(k => canvasTex(256, 144, (x, W, H) => {
    const g = x.createLinearGradient(0, 0, W, H); const pal = [['#0d2b55', '#2f7bd0'], ['#3a1030', '#c0407a'], ['#0d3a24', '#38b26a'], ['#3a2a08', '#d69a2c']][k]; g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const r = rng(40 + k); x.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 26; i++) x.fillRect(r() * W, r() * H, 6 + r() * 60, 4 + r() * 14); x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2 - 9, H / 2); x.lineTo(W / 2 + 9, H / 2); x.moveTo(W / 2, H / 2 - 9); x.lineTo(W / 2, H / 2 + 9); x.stroke();
  }));
  const screenM = screens.map(t => new THREE.MeshBasicMaterial({ map: t, color: 0xbbbbbb }));
  const wood = std({ color: 0x5b4330, roughness: .6 }), black = std({ color: 0x101114, roughness: .5, metalness: .4 }), crate = std({ color: 0x7a1f16, roughness: .6 }), bottle = std({ color: 0x3a2306, roughness: .15, metalness: .2 });
  const rgbs = [0xff2d6f, 0x2de0ff, 0x8cff3a, 0xffb02d].map(c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
  function table(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    add(g, new THREE.BoxGeometry(2.2, .06, .8), wood, 0, .75, 0); for (const sx of [-1.02, 1.02]) add(g, new THREE.BoxGeometry(.06, .75, .7), black, sx, .375, 0);
    for (const sx of [-.55, .55]) {
      add(g, new THREE.BoxGeometry(.72, .43, .03), black, sx, 1.1, -.15); add(g, new THREE.PlaneGeometry(.68, .39), screenM[(R() * 4) | 0], sx, 1.1, -.133, false); add(g, new THREE.BoxGeometry(.04, .14, .04), black, sx, .84, -.17);
      add(g, new THREE.BoxGeometry(.42, .025, .14), black, sx, .793, .17);
      const pc = add(g, new THREE.BoxGeometry(.2, .44, .45), black, sx + (sx < 0 ? -.36 : .36), .22, -.05); add(pc, new THREE.BoxGeometry(.012, .34, .012), rgbs[(R() * 4) | 0], .08, 0, .23, false);
      add(g, new THREE.BoxGeometry(.46, .07, .46), black, sx, .47, .72); add(g, new THREE.BoxGeometry(.46, .62, .07), black, sx, .82, .97); add(g, new THREE.CylinderGeometry(.03, .03, .45, 8), black, sx, .23, .72);
    }
    for (let i = 0; i < 3; i++) if (R() < .7) add(g, new THREE.CylinderGeometry(.033, .033, .23, 10), bottle, -.1 + i * .1 + (R() - .5) * .05, .895, (R() - .5) * .3);
  }
  // Tische stehen mit dem Rücken zur Wand, Stühle zur Mitte
  for (let side = 0; side < 4; side++) { const a = side * Math.PI / 2; for (const off of [-5.2, -2.6, 0, 2.6, 5.2]) { if (off === 0 && side % 2 === 0) continue; const p = V3(off, 0, -8.6).applyAxisAngle(V3(0, 1, 0), a); table(p.x, p.z, a) } }
  for (const [x, z] of [[-8.6, -8.6], [8.6, -8.6], [8.7, 8.5], [-8.5, 8.7]]) for (let i = 0; i < 4; i++) add(scene, new THREE.BoxGeometry(.5, .3, .34), crate, x + (i % 2) * .55, .15 + (i >> 1) * .31, z);
  // Banner
  const banner = canvasTex(2048, 384, (x, W, H) => { x.fillStyle = '#0f1420'; x.fillRect(0, 0, W, H); x.fillStyle = '#e9b13a'; x.fillRect(0, 0, W, 16); x.fillRect(0, H - 16, W, 16); x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = 'bold 200px Arial'; x.fillText('LAN-PARTY 2027', W / 2, 232); x.fillStyle = '#e9b13a'; x.font = 'bold 68px Arial'; x.fillText('2.–6. JANUAR', W / 2, 332) });
  for (const [z, ry] of [[-10.9, 0], [10.9, Math.PI]]) { const m = add(scene, new THREE.PlaneGeometry(8, 1.5), std({ map: banner, emissive: 0xffffff, emissiveMap: banner, emissiveIntensity: .3, roughness: .9 }), 0, 3.3, z, false); m.rotation.y = ry }
  // Stange + Podest
  const chrome = std({ color: 0xf2f4f8, metalness: 1, roughness: .12, envMapIntensity: 2.4 });
  const pole = new THREE.Group(); scene.add(pole);
  add(pole, new THREE.CylinderGeometry(.024, .024, 3.4, 24), chrome, 0, 1.7, 0); add(pole, new THREE.SphereGeometry(.055, 20, 12), chrome, 0, 3.42, 0);
  add(pole, new THREE.CylinderGeometry(.13, .15, .035, 32), chrome, 0, .02, 0);
  const rim = add(scene, new THREE.TorusGeometry(1.15, .018, 8, 80), new THREE.MeshBasicMaterial({ color: 0xff2d9a, toneMapped: false }), 0, .02, 0, false); rim.rotation.x = Math.PI / 2;
  const hole = add(scene, new THREE.CircleGeometry(.18, 32), new THREE.MeshBasicMaterial({ color: 0x000000 }), 0, .004, 0, false); hole.rotation.x = -Math.PI / 2;
  // Tanzfläche (leuchtende Kacheln)
  const tiles = []; const tg = new THREE.PlaneGeometry(.92, .92);
  for (let i = -5; i <= 4; i++) for (let j = -5; j <= 4; j++) { const x = i + .5, z = j + .5; if (Math.hypot(x, z) > 4.6) continue; const m = add(scene, tg, glow(0x000000, .55), x, .006, z, false); m.rotation.x = -Math.PI / 2; tiles.push({ m, i, j, r: Math.hypot(x, z) }) }
  // Licht
  const hemi = new THREE.HemisphereLight(0xaebfe0, 0x1a1410, 1); scene.add(hemi);
  const top = new THREE.DirectionalLight(0xdfe8ff, 2); top.position.set(3, 8, 5); top.castShadow = true; top.shadow.mapSize.set(1536, 1536); const sc = top.shadow.camera; sc.left = -6; sc.right = 6; sc.top = 6; sc.bottom = -6; sc.near = 2; sc.far = 20; top.shadow.bias = -.0004; top.shadow.normalBias = .03; scene.add(top);
  const back = new THREE.DirectionalLight(0x6a8cff, 1.2); back.position.set(-5, 4, -6); scene.add(back);
  const spot = new THREE.SpotLight(0xfff1dc, 0, 14, .36, .55, 1.4); spot.position.set(.6, 6.4, 1.4); spot.target.position.set(0, .9, 0); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -.0004; spot.shadow.normalBias = .03; scene.add(spot, spot.target);
  const cols = [0xff2d9a, 0x2dd4ff, 0x8a4dff, 0xffb02d];
  const pls = cols.map(c => { const l = new THREE.PointLight(c, 0, 12, 1.8); scene.add(l); return l });
  // Lichtkegel
  const coneM = k => new THREE.ShaderMaterial({ uniforms: { col: { value: new THREE.Color(k) }, op: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 col; uniform float op; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float e = pow(abs(dot(vN,vV)), 2.2); gl_FragColor = vec4(col, op * e * pow(vY, 1.4)); }' });
  const cones = [0xfff1dc, ...cols].map(c => { const g = new THREE.ConeGeometry(1, 1, 32, 1, true); g.translate(0, -.5, 0); const m = new THREE.Mesh(g, coneM(c)); m.frustumCulled = false; scene.add(m); return m });
  const aimCone = (m, from, to, rad) => { m.position.copy(from); const d = to.clone().sub(from), L = d.length(); m.scale.set(rad, L, rad); m.quaternion.setFromUnitVectors(V3(0, -1, 0), d.normalize()) };
  // Discokugel
  const ball = add(scene, new THREE.IcosahedronGeometry(.34, 3), std({ color: 0xdfe6f0, metalness: 1, roughness: .08, flatShading: true, envMapIntensity: 2.2, emissive: 0x111118 }), 0, 6.6, -1.2, false);
  const string = add(scene, new THREE.CylinderGeometry(.008, .008, 2, 6), truss, 0, 6, -1.2, false);
  const dots = []; const dg = new THREE.CircleGeometry(.045, 10);
  for (let i = 0; i < 130; i++) { const m = new THREE.Mesh(dg, glow(cols[i % 4], 0)); scene.add(m); dots.push({ m, a: R() * 6.283, h: -.15 - R() * .85 }) }
  const lasers = []; const lg = new THREE.CylinderGeometry(.007, .007, 1, 5, 1, true); lg.translate(0, .5, 0);
  for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(lg, glow(i % 2 ? 0x22ff66 : 0xff2255, 0)); m.frustumCulled = false; scene.add(m); lasers.push(m) }
  // Konfetti
  const N = 700, conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(.045, .03), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), N); conf.frustumCulled = false; scene.add(conf);
  const cp = []; const cc = new THREE.Color(); for (let i = 0; i < N; i++) { cp.push({ x: (R() - .5) * 8, z: (R() - .5) * 8, y: 3.4 + R() * 3.2, v: .55 + R() * .5, ph: R() * 6.3, sp: 3 + R() * 6 }); cc.setHSL((i % 7) / 7, .85, .55); conf.setColorAt(i, cc) }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = V3(1, 1, 1), P = V3();

  const update = t => {
    const d = danceT(t), party = sm((t - TL.beat + .05) / .12), dark = sm((t - TL.lightsOut) / .12), ph = (d - TL.beat) / B, pulse = Math.pow(1 - (ph - Math.floor(ph)), 2);
    const rise = sm((t - TL.rise0) / (TL.rise1 - TL.rise0));
    pole.position.y = -3.6 * (1 - rise); pole.visible = t >= TL.rise0;
    rim.visible = hole.visible = t >= TL.rise0 - .4; rim.material.color.setHSL(party > 0 ? (ph / 8) % 1 : .92, .95, .55 + .1 * pulse * party);
    scene.environmentIntensity = lerp(.28, .1, dark); hemi.intensity = lerp(.55, lerp(.05, .42, party), dark); top.intensity = lerp(1.5, lerp(.03, .55, party), dark); back.intensity = lerp(1.1, .6, dark);
    screenM.forEach(m => m.color.setScalar(lerp(.7, .55, dark)));
    spot.intensity = dark * sm((t - TL.lightsOut - .35) / .1) * (34 + 10 * pulse * party);
    const ball_y = lerp(7.4, 4.55, sm((t - TL.beat + .4) / 1.4)); ball.position.y = ball_y; string.position.y = ball_y + 1.3; ball.rotation.y = d * 1.3;
    pls.forEach((l, i) => { const a = d * 1.15 + i * Math.PI / 2; l.position.set(Math.sin(a) * 3.6, 3.1 + Math.sin(d * 2 + i) * .4, Math.cos(a) * 3.6); l.intensity = party * (11 + 16 * Math.pow(Math.max(0, Math.cos((ph + i) * Math.PI / 2)), 4)) });
    aimCone(cones[0], spot.position, V3(0, 0, 0), 1.35); cones[0].material.uniforms.op.value = .09 * dark * (spot.intensity > 0 ? 1 : 0);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, from = V3(Math.sin(a) * 6, 6.2, Math.cos(a) * 6), to = V3(Math.sin(d * 1.7 + i * 2.2) * 2.8, 0, Math.cos(d * 1.3 + i * 1.4) * 2.8); aimCone(cones[i + 1], from, to, .75); cones[i + 1].material.uniforms.op.value = .2 * party }
    tiles.forEach(q => { const k = Math.floor(ph), on = ((q.i + q.j + k) % 3 + 3) % 3 === 0; q.m.material.color.setHSL(((q.r * .13 - ph * .11) % 1 + 1) % 1, .9, on ? .3 : .07); q.m.material.opacity = party * (.25 + .5 * pulse); q.m.visible = party > 0 });
    dots.forEach(o => { const a = o.a + d * .65, dir = V3(Math.cos(a) * Math.sqrt(1 - o.h * o.h), o.h, Math.sin(a) * Math.sqrt(1 - o.h * o.h)); let k = 1e9; if (dir.y < -.01) k = Math.min(k, (ball.position.y - .012) / -dir.y); if (Math.abs(dir.x) > .01) k = Math.min(k, (10.97 - Math.sign(dir.x) * ball.position.x) / Math.abs(dir.x)); if (Math.abs(dir.z) > .01) k = Math.min(k, (10.97 - Math.sign(dir.z) * ball.position.z) / Math.abs(dir.z)); o.m.position.copy(ball.position).addScaledVector(dir, k); if (o.m.position.y < .03) { o.m.rotation.set(-Math.PI / 2, 0, 0); o.m.position.y = .012 } else o.m.lookAt(ball.position); o.m.material.opacity = party * .5; o.m.visible = party > 0 });
    lasers.forEach((m, i) => { const s = i < 8 ? -1 : 1, from = V3(s * 9.5, 5.4, -9.5), a = (i % 8 - 3.5) * .2 + Math.sin(d * 2.4 + s) * .35, to = V3(-s * 1 + Math.sin(a) * 9, 1.6 + Math.sin(d * 3.1 + i * .5) * 1.4 + 1.2, 9); const v = to.sub(from); m.position.copy(from); m.scale.set(1, v.length(), 1); m.quaternion.setFromUnitVectors(V3(0, 1, 0), v.normalize()); m.material.opacity = party * .55; m.visible = party > 0 && (t > 36 || (Math.floor(ph / 4) % 2 === 0)) });
    const c0 = t - TL.special1 + .3;
    conf.visible = c0 > 0;
    if (conf.visible) { for (let i = 0; i < N; i++) { const c = cp[i], tt = Math.max(0, c0 - (i % 100) * .004); let y = c.y - c.v * tt * 1.15, gy = y < .012; if (gy) y = .012 + (i % 10) * .0006; P.set(c.x + Math.sin(tt * 2 + c.ph) * .15, y, c.z + Math.cos(tt * 1.7 + c.ph) * .15); if (gy) E.set(-Math.PI / 2, 0, c.ph); else E.set(tt * c.sp + c.ph, c.ph, tt * c.sp * .6); M.compose(P, Q.setFromEuler(E), S); conf.setMatrixAt(i, M) } conf.instanceMatrix.needsUpdate = true }
  };
  return { update };
}

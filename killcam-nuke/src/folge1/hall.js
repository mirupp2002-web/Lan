// Holzstadl mit LAN: Fensterwand im Abendlicht, Tische, Bildschirme, Gaming-Stühle, Lichterkette, Fass mit Steckdosenleiste
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { V3, cl, lerp, sm, rng } from '../util.js';
import { shared } from '../sonne/glsl.js';
import { std, add, box, canvasTex, planks, woodMat, skyDome, makeDust } from '../kino/sets.js';
import { power } from './time.js';

export const WINX = [-6.9, -4.5, -2.1, .3, 2.7, 5.1], ZB = -6, SEATS = [['loises', -2.94], ['rupp', -.98], ['xari', .98], ['lugga', 2.94]], TZ = -4.35, CZ = -3.35;
export function buildHall(st) {
  const { scene, casters, renderer } = st, R = rng(8);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  const pf = planks({ seed: 3, n: 6, base: [.30, .185, .105], rough: [.38, .72] }), pw = planks({ seed: 11, n: 6, base: [.27, .155, .085], rough: [.7, .95] });
  const floor = add(scene, new THREE.PlaneGeometry(22, 18), woodMat(pf, 1), 0, 0, 2); { const uv = floor.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 22 / 1.5, uv.getY(i) * 18 / 1.5) } floor.rotation.x = -Math.PI / 2;
  const wm = woodMat(pw, .6, Math.PI / 2), beam = woodMat(pw, .9, 0, { color: 0xb8a596 });
  // Fensterwand
  const sh = new THREE.Shape([[-9, 0], [9, 0], [9, 7], [-9, 7]].map(a => new THREE.Vector2(...a))); for (const x of WINX) { const h = new THREE.Path(); h.moveTo(x - .78, 1.35); h.lineTo(x + .78, 1.35); h.lineTo(x + .78, 3.75); h.lineTo(x - .78, 3.75); h.closePath(); sh.holes.push(h) }
  const back = add(scene, new THREE.ExtrudeGeometry(sh, { depth: .22, bevelEnabled: false }), wm, 0, 0, ZB - .22); casters.push(back);
  box(scene, 18, .18, .05, beam, 0, .09, ZB + .02); casters.push(box(scene, 19, 1.2, .5, wm, 0, -.1, ZB - .30));
  const frames = new THREE.Group(); scene.add(frames); casters.push(frames); for (const x of WINX) { for (const dx of [-.78, 0, .78]) box(frames, dx ? .10 : .05, 2.5, .10, beam, x + dx, 2.55, ZB - .06); for (const y of [1.35, 2.15, 2.95, 3.75]) box(frames, 1.66, y === 1.35 || y === 3.75 ? .10 : .045, y === 1.35 ? .3 : .10, beam, x, y, ZB - .03) }
  for (const s of [-1, 1]) { const w = add(scene, new THREE.PlaneGeometry(18, 7), wm, s * 9, 3.5, 2); w.rotation.y = -s * Math.PI / 2; const uv = w.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 18, uv.getY(i) * 7); casters.push(box(scene, .2, 7, 18, wm, s * 9.15, 3.5, 2)) }
  const front = add(scene, new THREE.PlaneGeometry(18, 7), wm, 0, 3.5, 10.5); front.rotation.y = Math.PI; { const uv = front.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 18, uv.getY(i) * 7) }
  // Dachstuhl
  casters.push(box(scene, 18.4, .1, 18, beam, 0, 6.6, 2)); for (const z of [-3.6, -.4, 2.8, 6]) { box(scene, 18, .26, .22, beam, 0, 4.55, z); for (const x of [-4.8, 0, 4.8]) { box(scene, .2, 2, .2, beam, x, 5.6, z); for (const s of [-1, 1]) { const b = box(scene, 1.7, .14, .14, beam, x + s * .62, 5.15, z); b.rotation.z = s * .75 } } } for (const x of [-7.2, 7.2]) for (const z of [-3.6, 2.8]) box(scene, .26, 4.5, .26, beam, x, 2.25, z);
  // Draußen: Abendhimmel und Hügel
  scene.add(skyDome());
  // Banner
  const bn = canvasTex(2048, 300, (x, W, H) => { x.fillStyle = '#efe2c6'; x.fillRect(0, 0, W, H); x.fillStyle = '#6d1a1f'; x.fillRect(0, 14, W, 14); x.fillRect(0, H - 28, W, 14); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 190px Inter, Arial'; x.fillText('LAN-PARTY', W / 2, H / 2 + 8) }); add(scene, new THREE.PlaneGeometry(4.6, .67), std({ map: bn, roughness: .95 }), .3, 4.2, ZB + .03);
  // Tische, Bildschirme, Technik
  const scr = [0, 1, 2, 3].map(k => canvasTex(640, 360, (x, W, H) => { const p = [['#ffd08a', '#4b7fb5', '#6b5a3a'], ['#89c7ff', '#2d5d3a', '#214a2d'], ['#5b2d7a', '#d9507a', '#1c1430'], ['#c9d8e6', '#8a7a5c', '#4c4335']][k], g = x.createLinearGradient(0, 0, 0, H * .6); g.addColorStop(0, p[1]); g.addColorStop(1, p[0]); x.fillStyle = g; x.fillRect(0, 0, W, H); const r = rng(60 + k); x.fillStyle = p[2]; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 16; i++) x.lineTo(i / 16 * W, H * (.5 + r() * .14)); x.lineTo(W, H); x.fill(); x.fillStyle = 'rgba(0,0,0,.4)'; for (let i = 0; i < 7; i++) x.fillRect(r() * W, H * (.42 + r() * .2), 20 + r() * 60, 40 + r() * 70); x.fillStyle = '#23262b'; x.beginPath(); x.moveTo(W * .62, H); x.lineTo(W * .58, H * .72); x.lineTo(W * .64, H * .69); x.lineTo(W * .84, H); x.fill(); x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(12, 12, 110, 80); x.fillRect(12, H - 40, 130, 28); x.fillStyle = '#fff'; x.font = 'bold 22px Inter, Arial'; x.fillText('100', 24, H - 18); x.fillText('30/90', W - 90, H - 18); x.strokeStyle = '#7dff6a'; x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2 - 10, H / 2); x.lineTo(W / 2 + 10, H / 2); x.moveTo(W / 2, H / 2 - 10); x.lineTo(W / 2, H / 2 + 10); x.stroke() }));
  const live = [], glowM = (c, k) => { const m = new THREE.MeshBasicMaterial({ color: c }); live.push({ m, c: new THREE.Color(c), k }); return m };
  const tw = woodMat(pf, .8, 0, { color: 0xd8b48c }), black = std({ color: 0x15161a, roughness: .72 }), metal = std({ color: 0x8b8f98, metalness: .9, roughness: .35 }), glass = std({ color: 0x4a2408, roughness: .12, metalness: .1 }), lights = [], chairs = {};
  const RGB = [0xff2d6f, 0x2de0ff, 0x8cff3a, 0xb04dff];
  SEATS.forEach(([id, x], i) => {
    const g = new THREE.Group(); g.position.set(x, 0, TZ); scene.add(g); casters.push(g); box(g, 1.95, .05, .85, tw, 0, .75, 0); for (const sx of [-.9, .9]) box(g, .06, .74, .7, tw, sx, .37, 0);
    box(g, .86, .50, .035, black, 0, 1.13, -.22); const s = new THREE.MeshBasicMaterial({ map: scr[i] }); live.push({ m: s, c: new THREE.Color(1, 1, 1), k: 2.1 }); const p = add(g, new THREE.PlaneGeometry(.82, .46), s, 0, 1.13, -.2); p.castShadow = false; box(g, .05, .16, .05, black, 0, .83, -.24); box(g, .3, .015, .2, black, 0, .78, -.22);
    box(g, .46, .025, .15, black, -.05, .79, .20); const kb = box(g, .44, .006, .13, glowM(RGB[i], .7), -.05, .805, .20); kb.castShadow = false; box(g, .06, .03, .1, black, .34, .79, .22); box(g, .3, .004, .26, std({ color: 0x22252c, roughness: .9 }), .34, .777, .2);
    const pc = box(g, .22, .46, .46, black, .70, 1.0, -.08); const st1 = box(g, .015, .4, .02, glowM(RGB[(i + 1) % 4], 3), .60, 1.0, .155); st1.castShadow = false; for (const y of [.88, 1.1]) { const f = add(g, new THREE.TorusGeometry(.075, .008, 8, 28), glowM(RGB[(i + 2) % 4], 3), .72, y, .155); f.castShadow = false }
    for (let k = 0; k < 3; k++) { const b = add(g, new THREE.CylinderGeometry(.032, .034, .2, 14), glass, -.62 - R() * .2 + k * .09, .875, R() * .3 - .1); add(b, new THREE.CylinderGeometry(.012, .026, .1, 12), glass, 0, .15, 0) }
    const l = new THREE.PointLight([0xffd9a8, 0xa8d8ff, 0xff9ad0, 0xd8e4ff][i], 0, 4.5, 1.8); l.position.set(x, 1.2, TZ + .35); scene.add(l); lights.push({ l, k: 2.6 });
    // Gaming-Stuhl (dreht sich mit)
    const c = new THREE.Group(); c.position.set(x, 0, CZ); scene.add(c); casters.push(c); chairs[id] = c; const cc = std({ color: [0xb3262b, 0x2b5fb3, 0x2f8f4a, 0xc77a1c][i], roughness: .55 }); box(c, .50, .10, .50, black, 0, .47, .0); for (const sx of [-1, 1]) { box(c, .09, .13, .5, cc, sx * .24, .49, 0); const w = box(c, .10, .74, .10, cc, sx * .22, .93, -.25); w.rotation.x = -.1; box(c, .05, .03, .28, black, sx * .33, .70, .02); box(c, .04, .22, .04, black, sx * .33, .59, -.04) } const bk = box(c, .40, .82, .09, black, 0, .96, -.27); bk.rotation.x = -.1; box(c, .24, .16, .08, cc, 0, 1.40, -.31); add(c, new THREE.CylinderGeometry(.03, .03, .34, 10), metal, 0, .25, 0); for (let k = 0; k < 5; k++) { const a = k * 1.2566, b = box(c, .05, .035, .30, black, Math.sin(a) * .15, .09, Math.cos(a) * .15); b.rotation.y = a; add(c, new THREE.SphereGeometry(.03, 10, 8), black, Math.sin(a) * .29, .035, Math.cos(a) * .29) }
  });
  // Lichterkette
  const bulbs = [], strand = (a, b, sag, n) => { const pts = []; for (let i = 0; i <= n; i++) { const u = i / n, p = a.clone().lerp(b, u); p.y -= Math.sin(Math.PI * u) * sag; pts.push(p); if (i && i < n) bulbs.push(p.clone().add(V3(0, -.07, 0))) } add(scene, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 3, .008, 5), black).castShadow = false };
  for (const [z, s] of [[-3.5, .5], [-.4, .55], [2.8, .5]]) { strand(V3(-8.8, 4.4, z), V3(-2.9, 4.4, z), s, 11); strand(V3(-2.9, 4.4, z), V3(2.9, 4.4, z), s, 11); strand(V3(2.9, 4.4, z), V3(8.8, 4.4, z), s, 11) }
  const bm = glowM(0xffb060, 9), bi = new THREE.InstancedMesh(new THREE.SphereGeometry(.036, 12, 10), bm, bulbs.length); bulbs.forEach((p, i) => bi.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z))); bi.frustumCulled = false; scene.add(bi);
  for (const x of [-3, 3]) { const l = new THREE.PointLight(0xffa860, 0, 11, 1.6); l.position.set(x, 3.6, .6); scene.add(l); lights.push({ l, k: 9 }) }
  // Fass mit Steckdosenleiste, alle Dosen bis auf die mittlere belegt
  const br = new THREE.Group(); scene.add(br); casters.push(br); { const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14; pts.push(new THREE.Vector2(.27 + Math.sin(Math.PI * u) * .055, u * .84)) } const wb = woodMat(pf, 1, Math.PI / 2, { color: 0xc98f5e }); wb.map.repeat.set(1, 3); wb.normalMap.repeat.set(1, 3); wb.roughnessMap.repeat.set(1, 3); add(br, new THREE.LatheGeometry(pts, 48), wb); add(br, new THREE.CylinderGeometry(.262, .262, .02, 48), tw, 0, .835, 0); for (const y of [.1, .28, .58, .76]) { const rr = .27 + Math.sin(Math.PI * y / .84) * .055; add(br, new THREE.CylinderGeometry(rr + .006, rr + .006, .045, 48, 1, true), std({ color: 0x5a5450, metalness: .85, roughness: .5, side: THREE.DoubleSide }), 0, y, 0) } }
  const white = std({ color: 0xe9e4d8, roughness: .35 }), dark = std({ color: 0x1a1a1c, roughness: .5 }), pin = std({ color: 0xd8c48a, metalness: 1, roughness: .25 }), SY = .845;
  box(br, .46, .045, .062, white, 0, SY + .022, .04); const led = box(br, .018, .006, .012, glowM(0xff4a1c, 7), .213, SY + .047, .04); led.castShadow = false;
  const plug = (mat) => { const g = new THREE.Group(); add(g, new THREE.CylinderGeometry(.0185, .0195, .030, 24), mat, 0, .017, 0); add(g, new THREE.CylinderGeometry(.009, .0165, .022, 20), mat, 0, .043, 0); return g };
  const cable = (pts, mat, r = .0045) => { const m = add(scene, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 420, r, 8), mat); return m };
  [-.17, -.085, 0, .085, .17].forEach((x, i) => { const s = add(br, new THREE.CylinderGeometry(.0225, .0225, .004, 28), white, x, SY + .046, .04); const h = add(br, new THREE.CylinderGeometry(.0195, .0195, .0045, 28), dark, x, SY + .0462, .04); for (const dx of [-.0095, .0095]) add(br, new THREE.CylinderGeometry(.003, .003, .006, 10), pin, x + dx, SY + .0462, .04).castShadow = false;
    if (i !== 2) { const pm = i % 2 ? dark : white, p = plug(pm); p.position.set(x, SY + .046, .04); br.add(p); const s = Math.sign(x), z1 = i % 2 ? .30 : -.26; cable([V3(x, SY + .10, .04), V3(x, SY + .15, .04 + (z1 > 0 ? .03 : -.03)), V3(x + s * .09, SY + .10, z1 * .6), V3(x + s * .15, SY - .1, z1 * 1.25), V3(x + s * .17, .3, z1 * 1.35), V3(x + s * .3, .012, z1 * 1.8), V3(x + s * 1.3, .010, z1 * 2 - .5), V3(x + s * 2.4, .010, -2.2), V3(x + s * 2.6, .01, -4.2)], pm) } });
  // Netzwerk- und Stromkabel auf dem Boden, Kisten, Pizza
  for (let i = 0; i < 7; i++) { const p = []; let x = -5 + i * 1.6, z = -3.9; for (let k = 0; k < 7; k++) { p.push(V3(x, .009, z)); x += (R() - .5) * 1.5; z += .6 + R() * .5 } cable(p, std({ color: [0x2b6fd0, 0x222326, 0xd8c23a, 0x222326, 0xc23a2a][i % 5], roughness: .5 }), .0055) }
  const crate = std({ color: 0x8a2018, roughness: .5 }); for (const [x, z, n] of [[-6.2, -1.6, 3], [-5.6, -1.7, 2], [6.0, -1.2, 3], [6.6, -1.3, 1]]) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = R() - .5; scene.add(g); casters.push(g); for (let k = 0; k < n; k++) { box(g, .5, .27, .36, crate, 0, .14 + k * .29, 0); for (let j = 0; j < 12; j++) add(g, new THREE.CylinderGeometry(.012, .028, .08, 8), glass, -.18 + (j % 4) * .12, .32 + k * .29, -.11 + (j / 4 | 0) * .11) } }
  // Staub im Licht
scene.add(makeDust(R));

  const hemi = new THREE.HemisphereLight(0xffc89a, 0x3a2416, 1); scene.add(hemi); const fill = new THREE.PointLight(0xffc592, 0, 9, 1.5); fill.position.set(0, 2.2, 1.9); scene.add(fill);
  return { chairs, SOCK: V3(0, SY + .046, .04), makePlug: mat => { const g = plug(mat); for (const dx of [-.0095, .0095]) add(g, new THREE.CylinderGeometry(.0024, .0024, .019, 10), pin, dx, -.007, 0); scene.add(g); return g }, white, dark, update(t, o = {}) {
    const p = power(t); live.forEach(l => l.m.color.copy(l.c).multiplyScalar(l.m === bm ? l.k * p + .03 : l.k * p + .012)); lights.forEach(l => l.l.intensity = l.k * p);
    scene.environmentIntensity = lerp(.10, .16, p); hemi.intensity = lerp(.16, .30, p); fill.intensity = o.fill ?? .9 } };
}

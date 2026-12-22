// Folge 1 "Kennenlernen": Michi und Thorsten greifen auf der LAN nach der letzten freien Steckdose, und es funkt
import * as THREE from 'three';
import { V3, cl, lerp, sm, eio, eOut, rng } from '../util.js';
import { loadAssets, makeChar } from '../chars.js';
import { applyPose, fwdOf } from '../anim.js';
import { blendP } from '../motion.js';
import { makeStage, caption } from '../kino/stage.js';
import { makeCouple, dress, grip, hold, holdAt, place, pinchAt } from '../kino/cast.js';
import { gait, deskPose } from '../kino/moves.js';
import { buildHall, SEATS, CZ } from './hall.js';
import { TL, CUTS, power } from './time.js';

const SUN = V3(-.35, .27, -1).normalize();
let hall, cast, mates, fx, plugs;
let FX = .50;                                   // Standplatz links/rechts vom Fass
function cam(t) {
  if (t < TL.hands) { const u = t / TL.hands, e = sm(u); return { pos: V3(lerp(-1.5, .15, e), lerp(2.3, 1.55, e), lerp(6.3, 4.1, e)), tgt: V3(lerp(-.2, 0, e), lerp(1.35, 1.12, e), -1), fov: 38, foc: lerp(6.0, 4.1, e), ap: 7, exp: 1.05 } }
  if (t < TL.faces) { const u = (t - TL.hands) / (TL.faces - TL.hands), sh = t > TL.touch ? Math.exp(-(t - TL.touch) * 3) * .006 : 0; return { pos: V3(lerp(.10, -.03, u) + Math.sin(t * 90) * sh, lerp(1.17, 1.12, u) + Math.sin(t * 77) * sh, lerp(.72, .58, u)), tgt: V3(0, lerp(.925, .945, u), .03), fov: 34, foc: lerp(.70, .56, u), ap: 9, exp: 1.0 } }
  if (t < TL.crowd) { const u = (t - TL.faces) / (TL.crowd - TL.faces), e = sm(u); return { pos: V3(lerp(-.30, .16, e), lerp(1.56, 1.60, e), lerp(2.35, 1.85, e)), tgt: V3(0, lerp(1.50, 1.56, e), 0), fov: 31, foc: lerp(2.35, 1.86, e), ap: 14, exp: 1.25 } }
  if (t < TL.end) { const u = (t - TL.crowd) / (TL.end - TL.crowd); return { pos: V3(lerp(.25, .0, u), 1.55, lerp(.75, .45, u)), tgt: V3(0, 1.12, -3.3), fov: 56, foc: 3.9, ap: 5, exp: 1.3 } }
  const u = (t - TL.end) / (TL.dur - TL.end), e = sm(u); return { pos: V3(lerp(1.0, .3, e), lerp(1.0, 1.35, e), lerp(3.1, 4.9, e)), tgt: V3(0, lerp(1.25, 1.22, e), -.5), fov: 36, foc: lerp(3.1, 4.9, e), ap: 8, exp: 1.2 };
}
// Lage der Hand an der Dose: s = -1 Michi (kommt von links), +1 Thorsten
function reachT(t, s) { return sm((t - (s < 0 ? 2.95 : 3.05)) / 1.55) }
function person(o, t) {
  FX = t < TL.faces ? .50 : .40; const s = o.s, yaw = -s * Math.PI / 2, arr = s < 0 ? 3.0 : 3.15, u = arr - t, d = u <= 0 ? 0 : 1.12 * (u < .8 ? u * u / 1.6 : u - .4), amp = cl(u / .7);
  const pos = V3(s * (FX + d), 0, .02 + d * .06), P = gait({ pos, yaw, dist: -d, amp, ph: s < 0 ? .1 : .45, t });
  const k = reachT(t, s), near = s < 0 ? 'R' : 'L', far = s < 0 ? 'L' : 'R', back = t > TL.touch ? Math.exp(-(t - TL.touch) * 5) * Math.sin((t - TL.touch) * 40) * .012 : 0;
  // Greifen, Zucken beim Funken, danach halten sich die Hände
  const link = t < TL.faces ? 0 : 1, hy = lerp(1.03, 1.0, k) + .03 * (1 - k), goal = V3(s * lerp(lerp(.16, .088, sm((t - 4.0) / .55)), .040, 0) + back * s, 1.035 + (s > 0 ? .012 : 0), .04 + (s > 0 ? .012 : -.004));
  const J = V3(0, 1.06 + Math.sin(t * 1.5) * .004, .06); P['hand' + near] = link ? holdAt(J, s) : P['hand' + near].clone().lerp(V3(s * .42, 1.12, .12), sm(k * 1.6) * (1 - k)).lerp(goal, k); P['elbow' + near] = P['elbow' + near].clone().lerp(V3(s * .62, .75, .42), k);
  const plugIn = t < TL.hands + .3; P['curl' + near] = .5;
  P.spine = [P.spine[0] + k * lerp(.26, .22, link), P.spine[1] + s * k * -.22 * (1 - link), 0];
  P['hand' + far] = P['hand' + far].clone().lerp(V3(s * .50, .88, -.22), k * .8);
  // Blick: erst auf die Dose, dann langsam zueinander hoch
  const look = sm((t - TL.faces - (s < 0 ? .35 : .75)) / 1.3), other = V3(-s * .5, s < 0 ? 1.66 : 1.63, .04), low = V3(0, .95, .04), shock = sm((t - TL.touch) / .1) * (1 - sm((t - TL.touch - .5) / .5));
  P.lookAt = low.lerp(other, look); P.lookMax = lerp(.25, .75, Math.max(k, 0)); if (k < .02) P.lookAt = null; P.neck = [P.neck[0] - shock * .12, P.neck[1], look * s * .05];
  const tilt = sm((t - 7.6) / 1.2) * .10; P.head = [P.head[0], P.head[1], s * tilt];
  const NS = near === 'R' ? 'Right' : 'Left', PL = V3(-s * .35, -1, 0).normalize();
  const pose = () => { applyPose(o.ch, P); if (link) hold(o.ch, NS, s); else grip(o.ch, NS, V3(0, -.9, .2).addScaledVector(fwdOf(yaw), .3).lerp(V3(-s * .55, -.80, -.22), k), V3(0, 0, -1).lerp(V3(-s * .80, -.55, .10), k), [.55, .85, .55], .95, -.02) };
  if (link || k < .02) pose(); else { const at = V3(s * lerp(lerp(.16, .052, sm((t - 4.0) / .55)), .052, 0) + back * s, 1.050 + .10 * (1 - sm((t - 4.0) / .55)), .06); pose(); const p0 = pinchAt(o.ch, NS); place(o.ch, NS, P, p0.lerp(at, k), pose) }
  grip(o.ch, far === 'R' ? 'Right' : 'Left', V3(0, -.95, .0).addScaledVector(fwdOf(yaw), .3), V3(0, 0, 1), .34, .25);
}
const smile = (ch, v) => ch.root.traverse(m => { if (m.morphTargetDictionary && 'mouthSmile' in m.morphTargetDictionary) m.morphTargetInfluences[m.morphTargetDictionary.mouthSmile] = v });

// Stecker mit Kabel in der Hand
function makeCord(mat) { const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.castShadow = true; m.frustumCulled = false; return m }
const _q = new THREE.Quaternion();
function cords(t) {
  [cast.michi, cast.thor].forEach((ch, i) => { const s = i ? 1 : -1, sd = s < 0 ? 'Right' : 'Left', h = ch.b[sd + 'Hand'].getWorldPosition(V3()), p = pinchAt(ch, sd).addScaledVector(V3(-s * .35, -1, 0).normalize(), -.030), k = reachT(t, s), pl = plugs[i];
    const vis = t < TL.faces; pl.g.visible = pl.c.visible = vis; if (!vis) return; const tip = V3(-s * .35, -1, 0).normalize(); pl.g.position.copy(p).addScaledVector(tip, .064); pl.g.quaternion.setFromUnitVectors(V3(0, -1, 0), tip);
    const top = p.clone().addScaledVector(tip, -.03); pl.c.geometry.dispose(); pl.c.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([top, top.clone().add(V3(s * .05, .05, .01)), top.clone().add(V3(s * .16, .0, .05)), top.clone().add(V3(s * .24, -.30, .10)), V3(top.x + s * .30, .25, top.z + .14), V3(top.x + s * .55, .012, top.z + .2), V3(s * 2.6, .01, .5), V3(s * 5, .01, -.4)], false, 'centripetal'), 300, .0045, 8) });
}
// Funken
function makeSparks(scene) {
  const N = 90, R = rng(77), geo = new THREE.BoxGeometry(.0016, .0016, 1), m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(16, 8.5, 3) }), N); m.frustumCulled = false; scene.add(m);
  const pr = [...Array(N)].map((_, i) => { const a = R() * 6.283, e = R() * 1.5 - .15; return { t0: TL.touch + (i < 26 ? R() * .08 : i < 48 ? .22 + R() * .08 : .43 + R() * .10), v: V3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).multiplyScalar(.5 + R() * 1.5), life: .25 + R() * .55 } });
  const l = new THREE.PointLight(0xbfd8ff, 0, 5, 1.7); l.position.set(0, 1.03, .12); scene.add(l); const arc = [...Array(4)].map(() => { const a = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 8, 15) })); a.frustumCulled = false; scene.add(a); return a });
  const M = new THREE.Matrix4(), S = V3(), Z = V3(0, 0, 1), O = V3(0, .985, .05);
  return t => { let on = 0; pr.forEach((p, i) => { const d = t - p.t0, k = d / p.life; if (d < 0 || k > 1) { M.makeScale(0, 0, 0) } else { on = 1; const v = p.v.clone().add(V3(0, -4.5 * d, 0)), pos = O.clone().addScaledVector(p.v, d).add(V3(0, -2.25 * d * d, 0)); if (pos.y < .9 && Math.hypot(pos.x, pos.z) < .27) pos.y = .9; const w = 1 - k; S.set(w, w, Math.min(.03, v.length() * .012)); M.compose(pos, _q.setFromUnitVectors(Z, v.normalize()), S) } m.setMatrixAt(i, M) }); m.instanceMatrix.needsUpdate = true; m.visible = !!on;
    const e = t - TL.touch, z = e >= 0 && t < TL.fuse + .08 ? Math.max(Math.exp(-e * 14), Math.exp(-Math.abs(t - TL.touch - .24) * 26) * .8, Math.exp(-Math.abs(t - TL.fuse + .02) * 22) * 1.3) : 0; l.intensity = z * 1.3;
    arc.forEach((a, i) => { a.visible = z > .18; if (!a.visible) return; const r = rng(1 + i * 91 + (Math.floor(t * 60) * 7919) % 99991), A = V3(-.055, 1.0, .06), B = V3(i < 2 ? .055 : 0, i < 2 ? 1.0 : .90, .05), pts = []; for (let k = 0; k <= 9; k++) { const u = k / 9, p = A.clone().lerp(B, u), w = Math.sin(Math.PI * u) * .035; pts.push(p.add(V3((r() - .5) * w, (r() - .5) * w + w * .5, (r() - .5) * w))) } a.geometry.dispose(); a.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .0011, 5) }) };
}
const stage = makeStage({ dur: TL.dur, cuts: CUTS, cam, sunDir: SUN, sunCol: [5.6, 2.75, 1.12], sunR: 9.5, center: V3(0, 1.5, -1), fog: .050, fogAmb: [.030, .021, .018], bloom: .30, bloomT: 1.5,
  overlay: (x, W, H, t) => caption(x, W, H, t, TL.text, 'Folge 1: Es hat gefunkt.'),
  update(t, camera, st) {
    st.fog.uFog.value = t < TL.hands ? .034 : t < TL.faces ? .02 : t < TL.crowd ? .020 : t < TL.end ? .013 : .030;
    hall.update(t, { fill: t < TL.hands ? .7 : t < TL.faces ? .35 : t < TL.crowd ? 1.5 : t < TL.end ? 4.5 : 1.0 });
    person(cast.S[0], t); person(cast.S[1], t); smile(cast.michi, lerp(0, .75, sm((t - 7.0) / 1.4))); smile(cast.thor, lerp(0, .65, sm((t - 7.3) / 1.4))); cords(t); fx(t); cast.michi.root.visible = cast.thor.root.visible = t < TL.crowd || t >= TL.end;
    mates.forEach((m, i) => { const d = TL.crowd + .15 + i * .13, spin = eio((t - d) / .9), up = sm((t - d - .35) / .5) * (1 - .35 * sm((t - 13) / .8)), yaw = Math.PI * (1 - spin) * (i % 2 ? 1 : -1), pos = V3(m.x, 0, CZ); hall.chairs[m.id].rotation.y = yaw; const P = deskPose({ pos, yaw, t, seed: i * 1.7, up }); if (spin > .5) { P.lookAt = V3(0, 1.4, .1); P.lookMax = .7 } P.head = [P.head[0], P.head[1] + up * Math.sin(t * 5 + i) * .22, 0]; applyPose(m.ch, P) });
  } });
(async () => {
  hall = buildHall(stage); await loadAssets(); cast = makeCouple(stage.scene, SUN.toArray()); cast.S = [{ ch: cast.michi, s: -1 }, { ch: cast.thor, s: 1 }];
  const none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true; const OUT = { loises: [0x3c4a34, 0x2c2d33], rupp: [0x5a2a26, 0x33343a], xari: [0x26282e, 0x3a3d46], lugga: [0x8a7a58, 0x2b3242] };
  mates = SEATS.map(([id, x]) => { const ch = makeChar(id, { outfit: 'natur', long: true, decal: none, shoe: 0x2a2a2c, top: OUT[id][0], pants: OUT[id][1], trim: OUT[id][0], cap: id === 'xari', body: { bulk: id === 'rupp' ? 1.1 : .98, belly: id === 'rupp' ? .5 : 0 } }); dress(ch, SUN.toArray()); stage.scene.add(ch.root); return { id, x, ch } });
  plugs = [hall.white, hall.dark].map(mt => { const c = makeCord(mt); stage.scene.add(c); return { g: hall.makePlug(mt), c } }); fx = makeSparks(stage.scene);
  stage.casters.push(cast.michi.root, cast.thor.root, ...mates.map(m => m.ch.root)); window.KCR_READY = 1;
})().catch(e => console.error('INIT', e.stack || e));

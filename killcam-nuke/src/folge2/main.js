// Folge 2 "Spaghetti": ein Teller, zwei Gabeln, eine sehr lange Spaghetti
import * as THREE from 'three';
import { V3, cl, lerp, sm, eio, eOut } from '../util.js';
import { loadAssets, makeChar } from '../chars.js';
import { applyPose, quatYPR, fwdOf } from '../anim.js';
import { makeStage, caption } from '../kino/stage.js';
import { makeCouple, dress, grip, hold, holdAt, place, smile, mouthOpen, mouthW } from '../kino/cast.js';
import { gait, deskPose } from '../kino/moves.js';
import { std, add, box } from '../kino/sets.js';
import { buildHof, TH } from './hof.js';
import { TL, CUTS } from './time.js';

const SUN = V3(-.03, .072, -1).normalize(), YM = 1.085;       // Höhe der Lippen beim Kuss
let hof, cast, S, band, strand;
function cam(t) {
  if (t < TL.plate) { const e = sm(t / TL.plate); return { pos: V3(lerp(.75, .15, e), lerp(1.75, 1.32, e), lerp(4.6, 3.0, e)), tgt: V3(0, lerp(1.45, 1.12, e), -.6), fov: 38, foc: lerp(4.7, 3.0, e), ap: 8, exp: 1.1 } }
  if (t < TL.faces) { const u = (t - TL.plate) / (TL.faces - TL.plate), e = sm(u); return { pos: V3(lerp(-.10, .04, u), lerp(1.05, .99, e), lerp(.50, .56, u)), tgt: V3(0, lerp(TH + .045, TH + .105, e), 0), fov: 30, foc: lerp(.55, .56, u), ap: 9, exp: .95 } }
  if (t < TL.close) { const u = (t - TL.faces) / (TL.close - TL.faces), e = sm(u); return { pos: V3(lerp(.22, -.05, e), lerp(1.13, 1.07, e), lerp(1.80, 1.25, e)), tgt: V3(0, lerp(1.06, 1.075, e), 0), fov: 32, foc: lerp(1.80, 1.25, e), ap: 13, exp: 1.12 } }
  if (t < TL.wide) { const u = (t - TL.close) / (TL.wide - TL.close), e = sm(u); return { pos: V3(lerp(.05, -.015, e), lerp(1.05, 1.035, e), lerp(.86, .72, e)), tgt: V3(0, lerp(1.085, 1.10, e), 0), fov: 30, foc: lerp(.86, .72, e), ap: 15, exp: 1.1 } }
  const u = (t - TL.wide) / (TL.dur - TL.wide), e = eOut(u); return { pos: V3(lerp(-.2, .1, e), lerp(1.25, 1.65, e), lerp(2.7, 4.5, e)), tgt: V3(0, lerp(1.12, 1.45, e), -.5), fov: 38, foc: lerp(2.7, 4.5, e), ap: 8, exp: 1.12 };
}
// halber Abstand der Lippen und Länge der gemeinsamen Spaghetti
const gap = t => t < TL.faces - .2 ? .47 : t < TL.close ? lerp(.30, .150, sm((t - TL.faces) / (TL.close - TL.faces)) ) : t < TL.wide ? lerp(.150, .0045, eio((t - TL.close) / (TL.kiss - TL.close))) - .0025 * sm((t - TL.kiss) / .3) : lerp(.03, .10, sm((t - TL.wide) / 1.6));
const len = t => { const g = gap(t) * 2; return g + lerp(.50, .05, cl((t - TL.faces) / (TL.close - TL.faces))) * (1 - .10 * Math.max(0, Math.sin(t * 9))) * (t > TL.close ? 1 - sm((t - TL.close) / 1.2) : 1) };

function makeFork(mat) { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const c = new THREE.CatmullRomCurve3([V3((i - 1.5) * .0052, 0, 0), V3((i - 1.5) * .0056, .018, -.0035), V3((i - 1.5) * .0052, .038, -.002), V3((i - 1.5) * .003, .052, 0)]); add(g, new THREE.TubeGeometry(c, 14, .0011, 6), mat) } const h = new THREE.CatmullRomCurve3([V3(0, .046, 0), V3(0, .075, .003), V3(0, .13, .001), V3(0, .195, .004)]); const m = add(g, new THREE.TubeGeometry(h, 24, .0032, 8), mat); m.scale.x = 1.5; const e = add(g, new THREE.SphereGeometry(.006, 12, 8), mat, 0, .195, .004); e.scale.set(1, 2.2, .5); return g }
const Y = V3(0, 1, 0);
function person(o, t) {
  const s = o.s, yaw = -s * Math.PI / 2, near = s < 0 ? 'R' : 'L', far = s < 0 ? 'L' : 'R', N = { R: 'Right', L: 'Left' }, br = Math.sin(t * 1.5 + s) * .006, pic = t < TL.faces, g = gap(t), kiss = sm((t - 10.2) / .7) * (1 - sm((t - TL.wide) / .4));
  const hip = V3(s * .615, .555, 0), at = (f, y, z) => V3(s * (.615 - f), y, z), roll = .42 * sm((t - TL.close - .1) / 1.2) * (t > TL.wide ? .35 : 1);
  // Gabelspitze: drehen im Teller, dann mit der Nudel hochziehen
  const lift = sm((t - TL.lift - (s > 0 ? .12 : 0)) / 1.1), tw = t * 7.5 + s, tip = V3(s * lerp(.050, .105, lift), TH + lerp(.052, .150, lift), .035), wob = (1 - lift) * .006; tip.x += Math.cos(tw) * wob; tip.z += Math.sin(tw) * wob;
  const fd = V3(s * .62, .66, .34).normalize(), hd = V3(-s * .80, -.30, -.42).normalize();
  const base = lean => ({ hip, q: quatYPR(yaw, lean * .50, 0), spine: [.04 + lean * .62 + br, 0, 0], neck: [-lean * .30, 0, 0], head: [-lean * .25, 0, 0], footL: at(.30, .1, s * .11), footR: at(.24, .1, -s * .11), toeL: fwdOf(yaw).add(V3(0, -.3, 0)), toeR: fwdOf(yaw).add(V3(0, -.3, 0)), kneeL: at(.6, .9, s * .14), kneeR: at(.6, .9, -s * .14), curlL: .4, curlR: .4 });
  const build = lean => { const P = base(lean); P['hand' + far] = pic ? V3(s * .30, TH + .045, -.17) : holdAt(V3(0, TH + .052, -.15), s, -1); P['elbow' + far] = pic ? V3(s * .6, .62, -.5) : V3(s * .70, TH + .04, -.50); P['hand' + near] = pic ? tip.clone().addScaledVector(fd, .150).addScaledVector(hd, -.090).add(V3(0, .022, 0)) : t > TL.close && t < TL.wide ? V3(s * .52, .64, .22) : V3(s * .30, TH + .045, .20); P['elbow' + near] = V3(s * .75, .70, .62);
    P.lookAt = pic ? V3(0, lerp(TH + .05, 1.12, sm((t - 1.2) / .8) * (1 - sm((t - 2.7) / .5))), 0) : V3(-s * 50, .2, 0); P.lookMax = 1.3; return P };
  let P, a = 0, b = 1.6; const put = l => { P = build(l); applyPose(o.ch, P); const hb = o.ch.b.Head; if (roll) { hb.rotateZ(roll); hb.updateMatrixWorld(true) } return mouthW(o.ch) };
  if (pic) { const ln = .22 + .05 * Math.sin(t * .9 + s); P = build(ln); place(o.ch, N[near], P, tip.clone().addScaledVector(fd, .150), () => { applyPose(o.ch, P); grip(o.ch, N[near], hd, V3(-s * .30, -.60, -.70), [.75, .95, .55], .85, -.02) }) } else for (let i = 0; i < 13; i++) { const m = (a + b) / 2, x = put(m).x * s; if (x > g) a = m; else b = m }
  // Lippen genau auf Kusshöhe: kleine Höhenkorrektur über die Hüfte
  if (!pic) { const m = mouthW(o.ch), dy = YM - m.y, dz = -m.z; o.ch.root.position.y += dy * .999; o.ch.root.position.z += dz; o.ch.root.updateMatrixWorld(true) }
  smile(o.ch, lerp(.45, .75, sm((t - TL.wide) / .4)) * (1 - kiss) * (t > TL.faces && t < TL.wide ? .4 : 1)); mouthOpen(o.ch, t > TL.faces && t < TL.kiss - .4 ? .10 + .06 * Math.max(0, Math.sin(t * 9)) : 0);
  if (pic) { o.fork.visible = true; o.fork.position.copy(tip); o.fork.quaternion.setFromUnitVectors(Y, fd).multiply(new THREE.Quaternion().setFromAxisAngle(Y, tw)) }
  else { grip(o.ch, N[near], V3(-s * .9, -.12, .1), V3(0, -1, 0), .30, .25); o.fork.position.set(s * .30, TH + .008, .275); o.fork.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, 0, s * 1.35, 'YXZ')) }
  if (pic) grip(o.ch, N[far], V3(-s * .95, -.10, 0), V3(0, -1, 0), .28, .3); else hold(o.ch, N[far], s, -1); o.ch.lid = .97 * kiss; o.tip = tip;
}
function strandAt(t) {
  let a, b, L; if (t < TL.lift) { strand.visible = false; return } if (t < TL.faces) { a = S[0].tip.clone().add(V3(0, .004, 0)); b = S[1].tip.clone().add(V3(0, .004, 0)); L = a.distanceTo(b) + lerp(.10, .012, sm((t - TL.lift) / 1.2)) } else { a = mouthW(cast.michi); b = mouthW(cast.thor); a.x += -.012; b.x += .012; L = len(t) + .024 }
  strand.visible = t < TL.kiss - .12; if (!strand.visible) return; const d = a.distanceTo(b), sag = Math.min(Math.sqrt(Math.max(0, 3 / 8 * d * (L - d))), .245), pts = [], w = t > TL.faces ? .10 : .02; for (let i = 0; i <= 24; i++) { const u = i / 24, p = a.clone().lerp(b, u), k = 4 * u * (1 - u); p.y -= sag * k; p.z += Math.sin(t * 6) * sag * k * w; p.x += Math.sin(u * 9 + t * 11) * .002 * k; pts.push(p) }
  strand.geometry.dispose(); strand.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, t < TL.faces ? .0021 : .0031, 8);
}
function buildBand(scene) {
  const none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true; const mk = (id, top, pants, body) => { const ch = makeChar(id, { outfit: 'natur', long: true, decal: none, shoe: 0x1c1a18, top, pants, trim: top, body }); dress(ch, SUN.toArray()); scene.add(ch.root); smile(ch, .7); return ch };
  const lo = mk('loises', 0x7a1d1f, 0x24252b, { bulk: .98 }), ru = mk('rupp', 0xe8e2d6, 0x35363c, { bulk: 1.1, belly: .5 });
  // Akkordeon
  const red = std({ color: 0x9c1418, roughness: .25 }), cream = std({ color: 0xeee4cf, roughness: .4 }), dark = std({ color: 0x17161a, roughness: .7 }), ac = new THREE.Group(), l = new THREE.Group(), r = new THREE.Group(), folds = []; ac.add(l, r); scene.add(ac); box(l, .075, .36, .17, red, 0, 0, 0); box(r, .075, .36, .17, red, 0, 0, 0); for (let i = 0; i < 13; i++) box(r, .02, .022, .05, cream, -.03, -.15 + i * .025, .10); for (let i = 0; i < 24; i++) add(l, new THREE.SphereGeometry(.005, 8, 6), cream, .03, -.13 + (i / 4 | 0) * .05, .088 - (i % 4) * .016); for (let i = 0; i < 12; i++) folds.push(box(ac, .012, .34, .155, i % 2 ? dark : red, 0, 0, 0));
  // Kochmütze, Schürze, Kochlöffel
  const w = std({ color: 0xf4f0e8, roughness: .85 }), hat = new THREE.Group(); add(hat, new THREE.CylinderGeometry(.098, .094, .08, 32), w, 0, .04, 0); for (let i = 0; i < 9; i++) { const a = i * .7; add(hat, new THREE.SphereGeometry(.058, 20, 16), w, Math.cos(a) * .065, .115 + (i % 2) * .012, Math.sin(a) * .065) } add(hat, new THREE.SphereGeometry(.085, 20, 16), w, 0, .13, 0); hat.position.set(0, .150, -.005); hat.rotation.x = -.08; ru.b.Head.add(hat); const spoon = new THREE.Group(), wd = std({ color: 0xa8743c, roughness: .8 }); add(spoon, new THREE.CylinderGeometry(.007, .008, .34, 10), wd, 0, 0, 0); add(spoon, new THREE.SphereGeometry(.03, 16, 12), wd, 0, .19, 0).scale.set(1, 1.3, .35); scene.add(spoon);
  return t => {
    const beat = Math.sin(t * Math.PI * 1.5), sw = Math.sin(t * Math.PI * .75) * .05, by = .62; let P = gait({ pos: V3(-2.15, 0, -1.55), yaw: .80, dist: 0, amp: 0, t }); P.q = quatYPR(.80, .02, sw); P.spine = [.02, 0, -sw * 1.5]; P.head = [.02 + beat * .05, .1, sw * 2]; const wd2 = .26 + .10 * Math.sin(t * Math.PI * .75), c = P.at(0, .26, .27), q = quatYPR(.80, -.12, sw);
    P.handL = P.at(wd2 / 2 + .05, .20, .30); P.handR = P.at(-wd2 / 2 - .05, .22, .34); P.elbowL = P.at(.7, .05, -.1); P.elbowR = P.at(-.7, .05, -.1); applyPose(lo, P); grip(lo, 'Left', P.f.clone().multiplyScalar(.8).add(V3(0, .4, 0)), P.r.clone(), .5, .3); grip(lo, 'Right', P.f.clone().multiplyScalar(.6).add(V3(0, -.5, 0)), P.r.clone().multiplyScalar(-1), .5 + beat * .1, .3); ac.position.copy(c); ac.quaternion.copy(q); l.position.x = wd2 / 2; r.position.x = -wd2 / 2; l.rotation.z = -.10; r.rotation.z = .10; folds.forEach((f, i) => { const u = (i + .5) / 12 - .5; f.position.set(u * (wd2 - .07), Math.abs(u) * -.02 + .01, 0); f.rotation.z = -u * .22; f.scale.x = wd2 / .26 * 1.5 });
    P = gait({ pos: V3(2.25, 0, -1.6), yaw: -.85, dist: 0, amp: 0, t: t + 2 }); P.q = quatYPR(-.85, .02, -sw * .8); P.head = [.02, 0, -sw * 2]; const joy = sm((t - TL.kiss - .2) / .5); P.handL = P.at(.10, .20, .24).lerp(P.at(.44, .50 + beat * .04, .26), joy); P.handR = P.at(-.30, .34 + beat * .05, .32).lerp(P.at(-.44, .54 - beat * .04, .26), joy); P.elbowL = P.at(.65, -.1, 0).lerp(P.at(.8, -.25, 0), joy); P.elbowR = P.at(-.65, -.1, 0).lerp(P.at(-.8, -.25, 0), joy); applyPose(ru, P); grip(ru, 'Right', V3(0, .5, 0).add(P.f), P.r.clone().multiplyScalar(.6).add(V3(0, .1, 0)).multiplyScalar(-1), 1.3, .9); const hp = ru.fingers.RightMiddle[0].getWorldPosition(V3()); spoon.position.copy(hp).add(V3(0, .10, 0)).addScaledVector(P.f, .022).addScaledVector(P.r, -.022); spoon.quaternion.setFromUnitVectors(Y, V3(0, 1, 0).addScaledVector(P.f, .25).normalize());
  };
}
const stage = makeStage({ dur: TL.dur, cuts: CUTS, cam, sunDir: SUN, sunCol: [5.2, 2.5, 1.0], sunR: 6.5, center: V3(0, 1.4, -.8), phase: .34, hi: 7, fogAmb: [.020, .014, .015], bloom: .20, bloomT: 1.6,
  overlay: (x, W, H, t) => caption(x, W, H, t, TL.text, 'Folge 2: Nudel gut, alles gut.'),
  update(t, camera, st) { st.fog.uFog.value = t < TL.plate ? .020 : t < TL.faces ? .006 : t < TL.wide ? .009 : .018; hof.update(t, { petals: t > TL.close, fill: t < TL.plate ? 1.6 : t < TL.faces ? .8 : t < TL.wide ? 1.1 : 1.8 }); S.forEach(o => person(o, t)); strandAt(t); band(t) } });
(async () => {
  hof = buildHof(stage); await loadAssets(); cast = makeCouple(stage.scene, SUN.toArray()); S = [{ ch: cast.michi, s: -1 }, { ch: cast.thor, s: 1 }]; S.forEach(o => { o.fork = makeFork(hof.metal); stage.scene.add(o.fork) });
  strand = new THREE.Mesh(new THREE.BufferGeometry(), std({ color: 0xe08a34, roughness: .28, emissive: 0x3a1402, emissiveIntensity: .4 })); strand.castShadow = true; strand.frustumCulled = false; stage.scene.add(strand); band = buildBand(stage.scene); stage.casters.push(cast.michi.root, cast.thor.root); window.KCR_READY = 1; window.CAST = cast;
})().catch(e => console.error('INIT', e.stack || e));

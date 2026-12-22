// Choreografie: erst Deathmatch, dann fährt die Stange aus, Thorsten tanzt, alle machen Party
import * as THREE from 'three';
import { V3, cl, lerp, sm, eio, eOut, eIn, rng } from '../util.js';
import { makeChar, FACE_IDS } from '../chars.js';
import { makeGun } from '../guns.js';
import { applyPose, fwdOf, rightOf, quatYPR, standLegs } from '../anim.js';
import { shooterPose, blendP, loc } from '../motion.js';
import { makeTracers, makeFlashes } from '../fx.js';
import { TL, danceT } from './time.js';

const OUT = {
  michi: { top: 0x1f2d44, pants: 0x232830, vest: 0x1b1f24, gloves: 0x111214 }, loises: { top: 0x3a4430, pants: 0x2a2d25, vest: 0x2a2f22, gloves: 0x111214 }, xari: { top: 0x1a1a1c, pants: 0x202226, vest: 0x15161a, cap: true, gloves: 0x111214, body: { bulk: 1.08 } },
  lugga: { top: 0x4a4e52, pants: 0x2b2e33, vest: 0x2d3034, gloves: 0x111214, body: { bulk: .93 } }, rupp: { top: 0x3b2a2a, pants: 0x25272b, vest: 0x1d1e21, gloves: 0x111214, body: { bulk: 1.12, belly: .6 } }, thorsten: { outfit: 'kit', shoe: 0x0e0e10, top: 0xbdbbb4, pants: 0xbdbbb4, sock: 0x5a0f14, trim: 0x4a0a10, body: { belly: .5 } },
};
export const FIGHTERS = ['michi', 'loises', 'xari', 'lugga', 'rupp'];
const GUN = { michi: 'ak', loises: 'm4', xari: 'awp', lugga: 'smg', rupp: 'deagle', thorsten: 'ak' };
// Plätze im Kreis um die Mitte (Winkel in Grad, 0 = +z)
const SPOT = { michi: [20, 3.5], loises: [88, 3.7], xari: [150, 3.9], lugga: [-148, 3.8], rupp: [-78, 3.6] };
export const posOf = id => { if (id === 'thorsten') return V3(0, 0, .55); const [a, r] = SPOT[id], k = a * Math.PI / 180; return V3(Math.sin(k) * r, 0, Math.cos(k) * r) };
// Wer zielt wann auf wen (ab Zeit t)
const TARGETS = {
  michi: [[0, 'rupp'], [5.2, 'thorsten'], [8.0, 'xari'], [10.6, 'loises']], loises: [[0, 'xari'], [4.6, 'michi'], [7.4, 'lugga'], [10.0, 'thorsten']],
  xari: [[0, 'lugga'], [6.0, 'rupp'], [9.2, 'michi']], lugga: [[0, 'thorsten'], [4.2, 'loises'], [8.6, 'rupp'], [11.0, 'xari']],
  rupp: [[0, 'loises'], [5.6, 'lugga'], [9.6, 'thorsten']], thorsten: [[0, 'michi'], [4.4, 'xari'], [6.8, 'loises'], [9.0, 'lugga']],
};
const targetAt = (id, t) => { const a = TARGETS[id]; let i = 0; while (i < a.length - 1 && t >= a[i + 1][0]) i++; const cur = a[i][1], prev = a[Math.max(0, i - 1)][1]; return { cur, prev, k: i ? sm((t - a[i][0]) / .35) : 1 } };

// Schussplan
export const FIRE = {};
{ const CAD = { michi: [.11, 4], loises: [.095, 5], xari: [1.25, 1], lugga: [.075, 7], rupp: [.38, 2], thorsten: [.11, 4] };
  const R = rng(31);
  for (const id of Object.keys(CAD)) { const [dt, n] = CAD[id]; const list = []; let t = TL.fight0 + R() * .7; const end = id === 'thorsten' ? TL.click - .15 : TL.click + .5;
    while (t < end) { for (let i = 0; i < n && t < end; i++) { list.push(t); t += dt } t += .35 + R() * .75 }
    FIRE[id] = list; } }
const recoilAt = (id, t) => { let r = 0; for (const f of FIRE[id]) { if (f > t) break; r += Math.exp(-(t - f) / (id === 'xari' ? .25 : id === 'rupp' ? .12 : .05)) } return Math.min(r, 1.5) };

// ---- Ausweichbewegungen im Gefecht ----
function fightMotion(id, t) {
  const i = FIGHTERS.indexOf(id) + 1, w = sm((t - 2.4) / .8) * (1 - sm((t - TL.click - .3) / 1.0));
  const p = posOf(id), tang = V3(p.z, 0, -p.x).normalize();
  p.addScaledVector(tang, Math.sin(t * (1.5 + i * .13) + i * 1.9) * .55 * w);
  const duck = Math.pow(Math.max(0, Math.sin(t * (1.15 + i * .09) + i * 2.6)), 6) * w;
  return { p, duck, w };
}

// ---- Tanz-Posen der anderen (auf der Stelle, Blick zur Stange) ----
const B = 60 / TL.bpm;
function dancePose(id, pos, yaw, d, hype) {
  const ph = (d - TL.beat) / B, q0 = quatYPR(yaw, 0, 0);
  const bounce = Math.abs(Math.sin(Math.PI * ph)), s2 = Math.sin(Math.PI * ph), s4 = Math.sin(Math.PI * ph / 2);
  let hipY = .99 - .07 * (1 - bounce), dx = s2 * .07, turn = 0, jump = 0, roll = s2 * .05, spine = [.04, s2 * .1, 0], head = [(1 - bounce) * .22 - .08, s4 * .15, 0];
  let hL, hR, eL = [.8, -.2, -.4], eR = [-.8, -.2, -.4], cl_ = .7, width = .34;
  if (id === 'rupp') { // Headbangen mit Luftgitarre
    const hb = Math.pow(1 - bounce, 2); spine = [.12 + hb * .35, s4 * .2, 0]; head = [hb * .7 - .2, 0, 0]; width = .6; hipY -= .08;
    hL = [.52, .2 + s4 * .03, .26]; hR = [-.02 + Math.sin(ph * Math.PI * 4) * .03, -.02 + Math.sin(ph * Math.PI * 4) * .09, .27]; eR = [-.6, -.1, -.2]; eL = [.6, -.3, 0];
  } else if (id === 'lugga') { // Roboter: hart einrastende Stellungen
    const k = Math.floor(ph), u = sm((ph - k) / .28), SET = [[[.46, .3, .22], [-.34, -.05, .42]], [[.34, .62, .2], [-.46, .3, .22]], [[.34, -.05, .42], [-.34, .62, .2]], [[.62, .42, 0], [-.3, .1, .4]]];
    const a = SET[((k - 1) % 4 + 4) % 4], b = SET[(k % 4 + 4) % 4], m = (x, y) => x.map((v, i) => lerp(v, y[i], u));
    hL = m(a[0], b[0]); hR = m(a[1], b[1]); turn = lerp([-.3, .3][((k - 1) % 2 + 2) % 2], [-.3, .3][(k % 2 + 2) % 2], u); head = [0, turn * 1.2, 0]; spine = [0, turn * .5, 0]; hipY = .97; dx = 0; roll = 0; cl_ = .1;
  } else if (id === 'xari') { // Arme oben, Welle
    const w = Math.sin(Math.PI * ph / 2); hL = [.22 + w * .34, .78 + bounce * .06, .08]; hR = [-.22 + w * .34, .78 + bounce * .06, .08]; eL = [.8, .2, -.2]; eR = [-.8, .2, -.2]; roll = -w * .1; dx = w * .14; cl_ = .15;
  } else if (id === 'loises') { // Floss
    const w = Math.sin(Math.PI * ph), f = Math.cos(Math.PI * ph / 2) > 0 ? 1 : -1, x = w * .46; dx = -w * .11; hL = [x + .13, -.02, .2 * f]; hR = [x - .13, -.02, .2 * f]; eL = [x + .5, .1, .1 * f]; eR = [x - .5, .1, .1 * f]; cl_ = 1; roll = -w * .08; spine = [.02, -w * .12, 0];
  } else { // Michi: am wildesten – springen, drehen, Fäuste hoch
    const a = (ph % 16 + 16) % 16; jump = bounce * (.12 + .2 * hype); turn = a >= 8 && a < 12 ? eio((a - 8) / 4) * Math.PI * 2 : 0;
    const pump = Math.sin(Math.PI * ph); hL = [.34, .52 + .34 * Math.max(0, pump), .14]; hR = [-.34, .52 + .34 * Math.max(0, -pump), .14]; eL = [.8, .1, .1]; eR = [-.8, .1, .1]; cl_ = 1; head = [-.2 - bounce * .1, s4 * .2, 0];
  }
  const yw = yaw + turn, q = quatYPR(yw, 0, 0), r = rightOf(yw), f = fwdOf(yw);
  const hip = pos.clone().add(V3(0, hipY + jump, 0)).addScaledVector(r, -dx);
  const L = standLegs(null, pos.clone().add(V3(0, hipY, 0)), yw, { width });
  L.footL.y += jump; L.footR.y += jump;
  if (id !== 'rupp' && id !== 'lugga') { L.footL.y += Math.max(0, s2) * .05; L.footR.y += Math.max(0, -s2) * .05 }
  const P = { hip, q: quatYPR(yw, 0, roll), spine, neck: [0, 0, 0], head, ...L, handL: loc(hip, q, ...hL), handR: loc(hip, q, ...hR), elbowL: loc(hip, q, ...eL), elbowR: loc(hip, q, ...eR), curlL: cl_, curlR: cl_ };
  return P;
}
// Staunen: Hände an den Kopf (beim Spezialmove), Blick nach oben zu Thorsten
function awePose(pos, yaw, t) {
  const q = quatYPR(yaw, 0, 0), hip = pos.clone().add(V3(0, .98, 0)), L = standLegs(null, hip, yaw, { width: .38 });
  return { hip, q, spine: [-.1, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], ...L, handL: loc(hip, q, .2, .66, .06), handR: loc(hip, q, -.2, .66, .06), elbowL: loc(hip, q, .7, .4, .3), elbowR: loc(hip, q, -.7, .4, .3), curlL: .2, curlR: .2 };
}

// ---- Thorsten an der Stange (Stange steht bei x=0, z=0) ----
// Pose aus Körperkoordinaten: x = links, y = oben, z = vorn (relativ zur Hüfte)
function mk(hip, q, o) {
  const at = v => v.isVector3 ? v : loc(hip, q, ...v);
  return { hip, q, spine: o.sp || [0, 0, 0], neck: o.nk || [0, 0, 0], head: o.hd || [0, 0, 0], footL: at(o.fL), footR: at(o.fR), kneeL: at(o.kL || [.2, -.3, 1]), kneeR: at(o.kR || [-.2, -.3, 1]), handL: at(o.hL), handR: at(o.hR), elbowL: at(o.eL || [.7, -.1, -.4]), elbowR: at(o.eR || [-.7, -.1, -.4]), curlL: o.cl?.[0] ?? .9, curlR: o.cl?.[1] ?? .9 };
}
const onPole = (y, a = 0, r = .03) => V3(Math.sin(a) * r, y, Math.cos(a) * r);
const orbit = (a, r, y) => V3(Math.sin(a) * r, y, Math.cos(a) * r);
// 1) Hüftschwung im Kreis um die Stange, eine Hand oben
function moveWalk(d) {
  const a = (d - TL.beat) * 2.1, ph = (d - TL.beat) / B, sway = Math.sin(Math.PI * ph);
  const yaw = a + Math.PI / 2;                       // Blick in Laufrichtung, Stange links von ihm
  const hip = orbit(a, .5, .97 - .05 * (1 - Math.abs(sway))); const q = quatYPR(yaw, 0, -.17);
  const gy = .1; const step = Math.sin(Math.PI * ph);
  const f = fwdOf(yaw), r = rightOf(yaw), base = V3(hip.x, gy, hip.z);
  const fl = base.clone().addScaledVector(r, -.1).addScaledVector(f, step * .28); fl.y += Math.max(0, Math.cos(Math.PI * ph)) * .09;
  const fr = base.clone().addScaledVector(r, .1).addScaledVector(f, -step * .28); fr.y += Math.max(0, -Math.cos(Math.PI * ph)) * .09;
  return mk(hip, q, { fL: fl, fR: fr, sp: [-.06, sway * .2, sway * .12], hd: [-.12, -.35, 0], hL: onPole(1.78, a), hR: [-.66, .24 + sway * .1, .12], eL: [.5, .1, -.6], cl: [1, .2] });
}
// 2) Freier Schwung: beide Hände an der Stange, Beine angezogen
function moveSpin(d) {
  const u = d - TL.spinGrip, a = u * 4.2 + 1.2, yaw = a + Math.PI / 2, lift = sm(u / .6);
  const hip = orbit(a, .42, lerp(1.0, 1.28, lift) + Math.sin(u * 2.1) * .12); const q = quatYPR(yaw, -.1, -.34);
  return mk(hip, q, { fL: [.06, -.62, -.34], fR: [-.3, -.34, .5], kL: [.3, -.5, .5], kR: [-.4, .2, 1], sp: [-.14, .2, .1], hd: [-.2, -.5, 0], hL: onPole(hip.y + .72, a), hR: onPole(hip.y + .16, a), eL: [.7, .3, -.3], eR: [-.4, -.5, .2] });
}
// 3) Hochklettern und Rücklage: Beine um die Stange, eine Hand frei
function moveClimb(d) {
  const u = d - TL.climb, a = u * 2.6 + .4, lift = sm(u / 1.3);
  const hy = lerp(1.25, 1.8, lift), hip = orbit(a, .2, hy), yaw = a + Math.PI;       // Bauch zur Stange
  const lean = sm((u - .9) / .7), q = quatYPR(yaw, -lean * .55, 0);
  return mk(hip, q, { fL: orbit(a + Math.PI - 1.2, .2, hy - .5), fR: orbit(a + Math.PI + 1.2, .2, hy - .32), kL: [.9, -.1, .4], kR: [-.9, .1, .4], sp: [-.32 * lean, 0, 0], hd: [-.5 * lean, .1, 0], hL: onPole(hy + .55, a), hR: lean > .02 ? [-.42 - lean * .25, .42 + lean * .25, lerp(.3, -.1, lean)] : onPole(hy + .28, a), cl: [1, lerp(1, .15, lean)] });
}
// 4) Kopfüber, Beine gespreizt
function moveInvert(d) {
  const u = d - TL.invert, a = u * 2.9 + 2.0, hip = orbit(a, .27, 1.82 + Math.sin(u * 1.7) * .06);
  const open = sm((u - .5) / .8), q = quatYPR(a + Math.PI, Math.PI, 0);
  return mk(hip, q, { fL: orbit(a + Math.PI / 2, lerp(.2, .86, open), hip.y + lerp(.8, .42, open)), fR: orbit(a - Math.PI / 2, lerp(.2, .86, open), hip.y + lerp(.8, .42, open)), kL: [.5, -.6, 1], kR: [-.5, -.6, 1], sp: [-.12, 0, 0], hd: [-.35, 0, 0], hL: onPole(hip.y - .28, a), hR: onPole(hip.y - .68, a), eL: [.8, .2, -.2], eR: [-.8, -.2, -.2] });
}
// 5) Spezialmove: nur mit dem Hintern an der Stange, Hände hinter dem Kopf, Beine gestreckt
function moveSpecial(d) {
  const u = d - TL.special0, a = 1.1 + u * 3.2 + sm((u - .8) / 1.5) * u * 3.4;
  const hip = orbit(a, .185, 1.62 + Math.sin(u * 2.3) * .025), q = quatYPR(a, -.2, 0);
  return mk(hip, q, { fL: [.2, -.18, .9], fR: [-.2, -.34, .86], kL: [.2, .8, .6], kR: [-.2, .8, .6], sp: [-.1, 0, 0], hd: [.02, 0, 0], hL: [.13, .63, -.09], hR: [-.13, .63, -.09], eL: [.85, .55, .05], eR: [-.85, .55, .05], cl: [.35, .35] });
}
// 6) Finale: unten, eine Hand an der Stange, Faust in die Luft
function moveFinale(d) {
  const ph = (d - TL.beat) / B, b = Math.abs(Math.sin(Math.PI * ph)), a = .35 + Math.sin(ph * Math.PI / 4) * .25;
  const hip = orbit(a, .52, .96 - .07 * (1 - b)), yaw = a * .4, q = quatYPR(yaw, 0, .2);
  const base = V3(hip.x, .1, hip.z), r = rightOf(yaw);
  return mk(hip, q, { fL: base.clone().addScaledVector(r, -.2), fR: base.clone().addScaledVector(r, .2), sp: [-.05, 0, -.08], hd: [-.1 - .15 * b, .1, 0], hL: [.34, .55 + .28 * b, .14], hR: onPole(1.5), eL: [.8, .1, .1], cl: [1, 1] });
}
const MOVES = [[TL.beat, moveWalk], [TL.spinGrip, moveSpin], [TL.climb, moveClimb], [TL.invert, moveInvert], [TL.special0, moveSpecial], [TL.special1 + .2, moveFinale]];
function poleDance(t, d) {
  let i = 0; while (i < MOVES.length - 1 && t >= MOVES[i + 1][0]) i++;
  const P = MOVES[i][1](d);
  if (i > 0) { const dur = i === 3 || i === 4 ? .75 : .55, k = sm((t - MOVES[i][0]) / dur); if (k < 1) return blendP(MOVES[i - 1][1](d), P, k) }
  return P;
}

export function buildFilm(scene) {
  const F = { chars: {}, guns: {} };
  for (const id of FACE_IDS) { F.chars[id] = makeChar(id, OUT[id]); scene.add(F.chars[id].root) }
  for (const id of Object.keys(GUN)) { const g = makeGun(GUN[id]); scene.add(g); F.guns[id] = g }

  const chestOf = (id, t) => { if (id === 'thorsten') return V3(0, 1.35, .55); const m = fightMotion(id, t); return m.p.add(V3(0, 1.35 - m.duck * .35, 0)) };
  const aimAt = (id, t) => { const k = targetAt(id, t); const a = chestOf(k.prev, t).lerp(chestOf(k.cur, t), k.k); const all = id === 'thorsten' ? 0 : sm((t - TL.aimAll) / .45); return a.lerp(V3(0, 1.35, .55), all) };
  function gunner(id, t) {
    const th = id === 'thorsten', m = th ? { p: posOf(id), duck: 0, w: 1 } : fightMotion(id, t), aim = aimAt(id, t);
    const P = shooterPose({ pos: m.p, aimAt: aim, gunObj: F.guns[id], t, seed: m.p.x, recoil: recoilAt(id, t), hipY: .93 - m.duck * .34 });
    return P;
  }
  // Schützenpose inklusive Handziele (die setzt erst applyPose), ohne Waffe – zum Überblenden
  const held = (id, t) => { const P = gunner(id, t), go = F.guns[id], p = go.position.clone(), q = go.quaternion.clone(); applyPose(F.chars[id], P); go.position.copy(p); go.quaternion.copy(q); delete P.gun; return P };
  // Waffe fallen lassen: Startlage aus der Pose beim Loslassen
  const rel = {};
  const release = (id, t0, pose, vel) => { applyPose(F.chars[id], pose); const g = F.guns[id]; rel[id] = { t0, p: g.position.clone(), q: g.quaternion.clone(), vel } };
  for (const id of FIGHTERS) { const t0 = TL.drop[id], P = gunner(id, t0); release(id, t0, P, fwdOf(P.yaw + .5).multiplyScalar(.7).add(V3(0, .3, 0))) }
  { const P = gunner('thorsten', TL.throwGun); release('thorsten', TL.throwGun, P, V3(-2.6, 2.6, -1.6)) }
  function flyGun(id, t) {
    const r = rel[id], g = F.guns[id], tau = t - r.t0, vy = r.vel.y, tl = (vy + Math.sqrt(vy * vy + 2 * 9.8 * Math.max(0, r.p.y - .06))) / 9.8, a = Math.min(tau, tl);
    g.position.set(r.p.x + r.vel.x * a, r.p.y + vy * a - 4.9 * a * a, r.p.z + r.vel.z * a);
    const lay = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a * 5, Math.PI / 2));
    g.quaternion.copy(r.q).slerp(lay, sm(a / Math.max(.2, tl)));
    g.visible = !(id === 'thorsten' && tau > 2.5);
  }

  function thorstenPose(t, d) {
    const centre = posOf('thorsten');
    if (t < TL.throwGun) {
      const P = gunner('thorsten', t);
      if (t > TL.click) { const k = sm((t - TL.click - .25) / .3); P.head = [.12 * sm((t - TL.click) / .25) * (1 - k), 0, 0]; P.lookAt = F.guns.thorsten.position.clone().lerp(V3(-1.6, 1.55, 6), k) }
      return P;
    }
    // Waffe weg: Hände hoch, dann entschlossen zur Stange
    const u = sm((t - TL.throwGun) / .5), yaw = .15;
    const hip = centre.clone().add(V3(0, .99, 0)), q = quatYPR(yaw, 0, 0), L = standLegs(null, hip, yaw, { width: .34 });
    const surrender = { hip, q, spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], ...L, handL: loc(hip, q, .42, .38, .2), handR: loc(hip, q, -.42, .38, .2), elbowL: loc(hip, q, .7, 0, 0), elbowR: loc(hip, q, -.7, 0, 0), curlL: .1, curlR: .1, lookAt: V3(Math.sin(t * 2.4) * 4, 1.5, 4), lookMax: .9 };
    let P = u < 1 ? blendP(held('thorsten', TL.throwGun), surrender, u) : surrender;
    const g = sm((t - TL.rise1 + .5) / .55);          // greift die Stange
    if (g > 0) {
      const h = centre.clone().add(V3(0, .99, .02)), L2 = standLegs(null, h, -.1, { width: .42 }), q2 = quatYPR(-.1, 0, 0);
      const grab = { hip: h, q: q2, spine: [.06, 0, 0], neck: [0, 0, 0], head: [.12, 0, 0], ...L2, handL: onPole(1.52), handR: loc(h, q2, -.5, .02, .12), elbowL: loc(h, q2, .7, -.1, -.2), elbowR: loc(h, q2, -.8, .1, -.3), curlL: 1, curlR: .3, lookAt: V3(0, 1.62, 6), lookMax: .9 };
      P = blendP(P, grab, g);
    }
    if (t >= TL.beat - .15) P = blendP(P, poleDance(t, d), sm((t - TL.beat + .15) / .6));
    return P;
  }

  F.update = t => {
    const d = danceT(t), awe = sm((t - TL.special0 - .2) / .4) * (1 - sm((t - TL.special1 + .5) / .45)), hype = sm((t - TL.special1) / .5);
    for (const id of FIGHTERS) {
      const t0 = TL.drop[id], home = posOf(id), yaw = Math.atan2(-home.x, -home.z); let P;
      if (t < t0) {
        P = gunner(id, t);
        if (t > TL.click) { P.lookAt = V3(0, id === 'thorsten' ? 1.6 : 1.55, .55); if (t > TL.beat) { const bob = 1 - Math.abs(Math.sin(Math.PI * (d - TL.beat) / B)); P.head = [bob * .18 * sm((t - TL.beat) / 1.5), 0, 0] } }
        applyPose(F.chars[id], P);
      } else {
        const near = home.clone().multiplyScalar(lerp(1, .8, sm((t - t0 - .3) / 3)));
        P = dancePose(id, near, yaw, d, hype);
        if (awe > 0) P = blendP(P, awePose(near, yaw, t), awe * (id === 'michi' ? .9 : 1));
        const k = sm((t - t0) / .55);
        if (k < 1) P = blendP(held(id, t0), P, k);
        P.lookAt = awe > .3 ? F.thHead.clone() : V3(0, 1.6, 0).lerp(F.thHead, .4); P.lookMax = .7;
        applyPose(F.chars[id], P); flyGun(id, t);
      }
      F.chars[id].root.visible = true;
    }
    const P = thorstenPose(t, d); applyPose(F.chars.thorsten, P); F.thP = P;
    if (t >= TL.throwGun) flyGun('thorsten', t); else F.guns.thorsten.visible = true;
    F.thHead = F.chars.thorsten.b.Head.localToWorld(V3(0, .09, 0));
  };
  F.thHead = V3(0, 1.7, .55);

  // ---- Leuchtspuren und Mündungsfeuer ----
  const R = rng(5), bullets = [];
  for (const id of Object.keys(FIRE)) for (const tf of FIRE[id]) {
    const P = gunner(id, tf); applyPose(F.chars[id], P); const g = F.guns[id]; g.updateMatrixWorld(true);
    const m = g.localToWorld(g.userData.muzzle.clone()), dir = V3(0, 0, 1).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion())).normalize();
    // knapp daneben: es wird niemand getroffen
    const side = V3(-dir.z, 0, dir.x).normalize(), off = (R() < .5 ? -1 : 1) * (.07 + R() * .09);
    dir.addScaledVector(side, off).add(V3(0, (R() - .3) * .1, 0)).normalize();
    bullets.push({ m, d: dir, v: 70, sf: tf, end: 16, w: id === 'xari' ? .12 : .06, len: id === 'xari' ? 3 : 1.8, id });
  }
  const tracers = makeTracers(scene, bullets.length + 4), flashes = makeFlashes(scene, Object.keys(FIRE));
  F.updateFx = (t, cam) => {
    tracers.update(bullets, t, cam);
    for (const id of Object.keys(FIRE)) {
      let last = null; for (const f of FIRE[id]) { if (f <= t) last = f; else break }
      const age = last == null ? 9 : t - last, I = age < .08 ? 1 - age / .08 : 0, fl = flashes[id], g = F.guns[id];
      fl.sp.visible = I > 0; fl.lt.intensity = I * 10;
      if (I > 0) { g.updateMatrixWorld(true); const mz = g.localToWorld(g.userData.muzzle.clone()); fl.sp.position.copy(mz); fl.lt.position.copy(mz); const sc = (id === 'xari' ? 1.0 : .55) * (.7 + .5 * I); fl.sp.scale.set(sc, sc, 1); fl.sp.material.rotation = (last * 91) % 6.28 }
    }
  };
  return F;
}

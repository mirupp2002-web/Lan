// Der Film: Besetzung, Kampf (Szenen in Filmzeit t), Auslöser und Party. Posen sind reine Funktionen der Zeit.
import * as THREE from 'three';
import { V3, cl, lerp, sm, eio, eOut, eIn, rng } from './util.js';
import { makeChar, FACE_IDS, headWorld } from './chars.js';
import { makeGun } from './guns.js';
import { applyPose, fwdOf, quatYPR, lookQ } from './anim.js';
import { shooterPose, runPose, blendP } from './motion.js';
import { MOVES, thorstenDance, mk, fr, spinRate } from './moves.js';
import { makeTracers, makeFlashes, makeDust } from './fx.js';
import { sOfT, bar, BEAT, DROP, danceBeat, musicBeat } from './timing.js';
import { HALL, STAGE_H } from './world.js';

export const OUT = {
  michi: { top: 0x2458b8, pants: 0x20242c, vest: 0x181b20, shoe: 0xd8d8d8 }, loises: { top: 0x2c8a4c, pants: 0x2a2a26, vest: 0x20241c, shoe: 0x9a2020 }, xari: { top: 0x6a34a8, pants: 0x1c1d22, vest: 0x15161a, cap: true, shoe: 0xe0e0e0, body: { bulk: 1.05 } },
  lugga: { top: 0xd97a1c, pants: 0x2b3140, vest: 0x26282d, shoe: 0xf0f0f0, body: { bulk: .95 } }, rupp: { top: 0xa82a2a, pants: 0x23252a, vest: 0x1b1c20, shoe: 0x202020, body: { bulk: 1.1, belly: .6 } }, thorsten: { outfit: 'kit', shoe: 0x0e0e10, top: 0xe8e6df, pants: 0xe8e6df, sock: 0x5a0f14, trim: 0x4a0a10, body: { belly: .4 } },
};
export const GUN = { michi: 'ak', loises: 'm4', xari: 'awp', lugga: 'smg', rupp: 'deagle', thorsten: 'm4' };
export const IDS = FACE_IDS, CREW = ['michi', 'loises', 'xari', 'lugga', 'rupp'];
// Plätze rund um die Bühne
export const SPOT = { rupp: [3.0, 1.7], lugga: [-3.0, 1.9], xari: [2.9, -2.0], loises: [.95, -3.3], michi: [-3.4, -1.5], thorsten: [-.40, 0] };
export const TABLE = V3(-4.6, .76, -3.4);
// Kampf-Szenen (Filmzeit)
export const SC = { wide: 0, michi: 2.8, lugga: 4.5, loises: 6.2, rupp: 8.3, thor: 10.2, pole: 12.1, aim: 13.1, hush: 14.1 };
const THROW = 11.72, LIGHTS_OFF = 14.55;
// Wann die Waffen fallen (Tanz-Beat)
export const DROPB = { rupp: 21, lugga: 25, xari: 28.2, loises: 29.4, michi: 41.2 };
const lowerB = { rupp: 6, lugga: 8.5, xari: 10, loises: 7, michi: 9 };
const at = id => V3(SPOT[id][0], 0, SPOT[id][1]);
const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const hsh = n => { const x = Math.sin(n * 91.17) * 43758.5453; return x - Math.floor(x) };

// ---- Feuerstöße (Filmzeit) ----
const FIRE = {};
{
  const add = (id, a) => (FIRE[id] = (FIRE[id] || []).concat(a));
  const burst = (t0, n, dt) => Array.from({ length: n }, (_, i) => t0 + i * dt);
  const fill = (id, from, to, n, dt, gap, sd) => { let t = from, k = 0; while (t < to) { add(id, burst(t, n, dt).filter(x => x < to)); t += n * dt + gap * (.6 + .8 * hsh(sd + k++)) } };
  fill('michi', .3, 2.7, 5, .095, .35, 1); add('michi', burst(3.0, 14, .095)); fill('michi', 4.6, 12.8, 5, .1, .5, 2);
  fill('loises', .2, 6.1, 4, .09, .45, 3); add('loises', []); fill('loises', 8.4, 12.8, 4, .09, .5, 4);
  fill('lugga', .1, 4.4, 7, .07, .4, 5); add('lugga', burst(4.6, 21, .072)); fill('lugga', 6.4, 12.8, 6, .07, .5, 6);
  add('xari', [.9, 2.2, 3.9, 5.3, 7.33, 9.2, 10.9, 12.3]); add('rupp', [.5, 1.2, 1.9, 2.6, 3.5, 4.4, 5.2, 6.0, 7.0, 8.62, 9.08, 9.50, 11.4, 12.4]);
  add('thorsten', [...burst(.4, 4, .1), ...burst(1.5, 4, .1), ...burst(3.2, 4, .1), ...burst(5, 5, .1), ...burst(6.6, 4, .1), ...burst(8.6, 4, .1), ...burst(10.28, 6, .1)]);
}
export const DRY = [10.98, 11.16, 11.30];
const RTAU = { xari: .3, rupp: .16 };
export function recoilAt(id, t) { let r = 0; for (const f of FIRE[id]) if (t >= f && t - f < 1.5) r += Math.exp(-(t - f) / (RTAU[id] || .06)); return Math.min(r, 1.6) }

export function buildFilm(scene, world) {
  const F = { chars: {}, guns: {}, P: {} };
  for (const id of IDS) { F.chars[id] = makeChar(id, OUT[id]); scene.add(F.chars[id].root); F.guns[id] = makeGun(GUN[id]); scene.add(F.guns[id]) }
  const head = id => headWorld(F.chars[id]);
  // ---------- Kampf ----------
  const chest = p => p.clone().setY(1.25);
  const foes = id => IDS.filter(x => x !== id);
  const fpos = (id, t) => { const a = SPOT[id], i = IDS.indexOf(id), k = id === 'thorsten' ? 1 : 1.32; return V3(a[0] * k + .25 * Math.sin(t * .9 + i * 2), 0, a[1] * k + (id === 'thorsten' ? .9 : 0) + .2 * Math.cos(t * .8 + i)) };
  const aimPt = (id, t) => { const per = 1.5, i = IDS.indexOf(id), x = t / per + hsh(i + 3), n = Math.floor(x), f = sm((x - n) / .25), pick = k => { const l = foes(id); return chest(fpos(l[Math.floor(hsh(k * 7.3 + i * 13.1) * l.length)], t)) }; return pick(n - 1).lerp(pick(n), f) };
  const shoot = (id, t, o = {}) => shooterPose({ pos: o.pos || fpos(id, t), aimAt: o.aim || aimPt(id, t), gunObj: F.guns[id], t, seed: IDS.indexOf(id), recoil: recoilAt(id, t), hipY: o.hipY ?? .90, blade: o.blade, cant: o.cant });
  // Waffenposen vor dem Überblenden auflösen (Handziele entstehen erst beim Anlegen der Waffe)
  const solid = (id, P) => { applyPose(F.chars[id], P); return P };
  // Lugga auf dem Bürostuhl
  const luggaChair = t => {
    const u = (t - SC.lugga) / (SC.loises - SC.lugga), a = -1.2 + u * Math.PI * 4.6, pos = V3(lerp(-3.4, 2.6, u), 0, 3.6 + .5 * Math.sin(u * 3)); const f = fwdOf(a), q = quatYPR(a, -.16, 0), hip = pos.clone().add(V3(0, .62, 0));
    const bl = (x, y, z) => V3(x, y, z).applyQuaternion(quatYPR(a)).add(hip), kick = .1 * Math.sin(t * 9);
    const P = { hip, q, spine: [-.05, 0, 0], neck: [0, 0, 0], head: [-.15, 0, 0], footL: bl(.2, .06 + kick, .74), footR: bl(-.2, .02 - kick, .72), kneeL: bl(.25, .7, .4), kneeR: bl(-.25, .7, .4), toeL: bl(.2, .6, .9).sub(bl(.2, .1, .72)), toeR: bl(-.2, .6, .9).sub(bl(-.2, .1, .72)) };
    P.gun = { obj: F.guns.lugga, aim: f.clone().add(V3(0, .05, 0)).normalize(), recoil: recoilAt('lugga', t) }; P.chair = { pos, a }; return P;
  };
  // Loises: Salto über den Tisch (in Weltzeit, wegen Zeitlupe)
  const N = V3(Math.sin(.5), 0, Math.cos(.5)), SIDE = V3(Math.cos(.5), 0, -Math.sin(.5));
  const loisesFlip = t => {
    const s0 = sOfT(SC.loises), s = sOfT(t) - s0, j0 = .62, j1 = 1.42, x = -3.0 + 4.1 * s, pos = V3(TABLE.x, 0, TABLE.z).addScaledVector(N, x), yaw = .5;
    const run = runPose({ pos, yaw, ph: s * 1.55 + .1, amp: .95 }); if (s < j0) return run;
    const u = cl((s - j0) / (j1 - j0)), h = .95 + 4 * 1.22 * u * (1 - u), rot = eio(u * .96 + .02) * Math.PI * 2, q = quatYPR(yaw).multiply(quatYPR(0, rot, 0)), hip = pos.clone().setY(h), tuck = Math.sin(Math.PI * u), bl = (a, b, c) => V3(a, b, c).applyQuaternion(q).add(hip);
    const P = { hip, q, spine: [.55 * tuck, 0, 0], neck: [.1, 0, 0], head: [-.1, 0, 0], footL: bl(.14, lerp(-.85, -.38, tuck), .1 + .28 * tuck), footR: bl(-.14, lerp(-.85, -.36, tuck), .05 + .34 * tuck), kneeL: bl(.2, .1, 1), kneeR: bl(-.2, .1, 1), handL: bl(.62, .42, .12), handR: bl(-.62, .40, .16), elbowL: bl(.6, .2, -.5), elbowR: bl(-.6, .2, -.5), curlL: .2, curlR: 1 };
    if (s > j1) { const e = s - j1, pp = pos.clone().addScaledVector(N, -4.1 * e + 1.1 * (1 - Math.exp(-e * 4))); const L = mk({ pos: pp, yaw, hip: [0, lerp(.62, .97, sm(e / .5)), -.05], sp: [.45 * (1 - sm(e / .5)), 0, 0], L: [.3, 0, .2], R: [-.3, 0, -.1], hL: [.62, .2, .1], hR: [-.62, .2, .1] }); return blendP(P, L, sm(e / .1)) }
    return s < j0 + .08 ? blendP(run, P, (s - j0) / .08) : P;
  };
  // Rupp: die Deagle schlägt ihn immer weiter zurück, der dritte Schuss legt ihn flach
  const R0 = V3(1.1, 0, 3.1), RY = Math.PI / 2 * .86, RD = fwdOf(RY); const ruppKick = t => {
    const [a, b, c] = [8.62, 9.08, 9.50], k = x => t < x ? 0 : 1 - Math.exp(-(t - x) * 9), slide = .28 * k(a) + .5 * k(b), up = x => t < x ? 0 : Math.exp(-(t - x) / .22), rec = Math.min(1.2, up(a) * .8 + up(b) * 1.1), pos = R0.clone().addScaledVector(RD, -slide);
    const aim = RD.clone().add(V3(0, .02 + rec * 1.7, 0)).normalize(); const P = shooterPose({ pos, aimAt: pos.clone().add(V3(0, 1.4, 0)).addScaledVector(RD, 6), gunObj: F.guns.rupp, t, seed: 4, recoil: rec, hipY: .9, blade: .15 }); P.gun.aim = aim; P.spine = [.12 - .5 * rec, .1, 0]; P.lookMax = .9;
    if (t < c) return P;
    const e = t - c, u = cl(e / .62), rot = -eOut(u) * (Math.PI * 2 * .5 + .0) * .98, q = quatYPR(RY).multiply(quatYPR(0, rot, 0)), hip = pos.clone().addScaledVector(RD, -2.0 * (1 - Math.exp(-e * 3.2))).setY(Math.max(.2, .9 + 3.3 * e - 7.2 * e * e)); const bl = (x, y, z) => V3(x, y, z).applyQuaternion(q).add(hip), w = Math.sin(e * 22) * .12 * Math.exp(-e * 2);
    const q2 = quatYPR(RY).multiply(quatYPR(0, -Math.PI / 2 - .0 + .02, 0)); if (e > .30) q.slerp(q2, sm((e - .30) / .25));
    const Pf = { hip, q, spine: [.25 * (1 - u), 0, 0], neck: [.3, 0, 0], head: [.2, 0, 0], footL: bl(.28, -.62 + w, .42 * (1 - u * .5)), footR: bl(-.28, -.66 - w, .50 * (1 - u * .4)), kneeL: bl(.2, .1, 1), kneeR: bl(-.2, .1, 1), handL: bl(.68, .5 + w, .05), handR: bl(-.62, .55 - w, .1), elbowL: bl(.6, .2, -.5), elbowR: bl(-.6, .2, -.5), curlL: .1, curlR: 1 };
    return blendP(solid('rupp', P), Pf, sm(e / .18));
  };
  // Waffe aus dem Anschlag sinken lassen (x = 0..1), ohne dass sie springt
  const lower = (id, A, B, x) => { const g = A.gun; solid(id, A); const P = blendP(A, B, x); delete P.gun; P.curlR = 1; P.held = { dir: g.aim.clone().normalize().lerp(B.held.dir, x).normalize(), up: V3(0, 1, 0).lerp(B.held.up, x).normalize() }; return P };
  // Thorsten: leer geschossen, Blick auf die Waffe, Wurf über die Schulter
  const TPOS = at('thorsten'), TAIM = V3(2.2, 1.3, 9);
  const thorDry = t => {
    const dry = DRY.reduce((m, x) => m + (t >= x ? Math.exp(-(t - x) / .05) : 0), 0), Y = 0, sh = shooterPose({ pos: TPOS, aimAt: TAIM, gunObj: F.guns.thorsten, t, seed: 2, recoil: recoilAt('thorsten', t) + dry * .25, hipY: .92 }); if (t < 11.34) return sh;
    // Waffe vor den Bauch, Blick nach unten, dann Ausholen und Wurf nach hinten
    const k = sm((t - 11.34) / .22), th = sm((t - 11.58) / .16), aft = sm((t - THROW - .05) / .45);
    const hl = [lerp(lerp(.21, .22, th), .30, aft), lerp(lerp(.20, .02, th), -.28, aft), lerp(lerp(.40, .22, th), .04, aft)], hr = [lerp(lerp(-.16, -.20, th), -.28, aft), lerp(lerp(.12, .78, th), -.28, aft), lerp(lerp(.32, -.12, th), .04, aft)];
    const P = mk({ pos: TPOS, yaw: Y, hip: [0, .99, 0], sp: [.08 - .16 * th * (1 - aft), -.2 * th * (1 - aft), 0], hd: [.42 * k * (1 - th), .0, 0], hL: hl, hR: hr, eR: [-.7, .4 * th - .1, -.35], cL: 1 - .7 * aft, cR: 1 - .7 * aft });
    P.held = { dir: V3(.85 - .6 * th, .22 + .8 * th, .3 - .5 * th).normalize(), up: V3(0, 1, .2) }; return blendP(solid('thorsten', sh), P, k);
  };
  // Alle legen auf Thorsten an / lassen sinken
  const aimT = (id, t, amt = 1) => { const p = at(id), tgt = V3(-.38, 1.45, 0); if (id === 'michi' || id === 'loises') tgt.y = 1.4; const a = lerp(0, 1, sm((t - SC.aim - hsh(IDS.indexOf(id)) * .25) / .3)); const from = p.clone().add(fwdOf(yawTo(p, tgt) + (hsh(IDS.indexOf(id) + 5) > .5 ? 1.2 : -1.2)).multiplyScalar(5)).setY(1.3); return shooterPose({ pos: p, aimAt: from.lerp(tgt, a), gunObj: F.guns[id], t, seed: IDS.indexOf(id), recoil: 0, hipY: .92 }) };
  // ---------- Tanz ----------
  const stand = id => { const p = at(id); return { pos: p, yaw: yawTo(p, V3(0, 0, id === 'loises' || id === 'xari' || id === 'michi' ? 2.5 : 3.6)) } };
  const tHead = () => F.chars.thorsten.b.Head.getWorldPosition(V3());
  function crewDance(id, b) {
    const o = stand(id), look = V3(0, 2.0, 0), dB = DROPB[id];
    const baf = () => { const P = MOVES.bob(b, { pos: at(id), yaw: yawTo(at(id), V3()), amp: id === 'michi' ? 0 : sm((b - dB + 7) / 4) * .9, look: F.tLook || look }); P.held = { dir: V3(.06, -.92, .38).applyQuaternion(quatYPR(yawTo(at(id), V3()))), up: V3(0, 0, 1).applyQuaternion(quatYPR(yawTo(at(id), V3()))) }; P.curlR = 1; const hn = V3(-.27, -.12, .13).applyQuaternion(P.q).add(P.hip); P.handR = hn; if (id === 'loises') { P.handL = V3(.15, .80, -.02).applyQuaternion(P.q).add(P.hip); P.elbowL = V3(.8, .75, .1).applyQuaternion(P.q).add(P.hip); P.curlL = .4 } return P };
    if (b < dB) {
      if (id === 'michi') { const aim = () => { const P = aimT(id, 60); P.gun.aim = V3(0, F.tLook ? F.tLook.y : 1.5, 0).sub(at(id).setY(1.43)).normalize(); return P }; const x = b < 20 ? sm((b - lowerB.michi) / 1.4) : 1 - sm((b - 20) / 1.6); const A = aim(), tw = b > 28 ? sm((b - 28) / 6) : 0; const tap = Math.max(0, Math.sin(b * 2 * Math.PI)) * .06 * tw; A.footL.y += tap; if (tap > .001) A.toeL.y += tap * 5; A.hip.y -= .012 * tw * (1 - fr(b)); return x <= 0 ? A : x >= 1 ? baf() : lower(id, A, baf(), x) }
      const x = sm((b - lowerB[id]) / 1.6); return x <= 0 ? aimT(id, 60) : x >= 1 ? baf() : lower(id, aimT(id, 60), baf(), x);
    }
    const e = b - dB, fin = b >= 56; let P;
    if (fin) { const am = id === 'michi' ? 1.25 : .9; if (id === 'xari') return MOVES.headspin(b, o); P = id === 'michi' ? MOVES.heli(b, { ...o, pos: TABLE, yaw: .55 }) : MOVES.jump(b, { ...o, ph: IDS.indexOf(id), amp: am }); return P }
    if (id === 'rupp') P = b < 40 ? MOVES.fever(b, o) : Math.floor((b - 40) / 8) % 2 ? MOVES.sprinkler(b, o) : MOVES.fever(b, o);
    else if (id === 'lugga') P = MOVES.floss(b, o);
    else if (id === 'xari') P = b < 40 ? MOVES.run(b, { ...o }) : MOVES.headspin(b, o);
    else if (id === 'loises') P = b < 40 ? MOVES.duck(b, o) : b < 50 ? MOVES.duck(b, o) : MOVES.run(b, o);
    else { // Michi auf dem Tisch
      const T = { pos: TABLE, yaw: .55 }; if (b < 44) { if (b < 42.6) { const u = cl((b - dB) / 1.3), pp = at('michi').lerp(TABLE, eio(u)); pp.y = TABLE.y * u + 1.0 * 4 * u * (1 - u) * .7; return blendP(solid('michi', aimT('michi', 60)), MOVES.heli(.25 + u * .4, { pos: pp, yaw: lerp(1.2, .55, u) }), sm(u * 4)) } P = MOVES.heli(b, T) } else P = b < 48 ? MOVES.kasa(b, T) : b < 52 ? MOVES.heli(b, T) : MOVES.guitar(b, T); return P }
    return e < 1.2 ? blendP(baf(), P, sm(e / 1.2)) : P;
  }
  // ---------- Zustand ----------
  F.pose = (id, t) => {
    const b = danceBeat(t);
    if (id === 'thorsten') {
      if (t >= DROP - 1.6) return thorstenDance(b);
      if (t >= SC.pole) { const P = mk({ pos: TPOS.clone().setY(STAGE_H * hatch(t)), yaw: 0, hip: [0, 1.0, 0], hd: [0, 0, 0], hL: [.3, -.28, .02], hR: [-.3, -.28, .02], look: V3(0, lerp(.1, 2.6, sm((t - 12.3) / .7)), .3) }); return t > 13.2 ? blendP(P, thorstenDance(b), sm((t - 13.2) / .2)) : P }
      if (t >= SC.thor) return thorDry(t); return shoot(id, t);
    }
    if (t >= DROP + BEAT) return crewDance(id, b); if (t >= SC.aim - .02) return aimT(id, t);
    if (id === 'lugga' && t >= SC.lugga && t < SC.loises) return luggaChair(t);
    if (id === 'loises' && t >= SC.loises && t < SC.rupp) return loisesFlip(t);
    if (id === 'xari' && t >= SC.loises && t < SC.rupp) { const p = V3(TABLE.x, 0, TABLE.z).addScaledVector(SIDE, 3.1).addScaledVector(N, .35); return shoot(id, t, { pos: p, aim: V3(TABLE.x, 1.24, TABLE.z).addScaledVector(SIDE, -3).addScaledVector(N, .1), hipY: .62 }) }
    if (id === 'rupp' && t >= SC.rupp && t < SC.thor) return ruppKick(t);
    if (id === 'michi' && t >= SC.michi && t < SC.lugga) return shoot(id, t, { pos: V3(-2.6, 0, 2.4), aim: V3(3.2 + 1.4 * Math.sin((t - 2.8) * 3), 1.15, 6.8), hipY: .84 });
    if (id === 'lugga' && t >= SC.michi && t < SC.lugga) return shoot(id, t, { pos: V3(1.2, 0, -3.2) });
    if (id === 'michi' && t >= SC.loises && t < SC.rupp) return shoot(id, t, { pos: V3(-1.6, 0, 4.4) });
    return shoot(id, t);
  };
  const hatch = t => sm((t - 12.15) / .35); F.hatch = hatch; F.poleK = t => eOut((t - 12.35) / .72);
  // Waffenwurf: Startlage einmal berechnen
  const drops = {}; const placeHeld = (id, P) => { const g = F.guns[id], h = P.held, ch = F.chars[id]; const hp = ch.b.RightHand.getWorldPosition(V3()), fp = ch.b.RightHand.localToWorld(V3(0, .07, .02)); g.quaternion.copy(lookQ(h.dir, h.up)); g.position.copy(fp); g.updateMatrixWorld(true) };
  const setGun = (id, P) => { if (P.held && !P.gun) placeHeld(id, P) };
  const flight = (d, tau, g) => { const v = d.v, fy = .05, disc = v.y * v.y + 19.6 * (d.p.y - fy), tl = (v.y + Math.sqrt(disc)) / 9.8, x = Math.min(tau, tl); g.position.copy(d.p).addScaledVector(v, x); g.position.y = d.p.y + v.y * x - 4.9 * x * x; const e = Math.max(0, tau - tl); if (e > 0) { const sl = .16 * (1 - Math.exp(-e * 5)); g.position.x += v.x * sl; g.position.z += v.z * sl; g.position.y = fy + .10 * Math.abs(Math.sin(e * 14)) * Math.exp(-e * 9) } g.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(d.ax, d.w * x).multiply(d.q)); if (e > 0 || tau > tl - .08) { const f = V3(0, 0, 1).applyQuaternion(g.quaternion).setY(0); if (f.lengthSq() < .01) f.set(1, 0, 0); g.quaternion.slerp(lookQ(f.normalize(), V3(f.z, .05, -f.x)), sm((tau - tl + .08) / .16)) } };
  F.apply = t => {
    F.tLook = null; const PT = F.pose('thorsten', t); applyPose(F.chars.thorsten, PT); setGun('thorsten', PT); F.P.thorsten = PT; F.tLook = tHead();
    for (const id of CREW) { const P = F.pose(id, t); applyPose(F.chars[id], P); setGun(id, P); F.P[id] = P }
    for (const id of IDS) { const d = drops[id]; if (d && t >= d.t) flight(d, sOfT(t) - sOfT(d.t), F.guns[id]) }
    const c = F.P.lugga.chair; world.chair.visible = !!c; if (c) { world.chair.position.copy(c.pos); world.chair.position.y = .02; world.chair.rotation.y = c.a }
    for (const id of IDS) { const g = F.guns[id]; if (!g.visible) g.visible = true; if (id === 'loises' && t >= SC.loises && t < SC.rupp) placeHeld(id, { held: { dir: V3(0, 0, 1).applyQuaternion(F.chars.loises.root.quaternion), up: V3(0, 1, 0).applyQuaternion(F.chars.loises.root.quaternion) } }); if (id === 'rupp' && t > 9.5 && t < SC.thor) placeHeld(id, { held: { dir: V3(-.3, 1, .4).applyQuaternion(F.chars.rupp.root.quaternion).normalize(), up: V3(0, 0, -1) } }) }
    faces(t);
  };
  function faces(t) {
    const b = danceBeat(t), sh = (id, a, s = 0) => F.chars[id].face(a, s); F.chars.thorsten.face(0, 0);
    for (const id of CREW) { let a = 0, s = 0; if (t < SC.aim) { const mine = (id === 'michi' && t > 2.8 && t < 4.5) || (id === 'lugga' && t > 4.5 && t < 6.2); a = mine ? .75 + .25 * Math.sin(t * 40) : id === 'rupp' && t > 9.5 && t < 10.2 ? 1 : recoilAt(id, t) * .4; s = id === 'lugga' && mine ? .7 : 0 } else if (b > lowerB[id] - 1.5 && b < DROPB[id]) { a = id === 'michi' ? (b < 20 ? .8 : 0) : lerp(0, .85, sm((b - lowerB[id] + 1.5))) * (1 - .6 * sm((b - DROPB[id] + 6) / 4)); if (b > 32 && id !== 'michi') a = 1 } else if (b >= DROPB[id]) { s = .85; a = (b > 32 && b < 40 ? .9 : .25 + .4 * Math.pow(1 - fr(b), 2)) } if (id === 'michi' && b > 34 && b < 41) a = .9; sh(id, a, s) }
  }
  for (const id of IDS) { const t = id === 'thorsten' ? THROW : tOfBeat(DROPB[id]); F.apply(t - .001); const g = F.guns[id], p = at(id); const out = p.clone().normalize(), sd = V3(-out.z, 0, out.x); drops[id] = { t, p: g.position.clone(), q: g.quaternion.clone(), v: id === 'thorsten' ? V3(-1.6, 3.4, -4.4) : id === 'michi' ? V3(-1.2, 4.6, .6) : sd.multiplyScalar(-.7).addScaledVector(out, .35).add(V3(0, .5, 0)), ax: V3(1, .3, .2).normalize(), w: id === 'thorsten' ? -11 : id === 'michi' ? 9 : 1.2 } }
  F.drops = drops;
  // ---------- Kugeln, Mündungsfeuer, Funken ----------
  const bullets = [], impacts = [], fires = []; const R = rng(77);
  for (const id of IDS) for (const tf of FIRE[id]) {
    const P = F.pose(id, tf + .001); applyPose(F.chars[id], P); if (!P.gun) continue; const g = F.guns[id]; g.updateMatrixWorld(true); const m = g.localToWorld(g.userData.muzzle.clone()), d = V3(0, 0, 1).applyQuaternion(g.quaternion); const sp = id === 'xari' ? 0 : .05; d.add(V3((R() - .5) * sp, (R() - .3) * sp + .01, (R() - .5) * sp)).normalize();
    let end = 40; const hit = (o, dd, l) => { if (Math.abs(dd) > 1e-4) { const k = (l - o) / dd; if (k > 0 && k < end) end = k } }; hit(m.x, d.x, HALL.x); hit(m.x, d.x, -HALL.x); hit(m.z, d.z, HALL.z0); hit(m.z, d.z, HALL.z1); hit(m.y, d.y, 0); hit(m.y, d.y, HALL.h);
    const v = 70, sf = sOfT(tf); bullets.push({ m, d, v, sf, end, w: id === 'xari' ? .10 : .05, len: id === 'xari' ? 3.6 : 2.4, id }); fires.push({ id, t: tf }); impacts.push({ s: sf + end / v, p: m.clone().addScaledVector(d, end - .03), d });
  }
  F.fires = fires; const tracers = makeTracers(scene, 90), flashes = makeFlashes(scene, IDS), dust = makeDust(scene, 700); dust.mat.uniforms.col.value.setRGB(.10, .11, .13); F.dust = dust;
  const pf = (s0, p, n, sp, o = {}) => { for (let i = 0; i < n; i++) { const a = R() * 6.28, v = sp * (.4 + R()); dust.add({ s0: s0 + R() * .05, pos: p.clone(), vel: V3(Math.cos(a) * v, (o.vy || 0) * R(), Math.sin(a) * v), size0: .15, size1: o.size ?? 1.1, life: o.life ?? 1, a0: o.a ?? .35, rot: R() * 6, rs: R() - .5, up: o.up ?? .4 }) } };
  impacts.forEach(i => pf(i.s, i.p, 2, .5, { size: .8, a: .3 })); pf(sOfT(12.2), V3(0, .1, 0), 46, 2.6, { size: 1.9, life: 2.2, a: .5, up: .5 }); pf(sOfT(10.0), V3(-1, .1, 2.6), 10, 1.2, { size: 1.2 });
  // Funken (gestreckte Streifen)
  const SP = []; const spark = (s0, p, n, sp, col, o = {}) => { for (let i = 0; i < n; i++) { const a = R() * 6.28, e = o.e ? o.e() : R() * 1.4 - .2, v = sp * (.4 + R() * .8); SP.push({ s0, p: p.clone(), v: V3(Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v), life: (o.life || .45) * (.6 + R() * .7), col, g: o.g ?? 9.8 }) } };
  impacts.forEach(i => spark(i.s, i.p, 6, 4, [6, 3.2, 1])); for (let k = 0; k < 14; k++) spark(sOfT(12.3 + k * .05), V3(0, .15, 0), 7, 5, [7, 4, 1.2], { e: () => .5 + R() * .9 }); spark(sOfT(bar(10)), V3(0, 2.5, 0), 120, 7, [6, 3, 6], { life: 1.1 });
  for (const sx of [-1, 1]) for (let k = 0; k < 44; k++) spark(sOfT(bar(10) + k * .045), V3(sx * 4.4, .1, -4.6), 7, 7.5, [6, 4.4, 2.2], { life: 1.0, e: () => 1.25 + R() * .3 });
  for (const sx of [-1, 1]) for (let k = 0; k < 44; k++) spark(sOfT(bar(14) + k * .045), V3(sx * 4.4, .1, -4.6), 7, 7.5, [6, 4.4, 2.2], { life: 1.0, e: () => 1.25 + R() * .3 });
  const sm_ = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), 900); sm_.frustumCulled = false; for (let i = 0; i < 900; i++) sm_.setColorAt(i, new THREE.Color(0)); scene.add(sm_);
  // Laserpointer beim Anlegen
  const lp = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, .12, .1), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), 5); lp.frustumCulled = false; scene.add(lp);
  const M4 = new THREE.Matrix4(), c_ = new THREE.Color(), fb = {}; for (const f of fires) (fb[f.id] = fb[f.id] || []).push(f.t);
  F.updateFx = (t, cam) => {
    const s = sOfT(t); tracers.update(bullets, s, cam); dust.update(s);
    for (const id of IDS) { let tf = -9; for (const x of fb[id] || []) if (x <= t && x > tf) tf = x; const a = (s - sOfT(Math.max(tf, 0))), I = tf >= 0 && a < .06 ? 1 - a / .06 : 0, fl = flashes[id], g = F.guns[id]; fl.sp.visible = I > 0; fl.lt.intensity = 3.2 * I; if (I > 0) { const m = g.localToWorld(g.userData.muzzle.clone()); fl.sp.position.copy(m); fl.lt.position.copy(m); const k = (id === "xari" ? .9 : id === "rupp" ? .85 : .36) * (.6 + .5 * I); fl.sp.scale.set(k, k, 1); fl.sp.material.rotation = tf * 91 % 6.28 } }
    let n = 0; for (const p of SP) { const x = s - p.s0; if (x < 0 || x > p.life || n >= 900) continue; const k = 1 - x / p.life, vel = p.v.clone(); vel.y -= p.g * x; const pos = p.p.clone().addScaledVector(p.v, x); pos.y -= p.g / 2 * x * x; if (pos.y < .02) pos.y = .02; const l = cl(vel.length() * .03, .03, .3), X = vel.normalize(), Y = X.clone().cross(cam.position.clone().sub(pos)).normalize(), Z = X.clone().cross(Y); M4.makeBasis(X.multiplyScalar(l), Y.multiplyScalar(.014), Z); M4.setPosition(pos); sm_.setMatrixAt(n, M4); sm_.setColorAt(n, c_.setRGB(p.col[0] * k, p.col[1] * k, p.col[2] * k)); n++ } sm_.count = n; sm_.instanceMatrix.needsUpdate = true; sm_.instanceColor.needsUpdate = true;
    const lk = t > SC.aim + .3 && t < DROP + .15 ? 1 : 0; lp.count = lk ? 5 : 0; if (lk) { CREW.forEach((id, i) => { const g = F.guns[id], a = g.localToWorld(g.userData.muzzle.clone()), b = V3(-.40 + .07 * Math.sin(i * 2.4 + t * 1.3), 1.40 + .1 * Math.cos(i * 1.9 + t * 1.7), .0), d = b.sub(a), ln = d.length(); d.normalize(); M4.compose(a.clone().addScaledVector(d, ln / 2), new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), d), V3(.006, .006, ln)); lp.setMatrixAt(i, M4) }); lp.instanceMatrix.needsUpdate = true }
  };
  F.lightsOff = LIGHTS_OFF; return F;
}
// Filmzeit zu einem Tanz-Beat (vor der Zeitlupe und danach identisch mit der Musik)
export function tOfBeat(b) { let lo = 0, hi = 60; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (danceBeat(m) < b) lo = m; else hi = m } return lo }
export { THROW, musicBeat, spinRate };

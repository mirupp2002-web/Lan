// Der Film: Besetzung, Choreografie als reine Funktion der Weltzeit s (Kamera/Schnitt nutzen die Filmzeit t)
import * as THREE from 'three';
import { V3, cl, lerp, sm, eio, eOut, eIn, rng } from './util.js';
import { makeChar, FACE_IDS, headWorld } from './chars.js';
import { makeGun } from './guns.js';
import { applyPose, fwdOf, rightOf, quatYPR } from './anim.js';
import { shooterPose, compile, evalTrack, runPose, slidePose, blendP } from './motion.js';

export const OUT = {
  michi: { top: 0x1f2d44, pants: 0x232830, vest: 0x1b1f24, gloves: 0x111214 }, loises: { top: 0x3a4430, pants: 0x2a2d25, vest: 0x2a2f22, gloves: 0x111214 }, xari: { top: 0x1a1a1c, pants: 0x202226, vest: 0x15161a, cap: true, gloves: 0x111214, body: { bulk: 1.08 } },
  lugga: { top: 0x4a4e52, pants: 0x2b2e33, vest: 0x2d3034, gloves: 0x111214, body: { bulk: .93 } }, rupp: { top: 0x3b2a2a, pants: 0x25272b, vest: 0x1d1e21, gloves: 0x111214, body: { bulk: 1.12, belly: .6 } }, thorsten: { outfit: 'kit', shoe: 0x0e0e10, top: 0xe8e6df, pants: 0xe8e6df, sock: 0x5a0f14, trim: 0x4a0a10, body: { belly: .5 } },
};
// Reihenfolge der Grätschen (von Thorstens Landepunkt aus): Rupp, Lugga, Xari, Loises, Michi (Finale)
export const ORDER = ['rupp', 'lugga', 'xari', 'loises', 'michi'];
export const GUN = { michi: 'ak', loises: 'm4', xari: 'awp', lugga: 'smg', rupp: 'deagle' };
export const ARC = { rupp: [10.4, 6.4], lugga: [5.3, 8.8], xari: [0, 9.8], loises: [-5.3, 8.8], michi: [-10.4, 6.4] };
const ARC_C = [0, -6.1];
import { T, tOfS } from './timing.js';
import { makeTracers, makeFlashes, makeDust } from './fx.js';
export { T };

const W = (x, y, z) => ({ w: [x, y, z] });
// ---- Thorstens Ausweichen (Weltzeit; erster Schuss s=8.0); Figurraum: x=links, y=oben, z=vorn ----
const DODGE = compile([
  { s: 0, hip: [0, 1.019, 0], L: W(.14, .1, .02), R: W(-.14, .1, -.02), look: [0, 1.5, 14], kL: [.12, -.2, 1], kR: [-.12, -.2, 1] },
  { s: 7.2 },
  { s: 7.75, hip: [0, .93, .02], sp: [.14, 0, 0], L: W(.22, .1, .14), R: W(-.2, .1, -.1), hL: [.3, -.02, .32], hR: [-.3, -.02, .32], eL: [.7, -.2, -.1], eR: [-.7, -.2, -.1], cl: [.8, .8] },
  { s: 8.12, hip: [0, .72, .22], o: [0, -.36, 0], sp: [-.8, 0, 0], nk: [-.1, 0, 0], hd: [-.15, 0, 0], hL: [.62, .18, -.3], hR: [-.62, .18, -.3], cl: [.4, .4], kL: [.2, -.1, 1], kR: [-.2, -.1, 1] },
  { s: 8.5, hip: [0, .58, .36], o: [0, -.5, 0], sp: [-1.05, 0, 0], nk: [-.2, 0, 0], hd: [-.3, 0, 0], hL: [.74, .08, -.5], hR: [-.74, .08, -.5], kL: [.25, -.1, 1], kR: [-.25, -.1, 1] },
  { s: 8.95, hip: [0, .56, .38], o: [0, -.52, -.05], sp: [-1.1, 0, -.1], nk: [-.2, 0, 0], hd: [-.35, 0, 0], hL: [.74, .18, -.5], hR: [-.74, .02, -.55], kL: [.25, -.1, 1], kR: [-.25, -.1, 1] },
  { s: 9.2, hip: [0, .70, .05], o: [0, .15, 0], sp: [.4, 0, 0], hd: [-.1, 0, 0], hL: [.35, -.1, .35], hR: [-.35, -.1, .35], L: W(.22, .1, .1), R: W(-.2, .1, -.1) },
  { s: 9.5, hip: [.6, 1.25, .1], o: [0, 0, -1.2], sp: [.3, 0, 0], L: [.14, -.38, .2], R: [-.14, -.38, .22], kL: [.14, .1, .8], kR: [-.14, .1, .8], hL: [.28, .02, .35], hR: [-.28, .02, .35], cl: [.8, .8] },
  { s: 9.85, hip: [1.5, 1.65, .1], o: [0, 0, -3.0], sp: [.3, 0, 0], L: [.14, -.38, .25], R: [-.14, -.38, .22] },
  { s: 10.2, hip: [2.4, 1.35, .1], o: [0, 0, -4.9], sp: [.2, 0, 0], L: [.14, -.5, .15], R: [-.14, -.5, .15] },
  { s: 10.5, hip: [3.0, .6, .1], o: [0, .1, -6.28], sp: [.5, 0, 0], L: W(3.15, .1, .25), R: W(2.7, .1, -.1), kL: [.2, -.1, 1], kR: [-.2, -.1, 1], hL: [.3, -.2, .5], hR: [-.35, -.55, .55], hd: [-.3, 0, 0], ease: eOut },
  { s: 11.0, hip: [3.0, .98, .1], o: [0, 0, -6.28], sp: [.05, 0, 0], L: W(3.15, .1, .15), R: W(2.85, .1, -.05), hL: [.3, -.3, .02], hR: [-.3, -.3, .02], hd: [-.25, 0, 0], look: [3, 1.5, 14] },
  { s: 11.5, hip: [3.0, 1.019, .1], o: [0, 0, -6.28], sp: [0, 0, 0], L: W(3.15, .1, .15), R: W(2.85, .1, -.05), hd: [0, .0, .25], look: [0, 1.5, 14] },
  { s: 12.0, hip: [3.0, 1.019, .1], hd: [0, 0, -.25], look: [-5, 1.4, 12] },
  { s: 12.5, hip: [3.0, 1.0, .1], sp: [.12, 0, 0], hd: [0, 0, 0], L: W(3.2, .1, .2), R: W(2.85, .1, -.1), look: [8, 1.3, 6] },
]);

const S_CEL_ = 22.9, CEL_ = V3(0, 0, 5.2);
// ---- Geometrie der Grätschen ----
const hy = (a, b) => Math.atan2(a, b);
const lerpAng = (a, b, k) => { let d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * k };
function tackles() {
  const out = []; const C = ARC_C;
  ORDER.forEach((id, k) => {
    const p = ARC[id], rad = V3(p[0] - C[0], 0, p[1] - C[1]).normalize();
    const tan = k === 0 ? V3(rad.z, 0, -rad.x) : V3(-rad.z, 0, rad.x);          // +x für den Ersten, sonst -x
    const d = tan.clone().add(rad).normalize(); d.y = 0;
    const ankle = V3(p[0], 0, p[1]);
    const sl = T.sl0 + k * T.period, c = sl + T.contact;
    const A = ankle.clone().sub(d.clone().multiplyScalar(T.lead));
    out.push({ id, k, d, ankle, A, sl, c, stop: sl + T.slideT, yaw: hy(d.x, d.z) });
  });
  return out;
}
export const TK = tackles();
const SL_V0 = 6.0, SL_A = SL_V0 / T.slideT;
const slideX = tau => tau <= 0 ? 0 : tau >= T.slideT ? SL_V0 * T.slideT / 2 : SL_V0 * tau - .5 * SL_A * tau * tau;

// Hermite-Weg: Entfernung nach u (0..1) mit Anfangs-/Endgeschwindigkeit
const herm = (x, L, d0, d1) => (x * x * x - 2 * x * x + x) * d0 + (-2 * x * x * x + 3 * x * x) * L + (x * x * x - x * x) * d1;
// Thorstens Bodenweg nach dem Ausweichen: Segmente
function groundPlan() {
  const segs = []; let pos = V3(3.0, 0, .1), yaw = 0, t = T.run0; const stand0 = V3(3.0, 0, .1);
  TK.forEach((k, i) => {
    const T1 = k.sl, L = k.A.distanceTo(pos), dir = k.A.clone().sub(pos).normalize();
    segs.push({ type: 'run', t0: t, t1: T1, from: pos.clone(), to: k.A.clone(), va: i === 0 ? 0 : 1.0, vb: 6.5, yaw0: yaw, yaw1: k.yaw, hold: i === 0 ? .25 : .0, popAt: i === 0 ? null : t });
    segs.push({ type: 'slide', t0: T1, t1: k.stop, A: k.A.clone(), d: k.d.clone(), yaw: k.yaw, k: i });
    pos = k.A.clone().add(k.d.clone().multiplyScalar(slideX(T.slideT))); yaw = k.yaw; t = k.stop;
  });
  segs.push({ type: 'run', t0: t, t1: S_CEL_, from: pos.clone(), to: CEL_.clone(), va: 0, vb: 0, yaw0: yaw, yaw1: 0, hold: 0, popAt: t, last: true });
  return { segs, stand: stand0 };
}
const GP = groundPlan();
export function thGround(s) {
  const segs = GP.segs; let g = segs[0];
  for (const sg of segs) { if (s >= sg.t0) g = sg; else break }
  if (s < segs[0].t0) return null;
  if (g.type === 'slide') { const tau = s - g.t0, x = slideX(tau), sp = tau >= T.slideT ? 0 : SL_V0 - SL_A * tau; return { type: 'slide', pos: g.A.clone().add(g.d.clone().multiplyScalar(x)), yaw: g.yaw, speed: sp, tau, k: g.k, slideW: sm(tau / .1) * 1 } }
  const u = cl((s - g.t0) / (g.t1 - g.t0)), Ld = g.to.distanceTo(g.from), T_ = g.t1 - g.t0;
  const dist = g.last ? Ld * eio(u) : herm(u, Ld, g.va * T_, g.vb * T_);
  const dir = Ld > 1e-6 ? g.to.clone().sub(g.from).normalize() : V3(0, 0, 1);
  const sp = g.last ? 0 : (herm(Math.min(1, u + .002), Ld, g.va * T_, g.vb * T_) - herm(Math.max(0, u - .002), Ld, g.va * T_, g.vb * T_)) / (Math.min(1, u + .002) - Math.max(0, u - .002)) / T_;
  const yaw = lerpAng(g.yaw0, g.yaw1, sm(u / (g.last ? 1 : .8)));
  const popW = g.popAt != null ? 1 - sm((s - g.popAt) / .38) : 0;
  return { type: 'run', pos: g.from.clone().add(dir.multiplyScalar(dist)), yaw, speed: sp, slideW: popW, dist, seg: g };
}
// kumulative Strecke für den Laufzyklus
let distTab = null;
function distAt(s) {
  if (!distTab) { distTab = []; let a = 0, prev = null; for (let x = T.run0; x <= 30; x += 1 / 120) { const g = thGround(x); if (prev) a += g.pos.distanceTo(prev); prev = g.pos.clone(); distTab.push(a) } }
  const i = cl((s - T.run0) * 120, 0, distTab.length - 1.001), i0 = Math.floor(i); return lerp(distTab[i0], distTab[i0 + 1], i - i0);
}
export function thorstenP(s, victimChest) {
  if (s < T.run0) { const P = evalTrack(DODGE, s); return P }
  const g = thGround(s); const look = victimChest || V3(0, 1.3, 8);
  const ph = distAt(s) / 3.1, amp = cl(g.speed / 5.5, .12, 1);
  const R = runPose({ pos: g.pos, yaw: g.yaw, ph, amp, look });
  if (g.slideW <= 0 && g.type === 'run') {
    if (s < T.run0 + .4) return blendP(evalTrack(DODGE, s), R, sm((s - T.run0) / .4));
    return R;
  }
  const Sd = slidePose({ pos: g.pos, yaw: g.yaw, look });
  return blendP(R, Sd, g.type === 'slide' ? sm(g.tau / .12) : g.slideW);
}

// ---- Schützen: Zeitplan der Schüsse (Weltzeit) und Fall ----
const FIRE = {
  michi: [8.0, 8.1, 8.2, 8.5, 8.6, 8.7, 9.0, 9.1, 9.2, 9.5, 9.6, 9.7, 10.0, 10.1, 10.2, 10.45, 10.55, 10.65],
  loises: [8.05, 8.15, 8.25, 8.35, 8.55, 8.65, 8.75, 9.05, 9.15, 9.25, 9.35, 9.55, 9.65, 9.75, 10.05, 10.15, 10.25, 10.6, 10.7],
  xari: [8.3, 9.55],
  lugga: [8.0, 8.07, 8.14, 8.21, 8.28, 8.35, 8.6, 8.67, 8.74, 8.81, 8.88, 9.2, 9.27, 9.34, 9.41, 9.48, 9.8, 9.87, 9.94, 10.01, 10.08, 10.4, 10.47, 10.54],
  rupp: [8.4, 8.9, 9.4, 9.9, 10.3],
};
export function recoilAt(id, s) { let r = 0; for (const f of FIRE[id]) { if (s >= f) r += Math.exp(-(s - f) / (id === 'xari' ? .25 : id === 'rupp' ? .12 : .05)) } return Math.min(r, 1.6) }
export const FIRE_T = FIRE;

// ---- Siuuu & Rote Karte ----
export const CEL = V3(0, 0, 5.2);
const CELEB = compile([
  { s: 22.9, hip: [0, 1.0, 5.2], o: [0, 0, 0], sp: [.1, 0, 0], L: W(.2, .1, 5.2), R: W(-.2, .1, 5.2), look: [0, 1.5, 12], hL: [.3, -.3, .02], hR: [-.3, -.3, .02], cl: [.8, .8] },
  { s: 23.25, hip: [0, .72, 5.2], o: [0, .25, 0], sp: [.45, 0, 0], L: W(.28, .1, 5.12), R: W(-.28, .1, 5.1), hL: [.4, -.1, -.35], hR: [-.4, -.1, -.35], kL: [.2, -.1, 1], kR: [-.2, -.1, 1], hd: [-.2, 0, 0], ease: eIn },
  { s: 23.55, hip: [0, 1.75, 5.2], o: [Math.PI * .5, -.05, 0], sp: [-.25, 0, 0], L: [.18, -.7, .1], R: [-.18, -.7, .1], hL: [.8, .2, .1], hR: [-.8, .2, .1], hd: [-.1, 0, 0], cl: [1, 1], kL: [.2, -.4, 1], kR: [-.2, -.4, 1], ease: eOut, look: [0, 1.5, -10] },
  { s: 23.9, hip: [0, 1.0, 5.2], o: [Math.PI, -.1, 0], sp: [-.3, 0, 0], hd: [-.4, 0, 0], L: W(.5, .1, 5.2), R: W(-.5, .1, 5.2), hL: [.6, -.45, .05], hR: [-.6, -.45, .05], eL: [.9, -.2, -.5], eR: [-.9, -.2, -.5], kL: [.4, -.4, 1], kR: [-.4, -.4, 1], cl: [1, 1], look: [0, 1.5, -10] },
  { s: 24.5, hip: [0, .97, 5.2], o: [Math.PI, 0, 0], sp: [-.35, 0, 0], hd: [-.45, 0, 0], L: W(.5, .1, 5.2), R: W(-.5, .1, 5.2), hL: [.62, -.42, .05], hR: [-.62, -.42, .05], look: [0, 1.7, -10] },
  { s: 25.2, hip: [0, .98, 5.2], o: [Math.PI - .5, 0, 0], sp: [-.1, 0, 0], hd: [0, 0, 0], L: W(.5, .1, 5.2), R: W(-.5, .1, 5.2), look: [3, 1.6, 4] },
  { s: 25.9, hip: [0, 1.0, 5.2], o: [Math.PI - .7, 0, 0], sp: [.05, 0, 0], hd: [.1, 0, 0], L: W(.3, .1, 5.2), R: W(-.3, .1, 5.2), hL: [.3, -.3, .02], hR: [-.3, -.3, .02], look: [3, 1.6, 4] },
  { s: 26.5, hip: [0, .98, 5.2], o: [Math.PI - .7, 0, 0], sp: [.15, 0, 0], hd: [.2, 0, 0], L: W(.3, .1, 5.2), R: W(-.3, .1, 5.2), hL: [.2, .55, .1], hR: [-.2, .55, .1], eL: [.6, .3, -.3], eR: [-.6, .3, -.3], cl: [.9, .9], look: [3, 1.6, 4] },
  { s: 40, hip: [0, .98, 5.2], o: [Math.PI - .7, 0, 0], sp: [.15, 0, 0], hd: [.2, 0, 0], L: W(.3, .1, 5.2), R: W(-.3, .1, 5.2), hL: [.2, .55, .1], hR: [-.2, .55, .1], eL: [.6, .3, -.3], eR: [-.6, .3, -.3], cl: [.9, .9], look: [3, 1.6, 4] },
]);
export const S_CEL = 22.9;
// Schiedsrichter: kommt von rechts, pfeift, zeigt Rot
export const REF = { pos0: V3(5.2, 0, 3.2), pos1: V3(1.9, 0, 3.8), t0: 23.3, t1: 24.4, whistle: 24.55, card: 24.9 };
function refP(s) {
  const u = cl((s - REF.t0) / (REF.t1 - REF.t0)), pos = REF.pos0.clone().lerp(REF.pos1, eio(u)); const walking = u > 0 && u < 1;
  const to = CEL.clone().sub(pos), yaw = Math.atan2(to.x, to.z) + lerp(.5, 0, sm(u * 1.5));
  const ph = (s - REF.t0) * 1.9;
  if (s < REF.t0) return { P: runPose({ pos: pos, yaw: Math.atan2(CEL.x - pos.x, CEL.z - pos.z) + .5, ph: 0, amp: .1 }), cardUp: 0 };
  const R = runPose({ pos, yaw, ph, amp: walking ? .35 : .03 });
  const up = sm((s - REF.whistle) / .35);
  const hip = R.hip, f = fwdOf(yaw), r = rightOf(yaw);
  if (up > 0) { // rechter Arm hoch mit Karte, linker zur Pfeife
    R.handR = hip.clone().add(f.clone().multiplyScalar(.28 * up)).add(r.clone().multiplyScalar(-.18)).add(V3(0, lerp(.1, 1.0, up), 0)); R.elbowR = R.handR.clone().add(r.clone().multiplyScalar(-.5)).add(V3(0, -.3, -.3));
    R.curlR = 1; R.spine = [R.spine[0] * (1 - up) + .12 * up, R.spine[1] * (1 - up) + .1 * up, 0];
  }
  const wh = sm((s - REF.whistle + .5) / .3) * (1 - sm((s - REF.whistle - .6) / .3));
  if (wh > 0) { R.handL = hip.clone().add(f.clone().multiplyScalar(.2)).add(r.clone().multiplyScalar(lerp(.3, -.0, wh))).add(V3(0, lerp(-.1, .62, wh), 0)); R.elbowL = R.handL.clone().add(r.clone().multiplyScalar(.5)).add(V3(0, -.3, -.3)); R.curlL = 1 }
  R.lookAt = V3(CEL.x, 1.55, CEL.z); R.lookMax = 1.3;
  return { P: R, cardUp: up };
}

// ---- Fall der Opfer ----
const VAR = { rupp: { spin: 0, vy: 3.3 }, lugga: { spin: 0, vy: 3.4 }, xari: { spin: 1, vy: 5.4 }, loises: { spin: 0, vy: 3.6 }, michi: { spin: 1, vy: 5.6 } };
function fallP(F, tk, s, gunObj) {
  const id = tk.id, tau = s - tk.c, v = VAR[id], pos = V3(ARC[id][0], 0, ARC[id][1]);
  const P0 = tk.P0, q0 = quatYPR(P0.yaw, P0.pitch || 0, P0.roll || 0), A = tk.d.clone().cross(V3(0, 1, 0)).normalize();
  const air = 2 * v.vy / 9.8, thEnd = 1.95 + (v.spin ? Math.PI * 2 : 0), u = cl(tau / Math.max(air, .55));
  const th = thEnd * (1 - Math.pow(1 - u, 2.2)) * (tau > 0 ? 1 : 0);
  const q = new THREE.Quaternion().setFromAxisAngle(A, th).multiply(q0);
  const lie = .24, yb = P0.hip.y + v.vy * tau - 4.9 * tau * tau; let hy_ = Math.max(lie, yb);
  if (tau > air + .05) hy_ = lie + Math.max(0, .08 * Math.exp(-(tau - air) * 5) * Math.cos((tau - air) * 18));
  const hip = V3(P0.hip.x + tk.d.x * 1.6 * (1 - Math.exp(-tau * 2.2)) * (v.spin ? 1.3 : 1), hy_, P0.hip.z + tk.d.z * 1.6 * (1 - Math.exp(-tau * 2.2)) * (v.spin ? 1.3 : 1));
  const dec = Math.exp(-tau / .6), fl = (a, b) => Math.sin(tau * 9 + a) * .13 * dec + b;
  const lo = (x, y, z) => V3(x, y, z).applyQuaternion(q).add(hip);
  const P = { hip, q, spine: [.3 * dec - .1, 0, 0], neck: [-.2 * dec, 0, 0], head: [-.25 * dec, Math.sin(tau * 4) * .2 * dec, 0] };
  P.footL = lo(.22, -.62 + fl(0, 0), .22 * dec + .1); P.footR = lo(-.22, -.7 + fl(2, 0), -.1 + .12 * dec);
  P.kneeL = lo(.2, -.2, 1); P.kneeR = lo(-.2, -.2, 1);
  P.handL = lo(.75, .35 + fl(1, 0), .1); P.handR = lo(-.75, .3 + fl(3, 0), .1); P.elbowL = lo(.6, .2, -.6); P.elbowR = lo(-.6, .2, -.6);
  P.curlL = P.curlR = .15;
  return P;
}
function gunFlight(tk, s, gunObj) {
  const g0 = tk.gun0, tau = s - tk.c; if (!g0) return;
  const d = tk.d, v0 = d.clone().multiplyScalar(4.2).add(V3(0, 4.0, 0)).add(V3(-d.z, 0, d.x).multiplyScalar(.8));
  const disc = v0.y * v0.y + 2 * 9.8 * (g0.p.y - .07), tL = (v0.y + Math.sqrt(disc)) / 9.8;
  const t1 = Math.min(tau, tL), p = g0.p.clone().add(v0.clone().multiplyScalar(t1)); p.y = g0.p.y + v0.y * t1 - 4.9 * t1 * t1;
  if (tau > tL) { const k = tau - tL, slide = 1 - Math.pow(1 - cl(k / .6), 2); p.x += v0.x * .18 * slide; p.z += v0.z * .18 * slide }
  gunObj.position.copy(p);
  const ax = V3(.4, .8, .45).normalize(); const spin = Math.min(t1, tL) * (tk.id === 'xari' ? 9 : 6.5);
  gunObj.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(ax, spin).multiply(g0.q));
  if (tau > tL) { // flach legen
    const lay = new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), Math.PI / 2).premultiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), spin)); gunObj.quaternion.slerp(lay, sm((tau - tL) / .2) * .85); gunObj.position.y = .06 + sm((tau - tL) / .2) * 0;
  }
}


// ---- Kugeln, Mündungsfeuer, Staub ----
const BUL_V = 95;
function setupFx(F, scene, shooterAt) {
  const th = F.chars.thorsten, STEP = 1 / 60, S0 = 7.6, S1 = 13.0, grid = [];
  const NM = [['Head', .15], ['Spine2', .26], ['Hips', .22], ['LeftLeg', .13], ['RightLeg', .13], ['LeftFoot', .11], ['RightFoot', .11], ['LeftHand', .1], ['RightHand', .1], ['LeftForeArm', .1], ['RightForeArm', .1], ['Spine', .24]];
  for (let s = S0; s <= S1 + STEP; s += STEP) { applyPose(th, F.thAt(s)); grid.push(NM.map(([n]) => th.b[n].getWorldPosition(V3()))) }
  const clearance = (m, d, sf) => {
    let best = 9; const j0 = Math.max(0, Math.floor((sf - S0) / STEP)), j1 = Math.min(grid.length - 2, j0 + Math.ceil(.5 / STEP));
    for (let j = j0; j <= j1; j++) {
      const sj = Math.max(S0 + j * STEP, sf), dtp = S0 + (j + 1) * STEP - sj; if (dtp <= 0) continue; const pb = m.clone().addScaledVector(d, BUL_V * (sj - sf));
      for (let k = 0; k < NM.length; k++) {
        const P0 = grid[j][k].clone().lerp(grid[j + 1][k], (sj - (S0 + j * STEP)) / STEP), P1 = grid[j + 1][k], vP = P1.clone().sub(grid[j][k]).multiplyScalar(1 / STEP);
        const r0 = pb.clone().sub(P0), vr = d.clone().multiplyScalar(BUL_V).sub(vP), vv = vr.lengthSq(); const ts = vv > 1e-9 ? cl(-r0.dot(vr) / vv, 0, dtp) : 0;
        const dist = r0.addScaledVector(vr, ts).length() - NM[k][1]; if (dist < best) best = dist;
      }
    }
    return best;
  };
  const R = rng(77), bullets = [], impacts = [];
  const cands = []; for (let a = -9; a <= 9; a += .6) for (let b = -6; b <= 6; b += .6) cands.push([a, b, Math.hypot(a, b)]); cands.sort((x, y) => x[2] - y[2]);
  F.fireList = [];
  for (const id of ORDER) {
    for (const sf of FIRE[id]) {
      const P = shooterAt(id, sf); applyPose(F.chars[id], P); const go = F.guns[id]; go.updateMatrixWorld(true);
      const m = go.localToWorld(go.userData.muzzle.clone()), d0 = V3(0, 0, 1).applyQuaternion(go.getWorldQuaternion(new THREE.Quaternion())).normalize();
      const up = V3(0, 1, 0), rt = up.clone().cross(d0).normalize(), upv = d0.clone().cross(rt).normalize();
      const spread = () => (R() - .5) * .006;
      let pick = d0.clone(), c0 = clearance(m, d0, sf), info = 0;
      const hero = sf > 10.35 && sf < 10.75; const need = hero ? .13 : id === 'xari' ? .34 : .24;
      if (c0 < need || hero) { for (const [a, b] of cands) { if (hero && a > 0) continue; const d = d0.clone().addScaledVector(rt, Math.tan(a * Math.PI / 180)).addScaledVector(upv, Math.tan(b * Math.PI / 180)).normalize(); if (clearance(m, d, sf) >= need) { pick = d; info = Math.hypot(a, b); break } } }
      pick.addScaledVector(rt, spread()).addScaledVector(upv, spread()).normalize();
      let end = 70; if (pick.y < -.002) { const th_ = -m.y / pick.y; if (th_ < end) { end = th_; impacts.push({ s: sf + th_ / BUL_V, pos: m.clone().addScaledVector(pick, th_) }) } }
      bullets.push({ m, d: pick, v: BUL_V, sf, end, w: id === 'xari' ? .2 : .1, len: id === 'xari' ? 5 : 3.2, id, dev: info, clear: clearance(m, pick, sf) }); F.fireList.push({ id, sf, tf: tOfS(sf), m });
    }
  }
  F.bullets = bullets;
  const tracers = makeTracers(scene, bullets.length + 10), flashes = makeFlashes(scene, ORDER), dust = makeDust(scene);
  F.dust = dust;
  // Staub-Emitter
  const Rd = rng(5), add = (s0, pos, vel, o = {}) => dust.add({ s0, pos, vel, ...o });
  const burst = (s0, pos, n, spd, o = {}) => { for (let i = 0; i < n; i++) { const a = Rd() * 6.283, v = spd * (.4 + Rd()); add(s0 + Rd() * .05, pos.clone().add(V3(Math.cos(a) * .2, .05, Math.sin(a) * .2)), V3(Math.cos(a) * v, 0, Math.sin(a) * v), { size0: .25, size1: o.size1 ?? 1.5, life: o.life ?? 1.2, a0: o.a0 ?? .45, rot: Rd() * 6, rs: (Rd() - .5) * 1.2, up: .35 + Rd() * .4 }) } };
  for (const tk of TK) {
    const N = 70; for (let i = 0; i < N; i++) { const tau = i / N * (T.slideT + .25), pp = tk.A.clone().add(tk.d.clone().multiplyScalar(slideX(tau))); const side = V3(-tk.d.z, 0, tk.d.x).multiplyScalar(Rd() < .5 ? 1 : -1); add(tk.sl + tau, pp.add(V3(0, .08, 0)), side.multiplyScalar(.4 + Rd() * 1.8).addScaledVector(tk.d, 2.5 * (1 - tau / 1.1)), { size0: .3, size1: 1.0 + Rd() * 1.4, life: .9 + Rd() * .8, a0: .5, rot: Rd() * 6, rs: (Rd() - .5), up: .6 + Rd() * .8 }) }
    const v = VAR[tk.id], air = 2 * v.vy / 9.8; burst(tk.c + air + .05, V3(ARC[tk.id][0] + tk.d.x * 1.6, 0, ARC[tk.id][1] + tk.d.z * 1.6), 16, 2.2, { size1: 1.8, a0: .5 });
  }
  burst(10.45, V3(3.0, 0, .1), 14, 1.8, { size1: 1.4 }); burst(23.9, V3(0, 0, 5.2), 14, 2, { size1: 1.5 });
  for (const im of impacts) { burst(im.s, im.pos.clone().setY(0), 5, 1.4, { size1: 1.1, life: 1.0, a0: .4 }) }
  // Wind-Staubschleier in der Arena
  for (let i = 0; i < 90; i++) { const p = V3(-30 + Rd() * 60, .3 + Rd() * 3.5, -20 + Rd() * 50); add(0, p, V3(1.2 + Rd(), 0, .2 + Rd() * .4), { size0: 4 + Rd() * 5, size1: 6 + Rd() * 5, life: 80, a0: .035, rot: Rd() * 6, rs: .01, drag: 0, up: 0 }) }
  const fireBy = {}; for (const f of F.fireList) (fireBy[f.id] = fireBy[f.id] || []).push(f);
  F.updateFx = (t, s, cam) => {
    tracers.update(bullets, s, cam); dust.update(s);
    for (const id of ORDER) {
      const fl = flashes[id], arr = fireBy[id]; let cur = null; for (const f of arr) { if (f.sf <= s) cur = f; else break }
      const age = cur ? t - cur.tf : 9, I = age >= 0 && age < .085 ? 1 - age / .085 : 0, go = F.guns[id];
      fl.sp.visible = I > 0 && s < TK.find(k => k.id === id).c; fl.lt.intensity = fl.sp.visible ? 220 * I : 0;
      if (fl.sp.visible) { const mz = go.localToWorld(go.userData.muzzle.clone()); fl.sp.position.copy(mz); fl.lt.position.copy(mz); const sc = (id === 'xari' ? 1.6 : id === 'rupp' ? 1.1 : .75) * (.7 + .5 * I); fl.sp.scale.set(sc, sc, 1); fl.sp.material.rotation = (cur.sf * 91) % 6.28 }
    }
  };
}

// ---- Aufbau ----
export function buildFilm(scene, world) {
  const F = { chars: {}, guns: {}, T, TK };
  for (const id of FACE_IDS) { F.chars[id] = makeChar(id, OUT[id]); scene.add(F.chars[id].root) }
  F.chars.ref = makeChar('ref', { outfit: 'kit', top: 0x141416, pants: 0x141416, sock: 0x141416, trim: 0xd6b300, shoe: 0x0a0a0a, hairColor: [38, 28, 20], gloves: undefined }); scene.add(F.chars.ref.root);
  for (const id of ORDER) { const g = makeGun(GUN[id]); scene.add(g); F.guns[id] = g }
  // Karte, Pfeife
  const card = new THREE.Mesh(new THREE.BoxGeometry(.1, .14, .004), new THREE.MeshStandardMaterial({ color: 0xd01414, roughness: .5, emissive: 0x300000 })); card.castShadow = true; scene.add(card); F.card = card;
  const whistle = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .035, 8), new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: .9, roughness: .3 })); whistle.rotation.z = Math.PI / 2; scene.add(whistle); F.whistle = whistle;
  F.thP = null; F.vP = {};
  const chest = (s) => { const g = F.thAt(s); return g.hip.clone().add(V3(0, .45, 0)) };
  const thAll = s => { if (s >= S_CEL) return evalTrack(CELEB, s); if (s > S_CEL - .22) { const k0 = TK[TK.length - 1]; const a = thorstenP(Math.min(s, S_CEL - .001), V3(ARC[k0.id][0], 1.1, ARC[k0.id][1])), b = evalTrack(CELEB, S_CEL); return blendP(a, b, sm((s - (S_CEL - .22)) / .22)) } const k = TK.find(k => k.sl > s - .01 && s < k.c + .6) || TK[TK.length - 1]; const vc = V3(ARC[k.id][0], 1.1, ARC[k.id][1]); return s < T.run0 ? evalTrack(DODGE, s) : thorstenP(s, vc) };
  F.thAt = thAll;
  const aimPoint = s => { const P = F.thAt(Math.max(0, s - .18)); return P.hip.clone().add(V3(0, .4, 0)) };
  // Opfer: Pose beim Kontakt vorab berechnen (für Fall und Waffenflug)
  const shooterAt = (id, s, aim) => shooterPose({ pos: V3(ARC[id][0], 0, ARC[id][1]), aimAt: aim || aimPoint(s), gunObj: F.guns[id], t: s, seed: ARC[id][0], recoil: recoilAt(id, s) });
  for (const tk of TK) { tk.P0 = shooterAt(tk.id, tk.c); const ch = F.chars[tk.id]; applyPose(ch, tk.P0); const go = F.guns[tk.id]; tk.gun0 = { p: go.position.clone(), q: go.quaternion.clone() } }
  F.update = s => {
    for (const id of ORDER) {
      const tk = TK.find(k => k.id === id), ch = F.chars[id], go = F.guns[id];
      if (s < tk.c) { const P = shooterAt(id, s); applyPose(ch, P); F.vP[id] = P }
      else { const P = fallP(F, tk, s, go); applyPose(ch, P); gunFlight(tk, s, go); F.vP[id] = P }
    }
    const th = F.chars.thorsten; const P = thAll(s); applyPose(th, P); F.thP = P;
    const rf = refP(s); applyPose(F.chars.ref, rf.P);
    // Karte in die rechte Hand, Pfeife am Mund
    const rh = F.chars.ref.b.RightHand.getWorldPosition(V3()); F.card.visible = s >= REF.whistle && s < 40; F.card.position.copy(rh).add(V3(0, .1 * sm((s - REF.whistle) / .35), 0)); F.card.quaternion.copy(F.chars.ref.root.quaternion); F.card.rotateY(Math.PI / 2 * 0);
    const hd = F.chars.ref.b.Head.localToWorld(V3(.0, .035, .095)); F.whistle.position.copy(hd); F.whistle.quaternion.copy(F.chars.ref.root.quaternion);
  };
  F.focus = () => (F.thP ? F.thP.hip.clone() : V3(0, 1, 0));
  setupFx(F, scene, shooterAt);
  return F;
}

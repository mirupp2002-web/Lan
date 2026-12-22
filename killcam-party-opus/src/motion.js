// Bewegungsbausteine: jede Funktion liefert eine Pose P für applyPose()
import * as THREE from 'three';
import { V3, cl, lerp, sm, eio, eOut, eIn } from './util.js';
import { quatYPR, fwdOf, rightOf, standLegs, GROUND_ANKLE } from './anim.js';

const UPV = V3(0, 1, 0);
export const HIPY = 1.019;   // Hüfthöhe der Ruhepose (Stand mit gestreckten Beinen)
const A = (v, w, k) => v.clone().lerp(w, k);
const hold = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));
// Figur-Raum -> Welt (x=links, y=oben, z=vorn) für eine Wurzelorientierung q um hip
export const loc = (hip, q, x, y, z) => V3(x, y, z).applyQuaternion(q).add(hip);

// ----- Schütze -----
// o: { pos (Boden), aimAt (Weltpunkt), gun, recoil, t, seed }
export function shooterPose(o) {
  const to = o.aimAt.clone().sub(o.pos); const aimYaw = Math.atan2(to.x, to.z);
  const yaw = aimYaw - (o.blade ?? .5);
  const br = Math.sin(o.t * 1.9 + (o.seed || 0)) * .5 + .5, sw = Math.sin(o.t * .7 + (o.seed || 0) * 2.1);
  const hipY = (o.hipY ?? .93) - br * .006; const f = fwdOf(yaw), r = rightOf(yaw);
  const hip = o.pos.clone().add(V3(0, hipY, 0)).add(f.clone().multiplyScalar(-.05)).add(r.clone().multiplyScalar(.02 * sw));
  const L = standLegs(null, hip, yaw, { width: o.width ?? .36, stagger: o.stagger ?? .26 });
  const rec = o.recoil || 0;
  const P = { hip, yaw, pitch: .06 + rec * .03, ...L, spine: [.13 + rec * .05, .5, 0], neck: [-.04, 0, 0], head: [0, 0, 0], lookAt: o.aimAt.clone().add(V3(0, 1.45 - o.aimAt.y, 0)).add(V3(0, 0, 0)), lookMax: 1.3 };
  // Knie: nach vorn, vorderes Bein stärker gebeugt
  P.kneeL = L.footL.clone().add(f.clone().multiplyScalar(1)).add(V3(0, .55, 0)).add(r.clone().multiplyScalar(-.15)); P.kneeR = L.footR.clone().add(f.clone().multiplyScalar(1)).add(V3(0, .5, 0)).add(r.clone().multiplyScalar(.12));
  P.toeL = fwdOf(aimYaw + .1).add(V3(0, -.35, 0)); P.toeR = fwdOf(aimYaw - .5).add(V3(0, -.35, 0));
  const g = V3(0, 1.43, 0).add(o.pos); // ungefährer Schulterpunkt
  const dir = o.aimAt.clone().sub(g).normalize();
  // leichte Schwankung der Waffe
  const jig = V3(Math.sin(o.t * 2.3 + (o.seed || 0)) * .004, Math.cos(o.t * 1.7 + (o.seed || 0)) * .004, 0);
  P.gun = { obj: o.gunObj, aim: dir.add(jig).normalize(), recoil: rec, cant: o.cant || 0 };
  return P;
}

// ----- Keyframe-Bahnen -----
// Key: { s, hip:[x,y,z] (Welt), o:[yaw,pitch,roll], sp, nk, hd:[x,y,z], L,R (Fuß), hL,hR (Hand), kL,kR (Knie-Pol), eL,eR (Ellbogen-Pol), cl:[l,r], look:[x,y,z] (Welt) , ease }
// Gliedmaßen: [x,y,z] = Figurraum relativ zur Hüfte (x=links,y=oben,z=vorn); {w:[x,y,z]} = Weltposition
const FIELDS = ['hip', 'o', 'sp', 'nk', 'hd', 'L', 'R', 'hL', 'hR', 'kL', 'kR', 'eL', 'eR', 'cl'];
export const DEF = { hip: [0, 1.019, 0], o: [0, 0, 0], sp: [0, 0, 0], nk: [0, 0, 0], hd: [0, 0, 0], L: [.1, -.92, 0], R: [-.1, -.92, 0], hL: [.3, -.3, .02], hR: [-.3, -.3, .02], kL: [.12, -.35, 1], kR: [-.12, -.35, 1], eL: [.55, -.1, -.5], eR: [-.55, -.1, -.5], cl: [.25, .25] };
export function compile(keys) { let prev = { ...DEF }; return keys.map(k => { const n = { ...prev, ...k }; prev = n; return n }) }
const qk = o => quatYPR(o[0], o[1], o[2]);
const toW = (v, hip, q) => v.w ? V3(...v.w) : V3(v[0], v[1], v[2]).applyQuaternion(q).add(hip);
export function evalTrack(keys, s, outP = {}) {
  let i = 0; while (i < keys.length - 2 && s > keys[i + 1].s) i++;
  const a = keys[i], b = keys[i + 1]; let u = cl((s - a.s) / (b.s - a.s)); u = (b.ease || sm)(u);
  const ma = (x, y) => x.map((v, j) => lerp(v, y[j], u));
  const hip = V3(...ma(a.hip, b.hip)); const q = qk(a.o).slerp(qk(b.o), u);
  const P = outP; P.hip = hip; P.q = q;
  const sp = ma(a.sp, b.sp); P.spine = sp; P.neck = ma(a.nk, b.nk); P.head = ma(a.hd, b.hd);
  const lw = (f) => { const A = toW(a[f], hip, q), B = toW(b[f], hip, q); return A.lerp(B, u) };
  P.footL = lw('L'); P.footR = lw('R'); P.handL = lw('hL'); P.handR = lw('hR');
  P.kneeL = lw('kL'); P.kneeR = lw('kR'); P.elbowL = lw('eL'); P.elbowR = lw('eR');
  const c = ma(a.cl, b.cl); P.curlL = c[0]; P.curlR = c[1];
  if (a.look || b.look) { const la = a.look ? V3(...a.look) : null, lb = b.look ? V3(...b.look) : null; P.lookAt = la && lb ? la.lerp(lb, u) : (la || lb); P.lookMax = 1.6 }
  return P;
}

// ----- Pose-Mischen -----
export function blendP(A, B, w) {
  if (w <= 0) return A; if (w >= 1) return B;
  const P = {}; const arr = (a, b) => a.map((x, i) => lerp(x, b[i], w));
  P.hip = A.hip.clone().lerp(B.hip, w); const qa = A.q || quatYPR(A.yaw || 0, A.pitch || 0, A.roll || 0), qb = B.q || quatYPR(B.yaw || 0, B.pitch || 0, B.roll || 0); P.q = qa.clone().slerp(qb, w);
  for (const k of ['spine', 'neck', 'head']) P[k] = arr(A[k] || [0, 0, 0], B[k] || [0, 0, 0]);
  for (const k of ['footL', 'footR', 'handL', 'handR', 'kneeL', 'kneeR', 'elbowL', 'elbowR']) P[k] = A[k].clone().lerp(B[k], w);
  P.curlL = lerp(A.curlL ?? .25, B.curlL ?? .25, w); P.curlR = lerp(A.curlR ?? .25, B.curlR ?? .25, w);
  const la = A.lookAt, lb = B.lookAt; if (la || lb) { P.lookAt = (la || lb).clone().lerp(lb || la, w); P.lookMax = 1.6 }
  if (B.gun || A.gun) P.gun = w < .5 ? A.gun : B.gun;
  if (P.toeL = A.toeL && B.toeL ? A.toeL.clone().lerp(B.toeL, w) : (A.toeL || B.toeL)) P.toeR = A.toeR && B.toeR ? A.toeR.clone().lerp(B.toeR, w) : (A.toeR || B.toeR);
  return P;
}

// ----- Laufen: o { pos (Boden), yaw, ph (Zyklen), amp } -----
export function runPose(o) {
  const { pos, yaw, ph } = o, amp = o.amp ?? 1, f = fwdOf(yaw), r = rightOf(yaw);
  const hipY = 1.019 - .115 * amp + Math.cos(4 * Math.PI * ph) * .03 * amp;
  const hip = pos.clone().add(V3(0, hipY, 0));
  const leg = (p, side) => { // side: +1 links, -1 rechts
    p = p - Math.floor(p); const ST = .38; let z, y, tp;
    if (p < ST) { const u = p / ST; z = lerp(.5, -.5, u) * amp; y = 0; tp = lerp(.15, -.5, u * u) }
    else { const u = (p - ST) / (1 - ST); z = lerp(-.5, .5, eio(u)) * amp; y = Math.pow(Math.sin(Math.PI * u), .85) * .42 * amp; tp = lerp(-.8, .25, u) }
    const w = pos.clone().add(f.clone().multiplyScalar(z)).add(r.clone().multiplyScalar(-side * .11)); w.y = GROUND_ANKLE + y;
    return { w, tp, y };
  };
  const L = leg(ph, 1), R = leg(ph + .5, -1);
  const P = { hip, yaw, pitch: .2 * amp, roll: Math.sin(2 * Math.PI * ph) * .04 * amp };
  P.footL = L.w; P.footR = R.w; P.toeL = f.clone().add(V3(0, L.tp, 0)); P.toeR = f.clone().add(V3(0, R.tp, 0));
  P.kneeL = L.w.clone().add(f.clone().multiplyScalar(1)).add(V3(0, .45 + L.y, 0)).add(r.clone().multiplyScalar(-.1)); P.kneeR = R.w.clone().add(f.clone().multiplyScalar(1)).add(V3(0, .45 + R.y, 0)).add(r.clone().multiplyScalar(.1));
  const c = Math.cos(2 * Math.PI * ph), at = (side, s) => hip.clone().add(r.clone().multiplyScalar(-side * .30)).add(f.clone().multiplyScalar(.12 + .40 * s * amp)).add(V3(0, .30 + .16 * Math.max(0, s) * amp - .1, 0));
  P.handR = at(-1, c); P.handL = at(1, -c);
  P.elbowR = hip.clone().add(r.clone().multiplyScalar(.5)).add(f.clone().multiplyScalar(-.7)).add(V3(0, .3, 0)); P.elbowL = hip.clone().add(r.clone().multiplyScalar(-.5)).add(f.clone().multiplyScalar(-.7)).add(V3(0, .3, 0));
  P.curlL = P.curlR = .9;
  P.spine = [.1 * amp, -Math.sin(2 * Math.PI * ph) * .18 * amp, 0]; P.neck = [-.08 * amp, 0, 0]; P.head = [-.05, 0, 0];
  if (o.look) { P.lookAt = o.look; P.lookMax = 1.2 }
  return P;
}

// ----- Grätsche: o { pos (Hüftprojektion am Boden), yaw (Rutschrichtung), look } -----
export function slidePose(o) {
  const { pos, yaw } = o, f = fwdOf(yaw), r = rightOf(yaw);
  const hip = pos.clone().add(V3(0, .26, 0));
  const P = { hip, yaw, pitch: -.62, roll: -.38, spine: [-.45, .0, .0], neck: [.3, 0, 0], head: [.1, 0, 0] };
  P.footR = pos.clone().add(f.clone().multiplyScalar(.9)).add(r.clone().multiplyScalar(-.08)); P.footR.y = .14;
  P.footL = pos.clone().add(f.clone().multiplyScalar(-.28)).add(r.clone().multiplyScalar(.32)); P.footL.y = .11;
  P.kneeR = P.footR.clone().add(V3(0, .5, 0)).add(f.clone().multiplyScalar(-.2)); P.kneeL = hip.clone().add(f.clone().multiplyScalar(.45)).add(r.clone().multiplyScalar(.1)).add(V3(0, .55, 0));
  P.toeR = f.clone().add(V3(0, .7, 0)); P.toeL = f.clone().multiplyScalar(-1).add(V3(0, -.2, 0));
  P.handR = hip.clone().add(r.clone().multiplyScalar(-.7)).add(f.clone().multiplyScalar(.15)).add(V3(0, .1, 0)); P.handL = hip.clone().add(r.clone().multiplyScalar(.2)).add(f.clone().multiplyScalar(-.55)).add(V3(0, .75, 0));
  P.elbowR = P.handR.clone().add(V3(0, -.3, -.2)); P.elbowL = P.handL.clone().add(V3(.3, .1, -.2));
  P.curlL = .3; P.curlR = .3;
  if (o.look) { P.lookAt = o.look; P.lookMax = 1.3 }
  return P;
}

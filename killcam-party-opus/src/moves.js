// Tanzbewegungen. Alles ist eine Funktion des Tanz-Beats b. Lokale Achsen der Figur: x = links, y = oben, z = vorn.
import * as THREE from 'three';
import { V3, cl, lerp, sm, eio } from './util.js';
import { quatYPR, fwdOf } from './anim.js';
import { compile, evalTrack, blendP } from './motion.js';

const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs;
export const fr = b => b - Math.floor(b);
export const pulse = b => .5 - .5 * cos(2 * PI * b);            // 0 auf dem Beat, 1 dazwischen
const tri = b => { const f = fr(b / 2) * 2; return f < 1 ? sm(f * 1.5) : 1 - sm((f - 1) * 1.5) }; // 0/1-Wechsel je Beat, mit Halt

// o.pos/o.yaw: Standplatz; hip/L/R in Standplatz-Achsen (y über Boden), hL/hR relativ zur Hüfte in Körperachsen
export function mk(o) {
  const { pos, yaw } = o, Q0 = quatYPR(yaw), w = (v, dy = 0) => V3(v[0], v[1] + dy, v[2]).applyQuaternion(Q0).add(pos);
  const t = o.t || [0, 0, 0], q = Q0.clone().multiply(quatYPR(t[0], t[1], t[2])), hip = w(o.hip || [0, .98, 0]), bl = v => V3(...v).applyQuaternion(q).add(hip);
  const L = o.L || [.13, 0, 0], R = o.R || [-.13, 0, 0], P = { hip, q, spine: o.sp || [0, 0, 0], neck: o.nk || [0, 0, 0], head: o.hd || [0, 0, 0] };
  P.footL = w(L, .1); P.footR = w(R, .1); P.kneeL = w(o.kL || [L[0] * 1.6, .55, 1.2 + L[2]]); P.kneeR = w(o.kR || [R[0] * 1.6, .55, 1.2 + R[2]]);
  P.handL = bl(o.hL || [.3, -.12, .05]); P.handR = bl(o.hR || [-.3, -.12, .05]); P.elbowL = bl(o.eL || [.75, .1, -.4]); P.elbowR = bl(o.eR || [-.75, .1, -.4]);
  P.toeL = V3(...(o.tL || [.25, -.35, 1])).applyQuaternion(Q0); P.toeR = V3(...(o.tR || [-.25, -.35, 1])).applyQuaternion(Q0);
  P.curlL = o.cL ?? .5; P.curlR = o.cR ?? .5; if (o.look) { P.lookAt = o.look; P.lookMax = 1.1 } return P;
}
const base = (o, e) => mk({ ...o, ...e });

export const MOVES = {
  // steht da, wippt höchstens mit dem Kopf (amp)
  bob: (b, o) => { const a = o.amp ?? 0, p = pulse(b); return base(o, { hip: [0, .985 - .035 * a * (1 - p), 0], hd: [.28 * a * (1 - p), 0, 0], sp: [.05 + .06 * a * (1 - p), 0, 0] }) },
  // Rupp: Saturday Night Fever, Finger zur Decke und schräg runter
  fever: (b, o) => { const u = tri(b), h = lerp(-1, 1, u), p = pulse(b); return base(o, { hip: [.10 * h, .93 + .04 * p, 0], t: [-.25 * h, 0, .10 * h], sp: [.05, -.3 * h, -.22 * h], L: [.27, 0, 0], R: [-.27, .0, .05], hR: [lerp(.12, -.42, u), lerp(-.12, .93, u), lerp(.33, .12, u)], eR: [-.8, lerp(-.2, .7, u), .2], hL: [.27, .02, .06], eL: [.9, .1, -.5], hd: [-.12 * u, -.25 * h, 0], cR: .1, cL: .9 }) },
  // Lugga: Floss
  floss: (b, o) => { const c = b * 1.0, h = sin(PI * c * 2 / 1), k = cl(cos(PI * (c - .25)) * 2.2, -1, 1), sw = sin(PI * 2 * c / 1), x = .42 * sw; return base(o, { hip: [-.13 * sw, .95 - .03 * abs(h), 0], t: [0, 0, -.10 * sw], sp: [.06, 0, .16 * sw], L: [.18, 0, 0], R: [-.18, 0, 0], hL: [.12 + x, .0, .26 * k + .02], hR: [-.12 + x, .0, -.26 * k + .02], eL: [.7, .5, -.1], eR: [-.7, .5, -.1], cL: 1, cR: 1 }) },
  // Loises: Running Man
  run: (b, o) => { const f = fr(b), n = Math.floor(b) % 2, up = Math.pow(sin(PI * cl(f * 1.15)), .8), s1 = lerp(.02, -.38, sm(f)), A = [.12, .42 * up, .26 * up + .02], B = [-.12, 0, s1]; const l = n ? A : [.12, 0, s1], r = n ? [-.12, 0, s1] : [-.12, A[1], A[2]]; const a = n ? 1 : -1, w = up; return base(o, { hip: [0, .93 + .07 * up, -.03], sp: [.22, a * .25 * w, 0], hd: [-.12 + .15 * (1 - up), 0, 0], L: l, R: r, hL: [.24, .18 + a * -.16 * w, .30 - .3 * a * w * -1 * .5], hR: [-.24, .18 + a * .16 * w, .30 - .3 * a * w * .5], eL: [.5, -.2, -.6], eR: [-.5, -.2, -.6], cL: 1, cR: 1 }) },
  // Loises 2: Ententanz (Flügel)
  duck: (b, o) => { const p = pulse(b * 2), t = sin(PI * b); return base(o, { hip: [.05 * t, .74 + .05 * p, -.1], t: [.35 * t, 0, 0], sp: [.45, 0, .1 * t], hd: [-.35 + .2 * p, 0, 0], L: [.24, 0, 0], R: [-.24, 0, 0], hL: [.17, .36, .12], hR: [-.17, .36, .12], eL: [.7, lerp(-.25, .85, p), .05], eR: [-.7, lerp(-.25, .85, p), .05], cL: .9, cR: .9 }) },
  // Xari: Headspin mit Kappe
  headspin: (b, o) => { const a = b * PI * .95, sp = .55 + .25 * sin(PI * b / 2), q = quatYPR(a).multiply(quatYPR(0, 0, PI)), hip = V3(o.pos.x, o.pos.y + .845, o.pos.z), bl = (x, y, z) => V3(x, y, z).applyQuaternion(q).add(hip);
    const push = Math.pow(abs(sin(PI * b / 2)), .6), hy = -(.845 - .06); const P = { hip, q, spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], point: .8, curlL: .1, curlR: .1 };
    P.footL = bl(sp, -.76, .22 * sin(PI * b)); P.footR = bl(-sp, -.76, -.22 * sin(PI * b)); P.kneeL = bl(sp * .6, -.3, 1); P.kneeR = bl(-sp * .6, -.3, 1);
    P.handL = bl(lerp(.6, .40, 1 - push), lerp(.45, -hy - .02, 1 - push), .1); P.handR = bl(-lerp(.6, .40, 1 - push), lerp(.45, -hy - .02, 1 - push), .1); P.elbowL = bl(.8, .3, -.4); P.elbowR = bl(-.8, .3, -.4); return P },
  // Michi: Kasatschok
  kasa: (b, o) => { const f = fr(b), n = Math.floor(b) % 2, k = sin(PI * cl(f * 1.2)); const A = [.12, .30 * k, lerp(.02, .80, k)], B = [-.10, 0, -.02]; return base(o, { hip: [0, .50 + .10 * k, -.16], t: [0, -.12, 0], sp: [.18, 0, 0], hd: [-.05, 0, .12 * (n ? 1 : -1)], L: n ? A : [.12, 0, -.02], R: n ? B : [-.12, A[1], A[2]], tL: n ? [0, .9, .5] : [.25, -.35, 1], tR: n ? [-.25, -.35, 1] : [0, .9, .5], hL: [-.13, .34, .30], hR: [.13, .29, .33], eL: [.7, .36, .35], eR: [-.7, .36, .35], cL: .7, cR: .7 }) },
  // Michi: Hubschrauber (Arme kreisen, Sprung-Grätsche)
  heli: (b, o) => { const f = fr(b), j = Math.max(0, sin(PI * f)), a = b * 2 * PI, spr = Math.pow(j, .8); return base(o, { hip: [0, .90 + .55 * j, 0], t: [0, 0, .08 * sin(PI * b)], sp: [-.12 * j + .1, 0, 0], hd: [.3 * (1 - j) - .15, 0, 0], L: [.16 + .52 * spr, .52 * j + .10 * spr, .15 * spr], R: [-.16 - .52 * spr, .52 * j + .10 * spr, .15 * spr], hL: [.17 + .42 * cos(a), .46 + .42 * sin(a), .14], hR: [-.17 + .42 * cos(a + PI), .46 + .42 * sin(a + PI), .14], eL: [.7, .5, -.3], eR: [-.7, .5, -.3], cL: .9, cR: .9 }) },
  // Michi: Luftgitarre im Kniestand-Headbang
  guitar: (b, o) => { const p = pulse(b), s = sin(PI * 4 * b); return base(o, { hip: [0, .80 + .05 * p, -.08], t: [.5 + .15 * sin(PI * b), -.12, 0], sp: [.05 + .5 * (1 - p), 0, 0], hd: [.45 * (1 - p) - .1, 0, 0], L: [.36, 0, .22], R: [-.34, 0, -.2], hL: [.58, .32, .22], hR: [-.06, .02 + .13 * s, .27], eL: [.7, -.2, .1], eR: [-.8, .3, -.2], cL: .8, cR: .7 }) },
  // alle: springen, Fäuste zur Decke
  jump: (b, o) => { const f = fr(b), j = Math.max(0, sin(PI * f)) * (o.amp ?? 1), a = o.ph ?? 0, w = .12 * sin(PI * b + a); return base(o, { hip: [w * .4, .90 + .32 * j, 0], sp: [.1 * (1 - j), 0, w], hd: [-.2, 0, 0], L: [.16, .26 * j, -.05 * j], R: [-.16, .26 * j, -.12 * j], hL: [.28 + w, .60 + .32 * j, .12], hR: [-.28 + w, .60 + .32 * j, .12], eL: [.7, .5, .1], eR: [-.7, .5, .1], cL: 1, cR: 1 }) },
  // Rupp 2: Sprinkler
  sprinkler: (b, o) => { const u = tri(b * 1), st = Math.floor(fr(b / 4) * 8) / 8, y = lerp(-.8, .8, st); return base(o, { hip: [0, .93 + .03 * pulse(b * 2), 0], t: [y * .5, 0, 0], sp: [.05, y * .6, 0], L: [.22, 0, 0], R: [-.22, 0, 0], hL: [.55, .44, .28], hR: [-.12, .62, .02], eL: [.6, .1, .1], eR: [-.7, .62, -.05], cL: .1, cR: .6 }) },
};

// ---------- Thorsten an der Stange ----------
// Alle Angaben im mitdrehenden Stangen-Rahmen (Stange = y-Achse); Schlüssel über den Tanz-Beat.
const W = (x, y, z) => ({ w: [x, y, z] });
const G = .14; // Bühnenhöhe
const STAND = { hip: [-.40, 1.0 + G, 0], o: [0, 0, 0], sp: [0, 0, 0], nk: [0, 0, 0], hd: [0, 0, 0], L: W(-.27, .1 + G, .02), R: W(-.53, .1 + G, .0), hL: W(0, 1.96, .01), hR: [-.28, -.28, .04], kL: [.12, -.35, 1], kR: [-.12, -.35, 1], eL: [.4, .1, -.5], eR: [-.6, -.1, -.5], cl: [.9, .3] };
const ATT = { hip: [-.30, 1.42, .0], o: [.55, .02, .18], sp: [-.12, .1, 0], hd: [-.05, -.35, 0], L: [.10, -.42, -.42], R: [-.42, -.72, .42], hL: W(0, 2.25, 0), hR: W(0, 1.62, .02), kL: [.12, -.5, 1], kR: [-.5, .2, .9], eL: [.6, .5, -.4], eR: [-.5, .1, .6], cl: [1, 1] };
const ATT2 = { ...ATT, hip: [-.30, 1.62, 0], o: [.55, -.05, .28], L: [.12, -.10, .55], R: [-.50, -.55, -.52], kL: [.1, .5, .9], kR: [-.6, .1, .5], hL: W(0, 2.42, 0), hR: W(0, 1.80, .02) };
const TUCK = { hip: [-.24, 1.95, .02], o: [.2, -1.35, 0], sp: [.5, 0, 0], hd: [.1, 0, 0], L: [.12, .12, .42], R: [-.12, .12, .42], kL: [.15, .4, .8], kR: [-.15, .4, .8], hL: W(0, 2.15, 0), hR: W(0, 1.75, .02), eL: [.5, .2, -.5], eR: [-.5, .2, .4], cl: [1, 1] };
const VEE = { hip: [-.25, 2.55, .05], o: [0, 0, PI], sp: [-.1, 0, 0], hd: [0, 0, 0], L: W(-.86, 3.02, .1), R: W(.62, 3.12, .1), kL: W(-.5, 2.9, 1), kR: W(.4, 2.9, 1), hL: W(0, 1.78, .0), hR: W(0, 2.08, .03), eL: [.5, .2, .5], eR: [-.5, .2, .5], cl: [1, 1] };
const HANG = { hip: [-.26, 2.55, .06], o: [0, .12, PI], sp: [-.28, 0, 0], hd: [-.1, 0, 0], L: W(-.92, 2.92, .15), R: W(-.10, 2.86, -.26), kL: W(-.6, 2.9, 1), kR: W(.7, 2.75, .5), hL: W(-.78, 1.95, .28), hR: W(.42, 1.90, .30), eL: [.8, .3, -.3], eR: [-.8, .3, -.3], cl: [.1, .1] };
const FLAG = { hip: [-.83, 1.98, 0], o: [0, 0, -PI / 2], sp: [0, 0, 0], hd: [0, .15, .25], L: W(-1.66, 1.90, .02), R: W(-1.66, 2.06, .02), kL: W(-1.2, 1.9, 1), kR: W(-1.2, 2.1, 1), hL: W(-.01, 1.52, 0), hR: W(-.01, 2.46, 0), eL: [.4, .2, .5], eR: [-.4, .2, .5], cl: [1, 1] };
const SY = 2.45;
const SIT = { hip: [0, SY, .165], o: [0, -.10, 0], sp: [.05, 0, 0], hd: [0, 0, 0], L: [.09, .02, .84], R: [-.09, .02, .84], kL: [.12, .6, .4], kR: [-.12, .6, .4], hL: W(.03, SY + .62, .0), hR: W(-.03, SY + .72, .0), eL: [.6, .6, .1], eR: [-.6, .6, .1], cl: [1, 1] };
const SIT1 = { ...SIT, hR: [-.62, .50, .16], eR: [-.6, .1, -.4], cl: [1, .05] };
const SIT2 = { ...SIT1, hL: [.62, .50, .16], eL: [.6, .1, -.4], cl: [.05, .05] };
const FOLD = { ...SIT, L: [.03, .06, .85], R: [-.03, -.03, .85], hL: [-.14, .33, .27], hR: [.14, .28, .31], eL: [.7, .3, .3], eR: [-.7, .3, .3], cl: [.7, .7] };
const PROP = { hip: [0, SY + .02, .165], o: [0, 0, PI / 2], sp: [-.06, 0, 0], hd: [0, 0, 0], L: [.05, -.88, .02], R: [-.05, -.88, .02], kL: [.1, -.4, 1], kR: [-.1, -.4, 1], hL: [-.14, .33, .27], hR: [.14, .28, .31], eL: [.7, .3, .3], eR: [-.7, .3, .3], cl: [.7, .7] };
const PROP2 = { ...PROP, hL: [.13, .95, .04], hR: [-.13, .95, .04], eL: [.6, .7, -.2], eR: [-.6, .7, -.2], cl: [.1, .1] };
const END1 = { ...STAND, hip: [-.42, .97 + G, .02], o: [0, 0, .20], sp: [0, 0, .06], hd: [0, 0, -.16], L: W(-.12, .1 + G, .02), R: W(-.62, .1 + G, .14), hL: W(0, 2.0, .0), hR: [-.30, .03, .04], eR: [-.9, .15, -.45], cl: [1, .9] };
export const TH = compile([
  { s: -40, ...STAND, hL: [.3, -.28, .02], cl: [.3, .3] }, { s: -3.4 }, { s: -1.9, ...STAND, ease: eio },
  { s: 0, ...STAND, sp: [.02, 0, .05] },
  { s: 1, hip: [-.38, .95 + G, .02], sp: [.05, .2, 0], L: W(-.25, .1 + G, .12), R: W(-.60, .30 + G, -.32), hL: W(0, 1.96, 0) },
  { s: 2, hip: [-.36, 1.02 + G, .02], o: [.2, 0, .08], L: W(-.25, .14 + G, .02), R: W(-.72, .55 + G, .40), hL: W(0, 1.95, 0), hR: W(0, 1.45, .02), kR: [-.4, .2, .9] },
  { s: 2.8, ...ATT, ease: eio }, { s: 5, ...ATT, sp: [-.2, .1, 0], hd: [-.1, -.45, 0] }, { s: 6, ...ATT2, ease: eio }, { s: 9.5, ...ATT2, hd: [-.1, -.5, 0] },
  { s: 11, ...ATT2 }, { s: 12, ...TUCK, ease: eio }, { s: 13.3, ...VEE, ease: eio }, { s: 14.6, ...VEE, L: W(-.95, 2.75, .1), R: W(.80, 2.80, .1) }, { s: 15.8, ...HANG, ease: eio }, { s: 18, ...HANG, sp: [-.36, 0, 0] }, { s: 20, ...HANG, L: W(-.80, 3.10, .15) }, { s: 22.4, ...HANG },
  { s: 23.2, ...VEE }, { s: 24, ...FLAG, ease: eio }, { s: 25, ...FLAG, L: W(-1.50, 1.78, .38), R: W(-1.58, 2.10, -.34) }, { s: 26, ...FLAG, L: W(-1.58, 1.86, -.34), R: W(-1.50, 2.14, .38) }, { s: 27, ...FLAG, L: W(-1.50, 1.78, .38), R: W(-1.58, 2.10, -.34) }, { s: 28, ...FLAG },
  { s: 29.5, ...ATT2, hip: [-.2, 2.2, .1], hL: W(0, 2.95, 0), hR: W(0, 2.5, 0) }, { s: 31, ...SIT, ease: eio },
  { s: 32.15, ...SIT }, { s: 32.45, ...SIT1, ease: eio }, { s: 32.7, ...SIT1 }, { s: 32.95, ...SIT2, ease: eio }, { s: 33.2, ...SIT2 }, { s: 33.5, ...FOLD, ease: eio }, { s: 33.95, ...FOLD }, { s: 34.35, ...PROP, ease: eio }, { s: 40, ...PROP }, { s: 43, ...PROP }, { s: 44, ...PROP2, ease: eio }, { s: 47, ...PROP2 },
  { s: 48, ...ATT2, ease: eio }, { s: 50, ...ATT }, { s: 51, ...ATT2 }, { s: 54, ...ATT2, hd: [-.1, -.5, 0] }, { s: 55.2, ...ATT, hip: [-.33, 1.25, 0], hL: W(0, 1.95, 0), hR: W(0, 1.45, 0) }, { s: 56, ...END1, ease: eio }, { s: 90, ...END1 },
]);
// Drehwinkel der Figur um die Stange über den Tanz-Beat (Umdrehungen je Beat integriert)
const RATE = [[-9, 0], [.4, 0], [1.6, .16], [3, .30], [10, .27], [11.5, .16], [13, .14], [16, .22], [22, .20], [23.6, .05], [24, .022], [28, .022], [29.5, .1], [31.5, .05], [32, .22], [32.8, .45], [33.5, .85], [34.3, 1.7], [35.0, 2.7], [35.7, 3.1], [37, 1], [40, 1.0], [47, .8], [48.4, .35], [53.5, .3], [55.5, .12], [56, 0], [90, 0]];
const rate = b => { for (let i = 1; i < RATE.length; i++) if (b <= RATE[i][0]) { const a = RATE[i - 1], c = RATE[i]; return lerp(a[1], c[1], cl((b - a[0]) / (c[0] - a[0]))) } return 0 };
const DB = 1 / 64, acc = [0]; for (let b = -9; b < 90; b += DB) acc.push(acc[acc.length - 1] + rate(b + DB / 2) * DB);
const rawTurns = b => { const x = (cl(b, -9, 89) + 9) / DB, i = Math.floor(x); return lerp(acc[i], acc[i + 1], x - i) };
// Endpose soll zur Kamera zeigen, Fahne ebenfalls: Korrekturen in ruhigen Abschnitten verteilen
const toInt = x => Math.ceil(x) - x, C1 = toInt(rawTurns(26)), C2 = toInt(rawTurns(32) + C1), C3 = toInt(rawTurns(60) + C1 + C2);
export const spinTurns = b => rawTurns(b) + C1 * sm((b - 16) / 7) + C2 * sm((b - 28.5) / 3.3) + C3 * sm((b - 48) / 7);
export const spinRate = b => (spinTurns(b + .02) - spinTurns(b - .02)) / .04;
const _Y = V3(0, 1, 0);
export function rotP(P, a) { const q = new THREE.Quaternion().setFromAxisAngle(_Y, a); for (const k of ['hip', 'footL', 'footR', 'handL', 'handR', 'kneeL', 'kneeR', 'elbowL', 'elbowR', 'toeL', 'toeR', 'lookAt']) if (P[k]) P[k] = P[k].clone().applyQuaternion(q); P.q = q.multiply(P.q); return P }
export function thorstenDance(b) {
  const P = evalTrack(TH, b);
  // Handgelenk etwas vor die Stange setzen, damit die Finger sie umfassen
  for (const k of ['handL', 'handR']) { const h = P[k], r = Math.hypot(h.x, h.z), w = 1 - sm((r - .05) / .12); if (w > 0) { const d = P.hip.clone().setY(0); if (d.lengthSq() > .001) h.addScaledVector(d.normalize(), .045 * w) } }
  const air = sm((b - 1.6) / .8) * (1 - sm((b - 55) / .9)); P.point = air;
  if (air < .5) { P.toeL = V3(.15, -.35, 1); P.toeR = V3(-.3, -.35, 1) }
  return rotP(P, spinTurns(b) * 2 * PI);
}
export { blendP };

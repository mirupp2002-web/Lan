// Bewegungen der Serie auf ebenem Boden: gehen, stehen, am Schreibtisch sitzen
import * as THREE from 'three';
import { V3, cl, lerp, sm, eio } from '../util.js';
import { quatYPR, fwdOf, rightOf } from '../anim.js';
import { foldAt } from './cast.js';
export const ANK = .1, CYC = 1.22;
// Schritt für Schritt: pos = Bodenpunkt der Hüfte, yaw = Blickrichtung, dist = zurückgelegter Weg (m), amp 0..1 (0 = steht)
export function gait(o) {
  const { pos, yaw, dist } = o, amp = o.amp ?? 1, f = fwdOf(yaw), r = rightOf(yaw), p0 = dist / CYC + (o.ph || 0), br = Math.sin((o.t || 0) * 1.5 + (o.ph || 0) * 9);
  const leg = (p, side) => { p -= Math.floor(p); const ST = .62, S2 = CYC * ST / 2; let d, y, tp; if (p < ST) { const u = p / ST; d = lerp(S2, -S2, u); const off = sm((u - .68) / .32); y = off * .075; tp = lerp(.30, 0, cl(u / .16)) - off * .95 } else { const u = (p - ST) / (1 - ST); d = lerp(-S2, S2, eio(u) * .55 + u * .45); y = lerp(.075, 0, sm(u)) + Math.sin(Math.PI * u) * .075; tp = lerp(-.95, .30, sm(u * 1.15)) }
    const w = pos.clone().addScaledVector(r, -side * .095).addScaledVector(f, d * amp + (1 - amp) * side * (o.stagger ?? .03)); w.y = (o.ground ? o.ground(w.x, w.z) : pos.y) + ANK + y * amp; return { w, toe: f.clone().add(V3(0, tp * amp - .30, 0)).addScaledVector(r, -side * .12) } };
  const L = leg(p0, 1), R = leg(p0 + .5, -1), c = Math.cos(2 * Math.PI * p0) * amp, s = Math.sin(2 * Math.PI * p0) * amp;
  const hip = pos.clone().add(V3(0, .985 - .022 * amp - Math.cos(4 * Math.PI * (p0 - .06)) * .016 * amp, 0)).addScaledVector(r, s * .018), at = (x, y, z) => hip.clone().addScaledVector(r, -x).addScaledVector(f, z).add(V3(0, y, 0));
  return { hip, q: quatYPR(yaw + c * .07, .03, s * .022), spine: [.03 + br * .008, -c * .13, 0], neck: [.02, c * .05, 0], head: [-.03, 0, 0], footL: L.w, footR: R.w, toeL: L.toe, toeR: R.toe, kneeL: L.w.clone().add(V3(0, .45, 0)).add(f), kneeR: R.w.clone().add(V3(0, .45, 0)).add(f),
    handL: at(.30, -.18 + Math.max(0, -c) * .06, .05 - c * .20), handR: at(-.30, -.18 + Math.max(0, c) * .06, .05 + c * .20), elbowL: at(.55, .05, -.6), elbowR: at(-.55, .05, -.6), curlL: .42, curlR: .42, at, f, r };
}
// Auf dem Schreibtischstuhl: pos = Stuhlmitte, yaw = Blickrichtung, up 0..1 = Arme empört nach oben
export function deskPose(o) {
  const { pos, yaw, t } = o, up = o.up || 0, f = fwdOf(yaw), r = rightOf(yaw), hip = pos.clone().add(V3(0, .60, 0)).addScaledVector(f, -.02), at = (x, y, z) => hip.clone().addScaledVector(r, -x).addScaledVector(f, z).add(V3(0, y, 0)), type = Math.sin(t * 9 + o.seed) * .012 * (1 - up), sh = Math.sin(t * 7.5 + o.seed * 3) * .05 * up;
  const floor = (x, z) => { const p = at(x, 0, z); p.y = pos.y + ANK; return p };
  return { hip, q: quatYPR(yaw, -.05 - up * .06, 0), spine: [.10 - up * .14 + Math.sin(t * 1.4 + o.seed) * .01, 0, 0], neck: [.05, 0, 0], head: [-.04 - up * .1, Math.sin(t * .8 + o.seed * 2) * .08, 0], footL: floor(.15, .42), footR: floor(-.15, .38), toeL: f.clone().add(V3(0, -.3, 0)), toeR: f.clone().add(V3(0, -.3, 0)), kneeL: at(.2, .5, 1), kneeR: at(-.2, .5, 1),
    handL: at(.17, .25 + type, .47).lerp(at(.40, 1.02 + sh, .16), up), handR: at(-.20, .24 - type, .47).lerp(at(-.40, 1.02 - sh, .16), up), elbowL: at(.45, -.1, -.1).lerp(at(1.0, .62, .1), up), elbowR: at(-.45, -.1, -.1).lerp(at(-1.0, .62, .1), up), curlL: lerp(.35, .1, up), curlR: lerp(.35, .1, up) };
}

// Paar geht Hand in Hand: s = -1/+1 (Seite in x), z = Laufposition, dirZ = Laufrichtung (+1/-1), dist = Weg
export function handInHand(o) {
  const { s, z, dirZ, dist, amp, t, ground } = o, x0 = o.x || 0, x = x0 + s * (o.half ?? .315), yaw = dirZ > 0 ? 0 : Math.PI, gy = ground(x, z), P = gait({ pos: V3(x, gy, z), yaw, dist, amp, t, ph: s < 0 ? .06 : .56, ground });
  const left = s * dirZ > 0, inn = left ? 'R' : 'L', out = left ? 'L' : 'R', js = Math.cos(2 * Math.PI * (dist / CYC + .06)) * amp, J = V3(x0, ground(x0, z) + (o.hy ?? .945) + Math.abs(js) * .02, z + dirZ * (.07 + js * .11));
  P['hand' + inn] = foldAt(J, s, V3(0, -.97, dirZ * .24), dirZ); P['elbow' + inn] = V3(x0 + s * .16, gy + 1.05, z - dirZ * .7); P['curl' + inn] = .52; return { P, inn: inn === 'L' ? 'Left' : 'Right', out: out === 'L' ? 'Left' : 'Right', yaw };
}
// Neigt den Oberkörper so weit, bis der Mund bei x = s * gap liegt; build(lean) liefert die Pose, apply wendet sie an und gibt den Mundpunkt zurück
export function leanTo(s, gap, apply, max = 1.2) { let a = 0, b = max; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (apply(m).x * s > gap) a = m; else b = m } }
// Im Gras sitzen, Beine angestellt, Blick nach yaw; pos = Bodenpunkt
export function sitGround(o) {
  const { pos, yaw, t } = o, f = fwdOf(yaw), r = rightOf(yaw), at = (x, y, z) => pos.clone().addScaledVector(r, -x).addScaledVector(f, z).add(V3(0, y, 0)), g = (x, z) => { const p = at(x, 0, z); p.y = (o.ground ? o.ground(p.x, p.z) : pos.y) + ANK; return p }, lean = o.lean || 0, br = Math.sin(t * 1.5 + (o.seed || 0) * 3);
  return { hip: at(0, .165, -.12), q: quatYPR(yaw, -.20, lean * .5), spine: [.36 + (o.bend || 0) + br * .008, 0, lean], neck: [-.02, 0, lean * .5], head: [-.06, 0, lean * .5], footL: g(.10, .56), footR: g(-.10, .60), toeL: f.clone().add(V3(0, -.3, 0)).addScaledVector(r, -.14), toeR: f.clone().add(V3(0, -.3, 0)).addScaledVector(r, .14), kneeL: at(.22, 1.4, .5), kneeR: at(-.22, 1.4, .5),
    handL: at(.135, .50, .33), handR: at(-.135, .50, .33), elbowL: at(.55, .05, -.1), elbowR: at(-.55, .05, -.1), curlL: .5, curlR: .5, at, f, r };
}
// Auf der Bank sitzen, Blick +z; x/z = Sitzplatz, gy = Boden, lean > 0 kippt nach -x
export function benchPose(o) {
  const { x, z, gy, t } = o, lean = o.lean || 0, br = Math.sin(t * 1.3 + (o.seed || 0) * 3), at = (a, y, b) => V3(x + a, gy + y, z + b);
  return { hip: at(-lean * .05, .545, 0), q: quatYPR(0, -.10, lean * .35), spine: [.22 + (o.bend || 0) + br * .010, 0, lean * .55], neck: [.02, 0, lean * .5], head: [-.06, 0, lean * .5], footL: at(.13, ANK, .46), footR: at(-.13, ANK, .42), toeL: V3(.12, -.3, 1), toeR: V3(-.12, -.3, 1), kneeL: at(.18, .9, 1), kneeR: at(-.18, .9, 1), handL: at(.13, .70, .34), handR: at(-.13, .70, .34), elbowL: at(.55, .55, -.15), elbowR: at(-.55, .55, -.15), curlL: .5, curlR: .5, at, f: V3(0, 0, 1), r: V3(-1, 0, 0) };
}

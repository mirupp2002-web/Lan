// Choreografie: Hand in Hand gehen, hinsetzen, Sonnenuntergang ansehen
import * as THREE from 'three';
import { V3, cl, lerp, sm, eio, sstep } from '../util.js';
import { makeCouple, grip, fold, foldAt } from '../kino/cast.js';
import { applyPose, quatYPR } from '../anim.js';
import { blendP, loc } from '../motion.js';
import { TL, SPEED, ZEND, walkZ } from './time.js';
import { H } from './land.js';

const A = .1, HX = .315, SX = .265;       // Knöchelhöhe, Seitenabstand beim Gehen und Sitzen
const f0 = V3(0, 0, 1), CYC = 1.22;       // Doppelschritt in m
export function buildFilm(scene) {
  const { michi, thor } = makeCouple(scene);
  const S = [{ ch: michi, s: -1, ph: .06 }, { ch: thor, s: 1, ph: .56 }]; // s = Seite (+x ist links in Laufrichtung)
  const bump = (t, a, b, r = .45) => sm((t - a) / r) * (1 - sm((t - b) / r));

  function walk(o, t) {
    const z = walkZ(t), x = o.s * HX, dist = z - ZEND, amp = cl((TL.stop - t) / .7); const p0 = dist / CYC + o.ph, gy = H(x, z);
    const leg = (p, side) => { p -= Math.floor(p); const ST = .62, S2 = CYC * ST / 2; let dz, y, tp; if (p < ST) { const u = p / ST; dz = lerp(S2, -S2, u); const off = sm((u - .68) / .32); y = off * .075; tp = lerp(.30, 0, cl(u / .16)) - off * .95 } else { const u = (p - ST) / (1 - ST); dz = lerp(-S2, S2, eio(u) * .55 + u * .45); y = lerp(.075, 0, sm(u)) + Math.sin(Math.PI * u) * .075; tp = lerp(-.95, .30, sm(u * 1.15)) }
      const w = V3(x + side * .085, 0, z + dz * amp); w.y = H(w.x, w.z) + A + y * amp; return { w, tp: tp * amp - .30 } };
    const L = leg(p0, 1), R = leg(p0 + .5, -1), c = Math.cos(2 * Math.PI * p0), hip = V3(x - Math.sin(2 * Math.PI * p0) * .018 * amp, gy + .985 - .022 * amp + Math.cos(4 * Math.PI * (p0 - .06)) * -.016 * amp, z);
    const P = { hip, q: quatYPR(c * .07 * amp, .035, Math.sin(2 * Math.PI * p0) * .022 * amp), spine: [.03, -c * .13 * amp, 0], neck: [.02, c * .05 * amp, 0], head: [-.03, 0, 0], footL: L.w, footR: R.w, toeL: V3(.10, L.tp, 1), toeR: V3(-.10, R.tp, 1), kneeL: L.w.clone().add(V3(.05, .45, 1)), kneeR: R.w.clone().add(V3(-.05, .45, 1)) };
    const sw = -c * o.s; // Schwung der äußeren Hand gegenläufig zum äußeren Bein
    const outer = V3(x + o.s * (.30 - Math.abs(sw) * .02), gy + .80 + Math.max(0, sw) * .06, z + .05 + sw * .20 * amp), oE = V3(x + o.s * .55, gy + 1.05, z - .6);
    const js = Math.cos(2 * Math.PI * (dist / CYC + .06)) * amp, J = V3(0, gy + .945 + Math.abs(js) * .02, z + .07 + js * .11); // gemeinsame Handhaltung
    const inner = foldAt(J, o.s, V3(0, -.97, .24)), iE = V3(o.s * .16, gy + 1.05, z - .7);
    if (o.s < 0) { P.handL = inner; P.elbowL = iE; P.handR = outer; P.elbowR = oE; P.curlL = .52; P.curlR = .42 } else { P.handR = inner; P.elbowR = iE; P.handL = outer; P.elbowL = oE; P.curlR = .52; P.curlL = .42 }
    return P;
  }
  function sit(o, t) {
    const x = o.s * SX, gy = H(x, ZEND), br = Math.sin(t * 1.5 + o.ph * 9), lean = o.s > 0 ? sm((t - TL.lean) / 1.1) : 0, tilt = o.s < 0 ? sm((t - TL.lean - .8) / .9) : 0;
    const hip = V3(x - lean * .055, gy + .165, ZEND - .12), q = quatYPR(0, -.20, lean * .17);
    const P = { hip, q, spine: [.36 + br * .008, 0, lean * .20 - tilt * .03], neck: [-.02, 0, lean * .18 - tilt * .12], head: [-.06, 0, lean * .24 - tilt * .16] };
    const fz = ZEND + .56, a = V3(x + .10, 0, fz), b = V3(x - .10, 0, fz + (o.s > 0 ? .12 : .03)); a.y = H(a.x, a.z) + A; b.y = H(b.x, b.z) + A; P.footL = a; P.footR = b; P.toeL = V3(.14, -.30, 1); P.toeR = V3(-.14, -.30, 1); P.kneeL = V3(x + .22, gy + 1.4, ZEND + .5); P.kneeR = V3(x - .22, gy + 1.4, ZEND + .5);
    const knee = V3(x + o.s * .135, gy + .50, ZEND + .33), kE = V3(x + o.s * .55, gy + .05, ZEND - .1);
    const J = V3(0, gy + .27, ZEND + .16), inner = foldAt(J, o.s, V3(0, -.35, .93)), iE = V3(o.s * .12, gy + .1, ZEND - .5);
    if (o.s < 0) { P.handL = inner; P.elbowL = iE; P.handR = knee; P.elbowR = kE; P.curlL = .52; P.curlR = .5 } else { P.handR = inner; P.elbowR = iE; P.handL = knee; P.elbowL = kE; P.curlR = .52; P.curlL = .5 }
    return P;
  }
  const v = V3();
  return { michi, thor, update(t) {
    for (const o of S) o.ch.tick && o.ch.tick(t); // Blinzeln, Wind in Haar und Stoff (hd.js)
    for (const o of S) {
      const d = o.s > 0 ? .12 : 0, w = sm((t - TL.sit0 - d) / (TL.sit1 - TL.sit0 - .12)); let P = walk(o, t);
      if (w > 0) { const B = sit(o, t); P = blendP(P, B, w); const m = Math.sin(Math.PI * w); // erst Hüfte zurück und Oberkörper vor, dann absetzen
        P.hip.z -= m * .10; P.spine[0] += m * .38; P.neck[0] -= m * .25; const st = (k, f) => { const u = cl((w - k) / .38), F = w < 1 ? P[f] : null; if (F) { const a = walk(o, t)[f], b = B[f]; F.lerpVectors(a, b, sm(u)); F.y += Math.sin(Math.PI * u) * .05 } }; st(.05, o.s < 0 ? 'footR' : 'footL'); st(.42, o.s < 0 ? 'footL' : 'footR');
        const oh = o.s < 0 ? 'handR' : 'handL', g = sm((w - .25) / .3) * (1 - sm((w - .72) / .28)); P[oh].lerp(V3(o.s * (SX + .34), H(0, ZEND) + .10, ZEND - .28), g * .85) }
      // Blicke: Hände-Szene zueinander, dann wieder nach vorn
      const lk = bump(t, 6.5 + (o.s > 0 ? .35 : 0), 7.7 + (o.s > 0 ? -.1 : .2), .5) * .9 + bump(t, 2.0 + (o.s > 0 ? .4 : 0), 3.4, .6) * .7; const other = o.s < 0 ? thor : michi;
      P.neck = [...P.neck]; P.head = [...P.head]; P.neck[1] += -o.s * lk * .42; P.head[1] += -o.s * lk * .52; 
      const up = o.s > 0 ? sstep(TL.land + .25, TL.land + .7, t) * (1 - sstep(9.2, 9.8, t)) : 0; P.head[0] -= up * .10;
      applyPose(o.ch, P);
      // Hände: Finger zeigen nach unten vorn, Handflächen zueinander
      const inn = o.s < 0 ? 'Left' : 'Right', out = o.s < 0 ? 'Right' : 'Left';
      fold(o.ch, inn, o.s, V3(0, -.97, .24).lerp(V3(0, -.35, .93), w));
      grip(o.ch, out, V3(0, -.95, .30).lerp(V3(-o.s * .25, -.62, .74), w), V3(-o.s, 0, 0).lerp(V3(0, -1, -.2), w), lerp(.34, .42, w), .25);
    }
  }, headTop(ch, out = v) { ch.b.Head.updateWorldMatrix(true, false); return ch.b.Head.localToWorld(out.set(0, .194, .045)) } };
}

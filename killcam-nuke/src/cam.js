// Kamera: Schnittliste in Filmzeit t; jede Einstellung ist eine Funktion (t, s) -> {pos, tgt, fov, ...}
import { V3, cl, lerp, sm, eio, eOut, eIn } from './util.js';
import { tOfS, sOfT, T } from './timing.js';
import { TK, ORDER, ARC, CEL, REF, S_CEL } from './film.js';

const L3 = (a, b, k) => a.clone().lerp(b, k);
const noise = (t, f, s = 1) => Math.sin(t * f * 6.283 + s * 12.9) * .6 + Math.sin(t * f * 2.7 * 6.283 + s * 3.1) * .4;
export function makeCamera(F) {
  const th = () => F.thP.hip, vh = id => F.vP[id].hip, shooterPos = id => V3(ARC[id][0], 0, ARC[id][1]);
  const shots = [];
  const add = (t0, t1, fn, o = {}) => shots.push({ t0, t1, fn, ...o });
  const A = tOfS;
  // 1. Establishing
  add(0, 3.4, (t, s, u) => ({ pos: L3(V3(-26, 30, -22), V3(-6, 1.9, -19), eio(u)), tgt: L3(V3(40, 62, 215), V3(0, 1.3, 5), eio(u * 1.04)), fov: lerp(30, 42, eio(u)), fill: 0 }));
  // 2. Vorstellung: Nahaufnahmen der Schützen (je .6 s), danach Thorsten
  const INTRO = ['michi', 'loises', 'xari', 'lugga', 'rupp'];
  INTRO.forEach((id, i) => add(3.4 + i * .62, 3.4 + (i + 1) * .62, (t, s, u) => {
    const p = shooterPos(id), to = V3(-p.x, 0, -p.z).normalize(), side = V3(-to.z, 0, to.x).multiplyScalar(i % 2 ? -1 : 1);
    const h = F.chars[id].b.Head.getWorldPosition(V3()); const pos = h.clone().addScaledVector(to, 1.55 - .35 * u).addScaledVector(side, .6).add(V3(0, .0 + .04 * u, 0));
    return { pos, tgt: h.clone().add(V3(0, -.02, 0)).addScaledVector(side, -.04), fov: 24, fill: 2.6, fillDir: V3(side.x * .6 + to.x, .5, side.z * .6 + to.z), id, ap: 7e-4, focus: pos.distanceTo(h) };
  }, { intro: id }));
  add(3.4 + 5 * .62, 7.0, (t, s, u) => { const h = F.chars.thorsten.b.Head.getWorldPosition(V3()); const pos = h.clone().add(V3(.55 - .2 * u, .0, 1.5 - .3 * u)); return { pos, tgt: h.clone().add(V3(0, -.03, 0)), fov: 24, fill: 2.8, fillDir: V3(.5, .5, 1), id: 'thorsten', ap: 7e-4, focus: pos.distanceTo(h) } });
  // 3. Standoff
  add(7.0, A(8.0) - .0, (t, s, u) => ({ pos: V3(-1.6, .55 - .05 * u, -3.4 + .5 * u), tgt: V3(0, 1.35, 9), fov: 38 - 4 * u, fill: .6, ap: 3e-4, focus: 12 }));
  // 4. Bullet time: Seitenansicht
  add(A(8.0), A(8.47), (t, s, u) => { const h = th(); return { pos: V3(h.x + 4.6, .45, h.z + .3), tgt: V3(h.x, .75, h.z + 1.4), fov: 38, fill: .8, ap: 5e-4, focus: 4.6 } });
  // 5. Orbit (Matrix)
  add(A(8.47), A(8.6) + .05, (t, s, u) => { const h = th().clone().add(V3(0, .1, .0)); const ang = lerp(.5, 4.2, u); const R = 3.1; return { pos: V3(h.x + Math.sin(ang) * R, .55 + .3 * Math.sin(u * 3), h.z + Math.cos(ang) * R), tgt: h, fov: 32, fill: 1.0, ap: 6e-4, focus: R } });
  // 6. Flip-Verfolgung
  add(A(8.6) + .05, A(10.35), (t, s, u) => { const h = th(); return { pos: V3(h.x + 2.2 + 1.2 * u, .9, h.z + 3.8 - 1.5 * u), tgt: V3(h.x, h.y * .8 + .1, h.z), fov: 36, fill: 1.2, ap: 4e-4, focus: 4.4 } });
  // 7. Held-Close-up: Geschoss am Gesicht
  add(A(10.35), A(10.95), (t, s, u) => { const h = F.chars.thorsten.b.Head.getWorldPosition(V3()); const pos = h.clone().add(V3(.6 - .1 * u, .02, 1.2 - .2 * u)); return { pos, tgt: h.clone().add(V3(0, -.02, 0)), fov: 26, fill: 2.4, fillDir: V3(.8, .35, .9), id: 'thorsten', ap: 5e-4, focus: pos.distanceTo(h) } });
  // 8. Reaktion Michi / Waffen leer
  add(A(10.95), A(11.4) - .0, (t, s, u) => { const id = 'michi', h = F.chars[id].b.Head.getWorldPosition(V3()), p = shooterPos(id), to = V3(-p.x, 0, -p.z).normalize(); const pos = h.clone().addScaledVector(to, 1.5).add(V3(.6, .7, -.2)); return { pos, tgt: h, fov: 26, fill: 2.8, fillDir: V3(to.x + .6, .5, to.z - .3), ap: 6e-4, focus: pos.distanceTo(h) } });
  // 9. Thorsten knackt den Nacken (Gegenlicht)
  add(A(11.4), A(12.5), (t, s, u) => { const h = th(); return { pos: V3(h.x - .9 + .5 * u, .5, h.z + 3.1 - .5 * u), tgt: V3(h.x, 1.4, h.z), fov: 34, fill: 2.0, fillDir: V3(.3, .35, 1), ap: 5e-4, focus: 3.2 } });
  // 10. Fünf Grätschen: Anlauf -> Kontakt (tief am Boden); letzter Sturz als Nachfolge-Einstellung
  TK.forEach((k, i) => {
    const d = k.d, n = V3(-d.z, 0, d.x); if (i >= 3 ? n.z < 0 : n.z > 0) n.negate(); // k<3: Kamera auf der −z-Seite (Gegenlicht), k>=3: +z-Seite (Sonne im Rücken)
    const tRun = i === 0 ? A(k.sl - .95) : A(TK[i - 1].c + .5), tC0 = A(k.c - .26), tC1 = A(k.c + .5);
    if (i < 3) add(tRun, tC0, (t, s, u) => { const h = th(); return { pos: V3(h.x, 0, h.z).addScaledVector(n, 4.6 - 1.0 * u).add(V3(0, .95 - .55 * u, 0)).addScaledVector(d, -2.5 + 2 * u), tgt: h.clone().addScaledVector(d, 1.8).add(V3(0, -.35, 0)), fov: 40 - 8 * u, fill: .9, ap: 4e-4, focus: 5 } });
    else add(tRun, tC0, (t, s, u) => { const h = th(); return { pos: V3(h.x, 0, h.z).addScaledVector(d, -3.4 + 1.2 * u).addScaledVector(n, .9).add(V3(0, 1.05 - .6 * u, 0)), tgt: h.clone().addScaledVector(d, 3.2).add(V3(0, -.3, 0)), fov: 38 - 6 * u, fill: .9, ap: 4e-4, focus: 4.5 } });
    add(tC0, tC1, (t, s, u) => { const a = k.ankle; return { pos: a.clone().addScaledVector(n, 3.4 - .5 * u).addScaledVector(d, -1.7 + .9 * u).add(V3(0, .42 + .05 * u, 0)), tgt: a.clone().addScaledVector(d, .15).add(V3(0, .55, 0)), fov: 34, fill: 1.0, ap: 8e-4, focus: 3.4 } });
    if (i === 4) add(tC1, A(21.05) + .0, (t, s, u) => { const v = vh(k.id); const pp = V3(ARC[k.id][0], 0, ARC[k.id][1]); return { pos: pp.clone().addScaledVector(n, 6.5 + 1.3 * u).addScaledVector(d, 1.2).add(V3(0, 1.2 - .3 * u, 0)), tgt: v.clone().add(V3(0, -.2, 0)).addScaledVector(d, .3), fov: 40, fill: .9, ap: 3e-4, focus: 7 } });
  });
  // 11. Siuuu
  const tS0 = A(21.05), tJ = A(23.15);
  add(tS0, tJ, (t, s, u) => { const h = th(); return { pos: V3(h.x + 2.4, .7, h.z - 4.8 + 2.5 * u), tgt: V3(h.x, 1.0, h.z), fov: 36, fill: 1.0, ap: 4e-4, focus: 5 } });
  add(tJ, A(24.3), (t, s, u) => { const h = th(); return { pos: V3(-1.1 + .5 * u, .38, 2.3), tgt: V3(0, lerp(1.0, Math.max(1.1, h.y), .8), 5.2), fov: 33, fill: 2.6, fillDir: V3(-.2, .5, -1), ap: 5e-4, focus: 3.3 } });
  // 12. Schiedsrichter
  add(A(24.3), A(REF.whistle) + .25, (t, s, u) => ({ pos: V3(-2.6 + .6 * u, 1.35, 1.2), tgt: V3(1.1, 1.3, 4.4), fov: 38, fill: 1.4, fillDir: V3(-.3, .5, -1), ap: 3e-4, focus: 4.2 }));
  add(A(REF.whistle) + .25, A(REF.card) + .45, (t, s, u) => { const r = F.chars.ref.b.Head.getWorldPosition(V3()); return { pos: r.clone().add(V3(-1.5 + .3 * u, .15, -1.55)), tgt: r.clone().add(V3(.0, -.02, 0)), fov: 26, fill: 2.4, fillDir: V3(-.5, .5, -1), id: 'ref', ap: 5e-4, focus: 2.1 } });
  add(A(REF.card) + .45, A(REF.card) + 1.35, (t, s, u) => { const r = F.card.position; return { pos: r.clone().add(V3(-.7, -1.15 + .12 * u, -1.55 + .3 * u)), tgt: r.clone().add(V3(0, 0, 0)), fov: 30, fill: 1.8, fillDir: V3(-.4, .4, -1), ap: 5e-4, focus: 1.9 } });
  add(A(REF.card) + 1.35, 42, (t, s, u) => { const h = F.chars.thorsten.b.Head.getWorldPosition(V3()); return { pos: h.clone().add(V3(.5 - .3 * u, -.05, -1.9 + .5 * u)), tgt: h.clone().add(V3(0, -.03, 0)), fov: 26, fill: 2.6, fillDir: V3(.2, .4, -1), id: 'thorsten', ap: 5e-4, focus: 1.9 } });
  add(42, 60, (t, s, u) => ({ pos: V3(-2.2 - 1.2 * u, 1.0 + .3 * u, -1.5 - 1.5 * u), tgt: V3(.4, 1.1, 5.4), fov: 38, fill: 1.4, fillDir: V3(-.4, .5, -1), ap: 3e-4, focus: 7.5, endcard: 1 }));
  shots.sort((x, y) => x.t0 - y.t0 || x.t1 - y.t1);
  return {
    shots,
    at(t, s) {
      let sh = shots[shots.length - 1]; for (const x of shots) if (t < x.t1) { sh = x; break }
      const u = cl((t - sh.t0) / Math.max(.001, sh.t1 - sh.t0)), c = sh.fn(t, s, u); c.shot = shots.indexOf(sh); c.u = u;
      const sh_ = c.shake ?? .6, a = sh_ * .012; c.pos = c.pos.clone().add(V3(noise(t, .7, 1) * a, noise(t, .9, 2) * a, noise(t, .8, 3) * a)); c.tgt = c.tgt.clone().add(V3(noise(t, 1.1, 4) * a, noise(t, .6, 5) * a, 0));
      return c;
    },
  };
}

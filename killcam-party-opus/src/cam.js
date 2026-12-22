// Kamera: Schnittliste in Filmzeit; jede Einstellung ist eine Funktion (u = 0..1 innerhalb der Einstellung, t)
import { V3, cl, lerp, sm, eio, eOut } from './util.js';
import { bar, BEAT, DROP, DUR } from './timing.js';
import { SC, SPOT, TABLE, CREW } from './film.js';
const L = (a, b, k) => a.clone().lerp(b, k), beat = b => DROP + b * BEAT;
export function makeCamera(F) {
  const S = [], add = (t0, t1, fn, o = {}) => S.push({ t0, t1, fn, ...o });
  const hd = id => F.chars[id].b.Head.getWorldPosition(V3()).add(V3(0, .07, 0)), hip = id => F.chars[id].b.Hips.getWorldPosition(V3());
  const fwd = id => V3(0, 0, 1).applyQuaternion(F.chars[id].root.quaternion).setY(0).normalize(), sideOf = f => V3(f.z, 0, -f.x);
  // Porträt: Kamera vor der Figur; a = Winkel zur Blickrichtung
  const face = (id, dist, a, dy, fov, o = {}) => { const h = o.hip ? hip(id).add(V3(0, .25, 0)) : hd(id), f = fwd(id), d = f.clone().multiplyScalar(Math.cos(a)).addScaledVector(sideOf(f), Math.sin(a)); const pos = h.clone().addScaledVector(d, dist).add(V3(0, dy, 0)); return { pos, tgt: h.clone().add(V3(0, o.ty || 0, 0)), fov, focus: dist, ap: o.ap ?? 4e-4, fill: o.fill ?? 1, fillDir: d.clone().add(V3(d.z * .7, .6, -d.x * .7)) } };
  // ---- Kampf ----
  add(0, 2.8, u => ({ pos: L(V3(7.5, 6.3, 12.5), V3(3.2, 2.0, 8.8), eio(u)), tgt: L(V3(0, 1.2, -2), V3(-.2, 1.2, 0), eio(u)), fov: lerp(52, 44, u), fill: .35, fillDir: V3(.4, .6, 1) }));
  add(SC.michi, SC.lugga, (u, t) => { const h = V3(-2.6, 1.42, 2.4); return { pos: h.clone().add(V3(1.9 - .5 * u, -.12, 1.55 - .15 * u)), tgt: h.clone().add(V3(.25, -.05, .28)), fov: 40, focus: 2.2, ap: 3e-4, fill: .8, fillDir: V3(.4, .5, 1), shake: .012 } }, { id: 'michi' });
  add(SC.lugga, SC.loises, (u, t) => { const x = lerp(-3.4, 2.6, u); return { pos: V3(x * .75 + .6, 1.25, 7.6), tgt: V3(x, .95, 3.7), fov: 38, focus: 4, ap: 2e-4, fill: 1.1, fillDir: V3(.4, .6, 1), shake: .008 } }, { id: 'lugga' });
  add(SC.loises, SC.rupp, u => ({ pos: V3(TABLE.x, 0, TABLE.z).add(V3(4.7, 1.95 - .2 * u, -1.5 + .3 * u)), tgt: V3(TABLE.x, 1.32, TABLE.z).add(V3(0, 0, .1)), fov: 48, focus: 4.2, ap: 1.5e-4, fill: 2.6, fillDir: V3(.35, .7, 1), shake: .006 }), { id: 'loises' });
  add(SC.rupp, SC.thor, u => ({ pos: V3(.1 - .7 * u, 1.05, 7.2), tgt: V3(.7 - 1.2 * u, .95, 3.1), fov: 38, focus: 4, ap: 2e-4, fill: 1.2, fillDir: V3(.2, .6, 1), shake: .008 }), { id: 'rupp' });
  add(SC.thor, 11.36, u => ({ pos: V3(.95 - .15 * u, 1.45, 2.7 - .2 * u), tgt: V3(-.22, 1.42, .05), fov: 34, focus: 2.8, ap: 3e-4, fill: .55, fillDir: V3(.5, .6, 1), shake: .005 }), { id: 'thorsten' });
  add(11.36, SC.pole, u => ({ pos: V3(-.1, 1.35, 3.6), tgt: V3(-.40, 1.32, 0), fov: 34, focus: 3.6, ap: 2.5e-4, fill: 1.2, fillDir: V3(.5, .6, 1) }));
  add(SC.pole, SC.aim, u => ({ pos: V3(1.5 - .2 * u, .28, 3.2), tgt: V3(-.05, lerp(.55, 1.75, eOut(u * 1.1)), 0), fov: 48, focus: 3.4, ap: 1.5e-4, fill: .8, fillDir: V3(.5, .5, 1), shake: .014 }));
  add(SC.aim, SC.hush, u => ({ pos: L(V3(2.5, 4.4, 7.0), V3(1.2, 3.9, 6.4), sm(u)), tgt: V3(-.1, .9, -.6), fov: 50, focus: 7, ap: 1e-4, fill: .5, fillDir: V3(.3, .8, 1) }));
  add(SC.hush, DROP, u => ({ pos: V3(.14, 1.68, 1.95 - .22 * u), tgt: V3(-.30, 1.64, 0), fov: 31, focus: 1.9, ap: 4e-4, fill: .55, fillDir: V3(.8, .5, .9) }));
  // ---- Drop: Tanz ----
  add(bar(0), bar(1), u => ({ pos: V3(.9 - .7 * u, .85, 4.3 - .7 * u), tgt: V3(-.1, 1.6, 0), fov: 46, focus: 5, ap: 1e-4, fill: .25, fillDir: V3(.3, .5, 1) }));
  add(bar(1), bar(2), u => { const a = -.7 + .9 * u; return { pos: V3(Math.sin(a) * 2.9, .85, Math.cos(a) * 2.9), tgt: V3(0, 1.85, 0), fov: 48, focus: 2.9, ap: 2e-4, fill: .7, fillDir: V3(Math.sin(a) + .4, .3, Math.cos(a)) } });
  add(bar(2), beat(10), u => ({ ...face('lugga', 1.75, .55 - .1 * u, .02, 32, { ap: 5e-4, fill: 1.1 }) }));
  add(beat(10), bar(3), u => ({ ...face('loises', 1.8, -.45 + .1 * u, .02, 32, { ap: 5e-4, fill: 1.1 }) }));
  add(bar(3), bar(4), u => ({ pos: V3(-1.6 + .8 * u, 1.25, 5.0), tgt: V3(-.05, 2.25, 0), fov: 44, focus: 5, ap: 1e-4, fill: .5, fillDir: V3(.2, .4, 1) }));
  add(bar(4), bar(5), u => { const h = hd('thorsten'); return { pos: V3(.25, 1.95, 2.6), tgt: V3(h.x * .45, 2.2, 0), fov: 40, focus: 2.5, ap: 2e-4, fill: 1.0, fillDir: V3(.3, .1, 1) } });
  add(bar(5), bar(6), u => { const c = face('rupp', 2.9 + .5 * u, .35, -.15, 38, { hip: 1, ty: .08, ap: 1.6e-4, fill: 1.1 }); return c });
  add(bar(6), bar(7), u => ({ pos: V3(.7 - .7 * u, 1.45, 5.4 - .4 * u), tgt: V3(-.55, 1.72, 0), fov: 44, focus: 6, ap: 8e-5, fill: .55, fillDir: V3(.2, .5, 1) }));
  add(bar(7), beat(30), u => ({ pos: V3(2.0, 1.15, 1.9 - .15 * u), tgt: V3(1.9, 1.15, -2.7), fov: 46, focus: 4.4, ap: 1.4e-4, fill: 1.0, fillDir: V3(-.1, .5, 1) }));
  add(beat(30), bar(8), u => ({ ...face('michi', 1.9 - .25 * u, .95, .0, 32, { ap: 4e-4, fill: 1.1 }) }));
  // ---- Freihändig (eine lange Einstellung, dann von unten) ----
  add(bar(8), bar(9), u => ({ pos: L(V3(1.1, 2.0, 3.6), V3(.5, 2.0, 2.9), sm(u)), tgt: V3(.12, 2.6, 0), fov: 44, focus: 3.2, ap: 1.5e-4, fill: .8, fillDir: V3(.3, .3, 1), roll: .02 * u }));
  add(bar(9), bar(10), u => ({ pos: L(V3(-1.2, 1.35, 3.1), V3(-.4, 1.15, 2.7), sm(u)), tgt: V3(.15, 2.5, 0), fov: lerp(50, 46, u), focus: 3, ap: 1.2e-4, fill: .8, fillDir: V3(-.2, .1, 1), roll: -.05 * u, shake: .004 + .012 * u }));
  // ---- Party ----
  add(bar(10), beat(41), u => ({ pos: V3(.5, 1.9, 8.4 - .9 * u), tgt: V3(-.3, 2.0, -.6), fov: 52, focus: 8, ap: 5e-5, fill: .5, fillDir: V3(.2, .5, 1), shake: .02 * (1 - u) }));
  add(beat(41), bar(11), u => ({ pos: V3(-1.7, 1.35, .9), tgt: V3(-4.15, 1.75, -2.8), fov: 52, focus: 4.4, ap: 8e-5, fill: 1.1, fillDir: V3(.6, .4, 1) }));
  add(bar(11), beat(46), u => ({ pos: V3(TABLE.x + 1.6 - .3 * u, 1.15, TABLE.z + 3.1), tgt: V3(TABLE.x, 1.40, TABLE.z), fov: 40, focus: 3.4, ap: 1.4e-4, fill: 1.1, fillDir: V3(.6, .4, 1) }));
  add(beat(46), bar(12), u => ({ pos: V3(SPOT.xari[0] - .8 + .3 * u, .62, SPOT.xari[1] + 3.0), tgt: V3(SPOT.xari[0] - .1, .82, SPOT.xari[1]), fov: 40, focus: 3, ap: 1.4e-4, fill: 1.0, fillDir: V3(-.3, .4, 1) }));
  add(bar(12), beat(50), u => ({ ...face('loises', 2.7, -.3 + .3 * u, -.1, 38, { hip: 1, ap: 1.6e-4, fill: 1.1 }) }));
  add(beat(50), bar(13), u => ({ ...face('lugga', 2.8, .3 - .3 * u, -.1, 38, { hip: 1, ap: 1.6e-4, fill: 1.1 }) }));
  add(bar(13), beat(54), u => ({ pos: V3(TABLE.x + 1.2, 1.7, TABLE.z + 2.7 - .3 * u), tgt: V3(TABLE.x, 1.72, TABLE.z), fov: 42, focus: 3, ap: 1.4e-4, fill: 1.1, fillDir: V3(.6, .4, 1), roll: .06 }));
  add(beat(54), bar(14), u => ({ pos: V3(1.1 - .5 * u, 1.35, 4.2), tgt: V3(-.15, 1.65, 0), fov: 38, focus: 4.2, ap: 1.4e-4, fill: .8, fillDir: V3(.3, .4, 1) }));
  add(bar(14), DUR + 1, (u, t) => { const k = cl((t - bar(14)) / 4.6); return { pos: L(V3(.4, 3.2, 9.4), V3(.1, 1.5, 4.5), eio(k)), tgt: L(V3(0, 1.6, -.4), V3(-.12, .92, 0), eio(k)), fov: 46, focus: 8, ap: 5e-5, fill: .5, fillDir: V3(.2, .5, 1) } });
  const nz = (t, k) => Math.sin(t * 37 + k * 5) * .6 + Math.sin(t * 71 + k * 11) * .4;
  return { shots: S, at(t) { let i = S.length - 1; while (i > 0 && t < S[i].t0) i--; const sh = S[i], u = cl((t - sh.t0) / (sh.t1 - sh.t0)), c = sh.fn(u, t); if (c.shake) { c.pos.add(V3(nz(t, 1) * c.shake, nz(t, 2) * c.shake, 0)); c.tgt.add(V3(nz(t, 3) * c.shake, nz(t, 4) * c.shake, 0)) } c.shot = i; c.id = sh.id; return c } };
}

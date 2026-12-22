// Schnittliste
import { V3, cl, lerp, sm, eio, eOut } from '../util.js';
import { TL, danceT } from './time.js';
import { posOf } from './film.js';

const orb = (a, r, y) => V3(Math.sin(a) * r, y, Math.cos(a) * r);
export function makeCamera(F) {
  const head = id => F.chars[id].b.Head.localToWorld(V3(0, .08, 0));
  // Nahaufnahme von schräg vorn (Blickrichtung der Figur)
  const close = (id, side, dist, fov, up = .02) => u => { const h = head(id), f = V3(0, 0, 1).applyQuaternion(F.chars[id].root.quaternion); f.y = 0; f.normalize(); const r = V3(-f.z, 0, f.x); return { pos: h.clone().addScaledVector(f, dist - u * .12).addScaledVector(r, side).add(V3(0, up, 0)), tgt: h.clone().add(V3(0, -.07, 0)), fov, fill: 1.1 } };
  const wide = (a0, a1, r0, r1, y0, y1, ty, fov) => u => ({ pos: orb(lerp(a0, a1, u), lerp(r0, r1, u), lerp(y0, y1, u)), tgt: V3(0, ty, 0), fov });
  const SHOTS = [
    [0, wide(-.9, -.2, 9.6, 7.4, 4.6, 2.9, .9, 44)],
    [2.6, wide(.95, 1.35, 6.2, 5.6, 1.5, 1.5, 1.1, 46)],
    [4.4, close('michi', .35, 1.25, 36)],
    [5.6, wide(-2.4, -2.0, 5.6, 5.0, 2.3, 2.0, 1.0, 46)],
    [7.0, close('rupp', -.4, 1.3, 36)],
    [8.0, close('xari', .4, 1.3, 36)],
    [9.0, wide(2.5, 3.0, 5.4, 5.2, 1.2, 1.35, 1.15, 48)],
    [10.6, close('loises', -.35, 1.25, 36)],
    [11.5, close('lugga', .35, 1.25, 36)],
    [TL.click - .15, close('thorsten', -.4, 1.25, 38)],
    [TL.throwGun + .1, wide(.3, .5, 4.6, 4.2, 1.7, 1.6, 1.0, 46)],
    [14.6, wide(-.25, -.05, 8.0, 6.6, 3.4, 2.9, .8, 40)],
    [15.5, u => ({ pos: orb(lerp(-.55, -.3, u), 3.1, .55), tgt: V3(0, lerp(.5, 1.4, u), .1), fov: 50 })],
    [TL.beat - .5, close('thorsten', .1, 1.5, 34, -.05)],
    [TL.beat, wide(-.75, -.3, 4.7, 3.9, 1.35, 1.5, 1.1, 40)],
    [TL.spinGrip, wide(1.15, .8, 3.9, 3.5, .7, 1.0, 1.35, 46)],
    [TL.drop.lugga - .35, close('lugga', .3, 1.5, 38)],
    [TL.drop.lugga + .75, wide(-.6, -.2, 4.4, 4.2, 1.9, 1.7, 1.4, 42)],
    [TL.climb, u => ({ pos: orb(lerp(1.15, .75, u), 3.4, lerp(.9, 1.6, u)), tgt: V3(0, lerp(1.5, 1.95, u), 0), fov: 44 })],
    [TL.drop.loises - .2, close('loises', -.45, 1.9, 40)],
    [TL.invert + .4, wide(-.7, -.3, 4.1, 3.5, 1.5, 1.8, 1.55, 44)],
    [TL.drop.michi - .35, close('michi', .4, 1.7, 40)],
    [TL.special0 - .2, wide(-.35, -.6, 4.2, 3.6, 1.7, 1.8, 1.45, 40)],
    [31.4, u => ({ pos: orb(lerp(-.75, -.35, u), lerp(2.7, 2.4, u), 1.75), tgt: V3(0, 1.62, 0), fov: 40 })],
    [33.2, u => { const h = head('thorsten'); return { pos: orb(lerp(-.7, -.3, u), 3.2, lerp(2.15, 2.3, u)), tgt: V3(h.x * .3, 1.75, h.z * .3), fov: 34 } }],
    [34.7, wide(.9, .5, 6.0, 5.2, 2.4, 2.1, 1.2, 42)],
    [TL.special1 + .1, wide(-.7, .2, 7.4, 6.0, 3.3, 2.4, 1.0, 46)],
    [38.2, close('michi', -.5, 1.9, 40)],
    [39.6, wide(.35, -.3, 4.8, 6.4, 1.3, 2.8, 1.15, 48)],
    [99],
  ];
  return { at(t) {
    let i = 0; while (t >= SHOTS[i + 1][0]) i++;
    const t0 = SHOTS[i][0], t1 = Math.min(SHOTS[i + 1][0], TL.dur), c = SHOTS[i][1](cl((t - t0) / (t1 - t0)));
    const shake = t > TL.fight0 && t < TL.click ? .012 : t > TL.beat ? .006 * Math.pow(1 - ((danceT(t) - TL.beat) / (60 / TL.bpm) % 1), 3) : 0;
    c.pos.x += Math.sin(t * 47) * shake; c.pos.y += Math.cos(t * 39) * shake;
    c.shot = i; return c;
  } };
}

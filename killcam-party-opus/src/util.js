import * as THREE from 'three';
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, k) => a + (b - a) * k;
export const sm = k => { k = cl(k); return k * k * (3 - 2 * k) };
export const sstep = (a, b, x) => sm((x - a) / (b - a));
export const eio = k => { k = cl(k); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2 };
export const eOut = k => 1 - Math.pow(1 - cl(k), 3);
export const eIn = k => { k = cl(k); return k * k * k };
export const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
export const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
// Stückweise lineare/glatte Kurve aus [[t,v],...]
export function curve(keys, t, ease = sm) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const a = keys[i - 1], b = keys[i]; return lerp(a[1], b[1], ease((t - a[0]) / (b[0] - a[0]))) }
  return keys[keys.length - 1][1];
}
export { THREE };

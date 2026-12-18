// Zeitraffer/Zeitlupe: Geschwindigkeit als Funktion der Weltzeit s; Filmzeit t = ∫ ds / v
export const T = { volley: 8.0, dodgeEnd: 11.4, run0: 12.5, sl0: 14.0, period: 1.55, slideT: .85, contact: .27, lead: 2.26 };
const keys = [[0, 1], [7.5, 1], [8.0, .8], [8.15, .5], [8.4, .3], [8.47, .07], [8.6, .07], [8.66, .4], [8.9, .6], [9.0, .75], [9.2, .75], [10.3, .65], [10.4, .25], [10.5, .1], [10.7, .1], [10.82, .4], [11.0, .6], [11.4, 1.2], [12.5, 1.0]];
for (let k = 0; k < 5; k++) { const sl = T.sl0 + k * T.period, c = sl + T.contact; keys.push([sl - .3, 1.05], [sl + .05, .85], [c - .1, .32], [c, .24], [c + .22, .3], [c + .5, .65], [c + .8, 1.0], [c + 1.1, 1.05]) }
keys.push([22.5, 1.0], [40, 1.0]);
const sm = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k) };
export function speed(s) { if (s <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (s <= keys[i][0]) { const a = keys[i - 1], b = keys[i]; return a[1] + (b[1] - a[1]) * sm((s - a[0]) / (b[0] - a[0])) } return keys[keys.length - 1][1] }
const DS = 1 / 480; const ts = [0]; for (let s = 0; s < 40; s += DS) ts.push(ts[ts.length - 1] + DS / speed(s + DS / 2));
export const tOfS = s => { const x = Math.max(0, s) / DS, i = Math.min(ts.length - 2, Math.floor(x)); return ts[i] + (ts[i + 1] - ts[i]) * (x - i) };
export function sOfT(t) { let lo = 0, hi = ts.length - 1; if (t >= ts[hi]) return 40 + (t - ts[hi]); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ts[m] <= t) lo = m; else hi = m } return (lo + (t - ts[lo]) / (ts[hi] - ts[lo])) * DS }

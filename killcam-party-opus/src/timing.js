// Filmzeit t -> Weltzeit s (Zeitlupen) und Beat-Raster. 128 BPM, Drop bei t = 15 s, 16 Takte bis t = 45 s.
export const BEAT = 60 / 128, BAR = 4 * BEAT, DROP = 15, DUR = 46;
export const bar = n => DROP + n * BAR;               // Filmzeit des Taktanfangs n (0 = Drop)
const keys = [[0, 1], [7.0, 1], [7.2, .28], [7.85, .28], [8.05, 1], [bar(8) - .1, 1], [bar(8) + .25, .42], [bar(10) - .001, .42], [bar(10), 1], [60, 1]];
const sm = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k) };
export function speed(t) { for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const a = keys[i - 1], b = keys[i]; return a[1] + (b[1] - a[1]) * sm((t - a[0]) / (b[0] - a[0])) } return 1 }
const DT = 1 / 960, tab = [0]; for (let t = 0; t < 60; t += DT) tab.push(tab[tab.length - 1] + DT * speed(t + DT / 2));
export const sOfT = t => { const x = Math.max(0, t) / DT, i = Math.min(tab.length - 2, Math.floor(x)); return tab[i] + (tab[i + 1] - tab[i]) * (x - i) };
export function tOfS(s) { let lo = 0, hi = tab.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tab[m] <= s) lo = m; else hi = m } return (lo + (s - tab[lo]) / (tab[hi] - tab[lo] || 1)) * DT }
const S0 = sOfT(DROP);
// Tanz-Beat: läuft in der Zeitlupe langsamer (32 bis ca. 35,6) und springt am Schnitt bei Takt 10 wieder auf den Musik-Beat
export function danceBeat(t) { if (t >= bar(10)) return (t - DROP) / BEAT; return (sOfT(t) - S0) / BEAT }
export const musicBeat = t => (t - DROP) / BEAT;

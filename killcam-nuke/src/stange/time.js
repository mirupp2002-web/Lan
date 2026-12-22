// Zeitleiste (Filmzeit in Sekunden) – gilt für Bild, HUD und Ton
export const TL = {
  dur: 45, fight0: 2.6, click: 12.6, throwGun: 13.5, aimAll: 14.0, rise0: 15.6, rise1: 17.4, lightsOut: 16.2,
  beat: 18.0, bpm: 128, spinGrip: 20.6, climb: 23.2, invert: 25.8, special0: 29.6, special1: 36.0, end: 42.0,
  drop: { rupp: 20.4, lugga: 21.9, xari: 23.6, loises: 25.4, michi: 28.2 },
};
// Tanz-Zeit: während des Spezialmoves läuft die Welt in Zeitlupe
const SL0 = 30.4, SL1 = 34.9, RATE = .34, R = .45;
const speedAt = t => { const a = Math.min(1, Math.max(0, (t - SL0 + R) / R)), b = Math.min(1, Math.max(0, (t - SL1) / R)); return 1 - (1 - RATE) * a * (1 - b) };
const tab = []; { let s = 0; for (let i = 0; i <= 46 * 240; i++) { tab.push(s); s += speedAt(i / 240) / 240 } }
export const danceT = t => { const x = Math.max(0, Math.min(tab.length - 2, t * 240)), i = Math.floor(x); return tab[i] + (tab[i + 1] - tab[i]) * (x - i) };

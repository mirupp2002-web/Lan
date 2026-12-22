// Zeitleiste "Sonnenuntergang" (Sekunden)
export const TL = { dur: 15, hands: 4.5, front: 6.3, sit: 9.1, back: 11.4, stop: 9.5, sit0: 9.55, sit1: 11.3, lean: 12.2, land: 8.0, text: 13.0 };
export const SPEED = 1.02, ZEND = 2.0;                       // Gehtempo (m/s), Platz zum Hinsetzen
export const walkZ = t => { const u = TL.stop - t; return u <= 0 ? ZEND : ZEND - SPEED * (u < .8 ? u * u / 1.6 : u - .4) };

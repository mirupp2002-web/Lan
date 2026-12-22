// Folge 1 "Kennenlernen": Zeitleiste in Sekunden
export const TL = { dur: 15, hands: 3.5, touch: 4.55, fuse: 5.0, faces: 5.7, crowd: 9.3, end: 11.3, text: 12.7 };
export const CUTS = [TL.hands, TL.faces, TL.crowd, TL.end];
export const power = t => t < TL.touch ? 1 : t < TL.fuse ? (Math.sin(t * 91) * Math.sin(t * 57) > -.1 ? 1 : .25) : 0;   // Strom: flackert, dann fliegt die Sicherung

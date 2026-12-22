// 2D-Einblendungen
import { V3, cl, sm } from '../util.js';
import { TL } from './time.js';
const Y = '#e9b13a';
const FONT = (w, px) => `${w} ${px}px "Inter","Liberation Sans",Arial,sans-serif`;
function txt(c, s, x, y, px, o = {}) { c.save(); c.font = FONT(o.w || 800, px); c.textAlign = o.align || 'center'; if (o.ls) c.letterSpacing = o.ls + 'px'; c.fillStyle = 'rgba(0,0,0,.55)'; c.fillText(s, x + 3, y + 3); c.fillStyle = o.col || '#fff'; c.fillText(s, x, y); c.restore() }
export function drawHUD(c, W, H, t) {
  const u = H / 1080, w = W / u, h = 1080, cx = w / 2; c.save(); c.scale(u, u);
  const ti = sm((t - .4) / .4) * (1 - sm((t - 2.5) / .3));
  if (ti > 0) { c.globalAlpha = ti; txt(c, 'LAN-DEATHMATCH', cx, 870, 120, { w: 900, ls: 8 }); txt(c, 'JEDER GEGEN JEDEN', cx, 950, 52, { w: 700, ls: 16, col: Y }); c.globalAlpha = 1 }
  // Munition leer
  const am = sm((t - TL.click) / .15) * (1 - sm((t - TL.throwGun) / .2));
  if (am > 0) { c.globalAlpha = am; c.fillStyle = 'rgba(12,14,18,.7)'; c.fillRect(w - 420, h - 150, 360, 96); txt(c, '0 / 0', w - 240, h - 80, 68, { w: 900, col: '#ff3b3b' }); c.globalAlpha = 1 }
  // Drehzahlmesser (ohne Text)
  const g = sm((t - TL.special0 - .7) / .3) * (1 - sm((t - TL.special1 + .5) / .3));
  if (g > 0) {
    const x = w - 230, y = h - 170, r = 150, v = cl(sm((t - TL.special0 - .8) / 4.2) * 1.02 + (t > 34.4 ? Math.sin(t * 40) * .025 : 0), 0, 1.04), A = k => Math.PI * (.8 + 1.4 * k);
    c.globalAlpha = g; c.fillStyle = 'rgba(12,14,18,.75)'; c.beginPath(); c.arc(x, y, r + 22, 0, 7); c.fill();
    c.lineWidth = 16; c.strokeStyle = '#3a404c'; c.beginPath(); c.arc(x, y, r - 8, A(0), A(.75)); c.stroke(); c.strokeStyle = '#e8262c'; c.beginPath(); c.arc(x, y, r - 8, A(.75), A(1)); c.stroke();
    c.strokeStyle = '#fff'; for (let i = 0; i <= 10; i++) { const a = A(i / 10); c.lineWidth = i % 5 ? 3 : 6; c.beginPath(); c.moveTo(x + Math.cos(a) * (r - 34), y + Math.sin(a) * (r - 34)); c.lineTo(x + Math.cos(a) * (r - 18), y + Math.sin(a) * (r - 18)); c.stroke() }
    c.strokeStyle = v > .75 ? '#ff4a3a' : Y; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(A(v)) * (r - 30), y + Math.sin(A(v)) * (r - 30)); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill(); c.globalAlpha = 1;
  }
  const ec = sm((t - TL.end) / .5);
  if (ec > 0) {
    c.globalAlpha = ec * .72; c.fillStyle = '#05070b'; c.fillRect(0, 0, w, h); c.globalAlpha = ec;
    txt(c, 'MVP DER RUNDE', cx, 290, 84, { w: 900, ls: 12, col: Y }); c.fillStyle = Y; c.fillRect(cx - 360 * ec, 322, 720 * ec, 5);
    txt(c, 'THORSTEN', cx, 540, 210, { w: 900, ls: 10 });
    txt(c, '0 KILLS  ·  1 STANGE', cx, 660, 64, { w: 800, ls: 6 });
    const e2 = sm((t - TL.end - .8) / .5); c.globalAlpha = e2; txt(c, 'LAN-PARTY  ·  2.–6. JANUAR 2027', cx, 890, 66, { w: 900, ls: 8, col: Y }); c.globalAlpha = 1;
  }
  c.restore();
}

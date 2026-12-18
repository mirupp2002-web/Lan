// CS2-artiges HUD (2D-Overlay pro Bild)
import { tOfS, speed } from './timing.js';
import { TK, REF } from './film.js';
const T_COL = '#e9b13a', CT_COL = '#5f9cf2', RED = '#d9262c';
const NAME = { michi: 'MICHI', loises: 'LOISES', xari: 'XARI', lugga: 'LUGGA', rupp: 'RUPP', thorsten: 'THORSTEN REICHART' };
const WEAPON = { michi: 'AK-47', loises: 'M4A4', xari: 'AWP', lugga: 'MP9', rupp: 'DESERT EAGLE' };
const AMMO = { michi: '30 / 90', loises: '30 / 90', xari: '10 / 30', lugga: '30 / 120', rupp: '7 / 35' };
const sm = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k) };
const FONT = (w, px) => `${w} ${px}px "Inter Display","Inter","Liberation Sans",Arial,sans-serif`;
function txt(c, s, x, y, px, o = {}) {
  c.save(); c.font = FONT(o.w || 800, px); c.textAlign = o.align || 'left'; c.textBaseline = o.base || 'alphabetic'; const cond = o.cond ?? .86; c.translate(x, y); c.scale(cond, 1);
  if (o.ls) c.letterSpacing = o.ls + 'px';
  if (o.shadow !== false) { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillText(s, 2, 2.5) }
  if (o.stroke) { c.lineWidth = o.stroke; c.strokeStyle = 'rgba(0,0,0,.6)'; c.strokeText(s, 0, 0) }
  c.fillStyle = o.col || '#fff'; c.fillText(s, 0, 0); const w = c.measureText(s).width * cond; c.restore(); return w;
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath() }
function boot(c, x, y, sc, col = '#fff') { c.save(); c.translate(x, y); c.scale(sc, sc); c.fillStyle = col; c.beginPath(); c.moveTo(0, -18); c.lineTo(14, -18); c.lineTo(15, -4); c.quadraticCurveTo(34, -2, 36, 8); c.lineTo(36, 14); c.lineTo(-2, 14); c.closePath(); c.fill(); c.fillRect(-2, 14, 38, 4); for (let i = 0; i < 4; i++) c.fillRect(2 + i * 9, 18, 5, 4); c.restore() }
function crossIcon(c, x, y, s, col) { c.fillStyle = col; c.fillRect(x - s * .15, y - s * .5, s * .3, s); c.fillRect(x - s * .5, y - s * .15, s, s * .3) }
function shield(c, x, y, s, col) { c.fillStyle = col; c.beginPath(); c.moveTo(x - s * .45, y - s * .5); c.lineTo(x + s * .45, y - s * .5); c.lineTo(x + s * .45, y); c.quadraticCurveTo(x + s * .45, y + s * .35, x, y + s * .55); c.quadraticCurveTo(x - s * .45, y + s * .35, x - s * .45, y); c.closePath(); c.fill() }

export function drawHUD(c, W, H, t, s, info, F) {
  const u = H / 1080; c.save(); c.scale(u, u); const w = W / u, h = 1080;
  const kills = TK.filter(k => s >= k.c + .1).length, tNow = t;
  // --- Titel ---
  const ti = sm(.7, 1.3, t) * (1 - sm(3.0, 3.35, t));
  if (ti > 0) { c.globalAlpha = ti; txt(c, 'NUKE', 110 + (1 - ti) * -30, 900, 190, { w: 900, ls: 14, cond: .8 }); txt(c, '5 GEGEN 1', 118 + (1 - ti) * -30, 960, 54, { w: 700, ls: 16, col: T_COL, cond: .85 }); c.fillStyle = T_COL; c.globalAlpha = ti; c.fillRect(110, 972, 540 * ti, 4); c.globalAlpha = 1 }
  // --- Namensschilder (Vorstellung) ---
  if (info && info.id && t >= 3.4 && t < 7.0) {
    const id = info.id, col = id === 'thorsten' ? CT_COL : T_COL; const i0 = id === 'thorsten' ? 3.4 + 5 * .62 : t - ((t - 3.4) % .62); const a = sm(0, .12, t - i0) * (id === 'thorsten' ? 1 - sm(6.75, 7.0, t) : 1);
    c.globalAlpha = a; const x = 110, y = 880; const g = c.createLinearGradient(x, 0, x + 760, 0); g.addColorStop(0, 'rgba(10,12,16,.82)'); g.addColorStop(1, 'rgba(10,12,16,0)'); c.fillStyle = g; c.fillRect(x - 30, y - 74, 820, 150);
    c.fillStyle = col; c.fillRect(x - 30, y - 74, 7, 150);
    txt(c, id === 'thorsten' ? 'CT' : 'T', x, y - 28, 34, { w: 900, col, ls: 3 });
    txt(c, NAME[id], x + 56, y - 24, 66, { w: 900, ls: 3, cond: .84 });
    if (id === 'thorsten') { txt(c, 'FC DETTENSCHWANG  ·  TRIKOT 10', x, y + 38, 36, { w: 700, col: '#d8dde6', ls: 3 }); txt(c, '100', x + 640, y + 38, 36, { w: 800, col: '#fff' }); crossIcon(c, x + 622, y + 26, 20, '#fff') }
    else { txt(c, WEAPON[id], x, y + 38, 38, { w: 700, col: '#d8dde6', ls: 3 }); txt(c, AMMO[id], x + 440, y + 38, 38, { w: 800, col: '#fff', ls: 2 }); }
    c.globalAlpha = 1;
  }
  // --- Scoreboard oben Mitte ---
  const sb = sm(6.9, 7.4, t) * (1 - sm(43.2, 43.8, t));
  if (sb > 0) {
    c.globalAlpha = sb; const cx = w / 2, y = 26, remain = Math.max(0, 95 - Math.floor(Math.max(0, t - 7))); const mm = Math.floor(remain / 60), ss = String(remain % 60).padStart(2, '0');
    c.fillStyle = 'rgba(14,16,20,.82)'; rr(c, cx - 92, y, 184, 62, 6); c.fill();
    c.fillStyle = CT_COL; rr(c, cx - 208, y, 108, 62, 6); c.fill(); c.fillStyle = T_COL; rr(c, cx + 100, y, 108, 62, 6); c.fill();
    txt(c, String(5 - kills + (kills > 0 ? 0 : 0)), cx + 154, y + 46, 46, { w: 900, align: 'center', col: '#16181c', shadow: false });
    txt(c, '1', cx - 154, y + 46, 46, { w: 900, align: 'center', col: '#101319', shadow: false });
    txt(c, `${mm}:${ss}`, cx, y + 44, 40, { w: 800, align: 'center', col: '#fff', ls: 1 });
    c.globalAlpha = 1;
  }
  // --- Zeitlupe-Anzeige ---
  const sp = speed(s), slow = sm(.95, .8, sp) * sm(7.8, 8.3, t) * (1 - sm(40, 40.5, t));
  if (slow > 0 && t < 41) { c.globalAlpha = slow * .95; c.fillStyle = 'rgba(14,16,20,.7)'; rr(c, 60, 42, 340, 56, 6); c.fill(); c.fillStyle = RED; c.beginPath(); c.arc(92, 70, 8, 0, 7); c.fill(); txt(c, 'ZEITLUPE', 112, 83, 30, { w: 800, ls: 3, shadow: false }); txt(c, sp.toFixed(2).replace('.', ',') + '×', 384, 83, 30, { w: 800, align: 'right', col: T_COL, shadow: false }); c.globalAlpha = 1 }
  // --- Killfeed ---
  let n = 0; for (const k of TK) { const tk = tOfS(k.c + .12); if (t < tk || t > tk + 4.2) continue; n++ }
  let yy = 34; for (const k of TK) {
    const tk = tOfS(k.c + .12); if (t < tk || t > tk + 4.2) continue; const a = sm(0, .12, t - tk) * (1 - sm(3.7, 4.2, t - tk));
    c.globalAlpha = a; const name = NAME[k.id], me = 'THORSTEN'; c.font = FONT(800, 32); const wv = c.measureText(name).width * .86, wm = c.measureText(me).width * .86, bw = wm + wv + 150, x = w - 50 - bw;
    c.fillStyle = 'rgba(12,14,18,.82)'; rr(c, x, yy, bw, 52, 5); c.fill(); c.lineWidth = 3; c.strokeStyle = RED; rr(c, x, yy, bw, 52, 5); c.stroke();
    txt(c, me, x + 16, yy + 37, 32, { w: 800, col: CT_COL, shadow: false }); boot(c, x + 24 + wm, yy + 28, .7, '#fff'); txt(c, name, x + 24 + wm + 66, yy + 37, 32, { w: 800, col: T_COL, shadow: false });
    c.globalAlpha = 1; yy += 62;
  }
  // --- HP unten links / Zähler unten rechts ---
  const hp = sm(7.0, 7.5, t) * (1 - sm(43.2, 43.8, t));
  if (hp > 0) {
    c.globalAlpha = hp; c.fillStyle = 'rgba(12,14,18,.6)'; rr(c, 60, h - 130, 330, 84, 6); c.fill();
    crossIcon(c, 96, h - 88, 34, '#fff'); txt(c, '100', 130, h - 62, 62, { w: 900, shadow: false }); shield(c, 262, h - 88, 34, '#aeb6c2'); txt(c, '100', 292, h - 62, 62, { w: 900, shadow: false, col: '#aeb6c2' });
    if (t > 18) { c.fillStyle = 'rgba(12,14,18,.6)'; rr(c, w - 470, h - 130, 410, 84, 6); c.fill(); boot(c, w - 442, h - 76, 1.0, '#fff'); txt(c, 'GRÄTSCHEN', w - 390, h - 74, 28, { w: 700, col: '#d8dde6', ls: 2, shadow: false }); txt(c, `${kills} / 5`, w - 82, h - 62, 62, { w: 900, align: 'right', shadow: false, col: kills === 5 ? T_COL : '#fff' }) }
    c.globalAlpha = 1;
  }
  // --- Rote Karte ---
  const tc = tOfS(REF.card + .3), rc = sm(0, .15, t - tc) * (1 - sm(2.0, 2.4, t - tc));
  if (rc > 0 && t < 42) { c.globalAlpha = rc; const x = w / 2, y = h - 210; c.fillStyle = 'rgba(14,16,20,.8)'; rr(c, x - 420, y - 70, 840, 130, 8); c.fill(); c.fillStyle = RED; rr(c, x - 392, y - 50, 62, 88, 6); c.fill(); txt(c, 'ROTE KARTE', x - 300, y + 4, 70, { w: 900, ls: 5, cond: .82 }); txt(c, 'FÜR THORSTEN REICHART  ·  GRÄTSCHE VON HINTEN', x - 298, y + 40, 28, { w: 700, col: '#d8dde6', ls: 2 }); c.globalAlpha = 1 }
  // --- Endkarte (MVP) ---
  const ec = sm(42.0, 42.7, t);
  if (ec > 0) {
    c.globalAlpha = ec * .72; const g = c.createRadialGradient(w / 2, h / 2, 100, w / 2, h / 2, 1100); g.addColorStop(0, 'rgba(6,8,12,.55)'); g.addColorStop(1, 'rgba(0,0,0,.92)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = ec;
    const cx = w / 2; txt(c, 'MVP DER RUNDE', cx, 330, 92, { w: 900, align: 'center', ls: 12, cond: .8, col: T_COL });
    c.fillStyle = T_COL; c.fillRect(cx - 360 * ec, 358, 720 * ec, 4);
    txt(c, 'THORSTEN REICHART', cx, 520, 150, { w: 900, align: 'center', ls: 6, cond: .78 });
    txt(c, 'FC DETTENSCHWANG', cx, 586, 44, { w: 700, align: 'center', ls: 14, col: '#d8dde6' });
    txt(c, '5 GRÄTSCHEN  ·  0 TREFFER  ·  1 ROTE KARTE', cx, 690, 44, { w: 700, align: 'center', ls: 5, col: '#fff' });
    const e2 = sm(43.0, 43.6, t); c.globalAlpha = e2; txt(c, 'LAN-PARTY  ·  2.–6. JANUAR 2027', cx, 900, 66, { w: 900, align: 'center', ls: 8, cond: .82, col: T_COL }); txt(c, 'Ergebnisse, Turniere & Zocker-Tabelle live auf der LAN-Seite', cx, 960, 34, { w: 600, align: 'center', ls: 2, col: '#aeb6c2' });
    c.globalAlpha = 1;
  }
  c.restore();
}

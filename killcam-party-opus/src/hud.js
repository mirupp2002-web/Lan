// Overlays: Titel, Namensschilder, Killfeed, Munition, Drehzahlmesser, MVP-Karte
import { bar, BEAT, DROP, danceBeat } from './timing.js';
import { SC, DROPB, DRY, tOfBeat } from './film.js';
import { spinRate } from './moves.js';
const GOLD = '#ffb52e', PINK = '#ff3da8', CY = '#2bd0ff', RED = '#ff2a2a';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { const k = cl((x - a) / (b - a)); return k * k * (3 - 2 * k) };
const NAME = { michi: 'MICHI', loises: 'LOISES', xari: 'XARI', lugga: 'LUGGA', rupp: 'RUPP', thorsten: 'THORSTEN' }, WEAPON = { michi: 'AK-47', loises: 'M4A4', xari: 'AWP', lugga: 'MP9', rupp: 'DESERT EAGLE', thorsten: 'M4A4' };
const FONT = (w, px) => `${w} ${px}px "Inter Display","Inter","Liberation Sans",Arial,sans-serif`;
function txt(c, s, x, y, px, o = {}) { c.save(); c.font = FONT(o.w || 800, px); c.textBaseline = 'alphabetic'; if (o.ls) c.letterSpacing = o.ls + 'px'; const cond = o.cond ?? .88, w = c.measureText(s).width * cond; c.translate(x - (o.align === 'center' ? w / 2 : o.align === 'right' ? w : 0), y); c.scale(cond, 1); if (o.glow) { c.shadowColor = o.glow; c.shadowBlur = o.blur || 30 } if (o.shadow !== false) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillText(s, 2.5, 3) } c.fillStyle = o.col || '#fff'; c.fillText(s, 0, 0); c.restore(); return w }
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r) }
const KILLS = [[1.3, 'lugga', 'rupp'], [2.3, 'xari', 'loises'], [3.9, 'michi', 'lugga'], [5.7, 'lugga', 'michi'], [9.55, 'rupp', 'rupp'], [10.7, 'loises', 'xari']];
function note(c, x, y, s, col) { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.ellipse(-7, 9, 6, 4.5, -.3, 0, 7); c.ellipse(11, 6, 6, 4.5, -.3, 0, 7); c.fill(); c.beginPath(); c.moveTo(-2, 8); c.lineTo(-2, -12); c.lineTo(16, -15); c.lineTo(16, 5); c.stroke(); c.fillRect(-2, -14, 18, 5); c.restore() }
function gunIcon(c, x, y, s, col) { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = col; c.fillRect(-26, -6, 44, 9); c.fillRect(18, -4, 14, 3); c.fillRect(-34, -5, 10, 12); c.fillRect(-10, 2, 7, 11); c.beginPath(); c.moveTo(0, 2); c.lineTo(8, 2); c.lineTo(13, 15); c.lineTo(5, 16); c.fill(); c.restore() }

export function drawHUD(c, W, H, t, info) {
  c.save(); c.scale(H / 1080, H / 1080); const w = W / (H / 1080), b = danceBeat(t);
  // Titel
  const ti = sm(.35, .8, t) * (1 - sm(2.45, 2.75, t));
  if (ti > 0) { c.globalAlpha = ti; const dx = (1 - sm(.35, .8, t)) * -60; txt(c, 'JEDER GEGEN JEDEN', 104 + dx, 905, 128, { w: 900, ls: 4, cond: .82 }); c.fillStyle = GOLD; c.fillRect(108, 930, 560 * ti, 6); txt(c, 'DEATHMATCH', 108 + dx, 990, 46, { w: 700, ls: 16, col: GOLD }); c.globalAlpha = 1 }
  // Namensschild
  if (info.id && t > 2.8 && t < 12) {
    const st = { michi: SC.michi, lugga: SC.lugga, loises: SC.loises, rupp: SC.rupp, thorsten: SC.thor }[info.id], a = sm(st, st + .15, t), id = info.id, y = 930;
    const plate = (id, x) => { const g = c.createLinearGradient(x - 30, 0, x + 640, 0); g.addColorStop(0, 'rgba(6,8,14,.85)'); g.addColorStop(1, 'rgba(6,8,14,0)'); c.fillStyle = g; c.fillRect(x - 30, y - 78, 670, 132); c.fillStyle = GOLD; c.fillRect(x - 30, y - 78, 8, 132); txt(c, NAME[id], x, y - 14, 70, { w: 900, ls: 3 }); txt(c, WEAPON[id], x, y + 34, 34, { w: 700, ls: 4, col: '#cfd6e2' }) };
    c.globalAlpha = a * (id === 'thorsten' ? 1 - sm(11.3, 11.5, t) : 1); plate(id, 110); if (id === 'loises') { c.globalAlpha = a; c.save(); c.translate(w - 760, 0); plate('xari', 110); c.restore() } c.globalAlpha = 1;
  }
  // Munition Thorsten
  if (t >= SC.thor && t < SC.pole) { const a = 1 - sm(11.75, 12.0, t), n = Math.max(0, 6 - [10.28, 10.38, 10.48, 10.58, 10.68, 10.78].filter(x => t >= x).length), dry = DRY.some(x => t >= x && t < x + .09); c.globalAlpha = a; c.fillStyle = 'rgba(6,8,14,.8)'; rr(c, w - 400, 868, 300, 116, 8); c.fill(); txt(c, String(n), w - 250, 958, 96, { w: 900, align: 'right', col: n ? '#fff' : RED, glow: dry ? RED : null }); txt(c, '/ 0', w - 236, 958, 48, { w: 700, col: n ? '#aab3c2' : '#c56' }); c.globalAlpha = 1 }
  // Killfeed Kampf / danach Tanz-Feed
  let y = 60; const row = (t0, dur, f) => { if (t < t0 || t > t0 + dur) return; c.globalAlpha = sm(t0, t0 + .12, t) * (1 - sm(t0 + dur - .4, t0 + dur, t)); f(y); y += 62; c.globalAlpha = 1 };
  if (t < 12.6) for (const [k, a, v] of KILLS) row(k, 2.4, y => { c.font = FONT(800, 32); c.fillStyle = 'rgba(6,8,14,.78)'; rr(c, w - 500, y, 440, 50, 6); c.fill(); c.strokeStyle = 'rgba(255,60,60,.75)'; c.lineWidth = 2; c.stroke(); txt(c, NAME[a], w - 480, y + 36, 32, { col: GOLD }); gunIcon(c, w - 278, y + 24, .95, '#fff'); txt(c, NAME[v], w - 80, y + 36, 32, { align: 'right', col: CY }) });
  if (t > DROP && (t < bar(8) || t > bar(10))) for (const id of ['rupp', 'lugga', 'xari', 'loises', 'michi']) row(tOfBeat(DROPB[id]) + .15, 2.6, y => { c.fillStyle = 'rgba(10,6,18,.78)'; rr(c, w - 420, y, 360, 50, 25); c.fill(); c.strokeStyle = PINK; c.lineWidth = 2.5; c.stroke(); note(c, w - 385, y + 26, 1, PINK); txt(c, NAME[id] + ' TANZT', w - 350, y + 36, 31, {}) });
  // Drehzahlmesser (ohne Text)
  const tk = sm(bar(8) + .15, bar(8) + .5, t) * (1 - sm(bar(10) + .05, bar(10) + .35, t));
  if (tk > 0) {
    const r0 = (t < bar(10) ? spinRate(b) / 3.0 : 1), over = sm(.86, 1, r0), rv = cl(.08 + r0 * .97 + over * .03 * Math.sin(t * 60)), R = 215, sh = over * 5, cx = w - 300 + Math.sin(t * 83) * sh, cy = 770 + Math.cos(t * 97) * sh, A0 = Math.PI * .78, A1 = Math.PI * 2.22, an = k => A0 + (A1 - A0) * k;
    c.save(); c.globalAlpha = tk; c.translate(cx, cy); c.scale(.8 + .2 * tk, .8 + .2 * tk);
    const g = c.createRadialGradient(0, 0, 20, 0, 0, R + 26); g.addColorStop(0, over > .1 ? `rgba(${40 + 70 * over},8,12,.94)` : 'rgba(16,20,30,.94)'); g.addColorStop(1, 'rgba(4,5,9,.95)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R + 24, 0, 7); c.fill(); c.lineWidth = 9; c.strokeStyle = '#c3c9d4'; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#4c5260'; c.beginPath(); c.arc(0, 0, R + 16, 0, 7); c.stroke();
    c.lineWidth = 22; c.strokeStyle = '#b01418'; if (over > 0) { c.shadowColor = RED; c.shadowBlur = 40 * over; c.strokeStyle = RED } c.beginPath(); c.arc(0, 0, R - 8, an(.78), an(1)); c.stroke(); c.shadowBlur = 0;
    for (let i = 0; i <= 40; i++) { const a = an(i / 40), big = i % 5 === 0; c.strokeStyle = i / 40 >= .78 ? '#ffd9d9' : '#fff'; c.lineWidth = big ? 6 : 2.5; c.beginPath(); c.moveTo(Math.cos(a) * (R + 2), Math.sin(a) * (R + 2)); c.lineTo(Math.cos(a) * (R - (big ? 28 : 15)), Math.sin(a) * (R - (big ? 28 : 15))); c.stroke(); if (big) { c.font = FONT(800, 38); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = i / 40 >= .78 ? '#ff6a6a' : '#fff'; c.fillText(String(i / 5), Math.cos(a) * (R - 58), Math.sin(a) * (R - 58)) } }
    // Symbol: Figur an der Stange statt Beschriftung
    c.strokeStyle = '#aeb6c4'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 62); c.lineTo(0, 138); c.stroke(); c.beginPath(); c.moveTo(4, 98); c.lineTo(40, 98); c.moveTo(4, 98); c.lineTo(-28, 98); c.stroke(); c.fillStyle = '#aeb6c4'; c.beginPath(); c.arc(-40, 98, 9, 0, 7); c.fill();
    const a = an(rv); c.save(); c.rotate(a); c.shadowColor = '#ff5a2a'; c.shadowBlur = 18; c.fillStyle = '#ff4a22'; c.beginPath(); c.moveTo(-34, -7); c.lineTo(R - 20, -2); c.lineTo(R - 20, 2); c.lineTo(-34, 7); c.fill(); c.restore(); c.fillStyle = '#22262f'; c.beginPath(); c.arc(0, 0, 24, 0, 7); c.fill(); c.strokeStyle = '#8b92a0'; c.lineWidth = 4; c.stroke(); c.restore();
  }
  // Blitz beim Drop und beim Ausrasten
  const fl = Math.max(t >= DROP ? 1 - (t - DROP) / .16 : 0, t >= bar(10) ? 1 - (t - bar(10)) / .22 : 0); if (fl > 0 && fl <= 1) { c.fillStyle = `rgba(255,255,255,${.75 * fl * fl})`; c.fillRect(0, 0, w, 1080) }
  // MVP-Karte
  const mv = bar(14) + BEAT * 2, k = sm(mv, mv + .3, t);
  if (k > 0) {
    c.globalAlpha = k; const g = c.createLinearGradient(0, 560, 0, 1080); g.addColorStop(0, 'rgba(6,4,14,0)'); g.addColorStop(.45, 'rgba(6,4,14,.80)'); g.addColorStop(1, 'rgba(6,4,14,.95)'); c.fillStyle = g; c.fillRect(0, 560, w, 520); const dy = (1 - k) * 60;
    txt(c, 'MVP: THORSTEN', w / 2, 830 + dy, 150, { w: 900, align: 'center', ls: 5, col: GOLD, glow: 'rgba(255,150,30,.55)', blur: 34 }); const k2 = sm(mv + .35, mv + .6, t), k3 = sm(mv + .8, mv + 1.1, t);
    c.globalAlpha = k2; txt(c, '0 KILLS, 1 STANGE', w / 2, 920, 70, { w: 800, align: 'center', ls: 8 }); c.globalAlpha = k3; c.fillStyle = PINK; c.fillRect(w / 2 - 330, 950, 660, 4); txt(c, 'LAN 2. BIS 6. JANUAR 2027', w / 2, 1016, 50, { w: 700, align: 'center', ls: 7, col: '#dfe6f5' }); c.globalAlpha = 1;
  }
  c.restore();
}

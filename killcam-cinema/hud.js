// HUD im CS-Stil (2D-Overlay)
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const eOut = k => 1 - Math.pow(1 - cl(k), 3);
const back = k => { k = cl(k); const c = 1.8; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2) };
const FONT = '"Arial Narrow","Liberation Sans Narrow","DejaVu Sans Condensed",Arial,sans-serif';

export function makeHud(W, H, KILLS) {
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; const x = canvas.getContext('2d');
  const S = H / 1080;
  const faces = {};
  if (typeof KCFACES !== 'undefined') for (const [k, v] of Object.entries(KCFACES)) { const im = new Image(); im.src = v; faces[k] = im }
  const rr = (X, Y, w, h, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath() };
  const face = (id, X, Y, s) => { const im = faces[id]; x.save(); x.beginPath(); x.arc(X + s / 2, Y + s / 2, s / 2, 0, 7); x.clip(); if (im && im.complete) x.drawImage(im, 0, 20, 176, 176, X, Y, s, s); else { x.fillStyle = '#556'; x.fillRect(X, Y, s, s) } x.restore(); x.lineWidth = 2 * S; x.strokeStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.arc(X + s / 2, Y + s / 2, s / 2, 0, 7); x.stroke() };
  const txt = (s, X, Y, size, col = '#fff', w = 'bold', al = 'left', sh = true) => { x.font = `${w} ${size * S}px ${FONT}`; x.textAlign = al; x.textBaseline = 'alphabetic'; if (sh) { x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 6 * S; x.shadowOffsetY = 1 * S } x.fillStyle = col; x.fillText(s, X, Y); x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0 };
  const rifle = (X, Y, s, col) => { x.save(); x.translate(X, Y); x.scale(s, s); x.fillStyle = col; x.fillRect(0, 7, 38, 4); x.fillRect(24, 3, 14, 5); x.fillRect(-8, 6, 10, 7); x.fillRect(12, 11, 4, 9); x.fillRect(16, 11, 8, 3); x.fillRect(36, 5, 8, 2); x.restore() };
  const skull = (X, Y, s) => { x.save(); x.translate(X, Y); x.scale(s, s); x.fillStyle = '#fff'; x.beginPath(); x.arc(8, 7, 7, 0, 7); x.fill(); x.fillRect(4, 10, 8, 6); x.fillStyle = '#c0392b'; x.beginPath(); x.arc(5, 7, 2, 0, 7); x.arc(11, 7, 2, 0, 7); x.fill(); x.restore() };

  function draw(t, sh, E) {
    const KL = E.KILLS;
    x.clearRect(0, 0, W, H);
    const fadeIn = cl(t / .7);
    x.globalAlpha = fadeIn;
    // Kopfzeile
    x.fillStyle = 'rgba(8,10,14,.62)'; rr(34 * S, 28 * S, 238 * S, 34 * S, 5 * S); x.fill();
    x.fillStyle = '#e03b3b'; x.beginPath(); x.arc(54 * S, 45 * S, 6 * S, 0, 7); x.fill();
    txt('KILLCAM', 70 * S, 52 * S, 20, '#fff', 'bold'); txt('MICHI', 168 * S, 52 * S, 20, '#f0b232', 'bold');
    // Score / Zeit
    const cx = W / 2; x.fillStyle = 'rgba(8,10,14,.62)'; rr(cx - 136 * S, 22 * S, 272 * S, 46 * S, 6 * S); x.fill();
    txt('15', cx - 98 * S, 56 * S, 30, '#f0b232', 'bold', 'center'); txt('14', cx + 98 * S, 56 * S, 30, '#6aa8ff', 'bold', 'center');
    const rem = Math.max(0, 31 - t * .6 + 0); const mm = Math.floor(rem / 60), ss = Math.floor(rem % 60); txt(`${mm}:${String(ss).padStart(2, '0')}`, cx, 56 * S, 28, '#fff', 'bold', 'center');
    // Überlebende Gegner (Balken)
    const alive = KL.filter(k => t < k.th).length; for (let i = 0; i < 5; i++) { x.fillStyle = i < alive ? '#6aa8ff' : 'rgba(255,255,255,.14)'; rr(cx + 130 * S + i * 11 * S, 36 * S, 7 * S, 20 * S, 2 * S); x.fill() }
    // Killfeed
    let n = 0; for (const k of KL) {
      const u = (t - k.th); if (u < 0) continue; const a = eOut(u / .25); const Y = (88 + n * 44) * S; n++;
      const w = 360 * S, X = W - 40 * S - w + (1 - a) * 90 * S; x.globalAlpha = fadeIn * a;
      x.fillStyle = 'rgba(10,12,16,.7)'; rr(X, Y, w, 36 * S, 5 * S); x.fill(); x.lineWidth = 2 * S; x.strokeStyle = '#d44'; rr(X, Y, w, 36 * S, 5 * S); x.stroke();
      face('michi', X + 8 * S, Y + 4 * S, 28 * S); txt('Michi', X + 42 * S, Y + 25 * S, 20, '#f0b232');
      rifle(X + 118 * S, Y + 8 * S, 1.5 * S, '#fff'); skull(X + 192 * S, Y + 10 * S, 1.1 * S);
      const nm = k.name.split(' ')[0]; txt(nm, X + 218 * S, Y + 25 * S, 20, '#6aa8ff'); face(k.id, X + w - 36 * S, Y + 4 * S, 28 * S); x.globalAlpha = fadeIn;
    }
    // Hitmarker
    for (const k of KL) { const u = t - k.th; if (u >= 0 && u < .35) { const a = 1 - u / .35, s = (12 + u * 30) * S; x.strokeStyle = `rgba(255,255,255,${a})`; x.lineWidth = 3 * S; x.beginPath(); for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { x.moveTo(W / 2 + dx * s * .45, H / 2 + dy * s * .45); x.lineTo(W / 2 + dx * s, H / 2 + dy * s) } x.stroke(); if (!sh.fps && !sh.scope) { /* im Film kein Fadenkreuz */ } } }
    // Fadenkreuz (FPS)
    if (sh.fps && !sh.scope) { x.strokeStyle = 'rgba(80,255,120,.9)'; x.lineWidth = 2 * S; x.beginPath(); for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { x.moveTo(W / 2 + d[0] * 6 * S, H / 2 + d[1] * 6 * S); x.lineTo(W / 2 + d[0] * 15 * S, H / 2 + d[1] * 15 * S) } x.stroke() }
    // Zielfernrohr
    if (sh.scope !== undefined) { const r = H * .46; x.fillStyle = '#000'; x.beginPath(); x.rect(0, 0, W, H); x.arc(W / 2, H / 2, r, 0, 7, true); x.fill(); x.strokeStyle = 'rgba(0,0,0,.9)'; x.lineWidth = 2 * S; x.beginPath(); x.moveTo(W / 2 - r, H / 2); x.lineTo(W / 2 + r, H / 2); x.moveTo(W / 2, H / 2 - r); x.lineTo(W / 2, H / 2 + r); x.stroke(); x.strokeStyle = 'rgba(255,60,50,.85)'; x.lineWidth = 3 * S; x.beginPath(); x.arc(W / 2, H / 2, 4 * S, 0, 7); x.stroke() }
    // Health / Ammo
    const shots = KL.filter(k => t >= k.ts).length;
    x.fillStyle = 'rgba(8,10,14,.55)'; rr(34 * S, H - 90 * S, 250 * S, 54 * S, 6 * S); x.fill(); txt('+', 52 * S, H - 50 * S, 34, '#fff', 'bold'); txt('100', 86 * S, H - 50 * S, 36, '#fff', 'bold'); txt('⛨ 100', 176 * S, H - 52 * S, 22, '#bcd', 'bold');
    x.fillStyle = 'rgba(8,10,14,.55)'; rr(W - 250 * S, H - 90 * S, 216 * S, 54 * S, 6 * S); x.fill(); txt(String(30 - shots), W - 192 * S, H - 50 * S, 38, '#fff', 'bold', 'right'); txt('/ 90', W - 180 * S, H - 52 * S, 22, '#aab', 'bold');
    // Zeitlupe
    const sp = E.speed; if (sp < .95) { const a = cl((1 - sp) * 1.6); x.globalAlpha = fadeIn * a; txt('◀◀  ZEITLUPE', W / 2 - 40 * S, H - 52 * S, 22, '#fff', 'bold', 'center'); txt('×' + sp.toFixed(2), W / 2 + 90 * S, H - 52 * S, 22, '#f0b232', 'bold', 'left'); x.globalAlpha = fadeIn }
    // Namensschild bei Gesichtsaufnahmen
    for (let i = 0; i < KL.length; i++) { const k = KL[i]; const a0 = k.th - (i === 0 ? 0 : 0), vis = (sh.face && t >= k.th - .6 && t < (KL[i + 1] ? KL[i + 1].aim0 : 99) && !sh.hero) ; if (!vis || sh.fps) continue; const u = cl((t - (k.th)) / .3 + 1), a = eOut(u); const X = 70 * S, Y = H - 220 * S; x.globalAlpha = fadeIn * a; x.fillStyle = 'rgba(8,10,14,.66)'; rr(X, Y, 470 * S, 96 * S, 8 * S); x.fill(); x.fillStyle = '#6aa8ff'; x.fillRect(X, Y, 6 * S, 96 * S); face(k.id, X + 20 * S, Y + 12 * S, 72 * S);
      txt(`GEGNER ${i + 1} VON 5`, X + 108 * S, Y + 34 * S, 17, '#8ec2ff', 'bold'); txt(k.name.toUpperCase(), X + 108 * S, Y + 74 * S, 40, '#fff', 'bold'); txt(t >= k.th ? 'KOPFSCHUSS' : 'CT · IM VISIER', X + 330 * S, Y + 34 * S, 17, t >= k.th ? '#ff7a6b' : '#aab', 'bold'); x.globalAlpha = fadeIn }
    // ACE-Banner
    const ua = t - E.T_ACE; if (ua >= 0 && ua < 3.2) { const a = Math.min(cl(ua / .2), cl((3.2 - ua) / .5)), s = .6 + .4 * back(ua / .45); x.save(); x.globalAlpha = a; x.translate(W / 2, H * .22); x.scale(s, s); x.fillStyle = 'rgba(8,10,14,.6)'; rr(-260 * S, -64 * S, 520 * S, 128 * S, 10 * S); x.fill(); const g = x.createLinearGradient(0, -50 * S, 0, 50 * S); g.addColorStop(0, '#ffe58a'); g.addColorStop(1, '#e8a317'); x.font = `bold ${110 * S}px ${FONT}`; x.textAlign = 'center'; x.fillStyle = g; x.shadowColor = 'rgba(255,190,40,.8)'; x.shadowBlur = 28 * S; x.fillText('ACE', 0, 34 * S); x.shadowBlur = 0; txt('5 KILLS · 5 KOPFSCHÜSSE', 0, 62 * S, 20, '#fff', 'bold', 'center'); x.restore() }
    // MVP-Karte im Finale
    const um = t - 25.0; if (um >= 0) { const a = Math.min(cl(um / .5), cl((E.D - .7 - t) / .5)); const X = W - 640 * S, Y = H - 300 * S; x.globalAlpha = a; x.fillStyle = 'rgba(8,10,14,.68)'; rr(X, Y, 560 * S, 190 * S, 10 * S); x.fill(); x.fillStyle = '#f0b232'; x.fillRect(X, Y, 6 * S, 190 * S); face('michi', X + 26 * S, Y + 28 * S, 116 * S);
      txt('★ MVP DER RUNDE', X + 164 * S, Y + 52 * S, 24, '#f0b232', 'bold'); txt('MICHI', X + 160 * S, Y + 118 * S, 68, '#fff', 'bold'); txt('5 Kills · 5 Headshots · 0 Schaden · ACE auf Dust', X + 164 * S, Y + 158 * S, 20, '#cdd', 'bold'); x.globalAlpha = fadeIn }
    x.globalAlpha = 1;
  }
  return { canvas, draw };
}

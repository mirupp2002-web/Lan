// "Die LAN-Wahrheit": Cartoon-Clip (ohne Gesichter) für die Beamer-Schleife.
// PARTY.draw(ctx, t) ist rein zeitabhängig und wird von render.js Frame für Frame in ein Video gerendert.
const PARTY = (() => {
  const W = 1920, H = 1080, DUR = 34, FLOOR = 960, DESK = 790;
  const INK = '#1d1631';
  const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, k) => a + (b - a) * k;
  const eOut = k => 1 - Math.pow(1 - cl(k), 3);
  const back = k => { k = cl(k); const c = 2; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2) };
  const hs = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v) };
  const S = Math.sin, C = Math.cos, PI = Math.PI;
  const FONT = '"Inter Display","Inter",sans-serif';
  const CONF = ['#ff3d81', '#ffd23f', '#3ddc97', '#4cc9f0', '#b388ff', '#ff8a3d'];

  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath() }
  function fillInk(ctx, fill, lw = 6) { ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke() }
  function text(ctx, s, x, y, size, col, o = {}) {
    ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); if (o.sc) ctx.scale(o.sc, o.sc);
    ctx.font = `900 ${size}px ${FONT}`; ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    if (o.shadow) { ctx.fillStyle = o.shadow; ctx.fillText(s, 0, size * .08) }
    const lw = o.lw ?? size * .16; if (lw > 0) { ctx.lineWidth = lw; ctx.strokeStyle = o.stroke || INK; ctx.strokeText(s, 0, 0) }
    ctx.fillStyle = col; ctx.fillText(s, 0, 0); ctx.restore();
  }
  function limb(ctx, pts, w, col) {
    for (const [lw, c] of [[w + 10, INK], [w, col]]) {
      ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
      ctx.lineWidth = lw; ctx.strokeStyle = c; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
    }
  }
  function bubble(ctx, s, x, y, t0, t, o = {}) {
    const k = back((t - t0) / .3); if (t < t0 || k <= 0.01) return;
    const dur = o.dur || 99; if (t > t0 + dur) { const f = cl(1 - (t - t0 - dur) / .25); if (f <= 0) return; ctx.globalAlpha = f }
    const size = o.size || 40; ctx.font = `900 ${size}px ${FONT}`; const w = ctx.measureText(s).width + 56, h = size + 40;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); if (o.rot) ctx.rotate(o.rot);
    ctx.beginPath(); rr(ctx, -w / 2, -h, w, h, h / 2.4);
    ctx.moveTo(-14 + (o.tail || 0), -2); ctx.lineTo((o.tail || 0), 30); ctx.lineTo(18 + (o.tail || 0), -2);
    fillInk(ctx, o.bg || '#fff', 6);
    text(ctx, s, 0, -h / 2 + 2, size, o.col || INK, { lw: 0 }); ctx.restore(); ctx.globalAlpha = 1;
  }

  // ---------- Figur (Vorderansicht, ohne Gesicht) ----------
  // o: shirt, pants, skin, hair, hairCol, lean, bob, aR, aL ([oben, Beuge]), spread, headDx, headDy, headRot, tie, kneeBend
  function arm(ctx, side, sx, sy, up, bend, col, skin) {
    const a1 = side > 0 ? PI / 2 - up : PI / 2 + up, a2 = side > 0 ? a1 - bend : a1 + bend;
    const ex = sx + C(a1) * 62, ey = sy + S(a1) * 62, hx = ex + C(a2) * 58, hy = ey + S(a2) * 58;
    limb(ctx, [[sx, sy], [ex, ey]], 30, col); limb(ctx, [[ex, ey], [hx - C(a2) * 8, hy - S(a2) * 8]], 28, col);
    ctx.beginPath(); ctx.arc(hx, hy, 17, 0, 7); fillInk(ctx, skin, 5); return [hx, hy];
  }
  function head(ctx, o) {
    ctx.save(); ctx.translate((o.headDx || 0), -305 + (o.headDy || 0)); ctx.rotate(o.headRot || 0);
    const hc = o.hairCol || '#2b2038', st = o.hair || 'short';
    if (st === 'long') { ctx.beginPath(); rr(ctx, -50, -30, 100, 110, 36); fillInk(ctx, hc, 5) }
    ctx.beginPath(); ctx.arc(0, 0, 44, 0, 7); fillInk(ctx, o.skin || '#f2b98f', 6);
    if (st !== 'bald') {
      ctx.beginPath();
      if (st === 'beanie') { ctx.arc(0, -4, 48, PI * 1.02, PI * 1.98); ctx.closePath(); fillInk(ctx, hc, 6); ctx.beginPath(); ctx.arc(0, -52, 11, 0, 7); fillInk(ctx, '#fff', 5) }
      else if (st === 'cap') { ctx.arc(0, -4, 47, PI * 1.02, PI * 1.98); ctx.closePath(); fillInk(ctx, hc, 6); ctx.beginPath(); rr(ctx, -6, -14, 62, 16, 8); fillInk(ctx, hc, 5) }
      else { ctx.arc(0, -6, 47, PI * 1.05, PI * 1.95); ctx.quadraticCurveTo(10, -22, -46, -12); ctx.closePath(); fillInk(ctx, hc, 6) }
    }
    ctx.restore();
  }
  function person(ctx, x, y, o, sit) {
    ctx.save(); ctx.translate(x, y);
    const bob = o.bob || 0; ctx.translate(0, bob);
    if (!sit) {
      const sp = o.spread ?? 24, kb = o.kneeBend || 0;
      for (const sd of [-1, 1]) {
        const fx = sd * (26 + sp * (sd < 0 ? o.legL ?? 1 : o.legR ?? 1)), fy = -(sd < 0 ? o.liftL || 0 : o.liftR || 0);
        limb(ctx, [[sd * 22, -125], [sd * (28 + sp * .5 + kb), -62 + fy * .5], [fx, fy - 6]], 32, o.pants || '#3a4a8a');
        ctx.beginPath(); ctx.ellipse(fx + sd * 8, fy - 4, 30, 15, 0, 0, 7); fillInk(ctx, '#f4f4f4', 5);
      }
    }
    ctx.save(); const hipY = sit ? -170 : -125; ctx.translate(0, hipY); ctx.rotate(o.lean || 0); ctx.translate(0, -hipY);
    // Torso
    ctx.beginPath(); ctx.moveTo(-54, -250); ctx.quadraticCurveTo(0, -270, 54, -250); ctx.lineTo(44, hipY + 10); ctx.quadraticCurveTo(0, hipY + 24, -44, hipY + 10); ctx.closePath(); fillInk(ctx, o.shirt || '#e84d6f', 6);
    if (o.tie) { ctx.beginPath(); ctx.moveTo(-9, -258); ctx.lineTo(9, -258); ctx.lineTo(14, -190); ctx.lineTo(0, -170); ctx.lineTo(-14, -190); ctx.closePath(); fillInk(ctx, o.tie, 4) }
    if (o.stripe) { ctx.beginPath(); rr(ctx, -46, -205, 92, 18, 4); ctx.fillStyle = o.stripe; ctx.fill() }
    const hR = arm(ctx, 1, 52, -238, ...(o.aR || [.1, .3]), o.shirt || '#e84d6f', o.skin || '#f2b98f');
    const hL = arm(ctx, -1, -52, -238, ...(o.aL || [.1, .3]), o.shirt || '#e84d6f', o.skin || '#f2b98f');
    if (!o.headLate) head(ctx, o);
    ctx.restore();
    const m = ctx.getTransform(); ctx.restore(); return { hR, hL, head: o.headLate ? () => { ctx.save(); ctx.setTransform(m); ctx.translate(0, 0); ctx.translate(0, hipY); ctx.rotate(o.lean || 0); ctx.translate(0, -hipY); head(ctx, o); ctx.restore() } : null };
  }

  // ---------- Requisiten ----------
  function bottle(ctx, x, y, rot = 0, sc = 1, col = '#7a4a1e') {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc);
    ctx.beginPath(); rr(ctx, -14, -46, 28, 66, 8); ctx.moveTo(-7, -46); ctx.lineTo(-7, -78); ctx.lineTo(7, -78); ctx.lineTo(7, -46); fillInk(ctx, col, 4);
    ctx.beginPath(); rr(ctx, -14, -26, 28, 26, 3); ctx.fillStyle = '#ffe9a6'; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); rr(ctx, -9, -84, 18, 8, 3); fillInk(ctx, '#d94', 3); ctx.restore();
  }
  function glass(ctx, x, y, rot = 0, sc = 1) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc);
    ctx.beginPath(); ctx.moveTo(-22, -60); ctx.lineTo(22, -60); ctx.lineTo(17, 0); ctx.lineTo(-17, 0); ctx.closePath(); fillInk(ctx, 'rgba(160,215,255,.85)', 4);
    ctx.beginPath(); ctx.moveTo(-20, -44); ctx.lineTo(20, -44); ctx.lineTo(16, -2); ctx.lineTo(-16, -2); ctx.closePath(); ctx.fillStyle = 'rgba(80,170,255,.6)'; ctx.fill(); ctx.restore();
  }
  function joint(ctx, x, y, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath(); rr(ctx, -4, -10, 66, 20, 10); fillInk(ctx, '#fff6dd', 4);
    ctx.beginPath(); ctx.arc(62, 0, 11, 0, 7); fillInk(ctx, '#ff6a2a', 3); ctx.restore();
  }
  function monitor(ctx, x, y, glow, dim) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); rr(ctx, -16, -20, 32, 36, 4); fillInk(ctx, dim ? '#4b4f5a' : '#34303f', 5);
    ctx.beginPath(); rr(ctx, -50, 8, 100, 18, 8); fillInk(ctx, dim ? '#4b4f5a' : '#34303f', 5);
    ctx.beginPath(); rr(ctx, -92, -140, 184, 124, 12); fillInk(ctx, dim ? '#5a5f6b' : '#3d3750', 6);
    ctx.beginPath(); rr(ctx, -70, -118, 140, 80, 6); ctx.fillStyle = dim ? 'rgba(255,255,255,.07)' : glow || 'rgba(255,255,255,.1)'; ctx.fill();
    ctx.restore();
  }
  function desk(ctx, x0, x1, top, col, leg) {
    ctx.beginPath(); rr(ctx, x0, top, x1 - x0, 26, 8); fillInk(ctx, col, 6);
    for (const x of [x0 + 24, x1 - 48]) { ctx.beginPath(); rr(ctx, x, top + 24, 24, FLOOR - top - 20, 4); fillInk(ctx, leg, 5) }
  }
  function chair(ctx, x, y, col, rot = 0) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath(); rr(ctx, -62, -330, 124, 190, 34); fillInk(ctx, col, 6); ctx.restore();
  }
  function puff(ctx, x, y, r, a, tint) {
    ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = tint; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(60,40,90,.55)'; ctx.stroke(); ctx.globalAlpha = 1;
  }
  function smoke(ctx, x, y, t, n, size, seed = 0, tints = ['#e9e4ff', '#d7f3e0']) {
    for (let i = 0; i < n; i++) {
      const age = ((t * .32 + i / n + hs(seed + i) * .1) % 1), a = Math.min(age * 6, 1) * (1 - age) * 1.1;
      const px = x + S(age * 6 + i * 1.7 + seed) * 46 * age + (hs(seed + i * 3) - .5) * 40, py = y - age * 330 * size;
      puff(ctx, px, py, (18 + age * 70) * size, cl(a) * .78, tints[i % tints.length]);
    }
  }
  function confetti(ctx, t, n, amt, speed = 1) {
    for (let i = 0; i < n * amt; i++) {
      const x = hs(i * 7) * W + S(t * 2 + i) * 30, y = ((t * 230 * speed * (.5 + hs(i * 3)) + hs(i * 5) * H * 2) % (H + 80)) - 40;
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 4 * (hs(i) - .5) * 4 + i); ctx.fillStyle = CONF[i % CONF.length]; ctx.fillRect(-8, -4, 16, 8 + hs(i + 2) * 6); ctx.restore();
    }
  }
  function zzz(ctx, x, y, t, t0) {
    for (let i = 0; i < 3; i++) {
      const age = ((t - t0) * .45 + i / 3) % 1, s = 40 + age * 40;
      ctx.globalAlpha = cl(age * 5) * (1 - age); text(ctx, 'Z', x + age * 90 + i * 8, y - age * 150, s, '#fff', { rot: -.2 + age * .4, shadow: 'rgba(0,0,0,.2)' });
    }
    ctx.globalAlpha = 1;
  }

  // ---------- Zeit / Uhr ----------
  const hoursAt = t => t < 9 ? 20 + (t - 3) * 4 / 6 : 24 + (t - 9) * .5;
  const fmt = h => { const m = Math.floor(((h % 24) * 60) % 1440 / 10) * 10; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') };
  function clock(ctx, x, y, r, h) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); fillInk(ctx, '#f3efe4', 7);
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; ctx.beginPath(); ctx.moveTo(x + S(a) * r * .84, y - C(a) * r * .84); ctx.lineTo(x + S(a) * r * .94, y - C(a) * r * .94); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke() }
    const hh = (h % 12) / 12 * PI * 2, mm = (h % 1) * PI * 2;
    limb(ctx, [[x, y], [x + S(hh) * r * .5, y - C(hh) * r * .5]], 8, INK); limb(ctx, [[x, y], [x + S(mm) * r * .76, y - C(mm) * r * .76]], 6, INK);
    ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); fillInk(ctx, '#c33', 3);
  }

  // ---------- linke Seite: nüchtern ----------
  // ph: 0 = 20 Uhr, 1 = Mitternacht, 2 = 3 Uhr, 3 = Sieger; lt = Zeit seit Phasenbeginn
  function left(ctx, t, ph, lt) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#8f98a6'); g.addColorStop(1, '#6d7480'); ctx.fillStyle = g; ctx.fillRect(0, 0, 1000, H);
    ctx.fillStyle = '#5b626f'; ctx.fillRect(0, FLOOR - 4, 1000, H);
    // Fenster mit Mond
    ctx.beginPath(); rr(ctx, 90, 230, 230, 300, 10); fillInk(ctx, '#27324a', 7);
    const my = 300 + (ph >= 3 ? 3 : (t - 3) / 18) * 120; ctx.save(); rr(ctx, 90, 230, 230, 300, 10); ctx.clip();
    ctx.beginPath(); ctx.arc(215, my, 38, 0, 7); ctx.fillStyle = '#f3ecc4'; ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.moveTo(205, 230); ctx.lineTo(205, 530); ctx.moveTo(90, 380); ctx.lineTo(320, 380); ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke();
    clock(ctx, 520, 250, 74, hoursAt(Math.min(t, 21)));
    // Pflanze (welkt)
    const wilt = ph === 0 ? 0 : ph === 1 ? .5 : 1;
    ctx.beginPath(); ctx.moveTo(110, FLOOR); ctx.lineTo(130, FLOOR - 90); ctx.lineTo(210, FLOOR - 90); ctx.lineTo(230, FLOOR); ctx.closePath(); fillInk(ctx, '#a85f3e', 6);
    for (let i = -2; i <= 2; i++) { const a = -PI / 2 + i * .42 + wilt * i * .35 + wilt * .5 * (i > 0 ? 1 : -1) * .4; limb(ctx, [[170, FLOOR - 90], [170 + C(a) * 80, FLOOR - 90 + S(a) * 80 + wilt * 30]], 18, wilt > .7 ? '#8a8a3c' : '#4a9a5a') }
    if (ph === 1) { // Strauch rollt durchs Bild
      const k = cl(lt / 6), tx = 1060 - k * 1180; ctx.save(); ctx.translate(tx, FLOOR - 50); ctx.rotate(-k * 14);
      for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; limb(ctx, [[0, 0], [C(a) * 44, S(a) * 44]], 6, '#a98a54') } ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.lineWidth = 6; ctx.strokeStyle = '#a98a54'; ctx.stroke(); ctx.restore();
    }
    // Schreibtisch + Spieler
    chair(ctx, 640, FLOOR, '#4a4f5c');
    const typ = S(t * 14) * .05, state = ph === 0 ? 0 : ph === 1 ? 1 : 2;
    const o = { shirt: '#b9c7e4', skin: '#f0c9a8', hair: 'short', hairCol: '#4a3b30', tie: '#3a4a8a', aR: [.9, 2.0 + typ], aL: [.9, 2.0 - typ], headLate: true, bob: 0 };
    if (state === 1) { o.headDy = 8 + S(lt * 2.2) * 12; o.headRot = S(lt * 2.2) * .14; o.lean = S(lt * 2.2) * .03 }
    if (state === 2) { o.lean = .0; const k = eOut(lt / 1.2); o.headDx = 150 * k; o.headDy = 150 * k; o.headRot = 1.35 * k; o.aR = [.9, 2.0]; o.aL = [.9, 2.0] }
    const P = person(ctx, 640, FLOOR - 55, o, true);
    desk(ctx, 330, 960, DESK, '#69707e', '#50566a');
    monitor(ctx, 640, DESK, null, true);
    if (P.head) P.head();
    glass(ctx, 810, DESK, 0, 1.1); // Wasser
    if (ph === 0) {
      bubble(ctx, 'Wasser. Vernünftig.', 730, 370, 4.2, t, { size: 38, dur: 2 });
      bubble(ctx, 'Taktik ist alles.', 780, 370, 6.4, t, { size: 36, dur: 2.4 });
    } else if (ph === 1) {
      bubble(ctx, 'Gähn …', 700, 380, 9.5, t, { size: 44, dur: 2.8 });
      bubble(ctx, 'Ist schon 0 Uhr?', 780, 360, 12.6, t, { size: 38, dur: 2.2 });
    } else if (ph === 2) {
      zzz(ctx, 790, 640, t, 15.8);
      // Spinnennetz
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(240, 0); ctx.moveTo(0, 0); ctx.lineTo(0, 240); ctx.moveTo(0, 0); ctx.lineTo(180, 180);
      for (let r = 60; r < 240; r += 60) { ctx.moveTo(r, 0); ctx.quadraticCurveTo(r * .55, r * .55, 0, r) } ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.stroke();
      const sy = 130 + S(t * 1.5) * 20; ctx.beginPath(); ctx.moveTo(100, 0); ctx.lineTo(100, sy); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.beginPath(); ctx.arc(100, sy + 10, 12, 0, 7); fillInk(ctx, '#222', 3);
    }
    if (ph === 0) { const k = lt / 6; ctx.fillStyle = 'rgba(40,50,70,' + (k * .25) + ')'; ctx.fillRect(0, 0, 1000, H) }
    if (ph >= 1 && ph < 3) { ctx.fillStyle = 'rgba(30,38,60,' + (ph === 1 ? .25 : .38) + ')'; ctx.fillRect(0, 0, 1000, H) }
  }

  // ---------- rechte Seite: gut drauf ----------
  function right(ctx, t, ph, lt) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3a0f77'); g.addColorStop(.6, '#b02a8f'); g.addColorStop(1, '#ff7a59'); ctx.fillStyle = g; ctx.fillRect(920, 0, 1000, H);
    const wild = ph === 0 ? .35 : ph === 1 ? .8 : 1.1, beat = Math.abs(S(t * PI * 2.2));
    // Lichtstrahlen
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const a = S(t * .9 + i * 1.3) * .6 + (i - 2.5) * .22, col = ['255,60,160', '60,220,255', '255,220,60', '120,255,150', '190,120,255', '255,120,60'][i];
      ctx.beginPath(); ctx.moveTo(1440, 190); ctx.lineTo(1440 + S(a - .09) * 1400, 190 + C(a - .09) * 1400); ctx.lineTo(1440 + S(a + .09) * 1400, 190 + C(a + .09) * 1400); ctx.closePath(); ctx.fillStyle = `rgba(${col},${.1 + .08 * wild})`; ctx.fill();
    }
    ctx.restore();
    // Girlande
    ctx.beginPath(); ctx.moveTo(920, 40); ctx.quadraticCurveTo(1420, 130, 1920, 40); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
    for (let i = 0; i < 14; i++) { const k = i / 13, x = 940 + k * 960, y = 40 + S(k * PI) * 54 + 6; ctx.beginPath(); ctx.moveTo(x - 24, y); ctx.lineTo(x + 24, y); ctx.lineTo(x + S(t * 3 + i) * 5, y + 54); ctx.closePath(); fillInk(ctx, CONF[i % 6], 4) }
    // Discokugel
    ctx.beginPath(); ctx.moveTo(1440, 100); ctx.lineTo(1440, 150); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.save(); ctx.translate(1440, 205); ctx.beginPath(); ctx.arc(0, 0, 58, 0, 7); fillInk(ctx, '#cfd6e8', 6); ctx.clip();
    for (let i = -4; i < 5; i++) for (let j = -4; j < 5; j++) { const f = hs(i * 9 + j * 4 + Math.floor(t * 6)); ctx.fillStyle = f > .6 ? '#fff' : f > .3 ? '#9fb2e8' : '#7d8ac0'; ctx.fillRect(i * 20 + 2 + ((t * 40) % 20), j * 20 + 2, 16, 16) } ctx.restore();
    // Boxen
    const sc = 1 + beat * .05 * wild; ctx.save(); ctx.translate(1850, FLOOR); ctx.scale(sc, sc);
    ctx.beginPath(); rr(ctx, -70, -300, 140, 300, 14); fillInk(ctx, '#2b2640', 6); ctx.beginPath(); ctx.arc(0, -90, 44 + beat * 5 * wild, 0, 7); fillInk(ctx, '#473f66', 5); ctx.beginPath(); ctx.arc(0, -220, 26 + beat * 3 * wild, 0, 7); fillInk(ctx, '#473f66', 5); ctx.restore();
    ctx.fillStyle = 'rgba(30,5,50,.7)'; ctx.fillRect(920, FLOOR - 4, 1000, H);
    // Tische: Spieler sitzen (Phase 0) oder tanzen darauf
    const xs = [1130, 1470, 1760], skin = ['#e9a97c', '#8a5a3a', '#f6cfae'], shirt = ['#ff3d81', '#2fcf9f', '#ffd23f'], hair = ['long', 'cap', 'beanie'], hc = ['#f2c14e', '#2b2038', '#e0306a'];
    desk(ctx, 940, 1580, DESK, '#c27b3e', '#8f5a2c'); desk(ctx, 1580, 1910, DESK, '#c27b3e', '#8f5a2c');
    const bottlesOnDesk = [3, 8, 14][Math.min(ph, 2)];
    for (let i = 0; i < 3; i++) {
      const x = xs[i], dance = ph === 0 ? (i === 2 ? 1 : 0) : 1, d0 = lt + i * .37;
      if (!dance) {
        chair(ctx, x, FLOOR, '#8a2a70');
        const sip = Math.max(0, S(lt * 1.7 + i * 2));
        const o = { shirt: shirt[i], skin: skin[i], hair: hair[i], hairCol: hc[i], aR: [.9 + sip * 1.0, 2.0 - sip * 1.7], aL: [.9, 2.0], lean: S(lt * 3 + i) * .04, bob: S(lt * 6 + i) * 3 };
        const P = person(ctx, x, FLOOR - 55, o, true);
        monitor(ctx, x, DESK, 'rgba(255,255,255,.45)', false);
        if (sip > .05) bottle(ctx, x + P.hR[0] + 6, FLOOR - 55 + P.hR[1] - 6, -.3 - sip * .5, 1)
      } else {
        const hop = Math.abs(S(d0 * PI * 2 * (1.1 + wild * .35)));
        monitor(ctx, x - 30 * (i === 1 ? -1 : 1) * 0 + (i === 2 ? 0 : -150), DESK, 'rgba(255,255,255,.4)', false);
        const o = { shirt: shirt[i], skin: skin[i], hair: hair[i], hairCol: hc[i], stripe: i === 1 ? '#fff' : null, bob: -hop * 40 * wild, lean: S(d0 * 6) * .1 * wild, spread: 26 + 12 * hop, kneeBend: hop * 10, headRot: S(d0 * 6) * .12 * wild,
          liftL: hop > .5 ? 24 : 0, liftR: hop < .5 ? 24 : 0, aR: [2.5 + S(d0 * 9) * .5, .4], aL: [2.4 + C(d0 * 9) * .5, .4] };
        if (i === 0) { o.aR = [2.7, .2]; o.aL = [.7 + S(d0 * 5) * .3, 1.3] }
        const feetY = i === 2 && ph === 0 ? FLOOR : DESK - 4;
        const P = person(ctx, x, feetY, o, false);
        if (i === 0) bottle(ctx, P.hR[0] + x, P.hR[1] + feetY - 8, .4 + S(d0 * 9) * .3, 1.1);
        if (i === 1 && ph >= 1) joint(ctx, P.hL[0] + x - 8, P.hL[1] + feetY - 10, PI - .5);
        if (i === 1 && ph >= 1) smoke(ctx, x - 96, feetY - 360, t, 7, 1 + ph * .25, 11);
      }
    }
    // Flaschen & Pizza auf dem Tisch
    for (let i = 0; i < bottlesOnDesk; i++) bottle(ctx, 960 + (i * 47) % 600 + hs(i + 4) * 30, DESK, (hs(i) - .5) * (ph >= 2 ? 2.4 : .4) + (i % 5 === 4 && ph >= 1 ? 1.4 : 0), 1, ['#7a4a1e', '#2a7a3a', '#7a4a1e'][i % 3]);
    ctx.save(); ctx.translate(1660, DESK - 12); ctx.beginPath(); rr(ctx, -70, -14, 140, 30, 4); fillInk(ctx, '#e9c27a', 5); if (ph >= 1) { ctx.rotate(-.2); ctx.translate(0, -26) } ctx.restore();
    // Rauch aus Phase 0 vom mittleren Tisch + Wolke oben
    if (ph === 0) smoke(ctx, 1330, 560, t, 5, .8, 3);
    if (ph >= 1) { const k = ph === 1 ? .8 : 1.3; smoke(ctx, 1290, 520, t, 9, k, 21, ['#e9e4ff', '#d7f3e0', '#ffe3f1']); if (ph === 2) smoke(ctx, 1640, 520, t, 9, 1.1, 33, ['#d7f3e0', '#e9e4ff']) }
    // Konfetti
    if (ph >= 1) confetti(ctx, t, 90, ph === 1 ? .6 : 1);
    // Sprechblasen
    const B = [[4.4, 'PROST!', 1170, 520, 36, {tail: -30}], [6.8, 'HAHA!', 1700, 520, 38, {}], [10.2, 'NOCH EINS!', 1170, 440, 40, {tail: -30}], [12.2, 'HAHAHAHA!', 1780, 430, 40, {}], [13.8, 'Bass drauf!', 1500, 380, 38, {}],
      [16.0, 'BESTE LAN EVER!', 1330, 330, 42, {}], [18.6, 'Ich LIEB euch!', 1760, 430, 38, {}], [19.8, 'Noch ne Runde!', 1220, 440, 38, {}]];
    for (const [t0, s, x, y, sz, op] of B) if (t >= t0 && (ph < 3 ? true : false)) bubble(ctx, s, x, y, t0, t, { size: sz, dur: 2.2, bg: '#fff9c4', ...op });
  }

  // ---------- Szenen ----------
  function frame(ctx, s) { // Rahmen/Mittellinie des Splitscreens
    ctx.save(); ctx.beginPath(); ctx.moveTo(990, 0); ctx.lineTo(930, H); ctx.lineWidth = 14; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.restore();
  }
  function split(ctx, t, ph, lt, twist) {
    ctx.save(); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(990, 0); ctx.lineTo(930, H); ctx.lineTo(0, H); ctx.closePath(); ctx.clip();
    if (twist) leftWin(ctx, t, lt); else left(ctx, t, ph, lt); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.moveTo(990, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H); ctx.lineTo(930, H); ctx.closePath(); ctx.clip(); right(ctx, t, twist ? 2 : ph, twist ? 6 + lt : lt); ctx.restore();
    frame(ctx);
    const c = (s, x, col, bg) => { ctx.save(); ctx.translate(x, 70); ctx.rotate(x < 900 ? -.04 : .04); ctx.font = `900 46px ${FONT}`; const w = ctx.measureText(s).width + 60; ctx.beginPath(); rr(ctx, -w / 2, -34, w, 68, 34); fillInk(ctx, bg, 6); text(ctx, s, 0, 2, 46, col, { lw: 0 }); ctx.restore() };
    c('NÜCHTERN', 300, '#fff', '#6a7385'); c('GUT DRAUF', 1500, '#fff', '#e0308a');
  }
  function leftWin(ctx, t, lt) { // Sieger-Szene links
    const g = ctx.createRadialGradient(480, 500, 60, 480, 500, 760); g.addColorStop(0, '#fff2a6'); g.addColorStop(1, '#8f98a6'); ctx.fillStyle = g; ctx.fillRect(0, 0, 1000, H);
    ctx.save(); ctx.translate(480, 500); for (let i = 0; i < 14; i++) { ctx.rotate(PI / 7 + t * .0); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(800, -50); ctx.lineTo(800, 50); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fill() } ctx.restore();
    ctx.fillStyle = '#5b626f'; ctx.fillRect(0, FLOOR - 4, 1000, H);
    // Podest
    ctx.beginPath(); rr(ctx, 280, 800, 400, 160, 10); fillInk(ctx, '#e8b830', 7); text(ctx, '1', 480, 880, 100, '#fff', {});
    const k = back(lt / .6), jump = Math.abs(S(lt * 6)) * 24 * cl(lt - .6);
    person(ctx, 480, 800 - jump, { shirt: '#b9c7e4', skin: '#f0c9a8', hair: 'short', hairCol: '#4a3b30', tie: '#3a4a8a', aR: [2.5, .3], aL: [2.5 + S(lt * 5) * .1, .3], spread: 12, headRot: S(lt * 4) * .05 }, false);
    // Pokal
    ctx.save(); ctx.translate(480, 800 - 450 - jump); ctx.scale(k, k);
    ctx.beginPath(); ctx.moveTo(-60, -80); ctx.quadraticCurveTo(-60, 20, 0, 30); ctx.quadraticCurveTo(60, 20, 60, -80); ctx.closePath(); fillInk(ctx, '#ffd23f', 6);
    ctx.beginPath(); ctx.arc(-62, -50, 24, PI / 2, PI * 1.5); ctx.lineWidth = 9; ctx.strokeStyle = INK; ctx.stroke(); ctx.beginPath(); ctx.arc(62, -50, 24, -PI / 2, PI / 2); ctx.stroke();
    ctx.beginPath(); rr(ctx, -10, 30, 20, 36, 4); fillInk(ctx, '#e8b830', 5); ctx.beginPath(); rr(ctx, -38, 62, 76, 20, 6); fillInk(ctx, '#e8b830', 5); ctx.restore();
    bubble(ctx, 'Ich hab das Turnier gewonnen!', 500, 270, 26.8, t, { size: 34, bg: '#fff' });
    confetti(ctx, t + 3, 70, 1, .8);
  }
  function title(ctx, t) {
    const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2d1b69'); g.addColorStop(.5, '#a8248a'); g.addColorStop(1, '#ff7a59'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H / 2); for (let i = 0; i < 18; i++) { ctx.rotate(PI / 9); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1500, -60); ctx.lineTo(1500, 60); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fill() } ctx.restore();
    confetti(ctx, t, 80, 1, .6);
    const k = back(t / .7);
    text(ctx, 'DIE', W / 2, 250, 120, '#ffd23f', { sc: k, rot: -.04 });
    text(ctx, 'LAN-WAHRHEIT', W / 2, 400, 200, '#fff', { sc: k, rot: -.04, shadow: 'rgba(0,0,0,.35)' });
    const k2 = back((t - 1.1) / .5);
    text(ctx, 'Wer hat hier eigentlich mehr Spaß?', W / 2, 560, 64, '#fff', { sc: Math.max(k2, 0), lw: 12 });
    // Zwei Figuren
    const hop = Math.abs(S(t * 6));
    person(ctx, 640, 1040 - cl(1 - (t - .6) / .6) * 800, { shirt: '#b9c7e4', skin: '#f0c9a8', hair: 'short', hairCol: '#4a3b30', tie: '#3a4a8a', aR: [.15, .1], aL: [.15, .1] }, false);
    person(ctx, 1280, 1040 - hop * 40 - cl(1 - (t - .9) / .6) * 800, { shirt: '#ff3d81', skin: '#e9a97c', hair: 'long', hairCol: '#f2c14e', bob: 0, spread: 28, aR: [2.6 + S(t * 9) * .4, .3], aL: [2.5 + C(t * 9) * .4, .3], lean: S(t * 6) * .08 }, false);
    
    text(ctx, 'VS', W / 2, 800, 150, '#fff', { rot: .06, sc: back((t - .9) / .5) });
  }
  function meter(ctx, t) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#14102e'); g.addColorStop(1, '#3a1d6e'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    text(ctx, 'SPASS-O-METER', W / 2, 120, 110, '#ffd23f', { sc: back(t / .5) });
    const L = cl((t - .5) / 4) * .04, R = cl((t - .5) / 2.4);
    const bar = (x, v, col, over) => {
      const y0 = 900, h = 600, shake = over ? S(t * 60) * 5 * cl((t - 3) * 2) : 0;
      ctx.save(); ctx.translate(x + shake, 0); ctx.beginPath(); rr(ctx, -70, y0 - h, 140, h, 70); fillInk(ctx, '#201a3d', 7); ctx.save(); ctx.clip();
      const fh = Math.min(v, 1.0) * h; ctx.fillStyle = col; ctx.fillRect(-70, y0 - fh, 140, fh + 10);
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(-45, y0 - h + 20, 18, h - 40); ctx.restore(); ctx.beginPath(); rr(ctx, -70, y0 - h, 140, h, 70); ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
    };
    bar(640, Math.max(L, t > .8 ? .035 : 0), '#7d8ac0'); bar(1280, R, '#ff3d81', t > 3);
    text(ctx, 'Nüchtern', 640, 970, 56, '#fff', {}); text(ctx, 'Gut drauf', 1280, 970, 56, '#fff', {});
    text(ctx, Math.round(L * 100) + ' %', 640, 780 - L * 600, 80, '#fff', {});
    if (t < 2.6) text(ctx, Math.round(R * 100) + ' %', 1280, 840 - R * 600, 80, '#fff', {});
    else { const k = back((t - 2.6) / .5); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2 + .2, r = 90 + eOut((t - 2.6) / .5) * 120; ctx.beginPath(); ctx.moveTo(1280 + C(a) * 80, 330 + S(a) * 80); ctx.lineTo(1280 + C(a) * r, 330 + S(a) * r); ctx.lineWidth = 10; ctx.strokeStyle = CONF[i % 6]; ctx.stroke() } text(ctx, '∞ %', 1280, 240, 130, '#ffd23f', { sc: k, rot: S(t * 8) * .06 }); confetti(ctx, t, 140, cl((t - 2.6) * 2), 1.4) }
    // Männchen daneben
    person(ctx, 330, 960, { shirt: '#b9c7e4', skin: '#f0c9a8', hair: 'short', hairCol: '#4a3b30', tie: '#3a4a8a', aR: [.2, .1], aL: [.2, .1], bob: S(t * 1.5) * 2 }, false);
    const hop = Math.abs(S(t * 7)); person(ctx, 1640, 960 - hop * 30, { shirt: '#ff3d81', skin: '#e9a97c', hair: 'long', hairCol: '#f2c14e', spread: 28, aR: [2.6 + S(t * 9) * .4, .3], aL: [2.5 + C(t * 9) * .4, .3], lean: S(t * 7) * .08 }, false);
    bubble(ctx, '… immerhin 4 %', 330, 560, 3.2, t, { size: 36, tail: 20 });
  }
  function outro(ctx, t) {
    const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2d1b69'); g.addColorStop(.5, '#a8248a'); g.addColorStop(1, '#ff7a59'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    confetti(ctx, t, 90, 1, .7);
    text(ctx, 'PROST & VIEL SPASS', W / 2, 340, 130, '#fff', { sc: back(t / .6), rot: -.03, shadow: 'rgba(0,0,0,.35)' });
    text(ctx, 'Zwischendurch Wasser trinken nicht vergessen!', W / 2, 520, 56, '#ffd23f', { sc: back((t - .6) / .5), lw: 12 });
    // Wasserglas + Bier
    const b = Math.abs(S(t * 4));
    glass(ctx, 330, 960 - b * 20, .0, 2.6); bottle(ctx, 1590, 960 - b * 20, 0, 2.6);
    text(ctx, 'LAN 2.–6. Januar 2027', W / 2, 760, 70, '#fff', { sc: back((t - 1.2) / .5), lw: 12 });
    text(ctx, 'lan.1328.workers.dev', W / 2, 940, 50, '#fff', { lw: 10 });
  }

  function draw(ctx, t) {
    ctx.save(); ctx.lineCap = 'round';
    let flash = 0;
    if (t < 3) title(ctx, t);
    else if (t < 21) { const ph = t < 9 ? 0 : t < 15 ? 1 : 2, lt = t - [3, 9, 15][ph]; split(ctx, t, ph, lt); flash = ph === 0 ? 0 : cl(1 - lt / .25); }
    else if (t < 26) meter(ctx, t - 21);
    else if (t < 31) split(ctx, t, 3, t - 26, true);
    else outro(ctx, t - 31);
    // Uhrzeit-Chip
    if (t >= 3 && t < 21) {
      const lt = t < 9 ? t - 3 : t < 15 ? t - 9 : t - 15; const h = hoursAt(t);
      ctx.save(); ctx.translate(960, 980); ctx.beginPath(); rr(ctx, -150, -56, 300, 112, 40); fillInk(ctx, '#fff', 7); text(ctx, fmt(h), 0, 4, 84, INK, { lw: 0 }); ctx.restore();
    }
    if (t >= 26 && t < 31) { text(ctx, 'TURNIERSIEGER: DER NÜCHTERNE', 960, 1010, 54, '#fff', { lw: 12, sc: back((t - 26) / .5) }); bubble(ctx, 'Welches Turnier?', 1500, 330, 27.5, t, { size: 40, bg: '#fff9c4', tail: -40 }) }
    if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash * .8})`; ctx.fillRect(0, 0, W, H) }
    // Ein-/Ausblenden
    const fi = cl(1 - t / .25), fo = cl((t - (DUR - .4)) / .4); if (fi + fo > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.max(fi, fo)})`; ctx.fillRect(0, 0, W, H) }
    ctx.restore();
  }
  return { draw, DUR, W, H };
})();
if (typeof module !== 'undefined') module.exports = PARTY;

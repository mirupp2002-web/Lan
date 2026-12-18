// Killcam: animierter CS-Clip (Michi holt ein Ace) für die Beamer-Ansicht.
// Alles wird live auf ein Canvas gezeichnet; KILLCAM.draw(ctx, t) ist rein zeitabhängig,
// damit das gleiche Bild live läuft und Frame für Frame als Video gerendert werden kann.
const KILLCAM = (() => {
  const W = 1920, H = 1080, D = 16;
  const HEADY = 352;
  const KILLER = { id: 'michi', name: 'Michi', x: 330, y: 1000, s: 1.35, f: 1 };
  const V = [
    { id: 'xari', name: 'Xari', x: 1430, y: 770, s: 0.92, f: -1 },
    { id: 'loises', name: 'Loises', x: 566, y: 652, s: 0.62, f: -1 },
    { id: 'lugga', name: 'Lugga', x: 1065, y: 470, s: 0.56, f: -1 },
    { id: 'rupp', name: 'Rupp', x: 1770, y: 700, s: 0.78, f: -1 },
    { id: 'thorsten', name: 'Thorsten Reichart', x: 880, y: 560, s: 0.64, f: -1 },
  ];
  const T0 = [1.0, 3.1, 5.2, 7.3, 9.4];
  const SHOT = [1.75, 3.85, 5.95, 8.05, 10.45];
  const ACE = 11.0, POSE = 13.5;
  const img = {};
  let bg = null, grain = null;

  // ---------- Hilfen ----------
  const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => { k = cl(k); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2 };
  const eOut = k => 1 - Math.pow(1 - cl(k), 3);
  const back = k => { k = cl(k); const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2) };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath() };
  const poly = (ctx, pts) => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath() };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c };

  // ---------- Hintergrund (einmal gezeichnet, doppelte Auflösung für Zooms) ----------
  function noiseFill(ctx, x, y, w, h, base, amt, n) {
    ctx.fillStyle = base; ctx.fillRect(x, y, w, h);
    for (let i = 0; i < n; i++) {
      const px = x + rnd() * w, py = y + rnd() * h, r = 1 + rnd() * 5, l = rnd();
      ctx.fillStyle = l < .5 ? `rgba(60,40,20,${amt * rnd()})` : `rgba(255,240,210,${amt * rnd()})`;
      ctx.fillRect(px, py, r, r * (.4 + rnd()));
    }
  }
  function bricks(ctx, x, y, w, h, bw, bh, col) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.strokeStyle = col; ctx.lineWidth = 2;
    for (let r = 0, yy = y; yy < y + h; r++, yy += bh) {
      ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke();
      for (let xx = x + (r % 2) * bw / 2; xx < x + w; xx += bw) { ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, yy + bh); ctx.stroke() }
    }
    ctx.restore();
  }
  function crate(ctx, x, y, w, h) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#9a7444'); g.addColorStop(1, '#6d4f2c');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#4a321a'; ctx.lineWidth = Math.max(4, w * .05);
    ctx.strokeRect(x + ctx.lineWidth / 2, y + ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth);
    ctx.beginPath(); ctx.moveTo(x + 6, y + 6); ctx.lineTo(x + w - 6, y + h - 6); ctx.moveTo(x + w - 6, y + 6); ctx.lineTo(x + 6, y + h - 6); ctx.stroke();
    ctx.strokeStyle = 'rgba(40,25,10,.35)'; ctx.lineWidth = 2;
    for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x, y + h * i / 6); ctx.lineTo(x + w, y + h * i / 6); ctx.stroke() }
    ctx.fillStyle = 'rgba(255,230,180,.18)'; ctx.fillRect(x, y, w, 5);
  }
  function makeBg() {
    seed = 11;
    const c = mk(W * 2, H * 2), ctx = c.getContext('2d'); ctx.scale(2, 2);
    // Himmel
    let g = ctx.createLinearGradient(0, 0, 0, 620); g.addColorStop(0, '#6f9fc9'); g.addColorStop(.6, '#b9cfdc'); g.addColorStop(1, '#ead9b8');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 660);
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 9; i++) { const x = rnd() * W, y = 40 + rnd() * 160; for (let j = 0; j < 6; j++) { ctx.beginPath(); ctx.ellipse(x + j * 40, y + Math.sin(j) * 10, 70, 22, 0, 0, 7); ctx.fill() } }
    // Ferne Häuser
    ctx.fillStyle = '#c9b18a'; ctx.fillRect(600, 230, 820, 330);
    ctx.fillStyle = '#d6bf96'; ctx.fillRect(760, 180, 260, 60); ctx.fillRect(1180, 200, 180, 40);
    // Hintere Mauer A
    noiseFill(ctx, 640, 300, 760, 260, '#d3b17a', .25, 2500);
    bricks(ctx, 640, 300, 760, 260, 90, 38, 'rgba(110,80,40,.25)');
    g = ctx.createLinearGradient(0, 300, 0, 560); g.addColorStop(0, 'rgba(255,240,200,.15)'); g.addColorStop(1, 'rgba(60,40,20,.25)'); ctx.fillStyle = g; ctx.fillRect(640, 300, 760, 260);
    // Schablonen-A
    ctx.save(); ctx.font = '900 150px "Arial Black", "DejaVu Sans", sans-serif'; ctx.fillStyle = 'rgba(30,25,20,.72)'; ctx.textAlign = 'center'; ctx.fillText('A', 1250, 470);
    ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(30,25,20,.72)'; ctx.beginPath(); ctx.moveTo(1170, 505); ctx.lineTo(1330, 505); ctx.lineTo(1300, 485); ctx.moveTo(1330, 505); ctx.lineTo(1300, 525); ctx.stroke(); ctx.restore();
    // Linkes Gebäude mit Toren
    noiseFill(ctx, 0, 150, 660, 510, '#cfa96f', .3, 4000);
    bricks(ctx, 0, 150, 660, 510, 110, 44, 'rgba(110,80,40,.28)');
    g = ctx.createLinearGradient(0, 0, 660, 0); g.addColorStop(0, 'rgba(50,30,10,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 150, 660, 510);
    ctx.fillStyle = '#b8935c'; ctx.fillRect(0, 140, 680, 22);
    // Torbogen
    ctx.fillStyle = '#e0c28c'; ctx.beginPath(); ctx.moveTo(462, 660); ctx.lineTo(462, 470); ctx.arc(566, 470, 104, Math.PI, 0); ctx.lineTo(670, 660); ctx.fill();
    ctx.fillStyle = '#2b2219'; ctx.beginPath(); ctx.moveTo(480, 660); ctx.lineTo(480, 475); ctx.arc(566, 475, 86, Math.PI, 0); ctx.lineTo(652, 660); ctx.fill();
    g = ctx.createLinearGradient(0, 400, 0, 660); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(120,90,50,.35)'); ctx.fillStyle = g; ctx.fillRect(480, 400, 172, 260);
    // offene Holztore
    ctx.fillStyle = '#5b3d22'; poly(ctx, [[480, 660], [480, 470], [430, 455], [430, 672]]); ctx.fill();
    ctx.fillStyle = '#6e4b2a'; poly(ctx, [[652, 660], [652, 470], [700, 455], [700, 672]]); ctx.fill();
    ctx.strokeStyle = 'rgba(30,18,8,.6)'; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(440 + i * 11, 462 + i * 3); ctx.lineTo(440 + i * 11, 668); ctx.stroke(); ctx.beginPath(); ctx.moveTo(662 + i * 11, 468 - i * 3); ctx.lineTo(662 + i * 11, 664); ctx.stroke() }
    // Rechtes Gebäude
    noiseFill(ctx, 1380, 60, 540, 650, '#c79e66', .3, 4000);
    bricks(ctx, 1380, 60, 540, 650, 100, 42, 'rgba(110,80,40,.25)');
    g = ctx.createLinearGradient(1380, 0, 1920, 0); g.addColorStop(0, 'rgba(255,235,190,.18)'); g.addColorStop(1, 'rgba(40,25,10,.3)'); ctx.fillStyle = g; ctx.fillRect(1380, 60, 540, 650);
    ctx.fillStyle = '#a9824f'; ctx.fillRect(1370, 50, 560, 20);
    for (const [x, y] of [[1460, 160], [1660, 160], [1460, 340], [1660, 340]]) {
      ctx.fillStyle = '#7a5a34'; ctx.fillRect(x - 8, y - 8, 116, 136); ctx.fillStyle = '#2a2420'; ctx.fillRect(x, y, 100, 120);
      ctx.fillStyle = 'rgba(150,180,200,.18)'; ctx.fillRect(x, y, 100, 50); ctx.fillStyle = '#7a5a34'; ctx.fillRect(x + 46, y, 8, 120);
    }
    ctx.fillStyle = '#3b5a6e'; ctx.fillRect(1800, 520, 90, 190); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(1800, 520, 10, 190);
    // Boden
    g = ctx.createLinearGradient(0, 640, 0, H); g.addColorStop(0, '#c4a676'); g.addColorStop(1, '#8f7148');
    ctx.fillStyle = g; ctx.fillRect(0, 640, W, H - 640);
    seed = 99;
    for (let i = 0; i < 9000; i++) {
      const y = 640 + Math.pow(rnd(), .8) * 440, x = rnd() * W, r = (y - 600) / 120;
      ctx.fillStyle = rnd() < .5 ? `rgba(70,50,25,${.15 * rnd()})` : `rgba(255,235,200,${.15 * rnd()})`; ctx.fillRect(x, y, r * 2, r);
    }
    ctx.strokeStyle = 'rgba(90,65,35,.25)'; ctx.lineWidth = 2;
    for (let i = -14; i <= 14; i++) { ctx.beginPath(); ctx.moveTo(960 + i * 70, 640); ctx.lineTo(960 + i * 260, H); ctx.stroke() }
    for (let k = 0; k < 9; k++) { const y = 640 + Math.pow(k / 8, 1.7) * 440; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke() }
    // Plattform (erhöhter Bereich am Spot)
    noiseFill(ctx, 690, 575, 640, 90, '#b89462', .3, 900);
    bricks(ctx, 690, 575, 640, 90, 80, 30, 'rgba(80,55,30,.35)');
    ctx.fillStyle = 'rgba(40,25,10,.25)'; ctx.fillRect(690, 575, 640, 90);
    ctx.fillStyle = '#d8bc8c'; poly(ctx, [[700, 545], [1320, 545], [1330, 575], [690, 575]]); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(690, 663, 640, 6);
    // Kisten auf der Plattform
    crate(ctx, 985, 470, 105, 105); crate(ctx, 1090, 480, 95, 95); crate(ctx, 1230, 500, 75, 75);
    // Sandsäcke links
    for (let i = 0; i < 7; i++) { ctx.fillStyle = i % 2 ? '#a38a62' : '#b09670'; ctx.beginPath(); ctx.ellipse(760 + i * 34, 540 - (i % 2) * 4, 22, 12, 0, 0, 7); ctx.fill() }
    // Schatten / Sonnenlicht
    ctx.fillStyle = 'rgba(60,40,20,.28)'; poly(ctx, [[0, 660], [700, 660], [880, 900], [0, 900]]); ctx.fill();
    ctx.fillStyle = 'rgba(60,40,20,.2)'; poly(ctx, [[1380, 705], [1920, 705], [1920, 820], [1520, 820]]); ctx.fill();
    // Farbstimmung + Vignette
    g = ctx.createRadialGradient(W * .55, H * .45, 200, W * .5, H * .5, 1200); g.addColorStop(0, 'rgba(255,200,120,0)'); g.addColorStop(1, 'rgba(30,15,0,.45)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    return c;
  }
  function makeGrain() {
    const c = mk(512, 512), ctx = c.getContext('2d'), d = ctx.createImageData(512, 512);
    seed = 5; for (let i = 0; i < d.data.length; i += 4) { const v = rnd() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 22 }
    ctx.putImageData(d, 0, 0); return c;
  }

  // ---------- Figuren ----------
  const TEAM = {
    t: { pants: '#3d382c', jacket: '#6b5a3e', vest: '#4b4a33', sleeve: '#5e5038', glove: '#2a2622', boot: '#211c16' },
    ct: { pants: '#2f3a48', jacket: '#3e4d60', vest: '#232c37', sleeve: '#3a485a', glove: '#1b1f25', boot: '#15181c' },
  };
  function gun(ctx, ct) {
    const dark = ct ? '#1d2126' : '#22201d', wood = '#7a4a22';
    ctx.fillStyle = ct ? dark : wood; poly(ctx, [[-48, -5], [0, -10], [0, 8], [-48, 18]]); ctx.fill();
    ctx.fillStyle = dark; ctx.fillRect(0, -11, 84, 17);
    ctx.fillStyle = ct ? '#2a2f36' : '#1a1815'; poly(ctx, [[40, 5], [56, 5], [66, 44], [50, 47]]); ctx.fill();
    ctx.fillStyle = ct ? dark : wood; ctx.fillRect(84, -8, 40, 13);
    ctx.fillStyle = '#111'; ctx.fillRect(122, -5, 58, 5); ctx.fillRect(166, -13, 4, 9); ctx.fillRect(14, -16, 22, 6);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(0, -11, 84, 3);
  }
  function face(ctx, id, rx, ry, flash) {
    ctx.save();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(0, 0, rx + 3, ry + 3, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 7); ctx.clip();
    if (img[id] && img[id].complete && img[id].naturalWidth) ctx.drawImage(img[id], -rx, -ry, rx * 2, ry * 2); else { ctx.fillStyle = '#c9a080'; ctx.fillRect(-rx, -ry, rx * 2, ry * 2) }
    const g = ctx.createRadialGradient(-rx * .4, -ry * .4, rx * .2, 0, 0, rx * 1.3); g.addColorStop(0, 'rgba(255,230,190,.08)'); g.addColorStop(1, 'rgba(40,20,0,.38)');
    ctx.fillStyle = g; ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
    if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash})`; ctx.fillRect(-rx, -ry, rx * 2, ry * 2) }
    ctx.restore();
  }
  const limb = (ctx, a, b, c, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.stroke() };
  // o: {id, x, y, s, f, team, aim, rot, flash, pose, parts:[{dx,dy,r}] (Ragdoll), bob}
  function soldier(ctx, o) {
    const P = TEAM[o.team], ct = o.team === 'ct', pt = o.parts || null, pose = o.pose || 0, bob = o.bob || 0;
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.rot || 0); ctx.scale(o.f * o.s, o.s);
    const part = (i, px, py, fn) => {
      ctx.save();
      if (pt) { const q = pt[i]; ctx.translate(px + q.dx / o.s * o.f, py + q.dy / o.s); ctx.rotate(q.r * o.f); ctx.translate(-px, -py) }
      fn(); ctx.restore();
    };
    // Beine
    part(0, -20, -175, () => { limb(ctx, [-20, -175], [-34 + pose * 6, -88], [-40 + pose * 8, -8], 34, P.pants); ctx.fillStyle = P.boot; rr(ctx, -62 + pose * 8, -22, 50, 24, 8); ctx.fill() });
    part(1, 14, -175, () => { limb(ctx, [14, -175], [30, -90], [34, -8], 34, P.pants); ctx.fillStyle = P.boot; rr(ctx, 18, -22, 52, 24, 8); ctx.fill() });
    // Oberkörper
    part(2, 0, -230, () => {
      ctx.translate(0, bob);
      ctx.fillStyle = P.jacket; rr(ctx, -46, -308, 92, 150, 22); ctx.fill();
      ctx.fillStyle = P.vest; rr(ctx, -40, -292, 80, 112, 14); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 3; i++) ctx.fillRect(-32 + i * 24, -250, 18, 26);
      ctx.fillStyle = '#1c1a17'; ctx.fillRect(-46, -178, 92, 12);
      ctx.fillStyle = 'rgba(255,255,255,.08)'; rr(ctx, -46, -308, 30, 150, 18); ctx.fill();
      if (ct) { ctx.fillStyle = '#9fb4cc'; ctx.fillRect(-30, -284, 22, 8) }
      ctx.fillStyle = '#b08868'; ctx.fillRect(-11, -322, 22, 18);
    });
    // Arme + Waffe
    part(3, 10, -270, () => {
      ctx.translate(0, bob);
      const a = pose ? lerp(o.aim || 0, -.95, pose) : (o.aim || 0), ca = Math.cos(a), sa = Math.sin(a);
      const pv = [8 + pose * 4, -252 - pose * 30], at = (u, v) => [pv[0] + u * ca - v * sa, pv[1] + u * sa + v * ca];
      const rh = at(22, 10), fh = at(96, 0);
      if (pose) {
        // Siegerpose: Waffe hoch, andere Faust in die Luft
        limb(ctx, [-24, -290], [-84, -362 + bob], [-70, -440], 26, P.sleeve); ctx.fillStyle = P.glove; ctx.beginPath(); ctx.arc(-70, -446, 18, 0, 7); ctx.fill();
        limb(ctx, [24, -288], [rh[0] + 10, rh[1] + 40], rh, 26, P.sleeve);
        ctx.save(); ctx.translate(pv[0], pv[1]); ctx.rotate(a); gun(ctx, ct); ctx.restore();
        ctx.fillStyle = P.glove; ctx.beginPath(); ctx.arc(rh[0], rh[1], 14, 0, 7); ctx.fill();
      } else {
        limb(ctx, [-24, -288], [lerp(-24, rh[0], .5) - 8, lerp(-288, rh[1], .5) + 30], rh, 26, P.sleeve);
        ctx.save(); ctx.translate(pv[0], pv[1]); ctx.rotate(a); gun(ctx, ct); ctx.restore();
        ctx.fillStyle = P.glove; ctx.beginPath(); ctx.arc(rh[0], rh[1], 14, 0, 7); ctx.fill();
        limb(ctx, [24, -290], [lerp(24, fh[0], .5) + 6, lerp(-290, fh[1], .5) + 34], fh, 26, P.sleeve);
        ctx.fillStyle = P.glove; ctx.beginPath(); ctx.arc(fh[0], fh[1], 14, 0, 7); ctx.fill();
      }
    });
    // Kopf (nicht gespiegelt, damit das Foto richtig herum bleibt)
    part(4, 0, -HEADY, () => {
      ctx.translate(0, -HEADY + bob); ctx.scale(o.f, 1);
      face(ctx, o.id, 44, 54, o.flash || 0);
    });
    ctx.restore();
  }
  function muzzle(o, aim) { // Weltposition der Mündung
    const a = aim, pv = [8, -252], u = 182, v = -3;
    const lx = pv[0] + u * Math.cos(a) - v * Math.sin(a), ly = pv[1] + u * Math.sin(a) + v * Math.cos(a);
    return [o.x + o.f * o.s * lx, o.y + o.s * ly];
  }
  const headPos = v => [v.x, v.y - v.s * HEADY];
  function aimAt(o, p) { const px = o.x + o.f * o.s * 8, py = o.y - o.s * 252; return Math.atan2(p[1] - py, (p[0] - px) * o.f) }

  // ---------- Partikel (vorberechnet, Position nur aus der Zeit) ----------
  seed = 3;
  const SPARK = Array.from({ length: 26 }, () => ({ a: rnd() * 6.28, v: 120 + rnd() * 420, r: 2 + rnd() * 4 }));
  const CONF = Array.from({ length: 260 }, () => ({ a: -Math.PI / 2 + (rnd() - .5) * 2.6, v: 500 + rnd() * 900, c: ['#ffd34d', '#ff4d6d', '#4dd2ff', '#7dff6b', '#ffffff', '#b06bff', '#ff9a3d'][Math.floor(rnd() * 7)], w: 8 + rnd() * 10, h: 5 + rnd() * 6, sp: (rnd() - .5) * 18, ph: rnd() * 6 }));
  const RAIN = Array.from({ length: 160 }, () => ({ x: rnd() * W, y: -rnd() * 900, v: 160 + rnd() * 200, c: ['#ffd34d', '#ff4d6d', '#4dd2ff', '#7dff6b', '#ffffff'][Math.floor(rnd() * 5)], sp: (rnd() - .5) * 10, ph: rnd() * 6, w: 10 + rnd() * 8 }));
  const RAG = [ // Beine, Beine, Torso, Arme+Waffe, Kopf
    { vx: -420, vy: -480, r: -4 }, { vx: 380, vy: -520, r: 5 }, { vx: 120, vy: -620, r: 2.4 }, { vx: 560, vy: -560, r: -6 }, { vx: 150, vy: -560, r: 6.3 },
  ];

  // ---------- Kamera ----------
  function cam(t) {
    const K = [[0, 900, 560, 1.06], [.9, 960, 560, 1.12]];
    V.forEach((v, i) => {
      const h = headPos(v), mx = lerp(KILLER.x + 200, h[0], .74), my = lerp(KILLER.y - 380, h[1], .7);
      const z = i === 4 ? 1.75 : 1.38;
      K.push([T0[i] + .55, mx, my, z], [SHOT[i] + (i === 4 ? .3 : .5), mx, my, z + (i === 4 ? .25 : .08)]);
    });
    K.push([12.2, 940, 420, 1.4], [POSE - .2, 960, 560, 1.08], [POSE + .5, 560, 700, 1.58], [D, 590, 690, 1.65]);
    let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], k = ease((t - a[0]) / (b[0] - a[0]));
    let z = lerp(a[3], b[3], k), cx = lerp(a[1], b[1], k), cy = lerp(a[2], b[2], k);
    cx = cl(cx, W / 2 / z, W - W / 2 / z); cy = cl(cy, H / 2 / z, H - H / 2 / z);
    // Wackler bei Schüssen
    let sx = 0, sy = 0;
    SHOT.forEach((s, j) => { const d = t - s; if (d > 0 && d < .45) { const m = (j === 4 ? 26 : 14) * Math.pow(1 - d / .45, 2); sx += Math.sin(d * 90) * m; sy += Math.cos(d * 70) * m } });
    return { cx: cx + sx / z, cy: cy + sy / z, z };
  }

  // ---------- HUD ----------
  const FONT = '"Arial Black", "Segoe UI Black", "DejaVu Sans", sans-serif';
  function feed(ctx, t) {
    let y = 92;
    for (let i = 0; i < 5; i++) {
      const d = t - SHOT[i] - .05; if (d < 0) continue;
      const k = eOut(d / .25), v = V[i];
      ctx.save(); ctx.globalAlpha = k * (1 - cl((t - POSE) / .4)); ctx.font = `700 30px ${FONT}`;
      const n1 = KILLER.name, n2 = v.name, w1 = ctx.measureText(n1).width, w2 = ctx.measureText(n2).width;
      const w = 20 + 42 + 12 + w1 + 18 + 92 + 14 + 40 + 14 + w2 + 12 + 42 + 20, x = W - 40 - w + (1 - k) * 60;
      ctx.fillStyle = 'rgba(10,10,12,.72)'; rr(ctx, x, y, w, 58, 6); ctx.fill();
      ctx.strokeStyle = '#e0242f'; ctx.lineWidth = 3; ctx.stroke();
      let cx = x + 20;
      const av = (id, xx) => { ctx.save(); ctx.translate(xx + 21, y + 29); face(ctx, id, 19, 22, 0); ctx.restore() };
      av(KILLER.id, cx); cx += 54;
      ctx.fillStyle = '#e8c15a'; ctx.textBaseline = 'middle'; ctx.fillText(n1, cx, y + 31); cx += w1 + 18;
      // Gewehr-Icon
      ctx.save(); ctx.translate(cx + 14, y + 31); ctx.scale(.42, .42); ctx.fillStyle = '#eee';
      poly(ctx, [[-48, -5], [0, -10], [0, 8], [-48, 18]]); ctx.fill(); ctx.fillRect(0, -11, 84, 17); poly(ctx, [[40, 5], [56, 5], [66, 44], [50, 47]]); ctx.fill(); ctx.fillRect(84, -8, 40, 13); ctx.fillRect(122, -5, 58, 6); ctx.restore();
      cx += 92 + 14;
      // Headshot-Icon
      ctx.save(); ctx.translate(cx + 20, y + 30); ctx.fillStyle = '#eee'; ctx.beginPath(); ctx.ellipse(0, -2, 13, 15, 0, 0, 7); ctx.fill(); ctx.fillRect(-7, 10, 14, 8);
      ctx.fillStyle = 'rgba(10,10,12,1)'; ctx.beginPath(); ctx.arc(-5, -2, 4, 0, 7); ctx.arc(5, -2, 4, 0, 7); ctx.fill();
      ctx.strokeStyle = '#e0242f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-20, -16); ctx.lineTo(20, 12); ctx.stroke(); ctx.restore();
      cx += 40 + 14;
      ctx.fillStyle = '#7fb4ff'; ctx.fillText(n2, cx, y + 31); cx += w2 + 12;
      av(v.id, cx);
      ctx.restore(); y += 68;
    }
  }
  function hud(ctx, t, shots) {
    ctx.save(); ctx.textBaseline = 'middle';
    // Oben: Rundenstand
    ctx.fillStyle = 'rgba(10,10,12,.7)'; rr(ctx, W / 2 - 190, 18, 380, 64, 8); ctx.fill();
    ctx.font = `700 34px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillStyle = '#e8c15a'; ctx.fillText('15', W / 2 - 130, 51); ctx.fillStyle = '#7fb4ff'; ctx.fillText('14', W / 2 + 130, 51);
    const sec = Math.max(0, 40 - Math.floor(t * 1.2)); ctx.fillStyle = sec < 10 ? '#ff5a5a' : '#fff'; ctx.fillText(`0:${String(sec).padStart(2, '0')}`, W / 2, 51);
    // Lebende Gegner
    for (let i = 0; i < 5; i++) { const dead = t > SHOT[i]; ctx.fillStyle = dead ? 'rgba(120,130,150,.35)' : '#7fb4ff'; rr(ctx, W / 2 + 200 + i * 26, 32, 18, 36, 4); ctx.fill() }
    ctx.fillStyle = '#e8c15a'; rr(ctx, W / 2 - 218, 32, 18, 36, 4); ctx.fill();
    // Killcam-Label
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(10,10,12,.7)'; rr(ctx, 40, 24, 330, 56, 8); ctx.fill();
    ctx.fillStyle = Math.floor(t * 2) % 2 ? '#ff3b3b' : '#a01e1e'; ctx.beginPath(); ctx.arc(70, 52, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `700 28px ${FONT}`; ctx.fillText('KILLCAM', 92, 53); ctx.fillStyle = '#e8c15a'; ctx.fillText(KILLER.name.toUpperCase(), 252, 53);
    // Unten: Leben + Munition
    ctx.fillStyle = 'rgba(10,10,12,.65)'; rr(ctx, 40, H - 96, 300, 64, 8); ctx.fill(); rr(ctx, W - 300, H - 96, 260, 64, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(66, H - 74, 22, 8); ctx.fillRect(73, H - 81, 8, 22);
    ctx.font = `700 38px ${FONT}`; ctx.fillText('100', 104, H - 63); ctx.font = `700 22px ${FONT}`; ctx.fillStyle = '#bbb'; ctx.fillText('🛡 100', 200, H - 63);
    ctx.textAlign = 'right'; ctx.font = `700 38px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(`${30 - shots}`, W - 150, H - 63);
    ctx.font = `700 24px ${FONT}`; ctx.fillStyle = '#bbb'; ctx.fillText('/ 90', W - 66, H - 61);
    ctx.restore();
  }
  function aceBanner(ctx, t) {
    const d = t - ACE; if (d < 0 || t > POSE + .3) return;
    const out = cl((t - POSE + .1) / .4), k = back(d / .45);
    ctx.save(); ctx.globalAlpha = 1 - out; ctx.translate(W / 2, H * .64); ctx.scale(k, k);
    ctx.fillStyle = 'rgba(8,8,10,.72)'; rr(ctx, -470, -120, 940, 250, 18); ctx.fill();
    ctx.strokeStyle = '#e8c15a'; ctx.lineWidth = 4; ctx.stroke();
    ctx.font = `900 170px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const g = ctx.createLinearGradient(0, -80, 0, 70); g.addColorStop(0, '#fff6c8'); g.addColorStop(.45, '#f2c94c'); g.addColorStop(1, '#a86a12');
    ctx.fillStyle = g; ctx.shadowColor = 'rgba(255,190,60,.8)'; ctx.shadowBlur = 40; ctx.fillText('ACE', 0, -16); ctx.shadowBlur = 0;
    // Glanz
    ctx.save(); ctx.beginPath(); ctx.rect(-300, -100, 600, 170); ctx.clip(); ctx.globalCompositeOperation = 'lighter';
    const sx = -500 + ((d * 900) % 1400); const sg = ctx.createLinearGradient(sx - 60, 0, sx + 60, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(.5, 'rgba(255,255,255,.55)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg; ctx.font = `900 170px ${FONT}`; ctx.fillText('ACE', 0, -16); ctx.restore();
    ctx.font = `700 34px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(`${KILLER.name.toUpperCase()}  ·  5 KILLS  ·  5 HEADSHOTS`, 0, 88);
    ctx.restore();
  }
  function finale(ctx, t) {
    const d = t - POSE - .4; if (d < 0) return;
    const k = eOut(d / .6);
    ctx.save(); ctx.globalAlpha = k; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const x = 1060 + (1 - k) * 80;
    ctx.fillStyle = 'rgba(8,8,10,.6)'; rr(ctx, x - 40, 330, 820, 420, 16); ctx.fill();
    ctx.fillStyle = '#e8c15a'; ctx.fillRect(x - 40, 330, 8, 420);
    // Stern
    ctx.save(); ctx.translate(x + 40, 410); ctx.fillStyle = '#f2c94c'; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 18 : 42, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) } ctx.fill(); ctx.restore();
    ctx.font = `700 44px ${FONT}`; ctx.fillStyle = '#f2c94c'; ctx.fillText('MVP DER RUNDE', x + 100, 412);
    ctx.font = `900 130px ${FONT}`; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 20; ctx.fillText(KILLER.name.toUpperCase(), x, 530); ctx.shadowBlur = 0;
    ctx.font = `700 36px ${FONT}`; ctx.fillStyle = '#ddd'; ctx.fillText('5 Kills · 5 Headshots · 0 Schaden', x, 630);
    ctx.font = `700 30px ${FONT}`; ctx.fillStyle = '#e8c15a'; ctx.fillText('ACE auf Dust', x, 690);
    ctx.restore();
  }

  // ---------- Szene ----------
  function draw(ctx, t, cw = W, ch = H) {
    t = ((t % D) + D) % D;
    if (!bg) { bg = makeBg(); grain = makeGrain() }
    ctx.save(); ctx.scale(cw / W, ch / H);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const c = cam(t);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(c.z, c.z); ctx.translate(-c.cx, -c.cy);
    ctx.drawImage(bg, 0, 0, W, H);
    // aktuelles Ziel und Zielwinkel
    let cur = 0; while (cur < 4 && t > SHOT[cur] + .25) cur++;
    const prev = cur ? aimAt(KILLER, headPos(V[cur - 1])) : -.15, next = aimAt(KILLER, headPos(V[cur]));
    let aim = lerp(prev, next, ease((t - (cur ? SHOT[cur - 1] + .25 : .2)) / ((T0[cur] + .65) - (cur ? SHOT[cur - 1] + .25 : .2))));
    let kick = 0; SHOT.forEach(s => { const d = t - s; if (d > 0 && d < .25) kick = Math.max(kick, (1 - d / .25) * .12) });
    aim -= kick;
    const shots = SHOT.filter(s => t > s).length;
    const pose = ease((t - POSE) / .5);
    // Figuren in Tiefen-Reihenfolge
    const list = [];
    V.forEach((v, i) => {
      const d = t - SHOT[i], o = { id: v.id, x: v.x, y: v.y, s: v.s, f: v.f, team: 'ct', aim: aimAt(v, [KILLER.x, KILLER.y - 400]) + Math.sin(t * 2 + i) * .03, rot: 0, flash: 0 };
      if (d < 0) o.x += Math.sin(t * 1.6 + i * 2) * 14 * v.s;
      else {
        o.flash = cl(1 - d / .18) * .9;
        if (i < 4) { o.rot = back(d / .55) * (i === 1 ? -1.45 : 1.48); o.aim += .6 * eOut(d / .4) }
        else {
          // Thorsten: Zeitlupe, er fliegt in Einzelteilen davon (ohne Blut)
          const tau = Math.min(d, 3.2) * .4, g = 1350;
          o.parts = RAG.map(p => ({ dx: p.vx * tau, dy: p.vy * tau + .5 * g * tau * tau, r: p.r * tau }));
        }
      }
      if (t > POSE + .1) return;
      list.push([v.y, () => soldier(ctx, o), i]);
    });
    list.push([990, () => crate(ctx, 1330, 770, 230, 220)]);
    list.push([KILLER.y, () => {
      const bob = pose ? Math.sin((t - POSE) * 5) * 6 : 0;
      ctx.fillStyle = 'rgba(30,20,10,.35)'; ctx.beginPath(); ctx.ellipse(KILLER.x, KILLER.y - 4, 95, 18, 0, 0, 7); ctx.fill();
      soldier(ctx, { ...KILLER, team: 't', aim, pose, bob });
    }]);
    // Schatten der Gegner
    V.forEach((v, i) => { if (t < SHOT[i] || i < 4) { ctx.fillStyle = 'rgba(30,20,10,.3)'; ctx.beginPath(); ctx.ellipse(v.x, v.y - 3, 60 * v.s, 12 * v.s, 0, 0, 7); ctx.fill() } });
    list.sort((a, b) => a[0] - b[0]).forEach(e => e[1]());
    // Mündungsfeuer + Leuchtspur + Treffer
    SHOT.forEach((s, i) => {
      const d = t - s; if (d < -.02 || d > 1.2) return;
      const a = aimAt(KILLER, headPos(V[i])), m = muzzle(KILLER, a), h = headPos(V[i]);
      if (d < .07 && d > -.02) {
        ctx.save(); ctx.translate(m[0], m[1]); ctx.rotate(a); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 120); g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(.3, 'rgba(255,190,80,.8)'); g.addColorStop(1, 'rgba(255,120,20,0)');
        ctx.fillStyle = g; ctx.beginPath(); for (let j = 0; j < 12; j++) { const r = j % 2 ? 26 : (j === 0 ? 150 : 70), aa = j * Math.PI / 6; ctx.lineTo(Math.cos(aa) * r, Math.sin(aa) * r * .6) } ctx.fill(); ctx.restore();
      }
      if (d > 0 && d < .16) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,220,140,${1 - d / .16})`; ctx.lineWidth = 4;
        const k = cl(d / .05); ctx.beginPath(); ctx.moveTo(lerp(m[0], h[0], k * .6), lerp(m[1], h[1], k * .6)); ctx.lineTo(lerp(m[0], h[0], k), lerp(m[1], h[1], k)); ctx.stroke(); ctx.restore();
      }
      if (d > 0 && d < .7) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        SPARK.forEach(p => { const r = p.v * d * (i === 4 ? .5 : 1) * V[i].s, a = 1 - d / .7; ctx.fillStyle = `rgba(255,${180 + p.r * 15},90,${a})`; ctx.beginPath(); ctx.arc(h[0] + Math.cos(p.a) * r, h[1] + Math.sin(p.a) * r + d * d * 300, p.r * V[i].s * 1.6, 0, 7); ctx.fill() });
        ctx.restore();
        ctx.save(); ctx.strokeStyle = `rgba(255,255,255,${1 - d / .5})`; ctx.lineWidth = 6; const rr2 = 30 + d * 200 * V[i].s; ctx.beginPath(); ctx.arc(h[0], h[1], rr2, 0, 7); ctx.stroke(); ctx.restore();
      }
    });
    // Konfetti bei Thorsten
    const dc = t - SHOT[4] - .05;
    if (dc > 0) {
      const h = headPos(V[4]), tau = dc * .7;
      CONF.forEach(p => {
        const x = h[0] + Math.cos(p.a) * p.v * tau + Math.sin(tau * 3 + p.ph) * 30, y = h[1] + Math.sin(p.a) * p.v * tau + 520 * tau * tau;
        if (y > H + 50) return;
        ctx.save(); ctx.translate(x, y); ctx.rotate(p.sp * tau + p.ph); ctx.scale(1, Math.cos(tau * 8 + p.ph)); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      });
    }
    ctx.restore();
    // Zeitlupen-Look bei Thorsten
    const slow = cl((t - SHOT[4] + .3) / .3) * (1 - cl((t - 12.6) / .6));
    if (slow > 0) {
      ctx.fillStyle = `rgba(20,40,70,${.22 * slow})`; ctx.fillRect(0, 0, W, H);
      const g = ctx.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 1100); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${.6 * slow})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.globalAlpha = slow; ctx.font = `700 30px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText('◀◀  ZEITLUPE  ×0.25', W / 2, H - 150); ctx.restore();
    }
    // Weißer Blitz beim Schuss
    SHOT.forEach((s, i) => { const d = t - s; if (d > 0 && d < .12) { ctx.fillStyle = `rgba(255,240,210,${(i === 4 ? .45 : .18) * (1 - d / .12)})`; ctx.fillRect(0, 0, W, H) } });
    // Konfetti-Regen im Finale
    const dr = t - ACE;
    if (dr > 0) RAIN.forEach(p => {
      const y = p.y + p.v * dr * 1.3; if (y < -20 || y > H + 20) return; const x = p.x + Math.sin(dr * 2 + p.ph) * 40;
      ctx.save(); ctx.translate(x, y); ctx.rotate(p.sp * dr); ctx.scale(1, Math.cos(dr * 6 + p.ph)); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -4, p.w, 8); ctx.restore();
    });
    // Fadenkreuz
    if (t < ACE) { ctx.save(); ctx.strokeStyle = 'rgba(120,255,120,.9)'; ctx.lineWidth = 3; const g = 8 + kick * 120; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(W / 2 + a * g, H / 2 + b * g); ctx.lineTo(W / 2 + a * (g + 16), H / 2 + b * (g + 16)); ctx.stroke() }); ctx.restore() }
    hud(ctx, t, shots); feed(ctx, t); aceBanner(ctx, t); finale(ctx, t);
    // Körnung + Kinobalken
    ctx.save(); ctx.globalAlpha = .35; const ox = Math.floor(t * 2) * 137 % 512, oy = Math.floor(t * 2) * 211 % 512;
    ctx.fillStyle = ctx.createPattern(grain, 'repeat'); ctx.translate(-ox, -oy); ctx.fillRect(0, 0, W + 512, H + 512); ctx.restore();
    // Ein-/Ausblenden für die Schleife
    const fade = Math.max(cl(1 - t / .35), cl((t - (D - .45)) / .45));
    if (fade > 0) { ctx.fillStyle = `rgba(0,0,0,${fade})`; ctx.fillRect(0, 0, W, H) }
    ctx.restore();
  }

  function load(faces) {
    return Promise.all(Object.entries(faces || {}).map(([k, src]) => new Promise(res => { const i = new Image(); i.onload = i.onerror = () => res(); i.src = src; img[k] = i })));
  }
  // Live-Abspielen in einem Canvas; liefert eine Stopp-Funktion
  function play(canvas, opts = {}) {
    const ctx = canvas.getContext('2d'); let raf = 0, t0 = performance.now(), stop = false;
    const fit = () => { const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(r.width * dpr) || W; canvas.height = Math.round(r.height * dpr) || H };
    fit(); addEventListener('resize', fit);
    const loop = now => {
      if (stop) return; const t = (now - t0) / 1000;
      if (opts.loops && t >= D * opts.loops) { opts.onEnd && opts.onEnd(); return }
      draw(ctx, t, canvas.width, canvas.height); raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { stop = true; cancelAnimationFrame(raf); removeEventListener('resize', fit) };
  }
  return { W, H, D, draw, load, play };
})();
if (typeof module !== 'undefined') module.exports = KILLCAM;

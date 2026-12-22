// Prozedurale Texturen (Canvas), kachelbar
import * as THREE from 'three';
import { rng } from './util.js';

// kachelbares Wertrauschen
function lattice(n, seed) { const R = rng(seed), a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = R(); return a }
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
export function fbm(W, H, { oct = 6, base = 4, gain = .5, seed = 1, aniso = [1, 1] } = {}) {
  const out = new Float32Array(W * H); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const fx = Math.max(1, Math.round(base * aniso[0] * (1 << o))), fy = Math.max(1, Math.round(base * aniso[1] * (1 << o)));
    const n = Math.max(fx, fy) + 1, L = lattice(n, seed * 131 + o * 17);
    for (let y = 0; y < H; y++) {
      const vy = y / H * fy, y0 = Math.floor(vy), ty = fade(vy - y0), ya = y0 % fy, yb = (y0 + 1) % fy;
      for (let x = 0; x < W; x++) {
        const vx = x / W * fx, x0 = Math.floor(vx), tx = fade(vx - x0), xa = x0 % fx, xb = (x0 + 1) % fx;
        const a = L[ya * n + xa], b = L[ya * n + xb], c = L[yb * n + xa], d = L[yb * n + xb];
        out[y * W + x] += amp * ((a + (b - a) * tx) + ((c + (d - c) * tx) - (a + (b - a) * tx)) * ty);
      }
    }
    tot += amp; amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
export function heightToNormal(h, W, H, strength = 2) {
  const n = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const xl = h[y * W + (x + W - 1) % W], xr = h[y * W + (x + 1) % W], yu = h[((y + H - 1) % H) * W + x], yd = h[((y + 1) % H) * W + x];
    let dx = (xl - xr) * strength, dy = (yu - yd) * strength, dz = 1; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    const i = (y * W + x) * 4; n[i] = (dx * .5 + .5) * 255; n[i + 1] = (dy * .5 + .5) * 255; n[i + 2] = (dz * .5 + .5) * 255; n[i + 3] = 255;
  }
  return n;
}
export function toCanvas(W, H, rgba) { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.putImageData(new ImageData(rgba, W, H), 0, 0); return c }
export function tex(canvas, { srgb = true, rep = [1, 1], aniso = 8 } = {}) { const t = new THREE.CanvasTexture(canvas); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = aniso; return t }

// PBR-Satz aus einer Beschreibung: base [r,g,b] 0-1, Variationen, Poren, Flecken, Risse
export function pbr({ W = 1024, seed = 1, base = [.5, .5, .5], mottle = .12, grain = .05, pits = .0, stain = 0, rough = [.8, .95], bump = 2.2, tint = null, streak = 0, ribs = 0, ribW = 64, wear = 0, wearCol = [.45, .2, .1], scratches = 0 } = {}) {
  const H = W, R = rng(seed + 9);
  const lo = fbm(W, H, { oct: 4, base: 3, seed }), mid = fbm(W, H, { oct: 5, base: 10, seed: seed + 1 }), fine = fbm(W, H, { oct: 3, base: 90, gain: .6, seed: seed + 2 });
  const st = stain ? fbm(W, H, { oct: 5, base: 2, seed: seed + 3, aniso: [6, 1] }) : null;
  const wr = wear ? fbm(W, H, { oct: 6, base: 14, seed: seed + 4, gain: .62 }) : null;
  const col = new Uint8ClampedArray(W * H * 4), hgt = new Float32Array(W * H), rgh = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    let v = 1 + (lo[i] - .5) * mottle * 2 + (mid[i] - .5) * mottle + (fine[i] - .5) * grain * 2;
    let r = base[0] * v, g = base[1] * v, b = base[2] * v;
    if (tint) { const k = (lo[i] - .5) * 2; r += tint[0] * k; g += tint[1] * k; b += tint[2] * k }
    if (st) { const s = Math.max(0, st[i] - .5) * 2 * stain; r *= 1 - s * .5; g *= 1 - s * .52; b *= 1 - s * .55 }
    let hh = fine[i] * .5 + mid[i] * .5, rr = rough[0] + (rough[1] - rough[0]) * (mid[i] * .6 + fine[i] * .4);
    if (wr) { const w = Math.max(0, Math.min(1, (wr[i] - (.80 - wear * .12)) * 14)) * .85; r = r * (1 - w) + wearCol[0] * (.7 + fine[i] * .6) * w; g = g * (1 - w) + wearCol[1] * (.7 + fine[i] * .6) * w; b = b * (1 - w) + wearCol[2] * (.7 + fine[i] * .6) * w; rr = rr * (1 - w) + .92 * w; hh -= w * .08 }
    if (ribs) { const ph = (i % W) / ribW * Math.PI * 2; hh += Math.sin(ph) * .5 * .9; const sh = Math.cos(ph) * .06; r *= 1 + sh; g *= 1 + sh; b *= 1 + sh }
    hgt[i] = hh;
    const j = i * 4; col[j] = Math.min(255, Math.pow(Math.max(r, 0), 1 / 2.2) * 255); col[j + 1] = Math.min(255, Math.pow(Math.max(g, 0), 1 / 2.2) * 255); col[j + 2] = Math.min(255, Math.pow(Math.max(b, 0), 1 / 2.2) * 255); col[j + 3] = 255;
    rgh[j] = 255; rgh[j + 1] = Math.min(255, rr * 255); rgh[j + 2] = 0; rgh[j + 3] = 255; // G = Rauheit, B = Metall (0)
  }
  const cv = toCanvas(W, H, col);
  const cx = cv.getContext('2d');
  // Poren / Löcher
  if (pits) { cx.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < pits; i++) { const x = R() * W, y = R() * H, r = .4 + R() * 1.7; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill() } }
  if (scratches) { cx.lineWidth = .8; for (let i = 0; i < scratches; i++) { const x = R() * W, y = R() * H, l = 10 + R() * 70, a = (R() - .5) * 1.2 + (R() < .5 ? 0 : 1.57); cx.strokeStyle = R() < .6 ? 'rgba(220,220,215,.22)' : 'rgba(20,18,15,.3)'; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); cx.stroke() } }
  if (streak) { for (let i = 0; i < streak; i++) { const x = R() * W, y = R() * H * .8, l = 60 + R() * 300, w = 1 + R() * 5; const gr = cx.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, 'rgba(25,22,18,0)'); gr.addColorStop(.3, `rgba(25,22,18,${.05 + R() * .1})`); gr.addColorStop(1, 'rgba(25,22,18,0)'); cx.fillStyle = gr; cx.fillRect(x, y, w, l) } }
  const nrm = toCanvas(W, H, heightToNormal(hgt, W, H, bump * (ribs ? 3 : 1)));
  const rc = toCanvas(W, H, rgh);
  return { map: cv, normal: nrm, rough: rc };
}
export function mkMat(P, { rep = [1, 1], metal = 0, color = 0xffffff, normalScale = 1, env = 1, extra = {} } = {}) {
  const map = tex(P.map, { rep }), nm = tex(P.normal, { rep, srgb: false }), rm = tex(P.rough, { rep, srgb: false });
  return new THREE.MeshStandardMaterial({ map, normalMap: nm, normalScale: new THREE.Vector2(normalScale, normalScale), roughnessMap: rm, roughness: 1, metalness: metal, color, envMapIntensity: env, ...extra });
}

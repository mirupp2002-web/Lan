// QR-Code-Erzeuger (Byte-Modus, Fehlerkorrektur M, Version 1–10), läuft komplett im Browser.
// Aufbau nach dem bekannten Verfahren von Project Nayuki (MIT). QR(text) -> 2D-Array aus true/false.
const QR = (() => {
  const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], NB = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  const rawBits = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const na = Math.floor(v / 7) + 2; r -= (25 * na - 10) * na - 55; if (v >= 7) r -= 36 } return r };
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x } return z & 255 };
  const divisor = d => { const r = Array(d).fill(0); r[d - 1] = 1; let root = 1; for (let i = 0; i < d; i++) { for (let j = 0; j < d; j++) { r[j] = mul(r[j], root); if (j + 1 < d) r[j] ^= r[j + 1] } root = mul(root, 2) } return r };
  const remainder = (data, div) => { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => r[i] ^= mul(c, f)) } return r };
  const bit = (x, i) => ((x >>> i) & 1) !== 0;
  return text => {
    const data = Array.from(new TextEncoder().encode(String(text)));
    let ver = 1, cap;
    for (; ver <= 10; ver++) { cap = Math.floor(rawBits(ver) / 8) - ECC[ver] * NB[ver]; if (4 + (ver < 10 ? 8 : 16) + data.length * 8 <= cap * 8) break }
    if (ver > 10) throw new Error('Text zu lang für QR');
    const bb = []; const add = (v, n) => { for (let i = n - 1; i >= 0; i--) bb.push((v >>> i) & 1) };
    add(4, 4); add(data.length, ver < 10 ? 8 : 16); data.forEach(b => add(b, 8));
    add(0, Math.min(4, cap * 8 - bb.length)); add(0, (8 - bb.length % 8) % 8);
    for (let p = 0xEC; bb.length < cap * 8; p ^= 0xEC ^ 0x11) add(p, 8);
    const cw = []; for (let i = 0; i < bb.length; i += 8) cw.push(parseInt(bb.slice(i, i + 8).join(''), 2));
    // Blöcke + Fehlerkorrektur, verschränkt
    const nb = NB[ver], ec = ECC[ver], raw = Math.floor(rawBits(ver) / 8), nShort = nb - raw % nb, sLen = Math.floor(raw / nb), div = divisor(ec), blocks = [];
    for (let i = 0, k = 0; i < nb; i++) { const d = cw.slice(k, k += sLen - ec + (i < nShort ? 0 : 1)); const e = remainder(d, div); if (i < nShort) d.push(0); blocks.push(d.concat(e)) }
    const all = []; for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== sLen - ec || j >= nShort) all.push(b[i]) });
    // Matrix
    const n = ver * 4 + 17, M = Array.from({ length: n }, () => Array(n).fill(false)), F = Array.from({ length: n }, () => Array(n).fill(false));
    const set = (x, y, d) => { M[y][x] = d; F[y][x] = true };
    for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0) }
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4) }
    if (ver > 1) {
      const na = Math.floor(ver / 7) + 2, step = Math.ceil((ver * 4 + 4) / (na * 2 - 2)) * 2, pos = [6];
      for (let p = n - 7; pos.length < na; p -= step) pos.splice(1, 0, p);
      pos.forEach((y, i) => pos.forEach((x, j) => { if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1) }));
    }
    const fmt = mask => {
      const d = mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); // M = 00
      const b = ((d << 10) | r) ^ 0x5412;
      for (let i = 0; i <= 5; i++) set(8, i, bit(b, i));
      set(8, 7, bit(b, 6)); set(8, 8, bit(b, 7)); set(7, 8, bit(b, 8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(b, i));
      for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(b, i));
      for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(b, i));
      set(8, n - 8, true);
    };
    fmt(0);
    if (ver >= 7) { let r = ver; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); const b = (ver << 12) | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = Math.floor(i / 3); set(a, c, bit(b, i)); set(c, a, bit(b, i)) } }
    let k = 0;
    for (let right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let v = 0; v < n; v++) for (let j = 0; j < 2; j++) {
        const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - v : v;
        if (!F[y][x] && k < all.length * 8) { M[y][x] = bit(all[k >>> 3], 7 - (k & 7)); k++ }
      }
    }
    const MASKS = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
      (x, y) => x * y % 2 + x * y % 3 === 0, (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];
    const apply = m => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && MASKS[m](x, y)) M[y][x] = !M[y][x] };
    const penalty = () => {
      let p = 0, dark = 0;
      const lines = [];
      for (let i = 0; i < n; i++) { lines.push(M[i].map(Number).join('')); lines.push(M.map(r => Number(r[i])).join('')) }
      for (const l of lines) { for (const run of l.match(/0{5,}|1{5,}/g) || []) p += run.length - 2; p += 40 * ((l.match(/(?=10111010000|00001011101)/g) || []).length) }
      for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const c = M[y][x]; if (c === M[y][x + 1] && c === M[y + 1][x] && c === M[y + 1][x + 1]) p += 3 }
      M.forEach(r => r.forEach(c => dark += c));
      return p + 10 * (Math.ceil(Math.abs(dark * 20 - n * n * 10) / (n * n)) - 1);
    };
    let best = 0, bestP = Infinity;
    for (let m = 0; m < 8; m++) { apply(m); fmt(m); const p = penalty(); if (p < bestP) { bestP = p; best = m } apply(m) }
    apply(best); fmt(best);
    return M;
  };
})();
if (typeof module !== 'undefined') module.exports = QR;

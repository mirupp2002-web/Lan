// Körper aus Signed-Distance-Feld (glatte Vereinigung von Rundkegeln) -> Marching Cubes -> Haut-Gewichte auf das RPM-Skelett
import * as THREE from 'three';
import { edgeTable, triTable } from 'three/examples/jsm/objects/MarchingCubes.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function roundCone(p, a, b, r1, r2) {
  const ba = sub(b, a), l2 = dot(ba, ba), rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2, pa = sub(p, a);
  const y = dot(pa, ba), z = y - l2, w = [pa[0] * l2 - ba[0] * y, pa[1] * l2 - ba[1] * y, pa[2] * l2 - ba[2] * y], x2 = dot(w, w), y2 = y * y * l2, z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
function ellipsoid(p, c, r) { const q = [(p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]], k0 = Math.hypot(q[0], q[1], q[2]), q2 = [q[0] / r[0], q[1] / r[1], q[2] / r[2]], k1 = Math.hypot(q2[0], q2[1], q2[2]); return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1 }
const lerpv = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25 };

// Skelett-Segmente für die Gewichte (Bone -> Kind)
const SEG = [['Hips', 'Spine'], ['Spine', 'Spine1'], ['Spine1', 'Spine2'], ['Spine2', 'Neck'], ['Neck', 'Head'], ['LeftShoulder', 'LeftArm'], ['LeftArm', 'LeftForeArm'], ['LeftForeArm', 'LeftHand'], ['RightShoulder', 'RightArm'], ['RightArm', 'RightForeArm'], ['RightForeArm', 'RightHand'], ['LeftUpLeg', 'LeftLeg'], ['LeftLeg', 'LeftFoot'], ['LeftFoot', 'LeftToeBase'], ['RightUpLeg', 'RightLeg'], ['RightLeg', 'RightFoot'], ['RightFoot', 'RightToeBase']];
function segDist(p, a, b) { const ba = sub(b, a), pa = sub(p, a), h = Math.max(0, Math.min(1, dot(pa, ba) / dot(ba, ba))); return Math.hypot(pa[0] - ba[0] * h, pa[1] - ba[1] * h, pa[2] - ba[2] * h) }

export function buildBody(rest, skeleton, P = {}) {
  const bulk = P.bulk ?? 1, belly = P.belly ?? 0, sh = P.shoulder ?? 1, leg = P.leg ?? 1;
  const W = n => { const v = rest[n].wp; return [v.x, v.y, v.z] };
  const mir = a => [-a[0], a[1], a[2]];
  const hips = W('Hips'), sp = W('Spine'), sp1 = W('Spine1'), sp2 = W('Spine2'), neck = W('Neck'), head = W('Head');
  const Larm = W('LeftArm'), Lfa = W('LeftForeArm'), Lh = W('LeftHand'), Lul = W('LeftUpLeg'), Lll = W('LeftLeg'), Lf = W('LeftFoot'), Ltb = W('LeftToeBase');
  const prims = []; let torso = null;
  const add = (f, k) => { if (k) f.k = k; prims.push(f) };
  if (P.natur) { // natürlichere Proportionen mit locker fallendem T-Shirt (Sonnenuntergang)
    const ew = (p, y0, y1, ax0, az0, ax1, az1, cz) => { const u = Math.max(0, Math.min(1, (p[1] - y0) / (y1 - y0))), ax = ax0 + (ax1 - ax0) * u, az = az0 + (az1 - az0) * u; const k = Math.hypot(p[0] / ax, (p[2] - cz) / az), d = (k - 1) * Math.min(ax, az) * (k > 1 ? 1.15 : 1), dy = Math.max(y0 - p[1], p[1] - y1); return dy > 0 ? Math.hypot(Math.max(d, 0), dy) : Math.max(d, dy) };
    add(p => ew(p, .895, 1.30, .163 * bulk + belly * .012, .118 + belly * .018, .168 * bulk, .112, -.012 + belly * .012), .07);
    add(p => ellipsoid(p, [0, 1.36, -.022], [.176 * bulk, .165, .112]), .09);
    if (belly) add(p => ellipsoid(p, [0, 1.09, .035], [.145, .15, .085 + belly * .05]), .09);
    add(p => ellipsoid(p, [0, .93, -.01], [.150 * bulk, .10, .108])); add(p => ellipsoid(p, [.062, .93, -.052], [.085, .085, .068])); add(p => ellipsoid(p, [-.062, .93, -.052], [.085, .085, .068]));
    if (P.gut) { const G = P.gut; // kräftige Statur: Bauch, Hüftspeck, Brust, Po
      add(p => ellipsoid(p, [0, 1.055, .030 + .030 * G], [.160 + .030 * G, .175, .105 + .042 * G]), .10); add(p => ellipsoid(p, [0, 1.00, -.012], [.168 + .032 * G, .115, .118 + .014 * G]), .08);
      add(p => ellipsoid(p, [0, 1.30, .012], [.165 + .012 * G, .11, .100 + .014 * G]), .09);
      add(p => ellipsoid(p, [0, .925, -.050 - .016 * G], [.158 + .024 * G, .135, .074 + .020 * G]), .10); for (const s of [1, -1]) add(p => ellipsoid(p, [s * .080, .872, -.044 - .022 * G], [.088 + .012 * G, .100, .072 + .022 * G]), .07) }
    add(p => roundCone(p, [0, 1.46, -.032], [0, 1.64, -.004], P.gut ? .080 : .062, P.gut ? .073 : .056));
    if (P.part === 'shirt') for (const s of [1, -1]) add(p => ellipsoid(p, [s * .085, .945, .022], [.096, .13, .122]), .05); // Platz für die Oberschenkel
    const nTorso = prims.length; torso = prims.slice(0, nTorso); // Rumpf für den Fall des Shirts
    for (const s of [1, -1]) { const f = a => s === 1 ? a : mir(a);
      add(p => roundCone(p, f([.02, 1.520, -.034]), f([.140, 1.482, -.036]), .048, .046));
      if (P.hd) { const am = P.arm ?? 1; const m = lerpv(Lfa, Lh, .30), b = lerpv([.156, 1.474, -.037], Lfa, .5); add(p => roundCone(p, f([.156, 1.474, -.037]), f(b), .047 * am, .043 * am)); if (P.part !== 'shirt') { add(p => roundCone(p, f(b), f(Lfa), .043 * am, .0375 * am), .006); add(p => roundCone(p, f(Lfa), f(m), .0375 * am, .0385 * am), .006); add(p => roundCone(p, f(m), f(lerpv(Lfa, Lh, 1.0)), .0385 * am, .0235 * am), .006); add(p => roundCone(p, f(Lh), f(lerpv(Lfa, Lh, 1.09)), .0235 * am, .019 * am), .006) } }
      else { add(p => roundCone(p, f([.156, 1.474, -.037]), f(Lfa), .050, .040)); add(p => roundCone(p, f(Lfa), f(lerpv(Lfa, Lh, .97)), .041, .032)); add(p => ellipsoid(p, f(lerpv(Lfa, Lh, .28)), [.041, .075, .041])) }
      if (P.part !== 'koerper') { const A0 = f([.166, 1.503, -.037]), D = f([.480, -.816, -.073]), nL = Math.hypot(...D), Dn = D.map(v => v / nL); add(p => { const q = sub(p, A0), l = dot(q, Dn), rr = .034 + Math.sqrt(Math.max(0, Math.min(1, l / .178))) * .036, rad = Math.hypot(q[0] - Dn[0] * l, q[1] - Dn[1] * l, q[2] - Dn[2] * l) - rr, dy = Math.max(-l, l - .178); return dy > 0 ? Math.hypot(Math.max(rad, 0), dy) : Math.max(rad, dy) }, .03) }
      if (P.part === 'shirt') continue;
      if (!P.long) add(p => { const c = [s * .098, 0, -.004], u = (.90 - p[1]) / .315, rr = .094 + (P.gut || 0) * .015 + Math.max(0, Math.min(1, u)) * .004, rad = Math.hypot(p[0] - c[0] - s * u * .012, p[2] - c[2]) - rr, dy = Math.max(.585 - p[1], p[1] - .92); return dy > 0 ? Math.hypot(Math.max(rad, 0), dy) : Math.max(rad, dy) }, P.gut ? .05 : .015);
      if (P.long) { add(p => roundCone(p, f([.088, .92, 0]), f(Lll), .086 * leg, .067 * leg)); add(p => roundCone(p, f(Lll), f([Lf[0], Lf[1] - .01, Lf[2] + .008]), .066 * leg, .054)) }
      else { add(p => roundCone(p, f([.088, .92, 0]), f(Lll), .084 * leg, .054 * leg)); add(p => roundCone(p, f(Lll), f([Lf[0], Lf[1] - .015, Lf[2]]), .052 * leg, .036)); add(p => ellipsoid(p, f([Lll[0], Lll[1] - .13, Lll[2] - .022]), [.052, .095, .055])) } }
  } else {
  // Rumpf
  add(p => ellipsoid(p, [0, 1.0, -.005], [.160 * bulk, .125, .104 * bulk]));                       // Becken
  add(p => ellipsoid(p, [0, 1.15, .0 + belly * .02], [.162 * bulk + belly * .02, .13, .102 + belly * .03]));  // Bauch
  add(p => ellipsoid(p, [0, 1.34, -.005], [.192 * bulk * sh, .17, .122]));
  add(p => ellipsoid(p, [.11 * sh, 1.36, -.045], [.075, .11, .07])); add(p => ellipsoid(p, [-.11 * sh, 1.36, -.045], [.075, .11, .07]));                    // Brust
  add(p => roundCone(p, [-.15 * sh, 1.452, -.035], [.15 * sh, 1.452, -.035], .052, .052));    // Schulterpartie
  add(p => roundCone(p, [0, 1.46, -.03], [0, 1.64, -.005], .068, .060));                        // Hals / Nacken
  add(p => ellipsoid(p, [0, 1.485, -.03], [.11, .04, .075]));                                  // Trapezius
  add(p => ellipsoid(p, [.085, .955, -.075], [.095 * bulk, .1, .1]));                          // Gesäß L
  add(p => ellipsoid(p, [-.085, .955, -.075], [.095 * bulk, .1, .1]));                         // Gesäß R
  // Arme
  for (const s of [1, -1]) {
    const f = a => s === 1 ? a : mir(a);
    { const a0 = [lerpv(f(Larm), f(Lfa), .1)]; add(p => roundCone(p, a0[0], f(Lfa), .05 * bulk, .041 * bulk)); }
    add(p => roundCone(p, f(Lfa), [f(Lh)[0] - s * .004, f(Lh)[1] + .01, f(Lh)[2] - .005], .041 * bulk, .0315));
    add(p => ellipsoid(p, [f(Larm)[0] - s * .01, f(Larm)[1] - .045, f(Larm)[2]], [.07, .062, .066]));  // Deltamuskel
  }
  // Beine
  for (const s of [1, -1]) {
    const f = a => s === 1 ? a : mir(a);
    add(p => roundCone(p, f(Lul), f(Lll), .098 * leg * bulk, .062 * leg));
    add(p => roundCone(p, f(Lll), [f(Lf)[0], f(Lf)[1] + .035, f(Lf)[2] + .0], .062 * leg, .038));
    add(p => ellipsoid(p, [f(Lll)[0] + s * .002, f(Lll)[1] - .13, f(Lll)[2] - .02], [.06, .09, .066]));   // Wade
  }
  }
  // Shirt: hängt senkrecht von der jeweils breitesten Stelle darüber herab und schmiegt sich nicht unter Bauch oder Po
  const fall = p => { let m = 1e9; const st = .034 * Math.max(0, Math.min(1, (1.34 - p[1]) / .22)); for (let i = 0; i <= (st ? 6 : 0); i++) { const q = [p[0], p[1] + i * st, p[2]]; let d = 1e9; for (const f of torso) d = d === 1e9 ? f(q) : smin(d, f(q), f.k || .028); d += i * .0012; m = Math.min(m, d) } return m - (P.gut ? .0075 : .0135) };
  if (P.part === 'shirt') { const rest_ = prims.slice(torso.length); prims.length = 0; prims.push(fall, ...rest_) }
  const field = p => { let d = 1e9; for (const f of prims) d = d === 1e9 ? f(p) : smin(d, f(p), f.k || (P.natur ? .028 : .035)); return d };
  // Gitter
  const h = P.natur ? .0105 : .0125, x0 = -.60, x1 = .60, y0 = .05, y1 = 1.66, z0 = P.gut ? -.27 : P.natur ? -.21 : -.17, z1 = P.gut ? .29 : .19;
  const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1;
  const val = new Float32Array(nx * ny * nz); const id = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[id(i, j, k)] = field([x0 + i * h, y0 + j * h, z0 + k * h]);
  const verts = [], key = new Map(), tris = [];
  const vtx = (i, j, k, ax) => {
    const kk = id(i, j, k) * 3 + ax; let v = key.get(kk); if (v !== undefined) return v;
    const i2 = i + (ax === 0), j2 = j + (ax === 1), k2 = k + (ax === 2), a = val[id(i, j, k)], b = val[id(i2, j2, k2)], t = a / (a - b);
    verts.push(x0 + (i + (i2 - i) * t) * h, y0 + (j + (j2 - j) * t) * h, z0 + (k + (k2 - k) * t) * h); v = verts.length / 3 - 1; key.set(kk, v); return v;
  };
  const cx = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  const ed = [[0, 0, 0, 0], [1, 0, 0, 1], [0, 1, 0, 0], [0, 0, 0, 1], [0, 0, 1, 0], [1, 0, 1, 1], [0, 1, 1, 0], [0, 0, 1, 1], [0, 0, 0, 2], [1, 0, 0, 2], [1, 1, 0, 2], [0, 1, 0, 2]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let ci = 0; for (let c = 0; c < 8; c++) if (val[id(i + cx[c][0], j + cx[c][1], k + cx[c][2])] < 0) ci |= 1 << c;
    if (ci === 0 || ci === 255) continue;
    const ev = []; for (let e = 0; e < 12; e++) if (edgeTable[ci] & (1 << e)) ev[e] = vtx(i + ed[e][0], j + ed[e][1], k + ed[e][2], ed[e][3]);
    for (let t = 0; triTable[ci * 16 + t] !== -1; t += 3) tris.push(ev[triTable[ci * 16 + t]], ev[triTable[ci * 16 + t + 1]], ev[triTable[ci * 16 + t + 2]]);
  }
  const n = verts.length / 3, pos = new Float32Array(verts), nor = new Float32Array(n * 3);
  const e = .004;
  for (let i = 0; i < n; i++) { const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; const gx = field([p[0] + e, p[1], p[2]]) - field([p[0] - e, p[1], p[2]]), gy = field([p[0], p[1] + e, p[2]]) - field([p[0], p[1] - e, p[2]]), gz = field([p[0], p[1], p[2] + e]) - field([p[0], p[1], p[2] - e]); const l = Math.hypot(gx, gy, gz) || 1; nor[i * 3] = gx / l; nor[i * 3 + 1] = gy / l; nor[i * 3 + 2] = gz / l }
  // Wicklung nach Gradient ausrichten
  for (let t = 0; t < tris.length; t += 3) { const a = tris[t], b = tris[t + 1], c = tris[t + 2]; const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2], vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2]; const nxv = uy * vz - uz * vy, nyv = uz * vx - ux * vz, nzv = ux * vy - uy * vx; if (nxv * nor[a * 3] + nyv * nor[a * 3 + 1] + nzv * nor[a * 3 + 2] < 0) { tris[t + 1] = c; tris[t + 2] = b } }
  // Haut-Gewichte: nächste Segmente, invers-distanz
  const FO = P.natur ? .075 : .045, bi = {}; skeleton.bones.forEach((b, i) => bi[b.name] = i);
  // 'natur': Abstand zur Oberfläche statt zur Knochenachse, sonst hängen die Rumpfseiten am Oberarm und das Shirt flattert beim Armheben
  const RAD = n => !P.natur ? 0 : /^(Hips|Spine)/.test(n) ? .125 : /ForeArm/.test(n) ? .036 : /Arm/.test(n) ? .048 : /Shoulder/.test(n) ? .046 : /Neck|Head/.test(n) ? .056 : /UpLeg/.test(n) ? .075 : .045, SO = P.natur ? .05 : .02;
  const segs = SEG.map(([a, b]) => ({ a: W(a), b: W(b), ia: bi[a], r: RAD(a) })).filter(s => s.ia !== undefined && !(P.part === 'shirt' && /Leg|Foot|ForeArm/.test(skeleton.bones[s.ia].name)));
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let v = 0; v < n; v++) {
    const p = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]], ds = segs.map((s, k) => [P.natur ? Math.max(segDist(p, s.a, s.b) - s.r, 0) : segDist(p, s.a, s.b), k]).sort((u, w) => u[0] - w[0]);
    const m = ds[0][0]; let tot = 0; const sel = [];
    for (let q = 0; q < 4; q++) { const [d, k] = ds[q]; if (d > m + FO) break; const w = Math.pow(Math.max(.002, 1 - (d - m) / FO), 2) / Math.pow(d + SO, 2); sel.push([segs[k].ia, w]); tot += w }
    // Gleiche Knochen zusammenfassen
    const acc = {}; for (const [ix, w] of sel) acc[ix] = (acc[ix] || 0) + w; const ent = Object.entries(acc);
    ent.forEach(([ix, w], q) => { si[v * 4 + q] = +ix; sw[v * 4 + q] = w / tot });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(tris);
  return g;
}

// Spielwelt: Dust-II-artiger A-Bereich aus PBR-Boxen mit echten Putz-/Stein-Texturen
import * as THREE from 'three';
import { loadTex } from './chars.js';

const rg = (u, rep, lin) => loadTex(u, { rep, lin });
export function makeMaterials() {
  const M = {};
  const pl = (c, n, r, col, rough = 1) => { const m = new THREE.MeshStandardMaterial({ map: rg(c), normalMap: rg(n, null, true), roughnessMap: r ? rg(r, null, true) : null, color: col, roughness: rough, metalness: 0 }); m.normalScale.set(.8, .8); return m };
  M.plaster = pl('/assets/plaster_c.jpg', '/assets/plaster_n.jpg', '/assets/plaster_r.jpg', 0xffe0a6);
  M.plaster2 = pl('/assets/wall_c.jpg', '/assets/wall_n.jpg', '/assets/wall_r.jpg', 0xf2d9a4);
  M.aged = pl('/assets/aged_c.jpg', '/assets/aged_n.jpg', null, 0xe8cd98);
  M.floor = pl('/assets/floor_c.jpg', '/assets/floor_n.jpg', '/assets/floor_r.jpg', 0xe8d2a6);
  M.door = pl('/assets/doors_c.jpg', '/assets/doors_n.jpg', null, 0xffffff);
  M.roof = pl('/assets/roof_c.jpg', '/assets/roof_n.jpg', null, 0xd8b890);
  const wd = rg('/assets/hardwood2_diffuse.jpg'); M.wood = new THREE.MeshStandardMaterial({ map: wd, color: 0xc08a52, roughness: .8 });
  M.crate = new THREE.MeshStandardMaterial({ map: wd, color: 0x8a6a48, roughness: .85 });
  M.crateDark = new THREE.MeshStandardMaterial({ map: wd, color: 0x5a3a1e, roughness: .9 });
  M.dark = new THREE.MeshStandardMaterial({ color: 0x0e0c0a, roughness: 1 });
  M.metalBlue = new THREE.MeshStandardMaterial({ color: 0x2a4f7a, roughness: .5, metalness: .6 });
  M.metalGreen = new THREE.MeshStandardMaterial({ color: 0x3d5a35, roughness: .55, metalness: .5 });
  M.metal = new THREE.MeshStandardMaterial({ color: 0x55585b, roughness: .5, metalness: .7 });
  M.sand = new THREE.MeshStandardMaterial({ color: 0xc9b283, roughness: 1 });
  M.cloth = new THREE.MeshStandardMaterial({ color: 0x6f7a55, roughness: 1, side: THREE.DoubleSide });
  return M;
}

// Box mit UVs in Metern (Kachelgröße s)
export function tbox(w, h, d, m, s = 2.5, off = [0, 0]) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / s + off[0], uv.getY(k) * dims[f][1] / s + off[1]) }
  const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o;
}

function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647 }

export function buildWorld(scene, M) {
  const W = new THREE.Group(); scene.add(W); const R = rnd(42);
  const add = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; W.add(o); return o };
  // Boden
  const fg = new THREE.PlaneGeometry(140, 140); const fuv = fg.attributes.uv; for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) * 140 / 3, fuv.getY(i) * 140 / 3);
  const fl = new THREE.Mesh(fg, M.floor); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; W.add(fl);
  // Schmutz-Flecken
  const dc = document.createElement('canvas'); dc.width = dc.height = 256; const x = dc.getContext('2d'); const gr = x.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(120,92,56,.55)'); gr.addColorStop(1, 'rgba(120,92,56,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
  const dt = new THREE.CanvasTexture(dc);
  for (let i = 0; i < 70; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2 + R() * 7, 2 + R() * 7), new THREE.MeshBasicMaterial({ map: dt, transparent: true, depthWrite: false, opacity: .5 + R() * .5, fog: true })); m.rotation.x = -Math.PI / 2; m.rotation.z = R() * 6; m.position.set((R() - .5) * 60, .012 + i * .0002, -6 + R() * 48); W.add(m) }
  // Gebäude links (hohe Fassade mit Fenstern)
  const L = add(tbox(18, 10, 52, M.plaster, 3), -21, 5, 18);
  for (let i = 0; i < 7; i++) { const z = -2 + i * 7; add(tbox(.5, 2.2, 1.6, M.dark, 1), -11.8, 4.2, z); add(tbox(.2, .3, 2.2, M.aged, 1), -11.75, 5.45, z); add(tbox(.3, .25, 2, M.aged, 1), -11.7, 3.05, z) }
  add(tbox(.4, 3.6, 2.2, M.door, 3.6), -11.8, 1.8, 12); add(tbox(.3, .5, 3.2, M.aged, 1), -11.7, 3.9, 12);
  add(tbox(1.4, .5, 52, M.aged, 3), -11.2, 8.6, 18);
  // Gebäude rechts (niedriger, Bögen)
  add(tbox(16, 6.5, 40, M.plaster2, 3), 24, 3.25, 24);
  for (let i = 0; i < 5; i++) { const z = 6 + i * 7; add(tbox(.5, 3.4, 2.4, M.dark, 1), 15.8, 2.0, z); add(tbox(.3, .35, 3, M.aged, 1), 15.75, 3.85, z) }
  add(tbox(1.2, .5, 40, M.aged, 3), 15.6, 6.4, 24);
  // Hintergrund-Gebäude mit Tunnel
  add(tbox(34, 8.5, 12, M.plaster, 3), 0, 4.25, 46);
  add(tbox(7, 5.2, .6, M.dark, 1), 0, 2.6, 39.8); add(tbox(.6, 5.4, .9, M.aged, 1), -3.8, 2.7, 39.6); add(tbox(.6, 5.4, .9, M.aged, 1), 3.8, 2.7, 39.6); add(tbox(8.4, .8, .9, M.aged, 1), 0, 5.5, 39.6);
  add(tbox(10, 7, 12, M.plaster2, 3), -18, 3.5, 40); add(tbox(10, 5.5, 12, M.aged, 3), 18, 2.75, 40);
  // Seitenmauer hinten (Michis Rücken) mit Torbogen
  add(tbox(34, 5, 1, M.plaster2, 3), 0, 2.5, -9);
  // Erhöhte A-Plattform in der Mitte
  add(tbox(9, .5, 7, M.aged, 2.5), 1, .25, 14.5);
  // Markierung "A"
  const ac = document.createElement('canvas'); ac.width = ac.height = 512; const a = ac.getContext('2d'); a.clearRect(0, 0, 512, 512); a.fillStyle = 'rgba(224,170,40,.88)'; a.font = 'bold 380px Arial Black, Arial'; a.textAlign = 'center'; a.textBaseline = 'middle'; a.fillText('A', 256, 280); a.lineWidth = 14; a.strokeStyle = 'rgba(224,170,40,.8)'; a.beginPath(); a.arc(256, 256, 236, 0, 7); a.stroke();
  const at = new THREE.CanvasTexture(ac); at.colorSpace = THREE.SRGBColorSpace; at.anisotropy = 8;
  const am = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5), new THREE.MeshStandardMaterial({ map: at, transparent: true, roughness: .9, depthWrite: false })); am.rotation.x = -Math.PI / 2; am.position.set(1, .52, 14.5); am.receiveShadow = true; W.add(am);
  // Kisten
  const crate = (x, y, z, s = 1.1, ry = 0, m = M.crate) => { const c = add(tbox(s, s, s, m, s), x, y + s / 2, z, ry); const bd = tbox(s * 1.02, s * .09, s * 1.02, M.crateDark, s); bd.position.y = s * .43; c.add(bd); const bd2 = bd.clone(); bd2.position.y = -s * .43; c.add(bd2); return c };
  crate(-4.2, 0, 3.5, 1.2, .2); crate(-4.1, 1.2, 3.5, 1.0, .5); crate(-5.6, 0, 4.4, 1.0, -.2);
  crate(6.2, 0, 7, 1.3, .3); crate(6.3, 1.3, 7.1, 1.1, -.2); crate(7.8, 0, 7.8, 1.1, .1);
  crate(-5, .5, 14, 1.3, .1); crate(-5.1, 1.8, 14, 1.0, .4); crate(-3.2, .5, 15.5, 1.1, 0);
  crate(9.6, .5, 13.5, 1.2, -.3); crate(10.9, .5, 14.7, 1.0, .5); crate(9.8, 1.7, 13.4, 1.0, .1);
  crate(-8.4, 0, 19.5, 1.5, .2); crate(-8.3, 1.5, 19.6, 1.3, -.1); crate(-6.5, 0, 20.8, 1.2, .35);
  crate(3.2, 0, 26, 1.4, .15); crate(4.8, 0, 26.6, 1.1, -.3); crate(3.3, 1.4, 26.1, 1.0, .25);
  crate(12, 0, 22, 1.6, .4); crate(12.2, 1.6, 22, 1.2, -.2);
  // Fässer
  const barrel = (x, z, m = M.metalBlue) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .95, 24), m); b.position.set(x, .475, z); b.castShadow = b.receiveShadow = true; W.add(b); [-.3, 0, .3].forEach(y => { const r = new THREE.Mesh(new THREE.TorusGeometry(.302, .014, 6, 24), M.metal); r.rotation.x = Math.PI / 2; r.position.set(x, .475 + y, z); W.add(r) }); };
  barrel(-2.2, 6.2); barrel(-1.5, 6.8, M.metalGreen); barrel(8.8, 4.5); barrel(-10, 9, M.metalGreen); barrel(14, 16); barrel(13.5, 16.8, M.metalGreen); barrel(-2.5, 29); barrel(1.5, 31, M.metalGreen);
  // Sandsäcke
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.28, 14, 10), M.sand); s.scale.set(1.5, .55, 1); s.position.set(-1.8 + i * .62 + (i % 2) * .05, .15, 2.6); s.rotation.y = (R() - .5) * .3; s.castShadow = s.receiveShadow = true; W.add(s) }
  for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.28, 14, 10), M.sand); s.scale.set(1.5, .55, 1); s.position.set(-1.5 + i * .62 + .3, .42, 2.62); s.rotation.y = (R() - .5) * .3; s.castShadow = s.receiveShadow = true; W.add(s) }
  // Stoffbahn / Markise
  const tarp = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.2, 12, 6), M.cloth); const tp = tarp.geometry.attributes.position; for (let i = 0; i < tp.count; i++) tp.setZ(i, Math.sin(tp.getX(i) * 1.3) * .15 + tp.getY(i) * .0); tarp.position.set(-10.6, 4.8, 8); tarp.rotation.set(-1.1, Math.PI / 2, 0); tarp.castShadow = true;
  // Treppe/Absätze
  for (let i = 0; i < 4; i++) add(tbox(7, .18, 1.2, M.aged, 2), -8.5 + i * .0, .09 + i * .18, -2.5 - i * 1.2 + 0);
  // Mauer-Kappen
  add(tbox(12, 1.0, .5, M.plaster2, 2.5), -8, .5, 24.5); add(tbox(.5, 1.0, 9, M.plaster2, 2.5), 9, .5, 30);
  // Kabel-Pfosten
  for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, 7, 10), M.wood); p.position.set(-10, 3.5, 4 + i * 14); p.castShadow = true; W.add(p) }
  return W;
}

export function dustSprite() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Waffen-Modelle (Prozedural, Extrusionen). Lokale Achsen: +Z Mündung, +Y oben, Ursprung = Pistolengriff.
import * as THREE from 'three';
import { V3 } from './util.js';
import { pbr, mkMat } from './tex.js';

const M = {};
function mats() {
  if (M.metal) return M;
  const P = pbr({ W: 512, seed: 41, base: [.18, .18, .19], mottle: .05, grain: .08, rough: [.3, .55], bump: 1.2, scratches: 300, wear: .25, wearCol: [.5, .5, .5] });
  M.metal = mkMat(P, { metal: .85, color: 0xffffff, normalScale: .5 }); M.metal2 = new THREE.MeshStandardMaterial({ color: 0x2c2f33, metalness: .9, roughness: .34 });
  M.black = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: .55, metalness: .3 });
  const t = new THREE.TextureLoader().load('/assets/hardwood2_diffuse.jpg'); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.5, .5); t.anisotropy = 8;
  M.wood = new THREE.MeshStandardMaterial({ map: t, color: 0xa86a3a, roughness: .5, metalness: 0 });
  M.green = new THREE.MeshStandardMaterial({ color: 0x3e4a30, roughness: .6, metalness: .2 });
  M.glass = new THREE.MeshStandardMaterial({ color: 0x223b55, roughness: .05, metalness: .9, envMapIntensity: 2 });
  M.gold = new THREE.MeshStandardMaterial({ color: 0xc8a14a, roughness: .35, metalness: 1 });
  return M;
}
function ext(pts, depth, mat, x = 0) { const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: .0025, bevelSize: .0025, bevelSegments: 1 }); g.rotateY(-Math.PI / 2); g.translate(x + depth / 2, 0, 0); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m } // (z,y)-Profil -> X-Tiefe
function cyl(r0, r1, len, mat, x, y, z, seg = 14) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, seg), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m }
function bx(w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m }

export function makeGun(kind) {
  const m = mats(), g = new THREE.Group();
  // ext(): Profil als (z, y)-Paare, Extrusion entlang X.
  const E = (pts, d, mat) => { const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); const geo = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 1 }); geo.translate(0, 0, -d / 2); geo.rotateY(-Math.PI / 2); const me = new THREE.Mesh(geo, mat); me.castShadow = me.receiveShadow = true; return me };
  if (kind === 'ak' || kind === 'm4') {
    const ak = kind === 'ak'; const body = ak ? m.metal : m.black, furn = ak ? m.wood : m.black;
    g.add(E([[-.12, .0], [.30, .0], [.30, .074], [.02, .088], [-.12, .072]], .046, body));         // Gehäuse
    g.add(E([[-.115, .072], [-.115, -.004], [-.40, -.052], [-.40, .062]], .038, furn));              // Schaft
    g.add(E([[-.02, .0], [.03, .0], [.005, -.115], [-.05, -.105]], .032, furn));                      // Pistolengriff
    g.add(E(ak ? [[.05, .0], [.115, .0], [.15, -.11], [.19, -.21], [.12, -.215], [.075, -.11]] : [[.05, .0], [.105, .0], [.108, -.2], [.055, -.2]], .036, ak ? m.metal2 : m.black)); // Magazin
    g.add(E([[.28, .0], [.54, .0], [.54, .056], [.28, .062]], .05, furn));                            // Handschutz unten
    g.add(E([[.30, .062], [.54, .062], [.54, .08], [.30, .084]], .042, furn));
    g.add(cyl(.0105, .0105, .5, m.metal2, 0, .042, .55)); g.add(cyl(.012, .012, .26, m.metal2, 0, .092, .42)); g.add(cyl(.016, .016, .07, m.metal2, 0, .042, .8)); g.add(bx(.012, .036, .012, m.metal2, 0, .075, .76)); g.add(bx(.02, .026, .05, m.metal2, 0, .095, .02));
    if (!ak) { g.add(bx(.03, .05, .26, m.black, 0, .11, .1)); g.add(cyl(.02, .02, .12, m.black, 0, .1, .6)) }
    g.userData = { grip: V3(0, -.02, 0), fore: V3(0, .01, .42), muzzle: V3(0, .042, .84), butt: V3(0, .02, -.4), len: 1.25, shoulder: .33, mag: ak ? 30 : 30 };
  } else if (kind === 'awp') {
    g.add(E([[-.14, .0], [.34, .0], [.34, .075], [-.14, .08]], .05, m.green));
    g.add(E([[-.13, .075], [-.13, -.01], [-.50, -.07], [-.52, .07], [-.42, .09]], .05, m.green));
    g.add(E([[-.02, .0], [.03, .0], [.0, -.12], [-.06, -.11]], .034, m.black));
    g.add(E([[.1, .0], [.2, .0], [.2, -.1], [.1, -.1]], .04, m.black));
    g.add(E([[.3, .0], [.62, .0], [.62, .05], [.3, .06]], .045, m.green));
    g.add(cyl(.012, .012, .95, m.metal2, 0, .04, .78)); g.add(cyl(.018, .018, .09, m.metal2, 0, .04, 1.27));
    g.add(cyl(.026, .026, .34, m.black, 0, .145, .08)); g.add(cyl(.036, .028, .06, m.black, 0, .145, .28)); g.add(cyl(.03, .036, .05, m.black, 0, .145, -.1)); g.add(cyl(.026, .026, .004, m.glass, 0, .145, .311)); g.add(cyl(.026, .026, .004, m.glass, 0, .145, -.126));
    g.add(bx(.03, .05, .03, m.black, 0, .1, .0)); g.add(bx(.03, .05, .03, m.black, 0, .1, .17));
    g.userData = { grip: V3(0, -.03, 0), fore: V3(0, -.02, .42), muzzle: V3(0, .04, 1.32), butt: V3(0, .0, -.5), len: 1.85, shoulder: .45, mag: 10 };
  } else if (kind === 'smg') {
    g.add(E([[-.10, .0], [.22, .0], [.22, .08], [-.10, .09]], .05, m.black));
    g.add(E([[-.09, .09], [-.09, .0], [-.22, -.02], [-.22, .07]], .036, m.black));
    g.add(E([[-.02, .0], [.03, .0], [.01, -.11], [-.04, -.105]], .032, m.black));
    g.add(E([[.12, .0], [.18, .0], [.19, -.16], [.12, -.16]], .034, m.metal2));
    g.add(cyl(.011, .011, .22, m.metal2, 0, .05, .36)); g.add(cyl(.018, .018, .12, m.black, 0, .05, .42)); g.add(bx(.02, .03, .1, m.black, 0, .105, .02));
    g.userData = { grip: V3(0, -.02, 0), fore: V3(0, -.0, .2), muzzle: V3(0, .05, .52), butt: V3(0, .04, -.2), len: .75, shoulder: .2, mag: 30 };
  } else { // Pistole (Deagle)
    g.add(E([[-.04, .0], [.19, .0], [.19, .045], [-.04, .05]], .04, m.metal2)); g.add(E([[-.03, .0], [.04, .0], [.02, -.11], [-.05, -.105]], .034, m.black)); g.add(cyl(.011, .011, .1, m.metal2, 0, .03, .24)); g.add(bx(.02, .02, .2, m.metal2, 0, .052, .1));
    g.userData = { grip: V3(0, -.02, 0), fore: V3(0, -.04, -.0), muzzle: V3(0, .03, .29), butt: V3(0, .02, -.05), len: .35, shoulder: .0, pistol: true, mag: 7 };
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true } });
  return g;
}

// Gemeinsame Besetzung und Handgriffe der Videoserie "Thorsten und Michi" (auch Sonnenuntergang)
import * as THREE from 'three';
import { V3, rng } from '../util.js';
import { makeChar, setWorldQuat, addFace } from '../chars.js';
import { NOISE } from '../sonne/glsl.js';

// Kleidung: feine Webstruktur, Falten, warmer Lichtsaum
export function dress(ch, sun = [0, .12, .993]) {
  const SD = sun.map(v => v.toFixed(4)).join(',');
  ch.root.traverse(m => { if (!m.isMesh) return; const mt = m.material; if (mt.userData.sonne) return; mt.userData.sonne = 1; const old = mt.onBeforeCompile, key = mt.customProgramCacheKey ? mt.customProgramCacheKey() : ''; const body = m === ch.body;
    mt.onBeforeCompile = (sh, r) => { old && old.call(mt, sh, r);
      if (body) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE + `
        float fold(vec3 p){ float a=vn3(p*vec3(9.,5.,9.)+2.7), b=vn3(p*vec3(17.,8.,17.)+vec3(a*2.)); return (1.-abs(a*2.-1.))*.7+(1.-abs(b*2.-1.))*.3; }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(cloth>.5){ float e=.006; float f=fold(vOP); vec3 g=vec3(fold(vOP+vec3(e,0,0))-f,fold(vOP+vec3(0,e,0))-f,fold(vOP+vec3(0,0,e))-f)/e; vec3 gv=normalize((viewMatrix*vec4(g,0.)).xyz+1e-5)*min(length(g),18.); normal=normalize(normal-(gv-normal*dot(gv,normal))*.045); }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 vv=normalize(vViewPosition); float fr=pow(1.-clamp(dot(normal,vv),0.,1.),2.6); vec3 L=normalize((viewMatrix*vec4(SUNDIR,0.)).xyz); float bk=pow(clamp(dot(-vv,L)*.5+.5,0.,1.),3.); outgoingLight+=diffuseColor.rgb*vec3(5.,2.4,.9)*fr*bk*.85+vec3(1.,.5,.2)*fr*bk*.10; }\n#include <opaque_fragment>`).replace('#include <common>', `#include <common>\n#define SUNDIR vec3(${SD})`);
    }; mt.customProgramCacheKey = () => 'sonne' + SD + key + (body ? 'b' : ''); mt.needsUpdate = true });
}
// Hand ausrichten: Fingerrichtung, Handfläche; Finger um die Handachse beugen
export function grip(ch, sd, dir, palm, curl, thumb) {
  const h = ch.b[sd + 'Hand'], W = b => b.getWorldPosition(V3()); h.updateWorldMatrix(true, true);
  const F = n => ch.fingers[sd + n], p0 = W(h), fd = W(F('Middle')[0]).sub(p0).normalize(), lat = W(F('Index')[0]).sub(W(F('Pinky')[0])).normalize();
  const nrm = V3().crossVectors(fd, lat).multiplyScalar(sd === 'Left' ? -1 : 1).normalize(); // Handfläche
  const Bm = (f, n) => { f = f.clone().normalize(); const y = n.clone().addScaledVector(f, -n.dot(f)).normalize(); return new THREE.Matrix4().makeBasis(f, y, V3().crossVectors(f, y)) };
  const R = Bm(dir, palm).multiply(Bm(fd, nrm).transpose()), rq = new THREE.Quaternion().setFromRotationMatrix(R); setWorldQuat(h, rq.multiply(h.getWorldQuaternion(new THREE.Quaternion())));
  h.updateWorldMatrix(true, true); const l2 = W(F('Index')[0]).sub(W(F('Pinky')[0])).normalize(), f2 = W(F('Middle')[0]).sub(W(h)).normalize(), n2 = V3().crossVectors(f2, l2).multiplyScalar(sd === 'Left' ? -1 : 1).normalize(), ax = V3().crossVectors(f2, n2).normalize();
  for (const n of ['Index', 'Middle', 'Ring', 'Pinky']) F(n).forEach((b, i) => { const q = new THREE.Quaternion().setFromAxisAngle(ax, curl * [.85, 1.25, .8][i]); setWorldQuat(b, q.multiply(b.getWorldQuaternion(new THREE.Quaternion()))) });
  F('Thumb').forEach((b, i) => { const q = new THREE.Quaternion().setFromAxisAngle(ax, thumb * [.3, .5, .5][i]); setWorldQuat(b, q.multiply(b.getWorldQuaternion(new THREE.Quaternion()))) });
}
// Michi und Thorsten in der Serien-Kleidung; sun = Richtung zur Sonne für den Lichtsaum
export function makeCouple(scene, sun, o = {}) {
  // Trikotaufdruck: links Vorderseite, rechts Rückseite
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1280; const x = cv.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#4a0a10'; x.beginPath(); x.arc(715, 330, 82, 0, 7); x.fill(); x.fillStyle = '#e8e6df'; x.beginPath(); x.arc(715, 330, 70, 0, 7); x.fill(); x.fillStyle = '#4a0a10'; x.beginPath(); x.arc(715, 330, 62, 0, 7); x.fill(); x.fillStyle = '#e8e6df'; x.font = 'bold 52px Inter, Arial'; x.fillText('FC', 715, 306); x.fillText('D', 715, 356); x.fillStyle = '#3a080d'; x.font = '900 54px Inter, Arial'; x.fillText('JAKO', 325, 330);
  x.fillStyle = '#3a080d'; x.font = '800 128px Inter, Arial'; x.fillText('REICHART', 1536, 330, 760); x.font = '800 660px Inter, Arial'; x.fillText('10', 1536, 800);
  const decal = new THREE.CanvasTexture(cv); decal.colorSpace = THREE.SRGBColorSpace; decal.anisotropy = 8; const none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true;
  const michi = makeChar('michi', { outfit: 'natur', long: true, decal: none, shoe: 0xcfc8ba, top: 0x3d7390, pants: 0x4a4438, trim: 0x346680, hair: { len: .017, rep: 16, thin: 1.0, color: [112, 84, 56] }, body: { bulk: .97 }, ...o.michi });
  const thor = makeChar('thorsten', { outfit: 'natur', decal, shoe: 0x141416, top: 0xc9c6bd, pants: 0xc9c6bd, sock: 0x5a0f14, trim: 0x4a0a10, body: { belly: .7, bulk: 1.03 }, ...o.thor });
  for (const c of [michi, thor]) { c.root.traverse(m => { if (m.morphTargetDictionary && 'mouthSmile' in m.morphTargetDictionary) m.morphTargetInfluences[m.morphTargetDictionary.mouthSmile] = c === thor ? .45 : .55 }); dress(c, sun); scene.add(c.root) }
  return { michi, thor };
}
export const smile = (ch, v) => ch.root.traverse(m => { if (m.morphTargetDictionary && 'mouthSmile' in m.morphTargetDictionary) m.morphTargetInfluences[m.morphTargetDictionary.mouthSmile] = v });
export const mouthOpen = (ch, v) => ch.root.traverse(m => { if (m.morphTargetDictionary && 'mouthOpen' in m.morphTargetDictionary) m.morphTargetInfluences[m.morphTargetDictionary.mouthOpen] = v });
// Mund in Welt-Koordinaten (Lippenmitte)
export const MOUTH = V3(0, .021, .121);
export const mouthW = (ch, out = V3()) => { ch.b.Head.updateWorldMatrix(true, false); return ch.b.Head.localToWorld(out.copy(MOUTH)) };
// Aufdruck "Smoking-T-Shirt" für festliche Anlässe
export function tuxDecal(flower = '#c2182b') {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1280; const x = c.getContext('2d'), P = (col, pts) => { x.fillStyle = col; x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.fill() };
  P('#f2efe8', [[395, 40], [645, 40], [520, 760]]); for (let i = 0; i < 5; i++) { x.strokeStyle = 'rgba(120,115,110,.35)'; x.lineWidth = 3; x.beginPath(); x.moveTo(480 + i * 20, 210); x.lineTo(500 + i * 10, 640); x.stroke() } P('#2c2d33', [[395, 40], [330, 60], [300, 330], [360, 350], [335, 390], [520, 770]]); P('#2c2d33', [[645, 40], [710, 60], [740, 330], [680, 350], [705, 390], [520, 770]]);
  x.fillStyle = '#17171a'; for (const y of [330, 430, 530]) { x.beginPath(); x.arc(520, y, 11, 0, 7); x.fill() } P('#0c0c0e', [[520, 190], [420, 135], [420, 245]]); P('#0c0c0e', [[520, 190], [620, 135], [620, 245]]); x.fillRect(498, 165, 44, 50);
  x.fillStyle = '#2d6b2a'; x.beginPath(); x.ellipse(735, 420, 16, 40, .4, 0, 7); x.fill(); x.fillStyle = flower; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(728 + Math.cos(i * 1.05) * 24, 380 + Math.sin(i * 1.05) * 24, 24, 0, 7); x.fill() } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// ---------- Zwei erfundene Kinder (gemalte Gesichter, keine echten Vorbilder) mit geerbtem Schnauzer ----------
const KID = { kidA: { skin: [226, 170, 142], hair: [122, 82, 44], lips: '#c0675c', eye: '#5b3c22' }, kidB: { skin: [214, 156, 126], hair: [48, 32, 22], lips: '#b35c50', eye: '#2c1c12' } };
function kidFace(id) {
  const k = KID[id], rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  addFace(id, { skin: k.skin, hair: k.hair, beard: k.hair.map(v => v * .8), draw(x, W, H) {
    x.fillStyle = rgb(k.skin); x.fillRect(0, 0, W, H); x.fillStyle = rgb(k.hair); x.fillRect(0, 0, W, H * .26); const G = (u, v, r, c) => { const g = x.createRadialGradient(u * W, v * H, 0, u * W, v * H, r * W); g.addColorStop(0, c); g.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(0, 0, W, H) };
    G(.35, .57, .10, 'rgba(236,96,84,.55)'); G(.65, .57, .10, 'rgba(236,96,84,.55)'); G(.5, .555, .05, 'rgba(232,110,92,.40)'); for (const u of [.395, .605]) G(u, .435, .065, 'rgba(120,60,45,.38)'); const r = rng(id === 'kidA' ? 5 : 9); x.fillStyle = 'rgba(150,84,50,.45)'; if (id === 'kidA') for (let i = 0; i < 46; i++) { x.beginPath(); x.arc((.5 + (r() - .5) * .36) * W, (.52 + r() * .055) * H, 1.2 + r() * 1.8, 0, 7); x.fill() }
    x.lineCap = 'round'; for (const s of [-1, 1]) { x.strokeStyle = rgb(k.hair.map(v => v * .75), .9); x.lineWidth = 11; x.beginPath(); x.moveTo((.5 + s * .055) * W, .396 * H); x.quadraticCurveTo((.5 + s * .115) * W, .366 * H, (.5 + s * .170) * W, .398 * H); x.stroke(); x.strokeStyle = 'rgba(60,30,20,.8)'; x.lineWidth = 5; x.beginPath(); x.moveTo((.5 + s * .068) * W, .447 * H); x.quadraticCurveTo((.5 + s * .108) * W, .420 * H, (.5 + s * .150) * W, .444 * H); x.stroke() }
    x.fillStyle = k.lips; x.beginPath(); x.ellipse(.5 * W, .636 * H, .066 * W, .013 * H, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(110,40,36,.8)'; x.lineWidth = 3; x.beginPath(); x.moveTo(.43 * W, .634 * H); x.quadraticCurveTo(.5 * W, .643 * H, .57 * W, .634 * H); x.stroke(); x.fillStyle = rgb(k.hair.map(v => v * .7), .55); x.beginPath(); x.ellipse(.5 * W, .606 * H, .085 * W, .014 * H, 0, 0, 7); x.fill();
  }, mask(x, W, H) { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.fillStyle = '#f00'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(.5 * W, .588 * H); x.bezierCurveTo((.5 + s * .06) * W, .580 * H, (.5 + s * .10) * W, .600 * H, (.5 + s * .145) * W, .592 * H); x.bezierCurveTo((.5 + s * .12) * W, .640 * H, (.5 + s * .05) * W, .628 * H, .5 * W, .620 * H); x.fill() } x.fillStyle = '#00f'; x.fillRect(0, 0, W, H * .30); x.beginPath(); for (let i = 0; i <= 12; i++) { const u = .2 + .6 * i / 12; x.lineTo(u * W, (.30 + .035 * (i % 2) + (id === 'kidA' ? .03 * Math.sin(i * .6) : 0)) * H) } x.lineTo(.8 * W, 0); x.lineTo(.2 * W, 0); x.fill() } });
}
// Kind = verkleinerte Figur mit etwas größerem Kopf; pose() rechnet in Kind-Metern, danach wird die Gruppe gesetzt
export function makeKid(scene, id, sun, o, size = .62) {
  kidFace(id); const ch = makeChar(id, { outfit: 'natur', shoe: 0xd8d2c4, hair: { len: .040, rep: 12, thin: .85 }, beard: { len: .020, rep: 18, layers: 8 }, ...o, body: { bulk: .98, ...(o.body || {}) } }); dress(ch, sun); const G = new THREE.Group(); G.add(ch.root); scene.add(G); smile(ch, .9);
  return { ch, G, size, toLocal(w) { return w.clone().sub(G.position).divideScalar(size) }, pose(P, fn) { const p = G.position.clone(); G.position.set(0, 0, 0); G.scale.setScalar(1); G.updateMatrixWorld(true); fn(ch, P); ch.b.Head.scale.setScalar(1.24); G.position.copy(p); G.scale.setScalar(size); G.updateMatrixWorld(true) } };
}

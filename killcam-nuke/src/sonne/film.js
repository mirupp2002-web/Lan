// Choreografie: Hand in Hand gehen, hinsetzen, Sonnenuntergang ansehen
import * as THREE from 'three';
import { V3, cl, lerp, sm, eio, sstep } from '../util.js';
import { makeChar, setWorldQuat } from '../chars.js';
import { applyPose, quatYPR } from '../anim.js';
import { blendP, loc } from '../motion.js';
import { TL, SPEED, ZEND, walkZ } from './time.js';
import { NOISE } from './glsl.js';
import { H } from './land.js';

const A = .1, HX = .315, SX = .265;       // Knöchelhöhe, Seitenabstand beim Gehen und Sitzen
const f0 = V3(0, 0, 1), CYC = 1.22;       // Doppelschritt in m
// Kleidung: feine Webstruktur, Falten, warmer Lichtsaum
export function dress(ch) {
  ch.root.traverse(m => { if (!m.isMesh) return; const mt = m.material; if (mt.userData.sonne) return; mt.userData.sonne = 1; const old = mt.onBeforeCompile, key = mt.customProgramCacheKey ? mt.customProgramCacheKey() : ''; const body = m === ch.body;
    mt.onBeforeCompile = (sh, r) => { old && old.call(mt, sh, r);
      if (body) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE + `
        float fold(vec3 p){ float a=vn3(p*vec3(9.,5.,9.)+2.7), b=vn3(p*vec3(17.,8.,17.)+vec3(a*2.)); return (1.-abs(a*2.-1.))*.7+(1.-abs(b*2.-1.))*.3; }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(cloth>.5){ float e=.006; float f=fold(vOP); vec3 g=vec3(fold(vOP+vec3(e,0,0))-f,fold(vOP+vec3(0,e,0))-f,fold(vOP+vec3(0,0,e))-f)/e; vec3 gv=normalize((viewMatrix*vec4(g,0.)).xyz+1e-5)*min(length(g),18.); normal=normalize(normal-(gv-normal*dot(gv,normal))*.045); }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 vv=normalize(vViewPosition); float fr=pow(1.-clamp(dot(normal,vv),0.,1.),2.6); vec3 L=normalize((viewMatrix*vec4(SUNDIR,0.)).xyz); float bk=pow(clamp(dot(-vv,L)*.5+.5,0.,1.),3.); outgoingLight+=diffuseColor.rgb*vec3(5.,2.4,.9)*fr*bk*.85+vec3(1.,.5,.2)*fr*bk*.10; }\n#include <opaque_fragment>`).replace('#include <common>', '#include <common>\n#define SUNDIR vec3(0.,.12,.993)');
    }; mt.customProgramCacheKey = () => 'sonne' + key + (body ? 'b' : ''); mt.needsUpdate = true });
}
// Hand ausrichten: Fingerrichtung, Handfläche; Finger um die Handachse beugen
function grip(ch, sd, dir, palm, curl, thumb) {
  const h = ch.b[sd + 'Hand'], W = b => b.getWorldPosition(V3()); h.updateWorldMatrix(true, true);
  const F = n => ch.fingers[sd + n], p0 = W(h), fd = W(F('Middle')[0]).sub(p0).normalize(), lat = W(F('Index')[0]).sub(W(F('Pinky')[0])).normalize();
  const nrm = V3().crossVectors(fd, lat).multiplyScalar(sd === 'Left' ? -1 : 1).normalize(); // Handfläche
  const Bm = (f, n) => { f = f.clone().normalize(); const y = n.clone().addScaledVector(f, -n.dot(f)).normalize(); return new THREE.Matrix4().makeBasis(f, y, V3().crossVectors(f, y)) };
  const R = Bm(dir, palm).multiply(Bm(fd, nrm).transpose()), rq = new THREE.Quaternion().setFromRotationMatrix(R); setWorldQuat(h, rq.multiply(h.getWorldQuaternion(new THREE.Quaternion())));
  h.updateWorldMatrix(true, true); const l2 = W(F('Index')[0]).sub(W(F('Pinky')[0])).normalize(), f2 = W(F('Middle')[0]).sub(W(h)).normalize(), n2 = V3().crossVectors(f2, l2).multiplyScalar(sd === 'Left' ? -1 : 1).normalize(), ax = V3().crossVectors(f2, n2).normalize();
  for (const n of ['Index', 'Middle', 'Ring', 'Pinky']) F(n).forEach((b, i) => { const q = new THREE.Quaternion().setFromAxisAngle(ax, curl * [.85, 1.25, .8][i]); setWorldQuat(b, q.multiply(b.getWorldQuaternion(new THREE.Quaternion()))) });
  F('Thumb').forEach((b, i) => { const q = new THREE.Quaternion().setFromAxisAngle(ax, thumb * [.3, .5, .5][i]); setWorldQuat(b, q.multiply(b.getWorldQuaternion(new THREE.Quaternion()))) });
}
export function buildFilm(scene) {
  // Trikotaufdruck: links Vorderseite, rechts Rückseite
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1280; const x = cv.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#4a0a10'; x.beginPath(); x.arc(715, 330, 82, 0, 7); x.fill(); x.fillStyle = '#e8e6df'; x.beginPath(); x.arc(715, 330, 70, 0, 7); x.fill(); x.fillStyle = '#4a0a10'; x.beginPath(); x.arc(715, 330, 62, 0, 7); x.fill(); x.fillStyle = '#e8e6df'; x.font = 'bold 52px Inter, Arial'; x.fillText('FC', 715, 306); x.fillText('D', 715, 356); x.fillStyle = '#3a080d'; x.font = '900 54px Inter, Arial'; x.fillText('JAKO', 325, 330);
  x.fillStyle = '#3a080d'; x.font = '800 128px Inter, Arial'; x.fillText('REICHART', 1536, 330, 760); x.font = '800 660px Inter, Arial'; x.fillText('10', 1536, 800);
  const decal = new THREE.CanvasTexture(cv); decal.colorSpace = THREE.SRGBColorSpace; decal.anisotropy = 8; const none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true;
  const michi = makeChar('michi', { outfit: 'natur', long: true, decal: none, shoe: 0xcfc8ba, top: 0x3d7390, pants: 0x4a4438, trim: 0x346680, hair: { len: .017, rep: 16, thin: 1.0, color: [112, 84, 56] }, body: { bulk: .97 } });
  const thor = makeChar('thorsten', { outfit: 'natur', decal, shoe: 0x141416, top: 0xc9c6bd, pants: 0xc9c6bd, sock: 0x5a0f14, trim: 0x4a0a10, body: { belly: .7, bulk: 1.03 } });
  for (const c of [michi, thor]) { c.root.traverse(m => { if (m.morphTargetDictionary && 'mouthSmile' in m.morphTargetDictionary) m.morphTargetInfluences[m.morphTargetDictionary.mouthSmile] = c === thor ? .45 : .55 }); dress(c); scene.add(c.root) }
  const S = [{ ch: michi, s: -1, ph: .06 }, { ch: thor, s: 1, ph: .56 }]; // s = Seite (+x ist links in Laufrichtung)
  const bump = (t, a, b, r = .45) => sm((t - a) / r) * (1 - sm((t - b) / r));

  function walk(o, t) {
    const z = walkZ(t), x = o.s * HX, dist = z - ZEND, amp = cl((TL.stop - t) / .7); const p0 = dist / CYC + o.ph, gy = H(x, z);
    const leg = (p, side) => { p -= Math.floor(p); const ST = .62, S2 = CYC * ST / 2; let dz, y, tp; if (p < ST) { const u = p / ST; dz = lerp(S2, -S2, u); const off = sm((u - .68) / .32); y = off * .075; tp = lerp(.30, 0, cl(u / .16)) - off * .95 } else { const u = (p - ST) / (1 - ST); dz = lerp(-S2, S2, eio(u) * .55 + u * .45); y = lerp(.075, 0, sm(u)) + Math.sin(Math.PI * u) * .075; tp = lerp(-.95, .30, sm(u * 1.15)) }
      const w = V3(x + side * .085, 0, z + dz * amp); w.y = H(w.x, w.z) + A + y * amp; return { w, tp: tp * amp - .30 } };
    const L = leg(p0, 1), R = leg(p0 + .5, -1), c = Math.cos(2 * Math.PI * p0), hip = V3(x - Math.sin(2 * Math.PI * p0) * .018 * amp, gy + .985 - .022 * amp + Math.cos(4 * Math.PI * (p0 - .06)) * -.016 * amp, z);
    const P = { hip, q: quatYPR(c * .07 * amp, .035, Math.sin(2 * Math.PI * p0) * .022 * amp), spine: [.03, -c * .13 * amp, 0], neck: [.02, c * .05 * amp, 0], head: [-.03, 0, 0], footL: L.w, footR: R.w, toeL: V3(.10, L.tp, 1), toeR: V3(-.10, R.tp, 1), kneeL: L.w.clone().add(V3(.05, .45, 1)), kneeR: R.w.clone().add(V3(-.05, .45, 1)) };
    const sw = -c * o.s; // Schwung der äußeren Hand gegenläufig zum äußeren Bein
    const outer = V3(x + o.s * (.30 - Math.abs(sw) * .02), gy + .80 + Math.max(0, sw) * .06, z + .05 + sw * .20 * amp), oE = V3(x + o.s * .55, gy + 1.05, z - .6);
    const js = Math.cos(2 * Math.PI * (dist / CYC + .06)) * amp, J = V3(0, gy + .945 + Math.abs(js) * .02, z + .07 + js * .11); // gemeinsame Handhaltung
    const inner = J.clone().add(V3(o.s * .030, 0, 0)), iE = V3(o.s * .16, gy + 1.05, z - .7);
    if (o.s < 0) { P.handL = inner; P.elbowL = iE; P.handR = outer; P.elbowR = oE; P.curlL = .52; P.curlR = .42 } else { P.handR = inner; P.elbowR = iE; P.handL = outer; P.elbowL = oE; P.curlR = .52; P.curlL = .42 }
    return P;
  }
  function sit(o, t) {
    const x = o.s * SX, gy = H(x, ZEND), br = Math.sin(t * 1.5 + o.ph * 9), lean = o.s > 0 ? sm((t - TL.lean) / 1.1) : 0, tilt = o.s < 0 ? sm((t - TL.lean - .8) / .9) : 0;
    const hip = V3(x - lean * .055, gy + .165, ZEND - .12), q = quatYPR(0, -.20, lean * .17);
    const P = { hip, q, spine: [.36 + br * .008, 0, lean * .20 - tilt * .03], neck: [-.02, 0, lean * .18 - tilt * .12], head: [-.06, 0, lean * .24 - tilt * .16] };
    const fz = ZEND + .56, a = V3(x + .10, 0, fz), b = V3(x - .10, 0, fz + (o.s > 0 ? .12 : .03)); a.y = H(a.x, a.z) + A; b.y = H(b.x, b.z) + A; P.footL = a; P.footR = b; P.toeL = V3(.14, -.30, 1); P.toeR = V3(-.14, -.30, 1); P.kneeL = V3(x + .22, gy + 1.4, ZEND + .5); P.kneeR = V3(x - .22, gy + 1.4, ZEND + .5);
    const knee = V3(x + o.s * .135, gy + .50, ZEND + .33), kE = V3(x + o.s * .55, gy + .05, ZEND - .1);
    const J = V3(0, gy + .27, ZEND + .16), inner = J.clone().add(V3(o.s * .032, 0, 0)), iE = V3(o.s * .12, gy + .1, ZEND - .5);
    if (o.s < 0) { P.handL = inner; P.elbowL = iE; P.handR = knee; P.elbowR = kE; P.curlL = .52; P.curlR = .5 } else { P.handR = inner; P.elbowR = iE; P.handL = knee; P.elbowL = kE; P.curlR = .52; P.curlL = .5 }
    return P;
  }
  const v = V3();
  return { michi, thor, update(t) {
    for (const o of S) {
      const d = o.s > 0 ? .12 : 0, w = sm((t - TL.sit0 - d) / (TL.sit1 - TL.sit0 - .12)); let P = walk(o, t);
      if (w > 0) { const B = sit(o, t); P = blendP(P, B, w); const m = Math.sin(Math.PI * w); // erst Hüfte zurück und Oberkörper vor, dann absetzen
        P.hip.z -= m * .10; P.spine[0] += m * .38; P.neck[0] -= m * .25; const st = (k, f) => { const u = cl((w - k) / .38), F = w < 1 ? P[f] : null; if (F) { const a = walk(o, t)[f], b = B[f]; F.lerpVectors(a, b, sm(u)); F.y += Math.sin(Math.PI * u) * .05 } }; st(.05, o.s < 0 ? 'footR' : 'footL'); st(.42, o.s < 0 ? 'footL' : 'footR');
        const oh = o.s < 0 ? 'handR' : 'handL', g = sm((w - .25) / .3) * (1 - sm((w - .72) / .28)); P[oh].lerp(V3(o.s * (SX + .34), H(0, ZEND) + .10, ZEND - .28), g * .85) }
      // Blicke: Hände-Szene zueinander, dann wieder nach vorn
      const lk = bump(t, 6.5 + (o.s > 0 ? .35 : 0), 7.7 + (o.s > 0 ? -.1 : .2), .5) * .9 + bump(t, 2.0 + (o.s > 0 ? .4 : 0), 3.4, .6) * .7; const other = o.s < 0 ? thor : michi;
      P.neck = [...P.neck]; P.head = [...P.head]; P.neck[1] += -o.s * lk * .42; P.head[1] += -o.s * lk * .52; 
      const up = o.s > 0 ? sstep(TL.land + .25, TL.land + .7, t) * (1 - sstep(9.2, 9.8, t)) : 0; P.head[0] -= up * .10;
      applyPose(o.ch, P);
      // Hände: Finger zeigen nach unten vorn, Handflächen zueinander
      const inn = o.s < 0 ? 'Left' : 'Right', out = o.s < 0 ? 'Right' : 'Left';
      grip(o.ch, inn, V3(-o.s * .10, -.86, .50).lerp(V3(-o.s * .1, -.35, .93), w), V3(-o.s, 0, 0), .80, .55);
      grip(o.ch, out, V3(0, -.95, .30).lerp(V3(-o.s * .25, -.62, .74), w), V3(-o.s, 0, 0).lerp(V3(0, -1, -.2), w), lerp(.34, .42, w), .25);
    }
  }, headTop(ch, out = v) { ch.b.Head.updateWorldMatrix(true, false); return ch.b.Head.localToWorld(out.set(0, .194, .045)) } };
}

// Effekte: Leuchtspur, Mündungsfeuer, Staubpartikel (alles als Funktion der Zeit)
import * as THREE from 'three';
import { V3, cl, lerp, sm, rng } from './util.js';
import { fbm } from './tex.js';

function canvasTex(S, draw, srgb = true) { const c = document.createElement('canvas'); c.width = c.height = S; draw(c.getContext('2d'), S); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t }
let _tr, _fl, _sm;
export const tracerTex = () => _tr || (_tr = canvasTex(128, (x, S) => { const g = x.createLinearGradient(0, 0, S, 0); g.addColorStop(0, 'rgba(255,170,60,0)'); g.addColorStop(.55, 'rgba(255,190,90,.5)'); g.addColorStop(.92, 'rgba(255,240,200,1)'); g.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = g; x.fillRect(0, S * .38, S, S * .24); const v = x.createLinearGradient(0, 0, 0, S); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = v; x.fillRect(0, 0, S, S) }, false));
export const flashTex = () => _fl || (_fl = canvasTex(256, (x, S) => { x.translate(S / 2, S / 2); const R = rng(9); const g = x.createRadialGradient(0, 0, 0, 0, 0, S * .5); g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(.12, 'rgba(255,220,140,.9)'); g.addColorStop(.4, 'rgba(255,140,40,.25)'); g.addColorStop(1, 'rgba(255,100,0,0)'); x.fillStyle = g; x.fillRect(-S, -S, 2 * S, 2 * S); x.fillStyle = 'rgba(255,230,170,.9)'; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + R() * .4, l = S * (.28 + R() * .2); x.save(); x.rotate(a); x.beginPath(); x.moveTo(0, -3); x.lineTo(l, 0); x.lineTo(0, 3); x.fill(); x.restore() } }, false));
export const smokeTex = () => _sm || (_sm = canvasTex(256, (x, S) => {
  const f = fbm(S, S, { oct: 6, base: 4, seed: 31 }), im = x.createImageData(S, S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const dx = (i + .5) / S * 2 - 1, dy = (j + .5) / S * 2 - 1, r = Math.min(1, Math.hypot(dx, dy)), fall = Math.pow(1 - r, 1.6); const v = Math.max(0, Math.min(1, (f[j * S + i] - .28) * 2.1)) * fall, k = (j * S + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = 255; im.data[k] = v * 255; im.data[k + 1] = v * 255; im.data[k + 2] = v * 255 }
  x.putImageData(im, 0, 0) }, false));

// ---------- Leuchtspuren ----------
export function makeTracers(scene, max = 160) {
  const g = new THREE.PlaneGeometry(1, 1);
  const m = new THREE.MeshBasicMaterial({ map: tracerTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: new THREE.Color(5, 3.4, 1.6), side: THREE.DoubleSide });
  const im = new THREE.InstancedMesh(g, m, max); im.frustumCulled = false; im.count = 0; scene.add(im);
  const m2 = new THREE.MeshBasicMaterial({ map: tracerTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: new THREE.Color(.55, .62, .8), side: THREE.DoubleSide, opacity: .5 });
  const trail = new THREE.InstancedMesh(g, m2, max); trail.frustumCulled = false; trail.count = 0; scene.add(trail);
  const M = new THREE.Matrix4(), X = V3(), Y = V3(), Z = V3(), P = V3(), view = V3();
  return {
    // list: {m (Start), d (Richtung), v, sf (Start s), end (Reichweite m)}
    update(list, s, cam) {
      let n = 0;
      for (const b of list) {
        const dt = s - b.sf; if (dt < 0) continue; const dist = dt * b.v; if (dist > b.end + 3) continue; if (n >= max) break;
        const head = Math.min(dist, b.end), len = Math.min(b.len ?? 2.4, head);
        if (len < .05) continue;
        P.copy(b.d).multiplyScalar(head - len / 2).add(b.m); X.copy(b.d);
        view.copy(cam.position).sub(P); Y.copy(X).cross(view).normalize(); Z.copy(X).cross(Y);
        const w = b.w ?? .07; const Y0 = Y.clone(); M.makeBasis(X.clone().multiplyScalar(len), Y.multiplyScalar(w), Z); M.setPosition(P); im.setMatrixAt(n, M);
        const tl = Math.min(head, 16); P.copy(b.d).multiplyScalar(head - tl / 2).add(b.m); M.makeBasis(X.clone().multiplyScalar(tl), Y0.multiplyScalar(w * 3.2), Z); M.setPosition(P); trail.setMatrixAt(n, M); n++;
      }
      im.count = n; im.instanceMatrix.needsUpdate = true; trail.count = n; trail.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------- Mündungsfeuer (Sprite + Punktlicht je Schütze) ----------
export function makeFlashes(scene, ids) {
  const out = {};
  for (const id of ids) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex(), color: new THREE.Color(1.5, 1.2, .8), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); sp.visible = false; scene.add(sp);
    const lt = new THREE.PointLight(0xffa850, 0, 16, 2); lt.castShadow = false; scene.add(lt);
    out[id] = { sp, lt };
  }
  return out;
}

// ---------- Staub / Qualm: Billboard-Instanzen mit Alpha ----------
export function makeDust(scene, max = 1400) {
  const g = new THREE.PlaneGeometry(1, 1), data = new Float32Array(max * 4);
  g.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: smokeTex() }, col: { value: new THREE.Color(.62, .56, .46) }, light: { value: 1 } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aData; varying vec2 vUv; varying float vA; varying float vD;
      void main(){ vUv = uv; vA = aData.x; vec4 mv = modelViewMatrix * instanceMatrix * vec4(0.,0.,0.,1.); float s = length(instanceMatrix[0].xyz);
        float c = cos(aData.y), sn = sin(aData.y); vec2 p = position.xy * s; p = vec2(c*p.x - sn*p.y, sn*p.x + c*p.y); mv.xy += p; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 col; uniform float light; varying vec2 vUv; varying float vA; varying float vD;
      void main(){ vec4 t = texture2D(map, vUv); float a = t.r * vA; if (a < .002) discard; float fog = exp(-vD * .0012); gl_FragColor = vec4(col * light * (.75 + .35 * t.r), a * (.4 + .6 * fog)); }`,
  });
  const im = new THREE.InstancedMesh(g, mat, max); im.frustumCulled = false; im.count = 0; scene.add(im);
  const parts = []; const M = new THREE.Matrix4(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), Pp = V3();
  return {
    add(p) { parts.push({ s0: p.s0, pos: p.pos.clone(), vel: p.vel.clone(), size0: p.size0 ?? .3, size1: p.size1 ?? 1.6, life: p.life ?? 1.1, a0: p.a0 ?? .5, rot: p.rot ?? 0, rs: p.rs ?? 0, drag: p.drag ?? 2.2, up: p.up ?? .3 }) },
    get n() { return parts.length },
    update(s) {
      let n = 0;
      for (const p of parts) {
        const t = s - p.s0; if (t < 0 || t > p.life || n >= max) continue; const u = t / p.life, k = (1 - Math.exp(-p.drag * t)) / p.drag;
        Pp.copy(p.pos).addScaledVector(p.vel, k); Pp.y += p.up * t * (1 - u * .5);
        const sz = lerp(p.size0, p.size1, Math.sqrt(u)); S.set(sz, sz, sz); if (p.life < 10 && Pp.y < sz * .42) Pp.y = sz * .42;
        const a = p.a0 * Math.min(1, t / .06) * Math.pow(1 - u, 1.4);
        M.compose(Pp, Q, S); im.setMatrixAt(n, M); data[n * 4] = a; data[n * 4 + 1] = p.rot + p.rs * t; n++;
      }
      im.count = n; im.instanceMatrix.needsUpdate = true; g.attributes.aData.needsUpdate = true;
    },
    mat,
  };
}

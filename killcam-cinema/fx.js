// Effekte: Partikel (Staub, Funken), Konfetti, Mündungsfeuer, Leuchtspur – alle rein zeitabhängig (analytisch)
import * as THREE from 'three';

const rnd = seed => { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 };

const vs = `attribute float size; attribute float alpha; attribute vec3 col; varying float vA; varying vec3 vC; uniform float scale;
void main(){ vA=alpha; vC=col; vec4 mv=modelViewMatrix*vec4(position,1.); vA*=smoothstep(.5,2.5,-mv.z); gl_PointSize=size*scale/max(-mv.z,.05); gl_Position=projectionMatrix*mv; }`;
const fs = `uniform sampler2D map; uniform float fogD; varying float vA; varying vec3 vC;
void main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vC*t.rgb, t.a*vA); if(gl_FragColor.a<.003) discard; }`;

export class Points {
  constructor(max, tex, additive) {
    this.max = max; this.n = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.size = new Float32Array(max); this.alpha = new Float32Array(max); this.col = new Float32Array(max * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('size', new THREE.BufferAttribute(this.size, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1)); g.setAttribute('col', new THREE.BufferAttribute(this.col, 3));
    this.mat = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { map: { value: tex }, scale: { value: 1000 }, fogD: { value: 0 } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.mesh = new THREE.Points(g, this.mat); this.mesh.frustumCulled = false; this.geo = g;
  }
  begin() { this.n = 0 }
  push(x, y, z, size, alpha, r, g, b) { const i = this.n++; if (i >= this.max) { this.n = this.max; return } this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.size[i] = size; this.alpha[i] = alpha; this.col[i * 3] = r; this.col[i * 3 + 1] = g; this.col[i * 3 + 2] = b }
  end(scale) {
    for (let i = this.n; i < this.max; i++) this.alpha[i] = 0;
    this.mat.uniforms.scale.value = scale;
    ['position', 'size', 'alpha', 'col'].forEach(k => this.geo.attributes[k].needsUpdate = true);
    this.geo.setDrawRange(0, Math.max(this.n, 1));
  }
}

// Ereignis-Partikelwolke: wird beim Start (Weltzeit τ=0) erzeugt; Position = p0 + v τ + g τ²/2
export function burst(seed, n, o) {
  const R = rnd(seed), a = [];
  for (let i = 0; i < n; i++) {
    const th = R() * 6.283, ph = Math.acos(2 * R() - 1), sp = o.speed * (.3 + R() * .7);
    const dir = o.dir ? new THREE.Vector3(o.dir[0] + (R() - .5) * o.spread, o.dir[1] + (R() - .5) * o.spread, o.dir[2] + (R() - .5) * o.spread).normalize() : new THREE.Vector3(Math.sin(ph) * Math.cos(th), Math.abs(Math.cos(ph)) * (o.up || 1), Math.sin(ph) * Math.sin(th));
    a.push({ v: dir.multiplyScalar(sp), life: o.life * (.5 + R() * .7), s0: o.size * (.5 + R()), grow: o.grow || 0, drag: o.drag ?? 2.5, g: o.g ?? -3 });
  }
  return a;
}
export function drawBurst(P, ps, p0, tau, o) {
  if (tau < 0) return;
  for (const q of ps) {
    if (tau > q.life) continue; const k = tau / q.life;
    // Luftwiderstand: v(τ)=v e^{-dτ}; x=v(1-e^{-dτ})/d
    const e = q.drag > 0 ? (1 - Math.exp(-q.drag * tau)) / q.drag : tau;
    const x = p0.x + q.v.x * e, y = p0.y + q.v.y * e + .5 * q.g * tau * tau, z = p0.z + q.v.z * e;
    const al = o.alpha * (1 - k) * Math.min(1, tau * 30);
    P.push(x, Math.max(y, .02), z, q.s0 * (1 + q.grow * k), al, o.col[0], o.col[1], o.col[2]);
  }
}

// Konfetti als InstancedMesh
export class Confetti {
  constructor(n, seed = 9) {
    this.n = n; const R = rnd(seed);
    const g = new THREE.PlaneGeometry(.06, .035);
    this.mat = new THREE.MeshStandardMaterial({ roughness: .5, metalness: .1, side: THREE.DoubleSide, vertexColors: false });
    this.mesh = new THREE.InstancedMesh(g, this.mat, n); this.mesh.frustumCulled = false; this.mesh.castShadow = false;
    const cols = [0xff3b5c, 0xffd23f, 0x3bceac, 0x3b8bff, 0xffffff, 0xff8c1a, 0xb04bff];
    this.p = []; for (let i = 0; i < n; i++) { this.mesh.setColorAt(i, new THREE.Color(cols[(R() * cols.length) | 0])); this.p.push({ v: new THREE.Vector3((R() - .5) * 6, 2 + R() * 7, (R() - .5) * 6), r: new THREE.Vector3(R() * 6, R() * 6, R() * 6), w: new THREE.Vector3((R() - .5) * 14, (R() - .5) * 14, (R() - .5) * 14), fl: 1.5 + R() * 2.5, ph: R() * 6.28, delay: R() * .25 }) }
    this.o = new THREE.Object3D(); this.mesh.visible = false;
  }
  update(p0, tau, sprayUp = 1, spread = 1) {
    this.mesh.visible = tau >= 0; if (tau < 0) return;
    const o = this.o;
    for (let i = 0; i < this.n; i++) {
      const q = this.p[i], t = Math.max(0, tau - q.delay); const drag = 1.6, e = (1 - Math.exp(-drag * t)) / drag;
      // sinkt mit Endgeschwindigkeit, flattert seitlich
      const g = -2.2, vt = -1.1 - .3 * Math.sin(q.ph);
      let y = p0.y + q.v.y * sprayUp * e + (t > 0 ? vt * Math.max(0, t - .5) : 0) + .5 * g * Math.min(t, .5) * Math.min(t, .5);
      const x = p0.x + q.v.x * spread * e + Math.sin(t * q.fl + q.ph) * .25 * Math.min(1, t), z = p0.z + q.v.z * spread * e + Math.cos(t * q.fl * .8 + q.ph) * .25 * Math.min(1, t);
      y = Math.max(y, .03 + (i % 5) * .002);
      o.position.set(x, y, z); o.rotation.set(q.r.x + q.w.x * t * (y > .05 ? 1 : 0), q.r.y + q.w.y * t * (y > .05 ? 1 : 0), q.r.z + q.w.z * t * (y > .05 ? 1 : 0)); o.scale.setScalar(1.6); o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

export function flashTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.translate(128, 128);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(.18, 'rgba(255,214,120,.95)'); g.addColorStop(.5, 'rgba(255,140,40,.35)'); g.addColorStop(1, 'rgba(255,100,20,0)'); x.fillStyle = g; x.fillRect(-128, -128, 256, 256);
  x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgba(255,230,160,.9)';
  for (let i = 0; i < 7; i++) { x.save(); x.rotate(i * Math.PI * 2 / 7 + .2); x.beginPath(); x.moveTo(0, -4); x.lineTo(124 - (i % 2) * 36, 0); x.lineTo(0, 4); x.closePath(); x.fill(); x.restore() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function sparkTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(.25, 'rgba(255,190,90,.8)'); g.addColorStop(1, 'rgba(255,120,30,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

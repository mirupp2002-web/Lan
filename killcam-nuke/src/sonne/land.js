// Landschaft: Wiesenkuppe, Tal mit See, Berge, Burg, Dorf, Leuchtturm, Boote, ferne Bäume, Himmel
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V3, cl, lerp, sstep, rng } from '../util.js';
import { U, NOISE, SKY, LIGHT, SHADOW, shared } from './glsl.js';

const fr = x => x - Math.floor(x), h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) };
export const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v) };
export const fbm = (x, y, o = 5) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y); [x, y] = [(x * .8 - y * .6) * 2.03 + 7.1, (x * .6 + y * .8) * 2.03 + 3.7]; a *= .5 } return s };
const ridge = (x, y) => { let a = .5, s = 0, w = 1; for (let i = 0; i < 6; i++) { let n = 1 - Math.abs(vn(x, y) * 2 - 1); n *= n * w; w = cl(n * 1.6); s += a * n; [x, y] = [(x * .8 - y * .6) * 2.07 + 5.3, (x * .6 + y * .8) * 2.07 + 1.9]; a *= .5 } return s };
export const WATER = -24, CASTLE = [150, 330], VILLAGE = [-120, 215];   // +x liegt im Bild links (Blick nach +z)
// Geländehöhe
export function H(x, z) {
  const r = Math.hypot(x, z);
  let h = (fbm(x * .06 + 3, z * .06, 3) - .45) * .9 * sstep(2.5, 14, r) + (vn(x * .5, z * .5) - .5) * .05;
  h -= 30 * sstep(5, 92, z + Math.abs(x) * .10 - 1);                        // Hang ins Tal
  h += 9 * sstep(-14, -90, z) + (fbm(x * .02, z * .02, 3) - .4) * 14 * sstep(-30, -120, z);
  if (z > 40 || Math.abs(x) > 60) { // Ufer links und rechts
    const side = sstep(26, 120, Math.abs(x) - (z - 120) * .10 + (fbm(z * .012, x * .012 + 9, 3) - .45) * 90);
    h += side * (8 + fbm(x * .012, z * .012 + 4, 5) * 30) * sstep(40, 150, r) * sstep(1500, 500, z);
  }
  { const d = Math.hypot(x - CASTLE[0], z - CASTLE[1]); if (d < 160) { const crag = sstep(95, 34, d + (fbm(x * .05, z * .05, 4) - .45) * 50); h = lerp(h, 46 + (fbm(x * .11, z * .11, 4) - .5) * 9 * sstep(20, 40, d), crag) } }
  { const d = Math.hypot(x - VILLAGE[0], z - VILLAGE[1]); if (d < 100) h = lerp(h, -14 + (d < 60 ? (60 - d) * .13 : 0), sstep(95, 50, d)) }
  const ang = Math.abs(Math.atan2(x, z)); // Berge überall außer im Fenster Richtung Sonne
  const mt = sstep(420, 1250, r) * sstep(.16, .52, ang + (vn(x * .003, z * .003) - .5) * .12);
  if (mt > 0) h += mt * (ridge(x * .0021 + 2.2, z * .0021 + 5) * 620 + fbm(x * .004, z * .004, 3) * 130 - 40);
  return h;
}
const litMat = (o) => new THREE.ShaderMaterial({
  uniforms: { ...shared('uT', 'uSun', 'uSunCol', 'uShMap', 'uShMat', 'uShJit') }, side: o.side || THREE.FrontSide,
  vertexShader: `varying vec3 vP, vN, vC; ${o.vdecl || ''}
  void main(){ vec3 p=position, n=normal; vC=${o.color ? 'color' : 'vec3(1.)'}; mat4 m=modelMatrix;
  #ifdef USE_INSTANCING
    m=modelMatrix*instanceMatrix; 
  #endif
  #ifdef USE_INSTANCING_COLOR
    vC*=instanceColor;
  #endif
  vec4 w=m*vec4(p,1.); vP=w.xyz; vN=normalize(mat3(m)*n); gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `#define FILL smoothstep(40.,160.,length(vP.xz))
    varying vec3 vP, vN, vC; ${NOISE}${SKY}${LIGHT}${SHADOW}
  void main(){ vec3 N=normalize(vN), V=normalize(vP-cameraPosition); vec3 al=vC; float sh=1., tr=0., em=0.; ${o.frag}
  float nl=max(dot(N,uSun),0.); vec3 c=al*(ambient(N)+vec3(1.15,.52,.26)*pow(max(dot(N,vec3(-.62,.42,-.66)),0.),1.3)*FILL+uSunCol*(nl*sh+tr)*.62)+em*vec3(1.7,.80,.24); gl_FragColor=vec4(c,1.); }`,
  vertexColors: !!o.color,
});

export function buildLand(scene) {
  // Himmel
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: shared('uT', 'uSun', 'uSunCol'),
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }',
    fragmentShader: `varying vec3 vD; ${NOISE}${SKY} void main(){ gl_FragColor=vec4(sky(normalize(vD),1.),1.); }` }));
  sky.frustumCulled = false; sky.renderOrder = 5; scene.add(sky);
  // Gelände (Polargitter, außen gröber)
  const NA = 840, NR = 300, P = new Float32Array((NA + 1) * (NR + 1) * 3), idx = [];
  for (let j = 0, k = 0; j <= NR; j++) { const r = .3 * Math.pow(2600 / .3, j / NR) * (j ? 1 : 0); for (let i = 0; i <= NA; i++) { const a = i / NA * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r; P[k++] = x; P[k++] = H(x, z); P[k++] = z } }
  for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; idx.push(a, b, a + 1, a + 1, b, b + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals();
  const terr = new THREE.Mesh(g, litMat({ frag: `
    float d=length(vP-cameraPosition); float n1=fbm(vP.xz*.09), n2=fbm(vP.xz*1.7);
    vec3 b=vec3(fbm3(vP.xz*.045+vP.y*.03),0.,fbm3(vP.zx*.045+9.+vP.y*.03))-.44; b.y=0.; N=normalize(N+b*smoothstep(60.,400.,d)*1.1);
    vec3 grass=mix(vec3(.070,.085,.022),vec3(.17,.155,.045),n1); grass=mix(grass,vec3(.24,.17,.06),smoothstep(.55,.8,fbm(vP.xz*.021))*.6);
    vec3 rock=mix(vec3(.23,.19,.17),vec3(.42,.34,.29),fbm(vec2(vP.x+vP.z,vP.y*2.4)*.035)); float st=smoothstep(.80,.62,N.y+(n1-.5)*.18);
    float hi=smoothstep(90.,190.,vP.y+(n1-.5)*90.); al=mix(grass,rock,max(st,hi*.8)); al=mix(al,vec3(.80,.70,.68),smoothstep(290.,400.,vP.y+(n1-.5)*160.)*smoothstep(.5,.75,N.y));
    al=mix(al,vec3(.42,.33,.20),smoothstep(-22.4,-23.6,vP.y)*step(40.,vP.z));
    float path=smoothstep(1.05,.55,abs(vP.x+sin(vP.z*.5)*.12)+(n2-.5)*.5)*smoothstep(4.,.5,vP.z)*step(d,60.); al=mix(al,vec3(.20,.135,.075)*(.6+.8*n2),path*.85);
    if(d<60.){ al*=.45+.4*n2; sh=sunVis(vP+vec3(0.,.02,0.))*(.30+.5*path); tr=.02; }
    float bl=smoothstep(.62,.72,vn(vP.xz*1.3))*smoothstep(25.,60.,d)*smoothstep(260.,120.,d)*step(-20.,vP.y); al=mix(al,mix(vec3(.55,.10,.06),vec3(.42,.20,.50),step(.5,vn(vP.xz*.11))),bl*.55);
    tr+=(1.-max(st,hi))*.05*pow(max(dot(V,uSun),0.),2.);` }));
  scene.add(terr);
  // Wasser mit Himmelsspiegelung und Glitzerbahn
  const water = new THREE.Mesh(new THREE.CircleGeometry(4400, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: shared('uT', 'uSun', 'uSunCol'),
    vertexShader: 'varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: `varying vec3 vP; ${NOISE}${SKY} void main(){ vec3 V=normalize(vP-cameraPosition); float d=length(vP-cameraPosition); float k=1./(1.+d*.0035);
      vec2 p=vP.xz*vec2(.16,.42); float e=.35; float t=uT*.55; 
      float a=fbm3(p+vec2(t*.3,-t)), bx=fbm3(p+vec2(e+t*.3,-t)), bz=fbm3(p+vec2(t*.3,e-t)); vec2 g=vec2(bx-a,bz-a)/e; float fine=vn(vP.xz*vec2(1.1,2.6)+vec2(0.,-uT*1.8))-.5;
      vec3 N=normalize(vec3(-g.x*.10,1.,-g.y*.16-fine*.05*k)); vec3 R=reflect(V,N); R.y=abs(R.y)+.004; R=normalize(R);
      float f=.03+.97*pow(1.-max(dot(-V,N),0.),5.); vec3 c=mix(vec3(.030,.050,.062),sky(R,0.)*.82,clamp(f*1.05+.12,0.,1.));
      vec3 R2=normalize(reflect(V,normalize(vec3(-g.x*.20,1.,-g.y*.30-fine*.16)))); float s=pow(max(dot(R2,uSun),0.),260.); c+=vec3(9.,4.0,1.3)*s; gl_FragColor=vec4(min(c,vec3(14.)),1.); }` }));
  water.position.y = WATER; scene.add(water);

  // Gebäude
  const R = rng(77), parts = [];
  const add = (geo, col, x, y, z, ry = 0) => { const q = geo.index ? geo.toNonIndexed() : geo; q.deleteAttribute('uv'); q.rotateY(ry); q.translate(x, y, z); const n = q.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(col, i * 3); q.setAttribute('color', new THREE.BufferAttribute(c, 3)); parts.push(q) };
  const stone = () => { const k = .85 + R() * .3; return [.62 * k, .52 * k, .42 * k] }, slate = [.13, .16, .27], WIN = [9, 9, 9];
  const tower = (x, y, z, r, h, roof = 1.9) => { add(new THREE.CylinderGeometry(r * .94, r * 1.08, h, 16), stone(), x, y + h / 2, z); add(new THREE.CylinderGeometry(r * 1.2, r * 1.0, r * .5, 16), stone(), x, y + h, z); add(new THREE.ConeGeometry(r * 1.32, r * 2.1 * roof, 16), slate, x, y + h + r * (.25 + 1.05 * roof), z);
    for (let i = 0; i < 4; i++) { const a = Math.PI + (R() - .5) * 2.6; add(new THREE.BoxGeometry(r * .2, r * .5, r * .2), WIN, x + Math.sin(a) * r * 1.0, y + h * (.3 + R() * .6), z + Math.cos(a) * r * 1.0, a) } };
  { const [cx, cz] = CASTLE, b = 40; const T = (dx, dz, r, h, k) => tower(cx + dx, b, cz + dz, r, h, k);
    T(0, 6, 7, 58, 2.4); T(-13, 2, 4.6, 44, 2.2); T(12, 4, 5, 39, 2.2); T(-22, -8, 4.4, 27); T(23, -6, 4.4, 29); T(-8, -16, 3.6, 25); T(9, -17, 3.6, 24); T(-30, 6, 3.8, 21); T(31, 7, 3.8, 22); T(4, 18, 4, 46, 2.4); T(-18, 14, 3.4, 34); T(18, 15, 3.4, 33);
    for (const [x0, z0, x1, z1, h] of [[-22, -8, -8, -16, 17], [-8, -16, 9, -17, 19], [9, -17, 23, -6, 17], [-30, 6, -22, -8, 14], [23, -6, 31, 7, 14], [-14, 0, 14, 0, 30]]) { const L = Math.hypot(x1 - x0, z1 - z0); add(new THREE.BoxGeometry(L, h, 3.4), stone(), cx + (x0 + x1) / 2, b + h / 2, cz + (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0)); for (let i = 0; i < L / 2.4; i++) { const u = (i + .5) / (L / 2.4); add(new THREE.BoxGeometry(1.1, 1.5, 3.6), stone(), cx + lerp(x0, x1, u), b + h + .7, cz + lerp(z0, z1, u), -Math.atan2(z1 - z0, x1 - x0)) } }
    for (let i = 0; i < 26; i++) add(new THREE.BoxGeometry(.7, 1.6, .7), WIN, cx - 13 + R() * 26, b + 5 + R() * 22, cz - 1.75); }
  const house = (x, z, s, ry) => { const y = H(x, z) - .6, w = 6 * s, d = 8.5 * s, h = 4.6 * s; const wall = R() < .6 ? [.78, .68, .54] : [.62, .44, .30]; add(new THREE.BoxGeometry(w, h, d), wall, x, y + h / 2, z, ry);
    const sh = new THREE.Shape([new THREE.Vector2(-w * .62, 0), new THREE.Vector2(w * .62, 0), new THREE.Vector2(0, w * .72)]); const roof = new THREE.ExtrudeGeometry(sh, { depth: d * 1.12, bevelEnabled: false }); roof.translate(0, h, -d * .56); const k = .8 + R() * .5; add(roof, [.36 * k, .13 * k, .075 * k], x, y, z, ry); add(new THREE.BoxGeometry(.9 * s, 3 * s, .9 * s), [.4, .3, .25], x + Math.cos(ry) * w * .25, y + h + w * .55, z - Math.sin(ry) * w * .25);
    for (const sx of [-1, 1]) for (const zz of [-.25, .2]) if (R() < .7) { const p = V3(sx * (w / 2 + .04), h * .5, d * zz).applyAxisAngle(V3(0, 1, 0), ry); add(new THREE.BoxGeometry(.12, 1.3 * s, 1 * s), WIN, x + p.x, y + p.y, z + p.z, ry) } for (const q of [-.22, .22]) { const p = V3(w * q, h * .5, -d / 2 - .04).applyAxisAngle(V3(0, 1, 0), ry); add(new THREE.BoxGeometry(1 * s, 1.3 * s, .12), WIN, x + p.x, y + p.y, z + p.z, ry) } };
  const placed = []; for (let i = 0; i < 600 && placed.length < 46; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 58, x = VILLAGE[0] + Math.sin(a) * r, z = VILLAGE[1] + Math.cos(a) * r; if (placed.some(p => Math.hypot(p[0] - x, p[1] - z) < 9.5) || r < 9) continue; placed.push([x, z]); house(x, z, .8 + R() * .45, R() < .5 ? R() * .5 : 1.57 + R() * .5) }
  { const [vx, vz] = VILLAGE, y = H(vx, vz); add(new THREE.BoxGeometry(9, 8, 16), [.80, .72, .6], vx, y + 4, vz + 6); const sh = new THREE.Shape([new THREE.Vector2(-5.4, 0), new THREE.Vector2(5.4, 0), new THREE.Vector2(0, 6.5)]); const rf = new THREE.ExtrudeGeometry(sh, { depth: 17, bevelEnabled: false }); rf.translate(0, 8, -2.5); add(rf, slate, vx, y, vz); add(new THREE.BoxGeometry(6, 19, 6), [.80, .72, .6], vx, y + 9.5, vz - 4); add(new THREE.ConeGeometry(4.9, 15, 4).rotateY(Math.PI / 4), slate, vx, y + 26.5, vz - 4); add(new THREE.BoxGeometry(1.4, 2.6, .3), WIN, vx, y + 14, vz - 7.1) }
  { const x = -62, z = 330, y = Math.max(WATER, H(x, z)) - 1; add(new THREE.ConeGeometry(20, 9, 14), [.33, .28, .25], x, y + 1, z); add(new THREE.CylinderGeometry(2.2, 3.4, 26, 18), [.85, .78, .7], x, y + 17, z); for (const q of [11, 19]) add(new THREE.CylinderGeometry(3.05 - q * .015, 3.2 - q * .015, 3.6, 18), [.6, .12, .08], x, y + q, z); add(new THREE.CylinderGeometry(1.9, 1.9, 3.2, 14), WIN, x, y + 31.4, z); add(new THREE.ConeGeometry(2.8, 3.2, 14), [.5, .1, .07], x, y + 34.4, z) }
  // Boote
  for (const [x, z, s] of [[34, 260, 1], [-26, 420, 1.5], [62, 520, 1.7], [-14, 640, 1.6]]) { const hull = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); hull.scale(1.5 * s, 1.7 * s, 5 * s); add(hull, [.22, .11, .06], x, WATER + 1.1 * s, z, 1.2); add(new THREE.CylinderGeometry(.12 * s, .16 * s, 13 * s, 6), [.2, .12, .07], x, WATER + 7 * s, z);
    for (const [w, h, o] of [[3.6, 9, 0], [-2.9, 7.4, 0]]) { const t = new THREE.BufferGeometry(); const a = [0, 1.6 * s, 0, w * s, 2.0 * s, .7 * s, 0, (1.6 + h) * s, 0]; t.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...a.slice(0, 3), ...a.slice(6), ...a.slice(3, 6)], 3)); t.computeVertexNormals(); add(t, [.92, .84, .72], x, WATER + .4 * s, z, .35) } }
  const bm = mergeGeometries(parts.map(p => { const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) o.setAttribute(k, p.attributes[k]); return o }));
  scene.add(new THREE.Mesh(bm, litMat({ color: true, frag: `if(vC.r>5.){ al=vec3(.1); em=1.; } else { al*=.8+.4*fbm3(vec2(vP.x+vP.z,vP.y)*.6); }` })));
  // Ferne Bäume (Laub und Nadel)
  const mk = (type) => { const ps = []; const R2 = rng(5 + type); if (type) { for (let i = 0; i < 4; i++) { const c = new THREE.ConeGeometry(1.5 - i * .32, 2.6, 9, 1); c.translate(0, 1.7 + i * 1.35, 0); ps.push(c) } } else for (let i = 0; i < 6; i++) { const s = new THREE.IcosahedronGeometry(1.05 + R2() * .5, 1); s.translate((R2() - .5) * 2, 2.3 + R2() * 1.8, (R2() - .5) * 2); ps.push(s.index ? s.toNonIndexed() : s) } const m = mergeGeometries(ps.map(p => p.index ? p.toNonIndexed() : p)); m.deleteAttribute('uv'); const p = m.attributes.position, n = m.attributes.normal; for (let i = 0; i < p.count; i++) { const f = 1 + (h2(Math.round(p.getX(i) * 50), Math.round(p.getY(i) * 50 + p.getZ(i) * 91)) - .5) * .22; p.setXYZ(i, p.getX(i) * f, p.getY(i), p.getZ(i) * f); const q = V3(p.getX(i), type ? .6 : p.getY(i) - 2.8, p.getZ(i)).normalize().lerp(V3(n.getX(i), n.getY(i), n.getZ(i)), .4).normalize(); n.setXYZ(i, q.x, q.y, q.z) } return m };
  const list = [[], []]; const M = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = V3(0, 1, 0);
  for (let i = 0; i < 60000 && list[0].length + list[1].length < 5200; i++) {
    const back = R() < .3, a = back ? Math.PI + (R() - .5) * 2.4 : (R() - .5) * 2.0, r = back ? 45 + R() * R() * 300 : 80 + Math.pow(R(), .8) * 620, x = Math.sin(a) * r, z = Math.cos(a) * r, y = H(x, z);
    if (y < WATER + 1.5 || y > 120 || vn(x * .022, z * .022) < .46 || Math.hypot(x - VILLAGE[0], z - VILLAGE[1]) < 60 && R() < .93) continue; if (Math.hypot(x - CASTLE[0], z - CASTLE[1]) < 40) continue;
    if (Math.abs(H(x + 3, z) - y) + Math.abs(H(x, z + 3) - y) > 5) continue;
    const ty = vn(x * .01 + 40, z * .01) > .5 ? 1 : 0; list[ty].push([x, y - .3, z, (ty ? 1.1 : 1.25) * (.8 + R() * .9), R() * 6.28, R()]);
  }
  list.forEach((L, ty) => { const m = new THREE.InstancedMesh(mk(ty), litMat({ frag: `al*=.7+.6*vn3(vP*1.6); tr=.16*pow(max(dot(V,uSun),0.),2.)*(1.-abs(dot(N,V)));` }), L.length); L.forEach((e, i) => { M.compose(V3(e[0], e[1], e[2]), q.setFromAxisAngle(UP, e[4]), V3(e[3], e[3] * (.9 + e[5] * .4), e[3])); m.setMatrixAt(i, M); const c = ty ? [.055, .085, .045] : e[5] > .9 ? [.52, .24, .27] : e[5] > .74 ? [.32, .19, .05] : [.12, .14, .04]; const k = .8 + fr(e[5] * 37) * .5; m.setColorAt(i, new THREE.Color(c[0] * k, c[1] * k, c[2] * k)) }); m.frustumCulled = false; scene.add(m) });
  return { sky, terr, water };
}

// Wiese: Gras und Blumen (instanziert, mit Wind und Gegenlicht), Blütenbäume, Pollen, Schmetterlinge, Vögel
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V3, cl, lerp, sm, sstep, rng } from '../util.js';
import { U, NOISE, SKY, LIGHT, SHADOW, shared } from './glsl.js';
import { H, vn } from './land.js';

const plantMat = (blade) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, vertexColors: true, uniforms: shared('uT', 'uSun', 'uSunCol', 'uShMap', 'uShMat', 'uShJit', 'uP1', 'uP2', 'uPR', 'uTint'),
  vertexShader: `attribute vec4 aPos; attribute vec4 aRnd; uniform float uT; uniform vec3 uP1, uP2; uniform float uPR; uniform vec3 uTint; varying vec3 vC, vN, vP; varying vec2 vH; ${NOISE}${SHADOW}
  void main(){ float c=cos(aRnd.x), s=sin(aRnd.x); vec3 p=position; float hh=p.y; vec3 n=normal;
    p.xz*=aPos.w${blade ? '*aRnd.z' : ''}; p.y*=aPos.w${blade ? '*aRnd.y' : ''}; 
    ${blade ? 'p.z+=aRnd.w*hh*hh*aPos.w; n=normalize(vec3(p.x*18.,.35,1.));' : ''}
    p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z); n=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);
    vec3 b=aPos.xyz; float k=p.y*p.y*${blade ? '3.2' : '1.1'};                                    // Wind: Böen laufen über die Wiese
    float gust=vn(b.xz*vec2(.22,.16)+vec2(-uT*.75,uT*.28)); float w=(gust-.32)*.62+.05*sin(uT*3.1+aRnd.x*9.+b.x*2.)+.03*sin(uT*5.3+aRnd.x*23.);
    p.xz+=vec2(.85,.35)*w*k; p.y-=abs(w)*k*.35;
    vec2 d1=b.xz-uP1.xz, d2=b.xz-uP2.xz; float r1=length(d1), r2=length(d2);                         // Halme weichen den beiden aus
    float q1=smoothstep(uPR+.16,uPR*.55,r1), q2=smoothstep(uPR+.16,uPR*.55,r2); p.y*=1.-.86*max(q1,q2); p.xz+=(d1/max(r1,.01)*q1+d2/max(r2,.01)*q2)*p.y*.9;
    vP=b+p; vN=n; vH=vec2(hh,aRnd.w); vC=color;
    ${blade ? `float hu=fract(aRnd.x*7.13), pt=vn(b.xz*.35); vec3 c1=mix(vec3(.075,.13,.022),vec3(.16,.19,.035),hu); c1=mix(c1,vec3(.34,.25,.09),smoothstep(.62,.95,fract(aRnd.x*3.7))*.8+smoothstep(.55,.8,pt)*.25); vC=c1*mix(.35,1.25,hh)*uTint;` : `if(color.r>1.5) vC=vec3(aRnd.y,aRnd.z,aRnd.w)*(color.r-1.5);`}
    vH.y=sunVis(vP+vec3(0.,.04,0.)); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  fragmentShader: `varying vec3 vC, vN, vP; varying vec2 vH; ${NOISE}${SKY}${LIGHT}
  void main(){ vec3 V=normalize(vP-cameraPosition), N=normalize(vN); if(dot(N,V)>0.) N=-N; float h=vH.x;
    float occ=mix(.10,1.,smoothstep(0.,.75,h)), sv=vH.y*smoothstep(.10,.80,h); float m=max(dot(V,uSun),0.);
    float dif=max(dot(N,uSun),0.)*.55+.10, thr=pow(m,3.)*1.05+.22*m+.05; vec3 tc=vC*vec3(1.25,1.12,.62);
    float spec=pow(max(dot(reflect(V,N),uSun),0.),18.)*.10;
    vec3 c=vC*ambient(normalize(N+vec3(0.,1.2,0.)))*occ*1.15+uSunCol*sv*(vC*dif+tc*thr${blade ? '*1.15' : ''}+spec*vec3(1.,.8,.5)); gl_FragColor=vec4(c,1.); }`,
});
function inst(geo, mat, pos, rnd) { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(pos), 4)); g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(new Float32Array(rnd), 4)); g.instanceCount = pos.length / 4; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m }
function blade(seg, w) { const P = [], C = [], N = [], I = []; for (let i = 0; i <= seg; i++) { const v = i / seg, hw = w * (1 - v * v * .92) * .5; if (i < seg) { P.push(-hw, v, 0, hw, v, 0) } else P.push(0, v, 0) } const n = P.length / 3; for (let i = 0; i < n; i++) { C.push(1, 1, 1); N.push(0, 0, 1) } for (let i = 0; i < seg; i++) { const a = i * 2; if (i < seg - 1) I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else I.push(a, a + 1, a + 2) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g }
const pathX = z => -Math.sin(z * .5) * .12;
const pathW = (x, z) => sstep(.55, 1.25, Math.abs(x - pathX(z)) + sstep(.2, 2.2, z) * 2);

// ---- Blumen-Geometrien (Farbe > 1.5 = Blütenfarbe der Instanz, Helligkeit = Wert - 1.5) ----
function flower(kind) {
  const P = [], N = [], C = []; const tri = (a, b, c, col, n) => { const nn = n || V3().crossVectors(V3(...b).sub(V3(...a)), V3(...c).sub(V3(...a))).normalize(); for (const v of [a, b, c]) { P.push(...v); N.push(nn.x, nn.y, nn.z); C.push(...col) } }; const quad = (a, b, c, d, col, n) => { tri(a, b, c, col, n); tri(a, c, d, col, n) };
  const stem = [.09, .16, .035], top = kind === 'lup' ? .55 : .93;
  for (const [dx, dz] of [[.006, 0], [0, .006]]) quad([-dx, 0, -dz], [dx, 0, dz], [dx, top, dz], [-dx, top, -dz], stem);
  for (let i = 0; i < 3; i++) { const a = i * 2.2 + .5, l = .22, y = .1 + i * .13; const c = Math.cos(a), s = Math.sin(a); quad([0, y, 0], [c * l * .5 - s * .022, y + .11, s * l * .5 + c * .022], [c * l, y + .13, s * l], [c * l * .5 + s * .022, y + .11, s * l * .5 - c * .022], stem) }
  const f = k => [1.5 + k, 0, 0], ring = (n, r0, r1, y0, y1, w, k0, k1, off = 0, cup = 0) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + off, c = Math.cos(a), s = Math.sin(a), pt = (r, y, u) => [c * r - s * u, y, s * r + c * u]; const rm = (r0 + r1) / 2, ym = (y0 + y1) / 2 - cup; const A = pt(r0, y0, -w * .25), B = pt(rm, ym, -w), D = pt(r1, y1, -w * .62), E = pt(r1 * 1.05, y1, w * .62), F = pt(rm, ym, w), G = pt(r0, y0, w * .25); quad(A, B, F, G, f(k0)); quad(B, D, E, F, f(k1)) } };
  if (kind === 'poppy') { ring(4, .004, .085, .90, .985, .062, .7, 1.05, 0, .02); ring(4, .004, .07, .905, 1.0, .055, .6, 1.0, .78, .015); ring(6, .002, .016, .93, .955, .008, -1.45, -1.45) }
  if (kind === 'daisy') { ring(12, .016, .058, .945, .96, .010, .9, 1.05); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, b = (i + 1) / 7 * 6.283; tri([0, .965, 0], [Math.cos(b) * .02, .95, Math.sin(b) * .02], [Math.cos(a) * .02, .95, Math.sin(a) * .02], [.75, .45, .04]) } }
  if (kind === 'corn') { ring(9, .006, .05, .93, .975, .017, .55, 1.1, 0, .012); ring(6, .004, .028, .94, .985, .012, .4, .7, .4) }
  if (kind === 'lup') { for (let j = 0; j < 13; j++) { const v = j / 12, y = .40 + v * .60, r = lerp(.050, .010, v * v); const n = j > 10 ? 3 : 6; ring(n, .004, r, y - .012, y + .004, lerp(.020, .007, v), .55 + v * .3, 1.0 + v * .25, j * 1.1, .006) } }
  if (kind === 'seed') { ring(7, .002, .009, .4, .94, .003, .5, .9); for (let j = 0; j < 9; j++) ring(3, .002, .016, .68 + j * .034, .71 + j * .034, .005, .7, 1.1, j * .9) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}

// o: clear(x, z) = Fläche ohne Gras und Blumen, autumn = Herbstfarben, extra = false blendet die Begleit-Schmetterlinge aus
export function buildMeadow(scene, quality = 1, o = {}) {
  const R = rng(4242), mb = plantMat(true), mf = plantMat(false);
  // Gras in drei Ringen: nah dicht und fein, fern spärlich und breit
  const band = (n, xr, z0, z1, seg, w, hs, skip) => { const pos = [], rnd = []; n = Math.round(n * quality);
    for (let i = 0; i < n; i++) { const x = (R() * 2 - 1) * xr, z = lerp(z0, z1, R()); if (skip && skip(x, z)) continue; if (o.clear && o.clear(x, z)) continue; const pw = pathW(x, z); if (pw < .02 && R() < .75) continue; const tuft = vn(x * 1.4 + 20, z * 1.4), h = hs * (.55 + .6 * R()) * (.7 + .65 * tuft) * lerp(.20, 1, pw); pos.push(x, H(x, z) - .01, z, 1); rnd.push(R() * 6.283, h, w * (.7 + R() * .7), (R() - .2) * .16 * (.4 + pw)) }
    scene.add(inst(blade(seg, 1), mb, pos, rnd)) };
  const inN = (x, z) => Math.abs(x) < 7 && z > -15 && z < 9, inM = (x, z) => Math.abs(x) < 24 && z > -30 && z < 30;
  band(150000, 7, -15, 9, 4, .0085, .34); band(130000, 24, -30, 30, 3, .020, .40, inN); band(130000, 85, -80, 110, 2, .055, .50, inM);
  // Blumen in Flecken je Art
  const put = (kind, n, xr, z0, z1, h, cols, cl_, big = 1, skip) => { const pos = [], rnd = []; n = Math.round(n * quality); let guard = 0; const off = kind.length * 13.7 + kind.charCodeAt(0);
    while (pos.length / 4 < n && guard++ < n * 40) { const x = (R() * 2 - 1) * xr, z = lerp(z0, z1, R()); if (skip && skip(x, z)) continue; if (o.clear && o.clear(x, z)) continue; const p = vn(x * cl_ + off, z * cl_ + off * 2); if (p < .56 && R() > .05) continue; if (pathW(x, z) < .8) continue; if (z < -5 && Math.abs(x - lerp(-1.75, -.85, (z + 12.8) / 5.5)) < .55 && (kind === 'lup' || kind === 'poppy' || R() < .7)) continue; if (z > -.6 && z < 3.2 && Math.abs(x) < 1.0) continue; const c = cols[Math.floor(R() * cols.length)], k = .8 + R() * .4; pos.push(x, H(x, z) - .01, z, h * (.7 + R() * .55) * big); rnd.push(R() * 6.283, c[0] * k, c[1] * k, c[2] * k) }
    scene.add(inst(flower(kind), mf, pos, rnd)) };
  const RED = [[.78, .055, .02], [.85, .10, .03], [.70, .04, .03]], WHITE = [[.85, .82, .74]], BLUE = [[.10, .16, .62], [.16, .14, .60]], LUP = [[.36, .12, .60], [.24, .13, .58], [.62, .20, .48], [.46, .16, .62]], SEED = [[.50, .36, .17], [.42, .28, .15]], PINK = [[.80, .28, .40], [.85, .45, .50]];
  put('poppy', 620, 7, -15, 8, .50, RED, .34); put('daisy', 1300, 7, -15, 8, .40, WHITE, .5); put('corn', 520, 7, -15, 8, .46, BLUE, .6); put('lup', 420, 7, -15, 8, .66, LUP, .28); put('seed', 2600, 7, -15, 9, .56, SEED, .8); put('daisy', 420, 7, -15, 8, .44, PINK, .7);
  put('poppy', 1700, 26, -34, 32, .56, RED, .16, 1.35, inN); put('daisy', 2000, 26, -34, 32, .46, WHITE, .2, 1.5, inN); put('lup', 1500, 26, -34, 32, .74, LUP, .14, 1.2, inN); put('seed', 2600, 26, -34, 32, .62, SEED, .3, 1.2, inN);
  put('poppy', 1500, 80, -75, 90, .7, RED, .06, 2.4, inM); put('lup', 1500, 80, -75, 90, .9, LUP, .05, 2.0, inM);

  // ---- Bäume mit Blüten- oder Blätterwolken ----
  const leafT = (() => { const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); const r = rng(9); for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * S * .36, px = S / 2 + Math.cos(a) * d, py = S / 2 + Math.sin(a) * d, k = 150 + r() * 105; x.fillStyle = `rgb(${k},${k},${k})`; for (let j = 0; j < 5; j++) { x.save(); x.translate(px, py); x.rotate(j * 1.257 + a); x.beginPath(); x.ellipse(0, -11, 8, 13, 0, 0, 7); x.fill(); x.restore() } } const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.anisotropy = 4; return t })();
  const barkM = new THREE.ShaderMaterial({ uniforms: shared('uT', 'uSun', 'uSunCol'), vertexShader: 'varying vec3 vP,vN; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }', fragmentShader: `varying vec3 vP,vN; ${NOISE}${SKY}${LIGHT} void main(){ vec3 N=normalize(vN); float n=vn3(vP*vec3(9.,2.2,9.)); vec3 al=mix(vec3(.055,.036,.028),vec3(.20,.13,.095),n); N=normalize(N+(n-.5)*.5); gl_FragColor=vec4(al*(ambient(N)+uSunCol*max(dot(N,uSun),0.)*.7),1.); }` });
  const leafM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...shared('uT', 'uSun', 'uSunCol'), uTex: { value: leafT } },
    vertexShader: `attribute vec4 aPos; attribute vec4 aRnd; attribute vec3 aCol; attribute vec4 aC; uniform float uT; varying vec2 vU; varying vec3 vC,vN,vP; varying float vD; ${NOISE}
    void main(){ vec3 a=normalize(aRnd.xyz-.5+1e-3), b=normalize(cross(a,vec3(.3,1.,.2))), c=cross(a,b); vec3 q=(b*position.x+c*position.y)*aPos.w; float w=vn(aPos.xz*.3+vec2(-uT*.7,uT*.2))-.4; q+=vec3(.16,.02,.06)*w+.025*sin(uT*4.+aRnd.w*40.);
      vP=aPos.xyz+q; vec3 o=aPos.xyz-aC.xyz; vD=length(o)/aC.w; vN=normalize(o+a*.25*aC.w); vU=position.xy+.5; vC=aCol; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: `uniform sampler2D uTex; varying vec2 vU; varying vec3 vC,vN,vP; varying float vD; ${NOISE}${SKY}${LIGHT} void main(){ vec4 t=texture2D(uTex,vU); if(t.a<.45) discard; vec3 N=normalize(vN), V=normalize(vP-cameraPosition); float ao=mix(.28,1.,smoothstep(.35,1.,vD)); float m=max(dot(V,uSun),0.); vec3 al=vC*t.r*1.1; float nl=dot(N,uSun)*.5+.5;
      vec3 c=al*(ambient(N)*1.1*ao+uSunCol*(nl*nl*.52*ao+(.10+.85*m*m*m)*smoothstep(.45,1.05,vD)*.75)); gl_FragColor=vec4(c,1.); }` });
  const barks = [], lp = [], lr = [], lc = [], lo = [];
  const tree = (x, z, s, cols, seed) => { const r = rng(seed), y0 = H(x, z) - .2, tips = [];
    const br = (p, d, L, rad, dep) => { const n = 4; const pts = [p.clone()]; let dd = d.clone(); for (let i = 0; i < n; i++) { dd.add(V3((r() - .5) * .35, (r() - .3) * .22, (r() - .5) * .35)).normalize(); pts.push(pts[i].clone().addScaledVector(dd, L / n)) } const cv = new THREE.CatmullRomCurve3(pts), tg = new THREE.TubeGeometry(cv, 6, rad, 8); const pa = tg.attributes.position; for (let i = 0; i < pa.count; i++) { const u = Math.floor(i / 9) / 6, c = cv.getPointAt(u), k = lerp(1, .58, u) * (dep === 0 && u < .1 ? 1.45 : 1); pa.setXYZ(i, c.x + (pa.getX(i) - c.x) * k, c.y + (pa.getY(i) - c.y) * k, c.z + (pa.getZ(i) - c.z) * k) } barks.push(tg);
      const e = pts[n]; if (dep >= 3) { tips.push(e); return } if (dep >= 1) tips.push(e.clone().lerp(p, .3)); const k = dep === 0 ? 5 : 3; for (let i = 0; i < k; i++) { const a = (i + r() * .6) / k * 6.283; const nd = dd.clone().multiplyScalar(.55).add(V3(Math.cos(a) * .95, .25 + r() * .35, Math.sin(a) * .95)).normalize(); br(e.clone().lerp(pts[n - 1], r() * .6), nd, L * (.60 + r() * .22), rad * .55, dep + 1) } };
    br(V3(x, y0, z), V3((r() - .5) * .25, 1, (r() - .5) * .2).normalize(), 2.3 * s, .24 * s, 0);
    const c = tips.reduce((a, b) => a.add(b), V3()).multiplyScalar(1 / tips.length); let rad = 0; tips.forEach(t => rad = Math.max(rad, t.distanceTo(c)));
    for (const t of tips) for (let i = 0; i < 20; i++) { const o = V3(r() - .5, (r() - .5) * .75, r() - .5).multiplyScalar(1.5 * s); const p = t.clone().add(o); lp.push(p.x, p.y, p.z, (.34 + r() * .26) * s); lr.push(r(), r(), r(), r()); const cc = cols[Math.floor(r() * cols.length)], k = .8 + r() * .4; lc.push(cc[0] * k, cc[1] * k, cc[2] * k); lo.push(c.x, c.y, c.z, rad * 1.02 + .3 * s) } };
  const BLOS = [[.80, .36, .42], [.86, .48, .50], [.72, .26, .36], [.88, .60, .58]], GRN = [[.13, .19, .045], [.18, .22, .05], [.24, .23, .06]], GOLD = [[.52, .27, .06], [.60, .36, .09], [.42, .20, .05]];
  if (o.autumn) { const A = [[.62, .20, .05], [.70, .34, .06], [.55, .12, .04], [.72, .46, .10]]; BLOS.splice(0, 4, ...A); GRN.splice(0, 3, ...GOLD) }
  tree(5.6, 3.2, 1.25, BLOS, 21); tree(-7.8, 9, 1.05, BLOS, 35); tree(-6.2, -17, 1.35, BLOS, 47); tree(7.5, -21, 1.3, GOLD, 53); tree(1.5, -31, 1.5, GRN, 61); tree(-14, -27, 1.6, GRN, 67); tree(15, -13, 1.4, GRN, 71); tree(-17, 2, 1.4, GOLD, 73); tree(12, -34, 1.6, BLOS, 79); tree(19, 14, 1.5, GRN, 83);
  scene.add(new THREE.Mesh(mergeGeometries(barks), barkM));
  { const g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); const at = (n, a, k) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(a), k)); at('aPos', lp, 4); at('aRnd', lr, 4); at('aCol', lc, 3); at('aC', lo, 4); g.instanceCount = lp.length / 4; const m = new THREE.Mesh(g, leafM); m.frustumCulled = false; scene.add(m) }

  // ---- Pollen und Blütenblätter in der Luft ----
  const NP = 520, pp = [], pr = []; for (let i = 0; i < NP; i++) { pp.push((R() * 2 - 1) * 7, R() * 2.6 + .15, -14 + R() * 24); pr.push(R(), R(), R(), R()) }
  const pg = new THREE.InstancedBufferGeometry(); { const q = new THREE.PlaneGeometry(1, 1); pg.index = q.index; pg.setAttribute('position', q.attributes.position); pg.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(pp), 3)); pg.setAttribute('aRnd', new THREE.InstancedBufferAttribute(new Float32Array(pr), 4)); pg.instanceCount = NP }
  const pol = new THREE.Mesh(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: shared('uT', 'uSun', 'uSunCol'),
    vertexShader: `attribute vec3 aP; attribute vec4 aRnd; uniform float uT; varying vec2 vU; varying float vK; varying vec3 vP; void main(){ vec3 p=aP; p.x+=mod(uT*(.18+.22*aRnd.x)+aRnd.y*14.,14.)-7.-aP.x*.0; p.x=mod(p.x+7.,14.)-7.; p.y+=.22*sin(uT*.7+aRnd.z*20.); p.z+=.3*sin(uT*.4+aRnd.w*17.); vK=step(.86,aRnd.x); vU=position.xy; vP=p; float s=mix(.010+.008*aRnd.y,.045,vK); vec4 v=viewMatrix*vec4(p,1.); float a=uT*(1.+2.*aRnd.z)+aRnd.w*9.; vec2 q=position.xy*s; if(vK>.5){ q.y*=.6+.4*sin(a*1.7); q=mat2(cos(a),sin(a),-sin(a),cos(a))*q; } v.xy+=q; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `uniform vec3 uSun; varying vec2 vU; varying float vK; varying vec3 vP; void main(){ float r=length(vU*vec2(1.,mix(1.,1.7,vK)))*2.; float m=max(dot(normalize(vP-cameraPosition),uSun),0.); float a=smoothstep(1.,.2,r); if(a<.01) discard; vec3 c=mix(vec3(1.9,1.15,.5)*(.25+2.2*m*m*m),vec3(1.1,.45,.42)*(.4+1.1*m*m),vK); gl_FragColor=vec4(c,a*mix(.75,.95,vK)); }` }));
  pol.frustumCulled = false; pol.renderOrder = 9; scene.add(pol);

  // ---- Schmetterling ----
  const wingTex = (A = '#ffb347', B = '#f26a12', D = '#2a120a') => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(10, 70, 5, 10, 70, 115); g.addColorStop(0, A); g.addColorStop(.6, B); g.addColorStop(.82, D); g.addColorStop(1, '#120806'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 74); x.bezierCurveTo(20, 10, 90, -8, 122, 12); x.bezierCurveTo(124, 50, 90, 66, 62, 70); x.bezierCurveTo(104, 78, 96, 122, 62, 124); x.bezierCurveTo(30, 124, 8, 100, 0, 74); x.fill(); x.strokeStyle = 'rgba(30,12,6,.75)'; x.lineWidth = 2; for (const a of [-.9, -.6, -.3, .25, .6, .95]) { x.beginPath(); x.moveTo(2, 74); x.lineTo(2 + Math.cos(a) * 95, 74 + Math.sin(a) * 80); x.stroke() } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }, wingT = wingTex();
  const mkB = (s, cols) => { const tx = cols ? wingTex(...cols) : wingT, g = new THREE.Group(), wm = new THREE.MeshStandardMaterial({ map: tx, alphaTest: .5, side: THREE.DoubleSide, roughness: .8, emissive: cols ? 0xffffff : 0xff7722, emissiveMap: tx, emissiveIntensity: .35 }); const wg = new THREE.PlaneGeometry(1, 1); wg.translate(.5, 0, 0); wg.rotateX(-Math.PI / 2); const w = [1, -1].map(k => { const m = new THREE.Mesh(wg, wm); const h = new THREE.Group(); m.scale.set(k * s, s, s); h.add(m); g.add(h); return h }); const b = new THREE.Mesh(new THREE.CapsuleGeometry(s * .05, s * .55, 4, 8).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1a0f0a })); g.add(b); g.flap = a => { w[0].rotation.z = a; w[1].rotation.z = -a }; scene.add(g); return g };
  const butter = mkB(.042), extra = [mkB(.045), mkB(.04)];
  // ---- Vogelschwarm ----
  const birds = []; { const mt = new THREE.MeshBasicMaterial({ color: new THREE.Color(.10, .06, .07), side: THREE.DoubleSide }); const r = rng(3); for (let i = 0; i < 11; i++) { const g = new THREE.Group(); const w = [1, -1].map(k => { const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.25, 0, 0, .25, k * 1.0, 0, -.12], 3)); const m = new THREE.Mesh(t, mt); g.add(m); return m }); g.w = w; g.o = [r() * 26 - 13, r() * 7, r() * 18, r() * 6]; scene.add(g); birds.push(g) } }
  return { butter, makeButterfly: mkB, update(t) {
    birds.forEach((b, i) => { b.position.set(48 - t * 3.6 + b.o[0], 17 + b.o[1] + Math.sin(t * .8 + b.o[3]) * .5 + t * .2, 120 + b.o[2]); b.rotation.y = -Math.PI / 2; b.scale.setScalar(1.05); const f = Math.sin(t * 9 + b.o[3] * 3) * .7 * (Math.sin(t * .9 + b.o[3]) > -.3 ? 1 : .15); b.w[0].rotation.z = f + .1; b.w[1].rotation.z = -f - .1 });
    if (o.extra === false) { extra.forEach(b => b.visible = false); return }
    extra.forEach((b, i) => { const s = i ? -1 : 1; b.position.set(s * (1.5 + Math.sin(t * .9 + i) * .35), .75 + Math.sin(t * 1.9 + i * 2) * .16, walkish(t) + 1.4 + Math.cos(t * .7 + i) * .6); b.rotation.y = t * .6 * s; b.flap(Math.sin(t * 38 + i) * .95 + .3) });
  } };
}
const walkish = t => -7 + Math.min(t, 9.5) * .98;

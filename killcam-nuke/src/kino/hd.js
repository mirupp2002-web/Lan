// HD-Figuren (für Grafikkarten-Render): geglättete Köpfe und Hände, einzelne Haarsträhnen, Glasaugen, Blinzeln, Fingernägel
import * as THREE from 'three';
import { V3, rng, cl, lerp, sstep } from '../util.js';
import { BASE, FACES, HOOKS } from '../chars.js';

const col3 = c => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
export const HD_FACES = { michi: 'michi2', thorsten: 'thorsten2' };
export async function loadHD() {
  const tl = new THREE.TextureLoader();
  await Promise.all(Object.values(HD_FACES).map(async id => {
    const info = await (await fetch(`/faces/${id}.json`)).json(), t = await tl.loadAsync(`/faces/${id}.jpg`); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
    const im = await tl.loadAsync(`/faces/${id}_m.png`), c = document.createElement('canvas'); c.width = im.image.width; c.height = im.image.height; const x = c.getContext('2d'); x.drawImage(im.image, 0, 0);
    FACES[id] = { tex: t, mask: x.getImageData(0, 0, c.width, c.height), info: { skin: info.tone, hair: info.hair, beard: info.beard, eye: info.eye, src: info.src, dst: info.dst }, neck: info.tone };
  }));
}

// ---------- Loop-Unterteilung (Position, UV, Morphs, Knochengewichte) ----------
export function subdivide(g, times = 1) {
  const P = g.attributes.position, ix = g.index, map = new Map(), rep = [], ord = [];
  for (let i = 0; i < ix.count; i++) { const v = ix.getX(i); if (rep[v] !== undefined) continue; const k = `${Math.round(P.getX(v) * 2e5)},${Math.round(P.getY(v) * 2e5)},${Math.round(P.getZ(v) * 2e5)}`; let r = map.get(k); if (r === undefined) { r = ord.length; ord.push(v); map.set(k, r) } rep[v] = r }
  const grab = a => ord.map(v => { const o = []; for (let c = 0; c < a.itemSize; c++) o.push(a.getComponent(v, c)); return o });
  let lay = [grab(P)]; if (g.attributes.uv) lay.push(grab(g.attributes.uv)); const nm = (g.morphAttributes.position || []).length; for (let m = 0; m < nm; m++) lay.push(grab(g.morphAttributes.position[m]));
  let sk = ord.map(v => { const o = {}; for (let c = 0; c < 4; c++) { const w = g.attributes.skinWeight.getComponent(v, c); if (w > 0) o[g.attributes.skinIndex.getComponent(v, c)] = (o[g.attributes.skinIndex.getComponent(v, c)] || 0) + w } return o });
  let tri = []; for (let i = 0; i < ix.count; i += 3) { const a = rep[ix.getX(i)], b = rep[ix.getX(i + 1)], c = rep[ix.getX(i + 2)]; if (a !== b && b !== c && a !== c) tri.push(a, b, c) }
  for (let it = 0; it < times; it++) {
    const n = sk.length, E = new Map(), ek = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a, nb = Array.from({ length: n }, () => new Set()), bd = Array.from({ length: n }, () => []);
    for (let i = 0; i < tri.length; i += 3) for (let e = 0; e < 3; e++) { const a = tri[i + e], b = tri[i + (e + 1) % 3], c = tri[i + (e + 2) % 3], k = ek(a, b); let r = E.get(k); if (!r) E.set(k, r = { a, b, o: [] }); r.o.push(c); nb[a].add(b); nb[b].add(a) }
    for (const r of E.values()) if (r.o.length !== 2) { bd[r.a].push(r.b); bd[r.b].push(r.a) }
    const st = []; // Schablonen: [Index, Gewicht, ...]
    for (let v = 0; v < n; v++) { if (bd[v].length === 2) st.push([v, .75, bd[v][0], .125, bd[v][1], .125]); else if (bd[v].length) st.push([v, 1]); else { const N = [...nb[v]], k = N.length, b = k === 3 ? 3 / 16 : 3 / (8 * k), s = [v, 1 - k * b]; for (const q of N) s.push(q, b); st.push(s) } }
    let id = n; for (const r of E.values()) { r.id = id++; st.push(r.o.length === 2 ? [r.a, .375, r.b, .375, r.o[0], .125, r.o[1], .125] : [r.a, .5, r.b, .5]) }
    lay = lay.map(L => st.map(s => { const o = new Array(L[0].length).fill(0); for (let i = 0; i < s.length; i += 2) for (let c = 0; c < o.length; c++) o[c] += L[s[i]][c] * s[i + 1]; return o }));
    sk = st.map(s => { const o = {}; for (let i = 0; i < s.length; i += 2) for (const b in sk[s[i]]) o[b] = (o[b] || 0) + sk[s[i]][b] * s[i + 1]; return o });
    const T = []; for (let i = 0; i < tri.length; i += 3) { const [a, b, c] = [tri[i], tri[i + 1], tri[i + 2]], x = E.get(ek(a, b)).id, y = E.get(ek(b, c)).id, z = E.get(ek(c, a)).id; T.push(a, x, z, x, b, y, z, y, c, x, y, z) } tri = T;
  }
  const n = sk.length, o = new THREE.BufferGeometry(), f = (L, k) => { const a = new Float32Array(n * k); L.forEach((v, i) => { for (let c = 0; c < k; c++) a[i * k + c] = v[c] }); return new THREE.BufferAttribute(a, k) };
  let q = 0; o.setAttribute('position', f(lay[q++], 3)); if (g.attributes.uv) o.setAttribute('uv', f(lay[q++], 2));
  if (nm) { o.morphAttributes.position = []; for (let m = 0; m < nm; m++) { const a = f(lay[q++], 3); a.name = g.morphAttributes.position[m].name; o.morphAttributes.position.push(a) } o.morphTargetsRelative = true }
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); sk.forEach((m, i) => { const e = Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 4), t = e.reduce((s, x) => s + x[1], 0) || 1; e.forEach(([b, w], c) => { si[i * 4 + c] = +b; sw[i * 4 + c] = w / t }) });
  o.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); o.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); o.setIndex(tri); o.computeVertexNormals(); return o;
}

// ---------- Kopfform an das Foto anpassen (Thin-Plate-Spline in der Frontalansicht) ----------
function tps(src, dst) {
  const n = src.length, N = n + 3, U = r2 => r2 < 1e-12 ? 0 : r2 * Math.log(r2), A = Array.from({ length: N }, () => new Float64Array(N + 2));
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] = U((src[i][0] - src[j][0]) ** 2 + (src[i][1] - src[j][1]) ** 2) + (i === j ? 2e-4 : 0); A[i][n] = A[n][i] = 1; A[i][n + 1] = A[n + 1][i] = src[i][0]; A[i][n + 2] = A[n + 2][i] = src[i][1]; A[i][N] = dst[i][0] - src[i][0]; A[i][N + 1] = dst[i][1] - src[i][1] }
  for (let c = 0; c < N; c++) { let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;[A[c], A[p]] = [A[p], A[c]]; for (let r = 0; r < N; r++) if (r !== c) { const f = A[r][c] / A[c][c]; if (f) for (let k = c; k < N + 2; k++) A[r][k] -= f * A[c][k] } }
  return (x, y) => { const o = [0, 0]; for (let d = 0; d < 2; d++) { let s = A[n][N + d] / A[n][n] + A[n + 1][N + d] / A[n + 1][n + 1] * x + A[n + 2][N + d] / A[n + 2][n + 2] * y; for (let i = 0; i < n; i++) s += A[i][N + d] / A[i][i] * U((x - src[i][0]) ** 2 + (y - src[i][1]) ** 2); o[d] = s } return o };
}
// Kopfbreite je Figur: face = Wangen, jaw = Kieferwinkel, chin = Doppelkinn, neck = Halsradius (alles in m)
const BUILD = { michi2: { face: .0015, jaw: .0070, chin: 0, neck: .053 }, thorsten2: { face: .0075, jaw: .0125, chin: .011, neck: .073, dick: .073 } };
function shapeHead(g, F, B) {
  const P = g.attributes.position, uv = g.attributes.uv, E = BASE.eyeMid;
  if (F.info.src) { // Randpunkte festhalten
    const s = F.info.src.slice(), d = F.info.dst.slice(); for (const p of [[.5, .15], [.25, .3], [.75, .3], [.3, .92], [.7, .92], [.18, .5], [.82, .5]]) { s.push(p); d.push(p) }
    const f = tps(s, d); for (let i = 0; i < P.count; i++) { const w = sstep(-.005, .055, P.getZ(i)) * sstep(1.585, 1.62, P.getY(i)); if (w <= 0) continue; const [a, b] = f(uv.getX(i), uv.getY(i)); P.setX(i, P.getX(i) + a * .3 * w); P.setY(i, P.getY(i) - b * .36 * w) }
  }
  if (B.dick) for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > 1.70) continue; // kräftiger Hals: Mindestradius, läuft unter dem Kiefer aus
    const x = P.getX(i), z = P.getZ(i), cz = lerp(-.030, -.014, cl((y - 1.54) / .09)), r = Math.hypot(x, z - cz) || 1e-4, back = sstep(.2, .9, (cz - z) / r), u = 1 - sstep(lerp(1.605, 1.585, back), lerp(1.655, 1.70, back), y), want = Math.max(r, B.dick - .009 * back + .006 * (1 - sstep(1.54, 1.60, y))), k = 1 + (want / r - 1) * u; P.setX(i, x * k); P.setZ(i, cz + (z - cz) * k) }
  for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < 1.64) { const x = P.getX(i), z = P.getZ(i), cz = lerp(-.030, -.012, cl((y - 1.54) / .08)), r = Math.hypot(x, z - cz), m = lerp(B.neck, B.neck + .011, sstep(1.575, 1.64, y)); if (r > m) { const k = lerp(m / r, 1, Math.max(sstep(1.595, 1.64, y), sstep(1.585, 1.60, y) * sstep(.045, .075, z))); P.setX(i, x * k); P.setZ(i, cz + (z - cz) * k) } } }
  for (let i = 0; i < P.count; i++) uv.setXY(i, (P.getX(i) - E.x + .15) / .3, (.16 - (P.getY(i) - E.y)) / .36);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ax = Math.abs(x); if (y < 1.585) continue;
    const s = sstep(.022, .062, ax) * sstep(-.03, .005, z), c = sstep(1.625, 1.68, y) * (1 - sstep(1.715, 1.765, y)), j = sstep(1.600, 1.634, y) * (1 - sstep(1.645, 1.70, y)); P.setX(i, x + Math.sign(x) * s * (c * B.face + j * B.jaw));
    if (B.chin) { const u = (1 - sstep(1.612, 1.634, y)) * sstep(1.585, 1.60, y) * sstep(.0, .05, z) * (1 - sstep(.03, .06, ax)); P.setY(i, y - u * B.chin * .7); P.setZ(i, z + u * B.chin * .6) } }
}
function addBlink(g) {
  const P = g.attributes.position, D = new Float32Array(P.count * 3), ey = 1.7255, R = .0208;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ex = Math.sign(x) * .0305, dx = Math.abs(x - ex) / .0195; if (z < .075 || dx > 1.15 || y < ey - .0008 || y > ey + .018) continue;
    const w = (1 - sstep(ey + .0045, ey + .017, y)) * (1 - sstep(.72, 1.12, dx)), ny = lerp(y, ey - .0046 + (y - ey - .004) * .25, w), zz = .0865 + Math.sqrt(Math.max(0, R * R - (ny - ey) ** 2 - (x - ex) ** 2)) + .0008; D[i * 3 + 1] = ny - y; D[i * 3 + 2] = Math.max(0, zz - z) * w }
  const a = new THREE.BufferAttribute(D, 3); a.name = 'blink'; (g.morphAttributes.position ||= []).push(a);
}

// ---------- Haut, Augen ----------
const SKIN_FN = `float hh(vec3 p){ p=fract(p*.3183+vec3(.1,.7,.3)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
 float hn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
// Streulicht unter der Haut: weicher, rötlicher Übergang in den Schatten
const SSS = `#include <lights_physical_pars_fragment>
 void RE_Direct_Skin(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r){ RE_Direct_Physical(l,p,n,v,cn,m,r); float d=dot(n,l.direction); vec3 wr=clamp((vec3(d)+vec3(.42,.16,.09))/(1.+vec3(.42,.16,.09)),0.,1.); r.directDiffuse+=(wr*wr-vec3(max(d,0.))*max(d,0.))*l.color*m.diffuseContribution*RECIPROCAL_PI*.8*vec3(1.,.72,.6); }
 #undef RE_Direct
 #define RE_Direct RE_Direct_Skin`;
function skinPatch(m, key, frag, bump) {
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP, vSN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSP=position; vSN=normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP, vSN;\n' + SKIN_FN).replace('#include <map_fragment>', frag).replace('#include <lights_physical_pars_fragment>', SSS)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ float e=.0004; ${bump} }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(hn(vSP*900.)-.5)*.18,.2,1.);`);
  }; m.customProgramCacheKey = () => 'hd' + key; return m;
}
const BUMP = (f, k) => `float b0=${f('vSP')}; vec3 gg=vec3(${f('vSP+vec3(e,0.,0.)')}-b0,${f('vSP+vec3(0.,e,0.)')}-b0,${f('vSP+vec3(0.,0.,e)')}-b0)/e; vec3 gv=(viewMatrix*vec4(gg,0.)).xyz; float fd=1.-smoothstep(1.5,4.,length(vViewPosition)); normal=normalize(normal-(gv-normal*dot(gv,normal))*${k}*fd);`;
function headMat(id) {
  const F = FACES[id], m = new THREE.MeshStandardMaterial({ map: F.tex, roughness: .54, metalness: 0, envMapIntensity: .85 }), s = col3(F.info.skin), h = col3(F.info.hair), v = c => `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`;
  return skinPatch(m, 'kopf' + id, `if (vSP.y < 1.5535-.030*smoothstep(-.02,.035,vSP.z)) discard;
   #include <map_fragment>
   { float sw=smoothstep(.45,.85,abs(vSN.x)); vec3 sk=${v(s)}; float ear=smoothstep(${id === 'michi2' ? '.076,.086' : '.082,.092'},abs(vSP.x))*step(vSP.y,1.75); sk=mix(sk,sk*vec3(1.05,.80,.76),ear*.8); diffuseColor.rgb=mix(diffuseColor.rgb,sk,max(sw,step(vSP.z,.02))); diffuseColor.rgb*=.94+.12*hn(vSP*260.);
     float up=smoothstep(1.772,1.80,vSP.y+(.045-vSP.z)*.5*step(vSP.z,.045)); ${id === 'michi2' ? `up=max(up,step(vSP.z,-.005)*smoothstep(1.665,1.685,vSP.y)); diffuseColor.rgb=mix(diffuseColor.rgb,${v(h)}*.55,up*(1.-ear)*.9);` : ''} }`,
    BUMP(p => `(hn((${p})*1500.)*.6+hn((${p})*700.)*.4)`, '.00016'));
}
function handMat(skin) { const m = new THREE.MeshStandardMaterial({ color: skin, roughness: .56, metalness: 0, envMapIntensity: .85 });
  return skinPatch(m, 'hand', `{ float a=hn(vSP*70.), b=hn(vSP*260.); diffuseColor.rgb*=mix(vec3(1.),vec3(1.06,.80,.74),smoothstep(.45,.8,a)*.28)*(.93+.14*b); }`, BUMP(p => `(hn((${p})*vec3(420.,900.,420.))*.5+hn((${p})*1300.)*.3+hn((${p})*150.)*1.2)`, '.00016')) }
function eyeMat(col, side) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .35, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .9 }), c = col3(col);
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSP=position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP;\n' + SKIN_FN).replace('#include <map_fragment>', `{ vec2 d=vSP.xy-vec2(${(side * .0305).toFixed(4)},1.7252); float r=length(d)/.0064, a=atan(d.y,d.x); vec3 ic=vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)});
      float ray=hn(vec3(cos(a)*9.,sin(a)*9.,r*1.5))*.6+hn(vec3(cos(a)*24.,sin(a)*24.,r*2.))*.4; vec3 ir=ic*(.55+1.5*ray)*mix(1.5,.8,smoothstep(.4,.95,r)); ir=mix(ir,ic*2.,smoothstep(.62,.42,r)*.35); ir*=1.-.75*smoothstep(.80,1.,r); ir*=smoothstep(.34,.41,r);
      vec3 sc=vec3(.50,.45,.42); sc=mix(sc,vec3(.42,.20,.16),smoothstep(1.9,3.3,r)*.55+.10*smoothstep(.62,.8,hn(vec3(d*2600.,3.)))); diffuseColor.rgb=mix(ir,sc,smoothstep(.96,1.06,r)); diffuseColor.rgb*=mix(1.,.38,smoothstep(.0005,.0068,d.y)); }`) };
  m.customProgramCacheKey = () => 'auge' + side + col.join(); return m;
}

// ---------- Strähnen ----------
export const HAIR_U = { uT: HOOKS.uT, uWind: { value: 1 } };
const HV = `attribute vec3 aTan; attribute vec4 aS; varying vec3 vHT; varying vec4 vS; uniform float uT, uWind;`;
const HP = `vec3 wob=vec3(sin(uT*2.1+aS.z*3.+position.y*30.),0.,cos(uT*1.7+aS.z*4.+position.x*25.))*aS.y*aS.y*.0022*uWind*aS.w; vec4 mvPosition=modelViewMatrix*vec4(transformed+wob,1.);
 { vec3 tv=normalize((modelViewMatrix*vec4(aTan,0.)).xyz), vd=isOrthographic?vec3(0.,0.,1.):normalize(-mvPosition.xyz); vec3 sd=cross(tv,vd); float sl=length(sd); sd=sl>1e-4?sd/sl:vec3(1.,0.,0.); float px=isOrthographic?0.:2.*-mvPosition.z/(projectionMatrix[1][1]*1080.); float w=max(HW,px*.38)*(1.-.75*aS.y*aS.y); mvPosition.xyz+=sd*aS.x*w; } gl_Position=projectionMatrix*mvPosition;`;
function hairMat(color, w, shine = 1) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .8, metalness: 0, side: THREE.DoubleSide, envMapIntensity: .55 }); m.userData.sonne = 1;
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, HAIR_U);
    sh.vertexShader = `#define HW ${w}\n` + sh.vertexShader.replace('#include <common>', '#include <common>\n' + HV).replace('#include <project_vertex>', HP + ' vHT=normalize((modelViewMatrix*vec4(aTan,0.)).xyz); vS=aS;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHT; varying vec4 vS;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(.42,1.12,smoothstep(0.,.55,vS.y))*(.72+.56*fract(vS.z*7.13)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.22,1.1,.92),smoothstep(.4,1.,vS.y)*fract(vS.z*3.7));')
      .replace('#include <normal_fragment_begin>', `vec3 nT=normalize(vHT); vec3 nV=normalize(vViewPosition); vec3 normal=normalize(vNormal+(nV-nT*dot(nV,nT))*.6); normal=normalize(normal-nT*dot(normal,nT)); vec3 nonPerturbedNormal=normal;`)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      void RE_Direct_Hair(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r){ vec3 T=normalize(vHT), L=l.direction; float tl=dot(T,L), tv=dot(T,v), sl=sqrt(max(0.,1.-tl*tl)), sv=sqrt(max(0.,1.-tv*tv)); float j=(fract(vS.z*13.7)-.5)*.12;
        float wr=clamp((dot(n,L)+.35)/1.35,0.,1.); r.directDiffuse+=l.color*m.diffuseContribution*RECIPROCAL_PI*wr*(.35+.65*sl);
        float s1=tl+tv+.09+j, s2=tl+tv-.16+j; r.directSpecular+=l.color*wr*${shine.toFixed(2)}*(vec3(.055)*exp(-s1*s1*90.)+m.diffuseContribution*.55*exp(-s2*s2*26.))*sv;
        float bk=pow(clamp(dot(-v,L),0.,1.),5.); r.directSpecular+=l.color*m.diffuseContribution*bk*sl*1.1; }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Hair`) };
  m.customProgramCacheKey = () => 'haar' + w + shine;
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking, side: THREE.DoubleSide }); d.onBeforeCompile = sh => { Object.assign(sh.uniforms, HAIR_U); sh.vertexShader = `#define HW ${w}\n` + sh.vertexShader.replace('#include <common>', '#include <common>\n' + HV).replace('#include <project_vertex>', HP + ' if(fract(aS.z*97.)<.62) gl_Position=vec4(2.,2.,2.,0.);') }; d.customProgramCacheKey = () => 'haartiefe' + w;
  return [m, d];
}
const CEN = V3(0, 1.742, .018);
function radial(g) { // Kopfradius je Richtung, für die Kollision
  const A = 128, B = 64, m = new Float32Array(A * B), P = g.attributes.position; const uvOf = (x, y, z) => { const r = Math.hypot(x, y, z) || 1; return [(Math.atan2(x, z) / Math.PI * .5 + .5) * A, Math.acos(cl(y / r, -1, 1)) / Math.PI * B, r] };
  for (let i = 0; i < P.count; i++) { if (P.getY(i) < 1.612) continue; const [a, b, r] = uvOf(P.getX(i) - CEN.x, P.getY(i) - CEN.y, P.getZ(i) - CEN.z), k = Math.min(B - 1, b | 0) * A + (a | 0) % A; if (r > m[k]) m[k] = r }
  for (let it = 0; it < 12; it++) for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) if (!m[b * A + a]) { let s = 0, n = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = m[cl(b + j, 0, B - 1) * A + (a + i + A) % A]; if (q) { s += q; n++ } } if (n) m[b * A + a] = s / n }
  return (x, y, z) => { const [a, b, r] = uvOf(x - CEN.x, y - CEN.y, z - CEN.z), a0 = Math.floor(a - .5), b0 = Math.floor(b - .5), fa = a - .5 - a0, fb = b - .5 - b0, S = (i, j) => m[cl(j, 0, B - 1) * A + (i + A) % A] || .09; return [r, lerp(lerp(S(a0, b0), S(a0 + 1, b0), fa), lerp(S(a0, b0 + 1), S(a0 + 1, b0 + 1), fa), fb)] };
}
const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }, dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// st: { n, seg, dens(p,n), len(p,R), flow(p,n), lift, layer, stiff, wave, freq, clump, guides, cut(p,R,k), width }
export function strands(g, rad, st, seed, morph) {
  const P = g.attributes.position, N = g.attributes.normal, ix = g.index, R = rng(seed), M = morph !== undefined ? g.morphAttributes.position[morph] : null, mk = st.morph || 0; const vp = i => [0, 1, 2].map(c => P.getComponent(i, c) + (M ? M.getComponent(i, c) * mk : 0)), vn = i => [N.getX(i), N.getY(i), N.getZ(i)];
  const T = [], cum = []; let tot = 0; for (let i = 0; i < ix.count; i += 3) { const a = vp(ix.getX(i)), b = vp(ix.getX(i + 1)), c = vp(ix.getX(i + 2)), m = [0, 1, 2].map(k => (a[k] + b[k] + c[k]) / 3), n = nrm(vn(ix.getX(i))); const d = st.dens(m, n); if (d <= 0) continue; const e = cr([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]); tot += Math.hypot(...e) * d; T.push(i); cum.push(tot) }
  const root = () => { const r = R() * tot; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < r) lo = m + 1; else hi = m } let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v } const I = [0, 1, 2].map(k => ix.getX(T[lo] + k)), w = [1 - u - v, u, v], p = [0, 0, 0], n = [0, 0, 0]; I.forEach((q, k) => { const a = vp(q), b = vn(q); for (let c = 0; c < 3; c++) { p[c] += a[c] * w[k]; n[c] += b[c] * w[k] } }); return [p, nrm(n)] };
  const K = st.seg || 10;
  const grow = (p0, n0, ph, L, lay) => { const pts = [p0.slice()]; let p = p0.slice(), f = st.flow(p, n0), d = nrm([0, 1, 2].map(c => n0[c] * st.lift + f[c])); const h = L / (K - 1);
    for (let k = 1; k < K; k++) { const t = k / (K - 1); f = st.flow(p, d); const wv = (st.wave || 0) * t; const sdv = nrm(cr(d, n0)); d = nrm([0, 1, 2].map(c => d[c] * st.stiff + f[c] * (1 - st.stiff) + sdv[c] * Math.sin(ph * 6.28 + t * st.freq * 6.28) * wv + n0[c] * Math.cos(ph * 9.1 + t * st.freq * 6.28) * wv * .5)); p = [p[0] + d[0] * h, p[1] + d[1] * h, p[2] + d[2] * h];
      if (rad) { const [r, m] = rad(...p), q = m + lay * Math.min(1, t * 3) + .0006; if (r < q) { const s = q / r; p = [CEN.x + (p[0] - CEN.x) * s, CEN.y + (p[1] - CEN.y) * s, CEN.z + (p[2] - CEN.z) * s] } } pts.push(p) } return pts };
  const G = []; for (let i = 0; i < st.guides; i++) { const [p, n] = root(), ph = R(); G.push({ p, ph, r: R(), pts: grow(p, n, ph, st.len(p, .5 + .5 * R()), st.layer * R()) }) }
  const n = st.n, pos = new Float32Array(n * K * 6), tan = new Float32Array(n * K * 6), nor = new Float32Array(n * K * 6), S = new Float32Array(n * K * 8), id = new Uint32Array(n * (K - 1) * 6); let o = 0, q = 0;
  for (let s = 0; s < n; s++) { const [p, nn] = root(); let b = 0, bd = 9; for (let i = 0; i < G.length; i++) { const e = G[i].p, d = (e[0] - p[0]) ** 2 + (e[1] - p[1]) ** 2 + (e[2] - p[2]) ** 2; if (d < bd) { bd = d; b = i } } const g0 = G[b], r = R(), fly = R() < (st.fly ?? .03), pts = grow(p, nn, g0.ph + (R() - .5) * .16, st.len(p, r), st.layer * (.6 * g0.r + .4 * R()) * (fly ? 1.7 : 1)); const cl_ = fly ? 0 : st.clump * (.6 + .4 * R()), off = [R() - .5, R() - .5, R() - .5].map(v => v * .006);
    let end = K - 1; for (let k = 1; k < K; k++) { const t = k / (K - 1), w = cl_ * t; for (let c = 0; c < 3; c++) pts[k][c] = lerp(pts[k][c], g0.pts[k][c] + off[c] * (1 - .3 * t), w); if (st.cut && end === K - 1 && st.cut(pts[k], g0.r * .7 + r * .3)) end = k } for (let k = end + 1; k < K; k++) pts[k] = pts[end];
    const b0 = o; for (let k = 0; k < K; k++) { const a = pts[Math.max(0, Math.min(k, end) - 1)], c = pts[Math.min(end, k + 1)], t = nrm([c[0] - a[0], c[1] - a[1], c[2] - a[2]]), O = nrm([pts[k][0] - CEN.x, pts[k][1] - CEN.y, pts[k][2] - CEN.z]); for (const sd of [-1, 1]) { pos.set(pts[k], o * 3); tan.set(t, o * 3); nor.set(O.map((v, i) => v * .7 + nn[i] * .3), o * 3); S.set([sd, Math.min(1, k / end), r, st.wind ?? 1], o * 4); o++ } if (k < K - 1) { const v = b0 + k * 2; id.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], q); q += 6 } } }
  const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(pos, 3)); ge.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); ge.setAttribute('aTan', new THREE.BufferAttribute(tan, 3)); ge.setAttribute('aS', new THREE.BufferAttribute(S, 4)); ge.setIndex(new THREE.BufferAttribute(id, 1)); return ge;
}
const earBox = (p, e = 0) => Math.abs(p[0]) > .0735 + e && p[1] > 1.655 && p[1] < 1.752 && p[2] > -.035 && p[2] < .045;
const maskAt = (m, u, v, ch) => m.data[(cl(Math.round(v * (m.height - 1)), 0, m.height - 1) * m.width + cl(Math.round(u * (m.width - 1)), 0, m.width - 1)) * 4 + ch] / 255;
const uvw = p => [(p[0] - BASE.eyeMid.x + .15) / .3, (.16 - (p[1] - BASE.eyeMid.y)) / .36];
// Haaransatz: Höhe je Tiefe (vorn hoch, Schläfen, hinter dem Ohr bis in den Nacken)
const lineY = (p, front, temple) => { const z = p[2], ax = Math.abs(p[0]); if (z > .07) return lerp(front, temple + .02, sstep(.03, .072, ax)); if (z > .045) return lerp(temple - .02, lerp(front, temple + .02, sstep(.03, .072, ax)), sstep(.045, .07, z)); if (z > -.005) return 1.712; return lerp(1.632, 1.70, sstep(-.045, -.005, z)) };
export const STYLES = {
  // Michi: mittellange, wellige Haare, Pony bis über die Augenbrauen, an den Seiten nach außen geschwungen
  michi: { n: 70000, seg: 16, guides: 520, width: .00028, lift: .28, layer: .014, stiff: .50, wave: .50, freq: 1.5, clump: .74, fly: .035, wind: 1, color: [86, 65, 48],
    dens: (p, n) => earBox(p, .002) ? 0 : sstep(-.004, .006, p[1] - lineY(p, 1.792, 1.768)),
    len: (p, r) => (p[1] < 1.69 ? .030 : lerp(.042, .088, sstep(1.70, 1.80, p[1]))) * (.74 + .36 * r),
    flow: p => { const part = .016, dx = p[0] - part, v = [dx * 7, 0, (p[2] + .012) * 9]; const fr = sstep(.02, .08, p[2]); v[0] += fr * (dx > 0 ? .55 : -.75); v[1] = -lerp(.35, 2.1, sstep(1.835, 1.77, p[1])); const low = sstep(1.735, 1.70, p[1]) * sstep(.045, .075, Math.abs(p[0])); v[0] += Math.sign(p[0]) * low * .75; return nrm(v) },
    cut: (p, r) => p[2] > .075 && Math.abs(p[0]) < .066 ? p[1] < 1.752 + r * .022 : p[1] < (p[2] < -.02 ? 1.632 + r * .02 : 1.694 + r * .03) },
  // Thorsten: Haarkranz, oben licht nach hinten gekämmt
  thorsten: { n: 34000, seg: 9, guides: 900, width: .00026, lift: .15, layer: .004, stiff: .45, wave: .10, freq: .8, clump: .42, fly: .02, wind: .4, color: [66, 50, 36],
    dens: p => { if (earBox(p, .0035)) return 0; const ax = Math.abs(p[0]), z = p[2]; if (z > .085) return 0; const side = sstep(-.004, .008, p[1] - Math.max(lineY(p, 1.80, 1.752), z > .045 ? 1.758 : 0)), top = sstep(1.750, 1.776, p[1]) * sstep(-.078, -.050, z), mid = sstep(.074, .056, ax - (z > .03 ? .004 : 0)); return side * lerp(1, z > .03 ? 0 : .02, top * mid) },
    len: (p, r) => lerp(.018, .034, sstep(1.70, 1.79, p[1])) * (.75 + .5 * r),
    flow: p => { const u = sstep(1.76, 1.80, p[1]); return nrm([p[0] * 2 * u, lerp(-.75, -.10, u), -lerp(.65, 1, u)]) }, cut: (p, r) => p[1] < 1.638 + r * .008 },
};
export const STACHE = { n: 5200, seg: 8, guides: 150, width: .00026, lift: .55, layer: .0, stiff: .5, wave: .12, freq: .7, clump: .5, fly: .02, wind: 0, color: [54, 39, 28], shine: .55, morph: .5,
  len: (p, r) => (.0095 + .0060 * sstep(.012, .045, Math.abs(p[0]))) * (.7 + .6 * r), flow: p => nrm([Math.sign(p[0]) * (.25 + 9 * Math.min(.05, Math.abs(p[0]))), -1, .22]) };

// ---------- Figur aufrüsten ----------
export const TICKS = [], tickAll = t => TICKS.forEach(f => f(t)); // Blinzeln und Wind für alle Figuren, nach jeder Pose
const dyed = (st, o) => o && o.color ? { ...st, color: o.color.map(c => c * .86) } : st;
export function upgrade(ch, id, o = {}) {
  const sc = ch.sc, nm = n => sc.getObjectByName(n), fid = HD_FACES[id], F = FACES[fid], skin = col3(F.info.skin);
  const head = nm('Wolf3D_Head'), sub = subdivide(head.geometry, 2); shapeHead(sub, F, BUILD[fid]); addBlink(sub); sub.computeVertexNormals();
  const inf = head.morphTargetInfluences || [0, 0], dic = head.morphTargetDictionary || {}; head.geometry = sub; head.morphTargetDictionary = { ...dic, blink: 2 }; head.morphTargetInfluences = [inf[0], inf[1], 0]; head.material = headMat(fid);
  for (const k of ['hair', 'beard']) if (ch[k]) { ch[k].removeFromParent(); ch[k] = null }
  nm('EyeLeft').material = eyeMat(F.info.eye, 1); nm('EyeRight').material = eyeMat(F.info.eye, -1);
  // Haare hängen starr am Kopfknochen: Geometrie aus der Ruhepose in Kopfkoordinaten umrechnen
  const inv = new THREE.Matrix4().compose(BASE.rest.Head.wp, BASE.rest.Head.wq, V3(1, 1, 1)).invert(), rad = radial(sub), H = new THREE.Group(); H.applyMatrix4(inv); ch.b.Head.add(H);
  const put = (st, seed, r, morph) => { const g = strands(sub, r, st, seed, morph), [m, d] = hairMat(col3(st.color), st.width.toFixed(6), st.shine ?? 1), o = new THREE.Mesh(g, m); o.customDepthMaterial = d; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; H.add(o); return o };
  ch.hair = put(dyed(STYLES[id], o.hair), id === 'michi' ? 21 : 33, rad);
  if (id === 'thorsten') { const mk = F.mask; ch.beard = put({ ...dyed(STACHE, o.beard), dens: p => { const [u, v] = uvw(p); return p[2] > .05 && Math.abs(p[0]) < .06 ? sstep(.3, .7, maskAt(mk, u, v, 0)) : 0 } }, 44, null, 1) }
  // Hände
  const hands = nm('Wolf3D_Body'), hg = subdivide(hands.geometry, 2), HP_ = hg.attributes.position, HN = hg.attributes.normal; for (let i = 0; i < HP_.count; i++) HP_.setXYZ(i, HP_.getX(i) + HN.getX(i) * .0010, HP_.getY(i) + HN.getY(i) * .0010, HP_.getZ(i) + HN.getZ(i) * .0010);
  hands.geometry = hg; hands.material = handMat(skin.clone().multiplyScalar(.95));
  const nailM = new THREE.MeshPhysicalMaterial({ color: skin.clone().lerp(new THREE.Color(.92, .55, .48), .4), roughness: .32, clearcoat: .5, clearcoatRoughness: .25 }); nailM.userData.sonne = 1; const ng = new THREE.SphereGeometry(1, 20, 14);
  for (const s of ['Left', 'Right']) for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) { const b3 = nm(`${s}Hand${f}3`), b4 = nm(`${s}Hand${f}4`); if (!b3 || !b4) continue; const r3 = BASE.rest[b3.name], a = r3.wp, e = BASE.rest[b4.name].wp, dir = e.clone().sub(a).normalize(); const i1 = BASE.rest[`${s}HandIndex1`].wp, p1 = BASE.rest[`${s}HandPinky1`].wp, w0 = BASE.rest[`${s}Hand`].wp, m1 = BASE.rest[`${s}HandMiddle1`].wp; let up = V3().crossVectors(m1.clone().sub(w0), i1.clone().sub(p1)).normalize().multiplyScalar(s === 'Left' ? 1 : -1); if (f === 'Thumb') up = up.multiplyScalar(.45).add(i1.clone().sub(p1).normalize().multiplyScalar(.9)); up.addScaledVector(dir, -up.dot(dir)).normalize();
    // oberster Punkt der Fingerkuppe in Nagelrichtung
    const c = a.clone().lerp(e, .50); let top = 0; const v = V3(); for (let i = 0; i < HP_.count; i++) { v.fromBufferAttribute(HP_, i).sub(c); const l = v.dot(dir); if (Math.abs(l) > .004) continue; const u = v.dot(up); if (u > top && u < .02 && v.lengthSq() < 4e-4) top = u }
    const k = f === 'Thumb' ? 1.25 : f === 'Pinky' ? .82 : 1, nail = new THREE.Mesh(ng, nailM), side = V3().crossVectors(up, dir), wq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, dir)); const iq = r3.wq.clone().invert(); nail.position.copy(c.clone().addScaledVector(up, top - .0013).sub(a).applyQuaternion(iq)); nail.quaternion.copy(iq.multiply(wq)); nail.scale.set(.0048 * k, .0019, .0060 * k); nail.castShadow = false; nail.receiveShadow = true; b3.add(nail) }
  // Blinzeln
  const sd = id === 'michi' ? 0 : 1.37; ch.tick = t => { HAIR_U.uT.value = t; const per = 3.1 + sd * .6, u = ((t + sd + .9) % per), b = u < .22 ? Math.sin(Math.PI * u / .22) : 0; head.morphTargetInfluences[2] = Math.max(id === 'michi' ? .06 : .17, Math.pow(b, .7), ch.lid || 0) }; TICKS.push(t => ch.tick(t));
  ch.body.geometry = subdivide(ch.body.geometry, 1); if (ch.shirt) ch.shirt.geometry = subdivide(ch.shirt.geometry, 1);
  ch.hd = true; ch.skinCol = skin; return ch;
}

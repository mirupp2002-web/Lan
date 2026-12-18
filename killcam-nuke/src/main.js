import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { V3, cl } from './util.js';
import { buildWorld } from './world.js';
import { loadAssets } from './chars.js';
import { buildFilm } from './film.js';
import { makeCamera } from './cam.js';
import { sOfT, tOfS } from './timing.js';
import { drawHUD } from './hud.js';

const q = new URLSearchParams(location.search), W = +q.get('w') || 1920, H = +q.get('h') || 1080;
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H); document.body.appendChild(renderer.domElement);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .58;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, .05, 3000); scene.add(camera);
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: +(q.get('msaa') ?? 4) });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bokeh = new BokehPass(scene, camera, { focus: 10, aperture: .0002, maxblur: .012 }); composer.addPass(bokeh);
const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), .11, .5, +(q.get('bt') ?? 3.5)); composer.addPass(bloom);
composer.addPass(new OutputPass());
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, aberr: { value: .0018 }, vig: { value: .55 }, grain: { value: .035 }, flash: { value: 0 }, fade: { value: 0 }, sat: { value: 1.22 }, res: { value: new THREE.Vector2(W, H) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, aberr, vig, grain, flash, fade, sat; uniform vec2 res; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
  void main(){ vec2 d=vUv-.5; float r=dot(d,d);
    vec3 c; c.r=texture2D(tDiffuse, vUv+d*aberr*(1.+r*3.)).r; c.g=texture2D(tDiffuse, vUv).g; c.b=texture2D(tDiffuse, vUv-d*aberr*(1.+r*3.)).b;
    float l=dot(c, vec3(.299,.587,.114)); c=mix(vec3(l), c, sat);
    c=mix(c, c*vec3(1.05,1.0,.93), smoothstep(.2,.9,l)); c=mix(c, c*vec3(.93,1.0,1.07), 1.-smoothstep(.0,.4,l));
    c=(c-.5)*1.2+.5; c*=1.-vig*r*1.6;
    float g=h(vUv*res+time*61.)-.5; c+=g*grain*(1.-l*.6);
    c+=flash*vec3(1.,.95,.85); c*=1.-fade;
    gl_FragColor=vec4(max(c,0.),1.); }`,
};
const grade = new ShaderPass(GradeShader); composer.addPass(grade);

let world, film, cam;
const keyLight = new THREE.DirectionalLight(0xfff0e0, 0); keyLight.castShadow = false; scene.add(keyLight); scene.add(keyLight.target);
function frame(t) {
  const s = window.KCR_S !== undefined ? window.KCR_S : sOfT(t);
  world.update(t); film.update(s);
  let c = window.CAM;
  if (c && c.rel) { const h = film.focus(); c = { ...c, pos: c.pos.clone().add(h), tgt: c.tgt.clone().add(h) } }
  if (!c) c = cam.at(t, s);
  camera.position.copy(c.pos); camera.fov = c.fov; camera.updateProjectionMatrix(); camera.lookAt(c.tgt); camera.updateMatrixWorld(true);
  if (c.roll) camera.rotateZ(c.roll);
  film.updateFx(t, s, camera); if (film.card.visible) film.card.lookAt(camera.position);
  // Kamera-Aufhelllicht (nur Gesichter/Nahaufnahmen)
  keyLight.intensity = c.fill || 0; if (c.fill) { const fd = (c.fillDir || V3(.3, .5, 1).negate().negate()); const tg = c.tgt; keyLight.position.copy(tg).addScaledVector(c.fillDir ? c.fillDir : camera.position.clone().sub(tg).normalize().add(V3(.3, .5, 0)), 6); keyLight.target.position.copy(tg) }
  bokeh.uniforms.focus.value = c.focus || 10; bokeh.uniforms.aperture.value = c.ap || 2e-4; bokeh.enabled = q.get('dof') !== '0';
  grade.uniforms.time.value = t;
  composer.render();
  window.KCR_LAST = { t, s, shot: c.shot, id: c.id, endcard: c.endcard };
  return renderer.domElement;
}
const hudC = document.createElement('canvas'); hudC.width = W; hudC.height = H; const hx = hudC.getContext('2d');
window.KCR_FRAME = (t, qual = .92) => {
  const gl = frame(t); hx.drawImage(gl, 0, 0); const L = window.KCR_LAST || {};
  if (q.get('hud') !== '0') drawHUD(hx, W, H, t, L.s, { id: L.id }, film);
  // Ein-/Ausblenden
  const f = Math.max(1 - t / .5, (t - 44.4) / .6, 0); if (f > 0) { hx.fillStyle = `rgba(0,0,0,${Math.min(1, f)})`; hx.fillRect(0, 0, W, H) }
  return hudC.toDataURL('image/jpeg', qual);
};
window.KCR_SET = o => { window.CAM = { pos: V3(...o.pos), tgt: V3(...o.tgt), fov: o.fov || 40, focus: o.focus, ap: o.ap, rel: o.rel } };
window.KCR_DURATION = 45;
window.KCR_EVENTS = () => {
  const ev = { shots: film.fireList.map(f => ({ id: f.id, t: f.tf })), tk: film.TK.map(k => ({ id: k.id, tSlide: tOfS(k.sl), tContact: tOfS(k.c), tStop: tOfS(k.stop) })), misc: { limbo: tOfS(8.1), aerial: tOfS(9.25), land: tOfS(10.5), run0: tOfS(12.5), jump: tOfS(23.2), siuLand: tOfS(23.9), whistle: tOfS(24.55), card: tOfS(24.9), refWalk: tOfS(23.3) }, whiz: [] };
  // Vorbeiflüge der Kugeln an der Kamera
  const best = film.bullets.map(() => ({ d: 1e9, t: 0 }));
  for (let t = 7.9; t < 19.5; t += 1 / 60) { const s = sOfT(t); film.update(s); const c = cam.at(t, s); film.bullets.forEach((b, i) => { const d = s - b.sf; if (d < 0) return; const p = b.m.clone().addScaledVector(b.d, Math.min(d * b.v, b.end)); const dd = p.distanceTo(c.pos); if (dd < best[i].d) best[i] = { d: dd, t } }) }
  best.forEach(b => { if (b.d < 6) ev.whiz.push(b) });
  return ev;
};
(async () => {
  world = buildWorld(scene, renderer); await loadAssets();
  film = buildFilm(scene, world); cam = makeCamera(film);
  window.KCR_READY = 1;
})().catch(e => console.error('INIT', e.stack || e));

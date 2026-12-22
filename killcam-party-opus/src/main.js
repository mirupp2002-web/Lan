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
import { sOfT, bar, BEAT, DROP, DUR, danceBeat, musicBeat } from './timing.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SC, tOfBeat, DROPB, THROW } from './film.js';
import { drawHUD } from './hud.js';

const q = new URLSearchParams(location.search), W = +q.get('w') || 1920, H = +q.get('h') || 1080;
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H); document.body.appendChild(renderer.domElement);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, .05, 3000); scene.add(camera);
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: +(q.get('msaa') ?? 4) });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bokeh = new BokehPass(scene, camera, { focus: 10, aperture: .0002, maxblur: .012 }); composer.addPass(bokeh);
const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), .34, .55, +(q.get('bt') ?? 1.15)); composer.addPass(bloom);
composer.addPass(new OutputPass());
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, aberr: { value: .0018 }, vig: { value: .4 }, grain: { value: .035 }, flash: { value: 0 }, fade: { value: 0 }, sat: { value: 1.22 }, res: { value: new THREE.Vector2(W, H) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, aberr, vig, grain, flash, fade, sat; uniform vec2 res; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
  void main(){ vec2 d=vUv-.5; float r=dot(d,d);
    vec3 c; c.r=texture2D(tDiffuse, vUv+d*aberr*(1.+r*3.)).r; c.g=texture2D(tDiffuse, vUv).g; c.b=texture2D(tDiffuse, vUv-d*aberr*(1.+r*3.)).b;
    float l=dot(c, vec3(.299,.587,.114)); c=mix(vec3(l), c, sat);
    c=mix(c, c*vec3(1.05,1.0,.93), smoothstep(.2,.9,l)); c=mix(c, c*vec3(.93,1.0,1.07), 1.-smoothstep(.0,.4,l));
    c=(c-.5)*1.06+.5; c*=1.-vig*r*1.6;
    float g=h(vUv*res+time*61.)-.5; c+=g*grain*(1.-l*.6);
    c+=flash*vec3(1.,.95,.85); c*=1.-fade;
    gl_FragColor=vec4(max(c,0.),1.); }`,
};
const grade = new ShaderPass(GradeShader); composer.addPass(grade);


let world, film, cam;
const cache = {};
function frame(t) {
  const s = sOfT(t), mb = musicBeat(t); film.apply(t);
  let c = window.CAM; if (!c) c = cam.at(t);
  camera.position.copy(c.pos); camera.fov = c.fov; camera.updateProjectionMatrix(); camera.lookAt(c.tgt); if (c.roll) camera.rotateZ(c.roll); camera.updateMatrixWorld(true);
  const off = t < film.lightsOff ? 1 : Math.max(0, 1 - (t - film.lightsOff) / .04), disco = t >= DROP ? 1 : 0, wild = t >= bar(10) ? 1 : 0;
  const slow = Math.min(1, Math.max(0, (t - bar(8)) / .4)) * (1 - wild), hip = film.P.thorsten.hip;
  world.update({ s, mb, fight: off, disco: disco * (1 - .55 * slow), wild, hatch: film.hatch(t), pole: film.poleK(t), floor: disco ? Math.min(1, (t - DROP) / 1.2) * (1 - .6 * slow) : 0, ball: disco ? Math.min(1, .55 + (t - DROP) / 1.6) : 0, spotK: disco ? 1 + .25 * slow : (t > film.lightsOff + .02 ? .035 : 0), laser: wild ? 1 : t > bar(1) ? .55 * (1 - slow) : 0, confS: wild ? s - sOfT(bar(10)) : 0, target: V3(0, Math.max(1.35, hip.y), 0) });
  film.updateFx(t, camera);
  const L = world.lights.front; L.intensity = (c.fill || 0) * (disco ? .95 : off > .5 ? 1.0 : .55) ; if (c.fillDir) { L.position.copy(c.tgt).addScaledVector(c.fillDir, 3.6 / c.fillDir.length()); L.intensity *= 42; L.target.position.copy(c.tgt) }
  world.refl.visible = q.get('refl') !== '0';
  bokeh.uniforms.focus.value = c.focus || 10; bokeh.uniforms.aperture.value = c.ap || 1e-4; bokeh.enabled = q.get('dof') !== '0' && (c.ap || 0) > 1.3e-4;
  grade.uniforms.time.value = t; composer.render(); window.KCR_LAST = { t, s, shot: c.shot, id: c.id }; return renderer.domElement;
}
const hudC = document.createElement('canvas'); hudC.width = W; hudC.height = H; const hx = hudC.getContext('2d');
window.KCR_DURATION = DUR;
window.KCR_FRAME = (t, qual = .92) => {
  hx.drawImage(frame(t), 0, 0); if (q.get('hud') !== '0') drawHUD(hx, W, H, t, { id: window.KCR_LAST.id });
  const f = Math.max(1 - t / .35, (t - (DUR - .6)) / .55, 0); if (f > 0) { hx.fillStyle = `rgba(0,0,0,${Math.min(1, f)})`; hx.fillRect(0, 0, W, H) }
  return hudC.toDataURL('image/jpeg', qual);
};
window.KCR_SET = o => { window.CAM = o && { pos: V3(...o.pos), tgt: V3(...o.tgt), fov: o.fov || 40, focus: o.focus, ap: o.ap || 0, fill: 1, fillDir: V3(...o.pos).sub(V3(...o.tgt)).normalize().add(V3(.3, .5, 0)) } };
// Prüfhilfe: Gelenksprünge zwischen Bildern (außerhalb von Schnitten)
window.KCR_JUMPS = (lim = .45) => { const out = [], N = ['Hips', 'Head', 'LeftHand', 'RightHand', 'LeftFoot', 'RightFoot']; let prev = null; const cuts = cam.shots.map(x => x.t0);
  for (let i = 0; i < DUR * 30; i++) { const t = i / 30; film.apply(t); const cur = {}; for (const id in film.chars) for (const n of N) cur[id + '.' + n] = film.chars[id].b[n].getWorldPosition(V3()); for (const id in film.guns) cur[id + '.gun'] = film.guns[id].position.clone(); if (prev && !cuts.some(c => c > t - 1 / 30 - 1e-6 && c <= t + 1e-6)) for (const k in cur) { const d = cur[k].distanceTo(prev[k]); if (d > lim || isNaN(d)) out.push([+t.toFixed(2), k, +d.toFixed(2)]) } prev = cur } return out };
window.KCR_EVENTS = () => ({ shots: film.fires, drops: Object.fromEntries(Object.entries(film.drops).map(([k, d]) => [k, d.t])), sc: SC, cuts: cam.shots.map(x => x.t0) });
(async () => {
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  await loadAssets(); world = buildWorld(scene); film = buildFilm(scene, world); cam = makeCamera(film); window.KCR_READY = 1;
})().catch(e => console.error('INIT', e.stack || e));

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { V3, sm } from '../util.js';
import { loadAssets } from '../chars.js';
import { buildFilm, FIRE } from './film.js';
import { buildHall } from './hall.js';
import { makeCamera } from './cam.js';
import { drawHUD } from './hud.js';
import { TL } from './time.js';

const q = new URLSearchParams(location.search), W = +q.get('w') || 1920, H = +q.get('h') || 1080;
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H); document.body.appendChild(renderer.domElement);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .72;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, .05, 100); scene.add(camera);
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: +(q.get('msaa') ?? 4) });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 4, H / 4), .18, .4, 2.2));
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, vig: { value: .5 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vig; varying vec2 vUv; void main(){ vec2 d=vUv-.5; float r=dot(d,d); vec3 c=texture2D(tDiffuse,vUv).rgb; float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,1.12); c=(c-.5)*1.08+.5; c*=1.-vig*r*1.4; c+=(fract(sin(dot(vUv*1000.+time*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.02; gl_FragColor=vec4(max(c,0.),1.); }`,
});
composer.addPass(grade);
const fill = new THREE.DirectionalLight(0xfff0e4, 0); scene.add(fill, fill.target);
let hall, film, cam;
function frame(t) {
  film.update(t); hall.update(t);
  const c = window.CAM || cam.at(t);
  camera.position.copy(c.pos); camera.fov = c.fov; camera.updateProjectionMatrix(); camera.lookAt(c.tgt); camera.updateMatrixWorld(true);
  film.updateFx(t, camera);
  // Aufhelllicht aus Kamerarichtung, damit die Gesichter erkennbar bleiben
  fill.intensity = c.fill || (t > TL.lightsOut ? .72 : .3); fill.position.copy(c.pos).add(V3(0, 1, 0)); fill.target.position.copy(c.tgt);
  grade.uniforms.time.value = t;
  composer.render();
  return renderer.domElement;
}
const hudC = document.createElement('canvas'); hudC.width = W; hudC.height = H; const hx = hudC.getContext('2d');
window.KCR_FRAME = (t, qual = .92) => {
  hx.drawImage(frame(t), 0, 0); if (q.get('hud') !== '0') drawHUD(hx, W, H, t);
  const f = Math.max(1 - t / .5, (t - TL.dur + .6) / .6, 0); if (f > 0) { hx.fillStyle = `rgba(0,0,0,${Math.min(1, f)})`; hx.fillRect(0, 0, W, H) }
  return hudC.toDataURL('image/jpeg', qual);
};
window.KCR_SET = o => { window.CAM = { pos: V3(...o.pos), tgt: V3(...o.tgt), fov: o.fov || 40 } };
window.KCR_DURATION = TL.dur;
window.KCR_EVENTS = () => ({ TL, FIRE, shots: Object.values(FIRE).flat(), whiz: [] });
(async () => {
  await loadAssets();
  hall = buildHall(scene, renderer); film = buildFilm(scene); cam = makeCamera(film);
  window.KCR_READY = 1;
})().catch(e => console.error('INIT', e.stack || e));

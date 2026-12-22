// Figuren-Studio: Nahaufnahmen zum Verbessern der Figuren. Aufruf über tools/fig.js (Kamera relativ zum Kopf, zur Hand oder zum Rumpf).
import * as THREE from 'three';
import { V3 } from '../util.js';
import { loadAssets } from '../chars.js';
import { makeCouple, grip, fold, foldAt, hold, holdAt } from '../kino/cast.js';
import { handInHand, gait } from '../kino/moves.js';
import { applyPose, quatYPR } from '../anim.js';
import { NOISE, SKY, shared, U } from '../sonne/glsl.js';
const q = new URLSearchParams(location.search), W = +q.get('w') || 1000, HH = +q.get('h') || 1000, SUB = +(q.get('sub') || 16);
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); renderer.setSize(W, HH); document.body.appendChild(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6d6a66); const cam = new THREE.PerspectiveCamera(24, W / HH, .05, 50);
const sun = new THREE.DirectionalLight(0xffd9b0, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -1.1, right: 1.1, top: 1.1, bottom: -1.1, near: .5, far: 12 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .006; scene.add(sun, sun.target);
let C;
const acc = document.createElement('canvas'); acc.width = W; acc.height = HH; const ax = acc.getContext('2d');
window.SHOT = (who, part, off, fov = 24, light = [1.2, 1.4, 2.2], t = 0) => {
  const ch = C[who], s = who === 'michi' ? -1 : 1;
  for (const [n, c] of Object.entries(C)) { const x = n === 'michi' ? -.6 : .6; applyPose(c, { hip: V3(x, .985, 0), q: quatYPR(0, 0, 0), footL: V3(x + .09, .1, 0), footR: V3(x - .09, .1, .04), toeL: V3(.1, -.3, 1), toeR: V3(-.1, -.3, 1), handL: V3(x + .34, .92, .16), handR: V3(x - .34, .92, .16), elbowL: V3(x + .5, 1.1, -.6), elbowR: V3(x - .5, 1.1, -.6) }); grip(c, 'Left', V3(.1, -.9, .35), V3(-1, 0, 0), .42, .25); grip(c, 'Right', V3(-.1, -.9, .35), V3(1, 0, 0), .42, .25); c.tick && c.tick(t) }
  scene.updateMatrixWorld(true); const b = part === 'hand' ? ch.fingers.LeftMiddle[0] : part === 'hand2' ? ch.fingers.RightMiddle[0] : part === 'head' ? ch.b.Head : ch.b.Spine2, p = b.getWorldPosition(V3()); if (part === 'head') p.y += .075;
  cam.position.copy(p).add(V3(...off)); cam.fov = fov; sun.position.copy(p).add(V3(...light).multiplyScalar(2)); sun.target.position.copy(p);
  const im = new Float32Array(W * HH * 3);
  for (let k = 0; k < SUB; k++) { cam.setViewOffset(W, HH, (k * .618) % 1 - .5, ((k * .7549) % 1) - .5, W, HH); cam.lookAt(p); cam.updateProjectionMatrix(); renderer.render(scene, cam); ax.globalAlpha = 1 / (k + 1); ax.drawImage(renderer.domElement, 0, 0) } ax.globalAlpha = 1;
  return acc.toDataURL('image/jpeg', .93);
};
// Hand-Labor: Griffe der Serie aus der Nähe; kind = Griff, off = Kamera relativ zum Treffpunkt der Hände
window.LAB = (kind, off, fov = 20) => {
  let J = V3(0, .90, .06); const g0 = () => 0;
  for (const [n, c] of Object.entries(C)) { const s = n === 'michi' ? -1 : 1;
    if (kind === 'fold') { const w = handInHand({ s, z: 0, dirZ: 1, dist: 0, amp: 0, t: 0, ground: g0 }); applyPose(c, w.P); fold(c, w.inn, s, V3(0, -.97, .24)); grip(c, w.out, V3(0, -.95, .3), V3(-s, 0, 0), .34, .25) }
    if (kind === 'hold') { const yaw = -s * Math.PI / 2, near = s < 0 ? 'R' : 'L', P = gait({ pos: V3(s * .39, 0, 0), yaw, dist: 0, amp: 0, t: 0 }); J = V3(0, 1.03, .04); P.spine = [.35, 0, 0]; P['hand' + near] = holdAt(J, s); P['elbow' + near] = V3(s * .62, .75, .42); applyPose(c, P); hold(c, near === 'R' ? 'Right' : 'Left', s); grip(c, near === 'R' ? 'Left' : 'Right', V3(0, -.95, 0).addScaledVector(P.f, .3), P.r.clone().multiplyScalar(near === 'R' ? 1 : -1), .34, .25) }
    if (kind === 'pad') { const P = gait({ pos: V3(s * .6, 0, 0), yaw: 0, dist: 0, amp: 0, t: 0 }); J = V3(-.6, 1.12, .3); for (const [sd, k] of [['L', 1], ['R', -1]]) { P['hand' + sd] = V3(s * .6 + k * .1, 1.1, .22); P['elbow' + sd] = V3(s * .6 + k * .5, .9, -.3) } applyPose(c, P); for (const [sd, k] of [['Left', 1], ['Right', -1]]) grip(c, sd, V3(-k * .35, .1, .9), V3(-k * .7, .3, -.3), .75, .4) }
    if (kind === 'hold') { const h = c.b[(s < 0 ? 'Right' : 'Left') + 'Hand'].getWorldPosition(V3()), t = holdAt(J, s); console.log('MESS', n, 'Ziel', t.toArray().map(x => x.toFixed(3)).join(' '), 'Ist', h.toArray().map(x => x.toFixed(3)).join(' ')) }
    c.tick && c.tick(0) }
  scene.updateMatrixWorld(true); J.y -= .05; cam.position.copy(J).add(V3(...off)); cam.fov = fov; sun.position.copy(J).add(V3(1.2, 2.4, 3)); sun.target.position.copy(J);
  for (let k = 0; k < SUB; k++) { cam.setViewOffset(W, HH, (k * .618) % 1 - .5, ((k * .7549) % 1) - .5, W, HH); cam.lookAt(J); cam.updateProjectionMatrix(); renderer.render(scene, cam); ax.globalAlpha = 1 / (k + 1); ax.drawImage(renderer.domElement, 0, 0) } ax.globalAlpha = 1; return acc.toDataURL('image/jpeg', .93) };
(async () => { await loadAssets(); C = (({ michi, thor }) => ({ michi, thor }))(makeCouple(scene, [.4, .45, -.8])); window.C = C;
  U.uSun.value.set(.4, .5, .75).normalize(); const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vD; void main(){ vec3 d=normalize(vD); gl_FragColor=vec4(mix(vec3(.30,.26,.22),vec3(.85,.95,1.1),smoothstep(-.4,.9,d.y))+vec3(3.,2.6,2.)*pow(max(dot(d,normalize(vec3(-.7,.5,.5))),0.),8.),1.); }' })));
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(es, .02).texture; scene.environmentIntensity = .8; window.KCR_READY = 1 })().catch(e => console.error('INIT', e.stack || e));

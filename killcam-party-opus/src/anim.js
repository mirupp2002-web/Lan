// Posen-Engine: Körperrahmen (Wurzel), Wirbelsäule, Kopf, Bein-/Arm-IK, Waffe
import * as THREE from 'three';
import { V3, cl, lerp, sm, eio } from './util.js';
import { BASE, resetPose, pointBone, ik2, rotBone, curlHand, setWorldQuat } from './chars.js';

const UP = V3(0, 1, 0);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
export const quatYPR = (yaw = 0, pitch = 0, roll = 0, out = new THREE.Quaternion()) => out.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ'));
export const fwdOf = yaw => V3(Math.sin(yaw), 0, Math.cos(yaw));
export const rightOf = yaw => V3(-Math.cos(yaw), 0, Math.sin(yaw)); // Figur-rechts (= -x der Figur)
// Weltrotation, die +Z auf dir und +Y möglichst auf up legt
export function lookQ(dir, up = UP, out = new THREE.Quaternion()) {
  const z = dir.clone().normalize(), x = up.clone().cross(z); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize(); const y = z.clone().cross(x);
  const m = new THREE.Matrix4().makeBasis(x, y, z); return out.setFromRotationMatrix(m);
}
const RESTHIP = () => BASE.rest.Hips.wp;
export function placeBody(ch, hip, q) {
  ch.root.quaternion.copy(q); ch.root.position.copy(hip).sub(RESTHIP().clone().applyQuaternion(q)); ch.root.updateMatrixWorld(true);
}
const bodyToWorld = (ch, v) => ch.root.localToWorld(v.clone());
export const bodyDir = (ch, v) => v.clone().applyQuaternion(ch.root.quaternion);

// Pose anwenden. P: { hip:V3, q:Quaternion | yaw/pitch/roll, spine:[x,y,z], neck:[..], head:[..],
//   footL, footR (Weltziel Knöchel), kneeL, kneeR (Pole), toeL/toeR (Weltrichtung der Fußspitze), 
//   handL, handR (Weltziel), elbowL, elbowR (Pole), armL/armR: {u:V3,f:V3} Richtungen in Körperraum (falls keine Handziele), curlL, curlR, lookAt:V3, gun:{obj,aim,recoil,cant} }
export function applyPose(ch, P) {
  resetPose(ch);
  const q = P.q || quatYPR(P.yaw || 0, P.pitch || 0, P.roll || 0);
  placeBody(ch, P.hip, q);
  const s = P.spine || [0, 0, 0];
  rotBone(ch, 'Spine', s[0] * .28, s[1] * .28, s[2] * .28); rotBone(ch, 'Spine1', s[0] * .36, s[1] * .36, s[2] * .36); rotBone(ch, 'Spine2', s[0] * .36, s[1] * .36, s[2] * .36);
  const n = P.neck || [0, 0, 0]; rotBone(ch, 'Neck', n[0], n[1], n[2]);
  const h = P.head || [0, 0, 0]; rotBone(ch, 'Head', h[0], h[1], h[2]);
  // Blick auf ein Weltziel (zusätzlich)
  if (P.lookAt) { const hb = ch.b.Head; hb.updateWorldMatrix(true, false); const hp = hb.getWorldPosition(V3()); const want = P.lookAt.clone().sub(hp).normalize(); const fwd = V3(0, 0, 1).applyQuaternion(hb.getWorldQuaternion(_q)); const rot = _q2.setFromUnitVectors(fwd, want); const ang = 2 * Math.acos(Math.min(1, Math.abs(rot.w))); const mx = P.lookMax ?? 1.1; if (ang > mx) rot.slerp(_q.identity(), 1 - mx / ang); setWorldQuat(hb, rot.multiply(hb.getWorldQuaternion(new THREE.Quaternion()))) }
  // Waffe (nach Rumpf, vor Armen)
  let gunInfo = null;
  if (P.gun) gunInfo = placeGun(ch, P);
  // Beine
  const up = ch.b.LeftUpLeg; up.updateWorldMatrix(true, true);
  const legs = [['Left', P.footL, P.kneeL, P.toeL], ['Right', P.footR, P.kneeR, P.toeR]];
  for (const [sd, foot, knee, toe] of legs) {
    if (!foot) continue;
    const U = ch.b[sd + 'UpLeg'], L = ch.b[sd + 'Leg'], F = ch.b[sd + 'Foot'], T = ch.b[sd + 'ToeBase'];
    ik2(U, L, F, foot, knee || U.getWorldPosition(V3()).add(bodyDir(ch, V3(0, 0, 1))));
    if (toe) { F.updateWorldMatrix(true, true); pointBone(F, T, toe); }
    if (P.point) { F.updateWorldMatrix(true, true); const kp = L.getWorldPosition(V3()), fp = F.getWorldPosition(V3()), tp = T.getWorldPosition(V3()); const cur = tp.sub(fp).normalize(); pointBone(F, T, cur.lerp(fp.sub(kp).normalize(), P.point * .85)); }
  }
  // Arme
  const arms = [['Left', P.handL, P.elbowL, P.armL], ['Right', P.handR, P.elbowR, P.armR]];
  for (const [sd, hand, elbow, dirs] of arms) {
    const A = ch.b[sd + 'Arm'], FA = ch.b[sd + 'ForeArm'], H = ch.b[sd + 'Hand'];
    A.updateWorldMatrix(true, true);
    if (hand) ik2(A, FA, H, hand, elbow || A.getWorldPosition(V3()).add(bodyDir(ch, V3(sd === 'Left' ? .5 : -.5, -.8, -.2))));
    else if (dirs) { pointBone(A, FA, bodyDir(ch, dirs.u)); pointBone(FA, H, bodyDir(ch, dirs.f)) }
    else { pointBone(A, FA, bodyDir(ch, V3(sd === 'Left' ? .3 : -.3, -1, .05))); pointBone(FA, H, bodyDir(ch, V3(sd === 'Left' ? .15 : -.15, -1, .3))) }
  }
  if (P.curlL !== undefined) curlHand(ch, 'Left', P.curlL); if (P.curlR !== undefined) curlHand(ch, 'Right', P.curlR);
  ch.root.updateMatrixWorld(true);
}

// Waffe an die rechte Schulter, Hände greifen zu (Ziele werden in P eingetragen)
function placeGun(ch, P) {
  const G = P.gun, o = G.obj, u = o.userData;
  const sR = ch.b.RightArm.getWorldPosition(V3()), sL = ch.b.LeftArm.getWorldPosition(V3());
  const aim = G.aim.clone().normalize();
  const upv = V3(0, 1, 0).applyAxisAngle(aim, G.cant || 0);
  const R = lookQ(aim, upv);
  if (u.pistol) { // zweihändig vor der Brust
    const mid = sR.clone().lerp(sL, .5).add(V3(0, -.12, 0)).add(aim.clone().multiplyScalar(.5 - (G.recoil || 0) * .05));
    o.position.copy(mid); o.quaternion.copy(R); o.updateMatrixWorld(true);
    P.handR = o.localToWorld(u.grip.clone()); P.handL = o.localToWorld(u.grip.clone().add(V3(.05, -.0, .0))); P.elbowR = P.handR.clone().add(bodyDir(ch, V3(-.4, -.4, -.2))); P.elbowL = P.handL.clone().add(bodyDir(ch, V3(.4, -.4, -.2)));
  } else {
    const pocket = sR.clone().add(bodyDir(ch, V3(.045, -.045, .085)));
    const org = pocket.clone().sub(u.butt.clone().applyQuaternion(R)).sub(aim.clone().multiplyScalar((G.recoil || 0) * .045));
    o.position.copy(org); o.quaternion.copy(R); o.rotateX(-(G.recoil || 0) * .05); o.updateMatrixWorld(true);
    P.handR = o.localToWorld(u.grip.clone()); P.handL = o.localToWorld(u.fore.clone()); P.elbowR = sR.clone().add(bodyDir(ch, V3(-.2, -.5, -.35))); P.elbowL = sL.clone().add(bodyDir(ch, V3(.15, -.45, .25)));
  }
  P.curlR = .8; P.curlL = .7;
  return { R };
}

// ---------- Hilfen: Beine für Stand/Schießstand ----------
export const GROUND_ANKLE = .1;
export function standLegs(ch, hip, yaw, o = {}) {
  const f = fwdOf(yaw), r = rightOf(yaw), w = o.width ?? .2, st = o.stagger ?? 0, kick = o.knee ?? .5;
  const gl = hip.clone().add(r.clone().multiplyScalar(-w / 2)).add(f.clone().multiplyScalar(st)); gl.y = GROUND_ANKLE;
  const gr = hip.clone().add(r.clone().multiplyScalar(w / 2)).add(f.clone().multiplyScalar(-st)); gr.y = GROUND_ANKLE;
  return { footL: gl, footR: gr, kneeL: gl.clone().add(f.clone().multiplyScalar(1)).add(V3(0, .5, 0)), kneeR: gr.clone().add(f.clone().multiplyScalar(1)).add(V3(0, .5, 0)), toeL: f.clone().add(V3(0, -.35, 0)), toeR: f.clone().add(V3(0, -.35, 0)) };
}
export function lerpV(a, b, k) { return a.clone().lerp(b, k) }

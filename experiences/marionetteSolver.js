import * as THREE from 'three';

export const DEG = THREE.MathUtils.degToRad;
export const UP = new THREE.Vector3(0, 1, 0);
export const DOWN = new THREE.Vector3(0, -1, 0);

export const ANATOMY = {
  uArm: 0.54,
  fArm: 0.52,
  handLen: 0.20,
  thigh: 0.84,
  calf: 0.84,
  footLen: 0.26,
};

const SPINE_SEG_LENS = [0.22, 0.22, 0.20, 0.20, 0.12, 0.11, 0.11, 0.16];
const SPINE_NODE_MASS = [2.80, 1.50, 1.35, 1.50, 1.80, 0.55, 0.45, 0.70, 0.42];
const TOTAL_SPINE_MASS = SPINE_NODE_MASS.reduce((a, b) => a + b, 0);

const SPINE_SEG_ROM = [
  { flex: DEG(52), ext: DEG(52), lat: DEG(52), twist: DEG(180) },
  { flex: DEG(18), ext: DEG(13), lat: DEG(12), twist: DEG(6) },
  { flex: DEG(18), ext: DEG(13), lat: DEG(12), twist: DEG(8) },
  { flex: DEG(15), ext: DEG(12), lat: DEG(12), twist: DEG(16) },
  { flex: DEG(15), ext: DEG(12), lat: DEG(12), twist: DEG(16) },
  { flex: DEG(17), ext: DEG(18), lat: DEG(14), twist: DEG(22) },
  { flex: DEG(18), ext: DEG(20), lat: DEG(14), twist: DEG(25) },
  { flex: DEG(18), ext: DEG(22), lat: DEG(13), twist: DEG(25) },
];

const ROM = {
  shoulder: { internalRot: DEG(-75), externalRot: DEG(92) },
  elbow: { minFlexion: DEG(4), maxFlexion: DEG(144) },
  knee: { minFlexion: DEG(4), maxFlexion: DEG(138) },
};

export function safeNormalize(vec, fallback = new THREE.Vector3(0, 1, 0)) {
  const lenSq = vec.lengthSq();
  if (!Number.isFinite(lenSq) || lenSq < 1e-10) return vec.copy(fallback);
  return vec.divideScalar(Math.sqrt(lenSq));
}

export function remapSmooth(val, edgeA, edgeB) {
  const t = THREE.MathUtils.clamp((val - edgeA) / (edgeB - edgeA || 0.0001), 0, 1);
  return t * t * (3 - 2 * t);
}

function smoothMax(a, b, k = 0.06) {
  return 0.5 * (a + b + Math.sqrt((a - b) * (a - b) + k * k));
}

function smoothMin(a, b, k = 0.06) {
  return 0.5 * (a + b - Math.sqrt((a - b) * (a - b) + k * k));
}

export class SpringScalar {
  constructor(initial = 0) {
    this.val = initial;
    this.vel = 0;
  }
  step(goal, omega, dt, minLim = -Infinity, maxLim = Infinity) {
    const exp = Math.exp(-omega * dt);
    const d = this.val - goal;
    const c = this.vel + omega * d;
    this.val = goal + (d + c * dt) * exp;
    this.vel = (this.vel - c * omega * dt) * exp;
    if (this.val < minLim) {
      this.val = minLim;
      if (this.vel < 0) this.vel = 0;
    }
    if (this.val > maxLim) {
      this.val = maxLim;
      if (this.vel > 0) this.vel = 0;
    }
    return this.val;
  }
}

export class SpringVec3 {
  constructor(x = 0, y = 0, z = 0) {
    this.pos = new THREE.Vector3(x, y, z);
    this.vel = new THREE.Vector3();
  }
  step(goal, omega, dt, maxSpeed = Infinity) {
    const exp = Math.exp(-omega * dt);
    const dx = this.pos.x - goal.x;
    const dy = this.pos.y - goal.y;
    const dz = this.pos.z - goal.z;
    const cx = this.vel.x + omega * dx;
    const cy = this.vel.y + omega * dy;
    const cz = this.vel.z + omega * dz;
    this.pos.set(goal.x + (dx + cx * dt) * exp, goal.y + (dy + cy * dt) * exp, goal.z + (dz + cz * dt) * exp);
    this.vel.set((this.vel.x - cx * omega * dt) * exp, (this.vel.y - cy * omega * dt) * exp, (this.vel.z - cz * omega * dt) * exp);
    if (maxSpeed < Infinity && this.vel.lengthSq() > maxSpeed * maxSpeed) this.vel.setLength(maxSpeed);
    return this.pos;
  }
}

export class SpringUnitDir {
  constructor(x = 0, y = -1, z = 0) {
    this.dir = safeNormalize(new THREE.Vector3(x, y, z), new THREE.Vector3(0, -1, 0));
    this.vel = new THREE.Vector3();
  }
  step(goalDir, omega, dt, maxAngularRate = 4.2) {
    const exp = Math.exp(-omega * dt);
    const dx = this.dir.x - goalDir.x;
    const dy = this.dir.y - goalDir.y;
    const dz = this.dir.z - goalDir.z;
    const cx = this.vel.x + omega * dx;
    const cy = this.vel.y + omega * dy;
    const cz = this.vel.z + omega * dz;
    this.dir.set(goalDir.x + (dx + cx * dt) * exp, goalDir.y + (dy + cy * dt) * exp, goalDir.z + (dz + cz * dt) * exp);
    this.vel.set((this.vel.x - cx * omega * dt) * exp, (this.vel.y - cy * omega * dt) * exp, (this.vel.z - cz * omega * dt) * exp);
    safeNormalize(this.dir, new THREE.Vector3(0, -1, 0));
    this.vel.addScaledVector(this.dir, -this.vel.dot(this.dir));
    if (this.vel.lengthSq() > maxAngularRate * maxAngularRate) this.vel.setLength(maxAngularRate);
    return this.dir;
  }
}

const distForFlex = (L1, L2, fl) =>
  Math.sqrt(Math.max(0.001, L1 * L1 + L2 * L2 - 2 * L1 * L2 * Math.cos(Math.PI - fl)));

function clampHumerus(dL, side) {
  const lat = smoothMax(dL.x * side, -0.72, 0.05);
  const up = smoothMin(dL.y, 0.985, 0.03);
  const backFloor = THREE.MathUtils.lerp(-0.81, -0.24, remapSmooth(up, -0.40, 0.55));
  const crossT = remapSmooth(lat, 0.08, -0.52) * (1 - remapSmooth(up, 0.42, 0.90));
  const reqFwd = Math.max(
    THREE.MathUtils.lerp(backFloor, 0.50, crossT),
    lat > 0.22 ? Math.max(backFloor, -0.76 * lat) : backFloor
  );
  return safeNormalize(new THREE.Vector3(lat * side, up, smoothMax(dL.z, reqFwd, 0.06)), DOWN);
}

function stepArm(st, shW, tgtW, thoQ, side, omega, maxW, dt, palmUp, outElb, outHnd, outFDir, outPNorm) {
  const L1 = ANATOMY.uArm;
  const L2 = ANATOMY.fArm;
  const raw = tgtW.clone().sub(shW).applyQuaternion(thoQ.clone().invert());
  const tLat = smoothMax(raw.x * side, -0.72, 0.06);
  const crossT = remapSmooth(tLat, 0.10, -0.48) * (1 - remapSmooth(raw.y, 0.45, 0.92));
  const safeTgt = new THREE.Vector3(
    tLat * side,
    raw.y,
    smoothMax(raw.z, THREE.MathUtils.lerp(-0.78, 0.28, crossT), 0.07)
  );

  const d = THREE.MathUtils.clamp(
    safeTgt.length() || 0.001,
    distForFlex(L1, L2, ROM.elbow.maxFlexion),
    distForFlex(L1, L2, ROM.elbow.minFlexion)
  );
  const goalFlex = THREE.MathUtils.clamp(
    Math.PI - Math.acos(THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)),
    ROM.elbow.minFlexion,
    ROM.elbow.maxFlexion
  );

  const highT = remapSmooth(safeTgt.y, 0.05, 0.85);
  const pole = safeNormalize(
    new THREE.Vector3(
      THREE.MathUtils.lerp(0.60 + highT * 0.25 - crossT * 0.35, 0.25, palmUp) * side,
      THREE.MathUtils.lerp(-0.72, -0.92, palmUp),
      THREE.MathUtils.lerp(-0.36 + crossT * 0.48, -0.35, palmUp)
    )
  ).lerp(st.lastOlec, 0.20);
  safeNormalize(pole);

  const chord = safeNormalize(safeTgt.clone(), DOWN);
  const cosA = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const bend = pole.clone().addScaledVector(chord, -pole.dot(chord));
  if (bend.lengthSq() < 1e-6) bend.set(side, -1, 0);
  safeNormalize(bend);

  const goalU = clampHumerus(safeNormalize(chord.clone().multiplyScalar(cosA).addScaledVector(bend, sinA), DOWN), side);
  const neutralOlec = new THREE.Vector3(0.36 * side, 0, -0.933).normalize();
  const refOlec = neutralOlec.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(DOWN, goalU));
  const wantF = safeTgt.clone().addScaledVector(goalU, -L1);
  const candOlec = wantF.clone().negate().addScaledVector(goalU, wantF.dot(goalU));

  const defSup = THREE.MathUtils.lerp(DEG(16), DEG(58), palmUp);
  let goalRot = defSup;
  if (candOlec.lengthSq() > 0.0004) {
    candOlec.normalize();
    const rawTw = Math.atan2(
      new THREE.Vector3().crossVectors(refOlec, candOlec).dot(goalU),
      THREE.MathUtils.clamp(refOlec.dot(candOlec), -1, 1)
    );
    const bw = remapSmooth(goalFlex, DEG(5), DEG(26)) * (1 - palmUp * 0.65);
    goalRot = THREE.MathUtils.clamp(
      THREE.MathUtils.lerp(defSup, -side * rawTw, bw),
      ROM.shoulder.internalRot,
      ROM.shoulder.externalRot
    );
  }

  const curU = clampHumerus(st.uSpring.step(goalU, omega, dt, maxW), side);
  st.uSpring.dir.copy(curU);
  const curRot = st.twistSpring.step(goalRot, omega * 0.95, dt, ROM.shoulder.internalRot, ROM.shoulder.externalRot);
  const curFl = st.flexSpring.step(goalFlex, omega * 1.15, dt, ROM.elbow.minFlexion, ROM.elbow.maxFlexion);

  const curOlec = safeNormalize(
    neutralOlec.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(DOWN, curU)).applyAxisAngle(curU, -side * curRot),
    neutralOlec
  );
  st.lastOlec.copy(curOlec);
  const curF = safeNormalize(curU.clone().multiplyScalar(Math.cos(curFl)).addScaledVector(curOlec, -Math.sin(curFl)), DOWN);

  const elbL = curU.clone().multiplyScalar(L1);
  const hndL = elbL.clone().addScaledVector(curF, L2);
  outElb.copy(elbL).applyQuaternion(thoQ).add(shW);
  outHnd.copy(hndL).applyQuaternion(thoQ).add(shW);
  safeNormalize(outFDir.copy(curF).applyQuaternion(thoQ), DOWN);
  safeNormalize(outPNorm.copy(curOlec).negate().applyQuaternion(thoQ), UP);
}

function stepLeg(st, hipW, tgtW, pelQ, side, omega, maxW, dt, floorY, outKnee, outFoot) {
  const L1 = ANATOMY.thigh;
  const L2 = ANATOMY.calf;
  const safeTgt = tgtW.clone().sub(hipW).applyQuaternion(pelQ.clone().invert());
  const d = THREE.MathUtils.clamp(
    safeTgt.length() || 0.001,
    distForFlex(L1, L2, ROM.knee.maxFlexion),
    distForFlex(L1, L2, ROM.knee.minFlexion)
  );
  const goalFl = THREE.MathUtils.clamp(
    Math.PI - Math.acos(THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)),
    ROM.knee.minFlexion,
    ROM.knee.maxFlexion
  );

  const pole = new THREE.Vector3(0.22 * side, 0.12, 0.968).normalize();
  const chord = safeNormalize(safeTgt.clone(), DOWN);
  const cosA = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const bend = safeNormalize(pole.clone().addScaledVector(chord, -pole.dot(chord)), new THREE.Vector3(0, 0, 1));

  const rawU = safeNormalize(chord.clone().multiplyScalar(cosA).addScaledVector(bend, sinA), DOWN);
  const clampFemur = (v) =>
    safeNormalize(
      new THREE.Vector3(
        smoothMin(smoothMax(v.x * side, -0.15, 0.04), 0.82, 0.05) * side,
        smoothMin(v.y, 0.62, 0.05),
        smoothMax(v.z, -0.62, 0.05)
      ),
      DOWN
    );
  const goalU = clampFemur(rawU);

  const curU = clampFemur(st.uSpring.step(goalU, omega, dt, maxW));
  st.uSpring.dir.copy(curU);
  const curFl = st.flexSpring.step(goalFl, omega * 1.1, dt, ROM.knee.minFlexion, ROM.knee.maxFlexion);

  const patella = safeNormalize(
    new THREE.Vector3(0.20 * side, 0, 0.980)
      .normalize()
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(DOWN, curU))
      .applyAxisAngle(curU, side * DEG(12))
  );
  const shin = safeNormalize(curU.clone().multiplyScalar(Math.cos(curFl)).addScaledVector(patella, -Math.sin(curFl)), DOWN);

  const kL = curU.clone().multiplyScalar(L1);
  const fL = kL.clone().addScaledVector(shin, L2);
  outKnee.copy(kL).applyQuaternion(pelQ).add(hipW);
  outFoot.copy(fL).applyQuaternion(pelQ).add(hipW);
  if (outFoot.y < floorY + 0.12) outFoot.y = floorY + 0.12;
}

function clampVertebra(uW, parentQ, rom) {
  const vL = uW.clone().applyQuaternion(parentQ.clone().invert());
  if (!Number.isFinite(vL.y) || vL.y <= 0.08) vL.y = 0.08;
  let aSag = Math.atan2(vL.z, vL.y);
  let aLat = Math.atan2(-vL.x, vL.y);
  const r = Math.hypot(aSag / (aSag >= 0 ? rom.flex : rom.ext), aLat / rom.lat);
  if (r > 1) {
    aSag /= r;
    aLat /= r;
  }
  const cL = safeNormalize(new THREE.Vector3(-Math.tan(aLat), 1, Math.tan(aSag)), UP);
  return { clampedLocal: cL, clampedWorld: safeNormalize(cL.clone().applyQuaternion(parentQ), UP), wasClamped: r > 1 };
}

export function createMarionetteSolverState(floatPelvisY) {
  const spineNodes = [];
  let accY = floatPelvisY;
  for (let i = 0; i <= 8; i++) {
    spineNodes.push({
      pos: new THREE.Vector3(0, accY, 0),
      prev: new THREE.Vector3(0, accY, 0),
      vel: new THREE.Vector3(),
      baseMass: SPINE_NODE_MASS[i],
    });
    if (i < 8) accY += SPINE_SEG_LENS[i];
  }

  const twistSprings = Array.from({ length: 8 }, () => new SpringScalar(0));
  const spineBoneQuats = Array.from({ length: 8 }, () => new THREE.Quaternion());
  const idealNodes = Array.from({ length: 9 }, () => new THREE.Vector3());

  const dancer = {
    pelvis: new THREE.Vector3(0, floatPelvisY, 0),
    chest: new THREE.Vector3(),
    head: new THREE.Vector3(),
    headCenter: new THREE.Vector3(),
    pelvisQuat: new THREE.Quaternion(),
    upperThoraxQuat: new THREE.Quaternion(),
    headQuat: new THREE.Quaternion(),
    shoulderL: new THREE.Vector3(),
    elbowL: new THREE.Vector3(),
    handL: new THREE.Vector3(-0.62, floatPelvisY + 0.22, 0.16),
    shoulderR: new THREE.Vector3(),
    elbowR: new THREE.Vector3(),
    handR: new THREE.Vector3(0.62, floatPelvisY + 0.25, 0.16),
    forearmDirL: new THREE.Vector3(0, -1, 0),
    palmNormL: new THREE.Vector3(0, 1, 0),
    forearmDirR: new THREE.Vector3(0, -1, 0),
    palmNormR: new THREE.Vector3(0, 1, 0),
    hipL: new THREE.Vector3(),
    kneeL: new THREE.Vector3(),
    footL: new THREE.Vector3(-0.18, floatPelvisY - 1.66, 0.04),
    hipR: new THREE.Vector3(),
    kneeR: new THREE.Vector3(),
    footR: new THREE.Vector3(0.18, floatPelvisY - 1.44, 0.12),
    trailHL: new SpringVec3(-0.62, floatPelvisY + 0.22, 0.16),
    trailHR: new SpringVec3(0.62, floatPelvisY + 0.25, 0.16),
    trailFL: new SpringVec3(-0.18, floatPelvisY - 1.66, 0.04),
    trailFR: new SpringVec3(0.18, floatPelvisY - 1.44, 0.12),
    armL: {
      uSpring: new SpringUnitDir(-0.42, -0.89, 0.12),
      twistSpring: new SpringScalar(DEG(24)),
      flexSpring: new SpringScalar(DEG(22)),
      lastOlec: new THREE.Vector3(-0.36, 0, -0.933),
    },
    armR: {
      uSpring: new SpringUnitDir(0.42, -0.89, 0.12),
      twistSpring: new SpringScalar(DEG(24)),
      flexSpring: new SpringScalar(DEG(22)),
      lastOlec: new THREE.Vector3(0.36, 0, -0.933),
    },
    legL: { uSpring: new SpringUnitDir(-0.04, -0.99, 0.06), flexSpring: new SpringScalar(DEG(14)) },
    legR: { uSpring: new SpringUnitDir(0.04, -0.92, 0.38), flexSpring: new SpringScalar(DEG(42)) },
  };

  function syncDancerJoints() {
    dancer.pelvis.copy(spineNodes[0].pos);
    dancer.pelvisQuat.copy(spineBoneQuats[0]);
    dancer.chest.set(0, 0.10, 0.05).applyQuaternion(spineBoneQuats[3]).add(spineNodes[3].pos);
    dancer.upperThoraxQuat.copy(spineBoneQuats[4]);
    dancer.shoulderL.set(-0.27, 0.02, -0.01).applyQuaternion(spineBoneQuats[4]).add(spineNodes[4].pos);
    dancer.shoulderR.set(0.27, 0.02, -0.01).applyQuaternion(spineBoneQuats[4]).add(spineNodes[4].pos);
    dancer.hipL.set(-0.155, -0.04, 0).applyQuaternion(spineBoneQuats[0]).add(spineNodes[0].pos);
    dancer.hipR.set(0.155, -0.04, 0).applyQuaternion(spineBoneQuats[0]).add(spineNodes[0].pos);
    dancer.head.copy(spineNodes[7].pos);
    dancer.headQuat.copy(spineBoneQuats[7]);
    dancer.headCenter.set(0, 0.08, 0.02).applyQuaternion(spineBoneQuats[7]).add(spineNodes[7].pos);
  }

  syncDancerJoints();

  return { spineNodes, twistSprings, spineBoneQuats, idealNodes, dancer, syncDancerJoints };
}

export function calibrateAnatomyFromCharacter(character) {
  character.resetPose(1);
  character.root.updateMatrixWorld(true);

  const pShL = character.getBoneWorldPos('L_Shoulder_Ball');
  const pShR = character.getBoneWorldPos('R_Shoulder_Ball');
  const pElL = character.getBoneWorldPos('L_Elbow');
  const pWrL = character.getBoneWorldPos('L_Wrist');
  const pThL = character.getBoneWorldPos('L_Thigh_Ball');
  const pKnL = character.getBoneWorldPos('L_Knee_Down');
  const pAnL = character.getBoneWorldPos('L_Ankle');

  if (pShL.distanceTo(pElL) > 0.05) ANATOMY.uArm = pShL.distanceTo(pElL);
  if (pElL.distanceTo(pWrL) > 0.05) ANATOMY.fArm = pElL.distanceTo(pWrL);
  if (pThL.distanceTo(pKnL) > 0.05) ANATOMY.thigh = pThL.distanceTo(pKnL);
  if (pKnL.distanceTo(pAnL) > 0.05) ANATOMY.calf = pKnL.distanceTo(pAnL);

  const charPelvisRestLocalPos = character.getBoneWorldPos('Pelvis', new THREE.Vector3(0, 1.65, 0));

  // Se a personagem olha para +Z, o lado esquerdo da tela (-X, stageL) corresponde ao lado direito anatômico ('R')
  const anatLeftIsPosX = pShL.x >= pShR.x;
  return {
    charPelvisRestLocalPos,
    stageLeftPrefix: anatLeftIsPosX ? 'R' : 'L',
    stageRightPrefix: anatLeftIsPosX ? 'L' : 'R',
  };
}

export function stepBiomechanics({
  solver,
  state,
  t,
  dt,
  floorY,
  floatPelvisY,
  theftHandPhase = 0,
  theftReleaseArms = 0,
}) {
  const { spineNodes, twistSprings, spineBoneQuats, idealNodes, dancer, syncDancerJoints } = solver;
  const visc = 1.15;
  const rebel = 1.25;
  const ruptureMem =
    state.mode === 'LIBERATED_FINAL' || state.mode === 'CURSOR_THEFT' ? 0 : state.ruptureCount / 3;

  const yankEnv =
    state.yankTimer > 0 && state.yankDuration > 0
      ? remapSmooth(state.yankDuration - state.yankTimer, 0, 0.09) *
        remapSmooth(state.yankTimer, 0, 0.28) *
        state.yankPower
      : 0;
  const recoilShield =
    state.mode === 'RUPTURE_RECOIL'
      ? remapSmooth(state.recoilDuration - state.recoilTimer, 0, 0.12) *
        remapSmooth(state.recoilTimer, 0, 0.75)
      : 0;

  const targetSov =
    state.mode === 'LIBERATED_FINAL' ? 1 : state.mode === 'CURSOR_THEFT' ? theftReleaseArms : 0;
  const sovW = state.sovereignBlend.step(targetSov, 2.8 / visc, dt, 0, 1);

  const isFreeOrTheft =
    state.mode === 'LIBERATED_FINAL' || state.mode === 'RUPTURE_RECOIL' || state.mode === 'CURSOR_THEFT';
  const irritation = isFreeOrTheft ? 0 : 1 - state.patience;
  const intensity = THREE.MathUtils.clamp(
    state.pullAggression * 0.65 + irritation * 0.75 + ruptureMem * 0.2,
    0,
    1
  );
  const burst = Math.max(yankEnv, recoilShield);

  const uPos = state.anchorSpring.step(state.rawUserAnchor, 6.8 / visc, dt, 7.0);
  const grabW = state.grabBlend.step(
    state.grabbedId ? 1 : 0,
    state.grabbedId ? 5.8 / visc : 2.8 / visc,
    dt,
    0,
    1
  );
  const shieldW = THREE.MathUtils.clamp(
    Math.max(yankEnv, recoilShield * 0.95, (1 - grabW) * state.lingeringGuard * 0.85),
    0,
    1
  );

  const floatWave = Math.sin(t * 0.95);
  const restPelvis = new THREE.Vector3(0, floatPelvisY + floatWave * 0.07, 0);
  const sovereignPelvis = new THREE.Vector3(0, floatPelvisY + 0.22 + Math.sin(t * 1.05) * 0.055, 0.08);
  if (sovW > 0.001) restPelvis.lerp(sovereignPelvis, sovW);

  const postP = [DEG(-2), DEG(-2), DEG(2.5), DEG(2.5), DEG(-0.5), DEG(-0.5), 0, 0];
  const goalTw = [0, 0, 0, 0, 0, 0, 0, 0];
  const pullDir = safeNormalize(
    uPos.clone().sub(new THREE.Vector3(0, floatPelvisY + 0.45, 0)),
    new THREE.Vector3(1, 0, 0)
  );

  if (shieldW > 0.01 || (grabW > 0.01 && state.mode === 'STRUGGLING')) {
    const defC = (shieldW * 0.95 + grabW * intensity * 0.35) * (1 - sovW);
    postP[1] += DEG(5) * defC;
    postP[2] += DEG(8) * defC;
    postP[3] += DEG(9) * defC;
    postP[4] += DEG(8) * defC;
    postP[5] += DEG(6) * defC;
    postP[6] += DEG(4) * defC;
    postP[7] -= DEG(8) * defC;
    if (state.lastActiveId === 'handL' || state.lastActiveId === 'handR') {
      const sgn = state.lastActiveId === 'handL' ? 1 : -1;
      const tw = THREE.MathUtils.lerp(sgn * DEG(7), -sgn * DEG(14), shieldW) * (1 - sovW);
      const act = Math.max(grabW, shieldW);
      goalTw[2] += tw * 0.5 * act;
      goalTw[3] += tw * act;
      goalTw[4] += tw * act;
      goalTw[6] -= tw * 0.85 * shieldW;
      goalTw[7] -= tw * 0.85 * shieldW;
    }
  }

  if (state.mode === 'CURSOR_THEFT' && theftReleaseArms < 0.8) {
    const lookWeight = 1 - theftReleaseArms;
    const sideSign = state.theftHand === 'L' ? 1 : -1;
    postP[6] += DEG(10) * lookWeight;
    postP[7] += DEG(12) * lookWeight;
    goalTw[6] += sideSign * DEG(14) * lookWeight;
    goalTw[7] += sideSign * DEG(18) * lookWeight;
  }

  if (sovW > 0.001) {
    const sovP = [DEG(2), DEG(1), DEG(-1.5), DEG(-3.5), DEG(-2), DEG(-2), DEG(-3.5), DEG(-3.5)];
    for (let i = 0; i < 8; i++) {
      postP[i] = THREE.MathUtils.lerp(postP[i], sovP[i], sovW);
      goalTw[i] *= 1 - sovW;
    }
  }

  const twOmega = THREE.MathUtils.lerp((4.4 / visc) * (1 + intensity * 0.5), 12.0 / visc, burst);
  const curTw = twistSprings.map((sp, i) =>
    sp.step(goalTw[i], twOmega, dt, -SPINE_SEG_ROM[i].twist, SPINE_SEG_ROM[i].twist)
  );

  idealNodes[0].copy(restPelvis);
  const idQ = new THREE.Quaternion().setFromAxisAngle(UP, curTw[0]);
  for (let i = 0; i < 8; i++) {
    idQ.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(postP[i], i === 0 ? 0 : curTw[i], 0, 'YXZ')));
    idealNodes[i + 1].copy(idealNodes[i]).addScaledVector(UP.clone().applyQuaternion(idQ), SPINE_SEG_LENS[i]);
  }
  const idealCOM = new THREE.Vector3();
  for (let i = 0; i <= 8; i++) idealCOM.addScaledVector(idealNodes[i], SPINE_NODE_MASS[i] / TOTAL_SPINE_MASS);

  const subDt = Math.max(dt / 2, 0.001);
  const decay = Math.exp(-(6.8 / visc) * subDt);
  const rightOmega =
    (isFreeOrTheft
      ? 4.6
      : state.grabbedId
        ? THREE.MathUtils.lerp(2.2, 5.2, Math.max(intensity, yankEnv))
        : 4.2) / visc;
  const rightK = rightOmega * rightOmega;

  for (let step = 0; step < 2; step++) {
    for (let i = 0; i <= 8; i++) {
      spineNodes[i].prev.copy(spineNodes[i].pos);
      spineNodes[i].vel.multiplyScalar(decay);
    }
    const curCOM = new THREE.Vector3();
    for (let i = 0; i <= 8; i++) curCOM.addScaledVector(spineNodes[i].pos, spineNodes[i].baseMass / TOTAL_SPINE_MASS);
    for (let i = 0; i <= 8; i++) {
      const upPos = curCOM.clone().add(idealNodes[i]).sub(idealCOM);
      spineNodes[i].vel.addScaledVector(upPos.sub(spineNodes[i].pos), rightK * subDt);
    }

    const counterOff =
      grabW > 0.02 && state.mode === 'STRUGGLING'
        ? pullDir.clone().multiplyScalar(-(0.08 + intensity * 0.82 + yankEnv * 0.65) * rebel * grabW)
        : new THREE.Vector3();
    const comOmega =
      (state.mode === 'LIBERATED_FINAL'
        ? 3.8
        : state.grabbedId
          ? THREE.MathUtils.lerp(0.95, 3.8, Math.max(intensity, yankEnv))
          : 3.3) / visc;
    const comAcc = idealCOM.clone().add(counterOff).sub(curCOM).multiplyScalar(comOmega * comOmega);
    for (let i = 0; i <= 8; i++) spineNodes[i].vel.addScaledVector(comAcc, subDt);

    const invM = spineNodes.map((n) => 1 / n.baseMass);
    if (grabW > 0.01 && state.mode === 'STRUGGLING') {
      const gId = state.lastActiveId;
      const effRes = THREE.MathUtils.lerp(THREE.MathUtils.clamp(0.08 + intensity * 0.48, 0.06, 0.58), 0.96, yankEnv);
      const auth = (1 - effRes) * grabW;
      if (gId === 'head') {
        const hTgt = uPos.clone().lerp(curCOM.clone().add(idealNodes[7]).sub(idealCOM), effRes);
        const pD = hTgt.sub(spineNodes[7].pos.clone().lerp(spineNodes[8].pos, 0.5));
        spineNodes[8].vel.addScaledVector(pD, (32 / visc) * grabW * subDt);
        spineNodes[7].vel.addScaledVector(pD, (28 / visc) * grabW * subDt);
        invM[7] *= 1 - 0.75 * auth;
        invM[8] *= 1 - 0.75 * auth;
      } else if (gId === 'chest') {
        const pD = uPos.clone().lerp(curCOM.clone().add(idealNodes[3]).sub(idealCOM), effRes).sub(spineNodes[3].pos);
        spineNodes[3].vel.addScaledVector(pD, (32 / visc) * grabW * subDt);
        invM[3] *= 1 - 0.78 * auth;
      } else if (gId === 'pelvis') {
        const pD = uPos.clone().lerp(curCOM.clone().add(idealNodes[0]).sub(idealCOM), effRes).sub(spineNodes[0].pos);
        spineNodes[0].vel.addScaledVector(pD, (32 / visc) * grabW * subDt);
        invM[0] *= 1 - 0.78 * auth;
      } else if (gId === 'handL' || gId === 'handR') {
        const sh = gId === 'handL' ? dancer.shoulderL : dancer.shoulderR;
        const armV = uPos.clone().lerp(sh, effRes).sub(sh);
        const dist = armV.length();
        const maxA = ANATOMY.uArm + ANATOMY.fArm;
        const fTug = (0.28 + 0.72 * remapSmooth(dist, 0.5, maxA * 0.94)) * (1 - yankEnv * 0.85);
        const force = safeNormalize(armV.clone(), new THREE.Vector3(1, 0, 0)).multiplyScalar(
          (dist * 8 * fTug + Math.max(0, dist - maxA * 0.88) * (1 - yankEnv) * 26) / visc
        );
        spineNodes[4].vel.addScaledVector(force, (grabW * subDt) / spineNodes[4].baseMass);
        spineNodes[3].vel.addScaledVector(force, (0.45 * grabW * subDt) / spineNodes[3].baseMass);
      } else if (gId === 'footL' || gId === 'footR') {
        const hp = gId === 'footL' ? dancer.hipL : dancer.hipR;
        const legV = uPos.clone().lerp(hp, effRes).sub(hp);
        const dist = legV.length();
        const maxL = ANATOMY.thigh + ANATOMY.calf;
        const force = safeNormalize(legV.clone(), DOWN).multiplyScalar(
          (dist * 7 * (1 - yankEnv * 0.85) + Math.max(0, dist - maxL * 0.88) * (1 - yankEnv) * 24) / visc
        );
        spineNodes[0].vel.addScaledVector(force, (grabW * subDt) / spineNodes[0].baseMass);
      }
    }

    for (let i = 0; i <= 8; i++) spineNodes[i].pos.addScaledVector(spineNodes[i].vel, subDt);

    const delta = new THREE.Vector3();
    const wYRef = new THREE.Quaternion().setFromAxisAngle(UP, curTw[0]);
    for (let it = 0; it < 10; it++) {
      for (let i = 0; i < 8; i++) {
        delta.subVectors(spineNodes[i + 1].pos, spineNodes[i].pos);
        const d = delta.length();
        if (d > 1e-6) {
          const err = (d - SPINE_SEG_LENS[i]) / d;
          const wA = invM[i];
          const wB = invM[i + 1];
          const ws = wA + wB || 1;
          spineNodes[i].pos.addScaledVector(delta, err * (wA / ws));
          spineNodes[i + 1].pos.addScaledVector(delta, -err * (wB / ws));
        }
      }
      let pQ = wYRef.clone();
      for (let i = 0; i < 8; i++) {
        const uC = safeNormalize(new THREE.Vector3().subVectors(spineNodes[i + 1].pos, spineNodes[i].pos), UP);
        const { clampedLocal, clampedWorld, wasClamped } = clampVertebra(uC, pQ, SPINE_SEG_ROM[i]);
        if (wasClamped) {
          const corr = clampedWorld.clone().sub(uC).multiplyScalar(SPINE_SEG_LENS[i]);
          if (i === 0) {
            const w0 = invM[0];
            const w1 = invM[1];
            const ws = w0 + w1 || 1;
            spineNodes[0].pos.addScaledVector(corr, (-w0 / ws) * 0.6);
            spineNodes[1].pos.addScaledVector(corr, (w1 / ws) * 0.6);
          } else {
            const wA = invM[i - 1];
            const wB = invM[i];
            const wC = invM[i + 1];
            const lam = 0.45 / (wC + 2 * wB + (2 * wB + wA) * (SPINE_SEG_LENS[i] / SPINE_SEG_LENS[i - 1]) || 1);
            spineNodes[i - 1].pos.addScaledVector(corr, wA * lam);
            spineNodes[i].pos.addScaledVector(corr, -2 * wB * lam);
            spineNodes[i + 1].pos.addScaledVector(corr, wC * lam);
          }
        }
        const locD = wasClamped ? clampedLocal : safeNormalize(uC.clone().applyQuaternion(pQ.clone().invert()), UP);
        pQ = pQ
          .clone()
          .multiply(new THREE.Quaternion().setFromUnitVectors(UP, locD))
          .multiply(new THREE.Quaternion().setFromAxisAngle(UP, i === 0 ? 0 : curTw[i]));
      }
    }
    for (let i = 0; i <= 8; i++) {
      spineNodes[i].vel.subVectors(spineNodes[i].pos, spineNodes[i].prev).divideScalar(subDt);
      if (spineNodes[i].vel.lengthSq() > 36) spineNodes[i].vel.setLength(6);
    }
  }

  const pWQ = new THREE.Quaternion().setFromAxisAngle(UP, curTw[0]);
  for (let i = 0; i < 8; i++) {
    const uS = safeNormalize(new THREE.Vector3().subVectors(spineNodes[i + 1].pos, spineNodes[i].pos), UP);
    const { clampedLocal } = clampVertebra(uS, pWQ, SPINE_SEG_ROM[i]);
    const qLoc = new THREE.Quaternion()
      .setFromUnitVectors(UP, clampedLocal)
      .multiply(new THREE.Quaternion().setFromAxisAngle(UP, i === 0 ? 0 : curTw[i]));
    if (i === 0) {
      spineBoneQuats[0].copy(pWQ).multiply(qLoc);
      pWQ.copy(spineBoneQuats[0]);
    } else {
      pWQ.multiply(qLoc);
      spineBoneQuats[i].copy(pWQ);
    }
  }
  syncDancerJoints();

  const tUp = new THREE.Vector3(0, 1, 0).applyQuaternion(dancer.upperThoraxQuat);
  const tRight = new THREE.Vector3(1, 0, 0).applyQuaternion(dancer.upperThoraxQuat);
  const tFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(dancer.upperThoraxQuat);
  const pUp = new THREE.Vector3(0, 1, 0).applyQuaternion(dancer.pelvisQuat);
  const pRight = new THREE.Vector3(1, 0, 0).applyQuaternion(dancer.pelvisQuat);
  const pFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(dancer.pelvisQuat);

  const natHL = dancer.shoulderL.clone().addScaledVector(tRight, -0.36).addScaledVector(tUp, -0.52).addScaledVector(tFwd, 0.16);
  const natHR = dancer.shoulderR.clone().addScaledVector(tRight, 0.36).addScaledVector(tUp, -0.52).addScaledVector(tFwd, 0.16);
  const natFL = dancer.hipL.clone().addScaledVector(pUp, -1.62).addScaledVector(pRight, -0.05).addScaledVector(pFwd, 0.04);
  const natFR = dancer.hipR.clone().addScaledVector(pUp, -1.38).addScaledVector(pRight, 0.05).addScaledVector(pFwd, 0.14);

  const gHL = dancer.chest.clone().addScaledVector(tFwd, 0.25).addScaledVector(tRight, 0.10).addScaledVector(tUp, 0.06);
  const gHR = dancer.chest.clone().addScaledVector(tFwd, 0.28).addScaledVector(tRight, -0.10).addScaledVector(tUp, 0.04);
  const gFL = dancer.hipL.clone().addScaledVector(pUp, -1.56).addScaledVector(pRight, -0.04).addScaledVector(pFwd, 0.10);
  const gFR = dancer.hipR.clone().addScaledVector(pUp, -0.96).addScaledVector(pRight, 0.04).addScaledVector(pFwd, 0.38);

  const passShield = Math.max(recoilShield, (1 - grabW) * state.lingeringGuard * 0.85);
  if (passShield > 0.005) {
    natHL.lerp(gHL, passShield);
    natHR.lerp(gHR, passShield);
    natFL.lerp(gFL, passShield * 0.7);
    natFR.lerp(gFR, passShield * 0.7);
  }

  if (sovW > 0.002) {
    const sb = Math.sin(t * 1.05) * 0.035;
    const openArmL = dancer.shoulderL.clone().addScaledVector(tRight, -1.04).addScaledVector(tUp, -0.16 + sb).addScaledVector(tFwd, 0.18);
    const openArmR = dancer.shoulderR.clone().addScaledVector(tRight, 1.04).addScaledVector(tUp, -0.16 + sb).addScaledVector(tFwd, 0.18);
    natHL.lerp(openArmL, sovW);
    natHR.lerp(openArmR, sovW);
    natFL.lerp(dancer.hipL.clone().addScaledVector(pUp, -1.64).addScaledVector(pRight, -0.06).addScaledVector(pFwd, 0.04), sovW);
    natFR.lerp(dancer.hipR.clone().addScaledVector(pUp, -1.05 + sb).addScaledVector(pRight, 0.06).addScaledVector(pFwd, 0.22), sovW);
  }

  dancer.trailHL.step(natHL, THREE.MathUtils.lerp(2.6, 10.5, passShield) / visc, dt, 7);
  dancer.trailHR.step(natHR, THREE.MathUtils.lerp(2.6, 10.5, passShield) / visc, dt, 7);
  dancer.trailFL.step(natFL, THREE.MathUtils.lerp(2.1, 8.5, passShield) / visc, dt, 6.5);
  dancer.trailFR.step(natFR, THREE.MathUtils.lerp(2.1, 8.5, passShield) / visc, dt, 6.5);

  const tgtHL = dancer.trailHL.pos.clone();
  const tgtHR = dancer.trailHR.pos.clone();
  const tgtFL = dancer.trailFL.pos.clone();
  const tgtFR = dancer.trailFR.pos.clone();

  if (grabW > 0.005 && state.mode === 'STRUGGLING') {
    const gId = state.lastActiveId;
    const actW = grabW * (1 - sovW);
    const baseTug = THREE.MathUtils.clamp(0.08 + irritation * 0.44 + state.pullAggression * 0.22, 0.06, 0.62);
    if (gId === 'handL' || gId === 'handR') {
      const isL = gId === 'handL';
      const capSh = isL ? dancer.shoulderL : dancer.shoulderR;
      const contested = uPos.clone().lerp(capSh, baseTug).lerp(isL ? gHL : gHR, yankEnv * 0.94);
      if (isL) tgtHL.lerp(contested, actW);
      else tgtHR.lerp(contested, actW);

      const capElb = isL ? dancer.elbowL : dancer.elbowR;
      const capHnd = isL ? dancer.handL : dancer.handR;
      const assist = capElb
        .clone()
        .lerp(capHnd, 0.65)
        .addScaledVector(tFwd, 0.09)
        .lerp(isL ? gHR : gHL, yankEnv * 0.9 + irritation * 0.25);
      const defW = Math.max(remapSmooth(intensity, 0.18, 0.55) * actW, yankEnv * actW);
      if (isL) tgtHR.lerp(assist, defW);
      else tgtHL.lerp(assist, defW);
      tgtFR.lerp(gFR, yankEnv * actW * 0.85);
    } else if (gId === 'footL' || gId === 'footR') {
      const isL = gId === 'footL';
      const contestedF = uPos.clone().lerp(dancer.pelvis, baseTug * 0.75).lerp(isL ? gFL : gFR, yankEnv * 0.94);
      if (isL) tgtFL.lerp(contestedF, actW);
      else tgtFR.lerp(contestedF, actW);
      const shld = Math.max(remapSmooth(intensity, 0.22, 0.60), yankEnv) * actW;
      tgtHL.lerp(gHL, shld);
      tgtHR.lerp(gHR, shld);
    } else {
      const shld = Math.max(remapSmooth(intensity, 0.20, 0.55), yankEnv) * actW;
      tgtHL.lerp(gHL, shld);
      tgtHR.lerp(gHR, shld);
      tgtFR.lerp(gFR, shld * 0.75);
    }
  }

  if (state.mode === 'CURSOR_THEFT') {
    const isL = state.theftHand === 'L';
    const sideSign = isL ? -1 : 1;
    const nearFacePos = dancer.headCenter
      .clone()
      .addScaledVector(tFwd, 0.34)
      .addScaledVector(tRight, sideSign * 0.14)
      .addScaledVector(tUp, -0.06);
    const atChestPos = dancer.chest
      .clone()
      .addScaledVector(tFwd, 0.17)
      .addScaledVector(tRight, sideSign * 0.03)
      .addScaledVector(tUp, 0.02);

    const carrierPos = new THREE.Vector3();
    if (theftHandPhase <= 0.5) {
      carrierPos.copy(state.theftStartPos).lerp(nearFacePos, theftHandPhase * 2);
    } else {
      carrierPos.copy(nearFacePos).lerp(atChestPos, (theftHandPhase - 0.5) * 2);
    }

    const holdBlend = 1 - theftReleaseArms;
    if (isL) tgtHL.lerp(carrierPos, holdBlend);
    else tgtHR.lerp(carrierPos, holdBlend);
  }

  const limbOm =
    state.mode === 'CURSOR_THEFT'
      ? 9.2 / visc
      : THREE.MathUtils.lerp((5.2 / visc) * (1 + intensity * 0.65), 17.5 / Math.sqrt(visc), burst);
  const maxW = state.mode === 'CURSOR_THEFT' ? 7.5 : THREE.MathUtils.lerp(3.8, 12.5, burst);
  const palmUp = THREE.MathUtils.lerp(0.20, 0.98, sovW);

  stepArm(dancer.armL, dancer.shoulderL, tgtHL, dancer.upperThoraxQuat, -1, limbOm, maxW, dt, palmUp, dancer.elbowL, dancer.handL, dancer.forearmDirL, dancer.palmNormL);
  stepArm(dancer.armR, dancer.shoulderR, tgtHR, dancer.upperThoraxQuat, +1, limbOm, maxW, dt, palmUp, dancer.elbowR, dancer.handR, dancer.forearmDirR, dancer.palmNormR);
  stepLeg(dancer.legL, dancer.hipL, tgtFL, dancer.pelvisQuat, -1, limbOm * 0.9, maxW, dt, floorY, dancer.kneeL, dancer.footL);
  stepLeg(dancer.legR, dancer.hipR, tgtFR, dancer.pelvisQuat, +1, limbOm * 0.9, maxW, dt, floorY, dancer.kneeR, dancer.footR);

  return { yankEnv, recoilShield, burst, grabW, sovW, tFwd };
}

const tmpJointPos = new THREE.Vector3();
const tmpMidTarget = new THREE.Vector3();
const tmpEndTarget = new THREE.Vector3();

export function syncCharacterToDancer({ character, characterHolder, rigMeta, solver, state }) {
  if (!character || !rigMeta) return;
  const { dancer, spineBoneQuats } = solver;
  const { charPelvisRestLocalPos, stageLeftPrefix, stageRightPrefix } = rigMeta;

  // 1. Parte sempre da pose de repouso limpa para evitar qualquer torção acumulada
  character.resetPose(1);
  characterHolder.position.set(
    dancer.pelvis.x - charPelvisRestLocalPos.x,
    dancer.pelvis.y - charPelvisRestLocalPos.y,
    dancer.pelvis.z - charPelvisRestLocalPos.z
  );
  characterHolder.updateMatrixWorld(true);

  // 2. Coluna, Pelve, Pescoço e Cabeça
  character.applyWorldDeltaToBone('Pelvis', dancer.pelvisQuat);
  character.applyWorldDeltaToBone('Spine_1', spineBoneQuats[1]);
  character.applyWorldDeltaToBone('Spine_2', dancer.upperThoraxQuat);
  character.applyWorldDeltaToBone('Neck', spineBoneQuats[5]);
  character.applyWorldDeltaToBone('Head', dancer.headQuat);

  // 3. Braço no lado esquerdo da tela (-X -> stageLeftPrefix)
  character.getBoneWorldPos(`${stageLeftPrefix}_Shoulder_Ball`, tmpJointPos);
  tmpMidTarget.copy(tmpJointPos).add(dancer.elbowL).sub(dancer.shoulderL);
  tmpEndTarget.copy(tmpMidTarget).add(dancer.handL).sub(dancer.elbowL);
  character.swingBoneToward(`${stageLeftPrefix}_Shoulder_Ball`, tmpMidTarget);
  character.swingBoneToward(`${stageLeftPrefix}_Elbow`, tmpEndTarget);
  character.setBoneOffsetEuler(`${stageLeftPrefix}_Wrist`, state.handCloseL * 0.4, 0, 0);
  character.grip[stageLeftPrefix](.08 + .66 * (state.handCloseL || 0));

  // 4. Braço no lado direito da tela (+X -> stageRightPrefix)
  character.getBoneWorldPos(`${stageRightPrefix}_Shoulder_Ball`, tmpJointPos);
  tmpMidTarget.copy(tmpJointPos).add(dancer.elbowR).sub(dancer.shoulderR);
  tmpEndTarget.copy(tmpMidTarget).add(dancer.handR).sub(dancer.elbowR);
  character.swingBoneToward(`${stageRightPrefix}_Shoulder_Ball`, tmpMidTarget);
  character.swingBoneToward(`${stageRightPrefix}_Elbow`, tmpEndTarget);
  character.setBoneOffsetEuler(`${stageRightPrefix}_Wrist`, state.handCloseR * 0.4, 0, 0);
  character.grip[stageRightPrefix](.08 + .66 * (state.handCloseR || 0));

  // 5. Perna no lado esquerdo da tela (-X -> stageLeftPrefix)
  character.getBoneWorldPos(`${stageLeftPrefix}_Thigh_Ball`, tmpJointPos);
  tmpMidTarget.copy(tmpJointPos).add(dancer.kneeL).sub(dancer.hipL);
  tmpEndTarget.copy(tmpMidTarget).add(dancer.footL).sub(dancer.kneeL);
  character.swingBoneToward(`${stageLeftPrefix}_Thigh_Ball`, tmpMidTarget);
  const kneeL = character.bones[`${stageLeftPrefix}_Knee_Down`]
    ? `${stageLeftPrefix}_Knee_Down`
    : `${stageLeftPrefix}_Knee_Up`;
  character.swingBoneToward(kneeL, tmpEndTarget);

  // 6. Perna no lado direito da tela (+X -> stageRightPrefix)
  character.getBoneWorldPos(`${stageRightPrefix}_Thigh_Ball`, tmpJointPos);
  tmpMidTarget.copy(tmpJointPos).add(dancer.kneeR).sub(dancer.hipR);
  tmpEndTarget.copy(tmpMidTarget).add(dancer.footR).sub(dancer.kneeR);
  character.swingBoneToward(`${stageRightPrefix}_Thigh_Ball`, tmpMidTarget);
  const kneeR = character.bones[`${stageRightPrefix}_Knee_Down`]
    ? `${stageRightPrefix}_Knee_Down`
    : `${stageRightPrefix}_Knee_Up`;
  character.swingBoneToward(kneeR, tmpEndTarget);

  character.root.updateMatrixWorld(true);
}
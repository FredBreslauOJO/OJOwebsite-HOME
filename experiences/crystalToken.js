import { playExperienceCue } from '../ui/uiAudio.js';
import { mountStage } from '../core/studioStage.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { downloadPrintableSTL, downloadDigitalGLB } from '../core/exporter3d.js';
import { MINERAL_FAMILIES } from '../core/telemetry.js';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function createSeededRandom(seedInt) {
  let a = (seedInt >>> 0) || 0x9e3779b9;
  return function nextRand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ============================================================================
// GERADOR MINERALÓGICO WATERTIGHT (3, 5, 7, 9 ou 11 PONTAS FLUTUANTES SEM BASE)
// ============================================================================
function buildShardBuffers(spec, rand, mineralColors) {
  const N = spec.sides;
  const L = spec.length;
  const rx = spec.radiusX;
  const rz = spec.radiusZ;
  const roundness = spec.roundness;
  const asym = spec.asymmetry;

  const rootLen = L * (spec.isPrimary ? 0.27 : 0.20);
  const shaftLen = L - rootLen;

  const cornerAngles = new Float32Array(N);
  const cornerRadii = new Float32Array(N);
  const cornerOblique = new Float32Array(N);

  const chiselDir = rand() * Math.PI * 2;
  for (let j = 0; j < N; j++) {
    const baseA = (j / N) * Math.PI * 2;
    const jitterA = ((rand() - 0.5) * 0.42 * asym * (1.1 - roundness * 0.6)) / (N / 6);
    const angle = baseA + jitterA;
    cornerAngles[j] = angle;

    const faceHarmonic =
      1.0 +
      Math.cos(angle * 2.0 + spec.phase) * asym * 0.55 +
      (j % 2 === 0 ? 0.08 : -0.08) * (1.0 - roundness * 0.7);
    cornerRadii[j] = clamp(faceHarmonic, 0.66, 1.32);

    cornerOblique[j] = Math.cos(angle - chiselDir) * (0.13 * (1.15 - roundness * 0.75));
  }

  const ringProfile = [
    { u: 0.09, r: clamp(0.36 + roundness * 0.22, 0.34, 0.60), kink: 0.0 },
    { u: 0.25, r: clamp(0.88 + roundness * 0.08, 0.84, 0.98), kink: 0.01 },
    { u: 0.46, r: 1.0, kink: -0.012 },
    { u: 0.66, r: clamp(0.90 + roundness * 0.05, 0.85, 0.96), kink: 0.015 },
    { u: 0.81, r: clamp(0.74 + roundness * 0.08, 0.68, 0.84), obliqueMult: 1.0, kink: 0.0 },
    {
      u: 0.92,
      r: clamp(0.30 + roundness * 0.25, 0.26, 0.56),
      obliqueMult: 0.42,
      kink: 0.0,
    },
  ];

  ringProfile[4].r *= 0.65 + 0.35 * spec.cut;
  ringProfile[5].r *= spec.cut;
  const R = ringProfile.length;
  const totalVerts = 2 + R * N;
  const vPos = new Array(totalVerts);
  const vSmoothNorm = new Array(totalVerts);
  const vNormHeight = new Float32Array(totalVerts);

  const bendX = (rand() - 0.5) * 0.06 * asym;
  const bendZ = (rand() - 0.5) * 0.06 * asym;

  vPos[0] = new THREE.Vector3(-bendX * 0.4, -rootLen, -bendZ * 0.4);
  vNormHeight[0] = 0.0;

  for (let i = 0; i < R; i++) {
    const rp = ringProfile[i];
    const twist = spec.twist * Math.pow(rp.u, 1.2) * (1.0 - roundness * 0.5);

    for (let j = 0; j < N; j++) {
      const idx = 1 + i * N + j;
      const uShifted = clamp(rp.u + (rp.obliqueMult || 0) * cornerOblique[j], 0.04, 0.965);
      const y = -rootLen + uShifted * L;

      const ang = cornerAngles[j] + twist;
      const cRad = cornerRadii[j];
      const curveOffsetX = Math.sin(uShifted * Math.PI) * bendX + (rp.kink || 0) * (1.0 - roundness);
      const curveOffsetZ = Math.sin(uShifted * Math.PI) * bendZ;

      const x = Math.cos(ang) * rx * rp.r * cRad + curveOffsetX;
      const z = Math.sin(ang) * rz * rp.r * cRad + curveOffsetZ;

      vPos[idx] = new THREE.Vector3(x, y, z);
      vNormHeight[idx] = uShifted;
    }
  }

  const topApexIdx = 1 + R * N;
  const tipOffX = Math.cos(chiselDir + Math.PI) * rx * 0.16 * (1.0 - roundness * 0.6) + bendX;
  const tipOffZ = Math.sin(chiselDir + Math.PI) * rz * 0.16 * (1.0 - roundness * 0.6) + bendZ;
  vPos[topApexIdx] = new THREE.Vector3(tipOffX, shaftLen, tipOffZ);
  vNormHeight[topApexIdx] = 1.0;

  const normalMat = new THREE.Matrix3().setFromMatrix4(spec.matrix);
  for (let v = 0; v < totalVerts; v++) {
    vPos[v].applyMatrix4(spec.matrix);
    vSmoothNorm[v] = new THREE.Vector3();
  }

  const tris = [];
  const ringAt = (i, j) => 1 + i * N + (j % N);

  for (let j = 0; j < N; j++) {
    const jNext = (j + 1) % N;
    tris.push([0, ringAt(0, j), ringAt(0, jNext), 0.5, 0.0, 1.0]);
  }

  for (let i = 0; i < R - 1; i++) {
    for (let j = 0; j < N; j++) {
      const jNext = (j + 1) % N;
      const a = ringAt(i, j);
      const b = ringAt(i + 1, j);
      const c = ringAt(i, jNext);
      const d = ringAt(i + 1, jNext);
      tris.push([a, b, c, 0.0, 0.0, 1.0]);
      tris.push([c, b, d, 1.0, 0.0, 1.0]);
    }
  }

  const lastR = R - 1;
  for (let j = 0; j < N; j++) {
    const jNext = (j + 1) % N;
    tris.push([ringAt(lastR, j), topApexIdx, ringAt(lastR, jNext), 0.0, 0.5, 1.0]);
  }

  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const triFlatNorms = new Array(tris.length);

  for (let t = 0; t < tris.length; t++) {
    const [ia, ib, ic] = tris[t];
    e1.subVectors(vPos[ib], vPos[ia]);
    e2.subVectors(vPos[ic], vPos[ia]);
    const fn = new THREE.Vector3().crossVectors(e1, e2);
    vSmoothNorm[ia].add(fn);
    vSmoothNorm[ib].add(fn);
    vSmoothNorm[ic].add(fn);
    triFlatNorms[t] = fn.normalize();
  }

  for (let v = 0; v < totalVerts; v++) {
    if (vSmoothNorm[v].lengthSq() < 1e-10) {
      vSmoothNorm[v].set(0, 1, 0).applyMatrix3(normalMat).normalize();
    } else {
      vSmoothNorm[v].normalize();
    }
  }

  const outPos = [];
  const outNorm = [];
  const outCol = [];
  const outUv = [];
  const outOptics = [];

  const cDeep = new THREE.Color(mineralColors.deepCol);
  const cBody = new THREE.Color(mineralColors.bodyCol);
  const cCore = new THREE.Color(mineralColors.coreCol);
  const tmpCol = new THREE.Color();
  const mixedN = new THREE.Vector3();
  const smoothBlend = clamp(Math.pow(roundness, 1.15) * 0.84, 0.0, 0.86);

  for (let t = 0; t < tris.length; t++) {
    const [ia, ib, ic, ua, ub, uc] = tris[t];
    const fn = triFlatNorms[t];
    const vIndices = [ia, ib, ic];
    const uCoords = [ua, ub, uc];

    for (let k = 0; k < 3; k++) {
      const vi = vIndices[k];
      const uFace = uCoords[k];
      const p = vPos[vi];
      const hNorm = vNormHeight[vi];

      mixedN.copy(fn).lerp(vSmoothNorm[vi], smoothBlend).normalize();

      const distToStem = p.length();
      const stemGlow = Math.exp(-distToStem * 1.45) * (1.0 - smoothstepJS(0.55, 0.98, hNorm));

      const edgeRaw = 1.0 - Math.min(uFace, 1.0 - uFace) * 2.0;
      const edgeFactor = edgeRaw * (1.0 - roundness * 0.55);

      const crevice = spec.clusterCount > 1
        ? clamp((1.0 - hNorm * 1.45) * (spec.isPrimary ? 0.75 : 1.0), 0.0, 1.0)
        : clamp((1.0 - hNorm * 1.8) * 0.45, 0.0, 1.0);

      outPos.push(p.x, p.y, p.z);
      outNorm.push(mixedN.x, mixedN.y, mixedN.z);
      outUv.push(uFace, hNorm);
      outOptics.push(edgeFactor, stemGlow, crevice, spec.seed);

      tmpCol.copy(cDeep).lerp(cBody, clamp(hNorm * 1.15, 0, 1));
      tmpCol.lerp(cCore, clamp(stemGlow * 0.85, 0, 1));
      outCol.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }

  return { outPos, outNorm, outCol, outUv, outOptics };
}

function smoothstepJS(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1e-5), 0, 1);
  return t * t * (3 - 2 * t);
}

function crystalHabit(count) {
  switch (count) {
    case 3: return { name: 'Trident', cut: 0.60, width: 0.83, branches: [
      [0, 31, 0.84, 0.63, 0.03], [175, 40, 0.72, 0.55, 0.08],
    ]};
    case 5: return { name: 'Fan', cut: 1.17, width: 0.91, branches: [
      [5, 27, 0.92, 0.69, 0.01], [0, 54, 0.81, 0.6, 0], [12, 81, 0.64, 0.51, -0.02], [193, 46, 0.47, 0.52, 0.04],
    ]};
    case 7: return { name: 'Star', cut: 0.72, width: 0.84, branches: [
      [0, 48, 0.81, 0.55, 0.07], [178, 57, 0.77, 0.52, 0.03], [8, 103, 0.86, 0.57, 0.04],
      [186, 110, 0.81, 0.53, 0.06], [82, 73, 0.67, 0.5, 0.12], [272, 88, 0.71, 0.48, 0.02],
    ]};
    case 9: return { name: 'Hourglass', cut: 0.92, width: 0.88, branches: [
      [0, 36, 0.72, 0.59, 0.13], [180, 42, 0.69, 0.54, 0.15], [85, 47, 0.55, 0.51, 0.12], [265, 38, 0.65, 0.5, 0.10],
      [16, 140, 0.69, 0.55, 0.03], [195, 145, 0.74, 0.56, 0.05], [100, 156, 0.65, 0.49, 0.04], [280, 133, 0.57, 0.49, 0.01],
    ]};
    default: return { name: 'Spiral', cut: 0.48, width: 0.72,
      branches: Array.from({ length: 10 }, (_, i) => [
        137.508 * i, 30 + i * 5.4, 0.52 - i * 0.017, 0.46 - i * 0.017, 0.44 - i * 0.05,
      ]) };
  }
}

function buildFloatingClusterGeometry(dna) {
  const rand = createSeededRandom(dna.seed || 2026);
  const mineral = dna.mineral || MINERAL_FAMILIES['glacial-sapphire'];
  const habit = crystalHabit(dna.pointCount);
  const K = habit.branches.length + 1;

  const allPos = [];
  const allNorm = [];
  const allCol = [];
  const allUv = [];
  const allOptics = [];

  const upAxis = new THREE.Vector3(0, 1, 0);
  const shardSpecs = [];

  const primaryTilt = 0.035 + Math.abs(dna.raw.pullBias) * .14 + rand() * 0.08 * dna.asymmetry;
  const primaryAzim = Math.abs(dna.raw.pullBias) > .12 ? Math.sign(dna.raw.pullBias) * Math.PI / 2 : rand() * Math.PI * 2;

  const q0 = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(Math.cos(primaryAzim), 0, Math.sin(primaryAzim)).normalize(),
    primaryTilt
  );
  const ySpin0 = new THREE.Quaternion().setFromAxisAngle(upAxis, rand() * Math.PI * 2);
  q0.multiply(ySpin0);

  shardSpecs.push({
    isPrimary: true,
    clusterCount: K,
    sides: dna.facets,
    length: dna.height,
    radiusX: dna.baseWidth * habit.width,
    radiusZ: dna.baseWidth * habit.width * dna.tabularFlatness,
    roundness: dna.roundness,
    asymmetry: dna.asymmetry,
    twist: dna.twistRad,
    phase: rand() * Math.PI * 2,
    seed: rand(),
    matrix: new THREE.Matrix4().compose(
      new THREE.Vector3(0, 0, 0),
      q0,
      new THREE.Vector3(1, 1, 1)
    ),
  });

  const rad = Math.PI / 180;
  const phase = (rand() - 0.5) * 0.35;
  for (let s = 1; s < K; s++) {
    const [angle, tilt, length, width, joint] = habit.branches[s - 1];
    // The first three branches echo the order in which the pieces were placed.
    const rank = dna.raw.placementOrder.indexOf('SLT'[s - 1] ?? '-');
    const lenRatio = length * (0.91 + 0.18 * rand()) * (rank < 0 ? 1 : 1.13 - rank * .13);
    const widthRatio = width * (0.94 + 0.12 * rand());
    const azim = angle * rad + phase + (rand() - 0.5) * 0.38;
    const splayAngle = tilt * rad + (rand() - 0.5) * 0.08 + (dna.splaySpread - 0.55) * 0.12;
    const tiltAxis = new THREE.Vector3(Math.sin(azim), 0, -Math.cos(azim));
    const q = new THREE.Quaternion().setFromAxisAngle(tiltAxis, splayAngle);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(upAxis, rand() * Math.PI * 2));
    const stemOffset = new THREE.Vector3(0, joint * dna.height, 0).applyQuaternion(q0);

    const shardSides = clamp(dna.facets + (s % 2 === 0 ? 0 : -1), 5, 10);

    shardSpecs.push({
      isPrimary: false,
      clusterCount: K,
      sides: shardSides,
      length: dna.height * lenRatio,
      radiusX: dna.baseWidth * widthRatio,
      radiusZ: dna.baseWidth * widthRatio * clamp(dna.tabularFlatness + (rand() - 0.5) * 0.14, 0.55, 0.98),
      roundness: clamp(dna.roundness + (rand() - 0.5) * 0.08, 0.03, 0.94),
      asymmetry: dna.asymmetry,
      twist: dna.twistRad * (s % 2 === 0 ? 0.8 : -0.7),
      phase: rand() * Math.PI * 2,
      seed: rand(),
      matrix: new THREE.Matrix4().compose(stemOffset, q, new THREE.Vector3(1, 1, 1)),
    });
  }

  for (const spec of shardSpecs) {
    spec.cut = habit.cut;
    const b = buildShardBuffers(spec, rand, mineral);
    for (let i = 0; i < b.outPos.length; i++) allPos.push(b.outPos[i]);
    for (let i = 0; i < b.outNorm.length; i++) allNorm.push(b.outNorm[i]);
    for (let i = 0; i < b.outCol.length; i++) allCol.push(b.outCol[i]);
    for (let i = 0; i < b.outUv.length; i++) allUv.push(b.outUv[i]);
    for (let i = 0; i < b.outOptics.length; i++) allOptics.push(b.outOptics[i]);
  }

  const geo = new THREE.BufferGeometry();
  geo.userData.habit = habit.name;
  geo.setAttribute('position', new THREE.Float32BufferAttribute(allPos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(allNorm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(allCol, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(allUv, 2));
  geo.setAttribute('aOptics', new THREE.Float32BufferAttribute(allOptics, 4));

  geo.computeBoundingBox();
  const box = geo.boundingBox;
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);

  const targetSpan = clamp(dna.height * 0.84, 1.85, 2.55);
  const fitScale = targetSpan / maxDim;

  geo.translate(-center.x, -center.y, -center.z);
  geo.scale(fitScale, fitScale, fitScale);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  return geo;
}

// ============================================================================
// SHADER ÓPTICO DE JOALHERIA
// ============================================================================
function createMineralShaderMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDeepCol: { value: new THREE.Color('#09245a') },
      uBodyCol: { value: new THREE.Color('#1f74e8') },
      uCoreCol: { value: new THREE.Color('#28f7ff') },
      uEdgeCol: { value: new THREE.Color('#b8f8ff') },
      uRimCol: { value: new THREE.Color('#dbeafe') },
      uInclusionCol: { value: new THREE.Color('#f5b935') },
      uRoundness: { value: 0.3 },
      uVeinStyle: { value: 0.6 },
      uInclusions: { value: 0.2 },
      uStriations: { value: 0.4 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aOptics;
      varying vec3 vWorldPos;
      varying vec3 vObjPos;
      varying vec3 vWorldNorm;
      varying vec2 vUv;
      varying vec4 vOptics;

      void main() {
        vUv = uv;
        vOptics = aOptics;
        vObjPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepCol;
      uniform vec3 uBodyCol;
      uniform vec3 uCoreCol;
      uniform vec3 uEdgeCol;
      uniform vec3 uRimCol;
      uniform vec3 uInclusionCol;
      uniform float uRoundness;
      uniform float uVeinStyle;
      uniform float uInclusions;
      uniform float uStriations;

      varying vec3 vWorldPos;
      varying vec3 vObjPos;
      varying vec3 vWorldNorm;
      varying vec2 vUv;
      varying vec4 vOptics;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float vnoise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
              mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
              mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNorm);

        float edgeFactor = vOptics.x;
        float stemGlow = vOptics.y;
        float crevice = vOptics.z;
        float shardSeed = vOptics.w;
        float hNorm = vUv.y;

        vec3 pNoise = vObjPos * 7.5 + vec3(shardSeed * 13.0);
        float nCoarse = vnoise(pNoise);
        float nFine = vnoise(vObjPos * 26.0 + vec3(shardSeed * 5.0));
        float striation = sin(hNorm * 115.0 + nCoarse * 9.0 + shardSeed * 20.0) * 0.5 + 0.5;
        float faceCenterMask = 1.0 - smoothstep(0.15, 0.85, edgeFactor);
        float microFrost = (nFine - 0.5) * 0.12 * faceCenterMask;

        vec3 tangentApprox = normalize(cross(N, vec3(0.0, 1.0, 0.08)));
        N = normalize(N + tangentApprox * ((striation - 0.5) * 0.075 * uStriations + microFrost));

        vec3 refractOffset = refract(-V, N, 0.66);
        float innerCloud = vnoise(vObjPos * 3.6 + refractOffset * 0.75);
        float innerVeinNoise = 1.0 - abs(vnoise(vObjPos * 5.8 + refractOffset * 0.45) * 2.0 - 1.0);
        float fractureVeins = pow(clamp(innerVeinNoise, 0.0, 1.0), 7.0) * uVeinStyle;

        vec3 baseMineral = mix(uDeepCol, uBodyCol, clamp(hNorm * 0.95 + innerCloud * 0.32, 0.0, 1.0));

        vec3 L_key = normalize(vec3(0.62, 0.74, 0.58));
        vec3 L_coolRim = normalize(vec3(-0.82, 0.48, 0.32));
        vec3 L_back = normalize(vec3(0.10, -0.45, -0.88));

        float diffKey = max(dot(N, L_key), 0.0);
        float diffCool = max(dot(N, L_coolRim), 0.0);
        float backScatter = pow(max(dot(-L_back, V), 0.0), 2.4) * 0.55 + max(dot(N, L_back), 0.0) * 0.25;

        vec3 H_key = normalize(L_key + V);
        vec3 H_cool = normalize(L_coolRim + V);

        float shininess = mix(92.0, 38.0, faceCenterMask * 0.45 + uRoundness * 0.25);
        float specKey = pow(max(dot(N, H_key), 0.0), shininess) * 1.15;
        float specCool = pow(max(dot(N, H_cool), 0.0), 42.0) * 0.78;
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);

        vec3 R = reflect(-V, N);
        float studioReflect = smoothstep(0.05, 0.65, R.y * 0.65 + R.x * 0.35) * 0.24;

        vec3 col = baseMineral * (0.30 + diffKey * 0.72);
        col += uRimCol * (diffCool * 0.34 + specCool + studioReflect * 0.65);
        col += vec3(1.0, 0.98, 0.95) * specKey;

        float heartPulse = 0.90 + 0.10 * sin(uTime * 1.65);
        float coreEnergy = clamp(stemGlow * 1.25 + crevice * 0.32 + backScatter * 0.35, 0.0, 1.35) * heartPulse;
        col = mix(col, uCoreCol, clamp(coreEnergy * 0.68, 0.0, 0.86));
        col += uCoreCol * pow(coreEnergy, 2.0) * 0.42;

        float chippedEdge = smoothstep(0.68, 0.99, edgeFactor + (nCoarse - 0.5) * 0.18);
        float ridgeGlow = chippedEdge * (0.42 + fresnel * 0.75 + diffKey * 0.45);
        col += uEdgeCol * ridgeGlow * mix(0.85, 0.38, uRoundness);
        col += uCoreCol * fractureVeins * (0.45 + stemGlow * 0.65);
        col += mix(uEdgeCol, uRimCol, 0.5) * fresnel * 0.38;

        float pyriteField = vnoise(vObjPos * 19.0 + vec3(4.2));
        float pyriteBand = smoothstep(0.76 - uInclusions * 0.22, 0.88, pyriteField)
                         * clamp(crevice * 1.25 + (1.0 - abs(hNorm - 0.42) * 2.4) * 0.55, 0.0, 1.0);
        if (pyriteBand > 0.01 && uInclusions > 0.12) {
          float goldGlint = pow(max(dot(N, H_key), 0.0), 24.0) * 1.6 + 0.45;
          col = mix(col, uInclusionCol * goldGlint, clamp(pyriteBand * uInclusions * 1.25, 0.0, 0.92));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

// ============================================================================
// ESTILOS ESCOPADOS DO PAINEL HUMANO "LEITURA DE VÍNCULO" (COM SUPORTE PORTRAIT)
// ============================================================================
function injectCrystalReadingStyles() {
  if (document.getElementById('ojo-crystal-reading-style')) return;
  const st = document.createElement('style');
  st.id = 'ojo-crystal-reading-style';
  st.textContent = `
    #sec-token .ojo-crystal-reading {
      position: absolute;
      right: clamp(92px, calc(8.8 * var(--u, 1.25vw)), 190px);
      bottom: clamp(28px, calc(3.8 * var(--u, 1.25vw)), 76px);
      width: clamp(268px, calc(19.5 * var(--u, 1.25vw)), 356px);
      z-index: 24;
      padding: clamp(18px, calc(1.35 * var(--u, 1.25vw)), 24px);
      border-radius: 12px;
      background: linear-gradient(160deg, rgba(12, 15, 22, 0.76) 0%, rgba(8, 10, 15, 0.88) 100%);
      border: 1px solid rgba(243, 240, 234, 0.16);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      box-shadow: 0 18px 48px rgba(0, 0, 0, 0.42);
      color: #f3f0ea;
      pointer-events: auto;
      transition: opacity 0.35s ease, transform 0.4s cubic-bezier(0.22, 1, 0.36, 1);
    }

    #sec-token .ojo-crystal-reading.is-refreshing {
      opacity: 0.55;
      transform: translateY(4px);
    }

    #sec-token .ojo-cr-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 8px;
    }

    #sec-token .ojo-cr-kicker {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-family: var(--ds-font-mono, monospace);
      font-size: 9px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: var(--cr-accent, #e5a970);
    }

    #sec-token .ojo-cr-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--cr-accent, #e5a970);
      box-shadow: 0 0 10px var(--cr-accent, #e5a970);
    }

    #sec-token .ojo-cr-hash {
      font-family: var(--ds-font-mono, monospace);
      font-size: 9px;
      letter-spacing: 0.16em;
      color: rgba(243, 240, 234, 0.45);
    }

    #sec-token .ojo-cr-title {
      margin: 0 0 10px;
      font-family: var(--ds-font-display, serif);
      font-weight: 400;
      font-size: clamp(20px, calc(1.42 * var(--u, 1.25vw)), 26px);
      line-height: 1.15;
      letter-spacing: 0.015em;
      color: #ffffff;
    }

    #sec-token .ojo-cr-narrative {
      margin: 0 0 16px;
      font-family: var(--ds-font-sans, sans-serif);
      font-size: clamp(12px, calc(0.72 * var(--u, 1.25vw)), 13.5px);
      line-height: 1.58;
      color: rgba(243, 240, 234, 0.78);
    }

    #sec-token .ojo-cr-traits {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px 12px;
      padding-top: 12px;
      border-top: 1px solid rgba(243, 240, 234, 0.11);
    }

    #sec-token .ojo-cr-trait {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    #sec-token .ojo-cr-trait small {
      font-family: var(--ds-font-mono, monospace);
      font-size: 8px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: rgba(243, 240, 234, 0.44);
    }

    #sec-token .ojo-cr-trait strong {
      font-family: var(--ds-font-sans, sans-serif);
      font-weight: 500;
      font-size: 11.5px;
      line-height: 1.3;
      color: rgba(243, 240, 234, 0.94);
    }

    #sec-token .ojo-cr-footer {
      margin-top: 14px;
      padding-top: 10px;
      border-top: 1px solid rgba(243, 240, 234, 0.08);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    #sec-token .ojo-cr-resim {
      padding: 0;
      background: none;
      border: none;
      font-family: var(--ds-font-mono, monospace);
      font-size: 8.5px;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      color: rgba(243, 240, 234, 0.62);
      transition: color 0.22s ease;
    }

    #sec-token .ojo-cr-resim:hover {
      color: #ffffff;
    }

    @media (max-width: 1100px) and (min-width: 861px) {
      #sec-token .ojo-crystal-reading {
        top: clamp(78px, 11vh, 108px);
        bottom: auto;
        right: clamp(72px, 8vw, 130px);
        width: 270px;
      }
    }

    @media (max-width: 860px), (max-width: 1024px) and (max-height: 540px) {
      #sec-token .ojo-crystal-reading {
        top: calc(68px + env(safe-area-inset-top)); bottom: auto;
        inset-inline: 0; margin-inline: auto; width: fit-content; max-width: 88vw;
        padding: 7px 16px; text-align: center; border-radius: 20px; pointer-events: none;
      }
      #sec-token .ojo-crystal-reading > :not(.ojo-cr-title) { display: none; }
      #sec-token .ojo-cr-title { font-size: 16px; margin: 0; line-height: 1.2; }
    }
  `;
  document.head.appendChild(st);
}

// ============================================================================
// MONTAGEM DA EXPERIÊNCIA CAPÍTULO 07 (MEMORY CRYSTAL)
// ============================================================================
export function createCrystalTokenExperience({ container, telemetry }) {
  injectCrystalReadingStyles();

  container.innerHTML = `
    <div class="exp-hud" style="max-width:410px;">
      <span class="exp-step">Ato 07 · Cristal de memória</span>
      <h2>Cristal de Memória #<span id="uiTokenCode">------</span></h2>
      <div id="uiTokenStats"></div>
      <div class="exp-actions">
        <button class="primary-btn" id="btnExportSTL">Baixar .STL</button>
        <button id="btnExportGLB">Baixar .GLB</button>
        <button class="ghost-btn" id="btnRandomizeDNA">Simular Outra Sessão</button>
      </div>
    </div>

    <aside class="ojo-crystal-reading" id="ojoCrystalReading" aria-live="polite"></aside>
  `;

  const codeEl = container.querySelector('#uiTokenCode');
  const readingEl = container.querySelector('#ojoCrystalReading');

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  const releaseStage = mountStage(scene, camera, 'token');
  camera.position.set(0, 0.12, 5.15);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  const floatGroup = new THREE.Group();
  floatGroup.position.set(0.04, 0.04, 0);
  scene.add(floatGroup);

  const crystalMat = createMineralShaderMaterial();
  const crystalMesh = new THREE.Mesh(new THREE.BufferGeometry(), crystalMat);
  crystalMesh.name = 'SessionCrystalToken';
  floatGroup.add(crystalMesh);

  const dustCount = 64;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = 0.55 + Math.random() * 1.25;
    dustPos[i * 3] = Math.cos(a) * rad;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 2.4;
    dustPos[i * 3 + 2] = Math.sin(a) * rad;
    dustSeed[i] = Math.random();
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 1));

  const dustMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uDustCol: { value: new THREE.Color('#28f7ff') },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + 1.2 + uTime * (0.03 + aSeed * 0.04), 2.4) - 1.2;
        p.x += sin(uTime * 0.55 + aSeed * 12.0) * 0.06;
        p.z += cos(uTime * 0.48 + aSeed * 9.0) * 0.06;
        vAlpha = smoothstep(-1.2, -0.5, p.y) * (1.0 - smoothstep(0.5, 1.2, p.y)) * (0.28 + aSeed * 0.42);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((8.0 + aSeed * 10.0) / max(0.5, -mv.z), 1.5, 5.5);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uDustCol;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float soft = pow(1.0 - d * 2.0, 2.2);
        gl_FragColor = vec4(uDustCol, soft * vAlpha);
      }
    `,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  floatGroup.add(dustPoints);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enableZoom = false;
  controls.enablePan = false;
  camera.userData.focusTarget = controls.target;
  controls.target.set(0.04, 0.04, 0);

  let currentDNA = telemetry.computeCrystalDNA();
  let baseFloatY = 0.04;
  let lastPortraitMode = null;

  crystalMesh.userData.buildPbrExportClone = () => {
    const mineral = currentDNA.mineral || MINERAL_FAMILIES['glacial-sapphire'];
    const pbrMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: clamp(0.12 + currentDNA.roundness * 0.16, 0.10, 0.32),
      metalness: 0.08,
      transmission: 0.42,
      thickness: 1.2,
      ior: 1.56,
      emissive: new THREE.Color(mineral.coreCol),
      emissiveIntensity: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      flatShading: currentDNA.roundness < 0.35,
    });
    const exportMesh = new THREE.Mesh(crystalMesh.geometry.clone(), pbrMat);
    exportMesh.name = `OJO_MemoryCrystal_${currentDNA.tokenCode}`;
    return exportMesh;
  };

  function isPortuguese() {
    return (document.documentElement.lang || '').toLowerCase().startsWith('pt');
  }

  function renderHumanReadingCard(dna) {
    if (!readingEl || !dna?.reading) return;
    const copy = isPortuguese() ? dna.reading.pt : dna.reading.en;
    const mineral = dna.mineral || MINERAL_FAMILIES['glacial-sapphire'];

    readingEl.style.setProperty('--cr-accent', mineral.coreCol);

    const traitsHtml = copy.traits
      .map(
        (tr) => `
          <div class="ojo-cr-trait">
            <small>${tr.label}</small>
            <strong>${tr.value}</strong>
          </div>
        `
      )
      .join('');

    readingEl.innerHTML = `
      <div class="ojo-cr-header">
        <span class="ojo-cr-kicker">
          <span class="ojo-cr-dot" aria-hidden="true"></span>
          <span>${copy.kicker}</span>
        </span>
        <span class="ojo-cr-hash">#${dna.tokenCode}</span>
      </div>
      <h3 class="ojo-cr-title">${copy.title}</h3>
      <p class="ojo-cr-narrative">${copy.narrative}</p>
      <div class="ojo-cr-traits">
        ${traitsHtml}
      </div>
      <div class="ojo-cr-footer">
        <button type="button" class="ojo-cr-resim" id="btnReadingResim">${copy.reSimLabel}</button>
      </div>
    `;

    readingEl.querySelector('#btnReadingResim')?.addEventListener('click', triggerVariationSimulation);
  }

  function rebuildCrystal(dna) {
    currentDNA = dna;
    const mineral = dna.mineral || MINERAL_FAMILIES['glacial-sapphire'];

    const oldGeo = crystalMesh.geometry;
    crystalMesh.geometry = buildFloatingClusterGeometry(dna);
    oldGeo?.dispose();

    const u = crystalMat.uniforms;
    u.uDeepCol.value.set(mineral.deepCol);
    u.uBodyCol.value.set(mineral.bodyCol);
    u.uCoreCol.value.set(mineral.coreCol);
    u.uEdgeCol.value.set(mineral.edgeCol);
    u.uRimCol.value.set(mineral.rimCol);
    u.uInclusionCol.value.set(mineral.inclusionCol);
    u.uRoundness.value = dna.roundness;
    u.uVeinStyle.value = mineral.veinStyle;
    u.uInclusions.value = dna.inclusionAmount;
    u.uStriations.value = mineral.striationStrength;

    dustMat.uniforms.uDustCol.value.set(mineral.coreCol);

    if (codeEl) codeEl.textContent = dna.tokenCode;
    renderHumanReadingCard(dna);
  }

  function triggerVariationSimulation() {
    playExperienceCue('variation', 659.25);
    readingEl?.classList.add('is-refreshing');
    setTimeout(() => readingEl?.classList.remove('is-refreshing'), 240);

    if (typeof telemetry.simulateArchetypeVariation === 'function') {
      telemetry.simulateArchetypeVariation();
    } else {
      telemetry.updateMetrics({
        pinchCount: Math.floor(Math.random() * 18),
        handSpatialEntropy: Math.random(),
        expressionPeak: Math.random(),
        ruptureCount: Math.floor(Math.random() * 5),
        peakAggression: Math.random(),
      });
    }
  }

  rebuildCrystal(currentDNA);
  const offTelemetry = telemetry.onChange((dna) => {
    if (running && dna.seed !== currentDNA.seed) rebuildCrystal(dna);
  });

  const langObserver = new MutationObserver(() => renderHumanReadingCard(currentDNA));
  langObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  container.querySelector('#btnExportSTL').addEventListener('click', () => {
    downloadPrintableSTL(crystalMesh, `ojo_crystal_${currentDNA.tokenCode}.stl`, 28);
  });

  container.querySelector('#btnExportGLB').addEventListener('click', () => {
    downloadDigitalGLB(crystalMesh, `ojo_crystal_${currentDNA.tokenCode}.glb`);
  });

  container.querySelector('#btnRandomizeDNA').addEventListener('click', triggerVariationSimulation);

  function resize() {
    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    const isPortrait = h > w;

    camera.aspect = w / h;
    camera.fov = isPortrait ? 40 : 34;

    if (isPortrait || lastPortraitMode !== isPortrait) {
      lastPortraitMode = isPortrait;
      baseFloatY = isPortrait ? -0.14 : 0.04;
      const targetX = isPortrait ? 0 : 0.04;
      floatGroup.position.x = targetX;
      controls.target.set(targetX, isPortrait ? 0.02 : 0.04, 0);
      const radius = isPortrait
        ? clamp(4.2 / camera.aspect, 6.2, 10.6)
        : 5.15;
      const dir = camera.position.clone().sub(controls.target);
      if (dir.lengthSq() < 1e-4) dir.set(0, 0.08, 1);
      dir.setLength(radius);
      camera.position.copy(controls.target).add(dir);
    }

    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isPortrait ? 1.5 : 1.75));
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  let running = false;
  let elapsed = 0;
  const clock = new THREE.Clock();

  function renderSingleFrame(dt) {
    elapsed += dt;
    crystalMat.uniforms.uTime.value = elapsed;
    dustMat.uniforms.uTime.value = elapsed;

    floatGroup.position.y = baseFloatY + Math.sin(elapsed * 1.15) * 0.055;
    crystalMesh.rotation.y += dt * 0.30;
    crystalMesh.rotation.z = Math.sin(elapsed * 0.72) * 0.035;

    controls.update();
    releaseStage.limitOrbit(controls.target, controls);
    renderer.render(scene, camera);
  }

  renderSingleFrame(0.016);

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, clock.getDelta());
    renderSingleFrame(dt);
  }

  return {
    scene,
    camera,
    renderer,
    resize,
    onResize: resize,
    preview() {
      const dna = telemetry.computeCrystalDNA();
      if (dna.seed !== currentDNA.seed) rebuildCrystal(dna);
      resize();
      renderSingleFrame(0);
    },
    resume() {
      const dna = telemetry.computeCrystalDNA();
      if (dna.seed !== currentDNA.seed) rebuildCrystal(dna);
      if (!running) {
        running = true;
        resize();
        clock.getDelta();
        loop();
      }
    },
    pause() {
      running = false;
    },
    destroy() {
      releaseStage();
      running = false;
      offTelemetry?.();
      langObserver.disconnect();
      window.removeEventListener('resize', resize);
      controls.dispose();
    },
  };
}

export const factory = createCrystalTokenExperience;
export default { factory: createCrystalTokenExperience };
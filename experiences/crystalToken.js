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
// GERADOR MINERALÓGICO WATERTIGHT (1, 3, 5, 7 ou 9 PONTAS FLUTUANTES SEM BASE)
// ============================================================================
function buildShardBuffers(spec, rand, mineralColors) {
  const N = spec.sides;
  const L = spec.length;
  const rx = spec.radiusX;
  const rz = spec.radiusZ;
  const roundness = spec.roundness;
  const asym = spec.asymmetry;

  // Proporção da raiz inferior vs. haste superior (biterminado sem base plana)
  const rootLen = L * (spec.isPrimary ? 0.27 : 0.20);
  const shaftLen = L - rootLen;

  // Cortes angulares irregulares: faces largas alternadas com chanfros estreitos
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

    // Obliquidade do corte da ponta (gera aquela face frontal chanfrada maior das referências)
    cornerOblique[j] = Math.cos(angle - chiselDir) * (0.13 * (1.15 - roundness * 0.75));
  }

  // 6 anéis orgânicos entre o Ápice da Raiz Inferior e o Ápice da Coroa Superior
  const ringProfile = [
    { u: 0.09, r: clamp(0.36 + roundness * 0.22, 0.34, 0.60), kink: 0.0 },
    { u: 0.25, r: clamp(0.88 + roundness * 0.08, 0.84, 0.98), kink: 0.01 },
    { u: 0.46, r: 1.0, kink: -0.012 },
    { u: 0.66, r: clamp(0.90 + roundness * 0.05, 0.85, 0.96), kink: 0.015 },
    { u: 0.81, r: clamp(0.74 + roundness * 0.08, 0.68, 0.84), obliqueMult: 1.0, kink: 0.0 },
    {
      u: 0.92,
      // Cristais arredondados ganham domo convexo perto da ponta; pontudos afunilam em lança aguda
      r: clamp(0.30 + roundness * 0.25, 0.26, 0.56),
      obliqueMult: 0.42,
      kink: 0.0,
    },
  ];

  const R = ringProfile.length;
  const totalVerts = 2 + R * N; // 0 = rootApex, 1..R*N = rings, 1+R*N = topApex
  const vPos = new Array(totalVerts);
  const vSmoothNorm = new Array(totalVerts);
  const vNormHeight = new Float32Array(totalVerts);

  const bendX = (rand() - 0.5) * 0.06 * asym;
  const bendZ = (rand() - 0.5) * 0.06 * asym;

  // Vértice 0: Terminação inferior natural (sem pedestal plano)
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

  // Último Vértice: Ápice da ponta superior
  const topApexIdx = 1 + R * N;
  const tipOffX = Math.cos(chiselDir + Math.PI) * rx * 0.16 * (1.0 - roundness * 0.6) + bendX;
  const tipOffZ = Math.sin(chiselDir + Math.PI) * rz * 0.16 * (1.0 - roundness * 0.6) + bendZ;
  vPos[topApexIdx] = new THREE.Vector3(tipOffX, shaftLen, tipOffZ);
  vNormHeight[topApexIdx] = 1.0;

  // Transforma para o espaço do Cluster a partir da junção do Stem
  const normalMat = new THREE.Matrix3().setFromMatrix4(spec.matrix);
  for (let v = 0; v < totalVerts; v++) {
    vPos[v].applyMatrix4(spec.matrix);
    vSmoothNorm[v] = new THREE.Vector3();
  }

  // Monta malha indexada temporária para acumular normais suaves perfeitas nas quinas
  const tris = [];
  const ringAt = (i, j) => 1 + i * N + (j % N);

  // Calota da raiz inferior (orientada para fora)
  for (let j = 0; j < N; j++) {
    const jNext = (j + 1) % N;
    tris.push([0, ringAt(0, j), ringAt(0, jNext), 0.5, 0.0, 1.0]);
  }

  // Faces prismáticas laterais e degraus da coroa
  for (let i = 0; i < R - 1; i++) {
    for (let j = 0; j < N; j++) {
      const jNext = (j + 1) % N;
      const a = ringAt(i, j);
      const b = ringAt(i + 1, j);
      const c = ringAt(i, jNext);
      const d = ringAt(i + 1, jNext);
      // [v0, v1, v2, u0, u1, u2] -> uFace em 0.0 ou 1.0 marca exatamente as arestas entre faces!
      tris.push([a, b, c, 0.0, 0.0, 1.0]);
      tris.push([c, b, d, 1.0, 0.0, 1.0]);
    }
  }

  // Terminação da ponta superior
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

  // Emite buffers Non-Indexed (100% Watertight para STL + atributos ópticos para WebGL e GLB)
  const outPos = [];
  const outNorm = [];
  const outCol = [];
  const outUv = [];
  const outOptics = []; // (edgeFactor, stemGlow, creviceFactor, shardSeed)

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

      // Proximidade real à raiz luminosa compartilhada (Stem em 0,0,0 antes da centralização)
      const distToStem = p.length();
      const stemGlow = Math.exp(-distToStem * 1.45) * (1.0 - smoothstepJS(0.55, 0.98, hNorm));

      // Aresta cristalina: 1.0 nas quinas vivas entre faces, 0.0 no centro plano da face
      const edgeRaw = 1.0 - Math.min(uFace, 1.0 - uFace) * 2.0;
      const edgeFactor = edgeRaw * (1.0 - roundness * 0.55);

      // Fenda entre cristais no cluster (onde pirita/ouro e luz interna se concentram)
      const crevice = spec.clusterCount > 1
        ? clamp((1.0 - hNorm * 1.45) * (spec.isPrimary ? 0.75 : 1.0), 0.0, 1.0)
        : clamp((1.0 - hNorm * 1.8) * 0.45, 0.0, 1.0);

      outPos.push(p.x, p.y, p.z);
      outNorm.push(mixedN.x, mixedN.y, mixedN.z);
      outUv.push(uFace, hNorm);
      outOptics.push(edgeFactor, stemGlow, crevice, spec.seed);

      // Cor por vértice para exportação fiel em .GLB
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

/**
 * Constrói o monólito único ou cluster ímpar (1, 3, 5, 7 ou 9 pontas) brotando do mesmo Stem
 */
function buildFloatingClusterGeometry(dna) {
  const rand = createSeededRandom(dna.seed || 2026);
  const mineral = dna.mineral || MINERAL_FAMILIES['glacial-sapphire'];
  const K = dna.pointCount || 1; // Sempre ímpar: 1, 3, 5, 7 ou 9

  const allPos = [];
  const allNorm = [];
  const allCol = [];
  const allUv = [];
  const allOptics = [];

  const upAxis = new THREE.Vector3(0, 1, 0);
  const shardSpecs = [];

  // Haste Soberana #0
  const primaryTilt =
    K === 1
      ? 0.20 + rand() * 0.12 // Monólito único flutua inclinado como nas referências
      : 0.05 + rand() * 0.09 * dna.asymmetry * 2.0;
  const primaryAzim = rand() * Math.PI * 2;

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
    radiusX: dna.baseWidth,
    radiusZ: dna.baseWidth * dna.tabularFlatness,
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

  // Pontas secundárias brotando organicamente do mesmo Stem (para K = 3, 5, 7, 9)
  const goldenAngle = 2.39996323;
  const baseAzimOffset = rand() * Math.PI * 2;

  for (let s = 1; s < K; s++) {
    const rankT = s / Math.max(1, K - 1); // 0 = pontas médias-altas -> 1 = brotos basais

    // Hierarquia mineral natural: segunda haste alta (como na ref. verde) + médias + brotos na raiz
    let lenRatio;
    if (K >= 7 && s === 1) {
      lenRatio = 0.80 + rand() * 0.11;
    } else {
      lenRatio = clamp((0.74 - rankT * 0.42) * (0.88 + rand() * 0.24), 0.25, 0.84);
    }

    const widthRatio = clamp(0.48 + lenRatio * 0.44 + (rand() - 0.5) * 0.12, 0.34, 0.88);

    // Ângulo de abertura a partir do Stem: hastes altas abrem menos; brotos inferiores abraçam a base
    let splayAngle;
    if (K >= 7 && s === 1) {
      splayAngle = 0.22 + rand() * 0.14;
    } else {
      splayAngle =
        (0.32 + rankT * 0.52) * (0.72 + dna.splaySpread * 0.58) + (rand() - 0.5) * 0.10;
    }
    splayAngle = clamp(splayAngle, 0.18, 0.98);

    const azim = baseAzimOffset + s * goldenAngle + (rand() - 0.5) * 0.32;
    const tiltAxis = new THREE.Vector3(-Math.sin(azim), 0, Math.cos(azim)).normalize();

    const q = new THREE.Quaternion().setFromAxisAngle(tiltAxis, splayAngle);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(upAxis, rand() * Math.PI * 2));

    // Ancoragem dentro do núcleo do Stem para fusão sólida sem frestas
    const stemOffset = new THREE.Vector3(
      Math.cos(azim) * dna.baseWidth * 0.22 * rankT,
      -0.04 + rankT * 0.06,
      Math.sin(azim) * dna.baseWidth * 0.22 * rankT
    );

    const shardSides = clamp(
      dna.facets + (s % 2 === 0 ? 0 : -1),
      5,
      10
    );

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
    const b = buildShardBuffers(spec, rand, mineral);
    for (let i = 0; i < b.outPos.length; i++) allPos.push(b.outPos[i]);
    for (let i = 0; i < b.outNorm.length; i++) allNorm.push(b.outNorm[i]);
    for (let i = 0; i < b.outCol.length; i++) allCol.push(b.outCol[i]);
    for (let i = 0; i < b.outUv.length; i++) allUv.push(b.outUv[i]);
    for (let i = 0; i < b.outOptics.length; i++) allOptics.push(b.outOptics[i]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(allPos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(allNorm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(allCol, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(allUv, 2));
  geo.setAttribute('aOptics', new THREE.Float32BufferAttribute(allOptics, 4));

  // Centraliza o centro gravitacional da peça flutuante no palco e normaliza enquadramento máximo
  geo.computeBoundingBox();
  const box = geo.boundingBox;
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);

  // Mantém a diferença real de escala entre cristais compactos e longos sem cortar na tela
  const targetSpan = clamp(dna.height * 0.84, 1.85, 2.55);
  const fitScale = targetSpan / maxDim;

  geo.translate(-center.x, -center.y, -center.z);
  geo.scale(fitScale, fitScale, fitScale);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  return geo;
}

// ============================================================================
// SHADER ÓPTICO DE JOALHERIA (SUBSURFACE NO STEM + QUINAS + ESTRIAS + PIRITA)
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
      attribute vec4 aOptics; // x: edgeFactor, y: stemGlow, z: crevice, w: shardSeed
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

        // 1. Micro-textura mineral: estrias longitudinais de quartzo + porosidade fosca no miolo da face
        vec3 pNoise = vObjPos * 7.5 + vec3(shardSeed * 13.0);
        float nCoarse = vnoise(pNoise);
        float nFine = vnoise(vObjPos * 26.0 + vec3(shardSeed * 5.0));
        float striation = sin(hNorm * 115.0 + nCoarse * 9.0 + shardSeed * 20.0) * 0.5 + 0.5;
        float faceCenterMask = 1.0 - smoothstep(0.15, 0.85, edgeFactor);
        float microFrost = (nFine - 0.5) * 0.12 * faceCenterMask;

        // Perturbação sutil da normal para dar tato mineral real sob os reflexos
        vec3 tangentApprox = normalize(cross(N, vec3(0.0, 1.0, 0.08)));
        N = normalize(N + tangentApprox * ((striation - 0.5) * 0.075 * uStriations + microFrost));

        // 2. Absorção interna de cor + Refração falsa em paralaxe (profundidade vítrea sem custo de 2º pass)
        vec3 refractOffset = refract(-V, N, 0.66);
        float innerCloud = vnoise(vObjPos * 3.6 + refractOffset * 0.75);
        float innerVeinNoise = 1.0 - abs(vnoise(vObjPos * 5.8 + refractOffset * 0.45) * 2.0 - 1.0);
        float fractureVeins = pow(clamp(innerVeinNoise, 0.0, 1.0), 7.0) * uVeinStyle;

        vec3 baseMineral = mix(uDeepCol, uBodyCol, clamp(hNorm * 0.95 + innerCloud * 0.32, 0.0, 1.0));

        // 3. Iluminação de Estúdio de Joalheria (Chave superior + Rim frio azulado/prateado + Backlight)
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

        // Reflexo de horizonte de estúdio (dá aspecto vítreo lapidado às faces planas)
        vec3 R = reflect(-V, N);
        float studioReflect = smoothstep(0.05, 0.65, R.y * 0.65 + R.x * 0.35) * 0.24;

        vec3 col = baseMineral * (0.30 + diffKey * 0.72);
        col += uRimCol * (diffCool * 0.34 + specCool + studioReflect * 0.65);
        col += vec3(1.0, 0.98, 0.95) * specKey;

        // 4. Coração Luminoso no Stem / Raiz (pulsa sutilmente como memória viva)
        float heartPulse = 0.90 + 0.10 * sin(uTime * 1.65);
        float coreEnergy = clamp(stemGlow * 1.25 + crevice * 0.32 + backScatter * 0.35, 0.0, 1.35) * heartPulse;
        col = mix(col, uCoreCol, clamp(coreEnergy * 0.68, 0.0, 0.86));
        col += uCoreCol * pow(coreEnergy, 2.0) * 0.42;

        // 5. Filete Luminoso nas Quinas Lapidadas & Veios de Fratura Interna
        float chippedEdge = smoothstep(0.68, 0.99, edgeFactor + (nCoarse - 0.5) * 0.18);
        float ridgeGlow = chippedEdge * (0.42 + fresnel * 0.75 + diffKey * 0.45);
        col += uEdgeCol * ridgeGlow * mix(0.85, 0.38, uRoundness);
        col += uCoreCol * fractureVeins * (0.45 + stemGlow * 0.65);
        col += mix(uEdgeCol, uRimCol, 0.5) * fresnel * 0.38;

        // 6. Inclusões Minerais / Flocos de Pirita Dourada nas Fendas (ref. Prasiolita + 6ª variável)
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
// ESTILOS ESCOPADOS DO PAINEL HUMANO "LEITURA DE VÍNCULO"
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

    @media (max-width: 1100px) {
      #sec-token .ojo-crystal-reading {
        top: clamp(78px, 11vh, 108px);
        bottom: auto;
        right: clamp(72px, 8vw, 130px);
        width: 270px;
      }
    }
  `;
  document.head.appendChild(st);
}

// ============================================================================
// MONTAGEM DA EXPERIÊNCIA CAPÍTULO 07 (MEMORY CRYSTAL)
// ============================================================================
export function createCrystalTokenExperience({ container, telemetry }) {
  injectCrystalReadingStyles();

  // Mantém .exp-hud com os IDs exatos que o uiController.js consome via proxy + adiciona o Card Humano visível
  container.innerHTML = `
    <div class="exp-hud" style="max-width:410px;">
      <span class="exp-step">Artefato Gerado · Token Único</span>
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
  scene.background = new THREE.Color(0x07090e);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0.12, 5.15);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  container.appendChild(renderer.domElement);

  // 1. Ciclorama Atmosférico Dinâmico (adapta o halo de estúdio à família mineral sem pedestal)
  const backdropMat = new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uHaloCol: { value: new THREE.Color('#132642') },
      uCoreCol: { value: new THREE.Color('#28f7ff') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.999, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uHaloCol;
      uniform vec3 uCoreCol;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec2 p = vUv - vec2(0.51, 0.50);
        p.x *= 1.28;
        float r = length(p);

        vec3 darkVoid = vec3(0.024, 0.029, 0.042);
        float studioVignette = exp(-r * r * 3.1);
        float stemAura = exp(-length(vUv - vec2(0.51, 0.44)) * 4.4);

        vec3 col = mix(darkVoid, uHaloCol * 1.15, studioVignette);
        col += uCoreCol * stemAura * 0.11;
        col += (hash21(vUv * 1024.0 + fract(uTime)) - 0.5) * 0.008;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), backdropMat);
  backdropMesh.frustumCulled = false;
  backdropMesh.renderOrder = -10;
  scene.add(backdropMesh);

  // 2. Grupo de Levitação (Flutuando livremente, sem base/pedestal)
  const floatGroup = new THREE.Group();
  floatGroup.position.set(0.04, 0.04, 0);
  scene.add(floatGroup);

  const crystalMat = createMineralShaderMaterial();
  const crystalMesh = new THREE.Mesh(new THREE.BufferGeometry(), crystalMat);
  crystalMesh.name = 'SessionCrystalToken';
  floatGroup.add(crystalMesh);

  // 3. Poeira Mineral / Cáusticas Flutuantes em Gravidade Zero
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

  // OrbitControls 360° para inspecionar o cristal flutuante (sem capturar o wheel de mudança de capítulo)
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.target.set(0.04, 0.04, 0);

  let currentDNA = telemetry.computeCrystalDNA();

  // Fábrica de clone PBR padrão para que o arquivo .GLB baixado abra colorido em qualquer app 3D externo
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

    backdropMat.uniforms.uHaloCol.value.set(mineral.bgHaloCol);
    backdropMat.uniforms.uCoreCol.value.set(mineral.coreCol);
    dustMat.uniforms.uDustCol.value.set(mineral.coreCol);

    if (codeEl) codeEl.textContent = dna.tokenCode;
    renderHumanReadingCard(dna);
  }

  function triggerVariationSimulation() {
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
  const offTelemetry = telemetry.onChange((dna) => rebuildCrystal(dna));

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
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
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
    backdropMat.uniforms.uTime.value = elapsed;
    dustMat.uniforms.uTime.value = elapsed;

    // Levitação magnética suave em gravidade zero + rotação escultural
    floatGroup.position.y = 0.04 + Math.sin(elapsed * 1.15) * 0.055;
    crystalMesh.rotation.y += dt * 0.30;
    crystalMesh.rotation.z = Math.sin(elapsed * 0.72) * 0.035;

    controls.update();
    renderer.render(scene, camera);
  }

  // Pré-aquece 1 frame para o compositor óptico nunca encontrar buffer vazio na transição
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
    resume() {
      rebuildCrystal(telemetry.computeCrystalDNA());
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
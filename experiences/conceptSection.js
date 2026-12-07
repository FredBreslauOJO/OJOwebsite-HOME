import * as THREE from 'three';
import { playSliderHoverSound, playSliderClickSound } from '../ui/uiAudio.js';

/**
 * CAPÍTULO 02 · AUGMENTED SENSES
 * Laboratório sensorial em tempo real: pele reativa, ondas topográficas,
 * nervuras subdérmicas e eclosão procedural de cristais, pétalas plissadas e cromo líquido.
 */
export const CONCEPT_SENSES_CONFIG = {
  // Quando exportar a personagem final do Cinema 4D, basta apontar o caminho aqui (ex: './assets/models/conceptBody.glb')
  customGlbUrl: null,
  touchRadius: 0.38,
  touchDecaySec: 3.3,
  crystalScale: 1.0,
  petalScale: 1.0,
  tendrilScale: 1.0,
  autoPulseIntervalSec: 4.2,
  tactileAudioEnabled: true,
  tactileAudioGain: 0.026,
};

const MAX_TOUCH_NODES = 20;

const EDITORIAL_CAMERAS = [
  {
    id: 'silhouette',
    num: '01',
    labelPt: 'SILHUETA',
    labelEn: 'SILHOUETTE',
    theta: 0.34,
    phi: 1.44,
    radius: 3.15,
    target: [0.02, 0.16, 0.04],
    roll: -0.035,
    fov: 27,
  },
  {
    id: 'clavicle',
    num: '02',
    labelPt: 'CLAVÍCULA',
    labelEn: 'CLAVICLE',
    theta: -0.46,
    phi: 1.54,
    radius: 2.28,
    target: [-0.03, 0.14, 0.14],
    roll: 0.085,
    fov: 25,
  },
  {
    id: 'scapula',
    num: '03',
    labelPt: 'DORSO',
    labelEn: 'SCAPULA',
    theta: 2.38,
    phi: 1.34,
    radius: 2.85,
    target: [0.02, 0.24, -0.02],
    roll: -0.05,
    fov: 27,
  },
  {
    id: 'crown',
    num: '04',
    labelPt: 'COROA',
    labelEn: 'CROWN',
    theta: 0.52,
    phi: 1.18,
    radius: 2.08,
    target: [0.04, 0.56, 0.06],
    roll: -0.06,
    fov: 24,
  },
];

// ============================================================================
// MATEMÁTICA SDF PARA ESCULTURA ANATÔMICA DE ALTA-COSTURA (SURFACE NETS)
// ============================================================================
function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0.0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function smax(a, b, k) {
  return -smin(-a, -b, k);
}

function sdCapsule(px, py, pz, ax, ay, az, bx, by, bz, r1, r2) {
  const pax = px - ax;
  const pay = py - ay;
  const paz = pz - az;
  const bax = bx - ax;
  const bay = by - ay;
  const baz = bz - az;
  const baDot = bax * bax + bay * bay + baz * baz;
  const h = clamp((pax * bax + pay * bay + paz * baz) / (baDot || 1e-6), 0.0, 1.0);
  const dx = pax - bax * h;
  const dy = pay - bay * h;
  const dz = paz - baz * h;
  const r = r1 + (r2 - r1) * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
}

function sdEllipsoid(px, py, pz, cx, cy, cz, rx, ry, rz) {
  const qx = (px - cx) / rx;
  const qy = (py - cy) / ry;
  const qz = (pz - cz) / rz;
  const k0 = Math.sqrt(qx * qx + qy * qy + qz * qz);
  if (k0 < 1e-5) return -Math.min(rx, ry, rz);
  const gx = qx / rx;
  const gy = qy / ry;
  const gz = qz / rz;
  const k1 = Math.sqrt(gx * gx + gy * gy + gz * gz);
  return (k0 * (k0 - 1.0)) / (k1 || 1e-5);
}

// Matriz de rotação pré-calculada para a inclinação poética da cabeça
const HEAD_PIVOT = { x: 0.042, y: 0.675, z: 0.055 };
const HEAD_MAT = (() => {
  const e = new THREE.Euler(0.21, -0.27, 0.13, 'YXZ');
  const m = new THREE.Matrix4().makeRotationFromEuler(e).invert();
  return m.elements;
})();

function toHeadLocal(px, py, pz) {
  const dx = px - HEAD_PIVOT.x;
  const dy = py - HEAD_PIVOT.y;
  const dz = pz - HEAD_PIVOT.z;
  return {
    x: HEAD_MAT[0] * dx + HEAD_MAT[4] * dy + HEAD_MAT[8] * dz,
    y: HEAD_MAT[1] * dx + HEAD_MAT[5] * dy + HEAD_MAT[9] * dz,
    z: HEAD_MAT[2] * dx + HEAD_MAT[6] * dy + HEAD_MAT[10] * dz,
  };
}

function evalSculptureSDF(px, py, pz) {
  // Torso com leve contrapposto
  const twist = py * 0.16;
  const ct = Math.cos(twist);
  const st = Math.sin(twist);
  const tx = px * ct - pz * st;
  const tz = px * st + pz * ct;

  // Cintura, costelas e tórax superior
  let d = sdCapsule(tx * 0.86, py, tz * 1.18, 0.0, -0.88, -0.02, 0.0, -0.32, 0.01, 0.195, 0.175);
  const upperChest = sdCapsule(tx * 0.80, py, tz * 1.16, 0.0, -0.32, 0.01, 0.0, 0.15, 0.0, 0.178, 0.215);
  d = smin(d, upperChest, 0.12);

  // Volume peitoral/busto sutil
  const bustL = sdEllipsoid(tx, py, tz, 0.105, -0.07, 0.125, 0.125, 0.135, 0.11);
  const bustR = sdEllipsoid(tx, py, tz, -0.105, -0.08, 0.122, 0.125, 0.135, 0.11);
  d = smin(d, smin(bustL, bustR, 0.08), 0.09);

  // Ombros assimétricos de editorial + clavículas
  const shL = sdCapsule(px, py, pz, 0.04, 0.17, -0.01, 0.305, 0.205, -0.02, 0.125, 0.092);
  const shR = sdCapsule(px, py, pz, -0.04, 0.165, -0.01, -0.295, 0.165, -0.01, 0.125, 0.092);
  d = smin(d, smin(shL, shR, 0.08), 0.085);

  const clavL = sdCapsule(px, py, pz, 0.032, 0.205, 0.112, 0.27, 0.232, 0.025, 0.024, 0.021);
  const clavR = sdCapsule(px, py, pz, -0.032, 0.20, 0.112, -0.26, 0.195, 0.025, 0.024, 0.021);
  d = smin(d, clavL, 0.038);
  d = smin(d, clavR, 0.038);

  // Cavidade suprasternal (base da garganta) e sulco dorsal da coluna
  const throatHollow = sdEllipsoid(px, py, pz, 0.0, 0.225, 0.135, 0.045, 0.042, 0.042);
  d = smax(d, -throatHollow, 0.045);
  const spineGroove = sdCapsule(tx, py, tz, 0.0, -0.68, -0.165, 0.0, 0.20, -0.135, 0.032, 0.028);
  d = smax(d, -spineGroove, 0.05);

  // Pescoço alongado + tendões sutis
  const neck = sdCapsule(px, py, pz, 0.0, 0.19, -0.01, 0.028, 0.51, 0.032, 0.094, 0.074);
  d = smin(d, neck, 0.075);

  // Cabeça esculpida + Coque (Chignon)
  const h = toHeadLocal(px, py, pz);
  if (h.x * h.x + h.y * h.y + h.z * h.z < 0.22) {
    const cranium = sdEllipsoid(h.x, h.y, h.z, 0.0, 0.045, -0.02, 0.132, 0.162, 0.152);
    const jaw = sdCapsule(h.x * 1.08, h.y, h.z, 0.0, 0.01, 0.028, 0.0, -0.142, 0.102, 0.112, 0.046);
    let headD = smin(cranium, jaw, 0.07);

    // Coque escultórico traseiro (referência Echoes of Silence)
    const bunMain = sdEllipsoid(h.x, h.y, h.z, 0.0, 0.075, -0.185, 0.088, 0.082, 0.078);
    const bunNeck = sdCapsule(h.x, h.y, h.z, 0.0, 0.01, -0.11, 0.0, 0.07, -0.175, 0.085, 0.072);
    headD = smin(headD, smin(bunMain, bunNeck, 0.04), 0.045);

    // Maçãs do rosto, órbitas oculares, ponte nasal e lábios serenos
    const ax = Math.abs(h.x);
    const cheek = sdEllipsoid(ax, h.y, h.z, 0.078, -0.032, 0.098, 0.044, 0.042, 0.042);
    headD = smin(headD, cheek, 0.045);

    const eyeSocket = sdEllipsoid(ax, h.y, h.z, 0.050, -0.006, 0.138, 0.036, 0.026, 0.028);
    headD = smax(headD, -eyeSocket, 0.026);

    const eyelid = sdEllipsoid(ax, h.y, h.z, 0.049, -0.010, 0.123, 0.024, 0.014, 0.018);
    headD = smin(headD, eyelid, 0.016);

    const nose = sdCapsule(h.x, h.y, h.z, 0.0, 0.024, 0.132, 0.0, -0.056, 0.168, 0.016, 0.020);
    headD = smin(headD, nose, 0.022);

    const upperLip = sdEllipsoid(h.x, h.y, h.z, 0.0, -0.090, 0.138, 0.032, 0.011, 0.022);
    const lowerLip = sdEllipsoid(h.x, h.y, h.z, 0.0, -0.106, 0.134, 0.028, 0.012, 0.020);
    headD = smin(headD, smin(upperLip, lowerLip, 0.008), 0.016);

    d = smin(d, headD, 0.055);
  }

  // Braço direito dobrado diagonalmente sobre o torso em direção ao colo (com vão negativo)
  const armRU = sdCapsule(px, py, pz, -0.295, 0.165, -0.01, -0.355, -0.23, 0.12, 0.074, 0.058);
  const armRF = sdCapsule(px, py, pz, -0.355, -0.23, 0.12, -0.075, 0.115, 0.255, 0.056, 0.039);
  const palmR = sdCapsule(px, py, pz * 1.12, -0.075, 0.115, 0.285, 0.012, 0.205, 0.272, 0.040, 0.032);
  const fingersR = sdCapsule(px, py, pz * 1.12, 0.012, 0.205, 0.272, 0.088, 0.278, 0.242, 0.028, 0.013);
  const rightArm = smin(smin(armRU, armRF, 0.045), smin(palmR, fingersR, 0.03), 0.028);
  d = smin(d, rightArm, 0.05);

  // Braço esquerdo recuado equilibrando a composição
  const armLU = sdCapsule(px, py, pz, 0.305, 0.205, -0.02, 0.385, -0.22, -0.09, 0.074, 0.056);
  const armLF = sdCapsule(px, py, pz, 0.385, -0.22, -0.09, 0.335, -0.64, 0.01, 0.054, 0.039);
  d = smin(d, smin(armLU, armLF, 0.045), 0.05);

  // Corte arquitetônico chanfrado na base do busto
  const plinthCut = -(py + pz * 0.09 + 0.80);
  d = smax(d, plinthCut, 0.024);

  return d;
}

function evalSDFGradient(px, py, pz, outVec) {
  const e = 0.004;
  const dx = evalSculptureSDF(px + e, py, pz) - evalSculptureSDF(px - e, py, pz);
  const dy = evalSculptureSDF(px, py + e, pz) - evalSculptureSDF(px, py - e, pz);
  const dz = evalSculptureSDF(px, py, pz + e) - evalSculptureSDF(px, py, pz - e);
  outVec.set(dx, dy, dz).normalize();
  return outVec;
}

// Mascara de zona couture: protege olhos/nariz/lábios e potencializa coroa, ombros, coluna e antebraço
function evalCoutureGrowthZone(px, py, pz) {
  const h = toHeadLocal(px, py, pz);
  // Distância à máscara central da face (olhos, nariz e boca)
  const faceDist = Math.sqrt(
    (h.x / 0.105) ** 2 + ((h.y + 0.04) / 0.13) ** 2 + ((h.z - 0.135) / 0.09) ** 2
  );
  const faceProtection = clamp((faceDist - 0.72) / 0.45, 0.08, 1.0);
  // Corte da base inferior
  const baseFade = clamp((py + 0.78) / 0.12, 0.0, 1.0);
  return faceProtection * baseFade;
}

/**
 * Extrai malha suave Surface Nets com projeção de Newton para a isosuperfície exata
 */
function buildSculptureMesh({ step = 0.020, projectIterations = 2 } = {}) {
  const minX = -0.47, maxX = 0.49;
  const minY = -0.85, maxY = 0.93;
  const minZ = -0.31, maxZ = 0.35;

  const nx = Math.ceil((maxX - minX) / step) + 1;
  const ny = Math.ceil((maxY - minY) / step) + 1;
  const nz = Math.ceil((maxZ - minZ) / step) + 1;
  const strideY = nx;
  const strideZ = nx * ny;

  const field = new Float32Array(nx * ny * nz);
  field.fill(1.0);

  for (let iz = 0; iz < nz; iz++) {
    const pz = minZ + iz * step;
    for (let iy = 0; iy < ny; iy++) {
      const py = minY + iy * step;
      const rowOffset = iz * strideZ + iy * strideY;
      for (let ix = 0; ix < nx; ix++) {
        const px = minX + ix * step;
        // Skip rápido fora do cilindro envolvente
        if (px * px + pz * pz > 0.27) continue;
        field[rowOffset + ix] = evalSculptureSDF(px, py, pz);
      }
    }
  }

  const cellVertIndex = new Int32Array((nx - 1) * (ny - 1) * (nz - 1));
  cellVertIndex.fill(-1);
  const cStrideY = nx - 1;
  const cStrideZ = (nx - 1) * (ny - 1);

  const positions = [];
  const normals = [];
  const zones = [];

  const cornerOffsets = [
    [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
    [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
  ];
  const cellEdges = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  const cornerVals = new Float32Array(8);
  const tmpGrad = new THREE.Vector3();

  for (let iz = 0; iz < nz - 1; iz++) {
    for (let iy = 0; iy < ny - 1; iy++) {
      for (let ix = 0; ix < nx - 1; ix++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const co = cornerOffsets[c];
          const v = field[(iz + co[2]) * strideZ + (iy + co[1]) * strideY + (ix + co[0])];
          cornerVals[c] = v;
          if (v < 0.0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;

        let sx = 0, sy = 0, sz = 0, crossings = 0;
        for (let e = 0; e < 12; e++) {
          const a = cellEdges[e][0];
          const b = cellEdges[e][1];
          const va = cornerVals[a];
          const vb = cornerVals[b];
          if ((va < 0.0) === (vb < 0.0)) continue;
          const t = va / (va - vb);
          const ca = cornerOffsets[a];
          const cb = cornerOffsets[b];
          sx += minX + (ix + ca[0] + (cb[0] - ca[0]) * t) * step;
          sy += minY + (iy + ca[1] + (cb[1] - ca[1]) * t) * step;
          sz += minZ + (iz + ca[2] + (cb[2] - ca[2]) * t) * step;
          crossings++;
        }

        let vx = sx / crossings;
        let vy = sy / crossings;
        let vz = sz / crossings;

        // Projeção de Newton na superfície exata SDF = 0 (elimina qualquer degrau de voxel)
        for (let it = 0; it < projectIterations; it++) {
          const dist = evalSculptureSDF(vx, vy, vz);
          evalSDFGradient(vx, vy, vz, tmpGrad);
          vx -= tmpGrad.x * dist * 0.85;
          vy -= tmpGrad.y * dist * 0.85;
          vz -= tmpGrad.z * dist * 0.85;
        }

        evalSDFGradient(vx, vy, vz, tmpGrad);
        const vIdx = positions.length / 3;
        cellVertIndex[iz * cStrideZ + iy * cStrideY + ix] = vIdx;
        positions.push(vx, vy, vz);
        normals.push(tmpGrad.x, tmpGrad.y, tmpGrad.z);
        zones.push(evalCoutureGrowthZone(vx, vy, vz));
      }
    }
  }

  const indices = [];
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const cr = new THREE.Vector3();

  function pushOrientedQuad(i0, i1, i2, i3) {
    if (i0 < 0 || i1 < 0 || i2 < 0 || i3 < 0) return;
    const p0x = positions[i0 * 3], p0y = positions[i0 * 3 + 1], p0z = positions[i0 * 3 + 2];
    const n0x = normals[i0 * 3], n0y = normals[i0 * 3 + 1], n0z = normals[i0 * 3 + 2];

    e1.set(positions[i1 * 3] - p0x, positions[i1 * 3 + 1] - p0y, positions[i1 * 3 + 2] - p0z);
    e2.set(positions[i2 * 3] - p0x, positions[i2 * 3 + 1] - p0y, positions[i2 * 3 + 2] - p0z);
    cr.crossVectors(e1, e2);

    if (cr.x * n0x + cr.y * n0y + cr.z * n0z >= 0.0) {
      indices.push(i0, i1, i2, i0, i2, i3);
    } else {
      indices.push(i0, i2, i1, i0, i3, i2);
    }
  }

  for (let iz = 1; iz < nz - 1; iz++) {
    for (let iy = 1; iy < ny - 1; iy++) {
      for (let ix = 1; ix < nx - 1; ix++) {
        const v0 = field[iz * strideZ + iy * strideY + ix] < 0.0;

        // Aresta +X
        if (ix < nx - 1 && v0 !== (field[iz * strideZ + iy * strideY + (ix + 1)] < 0.0)) {
          pushOrientedQuad(
            cellVertIndex[(iz - 1) * cStrideZ + (iy - 1) * cStrideY + ix],
            cellVertIndex[(iz - 1) * cStrideZ + iy * cStrideY + ix],
            cellVertIndex[iz * cStrideZ + iy * cStrideY + ix],
            cellVertIndex[iz * cStrideZ + (iy - 1) * cStrideY + ix]
          );
        }
        // Aresta +Y
        if (iy < ny - 1 && v0 !== (field[iz * strideZ + (iy + 1) * strideY + ix] < 0.0)) {
          pushOrientedQuad(
            cellVertIndex[(iz - 1) * cStrideZ + iy * cStrideY + (ix - 1)],
            cellVertIndex[iz * cStrideZ + iy * cStrideY + (ix - 1)],
            cellVertIndex[iz * cStrideZ + iy * cStrideY + ix],
            cellVertIndex[(iz - 1) * cStrideZ + iy * cStrideY + ix]
          );
        }
        // Aresta +Z
        if (iz < nz - 1 && v0 !== (field[(iz + 1) * strideZ + iy * strideY + ix] < 0.0)) {
          pushOrientedQuad(
            cellVertIndex[iz * cStrideZ + (iy - 1) * cStrideY + (ix - 1)],
            cellVertIndex[iz * cStrideZ + iy * cStrideY + (ix - 1)],
            cellVertIndex[iz * cStrideZ + iy * cStrideY + ix],
            cellVertIndex[iz * cStrideZ + (iy - 1) * cStrideY + ix]
          );
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('aZone', new THREE.Float32BufferAttribute(zones, 1));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

// ============================================================================
// GEOMETRIAS PROCEDURAIS PARA CRISTAIS, PÉTALAS PLISSADAS E RAMOS / CROMO
// ============================================================================
function buildCrystalPrismGeometry() {
  const sides = 6;
  const hShaft = 0.68;
  const hTip = 1.0;
  const rBase = 0.14;
  const rMid = 0.115;

  const ringBase = [];
  const ringMid = [];
  for (let i = 0; i < sides; i++) {
    const ang = (i / sides) * Math.PI * 2 + (i % 2 === 0 ? 0.06 : -0.04);
    const asym = 0.88 + ((i * 37) % 10) * 0.025;
    ringBase.push([Math.cos(ang) * rBase * asym, -0.02, Math.sin(ang) * rBase * asym]);
    ringMid.push([Math.cos(ang) * rMid * asym, hShaft, Math.sin(ang) * rMid * asym]);
  }
  const apex = [0.01, hTip, -0.008];

  const pos = [];
  const uvs = [];
  function pushTri(a, b, c, ua, ub, uc) {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uvs.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  }

  for (let i = 0; i < sides; i++) {
    const ni = (i + 1) % sides;
    const b0 = ringBase[i], b1 = ringBase[ni];
    const m0 = ringMid[i], m1 = ringMid[ni];
    const u0 = i / sides, u1 = (i + 1) / sides;

    pushTri(b0, b1, m1, [u0, 0], [u1, 0], [u1, 0.68]);
    pushTri(b0, m1, m0, [u0, 0], [u1, 0.68], [u0, 0.68]);
    pushTri(m0, m1, apex, [u0, 0.68], [u1, 0.68], [(u0 + u1) * 0.5, 1.0]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function buildCouturePetalGeometry() {
  const segU = 14;
  const segV = 9;
  const pos = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const width = Math.sin(v * 2.45) * 0.44 + 0.04;
    const archY = v * 0.88;
    const curlZ = Math.pow(v, 1.85) * 0.36;

    for (let iu = 0; iu <= segU; iu++) {
      const uNorm = iu / segU;
      const u = (uNorm - 0.5) * 2.0;
      const pleat = Math.sin(u * 24.0) * 0.022 * Math.pow(v, 0.8);
      const cupZ = (1.0 - u * u) * 0.08 * v;
      const scallopY = Math.cos(u * Math.PI * 0.5) * 0.09 * v;

      const x = u * width;
      const y = archY + scallopY;
      const z = curlZ - cupZ + pleat;

      pos.push(x, y, z);
      uvs.push(uNorm, v);
    }
  }

  const row = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCreepingTendrilGeometry() {
  const segLen = 13;
  const radial = 5;
  const pos = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segLen; i++) {
    const t = i / segLen;
    // Serpenteia ao longo da tangente (+Z local) colado à pele (+Y = normal da pele)
    const cx = Math.sin(t * Math.PI * 2.3) * 0.11 * Math.sin(t * Math.PI);
    const cy = Math.sin(t * Math.PI) * 0.042 + (t > 0.75 ? (t - 0.75) * 0.14 : 0.0);
    const cz = t * 0.95;
    const radius = (1.0 - Math.pow(t, 1.35)) * 0.024 + 0.003;

    for (let r = 0; r <= radial; r++) {
      const ang = (r / radial) * Math.PI * 2;
      const nx = Math.cos(ang) * radius;
      const ny = Math.sin(ang) * radius * 0.75;
      pos.push(cx + nx, cy + ny, cz);
      uvs.push(r / radial, t);
    }
  }

  const row = radial + 1;
  for (let i = 0; i < segLen; i++) {
    for (let r = 0; r < radial; r++) {
      const a = i * row + r;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, d, a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// BLOCOS GLSL COMPARTILHADOS (RUÍDO 3D, CAMPO TÁTIL E RESPIRAÇÃO DO CORPO)
// ============================================================================
const GLSL_SHARED = /* glsl */ `
  uniform float uTime;
  uniform vec4 uTouchNodes[${MAX_TOUCH_NODES}];
  uniform vec4 uTouchParams[${MAX_TOUCH_NODES}];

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

  vec2 evalTouchField(vec3 p, float organicWarp) {
    float energy = 0.0;
    float hotContact = 0.0;
    for (int i = 0; i < ${MAX_TOUCH_NODES}; i++) {
      vec4 node = uTouchNodes[i];
      float age = node.w;
      if (age < 0.0 || age >= 1.0) continue;

      vec4 prm = uTouchParams[i];
      float strength = prm.x;
      float maxRad = prm.y;

      float expand = smoothstep(0.0, 0.34, age);
      float fade = 1.0 - smoothstep(0.30, 1.0, age);
      float rad = mix(0.05, maxRad, expand);

      float d = length(p - node.xyz) - organicWarp * 0.085 * expand;
      float inf = (1.0 - smoothstep(0.0, rad, d)) * fade * strength;

      float hot = (1.0 - smoothstep(0.0, 0.12, length(p - node.xyz)))
                * (1.0 - smoothstep(0.0, 0.32, age)) * strength;

      energy = max(energy, inf) + inf * 0.24;
      hotContact = max(hotContact, hot);
    }
    return vec2(clamp(energy, 0.0, 1.35), clamp(hotContact, 0.0, 1.0));
  }

  vec3 getBodyDisplacement(vec3 pos, vec3 norm, float time, float hotTouch) {
    float chestMask = smoothstep(-0.62, 0.02, pos.y) * (1.0 - smoothstep(0.28, 0.62, pos.y));
    float breath = sin(time * 1.42) * 0.011 * chestMask;

    float distHeart = length(pos - vec3(0.04, 0.04, 0.12));
    float beatPhase = fract(time * 0.72 - distHeart * 0.52);
    float pulse = exp(-beatPhase * 6.2) * sin(beatPhase * 18.84) * 0.0042;

    float tremor = sin(time * 44.0 + pos.y * 30.0 + pos.x * 24.0) * 0.0034 * hotTouch;
    return norm * (breath + pulse + tremor);
  }
`;

// ============================================================================
// AMOSTRADOR DE SUPERFÍCIE PARA ANCORAR CRISTAIS, FLORES E RAMOS NA PELE
// ============================================================================
function sampleSurfaceInstances(geometry, { crystalClusters = 140, petals = 520, tendrils = 860 } = {}) {
  const posAttr = geometry.getAttribute('position');
  const normAttr = geometry.getAttribute('normal');
  const zoneAttr = geometry.getAttribute('aZone');
  const idxAttr = geometry.getIndex();

  const triCount = idxAttr ? idxAttr.count / 3 : posAttr.count / 3;
  const cdf = new Float32Array(triCount);
  let totalWeight = 0;

  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const pC = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const cr = new THREE.Vector3();

  for (let t = 0; t < triCount; t++) {
    const i0 = idxAttr ? idxAttr.getX(t * 3) : t * 3;
    const i1 = idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2;

    pA.fromBufferAttribute(posAttr, i0);
    pB.fromBufferAttribute(posAttr, i1);
    pC.fromBufferAttribute(posAttr, i2);

    v1.subVectors(pB, pA);
    v2.subVectors(pC, pA);
    const area = cr.crossVectors(v1, v2).length() * 0.5;
    const zAvg = zoneAttr
      ? (zoneAttr.getX(i0) + zoneAttr.getX(i1) + zoneAttr.getX(i2)) / 3
      : evalCoutureGrowthZone((pA.x + pB.x + pC.x) / 3, (pA.y + pB.y + pC.y) / 3, (pA.z + pB.z + pC.z) / 3);

    const w = area * (zAvg > 0.22 ? zAvg * zAvg : 0.02);
    totalWeight += w;
    cdf[t] = totalWeight;
  }

  const nA = new THREE.Vector3();
  const nB = new THREE.Vector3();
  const nC = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const altVec = new THREE.Vector3(1, 0, 0);

  function pickSurfacePoint(outPos, outNorm, outTan) {
    const r = Math.random() * totalWeight;
    let lo = 0, hi = triCount - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < r) lo = mid + 1;
      else hi = mid;
    }

    const i0 = idxAttr ? idxAttr.getX(lo * 3) : lo * 3;
    const i1 = idxAttr ? idxAttr.getX(lo * 3 + 1) : lo * 3 + 1;
    const i2 = idxAttr ? idxAttr.getX(lo * 3 + 2) : lo * 3 + 2;

    let u = Math.random();
    let v = Math.random();
    if (u + v > 1.0) {
      u = 1.0 - u;
      v = 1.0 - v;
    }
    const w = 1.0 - u - v;

    pA.fromBufferAttribute(posAttr, i0);
    pB.fromBufferAttribute(posAttr, i1);
    pC.fromBufferAttribute(posAttr, i2);
    outPos.set(
      pA.x * w + pB.x * u + pC.x * v,
      pA.y * w + pB.y * u + pC.y * v,
      pA.z * w + pB.z * u + pC.z * v
    );

    nA.fromBufferAttribute(normAttr, i0);
    nB.fromBufferAttribute(normAttr, i1);
    nC.fromBufferAttribute(normAttr, i2);
    outNorm.set(
      nA.x * w + nB.x * u + nC.x * v,
      nA.y * w + nB.y * u + nC.y * v,
      nA.z * w + nB.z * u + nC.z * v
    ).normalize();

    const ref = Math.abs(outNorm.y) > 0.9 ? altVec : upVec;
    outTan.crossVectors(ref, outNorm).normalize();
    // Inclina o fluxo tangencial para subir organicamente pelo corpo
    const bitan = v1.crossVectors(outNorm, outTan).normalize();
    const flowAngle = Math.random() * Math.PI * 2;
    outTan
      .multiplyScalar(Math.cos(flowAngle) * 0.55)
      .addScaledVector(bitan, Math.sin(flowAngle) * 0.85 + 0.35)
      .normalize();

    const zoneVal = zoneAttr
      ? zoneAttr.getX(i0) * w + zoneAttr.getX(i1) * u + zoneAttr.getX(i2) * v
      : evalCoutureGrowthZone(outPos.x, outPos.y, outPos.z);
    return zoneVal;
  }

  function createInstancedMesh(baseGeo, count, populateFn, material) {
    const instGeo = new THREE.InstancedBufferGeometry();
    instGeo.index = baseGeo.index;
    Object.keys(baseGeo.attributes).forEach((k) => {
      instGeo.setAttribute(k, baseGeo.attributes[k]);
    });

    const aRootPos = new Float32Array(count * 3);
    const aRootNorm = new Float32Array(count * 3);
    const aRootTan = new Float32Array(count * 3);
    const aMeta = new Float32Array(count * 4); // (seed, scale, zone, variant)

    populateFn({ count, aRootPos, aRootNorm, aRootTan, aMeta });

    instGeo.setAttribute('aRootPos', new THREE.InstancedBufferAttribute(aRootPos, 3));
    instGeo.setAttribute('aRootNorm', new THREE.InstancedBufferAttribute(aRootNorm, 3));
    instGeo.setAttribute('aRootTan', new THREE.InstancedBufferAttribute(aRootTan, 3));
    instGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(aMeta, 4));
    instGeo.instanceCount = count;

    const mesh = new THREE.Mesh(instGeo, material);
    mesh.frustumCulled = false;
    return mesh;
  }

  const pos = new THREE.Vector3();
  const norm = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const bitan = new THREE.Vector3();

  // 1. Drusas de Cristais (4 a 5 cristais agrupados por núcleo para estética de geodo/coroa)
  const shardsPerCluster = 5;
  const totalCrystals = crystalClusters * shardsPerCluster;
  const crystalData = ({ aRootPos, aRootNorm, aRootTan, aMeta }) => {
    let idx = 0;
    for (let c = 0; c < crystalClusters; c++) {
      let zVal = 0;
      // Prioriza coroa, têmporas, ombros, dorso e antebraço para os cristais
      for (let tries = 0; tries < 5; tries++) {
        zVal = pickSurfacePoint(pos, norm, tan);
        if (zVal > 0.55 && (pos.y > 0.16 || pos.z > 0.16 || pos.z < -0.10)) break;
      }
      bitan.crossVectors(norm, tan).normalize();
      const clusterColorVariant = Math.random();

      for (let s = 0; s < shardsPerCluster; s++) {
        const isPrimary = s === 0;
        const spreadAngle = (s / shardsPerCluster) * Math.PI * 2 + Math.random() * 0.5;
        const offsetDist = isPrimary ? 0.0 : 0.012 + Math.random() * 0.022;

        const px = pos.x + (tan.x * Math.cos(spreadAngle) + bitan.x * Math.sin(spreadAngle)) * offsetDist;
        const py = pos.y + (tan.y * Math.cos(spreadAngle) + bitan.y * Math.sin(spreadAngle)) * offsetDist;
        const pz = pos.z + (tan.z * Math.cos(spreadAngle) + bitan.z * Math.sin(spreadAngle)) * offsetDist;

        // Inclina as pontas secundárias para fora como uma drusa natural
        const splay = isPrimary ? 0.12 : 0.36 + Math.random() * 0.34;
        const nx = norm.x + (tan.x * Math.cos(spreadAngle) + bitan.x * Math.sin(spreadAngle)) * splay + 0.08 * tan.x;
        const ny = norm.y + (tan.y * Math.cos(spreadAngle) + bitan.y * Math.sin(spreadAngle)) * splay + 0.18;
        const nz = norm.z + (tan.z * Math.cos(spreadAngle) + bitan.z * Math.sin(spreadAngle)) * splay;
        const nLen = Math.hypot(nx, ny, nz) || 1;

        aRootPos[idx * 3] = px;
        aRootPos[idx * 3 + 1] = py;
        aRootPos[idx * 3 + 2] = pz;

        aRootNorm[idx * 3] = nx / nLen;
        aRootNorm[idx * 3 + 1] = ny / nLen;
        aRootNorm[idx * 3 + 2] = nz / nLen;

        aRootTan[idx * 3] = tan.x;
        aRootTan[idx * 3 + 1] = tan.y;
        aRootTan[idx * 3 + 2] = tan.z;

        const baseScale = isPrimary
          ? 0.14 + Math.random() * 0.16
          : 0.065 + Math.random() * 0.11;
        aMeta[idx * 4] = Math.random();
        aMeta[idx * 4 + 1] = baseScale;
        aMeta[idx * 4 + 2] = clamp(zVal, 0.0, 1.0);
        aMeta[idx * 4 + 3] = clusterColorVariant;
        idx++;
      }
    }
  };

  // 2. Pétalas Plissadas de Alta-Costura
  const petalData = ({ count, aRootPos, aRootNorm, aRootTan, aMeta }) => {
    for (let i = 0; i < count; i++) {
      const zVal = pickSurfacePoint(pos, norm, tan);
      aRootPos[i * 3] = pos.x;
      aRootPos[i * 3 + 1] = pos.y;
      aRootPos[i * 3 + 2] = pos.z;

      aRootNorm[i * 3] = norm.x;
      aRootNorm[i * 3 + 1] = norm.y;
      aRootNorm[i * 3 + 2] = norm.z;

      aRootTan[i * 3] = tan.x;
      aRootTan[i * 3 + 1] = tan.y;
      aRootTan[i * 3 + 2] = tan.z;

      aMeta[i * 4] = Math.random();
      aMeta[i * 4 + 1] = 0.085 + Math.random() * 0.135;
      aMeta[i * 4 + 2] = clamp(zVal, 0.0, 1.0);
      aMeta[i * 4 + 3] = Math.random();
    }
  };

  // 3. Ramos Botânicos & Filigrana de Cromo Líquido
  const tendrilData = ({ count, aRootPos, aRootNorm, aRootTan, aMeta }) => {
    for (let i = 0; i < count; i++) {
      const zVal = pickSurfacePoint(pos, norm, tan);
      aRootPos[i * 3] = pos.x;
      aRootPos[i * 3 + 1] = pos.y;
      aRootPos[i * 3 + 2] = pos.z;

      aRootNorm[i * 3] = norm.x;
      aRootNorm[i * 3 + 1] = norm.y;
      aRootNorm[i * 3 + 2] = norm.z;

      aRootTan[i * 3] = tan.x;
      aRootTan[i * 3 + 1] = tan.y;
      aRootTan[i * 3 + 2] = tan.z;

      aMeta[i * 4] = Math.random();
      aMeta[i * 4 + 1] = 0.13 + Math.random() * 0.16;
      aMeta[i * 4 + 2] = clamp(zVal, 0.12, 1.0);
      // 0..0.48 = Cromo Líquido (ref. luva metálica), 0.48..1.0 = Ramo Botânico Jade/Coral
      aMeta[i * 4 + 3] = Math.random();
    }
  };

  return { createInstancedMesh, totalCrystals, crystalData, petals, petalData, tendrils, tendrilData };
}

// ============================================================================
// SINTETIZADOR WEB AUDIO TÁTIL MINIMALISTA (ZERO DOWNLOADS EXTERNOS)
// ============================================================================
function createTactileSynth() {
  let ctx = null;
  let lastChimeTime = 0;
  const harmonicScaleHz = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

  function unlock() {
    if (!CONCEPT_SENSES_CONFIG.tactileAudioEnabled) return;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function triggerTouchGrain(intensity = 0.6, heightNorm = 0.5) {
    if (!CONCEPT_SENSES_CONFIG.tactileAudioEnabled || document.hidden) return;
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    if (now - lastChimeTime < 0.13) return;
    lastChimeTime = now;

    try {
      const idx = clamp(
        Math.floor(heightNorm * (harmonicScaleHz.length - 1) + (Math.random() * 2 - 1)),
        0,
        harmonicScaleHz.length - 1
      );
      const freq = harmonicScaleHz[idx];
      const peakGain = clamp(CONCEPT_SENSES_CONFIG.tactileAudioGain * intensity, 0.004, 0.055);

      // Harmônico cristalino suave
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.008, now + 0.45);

      // Pulso tátil sub-grave de pele
      const sub = ctx.createOscillator();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(62, now);
      sub.frequency.exponentialRampToValueAtTime(44, now + 0.28);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.linearRampToValueAtTime(peakGain * 1.15, now + 0.02);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);

      osc.connect(gain);
      sub.connect(subGain);
      gain.connect(ctx.destination);
      subGain.connect(ctx.destination);

      osc.start(now);
      sub.start(now);
      osc.stop(now + 0.62);
      sub.stop(now + 0.34);
    } catch {}
  }

  return { unlock, triggerTouchGrain };
}

// ============================================================================
// ESTILOS ESCOPADOS DO MINI-HUD EDITORIAL (CÂMERAS + PULSO)
// ============================================================================
function injectScopedHudStyles() {
  if (document.getElementById('ojo-aug-senses-style')) return;
  const st = document.createElement('style');
  st.id = 'ojo-aug-senses-style';
  st.textContent = `
    #sec-concept .aug-senses-hud {
      position: absolute;
      left: 50%;
      bottom: clamp(18px, calc(2.1 * var(--u, 1.25vw)), 36px);
      transform: translateX(-50%);
      z-index: 25;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 8px;
      border-radius: 999px;
      background: rgba(9, 11, 16, 0.72);
      border: 1px solid rgba(243, 240, 234, 0.18);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 12px 36px rgba(0, 0, 0, 0.34);
      pointer-events: auto;
      user-select: none;
    }

    #sec-concept .aug-senses-cam-btn,
    #sec-concept .aug-senses-pulse-btn {
      height: 28px;
      padding: 0 12px;
      border-radius: 999px;
      border: 1px solid transparent;
      background: transparent;
      color: rgba(243, 240, 234, 0.66);
      font-family: var(--ds-font-mono, monospace);
      font-size: clamp(7.5px, calc(0.44 * var(--u, 1.25vw)), 9px);
      letter-spacing: 0.16em;
      text-transform: uppercase;
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition:
        color 0.25s ease,
        background-color 0.28s cubic-bezier(0.22, 1, 0.36, 1),
        border-color 0.28s ease,
        transform 0.25s ease;
    }

    #sec-concept .aug-senses-cam-btn:hover {
      color: #ffffff;
      background: rgba(243, 240, 234, 0.08);
    }

    #sec-concept .aug-senses-cam-btn.is-active {
      color: #0b0d12;
      background: #f3f0ea;
      border-color: #f3f0ea;
    }

    #sec-concept .aug-senses-sep {
      width: 1px;
      height: 14px;
      background: rgba(243, 240, 234, 0.18);
      margin: 0 2px;
    }

    #sec-concept .aug-senses-pulse-btn {
      border-color: rgba(229, 169, 112, 0.38);
      color: #e5a970;
    }

    #sec-concept .aug-senses-pulse-btn:hover {
      background: #e5a970;
      border-color: #e5a970;
      color: #090b10;
      transform: scale(1.03);
    }

    #sec-concept .aug-senses-dot {
      width: 5.5px;
      height: 5.5px;
      border-radius: 50%;
      background: currentColor;
      box-shadow: 0 0 8px currentColor;
    }

    @media (max-width: 1220px) {
      #sec-concept .aug-senses-hud {
        left: auto;
        right: calc(7 * var(--u, 1.25vw));
        transform: none;
      }
      #sec-concept .aug-senses-cam-name {
        display: none;
      }
    }
  `;
  document.head.appendChild(st);
}

// ============================================================================
// MONTAGEM DA EXPERIÊNCIA CAPÍTULO 02 (AUGMENTED SENSES)
// ============================================================================
let mountedController = null;

function resolveMountArgs(arg1, arg2) {
  if (typeof HTMLElement !== 'undefined' && arg1 instanceof HTMLElement) {
    return { container: arg1, ...(arg2 || {}) };
  }
  const opts = arg1 && typeof arg1 === 'object' ? arg1 : {};
  return {
    container: opts.container || opts.el || opts.host || document.getElementById('sec-concept'),
    ...opts,
  };
}

export function initConceptSection(arg1, arg2) {
  if (mountedController) return mountedController;

  const { container } = resolveMountArgs(arg1, arg2);
  if (!container) return null;

  injectScopedHudStyles();

  // Cena, Câmera Editorial Teleobjetiva e Renderizador acoplado ao threeBridge / opticalPostFX
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07090e);

  const camera = new THREE.PerspectiveCamera(
    27,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    30
  );

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio?.(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize?.(window.innerWidth, window.innerHeight);
  renderer.setClearColor?.(0x07090e, 1);
  container.appendChild(renderer.domElement);

  const synth = createTactileSynth();

  // Uniforms compartilhados entre Pele, Cristais, Pétalas, Ramos e Ciclorama
  const touchNodes = Array.from({ length: MAX_TOUCH_NODES }, () => new THREE.Vector4(0, 0, 0, -1));
  const touchParams = Array.from({ length: MAX_TOUCH_NODES }, () => new THREE.Vector4(0, 0.35, 0, 0));

  const sharedUniforms = {
    uTime: { value: 0 },
    uTouchNodes: { value: touchNodes },
    uTouchParams: { value: touchParams },
    uCrystalScale: { value: CONCEPT_SENSES_CONFIG.crystalScale },
    uPetalScale: { value: CONCEPT_SENSES_CONFIG.petalScale },
    uTendrilScale: { value: CONCEPT_SENSES_CONFIG.tendrilScale },
    uGlobalAura: { value: 0 },
  };

  // 1. Ciclorama Fotográfico de Estúdio (Halo chiaroscuro sem banding)
  const backdropMat = new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uGlobalAura: sharedUniforms.uGlobalAura,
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
      uniform float uGlobalAura;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec2 p = vUv - vec2(0.54, 0.52);
        p.x *= 1.35;
        float r = length(p);

        vec3 obsidian = vec3(0.026, 0.033, 0.050);
        vec3 slateAura = vec3(0.068, 0.095, 0.125);
        vec3 cyanGlow = vec3(0.08, 0.24, 0.29);
        vec3 amberGlow = vec3(0.26, 0.15, 0.11);

        float halo = exp(-r * r * 3.2);
        vec3 col = mix(obsidian, slateAura, halo);
        col += cyanGlow * exp(-length(vUv - vec2(0.62, 0.62)) * 3.8) * (0.24 + uGlobalAura * 0.25);
        col += amberGlow * exp(-length(vUv - vec2(0.44, 0.38)) * 4.2) * (0.20 + uGlobalAura * 0.28);

        // Dither cinematográfico para eliminar banding no gradiente escuro
        col += (hash21(vUv * 1024.0 + fract(uTime)) - 0.5) * 0.008;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const backdropQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), backdropMat);
  backdropQuad.frustumCulled = false;
  backdropQuad.renderOrder = -10;
  scene.add(backdropQuad);

  // Grupo principal da escultura (levemente deslocado à direita do bloco editorial esquerdo)
  const rigGroup = new THREE.Group();
  rigGroup.position.set(0.06, -0.02, 0.0);
  scene.add(rigGroup);

  // 2. Material da Pele Sensorial (Porcelana Obsidiana -> Topografia + Nervuras em Relevo)
  const skinMaterial = new THREE.ShaderMaterial({
    extensions: { derivatives: true },
    uniforms: {
      uTime: sharedUniforms.uTime,
      uTouchNodes: sharedUniforms.uTouchNodes,
      uTouchParams: sharedUniforms.uTouchParams,
    },
    vertexShader: /* glsl */ `
      ${GLSL_SHARED}
      attribute float aZone;
      varying vec3 vObjPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      varying float vTouchEnergy;
      varying float vHotTouch;
      varying float vZone;

      void main() {
        float warp = vnoise(position * 5.2 + vec3(0.0, uTime * 0.18, 0.0)) - 0.5;
        vec2 tField = evalTouchField(position, warp);
        vTouchEnergy = tField.x;
        vHotTouch = tField.y;
        vZone = aZone;
        vObjPos = position;

        vec3 displaced = position + getBodyDisplacement(position, normal, uTime, vHotTouch);
        // Intumescimento sutil da epiderme onde os cristais e nervuras despertam
        displaced += normal * (vTouchEnergy * 0.0075 * aZone);

        vec4 wp = modelMatrix * vec4(displaced, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_SHARED}
      varying vec3 vObjPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      varying float vTouchEnergy;
      varying float vHotTouch;
      varying float vZone;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNorm);

        // Padrão 1: Nervuras botânicas ramificadas (ridged multi-octave noise)
        vec3 np = vObjPos * 9.5;
        float n1 = vnoise(np + vec3(0.0, -uTime * 0.12, 0.0));
        float n2 = vnoise(np * 2.15 - vec3(n1 * 1.4));
        float veinRaw = 1.0 - abs(n2 * 2.0 - 1.0);
        float veins = pow(clamp(veinRaw, 0.0, 1.0), 5.5);

        // Padrão 2: Ondas topográficas de alta-costura (ref. linhas concêntricas orgânicas)
        float topoCoord = vObjPos.y * 15.0 + n1 * 3.4 + vObjPos.x * 6.0;
        float topoWave = 0.5 + 0.5 * sin(topoCoord * 3.14159 - uTime * 1.1);
        float topoLines = smoothstep(0.68, 0.96, topoWave);

        float reveal = smoothstep(0.04, 0.72, vTouchEnergy);

        // Perturbação real de normais (bump) nas nervuras e faixas reveladas
        float heightField = (veins * 0.75 + topoLines * 0.35) * reveal;
        vec3 dPdx = dFdx(vWorldPos);
        vec3 dPdy = dFdy(vWorldPos);
        float dHdx = dFdx(heightField);
        float dHdy = dFdy(heightField);
        vec3 surfGrad = normalize(cross(dPdy, N)) * dHdx + normalize(cross(N, dPdx)) * dHdy;
        N = normalize(N - surfGrad * 0.65);

        // Pele base: obsidiana acetinada com subsurface quente sutil
        vec3 baseSkin = vec3(0.072, 0.084, 0.106);
        vec3 topoCeladon = vec3(0.36, 0.78, 0.76);
        vec3 topoTerracotta = vec3(0.84, 0.45, 0.43);
        vec3 topoIvory = vec3(0.92, 0.89, 0.84);

        vec3 palette = mix(topoCeladon, topoTerracotta, smoothstep(0.2, 0.8, n1));
        palette = mix(palette, topoIvory, topoLines * 0.65);

        vec3 albedo = mix(baseSkin, palette * 0.58, reveal * (0.38 + 0.62 * topoWave) * (0.45 + 0.55 * vZone));

        // Iluminação fotográfica de estúdio (3 luzes dramáticas de moda)
        vec3 L_key = normalize(vec3(-0.75, 0.62, 0.55));   // Chave âmbar quente
        vec3 L_rim = normalize(vec3(0.85, 0.35, -0.68));   // Recorte ciano elétrico
        vec3 L_fill = normalize(vec3(0.15, -0.55, 0.75));  // Bounce ametista suave

        float diffKey = max(dot(N, L_key), 0.0);
        float diffRim = max(dot(N, L_rim), 0.0);
        float diffFill = max(dot(N, L_fill), 0.0);

        vec3 H_key = normalize(L_key + V);
        vec3 H_rim = normalize(L_rim + V);
        float specRough = mix(26.0, 58.0, reveal);
        float specKey = pow(max(dot(N, H_key), 0.0), specRough) * mix(0.22, 0.55, reveal);
        float specRim = pow(max(dot(N, H_rim), 0.0), 34.0) * 0.42;

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);

        vec3 lit = albedo * 0.24;
        lit += albedo * diffKey * vec3(1.05, 0.84, 0.68) * 1.15;
        lit += albedo * diffRim * vec3(0.45, 0.88, 0.95) * 0.95;
        lit += albedo * diffFill * vec3(0.55, 0.36, 0.72) * 0.42;

        lit += vec3(1.0, 0.86, 0.72) * specKey;
        lit += vec3(0.48, 0.92, 0.98) * specRim;
        lit += mix(vec3(0.22, 0.56, 0.64), vec3(0.88, 0.62, 0.42), diffKey) * fresnel * 0.52;

        // Brilho bioluminescente nas nervuras capilares e no epicentro do toque
        vec3 veinGlow = mix(vec3(0.92, 0.46, 0.38), vec3(0.45, 0.95, 0.88), n1);
        lit += veinGlow * veins * reveal * 0.95;
        lit += vec3(0.95, 0.72, 0.52) * vHotTouch * fresnel * 0.55;

        gl_FragColor = vec4(lit, 1.0);
      }
    `,
  });

  // 3. Shader das Drusas de Cristais (Ametista, Quartzo & Âmbar com refração fake leve)
  const crystalMaterial = new THREE.ShaderMaterial({
    extensions: { derivatives: true },
    uniforms: {
      uTime: sharedUniforms.uTime,
      uTouchNodes: sharedUniforms.uTouchNodes,
      uTouchParams: sharedUniforms.uTouchParams,
      uCrystalScale: sharedUniforms.uCrystalScale,
    },
    vertexShader: /* glsl */ `
      ${GLSL_SHARED}
      uniform float uCrystalScale;
      attribute vec3 aRootPos;
      attribute vec3 aRootNorm;
      attribute vec3 aRootTan;
      attribute vec4 aMeta; // (seed, scale, zone, variant)

      varying vec3 vWorldPos;
      varying float vTipUv;
      varying float vVariant;
      varying float vGrowth;

      void main() {
        float seed = aMeta.x;
        float maxScale = aMeta.y * uCrystalScale;
        float zone = aMeta.z;
        vVariant = aMeta.w;
        vTipUv = uv.y;

        float warp = vnoise(aRootPos * 5.2 + vec3(0.0, uTime * 0.18, 0.0)) - 0.5;
        vec2 tField = evalTouchField(aRootPos, warp);

        // Limiar escalonado por semente para que a drusa cresça cristal por cristal
        float threshold = 0.14 + seed * 0.28;
        float g = smoothstep(threshold, threshold + 0.46, tField.x) * zone;

        // Descarta completamente instâncias adormecidas antes do rasterizador
        if (g < 0.003 || maxScale < 0.001) {
          gl_Position = vec4(2.0, 2.0, 2.0, 0.0);
          return;
        }

        // Overshoot elástico sutil ao cristalizar
        float elastic = sin(g * 1.570796) + sin(g * 3.14159) * 0.14;
        vGrowth = g;

        vec3 N = normalize(aRootNorm);
        vec3 T = normalize(aRootTan - N * dot(aRootTan, N));
        vec3 B = cross(N, T);

        float rot = seed * 6.28318;
        vec3 T2 = T * cos(rot) + B * sin(rot);
        vec3 B2 = -T * sin(rot) + B * cos(rot);

        vec3 local = position;
        local.xz *= maxScale * (0.45 + 0.55 * elastic);
        local.y *= maxScale * 1.45 * elastic;

        vec3 rootWorld = aRootPos + getBodyDisplacement(aRootPos, N, uTime, tField.y);
        vec3 oriented = T2 * local.x + N * local.y + B2 * local.z;

        vec4 wp = modelMatrix * vec4(rootWorld + oriented, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying float vTipUv;
      varying float vVariant;
      varying float vGrowth;

      void main() {
        // Normais facetadas nítidas por derivada de tela (visual de cristal lapidado)
        vec3 fdx = dFdx(vWorldPos);
        vec3 fdy = dFdy(vWorldPos);
        vec3 N = normalize(cross(fdx, fdy));
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Variação mineral: Ametista Violeta (ref. 4), Azul Safira/Gelo (ref. 5) e Quartzo Âmbar
        vec3 coreAmethyst = mix(vec3(0.24, 0.09, 0.42), vec3(0.76, 0.56, 0.96), vTipUv);
        vec3 coreSapphire = mix(vec3(0.05, 0.22, 0.52), vec3(0.48, 0.88, 1.0), vTipUv);
        vec3 coreAmber = mix(vec3(0.36, 0.16, 0.08), vec3(0.96, 0.76, 0.52), vTipUv);

        vec3 mineral = vVariant < 0.48
          ? coreAmethyst
          : (vVariant < 0.80 ? coreSapphire : coreAmber);

        vec3 L1 = normalize(vec3(-0.7, 0.75, 0.55));
        vec3 L2 = normalize(vec3(0.85, 0.35, -0.6));
        float d1 = max(dot(N, L1), 0.0);
        float d2 = max(dot(N, L2), 0.0);

        vec3 H1 = normalize(L1 + V);
        vec3 H2 = normalize(L2 + V);
        float spec = pow(max(dot(N, H1), 0.0), 64.0) * 1.15 + pow(max(dot(N, H2), 0.0), 48.0) * 0.75;
        float fres = pow(1.0 - abs(dot(N, V)), 2.4);

        // Absorção interna fake + cáustica na ponta do prisma
        vec3 col = mineral * (0.35 + d1 * 0.75 + d2 * 0.55);
        col += mix(mineral, vec3(1.0), 0.65) * fres * 0.82;
        col += vec3(1.0, 0.97, 0.95) * spec;
        col += mineral * smoothstep(0.55, 1.0, vTipUv) * 0.35 * vGrowth;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  // 4. Shader das Pétalas Plissadas Couture (Seda/Organza Iridescente)
  const petalMaterial = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uTouchNodes: sharedUniforms.uTouchNodes,
      uTouchParams: sharedUniforms.uTouchParams,
      uPetalScale: sharedUniforms.uPetalScale,
    },
    vertexShader: /* glsl */ `
      ${GLSL_SHARED}
      uniform float uPetalScale;
      attribute vec3 aRootPos;
      attribute vec3 aRootNorm;
      attribute vec3 aRootTan;
      attribute vec4 aMeta;

      varying vec3 vWorldNorm;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vVariant;

      void main() {
        float seed = aMeta.x;
        float maxScale = aMeta.y * uPetalScale;
        float zone = aMeta.z;
        vVariant = aMeta.w;
        vUv = uv;

        float warp = vnoise(aRootPos * 5.2 + vec3(0.0, uTime * 0.18, 0.0)) - 0.5;
        vec2 tField = evalTouchField(aRootPos, warp);

        float thresh = 0.08 + seed * 0.24;
        float g = smoothstep(thresh, thresh + 0.52, tField.x) * zone;

        if (g < 0.003 || maxScale < 0.001) {
          gl_Position = vec4(2.0, 2.0, 2.0, 0.0);
          return;
        }

        vec3 N = normalize(aRootNorm);
        vec3 T = normalize(aRootTan - N * dot(aRootTan, N));
        vec3 B = cross(N, T);

        float azim = seed * 6.28318;
        vec3 T2 = T * cos(azim) + B * sin(azim);
        vec3 B2 = -T * sin(azim) + B * cos(azim);

        // Desabrochar: botão fechado -> leque plissado aberto que respira na brisa
        float openAngle = mix(1.05, 0.22, g) + sin(uTime * 2.4 + seed * 12.0) * 0.08 * g;
        float ca = cos(openAngle);
        float sa = sin(openAngle);

        vec3 p = position * (maxScale * g);
        vec3 unfurled = vec3(p.x, p.y * ca - p.z * sa, p.y * sa + p.z * ca);
        vec3 localNorm = normalize(vec3(normal.x, normal.y * ca - normal.z * sa, normal.y * sa + normal.z * ca));

        vec3 rootWorld = aRootPos + getBodyDisplacement(aRootPos, N, uTime, tField.y);
        vec3 worldOffset = T2 * unfurled.x + N * unfurled.y + B2 * unfurled.z;
        vec3 worldN = normalize(T2 * localNorm.x + N * localNorm.y + B2 * localNorm.z);

        vec4 wp = modelMatrix * vec4(rootWorld + worldOffset, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = worldN;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorldNorm;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vVariant;

      void main() {
        vec3 N = normalize(gl_FrontFacing ? vWorldNorm : -vWorldNorm);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Nervuras finas plissadas estilo Echoes of Silence / Iris van Herpen
        float ribs = 0.5 + 0.5 * sin((vUv.x - 0.5) * 58.0);
        float fres = pow(1.0 - max(dot(N, V), 0.0), 2.2);

        vec3 silkSage = vec3(0.56, 0.82, 0.72);
        vec3 silkChampagne = vec3(0.95, 0.85, 0.70);
        vec3 silkBlush = vec3(0.90, 0.58, 0.64);

        vec3 baseCol = vVariant < 0.45
          ? mix(silkSage, silkChampagne, vUv.y)
          : mix(silkBlush, silkChampagne, vUv.y);

        vec3 L1 = normalize(vec3(-0.65, 0.7, 0.5));
        vec3 L2 = normalize(vec3(0.8, 0.3, -0.6));
        float wrap1 = max((dot(N, L1) + 0.45) / 1.45, 0.0);
        float wrap2 = max((dot(N, L2) + 0.35) / 1.35, 0.0);

        vec3 col = baseCol * (0.28 + wrap1 * 0.72 + wrap2 * 0.45);
        col *= 0.84 + 0.24 * ribs;
        col += vec3(0.72, 0.96, 0.94) * fres * 0.55;
        // Translucidez de borda na ponta da pétala
        col += silkChampagne * smoothstep(0.6, 1.0, vUv.y) * 0.25;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  // 5. Shader dos Ramos Serpenteantes & Filigrana de Cromo Líquido
  const tendrilMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uTouchNodes: sharedUniforms.uTouchNodes,
      uTouchParams: sharedUniforms.uTouchParams,
      uTendrilScale: sharedUniforms.uTendrilScale,
    },
    vertexShader: /* glsl */ `
      ${GLSL_SHARED}
      uniform float uTendrilScale;
      attribute vec3 aRootPos;
      attribute vec3 aRootNorm;
      attribute vec3 aRootTan;
      attribute vec4 aMeta;

      varying vec3 vWorldNorm;
      varying vec3 vWorldPos;
      varying float vVariant;
      varying float vAlong;

      void main() {
        float seed = aMeta.x;
        float maxScale = aMeta.y * uTendrilScale;
        float zone = aMeta.z;
        vVariant = aMeta.w;
        vAlong = uv.y;

        float warp = vnoise(aRootPos * 5.2 + vec3(0.0, uTime * 0.18, 0.0)) - 0.5;
        vec2 tField = evalTouchField(aRootPos, warp);

        float thresh = 0.03 + seed * 0.18;
        float g = smoothstep(thresh, thresh + 0.44, tField.x) * zone;

        if (g < 0.003 || maxScale < 0.001) {
          gl_Position = vec4(2.0, 2.0, 2.0, 0.0);
          return;
        }

        vec3 N = normalize(aRootNorm);
        vec3 T = normalize(aRootTan - N * dot(aRootTan, N));
        vec3 B = cross(N, T);

        // Faz o ramo serpenteante crescer progressivamente da raiz até a ponta pela pele
        float crawlT = min(uv.y, g);
        float tipTaper = smoothstep(g, max(0.001, g - 0.18), uv.y);

        vec3 p = position;
        p.z = crawlT * 0.95 * maxScale * 1.45;
        p.xy *= maxScale * (0.65 + 0.35 * g) * tipTaper;

        vec3 rootWorld = aRootPos + getBodyDisplacement(aRootPos, N, uTime, tField.y);
        // X = lateral (B), Y = altura sobre a pele (N), Z = avanço tangencial (T)
        vec3 worldOffset = B * p.x + N * p.y + T * p.z;
        vec3 worldN = normalize(B * normal.x + N * normal.y + T * normal.z);

        vec4 wp = modelMatrix * vec4(rootWorld + worldOffset, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = worldN;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorldNorm;
      varying vec3 vWorldPos;
      varying float vVariant;
      varying float vAlong;

      void main() {
        vec3 N = normalize(vWorldNorm);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 R = reflect(-V, N);

        if (vVariant < 0.48) {
          // Modo A: Filigrana de Cromo / Mercúrio Líquido (ref. luva metálica)
          float horizon = sin(R.y * 7.5 + R.x * 3.2);
          float band = smoothstep(-0.2, 0.55, horizon);
          vec3 darkChrome = vec3(0.09, 0.11, 0.14);
          vec3 brightSilver = vec3(0.95, 0.97, 1.0);
          vec3 warmSpec = vec3(1.0, 0.88, 0.76);

          vec3 col = mix(darkChrome, brightSilver, band);
          col += warmSpec * pow(max(R.y * 0.5 + 0.5, 0.0), 8.0) * 0.45;
          col += vec3(0.55, 0.92, 0.98) * pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.5;
          gl_FragColor = vec4(col, 1.0);
        } else {
          // Modo B: Ramos Botânicos & Brotos (Verde Jade + Pontas Coral/Douradas)
          vec3 L = normalize(vec3(-0.6, 0.75, 0.5));
          float diff = max(dot(N, L), 0.0) * 0.75 + 0.30;
          vec3 stemJade = vec3(0.22, 0.48, 0.34);
          vec3 budCoral = vec3(0.92, 0.54, 0.46);
          vec3 col = mix(stemJade, budCoral, smoothstep(0.68, 1.0, vAlong)) * diff;
          col += vec3(0.75, 0.95, 0.78) * pow(1.0 - max(dot(N, V), 0.0), 2.5) * 0.35;
          gl_FragColor = vec4(col, 1.0);
        }
      }
    `,
  });

  // Constrói a escultura principal + proxy leve para raycast instantâneo (< 0.06 ms)
  let bodyMesh = null;
  let hitProxyMesh = null;
  let crystalInstMesh = null;
  let petalInstMesh = null;
  let tendrilInstMesh = null;

  function buildStageMeshesFromGeometry(highGeo, lowHitGeo = null) {
    if (bodyMesh) rigGroup.remove(bodyMesh);
    if (hitProxyMesh) rigGroup.remove(hitProxyMesh);
    if (crystalInstMesh) rigGroup.remove(crystalInstMesh);
    if (petalInstMesh) rigGroup.remove(petalInstMesh);
    if (tendrilInstMesh) rigGroup.remove(tendrilInstMesh);

    bodyMesh = new THREE.Mesh(highGeo, skinMaterial);
    rigGroup.add(bodyMesh);

    if (lowHitGeo) {
      hitProxyMesh = new THREE.Mesh(
        lowHitGeo,
        new THREE.MeshBasicMaterial({ visible: false })
      );
      rigGroup.add(hitProxyMesh);
    } else {
      hitProxyMesh = bodyMesh;
    }

    const sampler = sampleSurfaceInstances(highGeo, {
      crystalClusters: 136,
      petals: 520,
      tendrils: 860,
    });

    crystalInstMesh = sampler.createInstancedMesh(
      buildCrystalPrismGeometry(),
      sampler.totalCrystals,
      sampler.crystalData,
      crystalMaterial
    );
    petalInstMesh = sampler.createInstancedMesh(
      buildCouturePetalGeometry(),
      sampler.petals,
      sampler.petalData,
      petalMaterial
    );
    tendrilInstMesh = sampler.createInstancedMesh(
      buildCreepingTendrilGeometry(),
      sampler.tendrils,
      sampler.tendrilData,
      tendrilMaterial
    );

    rigGroup.add(tendrilInstMesh, petalInstMesh, crystalInstMesh);
  }

  const sculptureGeo = buildSculptureMesh({ step: 0.019, projectIterations: 2 });
  const proxyGeo = buildSculptureMesh({ step: 0.048, projectIterations: 1 });
  buildStageMeshesFromGeometry(sculptureGeo, proxyGeo);

  // Hook opcional caso o usuário aponte um .glb exportado do Cinema 4D
  if (CONCEPT_SENSES_CONFIG.customGlbUrl) {
    import('three/addons/loaders/GLTFLoader.js')
      .then(({ GLTFLoader }) => {
        const loader = new GLTFLoader();
        loader.load(CONCEPT_SENSES_CONFIG.customGlbUrl, (gltf) => {
          let foundMesh = null;
          gltf.scene.traverse((child) => {
            if (!foundMesh && child.isMesh && child.geometry) foundMesh = child;
          });
          if (foundMesh) {
            const g = foundMesh.geometry.clone();
            g.computeBoundingBox();
            const box = g.boundingBox;
            const center = box.getCenter(new THREE.Vector3());
            const size = box.getSize(new THREE.Vector3());
            const scaleFactor = 1.78 / Math.max(0.001, size.y);
            g.translate(-center.x, -center.y, -center.z);
            g.scale(scaleFactor, scaleFactor, scaleFactor);
            g.computeVertexNormals();

            const pAttr = g.getAttribute('position');
            const zArr = new Float32Array(pAttr.count);
            zArr.fill(1.0);
            g.setAttribute('aZone', new THREE.Float32BufferAttribute(zArr, 1));
            buildStageMeshesFromGeometry(g, null);
          }
        });
      })
      .catch((err) => console.warn('[OJO Concept 02] Fallback procedural ativo:', err));
  }

  // 6. Hastes Verticais Minimalistas com Esferas Sensoriais (Referência 2)
  const stemsGroup = new THREE.Group();
  rigGroup.add(stemsGroup);

  const stemSpecs = [
    { x: -0.52, z: -0.14, topY: 0.62, r: 0.028 },
    { x: -0.44, z: 0.22, topY: 0.12, r: 0.024 },
    { x: 0.48, z: 0.16, topY: 0.34, r: 0.030 },
    { x: 0.56, z: -0.18, topY: 0.78, r: 0.023 },
    { x: -0.22, z: -0.34, topY: 0.86, r: 0.022 },
  ];

  const stemLineMat = new THREE.LineBasicMaterial({
    color: 0x67b7b2,
    transparent: true,
    opacity: 0.36,
  });
  const orbMat = new THREE.ShaderMaterial({
    uniforms: { uTime: sharedUniforms.uTime },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vW;
      void main() {
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vW;
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        float f = pow(1.0 - max(dot(N, V), 0.0), 2.0);
        float side = N.x * 0.5 + 0.5;
        vec3 c = mix(vec3(0.14, 0.18, 0.22), vec3(0.52, 0.88, 0.86), side);
        c = mix(c, vec3(0.92, 0.65, 0.54), f * 0.75);
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });

  const orbGeo = new THREE.SphereGeometry(1, 20, 16);
  const floatingOrbs = stemSpecs.map((sp, i) => {
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(sp.x, -1.25, sp.z),
      new THREE.Vector3(sp.x, sp.topY, sp.z),
    ]);
    const line = new THREE.Line(lineGeo, stemLineMat);
    const orb = new THREE.Mesh(orbGeo, orbMat);
    orb.scale.setScalar(sp.r);
    orb.position.set(sp.x, sp.topY, sp.z);
    stemsGroup.add(line, orb);
    return { line, orb, base: sp, phase: i * 1.37 };
  });

  // 7. Pólen Bioluminescente Sutil no Espaço
  const sporeCount = 130;
  const sporeGeo = new THREE.BufferGeometry();
  const sporePos = new Float32Array(sporeCount * 3);
  const sporeSeed = new Float32Array(sporeCount);
  for (let i = 0; i < sporeCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = 0.32 + Math.random() * 0.85;
    sporePos[i * 3] = Math.cos(a) * rad;
    sporePos[i * 3 + 1] = (Math.random() - 0.5) * 1.9;
    sporePos[i * 3 + 2] = Math.sin(a) * rad;
    sporeSeed[i] = Math.random();
  }
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
  sporeGeo.setAttribute('aSeed', new THREE.BufferAttribute(sporeSeed, 1));

  const sporeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uGlobalAura: sharedUniforms.uGlobalAura,
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uGlobalAura;
      varying float vAlpha;
      varying float vSeed;
      void main() {
        vSeed = aSeed;
        vec3 p = position;
        p.y = mod(p.y + 0.95 + uTime * (0.04 + aSeed * 0.05), 1.9) - 0.95;
        p.x += sin(uTime * 0.7 + aSeed * 15.0) * 0.05;
        p.z += cos(uTime * 0.6 + aSeed * 11.0) * 0.05;

        float edgeFade = smoothstep(-0.95, -0.5, p.y) * (1.0 - smoothstep(0.5, 0.95, p.y));
        vAlpha = edgeFade * (0.22 + uGlobalAura * 0.58);

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((9.0 + aSeed * 11.0) / max(0.5, -mv.z), 1.5, 6.5);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vSeed;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float soft = pow(1.0 - d * 2.0, 2.0);
        vec3 c = mix(vec3(0.48, 0.92, 0.90), vec3(0.95, 0.70, 0.48), vSeed);
        gl_FragColor = vec4(c, soft * vAlpha);
      }
    `,
  });
  const sporePoints = new THREE.Points(sporeGeo, sporeMat);
  rigGroup.add(sporePoints);

  // ==========================================================================
  // CONTROLE DE CÂMERA EDITORIAL & INTERAÇÃO TÁTIL RAYCAST
  // ==========================================================================
  const camState = {
    presetIndex: 0,
    theta: EDITORIAL_CAMERAS[0].theta,
    phi: EDITORIAL_CAMERAS[0].phi,
    radius: EDITORIAL_CAMERAS[0].radius,
    roll: EDITORIAL_CAMERAS[0].roll,
    fov: EDITORIAL_CAMERAS[0].fov,
    targetX: EDITORIAL_CAMERAS[0].target[0],
    targetY: EDITORIAL_CAMERAS[0].target[1],
    targetZ: EDITORIAL_CAMERAS[0].target[2],

    goalTheta: EDITORIAL_CAMERAS[0].theta,
    goalPhi: EDITORIAL_CAMERAS[0].phi,
    goalRadius: EDITORIAL_CAMERAS[0].radius,
    goalRoll: EDITORIAL_CAMERAS[0].roll,
    goalFov: EDITORIAL_CAMERAS[0].fov,
    goalTargetX: EDITORIAL_CAMERAS[0].target[0],
    goalTargetY: EDITORIAL_CAMERAS[0].target[1],
    goalTargetZ: EDITORIAL_CAMERAS[0].target[2],
  };

  let pointerNdcX = 0;
  let pointerNdcY = 0;
  let pointerDirty = false;
  let isDraggingOrbit = false;
  let lastDragX = 0;
  let lastDragY = 0;
  let pointerVelocity = 0;

  let ringCursor = 0;
  const nodeAgesSec = new Float32Array(MAX_TOUCH_NODES).fill(-1);
  const nodeDurationsSec = new Float32Array(MAX_TOUCH_NODES).fill(CONCEPT_SENSES_CONFIG.touchDecaySec);
  const lastSpawnLocal = new THREE.Vector3(999, 999, 999);
  let lastHoldSpawnTime = 0;
  let lastAutoPulseTime = 0;

  const raycaster = new THREE.Raycaster();
  const ndcVec = new THREE.Vector2();
  const invRigMatrix = new THREE.Matrix4();
  const hitLocalPos = new THREE.Vector3();
  const camLookTarget = new THREE.Vector3();

  function spawnTouchNode(localPoint, strength = 0.95, radiusScale = 1.0, decayMult = 1.0) {
    const i = ringCursor % MAX_TOUCH_NODES;
    ringCursor++;

    touchNodes[i].set(localPoint.x, localPoint.y, localPoint.z, 0.001);
    touchParams[i].set(
      clamp(strength, 0.35, 1.35),
      CONCEPT_SENSES_CONFIG.touchRadius * radiusScale * (0.88 + Math.random() * 0.26),
      Math.random(),
      0
    );
    nodeAgesSec[i] = 0.001;
    nodeDurationsSec[i] = CONCEPT_SENSES_CONFIG.touchDecaySec * decayMult;
    lastSpawnLocal.copy(localPoint);
  }

  function triggerFullBodySensoryWave(strength = 1.18) {
    const waveAnchors = [
      new THREE.Vector3(0.02, 0.06, 0.16),  // Coração / esterno
      new THREE.Vector3(-0.08, 0.18, 0.24), // Antebraço / mão
      new THREE.Vector3(0.18, 0.22, 0.06),  // Clavícula / ombro
      new THREE.Vector3(-0.02, 0.24, -0.14),// Coluna dorsal
      new THREE.Vector3(0.05, 0.72, 0.04),  // Coroa / têmporas
    ];
    waveAnchors.forEach((pt, idx) => {
      setTimeout(() => {
        if (destroyed) return;
        spawnTouchNode(pt, strength, 1.32, 1.18);
        if (idx === 0) synth.triggerTouchGrain(0.95, 0.65);
      }, idx * 105);
    });
  }

  // Mini-HUD Editorial no Rodapé Central de #sec-concept
  const hudEl = document.createElement('div');
  hudEl.className = 'aug-senses-hud';
  container.appendChild(hudEl);

  function isPtLocale() {
    return (document.documentElement.lang || '').toLowerCase().startsWith('pt');
  }

  function renderMiniHud() {
    const pt = isPtLocale();
    const camBtnsHtml = EDITORIAL_CAMERAS.map(
      (c, idx) => `
        <button
          type="button"
          class="aug-senses-cam-btn ${idx === camState.presetIndex ? 'is-active' : ''}"
          data-cam-idx="${idx}"
        >
          <span>${c.num}</span>
          <span class="aug-senses-cam-name">· ${pt ? c.labelPt : c.labelEn}</span>
        </button>
      `
    ).join('');

    hudEl.innerHTML = `
      ${camBtnsHtml}
      <span class="aug-senses-sep" aria-hidden="true"></span>
      <button type="button" class="aug-senses-pulse-btn" id="btnAugSensesPulse">
        <span class="aug-senses-dot" aria-hidden="true"></span>
        <span>${pt ? 'PULSAR' : 'PULSE'}</span>
      </button>
    `;

    hudEl.querySelectorAll('.aug-senses-cam-btn').forEach((btn) => {
      btn.addEventListener('pointerenter', () => playSliderHoverSound());
      btn.addEventListener('click', () => {
        synth.unlock();
        playSliderClickSound();
        applyCameraPreset(Number(btn.dataset.camIdx) || 0);
      });
    });

    const pulseBtn = hudEl.querySelector('#btnAugSensesPulse');
    pulseBtn?.addEventListener('pointerenter', () => playSliderHoverSound());
    pulseBtn?.addEventListener('click', () => {
      synth.unlock();
      playSliderClickSound();
      triggerFullBodySensoryWave(1.22);
    });
  }

  function applyCameraPreset(index) {
    const p = EDITORIAL_CAMERAS[index] || EDITORIAL_CAMERAS[0];
    camState.presetIndex = index;
    camState.goalTheta = p.theta;
    camState.goalPhi = p.phi;
    camState.goalRadius = p.radius;
    camState.goalRoll = p.roll;
    camState.goalFov = p.fov;
    camState.goalTargetX = p.target[0];
    camState.goalTargetY = p.target[1];
    camState.goalTargetZ = p.target[2];

    hudEl.querySelectorAll('.aug-senses-cam-btn').forEach((b, idx) => {
      b.classList.toggle('is-active', idx === index);
    });
  }

  renderMiniHud();

  const langObserver = new MutationObserver(() => renderMiniHud());
  langObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  function isStageVisible() {
    if (!document.body.classList.contains('is-experience-route') &&
        !document.body.classList.contains('is-route-transitioning')) {
      return false;
    }
    return (
      container.classList.contains('is-active') ||
      container.classList.contains('is-transition-target')
    );
  }

  function isStageInteractive() {
    return (
      document.body.classList.contains('is-experience-route') &&
      !document.body.classList.contains('ojo-debug-open') &&
      container.classList.contains('is-active')
    );
  }

  function isOverUiOverlay(target) {
    return Boolean(
      target?.closest?.(
        '.aug-senses-hud, .ojo-editorial, .ojo-case-card, .ojo-scrollbar, #global-header-slot'
      )
    );
  }

  const onPointerDown = (e) => {
    if (!isStageInteractive() || isOverUiOverlay(e.target)) return;
    synth.unlock();
    isDraggingOrbit = true;
    lastDragX = e.clientX;
    lastDragY = e.clientY;
    document.body.style.cursor = 'grabbing';
  };

  const onPointerMove = (e) => {
    if (!isStageInteractive()) return;

    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    const dv = Math.hypot(nx - pointerNdcX, ny - pointerNdcY);
    pointerVelocity = clamp(dv * 18.0, 0, 1.5);
    pointerNdcX = nx;
    pointerNdcY = ny;

    if (!isOverUiOverlay(e.target)) {
      pointerDirty = true;
    }

    if (isDraggingOrbit) {
      const dx = e.clientX - lastDragX;
      const dy = e.clientY - lastDragY;
      lastDragX = e.clientX;
      lastDragY = e.clientY;

      camState.goalTheta -= dx * 0.0062;
      camState.goalPhi = clamp(camState.goalPhi - dy * 0.0045, 0.62, 2.05);

      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        camState.presetIndex = -1;
        hudEl.querySelectorAll('.aug-senses-cam-btn').forEach((b) => b.classList.remove('is-active'));
      }
    }
  };

  const onPointerUp = () => {
    if (!isDraggingOrbit) return;
    isDraggingOrbit = false;
    document.body.style.cursor = '';
  };

  const onResize = () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio?.(Math.min(window.devicePixelRatio || 1, lowPowerTier ? 1.0 : 1.5));
    renderer.setSize?.(w, h);
  };

  container.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  window.addEventListener('pointercancel', onPointerUp, { passive: true });
  window.addEventListener('resize', onResize);

  // ==========================================================================
  // LOOP DE ANIMAÇÃO COM AUTO-TIERING GPU & REPOUSO AUTOMÁTICO FORA DE CENA
  // ==========================================================================
  let destroyed = false;
  let wasVisible = false;
  let lowPowerTier = false;
  let fpsSampleCount = 0;
  let fpsAccumDt = 0;
  let lastTimeMs = performance.now();

  function stepScene(nowMs, forceWarmupFrame = false) {
    const rawDt = Math.min(0.06, Math.max(0.001, (nowMs - lastTimeMs) * 0.001));
    lastTimeMs = nowMs;

    const visible = forceWarmupFrame || isStageVisible();
    if (!visible) {
      wasVisible = false;
      return;
    }

    if (!wasVisible && !forceWarmupFrame) {
      wasVisible = true;
      // Pulso de boas-vindas ao entrar no capítulo para revelar imediatamente que a pele está viva
      triggerFullBodySensoryWave(0.88);
    }

    // Watchdog silencioso de FPS nos primeiros 90 frames ativos para proteger GPUs integradas
    if (!forceWarmupFrame && !lowPowerTier && fpsSampleCount < 90) {
      fpsAccumDt += rawDt;
      fpsSampleCount++;
      if (fpsSampleCount === 90) {
        const avgFps = 90 / fpsAccumDt;
        if (avgFps < 43) {
          lowPowerTier = true;
          renderer.setPixelRatio?.(1.0);
          if (crystalInstMesh) crystalInstMesh.geometry.instanceCount = Math.floor(crystalInstMesh.geometry.instanceCount * 0.6);
          if (petalInstMesh) petalInstMesh.geometry.instanceCount = Math.floor(petalInstMesh.geometry.instanceCount * 0.6);
          if (tendrilInstMesh) tendrilInstMesh.geometry.instanceCount = Math.floor(tendrilInstMesh.geometry.instanceCount * 0.55);
        }
      }
    }

    sharedUniforms.uTime.value += rawDt;
    const elapsed = sharedUniforms.uTime.value;

    // 1. Atualiza Câmera Editorial com amortecimento cinematográfico + parallax sutil
    const damp = 1.0 - Math.exp(-rawDt * 5.8);
    camState.theta += (camState.goalTheta - camState.theta) * damp;
    camState.phi += (camState.goalPhi - camState.phi) * damp;
    camState.radius += (camState.goalRadius - camState.radius) * damp;
    camState.roll += (camState.goalRoll - camState.roll) * damp;
    camState.fov += (camState.goalFov - camState.fov) * damp;
    camState.targetX += (camState.goalTargetX - camState.targetX) * damp;
    camState.targetY += (camState.goalTargetY - camState.targetY) * damp;
    camState.targetZ += (camState.goalTargetZ - camState.targetZ) * damp;

    if (Math.abs(camera.fov - camState.fov) > 0.02) {
      camera.fov = camState.fov;
      camera.updateProjectionMatrix();
    }

    const swayTheta = camState.theta + pointerNdcX * 0.055 + Math.sin(elapsed * 0.35) * 0.02;
    const swayPhi = clamp(camState.phi - pointerNdcY * 0.038 + Math.cos(elapsed * 0.28) * 0.014, 0.5, 2.2);

    const sinPhi = Math.sin(swayPhi);
    camera.position.set(
      rigGroup.position.x + camState.targetX + camState.radius * sinPhi * Math.sin(swayTheta),
      rigGroup.position.y + camState.targetY + camState.radius * Math.cos(swayPhi),
      rigGroup.position.z + camState.targetZ + camState.radius * sinPhi * Math.cos(swayTheta)
    );

    camLookTarget.set(
      rigGroup.position.x + camState.targetX,
      rigGroup.position.y + camState.targetY,
      rigGroup.position.z + camState.targetZ
    );
    camera.up.set(Math.sin(camState.roll), Math.cos(camState.roll), 0);
    camera.lookAt(camLookTarget);

    // 2. Raycast Tátil contra o proxy leve da escultura (1x por frame quando o mouse se move)
    if (!forceWarmupFrame && hitProxyMesh && (pointerDirty || elapsed - lastHoldSpawnTime > 0.18)) {
      const wasMove = pointerDirty;
      pointerDirty = false;

      ndcVec.set(pointerNdcX, pointerNdcY);
      raycaster.setFromCamera(ndcVec, camera);
      const hits = raycaster.intersectObject(hitProxyMesh, false);

      if (hits.length > 0) {
        invRigMatrix.copy(rigGroup.matrixWorld).invert();
        hitLocalPos.copy(hits[0].point).applyMatrix4(invRigMatrix);

        const distFromLast = hitLocalPos.distanceTo(lastSpawnLocal);
        if ((wasMove && distFromLast > 0.042) || (!wasMove && elapsed - lastHoldSpawnTime > 0.22)) {
          const strength = wasMove ? clamp(0.76 + pointerVelocity * 0.45, 0.76, 1.32) : 0.74;
          spawnTouchNode(hitLocalPos, strength, 1.0, 1.0);
          lastHoldSpawnTime = elapsed;
          lastAutoPulseTime = elapsed;

          if (wasMove && distFromLast > 0.055) {
            const hNorm = clamp((hitLocalPos.y + 0.8) / 1.7, 0, 1);
            synth.triggerTouchGrain(strength * 0.85, hNorm);
          }
        }
      }
    }

    // 3. Pulso Autônomo Fantasma (mantém o corpo visivelmente vivo quando o mouse está em repouso)
    if (!forceWarmupFrame && elapsed - lastAutoPulseTime > CONCEPT_SENSES_CONFIG.autoPulseIntervalSec) {
      lastAutoPulseTime = elapsed;
      const ghostSpots = [
        new THREE.Vector3(-0.04, 0.17, 0.24),
        new THREE.Vector3(0.16, 0.22, 0.07),
        new THREE.Vector3(0.05, 0.68, 0.03),
        new THREE.Vector3(-0.18, -0.04, 0.14),
      ];
      const pick = ghostSpots[Math.floor(Math.random() * ghostSpots.length)];
      spawnTouchNode(pick, 0.62, 0.92, 0.95);
    }

    // 4. Evolução Temporal dos Nós de Toque + Aura Global
    let activeEnergySum = 0;
    for (let i = 0; i < MAX_TOUCH_NODES; i++) {
      if (nodeAgesSec[i] < 0) continue;
      nodeAgesSec[i] += rawDt;
      const normAge = nodeAgesSec[i] / Math.max(0.4, nodeDurationsSec[i]);
      if (normAge >= 1.0) {
        nodeAgesSec[i] = -1;
        touchNodes[i].w = -1;
      } else {
        touchNodes[i].w = normAge;
        // Deriva sutil ascendente acompanhando a circulação do corpo
        touchNodes[i].y += rawDt * 0.022;
        activeEnergySum += (1.0 - normAge) * touchParams[i].x;
      }
    }
    const targetAura = clamp(activeEnergySum * 0.22, 0, 1);
    sharedUniforms.uGlobalAura.value += (targetAura - sharedUniforms.uGlobalAura.value) * damp;

    // 5. Vibração Simpática das Esferas nas Hastes Verticais
    for (let i = 0; i < floatingOrbs.length; i++) {
      const item = floatingOrbs[i];
      const bob = Math.sin(elapsed * 1.3 + item.phase) * 0.016;
      const symp = Math.sin(elapsed * 16.0 + item.phase) * 0.005 * sharedUniforms.uGlobalAura.value;
      item.orb.position.y = item.base.topY + bob;
      item.orb.position.x = item.base.x + symp;
    }

    renderer.render(scene, camera);
  }

  function animate(nowMs) {
    if (destroyed) return;
    requestAnimationFrame(animate);
    stepScene(nowMs, false);
  }

  // Compila shaders em 1 frame inicial silencioso para evitar engasgo na primeira transição
  rigGroup.updateMatrixWorld(true);
  stepScene(performance.now(), true);
  requestAnimationFrame(animate);

  mountedController = {
    scene,
    camera,
    renderer,
    triggerPulse: () => triggerFullBodySensoryWave(1.2),
    setCameraPreset: applyCameraPreset,
    resize: onResize,
    onResize,
    activate() {},
    deactivate() {},
    resume() {},
    pause() {},
    start() {},
    stop() {},
    destroy() {
      destroyed = true;
      langObserver.disconnect();
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', onResize);
      hudEl.remove();
      mountedController = null;
    },
    dispose() {
      this.destroy();
    },
  };

  return mountedController;
}

// Aliases universais + auto-mount seguro para compatibilidade total com experienceManager.js
export {
  initConceptSection as initConcept,
  initConceptSection as mountConceptSection,
  initConceptSection as mountConcept,
  initConceptSection as createConceptSection,
  initConceptSection as setupConceptSection,
  initConceptSection as initStage,
  initConceptSection as mount,
  initConceptSection as init,
};

export default initConceptSection;

setTimeout(() => {
  if (!mountedController && typeof document !== 'undefined' && document.getElementById('sec-concept')) {
    initConceptSection();
  }
}, 0);
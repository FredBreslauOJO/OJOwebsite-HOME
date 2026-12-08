import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { eventBus as globalEventBus } from '../core/eventBus.js';
import { telemetry } from '../core/telemetry.js';
import { playSliderHoverSound, playSliderClickSound } from '../ui/uiAudio.js';

/**
 * CAPÍTULO 02 · AUGMENTED SENSES
 * Descoberta tátil guiada em 3 atos (Torso -> Mãos -> Cabeça) sobre modelo FBX
 * com Auto-Rig de 9 ossos, pintura persistente e consistência mineral com o Cristal Final.
 */
export const CONCEPT_SENSES_CONFIG = {
  externalFbxUrl: './assets/3D_Objects/female_mannequin.fbx',
  autoAdvanceDelayMs: 680,
  completionThreshold: 0.86, // Normaliza 86% da área frontal visível como 100% para fluidez
  tactileAudioEnabled: true,
  tactileAudioGain: 0.024,
};

const BONE_COUNT = 9;
const CHECKPOINTS_PER_ZONE = 16;
const TOTAL_CHECKPOINTS = CHECKPOINTS_PER_ZONE * 3; // 48 vec4 uniforms

// Paletas minerais idênticas às famílias do Capítulo 07 (crystalToken.js)
const ZONE_MINERAL_PALETTES = [
  // Variant 0 (Torso): Prasiolita Sálvia & Âmbar com inclusões douradas
  {
    deep: new THREE.Color('#1b2c1d'),
    body: new THREE.Color('#6e8c63'),
    core: new THREE.Color('#ffcf70'),
    edge: new THREE.Color('#e9f5d0'),
    rim: new THREE.Color('#dbeafe'),
    pyrite: new THREE.Color('#f5b935'),
  },
  // Variant 1 (Mãos - Luva de Cristal): Safira Glacial & Ciano Elétrico
  {
    deep: new THREE.Color('#09245a'),
    body: new THREE.Color('#1f74e8'),
    core: new THREE.Color('#28f7ff'),
    edge: new THREE.Color('#c8f9ff'),
    rim: new THREE.Color('#e2e8f0'),
    pyrite: new THREE.Color('#99f6e4'),
  },
  // Variant 2 (Cabeça - Coroa): Ametista Imperial & Opala Lunar
  {
    deep: new THREE.Color('#1f0d38'),
    body: new THREE.Color('#7842bd'),
    core: new THREE.Color('#f778c8'),
    edge: new THREE.Color('#f5e8ff'),
    rim: new THREE.Color('#cbd5e1'),
    pyrite: new THREE.Color('#fcd34d'),
  },
];

const FOCUS_STAGES = [
  {
    index: 0,
    id: 'torso',
    num: '01',
    labelPt: 'TORSO',
    labelEn: 'TORSO',
    hintPt: 'PASSE O CURSOR NO TORSO · FLORESCER',
    hintEn: 'BRUSH THE TORSO · FLORAL BLOOM',
    haloCol: '#1b2824',
    accentCol: '#a7d7b8',
    brushRadius: 0.125,
  },
  {
    index: 1,
    id: 'hands',
    num: '02',
    labelPt: 'MÃOS',
    labelEn: 'HANDS',
    hintPt: 'PINTE A MÃO · LUVA DE CRISTAL',
    hintEn: 'PAINT THE HAND · CRYSTAL GLOVE',
    haloCol: '#112542',
    accentCol: '#4de8ff',
    brushRadius: 0.068,
  },
  {
    index: 2,
    id: 'head',
    num: '03',
    labelPt: 'CABEÇA',
    labelEn: 'HEAD',
    hintPt: 'ACARICIE A FACE · COROA DELICADA',
    hintEn: 'CARESS THE HEAD · CROWN FUSION',
    haloCol: '#221433',
    accentCol: '#e9a8ff',
    brushRadius: 0.082,
  },
];

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function smoothstepJS(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1e-5), 0, 1);
  return t * t * (3 - 2 * t);
}

// ============================================================================
// SOLDAGEM & ORIENTAÇÃO AUTOMÁTICA DO MODELO EXTERNO FBX
// ============================================================================
function extractAndNormalizeFBXGeometry(fbxRoot) {
  fbxRoot.updateMatrixWorld(true);

  const rawTriangles = [];
  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();

  fbxRoot.traverse((child) => {
    if (!child.isMesh || !child.geometry) return;
    const g = child.geometry;
    const pos = g.getAttribute('position');
    if (!pos || pos.count < 3) return;
    const idx = g.getIndex();
    const m = child.matrixWorld;

    if (idx) {
      for (let i = 0; i <= idx.count - 3; i += 3) {
        p0.fromBufferAttribute(pos, idx.getX(i)).applyMatrix4(m);
        p1.fromBufferAttribute(pos, idx.getX(i + 1)).applyMatrix4(m);
        p2.fromBufferAttribute(pos, idx.getX(i + 2)).applyMatrix4(m);
        rawTriangles.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
      }
    } else {
      for (let i = 0; i <= pos.count - 3; i += 3) {
        p0.fromBufferAttribute(pos, i).applyMatrix4(m);
        p1.fromBufferAttribute(pos, i + 1).applyMatrix4(m);
        p2.fromBufferAttribute(pos, i + 2).applyMatrix4(m);
        rawTriangles.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
      }
    }
  });

  if (rawTriangles.length < 9) {
    throw new Error('FBX sem triângulos válidos.');
  }

  // 1. Descobre eixos principais (garante altura em Y e envergadura lateral em X)
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < rawTriangles.length; i += 3) {
    const x = rawTriangles[i], y = rawTriangles[i + 1], z = rawTriangles[i + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }

  let sx = maxX - minX, sy = maxY - minY, sz = maxZ - minZ;
  // Se Z for o eixo vertical nativo (comum em alguns exports Blender sem conversão)
  if (sz > sy && sz > sx) {
    for (let i = 0; i < rawTriangles.length; i += 3) {
      const y = rawTriangles[i + 1];
      const z = rawTriangles[i + 2];
      rawTriangles[i + 1] = z;
      rawTriangles[i + 2] = -y;
    }
  }

  // Recalcula caixa e garante envergadura de ombros/braços no eixo X
  minX = minY = minZ = Infinity;
  maxX = maxY = maxZ = -Infinity;
  for (let i = 0; i < rawTriangles.length; i += 3) {
    const x = rawTriangles[i], y = rawTriangles[i + 1], z = rawTriangles[i + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  sx = maxX - minX; sy = maxY - minY; sz = maxZ - minZ;

  if (sz > sx * 1.25) {
    for (let i = 0; i < rawTriangles.length; i += 3) {
      const x = rawTriangles[i];
      const z = rawTriangles[i + 2];
      rawTriangles[i] = z;
      rawTriangles[i + 2] = -x;
    }
    minX = minZ = Infinity; maxX = maxZ = -Infinity;
    for (let i = 0; i < rawTriangles.length; i += 3) {
      const x = rawTriangles[i], z = rawTriangles[i + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
  }

  // Normaliza altura total para H = 1.80 unidades centrada na origem
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const targetH = 1.80;
  const scale = targetH / Math.max(1e-5, maxY - minY);

  for (let i = 0; i < rawTriangles.length; i += 3) {
    rawTriangles[i] = (rawTriangles[i] - cx) * scale;
    rawTriangles[i + 1] = (rawTriangles[i + 1] - cy) * scale;
    rawTriangles[i + 2] = (rawTriangles[i + 2] - cz) * scale;
  }

  // Verifica direção frontal (+Z) comparando projeção dos pés/tornozelos e busto/pescoço
  let feetZ = 0, feetN = 0, ankleZ = 0, ankleN = 0;
  let chestZ = 0, chestN = 0, neckZ = 0, neckN = 0;
  for (let i = 0; i < rawTriangles.length; i += 3) {
    const x = rawTriangles[i], y = rawTriangles[i + 1], z = rawTriangles[i + 2];
    const yNorm = (y + 0.90) / 1.80;
    if (yNorm < 0.045) { feetZ += z; feetN++; }
    else if (yNorm >= 0.065 && yNorm <= 0.12) { ankleZ += z; ankleN++; }
    else if (yNorm >= 0.69 && yNorm <= 0.76 && Math.abs(x) < 0.14) { chestZ += z; chestN++; }
    else if (yNorm >= 0.84 && yNorm <= 0.875 && Math.abs(x) < 0.09) { neckZ += z; neckN++; }
  }

  const toeForward = (feetN > 0 && ankleN > 0) ? (feetZ / feetN - ankleZ / ankleN) : 0;
  const bustForward = (chestN > 0 && neckN > 0) ? (chestZ / chestN - neckZ / neckN) : 0;
  if (toeForward * 1.8 + bustForward < -0.004) {
    // Gira 180° em Y para olhar para +Z
    for (let i = 0; i < rawTriangles.length; i += 3) {
      rawTriangles[i] = -rawTriangles[i];
      rawTriangles[i + 2] = -rawTriangles[i + 2];
    }
  }

  // 2. Solda vértices coincidentes (tolerância 0.15 mm) para normais suaves de porcelana e performance 4x maior
  const vertMap = new Map();
  const weldedPos = [];
  const indices = [];
  const invQuant = 7500;

  for (let i = 0; i < rawTriangles.length; i += 3) {
    const x = rawTriangles[i];
    const y = rawTriangles[i + 1];
    const z = rawTriangles[i + 2];
    const key = `${Math.round(x * invQuant)}_${Math.round(y * invQuant)}_${Math.round(z * invQuant)}`;
    let vIdx = vertMap.get(key);
    if (vIdx === undefined) {
      vIdx = weldedPos.length / 3;
      vertMap.set(key, vIdx);
      weldedPos.push(x, y, z);
    }
    indices.push(vIdx);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(weldedPos, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// Fallback leve caso o FBX não seja encontrado no disco
function buildFallbackMannequinGeometry() {
  const parts = [];
  const pushCapsule = (ax, ay, az, bx, by, bz, rTop, rBot, radial = 20, heightSeg = 10) => {
    const dir = new THREE.Vector3(bx - ax, by - ay, bz - az);
    const len = dir.length();
    const cyl = new THREE.CylinderGeometry(rTop, rBot, len, radial, heightSeg, false);
    const mid = new THREE.Vector3((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
    cyl.applyMatrix4(m);
    parts.push(cyl);
  };

  pushCapsule(0, 0.42, 0, 0, 0.10, 0, 0.145, 0.115, 28, 12); // Torso
  pushCapsule(0, 0.10, 0, 0, -0.14, 0, 0.115, 0.145, 28, 8); // Quadril
  pushCapsule(0, 0.43, 0, 0, 0.58, 0, 0.052, 0.062, 20, 6);  // Pescoço
  const head = new THREE.SphereGeometry(0.115, 28, 22);
  head.scale(0.84, 1.12, 0.95);
  head.translate(0, 0.72, 0.015);
  parts.push(head);

  // Braços e mãos em A-pose
  pushCapsule(-0.15, 0.40, 0, -0.32, 0.14, 0.03, 0.046, 0.038, 16, 8);
  pushCapsule(-0.32, 0.14, 0.03, -0.46, -0.14, 0.09, 0.037, 0.024, 16, 10);
  pushCapsule(0.15, 0.40, 0, 0.32, 0.14, 0.03, 0.046, 0.038, 16, 8);
  pushCapsule(0.32, 0.14, 0.03, 0.46, -0.14, 0.09, 0.037, 0.024, 16, 10);
  pushCapsule(-0.08, -0.14, 0, -0.09, -0.88, 0, 0.072, 0.042, 16, 10);
  pushCapsule(0.08, -0.14, 0, 0.09, -0.88, 0, 0.072, 0.042, 16, 10);

  const pos = [];
  const idx = [];
  let offset = 0;
  for (const g of parts) {
    const p = g.getAttribute('position');
    const gi = g.getIndex();
    for (let i = 0; i < p.count; i++) pos.push(p.getX(i), p.getY(i), p.getZ(i));
    if (gi) {
      for (let i = 0; i < gi.count; i++) idx.push(gi.getX(i) + offset);
    }
    offset += p.count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  merged.setIndex(idx);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

// ============================================================================
// ANÁLISE ANATÔMICA & AUTO-RIG PROCEDURAL DE 9 OSSOS (SKINNING + ZONAS)
// ============================================================================
function analyzeAndRigMannequin(geometry) {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const minY = box.min.y;
  const maxY = box.max.y;
  const H = Math.max(0.01, maxY - minY);
  const posAttr = geometry.getAttribute('position');
  const normAttr = geometry.getAttribute('normal');
  const vCount = posAttr.count;

  // 1. Detecta corpo inteiro vs. busto verificando o vão entre as pernas em yNorm ∈ [0.08, 0.34]
  let centerLegHits = 0;
  let outerLegHits = 0;
  for (let i = 0; i < vCount; i++) {
    const x = posAttr.getX(i);
    const yNorm = (posAttr.getY(i) - minY) / H;
    if (yNorm >= 0.08 && yNorm <= 0.34) {
      if (Math.abs(x) < H * 0.016) centerLegHits++;
      else if (Math.abs(x) < H * 0.16) outerLegHits++;
    }
  }
  const isFullBody = outerLegHits > 30 && centerLegHits < outerLegHits * 0.06;

  // Alturas normalizadas dos marcos anatômicos
  const yHipNorm = isFullBody ? 0.50 : 0.08;
  const yWaistNorm = isFullBody ? 0.62 : 0.26;
  const yChestNorm = isFullBody ? 0.73 : 0.48;
  const yShoulderNorm = isFullBody ? 0.812 : 0.63;
  const yNeckNorm = isFullBody ? 0.852 : 0.71;
  const yHeadNorm = isFullBody ? 0.925 : 0.86;

  // 2. Detecta a largura exata da cintura/tronco pelo primeiro vão vazio no histograma lateral |x|
  const bins = 40;
  const maxScanX = H * 0.30;
  const hist = new Uint32Array(bins);
  for (let i = 0; i < vCount; i++) {
    const ax = Math.abs(posAttr.getX(i));
    const yNorm = (posAttr.getY(i) - minY) / H;
    if (yNorm >= yWaistNorm - 0.04 && yNorm <= yChestNorm - 0.02 && ax < maxScanX) {
      const b = Math.min(bins - 1, Math.floor((ax / maxScanX) * bins));
      hist[b]++;
    }
  }

  let waistMaxX = H * 0.095;
  for (let b = 4; b < bins - 2; b++) {
    if (hist[b] === 0 && hist[b - 1] > 0) {
      waistMaxX = ((b + 0.3) / bins) * maxScanX;
      break;
    }
  }
  const hipMaxX = waistMaxX * 1.24;

  // 3. Calcula centros reais da Cabeça, Pescoço, Tórax e Ombros
  const headCenter = new THREE.Vector3();
  const neckPivot = new THREE.Vector3();
  const chestPivot = new THREE.Vector3();
  let headN = 0, neckN = 0, chestN = 0;
  let faceFrontZ = -Infinity;

  for (let i = 0; i < vCount; i++) {
    const x = posAttr.getX(i), y = posAttr.getY(i), z = posAttr.getZ(i);
    const yNorm = (y - minY) / H;
    if (yNorm >= yNeckNorm + 0.025) {
      headCenter.x += x; headCenter.y += y; headCenter.z += z; headN++;
      if (Math.abs(x) < H * 0.035 && yNorm < 0.96 && z > faceFrontZ) faceFrontZ = z;
    } else if (yNorm >= yNeckNorm - 0.018 && yNorm < yNeckNorm + 0.025 && Math.abs(x) < waistMaxX * 0.85) {
      neckPivot.x += x; neckPivot.y += y; neckPivot.z += z; neckN++;
    } else if (yNorm >= yChestNorm - 0.04 && yNorm <= yChestNorm + 0.04 && Math.abs(x) <= waistMaxX * 1.1) {
      chestPivot.x += x; chestPivot.y += y; chestPivot.z += z; chestN++;
    }
  }

  if (headN > 0) headCenter.divideScalar(headN);
  else headCenter.set(0, minY + yHeadNorm * H, 0);

  if (neckN > 0) neckPivot.divideScalar(neckN);
  else neckPivot.set(0, minY + yNeckNorm * H, 0);

  if (chestN > 0) chestPivot.divideScalar(chestN);
  else chestPivot.set(0, minY + yChestNorm * H, 0);

  if (!Number.isFinite(faceFrontZ)) faceFrontZ = headCenter.z + H * 0.06;

  const pelvisPivot = new THREE.Vector3(0, minY + yHipNorm * H, chestPivot.z * 0.5);
  const waistPivot = new THREE.Vector3(0, minY + yWaistNorm * H, chestPivot.z * 0.8);
  const shoulderY = minY + yShoulderNorm * H;
  const shoulderR = new THREE.Vector3(-waistMaxX * 0.96, shoulderY, chestPivot.z * 0.7);
  const shoulderL = new THREE.Vector3(waistMaxX * 0.96, shoulderY, chestPivot.z * 0.7);

  // 4. Isola cadeia dos Braços e Mãos (Direito x < 0, Esquerdo x > 0)
  function isArmCandidate(x, yNorm) {
    const ax = Math.abs(x);
    if (yNorm < (isFullBody ? 0.34 : 0.02) || yNorm > yNeckNorm + 0.01) return false;
    const trunkLimit = yNorm < yWaistNorm
      ? THREE.MathUtils.lerp(hipMaxX * 1.08, waistMaxX * 1.03, clamp((yNorm - (yHipNorm - 0.05)) / 0.16, 0, 1))
      : THREE.MathUtils.lerp(waistMaxX * 1.03, waistMaxX * 1.16, clamp((yNorm - yWaistNorm) / 0.20, 0, 1));
    return ax > trunkLimit;
  }

  const tipR = shoulderR.clone().add(new THREE.Vector3(-0.28, -0.35, 0.06));
  const tipL = shoulderL.clone().add(new THREE.Vector3(0.28, -0.35, 0.06));
  let maxDistR = -1;
  let maxDistL = -1;
  const tmpV = new THREE.Vector3();

  for (let i = 0; i < vCount; i++) {
    const x = posAttr.getX(i), y = posAttr.getY(i), z = posAttr.getZ(i);
    const yNorm = (y - minY) / H;
    if (!isArmCandidate(x, yNorm)) continue;
    tmpV.set(x, y, z);
    if (x < 0) {
      const d = tmpV.distanceTo(shoulderR);
      if (d > maxDistR) { maxDistR = d; tipR.copy(tmpV); }
    } else {
      const d = tmpV.distanceTo(shoulderL);
      if (d > maxDistL) { maxDistL = d; tipL.copy(tmpV); }
    }
  }

  const armLenR = Math.max(0.18, tipR.distanceTo(shoulderR));
  const armLenL = Math.max(0.18, tipL.distanceTo(shoulderL));

  // Refina Cotovelo (46% do caminho ombro->ponta) e Pulso/Mão (últimos 22% = luva couture)
  const elbowR = new THREE.Vector3(), elbowL = new THREE.Vector3();
  const handCenterR = new THREE.Vector3(), handNormR = new THREE.Vector3();
  let eCountR = 0, eCountL = 0, hCountR = 0;

  const gloveReach = H * 0.215; // Cobre dedos, mão, pulso e meio antebraço

  for (let i = 0; i < vCount; i++) {
    const x = posAttr.getX(i), y = posAttr.getY(i), z = posAttr.getZ(i);
    const yNorm = (y - minY) / H;
    if (!isArmCandidate(x, yNorm)) continue;
    tmpV.set(x, y, z);

    if (x < 0) {
      const dS = tmpV.distanceTo(shoulderR) / armLenR;
      const dTip = tmpV.distanceTo(tipR);
      if (dS > 0.38 && dS < 0.56) { elbowR.add(tmpV); eCountR++; }
      if (dTip <= gloveReach * 0.82) {
        handCenterR.add(tmpV);
        handNormR.x += normAttr.getX(i);
        handNormR.y += normAttr.getY(i);
        handNormR.z += normAttr.getZ(i);
        hCountR++;
      }
    } else {
      const dS = tmpV.distanceTo(shoulderL) / armLenL;
      if (dS > 0.38 && dS < 0.56) { elbowL.add(tmpV); eCountL++; }
    }
  }

  if (eCountR > 0) elbowR.divideScalar(eCountR);
  else elbowR.lerpVectors(shoulderR, tipR, 0.47);

  if (eCountL > 0) elbowL.divideScalar(eCountL);
  else elbowL.lerpVectors(shoulderL, tipL, 0.47);

  if (hCountR > 0) {
    handCenterR.divideScalar(hCountR);
    if (handNormR.lengthSq() > 1e-5) handNormR.normalize();
    else handNormR.set(-0.3, 0.25, 0.92).normalize();
  } else {
    handCenterR.lerpVectors(elbowR, tipR, 0.68);
    handNormR.set(-0.3, 0.25, 0.92).normalize();
  }

  // 5. Hierarquia dos 9 Ossos:
  // 0: Pelvis, 1: Waist, 2: Chest, 3: Neck, 4: Head, 5: ShoulderR, 6: ForearmR, 7: ShoulderL, 8: ForearmL
  const boneRestPivots = [
    pelvisPivot,
    waistPivot,
    chestPivot,
    neckPivot,
    headCenter,
    shoulderR,
    elbowR,
    shoulderL,
    elbowL,
  ];
  const boneParents = [-1, 0, 1, 2, 3, 2, 5, 2, 7];

  // 6. Calcula pesos suaves (aSkin = vec4(idx0, w0, idx1, w1)) e zona por vértice
  // vertexZone: 0 = Torso, 1 = Mãos (Luva), 2 = Cabeça, -1 = Neutro (pernas/base)
  const aSkin = new Float32Array(vCount * 4);
  const aFaceMask = new Float32Array(vCount);
  const vertexZones = new Int8Array(vCount);
  const vertexFeaturedHand = new Uint8Array(vCount);

  const segR = new THREE.Vector3().subVectors(tipR, shoulderR);
  const segLenSqR = Math.max(1e-5, segR.lengthSq());
  const segL = new THREE.Vector3().subVectors(tipL, shoulderL);
  const segLenSqL = Math.max(1e-5, segL.lengthSq());

  for (let i = 0; i < vCount; i++) {
    const x = posAttr.getX(i), y = posAttr.getY(i), z = posAttr.getZ(i);
    const yNorm = (y - minY) / H;
    tmpV.set(x, y, z);

    // Máscara protetora suave sobre olhos, ponte nasal e lábios
    const faceEllip = Math.sqrt(
      ((x - headCenter.x) / (H * 0.044)) ** 2 +
      ((y - (headCenter.y - H * 0.008)) / (H * 0.048)) ** 2 +
      ((z - faceFrontZ) / (H * 0.042)) ** 2
    );
    const crownMask = clamp((faceEllip - 0.76) / 0.38, 0.0, 1.0);
    aFaceMask[i] = crownMask;

    let b0 = 0, w0 = 1, b1 = 0, w1 = 0;
    let zone = -1;

    if (isArmCandidate(x, yNorm)) {
      if (x < 0) {
        const tArm = clamp(tmpV.clone().sub(shoulderR).dot(segR) / segLenSqR, 0, 1);
        const shoulderBlend = 1.0 - smoothstepJS(0.0, 0.22, tArm);
        const forearmBlend = smoothstepJS(0.36, 0.58, tArm);
        if (shoulderBlend > 0.01) {
          b0 = 5; w0 = 1.0 - shoulderBlend; b1 = 2; w1 = shoulderBlend;
        } else {
          b0 = 5; w0 = 1.0 - forearmBlend; b1 = 6; w1 = forearmBlend;
        }
        if (tmpV.distanceTo(tipR) <= gloveReach) {
          zone = 1;
          vertexFeaturedHand[i] = 1;
        }
      } else {
        const tArm = clamp(tmpV.clone().sub(shoulderL).dot(segL) / segLenSqL, 0, 1);
        const shoulderBlend = 1.0 - smoothstepJS(0.0, 0.22, tArm);
        const forearmBlend = smoothstepJS(0.36, 0.58, tArm);
        if (shoulderBlend > 0.01) {
          b0 = 7; w0 = 1.0 - shoulderBlend; b1 = 2; w1 = shoulderBlend;
        } else {
          b0 = 7; w0 = 1.0 - forearmBlend; b1 = 8; w1 = forearmBlend;
        }
        if (tmpV.distanceTo(tipL) <= gloveReach) {
          zone = 1;
        }
      }
    } else if (yNorm >= yNeckNorm - 0.025) {
      // Pescoço e Cabeça
      const tNeck = smoothstepJS(yNeckNorm - 0.025, yNeckNorm + 0.015, yNorm);
      const tHead = smoothstepJS(yNeckNorm + 0.005, yNeckNorm + 0.048, yNorm);
      if (tHead > 0.01) {
        b0 = 3; w0 = 1.0 - tHead; b1 = 4; w1 = tHead;
      } else {
        b0 = 2; w0 = 1.0 - tNeck; b1 = 3; w1 = tNeck;
      }
      zone = 2;
    } else if (yNorm >= (isFullBody ? 0.545 : 0.14)) {
      // Torso (Cintura -> Costelas -> Clavículas)
      if (yNorm < yWaistNorm) {
        const t = smoothstepJS(yHipNorm, yWaistNorm, yNorm);
        b0 = 0; w0 = 1.0 - t; b1 = 1; w1 = t;
      } else {
        const t = smoothstepJS(yWaistNorm, yChestNorm, yNorm);
        b0 = 1; w0 = 1.0 - t; b1 = 2; w1 = t;
      }
      zone = 0;
    } else {
      // Quadril e pernas inferiores
      const t = smoothstepJS(yHipNorm - 0.08, yHipNorm + 0.04, yNorm);
      b0 = 0; w0 = 1.0; b1 = 1; w1 = 0.0;
      if (!isFullBody && yNorm > 0.06) zone = 0;
      void t;
    }

    const sum = w0 + w1 || 1;
    aSkin[i * 4] = b0;
    aSkin[i * 4 + 1] = w0 / sum;
    aSkin[i * 4 + 2] = b1;
    aSkin[i * 4 + 3] = w1 / sum;
    vertexZones[i] = zone;
  }

  geometry.setAttribute('aSkin', new THREE.Float32BufferAttribute(aSkin, 4));
  geometry.setAttribute('aFaceMask', new THREE.Float32BufferAttribute(aFaceMask, 1));

  // 7. Agrupa triângulos por osso dominante para Raycast em < 0.12 ms + Seleciona 16 Checkpoints por Zona
  const idxAttr = geometry.getIndex();
  const triCount = idxAttr.count / 3;
  const boneTriBuckets = Array.from({ length: BONE_COUNT }, () => []);
  const zoneCandidatePoints = [[], [], []];

  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
  const nA = new THREE.Vector3(), nB = new THREE.Vector3(), nC = new THREE.Vector3();

  for (let t = 0; t < triCount; t++) {
    const i0 = idxAttr.getX(t * 3);
    const i1 = idxAttr.getX(t * 3 + 1);
    const i2 = idxAttr.getX(t * 3 + 2);

    const domBone = aSkin[i0 * 4 + 1] >= aSkin[i0 * 4 + 3] ? aSkin[i0 * 4] : aSkin[i0 * 4 + 2];
    boneTriBuckets[domBone].push(i0, i1, i2);

    const z0 = vertexZones[i0];
    if (z0 < 0 || z0 !== vertexZones[i1] || z0 !== vertexZones[i2]) continue;

    vA.fromBufferAttribute(posAttr, i0);
    vB.fromBufferAttribute(posAttr, i1);
    vC.fromBufferAttribute(posAttr, i2);
    nA.fromBufferAttribute(normAttr, i0);
    nB.fromBufferAttribute(normAttr, i1);
    nC.fromBufferAttribute(normAttr, i2);

    const cx = (vA.x + vB.x + vC.x) / 3;
    const cy = (vA.y + vB.y + vC.y) / 3;
    const cz = (vA.z + vB.z + vC.z) / 3;
    const nz = (nA.z + nB.z + nC.z) / 3;

    // Os checkpoints de progresso ficam no hemisfério visível pela câmera daquela etapa
    if (z0 === 0 && nz > 0.18) {
      zoneCandidatePoints[0].push(new THREE.Vector3(cx, cy, cz));
    } else if (z0 === 1 && vertexFeaturedHand[i0] === 1 && nz > -0.35) {
      zoneCandidatePoints[1].push(new THREE.Vector3(cx, cy, cz));
    } else if (z0 === 2 && nz > 0.05 && aFaceMask[i0] > 0.45) {
      zoneCandidatePoints[2].push(new THREE.Vector3(cx, cy, cz));
    }
  }

  // Seleciona 16 pontos bem espaçados (Farthest-Point Sampling) em cada uma das 3 áreas
  const checkpoints = [];
  for (let z = 0; z < 3; z++) {
    const pool = zoneCandidatePoints[z];
    const picked = [];
    if (pool.length > 0) {
      picked.push(pool[0]);
      while (picked.length < CHECKPOINTS_PER_ZONE) {
        let bestPt = pool[0];
        let bestMinDist = -1;
        const step = Math.max(1, Math.floor(pool.length / 220));
        for (let k = 0; k < pool.length; k += step) {
          const cand = pool[k];
          let minD = Infinity;
          for (let j = 0; j < picked.length; j++) {
            const d = cand.distanceToSquared(picked[j]);
            if (d < minD) minD = d;
          }
          if (minD > bestMinDist) {
            bestMinDist = minD;
            bestPt = cand;
          }
        }
        picked.push(bestPt.clone());
      }
    } else {
      const fallbackCenter = z === 0 ? chestPivot : z === 1 ? handCenterR : headCenter;
      for (let j = 0; j < CHECKPOINTS_PER_ZONE; j++) picked.push(fallbackCenter.clone());
    }
    for (let j = 0; j < CHECKPOINTS_PER_ZONE; j++) {
      checkpoints.push({ zone: z, restPos: picked[j], energy: 0 });
    }
  }

  return {
    H,
    minY,
    isFullBody,
    boneRestPivots,
    boneParents,
    boneTriBuckets,
    vertexZones,
    vertexFeaturedHand,
    aSkin,
    aFaceMask,
    landmarks: {
      chestPivot,
      neckPivot,
      headCenter,
      shoulderR,
      elbowR,
      tipR,
      handCenterR,
      handNormR,
      gloveReach,
    },
    checkpoints,
  };
}

// ============================================================================
// GEOMETRIAS CONSISTENTES COM O CRISTAL FINAL + ROSETAS FLORAIS MULTIPÉTALAS
// ============================================================================
function buildChiseledShardGeometry() {
  // Prisma assimétrico lapidado com facetas vivas (Non-Indexed) + atributos ópticos do Capítulo 07
  const N = 6;
  const cornerAngles = [0.0, 0.92, 2.08, 3.12, 4.18, 5.32];
  const cornerRadii = [1.14, 0.86, 1.10, 0.92, 1.16, 0.84];
  const cornerOblique = [0.11, 0.05, -0.08, -0.11, -0.04, 0.07];

  const rings = [
    { u: 0.0, r: 0.48 },
    { u: 0.20, r: 0.96 },
    { u: 0.56, r: 1.0 },
    { u: 0.78, r: 0.78, ob: 1.0 },
    { u: 0.91, r: 0.34, ob: 0.45 },
  ];

  const rx = 0.145;
  const rz = 0.112;
  const R = rings.length;
  const vList = [];
  const hList = [];

  for (let i = 0; i < R; i++) {
    const rp = rings[i];
    for (let j = 0; j < N; j++) {
      const u = clamp(rp.u + (rp.ob || 0) * cornerOblique[j], 0.0, 0.96);
      const a = cornerAngles[j];
      const cr = cornerRadii[j];
      vList.push(new THREE.Vector3(Math.cos(a) * rx * rp.r * cr, u, Math.sin(a) * rz * rp.r * cr));
      hList.push(u);
    }
  }
  const apexIdx = vList.length;
  vList.push(new THREE.Vector3(0.012, 1.0, -0.008));
  hList.push(1.0);

  const pos = [];
  const norm = [];
  const optics = []; // (edgeFactor, stemGlow, hNorm)
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const fn = new THREE.Vector3();

  function emitTri(ia, ib, ic, ua, ub, uc) {
    const pA = vList[ia], pB = vList[ib], pC = vList[ic];
    e1.subVectors(pB, pA);
    e2.subVectors(pC, pA);
    fn.crossVectors(e1, e2).normalize();

    const idxTri = [ia, ib, ic];
    const uTri = [ua, ub, uc];
    for (let k = 0; k < 3; k++) {
      const vi = idxTri[k];
      const vp = vList[vi];
      const h = hList[vi];
      const u = uTri[k];
      const edge = 1.0 - Math.min(u, 1.0 - u) * 2.0;
      const stemGlow = Math.exp(-h * 2.35);

      pos.push(vp.x, vp.y, vp.z);
      norm.push(fn.x, fn.y, fn.z);
      optics.push(edge, stemGlow, h);
    }
  }

  const ringAt = (i, j) => i * N + (j % N);
  for (let i = 0; i < R - 1; i++) {
    for (let j = 0; j < N; j++) {
      const jn = (j + 1) % N;
      const a = ringAt(i, j), b = ringAt(i + 1, j), c = ringAt(i, jn), d = ringAt(i + 1, jn);
      emitTri(a, b, c, 0.0, 0.0, 1.0);
      emitTri(c, b, d, 1.0, 0.0, 1.0);
    }
  }
  for (let j = 0; j < N; j++) {
    emitTri(ringAt(R - 1, j), apexIdx, ringAt(R - 1, (j + 1) % N), 0.0, 0.5, 1.0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('aOptics', new THREE.Float32BufferAttribute(optics, 3));
  return geo;
}

function buildCoutureRosetteFlowerGeometry() {
  // Flor escultórica de 8 pétalas em 2 coroas concêntricas (5 externas + 3 internas) que desabrocham no shader
  const pos = [];
  const uvs = [];
  const petalMeta = []; // (petalAzimuth, layerRing, uAcross, vAlong)
  const indices = [];
  let vOffset = 0;

  const layers = [
    { count: 5, openBase: 0.92, len: 1.0, wid: 0.44, phase: 0.0 },
    { count: 3, openBase: 0.54, len: 0.72, wid: 0.34, phase: 0.62 },
  ];

  const segU = 4;
  const segV = 4;

  for (let l = 0; l < layers.length; l++) {
    const lay = layers[l];
    for (let p = 0; p < lay.count; p++) {
      const azim = lay.phase + (p / lay.count) * Math.PI * 2;

      for (let iv = 0; iv <= segV; iv++) {
        const v = iv / segV;
        const wProfile = Math.sin(v * Math.PI * 0.86) * lay.wid + 0.025;
        const yLocal = v * lay.len * 0.92;
        const zCup = Math.pow(v, 1.65) * 0.28 * lay.len;

        for (let iu = 0; iu <= segU; iu++) {
          const uNorm = iu / segU;
          const u = (uNorm - 0.5) * 2.0;
          const pleat = Math.sin(u * 15.0) * 0.016 * v;
          const cup = (1.0 - u * u) * 0.065 * v;

          // Geometria base guardada no espaço da pétala (+Y altura, +Z abertura radial)
          pos.push(u * wProfile, yLocal, zCup - cup + pleat);
          uvs.push(uNorm, v);
          petalMeta.push(azim, lay.openBase, uNorm, v);
        }
      }

      const row = segU + 1;
      for (let iv = 0; iv < segV; iv++) {
        for (let iu = 0; iu < segU; iu++) {
          const a = vOffset + iv * row + iu;
          const b = a + 1;
          const c = a + row;
          const d = c + 1;
          indices.push(a, b, d, a, d, c);
        }
      }
      vOffset += (segU + 1) * (segV + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aPetal', new THREE.Float32BufferAttribute(petalMeta, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildFiligreeTendrilGeometry() {
  const segLen = 11;
  const radial = 4;
  const pos = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segLen; i++) {
    const t = i / segLen;
    const cx = Math.sin(t * Math.PI * 2.2) * 0.085 * Math.sin(t * Math.PI);
    const cy = Math.sin(t * Math.PI) * 0.028 + 0.005;
    const cz = t * 0.92;
    const radius = (1.0 - Math.pow(t, 1.3)) * 0.018 + 0.0025;

    for (let r = 0; r <= radial; r++) {
      const ang = (r / radial) * Math.PI * 2;
      pos.push(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius * 0.75, cz);
      uvs.push(r / radial, t);
    }
  }

  const row = radial + 1;
  for (let i = 0; i < segLen; i++) {
    for (let r = 0; r < radial; r++) {
      const a = i * row + r, b = a + 1, c = a + row, d = c + 1;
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
// AMOSTRAGEM ESTRATIFICADA POR ZONA (TORSO FLORAL · LUVA DE CRISTAL · COROA)
// ============================================================================
function buildStratifiedZoneInstances(geometry, rigInfo, materials) {
  const posAttr = geometry.getAttribute('position');
  const normAttr = geometry.getAttribute('normal');
  const idxAttr = geometry.getIndex();
  const { vertexZones, vertexFeaturedHand, aSkin, aFaceMask, landmarks } = rigInfo;

  const zoneTris = [[], [], []]; // 0: Torso, 1: Hands (Glove), 2: Head
  const zoneCdfs = [[], [], []];
  const zoneTotals = [0, 0, 0];

  const pA = new THREE.Vector3(), pB = new THREE.Vector3(), pC = new THREE.Vector3();
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), cr = new THREE.Vector3();

  const triCount = idxAttr.count / 3;
  for (let t = 0; t < triCount; t++) {
    const i0 = idxAttr.getX(t * 3);
    const i1 = idxAttr.getX(t * 3 + 1);
    const i2 = idxAttr.getX(t * 3 + 2);

    const z = vertexZones[i0];
    if (z < 0 || z !== vertexZones[i1] || z !== vertexZones[i2]) continue;

    pA.fromBufferAttribute(posAttr, i0);
    pB.fromBufferAttribute(posAttr, i1);
    pC.fromBufferAttribute(posAttr, i2);
    v1.subVectors(pB, pA);
    v2.subVectors(pC, pA);
    let weight = cr.crossVectors(v1, v2).length() * 0.5;
    if (weight < 1e-8) continue;

    if (z === 1) {
      // Concentra 78% da densidade na mão em destaque do close-up e 22% na outra mão
      const isFeat = vertexFeaturedHand[i0] === 1;
      weight *= isFeat ? 3.6 : 1.0;
    } else if (z === 2) {
      const fm = (aFaceMask[i0] + aFaceMask[i1] + aFaceMask[i2]) / 3;
      if (fm < 0.22) continue;
      weight *= fm * fm;
    }

    zoneTris[z].push(i0, i1, i2);
    zoneTotals[z] += weight;
    zoneCdfs[z].push(zoneTotals[z]);
  }

  const nA = new THREE.Vector3(), nB = new THREE.Vector3(), nC = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const altVec = new THREE.Vector3(1, 0, 0);
  const gloveFlowR = new THREE.Vector3().subVectors(landmarks.elbowR, landmarks.tipR).normalize();

  function sampleInZone(zoneIdx, outPos, outNorm, outTan, outSkin) {
    const tris = zoneTris[zoneIdx];
    const cdf = zoneCdfs[zoneIdx];
    const total = zoneTotals[zoneIdx];
    if (!cdf.length || total <= 0) {
      outPos.set(0, 0.2, 0.1);
      outNorm.set(0, 0, 1);
      outTan.set(1, 0, 0);
      outSkin.set(2, 1, 2, 0);
      return 1.0;
    }

    const r = Math.random() * total;
    let lo = 0, hi = cdf.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < r) lo = mid + 1;
      else hi = mid;
    }

    const i0 = tris[lo * 3], i1 = tris[lo * 3 + 1], i2 = tris[lo * 3 + 2];
    let u = Math.random(), v = Math.random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v;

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

    if (zoneIdx === 1 && outPos.x < 0) {
      // Na mão em destaque, orienta tangente ao longo do fluxo dedos -> pulso para formar a luva
      outTan.copy(gloveFlowR).addScaledVector(outNorm, -gloveFlowR.dot(outNorm));
      if (outTan.lengthSq() < 1e-5) outTan.crossVectors(upVec, outNorm);
      outTan.normalize();
    } else {
      const ref = Math.abs(outNorm.y) > 0.9 ? altVec : upVec;
      outTan.crossVectors(ref, outNorm).normalize();
      const bitan = v1.crossVectors(outNorm, outTan).normalize();
      const ang = Math.random() * Math.PI * 2;
      outTan.multiplyScalar(Math.cos(ang) * 0.6).addScaledVector(bitan, Math.sin(ang) * 0.8 + 0.3).normalize();
    }

    // Herda os pesos exatos do osso do vértice mais próximo do triângulo
    const domV = w >= u && w >= v ? i0 : u >= v ? i1 : i2;
    outSkin.set(aSkin[domV * 4], aSkin[domV * 4 + 1], aSkin[domV * 4 + 2], aSkin[domV * 4 + 3]);

    return zoneIdx === 2 ? (aFaceMask[i0] * w + aFaceMask[i1] * u + aFaceMask[i2] * v) : 1.0;
  }

  function buildTrackableInstancedMesh(baseGeo, specsList, material) {
    const count = specsList.length;
    const instGeo = new THREE.InstancedBufferGeometry();
    instGeo.index = baseGeo.index;
    Object.keys(baseGeo.attributes).forEach((k) => {
      instGeo.setAttribute(k, baseGeo.attributes[k]);
    });

    const aRootPos = new Float32Array(count * 3);
    const aRootNorm = new Float32Array(count * 3);
    const aRootTan = new Float32Array(count * 3);
    const aInstSkin = new Float32Array(count * 4);
    const aMeta = new Float32Array(count * 4);   // (seed, maxScale, zoneVariant, tiltSweep)
    const aState = new Float32Array(count * 2);  // (currentReveal 0..1, liveShimmer 0..1)

    const restCoords = new Float32Array(count * 3);
    const targetReveal = new Float32Array(count);
    const instanceZone = new Uint8Array(count);

    for (let i = 0; i < count; i++) {
      const s = specsList[i];
      aRootPos[i * 3] = s.px; aRootPos[i * 3 + 1] = s.py; aRootPos[i * 3 + 2] = s.pz;
      restCoords[i * 3] = s.px; restCoords[i * 3 + 1] = s.py; restCoords[i * 3 + 2] = s.pz;

      aRootNorm[i * 3] = s.nx; aRootNorm[i * 3 + 1] = s.ny; aRootNorm[i * 3 + 2] = s.nz;
      aRootTan[i * 3] = s.tx; aRootTan[i * 3 + 1] = s.ty; aRootTan[i * 3 + 2] = s.tz;
      aInstSkin[i * 4] = s.sb0; aInstSkin[i * 4 + 1] = s.sw0; aInstSkin[i * 4 + 2] = s.sb1; aInstSkin[i * 4 + 3] = s.sw1;
      aMeta[i * 4] = s.seed; aMeta[i * 4 + 1] = s.scale; aMeta[i * 4 + 2] = s.variant; aMeta[i * 4 + 3] = s.sweep;
      instanceZone[i] = s.zone;
    }

    instGeo.setAttribute('aRootPos', new THREE.InstancedBufferAttribute(aRootPos, 3));
    instGeo.setAttribute('aRootNorm', new THREE.InstancedBufferAttribute(aRootNorm, 3));
    instGeo.setAttribute('aRootTan', new THREE.InstancedBufferAttribute(aRootTan, 3));
    instGeo.setAttribute('aInstSkin', new THREE.InstancedBufferAttribute(aInstSkin, 4));
    instGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(aMeta, 4));

    const stateAttr = new THREE.InstancedBufferAttribute(aState, 2);
    stateAttr.setUsage(THREE.DynamicDrawUsage);
    instGeo.setAttribute('aState', stateAttr);
    instGeo.instanceCount = count;

    const mesh = new THREE.Mesh(instGeo, material);
    mesh.frustumCulled = false;

    return {
      mesh,
      count,
      restCoords,
      targetReveal,
      aState,
      stateAttr,
      instanceZone,
    };
  }

  const pos = new THREE.Vector3();
  const norm = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const bitan = new THREE.Vector3();
  const skin = new THREE.Vector4();

  // 1. LISTA DE CRISTAIS:
  //    - Torso (Zona 0): 34 mini-drusas (136 pontas) de sotaque entre as flores
  //    - Mãos (Zona 1): 540 lâminas densas formando a Luva de Cristal Safira
  //    - Cabeça (Zona 2): 58 mini-drusas (232 pontas) delicadas de Ametista & Opala
  const crystalSpecs = [];

  const pushCrystalClusters = (zoneIdx, clusters, perCluster, minScale, maxScale, sweepAmt) => {
    for (let c = 0; c < clusters; c++) {
      const mask = sampleInZone(zoneIdx, pos, norm, tan, skin);
      bitan.crossVectors(norm, tan).normalize();

      for (let s = 0; s < perCluster; s++) {
        const isMain = s === 0;
        const ang = (s / perCluster) * Math.PI * 2 + Math.random() * 0.5;
        const spreadR = isMain ? 0 : 0.005 + Math.random() * 0.011;
        const px = pos.x + (tan.x * Math.cos(ang) + bitan.x * Math.sin(ang)) * spreadR;
        const py = pos.y + (tan.y * Math.cos(ang) + bitan.y * Math.sin(ang)) * spreadR;
        const pz = pos.z + (tan.z * Math.cos(ang) + bitan.z * Math.sin(ang)) * spreadR;

        // Inclina as pontas da luva na direção do antebraço para visual de armadura/alta-costura
        const splay = isMain ? 0.08 : 0.34 + Math.random() * 0.28;
        const nx = norm.x + (tan.x * Math.cos(ang) + bitan.x * Math.sin(ang)) * splay + tan.x * sweepAmt;
        const ny = norm.y + (tan.y * Math.cos(ang) + bitan.y * Math.sin(ang)) * splay + tan.y * sweepAmt;
        const nz = norm.z + (tan.z * Math.cos(ang) + bitan.z * Math.sin(ang)) * splay + tan.z * sweepAmt;
        const nl = Math.hypot(nx, ny, nz) || 1;

        const sc = (isMain ? maxScale : minScale + Math.random() * (maxScale - minScale) * 0.72) * (0.55 + 0.45 * mask);
        crystalSpecs.push({
          zone: zoneIdx,
          px, py, pz,
          nx: nx / nl, ny: ny / nl, nz: nz / nl,
          tx: tan.x, ty: tan.y, tz: tan.z,
          sb0: skin.x, sw0: skin.y, sb1: skin.z, sw1: skin.w,
          seed: Math.random(),
          scale: sc,
          variant: zoneIdx, // 0 = Prasiolita/Âmbar, 1 = Safira Glacial, 2 = Ametista/Opala
          sweep: sweepAmt,
        });
      }
    }
  };

  pushCrystalClusters(0, 34, 4, 0.036, 0.078, 0.10);  // Torso: toques minerais pontuais
  pushCrystalClusters(1, 185, 3, 0.034, 0.076, 0.72); // Mãos: Luva de Cristal densa e direcional
  pushCrystalClusters(2, 56, 4, 0.028, 0.064, 0.22);  // Cabeça: Coroa delicada de Ametista

  // 2. LISTA DE FLORES (ROSETAS MULTIPÉTALAS):
  //    - Torso (Zona 0): 360 flores exuberantes (tema principal do Torso)
  //    - Mãos (Zona 1): 0 flores (mantém a luva puramente cristalina e metálica)
  //    - Cabeça (Zona 2): 210 microflores delicadas misturadas aos cristais
  const flowerSpecs = [];
  const pushFlowers = (zoneIdx, count, minSc, maxSc) => {
    for (let i = 0; i < count; i++) {
      const mask = sampleInZone(zoneIdx, pos, norm, tan, skin);
      flowerSpecs.push({
        zone: zoneIdx,
        px: pos.x, py: pos.y, pz: pos.z,
        nx: norm.x, ny: norm.y, nz: norm.z,
        tx: tan.x, ty: tan.y, tz: tan.z,
        sb0: skin.x, sw0: skin.y, sb1: skin.z, sw1: skin.w,
        seed: Math.random(),
        scale: (minSc + Math.random() * (maxSc - minSc)) * (0.5 + 0.5 * mask),
        variant: zoneIdx === 2 ? 0.6 + Math.random() * 0.4 : Math.random() * 0.75,
        sweep: 0,
      });
    }
  };

  pushFlowers(0, 360, 0.036, 0.078); // Torso floral
  pushFlowers(2, 210, 0.022, 0.046); // Cabeça: flores delicadas

  // 3. LISTA DE RAMOS BOTÂNICOS & FILIGRANA DE CROMO LÍQUIDO:
  //    - Torso: 220 ramos botânicos verde-jade/coral
  //    - Mãos: 220 filigranas de cromo líquido envolvendo dedos e pulso
  //    - Cabeça: 110 filigranas finas douradas/botânicas
  const tendrilSpecs = [];
  const pushTendrils = (zoneIdx, count, minSc, maxSc, metallicFlag) => {
    for (let i = 0; i < count; i++) {
      const mask = sampleInZone(zoneIdx, pos, norm, tan, skin);
      tendrilSpecs.push({
        zone: zoneIdx,
        px: pos.x, py: pos.y, pz: pos.z,
        nx: norm.x, ny: norm.y, nz: norm.z,
        tx: tan.x, ty: tan.y, tz: tan.z,
        sb0: skin.x, sw0: skin.y, sb1: skin.z, sw1: skin.w,
        seed: Math.random(),
        scale: (minSc + Math.random() * (maxSc - minSc)) * (0.6 + 0.4 * mask),
        variant: metallicFlag, // < 0.5 = Cromo Líquido, >= 0.5 = Ramo Botânico
        sweep: 0,
      });
    }
  };

  pushTendrils(0, 220, 0.08, 0.15, 0.85); // Torso: caules botânicos
  pushTendrils(1, 220, 0.06, 0.12, 0.15); // Mãos: malha de cromo líquido sob os cristais
  pushTendrils(2, 110, 0.05, 0.09, 0.45); // Cabeça: ramos mistos sutis

  return {
    crystals: buildTrackableInstancedMesh(buildChiseledShardGeometry(), crystalSpecs, materials.crystal),
    flowers: buildTrackableInstancedMesh(buildCoutureRosetteFlowerGeometry(), flowerSpecs, materials.flower),
    tendrils: buildTrackableInstancedMesh(buildFiligreeTendrilGeometry(), tendrilSpecs, materials.tendril),
  };
}

// ============================================================================
// BLOCO GLSL DE SKINNING DOS 9 OSSOS + RUÍDO 3D
// ============================================================================
const GLSL_SKIN_AND_NOISE = /* glsl */ `
  uniform float uTime;
  uniform mat4 uBoneMatrices[${BONE_COUNT}];

  mat4 evalSkinMatrix(vec4 skin) {
    int i0 = int(skin.x + 0.5);
    int i1 = int(skin.z + 0.5);
    return uBoneMatrices[i0] * skin.y + uBoneMatrices[i1] * skin.w;
  }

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
`;

// ============================================================================
// SINTETIZADOR WEB AUDIO TÁTIL & ACORDE DE CONCLUSÃO DE ETAPA
// ============================================================================
function createSensoryAudio() {
  let ctx = null;
  let lastGrainTime = 0;
  const notesHz = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 987.77, 1174.66];

  function unlock() {
    if (!CONCEPT_SENSES_CONFIG.tactileAudioEnabled) return;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function playBrushGrain(zoneIdx = 0, progress = 0) {
    if (!CONCEPT_SENSES_CONFIG.tactileAudioEnabled || document.hidden) return;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (now - lastGrainTime < 0.11) return;
    lastGrainTime = now;

    try {
      const baseIdx = clamp(Math.floor(progress * 5) + zoneIdx, 0, notesHz.length - 1);
      const freq = notesHz[baseIdx] * (zoneIdx === 1 ? 1.25 : 1.0);
      const peak = CONCEPT_SENSES_CONFIG.tactileAudioGain;

      const osc = ctx.createOscillator();
      osc.type = zoneIdx === 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.012, now + 0.36);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.45);
    } catch {}
  }

  function playStageCompleteChord() {
    if (!CONCEPT_SENSES_CONFIG.tactileAudioEnabled || document.hidden) return;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];

    chord.forEach((freq, i) => {
      try {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.045);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + i * 0.045);
        g.gain.linearRampToValueAtTime(CONCEPT_SENSES_CONFIG.tactileAudioGain * 0.9, now + i * 0.045 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.045 + 0.85);

        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + i * 0.045);
        osc.stop(now + i * 0.045 + 0.9);
      } catch {}
    });
  }

  return { unlock, playBrushGrain, playStageCompleteChord };
}

// ============================================================================
// ESTILOS ESCOPADOS DO HUD DE 3 ÁREAS + BARRA DE PROGRESSO
// ============================================================================
function injectConceptHudStyles() {
  const existing = document.getElementById('ojo-aug-senses-v2-style');
  if (existing) return;
  const st = document.createElement('style');
  st.id = 'ojo-aug-senses-v2-style';
  st.textContent = `
    #sec-concept .aug-hud-wrap {
      position: absolute;
      left: 50%;
      bottom: clamp(18px, calc(2.1 * var(--u, 1.25vw)), 36px);
      transform: translateX(-50%);
      z-index: 26;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      pointer-events: auto;
      user-select: none;
    }

    #sec-concept .aug-hint-caption {
      font-family: var(--ds-font-mono, monospace);
      font-size: 8.5px;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: rgba(243, 240, 234, 0.72);
      background: rgba(8, 10, 15, 0.58);
      border: 1px solid rgba(243, 240, 234, 0.12);
      padding: 4px 12px;
      border-radius: 999px;
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      transition: color 0.3s ease, border-color 0.3s ease;
    }

    #sec-concept .aug-hud-bar {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 9px;
      border-radius: 999px;
      background: rgba(9, 11, 16, 0.80);
      border: 1px solid rgba(243, 240, 234, 0.18);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      box-shadow: 0 14px 40px rgba(0, 0, 0, 0.45);
    }

    #sec-concept .aug-stage-btn {
      position: relative;
      height: 30px;
      padding: 0 13px;
      border-radius: 999px;
      border: 1px solid transparent;
      background: transparent;
      color: rgba(243, 240, 234, 0.62);
      font-family: var(--ds-font-mono, monospace);
      font-size: clamp(7.5px, calc(0.44 * var(--u, 1.25vw)), 9px);
      letter-spacing: 0.16em;
      text-transform: uppercase;
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      overflow: hidden;
      transition: color 0.25s ease, background-color 0.28s ease, border-color 0.28s ease;
    }

    #sec-concept .aug-stage-btn:hover {
      color: #ffffff;
      background: rgba(243, 240, 234, 0.08);
    }

    #sec-concept .aug-stage-btn.is-active {
      color: #090b10;
      background: #f3f0ea;
      border-color: #f3f0ea;
    }

    #sec-concept .aug-stage-btn.is-done:not(.is-active) {
      color: #e5a970;
      border-color: rgba(229, 169, 112, 0.34);
    }

    #sec-concept .aug-stage-check {
      font-size: 9px;
      line-height: 1;
    }

    #sec-concept .aug-sep {
      width: 1px;
      height: 15px;
      background: rgba(243, 240, 234, 0.16);
      margin: 0 3px;
    }

    #sec-concept .aug-progress-box {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 0 8px 0 4px;
    }

    #sec-concept .aug-progress-track {
      width: 58px;
      height: 3px;
      border-radius: 99px;
      background: rgba(243, 240, 234, 0.16);
      overflow: hidden;
    }

    #sec-concept .aug-progress-fill {
      height: 100%;
      width: 0%;
      border-radius: 99px;
      background: var(--aug-accent, #4de8ff);
      box-shadow: 0 0 10px var(--aug-accent, #4de8ff);
      transition: width 0.16s ease-out, background-color 0.35s ease;
    }

    #sec-concept .aug-progress-pct {
      min-width: 32px;
      text-align: right;
      font-family: var(--ds-font-mono, monospace);
      font-size: 9px;
      letter-spacing: 0.12em;
      color: #f3f0ea;
    }

    #sec-concept .aug-reset-btn,
    #sec-concept .aug-next-act-btn {
      height: 28px;
      border-radius: 999px;
      border: 1px solid rgba(243, 240, 234, 0.18);
      background: transparent;
      color: rgba(243, 240, 234, 0.70);
      font-family: var(--ds-font-mono, monospace);
      font-size: 8.5px;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      padding: 0 10px;
      transition: all 0.25s ease;
    }

    #sec-concept .aug-reset-btn:hover {
      color: #ffffff;
      border-color: rgba(243, 240, 234, 0.5);
    }

    #sec-concept .aug-next-act-btn {
      border-color: rgba(229, 169, 112, 0.65);
      background: rgba(229, 169, 112, 0.16);
      color: #f5c99b;
      display: none;
    }

    #sec-concept .aug-next-act-btn.is-visible {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }

    #sec-concept .aug-next-act-btn:hover {
      background: #e5a970;
      color: #090b10;
    }

    @media (max-width: 1220px) {
      #sec-concept .aug-hud-wrap {
        left: auto;
        right: calc(7 * var(--u, 1.25vw));
        transform: none;
        align-items: flex-end;
      }
      #sec-concept .aug-stage-name {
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
    container:
      opts.container ||
      opts.section ||
      opts.sectionEl ||
      opts.root ||
      opts.mountEl ||
      opts.el ||
      opts.host ||
      document.getElementById('sec-concept'),
    ...opts,
  };
}

export function initConceptSection(arg1, arg2) {
  if (mountedController) return mountedController;

  const resolved = resolveMountArgs(arg1, arg2);
  const container = resolved.container;
  const bus = resolved.eventBus || globalEventBus;
  if (!container) return null;

  injectConceptHudStyles();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x06080d);

  const camera = new THREE.PerspectiveCamera(
    26,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.05,
    25
  );

  const rendererOpts = {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  };
  if (resolved.canvas) rendererOpts.canvas = resolved.canvas;

  const renderer = new THREE.WebGLRenderer(rendererOpts);
  renderer.setPixelRatio?.(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize?.(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  if (renderer.domElement && !renderer.domElement.parentElement) {
    container.appendChild(renderer.domElement);
  }

  const audio = createSensoryAudio();

  // Matrizes de Skinning dos 9 ossos + 48 Checkpoints de Pintura Persistente
  const boneMatrices = Array.from({ length: BONE_COUNT }, () => new THREE.Matrix4());
  const paintCheckpointsUniform = Array.from(
    { length: TOTAL_CHECKPOINTS },
    () => new THREE.Vector4(0, 0, 0, 0)
  );

  const sharedUniforms = {
    uTime: { value: 0 },
    uBoneMatrices: { value: boneMatrices },
    uPaintNodes: { value: paintCheckpointsUniform },
    uLiveCursor: { value: new THREE.Vector4(0, 0, 0, 0) }, // xyz = restPos, w = intensidade instantânea
    uHaloCol: { value: new THREE.Color(FOCUS_STAGES[0].haloCol) },
    uAccentCol: { value: new THREE.Color(FOCUS_STAGES[0].accentCol) },
  };

  // 1. Ciclorama Chiaroscuro de Estúdio (mesma atmosfera de joalheria do Capítulo 07)
  const backdropMat = new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uHaloCol: sharedUniforms.uHaloCol,
      uAccentCol: sharedUniforms.uAccentCol,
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
      uniform vec3 uAccentCol;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec2 p = vUv - vec2(0.56, 0.50);
        p.x *= 1.32;
        float r = length(p);

        vec3 voidBlack = vec3(0.022, 0.027, 0.040);
        float vignette = exp(-r * r * 3.4);
        vec3 col = mix(voidBlack, uHaloCol * 1.15, vignette);
        col += uAccentCol * exp(-length(vUv - vec2(0.58, 0.54)) * 4.6) * 0.075;
        col += (hash21(vUv * 1024.0 + fract(uTime)) - 0.5) * 0.007;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), backdropMat);
  backdropMesh.frustumCulled = false;
  backdropMesh.renderOrder = -10;
  scene.add(backdropMesh);

  const rigGroup = new THREE.Group();
  rigGroup.position.set(0.11, 0.0, 0.0);
  scene.add(rigGroup);

  // 2. Shader da Pele Escultural (Obsidiana Acetinada Fosca -> Revela Nervuras & Topografia só onde pintada)
  const skinMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uBoneMatrices: sharedUniforms.uBoneMatrices,
      uPaintNodes: sharedUniforms.uPaintNodes,
      uLiveCursor: sharedUniforms.uLiveCursor,
    },
    vertexShader: /* glsl */ `
      ${GLSL_SKIN_AND_NOISE}
      uniform vec4 uPaintNodes[${TOTAL_CHECKPOINTS}];
      uniform vec4 uLiveCursor;

      attribute vec4 aSkin;
      attribute float aFaceMask;

      varying vec3 vRestPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      varying float vPaintEnergy;
      varying float vHotCursor;
      varying float vFaceMask;

      void main() {
        vRestPos = position;
        vFaceMask = aFaceMask;

        // Soma pintura persistente acumulada nos checkpoints próximos
        float painted = 0.0;
        for (int i = 0; i < ${TOTAL_CHECKPOINTS}; i++) {
          vec4 cp = uPaintNodes[i];
          if (cp.w <= 0.001) continue;
          float d = length(position - cp.xyz);
          painted = max(painted, (1.0 - smoothstep(0.02, 0.145, d)) * cp.w);
        }
        vPaintEnergy = clamp(painted, 0.0, 1.0);

        float liveD = length(position - uLiveCursor.xyz);
        vHotCursor = (1.0 - smoothstep(0.0, 0.09, liveD)) * uLiveCursor.w;

        // Microvibração sutil apenas onde o cursor toca ativamente
        vec3 localPos = position + normal * (sin(uTime * 38.0 + position.y * 40.0) * 0.0014 * vHotCursor);

        mat4 skinMat = evalSkinMatrix(aSkin);
        vec4 posedPos = skinMat * vec4(localPos, 1.0);
        vec3 posedNorm = normalize(mat3(skinMat) * normal);

        vec4 wp = modelMatrix * posedPos;
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * posedNorm);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_SKIN_AND_NOISE}
      varying vec3 vRestPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      varying float vPaintEnergy;
      varying float vHotCursor;
      varying float vFaceMask;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNorm);

        // Em repouso: porcelana obsidiana fosca de alta-costura (sem brilho plástico borrachudo)
        float n1 = vnoise(vRestPos * 12.0);
        float n2 = vnoise(vRestPos * 25.0 - vec3(n1 * 1.3));
        float veinRaw = 1.0 - abs(n2 * 2.0 - 1.0);
        float veins = pow(clamp(veinRaw, 0.0, 1.0), 6.0);

        float topo = 0.5 + 0.5 * sin(vRestPos.y * 52.0 + n1 * 5.0 + vRestPos.x * 18.0);
        float topoLine = smoothstep(0.76, 0.98, topo);

        float reveal = smoothstep(0.02, 0.85, vPaintEnergy) * (0.35 + 0.65 * vFaceMask);

        if (reveal > 0.005) {
          float bump = (veins * 0.65 + topoLine * 0.30) * reveal;
          vec3 dPdx = dFdx(vWorldPos);
          vec3 dPdy = dFdy(vWorldPos);
          vec3 c1 = cross(dPdy, N);
          vec3 c2 = cross(N, dPdx);
          vec3 grad = (length(c1) > 1e-6 ? normalize(c1) : vec3(0.0)) * dFdx(bump)
                    + (length(c2) > 1e-6 ? normalize(c2) : vec3(0.0)) * dFdy(bump);
          N = normalize(N - grad * 0.48);
        }

        vec3 matteObsidian = vec3(0.052, 0.059, 0.074);
        vec3 warmMineral = mix(vec3(0.18, 0.48, 0.54), vec3(0.68, 0.42, 0.38), smoothstep(0.2, 0.8, n1));
        warmMineral = mix(warmMineral, vec3(0.86, 0.84, 0.80), topoLine * 0.55);

        vec3 albedo = mix(matteObsidian, warmMineral * 0.46, reveal);

        // Iluminação fotográfica de moda com rim light fino e elegante
        vec3 L_key = normalize(vec3(0.64, 0.68, 0.54));
        vec3 L_rimCool = normalize(vec3(-0.84, 0.38, -0.45));
        vec3 L_rimWarm = normalize(vec3(0.55, -0.35, -0.75));

        float diffKey = max(dot(N, L_key), 0.0);
        float diffCool = max(dot(N, L_rimCool), 0.0);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.8);

        vec3 H_key = normalize(L_key + V);
        float satinSpec = pow(max(dot(N, H_key), 0.0), mix(48.0, 82.0, reveal)) * mix(0.08, 0.32, reveal);

        vec3 col = albedo * (0.24 + diffKey * 0.88);
        col += albedo * diffCool * vec3(0.45, 0.82, 0.96) * 0.55;
        col += vec3(0.98, 0.92, 0.85) * satinSpec;

        // Rim light escultural fino nas bordas da silhueta
        vec3 rimTint = mix(vec3(0.32, 0.66, 0.84), vec3(0.82, 0.62, 0.48), max(dot(N, L_rimWarm), 0.0));
        col += rimTint * fresnel * 0.36;

        // Luminescência subdérmica revelada pelo toque + anel sutil sob a ponta do cursor
        vec3 veinCol = mix(vec3(0.22, 0.88, 0.96), vec3(0.95, 0.65, 0.44), n1);
        col += veinCol * veins * reveal * 0.72;
        col += vec3(0.75, 0.94, 1.0) * vHotCursor * (0.20 + fresnel * 0.45);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  // 3. Shader dos Cristais Lapidados (Consistência direta com o Cristal Final do Capítulo 07)
  const crystalMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uBoneMatrices: sharedUniforms.uBoneMatrices,
      uDeepCols: { value: ZONE_MINERAL_PALETTES.map((p) => p.deep) },
      uBodyCols: { value: ZONE_MINERAL_PALETTES.map((p) => p.body) },
      uCoreCols: { value: ZONE_MINERAL_PALETTES.map((p) => p.core) },
      uEdgeCols: { value: ZONE_MINERAL_PALETTES.map((p) => p.edge) },
      uRimCols: { value: ZONE_MINERAL_PALETTES.map((p) => p.rim) },
      uPyriteCols: { value: ZONE_MINERAL_PALETTES.map((p) => p.pyrite) },
    },
    vertexShader: /* glsl */ `
      ${GLSL_SKIN_AND_NOISE}
      attribute vec3 aOptics; // (edgeFactor, stemGlow, hNorm)
      attribute vec3 aRootPos;
      attribute vec3 aRootNorm;
      attribute vec3 aRootTan;
      attribute vec4 aInstSkin;
      attribute vec4 aMeta;   // (seed, maxScale, zoneVariant, sweep)
      attribute vec2 aState;  // (reveal 0..1, shimmer 0..1)

      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      varying vec3 vLocalPos;
      varying vec3 vOptics;
      varying float vVariant;
      varying float vShimmer;

      void main() {
        float g = aState.x;
        float maxScale = aMeta.y;
        if (g <= 0.003 || maxScale <= 0.0005) {
          vWorldPos = vec3(0.0);
          vWorldNorm = vec3(0.0, 1.0, 0.0);
          vLocalPos = vec3(0.0);
          vOptics = vec3(0.0);
          vVariant = 0.0;
          vShimmer = 0.0;
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }

        float seed = aMeta.x;
        vVariant = aMeta.z;
        vShimmer = aState.y;
        vOptics = aOptics;
        vLocalPos = position + vec3(seed * 7.0);

        float elastic = sin(g * 1.570796) + sin(g * 3.14159) * 0.11;

        vec3 N = normalize(aRootNorm);
        vec3 T = normalize(aRootTan - N * dot(aRootTan, N));
        vec3 B = cross(N, T);

        float rot = seed * 6.28318;
        vec3 T2 = T * cos(rot) + B * sin(rot);
        vec3 B2 = -T * sin(rot) + B * cos(rot);

        vec3 p = position;
        p.xz *= maxScale * (0.42 + 0.58 * elastic);
        p.y *= maxScale * 1.48 * elastic * (1.0 + vShimmer * 0.08);

        vec3 restVertex = aRootPos + T2 * p.x + N * p.y + B2 * p.z;
        vec3 restNorm = normalize(T2 * normal.x + N * normal.y + B2 * normal.z);

        mat4 skinMat = evalSkinMatrix(aInstSkin);
        vec4 wp = modelMatrix * (skinMat * vec4(restVertex, 1.0));
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * (mat3(skinMat) * restNorm));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_SKIN_AND_NOISE}
      uniform vec3 uDeepCols[3];
      uniform vec3 uBodyCols[3];
      uniform vec3 uCoreCols[3];
      uniform vec3 uEdgeCols[3];
      uniform vec3 uRimCols[3];
      uniform vec3 uPyriteCols[3];

      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      varying vec3 vLocalPos;
      varying vec3 vOptics;
      varying float vVariant;
      varying float vShimmer;

      void main() {
        vec3 N = normalize(vWorldNorm);
        vec3 V = normalize(cameraPosition - vWorldPos);

        int pal = clamp(int(vVariant + 0.5), 0, 2);
        vec3 deepCol = uDeepCols[pal];
        vec3 bodyCol = uBodyCols[pal];
        vec3 coreCol = uCoreCols[pal];
        vec3 edgeCol = uEdgeCols[pal];
        vec3 rimCol = uRimCols[pal];
        vec3 pyriteCol = uPyriteCols[pal];

        float edgeFactor = vOptics.x;
        float stemGlow = vOptics.y;
        float hNorm = vOptics.z;

        // Estrias longitudinais de quartzo + nuvem interna de refração falsa
        float nCoarse = vnoise(vLocalPos * 8.0);
        float striation = sin(hNorm * 95.0 + nCoarse * 8.0) * 0.5 + 0.5;
        vec3 tang = normalize(cross(N, vec3(0.0, 1.0, 0.1)));
        N = normalize(N + tang * ((striation - 0.5) * 0.055));

        vec3 refr = refract(-V, N, 0.66);
        float innerCloud = vnoise(vLocalPos * 4.2 + refr * 0.7);
        float vein = pow(clamp(1.0 - abs(vnoise(vLocalPos * 6.5 + refr * 0.4) * 2.0 - 1.0), 0.0, 1.0), 6.5);

        vec3 mineral = mix(deepCol, bodyCol, clamp(hNorm * 0.95 + innerCloud * 0.30, 0.0, 1.0));

        vec3 L_key = normalize(vec3(0.64, 0.75, 0.56));
        vec3 L_cool = normalize(vec3(-0.82, 0.44, 0.30));
        float dKey = max(dot(N, L_key), 0.0);
        float dCool = max(dot(N, L_cool), 0.0);

        vec3 H_key = normalize(L_key + V);
        vec3 H_cool = normalize(L_cool + V);
        float specKey = pow(max(dot(N, H_key), 0.0), 84.0) * 1.22;
        float specCool = pow(max(dot(N, H_cool), 0.0), 42.0) * 0.72;
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.6);

        vec3 col = mineral * (0.30 + dKey * 0.74);
        col += rimCol * (dCool * 0.32 + specCool);
        col += vec3(1.0, 0.98, 0.96) * specKey;

        // Subsurface glow aprisionado na raiz do cristal (Stem)
        float rootEnergy = clamp(stemGlow * 1.18 + vShimmer * 0.35, 0.0, 1.35);
        col = mix(col, coreCol, clamp(rootEnergy * 0.64, 0.0, 0.84));
        col += coreCol * (vein * 0.52 + pow(rootEnergy, 2.0) * 0.35);

        // Quinas lapidadas brilhantes + inclusões sutis de pirita na base
        float chipped = smoothstep(0.66, 0.99, edgeFactor + (nCoarse - 0.5) * 0.16);
        col += edgeCol * chipped * (0.45 + fresnel * 0.75);
        col += mix(edgeCol, rimCol, 0.5) * fresnel * 0.36;

        float pyriteMask = smoothstep(0.76, 0.90, vnoise(vLocalPos * 20.0)) * stemGlow;
        col = mix(col, pyriteCol * 1.3, clamp(pyriteMask * (pal == 0 ? 0.75 : 0.25), 0.0, 0.8));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  // 4. Shader das Rosetas Florais Multipétalas (Desabrochar radial suave de botão -> flor aberta)
  const flowerMaterial = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uBoneMatrices: sharedUniforms.uBoneMatrices,
    },
    vertexShader: /* glsl */ `
      ${GLSL_SKIN_AND_NOISE}
      attribute vec4 aPetal; // (azimuth, openBase, uNorm, vAlong)
      attribute vec3 aRootPos;
      attribute vec3 aRootNorm;
      attribute vec3 aRootTan;
      attribute vec4 aInstSkin;
      attribute vec4 aMeta;  // (seed, maxScale, colorVariant, 0)
      attribute vec2 aState; // (reveal, shimmer)

      varying vec3 vWorldNorm;
      varying vec3 vWorldPos;
      varying vec2 vPetalUv;
      varying float vVariant;
      varying float vBloom;

      void main() {
        float g = aState.x;
        float maxScale = aMeta.y;
        if (g <= 0.003 || maxScale <= 0.0005) {
          vWorldNorm = vec3(0.0, 1.0, 0.0);
          vWorldPos = vec3(0.0);
          vPetalUv = vec2(0.0);
          vVariant = 0.0;
          vBloom = 0.0;
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }

        float seed = aMeta.x;
        vVariant = aMeta.z;
        vPetalUv = aPetal.zw;
        vBloom = g;

        vec3 N = normalize(aRootNorm);
        vec3 T = normalize(aRootTan - N * dot(aRootTan, N));
        vec3 B = cross(N, T);

        // Gira cada pétala ao redor do eixo da flor e abre do botão fechado conforme g -> 1
        float petalAzim = aPetal.x + seed * 6.28318;
        vec3 P_dir = T * cos(petalAzim) + B * sin(petalAzim);
        vec3 P_side = -T * sin(petalAzim) + B * cos(petalAzim);

        float openTarget = aPetal.y;
        float breeze = sin(uTime * 2.1 + seed * 14.0 + aPetal.x) * 0.055 * g + aState.y * 0.10;
        float tiltAngle = mix(0.14, openTarget, smoothstep(0.0, 1.0, g)) + breeze;
        float ca = cos(tiltAngle);
        float sa = sin(tiltAngle);

        vec3 lp = position * (maxScale * (0.25 + 0.75 * g));
        // Em tiltAngle pequeno, a pétala aponta para +N (botão fechado); ao abrir, inclina para P_dir
        vec3 flowerVec = P_side * lp.x + (N * ca + P_dir * sa) * lp.y + (P_dir * ca - N * sa) * lp.z;
        vec3 flowerNorm = normalize(
          P_side * normal.x + (N * ca + P_dir * sa) * normal.y + (P_dir * ca - N * sa) * normal.z
        );

        vec3 restVertex = aRootPos + flowerVec;
        mat4 skinMat = evalSkinMatrix(aInstSkin);
        vec4 wp = modelMatrix * (skinMat * vec4(restVertex, 1.0));
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * (mat3(skinMat) * flowerNorm));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorldNorm;
      varying vec3 vWorldPos;
      varying vec2 vPetalUv;
      varying float vVariant;
      varying float vBloom;

      void main() {
        vec3 N = normalize(gl_FrontFacing ? vWorldNorm : -vWorldNorm);
        vec3 V = normalize(cameraPosition - vWorldPos);

        float pleatRibs = 0.5 + 0.5 * sin((vPetalUv.x - 0.5) * 44.0);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.3);

        vec3 porcelainIvory = vec3(0.95, 0.91, 0.84);
        vec3 celadonJade = vec3(0.54, 0.79, 0.70);
        vec3 coutureBlush = vec3(0.89, 0.54, 0.58);
        vec3 orchidLilac = vec3(0.80, 0.62, 0.94);
        vec3 warmNectar = vec3(0.98, 0.76, 0.42);

        vec3 tipCol = vVariant < 0.36
          ? celadonJade
          : (vVariant < 0.68 ? coutureBlush : orchidLilac);
        vec3 petalAlbedo = mix(warmNectar, mix(porcelainIvory, tipCol, 0.72), smoothstep(0.0, 0.58, vPetalUv.y));

        vec3 L1 = normalize(vec3(0.62, 0.72, 0.52));
        vec3 L2 = normalize(vec3(-0.78, 0.35, -0.50));
        float wrap1 = max((dot(N, L1) + 0.45) / 1.45, 0.0);
        float wrap2 = max((dot(N, L2) + 0.35) / 1.35, 0.0);

        vec3 col = petalAlbedo * (0.28 + wrap1 * 0.74 + wrap2 * 0.36);
        col *= 0.88 + 0.18 * pleatRibs;
        col += mix(porcelainIvory, tipCol, 0.4) * fresnel * 0.48;
        // Coração cálido luminoso no cálice da flor
        col += warmNectar * (1.0 - smoothstep(0.0, 0.35, vPetalUv.y)) * 0.35 * vBloom;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  // 5. Shader dos Ramos Botânicos & Filigrana de Cromo Líquido (Luva Metálica + Caules)
  const tendrilMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uBoneMatrices: sharedUniforms.uBoneMatrices,
    },
    vertexShader: /* glsl */ `
      ${GLSL_SKIN_AND_NOISE}
      attribute vec3 aRootPos;
      attribute vec3 aRootNorm;
      attribute vec3 aRootTan;
      attribute vec4 aInstSkin;
      attribute vec4 aMeta;
      attribute vec2 aState;

      varying vec3 vWorldNorm;
      varying vec3 vWorldPos;
      varying float vVariant;
      varying float vAlong;

      void main() {
        float g = aState.x;
        float maxScale = aMeta.y;
        if (g <= 0.003 || maxScale <= 0.0005) {
          vWorldNorm = vec3(0.0, 1.0, 0.0);
          vWorldPos = vec3(0.0);
          vVariant = 0.0;
          vAlong = 0.0;
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }

        vVariant = aMeta.z;
        vAlong = uv.y;

        vec3 N = normalize(aRootNorm);
        vec3 T = normalize(aRootTan - N * dot(aRootTan, N));
        vec3 B = cross(N, T);

        float crawl = min(uv.y, g);
        float taper = smoothstep(g, max(0.001, g - 0.20), uv.y);

        vec3 p = position;
        p.z = crawl * 0.95 * maxScale * 1.35;
        p.xy *= maxScale * (0.65 + 0.35 * g) * taper;

        vec3 restVertex = aRootPos + B * p.x + N * p.y + T * p.z;
        vec3 restNorm = normalize(B * normal.x + N * normal.y + T * normal.z);

        mat4 skinMat = evalSkinMatrix(aInstSkin);
        vec4 wp = modelMatrix * (skinMat * vec4(restVertex, 1.0));
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * (mat3(skinMat) * restNorm));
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

        if (vVariant < 0.5) {
          // Filigrana de Cromo / Prata Líquida para a Luva das Mãos e Coroa
          float band = smoothstep(-0.22, 0.55, sin(R.y * 8.0 + R.x * 3.5));
          vec3 col = mix(vec3(0.08, 0.11, 0.16), vec3(0.94, 0.97, 1.0), band);
          col += vec3(0.45, 0.92, 1.0) * pow(1.0 - max(dot(N, V), 0.0), 2.8) * 0.55;
          gl_FragColor = vec4(col, 1.0);
        } else {
          // Ramos Botânicos Sálvia & Broto Dourado para o Torso
          vec3 L = normalize(vec3(0.6, 0.75, 0.5));
          float diff = max(dot(N, L), 0.0) * 0.75 + 0.28;
          vec3 stem = mix(vec3(0.22, 0.44, 0.32), vec3(0.88, 0.64, 0.46), smoothstep(0.65, 1.0, vAlong));
          gl_FragColor = vec4(stem * diff, 1.0);
        }
      }
    `,
  });

  // ==========================================================================
  // ESTADO DO RIG, CÂMERAS DE FOCO (TORSO · MÃOS · CABEÇA) E PROGRESSO
  // ==========================================================================
  let bodyMesh = null;
  let rigData = null;
  let instLayers = null;

  const zoneProgress = [0, 0, 0];
  const zoneCompleted = [false, false, false];
  let activeStageIdx = 0;
  let autoAdvanceTimer = null;
  let telemetryTouches = 0;
  let gentleStrokeAccum = 0;
  let strokeSamples = 0;

  // Estado cinemático interpolado dos 9 ossos (rotações Euler locais suaves)
  const currentBoneEulers = Array.from({ length: BONE_COUNT }, () => new THREE.Vector3());
  const targetBoneEulers = Array.from({ length: BONE_COUNT }, () => new THREE.Vector3());
  const boneWorldMatrices = Array.from({ length: BONE_COUNT }, () => new THREE.Matrix4());
  const boneBindInverse = Array.from({ length: BONE_COUNT }, () => new THREE.Matrix4());

  const camRig = {
    pos: new THREE.Vector3(0.18, 0.28, 1.55),
    target: new THREE.Vector3(0.08, 0.24, 0.02),
    goalPos: new THREE.Vector3(0.18, 0.28, 1.55),
    goalTarget: new THREE.Vector3(0.08, 0.24, 0.02),
    fov: 26,
    goalFov: 26,
    orbitOffsetTheta: 0,
    orbitOffsetPhi: 0,
  };

  const tmpQuat = new THREE.Quaternion();
  const tmpEuler = new THREE.Euler();
  const tmpLocalMat = new THREE.Matrix4();
  const tmpScaleOne = new THREE.Vector3(1, 1, 1);
  const tmpVecA = new THREE.Vector3();
  const tmpVecB = new THREE.Vector3();

  function updateBoneMatricesFromEulers(eulers, elapsedSec) {
    if (!rigData) return;
    const { boneRestPivots, boneParents } = rigData;

    // Respiração orgânica sutil no tórax e ombros
    const breath = Math.sin(elapsedSec * 1.45);

    for (let b = 0; b < BONE_COUNT; b++) {
      const pIdx = boneParents[b];
      const restP = boneRestPivots[b];
      const localOffset = pIdx < 0
        ? restP.clone()
        : tmpVecA.subVectors(restP, boneRestPivots[pIdx]);

      let rx = eulers[b].x;
      let ry = eulers[b].y;
      let rz = eulers[b].z;

      if (b === 2) rx += breath * 0.014;
      if (b === 4) rx += Math.sin(elapsedSec * 1.1) * 0.012;
      if (b === 6) rz += breath * 0.012;

      tmpEuler.set(rx, ry, rz, 'YXZ');
      tmpQuat.setFromEuler(tmpEuler);
      tmpLocalMat.compose(localOffset, tmpQuat, tmpScaleOne);

      if (pIdx < 0) {
        boneWorldMatrices[b].copy(tmpLocalMat);
      } else {
        boneWorldMatrices[b].multiplyMatrices(boneWorldMatrices[pIdx], tmpLocalMat);
      }

      boneMatrices[b].multiplyMatrices(boneWorldMatrices[b], boneBindInverse[b]);
    }
  }

  function applyPoseAndCameraForStage(stageIdx) {
    activeStageIdx = clamp(stageIdx, 0, 2);
    camRig.orbitOffsetTheta = 0;
    camRig.orbitOffsetPhi = 0;

    const stCfg = FOCUS_STAGES[activeStageIdx];
    sharedUniforms.uHaloCol.value.set(stCfg.haloCol);
    sharedUniforms.uAccentCol.value.set(stCfg.accentCol);

    for (let b = 0; b < BONE_COUNT; b++) targetBoneEulers[b].set(0, 0, 0);

    if (!rigData) return;
    const { landmarks, H } = rigData;

    if (activeStageIdx === 0) {
      // 01 · TORSO: Contrapposto sereno de editorial de moda
      targetBoneEulers[1].set(-0.02, 0.07, -0.025);  // Cintura
      targetBoneEulers[2].set(-0.03, 0.08, 0.02);    // Tórax aberto
      targetBoneEulers[3].set(0.03, -0.08, 0.03);    // Pescoço
      targetBoneEulers[4].set(0.06, -0.14, 0.04);    // Cabeça serena
      targetBoneEulers[5].set(-0.08, 0.0, 0.06);     // Braço direito relaxado
      targetBoneEulers[6].set(-0.14, 0.0, 0.08);
      targetBoneEulers[7].set(0.04, 0.0, -0.05);
    } else if (activeStageIdx === 1) {
      // 02 · MÃOS: Ergue elegantemente o antebraço e mão direita para a luz frontal
      targetBoneEulers[1].set(0.0, -0.06, 0.015);
      targetBoneEulers[2].set(0.02, -0.10, 0.0);
      targetBoneEulers[3].set(0.08, 0.12, -0.03);
      targetBoneEulers[4].set(0.14, 0.16, -0.04);    // Olhar voltado sutilmente para a mão
      targetBoneEulers[5].set(-0.22, 0.08, 0.11);    // Ombro traz o braço levemente à frente
      targetBoneEulers[6].set(-0.28, 0.14, 0.14);    // Antebraço/mão em destaque
    } else {
      // 03 · CABEÇA: Perfil 3/4 de alta-costura valorizando têmporas, maçã do rosto e coroa
      targetBoneEulers[1].set(-0.02, 0.05, 0.0);
      targetBoneEulers[2].set(-0.04, 0.12, -0.02);
      targetBoneEulers[3].set(-0.03, -0.14, 0.04);
      targetBoneEulers[4].set(-0.05, -0.22, 0.065);
      targetBoneEulers[5].set(-0.05, 0.0, 0.04);
      targetBoneEulers[7].set(-0.04, 0.0, -0.04);
    }

    // Simula imediatamente as matrizes-alvo para posicionar a câmera no milímetro exato do modelo posado
    const previewWorld = Array.from({ length: BONE_COUNT }, () => new THREE.Matrix4());
    const previewSkin = Array.from({ length: BONE_COUNT }, () => new THREE.Matrix4());
    for (let b = 0; b < BONE_COUNT; b++) {
      const pIdx = rigData.boneParents[b];
      const localOff = pIdx < 0
        ? rigData.boneRestPivots[b].clone()
        : tmpVecA.subVectors(rigData.boneRestPivots[b], rigData.boneRestPivots[pIdx]);
      tmpEuler.set(targetBoneEulers[b].x, targetBoneEulers[b].y, targetBoneEulers[b].z, 'YXZ');
      tmpQuat.setFromEuler(tmpEuler);
      tmpLocalMat.compose(localOff, tmpQuat, tmpScaleOne);
      previewWorld[b].copy(pIdx < 0 ? tmpLocalMat : previewWorld[pIdx].clone().multiply(tmpLocalMat));
      previewSkin[b].multiplyMatrices(previewWorld[b], boneBindInverse[b]);
    }

    const gx = rigGroup.position.x;
    const gy = rigGroup.position.y;
    const gz = rigGroup.position.z;

    if (activeStageIdx === 0) {
      const chestPosed = landmarks.chestPivot.clone().applyMatrix4(previewSkin[2]);
      camRig.goalTarget.set(gx + chestPosed.x - 0.06, gy + chestPosed.y + H * 0.01, gz + chestPosed.z);
      camRig.goalPos.set(gx + chestPosed.x + 0.24, gy + chestPosed.y + H * 0.04, gz + chestPosed.z + H * 0.74);
      camRig.goalFov = 26;
    } else if (activeStageIdx === 1) {
      // Zoom macro cravado na mão e pulso posados
      const handPosed = landmarks.handCenterR.clone().applyMatrix4(previewSkin[6]);
      const tipPosed = landmarks.tipR.clone().applyMatrix4(previewSkin[6]);
      const focusPt = handPosed.clone().lerp(tipPosed, 0.18);
      const handSpan = Math.max(0.16, landmarks.gloveReach);
      const dist = clamp(handSpan * 2.15, 0.56, 0.84);

      camRig.goalTarget.set(gx + focusPt.x - 0.035, gy + focusPt.y, gz + focusPt.z);
      camRig.goalPos.set(
        gx + focusPt.x - dist * 0.28,
        gy + focusPt.y + dist * 0.18,
        gz + focusPt.z + dist * 0.94
      );
      camRig.goalFov = 24;
    } else {
      const headPosed = landmarks.headCenter.clone().applyMatrix4(previewSkin[4]);
      const dist = clamp(H * 0.41, 0.64, 0.84);
      camRig.goalTarget.set(gx + headPosed.x - 0.04, gy + headPosed.y - H * 0.008, gz + headPosed.z);
      camRig.goalPos.set(
        gx + headPosed.x + dist * 0.30,
        gy + headPosed.y + dist * 0.06,
        gz + headPosed.z + dist * 0.95
      );
      camRig.goalFov = 24;
    }

    updateHudDOM();
  }

  function mountMannequinGeometry(geo) {
    if (bodyMesh) {
      rigGroup.remove(bodyMesh);
      bodyMesh.geometry?.dispose?.();
    }
    if (instLayers) {
      rigGroup.remove(instLayers.crystals.mesh, instLayers.flowers.mesh, instLayers.tendrils.mesh);
      instLayers.crystals.mesh.geometry.dispose();
      instLayers.flowers.mesh.geometry.dispose();
      instLayers.tendrils.mesh.geometry.dispose();
    }

    rigData = analyzeAndRigMannequin(geo);
    for (let b = 0; b < BONE_COUNT; b++) {
      const p = rigData.boneRestPivots[b];
      boneBindInverse[b].makeTranslation(-p.x, -p.y, -p.z);
    }

    // Sincroniza posições de repouso dos 48 checkpoints no uniform da pele (todos iniciando em 0.0!)
    for (let i = 0; i < TOTAL_CHECKPOINTS; i++) {
      const cp = rigData.checkpoints[i];
      cp.energy = 0;
      paintCheckpointsUniform[i].set(cp.restPos.x, cp.restPos.y, cp.restPos.z, 0.0);
    }

    bodyMesh = new THREE.Mesh(geo, skinMaterial);
    bodyMesh.frustumCulled = false;
    rigGroup.add(bodyMesh);

    instLayers = buildStratifiedZoneInstances(geo, rigData, {
      crystal: crystalMaterial,
      flower: flowerMaterial,
      tendril: tendrilMaterial,
    });

    rigGroup.add(instLayers.tendrils.mesh, instLayers.flowers.mesh, instLayers.crystals.mesh);

    applyPoseAndCameraForStage(activeStageIdx);
    // Na montagem inicial, posiciona câmera e ossos sem salto
    for (let b = 0; b < BONE_COUNT; b++) currentBoneEulers[b].copy(targetBoneEulers[b]);
    camRig.pos.copy(camRig.goalPos);
    camRig.target.copy(camRig.goalTarget);
    camRig.fov = camRig.goalFov;
    camera.fov = camRig.fov;
    camera.updateProjectionMatrix();
    updateBoneMatricesFromEulers(currentBoneEulers, 0);
  }

  // Carrega o modelo externo ./assets/3D_Objects/female_mannequin.fbx
  const fbxLoader = new FBXLoader();
  fbxLoader.load(
    CONCEPT_SENSES_CONFIG.externalFbxUrl,
    (fbxGroup) => {
      if (destroyed) return;
      try {
        const cleanGeo = extractAndNormalizeFBXGeometry(fbxGroup);
        mountMannequinGeometry(cleanGeo);
      } catch (err) {
        console.warn('[OJO Concept 02] Erro ao processar FBX, ativando escultura fallback:', err);
        mountMannequinGeometry(buildFallbackMannequinGeometry());
      }
    },
    undefined,
    (err) => {
      if (destroyed) return;
      console.warn('[OJO Concept 02] Falha ao carregar female_mannequin.fbx, ativando fallback:', err);
      mountMannequinGeometry(buildFallbackMannequinGeometry());
    }
  );

  // Poeira atmosférica sutil de estúdio
  const dustCount = 72;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = 0.35 + Math.random() * 0.85;
    dustPos[i * 3] = Math.cos(a) * rad;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 1.8;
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
      uTime: sharedUniforms.uTime,
      uAccentCol: sharedUniforms.uAccentCol,
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + 0.9 + uTime * (0.025 + aSeed * 0.03), 1.8) - 0.9;
        vAlpha = smoothstep(-0.9, -0.4, p.y) * (1.0 - smoothstep(0.4, 0.9, p.y)) * 0.28;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((7.0 + aSeed * 8.0) / max(0.4, -mv.z), 1.2, 4.5);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uAccentCol;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        gl_FragColor = vec4(uAccentCol, pow(1.0 - d * 2.0, 2.0) * vAlpha);
      }
    `,
  });
  rigGroup.add(new THREE.Points(dustGeo, dustMat));

  // ==========================================================================
  // HUD INTERATIVO COM 3 ETAPAS + CONTADOR DE PROGRESSO + AUTO-ADVANCE
  // ==========================================================================
  const hudWrap = document.createElement('div');
  hudWrap.className = 'aug-hud-wrap';
  container.appendChild(hudWrap);

  function isPt() {
    return (document.documentElement.lang || '').toLowerCase().startsWith('pt');
  }

  function buildHudStructure() {
    const pt = isPt();
    const btnsHtml = FOCUS_STAGES.map(
      (s, i) => `
        <button type="button" class="aug-stage-btn" data-stage-idx="${i}">
          <span>${s.num}</span>
          <span class="aug-stage-name">· ${pt ? s.labelPt : s.labelEn}</span>
          <span class="aug-stage-check" data-check-idx="${i}"></span>
        </button>
      `
    ).join('');

    hudWrap.innerHTML = `
      <div class="aug-hint-caption" id="augHintCaption"></div>
      <div class="aug-hud-bar">
        ${btnsHtml}
        <span class="aug-sep" aria-hidden="true"></span>
        <div class="aug-progress-box">
          <div class="aug-progress-track">
            <div class="aug-progress-fill" id="augProgressFill"></div>
          </div>
          <span class="aug-progress-pct" id="augProgressPct">0%</span>
        </div>
        <button type="button" class="aug-reset-btn" id="augResetBtn" title="${pt ? 'Limpar pele' : 'Reset skin'}">↺</button>
        <button type="button" class="aug-next-act-btn" id="augNextActBtn">
          <span>${pt ? 'ATO 03 →' : 'ACT 03 →'}</span>
        </button>
      </div>
    `;

    hudWrap.querySelectorAll('.aug-stage-btn').forEach((btn) => {
      btn.addEventListener('pointerenter', () => playSliderHoverSound());
      btn.addEventListener('click', () => {
        audio.unlock();
        playSliderClickSound();
        clearTimeout(autoAdvanceTimer);
        applyPoseAndCameraForStage(Number(btn.dataset.stageIdx) || 0);
      });
    });

    const resetBtn = hudWrap.querySelector('#augResetBtn');
    resetBtn?.addEventListener('pointerenter', () => playSliderHoverSound());
    resetBtn?.addEventListener('click', () => {
      audio.unlock();
      playSliderClickSound();
      resetAllPaintedGrowth();
    });

    const nextActBtn = hudWrap.querySelector('#augNextActBtn');
    nextActBtn?.addEventListener('pointerenter', () => playSliderHoverSound());
    nextActBtn?.addEventListener('click', () => {
      playSliderClickSound();
      bus?.emit?.('ui:navigate', { index: 2 });
    });

    updateHudDOM();
  }

  function updateHudDOM() {
    const pt = isPt();
    const st = FOCUS_STAGES[activeStageIdx];
    const pct = Math.round(zoneProgress[activeStageIdx] * 100);
    const allDone = zoneCompleted[0] && zoneCompleted[1] && zoneCompleted[2];

    hudWrap.style.setProperty('--aug-accent', st.accentCol);

    const hintEl = hudWrap.querySelector('#augHintCaption');
    if (hintEl) {
      if (allDone) {
        hintEl.textContent = pt
          ? '3/3 SENTIDOS DESPERTOS · ESCULTURA COMPLETA'
          : '3/3 SENSES AWAKENED · SCULPTURE COMPLETE';
      } else {
        hintEl.textContent = pt ? st.hintPt : st.hintEn;
      }
    }

    hudWrap.querySelectorAll('.aug-stage-btn').forEach((btn, idx) => {
      btn.classList.toggle('is-active', idx === activeStageIdx);
      btn.classList.toggle('is-done', zoneCompleted[idx]);
      const chk = btn.querySelector(`[data-check-idx="${idx}"]`);
      if (chk) chk.textContent = zoneCompleted[idx] ? '✓' : '';
    });

    const fillEl = hudWrap.querySelector('#augProgressFill');
    const pctEl = hudWrap.querySelector('#augProgressPct');
    if (fillEl) fillEl.style.width = `${pct}%`;
    if (pctEl) pctEl.textContent = `${pct}%`;

    const nextBtn = hudWrap.querySelector('#augNextActBtn');
    nextBtn?.classList.toggle('is-visible', allDone);
  }

  function resetAllPaintedGrowth() {
    clearTimeout(autoAdvanceTimer);
    for (let z = 0; z < 3; z++) {
      zoneProgress[z] = 0;
      zoneCompleted[z] = false;
    }
    if (rigData) {
      for (let i = 0; i < TOTAL_CHECKPOINTS; i++) {
        rigData.checkpoints[i].energy = 0;
        paintCheckpointsUniform[i].w = 0;
      }
    }
    if (instLayers) {
      for (const layer of [instLayers.crystals, instLayers.flowers, instLayers.tendrils]) {
        layer.targetReveal.fill(0);
        layer.aState.fill(0);
        layer.stateAttr.needsUpdate = true;
      }
    }
    applyPoseAndCameraForStage(0);
  }

  buildHudStructure();

  const langObserver = new MutationObserver(() => buildHudStructure());
  langObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  // ==========================================================================
  // RAYCAST SKINNED RÁPIDO POR BUCKET DE OSSO + PINTURA PERSISTENTE
  // ==========================================================================
  const raycaster = new THREE.Raycaster();
  const ndcVec = new THREE.Vector2();
  const rayTriA = new THREE.Vector3();
  const rayTriB = new THREE.Vector3();
  const rayTriC = new THREE.Vector3();
  const rayRestA = new THREE.Vector3();
  const rayRestB = new THREE.Vector3();
  const rayRestC = new THREE.Vector3();
  const rayHitWorld = new THREE.Vector3();
  const rayBary = new THREE.Vector3();
  const boneSphere = new THREE.Sphere();

  function raycastPosedMannequin(outRestPos) {
    if (!bodyMesh || !rigData) return false;
    const posAttr = bodyMesh.geometry.getAttribute('position');
    const { boneTriBuckets, boneRestPivots, aSkin, H } = rigData;

    ndcVec.set(pointerNdcX, pointerNdcY);
    raycaster.setFromCamera(ndcVec, camera);
    const ray = raycaster.ray;

    let closestDist = Infinity;
    let found = false;
    const gx = rigGroup.position.x, gy = rigGroup.position.y, gz = rigGroup.position.z;

    for (let b = 0; b < BONE_COUNT; b++) {
      const bucket = boneTriBuckets[b];
      if (!bucket.length) continue;

      // Bounding sphere rápida do osso posado para descartar 80% da malha
      boneSphere.center.copy(boneRestPivots[b]).applyMatrix4(boneMatrices[b]);
      boneSphere.center.x += gx;
      boneSphere.center.y += gy;
      boneSphere.center.z += gz;
      boneSphere.radius = H * 0.34;
      if (!ray.intersectsSphere(boneSphere)) continue;

      for (let i = 0; i < bucket.length; i += 3) {
        const i0 = bucket[i], i1 = bucket[i + 1], i2 = bucket[i + 2];

        // Transforma os 3 vértices do triângulo pelos seus ossos
        const transformVert = (vi, out) => {
          out.fromBufferAttribute(posAttr, vi);
          const b0 = aSkin[vi * 4], w0 = aSkin[vi * 4 + 1];
          const b1 = aSkin[vi * 4 + 2], w1 = aSkin[vi * 4 + 3];
          tmpVecA.copy(out).applyMatrix4(boneMatrices[b0]).multiplyScalar(w0);
          if (w1 > 0.001) {
            tmpVecB.copy(out).applyMatrix4(boneMatrices[b1]).multiplyScalar(w1);
            tmpVecA.add(tmpVecB);
          }
          out.set(tmpVecA.x + gx, tmpVecA.y + gy, tmpVecA.z + gz);
        };

        transformVert(i0, rayTriA);
        transformVert(i1, rayTriB);
        transformVert(i2, rayTriC);

        const hit = ray.intersectTriangle(rayTriA, rayTriB, rayTriC, true, rayHitWorld);
        if (!hit) continue;

        const dist = ray.origin.distanceTo(rayHitWorld);
        if (dist < closestDist) {
          closestDist = dist;
          THREE.Triangle.getBarycoord(rayHitWorld, rayTriA, rayTriB, rayTriC, rayBary);
          rayRestA.fromBufferAttribute(posAttr, i0);
          rayRestB.fromBufferAttribute(posAttr, i1);
          rayRestC.fromBufferAttribute(posAttr, i2);

          outRestPos
            .set(0, 0, 0)
            .addScaledVector(rayRestA, rayBary.x)
            .addScaledVector(rayRestB, rayBary.y)
            .addScaledVector(rayRestC, rayBary.z);
          found = true;
        }
      }
    }

    return found;
  }

  function paintAtRestPosition(restPt, velocityNorm) {
    if (!rigData || !instLayers) return;

    const stCfg = FOCUS_STAGES[activeStageIdx];
    const brushR = stCfg.brushRadius;
    const brushRSq = brushR * brushR;

    telemetryTouches++;
    strokeSamples++;
    gentleStrokeAccum += 1.0 - clamp(velocityNorm, 0, 1);

    // 1. Revela instâncias (Cristais, Flores e Filigranas) exatamente sob o pincel
    const layers = [instLayers.crystals, instLayers.flowers, instLayers.tendrils];
    for (let l = 0; l < layers.length; l++) {
      const lay = layers[l];
      const coords = lay.restCoords;
      const targets = lay.targetReveal;
      const state = lay.aState;
      const count = lay.count;

      for (let i = 0; i < count; i++) {
        const dx = coords[i * 3] - restPt.x;
        const dy = coords[i * 3 + 1] - restPt.y;
        const dz = coords[i * 3 + 2] - restPt.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq > brushRSq) continue;

        const falloff = 1.0 - Math.sqrt(dSq) / brushR;
        const nextVal = clamp(targets[i] + falloff * 0.62, 0, 1);
        if (nextVal > targets[i]) targets[i] = nextVal;
        // Arrepio tátil imediato mesmo em cristais/flores já abertos
        state[i * 2 + 1] = Math.max(state[i * 2 + 1], falloff * 0.95);
      }
    }

    // 2. Atualiza os Checkpoints de Progresso e Pele Subdérmica
    const cps = rigData.checkpoints;
    const cpRadius = brushR * 1.28;
    let activeZoneChanged = false;

    for (let i = 0; i < TOTAL_CHECKPOINTS; i++) {
      const cp = cps[i];
      const d = cp.restPos.distanceTo(restPt);
      if (d < cpRadius) {
        const gain = (1.0 - d / cpRadius) * 0.52;
        const prev = cp.energy;
        cp.energy = clamp(prev + gain, 0, 1);
        paintCheckpointsUniform[i].w = cp.energy;
        if (cp.zone === activeStageIdx && cp.energy > prev + 0.002) {
          activeZoneChanged = true;
        }
      }
    }

    // Recalcula progresso das 3 áreas
    for (let z = 0; z < 3; z++) {
      let sum = 0;
      const base = z * CHECKPOINTS_PER_ZONE;
      for (let j = 0; j < CHECKPOINTS_PER_ZONE; j++) {
        sum += cps[base + j].energy;
      }
      const raw = sum / CHECKPOINTS_PER_ZONE;
      zoneProgress[z] = clamp(raw / CONCEPT_SENSES_CONFIG.completionThreshold, 0, 1);
    }

    audio.playBrushGrain(activeStageIdx, zoneProgress[activeStageIdx]);

    if (activeZoneChanged) {
      updateHudDOM();
    }

    // 3. Verifica conclusão de 100% da área atual e pula automaticamente para a próxima câmera!
    if (!zoneCompleted[activeStageIdx] && zoneProgress[activeStageIdx] >= 0.999) {
      zoneCompleted[activeStageIdx] = true;
      zoneProgress[activeStageIdx] = 1.0;
      audio.playStageCompleteChord();
      updateHudDOM();

      // Alimenta telemetria emocional para o Cristal de Memória final
      if (typeof telemetry?.updateMetrics === 'function') {
        telemetry.updateMetrics({
          conceptTouches: telemetryTouches,
          conceptGentleRatio: strokeSamples > 0 ? gentleStrokeAccum / strokeSamples : 0.6,
        });
      }

      // Encontra a próxima área ainda não concluída (Torso -> Mãos -> Cabeça)
      let nextIncomplete = -1;
      for (let step = 1; step <= 3; step++) {
        const cand = (activeStageIdx + step) % 3;
        if (!zoneCompleted[cand]) {
          nextIncomplete = cand;
          break;
        }
      }

      if (nextIncomplete >= 0) {
        clearTimeout(autoAdvanceTimer);
        autoAdvanceTimer = setTimeout(() => {
          if (!destroyed) {
            playSliderClickSound();
            applyPoseAndCameraForStage(nextIncomplete);
          }
        }, CONCEPT_SENSES_CONFIG.autoAdvanceDelayMs);
      }
    }
  }

  // ==========================================================================
  // EVENTOS DE MOUSE / ÓRBITA SUAVE & TRANSIÇÕES DE PALCO
  // ==========================================================================
  let pointerNdcX = 0;
  let pointerNdcY = 0;
  let pointerDirty = false;
  let pointerSpeed = 0;
  let isDraggingOrbit = false;
  let lastDragX = 0;
  let lastDragY = 0;
  let managerActive = false;
  let transitioningIn = false;

  const offTransStart = bus?.on?.('transition:start', ({ from, to } = {}) => {
    transitioningIn =
      to?.id === 'concept' || to?.index === 1 || from?.id === 'concept' || from?.index === 1;
  });

  const offStageActive = bus?.on?.('stage:active', ({ index, id } = {}) => {
    transitioningIn = false;
    managerActive = index === 1 || id === 'concept';
  });

  function isStageVisible() {
    if (transitioningIn || managerActive) return true;
    if (
      !document.body.classList.contains('is-experience-route') &&
      !document.body.classList.contains('is-route-transitioning')
    ) {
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
        '.aug-hud-wrap, .ojo-editorial, .ojo-case-card, .ojo-scrollbar, #global-header-slot'
      )
    );
  }

  const onPointerDown = (e) => {
    if (!isStageInteractive() || isOverUiOverlay(e.target)) return;
    audio.unlock();
    isDraggingOrbit = true;
    lastDragX = e.clientX;
    lastDragY = e.clientY;
    document.body.style.cursor = 'grabbing';
  };

  const onPointerMove = (e) => {
    if (!isStageInteractive()) return;
    audio.unlock();

    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    pointerSpeed = clamp(Math.hypot(nx - pointerNdcX, ny - pointerNdcY) * 16.0, 0, 1);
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
      camRig.orbitOffsetTheta = clamp(camRig.orbitOffsetTheta - dx * 0.0055, -2.4, 2.4);
      camRig.orbitOffsetPhi = clamp(camRig.orbitOffsetPhi - dy * 0.0038, -0.55, 0.55);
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

  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  window.addEventListener('pointercancel', onPointerUp, { passive: true });
  window.addEventListener('resize', onResize);

  // ==========================================================================
  // LOOP DE ANIMAÇÃO (60 FPS + SPRING INSTANCES + AUTO-TIERING GPU)
  // ==========================================================================
  let destroyed = false;
  let lowPowerTier = false;
  let fpsSampleCount = 0;
  let fpsAccumDt = 0;
  let lastTimeMs = performance.now();
  const hitRestPoint = new THREE.Vector3();
  const camOffsetVec = new THREE.Vector3();
  const sphericalTmp = new THREE.Spherical();

  function stepScene(nowMs, forceWarmupFrame = false) {
    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - lastTimeMs) * 0.001));
    lastTimeMs = nowMs;

    if (!forceWarmupFrame && !isStageVisible()) return;

    if (!forceWarmupFrame && !lowPowerTier && fpsSampleCount < 90) {
      fpsAccumDt += rawDt;
      fpsSampleCount++;
      if (fpsSampleCount === 90 && 90 / fpsAccumDt < 42) {
        lowPowerTier = true;
        renderer.setPixelRatio?.(1.0);
      }
    }

    sharedUniforms.uTime.value += rawDt;
    const elapsed = sharedUniforms.uTime.value;
    const poseDamp = 1.0 - Math.exp(-rawDt * 4.8);
    const camDamp = 1.0 - Math.exp(-rawDt * 5.2);

    // 1. Interpola suavemente o Rig de 9 Ossos conforme a câmera muda de área
    if (rigData) {
      for (let b = 0; b < BONE_COUNT; b++) {
        currentBoneEulers[b].lerp(targetBoneEulers[b], poseDamp);
      }
      updateBoneMatricesFromEulers(currentBoneEulers, elapsed);
    }

    // 2. Interpola Câmera Editorial + Órbita e Micro-Paralaxe
    camRig.pos.lerp(camRig.goalPos, camDamp);
    camRig.target.lerp(camRig.goalTarget, camDamp);
    camRig.fov += (camRig.goalFov - camRig.fov) * camDamp;
    if (Math.abs(camera.fov - camRig.fov) > 0.02) {
      camera.fov = camRig.fov;
      camera.updateProjectionMatrix();
    }

    camOffsetVec.subVectors(camRig.pos, camRig.target);
    sphericalTmp.setFromVector3(camOffsetVec);
    sphericalTmp.theta += camRig.orbitOffsetTheta + pointerNdcX * 0.032;
    sphericalTmp.phi = clamp(
      sphericalTmp.phi + camRig.orbitOffsetPhi - pointerNdcY * 0.022,
      0.35,
      2.65
    );
    camOffsetVec.setFromSpherical(sphericalTmp);

    camera.position.copy(camRig.target).add(camOffsetVec);
    camera.up.set(0, 1, 0);
    camera.lookAt(camRig.target);

    // 3. Raycast Tátil (SOMENTE quando o usuário move o mouse — zero disparo automático!)
    if (!forceWarmupFrame && pointerDirty && rigData) {
      pointerDirty = false;
      if (raycastPosedMannequin(hitRestPoint)) {
        sharedUniforms.uLiveCursor.value.set(hitRestPoint.x, hitRestPoint.y, hitRestPoint.z, 1.0);
        paintAtRestPosition(hitRestPoint, pointerSpeed);
      }
    }

    // Decai o brilho instantâneo sob a ponta do cursor mantendo toda a pintura acumulada intacta
    sharedUniforms.uLiveCursor.value.w *= Math.exp(-rawDt * 7.5);

    // 4. Anima o desabrochar suave das instâncias reveladas (apenas as que estão crescendo/vibrando)
    if (instLayers) {
      const growLerp = 1.0 - Math.exp(-rawDt * 7.2);
      const shimmerDecay = Math.exp(-rawDt * 5.5);

      for (const lay of [instLayers.crystals, instLayers.flowers, instLayers.tendrils]) {
        const targets = lay.targetReveal;
        const state = lay.aState;
        const n = lay.count;
        let dirty = false;

        for (let i = 0; i < n; i++) {
          const tgt = targets[i];
          const cur = state[i * 2];
          const shim = state[i * 2 + 1];

          if (tgt - cur > 0.001) {
            state[i * 2] = cur + (tgt - cur) * growLerp;
            dirty = true;
          } else if (tgt > 0 && cur !== tgt) {
            state[i * 2] = tgt;
            dirty = true;
          }

          if (shim > 0.002) {
            state[i * 2 + 1] = shim * shimmerDecay;
            dirty = true;
          } else if (shim > 0) {
            state[i * 2 + 1] = 0;
            dirty = true;
          }
        }

        if (dirty) lay.stateAttr.needsUpdate = true;
      }
    }

    // Registra tempo ativo na telemetria para o Cristal Final
    if (!forceWarmupFrame && container.classList.contains('is-active')) {
      telemetry?.addStageTime?.('concept', rawDt);
    }

    renderer.render(scene, camera);
  }

  function animate(nowMs) {
    if (destroyed) return;
    requestAnimationFrame(animate);
    stepScene(nowMs, false);
  }

  stepScene(performance.now(), true);
  requestAnimationFrame(animate);

  mountedController = {
    id: 'concept',
    index: 1,
    scene,
    camera,
    renderer,
    canvas: renderer.domElement,
    domElement: renderer.domElement,
    setFocusStage: applyPoseAndCameraForStage,
    resetGrowth: resetAllPaintedGrowth,
    resize: onResize,
    onResize,
    update: () => stepScene(performance.now(), true),
    render: () => renderer.render(scene, camera),
    setActive(active) {
      managerActive = Boolean(active);
      if (managerActive) stepScene(performance.now(), true);
    },
    activate() {
      managerActive = true;
      stepScene(performance.now(), true);
    },
    deactivate() {
      managerActive = false;
    },
    onEnter() {
      managerActive = true;
      stepScene(performance.now(), true);
    },
    onLeave() {
      managerActive = false;
    },
    enter() {
      this.onEnter();
    },
    leave() {
      this.onLeave();
    },
    resume() {
      managerActive = true;
    },
    pause() {
      managerActive = false;
    },
    start() {
      managerActive = true;
    },
    stop() {
      managerActive = false;
    },
    destroy() {
      destroyed = true;
      clearTimeout(autoAdvanceTimer);
      offTransStart?.();
      offStageActive?.();
      langObserver.disconnect();
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', onResize);
      hudWrap.remove();
      mountedController = null;
    },
    dispose() {
      this.destroy();
    },
    cleanup() {
      this.destroy();
    },
  };

  return mountedController;
}

// ============================================================================
// CONTRATO UNIVERSAL DE EXPORTAÇÃO PARA O EXPERIENCE MANAGER (bundle.factory)
// ============================================================================
export const factory = initConceptSection;

const conceptStageBundle = {
  id: 'concept',
  index: 1,
  factory: initConceptSection,
  init: initConceptSection,
  mount: initConceptSection,
  create: initConceptSection,
  render: initConceptSection,
};

export {
  conceptStageBundle as bundle,
  initConceptSection as initConcept,
  initConceptSection as mountConceptSection,
  initConceptSection as mountConcept,
  initConceptSection as createConceptSection,
  initConceptSection as createConcept,
  initConceptSection as renderConceptSection,
  initConceptSection as renderConcept,
  initConceptSection as setupConceptSection,
  initConceptSection as setupConcept,
  initConceptSection as initStage,
  initConceptSection as mountStage,
  initConceptSection as createStage,
  initConceptSection as mount,
  initConceptSection as init,
};

export default conceptStageBundle;
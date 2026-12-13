import * as THREE from 'three';
import { createCharacterInstance } from '../core/characterAsset.js';
import { eventBus as globalEventBus } from '../core/eventBus.js';
import { telemetry } from '../core/telemetry.js';
import { playSliderHoverSound, playSliderClickSound } from '../ui/uiAudio.js';

/**
 * CAPÍTULO 02 · AUGMENTED SENSES
 * Descoberta tátil guiada em 3 atos (Torso -> Mãos -> Cabeça) sobre Character.fbx
 * usando o esqueleto real (SkinnedMesh), texturas PBR externas de CharacterTexture/
 * e crescimento orgânico/mineral acoplado diretamente aos ossos da personagem.
 */
export const CONCEPT_SENSES_CONFIG = {
  autoAdvanceDelayMs: 680,
  completionThreshold: 0.72,
  tactileAudioEnabled: true,
  tactileAudioGain: 0.024,
};

const CHECKPOINTS_PER_ZONE = 16;

// Paletas minerais alinhadas às famílias do Capítulo 07 (crystalToken.js)
const ZONE_MINERAL_PALETTES = [
  // 0 · Torso: Prasiolita Sálvia & Âmbar com inclusões douradas
  {
    deep: new THREE.Color('#1b2c1d'),
    body: new THREE.Color('#6e8c63'),
    core: new THREE.Color('#ffcf70'),
    edge: new THREE.Color('#e9f5d0'),
    rim: new THREE.Color('#dbeafe'),
    pyrite: new THREE.Color('#f5b935'),
  },
  // 1 · Mãos (Luva de Cristal): Safira Glacial & Ciano Elétrico
  {
    deep: new THREE.Color('#09245a'),
    body: new THREE.Color('#1f74e8'),
    core: new THREE.Color('#28f7ff'),
    edge: new THREE.Color('#c8f9ff'),
    rim: new THREE.Color('#e2e8f0'),
    pyrite: new THREE.Color('#99f6e4'),
  },
  // 2 · Cabeça (Coroa): Ametista Imperial & Opala Lunar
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
    brushRadius: 0.195,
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
    brushRadius: 0.092,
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
    brushRadius: 0.105,
  },
];

// Mapeamento das submalhas do Character.fbx aos ossos que as controlam
const ZONE_PART_BINDINGS = [
  // Zona 0 · Torso
  { zone: 0, meshName: 'Torso', boneName: 'Spine_2', weight: 1.0 },
  { zone: 0, meshName: 'Abdomen', boneName: 'Spine_1', weight: 0.85 },
  // Zona 1 · Mãos
  { zone: 1, meshName: 'Hand_R', boneName: 'R_Wrist', weight: 1.8 },
  { zone: 1, meshName: 'Hand_L', boneName: 'L_Wrist', weight: 0.7 },
  // Zona 2 · Cabeça
  { zone: 2, meshName: 'Head_2', boneName: 'Head', weight: 1.4 },
  { zone: 2, meshName: 'Neck_2', boneName: 'Neck', weight: 0.65 },
];

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

// Evita o aviso WAI-ARIA do Chrome quando #ojoScrollGuide recebe aria-hidden="true" com botão focado
let ariaFocusGuardInstalled = false;
function installAriaHiddenFocusGuard() {
  if (ariaFocusGuardInstalled || typeof document === 'undefined') return;
  ariaFocusGuardInstalled = true;

  const blurIfHidden = (el) => {
    if (!el || el.getAttribute?.('aria-hidden') !== 'true') return;
    const active = document.activeElement;
    if (active && active !== document.body && el.contains(active)) {
      active.blur?.();
    }
  };

  const obs = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'attributes' && m.attributeName === 'aria-hidden') {
        blurIfHidden(m.target);
      }
    }
  });

  const uiRoot = document.getElementById('ui-root') || document.body;
  obs.observe(uiRoot, { attributes: true, subtree: true, attributeFilter: ['aria-hidden'] });

  document.addEventListener(
    'click',
    (e) => {
      const guideBtn = e.target?.closest?.('#ojoScrollGuideBtn');
      if (guideBtn) guideBtn.blur?.();
    },
    true
  );
}
installAriaHiddenFocusGuard();

// ============================================================================
// AMBIENTE DE ILUMINAÇÃO DE ESTÚDIO PARA MATERIAIS PBR (CharacterTexture/)
// ============================================================================
function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b0e16);

  const planeGeo = new THREE.PlaneGeometry(1, 1);

  const keyBox = new THREE.Mesh(
    planeGeo,
    new THREE.MeshBasicMaterial({ color: 0xfff5e8, side: THREE.DoubleSide })
  );
  keyBox.position.set(5, 6, 5);
  keyBox.lookAt(0, 0, 0);
  keyBox.scale.set(8, 8, 1);
  envScene.add(keyBox);

  const coolRim = new THREE.Mesh(
    planeGeo,
    new THREE.MeshBasicMaterial({ color: 0x8fd3ff, side: THREE.DoubleSide })
  );
  coolRim.position.set(-6, 3, -4);
  coolRim.lookAt(0, 0, 0);
  coolRim.scale.set(6, 10, 1);
  envScene.add(coolRim);

  const warmRim = new THREE.Mesh(
    planeGeo,
    new THREE.MeshBasicMaterial({ color: 0xf4c49c, side: THREE.DoubleSide })
  );
  warmRim.position.set(4, -2, -5);
  warmRim.lookAt(0, 0, 0);
  warmRim.scale.set(6, 8, 1);
  envScene.add(warmRim);

  const envRT = pmrem.fromScene(envScene, 0.04);
  planeGeo.dispose();
  keyBox.material.dispose();
  coolRim.material.dispose();
  warmRim.material.dispose();
  pmrem.dispose();

  return envRT;
}

// ============================================================================
// GEOMETRIAS DOS CRISTAIS, ROSETAS FLORAIS E FILIGRANAS
// ============================================================================
function buildChiseledShardGeometry() {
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
  const optics = [];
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
  const pos = [];
  const uvs = [];
  const petalMeta = [];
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
// AMOSTRAGEM NAS SUBMALHAS DO CHARACTER.FBX ACOPLADA AOS OSSOS REAIS
// ============================================================================
function buildBoneAttachedZoneLayers(character, materials) {
  character.root.updateMatrixWorld(true);

  const pA = new THREE.Vector3(), pB = new THREE.Vector3(), pC = new THREE.Vector3();
  const nA = new THREE.Vector3(), nB = new THREE.Vector3(), nC = new THREE.Vector3();
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), cr = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const altVec = new THREE.Vector3(1, 0, 0);

  // Prepara tabela de triângulos ponderados por zona
  const zoneSamplers = [
    { entries: [], cdf: [], total: 0 },
    { entries: [], cdf: [], total: 0 },
    { entries: [], cdf: [], total: 0 },
  ];

  // Determina a frente (+Z ou -Z) no mundo para filtrar rosto/peito na geração de checkpoints
  const rootBox = new THREE.Box3().setFromObject(character.root);
  const rootCenter = new THREE.Vector3();
  rootBox.getCenter(rootCenter);

  const checkpoints = [];
  const candidatePoints = [[], [], []];

  ZONE_PART_BINDINGS.forEach((bind) => {
    const mesh = character.parts[bind.meshName];
    const bone = character.bones[bind.boneName] || character.rigRoot;
    if (!mesh || !mesh.geometry) return;

    const geo = mesh.geometry;
    const posAttr = geo.getAttribute('position');
    const normAttr = geo.getAttribute('normal');
    const idxAttr = geo.getIndex();
    if (!posAttr || !normAttr) return;

    const sampler = zoneSamplers[bind.zone];
    const triCount = idxAttr ? idxAttr.count / 3 : Math.floor(posAttr.count / 3);

    const invBoneRot = new THREE.Matrix4().extractRotation(bone.matrixWorld).invert();
    const boneScale = bone.getWorldScale(new THREE.Vector3()).x || 1;

    for (let t = 0; t < triCount; t++) {
      const i0 = idxAttr ? idxAttr.getX(t * 3) : t * 3;
      const i1 = idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2;

      pA.fromBufferAttribute(posAttr, i0).applyMatrix4(mesh.matrixWorld);
      pB.fromBufferAttribute(posAttr, i1).applyMatrix4(mesh.matrixWorld);
      pC.fromBufferAttribute(posAttr, i2).applyMatrix4(mesh.matrixWorld);

      v1.subVectors(pB, pA);
      v2.subVectors(pC, pA);
      const area = cr.crossVectors(v1, v2).length() * 0.5;
      if (area < 1e-9) continue;

      nA.fromBufferAttribute(normAttr, i0).transformDirection(mesh.matrixWorld);
      nB.fromBufferAttribute(normAttr, i1).transformDirection(mesh.matrixWorld);
      nC.fromBufferAttribute(normAttr, i2).transformDirection(mesh.matrixWorld);

      const cx = (pA.x + pB.x + pC.x) / 3;
      const cy = (pA.y + pB.y + pC.y) / 3;
      const cz = (pA.z + pB.z + pC.z) / 3;
      const nz = (nA.z + nB.z + nC.z) / 3;

      const weight = area * bind.weight;
      sampler.entries.push({
        bone,
        boneScale,
        invBoneRot,
        pA: pA.clone(),
        pB: pB.clone(),
        pC: pC.clone(),
        nA: nA.clone().normalize(),
        nB: nB.clone().normalize(),
        nC: nC.clone().normalize(),
      });
      sampler.total += weight;
      sampler.cdf.push(sampler.total);

      // Candidatos de checkpoints para progresso de pintura
      if (bind.zone === 0 && nz > 0.35) {
        candidatePoints[0].push({ bone, boneScale, worldPt: new THREE.Vector3(cx, cy, cz) });
      } else if (bind.zone === 1 && bind.meshName === 'Hand_R') {
        candidatePoints[1].push({ bone, boneScale, worldPt: new THREE.Vector3(cx, cy, cz) });
      } else if (bind.zone === 2 && nz > 0.15) {
        candidatePoints[2].push({ bone, boneScale, worldPt: new THREE.Vector3(cx, cy, cz) });
      }
    }
  });

  // Distribui 16 checkpoints uniformemente em cada uma das 3 zonas
  for (let z = 0; z < 3; z++) {
    const pool = candidatePoints[z];
    const picked = [];
    if (pool.length > 0) {
      picked.push(pool[0]);
      while (picked.length < CHECKPOINTS_PER_ZONE) {
        let best = pool[0];
        let bestDist = -1;
        const step = Math.max(1, Math.floor(pool.length / 180));
        for (let k = 0; k < pool.length; k += step) {
          const cand = pool[k];
          let minD = Infinity;
          for (let j = 0; j < picked.length; j++) {
            const d = cand.worldPt.distanceToSquared(picked[j].worldPt);
            if (d < minD) minD = d;
          }
          if (minD > bestDist) {
            bestDist = minD;
            best = cand;
          }
        }
        picked.push(best);
      }
    } else {
      const fallbackBone =
        z === 0
          ? character.bones['Spine_2']
          : z === 1
            ? character.bones['R_Wrist']
            : character.bones['Head'];
      const b = fallbackBone || character.rigRoot;
      const bScale = b.getWorldScale(new THREE.Vector3()).x || 1;
      for (let j = 0; j < CHECKPOINTS_PER_ZONE; j++) {
        picked.push({ bone: b, boneScale: bScale, worldPt: rootCenter.clone() });
      }
    }

    for (let j = 0; j < CHECKPOINTS_PER_ZONE; j++) {
      const item = picked[j];
      checkpoints.push({
        zone: z,
        bone: item.bone,
        boneScale: item.boneScale,
        boneLocalPos: item.bone.worldToLocal(item.worldPt.clone()),
        energy: 0,
      });
    }
  }

  // Agrupa specs de instâncias por osso para anexar cada InstancedMesh diretamente ao osso
  const boneBuckets = new Map();
  function getBoneBucket(bone, boneScale) {
    if (!boneBuckets.has(bone)) {
      boneBuckets.set(bone, {
        bone,
        boneScale,
        crystals: [],
        flowers: [],
        tendrils: [],
      });
    }
    return boneBuckets.get(bone);
  }

  function samplePointInZone(zoneIdx, outBonePos, outBoneNorm, outBoneTan) {
    const sampler = zoneSamplers[zoneIdx];
    if (!sampler.cdf.length || sampler.total <= 0) return null;

    const r = Math.random() * sampler.total;
    let lo = 0, hi = sampler.cdf.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sampler.cdf[mid] < r) lo = mid + 1;
      else hi = mid;
    }

    const tri = sampler.entries[lo];
    let u = Math.random(), v = Math.random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v;

    const wp = new THREE.Vector3(
      tri.pA.x * w + tri.pB.x * u + tri.pC.x * v,
      tri.pA.y * w + tri.pB.y * u + tri.pC.y * v,
      tri.pA.z * w + tri.pB.z * u + tri.pC.z * v
    );
    const wn = new THREE.Vector3(
      tri.nA.x * w + tri.nB.x * u + tri.nC.x * v,
      tri.nA.y * w + tri.nB.y * u + tri.nC.y * v,
      tri.nA.z * w + tri.nB.z * u + tri.nC.z * v
    ).normalize();

    const ref = Math.abs(wn.y) > 0.9 ? altVec : upVec;
    const wt = new THREE.Vector3().crossVectors(ref, wn).normalize();
    const wb = new THREE.Vector3().crossVectors(wn, wt).normalize();
    const ang = Math.random() * Math.PI * 2;
    wt.multiplyScalar(Math.cos(ang) * 0.6).addScaledVector(wb, Math.sin(ang) * 0.8 + 0.3).normalize();

    outBonePos.copy(tri.bone.worldToLocal(wp));
    outBoneNorm.copy(wn).applyMatrix4(tri.invBoneRot).normalize();
    outBoneTan.copy(wt).applyMatrix4(tri.invBoneRot).normalize();

    return { bone: tri.bone, boneScale: tri.boneScale };
  }

  const bPos = new THREE.Vector3();
  const bNorm = new THREE.Vector3();
  const bTan = new THREE.Vector3();
  const bBitan = new THREE.Vector3();

  // Cristais por zona (convertendo escala de metros para a escala local do osso)
  const addCrystals = (zoneIdx, clusters, perCluster, minScMeters, maxScMeters, sweepAmt) => {
    for (let c = 0; c < clusters; c++) {
      const hit = samplePointInZone(zoneIdx, bPos, bNorm, bTan);
      if (!hit) continue;
      const bucket = getBoneBucket(hit.bone, hit.boneScale);
      const invScale = 1 / hit.boneScale;
      bBitan.crossVectors(bNorm, bTan).normalize();

      for (let s = 0; s < perCluster; s++) {
        const isMain = s === 0;
        const ang = (s / perCluster) * Math.PI * 2 + Math.random() * 0.5;
        const spreadLocal = (isMain ? 0 : 0.005 + Math.random() * 0.011) * invScale;

        const px = bPos.x + (bTan.x * Math.cos(ang) + bBitan.x * Math.sin(ang)) * spreadLocal;
        const py = bPos.y + (bTan.y * Math.cos(ang) + bBitan.y * Math.sin(ang)) * spreadLocal;
        const pz = bPos.z + (bTan.z * Math.cos(ang) + bBitan.z * Math.sin(ang)) * spreadLocal;

        const splay = isMain ? 0.08 : 0.34 + Math.random() * 0.28;
        const nx = bNorm.x + (bTan.x * Math.cos(ang) + bBitan.x * Math.sin(ang)) * splay + bTan.x * sweepAmt;
        const ny = bNorm.y + (bTan.y * Math.cos(ang) + bBitan.y * Math.sin(ang)) * splay + bTan.y * sweepAmt;
        const nz = bNorm.z + (bTan.z * Math.cos(ang) + bBitan.z * Math.sin(ang)) * splay + bTan.z * sweepAmt;
        const nl = Math.hypot(nx, ny, nz) || 1;

        const scMeters = isMain
          ? maxScMeters
          : minScMeters + Math.random() * (maxScMeters - minScMeters) * 0.72;

        bucket.crystals.push({
          px, py, pz,
          nx: nx / nl, ny: ny / nl, nz: nz / nl,
          tx: bTan.x, ty: bTan.y, tz: bTan.z,
          seed: Math.random(),
          scale: scMeters * invScale,
          variant: zoneIdx,
        });
      }
    }
  };

  addCrystals(0, 36, 4, 0.036, 0.078, 0.10);
  addCrystals(1, 180, 3, 0.034, 0.076, 0.65);
  addCrystals(2, 56, 4, 0.028, 0.064, 0.22);

  // Rosetas Florais
  const addFlowers = (zoneIdx, count, minScMeters, maxScMeters) => {
    for (let i = 0; i < count; i++) {
      const hit = samplePointInZone(zoneIdx, bPos, bNorm, bTan);
      if (!hit) continue;
      const bucket = getBoneBucket(hit.bone, hit.boneScale);
      const scMeters = minScMeters + Math.random() * (maxScMeters - minScMeters);
      bucket.flowers.push({
        px: bPos.x, py: bPos.y, pz: bPos.z,
        nx: bNorm.x, ny: bNorm.y, nz: bNorm.z,
        tx: bTan.x, ty: bTan.y, tz: bTan.z,
        seed: Math.random(),
        scale: scMeters / hit.boneScale,
        variant: zoneIdx === 2 ? 0.6 + Math.random() * 0.4 : Math.random() * 0.75,
      });
    }
  };

  addFlowers(0, 360, 0.036, 0.078);
  addFlowers(2, 210, 0.022, 0.046);

  // Filigranas e Ramos
  const addTendrils = (zoneIdx, count, minScMeters, maxScMeters, metallicFlag) => {
    for (let i = 0; i < count; i++) {
      const hit = samplePointInZone(zoneIdx, bPos, bNorm, bTan);
      if (!hit) continue;
      const bucket = getBoneBucket(hit.bone, hit.boneScale);
      const scMeters = minScMeters + Math.random() * (maxScMeters - minScMeters);
      bucket.tendrils.push({
        px: bPos.x, py: bPos.y, pz: bPos.z,
        nx: bNorm.x, ny: bNorm.y, nz: bNorm.z,
        tx: bTan.x, ty: bTan.y, tz: bTan.z,
        seed: Math.random(),
        scale: scMeters / hit.boneScale,
        variant: metallicFlag,
      });
    }
  };

  addTendrils(0, 220, 0.08, 0.15, 0.85);
  addTendrils(1, 220, 0.06, 0.12, 0.15);
  addTendrils(2, 110, 0.05, 0.09, 0.45);

  const shardGeo = buildChiseledShardGeometry();
  const flowerGeo = buildCoutureRosetteFlowerGeometry();
  const tendrilGeo = buildFiligreeTendrilGeometry();

  function buildInstancedForBone(baseGeo, specs, material) {
    const count = specs.length;
    if (!count) return null;

    const instGeo = new THREE.InstancedBufferGeometry();
    instGeo.index = baseGeo.index;
    Object.keys(baseGeo.attributes).forEach((k) => {
      instGeo.setAttribute(k, baseGeo.attributes[k]);
    });

    const aRootPos = new Float32Array(count * 3);
    const aRootNorm = new Float32Array(count * 3);
    const aRootTan = new Float32Array(count * 3);
    const aMeta = new Float32Array(count * 3);
    const aState = new Float32Array(count * 2);

    const localCoords = new Float32Array(count * 3);
    const targetReveal = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const s = specs[i];
      aRootPos[i * 3] = s.px;
      aRootPos[i * 3 + 1] = s.py;
      aRootPos[i * 3 + 2] = s.pz;

      localCoords[i * 3] = s.px;
      localCoords[i * 3 + 1] = s.py;
      localCoords[i * 3 + 2] = s.pz;

      aRootNorm[i * 3] = s.nx;
      aRootNorm[i * 3 + 1] = s.ny;
      aRootNorm[i * 3 + 2] = s.nz;

      aRootTan[i * 3] = s.tx;
      aRootTan[i * 3 + 1] = s.ty;
      aRootTan[i * 3 + 2] = s.tz;

      aMeta[i * 3] = s.seed;
      aMeta[i * 3 + 1] = s.scale;
      aMeta[i * 3 + 2] = s.variant;
    }

    instGeo.setAttribute('aRootPos', new THREE.InstancedBufferAttribute(aRootPos, 3));
    instGeo.setAttribute('aRootNorm', new THREE.InstancedBufferAttribute(aRootNorm, 3));
    instGeo.setAttribute('aRootTan', new THREE.InstancedBufferAttribute(aRootTan, 3));
    instGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(aMeta, 3));

    const stateAttr = new THREE.InstancedBufferAttribute(aState, 2);
    stateAttr.setUsage(THREE.DynamicDrawUsage);
    instGeo.setAttribute('aState', stateAttr);
    instGeo.instanceCount = count;

    const mesh = new THREE.Mesh(instGeo, material);
    mesh.frustumCulled = false;

    return { mesh, count, localCoords, targetReveal, aState, stateAttr };
  }

  const attachedGroups = [];
  const allLayers = [];

  boneBuckets.forEach((bucket) => {
    const group = new THREE.Group();
    const layers = [];

    const cLayer = buildInstancedForBone(shardGeo, bucket.crystals, materials.crystal);
    const fLayer = buildInstancedForBone(flowerGeo, bucket.flowers, materials.flower);
    const tLayer = buildInstancedForBone(tendrilGeo, bucket.tendrils, materials.tendril);

    if (tLayer) { group.add(tLayer.mesh); layers.push(tLayer); allLayers.push(tLayer); }
    if (fLayer) { group.add(fLayer.mesh); layers.push(fLayer); allLayers.push(fLayer); }
    if (cLayer) { group.add(cLayer.mesh); layers.push(cLayer); allLayers.push(cLayer); }

    bucket.bone.add(group);
    attachedGroups.push({
      bone: bucket.bone,
      boneScale: bucket.boneScale,
      group,
      layers,
    });
  });

  shardGeo.dispose();
  flowerGeo.dispose();
  tendrilGeo.dispose();

  return {
    checkpoints,
    attachedGroups,
    allLayers,
    dispose() {
      attachedGroups.forEach(({ bone, group, layers }) => {
        bone.remove(group);
        layers.forEach((l) => l.mesh.geometry.dispose());
      });
    },
  };
}

// ============================================================================
// RUÍDO 3D GLSL COMPARTILHADO PELOS SHADERS DE CRISTAIS E FLORES
// ============================================================================
const GLSL_NOISE_BLOCK = /* glsl */ `
  uniform float uTime;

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
  if (document.getElementById('ojo-aug-senses-v2-style')) return;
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
      color: rgba(243, 240, 234, 0.74);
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

export function createConceptExperience(arg1, arg2) {
  const resolved = resolveMountArgs(arg1, arg2);
  const container = resolved.container;
  const bus = resolved.eventBus || globalEventBus;
  const activeTelemetry = resolved.telemetry || telemetry;
  if (!container) return null;

  injectConceptHudStyles();
  container.querySelectorAll('.aug-hud-wrap').forEach((n) => n.remove());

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
  renderer.toneMappingExposure = 1.12;
  if (renderer.domElement && !renderer.domElement.parentElement) {
    container.appendChild(renderer.domElement);
  }

  const studioEnvRT = createStudioEnvironment(renderer);
  scene.environment = studioEnvRT.texture;

  const audio = createSensoryAudio();

  const sharedUniforms = {
    uTime: { value: 0 },
    uHaloCol: { value: new THREE.Color(FOCUS_STAGES[0].haloCol) },
    uAccentCol: { value: new THREE.Color(FOCUS_STAGES[0].accentCol) },
  };

  // 1. Ciclorama Chiaroscuro de Estúdio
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

  // Iluminação de Estúdio sobre o Character.fbx
  const ambientLight = new THREE.AmbientLight(0xdbe4f5, 0.55);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.3);
  keyLight.position.set(2.4, 2.8, 2.6);
  scene.add(keyLight);

  const coolRimLight = new THREE.DirectionalLight(0x7cc8ff, 1.55);
  coolRimLight.position.set(-2.8, 1.6, -2.0);
  scene.add(coolRimLight);

  const warmRimLight = new THREE.DirectionalLight(0xf3b888, 1.05);
  warmRimLight.position.set(2.0, -1.2, -2.4);
  scene.add(warmRimLight);

  // Ponto de luz tátil que acompanha o cursor sobre a pele da personagem
  const touchCursorLight = new THREE.PointLight(0x9beeff, 0, 0.45, 1.6);
  scene.add(touchCursorLight);

  const rigGroup = new THREE.Group();
  // Como character.root tem anchor: 'feet' (Y=0 nos pés e Y=1.8 no topo),
  // deslocamos rigGroup em -0.9 no Y para manter o centro vertical do corpo em Y=0
  rigGroup.position.set(0.11, -0.9, 0.0);
  scene.add(rigGroup);

  // 2. Shader dos Cristais Lapidados (acoplados diretamente aos ossos)
  const crystalMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uDeepCols: { value: ZONE_MINERAL_PALETTES.map((p) => p.deep) },
      uBodyCols: { value: ZONE_MINERAL_PALETTES.map((p) => p.body) },
      uCoreCols: { value: ZONE_MINERAL_PALETTES.map((p) => p.core) },
      uEdgeCols: { value: ZONE_MINERAL_PALETTES.map((p) => p.edge) },
      uRimCols: { value: ZONE_MINERAL_PALETTES.map((p) => p.rim) },
      uPyriteCols: { value: ZONE_MINERAL_PALETTES.map((p) => p.pyrite) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOptics;
      attribute vec3 aRootPos;
      attribute vec3 aRootNorm;
      attribute vec3 aRootTan;
      attribute vec3 aMeta;
      attribute vec2 aState;

      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      varying vec3 vLocalPos;
      varying vec3 vOptics;
      varying float vVariant;
      varying float vShimmer;

      void main() {
        float g = aState.x;
        float maxScale = aMeta.y;
        if (g <= 0.003 || maxScale <= 0.0001) {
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

        vec3 boneVertex = aRootPos + T2 * p.x + N * p.y + B2 * p.z;
        vec3 boneNorm = normalize(T2 * normal.x + N * normal.y + B2 * normal.z);

        vec4 wp = modelMatrix * vec4(boneVertex, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * boneNorm);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE_BLOCK}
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

        vec3 deepCol   = vVariant < 0.5 ? uDeepCols[0]   : (vVariant < 1.5 ? uDeepCols[1]   : uDeepCols[2]);
        vec3 bodyCol   = vVariant < 0.5 ? uBodyCols[0]   : (vVariant < 1.5 ? uBodyCols[1]   : uBodyCols[2]);
        vec3 coreCol   = vVariant < 0.5 ? uCoreCols[0]   : (vVariant < 1.5 ? uCoreCols[1]   : uCoreCols[2]);
        vec3 edgeCol   = vVariant < 0.5 ? uEdgeCols[0]   : (vVariant < 1.5 ? uEdgeCols[1]   : uEdgeCols[2]);
        vec3 rimCol    = vVariant < 0.5 ? uRimCols[0]    : (vVariant < 1.5 ? uRimCols[1]    : uRimCols[2]);
        vec3 pyriteCol = vVariant < 0.5 ? uPyriteCols[0] : (vVariant < 1.5 ? uPyriteCols[1] : uPyriteCols[2]);
        float pyriteWeight = vVariant < 0.5 ? 0.75 : 0.25;

        float edgeFactor = vOptics.x;
        float stemGlow = vOptics.y;
        float hNorm = vOptics.z;

        float nCoarse = vnoise(vLocalPos * 8.0);
        float striation = sin(hNorm * 95.0 + nCoarse * 8.0) * 0.5 + 0.5;
        vec3 tangCross = cross(N, vec3(0.0, 1.0, 0.1));
        vec3 tang = length(tangCross) > 1e-5 ? normalize(tangCross) : vec3(1.0, 0.0, 0.0);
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

        float rootEnergy = clamp(stemGlow * 1.18 + vShimmer * 0.35, 0.0, 1.35);
        col = mix(col, coreCol, clamp(rootEnergy * 0.64, 0.0, 0.84));
        col += coreCol * (vein * 0.52 + pow(rootEnergy, 2.0) * 0.35);

        float chipped = smoothstep(0.66, 0.99, edgeFactor + (nCoarse - 0.5) * 0.16);
        col += edgeCol * chipped * (0.45 + fresnel * 0.75);
        col += mix(edgeCol, rimCol, 0.5) * fresnel * 0.36;

        float pyriteMask = smoothstep(0.76, 0.90, vnoise(vLocalPos * 20.0)) * stemGlow;
        col = mix(col, pyriteCol * 1.3, clamp(pyriteMask * pyriteWeight, 0.0, 0.8));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  // 3. Shader das Rosetas Florais Multipétalas
  const flowerMaterial = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: sharedUniforms.uTime,
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec4 aPetal;
      attribute vec3 aRootPos;
      attribute vec3 aRootNorm;
      attribute vec3 aRootTan;
      attribute vec3 aMeta;
      attribute vec2 aState;

      varying vec3 vWorldNorm;
      varying vec3 vWorldPos;
      varying vec2 vPetalUv;
      varying float vVariant;
      varying float vBloom;

      void main() {
        float g = aState.x;
        float maxScale = aMeta.y;
        if (g <= 0.003 || maxScale <= 0.0001) {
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

        float petalAzim = aPetal.x + seed * 6.28318;
        vec3 P_dir = T * cos(petalAzim) + B * sin(petalAzim);
        vec3 P_side = -T * sin(petalAzim) + B * cos(petalAzim);

        float openTarget = aPetal.y;
        float breeze = sin(uTime * 2.1 + seed * 14.0 + aPetal.x) * 0.055 * g + aState.y * 0.10;
        float tiltAngle = mix(0.14, openTarget, smoothstep(0.0, 1.0, g)) + breeze;
        float ca = cos(tiltAngle);
        float sa = sin(tiltAngle);

        vec3 lp = position * (maxScale * (0.25 + 0.75 * g));
        vec3 flowerVec = P_side * lp.x + (N * ca + P_dir * sa) * lp.y + (P_dir * ca - N * sa) * lp.z;
        vec3 flowerNorm = normalize(
          P_side * normal.x + (N * ca + P_dir * sa) * normal.y + (P_dir * ca - N * sa) * normal.z
        );

        vec3 boneVertex = aRootPos + flowerVec;
        vec4 wp = modelMatrix * vec4(boneVertex, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * flowerNorm);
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
        col += warmNectar * (1.0 - smoothstep(0.0, 0.35, vPetalUv.y)) * 0.35 * vBloom;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  // 4. Shader dos Ramos Botânicos & Filigrana de Cromo Líquido
  const tendrilMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aRootPos;
      attribute vec3 aRootNorm;
      attribute vec3 aRootTan;
      attribute vec3 aMeta;
      attribute vec2 aState;

      varying vec3 vWorldNorm;
      varying vec3 vWorldPos;
      varying float vVariant;
      varying float vAlong;

      void main() {
        float g = aState.x;
        float maxScale = aMeta.y;
        if (g <= 0.003 || maxScale <= 0.0001) {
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

        vec3 boneVertex = aRootPos + B * p.x + N * p.y + T * p.z;
        vec3 boneNorm = normalize(B * normal.x + N * normal.y + T * normal.z);

        vec4 wp = modelMatrix * vec4(boneVertex, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * boneNorm);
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
          float band = smoothstep(-0.22, 0.55, sin(R.y * 8.0 + R.x * 3.5));
          vec3 col = mix(vec3(0.08, 0.11, 0.16), vec3(0.94, 0.97, 1.0), band);
          col += vec3(0.45, 0.92, 1.0) * pow(1.0 - max(dot(N, V), 0.0), 2.8) * 0.55;
          gl_FragColor = vec4(col, 1.0);
        } else {
          vec3 L = normalize(vec3(0.6, 0.75, 0.5));
          float diff = max(dot(N, L), 0.0) * 0.75 + 0.28;
          vec3 stem = mix(vec3(0.22, 0.44, 0.32), vec3(0.88, 0.64, 0.46), smoothstep(0.65, 1.0, vAlong));
          gl_FragColor = vec4(stem * diff, 1.0);
        }
      }
    `,
  });

  // ==========================================================================
  // ESTADO DA PERSONAGEM (Character.fbx), CÂMERAS DE FOCO E PROGRESSO
  // ==========================================================================
  let character = null;
  let zoneSystem = null;

  const zoneProgress = [0, 0, 0];
  const zoneCompleted = [false, false, false];
  let activeStageIdx = 0;
  let autoAdvanceTimer = null;
  let telemetryTouches = 0;
  let gentleStrokeAccum = 0;
  let strokeSamples = 0;

  // Offsets de rotação Euler aplicados sobre os ossos reais do Character.fbx
  const poseGoals = {
    Spine_1: new THREE.Vector3(),
    Spine_2: new THREE.Vector3(),
    Neck: new THREE.Vector3(),
    Head: new THREE.Vector3(),
    R_Shoulder_Ball: new THREE.Vector3(),
    R_Elbow: new THREE.Vector3(),
    L_Shoulder_Ball: new THREE.Vector3(),
    L_Elbow: new THREE.Vector3(),
  };

  const poseCurrent = {
    Spine_1: new THREE.Vector3(),
    Spine_2: new THREE.Vector3(),
    Neck: new THREE.Vector3(),
    Head: new THREE.Vector3(),
    R_Shoulder_Ball: new THREE.Vector3(),
    R_Elbow: new THREE.Vector3(),
    L_Shoulder_Ball: new THREE.Vector3(),
    L_Elbow: new THREE.Vector3(),
  };

  const camRig = {
    pos: new THREE.Vector3(0.35, 0.45, 1.45),
    target: new THREE.Vector3(0.05, 0.35, 0.0),
    goalPos: new THREE.Vector3(0.35, 0.45, 1.45),
    goalTarget: new THREE.Vector3(0.05, 0.35, 0.0),
    fov: 26,
    goalFov: 26,
    orbitOffsetTheta: 0,
    orbitOffsetPhi: 0,
  };

  function getBoneWorldPos(boneName, fallbackY = 0.3) {
    const bone = character?.bones?.[boneName];
    if (!bone) return new THREE.Vector3(rigGroup.position.x, fallbackY, rigGroup.position.z);
    bone.updateWorldMatrix(true, false);
    return bone.getWorldPosition(new THREE.Vector3());
  }

  function applyPoseAndCameraForStage(stageIdx) {
    activeStageIdx = clamp(stageIdx, 0, 2);
    camRig.orbitOffsetTheta = 0;
    camRig.orbitOffsetPhi = 0;

    const stCfg = FOCUS_STAGES[activeStageIdx];
    sharedUniforms.uHaloCol.value.set(stCfg.haloCol);
    sharedUniforms.uAccentCol.value.set(stCfg.accentCol);
    touchCursorLight.color.set(stCfg.accentCol);

    Object.keys(poseGoals).forEach((k) => poseGoals[k].set(0, 0, 0));

    if (activeStageIdx === 0) {
      // Ato 01: Torso erguido em 3/4 sutil com respiração natural
      poseGoals.Spine_1.set(-0.02, 0.08, -0.02);
      poseGoals.Spine_2.set(-0.03, 0.10, 0.02);
      poseGoals.Neck.set(0.02, -0.08, 0.02);
      poseGoals.Head.set(0.04, -0.14, 0.03);
      poseGoals.R_Shoulder_Ball.set(0.04, 0.0, -0.06);
      poseGoals.R_Elbow.set(-0.12, 0.0, 0.0);
      poseGoals.L_Shoulder_Ball.set(0.04, 0.0, 0.06);
    } else if (activeStageIdx === 1) {
      // Ato 02: Mão direita trazida levemente à frente para revelar a Luva de Cristal
      poseGoals.Spine_1.set(0.0, -0.06, 0.015);
      poseGoals.Spine_2.set(0.02, -0.10, 0.0);
      poseGoals.Neck.set(0.06, 0.10, -0.03);
      poseGoals.Head.set(0.12, 0.16, -0.04);
      poseGoals.R_Shoulder_Ball.set(-0.28, 0.12, -0.10);
      poseGoals.R_Elbow.set(-0.46, 0.14, 0.0);
      poseGoals.L_Shoulder_Ball.set(0.04, 0.0, 0.06);
    } else {
      // Ato 03: Rosto e pescoço inclinados com delicadeza para a Coroa Floral/Ametista
      poseGoals.Spine_1.set(-0.02, 0.05, 0.0);
      poseGoals.Spine_2.set(-0.03, 0.11, -0.02);
      poseGoals.Neck.set(-0.03, -0.12, 0.04);
      poseGoals.Head.set(-0.05, -0.20, 0.06);
      poseGoals.R_Shoulder_Ball.set(0.03, 0.0, -0.05);
      poseGoals.L_Shoulder_Ball.set(0.03, 0.0, 0.05);
    }

    if (character) {
      // Aplica temporariamente a pose alvo para calcular o ponto exato de foco da câmera
      Object.keys(poseGoals).forEach((bName) => {
        const g = poseGoals[bName];
        character.setBoneOffsetEuler(bName, g.x, g.y, g.z);
      });
      character.root.updateMatrixWorld(true);

      if (activeStageIdx === 0) {
        const chestPos = getBoneWorldPos('Spine_2', 0.32);
        camRig.goalTarget.set(chestPos.x - 0.06, chestPos.y + 0.02, chestPos.z);
        camRig.goalPos.set(chestPos.x + 0.24, chestPos.y + 0.08, chestPos.z + 1.32);
        camRig.goalFov = 26;
      } else if (activeStageIdx === 1) {
        const wristPos = getBoneWorldPos('R_Wrist', 0.02);
        const handEndPos = getBoneWorldPos('R_Hand_End', -0.04);
        const focusPt = wristPos.clone().lerp(handEndPos, 0.42);
        camRig.goalTarget.set(focusPt.x - 0.045, focusPt.y, focusPt.z);
        camRig.goalPos.set(focusPt.x - 0.18, focusPt.y + 0.14, focusPt.z + 0.66);
        camRig.goalFov = 24;
      } else {
        const headPos = getBoneWorldPos('Head', 0.72);
        camRig.goalTarget.set(headPos.x - 0.045, headPos.y + 0.03, headPos.z);
        camRig.goalPos.set(headPos.x + 0.22, headPos.y + 0.07, headPos.z + 0.72);
        camRig.goalFov = 24;
      }

      // Restaura a pose interpolada atual para transição suave entre atos
      Object.keys(poseCurrent).forEach((bName) => {
        const c = poseCurrent[bName];
        character.setBoneOffsetEuler(bName, c.x, c.y, c.z);
      });
      character.root.updateMatrixWorld(true);
    }

    updateHudDOM();
  }

  // Poeira atmosférica sutil
  const dustCount = 72;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = 0.35 + Math.random() * 0.85;
    dustPos[i * 3] = Math.cos(a) * rad;
    dustPos[i * 3 + 1] = Math.random() * 1.8;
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
        p.y = mod(p.y + uTime * (0.025 + aSeed * 0.03), 1.8);
        vAlpha = smoothstep(0.0, 0.45, p.y) * (1.0 - smoothstep(1.35, 1.8, p.y)) * 0.28;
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
      hintEl.textContent = allDone
        ? (pt ? '3/3 SENTIDOS DESPERTOS · ESCULTURA COMPLETA' : '3/3 SENSES AWAKENED · SCULPTURE COMPLETE')
        : (pt ? st.hintPt : st.hintEn);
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
    if (zoneSystem) {
      zoneSystem.checkpoints.forEach((cp) => {
        cp.energy = 0;
      });
      zoneSystem.allLayers.forEach((layer) => {
        layer.targetReveal.fill(0);
        layer.aState.fill(0);
        layer.stateAttr.needsUpdate = true;
      });
    }
    applyPoseAndCameraForStage(0);
  }

  buildHudStructure();

  const langObserver = new MutationObserver(() => buildHudStructure());
  langObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  // ==========================================================================
  // RAYCAST NATIVO NO SKINNEDMESH + PINTURA ACOPLADA AOS OSSOS DO CHARACTER.FBX
  // ==========================================================================
  const raycaster = new THREE.Raycaster();
  const ndcVec = new THREE.Vector2();
  const localBrushPt = new THREE.Vector3();

  function paintAtWorldHit(worldHitPoint, velocityNorm) {
    if (!character || !zoneSystem) return;

    const stCfg = FOCUS_STAGES[activeStageIdx];
    const brushMeters = stCfg.brushRadius;

    telemetryTouches++;
    strokeSamples++;
    gentleStrokeAccum += 1.0 - clamp(velocityNorm, 0, 1);

    // Pinta instâncias no espaço local de cada osso
    zoneSystem.attachedGroups.forEach(({ bone, boneScale, layers }) => {
      localBrushPt.copy(worldHitPoint);
      bone.worldToLocal(localBrushPt);

      const brushLocal = brushMeters / (boneScale || 1);
      const brushLocalSq = brushLocal * brushLocal;

      for (let l = 0; l < layers.length; l++) {
        const lay = layers[l];
        const coords = lay.localCoords;
        const targets = lay.targetReveal;
        const state = lay.aState;
        const count = lay.count;

        for (let i = 0; i < count; i++) {
          const dx = coords[i * 3] - localBrushPt.x;
          const dy = coords[i * 3 + 1] - localBrushPt.y;
          const dz = coords[i * 3 + 2] - localBrushPt.z;
          const dSq = dx * dx + dy * dy + dz * dz;
          if (dSq > brushLocalSq) continue;

          const falloff = 1.0 - Math.sqrt(dSq) / brushLocal;
          const nextVal = clamp(targets[i] + falloff * 0.72, 0, 1);
          if (nextVal > targets[i]) targets[i] = nextVal;
          state[i * 2 + 1] = Math.max(state[i * 2 + 1], falloff * 0.95);
        }
      }
    });

    // Atualiza checkpoints de progresso
    let activeZoneChanged = false;
    zoneSystem.checkpoints.forEach((cp) => {
      localBrushPt.copy(worldHitPoint);
      cp.bone.worldToLocal(localBrushPt);
      const cpRadiusLocal = (brushMeters * 1.45) / (cp.boneScale || 1);
      const d = cp.boneLocalPos.distanceTo(localBrushPt);
      if (d < cpRadiusLocal) {
        const gain = (1.0 - d / cpRadiusLocal) * 0.72;
        const prev = cp.energy;
        cp.energy = clamp(prev + gain, 0, 1);
        if (cp.zone === activeStageIdx && cp.energy > prev + 0.002) {
          activeZoneChanged = true;
        }
      }
    });

    for (let z = 0; z < 3; z++) {
      let sum = 0;
      const base = z * CHECKPOINTS_PER_ZONE;
      for (let j = 0; j < CHECKPOINTS_PER_ZONE; j++) {
        sum += zoneSystem.checkpoints[base + j].energy;
      }
      const raw = sum / CHECKPOINTS_PER_ZONE;
      const normProg = clamp(raw / CONCEPT_SENSES_CONFIG.completionThreshold, 0, 1);
      zoneProgress[z] = normProg >= 0.95 ? 1.0 : normProg;
    }

    audio.playBrushGrain(activeStageIdx, zoneProgress[activeStageIdx]);

    if (activeZoneChanged) {
      updateHudDOM();
    }

    if (!zoneCompleted[activeStageIdx] && zoneProgress[activeStageIdx] >= 0.999) {
      zoneCompleted[activeStageIdx] = true;
      zoneProgress[activeStageIdx] = 1.0;
      audio.playStageCompleteChord();
      updateHudDOM();

      if (typeof activeTelemetry?.updateMetrics === 'function') {
        activeTelemetry.updateMetrics({
          conceptTouches: telemetryTouches,
          conceptGentleRatio: strokeSamples > 0 ? gentleStrokeAccum / strokeSamples : 0.6,
        });
      }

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
  // EVENTOS DE MOUSE / ÓRBITA SUAVE & CICLO DE VIDA DO PALCO
  // ==========================================================================
  let pointerNdcX = 0;
  let pointerNdcY = 0;
  let pointerDirty = false;
  let pointerSpeed = 0;
  let isDraggingOrbit = false;
  let lastDragX = 0;
  let lastDragY = 0;
  let running = false;
  let transitioningIn = false;

  const offTransStart = bus?.on?.('transition:start', ({ from, to } = {}) => {
    transitioningIn =
      to?.id === 'concept' || to?.index === 1 || from?.id === 'concept' || from?.index === 1;
    if (transitioningIn) ensureLoopRunning();
  });

  const offStageActive = bus?.on?.('stage:active', ({ index, id } = {}) => {
    transitioningIn = false;
    if (index === 1 || id === 'concept') ensureLoopRunning();
  });

  function isStageVisible() {
    if (running || transitioningIn) return true;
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
      (running || container.classList.contains('is-active'))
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
    pointerNdcX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    pointerNdcY = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    pointerDirty = true;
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
    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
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
  // LOOP DE ANIMAÇÃO (60 FPS + CARREGAMENTO DO CHARACTER.FBX)
  // ==========================================================================
  let destroyed = false;
  let rafScheduled = false;
  let lowPowerTier = false;
  let fpsSampleCount = 0;
  let fpsAccumDt = 0;
  let lastTimeMs = performance.now();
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

    // Animação orgânica dos ossos reais do Character.fbx (respiração + pose de foco)
    if (character) {
      const breath = Math.sin(elapsed * 1.45);
      const microSway = Math.cos(elapsed * 0.72);

      Object.keys(poseGoals).forEach((bName) => {
        poseCurrent[bName].lerp(poseGoals[bName], poseDamp);
        const c = poseCurrent[bName];

        let rx = c.x;
        let ry = c.y;
        let rz = c.z;

        if (bName === 'Spine_1') {
          rx += breath * 0.010;
          ry += microSway * 0.012;
        } else if (bName === 'Spine_2') {
          rx += breath * 0.016;
          ry += microSway * 0.014;
        } else if (bName === 'Head') {
          rx += -breath * 0.008 + Math.sin(elapsed * 0.9) * 0.010;
          ry += -microSway * 0.016;
        } else if (bName === 'R_Shoulder_Ball') {
          rz += -breath * 0.012;
        } else if (bName === 'L_Shoulder_Ball') {
          rz += breath * 0.012;
        }

        character.setBoneOffsetEuler(bName, rx, ry, rz);
      });
    }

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

    if (!forceWarmupFrame && pointerDirty && character) {
      pointerDirty = false;
      ndcVec.set(pointerNdcX, pointerNdcY);
      raycaster.setFromCamera(ndcVec, camera);
      const hits = raycaster.intersectObjects(character.allMeshes, false);
      if (hits.length > 0) {
        const hitPt = hits[0].point;
        touchCursorLight.position.copy(hitPt).addScaledVector(
          camera.position.clone().sub(hitPt).normalize(),
          0.08
        );
        touchCursorLight.intensity = 1.6;
        paintAtWorldHit(hitPt, pointerSpeed);
      }
    }

    touchCursorLight.intensity *= Math.exp(-rawDt * 7.5);

    if (zoneSystem) {
      const growLerp = 1.0 - Math.exp(-rawDt * 7.2);
      const shimmerDecay = Math.exp(-rawDt * 5.5);

      for (let l = 0; l < zoneSystem.allLayers.length; l++) {
        const lay = zoneSystem.allLayers[l];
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

    if (!forceWarmupFrame && running) {
      activeTelemetry?.addStageTime?.('concept', rawDt);
    }

    renderer.render(scene, camera);
  }

  function tickLoop(nowMs) {
    rafScheduled = false;
    if (destroyed) return;
    if (!isStageVisible()) return;
    stepScene(nowMs, false);
    rafScheduled = true;
    requestAnimationFrame(tickLoop);
  }

  function ensureLoopRunning() {
    if (destroyed || rafScheduled) return;
    lastTimeMs = performance.now();
    rafScheduled = true;
    requestAnimationFrame(tickLoop);
  }

  // Instancia a personagem oficial (Character.fbx + texturas PBR externas de CharacterTexture/)
  createCharacterInstance({
    targetHeight: 1.8,
    anchor: 'feet',
  })
    .then((inst) => {
      if (destroyed) {
        inst.dispose();
        return;
      }
      character = inst;
      rigGroup.add(character.root);
      character.root.updateMatrixWorld(true);

      zoneSystem = buildBoneAttachedZoneLayers(character, {
        crystal: crystalMaterial,
        flower: flowerMaterial,
        tendril: tendrilMaterial,
      });

      applyPoseAndCameraForStage(activeStageIdx);
      Object.keys(poseGoals).forEach((bName) => {
        poseCurrent[bName].copy(poseGoals[bName]);
        character.setBoneOffsetEuler(bName, poseCurrent[bName].x, poseCurrent[bName].y, poseCurrent[bName].z);
      });
      camRig.pos.copy(camRig.goalPos);
      camRig.target.copy(camRig.goalTarget);
      camRig.fov = camRig.goalFov;
      camera.fov = camRig.fov;
      camera.updateProjectionMatrix();

      stepScene(performance.now(), true);
    })
    .catch((err) => {
      console.error('[OJO Concept 02] Erro ao carregar Character.fbx:', err);
    });

  onResize();
  stepScene(performance.now(), true);

  return {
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
    resume() {
      running = true;
      onResize();
      ensureLoopRunning();
    },
    pause() {
      running = false;
      transitioningIn = false;
    },
    setActive(active) {
      if (active) this.resume();
      else this.pause();
    },
    activate() {
      this.resume();
    },
    deactivate() {
      this.pause();
    },
    onEnter() {
      this.resume();
    },
    onLeave() {
      this.pause();
    },
    enter() {
      this.resume();
    },
    leave() {
      this.pause();
    },
    start() {
      this.resume();
    },
    stop() {
      this.pause();
    },
    destroy() {
      destroyed = true;
      running = false;
      clearTimeout(autoAdvanceTimer);
      offTransStart?.();
      offStageActive?.();
      langObserver.disconnect();
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', onResize);
      zoneSystem?.dispose();
      character?.dispose();
      studioEnvRT.dispose();
      hudWrap.remove();
    },
    dispose() {
      this.destroy();
    },
    cleanup() {
      this.destroy();
    },
  };
}

// ============================================================================
// CONTRATO COMPLETO DE EXPORTAÇÃO PARA O EXPERIENCE MANAGER
// ============================================================================
export const initConceptSection = createConceptExperience;
export const factory = createConceptExperience;

const conceptStageBundle = {
  id: 'concept',
  index: 1,
  factory: createConceptExperience,
  createConceptExperience,
  init: createConceptExperience,
  mount: createConceptExperience,
  create: createConceptExperience,
  render: createConceptExperience,
};

export {
  conceptStageBundle as bundle,
  createConceptExperience as createConceptSectionExperience,
  createConceptExperience as initConceptExperience,
  createConceptExperience as mountConceptExperience,
  createConceptExperience as renderConceptExperience,
  createConceptExperience as initConcept,
  createConceptExperience as mountConceptSection,
  createConceptExperience as mountConcept,
  createConceptExperience as createConceptSection,
  createConceptExperience as createConcept,
  createConceptExperience as renderConceptSection,
  createConceptExperience as renderConcept,
  createConceptExperience as setupConceptSection,
  createConceptExperience as setupConcept,
  createConceptExperience as buildConceptSection,
  createConceptExperience as buildConcept,
  createConceptExperience as initConceptStage,
  createConceptExperience as mountConceptStage,
  createConceptExperience as createConceptStage,
  createConceptExperience as renderConceptStage,
  createConceptExperience as initConceptScene,
  createConceptExperience as mountConceptScene,
  createConceptExperience as createConceptScene,
  createConceptExperience as renderConceptScene,
  createConceptExperience as initSection,
  createConceptExperience as mountSection,
  createConceptExperience as createSection,
  createConceptExperience as renderSection,
  createConceptExperience as initStage,
  createConceptExperience as mountStage,
  createConceptExperience as createStage,
  createConceptExperience as renderStage,
  createConceptExperience as initScene,
  createConceptExperience as mountScene,
  createConceptExperience as createScene,
  createConceptExperience as initExperience,
  createConceptExperience as mountExperience,
  createConceptExperience as createExperience,
  createConceptExperience as mount,
  createConceptExperience as init,
  createConceptExperience as create,
  createConceptExperience as render,
  createConceptExperience as setup,
};

export default conceptStageBundle;
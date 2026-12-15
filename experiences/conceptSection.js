import { mountStage } from '../core/studioStage.js';
import { enableGrowthShadows, gardenAnchor, shareGarden, updateGardenAnchors } from '../core/journeyGarden.js';
import * as THREE from 'three';
import { createCharacterInstance } from '../core/characterAsset.js';
import { eventBus as globalEventBus } from '../core/eventBus.js';
import { telemetry } from '../core/telemetry.js';
import { ensureAudioContext, experienceOutput, playSliderHoverSound, playSliderClickSound } from '../ui/uiAudio.js';

/**
 * CAPÍTULO 02 — AUGMENTED SENSES
 * Descoberta tátil guiada em 3 atos (Torso -> Mãos -> Cabeça) sobre Character.fbx
 * com rig do personagem, pintura persistente e crescimento de cristais, flores e filigranas.
 */
export const CONCEPT_SENSES_CONFIG = {
  targetHeightMeters: 1.8,
  autoAdvanceDelayMs: 3200,
  completionThreshold: 0.68,
  tactileAudioEnabled: true,
  tactileAudioGain: 0.075,
};

// Paletas minerais alinhadas às famílias do Capítulo 07
const ZONE_MINERAL_PALETTES = [
  // 0: Torso — Topázio dourado com inclusões douradas
  {
    deep: new THREE.Color('#622505'),
    body: new THREE.Color('#ed850f'),
    core: new THREE.Color('#ffc04b'),
    edge: new THREE.Color('#ffedb5'),
    rim: new THREE.Color('#dbeafe'),
    pyrite: new THREE.Color('#f5b935'),
  },
  // 1: Mãos (Luva de Cristal) — Topázio azul
  {
    deep: new THREE.Color('#07396d'),
    body: new THREE.Color('#009cca'),
    core: new THREE.Color('#3bdafa'),
    edge: new THREE.Color('#c8f9ff'),
    rim: new THREE.Color('#e2e8f0'),
    pyrite: new THREE.Color('#99f6e4'),
  },
  // 2: Cabeça (Coroa) — Ametista Imperial & Opala Lunar
  {
    deep: new THREE.Color('#350751'),
    body: new THREE.Color('#9123db'),
    core: new THREE.Color('#cc68ff'),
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
    brushRadius: 0.135,
  },
  {
    index: 1,
    id: 'hands',
    num: '02',
    labelPt: 'MÃOS',
    labelEn: 'HANDS',
    hintPt: 'PINTE A MÃO E O ANTEBRAÇO',
    hintEn: 'PAINT THE HAND AND FOREARM',
    haloCol: '#112542',
    accentCol: '#4de8ff',
    brushRadius: 0.067,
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
    brushRadius: 0.078,
  },
];

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

// Evita aviso WAI-ARIA do Chrome quando #ojoScrollGuide recebe aria-hidden="true" com botão focado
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
// GEOMETRIAS: CRISTAL LAPIDADO, ROSETA FLORAL MULTIPÉTALAS & FILIGRANA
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
    const pA = vList[ia];
    const pB = vList[ib];
    const pC = vList[ic];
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
      const a = ringAt(i, j);
      const b = ringAt(i + 1, j);
      const c = ringAt(i, jn);
      const d = ringAt(i + 1, jn);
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
    for (let r = 0; r < radial; r++) {
      const ang = (r / radial) * Math.PI * 2;
      pos.push(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius * 0.75, cz);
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
// ANÁLISE ANATÔMICA SOBRE CHARACTER.FBX + AMOSTRAGEM ESTRATIFICADA POR ZONA
// ============================================================================
// Todas as medidas, inclusive o pincel, usam metros no espaço de rigGroup.
const focusParts = [
  ['Torso', 'Abdomen'], ['Hand_R', 'LowerArm_R'], ['Head_2'],
  // Secondary colonies are revealed with the wide shot, outside the brush score.
  ['UpperArm_R'], ['UpperLeg_R', 'LowerLeg_R'], ['UpperLeg_L', 'LowerLeg_L'],
];

function floatingPose(character, rig) {
  const delta = new THREE.Quaternion(), angles = new THREE.Euler();
  const invRig = rig.getWorldQuaternion(new THREE.Quaternion()).invert();
  const channels = new Map();
  function sway(name,x,y,z) {
    const bone = character.bones[name];
    let channel = channels.get(name);
    if (!channel) {
      const basis = bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(invRig);
      channel = { rest: bone.quaternion.clone(), basis, inverse: basis.clone().invert() };
      channels.set(name,channel);
    }
    delta.setFromEuler(angles.set(x,y,z,'YXZ'));
    bone.quaternion.copy(channel.rest).multiply(channel.inverse).multiply(delta).multiply(channel.basis);
  }
  return (t,wide) => {
    const inhale = Math.sin(t*1.13), wave = Math.sin(t*.61);
    sway('R_Thigh_Ball',-.055*wave,0,.024*Math.cos(t*.56));
    sway('R_Knee_Down',.055+.045*Math.sin(t*.61-.8),0,0);
    sway('L_Thigh_Ball',.065*Math.sin(t*.61+1.9),0,.032*wave);
    sway('L_Knee_Down',.052*Math.sin(t*.61+1.2),0,0);
    sway('R_Ankle',.04*Math.sin(t*.65-1.1),0,0);
    sway('L_Ankle',.035*Math.cos(t*.65),0,0);
    sway('L_Shoulder_Ball',.045*wave,0,.04*inhale);
    sway('L_Elbow',.052*Math.sin(t*.61-.7),0,.025*wave);
    // Keep the three painted surfaces aligned with their cached picking geometry.
    sway('Spine_2',-.031*inhale*wide,.053*wave*wide,.026*Math.cos(t*.61)*wide);
    sway('Neck',.028*Math.sin(t*.76-.6)*wide,-.043*wave*wide,0);
    sway('R_Shoulder_Ball',.04*wave*wide,0,-.052*inhale*wide);
    sway('R_Elbow',.065*Math.sin(t*.61-.85)*wide,0,0);
  };
}
function analyzeCharacterRigAndSurface(charInst) {
  const { root, parts } = charInst;
  const rig = root.parent;
  rig.updateMatrixWorld(true);
  // Silhueta assimétrica em suspensão. Amostrar apenas depois de posar.
  const tilt = (joint, x, y, z) => charInst.applyWorldDeltaToBone(joint,
    new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,'YXZ')));
  tilt('Spine_2', -0.045, 0.12, -0.085);
  tilt('Neck', 0.02, -0.04, 0.035);
  tilt('Head', 0.11, -0.16, 0.13);
  tilt('R_Shoulder_Ball', -0.24, 0.18, 0.36);
  tilt('R_Elbow', -0.64, 0.24, -0.30);
  tilt('L_Shoulder_Ball', -0.15, -0.1, 0.54);
  tilt('L_Elbow', -0.18, -0.28, 1.28);
  tilt('L_Thigh_Ball', -0.38, 0.1, 0.16);
  tilt('L_Knee_Down', 0.28, 0.05, 0.16);
  for (const side of ['R_', 'L_']) {
    const shin = charInst.bones[side+'Knee_Down'].getWorldQuaternion(new THREE.Quaternion())
      .multiply(charInst.restWorldQuats[side+'Knee_Down'].clone().invert());
    const axis = new THREE.Vector3(1,0,0);
    const pitch = side==='R_' ? .81 : .76;
    for (const [joint,angle] of [['Ankle',pitch],['Ball',pitch+.30]]) {
      charInst.applyWorldDeltaToBone(side+joint,new THREE.Quaternion().setFromAxisAngle(axis,angle).premultiply(shin));
    }
  }
  rig.updateMatrixWorld(true);
  const rootInv = rig.matrixWorld.clone().invert();
  const zones = focusParts.map(names => names.map(name => parts[name]));
  // Cache local dos vértices deformados, compartilhado pela câmera e pelo jardim.
  const posed = new Map();
  const vertex = new THREE.Vector3();
  const bounds = zones.map(meshes => {
    const box = new THREE.Box3();
    for (const mesh of meshes) {
      const transform = new THREE.Matrix4().multiplyMatrices(rootInv, mesh.matrixWorld);
      const geometry = new THREE.BufferGeometry();
      const positions = new THREE.BufferAttribute(new Float32Array(mesh.geometry.attributes.position.count * 3), 3);
      for (let i = 0; i < positions.count; i++) {
        mesh.getVertexPosition(i, vertex).applyMatrix4(transform);
        box.expandByPoint(vertex);
        positions.setXYZ(i, vertex.x, vertex.y, vertex.z);
      }
      geometry.setAttribute('position', positions);
      geometry.setIndex(mesh.geometry.index);
      geometry.computeVertexNormals();
      posed.set(mesh, geometry);
    }
    return box;
  });
  const headPos = bounds[2].getCenter(new THREE.Vector3());
  const H = CONCEPT_SENSES_CONFIG.targetHeightMeters;
  const gloveFlowR = new THREE.Vector3();
  const armBox = new THREE.Box3().setFromObject(parts.LowerArm_R, true);
  armBox.getCenter(gloveFlowR).applyMatrix4(rootInv).sub(bounds[1].getCenter(new THREE.Vector3())).normalize();
  const triangles = [];
  const rawPos = [];
  const rawNorm = [];
  const rawFaceMask = [];

  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const pC = new THREE.Vector3();
  const nA = new THREE.Vector3();
  const nB = new THREE.Vector3();
  const nC = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const cr = new THREE.Vector3();


  const faceFrontZ = bounds[2].max.z;
  const zoneTris = zones.map(()=>[]);
  const zoneCdfs = zones.map(()=>[]);
  const zoneTotals = zones.map(()=>0);

  zones.flat().forEach((mesh) => {
    const zone = zones.findIndex(group => group.includes(mesh));
    const g = posed.get(mesh);
    const posAttr = g?.getAttribute('position');
    if (!posAttr || posAttr.count < 3) return;
    const normAttr = g.getAttribute('normal');
    const idxAttr = g.getIndex();


    const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(posAttr.count / 3);
    for (let t = 0; t < triCount; t++) {
      const i0 = idxAttr ? idxAttr.getX(t * 3) : t * 3;
      const i1 = idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2;

      pA.fromBufferAttribute(posAttr, i0);
      pB.fromBufferAttribute(posAttr, i1);
      pC.fromBufferAttribute(posAttr, i2);

      if (normAttr) {
        nA.fromBufferAttribute(normAttr, i0);
        nB.fromBufferAttribute(normAttr, i1);
        nC.fromBufferAttribute(normAttr, i2);
      } else {
        v1.subVectors(pB, pA);
        v2.subVectors(pC, pA);
        cr.crossVectors(v1, v2).normalize();
        nA.copy(cr);
        nB.copy(cr);
        nC.copy(cr);
      }

      const cx = (pA.x + pB.x + pC.x) / 3;
      const cy = (pA.y + pB.y + pC.y) / 3;
      const cz = (pA.z + pB.z + pC.z) / 3;
      v1.subVectors(pB, pA);
      v2.subVectors(pC, pA);
      let weight = cr.crossVectors(v1, v2).length() * 0.5;
      if (weight < 1e-8) continue;

      const triIndex = rawPos.length / 9;
      triangles.push({name: mesh.name, i0, i1, i2});
      rawPos.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z, pC.x, pC.y, pC.z);
      rawNorm.push(nA.x, nA.y, nA.z, nB.x, nB.y, nB.z, nC.x, nC.y, nC.z);

      const faceEllip = Math.sqrt(
        ((cx - headPos.x) / (H * 0.052)) ** 2 +
          ((cy - (headPos.y + H * 0.006)) / (H * 0.056)) ** 2 +
          ((cz - (Number.isFinite(faceFrontZ) ? faceFrontZ : headPos.z + H * 0.05)) / (H * 0.055)) ** 2
      );
      const fm = clamp((faceEllip - 0.72) / 0.42, 0.0, 1.0);
      rawFaceMask.push(fm);

      if (zone !== 2 || fm > 0.18) {
        zoneTris[zone].push(triIndex);
        // Faixas orgânicas com respiros entre as colônias.
        const ridge = Math.sin(24 * cx + 12 * cy + 1.8 * Math.sin(19 * cy + 11 * cz));
        const density = zone >= 3 ? .012 + ((1+ridge)/2)**5
          : zone === 0 ? 0.12 + 0.88 * ((1 + ridge) / 2) ** 2
          : zone === 1 ? 0.4 + 0.6 * Math.abs(ridge)
          : 0.08 + 0.92 * clamp(0.5 + (cy-headPos.y) * 8, 0, 1) ** 2;
        zoneTotals[zone] += weight * density * (mesh.name === "Hand_R" ? 1.65 : 1);
        zoneCdfs[zone].push(zoneTotals[zone]);
      }
    }
  });

  const upVec = new THREE.Vector3(0, 1, 0);
  const altVec = new THREE.Vector3(1, 0, 0);

  function sampleInZone(zoneIdx, outPos, outNorm, outTan) {
    const tris = zoneTris[zoneIdx];
    const cdf = zoneCdfs[zoneIdx];
    const total = zoneTotals[zoneIdx];

    if (!cdf.length || total <= 0) {
      throw new Error("Empty surface zone " + zoneIdx);
    }

    const r = Math.random() * total;
    let lo = 0;
    let hi = cdf.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < r) lo = mid + 1;
      else hi = mid;
    }

    const triIdx = tris[lo];
    const base = triIdx * 9;
    let u = Math.random();
    let v = Math.random();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const w = 1 - u - v;

    outPos.set(
      rawPos[base] * w + rawPos[base + 3] * u + rawPos[base + 6] * v,
      rawPos[base + 1] * w + rawPos[base + 4] * u + rawPos[base + 7] * v,
      rawPos[base + 2] * w + rawPos[base + 5] * u + rawPos[base + 8] * v
    );

    outNorm
      .set(
        rawNorm[base] * w + rawNorm[base + 3] * u + rawNorm[base + 6] * v,
        rawNorm[base + 1] * w + rawNorm[base + 4] * u + rawNorm[base + 7] * v,
        rawNorm[base + 2] * w + rawNorm[base + 5] * u + rawNorm[base + 8] * v
      )
      .normalize();

    if (zoneIdx === 1) {
      outTan.copy(gloveFlowR).addScaledVector(outNorm, -gloveFlowR.dot(outNorm));
      if (outTan.lengthSq() < 1e-5) outTan.crossVectors(upVec, outNorm);
      outTan.normalize();
    } else {
      const ref = Math.abs(outNorm.y) > 0.9 ? altVec : upVec;
      outTan.crossVectors(ref, outNorm).normalize();
      const bitan = new THREE.Vector3().crossVectors(outNorm, outTan).normalize();
      const ang = Math.random() * Math.PI * 2;
      outTan
        .multiplyScalar(Math.cos(ang) * 0.6)
        .addScaledVector(bitan, Math.sin(ang) * 0.8 + 0.3)
        .normalize();
    }

    return { anchor: gardenAnchor(triangles[triIdx], rawPos, base, u, v, outPos), mask: zoneIdx === 2 ? rawFaceMask[triIdx] : 1.0 };
  }

  // O raio passa ao espaço local do jardim; evita recalcular skinning a cada pincelada.
  const surfaces = zones.map(group => group.map(mesh => new THREE.Mesh(posed.get(mesh), mesh.material)));
  return { bounds, zones, posed, surfaces, sampleInZone, animate: floatingPose(charInst,rig) };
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
  const aMeta = new Float32Array(count * 4);
  const aState = new Float32Array(count * 2);
  const restCoords = new Float32Array(count * 3);
  const targetReveal = new Float32Array(count);
  const instanceZone = new Uint8Array(count);

  for (let i = 0; i < count; i++) {
    const s = specsList[i];
    aRootPos[i * 3] = s.px;
    aRootPos[i * 3 + 1] = s.py;
    aRootPos[i * 3 + 2] = s.pz;

    restCoords[i * 3] = s.px;
    restCoords[i * 3 + 1] = s.py;
    restCoords[i * 3 + 2] = s.pz;

    aRootNorm[i * 3] = s.nx;
    aRootNorm[i * 3 + 1] = s.ny;
    aRootNorm[i * 3 + 2] = s.nz;

    aRootTan[i * 3] = s.tx;
    aRootTan[i * 3 + 1] = s.ty;
    aRootTan[i * 3 + 2] = s.tz;

    aMeta[i * 4] = s.seed;
    aMeta[i * 4 + 1] = s.scale;
    aMeta[i * 4 + 2] = s.variant;
    aMeta[i * 4 + 3] = s.sweep;

    instanceZone[i] = s.zone;
  }

  instGeo.setAttribute('aRootPos', new THREE.InstancedBufferAttribute(aRootPos, 3));
  instGeo.setAttribute('aRootNorm', new THREE.InstancedBufferAttribute(aRootNorm, 3));
  instGeo.setAttribute('aRootTan', new THREE.InstancedBufferAttribute(aRootTan, 3));
  instGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(aMeta, 4));

  const stateAttr = new THREE.InstancedBufferAttribute(aState, 2);
  stateAttr.setUsage(THREE.DynamicDrawUsage);
  instGeo.setAttribute('aState', stateAttr);
  instGeo.instanceCount = count;

  const mesh = new THREE.Mesh(instGeo, material);
  enableGrowthShadows(mesh);
  mesh.frustumCulled = false;
  const restAttributes = {};
  for (const name of ['aRootPos','aRootNorm','aRootTan']) {
    restAttributes[name] = instGeo.attributes[name].clone();
    instGeo.attributes[name].setUsage(THREE.DynamicDrawUsage);
  }

  return {
    mesh,
    restAttributes,
    count,
    restCoords,
    anchors: specsList.map(spec => spec.anchor),
    normals: aRootNorm,
    targetReveal,
    aState,
    stateAttr,
    instanceZone,
  };
}

function buildZoneGrowthLayers(surfaceInfo, materials) {
  const { sampleInZone } = surfaceInfo;
  const pos = new THREE.Vector3();
  const norm = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const bitan = new THREE.Vector3();

  const crystalSpecs = [];
  const pushCrystalClusters = (zoneIdx, clusters, perCluster, minScale, maxScale, sweepAmt) => {
    for (let c = 0; c < clusters; c++) {
      const { mask, anchor } = sampleInZone(zoneIdx, pos, norm, tan);
      bitan.crossVectors(norm, tan).normalize();
      for (let s = 0; s < perCluster; s++) {
        const isMain = s === 0;
        const ang = (s / perCluster) * Math.PI * 2 + Math.random() * 0.5;
        const spreadR = isMain ? 0 : 0.005 + Math.random() * 0.011;
        const px = pos.x + (tan.x * Math.cos(ang) + bitan.x * Math.sin(ang)) * spreadR;
        const py = pos.y + (tan.y * Math.cos(ang) + bitan.y * Math.sin(ang)) * spreadR;
        const pz = pos.z + (tan.z * Math.cos(ang) + bitan.z * Math.sin(ang)) * spreadR;
        const splay = isMain ? 0.08 : 0.34 + Math.random() * 0.28;
        const nx = norm.x + (tan.x * Math.cos(ang) + bitan.x * Math.sin(ang)) * splay;
        const ny = norm.y + (tan.y * Math.cos(ang) + bitan.y * Math.sin(ang)) * splay;
        const nz = norm.z + (tan.z * Math.cos(ang) + bitan.z * Math.sin(ang)) * splay;
        const nl = Math.hypot(nx, ny, nz) || 1;
        const sc =
          (isMain ? maxScale : minScale + Math.random() * (maxScale - minScale) * 0.72) *
          (0.55 + 0.45 * mask);

        crystalSpecs.push({
          anchor, zone: zoneIdx,
          px,
          py,
          pz,
          nx: nx / nl,
          ny: ny / nl,
          nz: nz / nl,
          tx: tan.x,
          ty: tan.y,
          tz: tan.z,
          seed: Math.random(),
          scale: sc,
          variant: zoneIdx >= 3 ? zoneIdx % 3 : zoneIdx,
          sweep: sweepAmt,
        });
      }
    }
  };

  pushCrystalClusters(0, 52, 3, 0.017, 0.045, 0.10); // Torso: toques minerais entre flores
  pushCrystalClusters(1, 205, 3, 0.012, 0.037, 0.72); // Mãos: topázio azul
  pushCrystalClusters(2, 73, 3, 0.012, 0.042, 0.22); // Cabeça: coroa de ametista

  const flowerSpecs = [];
  const pushFlowers = (zoneIdx, count, minSc, maxSc) => {
    for (let i = 0; i < count; i++) {
      const { mask, anchor } = sampleInZone(zoneIdx, pos, norm, tan);
      flowerSpecs.push({
        anchor, zone: zoneIdx,
        px: pos.x,
        py: pos.y,
        pz: pos.z,
        nx: norm.x,
        ny: norm.y,
        nz: norm.z,
        tx: tan.x,
        ty: tan.y,
        tz: tan.z,
        seed: Math.random(),
        scale: (minSc + Math.pow(Math.random(), zoneIdx === 0 ? 1.55 : 1) * (maxSc - minSc)) * (0.5 + 0.5 * mask),
        variant: zoneIdx === 2 ? 0.72 + Math.random() * 0.26 : zoneIdx === 1 ? 0.18 : 0.28 + Math.random() * 0.38,
        sweep: 0,
      });
    }
  };

  pushFlowers(0, 430, 0.013, 0.086); // Torso: tema floral principal
  pushFlowers(1, 115, 0.006, 0.014);
  pushFlowers(2, 185, 0.009, 0.026); // Cabeça: microflores delicadas

  const tendrilSpecs = [];
  const pushTendrils = (zoneIdx, count, minSc, maxSc, metallicFlag) => {
    for (let i = 0; i < count; i++) {
      const { mask, anchor } = sampleInZone(zoneIdx, pos, norm, tan);
      tendrilSpecs.push({
        anchor, zone: zoneIdx,
        px: pos.x,
        py: pos.y,
        pz: pos.z,
        nx: norm.x,
        ny: norm.y,
        nz: norm.z,
        tx: tan.x,
        ty: tan.y,
        tz: tan.z,
        seed: Math.random(),
        scale: (minSc + Math.random() * (maxSc - minSc)) * (0.6 + 0.4 * mask),
        variant: metallicFlag,
        sweep: 0,
      });
    }
  };

  pushTendrils(0, 235, 0.035, 0.092, 0.85); // Torso: caules botânicos
  pushTendrils(1, 240, 0.016, 0.046, 0.15); // Mãos: filigrana cromada
  pushTendrils(2, 118, 0.015, 0.048, 0.45); // Cabeça: ramos finos mistos

  for (const zone of [3,4,5]) {
    const arm = zone === 3;
    pushCrystalClusters(zone, arm ? 9 : 7, 2, .009, .028, .24);
    pushFlowers(zone, arm ? 18 : 13, .009, .033);
    pushTendrils(zone, arm ? 16 : 12, .022, .054, .85);
  }

  return {
    crystals: buildTrackableInstancedMesh(buildChiseledShardGeometry(), crystalSpecs, materials.crystal),
    flowers: buildTrackableInstancedMesh(buildCoutureRosetteFlowerGeometry(), flowerSpecs, materials.flower),
    tendrils: buildTrackableInstancedMesh(buildFiligreeTendrilGeometry(), tendrilSpecs, materials.tendril),
  };
}

const GLSL_NOISE = /* glsl */ `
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
  let lastGrainTime = -10;
  let note = 0;
  const scales = [[146.83,220,293.66,246.94], [220,329.63,293.66,369.99], [293.66,440,369.99,329.63]];

  function unlock() {
    if (!CONCEPT_SENSES_CONFIG.tactileAudioEnabled) return;
    ctx ??= ensureAudioContext();
  }

  function tone(channel, freq, start, amplitude, tail, attack = 0.32, vibrato = false) {
    const osc = ctx.createOscillator(), env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    if (vibrato) {
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = 4.6;
      depth.gain.value = 4;
      lfo.connect(depth).connect(osc.detune);
      lfo.start(start);
      lfo.stop(start + tail);
    }
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(amplitude, start + attack);
    env.gain.exponentialRampToValueAtTime(0.00001, start + tail);
    osc.connect(env).connect(experienceOutput(channel));
    osc.start(start);
    osc.stop(start + tail + 0.04);
  }

  function playBrushGrain(zoneIdx, mineralShare) {
    unlock();
    if (!CONCEPT_SENSES_CONFIG.tactileAudioEnabled || document.hidden || ctx?.state !== 'running') return;
    const now = ctx.currentTime;
    if (now - lastGrainTime < 1.1) return;
    lastGrainTime = now;
    const freq = scales[zoneIdx][[0,2,1,3,2,0,3,1][note++ % 8]];
    const gain = CONCEPT_SENSES_CONFIG.tactileAudioGain;
    if (mineralShare > 0.45) {
      // Parciais inarmônicos e ataque curto de um sino suspenso.
      tone('crystals', freq * 2, now, gain * 0.52, 4.2, 0.024);
      tone('crystals', freq * 4.76, now, gain * 0.13, 1.9, 0.012);
      tone('crystals', freq * 2.009, now + 0.07, gain * 0.18, 3.3, 0.05);
    } else {
      tone('plants', freq, now, gain, 3.5, 0.29, true);
      tone('plants', freq * 2, now + 0.08, gain * 0.18, 2.5);
      tone('plants', freq * 3, now + 0.12, gain * 0.045, 1.6);
    }
  }

  function playStageCompleteChord() {
    unlock();
    if (!CONCEPT_SENSES_CONFIG.tactileAudioEnabled || document.hidden || ctx?.state !== 'running') return;
    lastGrainTime = ctx.currentTime + 1.5;
    [146.83, 220, 329.63].forEach((freq,i) =>
      tone('bloom', freq, ctx.currentTime + i * 0.38, CONCEPT_SENSES_CONFIG.tactileAudioGain * 0.65, 4.2));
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

  const camera = new THREE.PerspectiveCamera(
    26,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.05,
    25
  );
  const releaseStage = mountStage(scene, camera, 'concept');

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

  const sharedUniforms = {
    uTime: { value: 0 },
    uLiveCursor: { value: new THREE.Vector4(0, 0, 0, 0) },
    uHaloCol: { value: new THREE.Color(FOCUS_STAGES[0].haloCol) },
    uAccentCol: { value: new THREE.Color(FOCUS_STAGES[0].accentCol) },
  };


  // Luzes para o Character.fbx (PBR) e as camadas crescidas
  const keyLight = new THREE.DirectionalLight(0xfff1de, 2.2);
  keyLight.position.set(2.4, 3.2, 3.5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.45);
  rimLight.position.set(-2.6, 1.8, -2.2);
  scene.add(rimLight);

  const fillLight = new THREE.AmbientLight(0xcbd5e1, 0.65);
  scene.add(fillLight);

  // Grupo central da escultura (cristais, flores e filigranas ficam no espaço local do char.root)
  const rigGroup = new THREE.Group();
  rigGroup.position.set(0.11, 0.0, 0.0);
  scene.add(rigGroup);

  const growthGroup = new THREE.Group();
  rigGroup.add(growthGroup);

  // 2. Shader dos Cristais Lapidados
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
      ${GLSL_NOISE}
      attribute vec3 aOptics;
      attribute vec3 aRootPos;
      attribute vec3 aRootNorm;
      attribute vec3 aRootTan;
      attribute vec4 aMeta;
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

        vec4 wp = modelMatrix * vec4(restVertex, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * restNorm);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE}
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

        vec3 deepCol = vVariant < 0.5 ? uDeepCols[0] : (vVariant < 1.5 ? uDeepCols[1] : uDeepCols[2]);
        vec3 bodyCol = vVariant < 0.5 ? uBodyCols[0] : (vVariant < 1.5 ? uBodyCols[1] : uBodyCols[2]);
        vec3 coreCol = vVariant < 0.5 ? uCoreCols[0] : (vVariant < 1.5 ? uCoreCols[1] : uCoreCols[2]);
        vec3 edgeCol = vVariant < 0.5 ? uEdgeCols[0] : (vVariant < 1.5 ? uEdgeCols[1] : uEdgeCols[2]);
        vec3 rimCol = vVariant < 0.5 ? uRimCols[0] : (vVariant < 1.5 ? uRimCols[1] : uRimCols[2]);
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

        vec3 L_key = gardenKey;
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
      ${GLSL_NOISE}
      attribute vec4 aPetal;
      attribute vec3 aRootPos;
      attribute vec3 aRootNorm;
      attribute vec3 aRootTan;
      attribute vec4 aMeta;
      attribute vec2 aState;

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

        float petalAzim = aPetal.x + seed * 6.28318;
        vec3 P_dir = T * cos(petalAzim) + B * sin(petalAzim);
        vec3 P_side = -T * sin(petalAzim) + B * cos(petalAzim);

        float openTarget = aPetal.y;
        float breeze = sin(uTime * 0.68 + seed * 14.0 + aPetal.x) * 0.055 * g + aState.y * 0.10;
        float tiltAngle = mix(0.14, openTarget, smoothstep(0.0, 1.0, g)) + breeze;
        float ca = cos(tiltAngle);
        float sa = sin(tiltAngle);

        vec3 lp = position * (maxScale * (0.04 + 0.96 * g));
        if (vVariant >= 0.36 && vVariant < 0.68) lp.y -= maxScale * g * 0.075 * smoothstep(0.8,1.0,aPetal.w) * exp(-100.0 * pow(abs(aPetal.z-0.5),2.0));
        vec3 flowerVec = P_side * lp.x + (N * ca + P_dir * sa) * lp.y + (P_dir * ca - N * sa) * lp.z;
        vec3 flowerNorm = normalize(
          P_side * normal.x + (N * ca + P_dir * sa) * normal.y + (P_dir * ca - N * sa) * normal.z
        );

        vec3 restVertex = aRootPos + flowerVec;
        vec4 wp = modelMatrix * vec4(restVertex, 1.0);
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
        vec3 celadonJade = vec3(0.33, 0.72, 0.43);
        vec3 coutureBlush = vec3(1.0, 0.31, 0.48);
        vec3 orchidLilac = vec3(0.76, 0.39, 0.96);
        vec3 warmNectar = vec3(0.98, 0.76, 0.42);

        vec3 tipCol = vVariant < 0.36
          ? celadonJade
          : (vVariant < 0.68 ? coutureBlush : orchidLilac);

        vec3 petalAlbedo = mix(warmNectar, mix(porcelainIvory, tipCol, 0.72), smoothstep(0.0, 0.58, vPetalUv.y));

        if (vVariant >= 0.36 && vVariant < 0.68) {
          vec3 sakura = mix(vec3(0.84,0.07,0.21), vec3(1.0,0.66,0.74), smoothstep(0.06,0.92,vPetalUv.y));
          petalAlbedo = mix(petalAlbedo, sakura, 0.84);
        }
        vec3 L1 = gardenKey;
        vec3 L2 = normalize(vec3(-0.78, 0.35, -0.50));
        float wrap1 = max((dot(N, L1) + 0.45) / 1.45, 0.0);
        float wrap2 = max((dot(N, L2) + 0.35) / 1.35, 0.0);

        vec3 col = petalAlbedo * (0.28 + wrap1 * 0.74 + wrap2 * 0.36);
        float veins = sin(64.0 * vPetalUv.x + 2.4 * sin(vPetalUv.y * 4.0));
        col *= 0.91 + 0.12 * pleatRibs + 0.045 * veins * vPetalUv.y;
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
      ${GLSL_NOISE}
      attribute vec3 aRootPos;
      attribute vec3 aRootNorm;
      attribute vec3 aRootTan;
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
        float taper = 1.0 - smoothstep(max(0.001, g - 0.20), g, uv.y);

        vec3 p = position;
        p.z = crawl * 0.95 * maxScale * 1.35;
        p.xy *= maxScale * (0.65 + 0.35 * g) * taper;

        vec3 restVertex = aRootPos + B * p.x + N * p.y + T * p.z;
        vec3 restNorm = normalize(B * normal.x + N * normal.y + T * normal.z);

        vec4 wp = modelMatrix * vec4(restVertex, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * restNorm);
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
          vec3 L = gardenKey;
          float diff = max(dot(N, L), 0.0) * 0.75 + 0.28;
          vec3 stem = mix(vec3(0.22, 0.44, 0.32), vec3(0.88, 0.64, 0.46), smoothstep(0.65, 1.0, vAlong));
          gl_FragColor = vec4(stem * diff, 1.0);
        }
      }
    `,
  });

  // ==========================================================================
  // ESTADO DO PERSONAGEM (core/characterAsset.js), CÂMERAS E PROGRESSO
  // ==========================================================================
  let charInst = null;
  let surfaceInfo = null;
  let instLayers = null;
  let animatedLayers = [];

  const zoneProgress = [0, 0, 0];
  const zoneCompleted = [false, false, false];
  let activeStageIdx = 0;
  let autoAdvanceTimer = null;
  let telemetryTouches = 0;
  let gentleStrokeAccum = 0;
  let strokeSamples = 0;

  const camRig = {
    pos: new THREE.Vector3(0.29, 1.18, 1.55),
    target: new THREE.Vector3(0.11, 1.14, 0.02),
    goalPos: new THREE.Vector3(0.29, 1.18, 1.55),
    goalTarget: new THREE.Vector3(0.11, 1.14, 0.02),
    fov: 26,
    goalFov: 26,
    orbitOffsetTheta: 0,
    orbitOffsetPhi: 0,
  };

  const tmpVecB = new THREE.Vector3();

  let finale = null;

  function beginFinale() {
    clearTimeout(autoAdvanceTimer);
    onPointerUp();
    pointerDirty = false;
    lastStroke = -Infinity;
    // Mede a pose completa sem incluir poeira, luzes e ornamentos.
    const box = new THREE.Box3();
    const inv = rigGroup.matrixWorld.clone().invert();
    const p = new THREE.Vector3();
    for (const mesh of charInst.allMeshes) {
      const transform = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, p).applyMatrix4(transform);
        box.expandByPoint(p);
      }
    }
    const center = box.getCenter(new THREE.Vector3());
    center.x += rigGroup.position.x;
    center.y -= 0.055; // espaço para os controles inferiores
    const start = new THREE.Spherical().setFromVector3(camera.position.clone().sub(camRig.target));
    finale = {
      time: 0, start, center, size: box.getSize(new THREE.Vector3()),
      from: camRig.target.clone(), fov: camera.fov,
      turn: Math.atan2(Math.sin(0.14 - start.theta), Math.cos(0.14 - start.theta)),
    };
    camRig.orbitOffsetTheta = camRig.orbitOffsetPhi = 0;
  }

  function advanceAfterGarden() {
    if (finale?.advanced) return;
    if (finale) finale.advanced = true;
    bus?.emit?.('ui:navigate', { index: 2 });
  }

  function revealFullBody(dt) {
    const f = finale;
    f.time += dt;
    const u = clamp((f.time - 0.75) / 4.2, 0, 1);
    if (f.time >= 5.6 && !f.advanced && running && !document.hidden && isStageInteractive()) {
      advanceAfterGarden();
    }
    const ease = u * u * (3 - 2 * u);
    const span = Math.max(f.size.y / 0.72, (f.size.x + f.size.z * 0.3) / (camera.aspect * 0.82));
    const distance = span / (2 * Math.tan(THREE.MathUtils.degToRad(14))) + f.size.z / 2;
    camRig.target.lerpVectors(f.from, f.center, ease);
    camRig.fov = THREE.MathUtils.lerp(f.fov, 28, ease);
    // Arco mais curto mesmo quando o último toque foi nas costas.
    const orbit = new THREE.Spherical(
      THREE.MathUtils.lerp(f.start.radius, distance, ease),
      THREE.MathUtils.lerp(f.start.phi, Math.PI / 2, ease),
      f.start.theta + f.turn * ease
    );
    camRig.pos.setFromSpherical(orbit).add(camRig.target);
    return ease;
  }

  function frameStage() {
    if (finale) return;
    if (!surfaceInfo) return;
    const box = surfaceInfo.bounds[activeStageIdx];
    const target = box.getCenter(camRig.goalTarget);
    const margin = [0.07, 0.045, 0.045][activeStageIdx];
    const yaw = [0.12, -0.32, 0.16][activeStageIdx];
    const direction = new THREE.Vector3(Math.sin(yaw), 0.05, Math.cos(yaw)).normalize();
    const right = new THREE.Vector3().crossVectors(camera.up, direction).normalize();
    const up = new THREE.Vector3().crossVectors(direction, right);
    camRig.goalFov = [26, 24, 24][activeStageIdx];
    const halfTan = Math.tan(THREE.MathUtils.degToRad(camRig.goalFov / 2));
    // Ajusta o plano aos vértices projetados, incluindo espaço para a floração.
    const p = new THREE.Vector3();

    let distance = 0;
    for (const mesh of surfaceInfo.zones[activeStageIdx]) {
      const vertices = surfaceInfo.posed.get(mesh).attributes.position;
      for (let i = 0; i < vertices.count; i++) {
        p.fromBufferAttribute(vertices, i).sub(target);
        const radius = Math.max(Math.abs(p.dot(up)) + margin,
          (Math.abs(p.dot(right)) + margin) / camera.aspect);
        distance = Math.max(distance, p.dot(direction) + radius / halfTan);
      }
    }
    target.x += rigGroup.position.x;
    camRig.goalPos.copy(target).addScaledVector(direction, distance * 1.10);
  }

  function applyPoseAndCameraForStage(stageIdx) {
    if (finale) {
      for (const {source,attrs} of animatedLayers) {
        for (const [name,rest] of Object.entries(source.restAttributes)) {
          attrs[name].array.set(rest.array);
          attrs[name].needsUpdate = true;
        }
      }
    }
    finale = null;
    activeStageIdx = clamp(stageIdx, 0, 2);
    camRig.orbitOffsetTheta = 0;
    camRig.orbitOffsetPhi = 0;
    const stCfg = FOCUS_STAGES[activeStageIdx];
    sharedUniforms.uHaloCol.value.set(stCfg.haloCol);
    sharedUniforms.uAccentCol.value.set(stCfg.accentCol);
    frameStage();
    updateHudDOM();
  }

  function clearGrowthLayers() {
    if (!instLayers) return;
    shareGarden(null);
    for (const lay of [instLayers.crystals, instLayers.flowers, instLayers.tendrils]) {
      growthGroup.remove(lay.mesh);
      lay.mesh.customDepthMaterial.dispose();
      lay.mesh.geometry?.dispose?.();
    }
    instLayers = null;
    animatedLayers = [];
  }

  async function mountCharacterAsset() {
    const nextChar = await createCharacterInstance({
      targetHeight: CONCEPT_SENSES_CONFIG.targetHeightMeters,
      anchor: 'feet',
    });
    if (destroyed) {
      nextChar.dispose();
      return;
    }

    if (charInst) {
      rigGroup.remove(charInst.root);
      charInst.dispose();
    }
    clearGrowthLayers();

    charInst = nextChar;
    releaseStage.lightCharacter(charInst, renderer);
    rigGroup.add(charInst.root);

    surfaceInfo = analyzeCharacterRigAndSurface(charInst);
    instLayers = buildZoneGrowthLayers(surfaceInfo, {
      crystal: crystalMaterial,
      flower: flowerMaterial,
      tendril: tendrilMaterial,
    });
    animatedLayers = Object.values(instLayers).map(source => ({
      source, mesh: source.mesh, attrs: source.mesh.geometry.attributes,
    }));
    shareGarden(instLayers, charInst);
    growthGroup.add(instLayers.tendrils.mesh, instLayers.flowers.mesh, instLayers.crystals.mesh);

    applyPoseAndCameraForStage(activeStageIdx);
    camRig.pos.copy(camRig.goalPos);
    camRig.target.copy(camRig.goalTarget);
    camRig.fov = camRig.goalFov;
    camera.fov = camRig.fov;
    camera.updateProjectionMatrix();

    stepScene(performance.now(), true);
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
    dustPos[i * 3 + 1] = 0.25 + Math.random() * 1.55;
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
        p.y = 0.25 + mod(p.y - 0.25 + uTime * (0.025 + aSeed * 0.03), 1.55);
        vAlpha = smoothstep(0.25, 0.75, p.y) * (1.0 - smoothstep(1.35, 1.80, p.y)) * 0.28;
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
          <span class="aug-stage-name">${pt ? s.labelPt : s.labelEn}</span>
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
        <button type="button" class="aug-reset-btn" id="augResetBtn" title="${pt ? 'Limpar crescimento' : 'Reset growth'}">↺</button>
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
      advanceAfterGarden();
    });

    updateHudDOM();
  }

  function updateHudDOM() {
    const pt = isPt();
    const st = FOCUS_STAGES[activeStageIdx];
    const pct = Math.floor(zoneProgress[activeStageIdx] * 100);
    const allDone = zoneCompleted[0] && zoneCompleted[1] && zoneCompleted[2];

    hudWrap.style.setProperty('--aug-accent', st.accentCol);

    const hintEl = hudWrap.querySelector('#augHintCaption');
    if (hintEl) {
      hintEl.textContent = allDone
        ? pt
          ? '3/3 SENTIDOS DESPERTOS · ESCULTURA COMPLETA'
          : '3/3 SENSES AWAKENED · SCULPTURE COMPLETE'
        : zoneProgress[activeStageIdx] > 0.38
          ? (pt ? "ARRASTE O FUNDO PARA PINTAR O OUTRO LADO" : "DRAG THE BACKGROUND TO PAINT THE OTHER SIDE")
          : pt
          ? st.hintPt
          : st.hintEn;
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
  // RAYCAST NO CHARACTER.FBX + PINTURA PERSISTENTE DAS CAMADAS
  // ==========================================================================
  const raycaster = new THREE.Raycaster();
  const ndcVec = new THREE.Vector2();
  const rootInvTmp = new THREE.Matrix4();

  function raycastCharacterSurface(outRootLocalPos) {
    if (!charInst || !surfaceInfo) return false;
    const targets = surfaceInfo.surfaces[activeStageIdx];
    ndcVec.set(pointerNdcX, pointerNdcY);
    raycaster.setFromCamera(ndcVec, camera);

    rootInvTmp.copy(rigGroup.matrixWorld).invert();
    raycaster.ray.applyMatrix4(rootInvTmp);
    const hits = raycaster.intersectObjects(targets, false);
    if (!hits.length) return false;

    outRootLocalPos.copy(hits[0].point);
    return true;
  }

  function paintAtRootLocalPosition(rootPt, velocityNorm, dt) {
    const dose = dt * (1 - 0.55 * velocityNorm);
    if (!surfaceInfo || !instLayers) return;

    const stCfg = FOCUS_STAGES[activeStageIdx];
    const brushR = stCfg.brushRadius;
    const brushRSq = brushR * brushR;

    telemetryTouches++;
    strokeSamples++;
    gentleStrokeAccum += 1.0 - clamp(velocityNorm, 0, 1);

    let mineral = 0, plant = 0;
    const layers = [instLayers.crystals, instLayers.flowers, instLayers.tendrils];
    for (let l = 0; l < layers.length; l++) {
      const lay = layers[l];
      const coords = lay.restCoords;
      const targets = lay.targetReveal;
      const state = lay.aState;
      const count = lay.count;

      for (let i = 0; i < count; i++) {
        if (lay.instanceZone[i] !== activeStageIdx) continue;
        const dx = coords[i * 3] - rootPt.x;
        const dy = coords[i * 3 + 1] - rootPt.y;
        const dz = coords[i * 3 + 2] - rootPt.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq > brushRSq) continue;

        // Não atravessar a palma nem pintar a face oposta de uma superfície fina.
        const n = lay.normals, j = i * 3, view = raycaster.ray.direction;
        if (n[j]*view.x + n[j+1]*view.y + n[j+2]*view.z >= 0) continue;
        const falloff = 1.0 - Math.sqrt(dSq) / brushR;
        const ceiling = Math.min(1, falloff * 3);
        const nextVal = Math.min(ceiling, targets[i] + falloff * dose * 1.65);
        const delta = nextVal - targets[i];
        if (delta <= 0.000001) continue;
        if (lay === instLayers.crystals) mineral += delta;
        else plant += delta;
        targets[i] = nextVal;
        state[i * 2 + 1] = Math.max(state[i * 2 + 1], falloff * 0.22);
      }
    }

    if (mineral + plant > 0.001) audio.playBrushGrain(activeStageIdx, mineral / (mineral + plant));
  }

  function updateGrowthProgress() {
    if (zoneCompleted[activeStageIdx]) return;
    let visible = 0, total = 0;
    for (const layer of [instLayers.flowers, instLayers.crystals, instLayers.tendrils]) {
      for (let i = 0; i < layer.count; i++) {
        if (layer.instanceZone[i] !== activeStageIdx) continue;
        visible += layer.aState[2*i];
        total++;
      }
    }
    const prev = zoneProgress[activeStageIdx];
    const progress = Math.min(1, visible / Math.max(1, total * CONCEPT_SENSES_CONFIG.completionThreshold));
    zoneProgress[activeStageIdx] = progress;
    if (Math.floor(progress * 100) !== Math.floor(prev * 100)) updateHudDOM();

    if (!zoneCompleted[activeStageIdx] && zoneProgress[activeStageIdx] >= 1) {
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
            applyPoseAndCameraForStage(nextIncomplete);
          }
        }, CONCEPT_SENSES_CONFIG.autoAdvanceDelayMs);
      } else {
        beginFinale();
      }
    }
  }

  // ==========================================================================
  // EVENTOS DE MOUSE / ORBITA SUAVE & CICLO DE VIDA DO PALCO
  // ==========================================================================
  let pointerNdcX = 0;
  let pointerNdcY = 0;
  let pointerDirty = false;
  let lastStroke = -Infinity;
  let pointerSpeed = 0;
  const lastPaintNdc = new THREE.Vector2();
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
    if (finale || !isStageInteractive() || isOverUiOverlay(e.target)) return;
    audio.unlock();
    pointerNdcX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    pointerNdcY = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    lastStroke = performance.now();
    pointerDirty = true;
    isDraggingOrbit = e.shiftKey || !raycastCharacterSurface(hitRootPoint);
    if (isDraggingOrbit) {
      lastStroke = -Infinity;
      pointerDirty = false;
    }
    if (!isDraggingOrbit) return;
    lastDragX = e.clientX;
    lastDragY = e.clientY;
    document.body.style.cursor = 'grabbing';
  };

  const onPointerMove = (e) => {
    if (finale || !isStageInteractive()) return;
    audio.unlock();
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;

    pointerNdcX = nx;
    pointerNdcY = ny;

    if (!isDraggingOrbit && !isOverUiOverlay(e.target)) {
      lastStroke = performance.now();
      pointerDirty = true;
    } else {
      lastStroke = -Infinity;
      pointerDirty = false;
    }

    if (isDraggingOrbit) {
      const dx = e.clientX - lastDragX;
      const dy = e.clientY - lastDragY;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      camRig.orbitOffsetTheta = camRig.orbitOffsetTheta - dx * 0.0065;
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
    frameStage();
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
  // LOOP DE ANIMAÇÃO + CARREGAMENTO DO CHARACTER.FBX + AUTO-TIERING GPU
  // ==========================================================================
  let destroyed = false;
  let rafScheduled = false;
  let lowPowerTier = false;
  let fpsSampleCount = 0;
  let fpsAccumDt = 0;
  let lastTimeMs = performance.now();

  const hitRootPoint = new THREE.Vector3();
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

    const drift = finale ? revealFullBody(rawDt) : 0;
    const camDamp = finale ? 0 : 1.0 - Math.exp(-rawDt * 2.25);
    if (charInst) {
      surfaceInfo.animate(elapsed, drift);
      // Respiração conjunta para manter as raízes sobre a pele.
      rigGroup.position.y = Math.sin(elapsed * 0.63) * (0.014 + drift * 0.042);
      rigGroup.rotation.y = Math.sin(elapsed * 0.37) * (0.06 + drift * 0.075);
      rigGroup.rotation.z = Math.sin(elapsed * 0.45) * (0.008 + drift * 0.024);
      rigGroup.updateMatrixWorld(true);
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
    sphericalTmp.theta += finale ? 0 : camRig.orbitOffsetTheta + pointerNdcX * 0.032;
    sphericalTmp.phi = clamp(
      sphericalTmp.phi + (finale ? 0 : camRig.orbitOffsetPhi - pointerNdcY * 0.022),
      0.35,
      2.65
    );
    camOffsetVec.setFromSpherical(sphericalTmp);

    camera.position.copy(camRig.target).add(camOffsetVec);
    camera.up.set(0, 1, 0);
    camera.lookAt(camRig.target);
    camera.userData.focusTarget = camRig.target;
    releaseStage.limitOrbit(camRig.target);
    camera.updateMatrixWorld(true);

    if (!forceWarmupFrame && running && (pointerDirty || nowMs - lastStroke < 180) && charInst && surfaceInfo) {
      pointerDirty = false;
      const speed = Math.hypot(pointerNdcX - lastPaintNdc.x, pointerNdcY - lastPaintNdc.y) / rawDt;
      pointerSpeed += (clamp(speed / 2.5, 0, 1) - pointerSpeed) * (1 - Math.exp(-rawDt * 9));
      lastPaintNdc.set(pointerNdcX, pointerNdcY);
      if (raycastCharacterSurface(hitRootPoint)) {
        tmpVecB.copy(hitRootPoint).applyMatrix4(rigGroup.matrixWorld);
        sharedUniforms.uLiveCursor.value.set(tmpVecB.x, tmpVecB.y, tmpVecB.z, 1.0);
        paintAtRootLocalPosition(hitRootPoint, pointerSpeed, rawDt);
      }
    }
    sharedUniforms.uLiveCursor.value.w *= Math.exp(-rawDt * 7.5);

    if (instLayers) {

      const shimmerDecay = Math.exp(-rawDt * 5.5);

      for (const lay of [instLayers.crystals, instLayers.flowers, instLayers.tendrils]) {
        const targets = lay.targetReveal;
        const state = lay.aState;
        const rate = lay === instLayers.flowers ? 0.88 : lay === instLayers.crystals ? 1.18 : 1.65;
        const growLerp = 1 - Math.exp(-rawDt * rate);
        const n = lay.count;
        let dirty = false;

        for (let i = 0; i < n; i++) {
          if (finale && lay.instanceZone[i] >= 3) {
            const delay = .12 + .10*(lay.instanceZone[i]-3) + .26*(i%11)/10;
            targets[i] = .82 * THREE.MathUtils.smoothstep(drift,delay,delay+.38);
          }
          const tgt = targets[i];
          const cur = state[i * 2];
          const shim = state[i * 2 + 1];

          if (tgt - cur > 0.001) {
            state[i * 2] = cur + (tgt - cur) * growLerp * (0.8 + 0.4 * (i % 13) / 12);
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
      if (finale) updateGardenAnchors(charInst, growthGroup, animatedLayers, elapsed);
      if (running) updateGrowthProgress();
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

  mountCharacterAsset().catch((err) => {
    console.warn('[OJO Concept 02] Erro ao montar Character.fbx:', err);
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
    setFocusStage: (idx) => applyPoseAndCameraForStage(idx),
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
      releaseStage();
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
      clearGrowthLayers();
      surfaceInfo?.posed.forEach(geometry => geometry.dispose());
      charInst?.dispose?.();
      crystalMaterial.dispose();
      flowerMaterial.dispose();
      tendrilMaterial.dispose();
      dustMat.dispose();
      dustGeo.dispose();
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

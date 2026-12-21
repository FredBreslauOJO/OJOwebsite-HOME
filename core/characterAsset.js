import { installFingerRig } from './fingerRig.js';
import { mobileAssets } from './mobileProfile.js';
import * as THREE from 'three';
import { decodeAsset } from './assetDecoder.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const CHARACTER_ASSET_CONFIG = {
  fbxUrl: './assets/3D_Objects/Character_Painter_23.fbx',
  textureDir: './assets/3D_Objects/CharacterTexture',
  useExternalTextures: true,
  textures: {
    baseColor: 'character_BaseColor.webp',
    normal: mobileAssets ? './assets/optimized/mobile-normal.webp' : './assets/optimized/normal.2c8209d781a4.webp',
    orm: mobileAssets ? './assets/optimized/mobile-orm.webp' : './assets/optimized/orm.d17db0761971.webp',
  },
  defaultHeightMeters: 1.8,
};

export const CHARACTER_BODY_GROUPS = {
  head: ['Head_2', 'Neck_2'],
  torso: ['Torso', 'Abdomen', 'Hip'],
  rightArm: ['UpperArm_R', 'LowerArm_R', 'Hand_R'],
  leftArm: ['UpperArm_L', 'LowerArm_L', 'Hand_L'],
  rightHand: ['Hand_R'],
  leftHand: ['Hand_L'],
  hands: ['Hand_R', 'Hand_L'],
  legs: [
    'UpperLeg_R',
    'Kneecap_R',
    'LowerLeg_R',
    'KneeJoint_R',
    'Foot_R',
    'Toes_R',
    'UpperLeg_L',
    'Kneecap_L',
    'LowerLeg_L',
    'KneeJoint_L',
    'Foot_L',
    'Toes_L',
  ],
};

let cachedFbxPromise = null;
let cachedTexturesPromise = null;
const activeMaterials = new Set();

async function loadRigFallback(error) {
  console.warn('[OJO] FBX decoder fallback', error);
  const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
  const manager = new THREE.LoadingManager();
  const emptyPixel =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

  manager.setURLModifier((url) => {
    if (/\.(png|jpe?g|webp|tga|bmp|gif)(\?.*)?$/i.test(url)) {
      return emptyPixel;
    }
    return url;
  });

  return new FBXLoader(manager).loadAsync(CHARACTER_ASSET_CONFIG.fbxUrl);
}

function loadOptionalTexture(url, { srgb = false, fallback } = {}) {
  return new Promise((resolve) => {
    const loader = new THREE.TextureLoader();
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      () => resolve(fallback ? loadOptionalTexture(fallback, { srgb }) : null)
    );
  });
}

export function loadCharacterTextures({ bustCache = false, forceLoad = false } = {}) {
  if (!CHARACTER_ASSET_CONFIG.useExternalTextures && !forceLoad) {
    return Promise.resolve({
      baseColor: null,
      normal: null,
      roughness: null,
      metallic: null,
      emissive: null,
    });
  }

  if (!bustCache && cachedTexturesPromise) return cachedTexturesPromise;

  const suffix = bustCache ? `?v=${Date.now()}` : '';
  const dir = CHARACTER_ASSET_CONFIG.textureDir;
  const files = CHARACTER_ASSET_CONFIG.textures;

  cachedTexturesPromise = Promise.all([
    loadOptionalTexture(`${dir}/${files.baseColor}${suffix}`, { srgb: true }),
    loadOptionalTexture(`${files.normal}${suffix}`, { fallback: `${dir}/character_Normal.webp` }),
    loadOptionalTexture(`${files.orm}${suffix}`, { fallback: `${dir}/character_ORM.webp` }),
  ]).then(([baseColor, normal, orm]) => ({
    baseColor, normal, occlusion: orm, roughness: orm, metallic: orm,
  }));

  return cachedTexturesPromise;
}

export function applyTexturesToCharacterMaterial(material, texSet) {
  if (!material || !texSet) return;

  material.map = texSet.baseColor || null;
  material.color.setHex(texSet.baseColor ? 0xffffff : 0xd8d4ce);

  material.normalMap = texSet.normal || null;
  if (material.normalScale) {
    material.normalScale.set(1, 1);
  }

  material.aoMap = texSet.occlusion || null;
  material.roughnessMap = texSet.roughness || null;
  material.roughness = texSet.roughness ? 1.0 : 0.42;

  material.metalnessMap = texSet.metallic || null;
  material.metalness = texSet.metallic ? 1.0 : 0.08;

  material.emissiveMap = texSet.emissive || null;
  material.emissive.setHex(texSet.emissive ? 0xffffff : 0x000000);
  material.emissiveIntensity = texSet.emissive ? 1.0 : 0.0;

  material.needsUpdate = true;
}

export function createCharacterPBRMaterial(texSet, overrides = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xd8d4ce,
    roughness: 0.42,
    metalness: 0.08,
    ...overrides,
  });

  applyTexturesToCharacterMaterial(mat, texSet);
  activeMaterials.add(mat);
  return mat;
}

export async function reloadCharacterTextures() {
  const nextSet = await loadCharacterTextures({ bustCache: true, forceLoad: true });
  activeMaterials.forEach((mat) => {
    applyTexturesToCharacterMaterial(mat, nextSet);
  });
  return nextSet;
}

if (typeof window !== 'undefined') {
  window.__ojoReloadCharacterTextures = reloadCharacterTextures;
}

function fetchCharacterTemplate() {
  if (cachedFbxPromise) return cachedFbxPromise;

  cachedFbxPromise = decodeAsset('rig', CHARACTER_ASSET_CONFIG.fbxUrl)
    .then(model => new THREE.ObjectLoader().parse(model))
    .catch(loadRigFallback)
    .then(fbxRoot => {
      const curvesToRemove = [];
      const mappedUVs = new Set();
      fbxRoot.traverse((node) => {
        if (node.isLine || node.isLineSegments || node.type === 'Line') {
          curvesToRemove.push(node);
        } else if (node.isMesh) {
          if (node.geometry && !node.geometry.attributes.normal) {
            node.geometry.computeVertexNormals();
          }
          // Atlas 2x2 gerado por tools/prepare_character.py. Cada malha ocupa um UDIM.
          const uv = node.geometry.attributes.uv;
          if (uv && !mappedUVs.has(uv)) {
            const tile = Math.floor(uv.getX(0));
            for (let i = 0; i < uv.count; i++) {
              uv.setXY(i, (uv.getX(i) - tile + tile % 2) / 2,
                (uv.getY(i) + Math.floor(tile / 2)) / 2);
            }
            mappedUVs.add(uv);
          }
          node.frustumCulled = false;
          node.castShadow = true;
          node.receiveShadow = true;
        }
      });
      curvesToRemove.forEach((c) => c.parent?.remove(c));
      return fbxRoot;
    }).catch(error => {
      cachedFbxPromise = null;
      throw error;
    });

  return cachedFbxPromise;
}

export function preloadCharacterAssets() {
  return Promise.all([fetchCharacterTemplate(), loadCharacterTextures()]);
}

// Every instance starts from the same unscaled template.
const boundsCache = new WeakMap();
function restBounds(template, allMeshes) {
  if (boundsCache.has(template)) return boundsCache.get(template);
  const box = new THREE.Box3();
  const tmpVert = new THREE.Vector3();

  allMeshes.forEach((m) => {
    const posAttr = m.geometry?.getAttribute('position');
    if (!posAttr) return;
    for (let i = 0; i < posAttr.count; i++) {
      tmpVert.fromBufferAttribute(posAttr, i).applyMatrix4(m.matrixWorld);
      box.expandByPoint(tmpVert);
    }
  });

  if (box.isEmpty()) {
    box.set(new THREE.Vector3(-0.3, 0, -0.2), new THREE.Vector3(0.3, 1.8, 0.2));
  }
  boundsCache.set(template, box);
  return box;
}

function makeOrthonormalBasis(primaryY, hintPole) {
  const y = primaryY.clone().normalize();
  const z = hintPole.clone().addScaledVector(y, -hintPole.dot(y));
  if (z.lengthSq() < 1e-8) {
    z.set(0, 0, 1).addScaledVector(y, -y.z);
    if (z.lengthSq() < 1e-8) z.set(1, 0, 0);
  }
  z.normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  return new THREE.Matrix4().makeBasis(x, y, z);
}

export async function createCharacterInstance({
  targetHeight = CHARACTER_ASSET_CONFIG.defaultHeightMeters,
  anchor = 'feet',
  materialOverrides = {},
} = {}) {
  const [template, texSet] = await preloadCharacterAssets();

  // SkeletonUtils.clone preserva bindMatrix e boneInverses nativos do FBXLoader sem quebrar os encaixes
  const rigRoot = SkeletonUtils.clone(template);
  const sharedMaterial = createCharacterPBRMaterial(texSet, materialOverrides);

  const bones = {};
  const restQuats = {};
  const restWorldQuats = {};
  const parts = {};
  const allMeshes = [];

  rigRoot.traverse((node) => {
    if (node.isBone && !bones[node.name]) {
      bones[node.name] = node;
      bones[node.name.toLowerCase()] = node;
      restQuats[node.name] = node.quaternion.clone();
    }

    if (node.isMesh) {
      node.frustumCulled = false;
      node.material = sharedMaterial;
      parts[node.name] = node;
      allMeshes.push(node);
    }
  });

  // Mede os limites reais da personagem diretamente pelos vértices brutos em repouso
  rigRoot.updateMatrixWorld(true);
  const box = restBounds(template, allMeshes);

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const uniformScale = targetHeight / Math.max(0.001, size.y);

  // Aplica escala e centralização apenas no grupo pai (root), mantendo rigRoot intacto
  const root = new THREE.Group();
  root.name = 'OJO_Character_Root';
  root.scale.setScalar(uniformScale);
  root.position.set(
    -center.x * uniformScale,
    anchor === 'feet' ? -box.min.y * uniformScale : -center.y * uniformScale,
    -center.z * uniformScale
  );
  root.add(rigRoot);
  root.updateMatrixWorld(true);

  // O FBX contém juntas duplicadas e uma pose de controle diferente da pose da malha.
  // Reconstrói os pivôs da pose de bind no espaço comum da personagem.
  const torso = parts.Torso;
  const bindToWorld = torso.matrixWorld.clone().multiply(torso.bindMatrix.clone().invert());
  const pivots = new Map();
  for (const mesh of allMeshes) {
    if (!mesh.isSkinnedMesh) continue;
    mesh.skeleton.bones.forEach((bone, i) => {
      const bind = mesh.skeleton.boneInverses[i].clone().invert();
      pivots.set(bone.name, new THREE.Vector3().setFromMatrixPosition(bind).applyMatrix4(bindToWorld));
    });
  }
  rigRoot.traverse(node => {
    const pivot = pivots.get(node.name);
    if (node.isBone && pivot) node.position.copy(node.parent.worldToLocal(pivot.clone()));
  });
  root.updateMatrixWorld(true);
  for (const mesh of allMeshes) {
    if (!mesh.isSkinnedMesh) continue;
    // Inversas independentes por instância, inclusive com escalas diferentes.
    mesh.bind(new THREE.Skeleton(mesh.skeleton.bones), mesh.matrixWorld);
    mesh.boundingBox = mesh.boundingSphere = null;
  }

  const grip = {
    R: installFingerRig(parts.Hand_R,'R'),
    L: installFingerRig(parts.Hand_L,'L'),
  };
  function relaxHands(t) {
    grip.R(.105+.065*Math.sin(t*1.13));
    grip.L(.095+.055*Math.sin(t*.94+1.2));
  }
  const restBasisQuats = {};
  const defaultPole = new THREE.Vector3(0, 0, 1);
  const nextJoint = bone => bone.children.find(c => c.isBone && c.name !== bone.name);
  Object.keys(restQuats).forEach((name) => {
    const bone = bones[name];
    if (bone) {
      restWorldQuats[name] = bone.getWorldQuaternion(new THREE.Quaternion());
    const child = nextJoint(bone);
    if (!child) return;
    const dir = child.getWorldPosition(new THREE.Vector3()).sub(bone.getWorldPosition(new THREE.Vector3()));
    if (dir.lengthSq() > 1e-8) {
      restBasisQuats[name] = new THREE.Quaternion().setFromRotationMatrix(makeOrthonormalBasis(dir, defaultPole));
    }
    }
  });

  const tmpEuler = new THREE.Euler();
  const tmpQuat = new THREE.Quaternion();
  const tmpParentQ = new THREE.Quaternion();
  const tmpWorldQ = new THREE.Quaternion();
  const tmpSwingQ = new THREE.Quaternion();
  const pSelf = new THREE.Vector3();
  const pChild = new THREE.Vector3();
  const vCur = new THREE.Vector3();
  const vTgt = new THREE.Vector3();

  function setBoneOffsetEuler(boneName, rx = 0, ry = 0, rz = 0, order = 'YXZ') {
    const bone = bones[boneName];
    const baseQ = restQuats[boneName];
    if (!bone || !baseQ) return;
    tmpEuler.set(rx, ry, rz, order);
    tmpQuat.setFromEuler(tmpEuler);
    bone.quaternion.copy(baseQ).multiply(tmpQuat);
  }

  function dampBoneOffsetEuler(boneName, rx = 0, ry = 0, rz = 0, alpha = 0.12, order = 'YXZ') {
    const bone = bones[boneName];
    const baseQ = restQuats[boneName];
    if (!bone || !baseQ) return;
    tmpEuler.set(rx, ry, rz, order);
    tmpQuat.setFromEuler(tmpEuler).premultiply(baseQ);
    bone.quaternion.slerp(tmpQuat, alpha);
  }

  function applyWorldDeltaToBone(boneName, worldDeltaQuat) {
    const bone = bones[boneName];
    const restWorldQ = restWorldQuats[boneName];
    if (!bone || !restWorldQ || !bone.parent) return;

    bone.parent.updateWorldMatrix(true, false);
    bone.parent.getWorldQuaternion(tmpParentQ);

    tmpQuat.copy(worldDeltaQuat).multiply(restWorldQ);
    bone.quaternion.copy(tmpParentQ).invert().multiply(tmpQuat);
    bone.updateMatrixWorld(true);
  }

  /**
   * Alinha um osso ao ponto alvo no espaço do mundo pelo menor arco possível,
   * independente do eixo local ou PreRotation do Cinema 4D.
   */
  function swingBoneToward(boneName, targetWorldPos) {
    const bone = bones[boneName];
    if (!bone || !bone.parent) return;
    const childBone = nextJoint(bone);
    if (!childBone) return;

    bone.parent.updateWorldMatrix(true, false);
    bone.updateWorldMatrix(true, false);
    childBone.updateWorldMatrix(true, false);

    bone.getWorldPosition(pSelf);
    childBone.getWorldPosition(pChild);

    vCur.subVectors(pChild, pSelf);
    vTgt.subVectors(targetWorldPos, pSelf);
    if (vCur.lengthSq() < 1e-10 || vTgt.lengthSq() < 1e-10) return;

    vCur.normalize();
    vTgt.normalize();

    tmpSwingQ.setFromUnitVectors(vCur, vTgt);
    bone.getWorldQuaternion(tmpWorldQ);
    tmpWorldQ.premultiply(tmpSwingQ);

    bone.parent.getWorldQuaternion(tmpParentQ);
    bone.quaternion.copy(tmpParentQ).invert().multiply(tmpWorldQ);
    bone.updateMatrixWorld(true);
  }

  const tmpDeltaQ = new THREE.Quaternion();
  const tmpTargetBasisQ = new THREE.Quaternion();
  function aimBoneWithPole(boneName, targetWorldDir, poleWorldDir = defaultPole) {
    const bone = bones[boneName];
    const restBasisQ = restBasisQuats[boneName];
    const restWorldQ = restWorldQuats[boneName];
    if (!bone || !restBasisQ || !restWorldQ || !bone.parent) return;

    if (targetWorldDir.lengthSq() < 1e-8) return;

    bone.parent.updateWorldMatrix(true, false);
    bone.parent.getWorldQuaternion(tmpParentQ);

    const targetBasisMat = makeOrthonormalBasis(targetWorldDir, poleWorldDir);
    tmpTargetBasisQ.setFromRotationMatrix(targetBasisMat);

    tmpDeltaQ.copy(tmpTargetBasisQ).multiply(restBasisQ.clone().invert());
    tmpQuat.copy(tmpDeltaQ).multiply(restWorldQ);
    bone.quaternion.copy(tmpParentQ).invert().multiply(tmpQuat);
  }

  function getBoneWorldPos(boneName, out = new THREE.Vector3()) {
    const bone = bones[boneName];
    if (!bone) return out;
    bone.updateWorldMatrix(true, false);
    return bone.getWorldPosition(out);
  }

  function getBoneMidpoint(boneAName, boneBName, t = 0.5, out = new THREE.Vector3()) {
    const a = getBoneWorldPos(boneAName, new THREE.Vector3());
    const b = getBoneWorldPos(boneBName, new THREE.Vector3());
    return out.copy(a).lerp(b, t);
  }

  function resetPose(alpha = 1) {
    Object.keys(restQuats).forEach((name) => {
      const bone = bones[name];
      if (!bone) return;
      if (alpha >= 1) bone.quaternion.copy(restQuats[name]);
      else bone.quaternion.slerp(restQuats[name], alpha);
    });
  }

  function applyNaturalBreath(elapsedSec, intensity = 1) {
    relaxHands(elapsedSec);
    const breath = Math.sin(elapsedSec * 1.45) * intensity;
    const microSway = Math.cos(elapsedSec * 0.72) * intensity;

    setBoneOffsetEuler('Spine_1', breath * 0.012, microSway * 0.014, 0);
    setBoneOffsetEuler('Spine_2', breath * 0.018, microSway * 0.016, 0);
    setBoneOffsetEuler('Neck', -breath * 0.010, -microSway * 0.012, 0);
    setBoneOffsetEuler(
      'Head',
      -breath * 0.008 + Math.sin(elapsedSec * 0.9) * 0.012 * intensity,
      -microSway * 0.018,
      0
    );
    setBoneOffsetEuler('L_Shoulder_Ball', 0, 0, breath * 0.014);
    setBoneOffsetEuler('R_Shoulder_Ball', 0, 0, -breath * 0.014);
  }

  function getGroupMeshes(groupKey) {
    const names = CHARACTER_BODY_GROUPS[groupKey] || [];
    return names.map((n) => parts[n]).filter(Boolean);
  }

  function dispose() {
    parts.Hand_R.skeleton.dispose();
    parts.Hand_L.skeleton.dispose();
    activeMaterials.delete(sharedMaterial);
    sharedMaterial.dispose();
  }

  return {
    root,
    rigRoot,
    uniformScale,
    material: sharedMaterial,
    bones,
    restQuats,
    restWorldQuats,
    parts,
    allMeshes,
    setBoneOffsetEuler,
    dampBoneOffsetEuler,
    applyWorldDeltaToBone,
    swingBoneToward,
    aimBoneWithPole,
    getBoneWorldPos,
    getBoneMidpoint,
    resetPose,
    grip, relaxHands,
    applyNaturalBreath,
    getGroupMeshes,
    reloadTextures: reloadCharacterTextures,
    dispose,
  };
}

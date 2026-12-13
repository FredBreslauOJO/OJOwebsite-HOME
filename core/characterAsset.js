import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const CHARACTER_ASSET_CONFIG = {
  fbxUrl: './assets/3D_Objects/Character.fbx',
  textureDir: './assets/3D_Objects/CharacterTexture',
  // Altere para true quando salvar os PNGs exportados do Substance Painter em CharacterTexture/
  useExternalTextures: false,
  textures: {
    baseColor: 'character_BaseColor.png',
    normal: 'character_Normal.png',
    roughness: 'character_Roughness.png',
    metallic: 'character_Metallic.png',
    emissive: 'character_Emissive.png',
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

function createSilentFBXLoader() {
  const manager = new THREE.LoadingManager();
  const emptyPixel =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

  manager.setURLModifier((url) => {
    if (/\.(png|jpe?g|webp|tga|bmp|gif)(\?.*)?$/i.test(url)) {
      return emptyPixel;
    }
    return url;
  });

  return new FBXLoader(manager);
}

function loadOptionalTexture(url, { srgb = false } = {}) {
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
      () => resolve(null)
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
    loadOptionalTexture(`${dir}/${files.normal}${suffix}`, { srgb: false }),
    loadOptionalTexture(`${dir}/${files.roughness}${suffix}`, { srgb: false }),
    loadOptionalTexture(`${dir}/${files.metallic}${suffix}`, { srgb: false }),
    loadOptionalTexture(`${dir}/${files.emissive}${suffix}`, { srgb: true }),
  ]).then(([baseColor, normal, roughness, metallic, emissive]) => ({
    baseColor,
    normal,
    roughness,
    metallic,
    emissive,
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

  const loader = createSilentFBXLoader();
  cachedFbxPromise = new Promise((resolve, reject) => {
    loader.load(
      CHARACTER_ASSET_CONFIG.fbxUrl,
      (fbxRoot) => {
        const curvesToRemove = [];
        fbxRoot.traverse((node) => {
          if (node.isLine || node.isLineSegments || node.type === 'Line') {
            curvesToRemove.push(node);
          } else if (node.isMesh) {
            if (node.geometry && !node.geometry.attributes.normal) {
              node.geometry.computeVertexNormals();
            }
            node.frustumCulled = false;
            node.castShadow = true;
            node.receiveShadow = true;
          }
        });
        curvesToRemove.forEach((c) => c.parent?.remove(c));
        resolve(fbxRoot);
      },
      undefined,
      (err) => {
        cachedFbxPromise = null;
        reject(err);
      }
    );
  });

  return cachedFbxPromise;
}

export function preloadCharacterAssets() {
  return Promise.all([fetchCharacterTemplate(), loadCharacterTextures()]);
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

  const rigRoot = SkeletonUtils.clone(template);
  const sharedMaterial = createCharacterPBRMaterial(texSet, materialOverrides);

  const bones = {};
  const restQuats = {};
  const restWorldQuats = {};
  const restBasisQuats = {};
  const parts = {};
  const allMeshes = [];
  const skinnedMeshes = [];

  rigRoot.traverse((node) => {
    if (node.isBone) {
      bones[node.name] = node;
      bones[node.name.toLowerCase()] = node;
      restQuats[node.name] = node.quaternion.clone();
    }

    if (node.isMesh) {
      node.frustumCulled = false;
      node.material = sharedMaterial;
      parts[node.name] = node;
      allMeshes.push(node);
      if (node.isSkinnedMesh) {
        skinnedMeshes.push(node);
      }
    }
  });

  // Mede a altura real a partir dos ossos e da geometria bruta (evita distorção de SkinnedMesh.computeBoundingBox)
  rigRoot.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const tmpBoneWorld = new THREE.Vector3();

  Object.values(bones).forEach((b) => {
    b.getWorldPosition(tmpBoneWorld);
    box.expandByPoint(tmpBoneWorld);
  });

  allMeshes.forEach((m) => {
    if (!m.geometry) return;
    THREE.BufferGeometry.prototype.computeBoundingBox.call(m.geometry);
    if (m.geometry.boundingBox && !m.geometry.boundingBox.isEmpty()) {
      const meshBox = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
      box.union(meshBox);
    }
  });

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const rawHeight = Math.max(0.001, size.y);
  const uniformScale = targetHeight / rawHeight;

  const root = new THREE.Group();
  root.name = 'OJO_Character_Root';

  rigRoot.scale.setScalar(uniformScale);
  rigRoot.position.set(
    -center.x * uniformScale,
    anchor === 'feet' ? -box.min.y * uniformScale : -center.y * uniformScale,
    -center.z * uniformScale
  );
  root.add(rigRoot);
  root.updateMatrixWorld(true);

  // Recalcula bindMatrix e boneInverses já na escala final normalizada
  const boundSkeletons = new Set();
  skinnedMeshes.forEach((sm) => {
    if (!sm.skeleton) return;
    sm.updateWorldMatrix(true, false);
    if (!boundSkeletons.has(sm.skeleton)) {
      boundSkeletons.add(sm.skeleton);
      sm.skeleton.bones.forEach((b) => b.updateWorldMatrix(true, false));
      sm.skeleton.calculateInverses();
    }
    sm.bind(sm.skeleton, sm.matrixWorld);
    THREE.BufferGeometry.prototype.computeBoundingBox.call(sm.geometry);
    THREE.BufferGeometry.prototype.computeBoundingSphere.call(sm.geometry);
  });

  // Grava orientações de repouso estabilizadas por polo para controle de membros
  const pSelf = new THREE.Vector3();
  const pChild = new THREE.Vector3();
  const defaultPole = new THREE.Vector3(0, 0, 1);

  Object.keys(restQuats).forEach((name) => {
    const bone = bones[name];
    if (!bone) return;
    restWorldQuats[name] = bone.getWorldQuaternion(new THREE.Quaternion());
    const childBone = bone.children.find((c) => c.isBone);
    if (childBone) {
      bone.getWorldPosition(pSelf);
      childBone.getWorldPosition(pChild);
      const dir = pChild.clone().sub(pSelf);
      if (dir.lengthSq() > 1e-8) {
        const basisMat = makeOrthonormalBasis(dir, defaultPole);
        restBasisQuats[name] = new THREE.Quaternion().setFromRotationMatrix(basisMat);
      }
    }
  });

  const tmpEuler = new THREE.Euler();
  const tmpQuat = new THREE.Quaternion();
  const tmpParentQ = new THREE.Quaternion();
  const tmpDeltaQ = new THREE.Quaternion();
  const tmpTargetBasisQ = new THREE.Quaternion();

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
  }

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

  function resetPose(alpha = 1) {
    Object.keys(restQuats).forEach((name) => {
      const bone = bones[name];
      if (!bone) return;
      if (alpha >= 1) bone.quaternion.copy(restQuats[name]);
      else bone.quaternion.slerp(restQuats[name], alpha);
    });
  }

  function applyNaturalBreath(elapsedSec, intensity = 1) {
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
    activeMaterials.delete(sharedMaterial);
    sharedMaterial.dispose();
  }

  return {
    root,
    rigRoot,
    material: sharedMaterial,
    bones,
    restQuats,
    restWorldQuats,
    parts,
    allMeshes,
    setBoneOffsetEuler,
    dampBoneOffsetEuler,
    applyWorldDeltaToBone,
    aimBoneWithPole,
    getBoneWorldPos,
    resetPose,
    applyNaturalBreath,
    getGroupMeshes,
    reloadTextures: reloadCharacterTextures,
    dispose,
  };
}
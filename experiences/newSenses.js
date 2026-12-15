import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { applyGoldReflections } from '../core/studioStage.js';

const ROOT = './assets/3D_Objects/NewSenses/';
const PAIRS = [
  ['Space', 'Tesseract', 0x9acaff],
  ['Life', 'Leaf', 0x9ce7ab],
  ['Time', 'Moebius', 0xe1abf6],
];

export async function loadSculptures() {
  const { scene } = await new GLTFLoader().loadAsync(ROOT + 'NewSenses.glb');
  const loader = new THREE.TextureLoader();
  const meshes = {};
  const jobs = [];
  scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    const name = mesh.name;
    meshes[name] = mesh;
    jobs.push((async () => {
      const path = ROOT + 'Textures/' + name + '/' + name + '_';
      const [map, normalMap, orm] = await Promise.all(['BaseColor','Normal','ORM'].map(async kind => {
        const texture = await loader.loadAsync(path + kind + '.png');
        texture.flipY = false;
        return texture;
      }));
      map.colorSpace = THREE.SRGBColorSpace;
      const gold = name.startsWith('Podium_');
      mesh.material = new THREE.MeshStandardMaterial({
        map, normalMap, aoMap: orm, roughnessMap: orm, metalnessMap: orm,
        metalness: 1, roughness: 1, envMapIntensity: gold ? .46 : .82,
      });
      if (gold) applyGoldReflections(mesh.material);
    })());
  });
  await Promise.all(jobs);
  return meshes;
}

// A derangement prevents any piece from starting above its own answer.
export function shufflePieces() {
  return Math.random() < .5 ? [1, 2, 0] : [2, 0, 1];
}

export function createPuzzle(scene, meshes) {
  const targetSlots = [], grabbables = [], hitProxies = [];
  const top = -1.65, z = 0, travel = .27;
  const homes = [-3.8, 1.6, 7];
  const poses = [
    new THREE.Euler(.24, -.45, .06),
    new THREE.Euler(.12, -.18, -.53),
    new THREE.Euler(.27, .35, -.18),
  ];
  for (const [i, [id, name, tint]] of PAIRS.entries()) {
    const body = meshes['Podium_' + id], plate = meshes['Sensor_' + id];
    body.position.set(homes[i], top - 2.8, z);
    plate.position.set(homes[i], top + .13, z);
    plate.material.emissive.setHex(0xff6464);
    plate.material.emissiveIntensity = .23;
    scene.add(body, plate);
    const obj = meshes[name];
    obj.rotation.copy(poses[i]);
    obj.position.set(0, 0, 0);
    obj.material.emissive.setHex(tint);
    obj.material.emissiveIntensity = .07;
    const floorOffset = -new THREE.Box3().setFromObject(obj).min.y;
    const slot = {
      id, body, plate, tint, occupiedBy: null, pressure: 0, reject: 0,
      position: new THREE.Vector3(homes[i], top + .32 + floorOffset, z),
    };
    targetSlots.push(slot);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(1.82, 12, 10),
      new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData.ownerMesh = obj;
    obj.add(hit);
    hitProxies.push(hit);
    obj.userData = {
      id, lockedSlot: null, spawnPos: new THREE.Vector3(), targetPos: new THREE.Vector3(),
      homeQuat: obj.quaternion.clone(), targetQuat: obj.quaternion.clone(),
    };
    scene.add(obj);
    grabbables.push(obj);
  }

  function reset() {
    const order = shufflePieces();
    targetSlots.forEach(slot => {
      slot.occupiedBy = null;
      slot.reject = slot.pressure = 0;
      slot.plate.position.y = top + .13;
    });
    grabbables.forEach((obj, i) => {
      const data = obj.userData;
      data.lockedSlot = null;
      data.spawnPos.set(homes[order[i]], 3.45, z);
      obj.position.copy(data.spawnPos);
      data.targetPos.copy(data.spawnPos);
      obj.quaternion.copy(data.homeQuat);
      data.targetQuat.copy(data.homeQuat);
    });
  }

  function update(dt, held, hovered) {
    for (const slot of targetSlots) {
      slot.reject = Math.max(0, slot.reject - dt);
      const mat = slot.plate.material;
      if (slot.occupiedBy) {
        slot.pressure = Math.min(1, slot.pressure + dt / .42);
        const t = slot.pressure;
        const drop = travel * t * t * (3 - 2 * t);
        slot.plate.position.y = top + .13 - drop;
        slot.occupiedBy.userData.targetPos.y = slot.position.y - drop;
        mat.emissive.setHex(slot.tint);
        mat.emissiveIntensity = .48 + .45 * (1 - t);
      } else {
        mat.emissive.setHex(slot.reject ? 0xff2008 : 0xff6464);
        mat.emissiveIntensity = .23 + slot.reject * 1.6;
      }
    }
    for (const obj of grabbables) {
      obj.material.emissiveIntensity = obj === held ? .55 : obj.userData.lockedSlot ? .24 : obj === hovered ? .32 : .07;
    }
  }

  function dispose() {
    const textures = new Set();
    for (const obj of [...Object.values(meshes), ...hitProxies]) {
      for (const value of Object.values(obj.material)) if (value?.isTexture) textures.add(value);
      obj.material.dispose();
      obj.geometry.dispose();
    }
    textures.forEach(t => t.dispose());
  }
  reset();
  return { targetSlots, grabbables, hitProxies, reset, update, dispose };
}


import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { applyGoldReflections } from '../core/studioStage.js';

const ROOT = './assets/3D_Objects/NewSenses/';
const PAIRS = [
  ['Space', 'Tesseract', 0xe4ebf2],
  ['Life', 'Leaf', 0xf4dfa4],
  ['Time', 'Moebius', 0xf7be99],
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
        metalness: 1, roughness: 1, envMapIntensity: gold ? .46 : .78, fog: false,
      });
      if (gold || !name.startsWith('Sensor_')) applyGoldReflections(mesh.material, gold);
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
  const homes = [-5.2, 0, 5.2];
  const poses = [
    new THREE.Euler(.24, -.45, .06),
    new THREE.Euler(.12, -.18, -.53),
    new THREE.Euler(.27, .35, -.18),
  ];
  for (const [i, [id, name, tint]] of PAIRS.entries()) {
    const body = meshes['Podium_' + id], plate = meshes['Sensor_' + id];
    body.position.set(homes[i], top - 2.8, z);
    plate.position.set(homes[i], top + .13, z);
    plate.material.emissive.setHex(0xfff5e5);
    plate.material.emissiveIntensity = .04;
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
      restY: slot.position.y, returnFrom: new THREE.Vector3(),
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
      data.returnTime = null;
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
        mat.emissive.setHex(0xfff5e5);
        mat.emissiveIntensity = .04 + slot.reject * .45;
      }
    }
    for (const obj of grabbables) {
      const data = obj.userData;
      obj.material.emissiveIntensity = obj === held ? .16 : data.lockedSlot ? .08 : obj === hovered ? .1 : .015;
      if (held === obj) {
        data.returnTime = null;
        // Keep the held piece above the plate without locking it.
        const p = data.targetPos;
        for (const s of targetSlots) {
          if (Math.hypot(p.x - s.position.x, p.z) < 1.9) {
            p.y = Math.max(p.y, data.restY);
          }
        }
      } else if (data.returnTime != null) {
        const t = Math.min(1, (data.returnTime += dt) / .78);
        const ease = t * t * (3 - 2 * t);
        data.targetPos.lerpVectors(data.returnFrom, data.spawnPos, ease);
        data.targetPos.y += Math.sin(Math.PI * t) * (1.15 + .65 * Math.cos(2 * Math.PI * t));
        if (t === 1) data.returnTime = null;
      }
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


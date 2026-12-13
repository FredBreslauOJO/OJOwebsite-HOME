import * as THREE from 'three';

// Uma pintura por jornada. Os capítulos podem ser montados antes do primeiro toque.
let garden = null;
const followers = new WeakMap();

export function shareGarden(layers, character) {
  garden = layers ? { layers, scale: character.uniformScale } : null;
}

const edge = new THREE.Vector3(), normal = new THREE.Vector3(), across = new THREE.Vector3();
function frame(a,b,c,out) {
  edge.subVectors(b,a).normalize();
  normal.crossVectors(edge, across.subVectors(c,a)).normalize();
  across.crossVectors(normal,edge);
  return out.makeBasis(edge, across, normal);
}

// Guarda a orientação da superfície original e as coordenadas baricêntricas.
export function gardenAnchor(triangle, raw, base, u, v, point) {
  const a = new THREE.Vector3().fromArray(raw, base);
  const b = new THREE.Vector3().fromArray(raw, base+3);
  const c = new THREE.Vector3().fromArray(raw, base+6);
  return { ...triangle, u, v, point: point.clone(), inverse: frame(a,b,c,new THREE.Matrix4()).transpose() };
}

function attach(character) {
  const group = new THREE.Group();
  group.name = 'Augmented Senses';
  group.scale.setScalar(1 / garden.scale);
  character.root.add(group);
  const layers = Object.values(garden.layers).map(source => {
    const geometry = source.mesh.geometry.clone();
    const material = source.mesh.material.clone();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    group.add(mesh);
    const attrs = geometry.attributes;
    for (const key of ['aRootPos','aRootNorm','aRootTan','aState']) attrs[key].setUsage(THREE.DynamicDrawUsage);
    return { source, attrs, mesh };
  });
  const follower = { garden, group, layers, time: layers[0].source.mesh.material.uniforms.uTime.value };
  followers.set(character, follower);
  return follower;
}

export function releaseGarden(character) {
  const follower = followers.get(character);
  if (!follower) return;
  follower.group.removeFromParent();
  for (const {mesh} of follower.layers) {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  followers.delete(character);
}

const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
const point = new THREE.Vector3(), tmp = new THREE.Vector3();
const inv = new THREE.Matrix4(), rotation = new THREE.Matrix4();
const transforms = new Map();

export function followGarden(character, dt) {
  if (!character) return;
  let follower = followers.get(character);
  if (follower && follower.garden !== garden) {
    releaseGarden(character);
    follower = null;
  }
  if (!garden) return;
  if (!follower) follower = attach(character);
  follower.time += dt;
  character.root.parent.updateWorldMatrix(true, false);
  character.root.updateMatrixWorld(true);
  inv.copy(follower.group.matrixWorld).invert();
  transforms.clear();
  for (const {source, attrs, mesh} of follower.layers) {
    mesh.material.uniforms.uTime.value = follower.time;
    const original = source.mesh.geometry.attributes;
    let previous = null;
    mesh.visible = false;
    for (let i=0; i<source.count; i++) {
      if (source.aState[2*i] <= 0.003) continue;
      mesh.visible = true;
      const anchor = source.anchors[i];
      if (previous !== anchor) {
        const {name,i0,i1,i2,u,v} = anchor;
        const part = character.parts[name];
        if (!transforms.has(name)) transforms.set(name, new THREE.Matrix4().multiplyMatrices(inv, part.matrixWorld));
        const matrix = transforms.get(name);
        part.getVertexPosition(i0,a).applyMatrix4(matrix);
        part.getVertexPosition(i1,b).applyMatrix4(matrix);
        part.getVertexPosition(i2,c).applyMatrix4(matrix);
        frame(a,b,c,rotation).multiply(anchor.inverse);
        point.copy(a).multiplyScalar(1-u-v).addScaledVector(b,u).addScaledVector(c,v);
        previous = anchor;
      }
      // Mantém o pequeno deslocamento de cada ponta dentro de um mesmo cristal.
      tmp.fromBufferAttribute(original.aRootPos,i).sub(anchor.point).applyMatrix4(rotation).add(point);
      attrs.aRootPos.setXYZ(i,tmp.x,tmp.y,tmp.z);
      for (const key of ['aRootNorm','aRootTan']) {
        tmp.fromBufferAttribute(original[key],i).transformDirection(rotation);
        attrs[key].setXYZ(i,tmp.x,tmp.y,tmp.z);
      }
    }
    if (!mesh.visible) continue;
    attrs.aState.array.set(source.aState);
    attrs.aState.needsUpdate = attrs.aRootPos.needsUpdate = attrs.aRootNorm.needsUpdate = attrs.aRootTan.needsUpdate = true;
  }
}

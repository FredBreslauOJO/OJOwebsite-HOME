import * as THREE from 'three';
import { fingerSkin } from './fingerSkin.js';

// FBXLoader splits vertices at UV seams. Match source positions instead of
// assuming Blender and Three share vertex ordering or vertex counts.
const key=(x,y,z)=>Math.round(x)+','+Math.round(y)+','+Math.round(z);
const skins=new WeakMap();
function weightedGeometry(source,side) {
  if(skins.has(source)) return skins.get(source);
  const weights=new Map(fingerSkin[side].weights.map(row=>[key(...row),row]));
  const p=source.attributes.position;
  const indices=new THREE.Uint16BufferAttribute(new Uint16Array(p.count*4),4);
  const values=new THREE.Float32BufferAttribute(new Float32Array(p.count*4),4);
  const matched=new Set();
  for(let i=0;i<p.count;i++) {
    const row=weights.get(key(p.getX(i)*1e4,p.getY(i)*1e4,p.getZ(i)*1e4));
    if(!row) { values.setX(i,1); continue; }
    matched.add(row);
    for(let j=3;j<row.length;j+=2) {
      const k=i*4+(j-3)/2;
      // Preserve slot 1 for the original hand end control.
      indices.array[k]=row[j] ? row[j]+1 : 0;
      values.array[k]=row[j+1];
    }
  }
  if(matched.size!==weights.size) throw new Error('Rebuild hand rig for changed FBX '+side+' '+matched.size+'/'+weights.size);
  const geometry=source.clone();
  geometry.setAttribute('skinIndex',indices);
  geometry.setAttribute('skinWeight',values);
  skins.set(source,geometry);
  return geometry;
}

export function installFingerRig(mesh,side) {
  const [wrist,end]=mesh.skeleton.bones;
  const joints=[wrist], channels=[];
  mesh.geometry=weightedGeometry(mesh.geometry,side);
  mesh.normalizeSkinWeights();
  for(const [name,parent,origin,axis,degrees] of fingerSkin[side].bones) {
    const bone=new THREE.Bone();
    bone.name=name;
    const local=joints[parent].matrixWorld.clone().invert().multiply(mesh.matrixWorld);
    bone.position.fromArray(origin).applyMatrix4(local);
    bone.quaternion.setFromRotationMatrix(local.extractRotation(local));
    joints[parent].add(bone);
    bone.updateMatrixWorld(true);
    joints.push(bone);
    channels.push({bone,rest:bone.quaternion.clone(),axis:new THREE.Vector3(...axis),
      angle:THREE.MathUtils.degToRad(degrees)});
  }
  mesh.bind(new THREE.Skeleton([wrist,end,...joints.slice(1)]),mesh.matrixWorld);
  const delta=new THREE.Quaternion();
  return amount=>{
    const t=THREE.MathUtils.clamp(amount,0,1);
    for(const c of channels) {
      delta.setFromAxisAngle(c.axis,c.angle*t);
      c.bone.quaternion.copy(c.rest).multiply(delta);
    }
  };
}

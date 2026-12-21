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
  // Palm normal in the source right hand's mesh coordinates (build_hand_rig.T).
  const normal=new THREE.Vector3(6.84953,-7.49704,-1.437252).normalize();
  const spread=new THREE.Quaternion();
  const extraFlex=[0,3,22,27];
  const fan=[-6,-1,4,10,-24];
  const relaxed=[.04,.09,.20,.29,.06];
  return (amount,reach,open,variation,turn)=>{
    const t=THREE.MathUtils.clamp(amount,0,1);
    for(const [i,c] of channels.entries()) {
      let angle=c.angle*t;
      let lateral=0;
      if(reach!==undefined && side==='R') {
        const digit=i>>2, joint=i%4;
        const thumb=digit===4;
        const delay=thumb ? .54 : (3-digit)*(.035+.025*variation)+joint*.024;
        const lag=open>0 ? (thumb?0:digit*.065+.12) : delay;
        const grip=THREE.MathUtils.smoothstep(t,lag,1);
        const wide=reach*(1-grip)+turn*open;
        const idle=relaxed[digit]*(1-turn)*(1-reach);
        angle=c.angle*(idle*(1-grip)+grip);
        if(!thumb) {
          const extend=(joint===1 || joint===2) ? (digit<2?13:6)*wide : 0;
          angle+=THREE.MathUtils.degToRad(extraFlex[joint]*grip-extend);
        }
        if(joint===(thumb?0:1))
          lateral=THREE.MathUtils.degToRad(fan[digit]*(.22+.78*wide)*(1-grip));
      }
      delta.setFromAxisAngle(c.axis,angle);
      if(lateral) delta.premultiply(spread.setFromAxisAngle(normal,lateral));
      c.bone.quaternion.copy(c.rest).multiply(delta);
    }
  };
}

import { handDetail } from './handDetail.js';
import * as THREE from 'three';

export function createPalm(character) {
  const V=THREE.Vector3, Q=THREE.Quaternion;
  const root=new THREE.Group(), marker=new THREE.Group();
  const {Hand_R:hand, LowerArm_R:arm, UpperArm_R:upper}=character.parts;
  for(const mesh of character.allMeshes) mesh.visible=[hand,arm,upper].includes(mesh);
  const base=hand.geometry;
  const detail=handDetail(base);
  hand.geometry=detail;
  function dispose() {
    hand.geometry=base;
    detail.dispose();
  }
  const wrist=hand.skeleton.bones[0], elbow=arm.skeleton.bones[0], shoulder=upper.skeleton.bones[0];
  const position=b=>b.getWorldPosition(new V());
  const rotation=b=>b.getWorldQuaternion(new Q());
  const a=position(shoulder), b=position(elbow), pivot=position(wrist);
  const upperDir=b.clone().sub(a), lowerDir=pivot.clone().sub(b);
  const L=upperDir.length(), R=lowerDir.length();
  upperDir.normalize();
  lowerDir.normalize();
  const forward=position(hand.skeleton.bones[1]).sub(pivot).normalize();
  const normal=new V(0,0,1).cross(forward).normalize();
  const thumb=forward.clone().cross(normal);
  const basis=new THREE.Matrix4().makeBasis(thumb,forward,normal).setPosition(pivot).invert();
  const handRest=new Q().setFromRotationMatrix(basis).multiply(rotation(wrist));
  const shoulderRest=rotation(shoulder), elbowRest=rotation(elbow);
  const shoulderParent=rotation(shoulder.parent).invert();
  const wristParentQ=rotation(wrist.parent).invert().multiply(elbowRest);
  const anchor=new V(.155,-.218,.012);
  const mount=new THREE.Group();
  mount.position.copy(anchor).sub(a);
  mount.add(character.root);
  root.add(mount,marker);

  // Analytic two-link IK. No translations or scaling of bones.
  const line=new V(), pole=new V(), joint=new V(), lower=new V(), finger=new V();
  const upQ=new Q(), lowQ=new Q(), correction=new Q(), twist=new Q();
  const transverse=new V(), desired=new V(), axis=new V();
  function frameArm(reach=0) {
    line.subVectors(marker.position,anchor);
    const d=THREE.MathUtils.clamp(line.length(),.19,L+R-.007);
    line.normalize();
    marker.position.copy(anchor).addScaledVector(line,d);
    const along=(L*L-R*R+d*d)/(2*d);
    pole.set(.56-.48*reach,-1,.12).projectOnPlane(line).normalize();
    joint.copy(line).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,L*L-along*along)));
    lower.subVectors(marker.position,anchor).sub(joint).normalize();
    upQ.setFromUnitVectors(upperDir,joint.normalize()).multiply(shoulderRest);
    shoulder.quaternion.copy(shoulderParent).multiply(upQ);

    // Limit wrist deflection, and roll the forearm along with the hand.
    // Forearm in palm coordinates. Bound radial and ulnar deviation
    // separately from flexion, leaving twist to the forearm.
    finger.copy(lower).applyQuaternion(correction.copy(marker.quaternion).invert());
    const deviation=THREE.MathUtils.clamp(Math.atan2(finger.x,finger.y),-.33,.50);
    const flexion=THREE.MathUtils.clamp(Math.atan2(finger.z,finger.y),-.61,.61);
    desired.set(Math.tan(deviation),1,Math.tan(flexion)).normalize();
    marker.quaternion.multiply(correction.setFromUnitVectors(desired,finger));
    lowQ.setFromUnitVectors(lowerDir,lower);
    transverse.copy(thumb).applyQuaternion(lowQ).projectOnPlane(lower).normalize();
    desired.set(1,0,0).applyQuaternion(marker.quaternion).projectOnPlane(lower).normalize();
    const roll=Math.atan2(axis.crossVectors(transverse,desired).dot(lower),transverse.dot(desired));
    twist.setFromAxisAngle(lower,roll);
    lowQ.premultiply(twist).multiply(elbowRest);
    elbow.quaternion.copy(upQ).invert().multiply(lowQ);
    wrist.quaternion.copy(wristParentQ).multiply(twist.copy(lowQ).invert()).multiply(marker.quaternion).multiply(handRest);
  }
  return {root,marker,curl:character.grip.R,frameArm,dispose};
}

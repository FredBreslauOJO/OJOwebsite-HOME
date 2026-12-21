import * as THREE from 'three';

export function createPalm(character) {
  const V=THREE.Vector3, Q=THREE.Quaternion;
  const root=new THREE.Group(), marker=new THREE.Group();
  const {Hand_R:hand, LowerArm_R:arm, UpperArm_R:upper}=character.parts;
  for(const mesh of character.allMeshes) mesh.visible=[hand,arm,upper].includes(mesh);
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
  function frameArm() {
    line.subVectors(marker.position,anchor);
    const d=THREE.MathUtils.clamp(line.length(),.19,L+R-.007);
    line.normalize();
    marker.position.copy(anchor).addScaledVector(line,d);
    const along=(L*L-R*R+d*d)/(2*d);
    pole.set(.56,-1,.12).projectOnPlane(line).normalize();
    joint.copy(line).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,L*L-along*along)));
    lower.subVectors(marker.position,anchor).sub(joint).normalize();
    upQ.setFromUnitVectors(upperDir,joint.normalize()).multiply(shoulderRest);
    shoulder.quaternion.copy(shoulderParent).multiply(upQ);

    // Limit wrist deflection, and roll the forearm along with the hand.
    finger.set(0,1,0).applyQuaternion(marker.quaternion);
    const bend=finger.angleTo(lower);
    if(bend>.86) {
      correction.setFromUnitVectors(finger,lower).slerp(identity,.86/bend);
      marker.quaternion.premultiply(correction);
    }
    lowQ.setFromUnitVectors(lowerDir,lower);
    transverse.copy(thumb).applyQuaternion(lowQ).projectOnPlane(lower).normalize();
    desired.set(1,0,0).applyQuaternion(marker.quaternion).projectOnPlane(lower).normalize();
    const roll=Math.atan2(axis.crossVectors(transverse,desired).dot(lower),transverse.dot(desired));
    twist.setFromAxisAngle(lower,roll);
    lowQ.premultiply(twist).multiply(elbowRest);
    elbow.quaternion.copy(upQ).invert().multiply(lowQ);
    wrist.quaternion.copy(wristParentQ).multiply(twist.copy(lowQ).invert()).multiply(marker.quaternion).multiply(handRest);
  }
  const identity=new Q();

  // The exported hand has no finger bones. Use joint rotations in bind
  // space, distal first, preserving the curved resting shape of the FBX.
  const geo=hand.geometry=hand.geometry.clone();
  const toPalm=basis.clone().multiply(hand.matrixWorld);
  const fromPalm=toPalm.clone().invert();
  const normalBack=new THREE.Matrix3().getNormalMatrix(fromPalm);
  const p=geo.attributes.position, normals=geo.attributes.normal;
  const rest=p.clone().applyMatrix4(toPalm);
  const restNormals=normals.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(toPalm));
  const point=new V(), n=new V();
  const smooth=THREE.MathUtils.smoothstep;
  const X=new V(1,0,0), Y=new V(0,1,0);
  const hinge=new V(), q=new Q();
  function rotate(axis,angle,x,y,z) {
    if(!angle) return;
    hinge.set(x,y,z);
    q.setFromAxisAngle(axis,angle);
    point.sub(hinge).applyQuaternion(q).add(hinge);
    n.applyQuaternion(q);
  }
  let last=-1;
  function curl(amount) {
    if(Math.abs(amount-last)<.001) return;
    last=amount;
    for(let i=0;i<p.count;i++) {
      point.fromBufferAttribute(rest,i);
      n.fromBufferAttribute(restNormals,i);
      const {x,y}=point;
      if(y<.034) continue;
      const thumbWeight=smooth(x,.016+smooth(y,.042,.078)*.016,.041)*(1-smooth(y,.106,.11));
      const short=smooth(-x,.018,.039);
      const z=.008-.18*x;
      const flex=amount*(1-thumbWeight);
      rotate(X,.31*flex*smooth(y,.123-.018*short,.158-.018*short),0,.14-.018*short,z+.025);
      rotate(X,.67*flex*smooth(y,.098-.01*short,.136-.01*short),0,.116-.01*short,z+.007);
      rotate(X,.86*flex*smooth(y,.057,.108),0,.084,z);
      const opposition=amount*thumbWeight*smooth(y,.035,.091);
      rotate(X,.26*opposition,0,.074,.022);
      rotate(Y,-.72*opposition,.023,.042,.006);
      point.applyMatrix4(fromPalm);
      n.applyNormalMatrix(normalBack);
      p.setXYZ(i,point.x,point.y,point.z);
      normals.setXYZ(i,n.x,n.y,n.z);
    }
    p.needsUpdate=normals.needsUpdate=true;
  }
  return {root,marker,curl,frameArm,dispose(){geo.dispose();}};
}

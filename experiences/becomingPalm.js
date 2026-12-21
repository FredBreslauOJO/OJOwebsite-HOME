import * as THREE from 'three';

// Character_Painter_23 has a single rigid Hand_R. Work on private copies in
// wrist space (thumb +X, fingertips +Y, palm normal +Z), preserving its UVs.
export function createPalm(character) {
  const root = new THREE.Group();
  const [hand, arm] = ['Hand_R', 'LowerArm_R'].map(name => {
    const part = character.parts[name];
    const geometry = part.geometry.clone().applyMatrix4(part.matrixWorld);
    const mesh = new THREE.Mesh(geometry, character.material);
    mesh.frustumCulled = false;
    root.add(mesh);
    return geometry;
  });
  hand.computeBoundingBox();
  const size = hand.boundingBox.getSize(new THREE.Vector3());
  const wrist = hand.boundingBox.min.clone().addScaledVector(
    new THREE.Vector3(.80, .92, .62).multiply(size), 1);
  const basis = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0,0,1), new THREE.Vector3(-.46,-.888,0),
    new THREE.Vector3(.888,-.46,0)
  ).invert();
  for (const geo of [hand, arm]) {
    const scale = .169 / size.y;
    geo.translate(-wrist.x,-wrist.y,-wrist.z).scale(scale,scale,scale).applyMatrix4(basis);
  }

  // Keep the elbow below the viewport, even for a high reach. The first
  // two centimetres stay fixed so the wrist seam never separates.
  const forearm = arm.attributes.position;
  const bind = forearm.array.slice();
  const elbow = new THREE.Vector3();
  const inverse = new THREE.Quaternion();
  function frameArm(halfHeight, depth) {
    elbow.set(.13, -halfHeight*1.36, -depth*.58)
      .sub(root.position).applyQuaternion(inverse.copy(root.quaternion).invert());
    for (let i=0; i<forearm.count; i++) {
      const j=i*3;
      const weight=Math.max(0,(-bind[j+1]-.02)/.20);
      forearm.setXYZ(i,bind[j]+weight*(elbow.x-.028),
        bind[j+1]+weight*(elbow.y+.22),bind[j+2]+weight*(elbow.z-.085));
    }
    forearm.needsUpdate=true;
  }

  const p = hand.attributes.position;
  const rest = p.array.slice(), normals = hand.attributes.normal;
  const originalNormals = normals.array.slice();
  let last = -1;
  function curl(amount) {
    if (Math.abs(amount-last) < .001) return;
    last = amount;
    for (let i=0; i<p.count; i++) {
      const j=i*3, x=rest[j], y=rest[j+1], z=rest[j+2];
      // The thumb crosses the palm later than the four curling fingers.
      const thumb = THREE.MathUtils.smoothstep(x,.025,.037);
      const bend = amount * (1 + .08*Math.sin(x*140)) * (1-.85*thumb);
      const start = .077 - Math.max(0,-x)*.23;
      const length = Math.max(0,y-start);
      const angle = 4.4*bend*length/.096;
      const offset = z - amount*THREE.MathUtils.smoothstep(y,.08,.17)*.024;
      const radius = .096/(4.4*bend || 1);
      const c=Math.cos(angle), s=Math.sin(angle);
      const fold = thumb*amount*amount*THREE.MathUtils.smoothstep(y,.018,.082);
      const spread = (1-amount)*THREE.MathUtils.smoothstep(y,.055,.16);
      p.setXYZ(i, x*(1+.34*spread)-.045*fold,
        angle ? start+(radius-offset)*s : y,
        offset*c+radius*(1-c)+.026*fold);
      const ny=originalNormals[j+1], nz=originalNormals[j+2];
      normals.setXYZ(i,originalNormals[j],ny*c-nz*s,ny*s+nz*c);
    }
    p.needsUpdate = normals.needsUpdate = true;
  }
  return { root, curl, frameArm, dispose() { hand.dispose(); arm.dispose(); } };
}

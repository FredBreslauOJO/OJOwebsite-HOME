import * as THREE from 'three';

// Uma pintura por jornada. Os capítulos podem ser montados antes do primeiro toque.
let garden = null;
const followers = new WeakMap();

// The growth shaders place each instance on the animated skin. The default
// depth material would draw all of them at the origin, including hidden buds.
export function enableGrowthShadows(mesh) {
  const mat = mesh.material;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.customDepthMaterial = new THREE.ShaderMaterial({
    uniforms: mat.uniforms,
    vertexShader: mat.vertexShader,
    side: THREE.DoubleSide,
    fragmentShader: `
      #include <packing>
      void main() { gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }
    `,
  });
  const uniforms = {
    gardenDepth: {value:null},
    gardenProjection: {value:new THREE.Matrix4()},
    gardenTexel: {value:0},
    gardenKey: {value:new THREE.Vector3(-1,.65,.4).normalize()},
  };
  mesh.onBeforeRender = (renderer,scene) => {
    const light=scene.getObjectByName('OJO portrait key');
    const shadow=light?.shadow;
    uniforms.gardenTexel.value=shadow?.map ? 1/shadow.mapSize.x : 0;
    if (!shadow?.map) return;
    uniforms.gardenDepth.value=shadow.map.texture;
    uniforms.gardenProjection.value.copy(shadow.matrix);
    uniforms.gardenKey.value.subVectors(light.position,light.target.position).normalize();
  };
  mat.onBeforeCompile = shader => {
    shader.uniforms = {...shader.uniforms, ...uniforms};
    shader.fragmentShader = `
      #include <packing>
      uniform sampler2D gardenDepth;
      uniform mat4 gardenProjection;
      uniform float gardenTexel;
      uniform vec3 gardenKey;
    ` + shader.fragmentShader.replace(/void\s+main\s*\(\s*\)/, 'void shadeGrowth()') + `
      void main(){
        shadeGrowth();
        if(gardenTexel<=0.) return;
        vec3 p=(gardenProjection*vec4(vWorldPos,1.)).xyz;
        if(any(lessThan(p,vec3(0.))) || any(greaterThan(p,vec3(1.)))) return;
        float visibility=0.;
        for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){
          float d=unpackRGBAToDepth(textureLod(gardenDepth,p.xy+vec2(float(x),float(y))*gardenTexel,0.0));
          visibility+=step(p.z-.85*gardenTexel,d)/9.;
        }
        gl_FragColor.rgb*=mix(.44,1.,visibility);
      }
    `;
  };
}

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
    enableGrowthShadows(mesh);
    mesh.frustumCulled = false;
    group.add(mesh);
    const attrs = geometry.attributes;
    for (const key of ['aRootPos','aRootNorm','aRootTan','aState','aMeta']) attrs[key].setUsage(THREE.DynamicDrawUsage);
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
    mesh.customDepthMaterial.dispose();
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
  updateGardenAnchors(character, follower.group, follower.layers, follower.time);
}

// Use the same skinning pass in the full-body reveal and the following acts.
export function updateGardenAnchors(character, group, layers, time) {
  inv.copy(group.matrixWorld).invert();
  transforms.clear();
  for (const {source, attrs, mesh} of layers) {
    mesh.material.uniforms.uTime.value = time;
    const original = source.restAttributes || source.mesh.geometry.attributes;
    const painting = mesh === source.mesh;
    let previous = null;
    // Keep the source indices stable for painting. Followers draw only grown instances.
    let visibleCount = 0;
    const meta = source.mesh.geometry.attributes.aMeta;
    if (!painting) mesh.visible = false;
    for (let i=0; i<source.count; i++) {
      if (source.aState[2*i] <= 0.003 || meta.getY(i) <= 0.0005) continue;
      const dst = painting ? i : visibleCount++;
      if (!painting) {
        attrs.aMeta.copyAt(dst, meta, i);
        attrs.aState.setXY(dst, source.aState[2*i], source.aState[2*i+1]);
      }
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
      attrs.aRootPos.setXYZ(dst,tmp.x,tmp.y,tmp.z);
      for (const key of ['aRootNorm','aRootTan']) {
        tmp.fromBufferAttribute(original[key],i).transformDirection(rotation);
        attrs[key].setXYZ(dst,tmp.x,tmp.y,tmp.z);
      }
    }
    if (!painting) {
      mesh.geometry.instanceCount = visibleCount;
      attrs.aMeta.needsUpdate = true;
    }
    if (!mesh.visible) continue;
    attrs.aState.needsUpdate = attrs.aRootPos.needsUpdate = attrs.aRootNorm.needsUpdate = attrs.aRootTan.needsUpdate = true;
  }
}

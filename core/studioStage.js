import { mobileAssets } from './mobileProfile.js';
import { mountSplats } from './stageSplats.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { decodeAsset } from './assetDecoder.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

// C4D in metres, Z reversed. Map the suspended feet to each chapter's existing rig.
const mounts = {
  hero: [1, 0, 0], concept: [1, .11, 0], face: [1, 0, 0],
  marionette: [1.75, 0, -1.41], archive: [2.35 / 1.8, 0, -1.175],
  token: [1, 0, -.9], footer: [1, 0, -.9],
};
let assets, noise, bedAsset;
const backgroundLight = .36;
const dimmed = new WeakMap();

// Keep the HDRI and foreground lighting intact, including during crossfades.
function dimBackground(material) {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-dim';
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this,shader,renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <tonemapping_fragment>',
      'gl_FragColor.rgb *= '+backgroundLight+';\n#include <tonemapping_fragment>');
  };
}

function stageClone(source, dark) {
  const group = source.clone();
  if (dark) group.traverse(o => {
    if (!o.isMesh) return;
    const src = o.material;
    if (!dimmed.has(src)) {
      const mat = src.clone();
      mat.onBeforeCompile = src.onBeforeCompile;
      dimBackground(mat);
      dimmed.set(src,mat);
    }
    o.material = dimmed.get(src);
  });
  return group;
}

// Shared across chapters. RockBorder.glb is in metres, with the source origin intact.
let borderAsset;
function loadRockBorder() {
  if (borderAsset) return borderAsset;
  const loader = new THREE.TextureLoader();
  const path = './assets/3D_Objects/RockBorder';
  borderAsset = Promise.all([
    new GLTFLoader().loadAsync(path+'.glb'),
    loader.loadAsync(path+'.webp'),
    loader.loadAsync(path+'Normal.webp').catch(error => {
      console.warn('OJO rock normal', error);
      return null;
    }),
  ]).then(([{scene}, map, normalMap]) => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.flipY = false;
    map.anisotropy = 4;
    if (normalMap) normalMap.flipY = false;
    const material = new THREE.MeshStandardMaterial({
      map, normalMap, normalScale: new THREE.Vector2(.68,.68),
      roughness: .88, metalness: 0, side: THREE.DoubleSide,
    });
    scene.traverse(o => { if (o.isMesh) o.material = material; });
    return scene;
  });
  return borderAsset;
}

function loadStage() {
  if (assets) return assets;
  const path = mobileAssets ? './assets/optimized/mobile-studio.exr' : './assets/optimized/studio.58997e80c224.exr';
  const light = decodeAsset('light', path).then(image => {
    const tex = new THREE.DataTexture(image.data, image.width, image.height, image.format, image.type);
    tex.colorSpace = image.colorSpace;
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }).catch(async error => {
    console.warn('[OJO] HDRI decoder fallback', error);
    const { EXRLoader } = await import('three/addons/loaders/EXRLoader.js');
    const loader = new EXRLoader();
    return loader.loadAsync(path).catch(() => loader.loadAsync('./assets/Environment_HDRI0000.exr'));
  }).then(tex => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    return tex;
  });
  const props = new GLTFLoader().loadAsync('./assets/3D_Objects/StageProps.glb').then(({ scene }) => {
    scene.traverse(mesh => {
      if (!mesh.isMesh) return;
      const dark = mesh.name === 'Column' || mesh.name.startsWith('Fillet');
      mesh.material = new THREE.MeshStandardMaterial({
        color: dark ? 0x764c33 : 0xb88451, metalness: .985,
        roughness: dark ? .17 : .125, envMapIntensity: dark ? .29 : .46,
      });
      mesh.material.roughnessMap = grain();
      // Approximate the dark ground reflected in the metal below the horizon.
      // The garden itself isn't present in the static environment map.
      applyGoldReflections(mesh.material);
    });
    return scene;
  });
  assets = Promise.allSettled([light, props]);
  return assets;
}

function grain() {
  if (noise) return noise;
  const data = new Uint8Array(256 * 256 * 4);
  let seed = 47;
  for (let i = 0; i < data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
    data[i + 1] = 190 + (seed >>> 26);
    data[i + 2] = (seed >>> 16) & 255;
    data[i + 3] = 255;
  }
  noise = new THREE.DataTexture(data, 256, 256);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.magFilter = noise.minFilter = THREE.LinearFilter;
  noise.needsUpdate = true;
  return noise;
}

const ripple = `
  uniform float stageTime;
  uniform sampler2D grainMap;
  float cloud(vec2 p) {
    return .5*texture2D(grainMap,p).r + .27*texture2D(grainMap,p*2.13).b
      + .15*texture2D(grainMap,p*4.31).r + .08*texture2D(grainMap,p*9.13).b;
  }
`;

function makeWater(time, hero) {
  const size = hero ? 768 : 384;
  const water = new Reflector(new THREE.CircleGeometry(26, 256), {
    textureWidth: size, textureHeight: size, multisample: 0, clipBias: .001,
  });
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, .1, -4);
  const mat = water.material;
  mat.uniforms.stageTime = time;
  mat.uniforms.grainMap = { value: grain() };
  mat.vertexShader = `
    uniform mat4 textureMatrix;
    varying vec4 projected;
    varying vec2 surface;
    void main() {
      projected = textureMatrix * vec4(position,1.);
      surface = position.xy;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    }`;
  mat.fragmentShader = ripple + `
    uniform sampler2D tDiffuse;
    varying vec4 projected;
    varying vec2 surface;
    void main() {
      vec2 p = surface * vec2(.046,.32);
      float t = stageTime*.005;
      float n = cloud(p+vec2(t,-t))-.5;
      float m = cloud(p*1.7+vec2(-t,t*.7))-.5;
      float fine = cloud(p*vec2(2.1,5.8)+vec2(t,-t*2.))-.5;
      vec2 uv = projected.xy/projected.w + vec2(n*.018,m*.052+fine*.023);
      vec3 refl = texture2D(tDiffuse,clamp(uv,.001,.999)).rgb;
      float path = exp(-abs(surface.x+n*.26+fine*.21)*5.);
      vec3 col = refl * vec3(.68,.62,.56) + vec3(.019,.014,.009);
      col += vec3(1.,.75,.39)*path*(.22+smoothstep(.03,.34,n+m+fine)*3.8);
      gl_FragColor = vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  return water;
}

// Local VDB centres including their parent transform. Radii approximate the density bounds.
const banks = [
  [-3.2,1.12,1.4, 5.2,1.55,.28], [0,1.38,-8.4, 31,2.55,.72],
  [3.6,1.23,.85, 5.6,1.8,.34], [-7,1.64,-11.5, 21,3.1,.58],
  [7,1.72,-12.2, 21,3.25,.60],
];
function atmosphere(root, time, pov) {
  const cards = [];
  const eye = new THREE.Vector3();
  function faceMist(camera) {
    eye.setFromMatrixPosition(camera.matrixWorld);
    root.worldToLocal(eye);
    for (const card of cards) {
      const dx = eye.x - card.position.x, dz = eye.z - card.position.z;
      if (dx*dx + dz*dz < 1e-8) continue;
      const yaw = Math.atan2(dx, dz);
      if (card.rotation.y === yaw) continue;
      card.rotation.y = yaw;
      card.updateMatrixWorld();
    }
  }
  const plane = new THREE.PlaneGeometry(1,1);
  const vert = `varying vec2 v;
    void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  // The hand stage faces backwards. Positive local Z puts mist beyond the puzzle.
  const handBanks = [
    [-3.6, 1.42, 10, 12, 1.65, .32],
    [2.4, 1.68, 13, 17, 2.15, .29],
    [5.2, 1.41, 9, 9, 1.35, .24],
  ];
  for (const [x,y,z,w,h,density] of (pov ? handBanks : banks)) {
    const mist = new THREE.Mesh(plane,new THREE.ShaderMaterial({
      transparent:true, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true,
      uniforms:{ stageTime:time, grainMap:{ value:grain() }, opacity:{ value:density }, seed:{ value:x } },
      vertexShader:vert, fragmentShader:ripple+`
        varying vec2 v;
        uniform float opacity, seed;
        void main(){
          vec2 q=v*2.-1.;
          float shape = 1.-smoothstep(.12,1.,dot(q,q));
          vec2 p = vec2(seed,.13)+v*vec2(.024,.018)+vec2(stageTime*.00038,0.);
          float a=cloud(p + .005*cloud(p*1.72));
          float soft=smoothstep(.19,.83,a+.12-.17*q.y);
          gl_FragColor=vec4(.79,.575,.36,opacity*shape*soft);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    mist.position.set(x,y-.46,z);
    mist.scale.set(w,h,1);
    // Distant fog sits behind the translucent garden. Keep a light veil nearby.
    mist.renderOrder=z<0 ? -5 : -3;
    if(!pov && z>=0) mist.material.uniforms.opacity.value*=x<0 ? .14 : .32;
    root.add(mist);
    cards.push(mist);
  }
  if (pov) return faceMist;
  const shaft = new THREE.Mesh(plane, new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:vert, fragmentShader:`
      varying vec2 v;
      void main(){
        float x = abs(v.x-.5);
        float a=.048*exp(-x*9.)+.065*exp(-x*45.);
        a+=2.8*(1.-smoothstep(.024,.064,x))*smoothstep(.43,.56,v.y);
        a+=4.*exp(-length(vec2(x*18.,v.y*70.)));
        gl_FragColor=vec4(vec3(1.,.69,.32)*a,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  shaft.position.set(0,3.58,-4.29);
  shaft.scale.set(4.1,7,1);
  shaft.renderOrder=-2;
  root.add(shaft);
  const luminous = new THREE.MeshBasicMaterial({color:new THREE.Color(4,2.55,1.1)});
  for (const [y,r] of [[3.62,.68],[.14,.75]]) {
    const hoop=new THREE.Mesh(new THREE.TorusGeometry(r,.0055,6,96),luminous);
    hoop.rotation.x=Math.PI/2;
    hoop.position.set(0,y,-4.18);
    root.add(hoop);
  }
  for (const [y,r] of [[2.066,2.124],[1.088,1.34]]) {
    const halo=new THREE.Mesh(new THREE.TorusGeometry(r,.0035,5,180),new THREE.MeshBasicMaterial({
      color:0xffebc2, transparent:true, opacity:.8, depthWrite:false,
    }));
    halo.position.set(0,y,-5.45);
    root.add(halo);
  }
  return faceMist;
}

// A single stage-space height grid for all chapters. Include every cell
// touched by a triangle so the camera can't slip through sparse vertices.
const floorGrid = new Float32Array(256*256).fill(.1);
const indexedGround = new WeakSet();
const cell = v => Math.floor(v*6+128);
function indexGround(root, group) {
  group.updateWorldMatrix(true,true);
  const inverse = root.matrixWorld.clone().invert();
  const a=new THREE.Vector3(), b=a.clone(), c=a.clone();
  group.traverse(o=>{
    if(!o.isMesh || indexedGround.has(o.geometry)) return;
    indexedGround.add(o.geometry);
    const matrix = new THREE.Matrix4().multiplyMatrices(inverse,o.matrixWorld);
    const {index,attributes:{position}} = o.geometry;
    const read = (v,i)=>v.fromBufferAttribute(position,index ? index.getX(i) : i).applyMatrix4(matrix);
    for(let i=0;i<(index || position).count;i+=3){
      read(a,i); read(b,i+1); read(c,i+2);
      const height=Math.max(a.y,b.y,c.y);
      if(height<=.1) continue;
      const x0=Math.max(0,cell(Math.min(a.x,b.x,c.x))), x1=Math.min(255,cell(Math.max(a.x,b.x,c.x)));
      const z0=Math.max(0,cell(Math.min(a.z,b.z,c.z))), z1=Math.min(255,cell(Math.max(a.z,b.z,c.z)));
      for(let z=z0;z<=z1;z++) for(let x=x0;x<=x1;x++){
        const k=z*256+x;
        floorGrid[k]=Math.max(height,floorGrid[k]);
      }
    }
  });
}

// Three sorts shadow-casting directional lights first. The key has zero
// radiance on the set, and gets its colour only in the character's PBR pass.
function portraitRig(scene, camera, chapter) {
  const size = chapter==='marionette' ? 3.25 : chapter==='archive' ? 1.85 : 1.24;
  const key = new THREE.DirectionalLight(0xffffff,0);
  key.name='OJO portrait key';
  key.target.position.set(0,chapter==='marionette' || chapter==='archive' ? .12 : .94,
    chapter==='hero' ? -.48 : 0);
  key.castShadow=true;
  const shadow=key.shadow;
  const resolution = !mobileAssets && (chapter==='concept' || chapter==='face') ? 2048 : 1024;
  shadow.mapSize.set(resolution,resolution);
  Object.assign(shadow.camera,{left:-size,right:size,bottom:-size,top:size,near:.1,far:6*size});
  shadow.camera.updateProjectionMatrix();
  shadow.bias=-.14/resolution;
  shadow.normalBias=1.5*size/resolution;
  scene.add(key,key.target);
  const up=new THREE.Vector3(0,1,0);
  const offset=new THREE.Vector3();
  const rim=new THREE.Vector3();
  function update(){
    const target=camera.userData.focusTarget || key.target.position;
    const angle=Math.atan2(camera.position.x-target.x,camera.position.z-target.z);
    offset.set(-1,.67,.4).normalize().multiplyScalar(3*size).applyAxisAngle(up,angle);
    key.position.copy(key.target.position).add(offset);
    camera.userData.contactLight = offset;
    rim.set(.82,.36,-1).normalize().applyAxisAngle(up,angle);
    key.updateMatrixWorld();
    key.target.updateMatrixWorld();
  }
  update();
  return {
    update,
    apply(instance,renderer){
      renderer.shadowMap.enabled=true;
      const mat=instance.material;
      mat.onBeforeCompile = shader => {
        shader.uniforms.ojoRim={value:rim};
        const lights=THREE.ShaderChunk.lights_fragment_begin
          .replace(/getDirectionalLightInfo\s*\([^;]+;/, `
            getDirectionalLightInfo( directionalLight, directLight );
            #if UNROLLED_LOOP_INDEX == 0
              directLight.color = vec3(4.1,3.48,2.84);
              directLight.visible = true;
            #elif UNROLLED_LOOP_INDEX == 1
              directLight.direction = normalize(mat3(viewMatrix)*ojoRim);
              directLight.color = vec3(7.4,4.65,2.35) *
                (1.0-smoothstep(.18,.72,abs(dot(geometryNormal,geometryViewDir))));
            #else
              directLight.color = vec3(0.);
            #endif
          `)
          .replace(/getSpotLightInfo\s*\([^;]+;/, '$&\n directLight.color = vec3(0.);');
        // Drop flat ambient and hemisphere fill, retaining environment lighting
        // and interactive point lights from the cursor and chest.
        shader.fragmentShader='uniform vec3 ojoRim;\n'+shader.fragmentShader.replace(
          '#include <lights_fragment_begin>',lights+'\n irradiance = vec3(0.);\n')
          .replace('#include <lights_fragment_end>', `
            #include <lights_fragment_end>
            reflectedLight.indirectDiffuse *= .34;
            reflectedLight.indirectSpecular *= .58;
          `)
          .replace('#include <opaque_fragment>', `
            // Directional edge reflection on the backlit side only.
            float edge = pow(1.0-clamp(dot(normal,geometryViewDir),0.,1.),3.);
            float backlight = smoothstep(-.1,.48,dot(normal,mat3(viewMatrix)*ojoRim));
            outgoingLight += vec3(1.35,.79,.34)*edge*backlight;
            #include <opaque_fragment>
          `);
      };
      mat.needsUpdate=true;
    },
    dispose(){
      scene.remove(key,key.target);
      shadow.dispose();
    }
  };
}

export function applyGoldReflections(material, dim = false) {
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 reflected = inverseTransformDirection(reflect(-normalize(vViewPosition), normal),viewMatrix);
      float skyWeight = smoothstep(-.07,.21,reflected.y);
      float grazing = pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      float stripDistance = abs(reflected.x)-.82;
      float strip = exp(-stripDistance*stripDistance*1700.);
      float softbox = exp(-stripDistance*stripDistance*105.);
      outgoingLight *= mix(vec3(.085,.057,.041),vec3(.88),skyWeight);
      outgoingLight += vec3(1.,.76,.48)*(strip*.55+softbox*.075+grazing*.68)*(.24+skyWeight);
      #include <opaque_fragment>
    `);
  };
  if (dim) dimBackground(material);
}

export function mountStage(scene, camera, chapter) {
  const root = new THREE.Group();
  const pov = chapter === 'hand';
  const [scale,x,y] = mounts[chapter] || [1,0,0];
  root.name = 'OJO Studio';
  root.scale.setScalar(scale);
  root.position.set(x,y-.76*scale,-1.04*scale);
  if (pov) {
    root.rotation.y = Math.PI;
    root.scale.setScalar(4.3);
    root.position.set(0,-6.93,29.47);
  }
  scene.add(root);
  const dark = chapter!=='hero';
  scene.background = new THREE.Color(0xafa091);
  scene.fog = new THREE.Fog(0xd2ad80,16*scale,39*scale);
  scene.environmentIntensity = .33;
  // A warm cyclorama behind the fog, never the environment texture.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1,32,18),new THREE.ShaderMaterial({
    side:THREE.BackSide, depthWrite:false,
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:`
      varying vec3 direction;
      void main(){
        vec3 ray=normalize(direction);
        float falloff=exp(-pow(abs(ray.y+.005)*15.,2.));
        vec3 tone=mix(vec3(.32,.246,.165),vec3(.86,.53,.28),falloff);
        gl_FragColor=vec4(tone,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.frustumCulled=false;
  sky.renderOrder=-20;
  root.add(sky);
  const time = { value:0 };
  const water = makeWater(time, chapter==='hero');
  root.add(water);
  const faceMist = atmosphere(root,time,pov);
  if (dark) {
    const materials = new Set();
    root.traverse(o => { if (o.material) materials.add(o.material); });
    materials.forEach(dimBackground);
  }
  const releaseGarden=mountSplats(root,camera,dark ? backgroundLight : 1);
  const before = scene.onBeforeRender;
  let portrait;
  scene.onBeforeRender = function(...args) {
    // Use the real eye for both passes so the reflected mist stays aligned.
    faceMist(camera);
    portrait?.update();
    time.value = performance.now()*.001;
    before.apply(this,args);
  };
  // Keep the panorama out of the background, including in the water pass.
  let disposed = false, shared, bed, border;
  const borderReady=loadRockBorder().then(source => {
    if (disposed) return;
    border = stageClone(source,dark);
    root.add(border);
    indexGround(root,border);
  }).catch(error => console.warn('OJO RockBorder',error));
  const bank=root.getObjectByName('OJO Shoreline');
  let bedReady;
  if (bank) {
    bedAsset ??= new GLTFLoader().loadAsync('./assets/3D_Objects/GardenBed.glb').then(({scene})=>{
      scene.traverse(o=>{
        if(o.isMesh) o.material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
      });
      return scene;
    });
    bedReady=bedAsset.then(source=>{
      if(disposed) return;
      bed=stageClone(source,dark);
      bank.add(bed);
      indexGround(root,bed);
    }).catch(err=>console.warn('OJO garden bed',err));
  }
  const propsReady=loadStage().then(([light,props]) => {
    if (disposed) return;
    if (light.status==='fulfilled') scene.environment=light.value;
    else console.warn('OJO HDRI',light.reason);
    if (props.status==='fulfilled') {
      shared=stageClone(props.value,dark);
      if (pov) {
        const oldPedestal = shared.getObjectByName('Foreground');
        if (oldPedestal) oldPedestal.visible = false;
      }
      if (chapter==='marionette') {
        // Keep the left pillar behind the full 9.4-unit camera orbit.
        const left=shared.getObjectByName('Left');
        if (left) {
          left.position.x*=1.95;
          left.position.z=1.04+(left.position.z-1.04)*1.95;
        }
      }
      root.add(shared);
    } else console.warn('OJO props',props.reason);
  });
  const release = () => {
    if (disposed) return;
    disposed=true;
    scene.onBeforeRender=before;
    portrait?.dispose();
    if(bed) bank.remove(bed);
    releaseGarden();
    scene.remove(root);
    if (shared) root.remove(shared);
    if (border) root.remove(border);
    water.dispose();
    root.traverse(o => {
      o.geometry?.dispose();
      if (o!==water) o.material?.dispose();
    });
  };
  release.ready=Promise.all([borderReady,bedReady,propsReady,releaseGarden.ready]);
  release.lightCharacter=(instance,renderer)=>{
    if (new URLSearchParams(window.location.search).get('portrait')==='0') return;
    portrait ??= portraitRig(scene,camera,chapter);
    portrait.apply(instance,renderer);
  };
  const local = new THREE.Vector3(), offset = new THREE.Vector3();
  const orbit = new THREE.Spherical();
  release.limitOrbit = (target, controls) => {
    const margin = Math.max(.12*root.scale.y, camera.near*1.5);
    const p = camera.position;
    orbit.setFromVector3(offset.subVectors(p,target));
    const maxAngle = y => Math.acos(THREE.MathUtils.clamp(
      (root.position.y+y*root.scale.y+margin-target.y)/Math.max(.001,orbit.radius),-1,1));
    if(controls) controls.maxPolarAngle=maxAngle(.1);
    // Recheck the new XZ position after lifting along the orbit.
    for(let pass=0;pass<5;pass++){
      root.worldToLocal(local.copy(p));
      const cx=cell(local.x), cz=cell(local.z);
      let h=.1;
      for(let z=Math.max(0,cz-1);z<=Math.min(255,cz+1);z++)
        for(let x=Math.max(0,cx-1);x<=Math.min(255,cx+1);x++)
          h=Math.max(h,floorGrid[z*256+x]);
      const floor=root.position.y+h*root.scale.y+margin;
      if(p.y>=floor-1e-6) break;
      orbit.phi=Math.min(orbit.phi,maxAngle(h));
      if(pass===4 || orbit.phi===0) p.y=floor;
      else p.setFromSpherical(orbit).add(target);
      camera.lookAt(target);
    }
    camera.updateMatrixWorld();
  };
  return release;
}


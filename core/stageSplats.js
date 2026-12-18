import { mobileAssets } from './mobileProfile.js';
import * as THREE from 'three';

const vertexShader = `
uniform highp sampler2D garden;
uniform vec2 viewportSize;
attribute vec3 splatIndex;
uniform int viewList;
varying vec4 colorAlpha;
varying vec2 local;
vec3 turn(vec4 q,vec3 v){
  return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);
}
void main(){
  int i=int(splatIndex[viewList]);
  ivec2 t=ivec2((i%1024)*4,i/1024);
  vec4 p=modelViewMatrix*vec4(texelFetch(garden,t,0).xyz,1.);
  gl_Position=vec4(2.,2.,2.,1.);
  if(p.z>=-.01) return;
  vec4 clip=projectionMatrix*p;
  if(any(greaterThan(abs(clip.xy),vec2(1.4*clip.w)))) return;
  vec3 s=texelFetch(garden,t+ivec2(1,0),0).xyz;
  vec4 q=texelFetch(garden,t+ivec2(2,0),0);
  mat3 r=mat3(modelViewMatrix)*mat3(turn(q,vec3(s.x,0,0)),turn(q,vec3(0,s.y,0)),turn(q,vec3(0,0,s.z)));
  vec2 f=-.5*viewportSize*vec2(projectionMatrix[0][0],projectionMatrix[1][1])/p.z;
  vec3 u=(vec3(1,0,-p.x/p.z)*r)*f.x;
  vec3 v=(vec3(0,1,-p.y/p.z)*r)*f.y;
  float xx=dot(u,u), yy=dot(v,v), xy=dot(u,v);
  float a=sqrt(xx+.22), b=xy/a, c=sqrt(max(.001,yy+.22-b*b));
  colorAlpha=texelFetch(garden,t+ivec2(3,0),0);
  // Preserve fine grass at subpixel sizes without inflating the larger rocks.
  float coverage=clamp(sqrt(max(0.,xx*yy-xy*xy))/(a*c),0.,1.);
  colorAlpha.a*=mix(.36,1.,sqrt(coverage));
  colorAlpha.rgb*=vec3(.92,.99,.94);
  local=position.xy*3.;
  vec2 delta=vec2(a*local.x,b*local.x+c*local.y);
  clip.xy+=2.*delta*clip.w/viewportSize;
  gl_Position=clip;
}`;
const fragmentShader=`
varying vec4 colorAlpha;
varying vec2 local;
uniform float gardenLight;
void main(){
  float alpha=colorAlpha.a*exp(-.5*dot(local,local));
  if(alpha<.00392) discard;
  gl_FragColor=vec4(colorAlpha.rgb*gardenLight,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Match the existing vertex shader's center tests, including its 40% overscan.
// Do not use the oblique Z clip plane of the reflection camera here.
function viewPlanes(out, mv, projection) {
  const e=mv.elements, p=projection.elements;
  for(let i=0;i<5;i++){
    const k=4*i, sign=i%2 ? -1 : 1;
    let sum=0;
    for(let j=0;j<4;j++){
      const a=4*j;
      const v=i===4 ? -e[a+2]-(j===3 ? .01 : 0)
        : sign*e[a+(i>>1)]*p[(i>>1)*5] + (sign*p[8+(i>>1)]-1.4)*e[a+2];
      out[k+j]=v;
      sum+=v*v;
    }
    const inv=1/Math.sqrt(sum);
    for(let j=0;j<4;j++) out[k+j]*=inv;
  }
}

// Cauchy-Schwarz: a plane drift below .06 cannot reveal a rejected point.
function drift(a,b){
  if(!a || !b) return a===b ? 0 : Infinity;
  let max=0;
  for(let k=0;k<20;k+=4){
    let sum=0;
    for(let j=k;j<k+4;j++) sum+=(a[j]-b[j])**2;
    max=Math.max(max,sum);
  }
  return Math.sqrt(max);
}

let shared;
function createGarden(){
  const worker=new Worker(new URL('./splatWorker.js',import.meta.url));
  const quad=new THREE.PlaneGeometry(2,2);
  const geometry=new THREE.InstancedBufferGeometry();
  geometry.setIndex(quad.index);
  geometry.setAttribute('position',quad.attributes.position);
  geometry.instanceCount=0;
  const uniforms={viewList:{value:0},garden:{value:null},viewportSize:{value:new THREE.Vector2()},gardenLight:{value:1}};
  const material=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false});
  const garden={worker,geometry,material,users:0,pending:false,last:new THREE.Vector3()};
  let decoded, sorted;
  garden.decoded=new Promise(resolve=>{ decoded=resolve; });
  garden.ready=new Promise(resolve=>{ sorted=resolve; });
  garden.finish=()=>{ decoded(false); sorted(); };
  function fail(message){
    console.warn('OJO garden',message);
    garden.pending=false;
    garden.finish();
  }
  worker.onerror=e=>fail(e.message);
  worker.onmessageerror=()=>fail('Invalid worker response');
  worker.onmessage=({data})=>{
    if(data.error){ fail(data.error); return; }
    if(data.data){
      const tex=new THREE.DataTexture(data.data,4096,Math.ceil(data.n/1024),THREE.RGBAFormat,THREE.FloatType);
      tex.needsUpdate=true;
      uniforms.garden.value=tex;
      geometry.setAttribute('splatIndex',new THREE.InstancedBufferAttribute(new Float32Array(data.n*3),3).setUsage(THREE.DynamicDrawUsage));
      decoded(true);
    } else {
      const indices=geometry.attributes.splatIndex;
      // Double buffer: only recycle the list no longer bound for rendering.
      garden.buffer=indices.array.buffer;
      indices.array=data.order;
      indices.needsUpdate=true;
      garden.counts=[data.order.length/3,data.main,data.mirror];
      garden.views=garden.nextViews;
      geometry.instanceCount=garden.counts[0];
      garden.pending=false;
      sorted();
    }
  };
  worker.postMessage({url:new URL(mobileAssets ? '../assets/optimized/mobile-garden.spz' : '../assets/3D_Objects/OJO_Garden.spz',import.meta.url).href});
  return garden;
}

export function mountSplats(root,camera,light=1){
  if(new URLSearchParams(location.search).get('garden')==='0' || typeof Worker==='undefined') return ()=>{};
  const g=shared??=createGarden();
  g.users++;
  const mesh=new THREE.Mesh(g.geometry,g.material);
  mesh.name='OJO Garden';
  mesh.frustumCulled=false;
  mesh.raycast=()=>{};
  mesh.renderOrder=-4;
  // Level the terrain and leave the central water channel open in the Hero.
  const bank=new THREE.Group();
  bank.name='OJO Shoreline';
  bank.position.set(-1.47,.1,-.98);
  bank.scale.y=.68*1.12; // Raise relief around the waterline, keeping the channel in place.
  mesh.rotation.set(Math.PI-.184,.415,.023,'YXZ');
  mesh.scale.setScalar(4.4);
  mesh.position.y=1.71;
  bank.add(mesh);
  const viewport=new THREE.Vector4(), axis=new THREE.Vector3(), mv=new THREE.Matrix4();
  const main=new Float64Array(20), mirror=new Float64Array(20);
  const cull=new URLSearchParams(location.search).get('splatCull')!=='0';
  let reflected=false;
  mesh.onBeforeRender=(renderer,scene,cam)=>{
    g.material.uniforms.gardenLight.value=light;
    g.material.uniformsNeedUpdate=true;
    renderer.getCurrentViewport(viewport);
    g.material.uniforms.viewportSize.value.set(viewport.z,viewport.w);
    const primary=cam===camera, slot=primary ? 0 : 1;
    const planes=primary ? main : mirror;
    mv.multiplyMatrices(cam.matrixWorldInverse,mesh.matrixWorld);
    viewPlanes(planes,mv,cam.projectionMatrix);
    if(!primary) reflected=true;
    // A cut, fast move or another chapter can invalidate a worker response.
    // The full sorted list stays available for the same draw, without waiting.
    const list=cull && drift(planes,g.views?.[slot])<.059 ? slot+1 : 0;
    g.material.uniforms.viewList.value=list;
    g.geometry.instanceCount=g.counts?.[list] ?? 0;
    if(primary) requestSort();
  };
  function requestSort(){
    if(g.pending || !g.material.uniforms.garden.value) return;
    const e=mv.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld).elements;
    axis.set(e[2],e[6],e[10]).normalize();
    viewPlanes(main,mv,camera.projectionMatrix);
    const refresh=!g.views || drift(main,g.views[0])>.03 ||
      (reflected && drift(mirror,g.views[1])>.03);
    if(!refresh && axis.dot(g.last)>.99998) return;
    g.last.copy(axis);
    g.pending=true;
    g.nextViews=refresh ? [main.slice(),reflected ? mirror.slice() : null] : g.views;
    const buffer=g.buffer;
    g.buffer=null;
    g.worker.postMessage({axis:axis.toArray(),views:refresh ? g.nextViews : null,buffer},
      buffer ? [buffer] : []);
  }
  root.add(bank);
  // The preloader pauses rendering. Start the first sort without a draw call.
  g.decoded.then(ok=>{
    if(!ok || !bank.parent || g.counts) return;
    camera.updateWorldMatrix(true,false);
    mesh.updateWorldMatrix(true,false);
    requestSort();
  });
  const release=()=>{
    root.remove(bank);
    if(--g.users) return;
    g.worker.terminate();
    g.finish();
    g.material.uniforms.garden.value?.dispose();
    g.material.dispose();
    g.geometry.dispose();
    shared=null;
  };
  release.ready=g.ready;
  return release;
}

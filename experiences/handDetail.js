import * as THREE from 'three';

// One Loop subdivision of the close-up only. Join FBX corners for the
// surface calculation, then split them again at UV seams for rendering.
export function handDetail(source) {
  const {position,uv,skinIndex,skinWeight}=source.attributes;
  const points=[], lookup=new Map(), edges=new Map();
  const corners=Array.from({length:position.count},(_,i)=>{
    const pos=new THREE.Vector3().fromBufferAttribute(position,i);
    const key=pos.toArray().join(',');
    let id=lookup.get(key);
    if(id===undefined) {
      id=points.length;
      lookup.set(key,id);
      points.push({pos,i,neighbors:new Set(),boundary:false});
    }
    return id;
  });
  const count=source.index?.count ?? position.count;
  const at=i=>source.index ? source.index.getX(i) : i;
  function edge(a,b) {
    if(a>b) [a,b]=[b,a];
    const key=a*points.length+b;
    if(!edges.has(key)) edges.set(key,{a,b,opposite:[]});
    return edges.get(key);
  }
  for(let i=0;i<count;i+=3) {
    for(let k=0;k<3;k++) {
      const a=corners[at(i+k)],b=corners[at(i+(k+1)%3)];
      points[a].neighbors.add(b);
      points[b].neighbors.add(a);
      edge(a,b).opposite.push(corners[at(i+(k+2)%3)]);
    }
  }

  const surface=[];
  function vertex(stencil) {
    const pos=new THREE.Vector3(), weights=new Map();
    for(const [id,factor] of stencil) {
      const {pos:original,i}=points[id];
      pos.addScaledVector(original,factor);
      for(let k=0;k<4;k++) {
        const j=skinIndex.array[i*4+k], w=skinWeight.array[i*4+k]*factor;
        if(w) weights.set(j,(weights.get(j)||0)+w);
      }
    }
    const influences=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4);
    const total=influences.reduce((sum,p)=>sum+p[1],0);
    const joints=[0,0,0,0], blend=[0,0,0,0];
    influences.forEach(([j,w],k)=>{ joints[k]=j; blend[k]=w/total; });
    return surface.push({pos,joints,blend,normal:new THREE.Vector3()})-1;
  }
  for(const e of edges.values()) {
    const {a,b,opposite}=e;
    if(opposite.length===2) {
      e.id=vertex([[a,.375],[b,.375],[opposite[0],.125],[opposite[1],.125]]);
    } else {
      points[a].boundary=points[b].boundary=true;
      e.id=vertex([[a,.5],[b,.5]]);
    }
  }
  points.forEach((p,i)=>{
    const n=p.neighbors.size;
    const beta=n===3 ? 3/16 : 3/(8*n);
    p.id=vertex(p.boundary ? [[i,1]] : [[i,1-n*beta],...[...p.neighbors].map(j=>[j,beta])]);
  });

  const positions=[],tex=[],indices=[],joints=[],weights=[],ids=[],vertices=new Map();
  function corner(id,a,b=a) {
    const u=(uv.getX(a)+uv.getX(b))*.5,v=(uv.getY(a)+uv.getY(b))*.5;
    const key=id+','+u+','+v;
    if(!vertices.has(key)) {
      vertices.set(key,ids.length);
      ids.push(id);
      const p=surface[id];
      positions.push(p.pos.x,p.pos.y,p.pos.z);
      tex.push(u,v);
      joints.push(...p.joints);
      weights.push(...p.blend);
    }
    return vertices.get(key);
  }
  const old=a=>corner(points[corners[a]].id,a);
  const mid=(a,b)=>corner(edge(corners[a],corners[b]).id,a,b);
  const ab=new THREE.Vector3(),ac=new THREE.Vector3();
  function face(i,j,k) {
    const a=surface[ids[i]],b=surface[ids[j]],c=surface[ids[k]];
    const normal=ab.subVectors(b.pos,a.pos).cross(ac.subVectors(c.pos,a.pos));
    a.normal.add(normal);
    b.normal.add(normal);
    c.normal.add(normal);
    indices.push(i,j,k);
  }
  for(let i=0;i<count;i+=3) {
    const a=at(i),b=at(i+1),c=at(i+2);
    const x=mid(a,b),y=mid(b,c),z=mid(c,a);
    face(old(a),x,z);
    face(x,old(b),y);
    face(z,y,old(c));
    face(x,y,z);
  }
  const result=new THREE.BufferGeometry();
  result.setIndex(indices);
  result.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  result.setAttribute('normal',new THREE.Float32BufferAttribute(ids.flatMap(i=>surface[i].normal.normalize().toArray()),3));
  result.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
  result.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));
  result.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  return result;
}

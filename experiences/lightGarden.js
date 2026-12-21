import * as THREE from 'three';

function texture(wings) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.translate(128,128);
  if (wings) {
    for (const side of [-1,1]) {
      ctx.save();
      ctx.scale(side,1);
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.bezierCurveTo(26,-70,88,-78,106,-91);
      ctx.bezierCurveTo(111,-39,84,-4,49,4);
      ctx.bezierCurveTo(112,23,35,112,21,65);
      ctx.quadraticCurveTo(5,45,0,0);
      const g=ctx.createLinearGradient(0,0,108,-50);
      g.addColorStop(0,'white');
      g.addColorStop(.62,'rgba(255,235,180,.55)');
      g.addColorStop(1,'white');
      ctx.fillStyle=g;
      ctx.fill();
      ctx.strokeStyle='white';
      ctx.lineWidth=2;
      ctx.stroke();
      ctx.restore();
    }
  }
  const glow=ctx.createRadialGradient(0,0,0,0,0,128);
  glow.addColorStop(0,'white');
  glow.addColorStop(.1,'rgba(255,255,235,.8)');
  glow.addColorStop(.42,'rgba(255,201,112,.24)');
  glow.addColorStop(1,'rgba(255,171,80,0)');
  ctx.fillStyle=glow;
  ctx.fillRect(-128,-128,256,256);
  return new THREE.CanvasTexture(canvas);
}

export function createLights(scene, camera, reduced) {
  const glow=texture(false), wings=texture(true);
  const materials=[];
  function sprite(map, parent, color=0xffffff) {
    const material=new THREE.SpriteMaterial({
      map,color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      toneMapped:false
    });
    materials.push(material);
    const item=new THREE.Sprite(material);
    parent.add(item);
    return item;
  }
  const heart=sprite(glow,camera);
  const rand=THREE.MathUtils.randFloat;
  const swarm=Array.from({length:18},(_,i)=>{
    const root=new THREE.Group();
    scene.add(root);
    const halo=sprite(glow,root);
    const wing=sprite(wings,root,i%3===0 ? 0xffcf89 : 0xfff9df);
    return {root,halo,wing,seed:rand(0,6.28),speed:rand(.09,.18),depth:rand(.85,1.55)};
  });
  function spawn(b,i,initial=false) {
    b.root.visible=true;
    b.x=rand(-1,1)*(i%3===0 ? .18 : 1.18);
    b.y=initial ? (i%3===0 ? .35-i/24 : rand(-.75,1.12)) : 1.25;
    b.size=rand(.045,.076);
  }
  const screen=new THREE.Vector3();
  function pick(x,y,w,h) {
    let best=null, distance=Infinity;
    for (const b of swarm) {
      screen.copy(b.root.position).project(camera);
      if (!b.root.visible || screen.z>1 || screen.z<0) continue;
      const d=Math.hypot((screen.x+1)*w/2-x,(1-screen.y)*h/2-y);
      if (d<distance && d<Math.max(34,h*b.size*.86)) {
        best=b;
        distance=d;
      }
    }
    return best;
  }
  function update(t,dt,target,travel,fade) {
    // Feed the current view when the player looks away from the main drift.
    let visible=0, spare;
    for(const [i,b] of swarm.entries()) {
      const phase=t*(reduced ? .55 : 1)+b.seed;
      if(b!==target) {
        b.y-=dt*b.speed*(reduced ? .65 : 1);
        if(b.y < -1.15) spawn(b,i);
        b.root.position.set(b.x+.066*Math.sin(phase*1.7),
          b.y+.031*Math.sin(phase*2.6),-1).multiplyScalar(b.depth).add(camera.position);
        screen.copy(b.root.position).project(camera);
        if (Math.abs(screen.x)<.84 && Math.abs(screen.y)<1.12) visible++;
        else if (Math.abs(screen.x)>1.22 || screen.y < -1.2) spare=b;
      } else {
        b.root.position.lerpVectors(b.origin,travel.point,travel.amount);
        b.root.visible=travel.amount<.99;
      }
      const size=b.size*(b===target ? b.depth*(1-travel.amount*.68) : b.depth);
      b.wing.scale.set(size*(.24+.76*Math.abs(Math.sin(phase*5))),size,1);
      b.wing.material.rotation=.48*Math.sin(phase*2);
      b.wing.material.opacity=1-fade;
      b.halo.scale.setScalar(size*(2.6+.45*Math.sin(phase*3)));
      b.halo.material.opacity=(.68+.15*Math.sin(phase*4))*(1-fade);
    }
    if (visible<3 && spare && !fade) {
      screen.set(rand(-.63,.63),1.08,.5).unproject(camera).sub(camera.position);
      spare.x=screen.x/-screen.z;
      spare.y=screen.y/-screen.z;
    }
  }
  return {heart, pick, update, reset(){swarm.forEach((b,i)=>spawn(b,i,true));},
    dispose(){ materials.forEach(m=>m.dispose()); glow.dispose(); wings.dispose(); }};
}

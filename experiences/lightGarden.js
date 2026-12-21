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

export function createLights(scene, camera, reduced, heading) {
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
  const swarm=Array.from({length:29},(_,i)=>{
    const rare=i<5;
    const root=new THREE.Group();
    scene.add(root);
    const halo=sprite(glow,root,rare ? 0xffdc82 : 0xffdfb1);
    const wing=rare ? sprite(wings,root,0xffebbd) : null;
    return {root,halo,wing,rare};
  });
  // Fixed world sectors. Only the five winged lights are collectible.
  const sectors=[[0,4],[-39,26],[36,-12],[-68,-10],[67,30]];
  function reset() {
    swarm.forEach((b,i)=>{
      const [yaw,pitch]=b.rare ? sectors[i] : [rand(-100,100),rand(-30,55)];
      b.yaw=THREE.MathUtils.degToRad(yaw+rand(-6,6));
      b.pitch=THREE.MathUtils.degToRad(pitch+rand(-5,5));
      b.depth=rand(.95,1.65);
      b.seed=rand(0,Math.PI*2);
      b.speed=rand(.65,1.15);
      b.size=b.rare ? rand(.055,.073) : rand(.022,.048);
      b.root.visible=true;
    });
  }
  const screen=new THREE.Vector3();
  function pick(x,y,w,h) {
    let best=null, distance=Infinity;
    for(const b of swarm) {
      if(!b.rare || !b.root.visible) continue;
      screen.copy(b.root.position).project(camera);
      if(screen.z>1 || screen.z<0 || Math.abs(screen.x)>1 || Math.abs(screen.y)>1) continue;
      const d=Math.hypot((screen.x+1)*w/2-x,(1-screen.y)*h/2-y);
      if(d<distance && d<Math.max(28,h*b.size*.65)) {
        best=b;
        distance=d;
      }
    }
    return best;
  }
  function update(t,dt,target,travel,fade) {
    for(const b of swarm) {
      if(!b.root.visible) continue;
      const phase=t*b.speed*(reduced ? .5 : 1)+b.seed;
      if(b!==target) {
        const yaw=heading+b.yaw+.075*Math.sin(phase*1.4);
        const pitch=b.rare ? b.pitch+.095*Math.cos(phase)+.018*Math.sin(phase*3)
          : 1.15-((phase*.12+2+b.pitch)%2);
        b.root.position.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),
          -Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(b.depth).add(camera.position);
      } else {
        b.root.position.lerpVectors(b.origin,travel.point,travel.amount);
        b.root.visible=travel.amount<.99;
      }
      const size=b.size*b.depth*(b===target ? 1-travel.amount*.7 : 1);
      if(b.wing) {
        b.wing.scale.set(size*(.32+.68*Math.abs(Math.sin(phase*5))),size,1);
        b.wing.material.rotation=.48*Math.sin(phase*2);
        b.wing.material.opacity=1-fade;
      }
      b.halo.scale.setScalar(size*((b.rare?2.15:1)+.19*Math.sin(phase*3)));
      b.halo.material.opacity=(b.rare ? .49 : .32)*(1-fade);
    }
  }
  return {heart,pick,update,reset,
    dispose(){ materials.forEach(m=>m.dispose()); glow.dispose(); wings.dispose(); }};
}

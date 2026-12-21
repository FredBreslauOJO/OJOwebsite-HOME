import { createLights } from './lightGarden.js';
import { createPalm } from './becomingPalm.js';
import { ensureAudioContext, experienceOutput } from '../ui/uiAudio.js';
import { mountStage } from '../core/studioStage.js';
import * as THREE from 'three';
import { createCharacterInstance } from '../core/characterAsset.js';

const DEG = THREE.MathUtils.degToRad;

export function createArchiveExperience({ container, onComplete }) {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let running = false;
  let destroyed = false;
  let character = null;


  // Cena e Câmera
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(52, 1, 0.025, 120);
  const releaseStage = mountStage(scene, camera, 'archive');
  camera.position.set(1.45, 0.55, 1.85);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.domElement.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;z-index:1;touch-action:none;';
  container.appendChild(renderer.domElement);

  // Iluminação (ecoa a luz incorporada no peito e expande para o espaço)
  const hemiLight = new THREE.HemisphereLight(0xe2e8f0, 0x111318, 0.24);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff4e4, .45);
  keyLight.position.set(3.2, 4.5, 4.0);
  scene.add(keyLight);

  const corePointLight = new THREE.PointLight(0xfde68a, 0.025, 1, 1.4);
  corePointLight.position.set(0, 0.25, 0.45);
  scene.add(corePointLight);

  const rimLight = new THREE.DirectionalLight(0xcbd5e1, .55);
  rimLight.position.set(-4.5, 4.0, -4.0);
  scene.add(rimLight);

  // Áudio harmônico sutil disparado apenas por interação do visitante
  let audioCtx = null;
  function playHarmonicShift(mode = 'follow') {
    try {
      audioCtx ??= ensureAudioContext();
      if (audioCtx?.state !== 'running') return;
      const now = audioCtx.currentTime;
      const freqs =
        mode === 'release'
          ? [220.0, 277.18, 329.63, 440.0, 659.25]
          : [164.81, 220.0, 329.63];

      freqs.forEach((f, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.045);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.045);
        gain.gain.linearRampToValueAtTime(0.032, now + idx * 0.045 + 0.14);
        gain.gain.exponentialRampToValueAtTime(0.0004, now + (mode === 'release' ? 2.6 : 1.4));
        osc.connect(gain);
        gain.connect(experienceOutput(mode === 'release' ? 'release' : 'follow'));
        osc.start(now + idx * 0.045);
        osc.stop(now + (mode === 'release' ? 2.7 : 1.5));
      });
    } catch {}
  }


  scene.add(camera);
  camera.add(corePointLight);
  camera.userData.focusTarget = new THREE.Vector3();
  const heading=DEG(126);
  const lights = createLights(scene,camera,prefersReducedMotion,heading);
  const counter = document.createElement('span');
  counter.id = 'lightsCaught';
  counter.hidden = true;
  container.append(counter);
  const canvas = renderer.domElement;
  const clamp = THREE.MathUtils.clamp;
  const ease = THREE.MathUtils.smoothstep;
  const limit=DEG(78), tilt=DEG(37);
  const cursor=new THREE.Vector2(), follow=new THREE.Vector2();
  let hovering=false;
  const aim = new THREE.Vector2();
  const travel = { point:new THREE.Vector3(), amount:0 };
  const projected = new THREE.Vector3();
  let palm, pointer, target, frame, previous, elapsed, age, count, variation, hesitation=0, hold=0, done;
  const ready = createCharacterInstance().then(instance => {
    if (destroyed) return instance.dispose();
    character=instance;
    releaseStage.lightCharacter(instance,renderer);
    palm=createPalm(instance);
    camera.add(palm.root);
    if (!running) draw(0);
  });

  function resize() {
    const w=container.clientWidth || innerWidth, h=container.clientHeight || innerHeight;
    camera.aspect=w/h;
    camera.fov=w<h ? 60 : 52;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, w<h ? 1.5 : 2));
    renderer.setSize(w,h);
  }

  function down(e) {
    if (!running || target || !palm || !e.isPrimary || e.button!==0 ||
        document.body.classList.contains('has-interlude')) return;
    canvas.setPointerCapture(e.pointerId);
    hovering=false;
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,start:aim.clone(),drag:false};
  }
  function move(e) {
    if (!running || target || !e.isPrimary) return;
    const box=canvas.getBoundingClientRect();
    cursor.set(clamp(2*(e.clientX-box.left)/box.width-1,-1,1),
      clamp(1-2*(e.clientY-box.top)/box.height,-1,1));
    hovering=e.pointerType==='mouse';
    if (pointer?.id!==e.pointerId) return;
    const dx=e.clientX-pointer.x, dy=e.clientY-pointer.y;
    if (Math.hypot(dx,dy)>8) pointer.drag=true;
    if (!pointer.drag) return;
    aim.set(clamp(pointer.start.x+dx*1.35*limit/canvas.clientWidth,-limit,limit),
      clamp(pointer.start.y+dy*1.6*tilt/canvas.clientHeight,-tilt,tilt));
  }
  function up(e) {
    if (pointer?.id!==e.pointerId) return;
    move(e);
    const tap=!pointer.drag;
    pointer=null;
    if (!tap || !running || target) return;
    const box=canvas.getBoundingClientRect();
    target=lights.pick(e.clientX-box.left,e.clientY-box.top,box.width,box.height);
    if (!target) return;
    target.origin=target.root.position.clone();
    age=0;
    variation=Math.random();
    hesitation=Math.random()**2*.23;
    hold=Math.random()*.26;
    try { ensureAudioContext(); } catch {}
  }
  function cancel() { pointer=null; }
  const events={pointerleave:()=>{hovering=false;},pointerdown:down,pointermove:move,pointerup:up,pointercancel:cancel,lostpointercapture:cancel};
  for(const [name,fn] of Object.entries(events)) canvas.addEventListener(name,fn);

  function draw(dt) {
    elapsed+=dt;
    const before=age;
    if(target) {
      // Slow on approach, linger after contact. Keep all cues on the same clock.
      const brake=ease(age,.07,.15)*(1-ease(age,.15,.23));
      const pause=ease(age,.59,.68)*(1-ease(age,.68,.77));
      age+=dt*(.88+.25*variation)/(1+brake*hesitation/.08+pause*hold/.09);
    }
    if(target && before<.53 && age>=.53) {
      counter.textContent=String(++count);
      playHarmonicShift();
    }
    const final=count===5;
    const reach=target ? (.23*ease(age,0,.17)+.77*ease(age,.15,.46)) : 0;
    const pull=target ? ease(age,.61,final?1.72:1.12) : 0;
    const open=final ? ease(age,2.25,3.04) : ease(age,.84,1.36);
    const curl=target ? ease(age,.32,.65)*(1-open) : 0;
    const drift=prefersReducedMotion ? 0 : Math.sin(elapsed*1.62);
    const damping=1-Math.exp(-dt*10);
    camera.rotation.order='YXZ';
    if(hovering && !pointer && !target) {
      const edge=v=>Math.sign(v)*ease(Math.abs(v),.12,.98);
      aim.x=clamp(aim.x-edge(cursor.x)*dt*1.08,-limit,limit);
      aim.y=clamp(aim.y+edge(cursor.y)*dt*.76,-tilt,tilt);
    }
    follow.lerp(cursor,1-Math.exp(-dt*8));
    camera.rotation.y+=(heading+aim.x-camera.rotation.y)*damping;
    camera.rotation.x+=(aim.y-camera.rotation.x)*damping;
    camera.updateMatrixWorld();
    if(target) projected.copy(target.origin).project(camera);
    const extension=reach*(1-pull);
    const close=final ? pull : 0;
    const depth=(.397+.078*extension-.084*close)*Math.min(1.15,Math.max(1,.48/camera.aspect));
    const half=depth*Math.tan(DEG(camera.fov/2));
    const restX=.17+follow.x*.41+drift*.011;
    const restY=-.59+follow.y*.24+.012*drift;
    const x=restX*(1-close)*(1-extension)+projected.x*.79*extension;
    const y=(restY*(1-close)-.07*close)*(1-extension)+projected.y*.72*extension;
    // The hand points away from the eye. Increasing local Y rolls the
    // right thumb up and clockwise, without taking the reverse short arc.
    const turn=final ? ease(age,.82,1.98) : 0;
    if(palm) {
      const hand=palm.marker;
      const inward=DEG(22-6*x+(39+6*variation)*extension+2*drift);
      const roll=DEG(183+166*turn)+(1-turn)*(.03*drift+.10*(variation-.5)*extension);
      hand.rotation.set(-.55+.18*extension+.24*turn,roll,
        inward*(1-close)+DEG(18)*close,'ZXY');
      hand.position.set(x*half*camera.aspect,y*half,-depth);
      hand.position.sub(projectedOffset.set(0,.06,0).applyQuaternion(hand.quaternion));
      palm.frameArm(extension);
      palm.curl(curl,extension,open,variation,turn);
      hand.updateWorldMatrix(true,false);
      travel.point.set(0,.065,.027).applyMatrix4(hand.matrixWorld);
      lights.heart.position.set(0,.068,.052).applyQuaternion(hand.quaternion).add(hand.position);
    }
    const reveal=final ? open : 0;
    const flash=target ? ease(age,.27,.5)*(1-ease(age,.5,.8)) : 0;
    lights.heart.scale.setScalar(.105+reveal*.095+ease(age,3.19,3.85)*.9);
    lights.heart.material.opacity=flash+reveal;
    corePointLight.position.copy(lights.heart.position);
    corePointLight.intensity=.008*flash+.016*reveal;
    camera.userData.focusTarget.set(0,0,-depth).applyMatrix4(camera.matrixWorld);
    travel.amount=ease(age,0,.54);
    lights.update(elapsed,dt,target,travel,final ? ease(age,.65,1.8) : 0);
    renderer.render(scene,camera);
    if(target && !final && age>=1.36) {
      target.root.visible=false;
      target=null;
      age=0;
    }
    if(final && before<2.4 && age>=2.4) playHarmonicShift('release');
    if(final && age>=3.76 && !done) {
      done=true;
      onComplete?.();
    }
  }
  const projectedOffset=new THREE.Vector3();
  function reset() {
    aim.set(0,0);
    cursor.set(0,0);
    follow.set(0,0);
    hovering=false;
    camera.rotation.set(0,heading,0);
    count=elapsed=age=0;
    variation=.5;
    done=false;
    target=pointer=null;
    counter.textContent='0';
    lights.reset();
    resize();
  }
  function loop(now) {
    if (!running) return;
    const dt=clamp((now-previous)/1000,0,.065);
    previous=now;
    if(!document.body.classList.contains('has-interlude')) draw(dt);
    if(running && !done) frame=requestAnimationFrame(loop);
  }
  function pause() {
    running=false;
    cancelAnimationFrame(frame);
    cancel();
  }
  reset();
  window.addEventListener('resize',resize);
  return {
    resize, onResize:resize, ready,
    preview(){ if(!running) reset(); draw(0); },
    resume(){
      if(running || destroyed) return;
      reset();
      running=true;
      previous=performance.now();
      frame=requestAnimationFrame(loop);
    },
    pause,
    destroy(){
      pause();
      destroyed=true;
      window.removeEventListener('resize',resize);
      for(const [name,fn] of Object.entries(events)) canvas.removeEventListener(name,fn);
      releaseStage();
      lights.dispose();
      palm?.dispose();
      character?.dispose();
      renderer.dispose();
      canvas.remove();
      counter.remove();
    }
  };
}

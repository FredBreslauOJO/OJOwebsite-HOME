import * as THREE from 'three';
import { createCharacterInstance, preloadCharacterAssets } from '../core/characterAsset.js';

export function preloadHeroAssets() {
  return preloadCharacterAssets();
}

export function createHeroExperience({ container }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcbc4ba);
  scene.fog = new THREE.FogExp2(0xcbc4ba, 0.042);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
  camera.position.set(0.0, 1.18, 3.65);
  camera.lookAt(-0.18, 1.02, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
  container.appendChild(renderer.domElement);

  // Iluminação arquitetural clara alinhada ao tema light da Cena 01
  const hemiLight = new THREE.HemisphereLight(0xfffaf2, 0x8a8277, 1.35);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff4e4, 2.35);
  keyLight.position.set(2.8, 4.2, 3.6);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xe6edf5, 0.95);
  fillLight.position.set(-2.4, 1.8, 3.2);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffffff, 1.55);
  rimLight.position.set(-3.2, 2.5, -2.8);
  scene.add(rimLight);

  // Sombra suave no plano de apoio
  const groundShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 36),
    new THREE.MeshBasicMaterial({
      color: 0x5c554c,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    })
  );
  groundShadow.rotation.x = -Math.PI / 2;
  groundShadow.position.set(0.28, 0.002, 0);
  scene.add(groundShadow);

  const characterHolder = new THREE.Group();
  characterHolder.position.set(0.28, 0.0, 0.0);
  characterHolder.rotation.y = -0.22;
  scene.add(characterHolder);

  let character = null;
  let destroyed = false;

  createCharacterInstance({
    targetHeight: 1.8,
    anchor: 'feet',
  })
    .then((inst) => {
      if (destroyed) {
        inst.dispose();
        return;
      }
      character = inst;
      characterHolder.add(character.root);
      renderer.render(scene, camera);
    })
    .catch((err) => {
      console.error('[OJO Hero 01] Erro ao carregar Character.fbx:', err);
    });

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointerMove = (e) => {
    pointer.tx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    pointer.ty = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    renderer.render(scene, camera);
  }

  window.addEventListener('resize', resize);
  resize();

  let running = false;
  const clock = new THREE.Clock();

  function loop() {
    if (!running || destroyed) return;
    requestAnimationFrame(loop);

    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;

    pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-dt * 4.5));
    pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-dt * 4.5));

    camera.position.x = pointer.x * 0.16;
    camera.position.y = 1.18 + pointer.y * 0.10;
    camera.lookAt(-0.18 + pointer.x * 0.04, 1.02 + pointer.y * 0.03, 0);

    if (character) {
      const breath = Math.sin(t * 1.35);
      const sway = Math.cos(t * 0.68);

      characterHolder.position.y = 0.02 + Math.sin(t * 1.1) * 0.018;
      characterHolder.rotation.y = -0.22 + pointer.x * 0.14 + sway * 0.025;
      groundShadow.scale.setScalar(1.0 - Math.sin(t * 1.1) * 0.06);

      character.setBoneOffsetEuler('Spine_1', breath * 0.012, pointer.x * 0.06 + sway * 0.015, 0);
      character.setBoneOffsetEuler('Spine_2', breath * 0.018, pointer.x * 0.08 + sway * 0.018, 0);
      character.setBoneOffsetEuler('Neck', -pointer.y * 0.08 - breath * 0.010, pointer.x * 0.11, 0);
      character.setBoneOffsetEuler('Head', -pointer.y * 0.14, pointer.x * 0.18, -pointer.x * 0.04);
      character.setBoneOffsetEuler('R_Shoulder_Ball', -pointer.y * 0.04, 0, -0.04 - breath * 0.015);
      character.setBoneOffsetEuler('L_Shoulder_Ball', 0, 0, 0.04 + breath * 0.015);
    }

    renderer.render(scene, camera);
  }

  return {
    resume() {
      if (!running) {
        running = true;
        resize();
        clock.getDelta();
        loop();
      }
    },
    pause() {
      running = false;
    },
    destroy() {
      destroyed = true;
      running = false;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', resize);
      character?.dispose();
    },
  };
}
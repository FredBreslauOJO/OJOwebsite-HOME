import * as THREE from 'three';

export function createArchiveExperience({ container }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d0e12);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0.5, 9);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  const group = new THREE.Group();
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55 + i * 0.18, 0.55 + i * 0.18, 2.6 - i * 0.45, 36, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xd6b48c,
        wireframe: true,
        transparent: true,
        opacity: 0.16 - i * 0.02,
      })
    );
    cyl.position.x = (i - 1) * 2.1;
    group.add(cyl);
    rings.push(cyl);
  }
  scene.add(group);

  const ptr = { x: 0, y: 0 };
  container.addEventListener(
    'pointermove',
    (e) => {
      const r = container.getBoundingClientRect();
      if (!r.width || !r.height) return;
      ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      ptr.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    },
    { passive: true }
  );

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  let running = false;
  const clock = new THREE.Clock();
  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    const t = clock.getElapsedTime();

    group.rotation.y += (ptr.x * 0.48 + Math.sin(t * 0.3) * 0.22 - group.rotation.y) * 0.04;
    group.rotation.x += (-ptr.y * 0.24 - group.rotation.x) * 0.04;

    rings.forEach((cyl, i) => {
      const targetX = (i - 1) * (2.1 + Math.sin(t * 0.45 + i) * 0.28);
      cyl.position.x += (targetX - cyl.position.x) * 0.05;
      cyl.rotation.y = t * 0.18 * (i % 2 === 0 ? 1 : -1);
    });

    renderer.render(scene, camera);
  }

  return {
    resume() {
      if (!running) {
        running = true;
        resize();
        loop();
      }
    },
    pause() {
      running = false;
    },
  };
}
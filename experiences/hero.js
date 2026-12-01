import * as THREE from 'three';

export function createHeroExperience({ container, onComplete }) {
  container.innerHTML = `
    <div class="exp-hud" style="top:50%;left:50%;transform:translate(-50%,-50%);text-align:center;max-width:520px;">
      <span class="exp-step">Abertura · Estudo Cinético</span>
      <h2 style="font-size:28px;margin-bottom:10px;">Corpo, Controle & Autonomia</h2>
      <p>Uma sequência interativa em três atos explorando captura de movimento, expressão e resistência física. Cada gesto seu moldará um cristal 3D único ao final da jornada.</p>
      <div class="exp-actions" style="justify-content:center;">
        <button class="primary-btn" id="btnBeginJourney">Iniciar Jornada ↓</button>
      </div>
    </div>
  `;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  // Escultura cinética leve de anéis suspensos reagindo ao mouse
  const group = new THREE.Group();
  scene.add(group);

  const rings = [];
  for (let i = 0; i < 5; i++) {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(1.4 + i * 0.42, 0.012, 16, 100),
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x38bdf8 : 0xe2e8f0,
        transparent: true,
        opacity: 0.35 - i * 0.04,
      })
    );
    group.add(mesh);
    rings.push(mesh);
  }

  const pointer = { x: 0, y: 0 };
  container.addEventListener('pointermove', (e) => {
    const r = container.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  });

  container.querySelector('#btnBeginJourney').addEventListener('click', () => onComplete());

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

    group.rotation.y += (pointer.x * 0.6 - group.rotation.y) * 0.05;
    group.rotation.x += (-pointer.y * 0.4 - group.rotation.x) * 0.05;

    rings.forEach((ring, i) => {
      ring.rotation.x = t * (0.22 + i * 0.07) + i;
      ring.rotation.y = t * (0.18 - i * 0.05);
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
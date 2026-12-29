import { ensureAudioContext, experienceOutput } from '../ui/uiAudio.js';
import { createPinchReader, pinchViewport, stylePinchCursor, createPinchCursor, createResistanceGrip, snapJoint, followPinch } from '../core/pinchInput.js';
import { HAND_CONNECTIONS } from '../core/cameraManager.js';
import { mountStage } from '../core/studioStage.js';
import { followGarden, releaseGarden } from '../core/journeyGarden.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { eventBus } from '../core/eventBus.js';
import { createCharacterInstance } from '../core/characterAsset.js';

const DEG = THREE.MathUtils.degToRad;
const MAX_RUPTURES = 4;
const GRIP_DURATION = 4.5;
const THEFT_TOTAL_DURATION = 3.55;
const CONTEMPLATION_DURATION = 4.5;

function safeNormalize(vec, fallback = new THREE.Vector3(0, 1, 0)) {
  const lenSq = vec.lengthSq();
  if (!Number.isFinite(lenSq) || lenSq < 1e-10) return vec.copy(fallback);
  return vec.divideScalar(Math.sqrt(lenSq));
}

function remapSmooth(val, edgeA, edgeB) {
  const t = THREE.MathUtils.clamp((val - edgeA) / (edgeB - edgeA || 0.0001), 0, 1);
  return t * t * (3 - 2 * t);
}

function smoothMax(a, b, k = 0.06) {
  return 0.5 * (a + b + Math.sqrt((a - b) * (a - b) + k * k));
}

function smoothMin(a, b, k = 0.06) {
  return 0.5 * (a + b - Math.sqrt((a - b) * (a - b) + k * k));
}

class SpringScalar {
  constructor(initial = 0) { this.val = initial; this.vel = 0; }
  step(goal, omega, dt, minLim = -Infinity, maxLim = Infinity) {
    const exp = Math.exp(-omega * dt);
    const d = this.val - goal;
    const c = this.vel + omega * d;
    this.val = goal + (d + c * dt) * exp;
    this.vel = (this.vel - c * omega * dt) * exp;
    if (this.val < minLim) { this.val = minLim; if (this.vel < 0) this.vel = 0; }
    if (this.val > maxLim) { this.val = maxLim; if (this.vel > 0) this.vel = 0; }
    return this.val;
  }
}

class SpringVec3 {
  constructor(x = 0, y = 0, z = 0) {
    this.pos = new THREE.Vector3(x, y, z);
    this.vel = new THREE.Vector3();
  }
  step(goal, omega, dt, maxSpeed = Infinity) {
    const exp = Math.exp(-omega * dt);
    const dx = this.pos.x - goal.x, dy = this.pos.y - goal.y, dz = this.pos.z - goal.z;
    const cx = this.vel.x + omega * dx, cy = this.vel.y + omega * dy, cz = this.vel.z + omega * dz;
    this.pos.set(goal.x + (dx + cx * dt) * exp, goal.y + (dy + cy * dt) * exp, goal.z + (dz + cz * dt) * exp);
    this.vel.set((this.vel.x - cx * omega * dt) * exp, (this.vel.y - cy * omega * dt) * exp, (this.vel.z - cz * omega * dt) * exp);
    if (maxSpeed < Infinity && this.vel.lengthSq() > maxSpeed * maxSpeed) this.vel.setLength(maxSpeed);
    return this.pos;
  }
}

class SpringUnitDir {
  constructor(x = 0, y = -1, z = 0) {
    this.dir = safeNormalize(new THREE.Vector3(x, y, z), new THREE.Vector3(0, -1, 0));
    this.vel = new THREE.Vector3();
  }
  step(goalDir, omega, dt, maxAngularRate = 4.2) {
    const exp = Math.exp(-omega * dt);
    const dx = this.dir.x - goalDir.x, dy = this.dir.y - goalDir.y, dz = this.dir.z - goalDir.z;
    const cx = this.vel.x + omega * dx, cy = this.vel.y + omega * dy, cz = this.vel.z + omega * dz;
    this.dir.set(goalDir.x + (dx + cx * dt) * exp, goalDir.y + (dy + cy * dt) * exp, goalDir.z + (dz + cz * dt) * exp);
    this.vel.set((this.vel.x - cx * omega * dt) * exp, (this.vel.y - cy * omega * dt) * exp, (this.vel.z - cz * omega * dt) * exp);
    safeNormalize(this.dir, new THREE.Vector3(0, -1, 0));
    this.vel.addScaledVector(this.dir, -this.vel.dot(this.dir));
    if (this.vel.lengthSq() > maxAngularRate * maxAngularRate) this.vel.setLength(maxAngularRate);
    return this.dir;
  }
}

const SPINE_SEG_LENS   = [0.22, 0.22, 0.20, 0.20, 0.12, 0.11, 0.11, 0.16];
const SPINE_NODE_MASS  = [2.80, 1.50, 1.35, 1.50, 1.80, 0.55, 0.45, 0.70, 0.42];
const TOTAL_SPINE_MASS = SPINE_NODE_MASS.reduce((a, b) => a + b, 0);

const SPINE_SEG_ROM = [
  { flex: DEG(52), ext: DEG(52), lat: DEG(52), twist: DEG(180) },
  { flex: DEG(18), ext: DEG(13), lat: DEG(12), twist: DEG(6) },
  { flex: DEG(18), ext: DEG(13), lat: DEG(12), twist: DEG(8) },
  { flex: DEG(15), ext: DEG(12), lat: DEG(12), twist: DEG(16) },
  { flex: DEG(15), ext: DEG(12), lat: DEG(12), twist: DEG(16) },
  { flex: DEG(17), ext: DEG(18), lat: DEG(14), twist: DEG(22) },
  { flex: DEG(18), ext: DEG(20), lat: DEG(14), twist: DEG(25) },
  { flex: DEG(18), ext: DEG(22), lat: DEG(13), twist: DEG(25) },
];

const ROM = {
  shoulder: { internalRot: DEG(-75), externalRot: DEG(92) },
  elbow:    { minFlexion: DEG(4), maxFlexion: DEG(128) },
  hip:      { internalRot: DEG(-30), externalRot: DEG(50) },
  knee:     { minFlexion: DEG(4), maxFlexion: DEG(124) },
};

const ANATOMY = { uArm: 0.56, fArm: 0.54, handLen: 0.20, thigh: 0.86, calf: 0.86, footLen: 0.26 };
const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);

export function createMarionetteExperience({ container, telemetry, cameraManager, i18n, onComplete }) {
  const isPt = () => String(i18n?.lang || i18n?.locale || document.documentElement.lang || 'pt-BR').toLowerCase().startsWith('pt');

  let running = false;
  let destroyed = false;
  let character = null;

  container.innerHTML = `
    <div class="exp-hud">
      <span class="exp-step">Ato 05 · Resistência</span>
      <h2>Resistência (<span id="marRuptureNum">0</span>/4)</h2>
      <p id="marStatusText">Puxe um ponto de luz. Se a forma resistir, experimente mudar de ritmo ou de direção.</p>
      <div id="marPips" style="display:flex;gap:10px;margin:10px 0 12px;">
        <span class="m-pip"></span><span class="m-pip"></span><span class="m-pip"></span><span class="m-pip"></span>
      </div>
      <div style="width:100%;height:4px;background:rgba(255,255,255,0.1);border-radius:99px;overflow:hidden;margin-bottom:14px;">
        <div id="marPatienceBar" style="width:100%;height:100%;background:linear-gradient(90deg,#e11d48,#f59e0b,#f8fafc);transform-origin:left;"></div>
      </div>
      <div class="exp-actions">
        <button class="primary-btn" id="btnMarCam">Ativar Câmera</button>
        <button id="btnMarAudio">Ouvir a corda</button>
      </div>
    </div>
  `;

  const localStyle = document.createElement('style');
  localStyle.textContent = `
    #sec-marionette .m-pip {
      width:10px; height:10px; transform:rotate(45deg);
      border:1.5px solid rgba(248,250,252,0.35); background:rgba(255,255,255,0.05);
      transition:all 0.35s ease;
    }
    #sec-marionette .m-pip.scored {
      background:#fb7185; border-color:#fda4af; box-shadow:0 0 10px rgba(244,63,94,0.8); transform:rotate(45deg) scale(1.2);
    }
    #sec-marionette .m-pip.final {
      background:#fde68a; border-color:#fef08a; box-shadow:0 0 14px rgba(253,230,138,0.9); transform:rotate(45deg) scale(1.3);
    }
  `;
  container.appendChild(localStyle);

  const statusText = container.querySelector('#marStatusText');
  const ruptureNumEl = container.querySelector('#marRuptureNum');
  const patienceBarEl = container.querySelector('#marPatienceBar');
  const pipEls = Array.from(container.querySelectorAll('.m-pip'));
  const btnCam = container.querySelector('#btnMarCam');

  let audioCtx = null, celloOsc1 = null, celloOsc2 = null, celloGain = null, celloFilter = null;
  function initAudio() {
    if (audioCtx) return;
    audioCtx = ensureAudioContext();
    if (!audioCtx) return;
    celloOsc1 = audioCtx.createOscillator(); celloOsc2 = audioCtx.createOscillator();
    celloFilter = audioCtx.createBiquadFilter(); celloGain = audioCtx.createGain();
    celloOsc1.type = 'sawtooth'; celloOsc2.type = 'triangle';
    celloOsc1.frequency.value = 110; celloOsc2.frequency.value = 164.81;
    celloFilter.type = 'lowpass'; celloFilter.frequency.value = 260;
    celloGain.gain.value = 0;
    celloOsc1.connect(celloFilter); celloOsc2.connect(celloFilter);
    celloFilter.connect(celloGain); celloGain.connect(experienceOutput('cello'));
    celloOsc1.start(); celloOsc2.start();
  }

  function updateAudio(aggression, patience, yankActive, grabWeight) {
    if (!audioCtx || !celloGain) return;
    const now = audioCtx.currentTime;
    if (grabWeight > 0.05 && running) {
      const stress = 1 - patience;
      const vol = Math.min(0.13, (0.016 + aggression * 0.05 + stress * 0.045 + yankActive * 0.04) * grabWeight);
      celloGain.gain.setTargetAtTime(vol, now, 0.09);
      celloFilter.frequency.setTargetAtTime(240 + aggression * 620 + stress * 400 + yankActive * 480, now, 0.08);
    } else {
      celloGain.gain.setTargetAtTime(0, now, 0.25);
    }
  }

  function playYankSound(sev = 0.7) {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator(), g = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(195 + sev * 90, now);
    osc.frequency.exponentialRampToValueAtTime(72, now + 0.22);
    g.gain.setValueAtTime(0.08 + sev * 0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(g); g.connect(experienceOutput('yank'));
    osc.start(now); osc.stop(now + 0.26);
  }

  function playRuptureSound(num, isFinal) {
    initAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const freqs = isFinal
      ? [146.83, 220.0, 293.66, 369.99, 440.0, 587.33]
      : [146.83 * (1 + num * 0.12), 220.0 * (1 + num * 0.12)];
    freqs.forEach((f, idx) => {
      const osc = audioCtx.createOscillator(), g = audioCtx.createGain();
      osc.type = isFinal ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.05);
      g.gain.setValueAtTime(0.075, now + idx * 0.05);
      g.gain.exponentialRampToValueAtTime(0.0006, now + (isFinal ? 4.2 : 1.3));
      osc.connect(g); g.connect(experienceOutput('rupture'));
      osc.start(now + idx * 0.05); osc.stop(now + (isFinal ? 4.3 : 1.35));
    });
  }

  function playCursorCaptureSound() {
    initAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    [220.0, 277.18, 329.63, 440.0].forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.92, now + idx * 0.04);
      osc.frequency.exponentialRampToValueAtTime(freq, now + idx * 0.04 + 0.22);
      g.gain.setValueAtTime(0.06, now + idx * 0.04);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 1.4);
      osc.connect(g);
      g.connect(experienceOutput('capture'));
      osc.start(now + idx * 0.04);
      osc.stop(now + 1.45);
    });
  }

  function playFragmentAbsorbSound() {
    initAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    [293.66, 369.99, 440.0, 554.37, 659.25, 880.0].forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      g.gain.setValueAtTime(0.055, now + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 2.8);
      osc.connect(g);
      g.connect(experienceOutput('absorb'));
      osc.start(now + idx * 0.045);
      osc.stop(now + 2.9);
    });
  }

  container.querySelector('#btnMarAudio').addEventListener('click', () => {
    initAudio();
    playYankSound(0.25);
  });

  const FLOOR_Y = -2.75, FLOAT_PELVIS_Y = 0.24;
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  const releaseStage = mountStage(scene, camera, 'marionette');
  camera.position.setFromSphericalCoords(9.4, THREE.MathUtils.degToRad(101), THREE.MathUtils.degToRad(-23));
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:1;touch-action:none;';
  container.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xdbe4f0, 0x18181b, 0.95));
  const windowSpot = new THREE.SpotLight(0xfff5ea, 62, 32, Math.PI * 0.25, 0.6, 1.4);
  windowSpot.position.set(2.8, 8.5, 4.8);
  windowSpot.castShadow = true;
  windowSpot.shadow.mapSize.set(1024, 1024);
  scene.add(windowSpot);

  const backRim = new THREE.DirectionalLight(0xcbd5e1, 1.85);
  backRim.position.set(-4.5, 3.8, -5.0);
  scene.add(backRim);

  const frontFill = new THREE.DirectionalLight(0xdbeafe, 0.65);
  frontFill.position.set(-2.2, 1.2, 5.2);
  scene.add(frontFill);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 44),
    new THREE.ShadowMaterial({ opacity: 0.25, depthWrite: false })
  );
  floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR_Y; floor.receiveShadow = true;
  scene.add(floor);

  const levitationShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.85, 32),
    new THREE.MeshBasicMaterial({ color: 0x050608, transparent: true, opacity: 0.36, depthWrite: false })
  );
  levitationShadow.rotation.x = -Math.PI / 2; levitationShadow.position.y = FLOOR_Y + 0.006;
  scene.add(levitationShadow);

  const ruptureWave = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.30, 48),
    new THREE.MeshBasicMaterial({ color: 0xfb7185, side: THREE.DoubleSide, transparent: true, opacity: 0 })
  );
  ruptureWave.visible = false;
  scene.add(ruptureWave);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enableZoom = false;
  controls.enablePan = false;
  const orbitAxis = new THREE.Vector3(0, 1, 0);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const orbitSpeed = 2 * Math.PI / 60;
  let manualOrbit = false;
  const theftView = new THREE.Spherical();
  const returnView = new THREE.Spherical();
  controls.addEventListener('start', () => { manualOrbit = true; });
  controls.addEventListener('end', () => { manualOrbit = false; });
  camera.userData.focusTarget = controls.target;
  controls.target.set(0, 0, 0);
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: null, RIGHT: null };

  let charPelvisRestLocalY = 1.65;
  const characterHolder = new THREE.Group();
  scene.add(characterHolder);

  createCharacterInstance({
    targetHeight: 3.15,
    anchor: 'feet',
  })
    .then((inst) => {
      if (destroyed) {
        inst.dispose();
        return;
      }
      character = inst;
      releaseStage.lightCharacter(character, renderer);
      for (const side of ['R_', 'L_']) {
        const axis = (a, b) => inst.getBoneWorldPos(side + b).sub(inst.getBoneWorldPos(side + a)).normalize();
        bindAxes[side] = {
          upper: axis('Shoulder_Ball', 'Elbow'), forearm: axis('Elbow', 'Wrist'),
          hand: axis('Wrist', 'Hand_End'), shin: axis('Knee_Down', 'Ankle'),
          foot: axis('Ankle', 'Ball'), toes: axis('Ball', 'Foot_End'),
        };
      }
      character.material.emissive.setHex(0xfde68a);
      character.material.emissiveIntensity = 0;

      const pSh = character.getBoneWorldPos('R_Shoulder_Ball');
      const pEl = character.getBoneWorldPos('R_Elbow');
      const pWr = character.getBoneWorldPos('R_Wrist');
      const pTh = character.getBoneWorldPos('R_Thigh_Ball');
      const pKn = character.getBoneWorldPos('R_Knee_Up');
      const pAn = character.getBoneWorldPos('R_Ankle');

      if (pSh.distanceTo(pEl) > 0.05) ANATOMY.uArm = pSh.distanceTo(pEl);
      if (pEl.distanceTo(pWr) > 0.05) ANATOMY.fArm = pEl.distanceTo(pWr);
      if (pTh.distanceTo(pKn) > 0.05) ANATOMY.thigh = pTh.distanceTo(pKn);
      if (pKn.distanceTo(pAn) > 0.05) ANATOMY.calf = pKn.distanceTo(pAn);

      const pelvisWorld = character.getBoneWorldPos('Pelvis', new THREE.Vector3(0, 1.65, 0));
      charPelvisRestLocalY = pelvisWorld.y;
      characterHolder.add(character.root);

      stepSimulation(0, 1 / 60);
      syncVisuals(0, 1 / 60, false);
      renderer.render(scene, camera);
    })
    .catch((err) => {
      console.error('[OJO Marionette 03] Erro ao carregar Character.fbx:', err);
    });

  const stolenOrbGroup = new THREE.Group();
  stolenOrbGroup.visible = false;
  scene.add(stolenOrbGroup);

  const orbCoreMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.017, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  const orbHaloMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.0425, 24, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const orbPointLight = new THREE.PointLight(0xfde047, 0, 3.2, 1.5);
  stolenOrbGroup.add(orbCoreMesh, orbHaloMesh, orbPointLight);

  const SHARD_COUNT = 16;
  const shards = [];
  const shardGeo = new THREE.OctahedronGeometry(0.022, 0);
  for (let i = 0; i < SHARD_COUNT; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xfef08a : 0xfbbf24,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(shardGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    const phi = (i / SHARD_COUNT) * Math.PI * 2;
    const elev = ((i % 5) - 2) * 0.28;
    shards.push({
      mesh, mat, angle: phi, elev,
      radius: 0.16 + (i % 4) * 0.045,
      spin: (i % 2 === 0 ? 1 : -1) * (4.5 + (i % 3) * 1.4),
    });
  }

  const chestAuraGroup = new THREE.Group();
  chestAuraGroup.visible = false;
  scene.add(chestAuraGroup);

  const chestCoreMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.052, 24, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfffbeb,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const chestInnerGlowMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 24, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const chestOuterAuraMat = new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(0xfef08a) },
      uColorB: { value: new THREE.Color(0xf59e0b) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float softEdge = pow(ndotv, 1.85);
        float pulse = 0.88 + 0.12 * sin(uTime * 2.6);
        vec3 col = mix(uColorB, uColorA, softEdge);
        gl_FragColor = vec4(col, softEdge * uOpacity * pulse);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const chestOuterAuraMesh = new THREE.Mesh(new THREE.SphereGeometry(0.44, 32, 32), chestOuterAuraMat);
  const chestLight = new THREE.PointLight(0xfde68a, 0, 6.2, 1.4);

  const auraMotes = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.011, 0),
      new THREE.MeshBasicMaterial({
        color: 0xfef9c3,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    chestAuraGroup.add(m);
    auraMotes.push({
      mesh: m,
      phase: (i / 10) * Math.PI * 2,
      radius: 0.16 + (i % 3) * 0.055,
      speed: 1.1 + (i % 4) * 0.25,
      yOff: ((i % 5) - 2) * 0.045,
    });
  }

  chestAuraGroup.add(chestCoreMesh, chestInnerGlowMesh, chestOuterAuraMesh, chestLight);

  const projHelper = new THREE.Vector3();
  function worldToScreen(worldPos) {
    const rect = renderer.domElement.getBoundingClientRect();
    projHelper.copy(worldPos).project(camera);
    return {
      x: rect.left + (projHelper.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-projHelper.y * 0.5 + 0.5) * rect.height,
    };
  }

  const distForFlex = (L1, L2, fl) => Math.sqrt(Math.max(0.001, L1 * L1 + L2 * L2 - 2 * L1 * L2 * Math.cos(Math.PI - fl)));

  function flexForReach(a, b, d) {
    return Math.acos(THREE.MathUtils.clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1));
  }

  function clampHumerus(dL, side) {
    const lat = smoothMax(dL.x * side, 0.22 - 0.46 * remapSmooth(dL.z, 0.45, 0.90), 0.04);
    const up = smoothMin(dL.y, 0.985, 0.03);
    const backFloor = THREE.MathUtils.lerp(-0.81, -0.24, remapSmooth(up, -0.40, 0.55));
    const crossT = remapSmooth(lat, 0.08, -0.52) * (1 - remapSmooth(up, 0.42, 0.90));
    const reqFwd = Math.max(THREE.MathUtils.lerp(backFloor, 0.50, crossT), lat > 0.22 ? Math.max(backFloor, -0.76 * lat) : backFloor);
    return safeNormalize(new THREE.Vector3(lat * side, up, smoothMax(dL.z, reqFwd, 0.06)), DOWN);
  }

  function stepArm(st, shW, tgtW, thoQ, side, omega, maxW, dt, palmUp, outElb, outHnd, outFDir, outPNorm) {
    const L1 = ANATOMY.uArm, L2 = ANATOMY.fArm;
    const raw = tgtW.clone().sub(shW).applyQuaternion(thoQ.clone().invert());
    const tLat = smoothMax(raw.x * side, -0.32, 0.06);
    const crossT = remapSmooth(tLat, 0.10, -0.48) * (1 - remapSmooth(raw.y, 0.45, 0.92));
    const safeTgt = new THREE.Vector3(tLat * side, raw.y, smoothMax(raw.z, THREE.MathUtils.lerp(-0.48, 0.48, crossT), 0.07));

    const d = THREE.MathUtils.clamp(safeTgt.length() || 0.001, distForFlex(L1, L2, ROM.elbow.maxFlexion), distForFlex(L1, L2, ROM.elbow.minFlexion));
    const goalFlex = flexForReach(L1, L2, d);

    const highT = remapSmooth(safeTgt.y, 0.05, 0.85);
    const pole = safeNormalize(new THREE.Vector3(
      THREE.MathUtils.lerp(0.60 + highT * 0.25 - crossT * 0.35, 0.25, palmUp) * side,
      THREE.MathUtils.lerp(-0.72, -0.92, palmUp),
      THREE.MathUtils.lerp(-0.36 + crossT * 0.48, -0.35, palmUp)
    )).lerp(st.lastOlec, 0.20);
    safeNormalize(pole);

    const chord = safeNormalize(safeTgt.clone(), DOWN);
    const cosA = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const bend = pole.clone().addScaledVector(chord, -pole.dot(chord));
    if (bend.lengthSq() < 1e-6) bend.set(side, -1, 0);
    safeNormalize(bend);

    const goalU = clampHumerus(safeNormalize(chord.clone().multiplyScalar(cosA).addScaledVector(bend, sinA), DOWN), side);
    const neutralOlec = new THREE.Vector3(0.36 * side, 0, -0.933).normalize();
    const refOlec = neutralOlec.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(DOWN, goalU));
    const wantF = safeTgt.clone().addScaledVector(goalU, -L1);
    const candOlec = wantF.clone().negate().addScaledVector(goalU, wantF.dot(goalU));

    const defSup = THREE.MathUtils.lerp(DEG(16), DEG(58), palmUp);
    let goalRot = defSup;
    if (candOlec.lengthSq() > 0.0004) {
      candOlec.normalize();
      const rawTw = Math.atan2(new THREE.Vector3().crossVectors(refOlec, candOlec).dot(goalU), THREE.MathUtils.clamp(refOlec.dot(candOlec), -1, 1));
      const bw = remapSmooth(goalFlex, DEG(5), DEG(26)) * (1 - palmUp * 0.65);
      goalRot = THREE.MathUtils.clamp(THREE.MathUtils.lerp(defSup, -side * rawTw, bw), ROM.shoulder.internalRot, ROM.shoulder.externalRot);
    }

    const curU = clampHumerus(st.uSpring.step(goalU, omega, dt, maxW), side);
    st.uSpring.dir.copy(curU);
    const curRot = st.twistSpring.step(goalRot, omega * 0.95, dt, ROM.shoulder.internalRot, ROM.shoulder.externalRot);
    const curFl = st.flexSpring.step(goalFlex, omega * 1.15, dt, ROM.elbow.minFlexion, ROM.elbow.maxFlexion);

    const curOlec = safeNormalize(neutralOlec.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(DOWN, curU)).applyAxisAngle(curU, -side * curRot), neutralOlec);
    st.lastOlec.copy(curOlec);
    const elbL = curU.clone().multiplyScalar(L1);
    const curF = new THREE.Vector3();
    function clearAt(angle) {
      curF.copy(curU).multiplyScalar(Math.cos(angle)).addScaledVector(curOlec, -Math.sin(angle)).normalize();
      const x = (side * 0.27 + elbL.x) / 0.345;
      const z = (elbL.z - 0.065) / 0.34;
      const dx = curF.x / 0.345, dz = curF.z / 0.34;
      const u = THREE.MathUtils.clamp(-(x * dx + z * dz) / (dx * dx + dz * dz || 1), 0, L2 + 0.24);
      return (x + u * dx) ** 2 + (z + u * dz) ** 2 >= 1;
    }
    if (!clearAt(curFl)) {
      let lo = 0, hi = curFl;
      for (let i = 0; i < 9; i++) {
        const mid = (lo + hi) / 2;
        if (clearAt(mid)) lo = mid;
        else hi = mid;
      }
      st.flexSpring.val = lo;
      st.flexSpring.vel = Math.min(0, st.flexSpring.vel);
      clearAt(lo);
    }
    const hndL = elbL.clone().addScaledVector(curF, L2);
    outElb.copy(elbL).applyQuaternion(thoQ).add(shW);
    outHnd.copy(hndL).applyQuaternion(thoQ).add(shW);
    safeNormalize(outFDir.copy(curF).applyQuaternion(thoQ), DOWN);
    safeNormalize(outPNorm.copy(curOlec).negate().applyQuaternion(thoQ), UP);
  }

  function stepLeg(st, hipW, tgtW, pelQ, side, omega, maxW, dt, outKnee, outFoot) {
    const L1 = ANATOMY.thigh, L2 = ANATOMY.calf;
    const safeTgt = tgtW.clone().sub(hipW).applyQuaternion(pelQ.clone().invert());
    const d = THREE.MathUtils.clamp(safeTgt.length() || 0.001, distForFlex(L1, L2, ROM.knee.maxFlexion), distForFlex(L1, L2, ROM.knee.minFlexion));
    const goalFl = flexForReach(L1, L2, d);

    const pole = new THREE.Vector3(0.22 * side, 0.12, 0.968).normalize();
    const chord = safeNormalize(safeTgt.clone(), DOWN);
    const cosA = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const bend = safeNormalize(pole.clone().addScaledVector(chord, -pole.dot(chord)), new THREE.Vector3(0, 0, 1));

    const rawU = safeNormalize(chord.clone().multiplyScalar(cosA).addScaledVector(bend, sinA), DOWN);
    const clampFemur = (v) => safeNormalize(new THREE.Vector3(smoothMin(smoothMax(v.x * side, -0.18, 0.04), 0.82, 0.05) * side, smoothMin(v.y, 0.62, 0.05), smoothMax(v.z, -0.62, 0.05)), DOWN);
    const goalU = clampFemur(rawU);

    const curU = clampFemur(st.uSpring.step(goalU, omega, dt, maxW));
    st.uSpring.dir.copy(curU);
    const curFl = st.flexSpring.step(goalFl, omega * 1.1, dt, ROM.knee.minFlexion, ROM.knee.maxFlexion);

    const patella = safeNormalize(new THREE.Vector3(0.20 * side, 0, 0.980).normalize().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(DOWN, curU)).applyAxisAngle(curU, side * DEG(12)));
    const shin = safeNormalize(curU.clone().multiplyScalar(Math.cos(curFl)).addScaledVector(patella, -Math.sin(curFl)), DOWN);

    const kL = curU.clone().multiplyScalar(L1);
    const fL = kL.clone().addScaledVector(shin, L2);
    outKnee.copy(kL).applyQuaternion(pelQ).add(hipW);
    outFoot.copy(fL).applyQuaternion(pelQ).add(hipW);
    if (outFoot.y < FLOOR_Y + 0.12) outFoot.y = FLOOR_Y + 0.12;
  }

  function clampVertebra(uW, parentQ, rom) {
    const vL = uW.clone().applyQuaternion(parentQ.clone().invert());
    if (!Number.isFinite(vL.y) || vL.y <= 0.08) vL.y = 0.08;
    let aSag = Math.atan2(vL.z, vL.y), aLat = Math.atan2(-vL.x, vL.y);
    const r = Math.hypot(aSag / (aSag >= 0 ? rom.flex : rom.ext), aLat / rom.lat);
    if (r > 1) { aSag /= r; aLat /= r; }
    const cL = safeNormalize(new THREE.Vector3(-Math.tan(aLat), 1, Math.tan(aSag)), UP);
    return { clampedLocal: cL, clampedWorld: safeNormalize(cL.clone().applyQuaternion(parentQ), UP), wasClamped: r > 1 };
  }

  const spineNodes = [];
  let accY = FLOAT_PELVIS_Y;
  for (let i = 0; i <= 8; i++) {
    spineNodes.push({ pos: new THREE.Vector3(0, accY, 0), prev: new THREE.Vector3(0, accY, 0), vel: new THREE.Vector3(), baseMass: SPINE_NODE_MASS[i] });
    if (i < 8) accY += SPINE_SEG_LENS[i];
  }
  const opposition = new SpringScalar();
  const twistSprings = Array.from({ length: 8 }, () => new SpringScalar(0));
  const spineBoneQuats = Array.from({ length: 8 }, () => new THREE.Quaternion());

  const dancer = {
    pelvis: new THREE.Vector3(0, FLOAT_PELVIS_Y, 0), chest: new THREE.Vector3(), head: new THREE.Vector3(), headCenter: new THREE.Vector3(),
    pelvisQuat: new THREE.Quaternion(), upperThoraxQuat: new THREE.Quaternion(), headQuat: new THREE.Quaternion(),
    shoulderL: new THREE.Vector3(), elbowL: new THREE.Vector3(), handL: new THREE.Vector3(-0.62, FLOAT_PELVIS_Y + 0.22, 0.16),
    shoulderR: new THREE.Vector3(), elbowR: new THREE.Vector3(), handR: new THREE.Vector3(0.62, FLOAT_PELVIS_Y + 0.25, 0.16),
    forearmDirL: new THREE.Vector3(0, -1, 0), palmNormL: new THREE.Vector3(0, 1, 0),
    forearmDirR: new THREE.Vector3(0, -1, 0), palmNormR: new THREE.Vector3(0, 1, 0),
    hipL: new THREE.Vector3(), kneeL: new THREE.Vector3(), footL: new THREE.Vector3(-0.18, FLOAT_PELVIS_Y - 1.66, 0.04),
    hipR: new THREE.Vector3(), kneeR: new THREE.Vector3(), footR: new THREE.Vector3(0.18, FLOAT_PELVIS_Y - 1.44, 0.12),
    trailHL: new SpringVec3(-0.62, FLOAT_PELVIS_Y + 0.22, 0.16), trailHR: new SpringVec3(0.62, FLOAT_PELVIS_Y + 0.25, 0.16),
    trailFL: new SpringVec3(-0.18, FLOAT_PELVIS_Y - 1.66, 0.04), trailFR: new SpringVec3(0.18, FLOAT_PELVIS_Y - 1.44, 0.12),
    armL: { uSpring: new SpringUnitDir(-0.42, -0.89, 0.12), twistSpring: new SpringScalar(DEG(24)), flexSpring: new SpringScalar(DEG(22)), lastOlec: new THREE.Vector3(-0.36, 0, -0.933) },
    armR: { uSpring: new SpringUnitDir(0.42, -0.89, 0.12), twistSpring: new SpringScalar(DEG(24)), flexSpring: new SpringScalar(DEG(22)), lastOlec: new THREE.Vector3(0.36, 0, -0.933) },
    legL: { uSpring: new SpringUnitDir(-0.04, -0.99, 0.06), flexSpring: new SpringScalar(DEG(14)) },
    legR: { uSpring: new SpringUnitDir(0.04, -0.92, 0.38), flexSpring: new SpringScalar(DEG(42)) },
  };

  function syncBones() {
    dancer.pelvis.copy(spineNodes[0].pos);
    dancer.pelvisQuat.copy(spineBoneQuats[0]);
    dancer.chest.set(0, 0.10, 0.05).applyQuaternion(spineBoneQuats[3]).add(spineNodes[3].pos);
    dancer.upperThoraxQuat.copy(spineBoneQuats[4]);
    dancer.shoulderL.set(-0.27, 0.02, -0.01).applyQuaternion(spineBoneQuats[4]).add(spineNodes[4].pos);
    dancer.shoulderR.set(0.27, 0.02, -0.01).applyQuaternion(spineBoneQuats[4]).add(spineNodes[4].pos);
    dancer.hipL.set(-0.155, -0.04, 0).applyQuaternion(spineBoneQuats[0]).add(spineNodes[0].pos);
    dancer.hipR.set(0.155, -0.04, 0).applyQuaternion(spineBoneQuats[0]).add(spineNodes[0].pos);
    dancer.head.copy(spineNodes[7].pos);
    dancer.headQuat.copy(spineBoneQuats[7]);
    dancer.headCenter.set(0, 0.08, 0.02).applyQuaternion(spineBoneQuats[7]).add(spineNodes[7].pos);
  }
  syncBones();

  const tmpSpotPos = new THREE.Vector3();
  function getCharacterJointOrFallback(boneName, fallbackVec, offsetY = 0) {
    if (character?.bones?.[boneName]) {
      character.getBoneWorldPos(boneName, tmpSpotPos);
      tmpSpotPos.y += offsetY;
      return tmpSpotPos.clone();
    }
    return fallbackVec.clone();
  }

  const HOTSPOTS = [
    { id: 'handL',  label: 'Pulso Esquerdo',   getPos: () => getCharacterJointOrFallback('R_Wrist', dancer.handL) },
    { id: 'handR',  label: 'Pulso Direito',    getPos: () => getCharacterJointOrFallback('L_Wrist', dancer.handR) },
    { id: 'footL',  label: 'Tornozelo Esq.',   getPos: () => getCharacterJointOrFallback('R_Ankle', dancer.footL) },
    { id: 'footR',  label: 'Tornozelo Dir.',   getPos: () => getCharacterJointOrFallback('L_Ankle', dancer.footR) },
    { id: 'head',   label: 'Cabeça',           getPos: () => getCharacterJointOrFallback('Head', dancer.headCenter, 0.12) },
    { id: 'chest',  label: 'Esterno / Torso',  getPos: () => getCharacterJointOrFallback('Spine_2', dancer.chest, 0.06) },
    { id: 'pelvis', label: 'Centro / Quadril', getPos: () => getCharacterJointOrFallback('Pelvis', dancer.pelvis) },
  ];
  const hotspotMeshes = [], hotspotById = {};
  HOTSPOTS.forEach((def) => {
    const grp = new THREE.Group();
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.30, 12, 12), new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData.hotspotId = def.id; hotspotMeshes.push(hit);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.09, 0.125, 32), new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }));
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.02, 16, 16), new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.85 }));
    for (const marker of [ring, dot]) {
      marker.material.depthTest = false;
      marker.material.depthWrite = false;
      marker.renderOrder = 100;
    }
    grp.add(hit, ring, dot); scene.add(grp);
    hotspotById[def.id] = { ...def, grp, ring, dot };
  });

  const tetherLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.85 })
  );
  tetherLine.visible = false;
  scene.add(tetherLine);

  let responseSeed = telemetry.sessionSeed;
  let response = telemetry.randomStream('resistance');
  let stiffness = 1, responseGain = 1, sway = 0;
  let pullTrace = '', pullTime = 0, lateralPull = 0;
  const state = {
    mode: 'SERENE',
    ruptureCount: 0,
    patience: 1.0,
    recoilTimer: 0,
    recoilDuration: 2.4,
    theftElapsed: 0,
    pull: new SpringVec3(),
    grip: new THREE.Vector3(),
    gripWeight: 0,
    theftHand: 'R',
    theftAbsorbSoundPlayed: false,
    cursorReleasedAfterTheft: false,
    handCloseL: 0,
    handCloseR: 0,
    auraStrength: 0,
    liberationElapsed: 0,
    grabbedId: null,
    lastActiveId: 'handR',
    holdDuration: 0,
    grabBlend: new SpringScalar(0),
    sovereignBlend: new SpringScalar(0),
    reflexCharge: 0,
    yankDuration: 0,
    yankTimer: 0,
    yankCooldown: 0,
    yankPower: 0.8,
    lingeringGuard: 0,
    waveAlpha: 0,
    waveScale: 1,
    hoveredId: null,
    rawUserAnchor: new THREE.Vector3(),
    prevRawAnchor: new THREE.Vector3(),
    anchorSpring: new SpringVec3(),
    dragPlane: new THREE.Plane(),
    pullAggression: 0,
    peakAggression: 0.35,
    totalYanks: 0,
    completedSent: false,
  };

  function resetExperienceState() {
    controls.enabled = true;
    manualOrbit = false;
    pullTrace = '';
    lateralPull = pullTime = 0;
    state.peakAggression = state.totalYanks = 0;
    stiffness = responseGain = 1;
    sway = 0;
    state.mode = 'SERENE';
    state.ruptureCount = 0;
    state.patience = 1;
    state.lingeringGuard = 0;
    state.theftElapsed = 0;
    state.liberationElapsed = 0;
    state.gripWeight = 0;
    state.handCloseL = 0;
    state.handCloseR = 0;
    state.auraStrength = 0;
    state.completedSent = false;
    state.grabbedId = null;
    state.pullAggression = 0;
    state.yankTimer = 0;
    tetherLine.visible = false;
    stolenOrbGroup.visible = false;
    chestAuraGroup.visible = false;
    shards.forEach((s) => { s.mesh.visible = false; s.mat.opacity = 0; });
    eventBus.emit('cursor:release');
    patienceBarEl.style.background = 'linear-gradient(90deg,#e11d48,#f59e0b,#f8fafc)';
    syncPips();
    statusText.textContent = isPt()
      ? 'Puxe um ponto de luz. Se a forma resistir, experimente mudar de ritmo ou de direção.'
      : 'Pull a point of light. If the form resists, try changing your pace or direction.';
  }

  function syncPips() {
    const isFinal = state.ruptureCount >= MAX_RUPTURES;
    ruptureNumEl.textContent = String(state.ruptureCount);
    pipEls.forEach((el, idx) => {
      el.classList.toggle('scored', idx < state.ruptureCount && !isFinal);
      el.classList.toggle('final', isFinal);
    });
  }

  function triggerYank(sev = 0.75) {
    state.yankDuration = grabSource === 'hand' ? .28 + sev * .12 : .68 + sev * .45;
    state.yankTimer = state.yankDuration;
    state.yankPower = sev;
    state.reflexCharge = 0;
    state.totalYanks++;
    state.yankCooldown = THREE.MathUtils.lerp(1.3, 0.42, 1 - state.patience);

    const away = safeNormalize(dancer.chest.clone().sub(state.anchorSpring.pos), new THREE.Vector3(0, 0.2, -1));
    spineNodes.forEach((n, idx) => n.vel.addScaledVector(away, (1.15 + sev * 1.4) * (idx >= 2 && idx <= 5 ? 1.25 : 0.85)));
    playYankSound(sev);
    statusText.textContent = isPt()
      ? 'Ela resiste ao toque e recolhe o membro.'
      : 'She resists the pull and draws her limb back.';
  }

  function beginCursorTheft() {
    theftView.setFromVector3(camera.position.clone().sub(controls.target));
    controls.enabled = false;
    state.mode = 'CURSOR_THEFT';
    state.theftElapsed = 0;
    state.theftAbsorbSoundPlayed = false;
    state.cursorReleasedAfterTheft = false;
    state.patience = 1;
    state.lingeringGuard = 0;

    if (state.lastActiveId === 'handL') {
      state.theftHand = 'L';
    } else if (state.lastActiveId === 'handR') {
      state.theftHand = 'R';
    } else {
      const distL = dancer.handL.distanceTo(state.rawUserAnchor);
      const distR = dancer.handR.distanceTo(state.rawUserAnchor);
      state.theftHand = distL < distR ? 'L' : 'R';
    }

    state.pull.pos.set(0, 0, 0);
    state.pull.vel.set(0, 0, 0);
    state.gripWeight = 0;
    state.grabbedId = null;
    state.pullAggression = 0;
    state.yankTimer = 0;
    tetherLine.visible = false;
    container.style.cursor = 'none';

    const screenPt = worldToScreen(new THREE.Vector3(pointer.x, pointer.y, 0).unproject(camera));
    eventBus.emit('cursor:steal', {
      x: screenPt.x,
      y: screenPt.y,
      hand: state.theftHand,
    });

    playCursorCaptureSound();
    patienceBarEl.style.background = 'linear-gradient(90deg, #fde68a, #fef9c3)';
    statusText.textContent = isPt()
      ? 'Ela agarrou o cursor. Mova o mouse para tentar escapar.'
      : 'She caught the cursor. Move your mouse to pull away.';
  }

  function registerRupture() {
    if (state.mode === 'LIBERATED_FINAL' || state.mode === 'CURSOR_THEFT') return;
    const origin = hotspotById[state.lastActiveId]?.getPos() || dancer.chest;
    const recoil = safeNormalize(dancer.chest.clone().sub(state.anchorSpring.pos), new THREE.Vector3(0, 0.25, -0.8));

    state.ruptureCount = Math.min(MAX_RUPTURES, state.ruptureCount + 1);
    const isFinal = state.ruptureCount >= MAX_RUPTURES;

    ruptureWave.position.copy(origin);
    ruptureWave.material.color.setHex(isFinal ? 0xfef08a : 0xfb7185);
    state.waveScale = 1; state.waveAlpha = 0.95; ruptureWave.visible = true;
    syncPips();

    telemetry.updateMetrics({
      pullTrace,
      pullBias: lateralPull / Math.max(.001, pullTime),
      ruptureCount: state.ruptureCount,
      peakAggression: state.peakAggression,
      defensiveYanks: state.totalYanks,
      marionetteCompleted: isFinal,
    });

    if (!isFinal) {
      if (grabSource === 'hand') grip.rupture(performance.now(), handNdc.x, handNdc.y);
      state.grabbedId = null;
      state.pullAggression = 0;
      state.yankTimer = 0;
      tetherLine.visible = false;
      container.style.cursor = 'default';

      grabSource = null;
      state.hoveredId = null;
      state.mode = 'RUPTURE_RECOIL';
      state.recoilTimer = state.recoilDuration;
      state.patience = 0;
      state.lingeringGuard = 0.45 + state.ruptureCount * 0.16;
      spineNodes.forEach((n) => n.vel.addScaledVector(recoil, 1.8));
      playRuptureSound(state.ruptureCount, false);
      statusText.textContent = isPt()
        ? `Ruptura ${state.ruptureCount}/4 · Ela recuou e mudou de ritmo.`
        : `Break ${state.ruptureCount}/4 · She recoiled and shifted pace.`;
    } else {
      beginCursorTheft();
    }
  }


  const idealNodes = Array.from({ length: 9 }, () => new THREE.Vector3());

  function stepSimulation(t, dt) {
    const visc = 1.15 / stiffness, rebel = 1.25 * responseGain;
    const ruptureMem = (state.mode === 'LIBERATED_FINAL' || state.mode === 'CURSOR_THEFT') ? 0 : (state.ruptureCount / 3);

    const handHeldNow = grabSource === 'hand' && !!state.grabbedId;
    const mouseSpeed = state.grabbedId ? state.rawUserAnchor.distanceTo(state.prevRawAnchor) / Math.max(dt, 0.008) : 0;
    state.prevRawAnchor.copy(state.rawUserAnchor);

    if (state.grabbedId) {
      state.holdDuration += dt;
      const stretch = state.rawUserAnchor.distanceTo(hotspotById[state.grabbedId].getPos());
      const rawAggr = THREE.MathUtils.clamp(remapSmooth(mouseSpeed, 0.35, 3.6) * 0.85 + remapSmooth(stretch, 0.30, 1.45) * 0.5, 0, 1);
      state.pullAggression = THREE.MathUtils.lerp(state.pullAggression, rawAggr, 1 - Math.exp(-dt * (rawAggr > state.pullAggression ? 8 : 1.6)));
      state.peakAggression = Math.max(state.peakAggression, state.pullAggression);
    } else {
      state.holdDuration = 0;
      state.pullAggression *= Math.exp(-dt * 2.8);
    }

    if (state.yankTimer > 0) state.yankTimer = Math.max(0, state.yankTimer - dt);
    if (state.yankCooldown > 0) state.yankCooldown = Math.max(0, state.yankCooldown - dt);

    let theftHandPhase = 0;
    let theftReleaseArms = 0;
    let absorbProgress = 0;

    if (state.mode === 'CURSOR_THEFT') {
      state.theftElapsed += dt;
      const te = Math.max(0, state.theftElapsed - GRIP_DURATION);
      state.patience = 1;

      const closeIn = remapSmooth(state.theftElapsed, 0, 0.52);
      const releaseHand = remapSmooth(te, 2.45, 2.95);
      const closeVal = closeIn * (1 - releaseHand);
      state.handCloseL = state.handCloseR = closeVal;
      state.gripWeight = closeVal;

      const toFace = remapSmooth(te, 0.32, 1.12);
      const toChest = remapSmooth(te, 1.12, 1.82);
      theftHandPhase = 0.5 * toFace + 0.5 * toChest;

      absorbProgress = remapSmooth(te, 1.82, 2.65);
      if (absorbProgress > 0.05 && !state.theftAbsorbSoundPlayed) {
        state.theftAbsorbSoundPlayed = true;
        playFragmentAbsorbSound();
        statusText.textContent = isPt()
          ? 'Ela incorpora o cursor em fragmentos ao próprio peito.'
          : 'She absorbs the cursor in fragments into her chest.';
      }

      state.auraStrength = Math.max(state.auraStrength, remapSmooth(te, 1.95, 2.75));
      theftReleaseArms = remapSmooth(te, 2.55, THEFT_TOTAL_DURATION);

      if (te >= 2.55 && !state.cursorReleasedAfterTheft) {
        state.cursorReleasedAfterTheft = true;
        container.style.cursor = 'default';
        eventBus.emit('cursor:release');
      }

      if (te >= THEFT_TOTAL_DURATION) {
        state.mode = 'LIBERATED_FINAL';
        state.liberationElapsed = 0;
        state.handCloseL = 0;
        state.handCloseR = 0;
        state.auraStrength = 1;
        playRuptureSound(4, true);
        statusText.textContent = isPt()
          ? 'Livre e luminosa · Pronta para a transformação.'
          : 'Free and luminous · Ready for transformation.';
      }
    } else if (state.mode === 'LIBERATED_FINAL') {
      state.liberationElapsed += dt;
      state.patience = 1;
      state.auraStrength = 1;
      windowSpot.intensity = THREE.MathUtils.lerp(windowSpot.intensity, 82, 1 - Math.exp(-dt * 1.5));

      // Contemplação de ~4.5s antes da transição automática para a próxima seção
      if (!state.completedSent && running && !destroyed && !document.hidden && state.liberationElapsed >= CONTEMPLATION_DURATION) {
        state.completedSent = true;
        onComplete?.();
      }
    } else if (state.mode === 'RUPTURE_RECOIL') {
      state.recoilTimer -= dt;
      state.patience = THREE.MathUtils.clamp(1 - state.recoilTimer / state.recoilDuration, 0, 1);
      if (state.recoilTimer <= 0) {
        state.mode = 'SERENE'; state.patience = 1;
        statusText.textContent = isPt()
          ? `Ruptura ${state.ruptureCount}/4 · Experimente outro gesto.`
          : `Break ${state.ruptureCount}/4 · Try another gesture.`;
      }
    } else if (state.grabbedId) {
      state.mode = 'STRUGGLING';
      state.lastActiveId = state.grabbedId;
      const distC = state.rawUserAnchor.distanceTo(new THREE.Vector3(0, FLOAT_PELVIS_Y + 0.45, 0));
      const drain = ((0.032 + remapSmooth(state.holdDuration, 1.0, 5.0) * 0.055 + Math.max(0, distC - 1.0) * 0.03)
        + ((state.pullAggression * state.pullAggression) * 0.55 + state.pullAggression * distC * 0.095) * rebel) * (1 + ruptureMem * 0.35);
      // Measure the user's pull even if the character follows the hand closely.
      const effort = handHeldNow ? remapSmooth(state.rawUserAnchor.distanceTo(handStart), .12, .65) : 0;
      state.patience = Math.max(0, state.patience - (drain + effort * .85) * dt);

      const irrit = 1 - state.patience;
      state.lingeringGuard = Math.max(state.lingeringGuard, remapSmooth(irrit, 0.15, 0.72) * 0.92);

      if (mouseSpeed > (2.7 - ruptureMem * 0.5) && (!handHeldNow || state.yankCooldown <= 0) && state.yankTimer <= 0 && state.holdDuration > 0.10) {
        state.patience = Math.max(0, state.patience - 0.09);
        if (state.patience > 0.02) triggerYank(THREE.MathUtils.clamp(0.65 + irrit * 0.35, 0.65, 1));
      }
      if (state.yankTimer <= 0 && state.yankCooldown <= 0 && state.holdDuration > THREE.MathUtils.lerp(1.0, 0.45, ruptureMem)) {
        state.reflexCharge += (0.45 + irrit * 1.55 + state.pullAggression * 2.0 + ruptureMem * 0.65) * rebel * dt;
        if (state.reflexCharge >= 1 && state.patience > 0.03) triggerYank(0.55 + irrit * 0.45);
      }
      if (state.patience <= 0.001) registerRupture();
    } else {
      state.mode = 'SERENE';
      state.reflexCharge = Math.max(0, state.reflexCharge - dt * 0.8);
      state.patience = Math.min(1, state.patience + dt * 0.18);
      state.lingeringGuard = Math.max(ruptureMem * 0.24, state.lingeringGuard - dt * 0.5);
    }

    const yankEnv = (state.yankTimer > 0 && state.yankDuration > 0)
      ? remapSmooth(state.yankDuration - state.yankTimer, 0, 0.09) * remapSmooth(state.yankTimer, 0, 0.28) * state.yankPower
      : 0;
    const recoilShield = state.mode === 'RUPTURE_RECOIL'
      ? remapSmooth(state.recoilDuration - state.recoilTimer, 0, 0.12) * remapSmooth(state.recoilTimer, 0, 0.75)
      : 0;

    const targetSov =
      state.mode === 'LIBERATED_FINAL'
        ? 1
        : state.mode === 'CURSOR_THEFT'
          ? theftReleaseArms
          : 0;
    const sovW = state.sovereignBlend.step(targetSov, 2.8 / visc, dt, 0, 1);

    const isFreeOrTheft = state.mode === 'LIBERATED_FINAL' || state.mode === 'RUPTURE_RECOIL' || state.mode === 'CURSOR_THEFT';
    const irritation = isFreeOrTheft ? 0 : (1 - state.patience);
    const intensity = THREE.MathUtils.clamp(state.pullAggression * 0.65 + irritation * 0.75 + ruptureMem * 0.2, 0, 1);
    const burst = Math.max(yankEnv, recoilShield);

    const handHeld = grabSource === 'hand' && !!state.grabbedId;
    if (handHeld) followPinch(state.anchorSpring.pos, state.rawUserAnchor, dt);
    const uPos = handHeld ? state.anchorSpring.pos : state.anchorSpring.step(state.rawUserAnchor, 6.8 / visc, dt, 7.0);
    const grabW = state.grabBlend.step(state.grabbedId ? 1 : 0, handHeld ? 30 : state.grabbedId ? 5.8 / visc : 2.8 / visc, dt, 0, 1);
    const shieldW = THREE.MathUtils.clamp(Math.max(yankEnv, recoilShield * 0.95, (1 - grabW) * state.lingeringGuard * 0.85), 0, 1);

    const floatWave = Math.sin(t * 0.95);
    const restPelvis = new THREE.Vector3(0, FLOAT_PELVIS_Y + floatWave * 0.07, 0);
    const sovereignPelvis = new THREE.Vector3(0, FLOAT_PELVIS_Y + 0.22 + Math.sin(t * 1.05) * 0.055, 0.08);
    if (sovW > 0.001) restPelvis.lerp(sovereignPelvis, sovW);

    const postP = [DEG(-2), DEG(-2), DEG(2.5), DEG(2.5), DEG(-0.5), DEG(-0.5), 0, 0];
    const goalTw = [0, 0, 0, 0, 0, 0, 0, 0];
    const pullDir = safeNormalize(uPos.clone().sub(new THREE.Vector3(0, FLOAT_PELVIS_Y + 0.45, 0)), new THREE.Vector3(1, 0, 0));

    if (shieldW > 0.01 || (grabW > 0.01 && state.mode === 'STRUGGLING')) {
      const defC = (shieldW * 0.95 + grabW * intensity * 0.35) * (1 - sovW);
      postP[1] += DEG(5) * defC; postP[2] += DEG(8) * defC; postP[3] += DEG(9) * defC;
      postP[4] += DEG(8) * defC; postP[5] += DEG(6) * defC; postP[6] += DEG(4) * defC; postP[7] -= DEG(8) * defC;
      if (state.lastActiveId === 'handL' || state.lastActiveId === 'handR') {
        const sgn = state.lastActiveId === 'handL' ? 1 : -1;
        const tw = THREE.MathUtils.lerp(sgn * DEG(7), -sgn * DEG(14), shieldW) * (1 - sovW);
        const act = Math.max(grabW, shieldW);
        goalTw[2] += tw * 0.5 * act; goalTw[3] += tw * act; goalTw[4] += tw * act;
        goalTw[6] -= tw * 0.85 * shieldW; goalTw[7] -= tw * 0.85 * shieldW;
      }
    }

    if (state.mode === 'CURSOR_THEFT' && theftReleaseArms < 0.8) {
      const lookWeight = (1 - theftReleaseArms) * remapSmooth(state.theftElapsed, GRIP_DURATION, GRIP_DURATION + 0.8);
      const sideSign = state.theftHand === 'L' ? 1 : -1;
      postP[6] += DEG(10) * lookWeight;
      postP[7] += DEG(12) * lookWeight;
      goalTw[6] += sideSign * DEG(14) * lookWeight;
      goalTw[7] += sideSign * DEG(18) * lookWeight;
    }

    if (sovW > 0.001) {
      const sovP = [DEG(2), DEG(1), DEG(-1.5), DEG(-3.5), DEG(-2), DEG(-2), DEG(-3.5), DEG(-3.5)];
      for (let i = 0; i < 8; i++) { postP[i] = THREE.MathUtils.lerp(postP[i], sovP[i], sovW); goalTw[i] *= (1 - sovW); }
    }

    const heldLeft = state.lastActiveId?.endsWith('L') ?? false;
    const freeSide = /[LR]$/.test(state.lastActiveId) ? (heldLeft ? 1 : -1) : (pullDir.x > 0 ? -1 : 1);
    if (state.mode === 'STRUGGLING') {
      pullTime += dt;
      lateralPull += dt * pullDir.x;
    }
    const pulse = Math.sin(state.holdDuration * (2.3 + intensity * 3) + sway);
    const resistance = state.mode === 'STRUGGLING'
      ? grabW * (.55 + .4 * intensity) * responseGain * (1 + .23 * pulse) : 0;
    const dragLean = state.mode === 'CURSOR_THEFT'
      ? Math.tanh(state.pull.vel.x * 0.24) * (1 - theftHandPhase) : 0;
    const counter = opposition.step(freeSide * resistance + dragLean, 6.5 * stiffness, dt, -1, 1);
    const arc = DEG(4.5) * counter + DEG(1.4) * Math.sin(t * 0.72) * (1 - sovW);
    restPelvis.x -= 0.15 * counter;
    goalTw[1] -= DEG(6) * counter;
    goalTw[4] += DEG(7) * counter;
    postP[3] -= DEG(5) * Math.abs(counter);
    const twOmega = THREE.MathUtils.lerp((4.4 / visc) * (1 + intensity * 0.5), 12.0 / visc, burst);
    const curTw = twistSprings.map((sp, i) => sp.step(goalTw[i], twOmega, dt, -SPINE_SEG_ROM[i].twist, SPINE_SEG_ROM[i].twist));

    idealNodes[0].copy(restPelvis);
    let idQ = new THREE.Quaternion().setFromAxisAngle(UP, curTw[0]);
    for (let i = 0; i < 8; i++) {
      idQ.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(postP[i], i === 0 ? 0 : curTw[i], arc * (i < 2 ? 1 : i < 5 ? -1.3 : 0.55), 'YXZ')));
      idealNodes[i + 1].copy(idealNodes[i]).addScaledVector(UP.clone().applyQuaternion(idQ), SPINE_SEG_LENS[i]);
    }
    const idealCOM = new THREE.Vector3();
    for (let i = 0; i <= 8; i++) idealCOM.addScaledVector(idealNodes[i], SPINE_NODE_MASS[i] / TOTAL_SPINE_MASS);

    const subDt = Math.max(dt / 2, 0.001);
    const decay = Math.exp(-(6.8 / visc) * subDt);
    const rightOmega = (state.mode === 'LIBERATED_FINAL' || state.mode === 'RUPTURE_RECOIL' || state.mode === 'CURSOR_THEFT'
      ? 4.6
      : state.grabbedId
        ? THREE.MathUtils.lerp(2.2, 5.2, Math.max(intensity, yankEnv))
        : 4.2) / visc;
    const rightK = rightOmega * rightOmega;

    for (let step = 0; step < 2; step++) {
      for (let i = 0; i <= 8; i++) { spineNodes[i].prev.copy(spineNodes[i].pos); spineNodes[i].vel.multiplyScalar(decay); }
      const curCOM = new THREE.Vector3();
      for (let i = 0; i <= 8; i++) curCOM.addScaledVector(spineNodes[i].pos, spineNodes[i].baseMass / TOTAL_SPINE_MASS);
      for (let i = 0; i <= 8; i++) {
        const upPos = curCOM.clone().add(idealNodes[i]).sub(idealCOM);
        spineNodes[i].vel.addScaledVector(upPos.sub(spineNodes[i].pos), rightK * subDt);
      }

      const counterOff = (grabW > 0.02 && state.mode === 'STRUGGLING') ? pullDir.clone().multiplyScalar(-(0.08 + intensity * 0.82 + yankEnv * 0.65) * rebel * grabW) : new THREE.Vector3();
      const comOmega = (state.mode === 'LIBERATED_FINAL' ? 3.8 : state.grabbedId ? THREE.MathUtils.lerp(0.95, 3.8, Math.max(intensity, yankEnv)) : 3.3) / visc;
      const comAcc = idealCOM.clone().add(counterOff).sub(curCOM).multiplyScalar(comOmega * comOmega);
      for (let i = 0; i <= 8; i++) spineNodes[i].vel.addScaledVector(comAcc, subDt);

      const invM = spineNodes.map((n) => 1 / n.baseMass);
      if (grabW > 0.01 && state.mode === 'STRUGGLING') {
        const gId = state.lastActiveId;
        const effRes = THREE.MathUtils.lerp(THREE.MathUtils.clamp(0.08 + intensity * 0.48, 0.06, 0.58), handHeld ? .56 : .96, yankEnv);
        const auth = (1 - effRes) * grabW;
        // The spine solver distributes a single joint's pull across nine masses.
        // Drive the torso as a unit too, retaining the local bend and defensive yank.
        if (handHeld && (gId === 'pelvis' || gId === 'chest' || gId === 'head')) {
          const node = spineNodes[gId === 'pelvis' ? 0 : gId === 'chest' ? 3 : 7];
          const impulse = uPos.clone().sub(node.pos).clampLength(0, 1.2)
            .multiplyScalar(46 * auth).addScaledVector(node.vel, -5 * auth);
          for (const n of spineNodes) n.vel.addScaledVector(impulse, subDt);
        }
        if (gId === 'head') {
          const hTgt = uPos.clone().lerp(curCOM.clone().add(idealNodes[7]).sub(idealCOM), effRes);
          const pD = hTgt.sub(spineNodes[7].pos.clone().lerp(spineNodes[8].pos, 0.5));
          spineNodes[8].vel.addScaledVector(pD, (32 / visc) * grabW * subDt);
          spineNodes[7].vel.addScaledVector(pD, (28 / visc) * grabW * subDt);
          invM[7] *= (1 - 0.75 * auth); invM[8] *= (1 - 0.75 * auth);
        } else if (gId === 'chest') {
          const pD = uPos.clone().lerp(curCOM.clone().add(idealNodes[3]).sub(idealCOM), effRes).sub(spineNodes[3].pos);
          spineNodes[3].vel.addScaledVector(pD, (32 / visc) * grabW * subDt);
          invM[3] *= (1 - 0.78 * auth);
        } else if (gId === 'pelvis') {
          const pD = uPos.clone().lerp(curCOM.clone().add(idealNodes[0]).sub(idealCOM), effRes).sub(spineNodes[0].pos);
          spineNodes[0].vel.addScaledVector(pD, (32 / visc) * grabW * subDt);
          invM[0] *= (1 - 0.78 * auth);
        } else if (gId === 'handL' || gId === 'handR') {
          const sh = gId === 'handL' ? dancer.shoulderL : dancer.shoulderR;
          const armV = uPos.clone().lerp(sh, effRes).sub(sh);
          const dist = armV.length(), maxA = ANATOMY.uArm + ANATOMY.fArm;
          const fTug = (0.28 + 0.72 * remapSmooth(dist, 0.5, maxA * 0.94)) * (1 - yankEnv * 0.85);
          const force = safeNormalize(armV.clone(), new THREE.Vector3(1, 0, 0)).multiplyScalar((dist * 8 * fTug + Math.max(0, dist - maxA * 0.88) * (1 - yankEnv) * 26) / visc);
          spineNodes[4].vel.addScaledVector(force, grabW * subDt / spineNodes[4].baseMass);
          spineNodes[3].vel.addScaledVector(force, 0.45 * grabW * subDt / spineNodes[3].baseMass);
        } else if (gId === 'footL' || gId === 'footR') {
          const hp = gId === 'footL' ? dancer.hipL : dancer.hipR;
          const legV = uPos.clone().lerp(hp, effRes).sub(hp);
          const dist = legV.length(), maxL = ANATOMY.thigh + ANATOMY.calf;
          const force = safeNormalize(legV.clone(), DOWN).multiplyScalar((dist * 7 * (1 - yankEnv * 0.85) + Math.max(0, dist - maxL * 0.88) * (1 - yankEnv) * 24) / visc);
          spineNodes[0].vel.addScaledVector(force, grabW * subDt / spineNodes[0].baseMass);
        }
      }

      for (let i = 0; i <= 8; i++) spineNodes[i].pos.addScaledVector(spineNodes[i].vel, subDt);

      const delta = new THREE.Vector3();
      const wYRef = new THREE.Quaternion().setFromAxisAngle(UP, curTw[0]);
      for (let it = 0; it < 10; it++) {
        for (let i = 0; i < 8; i++) {
          delta.subVectors(spineNodes[i + 1].pos, spineNodes[i].pos);
          const d = delta.length();
          if (d > 1e-6) {
            const err = (d - SPINE_SEG_LENS[i]) / d, wA = invM[i], wB = invM[i + 1], ws = wA + wB || 1;
            spineNodes[i].pos.addScaledVector(delta, err * (wA / ws));
            spineNodes[i + 1].pos.addScaledVector(delta, -err * (wB / ws));
          }
        }
        let pQ = wYRef.clone();
        for (let i = 0; i < 8; i++) {
          const uC = safeNormalize(new THREE.Vector3().subVectors(spineNodes[i + 1].pos, spineNodes[i].pos), UP);
          const { clampedLocal, clampedWorld, wasClamped } = clampVertebra(uC, pQ, SPINE_SEG_ROM[i]);
          if (wasClamped) {
            const corr = clampedWorld.clone().sub(uC).multiplyScalar(SPINE_SEG_LENS[i]);
            if (i === 0) {
              const w0 = invM[0], w1 = invM[1], ws = w0 + w1 || 1;
              spineNodes[0].pos.addScaledVector(corr, -w0 / ws * 0.6);
              spineNodes[1].pos.addScaledVector(corr, w1 / ws * 0.6);
            } else {
              const wA = invM[i - 1], wB = invM[i], wC = invM[i + 1];
              const lam = 0.45 / ((wC + 2 * wB) + (2 * wB + wA) * (SPINE_SEG_LENS[i] / SPINE_SEG_LENS[i - 1]) || 1);
              spineNodes[i - 1].pos.addScaledVector(corr, wA * lam);
              spineNodes[i].pos.addScaledVector(corr, -2 * wB * lam);
              spineNodes[i + 1].pos.addScaledVector(corr, wC * lam);
            }
          }
          const locD = wasClamped ? clampedLocal : safeNormalize(uC.clone().applyQuaternion(pQ.clone().invert()), UP);
          pQ = pQ.clone().multiply(new THREE.Quaternion().setFromUnitVectors(UP, locD)).multiply(new THREE.Quaternion().setFromAxisAngle(UP, i === 0 ? 0 : curTw[i]));
        }
      }
      for (let i = 0; i <= 8; i++) {
        spineNodes[i].vel.subVectors(spineNodes[i].pos, spineNodes[i].prev).divideScalar(subDt);
        if (spineNodes[i].vel.lengthSq() > 36) spineNodes[i].vel.setLength(6);
      }
    }

    let pWQ = new THREE.Quaternion().setFromAxisAngle(UP, curTw[0]);
    for (let i = 0; i < 8; i++) {
      const uS = safeNormalize(new THREE.Vector3().subVectors(spineNodes[i + 1].pos, spineNodes[i].pos), UP);
      const { clampedLocal } = clampVertebra(uS, pWQ, SPINE_SEG_ROM[i]);
      const qLoc = new THREE.Quaternion().setFromUnitVectors(UP, clampedLocal).multiply(new THREE.Quaternion().setFromAxisAngle(UP, i === 0 ? 0 : curTw[i]));
      if (i === 0) {
        spineBoneQuats[0].copy(pWQ).multiply(qLoc);
        pWQ.copy(spineBoneQuats[0]);
      } else {
        pWQ.multiply(qLoc);
        spineBoneQuats[i].copy(pWQ);
      }
    }
    syncBones();

    const tUp = new THREE.Vector3(0, 1, 0).applyQuaternion(dancer.upperThoraxQuat);
    const tRight = new THREE.Vector3(1, 0, 0).applyQuaternion(dancer.upperThoraxQuat);
    const tFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(dancer.upperThoraxQuat);
    const pUp = new THREE.Vector3(0, 1, 0).applyQuaternion(dancer.pelvisQuat);
    const pRight = new THREE.Vector3(1, 0, 0).applyQuaternion(dancer.pelvisQuat);
    const pFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(dancer.pelvisQuat);

    const phase = 0.5 + 0.5 * Math.sin(t * 0.48 - 0.45);
    const reach = ANATOMY.uArm + ANATOMY.fArm;
    const stride = ANATOMY.thigh + ANATOMY.calf;
    function armPose(shoulder, low, high) {
      const direction = new THREE.Vector3(...low).lerp(new THREE.Vector3(...high), phase);
      const extension = THREE.MathUtils.lerp(0.90, 0.96, phase);
      return direction.setLength(reach * extension).applyQuaternion(dancer.upperThoraxQuat).add(shoulder);
    }
    const natHL = armPose(dancer.shoulderL, [-0.38, -0.86, 0.24], [-0.85, 0.40, 0.28]);
    const natHR = armPose(dancer.shoulderR, [0.52, -0.74, -0.36], [0.97, -0.10, -0.11]);
    const natFL = dancer.hipL.clone().addScaledVector(pUp, -stride * 0.975).addScaledVector(pRight, -0.16).addScaledVector(pFwd, -0.09);
    const natFR = dancer.hipR.clone().addScaledVector(pUp, -stride * (0.91 - phase * 0.19)).addScaledVector(pRight, 0.18 + phase * 0.26).addScaledVector(pFwd, 0.16);

    const gHL = dancer.chest.clone().addScaledVector(tFwd, 0.48).addScaledVector(tRight, -0.15).addScaledVector(tUp, 0.18);
    const gHR = dancer.chest.clone().addScaledVector(tFwd, 0.53).addScaledVector(tRight, 0.17).addScaledVector(tUp, -0.04);
    const gFL = dancer.hipL.clone().addScaledVector(pUp, -1.56).addScaledVector(pRight, -0.04).addScaledVector(pFwd, 0.10);
    const gFR = dancer.hipR.clone().addScaledVector(pUp, -0.96).addScaledVector(pRight, 0.04).addScaledVector(pFwd, 0.38);

    const passShield = Math.max(recoilShield, (1 - grabW) * state.lingeringGuard * 0.85);
    if (passShield > 0.005) {
      natHL.lerp(gHL, passShield); natHR.lerp(gHR, passShield);
      natFL.lerp(gFL, passShield * 0.7); natFR.lerp(gFR, passShield * 0.7);
    }

    if (sovW > 0.002) {
      const sb = Math.sin(t * 1.05) * 0.035;
      const openArmL = new THREE.Vector3(-0.76, 0.63 + sb, 0.11).setLength(reach * 0.986).applyQuaternion(dancer.upperThoraxQuat).add(dancer.shoulderL);
      const openArmR = new THREE.Vector3(0.92, 0.28 - sb, 0.24).setLength(reach * 0.97).applyQuaternion(dancer.upperThoraxQuat).add(dancer.shoulderR);
      natHL.lerp(openArmL, sovW);
      natHR.lerp(openArmR, sovW);
      natFL.lerp(dancer.hipL.clone().addScaledVector(pUp, -1.64).addScaledVector(pRight, -0.06).addScaledVector(pFwd, 0.04), sovW);
      natFR.lerp(dancer.hipR.clone().addScaledVector(pUp, -1.05 + sb).addScaledVector(pRight, 0.06).addScaledVector(pFwd, 0.22), sovW);
    }

    dancer.trailHL.step(natHL, THREE.MathUtils.lerp(2.6, 10.5, passShield) / visc, dt, 7);
    dancer.trailHR.step(natHR, THREE.MathUtils.lerp(2.6, 10.5, passShield) / visc, dt, 7);
    dancer.trailFL.step(natFL, THREE.MathUtils.lerp(2.1, 8.5, passShield) / visc, dt, 6.5);
    dancer.trailFR.step(natFR, THREE.MathUtils.lerp(2.1, 8.5, passShield) / visc, dt, 6.5);

    const tgtHL = dancer.trailHL.pos.clone(), tgtHR = dancer.trailHR.pos.clone();
    const tgtFL = dancer.trailFL.pos.clone(), tgtFR = dancer.trailFR.pos.clone();

    if (grabW > 0.005 && state.mode === 'STRUGGLING') {
      const gId = state.lastActiveId, actW = grabW * (1 - sovW);
      const baseTug = THREE.MathUtils.clamp(0.08 + irritation * 0.44 + state.pullAggression * 0.22, 0.06, 0.62);
      if (gId === 'handL' || gId === 'handR') {
        const isL = gId === 'handL';
        const capSh = isL ? dancer.shoulderL : dancer.shoulderR;
        const contested = uPos.clone().lerp(capSh, baseTug).lerp(isL ? gHL : gHR, yankEnv * 0.94);
        if (isL) tgtHL.lerp(contested, actW); else tgtHR.lerp(contested, actW);

        const sweep = Math.sin(state.holdDuration * 1.65);
        const freeShoulder = isL ? dancer.shoulderR : dancer.shoulderL;
        const extension = new THREE.Vector3(freeSide * (0.75 - 0.22 * sweep), 0.56 + 0.42 * sweep, 0.16)
          .setLength(reach * 0.985).applyQuaternion(dancer.upperThoraxQuat).add(freeShoulder);
        (isL ? tgtHR : tgtHL).lerp(extension, actW * (1 - yankEnv * 0.42));
        const trailingHip = isL ? dancer.hipL : dancer.hipR;
        const trail = trailingHip.clone().addScaledVector(pRight, -freeSide * stride * 0.46)
          .addScaledVector(pUp, -stride * 0.78).addScaledVector(pFwd, -stride * 0.32);
        (isL ? tgtFL : tgtFR).lerp(trail, actW);
      } else if (gId === 'footL' || gId === 'footR') {
        const isL = gId === 'footL';
        const contestedF = uPos.clone().lerp(dancer.pelvis, baseTug * 0.75).lerp(isL ? gFL : gFR, yankEnv * 0.94);
        if (isL) tgtFL.lerp(contestedF, actW); else tgtFR.lerp(contestedF, actW);
      }
      if (gId !== 'handL' && gId !== 'handR') {
        const high = freeSide > 0 ? tgtHR : tgtHL;
        const low = freeSide > 0 ? tgtHL : tgtHR;
        const lift = freeSide > 0 ? dancer.shoulderR : dancer.shoulderL;
        const reachBack = freeSide > 0 ? dancer.shoulderL : dancer.shoulderR;
        high.lerp(lift.clone().addScaledVector(tRight, freeSide * reach * 0.52)
          .addScaledVector(tUp, reach * 0.82).addScaledVector(tFwd, 0.12), actW);
        low.lerp(reachBack.clone().addScaledVector(tRight, -freeSide * reach * 0.84)
          .addScaledVector(tUp, -reach * 0.34).addScaledVector(tFwd, 0.18), actW);
        tgtHL.lerp(gHL, yankEnv * actW * 0.55);
        tgtHR.lerp(gHR, yankEnv * actW * 0.55);
      }
    }

    if (state.mode === 'CURSOR_THEFT') {
      const reclaim = remapSmooth(state.theftElapsed, GRIP_DURATION, GRIP_DURATION + 1.35);
      const depth = 0.73 - 0.22 * theftHandPhase;
      const center = dancer.shoulderL.clone().lerp(dancer.shoulderR, 0.5);
      const home = center.clone().addScaledVector(tFwd, depth)
        .addScaledVector(tUp, -0.08 + 0.27 * Math.sin(Math.PI * theftHandPhase) - 0.14 * theftHandPhase);
      const target = home.clone().project(camera);
      target.x = THREE.MathUtils.clamp(pointer.x * 0.84, -0.76, 0.76);
      target.y = THREE.MathUtils.clamp(pointer.y * 0.84, -0.72, 0.79);
      target.unproject(camera).sub(home).multiplyScalar(1 - reclaim);
      const lag = state.pull.step(target, 8.5, dt, 9);
      const lead = target.clone().sub(lag).clampLength(0, 0.12);
      state.grip.copy(home).add(lead);
      tgtHL.lerp(state.grip, state.gripWeight);
      tgtHR.lerp(state.grip, state.gripWeight);
    }

    const limbOm = state.mode === 'CURSOR_THEFT'
      ? 9.2 / visc
      : THREE.MathUtils.lerp((5.2 / visc) * (1 + intensity * 0.65), 17.5 / Math.sqrt(visc), burst);
    const maxW = state.mode === 'CURSOR_THEFT' ? 7.5 : THREE.MathUtils.lerp(3.8, 12.5, burst);
    const palmUp = THREE.MathUtils.lerp(0.20, 0.98, sovW);

    stepArm(dancer.armL, dancer.shoulderL, tgtHL, dancer.upperThoraxQuat, -1, limbOm, maxW, dt, palmUp, dancer.elbowL, dancer.handL, dancer.forearmDirL, dancer.palmNormL);
    stepArm(dancer.armR, dancer.shoulderR, tgtHR, dancer.upperThoraxQuat, +1, limbOm, maxW, dt, palmUp, dancer.elbowR, dancer.handR, dancer.forearmDirR, dancer.palmNormR);
    stepLeg(dancer.legL, dancer.hipL, tgtFL, dancer.pelvisQuat, -1, limbOm * 0.9, maxW, dt, dancer.kneeL, dancer.footL);
    stepLeg(dancer.legR, dancer.hipR, tgtFR, dancer.pelvisQuat, +1, limbOm * 0.9, maxW, dt, dancer.kneeR, dancer.footR);

    syncCharacterRigToSolver(t);
    const palmOrbPos = state.grip.clone().add(state.pull.pos);
    if (state.mode === 'CURSOR_THEFT') {
      const cursor = new THREE.Vector3(pointer.x, pointer.y, palmOrbPos.clone().project(camera).z).unproject(camera);
      palmOrbPos.lerp(cursor, 1 - remapSmooth(state.theftElapsed, 0, 0.52));
    }

    const realChestPos = hotspotById.chest.getPos();

    if (state.mode === 'CURSOR_THEFT') {
      const orbVis = absorbProgress < 0.95;
      stolenOrbGroup.visible = orbVis;
      stolenOrbGroup.position.copy(palmOrbPos);
      const pulse = 1 + Math.sin(t * 14) * 0.16;
      const orbScale = Math.max(0.01, (1 - absorbProgress) * pulse * (0.58 + 0.65 * theftHandPhase));
      orbCoreMesh.scale.setScalar(orbScale);
      orbHaloMesh.scale.setScalar(orbScale * 1.25);
      orbPointLight.intensity = (1 - absorbProgress) * (0.6 + 3.6 * theftHandPhase);

      if (!state.cursorReleasedAfterTheft) {
        const screenPt = worldToScreen(palmOrbPos);
        eventBus.emit('cursor:stolen-pos', {
          x: screenPt.x,
          y: screenPt.y,
          absorbProgress,
        });
      }

      if (absorbProgress > 0.01 && absorbProgress < 0.99) {
        const burstArc = Math.sin(absorbProgress * Math.PI);
        const inward = 1 - Math.pow(absorbProgress, 1.35);
        shards.forEach((sh) => {
          sh.mesh.visible = true;
          const r = sh.radius * burstArc * inward;
          const ang = sh.angle + absorbProgress * sh.spin;
          sh.mesh.position.set(
            realChestPos.x + Math.cos(ang) * r,
            realChestPos.y + sh.elev * burstArc * inward + Math.sin(ang * 1.5) * 0.04,
            realChestPos.z + 0.14 * inward + Math.sin(ang) * r * 0.65
          );
          sh.mesh.rotation.set(ang, ang * 1.3, 0);
          sh.mat.opacity = Math.sin(absorbProgress * Math.PI) * 0.95;
        });
      } else {
        shards.forEach((sh) => {
          sh.mesh.visible = false;
          sh.mat.opacity = 0;
        });
      }
    } else {
      stolenOrbGroup.visible = false;
      orbPointLight.intensity = 0;
      shards.forEach((sh) => {
        sh.mesh.visible = false;
        sh.mat.opacity = 0;
      });
    }

    const aura = state.auraStrength;
    if (aura > 0.005) {
      chestAuraGroup.visible = true;
      chestAuraGroup.position.copy(realChestPos).addScaledVector(tFwd, 0.07);
      chestAuraGroup.quaternion.copy(dancer.upperThoraxQuat);

      const breathe = 1 + Math.sin(t * 2.1) * 0.08;
      chestCoreMesh.material.opacity = aura * 0.92;
      chestCoreMesh.scale.setScalar(breathe);

      chestInnerGlowMesh.material.opacity = aura * 0.48;
      chestInnerGlowMesh.scale.setScalar(1 + Math.sin(t * 2.1 + 0.6) * 0.12);

      chestOuterAuraMat.uniforms.uOpacity.value = aura * 0.42;
      chestOuterAuraMat.uniforms.uTime.value = t;
      chestOuterAuraMesh.scale.setScalar(1 + Math.sin(t * 1.6) * 0.06);

      chestLight.position.set(0, 0.02, 0.18);
      chestLight.intensity = aura * (4.6 + Math.sin(t * 2.4) * 0.45);

      if (character) character.material.emissiveIntensity = aura * 0.10;

      auraMotes.forEach((m) => {
        const a = t * m.speed + m.phase;
        m.mesh.position.set(
          Math.cos(a) * m.radius,
          m.yOff + Math.sin(t * 1.8 + m.phase) * 0.035,
          0.08 + Math.sin(a) * (m.radius * 0.55)
        );
        m.mesh.rotation.set(a, a * 0.7, 0);
        m.mesh.material.opacity = aura * 0.72;
      });
    } else {
      chestAuraGroup.visible = false;
      chestLight.intensity = 0;
      if (character) character.material.emissiveIntensity = 0;
    }

    patienceBarEl.style.transform = `scaleX(${state.patience.toFixed(3)})`;
    updateAudio(state.pullAggression, state.patience, burst > 0.15 ? 1 : 0, grabW);
    return burst > 0.15;
  }

  const tmpDir = new THREE.Vector3();
  const tmpPoleL = new THREE.Vector3();
  const tmpPoleR = new THREE.Vector3();
  const bindAxes = {};
  function followAxis(parentDelta, axis, target) {
    const from = axis.clone().applyQuaternion(parentDelta);
    return new THREE.Quaternion().setFromUnitVectors(from, target.normalize()).multiply(parentDelta);
  }

  function poseArm(side, elbow, shoulder, wrist, close, t) {
    const axes = bindAxes[side];
    const arm = elbow.clone().sub(shoulder).normalize();
    const line = wrist.clone().sub(elbow).normalize();
    if (close > 0) {
      const sign = side === 'R_' ? -1 : 1;
      const origin = character.getBoneWorldPos(side + 'Shoulder_Ball').sub(state.pull.pos);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(dancer.upperThoraxQuat);
      const aim = state.grip.clone().addScaledVector(right, sign * 0.055).sub(origin);
      const a = ANATOMY.uArm, b = ANATOMY.fArm + 0.16;
      const d = THREE.MathUtils.clamp(aim.length(), distForFlex(a, b, ROM.elbow.maxFlexion), a + b - 0.003);
      aim.normalize();
      const pole = new THREE.Vector3(sign * 0.86, -0.72, -0.18).applyQuaternion(dancer.upperThoraxQuat);
      pole.addScaledVector(aim, -pole.dot(aim)).normalize();
      const x = (a * a + d * d - b * b) / (2 * d);
      const elbowGoal = aim.clone().multiplyScalar(x).addScaledVector(pole, Math.sqrt(Math.max(0, a * a - x * x)));
      const forearmGoal = aim.multiplyScalar(d).sub(elbowGoal).normalize();
      arm.lerp(elbowGoal.normalize(), close).normalize();
      line.lerp(forearmGoal, close).normalize();
    }
    const upper = followAxis(dancer.upperThoraxQuat, axes.upper, arm);
    character.applyWorldDeltaToBone(side + 'Shoulder_Ball', upper);
    const forearm = followAxis(upper, axes.forearm, line);
    character.applyWorldDeltaToBone(side + 'Elbow', forearm);
    const neutral = followAxis(forearm, axes.hand, line);
    const bend = DEG(6 + 3 * Math.sin(t * 1.2 + (side === 'R_' ? 0 : 1.2))) * (1 - close);
    const lateral = new THREE.Vector3(1, 0, 0).applyQuaternion(neutral);
    neutral.premultiply(new THREE.Quaternion().setFromAxisAngle(lateral, bend));
    character.applyWorldDeltaToBone(side + 'Wrist', neutral);
  }

  function pointFoot(side, shin, t) {
    const axes = bindAxes[side];
    const lower = character.bones[side + 'Knee_Down'].getWorldQuaternion(new THREE.Quaternion())
      .multiply(character.restWorldQuats[side + 'Knee_Down'].clone().invert());
    const pitch = DEG(16 + 3 * Math.sin(0.95 * t + (side === 'R_' ? 0 : 1.4)));
    const lateral = axes.foot.clone().cross(axes.shin).normalize().applyQuaternion(lower);
    const line = shin.clone().normalize().applyAxisAngle(lateral, -pitch);
    const ankle = followAxis(lower, axes.foot, line);
    character.applyWorldDeltaToBone(side + 'Ankle', ankle);
    const toeLine = line.clone().applyAxisAngle(lateral, -DEG(6));
    character.applyWorldDeltaToBone(side + 'Ball', followAxis(ankle, axes.toes, toeLine));
  }

  function syncCharacterRigToSolver(t = 0) {
    if (!character) return;

    characterHolder.position.set(
      dancer.pelvis.x,
      dancer.pelvis.y - charPelvisRestLocalY,
      dancer.pelvis.z
    );
    if (state.mode === 'CURSOR_THEFT') characterHolder.position.add(state.pull.pos);
    characterHolder.updateMatrixWorld(true);

    character.applyWorldDeltaToBone('Pelvis', dancer.pelvisQuat);
    character.applyWorldDeltaToBone('Spine_1', spineBoneQuats[1]);
    character.applyWorldDeltaToBone('Spine_2', dancer.upperThoraxQuat);
    character.applyWorldDeltaToBone('Neck', spineBoneQuats[5]);
    character.applyWorldDeltaToBone('Head', dancer.headQuat);

    const pRight = new THREE.Vector3(1, 0, 0).applyQuaternion(dancer.pelvisQuat);
    const pFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(dancer.pelvisQuat);

    poseArm('R_', dancer.elbowL, dancer.shoulderL, dancer.handL, state.handCloseL, t);
    poseArm('L_', dancer.elbowR, dancer.shoulderR, dancer.handR, state.handCloseR, t);

    tmpPoleL.copy(pFwd).addScaledVector(pRight, -0.24).normalize();
    tmpDir.subVectors(dancer.kneeL, dancer.hipL);
    character.aimBoneWithPole('R_Thigh_Ball', tmpDir, tmpPoleL);

    if (character.bones['R_Knee_Up']) {
      tmpDir.subVectors(dancer.footL, dancer.kneeL);
      character.aimBoneWithPole('R_Knee_Up', tmpDir, tmpPoleL);
    }
    if (character.bones['R_Knee_Down']) {
      tmpDir.subVectors(dancer.footL, dancer.kneeL);
      character.aimBoneWithPole('R_Knee_Down', tmpDir, tmpPoleL);
    }
    pointFoot('R_', tmpDir, t);

    tmpPoleR.copy(pFwd).addScaledVector(pRight, 0.24).normalize();
    tmpDir.subVectors(dancer.kneeR, dancer.hipR);
    character.aimBoneWithPole('L_Thigh_Ball', tmpDir, tmpPoleR);

    if (character.bones['L_Knee_Up']) {
      tmpDir.subVectors(dancer.footR, dancer.kneeR);
      character.aimBoneWithPole('L_Knee_Up', tmpDir, tmpPoleR);
    }
    if (character.bones['L_Knee_Down']) {
      tmpDir.subVectors(dancer.footR, dancer.kneeR);
      character.aimBoneWithPole('L_Knee_Down', tmpDir, tmpPoleR);
    }
    pointFoot('L_', tmpDir, t);

    character.root.updateMatrixWorld(true);
  }

  function syncVisuals(t, dt, yankActive) {
    if (state.waveAlpha > 0.01) {
      state.waveScale += dt * (state.mode === 'LIBERATED_FINAL' || state.mode === 'CURSOR_THEFT' ? 5.5 : 8.5);
      state.waveAlpha *= Math.exp(-dt * (state.mode === 'LIBERATED_FINAL' || state.mode === 'CURSOR_THEFT' ? 2.2 : 4.2));
      ruptureWave.scale.setScalar(state.waveScale);
      ruptureWave.material.opacity = state.waveAlpha;
      ruptureWave.lookAt(camera.position);
    } else ruptureWave.visible = false;

    const offset = state.mode === 'CURSOR_THEFT' ? state.pull.pos : new THREE.Vector3();
    const hFloor = Math.max(0.5, dancer.pelvis.y + offset.y - FLOOR_Y);
    levitationShadow.position.set(dancer.pelvis.x + offset.x, FLOOR_Y + 0.006, dancer.pelvis.z);
    levitationShadow.scale.setScalar(THREE.MathUtils.clamp(0.65 + hFloor * 0.18, 0.7, 1.6));

    const canInteract = state.mode === 'SERENE' || state.mode === 'STRUGGLING' || state.mode === 'RUPTURE_RECOIL';
    Object.values(hotspotById).forEach((h) => {
      h.grp.visible = canInteract;
      h.grp.position.copy(h.getPos());
      h.ring.lookAt(camera.position);
      const isG = state.grabbedId === h.id, isH = state.hoveredId === h.id;
      const col = isG ? (yankActive || state.pullAggression > 0.4 ? 0xe11d48 : 0x38bdf8) : isH ? 0xfbbf24 : 0xf8fafc;
      h.ring.material.color.setHex(col); h.dot.material.color.setHex(col);
      h.ring.scale.setScalar(isG ? (yankActive ? 1.7 : 1.3) : isH ? 1.25 : 1);
    });

    if (state.grabbedId) {
      const jW = hotspotById[state.grabbedId].getPos();
      const attr = tetherLine.geometry.attributes.position;
      attr.setXYZ(0, state.rawUserAnchor.x, state.rawUserAnchor.y, state.rawUserAnchor.z);
      attr.setXYZ(1, jW.x, jW.y, jW.z);
      attr.needsUpdate = true;
    }
  }

  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  function updatePtr(e) {
    const r = container.getBoundingClientRect();
    if (!r.width || !r.height) return;
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  }

  function pickHotspots() {
    const hits = raycaster.intersectObjects(hotspotMeshes, false);
    const distance = hit => {
      const p = hit.object.parent.position.clone().project(camera);
      return Math.hypot((p.x - pointer.x) * camera.aspect, p.y - pointer.y);
    };
    return hits.sort((a, b) => distance(a) - distance(b));
  }

  let grabSource = null;
  const {dot: handReticle, ring: handRingMesh} = createPinchCursor(THREE, scene);
  const grip = createResistanceGrip();
  const countdown = new THREE.Mesh(
    new THREE.RingGeometry(1.68, 1.82, 96, 1, Math.PI / 2),
    new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide})
  );
  countdown.visible = false;
  countdown.renderOrder = 106;
  handReticle.add(countdown);
  const cursorTarget = new THREE.Vector3();
  const lightPoints = HOTSPOTS.map(({id}) => Object.assign(new THREE.Vector3(), {id}));
  const handStart = new THREE.Vector3();
  const dragPoint = new THREE.Vector3();
  // Draw above the character's joint markers without writing into the depth buffer.
  for (const mesh of [handReticle, handRingMesh]) {
    mesh.material.transparent = true;
    mesh.material.depthTest = mesh.material.depthWrite = false;
    mesh.renderOrder = 105;
  }

  const mobileInput = window.matchMedia(pinchViewport);
  let readPinch = createPinchReader();
  const handOffset = new THREE.Vector3();
  const handNdc = new THREE.Vector2();
  let handLandmarker = null;
  let cameraReady = false;
  let lastVideoTime = -1;
  let nextDetection = 0;
  let videoFrameId = null;
  let freshFrame = false;
  let lastHandSeen = 0;
  let handPinching = false;


  function onVideoFrame() {
    freshFrame = true;
    if (cameraManager?.videoEl?.requestVideoFrameCallback) {
      videoFrameId = cameraManager.videoEl.requestVideoFrameCallback(onVideoFrame);
    }
  }
  function stopCameraFrames() {
    if (videoFrameId !== null && cameraManager?.videoEl?.cancelVideoFrameCallback) {
      cameraManager.videoEl.cancelVideoFrameCallback(videoFrameId);
    }
    videoFrameId = null;
    freshFrame = false;
    nextDetection = 0;
  }

  function drawHandOverlay(landmarks) {
    const cvs = cameraManager?.overlayEl;
    const vid = cameraManager?.videoEl;
    if (!cvs || !vid) return;
    if (cvs.width !== vid.videoWidth && vid.videoWidth > 0) {
      cvs.width = vid.videoWidth;
      cvs.height = vid.videoHeight;
    }
    const ctx = cvs.getContext('2d');
    ctx.clearRect(0, 0, cvs.width, cvs.height);
    if (!landmarks) return;
    ctx.strokeStyle = 'rgba(184,255,87,0.75)';
    ctx.lineWidth = 2.5;
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.beginPath();
      ctx.moveTo(landmarks[a].x * cvs.width, landmarks[a].y * cvs.height);
      ctx.lineTo(landmarks[b].x * cvs.width, landmarks[b].y * cvs.height);
      ctx.stroke();
    }
    const tx = landmarks[4].x * cvs.width, ty = landmarks[4].y * cvs.height;
    const ix = landmarks[8].x * cvs.width, iy = landmarks[8].y * cvs.height;
    ctx.strokeStyle = handPinching ? '#facc15' : '#38bdf8';
    ctx.lineWidth = handPinching ? 5 : 2;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(ix, iy); ctx.stroke();
  }

  function loseHand() {
    if (handReticle.visible || grabSource === 'hand') state.hoveredId = null;
    readPinch = createPinchReader();
    grip.reset();
    if (grabSource === 'hand') {
      grabSource = null;
      state.grabbedId = null;
      tetherLine.visible = false;
    }
    handPinching = false;
    handReticle.visible = false;
  }

  function beginGrab(id, source) {
    initAudio();
    if (state.mode === 'RUPTURE_RECOIL') {
      state.recoilTimer = 0;
      state.patience = 1;
      state.mode = 'SERENE';
    }
    grabSource = source;
    stiffness = 0.8 + response() * 0.43;
    responseGain = 0.76 + response() * 0.46;
    sway = response() * Math.PI * 2;
    pullTrace = (pullTrace + '/' + id).slice(-160);
    state.grabbedId = id;
    state.lastActiveId = id;
    state.holdDuration = 0;
    const startP = hotspotById[id].getPos();
    if (source === 'hand') {
      handStart.copy(startP);
      state.yankTimer = state.reflexCharge = 0;
      state.yankCooldown = .35;
    }
    state.rawUserAnchor.copy(startP);
    state.prevRawAnchor.copy(startP);
    if (source === 'hand' || state.grabBlend.val < 0.05) {
      state.anchorSpring.pos.copy(startP);
      state.anchorSpring.vel.set(0, 0, 0);
    }
    const cDir = new THREE.Vector3();
    camera.getWorldDirection(cDir);
    state.dragPlane.setFromNormalAndCoplanarPoint(cDir.negate(), startP);
    tetherLine.visible = true;
  }

  function updateFromHand(lm2d, now) {
    const mobile = mobileInput.matches;
    const reading = readPinch(lm2d, cameraManager.videoEl, mobile, now);
    const { ndcX, ndcY, ratio } = reading;
    const gesture = grip.sample(reading, mobile, now);
    handPinching = gesture.pinching;
    if ((manualOrbit && grabSource !== 'hand') || grabSource === 'mouse' || state.mode === 'CURSOR_THEFT' || state.mode === 'LIBERATED_FINAL') {
      handReticle.visible = false;
      return;
    }

    handNdc.set(ndcX, ndcY);
    pointer.copy(handNdc); // The final cursor theft follows the active input.
    const z = cursorTarget.copy(controls.target).project(camera).z;
    cursorTarget.set(ndcX, ndcY, z);
    if (!state.grabbedId) {
      grabSource = null;
      for (const p of lightPoints) p.copy(hotspotById[p.id].grp.position).project(camera);
      const target = snapJoint(lightPoints, handNdc, container.clientWidth, container.clientHeight, state.hoveredId);
      const hitId = target?.id ?? null;
      state.hoveredId = hitId;
      if (target) cursorTarget.set(target.x, target.y, z);
      if (hitId && gesture.canGrab) {
        grip.consume();
        beginGrab(hitId, 'hand');
        raycaster.setFromCamera(handNdc, camera);
        // Preserve the initial separation so grabbing never counts as pulling.
        raycaster.ray.intersectPlane(state.dragPlane, handOffset);
        handOffset.sub(state.rawUserAnchor);
      }
    } else if (grabSource === 'hand') {
      if (!handPinching) {
        state.grabbedId = null;
        grabSource = null;
        tetherLine.visible = false;
      } else if (gesture.dragging) {
        raycaster.setFromCamera(handNdc, camera);
        const pt = dragPoint;
        if (raycaster.ray.intersectPlane(state.dragPlane, pt)) {
          pt.sub(handOffset).sub(handStart).multiplyScalar(1.15).add(handStart);
          pt.x = THREE.MathUtils.clamp(pt.x, -3.6, 3.6);
          pt.y = THREE.MathUtils.clamp(pt.y, FLOOR_Y + 0.35, 3.2);
          pt.z = THREE.MathUtils.clamp(pt.z, -2.5, 2.5);
          state.rawUserAnchor.copy(pt);
        }
      }
    }
    if (grabSource === 'hand') {
      cursorTarget.copy(state.rawUserAnchor).project(camera);
      cursorTarget.z = z;
    }
    cursorTarget.unproject(camera);
    if (!handReticle.visible) handReticle.position.copy(cursorTarget);
    handReticle.visible = true;
    stylePinchCursor(handReticle, handRingMesh, ratio, handPinching, mobile && state.grabbedId);
  }

  async function activateMarCamera() {
    if (!cameraManager) return;
    btnCam.disabled = true;
    try {
      handLandmarker = await cameraManager.getHandLandmarker();
      if (!running) {
        btnCam.disabled = false;
        return;
      }
      await cameraManager.startStream();
      if (!running) {
        btnCam.disabled = false;
        return;
      }
      cameraReady = true;
      btnCam.textContent = isPt() ? 'Câmera Ativa' : 'Camera Active';
      cameraManager.showPreview(isPt() ? 'Ato 05 · Resistência' : 'Act 05 · Resistance');
    } catch {
      btnCam.disabled = false;
    }
  }
  btnCam?.addEventListener('click', activateMarCamera);

  const onPointerDown = (e) => {
    if (
      !running || grabSource === 'hand' || (e.pointerType !== 'touch' && e.button !== 0) ||
      state.mode === 'CURSOR_THEFT' ||
      state.mode === 'LIBERATED_FINAL'
    ) {
      return;
    }
    initAudio();
    updatePtr(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = pickHotspots();
    if (hits.length > 0) {
      // Claim the light before OrbitControls sees the press on the canvas.
      e.stopPropagation();
      container.setPointerCapture(e.pointerId);
      beginGrab(hits[0].object.userData.hotspotId, 'mouse');
      container.style.cursor = 'grabbing';
    }
  };

  const onPointerMove = (e) => {
    if (!running || grabSource === 'hand') return;
    updatePtr(e);
    if (state.mode === 'CURSOR_THEFT') return;
    raycaster.setFromCamera(pointer, camera);
    if (state.grabbedId && grabSource === 'mouse') {
      const pt = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(state.dragPlane, pt)) {
        pt.x = THREE.MathUtils.clamp(pt.x, -3.6, 3.6);
        pt.y = THREE.MathUtils.clamp(pt.y, FLOOR_Y + 0.35, 3.2);
        pt.z = THREE.MathUtils.clamp(pt.z, -2.5, 2.5);
        state.rawUserAnchor.copy(pt);
      }
      return;
    }
    if (state.mode === 'LIBERATED_FINAL') {
      state.hoveredId = null; container.style.cursor = 'default'; return;
    }
    const hits = pickHotspots();
    state.hoveredId = hits.length > 0 ? hits[0].object.userData.hotspotId : null;
    container.style.cursor = state.hoveredId ? 'grab' : 'default';
  };

  const onPointerUp = () => {
    if (state.mode === 'CURSOR_THEFT') return;
    if (grabSource === 'mouse' && state.grabbedId) {
      state.grabbedId = null;
      grabSource = null;
      tetherLine.visible = false;
      container.style.cursor = 'default';
    }
  };

  container.addEventListener('pointerdown', onPointerDown, true);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  let marionetteRadius = 9.4;
  function resize() {
    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    const isPortrait = h > w;
    camera.aspect = w / h;
    camera.fov = isPortrait ? 44 : 36;
    marionetteRadius = isPortrait ? THREE.MathUtils.clamp(4.3 / camera.aspect, 8.8, 11.4) : 9.4;
    const spherical = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    spherical.radius = marionetteRadius;
    camera.position.setFromSpherical(spherical).add(controls.target);
    camera.lookAt(controls.target);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  clock.start();

  resize();
  syncVisuals(0, 1 / 60, false);
  renderer.render(scene, camera);

  function loop() {
    if (!running || destroyed) return;
    requestAnimationFrame(loop);
    const rawDt = clock.getDelta();
    const dt = THREE.MathUtils.clamp(rawDt > 0 ? rawDt : 1 / 60, 1 / 240, 0.033);
    const t = clock.elapsedTime;

    const vid = cameraManager?.videoEl;
    if (cameraReady && vid?.requestVideoFrameCallback && videoFrameId === null) {
      videoFrameId = vid.requestVideoFrameCallback(onVideoFrame);
    }
    if (cameraReady && (handReticle.visible || grabSource === 'hand') && performance.now() - lastHandSeen > 550) {
      loseHand();
      drawHandOverlay(null);
    }
    const newFrame = videoFrameId === null ? vid?.currentTime !== lastVideoTime : freshFrame;
    if (!document.hidden && cameraReady && handLandmarker && vid && vid.readyState >= 2 &&
        newFrame && performance.now() >= nextDetection - 2) {
      freshFrame = false;
      lastVideoTime = vid.currentTime;
      const now = performance.now();
      nextDetection = Math.max(now - 6, nextDetection) + 1000 / 30;
      const res = handLandmarker.detectForVideo(vid, now);
      const lm2d = res.landmarks?.[0];
      if (lm2d) {
        lastHandSeen = now;
        updateFromHand(lm2d, now);
        drawHandOverlay(lm2d);
      } else {
        drawHandOverlay(null);
      }
    }
    if (!state.grabbedId && grabSource) grabSource = null;

    const returning = state.mode === 'CURSOR_THEFT' || state.mode === 'LIBERATED_FINAL';
    if (!returning && !reducedMotion.matches && !manualOrbit && !state.grabbedId && !(handReticle.visible && state.hoveredId)) {
      const delta = orbitSpeed * Math.min(rawDt, 0.1);
      camera.position.sub(controls.target).applyAxisAngle(orbitAxis, delta).add(controls.target);
    }
    if (returning) {
      const tFront = reducedMotion.matches || state.mode === 'LIBERATED_FINAL'
        ? 1 : remapSmooth(state.theftElapsed, .32, 2.65);
      returnView.set(marionetteRadius, THREE.MathUtils.lerp(theftView.phi, Math.PI / 2, tFront),
        theftView.theta * (1 - tFront));
      camera.position.setFromSpherical(returnView).add(controls.target);
      camera.lookAt(controls.target);
    } else controls.update();
    releaseStage.limitOrbit(controls.target, controls);
    const yankAct = stepSimulation(t, dt);
    syncVisuals(t, dt, yankAct);
    if (handReticle.visible) {
      if (returning) handReticle.visible = false;
      followPinch(handReticle.position, cursorTarget, rawDt);
      handRingMesh.lookAt(camera.position);
      const remaining = grip.remaining(performance.now());
      countdown.visible = remaining > 0;
      if (countdown.visible) {
        countdown.quaternion.copy(handRingMesh.quaternion);
        countdown.geometry.setDrawRange(0, Math.ceil(remaining * 96) * 6);
      }
      // Match the projected New Senses cursor at its 25/29 unit camera distance.
      const portrait = camera.aspect < 1;
      const distance = portrait ? 29 : 25;
      const halfHeight = Math.max(distance * Math.tan(DEG(portrait ? 23 : 20)),
        (portrait ? 8.9 : 11) / Math.max(portrait ? .01 : .55, camera.aspect));
      handReticle.scale.setScalar(camera.position.distanceTo(controls.target) /
        (camera.projectionMatrix.elements[5] * halfHeight));
    }
    followGarden(character, dt);
    renderer.render(scene, camera);
  }

  return {
    resize,
    onResize: resize,
    preview() {
      if (responseSeed !== telemetry.sessionSeed) {
        responseSeed = telemetry.sessionSeed;
        response = telemetry.randomStream('resistance');
        resetExperienceState();
      }
      resize();
      renderer.render(scene, camera);
    },
    resume() {
      if (!running) {
        if (state.completedSent) {
          resetExperienceState();
        }
        initAudio();
        running = true;
        if (state.mode === 'CURSOR_THEFT' && !state.cursorReleasedAfterTheft) {
          eventBus.emit('cursor:steal', worldToScreen(stolenOrbGroup.position));
          container.style.cursor = 'none';
        }
        resize();
        clock.getDelta();
        if (cameraManager?.stream && !cameraReady) activateMarCamera();
        else if (cameraReady) cameraManager?.showPreview(isPt() ? 'Ato 05 · Resistência' : 'Act 05 · Resistance');
        loop();
      }
    },
    pause() {
      running = false;
      stopCameraFrames();
      loseHand();
      onPointerUp();
      cameraReady = false;
      if (btnCam) {
        btnCam.disabled = false;
        btnCam.textContent = isPt() ? 'Ativar Câmera' : 'Enable Camera';
      }
      cameraManager?.hidePreview();
      container.style.cursor = '';
      eventBus.emit('cursor:release');
      updateAudio(0, 1, 0, 0);
    },
    destroy() {
      stopCameraFrames();
      loseHand();
      celloOsc1?.stop();
      celloOsc2?.stop();
      celloGain?.disconnect();
      releaseStage();
      destroyed = true;
      running = false;
      container.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', resize);
      releaseGarden(character);
      character?.dispose();
    },
  };
}

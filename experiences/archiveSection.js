import { ensureAudioContext, experienceOutput } from '../ui/uiAudio.js';
import { mountStage } from '../core/studioStage.js';
import { followGarden, releaseGarden } from '../core/journeyGarden.js';
import * as THREE from 'three';
import { createCharacterInstance } from '../core/characterAsset.js';

const DEG = THREE.MathUtils.degToRad;

export function createArchiveExperience({ container, telemetry, eventBus, i18n, onComplete }) {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const isPt = () =>
    String(i18n?.lang || i18n?.locale || document.documentElement.lang || 'pt-BR')
      .toLowerCase()
      .startsWith('pt');

  // Cena e Câmera
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
  const releaseStage = mountStage(scene, camera, 'archive');
  camera.position.set(0, 0.25, 7.6);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.domElement.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;z-index:1;touch-action:none;';
  container.appendChild(renderer.domElement);

  // Iluminação (ecoa a luz incorporada no peito e expande para o espaço)
  const hemiLight = new THREE.HemisphereLight(0xe2e8f0, 0x111318, 0.65);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff4e4, 1.35);
  keyLight.position.set(3.2, 4.5, 4.0);
  scene.add(keyLight);

  const corePointLight = new THREE.PointLight(0xfde68a, 4.2, 18, 1.4);
  corePointLight.position.set(0, 0.25, 0.45);
  scene.add(corePointLight);

  const rimLight = new THREE.DirectionalLight(0xcbd5e1, 1.45);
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

  function readSessionSignature() {
    const dna = telemetry?.computeCrystalDNA ? telemetry.computeCrystalDNA() : {};
    const facets = Math.max(5, Math.min(14, Number(dna.facets) || 8));
    const tension = THREE.MathUtils.clamp(Number(dna.peakAggression) || 0.45, 0.15, 1);
    const activeSec = Math.max(0, Number(dna.totalActiveSec) || 0);
    return { facets, tension, activeSec };
  }

  // Grupo principal da Personagem + Forma em Transformação
  const formGroup = new THREE.Group();
  scene.add(formGroup);

  let character = null;
  let destroyed = false;

  createCharacterInstance({
    targetHeight: 2.35,
    anchor: 'center',
  })
    .then((inst) => {
      if (destroyed) {
        inst.dispose();
        return;
      }
      character = inst;
      releaseStage.lightCharacter(character, renderer);
      character.material.emissive.setHex(0xfde68a);
      character.material.emissiveIntensity = 0.08;
      formGroup.add(character.root);
    })
    .catch((err) => {
      console.error('[OJO Archive 04] Erro ao carregar Character.fbx:', err);
    });

  // Núcleo luminoso vindo da aura do peito
  const nucleusMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11, 2),
    new THREE.MeshBasicMaterial({
      color: 0xfffbeb,
      transparent: true,
      opacity: 0.92,
    })
  );
  nucleusMesh.position.set(0, 0.34, 0.24);

  const nucleusHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 32, 32),
    new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  nucleusHalo.position.set(0, 0.34, 0.22);
  formGroup.add(nucleusMesh, nucleusHalo);

  // Anéis estruturais que se reorganizam entre dispersão, sintonia e expansão
  const ringEntries = [];
  const ringConfigs = [
    { r: 1.38, tube: 0.011, tiltX: DEG(64), tiltZ: DEG(18), color: 0xfde68a, opacity: 0.46 },
    { r: 1.78, tube: 0.009, tiltX: DEG(-48), tiltZ: DEG(36), color: 0xd6b48c, opacity: 0.34 },
    { r: 2.22, tube: 0.008, tiltX: DEG(28), tiltZ: DEG(-52), color: 0xe2e8f0, opacity: 0.24 },
  ];

  ringConfigs.forEach((cfg, idx) => {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(cfg.r, cfg.tube, 16, 96),
      new THREE.MeshBasicMaterial({
        color: cfg.color,
        transparent: true,
        opacity: cfg.opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    mesh.position.set(0, 0.24, 0);
    mesh.rotation.set(cfg.tiltX, 0, cfg.tiltZ);
    formGroup.add(mesh);
    ringEntries.push({ mesh, cfg, idx });
  });

  // Fragmentos orbitais que respondem ao acompanhamento do visitante
  const FRAGMENT_COUNT = 28;
  const fragments = [];
  const fragGeo = new THREE.OctahedronGeometry(0.068, 0);

  for (let i = 0; i < FRAGMENT_COUNT; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: i % 3 === 0 ? 0xfef3c7 : 0xe7e2dc,
      emissive: new THREE.Color(i % 2 === 0 ? 0xf59e0b : 0xd6b48c),
      emissiveIntensity: 0.28,
      roughness: 0.28,
      metalness: 0.25,
      transparent: true,
      opacity: 0.9,
    });
    const mesh = new THREE.Mesh(fragGeo, mat);
    formGroup.add(mesh);

    const theta = (i / FRAGMENT_COUNT) * Math.PI * 2;
    const phi = Math.acos(2 * ((i * 0.6180339887) % 1) - 1);
    const dir = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta)
    ).normalize();

    fragments.push({
      mesh,
      mat,
      dir,
      phase: i * 0.55,
      baseRadius: 1.55 + (i % 5) * 0.26,
      orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.38 + (i % 4) * 0.11),
      scaleBase: 0.72 + (i % 4) * 0.22,
    });
  }

  // Campo ambiental de partículas
  const ENV_PARTICLE_COUNT = 220;
  const envPositions = new Float32Array(ENV_PARTICLE_COUNT * 3);
  const envSeeds = [];
  for (let i = 0; i < ENV_PARTICLE_COUNT; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 2.4 + Math.random() * 5.2;
    const y = (Math.random() - 0.5) * 5.6;
    envPositions[i * 3] = Math.cos(angle) * radius;
    envPositions[i * 3 + 1] = y;
    envPositions[i * 3 + 2] = Math.sin(angle) * radius - 1.5;
    envSeeds.push({ angle, radius, y, speed: 0.12 + Math.random() * 0.22, phase: Math.random() * 6.28 });
  }
  const envGeo = new THREE.BufferGeometry();
  envGeo.setAttribute('position', new THREE.BufferAttribute(envPositions, 3));
  const envMat = new THREE.PointsMaterial({
    color: 0xfde68a,
    size: 0.042,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const envParticles = new THREE.Points(envGeo, envMat);
  scene.add(envParticles);

  // Estado narrativo do Ato 06: 'idle' -> 'following' -> 'released'
  const state = {
    phase: 'idle',
    followBlend: 0,
    releaseBlend: 0,
    followHoldSec: 0,
    pointerDown: false,
    pointerNdc: new THREE.Vector2(0, 0),
    smoothPtr: new THREE.Vector2(0, 0),
    signature: readSessionSignature(),
  };

  let portraitPullFactor = 1.0;

  function syncHudCopyForPhase(phase) {
    const pt = isPt();
    const bodyEl = document.getElementById('ojoBody');
    const ctaLabelEl = document.getElementById('ojoCtaLabel');
    const ringsEl = document.getElementById('ojoRings');

    if (phase === 'idle') {
      if (bodyEl) {
        bodyEl.textContent = i18n.t('chapters.c06.body');
      }
      if (ctaLabelEl) {
        ctaLabelEl.textContent = pt ? 'Acompanhar a forma' : 'Follow the form';
      }
      if (ringsEl) ringsEl.style.setProperty('--ring-scale', '0.86');
    } else if (phase === 'following') {
      if (bodyEl) {
        bodyEl.textContent = pt
          ? 'A forma acompanha o seu ritmo. Quando quiser, deixe que ela siga.'
          : 'The form follows your pace. When you’re ready, let it go.';
      }
      if (ctaLabelEl) {
        ctaLabelEl.textContent = pt ? 'Deixar seguir' : 'Let it go';
      }
      if (ringsEl) ringsEl.style.setProperty('--ring-scale', '1.16');
    } else if (phase === 'released') {
      if (bodyEl) {
        bodyEl.textContent = pt
          ? 'A forma ganhou movimento próprio. O cristal guarda o vestígio deste encontro.'
          : 'The form moves on its own. The crystal holds the trace of this encounter.';
      }
      if (ctaLabelEl) {
        ctaLabelEl.textContent = pt ? 'Revelar o cristal' : 'Reveal the crystal';
      }
      if (ringsEl) ringsEl.style.setProperty('--ring-scale', '1.36');
    }
  }

  function setPhase(nextPhase, { withAudio = true } = {}) {
    if (state.phase === nextPhase) return;
    state.phase = nextPhase;
    if (withAudio) {
      playHarmonicShift(nextPhase === 'released' ? 'release' : 'follow');
    }
    syncHudCopyForPhase(nextPhase);
  }

  const primaryCtaBtn = document.getElementById('ojoPrimaryCta');
  const onExternalCtaClick = () => {
    if (!running) return;
    if (state.phase === 'idle') {
      setPhase('following');
    } else if (state.phase === 'following') {
      setPhase('released');
    }
  };
  primaryCtaBtn?.addEventListener('click', onExternalCtaClick);

  const onPointerDown = (e) => {
    if (!running || (e.pointerType !== 'touch' && e.button !== 0)) return;
    if (e.target?.closest?.('button, a, .ojo-scrollbar, #global-header-slot, #ojoDebugModal')) return;
    state.pointerDown = true;
    const r = container.getBoundingClientRect();
    if (r.width && r.height) {
      state.pointerNdc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      state.pointerNdc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    }
    if (state.phase === 'idle') {
      state.followHoldSec = 0;
      setPhase('following');
    }
  };

  const onPointerMove = (e) => {
    if (!running) return;
    const r = container.getBoundingClientRect();
    if (!r.width || !r.height) return;
    state.pointerNdc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    state.pointerNdc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  };

  const onPointerUp = () => {
    if (!state.pointerDown) return;
    state.pointerDown = false;
    if (state.phase === 'following' && state.followHoldSec >= 0.9) {
      setPhase('released');
    }
  };

  container.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  function resize() {
    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    const isPortrait = h > w;
    camera.aspect = w / h;
    camera.fov = isPortrait ? 44 : 36;
    portraitPullFactor = isPortrait
      ? THREE.MathUtils.clamp((1 / Math.max(0.48, camera.aspect)) * 0.72, 1.18, 1.52)
      : 1.0;

    if (!running) {
      camera.position.z = 7.6 * portraitPullFactor;
      camera.lookAt(0, 0.1, 0);
    }

    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isPortrait ? 1.5 : 2));
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  let running = false;
  const clock = new THREE.Clock();

  function loop() {
    if (!running || destroyed) return;
    requestAnimationFrame(loop);

    const rawDt = clock.getDelta();
    const dt = THREE.MathUtils.clamp(rawDt > 0 ? rawDt : 1 / 60, 1 / 240, 0.04);
    const t = clock.elapsedTime;
    const motionScale = prefersReducedMotion ? 0.25 : 1.0;

    if (state.phase === 'following' && state.pointerDown) {
      state.followHoldSec += dt;
    }

    const goalFollow = state.phase === 'following' ? 1 : 0;
    const goalRelease = state.phase === 'released' ? 1 : 0;
    state.followBlend = THREE.MathUtils.lerp(state.followBlend, goalFollow, 1 - Math.exp(-dt * 3.2));
    state.releaseBlend = THREE.MathUtils.lerp(state.releaseBlend, goalRelease, 1 - Math.exp(-dt * 2.1));

    state.smoothPtr.lerp(state.pointerNdc, 1 - Math.exp(-dt * 5.0));

    // Câmera recua suavemente no momento em que a forma se desprende (respeitando a escala portrait)
    const targetCamZ = THREE.MathUtils.lerp(7.6, 9.4, state.releaseBlend) * portraitPullFactor;
    const targetCamY = THREE.MathUtils.lerp(0.25, 0.14, state.releaseBlend);
    camera.position.z += (targetCamZ - camera.position.z) * (1 - Math.exp(-dt * 2.4));
    camera.position.y += (targetCamY - camera.position.y) * (1 - Math.exp(-dt * 2.4));
    camera.position.x += (state.smoothPtr.x * 0.45 * (1 - state.releaseBlend * 0.5) - camera.position.x) * 0.05;
    camera.lookAt(0, 0.1, 0);

    const followOffsetX = state.smoothPtr.x * (portraitPullFactor > 1 ? 0.72 : 1.05) * state.followBlend * motionScale;
    const followOffsetY = state.smoothPtr.y * 0.65 * state.followBlend * motionScale;
    const autonomousFloatY = Math.sin(t * 0.85) * 0.18 * state.releaseBlend * motionScale;

    formGroup.position.x += (followOffsetX - formGroup.position.x) * (1 - Math.exp(-dt * 4.5));
    formGroup.position.y += (followOffsetY + autonomousFloatY - formGroup.position.y) * (1 - Math.exp(-dt * 4.5));

    const rotSpeed = THREE.MathUtils.lerp(0.18, 0.34, state.releaseBlend) * motionScale;
    formGroup.rotation.y += dt * rotSpeed + state.smoothPtr.x * 0.008 * state.followBlend;
    formGroup.rotation.x = THREE.MathUtils.lerp(
      formGroup.rotation.x,
      -state.smoothPtr.y * 0.24 * state.followBlend * motionScale,
      0.06
    );

    // Postura de microgravidade da Character.fbx evoluindo até braços abertos na liberação
    if (character) {
      const breath = Math.sin(t * 1.45) * motionScale;
      const openAmt = Math.max(state.followBlend * 0.35, state.releaseBlend);

      character.setBoneOffsetEuler('Spine_1', -0.04 * openAmt + breath * 0.012, 0, 0);
      character.setBoneOffsetEuler('Spine_2', -0.06 * openAmt + breath * 0.018, 0, 0);
      character.setBoneOffsetEuler('Neck', -0.06 * openAmt, state.smoothPtr.x * 0.14 * state.followBlend, 0);
      character.setBoneOffsetEuler(
        'Head',
        -0.08 * openAmt - state.smoothPtr.y * 0.16 * state.followBlend,
        state.smoothPtr.x * 0.22 * state.followBlend,
        0
      );

      character.setBoneOffsetEuler('R_Shoulder_Ball', -0.18 * openAmt, 0.15 * openAmt, -0.45 * openAmt - breath * 0.02);
      character.setBoneOffsetEuler('R_Elbow', -0.16 * (1 - openAmt * 0.5), 0, 0);
      character.setBoneOffsetEuler('L_Shoulder_Ball', -0.18 * openAmt, -0.15 * openAmt, 0.45 * openAmt + breath * 0.02);
      character.setBoneOffsetEuler('L_Elbow', -0.16 * (1 - openAmt * 0.5), 0, 0);

      character.setBoneOffsetEuler('R_Thigh_Ball', -0.22 * openAmt + breath * 0.02, 0, -0.04);
      character.setBoneOffsetEuler('R_Knee_Up', 0.34 * openAmt, 0, 0);
      character.setBoneOffsetEuler('L_Thigh_Ball', 0.06 * openAmt - breath * 0.015, 0, 0.04);

      character.material.emissiveIntensity = THREE.MathUtils.lerp(0.08, 0.18, state.releaseBlend);
    }

    // Núcleo luminoso vindo do peito
    const pulse = 1 + Math.sin(t * 2.2) * 0.09 * motionScale;
    const nucleusScale = THREE.MathUtils.lerp(0.85, 1.35, state.releaseBlend) * pulse;
    nucleusMesh.scale.setScalar(nucleusScale);
    nucleusMesh.rotation.y = -t * 0.55 * motionScale;
    nucleusMesh.rotation.z = t * 0.35 * motionScale;

    nucleusHalo.scale.setScalar(THREE.MathUtils.lerp(0.95, 1.75, state.releaseBlend) * pulse);
    nucleusHalo.material.opacity = THREE.MathUtils.lerp(0.22, 0.36, state.releaseBlend);
    corePointLight.intensity = THREE.MathUtils.lerp(3.8, 6.4, state.releaseBlend);

    ringEntries.forEach(({ mesh, cfg, idx }) => {
      const expandScale = THREE.MathUtils.lerp(1.0, 1.42 + idx * 0.15, state.releaseBlend);
      const gatherScale = THREE.MathUtils.lerp(1.0, 0.90, state.followBlend);
      mesh.scale.setScalar(expandScale * gatherScale);
      mesh.rotation.z = cfg.tiltZ + t * 0.16 * (idx % 2 === 0 ? 1 : -1) * motionScale;
      mesh.material.opacity = cfg.opacity * THREE.MathUtils.lerp(1.0, 1.25, state.releaseBlend);
    });

    const sigFactor = 0.85 + (state.signature.facets / 14) * 0.35;
    fragments.forEach((f) => {
      const orbitAngle = t * f.orbitSpeed * motionScale + f.phase;
      const radialMult =
        THREE.MathUtils.lerp(1.0, 0.72, state.followBlend) *
        THREE.MathUtils.lerp(1.0, 1.62, state.releaseBlend) *
        sigFactor;

      const r = f.baseRadius * radialMult + Math.sin(t * 1.4 + f.phase) * 0.12 * motionScale;
      const pos = f.dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), orbitAngle).multiplyScalar(r);
      pos.y += 0.24;
      f.mesh.position.copy(pos);
      f.mesh.rotation.set(orbitAngle, orbitAngle * 1.3, f.phase);
      f.mesh.scale.setScalar(f.scaleBase * THREE.MathUtils.lerp(1.0, 0.82, state.releaseBlend));
      f.mat.emissiveIntensity = THREE.MathUtils.lerp(0.26, 0.58, Math.max(state.followBlend, state.releaseBlend));
    });

    const posAttr = envGeo.attributes.position;
    const envExpand = THREE.MathUtils.lerp(1.0, 1.38, state.releaseBlend);
    const envContract = THREE.MathUtils.lerp(1.0, 0.86, state.followBlend);
    for (let i = 0; i < ENV_PARTICLE_COUNT; i++) {
      const s = envSeeds[i];
      const a = s.angle + t * s.speed * motionScale;
      const r = s.radius * envExpand * envContract;
      posAttr.setXYZ(
        i,
        Math.cos(a) * r + state.smoothPtr.x * 0.35 * state.followBlend,
        s.y + Math.sin(t * 0.9 + s.phase) * 0.18 * motionScale,
        Math.sin(a) * r - 1.5
      );
    }
    posAttr.needsUpdate = true;
    envMat.opacity = THREE.MathUtils.lerp(0.38, 0.62, state.releaseBlend);

    followGarden(character, dt);
    renderer.render(scene, camera);
  }

  return {
    resize,
    onResize: resize,
    preview() {
      resize();
      renderer.render(scene, camera);
    },
    resume() {
      state.signature = readSessionSignature();
      state.phase = 'idle';
      state.followBlend = 0;
      state.releaseBlend = 0;
      state.followHoldSec = 0;
      state.pointerDown = false;
      syncHudCopyForPhase('idle');

      if (!running) {
        running = true;
        resize();
        camera.position.z = 7.6 * portraitPullFactor;
        clock.getDelta();
        loop();
      }
    },
    pause() {
      running = false;
      state.pointerDown = false;
    },
    triggerNextPhase() {
      if (state.phase === 'idle') setPhase('following');
      else if (state.phase === 'following') setPhase('released');
      else onComplete?.();
    },
    destroy() {
      releaseStage();
      destroyed = true;
      running = false;
      primaryCtaBtn?.removeEventListener('click', onExternalCtaClick);
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', resize);
      releaseGarden(character);
      character?.dispose();
    },
  };
}
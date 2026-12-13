import * as THREE from 'three';
import { createCharacterInstance } from '../core/characterAsset.js';
import { eventBus as globalEventBus } from '../core/eventBus.js';
import { telemetry } from '../core/telemetry.js';

/**
 * CAPÍTULO 01 — HERO / ENCOUNTER
 * Presença inicial da personagem sobre Character.fbx com respiração orgânica,
 * resposta suave ao ponteiro e integração com o palco /experience.
 */
export const HERO_CONFIG = {
  targetHeightMeters: 1.8,
  cameraFov: 28,
  defaultCamPos: [0.22, 1.16, 2.35],
  defaultCamTarget: [0.06, 1.05, 0.0],
};

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function resolveMountArgs(arg1, arg2) {
  if (typeof HTMLElement !== 'undefined' && arg1 instanceof HTMLElement) {
    return { container: arg1, ...(arg2 || {}) };
  }
  const opts = arg1 && typeof arg1 === 'object' ? arg1 : {};
  return {
    container:
      opts.container ||
      opts.section ||
      opts.sectionEl ||
      opts.root ||
      opts.mountEl ||
      opts.el ||
      opts.host ||
      document.getElementById('sec-hero'),
    ...opts,
  };
}

export function createHeroExperience(arg1, arg2) {
  const resolved = resolveMountArgs(arg1, arg2);
  const container = resolved.container;
  const bus = resolved.eventBus || globalEventBus;
  const activeTelemetry = resolved.telemetry || telemetry;
  if (!container) return null;

  const scene = new THREE.Scene();
  const lookEuler = new THREE.Euler();
  const lookDelta = new THREE.Quaternion();
  scene.background = new THREE.Color(0x07090e);
  scene.fog = new THREE.FogExp2(0x07090e, 0.035);

  const camera = new THREE.PerspectiveCamera(
    HERO_CONFIG.cameraFov,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.05,
    30
  );
  camera.position.set(...HERO_CONFIG.defaultCamPos);

  const rendererOpts = {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  };
  if (resolved.canvas) rendererOpts.canvas = resolved.canvas;

  const renderer = new THREE.WebGLRenderer(rendererOpts);
  renderer.setPixelRatio?.(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize?.(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  if (renderer.domElement && !renderer.domElement.parentElement) {
    container.appendChild(renderer.domElement);
  }

  const ambientLight = new THREE.AmbientLight(0xdbe4f5, 0.78);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xfff1de, 2.4);
  keyLight.position.set(2.5, 3.8, 3.4);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.5);
  rimLight.position.set(-2.8, 2.0, -2.2);
  scene.add(rimLight);

  const rigGroup = new THREE.Group();
  rigGroup.position.set(0.08, 0.0, 0.0);
  scene.add(rigGroup);

  let charInst = null;
  let elapsedSec = 0;
  let pointerX = 0;
  let pointerY = 0;
  let running = false;
  let destroyed = false;
  let rafScheduled = false;
  let lastTimeMs = performance.now();

  function isStageVisible() {
    if (running) return true;
    if (!document.body.classList.contains('is-experience-route')) return false;
    return (
      container.classList.contains('is-active') ||
      container.classList.contains('is-transition-target')
    );
  }

  const onPointerMove = (e) => {
    pointerX = clamp(((e.clientX / Math.max(1, window.innerWidth)) * 2 - 1), -1, 1);
    pointerY = clamp(-((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1), -1, 1);
  };

  const onResize = () => {
    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio?.(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize?.(w, h);
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('resize', onResize);

  const offStageActive = bus?.on?.('stage:active', ({ index, id } = {}) => {
    if (index === 0 || id === 'hero') ensureLoopRunning();
  });

  function stepScene(nowMs, forceWarmupFrame = false) {
    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - lastTimeMs) * 0.001));
    lastTimeMs = nowMs;

    if (!forceWarmupFrame && !isStageVisible()) return;

    elapsedSec += rawDt;

    if (charInst) {
      charInst.resetPose(1);
      charInst.applyNaturalBreath(elapsedSec, 0.85);
      lookDelta.setFromEuler(lookEuler.set(-pointerY * 0.04, pointerX * 0.07, 0, 'YXZ'));
      charInst.applyWorldDeltaToBone('Spine_2', lookDelta);
      lookDelta.setFromEuler(lookEuler.set(-pointerY * 0.12, pointerX * 0.19, 0, 'YXZ'));
      charInst.applyWorldDeltaToBone('Neck', lookDelta);
      lookDelta.setFromEuler(lookEuler.set(-pointerY * 0.26, pointerX * 0.43, -pointerX * 0.05, 'YXZ'));
      charInst.applyWorldDeltaToBone('Head', lookDelta);
    }

    camera.position.x = THREE.MathUtils.lerp(
      camera.position.x,
      HERO_CONFIG.defaultCamPos[0] + pointerX * 0.18,
      rawDt * 4.5
    );
    camera.position.y = THREE.MathUtils.lerp(
      camera.position.y,
      HERO_CONFIG.defaultCamPos[1] + pointerY * 0.10,
      rawDt * 4.5
    );
    camera.lookAt(
      HERO_CONFIG.defaultCamTarget[0] + pointerX * 0.06,
      HERO_CONFIG.defaultCamTarget[1] + pointerY * 0.05,
      HERO_CONFIG.defaultCamTarget[2]
    );

    if (!forceWarmupFrame && running) {
      activeTelemetry?.addStageTime?.('hero', rawDt);
    }

    renderer.render(scene, camera);
  }

  function tickLoop(nowMs) {
    rafScheduled = false;
    if (destroyed) return;
    if (!isStageVisible()) return;
    stepScene(nowMs, false);
    rafScheduled = true;
    requestAnimationFrame(tickLoop);
  }

  function ensureLoopRunning() {
    if (destroyed || rafScheduled) return;
    lastTimeMs = performance.now();
    rafScheduled = true;
    requestAnimationFrame(tickLoop);
  }

  createCharacterInstance({
    targetHeight: HERO_CONFIG.targetHeightMeters,
    anchor: 'feet',
  })
    .then((inst) => {
      if (destroyed) {
        inst.dispose();
        return;
      }
      charInst = inst;
      rigGroup.add(charInst.root);
      stepScene(performance.now(), true);
    })
    .catch((err) => {
      console.warn('[OJO Hero] Erro ao carregar Character.fbx:', err);
    });

  onResize();
  stepScene(performance.now(), true);

  return {
    id: 'hero',
    index: 0,
    scene,
    camera,
    renderer,
    canvas: renderer.domElement,
    domElement: renderer.domElement,
    resize: onResize,
    onResize,
    update: () => stepScene(performance.now(), true),
    render: () => renderer.render(scene, camera),
    resume() {
      running = true;
      onResize();
      ensureLoopRunning();
    },
    pause() {
      running = false;
    },
    setActive(active) {
      if (active) this.resume();
      else this.pause();
    },
    activate() {
      this.resume();
    },
    deactivate() {
      this.pause();
    },
    onEnter() {
      this.resume();
    },
    onLeave() {
      this.pause();
    },
    enter() {
      this.resume();
    },
    leave() {
      this.pause();
    },
    start() {
      this.resume();
    },
    stop() {
      this.pause();
    },
    destroy() {
      destroyed = true;
      running = false;
      offStageActive?.();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      charInst?.dispose?.();
    },
    dispose() {
      this.destroy();
    },
    cleanup() {
      this.destroy();
    },
  };
}

export const initHeroSection = createHeroExperience;
export default createHeroExperience;

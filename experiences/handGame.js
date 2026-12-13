import * as THREE from 'three';
import { createCharacterInstance } from '../core/characterAsset.js';
import { eventBus as globalEventBus } from '../core/eventBus.js';
import { telemetry } from '../core/telemetry.js';

/**
 * CAPÍTULO — HAND GAME / PINCH INTERACTION
 * Alinhamento do braço/mão sobre Character.fbx com swingBoneToward,
 * registo de pinças, velocidade média e entropia espacial na telemetria.
 */
export const HAND_GAME_CONFIG = {
  targetHeightMeters: 1.8,
  pinchCooldownMs: 320,
  targetPinchesToComplete: 5,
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
      document.getElementById('sec-hand'),
    ...opts,
  };
}

export function createHandGameExperience(arg1, arg2) {
  const resolved = resolveMountArgs(arg1, arg2);
  const container = resolved.container;
  const bus = resolved.eventBus || globalEventBus;
  const activeTelemetry = resolved.telemetry || telemetry;
  if (!container) return null;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07090e);
  scene.fog = new THREE.FogExp2(0x07090e, 0.04);

  const camera = new THREE.PerspectiveCamera(
    28,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.05,
    30
  );
  camera.position.set(0.24, 1.24, 1.95);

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
  renderer.toneMappingExposure = 1.1;

  if (renderer.domElement && !renderer.domElement.parentElement) {
    container.appendChild(renderer.domElement);
  }

  scene.add(new THREE.AmbientLight(0xdbe4f5, 0.78));
  const keyLight = new THREE.DirectionalLight(0xfff1de, 2.35);
  keyLight.position.set(2.5, 3.6, 3.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.45);
  rimLight.position.set(-2.4, 2.0, -2.0);
  scene.add(rimLight);

  const rigGroup = new THREE.Group();
  rigGroup.position.set(0.10, 0.0, 0.0);
  scene.add(rigGroup);

  // Marcador visual discreto do alvo de pinça no espaço 3D
  const targetMarker = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 20, 16),
    new THREE.MeshStandardMaterial({
      color: 0xe5a970,
      emissive: 0x9a5220,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.4,
    })
  );
  rigGroup.add(targetMarker);

  let charInst = null;
  let elapsedSec = 0;
  let running = false;
  let destroyed = false;
  let rafScheduled = false;
  let lastTimeMs = performance.now();

  let pinchCount = 0;
  let lastPinchTime = 0;
  let speedAccum = 0;
  let speedSamples = 0;
  let minNormX = 1;
  let maxNormX = -1;
  let minNormY = 1;
  let maxNormY = -1;

  let normX = 0;
  let normY = 0;
  let prevNormX = 0;
  let prevNormY = 0;

  const handTargetPos = new THREE.Vector3(-0.24, 1.24, 0.34);
  const tmpBonePos = new THREE.Vector3();

  function isStageVisible() {
    if (running) return true;
    if (!document.body.classList.contains('is-experience-route')) return false;
    return (
      container.classList.contains('is-active') ||
      container.classList.contains('is-transition-target')
    );
  }

  function recordPinch() {
    const now = performance.now();
    if (now - lastPinchTime < HAND_GAME_CONFIG.pinchCooldownMs) return;
    lastPinchTime = now;
    pinchCount++;
    bus?.emit?.('hand:pinch', {
      pinchCount,
      completed: pinchCount >= HAND_GAME_CONFIG.targetPinchesToComplete,
    });
  }

  const onPointerMove = (e) => {
    prevNormX = normX;
    prevNormY = normY;
    normX = clamp(((e.clientX / Math.max(1, window.innerWidth)) * 2 - 1), -1, 1);
    normY = clamp(-((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1), -1, 1);

    if (normX < minNormX) minNormX = normX;
    if (normX > maxNormX) maxNormX = normX;
    if (normY < minNormY) minNormY = normY;
    if (normY > maxNormY) maxNormY = normY;

    const instSpeed = clamp(Math.hypot(normX - prevNormX, normY - prevNormY) * 14.0, 0, 1);
    speedAccum += instSpeed;
    speedSamples++;
  };

  const onPointerDown = (e) => {
    if (!running || e.button !== 0) return;
    onPointerMove(e);
    recordPinch();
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
  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('resize', onResize);

  const offStageActive = bus?.on?.('stage:active', ({ index, id } = {}) => {
    if (index === 2 || id === 'hand') ensureLoopRunning();
  });

  function stepScene(nowMs, forceWarmupFrame = false) {
    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - lastTimeMs) * 0.001));
    lastTimeMs = nowMs;

    if (!forceWarmupFrame && !isStageVisible()) return;

    elapsedSec += rawDt;

    handTargetPos.set(
      THREE.MathUtils.lerp(handTargetPos.x, -0.22 + normX * 0.26, rawDt * 8.0),
      THREE.MathUtils.lerp(handTargetPos.y, 1.22 + normY * 0.24, rawDt * 8.0),
      THREE.MathUtils.lerp(handTargetPos.z, 0.28 + Math.sin(elapsedSec * 1.6) * 0.06, rawDt * 8.0)
    );
    targetMarker.position.copy(handTargetPos);

    if (charInst) {
      charInst.resetPose(1);
      charInst.applyNaturalBreath(elapsedSec, 0.45);
      charInst.root.updateMatrixWorld(true);

      const shoulderWorld = charInst.getBoneWorldPos('UpperArm_R', tmpBonePos);
      const elbowApprox = shoulderWorld.clone().lerp(handTargetPos, 0.54);
      elbowApprox.z -= 0.08;

      charInst.swingBoneToward('UpperArm_R', elbowApprox);
      charInst.root.updateMatrixWorld(true);
      charInst.swingBoneToward('LowerArm_R', handTargetPos);
    }

    camera.lookAt(0.06, 1.15, 0.05);

    if (!forceWarmupFrame && running) {
      const avgSpeed = speedSamples > 0 ? clamp(speedAccum / speedSamples, 0, 1) : 0.32;
      const spanX = Math.max(0, maxNormX - minNormX) * 0.5;
      const spanY = Math.max(0, maxNormY - minNormY) * 0.5;
      const spatialEntropy = clamp((spanX + spanY) * 0.65, 0.05, 1.0);

      activeTelemetry?.addStageTime?.('hand', rawDt);
      activeTelemetry?.updateMetrics?.({
        handCompleted: pinchCount >= HAND_GAME_CONFIG.targetPinchesToComplete,
        pinchCount,
        handAvgSpeed: avgSpeed,
        handSpatialEntropy: spatialEntropy,
      });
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
    targetHeight: HAND_GAME_CONFIG.targetHeightMeters,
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
      console.warn('[OJO HandGame] Erro ao carregar Character.fbx:', err);
    });

  onResize();
  stepScene(performance.now(), true);

  return {
    id: 'hand',
    index: 2,
    scene,
    camera,
    renderer,
    canvas: renderer.domElement,
    domElement: renderer.domElement,
    triggerPinch: recordPinch,
    reset() {
      pinchCount = 0;
      speedAccum = 0;
      speedSamples = 0;
      minNormX = normX;
      maxNormX = normX;
      minNormY = normY;
      maxNormY = normY;
    },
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
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', onResize);
      rigGroup.remove(targetMarker);
      targetMarker.geometry?.dispose?.();
      targetMarker.material?.dispose?.();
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

export const initHandGameSection = createHandGameExperience;
export default createHandGameExperience;
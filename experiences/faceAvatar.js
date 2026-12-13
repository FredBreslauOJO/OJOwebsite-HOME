import * as THREE from 'three';
import { createCharacterInstance } from '../core/characterAsset.js';
import { eventBus as globalEventBus } from '../core/eventBus.js';
import { telemetry } from '../core/telemetry.js';

/**
 * CAPÍTULO — FACE AVATAR / GAZE & EXPRESSION
 * Enquadramento e articulação de cabeça/pescoço/tronco sobre Character.fbx
 * com atualização das métricas de yaw, pitch e pico expressivo na telemetria.
 */
export const FACE_AVATAR_CONFIG = {
  targetHeightMeters: 1.8,
  cameraFov: 24,
  defaultCamPos: [0.16, 1.56, 1.15],
  defaultCamTarget: [0.06, 1.52, 0.04],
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
      document.getElementById('sec-face'),
    ...opts,
  };
}

export function createFaceAvatarExperience(arg1, arg2) {
  const resolved = resolveMountArgs(arg1, arg2);
  const container = resolved.container;
  const bus = resolved.eventBus || globalEventBus;
  const activeTelemetry = resolved.telemetry || telemetry;
  if (!container) return null;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07090e);
  scene.fog = new THREE.FogExp2(0x07090e, 0.04);

  const camera = new THREE.PerspectiveCamera(
    FACE_AVATAR_CONFIG.cameraFov,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.05,
    30
  );
  camera.position.set(...FACE_AVATAR_CONFIG.defaultCamPos);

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

  scene.add(new THREE.AmbientLight(0xdbe4f5, 0.8));
  const keyLight = new THREE.DirectionalLight(0xfff1de, 2.4);
  keyLight.position.set(2.0, 3.2, 3.0);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xcbd5e1, 1.4);
  rimLight.position.set(-2.2, 2.2, -1.8);
  scene.add(rimLight);

  const rigGroup = new THREE.Group();
  rigGroup.position.set(0.08, 0.0, 0.0);
  scene.add(rigGroup);

  let charInst = null;
  let elapsedSec = 0;
  let running = false;
  let destroyed = false;
  let rafScheduled = false;
  let lastTimeMs = performance.now();

  let normX = 0;
  let normY = 0;
  let minYaw = 0;
  let maxYaw = 0;
  let minPitch = 0;
  let maxPitch = 0;
  let expressionPeak = 0.38;

  const tmpBonePos = new THREE.Vector3();

  function isStageVisible() {
    if (running) return true;
    if (!document.body.classList.contains('is-experience-route')) return false;
    return (
      container.classList.contains('is-active') ||
      container.classList.contains('is-transition-target')
    );
  }

  const onPointerMove = (e) => {
    normX = clamp(((e.clientX / Math.max(1, window.innerWidth)) * 2 - 1), -1, 1);
    normY = clamp(-((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1), -1, 1);

    const yaw = normX * 0.55;
    const pitch = -normY * 0.42;
    if (yaw < minYaw) minYaw = yaw;
    if (yaw > maxYaw) maxYaw = yaw;
    if (pitch < minPitch) minPitch = pitch;
    if (pitch > maxPitch) maxPitch = pitch;

    const exprSample = clamp(Math.hypot(normX, normY) * 0.72 + 0.25, 0.1, 1.0);
    if (exprSample > expressionPeak) {
      expressionPeak = exprSample;
    }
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
    if (index === 3 || id === 'face') ensureLoopRunning();
  });

  function stepScene(nowMs, forceWarmupFrame = false) {
    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - lastTimeMs) * 0.001));
    lastTimeMs = nowMs;

    if (!forceWarmupFrame && !isStageVisible()) return;

    elapsedSec += rawDt;

    if (charInst) {
      charInst.resetPose(1);
      charInst.applyNaturalBreath(elapsedSec, 0.5);
      charInst.setBoneOffsetEuler('Head_2', -normY * 0.34, normX * 0.48, -normX * 0.12);
      charInst.setBoneOffsetEuler('Neck_2', -normY * 0.16, normX * 0.22, 0);
      charInst.setBoneOffsetEuler('Spine_2', -normY * 0.06, normX * 0.10, 0);
      charInst.root.updateMatrixWorld(true);

      const headWorld = charInst.getBoneWorldPos('Head_2', tmpBonePos);
      camera.position.x = THREE.MathUtils.lerp(
        camera.position.x,
        headWorld.x + 0.12 + normX * 0.10,
        rawDt * 5.0
      );
      camera.position.y = THREE.MathUtils.lerp(
        camera.position.y,
        headWorld.y + 0.03 + normY * 0.06,
        rawDt * 5.0
      );
      camera.lookAt(headWorld.x - 0.02, headWorld.y + 0.01, headWorld.z);
    }

    if (!forceWarmupFrame && running) {
      const headYawRange = clamp((maxYaw - minYaw) * 0.85, 0.15, 1.0);
      const headPitchRange = clamp((maxPitch - minPitch) * 0.95, 0.15, 1.0);

      activeTelemetry?.addStageTime?.('face', rawDt);
      activeTelemetry?.updateMetrics?.({
        faceCompleted: headYawRange > 0.55 || expressionPeak > 0.72,
        headYawRange,
        headPitchRange,
        expressionPeak,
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
    targetHeight: FACE_AVATAR_CONFIG.targetHeightMeters,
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
      console.warn('[OJO FaceAvatar] Erro ao carregar Character.fbx:', err);
    });

  onResize();
  stepScene(performance.now(), true);

  return {
    id: 'face',
    index: 3,
    scene,
    camera,
    renderer,
    canvas: renderer.domElement,
    domElement: renderer.domElement,
    reset() {
      minYaw = 0;
      maxYaw = 0;
      minPitch = 0;
      maxPitch = 0;
      expressionPeak = 0.38;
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

export const initFaceAvatarSection = createFaceAvatarExperience;
export default createFaceAvatarExperience;
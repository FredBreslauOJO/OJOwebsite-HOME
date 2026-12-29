import { mountStage } from '../core/studioStage.js';
import * as THREE from 'three';
import { createCharacterInstance } from '../core/characterAsset.js';
import { eventBus as globalEventBus } from '../core/eventBus.js';
import { telemetry } from '../core/telemetry.js';
import { startEncounterField, preloadEncounterImpact, playEncounterImpact } from '../ui/uiAudio.js';

/**
 * CAPÍTULO 01 — HERO / ENCOUNTER
 * Presença inicial da personagem sobre Character.fbx com respiração orgânica,
 * resposta suave ao ponteiro e integração com o palco /experience.
 */
export const HERO_CONFIG = {
  targetHeightMeters: 1.8,
  characterZ: -0.48,
  floatHeight: 0.065,
  cameraFov: 2 * Math.atan(24 / (2 * 50)) * 180 / Math.PI,
  defaultCamPos: [0, 0.22216, 11.96],
  defaultCamTarget: [0, 0.6194, 0.0],
  nearCamPos: [0.22, 1.59, 2.10],
  nearCamTarget: [0.08, 1.55, 0.0],
  scrollDistance: 3600,
  lookDegrees: { side: 25, down: 20, up: 6 },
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
  const horizontal = new THREE.Vector3(1, 0, 0);
  const shinRotation = new THREE.Quaternion();
  const shinRest = {};

  const camera = new THREE.PerspectiveCamera(
    HERO_CONFIG.cameraFov,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.05,
    30
  );
  const releaseStage = mountStage(scene, camera, 'hero');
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

  const ambientLight = new THREE.AmbientLight(0xffeed9, 0.54);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xfff2df, 2.1);
  keyLight.position.set(2.5, 3.8, 3.4);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffdba6, 3.1);
  rimLight.position.set(-1.1, 2.8, -3.2);
  scene.add(rimLight);

  const rigGroup = new THREE.Group();
  rigGroup.position.z = HERO_CONFIG.characterZ;
  scene.add(rigGroup);

  let charInst = null;
  let elapsedSec = 0;
  let pointerX = 0;
  let pointerY = 0;
  const gaze = new THREE.Vector2();
  const gazeTarget = new THREE.Vector2();
  const gazeRotation = new THREE.Quaternion();
  const centerGaze = () => gazeTarget.set(0, 0);
  let running = false;
  let destroyed = false;
  let rafScheduled = false;
  let lastTimeMs = performance.now();

  const start = new THREE.Vector3(...HERO_CONFIG.defaultCamPos);
  const end = new THREE.Vector3(...HERO_CONFIG.nearCamPos);
  const focus = new THREE.Vector3(...HERO_CONFIG.defaultCamTarget);
  const nearFocus = new THREE.Vector3(...HERO_CONFIG.nearCamTarget);
  end.z += HERO_CONFIG.characterZ;
  nearFocus.z += HERO_CONFIG.characterZ;
  end.y += HERO_CONFIG.floatHeight;
  nearFocus.y += HERO_CONFIG.floatHeight;
  const aim = new THREE.Vector3();
  let requested = 0, travel = 0, completed = false, touchY = null;
  let portraitPullFactor = 1.0;
  let approachEnergy = 0;
  let field = null;
  let impactAt = null;
  const forward = new THREE.Vector3(0, 0, 1);
  const eye = new THREE.Vector3();
  const closeTarget = new THREE.Vector3();
  const closePosition = new THREE.Vector3();
  const takeover = .81;
  let automatic = false;
  const towardLens = new THREE.Quaternion();
  const neckTurn = new THREE.Quaternion();
  function releaseField() {
    field?.stop();
    field = null;
  }
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const canMove = () => running && !completed && !destroyed &&
    container.classList.contains('is-active') && !document.body.matches('.ojo-debug-open, .ojo-mobile-menu-open');

  function advance(amount) {
    if (canMove() && !automatic) requested = clamp(requested + amount, 0, 1);
  }
  const offWheel = bus.on('stage:wheel', ({ stageId, deltaY, deltaMode }) => {
    if (stageId !== 'hero') return;
    const pixels = deltaY * (deltaMode === 1 ? 24 : deltaMode === 2 ? window.innerHeight : 1);
    advance(clamp(pixels / HERO_CONFIG.scrollDistance, -0.055, 0.055));
  });
  const onTouchStart = e => {
    touchY = canMove() && e.touches.length === 1 &&
      !e.target.closest('button, a, .ojo-gnav__drawer, .ojo-drawer, #ojoDebugModal')
      ? e.touches[0].clientY : null;
  };
  const onTouchMove = e => {
    if (touchY === null || e.touches.length !== 1) { touchY = null; return; }
    const y = e.touches[0].clientY;
    advance((touchY - y) / Math.max(680, window.innerHeight * 2.4));
    touchY = y;
  };
  window.addEventListener('touchstart', onTouchStart, { passive: true });
  window.addEventListener('touchmove', onTouchMove, { passive: true });

  function isStageVisible() {
    if (!running && document.body.classList.contains('has-interlude')) return false;
    if (running) return true;
    if (!document.body.classList.contains('is-experience-route')) return false;
    return (
      container.classList.contains('is-active') ||
      container.classList.contains('is-transition-target')
    );
  }

  const onPointerMove = (e) => {
    if (!canMove() || e.pointerType === 'touch') return;
    pointerX = clamp(((e.clientX / Math.max(1, window.innerWidth)) * 2 - 1), -1, 1);
    pointerY = clamp(-((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1), -1, 1);
    const limits = HERO_CONFIG.lookDegrees;
    gazeTarget.set(
      -pointerX * Math.abs(pointerX) * limits.side,
      pointerY * Math.abs(pointerY) * (pointerY < 0 ? limits.down : limits.up)
    ).multiplyScalar(Math.PI / 180);
  };

  const onResize = () => {
    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    const isPortrait = h > w;
    portraitPullFactor = isPortrait ? clamp(.43 * h / w, .86, 1.08) : 1.0;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio?.(Math.min(window.devicePixelRatio || 1, isPortrait ? 1.25 : 1.5));
    renderer.setSize?.(w, h);
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('blur', centerGaze);
  document.documentElement.addEventListener('pointerleave', centerGaze);
  window.addEventListener('resize', onResize);

  const offStageActive = bus?.on?.('stage:active', ({ index, id } = {}) => {
    if (index === 0 || id === 'hero') ensureLoopRunning();
  });

  function stepScene(nowMs, forceWarmupFrame = false) {
    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - lastTimeMs) * 0.001));
    lastTimeMs = nowMs;

    if (!forceWarmupFrame && !isStageVisible()) return;

    elapsedSec += rawDt;
    const step = clamp((requested - travel) * (1 - Math.exp(-rawDt * 3.8)), -rawDt * 0.42, rawDt * 0.18);
    travel += step;
    if (travel >= takeover && canMove() && charInst && !forceWarmupFrame) {
      automatic = true;
      requested = 1;
    }
    const close = automatic ? THREE.MathUtils.smoothstep(travel, takeover, .981) : 0;
    keyLight.intensity = 2.1 + close * .85;
    const u = travel * travel * (3 - 2 * travel);
    camera.position.lerpVectors(start, end, u);
    if (camera.aspect < 1) {
      camera.position.z *= THREE.MathUtils.lerp(portraitPullFactor, 1.08, u);
    }

    rigGroup.position.y = HERO_CONFIG.floatHeight + Math.sin(elapsedSec * 0.63) * 0.046;
    rigGroup.rotation.y = Math.sin(elapsedSec * 0.37) * 0.085;
    rigGroup.rotation.z = Math.sin(elapsedSec * 0.45) * 0.022;

    if (charInst) {
      charInst.resetPose(1);
      charInst.applyNaturalBreath(elapsedSec, 0.65);
      const sway = Math.sin(elapsedSec * 0.64) * 0.035;
      for (const side of [-1, 1]) {
        const prefix = side < 0 ? 'R_' : 'L_';
        lookDelta.setFromEuler(lookEuler.set(-0.05, 0, -side * (0.31 + sway)));
        charInst.applyWorldDeltaToBone(prefix + 'Shoulder_Ball', lookDelta);
        lookDelta.setFromEuler(lookEuler.set(-0.10, 0, -side * (0.56 + sway)));
        charInst.applyWorldDeltaToBone(prefix + 'Elbow', lookDelta);
      }
      lookDelta.setFromEuler(lookEuler.set(-0.19 + sway, 0, 0.035));
      charInst.applyWorldDeltaToBone('L_Thigh_Ball', lookDelta);
      lookDelta.setFromEuler(lookEuler.set(0.18 + sway, 0, -0.045));
      charInst.applyWorldDeltaToBone('L_Knee_Down', lookDelta);
      for (const side of ['R_', 'L_']) {
        const shin = charInst.bones[side + 'Knee_Down'];
        shin.getWorldQuaternion(shinRotation).multiply(shinRest[side]);
        const phase = side === 'L_' ? 1.4 : 0;
        const pitch = 0.81 + Math.sin(elapsedSec * 0.85 + phase) * 0.045;
        lookDelta.setFromAxisAngle(horizontal, pitch).premultiply(shinRotation);
        charInst.applyWorldDeltaToBone(side + 'Ankle', lookDelta);
        lookDelta.setFromAxisAngle(horizontal, pitch + 0.30).premultiply(shinRotation);
        charInst.applyWorldDeltaToBone(side + 'Ball', lookDelta);
      }
      lookDelta.setFromEuler(lookEuler.set(-pointerY * 0.04, pointerX * 0.07, 0, 'YXZ'));
      charInst.applyWorldDeltaToBone('Spine_2', lookDelta);
      // Lower the chin on approach, then turn to the lens regardless of pointer position.
      if (close > 0) {
        charInst.getBoneWorldPos('Head', closeTarget);
        closeTarget.y += .025;
        closePosition.set(.37, .69, .79)
          .multiplyScalar(clamp(.56 / camera.aspect, 1, 1.6)).add(closeTarget);
        camera.position.lerp(closePosition, close);
      }
      const recognition = THREE.MathUtils.smoothstep(travel, .974, .987);
      const bow = .18 * THREE.MathUtils.smoothstep(travel, .65, .93);
      if (recognition > 0) {
        charInst.getBoneWorldPos('Head', eye);
        eye.y += .075;
        towardLens.setFromUnitVectors(forward, eye.subVectors(camera.position, eye).normalize());
        neckTurn.identity().slerp(towardLens, .4);
      }
      lookDelta.setFromEuler(lookEuler.set(bow * .4 - pointerY * 0.12, pointerX * 0.19, 0, 'YXZ'));
      lookDelta.slerp(neckTurn, recognition);
      charInst.applyWorldDeltaToBone('Neck', lookDelta);
      lookDelta.setFromEuler(lookEuler.set(bow - pointerY * 0.26, pointerX * 0.43, -pointerX * 0.05, 'YXZ'));
      lookDelta.slerp(towardLens, recognition);
      charInst.applyWorldDeltaToBone('Head', lookDelta);
    }

    aim.lerpVectors(focus, nearFocus, u);
    aim.lerp(closeTarget, close);
    const filmAspect = clamp(camera.aspect, .85, 1.5);
    const fov = camera.aspect < 1 ? 35 : 2 * Math.atan(18 / (50 * filmAspect)) * 180 / Math.PI;
    camera.fov = THREE.MathUtils.lerp(fov, HERO_CONFIG.cameraFov + (camera.aspect < 1 ? 5 : 0), u);
    camera.updateProjectionMatrix();
    camera.lookAt(aim);
    gaze.lerp(gazeTarget, 1 - Math.exp(-rawDt * 6));
    const freedom = 1 - THREE.MathUtils.smoothstep(travel, .76, .93);
    // Proximity sustains the field even when the user stops scrolling.
    const active = running && !completed && !forceWarmupFrame;
    const drive = active ? .045 + .955 * Math.pow(u, 1.6) : 0;
    const rate = drive > approachEnergy ? 3.5 : 5;
    approachEnergy += (drive - approachEnergy) * (1 - Math.exp(-rawDt * rate));
    const t = elapsedSec;
    const beat = .78 + .22 * Math.sin(t * 6.3 + .7 * Math.sin(t * 1.6));
    const pulse = THREE.MathUtils.lerp(beat, 1, THREE.MathUtils.smoothstep(travel, .93, .987));
    if (active) {
      field ??= startEncounterField();
      field?.update(approachEnergy, pulse);
    }
    const strength = reducedMotion.matches ? 0 : approachEnergy * pulse;
    camera.userData.encounterChroma = completed ? 0 : strength * THREE.MathUtils.smoothstep(travel, .6, .98);
    const amplitude = strength * camera.fov * Math.PI / 180 * .009;
    const pitch = amplitude * (.65 * Math.sin(t * 25) + .35 * Math.sin(t * 43));
    const yaw = amplitude * (.48 * Math.sin(t * 19) + .24 * Math.sin(t * 37));
    const roll = strength * .0015 * Math.sin(t * 13);
    gazeRotation.setFromEuler(lookEuler.set(gaze.y * freedom + pitch, gaze.x * freedom + yaw, roll, 'YXZ'));
    camera.quaternion.multiply(gazeRotation);
    camera.userData.focusTarget = aim;
    if (!forceWarmupFrame && charInst && canMove() && requested === 1 && travel >= 0.987) {
      completed = true;
      camera.userData.encounterChroma = 0;
      camera.userData.encounterLocked = true;
      releaseField();
      impactAt = nowMs;
      playEncounterImpact();
    }
    // Keep the outgoing scene black until the next stage takes over.
    if (impactAt !== null && !forceWarmupFrame) {
      camera.userData.encounterFade = THREE.MathUtils.smoothstep(nowMs - impactAt, 550, 1550);
    }
    if (impactAt !== null && camera.userData.encounterFade === 1 && !forceWarmupFrame &&
        running && !destroyed && container.classList.contains('is-active')) {
      impactAt = null;
      resolved.onComplete?.();
    }

    if (!forceWarmupFrame && running) {
      activeTelemetry?.addStageTime?.('hero', rawDt);
      container.dataset.progress = completed || automatic ? '1000' : String(Math.round(travel * 1000));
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

  const shoreFocus = new THREE.Vector3();
  const stillShore = reducedMotion;
  const characterReady = createCharacterInstance({
    targetHeight: HERO_CONFIG.targetHeightMeters,
    anchor: 'feet',
  })
    .then((inst) => {
      if (destroyed) {
        inst.dispose();
        return;
      }
      charInst = inst;
      releaseStage.lightCharacter(charInst, renderer);
      for (const side of ['R_', 'L_']) {
        shinRest[side] = inst.restWorldQuats[side + 'Knee_Down'].clone().invert();
      }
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
    ready: Promise.all([characterReady, releaseStage.ready]),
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
    preview() { this.update(); },
    // Keep the primary camera identity for splat sorting and planar reflections.
    showShore() {
      rigGroup.visible = false;
      camera.aspect = innerWidth / Math.max(1, innerHeight);
      this.driftShore(0);
    },
    driftShore(seconds) {
      const phase = stillShore.matches ? 0 : seconds * Math.PI / 24;
      const pan = .5 - .5 * Math.cos(phase);
      const slide = Math.sin(phase);
      camera.position.set(1.2 + .44 * slide, -.21 + .12 * pan, 2.35 - .52 * pan);
      shoreFocus.set(-1.34 + 1.95 * pan, -1.04 + .68 * pan, -2.1 + .3 * slide);
      camera.lookAt(shoreFocus);
      camera.userData.focusTarget = shoreFocus;
      camera.fov = (camera.aspect < 1 ? 46 : 32) - 6 * pan;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
    leaveShore() {
      rigGroup.visible = true;
      onResize();
      this.update();
    },
    resume() {
      preloadEncounterImpact();
      running = true;
      onResize();
      ensureLoopRunning();
    },
    pause() {
      running = false;
      delete container.dataset.progress;
      touchY = null;
      completed = false;
      automatic = false;
      keyLight.intensity = 2.1;
      camera.userData.encounterLocked = false;
      impactAt = null;
      camera.userData.encounterFade = 0;
      camera.userData.encounterChroma = 0;
      requested = travel = 0;
      approachEnergy = 0;
      releaseField();
      pointerX = pointerY = 0;
      centerGaze();
      gaze.set(0, 0);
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
      releaseField();
      releaseStage();
      destroyed = true;
      running = false;
      offStageActive?.();
      offWheel();
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('blur', centerGaze);
      document.documentElement.removeEventListener('pointerleave', centerGaze);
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

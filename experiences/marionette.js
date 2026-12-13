import * as THREE from 'three';
import { createCharacterInstance, CHARACTER_BODY_GROUPS } from '../core/characterAsset.js';
import { eventBus as globalEventBus } from '../core/eventBus.js';
import { telemetry } from '../core/telemetry.js';
import { playSliderHoverSound, playSliderClickSound } from '../ui/uiAudio.js';

/**
 * CAPÍTULO — MARIONETTE (XPBD)
 * Física de fios/restrições XPBD sobre Character.fbx com alinhamento estável
 * de braços e pernas, detecção de tensão/rupturas e contenção limpa do cursor.
 */
export const MARIONETTE_CONFIG = {
  targetHeightMeters: 1.8,
  maxRuptures: 4,
  xpbdSubsteps: 4,
  compliance: 0.00018,
  damping: 0.985,
  yankForceThreshold: 0.72,
  ruptureThreshold: 0.94,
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
      document.getElementById('sec-marionette') ||
      document.getElementById('sec-footer'),
    ...opts,
  };
}

export function createMarionetteExperience(arg1, arg2) {
  const resolved = resolveMountArgs(arg1, arg2);
  const container = resolved.container;
  const bus = resolved.eventBus || globalEventBus;
  const activeTelemetry = resolved.telemetry || telemetry;
  if (!container) return null;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07090e);
  scene.fog = new THREE.FogExp2(0x07090e, 0.045);

  const camera = new THREE.PerspectiveCamera(
    32,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.05,
    30
  );
  camera.position.set(0.18, 1.05, 3.1);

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

  // Iluminação de estúdio
  const ambientLight = new THREE.AmbientLight(0xdbe4f5, 0.72);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xfff0dc, 2.35);
  keyLight.position.set(2.8, 4.2, 3.6);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xe5a970, 1.35);
  rimLight.position.set(-3.2, 2.0, -2.5);
  scene.add(rimLight);

  const rigGroup = new THREE.Group();
  rigGroup.position.set(0.12, 0.0, 0.0);
  scene.add(rigGroup);

  // ==========================================================================
  // SIMULADOR XPBD DE PONTOS DE CONTROLE (MÃOS, OMBROS, PÉS, JOELHOS E CABEÇA)
  // ==========================================================================
  const CONTROL_SPECS = [
    { id: 'head', bone: 'Head_2', anchorY: 1.62, anchorX: 0.0, anchorZ: 0.0, restLen: 0.34, intact: true },
    { id: 'handR', bone: 'Hand_R', anchorY: 1.25, anchorX: -0.34, anchorZ: 0.10, restLen: 0.56, intact: true },
    { id: 'handL', bone: 'Hand_L', anchorY: 1.25, anchorX: 0.34, anchorZ: 0.10, restLen: 0.56, intact: true },
    { id: 'footR', bone: 'Foot_R', anchorY: 0.12, anchorX: -0.13, anchorZ: 0.04, restLen: 0.92, intact: true },
    { id: 'footL', bone: 'Foot_L', anchorY: 0.12, anchorX: 0.13, anchorZ: 0.04, restLen: 0.92, intact: true },
  ];

  const particles = CONTROL_SPECS.map((sp) => ({
    ...sp,
    pos: new THREE.Vector3(sp.anchorX, sp.anchorY, sp.anchorZ),
    prevPos: new THREE.Vector3(sp.anchorX, sp.anchorY, sp.anchorZ),
    anchor: new THREE.Vector3(sp.anchorX, sp.anchorY, sp.anchorZ),
    vel: new THREE.Vector3(),
    tension: 0,
  }));

  // Linhas visuais de tensão dos fios
  const linePositions = new Float32Array(particles.length * 2 * 3);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  const lineMat = new THREE.LineBasicMaterial({
    color: 0xe5a970,
    transparent: true,
    opacity: 0.42,
  });
  const stringLines = new THREE.LineSegments(lineGeo, lineMat);
  stringLines.frustumCulled = false;
  rigGroup.add(stringLines);

  let charInst = null;
  let ruptureCount = 0;
  let defensiveYanks = 0;
  let peakAggression = 0.25;
  let elapsedSec = 0;
  let destroyed = false;
  let running = false;
  let rafScheduled = false;
  let lastTimeMs = performance.now();

  // Estado do ponteiro / interação (sem roubar cursor fora da área de manipulação ativa)
  const pointerNdc = new THREE.Vector2(0, 0);
  const prevPointerNdc = new THREE.Vector2(0, 0);
  const pullWorldTarget = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const pullPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

  let activeGrabParticle = null;
  let isPointerDown = false;
  let pointerVelocityNorm = 0;

  const tmpBonePos = new THREE.Vector3();
  const tmpPolePos = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();

  function syncParticlesFromCharacter() {
    if (!charInst) return;
    charInst.root.updateMatrixWorld(true);
    for (const p of particles) {
      const wp = charInst.getBoneWorldPos(p.bone, tmpBonePos);
      p.pos.copy(wp);
      p.prevPos.copy(wp);
      p.anchor.set(wp.x, Math.max(wp.y + 0.35, 1.78), wp.z);
      p.restLen = Math.max(0.15, p.anchor.distanceTo(p.pos));
    }
  }

  function stepXpbdPhysics(dt, pullForceVec) {
    const subDt = dt / MARIONETTE_CONFIG.xpbdSubsteps;
    const complianceScaled = MARIONETTE_CONFIG.compliance / Math.max(1e-6, subDt * subDt);
    const gravity = -4.2;

    for (let step = 0; step < MARIONETTE_CONFIG.xpbdSubsteps; step++) {
      for (const p of particles) {
        if (!p.intact) continue;

        p.vel.copy(p.pos).sub(p.prevPos).multiplyScalar(MARIONETTE_CONFIG.damping);
        p.prevPos.copy(p.pos);

        p.vel.y += gravity * subDt * subDt;

        if (activeGrabParticle === p) {
          tmpDir.subVectors(pullWorldTarget, p.pos);
          p.vel.addScaledVector(tmpDir, 28.0 * subDt * subDt);
        } else if (pullForceVec.lengthSq() > 1e-6) {
          const weight = p.id.startsWith('hand') ? 1.0 : p.id === 'head' ? 0.65 : 0.35;
          p.vel.addScaledVector(pullForceVec, weight * 14.0 * subDt * subDt);
        }

        p.pos.add(p.vel);

        // Limite de chão para pés e membros não afundarem abaixo de y = 0.02
        if (p.pos.y < 0.02) {
          p.pos.y = 0.02;
          p.prevPos.y = p.pos.y + p.vel.y * 0.25;
        }
      }

      // Restrição de distância dos fios XPBD
      for (const p of particles) {
        if (!p.intact) continue;
        tmpDir.subVectors(p.pos, p.anchor);
        const dist = tmpDir.length();
        if (dist < 1e-6) continue;

        const diff = dist - p.restLen;
        const stretchRatio = Math.max(0, (dist - p.restLen) / Math.max(0.05, p.restLen));
        p.tension = clamp(stretchRatio * 1.45, 0, 1);

        if (diff > 0) {
          const w = 1.0 + complianceScaled;
          const corr = (diff / w) * 0.65;
          p.pos.addScaledVector(tmpDir.divideScalar(dist), -corr);
        }
      }
    }

    // Avalia puxões defensivos e rupturas
    let maxCurrentTension = 0;
    for (const p of particles) {
      if (!p.intact) continue;
      if (p.tension > maxCurrentTension) maxCurrentTension = p.tension;

      if (p.tension > MARIONETTE_CONFIG.yankForceThreshold && pointerVelocityNorm > 0.45) {
        defensiveYanks++;
      }

      if (
        p.tension >= MARIONETTE_CONFIG.ruptureThreshold &&
        ruptureCount < MARIONETTE_CONFIG.maxRuptures
      ) {
        p.intact = false;
        ruptureCount++;
        playSliderClickSound();
        bus?.emit?.('marionette:rupture', {
          id: p.id,
          ruptureCount,
          maxRuptures: MARIONETTE_CONFIG.maxRuptures,
        });
      }
    }

    const totalImpulse = clamp(
      maxCurrentTension * 0.72 + pointerVelocityNorm * 0.38 + (ruptureCount / MARIONETTE_CONFIG.maxRuptures) * 0.35,
      0,
      1
    );
    if (totalImpulse > peakAggression) {
      peakAggression = totalImpulse;
    }
  }

  /**
   * Aplica a pose resultante aos ossos de braços e pernas usando swingBoneToward
   * (evitando torção axial e mantendo pernas/braços em postura anatômica coerente).
   */
  function applyPoseToCharacter(elapsed) {
    if (!charInst) return;

    charInst.resetPose(1);
    charInst.applyNaturalBreath(elapsed, 0.65);
    charInst.root.updateMatrixWorld(true);

    const headP = particles.find((p) => p.id === 'head');
    const handRP = particles.find((p) => p.id === 'handR');
    const handLP = particles.find((p) => p.id === 'handL');
    const footRP = particles.find((p) => p.id === 'footR');
    const footLP = particles.find((p) => p.id === 'footL');

    // Cabeça e tronco
    if (headP) {
      const neckWorld = charInst.getBoneWorldPos('Neck_2', tmpBonePos);
      tmpDir.subVectors(headP.pos, neckWorld);
      if (tmpDir.lengthSq() > 1e-6) {
        charInst.setBoneOffsetEuler(
          'Spine_2',
          clamp(-tmpDir.y * 0.14, -0.22, 0.22),
          clamp(tmpDir.x * 0.25, -0.35, 0.35),
          0
        );
        charInst.setBoneOffsetEuler(
          'Neck_2',
          clamp(-tmpDir.y * 0.25, -0.32, 0.32),
          clamp(tmpDir.x * 0.35, -0.45, 0.45),
          0
        );
      }
    }

    // Braço direito: ombro + cotovelo com polo ligeiramente atrás/para fora
    if (handRP) {
      const shR = charInst.getBoneWorldPos('UpperArm_R', tmpBonePos);
      tmpPolePos.set(shR.x - 0.12, shR.y - 0.18, shR.z - 0.16);
      const elbowTarget = tmpPolePos.clone().lerp(handRP.pos, 0.52);
      charInst.swingBoneToward('UpperArm_R', elbowTarget);
      charInst.root.updateMatrixWorld(true);
      charInst.swingBoneToward('LowerArm_R', handRP.pos);
    }

    // Braço esquerdo
    if (handLP) {
      const shL = charInst.getBoneWorldPos('UpperArm_L', tmpBonePos);
      tmpPolePos.set(shL.x + 0.12, shL.y - 0.18, shL.z - 0.16);
      const elbowTarget = tmpPolePos.clone().lerp(handLP.pos, 0.52);
      charInst.swingBoneToward('UpperArm_L', elbowTarget);
      charInst.root.updateMatrixWorld(true);
      charInst.swingBoneToward('LowerArm_L', handLP.pos);
    }

    // Perna direita: mantém joelho levemente projetado à frente (+Z) para não dobrar ao contrário
    if (footRP) {
      const hipR = charInst.getBoneWorldPos('UpperLeg_R', tmpBonePos);
      const kneeTarget = new THREE.Vector3(
        THREE.MathUtils.lerp(hipR.x, footRP.pos.x, 0.5),
        THREE.MathUtils.lerp(hipR.y, footRP.pos.y, 0.52),
        Math.max(hipR.z, footRP.pos.z) + 0.07
      );
      charInst.swingBoneToward('UpperLeg_R', kneeTarget);
      charInst.root.updateMatrixWorld(true);
      charInst.swingBoneToward('LowerLeg_R', footRP.pos);
    }

    // Perna esquerda
    if (footLP) {
      const hipL = charInst.getBoneWorldPos('UpperLeg_L', tmpBonePos);
      const kneeTarget = new THREE.Vector3(
        THREE.MathUtils.lerp(hipL.x, footLP.pos.x, 0.5),
        THREE.MathUtils.lerp(hipL.y, footLP.pos.y, 0.52),
        Math.max(hipL.z, footLP.pos.z) + 0.07
      );
      charInst.swingBoneToward('UpperLeg_L', kneeTarget);
      charInst.root.updateMatrixWorld(true);
      charInst.swingBoneToward('LowerLeg_L', footLP.pos);
    }

    // Atualiza segmentos visuais dos fios
    const arr = lineGeo.attributes.position.array;
    let idx = 0;
    for (const p of particles) {
      arr[idx++] = p.anchor.x;
      arr[idx++] = p.anchor.y;
      arr[idx++] = p.anchor.z;

      if (p.intact) {
        arr[idx++] = p.pos.x;
        arr[idx++] = p.pos.y;
        arr[idx++] = p.pos.z;
      } else {
        // Fio rompido recolhe em direção à âncora
        arr[idx++] = p.anchor.x;
        arr[idx++] = p.anchor.y - 0.14;
        arr[idx++] = p.anchor.z;
      }
    }
    lineGeo.attributes.position.needsUpdate = true;
  }

  function pickClosestParticleFromPointer() {
    raycaster.setFromCamera(pointerNdc, camera);
    let best = null;
    let bestDist = 0.36;
    for (const p of particles) {
      if (!p.intact) continue;
      const d = raycaster.ray.distanceToPoint(p.pos);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  function updatePullWorldTarget() {
    if (!activeGrabParticle) return;
    pullPlane.normal.set(0, 0, 1);
    pullPlane.constant = -activeGrabParticle.pos.z;
    raycaster.setFromCamera(pointerNdc, camera);
    raycaster.ray.intersectPlane(pullPlane, pullWorldTarget);
  }

  function isStageVisible() {
    if (running) return true;
    if (!document.body.classList.contains('is-experience-route')) return false;
    return (
      container.classList.contains('is-active') ||
      container.classList.contains('is-transition-target')
    );
  }

  function isStageInteractive() {
    return (
      document.body.classList.contains('is-experience-route') &&
      !document.body.classList.contains('ojo-debug-open') &&
      (running || container.classList.contains('is-active'))
    );
  }

  function isOverUiOverlay(target) {
    return Boolean(
      target?.closest?.(
        '.ojo-editorial, .ojo-case-card, .ojo-scrollbar, #global-header-slot, .ojo-scroll-guide'
      )
    );
  }

  // Sem roubo de cursor: só manipula o cursor quando o usuário está arrastando ativamente o personagem
  const setGrabbingCursor = (grabbing) => {
    if (!document.body.classList.contains('is-experience-route')) return;
    if (grabbing) {
      document.body.style.cursor = 'grabbing';
    } else if (document.body.style.cursor === 'grabbing') {
      document.body.style.cursor = '';
    }
  };

  const onPointerDown = (e) => {
    if (!isStageInteractive() || isOverUiOverlay(e.target)) return;
    isPointerDown = true;
    pointerNdc.set(
      (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1,
      -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1
    );
    prevPointerNdc.copy(pointerNdc);
    activeGrabParticle = pickClosestParticleFromPointer();
    if (activeGrabParticle) {
      updatePullWorldTarget();
      setGrabbingCursor(true);
    }
  };

  const onPointerMove = (e) => {
    if (!isStageInteractive()) return;
    prevPointerNdc.copy(pointerNdc);
    pointerNdc.set(
      (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1,
      -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1
    );
    const stepLen = pointerNdc.distanceTo(prevPointerNdc);
    pointerVelocityNorm = clamp(stepLen * 18.0, 0, 1);

    if (isPointerDown && activeGrabParticle) {
      updatePullWorldTarget();
    }
  };

  const onPointerUp = () => {
    isPointerDown = false;
    activeGrabParticle = null;
    setGrabbingCursor(false);
  };

  const onResize = () => {
    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio?.(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize?.(w, h);
  };

  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  window.addEventListener('pointercancel', onPointerUp, { passive: true });
  window.addEventListener('resize', onResize);

  const pullForceTmp = new THREE.Vector3();

  function stepScene(nowMs, forceWarmupFrame = false) {
    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - lastTimeMs) * 0.001));
    lastTimeMs = nowMs;

    if (!forceWarmupFrame && !isStageVisible()) return;

    elapsedSec += rawDt;
    pointerVelocityNorm *= Math.exp(-rawDt * 8.0);

    if (!activeGrabParticle && !isOverUiOverlay(document.elementFromPoint?.(
      ((pointerNdc.x + 1) * 0.5) * window.innerWidth,
      ((-pointerNdc.y + 1) * 0.5) * window.innerHeight
    ))) {
      pullForceTmp.set(pointerNdc.x * 1.4, pointerNdc.y * 1.1, 0);
    } else {
      pullForceTmp.set(0, 0, 0);
    }

    stepXpbdPhysics(rawDt, pullForceTmp);
    applyPoseToCharacter(elapsedSec);

    camera.position.x = THREE.MathUtils.lerp(camera.position.x, 0.18 + pointerNdc.x * 0.22, rawDt * 4.0);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, 1.05 + pointerNdc.y * 0.14, rawDt * 4.0);
    camera.lookAt(0.12, 0.98, 0);

    if (!forceWarmupFrame && running) {
      activeTelemetry?.addStageTime?.('marionette', rawDt);
      activeTelemetry?.updateMetrics?.({
        marionetteCompleted: ruptureCount >= MARIONETTE_CONFIG.maxRuptures,
        ruptureCount,
        peakAggression,
        defensiveYanks,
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
    targetHeight: MARIONETTE_CONFIG.targetHeightMeters,
    anchor: 'feet',
  })
    .then((inst) => {
      if (destroyed) {
        inst.dispose();
        return;
      }
      charInst = inst;
      rigGroup.add(charInst.root);
      syncParticlesFromCharacter();
      applyPoseToCharacter(0);
      stepScene(performance.now(), true);
    })
    .catch((err) => {
      console.warn('[OJO Marionette] Erro ao carregar Character.fbx:', err);
    });

  onResize();
  stepScene(performance.now(), true);

  return {
    id: 'marionette',
    scene,
    camera,
    renderer,
    canvas: renderer.domElement,
    domElement: renderer.domElement,
    reset() {
      ruptureCount = 0;
      defensiveYanks = 0;
      peakAggression = 0.25;
      activeGrabParticle = null;
      isPointerDown = false;
      setGrabbingCursor(false);
      particles.forEach((p) => {
        p.intact = true;
        p.tension = 0;
      });
      syncParticlesFromCharacter();
      applyPoseToCharacter(elapsedSec);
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
      activeGrabParticle = null;
      isPointerDown = false;
      setGrabbingCursor(false);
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
      setGrabbingCursor(false);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', onResize);
      rigGroup.remove(stringLines);
      lineGeo.dispose();
      lineMat.dispose();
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

export const initMarionetteSection = createMarionetteExperience;
export default createMarionetteExperience;
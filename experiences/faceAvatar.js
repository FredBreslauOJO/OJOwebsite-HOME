import { playExperienceCue } from '../ui/uiAudio.js';
import { mountStage } from '../core/studioStage.js';
import { followGarden, releaseGarden } from '../core/journeyGarden.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCharacterInstance } from '../core/characterAsset.js';

export function createFaceExperience({ container, telemetry, cameraManager, onComplete }) {
  container.innerHTML = `
    <div class="exp-hud">
      <span class="exp-step">Ato 03 · Sincronicidade</span>
      <h2>Sincronia Facial (<span id="faceSyncPct">0</span>%)</h2>
      <p id="faceStatusText">Gire suavemente a cabeça, pisque e abra a boca para sincronizar o avatar e gravar as ondas harmônicas do seu cristal.</p>
      <div style="width:100%;height:5px;background:rgba(255,255,255,0.1);border-radius:99px;overflow:hidden;margin-bottom:14px;">
        <div id="faceSyncBar" style="width:0%;height:100%;background:linear-gradient(90deg,#38bdf8,#b8ff57);transition:width 0.15s;"></div>
      </div>
      <div class="exp-actions">
        <button class="primary-btn" id="btnFaceCam">Ativar Câmera</button>
        <button id="btnFaceCalib" disabled>Calibrar Olhar (Espaço)</button>
      </div>
    </div>
  `;

  const statusText = container.querySelector('#faceStatusText');
  const syncPctEl = container.querySelector('#faceSyncPct');
  const syncBarEl = container.querySelector('#faceSyncBar');
  const btnCam = container.querySelector('#btnFaceCam');
  const btnCalib = container.querySelector('#btnFaceCalib');

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 40);
  const releaseStage = mountStage(scene, camera, 'face');
  camera.position.set(0.06, 1.52, 1.18);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:1;';
  container.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 1.1));
  const keyLight = new THREE.DirectionalLight(0xfff5e8, 2.4);
  keyLight.position.set(1.4, 2.4, 2.6);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.85);
  rimLight.position.set(-2.0, 1.8, -1.8);
  scene.add(rimLight);
  const warmBack = new THREE.DirectionalLight(0xf3b888, 0.95);
  warmBack.position.set(1.8, 0.9, -2.0);
  scene.add(warmBack);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enableZoom = false;
  controls.enablePan = false;
  camera.userData.focusTarget = controls.target;
  controls.target.set(0, 1.50, 0);
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: null, RIGHT: null };

  let character = null;
  let destroyed = false;
  let headAnchorPos = new THREE.Vector3(0, 1.52, 0);

  function applyPortraitAwareFraming(aspect) {
    const isPortrait = aspect < 1;
    camera.fov = isPortrait ? 34 : 26;
    const zDist = isPortrait ? 1.38 : 1.08;
    camera.position.set(
      headAnchorPos.x + 0.05,
      headAnchorPos.y + 0.03,
      headAnchorPos.z + zDist
    );
    controls.target.set(headAnchorPos.x, headAnchorPos.y + 0.01, headAnchorPos.z);
    camera.updateProjectionMatrix();
  }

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
      releaseStage.lightCharacter(character, renderer);
      scene.add(character.root);

      character.getBoneWorldPos('Head', headAnchorPos);
      applyPortraitAwareFraming(camera.aspect);
      renderer.render(scene, camera);
    })
    .catch((err) => {
      console.error('[OJO Face 02] Erro ao carregar Character.fbx:', err);
    });

  function getShape(shapes, key) {
    return shapes?.find((s) => s.categoryName === key)?.score || 0;
  }

  let neutralInvQuat = null;
  let latestRawQuat = null;
  let lastTsMs = 0;

  const targetHeadPose = {
    pitch: 0,
    yaw: 0,
    roll: 0,
    jawOpen: 0,
    browUp: 0,
  };

  const poseEuler = new THREE.Euler();
  const poseTarget = new THREE.Quaternion();
  const smoothRotations = new Map();
  function mirrorJoint(name, pitch, yaw, roll, alpha) {
    if (!smoothRotations.has(name)) smoothRotations.set(name, new THREE.Quaternion());
    poseTarget.setFromEuler(poseEuler.set(pitch, yaw, roll, 'YXZ'));
    const rotation = smoothRotations.get(name).slerp(poseTarget, alpha);
    character.applyWorldDeltaToBone(name, rotation);
  }

  const stats = {
    maxYaw: 0.1,
    maxPitch: 0.1,
    maxExpr: 0.1,
    syncProgress: 0,
    completedOnce: false,
  };

  function drawFaceOverlay(landmarks) {
    const cvs = cameraManager.overlayEl;
    const vid = cameraManager.videoEl;
    if (!cvs || !vid) return;
    if (cvs.width !== vid.videoWidth && vid.videoWidth > 0) {
      cvs.width = vid.videoWidth;
      cvs.height = vid.videoHeight;
    }
    const ctx = cvs.getContext('2d');
    ctx.clearRect(0, 0, cvs.width, cvs.height);
    if (!landmarks) return;

    ctx.fillStyle = 'rgba(56,189,248,0.38)';
    for (let i = 0; i < landmarks.length; i += 4) {
      ctx.fillRect(landmarks[i].x * cvs.width - 1, landmarks[i].y * cvs.height - 1, 2, 2);
    }
    ctx.strokeStyle = '#b8ff57';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(landmarks[10].x * cvs.width, landmarks[10].y * cvs.height);
    ctx.lineTo(landmarks[4].x * cvs.width, landmarks[4].y * cvs.height);
    ctx.lineTo(landmarks[152].x * cvs.width, landmarks[152].y * cvs.height);
    ctx.stroke();
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const orbit = new THREE.Spherical();
  const offset = new THREE.Vector3();
  let cameraYaw = 0, cameraPitch = 0, lastFaceMs = 0;

  function followPose(dt, t) {
    const active = !reducedMotion.matches;
    const tracking = active && performance.now() - lastFaceMs < 350 && lastFaceMs > 0;
    const side = tracking ? THREE.MathUtils.clamp(targetHeadPose.yaw * 0.23 + targetHeadPose.roll * 0.045, -0.145, 0.145) : 0;
    const vertical = tracking ? THREE.MathUtils.clamp(targetHeadPose.pitch * 0.09, -0.045, 0.045) : 0;
    const alpha = 1 - Math.exp(-dt * 3.4);
    const nextYaw = THREE.MathUtils.lerp(cameraYaw, active ? side + 0.009 * Math.sin(t * 0.81) + 0.003 * Math.sin(t * 1.73) : 0, alpha);
    const nextPitch = THREE.MathUtils.lerp(cameraPitch, active ? vertical + 0.006 * Math.sin(t * 1.09) : 0, alpha);
    orbit.setFromVector3(offset.subVectors(camera.position, controls.target));
    orbit.theta += nextYaw - cameraYaw;
    orbit.phi += nextPitch - cameraPitch;
    camera.position.setFromSpherical(orbit.makeSafe()).add(controls.target);
    cameraYaw = nextYaw;
    cameraPitch = nextPitch;
  }

  const filteredPose = new THREE.Vector3();
  const sample = new THREE.Vector3();
  const explored = new Float32Array(6);
  const AXIS_SPECS = [
    { axis: 0, sign: 1, min: 0.11, max: 0.42, weight: 20 },
    { axis: 0, sign: -1, min: 0.11, max: 0.42, weight: 20 },
    { axis: 1, sign: 1, min: 0.08, max: 0.25, weight: 15 },
    { axis: 1, sign: -1, min: 0.08, max: 0.25, weight: 15 },
    { axis: 2, sign: 1, min: 0.08, max: 0.25, weight: 15 },
    { axis: 2, sign: -1, min: 0.08, max: 0.25, weight: 15 },
  ];

  function getActiveHintKey() {
    if (!cameraReady) return 'chapters.c03.metricHint';
    const done = (idx) => explored[idx] >= 0.9;
    const yaw0 = done(0), yaw1 = done(1);
    if (!yaw0 && !yaw1) return 'chapters.c03.hintYawBoth';
    if (!yaw0 || !yaw1) return 'chapters.c03.hintYawOther';

    const pitch0 = done(2), pitch1 = done(3);
    if (!pitch0 && !pitch1) return 'chapters.c03.hintPitchBoth';
    if (!pitch0 || !pitch1) return 'chapters.c03.hintPitchOther';

    const roll0 = done(4), roll1 = done(5);
    if (!roll0 && !roll1) return 'chapters.c03.hintRollBoth';
    if (!roll0 || !roll1) return 'chapters.c03.hintRollOther';

    return 'chapters.c03.hintDone';
  }

  function updateDirectionalSync(yaw, pitch, roll, dt) {
    sample.set(yaw, pitch, roll);
    const alpha = 1 - Math.exp(-dt * 8);
    const speed = filteredPose.distanceTo(sample) * alpha / Math.max(dt, 1e-4);
    filteredPose.lerp(sample, alpha);

    const calm = 1 - 0.65 * THREE.MathUtils.smoothstep(speed, 0.85, 2.2);
    let total = 0;
    for (let k = 0; k < AXIS_SPECS.length; k++) {
      const spec = AXIS_SPECS[k];
      const val = filteredPose.getComponent(spec.axis) * spec.sign;
      const targetReach = val > spec.min ? THREE.MathUtils.smoothstep(val, spec.min, spec.max) : 0;
      if (targetReach > explored[k]) {
        explored[k] = Math.min(targetReach, explored[k] + dt * 0.55 * calm);
        if (explored[k] >= 0.96) explored[k] = 1;
      }
      total += explored[k] * spec.weight;
    }
    return Math.min(100, total);
  }

  function updateAvatar(matData, shapes, dt) {
    const mat = new THREE.Matrix4().fromArray(matData);
    const rawQuat = new THREE.Quaternion().setFromRotationMatrix(mat);
    latestRawQuat = rawQuat.clone();
    if (!neutralInvQuat) neutralInvQuat = rawQuat.clone().invert();

    const relQuat = neutralInvQuat.clone().multiply(rawQuat);
    const euler = new THREE.Euler().setFromQuaternion(relQuat, 'YXZ');

    const pitch = THREE.MathUtils.clamp(euler.x * 1.15, -0.7, 0.7);
    const yaw   = THREE.MathUtils.clamp(-euler.y * 1.15, -1.15, 1.15);
    const roll  = THREE.MathUtils.clamp(-euler.z * 1.15, -0.6, 0.6);

    const jawOpen = getShape(shapes, 'jawOpen');
    const browUp  = getShape(shapes, 'browInnerUp');

    applyPose(pitch, yaw, roll, jawOpen, browUp, dt);
  }

  function applyPose(pitch, yaw, roll, jawOpen, browUp, dt) {
    targetHeadPose.pitch = pitch;
    targetHeadPose.yaw = yaw;
    targetHeadPose.roll = roll;
    targetHeadPose.jawOpen = jawOpen;
    targetHeadPose.browUp = browUp;

    stats.maxYaw   = Math.max(stats.maxYaw, Math.abs(yaw));
    stats.maxPitch = Math.max(stats.maxPitch, Math.abs(pitch));
    stats.maxExpr  = Math.max(stats.maxExpr, jawOpen, browUp);

    if (!stats.completedOnce) {
      stats.syncProgress = updateDirectionalSync(yaw, pitch, roll, dt);
      const pct = Math.floor(stats.syncProgress);
      syncPctEl.textContent = String(pct);
      syncPctEl.dataset.hintKey = getActiveHintKey();
      syncBarEl.style.width = `${pct}%`;

      if (stats.syncProgress >= 100) {
        stats.completedOnce = true;
        playExperienceCue('face', 392);
        statusText.textContent = 'Sincronia concluída!';
        telemetry.updateMetrics({
          faceCompleted: true,
          headYawRange: THREE.MathUtils.clamp(stats.maxYaw, 0.2, 1.1),
          headPitchRange: THREE.MathUtils.clamp(stats.maxPitch, 0.2, 0.8),
          expressionPeak: THREE.MathUtils.clamp(stats.maxExpr, 0.2, 1.0),
        });
        beginPOV();
      }
    }
  }

  let flight = null;

  function beginPOV() {
    if (!character || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      onComplete();
      return;
    }
    const rotation = smoothRotations.get('Head')?.clone() ?? new THREE.Quaternion();
    const pivot = character.getBoneWorldPos('Head', controls.target.clone())
      .add(new THREE.Vector3(0, 0.075, 0).applyQuaternion(rotation));
    const offset = camera.position.clone().sub(pivot).applyQuaternion(rotation.clone().invert());
    const start = new THREE.Spherical().setFromVector3(offset);
    controls.enabled = false;
    flight = {
      position: camera.position.clone(), fov: camera.fov, pivot, rotation, start,
      began: performance.now(), sent: false, aim: new THREE.Vector3(),
    };
  }

  function animatePOV() {
    const f = flight;
    const elapsed = (performance.now() - f.began) / 1000;
    const orbit = THREE.MathUtils.smoothstep(elapsed, 0, 0.92);
    const enter = THREE.MathUtils.smoothstep(elapsed, 0.86, 1.24);
    const { lerp } = THREE.MathUtils;
    const endYaw = f.start.theta < 0 ? -Math.PI : Math.PI;
    camera.position.setFromSphericalCoords(
      lerp(f.start.radius, 0.42, orbit),
      lerp(f.start.phi, Math.PI / 2, orbit) - 0.16 * Math.sin(Math.PI * orbit),
      lerp(f.start.theta, endYaw, orbit)
    );
    camera.position.z += 0.51 * enter;
    camera.position.applyQuaternion(f.rotation).add(f.pivot);
    f.aim.set(0, 0, enter).applyQuaternion(f.rotation).add(f.pivot);
    camera.lookAt(f.aim.lerpVectors(controls.target, f.aim, orbit));
    camera.fov = lerp(f.fov, 40, enter);
    camera.updateProjectionMatrix();

    if (enter > 0.36) character.root.visible = false;
    if (!f.sent && elapsed >= 0.75) {
      f.sent = true;
      onComplete();
    }
  }

  let faceLandmarker = null;
  let faceSeed = telemetry.sessionSeed;
  let running = false;
  // Use the same directional progress as tracking. Sideways drags also tilt the head.
  let drag = null, heldPose = null;
  const headRay = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function hitsHead(e) {
    const head = character?.parts.Head_2;
    if (!head) return false;
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    pointer.set(2 * (e.clientX - rect.left) / rect.width - 1,
      1 - 2 * (e.clientY - rect.top) / rect.height);
    camera.updateMatrixWorld();
    headRay.setFromCamera(pointer, camera);
    // Skinned mesh bounds can be stale after a previous pose.
    if (head.isSkinnedMesh) head.computeBoundingSphere();
    return headRay.intersectObject(head, false).length > 0;
  }
  const touchEvents = new AbortController();
  const options = { signal: touchEvents.signal, capture: true };
  renderer.domElement.addEventListener('pointerdown', e => {
    if (!running || flight || cameraReady || drag || e.button !== 0 || !e.isPrimary || !hitsHead(e)) return;
    // Only the initial hit owns the gesture, even after crossing the silhouette.
    e.stopImmediatePropagation();
    renderer.domElement.setPointerCapture(e.pointerId);
    heldPose = null;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY,
      startYaw: targetHeadPose.yaw, startPitch: targetHeadPose.pitch,
      yaw: targetHeadPose.yaw, pitch: targetHeadPose.pitch };
    controls.enabled = false;
  }, options);
  window.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const scale = Math.max(80, Math.min(innerWidth, innerHeight) * .32);
    drag.yaw = THREE.MathUtils.clamp(drag.startYaw + (e.clientX - drag.x) / scale, -.85, .85);
    drag.pitch = THREE.MathUtils.clamp(drag.startPitch + (e.clientY - drag.y) / scale, -.52, .52);
  }, options);
  function endDrag(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    // The avatar keeps the released pose. Credit it until the next gesture.
    heldPose = e?.type === 'pointerup' ? drag : null;
    drag = null;
    controls.enabled = !flight;
  }
  window.addEventListener('blur', () => endDrag(), options);
  window.addEventListener('pointerup', endDrag, options);
  window.addEventListener('pointercancel', endDrag, options);
  renderer.domElement.addEventListener('lostpointercapture', endDrag, options);
  let cameraReady = false;
  let activating = false;
  let lastVideoTime = -1;

  async function activateFaceTracking() {
    if (activating || cameraReady) return;
    activating = true;
    btnCam.disabled = true;
    statusText.textContent = 'Carregando Google FaceLandmarker...';
    try {
      faceLandmarker = await cameraManager.getFaceLandmarker();
      if (!running) return;
      await cameraManager.startStream();
      if (!running) return;
      heldPose = null;
      cameraReady = true;
      syncPctEl.dataset.hintKey = getActiveHintKey();
      btnCam.textContent = 'Câmera Ativa';
      btnCalib.disabled = false;
      if (running) cameraManager.showPreview('Ato 03 · Sincronicidade');
      statusText.textContent = 'Mova o pescoço, olhe para os lados e abra a boca para chegar a 100%.';
    } catch (err) {
      statusText.textContent = `Erro na câmera: ${err.message}`;
      btnCam.disabled = false;
    } finally {
      activating = false;
    }
  }

  btnCam.addEventListener('click', activateFaceTracking);
  btnCalib.addEventListener('click', () => {
    if (latestRawQuat) {
      neutralInvQuat = latestRawQuat.clone().invert();
      filteredPose.set(0, 0, 0);
    }
  });
  window.addEventListener('keydown', (e) => {
    if (running && e.code === 'Space' && latestRawQuat) {
      neutralInvQuat = latestRawQuat.clone().invert();
      filteredPose.set(0, 0, 0);
    }
  });


  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    if (character && !flight) {
      applyPortraitAwareFraming(camera.aspect);
    } else {
      camera.updateProjectionMatrix();
    }
    renderer.setSize(w, h);
    renderer.render(scene, camera);
  }
  window.addEventListener('resize', resize);
  resize();

  const clock = new THREE.Clock();
  function loop() {
    if (!running || destroyed) return;
    requestAnimationFrame(loop);

    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const vid = cameraManager.videoEl;
    if (cameraReady && drag) endDrag();
    const pose = drag || heldPose;
    if (pose && !cameraReady && !flight && character) applyPose(pose.pitch, pose.yaw, -pose.yaw * .55, 0, 0, dt);
    if (!flight && cameraReady && faceLandmarker && vid && vid.readyState >= 2 && vid.videoWidth > 0 && vid.currentTime !== lastVideoTime) {
      lastVideoTime = vid.currentTime;
      const ts = Math.max(performance.now(), lastTsMs + 1);
      lastTsMs = ts;
      const res = faceLandmarker.detectForVideo(vid, ts);
      const matData = res.facialTransformationMatrixes?.[0]?.data;
      const shapes = res.faceBlendshapes?.[0]?.categories;
      const lm2d = res.faceLandmarks?.[0];
      if (matData && lm2d) {
        drawFaceOverlay(lm2d);
        const faceDt = lastFaceMs ? Math.min(0.1, (ts - lastFaceMs) / 1000) : 1 / 30;
        lastFaceMs = ts;
        updateAvatar(matData, shapes, faceDt);
      } else {
        drawFaceOverlay(null);
      }
    }

    if (!flight && character) {
      const alpha = 1 - Math.exp(-dt * 16);
      const breath = Math.sin(t * 1.4);
      character.relaxHands(t);
      const { pitch, yaw, roll, jawOpen, browUp } = targetHeadPose;

      mirrorJoint('Spine_2', breath * 0.015 - browUp * 0.04, yaw * 0.12, roll * 0.10, alpha);
      mirrorJoint('Neck', pitch * 0.36 - jawOpen * 0.05, yaw * 0.40, roll * 0.42, alpha);
      mirrorJoint('Head', pitch + jawOpen * 0.08 - browUp * 0.06, yaw, roll, alpha);
      character.dampBoneOffsetEuler('R_Shoulder_Ball', 0, 0, -breath * 0.014, alpha);
      character.dampBoneOffsetEuler('L_Shoulder_Ball', 0, 0, breath * 0.014, alpha);
    }

    if (flight) animatePOV();
    else {
      followPose(dt, t);
      controls.update();
      releaseStage.limitOrbit(controls.target, controls);
    }
    followGarden(character, dt);
    renderer.render(scene, camera);
  }

  return {
    resume() {
      if (!running) {
        if (faceSeed !== telemetry.sessionSeed) {
          faceSeed = telemetry.sessionSeed;
          Object.assign(stats, { maxYaw: .1, maxPitch: .1, maxExpr: .1, completedOnce: false, syncProgress: 0 });
          explored.fill(0);
          filteredPose.setScalar(0);
          neutralInvQuat = null;
          syncPctEl.textContent = '0';
          delete syncPctEl.dataset.hintKey;
          syncBarEl.style.width = '0%';
        }
        running = true;
        resize();
        clock.getDelta();
        if (cameraManager.stream && !cameraReady) activateFaceTracking();
        else if (cameraReady) cameraManager.showPreview('Ato 03 · Sincronicidade');
        loop();
      }
    },
    pause() {
      endDrag();
      running = false;
      lastFaceMs = 0;
      if (flight) {
        character.root.visible = true;
        camera.position.copy(flight.position);
        camera.fov = flight.fov;
        camera.updateProjectionMatrix();
        controls.enabled = true;
        controls.update();
        flight = null;
      }
      if (stats.completedOnce) {
        stats.completedOnce = false;
        stats.syncProgress = 0;
        explored.fill(0);
        filteredPose.setScalar(0);
        neutralInvQuat = null;
        syncPctEl.textContent = '0';
        delete syncPctEl.dataset.hintKey;
        syncBarEl.style.width = '0%';
        statusText.textContent = 'Vire o rosto devagar para sincronizar.';
      }
      endDrag();
      heldPose = null;
      cameraReady = false;
      btnCam.disabled = false;
      btnCam.textContent = 'Ativar Câmera';
      btnCalib.disabled = true;
      cameraManager.hidePreview();
    },
    destroy() {
      touchEvents.abort();
      controls.dispose();
      releaseStage();
      destroyed = true;
      running = false;
      window.removeEventListener('resize', resize);
      releaseGarden(character);
      character?.dispose();
    },
  };
}

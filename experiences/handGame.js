import { createPuzzle, loadSculptures } from './newSenses.js';
import { playPlatformSound, preloadPlatformSound, startHoldPulse } from '../ui/uiAudio.js';
import { mountStage } from '../core/studioStage.js';
import * as THREE from 'three';
import { opticalEngine } from '../core/opticalPostFX.js';

class OneEuroFilter {
  constructor(minCutoff = 1.5, beta = 0.05) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.s = null;
    this.ds = 0;
    this.lastTime = null;
  }
  alpha(cutoff, dt) {
    const tau = 1.0 / (2 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / dt);
  }
  filter(val, now = performance.now()) {
    if (this.s === null) {
      this.s = val;
      this.lastTime = now;
      return val;
    }
    const dt = Math.max((now - this.lastTime) / 1000, 1 / 120);
    this.lastTime = now;
    const dv = (val - this.s) / dt;
    this.ds = this.ds + this.alpha(1.0, dt) * (dv - this.ds);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.ds);
    this.s = this.s + this.alpha(cutoff, dt) * (val - this.s);
    return this.s;
  }
}

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]
];

export async function prepareHandGame() {
  const [meshes] = await Promise.all([loadSculptures(), preloadPlatformSound()]);
  return { factory: opts => createHandExperience({ ...opts, meshes }) };
}

export function createHandExperience({ meshes, container, telemetry, cameraManager, i18n, onComplete }) {
  container.innerHTML = `
    <div class="exp-hud">
      <span class="exp-step">Ato 04 · Novos sentidos</span>
      <h2>Alinhamento Cinético (<span id="handAlignedCount">0</span>/3)</h2>
      <p id="handStatusText">Ative a câmera e use o movimento de pinça (polegar + indicador) para alinhar os 3 artefatos nos pódios correspondentes.</p>
      <div class="exp-actions">
        <button class="primary-btn" id="btnHandCam">Ativar Câmera</button>
        <button id="btnHandCalib" disabled>Calibrar Z (Espaço)</button>
      </div>
    </div>
  `;

  const statusText = container.querySelector('#handStatusText');
  const countEl = container.querySelector('#handAlignedCount');
  const btnCam = container.querySelector('#btnHandCam');
  const btnCalib = container.querySelector('#btnHandCalib');

  const scene = new THREE.Scene();

  const FLOOR_Y = -6.5;

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  const releaseStage = mountStage(scene, camera, 'hand');
  camera.position.set(0, 3.5, 25);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:1;';
  container.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 2.0));
  const dirLight = new THREE.DirectionalLight(0xffffff, 2.8);
  dirLight.position.set(-6, 14, 14);
  scene.add(dirLight);
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.4);
  rimLight.position.set(8, 10, -10);
  scene.add(rimLight);
  const podiumKey = new THREE.PointLight(0xffdeb4, 185, 22, 2);
  podiumKey.position.set(-3.8, -4.8, 10);
  scene.add(podiumKey);

  let destroyed = false;

  function createShadow(radius, color = 0x000000, opacity = 0.45) {
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 24),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = FLOOR_Y + 0.02;
    scene.add(m);
    return m;
  }

  let puzzleSeed = telemetry.sessionSeed;
  let round = 0;
  let placementOrder = '';
  const puzzle = createPuzzle(scene, meshes, telemetry.randomStream('slots:0'));
  const { targetSlots, grabbables, hitProxies } = puzzle;
  let completionTimer = null;
  let dragPointer = null;

  const pinchCursor = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 24, 24),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, roughness: 0.2 })
  );
  pinchCursor.visible = false;
  scene.add(pinchCursor);

  const cursorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.58, 0.76, 32),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
  );
  pinchCursor.add(cursorRing);
  const cursorShadow = createShadow(0.55, 0x38bdf8, 0.35);
  cursorShadow.visible = false;

  const mobileInput = window.matchMedia('(max-width: 860px), (max-width: 1024px) and (max-height: 540px)');
  const filters = {
    ndcX: new OneEuroFilter(1.5, 0.05),
    ndcY: new OneEuroFilter(1.5, 0.05),
    scale: new OneEuroFilter(0.9, 0.025),
    pinch: new OneEuroFilter(2.0, 0.05),
  };

  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  let neutralPalmSize = null;
  let latestPalmSize = 0.18;
  let smoothHandQuat = new THREE.Quaternion();
  let hasHandQuat = false;

  const stats = {
    pinchCount: 0,
    minX: 1, maxX: -1, minY: 1, maxY: -1,
    alignedCount: 0,
    completedOnce: false,
  };

  const pinchState = {
    isPinching: false,
    lastPinchTime: 0,
    cursorTarget: new THREE.Vector3(),
    hoveredObject: null,
    grabbedObject: null,
    grabStartCursor: new THREE.Vector3(),
    grabStartObjPos: new THREE.Vector3(),
    grabStartHandQuat: new THREE.Quaternion(),
    grabStartObjQuat: new THREE.Quaternion(),
  };

  function unprojectAtZ(ndcX, ndcY, targetZ) {
    raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
    const dir = raycaster.ray.direction;
    const orig = raycaster.ray.origin;
    const t = (targetZ - orig.z) / (dir.z || -0.0001);
    return orig.clone().addScaledVector(dir, t);
  }

  function findTarget(ndc) {
    const free = hitProxies.filter((hp) => !hp.userData.ownerMesh.userData.lockedSlot);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(free, false);
    if (hits.length > 0) return hits[0].object.userData.ownerMesh;

    // Distances in screen-width units keep the capture area circular in portrait.
    const mobile = mobileInput.matches;
    let best = null, bestD = mobile ? Math.min(.36, .24 / camera.aspect) : .28;
    const proj = new THREE.Vector3();
    for (const obj of grabbables) {
      if (obj.userData.lockedSlot) continue;
      proj.copy(obj.position).project(camera);
      const d = Math.hypot(proj.x - ndc.x, (proj.y - ndc.y) / (mobile ? camera.aspect : 1));
      if (d < bestD) { bestD = d; best = obj; }
    }
    return best;
  }

  function computePalmQuat(lmWorld, side) {
    const v = (i) => new THREE.Vector3(-lmWorld[i].x, -lmWorld[i].y, -lmWorld[i].z);
    const p0 = v(0), p5 = v(5), p9 = v(9), p17 = v(17);
    const up = p9.clone().sub(p0).normalize();
    const across = p5.clone().sub(p17).normalize();
    if (side === 'Right') across.negate();
    const normal = new THREE.Vector3().crossVectors(across, up).normalize();
    const right = new THREE.Vector3().crossVectors(up, normal).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, normal));
    if (!hasHandQuat) { smoothHandQuat.copy(q); hasHandQuat = true; }
    else smoothHandQuat.slerp(q, 0.32);
    return smoothHandQuat.clone();
  }

  function drawOverlay(landmarks) {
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
    ctx.strokeStyle = pinchState.isPinching ? '#facc15' : '#38bdf8';
    ctx.lineWidth = pinchState.isPinching ? 5 : 2;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(ix, iy); ctx.stroke();
  }

  let stopPulse = null;
  let lastProgress = 0;
  function updateHelp(now) {
    const elapsed = now - lastProgress;
    const pt = String(i18n?.lang || i18n?.locale || document.documentElement.lang).startsWith('pt');
    let message = '';
    if (mobileInput.matches && !stats.completedOnce && !pinchState.grabbedObject) {
      if (elapsed >= 6000) message = pt ? 'Arraste a peça até a base com o dedo.' : 'Drag each piece onto its base.';
      else if (elapsed >= 3000 && cameraReady && now - lastHandSeen > 1500)
        message = pt ? 'Mostre a mão à câmera.' : 'Show your hand to the camera.';
    }
    if (countEl.dataset.help !== message) countEl.dataset.help = message;
  }
  let lastHandSeen = 0;
  let openingSince = null;
  function releaseObject() {
    const held = pinchState.grabbedObject;
    if (held && !held.userData.lockedSlot) {
      held.userData.returnFrom.copy(held.position);
      held.userData.returnTime = 0;
      held.userData.targetQuat.copy(held.userData.homeQuat);
    }
    pinchState.grabbedObject = null;
    openingSince = null;
    stopPulse?.();
    stopPulse = null;
  }
  function loseHand() {
    dragPointer = null;
    releaseObject();
    pinchState.isPinching = false;
    pinchState.hoveredObject = null;
    pinchCursor.visible = false;
    cursorShadow.visible = false;
  }
  function onVisibilityChange() {
    if (document.hidden) loseHand();
  }
  document.addEventListener('visibilitychange', onVisibilityChange);

  function checkSlotSnap(obj) {
    const assist = mobileInput.matches && performance.now() - lastProgress >= 10000;
    for (const slot of targetSlots) {
      const data = obj.userData;
      // Extra tolerance applies only to the matching base. Keep rejection feedback.
      const assisted = assist && slot.id === data.id;
      const pos = data.targetPos;
      const dy = pos.y - data.restY;
      if (Math.abs(pos.x - slot.position.x) < (assisted ? 2.35 : 1.85) && dy < (assisted ? 1.85 : mobileInput.matches ? 1.45 : .95) && dy > -2.5 && Math.abs(pos.z) < 3.1) {
        releaseObject();
        dragPointer = null;
        if (slot.occupiedBy || slot.id !== data.id) {
          if (!slot.occupiedBy) slot.reject = 0.56;
          data.returnFrom.copy(pos);
          data.returnFrom.y = Math.max(pos.y, data.restY);
          return;
        }
        data.returnTime = null;
        slot.occupiedBy = obj;
        data.lockedSlot = slot;
        data.targetPos.copy(slot.position);
        data.targetQuat.copy(data.homeQuat);
        lastProgress = performance.now();
        placementOrder += data.id[0];
        telemetry.updateMetrics({ placementOrder });
        stats.alignedCount++;
        playPlatformSound();
        countEl.textContent = String(stats.alignedCount);

        if (stats.alignedCount === 3) {
          statusText.textContent = 'Alinhamento completo!';
          const entropy = THREE.MathUtils.clamp(((stats.maxX - stats.minX) + (stats.maxY - stats.minY)) * 0.35, 0.15, 1.0);
          telemetry.updateMetrics({
            handCompleted: true,
            pinchCount: stats.pinchCount,
            handSpatialEntropy: entropy,
          });
          if (!stats.completedOnce) {
            stats.completedOnce = true;
            completionTimer = setTimeout(() => {
              if (running && !destroyed) onComplete();
            }, 1900);
          }
        }
        return;
      }
    }
    releaseObject();
  }

  function updateFromHand(lm2d, lmWorld, side, now) {
    const mobile = mobileInput.matches;
    const video = cameraManager.videoEl;
    const aspect = mobile && video?.videoHeight ? video.videoWidth / video.videoHeight : 1;
    const distance = (a,b) => Math.hypot((lm2d[a].x - lm2d[b].x) * aspect, lm2d[a].y - lm2d[b].y);
    const lenP = distance(9,0);
    const widP = distance(5,17) * 1.25;
    const scale2D = filters.scale.filter(Math.max(lenP, widP, 0.06), now);
    latestPalmSize = scale2D;
    if (neutralPalmSize === null) neutralPalmSize = scale2D;

    const midX = (lm2d[4].x + lm2d[8].x) * 0.5;
    const midY = (lm2d[4].y + lm2d[8].y) * 0.5;
    const rawX = 1.0 - (midX * 0.65 + lm2d[5].x * 0.35);
    const rawY = midY * 0.65 + lm2d[5].y * 0.35;

    const ndcX = filters.ndcX.filter(rawX * 2 - 1, now);
    const ndcY = filters.ndcY.filter(-(rawY * 2 - 1), now);
    pointerNDC.set(ndcX, ndcY);

    stats.minX = Math.min(stats.minX, ndcX); stats.maxX = Math.max(stats.maxX, ndcX);
    stats.minY = Math.min(stats.minY, ndcY); stats.maxY = Math.max(stats.maxY, ndcY);

    const handDeltaZ = mobile ? 0 : THREE.MathUtils.clamp(-(scale2D - neutralPalmSize) * 65.0, -15, 10);
    const handQuat = computePalmQuat(lmWorld, side);

    const dist2D = distance(4,8) / (mobile ? Math.max(lenP, widP, .04) : scale2D);
    const ratio = filters.pinch.filter(dist2D, now);

    const wasPinching = pinchState.isPinching;
    if (!wasPinching && ratio < (mobile ? .44 : .38)) {
      pinchState.isPinching = true;
      pinchState.lastPinchTime = now;
      stats.pinchCount++;
    } else if (wasPinching && ratio > (mobile ? .69 : .62)) {
      openingSince ??= now;
      if (now - openingSince >= 100) {
        pinchState.isPinching = false;
        openingSince = null;
      }
    } else {
      openingSince = null;
    }

    if (!pinchState.grabbedObject) {
      const target = findTarget(pointerNDC);
      pinchState.hoveredObject = target;
      const cursorZ = target ? target.position.z + 1.5 : handDeltaZ;
      pinchState.cursorTarget.copy(unprojectAtZ(ndcX, ndcY, cursorZ));

      const buffered = pinchState.isPinching && openingSince === null && (mobile || now - pinchState.lastPinchTime <= 250);
      if (target && ((!wasPinching && pinchState.isPinching) || buffered)) {
        pinchState.grabbedObject = target;
        if (mobile) target.userData.returnTime = null;
        stopPulse = startHoldPulse();
        pinchState.grabStartObjPos.copy(target.position);
        pinchState.grabStartObjQuat.copy(target.quaternion);
        pinchState.grabStartHandQuat.copy(handQuat);
        const anchor = unprojectAtZ(ndcX, ndcY, target.position.z);
        pinchState.grabStartCursor.set(mobile ? target.position.x : anchor.x, mobile ? target.position.y : anchor.y, handDeltaZ);
      }
    }

    if (pinchState.grabbedObject) {
      if (!pinchState.isPinching) {
        checkSlotSnap(pinchState.grabbedObject);
      } else if (openingSince === null) {
        const obj = pinchState.grabbedObject;
        const newZ = THREE.MathUtils.clamp(
          pinchState.grabStartObjPos.z + (handDeltaZ - pinchState.grabStartCursor.z) * 0.32, -3.5, 3.5
        );
        const posAtZ = unprojectAtZ(ndcX, ndcY, newZ);
        obj.userData.targetPos.set(
          posAtZ.x + (pinchState.grabStartObjPos.x - pinchState.grabStartCursor.x),
          Math.max(-1.65, posAtZ.y + (pinchState.grabStartObjPos.y - pinchState.grabStartCursor.y)),
          newZ
        );
        pinchState.cursorTarget.set(posAtZ.x, posAtZ.y, newZ + 1.4);

        const dq = handQuat.clone().multiply(pinchState.grabStartHandQuat.clone().invert());
        obj.userData.targetQuat.copy(dq).multiply(pinchState.grabStartObjQuat);
      }
    }

    pinchCursor.visible = true;
    cursorShadow.visible = true;
    pinchCursor.material.color.setHex(mobile && pinchState.grabbedObject ? 0xffc16b : pinchState.isPinching ? 0xb8ff57 : 0x38bdf8);
    cursorRing.scale.setScalar(THREE.MathUtils.clamp(ratio * 1.6, 0.45, 2.1));
    cursorRing.lookAt(camera.position);
  }

  const controls = new AbortController();
  const options = { signal: controls.signal };
  function pointerPoint(e) {
    const rect = container.getBoundingClientRect();
    pointerNDC.set((e.clientX - rect.left) / (rect.width || innerWidth) * 2 - 1,
      1 - (e.clientY - rect.top) / (rect.height || innerHeight) * 2);
    return unprojectAtZ(pointerNDC.x, pointerNDC.y, 0);
  }
  window.addEventListener('pointerdown', e => {
    if (!running || document.hidden || pinchState.grabbedObject || e.button !== 0 ||
        e.target.closest('button, a, input, #global-header-slot, #ojoDebugModal, .ojo-scrollbar, .ojo-case-card')) return;
    const point = pointerPoint(e);
    const obj = findTarget(pointerNDC);
    if (!obj || point.distanceTo(obj.position) > 2) return;
    obj.userData.returnTime = null;
    dragPointer = e.pointerId;
    pinchState.grabbedObject = obj;
    pinchState.grabStartCursor.copy(point);
    pinchState.grabStartObjPos.copy(obj.position);
    stopPulse = startHoldPulse();
    stats.pinchCount++;
  }, options);
  function movePiece(e) {
    const obj = pinchState.grabbedObject;
    obj.userData.targetPos.copy(pointerPoint(e)).sub(pinchState.grabStartCursor).add(pinchState.grabStartObjPos);
    obj.userData.targetPos.y = Math.max(-1.65, obj.userData.targetPos.y);
  }
  window.addEventListener('pointermove', e => {
    if (dragPointer === e.pointerId) movePiece(e);
  }, options);
  window.addEventListener('pointerup', e => {
    if (dragPointer !== e.pointerId) return;
    // The final contact can be newer than the last coalesced pointermove.
    movePiece(e);
    dragPointer = null;
    checkSlotSnap(pinchState.grabbedObject);
  }, options);
  window.addEventListener('pointercancel', e => {
    if (dragPointer === e.pointerId) loseHand();
  }, options);
  window.addEventListener('blur', loseHand, options);

  let handLandmarker = null;
  let running = false;
  let cameraReady = false;
  let lastVideoTime = -1;
  let nextDetection = 0, frameId = 0;
  let videoFrameId = null, freshFrame = false;
  function onVideoFrame() {
    freshFrame = true;
    videoFrameId = cameraManager.videoEl.requestVideoFrameCallback(onVideoFrame);
  }
  function stopFrames() {
    cancelAnimationFrame(frameId);
    if (videoFrameId !== null) cameraManager.videoEl.cancelVideoFrameCallback(videoFrameId);
    videoFrameId = null;
    freshFrame = false;
    nextDetection = 0;
  }

  async function activateHandTracking() {
    btnCam.disabled = true;
    statusText.textContent = 'Carregando Google HandLandmarker...';
    try {
      handLandmarker = await cameraManager.getHandLandmarker();
      if (!running) return;
      await cameraManager.startStream();
      if (!running) return;
      cameraReady = true;
      btnCam.textContent = 'Câmera Ativa';
      btnCalib.disabled = false;
      if (running) cameraManager.showPreview('Ato 04 · Novos sentidos');
      statusText.textContent = 'Pinça pronta! Alinhe os 3 objetos nos pódios correspondentes.';
    } catch (err) {
      statusText.textContent = `Erro na câmera: ${err.message}`;
      btnCam.disabled = false;
    }
  }

  btnCam.addEventListener('click', activateHandTracking);
  btnCalib.addEventListener('click', () => { neutralPalmSize = latestPalmSize; });
  window.addEventListener('keydown', (e) => {
    if (running && e.code === 'Space') neutralPalmSize = latestPalmSize;
  }, options);


  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const isPortrait = h > w;
    camera.aspect = w / h;
    // Keep the same random layout through rotation without moving held or solved pieces.
    const lift = isPortrait && w <= 860 ? Math.min(2.5, (h / w - 1) * 3) : 0;
    for (const obj of grabbables) {
      const data = obj.userData;
      data.spawnPos.y = data.baseHeight + lift;
      if (!data.lockedSlot && pinchState.grabbedObject !== obj && data.returnTime == null) {
        data.targetPos.y = data.spawnPos.y;
        if (!running) obj.position.y = data.spawnPos.y;
      }
    }
    const baseFov = THREE.MathUtils.radToDeg(2 * Math.atan(11 / (Math.max(0.55, camera.aspect) * 25)));
    camera.fov = isPortrait
      ? Math.max(46, THREE.MathUtils.radToDeg(2 * Math.atan(8.9 / (camera.aspect * 29))))
      : Math.max(40, baseFov);
    camera.position.z = isPortrait ? 29 : 25;
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  const clock = new THREE.Clock();
  function loop() {
    if (!running || destroyed) return;
    frameId = requestAnimationFrame(loop);

    const vid = cameraManager.videoEl;
    if (cameraReady && vid?.requestVideoFrameCallback && videoFrameId === null) {
      videoFrameId = vid.requestVideoFrameCallback(onVideoFrame);
    }
    const newFrame = videoFrameId === null ? vid?.currentTime !== lastVideoTime : freshFrame;
    const paused = opticalEngine.pauseHandProbe && opticalEngine.frameMonitor;
    if (!paused && !document.hidden && dragPointer === null && cameraReady && handLandmarker &&
        vid && vid.readyState >= 2 && newFrame && performance.now() >= nextDetection - 2) {
      freshFrame = false;
      lastVideoTime = vid.currentTime;
      const now = performance.now();
      nextDetection = Math.max(now - 6, nextDetection) + 1000 / 30;
      const res = handLandmarker.detectForVideo(vid, now);
      opticalEngine.recordHandTime?.(performance.now() - now);
      const lm2d = res.landmarks?.[0];
      const lmWorld = res.worldLandmarks?.[0];
      const side = res.handednesses?.[0]?.[0]?.categoryName || 'Right';
      if (lm2d && lmWorld) {
        lastHandSeen = now;
        drawOverlay(lm2d);
        updateFromHand(lm2d, lmWorld, side, now);
      } else {
        drawOverlay(null);
      }
    }

    if (!paused && dragPointer === null && pinchCursor.visible && performance.now() - lastHandSeen > 550) loseHand();
    const dt = Math.min(clock.getDelta(), 0.05);
    const alpha = 1 - Math.exp(-dt * 18);
    updateHelp(performance.now());
    puzzle.update(dt, pinchState.grabbedObject, pinchState.hoveredObject);

    if (pinchCursor.visible) {
      pinchCursor.position.lerp(pinchState.cursorTarget, alpha);
      cursorShadow.position.x = pinchCursor.position.x;
      cursorShadow.position.z = pinchCursor.position.z;
    }
    for (const obj of grabbables) {
      obj.position.lerp(obj.userData.targetPos, alpha);
      obj.quaternion.slerp(obj.userData.targetQuat, alpha);
    }

    renderer.render(scene, camera);
  }

  return {
    preview() {
      if (puzzleSeed !== telemetry.sessionSeed || stats.completedOnce) {
        round = puzzleSeed === telemetry.sessionSeed ? round + 1 : 0;
        puzzleSeed = telemetry.sessionSeed;
        puzzle.reset(telemetry.randomStream('slots:' + round));
        placementOrder = '';
        Object.assign(stats, { pinchCount: 0, minX: 1, maxX: -1, minY: 1, maxY: -1, alignedCount: 0, completedOnce: false });
        countEl.textContent = '0';
      }
      resize();
      renderer.render(scene, camera);
    },
    resume() {
      if (!running) {
        lastProgress = performance.now();
        running = true;
        resize();
        clock.getDelta();
        if (cameraManager.stream && !cameraReady) activateHandTracking();
        else if (cameraReady) cameraManager.showPreview('Ato 04 · Novos sentidos');
        loop();
      }
    },
    pause() {
      delete countEl.dataset.help;
      stopFrames();
      clearTimeout(completionTimer);
      loseHand();
      running = false;
      cameraReady = false;
      btnCam.disabled = false;
      btnCam.textContent = 'Ativar Câmera';
      btnCalib.disabled = true;
      cameraManager.hidePreview();
    },
    destroy() {
      stopFrames();
      clearTimeout(completionTimer);
      controls.abort();
      puzzle.dispose();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      loseHand();
      releaseStage();
      destroyed = true;
      running = false;
      window.removeEventListener('resize', resize);
    },
  };
}

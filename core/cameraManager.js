import { mobileAssets } from './mobileProfile.js';
// Camera tracking is optional. Don't block the first scene on its CDN.
const loadVision = () => import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');

class CameraManager extends EventTarget {
  constructor() {
    super();
    this.stream = null;
    this.streamVersion = 0;
    this.visionFileset = null;
    this.handLandmarker = null;
    this.faceLandmarker = null;
    this.videoEl = null;
    this.overlayEl = null;
    this.previewBox = null;
    this.ownerBadge = null;
  }

  bindDOM({ videoEl, overlayEl, previewBox, ownerBadge }) {
    this.videoEl = videoEl;
    this.overlayEl = overlayEl;
    this.previewBox = previewBox;
    this.ownerBadge = ownerBadge;

    this.dispatchEvent(new Event('change'));
  }

  async ensureVisionWasm() {
    if (!this.visionFileset) {
      const { FilesetResolver } = await loadVision();
      this.visionFileset = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
      );
    }
    return this.visionFileset;
  }

  async getHandLandmarker() {
    if (this.handLandmarker) return this.handLandmarker;
    const [{ HandLandmarker }, vision] = await Promise.all([loadVision(), this.ensureVisionWasm()]);
    const modelAssetPath = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
    const opts = {
      baseOptions: { modelAssetPath, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numHands: 1,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.25,
      minTrackingConfidence: 0.25,
    };
    try {
      this.handLandmarker = await HandLandmarker.createFromOptions(vision, opts);
    } catch {
      opts.baseOptions.delegate = 'CPU';
      this.handLandmarker = await HandLandmarker.createFromOptions(vision, opts);
    }
    return this.handLandmarker;
  }

  async getFaceLandmarker() {
    if (this.faceLandmarker) return this.faceLandmarker;
    const [{ FaceLandmarker }, vision] = await Promise.all([loadVision(), this.ensureVisionWasm()]);
    const modelAssetPath = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
    const opts = {
      baseOptions: { modelAssetPath, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numFaces: 1,
      outputFacialTransformationMatrixes: true,
      outputFaceBlendshapes: true,
      minFaceDetectionConfidence: 0.5,
      minFacePresenceConfidence: 0.35,
      minTrackingConfidence: 0.35,
    };
    try {
      this.faceLandmarker = await FaceLandmarker.createFromOptions(vision, opts);
    } catch {
      opts.baseOptions.delegate = 'CPU';
      this.faceLandmarker = await FaceLandmarker.createFromOptions(vision, opts);
    }
    return this.faceLandmarker;
  }

  async startStream(deviceId = null) {
    const current = this.stream?.getVideoTracks()[0];
    if (current?.readyState === 'live' && (!deviceId || deviceId === current.getSettings().deviceId)) return this.videoEl;
    const version = ++this.streamVersion;

    const videoConstraints = {
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: mobileAssets ? { ideal: 30, max: 30 } : { ideal: 60, min: 30 },
    };
    if (mobileAssets && !deviceId) videoConstraints.facingMode = { ideal: 'user' };
    if (deviceId) videoConstraints.deviceId = { exact: deviceId };

    let nextStream;
    try {
      nextStream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: false });
    } catch (error) {
      if (version !== this.streamVersion || error.name !== 'OverconstrainedError') throw error;
      delete videoConstraints.frameRate;
      nextStream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: false });
    }

    if (version !== this.streamVersion) {
      nextStream.getTracks().forEach(t => t.stop());
      throw new DOMException('Camera request cancelled', 'AbortError');
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = nextStream;
    nextStream.getVideoTracks()[0].addEventListener('ended', () => {
      if (this.stream === nextStream) this.stopStream();
    }, { once: true });
    this.videoEl.srcObject = nextStream;
    try {
      await this.videoEl.play();
      if (this.stream !== nextStream) throw new DOMException('Camera closed', 'AbortError');
    } catch (error) {
      if (this.stream === nextStream) this.stopStream();
      throw error;
    }
    this.dispatchEvent(new Event('change'));
    return this.videoEl;
  }

  stopStream() {
    this.streamVersion++;
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;
    if (this.videoEl) this.videoEl.srcObject = null;
    this.previewBox?.classList.remove('visible');
    this.dispatchEvent(new Event('change'));
  }

  showPreview(label = 'Captura Ativa') {
    if (this.ownerBadge) this.ownerBadge.textContent = label;
    if (this.previewBox && this.stream) this.previewBox.classList.add('visible');
  }

  hidePreview() {
    requestAnimationFrame(() => {
      const camStageActive =
        document.getElementById('sec-hand')?.classList.contains('is-running') ||
        document.getElementById('sec-face')?.classList.contains('is-running');
      if (!camStageActive) {
        this.stopStream();
        const ctx = this.overlayEl?.getContext('2d');
        if (ctx && this.overlayEl) ctx.clearRect(0, 0, this.overlayEl.width, this.overlayEl.height);
      }
    });
  }
}

export const cameraManager = new CameraManager();

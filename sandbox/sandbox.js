import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const DEFAULT_EXR_PATH = '../assets/sandbox/hero_env.exr';
const FALLBACK_HDR_PATH = '../assets/sandbox/hero_env.hdr';
const DEFAULT_FBX_PATH = '../assets/3D_Objects/female_mannequin.fbx';

const viewport = document.getElementById('viewport');
const hdrDot = document.getElementById('hdrDot');
const hdrStatusText = document.getElementById('hdrStatusText');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07090d);

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.05, 120);
camera.position.set(0, 0.92, 3.35);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewport.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 0.85, 0);

const pmrem = new THREE.PMREMGenerator(renderer);
pmrem.compileEquirectangularShader();

// ============================================================================
// 1. ESFERA CENTRAL DE INSPEÇÃO DE REFLEXO (EXR / HDRI)
// ============================================================================
const sphereMat = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  metalness: 1.0,
  roughness: 0.02,
  clearcoat: 0.25,
  clearcoatRoughness: 0.04,
  envMapIntensity: 1.0,
});

const centerSphere = new THREE.Mesh(
  new THREE.SphereGeometry(0.62, 96, 64),
  sphereMat
);
centerSphere.position.set(0, 0.85, 0);
centerSphere.castShadow = true;
centerSphere.receiveShadow = true;
scene.add(centerSphere);

// ============================================================================
// 2. ELEMENTOS AUXILIARES DE PALCO (OPCIONAIS VIA CHECKBOX)
// ============================================================================
const stagePropsGroup = new THREE.Group();
stagePropsGroup.visible = false;
scene.add(stagePropsGroup);

const bronzeCyl = new THREE.Mesh(
  new THREE.CylinderGeometry(0.28, 0.30, 1.75, 48),
  new THREE.MeshStandardMaterial({
    color: 0xb68b5c,
    metalness: 0.92,
    roughness: 0.22,
  })
);
bronzeCyl.position.set(-1.18, 0.875, -0.2);
bronzeCyl.castShadow = true;
bronzeCyl.receiveShadow = true;
stagePropsGroup.add(bronzeCyl);

const groundDisc = new THREE.Mesh(
  new THREE.CircleGeometry(4.5, 64),
  new THREE.MeshStandardMaterial({
    color: 0x0d1017,
    roughness: 0.88,
    metalness: 0.05,
  })
);
groundDisc.rotation.x = -Math.PI / 2;
groundDisc.receiveShadow = true;
stagePropsGroup.add(groundDisc);

// ============================================================================
// 3. LUZ CHAVE ÚNICA (COMPLEMENTA O EXR COM SOMBRA PRÓPRIA)
// ============================================================================
const keyLight = new THREE.DirectionalLight(0xfff6ea, 1.8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 20;
const dShadow = 2.6;
keyLight.shadow.camera.left = -dShadow;
keyLight.shadow.camera.right = dShadow;
keyLight.shadow.camera.top = dShadow;
keyLight.shadow.camera.bottom = -dShadow;
keyLight.shadow.bias = -0.0004;
scene.add(keyLight);

const lightState = { azimDeg: 38, elevDeg: 52 };
function updateKeyLightPosition() {
  const az = THREE.MathUtils.degToRad(lightState.azimDeg);
  const el = THREE.MathUtils.degToRad(lightState.elevDeg);
  const r = 6.5;
  keyLight.position.set(
    Math.cos(el) * Math.sin(az) * r,
    Math.sin(el) * r,
    Math.cos(el) * Math.cos(az) * r
  );
}
updateKeyLightPosition();

// ============================================================================
// 4. CARREGAMENTO DO EXR / HDRI
// ============================================================================
let currentEnvTex = null;
let showHdriBg = true;

function applyEnvironmentTexture(rawEquirectTex, label, isCustomHdri) {
  const envTarget = pmrem.fromEquirectangular(rawEquirectTex);
  if (currentEnvTex) currentEnvTex.dispose();
  currentEnvTex = envTarget.texture;

  scene.environment = currentEnvTex;
  scene.background = showHdriBg ? currentEnvTex : new THREE.Color(0x07090d);
  scene.environmentRotation.y = THREE.MathUtils.degToRad(Number(rngEnvRot.value));
  scene.backgroundRotation.y = scene.environmentRotation.y;
  scene.backgroundBlurriness = Number(rngBgBlur.value);
  scene.environmentIntensity = Number(rngEnvInt.value);

  rawEquirectTex.dispose();

  hdrDot.classList.toggle('is-ok', isCustomHdri);
  hdrStatusText.textContent = label;
}

function loadHdriFromUrl(url, displayName = 'hero_env.exr', onFailFallback = null) {
  const isExr = url.toLowerCase().includes('.exr') || displayName.toLowerCase().endsWith('.exr');
  const loader = isExr ? new EXRLoader() : new RGBELoader();

  hdrDot.classList.remove('is-ok');
  hdrStatusText.textContent = `CARREGANDO ${displayName}...`;

  loader.load(
    url,
    (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      applyEnvironmentTexture(tex, `EXR/HDR ATIVO · ${displayName}`, true);
    },
    undefined,
    () => {
      if (typeof onFailFallback === 'function') {
        onFailFallback();
        return;
      }
      const fallbackTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
      if (currentEnvTex) currentEnvTex.dispose();
      currentEnvTex = fallbackTarget.texture;
      scene.environment = currentEnvTex;
      scene.background = new THREE.Color(0x07090d);
      hdrDot.classList.remove('is-ok');
      hdrStatusText.textContent = 'AGUARDANDO assets/sandbox/hero_env.exr';
    }
  );
}

function loadDefaultStudioEnv(bustCache = false) {
  const suffix = bustCache ? `?t=${Date.now()}` : '';
  loadHdriFromUrl(`${DEFAULT_EXR_PATH}${suffix}`, 'assets/sandbox/hero_env.exr', () => {
    loadHdriFromUrl(`${FALLBACK_HDR_PATH}${suffix}`, 'assets/sandbox/hero_env.hdr');
  });
}

loadDefaultStudioEnv(false);

// ============================================================================
// 5. IMPORTAÇÃO DE MODELOS 3D (.GLB / .FBX) E GAUSSIAN SPLATS (.SPZ / .PLY)
// ============================================================================
let importedModelGroup = null;
let importedSplatMesh = null;

function mountNormalizedModel(object3D, name) {
  if (importedModelGroup) {
    scene.remove(importedModelGroup);
    importedModelGroup = null;
  }

  object3D.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      if (!child.material || (Array.isArray(child.material) && !child.material.length)) {
        child.material = new THREE.MeshStandardMaterial({
          color: 0x161922,
          roughness: 0.35,
          metalness: 0.25,
        });
      }
    }
  });

  const box = new THREE.Box3().setFromObject(object3D);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const normScale = 1.8 / maxDim;
  object3D.scale.multiplyScalar(normScale);

  const boxScaled = new THREE.Box3().setFromObject(object3D);
  const center = boxScaled.getCenter(new THREE.Vector3());
  object3D.position.set(-center.x, -boxScaled.min.y, -center.z);

  const wrapper = new THREE.Group();
  wrapper.name = name;
  wrapper.add(object3D);
  wrapper.scale.setScalar(Number(rngModelScale.value));

  scene.add(wrapper);
  importedModelGroup = wrapper;
  hdrStatusText.textContent = `MODELO CARREGADO · ${name}`;
}

function loadModelFromUrl(url, filename) {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.fbx')) {
    new FBXLoader().load(url, (fbx) => mountNormalizedModel(fbx, filename));
  } else {
    new GLTFLoader().load(url, (gltf) => mountNormalizedModel(gltf.scene, filename));
  }
}

async function loadGaussianSplatFromUrl(url, filename) {
  hdrStatusText.textContent = `CARREGANDO SPLAT · ${filename}...`;
  try {
    const { SplatMesh } = await import('https://esm.sh/@sparkjsdev/spark@0.1.8');
    if (importedSplatMesh) {
      scene.remove(importedSplatMesh);
      importedSplatMesh.dispose?.();
    }
    const splat = new SplatMesh({ url });
    splat.position.y = Number(rngSplatY.value);
    scene.add(splat);
    importedSplatMesh = splat;
    hdrStatusText.textContent = `SPLAT + EXR ATIVOS · ${filename}`;
  } catch (err) {
    console.error('[Sandbox Splat]', err);
    hdrStatusText.textContent = `ERRO AO CARREGAR SPLAT (${filename})`;
  }
}

function handleDroppedOrPickedFile(file) {
  if (!file) return;
  const name = file.name;
  const lower = name.toLowerCase();
  const blobUrl = URL.createObjectURL(file);

  if (lower.endsWith('.exr') || lower.endsWith('.hdr')) {
    loadHdriFromUrl(blobUrl, name);
  } else if (lower.endsWith('.glb') || lower.endsWith('.gltf') || lower.endsWith('.fbx')) {
    loadModelFromUrl(blobUrl, name);
  } else if (lower.endsWith('.spz') || lower.endsWith('.ply') || lower.endsWith('.splat')) {
    loadGaussianSplatFromUrl(blobUrl, name);
  }
}

// ============================================================================
// 6. CONTROLES DA INTERFACE
// ============================================================================
const fileInput = document.getElementById('fileInput');
const dropzone = document.getElementById('dropzone');

const chkCenterSphere = document.getElementById('chkCenterSphere');
const rngSphereRough = document.getElementById('rngSphereRough');
const rngSphereMetal = document.getElementById('rngSphereMetal');
const chkStageProps = document.getElementById('chkStageProps');

const presetChrome = document.getElementById('presetChrome');
const presetBronze = document.getElementById('presetBronze');
const presetObsidian = document.getElementById('presetObsidian');
const presetBtns = [presetChrome, presetBronze, presetObsidian];

const rngEnvInt = document.getElementById('rngEnvInt');
const rngEnvRot = document.getElementById('rngEnvRot');
const rngExposure = document.getElementById('rngExposure');
const rngBgBlur = document.getElementById('rngBgBlur');
const chkShowBg = document.getElementById('chkShowBg');
const chkAutoOrbit = document.getElementById('chkAutoOrbit');

const chkKeyLight = document.getElementById('chkKeyLight');
const rngKeyInt = document.getElementById('rngKeyInt');
const rngKeyAzim = document.getElementById('rngKeyAzim');
const rngKeyElev = document.getElementById('rngKeyElev');

const rngModelScale = document.getElementById('rngModelScale');
const rngSplatY = document.getElementById('rngSplatY');

function setActivePresetButton(activeBtn) {
  presetBtns.forEach((b) => b.classList.toggle('is-active', b === activeBtn));
}

function applySphereMaterial({ colorHex, metalness, roughness, clearcoat }, btnEl) {
  sphereMat.color.setHex(colorHex);
  sphereMat.metalness = metalness;
  sphereMat.roughness = roughness;
  sphereMat.clearcoat = clearcoat;

  rngSphereMetal.value = String(metalness);
  rngSphereRough.value = String(roughness);
  document.getElementById('valSphereMetal').textContent = metalness.toFixed(2);
  document.getElementById('valSphereRough').textContent = roughness.toFixed(2);
  setActivePresetButton(btnEl);
}

presetChrome.addEventListener('click', () => {
  applySphereMaterial({ colorHex: 0xffffff, metalness: 1.0, roughness: 0.02, clearcoat: 0.25 }, presetChrome);
});

presetBronze.addEventListener('click', () => {
  applySphereMaterial({ colorHex: 0xb68b5c, metalness: 0.94, roughness: 0.20, clearcoat: 0.15 }, presetBronze);
});

presetObsidian.addEventListener('click', () => {
  applySphereMaterial({ colorHex: 0x0d1017, metalness: 0.08, roughness: 0.14, clearcoat: 1.0 }, presetObsidian);
});

chkCenterSphere.addEventListener('change', () => {
  centerSphere.visible = chkCenterSphere.checked;
});

rngSphereRough.addEventListener('input', () => {
  const v = Number(rngSphereRough.value);
  sphereMat.roughness = v;
  document.getElementById('valSphereRough').textContent = v.toFixed(2);
  setActivePresetButton(null);
});

rngSphereMetal.addEventListener('input', () => {
  const v = Number(rngSphereMetal.value);
  sphereMat.metalness = v;
  document.getElementById('valSphereMetal').textContent = v.toFixed(2);
  setActivePresetButton(null);
});

chkStageProps.addEventListener('change', () => {
  stagePropsGroup.visible = chkStageProps.checked;
});

document.getElementById('btnPickHdri').addEventListener('click', () => {
  fileInput.accept = '.exr,.hdr';
  fileInput.click();
});
document.getElementById('btnReloadDefaultHdri').addEventListener('click', () => {
  loadDefaultStudioEnv(true);
});
document.getElementById('btnPickModel').addEventListener('click', () => {
  fileInput.accept = '.glb,.gltf,.fbx';
  fileInput.click();
});
document.getElementById('btnLoadMannequin').addEventListener('click', () => {
  loadModelFromUrl(DEFAULT_FBX_PATH, 'female_mannequin.fbx');
});
document.getElementById('btnPickSplat').addEventListener('click', () => {
  fileInput.accept = '.spz,.ply,.splat';
  fileInput.click();
});

fileInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) handleDroppedOrPickedFile(file);
  fileInput.value = '';
});

rngEnvInt.addEventListener('input', () => {
  const v = Number(rngEnvInt.value);
  scene.environmentIntensity = v;
  document.getElementById('valEnvInt').textContent = v.toFixed(2);
});

rngEnvRot.addEventListener('input', () => {
  const deg = Number(rngEnvRot.value);
  const rad = THREE.MathUtils.degToRad(deg);
  scene.environmentRotation.y = rad;
  scene.backgroundRotation.y = rad;
  document.getElementById('valEnvRot').textContent = `${deg}°`;
});

rngExposure.addEventListener('input', () => {
  const v = Number(rngExposure.value);
  renderer.toneMappingExposure = v;
  document.getElementById('valExposure').textContent = v.toFixed(2);
});

rngBgBlur.addEventListener('input', () => {
  const v = Number(rngBgBlur.value);
  scene.backgroundBlurriness = v;
  document.getElementById('valBgBlur').textContent = v.toFixed(2);
});

chkShowBg.addEventListener('change', () => {
  showHdriBg = chkShowBg.checked;
  scene.background = showHdriBg && currentEnvTex ? currentEnvTex : new THREE.Color(0x07090d);
});

chkAutoOrbit.addEventListener('change', () => {
  controls.autoRotate = chkAutoOrbit.checked;
  controls.autoRotateSpeed = 1.6;
});

chkKeyLight.addEventListener('change', () => {
  keyLight.visible = chkKeyLight.checked;
});

rngKeyInt.addEventListener('input', () => {
  const v = Number(rngKeyInt.value);
  keyLight.intensity = v;
  document.getElementById('valKeyInt').textContent = v.toFixed(2);
});

rngKeyAzim.addEventListener('input', () => {
  lightState.azimDeg = Number(rngKeyAzim.value);
  updateKeyLightPosition();
  document.getElementById('valKeyAzim').textContent = `${lightState.azimDeg}°`;
});

rngKeyElev.addEventListener('input', () => {
  lightState.elevDeg = Number(rngKeyElev.value);
  updateKeyLightPosition();
  document.getElementById('valKeyElev').textContent = `${lightState.elevDeg}°`;
});

rngModelScale.addEventListener('input', () => {
  const v = Number(rngModelScale.value);
  if (importedModelGroup) importedModelGroup.scale.setScalar(v);
  document.getElementById('valModelScale').textContent = `${v.toFixed(2)}x`;
});

rngSplatY.addEventListener('input', () => {
  const v = Number(rngSplatY.value);
  if (importedSplatMesh) importedSplatMesh.position.y = v;
  document.getElementById('valSplatY').textContent = v.toFixed(2);
});

document.getElementById('btnCopyConfig').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const snippet = [
    `scene.environmentIntensity = ${Number(rngEnvInt.value).toFixed(2)};`,
    `scene.environmentRotation.y = THREE.MathUtils.degToRad(${rngEnvRot.value});`,
    `renderer.toneMappingExposure = ${Number(rngExposure.value).toFixed(2)};`,
    `keyLight.intensity = ${chkKeyLight.checked ? Number(rngKeyInt.value).toFixed(2) : 0};`,
    `keyLight.position.set(${keyLight.position.x.toFixed(2)}, ${keyLight.position.y.toFixed(2)}, ${keyLight.position.z.toFixed(2)});`,
  ].join('\n');

  try {
    await navigator.clipboard.writeText(snippet);
    btn.textContent = 'Copiado!';
    setTimeout(() => { btn.textContent = 'Copiar Valores JS'; }, 1600);
  } catch {
    console.log(snippet);
  }
});

window.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropzone.classList.add('is-active');
});
window.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) dropzone.classList.remove('is-active');
});
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dropzone.classList.remove('is-active');
  const file = e.dataTransfer?.files?.[0];
  if (file) handleDroppedOrPickedFile(file);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
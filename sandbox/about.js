import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gsap } from 'gsap';
import { syncMasterGridVars } from '../design-system/tokens.js';
import { createCircleCTA } from '../design-system/components.js';
import { i18n } from '../i18n/index.js';
import { LOCALES } from '../i18n/locales.js';
import { eventBus } from '../core/eventBus.js';
import { initUIAudio, playSliderHoverSound, playSliderClickSound, playTransitionSound } from '../ui/uiAudio.js';
import { initCursorController } from '../ui/cursorController.js';
import { createGlobalTopbar } from '../ui/globalTopbar.js';
import { mountCurvedScrollbar } from '../ui/curvedScrollbar.js';
import {
  OJO_STUDIO_INFO,
  renderClientCellsHTML,
  renderInstitutionalFooterHTML,
  bindInstitutionalFooter,
} from '../pages/institutionalPages.js';

syncMasterGridVars();
window.addEventListener('resize', syncMasterGridVars);

initUIAudio({ eventBus });
initCursorController();

const sandboxRouter = {
  current: { name: 'about', path: '/about', params: {} },
  resolveHref(targetPath = '/') {
    return targetPath;
  },
  navigate(targetPath = '/') {
    playSliderClickSound();
    if (targetPath === '/about') {
      goToStop(0);
      return;
    }
    window.location.href = targetPath;
  },
};

const headerSlot = document.getElementById('global-header-slot');
const globalTopbar = createGlobalTopbar({ router: sandboxRouter, i18n, eventBus });
globalTopbar.setTheme('dark');
globalTopbar.setActiveRoute('about');
headerSlot.appendChild(globalTopbar.el);

/**
 * MODELOS 3D DOS PRÊMIOS NO FUNDO ATRÁS DO TEXTO:
 * Aceita tanto .fbx quanto .glb e normaliza automaticamente centro e escala.
 */
const AWARD_3D_SLOTS = {
  'red-dot-siemens': {
    modelUrl: './assets/3D_Objects/reddot.fbx',
    targetSize: 4.0,
    offset: [0, 0.05, -2.5],
    tintColor: 0xb91c26,
    emissiveColor: 0x3b070b,
    rotYOffset: 0,
  },
  'red-dot-bmw': {
    modelUrl: './assets/3D_Objects/reddot.fbx',
    targetSize: 4.0,
    offset: [0, 0.05, -2.5],
    tintColor: 0xb91c26,
    emissiveColor: 0x3b070b,
    rotYOffset: 0.18,
  },
  'webby-devenir': {
    modelUrl: null,
    targetSize: 2.6,
    offset: [0, 0.05, -2.5],
    tintColor: 0xc9b6e4,
    emissiveColor: 0x1e1633,
    rotYOffset: 0,
  },
  'w3-devenir': {
    modelUrl: null,
    targetSize: 2.6,
    offset: [0, 0.05, -2.5],
    tintColor: 0x9fd3c7,
    emissiveColor: 0x102824,
    rotYOffset: 0,
  },
};

const STATION_SPACING = 16;
const CAMERA_START_Z = 10;

const STATIONS = [
  {
    id: 'intro',
    num: '01',
    awardSlot: null,
    navLabel: { 'pt-BR': '01 · ESTÚDIO', en: '01 · STUDIO' },
    kicker: { 'pt-BR': 'OJO STUDIO · DESIGN & DIREÇÃO CRIATIVA', en: 'OJO STUDIO · DESIGN & CREATIVE DIRECTION' },
    title: { 'pt-BR': 'Marcas para um mundo que se move.', en: 'Brands for a world in motion.' },
    meta: { 'pt-BR': 'EXPERIÊNCIAS · MOTION & CGI · WEB · BRANDING', en: 'EXPERIENCES · MOTION & CGI · WEB · BRANDING' },
    subtitle: {
      tag: { 'pt-BR': 'QUEM SOMOS', en: 'WHO WE ARE' },
      text: {
        'pt-BR': 'A OJO é um estúdio de design e direção criativa. Criamos experiências que respondem ao público, filmes que dão vida a produtos, sites que convidam à exploração e marcas que se adaptam do espaço físico à tela.',
        en: 'OJO is a design and creative direction studio. We create experiences that respond to audiences, films that bring products to life, websites worth exploring, and brands that adapt from physical spaces to screens.',
      },
      credit: {
        'pt-BR': 'Role ou use o arco à direita para avançar pelos prêmios e frentes.',
        en: 'Scroll or use the right arc to step through awards and practices.',
      },
    },
  },
  {
    id: 'award-siemens',
    num: '02',
    awardSlot: 'red-dot-siemens',
    navLabel: { 'pt-BR': '02 · RED DOT 26', en: '02 · RED DOT 26' },
    kicker: { 'pt-BR': 'RECONHECIMENTO · RED DOT AWARD 2026', en: 'RECOGNITION · RED DOT AWARD 2026' },
    title: { 'pt-BR': 'Siemens Experience Room', en: 'Siemens Experience Room' },
    meta: { 'pt-BR': 'ZUG · ESPAÇO IMERSIVO GUIADO POR VOZ E IA', en: 'ZUG · VOICE & AI-DRIVEN IMMERSIVE SPACE' },
    subtitle: {
      tag: { 'pt-BR': 'RED DOT AWARD · 2026', en: 'RED DOT AWARD · 2026' },
      text: {
        'pt-BR': 'Ambiente imersivo e adaptativo em Zug onde a voz e as escolhas do visitante transformam o espaço e revelam o portfólio tecnológico da Siemens.',
        en: 'Adaptive, voice- and AI-driven immersive brand space in Zug where visitor choices shape the room and reveal Siemens’ technology portfolio.',
      },
      credit: {
        'pt-BR': 'Siemens · Merkle DACH · Participação criativa de Fred Breslau',
        en: 'Siemens · Merkle DACH · Creative contribution by Fred Breslau',
      },
      link: { label: { 'pt-BR': 'Ver projeto', en: 'See project' }, href: '/work/siemens-experience-room' },
    },
  },
  {
    id: 'award-bmw',
    num: '03',
    awardSlot: 'red-dot-bmw',
    navLabel: { 'pt-BR': '03 · RED DOT BMW', en: '03 · RED DOT BMW' },
    kicker: { 'pt-BR': 'RECONHECIMENTO · RED DOT AWARD', en: 'RECOGNITION · RED DOT AWARD' },
    title: { 'pt-BR': 'BMW Global Brand Identity', en: 'BMW Global Brand Identity' },
    meta: { 'pt-BR': 'SISTEMA VISUAL GLOBAL · BMW · BMW M · BMW I', en: 'GLOBAL VISUAL SYSTEM · BMW · BMW M · BMW I' },
    subtitle: {
      tag: { 'pt-BR': 'RED DOT AWARD · IDENTIDADE GLOBAL', en: 'RED DOT AWARD · GLOBAL IDENTITY' },
      text: {
        'pt-BR': 'Redesenho do sistema visual global unificando BMW, BMW M e BMW i com diretrizes claras de abertura e legibilidade entre meios digitais e físicos.',
        en: 'Global visual identity redesign unifying BMW, BMW M, and BMW i with clear principles for openness and legibility across digital and physical media.',
      },
      credit: {
        'pt-BR': 'BMW Group · Participação de Fred Breslau no redesenho global',
        en: 'BMW Group · Contribution by Fred Breslau to the global redesign',
      },
      link: { label: { 'pt-BR': 'Ver projeto', en: 'See project' }, href: '/work/bmw-brand-identity' },
    },
  },
  {
    id: 'award-webby',
    num: '04',
    awardSlot: 'webby-devenir',
    navLabel: { 'pt-BR': '04 · WEBBY AWARD', en: '04 · WEBBY AWARD' },
    kicker: { 'pt-BR': 'THE WEBBY AWARDS · PEOPLE’S VOICE WINNER', en: 'THE WEBBY AWARDS · PEOPLE’S VOICE WINNER' },
    title: { 'pt-BR': 'Devenir', en: 'Devenir' },
    meta: { 'pt-BR': 'INTERFACE CÉREBRO-COMPUTADOR (EEG) · 2023', en: 'BRAIN-COMPUTER INTERFACE (EEG) · 2023' },
    subtitle: {
      tag: { 'pt-BR': 'THE WEBBY AWARDS · 2023', en: 'THE WEBBY AWARDS · 2023' },
      text: {
        'pt-BR': 'Instalação interativa em que sinais mentais captados por um headset EEG transformam uma paisagem digital e sonora em tempo real.',
        en: 'Interactive installation where neural signals captured by an EEG headset transform a digital and sonic landscape in real time.',
      },
      credit: {
        'pt-BR': 'Merkle Switzerland AG / Merkle DACH · Direção criativa / equipe de Fred Breslau',
        en: 'Merkle Switzerland AG / Merkle DACH · Creative direction / team including Fred Breslau',
      },
      link: { label: { 'pt-BR': 'Ver projeto', en: 'See project' }, href: '/work/devenir' },
    },
  },
  {
    id: 'award-w3',
    num: '05',
    awardSlot: 'w3-devenir',
    navLabel: { 'pt-BR': '05 · W3 BEST IN SHOW', en: '05 · W3 BEST IN SHOW' },
    kicker: { 'pt-BR': 'W3 AWARDS · BEST IN SHOW', en: 'W3 AWARDS · BEST IN SHOW' },
    title: { 'pt-BR': 'Devenir · Best in Show', en: 'Devenir · Best in Show' },
    meta: { 'pt-BR': 'DISTINÇÃO MÁXIMA EM TECNOLOGIAS EMERGENTES · 2023', en: 'TOP HONOR IN EMERGING TECHNOLOGIES · 2023' },
    subtitle: {
      tag: { 'pt-BR': 'W3 AWARDS · BEST IN SHOW · 2023', en: 'W3 AWARDS · BEST IN SHOW · 2023' },
      text: {
        'pt-BR': 'Reconhecimento máximo na categoria de tecnologias emergentes pela instalação interativa Devenir — A Forma Mais Pura de Interação.',
        en: 'Highest Best in Show distinction in emerging technologies for the interactive installation Devenir — The Purest Form of Interaction.',
      },
      credit: {
        'pt-BR': 'Merkle Switzerland AG / Merkle DACH · Direção criativa / equipe de Fred Breslau',
        en: 'Merkle Switzerland AG / Merkle DACH · Creative direction / team including Fred Breslau',
      },
      link: { label: { 'pt-BR': 'Ver projeto', en: 'See project' }, href: '/work/devenir' },
    },
  },
  {
    id: 'pillar-experiential',
    num: '06',
    awardSlot: null,
    navLabel: { 'pt-BR': '06 · IMERSIVAS', en: '06 · IMMERSIVE' },
    kicker: { 'pt-BR': 'FRENTE 01 · EXPERIÊNCIAS IMERSIVAS', en: 'PRACTICE 01 · IMMERSIVE EXPERIENCES' },
    title: { 'pt-BR': 'O público participa e a experiência responde.', en: 'The audience takes part, and the experience responds.' },
    meta: { 'pt-BR': 'ESPAÇOS FÍSICOS · INSTALAÇÕES · WEB INTERATIVA', en: 'PHYSICAL SPACES · INSTALLATIONS · INTERACTIVE WEB' },
    subtitle: {
      tag: { 'pt-BR': '01 · EXPERIÊNCIAS IMERSIVAS', en: '01 · IMMERSIVE EXPERIENCES' },
      text: {
        'pt-BR': 'Instalações, ativações e experiências digitais em que o público participa e o ambiente responde.',
        en: 'Installations, activations, and digital experiences where the audience takes part and the environment responds.',
      },
      link: { label: { 'pt-BR': 'Ver Experiências Imersivas', en: 'See Immersive Experiences' }, href: '/experiential' },
    },
  },
  {
    id: 'pillar-cgi',
    num: '07',
    awardSlot: null,
    navLabel: { 'pt-BR': '07 · MOTION & CGI', en: '07 · MOTION & CGI' },
    kicker: { 'pt-BR': 'FRENTE 02 · MOTION & CGI', en: 'PRACTICE 02 · MOTION & CGI' },
    title: { 'pt-BR': 'Damos movimento a produtos, histórias e marcas.', en: 'We bring products, stories, and brands into motion.' },
    meta: { 'pt-BR': 'DIREÇÃO DE ARTE · ANIMAÇÃO 3D · FILMES', en: 'ART DIRECTION · 3D ANIMATION · FILMS' },
    subtitle: {
      tag: { 'pt-BR': '02 · MOTION & CGI', en: '02 · MOTION & CGI' },
      text: {
        'pt-BR': 'Direção de arte, animação e filmes para lançar produtos, explicar ideias e dar movimento a uma marca.',
        en: 'Art direction, animation, and films that launch products, explain ideas, and bring brands into motion.',
      },
      link: { label: { 'pt-BR': 'Ver Motion & CGI', en: 'See Motion & CGI' }, href: '/cgi' },
    },
  },
  {
    id: 'pillar-web',
    num: '08',
    awardSlot: null,
    navLabel: { 'pt-BR': '08 · WEB', en: '08 · WEB' },
    kicker: { 'pt-BR': 'FRENTE 03 · WEB', en: 'PRACTICE 03 · WEB' },
    title: { 'pt-BR': 'Criamos sites que convidam à exploração.', en: 'We create websites worth exploring.' },
    meta: { 'pt-BR': 'SITES DE MARCA · LANDING PAGES · 3D NO NAVEGADOR', en: 'BRAND SITES · LANDING PAGES · IN-BROWSER 3D' },
    subtitle: {
      tag: { 'pt-BR': '03 · WEB', en: '03 · WEB' },
      text: {
        'pt-BR': 'Websites, landing pages e experiências 3D no navegador que combinam clareza de navegação com identidade própria.',
        en: 'Websites, landing pages, and in-browser 3D experiences that pair clear navigation with a distinctive identity.',
      },
      link: { label: { 'pt-BR': 'Ver Web', en: 'See Web' }, href: '/digital-products' },
    },
  },
  {
    id: 'pillar-branding',
    num: '09',
    awardSlot: null,
    navLabel: { 'pt-BR': '09 · BRANDING', en: '09 · BRANDING' },
    kicker: { 'pt-BR': 'FRENTE 04 · BRANDING', en: 'PRACTICE 04 · BRANDING' },
    title: { 'pt-BR': 'Criamos marcas que se adaptam e continuam reconhecíveis.', en: 'We create brands that adapt and stay recognizable.' },
    meta: { 'pt-BR': 'ESTRATÉGIA · IDENTIDADES DINÂMICAS · SISTEMAS', en: 'STRATEGY · DYNAMIC IDENTITIES · SYSTEMS' },
    subtitle: {
      tag: { 'pt-BR': '04 · BRANDING', en: '04 · BRANDING' },
      text: {
        'pt-BR': 'Estratégia e identidades dinâmicas. Definimos o que torna a marca reconhecível e como ela muda de ritmo, comportamento e expressão em diferentes contextos.',
        en: 'Strategy and dynamic identities. We define what makes a brand recognizable and how its rhythm, behavior, and expression adapt across contexts.',
      },
      link: { label: { 'pt-BR': 'Ver Branding', en: 'See Branding' }, href: '/branding' },
    },
  },
  {
    id: 'method',
    num: '10',
    awardSlot: null,
    navLabel: { 'pt-BR': '10 · MÉTODO', en: '10 · METHOD' },
    kicker: { 'pt-BR': 'COMO TRABALHAMOS', en: 'HOW WE WORK' },
    title: { 'pt-BR': 'Testamos cedo a linguagem visual e o comportamento.', en: 'We test visual language and behavior early.' },
    meta: { 'pt-BR': 'OBJETIVO · PROTÓTIPO · PRODUÇÃO · CONTEXTO REAL', en: 'GOAL · PROTOTYPE · PRODUCTION · REAL CONTEXT' },
    subtitle: {
      tag: { 'pt-BR': 'COMO TRABALHAMOS', en: 'HOW WE WORK' },
      text: {
        'pt-BR': 'Começamos pelo objetivo do projeto e pela percepção que a marca precisa construir. Testamos cedo a linguagem visual e, quando há interação, o comportamento da experiência. Depois produzimos e preparamos a entrega para o contexto em que ela vai funcionar.',
        en: 'We start with the project’s goal and how the brand needs to be perceived. We test the visual language early, including how the experience behaves if it’s interactive. Then we produce and prepare the work for the context it will live in.',
      },
      credit: {
        'pt-BR': 'Role mais uma vez para subir o painel de clientes e contato ↑',
        en: 'Scroll once more to raise the clients & contact panel ↑',
      },
    },
  },
];

LOCALES['pt-BR'].aboutZ = {};
LOCALES.en.aboutZ = {};
STATIONS.forEach((st, idx) => {
  const key = `s${String(idx + 1).padStart(2, '0')}`;
  LOCALES['pt-BR'].aboutZ[key] = { hoverLabel: st.navLabel['pt-BR'], title: st.title['pt-BR'] };
  LOCALES.en.aboutZ[key] = { hoverLabel: st.navLabel.en, title: st.title.en };
});
LOCALES['pt-BR'].aboutZ.s11 = { hoverLabel: '11 · CLIENTES', title: 'Clientes' };
LOCALES.en.aboutZ.s11 = { hoverLabel: '11 · CLIENTS', title: 'Clients' };

const SCROLLBAR_CHAPTERS = [
  ...STATIONS.map((st, idx) => ({
    index: idx,
    num: st.num,
    id: st.id,
    i18nPrefix: `aboutZ.s${String(idx + 1).padStart(2, '0')}`,
  })),
  {
    index: STATIONS.length,
    num: '11',
    id: 'clients-sheet',
    i18nPrefix: 'aboutZ.s11',
  },
];

const SHEET_STOP_INDEX = STATIONS.length;
const MAX_STOP_INDEX = SHEET_STOP_INDEX;

function resolveLangKey() {
  const raw = String(i18n?.lang || i18n?.locale || 'pt-BR').toLowerCase();
  return raw.startsWith('pt') ? 'pt-BR' : 'en';
}

// ============================================================================
// 1. CENA THREE.JS + POST-PROCESSING ÓPTICO + MODELO 3D RED DOT
// ============================================================================
const canvas = document.getElementById('about-z-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x080a0f);
scene.fog = new THREE.FogExp2(0x080a0f, 0.019);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 180);
camera.position.set(0, 0, CAMERA_START_Z);

const ambientLight = new THREE.AmbientLight(0xdbe4f5, 0.85);
scene.add(ambientLight);

const keyLight = new THREE.DirectionalLight(0xfff1e0, 2.8);
keyLight.position.set(4.5, 6.5, 7);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.8);
rimLight.position.set(-5.5, -2.5, 4.5);
scene.add(rimLight);

// Luz dedicada que acende quando a câmera chega nas estações do Red Dot
const awardAccentLight = new THREE.PointLight(0xff4d5a, 0, 14, 1.5);
scene.add(awardAccentLight);

const corridorGroup = new THREE.Group();
scene.add(corridorGroup);

const ringGeo = new THREE.RingGeometry(4.4, 4.43, 72);
const ringMat = new THREE.MeshBasicMaterial({
  color: 0xf3f0ea,
  transparent: true,
  opacity: 0.055,
  side: THREE.DoubleSide,
});

for (let z = 6; z >= -165; z -= 8) {
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.z = z;
  corridorGroup.add(ring);
}

const particleCount = 460;
const pPositions = new Float32Array(particleCount * 3);
for (let i = 0; i < particleCount; i++) {
  const angle = Math.random() * Math.PI * 2;
  const radius = 2.5 + Math.random() * 8.5;
  pPositions[i * 3] = Math.cos(angle) * radius;
  pPositions[i * 3 + 1] = Math.sin(angle) * radius;
  pPositions[i * 3 + 2] = 12 - Math.random() * 178;
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
const pMat = new THREE.PointsMaterial({
  color: 0xd6b48c,
  size: 0.055,
  transparent: true,
  opacity: 0.42,
});
scene.add(new THREE.Points(pGeo, pMat));

// ============================================================================
// LOADER NORMALIZADO PARA FBX E GLB (CENTRALIZA, AJUSTA ESCALA E MATERIAIS)
// ============================================================================
const fbxLoader = new FBXLoader();
const gltfLoader = new GLTFLoader();
const rawModelCache = new Map();

function fetchRawModel(url) {
  if (rawModelCache.has(url)) return rawModelCache.get(url);

  const isFbx = url.toLowerCase().endsWith('.fbx');
  const promise = new Promise((resolve, reject) => {
    if (isFbx) {
      fbxLoader.load(url, resolve, undefined, reject);
    } else {
      gltfLoader.load(url, (gltf) => resolve(gltf.scene), undefined, reject);
    }
  });

  rawModelCache.set(url, promise);
  return promise;
}

function buildNormalizedAwardObject(rawTemplate, spec) {
  const cloned = rawTemplate.clone(true);

  const customMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(spec.tintColor ?? 0xb91c26),
    emissive: new THREE.Color(spec.emissiveColor ?? 0x2a0508),
    emissiveIntensity: 0.55,
    metalness: 0.34,
    roughness: 0.24,
    clearcoat: 0.85,
    clearcoatRoughness: 0.18,
  });

  cloned.traverse((child) => {
    if (!child.isMesh) return;
    if (child.geometry && !child.geometry.attributes.normal) {
      child.geometry.computeVertexNormals();
    }
    child.material = customMat;
  });

  // Centraliza o pivô no centro geométrico e normaliza a maior dimensão para targetSize
  cloned.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(cloned);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);

  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scaleFactor = (spec.targetSize || 3.8) / maxDim;

  const pivotGroup = new THREE.Group();
  cloned.position.set(-center.x * scaleFactor, -center.y * scaleFactor, -center.z * scaleFactor);
  cloned.scale.setScalar(scaleFactor);
  pivotGroup.add(cloned);

  return { pivotGroup, material: customMat };
}

function createProceduralFallbackAward(spec) {
  const group = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: spec.tintColor ?? 0xc9b6e4,
    emissive: new THREE.Color(spec.emissiveColor ?? 0x1a122b),
    emissiveIntensity: 0.35,
    metalness: 0.22,
    roughness: 0.18,
    transmission: 0.52,
    thickness: 0.9,
    clearcoat: 1.0,
  });

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 1), mat);
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(1.35, 0.018, 16, 84),
    new THREE.MeshStandardMaterial({ color: spec.tintColor ?? 0xd6b48c, metalness: 0.8, roughness: 0.25 })
  );
  halo.rotation.x = Math.PI * 0.36;
  group.add(core, halo);
  return { pivotGroup: group, material: mat };
}

const awardMeshes = [];

STATIONS.forEach((st, idx) => {
  if (!st.awardSlot) return;
  const spec = AWARD_3D_SLOTS[st.awardSlot];
  if (!spec) return;

  const stationZ = -idx * STATION_SPACING;
  const [ox, oy, oz] = spec.offset || [0, 0, -2.5];

  const holder = new THREE.Group();
  holder.position.set(ox, oy, stationZ + oz);
  holder.rotation.y = spec.rotYOffset || 0;
  scene.add(holder);

  const entry = {
    holder,
    stationZ,
    baseY: oy,
    baseRotY: spec.rotYOffset || 0,
    phase: idx * 1.15,
    material: null,
    isRedDot: st.awardSlot.startsWith('red-dot'),
  };
  awardMeshes.push(entry);

  if (spec.modelUrl) {
    fetchRawModel(spec.modelUrl)
      .then((rawTemplate) => {
        const { pivotGroup, material } = buildNormalizedAwardObject(rawTemplate, spec);
        holder.add(pivotGroup);
        entry.material = material;
      })
      .catch((err) => {
        console.warn('[Sandbox About] Fallback 3D ativado para:', spec.modelUrl, err);
        const { pivotGroup, material } = createProceduralFallbackAward(spec);
        holder.add(pivotGroup);
        entry.material = material;
      });
  } else {
    const { pivotGroup, material } = createProceduralFallbackAward(spec);
    holder.add(pivotGroup);
    entry.material = material;
  }
});

// Post-processing óptico (Barrel Distortion + Aberração Cromática)
const dprInit = Math.min(window.devicePixelRatio, 2);
const renderTarget = new THREE.WebGLRenderTarget(
  Math.floor(window.innerWidth * dprInit),
  Math.floor(window.innerHeight * dprInit),
  { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }
);

const postScene = new THREE.Scene();
const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const postMaterial = new THREE.ShaderMaterial({
  uniforms: {
    tDiffuse: { value: renderTarget.texture },
    uTime: { value: 0 },
    uDistortion: { value: 0.12 },
    uChromatic: { value: 0.004 },
    uPointer: { value: new THREE.Vector2(0, 0) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uDistortion;
    uniform float uChromatic;
    uniform vec2 uPointer;
    varying vec2 vUv;

    vec2 barrelDistort(vec2 uv, float k) {
      vec2 centered = uv - 0.5;
      float r2 = dot(centered, centered);
      return 0.5 + centered * (1.0 + k * r2);
    }

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float radial = dot(centered, centered);

      vec2 uvR = barrelDistort(vUv, uDistortion + uChromatic * 14.0) + uPointer * 0.004;
      vec2 uvG = barrelDistort(vUv, uDistortion) + uPointer * 0.002;
      vec2 uvB = barrelDistort(vUv, uDistortion - uChromatic * 14.0);

      float r = texture2D(tDiffuse, clamp(uvR, 0.001, 0.999)).r;
      float g = texture2D(tDiffuse, clamp(uvG, 0.001, 0.999)).g;
      float b = texture2D(tDiffuse, clamp(uvB, 0.001, 0.999)).b;

      vec3 col = vec3(r, g, b);
      float grain = (hash12(vUv * vec2(1280.0, 720.0) + fract(uTime * 17.0)) - 0.5) * 0.026;
      col += grain * (0.4 + radial);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMaterial));

// ============================================================================
// 2. DOM DE TÍTULOS NO EIXO Z, LEGENDAS LATERAIS E CARTÃO OFICIAL FINAL
// ============================================================================
const zStageEl = document.getElementById('azZStage');
const subtitleDockEl = document.getElementById('azSubtitleDock');
const scrollbarHostEl = document.getElementById('azScrollbarHost');
const sheetOverlayEl = document.getElementById('azSheetOverlay');
const sheetInnerEl = document.getElementById('azSheetInner');
const scrollCueEl = document.getElementById('azScrollCue');
const opticsSlider = document.getElementById('azOpticsSlider');

let zNodeEls = [];
let subtitleCardEls = [];

function renderDOMLayers() {
  const lang = resolveLangKey();
  const isPt = lang === 'pt-BR';

  zStageEl.innerHTML = STATIONS.map(
    (st, i) => `
      <article class="az-z-node" data-station-idx="${i}">
        <span class="az-z-kicker">${st.kicker[lang]}</span>
        <h2 class="az-z-title">${st.title[lang]}</h2>
        <span class="az-z-meta">${st.meta[lang]}</span>
      </article>
    `
  ).join('');

  subtitleDockEl.innerHTML = STATIONS.map((st, i) => {
    const sub = st.subtitle;
    const creditHtml = sub.credit ? `<p class="az-sub-credit">${sub.credit[lang]}</p>` : '';
    const linkHtml = sub.link
      ? `<a href="${sub.link.href}" class="az-sub-link">${sub.link.label[lang]} ↗</a>`
      : '';
    return `
      <div class="az-subtitle-card" data-sub-idx="${i}">
        <span class="az-sub-tag">${sub.tag[lang]}</span>
        <p class="az-sub-text">${sub.text[lang]}</p>
        ${creditHtml}
        ${linkHtml}
      </div>
    `;
  }).join('');

  sheetInnerEl.innerHTML = `
    <div class="az-sheet-top-bar">
      <span class="ds-body-mono inst-kicker">${i18n.t('about.clientsTitle')}</span>
      <button type="button" class="ds-btn-pill" id="btnBackToTunnel">
        ${isPt ? '↑ Voltar ao espaço 3D' : '↑ Back to 3D space'}
      </button>
    </div>

    <section class="inst-block inst-clients-section" style="margin-top:0;">
      <div class="inst-clients-grid">
        ${renderClientCellsHTML(OJO_STUDIO_INFO.selectedClients)}
      </div>
    </section>

    <div class="inst-bottom-ctas" id="azSheetBottomCtas"></div>

    ${renderInstitutionalFooterHTML(i18n, sandboxRouter)}
  `;

  const ctasHost = sheetInnerEl.querySelector('#azSheetBottomCtas');
  ctasHost?.append(
    createCircleCTA({
      label: i18n.t('about.workCta'),
      onClick: () => sandboxRouter.navigate('/work'),
    }),
    createCircleCTA({
      label: i18n.t('about.contactCta'),
      onClick: () => sandboxRouter.navigate('/contact'),
    })
  );

  bindInstitutionalFooter(sheetInnerEl, sandboxRouter);

  sheetInnerEl.querySelectorAll('[data-ft-top]').forEach((topBtn) => {
    topBtn.addEventListener('click', (e) => {
      if (sheetOverlayEl.scrollTop <= 24) {
        e.stopImmediatePropagation();
        goToStop(0);
      }
    });
  });

  document.getElementById('btnBackToTunnel')?.addEventListener('click', () => {
    playSliderClickSound();
    sheetOverlayEl.scrollTo({ top: 0, behavior: 'smooth' });
    goToStop(SHEET_STOP_INDEX - 1);
  });

  zNodeEls = Array.from(zStageEl.querySelectorAll('.az-z-node'));
  subtitleCardEls = Array.from(subtitleDockEl.querySelectorAll('.az-subtitle-card'));
  scrollCueEl.textContent = isPt ? 'ROLE PARA AVANÇAR ↓' : 'SCROLL TO MOVE FORWARD ↓';
}

renderDOMLayers();
i18n.onChange(() => renderDOMLayers());

// ============================================================================
// 3. CONTROLE DE SNAP COM RESISTÊNCIA ELÁSTICA + CURVED SCROLLBAR OFICIAL
// ============================================================================
function slingshotSnapEase(t) {
  const t0 = 0.24;
  const p = 3.6;
  const k = (p * t0) / (2 * (1 - t0));
  const y0 = k / (1 + k);
  if (t <= t0) {
    const u = t / t0;
    return y0 * u * u;
  }
  const u = (t - t0) / (1 - t0);
  return 1 - (1 - y0) * Math.pow(1 - u, p);
}

const DETENT_CFG = {
  breakThresholdPx: 95,
  maxResistancePull: 0.24,
  resistanceExponent: 1.4,
  reboundDelayMs: 175,
  reboundDurationSec: 0.36,
  snapDurationSec: 0.72,
  lockCooldownMs: 420,
};

const navState = {
  anchor: 0,
  pos: 0,
  rawAccum: 0,
  smoothTension: 0,
  isSnapping: false,
  isRebounding: false,
  gestureLocked: false,
  lockReleaseTime: 0,
  lastWheelTime: 0,
  lastAbsDelta: 0,
  reboundTimer: null,
  tween: null,
  warpPulse: 0,
};

function goToStop(targetIdx, { fromWheel = false } = {}) {
  const clamped = Math.max(0, Math.min(MAX_STOP_INDEX, targetIdx));
  if (clamped === navState.anchor && !navState.isSnapping) {
    triggerRebound();
    return;
  }

  clearTimeout(navState.reboundTimer);
  navState.tween?.kill();

  const prevAnchor = navState.anchor;
  navState.anchor = clamped;
  navState.rawAccum = 0;
  navState.smoothTension = 0;
  navState.isRebounding = false;
  navState.isSnapping = true;

  if (fromWheel) {
    navState.gestureLocked = true;
    navState.lockReleaseTime = performance.now() + DETENT_CFG.lockCooldownMs;
  }

  if (clamped === SHEET_STOP_INDEX || prevAnchor === SHEET_STOP_INDEX) {
    playTransitionSound();
  } else {
    playSliderHoverSound();
  }

  eventBus.emit('transition:start', { to: { index: clamped } });
  eventBus.emit('stage:active', { index: clamped });

  gsap.fromTo(
    navState,
    { warpPulse: 0.85 },
    { warpPulse: 0, duration: DETENT_CFG.snapDurationSec, ease: 'power2.out' }
  );

  const dist = Math.abs(clamped - navState.pos);
  const dur = Math.max(0.48, Math.min(0.95, DETENT_CFG.snapDurationSec * (0.85 + Math.min(2, dist) * 0.14)));

  navState.tween = gsap.to(navState, {
    pos: clamped,
    duration: dur,
    ease: slingshotSnapEase,
    onComplete: () => {
      navState.pos = clamped;
      navState.isSnapping = false;
      eventBus.emit('stage:active', { index: clamped });
    },
  });
}

function triggerRebound() {
  clearTimeout(navState.reboundTimer);
  if (navState.isSnapping) return;
  navState.rawAccum = 0;
  navState.smoothTension = 0;
  navState.isRebounding = true;
  navState.tween?.kill();
  navState.tween = gsap.to(navState, {
    pos: navState.anchor,
    duration: DETENT_CFG.reboundDurationSec,
    ease: 'power3.out',
    onComplete: () => {
      navState.pos = navState.anchor;
      navState.isRebounding = false;
    },
  });
}

function feedScrollDelta(rawDeltaPx) {
  const now = performance.now();
  const absD = Math.abs(rawDeltaPx);
  const dtWheel = now - navState.lastWheelTime;

  if (navState.gestureLocked) {
    if (now < navState.lockReleaseTime) {
      navState.lastWheelTime = now;
      navState.lastAbsDelta = absD;
      return;
    }
    const isFreshFlick = dtWheel > 115 || absD > navState.lastAbsDelta * 1.35 + 8;
    navState.lastWheelTime = now;
    navState.lastAbsDelta = absD;
    if (!isFreshFlick) return;
    navState.gestureLocked = false;
  }

  navState.lastWheelTime = now;
  navState.lastAbsDelta = absD;

  if (navState.isSnapping) return;

  if (navState.isRebounding) {
    navState.tween?.kill();
    navState.isRebounding = false;
  }

  if (navState.rawAccum !== 0 && Math.sign(rawDeltaPx) !== Math.sign(navState.rawAccum)) {
    navState.rawAccum = 0;
  }

  navState.rawAccum += rawDeltaPx;
  const dir = Math.sign(navState.rawAccum);
  const candidate = navState.anchor + dir;

  if (candidate < 0 || candidate > MAX_STOP_INDEX) {
    navState.rawAccum = Math.max(
      -DETENT_CFG.breakThresholdPx * 0.5,
      Math.min(DETENT_CFG.breakThresholdPx * 0.5, navState.rawAccum)
    );
    clearTimeout(navState.reboundTimer);
    navState.reboundTimer = setTimeout(triggerRebound, DETENT_CFG.reboundDelayMs);
    return;
  }

  if (Math.abs(navState.rawAccum) >= DETENT_CFG.breakThresholdPx) {
    goToStop(candidate, { fromWheel: true });
    return;
  }

  clearTimeout(navState.reboundTimer);
  navState.reboundTimer = setTimeout(triggerRebound, DETENT_CFG.reboundDelayMs);
}

mountCurvedScrollbar({
  host: scrollbarHostEl,
  chapters: SCROLLBAR_CHAPTERS,
  eventBus,
  onSelectIndex: (index) => {
    if (index < SHEET_STOP_INDEX) {
      sheetOverlayEl.scrollTop = 0;
    }
    goToStop(index);
  },
});

let baseOptics = parseFloat(opticsSlider.value);
opticsSlider.addEventListener('input', () => {
  baseOptics = parseFloat(opticsSlider.value);
});

const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener(
  'pointermove',
  (e) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = -((e.clientY / window.innerHeight) * 2 - 1);
  },
  { passive: true }
);

window.addEventListener(
  'wheel',
  (e) => {
    if (navState.anchor === SHEET_STOP_INDEX && !navState.isSnapping) {
      if (e.deltaY < 0 && sheetOverlayEl.scrollTop <= 2) {
        e.preventDefault();
        feedScrollDelta(e.deltaY);
      }
      return;
    }
    e.preventDefault();
    const rawPx = e.deltaMode === 1 ? e.deltaY * 38 : Math.max(-135, Math.min(135, e.deltaY));
    if (Math.abs(rawPx) >= 0.5) {
      feedScrollDelta(rawPx);
    }
  },
  { passive: false }
);

let touchLastY = null;
window.addEventListener(
  'touchstart',
  (e) => {
    touchLastY = e.touches?.[0]?.clientY ?? null;
  },
  { passive: true }
);

window.addEventListener(
  'touchmove',
  (e) => {
    if (touchLastY === null) return;
    const y = e.touches?.[0]?.clientY ?? touchLastY;
    const dy = (touchLastY - y) * 1.55;
    touchLastY = y;

    if (navState.anchor === SHEET_STOP_INDEX && !navState.isSnapping) {
      if (dy < 0 && sheetOverlayEl.scrollTop <= 2) {
        feedScrollDelta(dy);
      }
      return;
    }
    feedScrollDelta(dy);
  },
  { passive: true }
);

window.addEventListener('keydown', (e) => {
  if (e.target?.closest?.('input, textarea')) return;
  if (navState.anchor === SHEET_STOP_INDEX && sheetOverlayEl.scrollTop > 10 && e.key !== 'Escape') {
    return;
  }

  if (e.key === 'ArrowDown' || e.key === 'PageDown') {
    e.preventDefault();
    goToStop(navState.anchor + 1);
  } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
    e.preventDefault();
    goToStop(navState.anchor - 1);
  } else if (e.key === 'Escape' && navState.anchor === SHEET_STOP_INDEX) {
    e.preventDefault();
    sheetOverlayEl.scrollTop = 0;
    goToStop(SHEET_STOP_INDEX - 1);
  }
});

window.addEventListener('resize', () => {
  const dpr = Math.min(window.devicePixelRatio, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderTarget.setSize(Math.floor(window.innerWidth * dpr), Math.floor(window.innerHeight * dpr));
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

// ============================================================================
// 4. LOOP DE RENDERIZAÇÃO E SINCRONIZAÇÃO ESPACIAL
// ============================================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  if (!navState.isSnapping && !navState.isRebounding) {
    const targetTension = Math.max(-1, Math.min(1, navState.rawAccum / DETENT_CFG.breakThresholdPx));
    navState.smoothTension += (targetTension - navState.smoothTension) * 0.28;

    if (Math.abs(navState.smoothTension) < 0.0005 && navState.rawAccum === 0) {
      navState.smoothTension = 0;
      navState.pos = navState.anchor;
    } else {
      const dir = Math.sign(navState.smoothTension);
      const candidate = navState.anchor + dir;
      const atBoundary = candidate < 0 || candidate > MAX_STOP_INDEX;
      const pullMax = atBoundary ? 0.06 : DETENT_CFG.maxResistancePull;
      const mag = Math.pow(Math.abs(navState.smoothTension), DETENT_CFG.resistanceExponent);
      navState.pos = navState.anchor + dir * pullMax * mag;
    }
  }

  pointer.x += (pointer.tx - pointer.x) * 0.06;
  pointer.y += (pointer.ty - pointer.y) * 0.06;

  const tunnelPos = Math.min(SHEET_STOP_INDEX - 1, navState.pos);
  const sheetProgress = Math.max(0, Math.min(1, navState.pos - (SHEET_STOP_INDEX - 1)));

  const camZ = CAMERA_START_Z - tunnelPos * STATION_SPACING;
  camera.position.z = camZ;
  camera.position.x = pointer.x * 0.55;
  camera.position.y = pointer.y * 0.35;
  camera.lookAt(pointer.x * 0.15, pointer.y * 0.1, camZ - 14);

  const focusZ = camZ - 10;

  // Animação e iluminação da logo 3D do Red Dot atrás do texto
  let maxRedDotProximity = 0;
  awardMeshes.forEach((item) => {
    const distFromFocus = Math.abs(item.stationZ - focusZ);
    const proximity = Math.max(0, 1 - distFromFocus / 14);
    if (item.isRedDot && proximity > maxRedDotProximity) {
      maxRedDotProximity = proximity;
      awardAccentLight.position.set(pointer.x * 1.4, pointer.y * 1.1 + 0.4, item.stationZ + 1.8);
    }

    // Movimento escultural sutil para manter a leitura da logo sempre frontal atrás do título
    item.holder.rotation.y =
      item.baseRotY + Math.sin(t * 0.65 + item.phase) * 0.22 + pointer.x * 0.28;
    item.holder.rotation.x = Math.cos(t * 0.5 + item.phase) * 0.08 - pointer.y * 0.18;
    item.holder.position.y = item.baseY + Math.sin(t * 0.95 + item.phase) * 0.12;

    if (item.material) {
      item.material.emissiveIntensity = 0.25 + proximity * 0.65;
    }
  });
  awardAccentLight.intensity = maxRedDotProximity * 7.5;

  const tensionBoost = Math.abs(navState.smoothTension) * 0.12;
  const dynamicWarp = baseOptics * 0.24 + navState.warpPulse * 0.34 + tensionBoost;
  const dynamicChroma = baseOptics * 0.007 + navState.warpPulse * 0.015 + tensionBoost * 0.03;

  postMaterial.uniforms.uTime.value = t;
  postMaterial.uniforms.uDistortion.value = dynamicWarp;
  postMaterial.uniforms.uChromatic.value = dynamicChroma;
  postMaterial.uniforms.uPointer.value.set(pointer.x, pointer.y);

  renderer.setRenderTarget(renderTarget);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCamera);

  // Atualiza títulos no eixo Z
  STATIONS.forEach((_, idx) => {
    const nodeEl = zNodeEls[idx];
    if (!nodeEl) return;

    const stationZ = -idx * STATION_SPACING;
    const dz = stationZ - focusZ;

    if (dz < -24 || dz > 11 || sheetProgress > 0.78) {
      nodeEl.style.opacity = '0';
      return;
    }

    let alpha = 0;
    let scale = 1;
    let blur = 0;

    if (dz <= 0) {
      const u = Math.max(0, 1 - Math.abs(dz) / 24);
      alpha = Math.pow(u, 1.8);
      scale = 0.58 + 0.42 * u;
      blur = (1 - u) * 7;
    } else {
      const u = Math.max(0, 1 - dz / 11);
      alpha = Math.pow(u, 1.5);
      scale = 1.0 + (1 - u) * 0.42;
      blur = (1 - u) * 9;
    }

    alpha *= 1 - sheetProgress;
    nodeEl.style.opacity = alpha.toFixed(3);
    nodeEl.style.transform = `translate3d(${(-pointer.x * 14).toFixed(1)}px, ${(pointer.y * 10).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
    nodeEl.style.filter = blur > 0.15 ? `blur(${blur.toFixed(1)}px)` : 'none';
  });

  const distToAnchor = Math.abs(tunnelPos - navState.anchor);
  const showSubtitles =
    navState.anchor < SHEET_STOP_INDEX && sheetProgress < 0.25 && distToAnchor < 0.28;

  subtitleCardEls.forEach((card, idx) => {
    card.classList.toggle('is-visible', showSubtitles && idx === navState.anchor);
  });

  scrollCueEl.style.opacity = navState.pos < 0.15 ? '1' : '0';

  const sheetTranslatePct = (1 - sheetProgress) * 100;
  sheetOverlayEl.style.transform = `translate3d(0, ${sheetTranslatePct.toFixed(2)}%, 0)`;
  sheetOverlayEl.setAttribute('aria-hidden', String(sheetProgress < 0.5));
}

animate();
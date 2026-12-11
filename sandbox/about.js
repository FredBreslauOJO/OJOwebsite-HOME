import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * HOOK PARA OS MODELOS 3D DOS PRÊMIOS:
 * Quando tiver os arquivos .glb dos troféus, basta preencher `glbUrl` abaixo
 * (ex: '../assets/3D_Objects/red_dot_trophy.glb') que eles substituem as esculturas procedurais.
 */
const AWARD_3D_SLOTS = {
  'red-dot-siemens': { glbUrl: null, scale: 1.0, accentColor: 0xe6c39c },
  'red-dot-bmw': { glbUrl: null, scale: 1.0, accentColor: 0xd8e2f0 },
  'webby-devenir': { glbUrl: null, scale: 1.0, accentColor: 0xc9b6e4 },
  'w3-devenir': { glbUrl: null, scale: 1.0, accentColor: 0x9fd3c7 },
};

const SELECTED_CLIENTS = [
  { name: 'BMW', logo: '../assets/client_logos/bmw.png' },
  { name: 'MINI', logo: '../assets/client_logos/mini.png' },
  { name: 'Hublot', logo: '../assets/client_logos/hublot.png' },
  { name: 'Montblanc', logo: '../assets/client_logos/montblanc.png' },
  { name: 'Nespresso', logo: '../assets/client_logos/nespresso.png' },
  { name: 'Canyon', logo: '../assets/client_logos/cannyon.png' },
  { name: 'Siemens', logo: '../assets/client_logos/siemens.png' },
  { name: 'Henkel', logo: '../assets/client_logos/henkel.png' },
  { name: 'SCHOTT Pharma', logo: '../assets/client_logos/schott.png' },
  { name: 'dentsu', logo: '../assets/client_logos/dentsu.png' },
  { name: 'Subway', logo: '../assets/client_logos/subway.png' },
];

const STATIONS = [
  {
    id: 'intro',
    z: 0,
    awardSlot: null,
    navLabel: { pt: '01 · Estúdio', en: '01 · Studio' },
    kicker: { pt: 'OJO STUDIO · DESIGN & DIREÇÃO CRIATIVA', en: 'OJO STUDIO · DESIGN & CREATIVE DIRECTION' },
    title: { pt: 'Marcas para um mundo que se move.', en: 'Brands for a world in motion.' },
    meta: { pt: 'EXPERIÊNCIAS · MOTION & CGI · WEB · BRANDING', en: 'EXPERIENCES · MOTION & CGI · WEB · BRANDING' },
    subtitle: {
      tag: { pt: 'QUEM SOMOS', en: 'WHO WE ARE' },
      text: {
        pt: 'A OJO é um estúdio de design e direção criativa. Criamos experiências que respondem ao público, filmes que dão vida a produtos, sites que convidam à exploração e marcas que se adaptam do espaço físico à tela.',
        en: 'OJO is a design and creative direction studio. We create experiences that respond to audiences, films that bring products to life, websites worth exploring, and brands that adapt from physical spaces to screens.',
      },
      credit: {
        pt: 'Role para atravessar os prêmios e as quatro frentes do estúdio.',
        en: 'Scroll forward to move through our awards and four core practices.',
      },
    },
  },
  {
    id: 'award-siemens',
    z: -14,
    awardSlot: 'red-dot-siemens',
    navLabel: { pt: '02 · Red Dot 26', en: '02 · Red Dot 26' },
    kicker: { pt: 'RECONHECIMENTO · RED DOT AWARD 2026', en: 'RECOGNITION · RED DOT AWARD 2026' },
    title: { pt: 'Siemens Experience Room', en: 'Siemens Experience Room' },
    meta: { pt: 'ZUG · ESPAÇO IMERSIVO GUIADO POR VOZ E IA', en: 'ZUG · VOICE & AI-DRIVEN IMMERSIVE SPACE' },
    subtitle: {
      tag: { pt: 'RED DOT AWARD · 2026', en: 'RED DOT AWARD · 2026' },
      text: {
        pt: 'Ambiente imersivo e adaptativo em Zug onde a voz e as escolhas do visitante transformam o espaço e revelam o portfólio tecnológico da Siemens.',
        en: 'Adaptive, voice- and AI-driven immersive brand space in Zug where visitor choices shape the room and reveal Siemens’ technology portfolio.',
      },
      credit: {
        pt: 'Siemens · Merkle DACH · Participação criativa de Fred Breslau',
        en: 'Siemens · Merkle DACH · Creative contribution by Fred Breslau',
      },
      link: { label: { pt: 'Ver projeto', en: 'See project' }, href: '/work/siemens-experience-room' },
    },
  },
  {
    id: 'award-bmw',
    z: -28,
    awardSlot: 'red-dot-bmw',
    navLabel: { pt: '03 · Red Dot BMW', en: '03 · Red Dot BMW' },
    kicker: { pt: 'RECONHECIMENTO · RED DOT AWARD', en: 'RECOGNITION · RED DOT AWARD' },
    title: { pt: 'BMW Global Brand Identity', en: 'BMW Global Brand Identity' },
    meta: { pt: 'SISTEMA VISUAL GLOBAL · BMW · BMW M · BMW I', en: 'GLOBAL VISUAL SYSTEM · BMW · BMW M · BMW I' },
    subtitle: {
      tag: { pt: 'RED DOT AWARD · IDENTIDADE GLOBAL', en: 'RED DOT AWARD · GLOBAL IDENTITY' },
      text: {
        pt: 'Redesenho do sistema visual global unificando BMW, BMW M e BMW i com diretrizes claras de abertura e legibilidade entre meios digitais e físicos.',
        en: 'Global visual identity redesign unifying BMW, BMW M, and BMW i with clear principles for openness and legibility across digital and physical media.',
      },
      credit: {
        pt: 'BMW Group · Participação de Fred Breslau no redesenho global',
        en: 'BMW Group · Contribution by Fred Breslau to the global redesign',
      },
      link: { label: { pt: 'Ver projeto', en: 'See project' }, href: '/work/bmw-brand-identity' },
    },
  },
  {
    id: 'award-webby',
    z: -42,
    awardSlot: 'webby-devenir',
    navLabel: { pt: '04 · Webby Award', en: '04 · Webby Award' },
    kicker: { pt: 'THE WEBBY AWARDS · PEOPLE’S VOICE WINNER', en: 'THE WEBBY AWARDS · PEOPLE’S VOICE WINNER' },
    title: { pt: 'Devenir', en: 'Devenir' },
    meta: { pt: 'INTERFACE CÉREBRO-COMPUTADOR (EEG) · 2023', en: 'BRAIN-COMPUTER INTERFACE (EEG) · 2023' },
    subtitle: {
      tag: { pt: 'THE WEBBY AWARDS · 2023', en: 'THE WEBBY AWARDS · 2023' },
      text: {
        pt: 'Instalação interativa em que sinais mentais captados por um headset EEG transformam uma paisagem digital e sonora em tempo real.',
        en: 'Interactive installation where neural signals captured by an EEG headset transform a digital and sonic landscape in real time.',
      },
      credit: {
        pt: 'Merkle Switzerland AG / Merkle DACH · Direção criativa / equipe de Fred Breslau',
        en: 'Merkle Switzerland AG / Merkle DACH · Creative direction / team including Fred Breslau',
      },
      link: { label: { pt: 'Ver projeto', en: 'See project' }, href: '/work/devenir' },
    },
  },
  {
    id: 'award-w3',
    z: -56,
    awardSlot: 'w3-devenir',
    navLabel: { pt: '05 · w3 Best in Show', en: '05 · w3 Best in Show' },
    kicker: { pt: 'W3 AWARDS · BEST IN SHOW', en: 'W3 AWARDS · BEST IN SHOW' },
    title: { pt: 'Devenir · Best in Show', en: 'Devenir · Best in Show' },
    meta: { pt: 'DISTINÇÃO MÁXIMA EM TECNOLOGIAS EMERGENTES · 2023', en: 'TOP HONOR IN EMERGING TECHNOLOGIES · 2023' },
    subtitle: {
      tag: { pt: 'W3 AWARDS · BEST IN SHOW · 2023', en: 'W3 AWARDS · BEST IN SHOW · 2023' },
      text: {
        pt: 'Reconhecimento máximo na categoria de tecnologias emergentes pela instalação interativa Devenir — A Forma Mais Pura de Interação.',
        en: 'Highest Best in Show distinction in emerging technologies for the interactive installation Devenir — The Purest Form of Interaction.',
      },
      credit: {
        pt: 'Merkle Switzerland AG / Merkle DACH · Direção criativa / equipe de Fred Breslau',
        en: 'Merkle Switzerland AG / Merkle DACH · Creative direction / team including Fred Breslau',
      },
      link: { label: { pt: 'Ver projeto', en: 'See project' }, href: '/work/devenir' },
    },
  },
  {
    id: 'pillar-experiential',
    z: -70,
    awardSlot: null,
    navLabel: { pt: '06 · Imersivas', en: '06 · Immersive' },
    kicker: { pt: 'FRENTE 01 · EXPERIÊNCIAS IMERSIVAS', en: 'PRACTICE 01 · IMMERSIVE EXPERIENCES' },
    title: { pt: 'O público participa e a experiência responde.', en: 'The audience takes part, and the experience responds.' },
    meta: { pt: 'ESPAÇOS FÍSICOS · INSTALAÇÕES · WEB INTERATIVA', en: 'PHYSICAL SPACES · INSTALLATIONS · INTERACTIVE WEB' },
    subtitle: {
      tag: { pt: '01 · EXPERIÊNCIAS IMERSIVAS', en: '01 · IMMERSIVE EXPERIENCES' },
      text: {
        pt: 'Instalações, ativações e experiências digitais em que o público participa e o ambiente responde.',
        en: 'Installations, activations, and digital experiences where the audience takes part and the environment responds.',
      },
      link: { label: { pt: 'Explorar frente', en: 'Explore practice' }, href: '/experiential' },
    },
  },
  {
    id: 'pillar-cgi',
    z: -84,
    awardSlot: null,
    navLabel: { pt: '07 · Motion & CGI', en: '07 · Motion & CGI' },
    kicker: { pt: 'FRENTE 02 · MOTION & CGI', en: 'PRACTICE 02 · MOTION & CGI' },
    title: { pt: 'Damos movimento a produtos, histórias e marcas.', en: 'We bring products, stories, and brands into motion.' },
    meta: { pt: 'DIREÇÃO DE ARTE · ANIMAÇÃO 3D · FILMES', en: 'ART DIRECTION · 3D ANIMATION · FILMS' },
    subtitle: {
      tag: { pt: '02 · MOTION & CGI', en: '02 · MOTION & CGI' },
      text: {
        pt: 'Direção de arte, animação e filmes para lançar produtos, explicar ideias e dar movimento a uma marca.',
        en: 'Art direction, animation, and films that launch products, explain ideas, and bring brands into motion.',
      },
      link: { label: { pt: 'Explorar frente', en: 'Explore practice' }, href: '/cgi' },
    },
  },
  {
    id: 'pillar-web',
    z: -98,
    awardSlot: null,
    navLabel: { pt: '08 · Web', en: '08 · Web' },
    kicker: { pt: 'FRENTE 03 · WEB', en: 'PRACTICE 03 · WEB' },
    title: { pt: 'Criamos sites que convidam à exploração.', en: 'We create websites worth exploring.' },
    meta: { pt: 'SITES DE MARCA · LANDING PAGES · 3D NO NAVEGADOR', en: 'BRAND SITES · LANDING PAGES · IN-BROWSER 3D' },
    subtitle: {
      tag: { pt: '03 · WEB', en: '03 · WEB' },
      text: {
        pt: 'Websites, landing pages e experiências 3D no navegador que combinam clareza de navegação com identidade própria.',
        en: 'Websites, landing pages, and in-browser 3D experiences that pair clear navigation with a distinctive identity.',
      },
      link: { label: { pt: 'Explorar frente', en: 'Explore practice' }, href: '/digital-products' },
    },
  },
  {
    id: 'pillar-branding',
    z: -112,
    awardSlot: null,
    navLabel: { pt: '09 · Branding', en: '09 · Branding' },
    kicker: { pt: 'FRENTE 04 · BRANDING', en: 'PRACTICE 04 · BRANDING' },
    title: { pt: 'Criamos marcas que se adaptam e continuam reconhecíveis.', en: 'We create brands that adapt and stay recognizable.' },
    meta: { pt: 'ESTRATÉGIA · IDENTIDADES DINÂMICAS · SISTEMAS', en: 'STRATEGY · DYNAMIC IDENTITIES · SYSTEMS' },
    subtitle: {
      tag: { pt: '04 · BRANDING', en: '04 · BRANDING' },
      text: {
        pt: 'Estratégia e identidades dinâmicas. Definimos o que torna a marca reconhecível e como ela muda de ritmo, comportamento e expressão em diferentes contextos.',
        en: 'Strategy and dynamic identities. We define what makes a brand recognizable and how its rhythm, behavior, and expression adapt across contexts.',
      },
      link: { label: { pt: 'Explorar frente', en: 'Explore practice' }, href: '/branding' },
    },
  },
  {
    id: 'method',
    z: -126,
    awardSlot: null,
    navLabel: { pt: '10 · Método', en: '10 · Method' },
    kicker: { pt: 'COMO TRABALHAMOS', en: 'HOW WE WORK' },
    title: { pt: 'Testamos cedo a linguagem visual e o comportamento.', en: 'We test visual language and behavior early.' },
    meta: { pt: 'OBJETIVO · PROTÓTIPO · PRODUÇÃO · CONTEXTO REAL', en: 'GOAL · PROTOTYPE · PRODUCTION · REAL CONTEXT' },
    subtitle: {
      tag: { pt: 'COMO TRABALHAMOS', en: 'HOW WE WORK' },
      text: {
        pt: 'Começamos pelo objetivo do projeto e pela percepção que a marca precisa construir. Testamos cedo a linguagem visual e, quando há interação, o comportamento da experiência. Depois produzimos e preparamos a entrega para o contexto em que ela vai funcionar.',
        en: 'We start with the project’s goal and how the brand needs to be perceived. We test the visual language early, including how the experience behaves if it’s interactive. Then we produce and prepare the work for the context it will live in.',
      },
      credit: {
        pt: 'Continue rolando para subir o painel de clientes e contato ↑',
        en: 'Keep scrolling to raise the clients & contact sheet ↑',
      },
    },
  },
];

// ============================================================================
// 1. CENA THREE.JS + POST-PROCESSING ÓPTICO (DISTORÇÃO + ABERRAÇÃO CROMÁTICA)
// ============================================================================
const canvas = document.getElementById('about-z-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x080a0f);
scene.fog = new THREE.FogExp2(0x080a0f, 0.022);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 160);
const CAMERA_START_Z = 10;
const CAMERA_END_Z = -126;
camera.position.set(0, 0, CAMERA_START_Z);

// Iluminação para os troféus/artefatos 3D
const ambientLight = new THREE.AmbientLight(0xdbe4f5, 0.75);
scene.add(ambientLight);

const keyLight = new THREE.DirectionalLight(0xffe6c7, 2.4);
keyLight.position.set(5, 7, 6);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x7aa2f7, 1.5);
rimLight.position.set(-6, -3, -4);
scene.add(rimLight);

// Corredor espacial sutil (anéis guia + campo de partículas de profundidade)
const corridorGroup = new THREE.Group();
scene.add(corridorGroup);

const ringGeo = new THREE.RingGeometry(4.4, 4.43, 72);
const ringMat = new THREE.MeshBasicMaterial({
  color: 0xf3f0ea,
  transparent: true,
  opacity: 0.06,
  side: THREE.DoubleSide,
});

for (let z = 6; z >= -138; z -= 7) {
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.z = z;
  corridorGroup.add(ring);
}

const particleCount = 420;
const pPositions = new Float32Array(particleCount * 3);
for (let i = 0; i < particleCount; i++) {
  const angle = Math.random() * Math.PI * 2;
  const radius = 2.2 + Math.random() * 8.5;
  pPositions[i * 3] = Math.cos(angle) * radius;
  pPositions[i * 3 + 1] = Math.sin(angle) * radius;
  pPositions[i * 3 + 2] = 12 - Math.random() * 152;
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
const pMat = new THREE.PointsMaterial({
  color: 0xd6b48c,
  size: 0.055,
  transparent: true,
  opacity: 0.48,
});
scene.add(new THREE.Points(pGeo, pMat));

// Artefatos 3D dos Prêmios (substituíveis por .glb via AWARD_3D_SLOTS)
const awardMeshes = [];
const gltfLoader = new GLTFLoader();

function createProceduralAwardMesh(accentHex) {
  const group = new THREE.Group();

  const coreGeo = new THREE.OctahedronGeometry(0.95, 1);
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: accentHex,
    metalness: 0.18,
    roughness: 0.14,
    transmission: 0.62,
    thickness: 1.1,
    ior: 1.48,
    clearcoat: 1.0,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  group.add(core);

  const haloGeo = new THREE.TorusGeometry(1.42, 0.022, 16, 84);
  const haloMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    metalness: 0.85,
    roughness: 0.22,
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.rotation.x = Math.PI * 0.36;
  group.add(halo);

  return group;
}

STATIONS.forEach((st, idx) => {
  if (!st.awardSlot) return;
  const spec = AWARD_3D_SLOTS[st.awardSlot] || { glbUrl: null, scale: 1, accentColor: 0xd6b48c };
  const holder = new THREE.Group();
  const side = idx % 2 === 0 ? 1 : -1;
  holder.position.set(side * 2.15, 0.15, st.z - 1.2);
  scene.add(holder);

  const fallbackObj = createProceduralAwardMesh(spec.accentColor);
  holder.add(fallbackObj);

  if (spec.glbUrl) {
    gltfLoader.load(
      spec.glbUrl,
      (gltf) => {
        holder.remove(fallbackObj);
        const model = gltf.scene;
        model.scale.setScalar(spec.scale || 1);
        holder.add(model);
      },
      undefined,
      () => {
        // Mantém escultura procedural caso o .glb ainda não exista na pasta
      }
    );
  }

  awardMeshes.push({ holder, baseX: side * 2.15, baseZ: st.z - 1.2, phase: idx * 1.3 });
});

// RenderTarget + Shader de Distorção Óptica e Aberração Cromática
let rtWidth = Math.floor(window.innerWidth * Math.min(window.devicePixelRatio, 2));
let rtHeight = Math.floor(window.innerHeight * Math.min(window.devicePixelRatio, 2));
const renderTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
});

const postScene = new THREE.Scene();
const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const postMaterial = new THREE.ShaderMaterial({
  uniforms: {
    tDiffuse: { value: renderTarget.texture },
    uTime: { value: 0 },
    uDistortion: { value: 0.14 },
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

      // Grão cinematográfico fino
      float grain = (hash12(vUv * vec2(1280.0, 720.0) + fract(uTime * 17.0)) - 0.5) * 0.028;
      col += grain * (0.4 + radial);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMaterial));

// ============================================================================
// 2. DOM DE TÍTULOS NO EIXO Z, LEGENDAS LATERAIS E CARTÃO FINAL
// ============================================================================
let currentLang = 'pt';
const zStageEl = document.getElementById('azZStage');
const subtitleDockEl = document.getElementById('azSubtitleDock');
const navDotsEl = document.getElementById('azNavDots');
const sheetOverlayEl = document.getElementById('azSheetOverlay');
const sheetInnerEl = document.getElementById('azSheetInner');
const scrollCueEl = document.getElementById('azScrollCue');
const opticsSlider = document.getElementById('azOpticsSlider');

let zNodeEls = [];
let subtitleCardEls = [];
let navDotEls = [];

function renderDOMLayers() {
  zStageEl.innerHTML = STATIONS.map(
    (st, i) => `
      <article class="az-z-node" data-station-idx="${i}">
        <span class="az-z-kicker">${st.kicker[currentLang]}</span>
        <h2 class="az-z-title">${st.title[currentLang]}</h2>
        <span class="az-z-meta">${st.meta[currentLang]}</span>
      </article>
    `
  ).join('');

  subtitleDockEl.innerHTML = STATIONS.map((st, i) => {
    const sub = st.subtitle;
    const creditHtml = sub.credit ? `<p class="az-sub-credit">${sub.credit[currentLang]}</p>` : '';
    const linkHtml = sub.link
      ? `<a href="${sub.link.href}" class="az-sub-link">${sub.link.label[currentLang]} ↗</a>`
      : '';
    return `
      <div class="az-subtitle-card" data-sub-idx="${i}">
        <span class="az-sub-tag">${sub.tag[currentLang]}</span>
        <p class="az-sub-text">${sub.text[currentLang]}</p>
        ${creditHtml}
        ${linkHtml}
      </div>
    `;
  }).join('');

  navDotsEl.innerHTML = [
    ...STATIONS.map(
      (st, i) =>
        `<button type="button" class="az-dot-btn" data-jump-idx="${i}">${st.navLabel[currentLang]}</button>`
    ),
    `<button type="button" class="az-dot-btn" data-jump-sheet="1">${
      currentLang === 'pt' ? '11 · Clientes' : '11 · Clients'
    }</button>`,
  ].join('');

  const clientsGridHtml = SELECTED_CLIENTS.map(
    (c) => `
      <div class="az-client-cell" title="${c.name}">
        <img src="${c.logo}" alt="${c.name}" loading="lazy" />
      </div>
    `
  ).join('');

  sheetInnerEl.innerHTML = `
    <div class="az-sheet-handle-bar">
      <span class="az-sheet-kicker">${
        currentLang === 'pt' ? 'MARCAS & PARCEIROS SELECIONADOS' : 'SELECTED BRANDS & PARTNERS'
      }</span>
      <button type="button" class="az-pill" id="btnBackToTunnel">${
        currentLang === 'pt' ? '↑ Voltar ao espaço 3D' : '↑ Back to 3D space'
      }</button>
    </div>

    <h2 class="az-sheet-heading">${
      currentLang === 'pt'
        ? 'Projetos desenvolvidos para marcas e espaços ao redor do mundo.'
        : 'Projects created for brands and spaces around the world.'
    }</h2>

    <div class="az-clients-grid">${clientsGridHtml}</div>

    <div class="az-sheet-ctas">
      <h3 class="az-sheet-cta-title">${
        currentLang === 'pt' ? 'Vamos conversar sobre seu projeto.' : 'Let’s talk about your project.'
      }</h3>
      <div class="az-sheet-cta-buttons">
        <a href="/work" class="az-cta-primary">${
          currentLang === 'pt' ? 'Ver portfólio ↗' : 'See work ↗'
        }</a>
        <a href="/contact" class="az-pill" style="padding:14px 24px;">${
          currentLang === 'pt' ? 'Conversar sobre um projeto ↗' : 'Discuss a project ↗'
        }</a>
      </div>
    </div>

    <footer class="az-sheet-footer">
      <div>
        <span class="az-ft-col-title">${currentLang === 'pt' ? 'NAVEGAÇÃO' : 'NAVIGATION'}</span>
        <ul class="az-ft-list">
          <li><a href="/experience">${currentLang === 'pt' ? 'Experiência' : 'Experience'}</a></li>
          <li><a href="/about">${currentLang === 'pt' ? 'Sobre' : 'About'}</a></li>
          <li><a href="/work">${currentLang === 'pt' ? 'Portfólio' : 'Work'}</a></li>
          <li><a href="/services">${currentLang === 'pt' ? 'Serviços' : 'Services'}</a></li>
          <li><a href="/contact">${currentLang === 'pt' ? 'Contato' : 'Contact'}</a></li>
        </ul>
      </div>

      <div>
        <span class="az-ft-col-title">${currentLang === 'pt' ? 'SERVIÇOS' : 'SERVICES'}</span>
        <ul class="az-ft-list">
          <li><a href="/experiential">${
            currentLang === 'pt' ? 'Experiências Imersivas' : 'Immersive Experiences'
          }</a></li>
          <li><a href="/cgi">Motion & CGI</a></li>
          <li><a href="/digital-products">Web</a></li>
          <li><a href="/branding">Branding</a></li>
        </ul>
      </div>

      <div>
        <span class="az-ft-col-title">${currentLang === 'pt' ? 'REDES' : 'SOCIAL'}</span>
        <ul class="az-ft-list">
          <li><a href="https://www.instagram.com/ojostudio/" target="_blank" rel="noopener noreferrer">Instagram ↗</a></li>
          <li><a href="https://www.linkedin.com/company/ojo-studio/" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a></li>
        </ul>
      </div>

      <div>
        <span class="az-ft-col-title">${currentLang === 'pt' ? 'ESTÚDIO' : 'STUDIO'}</span>
        <ul class="az-ft-list">
          <li>${currentLang === 'pt' ? 'Atuação internacional' : 'Working internationally'}</li>
          <li><a href="mailto:hello@ojo-studio.com">hello@ojo-studio.com</a></li>
          <li><a href="/impressum">Impressum & Privacy</a></li>
        </ul>
      </div>
    </footer>

    <div class="az-sheet-bottom-bar">
      <span>© 2026 OJO STUDIO</span>
      <span>${currentLang === 'pt' ? 'ATUAÇÃO INTERNACIONAL' : 'WORKING INTERNATIONALLY'}</span>
    </div>
  `;

  zNodeEls = Array.from(zStageEl.querySelectorAll('.az-z-node'));
  subtitleCardEls = Array.from(subtitleDockEl.querySelectorAll('.az-subtitle-card'));
  navDotEls = Array.from(navDotsEl.querySelectorAll('.az-dot-btn'));

  navDotsEl.querySelectorAll('[data-jump-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.jumpIdx);
      targetSheet = 0;
      targetTravel = idx / (STATIONS.length - 1);
    });
  });

  navDotsEl.querySelector('[data-jump-sheet]')?.addEventListener('click', () => {
    targetTravel = 1;
    targetSheet = 1;
  });

  document.getElementById('btnBackToTunnel')?.addEventListener('click', () => {
    sheetOverlayEl.scrollTop = 0;
    targetSheet = 0;
  });

  scrollCueEl.textContent =
    currentLang === 'pt' ? 'ROLE PARA AVANÇAR NO ESPAÇO ↓' : 'SCROLL TO MOVE FORWARD IN SPACE ↓';
}

renderDOMLayers();

// Alternância de idioma PT / EN
const btnLangPt = document.getElementById('btnLangPt');
const btnLangEn = document.getElementById('btnLangEn');

function setLanguage(lang) {
  currentLang = lang;
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  btnLangPt.classList.toggle('is-active', lang === 'pt');
  btnLangEn.classList.toggle('is-active', lang === 'en');
  renderDOMLayers();
}

btnLangPt.addEventListener('click', () => setLanguage('pt'));
btnLangEn.addEventListener('click', () => setLanguage('en'));

// ============================================================================
// 3. CONTROLE DE NAVEGAÇÃO CONTÍNUA (EIXO Z -> CARTÃO CONVENCIONAL NO FINAL)
// ============================================================================
let targetTravel = 0; // 0.0 -> 1.0 ao longo das 10 estações no eixo Z
let currentTravel = 0;
let targetSheet = 0;  // 0.0 -> 1.0 subida do cartão convencional de clientes
let currentSheet = 0;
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

function applyScrollDelta(deltaY) {
  // Se o cartão final já subiu por completo, deixa a rolagem nativa do cartão funcionar
  if (currentSheet > 0.96 && targetSheet >= 1) {
    if (deltaY < 0 && sheetOverlayEl.scrollTop <= 2) {
      targetSheet = Math.max(0, targetSheet + deltaY * 0.0014);
    }
    return;
  }

  if (targetTravel < 1 || (deltaY < 0 && targetSheet <= 0.01)) {
    targetSheet = 0;
    targetTravel = Math.max(0, Math.min(1, targetTravel + deltaY * 0.00052));
  } else {
    targetSheet = Math.max(0, Math.min(1, targetSheet + deltaY * 0.0013));
  }
}

window.addEventListener(
  'wheel',
  (e) => {
    if (currentSheet > 0.96 && targetSheet >= 1) {
      if (e.deltaY < 0 && sheetOverlayEl.scrollTop <= 2) {
        e.preventDefault();
        applyScrollDelta(e.deltaY);
      }
      return;
    }
    e.preventDefault();
    applyScrollDelta(e.deltaY);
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
    const dy = (touchLastY - y) * 1.6;
    touchLastY = y;
    applyScrollDelta(dy);
  },
  { passive: true }
);

window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === 'PageDown') {
    e.preventDefault();
    applyScrollDelta(140);
  } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
    e.preventDefault();
    applyScrollDelta(-140);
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

  const prevTravel = currentTravel;
  currentTravel += (targetTravel - currentTravel) * 0.075;
  currentSheet += (targetSheet - currentSheet) * 0.09;

  const velocity = Math.abs(currentTravel - prevTravel) * 60;

  pointer.x += (pointer.tx - pointer.x) * 0.06;
  pointer.y += (pointer.ty - pointer.y) * 0.06;

  // Posição da câmera avançando no corredor Z
  const camZ = CAMERA_START_Z + currentTravel * (CAMERA_END_Z - CAMERA_START_Z);
  camera.position.z = camZ;
  camera.position.x = pointer.x * 0.55;
  camera.position.y = pointer.y * 0.35;
  camera.lookAt(pointer.x * 0.15, pointer.y * 0.1, camZ - 14);

  // Animação dos troféus/artefatos 3D passando pela câmera
  awardMeshes.forEach((item) => {
    item.holder.rotation.y = t * 0.55 + item.phase;
    item.holder.rotation.x = Math.sin(t * 0.4 + item.phase) * 0.22;
    item.holder.position.y = 0.15 + Math.sin(t * 1.1 + item.phase) * 0.18;
  });

  // Atualiza distorção óptica reativa à velocidade do movimento Z
  const dynamicWarp = baseOptics * 0.28 + Math.min(0.45, velocity * 0.22);
  const dynamicChroma = baseOptics * 0.008 + Math.min(0.018, velocity * 0.01);
  postMaterial.uniforms.uTime.value = t;
  postMaterial.uniforms.uDistortion.value = dynamicWarp;
  postMaterial.uniforms.uChromatic.value = dynamicChroma;
  postMaterial.uniforms.uPointer.value.set(pointer.x, pointer.y);

  // Renderiza cena 3D no RenderTarget e aplica shader óptico na tela
  renderer.setRenderTarget(renderTarget);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCamera);

  // Atualiza títulos no eixo Z e identifica estação mais próxima do foco
  const focusZ = camZ - 9.5;
  let closestIdx = 0;
  let closestDist = Infinity;

  STATIONS.forEach((st, idx) => {
    const dz = st.z - focusZ; // 0 = no ponto ideal de leitura; >0 = atrás da câmera; <0 = vindo do fundo
    const absDz = Math.abs(dz);
    if (absDz < closestDist) {
      closestDist = absDz;
      closestIdx = idx;
    }

    const nodeEl = zNodeEls[idx];
    if (!nodeEl) return;

    if (dz < -22 || dz > 9.5 || currentSheet > 0.72) {
      nodeEl.style.opacity = '0';
      return;
    }

    let alpha = 0;
    let scale = 1;
    let blur = 0;

    if (dz <= 0) {
      // Vindo do fundo do monitor em direção ao foco
      const u = Math.max(0, 1 - Math.abs(dz) / 22);
      alpha = Math.pow(u, 1.65);
      scale = 0.62 + 0.38 * u;
      blur = (1 - u) * 6;
    } else {
      // Passando pela câmera e desaparecendo em fade
      const u = Math.max(0, 1 - dz / 9.5);
      alpha = Math.pow(u, 1.4);
      scale = 1.0 + (1 - u) * 0.36;
      blur = (1 - u) * 8;
    }

    alpha *= 1 - currentSheet;
    nodeEl.style.opacity = alpha.toFixed(3);
    nodeEl.style.transform = `translate3d(${(-pointer.x * 14).toFixed(1)}px, ${(pointer.y * 10).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
    nodeEl.style.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : 'none';
  });

  // Atualiza legendas laterais (slide + fade fora do mundo 3D)
  const showSubtitles = currentSheet < 0.35 && closestDist < 8.5;
  subtitleCardEls.forEach((card, idx) => {
    card.classList.toggle('is-visible', showSubtitles && idx === closestIdx);
  });

  // Atualiza pontos de navegação lateral
  const sheetActive = currentSheet > 0.45;
  navDotEls.forEach((btn, idx) => {
    const isSheetBtn = btn.hasAttribute('data-jump-sheet');
    if (isSheetBtn) {
      btn.classList.toggle('is-active', sheetActive);
    } else {
      btn.classList.toggle('is-active', !sheetActive && idx === closestIdx);
    }
  });

  scrollCueEl.style.opacity = currentTravel < 0.04 && currentSheet < 0.05 ? '1' : '0';

  // Sobe o cartão convencional no final
  const sheetTranslatePct = (1 - currentSheet) * 100;
  sheetOverlayEl.style.transform = `translate3d(0, ${sheetTranslatePct.toFixed(2)}%, 0)`;
  sheetOverlayEl.setAttribute('aria-hidden', String(currentSheet < 0.5));
}

animate();
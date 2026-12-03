import * as THREE from 'three-raw';
import { LAB_PROJECTS, INITIAL_PROJECT_INDEX } from './portfolioLabData.js';
import { opticalEngine, checkWebGLSupport } from '../core/opticalPostFX.js';
import { initUIAudio, playTransitionSound, playSliderHoverSound } from '../ui/uiAudio.js';

// Sincroniza --u (1/80 da largura)
function syncGridUnit() {
  const vw = document.documentElement.clientWidth || window.innerWidth;
  document.documentElement.style.setProperty('--u', `${vw / 80}px`);
}
syncGridUnit();
window.addEventListener('resize', syncGridUnit);

// Inicializa áudio e o motor óptico existente para o Warp & Release no botão Voltar
initUIAudio();
const warpCanvas = document.getElementById('plab-warp-canvas');
const hasWebGL = checkWebGLSupport();
if (hasWebGL) {
  opticalEngine.init(warpCanvas, { startPaused: true });
}

// Referências DOM
const heroBgEl = document.getElementById('plabHeroBg');
const selectorDetailsEl = document.getElementById('plabSelectorDetails');
const selectorCounterEl = document.getElementById('plabSelectorCounter');
const selectorDescEl = document.getElementById('plabSelectorDesc');
const wheelListEl = document.getElementById('plabWheelList');
const btnOpenCase = document.getElementById('btnOpenCase');
const btnBackWarp = document.getElementById('btnBackWarp');
const btnLoadTestFiles = document.getElementById('btnLoadTestFiles');
const fileInputEl = document.getElementById('plabFileInput');

const coverEl = document.getElementById('plabCaseCover');
const coverEyebrow = document.getElementById('plabCoverEyebrow');
const coverTitle = document.getElementById('plabCoverTitle');
const coverShort = document.getElementById('plabCoverShort');

const whiteScreenEl = document.getElementById('plabEditorialWhite');
const edHeadline = document.getElementById('plabEdHeadline');
const edMeta = document.getElementById('plabEdMeta');
const edChallenge = document.getElementById('plabEdChallenge');
const edProcess = document.getElementById('plabEdProcess');
const edResult = document.getElementById('plabEdResult');

const tunnelStageEl = document.getElementById('plabTunnelStage');
const galleryHudEl = document.getElementById('plabGalleryHud');
const galleryCaptionEl = document.getElementById('plabGalleryCaption');
const galleryCounterEl = document.getElementById('plabGalleryCounter');
const cursorEl = document.getElementById('plabCursor');

// Estado Principal
let mode = 'selector'; // 'selector' | 'case' | 'warping'
let activeIndex = INITIAL_PROJECT_INDEX;
let wheelPos = INITIAL_PROJECT_INDEX;
let wheelTarget = INITIAL_PROJECT_INDEX;
let wheelSnapTimer = null;

// Estado de Scroll Contínuo dentro do Case
let caseProgress = 0;
let caseTarget = 0;
let caseMaxStop = 5;
let caseSnapTimer = null;
let tunnelItemsDOM = [];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(x, e0, e1) {
  const t = clamp((x - e0) / (e1 - e0 || 0.0001), 0, 1);
  return t * t * (3 - 2 * t);
}

// ============================================================================
// 1. MONTAGEM DOS HEROSHOTS E DA ROLETA DE PROJETOS
// ============================================================================
let heroSlides = [];
let wheelItemEls = [];

function createMediaElement(mediaSpec, fallbackGradient = '') {
  if (mediaSpec.type === 'video') {
    const vid = document.createElement('video');
    vid.muted = true;
    vid.defaultMuted = true;
    vid.loop = true;
    vid.playsInline = true;
    vid.preload = 'metadata';
    if (mediaSpec.poster) vid.poster = mediaSpec.poster;
    vid.src = mediaSpec.src;

    vid.addEventListener('error', () => {
      if (mediaSpec.fallbackVideo && vid.src !== mediaSpec.fallbackVideo) {
        vid.src = mediaSpec.fallbackVideo;
        vid.play().catch(() => {});
      } else {
        vid.style.display = 'none';
      }
    });
    return vid;
  }

  const img = document.createElement('img');
  img.src = mediaSpec.src;
  img.alt = mediaSpec.caption || '';
  img.addEventListener('error', () => {
    if (fallbackGradient) {
      img.style.display = 'none';
    } else if (!img.src.includes('PlaceholderHero.png')) {
      img.src = './assets/PlaceholderHero.png';
    }
  });
  return img;
}

function buildSelectorAndHeroes() {
  heroBgEl.innerHTML = '';
  wheelListEl.innerHTML = '';

  heroSlides = LAB_PROJECTS.map((proj, idx) => {
    const slide = document.createElement('div');
    slide.className = 'plab-hero-slide';
    slide.style.background = proj.hero.fallbackGradient || '#0c1017';

    const mediaEl = createMediaElement(proj.hero, proj.hero.fallbackGradient);
    slide.appendChild(mediaEl);
    heroBgEl.appendChild(slide);

    return { slide, mediaEl, idx };
  });

  wheelItemEls = LAB_PROJECTS.map((proj, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'plab-wheel-item';
    const mediaTag = proj.hero.type === 'video' ? 'FILM' : 'CASE';
    btn.innerHTML = `
      <span class="plab-wheel-title">${proj.title}</span>
      <span class="plab-wheel-badge">${mediaTag} · ${String(proj.gallery.length).padStart(2, '0')}</span>
    `;

    btn.addEventListener('click', () => {
      if (mode !== 'selector') return;
      if (Math.abs(wheelPos - idx) < 0.18) {
        enterCaseSeamless();
      } else {
        wheelTarget = idx;
      }
    });

    wheelListEl.appendChild(btn);
    return btn;
  });

  applyActiveProjectHero(activeIndex, true);
  updateSelectorDetailsCopy(activeIndex);
}

function applyActiveProjectHero(nextIdx, force = false) {
  if (!force && nextIdx === activeIndex) return;
  activeIndex = nextIdx;
  if (!force) playSliderHoverSound();

  const totalStr = String(LAB_PROJECTS.length).padStart(2, '0');
  const curStr = String(activeIndex + 1).padStart(2, '0');
  selectorCounterEl.textContent = `PROJETOS ${curStr}/${totalStr}`;

  heroSlides.forEach(({ slide, mediaEl }, i) => {
    const isCurrent = i === activeIndex;
    slide.classList.toggle('is-active', isCurrent);
    if (mediaEl.tagName === 'VIDEO') {
      if (isCurrent) mediaEl.play().catch(() => {});
      else mediaEl.pause();
    }
  });

  updateSelectorDetailsCopy(activeIndex);
}

function updateSelectorDetailsCopy(idx) {
  const proj = LAB_PROJECTS[idx];
  selectorDescEl.textContent = proj.selectorBrief;
}

// ============================================================================
// 2. MONTAGEM DO CONTEÚDO INTERNO DO CASE E GALERIA EM TÚNEL
// ============================================================================
function populateCaseDOM(proj) {
  // Stop 0: Capa Hero
  coverEyebrow.textContent = `${proj.client} · ${proj.year} · ${proj.scope}`;
  coverTitle.textContent = proj.title;
  coverShort.textContent = proj.coverShort;

  // Stop 1: Tela Editorial Branca
  edHeadline.textContent = proj.headline;
  edMeta.innerHTML = `
    <div><small>CLIENTE</small><strong>${proj.client}</strong></div>
    <div><small>ANO</small><strong>${proj.year}</strong></div>
    <div><small>ESCOPO</small><strong>${proj.scope}</strong></div>
  `;
  edChallenge.textContent = proj.challenge;
  edProcess.textContent = proj.process;
  edResult.textContent = proj.result;

  // Stops 2..M+1: Itens da Galeria + Slide Final de Retorno Contínuo ao Heroshot
  tunnelStageEl.innerHTML = '';
  const galleryItems = proj.gallery || [];

  tunnelItemsDOM = galleryItems.map((item, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'plab-tunnel-item';
    wrap.style.zIndex = String(10 + i);

    const mediaEl = createMediaElement(item);
    const dimEl = document.createElement('div');
    dimEl.className = 'plab-tunnel-dim';
    const borderEl = document.createElement('div');
    borderEl.className = 'plab-tunnel-border';

    wrap.append(mediaEl, dimEl, borderEl);
    tunnelStageEl.appendChild(wrap);
    return { wrap, mediaEl, dimEl, borderEl, caption: item.caption || '' };
  });

  // Slide espelho do Heroshot no final do túnel para devolver à Roleta com ZERO corte!
  const returnWrap = document.createElement('div');
  returnWrap.className = 'plab-tunnel-item';
  returnWrap.style.zIndex = String(15 + galleryItems.length);
  returnWrap.style.background = proj.hero.fallbackGradient || '#090c12';
  const returnMedia = createMediaElement(proj.hero, proj.hero.fallbackGradient);
  const returnVignette = document.createElement('div');
  returnVignette.style.cssText =
    'position:absolute;inset:0;background:radial-gradient(circle at 68% 48%,rgba(8,10,15,0.16) 0%,rgba(8,10,15,0.56) 65%,rgba(8,10,15,0.78) 100%);pointer-events:none;';
  returnWrap.append(returnMedia, returnVignette);
  tunnelStageEl.appendChild(returnWrap);

  tunnelItemsDOM.push({
    wrap: returnWrap,
    mediaEl: returnMedia,
    dimEl: null,
    borderEl: null,
    isReturnPortal: true,
    caption: '',
  });

  // Stop 0 = Capa | Stop 1 = Tela Branca | Stops 2..(M+1) = Galeria | Stop M+2 = Loop p/ Roleta
  caseMaxStop = galleryItems.length + 2;
}

// ============================================================================
// 3. TRANSIÇÕES: ENTRADA SEM QUEBRA, RETORNO NO FIM E BOTÃO VOLTAR COM WARP
// ============================================================================
function enterCaseSeamless() {
  if (mode !== 'selector') return;
  const proj = LAB_PROJECTS[activeIndex];
  populateCaseDOM(proj);

  caseProgress = 0;
  caseTarget = 0;
  renderCaseFrame(0);

  mode = 'case';
  document.body.classList.add('in-case-mode');
  document.body.dataset.labInk = 'light';
}

function finishSeamlessLoopToSelector() {
  if (mode !== 'case') return;
  // Pausa vídeos internos do túnel antes de devolver o controle à Roleta
  tunnelItemsDOM.forEach(({ mediaEl }) => {
    if (mediaEl?.tagName === 'VIDEO') mediaEl.pause();
  });

  mode = 'selector';
  caseProgress = 0;
  caseTarget = 0;
  document.body.dataset.labInk = 'light';
  document.body.classList.remove('in-case-mode');
  applyActiveProjectHero(activeIndex, true);
}

/**
 * Captura o estado visual exato do Lab em uma CanvasTexture para o Warp & Release
 */
function captureLabSnapshot({ forSelector = false } = {}) {
  const w = Math.max(2, window.innerWidth);
  const h = Math.max(2, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  const c = document.createElement('canvas');
  c.width = Math.floor(w * dpr);
  c.height = Math.floor(h * dpr);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);

  // Se estiver na Tela Editorial Branca (Stop ~1) e capturando a saída:
  if (!forSelector && caseProgress > 0.55 && caseProgress < 1.65) {
    ctx.fillStyle = '#f4f2ed';
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = '#080a0f';
    ctx.fillRect(0, 0, w, h);
  }

  // Desenha mídias visíveis nas posições e escalas atuais
  const rootScope = forSelector ? heroBgEl : document.getElementById('plab-stage');
  rootScope.querySelectorAll('video, img').forEach((el) => {
    const st = getComputedStyle(el);
    const parentSt = el.parentElement ? getComputedStyle(el.parentElement) : st;
    if (st.display === 'none' || parentSt.display === 'none' || parseFloat(parentSt.opacity) <= 0.02) return;
    if (!forSelector && el.closest('#plabTopbar')) return;

    const r = el.getBoundingClientRect();
    if (r.width <= 2 || r.height <= 2) return;

    const mw = el.tagName === 'VIDEO' ? el.videoWidth : el.naturalWidth;
    const mh = el.tagName === 'VIDEO' ? el.videoHeight : el.naturalHeight;
    if (!mw || !mh) return;

    ctx.save();
    ctx.globalAlpha = clamp(parseFloat(parentSt.opacity) || 1, 0, 1);
    const mRatio = mw / mh;
    const bRatio = r.width / r.height;
    let sx = 0, sy = 0, sw = mw, sh = mh;
    if (mRatio > bRatio) {
      sw = mh * bRatio;
      sx = (mw - sw) * 0.5;
    } else {
      sh = mw / bRatio;
      sy = (mh - sh) * 0.5;
    }
    ctx.drawImage(el, sx, sy, sw, sh, r.left, r.top, r.width, r.height);
    ctx.restore();
  });

  if (forSelector) {
    ctx.fillStyle = 'rgba(8, 10, 15, 0.52)';
    ctx.fillRect(0, 0, w, h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

function backToSelectorWithWarp() {
  if (mode !== 'case') return;

  if (!hasWebGL || !opticalEngine.masterRenderer) {
    finishSeamlessLoopToSelector();
    return;
  }

  mode = 'warping';
  const fromTex = captureLabSnapshot({ forSelector: false });
  const toTex = captureLabSnapshot({ forSelector: true });

  playTransitionSound();
  document.body.classList.add('is-warping');
  opticalEngine.onResize();
  opticalEngine.setActive(true);

  opticalEngine.transitionTextureToTexture(
    fromTex,
    toTex,
    -1,
    () => {
      tunnelItemsDOM.forEach(({ mediaEl }) => {
        if (mediaEl?.tagName === 'VIDEO') mediaEl.pause();
      });
      document.body.dataset.labInk = 'light';
      document.body.classList.remove('in-case-mode');
      applyActiveProjectHero(activeIndex, true);
    },
    () => {
      fromTex.dispose();
      toTex.dispose();
      opticalEngine.setActive(false);
      document.body.classList.remove('is-warping');
      mode = 'selector';
    }
  );
}

btnOpenCase.addEventListener('click', enterCaseSeamless);
btnBackWarp.addEventListener('click', backToSelectorWithWarp);

// ============================================================================
// 4. COREOGRAFIA CONTÍNUA DO CASE (Capa -> Branco -> Caixa 0..100% -> Túnel)
// ============================================================================
function renderCaseFrame(p) {
  const M = Math.max(1, tunnelItemsDOM.length - 1); // Quantidade real de mídias na galeria

  // A. Stop 0 -> 1: Capa recua sutilmente enquanto a Tela Editorial Branca sobe cobrindo tudo
  const whiteEnter = smoothstep(p, 0.04, 0.96);
  coverEl.style.opacity = (1 - smoothstep(p, 0.0, 0.65)).toFixed(3);
  coverEl.style.transform = `translate3d(0, ${(-whiteEnter * 48).toFixed(1)}px, 0)`;

  const whiteY = (1 - whiteEnter) * 100;
  const whiteRecedeScale = 1 - smoothstep(p, 1.0, 2.0) * 0.045;
  whiteScreenEl.style.transform = `translate3d(0, ${whiteY.toFixed(2)}%, 0) scale(${whiteRecedeScale.toFixed(4)})`;
  whiteScreenEl.style.display = p > 2.05 ? 'none' : 'flex';

  // Inverte automaticamente a cor do cursor e do botão Voltar sobre a tela branca!
  const isWhiteDominant = p > 0.52 && p < 1.72;
  document.body.dataset.labInk = isWhiteDominant ? 'dark' : 'light';

  // B. Stops 1 -> M+2: Caixa crescendo do zero (Stop 1->2) + Túnel (Stops 2..M+1) + Portal Final (M+1..M+2)
  const g = p - 1.0; // g = 0 na Tela Branca; g = 1 no Item 01 100%; g = 2 no Item 02 no centro...
  const FRAME_SCALE = 0.625; // Exatamente 50u de 80u (50 / 80 = 0.625)!

  // Atualiza Contador Simples (01 / M)
  if (g > 0.55 && g < M + 0.55) {
    galleryHudEl.classList.add('is-visible');
    const currentMediaNum = clamp(Math.round(g), 1, M);
    galleryCounterEl.textContent = `${String(currentMediaNum).padStart(2, '0')} / ${String(M).padStart(2, '0')}`;
    galleryCaptionEl.textContent = tunnelItemsDOM[currentMediaNum - 1]?.caption || '';
  } else {
    galleryHudEl.classList.remove('is-visible');
  }

  tunnelItemsDOM.forEach((item, i) => {
    const { wrap, mediaEl, dimEl, borderEl, isReturnPortal } = item;

    // Portal final (g: M -> M + 1): Heroshot emerge do centro até 100% e devolve à Roleta!
    if (isReturnPortal) {
      if (g <= M + 0.02) {
        wrap.style.display = 'none';
        if (mediaEl?.tagName === 'VIDEO') mediaEl.pause();
        return;
      }
      wrap.style.display = 'block';
      const tEnd = smoothstep(g, M + 0.02, M + 0.98);
      const scale = 0.24 + 0.76 * tEnd;
      const radius = (1 - tEnd) * 10;
      wrap.style.opacity = smoothstep(g, M + 0.02, M + 0.32).toFixed(3);
      wrap.style.transform = `scale3d(${scale.toFixed(4)}, ${scale.toFixed(4)}, 1)`;
      wrap.style.borderRadius = `${radius.toFixed(1)}px`;
      if (mediaEl?.tagName === 'VIDEO') mediaEl.play().catch(() => {});
      return;
    }

    // Item 0 (Primeiro item da galeria): Cresce do ZERO do centro (g: 0 -> 1) cobrindo toda a tela branca!
    if (i === 0) {
      if (g <= 0.002 || g >= 3.05) {
        wrap.style.display = 'none';
        if (mediaEl?.tagName === 'VIDEO') mediaEl.pause();
        return;
      }
      wrap.style.display = 'block';
      if (mediaEl?.tagName === 'VIDEO') mediaEl.play().catch(() => {});

      let scale = 1;
      let dim = 0;
      let radius = 0;

      if (g <= 1.0) {
        const tGrow = smoothstep(g, 0.0, 1.0);
        scale = tGrow;
        radius = (1 - tGrow) * 12;
      } else if (g <= 2.0) {
        // Vira fundo do túnel enquanto o Item 2 vem para o meio
        const tBg = smoothstep(g, 1.0, 2.0);
        scale = 1.0 + tBg * 0.10;
        dim = tBg * 0.56;
      } else {
        const tOut = smoothstep(g, 2.0, 3.0);
        scale = 1.10 + tOut * 0.14;
        dim = 0.56 + tOut * 0.25;
      }

      wrap.style.opacity = '1';
      wrap.style.transform = `scale3d(${scale.toFixed(4)}, ${scale.toFixed(4)}, 1)`;
      wrap.style.borderRadius = `${radius.toFixed(1)}px`;
      if (dimEl) dimEl.style.opacity = dim.toFixed(3);
      if (borderEl) borderEl.style.opacity = '0';
      return;
    }

    // Itens i >= 1: Emergem do túnel para o Frame Central (g: i -> i+1) e depois expandem virando Fundo (g: i+1 -> i+2)!
    const startG = i + 0.04;
    const endG = i + 3.05;

    if (g <= startG || g >= endG) {
      wrap.style.display = 'none';
      if (mediaEl?.tagName === 'VIDEO') mediaEl.pause();
      return;
    }

    wrap.style.display = 'block';
    if (mediaEl?.tagName === 'VIDEO') mediaEl.play().catch(() => {});

    let scale = FRAME_SCALE;
    let opacity = 1;
    let dim = 0;
    let borderAlpha = 0;
    let radius = 0;

    if (g <= i + 1.0) {
      // Vem do fundo central até estacionar no Frame do meio (50u)
      const tIn = smoothstep(g, startG, i + 1.0);
      scale = 0.22 + (FRAME_SCALE - 0.22) * tIn;
      opacity = smoothstep(g, startG, i + 0.38);
      borderAlpha = tIn;
      radius = 8;
    } else if (g <= i + 2.0) {
      // A imagem que estava no meio expande (0.625 -> 1.08) e vira o novo fundo do túnel!
      const tExpand = smoothstep(g, i + 1.0, i + 1.72);
      const tTunnel = smoothstep(g, i + 1.25, i + 2.0);
      scale = FRAME_SCALE + (1.0 - FRAME_SCALE) * tExpand + tTunnel * 0.09;
      dim = tTunnel * 0.56;
      borderAlpha = 1 - tExpand;
      radius = (1 - tExpand) * 8;
    } else {
      const tPast = smoothstep(g, i + 2.0, i + 3.0);
      scale = 1.09 + tPast * 0.15;
      dim = 0.56 + tPast * 0.25;
    }

    wrap.style.opacity = opacity.toFixed(3);
    wrap.style.transform = `scale3d(${scale.toFixed(4)}, ${scale.toFixed(4)}, 1)`;
    wrap.style.borderRadius = `${radius.toFixed(1)}px`;
    if (dimEl) dimEl.style.opacity = dim.toFixed(3);
    if (borderEl) borderEl.style.opacity = borderAlpha.toFixed(3);
  });
}

// ============================================================================
// 5. INPUTS DE SCROLL, ARRASTO E TECLADO + LOOP PRINCIPAL 60/120 FPS
// ============================================================================
window.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    if (mode === 'warping') return;

    const normDelta = clamp(e.deltaY, -120, 120) / 100;

    if (mode === 'selector') {
      wheelTarget = clamp(wheelTarget + normDelta * 0.45, -0.35, LAB_PROJECTS.length - 0.65);
      clearTimeout(wheelSnapTimer);
      wheelSnapTimer = setTimeout(() => {
        wheelTarget = clamp(Math.round(wheelTarget), 0, LAB_PROJECTS.length - 1);
      }, 140);
    } else if (mode === 'case') {
      // Limita o avanço máximo por gesto para nunca pular a Tela Branca ou itens do túnel acidentalmente
      const nextRaw = caseTarget + normDelta * 0.48;
      caseTarget = clamp(nextRaw, 0, Math.min(caseMaxStop, caseProgress + 1.18));

      clearTimeout(caseSnapTimer);
      caseSnapTimer = setTimeout(() => {
        caseTarget = clamp(Math.round(caseTarget), 0, caseMaxStop);
      }, 150);
    }
  },
  { passive: false }
);

// Arrasto vertical com mouse/touch na Roleta
let dragStartY = null;
let dragStartTarget = 0;
window.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, a')) return;
  dragStartY = e.clientY;
  dragStartTarget = mode === 'selector' ? wheelTarget : caseTarget;
});
window.addEventListener('pointermove', (e) => {
  if (dragStartY === null || mode === 'warping') return;
  const dy = (dragStartY - e.clientY) / 160;
  if (mode === 'selector') {
    wheelTarget = clamp(dragStartTarget + dy, -0.35, LAB_PROJECTS.length - 0.65);
  } else if (mode === 'case') {
    caseTarget = clamp(dragStartTarget + dy, 0, caseMaxStop);
  }
});
window.addEventListener('pointerup', () => {
  if (dragStartY === null) return;
  dragStartY = null;
  if (mode === 'selector') {
    wheelTarget = clamp(Math.round(wheelTarget), 0, LAB_PROJECTS.length - 1);
  } else if (mode === 'case') {
    caseTarget = clamp(Math.round(caseTarget), 0, caseMaxStop);
  }
});

// Setas do teclado e tecla [T] para carregar pasta /assets/teste
window.addEventListener('keydown', (e) => {
  if (mode === 'warping') return;

  if (e.key === 't' || e.key === 'T') {
    fileInputEl.click();
    return;
  }

  if (mode === 'selector') {
    if (e.key === 'ArrowDown') wheelTarget = clamp(Math.round(wheelTarget) + 1, 0, LAB_PROJECTS.length - 1);
    if (e.key === 'ArrowUp') wheelTarget = clamp(Math.round(wheelTarget) - 1, 0, LAB_PROJECTS.length - 1);
    if (e.key === 'Enter') enterCaseSeamless();
  } else if (mode === 'case') {
    if (e.key === 'ArrowDown' || e.key === ' ') caseTarget = clamp(Math.round(caseTarget) + 1, 0, caseMaxStop);
    if (e.key === 'ArrowUp') caseTarget = clamp(Math.round(caseTarget) - 1, 0, caseMaxStop);
    if (e.key === 'Escape') backToSelectorWithWarp();
  }
});

// Cursor Customizado
let curX = window.innerWidth * 0.5, curY = window.innerHeight * 0.5;
let dotX = curX, dotY = curY;
window.addEventListener('pointermove', (e) => {
  curX = e.clientX;
  curY = e.clientY;
  cursorEl.classList.add('is-ready');
  cursorEl.classList.toggle('is-hover', Boolean(e.target?.closest?.('button, a')));
}, { passive: true });

// Loop Principal
function tick() {
  requestAnimationFrame(tick);

  // Cursor
  dotX += (curX - dotX) * 0.42;
  dotY += (curY - dotY) * 0.42;
  cursorEl.style.transform = `translate3d(${dotX.toFixed(1)}px, ${dotY.toFixed(1)}px, 0) translate(-50%, -50%)`;

  // Física da Roleta
  if (mode === 'selector') {
    const prevWheel = wheelPos;
    wheelPos += (wheelTarget - wheelPos) * 0.12;

    const nearest = clamp(Math.round(wheelPos), 0, LAB_PROJECTS.length - 1);
    if (nearest !== activeIndex) {
      applyActiveProjectHero(nearest);
    }

    const isSettled = Math.abs(wheelTarget - wheelPos) < 0.045 && Math.abs(wheelPos - prevWheel) < 0.008;
    selectorDetailsEl.classList.toggle('is-spinning', !isSettled);

    // Posiciona os títulos em cilindro/roleta fiel à referência
    const stepPx = Math.min(72, window.innerHeight * 0.078);
    wheelItemEls.forEach((el, idx) => {
      const d = idx - wheelPos;
      const absD = Math.abs(d);
      const y = d * stepPx * (1 - Math.min(0.24, absD * 0.055));
      const scale = Math.max(0.46, 1 - absD * 0.21);
      const rotX = clamp(-d * 11, -38, 38);
      const opacity = absD < 0.15 ? 1 : Math.max(0.08, 0.52 * Math.exp(-absD * 0.48));

      el.style.transform = `translate3d(0, calc(-50% + ${y.toFixed(1)}px), 0) rotateX(${rotX.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
      el.style.opacity = opacity.toFixed(3);
      el.classList.toggle('is-center', idx === nearest && isSettled);
    });
  }

  // Física Contínua do Case
  if (mode === 'case') {
    caseProgress += (caseTarget - caseProgress) * 0.105;
    if (Math.abs(caseTarget - caseProgress) < 0.0008) {
      caseProgress = caseTarget;
    }

    renderCaseFrame(caseProgress);

    // Ao chegar ao fim do último slide de retorno, religa a Roleta sem nenhum corte!
    if (caseTarget === caseMaxStop && caseProgress >= caseMaxStop - 0.015) {
      finishSeamlessLoopToSelector();
    }
  }
}

// ============================================================================
// 6. DRAG & DROP OU SELETOR [T] PARA TESTAR OS ARQUIVOS REAIS DA IM MOTORS
// ============================================================================
function injectIMMotorsFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;

  const videos = files.filter((f) => f.type.startsWith('video/'));
  const images = files.filter((f) => f.type.startsWith('image/'));

  const imProject = LAB_PROJECTS.find((p) => p.slug === 'im-motors');
  if (!imProject) return;

  if (videos.length > 0) {
    imProject.hero = {
      type: 'video',
      src: URL.createObjectURL(videos[0]),
      poster: images[0] ? URL.createObjectURL(images[0]) : '',
      fallbackGradient: imProject.hero.fallbackGradient,
    };
  } else if (images.length > 0) {
    imProject.hero = {
      type: 'image',
      src: URL.createObjectURL(images[0]),
      fallbackGradient: imProject.hero.fallbackGradient,
    };
  }

  const newGallery = [];
  videos.forEach((v, idx) => {
    newGallery.push({
      type: 'video',
      src: URL.createObjectURL(v),
      caption: `IM MOTORS · FILM ${String(idx + 1).padStart(2, '0')} (${v.name})`,
    });
  });
  images.forEach((img, idx) => {
    newGallery.push({
      type: 'image',
      src: URL.createObjectURL(img),
      caption: `IM MOTORS · STILL ${String(idx + 1).padStart(2, '0')} (${img.name})`,
    });
  });

  if (newGallery.length > 0) {
    imProject.gallery = newGallery;
  }

  const imIdx = LAB_PROJECTS.findIndex((p) => p.slug === 'im-motors');
  wheelPos = imIdx;
  wheelTarget = imIdx;
  activeIndex = imIdx;
  buildSelectorAndHeroes();

  if (mode === 'case') {
    populateCaseDOM(imProject);
    caseProgress = 0;
    caseTarget = 0;
    renderCaseFrame(0);
  }
}

btnLoadTestFiles.addEventListener('click', () => fileInputEl.click());
fileInputEl.addEventListener('change', (e) => injectIMMotorsFiles(e.target.files));

window.addEventListener('dragover', (e) => {
  e.preventDefault();
  document.body.classList.add('is-dragging-files');
});
window.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) document.body.classList.remove('is-dragging-files');
});
window.addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('is-dragging-files');
  if (e.dataTransfer?.files?.length) {
    injectIMMotorsFiles(e.dataTransfer.files);
  }
});

// Inicialização
buildSelectorAndHeroes();
tick();
import * as THREE from 'three-raw';
import { gsap } from 'gsap';
import { LAB_PROJECTS, INITIAL_PROJECT_INDEX } from './portfolioLabData.js';
import { opticalEngine, checkWebGLSupport } from '../core/opticalPostFX.js';
import { initUIAudio, playTransitionSound, playSliderHoverSound } from '../ui/uiAudio.js';

// ============================================================================
// CALIBRAÇÃO TÁTIL DO DETENT (HESITAÇÃO -> PONTO DE RETORNO -> SNAP)
// ============================================================================
export const SCROLL_DETENT_CONFIG = {
  breakThresholdPx: 115,   // Energia de rolagem necessária para romper o ponto de retorno
  maxResistancePull: 0.22, // Quanto a cena se move durante a hesitação antes de romper (22%)
  resistanceExponent: 1.45,// Curva de peso da resistência magnética
  reboundDelayMs: 185,     // Tempo sem rolar antes de puxar de volta caso não rompa o limite
  reboundDurationSec: 0.38,// Duração do retorno elástico ao ponto atual
  snapDurationSec: 0.68,   // Duração da transição animada após romper o ponto de retorno
  lockCooldownMs: 430,     // Janela mínima que absorve impulsos extras da mesma girada de mouse
};

function syncGridUnit() {
  const vw = document.documentElement.clientWidth || window.innerWidth;
  document.documentElement.style.setProperty('--u', `${vw / 80}px`);
}
syncGridUnit();
window.addEventListener('resize', syncGridUnit);

const labBus = { on() {}, emit() {} };
try {
  initUIAudio({ eventBus: labBus });
} catch (err) {
  console.warn('[Portfolio Lab] Inicialização de áudio ignorada:', err);
}

const warpCanvas = document.getElementById('plab-warp-canvas');
const hasWebGL = typeof checkWebGLSupport === 'function' ? checkWebGLSupport() : false;
if (hasWebGL && opticalEngine) {
  try {
    opticalEngine.init(warpCanvas, { startPaused: true });
  } catch (err) {
    console.warn('[Portfolio Lab] WebGL Warp indisponível:', err);
  }
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/**
 * Curva C1-contínua de Snap:
 * Fase 1 (0..24%): acelera suavemente ganhando velocidade ao sair da hesitação.
 * Fase 2 (24..100%): desliza rápido e pousa com precisão absoluta sem quicar.
 */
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

/**
 * Controlador Magnético de Snap (reutilizado na Roleta e nos Stops do Case)
 */
function createDetentController({
  initialIndex = 0,
  maxIndex = 0,
  snapDurationSec = SCROLL_DETENT_CONFIG.snapDurationSec,
  onCommitTarget = null,
  onSnapSettled = null,
}) {
  const state = {
    anchor: initialIndex,
    maxIndex,
    pos: initialIndex,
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
  };

  function clearTimersAndTweens() {
    clearTimeout(state.reboundTimer);
    state.reboundTimer = null;
    state.tween?.kill();
    state.tween = null;
  }

  function resetTo(index, newMax = state.maxIndex) {
    clearTimersAndTweens();
    state.maxIndex = newMax;
    state.anchor = clamp(index, 0, newMax);
    state.pos = state.anchor;
    state.rawAccum = 0;
    state.smoothTension = 0;
    state.isSnapping = false;
    state.isRebounding = false;
    state.gestureLocked = false;
  }

  function triggerRebound() {
    clearTimeout(state.reboundTimer);
    if (state.isSnapping) return;
    if (Math.abs(state.pos - state.anchor) < 0.0005 && Math.abs(state.rawAccum) < 0.5) {
      state.pos = state.anchor;
      state.rawAccum = 0;
      state.smoothTension = 0;
      return;
    }

    state.rawAccum = 0;
    state.smoothTension = 0;
    state.isRebounding = true;
    state.tween?.kill();
    state.tween = gsap.to(state, {
      pos: state.anchor,
      duration: SCROLL_DETENT_CONFIG.reboundDurationSec,
      ease: 'power3.out',
      onComplete: () => {
        state.pos = state.anchor;
        state.isRebounding = false;
      },
    });
  }

  function commitTo(nextIndex, { fromWheel = false, durationOverride = null } = {}) {
    const clamped = clamp(nextIndex, 0, state.maxIndex);
    if (clamped === state.anchor) {
      triggerRebound();
      return;
    }

    clearTimersAndTweens();
    const prevAnchor = state.anchor;
    state.anchor = clamped;
    state.rawAccum = 0;
    state.smoothTension = 0;
    state.isRebounding = false;
    state.isSnapping = true;

    if (fromWheel) {
      state.gestureLocked = true;
      state.lockReleaseTime = performance.now() + SCROLL_DETENT_CONFIG.lockCooldownMs;
    }

    onCommitTarget?.(clamped, prevAnchor);

    const dist = Math.abs(clamped - state.pos);
    const dur = durationOverride ?? clamp(snapDurationSec * (0.85 + Math.min(1.5, dist) * 0.15), 0.45, 0.92);

    state.tween = gsap.to(state, {
      pos: clamped,
      duration: dur,
      ease: slingshotSnapEase,
      onComplete: () => {
        state.pos = clamped;
        state.isSnapping = false;
        onSnapSettled?.(clamped);
      },
    });
  }

  function feedDelta(rawDeltaPx, { isDiscreteStep = false } = {}) {
    const now = performance.now();
    const absD = Math.abs(rawDeltaPx);
    const dtWheel = now - state.lastWheelTime;

    // Absorve cauda de inércia de mouse/trackpad após um snap para impedir saltos múltiplos
    if (state.gestureLocked) {
      if (now < state.lockReleaseTime) {
        state.lastWheelTime = now;
        state.lastAbsDelta = absD;
        return;
      }
      const isFreshFlick = dtWheel > 115 || absD > state.lastAbsDelta * 1.35 + 8;
      state.lastWheelTime = now;
      state.lastAbsDelta = absD;
      if (!isFreshFlick) return;
      state.gestureLocked = false;
    }

    state.lastWheelTime = now;
    state.lastAbsDelta = absD;

    if (state.isSnapping) return;

    if (state.isRebounding) {
      state.tween?.kill();
      state.isRebounding = false;
    }

    // Se inverter o sentido no meio da puxada, zera a tensão acumulada para resposta imediata
    if (state.rawAccum !== 0 && Math.sign(rawDeltaPx) !== Math.sign(state.rawAccum)) {
      state.rawAccum = 0;
    }

    state.rawAccum += rawDeltaPx;
    const dir = Math.sign(state.rawAccum);
    const targetCandidate = state.anchor + dir;
    const atBoundary = targetCandidate < 0 || targetCandidate > state.maxIndex;

    // Nas extremidades (primeiro/último item), aplica apenas leve resistência elástica e volta
    if (atBoundary) {
      state.rawAccum = clamp(state.rawAccum, -SCROLL_DETENT_CONFIG.breakThresholdPx * 0.6, SCROLL_DETENT_CONFIG.breakThresholdPx * 0.6);
      clearTimeout(state.reboundTimer);
      state.reboundTimer = setTimeout(triggerRebound, SCROLL_DETENT_CONFIG.reboundDelayMs);
      return;
    }

    // Verifica se rompeu o ponto de retorno!
    if (Math.abs(state.rawAccum) >= SCROLL_DETENT_CONFIG.breakThresholdPx || isDiscreteStep) {
      commitTo(targetCandidate, { fromWheel: !isDiscreteStep });
      return;
    }

    // Caso ainda não tenha rompido, agenda o retorno elástico se o usuário parar de rolar
    clearTimeout(state.reboundTimer);
    state.reboundTimer = setTimeout(triggerRebound, SCROLL_DETENT_CONFIG.reboundDelayMs);
  }

  function updateFrame() {
    if (!state.isSnapping && !state.isRebounding) {
      const targetTension = clamp(state.rawAccum / SCROLL_DETENT_CONFIG.breakThresholdPx, -1, 1);
      state.smoothTension += (targetTension - state.smoothTension) * 0.28;

      if (Math.abs(state.smoothTension) < 0.0005 && state.rawAccum === 0) {
        state.smoothTension = 0;
        state.pos = state.anchor;
      } else {
        const dir = Math.sign(state.smoothTension);
        const targetCandidate = state.anchor + dir;
        const atBoundary = targetCandidate < 0 || targetCandidate > state.maxIndex;
        const pullMax = atBoundary ? 0.06 : SCROLL_DETENT_CONFIG.maxResistancePull;
        const mag = Math.pow(Math.abs(state.smoothTension), SCROLL_DETENT_CONFIG.resistanceExponent);
        state.pos = state.anchor + dir * pullMax * mag;
      }
    }
    return state.pos;
  }

  return {
    state,
    resetTo,
    commitTo,
    feedDelta,
    triggerRebound,
    updateFrame,
  };
}

// ============================================================================
// REFERÊNCIAS DOM & ESTADO PRINCIPAL
// ============================================================================
const heroBgEl = document.getElementById('plabHeroBg');
const selectorDetailsEl = document.getElementById('plabSelectorDetails');
const selectorCounterEl = document.getElementById('plabSelectorCounter');
const selectorDescEl = document.getElementById('plabSelectorDesc');
const wheelListEl = document.getElementById('plabWheelList');
const btnOpenCase = document.getElementById('btnOpenCase');
const btnOpenCaseLabel = document.getElementById('btnOpenCaseLabel');
const btnBackWarp = document.getElementById('btnBackWarp');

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

let mode = 'selector'; // 'selector' | 'case' | 'warping'
let activeIndex = INITIAL_PROJECT_INDEX;
let heroSlides = [];
let wheelItemEls = [];
let tunnelItemsDOM = [];
let lastRenderedCasePos = -999;

// Controlador da Roleta de Projetos
const wheelStepper = createDetentController({
  initialIndex: INITIAL_PROJECT_INDEX,
  maxIndex: LAB_PROJECTS.length - 1,
  snapDurationSec: 0.62,
  onCommitTarget: (nextIdx) => {
    selectorDetailsEl.classList.add('is-snapping');
    applyActiveProjectHero(nextIdx);
  },
  onSnapSettled: () => {
    selectorDetailsEl.classList.remove('is-snapping');
  },
});

// Controlador dos Stops Internos do Case
const caseStepper = createDetentController({
  initialIndex: 0,
  maxIndex: 5,
  snapDurationSec: SCROLL_DETENT_CONFIG.snapDurationSec,
  onSnapSettled: (settledStop) => {
    if (mode === 'case' && settledStop === caseStepper.state.maxIndex) {
      finishSeamlessLoopToSelector();
    }
  },
});

// ============================================================================
// 1. HEROSHOTS & ROLETA DE 12 PROJETOS (COM PRÉ-DECODIFICAÇÃO GPU)
// ============================================================================
function setVideoPlayback(mediaObj, shouldPlay) {
  if (!mediaObj || !mediaObj.el || mediaObj.el.tagName !== 'VIDEO') return;
  if (shouldPlay && !mediaObj.isPlaying) {
    mediaObj.isPlaying = true;
    mediaObj.el.play().catch(() => {
      mediaObj.isPlaying = false;
    });
  } else if (!shouldPlay && mediaObj.isPlaying) {
    mediaObj.isPlaying = false;
    mediaObj.el.pause();
  }
}

function createMediaWrapper(mediaSpec) {
  if (!mediaSpec || mediaSpec.type === 'none' || !mediaSpec.src) return null;

  if (mediaSpec.type === 'video') {
    const vid = document.createElement('video');
    vid.muted = true;
    vid.defaultMuted = true;
    vid.loop = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    if (mediaSpec.poster) vid.poster = mediaSpec.poster;
    vid.src = mediaSpec.src;
    vid.addEventListener('error', () => {
      vid.style.visibility = 'hidden';
    });
    return { el: vid, isPlaying: false };
  }

  const img = document.createElement('img');
  img.decoding = 'async';
  img.loading = 'eager';
  img.src = mediaSpec.src;
  img.alt = mediaSpec.caption || '';
  img.addEventListener('error', () => {
    img.style.visibility = 'hidden';
  });
  // Pré-decodifica o PNG em VRAM antes do scroll chegar nele (elimina flashes pretos/brancos!)
  if (typeof img.decode === 'function') {
    img.decode().catch(() => {});
  }
  return { el: img, isPlaying: false };
}

function buildSelectorAndHeroes() {
  heroBgEl.innerHTML = '';
  wheelListEl.innerHTML = '';

  heroSlides = LAB_PROJECTS.map((proj, idx) => {
    const slide = document.createElement('div');
    slide.className = 'plab-hero-slide';
    slide.style.background = proj.hero?.fallbackGradient || '#0c1017';

    const mediaObj = createMediaWrapper(proj.hero);
    if (mediaObj) slide.appendChild(mediaObj.el);
    heroBgEl.appendChild(slide);

    return { slide, mediaObj, idx };
  });

  wheelItemEls = LAB_PROJECTS.map((proj, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'plab-wheel-item';

    const badgeText = proj.hasCase ? `CASE · ${String(proj.gallery.length).padStart(2, '0')}` : 'EM BREVE';
    btn.innerHTML = `
      <span class="plab-wheel-title">${proj.title}</span>
      <span class="plab-wheel-badge">${badgeText}</span>
    `;

    btn.addEventListener('click', () => {
      if (mode !== 'selector') return;
      if (idx === wheelStepper.state.anchor && !wheelStepper.state.isSnapping) {
        if (proj.hasCase) enterCaseSeamless();
      } else {
        wheelStepper.commitTo(idx, { fromWheel: false, durationOverride: 0.68 });
      }
    });

    wheelListEl.appendChild(btn);
    return btn;
  });

  applyActiveProjectHero(activeIndex, true);
}

function applyActiveProjectHero(nextIdx, force = false) {
  if (!force && nextIdx === activeIndex) return;
  activeIndex = nextIdx;
  if (!force) {
    try { playSliderHoverSound(); } catch {}
  }

  const totalStr = String(LAB_PROJECTS.length).padStart(2, '0');
  const curStr = String(activeIndex + 1).padStart(2, '0');
  selectorCounterEl.textContent = `PROJETOS ${curStr}/${totalStr}`;

  heroSlides.forEach(({ slide, mediaObj }, i) => {
    const isCurrent = i === activeIndex;
    slide.classList.toggle('is-active', isCurrent);
    setVideoPlayback(mediaObj, isCurrent);
  });

  const proj = LAB_PROJECTS[activeIndex];
  selectorDescEl.textContent = proj.selectorBrief || '';

  if (proj.hasCase) {
    btnOpenCase.classList.remove('is-disabled');
    btnOpenCaseLabel.textContent = 'ABRIR CASE';
  } else {
    btnOpenCase.classList.add('is-disabled');
    btnOpenCaseLabel.textContent = 'CASE EM BREVE';
  }
}

// ============================================================================
// 2. MONTAGEM DO CONTEÚDO INTERNO DO CASE (IM MOTORS)
// ============================================================================
function populateCaseDOM(proj) {
  coverEyebrow.textContent = `${proj.client} · ${proj.year} · ${proj.scope}`;
  coverTitle.textContent = proj.title;
  coverShort.textContent = proj.coverShort;

  edHeadline.textContent = proj.headline;
  edMeta.innerHTML = `
    <div><small>CLIENTE</small><strong>${proj.client}</strong></div>
    <div><small>ANO</small><strong>${proj.year}</strong></div>
    <div><small>ESCOPO</small><strong>${proj.scope}</strong></div>
  `;
  edChallenge.textContent = proj.challenge;
  edProcess.textContent = proj.process;
  edResult.textContent = proj.result;

  tunnelStageEl.innerHTML = '';
  const galleryItems = proj.gallery || [];

  tunnelItemsDOM = galleryItems.map((item, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'plab-tunnel-item';
    wrap.style.zIndex = String(10 + i);

    const mediaObj = createMediaWrapper(item);
    const dimEl = document.createElement('div');
    dimEl.className = 'plab-tunnel-dim';
    const borderEl = document.createElement('div');
    borderEl.className = 'plab-tunnel-border';

    if (mediaObj) wrap.appendChild(mediaObj.el);
    wrap.append(dimEl, borderEl);
    tunnelStageEl.appendChild(wrap);
    return { wrap, mediaObj, dimEl, borderEl, caption: item.caption || '' };
  });

  // Portal final idêntico ao Heroshot para retorno sem corte à Roleta
  const returnWrap = document.createElement('div');
  returnWrap.className = 'plab-tunnel-item';
  returnWrap.style.zIndex = String(15 + galleryItems.length);
  returnWrap.style.background = proj.hero?.fallbackGradient || '#090c12';
  const returnMediaObj = createMediaWrapper(proj.hero);
  const returnVignette = document.createElement('div');
  returnVignette.style.cssText =
    'position:absolute;inset:0;background:radial-gradient(circle at 68% 48%,rgba(8,10,15,0.14) 0%,rgba(8,10,15,0.54) 65%,rgba(8,10,15,0.78) 100%);pointer-events:none;';
  if (returnMediaObj) returnWrap.appendChild(returnMediaObj.el);
  returnWrap.appendChild(returnVignette);
  tunnelStageEl.appendChild(returnWrap);

  tunnelItemsDOM.push({
    wrap: returnWrap,
    mediaObj: returnMediaObj,
    dimEl: null,
    borderEl: null,
    isReturnPortal: true,
    caption: '',
  });

  const maxStop = galleryItems.length + 2;
  caseStepper.resetTo(0, maxStop);
  lastRenderedCasePos = -999;
}

// ============================================================================
// 3. ENTRADA SEM QUEBRA, LOOP FINAL E BOTÃO VOLTAR COM WARP
// ============================================================================
function enterCaseSeamless() {
  if (mode !== 'selector') return;
  const proj = LAB_PROJECTS[activeIndex];
  if (!proj?.hasCase) return;

  populateCaseDOM(proj);
  renderCaseFrame(0);

  mode = 'case';
  document.body.classList.add('in-case-mode');
  document.body.dataset.labInk = 'light';
}

function finishSeamlessLoopToSelector() {
  if (mode !== 'case') return;
  tunnelItemsDOM.forEach(({ mediaObj }) => setVideoPlayback(mediaObj, false));

  mode = 'selector';
  caseStepper.resetTo(0, caseStepper.state.maxIndex);
  lastRenderedCasePos = -999;
  document.body.dataset.labInk = 'light';
  document.body.classList.remove('in-case-mode');
  selectorDetailsEl.classList.remove('is-snapping');
  applyActiveProjectHero(activeIndex, true);
}

function captureLabSnapshot({ forSelector = false } = {}) {
  const w = Math.max(2, window.innerWidth);
  const h = Math.max(2, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  const c = document.createElement('canvas');
  c.width = Math.floor(w * dpr);
  c.height = Math.floor(h * dpr);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);

  const curP = caseStepper.state.pos;
  if (!forSelector && curP > 0.55 && curP < 1.65) {
    ctx.fillStyle = '#f4f2ed';
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = '#080a0f';
    ctx.fillRect(0, 0, w, h);
  }

  const rootScope = forSelector ? heroBgEl : document.getElementById('plab-stage');
  rootScope.querySelectorAll('video, img').forEach((el) => {
    const st = getComputedStyle(el);
    const parentSt = el.parentElement ? getComputedStyle(el.parentElement) : st;
    if (
      st.visibility === 'hidden' ||
      parentSt.visibility === 'hidden' ||
      parseFloat(parentSt.opacity) <= 0.02
    ) {
      return;
    }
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
    ctx.fillStyle = 'rgba(8, 10, 15, 0.50)';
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

  if (
    !hasWebGL ||
    !opticalEngine?.masterRenderer ||
    typeof opticalEngine.transitionTextureToTexture !== 'function'
  ) {
    finishSeamlessLoopToSelector();
    return;
  }

  mode = 'warping';
  const fromTex = captureLabSnapshot({ forSelector: false });
  const toTex = captureLabSnapshot({ forSelector: true });

  try { playTransitionSound(); } catch {}
  document.body.classList.add('is-warping');
  opticalEngine.onResize();
  opticalEngine.setActive(true);

  opticalEngine.transitionTextureToTexture(
    fromTex,
    toTex,
    -1,
    () => {
      tunnelItemsDOM.forEach(({ mediaObj }) => setVideoPlayback(mediaObj, false));
      caseStepper.resetTo(0, caseStepper.state.maxIndex);
      lastRenderedCasePos = -999;
      document.body.dataset.labInk = 'light';
      document.body.classList.remove('in-case-mode');
      selectorDetailsEl.classList.remove('is-snapping');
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
// 4. RENDERIZAÇÃO CONTÍNUA DO CASE (SEM DEADZONES NEM DESCARTE DE GPU)
// ============================================================================
function renderCaseFrame(p) {
  const M = Math.max(1, tunnelItemsDOM.length - 1);

  // Stop 0 -> 1: Capa recua enquanto a Tela Editorial Branca sobe imediatamente desde 0%
  const tWhite = clamp(p, 0, 1);
  const coverAlpha = clamp(1 - tWhite * 1.45, 0, 1);
  coverEl.style.visibility = coverAlpha <= 0.002 ? 'hidden' : 'visible';
  coverEl.style.opacity = coverAlpha.toFixed(3);
  coverEl.style.transform = `translate3d(0, ${(-tWhite * 64).toFixed(1)}px, 0)`;

  if (p <= 0.001 || p >= 2.02) {
    whiteScreenEl.style.visibility = 'hidden';
    whiteScreenEl.style.opacity = '0';
  } else {
    whiteScreenEl.style.visibility = 'visible';
    whiteScreenEl.style.opacity = '1';
    const whiteY = (1 - tWhite) * 100;
    const whiteRecede = 1 - clamp(p - 1, 0, 1) * 0.048;
    whiteScreenEl.style.transform = `translate3d(0, ${whiteY.toFixed(2)}%, 0) scale(${whiteRecede.toFixed(4)})`;
  }

  // Inverte cor do cursor e do botão Voltar apenas com base na faixa consolidada da tela branca
  const isWhiteDominant = p > 0.58 && p < 1.62;
  document.body.dataset.labInk = isWhiteDominant ? 'dark' : 'light';

  // Stops 1..(M+2): g = 0 na Tela Branca | g = 1..M nos itens da galeria | g = M+1 no Portal Final
  const g = p - 1.0;
  const FRAME_SCALE = 0.625; // 50u de 80u

  // Contador simples ancorado ao stop confirmado para nunca oscilar
  const committedGalleryIdx = caseStepper.state.anchor - 1;
  if (g > 0.45 && g < M + 0.65 && committedGalleryIdx >= 1 && committedGalleryIdx <= M) {
    galleryHudEl.classList.add('is-visible');
    galleryCounterEl.textContent = `${String(committedGalleryIdx).padStart(2, '0')} / ${String(M).padStart(2, '0')}`;
    galleryCaptionEl.textContent = tunnelItemsDOM[committedGalleryIdx - 1]?.caption || '';
  } else {
    galleryHudEl.classList.remove('is-visible');
  }

  tunnelItemsDOM.forEach((item, i) => {
    const { wrap, mediaObj, dimEl, borderEl, isReturnPortal } = item;

    // Portal Final (g: M -> M + 1): Heroshot cresce do centro até 100% e devolve à Roleta
    if (isReturnPortal) {
      if (g <= M + 0.002) {
        wrap.style.visibility = 'hidden';
        wrap.style.opacity = '0';
        setVideoPlayback(mediaObj, false);
        return;
      }
      const u = clamp(g - M, 0, 1);
      const scale = 0.20 + 0.80 * u;
      const alpha = clamp(u * 3.4, 0, 1);
      const radius = (1 - u) * 10;

      wrap.style.visibility = 'visible';
      wrap.style.opacity = alpha.toFixed(3);
      wrap.style.transform = `scale3d(${scale.toFixed(4)}, ${scale.toFixed(4)}, 1)`;
      wrap.style.borderRadius = `${radius.toFixed(1)}px`;
      setVideoPlayback(mediaObj, true);
      return;
    }

    // Item 0 (Primeiro item da galeria): nasce do ZERO no centro (g: 0 -> 1) até cobrir 100% da tela branca
    if (i === 0) {
      if (g <= 0.002 || g >= 3.02) {
        wrap.style.visibility = 'hidden';
        wrap.style.opacity = '0';
        setVideoPlayback(mediaObj, false);
        return;
      }

      let scale = 1;
      let alpha = 1;
      let dim = 0;
      let radius = 0;

      if (g <= 1.0) {
        const u = clamp(g, 0, 1);
        scale = Math.max(0.001, u);
        alpha = clamp(u * 5.0, 0, 1);
        radius = (1 - u) * 12;
      } else if (g <= 2.0) {
        const u = g - 1.0;
        scale = 1.0 + u * 0.10;
        dim = u * 0.56;
      } else {
        const u = clamp(g - 2.0, 0, 1);
        scale = 1.10 + u * 0.14;
        dim = 0.56 + u * 0.26;
      }

      wrap.style.visibility = 'visible';
      wrap.style.opacity = alpha.toFixed(3);
      wrap.style.transform = `scale3d(${scale.toFixed(4)}, ${scale.toFixed(4)}, 1)`;
      wrap.style.borderRadius = `${radius.toFixed(1)}px`;
      if (dimEl) dimEl.style.opacity = dim.toFixed(3);
      if (borderEl) borderEl.style.opacity = '0';
      setVideoPlayback(mediaObj, true);
      return;
    }

    // Itens i >= 1: emergem no centro (g: i -> i+1) e expandem virando fundo do próximo (g: i+1 -> i+2)
    if (g <= i + 0.002 || g >= i + 3.02) {
      wrap.style.visibility = 'hidden';
      wrap.style.opacity = '0';
      setVideoPlayback(mediaObj, false);
      return;
    }

    let scale = FRAME_SCALE;
    let alpha = 1;
    let dim = 0;
    let borderAlpha = 0;
    let radius = 0;

    if (g <= i + 1.0) {
      const u = clamp(g - i, 0, 1);
      scale = 0.20 + (FRAME_SCALE - 0.20) * u;
      alpha = clamp(u * 3.2, 0, 1);
      borderAlpha = u;
      radius = 8;
    } else if (g <= i + 2.0) {
      const u = g - (i + 1.0);
      const expandU = clamp(u * 1.25, 0, 1);
      scale = FRAME_SCALE + (1.0 - FRAME_SCALE) * expandU + u * 0.09;
      dim = u * 0.56;
      borderAlpha = 1 - expandU;
      radius = (1 - expandU) * 8;
    } else {
      const u = clamp(g - (i + 2.0), 0, 1);
      scale = 1.09 + u * 0.15;
      dim = 0.56 + u * 0.26;
    }

    wrap.style.visibility = 'visible';
    wrap.style.opacity = alpha.toFixed(3);
    wrap.style.transform = `scale3d(${scale.toFixed(4)}, ${scale.toFixed(4)}, 1)`;
    wrap.style.borderRadius = `${radius.toFixed(1)}px`;
    if (dimEl) dimEl.style.opacity = dim.toFixed(3);
    if (borderEl) borderEl.style.opacity = borderAlpha.toFixed(3);
    setVideoPlayback(mediaObj, true);
  });
}

// ============================================================================
// 5. INPUTS DE WHEEL, DRAG E TECLADO + LOOP PRINCIPAL ESTÁVEL
// ============================================================================
window.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    if (mode === 'warping') return;

    // Normaliza delta de linha (Firefox) ou pixel (Chrome/Edge/Trackpad)
    const rawPx = e.deltaMode === 1 ? e.deltaY * 38 : clamp(e.deltaY, -135, 135);
    if (Math.abs(rawPx) < 0.5) return;

    if (mode === 'selector') {
      wheelStepper.feedDelta(rawPx);
    } else if (mode === 'case') {
      caseStepper.feedDelta(rawPx);
    }
  },
  { passive: false }
);

let lastDragY = null;
window.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, a')) return;
  lastDragY = e.clientY;
});
window.addEventListener('pointermove', (e) => {
  if (lastDragY === null || mode === 'warping') return;
  const dy = (lastDragY - e.clientY) * 1.15;
  lastDragY = e.clientY;
  if (Math.abs(dy) < 0.5) return;

  if (mode === 'selector') {
    wheelStepper.feedDelta(dy);
  } else if (mode === 'case') {
    caseStepper.feedDelta(dy);
  }
});
window.addEventListener('pointerup', () => {
  if (lastDragY === null) return;
  lastDragY = null;
  if (mode === 'selector') wheelStepper.triggerRebound();
  else if (mode === 'case') caseStepper.triggerRebound();
});

window.addEventListener('keydown', (e) => {
  if (mode === 'warping') return;

  if (mode === 'selector') {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      wheelStepper.commitTo(wheelStepper.state.anchor + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      wheelStepper.commitTo(wheelStepper.state.anchor - 1);
    } else if (e.key === 'Enter') {
      enterCaseSeamless();
    }
  } else if (mode === 'case') {
    if (e.key === 'ArrowDown' || e.key === ' ' || e.key === 'PageDown') {
      e.preventDefault();
      caseStepper.commitTo(caseStepper.state.anchor + 1);
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      caseStepper.commitTo(caseStepper.state.anchor - 1);
    } else if (e.key === 'Escape') {
      backToSelectorWithWarp();
    }
  }
});

let curX = window.innerWidth * 0.5, curY = window.innerHeight * 0.5;
let dotX = curX, dotY = curY;
window.addEventListener(
  'pointermove',
  (e) => {
    curX = e.clientX;
    curY = e.clientY;
    cursorEl.classList.add('is-ready');
    cursorEl.classList.toggle('is-hover', Boolean(e.target?.closest?.('button:not(.is-disabled), a')));
  },
  { passive: true }
);

function tick() {
  requestAnimationFrame(tick);

  dotX += (curX - dotX) * 0.42;
  dotY += (curY - dotY) * 0.42;
  cursorEl.style.transform = `translate3d(${dotX.toFixed(1)}px, ${dotY.toFixed(1)}px, 0) translate(-50%, -50%)`;

  if (mode === 'selector') {
    const wheelPos = wheelStepper.updateFrame();
    const isSnapping = wheelStepper.state.isSnapping;

    // Atenua sutilmente o descritivo durante a tensão pré-ruptura sem piscar
    if (!isSnapping) {
      const pullRatio = Math.abs(wheelStepper.state.smoothTension);
      selectorDetailsEl.style.opacity = (1 - pullRatio * 0.45).toFixed(3);
    } else {
      selectorDetailsEl.style.opacity = '';
    }

    const baseStep = Math.min(64, window.innerHeight * 0.068);
    wheelItemEls.forEach((el, idx) => {
      const d = idx - wheelPos;
      const absD = Math.abs(d);

      if (absD > 4.2) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }

      el.style.pointerEvents = 'auto';
      const y = Math.sign(d) * baseStep * Math.pow(absD, 0.78);
      const scale = 1 / (1 + absD * 0.68);
      const opacity = absD < 0.14 ? 1 : Math.max(0.08, 0.56 * Math.exp(-absD * 0.52));

      el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) translateY(-50%) scale(${scale.toFixed(3)})`;
      el.style.opacity = opacity.toFixed(3);
      el.classList.toggle('is-center', idx === wheelStepper.state.anchor && !isSnapping);
    });
  } else if (mode === 'case') {
    const casePos = caseStepper.updateFrame();
    // Só re-escreve estilos no DOM quando a posição realmente se moveu
    if (Math.abs(casePos - lastRenderedCasePos) > 0.0001) {
      lastRenderedCasePos = casePos;
      renderCaseFrame(casePos);
    }
  }
}

buildSelectorAndHeroes();
tick();
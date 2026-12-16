import * as THREE from 'three-raw';
import { gsap } from 'gsap';
import { LAB_PROJECTS, INITIAL_PROJECT_INDEX } from './portfolioLabData.js';
import { opticalEngine, checkWebGLSupport } from '../core/opticalPostFX.js';
import { initUIAudio, playTransitionSound, playSliderHoverSound } from '../ui/uiAudio.js';

// ============================================================================
// CALIBRAÇÃO TÁTIL DO DETENT & ÁUDIO DOS VÍDEOS
// ============================================================================
export const SCROLL_DETENT_CONFIG = {
  breakThresholdPx: 115,
  maxResistancePull: 0.22,
  resistanceExponent: 1.45,
  reboundDelayMs: 185,
  reboundDurationSec: 0.38,
  snapDurationSec: 0.68,
  lockCooldownMs: 430,
};

export const VIDEO_AUDIO_CONFIG = {
  targetVolume: 0.85,
  fadeInSec: 0.65,
  fadeOutSec: 0.52,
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
  console.warn('[Portfolio Lab] Inicialização de áudio UI ignorada:', err);
}

const warpCanvas = document.getElementById('plab-warp-canvas');
const hasWebGL = typeof checkWebGLSupport === 'function' ? checkWebGLSupport(warpCanvas) : false;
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

// ============================================================================
// MOTOR DE RETENÇÃO MAGNÉTICA (HESITAÇÃO -> PONTO DE RETORNO -> SNAP)
// ============================================================================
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

  function settleFromOffset(targetIndex, startOffset = -0.35, duration = 0.46) {
    clearTimersAndTweens();
    state.anchor = clamp(targetIndex, 0, state.maxIndex);
    state.pos = state.anchor + startOffset;
    state.rawAccum = 0;
    state.smoothTension = 0;
    state.isSnapping = true;

    state.tween = gsap.to(state, {
      pos: state.anchor,
      duration,
      ease: 'power3.out',
      onComplete: () => {
        state.pos = state.anchor;
        state.isSnapping = false;
        onSnapSettled?.(state.anchor);
      },
    });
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

    if (state.rawAccum !== 0 && Math.sign(rawDeltaPx) !== Math.sign(state.rawAccum)) {
      state.rawAccum = 0;
    }

    state.rawAccum += rawDeltaPx;
    const dir = Math.sign(state.rawAccum);
    const targetCandidate = state.anchor + dir;
    const atBoundary = targetCandidate < 0 || targetCandidate > state.maxIndex;

    if (atBoundary) {
      state.rawAccum = clamp(
        state.rawAccum,
        -SCROLL_DETENT_CONFIG.breakThresholdPx * 0.6,
        SCROLL_DETENT_CONFIG.breakThresholdPx * 0.6
      );
      clearTimeout(state.reboundTimer);
      state.reboundTimer = setTimeout(triggerRebound, SCROLL_DETENT_CONFIG.reboundDelayMs);
      return;
    }

    if (Math.abs(state.rawAccum) >= SCROLL_DETENT_CONFIG.breakThresholdPx || isDiscreteStep) {
      commitTo(targetCandidate, { fromWheel: !isDiscreteStep });
      return;
    }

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
    settleFromOffset,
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

const btnBackStart = document.getElementById('btnBackStart');
const lblBackStart = document.getElementById('lblBackStart');
const btnAudioToggle = document.getElementById('btnAudioToggle');
const lblAudioState = document.getElementById('lblAudioState');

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
let nextExitProjectIndex = 0; // Projeto aleatório sorteado para quando o case chegar ao fim
let userMuted = false;        // Controlado pelo botão de volume (ou fallback de autoplay do browser)

let heroSlides = [];
let wheelItemEls = [];
let tunnelItemsDOM = [];
const allVideoControllers = new Set();
let lastRenderedCasePos = -999;

// Sorteia um índice de projeto diferente do atual
function pickRandomOtherProjectIndex(excludeIndex) {
  if (LAB_PROJECTS.length <= 1) return 0;
  const candidates = [];
  for (let i = 0; i < LAB_PROJECTS.length; i++) {
    if (i !== excludeIndex) candidates.push(i);
  }
  return candidates[Math.floor(Math.random() * candidates.length)];
}

// ============================================================================
// MOTOR DE ÁUDIO & PAUSA COM FADE IN / FADE OUT PARA <VIDEO>
// ============================================================================
function updateAudioButtonVisuals() {
  const isUnmuted = !userMuted;
  btnAudioToggle.setAttribute('aria-pressed', String(isUnmuted));
  lblAudioState.textContent = isUnmuted ? 'SOM ON' : 'SOM OFF';

  let anyVideoInEvidence = false;
  allVideoControllers.forEach((vc) => {
    if (vc.inEvidence) anyVideoInEvidence = true;
  });
  btnAudioToggle.classList.toggle('is-playing-sound', isUnmuted && anyVideoInEvidence);
}

/**
 * Define se um vídeo específico está em evidência ou não:
 * - Em evidência: dá play() e faz fade-in suave do áudio até targetVolume.
 * - Fora de evidência: faz fade-out elegante do áudio até 0 e pausa o vídeo ao concluir!
 */
function setVideoEvidence(mediaObj, shouldBeInEvidence, { silentVideoOnly = false } = {}) {
  if (!mediaObj || !mediaObj.isVideo) return;
  const vid = mediaObj.el;

  if (shouldBeInEvidence) {
    const wasInEvidence = mediaObj.inEvidence;
    mediaObj.inEvidence = !silentVideoOnly;
    mediaObj.fadeTween?.kill();
    clearTimeout(mediaObj.pauseTimer);

    if (silentVideoOnly || userMuted) {
      vid.muted = true;
      vid.volume = 0;
      mediaObj.gainProxy.vol = 0;
      vid.play().catch(() => {});
      updateAudioButtonVisuals();
      return;
    }

    if (wasInEvidence && !vid.paused && !vid.muted && mediaObj.gainProxy.vol >= VIDEO_AUDIO_CONFIG.targetVolume - 0.02) {
      updateAudioButtonVisuals();
      return;
    }

    vid.muted = false;
    vid.volume = clamp(mediaObj.gainProxy.vol, 0, 1);
    const playPromise = vid.play();

    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          mediaObj.fadeTween?.kill();
          mediaObj.fadeTween = gsap.to(mediaObj.gainProxy, {
            vol: VIDEO_AUDIO_CONFIG.targetVolume,
            duration: VIDEO_AUDIO_CONFIG.fadeInSec,
            ease: 'sine.out',
            onUpdate: () => {
              if (!userMuted && mediaObj.inEvidence) {
                vid.volume = clamp(mediaObj.gainProxy.vol, 0, 1);
              }
            },
          });
          updateAudioButtonVisuals();
        })
        .catch(() => {
          // Navegador bloqueou autoplay com som antes do 1º clique: roda mudo e atualiza o ícone
          userMuted = true;
          vid.muted = true;
          vid.volume = 0;
          mediaObj.gainProxy.vol = 0;
          vid.play().catch(() => {});
          updateAudioButtonVisuals();
        });
    }
    return;
  }

  // SAINDO DE EVIDÊNCIA -> Fade Out elegante seguido de Pause!
  if (!mediaObj.inEvidence && vid.paused) return;
  mediaObj.inEvidence = false;
  mediaObj.fadeTween?.kill();
  clearTimeout(mediaObj.pauseTimer);
  updateAudioButtonVisuals();

  if (vid.paused) {
    mediaObj.gainProxy.vol = 0;
    vid.volume = 0;
    return;
  }

  if (!vid.muted && mediaObj.gainProxy.vol > 0.01) {
    mediaObj.fadeTween = gsap.to(mediaObj.gainProxy, {
      vol: 0,
      duration: VIDEO_AUDIO_CONFIG.fadeOutSec,
      ease: 'sine.inOut',
      onUpdate: () => {
        vid.volume = clamp(mediaObj.gainProxy.vol, 0, 1);
      },
      onComplete: () => {
        vid.volume = 0;
        if (!mediaObj.inEvidence) {
          vid.pause();
        }
      },
    });
  } else {
    // Se já estava mudo, aguarda a transição visual sair de foco e pausa para economizar GPU
    mediaObj.gainProxy.vol = 0;
    vid.volume = 0;
    mediaObj.pauseTimer = setTimeout(() => {
      if (!mediaObj.inEvidence) vid.pause();
    }, 480);
  }
}

/**
 * Avalia exatamente qual vídeo está em evidência no estado atual da página
 */
function syncAllVideoEvidence() {
  if (document.hidden) {
    allVideoControllers.forEach((vc) => setVideoEvidence(vc, false));
    return;
  }

  if (mode === 'selector') {
    const targetHeroIdx = wheelStepper.state.anchor;
    heroSlides.forEach(({ mediaObj }, idx) => {
      if (mediaObj?.isVideo) {
        setVideoEvidence(mediaObj, idx === targetHeroIdx);
      }
    });
    tunnelItemsDOM.forEach(({ mediaObj }) => {
      if (mediaObj?.isVideo) setVideoEvidence(mediaObj, false);
    });
    updateAudioButtonVisuals();
    return;
  }

  if (mode === 'case') {
    const stopAnchor = caseStepper.state.anchor;
    const isAtFinalPortal = stopAnchor === caseStepper.state.maxIndex;

    // 1. Vídeo Hero: em evidência no Stop 0 (Capa do Case) ou no Portal Final se o novo projeto tiver vídeo
    heroSlides.forEach(({ mediaObj }, idx) => {
      if (!mediaObj?.isVideo) return;
      const inCoverFocus = stopAnchor === 0 && idx === activeIndex;
      const inPortalFocus = isAtFinalPortal && idx === nextExitProjectIndex;
      setVideoEvidence(mediaObj, inCoverFocus || inPortalFocus);
    });

    // 2. Vídeos do Túnel: em evidência APENAS no Stop exato em que o item protagoniza o centro (stopAnchor === i + 2)
    tunnelItemsDOM.forEach((item, i) => {
      if (!item.mediaObj?.isVideo) return;
      if (item.isReturnPortal) {
        // O vídeo visual do portal roda silencioso enquanto o áudio já faz fade-in no heroSlide correspondente
        setVideoEvidence(item.mediaObj, isAtFinalPortal, { silentVideoOnly: true });
      } else {
        const isFeaturedStop = stopAnchor === i + 2;
        setVideoEvidence(item.mediaObj, isFeaturedStop);
      }
    });
    updateAudioButtonVisuals();
    return;
  }

  if (mode === 'warping') {
    tunnelItemsDOM.forEach(({ mediaObj }) => {
      if (mediaObj?.isVideo) setVideoEvidence(mediaObj, false);
    });
    heroSlides.forEach(({ mediaObj }, idx) => {
      if (mediaObj?.isVideo) setVideoEvidence(mediaObj, idx === activeIndex);
    });
    updateAudioButtonVisuals();
  }
}

// Clique no Botão de Volume (Mute / Unmute com Fade)
btnAudioToggle.addEventListener('click', () => {
  userMuted = !userMuted;

  allVideoControllers.forEach((vc) => {
    vc.fadeTween?.kill();
    if (userMuted) {
      if (!vc.el.paused && !vc.el.muted && vc.gainProxy.vol > 0.01) {
        vc.fadeTween = gsap.to(vc.gainProxy, {
          vol: 0,
          duration: 0.38,
          ease: 'sine.inOut',
          onUpdate: () => {
            vc.el.volume = clamp(vc.gainProxy.vol, 0, 1);
          },
          onComplete: () => {
            vc.el.muted = true;
            vc.el.volume = 0;
          },
        });
      } else {
        vc.gainProxy.vol = 0;
        vc.el.muted = true;
        vc.el.volume = 0;
      }
    } else if (vc.inEvidence) {
      vc.el.muted = false;
      vc.el.volume = clamp(vc.gainProxy.vol, 0, 1);
      vc.el.play().catch(() => {});
      vc.fadeTween = gsap.to(vc.gainProxy, {
        vol: VIDEO_AUDIO_CONFIG.targetVolume,
        duration: 0.55,
        ease: 'sine.out',
        onUpdate: () => {
          if (!userMuted) vc.el.volume = clamp(vc.gainProxy.vol, 0, 1);
        },
      });
    }
  });

  updateAudioButtonVisuals();
});

document.addEventListener('visibilitychange', syncAllVideoEvidence);

// ============================================================================
// CONTROLADORES DE NAVEGAÇÃO (ROLETA E CASE)
// ============================================================================
const wheelStepper = createDetentController({
  initialIndex: INITIAL_PROJECT_INDEX,
  maxIndex: LAB_PROJECTS.length - 1,
  snapDurationSec: 0.62,
  onCommitTarget: (nextIdx) => {
    selectorDetailsEl.classList.add('is-snapping');
    applyActiveProjectHero(nextIdx);
    syncAllVideoEvidence();
  },
  onSnapSettled: () => {
    selectorDetailsEl.classList.remove('is-snapping');
    syncAllVideoEvidence();
  },
});

const caseStepper = createDetentController({
  initialIndex: 0,
  maxIndex: 5,
  snapDurationSec: SCROLL_DETENT_CONFIG.snapDurationSec,
  onCommitTarget: (nextStop) => {
    // Se engatou o Portal Final, prepara silenciosamente o Heroshot do novo projeto sorteado por baixo
    if (nextStop === caseStepper.state.maxIndex) {
      prepareBackgroundHeroForExit(nextExitProjectIndex);
    }
    syncAllVideoEvidence();
  },
  onSnapSettled: (settledStop) => {
    syncAllVideoEvidence();
    if (mode === 'case' && settledStop === caseStepper.state.maxIndex) {
      finishCaseToNextRandomProject();
    }
  },
});

// ============================================================================
// 1. HEROSHOTS & ROLETA DE 12 PROJETOS
// ============================================================================
function createMediaWrapper(mediaSpec) {
  if (!mediaSpec || mediaSpec.type === 'none' || !mediaSpec.src) return null;

  if (mediaSpec.type === 'video') {
    const vid = document.createElement('video');
    vid.muted = true;
    vid.defaultMuted = true;
    vid.loop = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    vid.volume = 0;
    if (mediaSpec.poster) vid.poster = mediaSpec.poster;
    vid.src = mediaSpec.src;

    // Garante o 1º frame decodificado em espera para nunca piscar preto ao iniciar no túnel
    vid.addEventListener(
      'loadedmetadata',
      () => {
        if (vid.paused && vid.currentTime === 0) {
          vid.currentTime = 0.01;
        }
      },
      { once: true }
    );

    vid.addEventListener('error', () => {
      vid.style.visibility = 'hidden';
    });

    const controller = {
      el: vid,
      isVideo: true,
      inEvidence: false,
      gainProxy: { vol: 0 },
      fadeTween: null,
      pauseTimer: null,
    };
    allVideoControllers.add(controller);
    return controller;
  }

  const img = document.createElement('img');
  img.decoding = 'async';
  img.loading = 'eager';
  img.src = mediaSpec.src;
  img.alt = mediaSpec.caption || '';
  img.addEventListener('error', () => {
    img.style.visibility = 'hidden';
  });
  if (typeof img.decode === 'function') {
    img.decode().catch(() => {});
  }
  return { el: img, isVideo: false };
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
  syncAllVideoEvidence();
}

function updateSelectorCopyAndButtons(idx) {
  const totalStr = String(LAB_PROJECTS.length).padStart(2, '0');
  const curStr = String(idx + 1).padStart(2, '0');
  selectorCounterEl.textContent = `PROJETOS ${curStr}/${totalStr}`;

  const proj = LAB_PROJECTS[idx];
  selectorDescEl.textContent = proj.selectorBrief || '';

  if (proj.hasCase) {
    btnOpenCase.classList.remove('is-disabled');
    btnOpenCaseLabel.textContent = 'ABRIR CASE';
  } else {
    btnOpenCase.classList.add('is-disabled');
    btnOpenCaseLabel.textContent = 'CASE EM BREVE';
  }
}

function applyActiveProjectHero(nextIdx, force = false) {
  if (!force && nextIdx === activeIndex) return;
  activeIndex = nextIdx;
  if (!force) {
    try { playSliderHoverSound(); } catch {}
  }

  heroSlides.forEach(({ slide }, i) => {
    slide.classList.toggle('is-active', i === activeIndex);
  });

  updateSelectorCopyAndButtons(activeIndex);
}

function prepareBackgroundHeroForExit(exitIdx) {
  heroSlides.forEach(({ slide }, i) => {
    slide.classList.toggle('is-active', i === exitIdx);
  });
  updateSelectorCopyAndButtons(exitIdx);
}

// ============================================================================
// 2. MONTAGEM DO CONTEÚDO INTERNO DO CASE + PORTAL PARA PROJETO ALEATÓRIO
// ============================================================================
function cleanupTunnelVideos() {
  tunnelItemsDOM.forEach(({ mediaObj }) => {
    if (mediaObj?.isVideo) {
      mediaObj.fadeTween?.kill();
      clearTimeout(mediaObj.pauseTimer);
      mediaObj.el.pause();
      allVideoControllers.delete(mediaObj);
    }
  });
}

function populateCaseDOM(proj, exitProj) {
  cleanupTunnelVideos();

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

  // Portal Final: carrega o Heroshot do PRÓXIMO PROJETO ALEATÓRIO (evitando repetir o case atual!)
  const returnWrap = document.createElement('div');
  returnWrap.className = 'plab-tunnel-item';
  returnWrap.style.zIndex = String(15 + galleryItems.length);
  returnWrap.style.background = exitProj.hero?.fallbackGradient || '#090c12';
  const returnMediaObj = createMediaWrapper(exitProj.hero);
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
// 3. ENTRADA SEM QUEBRA, TÉRMINO EM NOVO CASE ALEATÓRIO & VOLTAR AO INÍCIO
// ============================================================================
function syncBackButtonLabel() {
  lblBackStart.textContent = 'VOLTAR AO INÍCIO';
}

function enterCaseSeamless() {
  if (mode !== 'selector') return;
  const proj = LAB_PROJECTS[activeIndex];
  if (!proj?.hasCase) return;

  // Sorteia desde já qual será o próximo projeto na roleta quando o case chegar ao fim
  nextExitProjectIndex = pickRandomOtherProjectIndex(activeIndex);
  const exitProj = LAB_PROJECTS[nextExitProjectIndex];

  populateCaseDOM(proj, exitProj);
  renderCaseFrame(0);

  mode = 'case';
  document.body.classList.add('in-case-mode');
  document.body.dataset.labInk = 'light';
  syncBackButtonLabel();
  syncAllVideoEvidence();
}

function finishCaseToNextRandomProject() {
  if (mode !== 'case') return;

  // Sincroniza timestamp caso o portal final tenha usado vídeo igual ao novo hero
  const portalItem = tunnelItemsDOM[tunnelItemsDOM.length - 1];
  const nextHeroObj = heroSlides[nextExitProjectIndex]?.mediaObj;
  if (portalItem?.mediaObj?.isVideo && nextHeroObj?.isVideo) {
    try {
      nextHeroObj.el.currentTime = portalItem.mediaObj.el.currentTime;
    } catch {}
  }

  cleanupTunnelVideos();
  tunnelStageEl.innerHTML = '';
  tunnelItemsDOM = [];

  // Transfere a roleta para o novo projeto sorteado com leve assentamento visual
  const prevIdx = activeIndex;
  activeIndex = nextExitProjectIndex;
  applyActiveProjectHero(activeIndex, true);

  const settleOffset = nextExitProjectIndex > prevIdx ? -0.38 : 0.38;
  mode = 'selector';
  caseStepper.resetTo(0, 5);
  lastRenderedCasePos = -999;
  document.body.dataset.labInk = 'light';
  document.body.classList.remove('in-case-mode');
  selectorDetailsEl.classList.remove('is-snapping');

  wheelStepper.settleFromOffset(activeIndex, settleOffset, 0.48);
  try { playSliderHoverSound(); } catch {}
  syncBackButtonLabel();
  syncAllVideoEvidence();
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
    if (!forSelector && el.closest('#plabHudBar')) return;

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
    cleanupTunnelVideos();
    tunnelStageEl.innerHTML = '';
    tunnelItemsDOM = [];
    mode = 'selector';
    caseStepper.resetTo(0, 5);
    lastRenderedCasePos = -999;
    document.body.dataset.labInk = 'light';
    document.body.classList.remove('in-case-mode');
    applyActiveProjectHero(activeIndex, true);
    syncAllVideoEvidence();
    return;
  }

  mode = 'warping';
  applyActiveProjectHero(activeIndex, true);
  syncAllVideoEvidence();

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
      cleanupTunnelVideos();
      tunnelStageEl.innerHTML = '';
      tunnelItemsDOM = [];
      caseStepper.resetTo(0, 5);
      lastRenderedCasePos = -999;
      document.body.dataset.labInk = 'light';
      document.body.classList.remove('in-case-mode');
      selectorDetailsEl.classList.remove('is-snapping');
    },
    () => {
      fromTex.dispose();
      toTex.dispose();
      opticalEngine.setActive(false);
      document.body.classList.remove('is-warping');
      mode = 'selector';
      syncBackButtonLabel();
      syncAllVideoEvidence();
    }
  );
}

// Botão Único "Voltar ao Início": dentro do Case faz Warp p/ a Roleta; na Roleta volta ao Início da OJO
btnBackStart.addEventListener('click', () => {
  if (mode === 'warping') return;
  if (mode === 'case') {
    backToSelectorWithWarp();
  } else if (mode === 'selector') {
    window.location.href = './index.html';
  }
});

btnOpenCase.addEventListener('click', enterCaseSeamless);

// ============================================================================
// 4. RENDERIZAÇÃO CONTÍNUA DO CASE (VISUAL PURO EM GPU)
// ============================================================================
function renderCaseFrame(p) {
  const M = Math.max(1, tunnelItemsDOM.length - 1);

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

  const isWhiteDominant = p > 0.58 && p < 1.62;
  document.body.dataset.labInk = isWhiteDominant ? 'dark' : 'light';

  const g = p - 1.0;
  const FRAME_SCALE = 0.625;

  const committedGalleryIdx = caseStepper.state.anchor - 1;
  if (g > 0.45 && g < M + 0.65 && committedGalleryIdx >= 1 && committedGalleryIdx <= M) {
    galleryHudEl.classList.add('is-visible');
    galleryCounterEl.textContent = `${String(committedGalleryIdx).padStart(2, '0')} / ${String(M).padStart(2, '0')}`;
    galleryCaptionEl.textContent = tunnelItemsDOM[committedGalleryIdx - 1]?.caption || '';
  } else {
    galleryHudEl.classList.remove('is-visible');
  }

  tunnelItemsDOM.forEach((item, i) => {
    const { wrap, dimEl, borderEl, isReturnPortal } = item;

    if (isReturnPortal) {
      if (g <= M + 0.002) {
        wrap.style.visibility = 'hidden';
        wrap.style.opacity = '0';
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
      return;
    }

    if (i === 0) {
      if (g <= 0.002 || g >= 3.02) {
        wrap.style.visibility = 'hidden';
        wrap.style.opacity = '0';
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
      return;
    }

    if (g <= i + 0.002 || g >= i + 3.02) {
      wrap.style.visibility = 'hidden';
      wrap.style.opacity = '0';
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
  });
}

// ============================================================================
// 5. INPUTS DE WHEEL, DRAG, TECLADO & LOOP DE ANIMAÇÃO
// ============================================================================
window.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    if (mode === 'warping') return;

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
    if (Math.abs(casePos - lastRenderedCasePos) > 0.0001) {
      lastRenderedCasePos = casePos;
      renderCaseFrame(casePos);
    }
  }
}

buildSelectorAndHeroes();
syncBackButtonLabel();
tick();
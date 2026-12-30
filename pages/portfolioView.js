import { channelOutput, mixGain, onMixChange } from '../ui/audioMix.js';
import { attachVideoLimiter } from '../ui/videoLimiter.js';
import { gsap } from 'gsap';
import {
  DEFAULT_PORTFOLIO_SLUG,
  getEnabledCases,
  findCaseIndexBySlug,
} from './casesCatalog.js';
import { eventBus } from '../core/eventBus.js';
import { playSliderHoverSound, playSliderClickSound } from '../ui/uiAudio.js';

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
  defaultSlider: 0.85,
  fadeInSec: 0.65,
  fadeOutSec: 0.52,
};

export const SLIDE_SWOOSH_CONFIG = {
  sources: [
    './assets/audio/slidesSwoosh.mp3',
    './assets/audio/slidesSwoosh.wav',
    './assets/audio/slidesSwoosh.ogg',
  ],
  volume: 0.50,
  forwardRate: 1.0,
  backwardRate: 1.0,
  onlyGalleryCards: false,
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function sliderToPerceptualGain(sliderVal) {
  const s = clamp(Number.isFinite(sliderVal) ? sliderVal : 0.85, 0, 1);
  if (s <= 0.005) return 0;
  return clamp(Math.pow(s, 2.2), 0, 1);
}

let sessionMasterSlider = VIDEO_AUDIO_CONFIG.defaultSlider;
let sessionLastNonZeroSlider = VIDEO_AUDIO_CONFIG.defaultSlider;
let sessionExplicitMuted = false;

let swooshAudioCtx = null;
let swooshBuffer = null;
let swooshLoadPromise = null;
let swooshResolvedUrl = null;
let activeSwooshNode = null;
const swooshHtmlPool = [];

function getSwooshContext() {
  if (!swooshAudioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      swooshAudioCtx = new AudioCtx();
    }
  }
  return swooshAudioCtx;
}

function unlockSwooshContext() {
  ensureSwooshLoaded();
  if (swooshAudioCtx && swooshAudioCtx.state === 'suspended') {
    swooshAudioCtx.resume().catch(() => {});
  }
}

function initHtmlAudioPool(src) {
  if (swooshHtmlPool.length > 0 || !src) return;
  for (let i = 0; i < 3; i++) {
    const a = new Audio(src);
    a.preload = 'auto';
    a.volume = SLIDE_SWOOSH_CONFIG.volume;
    swooshHtmlPool.push(a);
  }
}

function ensureSwooshLoaded() {
  if (swooshLoadPromise) return swooshLoadPromise;

  swooshLoadPromise = (async () => {
    const ctx = getSwooshContext();

    for (const src of SLIDE_SWOOSH_CONFIG.sources) {
      try {
        const res = await fetch(src);
        if (!res.ok) continue;

        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        if (contentType.includes('text/html')) continue;

        const arrayBuf = await res.arrayBuffer();
        if (!arrayBuf || arrayBuf.byteLength < 128) continue;

        swooshResolvedUrl = src;
        if (ctx) {
          swooshBuffer = await ctx.decodeAudioData(arrayBuf.slice(0));
        } else {
          initHtmlAudioPool(src);
        }
        return;
      } catch {}
    }
  })();

  return swooshLoadPromise;
}

let htmlPoolIdx = 0;
function playSlideSwoosh(direction = 1, isMuted = false, masterSlider = sessionMasterSlider) {
  const perceptualMaster = sliderToPerceptualGain(masterSlider);
  if (isMuted || perceptualMaster <= 0.001) return;

  const ctx = getSwooshContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const rate = direction >= 0 ? SLIDE_SWOOSH_CONFIG.forwardRate : SLIDE_SWOOSH_CONFIG.backwardRate;
  const effectiveGain = clamp(SLIDE_SWOOSH_CONFIG.volume * perceptualMaster, 0, 1);

  if (ctx && swooshBuffer) {
    try {
      if (activeSwooshNode) {
        const prev = activeSwooshNode;
        activeSwooshNode = null;
        try {
          const now = ctx.currentTime;
          prev.gain.gain.cancelScheduledValues(now);
          prev.gain.gain.setValueAtTime(prev.gain.gain.value, now);
          prev.gain.gain.linearRampToValueAtTime(0, now + 0.035);
          prev.source.stop(now + 0.04);
        } catch {}
      }

      const source = ctx.createBufferSource();
      source.buffer = swooshBuffer;
      source.playbackRate.value = rate;

      const gain = ctx.createGain();
      gain.gain.value = effectiveGain;

      source.connect(gain);
      gain.connect(channelOutput('swoosh', ctx.destination));
      source.start(0);

      const entry = { source, gain };
      activeSwooshNode = entry;
      source.onended = () => {
        if (activeSwooshNode === entry) activeSwooshNode = null;
      };
      return;
    } catch {}
  }

  if (swooshResolvedUrl) {
    initHtmlAudioPool(swooshResolvedUrl);
    const voice = swooshHtmlPool[htmlPoolIdx % swooshHtmlPool.length];
    htmlPoolIdx++;
    if (voice) {
      voice.pause();
      voice.currentTime = 0;
      voice.volume = clamp(effectiveGain * mixGain('swoosh'), 0, 1);
      voice.playbackRate = rate;
      voice.play().catch(() => {});
    }
  }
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
    const dur =
      durationOverride ?? clamp(snapDurationSec * (0.85 + Math.min(1.5, dist) * 0.15), 0.45, 0.92);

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

  function destroy() {
    clearTimersAndTweens();
  }

  return {
    state,
    resetTo,
    settleFromOffset,
    commitTo,
    feedDelta,
    triggerRebound,
    updateFrame,
    destroy,
  };
}

function getPublishedProjects(list) {
  const published = list.filter((p) => p.hasCase);
  return published.length > 0 ? published : list;
}

export function renderPortfolioView({
  container,
  router,
  i18n,
  initialSlug = null,
  topbar = null,
  experienceReturn = null,
  onReturnToExperience = null,
  lpReturn = null,
  onReturnToLp = null,
}) {
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(() => ensureSwooshLoaded(), { timeout: 2000 });
  } else {
    setTimeout(ensureSwooshLoaded, 1200);
  }

  const projects = getPublishedProjects(getEnabledCases());
  const defaultIdx = Math.max(0, findCaseIndexBySlug(DEFAULT_PORTFOLIO_SLUG, projects));
  const requestedIdx = findCaseIndexBySlug(initialSlug, projects);
  const startIndex = requestedIdx >= 0 ? requestedIdx : defaultIdx;
  const openDirectlyInCase = Boolean(initialSlug && requestedIdx >= 0 && projects[requestedIdx]?.hasCase);
  function setProjectTitle(project) {
    document.title = [project.title, project.scope].map(value => i18n.resolve(value)).join(' | ') + ' | OJO Studio';
  }
  if (openDirectlyInCase) setProjectTitle(projects[requestedIdx]);

  let directCaseFromExperience = Boolean(experienceReturn && openDirectlyInCase);
  let directCaseFromLp = Boolean(lpReturn?.route && onReturnToLp && openDirectlyInCase);

  const root = document.createElement('section');
  root.className = 'ojo-portfolio';
  if (experienceReturn) root.classList.add('has-exp-return');
  if (lpReturn?.route) root.classList.add('has-lp-return');
  root.dataset.ink = 'light';
  document.body.dataset.cursorTheme = 'dark';
  topbar?.setTheme('dark');

  const backArrowSvg = `
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
      <path d="M18.5 13H5.5L9.8 9" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;

  root.innerHTML = `
    <div class="pview-hero-bg"></div>

    <div class="pview-case-subbar" id="pviewSubbar">
      <button type="button" class="pview-back-btn" id="pviewBtnBackProjects">
        <span class="pview-back-circle">${backArrowSvg}</span>
        <span class="pview-back-label" id="pviewLblBackProjects"></span>
      </button>

      <div class="pview-gallery-hud" id="pviewGalleryHud">
        <button type="button" class="pview-story-btn" id="pviewStoryBtn"></button>
        <span class="pview-gallery-caption" id="pviewGalleryCaption"></span>
        <span class="pview-gallery-counter" id="pviewGalleryCounter">01 / 01</span>
      </div>
    </div>

    <div class="pview-selector" id="pviewSelector">

      <div class="pview-wheel-mask">
        <div class="pview-wheel-viewport">
          <div class="pview-wheel-list" id="pviewWheelList"></div>
        </div>
      </div>

      <div class="pview-selector-details" id="pviewSelectorDetails">
        <button type="button" class="pview-rect-cta" id="pviewBtnOpenCase">
          <span id="pviewLblOpenCase"></span>
        </button>
        <p class="pview-selector-desc" id="pviewSelectorDesc"></p>
      </div>
    </div>

    <div class="pview-case" id="pviewCase" aria-hidden="true">
      <div class="pview-case-cover" id="pviewCaseCover">
        <div class="pview-cover-anchor">
          <div class="pview-cover-content">
            <div class="pview-cover-above">
              <button type="button" class="pview-back-btn pview-cover-back-btn" id="pviewBtnCoverBack">
                <span class="pview-back-circle">${backArrowSvg}</span>
                <span class="pview-back-label" id="pviewLblCoverBack"></span>
              </button>
              <span class="pview-eyebrow" id="pviewCoverEyebrow"></span>
            </div>

            <h1 class="pview-cover-title" id="pviewCoverTitle"></h1>

            <div class="pview-cover-below">
              <p class="pview-cover-short" id="pviewCoverShort"></p>
              <button type="button" class="pview-scroll-cta" id="pviewScrollHint">
                <span class="pview-scroll-circle" aria-hidden="true">
                  <svg class="pview-scroll-arrow" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M12 5V18.5M7.8 14.3L12 18.5L16.2 14.3" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </span>
                <span class="pview-scroll-label" id="pviewScrollHintLabel"></span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="pview-editorial-white" id="pviewEditorialWhite">
        <div class="pview-editorial-grid">
          <div class="pview-ed-left">
            <span class="pview-ed-kicker" id="pviewEdKicker"></span>
            <h2 class="pview-ed-headline" id="pviewEdHeadline"></h2>
            <div class="pview-awards" id="pviewAwards" hidden></div>
            <div class="pview-awards pview-exhibitions" id="pviewExhibitions" hidden></div>
          </div>

          <div class="pview-ed-right">
            <div class="pview-ed-meta" id="pviewEdMeta"></div>
            <div class="pview-ed-blocks">
              <article class="pview-ed-block">
                <h3 id="pviewTitleChallenge"></h3>
                <p id="pviewEdChallenge"></p>
              </article>
              <article class="pview-ed-block">
                <h3 id="pviewTitleProcess"></h3>
                <p id="pviewEdProcess"></p>
              </article>
              <article class="pview-ed-block">
                <h3 id="pviewTitleResult"></h3>
                <p id="pviewEdResult"></p>
              </article>
            </div>
          </div>
        </div>
      </div>

      <div class="pview-tunnel-stage" id="pviewTunnelStage"></div>
    </div>
  `;

  container.appendChild(root);

  const heroBgEl = root.querySelector('.pview-hero-bg');
  const selectorDetailsEl = root.querySelector('#pviewSelectorDetails');
  const selectorDescEl = root.querySelector('#pviewSelectorDesc');
  const wheelListEl = root.querySelector('#pviewWheelList');
  const btnOpenCase = root.querySelector('#pviewBtnOpenCase');
  const lblOpenCase = root.querySelector('#pviewLblOpenCase');

  const caseWrapEl = root.querySelector('#pviewCase');
  const btnBackProjects = root.querySelector('#pviewBtnBackProjects');
  const lblBackProjects = root.querySelector('#pviewLblBackProjects');
  const btnCoverBack = root.querySelector('#pviewBtnCoverBack');
  const lblCoverBack = root.querySelector('#pviewLblCoverBack');

  const coverEl = root.querySelector('#pviewCaseCover');
  const coverEyebrow = root.querySelector('#pviewCoverEyebrow');
  const coverTitle = root.querySelector('#pviewCoverTitle');
  const coverShort = root.querySelector('#pviewCoverShort');
  const scrollHintBtn = root.querySelector('#pviewScrollHint');
  const scrollHintLabel = root.querySelector('#pviewScrollHintLabel');

  const whiteScreenEl = root.querySelector('#pviewEditorialWhite');
  const edKicker = root.querySelector('#pviewEdKicker');
  const edHeadline = root.querySelector('#pviewEdHeadline');
  const edAwards = root.querySelector('#pviewAwards');
  const edExhibitions = root.querySelector('#pviewExhibitions');
  const edMeta = root.querySelector('#pviewEdMeta');
  const titleChallenge = root.querySelector('#pviewTitleChallenge');
  const titleProcess = root.querySelector('#pviewTitleProcess');
  const titleResult = root.querySelector('#pviewTitleResult');
  const edChallenge = root.querySelector('#pviewEdChallenge');
  const edProcess = root.querySelector('#pviewEdProcess');
  const edResult = root.querySelector('#pviewEdResult');

  const tunnelStageEl = root.querySelector('#pviewTunnelStage');
  const storyBtn = root.querySelector('#pviewStoryBtn');
  const galleryHudEl = root.querySelector('#pviewGalleryHud');
  const galleryCaptionEl = root.querySelector('#pviewGalleryCaption');
  const galleryCounterEl = root.querySelector('#pviewGalleryCounter');

  let destroyed = false;
  let mode = 'selector';
  let activeIndex = startIndex;
  let nextExitProjectIndex = 0;

  let masterSlider = sessionMasterSlider;
  let userMuted = sessionExplicitMuted || masterSlider <= 0.005;
  let explicitUserMuted = sessionExplicitMuted;

  let heroSlides = [];
  let wheelItemEls = [];
  let tunnelItemsDOM = [];
  const allVideoControllers = new Set();

  let lastRenderedCasePos = -999;
  let lastRenderedWheelPos = -999;
  let lastRenderedWheelSnapping = null;
  let lastRenderedTension = -999;

  let reversePhaseTimer1 = null;
  let reversePhaseTimer2 = null;
  let openWheelFadeTimer = null;

  function clearTransitionTimers() {
    clearTimeout(reversePhaseTimer1);
    clearTimeout(reversePhaseTimer2);
    clearTimeout(openWheelFadeTimer);
  }

  function getTargetVideoGain() {
    return sliderToPerceptualGain(masterSlider);
  }

  function setInkTheme(isWhiteScreenDominant) {
    root.dataset.ink = isWhiteScreenDominant ? 'dark' : 'light';
    document.body.dataset.cursorTheme = isWhiteScreenDominant ? 'light' : 'dark';
    topbar?.setTheme(isWhiteScreenDominant ? 'light' : 'dark');
  }

  function clearCaseSelectionClasses() {
    root.classList.remove(
      'in-case-mode',
      'is-cover-revealed',
      'is-cover-instant',
      'is-cover-closing',
      'is-case-dissolving',
      'is-wheel-fading'
    );
    wheelItemEls.forEach((el) => el.classList.remove('is-selected-anchor'));
  }

  function syncBackButtons(currentCasePos = caseStepper?.state?.pos ?? 0) {
    const isExpReturnTarget =
      Boolean(experienceReturn && onReturnToExperience) &&
      (mode === 'selector' || directCaseFromExperience);
    const isLpReturnTarget = Boolean(directCaseFromLp && lpReturn?.route && onReturnToLp);

    const labelText = isLpReturnTarget
      ? i18n.t('portfolio.backPresentation')
      : isExpReturnTarget
      ? i18n.t('portfolio.backExperience', { num: experienceReturn.chapterNum })
      : i18n.t('portfolio.backProjects');

    lblCoverBack.textContent = labelText;
    lblBackProjects.textContent = labelText;

    const showTopSubbarBack =
      (mode === 'selector' && Boolean(experienceReturn && onReturnToExperience)) ||
      (mode === 'case' && currentCasePos >= 0.75);

    btnBackProjects.classList.toggle('is-visible', showTopSubbarBack);
    btnBackProjects.tabIndex = showTopSubbarBack ? 0 : -1;
    btnCoverBack.tabIndex = mode === 'case' && currentCasePos < 0.75 ? 0 : -1;
  }

  function pickRandomOtherProjectIndex(excludeIndex) {
    if (projects.length <= 1) return 0;
    const candidates = [];
    for (let i = 0; i < projects.length; i++) {
      if (i !== excludeIndex) candidates.push(i);
    }
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  function syncTopbarAudioState() {
    if (destroyed) return;
    let anyInEvidence = false;
    allVideoControllers.forEach((vc) => {
      if (vc.inEvidence) anyInEvidence = true;
    });
    topbar?.setAudioControl({
      visible: true,
      unmuted: !userMuted && masterSlider > 0.005,
      playing: anyInEvidence,
      volume: userMuted ? 0 : masterSlider,
      onToggle: togglePortfolioMute,
      onVolumeChange: setPortfolioVolume,
    });
  }

  function muteVideoOutput(vc, { muteEl = false } = {}) {
    vc.gainProxy.vol = 0;
    vc.audioPipeline?.setGain(0);
    if (!vc.audioPipeline || vc.audioPipeline.disposed) {
      vc.el.volume = 0;
    }
    if (muteEl) vc.el.muted = true;
  }

  function ensureLimiterPipeline(vc) {
    if (!vc?.isVideo || !vc.el) return null;
    if (vc.audioPipeline && !vc.audioPipeline.disposed) {
      if (vc.audioPipeline.ctx.state === 'suspended') {
        vc.audioPipeline.ctx.resume().catch(() => {});
      }
      return vc.audioPipeline;
    }
    const ctx = getSwooshContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const pipeline = attachVideoLimiter(vc.el, ctx);
    if (pipeline) vc.audioPipeline = pipeline;
    return vc.audioPipeline || null;
  }

  function setPortfolioVolume(nextSliderVal) {
    if (destroyed) return;
    unlockSwooshContext();

    const clampedSlider = clamp(nextSliderVal, 0, 1);
    const perceptualGain = sliderToPerceptualGain(clampedSlider);
    masterSlider = clampedSlider;
    sessionMasterSlider = clampedSlider;

    if (clampedSlider <= 0.005 || perceptualGain <= 0.0005) {
      userMuted = true;
      explicitUserMuted = true;
      sessionExplicitMuted = true;

      allVideoControllers.forEach((vc) => {
        vc.fadeTween?.kill();
        muteVideoOutput(vc, { muteEl: true });
      });
      syncTopbarAudioState();
      return;
    }

    sessionLastNonZeroSlider = clampedSlider;
    userMuted = false;
    explicitUserMuted = false;
    sessionExplicitMuted = false;

    allVideoControllers.forEach((vc) => {
      if (!vc.inEvidence) return;
      vc.fadeTween?.kill();
      ensureLimiterPipeline(vc);
      vc.gainProxy.vol = perceptualGain;
      vc.el.muted = false;
      applyVideoMix(vc);
      if (vc.el.paused) {
        vc.el.play().catch(() => {});
      }
    });

    syncTopbarAudioState();
  }

  // Scale the current envelope without restarting playback or cancelling fades.
  function applyVideoMix(vc) {
    const target = clamp(vc.gainProxy.vol * mixGain(vc.mixChannel), 0, 1);
    if (vc.audioPipeline && !vc.audioPipeline.disposed) {
      vc.el.volume = 1;
      vc.audioPipeline.setGain(target);
    } else {
      vc.el.volume = target;
    }
  }
  const offMix = onMixChange(() => allVideoControllers.forEach(applyVideoMix));

  const offMasterVolBus = eventBus.on('audio:master-volume', ({ slider }) => {
    if (typeof slider === 'number' && Math.abs(slider - masterSlider) > 0.001) {
      setPortfolioVolume(slider);
    }
  });

  function togglePortfolioMute() {
    unlockSwooshContext();
    const currentlyUnmuted = !userMuted && masterSlider > 0.005;

    if (currentlyUnmuted) {
      if (masterSlider > 0.05) {
        sessionLastNonZeroSlider = masterSlider;
      }
      userMuted = true;
      explicitUserMuted = true;
      sessionExplicitMuted = true;

      allVideoControllers.forEach((vc) => {
        vc.fadeTween?.kill();
        if (!vc.el.paused && !vc.el.muted && vc.gainProxy.vol > 0.005) {
          vc.fadeTween = gsap.to(vc.gainProxy, {
            vol: 0,
            duration: 0.34,
            ease: 'sine.inOut',
            onUpdate: () => {
              applyVideoMix(vc);
            },
            onComplete: () => {
              muteVideoOutput(vc, { muteEl: true });
            },
          });
        } else {
          muteVideoOutput(vc, { muteEl: true });
        }
      });
    } else {
      const restoredSlider =
        sessionLastNonZeroSlider > 0.05
          ? sessionLastNonZeroSlider
          : VIDEO_AUDIO_CONFIG.defaultSlider;
      masterSlider = restoredSlider;
      sessionMasterSlider = restoredSlider;
      userMuted = false;
      explicitUserMuted = false;
      sessionExplicitMuted = false;

      allVideoControllers.forEach((vc) => {
        vc.fadeTween?.kill();
        if (vc.inEvidence) {
          ensureLimiterPipeline(vc);
          vc.el.muted = false;
          applyVideoMix(vc);
          vc.el.play().catch(() => {});
          vc.fadeTween = gsap.to(vc.gainProxy, {
            vol: getTargetVideoGain(),
            duration: 0.48,
            ease: 'sine.out',
            onUpdate: () => {
              if (!userMuted) applyVideoMix(vc);
            },
          });
        }
      });
    }

    syncTopbarAudioState();
  }

  function setVideoEvidence(mediaObj, shouldBeInEvidence, { silentVideoOnly = false } = {}) {
    if (destroyed || !mediaObj || !mediaObj.isVideo) return;
    const vid = mediaObj.el;

    if (shouldBeInEvidence) {
      clearTimeout(mediaObj.releaseTimer);
      mediaObj.releaseTimer = null;
      mediaObj.load('auto');

      const wasInEvidence = mediaObj.inEvidence;
      mediaObj.inEvidence = !silentVideoOnly;
      mediaObj.fadeTween?.kill();
      clearTimeout(mediaObj.pauseTimer);

      const targetGain = getTargetVideoGain();

      if (silentVideoOnly || userMuted || targetGain <= 0.0005) {
        muteVideoOutput(mediaObj, { muteEl: true });
        vid.play().catch(() => {});
        syncTopbarAudioState();
        return;
      }

      ensureLimiterPipeline(mediaObj);

      if (wasInEvidence && !vid.paused && !vid.muted && Math.abs(mediaObj.gainProxy.vol - targetGain) <= 0.015) {
        mediaObj.gainProxy.vol = targetGain;
        applyVideoMix(mediaObj);
        syncTopbarAudioState();
        return;
      }

      vid.muted = false;
      applyVideoMix(mediaObj);
      const playPromise = vid.play();

      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            if (destroyed || !mediaObj.inEvidence) return;
            if (userMuted || getTargetVideoGain() <= 0.0005) {
              muteVideoOutput(mediaObj, { muteEl: true });
              syncTopbarAudioState();
              return;
            }
            ensureLimiterPipeline(mediaObj);
            mediaObj.fadeTween?.kill();
            mediaObj.fadeTween = gsap.to(mediaObj.gainProxy, {
              vol: getTargetVideoGain(),
              duration: VIDEO_AUDIO_CONFIG.fadeInSec,
              ease: 'sine.out',
              onUpdate: () => {
                if (!userMuted && mediaObj.inEvidence) {
                  applyVideoMix(mediaObj);
                }
              },
            });
            syncTopbarAudioState();
          })
          .catch(error => {
            // Leaving a slide aborts play(). Only an autoplay block needs a muted retry.
            if (destroyed || !mediaObj.inEvidence || error.name !== 'NotAllowedError') return;
            userMuted = true;
            muteVideoOutput(mediaObj, { muteEl: true });
            vid.play().catch(() => {});
            syncTopbarAudioState();
          });
      }
      return;
    }

    if (vid.hasAttribute('src') && !mediaObj.releaseTimer &&
        vid.parentElement?.matches('.pview-hero-slide:not(.is-active)')) {
      mediaObj.releaseTimer = setTimeout(() => {
        mediaObj.releaseTimer = null;
        if (!mediaObj.inEvidence && !vid.parentElement?.classList.contains('is-active')) {
          vid.pause();
          vid.removeAttribute('src');
          vid.load();
        }
      }, 900);
    }
    if (!mediaObj.inEvidence && vid.paused) return;
    mediaObj.inEvidence = false;
    mediaObj.fadeTween?.kill();
    clearTimeout(mediaObj.pauseTimer);
    syncTopbarAudioState();

    if (vid.paused) {
      muteVideoOutput(mediaObj);
      return;
    }

    if (!vid.muted && mediaObj.gainProxy.vol > 0.005) {
      mediaObj.fadeTween = gsap.to(mediaObj.gainProxy, {
        vol: 0,
        duration: VIDEO_AUDIO_CONFIG.fadeOutSec,
        ease: 'sine.inOut',
        onUpdate: () => {
          applyVideoMix(mediaObj);
        },
        onComplete: () => {
          muteVideoOutput(mediaObj);
          if (!mediaObj.inEvidence) vid.pause();
        },
      });
    } else {
      muteVideoOutput(mediaObj);
      mediaObj.pauseTimer = setTimeout(() => {
        if (!mediaObj.inEvidence) vid.pause();
      }, 480);
    }
  }

  function syncAllVideoEvidence() {
    if (destroyed) return;
    if (document.hidden) {
      allVideoControllers.forEach((vc) => setVideoEvidence(vc, false));
      return;
    }

    if (mode === 'selector' || mode === 'reversing') {
      const targetHeroIdx = wheelStepper.state.anchor;
      heroSlides.forEach(({ mediaObj }, idx) => {
        if (mediaObj?.isVideo) setVideoEvidence(mediaObj, idx === targetHeroIdx);
      });
      tunnelItemsDOM.forEach(({ mediaObj }) => {
        if (mediaObj?.isVideo) setVideoEvidence(mediaObj, false);
      });
      syncTopbarAudioState();
      return;
    }

    if (mode === 'case') {
      const stopAnchor = caseStepper.state.anchor;
      const isAtFinalPortal = stopAnchor === caseStepper.state.maxIndex;

      heroSlides.forEach(({ mediaObj }, idx) => {
        if (!mediaObj?.isVideo) return;
        const inCoverFocus = stopAnchor === 0 && idx === activeIndex;
        const inPortalFocus = isAtFinalPortal && idx === nextExitProjectIndex;
        setVideoEvidence(mediaObj, inCoverFocus || inPortalFocus);
      });

      tunnelItemsDOM.forEach((item, i) => {
        if (!item.mediaObj?.isVideo) return;
        if (item.isReturnPortal) {
          setVideoEvidence(item.mediaObj, isAtFinalPortal, { silentVideoOnly: true });
        } else {
          setVideoEvidence(item.mediaObj, stopAnchor === i + 2);
        }
      });
      syncTopbarAudioState();
    }
  }

  function ensureTunnelLoadedUpTo(maxGalleryIndex) {
    const limit = clamp(maxGalleryIndex, 0, tunnelItemsDOM.length - 1);
    for (let i = 0; i <= limit; i++) {
      tunnelItemsDOM[i]?.ensureLoaded?.();
    }
  }

  const wheelStepper = createDetentController({
    initialIndex: startIndex,
    maxIndex: Math.max(0, projects.length - 1),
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
    onCommitTarget: (nextStop, prevStop) => {
      if (nextStop >= 1) {
        ensureTunnelLoadedUpTo(Math.max(0, nextStop - 1));
      }

      if (mode === 'case') {
        const shouldPlaySwoosh = SLIDE_SWOOSH_CONFIG.onlyGalleryCards
          ? nextStop >= 2 || prevStop >= 2
          : true;
        if (shouldPlaySwoosh) {
          const dir = nextStop >= prevStop ? 1 : -1;
          playSlideSwoosh(dir, explicitUserMuted || userMuted, masterSlider);
        }
      }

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

  function disposeMediaController(mediaObj) {
    if (!mediaObj?.isVideo) return;
    mediaObj.fadeTween?.kill();
    clearTimeout(mediaObj.pauseTimer);
    clearTimeout(mediaObj.releaseTimer);
    clearTimeout(mediaObj.retryTimer);
    mediaObj.inEvidence = false;
    mediaObj.audioPipeline?.dispose();
    mediaObj.audioPipeline = null;
    mediaObj.el.pause();
    mediaObj.el.removeAttribute('src');
    mediaObj.el.load();
    allVideoControllers.delete(mediaObj);
  }

  function createMediaWrapper(mediaSpec, { project, preloadMode = 'auto', mixChannel = 'cover' } = {}) {
    if (!mediaSpec?.src || mediaSpec.type === 'none') return null;

    // Stay within this project if a file is unavailable or the codec is unsupported.
    function projectImage(primary) {
      const candidates = [...new Set([primary, mediaSpec.poster, project.hero?.poster,
        ...project.gallery.filter(item => item.type === 'image').map(item => item.src),
      ].filter(Boolean))];
      const img = document.createElement('img');
      img.decoding = 'async';
      img.alt = '';
      img.onerror = () => {
        if (destroyed || !img.parentNode) return;
        const next = candidates.shift();
        if (next) img.src = next;
        else {
          img.onerror = null;
          img.alt = i18n.resolve(project.title);
          img.removeAttribute('src');
        }
      };
      if (candidates.length) img.src = candidates.shift();
      else img.alt = i18n.resolve(project.title);
      return img;
    }

    if (mediaSpec.type !== 'video') {
      return { el: projectImage(mediaSpec.src), isVideo: false };
    }

    const vid = document.createElement('video');
    vid.muted = vid.defaultMuted = vid.loop = vid.playsInline = true;
    vid.volume = 0;
    const controller = {
      el: vid, mixChannel, isVideo: true, inEvidence: false,
      gainProxy: { vol: 0 }, fadeTween: null, pauseTimer: null,
      releaseTimer: null, retryTimer: null, audioPipeline: null,
      load(mode) {
        vid.preload = mode;
        if (mode === 'none' || vid.hasAttribute('src')) return;
        if (mediaSpec.poster) vid.poster = mediaSpec.poster;
        vid.src = mediaSpec.src;
      },
    };
    allVideoControllers.add(controller);
    let retried = false;
    vid.addEventListener('error', () => {
      if (destroyed || !allVideoControllers.has(controller) || !vid.hasAttribute('src')) return;
      if (!retried && vid.error?.code === MediaError.MEDIA_ERR_NETWORK) {
        retried = true;
        controller.retryTimer = setTimeout(() => {
          if (!vid.hasAttribute('src')) return;
          vid.load();
          syncAllVideoEvidence();
        }, 450);
        return;
      }
      const image = projectImage(mediaSpec.poster);
      disposeMediaController(controller);
      vid.replaceWith(image);
      controller.el = image;
      controller.isVideo = false;
      syncTopbarAudioState();
    });
    controller.load(preloadMode);
    return controller;
  }

  function updateWheelLabels() {
    wheelItemEls.forEach((btn, idx) => {
      const proj = projects[idx];
      if (!proj) return;
      const titleSpan = btn.querySelector('.pview-wheel-title');
      const badgeSpan = btn.querySelector('.pview-wheel-badge');
      if (titleSpan) titleSpan.textContent = i18n.resolve(proj.title);
      if (badgeSpan) {
        badgeSpan.textContent = proj.year || '';
      }
    });
  }

  function updateSelectorCopyAndButtons(idx) {
    const proj = projects[idx];
    if (!proj) return;
    selectorDescEl.textContent = i18n.resolve(proj.selectorBrief);
    btnOpenCase.classList.remove('is-disabled');
    const action = i18n.t('portfolio.openCase');
    const fullLabel = action + ' ' + i18n.resolve(proj.title);
    btnOpenCase.setAttribute('aria-label', fullLabel);
    lblOpenCase.textContent = fullLabel;
    if (btnOpenCase.scrollWidth > btnOpenCase.clientWidth + 1) lblOpenCase.textContent = action;
  }

  function renderWheelGeometry(wheelPos, isSnapping = false) {
    lastRenderedWheelPos = wheelPos;
    lastRenderedWheelSnapping = isSnapping;

    const baseStep = window.innerWidth <= 860
      ? Math.max(33, Math.min(48, window.innerWidth * .092, window.innerHeight * .055))
      : Math.min(64, window.innerHeight * .068);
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
  }

  function buildSelectorAndHeroes() {
    heroSlides.forEach(({ mediaObj }) => disposeMediaController(mediaObj));
    heroBgEl.innerHTML = '';
    wheelListEl.innerHTML = '';

    heroSlides = projects.map((proj, idx) => {
      const slide = document.createElement('div');
      slide.className = 'pview-hero-slide';
      slide.style.background = proj.hero?.fallbackGradient || '#0c1017';

      const mediaObj = createMediaWrapper(proj.hero, { project: proj,
        preloadMode: idx === activeIndex ? 'auto' : 'none',
      });
      if (mediaObj) slide.appendChild(mediaObj.el);
      heroBgEl.appendChild(slide);

      return {
        slide,
        mediaObj,
        idx,
      };
    });

    wheelItemEls = projects.map((proj, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pview-wheel-item';
      btn.innerHTML = `<span class="pview-wheel-title"></span><span class="pview-wheel-badge"></span>`;

      btn.addEventListener('click', () => {
        unlockSwooshContext();
        if (mode !== 'selector') return;
        const currentProj = projects[idx];
        if (idx === wheelStepper.state.anchor && !wheelStepper.state.isSnapping) {
          if (currentProj?.hasCase) enterCaseSeamless({ pushUrl: true, fromRoulette: true });
        } else {
          wheelStepper.commitTo(idx, { fromWheel: false, durationOverride: 0.68 });
        }
      });

      wheelListEl.appendChild(btn);
      return btn;
    });

    updateWheelLabels();
    applyActiveProjectHero(activeIndex, true);
    renderWheelGeometry(activeIndex, false);
  }

  function applyActiveProjectHero(nextIdx, force = false) {
    if (!force && nextIdx === activeIndex) return;
    activeIndex = nextIdx;
    if (!force) {
      try { playSliderHoverSound(); } catch {}
    }

    heroSlides.forEach(({ slide, mediaObj }, i) => {
      const isCurrent = i === activeIndex;
      slide.classList.toggle('is-active', isCurrent);
      if (isCurrent && mediaObj?.isVideo && mediaObj.el.preload === 'none') {
        mediaObj.load('metadata');
      }
    });

    updateSelectorCopyAndButtons(activeIndex);
  }

  function prepareBackgroundHeroForExit(exitIdx) {
    heroSlides.forEach(({ slide, mediaObj }, i) => {
      const isTarget = i === exitIdx;
      slide.classList.toggle('is-active', isTarget);
      if (isTarget && mediaObj?.isVideo && mediaObj.el.preload === 'none') {
        mediaObj.load('auto');
      }
    });
    updateSelectorCopyAndButtons(exitIdx);
  }

  function updateCaseCopyOnly(proj) {
    if (!proj?.hasCase) return;
    const scopeStr = i18n.resolve(proj.scope);
    coverEyebrow.textContent = [proj.client, proj.year, scopeStr].filter(Boolean).join(' · ');
    coverTitle.textContent = i18n.resolve(proj.title);
    coverShort.textContent = i18n.resolve(proj.coverShort);
    scrollHintLabel.textContent = i18n.t('portfolio.scrollExplore').replace(/\s*↓\s*$/, '');

    edKicker.textContent = i18n.t('portfolio.challengeKicker');
    edHeadline.textContent = i18n.resolve(proj.headline);
    const wins = i18n.t('about.awardsList').filter(item => item.route === '/work/' + proj.slug);
    edAwards.hidden = !wins.length;
    edAwards.replaceChildren();
    if (wins.length) {
      const label = document.createElement('small');
      label.textContent = i18n.t('portfolio.awardWinner');
      edAwards.append(label);
      for (const win of wins) {
        const line = document.createElement('strong');
        line.textContent = win.award + ' · ' + win.year;
        edAwards.append(line);
      }
      for (const credit of new Set(wins.map(win => win.credit).filter(Boolean))) {
        const line = document.createElement('span');
        line.textContent = credit;
        edAwards.append(line);
      }
    }
    const eventsByRoute = i18n.t('portfolio.exhibitionsByRoute');
    const events = Array.isArray(eventsByRoute?.['/work/' + proj.slug])
      ? eventsByRoute['/work/' + proj.slug]
      : [];
    edExhibitions.hidden = !events.length;
    edExhibitions.replaceChildren();
    if (events.length) {
      const label = document.createElement('small');
      label.textContent = i18n.t('portfolio.exhibitedAt');
      const line = document.createElement('strong');
      line.textContent = events.join(' · ');
      edExhibitions.append(label, line);
    }
    edMeta.innerHTML = `
      <div><small>${i18n.t('portfolio.metaClient')}</small><strong>${proj.client}</strong></div>
      ${proj.year ? `<div><small>${i18n.t('portfolio.metaYear')}</small><strong>${proj.year}</strong></div>` : ''}
      <div><small>${i18n.t('portfolio.metaScope')}</small><strong>${scopeStr}</strong></div>
    `;
    titleChallenge.textContent = i18n.t('portfolio.challengeTitle');
    titleProcess.textContent = i18n.t('portfolio.processTitle');
    titleResult.textContent = i18n.t('portfolio.resultTitle');

    edChallenge.textContent = i18n.resolve(proj.challenge);
    edProcess.textContent = i18n.resolve(proj.process);
    edResult.textContent = i18n.resolve(proj.result);
    storyBtn.textContent = i18n.lang === 'pt-BR' ? 'Ver ficha' : 'Project info';
    const blocks = [edChallenge, edProcess, edResult];
    for (const block of blocks) block.closest('article').hidden = !block.textContent.trim();
    if (!blocks.some(block => block.textContent.trim())) {
      const photos = proj.gallery.filter(m => m.type === 'image').length;
      const videos = proj.gallery.filter(m => m.type === 'video').length;
      edKicker.textContent = i18n.lang === 'pt-BR' ? 'Ficha do projeto' : 'Project info';
      titleResult.textContent = i18n.lang === 'pt-BR' ? 'Galeria' : 'Gallery';
      edResult.textContent = i18n.lang === 'pt-BR'
        ? `${videos} vídeo${videos === 1 ? '' : 's'} · ${photos} ${photos === 1 ? 'imagem' : 'imagens'}`
        : `${videos} video${videos === 1 ? '' : 's'} · ${photos} image${photos === 1 ? '' : 's'}`;
      edResult.closest('article').hidden = false;
    }

    const committedGalleryIdx = caseStepper.state.anchor - 1;
    const item = tunnelItemsDOM[committedGalleryIdx - 1];
    if (item && !item.isReturnPortal) {
      galleryCaptionEl.textContent = i18n.resolve(item.rawCaption);
    }
  }

  function cleanupTunnelVideos() {
    tunnelItemsDOM.forEach(({ mediaObj }) => disposeMediaController(mediaObj));
  }

  function populateCaseDOM(proj, exitProj, { deferOffscreenGallery = false } = {}) {
    cleanupTunnelVideos();
    updateCaseCopyOnly(proj);

    tunnelStageEl.innerHTML = '';
    const galleryItems = proj.gallery || [];

    tunnelItemsDOM = galleryItems.map((itemSpec, i) => {
      const wrap = document.createElement('div');
      wrap.className = 'pview-tunnel-item';
      wrap.style.zIndex = String(10 + i);

      const dimEl = document.createElement('div');
      dimEl.className = 'pview-tunnel-dim';
      const borderEl = document.createElement('div');
      borderEl.className = 'pview-tunnel-border';
      wrap.append(dimEl, borderEl);
      tunnelStageEl.appendChild(wrap);

      const entry = {
        wrap,
        mediaObj: null,
        dimEl,
        borderEl,
        rawCaption: itemSpec.caption || '',
        loaded: false,
        ensureLoaded() {
          if (entry.loaded || destroyed) return;
          entry.loaded = true;
          const mObj = createMediaWrapper(itemSpec, { project: proj, preloadMode: 'metadata', mixChannel: 'gallery' });
          if (mObj) {
            entry.mediaObj = mObj;
            wrap.insertBefore(mObj.el, dimEl);
          }
        },
      };

      if (!deferOffscreenGallery && i === 0) {
        entry.ensureLoaded();
      }
      return entry;
    });

    const returnWrap = document.createElement('div');
    returnWrap.className = 'pview-tunnel-item';
    returnWrap.style.zIndex = String(15 + galleryItems.length);
    returnWrap.style.background = exitProj.hero?.fallbackGradient || '#090c12';
    const returnVignette = document.createElement('div');
    returnVignette.style.cssText =
      'position:absolute;inset:0;background:radial-gradient(circle at 68% 48%,rgba(8,10,15,0.14) 0%,rgba(8,10,15,0.54) 65%,rgba(8,10,15,0.78) 100%);pointer-events:none;';
    returnWrap.appendChild(returnVignette);
    tunnelStageEl.appendChild(returnWrap);

    const portalEntry = {
      wrap: returnWrap,
      mediaObj: null,
      dimEl: null,
      borderEl: null,
      isReturnPortal: true,
      rawCaption: '',
      loaded: false,
      ensureLoaded() {
        if (portalEntry.loaded || destroyed) return;
        portalEntry.loaded = true;
        const mObj = createMediaWrapper(exitProj.hero, { project: exitProj, preloadMode: 'metadata' });
        if (mObj) {
          portalEntry.mediaObj = mObj;
          returnWrap.insertBefore(mObj.el, returnVignette);
        }
      },
    };

    tunnelItemsDOM.push(portalEntry);

    const maxStop = galleryItems.length + 2;
    caseStepper.resetTo(0, maxStop);
    lastRenderedCasePos = -999;
  }

  function syncPortfolioUrl(slug = null, replace = false) {
    const targetPath = slug ? `/work/${slug}` : '/work';
    router.writeUrl(targetPath, replace);
    if (slug) setProjectTitle(projects[activeIndex]);
    else document.title = `OJO STUDIO · ${i18n.t('nav.work').toUpperCase()}`;
  }

  function enterCaseSeamless({ pushUrl = true, fromRoulette = false, immediate = false } = {}) {
    if (mode !== 'selector') return;
    const proj = projects[activeIndex];
    if (!proj?.hasCase) return;

    clearTransitionTimers();

    if (fromRoulette) {
      directCaseFromExperience = false;
      unlockSwooshContext();
      if (userMuted && !explicitUserMuted && masterSlider > 0.005) {
        userMuted = false;
      }
      try { playSliderClickSound(); } catch {}
    }

    wheelStepper.resetTo(activeIndex, Math.max(0, projects.length - 1));
    renderWheelGeometry(activeIndex, false);
    wheelItemEls.forEach((el, idx) => {
      el.classList.toggle('is-selected-anchor', idx === activeIndex);
    });

    nextExitProjectIndex = pickRandomOtherProjectIndex(activeIndex);
    const exitProj = projects[nextExitProjectIndex];

    populateCaseDOM(proj, exitProj, { deferOffscreenGallery: immediate });
    mode = 'case';
    caseWrapEl.setAttribute('aria-hidden', 'false');
    setInkTheme(false);
    renderCaseFrame(0);

    if (immediate) {
      root.classList.add('in-case-mode', 'is-cover-revealed', 'is-cover-instant');
      requestAnimationFrame(() => root.classList.remove('is-cover-instant'));
    } else {
      root.classList.remove('is-cover-revealed', 'is-cover-instant', 'is-cover-closing', 'is-case-dissolving');
      root.classList.add('is-wheel-fading', 'in-case-mode');
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (!destroyed && mode === 'case') {
            root.classList.add('is-cover-revealed');
          }
        });
      });
      openWheelFadeTimer = setTimeout(() => {
        root.classList.remove('is-wheel-fading');
      }, 480);
    }

    syncBackButtons(0);
    if (pushUrl) syncPortfolioUrl(proj.slug, false);
    syncAllVideoEvidence();
  }

  function exitCaseReverseSeamless({ updateBrowserUrl = true } = {}) {
    if (mode !== 'case') return;
    clearTransitionTimers();

    const startPos = caseStepper.state.pos;
    mode = 'reversing';

    try { playSliderClickSound(); } catch {}

    applyActiveProjectHero(activeIndex, true);
    wheelStepper.resetTo(activeIndex, Math.max(0, projects.length - 1));
    selectorDetailsEl.classList.remove('is-snapping');
    selectorDetailsEl.style.opacity = '';
    renderWheelGeometry(activeIndex, false);
    setInkTheme(false);
    syncAllVideoEvidence();

    if (startPos < 0.25) {
      caseStepper.resetTo(0, caseStepper.state.maxIndex);
      renderCaseFrame(0);
      wheelItemEls.forEach((el, idx) => {
        el.classList.toggle('is-selected-anchor', idx === activeIndex);
      });

      root.classList.add('is-cover-closing', 'is-wheel-fading');
      root.classList.remove('is-cover-revealed');

      reversePhaseTimer1 = setTimeout(() => {
        if (destroyed) return;
        root.classList.remove('in-case-mode');
        wheelItemEls.forEach((el) => el.classList.remove('is-selected-anchor'));
        caseWrapEl.setAttribute('aria-hidden', 'true');
        if (updateBrowserUrl) syncPortfolioUrl(null, false);
      }, 190);

      reversePhaseTimer2 = setTimeout(() => {
        if (destroyed) return;
        cleanupTunnelVideos();
        tunnelStageEl.innerHTML = '';
        tunnelItemsDOM = [];
        caseStepper.resetTo(0, 5);
        lastRenderedCasePos = -999;
        lastRenderedWheelPos = -999;
        root.classList.remove('is-cover-closing', 'is-wheel-fading');
        mode = 'selector';
        syncBackButtons(0);
        syncAllVideoEvidence();
      }, 620);
      return;
    }

    btnBackProjects.classList.remove('is-visible');
    galleryHudEl.classList.remove('is-visible');
    wheelItemEls.forEach((el) => el.classList.remove('is-selected-anchor'));

    root.classList.add('is-wheel-fading', 'is-case-dissolving');
    root.classList.remove('in-case-mode', 'is-cover-revealed');
    if (updateBrowserUrl) syncPortfolioUrl(null, false);

    reversePhaseTimer2 = setTimeout(() => {
      if (destroyed) return;
      cleanupTunnelVideos();
      tunnelStageEl.innerHTML = '';
      tunnelItemsDOM = [];
      caseStepper.resetTo(0, 5);
      lastRenderedCasePos = -999;
      lastRenderedWheelPos = -999;
      caseWrapEl.setAttribute('aria-hidden', 'true');
      root.classList.remove('is-wheel-fading', 'is-case-dissolving', 'is-cover-closing');
      mode = 'selector';
      syncBackButtons(0);
      syncAllVideoEvidence();
    }, 450);
  }

  function finishCaseToNextRandomProject() {
    if (mode !== 'case') return;
    clearTransitionTimers();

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

    directCaseFromExperience = false;
    const prevIdx = activeIndex;
    activeIndex = nextExitProjectIndex;
    applyActiveProjectHero(activeIndex, true);

    const settleOffset = nextExitProjectIndex > prevIdx ? -0.38 : 0.38;
    mode = 'selector';
    caseStepper.resetTo(0, 5);
    lastRenderedCasePos = -999;
    lastRenderedWheelPos = -999;
    setInkTheme(false);
    clearCaseSelectionClasses();
    caseWrapEl.setAttribute('aria-hidden', 'true');
    selectorDetailsEl.classList.remove('is-snapping');

    wheelStepper.settleFromOffset(activeIndex, settleOffset, 0.48);
    syncPortfolioUrl(null, false);
    syncBackButtons(0);
    try { playSliderHoverSound(); } catch {}
    syncAllVideoEvidence();
  }

  function handleBackAction() {
    unlockSwooshContext();
    if (mode === 'reversing') return;
    if (mode === 'case') {
      if (directCaseFromLp && onReturnToLp) {
        onReturnToLp(lpReturn);
      } else if (directCaseFromExperience && onReturnToExperience) {
        onReturnToExperience();
      } else {
        exitCaseReverseSeamless({ updateBrowserUrl: true });
      }
    } else if (mode === 'selector' && experienceReturn && onReturnToExperience) {
      onReturnToExperience();
    }
  }

  btnBackProjects.addEventListener('pointerenter', () => playSliderHoverSound());
  btnBackProjects.addEventListener('click', handleBackAction);

  btnCoverBack.addEventListener('pointerenter', () => playSliderHoverSound());
  btnCoverBack.addEventListener('click', handleBackAction);

  btnOpenCase.addEventListener('pointerenter', () => playSliderHoverSound());
  btnOpenCase.addEventListener('click', () => enterCaseSeamless({ pushUrl: true, fromRoulette: true }));

  scrollHintBtn.addEventListener('pointerenter', () => {
    playSliderHoverSound();
    if (mode === 'case') ensureTunnelLoadedUpTo(0);
  });
  scrollHintBtn.addEventListener('click', () => {
    unlockSwooshContext();
    if (mode === 'case' && caseStepper.state.anchor === 0) {
      ensureTunnelLoadedUpTo(0);
      caseStepper.commitTo(1);
    }
  });

  storyBtn.addEventListener('click', () => {
    if (mode !== 'case') return;
    caseStepper.resetTo(1, caseStepper.state.maxIndex);
    renderCaseFrame(1);
    syncAllVideoEvidence();
    whiteScreenEl.tabIndex = -1;
    whiteScreenEl.focus({ preventScroll: true });
  });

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
      whiteScreenEl.style.transform = `translate3d(0, ${p <= 0.001 ? '100%' : '0px'}, 0)`;
    } else if (Math.abs(p - 1) <= 0.002) {
      whiteScreenEl.style.visibility = 'visible';
      whiteScreenEl.style.opacity = '1';
      whiteScreenEl.style.transform = 'none';
    } else {
      whiteScreenEl.style.visibility = 'visible';
      whiteScreenEl.style.opacity = (1 - clamp((p - 1.15) / .8, 0, 1)).toFixed(3);
      const whiteY = (1 - tWhite) * 100;
      const whiteRecede = 1 - clamp(p - 1, 0, 1) * 0.048;
      whiteScreenEl.style.transform = `translate3d(0, ${whiteY.toFixed(2)}%, 0) scale(${whiteRecede.toFixed(4)})`;
    }

    const isWhiteDominant = p > 0.58 && p < 1.62;
    setInkTheme(isWhiteDominant);
    syncBackButtons(p);

    const g = p - 1.0;
    const FRAME_SCALE = window.innerWidth <= 760 ? .84 : .65;
    tunnelStageEl.style.backgroundColor = 'rgba(6,7,10,' + (.64 * clamp(g,0,1)) + ')';

    const committedGalleryIdx = caseStepper.state.anchor - 1;
    if (g > 0.45 && g < M + 0.65 && committedGalleryIdx >= 1 && committedGalleryIdx <= M) {
      galleryHudEl.classList.add('is-visible');
      galleryCounterEl.textContent = `${String(committedGalleryIdx).padStart(2, '0')} / ${String(M).padStart(2, '0')}`;
      galleryCaptionEl.textContent = i18n.resolve(tunnelItemsDOM[committedGalleryIdx - 1]?.rawCaption);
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
        item.ensureLoaded?.();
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

      // Every slide, including the opening film, enters as a framed foreground card.
      const phase = g - i;
      if (phase <= 0 || phase >= 3) {
        wrap.style.visibility = 'hidden';
        wrap.style.opacity = '0';
        return;
      }
      item.ensureLoaded();
      const enter = clamp(phase, 0, 1);
      const back = clamp(phase - 1, 0, 1);
      const fade = clamp(phase - 2, 0, 1);
      const depth = -840 * (1 - enter) - 380 * back - 140 * fade;
      const scale = FRAME_SCALE + (1.38 - FRAME_SCALE) * back + .18 * fade;
      wrap.style.visibility = 'visible';
      wrap.style.opacity = (enter * (1 - fade)).toFixed(3);
      wrap.style.transform = `perspective(1200px) translateZ(${depth}px) scale(${scale})`;
      wrap.style.borderRadius = (8 * (1 - back)) + 'px';
      dimEl.style.opacity = (.64 * back + .2 * fade).toFixed(3);
      borderEl.style.opacity = (1 - back).toFixed(3);
    });
  }

  const onWheel = (e) => {
    if (document.body.classList.contains('ojo-debug-open')) return;
    if (e.target?.closest?.('.ojo-gnav__audio-group')) return;
    e.preventDefault();
    if (mode === 'reversing') return;

    const rawPx = e.deltaMode === 1 ? e.deltaY * 38 : clamp(e.deltaY, -135, 135);
    if (Math.abs(rawPx) < 0.5) return;

    if (mode === 'selector') {
      wheelStepper.feedDelta(rawPx);
    } else if (mode === 'case') {
      if (caseStepper.state.anchor >= 1 || rawPx > 0) {
        ensureTunnelLoadedUpTo(Math.max(0, caseStepper.state.anchor));
      }
      caseStepper.feedDelta(rawPx);
    }
  };

  let lastDragY = null;
  let dragMult = 1.15;

  const onPointerDown = (e) => {
    unlockSwooshContext();
    if (document.body.classList.contains('ojo-debug-open')) return;
    if (e.target.closest('button, a, input, #global-header-slot')) return;
    lastDragY = e.clientY;
    dragMult = e.pointerType === 'touch' ? 1.65 : 1.15;
    if (mode === 'case' && caseStepper.state.anchor >= 1) {
      ensureTunnelLoadedUpTo(caseStepper.state.anchor);
    }
  };

  const onPointerMove = (e) => {
    if (lastDragY === null || mode === 'reversing') return;
    const dy = (lastDragY - e.clientY) * dragMult;
    lastDragY = e.clientY;
    if (Math.abs(dy) < 0.5) return;

    if (mode === 'selector') wheelStepper.feedDelta(dy);
    else if (mode === 'case') caseStepper.feedDelta(dy);
  };

  const onPointerUp = () => {
    if (lastDragY === null) return;
    lastDragY = null;
    if (mode === 'selector') wheelStepper.triggerRebound();
    else if (mode === 'case') caseStepper.triggerRebound();
  };

  const onKeyDown = (e) => {
    unlockSwooshContext();
    if (document.body.classList.contains('ojo-debug-open') || mode === 'reversing') return;
    if (e.target?.closest?.('input')) return;

    if (mode === 'selector') {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        wheelStepper.commitTo(wheelStepper.state.anchor + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        wheelStepper.commitTo(wheelStepper.state.anchor - 1);
      } else if (e.key === 'Enter') {
        enterCaseSeamless({ pushUrl: true, fromRoulette: true });
      } else if (e.key === 'Escape' && experienceReturn && onReturnToExperience) {
        onReturnToExperience();
      }
    } else if (mode === 'case') {
      if (e.key === 'ArrowDown' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        ensureTunnelLoadedUpTo(Math.max(0, caseStepper.state.anchor));
        caseStepper.commitTo(caseStepper.state.anchor + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        caseStepper.commitTo(caseStepper.state.anchor - 1);
      } else if (e.key === 'Escape') {
        handleBackAction();
      }
    }
  };

  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  document.addEventListener('visibilitychange', syncAllVideoEvidence);

  const refitSelector = () => {
    if (mode === 'case') return;
    updateSelectorCopyAndButtons(activeIndex);
    renderWheelGeometry(lastRenderedWheelPos, lastRenderedWheelSnapping);
  };
  window.addEventListener('resize', refitSelector);

  const offLang = i18n.onChange(() => {
    updateWheelLabels();
    updateSelectorCopyAndButtons(activeIndex);
    syncBackButtons();
    syncTopbarAudioState();
    if (mode === 'case') {
      updateCaseCopyOnly(projects[activeIndex]);
    }
  });

  function tick() {
    if (destroyed) return;
    requestAnimationFrame(tick);

    if (mode === 'selector') {
      const wheelPos = wheelStepper.updateFrame();
      const isSnapping = wheelStepper.state.isSnapping;
      const pullRatio = isSnapping ? -1 : Math.abs(wheelStepper.state.smoothTension);

      if (Math.abs(pullRatio - lastRenderedTension) > 0.001) {
        lastRenderedTension = pullRatio;
        selectorDetailsEl.style.opacity = isSnapping ? '' : (1 - pullRatio * 0.45).toFixed(3);
      }

      if (
        Math.abs(wheelPos - lastRenderedWheelPos) > 0.0001 ||
        isSnapping !== lastRenderedWheelSnapping
      ) {
        renderWheelGeometry(wheelPos, isSnapping);
      }
    } else if (mode === 'case') {
      const casePos = caseStepper.updateFrame();
      if (Math.abs(casePos - lastRenderedCasePos) > 0.0001) {
        lastRenderedCasePos = casePos;
        renderCaseFrame(casePos);
      }
    }
  }

  buildSelectorAndHeroes();
  syncBackButtons(0);
  syncTopbarAudioState();

  if (openDirectlyInCase) {
    enterCaseSeamless({ pushUrl: false, fromRoulette: false, immediate: true });
  } else {
    syncAllVideoEvidence();
  }

  tick();

  function syncSlugFromBrowser(nextSlug) {
    if (destroyed) return;
    if (!nextSlug && mode === 'case') {
      exitCaseReverseSeamless({ updateBrowserUrl: false });
    } else if (nextSlug) {
      const idx = findCaseIndexBySlug(nextSlug, projects);
      if (idx >= 0) {
        applyActiveProjectHero(idx, true);
        wheelStepper.resetTo(idx, Math.max(0, projects.length - 1));
        if (projects[idx]?.hasCase && mode === 'selector') {
          enterCaseSeamless({ pushUrl: false, fromRoulette: false, immediate: false });
        } else {
          syncAllVideoEvidence();
        }
      }
    }
  }

  const cleanup = () => {
    destroyed = true;
    offMix();
    offMasterVolBus();
    clearTransitionTimers();
    topbar?.setAudioControl({ visible: false, onToggle: null, onVolumeChange: null });
    window.removeEventListener('resize', refitSelector);
    offLang();
    wheelStepper.destroy();
    caseStepper.destroy();

    window.removeEventListener('wheel', onWheel);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    window.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('visibilitychange', syncAllVideoEvidence);

    allVideoControllers.forEach(disposeMediaController);
  };

  cleanup.isPortfolioController = true;
  cleanup.syncSlugFromBrowser = syncSlugFromBrowser;
  return cleanup;
}

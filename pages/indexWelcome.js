import { createCircleCTA } from '../design-system/components.js';
import { isMobileExperienceBypass } from '../design-system/tokens.js';
import { playSliderHoverSound, playSliderClickSound } from '../ui/uiAudio.js';

const WELCOME_VIDEO_SRC = './assets/videos/video_homepage.webm';

export function renderWelcomeIndex({
  container,
  router,
  i18n,
  eventBus,
  getPreloadState,
  onVideoSettled,
}) {
  const section = document.createElement('section');
  section.className = 'ojo-welcome';
  const poster = isMobileExperienceBypass() || Math.max(window.innerWidth, window.innerHeight * 1.5) * (window.devicePixelRatio || 1) <= 1920
    ? './assets/PlaceholderHero.webp'
    : './assets/optimized/cover.d7889a50cdff.webp';

  const saveData = navigator.connection?.saveData;
  const prefersReducedMotion = saveData ||
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  section.innerHTML = `
    <div class="ojo-welcome__media" aria-hidden="true">
      <div class="ojo-welcome__fallback" style="background-image: url('${poster}')"></div>
      <video
        class="ojo-welcome__video"
        id="welcomeBgVideo"
        poster="${poster}"
        muted
        loop
        playsinline
        ${prefersReducedMotion ? '' : 'autoplay'}
        preload="${saveData ? 'none' : 'metadata'}"
      >
        <source src="${WELCOME_VIDEO_SRC}" type="video/webm" />
      </video>
      <div class="ojo-welcome__overlay"></div>
    </div>

    <div class="ojo-welcome__content" id="welcomeContentRoot"></div>

    <div class="ojo-welcome__media-bar" style="position:fixed;bottom:20px;right:24px;z-index:12;display:flex;align-items:center;gap:14px;font-size:11px;opacity:0.78;">
      <span class="ds-body-mono" id="welcomeVideoCredit">${i18n.t('welcome.videoCredit')}</span>
      <button
        type="button"
        class="ds-btn-pill"
        id="welcomeVideoToggle"
        aria-pressed="${prefersReducedMotion ? 'true' : 'false'}"
        style="padding:5px 12px;font-size:11px;"
      >${prefersReducedMotion ? i18n.t('welcome.playVideo') : i18n.t('welcome.pauseVideo')}</button>
    </div>
  `;

  container.appendChild(section);

  const contentRoot = section.querySelector('#welcomeContentRoot');
  const videoEl = section.querySelector('#welcomeBgVideo');
  const creditEl = section.querySelector('#welcomeVideoCredit');
  const toggleBtn = section.querySelector('#welcomeVideoToggle');

  let isManuallyPaused = prefersReducedMotion;
  let statusDot = null;
  let statusText = null;

  function syncVideoControlUI() {
    if (creditEl) creditEl.textContent = i18n.t('welcome.videoCredit');
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-pressed', String(isManuallyPaused));
      toggleBtn.textContent = isManuallyPaused
        ? i18n.t('welcome.playVideo')
        : i18n.t('welcome.pauseVideo');
    }
  }

  toggleBtn?.addEventListener('pointerenter', () => playSliderHoverSound());
  toggleBtn?.addEventListener('click', () => {
    playSliderClickSound();
    if (videoEl.paused) {
      isManuallyPaused = false;
      videoEl.play().catch(() => {});
    } else {
      isManuallyPaused = true;
      videoEl.pause();
    }
    syncVideoControlUI();
  });

  function syncPreloadBadge(state) {
    if (!statusDot || !statusText) return;
    statusDot.parentElement.style.display = ['deferred', 'failed'].includes(state) ? 'none' : '';
    const isReady = state === 'ready';
    statusDot.classList.toggle('is-ready', isReady);
    statusText.textContent = isReady
      ? i18n.t('welcome.preloadReady')
      : i18n.t('welcome.preloadWarming');
  }

  function renderContent() {
    const isMobile = isMobileExperienceBypass();

    contentRoot.innerHTML = `
      <span class="ds-eyebrow">${i18n.t('welcome.eyebrow')}</span>

      <h1 class="ds-display-hero ojo-welcome__headline">${i18n.t('welcome.headline')}</h1>

      <p class="ds-body-editorial ojo-welcome__intro">${i18n.t('welcome.intro')}</p>

      <p class="ojo-welcome__subintro">${
        isMobile ? `${i18n.t('welcome.mobileTitle')} — ${i18n.t('welcome.mobileBody')}` : i18n.t('welcome.subIntro')
      }</p>

      <div class="ojo-welcome__actions" id="welcomeActions"></div>

      ${
        isMobile
          ? ''
          : `
        <div class="ojo-welcome__status">
          <span class="ojo-welcome__status-dot" id="welcomeStatusDot"></span>
          <span class="ojo-welcome__status-text" id="welcomeStatusText"></span>
        </div>
      `
      }
    `;

    const actionsBox = contentRoot.querySelector('#welcomeActions');

    if (isMobile) {
      const primaryAboutBtn = createCircleCTA({
        label: i18n.t('welcome.aboutCta'),
        onClick: () => router.navigate('/about'),
      });
      primaryAboutBtn.addEventListener('pointerenter', () => playSliderHoverSound());

      const btnImmersive = document.createElement('a');
      btnImmersive.href = router.resolveHref('/experiential');
      btnImmersive.className = 'ds-btn-pill';
      btnImmersive.textContent = i18n.t('welcome.mobileImmersiveCta');
      btnImmersive.addEventListener('click', (e) => {
        e.preventDefault();
        router.navigate('/experiential');
      });

      actionsBox.append(primaryAboutBtn, btnImmersive);
    } else {
      // Dois botões principais na capa para evitar concorrência visual
      const primaryBtn = createCircleCTA({
        label: i18n.t('welcome.enterExperience'),
        onClick: () => router.navigate('/experience'),
      });
      primaryBtn.addEventListener('pointerenter', () => playSliderHoverSound());

      const btnAbout = document.createElement('a');
      btnAbout.href = router.resolveHref('/about');
      btnAbout.className = 'ds-btn-pill';
      btnAbout.textContent = i18n.t('welcome.aboutCta');
      btnAbout.addEventListener('pointerenter', () => playSliderHoverSound());
      btnAbout.addEventListener('click', (e) => {
        e.preventDefault();
        router.navigate('/about');
      });

      actionsBox.append(primaryBtn, btnAbout);
    }

    statusDot = contentRoot.querySelector('#welcomeStatusDot');
    statusText = contentRoot.querySelector('#welcomeStatusText');
    syncPreloadBadge(getPreloadState?.() || 'idle');
    syncVideoControlUI();
  }

  renderContent();

  let settledTriggered = false;
  const notifySettled = () => {
    if (settledTriggered) return;
    settledTriggered = true;
    onVideoSettled?.();
  };

  videoEl.muted = true;
  videoEl.addEventListener('loadeddata', () => {
    videoEl.classList.add('is-ready');
    notifySettled();
  });
  videoEl.addEventListener('error', () => {
    videoEl.style.display = 'none';
    if (toggleBtn) toggleBtn.style.display = 'none';
    notifySettled();
  });

  if (!prefersReducedMotion) {
    videoEl.play().catch(() => notifySettled());
  } else {
    notifySettled();
  }

  const fallbackWarmupTimer = setTimeout(notifySettled, 1100);

  const offPreload = eventBus.on('preload:scene01-status', ({ status }) => {
    syncPreloadBadge(status);
  });
  const offLang = i18n.onChange(() => {
    renderContent();
  });

  return () => {
    clearTimeout(fallbackWarmupTimer);
    offPreload();
    offLang();
    videoEl.pause();
  };
}

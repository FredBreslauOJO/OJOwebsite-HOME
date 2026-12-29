import { startAnalytics } from './core/analytics.js';
import { syncMasterGridVars, isMobileExperienceBypass } from './design-system/tokens.js';
import { createExperienceLoadingScreen } from './design-system/components.js';
import { i18n } from './i18n/index.js';
import { router } from './core/router.js';
import { eventBus } from './core/eventBus.js';
import { setExperienceAudio, initUIAudio, playTransitionSound } from './ui/uiAudio.js';
import { initCursorController } from './ui/cursorController.js';
import { createGlobalTopbar } from './ui/globalTopbar.js';
import { initAmbientGrid } from './ui/ambientGrid.js';
import { UI_CHAPTERS } from './ui/uiConfig.js';
import { getLpReturn, acknowledgePendingLpReturn, clearLpReturn } from './core/lpReturnState.js';

syncMasterGridVars();
const ambientGrid = initAmbientGrid();
window.addEventListener('resize', () => {
  syncMasterGridVars();
  ambientGrid?.refresh();
});

function syncSeoHeadLinks() {
  const origin = 'https://www.ojo-studio.com';
  const basePath = router.current?.basePath || '/';
  const enPath = basePath === '/' ? '/' : basePath;
  const ptPath = basePath === '/' ? '/pt' : `/pt${basePath}`;
  const activeLang = i18n.lang || i18n.locale || 'en';
  const canonicalUrl = origin + (activeLang === 'pt-BR' ? ptPath : enPath);

  const setLink = (rel, href, hreflang = null) => {
    const selector = hreflang
      ? `link[rel="${rel}"][hreflang="${hreflang}"]`
      : `link[rel="${rel}"]:not([hreflang])`;
    let el = document.head.querySelector(selector);
    if (!el) {
      el = document.createElement('link');
      el.setAttribute('rel', rel);
      if (hreflang) el.setAttribute('hreflang', hreflang);
      document.head.appendChild(el);
    }
    el.setAttribute('href', href);
  };

  setLink('canonical', canonicalUrl);
  setLink('alternate', origin + enPath, 'en');
  setLink('alternate', origin + ptPath, 'pt-BR');
  setLink('alternate', origin + enPath, 'x-default');
}

function syncDocumentLang(updateUrl = false) {
  const activeLang = i18n.lang || i18n.locale || 'en';
  document.documentElement.lang = activeLang;
  if (updateUrl && router.current && typeof window !== 'undefined' && window.history?.replaceState) {
    const desiredPath = router.localizePath(router.current.basePath || router.current.path, activeLang);
    if (window.location.pathname !== desiredPath && router.current.lang !== activeLang) {
      window.history.replaceState(
        { path: desiredPath },
        '',
        desiredPath + (window.location.search || '') + (window.location.hash || '')
      );
      router.current = { ...router.current, path: desiredPath, lang: activeLang };
    }
  }
  syncSeoHeadLinks();
}
syncDocumentLang(false);
i18n.onChange(() => syncDocumentLang(true));
router.onChange(() => syncSeoHeadLinks());
window.addEventListener('ojo:portfolio-route', syncSeoHeadLinks);

// Keep Three.js and the calibration UI off the initial institutional page.
let debugPromise;
function loadDebugPanel() {
  return debugPromise ??= import('./ui/debugPanel.js')
    .then(({ mountDebugPanel }) => mountDebugPanel({ eventBus }))
    .catch(error => { debugPromise = null; throw error; });
}

window.addEventListener('keydown', async e => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  const grid = e.code === 'KeyG' || e.key?.toLowerCase() === 'g';
  if (!grid && e.key !== 'F9' && e.code !== 'F9') return;
  if (grid && (e.target?.isContentEditable || e.target?.matches?.('input, textarea, select'))) return;
  e.preventDefault();
  try {
    const panel = await loadDebugPanel();
    if (grid) panel.toggleDebugGrid();
    else panel.toggleOpen();
  } catch (error) {
    console.warn('[OJO] Debug panel unavailable', error);
  }
}, true);

initUIAudio({ eventBus });
initCursorController();

const headerSlot = document.getElementById('global-header-slot');
const viewSlot = document.getElementById('institutional-view');
const experienceLayer = document.getElementById('experience-layer');

const globalTopbar = createGlobalTopbar({ router, i18n, eventBus });
headerSlot.appendChild(globalTopbar.el);

let pendingExpCaseNav = false;
let experienceReturnContext = null;

eventBus.on('case:open', ({ chapterIndex, chapterId, chapterNum, caseData }) => {
  pendingExpCaseNav = true;
  experienceReturnContext = {
    chapterIndex: chapterIndex ?? 0,
    chapterId: chapterId || 'hero',
    chapterNum: chapterNum || String((chapterIndex ?? 0) + 1).padStart(2, '0'),
    slug: caseData?.slug || null,
  };
});

window.addEventListener(
  'scroll',
  () => {
    const isScrollablePage =
      document.body.classList.contains('is-institutional-route') &&
      !document.body.classList.contains('is-welcome-route') &&
      !document.body.classList.contains('is-portfolio-route');
    globalTopbar.setScrolled(isScrollablePage && window.scrollY > 24);
  },
  { passive: true }
);

// ============================================================================
// CODE-SPLITTING DINÂMICO POR ROTA
// ============================================================================
const lazyModules = {
  welcome: null,
  portfolio: null,
  institutional: null,
  landings: null,
  snapshot: null,
  hyperbodyIntro: null,
};

function isPracticeLandingRoute(routeName) {
  return (
    routeName === 'lp-experiential' ||
    routeName === 'lp-cgi' ||
    routeName === 'lp-digital' ||
    routeName === 'lp-founder' ||
    routeName === 'lp-branding'
  );
}

function isInstitutionalRouteName(routeName) {
  return (
    routeName === 'insights' ||
    routeName === 'services' ||
    routeName === 'about' ||
    routeName === 'contact' ||
    routeName === 'impressum' ||
    routeName === 'experience-fallback'
  );
}

async function ensureRouteModule(routeName) {
  if (routeName === 'index') {
    lazyModules.welcome ||= await import('./pages/indexWelcome.js');
  } else if (routeName === 'work' || routeName === 'case-detail') {
    lazyModules.portfolio ||= await import('./pages/portfolioView.js');
  } else if (isInstitutionalRouteName(routeName)) {
    lazyModules.institutional ||= await import('./pages/institutionalPages.js');
  } else if (isPracticeLandingRoute(routeName)) {
    lazyModules.landings ||= await import('./pages/practiceLandings.js');
  }
}

async function ensureSnapshotModule() {
  lazyModules.snapshot ||= await import('./core/domSnapshot.js');
  return lazyModules.snapshot;
}

async function ensureHyperbodyIntroModule() {
  lazyModules.hyperbodyIntro ||= await import('./ui/hyperbodyIntro.js');
  return lazyModules.hyperbodyIntro;
}

let activeHyperbodyIntro = null;
function clearHyperbodyIntro() {
  if (!activeHyperbodyIntro) return;
  activeHyperbodyIntro.destroy();
  activeHyperbodyIntro = null;
  ambientGrid?.setRoute(router.current.name);
}

async function activateExperienceStageFromIntro({ manager, opticalEngine, OPTICAL_CONFIG, gsap, fromHome = true }) {
  if (routeTransitionLock) return;
  routeTransitionLock = true;
  try {
    const fallback = OPTICAL_CONFIG.fallbackFadeOnly;
    const durSec = fallback ? 0.36 : Math.max(0.28, OPTICAL_CONFIG.durationMs / 1000);
    const zDist = fallback ? 0 : OPTICAL_CONFIG.textDepthZ;
    const tSwap = durSec * 0.39;
    const entryDur = durSec * 0.78;

    const intro = activeHyperbodyIntro;
    const outTargets = intro ? intro.getAnimTargets() : [];
    const fromIntroTex = opticalEngine.captureCurrentFrameTexture();

    playTransitionSound();
    opticalEngine.clearAmbientSource();
    document.body.classList.add('is-route-transitioning');
    opticalEngine.onResize();
    opticalEngine.setActive(true);

    if (outTargets.length > 0) {
      gsap.to(outTargets, {
        z: zDist * 0.74,
        opacity: 0,
        filter: fallback ? 'blur(0px)' : 'blur(3.5px)',
        duration: tSwap,
        stagger: 0.015,
        ease: 'power2.in',
      });
    }

    await manager.activate({ fromHome, waitForWarp: true });

    const expTextItems = Array.from(document.querySelectorAll('#ui-root .ojo-z-item'));
    const expCaseCard = document.getElementById('ojoCaseCard');

    opticalEngine.transitionTextureToStage(
      fromIntroTex,
      manager.activeStage.id,
      1,
      () => {
        clearHyperbodyIntro();
        syncExperienceTheme(manager);
        setExperienceAudio(globalTopbar);

        if (expTextItems.length > 0) {
          gsap.set(expTextItems, { z: -zDist, opacity: 0, filter: fallback ? 'blur(0px)' : 'blur(4.5px)' });
          gsap.to(expTextItems, {
            z: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: entryDur,
            stagger: 0.024,
            ease: 'expo.out',
            clearProps: 'filter',
          });
        }
        if (expCaseCard) {
          gsap.set(expCaseCard, { z: -zDist * 0.85, opacity: 0 });
          gsap.to(expCaseCard, { z: 0, opacity: 1, duration: entryDur, ease: 'expo.out' });
        }
      },
      () => {
        fromIntroTex?.dispose();
        document.body.classList.remove('is-route-transitioning');
        eventBus.emit('transition:end', { active: manager.activeStage });
        routeTransitionLock = false;
      }
    );
  } catch (err) {
    console.error('[OJO Intro Transition] Erro inesperado:', err);
    clearHyperbodyIntro();
    document.body.classList.remove('is-route-transitioning');
    routeTransitionLock = false;
  }
}

let expManagerPromise = null;
function getExperienceManager() {
  if (!expManagerPromise) {
    expManagerPromise = import('./experience/experienceManager.js')
      .then(m => m.getOrCreateExperienceManager({ router, i18n, eventBus }));
    if (new URLSearchParams(location.search).get('dof') === 'edit') {
      loadDebugPanel().catch(error => console.warn('[OJO] Debug panel unavailable', error));
    }
  }
  return expManagerPromise;
}

let opticalModsPromise = null;
function getOpticalModules() {
  if (!opticalModsPromise) {
    opticalModsPromise = Promise.all([import('./core/opticalPostFX.js'), import('gsap')]).then(
      ([postFx, gsapMod]) => {
        if (postFx.checkWebGLSupport() && !postFx.opticalEngine.masterRenderer) {
          postFx.opticalEngine.init(document.getElementById('ojo-webgl-canvas'), { startPaused: true });
        }
        return {
          opticalEngine: postFx.opticalEngine,
          OPTICAL_CONFIG: postFx.OPTICAL_CONFIG,
          checkWebGLSupport: postFx.checkWebGLSupport,
          gsap: gsapMod.gsap || gsapMod.default,
        };
      }
    );
  }
  return opticalModsPromise;
}

const loadingScreen = createExperienceLoadingScreen({
  i18n,
  onRetry: () => handleRoute(router.current, { isInitial: false, forceRetry: true }),
  onNavigateInstitutional: (path) => router.navigate(path),
});
document.body.appendChild(loadingScreen.el);

// Aviso de desenvolvimento desativado
const showDevelopmentNotice = false;
if (showDevelopmentNotice) {
  const key = 'ojo.developmentNotice.dismissed';
  let dismissed = false;
  try { dismissed = sessionStorage.getItem(key) === '1'; } catch {}
  if (!dismissed) {
    const notice = document.createElement('aside');
    notice.className = 'ojo-development-notice';
    const message = document.createElement('span');
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '×';
    const translate = () => {
      message.textContent = i18n.t('nav.developmentNotice');
      close.setAttribute('aria-label', i18n.t('nav.dismissNotice'));
    };
    translate();
    const unsubscribe = i18n.onChange(translate);
    close.addEventListener('click', () => {
      unsubscribe();
      notice.remove();
      try { sessionStorage.setItem(key, '1'); } catch {}
    });
    notice.append(message, close);
    document.body.append(notice);
  }
}

let currentViewCleanup = null;
let scene01PreloadState = 'idle';
let routeTransitionLock = false;

function unmountInstitutionalView() {
  if (currentViewCleanup) {
    currentViewCleanup();
    currentViewCleanup = null;
  }
  viewSlot.innerHTML = '';
}

function mountInstitutionalRouteDOM(route) {
  unmountInstitutionalView();
  window.scrollTo({ top: 0, behavior: 'auto' });
  globalTopbar.setScrolled(false);

  const isWelcome = route.name === 'index';
  const isPortfolio = route.name === 'work' || route.name === 'case-detail';

  document.body.classList.toggle('is-welcome-route', isWelcome);
  document.body.classList.toggle('is-portfolio-route', isPortfolio);

  if (!isPortfolio) {
    globalTopbar.setAudioControl({ visible: false, onToggle: null });
    globalTopbar.setTheme('dark');
  }
  if (isWelcome || isPortfolio) {
    document.body.dataset.cursorTheme = 'dark';
  }

  if (isWelcome && lazyModules.welcome) {
    document.title = i18n.t('welcome.docTitle');
    currentViewCleanup = lazyModules.welcome.renderWelcomeIndex({
      container: viewSlot,
      router,
      i18n,
      eventBus,
      getPreloadState: () => scene01PreloadState,
    });
    schedulePriority1Scene01Warmup();
  } else if (isPortfolio && lazyModules.portfolio) {
    const initialSlug = route.name === 'case-detail' ? route.params.slug : null;
    document.title = initialSlug
      ? `OJO STUDIO — ${initialSlug.toUpperCase()}`
      : `OJO STUDIO — ${i18n.t('nav.work').toUpperCase()}`;

    currentViewCleanup = lazyModules.portfolio.renderPortfolioView({
      container: viewSlot,
      router,
      i18n,
      initialSlug,
      getOpticalModules,
      topbar: globalTopbar,
      experienceReturn: experienceReturnContext,
      onReturnToExperience: () => router.navigate('/experience'),
      lpReturn: getLpReturn(),
      onReturnToLp: (ctx) => {
        if (ctx?.route) router.navigate(ctx.route);
      },
    });
  } else if (route.name === 'insights' && lazyModules.institutional) {
    currentViewCleanup = lazyModules.institutional.renderInsights({container:viewSlot,router,i18n,slug:route.params.slug});
  } else if (route.name === 'services' && lazyModules.institutional) {
    currentViewCleanup = lazyModules.institutional.renderServicesPage({ container: viewSlot, router, i18n });
  } else if (route.name === 'about' && lazyModules.institutional) {
    document.title = `OJO STUDIO — ${i18n.t('nav.about').toUpperCase()}`;
    currentViewCleanup = lazyModules.institutional.renderAboutPage({ container: viewSlot, router, i18n });
  } else if (route.name === 'experience-fallback' && lazyModules.institutional) {
    document.title = 'OJO STUDIO — HYPERBODY';
    currentViewCleanup = lazyModules.institutional.renderExperienceFallbackPage({
      container: viewSlot,
      router,
      i18n,
    });
  } else if (route.name === 'contact' && lazyModules.institutional) {
    document.title = `OJO STUDIO — ${i18n.t('nav.contact').toUpperCase()}`;
    currentViewCleanup = lazyModules.institutional.renderContactPage({ container: viewSlot, router, i18n });
  } else if (route.name === 'impressum' && lazyModules.institutional) {
    document.title = `OJO STUDIO — ${i18n.t('nav.impressum').toUpperCase()}`;
    currentViewCleanup = lazyModules.institutional.renderImpressumPage({ container: viewSlot, router, i18n });
  } else if (isPracticeLandingRoute(route.name) && lazyModules.landings) {
    const practiceKey = route.params?.practice || route.name.replace(/^lp-/, '');
    currentViewCleanup = lazyModules.landings.renderPracticeLandingPage({
      container: viewSlot,
      router,
      i18n,
      practiceKey,
    });
  }

  i18n.translateDOM(viewSlot);
}

function getInstitutionalZTargets() {
  return Array.from(
    viewSlot.querySelectorAll(
      '.ojo-welcome__content > *, .inst-hero > *, .inst-grid-2col, .inst-clients-section, .inst-bottom-ctas, .inst-colophon'
    )
  );
}

function syncExperienceTheme(manager) {
  const stageIdx = manager?.activeStage?.index ?? 0;
  const chTheme = document.body.classList.contains('has-interlude') ? 'dark' : UI_CHAPTERS[stageIdx]?.theme || 'dark';
  globalTopbar.setTheme(chTheme);
  document.body.dataset.cursorTheme = chTheme;
}

let scene01WarmupPromise = null;

function schedulePriority1Scene01Warmup() {
  if (scene01WarmupPromise) return scene01WarmupPromise;

  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (conn?.saveData || ['slow-2g', '2g', '3g'].includes(conn?.effectiveType)) {
    scene01PreloadState = 'deferred';
    eventBus.emit('preload:scene01-status', { status: 'deferred' });
    return Promise.resolve();
  }

  const runWarmup = async () => {
    try {
      const { opticalEngine, checkWebGLSupport } = await getOpticalModules();
      if (!checkWebGLSupport() || !opticalEngine.masterRenderer) {
        scene01PreloadState = 'failed';
        eventBus.emit('preload:scene01-status', { status: 'failed' });
        return;
      }
      if (router.current.name !== 'index' && router.current.name !== 'experience') {
        scene01PreloadState = 'idle';
        return;
      }
      const manager = await getExperienceManager();
      await manager.prepareScene01({ onPhase: phase => eventBus.emit('preload:phase', phase) });
      while (routeTransitionLock && router.current.name === 'index') {
        await new Promise(requestAnimationFrame);
      }
      if (router.current.name === 'index' && document.body.classList.contains('is-welcome-route')) {
        opticalEngine.showShore(manager.instances.get('hero'));
        document.body.classList.add('has-ambient-webgl');
      }
      scene01PreloadState = 'ready';
      eventBus.emit('preload:scene01-status', { status: 'ready' });
    } catch (err) {
      scene01PreloadState = 'failed';
      eventBus.emit('preload:scene01-status', { status: 'failed', error: err });
    } finally {
      scene01WarmupPromise = null;
    }
  };

  if (scene01PreloadState === 'ready') {
    scene01WarmupPromise = runWarmup();
    return scene01WarmupPromise;
  }

  scene01PreloadState = 'warming';
  eventBus.emit('preload:scene01-status', { status: 'warming' });

  scene01WarmupPromise = new Promise((resolve) => {
    const start = () => runWarmup().finally(resolve);
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(start, { timeout: 1400 });
    } else {
      setTimeout(start, 700);
    }
  });
  return scene01WarmupPromise;
}

async function handleRoute(route, { isInitial = false, forceRetry = false } = {}) {
  const goingToExp = route.name === 'experience';
  const wasInExp = document.body.classList.contains('is-experience-route');
  const isPortfolioTarget = route.name === 'work' || route.name === 'case-detail';

  ambientGrid?.setRoute(route.name);
  globalTopbar.setActiveRoute(route.name);

  if (isPortfolioTarget) {
    if (pendingExpCaseNav) {
      pendingExpCaseNav = false;
    } else if (!document.body.classList.contains('is-portfolio-route')) {
      experienceReturnContext = null;
    }
    if (!acknowledgePendingLpReturn() && !document.body.classList.contains('is-portfolio-route')) {
      clearLpReturn();
    }
  } else {
    pendingExpCaseNav = false;
    experienceReturnContext = null;
    if (!isPracticeLandingRoute(route.name)) {
      clearLpReturn();
    }
  }

  if (
    !isInitial &&
    isPortfolioTarget &&
    currentViewCleanup?.isPortfolioController &&
    document.body.classList.contains('is-portfolio-route')
  ) {
    const slug = route.name === 'case-detail' ? route.params.slug : null;
    currentViewCleanup.syncSlugFromBrowser(slug);
    return;
  }

  if (isInitial) {
    if (goingToExp) {
      document.title = 'OJO STUDIO — HYPERBODY';
      globalTopbar.setAudioControl({ visible: false, onToggle: null });
      globalTopbar.setScrolled(false);
      document.body.classList.remove(
        'is-institutional-route',
        'is-welcome-route',
        'is-portfolio-route',
        'has-ambient-webgl'
      );
      document.body.classList.add('is-experience-route');
      experienceLayer.setAttribute('aria-hidden', 'false');

      try {
        const [opt, introMod, manager] = await Promise.all([
          getOpticalModules(),
          ensureHyperbodyIntroModule(),
          getExperienceManager(),
        ]);
        const { opticalEngine, OPTICAL_CONFIG, gsap } = opt;
        if (!manager.isScene01Ready() || forceRetry) {
          globalTopbar.setTheme('dark');
          loadingScreen.showLoading();
          await manager.prepareScene01({ forceRetry });
        }
        if (router.current.name !== 'experience') {
          loadingScreen.hide();
          return;
        }
        globalTopbar.setTheme('dark');
        document.body.dataset.cursorTheme = 'dark';
        ambientGrid?.setRoute('hyperbody-intro');
        activeHyperbodyIntro = introMod.mountHyperbodyIntro({
          i18n,
          opticalEngine,
          onEnter: () => activateExperienceStageFromIntro({ manager, opticalEngine, OPTICAL_CONFIG, gsap, fromHome: true }),
        });
        opticalEngine.showShore(manager.instances.get('hero'), { intro: true });
        loadingScreen.hide();
      } catch (err) {
        console.error('[OJO App] Falha ao iniciar HYPERBODY:', err);
        eventBus.emit('chapter:cancel');
        setExperienceAudio(null);
        document.body.classList.remove('is-experience-route');
        document.body.classList.add('is-institutional-route');
        experienceLayer.setAttribute('aria-hidden', 'true');
        loadingScreen.hide();
        await ensureRouteModule('experience-fallback');
        mountInstitutionalRouteDOM({ name: 'experience-fallback', path: '/experience', params: {} });
      }
    } else {
      setExperienceAudio(null);
      document.body.classList.remove('is-experience-route');
      document.body.classList.add('is-institutional-route');
      experienceLayer.setAttribute('aria-hidden', 'true');
      await ensureRouteModule(route.name);
      mountInstitutionalRouteDOM(route);
    }
    return;
  }

  if (routeTransitionLock) return;
  routeTransitionLock = true;

  try {
    const [opt, snapMod] = await Promise.all([
      getOpticalModules(),
      ensureSnapshotModule(),
      goingToExp ? Promise.resolve() : ensureRouteModule(route.name),
    ]);

    const { opticalEngine, OPTICAL_CONFIG, checkWebGLSupport, gsap } = opt;
    const { captureElementToTexture } = snapMod;

    if (!checkWebGLSupport() || !opticalEngine.masterRenderer) {
      setExperienceAudio(null);
      document.body.classList.remove('is-experience-route');
      document.body.classList.add('is-institutional-route');
      experienceLayer.setAttribute('aria-hidden', 'true');
      if (goingToExp) {
        await ensureRouteModule('experience-fallback');
        mountInstitutionalRouteDOM({ name: 'experience-fallback', path: '/experience', params: {} });
      } else {
        mountInstitutionalRouteDOM(route);
      }
      routeTransitionLock = false;
      return;
    }

    const fallback = OPTICAL_CONFIG.fallbackFadeOnly;
    const durSec = fallback ? 0.36 : Math.max(0.28, OPTICAL_CONFIG.durationMs / 1000);
    const zDist = fallback ? 0 : OPTICAL_CONFIG.textDepthZ;
    const tSwap = durSec * 0.39;
    const entryDur = durSec * 0.78;

    // CASO A: INTRO / PORTFÓLIO / INSTITUCIONAL / LPs ---> HYPERBODY (/experience)
    if (!wasInExp && goingToExp) {
      document.title = 'OJO STUDIO — HYPERBODY';
      globalTopbar.setAudioControl({ visible: false, onToggle: null });
      globalTopbar.setScrolled(false);

      const fromHome = document.body.classList.contains('is-welcome-route');
      const wasInPortfolio = document.body.classList.contains('is-portfolio-route');
      const manager = await getExperienceManager();
      if (!manager.isScene01Ready() || forceRetry) {
        globalTopbar.setTheme('dark');
        loadingScreen.showLoading();
        try {
          await manager.prepareScene01({ forceRetry });
        } catch (err) {
          console.error('[OJO App] Falha ao preparar Scene 01:', err);
          loadingScreen.hide();
          await ensureRouteModule('experience-fallback');
          mountInstitutionalRouteDOM({ name: 'experience-fallback', path: '/experience', params: {} });
          routeTransitionLock = false;
          return;
        }
      }

      if (router.current.name !== 'experience') {
        loadingScreen.hide();
        routeTransitionLock = false;
        return;
      }

      loadingScreen.hide();

      const shouldShowConceptualIntro = fromHome || (!wasInPortfolio && manager.activeStage.index === 0);

      // Fade before the snapshot so the SVG never gets cropped by the canvas cover pass.
      const welcome = viewSlot.querySelector('.ojo-welcome__content');
      if (welcome) {
        await gsap.to(welcome, { opacity: 0, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : .26 });
      }
      const fromTex = captureElementToTexture(viewSlot, opticalEngine.captureShore());
      const outTargets = getInstitutionalZTargets();

      playTransitionSound();
      opticalEngine.clearAmbientSource();
      document.body.classList.remove('has-ambient-webgl');
      document.body.classList.add('is-route-transitioning');
      opticalEngine.onResize();
      opticalEngine.setActive(true);

      if (shouldShowConceptualIntro) {
        const introMod = await ensureHyperbodyIntroModule();
        ambientGrid?.setRoute('hyperbody-intro');
        activeHyperbodyIntro = introMod.mountHyperbodyIntro({
          i18n,
          opticalEngine,
          onEnter: () => activateExperienceStageFromIntro({ manager, opticalEngine, OPTICAL_CONFIG, gsap, fromHome: true }),
        });
        const introTargets = activeHyperbodyIntro.getAnimTargets();
        if (introTargets.length > 0) {
          gsap.set(introTargets, { z: -zDist, opacity: 0, filter: fallback ? 'blur(0px)' : 'blur(4.5px)' });
        }

        if (outTargets.length > 0) {
          gsap.to(outTargets, {
            z: zDist * 0.74,
            opacity: 0,
            filter: fallback ? 'blur(0px)' : 'blur(3.5px)',
            duration: tSwap,
            stagger: 0.015,
            ease: 'power2.in',
          });
        }

        opticalEngine.transitionTextureToIntro(
          fromTex,
          manager.instances.get('hero'),
          1,
          () => {
            document.body.classList.remove('is-institutional-route', 'is-welcome-route', 'is-portfolio-route');
            document.body.classList.add('is-experience-route');
            experienceLayer.setAttribute('aria-hidden', 'false');
            unmountInstitutionalView();
            globalTopbar.setTheme('dark');
            document.body.dataset.cursorTheme = 'dark';

            if (introTargets.length > 0) {
              gsap.to(introTargets, {
                z: 0,
                opacity: 1,
                filter: 'blur(0px)',
                duration: entryDur,
                stagger: 0.024,
                ease: 'expo.out',
                clearProps: 'filter',
              });
            }
          },
          () => {
            fromTex.dispose();
            document.body.classList.remove('is-route-transitioning');
            routeTransitionLock = false;
          }
        );
        return;
      }

      await manager.activate({ fromHome });

      const expTextItems = Array.from(document.querySelectorAll('#ui-root .ojo-z-item'));
      const expCaseCard = document.getElementById('ojoCaseCard');
      const expFooterWrap = document.querySelector('#sec-footer .ojo-footer-wrap');

      if (outTargets.length > 0) {
        gsap.to(outTargets, {
          z: zDist * 0.74,
          opacity: 0,
          filter: fallback ? 'blur(0px)' : 'blur(3.5px)',
          duration: tSwap,
          stagger: 0.015,
          ease: 'power2.in',
        });
      }

      opticalEngine.transitionTextureToStage(
        fromTex,
        manager.activeStage.id,
        1,
        () => {
          document.body.classList.remove('is-institutional-route', 'is-welcome-route', 'is-portfolio-route');
          document.body.classList.add('is-experience-route');
          experienceLayer.setAttribute('aria-hidden', 'false');
          unmountInstitutionalView();
          syncExperienceTheme(manager);
          setExperienceAudio(globalTopbar);

          const isFooter = document.getElementById('ojoUiShell')?.classList.contains('is-footer-view');
          if (!isFooter) {
            if (expTextItems.length > 0) {
              gsap.set(expTextItems, { z: -zDist, opacity: 0, filter: fallback ? 'blur(0px)' : 'blur(4.5px)' });
              gsap.to(expTextItems, {
                z: 0,
                opacity: 1,
                filter: 'blur(0px)',
                duration: entryDur,
                stagger: 0.024,
                ease: 'expo.out',
                clearProps: 'filter',
              });
            }
            if (expCaseCard) {
              gsap.set(expCaseCard, { z: -zDist * 0.85, opacity: 0 });
              gsap.to(expCaseCard, { z: 0, opacity: 1, duration: entryDur, ease: 'expo.out' });
            }
          } else if (expFooterWrap) {
            gsap.set(expFooterWrap, { z: -zDist * 0.85, opacity: 0, filter: fallback ? 'blur(0px)' : 'blur(4px)' });
            gsap.to(expFooterWrap, {
              z: 0,
              opacity: 1,
              filter: 'blur(0px)',
              duration: entryDur,
              ease: 'expo.out',
              clearProps: 'filter',
            });
          }
        },
        () => {
          fromTex.dispose();
          document.body.classList.remove('is-route-transitioning');
          routeTransitionLock = false;
        }
      );
      return;
    }

    // CASO B: HYPERBODY (/experience) ---> INTRO / PORTFÓLIO / INSTITUCIONAL / LPs
    if (wasInExp && !goingToExp) {
      const manager = await getExperienceManager();
      const fromStageId = manager.activeStage.id;
      const fromIntro = activeHyperbodyIntro;
      const introTargets = fromIntro ? fromIntro.getAnimTargets() : [];
      const fromIntroTex = fromIntro ? opticalEngine.captureCurrentFrameTexture() : null;

      mountInstitutionalRouteDOM(route);
      const inTargets = getInstitutionalZTargets();
      if (inTargets.length > 0) {
        gsap.set(inTargets, { opacity: 1, z: 0, clearProps: 'filter' });
      }
      const toTex = captureElementToTexture(viewSlot);
      if (inTargets.length > 0) {
        gsap.set(inTargets, { z: zDist, opacity: 0, filter: fallback ? 'blur(0px)' : 'blur(4.5px)' });
      }

      const expTextItems = Array.from(document.querySelectorAll('#ui-root .ojo-z-item'));
      const expCaseCard = document.getElementById('ojoCaseCard');
      const expFooterWrap = document.querySelector('#sec-footer .ojo-footer-wrap');

      playTransitionSound();
      if (fromIntro) opticalEngine.clearAmbientSource();
      document.body.classList.add('is-route-transitioning');

      if (introTargets.length > 0) {
        gsap.to(introTargets, {
          z: -zDist * 0.76,
          opacity: 0,
          filter: fallback ? 'blur(0px)' : 'blur(3.5px)',
          duration: tSwap,
          stagger: 0.015,
          ease: 'power2.in',
        });
      }
      if (!fromIntro && expTextItems.length > 0) {
        gsap.to(expTextItems, {
          z: -zDist * 0.76,
          opacity: 0,
          filter: fallback ? 'blur(0px)' : 'blur(3.5px)',
          duration: tSwap,
          stagger: 0.015,
          ease: 'power2.in',
        });
      }
      if (!fromIntro && expCaseCard) {
        gsap.to(expCaseCard, { z: -zDist * 0.62, opacity: 0, duration: tSwap, ease: 'power2.in' });
      }
      if (!fromIntro && expFooterWrap) {
        gsap.to(expFooterWrap, { z: -zDist * 0.65, opacity: 0, duration: tSwap, ease: 'power2.in' });
      }

      const onSwapToInst = () => {
        clearHyperbodyIntro();
        setExperienceAudio(null);
        document.body.classList.remove('is-experience-route');
        document.body.classList.add('is-institutional-route');
        experienceLayer.setAttribute('aria-hidden', 'true');
        globalTopbar.setTheme('dark');

        const cleanupExpNodes = [...expTextItems, expCaseCard, expFooterWrap].filter(Boolean);
        if (cleanupExpNodes.length > 0) {
          gsap.set(cleanupExpNodes, { clearProps: 'transform,opacity,filter' });
        }

        if (inTargets.length > 0) {
          gsap.to(inTargets, {
            z: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: entryDur,
            stagger: 0.022,
            ease: 'expo.out',
            clearProps: 'filter',
          });
        }
      };

      const onCompleteToInst = () => {
        fromIntroTex?.dispose();
        toTex.dispose();
        manager.suspend();
        if (route.name !== 'index') {
          opticalEngine.setActive(false);
        }
        document.body.classList.remove('is-route-transitioning');
        routeTransitionLock = false;
      };

      if (fromIntroTex) {
        opticalEngine.transitionTextureToTexture(fromIntroTex, toTex, -1, onSwapToInst, onCompleteToInst);
      } else {
        opticalEngine.transitionStageToTexture(fromStageId, toTex, -1, onSwapToInst, onCompleteToInst);
      }
      return;
    }

    // CASO C: ENTRE INTRO, PORTFÓLIO (/work), INSTITUCIONAIS E LPs DE CAMPANHA
    const fromTex = captureElementToTexture(viewSlot, opticalEngine.captureShore());
    const outTargets = getInstitutionalZTargets();
    const direction = route.name === 'index' ? -1 : 1;

    if (!isPortfolioTarget) {
      globalTopbar.setAudioControl({ visible: false, onToggle: null });
    }

    playTransitionSound();
    opticalEngine.clearAmbientSource();
    document.body.classList.remove('has-ambient-webgl');
    document.body.classList.add('is-route-transitioning');
    opticalEngine.onResize();
    opticalEngine.setActive(true);

    if (outTargets.length > 0) {
      gsap.to(outTargets, {
        z: zDist * 0.72,
        opacity: 0,
        filter: fallback ? 'blur(0px)' : 'blur(3.5px)',
        duration: tSwap,
        stagger: 0.015,
        ease: 'power2.in',
      });
    }

    let activeToTex = null;
    opticalEngine.transitionTextureToTexture(
      fromTex,
      fromTex,
      direction,
      () => {
        mountInstitutionalRouteDOM(route);
        const inTargets = getInstitutionalZTargets();
        if (inTargets.length > 0) {
          gsap.set(inTargets, { opacity: 1, z: 0, clearProps: 'filter' });
        }
        activeToTex = captureElementToTexture(viewSlot);
        opticalEngine.setTargetTexture(activeToTex);

        if (inTargets.length > 0) {
          gsap.set(inTargets, {
            z: -zDist,
            opacity: 0,
            filter: fallback ? 'blur(0px)' : 'blur(4.5px)',
          });
          gsap.to(inTargets, {
            z: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: entryDur,
            stagger: 0.022,
            ease: 'expo.out',
            clearProps: 'filter',
          });
        }
      },
      () => {
        fromTex.dispose();
        activeToTex?.dispose();
        if (route.name !== 'index') {
          opticalEngine.setActive(false);
        }
        document.body.classList.remove('is-route-transitioning');
        routeTransitionLock = false;
      }
    );
  } catch (err) {
    console.error('[OJO Route Transition] Erro inesperado:', err);
    clearHyperbodyIntro();
    document.body.classList.remove('is-route-transitioning');
    setExperienceAudio(null);
    document.body.classList.remove('is-experience-route');
    document.body.classList.add('is-institutional-route');
    if (goingToExp) {
      await ensureRouteModule('experience-fallback');
      mountInstitutionalRouteDOM({ name: 'experience-fallback', path: '/experience', params: {} });
    } else {
      await ensureRouteModule(route.name);
      mountInstitutionalRouteDOM(route);
    }
    routeTransitionLock = false;
  }
}

router.onChange((nextRoute) => handleRoute(nextRoute, { isInitial: false }));

const initialRoute = router.init();
startAnalytics(router, i18n);
handleRoute(initialRoute, { isInitial: true });

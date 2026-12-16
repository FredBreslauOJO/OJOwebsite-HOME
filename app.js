import { syncMasterGridVars, isMobileExperienceBypass } from './design-system/tokens.js';
import { createExperienceLoadingScreen } from './design-system/components.js';
import { i18n } from './i18n/index.js';
import { router } from './core/router.js';
import { eventBus } from './core/eventBus.js';
import { setExperienceAudio, initUIAudio, playTransitionSound } from './ui/uiAudio.js';
import { initCursorController } from './ui/cursorController.js';
import { createGlobalTopbar } from './ui/globalTopbar.js';
import { UI_CHAPTERS } from './ui/uiConfig.js';

syncMasterGridVars();
window.addEventListener('resize', syncMasterGridVars);

function syncDocumentLang() {
  const activeLang = i18n.lang || i18n.locale || 'en';
  document.documentElement.lang = activeLang;
}
syncDocumentLang();
i18n.onChange(syncDocumentLang);

// Keep Three.js and the calibration UI off the initial institutional page.
let debugPromise;
function loadDebugPanel() {
  return debugPromise ??= import('./ui/debugPanel.js')
    .then(({ mountDebugPanel }) => mountDebugPanel({
      eventBus,
      getCameraManager: async () => (await getExperienceManager()).cameraManager,
    }))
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
};

function isPracticeLandingRoute(routeName) {
  return (
    routeName === 'lp-experiential' ||
    routeName === 'lp-cgi' ||
    routeName === 'lp-digital' ||
    routeName === 'lp-branding'
  );
}

function isInstitutionalRouteName(routeName) {
  return (
    routeName === 'about' ||
    routeName === 'services' ||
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

// Disable at the 1.0 launch.
const showDevelopmentNotice = true;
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
    document.title = 'OJO STUDIO — Design & Creative Direction';
    currentViewCleanup = lazyModules.welcome.renderWelcomeIndex({
      container: viewSlot,
      router,
      i18n,
      eventBus,
      getPreloadState: () => scene01PreloadState,
      onVideoSettled: () => schedulePriority1Scene01Warmup(),
      onAttachAmbientRipple: (sourceConfig) => {
        let detached = false;
        getOpticalModules().then(({ opticalEngine, checkWebGLSupport }) => {
          if (detached || !checkWebGLSupport() || !opticalEngine.masterRenderer) return;
          if (router.current.name !== 'index') return;
          opticalEngine.setAmbientSource(sourceConfig);
          opticalEngine.onResize();
          opticalEngine.setActive(true);
          document.body.classList.add('has-ambient-webgl');
        });
        return () => {
          detached = true;
          document.body.classList.remove('has-ambient-webgl');
          getOpticalModules().then(({ opticalEngine }) => {
            opticalEngine.clearAmbientSource();
          });
        };
      },
    });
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
    });
  } else if (route.name === 'about' && lazyModules.institutional) {
    document.title = `OJO STUDIO — ${i18n.t('nav.about').toUpperCase()}`;
    currentViewCleanup = lazyModules.institutional.renderAboutPage({ container: viewSlot, router, i18n });
  } else if (route.name === 'services' && lazyModules.institutional) {
    document.title = `OJO STUDIO — ${i18n.t('nav.services').toUpperCase()}`;
    currentViewCleanup = lazyModules.institutional.renderServicesPage({ container: viewSlot, router, i18n });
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

function schedulePriority1Scene01Warmup() {
  if (isMobileExperienceBypass()) return;
  if (scene01PreloadState !== 'idle') return;

  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (conn?.saveData || ['slow-2g', '2g', '3g'].includes(conn?.effectiveType)) {
    scene01PreloadState = 'deferred';
    eventBus.emit('preload:scene01-status', { status: 'deferred' });
    return;
  }

  scene01PreloadState = 'warming';
  eventBus.emit('preload:scene01-status', { status: 'warming' });

  const runWarmup = async () => {
    try {
      await getOpticalModules();
      if (router.current.name !== 'index' && router.current.name !== 'experience') {
        scene01PreloadState = 'idle';
        return;
      }
      const manager = await getExperienceManager();
      await manager.prepareScene01();
      scene01PreloadState = 'ready';
      eventBus.emit('preload:scene01-status', { status: 'ready' });
      // Later chapters are mounted by activate() only after entering HYPERBODY.
    } catch (err) {
      scene01PreloadState = 'failed';
      eventBus.emit('preload:scene01-status', { status: 'failed', error: err });
    }
  };

  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(() => runWarmup(), { timeout: 1400 });
  } else {
    setTimeout(runWarmup, 700);
  }
}

async function handleRoute(route, { isInitial = false, forceRetry = false } = {}) {
  // No celular, exibe a entrada leve do HYPERBODY com prévia e links institucionais
  if (route.name === 'experience' && isMobileExperienceBypass()) {
    const fallbackRoute = { name: 'experience-fallback', path: '/experience', params: {} };
    globalTopbar.setActiveRoute('experience');
    setExperienceAudio(null);
    document.body.classList.remove('is-experience-route');
    document.body.classList.add('is-institutional-route');
    experienceLayer.setAttribute('aria-hidden', 'true');
    await ensureRouteModule('experience-fallback');
    mountInstitutionalRouteDOM(fallbackRoute);
    return;
  }

  const goingToExp = route.name === 'experience';
  const wasInExp = document.body.classList.contains('is-experience-route');
  const isPortfolioTarget = route.name === 'work' || route.name === 'case-detail';

  globalTopbar.setActiveRoute(route.name);

  if (isPortfolioTarget) {
    if (pendingExpCaseNav) {
      pendingExpCaseNav = false;
    } else if (!document.body.classList.contains('is-portfolio-route')) {
      experienceReturnContext = null;
    }
  } else {
    pendingExpCaseNav = false;
    experienceReturnContext = null;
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
        const manager = await getExperienceManager();
        if (!manager.isScene01Ready() || forceRetry) {
          globalTopbar.setTheme('dark');
          loadingScreen.showLoading();
          await manager.prepareScene01({ forceRetry, onIntro: () => loadingScreen.hide() });
        }
        await manager.activate();
        syncExperienceTheme(manager);
        setExperienceAudio(globalTopbar);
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

      const fromTex = captureElementToTexture(viewSlot);
      const outTargets = getInstitutionalZTargets();

      playTransitionSound();
      opticalEngine.clearAmbientSource();
      document.body.classList.remove('has-ambient-webgl');
      document.body.classList.add('is-route-transitioning');
      opticalEngine.onResize();
      opticalEngine.setActive(true);

      await manager.activate();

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
      document.body.classList.add('is-route-transitioning');

      if (expTextItems.length > 0) {
        gsap.to(expTextItems, {
          z: -zDist * 0.76,
          opacity: 0,
          filter: fallback ? 'blur(0px)' : 'blur(3.5px)',
          duration: tSwap,
          stagger: 0.015,
          ease: 'power2.in',
        });
      }
      if (expCaseCard) {
        gsap.to(expCaseCard, { z: -zDist * 0.62, opacity: 0, duration: tSwap, ease: 'power2.in' });
      }
      if (expFooterWrap) {
        gsap.to(expFooterWrap, { z: -zDist * 0.65, opacity: 0, duration: tSwap, ease: 'power2.in' });
      }

      opticalEngine.transitionStageToTexture(
        fromStageId,
        toTex,
        -1,
        () => {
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
        },
        () => {
          toTex.dispose();
          manager.suspend();
          if (route.name !== 'index') {
            opticalEngine.setActive(false);
          } else {
            opticalEngine.setActive(true);
          }
          document.body.classList.remove('is-route-transitioning');
          routeTransitionLock = false;
        }
      );
      return;
    }

    // CASO C: ENTRE INTRO, PORTFÓLIO (/work), INSTITUCIONAIS E LPs DE CAMPANHA
    const fromTex = captureElementToTexture(viewSlot);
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
        } else {
          opticalEngine.setActive(true);
        }
        document.body.classList.remove('is-route-transitioning');
        routeTransitionLock = false;
      }
    );
  } catch (err) {
    console.error('[OJO Route Transition] Erro inesperado:', err);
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
handleRoute(initialRoute, { isInitial: true });

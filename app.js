import { syncMasterGridVars, isMobileExperienceBypass } from './design-system/tokens.js';
import { createGlobalHeader, createExperienceLoadingScreen } from './design-system/components.js';
import { i18n } from './i18n/index.js';
import { router } from './core/router.js';
import { eventBus } from './core/eventBus.js';
import { renderWelcomeIndex } from './pages/indexWelcome.js';
import {
  renderAboutPage,
  renderWorkPage,
  renderCaseDetailPage,
  renderContactPage,
} from './pages/institutionalPages.js';

// Sincroniza malha mestra 80u desde o primeiro frame
syncMasterGridVars();
window.addEventListener('resize', syncMasterGridVars);

const headerSlot = document.getElementById('global-header-slot');
const viewSlot = document.getElementById('institutional-view');
const experienceLayer = document.getElementById('experience-layer');

// Cabeçalho Global Institucional
const globalHeader = createGlobalHeader({ router, i18n });
headerSlot.appendChild(globalHeader);

// Loader integrado à direção de arte para Cenários B (carregando) e C (erro/recuperação)
let expManagerPromise = null;
function getExperienceManager() {
  if (!expManagerPromise) {
    expManagerPromise = import('./experience/experienceManager.js').then((m) =>
      m.getOrCreateExperienceManager({ router, i18n, eventBus })
    );
  }
  return expManagerPromise;
}

const loadingScreen = createExperienceLoadingScreen({
  i18n,
  onRetry: () => enterHyperbodyExperience(true),
  onNavigateInstitutional: (path) => router.navigate(path),
});
document.body.appendChild(loadingScreen.el);

let currentViewCleanup = null;
let scene01PreloadState = 'idle'; // 'idle' | 'warming' | 'ready' | 'failed'

function unmountInstitutionalView() {
  if (currentViewCleanup) {
    currentViewCleanup();
    currentViewCleanup = null;
  }
  viewSlot.innerHTML = '';
}

/**
 * Gerencia a entrada em /experience respeitando os Cenários A, B e C
 */
async function enterHyperbodyExperience(forceRetry = false) {
  document.body.classList.remove('is-institutional-route');
  document.body.classList.add('is-experience-route');
  experienceLayer.setAttribute('aria-hidden', 'false');
  unmountInstitutionalView();

  try {
    const manager = await getExperienceManager();

    // Cenário A: Scene 01 já está pré-aquecida e pronta -> entrada imediata!
    if (manager.isScene01Ready() && !forceRetry) {
      loadingScreen.hide();
      await manager.activate();
      return;
    }

    // Cenário B: Scene 01 ainda carregando -> feedback elegante sem % artificial
    loadingScreen.showLoading();
    await manager.prepareScene01({ forceRetry });

    // Confere se o usuário não mudou de rota enquanto aguardava
    if (router.current.name !== 'experience') {
      loadingScreen.hide();
      return;
    }

    await manager.activate();
    loadingScreen.hide();
  } catch (err) {
    console.error('[OJO App] Falha ao iniciar HYPERBODY:', err);
    scene01PreloadState = 'failed';
    // Cenário C: Falha de rede ou ausência de WebGL -> recuperação amigável
    loadingScreen.showError();
  }
}

/**
 * Prioridade 1: Dispara o pré-carregamento silencioso da Scene 01 após o Index ficar livre
 */
function schedulePriority1Scene01Warmup() {
  if (isMobileExperienceBypass()) return;
  if (scene01PreloadState !== 'idle') return;

  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (conn?.saveData) return;

  scene01PreloadState = 'warming';
  eventBus.emit('preload:scene01-status', { status: 'warming' });

  const runWarmup = async () => {
    // Não compete caso o usuário já tenha navegado para outra página pesada
    if (router.current.name !== 'index' && router.current.name !== 'experience') {
      scene01PreloadState = 'idle';
      return;
    }
    try {
      const manager = await getExperienceManager();
      await manager.prepareScene01();
      scene01PreloadState = 'ready';
      eventBus.emit('preload:scene01-status', { status: 'ready' });
      // Inicia fila progressiva de Prioridade 2 apenas em segundo plano ocioso
      manager.schedulePriority2Queue();
    } catch (err) {
      scene01PreloadState = 'failed';
      eventBus.emit('preload:scene01-status', { status: 'failed', error: err });
    }
  };

  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(() => runWarmup(), { timeout: 1800 });
  } else {
    setTimeout(runWarmup, 950);
  }
}

async function handleRoute(route) {
  window.scrollTo({ top: 0, behavior: 'auto' });

  if (route.name === 'experience') {
    document.title = 'OJO STUDIO · HYPERBODY';
    await enterHyperbodyExperience(false);
    return;
  }

  // Qualquer rota institucional pausa imediatamente o motor WebGL se ele já tiver sido criado
  loadingScreen.hide();
  document.body.classList.remove('is-experience-route');
  document.body.classList.add('is-institutional-route');
  experienceLayer.setAttribute('aria-hidden', 'true');

  if (expManagerPromise) {
    expManagerPromise.then((m) => m.suspend()).catch(() => {});
  }

  unmountInstitutionalView();

  if (route.name === 'index') {
    document.title = 'OJO STUDIO';
    currentViewCleanup = renderWelcomeIndex({
      container: viewSlot,
      router,
      i18n,
      eventBus,
      getPreloadState: () => scene01PreloadState,
      onVideoSettled: () => schedulePriority1Scene01Warmup(),
    });
  } else if (route.name === 'about') {
    document.title = `OJO STUDIO · ${i18n.t('nav.about').toUpperCase()}`;
    currentViewCleanup = renderAboutPage({ container: viewSlot, router, i18n });
  } else if (route.name === 'work') {
    document.title = `OJO STUDIO · ${i18n.t('nav.work').toUpperCase()}`;
    currentViewCleanup = renderWorkPage({ container: viewSlot, router, i18n });
  } else if (route.name === 'case-detail') {
    document.title = `OJO STUDIO · ${route.params.slug.toUpperCase()}`;
    currentViewCleanup = renderCaseDetailPage({
      container: viewSlot,
      slug: route.params.slug,
      router,
      i18n,
    });
  } else if (route.name === 'contact') {
    document.title = `OJO STUDIO · ${i18n.t('nav.contact').toUpperCase()}`;
    currentViewCleanup = renderContactPage({ container: viewSlot, router, i18n });
  }

  i18n.translateDOM(viewSlot);
}

router.onChange((nextRoute) => handleRoute(nextRoute));
router.init();
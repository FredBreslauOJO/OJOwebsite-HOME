export const DS_TOKENS = {
  breakpoints: {
    mobileMax: 860,
    tabletMax: 1080,
  },
  grid: {
    desktopColumns: 80,
    tabletColumns: 40,
    mobileColumns: 12,
  },
  colors: {
    obsidian: '#090a0d',
    charcoal: '#12141a',
    taupe: '#cbc4ba',
    ivory: '#f3f0ea',
    amber: '#e5a970',
    cyan: '#38bdf8',
    crimson: '#fb7185',
  },
  motion: {
    fastSec: 0.18,
    baseSec: 0.30,
    slowSec: 0.56,
    cinematicSec: 0.85,
    easeOutExpo: 'expo.out',
    easeInOut: 'power2.inOut',
  },
};

/**
 * Sincroniza as variáveis mestras --u (1/80 da largura), --vh-rows e orientação no :root
 */
export function syncMasterGridVars() {
  const vw = document.documentElement.clientWidth || window.innerWidth;
  const vh = window.innerHeight;
  const u = vw / DS_TOKENS.grid.desktopColumns;
  const vhRows = Math.max(20, Math.floor(vh / u));
  const isPortrait = vh > vw;

  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--u', `${u}px`);
  rootStyle.setProperty('--vh-rows', String(vhRows));
  document.documentElement.dataset.orientation = isPortrait ? 'portrait' : 'landscape';
}

export function isPortraitViewport() {
  return window.innerHeight > window.innerWidth;
}

/**
 * HYPERBODY liberada também no mobile (com ajustes de câmera portrait).
 * Mantém ?forceMobile=1 apenas para teste explícito do modo fallback.
 */
export function isMobileExperienceBypass() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('forceDesktop') === '1') return false;
  if (params.get('forceMobile') === '1') return true;
  return false;
}

export function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}
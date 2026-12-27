/**
 * Roteador SPA minimalista da OJO Studio (History API + rotas institucionais e LPs)
 */

function normalizePath(rawPath = '/') {
  if (!rawPath) return '/';
  let clean = String(rawPath).trim();

  try {
    if (clean.startsWith('http://') || clean.startsWith('https://')) {
      clean = new URL(clean).pathname;
    }
  } catch {}

  clean = clean.split('?')[0].split('#')[0];
  if (!clean.startsWith('/')) clean = `/${clean}`;
  if (clean.length > 1 && clean.endsWith('/')) {
    clean = clean.slice(0, -1);
  }
  if (clean === '/index.html') return '/';
  return clean || '/';
}

export function matchRoute(rawPath) {
  const path = normalizePath(rawPath);

  if (path === '/') {
    return { name: 'index', path: '/', params: {} };
  }
  if (path === '/experience') {
    return { name: 'experience', path: '/experience', params: {} };
  }
  if (path === '/about') {
    return { name: 'about', path: '/about', params: {} };
  }
  if (path === '/work') {
    return { name: 'work', path: '/work', params: {} };
  }
  const caseMatch = path.match(/^\/work\/([^/]+)$/);
  if (caseMatch) {
    const slug = decodeURIComponent(caseMatch[1]);
    return { name: 'case-detail', path: `/work/${slug}`, params: { slug } };
  }
  if (path === '/services') {
    return { name: 'services', path: '/services', params: {} };
  }
  if (path === '/contact') {
    return { name: 'contact', path: '/contact', params: {} };
  }
  if (path === '/impressum' || path === '/legal' || path === '/privacy') {
    return { name: 'impressum', path: '/impressum', params: {} };
  }

  // 4 Landing Pages de Serviços
  if (path === '/experiential' || path === '/immersive' || path === '/experiences') {
    return { name: 'lp-experiential', path: '/experiential', params: { practice: 'experiential' } };
  }
  if (path === '/cgi' || path === '/animation' || path === '/3d-cgi') {
    return { name: 'lp-cgi', path: '/cgi', params: { practice: 'cgi' } };
  }
  if (path === '/digital-products' || path === '/websites' || path === '/landing-pages') {
    return { name: 'lp-digital', path: '/digital-products', params: { practice: 'digital' } };
  }
  if (path === '/branding' || path === '/living-branding') {
    return { name: 'lp-branding', path: '/branding', params: { practice: 'branding' } };
  }

  return { name: 'index', path: '/', params: {} };
}

const listeners = new Set();
let initialized = false;

export const router = {
  current: matchRoute(typeof window !== 'undefined' ? window.location.pathname : '/'),

  resolveHref(targetPath = '/') {
    return normalizePath(targetPath);
  },

  writeUrl(targetPath, replace = false) {
    const matched = matchRoute(targetPath);
    const nextUrl = matched.path + (window.location.search || '');
    if (replace) {
      window.history.replaceState({ path: matched.path }, '', nextUrl);
    } else if (window.location.pathname !== matched.path) {
      window.history.pushState({ path: matched.path }, '', nextUrl);
    }
    this.current = matched;
    window.dispatchEvent(new Event('ojo:portfolio-route'));
    return matched;
  },

  navigate(targetPath, options = {}) {
    const replace = typeof options === 'boolean' ? options : Boolean(options?.replace);
    const force = typeof options === 'object' && Boolean(options?.force);
    const nextRoute = matchRoute(targetPath);
    const prevRoute = this.current;

    if (!force && prevRoute && nextRoute.path === prevRoute.path) {
      if (document.body.classList.contains('is-institutional-route')) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return nextRoute;
    }

    if (replace) {
      window.history.replaceState({ path: nextRoute.path }, '', nextRoute.path);
    } else {
      window.history.pushState({ path: nextRoute.path }, '', nextRoute.path);
    }

    this.current = nextRoute;
    listeners.forEach((fn) => fn(nextRoute, prevRoute));
    return nextRoute;
  },

  onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  init() {
    this.current = matchRoute(window.location.pathname);

    if (window.location.pathname !== this.current.path) {
      window.history.replaceState({ path: this.current.path }, '', this.current.path + window.location.search + window.location.hash);
    }

    if (!initialized) {
      initialized = true;
      window.addEventListener('popstate', () => {
        const nextRoute = matchRoute(window.location.pathname);
        const prevRoute = this.current;
        this.current = nextRoute;
        listeners.forEach((fn) => fn(nextRoute, prevRoute));
      });
    }

    return this.current;
  },
};

export default router;
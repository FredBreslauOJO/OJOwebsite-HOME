/**
 * Roteador SPA minimalista da OJO Studio (History API + rotas institucionais, LPs e prefixo /pt)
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
  const fullNormalized = normalizePath(rawPath);
  const ptMatch = fullNormalized.match(/^\/pt(\/.*)?$/i);
  const isPtPrefix = Boolean(ptMatch);
  const lang = isPtPrefix ? 'pt-BR' : 'en';
  const path = isPtPrefix ? normalizePath(ptMatch[1] || '/') : fullNormalized;

  const wrap = (route) => ({
    ...route,
    basePath: route.path,
    path: isPtPrefix ? (route.path === '/' ? '/pt' : `/pt${route.path}`) : route.path,
    lang,
  });

  if (path === '/') {
    return wrap({ name: 'index', path: '/', params: {} });
  }
  if (path === '/experience') {
    return wrap({ name: 'experience', path: '/experience', params: {} });
  }
  const guide = path.match(/^\/insights(?:\/([a-z0-9-]+))?$/);
  if (guide) return wrap({ name: 'insights', path, params: { slug: guide[1] } });
  if (path === '/services') return wrap({ name: 'services', path, params: {} });
  if (path === '/about') {
    return wrap({ name: 'about', path: '/about', params: {} });
  }
  if (path === '/work') {
    return wrap({ name: 'work', path: '/work', params: {} });
  }
  const caseMatch = path.match(/^\/work\/([^/]+)$/);
  if (caseMatch) {
    const slug = decodeURIComponent(caseMatch[1]);
    return wrap({ name: 'case-detail', path: `/work/${slug}`, params: { slug } });
  }
  if (path === '/contact') {
    return wrap({ name: 'contact', path: '/contact', params: {} });
  }
  if (path === '/impressum' || path === '/legal' || path === '/privacy') {
    return wrap({ name: 'impressum', path: '/impressum', params: {} });
  }

  // 4 Landing Pages de Serviços
  if (path === '/experiential' || path === '/immersive' || path === '/experiences') {
    return wrap({ name: 'lp-experiential', path: '/experiential', params: { practice: 'experiential' } });
  }
  if (path === '/cgi' || path === '/animation' || path === '/3d-cgi') {
    return wrap({ name: 'lp-cgi', path: '/cgi', params: { practice: 'cgi' } });
  }
  if (path === '/digital-products' || path === '/websites' || path === '/landing-pages') {
    return wrap({ name: 'lp-digital', path: '/digital-products', params: { practice: 'digital' } });
  }
  if (path === '/fred-breslau') return wrap({ name: 'lp-founder', path, params: { practice: 'founder' } });
  if (path === '/branding' || path === '/living-branding') {
    return wrap({ name: 'lp-branding', path: '/branding', params: { practice: 'branding' } });
  }

  return wrap({ name: 'index', path: '/', params: {} });
}

const listeners = new Set();
let initialized = false;

export const router = {
  current: matchRoute(typeof window !== 'undefined' ? window.location.pathname : '/'),

  localizePath(targetPath = '/', targetLang = null) {
    const clean = normalizePath(targetPath);
    const activeLang = targetLang || (this.current?.lang === 'pt-BR' ? 'pt-BR' : 'en');
    const stripped = clean.replace(/^\/pt(?=\/|$)/i, '') || '/';
    if (activeLang === 'pt-BR') {
      return stripped === '/' ? '/pt' : `/pt${stripped}`;
    }
    return stripped;
  },

  resolveHref(targetPath = '/') {
    const clean = normalizePath(targetPath);
    if (/^\/pt(\/|$)/i.test(clean)) return clean;
    if (this.current?.lang === 'pt-BR') {
      return clean === '/' ? '/pt' : `/pt${clean}`;
    }
    return clean;
  },

  writeUrl(targetPath, replace = false) {
    const raw = normalizePath(targetPath);
    const effective =
      !/^\/pt(\/|$)/i.test(raw) && this.current?.lang === 'pt-BR'
        ? (raw === '/' ? '/pt' : `/pt${raw}`)
        : raw;
    const matched = matchRoute(effective);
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
    const raw = normalizePath(targetPath);
    const effective =
      !/^\/pt(\/|$)/i.test(raw) && this.current?.lang === 'pt-BR'
        ? (raw === '/' ? '/pt' : `/pt${raw}`)
        : raw;
    const nextRoute = matchRoute(effective);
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
      window.history.replaceState(
        { path: this.current.path },
        '',
        this.current.path + window.location.search + window.location.hash
      );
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

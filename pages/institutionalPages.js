import { createCircleCTA } from '../design-system/components.js';
import { isMobileExperienceBypass } from '../design-system/tokens.js';
import { playSliderHoverSound, playSliderClickSound } from '../ui/uiAudio.js';
import { telemetry } from '../core/telemetry.js';
import { router as globalRouter } from '../core/router.js';
import { i18n as globalI18n } from '../i18n/index.js';
import { renderSpatialAboutView } from './aboutSpatialView.js';

export const OJO_STUDIO_INFO = {
  email: 'hello@ojo-studio.com',
  formEndpoint: '',
  legal: {
    legalEntityName: '',
    representativeName: '',
  },
  socials: [
    { label: 'Instagram', href: 'https://www.instagram.com/ojostudio/' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/company/ojo-studio/' },
  ],
  selectedClients: [
    { name: 'BMW', logo: './assets/client_logos/bmw.png' },
    { name: 'MINI', logo: './assets/client_logos/mini.png' },
    { name: 'Hublot', logo: './assets/client_logos/hublot.png' },
    { name: 'Montblanc', logo: './assets/client_logos/montblanc.png' },
    { name: 'Nespresso', logo: './assets/client_logos/nespresso.png' },
    { name: 'Canyon', logo: './assets/client_logos/cannyon.png' },
    { name: 'Siemens', logo: './assets/client_logos/siemens.png' },
    { name: 'Henkel', logo: './assets/client_logos/henkel.png' },
    { name: 'SCHOTT Pharma', logo: './assets/client_logos/schott.png' },
    { name: 'dentsu', logo: './assets/client_logos/dentsu.png' },
    { name: 'Subway', logo: './assets/client_logos/subway.png' },
  ],
};

export const OJO_PRACTICE_LINKS = [
  {
    key: 'experiential',
    num: '01',
    route: '/experiential',
    label: {
      'pt-BR': 'Experiências Imersivas',
      en: 'Immersive Experiences',
    },
  },
  {
    key: 'cgi',
    num: '02',
    route: '/cgi',
    label: {
      'pt-BR': 'Motion & CGI',
      en: 'Motion & CGI',
    },
  },
  {
    key: 'digital',
    num: '03',
    route: '/digital-products',
    label: {
      'pt-BR': 'Web',
      en: 'Web',
    },
  },
  {
    key: 'branding',
    num: '04',
    route: '/branding',
    label: {
      'pt-BR': 'Branding',
      en: 'Branding',
    },
  },
];

export function renderClientCellsHTML(clients) {
  return clients
    .map((item) => {
      if (typeof item === 'string') {
        return `<div class="inst-client-cell"><span>${item}</span></div>`;
      }
      const customScale = item.scale ? ` style="--logo-item-scale: ${item.scale};"` : '';
      return `
        <div class="inst-client-cell" title="${item.name}">
          <img
            src="${item.logo}"
            alt="${item.name}"
            width="120"
            height="120"
            loading="lazy"
            decoding="async"
            class="inst-client-logo"${customScale}
          />
        </div>
      `;
    })
    .join('');
}

function isPortugueseLocale(i18nObj) {
  const lang = String(i18nObj?.locale || i18nObj?.current || document.documentElement.lang || 'pt-BR');
  return lang.toLowerCase().startsWith('pt');
}

export function renderInstitutionalFooterHTML(
  i18n = globalI18n,
  router = globalRouter,
  { isImpressumPage = false, activePractice = null, hideTopCta = false } = {}
) {
  const isPt = isPortugueseLocale(i18n);
  const langKey = isPt ? 'pt-BR' : 'en';
  const activeRouter = router || globalRouter;
  const currentPath = activeRouter?.current?.path || window.location.pathname || '';
  const dna = telemetry.computeCrystalDNA();
  const hasRecordedSession = (dna.totalActiveSec || 0) > 3;

  const headlineText = isPt
    ? 'VAMOS CONVERSAR SOBRE SEU PROJETO.'
    : 'LET’S TALK ABOUT YOUR PROJECT.';

  const navLinks = [
    { label: i18n.t('nav.experience'), route: '/experience' },
    { label: i18n.t('nav.about'), route: '/about' },
    { label: i18n.t('nav.work'), route: '/work' },
    { label: i18n.t('nav.services'), route: '/services' },
    { label: i18n.t('nav.contact'), route: '/contact' },
  ];

  const practiceLinks = OJO_PRACTICE_LINKS.map((item) => ({
    key: item.key,
    label: item.label[langKey],
    route: item.route,
  }));

  const renderRouteList = (items) =>
    items
      .map((item) => {
        const href = activeRouter?.resolveHref ? activeRouter.resolveHref(item.route) : item.route;
        const isCurrent =
          currentPath === item.route || (item.key && activePractice === item.key);
        return `
          <li>
            <a
              href="${href}"
              class="ojo-ft-link ${isCurrent ? 'is-current' : ''}"
              data-ft-route="${item.route}"
              ${isCurrent ? 'aria-current="page"' : ''}
            >${item.label}</a>
          </li>
        `;
      })
      .join('');

  const socialsHtml = OJO_STUDIO_INFO.socials
    .map(
      (s) =>
        `<li><a class="ojo-ft-link" href="${s.href}" target="_blank" rel="noopener noreferrer">${s.label} ↗</a></li>`
    )
    .join('');

  const impressumHref = activeRouter?.resolveHref ? activeRouter.resolveHref('/impressum') : '/impressum';
  const expHref = activeRouter?.resolveHref ? activeRouter.resolveHref('/experience') : '/experience';
  const spiresCount = dna.pointCount || dna.facets || 1;

  const badgeTitle = hasRecordedSession
    ? 'SESSION SIGNATURE'
    : 'HYPERBODY';

  const badgeHash = hasRecordedSession ? `#${dna.tokenCode}` : 'OJO · 01—04';

  const badgeMeta = hasRecordedSession
    ? (isPt
        ? `${dna.totalActiveSec}S REGISTRADOS · ${spiresCount} PONTAS`
        : `${dna.totalActiveSec}S RECORDED · ${spiresCount} SPIRES`)
    : (isPt
        ? 'ESCULTURA DIGITAL & CRISTAL DE MEMÓRIA'
        : 'DIGITAL SCULPTURE & MEMORY CRYSTAL');

  const badgeCtaLabel = hasRecordedSession
    ? (isPt ? 'VER CRISTAL DE MEMÓRIA ↗' : 'VIEW MEMORY CRYSTAL ↗')
    : (isPt ? 'EXPERIMENTAR HYPERBODY ↗' : 'TRY HYPERBODY ↗');

  const topBlockHtml = hideTopCta
    ? ''
    : `
      <div class="ojo-ft-top">
        <div class="ojo-ft-cta-block">
          <span class="ojo-ft-kicker">— ${i18n.t('contact.eyebrow')}</span>
          <h2 class="ojo-ft-headline">${headlineText}</h2>
          <a href="mailto:${OJO_STUDIO_INFO.email}" class="ojo-ft-mail">
            <span class="ojo-circle-icon">↗</span>
            <span>${OJO_STUDIO_INFO.email}</span>
          </a>
        </div>

        <div class="ojo-ft-session-badge">
          <span class="ojo-ft-col-title">${badgeTitle}</span>
          <div class="ojo-ft-hash">${badgeHash}</div>
          <div class="ojo-ft-meta">${badgeMeta}</div>
          <a href="${expHref}" class="ojo-pill-btn" data-ft-route="/experience">${badgeCtaLabel}</a>
        </div>
      </div>
    `;

  return `
    <footer class="ojo-site-footer" data-ojo-unified-footer="true">
      ${topBlockHtml}

      <div class="ojo-ft-grid ojo-ft-grid--4col">
        <div class="ojo-ft-col">
          <span class="ojo-ft-col-title">${isPt ? 'NAVEGAÇÃO' : 'NAVIGATION'}</span>
          <ul class="ojo-ft-list">
            ${renderRouteList(navLinks)}
          </ul>
        </div>

        <div class="ojo-ft-col">
          <span class="ojo-ft-col-title">${isPt ? 'SERVIÇOS' : 'SERVICES'}</span>
          <ul class="ojo-ft-list">
            ${renderRouteList(practiceLinks)}
          </ul>
        </div>

        <div class="ojo-ft-col">
          <span class="ojo-ft-col-title">${isPt ? 'REDES' : 'SOCIAL'}</span>
          <ul class="ojo-ft-list">
            ${socialsHtml}
          </ul>
        </div>

        <div class="ojo-ft-col">
          <span class="ojo-ft-col-title">${isPt ? 'ESTÚDIO & LEGAL' : 'STUDIO & LEGAL'}</span>
          <ul class="ojo-ft-list">
            <li class="ojo-ft-item">${i18n.t('contact.locationValue')}</li>
            <li>
              <a
                href="${impressumHref}"
                class="ojo-ft-link ${isImpressumPage ? 'is-current' : ''}"
                data-ft-route="/impressum"
                ${isImpressumPage ? 'aria-current="page"' : ''}
              >${i18n.t('legal.footerLink')}</a>
            </li>
          </ul>
        </div>
      </div>

      <div class="ojo-ft-bottom">
        <span>© 2026 OJO STUDIO</span>
        <span>${i18n.t('contact.locationValue')}</span>
        <button type="button" class="ojo-circle-cta ojo-circle-cta--sm" data-ft-top>
          <span class="ojo-cta-label">${isPt ? 'TOPO' : 'TOP'}</span>
          <span class="ojo-circle-icon">↑</span>
        </button>
      </div>
    </footer>
  `;
}

export function bindInstitutionalFooter(wrap, router = globalRouter) {
  if (!wrap) return;
  const activeRouter = router || globalRouter;

  wrap.querySelectorAll('.ojo-site-footer a, .ojo-site-footer button').forEach((el) => {
    if (el.dataset.ftBound) return;
    el.dataset.ftBound = '1';
    el.addEventListener('pointerenter', () => playSliderHoverSound());
  });

  wrap.querySelectorAll('[data-ft-route]').forEach((link) => {
    if (link.dataset.ftRouteBound) return;
    link.dataset.ftRouteBound = '1';
    link.addEventListener('click', (e) => {
      e.preventDefault();
      playSliderClickSound();
      const target = link.getAttribute('data-ft-route');
      if (target && activeRouter) activeRouter.navigate(target);
    });
  });

  wrap.querySelectorAll('[data-ft-top]').forEach((btn) => {
    if (btn.dataset.ftTopBound) return;
    btn.dataset.ftTopBound = '1';
    btn.addEventListener('click', () => {
      playSliderClickSound();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
}

function installLegacyColophonUpgrader() {
  if (typeof document === 'undefined' || window.__ojoColophonUpgraderInstalled) return;
  window.__ojoColophonUpgraderInstalled = true;

  const upgrade = () => {
    const viewSlot = document.getElementById('institutional-view');
    if (!viewSlot) return;
    const legacyFooters = viewSlot.querySelectorAll('footer.inst-colophon');
    if (!legacyFooters.length) return;

    legacyFooters.forEach((oldFooter) => {
      const host = oldFooter.parentElement;
      if (!host) return;
      oldFooter.outerHTML = renderInstitutionalFooterHTML(globalI18n, globalRouter);
      bindInstitutionalFooter(host, globalRouter);
    });
  };

  const obs = new MutationObserver(upgrade);
  const startObserve = () => {
    const viewSlot = document.getElementById('institutional-view');
    if (viewSlot) {
      obs.observe(viewSlot, { childList: true, subtree: true });
      upgrade();
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startObserve, { once: true });
  } else {
    startObserve();
  }

  globalI18n?.onChange?.(() => {
    const viewSlot = document.getElementById('institutional-view');
    if (!viewSlot) return;
    const isContact = globalRouter?.current?.name === 'contact';
    viewSlot.querySelectorAll('footer.ojo-site-footer').forEach((ft) => {
      const host = ft.parentElement;
      if (!host) return;
      ft.outerHTML = renderInstitutionalFooterHTML(globalI18n, globalRouter, {
        hideTopCta: isContact,
      });
      bindInstitutionalFooter(host, globalRouter);
    });
  });
}
installLegacyColophonUpgrader();

/**
 * ROTA: /about — Experiência espacial no eixo Z no desktop + fallback editorial no mobile
 */
export function renderStudioStory(i18n, router) {
  const pt = i18n.lang.startsWith('pt');
  const capabilities = i18n.t('about.capabilities');
  const rows = ['/experiential', '/digital-products', '/cgi', '/branding'].map((route, i) => {
    const item = capabilities.find(c => c.route === route);
    return `<a class="studio-practice" href="${router.resolveHref(route)}" data-about-route="${route}">
      <span class="studio-index">0${i + 1}</span>
      <h3>${item.title}</h3><p>${item.desc}</p><span class="studio-arrow" aria-hidden="true">↗</span>
    </a>`;
  }).join('');
  return `
    <section class="studio-intro">
      <h2>${pt ? 'Quem é a OJO?' : 'Who is OJO?'}</h2>
      <p>${pt ? 'Somos um estúdio de design e direção criativa. Criamos identidades de marca, sites, filmes e experiências interativas. Trabalhamos com marcas e agências da primeira ideia à entrega, seja em uma tela ou em um espaço físico.' : 'We’re a design and creative direction studio. We create brand identities, websites, films and interactive experiences. We work with brands and agencies from the first idea through production, on screen and in physical spaces.'}</p>
    </section>
      <section class="studio-practices" id="services">
      <h2 class="inst-kicker">${pt ? 'Quatro Frentes' : 'Four Practices'}</h2>
      ${rows}
    </section>
    <section class="studio-clients">
      <h2 class="inst-kicker">${i18n.t('about.clientsTitle')}</h2>
      <ul class="studio-logos">${OJO_STUDIO_INFO.selectedClients.map(({name, logo}, i) =>
        `<li style="--order:${i}"><img src="${logo}" alt="${name}" width="120" height="120" decoding="async"></li>`
      ).join('')}</ul>
    </section>
    <p class="studio-location">${pt ? 'Estamos no Brasil e na Europa.' : 'Based in Brazil and Europe.'}</p>
  `;
}

export function revealStudioClients(host) {
  const list = host.querySelector('.studio-logos');
  if (!list || !window.IntersectionObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    list.classList.add('is-revealed');
    observer.disconnect();
  }, { threshold: .1 });
  list.classList.add('will-reveal');
  observer.observe(list);
  return () => observer.disconnect();
}

export function renderAboutPage({ container, router, i18n }) {
  if (!isMobileExperienceBypass()) {
    try {
      return renderSpatialAboutView({ container, router, i18n });
    } catch (err) {
      console.warn('[OJO About] Ativando fallback editorial:', err);
    }
  }

  const wrap = document.createElement('div');
  wrap.className = 'inst-page inst-page--about';

  let stopReveal;
  function buildContent() {
    stopReveal?.();
    const isMobile = isMobileExperienceBypass();
    const awards = i18n.t('about.awardsList');

    const awardsHtml = Array.isArray(awards)
      ? awards
          .map(
            (aw) => `
            <article class="inst-cap-card" style="display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
              <div>
                <span class="inst-cap-num">${aw.year} · ${aw.award}</span>
                <h3 class="inst-cap-title" style="margin-top:6px;">${aw.project}</h3>
                <p class="inst-cap-desc" style="margin-top:8px;">${aw.detail}</p>
              </div>
              <p class="ds-body-mono" style="font-size:11px;opacity:0.78;margin:0;">${aw.credit}</p>
            </article>
          `
          )
          .join('')
      : '';

    const heroSubActionHtml = isMobile
      ? `<div class="inst-mobile-banner">${i18n.t('about.mobileNote')}</div>`
      : `
        <div class="inst-hero-actions" id="aboutHeroActions">
          <button type="button" class="ds-btn-pill" id="btnAboutLaunchExp">
            ${i18n.t('about.launchExpCta')} ↗
          </button>
        </div>
      `;

    wrap.innerHTML = `
      <div class="inst-hero inst-hero--wide">
        <span class="ds-eyebrow">${i18n.t('about.eyebrow')}</span>
        <h1 class="ds-display-xl inst-title">${i18n.t('about.title')}</h1>
        <p class="ds-body-editorial inst-lead">${i18n.t('about.lead')}</p>
        ${heroSubActionHtml}
      </div>

      <!-- PRÊMIOS LOGO ABAIXO DA ABERTURA -->
      <section class="inst-clients-section" aria-label="${i18n.t('about.awardsKicker')}">
        <div class="inst-section-header">
          <span class="ds-body-mono inst-kicker">${i18n.t('about.awardsKicker')} · RED DOT ×2 · THE WEBBY AWARDS ×1 · W3 AWARDS ×1</span>
          <h2 class="inst-section-heading">${i18n.t('about.awardsHeadline')}</h2>
          <p class="ds-body-editorial" style="margin-top:8px;">${i18n.t('about.recognitionBody')}</p>
        </div>
        <div class="inst-capabilities-grid">
          ${awardsHtml}
        </div>
      </section>

      ${renderStudioStory(i18n, router)}

      <div class="inst-bottom-ctas" id="aboutBottomCtas"></div>

      ${renderInstitutionalFooterHTML(i18n, router)}
    `;

    const expBtn = wrap.querySelector('#btnAboutLaunchExp');
    if (expBtn) {
      expBtn.addEventListener('pointerenter', () => playSliderHoverSound());
      expBtn.addEventListener('click', () => router.navigate('/experience'));
    }

    wrap.querySelectorAll('[data-about-route]').forEach((lnk) => {
      lnk.addEventListener('pointerenter', () => playSliderHoverSound());
      lnk.addEventListener('click', (e) => {
        e.preventDefault();
        router.navigate(lnk.dataset.aboutRoute);
      });
    });

    const ctas = wrap.querySelector('#aboutBottomCtas');
    ctas.append(
      createCircleCTA({
        label: i18n.t('about.workCta'),
        onClick: () => router.navigate('/work'),
      }),
      createCircleCTA({
        label: i18n.t('about.contactCta'),
        onClick: () => router.navigate('/contact'),
      })
    );

    stopReveal = revealStudioClients(wrap);
    bindInstitutionalFooter(wrap, router);
  }

  buildContent();
  container.appendChild(wrap);
  const offLang = i18n.onChange(buildContent);
  return () => { stopReveal?.(); offLang(); };
}

/**
 * ROTA: /services — Índice das quatro frentes de atuação
 */
export function renderServicesPage({ container, router, i18n }) {
  const wrap = document.createElement('div');
  wrap.className = 'inst-page inst-page--services';

  function buildContent() {
    const capabilities = i18n.t('about.capabilities');
    const cardsHtml = Array.isArray(capabilities)
      ? capabilities
          .map(
            (item) => `
            <article class="inst-cap-card" style="display:flex;flex-direction:column;justify-content:space-between;gap:18px;">
              <div>
                <span class="inst-cap-num">${item.num}</span>
                <h2 class="inst-cap-title">${item.title}</h2>
                <p class="ds-body-mono" style="font-size:12px;margin:8px 0;opacity:0.85;">${item.promise}</p>
                <p class="inst-cap-desc">${item.desc}</p>
              </div>
              <div>
                <a href="${router.resolveHref(item.route)}" class="ds-btn-pill" data-srv-route="${item.route}">
                  ${item.cta} ↗
                </a>
              </div>
            </article>
          `
          )
          .join('')
      : '';

    wrap.innerHTML = `
      <div class="inst-hero inst-hero--wide">
        <span class="ds-eyebrow">${i18n.t('servicesPage.eyebrow')}</span>
        <h1 class="ds-display-xl inst-title">${i18n.t('servicesPage.title')}</h1>
        <p class="ds-body-editorial inst-lead">${i18n.t('servicesPage.lead')}</p>
      </div>

      <section class="inst-clients-section">
        <div class="inst-capabilities-grid">
          ${cardsHtml}
        </div>
      </section>

      <div class="inst-bottom-ctas" id="servicesBottomCtas"></div>

      ${renderInstitutionalFooterHTML(i18n, router)}
    `;

    wrap.querySelectorAll('[data-srv-route]').forEach((lnk) => {
      lnk.addEventListener('pointerenter', () => playSliderHoverSound());
      lnk.addEventListener('click', (e) => {
        e.preventDefault();
        router.navigate(lnk.dataset.srvRoute);
      });
    });

    const ctas = wrap.querySelector('#servicesBottomCtas');
    ctas.append(
      createCircleCTA({
        label: i18n.t('about.workCta'),
        onClick: () => router.navigate('/work'),
      }),
      createCircleCTA({
        label: i18n.t('about.contactCta'),
        onClick: () => router.navigate('/contact'),
      })
    );

    bindInstitutionalFooter(wrap, router);
  }

  buildContent();
  container.appendChild(wrap);
  const offLang = i18n.onChange(buildContent);
  return () => offLang();
}

/**
 * Entrada leve do HYPERBODY para mobile ou falha de WebGL no desktop
 */
export function renderExperienceFallbackPage({ container, router, i18n }) {
  const wrap = document.createElement('div');
  wrap.className = 'inst-page inst-page--experience-fallback';

  function buildContent() {
    wrap.innerHTML = `
      <div class="inst-hero inst-hero--wide">
        <span class="ds-eyebrow">HYPERBODY · OJO STUDIO</span>
        <h1 class="ds-display-xl inst-title">${i18n.t('welcome.mobileTitle')}</h1>
        <p class="ds-body-editorial inst-lead">${i18n.t('welcome.subIntro')}</p>
        <div class="inst-mobile-banner" style="margin-top:20px;">
          ${i18n.t('welcome.mobileBody')}
        </div>
        <div style="margin-top:28px;border-radius:12px;overflow:hidden;max-width:680px;border:1px solid rgba(255,255,255,0.12);">
          <img
            src="./assets/PlaceholderHero.webp"
            width="1920" height="1280"
            alt="HYPERBODY preview"
            style="width:100%;height:auto;display:block;"
          />
        </div>
      </div>

      <div class="inst-bottom-ctas" id="expFallbackCtas"></div>

      ${renderInstitutionalFooterHTML(i18n, router)}
    `;

    const ctas = wrap.querySelector('#expFallbackCtas');
    ctas.append(
      createCircleCTA({
        label: i18n.t('welcome.aboutCta'),
        onClick: () => router.navigate('/about'),
      }),
      createCircleCTA({
        label: i18n.t('welcome.mobileImmersiveCta'),
        onClick: () => router.navigate('/experiential'),
      })
    );

    bindInstitutionalFooter(wrap, router);
  }

  buildContent();
  container.appendChild(wrap);
  const offLang = i18n.onChange(buildContent);
  return () => offLang();
}

/**
 * ROTA: /contact — Página enxuta com convite, formulário, e-mail direto e redes
 */
export function renderContactPage({ container, router, i18n }) {
  const wrap = document.createElement('div');
  wrap.className = 'inst-page inst-page--contact';

  const draft = { name: '', email: '', company: '', message: '' };

  function buildContent() {
    const socialPillsHtml = OJO_STUDIO_INFO.socials
      .map(
        (s) =>
          `<a href="${s.href}" target="_blank" rel="noopener noreferrer" class="ds-btn-pill">${s.label} ↗</a>`
      )
      .join('');

    wrap.innerHTML = `
      <div class="inst-hero">
        <span class="ds-eyebrow">${i18n.t('contact.eyebrow')}</span>
        <h1 class="ds-display-xl inst-title">${i18n.t('contact.title')}</h1>
        <p class="ds-body-editorial inst-lead">${i18n.t('contact.lead')}</p>
      </div>

      <div class="inst-grid-2col inst-contact-layout">
        <form class="ds-form inst-contact-form" id="ojoContactForm">
          <label class="ds-field">
            <span class="ds-field__label">${i18n.t('contact.nameLabel')}</span>
            <input type="text" name="name" class="ds-input" required autocomplete="name" />
          </label>

          <label class="ds-field">
            <span class="ds-field__label">${i18n.t('contact.emailLabel')}</span>
            <input type="email" name="email" class="ds-input" required autocomplete="email" />
          </label>

          <label class="ds-field">
            <span class="ds-field__label">${i18n.t('contact.companyLabel')}</span>
            <input type="text" name="company" class="ds-input" autocomplete="organization" />
          </label>

          <label class="ds-field">
            <span class="ds-field__label">${i18n.t('contact.messageLabel')}</span>
            <textarea name="message" class="ds-textarea" rows="5" required></textarea>
          </label>

          <div class="inst-form-actions" id="contactSubmitSlot"></div>
          <p class="ds-body-mono inst-form-feedback" id="contactFeedback" hidden></p>
        </form>

        <div class="inst-block inst-contact-info">
          <div class="inst-info-group">
            <span class="ds-body-mono inst-kicker">${i18n.t('contact.directLabel')}</span>
            <div class="inst-direct-mail-row">
              <a href="mailto:${OJO_STUDIO_INFO.email}" class="inst-direct-mail">
                ${OJO_STUDIO_INFO.email} ↗
              </a>
              <button type="button" class="ds-btn-pill inst-copy-btn" id="btnCopyStudioEmail">
                ${i18n.t('contact.copyEmail')}
              </button>
            </div>
          </div>

          <div class="inst-info-group">
            <span class="ds-body-mono inst-kicker">${i18n.t('contact.locationLabel')}</span>
            <p class="ds-body-editorial">${i18n.t('contact.locationValue')}</p>
          </div>

          <div class="inst-info-group">
            <span class="ds-body-mono inst-kicker">${i18n.t('contact.socialsLabel')}</span>
            <div class="inst-socials-row">
              ${socialPillsHtml}
            </div>
          </div>
        </div>
      </div>

      ${renderInstitutionalFooterHTML(i18n, router, { hideTopCta: true })}
    `;

    const form = wrap.querySelector('#ojoContactForm');
    const inpName = form.elements.namedItem('name');
    const inpEmail = form.elements.namedItem('email');
    const inpCompany = form.elements.namedItem('company');
    const inpMsg = form.elements.namedItem('message');
    const feedback = wrap.querySelector('#contactFeedback');

    inpName.value = draft.name;
    inpEmail.value = draft.email;
    inpCompany.value = draft.company;
    inpMsg.value = draft.message;

    form.addEventListener('input', () => {
      draft.name = inpName.value;
      draft.email = inpEmail.value;
      draft.company = inpCompany.value;
      draft.message = inpMsg.value;
    });

    const hasServerEndpoint = Boolean(OJO_STUDIO_INFO.formEndpoint);
    const submitLabel = hasServerEndpoint
      ? i18n.t('contact.sendCta')
      : i18n.t('contact.mailtoFallbackCta');

    const submitBtn = createCircleCTA({ label: submitLabel });
    submitBtn.type = 'submit';
    wrap.querySelector('#contactSubmitSlot').appendChild(submitBtn);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const senderName = inpName.value.trim();
      const senderEmail = inpEmail.value.trim();
      const senderCompany = inpCompany.value.trim();
      const senderMsg = inpMsg.value.trim();
      if (!senderName || !senderEmail || !senderMsg) return;

      if (hasServerEndpoint) {
        try {
          const res = await fetch(OJO_STUDIO_INFO.formEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
              name: senderName,
              email: senderEmail,
              company: senderCompany,
              message: senderMsg,
            }),
          });
          if (!res.ok) throw new Error('HTTP error');
          feedback.hidden = false;
          feedback.textContent = i18n.t('contact.sentFeedback');
          draft.name = '';
          draft.email = '';
          draft.company = '';
          draft.message = '';
          form.reset();
        } catch {
          feedback.hidden = false;
          feedback.textContent = i18n.t('contact.errorFeedback');
        }
      } else {
        const companyLine = senderCompany ? ` (${senderCompany})` : '';
        const subject = encodeURIComponent(`OJO Studio · ${senderName}${companyLine}`);
        const body = encodeURIComponent(
          `${senderMsg}\n\n—\n${senderName}${companyLine}\n${senderEmail}`
        );
        window.location.href = `mailto:${OJO_STUDIO_INFO.email}?subject=${subject}&body=${body}`;
        feedback.hidden = false;
        feedback.textContent = i18n.t('contact.mailtoOpenedFeedback');
      }
    });

    const copyBtn = wrap.querySelector('#btnCopyStudioEmail');
    copyBtn?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(OJO_STUDIO_INFO.email);
        copyBtn.textContent = i18n.t('contact.copiedEmail');
        setTimeout(() => {
          copyBtn.textContent = i18n.t('contact.copyEmail');
        }, 1800);
      } catch {}
    });

    bindInstitutionalFooter(wrap, router);
  }

  buildContent();
  container.appendChild(wrap);
  const offLang = i18n.onChange(buildContent);
  return () => offLang();
}

/**
 * ROTA: /impressum
 */
export function renderImpressumPage({ container, router, i18n }) {
  const wrap = document.createElement('div');
  wrap.className = 'inst-page inst-page--impressum';

  function buildContent() {
    const baseRows = Array.isArray(i18n.t('legal.entityRows')) ? [...i18n.t('legal.entityRows')] : [];
    if (OJO_STUDIO_INFO.legal.legalEntityName) {
      baseRows[0] = {
        ...baseRows[0],
        value: OJO_STUDIO_INFO.legal.legalEntityName.toUpperCase(),
      };
    }
    if (OJO_STUDIO_INFO.legal.representativeName) {
      baseRows.push({
        label: isPortugueseLocale(i18n) ? 'Direção' : 'Direction',
        sub: 'OJO STUDIO',
        value: OJO_STUDIO_INFO.legal.representativeName.toUpperCase(),
      });
    }

    const entityRowsHtml = baseRows
      .map(
        (row) => `
          <li class="inst-location-item">
            <div class="inst-location-city-row">
              <strong class="inst-location-city">${row.label}</strong>
              <span class="inst-location-country">${row.sub}</span>
            </div>
            <span class="inst-location-role">${row.value}</span>
          </li>
        `
      )
      .join('');

    const privacyPillars = i18n.t('legal.privacyPillars');
    const pillarsHtml = Array.isArray(privacyPillars)
      ? privacyPillars
          .map(
            (item) => `
            <article class="inst-cap-card">
              <span class="inst-cap-num">${item.num}</span>
              <h3 class="inst-cap-title">${item.title}</h3>
              <p class="inst-cap-desc">${item.desc}</p>
            </article>
          `
          )
          .join('')
      : '';

    wrap.innerHTML = `
      <div class="inst-hero inst-hero--wide">
        <span class="ds-eyebrow">${i18n.t('legal.eyebrow')}</span>
        <h1 class="ds-display-xl inst-title">${i18n.t('legal.title')}</h1>
        <p class="ds-body-editorial inst-lead">${i18n.t('legal.lead')}</p>
      </div>

      <section class="inst-grid-2col">
        <div class="inst-block">
          <span class="ds-body-mono inst-kicker">${i18n.t('legal.impressumKicker')}</span>
          <h2 class="inst-section-heading">${i18n.t('legal.impressumHeadline')}</h2>
          <p class="ds-body-editorial" style="margin-top:16px;">${i18n.t('legal.impressumIntro')}</p>
        </div>
        <div class="inst-block">
          <ul class="inst-locations-list">
            ${entityRowsHtml}
          </ul>
        </div>
      </section>

      <section class="inst-clients-section">
        <div class="inst-section-header">
          <span class="ds-body-mono inst-kicker">${i18n.t('legal.privacyKicker')}</span>
          <h2 class="inst-section-heading">${i18n.t('legal.privacyHeadline')}</h2>
        </div>
        <div class="inst-capabilities-grid">
          ${pillarsHtml}
        </div>
      </section>

      <section class="inst-grid-2col">
        <div class="inst-block">
          <span class="ds-body-mono inst-kicker">${i18n.t('legal.ipKicker')}</span>
          <h2 class="inst-section-heading">${i18n.t('legal.ipHeadline')}</h2>
        </div>
        <div class="inst-block inst-editorial-stack">
          <p class="ds-body-editorial">${i18n.t('legal.ipBody1')}</p>
          <p class="ds-body-editorial">${i18n.t('legal.ipBody2')}</p>
        </div>
      </section>

      <div class="inst-bottom-ctas" id="impressumBottomCtas"></div>

      ${renderInstitutionalFooterHTML(i18n, router, { isImpressumPage: true })}
    `;

    const bottomCtas = wrap.querySelector('#impressumBottomCtas');
    bottomCtas?.append(
      createCircleCTA({
        label: i18n.t('welcome.aboutCta'),
        onClick: () => router.navigate('/about'),
      }),
      createCircleCTA({
        label: i18n.t('about.contactCta'),
        onClick: () => router.navigate('/contact'),
      })
    );

    bindInstitutionalFooter(wrap, router);
  }

  buildContent();
  container.appendChild(wrap);
  const offLang = i18n.onChange(buildContent);
  return () => offLang();
}

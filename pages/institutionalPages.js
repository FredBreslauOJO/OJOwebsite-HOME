import { createCircleCTA } from '../design-system/components.js';
import { isMobileExperienceBypass } from '../design-system/tokens.js';
import { playSliderHoverSound, playSliderClickSound } from '../ui/uiAudio.js';
import { telemetry } from '../core/telemetry.js';
import { router as globalRouter } from '../core/router.js';
import { i18n as globalI18n } from '../i18n/index.js';

/**
 * Configuração centralizada de canais, presença institucional e dados legais OJO Studio
 */
export const OJO_STUDIO_INFO = {
  email: 'hello@ojo-studio.com',
  formEndpoint: '', // Opcional: URL de webhook/API. Vazio = abre cliente de e-mail pré-preenchido (zero banco de dados)
  legal: {
    legalEntityName: '', // Opcional para o lançamento oficial: ex. 'OJO Studio Design Ltda.'
    representativeName: '', // Opcional para § 5 DDG (Alemanha): nome da direção responsável
  },
  socials: [
    { label: 'Instagram', href: 'https://instagram.com' },
    { label: 'LinkedIn', href: 'https://linkedin.com' },
    { label: 'YouTube', href: 'https://youtube.com' },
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

function renderClientCellsHTML(clients) {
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

/**
 * Rodapé unificado no padrão visual da Experiência (CTA monumental + Assinatura de Sessão + Grade 4 Colunas + Topo ↑)
 */
export function renderInstitutionalFooterHTML(i18n = globalI18n, router = globalRouter, { isImpressumPage = false } = {}) {
  const isPt = isPortugueseLocale(i18n);
  const activeRouter = router || globalRouter;
  const currentPath = activeRouter?.current?.path || window.location.pathname || '';
  const dna = telemetry.computeCrystalDNA();
  const hasRecordedSession = (dna.totalActiveSec || 0) > 3;

  const headlineText = isPt
    ? 'PRONTO PARA CRIAR ALGO INESQUECÍVEL?'
    : 'READY TO BUILD SOMETHING UNFORGETTABLE?';

  const navLinks = [
    { label: i18n.t('nav.experience'), route: '/experience', desktopOnly: true },
    { label: i18n.t('nav.work'), route: '/work' },
    { label: i18n.t('nav.about'), route: '/about' },
    { label: i18n.t('nav.contact'), route: '/contact' },
  ].filter((item) => !(item.desktopOnly && isMobileExperienceBypass()));

  const practiceLinks = [
    { label: isPt ? 'Experiências & Cross-Media' : 'Experiential & Cross-Media', route: '/experiential' },
    { label: isPt ? 'CGI, Motion & Filmes 3D' : '3D Animation, CGI & Film', route: '/cgi' },
    { label: isPt ? 'Websites & Landing Pages' : 'Websites & Landing Pages', route: '/digital-products' },
    { label: isPt ? 'Living Branding' : 'Living Branding', route: '/branding' },
  ];

  const renderRouteList = (items) =>
    items
      .map((item) => {
        const href = activeRouter?.resolveHref ? activeRouter.resolveHref(item.route) : item.route;
        const isCurrent = currentPath === item.route;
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
    : (isPt ? 'LABORATÓRIO INTERATIVO' : 'INTERACTIVE LAB');

  const badgeHash = hasRecordedSession ? `#${dna.tokenCode}` : 'OJO · 01—07';

  const badgeMeta = hasRecordedSession
    ? (isPt
        ? `${dna.totalActiveSec}S REGISTRADOS · ${spiresCount} PONTAS`
        : `${dna.totalActiveSec}S RECORDED · ${spiresCount} SPIRES`)
    : (isPt
        ? 'DESIGN ESPACIAL & CRISTAL DE MEMÓRIA'
        : 'SPATIAL DESIGN & MEMORY CRYSTAL');

  const badgeCtaLabel = hasRecordedSession
    ? (isPt ? 'VER MEU CRISTAL ↗' : 'VIEW CRYSTAL ↗')
    : (isPt ? 'INICIAR EXPERIÊNCIA ↗' : 'ENTER EXPERIENCE ↗');

  return `
    <footer class="ojo-site-footer" data-ojo-unified-footer="true">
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
          ${
            isMobileExperienceBypass()
              ? ''
              : `<a href="${expHref}" class="ojo-pill-btn" data-ft-route="/experience">${badgeCtaLabel}</a>`
          }
        </div>
      </div>

      <div class="ojo-ft-grid ojo-ft-grid--4col">
        <div class="ojo-ft-col">
          <span class="ojo-ft-col-title">${isPt ? 'NAVEGAÇÃO' : 'NAVIGATION'}</span>
          <ul class="ojo-ft-list">
            ${renderRouteList(navLinks)}
          </ul>
        </div>

        <div class="ojo-ft-col">
          <span class="ojo-ft-col-title">${isPt ? 'FRENTES & SOLUÇÕES' : 'PRACTICES'}</span>
          <ul class="ojo-ft-list">
            ${renderRouteList(practiceLinks)}
          </ul>
        </div>

        <div class="ojo-ft-col">
          <span class="ojo-ft-col-title">${isPt ? 'CONECTAR' : 'CONNECT'}</span>
          <ul class="ojo-ft-list">
            ${socialsHtml}
          </ul>
        </div>

        <div class="ojo-ft-col">
          <span class="ojo-ft-col-title">${isPt ? 'ESTÚDIOS & LEGAL' : 'STUDIOS & LEGAL'}</span>
          <ul class="ojo-ft-list">
            <li class="ojo-ft-item">Zürich · Switzerland</li>
            <li class="ojo-ft-item">Berlin · Germany</li>
            <li class="ojo-ft-item">São Paulo · Brazil</li>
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

// Substitui automaticamente qualquer rodapé legado (.inst-colophon) em outras páginas institucionais (ex: practiceLandings.js)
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
    viewSlot.querySelectorAll('footer.ojo-site-footer').forEach((ft) => {
      const host = ft.parentElement;
      if (!host) return;
      ft.outerHTML = renderInstitutionalFooterHTML(globalI18n, globalRouter);
      bindInstitutionalFooter(host, globalRouter);
    });
  });
}
installLegacyColophonUpgrader();

/**
 * ROTA: /about (Home Institucional — destino ao pular /experience e entrada padrão no Mobile)
 */
export function renderAboutPage({ container, router, i18n }) {
  const wrap = document.createElement('div');
  wrap.className = 'inst-page inst-page--about';

  function buildContent() {
    const isMobile = isMobileExperienceBypass();
    const capabilities = i18n.t('about.capabilities');
    const methodSteps = i18n.t('about.methodSteps');
    const awards = i18n.t('about.awardsList');

    const capabilitiesHtml = Array.isArray(capabilities)
      ? capabilities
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

    const methodHtml = Array.isArray(methodSteps)
      ? methodSteps
          .map(
            (step) => `
            <article class="inst-method-card">
              <span class="inst-method-phase">${step.phase}</span>
              <h3 class="inst-method-title">${step.title}</h3>
              <p class="inst-method-desc">${step.desc}</p>
            </article>
          `
          )
          .join('')
      : '';

    const awardsHtml = Array.isArray(awards)
      ? awards
          .map(
            (aw) => `
            <li class="inst-award-row">
              <span class="inst-award-year">${aw.year}</span>
              <strong class="inst-award-org">${aw.org}</strong>
              <span class="inst-award-cat">${aw.detail}</span>
            </li>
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
      <!-- ABERTURA / MANIFESTO -->
      <div class="inst-hero inst-hero--wide">
        <span class="ds-eyebrow">${i18n.t('about.eyebrow')}</span>
        <h1 class="ds-display-xl inst-title">${i18n.t('about.title')}</h1>
        <p class="ds-body-editorial inst-lead">${i18n.t('about.lead')}</p>
        ${heroSubActionHtml}
      </div>

      <!-- 01 · NOSSO CONCEITO -->
      <section class="inst-grid-2col">
        <div class="inst-block">
          <span class="ds-body-mono inst-kicker">${i18n.t('about.conceptKicker')}</span>
          <h2 class="inst-section-heading">${i18n.t('about.conceptHeadline')}</h2>
        </div>
        <div class="inst-block inst-editorial-stack">
          <p class="ds-body-editorial">${i18n.t('about.conceptBody1')}</p>
          <p class="ds-body-editorial">${i18n.t('about.conceptBody2')}</p>
        </div>
      </section>

      <!-- 02 · O QUE FAZEMOS -->
      <section class="inst-clients-section">
        <div class="inst-section-header">
          <span class="ds-body-mono inst-kicker">${i18n.t('about.whatWeDoKicker')}</span>
          <h2 class="inst-section-heading">${i18n.t('about.whatWeDoHeadline')}</h2>
        </div>
        <div class="inst-capabilities-grid">
          ${capabilitiesHtml}
        </div>
      </section>

      <!-- 03 · MÉTODO DE TRABALHO -->
      <section class="inst-clients-section">
        <div class="inst-section-header">
          <span class="ds-body-mono inst-kicker">${i18n.t('about.methodKicker')}</span>
          <h2 class="inst-section-heading">${i18n.t('about.methodHeadline')}</h2>
        </div>
        <div class="inst-method-grid">
          ${methodHtml}
        </div>
      </section>

      <!-- 04 · PRÊMIOS & RECONHECIMENTO -->
      <section class="inst-grid-2col">
        <div class="inst-block">
          <span class="ds-body-mono inst-kicker">${i18n.t('about.awardsKicker')}</span>
          <h2 class="inst-section-heading">${i18n.t('about.awardsHeadline')}</h2>
          <p class="ds-body-editorial" style="margin-top:12px;">${i18n.t('about.recognitionBody')}</p>
        </div>
        <div class="inst-block">
          <ul class="inst-awards-list">${awardsHtml}</ul>
        </div>
      </section>

      <!-- CLIENTES SELECIONADOS (LOGOS OFICIAIS) -->
      <section class="inst-block inst-clients-section">
        <span class="ds-body-mono inst-kicker">${i18n.t('about.clientsTitle')}</span>
        <div class="inst-clients-grid">
          ${renderClientCellsHTML(OJO_STUDIO_INFO.selectedClients)}
        </div>
      </section>

      <!-- TRANSIÇÃO PARA PORTFÓLIO OU CONTATO -->
      <div class="inst-bottom-ctas" id="aboutBottomCtas"></div>

      ${renderInstitutionalFooterHTML(i18n, router)}
    `;

    const expBtn = wrap.querySelector('#btnAboutLaunchExp');
    if (expBtn) {
      expBtn.addEventListener('pointerenter', () => playSliderHoverSound());
      expBtn.addEventListener('click', () => router.navigate('/experience'));
    }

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

    bindInstitutionalFooter(wrap, router);
  }

  buildContent();
  container.appendChild(wrap);
  const offLang = i18n.onChange(buildContent);
  return () => offLang();
}

/**
 * ROTA: /contact (Formulário Simples + hello@ojo-studio.com + 3 Localidades + Redes)
 */
export function renderContactPage({ container, router, i18n }) {
  const wrap = document.createElement('div');
  wrap.className = 'inst-page inst-page--contact';

  const draft = { name: '', email: '', message: '' };

  function buildContent() {
    const locations = i18n.t('contact.locations');
    const locationsHtml = Array.isArray(locations)
      ? locations
          .map(
            (loc) => `
            <li class="inst-location-item">
              <div class="inst-location-city-row">
                <strong class="inst-location-city">${loc.city}</strong>
                <span class="inst-location-country">${loc.country}</span>
              </div>
              <span class="inst-location-role">${loc.role}</span>
            </li>
          `
          )
          .join('')
      : '';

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
        <!-- COLUNA ESQUERDA: FORMULÁRIO SIMPLES -->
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
            <span class="ds-field__label">${i18n.t('contact.messageLabel')}</span>
            <textarea name="message" class="ds-textarea" rows="5" required></textarea>
          </label>

          <div class="inst-form-actions" id="contactSubmitSlot"></div>
          <p class="ds-body-mono inst-form-feedback" id="contactFeedback" hidden></p>
        </form>

        <!-- COLUNA DIREITA: E-MAIL DIRETO, 3 LOCALIDADES E REDES -->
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
            <ul class="inst-locations-list">
              ${locationsHtml}
            </ul>
          </div>

          <div class="inst-info-group">
            <span class="ds-body-mono inst-kicker">${i18n.t('contact.socialsLabel')}</span>
            <div class="inst-socials-row">
              ${socialPillsHtml}
            </div>
          </div>
        </div>
      </div>

      <div class="inst-bottom-ctas" id="contactBottomCtas"></div>

      ${renderInstitutionalFooterHTML(i18n, router)}
    `;

    const form = wrap.querySelector('#ojoContactForm');
    const inpName = form.elements.namedItem('name');
    const inpEmail = form.elements.namedItem('email');
    const inpMsg = form.elements.namedItem('message');
    const feedback = wrap.querySelector('#contactFeedback');

    inpName.value = draft.name;
    inpEmail.value = draft.email;
    inpMsg.value = draft.message;

    form.addEventListener('input', () => {
      draft.name = inpName.value;
      draft.email = inpEmail.value;
      draft.message = inpMsg.value;
    });

    const submitBtn = createCircleCTA({ label: i18n.t('contact.sendCta') });
    submitBtn.type = 'submit';
    wrap.querySelector('#contactSubmitSlot').appendChild(submitBtn);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const senderName = inpName.value.trim();
      const senderEmail = inpEmail.value.trim();
      const senderMsg = inpMsg.value.trim();
      if (!senderName || !senderEmail || !senderMsg) return;

      if (OJO_STUDIO_INFO.formEndpoint) {
        try {
          await fetch(OJO_STUDIO_INFO.formEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ name: senderName, email: senderEmail, message: senderMsg }),
          });
        } catch (err) {
          console.warn('[OJO Contact] Erro no endpoint, acionando fallback mailto:', err);
        }
      } else {
        const subject = encodeURIComponent(`OJO Studio · ${senderName}`);
        const body = encodeURIComponent(`${senderMsg}\n\n—\n${senderName}\n${senderEmail}`);
        window.location.href = `mailto:${OJO_STUDIO_INFO.email}?subject=${subject}&body=${body}`;
      }

      feedback.hidden = false;
      feedback.textContent = i18n.t('contact.sentFeedback');
      draft.name = '';
      draft.email = '';
      draft.message = '';
      form.reset();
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

    const bottomCtas = wrap.querySelector('#contactBottomCtas');
    bottomCtas?.append(
      createCircleCTA({
        label: i18n.t('about.workCta'),
        onClick: () => router.navigate('/work'),
      }),
      createCircleCTA({
        label: i18n.t('welcome.aboutCta'),
        onClick: () => router.navigate('/about'),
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
 * ROTA: /impressum (Acessível discretamente apenas pelos rodapés do site)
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
        label: i18n.locale === 'pt-BR' ? 'Direção' : 'Direction',
        sub: '§ 5 DDG',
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
      <!-- ABERTURA / MANIFESTO ZERO-DADOS -->
      <div class="inst-hero inst-hero--wide">
        <span class="ds-eyebrow">${i18n.t('legal.eyebrow')}</span>
        <h1 class="ds-display-xl inst-title">${i18n.t('legal.title')}</h1>
        <p class="ds-body-editorial inst-lead">${i18n.t('legal.lead')}</p>
      </div>

      <!-- 01 · IMPRESSUM & IDENTIFICAÇÃO LEGAL -->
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

      <!-- 02 · ARQUITETURA ZERO-DADOS & PRIVACIDADE -->
      <section class="inst-clients-section">
        <div class="inst-section-header">
          <span class="ds-body-mono inst-kicker">${i18n.t('legal.privacyKicker')}</span>
          <h2 class="inst-section-heading">${i18n.t('legal.privacyHeadline')}</h2>
        </div>
        <div class="inst-capabilities-grid">
          ${pillarsHtml}
        </div>
      </section>

      <!-- 03 · PROPRIEDADE INTELECTUAL & DIREITOS AUTORAIS -->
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
import { createCircleCTA } from '../design-system/components.js';
import { playSliderHoverSound, playSliderClickSound } from '../ui/uiAudio.js';
import {
  OJO_STUDIO_INFO,
  OJO_PRACTICE_LINKS,
  renderClientCellsHTML,
  renderInstitutionalFooterHTML,
  bindInstitutionalFooter,
} from './institutionalPages.js';
import { EXPERIENTIAL_LP_DATA } from './LPs/experientialLP.js';
import { CGI_LP_DATA } from './LPs/cgiLP.js';
import { WEBSITES_LP_DATA } from './LPs/websitesLP.js';
import { BRANDING_LP_DATA } from './LPs/brandingLP.js';

function getLang(i18n) {
  const raw = String(i18n?.locale || i18n?.current || 'pt-BR').toLowerCase();
  return raw.startsWith('pt') ? 'pt-BR' : 'en';
}

function injectPracticeLPStyles() {
  if (typeof document === 'undefined' || document.getElementById('ojo-lp-styles')) return;
  const st = document.createElement('style');
  st.id = 'ojo-lp-styles';
  st.textContent = `
    .inst-capabilities-grid--3col {
      grid-template-columns: repeat(3, 1fr);
    }

    .inst-method-grid--3col {
      grid-template-columns: repeat(3, 1fr);
    }

    .services-hub-grid {
      width: 100%;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 1px;
      background: var(--ds-border-subtle);
      border: 1px solid var(--ds-border-subtle);
    }

    .services-hub-card {
      background: var(--ds-bg-page);
      padding: clamp(28px, calc(2.8 * var(--u)), 48px);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 28px;
      text-decoration: none;
      color: var(--ds-text-primary);
      transition: background-color 0.32s ease;
    }

    .services-hub-card:hover {
      background: rgba(255, 255, 255, 0.028);
    }

    .services-hub-top {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .services-hub-num {
      font-family: var(--ds-font-mono);
      font-size: 10px;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: var(--ds-accent-primary);
    }

    .services-hub-title {
      margin: 0;
      font-family: var(--ds-font-display);
      font-weight: 400;
      font-size: clamp(24px, calc(1.9 * var(--u)), 34px);
      line-height: 1.15;
      color: var(--ds-text-primary);
    }

    .services-hub-desc {
      margin: 4px 0 0;
      font-size: 15px;
      line-height: 1.65;
      color: var(--ds-text-muted);
    }

    .services-hub-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 6px;
    }

    .services-hub-tag {
      padding: 4px 10px;
      border-radius: 999px;
      border: 1px solid rgba(243, 240, 234, 0.14);
      font-family: var(--ds-font-mono);
      font-size: 9px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: rgba(243, 240, 234, 0.72);
    }

    .services-hub-cta {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-family: var(--ds-font-mono);
      font-size: 10px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: var(--ds-text-primary);
      transition: color 0.24s ease, transform 0.28s ease;
    }

    .services-hub-card:hover .services-hub-cta {
      color: var(--ds-accent-primary);
      transform: translateX(5px);
    }

    .lp-cases-grid {
      width: 100%;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1px;
      background: var(--ds-border-subtle);
      border: 1px solid var(--ds-border-subtle);
    }

    .lp-case-card {
      background: var(--ds-bg-page);
      padding: clamp(24px, calc(2.2 * var(--u)), 38px);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 24px;
      text-decoration: none;
      color: var(--ds-text-primary);
      transition: background-color 0.3s ease;
    }

    .lp-case-card:hover {
      background: rgba(255, 255, 255, 0.025);
    }

    .lp-case-meta {
      display: block;
      font-family: var(--ds-font-mono);
      font-size: 9.5px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: var(--ds-accent-primary);
      margin-bottom: 12px;
    }

    .lp-case-title {
      margin: 0 0 10px;
      font-family: var(--ds-font-display);
      font-weight: 400;
      font-size: clamp(20px, calc(1.4 * var(--u)), 26px);
      line-height: 1.2;
      color: var(--ds-text-primary);
    }

    .lp-case-desc {
      margin: 0;
      font-size: 14px;
      line-height: 1.62;
      color: var(--ds-text-muted);
    }

    .lp-case-cta {
      font-family: var(--ds-font-mono);
      font-size: 9.5px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: rgba(243, 240, 234, 0.78);
      transition: color 0.22s ease, transform 0.25s ease;
    }

    .lp-case-card:hover .lp-case-cta {
      color: #ffffff;
      transform: translateX(4px);
    }

    .lp-timeline-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 4px;
    }

    .lp-timeline-pill {
      height: 32px;
      padding: 0 14px;
      border-radius: 999px;
      border: 1px solid var(--ds-border-subtle);
      background: transparent;
      color: var(--ds-text-muted);
      font-family: var(--ds-font-mono);
      font-size: 9.5px;
      letter-spacing: 0.12em;
      transition: all 0.22s ease;
    }

    .lp-timeline-pill:hover {
      border-color: rgba(243, 240, 234, 0.45);
      color: var(--ds-text-primary);
    }

    .lp-timeline-pill.is-selected {
      background: #f3f0ea;
      border-color: #f3f0ea;
      color: #0b0d12;
    }

    .lp-other-grid {
      width: 100%;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1px;
      background: var(--ds-border-subtle);
      border: 1px solid var(--ds-border-subtle);
    }

    .lp-other-card {
      background: var(--ds-bg-page);
      padding: clamp(20px, calc(1.8 * var(--u)), 30px);
      display: flex;
      flex-direction: column;
      gap: 10px;
      text-decoration: none;
      transition: background-color 0.28s ease;
    }

    .lp-other-card:hover {
      background: rgba(255, 255, 255, 0.025);
    }

    .lp-other-num {
      font-family: var(--ds-font-mono);
      font-size: 9.5px;
      letter-spacing: 0.2em;
      color: var(--ds-accent-primary);
    }

    .lp-other-title {
      font-family: var(--ds-font-display);
      font-size: clamp(17px, calc(1.18 * var(--u)), 21px);
      color: var(--ds-text-primary);
      transition: transform 0.25s ease;
    }

    .lp-other-card:hover .lp-other-title {
      transform: translateX(4px);
    }

    @media (max-width: 960px) {
      .inst-capabilities-grid--3col,
      .inst-method-grid--3col,
      .lp-cases-grid,
      .lp-other-grid,
      .services-hub-grid {
        grid-template-columns: 1fr;
      }
    }
  `;
  document.head.appendChild(st);
}

const SERVICES_HUB_COPY = {
  'pt-BR': {
    docTitle: 'OJO STUDIO — Serviços & Frentes de Atuação',
    eyebrow: 'SERVIÇOS · O QUE CRIAMOS',
    title: 'Quatro frentes especializadas. Uma mesma direção criativa.',
    lead: 'Escolha a frente mais alinhada ao momento da sua marca ou produto para ver entregáveis concretos, referências e solicitar uma proposta sob medida.',
    gridKicker: 'ESCOLHA UMA FRENTE PARA EXPLORAR',
    cards: [
      {
        num: 'FRENTE 01',
        title: 'Experiências Imersivas & Cross-Media',
        desc: 'Instalações interativas, jornadas WebGL/3D em tempo real, visão computacional e ativações em AR/XR para lançamentos, feiras e flagship stores.',
        tags: ['Instalações Interativas', 'WebGL 3D', 'AR / XR', 'Ativações Phygital'],
        cta: 'EXPLORAR EXPERIÊNCIAS →',
        route: '/experiential',
      },
      {
        num: 'FRENTE 02',
        title: 'CGI, IA & Mídias Mistas',
        desc: 'Filmes de lançamento, animação 3D hiper-realista de produto, IA generativa controlada e obras em mídias mistas com estética memorável.',
        tags: ['Filmes Hero CGI', 'IA Generativa', 'Mídias Mistas', 'Key Visuals'],
        cta: 'EXPLORAR CGI & MÍDIAS MISTAS →',
        route: '/cgi',
      },
      {
        num: 'FRENTE 03',
        title: 'Websites & Landing Pages',
        desc: 'Websites institucionais flagship, landing pages de campanha orientadas à conversão, showcases interativos e configuradores 3D no navegador.',
        tags: ['Sites Flagship', 'Landing Pages', 'Configuradores 3D', 'Design Systems'],
        cta: 'EXPLORAR WEBSITES & LPS →',
        route: '/digital-products',
      },
      {
        num: 'FRENTE 04',
        title: 'Living Branding & Estratégia',
        desc: 'Consultoria, posicionamento e sistemas de identidade visual dinâmicos, reativos e procedurais construídos nativamente para o digital.',
        tags: ['Estratégia & Naming', 'Identidade Dinâmica', 'Motion Branding', 'Brandbook Vivo'],
        cta: 'EXPLORAR LIVING BRANDING →',
        route: '/branding',
      },
    ],
    directCta: 'NÃO SABE QUAL ESCOLHER? FALE CONOSCO',
    workCta: 'VER PORTFÓLIO',
  },
  en: {
    docTitle: 'OJO STUDIO — Services & Practices',
    eyebrow: 'SERVICES · WHAT WE BUILD',
    title: 'Four specialized practices. One unified creative direction.',
    lead: 'Select the practice closest to your brand or product challenge to explore tangible deliverables, relevant case studies, and direct project scoping.',
    gridKicker: 'CHOOSE A PRACTICE TO EXPLORE',
    cards: [
      {
        num: 'PRACTICE 01',
        title: 'Immersive & Cross-Media Experiences',
        desc: 'Interactive installations, real-time WebGL/3D journeys, computer vision, and AR/XR activations for launches, trade shows, and flagship stores.',
        tags: ['Interactive Installations', 'WebGL 3D', 'AR / XR', 'Phygital Retail'],
        cta: 'EXPLORE EXPERIENTIAL →',
        route: '/experiential',
      },
      {
        num: 'PRACTICE 02',
        title: 'CGI, AI & Mixed Media',
        desc: 'Launch films, photorealistic 3D product animation, controlled generative AI workflows, and mixed-media works crafted for lasting impact.',
        tags: ['Full-CGI Films', 'Generative AI', 'Mixed Media', 'Key Visuals'],
        cta: 'EXPLORE CGI & MIXED MEDIA →',
        route: '/cgi',
      },
      {
        num: 'PRACTICE 03',
        title: 'Websites & Landing Pages',
        desc: 'Flagship corporate websites, conversion-driven campaign landing pages, interactive product showcases, and browser-based 3D configurators.',
        tags: ['Flagship Websites', 'Campaign LPs', '3D Configurators', 'Design Systems'],
        cta: 'EXPLORE WEBSITES & LPS →',
        route: '/digital-products',
      },
      {
        num: 'PRACTICE 04',
        title: 'Living Branding & Strategy',
        desc: 'Brand strategy, positioning, and dynamic, reactive, procedural visual identity systems built natively for screens, motion, and space.',
        tags: ['Strategy & Naming', 'Dynamic Identity', 'Motion Branding', 'Living Brandbook'],
        cta: 'EXPLORE LIVING BRANDING →',
        route: '/branding',
      },
    ],
    directCta: 'NOT SURE WHERE TO START? CONTACT US',
    workCta: 'VIEW PORTFOLIO',
  },
};

export function renderServicesPage({ container, router, i18n }) {
  injectPracticeLPStyles();

  const wrap = document.createElement('div');
  wrap.className = 'inst-page inst-page--services';

  function buildContent() {
    const lang = getLang(i18n);
    const copy = SERVICES_HUB_COPY[lang];
    document.title = copy.docTitle;

    const cardsHtml = copy.cards
      .map(
        (card) => `
          <a href="${router.resolveHref(card.route)}" class="services-hub-card" data-srv-route="${card.route}">
            <div class="services-hub-top">
              <span class="services-hub-num">${card.num}</span>
              <h2 class="services-hub-title">${card.title}</h2>
              <p class="services-hub-desc">${card.desc}</p>
              <div class="services-hub-tags">
                ${card.tags.map((t) => `<span class="services-hub-tag">${t}</span>`).join('')}
              </div>
            </div>
            <span class="services-hub-cta">${card.cta}</span>
          </a>
        `
      )
      .join('');

    wrap.innerHTML = `
      <div class="inst-hero inst-hero--wide">
        <span class="ds-eyebrow">${copy.eyebrow}</span>
        <h1 class="ds-display-xl inst-title">${copy.title}</h1>
        <p class="ds-body-editorial inst-lead">${copy.lead}</p>
      </div>

      <section class="inst-clients-section">
        <span class="ds-body-mono inst-kicker" style="display:block;">${copy.gridKicker}</span>
        <div class="services-hub-grid">
          ${cardsHtml}
        </div>
      </section>

      <div class="inst-bottom-ctas" id="servicesBottomCtas"></div>

      ${renderInstitutionalFooterHTML(i18n, router)}
    `;

    wrap.querySelectorAll('[data-srv-route]').forEach((card) => {
      card.addEventListener('pointerenter', () => playSliderHoverSound());
      card.addEventListener('click', (e) => {
        e.preventDefault();
        playSliderClickSound();
        router.navigate(card.dataset.srvRoute);
      });
    });

    const bottomCtas = wrap.querySelector('#servicesBottomCtas');
    bottomCtas?.append(
      createCircleCTA({
        label: copy.directCta,
        onClick: () => router.navigate('/contact'),
      }),
      createCircleCTA({
        label: copy.workCta,
        onClick: () => router.navigate('/work'),
      })
    );

    bindInstitutionalFooter(wrap, router);
  }

  buildContent();
  container.appendChild(wrap);
  const offLang = i18n.onChange(buildContent);
  return () => offLang();
}

const LP_SHARED = {
  'pt-BR': {
    whyKicker: '01 · POR QUE A OJO',
    deliverablesKicker: '02 · ENTREGÁVEIS CONCRETOS',
    deliverablesHeadline: 'Produtos palpáveis, escopo claro e direção sênior do início ao fim.',
    casesKicker: '03 · PROJETOS & CREDENCIAIS NA ÁREA',
    casesHeadline: 'Recortes do nosso repertório aplicado a grandes marcas.',
    processKicker: '04 · MÉTODO DE EXECUÇÃO',
    processHeadline: 'Agilidade de estúdio independente com rigor de entrega global.',
    processSteps: [
      {
        phase: 'FASE 01',
        title: 'Diagnóstico & Direção',
        desc: 'Alinhamento direto de objetivos de negócio, prazos de campanha, referências e arquitetura técnica.',
      },
      {
        phase: 'FASE 02',
        title: 'Protótipo & Lookdev Vivo',
        desc: 'Validação visual e interativa nas primeiras semanas para eliminar ruídos e aprovar com segurança.',
      },
      {
        phase: 'FASE 03',
        title: 'Craft & Lançamento',
        desc: 'Produção proprietária, otimização de performance e acompanhamento técnico até a entrada no ar.',
      },
    ],
    clientsKicker: 'MARCAS ATENDIDAS PELO ESTÚDIO',
    formKicker: '05 · BRIEFING DIRETO',
    companyLabel: 'EMPRESA / MARCA',
    timelineLabel: 'HORIZONTE DO PROJETO',
    timelines: ['Urgente (< 4 semanas)', '1 a 3 meses', 'Próximo trimestre', 'A definir'],
    submitCta: 'SOLICITAR PROPOSTA',
    otherKicker: 'OUTRAS FRENTES DE ATUAÇÃO DA OJO',
  },
  en: {
    whyKicker: '01 · WHY OJO STUDIO',
    deliverablesKicker: '02 · TANGIBLE DELIVERABLES',
    deliverablesHeadline: 'Concrete products, clear scope, and senior direction end-to-end.',
    casesKicker: '03 · RELATED WORK & CREDENTIALS',
    casesHeadline: 'Selected applications of our craft across global brands.',
    processKicker: '04 · EXECUTION METHOD',
    processHeadline: 'Independent studio speed with global production rigor.',
    processSteps: [
      {
        phase: 'PHASE 01',
        title: 'Discovery & Direction',
        desc: 'Direct alignment on commercial goals, campaign deadlines, visual territory, and technical architecture.',
      },
      {
        phase: 'PHASE 02',
        title: 'Live Prototype & Lookdev',
        desc: 'Early visual and functional validation so stakeholders approve tangible progress without guesswork.',
      },
      {
        phase: 'PHASE 03',
        title: 'Craft & Launch',
        desc: 'Proprietary production, performance tuning, and hands-on senior support through launch.',
      },
    ],
    clientsKicker: 'SELECTED BRANDS SERVED BY THE STUDIO',
    formKicker: '05 · PROJECT BRIEFING',
    companyLabel: 'COMPANY / BRAND',
    timelineLabel: 'PROJECT TIMELINE',
    timelines: ['Urgent (< 4 weeks)', '1 to 3 months', 'Next quarter', 'To be defined'],
    submitCta: 'REQUEST A PROPOSAL',
    otherKicker: 'EXPLORE OTHER OJO PRACTICES',
  },
};

const PRACTICE_PAGES = {
  experiential: EXPERIENTIAL_LP_DATA,
  cgi: CGI_LP_DATA,
  digital: WEBSITES_LP_DATA,
  websites: WEBSITES_LP_DATA,
  branding: BRANDING_LP_DATA,
};

export function renderPracticeLandingPage({ container, router, i18n, practiceKey = 'experiential' }) {
  injectPracticeLPStyles();

  const resolvedKey = PRACTICE_PAGES[practiceKey] ? practiceKey : 'experiential';
  const pageSpec = PRACTICE_PAGES[resolvedKey];
  const canonicalKey = pageSpec.key || resolvedKey;

  const wrap = document.createElement('div');
  wrap.className = `inst-page inst-page--lp inst-page--lp-${canonicalKey}`;

  const draft = {
    name: '',
    email: '',
    company: '',
    timelineIdx: 1,
    message: '',
  };

  function buildContent() {
    const lang = getLang(i18n);
    const shared = LP_SHARED[lang];
    const copy = pageSpec[lang];
    document.title = copy.docTitle;

    const whyHtml = copy.whyCards
      .map(
        (c) => `
          <article class="inst-cap-card">
            <span class="inst-cap-num">${c.num}</span>
            <h3 class="inst-cap-title">${c.title}</h3>
            <p class="inst-cap-desc">${c.desc}</p>
          </article>
        `
      )
      .join('');

    const deliverablesHtml = copy.deliverables
      .map(
        (d) => `
          <article class="inst-cap-card">
            <span class="inst-cap-num">${d.num}</span>
            <h3 class="inst-cap-title">${d.title}</h3>
            <p class="inst-cap-desc">${d.desc}</p>
          </article>
        `
      )
      .join('');

    const casesHtml = copy.cases
      .map(
        (cs) => `
          <a href="${router.resolveHref(cs.route)}" class="lp-case-card" data-lp-route="${cs.route}">
            <div>
              <span class="lp-case-meta">${cs.meta}</span>
              <h3 class="lp-case-title">${cs.title}</h3>
              <p class="lp-case-desc">${cs.desc}</p>
            </div>
            <span class="lp-case-cta">${cs.cta}</span>
          </a>
        `
      )
      .join('');

    const processHtml = shared.processSteps
      .map(
        (st) => `
          <article class="inst-method-card">
            <span class="inst-method-phase">${st.phase}</span>
            <h3 class="inst-method-title">${st.title}</h3>
            <p class="inst-method-desc">${st.desc}</p>
          </article>
        `
      )
      .join('');

    const timelinePillsHtml = shared.timelines
      .map(
        (lbl, idx) => `
          <button
            type="button"
            class="lp-timeline-pill ${idx === draft.timelineIdx ? 'is-selected' : ''}"
            data-timeline-idx="${idx}"
          >${lbl}</button>
        `
      )
      .join('');

    const otherPracticesHtml = OJO_PRACTICE_LINKS.filter((p) => p.key !== canonicalKey)
      .map(
        (p) => `
          <a href="${router.resolveHref(p.route)}" class="lp-other-card" data-lp-route="${p.route}">
            <span class="lp-other-num">${p.num}</span>
            <span class="lp-other-title">${p.label[lang]} →</span>
          </a>
        `
      )
      .join('');

    wrap.innerHTML = `
      <div class="inst-hero inst-hero--wide">
        <span class="ds-eyebrow">${copy.eyebrow}</span>
        <h1 class="ds-display-xl inst-title">${copy.title}</h1>
        <p class="ds-body-editorial inst-lead">${copy.lead}</p>
        <div class="inst-hero-actions" id="lpHeroActions"></div>
      </div>

      <section class="inst-clients-section">
        <div class="inst-section-header">
          <span class="ds-body-mono inst-kicker">${shared.whyKicker}</span>
          <h2 class="inst-section-heading">${copy.whyHeadline}</h2>
        </div>
        <div class="inst-capabilities-grid inst-capabilities-grid--3col">
          ${whyHtml}
        </div>
      </section>

      <section class="inst-clients-section">
        <div class="inst-section-header">
          <span class="ds-body-mono inst-kicker">${shared.deliverablesKicker}</span>
          <h2 class="inst-section-heading">${shared.deliverablesHeadline}</h2>
        </div>
        <div class="inst-capabilities-grid">
          ${deliverablesHtml}
        </div>
      </section>

      <section class="inst-clients-section">
        <div class="inst-section-header">
          <span class="ds-body-mono inst-kicker">${shared.casesKicker}</span>
          <h2 class="inst-section-heading">${shared.casesHeadline}</h2>
        </div>
        <div class="lp-cases-grid">
          ${casesHtml}
        </div>
        <div style="margin-top: clamp(28px, calc(2.6 * var(--u)), 44px); width: 100%;">
          <span class="ds-body-mono inst-kicker" style="display:block;">${shared.clientsKicker}</span>
          <div class="inst-clients-grid">
            ${renderClientCellsHTML(OJO_STUDIO_INFO.selectedClients)}
          </div>
        </div>
      </section>

      <section class="inst-clients-section">
        <div class="inst-section-header">
          <span class="ds-body-mono inst-kicker">${shared.processKicker}</span>
          <h2 class="inst-section-heading">${shared.processHeadline}</h2>
        </div>
        <div class="inst-method-grid inst-method-grid--3col">
          ${processHtml}
        </div>
      </section>

      <section class="inst-grid-2col inst-contact-layout" id="lpBriefingSection">
        <div class="inst-block">
          <span class="ds-body-mono inst-kicker">${shared.formKicker}</span>
          <h2 class="inst-section-heading">${copy.formHeadline}</h2>
          <p class="ds-body-editorial" style="margin-top:16px;">${copy.formLead}</p>

          <div class="inst-info-group" style="margin-top:32px;">
            <span class="ds-body-mono inst-kicker">${i18n.t('contact.directLabel')}</span>
            <a href="mailto:${OJO_STUDIO_INFO.email}" class="inst-direct-mail">
              ${OJO_STUDIO_INFO.email} ↗
            </a>
          </div>
        </div>

        <form class="ds-form inst-contact-form" id="ojoLpForm">
          <label class="ds-field">
            <span class="ds-field__label">${i18n.t('contact.nameLabel')}</span>
            <input type="text" name="name" class="ds-input" required autocomplete="name" />
          </label>

          <label class="ds-field">
            <span class="ds-field__label">${i18n.t('contact.emailLabel')}</span>
            <input type="email" name="email" class="ds-input" required autocomplete="email" />
          </label>

          <label class="ds-field">
            <span class="ds-field__label">${shared.companyLabel}</span>
            <input type="text" name="company" class="ds-input" autocomplete="organization" />
          </label>

          <div class="ds-field">
            <span class="ds-field__label">${shared.timelineLabel}</span>
            <div class="lp-timeline-pills" id="lpTimelineGroup">
              ${timelinePillsHtml}
            </div>
          </div>

          <label class="ds-field">
            <span class="ds-field__label">${i18n.t('contact.messageLabel')}</span>
            <textarea name="message" class="ds-textarea" rows="4" required></textarea>
          </label>

          <div class="inst-form-actions" id="lpSubmitSlot"></div>
          <p class="ds-body-mono inst-form-feedback" id="lpFormFeedback" hidden></p>
        </form>
      </section>

      <section class="inst-clients-section">
        <span class="ds-body-mono inst-kicker" style="display:block;">${shared.otherKicker}</span>
        <div class="lp-other-grid">
          ${otherPracticesHtml}
        </div>
      </section>

      ${renderInstitutionalFooterHTML(i18n, router, { activePractice: canonicalKey })}
    `;

    const heroActions = wrap.querySelector('#lpHeroActions');
    const primaryHeroBtn = createCircleCTA({
      label: copy.primaryCta,
      onClick: () => {
        wrap.querySelector('#lpBriefingSection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
    });
    primaryHeroBtn.addEventListener('pointerenter', () => playSliderHoverSound());

    const secondaryHeroBtn = document.createElement('a');
    secondaryHeroBtn.href = router.resolveHref(copy.secondaryRoute);
    secondaryHeroBtn.className = 'ds-btn-pill';
    secondaryHeroBtn.textContent = `${copy.secondaryCta} ↗`;
    secondaryHeroBtn.addEventListener('pointerenter', () => playSliderHoverSound());
    secondaryHeroBtn.addEventListener('click', (e) => {
      e.preventDefault();
      playSliderClickSound();
      router.navigate(copy.secondaryRoute);
    });
    heroActions.append(primaryHeroBtn, secondaryHeroBtn);

    wrap.querySelectorAll('[data-lp-route]').forEach((el) => {
      el.addEventListener('pointerenter', () => playSliderHoverSound());
      el.addEventListener('click', (e) => {
        e.preventDefault();
        playSliderClickSound();
        router.navigate(el.dataset.lpRoute);
      });
    });

    const timelineBtns = Array.from(wrap.querySelectorAll('[data-timeline-idx]'));
    timelineBtns.forEach((btn) => {
      btn.addEventListener('pointerenter', () => playSliderHoverSound());
      btn.addEventListener('click', () => {
        playSliderClickSound();
        draft.timelineIdx = Number(btn.dataset.timelineIdx);
        timelineBtns.forEach((b, i) => b.classList.toggle('is-selected', i === draft.timelineIdx));
      });
    });

    const form = wrap.querySelector('#ojoLpForm');
    const inpName = form.elements.namedItem('name');
    const inpEmail = form.elements.namedItem('email');
    const inpCompany = form.elements.namedItem('company');
    const inpMsg = form.elements.namedItem('message');
    const feedback = wrap.querySelector('#lpFormFeedback');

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

    const submitBtn = createCircleCTA({ label: shared.submitCta });
    submitBtn.type = 'submit';
    wrap.querySelector('#lpSubmitSlot').appendChild(submitBtn);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const senderName = inpName.value.trim();
      const senderEmail = inpEmail.value.trim();
      const senderCompany = inpCompany.value.trim();
      const senderMsg = inpMsg.value.trim();
      if (!senderName || !senderEmail || !senderMsg) return;

      const selectedTimeline = shared.timelines[draft.timelineIdx] || '';

      if (OJO_STUDIO_INFO.formEndpoint) {
        try {
          await fetch(OJO_STUDIO_INFO.formEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
              practice: pageSpec.subjectTag,
              name: senderName,
              email: senderEmail,
              company: senderCompany,
              timeline: selectedTimeline,
              message: senderMsg,
            }),
          });
        } catch (err) {
          console.warn('[OJO LP] Erro no endpoint, acionando fallback mailto:', err);
        }
      } else {
        const companyPart = senderCompany ? ` · ${senderCompany}` : '';
        const subject = encodeURIComponent(`[${pageSpec.subjectTag}] OJO Studio${companyPart} — ${senderName}`);
        const body = encodeURIComponent(
          `${senderMsg}\n\n—\n${senderName}${companyPart}\n${senderEmail}\n${shared.timelineLabel}: ${selectedTimeline}`
        );
        window.location.href = `mailto:${OJO_STUDIO_INFO.email}?subject=${subject}&body=${body}`;
      }

      feedback.hidden = false;
      feedback.textContent = i18n.t('contact.sentFeedback');
      draft.name = '';
      draft.email = '';
      draft.company = '';
      draft.message = '';
      form.reset();
    });

    bindInstitutionalFooter(wrap, router);
  }

  buildContent();
  container.appendChild(wrap);
  const offLang = i18n.onChange(buildContent);
  return () => offLang();
}

export const renderExperientialLP = (opts) =>
  renderPracticeLandingPage({ ...opts, practiceKey: 'experiential' });

export const renderCgiLP = (opts) =>
  renderPracticeLandingPage({ ...opts, practiceKey: 'cgi' });

export const renderWebsitesLP = (opts) =>
  renderPracticeLandingPage({ ...opts, practiceKey: 'digital' });

export const renderBrandingLP = (opts) =>
  renderPracticeLandingPage({ ...opts, practiceKey: 'branding' });
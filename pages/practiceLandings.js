import { createCircleCTA } from '../design-system/components.js';
import { playSliderHoverSound, playSliderClickSound } from '../ui/uiAudio.js';
import {
  OJO_STUDIO_INFO,
  OJO_PRACTICE_LINKS,
  revealStudioClients,
  renderInstitutionalFooterHTML,
  bindInstitutionalFooter,
} from './institutionalPages.js';
import { EXPERIENTIAL_LP_DATA } from './LPs/experientialLP.js';
import { CGI_LP_DATA } from './LPs/cgiLP.js';
import { WEBSITES_LP_DATA } from './LPs/websitesLP.js';
import { BRANDING_LP_DATA } from './LPs/brandingLP.js';

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function getLang(i18n) {
  const raw = String(i18n?.locale || i18n?.current || i18n?.lang || 'pt-BR').toLowerCase();
  return raw.startsWith('pt') ? 'pt-BR' : 'en';
}

function injectPracticeLPStyles() {
  const existing = typeof document !== 'undefined' && document.getElementById('ojo-lp-styles');
  if (existing) existing.remove();
  if (typeof document === 'undefined') return;
  const st = document.createElement('style');
  st.id = 'ojo-lp-styles';
  st.textContent = `
    .inst-page--lp {
      padding-top: 0 !important;
      transform-style: flat !important;
    }

    .inst-capabilities-grid--3col {
      grid-template-columns: repeat(3, 1fr);
    }

    /* Abertura idêntica ao /about: grid 80u com título à esquerda + Avenir à direita + Card expansível 72u -> 78u */
    .lp-opening-track {
      position: relative;
      width: 100vw;
      margin-left: calc(50% - 50vw);
      height: 210svh;
      z-index: 4;
    }

    .lp-opening-stage {
      position: relative;
      width: 100%;
      height: 100svh;
      overflow: hidden;
      will-change: transform;
    }

    .lp-opening-intro {
      position: absolute;
      top: calc(clamp(92px, calc(7.5 * var(--u)), 180px) + (4 * var(--u)));
      left: var(--ds-page-margin-x, calc(4 * var(--u)));
      right: var(--ds-page-margin-x, calc(4 * var(--u)));
      display: grid;
      grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.82fr);
      gap: clamp(24px, calc(4 * var(--u)), 84px);
      align-items: center;
      will-change: transform, opacity;
      transform-origin: center top;
    }

    .lp-opening-headline {
      margin: 0;
      font-family: var(--ds-font-display);
      font-weight: 400;
      font-size: clamp(30px, calc(2.75 * var(--u)), 68px);
      line-height: 1.04;
      letter-spacing: -0.025em;
      color: #f3f0ea;
      white-space: pre-line;
      text-wrap: balance;
    }

    .lp-opening-copy {
      margin: 0;
      justify-self: end;
      max-width: min(46ch, 100%);
      font-family: var(--ds-font-sans);
      font-weight: 400;
      font-size: clamp(13.5px, calc(0.76 * var(--u)), 19px);
      line-height: 1.52;
      color: rgba(243, 240, 234, 0.84);
      white-space: pre-line;
      text-wrap: pretty;
    }

    .lp-video-card {
      position: absolute;
      left: 50%;
      bottom: 0;
      width: calc(72 * var(--u));
      height: calc(100svh - clamp(76px, calc(4.2 * var(--u)), 120px));
      transform: translate3d(-50%, calc(42% - (3 * var(--u))), 0);
      border-radius: 12px;
      overflow: hidden;
      background: #141210;
      box-shadow: 0 32px 96px rgba(0, 0, 0, 0.65);
      will-change: transform, width, height, border-radius, opacity;
    }

    .lp-video-card__video {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      filter: blur(18px) brightness(0.76) saturate(0.95);
      transform: scale(1.08);
      will-change: filter, transform;
    }

    .lp-video-card__scrim {
      position: absolute;
      inset: 0;
      background:
        linear-gradient(90deg, rgba(10, 9, 8, 0.60) 0%, rgba(10, 9, 8, 0.24) 48%, rgba(10, 9, 8, 0.14) 100%),
        linear-gradient(180deg, rgba(10, 9, 8, 0.20) 0%, rgba(10, 9, 8, 0.38) 100%);
      pointer-events: none;
    }

    .lp-video-card__frame {
      position: absolute;
      inset: calc(2.2 * var(--u)) calc(3.2 * var(--u));
      pointer-events: none;
      opacity: 0;
      will-change: opacity;
    }

    .lp-video-card__frame::before,
    .lp-video-card__frame::after {
      content: '';
      position: absolute;
      pointer-events: none;
    }

    .lp-video-card__frame::before {
      left: calc(-3.2 * var(--u));
      right: calc(-3.2 * var(--u));
      top: 0;
      bottom: 0;
      border-top: 1px solid rgba(229, 169, 112, 0.68);
      border-bottom: 1px solid rgba(229, 169, 112, 0.68);
    }

    .lp-video-card__frame::after {
      top: calc(-2.2 * var(--u));
      bottom: calc(-2.2 * var(--u));
      left: 0;
      right: 0;
      border-left: 1px solid rgba(229, 169, 112, 0.68);
      border-right: 1px solid rgba(229, 169, 112, 0.68);
    }

    .lp-video-card__copy {
      position: absolute;
      z-index: 2;
      left: calc(4.2 * var(--u));
      top: clamp(44px, 14%, 150px);
      width: min(44 * var(--u), 780px);
      max-width: calc(100% - 8.4 * var(--u));
    }

    .lp-video-card__headline {
      margin: 0;
      font-family: var(--ds-font-display);
      font-weight: 400;
      font-size: clamp(28px, calc(2.65 * var(--u)), 64px);
      line-height: 1.04;
      letter-spacing: -0.02em;
      color: #ffffff;
      white-space: pre-line;
      text-shadow: 0 12px 36px rgba(0, 0, 0, 0.38);
      will-change: opacity, transform;
    }

    .lp-video-card__secondary {
      position: absolute;
      left: 0;
      top: 0;
      width: 100%;
      opacity: 0;
      pointer-events: none;
      will-change: opacity, transform;
    }

    .lp-video-card__secondary.is-interactive {
      pointer-events: auto;
    }

    .lp-video-card__sub {
      margin: clamp(14px, calc(1.25 * var(--u)), 24px) 0 0;
      max-width: 38ch;
      font-family: var(--ds-font-sans);
      font-weight: 400;
      font-size: clamp(14px, calc(0.84 * var(--u)), 18.5px);
      line-height: 1.48;
      color: rgba(243, 240, 234, 0.88);
      text-shadow: 0 6px 24px rgba(0, 0, 0, 0.52);
    }

    .lp-video-card__actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 14px 20px;
      margin-top: clamp(20px, calc(1.9 * var(--u)), 34px);
    }

    .lp-opening-cue {
      position: absolute;
      left: 50%;
      bottom: clamp(20px, calc(1.8 * var(--u)), 34px);
      transform: translateX(-50%);
      z-index: 4;
      pointer-events: none;
      font-family: var(--ds-font-mono);
      font-size: 9.5px;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: rgba(243, 240, 234, 0.56);
      white-space: nowrap;
      will-change: opacity;
    }

    .lp-clients-showcase {
      margin-top: clamp(36px, calc(3.4 * var(--u)), 60px);
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: clamp(20px, calc(2 * var(--u)), 34px);
    }

    .lp-clients-showcase .studio-logos {
      width: 100%;
    }

    .lp-proof-feature {
      width: 100%;
      display: grid;
      grid-template-columns: 1.15fr 0.85fr;
      gap: 1px;
      background: var(--ds-border-subtle);
      border: 1px solid var(--ds-border-subtle);
    }

    .lp-proof-feature__main,
    .lp-proof-feature__meta {
      background: var(--ds-bg-page);
      padding: clamp(28px, calc(2.8 * var(--u)), 48px);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 22px;
    }

    .lp-proof-feature__title {
      margin: 0;
      font-family: var(--ds-font-display);
      font-weight: 400;
      font-size: clamp(24px, calc(1.9 * var(--u)), 34px);
      line-height: 1.16;
      color: var(--ds-text-primary);
    }

    .lp-proof-feature__caption {
      margin: 0;
      font-family: var(--ds-font-mono);
      font-size: 11px;
      letter-spacing: 0.12em;
      color: rgba(243, 240, 234, 0.72);
    }

    .lp-cases-grid {
      width: 100%;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1px;
      background: var(--ds-border-subtle);
      border: 1px solid var(--ds-border-subtle);
      margin-top: 1px;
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

    .lp-how-box {
      width: 100%;
      border: 1px solid var(--ds-border-subtle);
      padding: clamp(28px, calc(2.8 * var(--u)), 48px);
      display: grid;
      grid-template-columns: 0.9fr 1.1fr;
      gap: clamp(24px, calc(2.4 * var(--u)), 44px);
      align-items: start;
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
      .lp-opening-intro {
        top: clamp(82px, 11svh, 130px);
        grid-template-columns: 1fr;
        gap: 16px;
      }
      .lp-opening-copy {
        justify-self: start;
      }
      .lp-video-card {
        width: calc(100vw - 24px);
        height: calc(100svh - 84px);
      }
      .lp-video-card__copy {
        left: 22px;
        width: calc(100% - 44px);
        max-width: calc(100% - 44px);
      }
      .inst-capabilities-grid--3col,
      .lp-proof-feature,
      .lp-cases-grid,
      .lp-how-box,
      .lp-other-grid {
        grid-template-columns: 1fr;
      }
    }
  `;
  document.head.appendChild(st);
}

const LP_SHARED = {
  'pt-BR': {
    applicationsKicker: '01 · APLICAÇÕES',
    proofKicker: '02 · PROVA EM PROJETO',
    proofContextLabel: 'CONTEXTO',
    proofRoleLabel: 'CONTRIBUIÇÃO',
    proofDeliveryLabel: 'ENTREGA & COMPROVAÇÃO',
    deliverablesKicker: '03 · ENTREGAS',
    deliverablesHeadline: 'O que definimos e entregamos em cada frente do projeto.',
    howItStartsKicker: '04 · COMO COMEÇA',
    clientsKicker: 'MARCAS & PARCEIROS SELECIONADOS',
    formKicker: '05 · CONTATO',
    companyLabel: 'Empresa (opcional)',
    otherKicker: 'OUTRAS FRENTES DA OJO',
  },
  en: {
    applicationsKicker: '01 · APPLICATIONS',
    proofKicker: '02 · PROOF IN PRACTICE',
    proofContextLabel: 'CONTEXT',
    proofRoleLabel: 'CONTRIBUTION',
    proofDeliveryLabel: 'DELIVERABLE & PROOF',
    deliverablesKicker: '03 · DELIVERABLES',
    deliverablesHeadline: 'What we define and deliver across each project decision.',
    howItStartsKicker: '04 · HOW IT STARTS',
    clientsKicker: 'SELECTED BRANDS & PARTNERS',
    formKicker: '05 · CONTACT',
    companyLabel: 'Company (optional)',
    otherKicker: 'OTHER OJO PRACTICES',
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
    message: '',
  };

  let stopClientsReveal;
  let stopOpeningAnim;
  let enterDone = false;

  function buildContent() {
    stopClientsReveal?.();
    stopOpeningAnim?.();
    const lang = getLang(i18n);
    const shared = LP_SHARED[lang];
    const copy = pageSpec[lang];
    document.title = copy.docTitle;

    const appGridClass =
      copy.applications.length === 3
        ? 'inst-capabilities-grid inst-capabilities-grid--3col'
        : 'inst-capabilities-grid';

    const applicationsHtml = copy.applications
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

    const proof = copy.featuredProof;
    const featuredProofHtml = proof
      ? `
        <div class="lp-proof-feature">
          <div class="lp-proof-feature__main">
            <div>
              <span class="lp-case-meta">${proof.meta}</span>
              <h3 class="lp-proof-feature__title">${proof.title}</h3>
              <p class="ds-body-editorial" style="margin-top:14px;">${proof.summary}</p>
            </div>
            <div>
              ${proof.caption ? `<p class="lp-proof-feature__caption" style="margin-bottom:16px;">${proof.caption}</p>` : ''}
              <a href="${router.resolveHref(proof.route)}" class="ds-btn-pill" data-lp-route="${proof.route}">
                ${proof.cta} ↗
              </a>
            </div>
          </div>
          <div class="lp-proof-feature__meta">
            <div>
              <span class="lp-case-meta">${shared.proofContextLabel}</span>
              <p class="lp-case-desc">${proof.context}</p>
            </div>
            <div>
              <span class="lp-case-meta">${shared.proofRoleLabel}</span>
              <p class="lp-case-desc">${proof.role}</p>
            </div>
            <div>
              <span class="lp-case-meta">${shared.proofDeliveryLabel}</span>
              <p class="lp-case-desc">${proof.delivery}</p>
            </div>
          </div>
        </div>
      `
      : '';

    const supportingCasesHtml = (copy.cases || [])
      .map(
        (cs) => `
          <a href="${router.resolveHref(cs.route)}" class="lp-case-card" data-lp-route="${cs.route}">
            <div>
              <span class="lp-case-meta">${cs.meta}</span>
              <h3 class="lp-case-title">${cs.title}</h3>
              <p class="lp-case-desc">${cs.desc}</p>
              ${cs.credit ? `<p class="lp-proof-feature__caption" style="margin-top:12px;">${cs.credit}</p>` : ''}
            </div>
            <span class="lp-case-cta">${cs.cta}</span>
          </a>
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

    const hasServerEndpoint = Boolean(OJO_STUDIO_INFO.formEndpoint);
    const submitLabel = hasServerEndpoint
      ? i18n.t('contact.sendCta')
      : i18n.t('contact.mailtoFallbackCta');

    wrap.innerHTML = `
      <section class="lp-opening-track">
        <div class="lp-opening-stage">
          <div class="lp-opening-intro">
            <h1 class="lp-opening-headline">${copy.title}</h1>
            <p class="lp-opening-copy">${copy.lead}</p>
          </div>

          <article class="lp-video-card">
            <video
              class="lp-video-card__video"
              src="./assets/videos/${pageSpec.videoFile || 'BG-About_Video.webm'}"
              muted
              loop
              playsinline
              autoplay
              preload="auto"
              aria-hidden="true"
            ></video>
            <div class="lp-video-card__scrim" aria-hidden="true"></div>
            <div class="lp-video-card__frame" aria-hidden="true"></div>
            <div class="lp-video-card__copy">
              <h2 class="lp-video-card__headline lp-video-card__headline--primary">${copy.cardCall || ''}</h2>
              <div class="lp-video-card__secondary">
                <h2 class="lp-video-card__headline lp-video-card__headline--secondary">${copy.cardHeadline2 || ''}</h2>
                <p class="lp-video-card__sub">${copy.cardSub || ''}</p>
                <div class="lp-video-card__actions" id="lpHeroActions"></div>
              </div>
            </div>
            <span class="lp-opening-cue">${lang === 'pt-BR' ? 'ROLE PARA AVANÇAR ↓' : 'SCROLL TO MOVE FORWARD ↓'}</span>
          </article>
        </div>
      </section>

      <section class="inst-clients-section">
        <div class="inst-section-header">
          <span class="ds-body-mono inst-kicker">${shared.applicationsKicker}</span>
          <h2 class="inst-section-heading">${copy.applicationsHeadline}</h2>
        </div>
        <div class="${appGridClass}">
          ${applicationsHtml}
        </div>
      </section>

      <section class="inst-clients-section">
        <div class="inst-section-header">
          <span class="ds-body-mono inst-kicker">${shared.proofKicker}</span>
          <h2 class="inst-section-heading">${copy.proofHeadline}</h2>
        </div>
        ${featuredProofHtml}
        ${supportingCasesHtml ? `<div class="lp-cases-grid">${supportingCasesHtml}</div>` : ''}
        <div class="lp-clients-showcase">
          <span class="ds-body-mono inst-kicker" style="display:block;">${shared.clientsKicker}</span>
          <ul class="studio-logos">
            ${OJO_STUDIO_INFO.selectedClients
              .map(
                ({ name, logo }, i) =>
                  `<li style="--order:${i}"><img src="${logo}" alt="${name}" width="120" height="120" loading="lazy" decoding="async"></li>`
              )
              .join('')}
          </ul>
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
        <div class="lp-how-box">
          <div>
            <span class="ds-body-mono inst-kicker">${shared.howItStartsKicker}</span>
            <h2 class="inst-section-heading" style="margin-top:10px;">${copy.howItStarts.headline}</h2>
          </div>
          <div class="inst-editorial-stack">
            <p class="ds-body-editorial">${copy.howItStarts.prompt}</p>
            <p class="ds-body-editorial" style="opacity:0.82;">${copy.howItStarts.firstConversation}</p>
          </div>
        </div>
      </section>

      <section class="inst-grid-2col inst-contact-layout" id="lpBriefingSection">
        <div class="inst-block">
          <span class="ds-body-mono inst-kicker">${shared.formKicker}</span>
          <h2 class="inst-section-heading">${copy.formHeadline}</h2>
          <p class="ds-body-editorial" style="margin-top:16px;">${copy.formLead}</p>

          <div class="inst-info-group" style="margin-top:32px;">
            <span class="ds-body-mono inst-kicker">${i18n.t('contact.directLabel')}</span>
            <a href="mailto:${OJO_STUDIO_INFO.email}?subject=${encodeURIComponent(pageSpec.practiceName[lang])}" class="inst-direct-mail">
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

    const submitBtn = createCircleCTA({ label: submitLabel });
    submitBtn.type = 'submit';
    wrap.querySelector('#lpSubmitSlot').appendChild(submitBtn);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const senderName = inpName.value.trim();
      const senderEmail = inpEmail.value.trim();
      const senderCompany = inpCompany.value.trim();
      const senderMsg = inpMsg.value.trim();
      if (!senderName || !senderEmail || !senderMsg) return;

      const practiceLabel = pageSpec.practiceName[lang];

      if (hasServerEndpoint) {
        try {
          const res = await fetch(OJO_STUDIO_INFO.formEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
              practice: practiceLabel,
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
        const companyPart = senderCompany ? ` · ${senderCompany}` : '';
        const subject = encodeURIComponent(`[${practiceLabel}] OJO Studio${companyPart} — ${senderName}`);
        const body = encodeURIComponent(
          `${practiceLabel}\n\n${senderMsg}\n\n—\n${senderName}${companyPart}\n${senderEmail}`
        );
        window.location.href = `mailto:${OJO_STUDIO_INFO.email}?subject=${subject}&body=${body}`;
        feedback.hidden = false;
        feedback.textContent = i18n.t('contact.mailtoOpenedFeedback');
      }
    });

    bindInstitutionalFooter(wrap, router);
    stopClientsReveal = revealStudioClients(wrap);

    const trackEl = wrap.querySelector('.lp-opening-track');
    const stageEl = wrap.querySelector('.lp-opening-stage');
    const introEl = wrap.querySelector('.lp-opening-intro');
    const cardEl = wrap.querySelector('.lp-video-card');
    const videoEl = wrap.querySelector('.lp-video-card__video');
    const frameEl = wrap.querySelector('.lp-video-card__frame');
    const h1El = wrap.querySelector('.lp-video-card__headline--primary');
    const secEl = wrap.querySelector('.lp-video-card__secondary');
    const cueEl = wrap.querySelector('.lp-opening-cue');

    if (trackEl && stageEl && cardEl) {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      let introT = enterDone || reduced ? 1 : 0;
      let enterStart = performance.now();
      let rafId = 0;

      const updateOpening = (now) => {
        if (!enterDone && !reduced) {
          const rawEnter = clamp01((now - enterStart) / 920);
          introT = 1 - Math.pow(1 - rawEnter, 3);
          if (rawEnter >= 1) enterDone = true;
        } else {
          introT = 1;
        }

        const vh = window.innerHeight || 900;
        const vw = window.innerWidth || 1440;
        const u = vw / 80;
        const rect = trackEl.getBoundingClientRect();
        const maxTravel = Math.max(1, trackEl.offsetHeight - vh);
        const scrolledIn = Math.max(0, Math.min(maxTravel, -rect.top));
        const expandP = smoothstep(0, 1, scrolledIn / maxTravel);

        stageEl.style.transform = `translate3d(0, ${scrolledIn.toFixed(1)}px, 0)`;

        const introFade = 1 - smoothstep(0.05, 0.55, expandP);
        introEl.style.opacity = introFade.toFixed(3);
        introEl.style.transform = `translate3d(0, ${(-expandP * 70).toFixed(1)}px, 0)`;

        const isNarrow = vw <= 960;
        const widthStart = isNarrow ? vw - 24 : 72 * u;
        const widthEnd = isNarrow ? vw - 16 : 78 * u;
        const cardW = widthStart + (widthEnd - widthStart) * expandP;

        const heightCollapsed = Math.max(320, vh * 0.58);
        const heightExpanded = Math.max(360, vh - Math.max(72, Math.min(120, 4.2 * u)));
        const cardH = heightCollapsed + (heightExpanded - heightCollapsed) * expandP;

        const restingPx = 0.42 * cardH - 3 * u;
        const entryPx = restingPx + (1 - introT) * (cardH * 0.72);
        const cardYPx = entryPx * (1 - expandP);
        const radius = 12 - 6 * expandP;

        cardEl.style.width = `${cardW.toFixed(1)}px`;
        cardEl.style.height = `${cardH.toFixed(1)}px`;
        cardEl.style.borderRadius = `${radius.toFixed(1)}px`;
        cardEl.style.transform = `translate3d(-50%, ${cardYPx.toFixed(1)}px, 0)`;

        const blurPx = 18 * (1 - smoothstep(0.1, 0.85, expandP));
        const scaleVideo = 1.08 - 0.08 * expandP;
        videoEl.style.filter = `blur(${blurPx.toFixed(1)}px) brightness(${(0.76 + 0.14 * expandP).toFixed(2)}) saturate(0.95)`;
        videoEl.style.transform = `scale(${scaleVideo.toFixed(3)})`;

        frameEl.style.opacity = smoothstep(0.35, 0.9, expandP).toFixed(3);

        const h1Fade = 1 - smoothstep(0.28, 0.62, expandP);
        const h2Fade = smoothstep(0.45, 0.85, expandP);
        h1El.style.opacity = h1Fade.toFixed(3);
        h1El.style.transform = `translate3d(0, ${(-expandP * 14).toFixed(1)}px, 0)`;
        secEl.style.opacity = h2Fade.toFixed(3);
        secEl.style.transform = `translate3d(0, ${((1 - h2Fade) * 14).toFixed(1)}px, 0)`;
        secEl.classList.toggle('is-interactive', h2Fade > 0.6);

        if (cueEl) {
          cueEl.style.opacity = (1 - smoothstep(0.05, 0.4, expandP)).toFixed(3);
        }

        if (!enterDone && !reduced) {
          rafId = requestAnimationFrame(updateOpening);
        }
      };

      const onScrollOrResize = () => updateOpening(performance.now());
      window.addEventListener('scroll', onScrollOrResize, { passive: true });
      window.addEventListener('resize', onScrollOrResize, { passive: true });
      rafId = requestAnimationFrame(updateOpening);

      stopOpeningAnim = () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('scroll', onScrollOrResize);
        window.removeEventListener('resize', onScrollOrResize);
      };
    }
  }

  buildContent();
  container.appendChild(wrap);
  const offLang = i18n.onChange(buildContent);
  return () => {
    stopOpeningAnim?.();
    stopClientsReveal?.();
    offLang();
  };
}

export const renderExperientialLP = (opts) =>
  renderPracticeLandingPage({ ...opts, practiceKey: 'experiential' });

export const renderCgiLP = (opts) =>
  renderPracticeLandingPage({ ...opts, practiceKey: 'cgi' });

export const renderWebsitesLP = (opts) =>
  renderPracticeLandingPage({ ...opts, practiceKey: 'digital' });

export const renderBrandingLP = (opts) =>
  renderPracticeLandingPage({ ...opts, practiceKey: 'branding' });
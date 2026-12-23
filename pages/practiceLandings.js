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

function getLang(i18n) {
  const raw = String(i18n?.locale || i18n?.current || i18n?.lang || 'pt-BR').toLowerCase();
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

    /* Abertura no estilo do About: Título Gloock à esquerda + resumo Avenir à direita + Card de Vídeo */
    .lp-opening {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: clamp(28px, calc(2.8 * var(--u)), 48px);
    }

    .lp-opening-intro {
      width: 100%;
      display: grid;
      grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.78fr);
      gap: clamp(24px, calc(4 * var(--u)), 84px);
      align-items: center;
    }

    .lp-opening-left {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .lp-opening-headline {
      margin: 0;
      font-family: var(--ds-font-display);
      font-weight: 400;
      font-size: clamp(32px, calc(2.75 * var(--u)), 68px);
      line-height: 1.04;
      letter-spacing: -0.025em;
      color: #f3f0ea;
      text-wrap: balance;
    }

    .lp-opening-copy {
      margin: 0;
      justify-self: end;
      max-width: min(46ch, 100%);
      font-family: var(--ds-font-sans);
      font-weight: 400;
      font-size: clamp(14px, calc(0.78 * var(--u)), 19px);
      line-height: 1.54;
      color: rgba(243, 240, 234, 0.84);
      text-wrap: pretty;
    }

    .lp-video-card {
      position: relative;
      width: 100%;
      height: clamp(320px, 46svh, 540px);
      border-radius: 12px;
      overflow: hidden;
      background: #141210;
      border: 1px solid rgba(243, 240, 234, 0.12);
      box-shadow: 0 32px 96px rgba(0, 0, 0, 0.6);
    }

    .lp-video-card__video {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      filter: blur(8px) brightness(0.76) saturate(0.95);
      transform: scale(1.06);
      transition: filter 0.65s cubic-bezier(0.22, 1, 0.36, 1), transform 0.85s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .lp-video-card:hover .lp-video-card__video {
      filter: blur(2px) brightness(0.84) saturate(1);
      transform: scale(1.02);
    }

    .lp-video-card__scrim {
      position: absolute;
      inset: 0;
      background:
        linear-gradient(90deg, rgba(10, 9, 8, 0.64) 0%, rgba(10, 9, 8, 0.28) 52%, rgba(10, 9, 8, 0.14) 100%),
        linear-gradient(180deg, rgba(10, 9, 8, 0.18) 0%, rgba(10, 9, 8, 0.42) 100%);
      pointer-events: none;
    }

    .lp-video-card__inner {
      position: relative;
      z-index: 2;
      height: 100%;
      padding: clamp(28px, calc(3.2 * var(--u)), 56px);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: flex-start;
      gap: 24px;
    }

    .lp-video-card__headline {
      margin: 0;
      max-width: min(26ch, 100%);
      font-family: var(--ds-font-display);
      font-weight: 400;
      font-size: clamp(26px, calc(2.45 * var(--u)), 58px);
      line-height: 1.05;
      letter-spacing: -0.02em;
      color: #ffffff;
      white-space: pre-line;
      text-shadow: 0 12px 36px rgba(0, 0, 0, 0.42);
    }

    .lp-video-card__actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 14px 20px;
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
      .lp-opening-intro,
      .inst-capabilities-grid--3col,
      .lp-proof-feature,
      .lp-cases-grid,
      .lp-how-box,
      .lp-other-grid {
        grid-template-columns: 1fr;
      }
      .lp-opening-copy {
        justify-self: start;
      }
      .lp-video-card {
        height: clamp(300px, 52svh, 460px);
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

  function buildContent() {
    stopClientsReveal?.();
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
      <section class="lp-opening">
        <div class="lp-opening-intro">
          <div class="lp-opening-left">
            <span class="ds-eyebrow">${copy.eyebrow}</span>
            <h1 class="lp-opening-headline">${copy.title}</h1>
          </div>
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
          <div class="lp-video-card__inner">
            <h2 class="lp-video-card__headline">${copy.cardCall || ''}</h2>
            <div class="lp-video-card__actions" id="lpHeroActions"></div>
          </div>
        </article>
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
  }

  buildContent();
  container.appendChild(wrap);
  const offLang = i18n.onChange(buildContent);
  return () => {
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
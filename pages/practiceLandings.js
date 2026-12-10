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
      .lp-other-grid {
        grid-template-columns: 1fr;
      }
    }
  `;
  document.head.appendChild(st);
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
      <!-- HERO DA CAMPANHA -->
      <div class="inst-hero inst-hero--wide">
        <span class="ds-eyebrow">${copy.eyebrow}</span>
        <h1 class="ds-display-xl inst-title">${copy.title}</h1>
        <p class="ds-body-editorial inst-lead">${copy.lead}</p>
        <div class="inst-hero-actions" id="lpHeroActions"></div>
      </div>

      <!-- 01 · DIFERENCIAL OJO NESTA FRENTE -->
      <section class="inst-clients-section">
        <div class="inst-section-header">
          <span class="ds-body-mono inst-kicker">${shared.whyKicker}</span>
          <h2 class="inst-section-heading">${copy.whyHeadline}</h2>
        </div>
        <div class="inst-capabilities-grid inst-capabilities-grid--3col">
          ${whyHtml}
        </div>
      </section>

      <!-- 02 · ENTREGÁVEIS PALPÁVEIS -->
      <section class="inst-clients-section">
        <div class="inst-section-header">
          <span class="ds-body-mono inst-kicker">${shared.deliverablesKicker}</span>
          <h2 class="inst-section-heading">${shared.deliverablesHeadline}</h2>
        </div>
        <div class="inst-capabilities-grid">
          ${deliverablesHtml}
        </div>
      </section>

      <!-- 03 · CASES & CLIENTES GLOBAIS -->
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

      <!-- 04 · COMO OPERAMOS -->
      <section class="inst-clients-section">
        <div class="inst-section-header">
          <span class="ds-body-mono inst-kicker">${shared.processKicker}</span>
          <h2 class="inst-section-heading">${shared.processHeadline}</h2>
        </div>
        <div class="inst-method-grid inst-method-grid--3col">
          ${processHtml}
        </div>
      </section>

      <!-- 05 · CONVERSÃO / BRIEFING DIRETO -->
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

      <!-- OUTRAS FRENTES DA OJO -->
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
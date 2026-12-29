import { FOUNDER_LP_DATA } from './LPs/founderLP.js';
import { gsap } from 'gsap';
import { measure } from '../core/analytics.js';
import { bindContact } from '../core/contact.js';
import { renderLeadQualificationHTML, bindLeadQualification } from '../core/leadQualification.js';
import { eventBus } from '../core/eventBus.js';
import { LOCALES } from '../i18n/locales.js';
import { getEnabledCases } from './casesCatalog.js';
import { createCircleCTA } from '../design-system/components.js';
import { renderAwardsLaurelsHTML } from '../ui/awardLaurels.js';
import { mountCurvedScrollbar } from '../ui/curvedScrollbar.js';
import { playSliderHoverSound, playSliderClickSound } from '../ui/uiAudio.js';
import {
  OJO_STUDIO_INFO,
  OJO_PRACTICE_LINKS,
  renderInstitutionalFooterHTML,
  bindInstitutionalFooter,
} from './institutionalPages.js';
import { saveLpReturn, consumeLpReturnStop } from '../core/lpReturnState.js';
import { applicationCase } from './LPs/applicationCases.js';
import { EXPERIENTIAL_LP_DATA } from './LPs/experientialLP.js';
import { CGI_LP_DATA } from './LPs/cgiLP.js';
import { WEBSITES_LP_DATA } from './LPs/websitesLP.js';
import { BRANDING_LP_DATA } from './LPs/brandingLP.js';

const DETENT_CFG = {
  breakThresholdPx: 95,
  reboundDelayMs: 175,
  reboundDurationSec: 0.36,
  snapDurationSec: 0.70,
  lockCooldownMs: 420,
};

const PRACTICE_PAGES = {
  founder: FOUNDER_LP_DATA,
  experiential: EXPERIENTIAL_LP_DATA,
  cgi: CGI_LP_DATA,
  digital: WEBSITES_LP_DATA,
  websites: WEBSITES_LP_DATA,
  branding: BRANDING_LP_DATA,
};

LOCALES['pt-BR'].lpZ = {
  s01: { hoverLabel: '01 · VISÃO GERAL', title: 'Visão Geral' },
  s02: { hoverLabel: '02 · CONCEITO', title: 'Conceito' },
  s03: { hoverLabel: '03 · APLICAÇÃO 01', title: 'Aplicação 01' },
  s04: { hoverLabel: '04 · APLICAÇÃO 02', title: 'Aplicação 02' },
  s05: { hoverLabel: '05 · APLICAÇÃO 03', title: 'Aplicação 03' },
  s06: { hoverLabel: '06 · CASE 01', title: 'Case 01' },
  s07: { hoverLabel: '07 · CASE 02', title: 'Case 02' },
  s08: { hoverLabel: '08 · CASE 03', title: 'Case 03' },
  s09: { hoverLabel: '09 · MARCAS', title: 'Marcas & Clientes' },
  s10: { hoverLabel: '10 · MÉTODO 01', title: 'Primeira Conversa' },
  s11: { hoverLabel: '11 · MÉTODO 02', title: 'Sessão de Imersão' },
  s12: { hoverLabel: '12 · MÉTODO 03', title: 'Execução Estruturada' },
  s13: { hoverLabel: '13 · PEDIR UMA CONVERSA', title: 'Pedir uma conversa' },
};

LOCALES.en.lpZ = {
  s01: { hoverLabel: '01 · OVERVIEW', title: 'Overview' },
  s02: { hoverLabel: '02 · CONCEPT', title: 'Concept' },
  s03: { hoverLabel: '03 · IN PRACTICE 01', title: 'In Practice 01' },
  s04: { hoverLabel: '04 · IN PRACTICE 02', title: 'In Practice 02' },
  s05: { hoverLabel: '05 · IN PRACTICE 03', title: 'In Practice 03' },
  s06: { hoverLabel: '06 · CASE 01', title: 'Case 01' },
  s07: { hoverLabel: '07 · CASE 02', title: 'Case 02' },
  s08: { hoverLabel: '08 · CASE 03', title: 'Case 03' },
  s09: { hoverLabel: '09 · BRANDS', title: 'Brands & Partners' },
  s10: { hoverLabel: '10 · METHOD 01', title: 'First Conversation' },
  s11: { hoverLabel: '11 · METHOD 02', title: 'Immersion Session' },
  s12: { hoverLabel: '12 · METHOD 03', title: 'Structured Delivery' },
  s13: { hoverLabel: '13 · REQUEST A CALL', title: 'Request a Call' },
};

const LP_SCROLLBAR_CHAPTERS = [
  { index: 0, num: '01', id: 'lp-overview', i18nPrefix: 'lpZ.s01' },
  { index: 1, num: '02', id: 'lp-concept', i18nPrefix: 'lpZ.s02' },
  { index: 2, num: '03', id: 'lp-app-1', i18nPrefix: 'lpZ.s03' },
  { index: 3, num: '04', id: 'lp-app-2', i18nPrefix: 'lpZ.s04' },
  { index: 4, num: '05', id: 'lp-app-3', i18nPrefix: 'lpZ.s05' },
  { index: 5, num: '06', id: 'lp-case-1', i18nPrefix: 'lpZ.s06' },
  { index: 6, num: '07', id: 'lp-case-2', i18nPrefix: 'lpZ.s07' },
  { index: 7, num: '08', id: 'lp-case-3', i18nPrefix: 'lpZ.s08' },
  { index: 8, num: '09', id: 'lp-clients', i18nPrefix: 'lpZ.s09' },
  { index: 9, num: '10', id: 'lp-method-1', i18nPrefix: 'lpZ.s10' },
  { index: 10, num: '11', id: 'lp-method-2', i18nPrefix: 'lpZ.s11' },
  { index: 11, num: '12', id: 'lp-method-3', i18nPrefix: 'lpZ.s12' },
  { index: 12, num: '13', id: 'lp-request-call', i18nPrefix: 'lpZ.s13' },
];

const APPS_START_STOP = 2;
const CASES_START_STOP = 5;
const CLIENTS_STOP = 8;
const METHOD_START_STOP = 9;
const SHEET_STOP_INDEX = 12;
const MAX_STOP_INDEX = 12;

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function getLang(i18n) {
  const raw = String(i18n?.locale || i18n?.current || i18n?.lang || 'pt-BR').toLowerCase();
  return raw.startsWith('pt') ? 'pt-BR' : 'en';
}

function resolveCuratedCases(slugs = []) {
  const catalog = getEnabledCases();
  const resolved = [];
  for (const slug of slugs) {
    const proj = catalog.find((c) => c.hasCase && c.slug === slug);
    if (!proj) continue;
    const videoSrc =
      proj.hero?.type === 'video'
        ? proj.hero.src
        : proj.gallery?.find((m) => m.type === 'video')?.src || '';
    const posterSrc =
      proj.hero?.poster ||
      (proj.hero?.type === 'image' ? proj.hero.src : '') ||
      proj.gallery?.find((m) => m.type === 'image')?.src ||
      '';
    resolved.push({ project: proj, videoSrc, posterSrc });
  }
  return resolved;
}

function injectSpatialLPStyles() {
  if (typeof document === 'undefined' || document.getElementById('ojo-lp-spatial-styles')) return;
  const st = document.createElement('style');
  st.id = 'ojo-lp-spatial-styles';
  st.textContent = `
    body.is-spatial-lp-active {
      overflow: hidden !important;
      height: 100vh !important;
      height: 100dvh !important;
      overscroll-behavior: none;
    }

    body.is-spatial-lp-active #app-shell {
      padding-top: 0 !important;
    }

    body.is-spatial-lp-active #institutional-view {
      perspective: none !important;
      transform: none !important;
      width: 100vw;
      height: 100vh;
      height: 100dvh;
    }

    .lp-spatial-root {
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      height: 100dvh;
      overflow: hidden;
      background: transparent;
      color: #f3f0ea;
      z-index: 1;
    }

    /* Slide 01 & 02: Abertura idêntica ao About + 4 Louros no topo igual Home */
    .lp-opening-layer {
      position: fixed;
      inset: 0;
      z-index: 6;
      pointer-events: none;
      overflow: hidden;
      will-change: transform, opacity;
    }

    .lp-opening-awards-slot {
      position: absolute;
      top: clamp(66px, 6.8svh, 110px);
      left: 50%;
      transform: translateX(-50%);
      z-index: 3;
      will-change: transform, opacity;
    }

    .lp-opening-awards {
      margin: 0 !important;
      opacity: 0;
      transform: translate3d(0, 10px, 0);
    }

    .lp-spatial-root.is-revealed .lp-opening-awards {
      animation: lpAwardsIn 0.72s cubic-bezier(0.22, 1, 0.36, 1) 0.06s forwards;
    }

    @keyframes lpAwardsIn {
      from { opacity: 0; transform: translate3d(0, 10px, 0); }
      to   { opacity: 1; transform: translate3d(0, 0, 0); }
    }

    .lp-opening-intro {
      position: absolute;
      top: clamp(148px, 16.5svh, 210px);
      height: clamp(176px, 34svh, 330px);
      left: var(--ds-page-margin-x, calc(4 * var(--u)));
      right: var(--ds-page-margin-x, calc(4 * var(--u)));
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.78fr);
      gap: clamp(24px, calc(4 * var(--u)), 84px);
      align-items: center;
      will-change: transform, opacity;
      transform-origin: center top;
    }

    .lp-opening-headline {
      margin: 0;
      max-width: 18ch;
      font-family: var(--ds-font-display);
      font-weight: 400;
      font-size: clamp(32px, min(calc(3.15 * var(--u)), 6.1svh), 72px);
      line-height: 1.03;
      letter-spacing: -0.025em;
      color: #f3f0ea;
      white-space: pre-line;
      text-wrap: balance;
    }

    @media (min-width: 961px) {
      .lp-opening-headline { max-width: none; font-size: min(3.75vw, 6.1svh, 72px); }
      .lp-opening-headline span { display: block; white-space: nowrap; }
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
      height: calc(100dvh - clamp(76px, calc(4.2 * var(--u)), 120px));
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
        linear-gradient(180deg, rgba(10, 9, 8, 0.20) 0%, rgba(10, 9, 8, 0.36) 100%);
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
      pointer-events: none;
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

    /* Slides full-screen centrais (03 Diagrama, 04 Aplicações, 08 Clientes) */
    .lp-slide-panel {
      position: fixed;
      inset: 0;
      z-index: 7;
      padding: clamp(84px, 9svh, 130px) var(--ds-page-margin-x, calc(4 * var(--u))) clamp(54px, 6svh, 88px);
      display: flex;
      flex-direction: column;
      justify-content: center;
      pointer-events: none;
      opacity: 0;
      will-change: transform, opacity;
    }

    .lp-slide-panel.is-interactive {
      pointer-events: auto;
    }

    .lp-slide-inner {
      width: 100%;
      max-width: calc(72 * var(--u));
      margin: 0 auto;
    }

    .lp-slide-header {
      margin-bottom: clamp(22px, calc(2.4 * var(--u)), 44px);
    }

    .lp-slide-kicker {
      display: block;
      font-family: var(--ds-font-mono);
      font-size: 10px;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: var(--ds-accent-primary, #e5a970);
      margin-bottom: 10px;
    }

    .lp-slide-title {
      margin: 0;
      font-family: var(--ds-font-display);
      font-weight: 400;
      font-size: clamp(28px, calc(2.6 * var(--u)), 56px);
      line-height: 1.06;
      letter-spacing: -0.02em;
      color: #f3f0ea;
      max-width: 24ch;
    }

    /* Fullscreen Centered Focus Slides (Aplicações Individuais e Método) */
    .lp-focus-bg {
      position: absolute;
      inset: 0;
      z-index: 0;
      overflow: hidden;
      background: #07080b;
      pointer-events: none;
    }

    .lp-focus-bg__img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      opacity: 0.72;
      transform: scale(1.06);
      transition: opacity 0.85s ease, transform 1.2s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .lp-slide-panel.is-revealed .lp-focus-bg__img {
      opacity: 0.96;
      transform: scale(1);
    }

    .lp-focus-bg__scrim {
      position: absolute;
      inset: 0;
      background:
        radial-gradient(circle at 50% 48%, rgba(6, 7, 10, 0.28) 0%, rgba(6, 7, 10, 0.52) 72%, rgba(6, 7, 10, 0.72) 100%);
      pointer-events: none;
    }

    .lp-focus-wrap {
      position: relative;
      z-index: 2;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      max-width: 72ch;
      margin: 0 auto;
      gap: clamp(14px, calc(1.4 * var(--u)), 24px);
      padding: clamp(22px, calc(2.4 * var(--u)), 44px) 0;
    }

    .lp-focus-index {
      font-family: var(--ds-font-mono);
      font-size: 10px;
      letter-spacing: 0.24em;
      text-transform: uppercase;
      color: var(--ds-accent-primary, #e5a970);
    }

    .lp-focus-context {
      margin: 0;
      font-family: var(--ds-font-sans);
      font-size: clamp(12.5px, calc(0.76 * var(--u)), 16px);
      letter-spacing: 0.04em;
      color: rgba(243, 240, 234, 0.56);
    }

    .lp-focus-title {
      margin: 0;
      max-width: 22ch;
      font-family: var(--ds-font-display);
      font-weight: 400;
      font-size: clamp(32px, calc(3.15 * var(--u)), 68px);
      line-height: 1.06;
      letter-spacing: -0.02em;
      color: #ffffff;
      text-wrap: balance;
      opacity: 0;
      transform: translate3d(0, 22px, 0);
      transition: opacity 0.65s ease, transform 0.78s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .lp-focus-desc {
      margin: 0;
      max-width: 52ch;
      font-family: var(--ds-font-sans);
      font-size: clamp(15px, calc(1.02 * var(--u)), 21px);
      line-height: 1.56;
      color: rgba(243, 240, 234, 0.84);
      text-wrap: pretty;
      opacity: 0;
      transform: translate3d(0, 18px, 0);
      transition: opacity 0.68s ease 0.08s, transform 0.80s cubic-bezier(0.22, 1, 0.36, 1) 0.08s;
    }

    .lp-focus-deliverables {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px 10px;
      margin-top: 6px;
      max-width: 64ch;
      opacity: 0;
      transform: translate3d(0, 14px, 0);
      transition: opacity 0.68s ease 0.14s, transform 0.76s cubic-bezier(0.22, 1, 0.36, 1) 0.14s;
    }

    .lp-focus-chip {
      font-family: var(--ds-font-mono);
      font-size: clamp(9.5px, calc(0.54 * var(--u)), 11px);
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: rgba(243, 240, 234, 0.92);
      padding: 7px 14px;
      border-radius: 999px;
      border: 1px solid rgba(229, 169, 112, 0.38);
      background: rgba(9, 10, 14, 0.62);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
    }

    .lp-focus-wrap .lp-example {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-height: 44px;
      max-width: 100%;
      padding: 7px 0;
      color: #fff;
      font: 500 clamp(14px, .86vw, 18px)/1.3 var(--ds-font-sans);
      text-decoration: underline;
      text-decoration-color: #edb579;
      text-underline-offset: 5px;
      text-wrap: balance;
    }
    .lp-example span, .lp-focus-wrap .lp-example:hover { color: #edb579; }
    .lp-example:focus-visible { outline: 2px solid #edb579; outline-offset: 4px; }
    @media (max-height: 720px) {
      .lp-slide-panel[data-app-slide] .lp-focus-wrap { gap: 9px; padding-block: 6px; }
    }
    .lp-focus-actions {
      margin-top: 8px;
      opacity: 0;
      transform: translate3d(0, 14px, 0);
      transition: opacity 0.65s ease 0.16s, transform 0.72s cubic-bezier(0.22, 1, 0.36, 1) 0.16s;
    }

    .lp-slide-panel.is-revealed .lp-focus-title,
    .lp-slide-panel.is-revealed .lp-focus-desc,
    .lp-slide-panel.is-revealed .lp-focus-deliverables,
    .lp-slide-panel.is-revealed .lp-focus-actions {
      opacity: 1;
      transform: none;
    }

    /* Slides 06-08: Túnel óptico idêntico ao Portfolio /work */
    .lp-cases-stage {
      position: fixed;
      inset: 0;
      z-index: 8;
      background: #090c12;
      pointer-events: none;
      opacity: 0;
      overflow: hidden;
      will-change: opacity;
    }

    .lp-cases-stage.is-interactive {
      pointer-events: auto;
    }

    .lp-cases-bg {
      position: absolute;
      inset: 0;
      z-index: 1;
      overflow: hidden;
      background: #090c12;
      pointer-events: none;
    }

    .lp-cases-bg video {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      transform: scale(1.04);
      filter: blur(12px) brightness(0.68);
    }

    .lp-cases-bg::after {
      content: '';
      position: absolute;
      inset: 0;
      background: radial-gradient(
        circle at 68% 48%,
        rgba(8, 10, 15, 0.14) 0%,
        rgba(8, 10, 15, 0.54) 65%,
        rgba(8, 10, 15, 0.78) 100%
      );
    }

    .lp-cases-subbar {
      position: fixed;
      top: clamp(68px, calc(5.2 * var(--u)), 96px);
      left: var(--ds-page-margin-x, calc(4 * var(--u)));
      right: calc(8 * var(--u));
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      z-index: 40;
      pointer-events: none;
    }

    .lp-cases-subbar__eyebrow {
      font-family: var(--ds-font-mono);
      font-size: clamp(8.5px, calc(0.48 * var(--u)), 10px);
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: rgba(243, 240, 234, 0.68);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .lp-gallery-hud {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      font-family: var(--ds-font-mono);
      font-size: clamp(8.5px, calc(0.48 * var(--u)), 10px);
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: rgba(243, 240, 234, 0.88);
      pointer-events: none;
    }

    .lp-story-btn {
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(16, 20, 28, 0.56);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      color: inherit;
      font: inherit;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      text-decoration: none;
      border-radius: 999px;
      padding: 8px 12px;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease;
    }

    .lp-cases-stage.is-interactive .lp-story-btn {
      pointer-events: auto;
    }

    .lp-story-btn:hover {
      background: #f3f0ea;
      border-color: #f3f0ea;
      color: #0b0d12;
    }

    .lp-gallery-caption {
      opacity: 0.72;
      font-size: clamp(8px, calc(0.45 * var(--u)), 9.5px);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 52ch;
    }

    .lp-gallery-counter {
      padding: 4px 11px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(16, 20, 28, 0.56);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      white-space: nowrap;
    }

    .lp-case-foot-caption {
      position: fixed;
      left: 17.5vw;
      top: calc(82.5dvh + 14px);
      z-index: 40;
      display: block;
      max-width: 65vw;
      pointer-events: none;
      font-family: var(--ds-font-mono);
      font-size: clamp(9.5px, calc(0.54 * var(--u)), 11.5px);
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: rgba(243, 240, 234, 0.82);
      text-shadow: 0 2px 14px rgba(0, 0, 0, 0.72);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .lp-case-foot-caption__client {
      color: var(--ds-accent-primary, #e5a970);
    }

    .lp-case-foot-caption__sep {
      opacity: 0.45;
    }

    @media (max-width: 760px) {
      .lp-case-foot-caption {
        left: 8vw;
        top: calc(92dvh + 10px);
        max-width: 84vw;
      }
    }

    .lp-cases-deck {
      position: absolute;
      inset: 0;
      z-index: 30;
      overflow: hidden;
      pointer-events: none;
    }

    .lp-zcase-card {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      transform-origin: 50% 50%;
      overflow: hidden;
      background: #0a0c11;
      visibility: hidden;
      opacity: 0;
      backface-visibility: hidden;
      cursor: pointer;
      will-change: transform, opacity, border-radius;
    }

    .lp-zcase-media {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      backface-visibility: hidden;
    }

    .lp-zcase-dim {
      z-index: 1;
      position: absolute;
      inset: 0;
      background: #06070a;
      opacity: 0;
      pointer-events: none;
      will-change: opacity;
    }

    .lp-zcase-border {
      z-index: 2;
      position: absolute;
      inset: 0;
      border-radius: inherit;
      border: 1px solid rgba(255, 255, 255, 0.22);
      pointer-events: none;
      opacity: 0;
      will-change: opacity;
    }

    /* Slide 08: Clientes em tela cheia no padrão do /about */
    .lp-slide--clients .lp-slide-header {
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
    }

    .lp-slide--clients .lp-slide-title {
      max-width: 26ch;
    }

    .lp-slide--clients .studio-logos {
      margin-top: clamp(18px, calc(2 * var(--u)), 36px);
    }

    /* Curved scrollbar + HUD inferior fixos idênticos ao About */
    .lp-scrollbar-layer {
      position: fixed;
      inset: 0;
      z-index: 18;
      pointer-events: none;
    }

    .lp-scrollbar-layer .ojo-scrollbar {
      pointer-events: auto;
    }

    .lp-bottom-hud {
      position: fixed;
      bottom: calc(2.2 * var(--u));
      left: 50%;
      transform: translateX(-50%);
      z-index: 14;
      display: flex;
      align-items: center;
      gap: 14px;
      pointer-events: none;
    }

    .lp-scroll-cue {
      font-family: var(--ds-font-mono);
      font-size: 10px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: rgba(243, 240, 234, 0.62);
      pointer-events: none;
      white-space: nowrap;
      transition: opacity 0.35s ease;
    }

    /* Fundo branco editorial para o trecho de Método (antes do rodapé) */
    .lp-method-white-bg {
      position: fixed;
      inset: 0;
      z-index: 6;
      background-color: #f4f2ed;
      background-image:
        linear-gradient(to right, rgba(20, 20, 19, 0.05) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(20, 20, 19, 0.05) 1px, transparent 1px);
      background-size: var(--u) var(--u);
      opacity: 0;
      pointer-events: none;
      will-change: opacity;
    }

    .lp-slide--method-light .lp-focus-index {
      color: var(--ds-palette-amber-deep, #9a5220);
    }

    .lp-slide--method-light .lp-focus-context {
      color: rgba(20, 20, 19, 0.58);
    }

    .lp-slide--method-light .lp-focus-title {
      color: #141413;
    }

    .lp-slide--method-light .lp-focus-desc {
      color: rgba(20, 20, 19, 0.78);
    }

    .lp-slide--method-light .ds-btn-pill {
      color: #141413;
      border-color: rgba(20, 20, 19, 0.34);
      background: rgba(20, 20, 19, 0.03);
    }

    .lp-slide--method-light .ds-btn-pill:hover,
    .lp-slide--method-light .ds-btn-pill:focus-visible {
      background: #141413;
      border-color: #141413;
      color: #f4f2ed;
    }

    /* Slide 09: Sheet final Método / Imersão + Request a Call */
    .lp-sheet-overlay {
      position: fixed;
      inset: 0;
      z-index: 22;
      background: rgba(9, 10, 13, 0.96);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      color: var(--ds-text-primary);
      border-top: 1px solid var(--ds-border-subtle);
      box-shadow: 0 -24px 80px rgba(0, 0, 0, 0.78);
      transform: translate3d(0, 100%, 0);
      will-change: transform;
      overflow-y: auto;
      overscroll-behavior: contain;
    }

    .lp-sheet-page {
      padding-top: clamp(92px, 8.5svh, 148px);
      transform-style: flat !important;
      gap: clamp(44px, calc(4 * var(--u)), 76px);
    }

    .lp-sheet-topbar {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }

    .lp-method-section {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: clamp(22px, calc(2.2 * var(--u)), 38px);
    }

    .lp-method-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1px;
      background: var(--ds-border-subtle);
      border: 1px solid var(--ds-border-subtle);
    }

    .lp-method-step {
      background: rgba(9, 10, 13, 0.88);
      padding: clamp(22px, calc(2.1 * var(--u)), 36px);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .lp-method-step h3 {
      margin: 0;
      font-family: var(--ds-font-display);
      font-weight: 400;
      font-size: clamp(19px, calc(1.3 * var(--u)), 26px);
      line-height: 1.18;
      color: #f3f0ea;
    }

    .lp-method-step p {
      margin: 0;
      font-family: var(--ds-font-sans);
      font-size: clamp(13.5px, calc(0.76 * var(--u)), 16px);
      line-height: 1.54;
      color: rgba(243, 240, 234, 0.78);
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
      background: rgba(9, 10, 13, 0.84);
      padding: clamp(20px, calc(1.8 * var(--u)), 30px);
      display: flex;
      flex-direction: column;
      gap: 10px;
      text-decoration: none;
      transition: background-color 0.28s ease;
    }

    .lp-other-card:hover {
      background: rgba(255, 255, 255, 0.03);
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
    }

    @media (max-width: 960px) {
      .lp-opening-awards {
        top: 64px;
        gap: 10px !important;
      }
      .lp-opening-awards .ojo-welcome__laurel-box {
        width: 58px;
      }
      .lp-opening-intro {
        top: clamp(152px, 21svh, 208px);
        height: auto;
        grid-template-columns: 1fr;
        gap: 12px;
      }
      .lp-opening-copy {
        justify-self: start;
      }
      .lp-video-card {
        width: calc(100vw - 24px);
        height: calc(100dvh - 84px);
      }
      .lp-spatial-root--founder .lp-opening-headline span { display: block; }
      .lp-spatial-root--founder .lp-video-card__video { object-position: 56% center; }
      .lp-spatial-root--founder .lp-video-card__headline--primary { max-width: 49%; }
      .lp-spatial-root--founder .lp-video-card__secondary { top: 18svh; }
      .lp-video-card__copy {
        left: 22px;
        width: calc(100% - 44px);
        max-width: calc(100% - 44px);
      }
      .lp-other-grid {
        grid-template-columns: 1fr;
      }
      .lp-slide-panel {
        justify-content: safe center;
        padding-block: max(70px, 9svh);
        overflow-y: auto;
        text-wrap: balance;
      }
      .lp-gallery-caption,
      .lp-cases-subbar__eyebrow {
        display: none;
      }
    }
  `;
  document.head.appendChild(st);
}

export function renderPracticeLandingPage({ container, router, i18n, practiceKey = 'experiential' }) {
  injectSpatialLPStyles();

  const resolvedKey = PRACTICE_PAGES[practiceKey] ? practiceKey : 'experiential';
  const pageSpec = PRACTICE_PAGES[resolvedKey];
  const canonicalKey = pageSpec.key || resolvedKey;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  document.body.classList.add('is-spatial-lp-active');

  const root = document.createElement('div');
  root.className = `lp-spatial-root lp-spatial-root--${canonicalKey}`;
  if (reducedMotion.matches) root.classList.add('is-revealed');

  container.appendChild(root);

  const canonicalRoute = pageSpec.route || OJO_PRACTICE_LINKS.find((p) => p.key === canonicalKey).route;
  const canonical = document.querySelector('link[rel="canonical"]') || document.createElement('link');
  canonical.rel = 'canonical';
  document.head.append(canonical);
  const metadata = [
    ...document.head.querySelectorAll(
      'meta[name="description"],meta[property="og:description"],meta[name="twitter:description"],meta[property="og:title"],meta[name="twitter:title"],meta[property="og:url"]'
    ),
  ];
  const originalMeta = metadata.map((m) => m.dataset.original || m.content);

  const draft = { name: '', email: '', company: '', message: '', qualification: {} };

  const localListeners = new Map();
  const localBus = {
    on(event, fn) {
      if (!localListeners.has(event)) localListeners.set(event, new Set());
      localListeners.get(event).add(fn);
      return () => localListeners.get(event)?.delete(fn);
    },
    emit(event, payload) {
      localListeners.get(event)?.forEach((fn) => fn(payload));
    },
  };

  const restoredStopRaw = consumeLpReturnStop(canonicalRoute);
  const hasRestoredStop = restoredStopRaw !== null;
  const initialStop = hasRestoredStop ? clamp(restoredStopRaw, 0, MAX_STOP_INDEX) : 0;

  const navState = {
    anchor: initialStop,
    pos: initialStop,
    rawAccum: 0,
    isSnapping: false,
    isRebounding: false,
    gestureLocked: false,
    lockReleaseTime: 0,
    lastWheelTime: 0,
    lastAbsDelta: 0,
    reboundTimer: null,
    tween: null,
    introProgress: reducedMotion.matches || hasRestoredStop ? 1 : 0,
  };

  let destroyed = false;
  let rafId = null;
  let domRefs = null;
  let enterDone = hasRestoredStop || reducedMotion.matches;

  const slingshotEase = (x) => {
    const c1 = 1.05;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  };

  function buildDOM() {
    const lang = getLang(i18n);
    const pt = lang === 'pt-BR';
    const copy = pageSpec[lang];
    const curatedCases = resolveCuratedCases(pageSpec.cases);

    canonical.href = 'https://www.ojo-studio.com' + (pt ? '/pt' : '') + canonicalRoute;
    document.title = copy.docTitle;
    metadata.forEach((m) => {
      const key = m.name || m.getAttribute('property');
      m.content = key.endsWith('description') ? copy.lead : key === 'og:url' ? canonical.href : copy.docTitle;
    });

    const laurelsHtml = renderAwardsLaurelsHTML({ extraClass: 'lp-opening-awards' });
    const meetingLabel = pt ? 'Pedir uma conversa' : 'Request a call';
    const projectsLabel = pt ? 'Ver cases' : 'Explore cases';
    const creditsLabel = pt ? 'Ver case completo ↗' : 'View case study ↗';

    const appSlidesHtml = copy.applications
      .map(
        (c, i) => {
          const stopNum = APPS_START_STOP + i;
          const proof = applicationCase(pageSpec.key, c.num, lang);
          const labelNum = String(stopNum + 1).padStart(2, '0');
          const totalApps = String(copy.applications.length).padStart(2, '0');
          const deliverablesHtml = Array.isArray(c.deliverables) && c.deliverables.length
            ? `<div class="lp-focus-deliverables">${c.deliverables
                .map((d) => `<span class="lp-focus-chip">${d}</span>`)
                .join('')}</div>`
            : '';
          const bgHtml = c.bgImage
            ? `<div class="lp-focus-bg" aria-hidden="true"><img class="lp-focus-bg__img" src="${c.bgImage}" alt="" decoding="async"><div class="lp-focus-bg__scrim"></div></div>`
            : '';
          return `
            <section class="lp-slide-panel lp-slide--focus" data-app-slide="${i}" data-stop="${stopNum}">
              ${bgHtml}
              <div class="lp-slide-inner" style="position:relative;z-index:2;">
                <div class="lp-focus-wrap">
                  <span class="lp-focus-index">${labelNum} · ${pt ? 'NA PRÁTICA' : 'IN PRACTICE'} — ${c.num} / ${totalApps}</span>
                  <p class="lp-focus-context">${copy.applicationsHeadline}</p>
                  <h2 class="lp-focus-title">${c.title}</h2>
                  <p class="lp-focus-desc">${c.desc}</p>
                  <a class="lp-focus-actions lp-example" href="${proof.href}" data-example="${proof.slug}">${proof.label}<span aria-hidden="true">↗</span></a>
                  ${deliverablesHtml}
                </div>
              </div>
            </section>
          `;
        }
      )
      .join('');

    const caseCardsHtml = curatedCases
      .map(
        ({ project, videoSrc, posterSrc }, idx) => `
          <article class="lp-zcase-card" data-zcase-idx="${idx}" data-case-slug="${project.slug}" ${posterSrc ? `data-poster-src="${posterSrc}"` : ''}>
            ${
              videoSrc
                ? `<video class="lp-zcase-media" data-video-src="${videoSrc}" muted loop playsinline preload="none"></video>`
                : posterSrc
                ? `<img class="lp-zcase-media" src="${posterSrc}" alt="${i18n.resolve(project.title)}" loading="eager" decoding="async">`
                : ''
            }
            <div class="lp-zcase-dim" aria-hidden="true"></div>
            <div class="lp-zcase-border" aria-hidden="true"></div>
          </article>
        `
      )
      .join('');

    const caseCaptionMeta = curatedCases.map(({ project }) => ({
      slug: project.slug,
      href: router.resolveHref('/work/' + project.slug),
      client: project.client || '',
      title: i18n.resolve(project.title),
    }));

    const methodContext = pt
      ? 'Processo organizado, do primeiro papo ao lançamento.'
      : 'An organized, no-blind-spots process from first call to launch.';

    const methodSteps = pt
      ? [
          {
            num: '01',
            tag: 'PRIMEIRA CONVERSA',
            title: 'Ouvir e identificar a necessidade real.',
            desc: 'Conversamos sem rodeios sobre seu momento, objetivo de negócio e prazos. Identificamos o que realmente destrava resultado antes de propor qualquer produção.',
          },
          {
            num: '02',
            tag: 'SESSÃO DE IMERSÃO',
            title: 'Investigação conjunta e briefing sólido.',
            desc: 'Na nossa Imersão com o time do cliente, aprofundamos produto, público e restrições técnicas para eliminar pontos cegos e fechar um briefing preciso.',
          },
          {
            num: '03',
            tag: 'EXECUÇÃO ESTRUTURADA',
            title: 'Prototipagem cedo, marcos claros e entrega.',
            desc: 'Validamos direção visual e interativa logo no início. Escopo, cronograma e investimento seguem organizados em etapas previsíveis até o lançamento.',
          },
        ]
      : [
          {
            num: '01',
            tag: 'FIRST CONVERSATION',
            title: 'Listen first and pinpoint real needs.',
            desc: 'We align on your goals, market context, and launch constraints upfront—identifying what genuinely moves the needle before proposing heavy production.',
          },
          {
            num: '02',
            tag: 'IMMERSION SESSION',
            title: 'Joint investigation and a rock-solid brief.',
            desc: 'In our focused Immersion session with your team, we map product value, audience friction, and practical constraints to eliminate blind spots before building.',
          },
          {
            num: '03',
            tag: 'STRUCTURED DELIVERY',
            title: 'Early validation and predictable milestones.',
            desc: 'Visual direction and behavior are tested early. Scope, timeline, and budget remain organized in clear stages from kickoff through launch.',
          },
        ];

    const methodSlidesHtml = methodSteps
      .map((st, i) => {
        const stopNum = METHOD_START_STOP + i;
        const labelNum = String(stopNum + 1).padStart(2, '0');
        const isLastMethod = i === methodSteps.length - 1;
        return `
          <section class="lp-slide-panel lp-slide--focus lp-slide--method-light" data-method-slide="${i}" data-stop="${stopNum}">
            <div class="lp-slide-inner">
              <div class="lp-focus-wrap">
                <span class="lp-focus-index">${labelNum} · ${pt ? 'MÉTODO' : 'METHOD'} — ${st.num} · ${st.tag}</span>
                <p class="lp-focus-context">${methodContext}</p>
                <h2 class="lp-focus-title">${st.title}</h2>
                <p class="lp-focus-desc">${st.desc}</p>
                ${
                  isLastMethod
                    ? `<div class="lp-focus-actions"><button type="button" class="ds-btn-pill" data-jump-stop="${SHEET_STOP_INDEX}">${meetingLabel} →</button></div>`
                    : ''
                }
              </div>
            </div>
          </section>
        `;
      })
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

    root.innerHTML = `
      <div class="lp-opening-layer">
        <div class="lp-opening-awards-slot">${laurelsHtml}</div>
        <div class="lp-opening-intro">
          <h1 class="lp-opening-headline">${copy.titleLines.map(line => '<span>' + line + '</span>').join(' ')}</h1>
          <p class="lp-opening-copy">${copy.lead}</p>
        </div>

        <article class="lp-video-card">
          ${pageSpec.portrait
            ? `<img class="lp-video-card__video" src="${pageSpec.portrait}" alt="Fred Breslau" fetchpriority="high">`
            : `<video
            class="lp-video-card__video"
            src="./assets/videos/${pageSpec.videoFile || 'BG-About_Video.webm'}"
            muted
            loop
            playsinline
            autoplay
            preload="auto"
            aria-hidden="true"
          ></video>`}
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
        </article>
      </div>

      ${appSlidesHtml}

      <section class="lp-cases-stage" aria-label="${copy.proofHeadline}">
        <div class="lp-cases-bg" aria-hidden="true">
          <video
            class="lp-cases-bg__video"
            src="./assets/videos/${pageSpec.videoFile || 'BG-About_Video.webm'}"
            muted
            loop
            playsinline
            preload="none"
          ></video>
        </div>
        <div class="lp-cases-subbar">
          <span class="lp-cases-subbar__eyebrow">06–08 · ${copy.proofHeadline}</span>
          <div class="lp-gallery-hud">
            <a href="${caseCaptionMeta[0]?.href || '#'}" class="lp-story-btn" id="lpCaseActiveLink">${creditsLabel}</a>
            <button type="button" class="lp-story-btn" data-jump-stop="${SHEET_STOP_INDEX}">${meetingLabel}</button>
            <span class="lp-gallery-counter" id="lpCaseCounter">01 / ${String(curatedCases.length).padStart(2, '0')}</span>
          </div>
        </div>
        <div class="lp-cases-deck" id="lpCasesDeck">${caseCardsHtml}</div>
        <div class="lp-case-foot-caption" id="lpCaseFootCaption"><span class="lp-case-foot-caption__client" id="lpCaseFootClient">${caseCaptionMeta[0]?.client || ''}</span><span class="lp-case-foot-caption__sep" aria-hidden="true">, </span><span class="lp-case-foot-caption__title" id="lpCaseFootTitle">${caseCaptionMeta[0]?.title || ''}</span></div>
      </section>

      <section class="lp-slide-panel lp-slide--clients" data-stop="${CLIENTS_STOP}">
        <div class="lp-slide-inner">
          <header class="lp-slide-header">
            <span class="lp-slide-kicker">09 · ${pt ? 'MARCAS & PARCEIROS SELECIONADOS' : 'SELECTED BRANDS & PARTNERS'}</span>
            <h2 class="lp-slide-title">${pt ? 'Empresas que confiam nas nossas entregas.' : 'Brands and partners we work with.'}</h2>
          </header>
          <ul class="studio-logos will-reveal">
            ${OJO_STUDIO_INFO.selectedClients
              .map(
                ({ name, logo }, i) =>
                  `<li style="--order:${i}"><img src="${logo}" alt="${name}" width="120" height="120" loading="lazy" decoding="async"></li>`
              )
              .join('')}
          </ul>
        </div>
      </section>

      <div class="lp-method-white-bg" aria-hidden="true"></div>

      ${methodSlidesHtml}

      <div class="ojo-ui lp-scrollbar-layer" data-theme="dark"></div>

      <div class="lp-bottom-hud">
        <span class="lp-scroll-cue">${pt ? 'ROLE PARA AVANÇAR ↓' : 'SCROLL TO MOVE FORWARD ↓'}</span>
      </div>

      <section class="lp-sheet-overlay" tabindex="-1" inert aria-hidden="true">
        <div class="inst-page inst-page--about lp-sheet-page">
          <div class="lp-sheet-topbar">
            <button type="button" class="ds-btn-pill" id="lpBackToSlides">↑ ${pt ? 'Voltar à apresentação' : 'Back to presentation'}</button>
            <span class="ds-body-mono" style="font-size:10px;opacity:0.62;">13 · ${pt ? 'PEDIR UMA CONVERSA' : 'REQUEST A CALL'}</span>
          </div>

          <section class="inst-grid-2col inst-contact-layout" id="lpBriefingSection">
            <div class="inst-block">
              <span class="ds-body-mono inst-kicker">${meetingLabel}</span>
              <h2 class="inst-section-heading">${copy.formHeadline}</h2>
              <p class="ds-body-editorial" style="margin-top:16px;">${copy.formLead}</p>
              ${copy.links ? `<nav class="ds-body-editorial" style="margin-top:20px;display:grid;gap:12px" aria-label="Fred Breslau">${copy.links}</nav>` : ''}
              ${pageSpec.key === 'branding' ? `<nav class="ds-body-editorial" style="margin-top:20px;display:grid;gap:12px" aria-label="${pt ? 'Ideias para marcas' : 'Brand ideas'}">
                <a style="color:inherit" href="${pt ? '/pt' : ''}/insights/motion-branding">${pt ? 'Uma marca em movimento' : 'A brand in motion'} ↗</a>
                <a style="color:inherit" href="${pt ? '/pt' : ''}/insights/festival-identity">${pt ? 'Uma identidade que reage à plateia' : 'An identity that responds to the crowd'} ↗</a>
              </nav>` : ''}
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
                <span class="ds-field__label">${pt ? 'Empresa (opcional)' : 'Company (optional)'}</span>
                <input type="text" name="company" class="ds-input" autocomplete="organization" />
              </label>

              ${renderLeadQualificationHTML({ i18n, draft })}

              <label class="ds-field">
                <span class="ds-field__label">${i18n.t('contact.messageLabel')}</span>
                <textarea name="message" class="ds-textarea" rows="4" placeholder="${copy.prompt}" required></textarea>
              </label>

              <div class="inst-form-actions" id="lpSubmitSlot"></div>
              <p class="ds-body-mono inst-form-feedback" id="lpFormFeedback" hidden></p>
            </form>
          </section>

          <section class="inst-clients-section">
            <span class="ds-body-mono inst-kicker">${pt ? 'OUTRAS SOLUÇÕES' : 'OTHER SOLUTIONS'}</span>
            <div class="lp-other-grid">${otherPracticesHtml}</div>
          </section>

          ${renderInstitutionalFooterHTML(i18n, router, { activePractice: canonicalKey })}
        </div>
      </section>
    `;

    const refs = {
      openingLayerEl: root.querySelector('.lp-opening-layer'),
      awardsEl: root.querySelector('.lp-opening-awards-slot'),
      introEl: root.querySelector('.lp-opening-intro'),
      videoCardEl: root.querySelector('.lp-video-card'),
      bgVideoEl: root.querySelector('.lp-video-card__video'),
      videoFrameEl: root.querySelector('.lp-video-card__frame'),
      h1El: root.querySelector('.lp-video-card__headline--primary'),
      secEl: root.querySelector('.lp-video-card__secondary'),
      appPanels: [...root.querySelectorAll('[data-app-slide]')],
      methodPanels: [...root.querySelectorAll('[data-method-slide]')],
      methodWhiteBgEl: root.querySelector('.lp-method-white-bg'),
      scrollbarLayerEl: root.querySelector('.lp-scrollbar-layer'),
      casesStageEl: root.querySelector('.lp-cases-stage'),
      casesBgVideoEl: root.querySelector('.lp-cases-bg__video'),
      casesDeckEl: root.querySelector('#lpCasesDeck'),
      caseCounterEl: root.querySelector('#lpCaseCounter'),
      caseFootClientEl: root.querySelector('#lpCaseFootClient'),
      caseFootTitleEl: root.querySelector('#lpCaseFootTitle'),
      caseActiveLinkEl: root.querySelector('#lpCaseActiveLink'),
      caseCaptionMeta,
      caseCards: [...root.querySelectorAll('.lp-zcase-card')].map((el) => {
        const video = el.querySelector('video.lp-zcase-media');
        const posterSrc = el.dataset.posterSrc || '';
        const card = {
          wrap: el,
          slug: el.dataset.caseSlug,
          video,
          dim: el.querySelector('.lp-zcase-dim'),
          border: el.querySelector('.lp-zcase-border'),
          ensureLoaded() {
            if (!card.video || card.video.getAttribute('src')) return;
            if (posterSrc) card.video.poster = posterSrc;
            const src = card.video.dataset.videoSrc;
            if (!src) return;
            card.video.preload = 'auto';
            card.video.src = src;
          },
        };
        if (video) {
          video.addEventListener('error', () => {
            if (destroyed || !posterSrc || !video.parentNode) return;
            const fallbackImg = document.createElement('img');
            fallbackImg.className = 'lp-zcase-media';
            fallbackImg.src = posterSrc;
            fallbackImg.alt = card.slug || '';
            fallbackImg.decoding = 'async';
            video.replaceWith(fallbackImg);
            card.video = null;
          });
        }
        return card;
      }),
      clientsPanelEl: root.querySelector('.lp-slide--clients'),
      clientsLogosEl: root.querySelector('.lp-slide--clients .studio-logos'),
      scrollbarHostEl: root.querySelector('.lp-scrollbar-layer'),
      scrollCueEl: root.querySelector('.lp-scroll-cue'),
      sheetOverlayEl: root.querySelector('.lp-sheet-overlay'),
    };

    // Preload initial case video when returning or approaching case section
    if (initialStop >= CASES_START_STOP - 1) {
      const localIdx = clamp(initialStop - CASES_START_STOP, 0, Math.max(0, refs.caseCards.length - 1));
      for (let k = Math.max(0, localIdx - 1); k <= Math.min(refs.caseCards.length - 1, localIdx + 1); k++) {
        refs.caseCards[k]?.ensureLoaded();
      }
    }

    root.querySelectorAll('a[data-example]').forEach(link => {
      link.addEventListener('click', event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        navigateToCaseFromLp(link.dataset.example, Number(link.closest('[data-app-slide]').dataset.stop));
      });
    });

    function navigateToCaseFromLp(slug, stopIndex = navState.anchor) {
      if (!slug) return;
      measure('case_open', { case_slug: slug });
      saveLpReturn({ route: canonicalRoute, stopIndex });
      playSliderClickSound();
      router.navigate('/work/' + slug);
    }

    refs.caseCards.forEach((card) => {
      // Count visible playback once per case, independently of intentional clicks.
      const video = card.video;
      if (video) {
        const milestones = new Set();
        const trackPlayback = () => {
          if (video.paused || document.hidden || card.wrap.style.pointerEvents !== 'auto') return;
          const progress = video.currentTime / video.duration;
          for (const [threshold, event] of [[0,'case_video_start'], [.5,'case_video_half'], [.95,'case_video_95']]) {
            if (progress >= threshold && !milestones.has(event)) {
              milestones.add(event);
              measure(event, { case_slug: card.slug, playback: 'autoplay' });
            }
          }
        };
        video.addEventListener('playing', trackPlayback);
        video.addEventListener('timeupdate', trackPlayback);
      }
      card.wrap.addEventListener('click', () => {
        navigateToCaseFromLp(card.slug);
      });
    });

    refs.caseActiveLinkEl?.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const idx = clamp(Math.round(navState.anchor - CASES_START_STOP), 0, Math.max(0, refs.caseCaptionMeta.length - 1));
      navigateToCaseFromLp(refs.caseCaptionMeta[idx]?.slug);
    });

    const heroActions = root.querySelector('#lpHeroActions');
    const primaryBtn = createCircleCTA({
      label: meetingLabel,
      onClick: () => {
        measure('briefing_click', { placement: 'hero' });
        goToStop(SHEET_STOP_INDEX);
      },
    });
    primaryBtn.addEventListener('pointerenter', () => playSliderHoverSound());

    const secondaryBtn = document.createElement('button');
    secondaryBtn.type = 'button';
    secondaryBtn.className = 'ds-btn-pill';
    secondaryBtn.textContent = `${projectsLabel} ↓`;
    secondaryBtn.addEventListener('pointerenter', () => playSliderHoverSound());
    secondaryBtn.addEventListener('click', () => {
      playSliderClickSound();
      goToStop(CASES_START_STOP);
    });
    heroActions.append(primaryBtn, secondaryBtn);

    root.querySelectorAll('[data-jump-stop]').forEach((btn) => {
      btn.addEventListener('pointerenter', () => playSliderHoverSound());
      btn.addEventListener('click', () => {
        playSliderClickSound();
        if (Number(btn.dataset.jumpStop) === SHEET_STOP_INDEX) {
          const fromCase = !!btn.closest('.lp-cases-stage');
          const index = Math.round(navState.anchor - CASES_START_STOP);
          measure('briefing_click', {
            placement: fromCase ? 'case' : 'method',
            ...(fromCase ? { case_slug: refs.caseCaptionMeta[index]?.slug } : {})
          });
        }
        goToStop(Number(btn.dataset.jumpStop));
      });
    });

    root.querySelectorAll('[data-lp-route]').forEach((link) => {
      link.addEventListener('pointerenter', () => playSliderHoverSound());
      link.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        playSliderClickSound();
        router.navigate(link.dataset.lpRoute);
      });
    });

    root.querySelector('#lpBackToSlides')?.addEventListener('click', () => {
      playSliderClickSound();
      refs.sheetOverlayEl.scrollTo({ top: 0, behavior: 'smooth' });
      goToStop(0);
    });

    const form = root.querySelector('#ojoLpForm');
    const inpName = form.elements.namedItem('name');
    const inpEmail = form.elements.namedItem('email');
    const inpCompany = form.elements.namedItem('company');
    const inpMsg = form.elements.namedItem('message');
    const feedback = root.querySelector('#lpFormFeedback');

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

    const submitBtn = createCircleCTA({ label: i18n.t('contact.sendCta') });
    submitBtn.type = 'submit';
    root.querySelector('#lpSubmitSlot').appendChild(submitBtn);
    bindLeadQualification(form, draft);
    bindContact({ form, feedback, submitBtn, draft, i18n, service: pageSpec.portrait ? undefined : canonicalKey });

    bindInstitutionalFooter(root, router);
    root.querySelectorAll('[data-ft-top]').forEach((topBtn) => {
      topBtn.addEventListener('click', (e) => {
        if (refs.sheetOverlayEl.scrollTop > 24) {
          refs.sheetOverlayEl.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          e.stopImmediatePropagation();
          goToStop(0);
        }
      });
    });

    mountCurvedScrollbar({
      host: refs.scrollbarHostEl,
      chapters: LP_SCROLLBAR_CHAPTERS,
      eventBus: localBus,
      onSelectIndex: (idx) => {
        if (idx < SHEET_STOP_INDEX && refs.sheetOverlayEl) {
          refs.sheetOverlayEl.scrollTop = 0;
        }
        goToStop(idx);
      },
    });

    refs.sheetOverlayEl.addEventListener(
      'scroll',
      () => {
        const topbarEl = document.querySelector('.ojo-global-topbar');
        if (topbarEl) {
          topbarEl.classList.toggle('is-scrolled', refs.sheetOverlayEl.scrollTop > 24);
        }
      },
      { passive: true }
    );

    domRefs = refs;
    localBus.emit('stage:active', { index: navState.anchor });
  }

  function triggerRebound() {
    clearTimeout(navState.reboundTimer);
    if (navState.isSnapping) return;
    navState.rawAccum = 0;
    navState.isRebounding = true;
    navState.tween?.kill();
    navState.tween = gsap.to(navState, {
      pos: navState.anchor,
      duration: DETENT_CFG.reboundDurationSec,
      ease: 'power3.out',
      onComplete: () => {
        navState.pos = navState.anchor;
        navState.isRebounding = false;
      },
    });
  }

  function goToStop(targetIdx, { fromWheel = false } = {}) {
    const clamped = Math.max(0, Math.min(MAX_STOP_INDEX, targetIdx));
    if (clamped === navState.anchor && !navState.isSnapping) {
      triggerRebound();
      return;
    }

    clearTimeout(navState.reboundTimer);
    navState.tween?.kill();

    const prevAnchor = navState.anchor;
    navState.anchor = clamped;
    navState.rawAccum = 0;
    navState.isRebounding = false;
    navState.isSnapping = true;

    if (fromWheel) {
      navState.gestureLocked = true;
      navState.lockReleaseTime = performance.now() + DETENT_CFG.lockCooldownMs;
    }

    playSliderHoverSound();
    localBus.emit('transition:start', { from: { index: prevAnchor }, to: { index: clamped } });
    localBus.emit('stage:active', { index: clamped });

    const dist = Math.abs(clamped - navState.pos);
    const dur = reducedMotion.matches
      ? 0
      : Math.max(0.46, Math.min(0.92, DETENT_CFG.snapDurationSec * (0.85 + Math.min(2, dist) * 0.14)));

    navState.tween = gsap.to(navState, {
      pos: clamped,
      duration: dur,
      ease: slingshotEase,
      onComplete: () => {
        navState.pos = clamped;
        navState.isSnapping = false;
        if (clamped === SHEET_STOP_INDEX && domRefs?.sheetOverlayEl) {
          domRefs.sheetOverlayEl.inert = false;
          domRefs.sheetOverlayEl.focus({ preventScroll: true });
        }
        localBus.emit('stage:active', { index: clamped });
      },
    });
  }

  function feedScrollDelta(rawDeltaPx) {
    const now = performance.now();
    const absD = Math.abs(rawDeltaPx);
    const dtWheel = now - navState.lastWheelTime;

    if (navState.gestureLocked) {
      if (now < navState.lockReleaseTime) {
        navState.lastWheelTime = now;
        navState.lastAbsDelta = absD;
        return;
      }
      const isFreshFlick = dtWheel > 115 || absD > navState.lastAbsDelta * 1.35 + 8;
      navState.lastWheelTime = now;
      navState.lastAbsDelta = absD;
      if (!isFreshFlick) return;
      navState.gestureLocked = false;
    }

    navState.lastWheelTime = now;
    navState.lastAbsDelta = absD;

    if (navState.isSnapping) return;
    if (navState.isRebounding) {
      navState.tween?.kill();
      navState.isRebounding = false;
    }
    if (navState.rawAccum !== 0 && Math.sign(rawDeltaPx) !== Math.sign(navState.rawAccum)) {
      navState.rawAccum = 0;
    }

    navState.rawAccum += rawDeltaPx;
    const dir = Math.sign(navState.rawAccum);
    const candidate = navState.anchor + dir;

    if (candidate < 0 || candidate > MAX_STOP_INDEX) {
      navState.rawAccum = clamp(
        navState.rawAccum,
        -DETENT_CFG.breakThresholdPx * 0.5,
        DETENT_CFG.breakThresholdPx * 0.5
      );
      clearTimeout(navState.reboundTimer);
      navState.reboundTimer = setTimeout(triggerRebound, DETENT_CFG.reboundDelayMs);
      return;
    }

    if (Math.abs(navState.rawAccum) >= DETENT_CFG.breakThresholdPx) {
      goToStop(candidate, { fromWheel: true });
      return;
    }

    clearTimeout(navState.reboundTimer);
    navState.reboundTimer = setTimeout(triggerRebound, DETENT_CFG.reboundDelayMs);
  }

  buildDOM();
  requestAnimationFrame(() => {
    if (!destroyed) root.classList.add('is-revealed');
  });

  if (!reducedMotion.matches && !hasRestoredStop) {
    gsap.to(navState, {
      introProgress: 1,
      duration: 1.35,
      delay: 0.15,
      ease: 'power3.out',
      onComplete: () => {
        enterDone = true;
      },
    });
  } else {
    navState.introProgress = 1;
    enterDone = true;
  }

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointerMove = (e) => {
    pointer.tx = (e.clientX / (window.innerWidth || 1440)) * 2 - 1;
    pointer.ty = -((e.clientY / (window.innerHeight || 900)) * 2 - 1);
  };

  const onWheel = (e) => {
    if (document.body.classList.contains('ojo-debug-open')) return;
    const sheet = domRefs?.sheetOverlayEl;
    if (navState.anchor === SHEET_STOP_INDEX && !navState.isSnapping && sheet) {
      if (e.deltaY < 0 && sheet.scrollTop <= 2) {
        e.preventDefault();
        feedScrollDelta(e.deltaY);
      }
      return;
    }
    e.preventDefault();
    const rawPx = e.deltaMode === 1 ? e.deltaY * 38 : clamp(e.deltaY, -135, 135);
    if (Math.abs(rawPx) >= 0.5) feedScrollDelta(rawPx);
  };

  let touchLastY = null;
  const onTouchStart = (e) => {
    touchLastY = e.touches?.[0]?.clientY ?? null;
  };
  const onTouchMove = (e) => {
    if (touchLastY === null) return;
    const y = e.touches?.[0]?.clientY ?? touchLastY;
    const dy = (touchLastY - y) * 1.55;
    touchLastY = y;

    const sheet = domRefs?.sheetOverlayEl;
    if (navState.anchor === SHEET_STOP_INDEX && !navState.isSnapping && sheet) {
      if (dy < 0 && sheet.scrollTop <= 2) feedScrollDelta(dy);
      return;
    }
    feedScrollDelta(dy);
  };

  const onKeyDown = (e) => {
    if (document.body.classList.contains('ojo-debug-open')) return;
    if (e.target?.closest?.('input, textarea, select')) return;
    const sheet = domRefs?.sheetOverlayEl;
    if (navState.anchor === SHEET_STOP_INDEX && e.key !== 'Escape' && sheet) {
      if (sheet.scrollTop > 2 || !['ArrowUp', 'PageUp'].includes(e.key)) return;
    }
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      goToStop(navState.anchor + 1);
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      goToStop(navState.anchor - 1);
    } else if (e.key === 'Escape' && navState.anchor === SHEET_STOP_INDEX && sheet) {
      e.preventDefault();
      sheet.scrollTop = 0;
      goToStop(SHEET_STOP_INDEX - 1);
    }
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('touchstart', onTouchStart, { passive: true });
  window.addEventListener('touchmove', onTouchMove, { passive: true });
  window.addEventListener('keydown', onKeyDown);

  const offLang = i18n.onChange(() => {
    lastMethodLight = null;
    buildDOM();
    if (navState.anchor === SHEET_STOP_INDEX && domRefs?.sheetOverlayEl) {
      domRefs.sheetOverlayEl.inert = false;
    }
  });

  function renderPanelVisibility(panelEl, stopIdx, pos) {
    if (!panelEl) return;
    const d = stopIdx - pos;
    const absD = Math.abs(d);
    const alpha = Math.max(0, 1 - absD * 1.65);
    panelEl.style.opacity = alpha.toFixed(3);
    panelEl.style.transform = `translate3d(0, ${(d * 42).toFixed(1)}px, 0)`;
    const interactive = alpha > 0.55;
    panelEl.classList.toggle('is-interactive', interactive);
    panelEl.classList.toggle('is-revealed', absD < 0.45);
    panelEl.inert = !interactive;
  }

  let lastMethodLight = null;
  function animate() {
    if (destroyed) return;
    rafId = requestAnimationFrame(animate);

    pointer.x += (pointer.tx - pointer.x) * 0.08;
    pointer.y += (pointer.ty - pointer.y) * 0.08;

    const pos = navState.pos;
    if (!domRefs) return;

    const {
      openingLayerEl,
      awardsEl,
      introEl,
      videoCardEl,
      bgVideoEl,
      videoFrameEl,
      h1El,
      secEl,
      diagramPanelEl: _unusedDiagram,
      appPanels,
      methodPanels,
      methodWhiteBgEl,
      scrollbarLayerEl,
      casesStageEl,
      casesBgVideoEl,
      casesDeckEl,
      caseCounterEl,
      caseFootClientEl,
      caseFootTitleEl,
      caseActiveLinkEl,
      caseCaptionMeta,
      caseCards,
      clientsPanelEl,
      clientsLogosEl,
      scrollCueEl,
      sheetOverlayEl,
    } = domRefs;

    // 1. Opening Layer + Expanding Video Card (Stops 0 -> 1 -> 2)
    const enterT = enterDone ? 1 : navState.introProgress;
    const expandP = clamp01(pos);
    const exitP = clamp01(pos - 1);
    const openingAlpha = 1 - smoothstep(0.65, 1.0, exitP);

    openingLayerEl.style.opacity = openingAlpha.toFixed(3);
    openingLayerEl.style.transform = `translate3d(0, ${(-exitP * 40).toFixed(1)}px, 0)`;
    openingLayerEl.style.pointerEvents = openingAlpha > 0.15 ? 'auto' : 'none';
    if (openingAlpha > 0.05 && bgVideoEl.paused === true && !reducedMotion.matches) {
      bgVideoEl.play().catch(() => {});
    } else if (openingAlpha <= 0.05 && bgVideoEl.paused === false) {
      bgVideoEl.pause();
    }

    const introFade = 1 - smoothstep(0.05, 0.55, expandP);
    const introLift = -expandP * 70;
    if (awardsEl) {
      awardsEl.style.opacity = introFade.toFixed(3);
      awardsEl.style.transform = `translateX(-50%) translate3d(0, ${(introLift * 0.6).toFixed(1)}px, 0)`;
    }
    introEl.style.opacity = introFade.toFixed(3);
    introEl.style.transform = `translate3d(0, ${introLift.toFixed(1)}px, 0)`;

    const vw = window.innerWidth || 1440;
    const vh = window.innerHeight || 900;
    const u = vw / 80;
    const isNarrow = vw <= 960;
    const widthStart = isNarrow ? vw - 24 : 72 * u;
    const widthEnd = vw;
    const cardW = widthStart + (widthEnd - widthStart) * expandP;

    const heightCollapsed = Math.max(320, vh * 0.58);
    const heightExpanded = vh;
    const cardH = heightCollapsed + (heightExpanded - heightCollapsed) * expandP;

    const minClearTop = introEl.offsetTop + introEl.offsetHeight + 22 - (vh - cardH);
    const restingPx = isNarrow
      ? introEl.offsetTop + introEl.offsetHeight + Math.max(24, vh * 0.045) - (vh - heightCollapsed)
      : Math.max(0.42 * cardH - 3 * u, minClearTop);
    const entryPx = restingPx + (1 - enterT) * (cardH * 0.72);
    const cardYPx = entryPx * (1 - expandP) - exitP * (cardH * 1.12);
    const radius = 12 * (1 - expandP);

    videoCardEl.style.width = `${cardW.toFixed(1)}px`;
    videoCardEl.style.height = `${cardH.toFixed(1)}px`;
    videoCardEl.style.borderRadius = `${radius.toFixed(1)}px`;
    videoCardEl.style.transform = `translate3d(-50%, ${cardYPx.toFixed(1)}px, 0)`;

    const blurPx = 18 * (1 - smoothstep(0.1, 0.85, expandP));
    const scaleVideo = 1.08 - 0.08 * expandP;
    bgVideoEl.style.filter = pageSpec.portrait ? "brightness(0.82)" : `blur(${blurPx.toFixed(1)}px) brightness(${(0.76 + 0.14 * expandP).toFixed(2)})`;
    bgVideoEl.style.transform = `scale(${scaleVideo.toFixed(3)})`;

    videoFrameEl.style.opacity = smoothstep(0.35, 0.9, expandP).toFixed(3);

    const h1Fade = 1 - smoothstep(0.28, 0.62, expandP);
    const h2Fade = smoothstep(0.45, 0.85, expandP);
    h1El.style.opacity = h1Fade.toFixed(3);
    h1El.style.transform = `translate3d(0, ${(-expandP * 14).toFixed(1)}px, 0)`;
    secEl.style.opacity = h2Fade.toFixed(3);
    secEl.style.transform = `translate3d(0, ${((1 - h2Fade) * 14).toFixed(1)}px, 0)`;
    const secInteractive = h2Fade > 0.6 && exitP < 0.25;
    secEl.classList.toggle('is-interactive', secInteractive);
    secEl.inert = !secInteractive;

    // 2. Slides 03-05: Aplicações individuais (um foco por slide)
    appPanels.forEach((panel, i) => {
      renderPanelVisibility(panel, APPS_START_STOP + i, pos);
    });

    // 3. Slides 06-08: Túnel óptico idêntico ao Portfolio /work
    const casesFadeIn = smoothstep(CASES_START_STOP - 0.85, CASES_START_STOP - 0.15, pos);
    const casesFadeOut = 1 - smoothstep(CLIENTS_STOP - 0.85, CLIENTS_STOP - 0.15, pos);
    const casesAlpha = casesFadeIn * casesFadeOut;
    casesStageEl.style.opacity = casesAlpha.toFixed(3);
    const casesActive = casesAlpha > 0.4;
    casesStageEl.classList.toggle('is-interactive', casesActive);
    casesStageEl.inert = !casesActive;

    if (casesBgVideoEl) {
      if (casesAlpha > 0.05 && casesBgVideoEl.paused && !reducedMotion.matches) {
        casesBgVideoEl.play().catch(() => {});
      } else if (casesAlpha <= 0.05 && !casesBgVideoEl.paused) {
        casesBgVideoEl.pause();
      }
    }

    const activeCaseLocal = clamp(Math.round(navState.anchor - CASES_START_STOP), 0, Math.max(0, caseCards.length - 1));
    if (caseCounterEl && caseCards.length) {
      caseCounterEl.textContent = `${String(activeCaseLocal + 1).padStart(2, '0')} / ${String(caseCards.length).padStart(2, '0')}`;
    }
    const activeCaption = caseCaptionMeta[activeCaseLocal];
    if (activeCaption) {
      if (caseFootClientEl && caseFootClientEl.textContent !== activeCaption.client) {
        caseFootClientEl.textContent = activeCaption.client;
      }
      if (caseFootTitleEl && caseFootTitleEl.textContent !== activeCaption.title) {
        caseFootTitleEl.textContent = activeCaption.title;
      }
      if (caseActiveLinkEl && caseActiveLinkEl.getAttribute('href') !== activeCaption.href) {
        caseActiveLinkEl.setAttribute('href', activeCaption.href);
      }
    }

    const g = pos - CASES_START_STOP + 1;
    if (casesDeckEl) {
      casesDeckEl.style.backgroundColor = `rgba(6,7,10,${(0.64 * clamp01(g)).toFixed(3)})`;
    }

    if (pos >= CASES_START_STOP - 1.5 && pos <= CLIENTS_STOP) {
      for (let k = Math.max(0, activeCaseLocal - 1); k <= Math.min(caseCards.length - 1, activeCaseLocal + 1); k++) {
        caseCards[k]?.ensureLoaded();
      }
    }

    const FRAME_SCALE = vw <= 760 ? 0.84 : 0.65;
    caseCards.forEach((item, i) => {
      const phase = g - i;
      if (phase <= 0 || phase >= 3 || casesAlpha <= 0.01) {
        item.wrap.style.visibility = 'hidden';
        item.wrap.style.opacity = '0';
        if (item.video && !item.video.paused) item.video.pause();
        return;
      }

      item.ensureLoaded();

      const enter = clamp01(phase);
      const back = clamp01(phase - 1);
      const fade = clamp01(phase - 2);
      const depth = -840 * (1 - enter) - 380 * back - 140 * fade;
      const scale = FRAME_SCALE + (1.38 - FRAME_SCALE) * back + 0.18 * fade;

      item.wrap.style.visibility = 'visible';
      item.wrap.style.opacity = (enter * (1 - fade)).toFixed(3);
      item.wrap.style.zIndex = String(10 + i);
      item.wrap.style.transform = `perspective(1200px) translateZ(${depth.toFixed(1)}px) scale(${scale.toFixed(4)})`;
      item.wrap.style.borderRadius = `${(8 * (1 - back)).toFixed(1)}px`;
      item.wrap.style.pointerEvents = back < 0.35 && enter > 0.65 && casesActive ? 'auto' : 'none';
      if (item.dim) item.dim.style.opacity = (0.64 * back + 0.2 * fade).toFixed(3);
      if (item.border) item.border.style.opacity = (1 - back).toFixed(3);

      if (item.video) {
        if (back < 0.4 && enter > 0.5 && casesActive && !reducedMotion.matches) {
          if (item.video.paused) item.video.play().catch(() => {});
        } else if (!item.video.paused) {
          item.video.pause();
        }
      }
    });

    // 4. Slide 09: Clientes em tela cheia estilo About
    renderPanelVisibility(clientsPanelEl, CLIENTS_STOP, pos);
    if (clientsLogosEl) {
      clientsLogosEl.classList.toggle('is-revealed', Math.abs(pos - CLIENTS_STOP) < 0.55);
    }

    // 5. Slides 10-12: Método individualizado em fundo branco (antes do rodapé escuro)
    const methodBgFadeIn = smoothstep(METHOD_START_STOP - 0.65, METHOD_START_STOP - 0.12, pos);
    if (methodWhiteBgEl) {
      methodWhiteBgEl.style.opacity = methodBgFadeIn.toFixed(3);
    }
    const sheetProgress = clamp01(pos - (SHEET_STOP_INDEX - 1));
    const isMethodLightDominant = pos >= METHOD_START_STOP - 0.42 && sheetProgress < 0.38;
    if (lastMethodLight !== isMethodLightDominant) {
      lastMethodLight = isMethodLightDominant;
      const nextTheme = isMethodLightDominant ? 'light' : 'dark';
      if (scrollbarLayerEl) scrollbarLayerEl.dataset.theme = nextTheme;
      document.body.dataset.cursorTheme = nextTheme;
      eventBus.emit('topbar:theme', { theme: nextTheme });
    }
    methodPanels.forEach((panel, i) => {
      renderPanelVisibility(panel, METHOD_START_STOP + i, pos);
    });

    // 6. Cue inferior + Sheet final Request a Call (Stop 12 / Slide 13)
    scrollCueEl.style.opacity = pos < 0.15 ? '1' : '0';

    const sheetY = (1 - sheetProgress) * 100;
    const sheetVisible = sheetProgress > 0.005;
    sheetOverlayEl.style.visibility = sheetVisible ? 'visible' : 'hidden';
    sheetOverlayEl.style.transform = sheetProgress === 1 ? 'none' : `translate3d(0, ${sheetY.toFixed(2)}%, 0)`;
    sheetOverlayEl.setAttribute('aria-hidden', String(sheetProgress < 0.5));
    sheetOverlayEl.inert = sheetProgress < 0.5;
  }

  animate();

  return () => {
    destroyed = true;
    if (rafId !== null) cancelAnimationFrame(rafId);
    clearTimeout(navState.reboundTimer);
    navState.tween?.kill();
    offLang?.();
    localListeners.clear();

    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('wheel', onWheel);
    window.removeEventListener('touchstart', onTouchStart);
    window.removeEventListener('touchmove', onTouchMove);
    window.removeEventListener('keydown', onKeyDown);

    document.body.classList.remove('is-spatial-lp-active');
    document.body.dataset.cursorTheme = 'dark';
    eventBus.emit('topbar:theme', { theme: 'dark' });
    document.querySelector('.ojo-global-topbar')?.classList.remove('is-scrolled');

    metadata.forEach((m, i) => {
      m.content = originalMeta[i];
    });
    root.remove();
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

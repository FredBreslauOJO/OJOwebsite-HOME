import { gsap } from 'gsap';
import { measure } from '../core/analytics.js';
import { bindContact } from '../core/contact.js';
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
  experiential: EXPERIENTIAL_LP_DATA,
  cgi: CGI_LP_DATA,
  digital: WEBSITES_LP_DATA,
  websites: WEBSITES_LP_DATA,
  branding: BRANDING_LP_DATA,
};

LOCALES['pt-BR'].lpZ = {
  s01: { hoverLabel: '01 · VISÃO GERAL', title: 'Visão Geral' },
  s02: { hoverLabel: '02 · CONCEITO', title: 'Conceito' },
  s03: { hoverLabel: '03 · VALOR', title: 'Arquitetura de Valor' },
  s04: { hoverLabel: '04 · APLICAÇÕES', title: 'Aplicações' },
  s05: { hoverLabel: '05 · CASE 01', title: 'Case 01' },
  s06: { hoverLabel: '06 · CASE 02', title: 'Case 02' },
  s07: { hoverLabel: '07 · CASE 03', title: 'Case 03' },
  s08: { hoverLabel: '08 · MARCAS', title: 'Marcas & Clientes' },
  s09: { hoverLabel: '09 · MÉTODO & CALL', title: 'Método & Request a Call' },
};

LOCALES.en.lpZ = {
  s01: { hoverLabel: '01 · OVERVIEW', title: 'Overview' },
  s02: { hoverLabel: '02 · CONCEPT', title: 'Concept' },
  s03: { hoverLabel: '03 · VALUE', title: 'Value Architecture' },
  s04: { hoverLabel: '04 · APPLICATIONS', title: 'Applications' },
  s05: { hoverLabel: '05 · CASE 01', title: 'Case 01' },
  s06: { hoverLabel: '06 · CASE 02', title: 'Case 02' },
  s07: { hoverLabel: '07 · CASE 03', title: 'Case 03' },
  s08: { hoverLabel: '08 · BRANDS', title: 'Brands & Partners' },
  s09: { hoverLabel: '09 · METHOD & CALL', title: 'Method & Request a Call' },
};

const LP_SCROLLBAR_CHAPTERS = [
  { index: 0, num: '01', id: 'lp-overview', i18nPrefix: 'lpZ.s01' },
  { index: 1, num: '02', id: 'lp-concept', i18nPrefix: 'lpZ.s02' },
  { index: 2, num: '03', id: 'lp-value', i18nPrefix: 'lpZ.s03' },
  { index: 3, num: '04', id: 'lp-solutions', i18nPrefix: 'lpZ.s04' },
  { index: 4, num: '05', id: 'lp-case-1', i18nPrefix: 'lpZ.s05' },
  { index: 5, num: '06', id: 'lp-case-2', i18nPrefix: 'lpZ.s06' },
  { index: 6, num: '07', id: 'lp-case-3', i18nPrefix: 'lpZ.s07' },
  { index: 7, num: '08', id: 'lp-clients', i18nPrefix: 'lpZ.s08' },
  { index: 8, num: '09', id: 'lp-method-call', i18nPrefix: 'lpZ.s09' },
];

const DIAGRAM_STOP = 2;
const SOLUTIONS_STOP = 3;
const CASES_START_STOP = 4;
const CLIENTS_STOP = 7;
const SHEET_STOP_INDEX = 8;
const MAX_STOP_INDEX = 8;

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
      top: calc(clamp(162px, 19svh, 240px) + (1 * var(--u)));
      left: var(--ds-page-margin-x, calc(4 * var(--u)));
      right: var(--ds-page-margin-x, calc(4 * var(--u)));
      display: grid;
      grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.80fr);
      gap: clamp(24px, calc(4 * var(--u)), 84px);
      align-items: center;
      will-change: transform, opacity;
      transform-origin: center top;
    }

    .lp-opening-headline {
      margin: 0;
      font-family: var(--ds-font-display);
      font-weight: 400;
      font-size: clamp(28px, min(calc(2.65 * var(--u)), 5.2svh), 64px);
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

    /* Slide 03: Diagrama em Paralaxe com linhas finas (inspirado em Ana Couto) */
    .lp-diagram-stage {
      position: relative;
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr) minmax(0, 1fr);
      gap: clamp(18px, calc(2.8 * var(--u)), 52px);
      align-items: center;
      padding: clamp(24px, calc(2.6 * var(--u)), 48px) 0;
    }

    .lp-diagram-svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      overflow: visible;
    }

    .lp-diagram-line {
      fill: none;
      stroke: rgba(243, 240, 234, 0.18);
      stroke-width: 1;
      vector-effect: non-scaling-stroke;
      stroke-dasharray: 420;
      stroke-dashoffset: 420;
      transition: stroke-dashoffset 1.15s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .lp-diagram-line--gold {
      stroke: rgba(229, 169, 112, 0.56);
    }

    .lp-diagram-orbit {
      fill: none;
      stroke: rgba(229, 169, 112, 0.36);
      stroke-width: 1;
      vector-effect: non-scaling-stroke;
      stroke-dasharray: 1200;
      stroke-dashoffset: 1200;
      transition: stroke-dashoffset 1.3s cubic-bezier(0.22, 1, 0.36, 1) 0.12s;
    }

    .lp-slide-panel.is-revealed .lp-diagram-line,
    .lp-slide-panel.is-revealed .lp-diagram-orbit {
      stroke-dashoffset: 0;
    }

    .lp-diagram-col {
      position: relative;
      z-index: 2;
      display: flex;
      flex-direction: column;
      gap: clamp(12px, calc(1.1 * var(--u)), 18px);
      will-change: transform;
    }

    .lp-diagram-col--center {
      align-items: center;
      text-align: center;
      padding: clamp(22px, calc(2.2 * var(--u)), 40px) clamp(14px, calc(1.5 * var(--u)), 28px);
    }

    .lp-diagram-col-label {
      font-family: var(--ds-font-mono);
      font-size: 9.5px;
      letter-spacing: 0.20em;
      text-transform: uppercase;
      color: var(--ds-accent-primary, #e5a970);
    }

    .lp-diagram-list {
      margin: 0;
      padding: 0;
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: clamp(10px, calc(0.95 * var(--u)), 16px);
    }

    .lp-diagram-item {
      position: relative;
      padding: 12px 0 12px 16px;
      border-left: 1px solid rgba(243, 240, 234, 0.20);
      font-family: var(--ds-font-sans);
      font-size: clamp(13px, calc(0.78 * var(--u)), 17px);
      line-height: 1.46;
      color: rgba(243, 240, 234, 0.84);
      opacity: 0;
      transform: translate3d(0, 14px, 0);
      transition: opacity 0.65s ease, transform 0.72s cubic-bezier(0.22, 1, 0.36, 1);
      transition-delay: calc(0.12s + var(--d-idx, 0) * 0.1s);
    }

    .lp-diagram-item::before {
      content: '';
      position: absolute;
      left: -3px;
      top: 18px;
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: #e5a970;
    }

    .lp-diagram-col--right .lp-diagram-item {
      border-left-color: rgba(229, 169, 112, 0.42);
      color: #f3f0ea;
    }

    .lp-diagram-nodes {
      margin: 6px 0 0;
      padding: 0;
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 9px;
      width: 100%;
      max-width: 26ch;
    }

    .lp-diagram-node {
      padding: 7px 14px;
      border-bottom: 1px solid rgba(243, 240, 234, 0.14);
      font-family: var(--ds-font-display);
      font-size: clamp(16px, calc(1.02 * var(--u)), 22px);
      line-height: 1.25;
      color: #ffffff;
      opacity: 0;
      transform: translate3d(0, 10px, 0);
      transition: opacity 0.6s ease, transform 0.68s cubic-bezier(0.22, 1, 0.36, 1);
      transition-delay: calc(0.20s + var(--d-idx, 0) * 0.11s);
    }

    .lp-diagram-node:last-child {
      border-bottom: 0;
    }

    .lp-slide-panel.is-revealed .lp-diagram-item,
    .lp-slide-panel.is-revealed .lp-diagram-node {
      opacity: 1;
      transform: none;
    }

    /* Slide 04: Aplicações práticas */
    .lp-solutions-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: clamp(16px, calc(1.5 * var(--u)), 28px);
    }

    .lp-solution-card {
      padding: clamp(22px, calc(2 * var(--u)), 36px);
      border-top: 1px solid rgba(243, 240, 234, 0.22);
      background: rgba(12, 13, 17, 0.54);
      backdrop-filter: blur(4px);
      display: flex;
      flex-direction: column;
      gap: 12px;
      opacity: 0;
      transform: translate3d(0, 20px, 0);
      transition: opacity 0.68s ease, transform 0.76s cubic-bezier(0.22, 1, 0.36, 1);
      transition-delay: calc(0.08s + var(--s-idx, 0) * 0.1s);
    }

    .lp-slide-panel.is-revealed .lp-solution-card {
      opacity: 1;
      transform: none;
    }

    .lp-solution-card h3 {
      margin: 0;
      font-family: var(--ds-font-display);
      font-weight: 400;
      font-size: clamp(20px, calc(1.38 * var(--u)), 28px);
      line-height: 1.15;
      color: #f3f0ea;
    }

    .lp-solution-card p {
      margin: 0;
      font-family: var(--ds-font-sans);
      font-size: clamp(13.5px, calc(0.76 * var(--u)), 16.5px);
      line-height: 1.54;
      color: rgba(243, 240, 234, 0.76);
    }

    /* Slides 05-07: Cases no formato Portfolio com cards que vão pra trás em profundidade Z */
    .lp-cases-stage {
      position: fixed;
      inset: 0;
      z-index: 8;
      pointer-events: none;
      opacity: 0;
      perspective: 1200px;
      perspective-origin: 50% 50%;
      will-change: opacity;
    }

    .lp-cases-stage.is-interactive {
      pointer-events: auto;
    }

    .lp-cases-hud {
      position: absolute;
      top: clamp(78px, 8.2svh, 118px);
      left: var(--ds-page-margin-x, calc(4 * var(--u)));
      right: calc(8 * var(--u));
      z-index: 12;
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 20px;
      pointer-events: none;
    }

    .lp-cases-hud-title {
      margin: 0;
      font-family: var(--ds-font-display);
      font-weight: 400;
      font-size: clamp(24px, calc(1.8 * var(--u)), 38px);
      line-height: 1.08;
      color: #f3f0ea;
    }

    .lp-cases-counter {
      font-family: var(--ds-font-mono);
      font-size: 11px;
      letter-spacing: 0.2em;
      color: var(--ds-accent-primary, #e5a970);
      white-space: nowrap;
    }

    .lp-cases-deck {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      perspective: 1200px;
      transform-style: preserve-3d;
    }

    .lp-zcase-card {
      position: absolute;
      width: clamp(310px, calc(58 * var(--u)), 1180px);
      aspect-ratio: 16 / 9;
      max-height: 68svh;
      overflow: hidden;
      border-radius: 10px;
      background: #0d1016;
      visibility: hidden;
      opacity: 0;
      transform-origin: center center;
      box-shadow: 0 36px 96px rgba(0, 0, 0, 0.72);
      will-change: transform, opacity;
      margin-top: clamp(28px, 3svh, 52px);
    }

    .lp-zcase-media {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .lp-zcase-scrim {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(7, 8, 12, 0.14) 0%, rgba(7, 8, 12, 0.34) 48%, rgba(7, 8, 12, 0.90) 100%);
      pointer-events: none;
    }

    .lp-zcase-dim {
      position: absolute;
      inset: 0;
      background: #06070a;
      opacity: 0;
      pointer-events: none;
    }

    .lp-zcase-border {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      border: 1px solid rgba(229, 169, 112, 0.42);
      pointer-events: none;
    }

    .lp-zcase-body {
      position: relative;
      z-index: 3;
      height: 100%;
      padding: clamp(20px, calc(2.4 * var(--u)), 42px);
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      align-items: flex-start;
      gap: 10px;
    }

    .lp-zcase-meta {
      font-family: var(--ds-font-mono);
      font-size: 10px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: var(--ds-accent-primary, #e5a970);
    }

    .lp-zcase-title {
      margin: 0;
      font-family: var(--ds-font-display);
      font-weight: 400;
      font-size: clamp(24px, calc(2.1 * var(--u)), 46px);
      line-height: 1.08;
      color: #ffffff;
    }

    .lp-zcase-brief {
      margin: 0;
      max-width: 56ch;
      font-family: var(--ds-font-sans);
      font-size: clamp(13px, calc(0.78 * var(--u)), 17px);
      line-height: 1.48;
      color: rgba(243, 240, 234, 0.86);
    }

    .lp-zcase-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      margin-top: 8px;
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

    /* Slide 09: Sheet final Método / Imersão + Request a Call */
    .lp-sheet-overlay {
      position: fixed;
      inset: 0;
      z-index: 22;
      background: rgba(9, 10, 13, 0.82);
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
        top: 162px;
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
      .lp-video-card__copy {
        left: 22px;
        width: calc(100% - 44px);
        max-width: calc(100% - 44px);
      }
      .lp-diagram-stage,
      .lp-solutions-grid,
      .lp-method-grid,
      .lp-other-grid {
        grid-template-columns: 1fr;
      }
      .lp-diagram-col--center {
        border-radius: 16px;
      }
      .lp-diagram-svg {
        display: none;
      }
      .lp-slide-panel {
        justify-content: flex-start;
        overflow-y: auto;
      }
      .lp-zcase-card {
        width: calc(100vw - 32px);
        aspect-ratio: 4 / 5;
        max-height: 66dvh;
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

  const canonical = document.querySelector('link[rel="canonical"]') || document.createElement('link');
  canonical.rel = 'canonical';
  canonical.href = 'https://www.ojo-studio.com' + OJO_PRACTICE_LINKS.find((p) => p.key === canonicalKey).route;
  document.head.append(canonical);
  const metadata = [
    ...document.head.querySelectorAll(
      'meta[name="description"],meta[property="og:description"],meta[name="twitter:description"],meta[property="og:title"],meta[name="twitter:title"],meta[property="og:url"]'
    ),
  ];
  const originalMeta = metadata.map((m) => m.dataset.original || m.content);

  const draft = { name: '', email: '', company: '', message: '' };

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

  const navState = {
    anchor: 0,
    pos: 0,
    rawAccum: 0,
    isSnapping: false,
    isRebounding: false,
    gestureLocked: false,
    lockReleaseTime: 0,
    lastWheelTime: 0,
    lastAbsDelta: 0,
    reboundTimer: null,
    tween: null,
    introProgress: reducedMotion.matches ? 1 : 0,
  };

  let destroyed = false;
  let rafId = null;
  let domRefs = null;
  let enterDone = false;

  const slingshotEase = (x) => {
    const c1 = 1.05;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  };

  function buildDOM() {
    const lang = getLang(i18n);
    const pt = lang === 'pt-BR';
    const copy = pageSpec[lang];
    const vd = copy.valueDiagram;
    const curatedCases = resolveCuratedCases(pageSpec.cases);

    document.title = copy.docTitle;
    metadata.forEach((m) => {
      const key = m.name || m.getAttribute('property');
      m.content = key.endsWith('description') ? copy.lead : key === 'og:url' ? canonical.href : copy.docTitle;
    });

    const laurelsHtml = renderAwardsLaurelsHTML({ extraClass: 'lp-opening-awards' });
    const meetingLabel = pt ? 'Pedir uma conversa' : 'Request a call';
    const projectsLabel = pt ? 'Ver cases' : 'Explore cases';
    const creditsLabel = pt ? 'Ver case completo ↗' : 'View case study ↗';

    const solutionsHtml = copy.applications
      .map(
        (c, i) => `
          <article class="lp-solution-card" style="--s-idx:${i}">
            <span class="inst-cap-num">${c.num}</span>
            <h3>${c.title}</h3>
            <p>${c.desc}</p>
          </article>
        `
      )
      .join('');

    const caseCardsHtml = curatedCases
      .map(
        ({ project, videoSrc, posterSrc }, idx) => `
          <article class="lp-zcase-card" data-zcase-idx="${idx}">
            ${
              videoSrc
                ? `<video class="lp-zcase-media" data-video-src="${videoSrc}" ${posterSrc ? `poster="${posterSrc}"` : ''} muted loop playsinline preload="none"></video>`
                : posterSrc
                ? `<img class="lp-zcase-media" src="${posterSrc}" alt="${i18n.resolve(project.title)}" loading="lazy" decoding="async">`
                : ''
            }
            <div class="lp-zcase-scrim" aria-hidden="true"></div>
            <div class="lp-zcase-dim" aria-hidden="true"></div>
            <div class="lp-zcase-border" aria-hidden="true"></div>
            <div class="lp-zcase-body">
              <span class="lp-zcase-meta">${project.client || ''} · ${project.year || ''} · ${i18n.resolve(project.scope)}</span>
              <h3 class="lp-zcase-title">${i18n.resolve(project.title)}</h3>
              <p class="lp-zcase-brief">${i18n.resolve(project.selectorBrief)}</p>
              <div class="lp-zcase-actions">
                <a href="${router.resolveHref('/work/' + project.slug)}" class="ds-btn-pill" data-lp-route="/work/${project.slug}">${creditsLabel}</a>
                <button type="button" class="ds-btn-pill" data-jump-stop="${SHEET_STOP_INDEX}">${meetingLabel}</button>
              </div>
            </div>
          </article>
        `
      )
      .join('');

    const methodSteps = pt
      ? [
          {
            num: '01 · PRIMEIRA CONVERSA',
            title: 'Ouvir e identificar a necessidade real',
            desc: 'Conversamos sem rodeios sobre seu momento, objetivo de negócio e prazos. Identificamos o que realmente destrava resultado antes de propor qualquer produção.',
          },
          {
            num: '02 · SESSÃO DE IMERSÃO',
            title: 'Investigação conjunta e briefing sólido',
            desc: 'Na nossa Imersão com o time do cliente, aprofundamos produto, público e restrições técnicas para eliminar pontos cegos e fechar um briefing preciso.',
          },
          {
            num: '03 · EXECUÇÃO ESTRUTURADA',
            title: 'Prototipagem cedo, marcos claros e entrega',
            desc: 'Validamos direção visual e interativa logo no início. Escopo, cronograma e investimento seguem organizados em etapas previsíveis até o lançamento.',
          },
        ]
      : [
          {
            num: '01 · FIRST CONVERSATION',
            title: 'Listen and pinpoint real needs',
            desc: 'We listen to your goals, audience context, and launch constraints first—identifying what genuinely moves the needle before proposing production.',
          },
          {
            num: '02 · IMMERSION SESSION',
            title: 'Joint discovery and a rock-solid briefing',
            desc: 'Through our focused Immersion session alongside your team, we investigate product, buyers, and real constraints to eliminate blind spots and lock a clear brief.',
          },
          {
            num: '03 · STRUCTURED DELIVERY',
            title: 'Early validation and predictable milestones',
            desc: 'Visual direction and behavior are tested early. Scope, timeline, and budget stay organized with clear sign-offs from kickoff through launch.',
          },
        ];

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
        </article>
      </div>

      <section class="lp-slide-panel lp-slide--diagram" data-stop="${DIAGRAM_STOP}">
        <div class="lp-slide-inner">
          <header class="lp-slide-header">
            <span class="lp-slide-kicker">03 · ${vd.kicker}</span>
            <h2 class="lp-slide-title">${vd.headline}</h2>
          </header>
          <div class="lp-diagram-stage">
            <svg class="lp-diagram-svg" viewBox="0 0 1200 420" preserveAspectRatio="none" aria-hidden="true">
              <path class="lp-diagram-line" d="M 335 140 C 390 140, 410 210, 445 210" />
              <path class="lp-diagram-line" d="M 335 280 C 390 280, 410 210, 445 210" />
              <ellipse class="lp-diagram-orbit" cx="600" cy="210" rx="155" ry="155" />
              <path class="lp-diagram-line lp-diagram-line--gold" d="M 755 210 C 800 210, 825 112, 875 112" />
              <path class="lp-diagram-line lp-diagram-line--gold" d="M 755 210 L 875 210" />
              <path class="lp-diagram-line lp-diagram-line--gold" d="M 755 210 C 800 210, 825 308, 875 308" />
            </svg>
            <div class="lp-diagram-col lp-diagram-col--left" data-parallax="0.65">
              <span class="lp-diagram-col-label">${vd.challengeTitle}</span>
              <ul class="lp-diagram-list">
                ${vd.challengePoints.map((ptText, idx) => `<li class="lp-diagram-item" style="--d-idx:${idx}">${ptText}</li>`).join('')}
              </ul>
            </div>
            <div class="lp-diagram-col lp-diagram-col--center" data-parallax="1.1">
              <span class="lp-diagram-col-label">${vd.craftTitle}</span>
              <ul class="lp-diagram-nodes">
                ${vd.craftNodes.map((n, idx) => `<li class="lp-diagram-node" style="--d-idx:${idx}">${n}</li>`).join('')}
              </ul>
            </div>
            <div class="lp-diagram-col lp-diagram-col--right" data-parallax="0.8">
              <span class="lp-diagram-col-label">${vd.outcomeTitle}</span>
              <ul class="lp-diagram-list">
                ${vd.outcomePoints.map((outText, idx) => `<li class="lp-diagram-item" style="--d-idx:${idx + 1}">${outText}</li>`).join('')}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section class="lp-slide-panel lp-slide--solutions" data-stop="${SOLUTIONS_STOP}">
        <div class="lp-slide-inner">
          <header class="lp-slide-header">
            <span class="lp-slide-kicker">04 · ${pt ? 'NA PRÁTICA' : 'IN PRACTICE'}</span>
            <h2 class="lp-slide-title">${copy.applicationsHeadline}</h2>
          </header>
          <div class="lp-solutions-grid">${solutionsHtml}</div>
        </div>
      </section>

      <section class="lp-cases-stage" aria-label="${copy.proofHeadline}">
        <div class="lp-cases-hud">
          <div>
            <span class="lp-slide-kicker">05–07 · ${pt ? 'CASES EM DESTAQUE' : 'SELECTED PROOF'}</span>
            <h2 class="lp-cases-hud-title">${copy.proofHeadline}</h2>
          </div>
          <span class="lp-cases-counter" id="lpCaseCounter">01 / ${String(curatedCases.length).padStart(2, '0')}</span>
        </div>
        <div class="lp-cases-deck">${caseCardsHtml}</div>
      </section>

      <section class="lp-slide-panel lp-slide--clients" data-stop="${CLIENTS_STOP}">
        <div class="lp-slide-inner">
          <header class="lp-slide-header">
            <span class="lp-slide-kicker">08 · ${pt ? 'MARCAS & PARCEIROS SELECIONADOS' : 'SELECTED BRANDS & PARTNERS'}</span>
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

      <div class="ojo-ui lp-scrollbar-layer" data-theme="dark"></div>

      <div class="lp-bottom-hud">
        <span class="lp-scroll-cue">${pt ? 'ROLE PARA AVANÇAR ↓' : 'SCROLL TO MOVE FORWARD ↓'}</span>
      </div>

      <section class="lp-sheet-overlay" tabindex="-1" inert aria-hidden="true">
        <div class="inst-page inst-page--about lp-sheet-page">
          <div class="lp-sheet-topbar">
            <button type="button" class="ds-btn-pill" id="lpBackToSlides">↑ ${pt ? 'Voltar à apresentação' : 'Back to presentation'}</button>
            <span class="ds-body-mono" style="font-size:10px;opacity:0.62;">09 · ${pt ? 'MÉTODO & REQUEST A CALL' : 'METHOD & REQUEST A CALL'}</span>
          </div>

          <section class="lp-method-section">
            <header>
              <span class="lp-slide-kicker">${pt ? 'PROCESSO ORGANIZADO, SEM PONTOS CEGOS' : 'AN ORGANIZED, NO-BLIND-SPOTS PROCESS'}</span>
              <h2 class="inst-section-heading">${pt ? 'Como conduzimos do primeiro papo ao lançamento.' : 'How we take a project cleanly from first call to launch.'}</h2>
              <p class="ds-body-editorial" style="margin-top:12px;max-width:62ch;">${pt
                ? 'Você sabe exatamente qual é o próximo passo. Começamos ouvindo a necessidade real e usamos nossa sessão de Imersão para construir um briefing sólido antes da produção.'
                : 'You always know the next step. We listen carefully first, then run a dedicated Immersion session to investigate needs together and lock a strong brief before heavy execution.'}</p>
            </header>
            <div class="lp-method-grid">
              ${methodSteps
                .map(
                  (st) => `
                  <article class="lp-method-step">
                    <span class="inst-cap-num">${st.num}</span>
                    <h3>${st.title}</h3>
                    <p>${st.desc}</p>
                  </article>
                `
                )
                .join('')}
            </div>
          </section>

          <section class="inst-grid-2col inst-contact-layout" id="lpBriefingSection">
            <div class="inst-block">
              <span class="ds-body-mono inst-kicker">${meetingLabel}</span>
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
                <span class="ds-field__label">${pt ? 'Empresa (opcional)' : 'Company (optional)'}</span>
                <input type="text" name="company" class="ds-input" autocomplete="organization" />
              </label>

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
      diagramPanelEl: root.querySelector('.lp-slide--diagram'),
      diagramCols: [...root.querySelectorAll('.lp-diagram-col[data-parallax]')],
      solutionsPanelEl: root.querySelector('.lp-slide--solutions'),
      casesStageEl: root.querySelector('.lp-cases-stage'),
      caseCounterEl: root.querySelector('#lpCaseCounter'),
      caseCards: [...root.querySelectorAll('.lp-zcase-card')].map((el) => ({
        wrap: el,
        video: el.querySelector('video.lp-zcase-media'),
        dim: el.querySelector('.lp-zcase-dim'),
        border: el.querySelector('.lp-zcase-border'),
      })),
      clientsPanelEl: root.querySelector('.lp-slide--clients'),
      clientsLogosEl: root.querySelector('.lp-slide--clients .studio-logos'),
      scrollbarHostEl: root.querySelector('.lp-scrollbar-layer'),
      scrollCueEl: root.querySelector('.lp-scroll-cue'),
      sheetOverlayEl: root.querySelector('.lp-sheet-overlay'),
    };

    const heroActions = root.querySelector('#lpHeroActions');
    const primaryBtn = createCircleCTA({
      label: meetingLabel,
      onClick: () => {
        measure('briefing_click');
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
    bindContact({ form, feedback, submitBtn, draft, i18n, service: canonicalKey });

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

  if (!reducedMotion.matches) {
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
      diagramPanelEl,
      diagramCols,
      solutionsPanelEl,
      casesStageEl,
      caseCounterEl,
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
    if (openingAlpha > 0.05 && bgVideoEl.paused && !reducedMotion.matches) {
      bgVideoEl.play().catch(() => {});
    } else if (openingAlpha <= 0.05 && !bgVideoEl.paused) {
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
    const widthEnd = isNarrow ? vw - 16 : 78 * u;
    const cardW = widthStart + (widthEnd - widthStart) * expandP;

    const heightCollapsed = Math.max(320, vh * 0.58);
    const heightExpanded = Math.max(360, vh - Math.max(72, Math.min(120, 4.2 * u)));
    const cardH = heightCollapsed + (heightExpanded - heightCollapsed) * expandP;

    const minClearTop = introEl.offsetTop + introEl.offsetHeight + 22 - (vh - cardH);
    const restingPx = Math.max(0.42 * cardH - 3 * u, minClearTop);
    const entryPx = restingPx + (1 - enterT) * (cardH * 0.72);
    const cardYPx = entryPx * (1 - expandP) - exitP * (cardH * 1.12);
    const radius = 12 - 6 * expandP;

    videoCardEl.style.width = `${cardW.toFixed(1)}px`;
    videoCardEl.style.height = `${cardH.toFixed(1)}px`;
    videoCardEl.style.borderRadius = `${radius.toFixed(1)}px`;
    videoCardEl.style.transform = `translate3d(-50%, ${cardYPx.toFixed(1)}px, 0)`;

    const blurPx = 18 * (1 - smoothstep(0.1, 0.85, expandP));
    const scaleVideo = 1.08 - 0.08 * expandP;
    bgVideoEl.style.filter = `blur(${blurPx.toFixed(1)}px) brightness(${(0.76 + 0.14 * expandP).toFixed(2)})`;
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

    // 2. Slide 03: Value Diagram com Paralaxe
    renderPanelVisibility(diagramPanelEl, DIAGRAM_STOP, pos);
    if (!reducedMotion.matches && Math.abs(pos - DIAGRAM_STOP) < 0.85) {
      diagramCols.forEach((col) => {
        const depth = Number(col.dataset.parallax || 1);
        col.style.transform = `translate3d(${(-pointer.x * 12 * depth).toFixed(1)}px, ${(pointer.y * 8 * depth).toFixed(1)}px, 0)`;
      });
    }

    // 3. Slide 04: Aplicações
    renderPanelVisibility(solutionsPanelEl, SOLUTIONS_STOP, pos);

    // 4. Slides 05-07: Portfolio Z-depth Case Cards (vão pra trás conforme avançamos)
    const casesFadeIn = smoothstep(CASES_START_STOP - 0.85, CASES_START_STOP - 0.15, pos);
    const casesFadeOut = 1 - smoothstep(CLIENTS_STOP - 0.85, CLIENTS_STOP - 0.15, pos);
    const casesAlpha = casesFadeIn * casesFadeOut;
    casesStageEl.style.opacity = casesAlpha.toFixed(3);
    const casesActive = casesAlpha > 0.4;
    casesStageEl.classList.toggle('is-interactive', casesActive);
    casesStageEl.inert = !casesActive;

    const activeCaseLocal = clamp(Math.round(navState.anchor - CASES_START_STOP), 0, Math.max(0, caseCards.length - 1));
    if (caseCounterEl && caseCards.length) {
      caseCounterEl.textContent = `${String(activeCaseLocal + 1).padStart(2, '0')} / ${String(caseCards.length).padStart(2, '0')}`;
    }

    const g = pos - CASES_START_STOP + 1;
    const baseScale = isNarrow ? 0.88 : 0.82;
    caseCards.forEach((item, i) => {
      const phase = g - i;
      if (phase <= 0.01 || phase >= 2.95 || casesAlpha <= 0.01) {
        item.wrap.style.visibility = 'hidden';
        item.wrap.style.opacity = '0';
        if (item.video && !item.video.paused) item.video.pause();
        return;
      }

      if (item.video && item.video.dataset.videoSrc && !item.video.getAttribute('src')) {
        item.video.src = item.video.dataset.videoSrc;
        item.video.preload = 'auto';
      }

      const enter = clamp01(phase);
      const back = clamp01(phase - 1);
      const fade = clamp01(phase - 2);
      const depth = -840 * (1 - enter) - 380 * back - 140 * fade;
      const scale = baseScale + (1.28 - baseScale) * back + 0.16 * fade;
      const alpha = enter * (1 - fade);

      item.wrap.style.visibility = 'visible';
      item.wrap.style.opacity = alpha.toFixed(3);
      item.wrap.style.zIndex = String(10 - i);
      item.wrap.style.transform = `perspective(1200px) translate3d(${(-pointer.x * 10 * (1 - back)).toFixed(1)}px, ${(pointer.y * 7 * (1 - back)).toFixed(1)}px, ${depth.toFixed(1)}px) scale(${scale.toFixed(4)})`;
      item.wrap.style.borderRadius = `${(10 * (1 - back)).toFixed(1)}px`;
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

    // 5. Slide 08: Clientes em tela cheia estilo About
    renderPanelVisibility(clientsPanelEl, CLIENTS_STOP, pos);
    if (clientsLogosEl) {
      clientsLogosEl.classList.toggle('is-revealed', Math.abs(pos - CLIENTS_STOP) < 0.55);
    }

    // 6. Cue inferior + Sheet final (Stop 8)
    scrollCueEl.style.opacity = pos < 0.15 ? '1' : '0';

    const sheetProgress = clamp01(pos - (SHEET_STOP_INDEX - 1));
    const sheetY = (1 - sheetProgress) * 100;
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
    document.querySelector('.ojo-global-topbar')?.classList.remove('is-scrolled');

    canonical.remove();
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

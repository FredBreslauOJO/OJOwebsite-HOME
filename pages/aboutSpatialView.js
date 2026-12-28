import { mobileAssets } from '../core/mobileProfile.js';
import * as THREE from 'three-raw';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gsap } from 'gsap';
import { syncMasterGridVars } from '../design-system/tokens.js';
import { createCircleCTA } from '../design-system/components.js';
import { LOCALES } from '../i18n/locales.js';
import { playSliderHoverSound, playSliderClickSound, playTransitionSound } from '../ui/uiAudio.js';
import { mountCurvedScrollbar } from '../ui/curvedScrollbar.js';
import {
  renderStudioStory,
  revealStudioClients,
  renderInstitutionalFooterHTML,
  bindInstitutionalFooter,
} from './institutionalPages.js';

const AWARD_3D_SLOTS = {
  'red-dot-bmw': {
    modelUrl: './assets/3D_Objects/reddot.fbx',
    materialType: 'lacquer',
    targetSize: 5.35,
    offset: [0, 0.05, -3.1],
    tintColor: 0xb91c26,
    emissiveColor: 0x3b070b,
    rotYOffset: -0.14,
  },
  'webby-devenir': {
    modelUrl: './assets/3D_Objects/Webby.fbx',
    materialType: 'chrome',
    targetSize: 5.1,
    offset: [0, 0.05, -3.1],
    tintColor: 0xf4f6fa,
    emissiveColor: 0x161a24,
    rotYOffset: -0.16,
  },
  'w3-devenir': {
    modelUrl: './assets/3D_Objects/w3.fbx',
    materialType: 'w3-duo',
    targetSize: 5.4,
    offset: [0, 0.05, -3.1],
    tintColor: 0xc69c46,
    emissiveColor: 0x261904,
    rotYOffset: -0.22,
  },
  'red-dot-siemens': {
    modelUrl: './assets/3D_Objects/reddot.fbx',
    materialType: 'lacquer',
    targetSize: 5.35,
    offset: [0, 0.05, -3.1],
    tintColor: 0xb91c26,
    emissiveColor: 0x3b070b,
    rotYOffset: 0.14,
  },
};

const STATION_SPACING = 16;
const CAMERA_START_Z = 10;

// Estações 3D do túnel (índices 2..6 da jornada completa do /about)
// Índice 0 = Abertura Editorial (This is OJO STUDIO + Janela de Vídeo)
// Índice 1 = Card de Vídeo expandido em cena (BG-About_Video.webm)
const STATIONS = [
  {
    id: 'intro',
    num: '03',
    awardSlot: null,
    navLabel: { 'pt-BR': '03 · MANIFESTO', en: '03 · MANIFESTO' },
    kicker: { 'pt-BR': 'OJO STUDIO · DESIGN & DIREÇÃO CRIATIVA', en: 'OJO STUDIO · DESIGN & CREATIVE DIRECTION' },
    title: { 'pt-BR': 'Marcas para um mundo que se move.', en: 'Brands for a world in motion.' },
    meta: { 'pt-BR': 'EXPERIÊNCIAS · MOTION & CGI · WEB · BRANDING', en: 'EXPERIENCES · MOTION & CGI · WEB · BRANDING' },
    subtitle: {
      tag: { 'pt-BR': 'QUEM SOMOS', en: 'WHO WE ARE' },
      text: {
        'pt-BR': 'A OJO é um estúdio de design e direção criativa. Ajudamos marcas e agências a apresentar produtos complexos, lançar novas ofertas e manter uma identidade reconhecível em cada canal.',
        en: 'OJO is a design and creative direction studio. We help brands and agencies explain complex products, launch new offers and build a recognisable identity across channels.',
      },
      credit: {
        'pt-BR': 'Role ou use o arco à direita para avançar pelos prêmios e conhecer a OJO.',
        en: 'Scroll or use the right arc to step through the awards and meet OJO.',
      },
    },
  },
  {
    id: 'award-bmw',
    num: '04',
    awardSlot: 'red-dot-bmw',
    navLabel: { 'pt-BR': '04 · 2021 · RED DOT', en: '04 · 2021 · RED DOT' },
    kicker: { 'pt-BR': '2021 · RED DOT AWARD', en: '2021 · RED DOT AWARD' },
    title: { 'pt-BR': 'BMW Global Brand Identity', en: 'BMW Global Brand Identity' },
    meta: { 'pt-BR': 'SISTEMA VISUAL GLOBAL · BMW · BMW M · BMW I', en: 'GLOBAL VISUAL SYSTEM · BMW · BMW M · BMW I' },
    subtitle: {
      tag: { 'pt-BR': '2021 · RED DOT AWARD', en: '2021 · RED DOT AWARD' },
      text: {
        'pt-BR': 'Redesenho do sistema visual global unificando BMW, BMW M e BMW i com diretrizes claras de abertura e legibilidade entre meios digitais e físicos.',
        en: 'Global visual identity redesign unifying BMW, BMW M, and BMW i with clear principles for openness and legibility across digital and physical media.',
      },
      credit: {
        'pt-BR': 'Em parceria com BECC Agency.',
        en: 'In partnership with BECC Agency.',
      },
      link: { label: { 'pt-BR': 'Ver projeto', en: 'See project' }, href: '/work/bmw-brand-identity' },
    },
  },
  {
    id: 'award-devenir-webby',
    num: '05',
    awardSlot: 'webby-devenir',
    navLabel: { 'pt-BR': '05 · 2023 · WEBBY', en: '05 · 2023 · WEBBY' },
    kicker: { 'pt-BR': '2023 · THE WEBBY AWARDS · PEOPLE’S VOICE WINNER', en: '2023 · THE WEBBY AWARDS · PEOPLE’S VOICE WINNER' },
    title: { 'pt-BR': 'Devenir', en: 'Devenir' },
    meta: { 'pt-BR': 'INTERFACE CÉREBRO-COMPUTADOR (EEG)', en: 'BRAIN-COMPUTER INTERFACE (EEG)' },
    subtitle: {
      tag: { 'pt-BR': '2023 · THE WEBBY AWARDS', en: '2023 · THE WEBBY AWARDS' },
      text: {
        'pt-BR': 'Instalação interativa em que sinais mentais captados por um headset EEG transformam uma paisagem digital e sonora em tempo real.',
        en: 'Interactive installation where neural signals captured by an EEG headset transform a digital and sonic landscape in real time.',
      },
      credit: {
        'pt-BR': 'Em parceria com Dentsu / Merkle.',
        en: 'In partnership with Dentsu / Merkle.',
      },
      link: { label: { 'pt-BR': 'Ver projeto', en: 'See project' }, href: '/work/devenir' },
    },
  },
  {
    id: 'award-devenir-w3',
    num: '06',
    awardSlot: 'w3-devenir',
    navLabel: { 'pt-BR': '06 · 2023 · W3', en: '06 · 2023 · W3' },
    kicker: { 'pt-BR': '2023 · W3 AWARDS · BEST IN SHOW', en: '2023 · W3 AWARDS · BEST IN SHOW' },
    title: { 'pt-BR': 'Devenir', en: 'Devenir' },
    meta: { 'pt-BR': 'DISTINÇÃO MÁXIMA EM TECNOLOGIAS EMERGENTES', en: 'TOP HONOR IN EMERGING TECHNOLOGIES' },
    subtitle: {
      tag: { 'pt-BR': '2023 · W3 AWARDS · BEST IN SHOW', en: '2023 · W3 AWARDS · BEST IN SHOW' },
      text: {
        'pt-BR': 'Reconhecimento máximo na categoria de tecnologias emergentes pela instalação interativa Devenir — A Forma Mais Pura de Interação.',
        en: 'Highest Best in Show distinction in emerging technologies for the interactive installation Devenir — The Purest Form of Interaction.',
      },
      credit: {
        'pt-BR': 'Em parceria com Dentsu / Merkle.',
        en: 'In partnership with Dentsu / Merkle.',
      },
      link: { label: { 'pt-BR': 'Ver projeto', en: 'See project' }, href: '/work/devenir' },
    },
  },
  {
    id: 'award-siemens',
    num: '07',
    awardSlot: 'red-dot-siemens',
    navLabel: { 'pt-BR': '07 · 2026 · RED DOT', en: '07 · 2026 · RED DOT' },
    kicker: { 'pt-BR': '2026 · RED DOT AWARD', en: '2026 · RED DOT AWARD' },
    title: { 'pt-BR': 'Siemens Experience Room', en: 'Siemens Experience Room' },
    meta: { 'pt-BR': 'ZUG · ESPAÇO IMERSIVO GUIADO POR VOZ E IA', en: 'ZUG · VOICE & AI-DRIVEN IMMERSIVE SPACE' },
    subtitle: {
      tag: { 'pt-BR': '2026 · RED DOT AWARD', en: '2026 · RED DOT AWARD' },
      text: {
        'pt-BR': 'Ambiente imersivo e adaptativo em Zug onde a voz e as escolhas do visitante transformam o espaço e revelam o portfólio tecnológico da Siemens.',
        en: 'Adaptive, voice- and AI-driven immersive brand space in Zug where visitor choices shape the room and reveal Siemens’ technology portfolio.',
      },
      credit: {
        'pt-BR': 'Em parceria com Dentsu / Merkle.',
        en: 'In partnership with Dentsu / Merkle.',
      },
      link: { label: { 'pt-BR': 'Ver projeto', en: 'See project' }, href: '/work/siemens-experience-room' },
    },
  },
];

const OPENING_COPY = {
  'pt-BR': {
    heroTitle: 'Somos a OJO STUDIO.\nNossa missão é criar\nhistórias de marca que\nvalem a experiência.',
    heroBody:
      'Somos um estúdio de design e direção criativa.\nAjudamos marcas e agências a lançar produtos, explicar tecnologias e dar consistência à marca, da identidade visual às experiências interativas.',
    cardHeadline1: 'Marcas podem se tornar\nexperiências incríveis.',
    cardHeadline2: 'Experiências transformam\nconsumidores em fãs.',
    cardManifesto:
      'Nosso objetivo é entregar experiências surpreendentes, emocionantes e inesquecíveis. Unindo tecnologia a histórias com significado, alma e movimento.\n\nVamos conversar e criar para o seu público algo que valha a pena explorar.',
  },
  en: {
    heroTitle: 'This is OJO STUDIO.\nWe are on a mission of\ncreating branded stories that\nare worth experiencing.',
    heroBody:
      'We’re a design and creative direction studio.\nWe help brands and agencies launch products, explain technology and build a consistent presence across visual identities, websites, films and interactive experiences.',
    cardHeadline1: 'Brands can become\namazing experiences.',
    cardHeadline2: 'Experiences can turn\nconsumers into fans.',
    cardManifesto:
      'Our goal is to give people surprising, emotional, and unforgettable experiences. Combining tech with stories that have meaning, soul, and motion.\n\nLet’s talk and create something for your customers that is worth exploring.',
  },
};

const TUNNEL_OFFSET = 2; // 0 = Opening, 1 = Expanded Video Window, 2..6 = STATIONS, 7 = Sheet
const SHEET_STOP_INDEX = TUNNEL_OFFSET + STATIONS.length;
const MAX_STOP_INDEX = SHEET_STOP_INDEX;

LOCALES['pt-BR'].aboutZ = {
  s01: { hoverLabel: '01 · ESTÚDIO', title: 'OJO Studio' },
  s02: { hoverLabel: '02 · EM CENA', title: 'Em movimento' },
};
LOCALES.en.aboutZ = {
  s01: { hoverLabel: '01 · STUDIO', title: 'OJO Studio' },
  s02: { hoverLabel: '02 · IN MOTION', title: 'In motion' },
};
STATIONS.forEach((st, idx) => {
  const key = `s${String(TUNNEL_OFFSET + idx + 1).padStart(2, '0')}`;
  LOCALES['pt-BR'].aboutZ[key] = { hoverLabel: st.navLabel['pt-BR'], title: st.title['pt-BR'] };
  LOCALES.en.aboutZ[key] = { hoverLabel: st.navLabel.en, title: st.title.en };
});
LOCALES['pt-BR'].aboutZ.s08 = { hoverLabel: '08 · PRÁTICA', title: 'Frentes & Clientes' };
LOCALES.en.aboutZ.s08 = { hoverLabel: '08 · PRACTICE', title: 'Practices & Clients' };

const SCROLLBAR_CHAPTERS = [
  { index: 0, num: '01', id: 'opening', i18nPrefix: 'aboutZ.s01' },
  { index: 1, num: '02', id: 'video-window', i18nPrefix: 'aboutZ.s02' },
  ...STATIONS.map((st, idx) => ({
    index: TUNNEL_OFFSET + idx,
    num: st.num,
    id: st.id,
    i18nPrefix: `aboutZ.s${String(TUNNEL_OFFSET + idx + 1).padStart(2, '0')}`,
  })),
  {
    index: SHEET_STOP_INDEX,
    num: '08',
    id: 'studio-sheet',
    i18nPrefix: 'aboutZ.s08',
  },
];

function injectSpatialAboutStyles() {
  if (typeof document === 'undefined' || document.getElementById('ojo-about-spatial-styles')) return;
  const st = document.createElement('style');
  st.id = 'ojo-about-spatial-styles';
  st.textContent = `
    body.is-spatial-about-active {
      overflow: hidden !important;
      height: 100vh !important;
      height: 100dvh !important;
    }

    body.is-spatial-about-active #institutional-view {
      perspective: none !important;
      transform: none !important;
      width: 100vw;
      height: 100vh;
      height: 100dvh;
    }

    body.is-spatial-about-active #app-shell {
      padding-top: 0 !important;
    }

    .az-spatial-root {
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

    .az-spatial-canvas {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
      display: block;
      z-index: 2;
      pointer-events: none;
    }

    .az-vignette {
      position: fixed;
      inset: 0;
      z-index: 3;
      pointer-events: none;
      background: radial-gradient(circle at 50% 48%, rgba(8, 10, 15, 0) 34%, rgba(8, 10, 15, 0.56) 100%);
    }

    /* Camada de Abertura Editorial + Janela de Vídeo Animada (Stops 0 e 1) */
    .az-opening-layer {
      position: fixed;
      inset: 0;
      z-index: 6;
      pointer-events: none;
      overflow: hidden;
    }

    .az-opening-intro {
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

    .az-opening-headline {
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

    .az-opening-copy {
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

    /* Janela de Vídeo Animada (card inferior que expande e ganha frame dourado 80u) */
    .az-video-card {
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
      pointer-events: auto;
    }

    .az-video-card__video {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      filter: blur(18px) brightness(0.78) saturate(0.95);
      transform: scale(1.06);
      will-change: filter, transform;
    }

    .az-video-card__scrim {
      position: absolute;
      inset: 0;
      background:
        linear-gradient(90deg, rgba(10, 9, 8, 0.56) 0%, rgba(10, 9, 8, 0.24) 48%, rgba(10, 9, 8, 0.14) 100%),
        linear-gradient(180deg, rgba(10, 9, 8, 0.20) 0%, rgba(10, 9, 8, 0.34) 100%);
      pointer-events: none;
    }

    .az-video-card__frame {
      position: absolute;
      inset: calc(2.2 * var(--u)) calc(3.2 * var(--u));
      pointer-events: none;
      opacity: 0;
      will-change: opacity;
    }

    .az-video-card__frame::before,
    .az-video-card__frame::after {
      content: '';
      position: absolute;
      pointer-events: none;
    }

    /* Linhas horizontais extrapoladas até as bordas do card */
    .az-video-card__frame::before {
      left: calc(-3.2 * var(--u));
      right: calc(-3.2 * var(--u));
      top: 0;
      bottom: 0;
      border-top: 1px solid rgba(229, 169, 112, 0.68);
      border-bottom: 1px solid rgba(229, 169, 112, 0.68);
    }

    /* Linhas verticais extrapoladas até topo e base do card */
    .az-video-card__frame::after {
      top: calc(-2.2 * var(--u));
      bottom: calc(-2.2 * var(--u));
      left: 0;
      right: 0;
      border-left: 1px solid rgba(229, 169, 112, 0.68);
      border-right: 1px solid rgba(229, 169, 112, 0.68);
    }

    .az-video-card__copy {
      position: absolute;
      left: calc(4.2 * var(--u));
      top: clamp(44px, 14%, 150px);
      width: min(44 * var(--u), 780px);
      max-width: calc(100% - 8 * var(--u));
      pointer-events: none;
    }

    .az-video-card__headline {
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

    .az-video-card__secondary {
      position: absolute;
      left: 0;
      top: 0;
      width: 100%;
      opacity: 0;
      will-change: opacity, transform;
    }

    .az-video-card__manifesto {
      margin: clamp(14px, calc(1.25 * var(--u)), 24px) 0 0;
      max-width: 36ch;
      font-family: var(--ds-font-sans);
      font-weight: 400;
      font-size: clamp(14px, calc(0.84 * var(--u)), 18.5px);
      line-height: 1.48;
      white-space: pre-line;
      color: rgba(243, 240, 234, 0.88);
      text-shadow: 0 6px 24px rgba(0, 0, 0, 0.52);
    }

    .az-scrollbar-layer {
      position: fixed;
      inset: 0;
      z-index: 18;
      pointer-events: none;
    }

    .az-scrollbar-layer .ojo-scrollbar {
      pointer-events: auto;
    }

    .az-z-stage {
      position: fixed;
      inset: 0;
      z-index: 7;
      pointer-events: none;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }

    .az-z-node {
      position: absolute;
      width: min(82vw, 1020px);
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
      will-change: transform, opacity, filter;
      opacity: 0;
    }

    .az-z-kicker {
      font-family: var(--ds-font-mono);
      font-size: 11px;
      letter-spacing: 0.24em;
      text-transform: uppercase;
      color: var(--ds-accent-primary);
    }

    .az-z-title {
      margin: 0;
      font-family: var(--ds-font-display);
      font-weight: 400;
      font-size: clamp(36px, calc(4.8 * var(--u)), 84px);
      line-height: 1.04;
      letter-spacing: -0.01em;
      color: var(--ds-text-primary);
      text-shadow: 0 12px 42px rgba(0, 0, 0, 0.55);
    }

    .az-z-meta {
      font-family: var(--ds-font-mono);
      font-size: 11px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: rgba(243, 240, 234, 0.65);
    }

    .az-subtitle-dock {
      position: fixed;
      left: calc(4 * var(--u));
      bottom: calc(3.6 * var(--u));
      z-index: 14;
      width: min(450px, calc(100vw - 210px));
      pointer-events: none;
    }

    .az-subtitle-card {
      position: absolute;
      left: 0;
      bottom: 0;
      width: 100%;
      padding: 0;
      opacity: 0;
      transform: translate3d(0, 18px, 0);
      transition: opacity 0.42s cubic-bezier(0.22, 1, 0.36, 1),
                  transform 0.48s cubic-bezier(0.22, 1, 0.36, 1);
      pointer-events: none;
    }

    .az-subtitle-card.is-visible {
      opacity: 1;
      transform: translate3d(0, 0, 0);
      pointer-events: auto;
    }

    .az-sub-tag {
      display: block;
      font-family: var(--ds-font-mono);
      font-size: 9.5px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: var(--ds-accent-primary);
      margin-bottom: 8px;
    }

    .az-sub-text {
      margin: 0;
      font-size: 14.5px;
      line-height: 1.58;
      color: rgba(243, 240, 234, 0.92);
    }

    .az-sub-credit {
      margin: 10px 0 0;
      font-family: var(--ds-font-mono);
      font-size: 10px;
      letter-spacing: 0.08em;
      color: rgba(243, 240, 234, 0.56);
    }

    .az-sub-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin-top: 12px;
      font-family: var(--ds-font-mono);
      font-size: 10px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: var(--ds-text-primary);
      text-decoration: none;
      border-bottom: 1px solid rgba(243, 240, 234, 0.35);
      padding-bottom: 2px;
    }

    .az-sub-link:hover {
      border-color: #f3f0ea;
    }

    .az-bottom-hud {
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

    .az-scroll-cue {
      font-family: var(--ds-font-mono);
      font-size: 10px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: rgba(243, 240, 234, 0.62);
      pointer-events: none;
      white-space: nowrap;
      transition: opacity 0.35s ease;
    }

    /* Sheet final com fundo transparente para manter o grid de 80u com bolinhas visível */
    .az-sheet-overlay {
      position: fixed;
      inset: 0;
      z-index: 22;
      background: rgba(9, 10, 13, 0.72);
      backdrop-filter: blur(4px);
      -webkit-backdrop-filter: blur(4px);
      color: var(--ds-text-primary);
      border-top: 1px solid var(--ds-border-subtle);
      box-shadow: 0 -24px 80px rgba(0, 0, 0, 0.75);
      transform: translate3d(0, 100%, 0);
      will-change: transform;
      overflow-y: auto;
      overscroll-behavior: contain;
    }

    .az-sheet-page {
      padding-top: clamp(94px, 9vw, 180px);
      transform-style: flat;
    }

    .az-sheet-top-bar {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: calc(2.4 * var(--u));
    }

    .az-sheet-practices-kicker {
      color: var(--ds-accent-primary);
      margin-bottom: 14px;
    }

    .az-sheet-practices-heading {
      margin: 0 0 clamp(24px, calc(2.6 * var(--u)), 48px);
      font-family: var(--ds-font-display);
      font-weight: 400;
      font-size: clamp(34px, calc(3.2 * var(--u)), 72px);
      line-height: 1.04;
      color: var(--ds-accent-primary);
      letter-spacing: -0.02em;
    }

    @media (max-width: 860px), (max-width: 1024px) and (max-height: 540px) {
      .az-opening-intro {
        grid-template-columns: 1fr;
        gap: 16px;
        top: clamp(92px, 14svh, 156px);
      }
      .az-opening-copy { justify-self: start; }
      .az-video-card {
        width: calc(100vw - 24px);
        height: calc(100dvh - 84px);
      }
      .az-video-card__copy {
        left: 22px;
        width: calc(100% - 44px);
      }
      .az-scrollbar-layer, .az-sub-tag, .az-sub-text,
      .az-subtitle-card[data-sub-idx="0"] { display: none; }
      .az-subtitle-dock, .az-bottom-hud {
        bottom: calc(18px + env(safe-area-inset-bottom));
        pointer-events: none;
      }
      .az-subtitle-dock { left: 0; width: 100%; }
      .az-subtitle-card {
        display: flex;
        justify-content: center;
        align-items: center;
        gap: 10px;
        white-space: nowrap;
      }
      .az-subtitle-card.is-visible { pointer-events: none; }
      .az-subtitle-card.is-visible .az-sub-link { pointer-events: auto; }
      .az-sub-credit, .az-sub-link {
        margin: 0;
        font-size: clamp(9px, 2.6vw, 11px);
        letter-spacing: .035em;
      }
      .az-sub-credit { color: rgba(243,240,234,.72); }
      .az-sub-link { min-height: 44px; padding: 0; border: 0; }
      .az-scroll-cue { font-size: 0; }
      .az-scroll-cue::after { content: attr(data-touch); font-size: 9px; letter-spacing: .15em; line-height: 44px; }
    }
  `;
  document.head.appendChild(st);
}

const rawModelCache = new Map();

function createSilentLoadingManager() {
  const manager = new THREE.LoadingManager();
  const transparentPixel =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
  manager.setURLModifier((url) => {
    if (/\.(png|jpe?g|webp|tga|bmp|gif)(\?.*)?$/i.test(url)) {
      return transparentPixel;
    }
    return url;
  });
  return manager;
}

function fetchRawModel(url) {
  if (rawModelCache.has(url)) return rawModelCache.get(url);

  const isFbx = url.toLowerCase().endsWith('.fbx');
  const manager = createSilentLoadingManager();
  const promise = new Promise((resolve, reject) => {
    if (isFbx) {
      new FBXLoader(manager).load(url, resolve, undefined, reject);
    } else {
      new GLTFLoader(manager).load(url, (gltf) => resolve(gltf.scene), undefined, reject);
    }
  });

  rawModelCache.set(url, promise);
  return promise;
}

function createStudioChromeEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x090b10);

  const softboxGeo = new THREE.PlaneGeometry(1, 1);

  const topBox = new THREE.Mesh(
    softboxGeo,
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  topBox.position.set(0, 7, 2);
  topBox.rotation.x = Math.PI * 0.42;
  topBox.scale.set(14, 6, 1);
  envScene.add(topBox);

  const rightStrip = new THREE.Mesh(
    softboxGeo,
    new THREE.MeshBasicMaterial({ color: 0xffe8cc, side: THREE.DoubleSide })
  );
  rightStrip.position.set(7.5, 1.2, 3.5);
  rightStrip.lookAt(0, 0, 0);
  rightStrip.scale.set(3.2, 12, 1);
  envScene.add(rightStrip);

  const leftStrip = new THREE.Mesh(
    softboxGeo,
    new THREE.MeshBasicMaterial({ color: 0xcbd8ee, side: THREE.DoubleSide })
  );
  leftStrip.position.set(-7.5, -0.8, 3.0);
  leftStrip.lookAt(0, 0, 0);
  leftStrip.scale.set(3.0, 12, 1);
  envScene.add(leftStrip);

  const backRimLeft = new THREE.Mesh(
    softboxGeo,
    new THREE.MeshBasicMaterial({ color: 0xdce6f7, side: THREE.DoubleSide })
  );
  backRimLeft.position.set(-6.2, 3.6, -6.5);
  backRimLeft.lookAt(0, 0, 0);
  backRimLeft.scale.set(4.5, 14, 1);
  envScene.add(backRimLeft);

  const backRimRight = new THREE.Mesh(
    softboxGeo,
    new THREE.MeshBasicMaterial({ color: 0xf7e5cc, side: THREE.DoubleSide })
  );
  backRimRight.position.set(6.2, -2.4, -6.5);
  backRimRight.lookAt(0, 0, 0);
  backRimRight.scale.set(4.5, 14, 1);
  envScene.add(backRimRight);

  const frontFill = new THREE.Mesh(
    softboxGeo,
    new THREE.MeshBasicMaterial({ color: 0x9aa6b8, side: THREE.DoubleSide })
  );
  frontFill.position.set(0, -1.5, 8.5);
  frontFill.lookAt(0, 0, 0);
  frontFill.scale.set(10, 5, 1);
  envScene.add(frontFill);

  const envRT = pmrem.fromScene(envScene, 0.035);
  softboxGeo.dispose();
  topBox.material.dispose();
  rightStrip.material.dispose();
  leftStrip.material.dispose();
  backRimLeft.material.dispose();
  backRimRight.material.dispose();
  frontFill.material.dispose();
  pmrem.dispose();

  return envRT;
}

function isEffectivelyVisible(obj) {
  let cur = obj;
  while (cur) {
    if (cur.visible === false) return false;
    cur = cur.parent;
  }
  return true;
}

function createAwardMaterial(spec, chromeEnvTexture) {
  if (spec.materialType === 'chrome') {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(spec.tintColor ?? 0xf4f6fa),
      emissive: new THREE.Color(spec.emissiveColor ?? 0x161a24),
      emissiveIntensity: 0.25,
      metalness: 1.0,
      roughness: 0.11,
      envMap: chromeEnvTexture || null,
      envMapIntensity: 1.5,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07,
    });
  }

  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(spec.tintColor ?? 0xb91c26),
    emissive: new THREE.Color(spec.emissiveColor ?? 0x2a0508),
    emissiveIntensity: 0.55,
    metalness: 0.34,
    roughness: 0.24,
    envMap: chromeEnvTexture || null,
    envMapIntensity: 0.75,
    clearcoat: 0.85,
    clearcoatRoughness: 0.18,
  });
}

function buildNormalizedAwardObject(rawTemplate, spec, chromeEnvTexture) {
  const cloned = rawTemplate.clone(true);
  let activeMaterial = null;

  if (spec.materialType === 'w3-duo') {
    const mattePlasticMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x181b21),
      emissive: new THREE.Color(0x050608),
      emissiveIntensity: 0.12,
      metalness: 0.06,
      roughness: 0.64,
      envMap: chromeEnvTexture || null,
      envMapIntensity: 0.85,
      clearcoat: 0.26,
      clearcoatRoughness: 0.42,
    });

    const agedGoldMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(spec.tintColor ?? 0xc69c46),
      emissive: new THREE.Color(spec.emissiveColor ?? 0x261904),
      emissiveIntensity: 0.16,
      metalness: 0.94,
      roughness: 0.26,
      envMap: chromeEnvTexture || null,
      envMapIntensity: 1.45,
      clearcoat: 0.35,
      clearcoatRoughness: 0.28,
    });

    cloned.traverse((child) => {
      if (!child.isMesh) return;
      if (child.geometry && !child.geometry.attributes.normal) {
        child.geometry.computeVertexNormals();
      }
      const meshName = String(child.name || '');
      const origMatName = Array.isArray(child.material)
        ? child.material.map((m) => m?.name || '').join(' ')
        : String(child.material?.name || '');
      const tag = `${meshName} ${origMatName}`.toLowerCase();

      if (tag.includes('plastic') || tag.includes('black')) {
        child.material = mattePlasticMat;
      } else {
        child.material = agedGoldMat;
      }
    });

    activeMaterial = agedGoldMat;
  } else {
    const customMat = createAwardMaterial(spec, chromeEnvTexture);
    cloned.traverse((child) => {
      if (!child.isMesh) return;
      if (child.geometry && !child.geometry.attributes.normal) {
        child.geometry.computeVertexNormals();
      }
      child.material = customMat;
    });
    activeMaterial = customMat;
  }

  cloned.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  let hasVisibleMesh = false;

  cloned.traverse((child) => {
    if (!child.isMesh || !isEffectivelyVisible(child)) return;
    meshBox.setFromObject(child);
    if (!meshBox.isEmpty()) {
      box.union(meshBox);
      hasVisibleMesh = true;
    }
  });

  if (!hasVisibleMesh) {
    box.setFromObject(cloned);
  }

  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);

  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scaleFactor = (spec.targetSize || 3.8) / maxDim;

  const pivotGroup = new THREE.Group();
  cloned.position.set(-center.x * scaleFactor, -center.y * scaleFactor, -center.z * scaleFactor);
  cloned.scale.setScalar(scaleFactor);
  pivotGroup.add(cloned);

  return { pivotGroup, material: activeMaterial };
}

function createProceduralFallbackAward(spec) {
  const group = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: spec.tintColor ?? 0xc9b6e4,
    emissive: new THREE.Color(spec.emissiveColor ?? 0x1a122b),
    emissiveIntensity: 0.35,
    metalness: 0.22,
    roughness: 0.18,
    transmission: 0.52,
    thickness: 0.9,
    clearcoat: 1.0,
  });

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 1), mat);
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(1.35, 0.018, 16, 84),
    new THREE.MeshStandardMaterial({ color: spec.tintColor ?? 0xd6b48c, metalness: 0.8, roughness: 0.25 })
  );
  halo.rotation.x = Math.PI * 0.36;
  group.add(core, halo);
  return { pivotGroup: group, material: mat };
}

function slingshotSnapEase(t) {
  const t0 = 0.24;
  const p = 3.6;
  const k = (p * t0) / (2 * (1 - t0));
  const y0 = k / (1 + k);
  if (t <= t0) {
    const u = t / t0;
    return y0 * u * u;
  }
  const u = (t - t0) / (1 - t0);
  return 1 - (1 - y0) * Math.pow(1 - u, p);
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / Math.max(1e-5, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function renderSpatialAboutView({ container, router, i18n }) {
  injectSpatialAboutStyles();
  syncMasterGridVars();

  document.body.classList.add('is-spatial-about-active');
  document.body.dataset.cursorTheme = 'dark';

  const localListeners = new Map();
  const localBus = {
    on(evt, fn) {
      if (!localListeners.has(evt)) localListeners.set(evt, new Set());
      localListeners.get(evt).add(fn);
      return () => localListeners.get(evt)?.delete(fn);
    },
    emit(evt, payload) {
      localListeners.get(evt)?.forEach((fn) => fn(payload));
    },
  };

  const root = document.createElement('div');
  root.className = 'az-spatial-root';
  root.innerHTML = `
    <div class="az-opening-layer" aria-hidden="false">
      <div class="az-opening-intro">
        <h1 class="az-opening-headline"></h1>
        <p class="az-opening-copy"></p>
      </div>

      <article class="az-video-card">
        <video
          class="az-video-card__video"
          src="./assets/videos/BG-About_Video.webm"
          muted
          loop
          playsinline
          autoplay
          preload="auto"
          aria-hidden="true"
        ></video>
        <div class="az-video-card__scrim" aria-hidden="true"></div>
        <div class="az-video-card__frame" aria-hidden="true"></div>
        <div class="az-video-card__copy">
          <h2 class="az-video-card__headline az-video-card__headline--primary"></h2>
          <div class="az-video-card__secondary">
            <h2 class="az-video-card__headline az-video-card__headline--secondary"></h2>
            <p class="az-video-card__manifesto"></p>
          </div>
        </div>
      </article>
    </div>

    <canvas class="az-spatial-canvas"></canvas>
    <div class="az-vignette" aria-hidden="true"></div>

    <div class="az-z-stage" aria-live="polite"></div>
    <aside class="az-subtitle-dock"></aside>
    <div class="ojo-ui az-scrollbar-layer" data-theme="dark"></div>

    <div class="az-bottom-hud">
      <span class="az-scroll-cue">ROLE PARA AVANÇAR ↓</span>
    </div>

    <section class="az-sheet-overlay" tabindex="-1" inert aria-hidden="true">
      <div class="inst-page inst-page--about az-sheet-page"></div>
    </section>
  `;
  container.appendChild(root);

  const openingLayerEl = root.querySelector('.az-opening-layer');
  const openingIntroEl = root.querySelector('.az-opening-intro');
  const openingHeadlineEl = root.querySelector('.az-opening-headline');
  const openingCopyEl = root.querySelector('.az-opening-copy');
  const videoCardEl = root.querySelector('.az-video-card');
  const bgVideoEl = root.querySelector('.az-video-card__video');
  const videoFrameEl = root.querySelector('.az-video-card__frame');
  const cardHeadline1El = root.querySelector('.az-video-card__headline--primary');
  const cardSecondaryEl = root.querySelector('.az-video-card__secondary');
  const cardHeadline2El = root.querySelector('.az-video-card__headline--secondary');
  const cardManifestoEl = root.querySelector('.az-video-card__manifesto');

  const canvas = root.querySelector('.az-spatial-canvas');
  const vignette = root.querySelector('.az-vignette');
  const zStageEl = root.querySelector('.az-z-stage');
  const subtitleDockEl = root.querySelector('.az-subtitle-dock');
  const scrollbarHostEl = root.querySelector('.az-scrollbar-layer');
  const sheetOverlayEl = root.querySelector('.az-sheet-overlay');
  const sheetInnerEl = root.querySelector('.az-sheet-page');
  const scrollCueEl = root.querySelector('.az-scroll-cue');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!reducedMotion.matches) {
    bgVideoEl.play().catch(() => {});
  }

  let destroyed = false;
  let rafId = null;

  // ==========================================================================
  // 1. CENA THREE.JS TRANSPARENTE + MODELOS 3D (RED DOT, WEBBY, W3)
  // ==========================================================================
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobileAssets ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const chromeEnvRT = createStudioChromeEnvMap(renderer);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 180);
  camera.position.set(0, 0, CAMERA_START_Z);

  const ambientLight = new THREE.AmbientLight(0xdbe4f5, 0.82);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xfff1e0, 2.5);
  keyLight.position.set(4.5, 6.5, 7);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xdce6f7, 2.4);
  rimLight.position.set(-5.2, 4.2, -7.5);
  scene.add(rimLight);

  const counterRimLight = new THREE.DirectionalLight(0xf6e3c8, 1.45);
  counterRimLight.position.set(5.4, -2.8, -6.8);
  scene.add(counterRimLight);

  const awardAccentLight = new THREE.PointLight(0xff4d5a, 0, 14, 1.5);
  scene.add(awardAccentLight);

  const webbyAccentLight = new THREE.PointLight(0xf1f5f9, 0, 15, 1.4);
  scene.add(webbyAccentLight);

  const w3AccentLight = new THREE.PointLight(0xffcf70, 0, 15, 1.45);
  scene.add(w3AccentLight);

  const corridorGroup = new THREE.Group();
  scene.add(corridorGroup);

  const ringGeo = new THREE.RingGeometry(4.4, 4.43, 72);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf3f0ea,
    transparent: true,
    opacity: 0.055,
    side: THREE.DoubleSide,
  });

  for (let z = 6; z >= -165; z -= 8) {
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.z = z;
    corridorGroup.add(ring);
  }

  const particleCount = 340;
  const pPositions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 2.5 + Math.random() * 8.5;
    pPositions[i * 3] = Math.cos(angle) * radius;
    pPositions[i * 3 + 1] = Math.sin(angle) * radius;
    pPositions[i * 3 + 2] = 12 - Math.random() * 178;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xd6b48c,
    size: 0.055,
    transparent: true,
    opacity: 0.42,
  });
  scene.add(new THREE.Points(pGeo, pMat));

  const awardMeshes = [];
  const pendingAwards = new Map();
  function loadNearbyAwards(tunnelIdx) {
    for (const [station, load] of pendingAwards) {
      if (Math.abs(tunnelIdx - station) > 1) continue;
      pendingAwards.delete(station);
      load();
    }
  }

  STATIONS.forEach((st, idx) => {
    if (!st.awardSlot) return;
    const spec = AWARD_3D_SLOTS[st.awardSlot];
    if (!spec) return;

    const stationZ = -idx * STATION_SPACING;
    const [ox, oy, oz] = spec.offset || [0, 0, -2.8];

    const holder = new THREE.Group();
    holder.position.set(ox, oy, stationZ + oz);
    holder.rotation.y = spec.rotYOffset || 0;
    scene.add(holder);

    const entry = {
      holder,
      stationZ,
      baseY: oy,
      baseRotY: spec.rotYOffset || 0,
      phase: idx * 1.15,
      material: null,
      isRedDot: st.awardSlot.startsWith('red-dot'),
      isChrome: spec.materialType === 'chrome',
      isAgedGold: spec.materialType === 'w3-duo',
    };
    awardMeshes.push(entry);

    if (spec.modelUrl) {
      const load = () => fetchRawModel(spec.modelUrl)
        .then((rawTemplate) => {
          if (destroyed) return;
          const { pivotGroup, material } = buildNormalizedAwardObject(
            rawTemplate,
            spec,
            chromeEnvRT.texture
          );
          holder.add(pivotGroup);
          entry.material = material;
        })
        .catch(() => {
          if (destroyed) return;
          const { pivotGroup, material } = createProceduralFallbackAward(spec);
          holder.add(pivotGroup);
          entry.material = material;
        });
      if (mobileAssets && idx > 1) pendingAwards.set(idx, load);
      else load();
    } else {
      const { pivotGroup, material } = createProceduralFallbackAward(spec);
      holder.add(pivotGroup);
      entry.material = material;
    }
  });

  const dprInit = Math.min(window.devicePixelRatio, mobileAssets ? 1.5 : 2);
  const renderTarget = new THREE.WebGLRenderTarget(
    Math.floor(window.innerWidth * dprInit),
    Math.floor(window.innerHeight * dprInit),
    { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat }
  );

  const postScene = new THREE.Scene();
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const postMaterial = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      tDiffuse: { value: renderTarget.texture },
      uDistortion: { value: 0.08 },
      uChromatic: { value: 0.003 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uMasterOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float uDistortion;
      uniform float uChromatic;
      uniform vec2 uPointer;
      uniform float uMasterOpacity;
      varying vec2 vUv;

      vec2 barrelDistort(vec2 uv, float k) {
        vec2 centered = uv - 0.5;
        float r2 = dot(centered, centered);
        return 0.5 + centered * (1.0 + k * r2);
      }

      void main() {
        vec2 uvR = barrelDistort(vUv, uDistortion + uChromatic * 14.0) + uPointer * 0.004;
        vec2 uvG = barrelDistort(vUv, uDistortion) + uPointer * 0.002;
        vec2 uvB = barrelDistort(vUv, uDistortion - uChromatic * 14.0);

        vec4 sR = texture2D(tDiffuse, clamp(uvR, 0.001, 0.999));
        vec4 sG = texture2D(tDiffuse, clamp(uvG, 0.001, 0.999));
        vec4 sB = texture2D(tDiffuse, clamp(uvB, 0.001, 0.999));

        float a = clamp(max(sR.a, max(sG.a, sB.a)) * uMasterOpacity, 0.0, 1.0);
        gl_FragColor = vec4(sR.r, sG.g, sB.b, a);
      }
    `,
  });

  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMaterial));

  // ==========================================================================
  // 2. DOM DE ABERTURA, TÚNEL DE PRÊMIOS E FOLHA FINAL
  // ==========================================================================
  let zNodeEls = [];
  let subtitleCardEls = [];

  function resolveLangKey() {
    const raw = String(i18n?.lang || i18n?.locale || 'pt-BR').toLowerCase();
    return raw.startsWith('pt') ? 'pt-BR' : 'en';
  }

  let stopReveal;
  function renderDOMLayers() {
    stopReveal?.();
    const lang = resolveLangKey();
    const isPt = lang === 'pt-BR';
    const opening = OPENING_COPY[lang];

    openingHeadlineEl.textContent = opening.heroTitle;
    openingCopyEl.textContent = opening.heroBody;
    cardHeadline1El.textContent = opening.cardHeadline1;
    cardHeadline2El.textContent = opening.cardHeadline2;
    cardManifestoEl.textContent = opening.cardManifesto;

    zStageEl.innerHTML = STATIONS.map(
      (st, i) => `
        <article class="az-z-node" data-station-idx="${i}">
          <span class="az-z-kicker">${st.kicker[lang]}</span>
          <h2 class="az-z-title">${st.title[lang]}</h2>
          <span class="az-z-meta">${st.meta[lang]}</span>
        </article>
      `
    ).join('');

    subtitleDockEl.innerHTML = STATIONS.map((st, i) => {
      const sub = st.subtitle;
      const creditHtml = sub.credit ? `<p class="az-sub-credit">${sub.credit[lang]}</p>` : '';
      const linkHtml = sub.link
        ? `<a href="${router.resolveHref(sub.link.href)}" class="az-sub-link" data-az-route="${sub.link.href}">${sub.link.label[lang]} ↗</a>`
        : '';
      return `
        <div class="az-subtitle-card" data-sub-idx="${i}">
          <span class="az-sub-tag">${sub.tag[lang]}</span>
          <p class="az-sub-text">${sub.text[lang]}</p>
          ${creditHtml}
          ${linkHtml}
        </div>
      `;
    }).join('');

    sheetInnerEl.innerHTML = `
      <div class="az-sheet-top-bar">
        <button type="button" class="ds-btn-pill" id="btnBackToTunnel">
          ${isPt ? '↑ Voltar aos prêmios' : '↑ Back to awards'}
        </button>
      </div>
      ${renderStudioStory(i18n, router)}

      <div class="inst-bottom-ctas" id="azSheetBottomCtas"></div>

      ${renderInstitutionalFooterHTML(i18n, router)}
    `;

    subtitleDockEl.querySelectorAll('[data-az-route]').forEach((lnk) => {
      lnk.addEventListener('pointerenter', () => playSliderHoverSound());
      lnk.addEventListener('click', (e) => {
        e.preventDefault();
        playSliderClickSound();
        router.navigate(lnk.dataset.azRoute);
      });
    });

    stopReveal = revealStudioClients(sheetInnerEl);
    sheetInnerEl.querySelectorAll('[data-about-route]').forEach(link => {
      link.addEventListener('click', e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        router.navigate(link.dataset.aboutRoute);
      });
    });
    const ctasHost = sheetInnerEl.querySelector('#azSheetBottomCtas');
    ctasHost?.append(
      createCircleCTA({
        label: i18n.t('about.workCta'),
        onClick: () => router.navigate('/work'),
      }),
      createCircleCTA({
        label: i18n.t('about.contactCta'),
        onClick: () => router.navigate('/contact'),
      })
    );

    bindInstitutionalFooter(sheetInnerEl, router);

    sheetInnerEl.querySelectorAll('[data-ft-top]').forEach((topBtn) => {
      topBtn.addEventListener('click', (e) => {
        if (sheetOverlayEl.scrollTop > 24) {
          sheetOverlayEl.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          e.stopImmediatePropagation();
          goToStop(0);
        }
      });
    });

    sheetInnerEl.querySelector('#btnBackToTunnel')?.addEventListener('click', () => {
      playSliderClickSound();
      sheetOverlayEl.scrollTo({ top: 0, behavior: 'smooth' });
      goToStop(SHEET_STOP_INDEX - 1);
    });

    zNodeEls = Array.from(zStageEl.querySelectorAll('.az-z-node'));
    subtitleCardEls = Array.from(subtitleDockEl.querySelectorAll('.az-subtitle-card'));
    scrollCueEl.textContent = isPt ? 'ROLE PARA AVANÇAR ↓' : 'SCROLL TO MOVE FORWARD ↓';
    scrollCueEl.dataset.touch = isPt ? 'DESLIZE PARA AVANÇAR ↓' : 'SWIPE TO EXPLORE ↓';
  }

  renderDOMLayers();
  const offLang = i18n.onChange(() => renderDOMLayers());

  // ==========================================================================
  // 3. CONTROLE DE SNAP + CURVED SCROLLBAR OFICIAL
  // ==========================================================================
  const DETENT_CFG = {
    breakThresholdPx: 95,
    maxResistancePull: 0.24,
    resistanceExponent: 1.4,
    reboundDelayMs: 175,
    reboundDurationSec: 0.36,
    snapDurationSec: 0.72,
    lockCooldownMs: 420,
  };

  const navState = {
    anchor: 0,
    pos: 0,
    rawAccum: 0,
    smoothTension: 0,
    isSnapping: false,
    isRebounding: false,
    gestureLocked: false,
    lockReleaseTime: 0,
    lastWheelTime: 0,
    lastAbsDelta: 0,
    reboundTimer: null,
    tween: null,
    warpPulse: 0,
    introProgress: 0, // 0 -> 1 na entrada inicial da janela de vídeo
  };

  // Entrada automática cinematográfica da janela de vídeo (como no layouttestAbout_1.webm)
  let introTween = null;
  if (!reducedMotion.matches) {
    introTween = gsap.to(navState, {
      introProgress: 1,
      duration: 1.35,
      delay: 0.15,
      ease: 'power3.out',
    });
  } else {
    navState.introProgress = 1;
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
    if (clamped >= TUNNEL_OFFSET) {
      loadNearbyAwards(clamped - TUNNEL_OFFSET);
    }
    navState.anchor = clamped;
    navState.rawAccum = 0;
    navState.smoothTension = 0;
    navState.isRebounding = false;
    navState.isSnapping = true;

    if (fromWheel) {
      navState.gestureLocked = true;
      navState.lockReleaseTime = performance.now() + DETENT_CFG.lockCooldownMs;
    }

    if (clamped === SHEET_STOP_INDEX || prevAnchor === SHEET_STOP_INDEX) {
      playTransitionSound();
    } else {
      playSliderHoverSound();
    }

    localBus.emit('transition:start', {
      from: { index: prevAnchor },
      to: { index: clamped },
    });
    localBus.emit('stage:active', { index: clamped });

    gsap.fromTo(
      navState,
      { warpPulse: 0.85 },
      { warpPulse: 0, duration: DETENT_CFG.snapDurationSec, ease: 'power2.out' }
    );

    const dist = Math.abs(clamped - navState.pos);
    const dur = reducedMotion.matches
      ? 0
      : Math.max(0.48, Math.min(0.95, DETENT_CFG.snapDurationSec * (0.85 + Math.min(2, dist) * 0.14)));

    navState.tween = gsap.to(navState, {
      pos: clamped,
      duration: dur,
      ease: slingshotSnapEase,
      onComplete: () => {
        navState.pos = clamped;
        navState.isSnapping = false;
        if (clamped === SHEET_STOP_INDEX) {
          sheetOverlayEl.inert = false;
          sheetOverlayEl.focus({ preventScroll: true });
        }
        localBus.emit('stage:active', { index: clamped });
      },
    });
  }

  function triggerRebound() {
    clearTimeout(navState.reboundTimer);
    if (navState.isSnapping) return;
    navState.rawAccum = 0;
    navState.smoothTension = 0;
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
      navState.rawAccum = Math.max(
        -DETENT_CFG.breakThresholdPx * 0.5,
        Math.min(DETENT_CFG.breakThresholdPx * 0.5, navState.rawAccum)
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

  mountCurvedScrollbar({
    host: scrollbarHostEl,
    chapters: SCROLLBAR_CHAPTERS,
    eventBus: localBus,
    onSelectIndex: (index) => {
      if (index < SHEET_STOP_INDEX) {
        sheetOverlayEl.scrollTop = 0;
      }
      goToStop(index);
    },
  });

  const baseOptics = 0.42;

  const onSheetScroll = () => {
    const topbarEl = document.querySelector('.ojo-global-topbar');
    if (topbarEl) {
      topbarEl.classList.toggle('is-scrolled', sheetOverlayEl.scrollTop > 24);
    }
  };
  sheetOverlayEl.addEventListener('scroll', onSheetScroll, { passive: true });

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointerMove = (e) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = -((e.clientY / window.innerHeight) * 2 - 1);
  };

  const onWheel = (e) => {
    if (document.body.classList.contains('ojo-debug-open')) return;
    if (navState.anchor === SHEET_STOP_INDEX && !navState.isSnapping) {
      if (e.deltaY < 0 && sheetOverlayEl.scrollTop <= 2) {
        e.preventDefault();
        feedScrollDelta(e.deltaY);
      }
      return;
    }
    e.preventDefault();
    const rawPx = e.deltaMode === 1 ? e.deltaY * 38 : Math.max(-135, Math.min(135, e.deltaY));
    if (Math.abs(rawPx) >= 0.5) {
      feedScrollDelta(rawPx);
    }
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

    if (navState.anchor === SHEET_STOP_INDEX && !navState.isSnapping) {
      if (dy < 0 && sheetOverlayEl.scrollTop <= 2) {
        feedScrollDelta(dy);
      }
      return;
    }
    feedScrollDelta(dy);
  };

  const onKeyDown = (e) => {
    if (document.body.classList.contains('ojo-debug-open')) return;
    if (e.target?.closest?.('input, textarea')) return;
    if (navState.anchor === SHEET_STOP_INDEX && e.key !== 'Escape') {
      if (sheetOverlayEl.scrollTop > 2 || !['ArrowUp', 'PageUp'].includes(e.key)) return;
    }

    if (e.key === 'ArrowDown' || e.key === 'PageDown') {
      e.preventDefault();
      goToStop(navState.anchor + 1);
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      goToStop(navState.anchor - 1);
    } else if (e.key === 'Escape' && navState.anchor === SHEET_STOP_INDEX) {
      e.preventDefault();
      sheetOverlayEl.scrollTop = 0;
      goToStop(SHEET_STOP_INDEX - 1);
    }
  };

  const onResize = () => {
    syncMasterGridVars();
    const dpr = Math.min(window.devicePixelRatio, mobileAssets ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderTarget.setSize(Math.floor(window.innerWidth * dpr), Math.floor(window.innerHeight * dpr));
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('touchstart', onTouchStart, { passive: true });
  window.addEventListener('touchmove', onTouchMove, { passive: true });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', onResize);

  // ==========================================================================
  // 4. LOOP DE RENDERIZAÇÃO: JANELA DE VÍDEO ANIMADA -> TÚNEL 3D -> FOLHA
  // ==========================================================================
  const clock = new THREE.Clock();

  function updateOpeningVideoWindow(pos) {
    // 0 -> 1: janela sobe para cobrir o viewport e desfaz o blur do vídeo,
    // trocando o headline 1 pelo headline 2 + moldura dourada 80u.
    // 1 -> 2: janela desliza para cima revelando a cena 3D (Manifesto + Prêmios).
    const enterT = navState.introProgress;
    const expandP = clamp01(pos);
    const exitP = clamp01(pos - 1);
    const openingAlpha = 1 - smoothstep(0.65, 1.0, exitP);

    openingLayerEl.style.opacity = openingAlpha.toFixed(3);
    openingLayerEl.style.visibility = openingAlpha <= 0.01 ? 'hidden' : 'visible';

    if (openingAlpha <= 0.01) {
      if (!bgVideoEl.paused) bgVideoEl.pause();
      return;
    }
    if (bgVideoEl.paused && !reducedMotion.matches) {
      bgVideoEl.play().catch(() => {});
    }

    // Texto superior da abertura (This is OJO STUDIO...)
    const introFade = 1 - smoothstep(0.05, 0.55, expandP);
    const introLift = -expandP * 70;
    openingIntroEl.style.opacity = introFade.toFixed(3);
    openingIntroEl.style.transform = `translate3d(0, ${introLift.toFixed(1)}px, 0)`;

    // Card de vídeo:
    // Em repouso (enterT = 1, expandP = 0), sobe 3u adicionais em relação à base anterior.
    // Em expandP: 0 -> 1 alarga de 72u -> 78u, ganha moldura dourada e alinha no topo abaixo do header.
    // Em exitP: 0 -> 1 desliza para cima (-108%) para revelar a próxima dobra.
    const vw = window.innerWidth;
    const u = vw / 80;
    const isNarrow = vw <= 860;
    const widthStart = isNarrow ? vw - 24 : 72 * u;
    const widthEnd = isNarrow ? vw - 16 : 78 * u;
    const cardW = widthStart + (widthEnd - widthStart) * expandP;

    const heightCollapsed = Math.max(320, window.innerHeight * 0.58);
    const heightExpanded = Math.max(360, window.innerHeight - Math.max(72, Math.min(120, 4.2 * u)));
    const cardH = heightCollapsed + (heightExpanded - heightCollapsed) * expandP;

    const restingPx = isNarrow
      ? openingIntroEl.offsetTop + openingIntroEl.offsetHeight + Math.max(24, window.innerHeight * 0.045) - (window.innerHeight - heightCollapsed)
      : (0.42 * cardH) - (3 * u);
    const entryPx = restingPx + (1 - enterT) * (cardH * 0.72);
    const expandedPx = entryPx * (1 - expandP);
    const exitPx = -exitP * (cardH * 1.12);
    const cardYPx = expandedPx + exitPx;

    const radius = 12 - 6 * expandP;

    videoCardEl.style.width = `${cardW.toFixed(1)}px`;
    videoCardEl.style.height = `${cardH.toFixed(1)}px`;
    videoCardEl.style.borderRadius = `${radius.toFixed(1)}px`;
    videoCardEl.style.transform = `translate3d(-50%, ${cardYPx.toFixed(1)}px, 0)`;

    // Blur do vídeo vai de 18px (repouso) para 0px (expandido)
    const blurPx = 18 * (1 - smoothstep(0.1, 0.85, expandP));
    const scaleVideo = 1.08 - 0.08 * expandP;
    bgVideoEl.style.filter = `blur(${blurPx.toFixed(1)}px) brightness(${(0.76 + 0.14 * expandP).toFixed(2)})`;
    bgVideoEl.style.transform = `scale(${scaleVideo.toFixed(3)})`;

    // Moldura dourada aparece quando a janela assume a tela
    const frameOpacity = smoothstep(0.35, 0.9, expandP);
    videoFrameEl.style.opacity = frameOpacity.toFixed(3);

    // Troca suave entre Headline 1 e Headline 2 + manifesto dentro do card
    const h1Fade = 1 - smoothstep(0.28, 0.62, expandP);
    const h2Fade = smoothstep(0.45, 0.85, expandP);
    cardHeadline1El.style.opacity = h1Fade.toFixed(3);
    cardHeadline1El.style.transform = `translate3d(0, ${(-expandP * 14).toFixed(1)}px, 0)`;
    cardSecondaryEl.style.opacity = h2Fade.toFixed(3);
    cardSecondaryEl.style.transform = `translate3d(0, ${((1 - h2Fade) * 14).toFixed(1)}px, 0)`;
  }

  function animate() {
    if (destroyed) return;
    rafId = requestAnimationFrame(animate);
    const t = reducedMotion.matches ? 0 : clock.getElapsedTime();

    if (!navState.isSnapping && !navState.isRebounding) {
      const targetTension = Math.max(-1, Math.min(1, navState.rawAccum / DETENT_CFG.breakThresholdPx));
      navState.smoothTension += (targetTension - navState.smoothTension) * 0.28;

      if (Math.abs(navState.smoothTension) < 0.0005 && navState.rawAccum === 0) {
        navState.smoothTension = 0;
        navState.pos = navState.anchor;
      } else {
        const dir = Math.sign(navState.smoothTension);
        const candidate = navState.anchor + dir;
        const atBoundary = candidate < 0 || candidate > MAX_STOP_INDEX;
        const pullMax = atBoundary ? 0.06 : DETENT_CFG.maxResistancePull;
        const mag = Math.pow(Math.abs(navState.smoothTension), DETENT_CFG.resistanceExponent);
        navState.pos = navState.anchor + dir * pullMax * mag;
      }
    }

    pointer.x = reducedMotion.matches ? 0 : pointer.x + (pointer.tx - pointer.x) * 0.06;
    pointer.y = reducedMotion.matches ? 0 : pointer.y + (pointer.ty - pointer.y) * 0.06;

    updateOpeningVideoWindow(navState.pos);

    const tunnelProgress = Math.max(0, navState.pos - TUNNEL_OFFSET);
    const tunnelMasterOpacity = smoothstep(1.15, 2.0, navState.pos);
    const tunnelPos = Math.min(STATIONS.length - 1, tunnelProgress);
    const sheetProgress = clamp01(navState.pos - (SHEET_STOP_INDEX - 1));

    const camZ = CAMERA_START_Z - tunnelPos * STATION_SPACING;
    camera.position.z = camZ;
    camera.position.x = pointer.x * 0.55;
    camera.position.y = pointer.y * 0.35;
    camera.lookAt(pointer.x * 0.15, pointer.y * 0.1, camZ - 14);

    const focusZ = camZ - 10;

    let maxRedDotProximity = 0;
    let maxChromeProximity = 0;
    let maxGoldProximity = 0;

    awardMeshes.forEach((item) => {
      const distFromFocus = Math.abs(item.stationZ - focusZ);
      const proximity = Math.max(0, 1 - distFromFocus / 14);

      if (item.isRedDot && proximity > maxRedDotProximity) {
        maxRedDotProximity = proximity;
        awardAccentLight.position.set(pointer.x * 1.4, pointer.y * 1.1 + 0.4, item.stationZ + 1.8);
      }

      if (item.isChrome && proximity > maxChromeProximity) {
        maxChromeProximity = proximity;
        webbyAccentLight.position.set(pointer.x * 1.8 + 0.8, pointer.y * 1.2 + 1.1, item.stationZ + 2.4);
      }

      if (item.isAgedGold && proximity > maxGoldProximity) {
        maxGoldProximity = proximity;
        w3AccentLight.position.set(pointer.x * 1.7 - 0.6, pointer.y * 1.1 + 1.0, item.stationZ + 2.3);
      }

      item.holder.rotation.y =
        item.baseRotY + Math.sin(t * 0.65 + item.phase) * 0.22 + pointer.x * 0.28;
      item.holder.rotation.x = Math.cos(t * 0.5 + item.phase) * 0.08 - pointer.y * 0.18;
      item.holder.position.y = item.baseY + Math.sin(t * 0.95 + item.phase) * 0.12;

      if (item.material) {
        if (item.isChrome) {
          item.material.emissiveIntensity = 0.12 + proximity * 0.28;
        } else if (item.isAgedGold) {
          item.material.emissiveIntensity = 0.10 + proximity * 0.24;
        } else {
          item.material.emissiveIntensity = 0.25 + proximity * 0.65;
        }
      }
    });

    awardAccentLight.intensity = maxRedDotProximity * 7.5;
    webbyAccentLight.intensity = maxChromeProximity * 8.5;
    w3AccentLight.intensity = maxGoldProximity * 8.0;

    const tensionBoost = Math.abs(navState.smoothTension) * 0.12;
    const dynamicWarp = reducedMotion.matches ? 0 : baseOptics * 0.18 + navState.warpPulse * 0.34 + tensionBoost;
    const dynamicChroma = reducedMotion.matches ? 0 : baseOptics * 0.005 + navState.warpPulse * 0.015 + tensionBoost * 0.03;

    postMaterial.uniforms.uDistortion.value = dynamicWarp;
    postMaterial.uniforms.uChromatic.value = dynamicChroma;
    postMaterial.uniforms.uPointer.value.set(pointer.x, pointer.y);
    postMaterial.uniforms.uMasterOpacity.value = tunnelMasterOpacity * (1 - sheetProgress * 0.85);

    if (tunnelMasterOpacity > 0.01 && sheetProgress < 1) {
      canvas.style.opacity = '1';
      renderer.setRenderTarget(renderTarget);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(postScene, postCamera);
    } else {
      canvas.style.opacity = '0';
    }

    STATIONS.forEach((_, idx) => {
      const nodeEl = zNodeEls[idx];
      if (!nodeEl) return;

      if (tunnelMasterOpacity <= 0.02 || sheetProgress > 0.78) {
        nodeEl.style.opacity = '0';
        return;
      }

      const stationZ = -idx * STATION_SPACING;
      const dz = stationZ - focusZ;

      if (dz < -15 || dz > 7.5) {
        nodeEl.style.opacity = '0';
        return;
      }

      let alpha = 0;
      let scale = 1;
      let blur = 0;

      if (dz <= 0) {
        const u = Math.max(0, 1 - Math.abs(dz) / 15);
        alpha = Math.pow(u, 1.8);
        scale = 0.64 + 0.36 * u;
        blur = (1 - u) * 6;
      } else {
        const u = Math.max(0, 1 - dz / 7.5);
        alpha = Math.pow(u, 1.5);
        scale = 1.0 + (1 - u) * 0.34;
        blur = (1 - u) * 8;
      }

      alpha *= tunnelMasterOpacity * (1 - sheetProgress);
      nodeEl.style.opacity = alpha.toFixed(3);
      nodeEl.style.transform = `translate3d(${(-pointer.x * 14).toFixed(1)}px, ${(pointer.y * 10).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      nodeEl.style.filter = blur > 0.15 ? `blur(${blur.toFixed(1)}px)` : 'none';
    });

    const activeTunnelIdx = navState.anchor - TUNNEL_OFFSET;
    const distToAnchor = Math.abs(navState.pos - navState.anchor);
    const showSubtitles =
      activeTunnelIdx >= 0 &&
      navState.anchor < SHEET_STOP_INDEX &&
      sheetProgress < 0.25 &&
      distToAnchor < 0.28;

    subtitleCardEls.forEach((card, idx) => {
      card.classList.toggle('is-visible', showSubtitles && idx === activeTunnelIdx);
    });

    scrollCueEl.style.opacity = navState.pos < 0.15 ? '1' : '0';

    const sheetTranslatePct = (1 - sheetProgress) * 100;
    sheetOverlayEl.style.transform = sheetProgress === 1 ? 'none' : `translate3d(0, ${sheetTranslatePct.toFixed(2)}%, 0)`;
    sheetOverlayEl.setAttribute('aria-hidden', String(sheetProgress < 0.5));
    sheetOverlayEl.inert = sheetProgress < 0.5;
    scrollbarHostEl.inert = subtitleDockEl.inert = sheetProgress >= 0.5;
  }

  animate();

  return () => {
    destroyed = true;
    introTween?.kill();
    if (rafId !== null) cancelAnimationFrame(rafId);
    clearTimeout(navState.reboundTimer);
    navState.tween?.kill();
    stopReveal?.();
    offLang?.();
    localListeners.clear();
    bgVideoEl.pause();

    sheetOverlayEl.removeEventListener('scroll', onSheetScroll);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('wheel', onWheel);
    window.removeEventListener('touchstart', onTouchStart);
    window.removeEventListener('touchmove', onTouchMove);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', onResize);

    document.body.classList.remove('is-spatial-about-active');
    document.querySelector('.ojo-global-topbar')?.classList.remove('is-scrolled');

    ringGeo.dispose();
    ringMat.dispose();
    pGeo.dispose();
    pMat.dispose();
    chromeEnvRT.dispose();
    postMaterial.dispose();
    renderTarget.dispose();
    renderer.dispose();
    root.remove();
  };
}

/**
 * ============================================================================
 * OJO STUDIO · CATÁLOGO UNIFICADO DE CASES (Fonte Única de Conteúdo)
 * ============================================================================
 * COMO GERIR SEUS CASES MANUALMENTE:
 * 1. Suba os vídeos e imagens em uma pasta organizada (ex: ./assets/Cases/BMW/...)
 * 2. Para OCULTAR um projeto da roleta: mude `enabled: false`
 * 3. Para deixar na roleta apenas como vitrine ("Em Breve"): `hasCase: false`
 * 4. Para liberar o case completo: `hasCase: true` e preencha os blocos abaixo.
 * 5. Textos aceitam objeto bilíngue `{ 'pt-BR': '...', en: '...' }` ou string simples.
 */

export const DEFAULT_PORTFOLIO_SLUG = 'im-motors';

export const CASES_CATALOG = [
  {
    slug: 'plane-aviation',
    enabled: true,
    hasCase: false,
    title: 'Plane Aviation Brasil',
    selectorBrief: {
      'pt-BR': 'TRANSFORMANDO A AVIAÇÃO EXECUTIVA ATRAVÉS DE UMA PRESENÇA DIGITAL DE ALTA PRECISÃO E EXPERIÊNCIA DE MARCA.',
      en: 'TRANSFORMING EXECUTIVE AVIATION THROUGH A HIGH-PRECISION DIGITAL PRESENCE AND BRAND EXPERIENCE.',
    },
    hero: {
      type: 'none',
      fallbackGradient: 'radial-gradient(circle at 66% 42%, #4a1c24 0%, #171219 56%, #07080c 100%)',
    },
  },
  {
    slug: 'bmw',
    enabled: true,
    hasCase: false,
    title: 'BMW',
    selectorBrief: {
      'pt-BR': 'REDESIGN. EVOLUTION ON AN ICON — DIREÇÃO VISUAL E INTERFACES DIGITAIS PARA UMA NOVA GERAÇÃO ELÉTRICA.',
      en: 'REDESIGN. EVOLUTION ON AN ICON — VISUAL DIRECTION AND DIGITAL INTERFACES FOR A NEW ELECTRIC GENERATION.',
    },
    hero: {
      type: 'none',
      fallbackGradient: 'radial-gradient(circle at 64% 44%, #3c424a 0%, #14181f 58%, #07090d 100%)',
    },
  },
  {
    // CASE COMPLETO ATIVO (03/12)
    slug: 'im-motors',
    enabled: true,
    hasCase: true,
    title: 'IM Motors',
    client: 'IM Motors',
    year: '2026',
    scope: {
      'pt-BR': 'Direção Criativa, CGI & Filme',
      en: 'Creative Direction, CGI & Film',
    },
    selectorBrief: {
      'pt-BR': 'A NEW ELECTRIC STAR IS BORN — CAMPANHA AUDIOVISUAL, CGI AUTOMOTIVO E UNIVERSO ESTÉTICO PARA A NOVA LINHA IM.',
      en: 'A NEW ELECTRIC STAR IS BORN — AUDIOVISUAL CAMPAIGN, AUTOMOTIVE CGI, AND AESTHETIC UNIVERSE FOR THE NEW IM LINEUP.',
    },
    coverShort: {
      'pt-BR': 'A new electric star is born — performance escultórica e direção óptica em CGI.',
      en: 'A new electric star is born — sculptural performance and optical CGI direction.',
    },
    hero: {
      type: 'video',
      src: './assets/Cases/IM/videos/immotors.mp4',
      poster: './assets/Cases/IM/images/IMMOTORS_00000.png',
      fallbackGradient: 'radial-gradient(circle at 62% 45%, #3d352e 0%, #17181f 55%, #07080c 100%)',
    },
    headline: {
      'pt-BR': 'A new electric star is born: esculpindo o desejo e a linguagem óptica de uma nova era automotiva.',
      en: 'A new electric star is born: sculpting desire and the optical language of a new automotive era.',
    },
    challenge: {
      'pt-BR': 'Apresentar o lançamento elétrico da IM Motors equilibrando performance aerodinâmica, superfície escultórica e inteligência embarcada sem recorrer aos clichês visuais tradicionais do setor.',
      en: 'Introduce IM Motors’ electric flagship balancing aerodynamic performance, sculptural surfacing, and onboard intelligence without relying on conventional automotive visual clichés.',
    },
    process: {
      'pt-BR': 'Desenvolvemos direção criativa ponta a ponta, lookdev automotivo em CGI de altíssima fidelidade, estudo rigoroso de reflexos em movimento e narrativa fílmica integrada aos key visuals da campanha.',
      en: 'We crafted end-to-end creative direction, high-fidelity automotive CGI lookdev, rigorous motion reflection studies, and filmic storytelling seamlessly integrated with campaign key visuals.',
    },
    result: {
      'pt-BR': 'Um ecossistema visual coeso — do filme manifesto às peças de lançamento — estabelecendo uma assinatura imediata de inovação e sofisticação.',
      en: 'A cohesive visual ecosystem — from manifesto film to launch stills — establishing an immediate signature of innovation and sophistication.',
    },
    gallery: [
      {
        type: 'image',
        src: './assets/Cases/IM/images/IMMOTORS_00000.png',
        caption: { 'pt-BR': 'IM MOTORS · KEY VISUAL 01', en: 'IM MOTORS · KEY VISUAL 01' },
      },
      {
        type: 'image',
        src: './assets/Cases/IM/images/IMMOTORS_00001.png',
        caption: { 'pt-BR': 'FORMA ESCULTÓRICA & AERODINÂMICA', en: 'SCULPTURAL FORM & AERODYNAMICS' },
      },
      {
        type: 'image',
        src: './assets/Cases/IM/images/IMMOTORS_00002.png',
        caption: { 'pt-BR': 'ARQUITETURA DE LUZ & SUPERFÍCIE', en: 'LIGHT & SURFACE ARCHITECTURE' },
      },
      {
        type: 'video',
        src: './assets/Cases/IM/videos/immotors.mp4',
        poster: './assets/Cases/IM/images/IMMOTORS_00000.png',
        caption: { 'pt-BR': 'FILME MANIFESTO DE LANÇAMENTO', en: 'LAUNCH MANIFESTO FILM' },
      },
      {
        type: 'image',
        src: './assets/Cases/IM/images/IMMOTORS_00003.png',
        caption: { 'pt-BR': 'DETALHES DE PRECISÃO 04', en: 'PRECISION DETAILS 04' },
      },
      {
        type: 'image',
        src: './assets/Cases/IM/images/IMMOTORS_00004.png',
        caption: { 'pt-BR': 'PRESENÇA DINÂMICA 05', en: 'DYNAMIC STANCE 05' },
      },
      {
        type: 'image',
        src: './assets/Cases/IM/images/IMMOTORS_00005.png',
        caption: { 'pt-BR': 'DIREÇÃO ATMOSFÉRICA EM CGI 06', en: 'ATMOSPHERIC CGI DIRECTION 06' },
      },
      {
        type: 'image',
        src: './assets/Cases/IM/images/IMMOTORS_00006.png',
        caption: { 'pt-BR': 'EDIÇÃO ASSINATURA 07', en: 'SIGNATURE EDITION 07' },
      },
    ],
  },
  {
    slug: 'devenir',
    enabled: true,
    hasCase: false,
    title: 'Merkle · Devenir',
    selectorBrief: {
      'pt-BR': 'DEVENIR: THE ULTIMATE EXPERIENCE PLATFORM — ECOSSISTEMA IMERSIVO EM TEMPO REAL.',
      en: 'DEVENIR: THE ULTIMATE EXPERIENCE PLATFORM — REAL-TIME IMMERSIVE ECOSYSTEM.',
    },
    hero: {
      type: 'video',
      src: './assets/videos/thumbsHome/thumbDevenir.webm',
      fallbackGradient: 'radial-gradient(circle at 60% 45%, #1d3f5e 0%, #0d1826 58%, #06080d 100%)',
    },
  },
  {
    slug: 'dentsu',
    enabled: true,
    hasCase: false,
    title: 'Dentsu',
    selectorBrief: {
      'pt-BR': 'AI-DRIVEN VIRTUAL HUMANS — AVATARES HIPER-REALISTAS GUIADOS POR INTELIGÊNCIA CONVERSACIONAL E EXPRESSIVA.',
      en: 'AI-DRIVEN VIRTUAL HUMANS — HYPER-REALISTIC AVATARS POWERED BY CONVERSATIONAL AND EXPRESSIVE AI.',
    },
    hero: {
      type: 'none',
      fallbackGradient: 'radial-gradient(circle at 65% 42%, #1d4e5f 0%, #241433 55%, #07080d 100%)',
    },
  },
  {
    slug: 'hublot',
    enabled: true,
    hasCase: false,
    title: 'Hublot',
    selectorBrief: {
      'pt-BR': 'HOLOGRAPHIC TRY-ON — ALTA RELOJOARIA EM EXPERIÊNCIA HOLOGRÁFICA INTERATIVA PARA BOUTIQUES GLOBAIS.',
      en: 'HOLOGRAPHIC TRY-ON — HAUTE HORLOGERIE IN AN INTERACTIVE HOLOGRAPHIC BOUTIQUE EXPERIENCE.',
    },
    hero: {
      type: 'none',
      fallbackGradient: 'radial-gradient(circle at 62% 46%, #3b3527 0%, #141311 58%, #070708 100%)',
    },
  },
  {
    slug: 'montblanc',
    enabled: true,
    hasCase: false,
    title: 'Montblanc',
    selectorBrief: {
      'pt-BR': 'VR EXPERIENCE — JORNADA IMERSIVA EM REALIDADE VIRTUAL PELO UNIVERSO E ARTESANIA MONTBLANC.',
      en: 'VR EXPERIENCE — IMMERSIVE VIRTUAL REALITY JOURNEY THROUGH MONTBLANC CRAFTSMANSHIP.',
    },
    hero: {
      type: 'none',
      fallbackGradient: 'radial-gradient(circle at 64% 40%, #3d4d5c 0%, #151c24 58%, #07090d 100%)',
    },
  },
  {
    slug: 'ferrero',
    enabled: true,
    hasCase: false,
    title: 'Ferrero',
    selectorBrief: {
      'pt-BR': 'AR FOOTBALL TEAMS — EXPERIÊNCIA EM REALIDADE AUMENTADA CONECTANDO EMBALAGENS FÍSICAS E INTERAÇÃO GAMIFICADA.',
      en: 'AR FOOTBALL TEAMS — AUGMENTED REALITY EXPERIENCE CONNECTING PHYSICAL PACKAGING AND GAMIFIED PLAY.',
    },
    hero: {
      type: 'none',
      fallbackGradient: 'radial-gradient(circle at 62% 44%, #4d2c1e 0%, #1c1310 58%, #080707 100%)',
    },
  },
  {
    slug: 'subway',
    enabled: true,
    hasCase: false,
    title: 'Subway Secret Menu (AR)',
    selectorBrief: {
      'pt-BR': 'THE SECRET MENU (AR) — CAMPANHA INTERATIVA EM REALIDADE AUMENTADA DESBLOQUEANDO COMBINAÇÕES EXCLUSIVAS.',
      en: 'THE SECRET MENU (AR) — INTERACTIVE AUGMENTED REALITY CAMPAIGN UNLOCKING EXCLUSIVE COMBINATIONS.',
    },
    hero: {
      type: 'none',
      fallbackGradient: 'radial-gradient(circle at 62% 44%, #2d3d22 0%, #141811 58%, #070807 100%)',
    },
  },
  {
    slug: 'configurators',
    enabled: true,
    hasCase: false,
    title: {
      'pt-BR': 'Configuradores 3D',
      en: '3D Configurators',
    },
    selectorBrief: {
      'pt-BR': 'FROM PRODUCT TO IMMERSIVE EXPERIENCE — VISUALIZAÇÃO PBR EM TEMPO REAL DIRETO NO NAVEGADOR.',
      en: 'FROM PRODUCT TO IMMERSIVE EXPERIENCE — REAL-TIME PBR VISUALIZATION DIRECTLY IN THE BROWSER.',
    },
    hero: {
      type: 'none',
      fallbackGradient: 'radial-gradient(circle at 64% 44%, #4f3128 0%, #1b1516 58%, #08080a 100%)',
    },
  },
  {
    slug: 'nespresso',
    enabled: true,
    hasCase: false,
    title: 'Nespresso Trade Success',
    selectorBrief: {
      'pt-BR': 'TRADE SUCCESS — PLATAFORMA INTERATIVA E APRESENTAÇÃO TRIDIMENSIONAL DE PRODUTOS E SOLUÇÕES B2B.',
      en: 'TRADE SUCCESS — INTERACTIVE PLATFORM AND 3D PRODUCT SHOWCASE FOR B2B SOLUTIONS.',
    },
    hero: {
      type: 'none',
      fallbackGradient: 'radial-gradient(circle at 64% 45%, #704b14 0%, #24190b 58%, #090807 100%)',
    },
  },
  {
    slug: 'merkle-emerging',
    enabled: true,
    hasCase: false,
    title: 'Merkle Emerging Experiences',
    selectorBrief: {
      'pt-BR': 'EMERGING EXPERIENCES — AMBIENTES TRIDIMENSIONAIS E PROTOTIPAGEM ESPACIAL PARA NOVAS INTERFACES.',
      en: 'EMERGING EXPERIENCES — 3D ENVIRONMENTS AND SPATIAL PROTOTYPING FOR NEXT-GENERATION INTERFACES.',
    },
    hero: {
      type: 'none',
      fallbackGradient: 'radial-gradient(circle at 64% 44%, #10326e 0%, #0a1936 58%, #060912 100%)',
    },
  },
];

export function getEnabledCases() {
  return CASES_CATALOG.filter((c) => c.enabled !== false);
}

export function findCaseIndexBySlug(slug, list = getEnabledCases()) {
  if (!slug) return -1;
  return list.findIndex((c) => c.slug === slug);
}
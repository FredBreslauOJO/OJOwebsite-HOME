import { createCircleCTA } from '../design-system/components.js';
import { playSliderHoverSound } from '../ui/uiAudio.js';
import {
  OJO_STUDIO_INFO,
  OJO_PRACTICE_LINKS,
  renderClientCellsHTML,
  renderInstitutionalFooterHTML,
  bindInstitutionalFooter,
} from './institutionalPages.js';

function getLang(i18n) {
  const raw = String(i18n?.locale || i18n?.current || 'pt-BR').toLowerCase();
  return raw.startsWith('pt') ? 'pt-BR' : 'en';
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
    exploreWorkCta: 'VER PORTFÓLIO COMPLETO',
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
    exploreWorkCta: 'VIEW FULL PORTFOLIO',
  },
};

const PRACTICE_PAGES = {
  experiential: {
    subjectTag: 'LP Experiential & Cross-Media',
    'pt-BR': {
      docTitle: 'OJO STUDIO — Experiências Imersivas & Cross-Media',
      eyebrow: 'FRENTE 01 · EXPERIÊNCIAS IMERSIVAS, CROSS-MEDIA & ESPACIAL',
      title: 'Experiências físico-digitais que o público não apenas assiste — sente na pele.',
      lead: 'Criamos instalações interativas, jornadas em WebGL/3D em tempo real, visão computacional e ativações em AR/XR para lançamentos, eventos globais, estandes e flagship stores.',
      primaryCta: 'ORÇAR UMA EXPERIÊNCIA',
      secondaryCta: 'TESTAR DEMO AO VIVO (HYPERBODY)',
      secondaryRoute: '/experience',
      whyHeadline: 'Engenharia invisível a serviço do impacto de marca.',
      whyCards: [
        {
          num: '01',
          title: 'Interação Sem Atrito',
          desc: 'Sistemas que reagem a gesto, olhar, presença e toque direto no espaço físico ou no navegador, sem exigir aplicativos pesados.',
        },
        {
          num: '02',
          title: 'Continuidade Cross-Media',
          desc: 'Conectamos telões cenográficos, dispositivos móveis, áudio reativo e geração de artefatos únicos para cada visitante.',
        },
        {
          num: '03',
          title: 'Estabilidade de Operação Real',
          desc: 'Arquitetura gráfica em 60 FPS projetada para rodar horas seguidas em feiras, exposições e lançamentos ao vivo.',
        },
      ],
      deliverables: [
        {
          num: '01',
          title: 'Instalações Interativas & Cenografia Reativa',
          desc: 'Paredes de LED generativas, projeções sensoriais e ambientes responsivos para eventos corporativos, feiras e museus.',
        },
        {
          num: '02',
          title: 'Experiências WebGL & 3D no Navegador',
          desc: 'Showcases espaciais interativos que transformam o site de lançamento de um produto em uma experiência memorável.',
        },
        {
          num: '03',
          title: 'Visão Computacional & Biometria Local',
          desc: 'Espelhos neurais e instalações guiadas por captura óptica de mãos, rosto e movimento em tempo real.',
        },
        {
          num: '04',
          title: 'WebAR & Computação Espacial (XR/VR)',
          desc: 'Experiências imersivas para smartphones e headsets espaciais com direção de arte e iluminação de nível cinematográfico.',
        },
        {
          num: '05',
          title: 'Ativações Phygital para Varejo & Flagships',
          desc: 'Vitrines reativas, totens táteis e experiências de personalização de produto no ponto de venda.',
        },
        {
          num: '06',
          title: 'P&D Criativo para Agências & Concorrências',
          desc: 'Braço de inovação e prototipagem técnica sênior para viabilizar ideias inéditas de campanha.',
        },
      ],
      cases: [
        {
          meta: 'WEBGL2 · VISÃO COMPUTACIONAL · 3D',
          title: 'HYPERBODY (Live Manifesto)',
          desc: 'Jornada interativa autoral em 7 atos com rastreamento óptico e geração procedural de escultura .STL/.GLB.',
          cta: 'EXPERIMENTAR AGORA →',
          route: '/experience',
        },
        {
          meta: 'REALIDADE AUMENTADA & ATIVAÇÃO',
          title: 'Merkle AR & Experience',
          desc: 'Camadas espaciais interativas e experiências imersivas conectando presença física e narrativa digital.',
          cta: 'VER NO PORTFÓLIO →',
          route: '/work',
        },
        {
          meta: 'ECOSSISTEMA INTERATIVO AUTOMOTIVO',
          title: 'BMW Interactive Experiences',
          desc: 'Exploração tátil de produto e interfaces em tempo real para apresentação de engenharia e design.',
          cta: 'VER NO PORTFÓLIO →',
          route: '/work',
        },
      ],
      formHeadline: 'Planejando um lançamento, evento ou ativação especial?',
      formLead: 'Compartilhe a data do evento, local ou objetivo da campanha. Retornamos rapidamente com viabilidade técnica, caminhos criativos e orçamento.',
    },
    en: {
      docTitle: 'OJO STUDIO — Experiential & Cross-Media',
      eyebrow: 'PRACTICE 01 · IMMERSIVE EXPERIENCES, CROSS-MEDIA & SPATIAL',
      title: 'Phygital brand experiences audiences don’t just watch — they feel.',
      lead: 'We build interactive installations, real-time WebGL/3D journeys, computer-vision systems, and AR/XR activations for global launches, trade shows, exhibitions, and flagship stores.',
      primaryCta: 'SCOPE AN EXPERIENCE',
      secondaryCta: 'TRY LIVE DEMO (HYPERBODY)',
      secondaryRoute: '/experience',
      whyHeadline: 'Invisible engineering in service of unforgettable brand recall.',
      whyCards: [
        {
          num: '01',
          title: 'Frictionless Natural Interaction',
          desc: 'Interfaces driven by gesture, gaze, presence, and touch—on-site or directly in the browser without heavy app downloads.',
        },
        {
          num: '02',
          title: 'True Cross-Media Continuity',
          desc: 'Bridging architectural LED stages, mobile devices, reactive sound, and personalized 3D keepsakes for every visitor.',
        },
        {
          num: '03',
          title: 'Mission-Critical 60 FPS Stability',
          desc: 'Custom shaders and real-time software engineered to run reliably across multi-day exhibitions and live keynotes.',
        },
      ],
      deliverables: [
        {
          num: '01',
          title: 'Interactive Installations & Reactive Scenography',
          desc: 'Responsive LED walls, spatial projections, and sensory rooms for launches, booths, and cultural spaces.',
        },
        {
          num: '02',
          title: 'WebGL & Real-Time 3D Web Experiences',
          desc: 'Browser-based spatial storytelling that turns a digital launch into an iconic interactive showcase.',
        },
        {
          num: '03',
          title: 'Computer Vision & Live Generative Systems',
          desc: 'Neural mirrors and real-time body/face tracking installations tailored to each participant.',
        },
        {
          num: '04',
          title: 'WebAR & Spatial Computing (XR/VR)',
          desc: 'High-craft augmented and virtual reality experiences built with optical lighting precision.',
        },
        {
          num: '05',
          title: 'Flagship Retail & Showroom Activations',
          desc: 'Smart kiosks, reactive windows, and interactive product tables that elevate physical retail.',
        },
        {
          num: '06',
          title: 'Creative R&D Partner for Agencies & Brands',
          desc: 'Senior creative-technology prototyping to bring ambitious, first-of-their-kind concepts to life.',
        },
      ],
      cases: [
        {
          meta: 'WEBGL2 · COMPUTER VISION · 3D',
          title: 'HYPERBODY (Live Manifesto)',
          desc: '7-act interactive browser experience featuring optical tracking and procedural 3D crystal fabrication.',
          cta: 'LAUNCH LIVE DEMO →',
          route: '/experience',
        },
        {
          meta: 'AUGMENTED REALITY & ACTIVATION',
          title: 'Merkle AR & Experience',
          desc: 'Spatial interactive layers bridging physical environments and real-time digital storytelling.',
          cta: 'VIEW IN PORTFOLIO →',
          route: '/work',
        },
        {
          meta: 'AUTOMOTIVE INTERACTIVE ECOSYSTEM',
          title: 'BMW Interactive Experiences',
          desc: 'Real-time tactile exploration designed to showcase automotive design and engineering.',
          cta: 'VIEW IN PORTFOLIO →',
          route: '/work',
        },
      ],
      formHeadline: 'Planning a product launch, keynote, or spatial activation?',
      formLead: 'Share your event date, venue, or campaign goal. We reply promptly with technical feasibility, creative direction, and budget parameters.',
    },
  },

  cgi: {
    subjectTag: 'LP CGI, 3D Animation & Film',
    'pt-BR': {
      docTitle: 'OJO STUDIO — Animação 3D, CGI & Filmes de Produto',
      eyebrow: 'FRENTE 02 · ANIMAÇÃO 3D, CGI & FILMES DE MARCA',
      title: 'Filmes em CGI e animação 3D onde precisão óptica desperta desejo.',
      lead: 'Produzimos filmes de lançamento, animações hiper-realistas de produto e key visuals esculturais para o setor automotivo, relojoaria, luxo, consumo e indústria — sem os limites físicos de um set tradicional.',
      primaryCta: 'ORÇAR FILME OU CGI',
      secondaryCta: 'ASSISTIR CASE IM MOTORS',
      secondaryRoute: '/work/im-motors',
      whyHeadline: 'Controle absoluto de luz, câmera e matéria em múltiplas mídias.',
      whyCards: [
        {
          num: '01',
          title: 'Lookdev Automotivo & de Luxo',
          desc: 'Rigor obsessivo em reflexos, refração de vidro, metais escovados, líquidos e microtexturas com direção de fotografia cinematográfica.',
        },
        {
          num: '02',
          title: 'Um Pipeline, Toda a Campanha',
          desc: 'A mesma cena 3D gera o filme 4K de TV/DOOH, cortes verticais para social, stills para mídia impressa e ativos para Web/AR.',
        },
        {
          num: '03',
          title: 'Direção Criativa Integrada',
          desc: 'Assumimos do roteiro visual, storyboard e animatic até simulação física, pós-produção óptica e sound design.',
        },
      ],
      deliverables: [
        {
          num: '01',
          title: 'Filmes Hero de Lançamento 100% CGI',
          desc: 'Filmes publicitários e de revelação de produto com movimentos de câmera impossíveis no mundo físico.',
        },
        {
          num: '02',
          title: 'Animação 3D de Produto & Packshots',
          desc: 'Peças dinâmicas de alto impacto destacando design industrial, ergonomia, ingredientes e acabamento.',
        },
        {
          num: '03',
          title: 'Key Visuals & Stills Hiper-Realistas',
          desc: 'Imagens em altíssima resolução para campanhas globais, OOH, pontos de venda e e-commerce premium.',
        },
        {
          num: '04',
          title: 'Explosão Técnica & Engenharia Invisível',
          desc: 'Visualização clara e sofisticada de componentes internos, mecanismos, hardware e soluções B2B/industriais.',
        },
        {
          num: '05',
          title: 'Simulações Físicas & Motion Design 3D',
          desc: 'Fluidos, partículas, tecidos, dinâmicas rígidas e vinhetas esculturais para campanhas digitais e DOOH.',
        },
        {
          num: '06',
          title: 'Gêmeos Digitais Prontos para Tempo Real',
          desc: 'Conversão e otimização de CAD industrial para uso simultâneo em cinema CGI e configuradores web.',
        },
      ],
      cases: [
        {
          meta: 'DIREÇÃO CRIATIVA · CGI · FILME GLOBAL',
          title: 'IM Motors',
          desc: 'Filme de lançamento e série óptica de stills explorando aerodinâmica fluida e superfícies elétricas.',
          cta: 'ABRIR ESTUDO DE CASO →',
          route: '/work/im-motors',
        },
        {
          meta: 'ALTA RELOJOARIA & LUXO · LOOKDEV',
          title: 'Hublot & Montblanc',
          desc: 'Estudos de precisão micro-óptica, metais nobres e iluminação dramática para produtos icônicos.',
          cta: 'VER NO PORTFÓLIO →',
          route: '/work',
        },
        {
          meta: 'CONSUMO & SIMULAÇÃO SENSORIAL',
          title: 'Ferrero & Nespresso',
          desc: 'Direção de movimento, texturas apetitosas e atmosfera sensorial em filmes e peças de produto.',
          cta: 'VER NO PORTFÓLIO →',
          route: '/work',
        },
      ],
      formHeadline: 'Precisa lançar um produto com impacto cinematográfico?',
      formLead: 'Informe o tipo de produto, duração/entregáveis desejados (filme, cortes, stills) e janela de lançamento para montarmos um orçamento preciso.',
    },
    en: {
      docTitle: 'OJO STUDIO — 3D Animation, CGI & Product Films',
      eyebrow: 'PRACTICE 02 · 3D ANIMATION, CGI & BRAND FILMS',
      title: 'CGI films and 3D motion direction where optical precision meets desire.',
      lead: 'We craft launch films, photorealistic 3D product animations, and sculptural key visuals for automotive, luxury, consumer, and industrial brands—transcending the limits of physical shoots.',
      primaryCta: 'QUOTE A CGI FILM',
      secondaryCta: 'WATCH IM MOTORS CASE',
      secondaryRoute: '/work/im-motors',
      whyHeadline: 'Total mastery over camera, light, and matter across every screen.',
      whyCards: [
        {
          num: '01',
          title: 'Automotive & Luxury Lookdev',
          desc: 'Obsessive craft in reflections, glass refraction, fine metals, liquids, and tactile surfaces guided by virtual cinematography.',
        },
        {
          num: '02',
          title: 'One 3D Pipeline, Full Campaign',
          desc: 'A single master 3D production yields 4K hero films, social cutdowns, high-res print/OOH stills, and real-time web assets.',
        },
        {
          num: '03',
          title: 'End-to-End Creative Direction',
          desc: 'From concept, storyboard, and animatic to physical simulation, optical compositing, and bespoke sound design.',
        },
      ],
      deliverables: [
        {
          num: '01',
          title: 'Full-CGI Launch & Brand Films',
          desc: 'Cinematic reveal films featuring bold lighting and camera choreography impossible on a live-action stage.',
        },
        {
          num: '02',
          title: '3D Product Animation & Dynamic Packshots',
          desc: 'High-impact motion pieces showcasing industrial design, materials, ergonomics, and craftsmanship.',
        },
        {
          num: '03',
          title: 'Hyper-Realistic Key Visuals & Stills',
          desc: 'Ultra-high-resolution renders for global print, DOOH billboards, retail displays, and flagship e-commerce.',
        },
        {
          num: '04',
          title: 'Technical Cutaways & Engineering Reveal',
          desc: 'Refined visualization of internal mechanisms, medical/pharma precision, and complex industrial technology.',
        },
        {
          num: '05',
          title: 'Physical Simulations & Sculptural Motion',
          desc: 'Fluids, cloth, particles, and abstract 3D motion systems tailored for social campaigns and DOOH.',
        },
        {
          num: '06',
          title: 'CAD-to-Cinema & Real-Time Asset Prep',
          desc: 'Transforming engineering CAD data into pristine visual assets ready for both film rendering and WebGL.',
        },
      ],
      cases: [
        {
          meta: 'CREATIVE DIRECTION · CGI · LAUNCH FILM',
          title: 'IM Motors',
          desc: 'Global launch film and optical still series sculpting light across next-generation electric surfaces.',
          cta: 'OPEN CASE STUDY →',
          route: '/work/im-motors',
        },
        {
          meta: 'HAUTE HORLOGERIE & LUXURY · LOOKDEV',
          title: 'Hublot & Montblanc',
          desc: 'Micro-optical precision, precious metals, and dramatic studio lighting for luxury icons.',
          cta: 'VIEW IN PORTFOLIO →',
          route: '/work',
        },
        {
          meta: 'SENSORY CONSUMER GOODS · CGI',
          title: 'Ferrero & Nespresso',
          desc: 'Tactile material simulation and appetite-driven visual direction across film and campaign assets.',
          cta: 'VIEW IN PORTFOLIO →',
          route: '/work',
        },
      ],
      formHeadline: 'Launching a product that demands world-class CGI?',
      formLead: 'Tell us about your product, target deliverables (hero film, cutdowns, stills), and launch window for a tailored production estimate.',
    },
  },

  digital: {
    subjectTag: 'LP Websites & Landing Pages',
    'pt-BR': {
      docTitle: 'OJO STUDIO — Websites Flagship, Plataformas & Landing Pages',
      eyebrow: 'FRENTE 03 · WEBSITES FLAGSHIP, PLATAFORMAS & LANDING PAGES',
      title: 'Websites e landing pages que unem direção de arte autoral, velocidade e conversão.',
      lead: 'Projetamos e desenvolvemos websites institucionais flagship, landing pages de campanha, showcases 3D interativos e configuradores web para marcas que precisam se destacar de templates genéricos e converter com consistência.',
      primaryCta: 'ORÇAR WEBSITE OU LP',
      secondaryCta: 'EXPLORAR PORTFÓLIO',
      secondaryRoute: '/work',
      whyHeadline: 'Design que posiciona sua marca no topo — engenharia que carrega rápido e vende.',
      whyCards: [
        {
          num: '01',
          title: 'Autoridade Visual Acima do Padrão',
          desc: 'Tipografia precisa, microinterações fluidas, motion editorial e integração 3D/vídeo que elevam imediatamente o valor percebido do seu produto.',
        },
        {
          num: '02',
          title: 'Arquitetura Orientada à Conversão',
          desc: 'Narrativa clara, hierarquia de informação pensada para decisores e CTAs estratégicos desenhados para campanhas de tráfego pago.',
        },
        {
          num: '03',
          title: 'Performance Técnica & Autonomia',
          desc: 'Código limpo, carregamento veloz (Core Web Vitals / SEO), responsividade impecável no mobile e fácil gestão de conteúdo.',
        },
      ],
      deliverables: [
        {
          num: '01',
          title: 'Websites Institucionais Flagship',
          desc: 'A vitrine principal da sua empresa reconstruída com identidade forte, clareza comercial e acabamento internacional.',
        },
        {
          num: '02',
          title: 'Landing Pages de Campanha & Lançamento',
          desc: 'Páginas focadas em um produto, vertical ou oferta específica, prontas para maximizar o retorno de mídia paga.',
        },
        {
          num: '03',
          title: 'Configuradores 3D & Showcases de Produto',
          desc: 'Visualizadores interativos de produtos no navegador com troca de materiais, ângulos e detalhes técnicos em tempo real.',
        },
        {
          num: '04',
          title: 'Design Systems & UI Kits Escaláveis',
          desc: 'Bibliotecas de tokens, componentes documentados e padrões visuais para manter consistência em múltiplos produtos digitais.',
        },
        {
          num: '05',
          title: 'Engenharia Front-End Criativa & WebGL',
          desc: 'Desenvolvimento sob medida com transições fluidas, shaders leves, animações GSAP e integração com o seu CMS ou CRM.',
        },
        {
          num: '06',
          title: 'Hotsites de Eventos & Relatórios Interativos',
          desc: 'Plataformas editoriais dinâmicas para lançamentos anuais, apresentações a investidores e campanhas globais.',
        },
      ],
      cases: [
        {
          meta: 'CONFIGURADOR WEB & INTERFACE DE PRODUTO',
          title: 'BMW Configurator & App',
          desc: 'Experiência digital focada em exploração visual de modelos, acabamentos e tomada de decisão fluida.',
          cta: 'VER NO PORTFÓLIO →',
          route: '/work',
        },
        {
          meta: 'PRESENÇA B2B GLOBAL & CLAREZA TÉCNICA',
          title: 'SCHOTT Pharma & Siemens',
          desc: 'Tradução de soluções industriais e científicas complexas em interfaces digitais limpas e persuasivas.',
          cta: 'VER NO PORTFÓLIO →',
          route: '/work',
        },
        {
          meta: 'SHOWCASE DE PRODUTO & PERFORMANCE',
          title: 'Canyon Digital Experience',
          desc: 'Apresentação digital de alta energia combinando engenharia de produto, vídeo e narrativa de conversão.',
          cta: 'VER NO PORTFÓLIO →',
          route: '/work',
        },
      ],
      formHeadline: 'Precisa de um novo website flagship ou landing pages de campanha?',
      formLead: 'Conte se o foco é reposicionar o site principal da empresa, criar landing pages de performance ou lançar um showcase interativo de produto.',
    },
    en: {
      docTitle: 'OJO STUDIO — Flagship Websites, Platforms & Landing Pages',
      eyebrow: 'PRACTICE 03 · FLAGSHIP WEBSITES, PLATFORMS & LANDING PAGES',
      title: 'Websites and landing pages uniting distinctive craft, speed, and conversion.',
      lead: 'We design and engineer flagship corporate websites, high-converting campaign landing pages, interactive 3D product showcases, and web configurators for brands outgrowing cookie-cutter templates.',
      primaryCta: 'QUOTE A WEBSITE OR LP',
      secondaryCta: 'EXPLORE PORTFOLIO',
      secondaryRoute: '/work',
      whyHeadline: 'Design that elevates perceived value — engineering built to load fast and convert.',
      whyCards: [
        {
          num: '01',
          title: 'Bespoke Visual Authority',
          desc: 'Editorial typography, tactile motion, and seamless video/3D integration that set your brand apart on first scroll.',
        },
        {
          num: '02',
          title: 'Conversion-Driven Architecture',
          desc: 'Clear value propositions, decision-maker hierarchy, and friction-free flows engineered for paid acquisition traffic.',
        },
        {
          num: '03',
          title: 'Performance & Content Autonomy',
          desc: 'Clean modern code, strong Core Web Vitals & technical SEO, mobile excellence, and straightforward content updates.',
        },
      ],
      deliverables: [
        {
          num: '01',
          title: 'Flagship Corporate & Brand Websites',
          desc: 'Your primary digital presence reimagined with sharp positioning, refined motion, and global polish.',
        },
        {
          num: '02',
          title: 'Campaign & Product Landing Pages',
          desc: 'Focused, high-velocity pages tailored to specific ad campaigns, verticals, and commercial launches.',
        },
        {
          num: '03',
          title: '3D Web Configurators & Product Showcases',
          desc: 'Real-time interactive product explorers allowing users to inspect materials, features, and angles in the browser.',
        },
        {
          num: '04',
          title: 'Scalable Design Systems & UI Tokens',
          desc: 'Modular component libraries and visual guidelines ensuring coherence across your entire digital ecosystem.',
        },
        {
          num: '05',
          title: 'Creative Front-End & WebGL Engineering',
          desc: 'Custom builds featuring smooth transitions, GSAP choreography, lightweight shaders, and CMS/CRM integration.',
        },
        {
          num: '06',
          title: 'Launch Microsites & Interactive Reports',
          desc: 'Dynamic editorial platforms for flagship releases, keynotes, and executive storytelling.',
        },
      ],
      cases: [
        {
          meta: 'WEB CONFIGURATOR & PRODUCT UI',
          title: 'BMW Configurator & App',
          desc: 'Digital product interface focused on tactile visual customization and intuitive user flow.',
          cta: 'VIEW IN PORTFOLIO →',
          route: '/work',
        },
        {
          meta: 'GLOBAL B2B & TECHNICAL CLARITY',
          title: 'SCHOTT Pharma & Siemens',
          desc: 'Translating sophisticated industrial and scientific capabilities into clear, high-trust digital interfaces.',
          cta: 'VIEW IN PORTFOLIO →',
          route: '/work',
        },
        {
          meta: 'PRODUCT SHOWCASE & CONVERSION',
          title: 'Canyon Digital Experience',
          desc: 'High-velocity product storytelling uniting engineering detail, motion, and commercial clarity.',
          cta: 'VIEW IN PORTFOLIO →',
          route: '/work',
        },
      ],
      formHeadline: 'Ready to build a flagship website or campaign landing pages?',
      formLead: 'Let us know whether you are overhauling your main site, scaling paid-media landing pages, or building an interactive product showcase.',
    },
  },

  branding: {
    subjectTag: 'LP Living Branding & Identity',
    'pt-BR': {
      docTitle: 'OJO STUDIO — Living Branding, Estratégia & Identidades Dinâmicas',
      eyebrow: 'FRENTE 04 · LIVING BRANDING, CONSULTORIA & IDENTIDADES DINÂMICAS',
      title: 'Marcas vivas: rigor de consultoria estratégica com sistemas visuais dinâmicos, reativos e nativos para o digital.',
      lead: 'Construímos e reposicionamos marcas para um mundo em movimento. Combinamos diagnóstico de negócio, posicionamento e arquitetura de marca com identidades vivas — sistemas gráficos cinéticos, generativos e procedurais que respiram em telas, produtos, filmes e espaços.',
      primaryCta: 'INICIAR PROJETO DE MARCA',
      secondaryCta: 'CONHECER O ESTÚDIO',
      secondaryRoute: '/about',
      whyHeadline: 'Além do logotipo estático em PDF: marcas pensadas como organismos vivos.',
      whyCards: [
        {
          num: '01',
          title: 'Fundação Estratégica & Posicionamento',
          desc: 'Toda forma nasce de clareza de negócio: investigamos mercado, proposta de valor, arquitetura de portfólio e tom de voz antes de desenhar.',
        },
        {
          num: '02',
          title: 'Identidades Dinâmicas & Procedurais',
          desc: 'Na tradição dos grandes estúdios internacionais de marcas em movimento, criamos sistemas visuais que reagem a dados, som, interação e contexto.',
        },
        {
          num: '03',
          title: 'Coerência do Digital ao Físico',
          desc: 'Uma linguagem única que funciona com a mesma força no ícone de app, em filmes 3D, no design system do site, em embalagens e espaços.',
        },
      ],
      deliverables: [
        {
          num: '01',
          title: 'Consultoria, Diagnóstico & Posicionamento',
          desc: 'Pesquisa competitiva, plataforma estratégica de marca, proposta de valor, manifesto e arquitetura de produtos/serviços.',
        },
        {
          num: '02',
          title: 'Identidade Visual Completa & Tipografia',
          desc: 'Símbolo, logotipo, sistema tipográfico, paleta óptica, grids modulares e direção de arte fotográfica e 3D.',
        },
        {
          num: '03',
          title: 'Motion Branding & Comportamento Cinético',
          desc: 'Regras claras de como a marca se move, transiciona, assina vídeos e responde ao toque em interfaces digitais.',
        },
        {
          num: '04',
          title: 'Sistemas Visuais Generativos & Reativos',
          desc: 'Ferramentas proprietárias em código/WebGL para sua equipe gerar grafismos, texturas e key visuals exclusivos sob regras da marca.',
        },
        {
          num: '05',
          title: 'Identidade Verbal, Naming & Sonic Branding',
          desc: 'Naming de empresa ou produto, diretrizes de narrativa verbal e assinatura sonora para pontos de contato digitais.',
        },
        {
          num: '06',
          title: 'Brandbook Digital Vivo & Toolkits Práticos',
          desc: 'Documentação online interativa, templates editáveis e tokens prontos para times internos de marketing, design e engenharia.',
        },
      ],
      cases: [
        {
          meta: 'UNIVERSO DE MARCA · DIREÇÃO SENSORIAL',
          title: 'Devenir',
          desc: 'Construção de atmosfera, linguagem óptica em movimento e sistema visual expressivo para presença digital.',
          cta: 'VER NO PORTFÓLIO →',
          route: '/work',
        },
        {
          meta: 'IDENTIDADE DIGITAL-FIRST & SISTEMA',
          title: 'DeeCee & Plane Aviation',
          desc: 'Posicionamento visual contemporâneo desenhado para escalar com precisão em interfaces, vídeo e pontos físicos.',
          cta: 'VER NO PORTFÓLIO →',
          route: '/work',
        },
        {
          meta: 'SISTEMAS EM MOVIMENTO & DIREÇÃO GLOBAL',
          title: 'dentsu & Parceiros Globais',
          desc: 'Desdobramento de linguagens visuais dinâmicas para campanhas multi-mercado e ecossistemas digitais.',
          cta: 'VER NO PORTFÓLIO →',
          route: '/work',
        },
      ],
      formHeadline: 'Criando uma nova marca ou evoluindo sua identidade atual para o digital?',
      formLead: 'Conte o momento da sua empresa (lançamento, rebranding, fusão ou novo produto). Estruturamos um plano sob medida unindo estratégia e sistema visual vivo.',
    },
    en: {
      docTitle: 'OJO STUDIO — Living Branding, Strategy & Dynamic Identities',
      eyebrow: 'PRACTICE 04 · LIVING BRANDING, CONSULTANCY & DYNAMIC IDENTITIES',
      title: 'Living brands: strategic consultancy rigor paired with dynamic, reactive, digital-native identity systems.',
      lead: 'We build and reposition brands for a world in constant motion. We unite business strategy, positioning, and brand architecture with living visual systems—kinetic, reactive, and procedural identities built natively for screens, products, film, and space.',
      primaryCta: 'START A BRANDING PROJECT',
      secondaryCta: 'ABOUT THE STUDIO',
      secondaryRoute: '/about',
      whyHeadline: 'Beyond static PDF guidelines: brands engineered as living organisms.',
      whyCards: [
        {
          num: '01',
          title: 'Strategic Consultancy & Positioning',
          desc: 'Every visual decision starts with business clarity: market territory, value proposition, brand architecture, and verbal voice.',
        },
        {
          num: '02',
          title: 'Dynamic, Reactive & Procedural Systems',
          desc: 'Inspired by the vanguard of moving-brand design, we craft identities that respond to motion, data, sound, and user interaction.',
        },
        {
          num: '03',
          title: 'Cohesion Across Digital & Physical',
          desc: 'A unified design language commanding equal presence across product UI, 3D motion, web flagships, packaging, and environments.',
        },
      ],
      deliverables: [
        {
          num: '01',
          title: 'Brand Strategy, Audit & Positioning',
          desc: 'Competitive landscape, strategic platform, value proposition, portfolio architecture, and foundational brand narrative.',
        },
        {
          num: '02',
          title: 'Core Visual Identity & Art Direction',
          desc: 'Wordmark, symbol, typographic hierarchy, optical color systems, modular grids, and 3D/photographic direction.',
        },
        {
          num: '03',
          title: 'Motion Branding & Kinetic Principles',
          desc: 'Defining how the brand moves, transitions, signs off films, and behaves across interactive interfaces.',
        },
        {
          num: '04',
          title: 'Generative & Procedural Brand Tools',
          desc: 'Custom browser-based generators empowering your team to create endless on-brand patterns, visuals, and motion assets.',
        },
        {
          num: '05',
          title: 'Naming, Verbal & Sonic Identity',
          desc: 'Company or product naming, tone-of-voice playbooks, and tactile UI/brand sound signatures.',
        },
        {
          num: '06',
          title: 'Interactive Digital Brandbooks & Toolkits',
          desc: 'Living online guidelines, design tokens, and practical templates ready for marketing, product, and engineering teams.',
        },
      ],
      cases: [
        {
          meta: 'BRAND UNIVERSE · SENSORY DIRECTION',
          title: 'Devenir',
          desc: 'Sculptural moving-image language and expressive visual identity crafted for digital-first storytelling.',
          cta: 'VIEW IN PORTFOLIO →',
          route: '/work',
        },
        {
          meta: 'DIGITAL-NATIVE IDENTITY & SYSTEMS',
          title: 'DeeCee & Plane Aviation',
          desc: 'Contemporary visual positioning built to scale cleanly across digital products, motion, and physical touchpoints.',
          cta: 'VIEW IN PORTFOLIO →',
          route: '/work',
        },
        {
          meta: 'KINETIC GUIDELINES & GLOBAL ROLLOUT',
          title: 'dentsu & Global Partners',
          desc: 'Dynamic visual systems deployed across multi-market campaigns and interactive ecosystems.',
          cta: 'VIEW IN PORTFOLIO →',
          route: '/work',
        },
      ],
      formHeadline: 'Building a new brand or evolving an existing identity for the digital era?',
      formLead: 'Share your business stage (new venture, rebrand, product spin-off). We will outline a tailored scope bridging strategy and a living identity system.',
    },
  },
};

export function renderPracticeLandingPage({ container, router, i18n, practiceKey = 'experiential' }) {
  const resolvedKey = PRACTICE_PAGES[practiceKey] ? practiceKey : 'experiential';
  const pageSpec = PRACTICE_PAGES[resolvedKey];

  const wrap = document.createElement('div');
  wrap.className = `inst-page inst-page--lp inst-page--lp-${resolvedKey}`;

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

    const otherPracticesHtml = OJO_PRACTICE_LINKS.filter((p) => p.key !== resolvedKey)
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

      ${renderInstitutionalFooterHTML(i18n, router, { activePractice: resolvedKey })}
    `;

    // Ações do Hero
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
      router.navigate(copy.secondaryRoute);
    });
    heroActions.append(primaryHeroBtn, secondaryHeroBtn);

    // Links internos SPA
    wrap.querySelectorAll('[data-lp-route]').forEach((el) => {
      el.addEventListener('pointerenter', () => playSliderHoverSound());
      el.addEventListener('click', (e) => {
        e.preventDefault();
        router.navigate(el.dataset.lpRoute);
      });
    });

    // Seleção de horizonte de prazo
    const timelineBtns = Array.from(wrap.querySelectorAll('[data-timeline-idx]'));
    timelineBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.timelineIdx = Number(btn.dataset.timelineIdx);
        timelineBtns.forEach((b, i) => b.classList.toggle('is-selected', i === draft.timelineIdx));
      });
    });

    // Formulário de conversão da campanha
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
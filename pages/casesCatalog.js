import sampleFields from './caseTemplate.js';
import caseMedia from './caseMedia.js';

export const DEFAULT_PORTFOLIO_SLUG = 'bmw-brand-identity';

// Ordem cronológica dos projetos premiados (2021 BMW -> 2023 Devenir -> 2026 Siemens) seguida dos demais cases
const DEFAULT_FOLDER_LIST = [
  'BMW',
  'DEVENIR',
  'SIEMENS',
  'IM',
  'BMWCONFIGURATOR',
  'SCHOTT',
  'MERKLEEXP',
  'BMWAPP',
  'CANNYON',
  'DEECEE',
  'DENTSU',
  'FERRERO',
  'HUBLOT',
  'MERKLE-AR',
  'MONTBLANC',
  'NESPRESSO',
  'PLANEAVIATION',
  'SUBWAY',
];

const FOLDER_DISPLAY_NAMES = {
  BMW: 'BMW Global Brand Identity',
  DEVENIR: 'Devenir',
  SIEMENS: 'Siemens Experience Room',
  IM: 'IM Motors',
  BMWCONFIGURATOR: 'BMW Configurator',
  SCHOTT: 'SCHOTT Pharma',
  MERKLEEXP: 'Merkle Experience',
  BMWAPP: 'BMW App',
  CANNYON: 'Canyon',
  DEECEE: 'DeeCee',
  DENTSU: 'Dentsu',
  FERRERO: 'Ferrero',
  HUBLOT: 'Hublot',
  'MERKLE-AR': 'Merkle AR',
  MONTBLANC: 'Montblanc',
  NESPRESSO: 'Nespresso',
  PLANEAVIATION: 'Plane Aviation',
  SUBWAY: 'Subway',
};

const FOLDER_SLUGS = {
  CANNYON: 'canyon',
  BMW: 'bmw-brand-identity',
  DEVENIR: 'devenir',
  SIEMENS: 'siemens-experience-room',
  IM: 'im-motors',
  BMWCONFIGURATOR: 'bmw-configurator',
  SCHOTT: 'schott-pharma',
  MERKLEEXP: 'merkle-experience',
};

const PUBLISHED_CASE_SPECS = {
  BMW: {
    client: 'BMW GROUP',
    year: '2021',
    scope: {
      'pt-BR': 'Branding · 2021 Red Dot Award',
      en: 'Branding · 2021 Red Dot Award',
    },
    selectorBrief: {
      'pt-BR': 'Redesenho do sistema visual global unificando BMW, BMW M e BMW i.\nEm parceria com BECC Agency.',
      en: 'Global visual identity redesign unifying BMW, BMW M, and BMW i.\nIn partnership with BECC Agency.',
    },
    coverShort: {
      'pt-BR': 'Evolução global da identidade visual da BMW para maior abertura, legibilidade e adaptação entre meios digitais e físicos.\nEm parceria com BECC Agency.',
      en: 'Global evolution of BMW’s visual identity for greater openness, legibility, and adaptability across digital and physical media.\nIn partnership with BECC Agency.',
    },
    headline: {
      'pt-BR': 'Um sistema visual global preparado para o ambiente digital e para as submarcas BMW.',
      en: 'A global visual system built for digital environments and BMW sub-brands.',
    },
    challenge: {
      'pt-BR': 'Como unificar a expressão visual de BMW, BMW M e BMW i com regras claras para interfaces digitais, comunicação e produto?',
      en: 'How do you unify the visual expression of BMW, BMW M, and BMW i with clear rules across digital interfaces, communication, and product?',
    },
    process: {
      'pt-BR': 'Contribuímos para a definição dos princípios visuais, transparência, tipografia e comportamento do sistema de marca em múltiplos pontos de contato.',
      en: 'We contributed to defining visual principles, transparency, typography, and brand system behavior across multiple touchpoints.',
    },
    result: {
      'pt-BR': 'Implementação global distinguida com o Red Dot Award (2021).\nEm parceria com BECC Agency.',
      en: 'Global rollout honored with the Red Dot Award (2021).\nIn partnership with BECC Agency.',
    },
    hero: {
      type: 'image',
      src: './assets/optimized/cover.d7889a50cdff.webp',
    },
    gallery: [
      { type: 'image', src: './assets/optimized/cover.d7889a50cdff.webp', caption: { 'pt-BR': '2021 · BMW Global Brand Identity', en: '2021 · BMW Global Brand Identity' } },
    ],
  },
  DEVENIR: {
    client: 'DENTSU / MERKLE',
    year: '2023',
    scope: {
      'pt-BR': 'Experiência Imersiva · 2023 Webby & w3 Best in Show',
      en: 'Immersive Experience · 2023 Webby & w3 Best in Show',
    },
    selectorBrief: {
      'pt-BR': 'Sinais captados por um headset EEG transformam uma paisagem digital em tempo real.\nEm parceria com Dentsu / Merkle.',
      en: 'Signals captured by an EEG headset transform a digital landscape in real time.\nIn partnership with Dentsu / Merkle.',
    },
    coverShort: {
      'pt-BR': 'Instalação com interface cérebro-computador em que a atenção e os sinais mentais do visitante esculpem luz, som e matéria digital.\nEm parceria com Dentsu / Merkle.',
      en: 'Brain-computer interface installation where visitor focus and neural signals sculpt light, sound, and digital matter.\nIn partnership with Dentsu / Merkle.',
    },
    headline: {
      'pt-BR': 'A forma mais pura de interação entre percepção humana e paisagem digital.',
      en: 'The purest form of interaction between human perception and digital landscape.',
    },
    challenge: {
      'pt-BR': 'Como tornar visível e sensível uma interação sem gestos físicos ou telas táteis, partindo diretamente dos sinais captados por um headset EEG?',
      en: 'How can interaction without physical gestures or touchscreens become visible and tangible, driven directly by signals from an EEG headset?',
    },
    process: {
      'pt-BR': 'Traduzimos variações de foco e atividade cerebral em parâmetros de luz, atmosfera e movimento em tempo real, criando uma resposta imediata e contemplativa.',
      en: 'We translated shifts in focus and brain activity into real-time lighting, atmosphere, and motion parameters, creating an immediate, contemplative response.',
    },
    result: {
      'pt-BR': 'Distinguido em 2023 com The Webby Awards (People’s Voice Winner) e w3 Awards (Best in Show).\nEm parceria com Dentsu / Merkle.',
      en: 'Honored in 2023 with The Webby Awards (People’s Voice Winner) and w3 Awards (Best in Show).\nIn partnership with Dentsu / Merkle.',
    },
    hero: {
      type: 'video',
      src: './assets/videos/thumbsHome/thumbDevenir.webm',
      poster: './assets/optimized/cover.d7889a50cdff.webp',
    },
    gallery: [
      { type: 'video', src: './assets/videos/thumbsHome/thumbDevenir.webm', caption: { 'pt-BR': '2023 · Devenir', en: '2023 · Devenir' } },
    ],
  },
  SIEMENS: {
    client: 'SIEMENS',
    year: '2026',
    scope: {
      'pt-BR': 'Experiências Imersivas · 2026 Red Dot Award',
      en: 'Immersive Experiences · 2026 Red Dot Award',
    },
    selectorBrief: {
      'pt-BR': 'Instalação imersiva em Zug onde a voz e as escolhas do visitante moldam o percurso.\nEm parceria com Dentsu / Merkle.',
      en: 'Immersive installation in Zug where visitor voice and choices shape the journey.\nIn partnership with Dentsu / Merkle.',
    },
    coverShort: {
      'pt-BR': 'Espaço adaptativo guiado por voz e IA em Zug que torna o portfólio tecnológico da Siemens explorável em tempo real.\nEm parceria com Dentsu / Merkle.',
      en: 'Adaptive, voice- and AI-driven space in Zug making Siemens’ technology portfolio explorable in real time.\nIn partnership with Dentsu / Merkle.',
    },
    headline: {
      'pt-BR': 'Uma sala de experiência que responde às perguntas e escolhas de quem entra.',
      en: 'An experience room that responds to the questions and choices of those who enter.',
    },
    challenge: {
      'pt-BR': 'Como apresentar soluções industriais e digitais complexas de forma participativa, clara e memorável em um espaço físico em Zug?',
      en: 'How can complex industrial and digital solutions be presented in a participatory, clear, and memorable way inside a physical space in Zug?',
    },
    process: {
      'pt-BR': 'Concebemos a narrativa espacial e a resposta audiovisual em tempo real orientada por voz e IA, permitindo que cada grupo conduza a própria descoberta.',
      en: 'We conceived the spatial narrative and real-time audiovisual response driven by voice and AI, letting each group steer its own discovery.',
    },
    result: {
      'pt-BR': 'Instalação permanente em Zug distinguida com o Red Dot Award (2026).\nEm parceria com Dentsu / Merkle.',
      en: 'Permanent installation in Zug honored with the Red Dot Award (2026).\nIn partnership with Dentsu / Merkle.',
    },
    hero: {
      type: 'image',
      src: './assets/optimized/cover.d7889a50cdff.webp',
    },
    gallery: [
      { type: 'image', src: './assets/optimized/cover.d7889a50cdff.webp', caption: { 'pt-BR': '2026 · Siemens Experience Room · Zug', en: '2026 · Siemens Experience Room · Zug' } },
    ],
  },
  IM: {
    client: 'IM MOTORS',
    year: '2024',
    scope: {
      'pt-BR': 'Branding · Estratégia, Naming & Identidade',
      en: 'Branding · Strategy, Naming & Identity',
    },
    selectorBrief: {
      'pt-BR': 'Estratégia, naming e sistema de identidade visual criados antes da estreia global da marca.',
      en: 'Positioning, naming, and visual identity system crafted ahead of the brand’s global debut.',
    },
    coverShort: {
      'pt-BR': 'Definição de posicionamento, naming e sistema visual antes da estreia do produto, conectando marca, movimento e presença digital.',
      en: 'Positioning, naming, and visual system created ahead of product debut, connecting brand, motion, and digital presence.',
    },
    headline: {
      'pt-BR': 'Uma identidade construída antes da estreia para dar reconhecimento imediato à marca.',
      en: 'An identity built ahead of debut to give the brand immediate recognition.',
    },
    challenge: {
      'pt-BR': 'Como posicionar e tornar reconhecível uma nova marca de mobilidade elétrica antes mesmo do lançamento comercial do veículo?',
      en: 'How do you position and make a new electric mobility brand recognizable before its commercial vehicle launch?',
    },
    process: {
      'pt-BR': 'Definimos o posicionamento estratégico, o naming e as regras de comportamento visual entre identidade, filme de estreia e telas digitais.',
      en: 'We defined strategic positioning, naming, and visual behavior rules spanning identity, debut film, and digital screens.',
    },
    result: {
      'pt-BR': 'Sistema de identidade coeso aplicado na estreia da marca e em ativos digitais.',
      en: 'Cohesive identity system deployed across the brand debut and digital assets.',
    },
    hero: {
      type: 'video',
      src: './assets/Cases/IM/videos/immotors.webm',
      poster: './assets/Cases/IM/images/IMMOTORS_00000.webp',
    },
    gallery: [
      { type: 'video', src: './assets/Cases/IM/videos/immotors.webm', caption: { 'pt-BR': 'Filme de Estreia', en: 'Debut Film' } },
      { type: 'image', src: './assets/Cases/IM/images/IMMOTORS_00000.webp', caption: { 'pt-BR': '01', en: '01' } },
      { type: 'image', src: './assets/Cases/IM/images/IMMOTORS_00001.webp', caption: { 'pt-BR': '02', en: '02' } },
      { type: 'image', src: './assets/Cases/IM/images/IMMOTORS_00002.webp', caption: { 'pt-BR': '03', en: '03' } },
      { type: 'image', src: './assets/Cases/IM/images/IMMOTORS_00003.webp', caption: { 'pt-BR': '04', en: '04' } },
      { type: 'image', src: './assets/Cases/IM/images/IMMOTORS_00004.webp', caption: { 'pt-BR': '05', en: '05' } },
      { type: 'image', src: './assets/Cases/IM/images/IMMOTORS_00005.webp', caption: { 'pt-BR': '06', en: '06' } },
      { type: 'image', src: './assets/Cases/IM/images/IMMOTORS_00006.webp', caption: { 'pt-BR': '07', en: '07' } },
    ],
  },
  BMWCONFIGURATOR: {
    client: 'BMW',
    year: 'Global',
    scope: {
      'pt-BR': 'Web & Exploração de Produto',
      en: 'Web & Product Exploration',
    },
    selectorBrief: {
      'pt-BR': 'O gesto abre novas maneiras de explorar versões, materiais e detalhes de um produto.\nEm parceria com BECC Agency.',
      en: 'Gesture opens up new ways to explore product versions, materials, and details.\nIn partnership with BECC Agency.',
    },
    coverShort: {
      'pt-BR': 'Interface digital interativa que permite investigar acabamentos, ângulos e configurações do veículo no navegador.\nEm parceria com BECC Agency.',
      en: 'Interactive digital interface letting visitors investigate vehicle finishes, angles, and configurations in the browser.\nIn partnership with BECC Agency.',
    },
    headline: {
      'pt-BR': 'Exploração visual e direta de configuração automotiva no navegador.',
      en: 'Direct, visual exploration of automotive configuration in the browser.',
    },
    challenge: {
      'pt-BR': 'Como tornar a personalização de um automóvel intuitiva e visual, reduzindo a distância entre ver uma opção e perceber seu impacto no conjunto?',
      en: 'How do you make vehicle customization intuitive and visual, closing the gap between selecting an option and seeing its impact on the whole?',
    },
    process: {
      'pt-BR': 'Estruturamos a navegação, os pontos de vista e a resposta imediata da interface às escolhas e gestos do visitante.',
      en: 'We structured navigation, viewpoints, and immediate interface feedback around user choices and gestures.',
    },
    result: {
      'pt-BR': 'Experiência digital focada na descoberta e comparação de produto.\nEm parceria com BECC Agency.',
      en: 'Digital experience centered on product discovery and comparison.\nIn partnership with BECC Agency.',
    },
    hero: {
      type: 'image',
      src: './assets/optimized/cover.d7889a50cdff.webp',
    },
    gallery: [
      { type: 'image', src: './assets/optimized/cover.d7889a50cdff.webp', caption: { 'pt-BR': 'BMW Configurator', en: 'BMW Configurator' } },
    ],
  },
  SCHOTT: {
    client: 'SCHOTT PHARMA',
    year: '2024',
    scope: {
      'pt-BR': 'Motion & CGI · Pharmaversity',
      en: 'Motion & CGI · Pharmaversity',
    },
    selectorBrief: {
      'pt-BR': 'Narrativa corporativa e composição audiovisual tornando processos científicos visíveis.',
      en: 'Corporate storytelling and audiovisual compositing making scientific processes visible.',
    },
    coverShort: {
      'pt-BR': 'Direção de arte e produção audiovisual para apresentar soluções farmacêuticas com clareza e rigor visual.',
      en: 'Art direction and audiovisual production presenting pharmaceutical solutions with visual clarity and precision.',
    },
    headline: {
      'pt-BR': 'Tornar processos farmacêuticos complexos visíveis por meio do movimento.',
      en: 'Making complex pharmaceutical processes visible through motion.',
    },
    challenge: {
      'pt-BR': 'Como explicar tecnologias e padrões da indústria farmacêutica para públicos especializados com clareza narrativa?',
      en: 'How can pharmaceutical technologies and standards be explained to specialized audiences with narrative clarity?',
    },
    process: {
      'pt-BR': 'Combinamos direção de arte, animação e composição audiovisual para traduzir conceitos técnicos em sequências claras.',
      en: 'We combined art direction, animation, and audiovisual compositing to translate technical concepts into clear sequences.',
    },
    result: {
      'pt-BR': 'Série audiovisual aplicada na comunicação institucional da SCHOTT Pharma / Pharmaversity.',
      en: 'Audiovisual series deployed across SCHOTT Pharma / Pharmaversity institutional communications.',
    },
    hero: {
      type: 'image',
      src: './assets/optimized/cover.d7889a50cdff.webp',
    },
    gallery: [
      { type: 'image', src: './assets/optimized/cover.d7889a50cdff.webp', caption: { 'pt-BR': 'SCHOTT Pharma · Pharmaversity', en: 'SCHOTT Pharma · Pharmaversity' } },
    ],
  },
  MERKLEEXP: {
    client: 'DENTSU / MERKLE',
    year: '2024',
    scope: {
      'pt-BR': 'Experiências Imersivas',
      en: 'Immersive Experiences',
    },
    selectorBrief: {
      'pt-BR': 'Uma experiência que ganha sentido quando o visitante entra em cena.\nEm parceria com Dentsu / Merkle.',
      en: 'An experience that comes to life when visitors step into the scene.\nIn partnership with Dentsu / Merkle.',
    },
    coverShort: {
      'pt-BR': 'Instalação interativa em que a aproximação e o movimento do público ativam a resposta visual do ambiente.\nEm parceria com Dentsu / Merkle.',
      en: 'Interactive installation where audience approach and movement trigger the environment’s visual response.\nIn partnership with Dentsu / Merkle.',
    },
    headline: {
      'pt-BR': 'Quando a presença do visitante ativa o espaço.',
      en: 'When visitor presence activates the space.',
    },
    challenge: {
      'pt-BR': 'Como criar um primeiro contato imediato e intuitivo entre o público e um ambiente digital em um espaço físico?',
      en: 'How do you create an immediate, intuitive first encounter between visitors and a digital environment in a physical space?',
    },
    process: {
      'pt-BR': 'Desenhamos a resposta visual do sistema à entrada e ao ritmo de movimento de quem se aproxima.',
      en: 'We designed the system’s visual response around the arrival and movement pace of approaching visitors.',
    },
    result: {
      'pt-BR': 'Instalação interativa orientada pela presença do público.\nEm parceria com Dentsu / Merkle.',
      en: 'Interactive installation driven by audience presence.\nIn partnership with Dentsu / Merkle.',
    },
    hero: {
      type: 'image',
      src: './assets/optimized/cover.d7889a50cdff.webp',
    },
    gallery: [
      { type: 'image', src: './assets/optimized/cover.d7889a50cdff.webp', caption: { 'pt-BR': 'Merkle Experience', en: 'Merkle Experience' } },
    ],
  },
};

const FALLBACK_GRADIENTS = [
  'radial-gradient(circle at 70% 45%, #1d2633 0%, #090c12 100%)',
  'radial-gradient(circle at 68% 48%, #162230 0%, #080b10 100%)',
  'radial-gradient(circle at 65% 44%, #241f1c 0%, #0a0909 100%)',
  'radial-gradient(circle at 72% 46%, #182321 0%, #080c0b 100%)',
  'radial-gradient(circle at 66% 50%, #231b26 0%, #09080c 100%)',
];

function folderToSlug(folderName) {
  if (FOLDER_SLUGS[folderName]) return FOLDER_SLUGS[folderName];
  return folderName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function folderToDisplayName(folderName) {
  if (FOLDER_DISPLAY_NAMES[folderName]) return FOLDER_DISPLAY_NAMES[folderName];
  return folderName
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

function createEditorialEntry(folderName, idx = 0) {
  const slug = folderToSlug(folderName);
  const label = folderToDisplayName(folderName);
  const gradient = FALLBACK_GRADIENTS[idx % FALLBACK_GRADIENTS.length];
  const pub = PUBLISHED_CASE_SPECS[folderName];

  if (pub) {
    return {
      folder: folderName,
      slug,
      hasCase: true,
      client: pub.client,
      year: pub.year,
      title: { 'pt-BR': label, en: label },
      scope: pub.scope,
      selectorBrief: pub.selectorBrief,
      coverShort: pub.coverShort,
      headline: pub.headline,
      challenge: pub.challenge,
      process: pub.process,
      result: pub.result,
      hero: {
        ...pub.hero,
        fallbackGradient: gradient,
      },
      gallery: pub.gallery,
    };
  }

  return {
    folder: folderName,
    slug,
    hasCase: false,
    client: label.toUpperCase(),
    year: '',
    title: { 'pt-BR': label, en: label },
    scope: {
      'pt-BR': 'Direção Criativa & Design',
      en: 'Creative Direction & Design',
    },
    selectorBrief: {
      'pt-BR': `${label} — Ficha de projeto em curadoria.`,
      en: `${label} — Project profile in curation.`,
    },
    coverShort: { 'pt-BR': '', en: '' },
    headline: { 'pt-BR': label, en: label },
    challenge: { 'pt-BR': '', en: '' },
    process: { 'pt-BR': '', en: '' },
    result: { 'pt-BR': '', en: '' },
    hero: {
      type: 'none',
      src: '',
      fallbackGradient: gradient,
    },
    gallery: [],
  };
}

// Use real filenames even before the bilingual sheets finish loading.
function createBaselineEntry(folder, idx) {
  const entry = createEditorialEntry(folder, idx);
  const files = caseMedia[folder];
  if (!files) return { ...entry, hasCase: false };
  const path = (dir, name) => './assets/Cases/' + folder + '/' + dir + '/' + encodeURIComponent(name);
  const poster = files.images.length ? path('images', files.images[0]) : '';
  const gallery = [
    ...files.videos.map(name => ({ type:'video', src:path('videos',name), poster })),
    ...files.images.map(name => ({ type:'image', src:path('images',name) })),
  ].map((item, i) => {
    const number = String(i+1).padStart(2,'0');
    return { ...item, caption: {
      'pt-BR': entry.title['pt-BR'] + ' · ' + number,
      en: entry.title.en + ' · ' + number,
    }};
  });
  const cover = files.heroes?.[0];
  const hero = cover ? { type: 'video', src: path('heroVideo', cover), poster } : gallery[0];
  if (!hero) return { ...entry, hasCase: false };
  return {
    ...entry,
    hasCase: true,
    selectorBrief: entry.hasCase ? entry.selectorBrief : entry.scope,
    hero: { ...hero, fallbackGradient: entry.hero.fallbackGradient },
    gallery,
  };
}

let catalogEntries = DEFAULT_FOLDER_LIST.map((folder, idx) => createBaselineEntry(folder, idx));
let hydrationPromise = null;
const hydrationListeners = new Set();

function notifyHydrated() {
  hydrationListeners.forEach((cb) => {
    try {
      cb(catalogEntries);
    } catch {}
  });
}

function parseCaseTxt(rawText) {
  const sections = {};
  let currentSection = 'CONFIG';
  sections[currentSection] = {};

  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
  let lastKey = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//')) continue;

    const secMatch = trimmed.match(/^\[([A-Z0-9_ -]+)\]$/i);
    if (secMatch) {
      currentSection = secMatch[1].trim().toUpperCase();
      sections[currentSection] ||= {};
      lastKey = null;
      continue;
    }

    const kvMatch = trimmed.match(/^([A-Z0-9_]+)\s*:\s*(.*)$/i);
    if (kvMatch) {
      const key = kvMatch[1].trim().toUpperCase();
      const val = kvMatch[2].trim();
      sections[currentSection][key] = val;
      lastKey = key;
    } else if (lastKey && sections[currentSection][lastKey] !== undefined) {
      sections[currentSection][lastKey] += `\n${trimmed}`;
    }
  }

  return sections;
}

function getBilingualField(secObj, fallbackPt, fallbackEn) {
  if (!secObj) return { 'pt-BR': fallbackPt, en: fallbackEn };
  const pt = secObj.PT || secObj['PT-BR'] || secObj.EN || fallbackPt;
  const en = secObj.EN || secObj.PT || secObj['PT-BR'] || fallbackEn;
  return { 'pt-BR': pt, en };
}

function isTruthyFlag(val) {
  if (!val) return false;
  return /^(sim|yes|true|1|ativo|active|on)$/i.test(String(val).trim());
}

function isNoneToken(val) {
  if (!val) return true;
  return /^(nenhum|none|vazio|empty|false|nao|não|-)$/i.test(String(val).trim());
}

function resolveSingleAssetPath(rawToken, defaultSubdir, rootDir) {
  if (isNoneToken(rawToken)) return '';
  const clean = String(rawToken).trim();
  if (clean.startsWith('./') || clean.startsWith('/') || clean.startsWith('http')) {
    return clean;
  }
  if (clean.includes('/')) {
    return `${rootDir}/${clean}`;
  }
  return `${rootDir}/${defaultSubdir}/${clean}`;
}

function expandDeclarativeMediaList(rawSpec, baseDir, defaultExt = 'webp') {
  if (isNoneToken(rawSpec)) return [];
  const results = [];
  const parts = String(rawSpec)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const part of parts) {
    const countMatch = part.match(/^(\d+)(?:\s+\.?([a-z0-9]+))?$/i);
    if (countMatch) {
      const count = Math.min(99, Math.max(0, parseInt(countMatch[1], 10)));
      const ext = (countMatch[2] || defaultExt).toLowerCase();
      for (let i = 1; i <= count; i++) {
        results.push(`${baseDir}/${String(i).padStart(3, '0')}.${ext}`);
      }
      continue;
    }

    const rangeTokens = part.split(/\s*(?:\.\.+|->|\s+a\s+|\s+to\s+|\s+-\s+)\s*/i);
    if (rangeTokens.length === 2) {
      const mStart = rangeTokens[0].match(/^(.*?)(\d+)\.([a-z0-9]+)$/i);
      const mEnd = rangeTokens[1].match(/^(.*?)(\d+)(?:\.([a-z0-9]+))?$/i);
      if (mStart && mEnd) {
        const prefix = mStart[1];
        const startNum = parseInt(mStart[2], 10);
        const endNum = parseInt(mEnd[2], 10);
        const padLen = mStart[2].length;
        const ext = (mStart[3] || mEnd[3] || defaultExt).toLowerCase();
        const step = startNum <= endNum ? 1 : -1;
        const totalSteps = Math.min(99, Math.abs(endNum - startNum));
        for (let k = 0; k <= totalSteps; k++) {
          const n = startNum + k * step;
          results.push(`${baseDir}/${prefix}${String(n).padStart(padLen, '0')}.${ext}`);
        }
        continue;
      }
    }

    if (part.startsWith('./') || part.startsWith('/') || part.startsWith('http')) {
      results.push(part);
    } else {
      results.push(`${baseDir}/${part}`);
    }
  }

  return results;
}

async function fetchCleanText(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('text/html')) return null;
    const txt = await res.text();
    if (!txt || txt.trim().startsWith('<!DOCTYPE') || txt.trim().startsWith('<html')) return null;
    return txt;
  } catch {
    return null;
  }
}

async function loadFolderCaseData(folderName, idx) {
  const baseEntry = createBaselineEntry(folderName, idx);
  const rootDir = `./assets/Cases/${folderName}`;

  const rawCaseTxt = await fetchCleanText(`${rootDir}/case.txt`);
  if (!rawCaseTxt) return baseEntry;

  const parsed = parseCaseTxt(rawCaseTxt);
  const cfg = parsed?.CONFIG || {};

  // Preserve edited fields even when the author left the sample title or slug.
  if (folderName !== 'IM') {
    for (const [section, fields] of Object.entries(sampleFields)) {
      for (const [key, sample] of Object.entries(fields)) {
        if (parsed[section]?.[key] === sample) delete parsed[section][key];
      }
    }
  }

  const title = parsed?.TITULO
    ? getBilingualField(parsed.TITULO, baseEntry.title['pt-BR'], baseEntry.title.en)
    : baseEntry.title;
  const scope = parsed?.ESCOPO
    ? getBilingualField(parsed.ESCOPO, baseEntry.scope['pt-BR'], baseEntry.scope.en)
    : baseEntry.scope;
  const selectorBrief = parsed?.RESUMO_ROLETA
    ? getBilingualField(parsed.RESUMO_ROLETA, baseEntry.selectorBrief['pt-BR'], baseEntry.selectorBrief.en)
    : baseEntry.selectorBrief;
  const coverShort = parsed?.CAPA_INTRO
    ? getBilingualField(parsed.CAPA_INTRO, baseEntry.coverShort['pt-BR'], baseEntry.coverShort.en)
    : baseEntry.coverShort;
  const headline = parsed?.HEADLINE_EDITORIAL
    ? getBilingualField(parsed.HEADLINE_EDITORIAL, baseEntry.headline['pt-BR'], baseEntry.headline.en)
    : baseEntry.headline;
  const challenge = parsed?.DESAFIO
    ? getBilingualField(parsed.DESAFIO, baseEntry.challenge['pt-BR'], baseEntry.challenge.en)
    : baseEntry.challenge;
  const process = parsed?.PROCESSO
    ? getBilingualField(parsed.PROCESSO, baseEntry.process['pt-BR'], baseEntry.process.en)
    : baseEntry.process;
  const result = parsed?.RESULTADO
    ? getBilingualField(parsed.RESULTADO, baseEntry.result['pt-BR'], baseEntry.result.en)
    : baseEntry.result;

  const explicitlyDisabled = cfg.ATIVO !== undefined && !isTruthyFlag(cfg.ATIVO);
  if (explicitlyDisabled) {
    return {
      ...baseEntry,
      hasCase: false,
      title,
      selectorBrief,
    };
  }

  const rawSlug = (cfg.SLUG || '').trim();
  const slug =
    !rawSlug || rawSlug.toUpperCase() === 'AUTO' || (folderName !== 'IM' && rawSlug.toLowerCase() === 'im-motors')
      ? baseEntry.slug
      : folderToSlug(rawSlug);

  const client = cfg.CLIENTE || baseEntry.client;
  const year = cfg.ANO || baseEntry.year;
  const fallbackGradient = cfg.GRADIENTE_FUNDO || baseEntry.hero.fallbackGradient;

  if (!parsed.MIDIA && !parsed.MEDIA && !Object.keys(parsed.LEGENDAS_GALERIA || {}).length) {
    return { ...baseEntry, slug, client, year, title, scope, selectorBrief,
      coverShort, headline, challenge, process, result };
  }
  const mediaSec = parsed?.MIDIA || parsed?.MEDIA || null;
  let heroVidUrl = '';
  let heroPosterUrl = '';
  let caseVideos = [];
  let finalImages = [];

  if (mediaSec) {
    const rawHeroVid = mediaSec.HERO_VIDEO ?? cfg.HERO_VIDEO ?? '';
    const rawHeroPoster = mediaSec.HERO_POSTER ?? cfg.HERO_POSTER ?? '';
    const rawVideos = mediaSec.VIDEOS_CASE ?? mediaSec.VIDEOS ?? '';
    const rawImages = mediaSec.IMAGENS_CASE ?? mediaSec.IMAGENS ?? mediaSec.IMAGES ?? '';

    heroVidUrl = resolveSingleAssetPath(rawHeroVid, 'heroVideo', rootDir);
    heroPosterUrl = resolveSingleAssetPath(rawHeroPoster, 'heroVideo', rootDir);
    caseVideos = expandDeclarativeMediaList(rawVideos, `${rootDir}/videos`, 'mp4');
    finalImages = expandDeclarativeMediaList(rawImages, `${rootDir}/images`, 'webp');
  } else {
    if (baseEntry.hero.type === 'video') heroVidUrl = baseEntry.hero.src;
    heroPosterUrl = baseEntry.hero.poster || (baseEntry.hero.type === 'image' ? baseEntry.hero.src : '');
    caseVideos = baseEntry.gallery.filter((g) => g.type === 'video').map((g) => g.src);
    finalImages = baseEntry.gallery.filter((g) => g.type === 'image').map((g) => g.src);
  }

  const explicitNoHeroVideo =
    mediaSec && /^(nenhum|none|-)$/i.test(String(mediaSec.HERO_VIDEO || '').trim());
  // Keep editorial choices, but prefer a dedicated preview to the full film.
  const indexedHero = baseEntry.hero.type === 'video' ? baseEntry.hero.src : '';
  const resolvedHeroVideo = explicitNoHeroVideo ? '' : heroVidUrl || indexedHero || caseVideos[0] || '';
  const resolvedHeroPoster = heroPosterUrl || finalImages[0] || baseEntry.hero.poster || '';

  let heroSpec;
  if (resolvedHeroVideo) {
    heroSpec = {
      type: 'video',
      src: resolvedHeroVideo,
      poster: resolvedHeroPoster,
      fallbackGradient,
    };
  } else if (resolvedHeroPoster) {
    heroSpec = {
      type: 'image',
      src: resolvedHeroPoster,
      fallbackGradient,
    };
  } else {
    heroSpec = {
      type: 'none',
      src: '',
      fallbackGradient,
    };
  }

  const captionsSec = parsed?.LEGENDAS_GALERIA || {};
  const gallery = [];
  let itemOrder = 1;

  for (const vSrc of caseVideos) {
    const pad2 = String(itemOrder).padStart(2, '0');
    const capPt = captionsSec[`${pad2}_PT`] || captionsSec[`${itemOrder}_PT`] || `${title['pt-BR']} · ${pad2}`;
    const capEn = captionsSec[`${pad2}_EN`] || captionsSec[`${itemOrder}_EN`] || `${title.en} · ${pad2}`;
    gallery.push({
      type: 'video',
      src: vSrc,
      poster: finalImages[0] || resolvedHeroPoster || '',
      caption: { 'pt-BR': capPt, en: capEn },
    });
    itemOrder++;
  }

  for (const imgSrc of finalImages) {
    const pad2 = String(itemOrder).padStart(2, '0');
    const capPt = captionsSec[`${pad2}_PT`] || captionsSec[`${itemOrder}_PT`] || `${title['pt-BR']} · ${pad2}`;
    const capEn = captionsSec[`${pad2}_EN`] || captionsSec[`${itemOrder}_EN`] || `${title.en} · ${pad2}`;
    gallery.push({
      type: 'image',
      src: imgSrc,
      caption: { 'pt-BR': capPt, en: capEn },
    });
    itemOrder++;
  }

  const hasAnyMedia = Boolean(resolvedHeroVideo || gallery.length > 0);
  const explicitlyEnabled = cfg.ATIVO !== undefined && isTruthyFlag(cfg.ATIVO);
  const hasCase = explicitlyEnabled ? hasAnyMedia : hasAnyMedia && baseEntry.hasCase;

  return {
    folder: folderName,
    slug,
    hasCase,
    client,
    year,
    title,
    scope,
    selectorBrief,
    coverShort,
    headline,
    challenge,
    process,
    result,
    hero: heroSpec,
    gallery,
  };
}

export function hydrateCasesFromFolders() {
  if (hydrationPromise) return hydrationPromise;

  hydrationPromise = (async () => {
    const rawIndexTxt = await fetchCleanText('./assets/Cases/cases.txt');
    let folderNames = DEFAULT_FOLDER_LIST;

    if (rawIndexTxt) {
      const parsedFolders = rawIndexTxt
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((line) => line.split('#')[0].trim())
        .filter((line) => line && !line.startsWith('//'));
      if (parsedFolders.length > 0) {
        const priorityOrder = ['BMW', 'DEVENIR', 'SIEMENS', 'IM', 'BMWCONFIGURATOR', 'SCHOTT', 'MERKLEEXP'];
        const prioritySet = new Set(priorityOrder);
        const prioritized = priorityOrder.filter((f) => parsedFolders.includes(f));
        const rest = parsedFolders.filter((f) => !prioritySet.has(f));
        folderNames = [...prioritized, ...rest];
      }
    }

    catalogEntries = folderNames.map((f, idx) => {
      const existing = catalogEntries.find((c) => c.folder === f);
      return existing || createBaselineEntry(f, idx);
    });
    notifyHydrated();

    const loadedList = await Promise.all(
      folderNames.map((folder, idx) => loadFolderCaseData(folder, idx))
    );
    catalogEntries = loadedList;
    notifyHydrated();
    return catalogEntries;
  })();

  return hydrationPromise;
}

export function onCasesHydrated(listener) {
  hydrationListeners.add(listener);
  return () => hydrationListeners.delete(listener);
}

export function getEnabledCases() {
  return catalogEntries;
}

export function findCaseIndexBySlug(slug, list = catalogEntries) {
  if (!slug) return -1;
  const clean = String(slug).trim().toLowerCase();
  return list.findIndex(
    (item) =>
      item.slug.toLowerCase() === clean ||
      item.folder.toLowerCase() === clean
  );
}
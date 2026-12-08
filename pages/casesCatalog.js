export const DEFAULT_PORTFOLIO_SLUG = 'im-motors';

const DEFAULT_FOLDER_LIST = [
  'IM',
  'BMW',
  'BMWAPP',
  'BMWCONFIGURATOR',
  'CANNYON',
  'DEECEE',
  'DENTSU',
  'DEVENIR',
  'FERRERO',
  'HUBLOT',
  'MERKLE-AR',
  'MERKLEEXP',
  'MONTBLANC',
  'NESPRESSO',
  'PLANEAVIATION',
  'SCHOTT',
  'SIEMENS',
  'SUBWAY',
];

const FOLDER_DISPLAY_NAMES = {
  IM: 'IM Motors',
  BMW: 'BMW',
  BMWAPP: 'BMW App',
  BMWCONFIGURATOR: 'BMW Configurator',
  CANNYON: 'Canyon',
  DEECEE: 'DeeCee',
  DENTSU: 'Dentsu',
  DEVENIR: 'Devenir',
  FERRERO: 'Ferrero',
  HUBLOT: 'Hublot',
  'MERKLE-AR': 'Merkle AR',
  MERKLEEXP: 'Merkle Experience',
  MONTBLANC: 'Montblanc',
  NESPRESSO: 'Nespresso',
  PLANEAVIATION: 'Plane Aviation',
  SCHOTT: 'Schott',
  SIEMENS: 'Siemens',
  SUBWAY: 'Subway',
};

const FOLDER_SLUGS = {
  IM: 'im-motors',
  BMWCONFIGURATOR: 'configurators',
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

function createBaselineEntry(folderName, idx = 0) {
  const slug = folderToSlug(folderName);
  const label = folderToDisplayName(folderName);
  const gradient = FALLBACK_GRADIENTS[idx % FALLBACK_GRADIENTS.length];
  const isIm = folderName === 'IM';

  return {
    folder: folderName,
    slug,
    hasCase: isIm,
    client: isIm ? 'IM MOTORS' : label.toUpperCase(),
    year: '2026',
    title: { 'pt-BR': label, en: label },
    scope: {
      'pt-BR': isIm ? 'Direção Criativa, CGI & Filme' : 'Direção Criativa & Experiência Digital',
      en: isIm ? 'Creative Direction, CGI & Film' : 'Creative Direction & Digital Experience',
    },
    selectorBrief: {
      'pt-BR': isIm
        ? 'Nasce uma nova estrela elétrica — performance escultural e direção óptica em CGI.'
        : `${label} — Estudo de caso em preparação para publicação.`,
      en: isIm
        ? 'A new electric star is born — sculptural performance and optical CGI direction.'
        : `${label} — Case study currently being curated for publication.`,
    },
    coverShort: {
      'pt-BR': isIm
        ? 'Filme de lançamento global explorando aerodinâmica fluida, luz arquitetônica e presença sensorial.'
        : '',
      en: isIm
        ? 'Global launch film exploring fluid aerodynamics, architectural light, and sensory presence.'
        : '',
    },
    headline: {
      'pt-BR': isIm ? 'Esculpindo a luz sobre superfícies elétricas de próxima geração.' : label,
      en: isIm ? 'Sculpting light across next-generation electric surfaces.' : label,
    },
    challenge: {
      'pt-BR': isIm
        ? 'Traduzir a engenharia silenciosa e a precisão óptica do novo veículo em uma linguagem cinematográfica tátil.'
        : '',
      en: isIm
        ? 'Translating the silent engineering and optical precision of the new vehicle into a tactile cinematic language.'
        : '',
    },
    process: {
      'pt-BR': isIm
        ? 'Combinamos simulação física de reflexos, direção de fotografia virtual e pós-produção óptica quadro a quadro.'
        : '',
      en: isIm
        ? 'We combined physical reflection simulation, virtual cinematography, and frame-by-frame optical post-production.'
        : '',
    },
    result: {
      'pt-BR': isIm
        ? 'Campanha global de lançamento apresentada em múltiplos formatos digitais, filmes de marca e instalações imersivas.'
        : '',
      en: isIm
        ? 'Global launch campaign deployed across digital flagships, brand films, and immersive spatial installations.'
        : '',
    },
    hero: {
      type: isIm ? 'video' : 'none',
      src: isIm ? './assets/Cases/IM/videos/immotors.mp4' : '',
      poster: isIm ? './assets/Cases/IM/images/IMMOTORS_00000.png' : '',
      fallbackGradient: gradient,
    },
    gallery: isIm
      ? [
          { type: 'video', src: './assets/Cases/IM/videos/immotors.mp4', caption: { 'pt-BR': 'Filme Principal', en: 'Main Film' } },
          { type: 'image', src: './assets/Cases/IM/images/IMMOTORS_00000.png', caption: { 'pt-BR': '01', en: '01' } },
          { type: 'image', src: './assets/Cases/IM/images/IMMOTORS_00001.png', caption: { 'pt-BR': '02', en: '02' } },
          { type: 'image', src: './assets/Cases/IM/images/IMMOTORS_00002.png', caption: { 'pt-BR': '03', en: '03' } },
          { type: 'image', src: './assets/Cases/IM/images/IMMOTORS_00003.png', caption: { 'pt-BR': '04', en: '04' } },
          { type: 'image', src: './assets/Cases/IM/images/IMMOTORS_00004.png', caption: { 'pt-BR': '05', en: '05' } },
          { type: 'image', src: './assets/Cases/IM/images/IMMOTORS_00005.png', caption: { 'pt-BR': '06', en: '06' } },
          { type: 'image', src: './assets/Cases/IM/images/IMMOTORS_00006.png', caption: { 'pt-BR': '07', en: '07' } },
        ]
      : [],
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

// ============================================================================
// PARSER DO TEMPLATE TXT BILÍNGUE (case.txt) — ZERO REQUISIÇÕES 404
// ============================================================================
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

/**
 * Expande declarações amigáveis do bloco [MIDIA] sem disparar tentativas 404 na rede:
 *  - "7 webp" ou "7 png"                -> 001.webp .. 007.webp
 *  - "001.webp .. 010.webp"             -> 001.webp .. 010.webp
 *  - "IMMOTORS_00000.png .. IMMOTORS_00006.png" -> IMMOTORS_00000.png .. 00006.png
 *  - "001.mp4, 002.mp4" ou "immotors.mp4" -> lista direta de arquivos
 */
function expandDeclarativeMediaList(rawSpec, baseDir, defaultExt = 'webp') {
  if (isNoneToken(rawSpec)) return [];
  const results = [];
  const parts = String(rawSpec)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const part of parts) {
    // 1. Formato curto: "7 webp", "12 png", "1 mp4" ou apenas "7"
    const countMatch = part.match(/^(\d+)(?:\s+\.?([a-z0-9]+))?$/i);
    if (countMatch) {
      const count = Math.min(99, Math.max(0, parseInt(countMatch[1], 10)));
      const ext = (countMatch[2] || defaultExt).toLowerCase();
      for (let i = 1; i <= count; i++) {
        results.push(`${baseDir}/${String(i).padStart(3, '0')}.${ext}`);
      }
      continue;
    }

    // 2. Formato intervalo: "001.webp .. 008.webp" ou "IMMOTORS_00000.png .. IMMOTORS_00006.png"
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

    // 3. Nome de arquivo explícito (ex: "immotors.mp4" ou "001.webp")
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

  // Ignora cópias do template da IM ainda não editadas em outras pastas (ex: BMW, HUBLOT...)
  const isUneditedImTemplate =
    folderName !== 'IM' &&
    (cfg.SLUG || '').trim().toLowerCase() === 'im-motors' &&
    (cfg.CLIENTE || '').trim().toUpperCase() === 'IM MOTORS' &&
    (parsed?.TITULO?.PT || '').trim().toLowerCase() === 'im motors' &&
    (parsed?.TITULO?.EN || '').trim().toLowerCase() === 'im motors';

  if (isUneditedImTemplate) {
    return baseEntry;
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

  // Lê mídias declaradas em [MIDIA] (ou mantém o baseline limpo sem chutes 404 caso [MIDIA] não exista ainda)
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
    // Fallback silencioso (Zero 404) usando apenas os itens já conhecidos no baseline
    if (baseEntry.hero.type === 'video') heroVidUrl = baseEntry.hero.src;
    heroPosterUrl = baseEntry.hero.poster || '';
    caseVideos = baseEntry.gallery.filter((g) => g.type === 'video').map((g) => g.src);
    finalImages = baseEntry.gallery.filter((g) => g.type === 'image').map((g) => g.src);
  }

  const explicitNoHeroVideo =
    mediaSec && /^(nenhum|none|-)$/i.test(String(mediaSec.HERO_VIDEO || '').trim());
  const resolvedHeroVideo = explicitNoHeroVideo ? '' : heroVidUrl || caseVideos[0] || '';
  const resolvedHeroPoster = heroPosterUrl || finalImages[0] || '';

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
        folderNames = parsedFolders;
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
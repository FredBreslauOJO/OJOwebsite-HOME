import { LOCALES } from '../i18n/locales.js';
import { insights } from '../pages/insights.js';
import { applicationCase } from '../pages/LPs/applicationCases.js';
import { insightPage } from '../pages/insightView.js';
import fs from 'node:fs';
import { getEnabledCases } from '../pages/casesCatalog.js';
import { studioSocials } from '../core/studioSocials.js';
import { profilePage, founder } from './founder.mjs';
import { selectFilms } from '../pages/LPs/presentation.js';
import { WEBSITES_LP_DATA } from '../pages/LPs/websitesLP.js';
import { CGI_LP_DATA } from '../pages/LPs/cgiLP.js';
import { EXPERIENTIAL_LP_DATA } from '../pages/LPs/experientialLP.js';
import { BRANDING_LP_DATA } from '../pages/LPs/brandingLP.js';

const ORIGIN = 'https://www.ojo-studio.com';
// A deployment alone is not a content change. Keep known dates for unchanged pages.
const modified = new Map([...fs.readFileSync('sitemap.xml', 'utf8')
  .matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)]
  .map(([, url, date]) => [url, date]));

const practicePages = {
  experiential: EXPERIENTIAL_LP_DATA,
  cgi: CGI_LP_DATA,
  'digital-products': WEBSITES_LP_DATA,
  branding: BRANDING_LP_DATA,
};

const config = [
  ['GA4_MEASUREMENT_ID', /^G-[A-Z0-9]{6,18}$/],
  ['GOOGLE_ADS_ID', /^AW-\d{5,18}$/],
  ['META_PIXEL_ID', /^\d{5,20}$/],
  ['GOOGLE_ADS_CONTACT_LABEL', /^[a-zA-Z0-9_-]+$/],
  ['GOOGLE_ADS_LEAD_LABEL', /^[a-zA-Z0-9_-]+$/],
].map(([key, pattern]) => {
  const value =
    process.env[key]?.trim() ??
    ({ GA4_MEASUREMENT_ID: 'G-7Y6PWM2TX2', META_PIXEL_ID: '1208139671616477' }[key] ?? '');
  if (value && !pattern.test(value)) throw Error('Invalid ' + key);
  return value;
});
if ((config[3] || config[4]) && !config[1]) throw Error('Missing GOOGLE_ADS_ID');
if (config[3] && config[3] === config[4]) throw Error('Separate contact and lead labels required');
const id = config.some(Boolean) ? config.join('|') : '';

const rawTemplate = fs.readFileSync('index.html', 'utf8');
const cleanedTemplate = rawTemplate
  .replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
  .replace(
    /<main id="institutional-view" aria-live="polite">[\s\S]*?<\/main>/,
    '<main id="institutional-view" aria-live="polite"></main>'
  );
const baseTemplate = cleanedTemplate.replace(
  /<meta name="ojo-campaigns" content="[^"]*"/,
  '<meta name="ojo-campaigns" content="' + id + '"'
);

const escape = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

const localizedUrl = (basePath, lang) => {
  const clean = basePath === '/' ? '' : basePath;
  return lang === 'pt-BR' ? `${ORIGIN}/pt${clean}` : `${ORIGIN}${clean || '/'}`;
};

const localizedHref = (basePath, lang) => {
  const clean = basePath === '/' ? '' : basePath;
  return lang === 'pt-BR' ? `/pt${clean}` : `${clean || '/'}`;
};

const SERVICE_LIST = [
  {
    slug: 'experiential',
    basePath: '/experiential',
    en: {
      name: 'Immersive Experiences',
      serviceType: 'Interactive Installations & Event Activations',
      desc: 'Interactive installations for trade shows, flagship stores, and experience centres powered by real-time 3D, sensors, and projection.',
    },
    'pt-BR': {
      name: 'Experiências Imersivas',
      serviceType: 'Instalações Interativas e Ativações para Eventos',
      desc: 'Ativações interativas para feiras, lojas e centros de experiência com 3D em tempo real, sensores e projeções.',
    },
  },
  {
    slug: 'cgi',
    basePath: '/cgi',
    en: {
      name: 'Motion & CGI',
      serviceType: 'Motion Design, 3D Animation & Product Films',
      desc: 'Brand films and 2D/3D product animations that reveal hidden engineering and drive multi-channel launch campaigns.',
    },
    'pt-BR': {
      name: 'Motion & CGI',
      serviceType: 'Motion Design, Animação 3D e Filmes de Produto',
      desc: 'Filmes de marca e animações 2D/3D que mostram diferenciais técnicos e alimentam campanhas multicanal.',
    },
  },
  {
    slug: 'digital-products',
    basePath: '/digital-products',
    en: {
      name: 'Web & 3D Configurators',
      serviceType: 'Web Design, Landing Pages & 3D Configurators',
      desc: 'Interactive websites, campaign landing pages, and browser-based 3D configurators built to convert complex offers.',
    },
    'pt-BR': {
      name: 'Web & Configuradores 3D',
      serviceType: 'Criação de Sites, Landing Pages e Configuradores 3D',
      desc: 'Sites interativos, landing pages de campanha e configuradores 3D no navegador para produtos e serviços complexos.',
    },
  },
  {
    slug: 'branding',
    basePath: '/branding',
    en: {
      name: 'Branding',
      serviceType: 'Brand Strategy, Positioning & Visual Identity',
      desc: BRANDING_LP_DATA['en'].lead,
    },
    'pt-BR': {
      name: 'Branding',
      serviceType: 'Estratégia de Marca, Posicionamento e Identidade Visual',
      desc: BRANDING_LP_DATA['pt-BR'].lead,
    },
  },
];

function buildOrgAndWebSiteGraph(lang) {
  const isPt = lang === 'pt-BR';
  const homeUrl = localizedUrl('/', lang);
  const navItems = [
    ...SERVICE_LIST.map((s) => ({
      name: s[lang].name,
      description: s[lang].desc,
      url: localizedUrl(s.basePath, lang),
    })),
    {
      name: isPt ? 'HYPERBODY — Experiência Digital' : 'HYPERBODY — Interactive Experience',
      description: isPt
        ? 'Experiência interativa 3D em tempo real com movimento, rolagem, toque e som.'
        : 'Real-time 3D interactive digital experience driven by scroll, touch, and motion.',
      url: localizedUrl('/experience', lang),
    },
    {
      name: isPt ? 'Portfólio' : 'Work',
      description: isPt
        ? 'Projetos selecionados para BMW, MINI, Hublot, Montblanc, Nespresso, Canyon e Siemens.'
        : 'Selected projects for BMW, MINI, Hublot, Montblanc, Nespresso, Canyon, and Siemens.',
      url: localizedUrl('/work', lang),
    },
    {
      name: isPt ? 'Sobre' : 'About',
      description: isPt
        ? 'Estúdio de design e direção criativa atuando no Brasil, Alemanha e Suíça.'
        : 'Design and creative direction studio across Brazil, Germany, and Switzerland.',
      url: localizedUrl('/about', lang),
    },
    {
      name: isPt ? 'Contato' : 'Contact',
      description: isPt
        ? 'Converse com o time da OJO Studio sobre seu próximo projeto.'
        : 'Talk to the OJO Studio team about your next project.',
      url: localizedUrl('/contact', lang),
    },
  ];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${ORIGIN}/#organization`,
        founder: founder(ORIGIN, lang),
        name: 'OJO Studio',
        alternateName: 'OJO STUDIO',
        url: ORIGIN,
        logo: `${ORIGIN}/assets/publicThumbNail.png`,
        email: 'hello@ojo-studio.com',
        description: isPt
          ? 'Estúdio de design e direção criativa premiado especializado em Experiências Imersivas, Motion & CGI, Web & Configuradores 3D e Branding.'
          : 'Award-winning design and creative direction studio specializing in Immersive Experiences, Motion & CGI, Web & 3D Configurators, and Branding.',
        areaServed: ['Brazil', 'Germany', 'Switzerland', 'Worldwide'],
        award: ['Red Dot Design Award (2x)', 'The Webby Awards', 'W3 Gold Award'],
        sameAs: studioSocials.map(item => item.href),
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: isPt ? 'Áreas de Serviço OJO Studio' : 'OJO Studio Core Services',
          itemListElement: SERVICE_LIST.map((s) => ({
            '@type': 'Offer',
            itemOffered: {
              '@type': 'Service',
              name: s[lang].name,
              serviceType: s[lang].serviceType,
              description: s[lang].desc,
              url: localizedUrl(s.basePath, lang),
            },
          })),
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${ORIGIN}/#website`,
        name: 'OJO Studio',
        url: homeUrl,
        inLanguage: lang,
        publisher: { '@id': `${ORIGIN}/#organization` },
      },
      {
        '@type': 'ItemList',
        '@id': `${homeUrl}#sitenav`,
        name: isPt ? 'Navegação Principal OJO Studio' : 'OJO Studio Primary Navigation',
        itemListElement: navItems.map((item, i) => ({
          '@type': 'SiteNavigationElement',
          position: i + 1,
          name: item.name,
          description: item.description,
          url: item.url,
        })),
      },
    ],
  };
}

function buildBreadcrumb(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: it.name,
      item: it.url,
    })),
  };
}

function buildCoreNavHtml(lang) {
  const isPt = lang === 'pt-BR';
  const cards = SERVICE_LIST.map(
    (s) =>
      `<li><a href="${localizedHref(s.basePath, lang)}"><strong>${escape(s[lang].name)}</strong> — ${escape(s[lang].desc)}</a></li>`
  ).join('\n      ');
  return `
    <nav aria-label="${isPt ? 'Áreas de Serviço e Experiência Digital' : 'Core Services & Digital Experience'}">
      <h2>${isPt ? '4 Áreas de Serviço' : '4 Core Services'}</h2>
      <ul>
        ${cards}
      </ul>
      <h2>${isPt ? 'Experiência Digital Interativa' : 'Interactive Digital Experience'}</h2>
      <p><a href="${localizedHref('/experience', lang)}"><strong>HYPERBODY</strong> — ${
        isPt
          ? 'Experiência interativa 3D em tempo real com rolagem, toque, movimento e som.'
          : 'Real-time 3D interactive experience powered by scroll, touch, and motion.'
      }</a></p>
      <p>
        <a href="${localizedHref('/services', lang)}">${isPt ? 'Todas as Soluções' : 'Services'}</a> ·
        <a href="${localizedHref('/work', lang)}">${isPt ? 'Portfólio' : 'Work'}</a> ·
        <a href="${localizedHref('/about', lang)}">${isPt ? 'Sobre' : 'About'}</a> ·
        <a href="${localizedHref('/contact', lang)}">${isPt ? 'Contato' : 'Contact'}</a>
      </p>
      <p>${studioSocials.map(({href,label}) => `<a href="${href}">${label}</a>`).join(' · ')}</p>
      <a href="${localizedHref('/insights',lang)}">${isPt ? 'Ideias' : 'Insights'}</a>
    </nav>
  `;
}

function renderSeoPage({ basePath, lang, title, description, ogImage, jsonLd, bodyHtml }) {
  const isPt = lang === 'pt-BR';
  const enUrl = localizedUrl(basePath, 'en');
  const ptUrl = localizedUrl(basePath, 'pt-BR');
  const canonicalUrl = isPt ? ptUrl : enUrl;
  const imgUrl = ogImage || `${ORIGIN}/assets/publicThumbNail.png`;

  const headTags = [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(description)}" />`,
    `<link rel="canonical" href="${canonicalUrl}" />`,
    `<link rel="alternate" hreflang="en" href="${enUrl}" />`,
    `<link rel="alternate" hreflang="pt-BR" href="${ptUrl}" />`,
    `<link rel="alternate" hreflang="x-default" href="${enUrl}" />`,
  ].join('\n  ');

  const ldScript = jsonLd
    ? `\n  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`
    : '';

  let html = baseTemplate
    .replace(/<html lang="[^"]*">/, `<html lang="${lang}">`)
    .replace(
      /<title>.*?<\/title>[\s\S]*?<link rel="alternate" hreflang="x-default"[^>]*\/?>/,
      headTags
    )
    .replace(/((?:name|property)="([^"]+)"\s+content=")([^"]*)"/g, (tag, prefix, key, value) => {
      const updates = {
        description,
        'og:url': canonicalUrl,
        'og:title': title,
        'og:description': description,
        'og:image': imgUrl,
        'og:locale': isPt ? 'pt_BR' : 'en_US',
        'og:locale:alternate': isPt ? 'en_US' : 'pt_BR',
        'twitter:title': title,
        'twitter:description': description,
        'twitter:image': imgUrl,
      };
      return updates[key] ? `${prefix}${escape(updates[key])}"` : tag;
    })
    .replace('</head>', `${ldScript}\n</head>`)
    .replace(
      '<main id="institutional-view" aria-live="polite"></main>',
      `<main id="institutional-view" aria-live="polite">${bodyHtml}</main>`
    );

  if (ogImage && imgUrl.endsWith('.webp')) {
    html = html.replace(/<meta property="og:image:type" content="[^"]*" \/>/, '<meta property="og:image:type" content="image/webp" />')
      .replace(/\n  <meta property="og:image:(width|height)" content="\d+" \/>/g, '');
  }
  return html;
}

fs.mkdirSync('campaign-pages/en', { recursive: true });
fs.mkdirSync('campaign-pages/pt', { recursive: true });

// Remove legacy flat files if present so there are no stale duplicates
for (const slug of Object.keys(practicePages)) {
  const legacy = `campaign-pages/${slug}.html`;
  if (fs.existsSync(legacy)) fs.unlinkSync(legacy);
}

const caseImages = new Map();
const sitemapEntries = [];
const writePair = (fileSlug, basePath, priority, buildSpec) => {
  for (const lang of ['en', 'pt-BR']) {
    const dir = lang === 'pt-BR' ? 'pt' : 'en';
    const spec = buildSpec(lang);
    const html = renderSeoPage({ basePath, lang, ...spec });
    fs.writeFileSync(`campaign-pages/${dir}/${fileSlug}.html`, html);
  }
  sitemapEntries.push({ basePath, priority });
};

// 1. Home (/ and /pt)
writePair('home', '/', '1.0', (lang) => {
  const {docTitle:title,description} = LOCALES[lang].welcome;
  const bodyHtml = `
    <article class="inst-page ojo-seo-snapshot">
      <h1>${escape(LOCALES[lang].welcome.headline)}</h1>
      <p>${escape(LOCALES[lang].welcome.intro)}</p>
      <p>${escape(description)}</p>
      ${buildCoreNavHtml(lang)}
    </article>`;
  return { title, description, jsonLd: buildOrgAndWebSiteGraph(lang), bodyHtml };
});

// 2. The 4 core Service Landing Pages
for (const [slug, spec] of Object.entries(practicePages)) {
  const basePath = `/${slug}`;
  const serviceMeta = SERVICE_LIST.find((s) => s.slug === slug);
  writePair(slug, basePath, '0.9', (lang) => {
    const isPt = lang === 'pt-BR';
    const copy = spec[lang];
    const url = localizedUrl(basePath, lang);
    const films = selectFilms(spec.cases);
    if (films.length !== spec.cases.length) throw Error('Missing case video on ' + slug);
    const links = films.map(({ project }) => {
      const label = project.title[lang] || project.title.en || project.title['pt-BR'] || project.title;
      return `<a href="${localizedHref('/work/' + project.slug, lang)}">${escape(label)}</a>`;
    });
    const bodyHtml = `
      <article class="inst-page ojo-seo-snapshot">
        <h1>${escape(copy.title)}</h1>
        <p>${escape(copy.lead)}</p>
        <h2>${escape(copy.applicationsHeadline)}</h2>
        ${copy.applications
          .map(item => {
            const proof = applicationCase(spec.key, item.num, lang);
            return `<section><h3>${escape(item.title)}</h3><p>${escape(item.desc)}</p><a href="${proof.href}">${escape(proof.label)}</a></section>`;
          })
          .join('')}
        <h2>${escape(copy.proofHeadline)}</h2>
        <p>${links.join(' · ')}</p>
        <h2>${escape(copy.formHeadline)}</h2>
        <p>${escape(copy.formLead)}</p>
        ${insights.filter(item => item.service === slug).map(item => `<p><a href="${localizedHref('/insights/'+item.slug,lang)}">${escape(item[lang][0])}</a></p>`).join('')}
        <p><a href="mailto:hello@ojo-studio.com">${isPt ? 'Pedir uma conversa' : 'Start a conversation'}</a></p>
        ${buildCoreNavHtml(lang)}
      </article>`;
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Service',
          '@id': `${url}#service`,
          name: serviceMeta[lang].name,
          serviceType: serviceMeta[lang].serviceType,
          description: copy.lead,
          url,
          inLanguage: lang,
          areaServed: ['Brazil', 'Germany', 'Switzerland', 'Worldwide'],
          provider: { '@id': `${ORIGIN}/#organization`, '@type': 'Organization', name: 'OJO Studio', url: ORIGIN },
        },
        buildBreadcrumb([
          { name: 'OJO Studio', url: localizedUrl('/', lang) },
          { name: isPt ? 'Serviços' : 'Services', url: localizedUrl('/services', lang) },
          { name: serviceMeta[lang].name, url },
        ]),
      ],
    };
    return { title: copy.docTitle, description: copy.lead, jsonLd, bodyHtml };
  });
}

for (const dir of ['en','pt']) fs.mkdirSync(`campaign-pages/${dir}/insights`, { recursive:true });
for (const slug of [null,...insights.map(item => item.slug)]) {
  const path = slug ? 'insights/' + slug : 'insights';
  writePair(path, '/' + path, '0.7', lang => {
    const {title,description,html,image} = insightPage(lang,slug);
    const url = localizedUrl('/'+path,lang);
    const ogImage = image && new URL(image, ORIGIN).href;
    const jsonLd = {'@context':'https://schema.org','@type':slug ? 'Article' : 'CollectionPage',
      headline:title,description,url,inLanguage:lang,image:ogImage,author:{'@type':'Organization',name:'OJO Studio',url:ORIGIN}};
    return {title,description,ogImage,jsonLd,bodyHtml:`<article class="inst-page idea-page ojo-seo-snapshot">${html}</article>`};
  });
}

// 3. HYPERBODY Interactive Experience (/experience and /pt/experience)
writePair('experience', '/experience', '0.9', (lang) => {
  const isPt = lang === 'pt-BR';
  const url = localizedUrl('/experience', lang);
  const title = isPt
    ? 'HYPERBODY — Experiência Digital Interativa 3D | OJO Studio'
    : 'HYPERBODY — Interactive 3D Digital Experience | OJO Studio';
  const description = isPt
    ? 'Explore o HYPERBODY, a experiência digital interativa em 3D em tempo real da OJO Studio guiada por rolagem, toque, movimento e som.'
    : 'Explore HYPERBODY, OJO Studio’s real-time 3D interactive digital experience driven by scroll, touch, motion, and sound.';
  const ogImage = `${ORIGIN}/assets/Hyperbody-CTA.webp`;
  const bodyHtml = `
    <article class="inst-page ojo-seo-snapshot">
      <h1>HYPERBODY — ${isPt ? 'Experiência Digital Interativa' : 'Interactive Digital Experience'}</h1>
      <p>${escape(description)}</p>
      ${buildCoreNavHtml(lang)}
    </article>`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        '@id': `${url}#hyperbody`,
        name: 'HYPERBODY',
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Web Browser (WebGL)',
        description,
        url,
        image: ogImage,
        inLanguage: lang,
        creator: { '@id': `${ORIGIN}/#organization`, '@type': 'Organization', name: 'OJO Studio', url: ORIGIN },
      },
      buildBreadcrumb([
        { name: 'OJO Studio', url: localizedUrl('/', lang) },
        { name: 'HYPERBODY', url },
      ]),
    ],
  };
  return { title, description, ogImage, jsonLd, bodyHtml };
});

// 4. Services Overview (/services and /pt/services)
writePair('services', '/services', '0.85', (lang) => {
  const isPt = lang === 'pt-BR';
  const url = localizedUrl('/services', lang);
  const title = isPt
    ? 'Serviços: Experiências Imersivas, Motion & CGI, Web e Branding | OJO Studio'
    : 'Services: Immersive Experiences, Motion & CGI, Web & Branding | OJO Studio';
  const description = isPt
    ? 'Conheça as 4 áreas de atuação da OJO Studio: Experiências Imersivas, Motion Design & CGI 3D, Web & Configuradores 3D e Branding.'
    : 'Explore OJO Studio’s 4 core disciplines: Immersive Experiences, Motion Design & 3D CGI, Web & 3D Configurators, and Branding.';
  const bodyHtml = `
    <article class="inst-page ojo-seo-snapshot">
      <h1>${isPt ? 'Nossas 4 áreas de serviço' : 'Our 4 core disciplines'}</h1>
      <p>${escape(description)}</p>
      ${buildCoreNavHtml(lang)}
    </article>`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: title,
        description,
        url,
        inLanguage: lang,
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: SERVICE_LIST.map((s, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: s[lang].name,
            url: localizedUrl(s.basePath, lang),
          })),
        },
      },
      buildBreadcrumb([
        { name: 'OJO Studio', url: localizedUrl('/', lang) },
        { name: isPt ? 'Serviços' : 'Services', url },
      ]),
    ],
  };
  return { title, description, jsonLd, bodyHtml };
});

// 5. Work / Portfolio (/work and /pt/work)
const projects = getEnabledCases().filter(p => p.hasCase);
for (const dir of ['en','pt']) fs.mkdirSync(`campaign-pages/${dir}/work`, {recursive:true});
for (const project of projects) {
  const path = '/work/' + project.slug;
  writePair(path.slice(1), path, '0.75', lang => {
    const pt = lang === 'pt-BR';
    const name = project.title[lang];
    const scope = project.scope[lang];
    const title = `${name} | ${scope} | OJO Studio`;
    const description = project.coverShort[lang] || project.selectorBrief[lang];
    const url = localizedUrl(path, lang);
    const ogImage = new URL(project.hero.poster, ORIGIN).href;
    caseImages.set(url, ogImage);
    const sections = [['challenge','Desafio','Challenge'],['process','Processo','Approach'],['result','Resultado','Outcome']]
      .map(([field,br,en]) => `<h2>${pt ? br : en}</h2><p>${escape(project[field][lang])}</p>`).join('');
    const bodyHtml = `<article class="inst-page ojo-seo-snapshot">
      <h1>${escape(name)}</h1><p>${escape(scope)}</p><p>${escape(description)}</p>
      <img loading="lazy" src="${escape(ogImage)}" alt="${escape(name + ' · ' + scope)}">
      <h2>${escape(project.headline[lang])}</h2>${sections}
      <a href="${localizedHref('/contact',lang)}">${pt ? 'Conversar sobre um projeto' : 'Discuss a project'}</a>
      ${buildCoreNavHtml(lang)}</article>`;
    const jsonLd = {'@context':'https://schema.org','@graph':[
      {'@type':'CreativeWork',name,url,description,image:ogImage,inLanguage:lang,genre:scope},
      buildBreadcrumb([{name:'OJO Studio',url:localizedUrl('/',lang)},
        {name:pt ? 'Portfólio' : 'Work',url:localizedUrl('/work',lang)}, {name,url}])
    ]};
    return {title,description,ogImage,bodyHtml,jsonLd};
  });
}
writePair('work', '/work', '0.85', (lang) => {
  const isPt = lang === 'pt-BR';
  const url = localizedUrl('/work', lang);
  const title = isPt
    ? 'Portfólio — Cases de Branding, CGI, Web e Imersivo | OJO Studio'
    : 'Work — Branding, CGI, Web & Immersive Case Studies | OJO Studio';
  const description = isPt
    ? 'Projetos selecionados da OJO Studio para BMW, MINI, Hublot, Montblanc, Nespresso, Canyon, Siemens e SCHOTT Pharma.'
    : 'Selected OJO Studio case studies for BMW, MINI, Hublot, Montblanc, Nespresso, Canyon, Siemens, and SCHOTT Pharma.';
  const bodyHtml = `
    <article class="inst-page ojo-seo-snapshot">
      <h1>${isPt ? 'Portfólio Selecionado' : 'Selected Work'}</h1>
      <p>${escape(description)}</p>
      <ul>${projects.map(p => `<li><a href="${localizedHref('/work/' + p.slug, lang)}">${escape(p.title[lang])} · ${escape(p.scope[lang])}</a></li>`).join('')}</ul>
      ${buildCoreNavHtml(lang)}
    </article>`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'CollectionPage', name: title, description, url, inLanguage: lang },
      buildBreadcrumb([
        { name: 'OJO Studio', url: localizedUrl('/', lang) },
        { name: isPt ? 'Portfólio' : 'Work', url },
      ]),
    ],
  };
  return { title, description, jsonLd, bodyHtml };
});

// 6. About (/about and /pt/about)
writePair('about', '/about', '0.8', (lang) => {
  const isPt = lang === 'pt-BR';
  const url = localizedUrl('/about', lang);
  const title = isPt
    ? 'Sobre a OJO Studio — Design & Direção Criativa (Brasil, Alemanha, Suíça)'
    : 'About OJO Studio — Design & Creative Direction (Brazil, Germany, Switzerland)';
  const description = isPt
    ? 'Estúdio premiado com 2× Red Dot, The Webby Awards e W3 Gold. Criamos experiências imersivas, filmes 3D/CGI, sites e marcas adaptativas.'
    : 'Award-winning studio recognized with 2× Red Dot, The Webby Awards, and W3 Gold. Creating immersive experiences, 3D/CGI films, websites, and adaptive brands.';
  const bodyHtml = `
    <article class="inst-page ojo-seo-snapshot">
      <h1>${isPt ? 'Sobre a OJO Studio' : 'About OJO Studio'}</h1>
      <p>${escape(description)}</p>
      <a href="${localizedHref('/fred-breslau', lang)}">Fred Breslau · ${isPt ? 'Fundador e diretor criativo' : 'Founder & creative director'}</a>
      ${buildCoreNavHtml(lang)}
    </article>`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'AboutPage', name: title, description, url, inLanguage: lang },
      buildBreadcrumb([
        { name: 'OJO Studio', url: localizedUrl('/', lang) },
        { name: isPt ? 'Sobre' : 'About', url },
      ]),
    ],
  };
  return { title, description, jsonLd, bodyHtml };
});

// 7. Contact (/contact and /pt/contact)
writePair('contact', '/contact', '0.8', (lang) => {
  const isPt = lang === 'pt-BR';
  const url = localizedUrl('/contact', lang);
  const title = isPt
    ? 'Contato — Fale com a OJO Studio | hello@ojo-studio.com'
    : 'Contact — Start a Project with OJO Studio | hello@ojo-studio.com';
  const description = isPt
    ? 'Converse com a OJO Studio sobre projetos de experiências imersivas, motion design e CGI 3D, sites e configuradores 3D ou branding.'
    : 'Talk to OJO Studio about immersive experiences, motion design & 3D CGI, websites & 3D configurators, or branding.';
  const bodyHtml = `
    <article class="inst-page ojo-seo-snapshot">
      <h1>${isPt ? 'Vamos conversar sobre seu projeto' : 'Let’s talk about your project'}</h1>
      <p>${escape(description)}</p>
      <p><a href="mailto:hello@ojo-studio.com">hello@ojo-studio.com</a></p>
      ${buildCoreNavHtml(lang)}
    </article>`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'ContactPage', name: title, description, url, inLanguage: lang },
      buildBreadcrumb([
        { name: 'OJO Studio', url: localizedUrl('/', lang) },
        { name: isPt ? 'Contato' : 'Contact', url },
      ]),
    ],
  };
  return { title, description, jsonLd, bodyHtml };
});

// Also inject the EN Home SEO snapshot + JSON-LD into root index.html so serving "/" directly matches!
const rootHomeHtml = fs.readFileSync('campaign-pages/en/home.html', 'utf8');
fs.writeFileSync('index.html', rootHomeHtml);

for (const lang of ['en', 'pt-BR']) {
  const dir = lang === 'en' ? 'en' : 'pt';
  fs.writeFileSync(`campaign-pages/${dir}/fred-breslau.html`, renderSeoPage({basePath:'/fred-breslau', lang, ...profilePage(ORIGIN, lang)}));
  for (const path of ['/', '/about', '/fred-breslau', '/services', '/work', ...Object.keys(practicePages).map(slug => '/' + slug)]) {
    const url = localizedUrl(path, lang);
    if ((modified.get(url) || '') < '2026-12-29') modified.set(url, '2026-12-29');
  }
}
sitemapEntries.push({ basePath: '/fred-breslau', priority: '0.7' });
// Generate sitemap.xml (EN + PT-BR with xhtml:link hreflang)
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemapEntries
  .flatMap(({ basePath, priority }) => {
    const enUrl = localizedUrl(basePath, 'en');
    const ptUrl = localizedUrl(basePath, 'pt-BR');
    const alts = [
      `    <xhtml:link rel="alternate" hreflang="en" href="${enUrl}" />`,
      `    <xhtml:link rel="alternate" hreflang="pt-BR" href="${ptUrl}" />`,
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${enUrl}" />`,
    ].join('\n');
    return [enUrl, ptUrl].map(
      (loc) => `  <url>
    <loc>${loc}</loc>${modified.has(loc) ? '\n    <lastmod>' + modified.get(loc) + '</lastmod>' : ''}
    <priority>${priority}</priority>
${alts}${caseImages.has(loc) ? "\n    <image:image><image:loc>" + escape(caseImages.get(loc)) + "</image:loc></image:image>" : ""}
  </url>`
    );
  })
  .join('\n')}
</urlset>
`;
fs.writeFileSync('sitemap.xml', sitemapXml);

// Generate robots.txt
const robotsTxt = `User-agent: *
Allow: /

Sitemap: ${ORIGIN}/sitemap.xml
`;
fs.writeFileSync('robots.txt', robotsTxt);

console.log(`Built ${sitemapEntries.length * 2} localized SEO pages, sitemap.xml, and robots.txt`);

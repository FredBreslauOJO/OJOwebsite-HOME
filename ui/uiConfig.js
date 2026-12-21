import { i18n } from '../i18n/index.js';

export const UI_CHAPTERS = [
  {
    index: 0,
    num: '01',
    id: 'hero',
    i18nPrefix: 'chapters.c01',
    theme: 'light',
    ctaAction: 'next',
    ringScale: 1.0,
    guideType: 'scroll',
    guideLabelKey: 'chapters.c01.guide',
    featuredCase: {
      slug: 'siemens-experience-room',
      thumbVideo: './assets/videos/thumbsHome/thumbSIEMENS.webm',
      thumbImage: null,
    },
  },
  {
    index: 1,
    num: '02',
    id: 'concept',
    i18nPrefix: 'chapters.c02',
    theme: 'dark',
    ctaAction: 'next',
    ringScale: 0.88,
    guideType: 'paint',
    guideLabelKey: 'chapters.c02.guide',
    featuredCase: {
      slug: 'devenir',
      thumbVideo: './assets/videos/thumbsHome/thumbDevenir.webm',
      thumbImage: null,
    },
  },
  {
    index: 2,
    num: '03',
    id: 'face',
    i18nPrefix: 'chapters.c03',
    theme: 'dark',
    ctaAction: 'proxy:#btnFaceCam',
    secondaryActions: [
      { i18nKey: 'chapters.c03.secCalib', proxy: '#btnFaceCalib' },
      { i18nKey: 'chapters.c03.secSkip', proxy: '#btnFaceSkip' },
    ],
    liveMetricSelector: '#faceSyncPct',
    metricMax: 100,
    liveMetricKey: 'chapters.c03.metric',
    ringScale: 0.94,
    guideType: 'camera',
    guideLabelKey: 'chapters.c03.guide',
    featuredCase: {
      slug: 'im-motors',
      thumbVideo: './assets/videos/thumbsHome/thumbIM.webm',
      thumbImage: null,
    },
  },
  {
    index: 3,
    num: '04',
    id: 'hand',
    i18nPrefix: 'chapters.c04',
    theme: 'dark',
    ctaAction: 'proxy:#btnHandCam',
    secondaryActions: [
      { i18nKey: 'chapters.c04.secCalib', proxy: '#btnHandCalib' },
      { i18nKey: 'chapters.c04.secSkip', proxy: '#btnHandSkip' },
    ],
    liveMetricSelector: '#handAlignedCount',
    metricMax: 3,
    liveMetricKey: 'chapters.c04.metric',
    ringScale: 1.08,
    guideType: 'pinch',
    guideLabelKey: 'chapters.c04.guide',
    featuredCase: {
      slug: 'montblanc',
      thumbVideo: './assets/videos/thumbsHome/thumbMB.webm',
      thumbImage: null,
    },
  },
  {
    index: 4,
    num: '05',
    id: 'marionette',
    i18nPrefix: 'chapters.c05',
    theme: 'dark',
    ctaAction: 'proxy:#btnMarAudio',
    secondaryActions: [
      { i18nKey: 'chapters.c05.secForce', proxy: '#btnMarForce' },
      { i18nKey: 'chapters.c05.secReset', proxy: '#btnMarReset' },
    ],
    liveMetricSelector: '#marRuptureNum',
    metricMax: 4,
    liveMetricKey: 'chapters.c05.metric',
    ringScale: 1.04,
    guideItems: [
      { type: 'drag', labelKey: 'chapters.c05.guide' },
      { type: 'orbit', labelKey: 'chapters.c05.guideOrbit' },
    ],
    featuredCase: {
      slug: 'bmw-brand-identity',
      thumbVideo: './assets/videos/thumbsHome/thumbBMW.webm',
      thumbImage: null,
    },
  },
  {
    index: 5,
    num: '06',
    id: 'archive',
    liveMetricSelector: '#lightsCaught',
    metricMax: 5,
    liveMetricKey: 'chapters.c06.metric',
    i18nPrefix: 'chapters.c06',
    theme: 'dark',
    ctaAction: 'next',
    ringScale: 0.8,
    guideType: 'drag',
    guideLabelKey: 'chapters.c06.guide',
    featuredCase: {
      slug: 'ferrero',
      thumbVideo: './assets/videos/thumbsHome/thumbFERRERO.webm',
      thumbImage: null,
    },
  },
  {
    index: 6,
    num: '07',
    id: 'token',
    i18nPrefix: 'chapters.c07',
    theme: 'dark',
    ctaAction: 'proxy:#btnExportSTL',
    secondaryActions: [
      { i18nKey: 'chapters.c07.secGlb', proxy: '#btnExportGLB' },
      { i18nKey: 'chapters.c07.secSim', proxy: '#btnRandomizeDNA' },
    ],
    liveMetricSelector: '#uiTokenCode',
    liveMetricKey: 'chapters.c07.metric',
    ringScale: 0.96,
    guideType: 'drag',
    guideLabelKey: 'chapters.c07.guide',
    featuredCase: null,
  },
  {
    index: 7,
    num: '08',
    id: 'footer',
    i18nPrefix: 'chapters.c08',
    theme: 'dark',
    hideEditorialHud: true,
    ctaAction: 'next',
    ringScale: 0.64,
    featuredCase: null,
  },
];

export function resolveLocalizedChapter(rawCh) {
  const p = rawCh.i18nPrefix;
  const title = i18n.t(`${p}.title`);
  const isAct = p.startsWith('chapters.');
  const hoverLabel = isAct ? rawCh.num + ' · ' + title.toUpperCase() : i18n.t(p + '.hoverLabel');
  return {
    ...rawCh,
    hoverLabel,
    eyebrow: isAct ? i18n.t(p + '.eyebrow') + ' ' + hoverLabel : i18n.t(p + '.eyebrow'),
    title,
    body: rawCh.hideEditorialHud ? '' : i18n.t(`${p}.body`),
    concept: isAct && !rawCh.hideEditorialHud ? i18n.t(p + '.concept') : '',
    ctaLabel: rawCh.hideEditorialHud ? '' : i18n.t(`${p}.ctaLabel`),
    secondaryActions: (rawCh.secondaryActions || []).map((a) => ({
      ...a,
      label: i18n.t(a.i18nKey),
    })),
    metricHint: rawCh.metricMax ? i18n.t(p + '.metricHint') : '',
    liveMetricTemplate: rawCh.liveMetricKey ? i18n.t(rawCh.liveMetricKey) : '',
    guides: rawCh.hideEditorialHud
      ? []
      : (rawCh.guideItems || (rawCh.guideType ? [{ type: rawCh.guideType, labelKey: rawCh.guideLabelKey }] : []))
          .map((g) => ({ type: g.type, label: g.labelKey ? i18n.t(g.labelKey) : '' })),
    featuredCase: rawCh.featuredCase
      ? {
          ...rawCh.featuredCase,
          title: i18n.t(`${p}.caseTitle`),
          body: i18n.t(`${p}.caseBody`),
          cta: i18n.t(`${p}.caseCta`),
        }
      : null,
  };
}

export const UI_FOOTER_CONFIG = {
  email: 'hello@ojo-studio.com',
  columns: [
    {
      title: 'HYPERBODY',
      links: UI_CHAPTERS.filter(ch => ch.id !== 'footer').map(ch => ({
        navIndex: ch.index,
        get label() { return ch.num + ' · ' + i18n.t(ch.i18nPrefix + '.title'); },
      })),
    },
    {
      title: 'OJO STUDIO',
      links: [
        { route: '/', i18nKey: 'nav.home' },
        { route: '/about', i18nKey: 'nav.about' },
        { route: '/work', i18nKey: 'nav.work' },
        { route: '/services', i18nKey: 'nav.services' },
        { route: '/contact', i18nKey: 'nav.contact' },
        { route: '/impressum', i18nKey: 'nav.impressum' },
      ],
    },
    {
      title: 'SERVICES',
      links: [
        { route: '/experiential', i18nKey: 'nav.lpExperiential' },
        { route: '/cgi', i18nKey: 'nav.lpCgi' },
        { route: '/digital-products', i18nKey: 'nav.lpDigital' },
        { route: '/branding', i18nKey: 'nav.lpBranding' },
      ],
    },
  ],
  copyright: '© 2026 OJO STUDIO · WORKING INTERNATIONALLY',
};
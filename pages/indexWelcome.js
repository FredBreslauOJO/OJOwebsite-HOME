import { createCircleCTA } from '../design-system/components.js';
import { isMobileExperienceBypass } from '../design-system/tokens.js';
import { playSliderHoverSound } from '../ui/uiAudio.js';

const WELCOME_VIDEO_SRC = './assets/videos/video_homepage.webm';
const WELCOME_POSTER_SRC = './assets/PlaceholderHero.png';

const WELCOME_COPY = {
  'pt-BR': {
    eyebrow: 'OJO STUDIO · SÃO PAULO · GENEBRA · MUNIQUE',
    headline: 'ALGUMAS COISAS NÃO PODEM SER EXPLICADAS.\nAPENAS VIVIDAS.',
    intro:
      'Estúdio de design e engenharia digital. Criamos <strong>experiências cross-media</strong>, <strong>animação e filmes em CGI</strong>, <strong>websites</strong> e <strong>identidades de marca vivas</strong>.',
    subIntro:
      'Entre na Experiência para interagir em tempo real com luz, física e recortes dos nossos projetos — ou siga direto pelo Sobre para conhecer o estúdio e o portfólio.',
    enterExperience: 'ENTRAR NA EXPERIÊNCIA',
    aboutCta: 'CONHECER O ESTÚDIO · SOBRE',
    workCta: 'VER PORTFÓLIO',
    preloadReady: 'AMBIENTE 3D PRONTO',
    preloadWarming: 'AQUECENDO MOTOR 3D',
  },
  en: {
    eyebrow: 'OJO STUDIO · SÃO PAULO · GENEVA · MUNICH',
    headline: 'SOME THINGS CANNOT BE EXPLAINED.\nONLY EXPERIENCED.',
    intro:
      'Design and digital engineering studio. We craft <strong>cross-media experiences</strong>, <strong>3D animation & CGI films</strong>, <strong>websites</strong>, and <strong>living brand identities</strong>.',
    subIntro:
      'Enter the Experience to interact in real time with light, physics, and live project snippets — or head straight to About for our full studio overview and work.',
    enterExperience: 'ENTER THE EXPERIENCE',
    aboutCta: 'EXPLORE STUDIO · ABOUT',
    workCta: 'VIEW PORTFOLIO',
    preloadReady: '3D ENGINE READY',
    preloadWarming: 'WARMING UP 3D ENGINE',
  },
};

function resolveLangKey(i18n) {
  const raw = String(i18n?.locale || i18n?.current || 'pt-BR').toLowerCase();
  return raw.startsWith('pt') ? 'pt-BR' : 'en';
}

export function renderWelcomeIndex({
  container,
  router,
  i18n,
  eventBus,
  getPreloadState,
  onVideoSettled,
}) {
  const section = document.createElement('section');
  section.className = 'ojo-welcome';

  section.innerHTML = `
    <div class="ojo-welcome__media" aria-hidden="true">
      <div class="ojo-welcome__fallback" style="background-image: url('${WELCOME_POSTER_SRC}')"></div>
      <video
        class="ojo-welcome__video"
        id="welcomeBgVideo"
        poster="${WELCOME_POSTER_SRC}"
        muted
        loop
        playsinline
        autoplay
        preload="metadata"
      >
        <source src="${WELCOME_VIDEO_SRC}" type="video/webm" />
      </video>
      <div class="ojo-welcome__overlay"></div>
    </div>

    <div class="ojo-welcome__content" id="welcomeContentRoot"></div>
  `;

  container.appendChild(section);

  const contentRoot = section.querySelector('#welcomeContentRoot');
  let statusDot = null;
  let statusText = null;

  function syncPreloadBadge(state) {
    if (!statusDot || !statusText) return;
    const copy = WELCOME_COPY[resolveLangKey(i18n)];
    const isReady = state === 'ready';
    statusDot.classList.toggle('is-ready', isReady);
    statusText.textContent = isReady ? copy.preloadReady : copy.preloadWarming;
  }

  function renderContent() {
    const copy = WELCOME_COPY[resolveLangKey(i18n)];
    const isMobile = isMobileExperienceBypass();

    contentRoot.innerHTML = `
      <span class="ds-eyebrow">${copy.eyebrow}</span>

      <h1 class="ds-display-hero ojo-welcome__headline">${copy.headline}</h1>

      <p class="ds-body-editorial ojo-welcome__intro">${copy.intro}</p>

      <p class="ojo-welcome__subintro">${copy.subIntro}</p>

      <div class="ojo-welcome__actions" id="welcomeActions"></div>

      ${
        isMobile
          ? ''
          : `
        <div class="ojo-welcome__status">
          <span class="ojo-welcome__status-dot" id="welcomeStatusDot"></span>
          <span class="ojo-welcome__status-text" id="welcomeStatusText"></span>
        </div>
      `
      }
    `;

    const actionsBox = contentRoot.querySelector('#welcomeActions');

    if (isMobile) {
      const primaryAboutBtn = createCircleCTA({
        label: copy.aboutCta,
        onClick: () => router.navigate('/about'),
      });
      primaryAboutBtn.addEventListener('pointerenter', () => playSliderHoverSound());

      const btnWork = document.createElement('a');
      btnWork.href = router.resolveHref('/work');
      btnWork.className = 'ds-btn-pill';
      btnWork.textContent = copy.workCta;
      btnWork.addEventListener('click', (e) => {
        e.preventDefault();
        router.navigate('/work');
      });

      actionsBox.append(primaryAboutBtn, btnWork);
    } else {
      const primaryBtn = createCircleCTA({
        label: copy.enterExperience,
        onClick: () => router.navigate('/experience'),
      });
      primaryBtn.addEventListener('pointerenter', () => playSliderHoverSound());

      const btnAbout = document.createElement('a');
      btnAbout.href = router.resolveHref('/about');
      btnAbout.className = 'ds-btn-pill';
      btnAbout.textContent = copy.aboutCta;
      btnAbout.addEventListener('pointerenter', () => playSliderHoverSound());
      btnAbout.addEventListener('click', (e) => {
        e.preventDefault();
        router.navigate('/about');
      });

      actionsBox.append(primaryBtn, btnAbout);
    }

    statusDot = contentRoot.querySelector('#welcomeStatusDot');
    statusText = contentRoot.querySelector('#welcomeStatusText');
    syncPreloadBadge(getPreloadState?.() || 'idle');
  }

  renderContent();

  const videoEl = section.querySelector('#welcomeBgVideo');
  let settledTriggered = false;
  const notifySettled = () => {
    if (settledTriggered) return;
    settledTriggered = true;
    onVideoSettled?.();
  };

  videoEl.muted = true;
  videoEl.addEventListener('loadeddata', () => {
    videoEl.classList.add('is-ready');
    notifySettled();
  });
  videoEl.addEventListener('error', () => {
    videoEl.style.display = 'none';
    notifySettled();
  });
  videoEl.play().catch(() => notifySettled());

  const fallbackWarmupTimer = setTimeout(notifySettled, 1100);

  const offPreload = eventBus.on('preload:scene01-status', ({ status }) => {
    syncPreloadBadge(status);
  });
  const offLang = i18n.onChange(() => {
    renderContent();
  });

  return () => {
    clearTimeout(fallbackWarmupTimer);
    offPreload();
    offLang();
    videoEl.pause();
  };
}
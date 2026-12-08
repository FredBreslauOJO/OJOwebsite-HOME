import { createCircleCTA } from '../design-system/components.js';
import { isMobileExperienceBypass } from '../design-system/tokens.js';
import { playSliderHoverSound } from '../ui/uiAudio.js';

// Vídeo e poster da abertura
const WELCOME_VIDEO_SRC = './assets/videos/video_homepage.webm';
const WELCOME_POSTER_SRC = './assets/PlaceholderHero.png';

const WELCOME_COPY = {
  'pt-BR': {
    eyebrow: 'OJO STUDIO · DESIGN, TECNOLOGIA & IMAGEM EM MOVIMENTO',
    headline: 'Criamos o que foge do óbvio — e os produtos digitais que movem grandes marcas.',
    intro:
      'Somos um estúdio criativo e de engenharia digital em São Paulo, Genebra e Munique. Unimos vanguarda cross-media a entregas comerciais concretas em quatro frentes complementares:',
    pillarsLabel: 'NOSSAS 4 FRENTES DE ATUAÇÃO',
    pillars: [
      {
        num: '01',
        title: 'Experiências & Cross-Media',
        desc: 'Instalações interativas, WebGL em tempo real, visão computacional e ativações híbridas.',
      },
      {
        num: '02',
        title: 'CGI & Animação 3D',
        desc: 'Filmes de produto e lançamento, lookdev óptico hiper-realista e direção de motion.',
      },
      {
        num: '03',
        title: 'Websites & Landing Pages',
        desc: 'Flagships digitais, showcases 3D na web, configuradores e páginas de alta conversão.',
      },
      {
        num: '04',
        title: 'Living Branding',
        desc: 'Consultoria, posicionamento e sistemas de identidade vivos — dinâmicos, reativos e procedurais.',
      },
    ],
    door1Kicker: 'ENTRADA 01 · MANIFESTO INTERATIVO',
    door1Title: 'O que esperar da Experiência?',
    door1Body:
      'Uma jornada sensorial em 3D e tempo real no navegador. Manipule luz, física e sistemas generativos por gestos, olhar e cursor — descobrindo recortes de projetos reais pelo caminho até esculpir um cristal 3D exclusivo com as suas escolhas.',
    door1MobileNote:
      'Experimento 3D otimizado para computadores Desktop (WebGL2 + Visão Computacional). No celular, siga pela Entrada 02.',
    enterExperience: 'ENTRAR NA EXPERIÊNCIA',
    preloadReady: 'MOTOR 3D PRONTO',
    preloadWarming: 'PREPARANDO MOTOR 3D',

    door2Kicker: 'ENTRADA 02 · VISÃO DIRETA DO ESTÚDIO',
    door2Title: 'Prefere ir direto ao conteúdo?',
    door2Body:
      'Acesse o Sobre — nossa segunda porta oficial de entrada — para conhecer em detalhe as 4 frentes de negócio, nosso método de trabalho, clientes globais e os estudos de caso completos.',
    aboutCta: 'VISITAR O SOBRE',
    workCta: 'VER PORTFÓLIO',
    contactCta: 'CONTATO',
  },
  en: {
    eyebrow: 'OJO STUDIO · DESIGN, TECHNOLOGY & MOVING IMAGE',
    headline: 'We build what defies convention — and the digital products that move global brands.',
    intro:
      'We are a creative and digital engineering studio across São Paulo, Geneva, and Munich. We bridge avant-garde cross-media experimentation with tangible commercial deliverables across four core practices:',
    pillarsLabel: 'OUR 4 CORE PRACTICES',
    pillars: [
      {
        num: '01',
        title: 'Experiential & Cross-Media',
        desc: 'Interactive installations, real-time WebGL, computer vision, and phygital brand activations.',
      },
      {
        num: '02',
        title: '3D Animation, CGI & Film',
        desc: 'Product and launch films, hyper-realistic optical lookdev, and sculptural motion direction.',
      },
      {
        num: '03',
        title: 'Websites & Landing Pages',
        desc: 'Digital flagships, 3D web showcases, configurators, and high-converting campaign pages.',
      },
      {
        num: '04',
        title: 'Living Branding',
        desc: 'Strategic consultancy, positioning, and living identity systems — dynamic, reactive, and procedural.',
      },
    ],
    door1Kicker: 'ENTRY 01 · INTERACTIVE MANIFESTO',
    door1Title: 'What to expect from the Experience?',
    door1Body:
      'A real-time 3D sensory journey in your browser. Shape light, physics, and generative systems via gesture, gaze, and cursor — uncovering live project snippets along the way until sculpting a unique 3D crystal from your choices.',
    door1MobileNote:
      '3D experiment built for Desktop computers (WebGL2 + Computer Vision). On mobile, continue via Entry 02.',
    enterExperience: 'ENTER THE EXPERIENCE',
    preloadReady: '3D ENGINE READY',
    preloadWarming: 'WARMING UP 3D ENGINE',

    door2Kicker: 'ENTRY 02 · DIRECT STUDIO OVERVIEW',
    door2Title: 'Prefer to go straight to the studio?',
    door2Body:
      'Visit About — our second official entry point — to explore our 4 business practices in detail, our working method, global clients, and full portfolio case studies.',
    aboutCta: 'VISIT ABOUT',
    workCta: 'VIEW PORTFOLIO',
    contactCta: 'CONTACT',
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

    const pillarsHtml = copy.pillars
      .map(
        (p) => `
          <article class="ojo-welcome__pillar">
            <span class="ojo-welcome__pillar-num">${p.num}</span>
            <h2 class="ojo-welcome__pillar-title">${p.title}</h2>
            <p class="ojo-welcome__pillar-desc">${p.desc}</p>
          </article>
        `
      )
      .join('');

    const door1ActionHtml = isMobile
      ? `<p class="ojo-welcome__mobile-note">${copy.door1MobileNote}</p>`
      : `
        <div class="ojo-welcome__door-actions">
          <div id="welcomeDoor1CtaSlot"></div>
          <div class="ojo-welcome__status">
            <span class="ojo-welcome__status-dot" id="welcomeStatusDot"></span>
            <span class="ojo-welcome__status-text" id="welcomeStatusText"></span>
          </div>
        </div>
      `;

    contentRoot.innerHTML = `
      <header class="ojo-welcome__header">
        <span class="ds-eyebrow">${copy.eyebrow}</span>
        <h1 class="ds-display-hero ojo-welcome__headline">${copy.headline}</h1>
        <p class="ds-body-editorial ojo-welcome__intro">${copy.intro}</p>
      </header>

      <div class="ojo-welcome__pillars-block" aria-label="${copy.pillarsLabel}">
        <span class="ojo-welcome__section-tag">${copy.pillarsLabel}</span>
        <div class="ojo-welcome__pillars">
          ${pillarsHtml}
        </div>
      </div>

      <div class="ojo-welcome__doors">
        <!-- PORTA 01: EXPERIÊNCIA INTERATIVA -->
        <article class="ojo-welcome__door ojo-welcome__door--exp ${isMobile ? 'is-mobile-muted' : ''}">
          <div class="ojo-welcome__door-copy">
            <span class="ojo-welcome__door-kicker">${copy.door1Kicker}</span>
            <h2 class="ojo-welcome__door-title">${copy.door1Title}</h2>
            <p class="ojo-welcome__door-body">${copy.door1Body}</p>
          </div>
          ${door1ActionHtml}
        </article>

        <!-- PORTA 02: SOBRE & PORTFÓLIO -->
        <article class="ojo-welcome__door ojo-welcome__door--studio">
          <div class="ojo-welcome__door-copy">
            <span class="ojo-welcome__door-kicker">${copy.door2Kicker}</span>
            <h2 class="ojo-welcome__door-title">${copy.door2Title}</h2>
            <p class="ojo-welcome__door-body">${copy.door2Body}</p>
          </div>
          <div class="ojo-welcome__door-actions">
            <div id="welcomeDoor2CtaSlot"></div>
            <div class="ojo-welcome__secondary-links">
              <a href="${router.resolveHref('/work')}" class="ds-btn-pill" data-welcome-route="/work">${copy.workCta}</a>
              <a href="${router.resolveHref('/contact')}" class="ds-btn-pill" data-welcome-route="/contact">${copy.contactCta}</a>
            </div>
          </div>
        </article>
      </div>
    `;

    const door1Slot = contentRoot.querySelector('#welcomeDoor1CtaSlot');
    if (door1Slot) {
      const expBtn = createCircleCTA({
        label: copy.enterExperience,
        onClick: () => router.navigate('/experience'),
      });
      expBtn.addEventListener('pointerenter', () => playSliderHoverSound());
      door1Slot.appendChild(expBtn);
    }

    const door2Slot = contentRoot.querySelector('#welcomeDoor2CtaSlot');
    if (door2Slot) {
      const aboutBtn = createCircleCTA({
        label: copy.aboutCta,
        onClick: () => router.navigate('/about'),
      });
      aboutBtn.addEventListener('pointerenter', () => playSliderHoverSound());
      door2Slot.appendChild(aboutBtn);
    }

    contentRoot.querySelectorAll('[data-welcome-route]').forEach((link) => {
      link.addEventListener('pointerenter', () => playSliderHoverSound());
      link.addEventListener('click', (e) => {
        e.preventDefault();
        router.navigate(link.dataset.welcomeRoute);
      });
    });

    statusDot = contentRoot.querySelector('#welcomeStatusDot');
    statusText = contentRoot.querySelector('#welcomeStatusText');
    syncPreloadBadge(getPreloadState?.() || 'idle');
  }

  renderContent();

  // Vídeo progressivo com fallback automático (preservado sem reinício ao trocar idioma)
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
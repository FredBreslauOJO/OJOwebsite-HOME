import { gsap } from 'gsap';
import { UI_CHAPTERS } from './uiConfig.js';
import { mountCurvedScrollbar } from './curvedScrollbar.js';
import { mountDebugPanel, UI_DYNAMICS } from './debugPanel.js';
import { OPTICAL_CONFIG } from '../core/opticalPostFX.js';

const HARPOON_ARROW_SVG = `
  <svg class="ojo-arrow-svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M5.5 13.5H18.5L14.2 9.5" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>
`;

function syncMasterGridVariables() {
  const vw = document.documentElement.clientWidth || window.innerWidth;
  const vh = window.innerHeight;
  const u = vw / 80;
  const vhRows = Math.max(20, Math.floor(vh / u));

  const docStyle = document.documentElement.style;
  docStyle.setProperty('--u', `${u}px`);
  docStyle.setProperty('--vh-rows', String(vhRows));
}

export function initUI({ eventBus, cameraManager, telemetry }) {
  syncMasterGridVariables();
  window.addEventListener('resize', syncMasterGridVariables);

  const root = document.getElementById('ui-root');
  if (!root) return;

  root.innerHTML = `
    <div class="ojo-ui" id="ojoUiShell" data-theme="light">
      <!-- Cursor Discreto Customizado -->
      <div class="ojo-cursor-dot" id="ojoCursorDot" aria-hidden="true"></div>

      <!-- Overlay da Grid Guia de 80 Colunas -->
      <div class="ojo-dev-grid" id="ojoDevGrid"></div>

      <!-- Palco de Perspectiva Real para Profundidade no Eixo Z -->
      <div class="ojo-z-stage" id="ojoZStage">
        <!-- Anéis Concêntricos Centrais -->
        <div class="ojo-rings-wrap" id="ojoRings">
          <div class="ojo-ring ojo-ring-outer"></div>
          <div class="ojo-ring ojo-ring-inner"></div>
        </div>

        <!-- Bloco Editorial Principal à Esquerda (Coluna 4u, Linha 9u) -->
        <section class="ojo-editorial" id="ojoEditorial">
          <div class="ojo-eyebrow ojo-z-item">
            <span class="ojo-eyebrow-line"></span>
            <span id="ojoEyebrowText">EXPERIENCE 01</span>
          </div>

          <h1 class="ojo-title ojo-z-item" id="ojoTitle">A HYPER BODY</h1>
          <p class="ojo-body ojo-z-item" id="ojoBody"></p>

          <div class="ojo-live-metric ojo-z-item" id="ojoLiveMetric" style="display:none"></div>

          <div class="ojo-cta-group ojo-z-item">
            <button type="button" class="ojo-circle-cta" id="ojoPrimaryCta">
              <span class="ojo-circle-icon">${HARPOON_ARROW_SVG}</span>
              <span class="ojo-cta-label" id="ojoCtaLabel">START THE JOURNEY</span>
            </button>
          </div>

          <div class="ojo-sub-actions ojo-z-item" id="ojoSubActions"></div>
        </section>

        <!-- Card Inferior Esquerdo (Case Destacado + Thumb Animada .webm) -->
        <aside class="ojo-case-card" id="ojoCaseCard">
          <div class="ojo-case-backdrop" aria-hidden="true">
            <div class="ojo-case-blur"></div>
            <div class="ojo-case-grid"></div>
          </div>

          <div class="ojo-case-thumb" id="ojoCaseThumb" role="button" tabindex="0" aria-label="Visitar Case">
            <div class="ojo-thumb-art" id="ojoThumbArt">
              <span class="ojo-thumb-num" id="ojoThumbNum">01</span>
            </div>
            <video
              class="ojo-thumb-video"
              id="ojoThumbVideo"
              muted
              loop
              playsinline
              autoplay
              preload="auto"
            ></video>
          </div>

          <div class="ojo-case-content">
            <div class="ojo-case-copy">
              <h3 class="ojo-case-title" id="ojoCaseTitle">Immersive Experiences</h3>
              <p class="ojo-case-body" id="ojoCaseBody"></p>
            </div>

            <div class="ojo-case-footer">
              <button type="button" class="ojo-circle-cta ojo-circle-cta--case" id="ojoCaseBtn">
                <span class="ojo-circle-icon">${HARPOON_ARROW_SVG}</span>
                <span class="ojo-cta-label" id="ojoCaseCtaLabel">VISIT THE CASE</span>
              </button>
              <div class="ojo-case-bar"></div>
            </div>
          </div>
        </aside>
      </div>

      <!-- Topo: Logo OJO + Menu Hambúrguer -->
      <header class="ojo-topbar">
        <a href="#sec-hero" class="ojo-logo" id="ojoLogoBtn" aria-label="OJO Home">
          <img src="./assets/logoOJO.svg" alt="OJO" class="ojo-logo-img" />
        </a>

        <button type="button" class="ojo-menu-trigger" id="ojoMenuBtn" aria-label="Abrir Menu">
          <svg viewBox="0 0 24 24" class="ojo-menu-svg" fill="none" aria-hidden="true">
            <line x1="5" y1="8"  x2="19" y2="8"  stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
            <line x1="5" y1="12" x2="19" y2="12" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
            <line x1="5" y1="16" x2="19" y2="16" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
          </svg>
        </button>
      </header>

      <!-- Gaveta Lateral Limpa (Apenas Índice Editorial de Capítulos) -->
      <div class="ojo-drawer" id="ojoDrawer">
        <div class="ojo-drawer-inner">
          <span class="ojo-drawer-kicker">INDEX · CHAPTERS</span>
          <nav class="ojo-drawer-nav" id="ojoDrawerNav"></nav>
        </div>
      </div>
    </div>
  `;

  const shell = document.getElementById('ojoUiShell');
  const cursorDot = document.getElementById('ojoCursorDot');
  const devGridEl = document.getElementById('ojoDevGrid');
  const ringsEl = document.getElementById('ojoRings');
  const logoBtn = document.getElementById('ojoLogoBtn');
  const eyebrowEl = document.getElementById('ojoEyebrowText');
  const titleEl = document.getElementById('ojoTitle');
  const bodyEl = document.getElementById('ojoBody');
  const metricEl = document.getElementById('ojoLiveMetric');
  const ctaBtn = document.getElementById('ojoPrimaryCta');
  const ctaLabel = document.getElementById('ojoCtaLabel');
  const subActionsEl = document.getElementById('ojoSubActions');

  const zTextItems = Array.from(root.querySelectorAll('.ojo-z-item'));
  const caseCardEl = document.getElementById('ojoCaseCard');
  const caseThumbEl = document.getElementById('ojoCaseThumb');
  const thumbArtEl = document.getElementById('ojoThumbArt');
  const thumbNumEl = document.getElementById('ojoThumbNum');
  const thumbVideoEl = document.getElementById('ojoThumbVideo');
  const caseTitleEl = document.getElementById('ojoCaseTitle');
  const caseBodyEl = document.getElementById('ojoCaseBody');
  const caseCtaLabel = document.getElementById('ojoCaseCtaLabel');
  const caseBtn = document.getElementById('ojoCaseBtn');

  const drawer = document.getElementById('ojoDrawer');
  const drawerNav = document.getElementById('ojoDrawerNav');

  let currentChapter = UI_CHAPTERS[0];
  let logoColorTimer = null;
  let caseFeedbackTimer = null;
  let textTimeline = null;
  let loadedVideoSrc = '';

  // Garante propriedades de autoplay silencioso no vídeo da thumb
  thumbVideoEl.muted = true;
  thumbVideoEl.defaultMuted = true;
  thumbVideoEl.playsInline = true;

  thumbVideoEl.addEventListener('loadeddata', () => {
    if (loadedVideoSrc) {
      caseThumbEl.classList.add('has-video');
    }
  });

  thumbVideoEl.addEventListener('error', () => {
    console.warn(`[OJO Case Thumb] Não foi possível carregar o vídeo: ${loadedVideoSrc}`);
    caseThumbEl.classList.remove('has-video');
  });

  // Retoma reprodução caso a aba do navegador volte do segundo plano
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && loadedVideoSrc && !currentChapter.hideEditorialHud) {
      thumbVideoEl.play().catch(() => {});
    }
  });

  // Popula Menu Lateral Editorial
  UI_CHAPTERS.forEach((ch) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'ojo-drawer-link';
    item.innerHTML = `<small>${ch.num}</small> <span>${ch.title}</span>`;
    item.addEventListener('click', () => {
      drawer.classList.remove('open');
      shell.classList.remove('is-drawer-open');
      eventBus.emit('ui:navigate', { index: ch.index });
    });
    drawerNav.appendChild(item);
  });

  // Monta Navegador Curvo à direita
  mountCurvedScrollbar({
    host: shell,
    chapters: UI_CHAPTERS,
    eventBus,
    onSelectIndex: (index) => eventBus.emit('ui:navigate', { index }),
  });

  // Monta o Painel Oculto Separado (abre/fecha com a tecla [M])
  mountDebugPanel({
    host: shell,
    eventBus,
    cameraManager,
    telemetry,
    devGridEl,
  });

  function executeAction(actionSpec) {
    if (!actionSpec) return;
    if (actionSpec === 'next') {
      const nextIdx = (currentChapter.index + 1) % UI_CHAPTERS.length;
      eventBus.emit('ui:navigate', { index: nextIdx });
    } else if (actionSpec.startsWith('proxy:')) {
      const selector = actionSpec.slice(6);
      document.querySelector(selector)?.click();
    }
  }

  // Abre o Case Destacado do capítulo atual (preparado para a futura área de Cases)
  function openFeaturedCase() {
    const fc = currentChapter.featuredCase;
    if (!fc) return;

    eventBus.emit('case:open', {
      chapterIndex: currentChapter.index,
      chapterId: currentChapter.id,
      caseData: fc,
    });

    if (fc.href) {
      window.location.href = fc.href;
      return;
    }

    // Feedback discreto temporário enquanto a seção de Cases ainda não existe
    clearTimeout(caseFeedbackTimer);
    const defaultLabel = fc.cta || 'VISIT THE CASE';
    const slugTag = (fc.slug || 'CASE').toUpperCase();
    caseCtaLabel.textContent = `${slugTag} · SOON`;
    caseCardEl.classList.add('is-case-triggered');

    caseFeedbackTimer = setTimeout(() => {
      caseCtaLabel.textContent = currentChapter.featuredCase?.cta || defaultLabel;
      caseCardEl.classList.remove('is-case-triggered');
    }, 1400);
  }

  ctaBtn.addEventListener('click', () => executeAction(currentChapter.ctaAction));
  caseBtn.addEventListener('click', openFeaturedCase);
  caseThumbEl.addEventListener('click', openFeaturedCase);
  caseThumbEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openFeaturedCase();
    }
  });

  logoBtn.addEventListener('click', (e) => {
    e.preventDefault();
    logoBtn.classList.add('is-clicked');
    clearTimeout(logoColorTimer);
    logoColorTimer = setTimeout(() => logoBtn.classList.remove('is-clicked'), 1400);
    eventBus.emit('ui:navigate', { index: 0 });
  });

  document.getElementById('ojoMenuBtn').addEventListener('click', () => {
    const isOpen = drawer.classList.toggle('open');
    shell.classList.toggle('is-drawer-open', isOpen);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('open')) {
      drawer.classList.remove('open');
      shell.classList.remove('is-drawer-open');
    }
  });

  function updateCaseMedia(fc, chapterNum) {
    thumbNumEl.textContent = chapterNum;

    if (fc?.thumbVideo) {
      thumbArtEl.style.backgroundImage = '';
      if (loadedVideoSrc !== fc.thumbVideo) {
        loadedVideoSrc = fc.thumbVideo;
        caseThumbEl.classList.remove('has-video');
        thumbVideoEl.src = fc.thumbVideo;
        thumbVideoEl.load();
      } else if (thumbVideoEl.readyState >= 2) {
        caseThumbEl.classList.add('has-video');
      }
      thumbVideoEl.play().catch(() => {});
      return;
    }

    // Pausa e recolhe o vídeo nos capítulos que usam imagem estática ou fallback numérico
    if (loadedVideoSrc) {
      thumbVideoEl.pause();
      loadedVideoSrc = '';
      thumbVideoEl.removeAttribute('src');
      thumbVideoEl.load();
    }
    caseThumbEl.classList.remove('has-video');

    if (fc?.thumbImage) {
      thumbArtEl.style.backgroundImage = `url('${fc.thumbImage}')`;
      thumbNumEl.style.display = 'none';
    } else {
      thumbArtEl.style.backgroundImage = '';
      thumbNumEl.style.display = 'block';
    }
  }

  function populateChapterDOM(ch) {
    currentChapter = ch;
    clearTimeout(caseFeedbackTimer);
    caseCardEl.classList.remove('is-case-triggered');

    shell.dataset.theme = ch.theme || 'dark';
    shell.classList.toggle('is-footer-view', Boolean(ch.hideEditorialHud));

    eyebrowEl.textContent = ch.eyebrow;
    titleEl.textContent = ch.title;
    bodyEl.textContent = ch.body;
    ctaLabel.textContent = ch.ctaLabel;

    subActionsEl.innerHTML = '';
    (ch.secondaryActions || []).forEach((act) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ojo-pill-btn';
      b.textContent = act.label;
      b.addEventListener('click', () => document.querySelector(act.proxy)?.click());
      subActionsEl.appendChild(b);
    });

    const fc = ch.featuredCase;
    if (fc && !ch.hideEditorialHud) {
      caseTitleEl.textContent = fc.title;
      caseBodyEl.textContent = fc.body;
      caseCtaLabel.textContent = fc.cta || 'VISIT THE CASE';
      updateCaseMedia(fc, ch.num);
    } else {
      thumbVideoEl.pause();
    }

    ringsEl.style.setProperty('--ring-scale', String(ch.ringScale || 1));
  }

  // Coreografia de Textos no Eixo Z sincronizada via GSAP com o Warp & Release
  eventBus.on('transition:start', ({ from, to, durationMs, fallback }) => {
    const fromCh = UI_CHAPTERS[from.index] || UI_CHAPTERS[0];
    const toCh = UI_CHAPTERS[to.index] || UI_CHAPTERS[0];
    const footerWrap = document.querySelector('#sec-footer .ojo-footer-wrap');

    textTimeline?.kill();
    const durSec = Math.max(0.28, durationMs / 1000);
    const zDist = fallback ? 0 : OPTICAL_CONFIG.textDepthZ;
    const tSwap = durSec * 0.39;
    const entryDur = durSec * 0.78;

    textTimeline = gsap.timeline();

    if (!fromCh.hideEditorialHud) {
      textTimeline.to(
        zTextItems,
        {
          z: zDist * 0.76,
          opacity: 0,
          filter: fallback ? 'blur(0px)' : 'blur(3.5px)',
          duration: tSwap,
          stagger: 0.016,
          ease: 'power2.in',
        },
        0
      );
      textTimeline.to(
        caseCardEl,
        {
          z: zDist * 0.62,
          opacity: 0,
          duration: tSwap,
          ease: 'power2.in',
        },
        0.02
      );
    } else if (footerWrap) {
      textTimeline.to(
        footerWrap,
        {
          z: zDist * 0.65,
          opacity: 0,
          filter: fallback ? 'blur(0px)' : 'blur(3px)',
          duration: tSwap,
          ease: 'power2.in',
        },
        0
      );
    }

    textTimeline.call(() => {
      populateChapterDOM(toCh);
      if (!toCh.hideEditorialHud) {
        gsap.set(zTextItems, {
          z: -zDist,
          opacity: 0,
          filter: fallback ? 'blur(0px)' : 'blur(4.5px)',
        });
        gsap.set(caseCardEl, {
          z: -zDist * 0.85,
          opacity: 0,
        });
      } else if (footerWrap) {
        gsap.set(footerWrap, {
          z: -zDist * 0.85,
          opacity: 0,
          filter: fallback ? 'blur(0px)' : 'blur(4px)',
        });
      }
    }, null, tSwap);

    if (!toCh.hideEditorialHud) {
      textTimeline.to(
        zTextItems,
        {
          z: 0,
          opacity: 1,
          filter: 'blur(0px)',
          duration: entryDur,
          stagger: 0.024,
          ease: 'expo.out',
          clearProps: 'filter',
        },
        tSwap + 0.02
      );
      textTimeline.to(
        caseCardEl,
        {
          z: 0,
          opacity: 1,
          duration: entryDur,
          ease: 'expo.out',
        },
        tSwap + 0.05
      );
    } else if (footerWrap) {
      textTimeline.to(
        footerWrap,
        {
          z: 0,
          opacity: 1,
          filter: 'blur(0px)',
          duration: entryDur,
          ease: 'expo.out',
          clearProps: 'filter',
        },
        tSwap + 0.02
      );
    }
  });

  // Sincroniza contadores ao vivo das cenas 3D
  setInterval(() => {
    if (!currentChapter.liveMetricSelector) {
      metricEl.style.display = 'none';
      return;
    }
    const srcEl = document.querySelector(currentChapter.liveMetricSelector);
    if (srcEl) {
      metricEl.style.display = 'inline-block';
      metricEl.textContent = currentChapter.liveMetricTemplate.replace('{val}', srcEl.textContent.trim());
    }
  }, 150);

  // Movimento da Bolinha Discreta do Cursor + Paralaxe Sutil dos Anéis
  let curX = window.innerWidth * 0.5;
  let curY = window.innerHeight * 0.5;
  let dotX = curX;
  let dotY = curY;

  window.addEventListener('pointermove', (e) => {
    curX = e.clientX;
    curY = e.clientY;
    cursorDot.classList.add('is-ready');

    const isInteractive = Boolean(
      e.target.closest('button, a, select, input, .ojo-case-thumb, .ojo-scrollbar-svg') ||
      document.body.style.cursor === 'grab' ||
      document.body.style.cursor === 'grabbing'
    );
    cursorDot.classList.toggle('is-hovering', isInteractive);

    const pAmt = UI_DYNAMICS.ringParallaxAmount;
    const nx = (e.clientX / window.innerWidth - 0.5) * pAmt;
    const ny = (e.clientY / window.innerHeight - 0.5) * pAmt;
    ringsEl.style.transform = `translate3d(calc(-50% + ${nx.toFixed(1)}px), calc(-50% + ${ny.toFixed(1)}px), 0) scale(var(--ring-scale, 1))`;
  }, { passive: true });

  function animateCursorDot() {
    requestAnimationFrame(animateCursorDot);
    const speed = UI_DYNAMICS.cursorFollowSpeed;
    dotX += (curX - dotX) * speed;
    dotY += (curY - dotY) * speed;
    cursorDot.style.transform = `translate3d(${dotX.toFixed(1)}px, ${dotY.toFixed(1)}px, 0) translate(-50%, -50%)`;
  }
  animateCursorDot();

  populateChapterDOM(UI_CHAPTERS[0]);
}
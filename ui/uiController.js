import { gsap } from 'gsap';
import { UI_CHAPTERS } from './uiConfig.js';
import { mountCurvedScrollbar } from './curvedScrollbar.js';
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

export function initUI({ eventBus }) {
  syncMasterGridVariables();
  window.addEventListener('resize', syncMasterGridVariables);

  const root = document.getElementById('ui-root');
  if (!root) return;

  root.innerHTML = `
    <div class="ojo-ui" id="ojoUiShell" data-theme="light">
      <!-- Cursor Discreto Customizado -->
      <div class="ojo-cursor-dot" id="ojoCursorDot" aria-hidden="true"></div>

      <!-- Overlay de Debug da Grid de 80 Colunas -->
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

        <!-- Card Inferior Esquerdo -->
        <aside class="ojo-case-card" id="ojoCaseCard">
          <div class="ojo-case-backdrop" aria-hidden="true">
            <div class="ojo-case-blur"></div>
            <div class="ojo-case-grid"></div>
          </div>

          <div class="ojo-case-thumb">
            <div class="ojo-thumb-art" id="ojoThumbArt">
              <span class="ojo-thumb-num" id="ojoThumbNum">01</span>
            </div>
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

      <!-- Gaveta Lateral do Menu + Controlador de Debug Óptico & Ripple -->
      <div class="ojo-drawer" id="ojoDrawer">
        <div class="ojo-drawer-inner">
          <span class="ojo-drawer-kicker">INDEX · CHAPTERS</span>
          <nav class="ojo-drawer-nav" id="ojoDrawerNav"></nav>

          <div class="ojo-drawer-tools">
            <span class="ojo-drawer-kicker">CURSOR RIPPLE · DEBUG</span>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Área de Efeito</span>
                <strong id="valRippleRadius">${OPTICAL_CONFIG.rippleRadiusPx}px</strong>
              </div>
              <input type="range" id="rngRippleRadius" min="20" max="200" step="2" value="${OPTICAL_CONFIG.rippleRadiusPx}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Qtd. de Distorção</span>
                <strong id="valRippleStrength">${OPTICAL_CONFIG.rippleStrength.toFixed(2)}</strong>
              </div>
              <input type="range" id="rngRippleStrength" min="0" max="1.5" step="0.02" value="${OPTICAL_CONFIG.rippleStrength}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Reverberação</span>
                <strong id="valRippleReverb">${OPTICAL_CONFIG.rippleReverb.toFixed(2)}</strong>
              </div>
              <input type="range" id="rngRippleReverb" min="0" max="0.98" step="0.02" value="${OPTICAL_CONFIG.rippleReverb}" />
            </label>

            <span class="ojo-drawer-kicker" style="margin-top:16px;">WARP & RELEASE · TRANSITION</span>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Duração</span>
                <strong id="valTransDuration">${OPTICAL_CONFIG.durationMs}ms</strong>
              </div>
              <input type="range" id="rngTransDuration" min="320" max="950" step="10" value="${OPTICAL_CONFIG.durationMs}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Intensidade Warp</span>
                <strong id="valWarpInt">${OPTICAL_CONFIG.warpIntensity.toFixed(2)}</strong>
              </div>
              <input type="range" id="rngWarpInt" min="0" max="1.4" step="0.02" value="${OPTICAL_CONFIG.warpIntensity}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Curvatura Lente</span>
                <strong id="valCurvature">${OPTICAL_CONFIG.curvature.toFixed(2)}</strong>
              </div>
              <input type="range" id="rngCurvature" min="0.2" max="2.0" step="0.05" value="${OPTICAL_CONFIG.curvature}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Zoom Óptico</span>
                <strong id="valZoomAmt">${OPTICAL_CONFIG.zoomAmount.toFixed(2)}</strong>
              </div>
              <input type="range" id="rngZoomAmt" min="0" max="0.24" step="0.01" value="${OPTICAL_CONFIG.zoomAmount}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Aberração Cromática</span>
                <strong id="valChromaAmt">${OPTICAL_CONFIG.chromaAmount.toFixed(2)}</strong>
              </div>
              <input type="range" id="rngChromaAmt" min="0" max="1.5" step="0.02" value="${OPTICAL_CONFIG.chromaAmount}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Profundidade Texto Z</span>
                <strong id="valTextDepthZ">${OPTICAL_CONFIG.textDepthZ}px</strong>
              </div>
              <input type="range" id="rngTextDepthZ" min="0" max="300" step="5" value="${OPTICAL_CONFIG.textDepthZ}" />
            </label>

            <button type="button" class="ojo-drawer-tool-btn" id="btnTestWarpNow" style="margin-top:6px;">
              Testar Transição Agora ↻
            </button>

            <span class="ojo-drawer-kicker" style="margin-top:16px;">SYSTEM & LAYOUT TOOLS</span>
            <select id="uiCameraSelect" style="display:none"></select>
            <button type="button" class="ojo-drawer-tool-btn ${OPTICAL_CONFIG.fallbackFadeOnly ? 'is-active' : ''}" id="btnToggleFallback">
              Fallback Fade Simples: ${OPTICAL_CONFIG.fallbackFadeOnly ? 'Ativo' : 'Off'}
            </button>
            <button type="button" class="ojo-drawer-tool-btn" id="btnToggleGrid80">
              Grid Guia (80u): Oculta [G]
            </button>
            <button type="button" class="ojo-drawer-tool-btn" id="btnToggleLegacyHud">
              HUD Técnico Interno: Oculto
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  const shell = document.getElementById('ojoUiShell');
  const cursorDot = document.getElementById('ojoCursorDot');
  const devGridEl = document.getElementById('ojoDevGrid');
  const btnGrid80 = document.getElementById('btnToggleGrid80');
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

  const thumbArtEl = document.getElementById('ojoThumbArt');
  const thumbNumEl = document.getElementById('ojoThumbNum');
  const caseTitleEl = document.getElementById('ojoCaseTitle');
  const caseBodyEl = document.getElementById('ojoCaseBody');
  const caseCtaLabel = document.getElementById('ojoCaseCtaLabel');
  const caseBtn = document.getElementById('ojoCaseBtn');

  const drawer = document.getElementById('ojoDrawer');
  const drawerNav = document.getElementById('ojoDrawerNav');

  let currentChapter = UI_CHAPTERS[0];
  let logoColorTimer = null;
  let textTimeline = null;

  // Popula Menu Lateral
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

  // Navegador Curvo à direita
  mountCurvedScrollbar({
    host: shell,
    chapters: UI_CHAPTERS,
    eventBus,
    onSelectIndex: (index) => eventBus.emit('ui:navigate', { index }),
  });

  // Bindings dos Sliders de Debug (Ripple + Warp & Release)
  function bindSlider(inputId, labelId, key, formatFn) {
    const inp = document.getElementById(inputId);
    const lbl = document.getElementById(labelId);
    if (!inp || !lbl) return;
    inp.addEventListener('input', () => {
      const v = Number(inp.value);
      OPTICAL_CONFIG[key] = v;
      lbl.textContent = formatFn(v);
    });
  }

  bindSlider('rngRippleRadius',   'valRippleRadius',   'rippleRadiusPx', (v) => `${v}px`);
  bindSlider('rngRippleStrength', 'valRippleStrength', 'rippleStrength', (v) => v.toFixed(2));
  bindSlider('rngRippleReverb',   'valRippleReverb',   'rippleReverb',   (v) => v.toFixed(2));
  bindSlider('rngTransDuration',  'valTransDuration',  'durationMs',     (v) => `${v}ms`);
  bindSlider('rngWarpInt',        'valWarpInt',        'warpIntensity',  (v) => v.toFixed(2));
  bindSlider('rngCurvature',      'valCurvature',      'curvature',      (v) => v.toFixed(2));
  bindSlider('rngZoomAmt',        'valZoomAmt',        'zoomAmount',     (v) => v.toFixed(2));
  bindSlider('rngChromaAmt',      'valChromaAmt',      'chromaAmount',   (v) => v.toFixed(2));
  bindSlider('rngTextDepthZ',     'valTextDepthZ',     'textDepthZ',     (v) => `${v}px`);

  document.getElementById('btnTestWarpNow').addEventListener('click', () => {
    eventBus.emit('ui:testTransition');
  });

  document.getElementById('btnToggleFallback').addEventListener('click', (e) => {
    OPTICAL_CONFIG.fallbackFadeOnly = !OPTICAL_CONFIG.fallbackFadeOnly;
    e.currentTarget.classList.toggle('is-active', OPTICAL_CONFIG.fallbackFadeOnly);
    e.currentTarget.textContent = `Fallback Fade Simples: ${OPTICAL_CONFIG.fallbackFadeOnly ? 'Ativo' : 'Off'}`;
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

  function toggleDebugGrid() {
    const visible = devGridEl.classList.toggle('visible');
    btnGrid80.classList.toggle('is-active', visible);
    btnGrid80.textContent = visible ? 'Grid Guia (80u): Visível [G]' : 'Grid Guia (80u): Oculta [G]';
  }

  ctaBtn.addEventListener('click', () => executeAction(currentChapter.ctaAction));
  caseBtn.addEventListener('click', () => {
    const nextIdx = currentChapter.index === UI_CHAPTERS.length - 1 ? 0 : currentChapter.index + 1;
    eventBus.emit('ui:navigate', { index: nextIdx });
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

  btnGrid80.addEventListener('click', toggleDebugGrid);

  window.addEventListener('keydown', (e) => {
    if ((e.key === 'g' || e.key === 'G') && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
      toggleDebugGrid();
    }
  });

  document.getElementById('btnToggleLegacyHud').addEventListener('click', (e) => {
    const active = document.body.classList.toggle('show-legacy-hud');
    e.currentTarget.classList.toggle('is-active', active);
    e.currentTarget.textContent = active ? 'HUD Técnico Interno: Visível' : 'HUD Técnico Interno: Oculto';
  });

  function populateChapterDOM(ch) {
    currentChapter = ch;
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

    thumbNumEl.textContent = ch.num;
    if (ch.thumbImage) {
      thumbArtEl.style.backgroundImage = `url('${ch.thumbImage}')`;
      thumbNumEl.style.display = 'none';
    } else {
      thumbArtEl.style.backgroundImage = '';
      thumbNumEl.style.display = 'block';
    }

    caseTitleEl.textContent = ch.caseTitle;
    caseBodyEl.textContent = ch.caseBody;
    caseCtaLabel.textContent = ch.caseCta;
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
    const tSwap = durSec * 0.39; // Saída conclui ligeiramente antes do pico de 40%
    const entryDur = durSec * 0.78; // Entrada estabiliza pouco depois da cena visual

    textTimeline = gsap.timeline();

    // 1. SAÍDA: Avança em +Z em direção ao observador e dissolve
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

    // 2. TROCA NO PICO E ENTRADA A PARTIR DE PROFUNDIDADE MAIOR (-Z -> 0)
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
      e.target.closest('button, a, select, input, .ojo-scrollbar-svg') ||
      document.body.style.cursor === 'grab' ||
      document.body.style.cursor === 'grabbing'
    );
    cursorDot.classList.toggle('is-hovering', isInteractive);

    const nx = (e.clientX / window.innerWidth - 0.5) * 14;
    const ny = (e.clientY / window.innerHeight - 0.5) * 14;
    ringsEl.style.transform = `translate3d(calc(-50% + ${nx.toFixed(1)}px), calc(-50% + ${ny.toFixed(1)}px), 0) scale(var(--ring-scale, 1))`;
  }, { passive: true });

  function animateCursorDot() {
    requestAnimationFrame(animateCursorDot);
    dotX += (curX - dotX) * 0.42;
    dotY += (curY - dotY) * 0.42;
    cursorDot.style.transform = `translate3d(${dotX.toFixed(1)}px, ${dotY.toFixed(1)}px, 0) translate(-50%, -50%)`;
  }
  animateCursorDot();

  populateChapterDOM(UI_CHAPTERS[0]);
}
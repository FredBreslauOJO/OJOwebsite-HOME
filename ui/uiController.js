import { UI_CHAPTERS } from './uiConfig.js';
import { mountCurvedScrollbar } from './curvedScrollbar.js';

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
      <!-- Overlay de Debug da Grid de 80 Colunas -->
      <div class="ojo-dev-grid" id="ojoDevGrid"></div>

      <!-- Anéis Concêntricos Centrais (24u externo / 16u interno) -->
      <div class="ojo-rings-wrap" id="ojoRings">
        <div class="ojo-ring ojo-ring-outer"></div>
        <div class="ojo-ring ojo-ring-inner"></div>
      </div>

      <!-- Topo: Logo OJO (38u..42u, 1u..3u) + Menu Hambúrguer (77u..79u, 1u..3u) -->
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

      <!-- Bloco Editorial Principal à Esquerda (Coluna 4u, Linha 9u) -->
      <section class="ojo-editorial" id="ojoEditorial">
        <div class="ojo-eyebrow">
          <span class="ojo-eyebrow-line"></span>
          <span id="ojoEyebrowText">EXPERIENCE 01</span>
        </div>

        <h1 class="ojo-title" id="ojoTitle">A HYPER BODY</h1>
        <p class="ojo-body" id="ojoBody"></p>

        <div class="ojo-live-metric" id="ojoLiveMetric" style="display:none"></div>

        <div class="ojo-cta-group">
          <button type="button" class="ojo-circle-cta" id="ojoPrimaryCta">
            <span class="ojo-circle-icon">${HARPOON_ARROW_SVG}</span>
            <span class="ojo-cta-label" id="ojoCtaLabel">START THE JOURNEY</span>
          </button>
        </div>

        <div class="ojo-sub-actions" id="ojoSubActions"></div>
      </section>

      <!-- Card Inferior Esquerdo (Coluna 4u, Linhas [R-10 .. R-2] = 8u exatos) -->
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

      <!-- Gaveta Lateral do Menu (com botões de Debug sempre visíveis em contraste claro) -->
      <div class="ojo-drawer" id="ojoDrawer">
        <div class="ojo-drawer-inner">
          <span class="ojo-drawer-kicker">INDEX · CHAPTERS</span>
          <nav class="ojo-drawer-nav" id="ojoDrawerNav"></nav>

          <div class="ojo-drawer-tools">
            <span class="ojo-drawer-kicker">SYSTEM & LAYOUT TOOLS</span>
            <select id="uiCameraSelect" style="display:none"></select>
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
  const devGridEl = document.getElementById('ojoDevGrid');
  const btnGrid80 = document.getElementById('btnToggleGrid80');
  const ringsEl = document.getElementById('ojoRings');
  const logoBtn = document.getElementById('ojoLogoBtn');
  const editorialEl = document.getElementById('ojoEditorial');
  const eyebrowEl = document.getElementById('ojoEyebrowText');
  const titleEl = document.getElementById('ojoTitle');
  const bodyEl = document.getElementById('ojoBody');
  const metricEl = document.getElementById('ojoLiveMetric');
  const ctaBtn = document.getElementById('ojoPrimaryCta');
  const ctaLabel = document.getElementById('ojoCtaLabel');
  const subActionsEl = document.getElementById('ojoSubActions');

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

  mountCurvedScrollbar({
    host: shell,
    chapters: UI_CHAPTERS,
    onSelectIndex: (index) => eventBus.emit('ui:navigate', { index }),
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

  // Atalho rápido na tecla 'G' para ligar/desligar a grade de debug a qualquer hora
  window.addEventListener('keydown', (e) => {
    if (e.key === 'g' || e.key === 'G') {
      if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
        toggleDebugGrid();
      }
    }
  });

  document.getElementById('btnToggleLegacyHud').addEventListener('click', (e) => {
    const active = document.body.classList.toggle('show-legacy-hud');
    e.currentTarget.classList.toggle('is-active', active);
    e.currentTarget.textContent = active ? 'HUD Técnico Interno: Visível' : 'HUD Técnico Interno: Oculto';
  });

  function applyChapterUI(index) {
    const ch = UI_CHAPTERS[index] || UI_CHAPTERS[0];
    currentChapter = ch;

    shell.dataset.theme = ch.theme || 'dark';
    shell.classList.toggle('is-footer-view', Boolean(ch.hideEditorialHud));
    editorialEl.classList.add('is-transitioning');

    setTimeout(() => {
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
      editorialEl.classList.remove('is-transitioning');
    }, 170);
  }

  eventBus.on('stage:active', ({ index }) => applyChapterUI(index));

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

  window.addEventListener('pointermove', (e) => {
    const nx = (e.clientX / window.innerWidth - 0.5) * 14;
    const ny = (e.clientY / window.innerHeight - 0.5) * 14;
    ringsEl.style.transform = `translate3d(calc(-50% + ${nx.toFixed(1)}px), calc(-50% + ${ny.toFixed(1)}px), 0) scale(var(--ring-scale, 1))`;
  });

  applyChapterUI(0);
}
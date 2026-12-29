import { mountStage } from '../core/studioStage.js';
import * as THREE from 'three';
import { UI_FOOTER_CONFIG } from '../ui/uiConfig.js';
import { i18n } from '../i18n/index.js';

export function createFooterExperience({ container, telemetry, eventBus, router }) {
  if (!document.getElementById('ojoFt4ColStyle')) {
    const st = document.createElement('style');
    st.id = 'ojoFt4ColStyle';
    st.textContent = `
      #sec-footer .ojo-footer-wrap { overflow-y: auto; }
      #sec-footer .ojo-footer-wrap > * { flex-shrink: 0; }
      #sec-footer .ojo-ft-work {
        display: grid;
        justify-items: start;
        gap: 18px;
        max-width: 30ch;
      }
      #sec-footer .ojo-ft-work .ojo-ft-headline {
        margin: 0;
        line-height: 1.06;
        text-wrap: balance;
      }
      @media (max-width: 860px) {
        #sec-footer .ojo-ft-top { flex-direction: column; gap: 32px; }
      }
      @media (min-width: 861px) {
        .ojo-ft-grid.ojo-ft-grid--4col {
          grid-template-columns: repeat(4, minmax(135px, calc(13.5 * var(--u))));
        }
      }
      @media (max-width: 860px) {
        #sec-footer .ojo-footer-wrap {
          height: 100dvh;
          min-height: 0;
          touch-action: pan-y;
          overscroll-behavior: contain;
          flex-shrink: 0;
          overflow-y: auto;
          padding: 84px 20px calc(56px + env(safe-area-inset-bottom));
          gap: 28px;
        }
      }
    `;
    document.head.appendChild(st);
  }

  const uiLayer = document.createElement('div');
  uiLayer.className = 'ojo-footer-wrap';
  container.appendChild(uiLayer);

  function isPortuguese() {
    const raw = String(i18n?.lang || i18n?.locale || i18n?.current || 'pt-BR').toLowerCase();
    return raw.startsWith('pt');
  }

  function renderFooterHTML() {
    const isPt = isPortuguese();
    const rawCols = Array.isArray(UI_FOOTER_CONFIG.columns) ? UI_FOOTER_CONFIG.columns : [];
    const alreadyHasPractices = rawCols.some((col) =>
      (col.links || []).some((l) => l.route === '/experiential' || l.route === '/cgi')
    );

    const practicesCol = {
      title: isPt ? 'SERVIÇOS' : 'SERVICES',
      links: [
        { label: isPt ? 'Experiências Imersivas' : 'Immersive Experiences', route: '/experiential' },
        { label: 'Motion & CGI', route: '/cgi' },
        { label: 'Web', route: '/digital-products' },
        { label: 'Branding', route: '/branding' },
      ],
    };

    const effectiveCols = alreadyHasPractices ? rawCols : [...rawCols, practicesCol];
    const gridClass = effectiveCols.length >= 4 ? 'ojo-ft-grid ojo-ft-grid--4col' : 'ojo-ft-grid';

    const columnsHtml = effectiveCols
      .map((col) => {
        const listHtml = (col.links || [])
          .map((lnk) => {
            if (typeof lnk.navIndex === 'number') {
              return `<li><button type="button" class="ojo-ft-link" data-nav="${lnk.navIndex}">${lnk.label}</button></li>`;
            }
            if (lnk.route) {
              const label = lnk.i18nKey ? i18n.t(lnk.i18nKey) : lnk.label;
              return `<li><button type="button" class="ojo-ft-link" data-route="${lnk.route}">${label} →</button></li>`;
            }
            return `<li><a class="ojo-ft-link" href="${lnk.href}" target="_blank" rel="noopener noreferrer">${lnk.label}</a></li>`;
          })
          .concat((col.items || []).map((txt) => `<li class="ojo-ft-item">${txt}</li>`))
          .join('');

        return `
          <div class="ojo-ft-col">
            <span class="ojo-ft-col-title">${col.title}</span>
            <ul class="ojo-ft-list">${listHtml}</ul>
          </div>
        `;
      })
      .join('');

    const dna = telemetry.computeCrystalDNA();
    const sigTitle = isPt ? 'VESTÍGIO DA SESSÃO' : 'SESSION TRACE';
    const sigMeta = isPt
      ? `${dna.totalActiveSec}S REGISTRADOS · ${dna.facets} FACETAS`
      : `${dna.totalActiveSec}S RECORDED · ${dna.facets} FACETS`;
    const backCrystalLabel = isPt ? '← VER CRISTAL DE MEMÓRIA' : '← VIEW MEMORY CRYSTAL';

    uiLayer.innerHTML = `
      <div class="ojo-ft-top">
        <div class="ojo-ft-work">
          <h2 class="ojo-ft-headline">${isPt ? 'Veja o que criamos para outras marcas.' : 'See what we’ve created for other brands.'}</h2>
          <button type="button" class="ojo-pill-btn" data-route="/work">
            ${isPt ? 'Ver portfólio' : 'Explore our work'} <span aria-hidden="true">→</span>
          </button>
        </div>
        <div class="ojo-ft-cta-block">
          <span class="ojo-ft-kicker">— ${i18n.t('contact.eyebrow')}</span>
          <h2 class="ojo-ft-headline">${i18n.t('chapters.c08.body')}</h2>
          <a href="mailto:${UI_FOOTER_CONFIG.email}" class="ojo-ft-mail">
            <span class="ojo-circle-icon">↗</span>
            <span>${UI_FOOTER_CONFIG.email}</span>
          </a>
        </div>

        <div class="ojo-ft-session-badge">
          <span class="ojo-ft-col-title">${sigTitle}</span>
          <div class="ojo-ft-hash" id="ftTokenHash">#${dna.tokenCode}</div>
          <div class="ojo-ft-meta" id="ftSessionMeta">${sigMeta}</div>
          <button type="button" class="ojo-pill-btn" id="ftBackToToken">${backCrystalLabel}</button>
        </div>
      </div>

      <div class="${gridClass}">
        ${columnsHtml}
      </div>

      <div class="ojo-ft-bottom">
        <span>${UI_FOOTER_CONFIG.copyright}</span>
        <span>${i18n.t('contact.locationValue')}</span>
        <button type="button" class="ojo-circle-cta ojo-circle-cta--sm" id="ftBackToTop">
          <span class="ojo-cta-label">${i18n.t('nav.home')}</span>
          <span class="ojo-circle-icon">↑</span>
        </button>
      </div>
    `;

    uiLayer.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        eventBus.emit('ui:navigate', { index: Number(btn.dataset.nav) });
      });
    });

    uiLayer.querySelectorAll('[data-route]').forEach((btn) => {
      btn.addEventListener('click', () => {
        router?.navigate(btn.dataset.route);
      });
    });

    uiLayer.querySelector('#ftBackToToken')?.addEventListener('click', () => {
      eventBus.emit('ui:navigate', { index: 6 });
    });

    uiLayer.querySelector('#ftBackToTop')?.addEventListener('click', () => {
      router?.navigate('/');
    });
  }

  renderFooterHTML();
  i18n.onChange(renderFooterHTML);

  function refreshSessionSummary() {
    const hashEl = uiLayer.querySelector('#ftTokenHash');
    const metaEl = uiLayer.querySelector('#ftSessionMeta');
    if (!hashEl || !metaEl) return;
    const isPt = isPortuguese();
    const dna = telemetry.computeCrystalDNA();
    hashEl.textContent = `#${dna.tokenCode}`;
    metaEl.textContent = isPt
      ? `${dna.totalActiveSec}S REGISTRADOS · ${dna.facets} FACETAS`
      : `${dna.totalActiveSec}S RECORDED · ${dna.facets} FACETS`;
  }
  telemetry.onChange(refreshSessionSummary);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const releaseStage = mountStage(scene, camera, 'footer');
  camera.position.set(0, 1.8, 7.5);
  camera.lookAt(0, -0.4, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:1;';
  container.appendChild(renderer.domElement);

  const ptr = { x: 0, y: 0 };
  container.addEventListener('pointermove', (e) => {
    const r = container.getBoundingClientRect();
    ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    ptr.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  });

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const isPortrait = h > w;
    camera.aspect = w / h;
    camera.fov = isPortrait ? 48 : 40;
    camera.position.set(0, 1.8, isPortrait ? 9.2 : 7.5);
    camera.lookAt(0, -0.4, 0);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  let running = false;

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    camera.position.x += (ptr.x * 0.45 - camera.position.x) * 0.04;
    camera.lookAt(0, -0.4, 0);
    renderer.render(scene, camera);
  }

  return {
    resume() {
      refreshSessionSummary();
      if (!running) {
        running = true;
        resize();
        loop();
      }
    },
    destroy() { running = false; releaseStage(); window.removeEventListener('resize', resize); },
    pause() {
      running = false;
    },
  };
}

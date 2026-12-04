import { gsap } from 'gsap';
import { UI_CHAPTERS, resolveLocalizedChapter } from './uiConfig.js';
import { mountCurvedScrollbar } from './curvedScrollbar.js';
import { UI_DYNAMICS } from './debugPanel.js';
import { initUIAudio, playSliderHoverSound } from './uiAudio.js';
import { OPTICAL_CONFIG } from '../core/opticalPostFX.js';
import { HARPOON_ARROW_SVG } from '../design-system/components.js';
import { syncMasterGridVars } from '../design-system/tokens.js';

export function initUI({ eventBus, i18n }) {
  syncMasterGridVars();

  const root = document.getElementById('ui-root');
  if (!root) return;

  root.innerHTML = `
    <div class="ojo-ui" id="ojoUiShell" data-theme="light">
      <div class="ojo-dev-grid" id="ojoDevGrid"></div>

      <div class="ojo-z-stage" id="ojoZStage">
        <div class="ojo-rings-wrap" id="ojoRings">
          <div class="ojo-ring ojo-ring-outer"></div>
          <div class="ojo-ring ojo-ring-inner"></div>
        </div>

        <section class="ojo-editorial" id="ojoEditorial">
          <div class="ojo-eyebrow ojo-z-item">
            <span class="ojo-eyebrow-line"></span>
            <span id="ojoEyebrowText"></span>
          </div>

          <h1 class="ojo-title ojo-z-item" id="ojoTitle"></h1>
          <p class="ojo-body ojo-z-item" id="ojoBody"></p>

          <div class="ojo-live-metric ojo-z-item" id="ojoLiveMetric" style="display:none"></div>

          <div class="ojo-cta-group ojo-z-item">
            <button type="button" class="ojo-circle-cta" id="ojoPrimaryCta">
              <span class="ojo-circle-icon">${HARPOON_ARROW_SVG}</span>
              <span class="ojo-cta-label" id="ojoCtaLabel"></span>
            </button>
          </div>

          <div class="ojo-sub-actions ojo-z-item" id="ojoSubActions"></div>
        </section>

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
              <h3 class="ojo-case-title" id="ojoCaseTitle"></h3>
              <p class="ojo-case-body" id="ojoCaseBody"></p>
            </div>

            <div class="ojo-case-footer">
              <button type="button" class="ojo-circle-cta ojo-circle-cta--case" id="ojoCaseBtn">
                <span class="ojo-circle-icon">${HARPOON_ARROW_SVG}</span>
                <span class="ojo-cta-label" id="ojoCaseCtaLabel"></span>
              </button>
              <div class="ojo-case-bar"></div>
            </div>
          </div>
        </aside>
      </div>

      <!-- Aviso Elegante + Botão Direto no Rodapé da Cena 01 ao tentar rolar -->
      <div class="ojo-scroll-guide" id="ojoScrollGuide" role="status" aria-live="polite" aria-hidden="true">
        <span class="ojo-scroll-guide__dot" aria-hidden="true"></span>
        <span class="ojo-scroll-guide__text" id="ojoScrollGuideText"></span>
        <button type="button" class="ojo-scroll-guide__btn" id="ojoScrollGuideBtn">
          <span id="ojoScrollGuideBtnLabel"></span>
          <span class="ojo-scroll-guide__arrow">${HARPOON_ARROW_SVG}</span>
        </button>
      </div>
    </div>
  `;

  const shell = document.getElementById('ojoUiShell');
  const ringsEl = document.getElementById('ojoRings');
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

  const scrollGuideEl = document.getElementById('ojoScrollGuide');
  const scrollGuideTextEl = document.getElementById('ojoScrollGuideText');
  const scrollGuideBtn = document.getElementById('ojoScrollGuideBtn');
  const scrollGuideBtnLabel = document.getElementById('ojoScrollGuideBtnLabel');

  let activeChapterIndex = 0;
  let currentChapter = resolveLocalizedChapter(UI_CHAPTERS[0]);
  let textTimeline = null;
  let loadedVideoSrc = '';

  let scrollGuideTimer = null;
  let scrollGuideNudgeTimer = null;
  let scrollGuideHovered = false;

  initUIAudio({ eventBus });

  function syncScrollGuideCopy() {
    scrollGuideTextEl.textContent = i18n.t('chapters.c01.scrollHint');
    scrollGuideBtnLabel.textContent = i18n.t('chapters.c01.scrollCta');
  }
  syncScrollGuideCopy();

  function hideChapter01ScrollGuide() {
    clearTimeout(scrollGuideTimer);
    scrollGuideEl.classList.remove('is-visible');
    scrollGuideEl.setAttribute('aria-hidden', 'true');
  }

  function scheduleScrollGuideAutoHide(delayMs = 6200) {
    clearTimeout(scrollGuideTimer);
    if (scrollGuideHovered) return;
    scrollGuideTimer = setTimeout(() => {
      hideChapter01ScrollGuide();
    }, delayMs);
  }

  function showChapter01ScrollGuide() {
    if (activeChapterIndex !== 0) return;
    if (!document.body.classList.contains('is-experience-route')) return;
    if (document.body.classList.contains('ojo-debug-open')) return;
    if (document.body.classList.contains('is-route-transitioning')) return;

    const alreadyVisible = scrollGuideEl.classList.contains('is-visible');
    scrollGuideEl.classList.add('is-visible');
    scrollGuideEl.setAttribute('aria-hidden', 'false');

    if (alreadyVisible) {
      scrollGuideBtn.classList.remove('is-nudged');
      void scrollGuideBtn.offsetWidth;
      scrollGuideBtn.classList.add('is-nudged');
      clearTimeout(scrollGuideNudgeTimer);
      scrollGuideNudgeTimer = setTimeout(() => scrollGuideBtn.classList.remove('is-nudged'), 360);
    }

    scheduleScrollGuideAutoHide(6200);
  }

  scrollGuideEl.addEventListener('pointerenter', () => {
    scrollGuideHovered = true;
    clearTimeout(scrollGuideTimer);
  });

  scrollGuideEl.addEventListener('pointerleave', () => {
    scrollGuideHovered = false;
    if (scrollGuideEl.classList.contains('is-visible')) {
      scheduleScrollGuideAutoHide(2600);
    }
  });

  scrollGuideBtn.addEventListener('pointerenter', () => playSliderHoverSound());
  scrollGuideBtn.addEventListener('click', () => {
    hideChapter01ScrollGuide();
    executeAction(currentChapter.ctaAction);
  });

  // Detecta tentativa de rolagem (wheel ou swipe touch) no Capítulo 01
  eventBus.on('stage:wheel', ({ index, deltaY }) => {
    if (index === 0 && Math.abs(deltaY) > 3) {
      showChapter01ScrollGuide();
    }
  });

  let touchStartY = null;
  window.addEventListener(
    'touchstart',
    (e) => {
      if (activeChapterIndex === 0 && document.body.classList.contains('is-experience-route')) {
        touchStartY = e.touches?.[0]?.clientY ?? null;
      }
    },
    { passive: true }
  );
  window.addEventListener(
    'touchmove',
    (e) => {
      if (touchStartY === null || activeChapterIndex !== 0) return;
      const dy = Math.abs((e.touches?.[0]?.clientY ?? touchStartY) - touchStartY);
      if (dy > 18) {
        touchStartY = null;
        showChapter01ScrollGuide();
      }
    },
    { passive: true }
  );

  thumbVideoEl.muted = true;
  thumbVideoEl.defaultMuted = true;
  thumbVideoEl.playsInline = true;

  thumbVideoEl.addEventListener('loadeddata', () => {
    if (loadedVideoSrc) caseThumbEl.classList.add('has-video');
  });

  thumbVideoEl.addEventListener('error', () => {
    caseThumbEl.classList.remove('has-video');
  });

  document.addEventListener('visibilitychange', () => {
    if (
      !document.hidden &&
      loadedVideoSrc &&
      !currentChapter.hideEditorialHud &&
      document.body.classList.contains('is-experience-route')
    ) {
      thumbVideoEl.play().catch(() => {});
    }
  });

  mountCurvedScrollbar({
    host: shell,
    chapters: UI_CHAPTERS,
    eventBus,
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

  function openFeaturedCase() {
    const fc = currentChapter.featuredCase;
    if (!fc) return;
    hideChapter01ScrollGuide();
    eventBus.emit('case:open', {
      chapterIndex: currentChapter.index,
      chapterId: currentChapter.id,
      chapterNum: currentChapter.num,
      caseData: fc,
    });
  }

  ctaBtn.addEventListener('click', () => {
    hideChapter01ScrollGuide();
    executeAction(currentChapter.ctaAction);
  });
  caseBtn.addEventListener('click', openFeaturedCase);
  caseThumbEl.addEventListener('click', openFeaturedCase);
  caseThumbEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openFeaturedCase();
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

  function populateChapterDOM(index) {
    activeChapterIndex = index;
    if (index !== 0) hideChapter01ScrollGuide();

    const rawCh = UI_CHAPTERS[index] || UI_CHAPTERS[0];
    const ch = resolveLocalizedChapter(rawCh);
    currentChapter = ch;

    const theme = ch.theme || 'dark';
    shell.dataset.theme = theme;
    shell.classList.toggle('is-footer-view', Boolean(ch.hideEditorialHud));

    if (document.body.classList.contains('is-experience-route')) {
      document.body.dataset.cursorTheme = theme;
      eventBus.emit('topbar:theme', { theme });
    }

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
      caseCtaLabel.textContent = fc.cta;
      updateCaseMedia(fc, ch.num);
    } else {
      thumbVideoEl.pause();
    }

    ringsEl.style.setProperty('--ring-scale', String(ch.ringScale || 1));
  }

  i18n.onChange(() => {
    populateChapterDOM(activeChapterIndex);
    syncScrollGuideCopy();
    i18n.translateDOM(root);
  });

  eventBus.on('stage:active', ({ index }) => {
    if (typeof index === 'number') {
      if (index !== 0) hideChapter01ScrollGuide();
      if (document.body.classList.contains('is-experience-route')) {
        const theme = UI_CHAPTERS[index]?.theme || 'dark';
        document.body.dataset.cursorTheme = theme;
        eventBus.emit('topbar:theme', { theme });
        if (loadedVideoSrc && !currentChapter.hideEditorialHud) {
          thumbVideoEl.play().catch(() => {});
        }
      }
    }
  });

  eventBus.on('transition:start', ({ from, to, durationMs, fallback }) => {
    hideChapter01ScrollGuide();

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
      textTimeline.to(caseCardEl, { z: zDist * 0.62, opacity: 0, duration: tSwap, ease: 'power2.in' }, 0.02);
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

    textTimeline.call(
      () => {
        populateChapterDOM(toCh.index);
        if (!toCh.hideEditorialHud) {
          gsap.set(zTextItems, { z: -zDist, opacity: 0, filter: fallback ? 'blur(0px)' : 'blur(4.5px)' });
          gsap.set(caseCardEl, { z: -zDist * 0.85, opacity: 0 });
        } else if (footerWrap) {
          gsap.set(footerWrap, { z: -zDist * 0.85, opacity: 0, filter: fallback ? 'blur(0px)' : 'blur(4px)' });
        }
      },
      null,
      tSwap
    );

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
      textTimeline.to(caseCardEl, { z: 0, opacity: 1, duration: entryDur, ease: 'expo.out' }, tSwap + 0.05);
    } else if (footerWrap) {
      textTimeline.to(
        footerWrap,
        { z: 0, opacity: 1, filter: 'blur(0px)', duration: entryDur, ease: 'expo.out', clearProps: 'filter' },
        tSwap + 0.02
      );
    }
  });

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

  window.addEventListener(
    'pointermove',
    (e) => {
      if (!document.body.classList.contains('is-experience-route')) return;
      const pAmt = UI_DYNAMICS.ringParallaxAmount;
      const nx = (e.clientX / window.innerWidth - 0.5) * pAmt;
      const ny = (e.clientY / window.innerHeight - 0.5) * pAmt;
      ringsEl.style.transform = `translate3d(calc(-50% + ${nx.toFixed(1)}px), calc(-50% + ${ny.toFixed(1)}px), 0) scale(var(--ring-scale, 1))`;
    },
    { passive: true }
  );

  populateChapterDOM(0);
}
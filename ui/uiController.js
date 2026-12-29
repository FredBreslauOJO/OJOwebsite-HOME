import { createCameraPicker } from './cameraControls.js';
import { gsap } from 'gsap';
import { UI_CHAPTERS, resolveLocalizedChapter } from './uiConfig.js';
import { mountCurvedScrollbar } from './curvedScrollbar.js';
import { mountInterludeGuide } from './interludeGuides.js';
import { UI_DYNAMICS } from './uiDynamics.js';
import { initUIAudio, playSliderHoverSound, playSliderClickSound } from './uiAudio.js';
import { HARPOON_ARROW_SVG } from '../design-system/components.js';
import { syncMasterGridVars } from '../design-system/tokens.js';

export function initUI({ eventBus, i18n }) {
  syncMasterGridVars();

  const root = document.getElementById('ui-root');
  if (!root) return;

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  root.innerHTML = `
    <div class="ojo-ui" id="ojoUiShell" data-theme="light">
      <nav class="mobile-act" id="mobileAct"></nav>
      <div id="ojoInterlude" hidden aria-labelledby="ojoTitle" role="region">
        <section class="ojo-editorial" id="ojoEditorial">
          <div class="ojo-eyebrow">
            <span class="ojo-eyebrow-line"></span>
            <span id="ojoEyebrowText"></span>
          </div>

          <h1 class="ojo-title" id="ojoTitle"></h1>
          <p class="ojo-body" id="ojoBody"></p>
          <p class="ojo-concept" id="ojoReflectionQuestion"></p>

          <div class="interlude-guide" id="ojoInterludeGuide" hidden aria-hidden="true"></div>

          <div class="interlude-choices">
            <button type="button" class="ojo-pill-btn" id="ojoEnable"></button>
            <button type="button" class="ojo-pill-btn" id="ojoEnter"></button>
          </div>
        </section>
      </div>
      <div class="ojo-z-stage" id="ojoZStage">
        <div class="ojo-rings-wrap" id="ojoRings">
          <div class="ojo-ring ojo-ring-outer"></div>
          <div class="ojo-ring ojo-ring-inner"></div>
        </div>

        <section class="ojo-actions" id="ojoActions">
          <div class="ojo-cta-group ojo-z-item">
            <button type="button" class="ojo-circle-cta" id="ojoPrimaryCta">
              <span class="ojo-circle-icon">${HARPOON_ARROW_SVG}</span>
              <span class="ojo-cta-label" id="ojoCtaLabel"></span>
            </button>
          </div>

          <div class="ojo-sub-actions ojo-z-item" id="ojoSubActions"></div>
        </section>

        <div class="aug-hud-wrap" id="ojoLiveMetric" hidden>
          <div class="metric-stack ojo-z-item">
            <div class="aug-hint-caption" hidden></div>
            <div class="aug-hud-bar">
              <span class="aug-stage-btn is-active"></span>
              <span class="aug-sep" aria-hidden="true"></span>
              <div class="aug-progress-box">
                <div class="aug-progress-track"><div class="aug-progress-fill"></div></div>
                <span class="aug-progress-pct"></span>
              </div>
            </div>
          </div>
        </div>

        <aside class="ojo-case-card" id="ojoCaseCard">
          <div class="ojo-case-backdrop" aria-hidden="true">
            <div class="ojo-case-blur"></div>
            <div class="ojo-case-grid"></div>
          </div>

          <div class="ojo-case-thumb" id="ojoCaseThumb" role="button" tabindex="0">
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
              <h2 class="ojo-case-title" id="ojoCaseTitle"></h2>
              <p class="ojo-case-body" id="ojoCaseBody"></p>
              <ul class="ojo-case-tags" id="ojoCaseTags"></ul>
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

        <div class="ojo-stall-hint" id="ojoStallHint" aria-live="polite" hidden>
          <span class="ojo-stall-hint__text" id="ojoStallHintText"></span>
          <span class="ojo-stall-hint__line" aria-hidden="true"></span>
        </div>

        <button type="button" class="ojo-skip-chapter" id="ojoSkipBtn" hidden>
          <span class="ojo-skip-chapter__label"></span>
          <span class="ojo-skip-chapter__arrow" aria-hidden="true">→</span>
        </button>
      </div>

    </div>
  `;

  const shell = document.getElementById('ojoUiShell');
  const ringsEl = document.getElementById('ojoRings');
  const eyebrowEl = document.getElementById('ojoEyebrowText');
  const titleEl = document.getElementById('ojoTitle');
  const bodyEl = document.getElementById('ojoBody');
  const reflectionEl = document.getElementById('ojoReflectionQuestion');
  const metricEl = document.getElementById('ojoLiveMetric');
  const metricLabel = metricEl.querySelector('.aug-stage-btn');
  const metricCaption = metricEl.querySelector('.aug-hint-caption');
  const metricTrack = metricEl.querySelector('.aug-progress-track');
  const metricFill = metricEl.querySelector('.aug-progress-fill');
  const metricValue = metricEl.querySelector('.aug-progress-pct');
  const ctaBtn = document.getElementById('ojoPrimaryCta');
  const cameraPicker = createCameraPicker();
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
  const caseTagsEl = document.getElementById('ojoCaseTags');
  const caseCtaLabel = document.getElementById('ojoCaseCtaLabel');
  const caseBtn = document.getElementById('ojoCaseBtn');
  const stallHintEl = document.getElementById('ojoStallHint');
  const stallHintTextEl = document.getElementById('ojoStallHintText');
  const skipBtn = document.getElementById('ojoSkipBtn');
  const skipLabelEl = skipBtn.querySelector('.ojo-skip-chapter__label');

  let activeChapterIndex = 0;
  let currentChapter = resolveLocalizedChapter(UI_CHAPTERS[0]);
  let textTimeline = null;
  let loadedVideoSrc = '';
  const compact = window.matchMedia('(max-width: 860px), (max-width: 1024px) and (max-height: 540px)');
  compact.addEventListener('change', () => {
    if (currentChapter.id === 'token') populateChapterDOM(activeChapterIndex);
    if (compact.matches || (!entry && document.body.classList.contains('is-experience-route'))) {
      updateCaseMedia(currentChapter.featuredCase, currentChapter.num);
    }
  });

  // Estado específico do Ato 4 (Devir): 'idle' -> 'following' -> 'released'

  const interlude = document.getElementById('ojoInterlude');
  const interludeGuide = document.getElementById('ojoInterludeGuide');
  const enable = document.getElementById('ojoEnable');
  const enter = document.getElementById('ojoEnter');
  const stageUI = document.getElementById('ojoZStage');
  let entry = null;
  let advanceTimer;

  function setCopy(ch) {
    eyebrowEl.textContent = ch.eyebrow;
    titleEl.textContent = ch.title;
    bodyEl.textContent = ch.body;
    reflectionEl.textContent = ch.concept;
  }

  function renderEntry() {
    const ch = resolveLocalizedChapter(UI_CHAPTERS[entry.index]);
    const pt = String(i18n.lang || i18n.locale || 'pt').startsWith('pt');
    const camera = ['face', 'hand', 'marionette'].includes(ch.id) && !entry.cameraActive;
    if (compact.matches) {
      const touchCopy = {
        hero: pt ? ['Deslize para cima para se aproximar.', 'Deslize para cima'] : ['Swipe up to move closer.', 'Swipe up'],
        concept: pt ? ['Deslize o dedo devagar sobre a pele e escute o que nasce.', 'Toque na pele'] : ['Glide your finger over her skin and listen to what grows.', 'Touch the skin'],
        face: pt ? ['Mova a cabeça com a câmera ou deslize o dedo em várias direções.', 'Vire ou deslize'] : ['Move your head on camera or swipe in different directions.', 'Turn or swipe'],
        hand: pt ? ['Use a pinça com a câmera ou arraste as peças até os pódios com o dedo.', 'Faça a pinça ou arraste'] : ['Pinch on camera or drag each piece to its podium with your finger.', 'Pinch or drag'],
        marionette: pt ? ['Faça a pinça com a câmera ou arraste um ponto de luz com o dedo.', 'Pinça ou arraste'] : ['Pinch on camera or drag a point of light with your finger.', 'Pinch or drag'],
        archive: [ch.body, pt ? 'Arraste e toque' : 'Drag and tap'],
        token: [ch.body, pt ? 'Arraste para girar' : 'Drag to rotate'],
      }[ch.id];
      if (touchCopy) {
        ch.body = touchCopy[0];
        if (ch.id === 'marionette') ch.guides = ch.guides.slice(0, 1);
        if (ch.guides[0]) ch.guides[0].label = touchCopy[1];
      }
    }
    interlude.classList.toggle('camera-first', ch.id === 'face' && camera);
    if (ch.id === 'face' && camera) {
      ch.body = pt ? 'Ative a câmera e mova a cabeça.' : 'Turn on your camera and move your head.';
    }
    setCopy(ch);
    interludeGuide.innerHTML = '';
    const guides = ch.guides || [];
    interludeGuide.classList.toggle('interlude-guide--dual', guides.length > 1);
    let mountedCount = 0;
    guides.forEach((g) => {
      const item = document.createElement('div');
      item.className = 'interlude-guide__item';
      const iconEl = document.createElement('div');
      iconEl.className = 'interlude-guide__icon';
      if (!mountInterludeGuide(iconEl, g.type)) return;
      const labelEl = document.createElement('span');
      labelEl.className = 'interlude-guide__label';
      labelEl.textContent = g.label || '';
      item.append(iconEl, labelEl);
      interludeGuide.appendChild(item);
      mountedCount += 1;
    });
    interludeGuide.hidden = mountedCount === 0;
    enable.hidden = !camera;
    enable.textContent = ch.ctaLabel;
    enter.textContent = camera && (ch.id === 'hand' || ch.id === 'face' || ch.id === 'marionette' || compact.matches)
      ? (compact.matches ? (pt ? 'Usar toque' : 'Use touch') : (pt ? 'Usar mouse' : 'Use mouse'))
      : camera ? (pt ? 'Entrar sem câmera' : 'Enter without camera')
      : (pt ? 'Entrar' : 'Enter');
    if (ch.id === 'token') enter.textContent = pt ? 'Ver meu cristal' : 'View my crystal';
    clearTimeout(advanceTimer);
    enter.disabled = Boolean(entry.loading);
    if (entry.loading) {
      enter.textContent = pt ? 'Carregando cenário…' : 'Loading scene…';
      return;
    }
    if (!camera && !prefersReducedMotion) {
      const words = (ch.body + ' ' + ch.concept).trim().split(/\s+/).length;
      advanceTimer = setTimeout(() => finishEntry(), Math.max(7000, 1500 + words * 285));
    }
  }

  compact.addEventListener('change', () => {
    if (entry && !entry.waitForWarp && !entry.leaving) renderEntry();
  });

  function clearEntry() {
    clearTimeout(advanceTimer);
    entry = null;
    stageUI.inert = false;
    document.body.classList.remove('has-interlude');
    interlude.hidden = true;
    interludeGuide.hidden = true;
    interludeGuide.innerHTML = '';
    gsap.killTweensOf(interlude);
  }

  function finishEntry(activate = false) {
    if (!entry || entry.loading || entry.waitForWarp || entry.leaving) return;
    const pending = entry;
    pending.leaving = true;
    clearTimeout(advanceTimer);
    interlude.inert = true;
    const start = () => {
      if (entry !== pending) return;
      const ch = UI_CHAPTERS[pending.index];
      clearEntry();
      pending.resume();
      if (currentChapter.featuredCase) updateCaseMedia(currentChapter.featuredCase, currentChapter.num);
      if (activate) document.querySelector(ch.ctaAction.slice(6))?.click();
      shell.dataset.theme = document.body.dataset.cursorTheme = ch.theme;
      eventBus.emit('topbar:theme', { theme: ch.theme });
    };
    gsap.killTweensOf(interlude);
    if (prefersReducedMotion) start();
    else gsap.to(interlude, { opacity: 0, duration: .52, ease: 'sine.inOut', onComplete: start });
  }

  function revealEntry() {
    renderEntry();
    interlude.hidden = false;
    interlude.scrollTop = 0;
    gsap.fromTo(interlude, { opacity: 0 }, {
      opacity: 1, duration: prefersReducedMotion ? 0 : .55, ease: 'sine.out',
    });
  }

  eventBus.on('transition:end', ({ active }) => {
    shell.classList.remove('changing-act');
    if (!entry?.waitForWarp || entry.index !== active.index) return;
    entry.waitForWarp = false;
    revealEntry();
  });

  enter.onclick = () => finishEntry();
  enable.onclick = () => finishEntry(true);
  // Track momentum across routes so the home gesture cannot dismiss Act 01.
  let lastWheelAt = -Infinity, wheelEntry = null, distance = 0, swipe = null;
  function canScrollIntoAct(e) {
    return entry && !interlude.classList.contains('camera-first') && !entry.loading && !entry.waitForWarp && !entry.leaving &&
      !interlude.hidden && !interlude.inert && interlude.contains(e.target) &&
      !e.defaultPrevented && !document.body.matches('.ojo-debug-open,.is-route-transitioning') &&
      (window.visualViewport?.scale ?? 1) === 1 &&
      interlude.scrollTop + interlude.clientHeight >= interlude.scrollHeight - 2;
  }
  window.addEventListener('wheel', e => {
    const fresh = e.timeStamp - lastWheelAt > 180;
    lastWheelAt = e.timeStamp;
    if (fresh) {
      wheelEntry = entry;
      distance = 0;
    }
    if (!wheelEntry || wheelEntry !== entry || !canScrollIntoAct(e) ||
        e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.deltaY <= Math.abs(e.deltaX)) {
      wheelEntry = null;
      return;
    }
    distance += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    if (distance >= 40) {
      wheelEntry = null;
      finishEntry();
    }
  }, { passive: true, capture: true });
  interlude.addEventListener('touchstart', e => {
    swipe = e.touches.length === 1 && canScrollIntoAct(e)
      ? { entry, from: e.touches[0] } : null;
  }, { passive: true });
  interlude.addEventListener('touchcancel', () => { swipe = null; });
  interlude.addEventListener('touchend', e => {
    const start = swipe;
    swipe = null;
    if (!start || entry !== start.entry || e.touches.length || !canScrollIntoAct(e)) return;
    const to = e.changedTouches[0];
    const up = start.from.clientY - to.clientY;
    if (up >= 46 && up > 1.4 * Math.abs(to.clientX - start.from.clientX)) finishEntry();
  }, { passive: true });
  interlude.addEventListener('focusin', () => clearTimeout(advanceTimer));
  eventBus.on('chapter:cancel', clearEntry);
  eventBus.on('chapter:enter', pending => {
    if (entry?.loading && pending.index === entry.index && !pending.loading) {
      pending.deferred = true;
      entry = pending;
      renderEntry();
      return;
    }
    thumbVideoEl.pause();
    clearEntry();
    resetStallHint();
    if (UI_CHAPTERS[pending.index].hideEditorialHud) return;
    entry = pending;
    interlude.classList.toggle('is-opening', Boolean(entry.loading));
    pending.deferred = true;
    stageUI.inert = true;
    interlude.inert = false;
    document.body.classList.add('has-interlude');
    shell.dataset.theme = document.body.dataset.cursorTheme = 'dark';
    eventBus.emit('topbar:theme', { theme: 'dark' });
    if (!pending.waitForWarp) revealEntry();
  });

  initUIAudio({ eventBus });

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
      !entry && loadedVideoSrc &&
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

  function advanceToNextStage() {
    const nextIdx = (currentChapter.index + 1) % UI_CHAPTERS.length;
    eventBus.emit('ui:navigate', { index: nextIdx });
  }

  function executeAction(actionSpec) {
    if (!actionSpec) return;
    if (actionSpec === 'next') {
      advanceToNextStage();
    } else if (actionSpec.startsWith('proxy:')) {
      const selector = actionSpec.slice(6);
      document.querySelector(selector)?.click();
    }
  }

  function openFeaturedCase() {
    const fc = currentChapter.featuredCase;
    if (!fc) return;
    eventBus.emit('case:open', {
      chapterIndex: currentChapter.index,
      chapterId: currentChapter.id,
      chapterNum: currentChapter.num,
      caseData: fc,
    });
  }

  ctaBtn.addEventListener('click', () => {
    playSliderClickSound();
    executeAction(currentChapter.ctaAction);
  });
  skipBtn.addEventListener('pointerenter', () => playSliderHoverSound());
  skipBtn.addEventListener('click', () => {
    playSliderClickSound();
    resetStallHint();
    advanceToNextStage();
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
    if (compact.matches) {
      thumbVideoEl.pause();
      if (loadedVideoSrc) {
        loadedVideoSrc = '';
        thumbVideoEl.removeAttribute('src');
        thumbVideoEl.load();
      }
      thumbArtEl.style.backgroundImage = '';
      caseThumbEl.classList.remove('has-video');
      return;
    }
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

    const rawCh = UI_CHAPTERS[index] || UI_CHAPTERS[0];
    const ch = resolveLocalizedChapter(rawCh);
    currentChapter = ch;
    const total = UI_CHAPTERS.length - 1; // Footer is outside the narrative.
    const mobileAct = document.getElementById('mobileAct');
    mobileAct.replaceChildren();
    if (index < total) {
      const isPt = i18n.lang.startsWith('pt');
      mobileAct.dataset.stage = ch.id;
      mobileAct.setAttribute('aria-label', isPt ? 'Capítulos' : 'Chapters');
      const number = document.createElement('span');
      number.textContent = ch.id === 'token' ? ch.eyebrow : (isPt ? 'ATO ' : 'ACT ') + rawCh.num;
      const title = document.createElement('strong');
      title.textContent = ch.title;
      const steps = document.createElement('div');
      UI_CHAPTERS.slice(0, total).forEach((chapter, target) => {
        const step = document.createElement('button');
        step.type = 'button';
        step.setAttribute('aria-label', chapter.num + ' · ' + resolveLocalizedChapter(chapter).title);
        if (target === index) step.setAttribute('aria-current', 'step');
        step.addEventListener('click', () => {
          if (target !== index) eventBus.emit('ui:navigate', { index: target });
        });
        steps.append(step);
      });
      mobileAct.append(number, title, steps);
    }

    const theme = entry ? 'dark' : ch.theme || 'dark';
    shell.dataset.theme = theme;
    shell.classList.toggle('is-footer-view', Boolean(ch.hideEditorialHud));

    if (document.body.classList.contains('is-experience-route')) {
      document.body.dataset.cursorTheme = theme;
      eventBus.emit('topbar:theme', { theme });
    }

    if (!entry) setCopy(ch);
    const actions = document.getElementById('ojoActions');
    actions.hidden = ['hero', 'concept', 'archive', 'footer'].includes(ch.id);
    ctaBtn.parentElement.hidden = ['archive'].includes(ch.id);
    actions.dataset.chapter = ch.id;
    const compactToken = ch.id === 'token' && compact.matches;
    const pt = i18n.lang.startsWith('pt');
    ctaLabel.textContent = compactToken ? (pt ? 'Baixar STL' : 'Download STL') : ch.ctaLabel;

    subActionsEl.innerHTML = '';
    const usesCamera = ch.id === 'face' || ch.id === 'hand' || ch.id === 'marionette';
    cameraPicker.setActive(usesCamera, pt);
    if (usesCamera) subActionsEl.appendChild(cameraPicker.element);
    (ch.secondaryActions || []).forEach((act) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ojo-pill-btn';
      b.dataset.action = act.proxy;
      b.textContent = compactToken
        ? (act.proxy === '#btnExportGLB' ? (pt ? 'Baixar GLB' : 'Download GLB') : (pt ? 'Outra variação' : 'New variation'))
        : act.label;
      b.addEventListener('click', () => {
        playSliderClickSound();
        document.querySelector(act.proxy)?.click();
      });
      subActionsEl.appendChild(b);
    });
    if (ch.id === 'token') {
      const replay = document.createElement('button');
      replay.type = 'button';
      replay.id = 'ojoReplay';
      replay.className = 'ojo-pill-btn';
      replay.textContent = pt ? 'Jogar de novo' : 'Play again';
      replay.addEventListener('click', () => {
        playSliderClickSound();
        eventBus.emit('ui:navigate', { index: 0 });
      });
      subActionsEl.appendChild(replay);
    }

    metricCaption.textContent = ch.metricHint || '';
    metricCaption.hidden = !ch.metricHint;
    updateMetric();

    const fc = ch.featuredCase;
    skipBtn.querySelector('.ojo-skip-chapter__arrow').textContent = ch.id === 'token' ? '↓' : '→';
    skipBtn.hidden = Boolean(ch.hideEditorialHud || ch.id === 'footer');
    if (skipLabelEl) {
      skipLabelEl.textContent = ch.id === 'token' ? (pt ? 'Ver rodapé' : 'View footer') : pt ? 'Pular capítulo' : 'Skip chapter';
    }
    skipBtn.setAttribute('aria-label', ch.id === 'token' ? skipLabelEl.textContent : pt ? 'Pular para o próximo capítulo' : 'Skip to next chapter');
    resetStallHint();
    shell.classList.toggle('has-featured-case', Boolean(fc && !ch.hideEditorialHud));
    if (fc && !ch.hideEditorialHud) {
      caseCardEl.style.display = '';
      caseTitleEl.textContent = fc.title;
      caseBodyEl.textContent = fc.body;
      caseTagsEl.replaceChildren(...fc.tags.map(label => {
        const tag = document.createElement('li');
        tag.textContent = label;
        return tag;
      }));
      caseCtaLabel.textContent = fc.cta;
      caseThumbEl.setAttribute('aria-label', fc.cta || fc.title);
      // finishEntry starts playback when the card becomes visible.
      if (!entry && loadedVideoSrc) updateCaseMedia(fc, ch.num);
    } else {
      caseCardEl.style.display = 'none';
      thumbVideoEl.pause();
    }

    ringsEl.style.setProperty('--ring-scale', String(ch.ringScale || 1));
  }

  i18n.onChange(() => {
    populateChapterDOM(activeChapterIndex);
    if (entry && !entry.waitForWarp && !entry.leaving) renderEntry();
    i18n.translateDOM(root);
  });

  eventBus.on('stage:active', ({ index }) => {
    if (typeof index === 'number') {
      // Direct route re-entry has no transition timeline to swap the HUD.
      if (index !== activeChapterIndex) populateChapterDOM(index);
      if (document.body.classList.contains('is-experience-route')) {
        const theme = entry ? 'dark' : UI_CHAPTERS[index]?.theme || 'dark';
        document.body.dataset.cursorTheme = theme;
        eventBus.emit('topbar:theme', { theme });
        if (!entry && loadedVideoSrc && !currentChapter.hideEditorialHud) {
          thumbVideoEl.play().catch(() => {});
        }
      }
    }
  });

  eventBus.on('transition:start', ({ from, to, durationMs, fallback, textDepthZ = 350 }) => {

    shell.classList.add('changing-act');
    const fromCh = UI_CHAPTERS[from.index] || UI_CHAPTERS[0];
    const toCh = UI_CHAPTERS[to.index] || UI_CHAPTERS[0];
    const footerWrap = document.querySelector('#sec-footer .ojo-footer-wrap');
    const useSimpleFade = Boolean(fallback || prefersReducedMotion);

    textTimeline?.kill();
    const durSec = useSimpleFade ? 0.32 : Math.max(0.28, durationMs / 1000);
    const zDist = useSimpleFade ? 0 : textDepthZ;
    const tSwap = durSec * 0.39;
    const entryDur = durSec * 0.78;

    textTimeline = gsap.timeline();

    if (!fromCh.hideEditorialHud) {
      textTimeline.to(
        zTextItems,
        {
          z: zDist * 0.76,
          opacity: 0,
          filter: useSimpleFade ? 'blur(0px)' : 'blur(3.5px)',
          duration: tSwap,
          stagger: 0.016,
          ease: 'power2.in',
        },
        0
      );
      if (fromCh.featuredCase) {
        textTimeline.to(caseCardEl, { z: zDist * 0.62, opacity: 0, duration: tSwap, ease: 'power2.in' }, 0.02);
      }
    } else if (footerWrap) {
      textTimeline.to(
        footerWrap,
        {
          z: zDist * 0.65,
          opacity: 0,
          filter: useSimpleFade ? 'blur(0px)' : 'blur(3px)',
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
          gsap.set(zTextItems, { z: -zDist, opacity: 0, filter: useSimpleFade ? 'blur(0px)' : 'blur(4.5px)' });
          if (toCh.featuredCase) {
            gsap.set(caseCardEl, { z: -zDist * 0.85, opacity: 0 });
          }
        } else if (footerWrap) {
          gsap.set(footerWrap, { z: -zDist * 0.85, opacity: 0, filter: useSimpleFade ? 'blur(0px)' : 'blur(4px)' });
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
      if (toCh.featuredCase) {
        textTimeline.to(caseCardEl, { z: 0, opacity: 1, duration: entryDur, ease: 'expo.out' }, tSwap + 0.05);
      }
    } else if (footerWrap) {
      textTimeline.to(
        footerWrap,
        { z: 0, opacity: 1, filter: 'blur(0px)', duration: entryDur, ease: 'expo.out', clearProps: 'filter' },
        tSwap + 0.02
      );
    }
  });

  function updateMetric() {
    const { liveMetricSelector, liveMetricTemplate, metricMax, metricHint } = currentChapter;
    const source = liveMetricSelector && document.querySelector(liveMetricSelector);
    metricEl.hidden = !source;
    if (!source) return;
    const hintKey = source.dataset?.hintKey;
    const swipeHint = currentChapter.id === 'face' && !document.getElementById('btnFaceCam')?.disabled
      ? (String(i18n.lang || i18n.locale || 'pt').startsWith('pt') ? 'Ative a câmera ou arraste a cabeça' : 'Enable camera or drag her head') : '';
    const nextHint = swipeHint || source.dataset.help || (hintKey ? i18n.t(hintKey) : metricHint || '');
    if (metricCaption.textContent !== nextHint) {
      metricCaption.textContent = nextHint;
      metricCaption.hidden = !nextHint;
    }
    const raw = source.textContent.trim();
    const [label, value] = liveMetricTemplate.replace('{val}', raw).split(' · ');
    if (metricValue.textContent === value && metricLabel.textContent === label) return;
    metricLabel.textContent = label;
    metricValue.textContent = value;
    metricTrack.hidden = !metricMax;
    metricEl.classList.toggle('has-progress', Boolean(metricMax));
    if (metricMax) {
      const fraction = Math.max(0, Math.min(1, Number(raw) / metricMax));
      metricFill.style.width = (fraction * 100) + '%';
      metricEl.setAttribute('role', 'progressbar');
      metricEl.setAttribute('aria-label', label);
      metricEl.setAttribute('aria-valuenow', Math.round(fraction * 100));
      metricEl.setAttribute('aria-valuetext', value);
    } else {
      for (const attr of ['role', 'aria-label', 'aria-valuenow', 'aria-valuetext']) metricEl.removeAttribute(attr);
    }
  }
  const stall = {
    lastVal: null,
    checkpointVal: null,
    checkpointAt: performance.now(),
    lastProgressAt: performance.now(),
    shownAt: 0,
    hiddenAt: 0,
    tipIdx: 0,
    phase: 'idle',
    exitTimer: null,
  };

  function resetStallHint() {
    clearTimeout(stall.exitTimer);
    stall.exitTimer = null;
    stall.lastVal = null;
    stall.checkpointVal = null;
    stall.checkpointAt = performance.now();
    stall.lastProgressAt = performance.now();
    stall.shownAt = 0;
    stall.hiddenAt = 0;
    stall.tipIdx = 0;
    stall.phase = 'idle';
    if (stallHintEl) {
      stallHintEl.classList.remove('is-visible', 'is-exiting');
      stallHintEl.hidden = true;
    }
  }

  function hideStallHint() {
    if (!stallHintEl || stall.phase === 'idle' || stall.phase === 'exiting') return;
    stall.phase = 'exiting';
    stallHintEl.classList.remove('is-visible');
    stallHintEl.classList.add('is-exiting');
    clearTimeout(stall.exitTimer);
    stall.exitTimer = setTimeout(() => {
      stallHintEl.classList.remove('is-exiting');
      stallHintEl.hidden = true;
      stall.phase = 'idle';
      stall.hiddenAt = performance.now();
    }, 520);
  }

  function showStallHint(text) {
    if (!stallHintEl || !stallHintTextEl || !text) return;
    clearTimeout(stall.exitTimer);
    stall.exitTimer = null;
    stallHintTextEl.textContent = text;
    stallHintEl.classList.remove('is-exiting', 'is-visible');
    stallHintEl.hidden = false;
    void stallHintEl.offsetWidth;
    stallHintEl.classList.add('is-visible');
    stall.phase = 'visible';
    stall.shownAt = performance.now();
  }

  function getStageProgressSample() {
    const id = currentChapter.id;
    const pt = String(i18n.lang || i18n.locale || 'en').toLowerCase().startsWith('pt');

    if (id === 'hero') {
      const val = Number(document.getElementById('sec-hero')?.dataset.progress || 0);
      if (val >= 975) return null;
      return {
        val,
        minStep: 12,
        paceDelta: 24,
        delayMs: val < 10 ? 2800 : 3800,
        tips: pt
          ? ['Role para se aproximar', 'Continue rolando até o encontro']
          : ['Start scrolling to approach', 'Keep scrolling forward to meet her'],
      };
    }

    if (id === 'concept') {
      const activeBtn = document.querySelector('#sec-concept .aug-stage-btn.is-active');
      const stageIdx = Number(activeBtn?.dataset.stageIdx ?? 0);
      const pct = parseFloat(document.getElementById('augProgressPct')?.textContent || '0') || 0;
      const caption = document.getElementById('augHintCaption')?.textContent || '';
      if (caption.includes('3/3')) return null;
      const val = stageIdx * 100 + pct;
      const zoneTips = pt
        ? [
            ['Tente cobrir toda a área do torso', 'Gire e tente pintar por trás', 'Cubra as áreas em branco'],
            ['Tente cobrir toda a área do braço e mão', 'Gire e tente pintar por trás', 'Cubra as áreas em branco'],
            ['Percorra o rosto e a cabeça inteira', 'Gire e pinte a parte de trás', 'Cubra as áreas em branco'],
          ]
        : [
            ['Try covering the whole torso area', 'Drag outside to paint from behind', 'Cover the remaining blank areas'],
            ['Try covering the hand and arm area', 'Rotate the view to paint behind', 'Cover the remaining blank areas'],
            ['Brush across the entire face and head', 'Rotate and paint around the back', 'Fill in the blank areas to finish'],
          ];
      return {
        val,
        minStep: 2,
        paceDelta: 4,
        delayMs: 3600,
        tips: zoneTips[stageIdx] || zoneTips[0],
      };
    }

    if (id === 'face') {
      const pct = parseFloat(document.getElementById('faceSyncPct')?.textContent || '0') || 0;
      if (pct >= 100) return null;
      const camActive = Boolean(document.getElementById('btnFaceCam')?.disabled);
      return {
        val: pct,
        minStep: 2,
        paceDelta: 4,
        delayMs: 3800,
        tips: camActive
          ? (pt
              ? ['Vire a cabeça para os lados, cima e baixo', 'Mova o rosto devagar em novas direções']
              : ['Turn your head left, right, up, and down', 'Explore different angles smoothly'])
          : (pt
              ? ['Ative a câmera e mova a cabeça', 'Arraste a cabeça para movê-la', 'Arraste fora para girar']
              : ['Enable camera and move your head', 'Drag her head to move it', 'Drag outside to orbit']),
      };
    }

    if (id === 'hand') {
      const count = parseFloat(document.getElementById('handAlignedCount')?.textContent || '0') || 0;
      if (count >= 3) return null;
      const camActive = Boolean(document.getElementById('btnHandCam')?.disabled);
      return {
        val: count,
        minStep: 1,
        paceDelta: 1,
        delayMs: 4800,
        tips: camActive
          ? (pt
              ? ['Faça a pinça com os dedos sobre uma peça', 'Leve cada prisma até seu pódio']
              : ['Pinch your fingers over a piece', 'Guide each prism onto its podium'])
          : (pt
              ? ['Arraste os prismas até seus pódios', 'Ative a câmera para usar a pinça']
              : ['Drag each prism onto its podium', 'Enable camera to use air pinch']),
      };
    }

    if (id === 'marionette') {
      const count = parseFloat(document.getElementById('marRuptureNum')?.textContent || '0') || 0;
      if (count >= 4) return null;
      const camActive = Boolean(document.getElementById('btnMarCam')?.disabled);
      return {
        val: count,
        minStep: 1,
        paceDelta: 1,
        delayMs: 4800,
        tips: camActive
          ? (pt
              ? ['Faça a pinça em um ponto de luz e puxe', 'Mude a direção ou puxe mais forte']
              : ['Pinch a point of light and pull', 'Vary direction or pulling intensity'])
          : (pt
              ? ['Clique e arraste um ponto de luz', 'Arraste fora para girar', 'Puxe em outra direção ou ritmo']
              : ['Click and drag a glowing joint', 'Drag outside to orbit', 'Try changing direction or pull speed']),
      };
    }

    if (id === 'token') {
      return { val: 0, minStep: 1, paceDelta: 1, delayMs: 3200,
        tips: pt ? ['Fim da jornada', 'Baixe o STL para imprimir em 3D', compact.matches ? 'Deslize para cima fora do cristal' : 'Role para ver o rodapé']
          : ['Journey complete', 'Download the STL to 3D print', compact.matches ? 'Swipe up outside the crystal' : 'Scroll to the footer'] };
    }

    if (id === 'archive') {
      const count = parseFloat(document.getElementById('lightsCaught')?.textContent || '0') || 0;
      if (count >= 5) return null;
      return {
        val: count,
        minStep: 1,
        paceDelta: 1,
        delayMs: 4500,
        tips: pt
          ? ['Clique e conduza uma luz pelo campo', 'Desperte os 5 rastros de luz']
          : ['Click and guide a floating light', 'Awaken 5 light traces to continue'],
      };
    }

    return null;
  }

  function tickStallHint(now) {
    if (entry || currentChapter.hideEditorialHud || !document.body.classList.contains('is-experience-route')) {
      if (stall.phase !== 'idle') hideStallHint();
      return;
    }
    const sample = getStageProgressSample();
    if (!sample) {
      if (stall.phase !== 'idle') hideStallHint();
      return;
    }

    if (stall.lastVal === null) {
      stall.lastVal = sample.val;
      stall.checkpointVal = sample.val;
      stall.checkpointAt = now;
      stall.lastProgressAt = now;
      return;
    }

    if (sample.val - stall.lastVal >= sample.minStep) {
      stall.lastVal = sample.val;
      stall.lastProgressAt = now;
      if (sample.val - stall.checkpointVal >= sample.paceDelta) {
        stall.checkpointVal = sample.val;
        stall.checkpointAt = now;
        if (stall.phase === 'visible') hideStallHint();
        return;
      }
    } else if (sample.val < stall.lastVal) {
      stall.lastVal = sample.val;
      stall.checkpointVal = sample.val;
      stall.checkpointAt = now;
      stall.lastProgressAt = now;
      if (stall.phase === 'visible') hideStallHint();
      return;
    }

    if (now - stall.checkpointAt >= sample.delayMs && sample.val - stall.checkpointVal >= sample.paceDelta) {
      stall.checkpointVal = sample.val;
      stall.checkpointAt = now;
      if (stall.phase === 'visible') hideStallHint();
      return;
    }

    const stalledLongEnough =
      now - stall.lastProgressAt >= sample.delayMs ||
      (now - stall.checkpointAt >= sample.delayMs && sample.val - stall.checkpointVal < sample.paceDelta);

    if (stall.phase === 'idle' && stalledLongEnough && now - stall.hiddenAt >= 1200) {
      const tip = sample.tips[stall.tipIdx % sample.tips.length];
      stall.tipIdx += 1;
      showStallHint(tip);
    } else if (stall.phase === 'visible' && now - stall.shownAt >= 4600) {
      hideStallHint();
    }
  }

  setInterval(() => {
    if (!entry && document.body.classList.contains('is-experience-route')) {
      if (currentChapter.liveMetricSelector) updateMetric();
      tickStallHint(performance.now());
    }
  }, 100);

  window.addEventListener(
    'pointermove',
    (e) => {
      if (!document.body.classList.contains('is-experience-route')) return;
      if (entry || prefersReducedMotion) return;
      const pAmt = UI_DYNAMICS.ringParallaxAmount;
      const nx = (e.clientX / window.innerWidth - 0.5) * pAmt;
      const ny = (e.clientY / window.innerHeight - 0.5) * pAmt;
      ringsEl.style.transform = `translate3d(calc(-50% + ${nx.toFixed(1)}px), calc(-50% + ${ny.toFixed(1)}px), 0) scale(var(--ring-scale, 1))`;
    },
    { passive: true }
  );

  populateChapterDOM(0);
}

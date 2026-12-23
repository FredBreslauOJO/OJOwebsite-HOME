import { mountInterludeGuide } from '../ui/interludeGuides.js';
import { isMobileExperienceBypass } from '../design-system/tokens.js';
import { playSliderHoverSound, playSliderClickSound } from '../ui/uiAudio.js';

const HOME_AWARDS = [
  { title: 'RED DOT', sub: '2021', client: 'BMW', aria: 'Red Dot Award 2021 — BMW' },
  { title: 'WEBBY', sub: '2023', client: 'Dentsu', aria: 'The Webby Awards 2023 — Dentsu' },
  { title: 'W3', sub: '2023', client: 'Dentsu', aria: 'W3 Awards Best in Show 2023 — Dentsu' },
  { title: 'RED DOT', sub: '2026', client: 'Siemens', aria: 'Red Dot Award 2026 — Siemens' },
];

function createLaurelSvgMarkup() {
  const halfBranch = `
    <path d="M52 84 C34 83, 18 71, 13 50 C9 34, 16 17, 30 7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M46 84 C39 81, 35 76, 36 72 C41 74, 45 79, 46 84Z" fill="currentColor"/>
    <path d="M45 86 C38 88, 31 85, 29 81 C35 80, 41 82, 45 86Z" fill="currentColor"/>
    <path d="M32 76 C28 71, 27 65, 30 61 C34 65, 35 71, 32 76Z" fill="currentColor"/>
    <path d="M30 79 C22 79, 17 75, 16 70 C22 71, 27 74, 30 79Z" fill="currentColor"/>
    <path d="M21 66 C19 60, 20 53, 24 50 C26 55, 25 61, 21 66Z" fill="currentColor"/>
    <path d="M19 68 C11 66, 7 60, 8 54 C14 57, 17 62, 19 68Z" fill="currentColor"/>
    <path d="M15 53 C15 47, 18 41, 22 39 C22 44, 20 49, 15 53Z" fill="currentColor"/>
    <path d="M13 54 C7 49, 5 42, 7 37 C12 41, 14 48, 13 54Z" fill="currentColor"/>
    <path d="M14 39 C16 33, 20 29, 25 28 C23 33, 19 37, 14 39Z" fill="currentColor"/>
    <path d="M12 39 C8 33, 9 25, 13 21 C16 27, 15 33, 12 39Z" fill="currentColor"/>
    <path d="M17 25 C21 20, 26 18, 30 18 C27 23, 22 25, 17 25Z" fill="currentColor"/>
    <path d="M16 24 C15 17, 19 11, 25 9 C24 15, 21 20, 16 24Z" fill="currentColor"/>
    <path d="M25 14 C30 9, 36 8, 41 10 C36 14, 30 15, 25 14Z" fill="currentColor"/>
  `;
  return `
    <svg class="ojo-welcome__laurel-svg" viewBox="0 0 120 94" aria-hidden="true">
      ${halfBranch}
      <g transform="translate(120 0) scale(-1 1)">${halfBranch}</g>
      <path d="M51 22 L52.2 24.4 L54.8 24.8 L52.9 26.6 L53.4 29.2 L51 27.9 L48.6 29.2 L49.1 26.6 L47.2 24.8 L49.8 24.4 Z" fill="currentColor" opacity="0.88"/>
      <path d="M60 18 L61.5 21 L64.8 21.5 L62.4 23.8 L63 27 L60 25.4 L57 27 L57.6 23.8 L55.2 21.5 L58.5 21 Z" fill="currentColor"/>
      <path d="M69 22 L70.2 24.4 L72.8 24.8 L70.9 26.6 L71.4 29.2 L69 27.9 L66.6 29.2 L67.1 26.6 L65.2 24.8 L67.8 24.4 Z" fill="currentColor" opacity="0.88"/>
    </svg>
  `;
}

export function renderWelcomeIndex({ container, router, i18n, eventBus, getPreloadState }) {
  const mobile = isMobileExperienceBypass();
  const awardsHtml = HOME_AWARDS.map(a => `
    <li class="ojo-welcome__award" aria-label="${a.aria}" title="${a.aria}">
      <span class="ojo-welcome__laurel-box">
        ${createLaurelSvgMarkup()}
        <span class="ojo-welcome__award-text">
          <strong class="ojo-welcome__award-name">${a.title}</strong>
          <span class="ojo-welcome__award-year">${a.sub}</span>
        </span>
      </span>
      <span class="ojo-welcome__award-client">${a.client}</span>
    </li>
  `).join('');

  const section = document.createElement('section');
  section.className = 'ojo-welcome';
  section.innerHTML = `
    <div class="ojo-welcome__content" id="welcomeContentRoot">
      <ul class="ojo-welcome__awards" aria-label="Awards">${awardsHtml}</ul>
      <h1 class="ojo-welcome__headline" id="welcomeHeadline"></h1>
      <p class="ojo-welcome__intro"></p>
      <button type="button" class="ojo-welcome__scroll-hint" aria-label="">
        <div class="interlude-guide__icon" aria-hidden="true"></div>
        <span class="ojo-welcome__scroll-label"></span>
      </button>
    </div>
    <a class="ojo-welcome__enter-target" tabindex="-1" aria-hidden="true"></a>
    <div class="welcome-loader">
      <div class="welcome-wave">
        <svg viewBox="0 0 1000 52" aria-hidden="true" preserveAspectRatio="none">
          <path/><path/>
        </svg>
        <span role="status"></span>
      </div>
      <div class="welcome-camera">
        <div class="interlude-guide__icon" aria-hidden="true"></div>
        <p></p>
      </div>
    </div>`;
  container.appendChild(section);
  const enterLink = section.querySelector('.ojo-welcome__enter-target');
  const enterPath = mobile ? '/experiential' : '/experience';
  enterLink.href = router.resolveHref(enterPath);
  enterLink.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    playSliderClickSound();
    router.navigate(enterPath);
  });

  const content = section.querySelector('.ojo-welcome__content');
  const headlineEl = section.querySelector('#welcomeHeadline');
  const introEl = section.querySelector('.ojo-welcome__intro');
  const scrollHintEl = section.querySelector('.ojo-welcome__scroll-hint');
  const loader = section.querySelector('.welcome-loader');
  const paths = loader.querySelectorAll('.welcome-wave path');
  mountInterludeGuide(loader.querySelector('.interlude-guide__icon'), 'camera');
  mountInterludeGuide(scrollHintEl.querySelector('.interlude-guide__icon'), 'scroll');
  const label = loader.querySelector('span');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame, start, phase = 0, state = getPreloadState();
  const offPhase = eventBus.on('preload:phase', value => { phase = value; });
  const offPreload = eventBus.on('preload:scene01-status', e => { state = e.status; });

  function revealHomeContent() {
    if (section.classList.contains('is-revealed')) return;
    content.inert = false;
    section.classList.add('is-revealed');
  }

  function animate(now) {
    start ??= now;
    const elapsed = now - start;
    const done = ['ready', 'failed', 'deferred'].includes(state);
    const progress = Math.min(elapsed / 3000, done ? 1 : [.18,.44,.76,.96][phase]);
    const center = reduced ? 500 : 90 + 820 * progress + 20 * Math.sin(elapsed / 280);
    paths.forEach((path, i) => {
      const peak = center - i * 36;
      let d = '';
      for (let x = 0; x <= 1000; x += 4) {
        const amplitude = 28 + (reduced ? 0 : 4 * Math.sin(elapsed / 210 - i));
        const y = 46 - amplitude * Math.exp(-((x - peak) ** 2) / 2450);
        d += (x ? 'L' : 'M') + x + ' ' + y.toFixed(2);
      }
      path.setAttribute('d', d);
    });
    const step = Math.min(done ? 4 : phase, Math.floor(progress * 4));
    const text = i18n.t('welcome.loading')[step] + ' ' + Math.floor(progress * 100) + '%';
    if (label.textContent !== text) label.textContent = text;
    if (progress < 1) frame = requestAnimationFrame(animate);
    else {
      loader.classList.add('is-done');
      revealHomeContent();
    }
  }
  if (state === 'ready') {
    loader.remove();
    revealHomeContent();
  } else {
    content.inert = true;
    frame = requestAnimationFrame(animate);
  }
  // Wait for the fade and for any wheel momentum from loading to stop.
  let touch, wheelDistance = 0, lastWheel = -Infinity, blockedWheel = false;
  const canEnter = e => !content.inert && !e.defaultPrevented &&
    (!loader.isConnected || getComputedStyle(loader).visibility === 'hidden') &&
    !e.target.closest('a,button,input,select,textarea,[contenteditable]') &&
    !document.body.matches('.is-route-transitioning,.ojo-debug-open') &&
    !document.querySelector('dialog[open], [aria-modal="true"]:not([hidden])') &&
    (window.visualViewport?.scale ?? 1) === 1 &&
    section.getBoundingClientRect().bottom <= innerHeight + 2;
  function wheel(e) {
    const fresh = e.timeStamp - lastWheel > 180;
    lastWheel = e.timeStamp;
    if (fresh) { wheelDistance = 0; blockedWheel = false; }
    if (!canEnter(e) || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey ||
        Math.abs(e.deltaX) >= Math.abs(e.deltaY)) blockedWheel = true;
    if (blockedWheel) return;
    wheelDistance = Math.max(0, wheelDistance + e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1));
    if (wheelDistance >= 40) {
      blockedWheel = true;
      enterLink.click();
    }
  }
  function begin(e) {
    touch = e.touches.length === 1 && canEnter(e) ? e.touches[0] : null;
  }
  function cancel() { touch = null; }
  function end(e) {
    const from = touch;
    cancel();
    if (!from || e.touches.length || !canEnter(e)) return;
    const to = e.changedTouches[0];
    const up = from.clientY - to.clientY;
    if (up >= 46 && up > 1.4 * Math.abs(to.clientX - from.clientX)) enterLink.click();
  }
  const gestures = { wheel, touchstart: begin, touchend: end, touchcancel: cancel };
  for (const [type, handler] of Object.entries(gestures))
    section.addEventListener(type, handler, { passive: true });

  scrollHintEl.addEventListener('pointerenter', () => playSliderHoverSound());
  scrollHintEl.addEventListener('click', () => enterLink.click());

  function renderCopy() {
    const isPt = i18n.lang.startsWith('pt');
    loader.querySelector('.welcome-camera p').textContent = isPt
      ? 'Para aproveitar a experiência completa, ative sua câmera.'
      : 'Enable your camera for the full experience.';
    const lines = i18n.t('welcome.headlineLines');
    const safeLines = Array.isArray(lines) ? lines : [i18n.t('welcome.headline')];
    headlineEl.dataset.lang = isPt ? 'pt' : 'en';
    headlineEl.innerHTML = safeLines
      .map((line, i) => `<span class="ojo-welcome__line" style="--line-idx:${i}"><span>${line}</span></span>`)
      .join('');
    const introLines = i18n.t('welcome.introLines');
    if (Array.isArray(introLines) && introLines.length) {
      introEl.innerHTML = introLines
        .map(line => `<span class="ojo-welcome__intro-line">${line}</span>`)
        .join('');
    } else {
      introEl.textContent = i18n.t('welcome.intro');
    }
    const ctaLabel = i18n.t(mobile ? 'welcome.mobileImmersiveCta' : 'welcome.enterExperience');
    enterLink.textContent = ctaLabel;
    scrollHintEl.setAttribute('aria-label', ctaLabel);
    const scrollLabelEl = scrollHintEl.querySelector('.ojo-welcome__scroll-label');
    if (scrollLabelEl) scrollLabelEl.textContent = i18n.t('welcome.scrollHint');
  }
  renderCopy();
  const offLang = i18n.onChange(renderCopy);
  return () => {
    for (const [type, handler] of Object.entries(gestures)) section.removeEventListener(type, handler);
    cancelAnimationFrame(frame);
    offPhase();
    offPreload();
    offLang();
  };
}

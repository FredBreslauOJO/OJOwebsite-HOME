import { mountInterludeGuide } from '../ui/interludeGuides.js';
import { isMobileExperienceBypass } from '../design-system/tokens.js';
import { playSliderHoverSound, playSliderClickSound } from '../ui/uiAudio.js';

export function renderWelcomeIndex({ container, router, i18n, eventBus, getPreloadState }) {
  const mobile = isMobileExperienceBypass();
  const section = document.createElement('section');
  section.className = 'ojo-welcome';
  section.innerHTML = `
    <div class="ojo-welcome__content" id="welcomeContentRoot">
      <p class="welcome-studio"></p>
      <h1 class="ojo-welcome__headline"><img src="./assets/we-create.svg" fetchpriority="high" alt=""></h1>
      <p class="ojo-welcome__intro"></p>
      <div class="welcome-links">
        <a class="ojo-welcome__enter"></a>
        <a class="ojo-welcome__enter"></a>
      </div>
    </div>
    <div class="ojo-welcome__base">© 2026 OJO STUDIO</div>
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
  const links = section.querySelectorAll('a');
  links.forEach((link, index) => {
    const path = index ? '/about' : mobile ? '/experiential' : '/experience';
    link.href = router.resolveHref(path);
    link.addEventListener('pointerenter', () => playSliderHoverSound());
    link.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      playSliderClickSound();
      router.navigate(path);
    });
  });
  const content = section.querySelector('.ojo-welcome__content');
  const loader = section.querySelector('.welcome-loader');
  const paths = loader.querySelectorAll('.welcome-wave path');
  mountInterludeGuide(loader.querySelector('.interlude-guide__icon'), 'camera');
  const label = loader.querySelector('span');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame, start, phase = 0, state = getPreloadState();
  const offPhase = eventBus.on('preload:phase', value => { phase = value; });
  const offPreload = eventBus.on('preload:scene01-status', e => { state = e.status; });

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
      content.inert = false;
      loader.classList.add('is-done');
    }
  }
  if (state === 'ready') loader.remove();
  else {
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
      links[0].click();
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
    if (up >= 46 && up > 1.4 * Math.abs(to.clientX - from.clientX)) links[0].click();
  }
  const gestures = { wheel, touchstart: begin, touchend: end, touchcancel: cancel };
  for (const [type, handler] of Object.entries(gestures))
    section.addEventListener(type, handler, { passive: true });

  function renderCopy() {
    loader.querySelector('.welcome-camera p').textContent = i18n.lang.startsWith('pt')
      ? 'Para aproveitar a experiência completa, ative sua câmera.'
      : 'Enable your camera for the full experience.';
    section.querySelector('.welcome-studio').textContent = i18n.t('welcome.eyebrow');
    section.querySelector('img').alt = i18n.t('welcome.headline');
    section.querySelector('.ojo-welcome__intro').textContent = i18n.t('welcome.intro');
    links[0].textContent = i18n.t(mobile ? 'welcome.mobileImmersiveCta' : 'welcome.enterExperience');
    links[1].textContent = i18n.t('welcome.aboutCta');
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

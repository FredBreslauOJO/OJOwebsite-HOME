import { isMobileExperienceBypass } from '../design-system/tokens.js';
import { playSliderHoverSound, playSliderClickSound } from '../ui/uiAudio.js';

export function renderWelcomeIndex({ container, router, i18n, eventBus, getPreloadState }) {
  const mobile = isMobileExperienceBypass();
  const section = document.createElement('section');
  section.className = 'ojo-welcome';
  section.innerHTML = `
    <video class="ojo-welcome__video" muted loop playsinline aria-hidden="true"
      src="./assets/videos/video_homepage.webm"></video>
    <div class="ojo-welcome__content" id="welcomeContentRoot">
      <span class="ds-eyebrow"></span>
      <h1 class="ojo-welcome__headline"></h1>
      <p class="ojo-welcome__intro"></p>
      <a class="ojo-welcome__enter"></a>
    </div>
    <div class="ojo-welcome__base">
      <div class="ojo-welcome__track" aria-hidden="true"></div>
      <span>© 2026 OJO STUDIO</span>
      <span role="status"></span>
    </div>`;
  container.appendChild(section);
  const video = section.querySelector('video');
  video.muted = true;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    video.play().catch(() => {});
  }
  const link = section.querySelector('a');
  const path = mobile ? '/experiential' : '/experience';
  link.href = router.resolveHref(path);
  link.addEventListener('pointerenter', () => playSliderHoverSound());
  link.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    playSliderClickSound();
    router.navigate(path);
  });

  const statusText = section.querySelector('[role="status"]');
  function updateLoader(state) {
    const loading = !mobile && state === 'warming';
    section.classList.toggle('is-loading', loading);
    statusText.textContent = loading ? i18n.t('welcome.preloadWarming') : '';
  }

  function renderCopy() {
    section.querySelector('.ds-eyebrow').textContent = i18n.t('welcome.eyebrow');
    section.querySelector('h1').textContent = i18n.t('welcome.headline');
    section.querySelector('p').textContent = i18n.t('welcome.intro');
    link.textContent = i18n.t(mobile ? 'welcome.mobileImmersiveCta' : 'welcome.enterExperience');
    updateLoader(getPreloadState());
  }
  renderCopy();
  const offPreload = eventBus.on('preload:scene01-status', ({ status }) => updateLoader(status));
  const offLang = i18n.onChange(renderCopy);
  return () => {
    video.pause();
    offPreload();
    offLang();
  };
}

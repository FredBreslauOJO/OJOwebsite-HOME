import { createLanguageSelector } from '../design-system/components.js';
import { playSliderHoverSound, playSliderClickSound } from './uiAudio.js';

const NAV_ITEMS = [
  { name: 'experience', path: '/experience', i18nKey: 'nav.experience', desktopOnly: true },
  { name: 'work', path: '/work', i18nKey: 'nav.work', desktopOnly: false },
  { name: 'about', path: '/about', i18nKey: 'nav.about', desktopOnly: false },
  { name: 'contact', path: '/contact', i18nKey: 'nav.contact', desktopOnly: false },
];

export function createGlobalTopbar({ router, i18n, eventBus }) {
  const header = document.createElement('header');
  header.className = 'ojo-global-topbar';
  header.dataset.topbarTheme = 'dark';

  const linksHtml = NAV_ITEMS.map(
    (item) => `
      <a
        href="${router.resolveHref(item.path)}"
        class="ojo-gnav__link ${item.desktopOnly ? 'ojo-gnav__link--desktop' : ''}"
        data-nav-name="${item.name}"
        data-nav-path="${item.path}"
        data-i18n="${item.i18nKey}"
      >${i18n.t(item.i18nKey)}</a>
    `
  ).join('');

  header.innerHTML = `
    <div class="ojo-gnav__inner">
      <nav class="ojo-gnav__links" aria-label="OJO Main Navigation">
        ${linksHtml}
      </nav>

      <a href="${router.resolveHref('/')}" class="ojo-gnav__brand" id="ojoGlobalBrand" aria-label="OJO Studio Home">
        <img src="./assets/logoOJO.svg" alt="OJO" class="ojo-gnav__logo" />
      </a>

      <div class="ojo-gnav__right">
        <button
          type="button"
          class="ojo-gnav__audio"
          id="ojoGlobalAudioBtn"
          aria-pressed="true"
          aria-hidden="true"
          tabindex="-1"
        >
          <span class="ojo-gnav__audio-circle">
            <svg class="ojo-gnav__icon-unmuted" viewBox="0 0 24 24" width="13" height="13" fill="none" aria-hidden="true">
              <path d="M11 5L6.5 9H3V15H6.5L11 19V5Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
              <path class="ojo-gnav__wave-1" d="M14.5 9.2C15.5 10 16 11 16 12C16 13 15.5 14 14.5 14.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
              <path class="ojo-gnav__wave-2" d="M17.2 6.8C19 8.2 20 10 20 12C20 14 19 15.8 17.2 17.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
            </svg>
            <svg class="ojo-gnav__icon-muted" viewBox="0 0 24 24" width="13" height="13" fill="none" aria-hidden="true">
              <path d="M11 5L6.5 9H3V15H6.5L11 19V5Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
              <path d="M15.5 9.5L20.5 14.5M20.5 9.5L15.5 14.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
            </svg>
          </span>
          <span class="ojo-gnav__audio-label" id="ojoGlobalAudioLabel"></span>
        </button>

        <div class="ojo-gnav__lang" id="ojoGlobalLangSlot"></div>
      </div>
    </div>
  `;

  const langSlot = header.querySelector('#ojoGlobalLangSlot');
  langSlot.appendChild(createLanguageSelector({ i18n }));

  const brandEl = header.querySelector('#ojoGlobalBrand');
  const linkEls = Array.from(header.querySelectorAll('.ojo-gnav__link'));
  const audioBtn = header.querySelector('#ojoGlobalAudioBtn');
  const audioLbl = header.querySelector('#ojoGlobalAudioLabel');

  let brandClickTimer = null;
  let audioToggleHandler = null;
  let audioState = { visible: false, unmuted: true, playing: false };

  // Som Digital_Hover em todos os itens interativos do menu superior
  brandEl.addEventListener('pointerenter', () => playSliderHoverSound());
  brandEl.addEventListener('click', (e) => {
    e.preventDefault();
    brandEl.classList.add('is-clicked');
    clearTimeout(brandClickTimer);
    brandClickTimer = setTimeout(() => brandEl.classList.remove('is-clicked'), 850);
    router.navigate('/');
  });

  linkEls.forEach((link) => {
    link.addEventListener('pointerenter', () => playSliderHoverSound());
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const targetPath = link.dataset.navPath;
      if (targetPath === '/experience' && router.current?.name === 'experience') {
        eventBus?.emit('ui:navigate', { index: 0 });
        return;
      }
      router.navigate(targetPath);
    });
  });

  langSlot.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('pointerenter', () => playSliderHoverSound());
    btn.addEventListener('click', () => playSliderClickSound());
  });

  function renderAudioState() {
    audioBtn.classList.toggle('is-visible', Boolean(audioState.visible));
    audioBtn.setAttribute('aria-hidden', String(!audioState.visible));
    audioBtn.tabIndex = audioState.visible ? 0 : -1;
    audioBtn.setAttribute('aria-pressed', String(Boolean(audioState.unmuted)));
    audioBtn.classList.toggle('is-playing-sound', Boolean(audioState.unmuted && audioState.playing));
    audioLbl.textContent = audioState.unmuted
      ? i18n.t('portfolio.soundOn')
      : i18n.t('portfolio.soundOff');
  }

  audioBtn.addEventListener('pointerenter', () => {
    if (audioState.visible) playSliderHoverSound();
  });

  audioBtn.addEventListener('click', () => {
    playSliderClickSound();
    audioToggleHandler?.();
  });

  i18n.onChange(() => {
    i18n.translateDOM(header);
    renderAudioState();
  });

  eventBus?.on('topbar:theme', ({ theme }) => {
    if (theme === 'light' || theme === 'dark') {
      header.dataset.topbarTheme = theme;
    }
  });

  renderAudioState();

  return {
    el: header,
    setTheme(theme) {
      header.dataset.topbarTheme = theme === 'light' ? 'light' : 'dark';
    },
    setActiveRoute(routeName) {
      const normalized = routeName === 'case-detail' ? 'work' : routeName;
      linkEls.forEach((lnk) => {
        const active = lnk.dataset.navName === normalized;
        lnk.classList.toggle('is-active', active);
        if (active) lnk.setAttribute('aria-current', 'page');
        else lnk.removeAttribute('aria-current');
      });
    },
    setScrolled(scrolled) {
      header.classList.toggle('is-scrolled', Boolean(scrolled));
    },
    setAudioControl({ visible, unmuted, playing, onToggle } = {}) {
      if (typeof visible === 'boolean') audioState.visible = visible;
      if (typeof unmuted === 'boolean') audioState.unmuted = unmuted;
      if (typeof playing === 'boolean') audioState.playing = playing;
      if (onToggle !== undefined) audioToggleHandler = onToggle;
      renderAudioState();
    },
  };
}
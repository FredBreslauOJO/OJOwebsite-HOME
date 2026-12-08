import { createLanguageSelector } from '../design-system/components.js';
import { playSliderHoverSound, playSliderClickSound } from './uiAudio.js';

const NAV_ITEMS = [
  { name: 'experience', path: '/experience', i18nKey: 'nav.experience', desktopOnly: true },
  { name: 'work', path: '/work', i18nKey: 'nav.work', desktopOnly: false },
  { name: 'about', path: '/about', i18nKey: 'nav.about', desktopOnly: false },
  { name: 'contact', path: '/contact', i18nKey: 'nav.contact', desktopOnly: false },
];

function clamp01(v) {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.85));
}

export function sliderToPerceptualGain(sliderVal) {
  const s = clamp01(sliderVal);
  if (s <= 0.005) return 0;
  return Math.max(0, Math.min(1, Math.pow(s, 2.2)));
}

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
        <img src="./assets/logoOJO.svg" alt="OJO" width="90" height="38" class="ojo-gnav__logo" />
      </a>

      <div class="ojo-gnav__right">
        <div class="ojo-gnav__audio-group" id="ojoGlobalAudioGroup" aria-hidden="true">
          <div class="ojo-gnav__volume-drawer" id="ojoGlobalVolumeDrawer">
            <div class="ojo-gnav__volume-track" id="ojoGlobalVolumeTrack" aria-hidden="true">
              <span class="ojo-gnav__volume-fill" id="ojoGlobalVolumeFill"></span>
              <span class="ojo-gnav__volume-thumb" id="ojoGlobalVolumeThumb"></span>
            </div>
            <input
              type="range"
              class="ojo-gnav__volume-input"
              id="ojoGlobalVolumeInput"
              min="0"
              max="1"
              step="0.01"
              value="0.85"
              aria-label="Volume"
              tabindex="-1"
              disabled
            />
          </div>

          <button
            type="button"
            class="ojo-gnav__audio"
            id="ojoGlobalAudioBtn"
            aria-pressed="true"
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
        </div>

        <div class="ojo-gnav__lang" id="ojoGlobalLangSlot"></div>
      </div>
    </div>
  `;

  const langSlot = header.querySelector('#ojoGlobalLangSlot');
  langSlot.appendChild(createLanguageSelector({ i18n }));

  const brandEl = header.querySelector('#ojoGlobalBrand');
  const linkEls = Array.from(header.querySelectorAll('.ojo-gnav__link'));
  const audioGroup = header.querySelector('#ojoGlobalAudioGroup');
  const volumeDrawer = header.querySelector('#ojoGlobalVolumeDrawer');
  const volumeTrack = header.querySelector('#ojoGlobalVolumeTrack');
  const volumeInput = header.querySelector('#ojoGlobalVolumeInput');
  const audioBtn = header.querySelector('#ojoGlobalAudioBtn');
  const audioLbl = header.querySelector('#ojoGlobalAudioLabel');

  let brandClickTimer = null;
  let hoverCloseTimer = null;
  let isDraggingVolume = false;
  let isPointerInsideGroup = false;

  let audioToggleHandler = null;
  let volumeChangeHandler = null;
  let audioState = {
    visible: false,
    unmuted: true,
    playing: false,
    volume: 0.85,
  };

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

  function openVolumeDrawer() {
    if (!audioState.visible) return;
    clearTimeout(hoverCloseTimer);
    audioGroup.classList.add('is-open');
  }

  function scheduleCloseVolumeDrawer(delayMs = 220) {
    clearTimeout(hoverCloseTimer);
    if (isDraggingVolume || isPointerInsideGroup) return;
    hoverCloseTimer = setTimeout(() => {
      if (!isDraggingVolume && !isPointerInsideGroup) {
        audioGroup.classList.remove('is-open');
      }
    }, delayMs);
  }

  audioGroup.addEventListener('pointerenter', (e) => {
    if (!audioState.visible || e.pointerType === 'touch') return;
    const wasOpen = audioGroup.classList.contains('is-open');
    isPointerInsideGroup = true;
    openVolumeDrawer();
    if (!wasOpen) playSliderHoverSound();
  });

  audioGroup.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'touch') return;
    isPointerInsideGroup = false;
    scheduleCloseVolumeDrawer(220);
  });

  audioGroup.addEventListener('focusin', () => openVolumeDrawer());
  audioGroup.addEventListener('focusout', (e) => {
    if (!audioGroup.contains(e.relatedTarget)) {
      scheduleCloseVolumeDrawer(120);
    }
  });

  function renderAudioState() {
    const isVis = Boolean(audioState.visible);
    const effectiveVol = audioState.unmuted ? clamp01(audioState.volume) : 0;
    const isActuallyUnmuted = Boolean(audioState.unmuted && effectiveVol > 0.005);

    audioGroup.classList.toggle('is-visible', isVis);
    audioGroup.setAttribute('aria-hidden', String(!isVis));
    if (!isVis) {
      audioGroup.classList.remove('is-open', 'is-dragging');
      isDraggingVolume = false;
      isPointerInsideGroup = false;
    }

    audioBtn.tabIndex = isVis ? 0 : -1;
    volumeInput.tabIndex = isVis ? 0 : -1;
    volumeInput.disabled = !isVis;

    audioBtn.setAttribute('aria-pressed', String(isActuallyUnmuted));
    audioBtn.classList.toggle('is-playing-sound', Boolean(isActuallyUnmuted && audioState.playing));
    audioBtn.classList.toggle('is-low-volume', Boolean(isActuallyUnmuted && effectiveVol < 0.48));

    audioLbl.textContent = isActuallyUnmuted
      ? i18n.t('portfolio.soundOn')
      : i18n.t('portfolio.soundOff');

    const pct = `${(effectiveVol * 100).toFixed(1)}%`;
    volumeDrawer.style.setProperty('--vol-pct', pct);
    volumeInput.value = String(effectiveVol.toFixed(2));
  }

  function dispatchUserVolume(rawSliderVal) {
    const nextVol = clamp01(rawSliderVal);
    const gain = sliderToPerceptualGain(nextVol);
    const isUnmuted = nextVol > 0.005;

    audioState.volume = nextVol;
    audioState.unmuted = isUnmuted;
    renderAudioState();

    if (volumeChangeHandler) {
      volumeChangeHandler(nextVol);
    }
    eventBus?.emit('audio:master-volume', {
      slider: nextVol,
      gain,
      muted: !isUnmuted,
    });
  }

  function computeSliderFromClientX(clientX) {
    const rect = volumeTrack.getBoundingClientRect();
    if (!rect.width) return audioState.volume;
    return clamp01((clientX - rect.left) / rect.width);
  }

  volumeDrawer.addEventListener('pointerdown', (e) => {
    if (!audioState.visible) return;
    e.preventDefault();
    e.stopPropagation();

    isDraggingVolume = true;
    audioGroup.classList.add('is-dragging');
    openVolumeDrawer();

    try {
      volumeDrawer.setPointerCapture(e.pointerId);
    } catch {}

    dispatchUserVolume(computeSliderFromClientX(e.clientX));
  });

  volumeDrawer.addEventListener('pointermove', (e) => {
    if (!isDraggingVolume) return;
    e.preventDefault();
    dispatchUserVolume(computeSliderFromClientX(e.clientX));
  });

  function endVolumeDrag(e) {
    if (!isDraggingVolume) return;
    isDraggingVolume = false;
    audioGroup.classList.remove('is-dragging');
    if (e?.pointerId !== undefined) {
      try {
        volumeDrawer.releasePointerCapture(e.pointerId);
      } catch {}
    }
    if (!isPointerInsideGroup) {
      scheduleCloseVolumeDrawer(240);
    }
  }

  volumeDrawer.addEventListener('pointerup', endVolumeDrag);
  volumeDrawer.addEventListener('pointercancel', endVolumeDrag);

  volumeInput.addEventListener('input', () => {
    if (isDraggingVolume) return;
    dispatchUserVolume(parseFloat(volumeInput.value));
  });

  volumeDrawer.addEventListener(
    'wheel',
    (e) => {
      if (!audioState.visible) return;
      e.preventDefault();
      e.stopPropagation();
      const step = e.deltaY < 0 ? 0.06 : -0.06;
      const baseVol = audioState.unmuted ? audioState.volume : 0;
      dispatchUserVolume(baseVol + step);
    },
    { passive: false }
  );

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
    setAudioControl({ visible, unmuted, playing, volume, onToggle, onVolumeChange } = {}) {
      if (typeof visible === 'boolean') audioState.visible = visible;
      if (typeof unmuted === 'boolean') audioState.unmuted = unmuted;
      if (typeof playing === 'boolean') audioState.playing = playing;
      if (typeof volume === 'number' && !isDraggingVolume) {
        audioState.volume = clamp01(volume);
      }
      if (onToggle !== undefined) {
        audioToggleHandler = onToggle;
        if (onToggle === null && onVolumeChange === undefined) {
          volumeChangeHandler = null;
        }
      }
      if (onVolumeChange !== undefined) volumeChangeHandler = onVolumeChange;
      renderAudioState();
    },
  };
}
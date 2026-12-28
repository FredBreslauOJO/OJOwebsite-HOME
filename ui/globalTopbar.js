import { createLanguageSelector } from '../design-system/components.js';
import { playSliderHoverSound, playSliderClickSound } from './uiAudio.js';

// Ordem editorial definida no briefing:
// 1. Experiência | 2. Sobre | 3. Portfólio | 4. Serviços (submenu) | 5. Contato
const NAV_ITEMS = [
  { name: 'experience', path: '/experience', i18nKey: 'nav.experience', desktopOnly: false },
  { name: 'about', path: '/about', i18nKey: 'nav.about', desktopOnly: false },
  { name: 'work', path: '/work', i18nKey: 'nav.work', desktopOnly: false },
  { name: 'services', path: '/services', i18nKey: 'nav.services', desktopOnly: false, hasServicesMenu: true },
  { name: 'contact', path: '/contact', i18nKey: 'nav.contact', desktopOnly: false },
];

const SERVICES_MENU_ITEMS = [
  {
    num: '01',
    path: '/experiential',
    title: {
      'pt-BR': 'Experiências Imersivas',
      en: 'Immersive Experiences',
    },
    sub: {
      'pt-BR': 'Ativações para eventos, feiras, shows e espaços interativos',
      en: 'Event activations, trade shows, concerts, and live spaces',
    },
  },
  {
    num: '02',
    path: '/cgi',
    title: {
      'pt-BR': 'Motion & CGI',
      en: 'Motion & CGI',
    },
    sub: {
      'pt-BR': 'Lançamentos de produto, animações 3D e filmes de campanha',
      en: 'Product launches, 3D animation, and campaign films',
    },
  },
  {
    num: '03',
    path: '/digital-products',
    title: {
      'pt-BR': 'Web',
      en: 'Web',
    },
    sub: {
      'pt-BR': 'Websites, aplicativos, game design e plataformas digitais 3D',
      en: 'Websites, mobile apps, game design, and 3D digital platforms',
    },
  },
  {
    num: '04',
    path: '/branding',
    title: {
      'pt-BR': 'Branding',
      en: 'Branding',
    },
    sub: {
      'pt-BR': 'Criação de identidade visual, rebranding e sistemas de marca',
      en: 'Visual identity creation, rebrands, and design systems',
    },
  },
];

const SERVICE_ROUTE_NAMES = new Set([
  'services',
  'lp-experiential',
  'lp-cgi',
  'lp-digital',
  'lp-branding',
]);

const SERVICE_ROUTE_PATHS = new Set([
  '/services',
  '/experiential',
  '/cgi',
  '/digital-products',
  '/websites',
  '/branding',
]);

function clamp01(v) {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.85));
}

export function sliderToPerceptualGain(sliderVal) {
  const s = clamp01(sliderVal);
  if (s <= 0.005) return 0;
  return Math.max(0, Math.min(1, Math.pow(s, 2.2)));
}

function resolveLangKey(i18n) {
  const raw = String(i18n?.locale || i18n?.current || document.documentElement.lang || 'pt-BR').toLowerCase();
  return raw.startsWith('pt') ? 'pt-BR' : 'en';
}

function resolveNavLabel(i18n, item) {
  const translated = i18n.t(item.i18nKey);
  if (translated && translated !== item.i18nKey) return translated;
  if (item.name === 'services') {
    return resolveLangKey(i18n) === 'pt-BR' ? 'Soluções' : 'Solutions';
  }
  return item.name;
}

export function createGlobalTopbar({ router, i18n, eventBus }) {
  const header = document.createElement('header');
  header.className = 'ojo-global-topbar';
  header.dataset.topbarTheme = 'dark';

  const buildDropdownItemsHTML = () => {
    const langKey = resolveLangKey(i18n);
    const currentPath =
      router.current?.basePath ||
      (router.current?.path || window.location.pathname || '').replace(/^\/pt(?=\/|$)/i, '') ||
      '/';
    const overviewLabel = langKey === 'pt-BR' ? 'Ver todas as soluções' : 'All solutions overview';
    const isOverviewCurrent = currentPath === '/services';

    const itemsHtml = SERVICES_MENU_ITEMS.map((srv) => {
      const isCurrent = currentPath === srv.path;
      return `
        <a
          href="${router.resolveHref(srv.path)}"
          class="ojo-gnav__drop-item ${isCurrent ? 'is-current' : ''}"
          data-drop-path="${srv.path}"
          role="menuitem"
          ${isCurrent ? 'aria-current="page"' : ''}
        >
          <span class="ojo-gnav__drop-num">${srv.num}</span>
          <span class="ojo-gnav__drop-body">
            <strong class="ojo-gnav__drop-title">${srv.title[langKey]}</strong>
            <span class="ojo-gnav__drop-sub">${srv.sub[langKey]}</span>
          </span>
          <span class="ojo-gnav__drop-arrow" aria-hidden="true">↗</span>
        </a>
      `;
    }).join('');

    return `
      ${itemsHtml}
      <a
        href="${router.resolveHref('/services')}"
        class="ojo-gnav__drop-item ojo-gnav__drop-item--all ${isOverviewCurrent ? 'is-current' : ''}"
        data-drop-path="/services"
        role="menuitem"
        ${isOverviewCurrent ? 'aria-current="page"' : ''}
      >
        <span class="ojo-gnav__drop-num">→</span>
        <span class="ojo-gnav__drop-body">
          <strong class="ojo-gnav__drop-title">${overviewLabel}</strong>
        </span>
      </a>
    `;
  };

  const buildMobileDrawerHTML = () => {
    const langKey = resolveLangKey(i18n);
    const currentPath =
      router.current?.basePath ||
      (router.current?.path || window.location.pathname || '').replace(/^\/pt(?=\/|$)/i, '') ||
      '/';
    const menuTitle = 'MENU';
    const closeLabel = langKey === 'pt-BR' ? 'Fechar menu' : 'Close menu';

    const primaryLinksHtml = NAV_ITEMS.map((item) => {
      const label = resolveNavLabel(i18n, item);
      const isCurrent = currentPath === item.path;
      return `
        <a
          href="${router.resolveHref(item.path)}"
          class="ojo-gnav__drawer-link ${isCurrent ? 'is-active' : ''}"
          data-drawer-path="${item.path}"
          ${isCurrent ? 'aria-current="page"' : ''}
        >${label}</a>
      `;
    }).join('');

    const practicesHtml = SERVICES_MENU_ITEMS.map((srv) => {
      const isCurrent = currentPath === srv.path;
      return `
        <a
          href="${router.resolveHref(srv.path)}"
          class="ojo-gnav__drawer-sublink ${isCurrent ? 'is-active' : ''}"
          data-drawer-path="${srv.path}"
          ${isCurrent ? 'aria-current="page"' : ''}
        >
          <span>${srv.num} · ${srv.title[langKey]}</span>
          <span aria-hidden="true">↗</span>
        </a>
      `;
    }).join('');

    return `
      <div class="ojo-gnav__drawer-backdrop" id="ojoDrawerBackdrop"></div>
      <aside class="ojo-gnav__drawer" id="ojoMobileDrawer" aria-label="${menuTitle}" aria-hidden="true">
        <div class="ojo-gnav__drawer-head">
          <span class="ojo-gnav__drawer-kicker">${menuTitle}</span>
          <button type="button" class="ojo-gnav__drawer-close" id="ojoDrawerClose" aria-label="${closeLabel}">×</button>
        </div>
        <nav class="ojo-gnav__drawer-nav">
          ${primaryLinksHtml}
        </nav>
        <div class="ojo-gnav__drawer-services">
          <span class="ojo-gnav__drawer-kicker">${resolveNavLabel(i18n, { name: 'services', i18nKey: 'nav.services' })}</span>
          <div class="ojo-gnav__drawer-sublist">
            ${practicesHtml}
          </div>
        </div>
      </aside>
    `;
  };

  const linksHtml = NAV_ITEMS.map((item) => {
    const label = resolveNavLabel(i18n, item);
    if (item.hasServicesMenu) {
      return `
        <div class="ojo-gnav__item ojo-gnav__item--has-menu" id="ojoServicesNavGroup">
          <button
            type="button"
            class="ojo-gnav__link ojo-gnav__link--has-caret"
            id="ojoServicesTrigger"
            data-nav-name="${item.name}"
            aria-haspopup="true"
            aria-expanded="false"
            aria-controls="ojoServicesDropdown"
            aria-label="Menu"
          >
            <span class="ojo-gnav__link-text">${label}</span>
            <span class="ojo-gnav__caret" aria-hidden="true">▾</span>
          </button>
          <div class="ojo-gnav__dropdown" id="ojoServicesDropdown" role="menu" aria-label="${label}">
            <div class="ojo-gnav__dropdown-list" id="ojoServicesDropdownList">
              ${buildDropdownItemsHTML()}
            </div>
          </div>
        </div>
      `;
    }

    return `
      <a
        href="${router.resolveHref(item.path)}"
        class="ojo-gnav__link"
        data-nav-name="${item.name}"
        data-nav-path="${item.path}"
        data-i18n="${item.i18nKey}"
      >${label}</a>
    `;
  }).join('');

  header.innerHTML = `
    <div class="ojo-gnav__inner">
      <button
        type="button"
        class="ojo-gnav__burger"
        id="ojoMobileBurger"
        aria-expanded="false"
        aria-controls="ojoMobileDrawer"
        aria-label="${i18n.t('nav.openServicesMenu')}"
      >
        <span class="ojo-gnav__burger-lines" aria-hidden="true"></span>
      </button>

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

    ${buildMobileDrawerHTML()}
  `;

  const langSlot = header.querySelector('#ojoGlobalLangSlot');
  const language = createLanguageSelector({ i18n });
  const mobileNav = window.matchMedia('(max-width: 860px), (max-width: 1024px) and (max-height: 540px)');
  function placeLanguage() {
    if (mobileNav.matches) header.querySelector('.ojo-gnav__drawer-head').insertBefore(language, header.querySelector('#ojoDrawerClose'));
    else langSlot.appendChild(language);
  }
  placeLanguage();

  const brandEl = header.querySelector('#ojoGlobalBrand');
  const linkEls = Array.from(header.querySelectorAll('a.ojo-gnav__link'));
  const servicesGroup = header.querySelector('#ojoServicesNavGroup');
  const servicesTrigger = header.querySelector('#ojoServicesTrigger');
  const servicesDropdown = header.querySelector('#ojoServicesDropdown');
  const servicesDropdownList = header.querySelector('#ojoServicesDropdownList');

  const burgerBtn = header.querySelector('#ojoMobileBurger');

  const audioGroup = header.querySelector('#ojoGlobalAudioGroup');
  const volumeDrawer = header.querySelector('#ojoGlobalVolumeDrawer');
  const volumeTrack = header.querySelector('#ojoGlobalVolumeTrack');
  const volumeInput = header.querySelector('#ojoGlobalVolumeInput');
  const audioBtn = header.querySelector('#ojoGlobalAudioBtn');
  const audioLbl = header.querySelector('#ojoGlobalAudioLabel');

  let brandClickTimer = null;
  let hoverCloseTimer = null;
  let servicesCloseTimer = null;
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

  function setMobileDrawerOpen(open) {
    const isOpen = Boolean(open);
    if (!isOpen && header.querySelector('#ojoMobileDrawer')?.contains(document.activeElement)) {
      burgerBtn?.focus({ preventScroll: true });
    }
    header.classList.toggle('is-drawer-open', isOpen);
    document.body.classList.toggle('ojo-mobile-menu-open', isOpen);
    burgerBtn?.setAttribute('aria-expanded', String(isOpen));
    if (isOpen) {
      const panel = header.querySelector('#ojoMobileDrawer');
      panel.scrollTop = 0;
      panel.querySelectorAll('[data-drawer-path]').forEach(link => {
        const active = link.dataset.drawerPath === router.current?.path;
        link.classList.toggle('is-active', active);
        if (active) link.setAttribute('aria-current','page');
        else link.removeAttribute('aria-current');
      });
    }
    header.querySelector('#ojoMobileDrawer')?.setAttribute('aria-hidden', String(!isOpen));
  }

  function bindDrawerEvents() {
    const backdrop = header.querySelector('#ojoDrawerBackdrop');
    const drawer = header.querySelector('#ojoMobileDrawer');
    header.querySelector('#ojoDrawerClose')?.addEventListener('click', () => {
      playSliderClickSound();
      setMobileDrawerOpen(false);
    });
    backdrop?.addEventListener('click', () => setMobileDrawerOpen(false));
    drawer?.querySelectorAll('[data-drawer-path]').forEach((lnk) => {
      lnk.addEventListener('click', (e) => {
        e.preventDefault();
        playSliderClickSound();
        setMobileDrawerOpen(false);
        const targetPath = lnk.dataset.drawerPath;
        if (targetPath === '/experience' && router.current?.name === 'experience') {
          eventBus?.emit('ui:navigate', { index: 0 });
          return;
        }
        router.navigate(targetPath);
      });
    });
  }

  mobileNav.addEventListener('change', e => {
    placeLanguage();
    if (!e.matches) setMobileDrawerOpen(false);
  });

  burgerBtn?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    playSliderClickSound();
    setMobileDrawerOpen(!header.classList.contains('is-drawer-open'));
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && header.classList.contains('is-drawer-open')) {
      e.stopImmediatePropagation();
      setMobileDrawerOpen(false);
    }
  });

  bindDrawerEvents();

  function openServicesMenu() {
    if (!servicesGroup) return;
    clearTimeout(servicesCloseTimer);
    servicesGroup.classList.add('is-open');
    servicesTrigger?.setAttribute('aria-expanded', 'true');
    servicesTrigger?.setAttribute('aria-label', i18n.t('nav.closeServicesMenu'));
  }

  function closeServicesMenu(delayMs = 150) {
    if (!servicesGroup) return;
    clearTimeout(servicesCloseTimer);
    servicesCloseTimer = setTimeout(() => {
      servicesGroup.classList.remove('is-open');
      servicesTrigger?.setAttribute('aria-expanded', 'false');
      servicesTrigger?.setAttribute('aria-label', i18n.t('nav.openServicesMenu'));
    }, delayMs);
  }

  function toggleServicesMenu() {
    if (!servicesGroup) return;
    if (servicesGroup.classList.contains('is-open')) {
      closeServicesMenu(0);
    } else {
      openServicesMenu();
    }
  }

  function bindDropdownLinks() {
    if (!servicesDropdownList) return;
    servicesDropdownList.querySelectorAll('[data-drop-path]').forEach((itemLink) => {
      itemLink.addEventListener('pointerenter', () => playSliderHoverSound());
      itemLink.addEventListener('click', (e) => {
        e.preventDefault();
        playSliderClickSound();
        closeServicesMenu(0);
        router.navigate(itemLink.dataset.dropPath);
      });
    });
  }
  bindDropdownLinks();

  if (servicesGroup && servicesTrigger) {
    servicesTrigger.addEventListener('pointerenter', () => playSliderHoverSound());
    servicesTrigger.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      playSliderClickSound();
      toggleServicesMenu();
    });

    servicesTrigger.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        openServicesMenu();
        servicesDropdownList?.querySelector('[data-drop-path]')?.focus();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeServicesMenu(0);
      }
    });

    servicesDropdown?.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeServicesMenu(0);
        servicesTrigger.focus();
      }
    });

    servicesGroup.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      openServicesMenu();
    });
    servicesGroup.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'touch') return;
      closeServicesMenu(170);
    });
    servicesGroup.addEventListener('focusout', (e) => {
      if (!servicesGroup.contains(e.relatedTarget)) {
        closeServicesMenu(100);
      }
    });

    document.addEventListener('pointerdown', (e) => {
      if (!servicesGroup.contains(e.target)) {
        closeServicesMenu(0);
      }
    });
  }

  brandEl.addEventListener('pointerenter', () => playSliderHoverSound());
  brandEl.addEventListener('click', (e) => {
    e.preventDefault();
    closeServicesMenu(0);
    setMobileDrawerOpen(false);
    brandEl.classList.add('is-clicked');
    clearTimeout(brandClickTimer);
    brandClickTimer = setTimeout(() => brandEl.classList.remove('is-clicked'), 850);
    router.navigate('/');
  });

  linkEls.forEach((link) => {
    link.addEventListener('pointerenter', () => playSliderHoverSound());
    link.addEventListener('click', (e) => {
      e.preventDefault();
      closeServicesMenu(0);
      setMobileDrawerOpen(false);
      const targetPath = link.dataset.navPath;
      if (targetPath === '/experience' && router.current?.name === 'experience') {
        eventBus?.emit('ui:navigate', { index: 0 });
        return;
      }
      router.navigate(targetPath);
    });
  });

  language.querySelectorAll('button').forEach((btn) => {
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
    const srvTxt = servicesTrigger?.querySelector('.ojo-gnav__link-text');
    if (srvTxt) {
      const srvDef = NAV_ITEMS.find((n) => n.name === 'services');
      srvTxt.textContent = resolveNavLabel(i18n, srvDef);
    }
    if (servicesDropdown) {
      const srvDef = NAV_ITEMS.find((n) => n.name === 'services');
      servicesDropdown.setAttribute('aria-label', resolveNavLabel(i18n, srvDef));
    }
    if (servicesDropdownList) {
      servicesDropdownList.innerHTML = buildDropdownItemsHTML();
      bindDropdownLinks();
    }
    const wasOpen = header.classList.contains('is-drawer-open');
    const backdrop = header.querySelector('#ojoDrawerBackdrop');
    const drawer = header.querySelector('#ojoMobileDrawer');
    if (backdrop && drawer) {
      const containerTmp = document.createElement('div');
      containerTmp.innerHTML = buildMobileDrawerHTML();
      backdrop.replaceWith(containerTmp.firstElementChild);
      drawer.replaceWith(containerTmp.lastElementChild);
      placeLanguage();
      bindDrawerEvents();
      setMobileDrawerOpen(wasOpen);
    }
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
      const currentPath =
      router.current?.basePath ||
      (router.current?.path || window.location.pathname || '').replace(/^\/pt(?=\/|$)/i, '') ||
      '/';
      let normalized = routeName === 'case-detail' ? 'work' : routeName;
      if (SERVICE_ROUTE_NAMES.has(routeName) || SERVICE_ROUTE_PATHS.has(currentPath)) {
        normalized = 'services';
      }

      header.querySelectorAll('.ojo-gnav__link').forEach((lnk) => {
        const active = lnk.dataset.navName === normalized;
        lnk.classList.toggle('is-active', active);
        if (active) lnk.setAttribute('aria-current', 'page');
        else lnk.removeAttribute('aria-current');
      });

      if (servicesDropdownList) {
        servicesDropdownList.innerHTML = buildDropdownItemsHTML();
        bindDropdownLinks();
      }
      setMobileDrawerOpen(false);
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
import { playSliderHoverSound, playSliderClickSound } from './uiAudio.js';
import { resolveLocalizedChapter } from './uiConfig.js';
import { i18n } from '../i18n/index.js';

export const SCROLLBAR_PARAMS = {
  svgWidth: 160,
  padTopRatio: 0.14,
  padBotRatio: 0.88,
  basePullLeft: 30,
  velocityBoost: 20,
  sigma: 58,
  hoverPull: 12,
  mainOmega: 11.5,
  echoOmega: 5.2,
};

export function mountCurvedScrollbar({ host, chapters, eventBus, onSelectIndex }) {
  const compact = window.matchMedia('(max-width: 860px), (max-width: 1024px) and (max-height: 540px)');
  const wrapper = document.createElement('div');
  wrapper.className = 'ojo-scrollbar';
  // Evita bloquear toques na cena 3D em ecrãs estreitos; apenas a faixa ativa e os números capturam eventos
  wrapper.style.pointerEvents = 'none';

  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'ojo-scrollbar-svg');
  svg.style.pointerEvents = 'none';

  const pathEcho = document.createElementNS(ns, 'path');
  pathEcho.setAttribute('class', 'ojo-scroll-path-echo');

  const pathMain = document.createElementNS(ns, 'path');
  pathMain.setAttribute('class', 'ojo-scroll-path-main');

  const activeDot = document.createElementNS(ns, 'circle');
  activeDot.setAttribute('class', 'ojo-scroll-dot');
  activeDot.setAttribute('r', '2.6');

  // Faixa dedicada de toque/arrasto junto à margem direita (48px mobile / 84px desktop)
  const hitStrip = document.createElementNS(ns, 'rect');
  hitStrip.setAttribute('fill', 'transparent');
  hitStrip.style.pointerEvents = 'auto';
  hitStrip.style.touchAction = 'none';

  svg.append(pathEcho, pathMain, activeDot, hitStrip);
  wrapper.appendChild(svg);

  const labelsLayer = document.createElement('div');
  labelsLayer.className = 'ojo-scroll-labels';

  let hoveredIdx = -1;
  let lastSoundHoverIdx = -1;
  let lastDragIdx = -1;
  const maxIdx = Math.max(1, chapters.length - 1);

  const labelItems = chapters.map((rawCh, idx) => {
    const loc = resolveLocalizedChapter(rawCh);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ojo-scroll-num';
    btn.textContent = rawCh.num;
    btn.setAttribute('aria-label', loc.hoverLabel || loc.title);
    btn.style.touchAction = 'manipulation';

    const hoverTag = document.createElement('span');
    hoverTag.className = 'ojo-scroll-hover-label';
    hoverTag.textContent = loc.hoverLabel || loc.title;

    btn.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      hoveredIdx = idx;
      if (lastSoundHoverIdx !== idx) {
        lastSoundHoverIdx = idx;
        playSliderHoverSound();
      }
    });

    btn.addEventListener('pointerleave', () => {
      if (hoveredIdx === idx) hoveredIdx = -1;
    });

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      playSliderClickSound();
      onSelectIndex(idx);
    });

    labelsLayer.append(btn, hoverTag);
    return { btn, hoverTag, rawCh };
  });

  const offLang = i18n.onChange(() => {
    if (!host.isConnected) return;
    labelItems.forEach(({ btn, hoverTag, rawCh }) => {
      const loc = resolveLocalizedChapter(rawCh);
      const label = loc.hoverLabel || loc.title;
      hoverTag.textContent = label;
      btn.setAttribute('aria-label', label);
    });
  });

  wrapper.appendChild(labelsLayer);
  host.appendChild(wrapper);

  let winW = document.documentElement.clientWidth || window.innerWidth;
  let winH = window.innerHeight;
  let targetProgress = 0;
  let mainProg = 0, mainVel = 0;
  let echoProg = 0, echoVel = 0;
  let hoverY = null, hoverWeight = 0;
  let trackHoverIdx = -1;
  let isDragging = false;

  function getAxisRightPx() {
    return Math.max(18, 2 * (winW / 80));
  }

  function syncHitStrip() {
    const isNarrow = winW <= 860;
    const hitWidth = isNarrow ? 52 : 86;
    hitStrip.setAttribute('x', String(SCROLLBAR_PARAMS.svgWidth - hitWidth));
    hitStrip.setAttribute('y', '0');
    hitStrip.setAttribute('width', String(hitWidth));
    hitStrip.setAttribute('height', String(winH));
  }

  const offTrans = eventBus.on('transition:start', ({ to }) => {
    if (!host.isConnected) return;
    if (to && typeof to.index === 'number') {
      targetProgress = to.index / maxIdx;
    }
  });

  const offStage = eventBus.on('stage:active', ({ index }) => {
    if (!host.isConnected) return;
    if (!isDragging && typeof index === 'number') {
      targetProgress = index / maxIdx;
    }
  });

  const onResize = () => {
    if (!host.isConnected) return;
    winW = document.documentElement.clientWidth || window.innerWidth;
    winH = window.innerHeight;
    svg.setAttribute('viewBox', `0 0 ${SCROLLBAR_PARAMS.svgWidth} ${winH}`);
    syncHitStrip();
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 90), { passive: true });
  svg.setAttribute('viewBox', `0 0 ${SCROLLBAR_PARAMS.svgWidth} ${winH}`);
  syncHitStrip();

  function indexFromClientY(clientY) {
    const topY = winH * SCROLLBAR_PARAMS.padTopRatio;
    const botY = winH * SCROLLBAR_PARAMS.padBotRatio;
    const p = Math.max(0, Math.min(1, (clientY - topY) / Math.max(1, botY - topY)));
    return Math.round(p * maxIdx);
  }

  hitStrip.addEventListener('pointermove', (e) => {
    const isTouch = e.pointerType === 'touch';
    if (!isTouch || isDragging) {
      hoverY = e.clientY;
    }

    const topY = winH * SCROLLBAR_PARAMS.padTopRatio;
    const botY = winH * SCROLLBAR_PARAMS.padBotRatio;
    const trackLen = botY - topY;

    const rect = wrapper.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const baseX = SCROLLBAR_PARAMS.svgWidth - getAxisRightPx();
    const isNearTrackX = localX >= baseX - (winW <= 860 ? 48 : 72);

    let nearest = -1;
    if (!isTouch && isNearTrackX) {
      let minD = 22;
      for (let i = 0; i < labelItems.length; i++) {
        const yItem = topY + (i / maxIdx) * trackLen;
        const d = Math.abs(e.clientY - yItem);
        if (d < minD) {
          minD = d;
          nearest = i;
        }
      }
    }
    trackHoverIdx = nearest;

    const currentActiveHover = hoveredIdx >= 0 ? hoveredIdx : trackHoverIdx;
    if (!isTouch && currentActiveHover !== lastSoundHoverIdx) {
      if (currentActiveHover >= 0 && !isDragging) {
        playSliderHoverSound();
      }
      lastSoundHoverIdx = currentActiveHover;
    }

    if (isDragging) {
      const p = Math.max(0, Math.min(1, (e.clientY - topY) / Math.max(1, trackLen)));
      targetProgress = p;
      const dragIdx = Math.round(p * maxIdx);
      if (dragIdx !== lastDragIdx) {
        lastDragIdx = dragIdx;
        playSliderHoverSound();
        onSelectIndex(dragIdx);
      }
    }
  });

  hitStrip.addEventListener('pointerleave', () => {
    if (!isDragging) {
      hoverY = null;
      trackHoverIdx = -1;
      lastSoundHoverIdx = -1;
    }
  });

  hitStrip.addEventListener('pointerdown', (e) => {
    isDragging = true;
    hoverY = e.clientY;
    try {
      hitStrip.setPointerCapture(e.pointerId);
    } catch {}
    const chosenIdx = indexFromClientY(e.clientY);
    lastDragIdx = chosenIdx;
    targetProgress = chosenIdx / maxIdx;
    playSliderClickSound();
    onSelectIndex(chosenIdx);
  });

  function endDrag(e) {
    if (!isDragging) return;
    isDragging = false;
    lastDragIdx = -1;
    if (e?.pointerId !== undefined) {
      try {
        hitStrip.releasePointerCapture(e.pointerId);
      } catch {}
    }
    if (e?.pointerType === 'touch') {
      hoverY = null;
      trackHoverIdx = -1;
    }
    const snappedIdx = Math.round(targetProgress * maxIdx);
    targetProgress = snappedIdx / maxIdx;
    onSelectIndex(snappedIdx);
  }

  hitStrip.addEventListener('pointerup', endDrag);
  hitStrip.addEventListener('pointercancel', endDrag);

  function stepSpring(val, vel, goal, omega, dt) {
    const exp = Math.exp(-omega * dt);
    const d = val - goal;
    const c = vel + omega * d;
    return [goal + (d + c * dt) * exp, (vel - c * omega * dt) * exp];
  }

  let lastTime = performance.now();
  let settled = false;
  let lastHoverY, lastLabel, lastWidth, lastHeight, lastTarget;

  function animateLoop(now) {
    if (!host.isConnected && now - lastTime > 500) {
      offLang?.();
      offTrans?.();
      offStage?.();
      window.removeEventListener('resize', onResize);
      return;
    }
    requestAnimationFrame(animateLoop);

    if (compact.matches && host.matches('#ojoUiShell, .az-scrollbar-layer, .lp-scrollbar-layer')) return;
    const isExp = document.body.classList.contains('is-experience-route');
    const isAboutZ = document.body.classList.contains('is-spatial-about-active');
    const isLpZ = document.body.classList.contains('is-spatial-lp-active');
    if (!isExp && !isAboutZ && !isLpZ) return;

    const showHoverIdx = hoveredIdx >= 0 ? hoveredIdx : trackHoverIdx;
    if (
      settled &&
      lastTarget === targetProgress &&
      lastHoverY === hoverY &&
      lastLabel === showHoverIdx &&
      lastWidth === winW &&
      lastHeight === winH
    ) {
      lastTime = now;
      return;
    }

    const dt = Math.min(Math.max((now - lastTime) / 1000, 1 / 240), 0.05);
    lastTime = now;

    [mainProg, mainVel] = stepSpring(mainProg, mainVel, targetProgress, SCROLLBAR_PARAMS.mainOmega, dt);
    [echoProg, echoVel] = stepSpring(echoProg, echoVel, targetProgress, SCROLLBAR_PARAMS.echoOmega, dt);

    hoverWeight += ((hoverY !== null ? 1 : 0) - hoverWeight) * (1 - Math.exp(-dt * 8));

    const goal = hoverY === null ? 0 : 1;
    settled =
      Math.abs(mainProg - targetProgress) * winH < 0.01 &&
      Math.abs(echoProg - targetProgress) * winH < 0.01 &&
      Math.abs(mainVel) + Math.abs(echoVel) < 0.0001 &&
      Math.abs(hoverWeight - goal) < 0.0005;
    if (settled) {
      mainProg = echoProg = targetProgress;
      mainVel = echoVel = 0;
      hoverWeight = goal;
      lastTarget = targetProgress;
      lastWidth = winW;
      lastHeight = winH;
      lastHoverY = hoverY;
      lastLabel = showHoverIdx;
    }

    const W = SCROLLBAR_PARAMS.svgWidth;
    const isNarrow = winW <= 860;
    const axisRightPx = getAxisRightPx();
    const baseX = W - axisRightPx;

    const topY = winH * SCROLLBAR_PARAMS.padTopRatio;
    const botY = winH * SCROLLBAR_PARAMS.padBotRatio;
    const trackLen = botY - topY;

    const centerMainY = topY + mainProg * trackLen;
    const centerEchoY = topY + echoProg * trackLen;

    const pullScale = isNarrow ? 0.68 : 1.0;
    const speedFactor = Math.min(1.4, Math.abs(mainVel) * 0.9);
    const ampMain = (SCROLLBAR_PARAMS.basePullLeft + speedFactor * SCROLLBAR_PARAMS.velocityBoost) * pullScale;
    const ampEcho = ampMain * 0.56;
    const sigma = isNarrow ? SCROLLBAR_PARAMS.sigma * 0.84 : SCROLLBAR_PARAMS.sigma;
    const twoSigmaSq = 2 * sigma * sigma;
    const twoEchoSigmaSq = 2 * (sigma * 1.42) * (sigma * 1.42);

    const sampleStep = 6;
    let dMain = '';
    let dEcho = '';

    for (let y = 0; y <= winH; y += sampleStep) {
      const dyM = y - centerMainY;
      const gaussM = ampMain * Math.exp(-(dyM * dyM) / twoSigmaSq);

      let gaussHover = 0;
      if (hoverWeight > 0.01 && hoverY !== null) {
        const dyH = y - hoverY;
        gaussHover =
          SCROLLBAR_PARAMS.hoverPull *
          pullScale *
          hoverWeight *
          Math.exp(-(dyH * dyH) / (twoSigmaSq * 0.55));
      }

      const dyE = y - centerEchoY;
      const gaussE = ampEcho * Math.exp(-(dyE * dyE) / twoEchoSigmaSq) * Math.cos(dyE * 0.018);

      const xM = (baseX - gaussM - gaussHover).toFixed(2);
      const xE = (baseX - gaussE).toFixed(2);

      dMain += y === 0 ? `M ${xM} ${y}` : ` L ${xM} ${y}`;
      dEcho += y === 0 ? `M ${xE} ${y}` : ` L ${xE} ${y}`;
    }

    pathMain.setAttribute('d', dMain);
    pathEcho.setAttribute('d', dEcho);

    activeDot.setAttribute('cx', baseX.toFixed(2));
    activeDot.setAttribute('cy', centerMainY.toFixed(2));

    labelItems.forEach(({ btn, hoverTag }, idx) => {
      const yItem = topY + (idx / maxIdx) * trackLen;
      const dy = yItem - centerMainY;
      const influence = Math.exp(-(dy * dy) / (twoSigmaSq * 0.72));

      let hoverInf = 0;
      if (hoverWeight > 0.01 && hoverY !== null) {
        const dyH = yItem - hoverY;
        hoverInf = hoverWeight * Math.exp(-(dyH * dyH) / (twoSigmaSq * 0.55));
      }

      const pullX =
        ampMain * Math.exp(-(dy * dy) / twoSigmaSq) + SCROLLBAR_PARAMS.hoverPull * pullScale * hoverInf;
      const xItem = baseX - pullX - (isNarrow ? 11 : 14);
      const scale = 1.0 + influence * (isNarrow ? 0.45 : 0.62);
      const opacity = 0.68 + influence * 0.32;

      btn.style.transform = `translate3d(${xItem.toFixed(1)}px, ${yItem.toFixed(1)}px, 0) translate(-50%, -50%) rotate(-90deg) scale(${scale.toFixed(3)})`;
      btn.style.opacity = opacity.toFixed(2);
      btn.classList.toggle('is-peak', influence > 0.65);

      hoverTag.style.transform = `translate3d(${(xItem - 16).toFixed(1)}px, ${yItem.toFixed(1)}px, 0) translate(-100%, -50%)`;
      hoverTag.classList.toggle('is-visible', !isNarrow && idx === showHoverIdx);
    });
  }

  requestAnimationFrame(animateLoop);
}
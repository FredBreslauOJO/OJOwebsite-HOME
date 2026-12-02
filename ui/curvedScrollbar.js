// Parâmetros originais intactos da curva:
export const SCROLLBAR_PARAMS = {
  svgWidth: 160,
  padTopRatio: 0.14,      // Onde começa a numeração no topo (% da tela)
  padBotRatio: 0.88,      // Onde termina a numeração embaixo (% da tela)
  basePullLeft: 30,       // Amplitude da barriga da curva p/ a esquerda (px)
  velocityBoost: 20,      // Expansão extra da barriga durante rolagem rápida
  sigma: 58,              // Largura/abertura vertical da curva Gaussiana (px)
  hoverPull: 12,          // Ondulação sutil atraída pelo cursor do mouse
  mainOmega: 11.5,        // Velocidade da mola da curva principal
  echoOmega: 5.2,         // Atraso orgânico da 2ª linha de eco
};

export function mountCurvedScrollbar({ host, chapters, onSelectIndex }) {
  const wrapper = document.createElement('div');
  wrapper.className = 'ojo-scrollbar';

  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'ojo-scrollbar-svg');

  const pathEcho = document.createElementNS(ns, 'path');
  pathEcho.setAttribute('class', 'ojo-scroll-path-echo');

  const pathMain = document.createElementNS(ns, 'path');
  pathMain.setAttribute('class', 'ojo-scroll-path-main');

  const activeDot = document.createElementNS(ns, 'circle');
  activeDot.setAttribute('class', 'ojo-scroll-dot');
  activeDot.setAttribute('r', '2.6');

  svg.append(pathEcho, pathMain, activeDot);
  wrapper.appendChild(svg);

  const labelsLayer = document.createElement('div');
  labelsLayer.className = 'ojo-scroll-labels';

  let hoveredIdx = -1;

  const labelItems = chapters.map((ch, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ojo-scroll-num';
    btn.textContent = ch.num;

    // Rótulo discreto em Azo Mono separado do botão para não alterar a posição do número
    const hoverTag = document.createElement('span');
    hoverTag.className = 'ojo-scroll-hover-label';
    hoverTag.textContent = ch.hoverLabel || ch.title;

    btn.addEventListener('pointerenter', () => {
      hoveredIdx = idx;
    });
    btn.addEventListener('pointerleave', () => {
      if (hoveredIdx === idx) hoveredIdx = -1;
    });
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      onSelectIndex(idx);
    });

    labelsLayer.append(btn, hoverTag);
    return { btn, hoverTag };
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

  function readScrollProgress() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    targetProgress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
  }

  window.addEventListener('scroll', readScrollProgress, { passive: true });
  window.addEventListener('resize', () => {
    winW = document.documentElement.clientWidth || window.innerWidth;
    winH = window.innerHeight;
    svg.setAttribute('viewBox', `0 0 ${SCROLLBAR_PARAMS.svgWidth} ${winH}`);
    readScrollProgress();
  });
  svg.setAttribute('viewBox', `0 0 ${SCROLLBAR_PARAMS.svgWidth} ${winH}`);
  readScrollProgress();

  wrapper.addEventListener('pointermove', (e) => {
    hoverY = e.clientY;
    const topY = winH * SCROLLBAR_PARAMS.padTopRatio;
    const botY = winH * SCROLLBAR_PARAMS.padBotRatio;
    const trackLen = botY - topY;

    // Detecta proximidade ao passar o mouse pela linha para revelar o nome da seção
    const count = Math.max(1, labelItems.length - 1);
    let nearest = -1;
    let minD = 22;
    for (let i = 0; i < labelItems.length; i++) {
      const yItem = topY + (i / count) * trackLen;
      const d = Math.abs(e.clientY - yItem);
      if (d < minD) {
        minD = d;
        nearest = i;
      }
    }
    trackHoverIdx = nearest;

    if (isDragging) {
      const p = Math.max(0, Math.min(1, (e.clientY - topY) / trackLen));
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: p * maxScroll, behavior: 'auto' });
    }
  });

  wrapper.addEventListener('pointerleave', () => {
    hoverY = null;
    trackHoverIdx = -1;
  });

  svg.addEventListener('pointerdown', (e) => {
    isDragging = true;
    svg.setPointerCapture(e.pointerId);
    const topY = winH * SCROLLBAR_PARAMS.padTopRatio;
    const botY = winH * SCROLLBAR_PARAMS.padBotRatio;
    const p = Math.max(0, Math.min(1, (e.clientY - topY) / (botY - topY)));
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: p * maxScroll, behavior: 'smooth' });
  });

  svg.addEventListener('pointerup', (e) => {
    isDragging = false;
    svg.releasePointerCapture(e.pointerId);
  });

  function stepSpring(val, vel, goal, omega, dt) {
    const exp = Math.exp(-omega * dt);
    const d = val - goal;
    const c = vel + omega * d;
    return [goal + (d + c * dt) * exp, (vel - c * omega * dt) * exp];
  }

  let lastTime = performance.now();

  function animateLoop(now) {
    requestAnimationFrame(animateLoop);
    const dt = Math.min(Math.max((now - lastTime) / 1000, 1 / 240), 0.05);
    lastTime = now;

    [mainProg, mainVel] = stepSpring(mainProg, mainVel, targetProgress, SCROLLBAR_PARAMS.mainOmega, dt);
    [echoProg, echoVel] = stepSpring(echoProg, echoVel, targetProgress, SCROLLBAR_PARAMS.echoOmega, dt);

    hoverWeight += ((hoverY !== null ? 1 : 0) - hoverWeight) * (1 - Math.exp(-dt * 8));

    const W = SCROLLBAR_PARAMS.svgWidth;
    // Alinha a linha reta exatamente a 2u da direita (= coluna 78u, centro exato do menu hambúrguer!)
    const axisRightPx = 2 * (winW / 80);
    const baseX = W - axisRightPx;

    const topY = winH * SCROLLBAR_PARAMS.padTopRatio;
    const botY = winH * SCROLLBAR_PARAMS.padBotRatio;
    const trackLen = botY - topY;

    const centerMainY = topY + mainProg * trackLen;
    const centerEchoY = topY + echoProg * trackLen;

    const speedFactor = Math.min(1.4, Math.abs(mainVel) * 0.9);
    const ampMain = SCROLLBAR_PARAMS.basePullLeft + speedFactor * SCROLLBAR_PARAMS.velocityBoost;
    const ampEcho = ampMain * 0.56;
    const sigma = SCROLLBAR_PARAMS.sigma;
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
        gaussHover = SCROLLBAR_PARAMS.hoverPull * hoverWeight * Math.exp(-(dyH * dyH) / (twoSigmaSq * 0.55));
      }

      const dyE = y - centerEchoY;
      const gaussE = ampEcho * Math.exp(-(dyE * dyE) / twoEchoSigmaSq) * Math.cos(dyE * 0.018);

      const xM = (baseX - gaussM - gaussHover).toFixed(2);
      const xE = (baseX - gaussE).toFixed(2);

      dMain += (y === 0 ? `M ${xM} ${y}` : ` L ${xM} ${y}`);
      dEcho += (y === 0 ? `M ${xE} ${y}` : ` L ${xE} ${y}`);
    }

    pathMain.setAttribute('d', dMain);
    pathEcho.setAttribute('d', dEcho);

    activeDot.setAttribute('cx', baseX.toFixed(2));
    activeDot.setAttribute('cy', centerMainY.toFixed(2));

    const showHoverIdx = hoveredIdx >= 0 ? hoveredIdx : trackHoverIdx;
    const count = Math.max(1, labelItems.length - 1);

    labelItems.forEach(({ btn, hoverTag }, idx) => {
      const yItem = topY + (idx / count) * trackLen;
      const dy = yItem - centerMainY;
      const influence = Math.exp(-(dy * dy) / (twoSigmaSq * 0.72));

      let hoverInf = 0;
      if (hoverWeight > 0.01 && hoverY !== null) {
        const dyH = yItem - hoverY;
        hoverInf = hoverWeight * Math.exp(-(dyH * dyH) / (twoSigmaSq * 0.55));
      }

      const pullX = ampMain * Math.exp(-(dy * dy) / twoSigmaSq) + SCROLLBAR_PARAMS.hoverPull * hoverInf;
      const xItem = baseX - pullX - 14;
      const scale = 1.0 + influence * 0.62;
      const opacity = 0.42 + influence * 0.58;

      btn.style.transform = `translate3d(${xItem.toFixed(1)}px, ${yItem.toFixed(1)}px, 0) translate(-50%, -50%) rotate(-90deg) scale(${scale.toFixed(3)})`;
      btn.style.opacity = opacity.toFixed(2);
      btn.classList.toggle('is-peak', influence > 0.65);

      // Posiciona o texto em Azo Mono à esquerda do número sem tocar no botão
      hoverTag.style.transform = `translate3d(${(xItem - 16).toFixed(1)}px, ${yItem.toFixed(1)}px, 0) translate(-100%, -50%)`;
      hoverTag.classList.toggle('is-visible', idx === showHoverIdx);
    });
  }

  requestAnimationFrame(animateLoop);
}
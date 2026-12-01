// Ajuste fino imediato da física e desenho da curva:
export const SCROLLBAR_PARAMS = {
  svgWidth: 120,
  rightMargin: 24,        // Distância da linha reta até a borda direita da janela (px)
  padTopRatio: 0.14,      // Onde começa a linha no topo (% da tela)
  padBotRatio: 0.88,      // Onde termina a linha embaixo (% da tela)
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

  // Linha de eco secundária (mais suave e aberta) + Linha principal + Ponto focal
  const pathEcho = document.createElementNS(ns, 'path');
  pathEcho.setAttribute('class', 'ojo-scroll-path-echo');

  const pathMain = document.createElementNS(ns, 'path');
  pathMain.setAttribute('class', 'ojo-scroll-path-main');

  const activeDot = document.createElementNS(ns, 'circle');
  activeDot.setAttribute('class', 'ojo-scroll-dot');
  activeDot.setAttribute('r', '2.6');

  svg.append(pathEcho, pathMain, activeDot);
  wrapper.appendChild(svg);

  // Rótulos 01 .. 07 que acompanham a deformação da curva
  const labelsLayer = document.createElement('div');
  labelsLayer.className = 'ojo-scroll-labels';
  const labelItems = chapters.map((ch, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ojo-scroll-num';
    btn.textContent = ch.num;
    btn.title = ch.title;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      onSelectIndex(idx);
    });
    labelsLayer.appendChild(btn);
    return btn;
  });
  wrapper.appendChild(labelsLayer);
  host.appendChild(wrapper);

  // Estado Físico de Molas
  let winH = window.innerHeight;
  let targetProgress = 0;
  let mainProg = 0, mainVel = 0;
  let echoProg = 0, echoVel = 0;
  let hoverY = null, hoverWeight = 0;
  let isDragging = false;

  function readScrollProgress() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    targetProgress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
  }

  window.addEventListener('scroll', readScrollProgress, { passive: true });
  window.addEventListener('resize', () => {
    winH = window.innerHeight;
    svg.setAttribute('viewBox', `0 0 ${SCROLLBAR_PARAMS.svgWidth} ${winH}`);
    readScrollProgress();
  });
  svg.setAttribute('viewBox', `0 0 ${SCROLLBAR_PARAMS.svgWidth} ${winH}`);
  readScrollProgress();

  // Interação de Hover Magnético e Arrasto (Scrubbing)
  wrapper.addEventListener('pointermove', (e) => {
    hoverY = e.clientY;
    if (isDragging) {
      const topY = winH * SCROLLBAR_PARAMS.padTopRatio;
      const botY = winH * SCROLLBAR_PARAMS.padBotRatio;
      const p = Math.max(0, Math.min(1, (e.clientY - topY) / (botY - topY)));
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: p * maxScroll, behavior: 'auto' });
    }
  });

  wrapper.addEventListener('pointerleave', () => {
    hoverY = null;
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
    const baseX = W - SCROLLBAR_PARAMS.rightMargin;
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
      // Leve inflexão S-wave na linha secundária igual à referência OJO
      const gaussE = ampEcho * Math.exp(-(dyE * dyE) / twoEchoSigmaSq) * Math.cos(dyE * 0.018);

      const xM = (baseX - gaussM - gaussHover).toFixed(2);
      const xE = (baseX - gaussE).toFixed(2);

      dMain += (y === 0 ? `M ${xM} ${y}` : ` L ${xM} ${y}`);
      dEcho += (y === 0 ? `M ${xE} ${y}` : ` L ${xE} ${y}`);
    }

    pathMain.setAttribute('d', dMain);
    pathEcho.setAttribute('d', dEcho);

    // Ponto sólido fica alinhado no eixo vertical dentro do bolso da curva
    activeDot.setAttribute('cx', baseX.toFixed(2));
    activeDot.setAttribute('cy', centerMainY.toFixed(2));

    // Posiciona e escala dinamicamente cada número (01 .. 07) acompanhando a barriga da curva
    const count = Math.max(1, labelItems.length - 1);
    labelItems.forEach((el, idx) => {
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

      el.style.transform = `translate3d(${xItem.toFixed(1)}px, ${yItem.toFixed(1)}px, 0) translate(-50%, -50%) rotate(-90deg) scale(${scale.toFixed(3)})`;
      el.style.opacity = opacity.toFixed(2);
      el.classList.toggle('is-peak', influence > 0.65);
    });
  }

  requestAnimationFrame(animateLoop);
}
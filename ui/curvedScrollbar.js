// Todos os parâmetros expressos em unidades exatas do Grid de 80 colunas (1u = largura / 80):
export const SCROLLBAR_PARAMS = {
  containerUnits: 16,      // Largura do container SVG em unidades u (colunas 64u..80u)
  rightAxisUnits: 2,       // Eixo da linha reta a 2u da direita (= coluna 78u, centro exato do menu 77u..79u!)
  topRowUnits: 8,          // Linha da grade onde inicia o marcador 01 (8u)
  bottomMarginUnits: 4,    // Margem inferior até o marcador 08 em linhas da grade
  basePullUnits: 1.65,     // Amplitude da barriga da curva para a esquerda (em u)
  velocityBoostUnits: 1.1, // Expansão extra durante rolagem rápida (em u)
  sigmaUnits: 2.8,         // Abertura vertical da curva Gaussiana (em u)
  hoverPullUnits: 0.55,    // Atração magnética sutil do cursor (em u)
  mainOmega: 11.5,
  echoOmega: 5.2,
};

function smoothstep(val, edge0, edge1) {
  const t = Math.max(0, Math.min(1, (val - edge0) / (edge1 - edge0 || 0.0001)));
  return t * t * (3 - 2 * t);
}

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

  svg.append(pathEcho, pathMain, activeDot);
  wrapper.appendChild(svg);

  // Zona interativa alinhada às últimas 4 unidades à direita (76u..80u) para não bloquear o 3D
  const hitZone = document.createElement('div');
  hitZone.className = 'ojo-scroll-hitzone';
  wrapper.appendChild(hitZone);

  // Marcadores 01..08 + Nome discreto em Adobe Azo Mono no Hover
  const labelsLayer = document.createElement('div');
  labelsLayer.className = 'ojo-scroll-labels';

  let directHoveredIdx = -1;

  const markerItems = chapters.map((ch, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ojo-scroll-item';
    btn.setAttribute('aria-label', `${ch.num} ${ch.hoverLabel || ch.title}`);

    const nameSpan = document.createElement('span');
    nameSpan.className = 'ojo-scroll-label';
    nameSpan.textContent = ch.hoverLabel || ch.title;

    const numSpan = document.createElement('span');
    numSpan.className = 'ojo-scroll-num';
    numSpan.textContent = ch.num;

    btn.append(nameSpan, numSpan);

    btn.addEventListener('pointerenter', () => {
      directHoveredIdx = idx;
    });
    btn.addEventListener('pointerleave', () => {
      if (directHoveredIdx === idx) directHoveredIdx = -1;
    });
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      onSelectIndex(idx);
    });

    labelsLayer.appendChild(btn);
    return { btn, nameSpan, numSpan };
  });

  wrapper.appendChild(labelsLayer);
  host.appendChild(wrapper);

  let winW = document.documentElement.clientWidth || window.innerWidth;
  let winH = window.innerHeight;
  let u = winW / 80;
  let vhRows = Math.max(20, Math.floor(winH / u));

  let targetProgress = 0;
  let mainProg = 0, mainVel = 0;
  let echoProg = 0, echoVel = 0;
  let hoverY = null, hoverWeight = 0;
  let proximityHoveredIdx = -1;
  let isDragging = false;

  function syncDimensions() {
    winW = document.documentElement.clientWidth || window.innerWidth;
    winH = window.innerHeight;
    u = winW / 80;
    vhRows = Math.max(20, Math.floor(winH / u));
    const svgW = SCROLLBAR_PARAMS.containerUnits * u;
    svg.setAttribute('viewBox', `0 0 ${svgW.toFixed(2)} ${winH}`);
    activeDot.setAttribute('r', Math.max(2.2, u * 0.12).toFixed(2));
  }

  function readScrollProgress() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    targetProgress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
  }

  window.addEventListener('scroll', readScrollProgress, { passive: true });
  window.addEventListener('resize', () => {
    syncDimensions();
    readScrollProgress();
  });
  syncDimensions();
  readScrollProgress();

  function getTrackBounds() {
    const topY = SCROLLBAR_PARAMS.topRowUnits * u;
    const botY = Math.max(topY + 8 * u, (vhRows - SCROLLBAR_PARAMS.bottomMarginUnits) * u);
    return { topY, botY, trackLen: botY - topY };
  }

  // Hover e Arrasto na trilha
  wrapper.addEventListener('pointermove', (e) => {
    hoverY = e.clientY;
    const { topY, botY, trackLen } = getTrackBounds();

    // Identifica a seção mais próxima do cursor para exibir o nome em Azo Mono com fade suave
    const count = Math.max(1, markerItems.length - 1);
    const stepY = trackLen / count;
    let closest = -1;
    let bestDist = stepY * 0.46;

    for (let i = 0; i < markerItems.length; i++) {
      const yItem = topY + (i / count) * trackLen;
      const d = Math.abs(e.clientY - yItem);
      if (d < bestDist) {
        bestDist = d;
        closest = i;
      }
    }
    proximityHoveredIdx = closest;

    if (isDragging) {
      const p = Math.max(0, Math.min(1, (e.clientY - topY) / trackLen));
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: p * maxScroll, behavior: 'auto' });
    }
  });

  wrapper.addEventListener('pointerleave', () => {
    hoverY = null;
    proximityHoveredIdx = -1;
  });

  hitZone.addEventListener('pointerdown', (e) => {
    isDragging = true;
    hitZone.setPointerCapture(e.pointerId);
    if (proximityHoveredIdx >= 0) {
      onSelectIndex(proximityHoveredIdx);
    } else {
      const { topY, trackLen } = getTrackBounds();
      const p = Math.max(0, Math.min(1, (e.clientY - topY) / trackLen));
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: p * maxScroll, behavior: 'smooth' });
    }
  });

  hitZone.addEventListener('pointerup', (e) => {
    isDragging = false;
    hitZone.releasePointerCapture(e.pointerId);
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

    const svgW = SCROLLBAR_PARAMS.containerUnits * u;
    // Eixo cravado exatamente na coluna 78u (14u dentro do SVG de 16u = centro exato do menu 77u..79u!)
    const baseX = svgW - SCROLLBAR_PARAMS.rightAxisUnits * u;
    const { topY, trackLen } = getTrackBounds();

    const centerMainY = topY + mainProg * trackLen;
    const centerEchoY = topY + echoProg * trackLen;

    const speedFactor = Math.min(1.4, Math.abs(mainVel) * 0.9);
    const ampMain = (SCROLLBAR_PARAMS.basePullUnits + speedFactor * SCROLLBAR_PARAMS.velocityBoostUnits) * u;
    const ampEcho = ampMain * 0.56;
    const sigma = SCROLLBAR_PARAMS.sigmaUnits * u;
    const twoSigmaSq = 2 * sigma * sigma;
    const twoEchoSigmaSq = 2 * (sigma * 1.42) * (sigma * 1.42);
    const hoverPullPx = SCROLLBAR_PARAMS.hoverPullUnits * u;

    const sampleStep = 5;
    let dMain = '';
    let dEcho = '';

    for (let y = 0; y <= winH; y += sampleStep) {
      // Envelope que ancora o topo da linha exatamente no centro do botão de Menu (x = 78u) antes do fade!
      const topAnchorTaper = smoothstep(y, 3.2 * u, 6.2 * u);
      const botAnchorTaper = 1.0 - smoothstep(y, (vhRows - 2.5) * u, (vhRows - 0.8) * u);
      const endpointTaper = topAnchorTaper * botAnchorTaper;

      const dyM = y - centerMainY;
      const gaussM = ampMain * Math.exp(-(dyM * dyM) / twoSigmaSq) * endpointTaper;

      let gaussHover = 0;
      if (hoverWeight > 0.01 && hoverY !== null) {
        const dyH = y - hoverY;
        gaussHover = hoverPullPx * hoverWeight * Math.exp(-(dyH * dyH) / (twoSigmaSq * 0.55)) * endpointTaper;
      }

      const dyE = y - centerEchoY;
      const gaussE = ampEcho * Math.exp(-(dyE * dyE) / twoEchoSigmaSq) * Math.cos(dyE * (0.42 / u)) * endpointTaper;

      const xM = (baseX - gaussM - gaussHover).toFixed(2);
      const xE = (baseX - gaussE).toFixed(2);

      dMain += (y === 0 ? `M ${xM} ${y}` : ` L ${xM} ${y}`);
      dEcho += (y === 0 ? `M ${xE} ${y}` : ` L ${xE} ${y}`);
    }

    pathMain.setAttribute('d', dMain);
    pathEcho.setAttribute('d', dEcho);

    activeDot.setAttribute('cx', baseX.toFixed(2));
    activeDot.setAttribute('cy', centerMainY.toFixed(2));

    const activeHoverIdx = directHoveredIdx >= 0 ? directHoveredIdx : proximityHoveredIdx;
    const count = Math.max(1, markerItems.length - 1);

    markerItems.forEach((item, idx) => {
      const yItem = topY + (idx / count) * trackLen;
      const dy = yItem - centerMainY;
      const influence = Math.exp(-(dy * dy) / (twoSigmaSq * 0.72));

      let hoverInf = 0;
      if (hoverWeight > 0.01 && hoverY !== null) {
        const dyH = yItem - hoverY;
        hoverInf = hoverWeight * Math.exp(-(dyH * dyH) / (twoSigmaSq * 0.55));
      }

      const topAnchorTaper = smoothstep(yItem, 3.2 * u, 6.2 * u);
      const pullX = (ampMain * Math.exp(-(dy * dy) / twoSigmaSq) + hoverPullPx * hoverInf) * topAnchorTaper;
      const xItem = baseX - pullX - 0.55 * u;
      const scale = 1.0 + influence * 0.55;
      const numOpacity = 0.44 + influence * 0.56;

      item.btn.style.transform = `translate3d(${xItem.toFixed(1)}px, ${yItem.toFixed(1)}px, 0) translate(-100%, -50%)`;
      item.numSpan.style.transform = `rotate(-90deg) scale(${scale.toFixed(3)})`;
      item.numSpan.style.opacity = numOpacity.toFixed(2);

      item.btn.classList.toggle('is-peak', influence > 0.65);
      item.btn.classList.toggle('is-hovered', idx === activeHoverIdx);
    });
  }

  requestAnimationFrame(animateLoop);
}
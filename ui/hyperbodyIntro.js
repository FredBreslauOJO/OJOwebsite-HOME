import { mountInterludeGuide } from './interludeGuides.js';
import { playSliderHoverSound, playSliderClickSound } from './uiAudio.js';

function hash2D(ix, iy) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * Vetor geométrico ultrafino de HYPERBODY desenhado diretamente como recorte
 * (`destination-out`) para garantir peso tipográfico uniforme em qualquer SO.
 */
function strokeHyperbodyWord(ctx, x, y, targetW, capH, strokeW) {
  // Larguras proporcionais em unidades de altura (em)
  const glyphs = [
    { ch: 'H', w: 0.72 },
    { ch: 'Y', w: 0.74 },
    { ch: 'P', w: 0.64 },
    { ch: 'E', w: 0.60 },
    { ch: 'R', w: 0.66 },
    { ch: 'B', w: 0.64 },
    { ch: 'O', w: 0.78 },
    { ch: 'D', w: 0.72 },
    { ch: 'Y', w: 0.74 },
  ];
  const gapEm = 0.24;
  const totalEm = glyphs.reduce((acc, g) => acc + g.w, 0) + gapEm * (glyphs.length - 1);
  const unit = Math.min(capH, targetW / totalEm);
  const wordW = totalEm * unit;
  const startX = x + (targetW - wordW) * 0.5;
  const h = unit;

  ctx.save();
  ctx.lineWidth = strokeW;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 3;

  let curX = startX;
  for (const g of glyphs) {
    const gw = g.w * unit;
    ctx.beginPath();
    switch (g.ch) {
      case 'H': {
        ctx.moveTo(curX, y);
        ctx.lineTo(curX, y + h);
        ctx.moveTo(curX + gw, y);
        ctx.lineTo(curX + gw, y + h);
        ctx.moveTo(curX, y + h * 0.49);
        ctx.lineTo(curX + gw, y + h * 0.49);
        break;
      }
      case 'Y': {
        const cx = curX + gw * 0.5;
        const forkY = y + h * 0.52;
        ctx.moveTo(curX, y);
        ctx.lineTo(cx, forkY);
        ctx.lineTo(curX + gw, y);
        ctx.moveTo(cx, forkY);
        ctx.lineTo(cx, y + h);
        break;
      }
      case 'P': {
        const r = h * 0.265;
        const sx = curX + gw - r;
        ctx.moveTo(curX, y + h);
        ctx.lineTo(curX, y);
        ctx.lineTo(sx, y);
        ctx.arc(sx, y + r, r, -Math.PI / 2, Math.PI / 2, false);
        ctx.lineTo(curX, y + r * 2);
        break;
      }
      case 'E': {
        ctx.moveTo(curX + gw, y);
        ctx.lineTo(curX, y);
        ctx.lineTo(curX, y + h);
        ctx.lineTo(curX + gw, y + h);
        ctx.moveTo(curX, y + h * 0.49);
        ctx.lineTo(curX + gw * 0.84, y + h * 0.49);
        break;
      }
      case 'R': {
        const r = h * 0.265;
        const sx = curX + gw * 0.94 - r;
        ctx.moveTo(curX, y + h);
        ctx.lineTo(curX, y);
        ctx.lineTo(sx, y);
        ctx.arc(sx, y + r, r, -Math.PI / 2, Math.PI / 2, false);
        ctx.lineTo(curX, y + r * 2);
        ctx.moveTo(sx + r * 0.12, y + r * 2);
        ctx.lineTo(curX + gw, y + h);
        break;
      }
      case 'B': {
        const rTop = h * 0.235;
        const rBot = h * 0.265;
        const midY = y + rTop * 2;
        const sxTop = curX + gw * 0.90 - rTop;
        const sxBot = curX + gw - rBot;
        ctx.moveTo(curX, y);
        ctx.lineTo(curX, y + h);
        ctx.moveTo(curX, y);
        ctx.lineTo(sxTop, y);
        ctx.arc(sxTop, y + rTop, rTop, -Math.PI / 2, Math.PI / 2, false);
        ctx.lineTo(curX, midY);
        ctx.moveTo(curX, midY);
        ctx.lineTo(sxBot, midY);
        ctx.arc(sxBot, midY + rBot, rBot, -Math.PI / 2, Math.PI / 2, false);
        ctx.lineTo(curX, y + h);
        break;
      }
      case 'O': {
        ctx.ellipse(curX + gw * 0.5, y + h * 0.5, gw * 0.5, h * 0.5, 0, 0, Math.PI * 2);
        break;
      }
      case 'D': {
        const r = h * 0.5;
        const sx = Math.max(curX, curX + gw - r);
        ctx.moveTo(curX, y);
        ctx.lineTo(curX, y + h);
        ctx.lineTo(sx, y + h);
        ctx.arc(sx, y + r, r, Math.PI / 2, -Math.PI / 2, true);
        ctx.closePath();
        break;
      }
      default:
        break;
    }
    ctx.stroke();
    curX += gw + gapEm * unit;
  }

  ctx.restore();
  return { wordTop: y, wordBottom: y + h };
}

export function renderHyperbodyMaskCanvas(width, height, dpr = 1, targetCanvas = null) {
  const cw = Math.max(2, Math.floor(width * dpr));
  const ch = Math.max(2, Math.floor(height * dpr));
  const canvas = targetCanvas || document.createElement('canvas');
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  // Fundo escuro obsidian idêntico ao conceito visual
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, width, height);

  // Grid sutil de 80u + interseções esparsas
  const step = Math.max(12, width / 80);
  const cols = Math.ceil(width / step) + 1;
  const rows = Math.ceil(height / step) + 1;

  ctx.strokeStyle = 'rgba(243, 240, 234, 0.048)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 0; c <= cols; c++) {
    const gx = Math.round(c * step) + 0.5;
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
  }
  for (let r = 0; r <= rows; r++) {
    const gy = Math.round(r * step) + 0.5;
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
  }
  ctx.stroke();

  const dotR = Math.max(1.0, Math.min(2.2, step * 0.08));
  for (let r = 0; r <= rows; r++) {
    const gy = r * step;
    for (let c = 0; c <= cols; c++) {
      const h = hash2D(c, r);
      if (h > 0.88) {
        ctx.fillStyle = `rgba(243, 240, 234, ${(0.09 + (h - 0.88) * 1.1).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(c * step, gy, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Vinheta suave nas bordas para foco dramático
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.42,
    width * 0.18,
    width * 0.5,
    height * 0.48,
    Math.max(width, height) * 0.72
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(2, 2, 4, 0.45)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // Dimensões responsivas para HYPERBODY + ondas douradas acima
  const isPortrait = height > width;
  const targetW = isPortrait ? width * 0.89 : Math.min(width * 0.88, height * 1.98);
  const capH = isPortrait
    ? Math.max(40, Math.min(height * 0.115, targetW / 7.8))
    : Math.max(76, Math.min(height * 0.235, targetW / 7.6));
  const wordX = (width - targetW) * 0.5;
  const wordY = isPortrait ? height * 0.23 : height * 0.22;
  const strokeW = Math.max(2.0, Math.min(8.0, capH * 0.034));

  // Recorte (knockout) de HYPERBODY revelando o WebGL vivo por baixo
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.strokeStyle = '#000000';
  strokeHyperbodyWord(ctx, wordX, wordY, targetW, capH, strokeW);
  ctx.restore();

  // Ondas gêmeas douradas delicadas acima de HYPERBODY
  const waveY = wordY - Math.max(10, capH * 0.08);
  const amp = Math.max(24, capH * 0.27);
  const sigmaSq = Math.pow(Math.max(54, width * 0.056), 2);
  const waveGrad = ctx.createLinearGradient(0, 0, width, 0);
  waveGrad.addColorStop(0, 'rgba(222, 132, 47, 0)');
  waveGrad.addColorStop(0.1, 'rgba(222, 132, 47, 0.52)');
  waveGrad.addColorStop(0.5, 'rgba(229, 169, 112, 0.92)');
  waveGrad.addColorStop(0.9, 'rgba(222, 132, 47, 0.52)');
  waveGrad.addColorStop(1, 'rgba(222, 132, 47, 0)');

  [
    { peakX: width * 0.468, alpha: 0.78 },
    { peakX: width * 0.532, alpha: 0.58 },
  ].forEach(({ peakX, alpha }) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = waveGrad;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const stepX = 4;
    for (let px = 0; px <= width; px += stepX) {
      const dx = px - peakX;
      const py = waveY - amp * Math.exp(-(dx * dx) / (2 * sigmaSq));
      if (px === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  });

  ctx.restore();
  return canvas;
}

export function mountHyperbodyIntro({ i18n, opticalEngine, onEnter }) {
  const existing = document.getElementById('ojoHyperbodyIntro');
  existing?.remove();

  const overlay = document.createElement('section');
  overlay.id = 'ojoHyperbodyIntro';
  overlay.className = 'ojo-hb-intro';
  overlay.setAttribute('aria-labelledby', 'ojoHbIntroHeading');
  overlay.innerHTML = `
    <h1 id="ojoHbIntroHeading" class="ojo-hb-intro__sr-title">HYPERBODY</h1>
    <div class="ojo-hb-intro__body">
      <p class="ojo-hb-intro__copy"></p>
      <div class="ojo-hb-intro__scroll" aria-hidden="true">
        <div class="interlude-guide__icon"></div>
        <span class="ojo-hb-intro__scroll-label"></span>
      </div>
      <button type="button" class="ojo-pill-btn ojo-hb-intro__btn"></button>
    </div>
  `;

  document.body.appendChild(overlay);
  document.body.classList.add('has-hyperbody-intro');

  const copyEl = overlay.querySelector('.ojo-hb-intro__copy');
  const scrollIconEl = overlay.querySelector('.ojo-hb-intro__scroll .interlude-guide__icon');
  const scrollLabelEl = overlay.querySelector('.ojo-hb-intro__scroll-label');
  const btnEl = overlay.querySelector('.ojo-hb-intro__btn');

  mountInterludeGuide(scrollIconEl, 'scroll');

  const maskCanvas = document.createElement('canvas');
  function syncMask() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderHyperbodyMaskCanvas(window.innerWidth, window.innerHeight, dpr, maskCanvas);
    opticalEngine?.setIntroMaskCanvas?.(maskCanvas);
  }
  syncMask();

  function renderCopy() {
    const copy = i18n.t('hyperbodyIntro.body');
    const scrollHint = i18n.t('hyperbodyIntro.scrollHint');
    const enterText = i18n.t('hyperbodyIntro.enter');
    copyEl.textContent = typeof copy === 'string' ? copy : '';
    scrollLabelEl.textContent = typeof scrollHint === 'string' ? scrollHint : 'SCROLL TO APPROACH';
    btnEl.textContent = typeof enterText === 'string' ? enterText : 'ENTER';
  }
  renderCopy();
  const offLang = i18n.onChange(renderCopy);

  let dismissed = false;
  function triggerEnter() {
    if (dismissed) return;
    dismissed = true;
    playSliderClickSound();
    onEnter?.();
  }

  btnEl.addEventListener('pointerenter', () => playSliderHoverSound());
  btnEl.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerEnter();
  });

  // Scroll ou gesto de deslize dispara a transição padrão para o Ato 01
  let lastWheelAt = -Infinity;
  let wheelDistance = 0;
  let touchStartY = null;
  let touchStartX = null;

  const onWheel = (e) => {
    if (dismissed || document.body.matches('.is-route-transitioning,.ojo-debug-open')) return;
    if (e.target.closest?.('#global-header-slot, .ojo-gnav__drawer, #ojoDebugModal')) return;
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const fresh = e.timeStamp - lastWheelAt > 180;
    lastWheelAt = e.timeStamp;
    if (fresh) wheelDistance = 0;
    if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1);
    wheelDistance = Math.max(0, wheelDistance + px);
    if (wheelDistance >= 40) {
      triggerEnter();
    }
  };

  const onTouchStart = (e) => {
    if (dismissed || e.touches.length !== 1) return;
    touchStartY = e.touches[0].clientY;
    touchStartX = e.touches[0].clientX;
  };

  const onTouchEnd = (e) => {
    if (dismissed || touchStartY === null) return;
    const to = e.changedTouches[0];
    const up = touchStartY - to.clientY;
    const dx = Math.abs(to.clientX - touchStartX);
    touchStartY = null;
    touchStartX = null;
    if (up >= 46 && up > 1.4 * dx) {
      triggerEnter();
    }
  };

  const onKeyDown = (e) => {
    if (dismissed || document.body.matches('.is-route-transitioning,.ojo-debug-open')) return;
    if (['ArrowDown', 'PageDown', ' '].includes(e.key)) {
      e.preventDefault();
      triggerEnter();
    }
  };

  window.addEventListener('resize', syncMask);
  overlay.addEventListener('wheel', onWheel, { passive: true });
  overlay.addEventListener('touchstart', onTouchStart, { passive: true });
  overlay.addEventListener('touchend', onTouchEnd, { passive: true });
  window.addEventListener('keydown', onKeyDown);

  return {
    el: overlay,
    getAnimTargets() {
      return [copyEl, overlay.querySelector('.ojo-hb-intro__scroll'), btnEl].filter(Boolean);
    },
    destroy() {
      dismissed = true;
      offLang();
      window.removeEventListener('resize', syncMask);
      overlay.removeEventListener('wheel', onWheel);
      overlay.removeEventListener('touchstart', onTouchStart);
      overlay.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
      document.body.classList.remove('has-hyperbody-intro');
      overlay.remove();
    },
  };
}

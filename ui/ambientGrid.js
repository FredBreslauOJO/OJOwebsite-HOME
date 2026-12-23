/**
 * Grid de fundo persistente (80 unidades `--u`) com interseções piscantes,
 * traduzido do script After Effects (`gerar_bolinhas_grid.jsx`).
 * Ativo em todas as páginas exceto `/experience` e `/work` (`/work/*`).
 */

const EXCLUDED_ROUTES = new Set(['experience', 'work', 'case-detail']);

// Parâmetros calibrados a partir de gerar_bolinhas_grid.jsx
const GRID_DOTS_CONFIG = {
  dotDiameterFactor: 0.20, // ~5px quando --u = 24px (1920/80)
  minDotPx: 2.2,
  maxDotPx: 5.5,
  visibleFraction: 0.08, // 8% das interseções visíveis por instante
  fadeDurationSec: 1.0,
  fadeSoftness: 0.85,
  lineColor: 'rgba(243, 240, 234, 0.055)',
  dotColorRgb: '243, 240, 234',
  maxDotAlpha: 0.28,
};

function hash2D(ix, iy) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Ruído de valor 2D suave equivalente ao Fractal Noise (Spline) + Offset Turbulence
function valueNoise2D(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;

  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const a = hash2D(xi, yi);
  const b = hash2D(xi + 1, yi);
  const c = hash2D(xi, yi + 1);
  const d = hash2D(xi + 1, yi + 1);

  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

export function initAmbientGrid() {
  if (typeof document === 'undefined') return null;

  let canvas = document.getElementById('ojoAmbientGrid');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'ojoAmbientGrid';
    canvas.className = 'ojo-ambient-grid';
    canvas.setAttribute('aria-hidden', 'true');
    const headerSlot = document.getElementById('global-header-slot');
    if (headerSlot?.parentElement) {
      headerSlot.parentElement.insertBefore(canvas, headerSlot);
    } else {
      document.body.prepend(canvas);
    }
  }

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return null;

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');

  let enabled = false;
  let rafId = null;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let stepPx = 24;
  let dotRadius = 2.2;
  let cols = 80;
  let rows = 45;
  let lastDrawMs = 0;
  const startMs = performance.now();

  function measure() {
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    const rootU = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u'));
    stepPx = Number.isFinite(rootU) && rootU > 4 ? rootU : width / 80;
    const rawDot = stepPx * GRID_DOTS_CONFIG.dotDiameterFactor;
    const dotSize = Math.max(GRID_DOTS_CONFIG.minDotPx, Math.min(GRID_DOTS_CONFIG.maxDotPx, rawDot));
    dotRadius = dotSize * 0.5;

    cols = Math.ceil(width / stepPx) + 1;
    rows = Math.ceil(height / stepPx) + 1;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(nowMs, forceStatic = false) {
    ctx.clearRect(0, 0, width, height);

    // 1. Linhas de 80u (constantes no viewport)
    ctx.beginPath();
    ctx.strokeStyle = GRID_DOTS_CONFIG.lineColor;
    ctx.lineWidth = 1;

    for (let c = 0; c <= cols; c++) {
      const x = Math.round(c * stepPx) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let r = 0; r <= rows; r++) {
      const y = Math.round(r * stepPx) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // 2. Bolinhas piscantes nas interseções (replicando o Matte em Fractal Noise + Mosaic)
    const elapsedSec = forceStatic ? 1.2 : (nowMs - startMs) * 0.001;
    const speed = 1 / Math.max(0.15, GRID_DOTS_CONFIG.fadeDurationSec);
    const roamX = elapsedSec * speed * 0.85;
    const roamY = elapsedSec * speed * 0.85 * 0.618;
    const phaseShift = elapsedSec * speed * 0.55;

    // Limiar calibrado para ~8% de pontos visíveis com fade suave (85%)
    const threshold = 1 - GRID_DOTS_CONFIG.visibleFraction * 1.95;
    const softSpan = 0.08 + GRID_DOTS_CONFIG.fadeSoftness * 0.22;

    for (let r = 0; r <= rows; r++) {
      const py = Math.round(r * stepPx) + 0.5;
      for (let c = 0; c <= cols; c++) {
        // Mescla ruído contínuo deslocado no tempo com assinatura por célula (Mosaic)
        const cellSeed = hash2D(c, r);
        const n1 = valueNoise2D(c * 0.42 + roamX, r * 0.42 + roamY);
        const n2 = valueNoise2D(c * 0.19 - roamX * 0.45 + cellSeed * 3.1, r * 0.19 + roamY * 0.35 + phaseShift);
        const luma = 0.55 * n1 + 0.45 * (0.5 + 0.5 * Math.sin((n2 + cellSeed + phaseShift * 0.45) * Math.PI * 2));

        if (luma <= threshold) continue;
        const intensity = smoothstep(threshold, Math.min(0.995, threshold + softSpan), luma);
        if (intensity <= 0.02) continue;

        const px = Math.round(c * stepPx) + 0.5;
        ctx.fillStyle = `rgba(${GRID_DOTS_CONFIG.dotColorRgb}, ${(intensity * GRID_DOTS_CONFIG.maxDotAlpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, dotRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function loop(nowMs) {
    if (!enabled) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(loop);
    if (document.hidden) return;
    // ~24fps é fluido para fades de 1s e mantém CPU/GPU praticamente ociosas
    if (nowMs - lastDrawMs < 40) return;
    lastDrawMs = nowMs;
    draw(nowMs, false);
  }

  function syncLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (!enabled) return;
    measure();
    if (reducedMotion?.matches) {
      draw(performance.now(), true);
      return;
    }
    lastDrawMs = 0;
    rafId = requestAnimationFrame(loop);
  }

  function setRoute(routeName) {
    const shouldShow = Boolean(routeName && !EXCLUDED_ROUTES.has(routeName));
    if (shouldShow === enabled && canvas.classList.contains('is-active') === shouldShow) {
      if (shouldShow) measure();
      return;
    }
    enabled = shouldShow;
    canvas.classList.toggle('is-active', enabled);
    document.body.classList.toggle('has-ambient-grid', enabled);
    syncLoop();
  }

  const onResize = () => {
    if (!enabled) return;
    measure();
    if (reducedMotion?.matches) draw(performance.now(), true);
  };

  const onReducedChange = () => {
    if (enabled) syncLoop();
  };

  window.addEventListener('resize', onResize);
  reducedMotion?.addEventListener?.('change', onReducedChange);

  return {
    setRoute,
    refresh: () => {
      if (enabled) {
        measure();
        if (reducedMotion?.matches) draw(performance.now(), true);
      }
    },
    destroy() {
      enabled = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      reducedMotion?.removeEventListener?.('change', onReducedChange);
      document.body.classList.remove('has-ambient-grid');
      canvas.remove();
    },
  };
}

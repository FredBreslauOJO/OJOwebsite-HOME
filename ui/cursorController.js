import { UI_DYNAMICS } from './uiDynamics.js';
import { eventBus } from '../core/eventBus.js';

let initialized = false;

export function initCursorController() {
  if (initialized) return;
  initialized = true;

  const cursorDot = document.getElementById('ojoCursorDot');
  if (!cursorDot) return;

  if (!document.getElementById('ojoCursorStolenStyle')) {
    const st = document.createElement('style');
    st.id = 'ojoCursorStolenStyle';
    st.textContent = `
      body.is-cursor-stolen,
      body.is-cursor-stolen * {
        cursor: none !important;
      }
      .ojo-cursor-dot.is-stolen {
        background: #fef08a !important;
        box-shadow: 0 0 18px 6px rgba(253, 224, 71, 0.85), 0 0 36px 12px rgba(251, 191, 36, 0.45) !important;
        transition: opacity 0.25s ease, transform 0.06s linear;
      }
    `;
    document.head.appendChild(st);
  }

  let curX = window.innerWidth * 0.5;
  let curY = window.innerHeight * 0.5;
  let dotX = curX;
  let dotY = curY;
  let hasMoved = false;
  let rafId = null;

  let isStolen = false;
  let stolenTargetX = curX;
  let stolenTargetY = curY;
  let stolenOpacity = 1;
  let stolenScale = 1.35;

  function isCustomCursorRoute() {
    return (
      document.body.classList.contains('is-welcome-route') ||
      document.body.classList.contains('is-portfolio-route') ||
      document.body.classList.contains('is-experience-route')
    );
  }

  function applyStolenTransform() {
    // Pequena tensão elástica se o visitante tentar puxar o mouse enquanto ela segura o cursor
    const pullX = Math.max(-14, Math.min(14, (curX - stolenTargetX) * 0.08));
    const pullY = Math.max(-14, Math.min(14, (curY - stolenTargetY) * 0.08));
    dotX = stolenTargetX + pullX;
    dotY = stolenTargetY + pullY;
    cursorDot.style.opacity = String(stolenOpacity.toFixed(3));
    cursorDot.style.transform = `translate3d(${dotX.toFixed(1)}px, ${dotY.toFixed(1)}px, 0) translate(-50%, -50%) scale(${stolenScale.toFixed(2)})`;
  }

  eventBus.on('cursor:steal', ({ x, y } = {}) => {
    isStolen = true;
    stolenTargetX = Number.isFinite(x) ? x : curX;
    stolenTargetY = Number.isFinite(y) ? y : curY;
    stolenOpacity = 1;
    stolenScale = 1.45;
    document.body.classList.add('is-cursor-stolen');
    cursorDot.classList.add('is-ready', 'is-stolen');
    applyStolenTransform();
  });

  eventBus.on('cursor:stolen-pos', ({ x, y, absorbProgress = 0 } = {}) => {
    if (!isStolen) return;
    if (Number.isFinite(x)) stolenTargetX = x;
    if (Number.isFinite(y)) stolenTargetY = y;
    const p = Math.max(0, Math.min(1, absorbProgress));
    stolenOpacity = Math.max(0, 1 - p * 1.15);
    stolenScale = 1.45 * (1 - p * 0.65);
    applyStolenTransform();
  });

  eventBus.on('cursor:release', () => {
    if (!isStolen) return;
    isStolen = false;
    document.body.classList.remove('is-cursor-stolen');
    cursorDot.classList.remove('is-stolen');
    cursorDot.style.opacity = '';
    cursorDot.style.transform = `translate3d(${dotX.toFixed(1)}px, ${dotY.toFixed(1)}px, 0) translate(-50%, -50%)`;
    wakeCursorLoop();
  });

  function animateStep() {
    rafId = null;
    if (isStolen) {
      applyStolenTransform();
      return;
    }
    if (!isCustomCursorRoute() || !hasMoved) return;

    const dx = curX - dotX;
    const dy = curY - dotY;

    if (Math.abs(dx) < 0.08 && Math.abs(dy) < 0.08) {
      dotX = curX;
      dotY = curY;
      cursorDot.style.transform = `translate3d(${dotX.toFixed(1)}px, ${dotY.toFixed(1)}px, 0) translate(-50%, -50%)`;
      return;
    }

    const speed = UI_DYNAMICS.cursorFollowSpeed;
    dotX += dx * speed;
    dotY += dy * speed;
    cursorDot.style.transform = `translate3d(${dotX.toFixed(1)}px, ${dotY.toFixed(1)}px, 0) translate(-50%, -50%)`;
    rafId = requestAnimationFrame(animateStep);
  }

  function wakeCursorLoop() {
    if (rafId === null) {
      rafId = requestAnimationFrame(animateStep);
    }
  }

  window.addEventListener(
    'pointermove',
    (e) => {
      curX = e.clientX;
      curY = e.clientY;

      if (!hasMoved) {
        hasMoved = true;
        dotX = curX;
        dotY = curY;
      }

      if (isStolen) {
        applyStolenTransform();
        return;
      }

      if (!isCustomCursorRoute()) {
        cursorDot.classList.remove('is-ready');
        return;
      }

      cursorDot.classList.add('is-ready');

      const target = e.target;
      const isInteractive = Boolean(
        target?.closest?.(
          'button:not(.is-disabled), a, select, input, label, .ojo-case-thumb, .ojo-scrollbar-svg'
        ) ||
          document.body.style.cursor === 'grab' ||
          document.body.style.cursor === 'grabbing'
      );
      cursorDot.classList.toggle('is-hovering', isInteractive);
      wakeCursorLoop();
    },
    { passive: true }
  );

  document.addEventListener('mouseleave', () => {
    if (!isStolen) {
      cursorDot.classList.remove('is-ready');
    }
  });
}
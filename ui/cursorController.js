import { UI_DYNAMICS } from './debugPanel.js';

let initialized = false;

export function initCursorController() {
  if (initialized) return;
  initialized = true;

  const cursorDot = document.getElementById('ojoCursorDot');
  if (!cursorDot) return;

  let curX = window.innerWidth * 0.5;
  let curY = window.innerHeight * 0.5;
  let dotX = curX;
  let dotY = curY;
  let hasMoved = false;
  let rafId = null;

  function isCustomCursorRoute() {
    return (
      document.body.classList.contains('is-welcome-route') ||
      document.body.classList.contains('is-portfolio-route') ||
      document.body.classList.contains('is-experience-route')
    );
  }

  function animateStep() {
    rafId = null;
    if (!isCustomCursorRoute() || !hasMoved) return;

    const dx = curX - dotX;
    const dy = curY - dotY;

    // Entra em repouso total de CPU assim que o ponto converge para o ponteiro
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
    cursorDot.classList.remove('is-ready');
  });
}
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

  function isCustomCursorRoute() {
    return (
      document.body.classList.contains('is-welcome-route') ||
      document.body.classList.contains('is-portfolio-route') ||
      document.body.classList.contains('is-experience-route')
    );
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
    },
    { passive: true }
  );

  document.addEventListener('mouseleave', () => {
    cursorDot.classList.remove('is-ready');
  });

  function animateLoop() {
    requestAnimationFrame(animateLoop);
    if (!isCustomCursorRoute() || !hasMoved) return;

    const speed = UI_DYNAMICS.cursorFollowSpeed;
    dotX += (curX - dotX) * speed;
    dotY += (curY - dotY) * speed;
    cursorDot.style.transform = `translate3d(${dotX.toFixed(1)}px, ${dotY.toFixed(1)}px, 0) translate(-50%, -50%)`;
  }

  animateLoop();
}
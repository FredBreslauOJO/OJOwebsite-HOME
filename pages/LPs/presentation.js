import { measure } from '../../core/analytics.js';
import { getEnabledCases } from '../casesCatalog.js';

export function selectFilms(slugs) {
  const catalog = getEnabledCases();
  return slugs.flatMap(slug => {
    const project = catalog.find(c => c.hasCase && c.slug === slug);
    const src = project?.gallery.find(m => m.type === 'video')?.src;
    if (!src) return [];
    const poster = project.hero.poster || project.gallery.find(m => m.type === 'image')?.src;
    return [{ project, src, poster }];
  });
}

export function bindPresentation(wrap, films, pt) {
  const abort = new AbortController();
  const options = { signal: abort.signal };
  const dialog = wrap.querySelector('dialog');
  const player = dialog.querySelector('video');
  const opener = wrap.querySelector('.lp-video-card__video');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const panels = [...wrap.querySelectorAll('[data-panel]')];
  const nav = document.createElement('nav');
  nav.className = 'lp-deck';
  nav.setAttribute('aria-label', pt ? 'Seções da apresentação' : 'Presentation sections');
  document.body.append(nav);
  const go = i => panels[i]?.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth' });
  const buttons = panels.map((panel,i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', panel.dataset.panel);
    btn.onclick = () => go(i);
    nav.append(btn);
    return btn;
  });
  let current = -1;
  const update = () => {
    let idx = 0;
    panels.forEach((panel,i) => { if (panel.getBoundingClientRect().top <= innerHeight * .42) idx = i; });
    nav.hidden = panels.at(-1).getBoundingClientRect().bottom < innerHeight * .4;
    if (idx === current) return;
    current = idx;
    buttons.forEach((b,i) => b.setAttribute('aria-current', i === idx ? 'step' : 'false'));
  };
  window.addEventListener('scroll', update, { ...options, passive: true });
  window.addEventListener('resize', update, options);
  const frame = requestAnimationFrame(update);
  window.addEventListener('keydown', e => {
    if (dialog.open || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
        document.body.matches('.ojo-mobile-menu-open,.is-route-transitioning,.ojo-debug-open') ||
        e.target.closest('input,textarea,select,[contenteditable]')) return;
    const step = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (!step || current < 0) return;
    const rect = panels[current].getBoundingClientRect();
    if (current !== 0 && e.key.startsWith('Page') && (step > 0 ? rect.bottom > innerHeight + 3 : rect.top < -3)) return;
    if (panels[current + step]) {
      e.preventDefault();
      go(current + step);
    }
  }, options);
  const visibility = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !dialog.open && !reduced.matches) opener.play().catch(() => {});
    else opener.pause();
  });
  visibility.observe(opener);
  wrap.querySelectorAll('[data-film]').forEach(btn => {
    btn.onclick = () => {
      const film = films[Number(btn.dataset.film)];
      dialog.querySelector('h2').textContent = btn.querySelector('strong').textContent;
      dialog.querySelector('a').href = btn.parentElement.querySelector('a').href;
      player.onplaying = () => {
        measure('case_video_start', { case_slug: film.project.slug });
        player.onplaying = null;
      };
      player.onended = () => measure('case_video_complete', { case_slug: film.project.slug });
      player.poster = film.poster || '';
      player.src = film.src;
      opener.pause();
      dialog.showModal();
      player.play().catch(() => {});
    };
  });
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
  const stop = () => {
    player.pause();
    player.removeAttribute('src');
    player.load();
  };
  dialog.onclose = stop;
  return () => {
    abort.abort();
    cancelAnimationFrame(frame);
    visibility.disconnect();
    nav.remove();
    opener.pause();
    if (dialog.open) dialog.close();
    stop();
  };
}

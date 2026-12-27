export const HOME_AWARDS = [
  { title: 'RED DOT', sub: '2021', client: 'BMW', aria: 'Red Dot Award 2021 — BMW' },
  { title: 'WEBBY', sub: '2023', client: 'Dentsu', aria: 'The Webby Awards 2023 — Dentsu' },
  { title: 'W3', sub: '2023', client: 'Dentsu', aria: 'W3 Awards Best in Show 2023 — Dentsu' },
  { title: 'RED DOT', sub: '2026', client: 'Siemens', aria: 'Red Dot Award 2026 — Siemens' },
];

export function createLaurelSvgMarkup() {
  const halfBranch = `
    <path d="M52 84 C34 83, 18 71, 13 50 C9 34, 16 17, 30 7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M46 84 C39 81, 35 76, 36 72 C41 74, 45 79, 46 84Z" fill="currentColor"/>
    <path d="M45 86 C38 88, 31 85, 29 81 C35 80, 41 82, 45 86Z" fill="currentColor"/>
    <path d="M32 76 C28 71, 27 65, 30 61 C34 65, 35 71, 32 76Z" fill="currentColor"/>
    <path d="M30 79 C22 79, 17 75, 16 70 C22 71, 27 74, 30 79Z" fill="currentColor"/>
    <path d="M21 66 C19 60, 20 53, 24 50 C26 55, 25 61, 21 66Z" fill="currentColor"/>
    <path d="M19 68 C11 66, 7 60, 8 54 C14 57, 17 62, 19 68Z" fill="currentColor"/>
    <path d="M15 53 C15 47, 18 41, 22 39 C22 44, 20 49, 15 53Z" fill="currentColor"/>
    <path d="M13 54 C7 49, 5 42, 7 37 C12 41, 14 48, 13 54Z" fill="currentColor"/>
    <path d="M14 39 C16 33, 20 29, 25 28 C23 33, 19 37, 14 39Z" fill="currentColor"/>
    <path d="M12 39 C8 33, 9 25, 13 21 C16 27, 15 33, 12 39Z" fill="currentColor"/>
    <path d="M17 25 C21 20, 26 18, 30 18 C27 23, 22 25, 17 25Z" fill="currentColor"/>
    <path d="M16 24 C15 17, 19 11, 25 9 C24 15, 21 20, 16 24Z" fill="currentColor"/>
    <path d="M25 14 C30 9, 36 8, 41 10 C36 14, 30 15, 25 14Z" fill="currentColor"/>
  `;
  return `
    <svg class="ojo-welcome__laurel-svg" viewBox="0 0 120 94" aria-hidden="true">
      ${halfBranch}
      <g transform="translate(120 0) scale(-1 1)">${halfBranch}</g>
      <path d="M51 22 L52.2 24.4 L54.8 24.8 L52.9 26.6 L53.4 29.2 L51 27.9 L48.6 29.2 L49.1 26.6 L47.2 24.8 L49.8 24.4 Z" fill="currentColor" opacity="0.88"/>
      <path d="M60 18 L61.5 21 L64.8 21.5 L62.4 23.8 L63 27 L60 25.4 L57 27 L57.6 23.8 L55.2 21.5 L58.5 21 Z" fill="currentColor"/>
      <path d="M69 22 L70.2 24.4 L72.8 24.8 L70.9 26.6 L71.4 29.2 L69 27.9 L66.6 29.2 L67.1 26.6 L65.2 24.8 L67.8 24.4 Z" fill="currentColor" opacity="0.88"/>
    </svg>
  `;
}

export function renderAwardsLaurelsHTML({ extraClass = '', ariaLabel = 'Awards' } = {}) {
  const cls = ['ojo-welcome__awards', extraClass].filter(Boolean).join(' ');
  const items = HOME_AWARDS.map(a => `
    <li class="ojo-welcome__award" aria-label="${a.aria}" title="${a.aria}">
      <span class="ojo-welcome__laurel-box">
        ${createLaurelSvgMarkup()}
        <span class="ojo-welcome__award-text">
          <strong class="ojo-welcome__award-name">${a.title}</strong>
          <span class="ojo-welcome__award-year">${a.sub}</span>
        </span>
      </span>
      <span class="ojo-welcome__award-client">${a.client}</span>
    </li>
  `).join('');
  return `<ul class="${cls}" aria-label="${ariaLabel}">${items}</ul>`;
}

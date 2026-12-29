export const LEAD_QUALIFICATION_QUESTIONS = [
  {
    key: 'hasProject',
    labelPt: 'Já tem um projeto em mente?',
    labelEn: 'Do you already have a project in mind?',
    options: [
      { value: 'defined', pt: 'Sim, escopo definido', en: 'Yes, defined scope' },
      { value: 'idea', pt: 'Ideia inicial', en: 'Early concept' },
      { value: 'exploring', pt: 'Ainda explorando', en: 'Still exploring' },
    ],
  },
  {
    key: 'urgency',
    labelPt: 'Qual a sua urgência?',
    labelEn: 'How urgent is it?',
    options: [
      { value: 'immediate', pt: 'Imediata', en: 'Immediate' },
      { value: 'month', pt: 'Este mês', en: 'This month' },
      { value: 'flexible', pt: 'Sem pressa', en: 'Flexible' },
    ],
  },
  {
    key: 'budget',
    labelPt: 'Há um valor definido para o projeto?',
    labelEn: 'Is there a defined budget?',
    options: [
      { value: 'approved', pt: 'Sim, verba definida', en: 'Yes, budget defined' },
      { value: 'defining', pt: 'Em definição', en: 'Still defining' },
      { value: 'estimate', pt: 'Preciso de estimativa', en: 'Need an estimate' },
    ],
  },
  {
    key: 'timeline',
    labelPt: 'Qual o prazo estimado de entrega?',
    labelEn: 'What is the target delivery timeline?',
    options: [
      { value: 'under_1m', pt: 'Até 1 mês', en: 'Under 1 month' },
      { value: '1_3m', pt: '1 – 3 meses', en: '1 – 3 months' },
      { value: '3m_plus', pt: '3+ meses', en: '3+ months' },
    ],
  },
];

function isPtLang(i18n) {
  return String(i18n?.lang || i18n?.locale || 'en').toLowerCase().startsWith('pt');
}

export function renderLeadQualificationHTML({ i18n, draft = {} }) {
  const pt = isPtLang(i18n);
  const selected = draft.qualification || {};
  const kicker = pt ? 'QUALIFICAÇÃO RÁPIDA (CLIQUE PARA SELECIONAR)' : 'QUICK BRIEFING (CLICK TO SELECT)';

  const groupsHtml = LEAD_QUALIFICATION_QUESTIONS.map((q) => {
    const qLabel = pt ? q.labelPt : q.labelEn;
    const activeVal = selected[q.key] || '';
    const chipsHtml = q.options
      .map((opt) => {
        const label = pt ? opt.pt : opt.en;
        const isActive = activeVal === opt.value;
        return `<button type="button" class="ojo-lead-qual__chip${isActive ? ' is-selected' : ''}" data-qual-key="${q.key}" data-qual-value="${opt.value}" aria-pressed="${isActive}">${label}</button>`;
      })
      .join('');
    return `
      <div class="ojo-lead-qual__group" role="group" aria-label="${qLabel}">
        <span class="ojo-lead-qual__label">${qLabel}</span>
        <div class="ojo-lead-qual__chips">${chipsHtml}</div>
      </div>
    `;
  }).join('');

  return `
    <div class="ojo-lead-qual" data-lead-qual>
      <span class="ojo-lead-qual__kicker">${kicker}</span>
      <div class="ojo-lead-qual__grid">${groupsHtml}</div>
    </div>
  `;
}

export function bindLeadQualification(form, draft = {}) {
  const wrap = form?.querySelector('[data-lead-qual]');
  if (!wrap) return;
  draft.qualification ||= {};

  wrap.addEventListener('click', (e) => {
    const btn = e.target.closest('.ojo-lead-qual__chip');
    if (!btn) return;
    const key = btn.dataset.qualKey;
    const val = btn.dataset.qualValue;
    if (!key) return;

    const already = draft.qualification[key] === val;
    if (already) {
      delete draft.qualification[key];
    } else {
      draft.qualification[key] = val;
    }

    const group = btn.closest('.ojo-lead-qual__group');
    group?.querySelectorAll('.ojo-lead-qual__chip').forEach((chip) => {
      const active = !already && chip.dataset.qualValue === val;
      chip.classList.toggle('is-selected', active);
      chip.setAttribute('aria-pressed', String(active));
    });

    form.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

export function clearLeadQualificationUI(form, draft = {}) {
  draft.qualification = {};
  form?.querySelectorAll('.ojo-lead-qual__chip').forEach((chip) => {
    chip.classList.remove('is-selected');
    chip.setAttribute('aria-pressed', 'false');
  });
}

export function formatLeadQualificationMessage(draft = {}, rawMessage = '', i18n) {
  const selected = draft?.qualification || {};
  const pt = isPtLang(i18n);
  const lines = [];

  for (const q of LEAD_QUALIFICATION_QUESTIONS) {
    const chosenVal = selected[q.key];
    if (!chosenVal) continue;
    const opt = q.options.find((o) => o.value === chosenVal);
    if (!opt) continue;
    const qLabel = pt ? q.labelPt : q.labelEn;
    const aLabel = pt ? opt.pt : opt.en;
    lines.push(`- ${qLabel} ${aLabel}`);
  }

  const cleanMsg = String(rawMessage || '').trim();
  if (!lines.length) return cleanMsg;

  const header = pt ? '[Qualificação do Lead]' : '[Lead Qualification]';
  const msgHeader = pt ? '[Mensagem]' : '[Message]';
  return `${header}\n${lines.join('\n')}${cleanMsg ? `\n\n${msgHeader}\n${cleanMsg}` : ''}`;
}

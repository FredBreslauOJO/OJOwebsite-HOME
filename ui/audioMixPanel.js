import { channels, mix, updateMix } from './audioMix.js';

export function mountAudioMixPanel(overlay, close) {
  const panel = document.createElement('section');
  panel.className = 'ojo-mix';
  panel.setAttribute('aria-label', 'Mixagem de áudio');
  panel.innerHTML = `
    <style>
      #ojoDebugModal.is-mix { pointer-events:none; background:transparent; backdrop-filter:none; -webkit-backdrop-filter:none }
      #ojoDebugModal.is-mix .ojo-debug-card, #ojoDebugModal .ojo-mix { display:none }
      #ojoDebugModal.is-mix .ojo-mix {
        display:flex; flex-direction:column; pointer-events:auto; color:#fff;
        position:absolute; right:14px; top:12vh; width:min(350px,94vw); max-height:84dvh;
        box-sizing:border-box; background:#101114f7; border:1px solid #ffffff36;
        border-radius:12px; font:13px/1.35 var(--ds-font-sans); box-shadow:0 10px 40px #0005;
      }
      #ojoDebugModal.is-mix .ojo-mix, #ojoDebugModal.is-mix .ojo-mix * { cursor:auto !important }
      #ojoDebugModal.is-mix .ojo-mix :is(button,input) { cursor:pointer !important }
      .ojo-mix header,.ojo-mix footer { padding:12px 16px; display:flex; gap:8px; align-items:center; flex-wrap:wrap }
      .ojo-mix header strong { margin-right:auto; font:20px var(--ds-font-display) }
      .ojo-mix button { border:1px solid #ffffff50; border-radius:4px; background:none; color:white; padding:7px 10px; font:11px var(--ds-font-mono) }
      .ojo-mix button:hover,.ojo-mix button:focus-visible { border-color:var(--ds-rule) }
      .ojo-mix button[data-copy] { background:#f1bd62; color:black; border-color:transparent }
      .ojo-mix .mix-list { overflow:auto; overscroll-behavior:contain; padding:0 16px 12px; border-block:1px solid #ffffff24 }
      .ojo-mix h3 { font:11px var(--ds-font-mono); color:#f1bd62; text-transform:uppercase; letter-spacing:.09em; margin:18px 0 8px }
      .ojo-mix label { display:grid; grid-template-columns:1fr 34px; align-items:center; margin-top:6px }
      .ojo-mix input { grid-column:1/-1; width:100%; height:19px; margin:0; accent-color:#f1bd62; touch-action:none }
      .ojo-mix output { text-align:right; font:12px var(--ds-font-mono) }
      .ojo-mix small { width:100%; color:#d3d3d3; font-size:12px }
      .ojo-mix textarea { width:100%; background:#222; color:white }
    </style>
    <header><strong>Mixagem</strong><button data-back>Voltar</button><button data-close>Fechar</button>
      <small>0 mudo · 100 máximo. O volume do menu continua valendo.</small>
    </header>
    <div class="mix-list"></div>
    <footer><button data-copy>Copiar mix JSON</button><button data-reset>Restaurar padrões</button>
      <small role="status">Os ajustes ficam salvos neste navegador.</small>
      <textarea aria-label="Mix JSON" readonly hidden></textarea>
    </footer>`;
  overlay.append(panel);
  const list = panel.querySelector('.mix-list');
  const status = panel.querySelector('[role=status]');
  const fallback = panel.querySelector('textarea');
  const refresh = () => {
    fallback.hidden = true;
    for (const input of list.querySelectorAll('input')) {
      input.value = mix[input.name];
      input.previousElementSibling.value = input.value;
    }
  };
  for (const [title, group] of Object.entries(channels)) {
    const heading = document.createElement('h3');
    heading.textContent = title;
    list.append(heading);
    for (const [key, [name]] of Object.entries(group)) {
      const row = document.createElement('label');
      row.innerHTML = `<span>${name}</span><output for="mix-${key}"></output>
        <input aria-label="${name}" id="mix-${key}" name="${key}" type="range" min="0" max="100" step="1">`;
      list.append(row);
    }
  }
  refresh();
  function apply(key, value) {
    const saved = updateMix(key, value);
    refresh();
    status.textContent = saved ? 'Mix salva neste navegador.' : 'Sem armazenamento local. Copie a mix antes de sair.';
  }
  list.oninput = e => apply(e.target.name, e.target.valueAsNumber);
  panel.querySelector('[data-reset]').onclick = () => apply(null);
  panel.querySelector('[data-copy]').onclick = async () => {
    const json = JSON.stringify({ audioMix: mix }, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      status.textContent = 'Mix copiada. Cole o JSON na conversa.';
    } catch {
      fallback.hidden = false;
      fallback.value = json;
      fallback.select();
      status.textContent = 'Pressione Ctrl+C para copiar.';
    }
  };
  for (const type of ['wheel','pointerdown','pointermove','click','keydown']) {
    panel.addEventListener(type, e => {
      if (e.key !== 'F9' && e.key !== 'Escape') e.stopPropagation();
    });
  }
  const open = overlay.querySelector('#btnOpenMix');
  open.onclick = () => {
    overlay.classList.add('is-mix');
    document.body.classList.remove('ojo-debug-open');
    panel.querySelector('[data-back]').focus();
  };
  panel.querySelector('[data-back]').onclick = () => {
    overlay.classList.remove('is-mix');
    document.body.classList.add('ojo-debug-open');
    open.focus();
  };
  panel.querySelector('[data-close]').onclick = close;
}


import { dofDefaults } from '../core/dofDefaults.js';

const key = 'ojo.dof.v2';
const controls = [
  ['blur', 'Desfoque', 0, 300, 5, 100],
  ['focus', 'Distância do foco', 40, 180, 1, 100],
  ['band', 'Faixa nítida', 0, 50, .5, 9.5],
];

export function mountDofPanel(stages, bus, settings, overlay, back) {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  // Older snapshots included the default footer even when it was never edited.
  if (!saved?.footerVersion && saved?.footer?.blur === 100 && saved.footer.focus === 100 && saved.footer.band === 9.5) {
    delete saved.footer;
  }
  const { stages: presets } = settings;
  for (const {id} of stages) {
    presets[id] = {};
    for (const [name,,min,max,,initial] of controls) {
      const n = saved?.[id]?.[name];
      presets[id][name] = Number.isFinite(n) && n >= min && n <= max ? n : (dofDefaults[id]?.[name] ?? initial);
    }
  }
  const host = document.createElement('aside');
  host.id = 'ojo-dof';
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `
    <style>
      :host { display:none; position:fixed; top:10vh; right:7vw; z-index:20000;
        font:13px/1.4 var(--ds-font-sans, system-ui); color:white; pointer-events:auto; cursor:auto!important }
      :host(.shown) {display:block}
      details {background:#151513f5; border:1px solid #fff3; border-radius:14px; box-shadow:0 12px 40px #0004}
      summary {cursor:pointer; padding:12px 16px; letter-spacing:1px; color:#ffda9d}
      section {padding:0 16px 16px; width:min(254px,72vw); max-height:70vh; overflow:auto; overscroll-behavior:contain}
      button,select,textarea {background:#ffffff10; border:1px solid #ffffff24; color:inherit; font:inherit; border-radius:7px; padding:7px; cursor:pointer}
      button:hover,button[aria-pressed=true] {background:#ffffff28}
      label {display:block; margin:14px 0}
      output {float:right; color:#ffda9d; font-variant-numeric:tabular-nums}
      input,select,textarea {display:block; width:100%; margin:5px 0; box-sizing:border-box; accent-color:#ffda9d; cursor:pointer}
      option {color:#111; background:white}
      div {display:flex; gap:6px} button {flex:1}
      #copy {margin-top:9px; background:#ffda9d; color:#191715; width:100%; font-weight:600}
      small {display:block; margin-top:8px; color:#ccc}
      textarea[hidden] {display:none}
    </style>
    <details open><summary>DOF · <span></span></summary><section>
      <button id="back">← Debug · F9 fecha</button>
      <select aria-label="Ir para o ato"></select>
      <div><button id="compare" aria-pressed="false">Desligar DOF</button><button id="reset">Restaurar ato</button></div>
      <button id="copy">Copiar todos os atos</button>
      <textarea hidden readonly rows="5" aria-label="Ajustes de todos os atos"></textarea>
      <small role="status">100% de foco acompanha a câmera.</small>
    </section></details>`;
  const get = selector => root.querySelector(selector);
  get('#back').onclick = back;
  const select = get('select'), status = get('small'), text = get('textarea');
  let active = stages[0].id;
  for (const {id,index} of stages) select.add(new Option(String(index+1).padStart(2,'0')+' · '+id, id));
  const sync = [];
  function save() {
    text.hidden = true;
    try {
      localStorage.setItem(key, JSON.stringify({ ...presets, footerVersion: 1 }));
      status.textContent = 'Salvo neste navegador.';
    } catch { status.textContent = 'Armazenamento indisponível. Copie os valores.'; }
  }
  for (const [name,title,min,max,step] of controls) {
    const label = document.createElement('label');
    label.innerHTML = `${title}<output></output><input type="range" min="${min}" max="${max}" step="${step}">`;
    const input = label.querySelector('input');
    const refresh = () => {
      input.value = presets[active][name];
      label.querySelector('output').value = input.value + '%';
    };
    input.oninput = () => {
      presets[active][name] = input.valueAsNumber;
      refresh();
      save();
    };
    sync.push(refresh);
    get('section').insertBefore(label,get('div'));
  }
  function showStage({id}) {
    if (!presets[id]) return;
    active = select.value = id;
    get('span').textContent = select.selectedOptions[0].textContent.toUpperCase();
    sync.forEach(fn => fn());
  }
  select.onchange = () => {
    const index = select.selectedIndex;
    select.value = active;
    bus.emit('ui:navigate',{index});
  };
  bus.on('stage:active', showStage);
  showStage(stages[0]);
  get('#reset').onclick = () => {
    for (const [name,,,,,initial] of controls) presets[active][name] = dofDefaults[active]?.[name] ?? initial;
    showStage({id:active});
    save();
  };
  get('#compare').onclick = e => {
    settings.bypass = !settings.bypass;
    e.currentTarget.setAttribute('aria-pressed',String(settings.bypass));
    e.currentTarget.textContent = settings.bypass ? 'Ligar DOF' : 'Desligar DOF';
  };
  get('#copy').onclick = async () => {
    text.value = JSON.stringify(presets,null,2);
    try {
      await navigator.clipboard.writeText(text.value);
      status.textContent = 'Ajustes dos oito atos copiados.';
    } catch {
      text.hidden = false;
      text.select();
      status.textContent = 'Pressione Ctrl+C para copiar.';
    }
  };
  for (const type of ['wheel','keydown','pointerdown','pointermove','mousedown','mousemove','touchstart','touchmove','click']) {
    host.addEventListener(type,e=>e.stopPropagation());
  }
  host.addEventListener('keydown', e => {
    if (e.key === 'Escape') back();
  });
  overlay.append(host);
  return host;
}

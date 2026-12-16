import { opticalEngine, OPTICAL_CONFIG, dofSettings, editingDof } from '../core/opticalPostFX.js';
import { mountDofPanel } from './dofPanel.js';
import { UI_CHAPTERS } from './uiConfig.js';
import { SCROLLBAR_PARAMS } from './curvedScrollbar.js';
import { mix } from './audioMix.js';
import { mountAudioMixPanel } from './audioMixPanel.js';

import { UI_DYNAMICS } from './uiDynamics.js';

const customGroupsRegistry = [];
let dynamicMountContainer = null;
let debugMounted = false;

export function registerDebugGroup(groupDef) {
  customGroupsRegistry.push(groupDef);
  if (dynamicMountContainer) {
    renderCustomGroup(groupDef, dynamicMountContainer);
  }
}

function injectDebugStyles() {
  if (document.getElementById('ojo-debug-panel-styles')) return;
  const style = document.createElement('style');
  style.id = 'ojo-debug-panel-styles';
  style.textContent = `
    #ojoDebugModal {
      --dbg-mono: 'azo-mono-web', 'azo-mono', ui-monospace, SFMono-Regular, Menlo, monospace;
      --dbg-display: 'Gloock', Georgia, serif;
      position: fixed;
      inset: 0;
      z-index: 9500;
      display: none;
      place-items: center;
      padding: 24px;
      background: rgba(6, 8, 12, 0.82);
      pointer-events: auto;
      box-sizing: border-box;
    }

    #ojoDebugModal.is-open {
      display: grid;
    }
    #ojoDebugModal.is-dof, #ojoDebugModal.is-grain {
      background: transparent;
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      pointer-events: none;
    }
    #ojoDebugModal .grain-preview { display:none; }
    #ojoDebugModal.is-grain .grain-preview {
      display:grid; gap:12px; pointer-events:auto; color:white;
      position:absolute; bottom:6vh; right:4vw; width:min(310px,84vw);
      padding:16px; background:rgba(13,15,20,.94); border-radius:14px;
      font:12px var(--dbg-mono,monospace); box-sizing:border-box;
    }
    #ojoDebugModal.is-grain .ojo-debug-card,
    body:not(.is-experience-route) #btnOpenGrain,
    #ojoDebugModal.is-dof .ojo-debug-card,
    body:not(.is-experience-route) #btnOpenDof {
      display: none;
    }

    body.ojo-debug-open,
    body.ojo-debug-open #ojoDebugModal,
    body.ojo-debug-open #ojoDebugModal * {
      cursor: default !important;
    }

    body.ojo-debug-open #ojoDebugModal button,
    body.ojo-debug-open #ojoDebugModal select,
    body.ojo-debug-open #ojoDebugModal input[type="range"],
    body.ojo-debug-open #ojoDebugModal label {
      cursor: pointer !important;
    }

    #ojoDebugModal .ojo-debug-card {
      width: min(780px, 94vw);
      max-height: 88vh;
      overflow-y: auto;
      background: rgba(13, 15, 20, 0.96);
      border: 1px solid rgba(243, 240, 234, 0.18);
      border-radius: 12px;
      padding: 22px 26px 26px;
      color: #f3f0ea;
      box-shadow: 0 28px 80px rgba(0, 0, 0, 0.72);
      box-sizing: border-box;
      scrollbar-width: thin;
    }

    #ojoDebugModal .ojo-debug-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.10);
      padding-bottom: 16px;
      margin-bottom: 20px;
    }

    #ojoDebugModal .ojo-m-badge {
      display: block;
      font-family: var(--dbg-mono);
      font-size: 9px;
      letter-spacing: 0.22em;
      color: #e5a970;
      margin-bottom: 4px;
    }

    #ojoDebugModal .ojo-debug-title {
      font-family: var(--dbg-display);
      font-weight: 400;
      font-size: 22px;
      letter-spacing: 0.04em;
      margin: 0;
      color: #f3f0ea;
    }

    #ojoDebugModal .ojo-debug-header-actions {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    #ojoDebugModal .ojo-debug-close {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 1px solid rgba(243, 240, 234, 0.32);
      background: rgba(255, 255, 255, 0.04);
      color: #f3f0ea;
      font-size: 13px;
      display: grid;
      place-items: center;
      padding: 0;
      transition: all 0.2s ease;
    }

    #ojoDebugModal .ojo-debug-close:hover {
      background: #f3f0ea;
      color: #0d0f13;
      border-color: #f3f0ea;
    }

    #ojoDebugModal .ojo-debug-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 22px;
    }

    #ojoDebugModal .ojo-debug-col {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    #ojoDebugModal .ojo-m-section {
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 8px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    #ojoDebugModal .ojo-m-kicker {
      display: block;
      font-family: var(--dbg-mono);
      font-size: 9px;
      letter-spacing: 0.2em;
      color: rgba(255, 255, 255, 0.48);
      margin-bottom: 2px;
    }

    #ojoDebugModal .ojo-cam-row {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 8px;
      align-items: center;
    }

    #ojoDebugModal .ojo-dbg-select {
      display: block !important;
      width: 100%;
      height: 32px;
      padding: 0 10px;
      border-radius: 6px;
      border: 1px solid rgba(243, 240, 234, 0.26);
      background: #141720;
      color: #f3f0ea;
      font-family: var(--dbg-mono);
      font-size: 9.5px;
      letter-spacing: 0.06em;
      outline: none;
    }

    #ojoDebugModal .ojo-dbg-btn-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }

    #ojoDebugModal .ojo-dbg-ctrl {
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-family: var(--dbg-mono);
      font-size: 9px;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: rgba(243, 240, 234, 0.82);
    }

    #ojoDebugModal .ojo-dbg-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    #ojoDebugModal .ojo-dbg-row strong {
      color: #e5a970;
      font-weight: 500;
    }

    #ojoDebugModal .ojo-dbg-ctrl input[type="range"] {
      -webkit-appearance: none;
      appearance: none;
      width: 100%;
      height: 2px;
      background: rgba(255, 255, 255, 0.18);
      border-radius: 99px;
      outline: none;
      margin: 4px 0;
    }

    #ojoDebugModal .ojo-dbg-ctrl input[type="range"]::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: #f3f0ea;
      border: none;
    }

    #ojoDebugModal .ojo-dbg-btn {
      width: 100%;
      min-height: 32px;
      padding: 7px 12px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(243, 240, 234, 0.28);
      color: #f3f0ea;
      border-radius: 99px;
      font-family: var(--dbg-mono);
      font-size: 8.5px;
      letter-spacing: 0.13em;
      text-transform: uppercase;
      text-align: center;
      transition: all 0.2s ease;
    }

    #ojoDebugModal .ojo-dbg-btn.ojo-btn-inline {
      width: auto;
      white-space: nowrap;
      padding: 7px 14px;
    }

    #ojoDebugModal .ojo-dbg-btn:hover {
      background: rgba(255, 255, 255, 0.14);
      border-color: #ffffff;
    }

    #ojoDebugModal .ojo-dbg-btn.is-active {
      border-color: #38bdf8;
      color: #38bdf8;
      background: rgba(56, 189, 248, 0.14);
    }

    @media (max-width: 780px) {
      #ojoDebugModal .ojo-debug-grid {
        grid-template-columns: 1fr;
      }
    }
  `;
  document.head.appendChild(style);
}

function renderCustomGroup(groupDef, parentEl) {
  const block = document.createElement('div');
  block.className = 'ojo-m-section';
  block.innerHTML = `<span class="ojo-m-kicker">${groupDef.title}</span>`;

  (groupDef.controls || []).forEach((ctrl) => {
    const wrap = document.createElement('label');
    wrap.className = 'ojo-dbg-ctrl';
    const valFormatted = ctrl.format ? ctrl.format(ctrl.target[ctrl.key]) : ctrl.target[ctrl.key];

    wrap.innerHTML = `
      <div class="ojo-dbg-row">
        <span>${ctrl.label}</span>
        <strong>${valFormatted}</strong>
      </div>
      <input
        type="range"
        min="${ctrl.min}"
        max="${ctrl.max}"
        step="${ctrl.step}"
        value="${ctrl.target[ctrl.key]}"
      />
    `;

    const inp = wrap.querySelector('input');
    const strong = wrap.querySelector('strong');
    inp.addEventListener('input', () => {
      const v = Number(inp.value);
      ctrl.target[ctrl.key] = v;
      strong.textContent = ctrl.format ? ctrl.format(v) : String(v);
      ctrl.onChange?.(v);
    });

    block.appendChild(wrap);
  });

  parentEl.appendChild(block);
}

export function mountDebugPanel({ eventBus, cameraManager = null, getCameraManager = null }) {
  if (debugMounted) return;
  debugMounted = true;

  injectDebugStyles();
  document.getElementById('ojoDebugModal')?.remove();

  const overlay = document.createElement('aside');
  overlay.id = 'ojoDebugModal';
  overlay.hidden = true;
  overlay.style.display = 'none';
  overlay.setAttribute('aria-hidden', 'true');

  overlay.innerHTML = `
    <div class="grain-preview" role="dialog" aria-label="Fotografia">
      <div class="ojo-dbg-row">
        <label for="rngGrain">FILM GRAIN</label>
        <strong id="valGrain">${(OPTICAL_CONFIG.grainStrength * 100).toFixed(1)}%</strong>
      </div>
      <input id="rngGrain" type="range" min="0" max="0.08" step="0.001" value="${OPTICAL_CONFIG.grainStrength}" />
      <div class="ojo-dbg-row">
        <label for="rngContact">CONTACT SHADOWS</label>
        <strong id="valContact">${Math.round(100*OPTICAL_CONFIG.contactStrength)}%</strong>
      </div>
      <input id="rngContact" type="range" min="0" max="1" step="0.01" value="${OPTICAL_CONFIG.contactStrength}" />
      <button type="button" class="ojo-dbg-btn" id="backGrain">Voltar ao painel</button>
    </div>
    <div class="ojo-debug-card" role="dialog" aria-label="Painel Técnico OJO">
      <header class="ojo-debug-header">
        <div>
          <span class="ojo-m-badge">DEV CONSOLE · PRESSIONE [F9] OU [ESC] PARA FECHAR</span>
          <h2 class="ojo-debug-title">System & Calibration</h2>
          <div id="ojoPerf" style="font:11px/1.6 monospace; font-variant-numeric:tabular-nums"></div>
          <button hidden type="button" class="ojo-dbg-btn" id="handProbe">Pausar detecção</button>
        </div>
        <div class="ojo-debug-header-actions">
          <button type="button" class="ojo-dbg-btn ojo-btn-inline" id="btnOpenMix">Áudio</button>
          <button type="button" class="ojo-dbg-btn ojo-btn-inline" id="btnOpenGrain">Grain + Luz</button>
          <button type="button" class="ojo-dbg-btn ojo-btn-inline" id="btnOpenDof">DOF</button>
          <button type="button" class="ojo-dbg-btn ojo-btn-inline" id="btnCopyDebugPreset">
            Copiar Preset JSON
          </button>
          <button type="button" class="ojo-debug-close" id="btnCloseDebugModal" title="Fechar [M / Esc]">
            ✕
          </button>
        </div>
      </header>

      <div class="ojo-debug-grid">
        <div class="ojo-debug-col">
          <div class="ojo-m-section">
            <span class="ojo-m-kicker">CAMERA & INPUT STREAM</span>
            <div class="ojo-cam-row">
              <select id="uiCameraSelect" class="ojo-dbg-select" title="Selecionar câmera">
                <option value="">Câmera inativa (clique em Conectar)</option>
              </select>
              <button type="button" class="ojo-dbg-btn ojo-btn-inline" id="btnInitCamDebug">
                Conectar
              </button>
            </div>
            <div class="ojo-dbg-btn-grid">
              <button type="button" class="ojo-dbg-btn" id="btnToggleCamPip">
                Janela PiP: Auto
              </button>
              <button type="button" class="ojo-dbg-btn" id="btnToggleGrid80">
                Grid Guia (80u): Oculta [G]
              </button>
              <button type="button" class="ojo-dbg-btn" id="btnToggleLegacyHud">
                HUD Interno Cenas: Oculto
              </button>
              <button type="button" class="ojo-dbg-btn ${OPTICAL_CONFIG.fallbackFadeOnly ? 'is-active' : ''}" id="btnToggleFallback">
                Fallback Fade: ${OPTICAL_CONFIG.fallbackFadeOnly ? 'Ativo' : 'Off'}
              </button>
            </div>
          </div>


          <div class="ojo-m-section">
            <span class="ojo-m-kicker">VELOCIDADE & FÍSICA DOS ELEMENTOS</span>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Velocidade Global Cenas</span>
                <strong id="valSceneSpeed">${UI_DYNAMICS.globalSceneSpeed.toFixed(2)}x</strong>
              </div>
              <input type="range" id="rngSceneSpeed" min="0.1" max="2.5" step="0.05" value="${UI_DYNAMICS.globalSceneSpeed}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Resposta do Cursor</span>
                <strong id="valCursorSpeed">${UI_DYNAMICS.cursorFollowSpeed.toFixed(2)}</strong>
              </div>
              <input type="range" id="rngCursorSpeed" min="0.08" max="1.0" step="0.02" value="${UI_DYNAMICS.cursorFollowSpeed}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Paralaxe dos Anéis</span>
                <strong id="valRingParallax">${UI_DYNAMICS.ringParallaxAmount}px</strong>
              </div>
              <input type="range" id="rngRingParallax" min="0" max="48" step="1" value="${UI_DYNAMICS.ringParallaxAmount}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Mola Principal Scrollbar</span>
                <strong id="valScrollOmega">${SCROLLBAR_PARAMS.mainOmega.toFixed(1)}</strong>
              </div>
              <input type="range" id="rngScrollOmega" min="3.0" max="24.0" step="0.5" value="${SCROLLBAR_PARAMS.mainOmega}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Mola de Eco Scrollbar</span>
                <strong id="valScrollEcho">${SCROLLBAR_PARAMS.echoOmega.toFixed(1)}</strong>
              </div>
              <input type="range" id="rngScrollEcho" min="1.5" max="16.0" step="0.5" value="${SCROLLBAR_PARAMS.echoOmega}" />
            </label>
          </div>

          <div id="ojoCustomDebugSlot"></div>
        </div>

        <div class="ojo-debug-col">
          <div class="ojo-m-section">
            <span class="ojo-m-kicker">WARP & RELEASE · PÁGINAS & CENAS</span>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Duração</span>
                <strong id="valTransDuration">${OPTICAL_CONFIG.durationMs}ms</strong>
              </div>
              <input type="range" id="rngTransDuration" min="320" max="950" step="10" value="${OPTICAL_CONFIG.durationMs}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Intensidade Warp</span>
                <strong id="valWarpInt">${OPTICAL_CONFIG.warpIntensity.toFixed(2)}</strong>
              </div>
              <input type="range" id="rngWarpInt" min="0" max="1.4" step="0.02" value="${OPTICAL_CONFIG.warpIntensity}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Curvatura Lente</span>
                <strong id="valCurvature">${OPTICAL_CONFIG.curvature.toFixed(2)}</strong>
              </div>
              <input type="range" id="rngCurvature" min="0.2" max="2.0" step="0.05" value="${OPTICAL_CONFIG.curvature}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Zoom Óptico</span>
                <strong id="valZoomAmt">${OPTICAL_CONFIG.zoomAmount.toFixed(2)}</strong>
              </div>
              <input type="range" id="rngZoomAmt" min="0" max="0.24" step="0.01" value="${OPTICAL_CONFIG.zoomAmount}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Aberração Cromática</span>
                <strong id="valChromaAmt">${OPTICAL_CONFIG.chromaAmount.toFixed(2)}</strong>
              </div>
              <input type="range" id="rngChromaAmt" min="0" max="1.5" step="0.02" value="${OPTICAL_CONFIG.chromaAmount}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Profundidade Texto Z</span>
                <strong id="valTextDepthZ">${OPTICAL_CONFIG.textDepthZ}px</strong>
              </div>
              <input type="range" id="rngTextDepthZ" min="0" max="300" step="5" value="${OPTICAL_CONFIG.textDepthZ}" />
            </label>

            <button type="button" class="ojo-dbg-btn" id="btnTestWarpNow" style="margin-top:4px;">
              Testar Transição Agora ↻
            </button>
          </div>

          <div class="ojo-m-section">
            <span class="ojo-m-kicker">CURSOR RIPPLE · INTERFERÊNCIA</span>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Área de Efeito</span>
                <strong id="valRippleRadius">${OPTICAL_CONFIG.rippleRadiusPx}px</strong>
              </div>
              <input type="range" id="rngRippleRadius" min="20" max="200" step="2" value="${OPTICAL_CONFIG.rippleRadiusPx}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Qtd. de Distorção</span>
                <strong id="valRippleStrength">${OPTICAL_CONFIG.rippleStrength.toFixed(2)}</strong>
              </div>
              <input type="range" id="rngRippleStrength" min="0" max="1.5" step="0.02" value="${OPTICAL_CONFIG.rippleStrength}" />
            </label>

            <label class="ojo-dbg-ctrl">
              <div class="ojo-dbg-row">
                <span>Reverberação</span>
                <strong id="valRippleReverb">${OPTICAL_CONFIG.rippleReverb.toFixed(2)}</strong>
              </div>
              <input type="range" id="rngRippleReverb" min="0" max="0.98" step="0.02" value="${OPTICAL_CONFIG.rippleReverb}" />
            </label>
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  dynamicMountContainer = overlay.querySelector('#ojoCustomDebugSlot');
  customGroupsRegistry.forEach((g) => renderCustomGroup(g, dynamicMountContainer));

  let isOpen = false;
  const perf = overlay.querySelector('#ojoPerf');
  let frameTimes = [], lastStage;
  const probe = overlay.querySelector('#handProbe');
  let baseline = '', handTimes = [], renderTimes = [];
  function resetSamples() {
    frameTimes = [];
    handTimes = [];
    renderTimes = [];
    lastReport = performance.now();
  }
  probe.onclick = () => {
    opticalEngine.pauseHandProbe = !opticalEngine.pauseHandProbe;
    probe.textContent = opticalEngine.pauseHandProbe ? 'Retomar detecção' : 'Pausar detecção';
    resetSamples();
  };
  function monitorFrame(now, dt, info, stage, totals, renderTime) {
    if (lastStage !== stage || document.hidden || dt > 1000) {
      resetSamples();
      lastStage = stage;
      return;
    }
    renderTimes.push(renderTime);
    frameTimes.push(dt);
    if (now - lastReport < 650) return;
    const seconds = (now - lastReport) / 1000;
    lastReport = now;
    const mean = frameTimes.reduce((sum, v) => sum + v, 0) / frameTimes.length;
    frameTimes.sort((a, b) => a - b);
    const p95 = frameTimes[Math.ceil(frameTimes.length * .95) - 1];
    const { calls, triangles } = info.render;
    const { textures, geometries } = info.memory;
    perf.textContent = [
      stage || 'WebGL', Math.round(1000 / mean) + ' FPS',
      'p95 ' + p95.toFixed(1) + ' ms', calls + ' calls',
      triangles.toLocaleString('pt-BR') + ' tri', textures + ' tex', geometries + ' geo',
    ].join(' · ');
    const format = value => value.toLocaleString('pt-BR');
    perf.style.whiteSpace = 'pre-line';
    perf.textContent += '\nSplats ' + format(totals.splats) + ' · Jardim ' + format(totals.garden)
      + ' · Skin ' + format(totals.skin) + ' · Outros ' + format(totals.other);
    probe.style.display = stage === 'hand' ? 'inline-block' : 'none';
    probe.hidden = stage !== 'hand';
    if (stage === 'hand') {
      const avg = values => (values.reduce((a,b) => a+b, 0) / values.length).toFixed(1);
      const detection = opticalEngine.pauseHandProbe ? 'pausada' : handTimes.length
        ? Math.round(handTimes.length / seconds) + '/s · ' + avg(handTimes) + ' ms' : 'sem amostras';
      perf.textContent += '\n' + baseline + 'Mão ' + detection + ' · Render CPU ' + avg(renderTimes) + ' ms';
    }
    frameTimes = [];
    handTimes = [];
    renderTimes = [];
  }
  let lastReport = 0;
  mountAudioMixPanel(overlay, () => setOpen(false));
  const openDof = overlay.querySelector('#btnOpenDof');
  const dof = mountDofPanel(UI_CHAPTERS, eventBus, dofSettings, overlay, () => {
    setOpen(true);
    openDof.focus();
  });
  function showDof() {
    setOpen(true);
    overlay.classList.add('is-dof');
    document.body.classList.remove('ojo-debug-open');
    dof.classList.add('shown');
  }
  openDof.onclick = showDof;
  const openGrain = overlay.querySelector('#btnOpenGrain');
  openGrain.onclick = () => {
    overlay.classList.add('is-grain');
    overlay.querySelector('#rngGrain').focus();
  };
  overlay.querySelector('#backGrain').onclick = () => {
    overlay.classList.remove('is-grain');
    openGrain.focus();
  };
  if (editingDof) {
    const off = eventBus.on('stage:active', () => { off(); showDof(); });
  }
  new MutationObserver(() => {
    if (overlay.matches('.is-dof,.is-grain') && !document.body.classList.contains('is-experience-route')) setOpen(false);
  }).observe(document.body, { attributes:true, attributeFilter:['class'] });

  function setOpen(nextState) {
    overlay.classList.remove('is-dof', 'is-grain', 'is-mix');
    dof.classList.remove('shown');
    isOpen = Boolean(nextState);
    resetSamples();
    const prior = opticalEngine.handHistory?.filter(([t]) => lastReport - t < 2000) || [];
    baseline = prior.length > 4 ? 'Antes do F9 ' + Math.round(1000 * prior.length / prior.reduce((s, v) => s + v[1], 0)) + ' FPS · ' : '';
    opticalEngine.recordHandTime = isOpen ? ms => handTimes.push(ms) : null;
    opticalEngine.pauseHandProbe = false;
    probe.textContent = 'Pausar detecção';
    probe.style.display = 'none';
    perf.textContent = opticalEngine.isRunning ? 'Medindo…' : 'WebGL em pausa';
    opticalEngine.frameMonitor = isOpen ? monitorFrame : null;
    overlay.hidden = !isOpen;
    overlay.style.display = isOpen ? 'grid' : 'none';
    overlay.classList.toggle('is-open', isOpen);
    overlay.setAttribute('aria-hidden', String(!isOpen));
    document.body.classList.toggle('ojo-debug-open', isOpen);
  }

  function toggleOpen() {
    setOpen(!isOpen);
  }

  function bindSlider(inputId, labelId, targetObj, key, formatFn, onChange) {
    const inp = overlay.querySelector(`#${inputId}`);
    const lbl = overlay.querySelector(`#${labelId}`);
    if (!inp || !lbl) return;
    inp.addEventListener('input', () => {
      const v = Number(inp.value);
      targetObj[key] = v;
      lbl.textContent = formatFn(v);
      onChange?.(v);
    });
  }


  bindSlider('rngSceneSpeed', 'valSceneSpeed', UI_DYNAMICS, 'globalSceneSpeed', (v) => `${v.toFixed(2)}x`, (v) => {
    eventBus.emit('debug:speedChange', { speed: v });
  });
  bindSlider('rngCursorSpeed',  'valCursorSpeed',  UI_DYNAMICS,      'cursorFollowSpeed',  (v) => v.toFixed(2));
  bindSlider('rngRingParallax', 'valRingParallax', UI_DYNAMICS,      'ringParallaxAmount', (v) => `${v}px`);
  bindSlider('rngScrollOmega',  'valScrollOmega',  SCROLLBAR_PARAMS, 'mainOmega',          (v) => v.toFixed(1));
  bindSlider('rngScrollEcho',   'valScrollEcho',   SCROLLBAR_PARAMS, 'echoOmega',          (v) => v.toFixed(1));

  bindSlider('rngContact', 'valContact', OPTICAL_CONFIG, 'contactStrength', v => Math.round(100*v)+'%');
  bindSlider('rngGrain', 'valGrain', OPTICAL_CONFIG, 'grainStrength', v => `${(100*v).toFixed(1)}%`);
  bindSlider('rngTransDuration',  'valTransDuration',  OPTICAL_CONFIG, 'durationMs',     (v) => `${v}ms`);
  bindSlider('rngWarpInt',        'valWarpInt',        OPTICAL_CONFIG, 'warpIntensity',  (v) => v.toFixed(2));
  bindSlider('rngCurvature',      'valCurvature',      OPTICAL_CONFIG, 'curvature',      (v) => v.toFixed(2));
  bindSlider('rngZoomAmt',        'valZoomAmt',        OPTICAL_CONFIG, 'zoomAmount',     (v) => v.toFixed(2));
  bindSlider('rngChromaAmt',      'valChromaAmt',      OPTICAL_CONFIG, 'chromaAmount',   (v) => v.toFixed(2));
  bindSlider('rngTextDepthZ',     'valTextDepthZ',     OPTICAL_CONFIG, 'textDepthZ',     (v) => `${v}px`);
  bindSlider('rngRippleRadius',   'valRippleRadius',   OPTICAL_CONFIG, 'rippleRadiusPx', (v) => `${v}px`);
  bindSlider('rngRippleStrength', 'valRippleStrength', OPTICAL_CONFIG, 'rippleStrength', (v) => v.toFixed(2));
  bindSlider('rngRippleReverb',   'valRippleReverb',   OPTICAL_CONFIG, 'rippleReverb',   (v) => v.toFixed(2));

  const btnInitCam = overlay.querySelector('#btnInitCamDebug');
  btnInitCam.addEventListener('click', async () => {
    const cam = (await getCameraManager?.()) || cameraManager;
    if (!cam) return;
    btnInitCam.textContent = 'Abrindo...';
    try {
      await cam.startStream();
      cam.showPreview('CALIBRAÇÃO · CAM');
      btnInitCam.textContent = 'Ativa ✓';
      btnInitCam.classList.add('is-active');
    } catch (err) {
      btnInitCam.textContent = 'Erro';
      console.error('Erro ao iniciar câmera pelo painel [F9]:', err);
    }
  });

  let forcePipVisible = false;
  overlay.querySelector('#btnToggleCamPip').addEventListener('click', (e) => {
    forcePipVisible = !forcePipVisible;
    const pipEl = document.getElementById('sharedCamBox');
    if (pipEl) pipEl.classList.toggle('visible', forcePipVisible);
    e.currentTarget.classList.toggle('is-active', forcePipVisible);
    e.currentTarget.textContent = forcePipVisible ? 'Janela PiP: Visível' : 'Janela PiP: Auto';
  });

  const btnGrid80 = overlay.querySelector('#btnToggleGrid80');
  function toggleDebugGrid() {
    const devGridEl = document.getElementById('ojoDevGrid');
    if (!devGridEl) return;
    const visible = devGridEl.classList.toggle('visible');
    btnGrid80.classList.toggle('is-active', visible);
    btnGrid80.textContent = visible ? 'Grid Guia (80u): Visível [G]' : 'Grid Guia (80u): Oculta [G]';
  }
  btnGrid80.addEventListener('click', toggleDebugGrid);

  overlay.querySelector('#btnToggleLegacyHud').addEventListener('click', (e) => {
    const active = document.body.classList.toggle('show-legacy-hud');
    e.currentTarget.classList.toggle('is-active', active);
    e.currentTarget.textContent = active ? 'HUD Interno Cenas: Visível' : 'HUD Interno Cenas: Oculto';
  });

  overlay.querySelector('#btnToggleFallback').addEventListener('click', (e) => {
    OPTICAL_CONFIG.fallbackFadeOnly = !OPTICAL_CONFIG.fallbackFadeOnly;
    e.currentTarget.classList.toggle('is-active', OPTICAL_CONFIG.fallbackFadeOnly);
    e.currentTarget.textContent = `Fallback Fade: ${OPTICAL_CONFIG.fallbackFadeOnly ? 'Ativo' : 'Off'}`;
  });

  overlay.querySelector('#btnTestWarpNow').addEventListener('click', () => {
    setOpen(false);
    setTimeout(() => eventBus.emit('ui:testTransition'), 60);
  });

  overlay.querySelector('#btnCopyDebugPreset').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const snapshot = {
      OPTICAL_CONFIG: { ...OPTICAL_CONFIG },
      DOF: dofSettings.stages,
      UI_DYNAMICS: { ...UI_DYNAMICS },
      audioMix: { ...mix },
      SCROLLBAR_PARAMS: {
        mainOmega: SCROLLBAR_PARAMS.mainOmega,
        echoOmega: SCROLLBAR_PARAMS.echoOmega,
      },
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(snapshot, null, 2));
      btn.textContent = 'Copiado ✓';
      setTimeout(() => { btn.textContent = 'Copiar Preset JSON'; }, 1400);
    } catch {
      console.log('OJO Preset Snapshot:', snapshot);
    }
  });

  overlay.querySelector('#btnCloseDebugModal').addEventListener('click', () => setOpen(false));
  overlay.addEventListener('pointerdown', (e) => {
    if (e.target === overlay) setOpen(false);
  });

  window.addEventListener('keydown', (e) => {

    if (e.key === 'Escape' && isOpen) setOpen(false);
  });

  return { toggleOpen, setOpen, toggleDebugGrid };
}

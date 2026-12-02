import { OPTICAL_CONFIG } from '../core/opticalPostFX.js';
import { SCROLLBAR_PARAMS } from './curvedScrollbar.js';

// Parâmetros globais de velocidade e resposta de elementos (acessíveis por qualquer módulo ou cena 3D)
export const UI_DYNAMICS = {
  globalSceneSpeed: 1.0,
  cursorFollowSpeed: 0.42,
  ringParallaxAmount: 14,
};

const customGroupsRegistry = [];
let dynamicMountContainer = null;

/**
 * Permite que qualquer experiência futura adicione controles ao painel [M] sem editar este arquivo.
 * Exemplo: registerDebugGroup({ title: 'HERO · ATMOSPHERE', controls: [...] })
 */
export function registerDebugGroup(groupDef) {
  customGroupsRegistry.push(groupDef);
  if (dynamicMountContainer) {
    renderCustomGroup(groupDef, dynamicMountContainer);
  }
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

export function mountDebugPanel({ host, eventBus, cameraManager, devGridEl }) {
  const overlay = document.createElement('aside');
  overlay.className = 'ojo-debug-modal';
  overlay.id = 'ojoDebugModal';
  overlay.setAttribute('aria-hidden', 'true');

  overlay.innerHTML = `
    <div class="ojo-debug-card" role="dialog" aria-label="Painel Técnico OJO">
      <header class="ojo-debug-header">
        <div>
          <span class="ojo-m-badge">DEV CONSOLE · [M]</span>
          <h2 class="ojo-debug-title">System & Calibration</h2>
        </div>
        <div class="ojo-debug-header-actions">
          <button type="button" class="ojo-drawer-tool-btn ojo-btn-inline" id="btnCopyDebugPreset">
            Copiar Preset JSON
          </button>
          <button type="button" class="ojo-debug-close" id="btnCloseDebugModal" title="Fechar [M / Esc]">
            ✕
          </button>
        </div>
      </header>

      <div class="ojo-debug-grid">
        <!-- COLUNA 1: CÂMERA, SISTEMA & VELOCIDADE DOS ELEMENTOS -->
        <div class="ojo-debug-col">
          <div class="ojo-m-section">
            <span class="ojo-m-kicker">CAMERA & INPUT STREAM</span>
            <div class="ojo-cam-row">
              <select id="uiCameraSelect" class="ojo-dbg-select" title="Selecionar câmera">
                <option value="">Câmera inativa (clique em Conectar)</option>
              </select>
              <button type="button" class="ojo-drawer-tool-btn ojo-btn-inline" id="btnInitCamDebug">
                Conectar
              </button>
            </div>
            <div class="ojo-dbg-btn-grid">
              <button type="button" class="ojo-drawer-tool-btn" id="btnToggleCamPip">
                Janela PiP: Auto
              </button>
              <button type="button" class="ojo-drawer-tool-btn" id="btnToggleGrid80">
                Grid Guia (80u): Oculta [G]
              </button>
              <button type="button" class="ojo-drawer-tool-btn" id="btnToggleLegacyHud">
                HUD Interno Cenas: Oculto
              </button>
              <button type="button" class="ojo-drawer-tool-btn ${OPTICAL_CONFIG.fallbackFadeOnly ? 'is-active' : ''}" id="btnToggleFallback">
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

        <!-- COLUNA 2: WARP & RELEASE + CURSOR RIPPLE -->
        <div class="ojo-debug-col">
          <div class="ojo-m-section">
            <span class="ojo-m-kicker">WARP & RELEASE · TRANSITION</span>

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

            <button type="button" class="ojo-drawer-tool-btn" id="btnTestWarpNow" style="margin-top:4px;">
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

  host.appendChild(overlay);
  dynamicMountContainer = overlay.querySelector('#ojoCustomDebugSlot');
  customGroupsRegistry.forEach((g) => renderCustomGroup(g, dynamicMountContainer));

  let isOpen = false;

  function setOpen(nextState) {
    isOpen = Boolean(nextState);
    overlay.classList.toggle('is-open', isOpen);
    overlay.setAttribute('aria-hidden', String(!isOpen));
    host.classList.toggle('is-debug-open', isOpen);
  }

  function toggleOpen() {
    setOpen(!isOpen);
  }

  // Helper de sliders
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

  // Sliders de Velocidade e Física
  bindSlider('rngSceneSpeed', 'valSceneSpeed', UI_DYNAMICS, 'globalSceneSpeed', (v) => `${v.toFixed(2)}x`, (v) => {
    eventBus.emit('debug:speedChange', { speed: v });
  });
  bindSlider('rngCursorSpeed',  'valCursorSpeed',  UI_DYNAMICS,      'cursorFollowSpeed',  (v) => v.toFixed(2));
  bindSlider('rngRingParallax', 'valRingParallax', UI_DYNAMICS,      'ringParallaxAmount', (v) => `${v}px`);
  bindSlider('rngScrollOmega',  'valScrollOmega',  SCROLLBAR_PARAMS, 'mainOmega',          (v) => v.toFixed(1));
  bindSlider('rngScrollEcho',   'valScrollEcho',   SCROLLBAR_PARAMS, 'echoOmega',          (v) => v.toFixed(1));

  // Sliders de Transição Óptica & Ripple
  bindSlider('rngTransDuration',  'valTransDuration',  OPTICAL_CONFIG, 'durationMs',     (v) => `${v}ms`);
  bindSlider('rngWarpInt',        'valWarpInt',        OPTICAL_CONFIG, 'warpIntensity',  (v) => v.toFixed(2));
  bindSlider('rngCurvature',      'valCurvature',      OPTICAL_CONFIG, 'curvature',      (v) => v.toFixed(2));
  bindSlider('rngZoomAmt',        'valZoomAmt',        OPTICAL_CONFIG, 'zoomAmount',     (v) => v.toFixed(2));
  bindSlider('rngChromaAmt',      'valChromaAmt',      OPTICAL_CONFIG, 'chromaAmount',   (v) => v.toFixed(2));
  bindSlider('rngTextDepthZ',     'valTextDepthZ',     OPTICAL_CONFIG, 'textDepthZ',     (v) => `${v}px`);
  bindSlider('rngRippleRadius',   'valRippleRadius',   OPTICAL_CONFIG, 'rippleRadiusPx', (v) => `${v}px`);
  bindSlider('rngRippleStrength', 'valRippleStrength', OPTICAL_CONFIG, 'rippleStrength', (v) => v.toFixed(2));
  bindSlider('rngRippleReverb',   'valRippleReverb',   OPTICAL_CONFIG, 'rippleReverb',   (v) => v.toFixed(2));

  // Controles de Câmera
  const btnInitCam = overlay.querySelector('#btnInitCamDebug');
  btnInitCam.addEventListener('click', async () => {
    if (!cameraManager) return;
    btnInitCam.textContent = 'Abrindo...';
    try {
      await cameraManager.startStream();
      cameraManager.showPreview('CALIBRAÇÃO · CAM');
      btnInitCam.textContent = 'Ativa ✓';
      btnInitCam.classList.add('is-active');
    } catch (err) {
      btnInitCam.textContent = 'Erro';
      console.error('Erro ao iniciar câmera pelo painel [M]:', err);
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

  // Grid 80u [G]
  const btnGrid80 = overlay.querySelector('#btnToggleGrid80');
  function toggleDebugGrid() {
    if (!devGridEl) return;
    const visible = devGridEl.classList.toggle('visible');
    btnGrid80.classList.toggle('is-active', visible);
    btnGrid80.textContent = visible ? 'Grid Guia (80u): Visível [G]' : 'Grid Guia (80u): Oculta [G]';
  }
  btnGrid80.addEventListener('click', toggleDebugGrid);

  // HUD Técnico Legado
  overlay.querySelector('#btnToggleLegacyHud').addEventListener('click', (e) => {
    const active = document.body.classList.toggle('show-legacy-hud');
    e.currentTarget.classList.toggle('is-active', active);
    e.currentTarget.textContent = active ? 'HUD Interno Cenas: Visível' : 'HUD Interno Cenas: Oculto';
  });

  // Fallback Fade Simples
  overlay.querySelector('#btnToggleFallback').addEventListener('click', (e) => {
    OPTICAL_CONFIG.fallbackFadeOnly = !OPTICAL_CONFIG.fallbackFadeOnly;
    e.currentTarget.classList.toggle('is-active', OPTICAL_CONFIG.fallbackFadeOnly);
    e.currentTarget.textContent = `Fallback Fade: ${OPTICAL_CONFIG.fallbackFadeOnly ? 'Ativo' : 'Off'}`;
  });

  // Testar Transição
  overlay.querySelector('#btnTestWarpNow').addEventListener('click', () => {
    eventBus.emit('ui:testTransition');
  });

  // Copiar Preset JSON calibrado para a área de transferência
  overlay.querySelector('#btnCopyDebugPreset').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const snapshot = {
      OPTICAL_CONFIG: { ...OPTICAL_CONFIG },
      UI_DYNAMICS: { ...UI_DYNAMICS },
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

  // Fechar no botão X ou clicando no fundo externo do modal
  overlay.querySelector('#btnCloseDebugModal').addEventListener('click', () => setOpen(false));
  overlay.addEventListener('pointerdown', (e) => {
    if (e.target === overlay) setOpen(false);
  });

  // Atalhos Globais: [M] abre/fecha o painel de configurações; [G] liga/desliga o grid; [Esc] fecha
  window.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) {
      if (e.key === 'Escape' && isOpen) setOpen(false);
      return;
    }

    if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      toggleOpen();
    } else if (e.key === 'g' || e.key === 'G') {
      toggleDebugGrid();
    } else if (e.key === 'Escape' && isOpen) {
      setOpen(false);
    }
  });

  return { toggleOpen, setOpen };
}
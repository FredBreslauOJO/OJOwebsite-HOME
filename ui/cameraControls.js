import { cameraManager as cam } from '../core/cameraManager.js';

// The panel is lazy-loaded and may be mounted before or after camera access.
export function bindCameraControls(overlay, { picker = false, isPt = () => true } = {}) {
  const select = overlay.querySelector(picker ? 'select' : '#uiCameraSelect');
  const button = overlay.querySelector('#btnInitCamDebug');
  const status = document.createElement('small');
  status.setAttribute('role', 'status');
  if (picker) overlay.append(status);
  else select.parentElement.after(status);
  let open = false, busy = false, revision = 0;

  function message(text = '') {
    status.hidden = !text;
    status.textContent = text;
  }

  async function refresh() {
    if (!open) return;
    const version = ++revision;
    const track = cam.stream?.getVideoTracks()[0];
    const active = track?.readyState === 'live';
    const id = active ? track.getSettings().deviceId : '';
    const pt = isPt();
    if (picker) {
      overlay.hidden = !active;
      select.setAttribute('aria-label', pt ? 'Escolher câmera' : 'Choose camera');
    } else {
      button.disabled = busy || !cam.videoEl;
      button.classList.toggle('is-active', active);
      button.textContent = busy ? 'Abrindo…' : active ? 'Ativa ✓' : 'Conectar';
    }
    select.disabled = true;
    select.replaceChildren(new Option(active ? track.label || (pt ? 'Câmera ativa' : 'Active camera') :
      cam.videoEl ? 'Câmera inativa (clique em Conectar)' : 'Abra a experiência para conectar', id || ''));
    if (!active || busy) return;

    // Device discovery can fail independently of a working capture.
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      if (version !== revision) return;
      const cameras = devices.filter(d => d.kind === 'videoinput' && d.deviceId);
      if (!cameras.length) return;
      if (cameras.some(d => d.deviceId === id)) select.replaceChildren();
      cameras.forEach((d, i) => select.add(new Option(d.label || (pt ? 'Câmera ' : 'Camera ') + (i+1), d.deviceId)));
      select.value = id || '';
      select.disabled = select.options.length < 2;
      if (picker) overlay.hidden = select.disabled;
      select.title = select.selectedOptions[0]?.text || '';
    } catch (err) {
      if (version === revision) message(pt ? 'Não foi possível listar as câmeras.' : 'Could not list cameras.');
    }
  }

  async function connect(id) {
    if (busy || !cam.videoEl) return;
    busy = true;
    message();
    refresh();
    try {
      await cam.startStream(id);
      if (!id) cam.showPreview('CALIBRAÇÃO · CAM');
    } catch (err) {
      if (err.name !== 'AbortError') {
        message(!isPt() ? 'Could not switch cameras.' : err.name === 'NotAllowedError' ? 'Permita o uso da câmera no navegador.' :
          'Não foi possível abrir a câmera selecionada (' + err.name + ').');
      }
    } finally {
      busy = false;
      refresh();
    }
  }

  select.addEventListener('change', () => connect(select.value));
  button?.addEventListener('click', () => connect(null));
  cam.addEventListener('change', () => { message(); refresh(); });
  return {
    setOpen(value) {
      open = value;
      if (!open) message();
      revision++;
      navigator.mediaDevices?.removeEventListener?.('devicechange', refresh);
      if (open) {
        message();
        navigator.mediaDevices?.addEventListener?.('devicechange', refresh);
        refresh();
      }
    },
  };
}

export function createCameraPicker() {
  const element = document.createElement('label');
  element.className = 'ojo-camera-picker';
  element.hidden = true;
  element.innerHTML = '<select class="ojo-pill-btn"></select>';
  let pt = false;
  const controls = bindCameraControls(element, { picker: true, isPt: () => pt });
  return {
    element,
    setActive(active, portuguese) {
      pt = portuguese;
      controls.setOpen(active);
    },
  };
}

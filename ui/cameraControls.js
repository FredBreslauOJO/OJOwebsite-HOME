import { cameraManager as cam } from '../core/cameraManager.js';

// The panel is lazy-loaded and may be mounted before or after camera access.
export function bindCameraControls(overlay) {
  const select = overlay.querySelector('#uiCameraSelect');
  const button = overlay.querySelector('#btnInitCamDebug');
  const status = document.createElement('small');
  status.setAttribute('role', 'status');
  select.parentElement.after(status);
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
    button.disabled = busy || !cam.videoEl;
    button.classList.toggle('is-active', active);
    button.textContent = busy ? 'Abrindo…' : active ? 'Ativa ✓' : 'Conectar';
    select.disabled = true;
    select.replaceChildren(new Option(active ? track.label || 'Câmera ativa' :
      cam.videoEl ? 'Câmera inativa (clique em Conectar)' : 'Abra a experiência para conectar', id || ''));
    if (!active || busy) return;

    // Device discovery can fail independently of a working capture.
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      if (version !== revision) return;
      const cameras = devices.filter(d => d.kind === 'videoinput' && d.deviceId);
      if (!cameras.length) return;
      if (cameras.some(d => d.deviceId === id)) select.replaceChildren();
      cameras.forEach((d, i) => select.add(new Option(d.label || 'Câmera ' + (i+1), d.deviceId)));
      select.value = id || '';
      select.disabled = select.options.length < 2;
    } catch (err) {
      if (version === revision) message('Câmera ativa. Não foi possível listar os dispositivos.');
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
        message(err.name === 'NotAllowedError' ? 'Permita o uso da câmera no navegador.' :
          'Não foi possível abrir a câmera selecionada (' + err.name + ').');
      }
    } finally {
      busy = false;
      refresh();
    }
  }

  select.addEventListener('change', () => connect(select.value));
  button.addEventListener('click', () => connect(null));
  cam.addEventListener('change', () => { message(); refresh(); });
  return {
    setOpen(value) {
      open = value;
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

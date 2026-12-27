const STORAGE_KEY = 'ojo_lp_return_state';

let memoryState = null;

export function saveLpReturn({ route, stopIndex }) {
  if (!route) return;
  const payload = {
    route,
    stopIndex: Number.isFinite(stopIndex) ? stopIndex : 0,
    pending: true,
  };
  memoryState = payload;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {}
}

export function getLpReturn() {
  if (memoryState) return memoryState;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      memoryState = JSON.parse(raw);
      return memoryState;
    }
  } catch {}
  return null;
}

export function acknowledgePendingLpReturn() {
  const cur = getLpReturn();
  if (!cur?.pending) return false;
  cur.pending = false;
  memoryState = cur;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(cur));
  } catch {}
  return true;
}

export function consumeLpReturnStop(targetRoute) {
  const cur = getLpReturn();
  if (!cur || cur.route !== targetRoute) return null;
  const stop = cur.stopIndex;
  clearLpReturn();
  return Number.isFinite(stop) ? stop : null;
}

export function clearLpReturn() {
  memoryState = null;
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {}
}

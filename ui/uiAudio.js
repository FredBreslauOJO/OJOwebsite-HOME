import { registerDebugGroup } from './debugPanel.js';

export const AUDIO_CONFIG = {
  transitionVolume: 0.85,
  sliderHoverVolume: 0.65,
};

const AUDIO_PATHS = {
  transition: './assets/audio/Transitions_Pages.mp3',
  sliderHover: './assets/audio/Digital_Hover.mp3',
};

let audioCtx = null;
const decodedBuffers = {
  transition: null,
  sliderHover: null,
};
const rawArrayBuffers = {
  transition: null,
  sliderHover: null,
};

let lastHoverPlayMs = 0;
let initialized = false;

function ensureAudioContext() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  return audioCtx;
}

async function decodeIfNeeded(key) {
  if (decodedBuffers[key]) return decodedBuffers[key];
  const ctx = ensureAudioContext();
  if (!ctx || !rawArrayBuffers[key]) return null;

  try {
    // Clona o ArrayBuffer caso precise decodificar com segurança
    const copy = rawArrayBuffers[key].slice(0);
    decodedBuffers[key] = await ctx.decodeAudioData(copy);
    return decodedBuffers[key];
  } catch (err) {
    console.warn(`[OJO Audio] Erro ao decodificar "${key}":`, err);
    return null;
  }
}

async function preloadSound(key, url) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    rawArrayBuffers[key] = await res.arrayBuffer();
    await decodeIfNeeded(key);
  } catch (err) {
    console.warn(`[OJO Audio] Falha ao carregar ${url}:`, err);
  }
}

function playFallbackHtmlAudio(url, volume) {
  if (volume <= 0.001) return;
  const el = new Audio(url);
  el.volume = Math.max(0, Math.min(1, volume));
  el.play().catch(() => {});
}

async function triggerSound(key, volume, isDirectGesture = false) {
  if (volume <= 0.001) return;

  const ctx = ensureAudioContext();
  if (!ctx) {
    playFallbackHtmlAudio(AUDIO_PATHS[key], volume);
    return;
  }

  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return;
    }
    // Evita enfileirar hovers antes do primeiro gesto permitido pelo navegador
    if (ctx.state !== 'running' && !isDirectGesture) return;
  }

  if (ctx.state !== 'running') return;

  const buffer = decodedBuffers[key] || (await decodeIfNeeded(key));
  if (!buffer) {
    if (isDirectGesture) playFallbackHtmlAudio(AUDIO_PATHS[key], volume);
    return;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const gainNode = ctx.createGain();
  gainNode.gain.value = volume;

  source.connect(gainNode);
  gainNode.connect(ctx.destination);
  source.start(0);
}

export function playTransitionSound() {
  triggerSound('transition', AUDIO_CONFIG.transitionVolume, true);
}

export function playSliderHoverSound() {
  const now = performance.now();
  if (now - lastHoverPlayMs < 38) return;
  lastHoverPlayMs = now;
  triggerSound('sliderHover', AUDIO_CONFIG.sliderHoverVolume, false);
}

export function playSliderClickSound() {
  lastHoverPlayMs = performance.now();
  triggerSound('sliderHover', AUDIO_CONFIG.sliderHoverVolume, true);
}

export function initUIAudio({ eventBus }) {
  if (initialized) return;
  initialized = true;

  preloadSound('transition', AUDIO_PATHS.transition);
  preloadSound('sliderHover', AUDIO_PATHS.sliderHover);

  // Desbloqueia o motor de áudio na fase de captura logo na primeira interação do usuário
  const unlock = () => {
    const ctx = ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  };

  window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
  window.addEventListener('keydown', unlock, { capture: true, passive: true });
  window.addEventListener('touchstart', unlock, { capture: true, passive: true });

  // Toca Transitions_Pages.mp3 a cada transição entre capítulos
  eventBus.on('transition:start', () => {
    playTransitionSound();
  });

  // Registra controles de volume no painel oculto [M]
  registerDebugGroup({
    title: 'AUDIO · UI & TRANSITIONS',
    controls: [
      {
        label: 'Volume Transição',
        target: AUDIO_CONFIG,
        key: 'transitionVolume',
        min: 0,
        max: 1.5,
        step: 0.05,
        format: (v) => `${Math.round(v * 100)}%`,
      },
      {
        label: 'Volume Slider (Hover/Click)',
        target: AUDIO_CONFIG,
        key: 'sliderHoverVolume',
        min: 0,
        max: 1.5,
        step: 0.05,
        format: (v) => `${Math.round(v * 100)}%`,
      },
    ],
  });
}
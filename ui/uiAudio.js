import { channelOutput, mixGain } from './audioMix.js';
export const AUDIO_CONFIG = {
  ambienceVolume: 0.12,
  transitionVolume: 0.10,
  sliderHoverVolume: 0.20,
};

const AUDIO_PATHS = {
  encounterImpact: './assets/audio/dragon-studio-suspenseful-boom-451863.mp3',
  platform: './assets/audio/SFX_PLatform.mp3',
  ambience: './assets/audio/meditation.mp3',
  transition: './assets/audio/Transitions_Pages.mp3',
  sliderHover: './assets/audio/Digital_Hover.mp3',
};

let audioCtx = null;
const decodedBuffers = {
  ambience: null,
  transition: null,
  sliderHover: null,
};
const rawArrayBuffers = {
  ambience: null,
  transition: null,
  sliderHover: null,
};

let lastHoverPlayMs = 0;
let lastTransitionPlayMs = 0;
let initialized = false;
let busBound = false;

export function ensureAudioContext() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
      audioCtx.addEventListener('statechange', syncExperienceSound);
    }
  }
  return audioCtx;
}

async function decodeIfNeeded(key) {
  if (decodedBuffers[key]) return decodedBuffers[key];
  const ctx = ensureAudioContext();
  if (!ctx || !rawArrayBuffers[key]) return null;

  try {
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

async function triggerSound(key, volume, isDirectGesture, channel) {
  if (volume <= 0.001 || (experienceBar && muted)) return;

  const ctx = ensureAudioContext();
  if (experienceBar && ctx?.state !== 'running') return;
  if (!ctx) {
    playFallbackHtmlAudio(AUDIO_PATHS[key], volume * mixGain(channel));
    return;
  }

  if (ctx.state === 'suspended') {
    if (!isDirectGesture) return;
    try {
      await ctx.resume();
    } catch {
      return;
    }
    if (ctx.state !== 'running' && !isDirectGesture) return;
  }

  if (ctx.state !== 'running') return;

  const buffer = decodedBuffers[key] || (await decodeIfNeeded(key));
  if (!buffer) {
    if (isDirectGesture) playFallbackHtmlAudio(AUDIO_PATHS[key], volume * mixGain(channel));
    return;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const gainNode = ctx.createGain();
  gainNode.gain.value = volume;

  source.connect(gainNode);
  gainNode.connect(channelOutput(channel, experienceBar ? experienceOutput() : ctx.destination));
  source.start(0);
}

let impactLoading;
export function preloadEncounterImpact() {
  if (!decodedBuffers.encounterImpact) {
    impactLoading ??= preloadSound('encounterImpact', AUDIO_PATHS.encounterImpact)
      .finally(() => { impactLoading = null; });
  }
  return impactLoading;
}

export function playEncounterImpact() {
  if (experienceBar && !document.hidden) triggerSound('encounterImpact', .8, false, 'impact');
}

export function preloadPlatformSound() {
  if (!decodedBuffers.platform) return preloadSound('platform', AUDIO_PATHS.platform);
}

export function playPlatformSound() {
  if (experienceBar) triggerSound('platform', 0.48, true, 'hand');
}

export function playTransitionSound() {
  const now = performance.now();
  if (now - lastTransitionPlayMs < 65) return;
  lastTransitionPlayMs = now;
  triggerSound('transition', AUDIO_CONFIG.transitionVolume, true, 'transition');
}

export function playSliderHoverSound() {
  const now = performance.now();
  if (now - lastHoverPlayMs < 38) return;
  lastHoverPlayMs = now;
  triggerSound('sliderHover', AUDIO_CONFIG.sliderHoverVolume, false, 'hover');
}

export function playSliderClickSound() {
  lastHoverPlayMs = performance.now();
  triggerSound('sliderHover', AUDIO_CONFIG.sliderHoverVolume, true, 'click');
}

export function initUIAudio({ eventBus } = {}) {
  if (!initialized) {
    initialized = true;
    preloadSound('transition', AUDIO_PATHS.transition);
    preloadSound('sliderHover', AUDIO_PATHS.sliderHover);

    const unlock = (event) => {
      if (experienceBar && event.target?.closest?.("#ojoGlobalAudioBtn")) return;
      const ctx = ensureAudioContext();
      if (ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
        ctx.resume().catch(() => {});
      }
    };

    document.addEventListener('visibilitychange', syncExperienceSound);
    window.addEventListener('click', unlock, true);
    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true, passive: true });
    window.addEventListener('touchend', unlock, { capture: true, passive: true });
    window.addEventListener('touchstart', unlock, { capture: true, passive: true });
  }

  if (eventBus && !busBound) {
    busBound = true;
    eventBus.on('transition:start', () => {
      playTransitionSound();
    });
  }
}

// One context survives the asynchronous loading of all eight chapters.
let experienceBar = null;
let master = null;
let ambience = null;
let loadingAmbience = false;
let volume = 0.85;
let muted = false;

export function experienceOutput(channel) {
  const ctx = ensureAudioContext();
  if (!ctx) return null;
  if (!master) {
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
  }
  return channel ? channelOutput(channel, master) : master;
}

function syncExperienceSound() {
  const ctx = audioCtx;
  if (!ctx || !master) return;
  const enabled = experienceBar && !muted && !document.hidden;
  const playing = enabled && ctx.state === 'running';
  master.gain.setTargetAtTime(playing ? volume ** 2.2 : 0, ctx.currentTime, 0.035);
  if (experienceBar) {
    experienceBar.setAudioControl({
      visible: true, volume, unmuted: !muted && ctx.state === 'running', playing: Boolean(playing),
      onToggle() {
        if (ctx.state !== 'running') {
          muted = false;
          ctx.resume().catch(() => {});
        } else {
          muted = !muted;
        }
        syncExperienceSound();
      },
      onVolumeChange(value) {
        muted = value <= 0.005;
        if (!muted) volume = value;
        syncExperienceSound();
      },
    });
  }
  if (!playing || ambience || loadingAmbience) return;
  if (!decodedBuffers.ambience) {
    loadingAmbience = true;
    preloadSound('ambience', AUDIO_PATHS.ambience).then(() => {
      loadingAmbience = false;
      if (decodedBuffers.ambience) syncExperienceSound();
    });
    return;
  }
  ambience = ctx.createBufferSource();
  ambience.buffer = decodedBuffers.ambience;
  ambience.loop = true;
  const bed = ctx.createGain();
  bed.gain.value = 0;
  bed.gain.setTargetAtTime(AUDIO_CONFIG.ambienceVolume, ctx.currentTime, 0.7);
  ambience.connect(bed).connect(experienceOutput('ambience'));
  ambience.start();
}

export function setExperienceAudio(bar) {
  if (bar) {
    if (!experienceOutput()) return;
    experienceBar = bar;
  } else {
    if (!experienceBar) return;
    experienceBar.setAudioControl({ visible: false, onToggle: null });
    experienceBar = null;
    if (ambience) ambience.stop(audioCtx.currentTime + 0.15);
    ambience = null;
  }
  syncExperienceSound();
}

export function playCrystalTap() {
  const ctx = audioCtx;
  if (!experienceBar || muted || document.hidden || ctx?.state !== 'running') return;
  const now = ctx.currentTime;
  // Inharmonic partials decay faster than the glassy fundamental.
  for (const [hz, peak, decay] of [[1046.5, .068, .44], [2428, .032, .24], [3910, .016, .12]]) {
    const osc = ctx.createOscillator(), env = ctx.createGain();
    osc.frequency.value = hz;
    env.gain.setValueAtTime(0, now);
    env.gain.linearRampToValueAtTime(peak, now + .004);
    env.gain.exponentialRampToValueAtTime(.0001, now + decay);
    osc.connect(env).connect(experienceOutput('crystals'));
    osc.start(now);
    osc.stop(now + decay);
  }
}

export function playExperienceCue(channel, frequency) {
  const ctx = audioCtx;
  if (!experienceBar || muted || document.hidden || ctx?.state !== 'running') return;
  const osc = ctx.createOscillator(), env = ctx.createGain();
  const now = ctx.currentTime;
  osc.frequency.value = frequency;
  env.gain.setValueAtTime(0, now);
  env.gain.linearRampToValueAtTime(0.055, now + 0.05);
  env.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);
  osc.connect(env).connect(experienceOutput(channel));
  osc.start(now);
  osc.stop(now + 1.7);
}

// A sustained fundamental plus harmonics for speakers that cannot reproduce sub-bass.
export function startEncounterField() {
  const ctx = ensureAudioContext();
  if (!ctx) return null;
  const envelope = ctx.createGain();
  envelope.gain.value = 0;
  envelope.connect(experienceOutput('field'));
  const tones = [[1, 1], [2, .38], [3, .23], [4, .12]].map(([ratio, level]) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 49 * ratio;
    gain.gain.value = level;
    osc.connect(gain).connect(envelope);
    osc.start();
    return osc;
  });
  return {
    update(energy, pulse) {
      const now = ctx.currentTime;
      envelope.gain.setTargetAtTime(.23 * energy * pulse, now, .035);
      const detune = 185 * energy + 16 * pulse;
      for (const osc of tones) osc.detune.setTargetAtTime(detune, now, .09);
    },
    stop() {
      const now = ctx.currentTime;
      envelope.gain.setTargetAtTime(0, now, .045);
      tones[0].onended = () => envelope.disconnect();
      for (const osc of tones) osc.stop(now + .32);
    },
  };
}

// A single low note with a soft amplitude pulse, released without clicks.
export function startHoldPulse() {
  const ctx = ensureAudioContext();
  if (!ctx) return () => {};
  const bass = ctx.createOscillator();
  const harmonic = ctx.createOscillator();
  const pulse = ctx.createOscillator();
  const depth = ctx.createGain(), shimmer = ctx.createGain();
  const beat = ctx.createGain(), envelope = ctx.createGain();
  bass.frequency.value = 65.41;
  harmonic.frequency.value = 130.82;
  shimmer.gain.value = 0.24;
  pulse.frequency.value = 1.32;
  depth.gain.value = 0.048;
  beat.gain.value = 0.062;
  pulse.connect(depth).connect(beat.gain);
  bass.connect(beat);
  harmonic.connect(shimmer).connect(beat);
  beat.connect(envelope).connect(experienceOutput('hold'));
  envelope.gain.value = 0;
  envelope.gain.setTargetAtTime(1, ctx.currentTime, 0.018);
  const oscillators = [bass, harmonic, pulse];
  for (const osc of oscillators) osc.start();
  return () => {
    const now = ctx.currentTime;
    envelope.gain.setTargetAtTime(0, now, 0.024);
    for (const osc of oscillators) osc.stop(now + 0.15);
  };
}

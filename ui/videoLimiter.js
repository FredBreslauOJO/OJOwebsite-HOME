export const VIDEO_LIMITER_CONFIG = {
  levelerThresholdDb: -24,
  levelerKneeDb: 18,
  levelerRatio: 3.5,
  levelerAttackSec: 0.012,
  levelerReleaseSec: 0.28,
  makeupGain: 1.55,
  limiterThresholdDb: -12,
  limiterKneeDb: 2,
  limiterRatio: 20,
  limiterAttackSec: 0.002,
  limiterReleaseSec: 0.1,
  comfortTrimGain: 0.72,
};

const attachedVideos = new WeakMap();

/**
 * Attach a real-time Web Audio leveler + brickwall limiter to an HTMLVideoElement.
 * Pre-fade compression keeps quiet and loud videos at a balanced medium volume,
 * while the post-limiter gain node handles fades and fader scaling cleanly.
 */
export function attachVideoLimiter(videoEl, ctx, config = VIDEO_LIMITER_CONFIG) {
  if (!videoEl || !ctx || typeof ctx.createMediaElementSource !== 'function') {
    return null;
  }

  const existing = attachedVideos.get(videoEl);
  if (existing) {
    if (existing.ctx === ctx && !existing.disposed) return existing;
    return null;
  }

  let source;
  try {
    source = ctx.createMediaElementSource(videoEl);
  } catch {
    return null;
  }

  const leveler = ctx.createDynamicsCompressor();
  leveler.threshold.value = config.levelerThresholdDb;
  leveler.knee.value = config.levelerKneeDb;
  leveler.ratio.value = config.levelerRatio;
  leveler.attack.value = config.levelerAttackSec;
  leveler.release.value = config.levelerReleaseSec;

  const makeup = ctx.createGain();
  makeup.gain.value = config.makeupGain;

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = config.limiterThresholdDb;
  limiter.knee.value = config.limiterKneeDb;
  limiter.ratio.value = config.limiterRatio;
  limiter.attack.value = config.limiterAttackSec;
  limiter.release.value = config.limiterReleaseSec;

  const comfortTrim = ctx.createGain();
  comfortTrim.gain.value = config.comfortTrimGain;

  const outputGain = ctx.createGain();
  outputGain.gain.value = 0;

  source.connect(leveler);
  leveler.connect(makeup);
  makeup.connect(limiter);
  limiter.connect(comfortTrim);
  comfortTrim.connect(outputGain);
  outputGain.connect(ctx.destination);

  const pipeline = {
    ctx,
    disposed: false,
    setGain(nextGain) {
      if (pipeline.disposed) return;
      const g = Math.max(0, Math.min(1, Number.isFinite(nextGain) ? nextGain : 0));
      outputGain.gain.setTargetAtTime(g, ctx.currentTime, 0.012);
    },
    dispose() {
      if (pipeline.disposed) return;
      pipeline.disposed = true;
      try { source.disconnect(); } catch {}
      try { leveler.disconnect(); } catch {}
      try { makeup.disconnect(); } catch {}
      try { limiter.disconnect(); } catch {}
      try { comfortTrim.disconnect(); } catch {}
      try { outputGain.disconnect(); } catch {}
    },
  };

  attachedVideos.set(videoEl, pipeline);
  return pipeline;
}

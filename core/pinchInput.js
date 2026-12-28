import { OneEuroFilter } from './cameraManager.js';

export const pinchViewport = '(max-width: 860px), (max-width: 1024px) and (max-height: 540px)';

export function createPinchReader() {
  const x = new OneEuroFilter(1.5, .05);
  const y = new OneEuroFilter(1.5, .05);
  const scale = new OneEuroFilter(.9, .025);
  const pinch = new OneEuroFilter(2, .05);
  return (lm, video, mobile, now) => {
    const aspect = mobile && video?.videoHeight ? video.videoWidth / video.videoHeight : 1;
    const distance = (a,b) => Math.hypot((lm[a].x - lm[b].x) * aspect, lm[a].y - lm[b].y);
    const palm = Math.max(distance(9,0), distance(5,17) * 1.25);
    const scale2D = scale.filter(Math.max(palm, .06), now);
    const ratio = pinch.filter(distance(4,8) / (mobile ? Math.max(palm, .04) : scale2D), now);
    const center = axis => (lm[4][axis] + lm[8][axis]) * .325 + lm[5][axis] * .35;
    return {
      scale2D, ratio,
      ndcX: x.filter(1 - 2 * center('x'), now),
      ndcY: y.filter(1 - 2 * center('y'), now),
      closing: ratio < (mobile ? .44 : .38),
      opening: ratio > (mobile ? .69 : .62),
    };
  };
}

export function stylePinchCursor(dot, ring, ratio, pinching, mobileGrab) {
  dot.material.color.setHex(mobileGrab ? 0xffc16b : pinching ? 0xb8ff57 : 0x38bdf8);
  ring.scale.setScalar(Math.max(.45, Math.min(2.1, ratio * 1.6)));
}

// Screen-space distances keep adjacent joints selectable even in portrait.
export function nearestLight(lights, pointer, aspect, radius, previous) {
  let best = null, distance = Infinity;
  for (const {id, pos} of lights) {
    if (Math.abs(pos.z) > 1 || Math.abs(pos.x) > 1 || Math.abs(pos.y) > 1) continue;
    const d = Math.hypot((pos.x - pointer.x) * aspect, pos.y - pointer.y);
    const score = d - (id === previous ? radius * .12 : 0);
    if (d <= radius && score < distance) {
      best = id;
      distance = score;
    }
  }
  return best;
}

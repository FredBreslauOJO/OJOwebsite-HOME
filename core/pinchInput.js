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
    const rawRatio = distance(4,8) / (mobile ? Math.max(palm, .04) : scale2D);
    const ratio = pinch.filter(rawRatio, now);
    const center = axis => (lm[4][axis] + lm[8][axis]) * .325 + lm[5][axis] * .35;
    return {
      scale2D, ratio, rawRatio,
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

// One capture per pinch. A completed interaction must not capture a second target
// until the fingers have opened, even when the scene releases it first.
export function createPinchGrip() {
  let since = null, opening = null, consumed = false;
  return {
    reset() { since = opening = null; consumed = false; },
    sample({closing, opening: open}, mobile, now) {
      const started = since === null && closing;
      if (started) since = now;
      if (since !== null && open) {
        opening ??= now;
        if (now - opening >= 100) this.reset();
      } else opening = null;
      return {
        started, pinching: since !== null, dragging: since !== null && opening === null,
        canGrab: !consumed && since !== null && opening === null && (mobile || now - since <= 250),
      };
    },
    consume() { consumed = true; },
  };
}

export function pickPinchTarget(ndc, camera, raycaster, proxies, owner, candidates, position, projected, mobile) {
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(proxies, false);
  const targets = hits.length ? hits.map(hit => owner(hit.object)) : candidates;
  let best = null;
  let limit = hits.length ? Infinity : mobile ? Math.min(.36, .24 / camera.aspect) : .28;
  for (const target of targets) {
    projected.copy(position(target)).project(camera);
    if (Math.abs(projected.z) > 1) continue;
    const d = Math.hypot(projected.x - ndc.x, (projected.y - ndc.y) / (mobile ? camera.aspect : 1));
    if (d < limit) { limit = d; best = target; }
  }
  return best;
}

export function createPinchCursor(THREE, scene) {
  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(.21, 24, 24),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, roughness: .2 })
  );
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(.58, .76, 32),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: .75 })
  );
  dot.add(ring);
  dot.visible = false;
  scene.add(dot);
  return {dot, ring};
}

export function followPinch(cursor, target, dt) {
  cursor.lerp(target, 1 - Math.exp(-Math.min(dt, .05) * 18));
}

// Resistance uses screen-space joint targets. Keep a small hysteresis at the
// boundary so the closing fingers don't switch from the head to a nearby wrist.
export function snapJoint(points, pointer, width, height, previous) {
  const radius = Math.min(76, Math.max(38, height * .072));
  let best = null, bestScore = Infinity;
  for (const p of points) {
    if (Math.abs(p.z) > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) continue;
    const central = p.id === 'head' || p.id === 'chest' || p.id === 'pelvis';
    const distance = Math.hypot((p.x-pointer.x)*width/2, (p.y-pointer.y)*height/2);
    const score = distance - (p.id === previous ? radius * .22 : 0);
    if (score <= radius * (central ? 1.3 : .9) && score < bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

export function createResistanceGrip() {
  const grip = createPinchGrip();
  let until = 0, last = null;
  return {
    reset() { grip.reset(); until = 0; last = null; },
    rupture(now, x, y) {
      last = {x, y};
      until = now + 550;
    },
    remaining(now) { return Math.max(0, Math.min(1, (until - now) / 550)); },
    consume() { grip.consume(); },
    sample(reading, mobile, now) {
      const {ndcX, ndcY, rawRatio} = reading;
      // A fresh pinch interrupts recoil. A continuously closed hand can also
      // move on to another light, but staying still must never farm ruptures.
      if (last && now >= until && Math.hypot(ndcX-last.x, ndcY-last.y) > .09) {
        grip.reset();
        last = null;
      }
      const open = rawRatio > (mobile ? .69 : .62);
      const gesture = grip.sample({closing: reading.closing && !open, opening: open}, true, now);
      if (!gesture.pinching) { last = null; until = 0; }
      return gesture;
    }
  };
}

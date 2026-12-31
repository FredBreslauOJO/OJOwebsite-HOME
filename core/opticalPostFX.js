import * as THREE from 'three-raw';
import { gsap } from 'gsap';
import { dofDefaults } from './dofDefaults.js';

const dofMode = new URLSearchParams(window.location.search).get('dof');
export const editingDof = dofMode === 'edit';
export const dofSettings = { stages: Object.create(null), bypass: false };
const isCoarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
const useDof = editingDof || dofMode === '1' || (dofMode !== '0' && !isCoarsePointer);

function isMobileViewport() {
  return isCoarsePointer || window.innerWidth <= 860;
}

let mobileDpr = 1.5;
// Start conservatively. Budget physical pixels as well as CSS scale on large displays.
const desktopProfiles = [
  { scale: .65, pixels: 1000000, samples: 0 },
  { scale: .85, pixels: 1600000, samples: 0 },
  { scale: 1.25, pixels: 2600000, samples: 0 },
  { scale: 2, pixels: 4800000, samples: 4 },
];
let desktopLevel = 2;
function targetSamples() {
  return OPTICAL_CONFIG.fallbackFadeOnly || isMobileViewport() ? 0 : desktopProfiles[desktopLevel].samples;
}
function getEffectiveDpr() {
  const native = window.devicePixelRatio || 1;
  if (isMobileViewport()) return Math.min(native, mobileDpr);
  const { scale, pixels } = desktopProfiles[desktopLevel];
  return Math.min(native, scale, Math.sqrt(pixels / (window.innerWidth * window.innerHeight)));
}

// Probe the actual rendering surface. WebGL context attributes are fixed on
// the first getContext call, so use the same settings as the master renderer.
const contextOptions = {
  alpha: true,
  antialias: false,
  powerPreference: 'high-performance',
  stencil: false,
  depth: false,
};

export function checkWebGLSupport(canvas = document.getElementById('ojo-webgl-canvas')) {
  try {
    return Boolean(canvas?.getContext('webgl2', contextOptions));
  } catch {
    return false;
  }
}

export const OPTICAL_CONFIG = {
  contactStrength: 0.14,
  grainStrength: new URLSearchParams(window.location.search).get('grain') === '0' ? 0 : 0.04,
  durationMs: 950,
  warpIntensity: 1.50,
  curvature: 2.00,
  zoomAmount: 0.24,
  chromaAmount: 1.50,
  textDepthZ: 350,

  rippleRadiusPx: 95,
  rippleStrength: 0.45,
  rippleReverb: 0.84,

  fallbackFadeOnly: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false,
};

const VERT_QUAD = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAG_RIPPLE_SIM = /* glsl */ `
  precision highp float;
  varying vec2 vUv;

  uniform sampler2D tPrev;
  uniform vec2 uTexel;
  uniform vec2 uResolution;
  uniform vec2 uMousePx;
  uniform vec2 uPrevMousePx;
  uniform float uRadiusPx;
  uniform float uReverb;
  uniform float uPointerMoved;

  void main() {
    vec4 state = texture2D(tPrev, vUv);
    float nL = texture2D(tPrev, vUv - vec2(uTexel.x, 0.0)).r;
    float nR = texture2D(tPrev, vUv + vec2(uTexel.x, 0.0)).r;
    float nD = texture2D(tPrev, vUv - vec2(0.0, uTexel.y)).r;
    float nU = texture2D(tPrev, vUv + vec2(0.0, uTexel.y)).r;

    float avg = 0.25 * (nL + nR + nD + nU);
    float waveSpeed = mix(0.05, 0.42, uReverb);
    float damping = mix(0.66, 0.966, uReverb);

    float velH = (state.r - state.g) * damping;
    float nextH = (state.r + velH + (avg - state.r) * waveSpeed * 2.0) * damping;

    vec2 fragPx = vUv * uResolution;
    vec2 seg = uMousePx - uPrevMousePx;
    float segLenSq = dot(seg, seg);
    float tSeg = segLenSq > 0.001 ? clamp(dot(fragPx - uPrevMousePx, seg) / segLenSq, 0.0, 1.0) : 1.0;
    vec2 closestPx = uPrevMousePx + seg * tSeg;
    float distPx = length(fragPx - closestPx);

    float moveSpeed = sqrt(segLenSq);
    float speedFactor = clamp(moveSpeed / 20.0, 0.0, 1.45) * uPointerMoved;

    float rNorm = distPx / max(8.0, uRadiusPx);
    float brush = (rNorm < 1.0) ? pow(1.0 - rNorm * rNorm, 2.0) : 0.0;

    vec2 moveDir = moveSpeed > 0.01 ? (seg / moveSpeed) : vec2(0.0);
    float crestPhase = dot(fragPx - closestPx, moveDir) / max(10.0, uRadiusPx * 0.36);

    nextH += brush * speedFactor * (0.42 + 0.28 * sin(crestPhase * 3.14159265));
    nextH = clamp(nextH, -2.0, 2.0);
    if (abs(nextH) < 0.0004) nextH = 0.0;

    vec2 nextWake = state.ba * mix(0.62, 0.91, uReverb) + moveDir * (brush * speedFactor * 0.62);
    if (length(nextWake) < 0.0004) nextWake = vec2(0.0);

    gl_FragColor = vec4(nextH, state.r, clamp(nextWake, vec2(-2.0), vec2(2.0)));
  }
`;

const FRAG_OPTICAL_COMPOSITE = /* glsl */ `
  precision highp float;
  varying vec2 vUv;

  uniform sampler2D tFrom;
  uniform sampler2D depthFrom;
  uniform sampler2D depthTo;
  uniform vec4 lensFrom;
  uniform vec4 lensTo;
  uniform sampler2D tTo;
  uniform sampler2D tRipple;
  uniform sampler2D tIntroMask;

  uniform vec2 uResolution;
  uniform vec2 uRippleTexel;
  uniform float uRippleStrength;
  uniform float uIntroFrom;
  uniform float uIntroTo;

  uniform float uMix;
  uniform float uWarp;
  uniform float uCurvature;
  uniform float uZoomFrom;
  uniform float uZoomTo;
  uniform bool uEdgeAA;
  uniform float uChroma;
  uniform float uEncounterFade;
  uniform float uEncounterSplit;
  uniform bool uEncounterLocked;
  uniform float uDir;

  uniform int uFromToneMap;
  uniform float uFromExposure;
  uniform vec2 uGrain;
  uniform float uContactStrength;
  uniform vec2 zFrom, zTo;
  uniform vec3 lightFrom, lightTo;
  uniform int uToToneMap;
  uniform float uToExposure;

  vec3 RRTAndODTFit(vec3 v) {
    vec3 a = v * (v + 0.0245786) - 0.000090537;
    vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
    return a / b;
  }

  vec3 applyACESToneMapping(vec3 color) {
    const mat3 ACESInputMat = mat3(
      0.59719, 0.07600, 0.02840,
      0.35458, 0.90834, 0.13383,
      0.04823, 0.01566, 0.83777
    );
    const mat3 ACESOutputMat = mat3(
       1.60475, -0.10208, -0.00327,
      -0.53108,  1.10813, -0.07276,
      -0.07367, -0.00605,  1.07602
    );
    color *= 1.0 / 0.6;
    color = ACESInputMat * color;
    color = RRTAndODTFit(color);
    color = ACESOutputMat * color;
    return clamp(color, 0.0, 1.0);
  }

  vec3 linearToSRGB(vec3 value) {
    return mix(
      pow(max(value, vec3(0.0)), vec3(0.41666)) * 1.055 - vec3(0.055),
      value * 12.92,
      vec3(lessThanEqual(value, vec3(0.0031308)))
    );
  }

  vec2 deformOpticalLens(vec2 uv, float warp, float curvature, float zoom, float dirSign) {
    vec2 c = uv - 0.5;
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 ca = c * vec2(aspect, 1.0);
    float maxR2 = 0.25 * aspect * aspect + 0.25;
    float r2 = dot(ca, ca) / maxR2;
    float r4 = r2 * r2;

    float persp = 1.0 + warp * 0.015 * dirSign * c.y * (1.0 - r2 * 0.5);
    float k1 = -warp * 0.28 * curvature;
    float k2 = -warp * 0.16 * curvature * curvature;
    float lensCurve = 1.0 + k1 * r2 + k2 * r4;

    float invZoom = 1.0 / (1.0 + max(-0.35, zoom));
    vec2 outUv = 0.5 + c * lensCurve * invZoom * persp;
    return clamp(outUv, vec2(0.001), vec2(0.999));
  }

  // For perspective projections, inverse view distance is linear in depth.
  float focusError(float depth, vec4 lens) {
    return mix(lens.x, lens.y, depth) - 1.0;
  }

  vec3 lensBlur(sampler2D imageTex, sampler2D zTex, vec2 uv, vec4 lens, vec3 center) {
    if (lens.z <= 0.0) return center;
    float err = focusError(texture2D(zTex, uv).r, lens);
    float radius = smoothstep(lens.w, lens.w + .725, abs(err)) * lens.z;
    if (radius < .32) return center;
    vec3 sum = center * 1.5;
    float weight = 1.5;
    vec2 dir = vec2(1.,0.);
    for (int i=0;i<10;i++) {
      dir = mat2(-.73737,.67549,-.67549,-.73737) * dir;
      vec2 tap = uv + dir * sqrt((float(i)+.5)*.1) * radius / uResolution;
      float other = focusError(textureLod(zTex,tap,0.0).r, lens);
      // Keep foreground silhouettes from bleeding into the background.
      float w = 1.0 - smoothstep(.08,.45,abs(other-err));
      sum += textureLod(imageTex,tap,0.0).rgb * w;
      weight += w;
    }
    return sum / weight;
  }

  // Four short steps toward the projected key. Reject sky and distant layers.
  float contactOcclusion(sampler2D zTex, vec2 uv, vec2 invZ, vec3 lightRay, vec4 lens) {
    if (uContactStrength <= 0.0 || invZ.x <= 0.0) return 0.0;
    float d = texture2D(zTex,uv).r;
    if (d >= .999999) return 0.0;
    float focus = lens.z > 0.0 ? 1.0-smoothstep(lens.w,lens.w+.42,abs(focusError(d,lens))) : 1.0;
    if (focus < .01) return 0.0;
    float z = 1.0 / mix(invZ.x,invZ.y,d);
    float reach = min(.065, .018*z);
    vec2 ray = lightRay.xy + (uv-.5)*lightRay.z;
    float shadow = 0.0;
    for (int i=1;i<=4;i++) {
      float t = float(i)*.25;
      float stepSize = t*reach;
      float rayZ = z-stepSize*lightRay.z;
      vec2 tap = uv + ray*(stepSize/rayZ);
      if (any(lessThan(tap,vec2(0.))) || any(greaterThan(tap,vec2(1.)))) break;
      float hitZ = 1.0/mix(invZ.x,invZ.y,textureLod(zTex,tap,0.0).r);
      float gap = (rayZ-hitZ)/reach;
      float hit = smoothstep(.045,.14,gap)*(1.0-smoothstep(.32,.88,gap));
      shadow = max(shadow,hit*(1.0-.65*t));
    }
    return shadow*focus;
  }

  // Smooth along high-contrast edges in the existing composite pass.
  vec3 filterEdge(sampler2D tex, vec2 uv) {
    vec2 px = 1.0 / vec2(textureSize(tex, 0));
    vec3 center = texture2D(tex, uv).rgb;
    const vec3 weights = vec3(.299, .587, .114);
    float mid = dot(center, weights);
    float nw = dot(texture2D(tex, uv - px).rgb, weights);
    float ne = dot(texture2D(tex, uv + vec2(px.x, -px.y)).rgb, weights);
    float sw = dot(texture2D(tex, uv + vec2(-px.x, px.y)).rgb, weights);
    float se = dot(texture2D(tex, uv + px).rgb, weights);
    float lo = min(mid, min(min(nw,ne), min(sw,se)));
    float hi = max(mid, max(max(nw,ne), max(sw,se)));
    if (hi - lo < max(.025, hi * .14)) return center;
    vec2 dir = vec2(sw + se - nw - ne, nw + sw - ne - se);
    dir /= max(abs(dir.x), abs(dir.y)) + .001;
    vec2 delta = dir * px * .85;
    vec3 along = .5 * (texture2D(tex, uv - delta).rgb + texture2D(tex, uv + delta).rgb);
    return mix(center, along, .55);
  }

  vec3 sampleScene(
    sampler2D tex,
    sampler2D zTex,
    vec4 lens,
    vec2 invZ, vec3 lightRay,
    vec2 baseUv,
    float warp,
    float curvature,
    float zoom,
    float chroma,
    float dirSign,
    int toneMode,
    float exposure
  ) {
    vec2 lUv = deformOpticalLens(baseUv, warp, curvature, zoom, dirSign);
    vec2 c = lUv - 0.5;
    float aspect = uResolution.x / max(1.0, uResolution.y);
    float r2 = dot(c * vec2(aspect, 1.0), c * vec2(aspect, 1.0));

    float disp = chroma * (0.0035 + 0.026 * r2);
    vec2 shift = c * disp;
    // A lateral component keeps the red/blue fringes visible even at the lens axis.
    shift += (vec2(.72, .12) + c * 1.35) * uEncounterSplit *
      clamp(min(uResolution.x, uResolution.y) * .012, 4.0, 16.0) / uResolution;

    vec3 base;
    if (uEdgeAA && abs(disp) < .0001 && uEncounterSplit < .01) {
      base = filterEdge(tex, lUv);
    } else {
      float r = 0.65 * texture2D(tex, clamp(lUv - shift, 0.001, 0.999)).r
              + 0.35 * texture2D(tex, clamp(lUv - shift * 0.5, 0.001, 0.999)).r;
      float g = texture2D(tex, lUv).g;
      float b = 0.65 * texture2D(tex, clamp(lUv + shift, 0.001, 0.999)).b
              + 0.35 * texture2D(tex, clamp(lUv + shift * 0.5, 0.001, 0.999)).b;
      base = vec3(r,g,b);
    }
    vec3 col = max(vec3(0.0), lensBlur(tex,zTex,lUv,lens,base)) * exposure;
    if (toneMode == 1) {
      col *= 1.0 - uContactStrength*contactOcclusion(zTex,lUv,invZ,lightRay,lens);
      col = applyACESToneMapping(col);
      // Gentle S-curve in display-linear light, keeping black and white fixed.
      col += .28 * col * (1.0 - col) * (col - .46);
      float luminance = dot(col, vec3(.2126, .7152, .0722));
      col = clamp(mix(vec3(luminance), col, 1.12), 0.0, 1.0);
    } else {
      col = clamp(col, 0.0, 1.0);
    }
    return col;
  }

  vec3 applyIntroMask(vec3 baseCol, float amount, vec2 baseUv, vec2 rippleOff, float rippleMag) {
    if (amount <= 0.001) return baseCol;
    vec2 mUv = clamp(baseUv + rippleOff * 2.25, vec2(0.001), vec2(0.999));
    vec2 disp = rippleOff * (0.75 + rippleMag * 1.6);
    vec4 maskSample = texture2D(tIntroMask, mUv);
    float edge = clamp(
      abs(texture2D(tIntroMask, clamp(mUv - disp, 0.001, 0.999)).a -
          texture2D(tIntroMask, clamp(mUv + disp, 0.001, 0.999)).a),
      0.0,
      1.0
    );
    vec3 masked = mix(baseCol, maskSample.rgb, maskSample.a);
    masked += vec3(0.96, 0.68, 0.36) * edge * clamp(rippleMag * 18.0 + length(rippleOff) * 55.0, 0.0, 0.65);
    return mix(baseCol, masked, amount);
  }

  void main() {
    vec2 uv = vUv;
    vec2 rippleOffset = vec2(0.0);
    float rippleChroma = 0.0;
    float rippleSheen = 0.0;

    if (uRippleStrength > 0.001) {
      float hL = texture2D(tRipple, uv - vec2(uRippleTexel.x, 0.0)).r;
      float hR = texture2D(tRipple, uv + vec2(uRippleTexel.x, 0.0)).r;
      float hD = texture2D(tRipple, uv - vec2(0.0, uRippleTexel.y)).r;
      float hU = texture2D(tRipple, uv + vec2(0.0, uRippleTexel.y)).r;
      vec2 wake = texture2D(tRipple, uv).ba;

      vec2 grad = vec2(hR - hL, hU - hD);
      rippleOffset = (grad * 1.45 - wake * 0.022) * (uRippleStrength * 0.048);
      uv = clamp(uv + rippleOffset, vec2(0.001), vec2(0.999));

      float hCenter = abs(texture2D(tRipple, vUv).r);
      rippleChroma = hCenter * uRippleStrength * 0.18;

      // Brilho especular óptico sutil na crista da onda para leitura imediata mesmo sobre fundos escuros
      vec3 normal = normalize(vec3(-grad.x * 3.2, -grad.y * 3.2, 1.0));
      vec3 lightDir = normalize(vec3(-0.35, 0.65, 0.68));
      float spec = pow(max(dot(normal, lightDir), 0.0), 18.0);
      rippleSheen = (spec - 0.12) * clamp(length(grad) * 2.4, 0.0, 1.0) * uRippleStrength * 0.22;
    }

    float introMixWeight = mix(uIntroFrom, uIntroTo, clamp(uMix, 0.0, 1.0));
    float totalChroma = uEncounterLocked ? 0.0 : uChroma + rippleChroma;

    vec3 colFrom = sampleScene(
      tFrom, depthFrom, lensFrom, zFrom, lightFrom, uv, uWarp, uCurvature, uZoomFrom, totalChroma, uDir, uFromToneMap, uFromExposure
    );
    vec2 uvFrom = deformOpticalLens(uv, uWarp, uCurvature, uZoomFrom, uDir);
    colFrom = applyIntroMask(colFrom, uIntroFrom, uvFrom, rippleOffset, rippleChroma);

    vec3 finalLinear = colFrom;
    if (uMix > 0.0005) {
      colFrom *= 1.0 - uEncounterFade;
      vec3 colTo = sampleScene(
        tTo, depthTo, lensTo, zTo, lightTo, uv, uWarp, uCurvature, uZoomTo, totalChroma, -uDir, uToToneMap, uToExposure
      );
      vec2 uvTo = deformOpticalLens(uv, uWarp, uCurvature, uZoomTo, -uDir);
      colTo = applyIntroMask(colTo, uIntroTo, uvTo, rippleOffset, rippleChroma);
      finalLinear = mix(colFrom, colTo, uMix);
    }

    finalLinear = max(vec3(0.0), finalLinear + vec3(rippleSheen * (1.0 + 1.1 * introMixWeight)));
    vec3 displayColor = linearToSRGB(finalLinear);
    if (uGrain.x > 0.0) {
      // Monochrome grain in display space, strongest in the midtones.
      vec3 p = fract(vec3(gl_FragCoord.xy, uGrain.y) * vec3(.1031, .1030, .0973));
      p += dot(p, p.yzx + 33.33);
      float noiseValue = fract((p.x + p.y) * p.z) * 2.0 - 1.0;
      float luma = clamp(dot(displayColor, vec3(.2126, .7152, .0722)), 0.0, 1.0);
      displayColor += vec3(noiseValue * uGrain.x * 4.0 * luma * (1.0-luma));
    }
    gl_FragColor = vec4(displayColor * (uMix > 0.0005 ? 1.0 : 1.0 - uEncounterFade), 1.0);
  }
`;

function drawCoverSource(ctx, media, mw, mh, cw, ch) {
  if (!mw || !mh || !cw || !ch) return;
  const mediaRatio = mw / mh;
  const boxRatio = cw / ch;
  let sx = 0;
  let sy = 0;
  let sw = mw;
  let sh = mh;

  if (mediaRatio > boxRatio) {
    sw = mh * boxRatio;
    sx = (mw - sw) * 0.5;
  } else {
    sh = mw / boxRatio;
    sy = (mh - sh) * 0.5;
  }
  ctx.drawImage(media, sx, sy, sw, sh, 0, 0, cw, ch);
}

class OpticalPostFXEngine {
  constructor() {
    this.masterRenderer = null;
    this.rtFrom = null;
    this.rtTo = null;
    this.rippleA = null;
    this.rippleB = null;

    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.stageSubmissions = new Map();
    this.activeStageId = 'hero';
    this.targetStageId = null;

    this.ambientSource = null;
    this.ambientCanvas = document.createElement('canvas');
    this.ambientCtx = this.ambientCanvas.getContext('2d');
    this.ambientTexture = null;

    this.customFromTex = null;
    this.customToTex = null;
    this.targetShoreHero = null;
    this.targetShoreStarted = 0;
    this.introMaskTexture = null;
    this.introActive = false;
    this.targetIntroActive = false;

    this.isTransitioning = false;
    this.isRunning = false;
    this.tl = null;

    this.anim = {
      warpNorm: 0,
      chromaNorm: 0,
      zoomFrom: 0,
      mix: 0,
      dir: 1,
    };

    this.mousePx = new THREE.Vector2(-9999, -9999);
    this.prevMousePx = new THREE.Vector2(-9999, -9999);
    this.pointerMovedFlag = 0;
    this.hasPointer = false;

    this.upgradeDelay = 0;
    this.lastFrameTime = performance.now();
  }

  init(canvasEl, { startPaused = false } = {}) {
    if (this.masterRenderer) return;

    this.masterRenderer = new THREE.WebGLRenderer({
      canvas: canvasEl,
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
      depth: false,
    });
    this.masterRenderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.masterRenderer.toneMapping = THREE.NoToneMapping;
    this.masterRenderer.shadowMap.enabled = true;
    this.masterRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.masterRenderer.autoClear = true;

    const w = Math.max(2, window.innerWidth);
    const h = Math.max(2, window.innerHeight);
    const dpr = getEffectiveDpr();

    const rtOpts = {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      colorSpace: THREE.LinearSRGBColorSpace,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
      samples: targetSamples(),
    };

    this.rtFrom = new THREE.WebGLRenderTarget(Math.floor(w * dpr), Math.floor(h * dpr), rtOpts);
    this.rtTo = new THREE.WebGLRenderTarget(Math.floor(w * dpr), Math.floor(h * dpr), rtOpts);
    if (useDof) {
      for (const rt of [this.rtFrom, this.rtTo]) {
        rt.depthTexture = new THREE.DepthTexture(rt.width, rt.height, THREE.UnsignedIntType);
      }
    }

    const rippleSize = isMobileViewport() ? 192 : 256;
    const rippleOpts = {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    };
    this.rippleA = new THREE.WebGLRenderTarget(rippleSize, rippleSize, rippleOpts);
    this.rippleB = new THREE.WebGLRenderTarget(rippleSize, rippleSize, rippleOpts);

    this.rippleSimMat = new THREE.ShaderMaterial({
      vertexShader: VERT_QUAD,
      fragmentShader: FRAG_RIPPLE_SIM,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tPrev: { value: this.rippleA.texture },
        uTexel: { value: new THREE.Vector2(1 / rippleSize, 1 / rippleSize) },
        uResolution: { value: new THREE.Vector2(w, h) },
        uMousePx: { value: new THREE.Vector2(-9999, -9999) },
        uPrevMousePx: { value: new THREE.Vector2(-9999, -9999) },
        uRadiusPx: { value: OPTICAL_CONFIG.rippleRadiusPx },
        uReverb: { value: OPTICAL_CONFIG.rippleReverb },
        uPointerMoved: { value: 0 },
      },
    });

    this.compositeMat = new THREE.ShaderMaterial({
      vertexShader: VERT_QUAD,
      fragmentShader: FRAG_OPTICAL_COMPOSITE,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tFrom: { value: this.rtFrom.texture },
        depthFrom: { value: this.rtFrom.depthTexture },
        depthTo: { value: this.rtTo.depthTexture },
        lensFrom: { value: new THREE.Vector4() },
        lensTo: { value: new THREE.Vector4() },
        tTo: { value: this.rtTo.texture },
        tRipple: { value: this.rippleB.texture },
        tIntroMask: { value: null },
        uResolution: { value: new THREE.Vector2(w, h) },
        uRippleTexel: { value: new THREE.Vector2(1 / rippleSize, 1 / rippleSize) },
        uRippleStrength: { value: OPTICAL_CONFIG.rippleStrength },
        uIntroFrom: { value: 0 },
        uIntroTo: { value: 0 },
        uMix: { value: 0 },
        uWarp: { value: 0 },
        uCurvature: { value: OPTICAL_CONFIG.curvature },
        uZoomFrom: { value: 0 },
        uZoomTo: { value: 0 },
        uEdgeAA: { value: isMobileViewport() },
        uChroma: { value: 0 },
        uEncounterFade: { value: 0 },
        uEncounterSplit: { value: 0 },
        uEncounterLocked: { value: false },
        uDir: { value: 1 },
        uFromToneMap: { value: 0 },
        uFromExposure: { value: 1.0 },
        uContactStrength: { value: 0 },
        zFrom: { value: new THREE.Vector2() },
        zTo: { value: new THREE.Vector2() },
        lightFrom: { value: new THREE.Vector3() },
        lightTo: { value: new THREE.Vector3() },
        uGrain: { value: new THREE.Vector2() },
        uToToneMap: { value: 0 },
        uToExposure: { value: 1.0 },
      },
    });

    this.quadMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.compositeMat);
    this.quadMesh.frustumCulled = false;
    this.quadScene.add(this.quadMesh);

    this.onResize();
    window.addEventListener('resize', () => this.onResize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.onResize(), 90), { passive: true });

    const updatePointer = (e) => {
      if (!this.isRunning) return;
      const gx = e.clientX;
      const gy = window.innerHeight - e.clientY;
      if (!this.hasPointer) {
        this.prevMousePx.set(gx, gy);
        this.mousePx.set(gx, gy);
        this.hasPointer = true;
      } else {
        this.mousePx.set(gx, gy);
      }
      this.pointerMovedFlag = 1.0;
    };

    const resetTouchPointer = (e) => {
      if (e.pointerType === 'touch') {
        this.hasPointer = false;
        this.pointerMovedFlag = 0;
      }
    };

    window.addEventListener('pointerdown', updatePointer, { passive: true });
    window.addEventListener('pointermove', updatePointer, { passive: true });
    window.addEventListener('pointerup', resetTouchPointer, { passive: true });
    window.addEventListener('pointercancel', resetTouchPointer, { passive: true });

    if (!startPaused) {
      this.setActive(true);
    }
  }

  setAmbientSource({ videoEl = null, fallbackSrc = null, drawOverlay = true } = {}) {
    let fallbackImg = null;
    if (fallbackSrc) {
      fallbackImg = new Image();
      fallbackImg.crossOrigin = 'anonymous';
      fallbackImg.src = fallbackSrc;
    }
    this.ambientSource = { videoEl, fallbackImg, drawOverlay };
    this._syncAmbientCanvasSize();
    this._updateAmbientTexture();
  }

  showShore(hero, { intro = false } = {}) {
    this.ambientSource = { hero, intro, started: performance.now() };
    this.introActive = Boolean(intro);
    this.onResize();
    this.renderCompositeFrame();
    this.setActive(true);
  }

  setIntroMaskCanvas(canvas) {
    if (!canvas) return;
    if (this.introMaskTexture && this.introMaskTexture.image === canvas) {
      this.introMaskTexture.needsUpdate = true;
      return;
    }
    this.introMaskTexture?.dispose();
    this.introMaskTexture = new THREE.CanvasTexture(canvas);
    this.introMaskTexture.colorSpace = THREE.SRGBColorSpace;
    this.introMaskTexture.minFilter = THREE.LinearFilter;
    this.introMaskTexture.magFilter = THREE.LinearFilter;
    this.introMaskTexture.generateMipmaps = false;
    this.introMaskTexture.needsUpdate = true;
    if (this.compositeMat) {
      this.compositeMat.uniforms.tIntroMask.value = this.introMaskTexture;
    }
  }

  captureCurrentFrameTexture() {
    if (!this.masterRenderer) return null;
    this.renderCompositeFrame();
    const src = this.masterRenderer.domElement;
    const copy = document.createElement('canvas');
    copy.width = src.width;
    copy.height = src.height;
    copy.getContext('2d')?.drawImage(src, 0, 0);
    const tex = new THREE.CanvasTexture(copy);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  captureShore() {
    if (!this.ambientSource?.hero) return null;
    this.renderCompositeFrame();
    return this.masterRenderer.domElement;
  }

  clearAmbientSource() {
    this.ambientSource?.hero?.leaveShore();
    this.ambientSource = null;
    this.introActive = false;
    this.targetIntroActive = false;
    this.targetShoreHero = null;
  }

  _syncAmbientCanvasSize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const scale = Math.min(1, 1680 / Math.max(1, w));
    const cw = Math.max(2, Math.floor(w * scale));
    const ch = Math.max(2, Math.floor(h * scale));

    if (!this.ambientTexture || this.ambientCanvas.width !== cw || this.ambientCanvas.height !== ch) {
      this.ambientCanvas.width = cw;
      this.ambientCanvas.height = ch;
      this.ambientTexture?.dispose();
      this.ambientTexture = new THREE.CanvasTexture(this.ambientCanvas);
      this.ambientTexture.colorSpace = THREE.SRGBColorSpace;
      this.ambientTexture.minFilter = THREE.LinearFilter;
      this.ambientTexture.magFilter = THREE.LinearFilter;
      this.ambientTexture.generateMipmaps = false;
    }
  }

  _updateAmbientTexture() {
    if (!this.ambientSource || !this.ambientCtx) return false;
    this._syncAmbientCanvasSize();

    const { videoEl, fallbackImg, drawOverlay } = this.ambientSource;
    const cw = this.ambientCanvas.width;
    const ch = this.ambientCanvas.height;
    const ctx = this.ambientCtx;

    ctx.save();
    ctx.fillStyle = '#12151c';
    ctx.fillRect(0, 0, cw, ch);

    if (videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
      drawCoverSource(ctx, videoEl, videoEl.videoWidth, videoEl.videoHeight, cw, ch);
    } else if (fallbackImg && fallbackImg.complete && fallbackImg.naturalWidth > 0) {
      ctx.filter = 'saturate(0.9) brightness(0.75)';
      drawCoverSource(ctx, fallbackImg, fallbackImg.naturalWidth, fallbackImg.naturalHeight, cw, ch);
      ctx.filter = 'none';
    }

    if (drawOverlay) {
      const grad = ctx.createLinearGradient(0, 0, 0, ch);
      grad.addColorStop(0, 'rgba(8, 9, 12, 0.56)');
      grad.addColorStop(0.48, 'rgba(8, 9, 12, 0.36)');
      grad.addColorStop(1, 'rgba(8, 9, 12, 0.72)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cw, ch);
    }
    ctx.restore();

    if (this.ambientTexture) {
      this.ambientTexture.needsUpdate = true;
    }
    return true;
  }

  async warmupStage(stageId, { compileOnly = false } = {}) {
    const renderer = this.masterRenderer;
    if (!renderer) return;
    const yieldTask = () => globalThis.scheduler?.yield?.() ?? new Promise((resolve) => setTimeout(resolve, 0));
    await yieldTask();
    const parallel = renderer.extensions.has('KHR_parallel_shader_compile');
    const compile = (scene, camera) => parallel
      ? renderer.compileAsync(scene, camera)
      : renderer.compile(scene, camera);
    const compileQuad = (material) => {
      const previous = this.quadMesh.material;
      this.quadMesh.material = material;
      try {
        return compile(this.quadScene, this.quadCam);
      } finally {
        this.quadMesh.material = previous;
      }
    };
    await Promise.all([compileQuad(this.rippleSimMat), compileQuad(this.compositeMat)]);
    const sub = this.stageSubmissions.get(stageId);
    if (!sub) return;
    await yieldTask();
    const textures = new Set([sub.scene.environment]);
    sub.scene.traverseVisible((node) => {
      if (!node.material) return;
      const mat = node.material;
      for (const map of [
        mat.map,
        mat.normalMap,
        mat.roughnessMap,
        mat.metalnessMap,
        mat.aoMap,
        mat.uniforms?.garden?.value,
      ]) {
        if (map?.isTexture && !map.isRenderTargetTexture) textures.add(map);
      }
    });
    for (const texture of textures) {
      if (!texture?.image || texture.isRenderTargetTexture) continue;
      if (texture.image.decode) await texture.image.decode().catch(() => {});
      renderer.initTexture(texture);
      await yieldTask();
    }

    const previous = renderer.getRenderTarget();
    let compiled;
    try {
      renderer.shadowMap.enabled = Boolean(sub.virtualRenderer.shadowMap?.enabled);
      renderer.setRenderTarget(this.rtFrom);
      compiled = compile(sub.scene, sub.camera);
    } finally {
      renderer.setRenderTarget(previous);
    }
    await compiled;
    if (compileOnly) return;
    await yieldTask();
    try {
      this.renderStageToTarget(stageId, this.rtFrom);
    } finally {
      renderer.setRenderTarget(null);
    }
  }

  setActive(active) {
    const next = Boolean(active);
    if (next === this.isRunning) return;
    this.isRunning = next;
    if (!this.isRunning) {
      cancelAnimationFrame(this.frameRequest);
      this.hasPointer = false;
      this.pointerMovedFlag = 0;
    } else {
      this.lastFrameTime = performance.now();
      this.renderLoop();
    }
  }

  onResize(qualityOnly = false) {
    if (!this.masterRenderer) return;
    if (!qualityOnly) this.ambientSource?.hero?.showShore();
    const w = Math.max(2, window.innerWidth);
    const h = Math.max(2, window.innerHeight);
    const dpr = getEffectiveDpr();

    const canvas = this.masterRenderer.domElement;
    const samples = targetSamples();
    for (const target of [this.rtFrom, this.rtTo]) {
      if (target.samples !== samples) {
        target.dispose();
        target.samples = samples;
      }
    }
    if (this.viewportWidth === w && this.viewportHeight === h && this.viewportDpr === dpr) return;
    this.viewportWidth = w;
    this.viewportHeight = h;
    this.viewportDpr = dpr;
    this.masterRenderer.setDrawingBufferSize(w, h, dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';

    const rtW = Math.max(2, Math.floor(w * dpr));
    const rtH = Math.max(2, Math.floor(h * dpr));
    this.rtFrom.setSize(rtW, rtH);
    this.rtTo.setSize(rtW, rtH);

    this.rippleSimMat.uniforms.uResolution.value.set(w, h);
    this.compositeMat.uniforms.uResolution.value.set(w, h);
  }

  submitStageFrame(stageId, scene, camera, virtualRenderer) {
    if (!stageId) return;
    this.stageSubmissions.set(stageId, { scene, camera, virtualRenderer });
  }

  renderStageToTarget(stageId, targetRT) {
    const sub = this.stageSubmissions.get(stageId);
    if (!sub || !this.masterRenderer) return { toneMode: 0, exposure: 1.0 };

    const { scene, camera, virtualRenderer } = sub;
    this.masterRenderer.shadowMap.enabled = Boolean(virtualRenderer.shadowMap?.enabled);
    this.masterRenderer.setRenderTarget(targetRT);

    if (scene.background instanceof THREE.Color) {
      this.masterRenderer.setClearColor(scene.background, 1.0);
    } else {
      this.masterRenderer.setClearColor(0x0d0f13, 1.0);
    }
    this.masterRenderer.clear(true, true, true);
    this.masterRenderer.render(scene, camera);

    const toneMode = virtualRenderer.toneMapping === THREE.ACESFilmicToneMapping ? 1 : 0;
    const exposure = virtualRenderer.toneMappingExposure ?? 1.0;
    return { toneMode, exposure, camera };
  }

  _runOpticalTimeline({ fromTex, toTex, nextStageId, direction, onApexSwap, onComplete }) {
    if (this.isTransitioning) return false;

    this.isTransitioning = true;
    this.customFromTex = fromTex || null;
    this.customToTex = toTex || null;
    this.targetStageId = nextStageId || null;

    this.anim.dir = direction >= 0 ? 1 : -1;
    this.anim.warpNorm = 0;
    this.anim.chromaNorm = 0;
    this.anim.zoomFrom = 0;
    this.anim.mix = 0;

    this.tl?.kill();

    const finish = () => {
      if (nextStageId) this.activeStageId = nextStageId;
      if (this.targetShoreHero) {
        this.ambientSource = {
          hero: this.targetShoreHero,
          intro: this.targetIntroActive,
          started: this.targetShoreStarted,
        };
        this.introActive = this.targetIntroActive;
      }
      this.targetShoreHero = null;
      this.targetIntroActive = false;
      this.targetStageId = null;
      this.customFromTex = null;
      this.customToTex = null;
      this.anim.warpNorm = 0;
      this.anim.chromaNorm = 0;
      this.anim.zoomFrom = 0;
      this.anim.mix = 0;
      this.isTransitioning = false;
      onComplete?.();
    };

    if (OPTICAL_CONFIG.fallbackFadeOnly) {
      let swapped = false;
      this.tl = gsap.timeline({
        onUpdate: () => {
          if (!swapped && this.anim.mix >= 0.5) {
            swapped = true;
            onApexSwap?.();
          }
        },
        onComplete: finish,
      });
      this.tl.to(this.anim, { mix: 1, duration: 0.36, ease: 'power1.inOut' }, 0);
      return true;
    }

    const dur = Math.max(0.28, OPTICAL_CONFIG.durationMs / 1000);
    const tApex = dur * 0.40;
    let apexTriggered = false;

    this.tl = gsap.timeline({ onComplete: finish });

    this.tl.to(this.anim, { warpNorm: 1.0, duration: tApex, ease: 'power3.in' }, 0);
    this.tl.to(this.anim, { zoomFrom: OPTICAL_CONFIG.zoomAmount, duration: dur * 0.54, ease: 'power2.in' }, 0);
    this.tl.to(this.anim, { chromaNorm: 1.0, duration: tApex, ease: 'power4.in' }, 0);
    this.tl.to(this.anim, { chromaNorm: 0.0, duration: dur * 0.26, ease: 'power3.out' }, tApex);

    this.tl.to(
      this.anim,
      {
        mix: 1.0,
        duration: dur * 0.22,
        ease: 'power2.inOut',
        onUpdate: () => {
          if (!apexTriggered && this.anim.mix >= 0.45) {
            apexTriggered = true;
            onApexSwap?.();
          }
        },
      },
      dur * 0.31
    );

    this.tl.to(this.anim, { warpNorm: 0.0, duration: dur - tApex, ease: 'expo.out' }, tApex);
    return true;
  }

  transitionTo(nextStageId, direction = 1, onApexSwap, onComplete) {
    if (nextStageId === this.activeStageId) return false;
    return this._runOpticalTimeline({ nextStageId, direction, onApexSwap, onComplete });
  }

  transitionTextureToStage(fromTex, nextStageId, direction = 1, onApexSwap, onComplete) {
    return this._runOpticalTimeline({ fromTex, nextStageId, direction, onApexSwap, onComplete });
  }

  transitionStageToTexture(fromStageId, toTex, direction = -1, onApexSwap, onComplete) {
    this.activeStageId = fromStageId;
    return this._runOpticalTimeline({ toTex, direction, onApexSwap, onComplete });
  }

  transitionTextureToTexture(fromTex, toTex, direction = 1, onApexSwap, onComplete) {
    return this._runOpticalTimeline({ fromTex, toTex, direction, onApexSwap, onComplete });
  }

  transitionTextureToIntro(fromTex, hero, direction = 1, onApexSwap, onComplete) {
    this.introActive = false;
    this.targetShoreHero = hero || null;
    this.targetShoreStarted = performance.now();
    this.targetIntroActive = true;
    hero?.showShore?.();
    return this._runOpticalTimeline({ fromTex, direction, onApexSwap, onComplete });
  }

  setTargetTexture(toTex) {
    this.customToTex = toTex;
  }

  stepRipplePass() {
    if (OPTICAL_CONFIG.fallbackFadeOnly || OPTICAL_CONFIG.rippleStrength <= 0.001) {
      this.compositeMat.uniforms.uRippleStrength.value = 0;
      return;
    }

    const u = this.rippleSimMat.uniforms;
    u.tPrev.value = this.rippleA.texture;
    u.uMousePx.value.copy(this.mousePx);
    u.uPrevMousePx.value.copy(this.prevMousePx);
    u.uRadiusPx.value = OPTICAL_CONFIG.rippleRadiusPx;
    u.uReverb.value = OPTICAL_CONFIG.rippleReverb;
    u.uPointerMoved.value = this.pointerMovedFlag;

    this.quadMesh.material = this.rippleSimMat;
    this.masterRenderer.setRenderTarget(this.rippleB);
    this.masterRenderer.render(this.quadScene, this.quadCam);

    const temp = this.rippleA;
    this.rippleA = this.rippleB;
    this.rippleB = temp;

    this.prevMousePx.copy(this.mousePx);
    this.pointerMovedFlag = 0;

    this.compositeMat.uniforms.tRipple.value = this.rippleA.texture;
    this.compositeMat.uniforms.uRippleStrength.value = OPTICAL_CONFIG.rippleStrength;
  }

  adaptDesktopQuality(dt) {
    const shore = Boolean(this.ambientSource?.hero && !this.ambientSource.intro);
    const stage = shore ? 'shore' : this.activeStageId;
    if (document.hidden || this.isTransitioning || this.frameMonitor || editingDof ||
        (this.ambientSource && !this.ambientSource.hero) || !stage || dt <= 0 ||
        document.body.classList.contains('has-interlude')) {
      this.desktopWindow = null;
      this.fastDesktopWindows = 0;
      return;
    }
    if (stage !== this.desktopStage) {
      this.desktopStage = stage;
      this.desktopWindow = null;
      this.fastDesktopWindows = 0;
      this.upgradeDelay = 0;
    }
    // Bound single loading stalls, but count repeated very slow frames.
    const sample = (this.desktopWindow ??= { ms: 0, frames: 0 });
    sample.ms += Math.min(dt, 250);
    sample.frames++;
    if (sample.ms < 1500) return;
    this.desktopWindow = null;
    const fps = sample.frames * 1000 / sample.ms;
    this.fastDesktopWindows = fps > (shore ? 27 : 50) ? this.fastDesktopWindows + 1 : 0;
    if (this.upgradeDelay) this.upgradeDelay--;
    const slow = fps < (shore ? 21 : 28);
    if (slow && desktopLevel > 0) {
      // Avoid retrying a failed upgrade repeatedly in the same chapter.
      this.upgradeDelay = 10;
      desktopLevel--;
    } else if (this.fastDesktopWindows >= 4 && !this.upgradeDelay && desktopLevel < desktopProfiles.length - 1) {
      desktopLevel++;
    } else return;
    this.fastDesktopWindows = 0;
    this.onResize(true);
  }

  adaptMobileResolution(dt) {
    // Ignore loading stalls and warp. Recovery requires sustained headroom.
    if (!isMobileViewport() || document.hidden || this.isTransitioning || this.frameMonitor ||
        dt > 250 || document.body.classList.contains('has-interlude')) {
      this.frameWindow = null;
      return;
    }
    // The shore is deliberately capped at 30 fps. Never compare it to a 60 Hz budget.
    const shore = Boolean(this.ambientSource?.hero);
    if (this.samplingShore !== shore) {
      this.samplingShore = shore;
      this.frameWindow = null;
      this.fastWindows = 0;
    }
    const sample = (this.frameWindow ??= { ms: 0, frames: 0 });
    sample.ms += dt;
    sample.frames++;
    if (sample.ms < 2500) return;
    const fps = sample.frames * 1000 / sample.ms;
    this.frameWindow = null;
    this.fastWindows = fps > (shore ? 27 : 45) ? (this.fastWindows || 0) + 1 : 0;
    const step = fps < (shore ? 21 : 27) ? -.125 : this.fastWindows >= 2 ? .125 : 0;
    const next = Math.max(1.25, Math.min(1.5, mobileDpr + step));
    if (next !== mobileDpr) {
      this.fastWindows = 0;
      mobileDpr = next;
      this.onResize();
    }
  }

  renderLoop() {
    if (!this.isRunning || !this.masterRenderer) return;
    this.frameRequest = requestAnimationFrame(() => this.renderLoop());

    const now = performance.now();
    if (this.ambientSource?.hero && !this.ambientSource.intro && !this.isTransitioning && now - this.lastFrameTime < 32) return;
    // Keep the full warp cadence, but avoid redrawing a paused preview at 120 Hz.
    if (isMobileViewport() && !this.isTransitioning && !this.frameMonitor &&
        document.body.classList.contains('has-interlude') && now - this.lastFrameTime < 32) return;
    const dtMs = now - this.lastFrameTime;
    this.lastFrameTime = now;
    if (isMobileViewport()) this.adaptMobileResolution(dtMs);
    else this.adaptDesktopQuality(dtMs);

    const sample = this.frameMonitor;
    if (this.activeStageId === 'hand' && !sample && !document.hidden && !this.isTransitioning && dtMs < 1000) {
      const history = (this.handHistory ??= []);
      history.push([now, dtMs]);
      while (history[0][0] < now - 2000) history.shift();
    } else if (this.handHistory?.length) this.handHistory.length = 0;
    const info = this.masterRenderer.info;
    const autoReset = info.autoReset;
    const draw = this.masterRenderer.renderBufferDirect;
    let totals;
    if (sample) {
      info.autoReset = false;
      info.reset();
      totals = { splats: 0, garden: 0, skin: 0, other: 0 };
      this.masterRenderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
        const before = info.render.triangles;
        draw.call(this, camera, scene, geometry, material, object, group);
        const attrs = geometry.attributes;
        const key = attrs.splatIndex ? 'splats' : attrs.aRootPos ? 'garden' : object.isSkinnedMesh ? 'skin' : 'other';
        totals[key] += info.render.triangles - before;
      };
    }
    try {
      this.renderCompositeFrame();
    } finally {
      if (sample) {
        this.masterRenderer.renderBufferDirect = draw;
        info.autoReset = autoReset;
      }
    }
    if (sample) sample(now, dtMs, info, this.activeStageId, totals, performance.now() - now);
  }

  renderCompositeFrame() {
    this.stepRipplePass();

    let fromTexObj = this.rtFrom.texture;
    let fromMeta = { toneMode: 0, exposure: 1.0 };

    if (this.isTransitioning && this.customFromTex) {
      fromTexObj = this.customFromTex;
    } else if (this.ambientSource?.hero) {
      this.ambientSource.hero.driftShore((performance.now() - this.ambientSource.started) / 1000);
      fromMeta = this.renderStageToTarget('hero', this.rtFrom);
    } else if (this.ambientSource) {
      this._updateAmbientTexture();
      fromTexObj = this.ambientTexture || this.rtFrom.texture;
    } else {
      fromMeta = this.renderStageToTarget(this.activeStageId, this.rtFrom);
    }

    let toTexObj = this.rtTo.texture;
    let toMeta = this.isTransitioning ? { toneMode: 0, exposure: 1.0 } : fromMeta;

    if (this.isTransitioning) {
      if (this.targetShoreHero) {
        this.targetShoreHero.driftShore((performance.now() - this.targetShoreStarted) / 1000);
        toMeta = this.renderStageToTarget('hero', this.rtTo);
      } else if (this.customToTex) {
        toTexObj = this.customToTex;
        toMeta = { toneMode: 0, exposure: 1.0 };
      } else if (this.targetStageId) {
        toMeta = this.renderStageToTarget(this.targetStageId, this.rtTo);
      }
    }

    const cu = this.compositeMat.uniforms;
    const cinematic = useDof && (isMobileViewport() || desktopLevel >= 2 || editingDof || dofMode === '1');
    cu.depthFrom.value = fromMeta.camera ? this.rtFrom.depthTexture : null;
    cu.depthTo.value = this.isTransitioning && toMeta.camera ? this.rtTo.depthTexture : null;
    const setLens = (uniform, camera, id) => {
      if (!cinematic || dofSettings.bypass || !camera?.isPerspectiveCamera) return uniform.value.set(0, 0, 0, 0);
      const preset = dofSettings.stages[id] ?? dofDefaults[id];
      const target = camera.userData.focusTarget;
      const distance =
        (target ? camera.position.distanceTo(target) : camera.position.length()) * ((preset?.focus ?? 100) / 100);
      uniform.value.set(
        distance / camera.near,
        distance / camera.far,
        Math.min(4.2, window.innerHeight * 0.0034) * ((preset?.blur ?? 100) / 100),
        (preset?.band ?? 9.5) / 100
      );
    };
    setLens(cu.lensFrom, fromMeta.camera, this.ambientSource?.hero ? 'hero' : this.activeStageId);
    setLens(cu.lensTo, toMeta.camera, this.targetShoreHero ? 'hero' : this.targetStageId);
    cu.tFrom.value = fromTexObj;
    cu.tTo.value = this.isTransitioning && (this.customToTex || toMeta.camera) ? toTexObj : fromTexObj;
    cu.uMix.value = this.isTransitioning ? this.anim.mix : 0.0;
    const sceneWeight = (fromMeta.camera ? 1 - cu.uMix.value : 0) + (toMeta.camera ? cu.uMix.value : 0);
    cu.uContactStrength.value = OPTICAL_CONFIG.contactStrength;
    const setContact = (camera, z, light) => {
      if (!cinematic || !camera?.isPerspectiveCamera || !OPTICAL_CONFIG.contactStrength) {
        z.value.set(0, 0);
        return;
      }
      z.value.set(1 / camera.near, 1 / camera.far);
      const dir = light.value;
      if (camera.userData.contactLight) dir.copy(camera.userData.contactLight).transformDirection(camera.matrixWorldInverse);
      else dir.set(-1, 0.67, 0.4).normalize();
      const p = camera.projectionMatrix.elements;
      dir.x *= 0.5 * p[0];
      dir.y *= 0.5 * p[5];
    };
    setContact(fromMeta.camera, cu.zFrom, cu.lightFrom);
    setContact(toMeta.camera, cu.zTo, cu.lightTo);
    cu.uGrain.value.set(
      OPTICAL_CONFIG.grainStrength * sceneWeight,
      OPTICAL_CONFIG.fallbackFadeOnly ? 0 : Math.floor(performance.now() * 0.024) % 1024
    );
    cu.uWarp.value = this.isTransitioning ? this.anim.warpNorm * OPTICAL_CONFIG.warpIntensity : 0.0;
    cu.uCurvature.value = OPTICAL_CONFIG.curvature;
    cu.uZoomFrom.value = this.isTransitioning ? this.anim.zoomFrom : 0.0;
    cu.uZoomTo.value = this.isTransitioning ? -OPTICAL_CONFIG.zoomAmount * 0.30 * this.anim.warpNorm : 0.0;
    cu.uEdgeAA.value = isMobileViewport() && !this.isTransitioning;
    const encounter = this.activeStageId === 'hero' && !this.ambientSource ? fromMeta.camera?.userData : null;
    cu.uEncounterFade.value = encounter?.encounterFade ?? 0;
    cu.uEncounterSplit.value = this.isTransitioning ? 0 : (encounter?.encounterChroma ?? 0);
    cu.uEncounterLocked.value = !this.isTransitioning && Boolean(encounter?.encounterLocked);
    cu.uChroma.value = this.isTransitioning ? this.anim.chromaNorm * OPTICAL_CONFIG.chromaAmount : 0;
    cu.uDir.value = this.anim.dir;

    cu.uFromToneMap.value = fromMeta.toneMode;
    cu.uFromExposure.value = fromMeta.exposure;
    cu.uToToneMap.value = toMeta.toneMode;
    cu.uToExposure.value = toMeta.exposure;
    cu.tIntroMask.value = this.introMaskTexture;
    cu.uIntroFrom.value = this.introActive && this.introMaskTexture ? 1.0 : 0.0;
    cu.uIntroTo.value = this.isTransitioning && this.targetIntroActive && this.introMaskTexture ? 1.0 : 0.0;

    this.quadMesh.material = this.compositeMat;
    this.masterRenderer.setRenderTarget(null);
    this.masterRenderer.render(this.quadScene, this.quadCam);
  }
}

export const opticalEngine = new OpticalPostFXEngine();

export class StageWebGLRenderer {
  constructor() {
    this.domElement = document.createElement('canvas');
    this.domElement.className = 'ojo-stage-hit-canvas';
    this.outputColorSpace = THREE.SRGBColorSpace;
    this.toneMapping = THREE.NoToneMapping;
    this.toneMappingExposure = 1.0;
    this.shadowMap = {
      enabled: false,
      type: THREE.PCFSoftShadowMap,
      autoUpdate: true,
      needsUpdate: false,
    };
    this._dpr = 1;
    this._stageId = null;
  }

  setPixelRatio(val) {
    this._dpr = val;
  }

  getPixelRatio() {
    return this._dpr;
  }

  setSize(w, h, updateStyle = true) {
    this.domElement.width = Math.max(1, Math.floor(w));
    this.domElement.height = Math.max(1, Math.floor(h));
    if (updateStyle) {
      this.domElement.style.width = `${w}px`;
      this.domElement.style.height = `${h}px`;
    }
  }

  getSize(target) {
    return target.set(this.domElement.width, this.domElement.height);
  }

  setClearColor() {}
  clear() {}
  dispose() {}

  render(scene, camera) {
    if (!this._stageId) {
      this._stageId = this.domElement.closest('[data-stage]')?.dataset.stage || null;
    }
    if (this._stageId) {
      opticalEngine.submitStageFrame(this._stageId, scene, camera, this);
    }
  }
}

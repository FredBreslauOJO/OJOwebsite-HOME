/**
 * Configuração óptica única compartilhada entre as transições de rotas (DOM)
 * e as transições internas de cenas 3D (WebGL HYPERBODY).
 * Zero dependências externas para carregar instantaneamente na Prioridade 0.
 */
export const OPTICAL_CONFIG = {
  // Parâmetros de Warp & Release (Rotas e Cenas)
  durationMs: 950,
  warpIntensity: 1.4,
  curvature: 2.0,
  zoomAmount: 0.24,
  chromaAmount: 1.5,
  textDepthZ: 300,

  // Parâmetros do Cursor Ripple (HYPERBODY)
  rippleRadiusPx: 90,
  rippleStrength: 0.36,
  rippleReverb: 0.82,

  // Fallback automático para movimento reduzido ou dispositivos móveis/limitados
  fallbackFadeOnly: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false,
};
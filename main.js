import { telemetry } from './core/telemetry.js';
import { cameraManager } from './core/cameraManager.js';
import { eventBus } from './core/eventBus.js';
import { initUI } from './ui/uiController.js';

import { createHeroExperience } from './experiences/hero.js';
import { createConceptExperience } from './experiences/conceptSection.js';
import { createHandExperience } from './experiences/handGame.js';
import { createFaceExperience } from './experiences/faceAvatar.js';
import { createMarionetteExperience } from './experiences/marionette.js';
import { createArchiveExperience } from './experiences/archiveSection.js';
import { createCrystalTokenExperience } from './experiences/crystalToken.js';
import { createFooterExperience } from './experiences/footerSection.js';

const STAGE_REGISTRY = [
  { index: 0, id: 'hero',       domId: 'sec-hero',       factory: createHeroExperience },
  { index: 1, id: 'concept',    domId: 'sec-concept',    factory: createConceptExperience },
  { index: 2, id: 'hand',       domId: 'sec-hand',       factory: createHandExperience },
  { index: 3, id: 'face',       domId: 'sec-face',       factory: createFaceExperience },
  { index: 4, id: 'marionette', domId: 'sec-marionette', factory: createMarionetteExperience },
  { index: 5, id: 'archive',    domId: 'sec-archive',    factory: createArchiveExperience },
  { index: 6, id: 'token',      domId: 'sec-token',      factory: createCrystalTokenExperience },
  { index: 7, id: 'footer',     domId: 'sec-footer',     factory: createFooterExperience },
];

// Monta a UI totalmente isolada antes das cenas
initUI({ stages: STAGE_REGISTRY, eventBus, telemetry, cameraManager });

cameraManager.bindDOM({
  videoEl: document.getElementById('sharedWebcam'),
  overlayEl: document.getElementById('sharedOverlay'),
  previewBox: document.getElementById('sharedCamBox'),
  selectEl: document.getElementById('uiCameraSelect'),
  ownerBadge: document.getElementById('camOwnerBadge'),
});

const instances = new Map();
const visibleSet = new Set(['hero']);
const runningSet = new Set();
let activeStage = STAGE_REGISTRY[0];

function scrollToIndex(idx) {
  const target = STAGE_REGISTRY[Math.max(0, Math.min(STAGE_REGISTRY.length - 1, idx))];
  document.getElementById(target.domId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

eventBus.on('ui:navigate', ({ index }) => scrollToIndex(index));

STAGE_REGISTRY.forEach((stage, idx) => {
  const container = document.getElementById(stage.domId);
  try {
    const inst = stage.factory({
      container,
      telemetry,
      cameraManager,
      eventBus,
      onComplete: () => {
        eventBus.emit('stage:completed', { index: idx, id: stage.id });
        scrollToIndex(idx + 1);
      },
    });
    instances.set(stage.id, inst);
  } catch (err) {
    console.error(`Erro ao montar [${stage.id}]:`, err);
  }
});

function syncPlayback() {
  STAGE_REGISTRY.forEach((s) => {
    const inst = instances.get(s.id);
    const el = document.getElementById(s.domId);
    if (!inst || !el) return;

    if (!visibleSet.has(s.id) && runningSet.has(s.id)) {
      runningSet.delete(s.id);
      el.classList.remove('is-running');
      inst.pause?.();
    }
  });

  STAGE_REGISTRY.forEach((s) => {
    const inst = instances.get(s.id);
    const el = document.getElementById(s.domId);
    if (!inst || !el) return;

    if (visibleSet.has(s.id)) {
      if (!runningSet.has(s.id)) {
        runningSet.add(s.id);
        el.classList.add('is-running');
        inst.resume?.();
      }
    }
  });
}

// Detecta qual seção domina o centro da tela e avisa a UI
function detectPrimaryStage() {
  const mid = window.innerHeight * 0.5;
  for (const s of STAGE_REGISTRY) {
    const el = document.getElementById(s.domId);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.top <= mid && rect.bottom >= mid) {
      if (activeStage.id !== s.id) {
        activeStage = s;
        eventBus.emit('stage:active', s);
      }
      break;
    }
  }
}

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      const id = entry.target.dataset.stage;
      if (entry.isIntersecting) visibleSet.add(id);
      else visibleSet.delete(id);
    });
    syncPlayback();
  },
  { threshold: 0.18 }
);

STAGE_REGISTRY.forEach((s) => observer.observe(document.getElementById(s.domId)));
window.addEventListener('scroll', detectPrimaryStage, { passive: true });
syncPlayback();
eventBus.emit('stage:active', activeStage);

let lastTick = performance.now();
function tickTime() {
  const now = performance.now();
  const dt = Math.min((now - lastTick) / 1000, 0.1);
  lastTick = now;
  if (activeStage) telemetry.addStageTime(activeStage.id, dt);
  requestAnimationFrame(tickTime);
}
tickTime();
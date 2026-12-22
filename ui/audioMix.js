// Levels are fader positions. The reference level preserves the original sound design.
export const channels = {
  'Geral': {
    master: ['Saída geral', 100],
    field: ['Encontro · Campo de força', 40],
    impact: ['Encontro · Impacto', 75],
    ambience: ['HYPERBODY · meditation.mp3', 12],
  },
  'Navegação': {
    transition: ['Transições de página', 10],
    hover: ['Passar o mouse', 20],
    click: ['Cliques', 20],
  },
  'Portfólio': {
    cover: ['Vídeos de capa e seleção', 100],
    gallery: ['Vídeos dentro dos cases', 100],
    swoosh: ['Troca de cards', 50],
  },
  'Despertar': {
    plants: ['Flores · flauta', 35],
    crystals: ['Cristais · sinos', 35],
    bloom: ['Conclusão de área', 35],
  },
  'Sincronicidade e novos sentidos': {
    face: ['Sincronia do rosto', 30],
    hold: ['Pulso grave · objeto na mão', 35],
    hand: ['Encaixe · SFX_Platform', 30],
  },
  'Resistência': {
    cello: ['Tensão das cordas', 40],
    yank: ['Puxão', 40],
    rupture: ['Ruptura', 40],
    capture: ['Captura do cursor', 40],
    absorb: ['Absorção dos fragmentos', 40],
  },
  'Devir e cristal de memória': {
    follow: ['Acompanhar', 30],
    release: ['Liberação', 30],
    variation: ['Variação do cristal', 30],
  },
};

const storageKey = 'ojo.audioMix.v1';
const reference = Object.fromEntries(Object.values(channels).flatMap(group =>
  Object.entries(group).map(([key, [, level]]) => [key, level])
));
const defaults = { ...reference, ambience: 33, transition: 23, crystals: 52, hand: 83 };
export const mix = { ...defaults };
const limit = n => Math.max(0, Math.min(100, Math.round(n)));
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  for (const key of Object.keys(defaults)) {
    if (Number.isFinite(saved?.[key])) mix[key] = limit(saved[key]);
  }
} catch {}

// Native media elements have a maximum volume of 1.
export function mixGain(key) {
  return mix.master / 100 * mix[key] / reference[key];
}

const listeners = new Set();
export function onMixChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const outputs = new Map();
export function channelOutput(key, destination) {
  let group = outputs.get(destination);
  if (!group) outputs.set(destination, group = new Map());
  if (!group.has(key)) {
    const node = destination.context.createGain();
    node.gain.value = mixGain(key);
    node.connect(destination);
    group.set(key, node);
  }
  return group.get(key);
}

export function updateMix(key, value) {
  if (key === null) Object.assign(mix, defaults);
  else if (Object.hasOwn(defaults, key) && Number.isFinite(value)) mix[key] = limit(value);
  else return;
  for (const group of outputs.values()) {
    for (const [id, node] of group) {
      node.gain.setTargetAtTime(mixGain(id), node.context.currentTime, 0.015);
    }
  }
  for (const listener of listeners) listener();
  try {
    localStorage.setItem(storageKey, JSON.stringify(mix));
    return true;
  } catch { return false; }
}


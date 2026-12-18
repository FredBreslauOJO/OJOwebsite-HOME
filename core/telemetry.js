function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/**
 * Paletas mineralógicas inspiradas em iluminação de joalheria e espécimes reais:
 * contraste entre luz interna aprisionada no Stem (coreCol) e reflexo frio de estúdio (rimCol).
 */
export const MINERAL_FAMILIES = {
  'glacial-sapphire': {
    key: 'glacial-sapphire',
    namePt: 'Safira Glacial',
    nameEn: 'Glacial Sapphire',
    deepCol: '#09245a',
    bodyCol: '#1f74e8',
    coreCol: '#28f7ff',
    edgeCol: '#b8f8ff',
    rimCol: '#dbeafe',
    inclusionCol: '#7ef9ff',
    bgHaloCol: '#132642',
    veinStyle: 0.85,      // Veios luminosos de fratura interna
    pyriteAmount: 0.08,
    striationStrength: 0.28,
  },
  'prasiolite-sage': {
    key: 'prasiolite-sage',
    namePt: 'Prasiolita & Pirita',
    nameEn: 'Sage Prasiolite & Pyrite',
    deepCol: '#1b2c1d',
    bodyCol: '#6e8c63',
    coreCol: '#c6df9c',
    edgeCol: '#e3f0cb',
    rimCol: '#e2e8f0',
    inclusionCol: '#f5b935', // Flocos metálicos de ouro/pirita nas fendas
    bgHaloCol: '#162119',
    veinStyle: 0.22,
    pyriteAmount: 0.92,
    striationStrength: 0.72,
  },
  'volcanic-amber': {
    key: 'volcanic-amber',
    namePt: 'Âmbar Vulcânico',
    nameEn: 'Volcanic Amber',
    deepCol: '#2e1310',
    bodyCol: '#9b4426',
    coreCol: '#ffbe3b',
    edgeCol: '#ffd8a8',
    rimCol: '#9ec5fe',      // Reflexo frio prateado/azulado nas faces superiores
    inclusionCol: '#ff922b',
    bgHaloCol: '#291816',
    veinStyle: 0.48,
    pyriteAmount: 0.35,
    striationStrength: 0.52,
  },
  'imperial-amethyst': {
    key: 'imperial-amethyst',
    namePt: 'Ametista Imperial',
    nameEn: 'Imperial Amethyst',
    deepCol: '#1f0d38',
    bodyCol: '#6d36b0',
    coreCol: '#f772c5',
    edgeCol: '#ebd6ff',
    rimCol: '#cbd5e1',
    inclusionCol: '#f5c26b',
    bgHaloCol: '#211330',
    veinStyle: 0.55,
    pyriteAmount: 0.28,
    striationStrength: 0.40,
  },
  'lunar-opal': {
    key: 'lunar-opal',
    namePt: 'Opala Lunar',
    nameEn: 'Lunar Opal',
    deepCol: '#232936',
    bodyCol: '#8fa3b8',
    coreCol: '#ffe5b4',
    edgeCol: '#ffffff',
    rimCol: '#99f6e4',
    inclusionCol: '#fcd34d',
    bgHaloCol: '#1d222b',
    veinStyle: 0.40,
    pyriteAmount: 0.46,
    striationStrength: 0.32,
  },
};

const ARCHETYPE_PRESETS = [
  // 0: Monólito único largo e suavizado (Safira Glacial)
  {
    stageTimes: { hero: 18, concept: 36, hand: 34, face: 44, marionette: 28 },
    metrics: {
      pinchCount: 3,
      handAvgSpeed: 0.16,
      handSpatialEntropy: 0.14,
      headYawRange: 0.72,
      headPitchRange: 0.55,
      expressionPeak: 0.68,
      ruptureCount: 0,
      peakAggression: 0.10,
      defensiveYanks: 0,
      finalSessionValue: 0.25,
    },
  },
  // 1: Drusa de 5 pontas agudas com coração incandescente (Âmbar Vulcânico)
  {
    stageTimes: { hero: 8, concept: 14, hand: 19, face: 16, marionette: 32 },
    metrics: {
      pinchCount: 11,
      handAvgSpeed: 0.76,
      handSpatialEntropy: 0.62,
      headYawRange: 0.42,
      headPitchRange: 0.38,
      expressionPeak: 0.52,
      ruptureCount: 4,
      peakAggression: 0.92,
      defensiveYanks: 8,
      finalSessionValue: 0.65,
    },
  },
  // 2: Feixe de 7 lâminas esguias com inclusões de pirita dourada (Prasiolita & Pirita)
  {
    stageTimes: { hero: 14, concept: 42, hand: 48, face: 38, marionette: 26 },
    metrics: {
      pinchCount: 14,
      handAvgSpeed: 0.44,
      handSpatialEntropy: 0.74,
      headYawRange: 0.64,
      headPitchRange: 0.48,
      expressionPeak: 0.60,
      ruptureCount: 1,
      peakAggression: 0.24,
      defensiveYanks: 1,
      finalSessionValue: 0.90,
    },
  },
  // 3: Tríade oblíqua expressiva de 3 pontas (Ametista Imperial)
  {
    stageTimes: { hero: 12, concept: 24, hand: 22, face: 54, marionette: 24 },
    metrics: {
      pinchCount: 6,
      handAvgSpeed: 0.42,
      handSpatialEntropy: 0.36,
      headYawRange: 0.94,
      headPitchRange: 0.82,
      expressionPeak: 0.95,
      ruptureCount: 2,
      peakAggression: 0.48,
      defensiveYanks: 3,
      finalSessionValue: 0.55,
    },
  },
  // 4: Coroa rara de 9 agulhas iridescentes (Opala Lunar)
  {
    stageTimes: { hero: 9, concept: 28, hand: 24, face: 32, marionette: 24 },
    metrics: {
      pinchCount: 17,
      handAvgSpeed: 0.88,
      handSpatialEntropy: 0.94,
      headYawRange: 0.78,
      headPitchRange: 0.72,
      expressionPeak: 0.82,
      ruptureCount: 2,
      peakAggression: 0.52,
      defensiveYanks: 4,
      finalSessionValue: 0.85,
    },
  },
  // 5: Lança única esguia e pontiaguda (Monólito agudo)
  {
    stageTimes: { hero: 22, concept: 30, hand: 40, face: 52, marionette: 38 },
    metrics: {
      pinchCount: 2,
      handAvgSpeed: 0.14,
      handSpatialEntropy: 0.08,
      headYawRange: 0.92,
      headPitchRange: 0.76,
      expressionPeak: 0.88,
      ruptureCount: 3,
      peakAggression: 0.78,
      defensiveYanks: 5,
      finalSessionValue: 0.40,
    },
  },
];

function buildEmotionalReading({
  forceScore,
  paceScore,
  empathyScore,
  pointCount,
  roundness,
  slenderness,
  mineral,
  hasFinalAct,
  finalScore,
}) {
  // 1. Classificação humana de Trato / Força
  let touchTagPt, touchTagEn, storyOpeningPt, storyOpeningEn;
  if (forceScore < 0.34) {
    touchTagPt = 'Sutil & Reverente';
    touchTagEn = 'Subtle & Reverent';
    storyOpeningPt = 'Você aproximou-se com delicadeza, respeitando a resistência da personagem sem impor força';
    storyOpeningEn = 'You approached with tenderness, honoring the entity’s resistance without imposing force';
  } else if (forceScore < 0.68) {
    touchTagPt = 'Firme & Investigativo';
    touchTagEn = 'Firm & Investigative';
    storyOpeningPt = 'Você dialogou com o corpo entre cautela e pulso firme, testando seus limites com escuta';
    storyOpeningEn = 'You engaged the body between care and firm impulse, testing its boundaries attentively';
  } else {
    touchTagPt = 'Intenso & Provocador';
    touchTagEn = 'Fierce & Commanding';
    storyOpeningPt = 'Seu contato desafiou a matéria até o limite das rupturas, num embate direto de vontades';
    storyOpeningEn = 'Your touch challenged the vessel to the point of rupture in a direct collision of wills';
  }

  // 2. Classificação humana de Ritmo / Navegação
  let paceTagPt, paceTagEn, paceClausePt, paceClauseEn;
  if (paceScore < 0.34) {
    paceTagPt = 'Tranquilo & Contemplativo';
    paceTagEn = 'Serene & Contemplative';
    paceClausePt = 'em uma travessia calma e sem pressa.';
    paceClauseEn = 'across a calm, unhurried passage.';
  } else if (paceScore < 0.68) {
    paceTagPt = 'Fluido & Curioso';
    paceTagEn = 'Fluid & Curious';
    paceClausePt = 'em um ritmo vivo de descoberta mútua.';
    paceClauseEn = 'through a lively rhythm of mutual discovery.';
  } else {
    paceTagPt = 'Frenético & Elétrico';
    paceTagEn = 'Restless & Electric';
    paceClausePt = 'movido por uma energia rápida e inquieta.';
    paceClauseEn = 'driven by a rapid, restless energy.';
  }

  // 3. Classificação humana de Olhar / Empatia
  let gazeTagPt, gazeTagEn;
  if (empathyScore < 0.36) {
    gazeTagPt = 'Observação Cautelosa';
    gazeTagEn = 'Guarded Observation';
  } else if (empathyScore < 0.70) {
    gazeTagPt = 'Sintonia Atenta';
    gazeTagEn = 'Attentive Resonance';
  } else {
    gazeTagPt = 'Simbiose Profunda';
    gazeTagEn = 'Deep Symbiosis';
  }

  // 4. Título do Arquétipo de Vínculo
  let titlePt, titleEn;
  if (forceScore < 0.36 && paceScore < 0.42) {
    titlePt = 'Empatia Silenciosa';
    titleEn = 'Silent Empathy';
  } else if (forceScore >= 0.68 && paceScore >= 0.58) {
    titlePt = 'Tensão Indomada';
    titleEn = 'Untamed Tension';
  } else if (forceScore < 0.42 && paceScore >= 0.58) {
    titlePt = 'Curiosidade Elétrica';
    titleEn = 'Electric Curiosity';
  } else if (empathyScore >= 0.72 && forceScore < 0.65) {
    titlePt = 'Espelho Afetivo';
    titleEn = 'Affective Mirror';
  } else if (forceScore >= 0.68 && paceScore < 0.58) {
    titlePt = 'Ruptura Deliberada';
    titleEn = 'Deliberate Rupture';
  } else {
    titlePt = 'Ressonância Mútua';
    titleEn = 'Mutual Resonance';
  }

  // 5. Descrição física humanizada da formação gerada
  const cutDescPt =
    roundness > 0.62
      ? 'arestas suavizadas pelo cuidado'
      : roundness < 0.32
        ? 'faces agudas de fratura viva'
        : 'facetas chanfradas em equilíbrio';
  const cutDescEn =
    roundness > 0.62
      ? 'edges softened by care'
      : roundness < 0.32
        ? 'razor-sharp fracture planes'
        : 'balanced chiseled facets';

  const [formPt,formEn] = {
    3: ['Tridente', 'Trident'],
    5: ['Leque', 'Fan'],
    7: ['Estrela', 'Star'],
    9: ['Ampulheta', 'Hourglass'],
    11: ['Espiral', 'Spiral'],
  }[pointCount];
  const formTagPt = `${formPt} · ${pointCount} pontas · ${mineral.namePt}`;
  const formTagEn = `${formEn} · ${pointCount} spires · ${mineral.nameEn}`;
  let outcomePt = `De uma mesma raiz luminosa nasceram ${pointCount} pontas de ${mineral.namePt}, marcadas por ${cutDescPt}.`;
  let outcomeEn = `From one luminous root grew ${pointCount} spires of ${mineral.nameEn}, shaped by ${cutDescEn}.`;

  if (hasFinalAct && finalScore > 0.62) {
    outcomePt += ' Veios dourados raros selaram o último ato.';
    outcomeEn += ' Rare golden veins sealed the final act.';
  }

  return {
    pt: {
      kicker: 'VÍNCULO EMOCIONAL',
      title: titlePt,
      narrative: `${storyOpeningPt}, ${paceClausePt} ${outcomePt}`,
      traits: [
        { label: 'RITMO', value: paceTagPt },
        { label: 'TRATO', value: touchTagPt },
        { label: 'OLHAR', value: gazeTagPt },
        { label: 'FORMA', value: formTagPt },
      ],
      hint: 'Cada atitude esculpe uma relíquia diferente.',
      reSimLabel: 'Testar outro comportamento ↻',
    },
    en: {
      kicker: 'EMOTIONAL BOND',
      title: titleEn,
      narrative: `${storyOpeningEn}, ${paceClauseEn} ${outcomeEn}`,
      traits: [
        { label: 'PACE', value: paceTagEn },
        { label: 'TOUCH', value: touchTagEn },
        { label: 'GAZE', value: gazeTagEn },
        { label: 'FORM', value: formTagEn },
      ],
      hint: 'Every attitude sculpts a different relic.',
      reSimLabel: 'Simulate another attitude ↻',
    },
  };
}

class TelemetryStore {
  constructor() {
    this.sessionStart = performance.now();
    this.listeners = new Set();
    this._simCursor = 0;
    this.reset();
  }

  // Independent streams keep the garden and the puzzle stable across lazy loading.
  randomStream(scope) {
    let x = this.sessionSeed;
    for (const c of scope) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
    return () => {
      x = (x + 0x6D2B79F5) | 0;
      let n = Math.imul(x ^ (x >>> 15), x | 1);
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }

  reset() {
    this.sessionSeed = crypto.getRandomValues(new Uint32Array(1))[0];
    this.previewPoints = null;
    this.sessionStart = performance.now();
    this.stageTimeSec = {
      hero: 0,
      concept: 0,
      hand: 0,
      face: 0,
      marionette: 0,
      archive: 0,
      finalAct: 0, // Reservado para a última sessão interativa do pacote
      token: 0,
    };
    this.metrics = {
      // Ato Sensorial (Cena 02)
      conceptTouches: 0,
      gardenBalance: 0,
      gardenTrace: 0,
      placementOrder: '',
      pullTrace: '',
      pullBias: 0,
      conceptGentleRatio: 0.6,

      // Ato 1: Mão / Pinch
      handCompleted: false,
      pinchCount: 0,
      handAvgSpeed: 0.32,
      handSpatialEntropy: 0.35,

      // Ato 2: Rosto / Expressão
      faceCompleted: false,
      headYawRange: 0.42,
      headPitchRange: 0.34,
      expressionPeak: 0.38,

      // Ato 3: Marionete (4 Rupturas)
      marionetteCompleted: false,
      ruptureCount: 0,
      peakAggression: 0.32,
      defensiveYanks: 0,

      // Variável reservada para a próxima/última sessão (0.0 .. 1.0 quando ativa)
      finalSessionValue: null,
    };
    this.notify();
  }

  addStageTime(stageId, dtSeconds) {
    if (stageId in this.stageTimeSec) {
      this.stageTimeSec[stageId] += dtSeconds;
    }
  }

  updateMetrics(partial) {
    Object.assign(this.metrics, partial);
    this.notify();
  }

  setFinalSessionMetric(normalizedValue) {
    this.metrics.finalSessionValue = clamp(Number(normalizedValue) || 0, 0, 1);
    this.notify();
  }

  // Cicla entre arquétipos contrastantes com variação orgânica para demonstrar toda a amplitude plástica
  simulateArchetypeVariation() {
    const previous = this.computeCrystalDNA().pointCount;
    this.previewPoints = previous === 11 ? 3 : previous + 2;
    const preset = ARCHETYPE_PRESETS[this._simCursor % ARCHETYPE_PRESETS.length];
    this._simCursor++;

    const jitter = () => (Math.random() - 0.5) * 0.16;
    Object.keys(preset.stageTimes).forEach((k) => {
      this.stageTimeSec[k] = Math.max(4, preset.stageTimes[k] * (0.85 + Math.random() * 0.3));
    });

    this.updateMetrics({
      pinchCount: Math.max(0, Math.round(preset.metrics.pinchCount + (Math.random() * 4 - 2))),
      handAvgSpeed: clamp(preset.metrics.handAvgSpeed + jitter(), 0.06, 0.98),
      handSpatialEntropy: clamp(preset.metrics.handSpatialEntropy + jitter(), 0.05, 0.98),
      headYawRange: clamp(preset.metrics.headYawRange + jitter(), 0.12, 1.0),
      headPitchRange: clamp(preset.metrics.headPitchRange + jitter(), 0.12, 1.0),
      expressionPeak: clamp(preset.metrics.expressionPeak + jitter(), 0.10, 1.0),
      ruptureCount: preset.metrics.ruptureCount,
      peakAggression: clamp(preset.metrics.peakAggression + jitter() * 0.8, 0.04, 0.98),
      defensiveYanks: Math.max(0, Math.round(preset.metrics.defensiveYanks + (Math.random() * 2 - 1))),
      finalSessionValue: clamp(preset.metrics.finalSessionValue + jitter(), 0.05, 0.98),
    });
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    const dna = this.computeCrystalDNA();
    this.listeners.forEach((fn) => fn(dna, this));
  }

  computeCrystalDNA() {
    const st = this.stageTimeSec;
    const totalActiveSec = Math.max(
      1,
      st.hero + st.concept + st.hand + st.face + st.marionette + st.archive + st.finalAct
    );

    const m = this.metrics;
    const hasFinalAct = typeof m.finalSessionValue === 'number' && !Number.isNaN(m.finalSessionValue);
    const finalScore = hasFinalAct ? clamp(m.finalSessionValue, 0, 1) : 0.5;

    // 1. Eixo de Força vs. Sutileza (0 = toque reverente, 1 = força intensa)
    const ruptureNorm = clamp((m.ruptureCount || 0) / 4, 0, 1);
    const yankNorm = clamp((m.defensiveYanks || 0) / 8, 0, 1);
    const forceScore = clamp(
      m.peakAggression * 0.50 + ruptureNorm * 0.28 + yankNorm * 0.14 + m.handAvgSpeed * 0.08,
      0,
      1
    );

    // 2. Eixo de Ritmo / Inquietude (0 = contemplativo, 1 = frenético)
    const actionsPerMin = (((m.pinchCount || 0) + (m.defensiveYanks || 0) * 1.4) / totalActiveSec) * 60;
    const densityNorm = clamp(actionsPerMin / 28, 0, 1);
    const brevityNorm = 1.0 - clamp((totalActiveSec - 25) / 140, 0, 1);
    const paceScore = clamp(
      m.handAvgSpeed * 0.34 + m.handSpatialEntropy * 0.32 + densityNorm * 0.22 + brevityNorm * 0.12,
      0,
      1
    );

    // 3. Eixo de Empatia / Olhar (0 = observador contido, 1 = simbiose profunda)
    const faceTimeBonus = clamp((st.face + st.concept) / 70, 0, 0.22);
    const empathyScore = clamp(
      m.expressionPeak * 0.42 + m.headYawRange * 0.26 + m.headPitchRange * 0.18 + faceTimeBonus,
      0,
      1
    );

    // 4. Eixo de Espontaneidade Espacial / Assimetria
    const spontaneityScore = clamp(
      m.handSpatialEntropy * 0.58 + clamp((m.pinchCount || 0) / 16, 0, 1) * 0.22 + Math.abs(forceScore - empathyScore) * 0.20,
      0,
      1
    );

    // Mix independent gestures so similar pacing can still yield distinct habits.
    const signature = [paceScore, spontaneityScore, forceScore, empathyScore]
      .reduce((h, v) => Math.imul(h ^ Math.round(v * 1000), 16777619), 2166136261);
    const pointCount = this.previewPoints ?? (3 + 2 * ((signature >>> 0) % 5));

    // 6. Morfologia: Arredondamento vs. Agudeza, Comprimento, Largura e Achatamento Tabular
    const roundness = clamp(1.0 + (m.conceptGentleRatio - .6) * .34 - (forceScore * 0.82 + spontaneityScore * 0.14), 0.04, 0.92);
    const slenderness = clamp(0.24 + .18 * m.gardenBalance + empathyScore * 0.56 + (pointCount >= 7 ? 0.16 : 0), 0.16, 0.94);

    const height = Number((2.05 + slenderness * 0.95).toFixed(3));
    const singleWidthBoost = pointCount === 3 ? 1.02 : 0.84;
    const baseWidth = Number(
      (clamp(0.54 - slenderness * 0.26, 0.20, 0.56) * singleWidthBoost).toFixed(3)
    );
    // Cristais tabulares largos (estilo lápis/lasca achatada) vs. prismas equantes
    const tabularFlatness = Number(clamp(0.62 + roundness * 0.28 - spontaneityScore * 0.14, 0.56, 0.96).toFixed(3));

    const baseFacets = roundness > 0.64 ? 9 : forceScore > 0.66 ? 5 : 6 + Math.round(spontaneityScore * 2);
    const facets = clamp(baseFacets, 5, 10);
    const splaySpread = Number(clamp(0.32 + .15 * Math.abs(m.pullBias) + spontaneityScore * 0.48 + forceScore * 0.18, 0.26, 0.92).toFixed(3));
    const asymmetry = Number(clamp(0.10 + spontaneityScore * 0.26 + forceScore * 0.10, 0.08, 0.42).toFixed(3));

    // 7. Seleção da Família Mineral pelo quadrante emocional
    let mineralKey = 'glacial-sapphire';
    if (forceScore >= 0.64) {
      mineralKey = 'volcanic-amber';
    } else if (hasFinalAct && finalScore >= 0.78 && paceScore >= 0.55) {
      mineralKey = 'lunar-opal';
    } else if (forceScore < 0.36 && paceScore >= 0.40 && spontaneityScore >= 0.45) {
      mineralKey = 'prasiolite-sage';
    } else if (empathyScore >= 0.72 && forceScore >= 0.36) {
      mineralKey = 'imperial-amethyst';
    } else if (Math.abs(forceScore - 0.48) < 0.12 && Math.abs(paceScore - 0.50) < 0.14) {
      mineralKey = 'lunar-opal';
    } else if (st.hand + st.concept > 55 && forceScore < 0.45) {
      mineralKey = 'prasiolite-sage';
    }

    const mineral = MINERAL_FAMILIES[mineralKey];
    const inclusionAmount = Number(
      clamp(mineral.pyriteAmount * (0.65 + finalScore * 0.6), 0.04, 1.0).toFixed(3)
    );

    // Compatibilidade retroativa com propriedades legadas + hash determinístico
    const twistRad = Number(((forceScore * 0.35) + (spontaneityScore * 0.18)).toFixed(3));
    const ribAmplitude = Number((0.04 + empathyScore * 0.14).toFixed(3));
    const ribFrequency = 2 + Math.round(m.headPitchRange * 4);
    const crownRatio = Number((0.20 + (1.0 - roundness) * 0.24).toFixed(3));
    const hue = Math.round(208 - forceScore * 178);

    const hashInput = [
      this.sessionSeed, m.gardenTrace, m.placementOrder, m.pullTrace,
      m.conceptGentleRatio.toFixed(3), m.gardenBalance.toFixed(3), m.pullBias.toFixed(3),
      pointCount,
      mineralKey,
      facets,
      height,
      baseWidth,
      roundness.toFixed(2),
      m.pinchCount,
      m.ruptureCount,
      Math.round(totalActiveSec),
      hasFinalAct ? finalScore.toFixed(2) : 'na',
    ].join('|');

    let hash = 2166136261;
    for (let i = 0; i < hashInput.length; i++) {
      hash ^= hashInput.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const unsignedSeed = hash >>> 0;
    const tokenCode = unsignedSeed.toString(16).toUpperCase().padStart(8, '0').slice(0, 6);

    const reading = buildEmotionalReading({
      forceScore,
      paceScore,
      empathyScore,
      pointCount,
      roundness,
      slenderness,
      mineral,
      hasFinalAct,
      finalScore,
    });

    return {
      tokenCode,
      seed: unsignedSeed || 1337,
      totalActiveSec: Math.round(totalActiveSec),
      pointCount,
      facets,
      height,
      baseWidth,
      tabularFlatness,
      roundness,
      slenderness,
      splaySpread,
      asymmetry,
      inclusionAmount,
      mineralKey,
      mineral,
      forceScore,
      paceScore,
      empathyScore,
      spontaneityScore,
      finalScore,
      hasFinalAct,
      reading,
      // Campos legados mantidos por segurança
      twistRad,
      ribAmplitude,
      ribFrequency,
      crownRatio,
      hue,
      stageTimes: { ...this.stageTimeSec },
      raw: { ...m },
    };
  }
}

export const telemetry = new TelemetryStore();
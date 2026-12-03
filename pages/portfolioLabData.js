/**
 * Coloque aqui os nomes dos arquivos que você jogar dentro de /assets/teste/
 * (Dica: você também pode arrastar os arquivos da pasta /assets/teste direto na janela do navegador!)
 */
export const IM_MOTORS_MEDIA = {
  heroVideo: './assets/teste/hero.mp4',
  heroImage: './assets/teste/01.jpg',
  gallery: [
    { type: 'video', src: './assets/teste/hero.mp4', caption: 'IM MOTORS · CAMPAIGN FILM' },
    { type: 'image', src: './assets/teste/01.jpg',   caption: 'SCULPTURAL EXTERIOR DESIGN' },
    { type: 'image', src: './assets/teste/02.jpg',   caption: 'INTELLIGENT COCKPIT & HMI' },
    { type: 'image', src: './assets/teste/03.jpg',   caption: 'OPTICAL LIGHTING SIGNATURE' },
    { type: 'image', src: './assets/teste/04.jpg',   caption: 'URBAN MOTION & CGI DIRECTION' },
  ],
};

export const LAB_PROJECTS = [
  {
    slug: 'subsurface-ar',
    title: 'Subsurface Spatial AR',
    client: 'OJO Lab',
    year: '2025',
    scope: 'AR & Shaders',
    selectorBrief: 'INTERFACES ÓPTICAS EM TEMPO REAL PROJETADAS PARA EXPERIÊNCIAS DE VAREJO FÍSICO-DIGITAL E INSTALAÇÕES SENSORIAIS.',
    coverShort: 'Camadas de percepção aumentada em espaço arquitetônico.',
    hero: {
      type: 'image',
      src: './assets/PlaceholderHero.png',
      fallbackGradient: 'radial-gradient(circle at 65% 42%, #2c4c66 0%, #0d1824 55%, #07090e 100%)',
    },
    headline: 'Como transformar vitrines estáticas em organismos ópticos reativos ao movimento humano?',
    challenge: 'Criar uma camada digital responsiva capaz de operar em 60 FPS sem exigir aplicativos dedicados ou sensores invasivos.',
    process: 'Desenvolvemos shaders de refração customizados combinados a rastreamento espacial leve, calibrados para iluminação natural variável.',
    result: 'Aumento expressivo no tempo de permanência e retenção orgânica de visitantes em pontos estratégicos da ativação.',
    gallery: [
      { type: 'image', src: './assets/PlaceholderHero.png', caption: 'SPATIAL PROTOTYPE 01' },
      { type: 'video', src: './assets/videos/thumbsHome/thumbDevenir.webm', caption: 'REACTIVE REFRACTION STUDY' },
      { type: 'image', src: './assets/PlaceholderHero.png', caption: 'INSTALLATION SCALE' },
    ],
  },
  {
    slug: 'devenir',
    title: 'Devenir Shifting Matter',
    client: 'OJO Originals',
    year: '2026',
    scope: 'Instalação & WebGL',
    selectorBrief: 'UM ESTUDO AUDIOVISUAL SOBRE FORMA, PERCEPÇÃO E TRANSIÇÃO DE ESTADO ENTRE ESCULTURA FÍSICA E MATÉRIA DIGITAL.',
    coverShort: 'Escultura cinética em mutação guiada por presença e som.',
    hero: {
      type: 'video',
      src: './assets/videos/thumbsHome/thumbDevenir.webm',
      poster: './assets/PlaceholderHero.png',
      fallbackGradient: 'radial-gradient(circle at 58% 48%, #1e4d63 0%, #0c2230 58%, #06090e 100%)',
    },
    headline: 'Quando a matéria digital deixa de imitar o mundo físico e passa a ditar suas próprias leis ópticas.',
    challenge: 'Traduzir estados efêmeros de tensão e fluidez em uma linguagem visual minimalista, sem recorrer a ruído ou excesso gráfico.',
    process: 'Simulações de campo de ondas acopladas a iluminação volumétrica e síntese sonora reativa.',
    result: 'Peça central do manifesto criativo da OJO Studio para experiências imersivas de nova geração.',
    gallery: [
      { type: 'video', src: './assets/videos/thumbsHome/thumbDevenir.webm', caption: 'DEVENIR · CORE SEQUENCE' },
      { type: 'image', src: './assets/PlaceholderHero.png', caption: 'VOLUMETRICCHAMBER 01' },
      { type: 'video', src: './assets/videos/thumbsHome/thumbDevenir.webm', caption: 'PHASE TRANSITION' },
    ],
  },
  {
    // PROJETO PRINCIPAL DE TESTE (Índice 2 -> aparece no centro da roleta ao abrir!)
    slug: 'im-motors',
    title: 'IM Motors Campaign',
    client: 'IM Motors',
    year: '2026',
    scope: 'Direção Criativa, CGI & Filme',
    selectorBrief: 'CAMPANHA GLOBAL E UNIVERSO VISUAL PARA A NOVA GERAÇÃO DE VEÍCULOS ELÉTRICOS INTELIGENTES DA IM MOTORS.',
    coverShort: 'Performance escultórica, inteligência espacial e direção de fotografia em CGI.',
    hero: {
      type: 'video',
      src: IM_MOTORS_MEDIA.heroVideo,
      poster: IM_MOTORS_MEDIA.heroImage,
      fallbackVideo: './assets/videos/thumbsHome/thumbDevenir.webm',
      fallbackGradient: 'radial-gradient(circle at 62% 45%, #3d352e 0%, #17181f 55%, #07080c 100%)',
    },
    headline: 'Traduzindo engenharia autônoma e aerodinâmica pura em desejo imediato de marca.',
    challenge: 'Posicionar a linha IM Motors com uma identidade visual cinematográfica capaz de destacar tanto a sofisticação escultórica da carroceria quanto a inteligência embarcada.',
    process: 'Construímos ambientes virtuais fotorrealistas, estudos rigorosos de reflexo automotivo e sequências de movimento contínuo integrando filme e stills de alta resolução.',
    result: 'Um ecossistema completo de campanha — filme hero e key visuals — com unidade estética absoluta em todas as superfícies digitais e físicas.',
    gallery: IM_MOTORS_MEDIA.gallery,
  },
  {
    slug: 'kinetic-configurator',
    title: 'Configuradores 3D Real-Time',
    client: 'Automotive Lab',
    year: '2025',
    scope: 'WebGL & PBR Pipeline',
    selectorBrief: 'VISUALIZAÇÃO AUTOMOTIVA E DE PRODUTO EM TEMPO REAL COM FIDELIDADE DE ESTÚDIO DIRETO NO NAVEGADOR.',
    coverShort: 'Pintura automotiva multicamada e iluminação HDRI interativa.',
    hero: {
      type: 'image',
      src: './assets/PlaceholderHero.png',
      fallbackGradient: 'radial-gradient(circle at 60% 40%, #4a3728 0%, #1a1512 58%, #08080a 100%)',
    },
    headline: 'Eliminando a fronteira entre renderização offline de cinema e interação imediata na web.',
    challenge: 'Entregar materiais complexos — verniz automotivo, fibra de carbono, couro e vidro — mantendo carregamento rápido e fluidez.',
    process: 'Compressão avançada de geometria, shaders customizados de clearcoat e transições de câmera assistidas por física.',
    result: 'Experiência de personalização fluida com conversão direta para concessionárias e canais digitais.',
    gallery: [
      { type: 'image', src: './assets/PlaceholderHero.png', caption: 'STUDIO LIGHTING RIG' },
      { type: 'video', src: './assets/videos/thumbsHome/thumbDevenir.webm', caption: 'SURFACE SHADER STUDY' },
    ],
  },
  {
    slug: 'neural-hosts',
    title: 'Neural Mirror Hosts',
    client: 'Exhibition Series',
    year: '2026',
    scope: 'Computer Vision & AI',
    selectorBrief: 'AVATARES ESCULTÓRICOS CONECTADOS À EXPRESSÃO E AO OLHAR DO VISITANTE EM TEMPO REAL.',
    coverShort: 'Simbiose facial e resposta biomecânica em instalações ao vivo.',
    hero: {
      type: 'image',
      src: './assets/PlaceholderHero.png',
      fallbackGradient: 'radial-gradient(circle at 55% 50%, #2b3a4a 0%, #11161f 60%, #07080b 100%)',
    },
    headline: 'Quando o retrato digital observa de volta com latência imperceptível.',
    challenge: 'Capturar microexpressões sutis em ambientes de exposição pública e convertê-las em movimento orgânico.',
    process: 'Mapeamento óptico de 52 blendshapes com filtragem adaptativa e rigging procedural.',
    result: 'Conexão emocional imediata do público com a escultura virtual durante todo o período expositivo.',
    gallery: [
      { type: 'image', src: './assets/PlaceholderHero.png', caption: 'NEURAL RIGGING TOPOLOGY' },
      { type: 'video', src: './assets/videos/thumbsHome/thumbDevenir.webm', caption: 'LIVE GAZE COUPLING' },
    ],
  },
];

export const INITIAL_PROJECT_INDEX = 2; // Inicia cravado em IM Motors Campaign
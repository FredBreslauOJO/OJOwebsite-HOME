const portrait = '/assets/BG-LPs/Fredprofile.webp';
const linkedin = 'https://www.linkedin.com/in/breslau/';
const behance = 'https://www.behance.net/breslau';

export function founder(origin, lang) {
  const pt = lang === 'pt-BR';
  return {
    '@type': 'Person', '@id': origin + '/fred-breslau#person',
    name: 'Fred Breslau', jobTitle: pt ? 'Diretor criativo' : 'Creative Director',
    url: origin + (pt ? '/pt' : '') + '/fred-breslau',
    image: origin + portrait,
    sameAs: [linkedin, behance],
    worksFor: { '@id': origin + '/#organization' }
  };
}

function profileCopy(lang) {
  const pt = lang === 'pt-BR';
  const t = (br, en) => pt ? br : en;
  const base = pt ? '/pt' : '';

  const title = 'Fred Breslau | ' + t('Diretor criativo e fundador da OJO Studio', 'Creative Director and Founder of OJO Studio');
  const description = t('Conheça a trajetória internacional de Fred Breslau entre Europa e Brasil, com mais de 20 anos liderando identidades globais e experiências interativas no mundo todo.',
    'Explore Fred Breslau’s international career across Europe and Brazil — over 20 years leading global brand identities and interactive experiences worldwide.');
  const projects = [
    ['BMW Global Brand Identity', 'BECC Agency', 'bmw-brand-identity', t('Uma identidade para conectar BMW, BMW M e BMW i.', 'A shared visual identity for BMW, BMW M and BMW i.')],
    ['Devenir', 'Dentsu / Merkle', 'devenir', t('Como seria ver e ouvir a própria atividade cerebral? Nesta instalação, sinais de EEG transformam a paisagem e o som.', 'What would your brain activity look and sound like? In this installation, EEG signals shape the landscape and sound.')],
    ['Siemens Experience Room', 'Dentsu / Merkle', 'siemens-experience-room', t('Uma sala em Zug que responde à voz de quem explora as tecnologias da Siemens.', 'A room in Zug that responds to visitors’ voices as they explore Siemens technology.')]
  ];
  const links = `<a href="${linkedin}">LinkedIn ↗</a><a href="${behance}">Behance ↗</a>
    <strong>${t('Na imprensa','Press in Portuguese')} · Social Bauru</strong>
<a href="https://socialbauru.com.br/bauruense-rebranding-bmw-marca-reputacao/"><strong>${t('O que constrói a reputação de uma marca?', 'What builds a brand’s reputation?')} ↗</strong></a>
<a href="https://socialbauru.com.br/designer-premiado-bauru/">${t('Da Alemanha à abertura do estúdio em Bauru','From Germany to opening a studio in Bauru')} ↗</a>`;
  return {
    docTitle: title, description, links,
    titleLines: ['Fred Breslau', t('Diretor criativo', 'Creative Director'), 'OJO Studio'],
    lead: t('Com mais de 20 anos de experiência internacional entre Europa e Brasil, dirijo a OJO Studio criando identidades globais, lançamentos e experiências interativas para marcas no mundo todo.',
      'With over 20 years of international experience between Europe and Brazil, I lead OJO Studio, partnering with brands and agencies worldwide on global identities, product launches and interactive experiences.'),
    cardCall: t('Fundador da OJO Studio', 'Founder of OJO Studio'),
    cardHeadline2: t('Entre Europa e Brasil, entregas para o mundo', 'Between Europe & Brazil, built worldwide'),
    cardSub: t('Mais de duas décadas em design e direção criativa internacional entre Europa e Brasil, assinando projetos globais que vão de grandes arquiteturas de marca a instalações interativas ao redor do mundo.',
      'Over two decades in design and creative direction across Europe and Brazil, delivering work worldwide — from global brand systems to flagship interactive installations.'),
    applicationsHeadline: t('Projetos em colaboração', 'Selected collaborations'),
    applications: projects.map(([title,partner,slug,desc],i) => ({
      num: '0' + (i+1), title, desc, slug, deliverables:[t('Com ', 'With ') + partner]
    })),
    proofHeadline: t('Projetos selecionados','Selected work'),
    formHeadline: t('Vamos conversar sobre seu projeto?', 'What are you working on?'),
    formLead: t('Conte o que você quer que as pessoas sintam, entendam ou façam.', 'Tell me what you want people to feel, understand or do.'),
    prompt: t('O que você tem em mente?', 'What do you have in mind?')
  };
}
export const FOUNDER_LP_DATA = {
  key:'founder', route:'/fred-breslau', portrait,
  practiceName:{'pt-BR':'Fred Breslau',en:'Fred Breslau'},
  cases:['bmw-brand-identity','devenir','siemens-experience-room'],
  'pt-BR':profileCopy('pt-BR'), en:profileCopy('en')
};

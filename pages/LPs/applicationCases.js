// One portfolio example per numbered application, shared by the UI and HTML build.
const example = (slug, pt, en) => ({slug, 'pt-BR':pt, en});
const examples = {
  founder: {
    '01': example('bmw-brand-identity', 'Ver a identidade da BMW', 'Explore the BMW identity'),
    '02': example('devenir', 'Conhecer Devenir', 'Discover Devenir'),
    '03': example('siemens-experience-room', 'Explorar a sala da Siemens', 'Explore the Siemens Experience Room'),
  },
  experiential: {
    '01': example('montblanc', 'Veja como a Montblanc levou o público aos Alpes', 'See how Montblanc brought the Alps into stores'),
    '02': example('siemens-experience-room', 'Explore a sala interativa da Siemens', 'Explore the Siemens Experience Room'),
    '03': example('subway', 'Veja como o Subway transformou o jogo em oferta', 'See how Subway turned gameplay into offers'),
  },
  digital: {
    '01': example('canyon', 'Veja como a Canyon apresentou sua coleção online', 'See how Canyon showcased its range online'),
    '02': example('bmw-configurator', 'Explore o configurador da BMW', 'Explore the BMW configurator'),
    '03': example('deecee', 'Conheça a DeeCee, uma personagem ao vivo na web', 'Meet DeeCee, a live character on the web'),
  },
  cgi: {
    '01': example('schott-pharma', 'Veja como explicamos a tecnologia da SCHOTT Pharma', 'See how we explained SCHOTT Pharma’s technology'),
    '02': example('merkle-experience', 'Veja como visualizamos ideias em 3D para a Merkle', 'See how we visualised ideas in 3D for Merkle'),
    '03': example('here-technologies', 'Veja como unificamos os conteúdos da HERE', 'See how we connected HERE’s visual assets'),
  },
  branding: {
    '01': example('planeaviation', 'Conheça a identidade da KURT para a Plane Aviation', 'Discover the KURT identity for Plane Aviation'),
    '02': example('bmw-brand-identity', 'Veja a identidade da BMW em movimento', 'See BMW’s identity in motion'),
    '03': example('devenir', 'Veja como o público transforma a cena em Devenir', 'See how visitors shape the scene in Devenir'),
  },
};

export function applicationCase(key, num, lang) {
  const item = examples[key][num];
  return {slug:item.slug, label:item[lang], href:(lang === 'pt-BR' ? '/pt' : '') + '/work/' + item.slug};
}

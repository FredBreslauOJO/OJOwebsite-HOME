const linkedin = 'https://www.linkedin.com/in/breslau/';
const behance = 'https://www.behance.net/breslau';

export function founder(origin, lang) {
  const pt = lang === 'pt-BR';
  return {
    '@type': 'Person', '@id': origin + '/fred-breslau#person',
    name: 'Fred Breslau', jobTitle: pt ? 'Diretor criativo' : 'Creative Director',
    url: origin + (pt ? '/pt' : '') + '/fred-breslau',
    sameAs: [linkedin, behance],
    worksFor: { '@id': origin + '/#organization' }
  };
}

export function profilePage(origin, lang) {
  const pt = lang === 'pt-BR';
  const t = (br, en) => pt ? br : en;
  const base = pt ? '/pt' : '';
  const person = founder(origin, lang);
  const title = 'Fred Breslau | ' + t('Diretor criativo e fundador da OJO Studio', 'Creative Director and Founder of OJO Studio');
  const description = t('Conheça a trajetória de Fred Breslau entre Brasil e Alemanha, da identidade global da BMW às experiências interativas da OJO Studio.',
    'Explore Fred Breslau’s work across Germany and Brazil, from BMW’s global brand identity to interactive experiences at OJO Studio.');
  const graph = { '@context':'https://schema.org', '@graph': [
    { '@type':'ProfilePage', url:person.url, name:title, description, inLanguage:lang, mainEntity:person },
    { '@type':'Organization', '@id':person.worksFor['@id'], name:'OJO Studio', url:origin, founder:{ '@id':person['@id'] } }
  ] };
  const projects = [
    ['BMW Global Brand Identity', 'BECC Agency', 'bmw-brand-identity', t('Uma identidade para conectar BMW, BMW M e BMW i.', 'A shared visual identity for BMW, BMW M and BMW i.')],
    ['Devenir', 'Dentsu / Merkle', 'devenir', t('Como seria ver e ouvir a própria atividade cerebral? Nesta instalação, sinais de EEG transformam a paisagem e o som.', 'What would your brain activity look and sound like? In this installation, EEG signals shape the landscape and sound.')],
    ['Siemens Experience Room', 'Dentsu / Merkle', 'siemens-experience-room', t('Uma sala em Zug que responde à voz de quem explora as tecnologias da Siemens.', 'A room in Zug that responds to visitors’ voices as they explore Siemens technology.')]
  ];
  return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${description}">
<link rel="canonical" href="${person.url}">
<link rel="alternate" hreflang="en" href="${origin}/fred-breslau">
<link rel="alternate" hreflang="pt-BR" href="${origin}/pt/fred-breslau">
<link rel="alternate" hreflang="x-default" href="${origin}/fred-breslau">
<meta property="og:title" content="${title}"><meta property="og:description" content="${description}">
<meta property="og:type" content="profile"><meta property="og:url" content="${person.url}">
<meta property="og:image" content="${origin}/assets/publicThumbNail.png">
<script type="application/ld+json">${JSON.stringify(graph)}</script>
<link rel="icon" href="/assets/logoOJO.svg">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gloock&display=swap">
<style>
body{margin:auto;width:88%;max-width:1200px;background:#0a0b0d;color:#faf7f1;font:clamp(17px,1.5vw,23px)/1.5 Arial,sans-serif}
nav,footer,aside{display:flex;align-items:center;justify-content:space-between;gap:1.4em;flex-wrap:wrap}
nav,footer,h2,small,aside{font:13px/1.5 monospace;text-transform:uppercase;letter-spacing:.08em}
nav{padding:24px 0}a{color:inherit;text-decoration:none}a:hover,h2,small{color:#efb276}
h1,strong{font:400 1em/1.08 Gloock,Georgia,serif;letter-spacing:-.045em}
h1{font-size:min(14vw,178px);margin:.12em 0 .32em}strong{font-size:clamp(28px,3vw,46px)}
section,footer{padding:clamp(48px,7vw,100px) 0;border-top:1px solid #ffffff30}
p{max-width:55ch;margin:0 0 1em;color:#d3d2d0}aside{justify-content:start;margin-top:32px}
aside a,footer a:last-child{border:1px solid #efb276;border-radius:99px;padding:12px 20px}
.case{display:grid;grid-template-columns:1fr 1fr;gap:20px;padding:32px 0;border-bottom:1px solid #ffffff25}
small{display:block;margin-top:12px}@media(max-width:680px){.case{grid-template-columns:1fr}aside{gap:10px}}
</style></head><body>
<nav><a href="${base}/about">← ${t('Sobre','About')}</a><a href="${base || '/'}"><img width="72" src="/assets/logoOJO.svg" alt="OJO Studio"></a>
<a href="${t('', '/pt')}/fred-breslau">${t('English','Português')}</a></nav>
<main><section><small>${t('Fundador e diretor criativo','Founder & creative director')} · OJO Studio</small>
<h1>Fred Breslau</h1>
<p>${t('Depois de trabalhar em Munique, voltei a Bauru. Hoje dirijo a OJO Studio, onde ajudo marcas e agências a apresentar produtos, explicar tecnologias e criar identidades que funcionam em diferentes mercados.',
  'After working in Munich, I returned to Bauru, Brazil. Today I lead OJO Studio, helping brands and agencies launch products, explain technology and build identities that travel across markets.')}</p>
<p>${t('Em mais de 20 anos de design e direção criativa, trabalhei tanto na escala de uma marca global quanto no detalhe de como uma pessoa interage com uma instalação.',
  'Over more than 20 years in design and creative direction, I’ve worked at the scale of a global identity and on details as small as a single gesture in an interactive installation.')}</p>
<aside><a href="${base}/contact">${t('Falar sobre um projeto','Discuss a project')} ↗</a><a href="${linkedin}">LinkedIn ↗</a><a href="${behance}">Behance ↗</a></aside></section>
<section><h2>${t('Projetos em colaboração','Selected collaborations')}</h2>
${projects.map(([name,partner,slug,copy])=>`<a class="case" href="${base}/work/${slug}"><div><strong>${name} ↗</strong><small>${t('Com','With')} ${partner}</small></div><span>${copy}</span></a>`).join('')}
</section>
<section><h2>${t('Na imprensa','Press in Portuguese')} · Social Bauru</h2>
<a href="https://socialbauru.com.br/bauruense-rebranding-bmw-marca-reputacao/"><strong>${t('O que constrói a reputação de uma marca?', 'What builds a brand’s reputation?')} ↗</strong></a>
<p><a href="https://socialbauru.com.br/designer-premiado-bauru/">${t('Da Alemanha à abertura do estúdio em Bauru','From Germany to opening a studio in Bauru')} ↗</a></p></section></main>
<footer><a href="${base}/services">${t('Soluções','Services')}</a><a href="${base}/contact">${t('Conversar com a OJO','Talk to OJO')} ↗</a></footer></body></html>`;
}

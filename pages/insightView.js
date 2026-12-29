import { insights } from './insights.js';
import { getEnabledCases } from './casesCatalog.js';

const href = (lang, path) => (lang === 'pt-BR' ? '/pt' : '') + path;
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');

export function insightPage(lang, slug) {
  const t = (pt,en) => lang === 'pt-BR' ? pt : en;
  const item = insights.find(entry => entry.slug === slug);
  const link = path => href(lang,path);
  const eyebrow = t('Ideias para marcas','Ideas for brands');
  if (!item) {
    const heading = t('O que você quer que seu público faça?', 'What would you like your audience to do?');
    const description = t('Explore ideias para atrair visitantes, apresentar produtos e dar às pessoas uma razão para lembrar da sua marca.', 'Explore ideas for attracting visitors, introducing products and giving people a reason to remember your brand.');
    return {
      title: eyebrow + ' | OJO Studio', description,
      html: `<header class="inst-hero"><span class="inst-kicker">${eyebrow}</span><h1 class="inst-section-heading">${heading}</h1><p class="ds-body-editorial">${description}</p></header>
      <section>${insights.map((entry,i)=>`<a class="idea-row" href="${link('/insights/'+entry.slug)}"><small class="inst-kicker">${String(i+1).padStart(2,'0')}</small><h2>${entry[lang][0]}</h2><span aria-hidden="true">↗</span></a>`).join('')}</section>`
    };
  }
  const [heading,description,story,tip,question] = item[lang];
  const project = getEnabledCases().find(p=>p.slug === item.project);
  const image = project ? project.hero.poster : '/assets/Hyperbody-CTA.webp';
  const name = project ? escape(project.title[lang]) : 'HYPERBODY';
  const action = project ? t('Projeto relacionado','Related project') : t('Entrar na experiência','Enter the experience');
  return {
    title: heading + ' | OJO Studio', description, image,
    html: `<header class="inst-hero"><a class="inst-kicker" href="${link('/insights')}">← ${eyebrow}</a><h1 class="inst-section-heading">${heading}</h1><p class="ds-body-editorial">${description}</p></header>
      <div class="idea-split">
        <a class="idea-project" href="${link(project ? '/work/'+item.project : '/experience')}"><img src="${image}" alt=""><span>${action} · ${name} ↗</span></a>
        <div class="ds-body-editorial"><p>${story}</p><p>${tip}</p><small class="inst-kicker">${item.tags}</small></div>
      </div>
      <section class="inst-hero"><h2 class="inst-section-heading">${question}</h2>
        <a class="idea-cta" href="${link('/contact')}">${t('Conversar sobre meu projeto','Discuss my project')} ↗</a>
        <a class="inst-kicker" href="${link('/'+item.service)}">${t('Ver como trabalhamos','See how we work')} →</a></section>`
  };
}

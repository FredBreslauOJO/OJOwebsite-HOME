import { founder, FOUNDER_LP_DATA } from '../pages/LPs/founderLP.js';
import { applicationCase } from '../pages/LPs/applicationCases.js';
export { founder };

export function profilePage(origin, lang) {
  const person = founder(origin, lang);
  const copy = FOUNDER_LP_DATA[lang];
  const {docTitle:title, description} = copy;
  const base = lang === 'pt-BR' ? '/pt' : '';
  const graph = { '@context':'https://schema.org', '@graph': [
    { '@type':'ProfilePage', url:person.url, name:title, description, inLanguage:lang, mainEntity:person },
    { '@type':'Organization', '@id':person.worksFor['@id'], name:'OJO Studio', url:origin, founder:{ '@id':person['@id'] } }
  ] };

  const sections = copy.applications.map(c => {
    const proof = applicationCase('founder', c.num, lang);
    return `<section><h3>${c.title}</h3><p>${c.desc} ${c.deliverables[0]}</p><a href="${proof.href}">${proof.label}</a></section>`;
  }).join('');
  return {title,description,ogImage:person.image,jsonLd:graph,
    bodyHtml:`<article class="inst-page ojo-seo-snapshot"><h1>Fred Breslau</h1>
      <img src="${FOUNDER_LP_DATA.portrait}" alt="Fred Breslau"><p>${copy.lead}</p><p>${copy.cardSub}</p>
      <h2>${copy.applicationsHeadline}</h2>${sections}${copy.links}
      <a href="${base}/contact">${copy.formHeadline}</a></article>`};
}

import fs from 'node:fs';
import { selectFilms } from '../pages/LPs/presentation.js';
import { WEBSITES_LP_DATA } from '../pages/LPs/websitesLP.js';
import { CGI_LP_DATA } from '../pages/LPs/cgiLP.js';
import { EXPERIENTIAL_LP_DATA } from '../pages/LPs/experientialLP.js';
import { BRANDING_LP_DATA } from '../pages/LPs/brandingLP.js';

const pages = { 'digital-products': WEBSITES_LP_DATA, cgi: CGI_LP_DATA, experiential: EXPERIENTIAL_LP_DATA, branding: BRANDING_LP_DATA };
const config = [
  ['GA4_MEASUREMENT_ID', /^G-[A-Z0-9]{6,18}$/],
  ['GOOGLE_ADS_ID', /^AW-\d{5,18}$/],
  ['META_PIXEL_ID', /^\d{5,20}$/],
  ['GOOGLE_ADS_CONTACT_LABEL', /^[a-zA-Z0-9_-]+$/],
  ['GOOGLE_ADS_LEAD_LABEL', /^[a-zA-Z0-9_-]+$/],
].map(([key,pattern]) => {
  const value = process.env[key]?.trim() ?? ({GA4_MEASUREMENT_ID:'G-7Y6PWM2TX2', META_PIXEL_ID:'1208139671616477'}[key] ?? '');
  if (value && !pattern.test(value)) throw Error('Invalid ' + key);
  return value;
});
if ((config[3] || config[4]) && !config[1]) throw Error('Missing GOOGLE_ADS_ID');
if (config[3] && config[3] === config[4]) throw Error('Separate contact and lead labels required');
const id = config.some(Boolean) ? config.join('|') : '';
const source = fs.readFileSync('index.html','utf8');
const template = source.replace(/<meta name="ojo-campaigns" content="[^"]*"/, '<meta name="ojo-campaigns" content="' + id + '"');
if (template !== source) fs.writeFileSync('index.html',template);
const escape = s => s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
fs.mkdirSync('campaign-pages',{ recursive:true });
for (const [path, spec] of Object.entries(pages)) {
  const copy = spec['pt-BR'];
  const url = 'https://www.ojo-studio.com/' + path;
  const films = selectFilms(spec.cases);
  if (films.length !== spec.cases.length) throw Error('Missing case video on ' + path);
  const links = films.map(({project}) => {
    const title = project.title['pt-BR'] || project.title.en || project.title;
    return `<a href="/work/${project.slug}">${escape(title)}</a>`;
  });
  const intro = `<article class="inst-page">
    <h1>${escape(copy.title)}</h1><p>${escape(copy.lead)}</p>
    <h2>${escape(copy.applicationsHeadline)}</h2>
    ${copy.applications.map(item => `<section><h3>${escape(item.title)}</h3><p>${escape(item.desc)}</p></section>`).join('')}
    <h2>${escape(copy.proofHeadline)}</h2>${links.join(' ')}
    <h2>${escape(copy.formHeadline)}</h2><p>${escape(copy.formLead)}</p>
    <a href="mailto:hello@ojo-studio.com">Pedir uma conversa</a>
  </article>`;
  const html = template.replace('<html lang="en">','<html lang="pt-BR">')
    .replace(/<title>.*?<\/title>/, `<title>${escape(copy.docTitle)}</title>\n  <link rel="canonical" href="${url}">`)
    .replace(/((?:name|property)="([^"]+)"\s+content=")([^"]*)"/g, (tag, prefix, key, value) => {
      const content = { description:copy.lead, 'og:title':copy.docTitle, 'twitter:title':copy.docTitle,
        'og:description':copy.lead, 'twitter:description':copy.lead, 'og:url':url }[key];
      return content ? `${prefix}${escape(content)}" data-original="${value}"` : tag;
    })
    .replaceAll('https://website27home.vercel.app/', 'https://www.ojo-studio.com/')
    .replace('<main id="institutional-view" aria-live="polite">', match => match + intro);
  fs.writeFileSync(`campaign-pages/${path}.html`,html);
}

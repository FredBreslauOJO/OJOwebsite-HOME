// Run after node tools/buildPracticePages.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matchRoute } from '../core/router.js';
import { applicationCase } from '../pages/LPs/applicationCases.js';
import { saveLpReturn, acknowledgePendingLpReturn, consumeLpReturnStop } from '../core/lpReturnState.js';
import { getEnabledCases } from '../pages/casesCatalog.js';
import { studioSocials } from '../core/studioSocials.js';

const read = file => readFileSync(file, 'utf8');
const urls = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
assert.equal(new Set(urls).size, urls.length);
const projects = getEnabledCases().filter(p => p.hasCase);
assert(projects.length);
const {rewrites, redirects} = JSON.parse(read('vercel.json'));
for (const {source, destination} of redirects) {
  assert(!urls.includes('https://www.ojo-studio.com' + source), source);
  assert(urls.includes('https://www.ojo-studio.com' + destination), destination);
}
let cases = 0;
for (const url of urls) {
  const path = new URL(url).pathname;
  const pt = /^\/pt(\/|$)/.test(path);
  const dir = pt ? 'pt' : 'en';
  const slug = path.replace(/^\/pt\b/, '').slice(1) || 'home';
  const file = `campaign-pages/${dir}/${slug}.html`;
  const html = read(file);
  const lp = matchRoute(path);
  if (lp.params.practice) {
    const sections = [...html.matchAll(/<section><h3>.*?<\/h3><p>.*?<\/p><a href="([^"]+)">([^<]+)<\/a><\/section>/g)];
    assert.equal(sections.length, 3, path);
    sections.forEach(([,link,label],i) => {
      const proof = applicationCase(lp.params.practice, '0' + (i+1), lp.lang);
      assert.equal(link, proof.href);
      assert.equal(label, proof.label);
      assert.equal(matchRoute(link).lang, lp.lang);
      assert(urls.includes('https://www.ojo-studio.com' + link), link);
      saveLpReturn({route:lp.basePath, stopIndex:2+i});
      assert(acknowledgePendingLpReturn());
      assert.equal(consumeLpReturnStop(lp.basePath),2+i);
    });
  }
  assert(html.includes(`rel="canonical" href="${url}"`), url);
  assert.equal(html.match(/<meta\s+name="description"\s+content="[^"]+"/g)?.length, 1, url);
  assert.equal(html.match(/hreflang="/g)?.length, 3, url);
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  if (slug === 'home') {
    for (const {href} of studioSocials) assert(html.includes(`href="${href}"`), href);
  }
  if (slug.startsWith('insights')) {
    const route = matchRoute(path);
    assert.equal(route.name,'insights');
    assert.equal(data.inLanguage,route.lang);
    assert.equal(data.url,url);
    if (data.image) assert(read(decodeURIComponent(new URL(data.image).pathname.slice(1))).length);
    for (const [,destination] of html.matchAll(/<a [^>]*href="(\/[^"]+)"/g)) {
      assert(urls.includes('https://www.ojo-studio.com'+destination), destination);
    }
    const rule = rewrites.find(r => r.source === (pt ? '/pt' : '')+'/insights'+(route.params.slug ? '/:slug' : ''));
    assert.equal(rule.destination.replace(':slug',route.params.slug),'/'+file);
  }
  if (!slug.startsWith('work/')) continue;
  cases++;
  const route = matchRoute(path);
  assert.equal(route.name, 'case-detail');
  const project = projects.find(p => p.slug === route.params.slug);
  assert(project, url);
  const rule = rewrites.find(r => r.source === (pt ? '/pt' : '') + '/work/:slug');
  assert.equal(rule.destination.replace(':slug',project.slug), '/' + file);
  assert(read(`campaign-pages/${dir}/work.html`).includes(`href="${path}"`), path);
  const work = data['@graph'].find(item => item['@type'] === 'CreativeWork');
  assert.equal(work.url,url);
  assert.equal(work.inLanguage,route.lang);
  assert.equal(work.name,project.title[route.lang]);
  assert(html.includes(`property="og:image" content="${work.image}"`));
  assert(read(decodeURIComponent(new URL(work.image).pathname.slice(1))).length > 0);
  assert(!html.includes('<p></p>'), url);
}
assert.equal(cases,projects.length * 2);
console.log(`OK: ${urls.length} URLs, ${cases} localized case pages`);

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const config = file => readFileSync(new URL('../'+file,import.meta.url),'utf8').match(/name="ojo-campaigns" content="([^"]+)"/)[1];
const live=config('index.html');
for (const lang of ['en','pt']) for(const path of ['branding','digital-products','cgi','experiential']){
  const file='campaign-pages/'+lang+'/'+path+'.html';
  assert.equal(config(file),live);
  assert(readFileSync(new URL('../'+file,import.meta.url),'utf8').includes('rel="canonical" href="https://www.ojo-studio.com'+(lang==='pt'?'/pt':'')+'/'+path+'"'));
}
import { mock } from 'node:test';
mock.timers.enable({apis:['setTimeout']});
for (const mode of ['off','deny','analytics','ads','all','live']) {
  const scripts = [], buttons = [{},{},{}], inputs = {analytics:{},ads:{}};
  const banner = { setAttribute(){},
    querySelectorAll:()=>buttons,
    querySelector:s=>s.includes('analytics') ? inputs.analytics : inputs.ads
  };
  globalThis.window = new EventTarget();
  let reloaded = false;
  const url = new URL('https://www.ojo-studio.com/websites?utm_campaign=web_launch&utm_source=meta&email=private@example.com&gclid=123');
  globalThis.location = window.location = {href:url.href,pathname:url.pathname,search:url.search,hostname:url.hostname,hash:'',reload(){ reloaded = true; }};
  window.history = {replaceState(a,b,href){assert(href.includes('/digital-products?utm_campaign=web_launch'));}};
  globalThis.document = Object.assign(new EventTarget(),{
    querySelector:()=>({content:mode==='off'?'':mode==='live'?live:'G-TEST1234|AW-123456789|123456789|contact|lead'}),
    body:{append(){}},head:{append:s=>scripts.push(s.src)},cookie:'',
    createElement:tag=>tag==='aside'?banner:{}
  });
  const store = () => {
    const map = new Map();
    return {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  };
  globalThis.localStorage=store();
  globalThis.sessionStorage=store();
  const {router} = await import('../core/router.js?'+mode);
  router.init();
  const {startAnalytics,measure,campaignData} = await import('../core/analytics.js?'+mode);
  startAnalytics(router,{lang:'pt-BR',onChange(){}});
  assert.equal(scripts.length,0);
  if (mode==='off') continue;
  if (mode==='all'||mode==='live') buttons[1].onclick();
  else if (mode==='deny') buttons[0].onclick();
  else { inputs[mode].checked=true; buttons[2].onclick(); }
  measure('contact_click',{method:'email'});
  if(mode==='deny') {
    assert.equal(scripts.length,0);
    assert.deepEqual(campaignData(),{});
    continue;
  }
  assert.equal(scripts.length,mode==='analytics'?1:2);
  const events=()=>window.dataLayer.filter(args=>args[0]==='event');
  const hasGA=mode!=='ads', hasAds=mode!=='analytics';
  assert.equal(events().filter(a=>a[1]==='page_view').length,hasGA?1:0);
  assert.equal(events().filter(a=>a[2].send_to==='AW-123456789/contact').length,hasAds&&mode!=='live'?1:0);
  assert.equal(!!window.fbq,hasAds);
  assert(!JSON.stringify(window.dataLayer).includes('private@'));
  assert(!JSON.stringify(window.dataLayer).includes('/lead'));
  if(!hasAds) assert(!JSON.stringify(window.dataLayer).includes('gclid'));
  location.href=url.origin+'/contact';
  router.current={path:'/contact',name:'contact'};
  window.dispatchEvent(new Event('ojo:portfolio-route'));
  window.dispatchEvent(new Event('ojo:portfolio-route'));
  assert.equal(events().filter(a=>a[1]==='page_view').length,hasGA?2:0);
  assert.equal(campaignData().landing_service,'digital');
  assert.equal(campaignData().utm_campaign,'web_launch');
  measure('generate_lead');
  if(hasAds){
    if(mode==='live'){
      assert.equal(events().filter(a=>a[1]==='generate_lead'&&a[2].send_to===live.split('|')[0]).length,1);
      assert(!events().some(a=>a[1]==='conversion'));
      assert.equal(window.fbq.queue.filter(a=>a[1]==='Lead').length,1);
      assert.equal(window.dataLayer.find(a=>a[0]==='consent')[2].ad_personalization,'denied');
    } else assert(events().some(a=>a[2].send_to==='AW-123456789/lead'));
    assert(window.fbq.queue.some(a=>a[1]==='Lead' && a[2].service==='digital'));
  }
  buttons[0].onclick();
  assert(reloaded);
  assert.deepEqual(campaignData(),{});
  const before=events().length;
  measure('generate_lead');
  assert.equal(events().length,before);
}
mock.timers.reset();
console.log('Campaign tests passed');



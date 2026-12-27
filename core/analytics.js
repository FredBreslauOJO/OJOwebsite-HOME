const key = 'ojo.consent.v2';
const attribution = 'ojo.campaign.v1';
const lifetime = 180 * 86400000;
const utms = ['utm_source','utm_medium','utm_campaign','utm_id','utm_content','utm_term'];
let emit, context;

export function campaignReference() {
  if (!emit || !context?.utm_campaign) return '';
  const values = ['landing_service','service','utm_source','utm_medium','utm_campaign','utm_content'];
  return '\n\nRef. ' + values.filter(k => context[k]).map(k => k + '=' + context[k]).join(' | ');
}

export function measure(name, fields = {}) {
  try { emit?.(name, fields); } catch { /* Tracking must never block contact. */ }
}

export function campaignLocation(path, url, ads = false) {
  const clean = new URL(url.origin);
  clean.pathname = path.startsWith('/work/') && !/^\/work\/[a-z0-9_-]+$/i.test(path) ? '/work' : path;
  for (const name of utms) {
    const value = url.searchParams.get(name);
    if (value && /^[\p{L}\d_ .+-]{1,100}$/u.test(value)) clean.searchParams.set(name, value);
  }
  if (ads) for (const name of ['gclid','gbraid','wbraid']) {
    const value = url.searchParams.get(name);
    if (/^[a-z0-9_-]{1,500}$/i.test(value || '')) clean.searchParams.set(name,value);
  }
  return clean.href;
}

function eraseCookies() {
  const parts = location.hostname.split('.');
  const domains = [''];
  for (let i = 0; i < parts.length - 1; i++) domains.push('; Domain=' + parts.slice(i).join('.'));
  for (const pair of document.cookie.split(';')) {
    const name = pair.trim().split('=')[0];
    if (/^(_ga(_[A-Za-z0-9]+)?|_gcl_\w+|_fb[pc])$/.test(name)) {
      for (const domain of domains) document.cookie = name + '=; Max-Age=0; Path=/' + domain;
    }
  }
}

function loadScript(src) {
  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  document.head.append(script);
}

function startPixel(pixel) {
  const fbq = window.fbq = function(...args) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  };
  window._fbq = fbq;
  fbq.queue = [];
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq('set','autoConfig',false,pixel);
  fbq('init',pixel);
  loadScript('https://connect.facebook.net/en_US/fbevents.js');
  return fbq;
}

export function startAnalytics(router, i18n) {
  const config = document.querySelector('meta[name="ojo-campaigns"]')?.content;
  if (!config) return;
  const [ga,aw,pixel,contactLabel,leadLabel] = config.split('|');
  const adsAvailable = !!(aw || pixel);
  const read = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved?.until > Date.now() && typeof saved.analytics === 'boolean' && typeof saved.ads === 'boolean') return saved;
    } catch {}
    return null;
  };
  let pref = read();
  let lastPath, previous, expiry, fbq;
  const banner = document.createElement('aside');
  banner.className = 'ojo-consent';
  banner.setAttribute('aria-label','Cookies');
  document.body.append(banner);
  const render = () => {
    const pt = i18n.lang === 'pt-BR';
    banner.innerHTML = `<strong>${pt ? 'Preferências de cookies' : 'Cookie preferences'}</strong>
      <p>${pt ? 'Com sua permissão, medimos visitas e resultados de campanhas. Recusar não limita o site.' : 'With your permission we measure visits and campaign results. Declining does not limit the site.'}
      <a href="/impressum" target="_blank" rel="noopener">${pt ? 'Privacidade' : 'Privacy'}</a></p>
      ${ga ? `<label><input type="checkbox" name="analytics"> ${pt ? 'Análise de tráfego' : 'Traffic analytics'} · Google Analytics</label>` : ''}
      ${adsAvailable ? `<label><input type="checkbox" name="ads"> ${pt ? 'Medição de anúncios' : 'Ad measurement'} · ${[aw && 'Google Ads',pixel && 'Meta'].filter(Boolean).join(' / ')}</label>` : ''}
      <div><button type="button">${pt ? 'Recusar tudo' : 'Decline all'}</button><button type="button">${pt ? 'Aceitar tudo' : 'Accept all'}</button></div>
      <button type="button">${pt ? 'Salvar seleção' : 'Save selection'}</button>`;
    const analytics = banner.querySelector('[name=analytics]');
    const ads = banner.querySelector('[name=ads]');
    if (analytics) analytics.checked = !!pref?.analytics;
    if (ads) ads.checked = !!pref?.ads;
    const [deny,accept,save] = banner.querySelectorAll('button');
    deny.onclick = () => choose(false,false);
    accept.onclick = () => choose(!!ga,adsAvailable);
    save.onclick = () => choose(!!analytics?.checked,!!ads?.checked);
  };
  const page = route => {
    if (!emit || lastPath === route.path) return;
    lastPath = route.path;
    const page_location = campaignLocation(route.path,new URL(location.href),pref.ads && !!aw);
    const params = new URL(page_location).searchParams;
    if (utms.some(k=>params.has(k))) context = Object.fromEntries(utms.filter(k=>params.has(k)).map(k=>[k,params.get(k)]));
    context.landing_service ||= route.params?.practice;
    if (route.params?.practice) context.service = route.params.practice;
    try { sessionStorage.setItem(attribution,JSON.stringify(context)); } catch {}
    measure('page_view',{page_referrer:previous,page_title:new URL(page_location).pathname});
    previous = page_location.split('?')[0];
  };
  function enable() {
    const analytics = pref.analytics && ga;
    const ads = pref.ads && aw;
    context = {};
    try {
      const saved = JSON.parse(sessionStorage.getItem(attribution));
      for (const k of [...utms,'landing_service','service']) {
        if (typeof saved?.[k] === 'string' && /^[\p{L}\d_ .+-]{1,100}$/u.test(saved[k])) context[k] = saved[k];
      }
    } catch {}
    try { previous = new URL(document.referrer).origin; } catch { previous = ''; }
    function tag() { window.dataLayer.push(arguments); }
    if (analytics || ads) {
      window.dataLayer ||= [];
      tag('consent','default',{analytics_storage:analytics?'granted':'denied',ad_storage:ads?'granted':'denied',
        ad_user_data:ads?'granted':'denied',ad_personalization:'denied'});
      tag('js',new Date());
      for (const id of [analytics,ads].filter(Boolean)) tag('config',id,{
        send_page_view:false, allow_google_signals:false, allow_ad_personalization_signals:false,
        cookie_expires:lifetime/1000, cookie_update:false, page_referrer:previous,
        page_location:campaignLocation(router.current.path,new URL(location.href),!!ads)
      });
      loadScript('https://www.googletagmanager.com/gtag/js?id=' + (analytics || ads));
    }
    if (pref.ads && pixel) fbq = startPixel(pixel);
    emit = (name,fields) => {
      const payload = {...context,...fields,language:i18n.lang};
      const page_location = campaignLocation(router.current.path,new URL(location.href),!!ads);
      if (analytics) tag('event',name,{...payload,send_to:ga,page_location});
      const label = name === 'generate_lead' ? leadLabel : name === 'contact_click' ? contactLabel : '';
      if (ads && label) tag('event','conversion',{...payload,send_to:aw+'/'+label,page_location});
      if (fbq) {
        const standard = {page_view:'PageView',contact_click:'Contact',generate_lead:'Lead'}[name];
        fbq(standard ? 'track' : 'trackCustom',standard || name,payload);
      }
    };
    page(router.current);
  }
  function sync() {
    clearTimeout(expiry);
    banner.hidden = !!pref;
    if (pref) expiry = setTimeout(() => {
      if (Date.now() >= pref.until) pref = null;
      sync();
    }, Math.min(86400000, Math.max(1,pref.until-Date.now())));
    if (emit && (!pref || active !== signature(pref))) {
      if (ga) window['ga-disable-' + ga] = true;
      if (aw) window['ga-disable-' + aw] = true;
      emit = null;
      fbq?.('consent','revoke');
      clearData();
      location.reload();
    } else if (!emit && (pref?.ads || pref?.analytics)) {
      active = signature(pref);
      enable();
    } else if (!emit) clearData();
  }
  function clearData() {
    try { eraseCookies(); } catch {}
    try { sessionStorage.removeItem(attribution); } catch {}
  }
  const signature = p => JSON.stringify([p.analytics,p.ads]);
  let active;
  function choose(analytics,ads) {
    pref = { analytics, ads, until:Date.now()+lifetime };
    try { localStorage.setItem(key,JSON.stringify(pref)); } catch {}
    sync();
  }
  render();
  sync();
  i18n.onChange(render);
  router.onChange(page);
  window.addEventListener('ojo:portfolio-route', () => page(router.current));
  window.addEventListener('storage',e => { if (!e.key || e.key === key) { pref = read(); sync(); } });
  document.addEventListener('click',e => {
    if (e.target.closest('[data-cookie-settings]')) {
      render();
      banner.hidden = false;
      banner.querySelector('button').focus();
    }
    if (e.target.closest('a[href^="mailto:"]')) measure('contact_click',{method:'email'});
  },true);
}

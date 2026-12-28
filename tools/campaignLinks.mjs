// node tools/campaignLinks.mjs cgi google sp piloto search animacao_3d pt
const [service,source,market,initiative,format,creative,lang='pt']=process.argv.slice(2);
const path=new Map([['digital','digital-products'],['branding','branding'],['cgi','cgi'],['experiential','experiential']]).get(service);
const medium=new Map([['google','cpc'],['instagram','paid_social'],['facebook','paid_social'],['linkedin','paid_social']]).get(source);
if(!path||!medium||!['pt','en'].includes(lang)||![market,initiative,format,creative].every(v=>v&&/^[a-z0-9_]+$/.test(v))){
  throw Error('Use serviço, origem, região, iniciativa, formato, criativo e idioma. Exemplo: cgi google sp piloto search animacao_3d pt');
}
const url=new URL((lang==='pt'?'/pt/':'/')+path,'https://www.ojo-studio.com');
url.search=new URLSearchParams({utm_source:source,utm_medium:medium,utm_campaign:[service,market,initiative,format].join('_'),utm_content:creative});
console.log(url.href);

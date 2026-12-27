'use strict';
(()=>{
 if(/CineMATE-TV|Android TV|SmartTV|GoogleTV|CineMATE-Mobile/i.test(navigator.userAgent)||!window.isSecureContext)return;
 try{if(!window.caches)return}catch{return}
 const name='cm-browse-v1',inflight=new Map();
 const sections=new Map([
  ['/api/catalog','movies'],['/api/series-index?v=2','series'],
  ['/collections-data.json','items'],['/cartoons-data.json','items'],
  ...['infantil','musica','documentales'].map(k=>['/api/collection-index?section='+k,'items'])
 ]);
 const nav=performance.getEntriesByType('navigation')[0];
 const external=!document.referrer||new URL(document.referrer).origin!==location.origin;
 // One validation per dataset used during this visit. A reload starts a new visit.
 const visitKey=name+'-visit';
 let visit;
 try{
  if(nav?.type==='reload'||(external&&nav?.type!=='back_forward')||/\/ingreso(?:\.html)?(?:[?#]|$)/.test(document.referrer))
   sessionStorage.removeItem(visitKey);
  visit=sessionStorage.getItem(visitKey)||String(Date.now());
  sessionStorage.setItem(visitKey,visit);
 }catch{}
 const checked=new Map();
 function recent(key){
  try{const saved=JSON.parse(sessionStorage.getItem(name+key));
   return saved?.visit===visit&&Date.now()<saved.until?saved.tag:null;
  }catch{return checked.get(key)}
 }
 function mark(key,tag,response){
  checked.set(key,tag);
  try{sessionStorage.setItem(name+key,JSON.stringify({visit,tag,
   until:Date.now()+(response.headers.get('X-CineMATE-Cache')==='STALE'?60000:6*3600000)}))}catch{}
 }
 async function load(key,options){
  let cache,hit,tag;
  try{
   cache=await caches.open(name);
   // The home feed already contains the three public collections.
   // Use it only if this visit has validated that exact snapshot.
   const combined='/collections-data.json';
   if(key.startsWith('/api/collection-index?section=')&&recent(combined)&&options.cache!=='reload'){
    const all=await cache.match(combined);
    if(all&&all.headers.get('X-CM-Content')===recent(combined)){
     const section=key.split('=')[1],data=await all.json();
     return Response.json({items:data.items.filter(row=>row.section===section)});
    }
   }
   hit=await cache.match(key);
   tag=hit?.headers.get('X-CM-Content');
   if(tag&&options.cache!=='reload'&&recent(key)===tag)return hit;
  }catch{}
  const headers=new Headers(options.headers);
  headers.set('X-CM-Check',tag||'new');
  let response;
  try{response=await fetch(key,{...options,headers,cache:'no-store'})}
  catch(error){if(hit&&options.cache!=='reload')return hit;throw error}
  if(hit&&response.status>=500&&options.cache!=='reload')return hit;
  const version=response.headers.get('X-CM-Content');
  if(response.status===204&&hit&&tag&&version===tag){mark(key,tag,response);return hit}
  if(!cache||response.status!==200||!version||!response.headers.get('Content-Type')?.includes('application/json'))return response;
  // A synthetic local response excludes cookies, private headers and request details.
  const body=await response.blob();
  let data;
  try{data=JSON.parse(await body.text())}catch{}
  if(!Array.isArray(data?.[sections.get(key)])){
   if(hit&&options.cache!=='reload')return hit;
   throw Error('Catálogo inválido');
  }
  const meta={'Content-Type':'application/json','X-CM-Content':version};
  const snapshot=response.headers.get('X-CineMATE-Catalog-Version');
  if(snapshot)meta['X-CineMATE-Catalog-Version']=snapshot;
  const local=new Response(body,{headers:meta});
  try{
   await cache.put(key,local.clone());mark(key,version,response);
   if(key==='/api/catalog'){
    localStorage.removeItem('cinemate-public-catalog-v4');
    caches.delete('cm-public-v4').catch(()=>{});
   }
  }catch{}
  return local;
 }
 function request(key,options={}){
  if(!sections.has(key))return fetch(key,options);
  if(!inflight.has(key))inflight.set(key,load(key,options).finally(()=>inflight.delete(key)));
  return inflight.get(key).then(r=>r.clone());
 }
 window.CineMATECache={request};
})();

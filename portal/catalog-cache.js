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
 // Only catalog pages opt in. Detail and playback routes keep their normal requests.
 const page=document.currentScript?.dataset.browse;
 const query=new URLSearchParams(location.search);
 const fast=!!page&&(matchMedia('(display-mode: standalone)').matches||navigator.standalone===true||matchMedia('(max-width: 840px)').matches)&&
  !['id','episodio','cmSala','continuar','buscar','play'].some(k=>query.has(k));
 const primed=new Map();
 // Hand an already decoded public feed to one reader. Concurrent readers
 // retain independent response bodies, including normal error handling.
 const decoded=new WeakMap();
 function readJSON(response){
  const pending=decoded.get(response);
  if(!pending)return response.json();
  decoded.delete(response);
  return pending
 }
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
  if(key==='/api/catalog')try{localStorage.setItem('cm-home-checked-v1',JSON.stringify({tag,time:Date.now()}))}catch{}
  if(fast&&key!=='/api/catalog')try{localStorage.setItem(name+'-stamp:'+key,JSON.stringify({tag,time:Date.now()}))}catch{}
  markVisitOnly(key,tag,response)
 }
 function markVisitOnly(key,tag,response){
  checked.set(key,tag);
  try{sessionStorage.setItem(name+key,JSON.stringify({visit,tag,
   until:Date.now()+(response.headers.get('X-CineMATE-Cache')==='STALE'?60000:6*3600000)}))}catch{}
 }
 async function load(key,options){
  let cache,hit,tag,start;
  if(key==='/api/catalog'&&window.cmHomeStart&&options.cache!=='reload'){
   const early=window.cmHomeStart;delete window.cmHomeStart;
   start=await early.catch(()=>null);
   if(start?.hit&&!start.network){
    const version=start.hit.headers.get('X-CM-Content');
    if(start.age<120000)markVisitOnly(key,version,start.hit);
    else{
     const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
     load(key,{cache:'reload',signal:controller.signal}).catch(()=>{}).finally(()=>clearTimeout(timer));
    }
    return start.hit
   }
  }
  try{
   if(start?.network){
    hit=start.hit;tag=hit?.headers.get('X-CM-Content');
   }else{
    const early=fast&&options.cache!=='reload'&&window.cmBrowseDisk?.get(key);
    if(early)window.cmBrowseDisk.delete(key);
    cache=await caches.open(name);
    if(fast&&options.cache!=='reload'){
     hit=early?await early:await cache.match(key);
     tag=hit?.headers.get('X-CM-Content');
     if(tag&&recent(key)===tag)return hit;
     if(tag){
      let stamp;
      try{stamp=JSON.parse(localStorage.getItem(key==='/api/catalog'?'cm-home-checked-v1':name+'-stamp:'+key))}catch{}
      const age=Date.now()-(stamp?.tag===tag?stamp.time:Number(hit.headers.get('X-CM-Saved-At')));
      // A saved public listing can paint immediately while its version is checked.
      if(age>=0&&Number.isFinite(age)){
       if(age<120000)markVisitOnly(key,tag,hit);
       else{
        const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
        load(key,{cache:'reload',signal:controller.signal}).catch(()=>{}).finally(()=>clearTimeout(timer))
       }
       return hit
      }
     }
    }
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
    if(!fast||options.cache==='reload'){
     hit=await cache.match(key);
     tag=hit?.headers.get('X-CM-Content');
     if(tag&&options.cache!=='reload'&&recent(key)===tag)return hit;
    }
   }
  }catch{}
  const headers=new Headers(options.headers);
  headers.set('X-CM-Check',tag||'new');
  let response;
  try{response=await (start?.network||fetch(key,{...options,headers,cache:'no-store'}))}
  catch(error){if(hit&&options.cache!=='reload')return hit;throw error}
  if(hit&&response.status>=500&&options.cache!=='reload')return hit;
  const version=response.headers.get('X-CM-Content');
  if(response.status===204&&hit&&tag&&version===tag){mark(key,tag,response);return hit}
  if(start?.network&&response.status===200&&version&&response.headers.get('Content-Type')?.includes('application/json')){
   // Share one decode between the first paint and validated storage.
   const copy=response.clone();
   const bytes=copy.blob();
   const parsed=bytes.then(body=>body.text()).then(raw=>JSON.parse(raw));
   decoded.set(response,parsed);
   (async()=>{
    const data=await parsed;
    const body=await bytes;
    await new Promise(resolve=>setTimeout(resolve,50));
    if(!Array.isArray(data?.movies)||!data.movies.length)return;
    const meta={'Content-Type':'application/json','X-CM-Content':version,'X-CM-Saved-At':String(Date.now())};
    const snapshot=copy.headers.get('X-CineMATE-Catalog-Version');
    if(snapshot)meta['X-CineMATE-Catalog-Version']=snapshot;
    await (await caches.open(name)).put(key,new Response(body,{headers:meta}));
    mark(key,version,copy);
    try{localStorage.removeItem('cinemate-public-catalog-v4');caches.delete('cm-public-v4').catch(()=>{})}catch{}
   })().catch(()=>{});
   return response
  }
  if(!cache||response.status!==200||!version||!response.headers.get('Content-Type')?.includes('application/json'))return response;
  // A synthetic local response excludes cookies, private headers and request details.
  const body=await response.blob();
  let data;
  try{data=JSON.parse(await body.text())}catch{}
  if(!Array.isArray(data?.[sections.get(key)])||(key==='/api/catalog'&&!data.movies.length)){
   if(hit&&options.cache!=='reload')return hit;
   throw Error('Catálogo inválido');
  }
  const meta={'Content-Type':'application/json','X-CM-Content':version,'X-CM-Saved-At':String(Date.now())};
  const snapshot=response.headers.get('X-CineMATE-Catalog-Version');
  if(snapshot)meta['X-CineMATE-Catalog-Version']=snapshot;
  const local=new Response(body,{headers:meta});
  if(fast)decoded.set(local,Promise.resolve(data));
  async function persist(){
   await cache.put(key,local.clone());mark(key,version,response);
   if(key==='/api/catalog'){
    localStorage.removeItem('cinemate-public-catalog-v4');
    caches.delete('cm-public-v4').catch(()=>{});
   }
  }
  const saving=persist().catch(()=>{});
  if(!fast||options.cache==='reload')await saving;
  return local;
 }
 function request(key,options={}){
  if(!sections.has(key))return fetch(key,options);
  if(!inflight.has(key)){
   const ready=options.cache!=='reload'&&primed.get(key);
   primed.delete(key);
   const task=ready||load(key,options);
   inflight.set(key,task.finally(()=>inflight.delete(key)))
  }
  return inflight.get(key).then(r=>{
   const copy=r.clone();
   if(decoded.has(r)){
    decoded.set(copy,decoded.get(r));
    decoded.delete(r)
   }
   return copy
  });
 }
 window.CineMATECache={request,readJSON};
 // Start only the data the page itself will request, while later scripts are loading.
 if(fast){
  const keys={
   index:window.cmHomeStart?['/api/catalog']:[],
   peliculas:['/api/catalog'],
   series:['/api/series-index?v=2','/collections-data.json','/cartoons-data.json'],
   infantil:['/api/collection-index?section=infantil','/cartoons-data.json'],
   documentales:['/api/collection-index?section=documentales'],
   musica:['/api/collection-index?section=musica']
  }[page]||[];
  for(const key of keys){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),key==='/api/catalog'?20000:key.includes('series-index')?5000:10000);
   const task=load(key,{signal:controller.signal}).then(response=>{
    if(response.ok&&!decoded.has(response)){
     const parsed=response.clone().json();
     parsed.catch(()=>{});
     decoded.set(response,parsed)
    }
    return response
   }).finally(()=>clearTimeout(timer));
   task.catch(()=>primed.delete(key));
   primed.set(key,task)
  }
  // Prepare the other tab only after the current shelf is usable.
  const net=navigator.connection;
  if((page==='peliculas'||page==='series')&&!net?.saveData&&!/^(slow-)?2g$/.test(net?.effectiveType)){
   const next=page==='series'?['/api/catalog']:['/api/series-index?v=2','/collections-data.json','/cartoons-data.json'];
   const warm=async()=>{
    if(document.hidden||document.body.inert||location.search||!document.querySelector('#grid .film'))return;
    const cache=await caches.open(name);
    for(const key of next){
     if(document.hidden||document.body.inert||inflight.has(key)||primed.has(key)||await cache.match(key))continue;
     if(inflight.has(key)||primed.has(key))continue;
     const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
     try{await request(key,{signal:controller.signal,priority:'low'})}catch{}finally{clearTimeout(timer)}
    }
   };
   window.addEventListener('load',()=>{
    const run=()=>warm().catch(()=>{});
    if(window.requestIdleCallback)window.requestIdleCallback(run,{timeout:1500});
    else setTimeout(run,250)
   },{once:true})
  }
  if(keys.length)setTimeout(()=>primed.clear(),30000)
 }
})();

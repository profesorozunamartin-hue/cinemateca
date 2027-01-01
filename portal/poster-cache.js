'use strict';
(()=>{
 if(!window.CineMATECache||!window.IntersectionObserver||!window.indexedDB||!AbortSignal.timeout)return;
 // Only public catalogue thumbnails. Keep video covers, playback and private art native.
 const mobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||matchMedia('(pointer:coarse)').matches;
 const rails=mobile&&document.currentScript?.hasAttribute('data-rail')&&
  !/CineMATE|Android TV|SmartTV|GoogleTV|WebView|; wv/i.test(navigator.userAgent);
 const saving=()=>!!navigator.connection?.saveData||/^(slow-)?2g$/.test(navigator.connection?.effectiveType);
 const MiB=1024*1024;
 let limit=(mobile?500:1024)*MiB;
 navigator.storage?.estimate?.().then(({quota,usage})=>{
  if(quota)limit=Math.min(limit,Math.max(0,(quota-usage)/3));
 }).catch(()=>{});
 let opening;
 function database(){
  if(!opening)opening=new Promise((resolve,reject)=>{
   const req=indexedDB.open('cm-public-posters',1);
   req.onupgradeneeded=()=>{
    const db=req.result;
    db.createObjectStore('pictures');
    db.createObjectStore('access').createIndex('time','time');
   };
   req.onsuccess=()=>resolve(req.result);
   req.onerror=req.onblocked=()=>reject(Error('storage'));
  });
  return opening;
 }
 function read(db,key){
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('pictures'),req=tx.objectStore('pictures').get(key);
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
 }
 function save(db,key,blob,hit){
  if(!limit||blob.size>2*MiB)return;
  const tx=db.transaction(['pictures','access'],'readwrite');
  const pictures=tx.objectStore('pictures'),access=tx.objectStore('access');
  const total=access.get('bytes'),prior=access.get(key);
  prior.onsuccess=()=>{
   if(hit&&!prior.result)return;
   const time=Date.now(),size=blob.size;
   if(hit&&time-prior.result.time<60000)return;
   if(!hit)pictures.put({blob,saved:time},key);
   access.put({size,time},key);
   let bytes=(total.result||0)+size-(prior.result?.size||0);
   if(bytes<=limit){access.put(bytes,'bytes');return}
   const cursor=access.index('time').openCursor();
   cursor.onsuccess=()=>{
    const row=cursor.result;
    if(!row||bytes<=limit*.9){access.put(bytes,'bytes');return}
    bytes-=row.value.size;pictures.delete(row.primaryKey);row.delete();row.continue();
   };
  };
 }
 const running=new Map(),unsupported=new Set();
 async function image(url,priority){
  const origin=new URL(url).origin;
  if(unsupported.has(origin))return null;
  const db=await Promise.race([database(),new Promise(resolve=>setTimeout(resolve,300,null))]);
  if(!db)return null;
  const cached=await read(db,url);
  if(cached&&Date.now()-cached.saved<7*86400000){
   try{save(db,url,cached.blob,true)}catch{}
   return cached.blob;
  }
  let res;
  try{res=await fetch(url,{credentials:'omit',mode:'cors',signal:AbortSignal.timeout(4500),priority})}
  catch{unsupported.add(origin);return null}
  if(!res.ok||!/^image\/(jpeg|webp|png|avif)/i.test(res.headers.get('Content-Type')||''))return null;
  const blob=await res.blob();
  if(!/private|no-store|no-cache/i.test(res.headers.get('Cache-Control')||''))save(db,url,blob,false);
  return blob;
 }
 const pending=new WeakMap(),queue=new Set(),visible=new Set();
 // The viewport observer tracks actual visibility independently of the
 // browser's clipping of the horizontal rail. Keep one speculative slot.
 const ahead=new Set(),byRail=new WeakMap(),objects=new WeakMap();
 let active=0,speculative=0,scheduled=0;
 function wake(){
  if(scheduled||document.hidden)return;
  scheduled=requestAnimationFrame(()=>{scheduled=0;pump()})
 }
 function forget(img){
  queue.delete(img);visible.delete(img);ahead.delete(img);
  observer.unobserve(img);viewport?.unobserve(img)
 }
 function nearby(img){
  const rail=img.closest('.shelf-rail');
  if(!rail)return false;
  const r=rail.getBoundingClientRect();
  return r.width&&r.bottom>0&&r.top<innerHeight
 }

 function pump(){
  while(!document.hidden&&(!rails||!document.body.inert)&&active<(mobile?3:5)){
   const urgent=visible.size>0;
   if(!urgent&&rails&&(speculative||saving()))break;
   const next=urgent?visible:ahead.size?ahead:queue;
   if(!next.size)break;
   const img=next.values().next().value;
   next.delete(img);
   if(rails&&!urgent&&next===ahead&&!nearby(img))continue;
   const url=pending.get(img);
   forget(img);
   if(!img.isConnected||!url||img.hasAttribute('src'))continue;
   pending.delete(img);active++;
   if(!urgent)speculative++;
   if(!running.has(url))running.set(url,image(url,rails&&urgent?'high':'low').catch(()=>null).finally(()=>running.delete(url)));
   running.get(url).then(blob=>{
    if(img.hasAttribute('src'))return;
    if(!img.isConnected){pending.set(img,url);observer.observe(img);viewport?.observe(img);return}
    if(!blob){
     if(rails){img.fetchPriority=urgent?'high':'low';if(urgent)img.loading='eager'}
     img.src=url;return
    }
    // Concurrent copies of the same card share a single temporary URL.
    let ref=objects.get(blob);
    if(!ref){ref={url:URL.createObjectURL(blob),users:0};objects.set(blob,ref)}
    ref.users++;
    const release=()=>{
     if(!--ref.users){URL.revokeObjectURL(ref.url);objects.delete(blob)}
     img.removeEventListener('load',release);img.removeEventListener('error',release);
    };
    img.addEventListener('load',release);img.addEventListener('error',release);
    img.loading='eager';img.src=ref.url;
   }).finally(()=>{active--;if(!urgent)speculative--;pump()});
  }
 }
 const viewport=rails?new IntersectionObserver(entries=>{
  for(const e of entries){
   const img=e.target;
   if(!pending.has(img))continue;
   if(e.isIntersecting&&e.intersectionRect.width&&e.intersectionRect.height){
    queue.delete(img);visible.add(img);
   }else visible.delete(img)
  }
  pump()
 },{threshold:[0,0.001]}):null;
 const observer=new IntersectionObserver(entries=>{
  for(const e of entries){
   if(rails){
    if(!e.isIntersecting||saving()||visible.has(e.target))queue.delete(e.target);
    else if(pending.has(e.target))queue.add(e.target);
    continue
   }
   if(!e.isIntersecting){queue.delete(e.target);visible.delete(e.target);continue}
   if(e.boundingClientRect.top<innerHeight&&e.boundingClientRect.bottom>0&&
      e.boundingClientRect.left<innerWidth&&e.boundingClientRect.right>0){
    queue.delete(e.target);visible.add(e.target);
   }else queue.add(e.target);
  }
  if(rails)wake();else pump();
 },{rootMargin:rails?'220px 0px':'600px 360px'});
 if(rails){
  window.addEventListener('cinemate:catalog-resume',wake);
  window.CineMATEPosterWindow=(rail,first,last)=>{
   const old=byRail.get(rail);
   if(old)for(const img of old)ahead.delete(img);
   if(saving()||document.body.inert||!window.CineMATEMobileCatalog)return;
   const selected=[];
   const add=i=>{
    const img=rail.children[i]?.querySelector('.poster img');
    if(img&&pending.has(img)){selected.push(img);ahead.add(img)}
   };
   // Clip-aware: the observer cannot see cards beyond overflow-x.
   add(last);
   if(!window.CineMATEMobileCatalog.light)add(last+1);
   add(first-1);
   byRail.set(rail,selected);
   wake()
  };
 }
 document.addEventListener('visibilitychange',pump);
 window.CineMATEPoster=(img,url)=>{
  if(img.loading!=='lazy'||!img.closest('.poster')||
     !/^https:\/\/(?:image\.tmdb\.org\/t\/p\/|i\.ytimg\.com\/vi\/)/.test(url))return false;
  pending.set(img,url);observer.observe(img);viewport?.observe(img);return true;
 };
})();

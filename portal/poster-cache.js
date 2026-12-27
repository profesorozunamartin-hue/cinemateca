'use strict';
(()=>{
 if(!window.CineMATECache||!window.IntersectionObserver||!window.indexedDB||!AbortSignal.timeout)return;
 // Only public catalogue thumbnails. Keep video covers, playback and private art native.
 const mobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||matchMedia('(pointer:coarse)').matches;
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
 async function image(url){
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
  try{res=await fetch(url,{credentials:'omit',mode:'cors',signal:AbortSignal.timeout(4500),priority:'low'})}
  catch{unsupported.add(origin);return null}
  if(!res.ok||!/^image\/(jpeg|webp|png|avif)/i.test(res.headers.get('Content-Type')||''))return null;
  const blob=await res.blob();
  if(!/private|no-store|no-cache/i.test(res.headers.get('Cache-Control')||''))save(db,url,blob,false);
  return blob;
 }
 const pending=new WeakMap(),queue=new Set(),visible=new Set();
 let active=0;
 function pump(){
  while(!document.hidden&&(visible.size||queue.size)&&active<(mobile?3:5)){
   const img=(visible.size?visible:queue).values().next().value;
   queue.delete(img);visible.delete(img);
   const url=pending.get(img);
   if(!img.isConnected||!url||img.hasAttribute('src')){observer.unobserve(img);continue}
   observer.unobserve(img);pending.delete(img);active++;
   if(!running.has(url))running.set(url,image(url).catch(()=>null).finally(()=>running.delete(url)));
   running.get(url).then(blob=>{
    if(img.hasAttribute('src'))return;
    if(!img.isConnected){pending.set(img,url);observer.observe(img);return}
    if(!blob){img.src=url;return}
    const local=URL.createObjectURL(blob);
    const release=()=>{
     URL.revokeObjectURL(local);
     img.removeEventListener('load',release);img.removeEventListener('error',release);
    };
    img.addEventListener('load',release);img.addEventListener('error',release);
    img.loading='eager';img.src=local;
   }).finally(()=>{active--;pump()});
  }
 }
 const observer=new IntersectionObserver(entries=>{
  for(const e of entries){
   if(!e.isIntersecting){queue.delete(e.target);visible.delete(e.target);continue}
   if(e.boundingClientRect.top<innerHeight&&e.boundingClientRect.bottom>0&&
      e.boundingClientRect.left<innerWidth&&e.boundingClientRect.right>0){
    queue.delete(e.target);visible.add(e.target);
   }else queue.add(e.target);
  }
  pump();
 },{rootMargin:'600px 360px'});
 document.addEventListener('visibilitychange',pump);
 window.CineMATEPoster=(img,url)=>{
  if(img.loading!=='lazy'||!img.closest('.poster')||
     !/^https:\/\/(?:image\.tmdb\.org\/t\/p\/|i\.ytimg\.com\/vi\/)/.test(url))return false;
  pending.set(img,url);observer.observe(img);return true;
 };
})();

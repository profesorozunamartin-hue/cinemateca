'use strict';
(()=>{
const MB=1024*1024, MAX=512*MB, RESERVE=128*MB;
const enabled=/CineMATE-Mobile\//.test(navigator.userAgent)&&typeof indexedDB!=='undefined';
let opening;
function open(){
 if(!enabled)return Promise.resolve(null);
 if(opening)return opening;
 opening=new Promise(resolve=>{
  let done=false;
  const finish=db=>{if(done){db?.close();return}done=true;clearTimeout(timer);resolve(db)};
  const timer=setTimeout(()=>finish(null),2000);
  try{
   const r=indexedDB.open('cinemate-game-downloads-v1',1);
   r.onupgradeneeded=()=>{const db=r.result;db.createObjectStore('files');db.createObjectStore('metadata',{keyPath:'key'})};
   r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>{db.close();opening=null};finish(db)};
   r.onerror=r.onblocked=()=>finish(null);
  }catch(_){finish(null)}
 });
 return opening;
}
function keyOf(url){
 try{const u=new URL(url,location.origin);if(u.origin!==location.origin||u.pathname!=='/api/retro'||!u.searchParams.get('rom'))return null;return u.pathname+'?rom='+encodeURIComponent(u.searchParams.get('rom'))}catch{return null}
}
function request(r){return new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function complete(t){return new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onabort=t.onerror=()=>reject(t.error||Error('Storage unavailable'))})}
async function list(){
 try{const db=await open();if(!db)return [];return await request(db.transaction('metadata').objectStore('metadata').getAll())}catch{return []}
}
async function remove(key){
 try{const db=await open();if(!db)return false;const t=db.transaction(['files','metadata'],'readwrite'),end=complete(t);t.objectStore('files').delete(key);t.objectStore('metadata').delete(key);await end;return true}catch{return false}
}
async function read(url){
 const key=keyOf(url);if(!key)return null;
 try{
  const db=await open();if(!db)return null;
  const t=db.transaction(['files','metadata'],'readwrite'),end=complete(t),meta=t.objectStore('metadata');
  const [blob,m]=await Promise.all([request(t.objectStore('files').get(key)),request(meta.get(key))]);
  if(blob instanceof Blob&&blob.size>0&&m?.size===blob.size){meta.put({...m,usedAt:Date.now()});await end;return blob}
  meta.delete(key);t.objectStore('files').delete(key);await end;return null;
 }catch{return null}
}
// Evict least recently played ROMs only. Game saves and the library are separate.
function evictionPlan(rows,key,size,limit){
 if(size>limit)return null;
 let total=rows.reduce((n,r)=>n+(r.key===key?0:r.size),size);
 const evict=[];
 for(const row of rows.filter(r=>r.key!==key).sort((a,b)=>a.usedAt-b.usedAt)){
  if(total<=limit)break;total-=row.size;evict.push(row.key);
 }
 return total<=limit?evict:null;
}
async function put(url,blob,title){
 const key=keyOf(url);if(!key||!(blob instanceof Blob)||!blob.size||blob.size>MAX)return false;
 try{
  const db=await open();if(!db)return false;
  let quota=Infinity,free=Infinity;
  try{const e=await navigator.storage?.estimate();if(Number.isFinite(e?.quota)&&e.quota>0){quota=e.quota;free=Math.max(0,quota-(e.usage||0))}}catch{}
  const t=db.transaction(['files','metadata'],'readwrite'),end=complete(t),meta=t.objectStore('metadata'),files=t.objectStore('files');
  const rows=await request(meta.getAll());
  const total=rows.reduce((n,r)=>n+r.size,0);
  const limit=Math.min(MAX,Math.floor(quota*.1),Math.max(0,free-RESERVE+total));
  const evict=evictionPlan(rows,key,blob.size,limit);
  if(!evict){await end;return false}
  for(const old of evict){files.delete(old);meta.delete(old)}
  files.put(blob,key);meta.put({key,title:String(title||'Juego'),size:blob.size,usedAt:Date.now()});
  await end;return true;
 }catch{return false}
}
window.CineMATEGameDownloads={enabled,read,put,list,remove};
})();
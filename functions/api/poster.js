import {burst} from '../_traffic.js';
import {correctionPoster} from '../_catalog-corrections.js';
const ENDPOINT='https://script.google.com/macros/s/AKfycbye3RClZwkkR3k7QL3CU2Ivhhn_DGhixQmlWnVYExT2BSjaO_3UVVOEtOWdS0VPEkQ/exec';
export async function onRequestGet(context){
 const {request}=context;
 const id=new URL(request.url).searchParams.get('id')||'';
 const missing=()=>new Response('Imagen no disponible',{status:404,headers:{'Cache-Control':'no-store'}});
 if(!/^[\w-]{10,120}$/.test(id))return missing();
 const key=new Request(new URL('/api/poster?id='+encodeURIComponent(id),request.url).href,{method:'GET'});
 let cache;
 try{cache=caches.default;const hit=await cache.match(key);if(hit)return hit}catch{}
 try{
 if(id.startsWith('cm-')){
  const bytes=await correctionPoster(context.env,id);if(!bytes)return missing();
  const response=new Response(bytes,{headers:{'Content-Type':'image/jpeg','Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff'}});
  if(cache)context.waitUntil(cache.put(key,response.clone()).catch(()=>{}));return response;
 }
 const blocked=burst(request,'poster',600);if(blocked)return blocked;
 const url=new URL(ENDPOINT);url.searchParams.set('poster',id);
 const r=await fetch(url,{redirect:'follow',headers:{Accept:'application/json'}});if(!r.ok)return missing();
 const j=await r.json();if(!j.ok||j.mime!=='image/jpeg'||typeof j.data!=='string'||j.data.length>1300000)return missing();
 const bytes=Uint8Array.from(atob(j.data),c=>c.charCodeAt(0));
 if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)return missing();
 const response=new Response(bytes,{headers:{'Content-Type':'image/jpeg','Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff'}});
 if(cache)context.waitUntil(cache.put(key,response.clone()).catch(()=>{}));
 return response;
 }catch{return missing()}
}

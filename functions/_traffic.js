// Approximate local protection, not a global quota. Never cache requests or credentials.
const recent=new Map();
function keep(key,row){
 if(!recent.has(key)&&recent.size>=4096)recent.delete(recent.keys().next().value);
 recent.set(key,row);
}
function limited(seconds){
 return Response.json({ok:false,error:'Demasiados intentos. Volvé a intentar en un minuto.'},{
  status:429,headers:{'Retry-After':String(seconds),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
 });
}
// Only for expensive public operations. Hits and media never enter this counter.
export function burst(request,group,max){
 const ip=request.headers.get('CF-Connecting-IP');
 if(!ip)return null;
 const key=group+':'+ip,now=Date.now();
 let row=recent.get(key);
 if(!row||row.until<=now){row={n:0,until:now+60000};keep(key,row)}
 return ++row.n>max?limited(Math.ceil((row.until-now)/1000)):null;
}
export async function guard(request,group,run){
 const ip=request.headers.get('CF-Connecting-IP');
 if(!ip)return run();
 const origin=new URL(request.url).origin;
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(group+':'+ip));
 const key=origin+'/__failure/'+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
 let cache,remote;
 try{
  cache=await caches.open('cm-failures-v1');
  const hit=await cache.match(key);
  if(hit)remote=await hit.json();
 }catch{/* Keep the local counter if the cache is unavailable. */}
 const current=()=>{
  const local=recent.get(key),now=Date.now();
  return [local,remote].filter(x=>x?.until>now).sort((a,b)=>b.n-a.n)[0];
 };
 const row=current();
 if(row&&row.n>=(group==='shared'?30:12))return limited(Math.max(1,Math.ceil((row.until-Date.now())/1000)));
 const response=await run();
 let failed=response.status===401||response.status===403;
 if(response.status===400&&group==='admin'){
  try{failed=/clave incorrecta/i.test((await response.clone().json()).error||'')}catch{}
 }
 if(failed){
  const last=current(),now=Date.now();
  const next={n:(last?.n||0)+1,until:last?.until||now+60000};
  keep(key,next);
  if(cache)try{
   const ttl=Math.max(1,Math.ceil((next.until-now)/1000));
   await cache.put(key,Response.json(next,{headers:{'Cache-Control':'public, max-age='+ttl}}));
  }catch{/* Do not change the authentication result. */}
 }
 return response;
}

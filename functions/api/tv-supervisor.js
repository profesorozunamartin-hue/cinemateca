import {inspectChannel} from '../_data/tv-supervisor.js';
export async function onRequestGet({request,env,waitUntil}){
 const u=new URL(request.url),id=u.searchParams.get('id')||'';
 const headers={'Cache-Control':'public, max-age=90','X-Content-Type-Options':'nosniff'};
 if(!/^[a-z0-9-]{1,80}$/.test(id)||id==='magic-kids')return Response.json({status:'unknown'},{status:404});
 const key=new Request(u.origin+'/api/tv-supervisor?id='+encodeURIComponent(id));
 let cache;try{cache=caches.default;const hit=await cache.match(key);if(hit)return hit}catch{}
 try{
  const cat=await env.ASSETS.fetch(new Request(u.origin+'/tv-channels.json'));
  if(!cat.ok)throw Error('Catalog unavailable');
  const c=(await cat.json()).channels.find(x=>x.id===id);
  if(!c)return Response.json({status:'unknown'},{status:404});
  let result=await inspectChannel(c);
  // A current periodic snapshot can provide a scheduled start when the live endpoint is temporarily blocked.
  if(result.status==='unknown'){
   try{
    const response=await env.ASSETS.fetch(new Request(u.origin+'/tv-supervisor.json'));
    const row=(await response.json()).channels?.[id],age=Date.now()-Date.parse(row?.checkedAt||'');
    if(age>=0&&age<45*60000&&((row?.status==='upcoming'&&Date.parse(row.nextAt)>Date.now())||(row?.status==='live_metadata'&&age<15*60000&&c.channel&&row.channelId===c.channel)))result=row;
   }catch{}
  }
  const response=Response.json(result,{headers});
  if(cache){try{waitUntil(cache.put(key,response.clone()))}catch{}}
  return response;
 }catch{return Response.json({status:'unknown'},{headers})}
}

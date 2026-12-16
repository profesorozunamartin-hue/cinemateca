const sections=new Set(['infantil','documentales','musica']);
export function scopedCollections(data,section,id){
 if(!Array.isArray(data?.items)||!sections.has(section))throw Error('Invalid collection');
 return {items:data.items.filter(s=>s.section===section||(section==='documentales'&&id&&s.section==='musica'&&s.slug===id))};
}
export async function onRequestGet({request,env}){
 const q=new URL(request.url).searchParams,section=q.get('section'),id=q.get('id')||'';
 if(!sections.has(section)||id&&!/^[a-z0-9-]{1,150}$/.test(id))return new Response('{}',{status:400});
 try{
  const r=await env.ASSETS.fetch(new Request(new URL('/collections-data.json',request.url)));
  if(!r.ok)throw Error('Unavailable');
  return new Response(JSON.stringify(scopedCollections(await r.json(),section,id)),{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=60','X-Content-Type-Options':'nosniff'}});
 }catch{return new Response('{}',{status:502,headers:{'Cache-Control':'no-store'}})}
}
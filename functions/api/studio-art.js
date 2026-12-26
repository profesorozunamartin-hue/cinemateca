export async function onRequestGet({request,env}){
 const id=new URL(request.url).searchParams.get('id');
 if(!/^[a-f0-9-]{36}$/.test(id||''))return new Response(null,{status:404});
 const obj=await env.RETRO_BUCKET?.get('private/cinemate/studio/art/'+id);
 return obj?new Response(obj.body,{headers:{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'private,max-age=86400'}}):new Response(null,{status:404});
}

const file = 'prueba.mp4';
const digest = 'd0ec78d66613071b9b6d2937e218cd32c0fd53755f0dc77134a14ed9645222b6';
export async function onRequest({request,env}) {
  const headers = new Headers({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','X-Robots-Tag':'noindex, nofollow'});
  const reply = (status,body=null)=>new Response(body,{status,headers});
  if(!['GET','HEAD'].includes(request.method))return reply(405);
  const key = new URL(request.url).searchParams.get('k') || '';
  if(!/^[a-f0-9]{36}$/.test(key))return reply(403);
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
  if(Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')!==digest)return reply(403);
  const bucket=env.RETRO_BUCKET;
  if(!bucket)return reply(503);
  const meta=await bucket.head(file);
  if(!meta)return reply(404);
  const size=meta.size;
  headers.set('Accept-Ranges','bytes');
  headers.set('ETag',meta.httpEtag);
  headers.set('Content-Type','video/mp4');
  if(!size)return reply(422);
  const range=request.method==='GET' && request.headers.get('Range');
  let offset=0,end=size-1;
  if(range){
    const match=/^bytes=(\d*)-(\d*)$/i.exec(range);
    headers.set('Content-Range','bytes */'+size);
    if(!match||(!match[1]&&!match[2]))return reply(416);
    if(!match[1])offset=Math.max(0,size-Number(match[2]));
    else{
      offset=Number(match[1]);
      if(match[2])end=Math.min(end,Number(match[2]));
    }
    if(offset>end)return reply(416);
    headers.set('Content-Range','bytes '+offset+'-'+end+'/'+size);
  }
  const length=end-offset+1;
  if(request.method==='HEAD'){
    headers.set('Content-Length',String(size));
    return reply(200);
  }
  const obj=await bucket.get(file,{range:{offset,length},onlyIf:{etagMatches:meta.etag}});
  if(!obj?.body)return reply(412);
  headers.set('Content-Length',String(length));
  return reply(range?206:200,obj.body);
}

const key='MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEhGg75uJkAgJL8kG5uTslyzQ0f6LtoLfB5gGhXnKCilZOj0id/53oV3JQLb4dBSwPv7aWSKLPVRibW/ftPIwKxQ==';
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const fail=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});
export async function onRequestPost({request}){
 if(request.headers.get('Origin')!==new URL(request.url).origin || request.headers.get('Content-Type')!=='application/json')return fail(403);
 try{
 const [id,sig,attempt,format,size]=await request.json();
 if(!/^[A-Za-z0-9_-]{15,120}$/.test(id)||sig.length!==88)return fail(400);
 const pub=await crypto.subtle.importKey('spki',bytes(key),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
 if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pub,bytes(sig),new TextEncoder().encode(id)))return fail(403);
 if(attempt==='page-part'){
  if(!Number.isSafeInteger(format)||!Number.isSafeInteger(size)||format<0||size<=format||size-format>1048576)return fail(400);
  const part=await fetch('https://drive.usercontent.google.com/download?id='+id+'&export=download&confirm=t',{headers:{Range:'bytes='+format+'-'+(size-1)},signal:AbortSignal.timeout(10000)});
  if(part.status!==206||!(part.headers.get('content-range')||'').startsWith('bytes '+format+'-'+(size-1)+'/')){await part.body?.cancel();return fail(424)}
  return new Response(part.body,{headers:{'Content-Type':'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
 }
 if(attempt==='cover')return await coverResponse(id,request.url,format,size);
 const res=await fetch(attempt===1?'https://drive.google.com/uc?export=download&confirm=t&id='+id:'https://drive.usercontent.google.com/download?id='+id+'&export=download&confirm=t',{redirect:'follow'});
 if(!res.ok||/text\/html/i.test(res.headers.get('Content-Type')||'')&&!res.headers.has('Content-Disposition'))return fail(424);
 return new Response(res.body,{headers:{'Content-Type':'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}});
 }catch{return fail(502)}
}
async function coverResponse(id,source,format,size){
 const k=new Request('https://'+new URL(source).host+'/__reader/thumb-v3/'+id);
 const cache=caches.default, hit=await cache.match(k);
 if(hit)return hit;
 for(const url of ['https://drive.google.com/thumbnail?id='+id+'&sz=w480','https://lh3.googleusercontent.com/d/'+id+'=w480']){
  try{
   const r=await fetch(url,{redirect:'follow',signal:AbortSignal.timeout(7000)});
   const mime=r.headers.get('Content-Type')?.split(';')[0];
   if(!r.ok||!/^image\/(jpeg|jpg|png|webp|avif)$/i.test(mime)||Number(r.headers.get('Content-Length'))>2000000)continue;
   const raw=await r.arrayBuffer();if(raw.byteLength<1000||raw.byteLength>2000000)continue;
   const image=new Response(raw,{headers:{'Content-Type':mime,'Cache-Control':'public,max-age=604800','X-Content-Type-Options':'nosniff'}});
   await cache.put(k,image.clone()).catch(()=>{});return image
  }catch{}
 }
 if(['epub','zip','cbz'].includes(format)&&Number.isSafeInteger(size)){
  try{const image=await zipCover(id,size);if(image){await cache.put(k,image.clone()).catch(()=>{});return image}}catch{}
 }
 return fail(404)
}
// Read only ZIP metadata and the selected cover image, never the entire archive.
async function zipCover(id,size){
 if(size<32||size>4294967295)return null;
 async function range(a,b){
  if(a<0||b<a||b>=size||b-a>1572864)throw Error();
  const response=await fetch('https://drive.usercontent.google.com/download?id='+id+'&export=download&confirm=t',{headers:{Range:'bytes='+a+'-'+b},signal:AbortSignal.timeout(5000)});
  if(response.status!==206||response.headers.get('Content-Range')!=='bytes '+a+'-'+b+'/'+size){await response.body?.cancel();throw Error()}
  return new Uint8Array(await response.arrayBuffer())
 }
 const end=await range(Math.max(0,size-65557),size-1),v=new DataView(end.buffer);
 let p=end.length-22;
 while(p>=0&&v.getUint32(p,true)!==0x06054b50)p--;
 if(p<0)return null;
 const start=v.getUint32(p+16,true),len=v.getUint32(p+12,true);
 if(!len||len>524288)return null;
 const entries=start>=size-end.length?end.slice(start-size+end.length,start-size+end.length+len):await range(start,start+len-1);
 const d=new DataView(entries.buffer,entries.byteOffset,entries.length),list=[];
 for(let i=0;i+46<=entries.length&&d.getUint32(i,true)===0x02014b50;){
  const n=d.getUint16(i+28,true),path=new TextDecoder().decode(entries.subarray(i+46,i+46+n)),size=d.getUint32(i+24,true),packed=d.getUint32(i+20,true);
  if(!/(__MACOSX|thumbs\.db)/i.test(path)&&/\.(png|jpe?g|webp)$/i.test(path)&&size>=3500&&size<=2400000&&packed<=1572864&&!(d.getUint16(i+8,true)&1))list.push({path,size,packed,method:d.getUint16(i+10,true),at:d.getUint32(i+42,true)});
  i+=46+n+d.getUint16(i+30,true)+d.getUint16(i+32,true)
 }
 const score=x=>/(cover|portada|front)/i.test(x.path)?0:1;
 list.sort((a,b)=>score(a)-score(b)||a.path.localeCompare(b.path,'en',{numeric:true}));
 if(!list.length)return null;
 const f=list[0],header=await range(f.at,f.at+29),h=new DataView(header.buffer);
 if(h.getUint32(0,true)!==0x04034b50||![0,8].includes(f.method))return null;
 const a=f.at+30+h.getUint16(26,true)+h.getUint16(28,true);
 let data=await range(a,a+f.packed-1);
 if(f.method===8){
  const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')),reader=stream.getReader();
  data=new Uint8Array(f.size);let pos=0;
  while(true){const {done,value}=await reader.read();if(done)break;if(pos+value.length>f.size){await reader.cancel();return null}data.set(value,pos);pos+=value.length}
  if(pos!==f.size)return null
 }
 const mime=data[0]===255&&data[1]===216?'image/jpeg':data[0]===137&&data[1]===80?'image/png':data[0]===82&&data[8]===87?'image/webp':'';
 return mime?new Response(data,{headers:{'Content-Type':mime,'Cache-Control':'public,max-age=604800','X-Content-Type-Options':'nosniff'}}):null
}

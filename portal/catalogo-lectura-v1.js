(()=>{
 const unpack=bytes=>new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
 const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 let key,items,search;
 const packs=new Map();
 async function read(name){
  const url='/lecturas/ampliada/'+name+'.bin?v=34752a';
  const response=await fetch(url,{cache:'force-cache'});
  if(!response.ok)throw Error('Biblioteca');
  const b=new Uint8Array(await response.arrayBuffer());
  key??=crypto.subtle.importKey('raw',decode('e0LSgLWhj6xknN5Y1fulunMr+gRg9wUh/aqY9iD0b0o='),'AES-GCM',false,['decrypt']);
  return unpack(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(0,12),additionalData:new TextEncoder().encode(name)},await key,b.subarray(12)))
 }
 const catalog=()=>items??=read('colecciones').catch(e=>{items=null;throw e});
 async function lookup(){
  const r=await fetch('/lectores-34752.txt',{cache:'force-cache'});
  if(!r.ok)throw Error();
  const [dirs,rows]=await unpack(decode(await r.text()));
  const entries=[['El Sepulto','Martín Ozuna · Novela','book'],['El Sepulto','Martín Ozuna · Cómic','comic']];
  for(let i=0;i<rows.length;i++){
   const [d,name]=rows[i],[type,dir]=dirs[d];
   entries.push([name,type+' · '+dir,i])
  }
  try{
   const r=await fetch('/api/studio-books',{signal:AbortSignal.timeout(3500)});
   if(r.ok)for(const book of await r.json()){
    if(book.createdByPanel&&book.bookURL?.startsWith('/api/studio-pdf?id=')){
     entries.push([book.title,book.genre+' · '+book.publisher,'lib-'+book.id])
    }
   }
  }catch{}
  return entries
 }
 async function art(img,i){
  if(typeof i==='string'&&/^lib-cmx-[a-f0-9-]{36}$/.test(i)){img.src='/api/studio-art?id='+i.slice(8);return}
  if(typeof i==='string'){img.src=i==='book'?'/lecturas/tapa.webp':'/lecturas/pagina-01.webp';return}
  const f=(await catalog()).items[i];if(!img.isConnected||!f)return;
  const group=f[7];
  if(group){
   if(!packs.has(group))packs.set(group,read(group).catch(()=>null));
   const data=(await packs.get(group))?.[f[2]];
   if(data){img.src='data:image/webp;base64,'+data;return}
  }
  if(!f[5]||!img.isConnected)return;
  const r=await fetch('/api/lecturas',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify([f[2],f[5],'cover',f[1].split('.').pop().toLowerCase(),f[3]]),signal:AbortSignal.timeout(15000)});
  if(r.ok&&r.headers.get('content-type')?.startsWith('image/')&&img.isConnected){
   const url=URL.createObjectURL(await r.blob());
   img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url
  }
 }
 window.cmReading={catalog,lookup:()=>search??=lookup().catch(e=>{search=null;throw e}),art};
})();

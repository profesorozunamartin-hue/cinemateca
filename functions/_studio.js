import {appendSportsChannels} from './_data/tv-argentina-extra.js';

// Editorial changes stay separate from shipped catalogs. Keep an independent
// revision per section and never send private drafts to public consumers.
const base='private/cinemate/studio/';
const kinds=['series','infantil','documentales','musica','tv','juegos','biblioteca','peliculas','categorias','descargas'];
const groups={'series-data.json':['series','series'],'tv-channels.json':['channels','tv'],'collections-data.json':['items','infantil','documentales','musica'],'cartoons-data.json':['items','infantil'],'retro-catalog-backup.json':['games','juegos']};
function fail(message,status=400){throw Object.assign(Error(message),{status})}
const path=k=>base+k+'.json';
const key=r=>String(r.slug||r.id);
const validKey=k=>typeof k==='string'&&/^[a-zA-Z0-9_.-]{1,160}$/.test(k)&&!['__proto__','prototype','constructor'].includes(k);
function str(v,n=180){
 if(typeof v!=='string'||v.length>n||/[\x00-\x08\x0b\x0c\x0e-\x1f<>]/.test(v))fail('Revisá la longitud y los caracteres de la ficha.');
 return v.trim();
}
function link(v){
 const raw=str(v,2000);
 if(!raw||/^\/api\/studio-art\?id=[a-f0-9-]{36}$/.test(raw))return raw;
 let u;try{u=new URL(raw)}catch{fail('Usá una dirección HTTPS válida.')}
 if(u.protocol!=='https:'||u.username||u.password||u.port||!u.hostname.includes('.')||/^[\d.]+$/.test(u.hostname)||u.hostname.endsWith('.local'))fail('Enlace no permitido.');
 return u.href;
}
async function read(env,k){
 const obj=await env.RETRO_BUCKET?.get(path(k));
 return {db:obj?await obj.json():{revision:'0',rows:[]},obj};
}
export async function live(env,k){
 try{return (await read(env,k)).db.rows.filter(x=>x.live).map(({id,live})=>({id,...live}))}catch{return []}
}
export function mergeRows(rows,edits,k,add=true){
 if(!edits.length)return rows;
 const map=new Map(edits.map(r=>[r.id,r]));
 const merged=rows.map(r=>{
  if(r.section&&r.section!==k)return r;
  const id=key(r),e=map.get(id);if(!e)return r;
  map.delete(id);
  const {id:ignored,...patch}=e;
  if(k==='peliculas'&&patch.cast&&Array.isArray(r.cast))patch.cast=patch.cast.map(name=>r.cast.find(a=>a?.name===name)||name);
  return {...r,...patch};
 });
 if(!add)return merged;
 const fresh=[...map.values()].filter(r=>r.createdByPanel).map(r=>k==='tv'||k==='juegos'?r:{...r,slug:r.id});
 return [...fresh,...merged];
}
export async function decorate(env,file,data){
 if(file==='tv-channels.json'&&Array.isArray(data?.channels))data.channels=appendSportsChannels(data.channels);
 const def=groups[file];if(!def||!env?.RETRO_BUCKET)return data;
 const [field,...sections]=def;
 if(!Array.isArray(data[field]))return data;
 const edits=await Promise.all(sections.map(k=>live(env,k)));
 for(let i=0;i<sections.length;i++)data[field]=mergeRows(data[field],edits[i],sections[i],file!=='cartoons-data.json');
 return data;
}
export async function tvTemplate(env,html){
 const rows=await live(env,'tv');
 return html.replace(/(<script\s+id="tvCatalog"\s+type="application\/json">)([\s\S]*?)(<\/script>)/i,(_,open,data,close)=>open+JSON.stringify(mergeRows(appendSportsChannels(JSON.parse(data)),rows,'tv')).replaceAll('<','\\u003c')+close);
}
async function source(env,request,file){
 const r=await env.ASSETS.fetch(new Request(new URL('/'+file,request.url)));
 if(!r.ok)fail('No se pudo cargar el catálogo original.',503);
 return r;
}
async function originals(env,request,k){
 if(k==='biblioteca'){
  const encoded=await (await source(env,request,'lectores-34752.txt')).text();
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  const [dirs,rows]=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  return rows.map(([d,title],i)=>({id:'item-'+i,title,genre:dirs[d][0],publisher:dirs[d][1]}));
 }
 if(['categorias','peliculas','descargas'].includes(k))return [];
 let rows=[];
 for(const [file,[field,...sections]] of Object.entries(groups)){
  if(!sections.includes(k))continue;
  const data=await (await source(env,request,file)).json();
  rows.push(...data[field].filter(r=>!r.hidden&&(!r.section||r.section===k)));
 }
 return rows;
}
function validate(k,raw,original,publish){
 const r={};
 if(!raw||typeof raw!=='object')fail('Ficha incompleta.');
 for(const field of ['title','genre','country','publisher','synopsis','year','director']){
  if(raw[field]!==undefined)r[field]=str(raw[field],field==='synopsis'?6000:350);
 }
 if(!r.title&&k!=='peliculas')fail('Indicá un título.');
 for(const f of ['poster','backdrop'])if(raw[f]!==undefined)r[f]=link(raw[f]);
 if(r.poster!==undefined)r.manualPoster=true;
 if(k==='peliculas'){
  const out={};if(r.backdrop!==undefined){out.backdrop=r.backdrop;out.panelBackdrop=r.backdrop}
  if(raw.cast!==undefined)out.cast=str(raw.cast,2000).split(',').map(v=>v.trim()).filter(Boolean);
  return out;
 }
 if(!original)r.createdByPanel=true;
 if(k==='tv'){
  r.name=r.title;r.category=r.genre;
  if(r.poster!==undefined){r.logo=r.poster;r.panelLogo=true}
  if(raw.video!==undefined){if(!/^[\w-]{11}$/.test(raw.video))fail('Revisá el video de YouTube.');r.video=raw.video}
  if(!original&&!r.video&&publish)fail('Falta la señal de YouTube.');
  if(!original)r.short=r.name.slice(0,22);
 }
 if(['series','musica','infantil','documentales'].includes(k)){
  if(k!=='series')r.section=k;
  if(r.genre)r.panelGenres=[...new Set(r.genre.split(',').map(v=>v.trim()).filter(Boolean))];
  if(raw.episodes!==undefined){
   if(!Array.isArray(raw.episodes)||!raw.episodes.length||raw.episodes.length>2000)fail('Agregá entre 1 y 2000 episodios.');
   const provider=raw.provider||'youtube';
   if(!['youtube','okru','drive'].includes(provider)||(k!=='series'&&provider!=='youtube'))fail('Proveedor no compatible.');
   const pattern=provider==='okru'?/^\d{1,20}$/:provider==='drive'?/^[\w-]{20,100}$/:/^[\w-]{11}$/;
   r.episodes=raw.episodes.map((e,i)=>{
    if(!pattern.test(e.id)||!Number.isInteger(e.minutes)||e.minutes<0||e.minutes>3000)fail('Revisá el episodio '+(i+1)+'.');
    return {id:String(e.id),title:str(e.title,320),minutes:e.minutes};
   });
   if(new Set(r.episodes.map(e=>e.id)).size!==r.episodes.length)fail('Hay episodios repetidos.');
   r.provider=provider;r.count=r.episodes.length;r.playlist='';r.directEpisodes=true;
   if(provider==='youtube'){
    r.image=r.episodes[0].id;r.video=r.image;
    if(!r.poster&&!original?.poster)r.poster='https://i.ytimg.com/vi/'+r.image+'/hqdefault.jpg';
   }
  }else if(raw.playlist){
   if(!/^[\w-]{10,100}$/.test(raw.playlist)||!Number.isInteger(raw.count)||raw.count<1||raw.count>2000)fail('Revisá la lista y la cantidad de episodios.');
   r.playlist=raw.playlist;r.count=raw.count;r.directEpisodes=false;r.episodes=[];r.video='';r.provider='youtube';
  }else if(!original&&publish)fail('Falta el contenido para reproducir.');
 }
 if(k==='biblioteca'&&!original){
  r.bookURL=/^\/api\/studio-pdf\?id=[a-f0-9-]{36}$/.test(raw.bookURL||'')?raw.bookURL:link(raw.bookURL||'');
  if(publish&&!r.bookURL)fail('Falta el enlace al PDF.');
  if(!['Libros','Cómics','Mangas'].includes(r.genre))fail('Elegí el tipo de lectura.');
 }
 if(k==='juegos'&&r.genre&&r.genre!=='Retro')r.manualGenre=r.genre;
 if(k==='juegos'&&!original)fail('Elegí un juego del catálogo disponible.');
 if(k==='descargas'){
  const u=str(raw.url||'',1700);
  r.url=/^\/descargas\/[\w.-]+\.apk$/i.test(u)?u:link(u);
  if(!r.url||!/\.apk$/i.test(new URL(r.url,'https://cinemateca.pages.dev').pathname))fail('Indicá el enlace al archivo APK.');
 }
 return r;
}
export async function studio(env,request,input,reply){
 const k=input.section,bucket=env.RETRO_BUCKET;
 if(!bucket||!kinds.includes(k))fail('Sección no disponible.');
 if(input.op==='image'){
  if(!/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(input.image))fail('Imagen no válida.');
  const bytes=Uint8Array.from(atob(input.image.split(',')[1]),c=>c.charCodeAt(0));
  if(bytes.length>900000||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)fail('Revisá el formato de la imagen.');
  const id=crypto.randomUUID();
  await bucket.put(base+'art/'+id,bytes,{httpMetadata:{contentType:'image/jpeg'}});
  return reply({ok:true,url:new URL('/api/studio-art?id='+id,request.url).href});
 }
 const {db,obj}=await read(env,k);
 if(input.op==='list'){
  const baseRows=await originals(env,request,k);
  return reply({ok:true,revision:db.revision,baseRows,edits:db.rows});
 }
 if(input.revision!==db.revision)fail('Hay cambios más recientes. Actualizá la sección antes de guardar.',409);
 const id=input.id||'cmx-'+crypto.randomUUID();
 if(!validKey(id))fail('Identificador inválido.');
 const record=db.rows.find(x=>x.id===id);
 if(input.op==='restore'){
  if(!record)fail('No hay cambios para revertir.');
  db.rows=db.rows.filter(x=>x.id!==id);
 }else if(input.op==='save'){
  const original=input.id&&k!=='peliculas'?(await originals(env,request,k)).find(r=>key(r)===id):null;
  if(input.id&&!record&&!original&&k!=='peliculas')fail('No se encontró la ficha original.');
  const publish=input.publish===true;
  const previous=record?.draft||record?.live;
  const patch=validate(k,input.fields,original||(previous?.video||previous?.playlist||previous?.episodes?.length?previous:null),publish);
  if(!original&&k!=='peliculas')patch.createdByPanel=true;
  const next={...record,id};
  const value={...(record?.draft||record?.live||{}),...patch};
  if(publish){next.live=value;delete next.draft}else next.draft=value;
  db.rows=[next,...db.rows.filter(x=>x.id!==id)];
 }else fail('Operación inválida.');
 db.revision=crypto.randomUUID();
 const onlyIf=new Headers(obj?{'If-Match':obj.httpEtag}:{'If-None-Match':'*'});
 if(!await bucket.put(path(k),JSON.stringify(db),{onlyIf,httpMetadata:{cacheControl:'no-store'}}))fail('Otra persona guardó cambios. Actualizá la sección.',409);
 return reply({ok:true,id,revision:db.revision});
}

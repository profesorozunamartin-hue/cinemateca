// Persistent editorial corrections in the existing private R2 binding. No duplicate movie rows.
const PATH='private/cinemate/catalog-corrections-v1.json';
const POSTER_PATH='private/cinemate/catalog-posters/';
const SITE='https://cinemateca.pages.dev';
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const empty=()=>({revision:'0',records:[]});
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status})};
export async function readCorrections(env){
 const bucket=env?.RETRO_BUCKET;
 if(!bucket)return {db:empty(),etag:null,available:false};
 const object=await bucket.get(PATH);
 if(!object)return {db:empty(),etag:null,available:true};
 const db=await object.json();
 if(!db||!Array.isArray(db.records)||typeof db.revision!=='string')throw Error('Correcciones del catálogo no disponibles');
 return {db,etag:object.etag,available:true};
}
export function applyCorrections(movies,db,{admin=false}={}){
 const records=new Map((db?.records||[]).map(r=>[r.id,r]));
 return movies.flatMap(movie=>{
  const r=records.get(String(movie.id));
  if(r?.deleted)return [];
  const fields=r?.fields||{},m={...movie,...fields};
  if(own(fields,'url')){
   for(const field of ['driveId','driveLoop','embed','video','src','link','playlist','hls','file','alternateUrl'])delete m[field];
  }
  if(own(fields,'poster')){
   delete m.posterSource; m.posterFallbacks=[];m.originalPosterOnly=true;m.manualPoster=true;
  }
  if(!admin&&m.published===false)return [];
  if(admin){m.published=m.published!==false;m.catalogManaged=true;m.catalogRevision=r?.version||''}
  return [m];
 });
}
export function normalizeSource(raw){
 const value=String(raw||'').trim();if(value.length>2000)return null;
 let u;try{u=new URL(value)}catch{return null}
 if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
 let m,id;const h=u.hostname,p=u.pathname;
 if(['youtube.com','www.youtube.com','youtu.be'].includes(h)){
  id=h==='youtu.be'?p.match(/^\/([\w-]{11})\/?$/)?.[1]:p==='/watch'?u.searchParams.get('v'):p.match(/^\/embed\/([\w-]{11})\/?$/)?.[1];
  return /^[\w-]{11}$/.test(id||'')?{provider:'youtube',url:'https://www.youtube.com/watch?v='+id}:null;
 }
 if(['ok.ru','www.ok.ru'].includes(h)&&(m=p.match(/^\/(?:video|videoembed)\/(\d+)\/?$/)))return {provider:'okru',url:'https://ok.ru/video/'+m[1]};
 if(['tokyvideo.com','www.tokyvideo.com'].includes(h)&&(m=p.match(/^\/(?:[a-z]{2}\/)?embed\/([1-9]\d{0,14})\/?$/i)))return {provider:'tokyvideo',url:'https://www.tokyvideo.com/embed/'+m[1]};
 if(h==='archive.org'){
  if((m=p.match(/^\/(?:details|embed)\/([\w.-]+)\/?$/)))return {provider:'archive',url:'https://archive.org/details/'+m[1]};
  if(/^\/download\/.+\.(mp4|webm)$/i.test(p))return {provider:'archive',url:u.href};
 }
 if(h==='drive.google.com'){
  id=p.match(/^\/file\/d\/([\w-]{10,})(?:\/|$)/)?.[1]||(['open','uc'].includes(p.slice(1))?u.searchParams.get('id'):'');
  if(/^[\w-]{10,}$/.test(id||'')){const k=u.searchParams.get('resourcekey');return {provider:'drive',url:'https://drive.google.com/file/d/'+id+'/view'+(k&&/^[\w-]+$/.test(k)?'?resourcekey='+k:'')}}
 }
 if(h==='mega.nz'&&/^\/(?:embed|file)\/[\w-]+$/.test(p)&&/^#[\w-]+$/.test(u.hash))return {provider:'mega',url:u.href.replace('/embed/','/file/')};
 if(['dropbox.com','www.dropbox.com'].includes(h)&&/^\/(?:s|scl\/fi)\/.+/.test(p))return {provider:'dropbox',url:u.href};
 return null;
}
const str=(v,n=2000)=>String(v??'').trim().slice(0,n);
function safePoster(raw){
 if(!raw)return '';
 let url;try{url=new URL(raw,SITE)}catch{fail('Carátula inválida.')}
 if(url.protocol!=='https:'||url.username||url.password||url.port||(!raw.startsWith('/')&&!/^https:\/\//i.test(raw))||raw.startsWith('//'))fail('Carátula inválida.');
 return url.href;
}
const number=(v,min,max)=>{if(v===''||v==null)return 0;const n=Number(v);if(!Number.isSafeInteger(n)||n<min||n>max)fail('Revisá año, duración y orden.');return n};
export function moviePatch(current,input,otherMovies){
 if(!input||typeof input!=='object')fail('Faltan los datos de la ficha.');
 const patch={};
 for(const field of ['title','director','genre','synopsis','license','rightsSource']){
  if(!own(input,field))continue;
  const v=str(input[field],field==='synopsis'?6000:2000);
  if(field==='title'&&!v)fail('Falta título.');
  if(v!==str(current[field],field==='synopsis'?6000:2000))patch[field]=v;
 }
 for(const [field,min,max] of [['year',0,9999],['duration',0,100000],['order',-1000000,1000000]]){
  if(!own(input,field))continue;
  const v=number(input[field],min,max);
  if(v!==(Number(current[field])||0))patch[field]=field==='year'?(v?String(v):''):v;
 }
 for(const field of ['featured','published','channel','playerCover']){
  if(own(input,field)&&typeof input[field]==='boolean'&&input[field]!== (field==='published'?current[field]!==false:current[field]===true))patch[field]=input[field];
 }
 if(own(input,'poster')){
  const v=str(input.poster);
  if(v!==str(current.poster)){const safe=safePoster(v);let old='';try{old=safePoster(str(current.poster))}catch{}if(safe!==old)patch.poster=safe;}
 }
 if(own(input,'url')){
  const v=str(input.url);
  if(v!==String(current.url||'')){
   const source=normalizeSource(v),old=normalizeSource(current.url);
   if(!source)fail('Enlace incompatible. Usá el enlace oficial del reproductor.');
   if(source.url!==old?.url){
    if(otherMovies.some(m=>m.id!==current.id&&normalizeSource(m.url)?.url===source.url))fail('Este enlace ya está en el catálogo. Editá la ficha existente.');
    Object.assign(patch,source);
   }
  }
 }
 const result={...current,...patch};
 if(!str(result.title)||!result.url)fail('Falta título o enlace.');
 if(result.channel&&!(Number(result.duration)>0))fail('Duración inválida para programación.');
 return patch;
}
function jpeg(value){
 if(typeof value!=='string'||value.length>1300000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))fail('Carátula inválida.');
 let bytes;try{bytes=Uint8Array.from(atob(value.slice(23)),c=>c.charCodeAt(0))}catch{fail('Carátula inválida.')}
 if(bytes.length<4||bytes.length>975000||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes.at(-2)!==255||bytes.at(-1)!==217)fail('Archivo JPEG inválido.');
 return bytes;
}
export async function saveCorrection(env,{id,revision,input,posterData,base,otherRows=[],del=false}){
 const bucket=env?.RETRO_BUCKET;
 if(!bucket)fail('Falta configurar el almacenamiento de correcciones del catálogo.',503);
 if(!base.some(m=>String(m.id)===id))fail('Ficha no encontrada.',404);
 const bytes=posterData?jpeg(posterData):null;
 let posterId,posterKey;
 try{
  for(let attempt=0;attempt<5;attempt++){
   const {db,etag}=await readCorrections(env);
   const previous=db.records.find(r=>r.id===id);
   if(previous?.deleted)fail('Ficha eliminada. Actualizá el catálogo.',409);
   if(typeof revision==='string'&&revision!==(previous?.version||''))fail('La ficha cambió. Actualizá el catálogo antes de guardarla.',409);
   const movies=applyCorrections(base,db,{admin:true}),current=movies.find(m=>String(m.id)===id);
   if(!current)fail('Ficha no encontrada.',404);
   const ids=new Set(movies.map(m=>m.id));
   const patch=del?{}:moviePatch(current,input,[...movies,...otherRows.filter(m=>!ids.has(m.id))]);
   if(bytes){
    if(!posterId){
     posterId='cm-'+crypto.randomUUID();posterKey=POSTER_PATH+posterId+'.jpg';
     if(!await bucket.put(posterKey,bytes,{onlyIf:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'image/jpeg',cacheControl:'private, no-store'}}))throw Error('No se pudo guardar la carátula');
    }
    patch.poster=SITE+'/api/poster?id='+posterId;
   }
   const record={id,version:crypto.randomUUID(),fields:{...(previous?.fields||{}),...patch},deleted:del};
   const next={revision:crypto.randomUUID(),records:[...db.records.filter(r=>r.id!==id),record]};
   const saved=await bucket.put(PATH,JSON.stringify(next),{onlyIf:etag?{etagMatches:etag}:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json',cacheControl:'no-store'}});
   if(saved)return {ok:true,id,poster:patch.poster??current.poster};
  }
  fail('Otro cambio está en curso. Actualizá e intentá de nuevo.',409);
 }catch(e){if(posterKey)try{await bucket.delete(posterKey)}catch{};throw e}
}
export async function correctionPoster(env,id){
 if(!/^cm-[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id))return null;
 const object=await env?.RETRO_BUCKET?.get(POSTER_PATH+id+'.jpg');
 if(!object||object.size>975000)return null;
 const bytes=new Uint8Array(await object.arrayBuffer());
 return bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255?bytes:null;
}

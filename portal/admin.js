'use strict';
const $=id=>document.getElementById(id),form=$('movieForm');let readProofToken='',key='',movies=[],actorMovies=[],editing='',editingRevision='',editingManaged=false,busy=false,posterData='',posterPending=false,posterEpoch=0;
function status(t){$('message').textContent=t}
async function api(action,data={}){
 const read=action==='list',owner=key;
 const sectionRead=data.op==='list'&&['studio','access'].includes(action);
 const headers={'Content-Type':'application/json'};
 if(sectionRead&&readProofToken)headers['X-Admin-Read']=readProofToken;
 for(let attempt=0;;attempt++){
  let r,j;
  try{
   r=await fetch('/api/admin',{method:'POST',headers,body:JSON.stringify({action,key:owner,...data}),cache:'no-store'});
   j=await r.json();
  }catch{
   if(read&&!attempt&&(!r||r.status>=500||r.ok)){
    status('Reintentando la carga del catálogo…');
    await new Promise(resolve=>setTimeout(resolve,900));
    continue;
   }
   const code=r?' (HTTP '+r.status+')':'';
   if(action==='save'||action==='delete')throw Error('No se pudo confirmar el cambio'+code+'. Actualizá la lista antes de repetirlo.');
   throw Error('El servicio no respondió correctamente'+code+'. Volvé a intentar.');
  }
  if(!r.ok||!j?.ok)throw Error(j?.error||'Error de conexión');
  const proof=r.headers.get('X-Admin-Read');
  if(proof&&key===owner&&(sectionRead||data.sessionOnly))readProofToken=proof;
  return j;
 }
}
async function refreshAfterChange(message){
 try{await refresh()}catch{status(message+' No se pudo recargar la lista. Usá Actualizar.');return false}
 return true;
}
function node(tag,text){const n=document.createElement(tag);if(text!=null)n.textContent=text;return n}
async function run(fn){if(busy)return;busy=true;try{await fn()}catch(e){status(e.message)}finally{busy=false}}
let coverSupported=false,pending=[],availablePending=[],catalogTab='published',catalogPage=0,currentPending=null,tmdbAutomation={},editorEpoch=0,posterUploads=false,catalogEditsAvailable=false;
const PAGE_SIZE=80;
function indexPending(){
 const tmdbIds=new Set(),titles=new Map();
 for(const m of movies){if(m.tmdbId)tmdbIds.add(Number(m.tmdbId));for(const n of [m.title,m.original,...(m.aliases||[])].map(titleKey).filter(Boolean)){if(!titles.has(n))titles.set(n,new Set());titles.get(n).add(String(m.year||''))}}
 availablePending=pending.filter(m=>{if(m.tmdbId&&tmdbIds.has(Number(m.tmdbId)))return false;const year=String(m.year||'');return ![m.title,m.original,...(m.aliases||[])].map(titleKey).filter(Boolean).some(n=>{const years=titles.get(n);return years&&(year?years.has(year)||years.has(''):years.size>0)})});
}
function fold(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()}
function titleKey(s){return fold(s).replace(/[^a-z0-9]+/g,' ').trim()}
function genreList(value){const seen=new Set();return String(value||'').split(/[,;|·]+/).map(s=>s.trim().replace(/\s+/g,' ')).filter(s=>{const key=fold(s);if(!key||seen.has(key))return false;seen.add(key);return true})}
function matchesFilm(a,b){if(a.tmdbId&&b.tmdbId&&Number(a.tmdbId)===Number(b.tmdbId))return true;const ya=String(a.year||''),yb=String(b.year||'');if(ya&&yb&&ya!==yb)return false;const keys=new Set([a.title,a.original,...(a.aliases||[])].map(titleKey).filter(Boolean));return [b.title,b.original,...(b.aliases||[])].map(titleKey).filter(Boolean).some(x=>keys.has(x))}
const STANDARD=['Cine negro','Drama','Suspenso','Policial','Acción','Aventuras','Terror','Western','Ciencia ficción','Comedia','Romance','Bélico','Misterio','Fantasía','Histórico','Biográfico','Musical'];
function showGenres(value){const selected=genreList(value),chosen=new Set(selected.map(fold));$('genreOptions').replaceChildren();for(const g of STANDARD){const label=node('label'),input=node('input');input.type='checkbox';input.value=g;input.checked=chosen.has(fold(g));label.append(input,document.createTextNode(' '+g));$('genreOptions').append(label)}$('customGenres').value=selected.filter(g=>!STANDARD.some(s=>fold(s)===fold(g))).join(', ')}
function collectGenres(){return genreList([...$('genreOptions').querySelectorAll('input:checked')].map(n=>n.value).concat($('customGenres').value).join(', ')).join(', ')}
function setTab(tab){catalogTab=tab;catalogPage=0;render()}
for(const button of $('catalogTabs').querySelectorAll('button'))button.onclick=()=>setTab(button.dataset.state);
$('catalogSearch').oninput=()=>{catalogPage=0;render()};
$('catalogPrev').onclick=()=>{catalogPage--;render()};$('catalogNext').onclick=()=>{catalogPage++;render()};
function mergeAdminRows(rows,edits,k,add=true){
 if(!edits.length)return rows;
 const map=new Map(edits.map(r=>[r.id,r]));
 const merged=rows.map(r=>{
  if(r.section&&r.section!==k)return r;
  const id=String(r.slug||r.id),e=map.get(id);if(!e)return r;
  map.delete(id);
  const {id:ignored,...patch}=e;
  if(k==='peliculas'&&patch.cast&&Array.isArray(r.cast))patch.cast=patch.cast.map(name=>r.cast.find(a=>a?.name===name)||name);
  return {...r,...patch};
 });
 if(!add)return merged;
 const fresh=[...map.values()].filter(r=>r.createdByPanel).map(r=>k==='tv'||k==='juegos'?r:{...r,slug:r.id});
 return [...fresh,...merged];
}
async function refresh(r=undefined){r=r||await api('list',{clientEdits:true});movies=mergeAdminRows(r.movies||[],r.movieEdits||[],'peliculas',false);actorMovies=r.actorMovies||movies;pending=r.pending||[];indexPending();posterUploads=r.posterUploads===true;catalogEditsAvailable=r.catalogEditsAvailable===true;tmdbAutomation=r.tmdbAutomation||{};coverSupported=r.playerCoverSupported===true;$('playerCover').disabled=!coverSupported;$('coverAvailability').hidden=coverSupported;actorPhotosSupported=r.actorPhotosSupported===true;render();if(!$('actorAdmin').hidden)renderActorAdmin()}
function render(){
 const list=$('list'),available=availablePending,drafts=movies.filter(m=>m.published!==true),published=movies.filter(m=>m.published===true);
 const sets={pending:available,draft:drafts,published},labels={pending:'Pendientes',draft:'Borradores',published:'Publicadas'};
 for(const b of $('catalogTabs').querySelectorAll('button')){b.textContent=labels[b.dataset.state]+' ('+sets[b.dataset.state].length+')';b.setAttribute('aria-pressed',String(b.dataset.state===catalogTab))}
 const q=fold($('catalogSearch').value),rows=sets[catalogTab].filter(m=>fold([m.title,m.original,m.director,m.year,m.genre,...(m.aliases||[])].join(' ')).includes(q));list.replaceChildren();$('catalogCount').textContent=rows.length+' fichas';
 const pages=Math.max(1,Math.ceil(rows.length/PAGE_SIZE));catalogPage=Math.max(0,Math.min(catalogPage,pages-1));$('catalogPagination').hidden=pages<=1;$('catalogPageLabel').textContent='Página '+(catalogPage+1)+' de '+pages;$('catalogPrev').disabled=catalogPage===0;$('catalogNext').disabled=catalogPage===pages-1;
 if(!rows.length)list.append(node('p','No hay fichas en esta selección.'));
 for(const m of rows.slice(catalogPage*PAGE_SIZE,(catalogPage+1)*PAGE_SIZE)){const row=node('div');row.className='catalogRow';const title=node('div');title.append(node('strong',m.title),node('p',[m.original&&m.original!==m.title?m.original:'',m.year,m.director,m.genre].filter(Boolean).join(' · ')));const actions=node('div');actions.className='row-actions';
 const edit=node('button',catalogTab==='pending'?'Completar ficha':'Editar / Probar');edit.onclick=()=>show(m);actions.append(edit);
 if(catalogTab!=='pending'){const del=node('button','Eliminar ficha');del.onclick=()=>{if(confirm('¿Eliminar esta ficha del catálogo? No se borra el video original.'))run(async()=>{await api('delete',{id:m.id,...(m.catalogManaged?{revision:m.catalogRevision||''}:{})});if(editing===m.id)closeEditor();if(await refreshAfterChange('Ficha eliminada.'))status('Ficha eliminada.')})};actions.append(del)}
 row.append(title,actions);list.append(row)}
}

function show(m,warnings=[]){const epoch=++editorEpoch;currentPending=m.bankId?m:null;editing=m.id||'';editingRevision=m.catalogRevision||'';editingManaged=m.catalogManaged===true;form.reset();resetPoster();for(const n of form.elements){if(!n.name)continue;if(n.type==='checkbox')n.checked=m[n.name]===true;else if(n.name==='duration')n.value=Number(m.duration)>0?m.duration:'';else if(n.name==='poster'&&String(m.poster||'').startsWith('/'))n.value=new URL(m.poster,location.origin).href;else n.value=m[n.name]??''}showGenres(m.genre);$('filmReference').hidden=!currentPending;$('originalTitle').textContent=currentPending?'Título original: '+currentPending.original:'';if(currentPending)$('imdbRef').href='https://www.imdb.com/find/?s=tt&q='+encodeURIComponent(currentPending.original+' '+currentPending.year);showPosterUrl();$('warnings').textContent=currentPending?(m.poster?'Agregá el enlace y publicá cuando esté listo.':'Agregá el enlace y la carátula si falta.')+' La ficha no es pública hasta que la publiques.':warnings.join(' ');stop();$('editor').hidden=false;$('editor').scrollIntoView({behavior:'smooth'});if(currentPending&&!m.poster&&tmdbAutomation.configured)lookupPendingPoster(m,epoch)}
async function lookupPendingPoster(m,epoch){
 const owner=key,input=form.elements.poster,initial=input.value,posterVersion=posterEpoch;
 $('posterStatus').textContent='Buscando carátula en TMDB…';
 try{
  const result=await api('tmdbPreview',{bankId:m.bankId}),film=result.film;
  if(key!==owner||epoch!==editorEpoch||!currentPending||currentPending.bankId!==m.bankId)return;
  if(posterEpoch!==posterVersion||posterData||posterPending||input.value!==initial)return;
  if(film?.poster){
   input.value=film.poster;currentPending={...currentPending,...film};
   const index=pending.findIndex(x=>x.bankId===film.bankId);if(index>=0)pending[index]={...pending[index],...film};
   showPosterUrl();$('posterStatus').textContent='Carátula lista. Podés cambiarla si lo necesitás.';
   $('warnings').textContent='Agregá el enlace y publicá cuando esté listo. La ficha no es pública hasta que la publiques.';
  }else $('posterStatus').textContent='Si no hay carátula, podés pegar su URL o subir una imagen.';
 }catch{
  if(key===owner&&epoch===editorEpoch&&posterEpoch===posterVersion&&!posterData&&!posterPending&&input.value===initial)$('posterStatus').textContent='No se pudo consultar TMDB. Podés cargar una carátula manualmente.';
 }
}
function getMovie(published){const m={id:editing,published};for(const n of form.elements){if(!n.name||n.disabled)continue;m[n.name]=n.type==='checkbox'?n.checked:n.value.trim()}m.genre=collectGenres();return m}
function stop(){$('previewScreen').replaceChildren();$('previewBox').hidden=true}
function closeEditor(){editorEpoch++;resetPoster();stop();$('editor').hidden=true;editing='';editingRevision='';editingManaged=false;currentPending=null}
function previewSource(raw){try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password)return null;let m;
if(['www.youtube.com','youtube.com','youtu.be'].includes(u.hostname)&&!u.port){const id=u.hostname==='youtu.be'?u.pathname.slice(1):u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/embed\/([A-Za-z0-9_-]{11})\/?$/)?.[1];return /^[A-Za-z0-9_-]{11}$/.test(id||'')?['iframe','https://www.youtube.com/embed/'+id]:null}
if(['tokyvideo.com','www.tokyvideo.com'].includes(u.hostname)&&!u.port&&(m=u.pathname.match(/^\/(?:[a-z]{2}\/)?embed\/([1-9]\d{0,14})\/?$/i)))return ['iframe','https://www.tokyvideo.com/embed/'+m[1]];
if(['ok.ru','www.ok.ru'].includes(u.hostname)&&(m=u.pathname.match(/^\/(?:video|videoembed)\/(\d+)\/?$/)))return ['iframe','https://ok.ru/videoembed/'+m[1]];
if(u.hostname==='drive.google.com'){const id=u.pathname.match(/^\/file\/d\/([\w-]+)/)?.[1]||u.searchParams.get('id');if(!id||!/^[\w-]{10,}$/.test(id))return null;const out=new URL('https://drive.google.com/file/d/'+id+'/preview');if(u.searchParams.has('resourcekey'))out.searchParams.set('resourcekey',u.searchParams.get('resourcekey'));return ['iframe',out.href]}
if(u.hostname==='archive.org'){if(m=u.pathname.match(/^\/(?:details|embed)\/([\w.-]+)\/?$/))return ['iframe','https://archive.org/embed/'+m[1]];if(/^\/download\/.+\.(mp4|webm)$/i.test(u.pathname))return ['video',u.href]}
if(u.hostname==='mega.nz'&&/^\/(?:file|embed)\/[\w-]+$/.test(u.pathname)&&/^#[\w-]+$/.test(u.hash))return ['iframe','https://mega.nz'+u.pathname.replace('/file/','/embed/')+u.hash];
if(['dropbox.com','www.dropbox.com'].includes(u.hostname)&&/^\/(?:s|scl\/fi)\//.test(u.pathname)){u.searchParams.delete('dl');u.searchParams.set('raw','1');return ['video',u.href]}
}catch{}return null}
$('login').onsubmit=e=>{e.preventDefault();run(async()=>{readProofToken='';key=$('key').value.trim();
 if($('loginRole').value==='dist'&&!key.startsWith('CM-D1-'))key='CM-D2-'+key;
 const session=await api('list',{sessionOnly:true});
 if(session.role==='distributor'){
  distributorMode=true;
  $('key').value='';$('login').hidden=true;
  $('adminView').hidden=true;$('adminView').style.display='none';
  $('distributor').hidden=true;$('distributor').style.display='none';
  setAdminView('access');$('workspace').hidden=false;
  status('Distribuidor · Gestión de cuentas');return;
 }
 if(session.role!=='admin'&&!Array.isArray(session.movies))throw Error('No se pudo validar la sesión.');
 $('key').value='';$('login').hidden=true;$('workspace').hidden=false;status('Sesión iniciada.')})};
$('logout').onclick=()=>{if(busy)return;readProofToken='';key='';if(distributorMode){$('workspace').hidden=true;location.reload();return}movies=[];actorMovies=[];pending=[];availablePending=[];catalogPage=0;actorPhotosSupported=false;closeActorEditor();setAdminView('movies');$('actorRows').replaceChildren();closeEditor();$('list').replaceChildren();$('workspace').hidden=true;$('login').hidden=false;status('Sesión cerrada.')};
$('import').onsubmit=e=>{e.preventDefault();run(async()=>{status('Buscando datos…');const r=await api('discover',{url:$('link').value});const old=movies.find(m=>m.url===r.movie.url);if(old){show(old);status('La película ya está en el catálogo.')}else{show(r.movie,r.warnings||[]);status('Ficha preparada.')} })};
form.onsubmit=e=>{e.preventDefault();if(posterPending){status('La imagen todavía se está procesando.');return}const published=e.submitter?.id==='publish';run(async()=>{const movie=getMovie(published);if(currentPending&&published&&!movie.poster&&!posterData)throw Error('Agregá una carátula antes de publicar esta ficha.');if(currentPending&&movies.some(m=>matchesFilm(currentPending,m)))throw Error('Esta película ya tiene una ficha guardada. Buscala en Borradores o Publicadas.');if(posterData&&!(editingManaged?catalogEditsAvailable:posterUploads))throw Error('El almacenamiento de carátulas no está disponible.');await api('save',{movie,...(editingManaged?{revision:editingRevision}:{}),...(currentPending?{bankId:currentPending.bankId}:{}),...(posterData?{posterData}:{})});const wasPending=!!currentPending;closeEditor();if(!await refreshAfterChange(published?'Película publicada.':'Borrador guardado.'))return;if(!wasPending)setTab(published?'published':'draft');status(published?'Película publicada.':'Borrador guardado.')})};
$('preview').onclick=()=>run(async()=>{let p=previewSource(form.elements.url.value);if(!p&&/^https:\/\/(?:www\.)?tokyvideo\.com\/(?:[a-z]{2}\/)?video\//i.test(form.elements.url.value.trim())){const raw=form.elements.url.value;status('Preparando reproductor Tokyvideo…');const result=await api('discover',{url:raw});if(form.elements.url.value!==raw)return;form.elements.url.value=result.movie.url;p=previewSource(result.movie.url);status('Reproductor preparado.')}if(!p){status('Enlace incompatible.');return}const n=node(p[0]);if(p[0]==='iframe'&&new URL(p[1]).hostname==='www.youtube.com')n.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-presentation');n.src=p[1];n.title=form.elements.title.value||'Vista previa';if(p[0]==='iframe'){n.allow='autoplay; fullscreen';n.allowFullscreen=true;n.referrerPolicy=new URL(p[1]).hostname==='www.youtube.com'?'strict-origin-when-cross-origin':'no-referrer'}else{n.controls=true;n.playsInline=true}$('previewScreen').replaceChildren(n);$('previewBox').hidden=false;$('previewBox').scrollIntoView({behavior:'smooth'})});
$('stop').onclick=stop;$('cancel').onclick=closeEditor;$('reload').onclick=()=>run(async()=>{await refresh();status('Catálogo actualizado.')});
function posterButtons(disabled){$('draft').disabled=disabled;$('publish').disabled=disabled}
function resetPoster(){posterEpoch++;posterData='';posterPending=false;$('posterFile').value='';$('posterPreview').hidden=true;$('posterPreview').removeAttribute('src');$('clearPosterFile').hidden=true;$('posterStatus').textContent='JPG, PNG o WebP. Hasta 15 MB; se optimiza automáticamente.';posterButtons(false)}
function showPosterUrl(){const img=$('posterPreview'),url=form.elements.poster.value.trim();try{if(new URL(url).protocol!=='https:')throw Error();img.onerror=()=>{if(!posterData)img.hidden=true};img.src=url;img.hidden=false}catch{img.hidden=true;img.removeAttribute('src')}}
form.elements.poster.addEventListener('input',()=>{if(posterData||posterPending)resetPoster();showPosterUrl()});
$('clearPosterFile').onclick=()=>{resetPoster();showPosterUrl()};
$('posterFile').onchange=async()=>{
 const file=$('posterFile').files[0];const epoch=++posterEpoch;posterData='';posterPending=false;$('clearPosterFile').hidden=true;if(!file){posterButtons(false);showPosterUrl();return}
 posterPending=true;posterButtons(true);$('posterStatus').textContent='Preparando carátula…';
 let objectUrl;
 try{
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024)throw Error('Elegí un JPG, PNG o WebP de hasta 15 MB.');
 objectUrl=URL.createObjectURL(file);const image=new Image();image.src=objectUrl;await image.decode();if(epoch!==posterEpoch)return;
 if(!image.naturalWidth||!image.naturalHeight)throw Error('Imagen inválida.');
 const scale=Math.min(1,1200/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#101114';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
 let data=canvas.toDataURL('image/jpeg',.86);if(data.length>1300000)data=canvas.toDataURL('image/jpeg',.66);if(data.length>1300000)throw Error('La imagen optimizada supera el tamaño permitido.');
 posterData=data;$('posterPreview').onerror=null;$('posterPreview').src=data;$('posterPreview').hidden=false;$('clearPosterFile').hidden=false;$('posterStatus').textContent='Carátula lista. Se guardará en tu Google Drive al guardar la ficha.';
 }catch(e){if(epoch===posterEpoch){$('posterFile').value='';$('posterStatus').textContent=e.message;showPosterUrl()}}
 finally{if(objectUrl)URL.revokeObjectURL(objectUrl);if(epoch===posterEpoch){posterPending=false;posterButtons(false)}}
};


/* Actor administration — separate from movie editing. */
let actorPhotosSupported=false,actorPage=0,actorSelected=null,actorEpoch=0,actorData='',actorProcessing=false,actorSaving=false;
const ACTORS_PAGE_SIZE=30;
function actorUrl(raw){try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u.href:''}catch{return ''}}
function actorAdminIndex(source){
 const people=new Map(),now=Date.now();
 for(const m of source){
  if(m.published!==true||(m.expiresAt&&Number.isFinite(Date.parse(m.expiresAt))&&Date.parse(m.expiresAt)<=now))continue;
  for(const a of Array.isArray(m.cast)?m.cast:[]){
   const id=Number(a?.id),name=String(a?.name||'').trim();if(!Number.isSafeInteger(id)||id<=0||!name)continue;
   let p=people.get(id);if(!p){p={id,name,photo:'',manualPhoto:'',referencePhoto:'',films:new Map()};people.set(id,p)}
   if(!p.photo&&actorUrl(a.photo))p.photo=a.photo;
   if(!p.manualPhoto&&actorUrl(a.manualPhoto))p.manualPhoto=a.manualPhoto;
   if(!p.referencePhoto&&actorUrl(a.referencePhoto))p.referencePhoto=a.referencePhoto;
   p.films.set(String(m.id),m);
  }
 }
 for(const p of people.values())if(!p.photo&&p.referencePhoto)p.photo=p.referencePhoto;
 return [...people.values()].sort((a,b)=>a.name.localeCompare(b.name,'es'));
}
function actorPortraitAdmin(person){
 const box=node('div');box.className='actor-admin-portrait';box.append(node('span',person.name.split(/\s+/).slice(0,2).map(n=>n[0]).join('')));
 const url=actorUrl(person.manualPhoto||person.photo);
 if(url){const im=node('img');im.alt='';im.loading='lazy';im.referrerPolicy='no-referrer';im.onerror=()=>{const fallback=actorUrl(person.photo);if(person.manualPhoto&&fallback&&im.src!==fallback)im.src=fallback;else im.remove()};im.src=url;box.append(im)}
 return box;
}
function setAdminView(view){
 if(distributorMode&&view!=='access')return;
 const actors=view==='actors',access=view==='access';
 $('accessAdmin').hidden=!access;
 $('workspace').classList.toggle('access-open',access&&!distributorMode);
 $('movieAdmin').hidden=actors||access;
 const opening=access?window.cmAccess?.open():window.cmAccess?.close();$('actorAdmin').hidden=!actors;
 for(const b of $('adminView').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.view===view));
 if(actors){stop();actorPage=0;renderActorAdmin()}
 return opening;
}
function actorAdminStatus(message){$('actorNotice').textContent=message}
function renderActorAdmin(){
 const list=$('actorRows');list.replaceChildren();
 if(!actorPhotosSupported){$('actorCount').textContent='Actualizá Apps Script para habilitar la edición de actores.';$('actorPagination').hidden=true;return}
 const people=actorAdminIndex(actorMovies),query=fold($('actorQuery').value).split(/\s+/).filter(Boolean),filter=$('actorFilter').value;
 const rows=people.filter(a=>query.every(q=>fold(a.name).includes(q))&&(filter==='all'||(filter==='missing'&&!a.manualPhoto&&!a.photo)||(filter==='manual'&&!!a.manualPhoto)));
 const pages=Math.max(1,Math.ceil(rows.length/ACTORS_PAGE_SIZE));actorPage=Math.min(actorPage,pages-1);
 $('actorCount').textContent=rows.length+' actores · '+people.filter(a=>!a.manualPhoto&&!a.photo).length+' sin fotografía en el catálogo';
 for(const a of rows.slice(actorPage*ACTORS_PAGE_SIZE,(actorPage+1)*ACTORS_PAGE_SIZE)){
  const row=node('div');row.className='actor-admin-row';const info=node('div');
  info.append(node('strong',a.name),node('p',a.films.size+(a.films.size===1?' película':' películas')+' · '+(a.manualPhoto?'Foto manual':a.photo?(a.referencePhoto&&a.photo===a.referencePhoto?'Foto de Wikimedia':'Foto de TMDB'):'Sin fotografía')));
  const edit=node('button',a.manualPhoto||a.photo?'Editar foto':'Cargar foto');edit.type='button';edit.onclick=()=>openActorEditor(a);row.append(actorPortraitAdmin(a),info,edit);list.append(row);
 }
 if(!rows.length)list.append(node('p','No hay actores en esta selección.'));
 $('actorPagination').hidden=pages<=1;$('actorPageLabel').textContent='Página '+(actorPage+1)+' de '+pages;$('actorPrev').disabled=actorPage===0;$('actorNext').disabled=actorPage>=pages-1;
}
function resetActorImage(){
 actorEpoch++;actorData='';actorProcessing=false;$('actorFile').value='';$('actorPhotoPreview').hidden=true;$('actorPhotoPreview').removeAttribute('src');$('actorSave').disabled=actorSaving;
}
function showActorPhoto(raw){
 const im=$('actorPhotoPreview'),url=actorUrl(raw);im.hidden=!url;
 if(url){im.onerror=()=>{im.hidden=true};im.src=url}else im.removeAttribute('src');
}
function openActorEditor(a){
 if(busy||actorSaving)return;actorSelected=a;resetActorImage();$('actorName').textContent=a.name;$('actorPhotoUrl').value=a.manualPhoto&&!a.manualPhoto.startsWith('https://cinemateca.pages.dev/api/poster?')?a.manualPhoto:'';
 $('actorRemove').hidden=!a.manualPhoto;$('actorFilmList').replaceChildren();
 for(const m of [...a.films.values()].sort((x,y)=>Number(x.year)-Number(y.year)||x.title.localeCompare(y.title,'es')))$('actorFilmList').append(node('li',m.title+(m.year?' ('+m.year+')':'')));
 showActorPhoto(a.manualPhoto||a.photo);actorAdminStatus('');$('actorDialog').showModal();
}
function closeActorEditor(){
 if(actorSaving)return;
 actorSelected=null;resetActorImage();actorAdminStatus('');if($('actorDialog').open)$('actorDialog').close();
}
async function saveActorPhoto(mode){
 if(busy||actorSaving||actorProcessing||!actorSelected)return;
 const id=actorSelected.id,photo=$('actorPhotoUrl').value.trim();
 if(mode==='url'&&!actorUrl(photo)){actorAdminStatus('Ingresá un enlace HTTPS válido de la imagen.');return}
 if(mode==='remove'&&!confirm('¿Quitar la fotografía manual y volver a la de TMDB, si existe?'))return;
 actorSaving=true;busy=true;for(const id of ['actorSave','actorRemove','actorCancel','actorFile','actorPhotoUrl'])$(id).disabled=true;actorAdminStatus('Guardando fotografía…');
 try{
  const result=await api('actorPhoto',{id,mode,...(mode==='upload'?{photoData:actorData}:mode==='url'?{photo}:{})});
  for(const m of [...actorMovies,...movies])for(const a of Array.isArray(m.cast)?m.cast:[])if(Number(a.id)===id){if(result.manualPhoto)a.manualPhoto=result.manualPhoto;else delete a.manualPhoto}
  actorSaving=false;closeActorEditor();renderActorAdmin();$('actorListNotice').textContent=mode==='remove'?'Fotografía manual eliminada.':'Fotografía guardada para todas las películas de este actor.';
 }catch(e){actorAdminStatus(e.message)}
 finally{actorSaving=false;busy=false;for(const id of ['actorSave','actorRemove','actorCancel','actorFile','actorPhotoUrl'])$(id).disabled=false}
}
for(const b of $('adminView').querySelectorAll('button'))b.onclick=()=>setAdminView(b.dataset.view);
for(const id of ['actorQuery','actorFilter'])$(id).addEventListener(id==='actorQuery'?'input':'change',()=>{actorPage=0;renderActorAdmin()});
$('actorPrev').onclick=()=>{actorPage--;renderActorAdmin()};$('actorNext').onclick=()=>{actorPage++;renderActorAdmin()};
$('actorReload').onclick=()=>run(async()=>{await refresh();$('actorListNotice').textContent='Actores actualizados.'});
$('actorCancel').onclick=closeActorEditor;$('actorDialog').addEventListener('cancel',e=>{e.preventDefault();closeActorEditor()});
$('actorPhotoUrl').addEventListener('input',()=>{resetActorImage();showActorPhoto($('actorPhotoUrl').value);actorAdminStatus('')});
$('actorFile').onchange=async()=>{
 const file=$('actorFile').files[0],epoch=++actorEpoch;actorData='';
 if(!file){actorProcessing=false;$('actorSave').disabled=false;showActorPhoto($('actorPhotoUrl').value||actorSelected?.manualPhoto||actorSelected?.photo);return}
 actorProcessing=true;$('actorSave').disabled=true;actorAdminStatus('Preparando fotografía…');let url;
 try{
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024)throw Error('Elegí JPG, PNG o WebP de hasta 15 MB.');
  url=URL.createObjectURL(file);const image=new Image();image.src=url;await image.decode();if(epoch!==actorEpoch)return;
  if(!image.naturalWidth||!image.naturalHeight)throw Error('Imagen inválida.');
  const scale=Math.min(1,900/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#101114';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  let data=canvas.toDataURL('image/jpeg',.86);if(data.length>1300000)data=canvas.toDataURL('image/jpeg',.66);if(data.length>1300000)throw Error('La fotografía optimizada supera el tamaño permitido.');
  actorData=data;$('actorPhotoUrl').value='';$('actorPhotoPreview').onerror=null;$('actorPhotoPreview').src=data;$('actorPhotoPreview').hidden=false;actorAdminStatus('Fotografía lista para guardar.');
 }catch(e){if(epoch===actorEpoch){$('actorFile').value='';actorAdminStatus(e.message);showActorPhoto(actorSelected?.manualPhoto||actorSelected?.photo)}}
 finally{if(url)URL.revokeObjectURL(url);if(epoch===actorEpoch){actorProcessing=false;$('actorSave').disabled=actorSaving}}
};
$('actorForm').onsubmit=e=>{e.preventDefault();saveActorPhoto(actorData?'upload':'url')};$('actorRemove').onclick=()=>saveActorPhoto('remove');

let distributorMode=false;
const distDialog=$('distDialog');
function clearDistKey(){
 $('distKey').value='';
 $('distLabel').hidden=$('distCopy').hidden=true;
}
function distributorAction(op){
 if(distributorMode||!key)return;
 const manual=op==='issue'&&$('distMode').value==='manual'?$('distManual').value:undefined;
 if(op==='issue'&&!confirm('¿Guardar la clave del distribuidor? La anterior dejará de funcionar.'))return;
 if(op==='revoke'&&!confirm('¿Revocar el acceso del distribuidor? Las cuentas se conservarán.'))return;
 run(async()=>{
  clearDistKey();
  if(!distDialog.open)distDialog.showModal();
  $('distIssue').disabled=$('distRevoke').disabled=true;
  $('distState').textContent='Consultando…';
  try{
   const r=await api('distributor',{op,manual});
   if(!distDialog.open)return;
   $('distState').textContent=r.active?'Perfil activo':'Sin clave activa';
   $('distIssue').textContent=r.active?'Reemplazar clave':'Guardar clave';
   $('distIssue').disabled=false;
   $('distRevoke').disabled=!r.active;
   if(r.token){
    $('distManual').value='';
    $('distKey').value=r.token;
    $('distLabel').hidden=$('distCopy').hidden=false;
   }
  }catch(e){$('distState').textContent=e.message;if(op!=='status')$('distIssue').disabled=$('distRevoke').disabled=false}
 });
}
$('distributor').onclick=()=>distributorAction('status');
$('distIssue').onclick=()=>distributorAction('issue');
$('distRevoke').onclick=()=>distributorAction('revoke');
$('distClose').onclick=()=>distDialog.close();
$('distMode').onchange=()=>{
 clearDistKey();
 $('distManualLabel').hidden=$('distMode').value!=='manual';
 if(!$('distManualLabel').hidden)$('distManual').focus();
};
distDialog.onclose=()=>{
 clearDistKey();$('distManual').value='';$('distMode').value='auto';$('distManualLabel').hidden=true;
};
$('distCopy').onclick=async()=>{
 $('distKey').select();
 try{await navigator.clipboard.writeText($('distKey').value);$('distState').textContent='Clave copiada.'}
 catch{$('distState').textContent='Copiá la clave seleccionada.'}
};

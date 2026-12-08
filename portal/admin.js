'use strict';
const $=id=>document.getElementById(id),form=$('movieForm');let key='',movies=[],editing='',busy=false,posterData='',posterPending=false,posterEpoch=0;
function status(t){$('message').textContent=t}
async function api(action,data={}){const r=await fetch('/api/admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,key,...data}),cache:'no-store'});const j=await r.json();if(!r.ok||!j.ok)throw Error(j.error||'Error de conexión');return j}
function node(tag,text){const n=document.createElement(tag);if(text!=null)n.textContent=text;return n}
async function run(fn){if(busy)return;busy=true;try{await fn()}catch(e){status(e.message)}finally{busy=false}}
let coverSupported=false,pending=[],catalogTab='pending',currentPending=null,tmdbAutomation={},editorEpoch=0;
function fold(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()}
function titleKey(s){return fold(s).replace(/[^a-z0-9]+/g,' ').trim()}
function genreList(value){const seen=new Set();return String(value||'').split(/[,;|·]+/).map(s=>s.trim().replace(/\s+/g,' ')).filter(s=>{const key=fold(s);if(!key||seen.has(key))return false;seen.add(key);return true})}
function matchesFilm(a,b){if(a.tmdbId&&b.tmdbId&&Number(a.tmdbId)===Number(b.tmdbId))return true;const ya=String(a.year||''),yb=String(b.year||'');if(ya&&yb&&ya!==yb)return false;const keys=new Set([a.title,a.original,...(a.aliases||[])].map(titleKey).filter(Boolean));return [b.title,b.original,...(b.aliases||[])].map(titleKey).filter(Boolean).some(x=>keys.has(x))}
const STANDARD=['Cine negro','Drama','Suspenso','Policial','Acción','Aventuras','Terror','Western','Ciencia ficción','Comedia','Romance','Bélico','Misterio','Fantasía','Histórico','Biográfico','Musical'];
function showGenres(value){const selected=genreList(value),chosen=new Set(selected.map(fold));$('genreOptions').replaceChildren();for(const g of STANDARD){const label=node('label'),input=node('input');input.type='checkbox';input.value=g;input.checked=chosen.has(fold(g));label.append(input,document.createTextNode(' '+g));$('genreOptions').append(label)}$('customGenres').value=selected.filter(g=>!STANDARD.some(s=>fold(s)===fold(g))).join(', ')}
function collectGenres(){return genreList([...$('genreOptions').querySelectorAll('input:checked')].map(n=>n.value).concat($('customGenres').value).join(', ')).join(', ')}
function setTab(tab){catalogTab=tab;render()}
for(const button of $('catalogTabs').querySelectorAll('button'))button.onclick=()=>setTab(button.dataset.state);
$('catalogSearch').oninput=render;
async function refresh(){const r=await api('list');movies=r.movies||[];pending=r.pending||[];tmdbAutomation=r.tmdbAutomation||{};coverSupported=r.playerCoverSupported===true;$('playerCover').disabled=!coverSupported;$('coverAvailability').hidden=coverSupported;render()}
function render(){
 const list=$('list'),available=pending.filter(p=>!movies.some(m=>matchesFilm(p,m))),drafts=movies.filter(m=>m.published!==true),published=movies.filter(m=>m.published===true);
 const sets={pending:available,draft:drafts,published},labels={pending:'Pendientes',draft:'Borradores',published:'Publicadas'};
 for(const b of $('catalogTabs').querySelectorAll('button')){b.textContent=labels[b.dataset.state]+' ('+sets[b.dataset.state].length+')';b.setAttribute('aria-pressed',String(b.dataset.state===catalogTab))}
 const q=fold($('catalogSearch').value),rows=sets[catalogTab].filter(m=>fold([m.title,m.original,m.director,m.year,m.genre,...(m.aliases||[])].join(' ')).includes(q));list.replaceChildren();$('catalogCount').textContent=rows.length+' fichas';
 if(!rows.length)list.append(node('p','No hay fichas en esta selección.'));
 for(const m of rows){const row=node('div');row.className='catalogRow';const title=node('div');title.append(node('strong',m.title),node('p',[m.original&&m.original!==m.title?m.original:'',m.year,m.director,m.genre].filter(Boolean).join(' · ')));const actions=node('div');actions.className='row-actions';
 const edit=node('button',catalogTab==='pending'?'Completar ficha':'Editar / Probar');edit.onclick=()=>show(m);actions.append(edit);
 if(catalogTab!=='pending'){const del=node('button','Eliminar ficha');del.onclick=()=>{if(confirm('¿Eliminar esta ficha del catálogo? No se borra el video original.'))run(async()=>{await api('delete',{id:m.id});if(editing===m.id)closeEditor();await refresh();status('Ficha eliminada.')})};actions.append(del)}
 row.append(title,actions);list.append(row)}
}

function show(m,warnings=[]){const epoch=++editorEpoch;currentPending=m.bankId?m:null;editing=m.id||'';form.reset();resetPoster();for(const n of form.elements){if(!n.name)continue;if(n.type==='checkbox')n.checked=m[n.name]===true;else n.value=m[n.name]??''}showGenres(m.genre);$('filmReference').hidden=!currentPending;$('originalTitle').textContent=currentPending?'Título original: '+currentPending.original:'';if(currentPending)$('imdbRef').href='https://www.imdb.com/find/?s=tt&q='+encodeURIComponent(currentPending.original+' '+currentPending.year);showPosterUrl();$('warnings').textContent=currentPending?(m.poster?'Agregá el enlace y publicá cuando esté listo.':'Agregá el enlace y la carátula si falta.')+' La ficha no es pública hasta que la publiques.':warnings.join(' ');stop();$('editor').hidden=false;$('editor').scrollIntoView({behavior:'smooth'});if(currentPending&&!m.poster&&tmdbAutomation.configured)lookupPendingPoster(m,epoch)}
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
function closeEditor(){editorEpoch++;resetPoster();stop();$('editor').hidden=true;editing='';currentPending=null}
function previewSource(raw){try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password)return null;let m;
if(['tokyvideo.com','www.tokyvideo.com'].includes(u.hostname)&&!u.port&&(m=u.pathname.match(/^\/(?:[a-z]{2}\/)?embed\/([1-9]\d{0,14})\/?$/i)))return ['iframe','https://www.tokyvideo.com/embed/'+m[1]];
if(['ok.ru','www.ok.ru'].includes(u.hostname)&&(m=u.pathname.match(/^\/(?:video|videoembed)\/(\d+)\/?$/)))return ['iframe','https://ok.ru/videoembed/'+m[1]];
if(u.hostname==='drive.google.com'){const id=u.pathname.match(/^\/file\/d\/([\w-]+)/)?.[1]||u.searchParams.get('id');if(!id||!/^[\w-]{10,}$/.test(id))return null;const out=new URL('https://drive.google.com/file/d/'+id+'/preview');if(u.searchParams.has('resourcekey'))out.searchParams.set('resourcekey',u.searchParams.get('resourcekey'));return ['iframe',out.href]}
if(u.hostname==='archive.org'){if(m=u.pathname.match(/^\/(?:details|embed)\/([\w.-]+)\/?$/))return ['iframe','https://archive.org/embed/'+m[1]];if(/^\/download\/.+\.(mp4|webm)$/i.test(u.pathname))return ['video',u.href]}
if(u.hostname==='mega.nz'&&/^\/(?:file|embed)\/[\w-]+$/.test(u.pathname)&&/^#[\w-]+$/.test(u.hash))return ['iframe','https://mega.nz'+u.pathname.replace('/file/','/embed/')+u.hash];
if(['dropbox.com','www.dropbox.com'].includes(u.hostname)&&/^\/(?:s|scl\/fi)\//.test(u.pathname)){u.searchParams.delete('dl');u.searchParams.set('raw','1');return ['video',u.href]}
}catch{}return null}
$('login').onsubmit=e=>{e.preventDefault();run(async()=>{key=$('key').value.trim();await refresh();$('key').value='';$('login').hidden=true;$('workspace').hidden=false;status(tmdbAutomation.upgradeRequired?'Sesión iniciada. Actualizá el Apps Script del catálogo para activar TMDB.':!tmdbAutomation.configured?'Sesión iniciada. TMDB todavía no está configurado.':!tmdbAutomation.active?'Sesión iniciada. Ejecutá installTmdbAutomation en Apps Script para autorizar la programación.':'Sesión iniciada.')})};
$('logout').onclick=()=>{key='';movies=[];pending=[];closeEditor();$('list').replaceChildren();$('workspace').hidden=true;$('login').hidden=false;status('Sesión cerrada.')};
$('import').onsubmit=e=>{e.preventDefault();run(async()=>{status('Buscando datos…');const r=await api('discover',{url:$('link').value});const old=movies.find(m=>m.url===r.movie.url);if(old){show(old);status('La película ya está en el catálogo.')}else{show(r.movie,r.warnings||[]);status('Ficha preparada.')} })};
form.onsubmit=e=>{e.preventDefault();if(posterPending){status('La imagen todavía se está procesando.');return}const published=e.submitter?.id==='publish';run(async()=>{const movie=getMovie(published);if(currentPending&&published&&!movie.poster&&!posterData)throw Error('Agregá una carátula antes de publicar esta ficha.');if(currentPending&&movies.some(m=>matchesFilm(currentPending,m)))throw Error('Esta película ya tiene una ficha guardada. Buscala en Borradores o Publicadas.');if(posterData){const check=await api('list');if(check.posterUploads!==true)throw Error('Primero actualizá la implementación de Apps Script para habilitar la carga de carátulas.')}await api('save',{movie,...(currentPending?{bankId:currentPending.bankId}:{}),...(posterData?{posterData}:{})});const wasPending=!!currentPending;closeEditor();await refresh();if(!wasPending)setTab(published?'published':'draft');status(published?'Película publicada.':'Borrador guardado.')})};
$('preview').onclick=()=>run(async()=>{let p=previewSource(form.elements.url.value);if(!p&&/^https:\/\/(?:www\.)?tokyvideo\.com\/(?:[a-z]{2}\/)?video\//i.test(form.elements.url.value.trim())){const raw=form.elements.url.value;status('Preparando reproductor Tokyvideo…');const result=await api('discover',{url:raw});if(form.elements.url.value!==raw)return;form.elements.url.value=result.movie.url;p=previewSource(result.movie.url);status('Reproductor preparado.')}if(!p){status('Enlace incompatible.');return}const n=node(p[0]);n.src=p[1];n.title=form.elements.title.value||'Vista previa';if(p[0]==='iframe'){n.allow='autoplay; fullscreen';n.allowFullscreen=true;n.referrerPolicy='no-referrer'}else{n.controls=true;n.playsInline=true}$('previewScreen').replaceChildren(n);$('previewBox').hidden=false;$('previewBox').scrollIntoView({behavior:'smooth'})});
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

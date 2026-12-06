'use strict';
const $=id=>document.getElementById(id),form=$('movieForm');let key='',movies=[],editing='',busy=false,posterData='',posterPending=false,posterEpoch=0;
function status(t){$('message').textContent=t}
async function api(action,data={}){const r=await fetch('/api/admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,key,...data}),cache:'no-store'});const j=await r.json();if(!r.ok||!j.ok)throw Error(j.error||'Error de conexión');return j}
function node(tag,text){const n=document.createElement(tag);if(text!=null)n.textContent=text;return n}
async function run(fn){if(busy)return;busy=true;try{await fn()}catch(e){status(e.message)}finally{busy=false}}
let coverSupported=false;
async function refresh(){const r=await api('list');movies=r.movies||[];coverSupported=r.playerCoverSupported===true;$('playerCover').disabled=!coverSupported;$('coverAvailability').hidden=coverSupported;render()}
function render(){const list=$('list');list.replaceChildren();if(!movies.length)list.append(node('p','No hay películas.'));for(const m of movies){const row=node('div');row.className='catalogRow';const title=node('div');title.append(node('strong',m.title),node('p',[m.year,m.provider,m.published?'Publicada':'Borrador'].filter(Boolean).join(' · ')));const actions=node('div');const edit=node('button','Editar / Probar');edit.onclick=()=>show(m);const del=node('button','Eliminar ficha');del.onclick=()=>{if(confirm('¿Eliminar esta ficha del catálogo? No se borra el video original.'))run(async()=>{await api('delete',{id:m.id});if(editing===m.id)closeEditor();await refresh();status('Ficha eliminada.')})};actions.append(edit,del);row.append(title,actions);list.append(row)}}
function show(m,warnings=[]){editing=m.id||'';form.reset();resetPoster();for(const n of form.elements){if(!n.name)continue;if(n.type==='checkbox')n.checked=m[n.name]===true;else n.value=m[n.name]??''}showPosterUrl();$('warnings').textContent=warnings.join(' ');stop();$('editor').hidden=false;$('editor').scrollIntoView({behavior:'smooth'})}
function getMovie(published){const m={id:editing,published};for(const n of form.elements){if(!n.name||n.disabled)continue;m[n.name]=n.type==='checkbox'?n.checked:n.value.trim()}return m}
function stop(){$('previewScreen').replaceChildren();$('previewBox').hidden=true}
function closeEditor(){resetPoster();stop();$('editor').hidden=true;editing=''}
function previewSource(raw){try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password)return null;let m;
if(['ok.ru','www.ok.ru'].includes(u.hostname)&&(m=u.pathname.match(/^\/(?:video|videoembed)\/(\d+)\/?$/)))return ['iframe','https://ok.ru/videoembed/'+m[1]];
if(u.hostname==='drive.google.com'){const id=u.pathname.match(/^\/file\/d\/([\w-]+)/)?.[1]||u.searchParams.get('id');if(!id||!/^[\w-]{10,}$/.test(id))return null;const out=new URL('https://drive.google.com/file/d/'+id+'/preview');if(u.searchParams.has('resourcekey'))out.searchParams.set('resourcekey',u.searchParams.get('resourcekey'));return ['iframe',out.href]}
if(u.hostname==='archive.org'){if(m=u.pathname.match(/^\/(?:details|embed)\/([\w.-]+)\/?$/))return ['iframe','https://archive.org/embed/'+m[1]];if(/^\/download\/.+\.(mp4|webm)$/i.test(u.pathname))return ['video',u.href]}
if(u.hostname==='mega.nz'&&/^\/(?:file|embed)\/[\w-]+$/.test(u.pathname)&&/^#[\w-]+$/.test(u.hash))return ['iframe','https://mega.nz'+u.pathname.replace('/file/','/embed/')+u.hash];
if(['dropbox.com','www.dropbox.com'].includes(u.hostname)&&/^\/(?:s|scl\/fi)\//.test(u.pathname)){u.searchParams.delete('dl');u.searchParams.set('raw','1');return ['video',u.href]}
}catch{}return null}
$('login').onsubmit=e=>{e.preventDefault();run(async()=>{key=$('key').value.trim();await refresh();$('key').value='';$('login').hidden=true;$('workspace').hidden=false;status('Sesión iniciada.')})};
$('logout').onclick=()=>{key='';movies=[];closeEditor();$('list').replaceChildren();$('workspace').hidden=true;$('login').hidden=false;status('Sesión cerrada.')};
$('import').onsubmit=e=>{e.preventDefault();run(async()=>{status('Buscando datos…');const r=await api('discover',{url:$('link').value});const old=movies.find(m=>m.url===r.movie.url);if(old){show(old);status('La película ya está en el catálogo.')}else{show(r.movie,r.warnings||[]);status('Ficha preparada.')} })};
form.onsubmit=e=>{e.preventDefault();if(posterPending){status('La imagen todavía se está procesando.');return}const published=e.submitter?.id==='publish';run(async()=>{const movie=getMovie(published);if(posterData){const check=await api('list');if(check.posterUploads!==true)throw Error('Primero actualizá la implementación de Apps Script para habilitar la carga de carátulas.')}await api('save',{movie,...(posterData?{posterData}:{})});closeEditor();await refresh();status(published?'Película publicada.':'Borrador guardado.')})};
$('preview').onclick=()=>{const p=previewSource(form.elements.url.value);if(!p){status('Enlace incompatible.');return}const n=node(p[0]);n.src=p[1];n.title=form.elements.title.value||'Vista previa';if(p[0]==='iframe'){n.allow='autoplay; fullscreen';n.allowFullscreen=true;n.referrerPolicy='no-referrer'}else{n.controls=true;n.playsInline=true}$('previewScreen').replaceChildren(n);$('previewBox').hidden=false;$('previewBox').scrollIntoView({behavior:'smooth'})};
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

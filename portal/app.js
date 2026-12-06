'use strict';
const $=id=>document.getElementById(id);
let movies=[],slot=null;
function https(s){try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u:null}catch{return null}}
function player(m){
 const u=https(m.url);if(!u)return null;
 if(m.provider==='okru'&&['ok.ru','www.ok.ru'].includes(u.hostname)){const id=u.pathname.match(/^\/(?:video|videoembed)\/([0-9]+)\/?$/)?.[1];if(id)return {type:'iframe',src:'https://ok.ru/videoembed/'+id};return null}
 if(m.provider==='drive'&&u.hostname==='drive.google.com'){
 const id=u.pathname.match(/^\/file\/d\/([\w-]+)/)?.[1]||u.searchParams.get('id');if(!id||!/^[\w-]{10,}$/.test(id))return null;const out=new URL('https://drive.google.com/file/d/'+id+'/preview');const key=u.searchParams.get('resourcekey');if(key)out.searchParams.set('resourcekey',key);return {type:'iframe',src:out.href}}
 if(m.provider==='archive'&&u.hostname==='archive.org'){
 const id=u.pathname.match(/^\/(?:details|embed)\/([\w.-]+)\/?$/)?.[1];if(id)return {type:'iframe',src:'https://archive.org/embed/'+id};if(/^\/download\/.+\.(mp4|webm)$/i.test(u.pathname))return {type:'video',src:u.href}}
 if(m.provider==='mega'&&u.hostname==='mega.nz'&&/^\/(?:file|embed)\/[\w-]+$/.test(u.pathname)&&/^#[\w-]+$/.test(u.hash))return {type:'iframe',src:'https://mega.nz'+u.pathname.replace('/file/','/embed/')+u.hash};
 if(m.provider==='dropbox'&&['www.dropbox.com','dropbox.com'].includes(u.hostname)&&/^\/(?:s|scl\/fi)\//.test(u.pathname)){u.searchParams.delete('dl');u.searchParams.set('raw','1');return {type:'video',src:u.href}}
 return null;
}
function el(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n}
function valid(m){return m&&typeof m.title==='string'&&m.title&&m.id&&player(m)}
function play(m,offset=0){
 const p=player(m);if(!p)return;const n=el(p.type);n.src=p.src;n.title=m.title;
 if(p.type==='iframe'){n.allow='autoplay; fullscreen';n.allowFullscreen=true;n.referrerPolicy='no-referrer'}else{n.controls=true;n.playsInline=true;n.preload='metadata';n.addEventListener('loadedmetadata',()=>{if(offset>0&&Number.isFinite(n.duration))n.currentTime=Math.min(offset,n.duration)},{once:true})}
 $('screen').replaceChildren(n);$('watchTitle').textContent=m.title;$('watchInfo').textContent=[m.year,m.director,m.genre,m.duration?m.duration+' min':'',m.synopsis,m.license].filter(Boolean).join(' · ');const rights=$('rights');const source=https(m.rightsSource);rights.hidden=!source;if(source)rights.href=source.href;else rights.removeAttribute('href');$('player').hidden=false;$('player').scrollIntoView({behavior:'smooth'});
}
function normalize(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}
function render(){
 const q=normalize($('search').value),g=$('genre').value,s=$('sort').value;
 const list=movies.filter(m=>(!g||m.genre===g)&&normalize([m.title,m.director,m.year,m.genre].join(' ')).includes(q));
 list.sort((a,b)=>s==='year'?(Number(a.year)||9999)-(Number(b.year)||9999):s==='title'?a.title.localeCompare(b.title,'es'):Number(!!b.featured)-Number(!!a.featured)||a.title.localeCompare(b.title,'es'));
 $('grid').replaceChildren();$('count').textContent=list.length+(list.length===1?' película':' películas');$('catalogState').hidden=list.length>0;$('status').textContent=list.length?'':movies.length?'No hay películas que coincidan con la búsqueda.':'La cartelera todavía no tiene películas publicadas.';$('retry').hidden=true;for(const b of $('genreTabs').children)b.setAttribute('aria-pressed',String(b.dataset.genre===g));
 for(const m of list){const card=el('article',null,'film'),poster=el('div',m.title,'poster'),details=el('div',null,'details');if(https(m.poster)){const img=el('img');img.src=m.poster;img.alt='Afiche de '+m.title;img.loading='lazy';img.onerror=()=>img.remove();poster.append(img)}poster.tabIndex=0;poster.setAttribute('role','button');poster.setAttribute('aria-label','Ver '+m.title);poster.onclick=()=>play(m);poster.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();play(m)}};details.append(el('h3',m.title),el('p',[m.year,m.genre,m.duration?m.duration+' min':''].filter(Boolean).join(' · ')),el('p',m.director||''));const b=el('button','Ver película','primary');b.onclick=()=>play(m);details.append(b);card.append(poster,details);$('grid').append(card)}
}
function schedule(){const list=movies.filter(m=>m.channel&&Number(m.duration)>0&&Number.isFinite(Number(m.duration))).sort((a,b)=>Number(a.order||0)-Number(b.order||0)||String(a.id).localeCompare(String(b.id)));const total=list.reduce((s,m)=>s+Number(m.duration)*60,0);slot=null;if(!total){$('scheduleText').textContent='Todavía no hay películas programadas.';$('channelPlay').hidden=true;return}let t=Math.floor(Date.now()/1000)%total;for(const m of list){const seconds=Number(m.duration)*60;if(t<seconds){slot={m,offset:t};break}t-=seconds}if(slot){$('scheduleText').textContent='En programación: '+slot.m.title+' · minuto '+Math.floor(slot.offset/60)+'. Los reproductores externos pueden iniciar desde el principio.';$('channelPlay').hidden=false}}
function feature(){const m=movies.find(x=>x.featured)||movies[0];if(!m)return;$('heroLabel').textContent='PELÍCULA DESTACADA';$('heroTitle').textContent=m.title;$('heroMeta').textContent=[m.year,m.genre,m.duration?m.duration+' min':'',m.director].filter(Boolean).join(' · ');$('heroSynopsis').textContent=m.synopsis||'Disponible en la cartelera de CineMATE.';$('heroPlay').hidden=false;$('heroPlay').onclick=()=>play(m);if(https(m.poster)){const img=$('heroImage');img.src=m.poster;img.hidden=false;img.onerror=()=>{img.hidden=true}}}
function genres(){const all=[...new Set(movies.map(m=>m.genre).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));$('genre').replaceChildren();$('genreTabs').replaceChildren();for(const g of ['',...all]){const title=g||'Todos los géneros',o=el('option',title);o.value=g;$('genre').append(o);const b=el('button',g||'Todas');b.dataset.genre=g;b.type='button';b.onclick=()=>{$('genre').value=g;render()};$('genreTabs').append(b)}}
async function init(){$('catalogState').hidden=false;$('retry').hidden=true;$('status').textContent='Cargando catálogo…';try{const r=await fetch('/api/catalog',{cache:'no-store'}),data=await r.json();if(!r.ok||!Array.isArray(data.movies))throw Error(data.error||'Respuesta inválida');movies=data.movies.filter(valid);genres();render();feature();schedule()}catch(e){$('catalogState').hidden=false;$('status').textContent='No se pudo conectar con el catálogo. '+e.message;$('retry').hidden=false;$('scheduleText').textContent='Programación no disponible temporalmente.';console.error(e)}}
$('retry').onclick=init;
for(const id of ['search','genre','sort'])$(id).addEventListener(id==='search'?'input':'change',render);
$('close').onclick=()=>{$('screen').replaceChildren();$('player').hidden=true;$('cartelera').scrollIntoView()};
$('channelPlay').onclick=()=>{schedule();if(slot)play(slot.m,slot.offset)};setInterval(schedule,15000);init();
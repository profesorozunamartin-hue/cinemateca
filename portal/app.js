'use strict';
const $=id=>document.getElementById(id),cfg=window.CINEMATECA_CONFIG||{};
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
function valid(m){return m&&typeof m.title==='string'&&m.title&&m.id&&m.license&&https(m.rightsSource)&&player(m)}
function play(m,offset=0){
 const p=player(m);if(!p)return;const n=el(p.type);n.src=p.src;n.title=m.title;
 if(p.type==='iframe'){n.allow='autoplay; fullscreen';n.allowFullscreen=true;n.referrerPolicy='no-referrer'}else{n.controls=true;n.playsInline=true;n.preload='metadata';n.addEventListener('loadedmetadata',()=>{if(offset>0&&Number.isFinite(n.duration))n.currentTime=Math.min(offset,n.duration)},{once:true})}
 $('screen').replaceChildren(n);$('watchTitle').textContent=m.title;$('watchInfo').textContent=[m.year,m.director,m.genre,m.duration?m.duration+' min':'',m.synopsis,m.license].filter(Boolean).join(' · ');$('external').href=m.url;$('rights').href=m.rightsSource;$('player').hidden=false;$('player').scrollIntoView({behavior:'smooth'});
}
function normalize(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}
function render(){
 const q=normalize($('search').value),g=$('genre').value,s=$('sort').value;
 const list=movies.filter(m=>(!g||m.genre===g)&&normalize([m.title,m.director,m.year,m.genre].join(' ')).includes(q));
 list.sort((a,b)=>s==='year'?(Number(a.year)||9999)-(Number(b.year)||9999):s==='title'?a.title.localeCompare(b.title,'es'):Number(!!b.featured)-Number(!!a.featured)||a.title.localeCompare(b.title,'es'));
 $('grid').replaceChildren();$('count').textContent=list.length+' películas';$('status').textContent=list.length?'':movies.length?'No hay coincidencias.':'La cartelera todavía no tiene películas publicadas.';
 for(const m of list){const card=el('article',null,'film'),poster=el('div',m.title,'poster'),details=el('div',null,'details');if(https(m.poster)){const img=el('img');img.src=m.poster;img.alt='Afiche de '+m.title;img.loading='lazy';img.onerror=()=>img.remove();poster.append(img)}details.append(el('h3',m.title),el('p',[m.year,m.genre,m.duration?m.duration+' min':''].filter(Boolean).join(' · ')),el('p',m.director||''));const b=el('button','Ver película','primary');b.onclick=()=>play(m);details.append(b);card.append(poster,details);$('grid').append(card)}
}
function schedule(){const list=movies.filter(m=>m.channel&&Number(m.duration)>0&&Number.isFinite(Number(m.duration))).sort((a,b)=>Number(a.order||0)-Number(b.order||0)||String(a.id).localeCompare(String(b.id)));const total=list.reduce((s,m)=>s+Number(m.duration)*60,0);slot=null;if(!total){$('scheduleText').textContent='Todavía no hay películas programadas.';$('channelPlay').hidden=true;return}let t=Math.floor(Date.now()/1000)%total;for(const m of list){const seconds=Number(m.duration)*60;if(t<seconds){slot={m,offset:t};break}t-=seconds}if(slot){$('scheduleText').textContent='En programación: '+slot.m.title+' · minuto '+Math.floor(slot.offset/60)+'. Los reproductores externos pueden iniciar desde el principio.';$('channelPlay').hidden=false}}
function jsonp(url){return new Promise((resolve,reject)=>{const u=https(url);if(!u||u.hostname!=='script.google.com'||!/^\/macros\/s\/[\w-]+\/exec$/.test(u.pathname))return reject(Error('URL de Apps Script inválida'));const name='cinemateca_'+Math.random().toString(36).slice(2);u.searchParams.set('callback',name);const script=el('script');let timer;const cleanup=()=>{clearTimeout(timer);script.remove();delete window[name]};window[name]=data=>{cleanup();resolve(data)};script.onerror=()=>{cleanup();reject(Error('Catálogo no disponible'))};timer=setTimeout(()=>{cleanup();reject(Error('Tiempo agotado'))},15000);script.src=u.href;document.head.append(script)})}
async function init(){try{const data=cfg.apiUrl?await jsonp(cfg.apiUrl):await fetch('./catalog.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()});if(!Array.isArray(data.movies))throw Error('Catálogo inválido');movies=data.movies.filter(valid);for(const g of [...new Set(movies.map(m=>m.genre).filter(Boolean))].sort()){const o=el('option',g);o.value=g;$('genre').append(o)}render();schedule()}catch(e){$('status').textContent='No se pudo cargar el catálogo. Revisá la configuración.';console.error(e)}}
for(const id of ['search','genre','sort'])$(id).addEventListener(id==='search'?'input':'change',render);
$('close').onclick=()=>{$('screen').replaceChildren();$('player').hidden=true;$('cartelera').scrollIntoView()};
$('channelPlay').onclick=()=>{schedule();if(slot)play(slot.m,slot.offset)};setInterval(schedule,15000);init();
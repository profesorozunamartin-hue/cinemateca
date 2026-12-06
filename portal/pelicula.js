'use strict';
const $=id=>document.getElementById(id);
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

let selected=null,media=null,mode='intro',external=false;
const text=(id,value)=>{$(id).textContent=value};
const meta=m=>[m.year,m.genre,m.duration?m.duration+' min':'',m.director].filter(Boolean).join(' · ');
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const genres=m=>new Set(normalize(m.genre).split(/\s*[,;/|]\s*/).filter(Boolean));
function matches(a,b){const x=genres(a);return [...genres(b)].some(g=>x.has(g))}
function related(m,list){
 const row=$('relatedMovies');row.replaceChildren();
 const same=list.filter(x=>String(x.id)!==String(m.id)&&matches(m,x));
 for(let i=0;i<Math.min(8,same.length);i++){const j=i+Math.floor(Math.random()*(same.length-i));[same[i],same[j]]=[same[j],same[i]]}
 for(const x of same.slice(0,8)){const a=document.createElement('a');a.className='related-card';a.href='pelicula.html?id='+encodeURIComponent(x.id);const poster=document.createElement('div');poster.className='poster';poster.textContent=x.title;if(https(x.poster)){const img=document.createElement('img');img.alt='';img.loading='lazy';img.src=x.poster;img.onerror=()=>img.remove();poster.append(img)}const title=document.createElement('p');title.textContent=x.title;a.append(poster,title);row.append(a)}
 $('relatedSection').dataset.available=String(same.length>0);
}
function setMode(next){
 mode=next;document.body.dataset.mode=next;
 $('movieIntro').hidden=next!=='intro';
 $('watchArea').hidden=next==='intro';
 $('pausedDetails').hidden=next!=='details';
 $('watchControls').hidden=next!=='playing';
 $('relatedSection').hidden=next==='playing'||$('relatedSection').dataset.available!=='true';
 if(next==='playing'){window.scrollTo({top:0,behavior:'instant'})}
}
function start(){
 if(media)return;const p=player(selected);if(!p)return;
 external=p.type==='iframe';media=document.createElement(p.type);media.title=selected.title;
 if(external){media.allow='autoplay; fullscreen; picture-in-picture';media.allowFullscreen=true;media.referrerPolicy='no-referrer';media.src=p.src}
 else{media.controls=true;media.playsInline=true;media.preload='metadata';media.src=p.src;
 media.addEventListener('play',()=>setMode('playing'));
 media.addEventListener('pause',()=>{if(mode!=='intro')setMode('details')});
 media.addEventListener('ended',()=>setMode('details'));
 }
 $('movieScreen').append(media);
 $('externalNote').hidden=!external;
 text('resumeMovie',external?'▶ Volver al reproductor':'▶ Reanudar');
 setMode('playing');
 if(!external)media.play().catch(()=>setMode('details'));
}
$('startMovie').onclick=start;
$('showDetails').onclick=()=>{if(!media)return;if(external){setMode('details')}else{media.pause();setMode('details')}};
$('resumeMovie').onclick=()=>{if(!media)return;setMode('playing');if(!external)media.play().catch(()=>setMode('details'))};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mode==='playing'&&!document.fullscreenElement){$('showDetails').click()}});
async function init(){
 try{
 const id=new URLSearchParams(location.search).get('id');if(!id)throw Error('No se indicó una película.');
 const r=await fetch('/api/catalog',{cache:'no-store'}),data=await r.json();if(!r.ok||!Array.isArray(data.movies))throw Error('No se pudo cargar el catálogo.');
 const list=data.movies.filter(m=>m&&m.id&&m.title&&player(m));selected=list.find(m=>String(m.id)===id);if(!selected)throw Error('Esta película no está disponible.');
 document.title=selected.title+' | CineMATE';
 for(const prefix of ['intro','paused']){text(prefix+'Title',selected.title);text(prefix+'Meta',meta(selected));text(prefix+'Synopsis',selected.synopsis||'')}
 if(https(selected.poster)){const img=$('moviePoster');img.onload=()=>img.hidden=false;img.onerror=()=>img.hidden=true;img.src=selected.poster;if(img.complete&&img.naturalWidth)img.hidden=false}
 related(selected,list);$('movieStatus').hidden=true;$('movieStage').hidden=false;setMode('intro');
 }catch(e){const status=$('movieStatus');status.textContent=e.message+' ';const a=document.createElement('a');a.href='./#cartelera';a.textContent='Volver al catálogo';status.append(a)}
}
init();

'use strict';
(()=>{
const sections={infantil:'Infantil',documentales:'Documentales'},kind=document.body.dataset.collection,home=!!document.getElementById('cartelera'),node=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n},norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),videoOk=s=>/^[\w-]{11}$/.test(s||''),playlistOk=s=>/^[\w-]{10,100}$/.test(s||''),art=id=>'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg';
const nav=document.querySelector('.header-menu'),series=nav?.querySelector('a[href="/series.html"]');
if(series){let last=series;for(const [key,label] of Object.entries(sections)){const a=node('a',key===kind?'collection-current':'',label);a.href='/'+key+'.html';if(key===kind)a.setAttribute('aria-current','page');last.after(a);last=a;}}
setupCatalogMenus();
if(!home&&!kind)return;
const networkOrder=['Nickelodeon','Cartoon Network','Fox Kids','Hanna-Barbera','Disney','Warner Channel','Marvel','Otros'];
const referenceOk=s=>s?.reference===true&&/^https:\/\/(?:www\.)?lacartoons\.com\/serie\/\d+\/?$/.test(s.source||'')&&networkOrder.includes(s.network);
const posterOk=s=>{try{const u=new URL(s);return u.protocol==='https:'&&['lacartoons.com','www.lacartoons.com'].includes(u.hostname)&&!u.username&&!u.password}catch{return false}};
const rowUrl=(s)=>'/'+s.section+'.html?id='+encodeURIComponent(s.slug);
function card(s){const article=node('article','film collection-card'),a=node('a','poster'),fallback=node('span','collection-fallback',s.title);a.href=rowUrl(s);a.setAttribute('aria-label','Ver '+s.title);a.append(fallback);if(videoOk(s.image)||(referenceOk(s)&&posterOk(s.poster))){const img=node('img','collection-art');img.src=videoOk(s.image)?art(s.image):s.poster;img.alt='';img.loading='lazy';img.decoding='async';img.onerror=()=>img.remove();a.append(img);}const info=node('div','details');info.append(node('h3','',s.title),node('p','',[s.reference?s.network:s.genre,s.reference?(s.year?String(s.year):'Ficha de referencia'):s.count>1?s.count+' episodios':s.minutes?s.minutes+' min':''].filter(Boolean).join(' · ')));article.append(a,info);return article}
function shelf(parent,label,rows,link){if(!rows.length)return;const section=node('section','catalog-shelf'),head=node('div','shelf-head'),actions=node('div','shelf-actions'),frame=node('div','shelf-frame'),rail=node('div','films shelf-rail'),prev=node('button','shelf-arrow shelf-prev','‹'),next=node('button','shelf-arrow shelf-next','›');rail.tabIndex=0;rail.setAttribute('aria-label',label);head.append(node('h3','shelf-title',label));if(link){const a=node('a','shelf-all','Ver todo');a.href=link;actions.append(a);head.append(actions)}rows.forEach(s=>rail.append(card(s)));const update=()=>{prev.hidden=rail.scrollLeft<=2;next.hidden=rail.scrollLeft>=rail.scrollWidth-rail.clientWidth-2};for(const [b,d] of [[prev,-1],[next,1]]){b.type='button';b.setAttribute('aria-label',(d<0?'Anterior: ':'Siguiente: ')+label);b.onclick=()=>rail.scrollBy({left:d*rail.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}rail.addEventListener('scroll',update,{passive:true});frame.append(rail,prev,next);section.append(head,frame);parent.append(section);requestAnimationFrame(update);if(typeof ResizeObserver==='function')new ResizeObserver(update).observe(rail)}
function groups(list){const map=new Map();for(const s of list){const g=s.network||s.genre?.split(' · ')[0]||'Más títulos';if(!map.has(g))map.set(g,[]);map.get(g).push(s)}return [...map.entries()].sort((a,b)=>{const ai=networkOrder.indexOf(a[0]),bi=networkOrder.indexOf(b[0]);if(ai>=0&&bi>=0)return ai-bi;if(ai>=0)return 1;if(bi>=0)return -1;return b[1].length-a[1].length||a[0].localeCompare(b[0],'es')})}
function detail(s){if(referenceOk(s)){referenceDetail(s);return}const box=document.getElementById('collectionDetail'),grid=document.getElementById('collectionGrid'),search=document.getElementById('collectionSearch');box.hidden=false;grid.hidden=true;search.parentElement.hidden=true;document.title=s.title+' | CineMATE';const back=node('a','shelf-all','‹ Volver a '+sections[kind]);back.href='/'+kind+'.html';const title=node('h2','collection-detail-title',s.title),info=node('p','hero-meta',[s.genre,s.publisher,s.count>1?s.count+' episodios':s.minutes?s.minutes+' min':''].filter(Boolean).join(' · ')),summary=node('p','hero-synopsis',s.synopsis||''),play=node('button','primary','▶ Reproducir'),screen=node('div','collection-screen');screen.hidden=true;box.append(back,title,info,summary,play,screen);const episodes=node('div','collection-episode-grid');const buttons=[];function start(i){const ep=s.episodes?.[i]||{},iframe=node('iframe');let url;if(videoOk(ep.id))url='https://www.youtube-nocookie.com/embed/'+ep.id+'?autoplay=1';else if(videoOk(s.video))url='https://www.youtube-nocookie.com/embed/'+s.video+'?autoplay=1';else if(playlistOk(s.playlist))url='https://www.youtube-nocookie.com/embed/videoseries?list='+encodeURIComponent(s.playlist)+'&index='+i+'&autoplay=1';else return;iframe.src=url;iframe.title=s.title;iframe.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';iframe.allowFullscreen=true;iframe.referrerPolicy='strict-origin-when-cross-origin';screen.replaceChildren(iframe);screen.hidden=false;buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));screen.scrollIntoView({block:'nearest',behavior:'smooth'})}play.onclick=()=>start(0);if(s.count>1){box.append(node('h3','','Episodios'));for(let i=0;i<s.count;i++){const ep=s.episodes?.[i]||{},b=node('button');b.type='button';b.setAttribute('aria-pressed','false');if(videoOk(ep.id)){const img=node('img');img.src=art(ep.id);img.alt='';img.loading='lazy';img.onerror=()=>img.remove();b.append(img)}b.append(node('strong','',ep.title||'Episodio '+(i+1)));b.onclick=()=>start(i);episodes.append(b);buttons.push(b)}box.append(episodes)}}
function referenceDetail(s){
 const box=document.getElementById('collectionDetail'),grid=document.getElementById('collectionGrid'),search=document.getElementById('collectionSearch');box.hidden=false;grid.hidden=true;search.parentElement.hidden=true;document.title=s.title+' | CineMATE';
 const back=node('a','shelf-all','‹ Volver a '+s.network);back.href='/infantil.html?grupo='+encodeURIComponent(s.network);
 const layout=node('div','collection-reference-layout');if(posterOk(s.poster)){const img=node('img','collection-reference-poster');img.src=s.poster;img.alt=s.title;img.onerror=()=>img.remove();layout.append(img)}
 const info=node('div');info.append(node('h2','collection-detail-title',s.title),node('p','hero-meta',[s.network,s.year?String(s.year):'',s.count>0?s.count+' episodios (según el catálogo)':''].filter(Boolean).join(' · ')),node('p','','Ficha de referencia. La reproducción dentro de CineMATE todavía no está disponible para este título. La clasificación por canal no garantiza que el contenido sea apto para todos los niños.'));
 const source=node('a','shelf-all','Consultar ficha de origen');source.href=s.source;source.target='_blank';source.rel='noopener noreferrer';info.append(source);layout.append(info);box.append(back,layout);
}
async function load(){const res=await fetch('/collections-data.json',{cache:'no-cache'});if(!res.ok)throw Error();const data=await res.json();const playable=data.items.filter(s=>s&&sections[s.section]&&typeof s.title==='string'&&/^[a-z0-9-]{1,150}$/.test(s.slug)&&Number.isInteger(s.count)&&s.count>0&&s.count<=2000&&(videoOk(s.video)||playlistOk(s.playlist)));if(kind!=='infantil')return playable;let refs=[];try{const r=await fetch('/cartoons-data.json',{cache:'no-cache'});if(r.ok){const d=await r.json();refs=d.items.filter(s=>referenceOk(s)&&s.section==='infantil'&&/^lacartoons-\d+$/.test(s.slug)&&typeof s.title==='string'&&s.title.trim())}}catch(_){}return [...playable,...refs]}
load().then(items=>{if(home){const parent=node('div','collection-home'),grid=document.getElementById('grid');for(const [key,label] of Object.entries(sections)){const rows=items.filter(s=>s.section===key);shelf(parent,label,rows.slice(0,20),'/'+key+'.html')}const visible=()=>{const browsing=parent.childElementCount&&grid.classList.contains('catalog-shelves')&&grid.querySelector('[data-shelf-key="recent"]')&&!document.body.classList.contains('film-detail')&&!document.body.classList.contains('catalog-filtered')&&document.getElementById('searchPanel').hidden;parent.hidden=!browsing;if(browsing&&parent.parentNode!==grid){grid.insertBefore(parent,grid.querySelector('.discovery-tail'));}};new MutationObserver(visible).observe(document.body,{attributes:true,attributeFilter:['class']});new MutationObserver(visible).observe(document.getElementById('searchPanel'),{attributes:true,attributeFilter:['hidden']});new MutationObserver(visible).observe(grid,{childList:true,attributes:true,attributeFilter:['class']});visible();return}const grid=document.getElementById('collectionGrid'),status=document.getElementById('collectionStatus'),search=document.getElementById('collectionSearch'),list=items.filter(s=>s.section===kind),params=new URLSearchParams(location.search),id=params.get('id'),group=params.get('grupo');if(kind==='infantil'&&!id&&list.some(referenceOk)){const note=node('p','collection-reference-note','Dibujos clásicos: catálogo de referencia por canal. Algunos títulos son para adolescentes o adultos.');grid.before(note)}if(id){const s=list.find(x=>x.slug===id);if(s){status.hidden=true;detail(s);return}status.textContent='Título no disponible.';return}function render(){grid.replaceChildren();const q=norm(search.value),filtered=list.filter(s=>(!group||(s.network||s.genre?.split(' · ')[0]||'Más títulos')===group)&&norm([s.title,s.genre,s.publisher,s.network].join(' ')).includes(q));status.hidden=!!filtered.length;status.textContent='No se encontraron títulos.';if(q||group){grid.className='films';filtered.forEach(s=>grid.append(card(s)))}else{grid.className='catalog-shelves';for(const [name,rows] of groups(filtered))shelf(grid,name,rows.slice(0,20),'/'+kind+'.html?grupo='+encodeURIComponent(name))}}search.oninput=render;if(group){const a=node('a','shelf-all','‹ Ver todas las categorías');a.href='/'+kind+'.html';grid.before(a)}render()}).catch(()=>{const status=document.getElementById('collectionStatus');if(status)status.textContent='No se pudo cargar el catálogo.'});

function setupCatalogMenus(){
 if(!nav)return;
 const definitions=[['series','Series','Todas las series'],['infantil','Infantil','Todo Infantil'],['documentales','Documentales','Todos los documentales']];
 let openMenu=null;
 const seriesNorm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  function groupSeries(list){
  const definitions=[
   ['argentinas','Series argentinas',s=>s.country==='Argentina'],
   ['internacionales','Series internacionales',s=>Boolean(s.country)&&s.country!=='Argentina'],
   ['drama','Drama',s=>/\bdrama\b|dramatic/.test(seriesNorm(s.genre))],
   ['comedia','Comedia',s=>/comedia|humor|sitcom/.test(seriesNorm(s.genre))],
   ['policial','Policial',s=>/\bpolicial\b/.test(seriesNorm(s.genre))],
   ['suspenso','Suspenso y misterio',s=>/suspenso|misterio/.test(seriesNorm(s.genre))],
   ['telenovela','Telenovelas',s=>/\btelenovela\b/.test(seriesNorm(s.genre))],
   ['juvenil','Juveniles y familiares',s=>/juvenil|familiar/.test(seriesNorm(s.genre))],
   ['aventuras','Acción y aventuras',s=>/accion|aventuras/.test(seriesNorm(s.genre))],
   ['historia','Históricas y de época',s=>/historic|epoca/.test(seriesNorm(s.genre))],
   ['fantastico','Fantasía',s=>/fantastic|fantasia/.test(seriesNorm(s.genre))],
   ['unitarios','Miniseries y unitarios',s=>/miniserie|unitario/.test(seriesNorm(s.genre))]
  ];
  const result=definitions.map(([key,title,test])=>({key,title,items:list.filter(test)})).filter(g=>g.items.length);
  const classified=new Set(result.slice(2).flatMap(g=>g.items.map(s=>s.slug)));
  const other=list.filter(s=>!classified.has(s.slug));
  if(other.length)result.push({key:'otras',title:'Más series y programas',items:other});
  return result;
 }

 const json=async path=>{const r=await fetch(path,{cache:'no-cache'});if(!r.ok)throw Error();return r.json()};
 let seriesPromise=null,collectionsPromise=null,cartoonsPromise=null;
 function memoSeries(){return seriesPromise||(seriesPromise=json('/series-data.json').catch(e=>{seriesPromise=null;throw e}))}
 function memoCollections(){return collectionsPromise||(collectionsPromise=json('/collections-data.json').catch(e=>{collectionsPromise=null;throw e}))}
 function memoCartoons(){return cartoonsPromise||(cartoonsPromise=json('/cartoons-data.json').catch(e=>{cartoonsPromise=null;throw e}))}
 async function categories(key){
  if(key==='series'){
   const data=await memoSeries(),valid=(data.series||[]).filter(s=>s&&s.slug!=='el-puntero'&&typeof s.title==='string'&&s.playlist&&Number.isInteger(s.count)&&s.count>=1&&s.count<=2000);
   return groupSeries([{slug:'el-puntero',country:'Argentina',genre:'Drama político'},...valid]).map(g=>[g.key,g.title]);
  }
  const data=await memoCollections();
  let items=(data.items||[]).filter(s=>s&&s.section===key&&typeof s.title==='string'&&Number.isInteger(s.count)&&s.count>=1&&s.count<=2000&&(videoOk(s.video)||playlistOk(s.playlist)));
  if(key==='infantil'){try{const d=await memoCartoons();items=items.concat((d.items||[]).filter(s=>s&&s.section==='infantil'&&s.reference===true&&['Nickelodeon','Cartoon Network','Fox Kids','Hanna-Barbera','Disney','Warner Channel','Marvel','Otros'].includes(s.network)&&/^https:\/\/(?:www\.)?lacartoons\.com\/serie\/\d+\/?$/.test(s.source||'')&&typeof s.title==='string'&&s.title.trim()))}catch(_){}}
  const counts=new Map(),order=['Nickelodeon','Cartoon Network','Fox Kids','Hanna-Barbera','Disney','Warner Channel','Marvel','Otros'];
  for(const s of items){const name=s.network||s.genre?.split(' · ')[0]||'Más títulos';counts.set(name,(counts.get(name)||0)+1)}
  return [...counts.keys()].sort((a,b)=>{const ai=order.indexOf(a),bi=order.indexOf(b);if(ai>=0&&bi>=0)return ai-bi;if(ai>=0)return 1;if(bi>=0)return -1;return counts.get(b)-counts.get(a)||a.localeCompare(b,'es')}).map(g=>[g,g]);
 }
 function close(focus=false){if(!openMenu)return;const m=openMenu;openMenu=null;m.panel.hidden=true;m.toggle.setAttribute('aria-expanded','false');if(focus)m.toggle.focus({preventScroll:true})}
 for(const [key,label,allLabel] of definitions){
  const href='/'+key+'.html',link=nav.querySelector('a[href="'+href+'"]');
  if(!link||link.closest('.collection-menu'))continue;
  const wrap=node('div','genre-menu cm-movie-menu collection-menu'),toggle=node('button','header-link'),panel=node('div','genre-menu-panel collection-menu-panel');
  link.before(wrap);wrap.append(link,toggle,panel);
  panel.id='cmMenu-'+key;panel.hidden=true;panel.setAttribute('aria-label','Categorías de '+label);
  toggle.type='button';toggle.setAttribute('aria-label','Elegir categoría de '+label);toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',panel.id);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','m6 9 6 6 6-6');svg.append(path);toggle.append(svg);
  const active=location.pathname===href?new URLSearchParams(location.search).get('grupo')||'':null;
  function option(value,title){const a=node('a','genre-choice',title);a.href=href+(value?'?grupo='+encodeURIComponent(value):'');if(active===value)a.setAttribute('aria-current','page');return a}
  const state={wrap,toggle,panel};let ready=false,loading=false;panel.append(option('',allLabel));
  async function fill(){if(ready||loading)return;loading=true;const status=node('span','collection-menu-status','Cargando categorías…');panel.append(status);try{const entries=await categories(key);for(const [value,title] of entries)panel.append(option(value,title));ready=true;status.remove()}catch(_){status.textContent='No se pudieron cargar las categorías.';const retry=node('button','genre-choice','Reintentar');retry.type='button';retry.onclick=()=>{status.remove();retry.remove();fill()};panel.append(retry)}finally{loading=false}}
  toggle.addEventListener('click',()=>{if(openMenu===state){close();return}close();const movieToggle=document.getElementById('genreToggle'),moviePanel=document.getElementById('genreMenu');if(movieToggle&&moviePanel&&!moviePanel.hidden)movieToggle.click();openMenu=state;panel.hidden=false;toggle.setAttribute('aria-expanded','true');fill();});
  panel.addEventListener('click',e=>{if(e.target.closest('a'))close()});
 }
 document.addEventListener('pointerdown',e=>{if(openMenu&&!openMenu.wrap.contains(e.target))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&openMenu){e.preventDefault();close(true)}});
}
})();

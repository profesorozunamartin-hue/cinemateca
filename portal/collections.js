
'use strict';
(()=>{
const sections={infantil:'Infantil',documentales:'Documentales',musica:'Música'},kind=document.body.dataset.collection,home=!!document.getElementById('cartelera'),node=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n},norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),videoOk=s=>/^[\w-]{11}$/.test(s||''),playlistOk=s=>/^[\w-]{10,100}$/.test(s||''),art=id=>'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg';
const nav=document.querySelector('.header-menu'),series=nav?.querySelector('a[href="/series.html"]');
if(series){let last=series;for(const [key,label] of Object.entries(sections)){const existing=nav.querySelector('a[href="/'+key+'.html"]');if(existing){last=existing;continue}const a=node('a',key===kind?'collection-current':'',label);a.href='/'+key+'.html';if(key===kind)a.setAttribute('aria-current','page');last.after(a);last=a;}}
const catalogRequests=new Map();
const embeddedCatalog=(()=>{try{const data=JSON.parse(document.getElementById('collectionInitial')?.textContent||'null');return Array.isArray(data?.items)&&data.items.length?data:null}catch(_){return null}})();
function catalogJSON(path){if(catalogRequests.has(path))return catalogRequests.get(path);const promise=(async()=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);try{const r=await (window.CineMATECache?.request||fetch)(path,{cache:'default',signal:controller.signal});if(!r.ok)throw Error('HTTP '+r.status);return await (window.CineMATECache?.readJSON?.(r)??r.json())}finally{clearTimeout(timer)}})();catalogRequests.set(path,promise);promise.catch(()=>{if(catalogRequests.get(path)===promise)catalogRequests.delete(path)});return promise}
const networkOrder=['Nickelodeon','Cartoon Network','Fox Kids','Hanna-Barbera','Disney','Warner Channel','Marvel','Otros'];
const directOk=s=>s?.directOk===true&&s.provider==='okru'&&sections[s.section]&&Array.isArray(s.episodes)&&s.episodes.length===s.count&&s.episodes.every(e=>/^\d{1,20}$/.test(e.id)&&Number.isInteger(e.season)&&typeof e.title==='string');
const referenceOk=s=>directOk(s)||s?.reference===true&&/^https:\/\/(?:www\.)?lacartoons\.com\/serie\/\d+\/?$/.test(s.source||'')&&networkOrder.includes(s.network);
const isKidsAnime=s=>window.CMDiscover?.childAnime?.(s)===true;
const unavailableMarvel=new Set(["lacartoons-391","lacartoons-211","lacartoons-213","lacartoons-170","lacartoons-390","lacartoons-210"]);
const selectedNickelodeon=new Set(["lacartoons-446","lacartoons-199","lacartoons-370","lacartoons-448","lacartoons-191","lacartoons-445","lacartoons-364","lacartoons-399","lacartoons-367","lacartoons-198","lacartoons-167","lacartoons-454","lacartoons-151","lacartoons-155","lacartoons-138","lacartoons-200","lacartoons-447","lacartoons-154","lacartoons-149"]);
const selectedOtros=new Set(["lacartoons-495","lacartoons-511","lacartoons-508","lacartoons-247","lacartoons-248","lacartoons-499","lacartoons-301","lacartoons-288","lacartoons-506","lacartoons-289","lacartoons-232","lacartoons-246","lacartoons-243","lacartoons-241","lacartoons-430","lacartoons-245","lacartoons-509","lacartoons-504","lacartoons-436","lacartoons-431","lacartoons-505","lacartoons-250","lacartoons-234","lacartoons-429","lacartoons-496","lacartoons-489","lacartoons-331","lacartoons-516","lacartoons-328","lacartoons-326","lacartoons-497","lacartoons-432","lacartoons-507","lacartoons-493","lacartoons-514","lacartoons-434","lacartoons-287","lacartoons-513","lacartoons-302","lacartoons-271","lacartoons-330","lacartoons-235","lacartoons-244","lacartoons-272","lacartoons-273","lacartoons-274","lacartoons-433","lacartoons-324","lacartoons-498","lacartoons-323","lacartoons-392","lacartoons-490","lacartoons-428","lacartoons-327"]);
const selectedWarner=new Set(["lacartoons-230","lacartoons-266","lacartoons-126","lacartoons-228","lacartoons-172","lacartoons-127","lacartoons-134","lacartoons-229","lacartoons-128","lacartoons-427","lacartoons-130","lacartoons-186"]);
const posterOk=s=>{try{const u=new URL(s);return u.protocol==='https:'&&['lacartoons.com','www.lacartoons.com'].includes(u.hostname)&&!u.username&&!u.password}catch{return false}};
// Keep the original collection detail and episode URLs for these series.
window.CMAnimeSeries=async function(){
 const [base,extra]=await Promise.all([
  catalogJSON('/collections-data.json').then(playableItems).catch(()=>[]),
  catalogJSON('/cartoons-data.json').then(otrosItems).catch(()=>[])
 ]);
 return [...base,...extra].filter(isKidsAnime).map(s=>({
  ...s,section:'series',collectionAnime:true,genre:/anime/i.test(s.genre)?s.genre:'Anime',
  poster:videoOk(s.image)?art(s.image):posterOk(s.poster)?s.poster:''
 }));
};
if(kind==='infantil'&&new URLSearchParams(location.search).get('grupo')==='Anime'){
 location.replace('/series.html?grupo=coleccion-anime');return;
}
setupCatalogMenus();
if(!home&&!kind)return;
const nickelodeonReview=kind==='infantil'&&new URLSearchParams(location.search).get('revision')==='nickelodeon';
let continuityCollections=[];
const collectionSeen=new Set();try{for(const key of JSON.parse(sessionStorage.getItem('cm-continuity-collections')||'[]'))collectionSeen.add(String(key))}catch(_){}
function rememberCollection(s){collectionSeen.add(s.section+':'+s.slug);try{sessionStorage.setItem('cm-continuity-collections',JSON.stringify([...collectionSeen]))}catch(_){}}
function nextCollection(s){
 if(!['documentales','musica'].includes(s.section))return null;
 const pool=continuityCollections.filter(x=>x.section===s.section&&x.slug!==s.slug&&!referenceOk(x)&&!collectionSeen.has(x.section+':'+x.slug)&&(videoOk(x.video)||playlistOk(x.playlist)));
 const artist=x=>norm(String(x.publisher||'').split(' · ')[0]),genre=x=>norm(x.originalGenre||x.genre);
 const sameArtist=s.section==='musica'&&artist(s)?pool.filter(x=>artist(x)===artist(s)):[],related=pool.filter(x=>genre(x)&&genre(x).split(/[·,;|]/).some(g=>g.trim()&&genre(s).includes(g.trim())));
 const choices=sameArtist.length?sameArtist:related.length?related:pool;return choices.length?choices[Math.floor(Math.random()*choices.length)]:null;
}
const rowUrl=(s)=>'/'+s.section+'.html?id='+encodeURIComponent(s.slug)+'&v=2'+(nickelodeonReview&&s.reference?'&revision=nickelodeon':'');
function setYoutubeArt(img,id,priority=false,success=()=>{},failure=()=>img.remove()){
 if(!videoOk(id)){failure();return}
 if(!priority&&window.CineMATEMobileCatalog){
  img.alt='';img.loading='lazy';img.decoding='async';img.draggable=false;
  window.CineMATEArt.set(img,'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg',[],success,failure);return;
 }
 const variants=['maxresdefault.jpg','sddefault.jpg','hqdefault.jpg'];let i=0;
 img.alt='';img.loading=priority?'eager':'lazy';img.decoding='async';img.fetchPriority=priority?'high':'auto';img.draggable=false;
 function next(){if(++i>=variants.length){img.onload=img.onerror=null;failure();return}img.src='https://i.ytimg.com/vi/'+id+'/'+variants[i]}
 img.onload=()=>{if(img.naturalWidth<(i===0?1280:i===1?640:300)||img.naturalHeight<(i===0?720:i===1?360:180)){next();return}success()};img.onerror=next;
 const first='https://i.ytimg.com/vi/'+id+'/'+variants[i];
 if(!window.CineMATEPoster?.(img,first))img.src=first;
}
function editorialPoster(s,hero=false){if(hero&&s.backdrop)return s.backdrop;if(s.manualPoster&&s.poster)return s.poster;if(s.slug==='grandes-conciertos')return "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTRR4MrSbznA7Cv4IqZYmg5oXZk_hX3GPWpb2EoAwKDwQ&s=10";if(s.slug==='gustavo-cerati-1959')return "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTw3HXFalXh7BbXJb3iOwyScMEHOGuduwSJtQwFt8n3FOfY1K7V_mZINJk&s=10";if(s.slug==='debate-foucault-chomsky')return '/featured/foucault-chomsky-'+(hero?'hero':'poster')+'.webp';if(s.slug==='borges-por-piglia')return 'https://www.cadena3.com/admin/playerswf/fotos/ARCHI_896471.jpg';if(s.slug==="el-rati-horror-show")return hero?"https://aquafilms.com.ar/wp-content/uploads/2014/03/img-fernando-carrera01.jpg":"https://aquafilms.com.ar/wp-content/uploads/2014/03/ERHS-400x600.jpg";return s.slug==="los-maestros-del-pensamiento-tomas-abraham"?'/featured/abraham-'+(hero?'hero':'poster')+'.webp':''}
function setCollectionArt(img,s,priority=false){
 const custom=editorialPoster(s,priority);
 if(s.slug==='banglades-se-hunde-millones-obligados-a-huir'){
  setYoutubeArt(img,s.image,priority,()=>{},()=>{img.onload=null;img.onerror=()=>{img.onerror=null;img.src='https://static.dw.com/image/18858503_605.webp';};img.src='https://i.ytimg.com/vi_webp/'+s.image+'/mqdefault.webp';});return;
 }
 if(!custom){setYoutubeArt(img,s.image,priority);return}
 img.alt='';img.loading=priority?'eager':'lazy';img.decoding='async';img.fetchPriority=priority?'high':'auto';img.draggable=false;
 img.onerror=()=>{img.onerror=null;if(videoOk(s.image))setYoutubeArt(img,s.image,priority);else img.remove()};
 img.src=custom;
}
const pendingArt=new WeakMap();
const artObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const e of entries){if(!e.isIntersecting)continue;artObserver.unobserve(e.target);e.target.cmLoadPoster?.()}},{rootMargin:window.CineMATEMobileCatalog?.light?'160px 64px':window.CineMATEMobileCatalog?'340px 180px':'220px 160px',threshold:0}):null;
function queueArt(target,work){if(!artObserver){work();return}pendingArt.set(target,work);target.cmLoadPoster=()=>{artObserver.unobserve(target);const load=pendingArt.get(target);pendingArt.delete(target);delete target.cmLoadPoster;if(target.isConnected&&load)load()};artObserver.observe(target)}
// Keep the live Infantil shelves mounted when opening a title.
function enableKidsDetails(grid,list,search){
 const box=document.getElementById('collectionDetail'),heading=document.querySelector('.series-heading');
 const title=document.title;
 let originCard=null,top=0,opened=false;
 function clear(){
  const screen=box.querySelector('.collection-screen');
  if(screen)window.CineMATEContinuity?.reset(screen);
  box.cmDispose?.();box.cmDispose=null;
  box.replaceChildren();box.hidden=true;
 }
 function show(item){
  clear();opened=true;detail(item);
  window.scrollTo({top:0,behavior:'instant'});
  const heading=box.querySelector('h1');
  if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}
 }
 function restore(){
  if(!opened)return;
  clear();opened=false;document.title=title;
  grid.hidden=false;search.parentElement.hidden=false;if(heading)heading.hidden=false;
  originCard?.focus({preventScroll:true});
  window.scrollTo({top,behavior:'instant'});
 }
 const bySlug=new Map(list.map(item=>[item.slug,item]));
 function open(e){
  const link=e.target.closest('a[href]');
  if(!link||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||link.target)return;
  const url=new URL(link.href);
  if(url.origin!==location.origin||url.pathname!=='/infantil.html')return;
  const item=bySlug.get(url.searchParams.get('id'));
  if(!item)return;
  if(!opened){originCard=link;top=window.scrollY}
  const state={cmKidsDetail:item.slug};
  try{history[opened?'replaceState':'pushState'](state,'',url.href)}catch{return}
  e.preventDefault();show(item);
 }
 // Tapping the current section again should not reload the whole site.
 nav?.querySelector('a[href="/infantil.html"]')?.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
  if(opened){e.preventDefault();history.back();return}
  if(location.search)return;
  e.preventDefault();
  if(search.value){search.value='';search.dispatchEvent(new Event('input'))}
  window.scrollTo({top:0,behavior:'instant'});
 });
 grid.addEventListener('click',open);
 box.addEventListener('click',open);
 window.addEventListener('popstate',e=>{
  const item=bySlug.get(e.state?.cmKidsDetail);
  if(item)show(item);else restore();
 });
}
function mobileCollectionPoster(a,fallback,s){
 // Keep the local icon visible until a valid cover is ready, even on a slow connection.
 fallback.textContent='';
 fallback.setAttribute('aria-hidden','true');
 fallback.style.background='center / 46% auto no-repeat url("/mate-transparent-icon.webp") #103531';
 queueArt(a,()=>{
  const custom=editorialPoster(s);
  const sources=custom?[custom]:[];
  if(videoOk(s.image)){
   const base='https://i.ytimg.com/vi/'+s.image+'/';
   sources.push(base+'hqdefault.jpg',base+'mqdefault.jpg',base+'sddefault.jpg',
    'https://i.ytimg.com/vi_webp/'+s.image+'/mqdefault.webp');
  }
  if(s.slug==='banglades-se-hunde-millones-obligados-a-huir')sources.push('https://static.dw.com/image/18858503_605.webp');
  const img=node('img','collection-art');
  img.alt='';img.decoding='async';img.draggable=false;
  let i=0;
  function next(){
   if(i>=sources.length){img.onload=img.onerror=null;return}
   img.src=sources[i++];
  }
  img.onerror=next;
  img.onload=()=>{
   if(sources[i-1]!==custom&&(img.naturalWidth<300||img.naturalHeight<160)){next();return}
   img.onerror=img.onload=null;
   fallback.replaceWith(img);
  };
  next();
 });
}
function card(s){const article=node('article','film collection-card'),a=node('a','poster'),fallback=node('span','collection-fallback',s.title);if(s.slug==='los-maestros-del-pensamiento-tomas-abraham')article.classList.add('collection-abraham');if(s.slug==='el-rati-horror-show')article.classList.add('collection-rati');a.href=rowUrl(s);a.setAttribute('aria-label','Ver '+s.title);a.append(fallback);
 if(window.CineMATEMobileCatalog&&(s.section==='documentales'||s.section==='musica')){
  mobileCollectionPoster(a,fallback,s);
 }else if(s.section==='infantil'&&!editorialPoster(s)&&videoOk(s.image)){
  const img=node('img','collection-art');img.alt='';img.decoding='async';img.draggable=false;
  a.append(img);
  queueArt(a,()=>{
   const base='https://i.ytimg.com/vi/'+s.image+'/';
   const sources=[base+'hqdefault.jpg',base+'mqdefault.jpg','https://i.ytimg.com/vi_webp/'+s.image+'/hqdefault.webp',base+'sddefault.jpg'];
   let i=0;
   const next=()=>{if(i<sources.length)img.src=sources[i++];else window.CineMATEArt.missing(a,s.title)};
   img.onerror=next;img.onload=()=>{if(img.naturalWidth<300||img.naturalHeight<160)next()};
   next();
  });
 }else if(editorialPoster(s)||videoOk(s.image)||(referenceOk(s)&&posterOk(s.poster))){const img=node('img','collection-art');a.append(img);queueArt(a,()=>{if(editorialPoster(s)||videoOk(s.image)){setCollectionArt(img,s)}else{img.alt='';img.loading='lazy';img.decoding='async';window.CineMATEArt.set(img,s.poster,[],undefined,()=>window.CineMATEArt.missing(a,s.title))}})}const info=node('div','details');info.append(node('h3','',s.title),node('p','',[s.reference?s.network:s.genre,s.reference?(s.year?String(s.year):'Ficha de referencia'):s.dynamicPlaylist?'':s.count>1?s.count+' episodios':s.minutes?s.minutes+' min':''].filter(Boolean).join(' · ')));article.append(a,info);return article}
function shelf(parent,label,rows,link){if(!rows.length)return;const section=node('section','catalog-shelf'),head=node('div','shelf-head'),actions=node('div','shelf-actions'),frame=node('div','shelf-frame'),rail=node('div','films shelf-rail'),prev=node('button','shelf-arrow shelf-prev','‹'),next=node('button','shelf-arrow shelf-next','›');rail.tabIndex=0;rail.setAttribute('aria-label',label);const heading=node('h3','shelf-title',label);if(link){const categoryLink=node('a','shelf-category-link',label);categoryLink.href=link;heading.replaceChildren(categoryLink)}head.append(heading);rows.forEach(s=>rail.append(card(s)));const update=()=>{prev.hidden=rail.scrollLeft<=2;next.hidden=rail.scrollLeft>=rail.scrollWidth-rail.clientWidth-2};for(const [b,d] of [[prev,-1],[next,1]]){b.type='button';b.setAttribute('aria-label',(d<0?'Anterior: ':'Siguiente: ')+label);b.onclick=()=>window.CineMATESlideShelf(rail,d*rail.clientWidth)}rail.addEventListener('scroll',update,{passive:true});frame.append(rail,prev,next);section.append(head,frame);parent.append(section);window.CineMATEArt?.prime?.(rail);requestAnimationFrame(update);if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(update);observer.observe(rail);section.cmDispose=()=>observer.disconnect()}return section}
function tagsFor(s){return s.panelGenres?.length?[...new Set([s.network,...s.panelGenres].filter(Boolean))]:[s.network||s.genre?.split(' · ')[0]||'Más títulos']}
function networkGroups(list){const map=new Map();for(const s of list)for(const g of tagsFor(s)){if(!map.has(g))map.set(g,[]);map.get(g).push(s)}return [...map.entries()].sort((a,b)=>{const ai=networkOrder.indexOf(a[0]),bi=networkOrder.indexOf(b[0]);if(ai>=0&&bi>=0)return ai-bi;if(ai>=0)return 1;if(bi>=0)return -1;return b[1].length-a[1].length||a[0].localeCompare(b[0],'es')})}
function detail(s){
 const singleOk=s.section==='documentales'&&s.count===1&&directOk(s);
 if(!singleOk&&referenceOk(s)){referenceDetail(s);return}
 let seasonIndex=0;
 if(Array.isArray(s.officialSeasons)&&s.officialSeasons.length){
  seasonIndex=Math.min(s.officialSeasons.length-1,Math.max(0,(Number(new URLSearchParams(location.search).get('temporada'))||1)-1));
  seasonIndex=Math.floor(seasonIndex);
  const selected=s.officialSeasons[seasonIndex];
  s={...s,...selected,episodes:selected.episodes||[],video:'',dynamicPlaylist:true,playlistZeroBased:true};
 }
 const box=document.getElementById('collectionDetail'),grid=document.getElementById('collectionGrid'),search=document.getElementById('collectionSearch');box.hidden=false;grid.hidden=true;search.parentElement.hidden=true;document.title=s.title+' | CineMATE';
 const heading=document.querySelector('.series-heading');if(heading)heading.hidden=true;
 const intro=node('div','collection-intro'),copy=node('div','collection-intro-copy'),title=node('h1','collection-detail-title',s.title),info=node('p','hero-meta',[s.genre,s.publisher,s.dynamicPlaylist?'':s.count>1?s.count+' episodios':s.minutes?s.minutes+' min':''].filter(Boolean).join(' · ')),summary=node('p','hero-synopsis',s.synopsis||''),play=node('button','primary','▶ Reproducir'),screen=node('div','collection-screen');screen.hidden=true;play.type='button';copy.append(title,info);if(s.synopsis)copy.append(summary);copy.append(play);intro.append(copy);
 if(s.slug==='los-maestros-del-pensamiento-tomas-abraham')intro.classList.add('collection-abraham');if(s.slug==='el-rati-horror-show')intro.classList.add('collection-rati');
 if(editorialPoster(s)||videoOk(s.image)){const cover=node('img','collection-intro-art');intro.prepend(cover);setCollectionArt(cover,s,true)}
 box.append(intro);
 try{window.CineMATETitleDetail?.layout(intro,s,continuityCollections,{copy,button:play,title,meta:info,summary:s.synopsis?summary:null,section:s.section,href:rowUrl,art:x=>editorialPoster(x)||(videoOk(x.image)?'https://i.ytimg.com/vi/'+x.image+'/hqdefault.jpg':x.poster)});}catch(e){console.warn('Ficha de colección',e)}
 if(s.officialSeasons?.length>1){
  const seasons=node('div','shelf-actions');
  for(let i=0;i<s.officialSeasons.length;i++){
   const link=node('a','shelf-all','Temporada '+(i+1));link.href=rowUrl(s)+'&temporada='+(i+1);if(i===seasonIndex)link.setAttribute('aria-current','page');seasons.append(link)
  }
  box.append(seasons)
 }
 box.append(screen);
 const buttons=[],arts=[],known=Array.from({length:s.count},(_,i)=>videoOk(s.episodes?.[i]?.id)?s.episodes[i].id:s.section==='musica'&&i===0&&videoOk(s.image)?s.image:null);
 let played=false,stopProbe=()=>{},resolvedIds=[];
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 function start(i,offset=0){
  if(!Number.isInteger(i)||i<0||i>=Math.max(s.count,known.length,resolvedIds.length))return;
  const ep=s.episodes?.[i]||{},iframe=node('iframe'),continuity=window.CineMATEContinuity;
  let url;const id=resolvedIds[i]||ep.id||(i===0?s.video:null);const individual=!singleOk&&videoOk(id);
  if(singleOk)url='https://ok.ru/videoembed/'+ep.id+'?autoplay=1';
  else if(individual)url='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1'+(offset>0?'&start='+Math.floor(offset):'');
  else if(playlistOk(s.playlist))url='https://www.youtube-nocookie.com/embed/videoseries?list='+encodeURIComponent(s.playlist)+'&index='+(s.dynamicPlaylist&&!s.playlistZeroBased?i+1:i)+'&autoplay=1';
  else return;
  window.CineMATEBack?.enter('collection-play',()=>{continuity?.reset(screen);screen.replaceChildren();screen.hidden=true});
  played=true;stopProbe();continuity?.reset(screen,true);
  if(!singleOk)iframe.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-presentation');
  iframe.src=url;iframe.title=s.title;iframe.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';iframe.allowFullscreen=true;iframe.referrerPolicy='strict-origin-when-cross-origin';
  const queued=Math.max(s.count,known.length,resolvedIds.length)>1;
  if(queued){
   iframe.dataset.cmMultipart='1';
   iframe.title=s.title+' · '+(ep.title||'Episodio '+(i+1));
  }
  const trackable=individual&&Boolean(continuity?.prepare(iframe));
  if(!singleOk&&!individual&&continuity)continuity.prepareList(iframe);continuity?.ownFullscreen(iframe);
  const cover=(queued&&intro.querySelector('.collection-intro-art')?.currentSrc)||editorialPoster(s,true)||(videoOk(s.image)?art(s.image):individual?art(id):'');
  if(window.CineMATEMask)window.CineMATEMask.playback(screen,iframe,iframe.title,cover,queued?()=>start(i,offset):undefined);else screen.replaceChildren(iframe);
  screen.hidden=false;buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));rememberCollection(s);
  const options={orderedQueue:queued,playOnReady:true,onRetry:position=>start(i,position),next:()=>{
   if(i+1<Math.max(s.count,known.length,resolvedIds.length)&&!buttons[i+1]?.disabled)return {title:s.episodes?.[i+1]?.title||s.title+' · Episodio '+(i+2),index:i+1};
   if(!queued){const item=nextCollection(s);return item?{title:item.title,item}:null}return null;
  },onNext:n=>{if(n.item){const u=new URL(rowUrl(n.item),location.origin);u.searchParams.set('continuar','1');location.assign(u.href)}else start(n.index)}};
  if(singleOk){
   if(!continuity?.attachOk?.(screen,iframe,{...options,offset}))continuity?.attachUntracked?.(screen,options);
  }else if(trackable)continuity.attach(screen,iframe,options);
  else if(!individual&&continuity){
   const message=continuity.attachUntracked(screen,options);message('Identificando episodios…');
   continuity.resolveList(screen,iframe,s.playlist,i,values=>{if(!iframe.isConnected)return;if(s.count>1)applyIds(values);else known[0]=values[0];resolvedIds=values.slice();buttons.forEach((b,j)=>{b.disabled=j>=values.length});if(videoOk(resolvedIds[i]))start(i)},()=>message('No se pudo identificar la lista. Usá Siguiente para continuar.'));
  }
  if(!continuity?.expanded(screen))screen.scrollIntoView({block:'nearest',behavior:reduced()?'instant':'smooth'});
 }
 play.onclick=()=>start(0);
 if(new URLSearchParams(location.search).get('continuar')==='1')queueMicrotask(()=>{const u=new URL(location.href);u.searchParams.delete('continuar');history.replaceState(history.state,'',u.href);start(0)});
 if(s.count<=1)return;
 const section=node('section','collection-episodes'),frame=node('div','shelf-frame'),rail=node('div','shelf-rail collection-episode-rail'),prev=node('button','shelf-arrow shelf-prev','‹'),next=node('button','shelf-arrow shelf-next','›');rail.tabIndex=0;rail.setAttribute('aria-label','Episodios de '+s.title);prev.type=next.type='button';prev.setAttribute('aria-label','Episodios anteriores');next.setAttribute('aria-label','Episodios siguientes');prev.hidden=next.hidden=true;
 let observer=null;const visible=new Set();
 function showThumb(i){if(!videoOk(known[i])||!arts[i]||!visible.has(i))return;const a=arts[i],old=a.querySelector('.collection-episode-thumb');if(old?.dataset.videoId===known[i])return;if(old)old.remove();a.classList.remove('has-thumb');const img=node('img','collection-episode-thumb');img.dataset.videoId=known[i];a.prepend(img);setYoutubeArt(img,known[i],i<5,()=>a.classList.add('has-thumb'),()=>{img.remove();a.classList.remove('has-thumb')})}
 function applyIds(ids){if(!Array.isArray(ids)||!ids.length)return;if(s.dynamicPlaylist){const n=Math.min(ids.length,2000);while(buttons.length<n){known.push(null);addEpisode(buttons.length)}for(let i=0;i<buttons.length;i++){buttons[i].disabled=i>=n;if(i<n&&s.episodes?.[i]?.id!==ids[i])buttons[i].querySelector('strong').textContent='Episodio '+(i+1)}info.textContent=[s.genre,s.publisher,n+' episodios'].filter(Boolean).join(' · ');requestAnimationFrame(update)}ids.slice(0,buttons.length).forEach((id,i)=>{if(videoOk(id)){resolvedIds[i]=id;known[i]=id;showThumb(i)}})}
 if(typeof IntersectionObserver==='function'){observer=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){const i=Number(entry.target.dataset.episode);visible.add(i);showThumb(i);observer.unobserve(entry.target)}}},{root:rail,rootMargin:'0px 500px',threshold:0})}
 function addEpisode(i){const ep=s.episodes?.[i]||{},b=node('button','collection-episode-card'),a=node('span','collection-episode-art'),cover=node('span','collection-episode-cover',s.title),number=node('span','collection-episode-number',String(i+1).padStart(2,'0')),mate=node('img','collection-episode-mate'),glyph=node('span','collection-episode-play','▶');b.type='button';b.dataset.episode=String(i);b.setAttribute('aria-pressed',String(i===0));mate.src='/mate-transparent-icon.webp';mate.alt='';mate.draggable=false;glyph.setAttribute('aria-hidden','true');a.append(cover,number,mate,glyph);b.append(a,node('strong','',ep.title||'Episodio '+(i+1)));if(Number.isFinite(ep.minutes))b.append(node('span','collection-episode-duration',ep.minutes+' min'));b.onclick=()=>start(i);rail.append(b);buttons.push(b);arts.push(a);if(i<5||!observer){visible.add(i);showThumb(i)}else observer.observe(b)}
 for(let i=0;i<s.count;i++)addEpisode(i);
 function update(){const max=rail.scrollWidth-rail.clientWidth;prev.hidden=rail.scrollLeft<=2;next.hidden=max<=2||rail.scrollLeft>=max-2}
 function shift(dir){const card=rail.firstElementChild;if(!card)return;const step=card.getBoundingClientRect().width+(parseFloat(getComputedStyle(rail).columnGap)||0);window.CineMATESlideShelf(rail,dir*step*Math.max(1,Math.floor(rail.clientWidth/step)))}
 prev.onclick=()=>shift(-1);next.onclick=()=>shift(1);rail.addEventListener('scroll',update,{passive:true});rail.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();shift(e.key==='ArrowLeft'?-1:1)}});
 let drag=null,suppress=false;
 rail.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;suppress=false;drag={id:e.pointerId,x:e.clientX,left:rail.scrollLeft,moved:false}});
 rail.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x;if(!drag.moved&&Math.abs(dx)<7)return;if(!drag.moved){drag.moved=true;rail.classList.add('episode-dragging');try{rail.setPointerCapture(e.pointerId)}catch(_){}}e.preventDefault();rail.scrollLeft=drag.left-dx});
 function endDrag(e){if(!drag||e.pointerId!==drag.id)return;suppress=drag.moved;drag=null;rail.classList.remove('episode-dragging');if(rail.hasPointerCapture(e.pointerId))rail.releasePointerCapture(e.pointerId)}
 for(const event of ['pointerup','pointercancel','lostpointercapture'])rail.addEventListener(event,endDrag);
 rail.addEventListener('pointerleave',()=>{if(drag&&!drag.moved)drag=null});rail.addEventListener('click',e=>{if(suppress&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();suppress=false}},true);rail.addEventListener('dragstart',e=>e.preventDefault());
 frame.append(rail,prev,next);section.append(node('h2','','Episodios'),frame);box.append(section);requestAnimationFrame(update);if(typeof ResizeObserver==='function')new ResizeObserver(update).observe(rail);
 box.cmDispose=()=>{played=true;observer?.disconnect();stopProbe()};
 async function preload(){
  if(!playlistOk(s.playlist))return;
  try{const r=await fetch('/collection-thumbs/'+encodeURIComponent(s.section)+'-'+encodeURIComponent(s.slug)+'.json',{cache:'no-cache'});if(r.ok){const d=await r.json();if(d.playlist===s.playlist&&Array.isArray(d.ids)&&d.ids.length===s.count)applyIds(d.ids)}}catch(_){}
  if(!intro.isConnected||played||(!s.dynamicPlaylist&&known.every(videoOk)))return;
  const ready=await new Promise(resolve=>{if(window.YT?.Player){resolve(true);return}const prior=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{try{prior?.()}catch(_){}resolve(true)};if(!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')){const script=node('script');script.src='https://www.youtube.com/iframe_api';script.async=true;script.onerror=()=>resolve(false);document.head.append(script)}setTimeout(()=>resolve(Boolean(window.YT?.Player)),10000)});
  if(!intro.isConnected||!ready||played||(!s.dynamicPlaylist&&known.every(videoOk)))return;
  let probe=null,timer=null,frame=node('iframe');const url=new URL('https://www.youtube.com/embed/videoseries');url.searchParams.set('list',s.playlist);url.searchParams.set('autoplay','0');url.searchParams.set('enablejsapi','1');url.searchParams.set('origin',location.origin);frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-presentation');frame.src=url.href;frame.title='Metadatos de episodios';frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');frame.referrerPolicy='strict-origin-when-cross-origin';frame.style.cssText='position:absolute;width:200px;height:200px;left:-10000px;top:0;pointer-events:none;border:0';document.body.append(frame);
  stopProbe=()=>{clearTimeout(timer);if(probe){try{probe.destroy()}catch(_){}probe=null}frame.remove()};const check=target=>{if(played||!frame.isConnected)return;try{const ids=target.getPlaylist();if(Array.isArray(ids)&&ids.length){applyIds(ids);if(s.dynamicPlaylist||ids.length>=s.count)stopProbe()}}catch(_){}};
  try{probe=new YT.Player(frame,{events:{onReady:e=>{if(played||!frame.isConnected)return;try{e.target.cuePlaylist({listType:'playlist',list:s.playlist,index:0})}catch(_){}check(e.target)},onStateChange:e=>check(e.target),onError:()=>stopProbe()}});timer=setTimeout(()=>{if(probe)check(probe);stopProbe()},12000)}catch(_){stopProbe()}
 }
 preload();
}
async function referenceDetail(s){
 const box=document.getElementById('collectionDetail'),grid=document.getElementById('collectionGrid'),search=document.getElementById('collectionSearch');box.hidden=false;grid.hidden=true;search.parentElement.hidden=true;document.title=s.title+' | CineMATE';
 const heading=document.querySelector('.series-heading');if(heading)heading.hidden=true;
 const intro=node('div','collection-intro'),copy=node('div','collection-intro-copy'),screen=node('div','collection-screen'),notice=node('p','hero-meta','Cargando episodios…'),play=node('button','primary','▶ Reproducir');play.type='button';play.disabled=true;screen.hidden=true;
 if(posterOk(s.poster)){const img=node('img','collection-intro-art');img.alt=s.title;intro.append(img);window.CineMATEArt.set(img,s.poster)}
 const meta=node('p','hero-meta',[s.network,s.year?String(s.year):''].filter(Boolean).join(' · '));copy.append(node('h1','collection-detail-title',s.title),meta,play,notice);intro.append(copy);box.append(intro,screen);
 try{window.CineMATETitleDetail?.layout(intro,s,continuityCollections,{copy,button:play,meta,section:s.section,href:rowUrl,art:x=>editorialPoster(x)||x.poster});}catch(e){console.warn('Ficha de colección',e)}
 const section=node('section','collection-episodes'),seasons=node('div','shelf-actions'),frame=node('div','shelf-frame'),rail=node('div','shelf-rail collection-episode-rail'),prev=node('button','shelf-arrow shelf-prev','‹'),next=node('button','shelf-arrow shelf-next','›');section.hidden=true;rail.tabIndex=0;rail.setAttribute('aria-label','Episodios de '+s.title);prev.type=next.type='button';prev.setAttribute('aria-label','Episodios anteriores');next.setAttribute('aria-label','Episodios siguientes');frame.append(rail,prev,next);section.append(node('h2','','Episodios'),seasons,frame);box.append(section);
 let episodes=[],active=null,requestNumber=0;
 box.cmDispose=()=>{requestNumber++;thumbObserver?.disconnect();thumbQueue.length=0};
 const thumbsEnabled=['Otros','Warner Channel'].includes(s.network),thumbCache=new Map(),thumbQueue=[];
 let thumbJobs=0,thumbObserver=null;
 function validThumb(raw){try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(/(^|\.)okcdn\.ru$/.test(u.hostname)||u.hostname==='i.ytimg.com')}catch{return false}}
 function thumbFor(ep){
  const key=ep.id+':'+ep.season;
  if(!thumbCache.has(key))thumbCache.set(key,new Promise(resolve=>{thumbQueue.push({ep,resolve});pumpThumbs()}));
  return thumbCache.get(key);
 }
 function pumpThumbs(){while(thumbJobs<3&&thumbQueue.length){const {ep,resolve}=thumbQueue.shift();thumbJobs++;api('episode='+encodeURIComponent(ep.id)+'&season='+encodeURIComponent(ep.season)+'&art=1').then(d=>resolve(validThumb(d.thumbnail)?d.thumbnail:'')).catch(()=>resolve('')).finally(()=>{thumbJobs--;pumpThumbs()})}}
 function showReferenceThumb(art,url){if(!url)return;const img=node('img','collection-episode-thumb');img.alt='';img.decoding='async';img.draggable=false;img.onload=()=>{const old=art.querySelector('.collection-episode-thumb');if(old&&validThumb(old.src)&&!validThumb(img.src))return;if(old&&old!==img)old.remove();art.prepend(img);art.classList.add('has-thumb')};img.onerror=()=>img.remove();img.src=url}
 function queueReferenceThumb(btn,art,ep,i){
  if(!thumbsEnabled)return;
  if(posterOk(s.poster))showReferenceThumb(art,s.poster);
  const load=()=>thumbFor(ep).then(url=>{if(btn.isConnected&&url)showReferenceThumb(art,url)});
  if(i<5||typeof IntersectionObserver!=='function')load();
  else{btn.cmThumbLoad=load;thumbObserver?.observe(btn)}
 }
 const update=()=>{prev.hidden=rail.scrollLeft<=2;next.hidden=rail.scrollLeft>=rail.scrollWidth-rail.clientWidth-2};const shift=d=>window.CineMATESlideShelf(rail,d*rail.clientWidth);prev.onclick=()=>shift(-1);next.onclick=()=>shift(1);rail.addEventListener('scroll',update,{passive:true});rail.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();shift(e.key==='ArrowLeft'?-1:1)}});
 async function api(query){const res=await fetch('/api/cartoons?'+query,{signal:AbortSignal.timeout(query.includes('&art=1')?16000:12000)});const data=await res.json();if(!res.ok)throw Error(data.error||'No disponible');return data}
 function validPlayer(raw){try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&((u.hostname==='embedorigin.cc'&&/^\/e\/[a-zA-Z0-9_-]{6,80}$/.test(u.pathname))||(u.hostname==='ok.ru'&&/^\/videoembed\/\d+$/.test(u.pathname))||(u.hostname==='www.youtube-nocookie.com'&&/^\/embed\/[\w-]{11}$/.test(u.pathname)))}catch{return false}}
 async function start(ep,advancing=false){
  window.CineMATEBack?.enter('collection-play',()=>{requestNumber++;window.CineMATEContinuity?.reset(screen);screen.replaceChildren();screen.hidden=true;notice.textContent=''});
  const seq=++requestNumber;active=ep;for(const btn of rail.querySelectorAll('button[data-episode]'))btn.setAttribute('aria-pressed',String(btn.dataset.episode===ep.id));notice.textContent='Cargando episodio…';if(!advancing){window.CineMATEContinuity?.reset(screen,true);screen.hidden=true;screen.replaceChildren()}
  try{const data=directOk(s)?{player:'https://ok.ru/videoembed/'+ep.id}:await api('episode='+encodeURIComponent(ep.id)+'&season='+encodeURIComponent(ep.season));if(seq!==requestNumber||!screen.isConnected)return;if(!validPlayer(data.player))throw Error('Reproductor no compatible');
   if(advancing)window.CineMATEContinuity?.reset(screen,true);
   const iframe=node('iframe');if(new URL(data.player).hostname==='www.youtube-nocookie.com')iframe.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-presentation');iframe.src=data.player+(data.player.includes('?')?'&':'?')+'autoplay=1';iframe.title=s.title+' · '+ep.title;if(new URL(data.player).hostname==='embedorigin.cc')iframe.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation');iframe.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';iframe.allowFullscreen=true;iframe.referrerPolicy='strict-origin-when-cross-origin';
   const continuity=window.CineMATEContinuity,host=new URL(data.player).hostname;
   const trackable=host==='www.youtube-nocookie.com'&&continuity?.prepare(iframe);
   const multipart=Boolean(trackable||host==='ok.ru');
   if(multipart)iframe.dataset.cmMultipart='1';
   continuity?.ownFullscreen(iframe);if(window.CineMATEMask){const current=rail.querySelector('button[data-episode="'+ep.id+'"] .collection-episode-thumb');const cover=thumbsEnabled&&current?.naturalWidth&&validThumb(current.src)?current.src:posterOk(s.poster)?s.poster:'';const poster=multipart&&(intro.querySelector('.collection-intro-art')?.currentSrc||editorialPoster(s,true)||(posterOk(s.poster)&&s.poster));window.CineMATEMask.playback(screen,iframe,iframe.title,poster||cover,multipart?()=>start(ep):undefined)}else screen.replaceChildren(iframe);screen.hidden=false;notice.textContent='';if(trackable||host==='ok.ru'){const options={orderedQueue:true,playOnReady:true,onRetry:()=>start(ep),next:()=>{const following=episodes[episodes.findIndex(e=>e.id===ep.id)+1];return following?{title:following.title,ep:following}:null},onNext:n=>{if(n.ep.season!==ep.season)renderSeason(n.ep.season);void start(n.ep,true)}};
    if(trackable)continuity.attach(screen,iframe,options);
    else if(!continuity?.attachOk?.(screen,iframe,options))continuity?.attachUntracked(screen,options);
   }screen.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }catch(_){if(seq!==requestNumber||!screen.isConnected)return;if(advancing){window.CineMATEContinuity?.reset(screen);screen.replaceChildren();screen.hidden=true}notice.replaceChildren(node('span','','No se pudo cargar este episodio. '));const retry=node('button','primary','Reintentar');retry.type='button';retry.onclick=()=>start(ep);notice.append(retry)}
 }
 function renderSeason(season){if(thumbObserver)thumbObserver.disconnect();if(thumbsEnabled&&typeof IntersectionObserver==='function'){thumbObserver=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){thumbObserver.unobserve(entry.target);if(!entry.target.cmThumbWarmed){entry.target.cmThumbWarmed=true;entry.target.cmThumbLoad?.()}}},{root:rail,rootMargin:'0px 500px',threshold:0})}rail.replaceChildren();rail.scrollLeft=0;for(const b of seasons.querySelectorAll('button'))b.setAttribute('aria-pressed',String(Number(b.dataset.season)===season));for(const [i,ep] of episodes.filter(e=>e.season===season).entries()){
  const btn=node('button','collection-episode-card'),art=node('span','collection-episode-art'),cover=node('span','collection-episode-cover',s.title),num=node('span','collection-episode-number',String(directOk(s)?ep.episode:i+1).padStart(2,'0')),mate=node('img','collection-episode-mate'),glyph=node('span','collection-episode-play','▶');btn.type='button';btn.dataset.episode=ep.id;btn.setAttribute('aria-pressed',String(active?.id===ep.id));mate.src='/mate-transparent-icon.webp';mate.alt='';glyph.setAttribute('aria-hidden','true');art.append(cover,num,mate,glyph);btn.append(art,node('strong','',ep.title));if(directOk(s)&&Number.isFinite(ep.minutes))btn.append(node('span','collection-episode-duration',ep.minutes+' min'));btn.onclick=()=>start(ep);rail.append(btn);queueReferenceThumb(btn,art,ep,i)
 }requestAnimationFrame(update)}
 async function loadEpisodes(){
  notice.textContent='Cargando episodios…';try{const data=directOk(s)?{episodes:s.episodes}:await api('series='+encodeURIComponent(s.slug.replace(/^lacartoons-/,'')));episodes=(data.episodes||[]).filter(e=>(directOk(s)?/^\d{1,20}$/:/^\d{1,12}$/).test(e.id)&&Number.isInteger(e.season)&&typeof e.title==='string');if(!episodes.length)throw Error('Sin episodios');const order=[...new Set(episodes.map(e=>e.season))];seasons.replaceChildren();for(const season of order){const b=node('button','primary','Temporada '+season);b.type='button';b.dataset.season=season;b.onclick=()=>renderSeason(season);seasons.append(b)}seasons.hidden=order.length===1;meta.textContent=[s.network,s.year?String(s.year):'',directOk(s)?order.length+' temporadas':null,episodes.length+' episodios',s.language].filter(Boolean).join(' · ');section.hidden=false;renderSeason(order[0]);play.disabled=false;play.onclick=()=>start(active||episodes[0]);notice.textContent=directOk(s)&&s.totalEpisodes>episodes.length?'Faltan '+(s.totalEpisodes-episodes.length)+' episodios en la fuente.':'';
  }catch(_){notice.replaceChildren(node('span','','No se pudieron cargar los episodios. '));const retry=node('button','primary','Reintentar');retry.type='button';retry.onclick=loadEpisodes;notice.append(retry)}
 }
 await loadEpisodes();
}
function nickelodeonItems(data){return (data.items||[]).filter(s=>referenceOk(s)&&s.section==='infantil'&&s.network==='Nickelodeon'&&selectedNickelodeon.has(s.slug))}
function otrosItems(data){return (data.items||[]).filter(s=>referenceOk(s)&&s.section==='infantil'&&s.network==='Otros'&&selectedOtros.has(s.slug))}
function warnerItems(data){return (data.items||[]).filter(s=>referenceOk(s)&&s.section==='infantil'&&s.network==='Warner Channel'&&selectedWarner.has(s.slug))}
function marvelItems(data){return (data.items||[]).filter(s=>referenceOk(s)&&s.section==='infantil'&&s.network==='Marvel'&&/^lacartoons-\d+$/.test(s.slug)&&!unavailableMarvel.has(s.slug))}
function playableItems(data){return data.items.filter(s=>s&&sections[s.section]&&typeof s.title==='string'&&/^[a-z0-9-]{1,150}$/.test(s.slug)&&Number.isInteger(s.count)&&s.count>0&&s.count<=2000&&(videoOk(s.video)||playlistOk(s.playlist)||directOk(s)))}
async function load(){
 const id=new URLSearchParams(location.search).get('id');

 if(nickelodeonReview){
  const data=await catalogJSON('/cartoons-data.json');
  return (data.items||[]).filter(s=>referenceOk(s)&&s.section==='infantil'&&s.network==='Nickelodeon'&&/^lacartoons-\d+$/.test(s.slug));
 }
 const cartoons=(home||kind==='infantil')?catalogJSON('/cartoons-data.json').catch(()=>null):null;
 let source;
 if(!home&&kind){
  const base='/api/collection-index?section='+encodeURIComponent(kind);
  const detail=id?'&id='+encodeURIComponent(id):'';
  try{
   source=await catalogJSON(window.CineMATECache?base:base+detail);
   if(window.CineMATECache&&kind==='documentales'&&id&&!source.items.some(row=>row.slug===id))
    source=await catalogJSON(base+detail);
  }catch(_){}
 }
 const playable=playableItems(source||(kind==='documentales'&&embeddedCatalog)||await catalogJSON('/collections-data.json'));
 if(!cartoons)return playable;
 try{const data=await cartoons;if(!data)return playable;return [...playable,...marvelItems(data),...nickelodeonItems(data),...otrosItems(data),...warnerItems(data)]}catch(_){return playable}
}
// Movie-only navigation uses the collections menu on demand.
if(document.body.dataset.page!=='peliculas'||new URLSearchParams(location.search).has('buscar'))load().then(items=>{if(home||kind==='infantil'&&!new URLSearchParams(location.search).get('id'))items=items.filter(s=>!isKidsAnime(s));
 continuityCollections=items;if(home){window.dispatchEvent(new CustomEvent('cinemate:home-collections',{detail:{items,card,artSource:s=>editorialPoster(s)||(videoOk(s.image)?'https://i.ytimg.com/vi/'+s.image+'/maxresdefault.jpg':referenceOk(s)&&posterOk(s.poster)?s.poster:'')}}));return}const grid=document.getElementById('collectionGrid'),status=document.getElementById('collectionStatus'),search=document.getElementById('collectionSearch'),params=new URLSearchParams(location.search),id=params.get('id'),group=params.get('grupo');let list=items.filter(s=>s.section===kind);status.classList.remove('collection-loading');status.removeAttribute('aria-busy');if(id){const s=list.find(x=>x.slug===id);if(s){status.hidden=true;detail(s);return}const relocated=kind==='documentales'?items.find(x=>x.slug===id&&x.section==='musica'):null;if(relocated){const target=new URL(rowUrl(relocated),location.origin);for(const [key,value] of params){if(key!=='id'&&key!=='v')target.searchParams.set(key,value)}target.hash=location.hash;location.replace(target.href);return}status.textContent='Título no disponible.';return}function render(){window.CineMATECatalogScroll?.stop(grid);for(const row of grid.children)row.cmDispose?.();grid.replaceChildren();const q=norm(search.value),filtered=list.filter(s=>(!group||tagsFor(s).includes(group))&&norm([s.title,s.genre,s.publisher,s.network].join(' ')).includes(q));status.hidden=!!filtered.length;status.textContent='No se encontraron títulos.';if(q||group){grid.className='films';if(window.CineMATECatalogScroll)window.CineMATECatalogScroll.gridList(grid,filtered,card);else filtered.forEach(s=>grid.append(card(s)))}else{grid.className='catalog-shelves';const sets=networkGroups(filtered);const entries=sets.filter(([,rows])=>rows.length).map(([name,rows])=>({key:name,title:name,items:rows,initial:rows.slice(0,20)}));for(const g of entries)shelf(grid,g.title,g.initial,'/'+kind+'.html?grupo='+encodeURIComponent(g.title));window.CineMATECatalogScroll?.shelves(grid,entries,(g,rows,tail)=>{const row=shelf(grid,g.title,rows,'/'+kind+'.html?grupo='+encodeURIComponent(g.title));if(row)grid.insertBefore(row,tail);return row},{remove:row=>{row.cmDispose?.();for(const poster of row.querySelectorAll('.poster')){artObserver?.unobserve(poster);pendingArt.delete(poster)}}})}}if(kind==='infantil')enableKidsDetails(grid,list,search);search.oninput=render;if(group){const h=document.querySelector('.series-heading h1');if(h)h.textContent=group}render();window.CineMATEMobileCatalog?.restoreList();if(kind==='documentales'&&embeddedCatalog){catalogJSON('/collections-data.json').then(data=>{const fresh=playableItems(data).filter(s=>s.section===kind);if(!fresh.length||JSON.stringify(fresh)===JSON.stringify(list))return;list=fresh;if(window.scrollY<80&&!grid.contains(document.activeElement)&&!search.value)render()}).catch(()=>{})}}).catch(()=>{if(home){window.dispatchEvent(new Event('cinemate:home-collections-error'));return}const status=document.getElementById('collectionStatus');if(status){status.classList.remove('collection-loading');status.removeAttribute('aria-busy');status.replaceChildren(node('span','','No se pudo cargar el catálogo. '));const retry=node('button','primary','Reintentar');retry.type='button';retry.onclick=()=>location.reload();status.append(retry);status.hidden=false}}).finally(()=>{if(!home)window.CineMATEMask?.hide()});

function setupCatalogMenus(){
 if(!nav)return;
 const definitions=[['series','Series','Todas las series'],['infantil','Infantil','Todo Infantil'],['documentales','Documentales','Todos los documentales'],['musica','Música','Toda la música'],['juegos','Juegos','Todos los juegos']];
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

 const json=catalogJSON;
 let seriesPromise=null,collectionsPromise=null;
 function memoSeries(){return seriesPromise||(seriesPromise=(window.CineMATECache?json('/api/series-index?v=2').catch(()=>json('/series-data.json')):json('/series-data.json')).catch(e=>{seriesPromise=null;throw e}))}
 function memoCollections(){return collectionsPromise||(collectionsPromise=json('/collections-data.json').catch(e=>{collectionsPromise=null;throw e}))}
 async function categories(key){
  if(key==='juegos')return (window.CineMATERetroCategories?.categoryOrder||[]).filter(n=>n!=='Mis juegos').map(n=>[n,n]);
  if(key==='series'){
   const data=await memoSeries(),valid=(data.series||[]).filter(s=>s&&s.slug!=='el-puntero'&&typeof s.title==='string'&&s.playlist&&Number.isInteger(s.count)&&s.count>=1&&s.count<=2000);
   const choices=groupSeries([{slug:'el-puntero',country:'Argentina',genre:'Drama político'},...valid]).map(g=>[g.key,g.title]);
   if(data.series?.some(s=>s && !s.hidden && (s.playlist || s.directEpisodes && (s.episodeIndexValid===true||s.episodes?.length===s.count))
      && s.count>0 && s.count<=2000 && window.CMDiscover?.info(s).labels.has('Anime')) || (await window.CMAnimeSeries()).length)
    choices.unshift(['coleccion-anime','Anime']);
   return choices;
  }
  const data=await memoCollections();
  let items=(data.items||[]).filter(s=>s&&s.section===key&&typeof s.title==='string'&&Number.isInteger(s.count)&&s.count>=1&&s.count<=2000&&(videoOk(s.video)||playlistOk(s.playlist)||directOk(s)));
  if(key==='infantil'){try{const source=await json('/cartoons-data.json');items=items.concat(marvelItems(source),nickelodeonItems(source),otrosItems(source),warnerItems(source))}catch(_){}}
  if(key==='infantil')items=items.filter(s=>!isKidsAnime(s));
  const counts=new Map(),order=['Nickelodeon','Cartoon Network','Fox Kids','Hanna-Barbera','Disney','Warner Channel','Marvel','Otros'];
  for(const s of items)for(const name of tagsFor(s)){counts.set(name,(counts.get(name)||0)+1)}
  const choices=[...counts.keys()].sort((a,b)=>{const ai=order.indexOf(a),bi=order.indexOf(b);if(ai>=0&&bi>=0)return ai-bi;if(ai>=0)return 1;if(bi>=0)return -1;return counts.get(b)-counts.get(a)||a.localeCompare(b,'es')}).map(g=>[g,g]);

  return choices;
 }
 function close(focus=false){if(!openMenu)return;const m=openMenu;openMenu=null;m.panel.hidden=true;m.toggle.setAttribute('aria-expanded','false');if(focus)m.toggle.focus({preventScroll:true})}
 for(const [key,label,allLabel] of definitions){
  const href='/'+key+'.html',link=nav.querySelector('a[href="'+href+'"]');
  if(!link)continue;
  const existing=key==='juegos'?link.closest('[data-retro-menu]'):link.closest('[data-home-menu]');
  if(!existing&&link.closest('.collection-menu'))continue;
  const wrap=existing||node('div','genre-menu cm-movie-menu collection-menu'),toggle=existing?.querySelector('button')||node('button','header-link'),panel=existing?.querySelector('.genre-menu-panel')||node('div','genre-menu-panel collection-menu-panel');
  if(!existing){
   link.before(wrap);wrap.append(link,toggle,panel);
   panel.id='cmMenu-'+key;panel.hidden=true;panel.setAttribute('aria-label','Categorías de '+label);
   toggle.type='button';toggle.setAttribute('aria-label','Elegir categoría de '+label);toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',panel.id);
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','m6 9 6 6 6-6');svg.append(path);toggle.append(svg);
  }
  const active=location.pathname===href?new URLSearchParams(location.search).get('grupo')||'':null;
  function option(value,title){const a=node('a','genre-choice',title);a.href=href+(value?'?grupo='+encodeURIComponent(value):'');if(active===value)a.setAttribute('aria-current','page');return a}
  const state={wrap,toggle,panel};let ready=false,loading=false;
  if(!existing)panel.append(option('',allLabel));
  if(key==='juegos'){
   if(!existing)for(const name of (window.CineMATERetroCategories?.categoryOrder||[]).filter(n=>n!=='Mis juegos'))panel.append(option(name,name));
   for(const a of panel.querySelectorAll('a'))if(active!==null&&(new URL(a.href).searchParams.get('grupo')||'')===active)a.setAttribute('aria-current','page');
   ready=true;
  }
  async function fill(){if(ready||loading)return;loading=true;const status=node('span','collection-menu-status','Cargando categorías…');panel.append(status);try{const entries=await categories(key);for(const [value,title] of entries)panel.append(option(value,title));ready=true;status.remove()}catch(_){status.textContent='No se pudieron cargar las categorías.';const retry=node('button','genre-choice','Reintentar');retry.type='button';retry.onclick=()=>{status.remove();retry.remove();fill()};panel.append(retry)}finally{loading=false}}
  toggle.addEventListener('click',()=>{if(openMenu===state){close();return}close();const movieToggle=document.getElementById('genreToggle'),moviePanel=document.getElementById('genreMenu');if(movieToggle&&moviePanel&&!moviePanel.hidden)movieToggle.click();openMenu=state;panel.hidden=false;toggle.setAttribute('aria-expanded','true');if(key!=='juegos')fill();});
  panel.addEventListener('click',e=>{if(e.target.closest('a'))close()});
 }
 document.addEventListener('pointerdown',e=>{if(openMenu&&!openMenu.wrap.contains(e.target))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&openMenu){e.preventDefault();close(true)}});
}
})();

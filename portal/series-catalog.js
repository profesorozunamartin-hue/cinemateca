'use strict';
(()=>{
 const elId=id=>document.getElementById(id),grid=elId('grid'),status=elId('seriesStatus'),search=elId('seriesSearch'),back=elId('seriesBack'),heading=elId('seriesHeading');
 const puntero={slug:'el-puntero',title:'El puntero',country:'Argentina',genre:'Drama político',publisher:'eltrece',count:39,poster:'https://www.eltrecetv.com.ar/resizer/v2/el-puntero-3NHJTBVVRFAIPOOBQ23DCBZ4ZQ.jpg?auth=12fd87f4b69a94f7fe25f1b928cc9a92f68dabdddb254a3cf6ce6c3d8fb94897&width=767'};
 let items=[puntero],loaded=false,activeGroup='',groups=[],shelfObserver=null,shelfPreloadObserver=null,rowObserver=null;
 const shelfActivation=new WeakMap(),shelfPreparation=new WeakMap(),revealedShelves=new Set();
 const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
 const textIndex=new WeakMap();
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 function el(tag,text,cls){return node(tag,cls,text);}
 function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;}
 function card(s){
  const article=node('article','film'),link=node('a','poster');
  link.href=s.slug==='el-puntero'?'/el-puntero.html':(s.collectionAnime?'/infantil.html?id=':'/serie.html?id=')+encodeURIComponent(s.slug)+'&v=2';link.setAttribute('aria-label','Ver '+s.title);
  window.CineMATEArt.poster(link,s.title,s.poster);
  const details=node('div','details');details.append(node('h3','',s.title),node('p','',[s.genre,s.country,s.seasonCount?s.seasonCount+' temporadas':s.compiled?s.count+(s.count===1?' video':' videos'):s.reference?'Ficha de la serie':s.count+' episodios'].filter(Boolean).join(' · ')));article.append(link,details);return article;
 }

 function accept(data,indexVersion,anime){
  if(!Array.isArray(data)||!data.length)return false;
  const map=new Map([[puntero.slug,puntero]]);
  for(const s of data){if(!s||s.hidden===true||!/^[-a-z0-9]{1,150}$/i.test(s.slug)||typeof s.title!=='string'||!s.title.trim()||(!s.playlist&&!(s.directEpisodes===true&&((indexVersion===2&&s.episodeIndexValid===true)||(Array.isArray(s.episodes)&&s.episodes.length===s.count&&s.episodes.every(e=>s.provider==='okru'?/^\d{1,20}$/.test(e?.id||''):s.provider==='drive'?/^[\w-]{20,100}$/.test(e?.id||''):/^[\w-]{11}$/.test(e?.id||''))))))||!Number.isInteger(s.count)||s.count<1||s.count>2000||map.has(s.slug))continue;map.set(s.slug,s);}
  for(const s of anime)if(!map.has(s.slug))map.set(s.slug,s);
  items=(window.CineMATESeasons?.collapse([...map.values()])||[...map.values()]).sort((a,b)=>a.title.localeCompare(b.title,'es'));
  groups=groupSeries(items);
  return true;
 }
 function groupSeries(list){
  const definitions=[
   ['argentinas','Series argentinas',s=>s.country==='Argentina'],
   ['internacionales','Series internacionales',s=>Boolean(s.country)&&s.country!=='Argentina'],
   ['drama','Drama',s=>/\bdrama\b|dramatic/.test(norm(s.genre))],
   ['comedia','Comedia',s=>/comedia|humor|sitcom/.test(norm(s.genre))],
   ['policial','Policial',s=>/\bpolicial\b/.test(norm(s.genre))],
   ['suspenso','Suspenso y misterio',s=>/suspenso|misterio/.test(norm(s.genre))],
   ['telenovela','Telenovelas',s=>/\btelenovela\b/.test(norm(s.genre))],
   ['juvenil','Juveniles y familiares',s=>/juvenil|familiar/.test(norm(s.genre))],
   ['aventuras','Acción y aventuras',s=>/accion|aventuras/.test(norm(s.genre))],
   ['historia','Históricas y de época',s=>/historic|epoca/.test(norm(s.genre))],
   ['fantastico','Fantasía',s=>/fantastic|fantasia/.test(norm(s.genre))],
   ['unitarios','Miniseries y unitarios',s=>/miniserie|unitario/.test(norm(s.genre))]
  ];
  const result=definitions.map(([key,title,test])=>({key,title,items:list.filter(test)})).filter(g=>g.items.length);
  for(const label of new Set(list.flatMap(s=>s.panelGenres||[]))){
   if(!result.some(g=>norm(g.title)===norm(label)))result.push({key:'genero:'+label,title:label,items:list.filter(s=>s.panelGenres?.includes(label))});
  }
  const classified=new Set(result.slice(2).flatMap(g=>g.items.map(s=>s.slug)));
  const other=list.filter(s=>!s.collectionAnime&&!classified.has(s.slug));
  for(const {label,items} of window.CMDiscover?.groups(list)||[]){
   if(['Marvel','DC','Anime','Doramas y cine coreano','Superhéroes'].includes(label)||label.startsWith('Colección '))result.push({key:'coleccion-'+norm(label),title:label,items});
  }
  if(other.length)result.push({key:'otras',title:'Más series y programas',items:other});
  return result;
 }
 function randomSample(list,limit){const out=list.slice(),n=Math.min(limit,out.length);for(let i=0;i<n;i++){const j=i+Math.floor(Math.random()*(out.length-i));[out[i],out[j]]=[out[j],out[i]]}return out.slice(0,n)}
 const selections=new Map();
 function shelfItems(group){
  if(!selections.has(group.key)){
   let result=randomSample(group.items,20);
   if(group.key==='argentinas')result=[puntero,...result.filter(s=>s.slug!==puntero.slug)].slice(0,20);
   selections.set(group.key,result);
  }
  return selections.get(group.key);
 }
 function setupObservers(){
  shelfObserver?.disconnect();shelfPreloadObserver?.disconnect();rowObserver?.disconnect();
  shelfPreloadObserver=typeof IntersectionObserver==='function'?new IntersectionObserver((entries,observer)=>{for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);shelfPreparation.get(entry.target)?.();}},{rootMargin:window.CineMATEMobileCatalog?.light?'160px 0px':'500px 0px',threshold:0}):null;
  shelfObserver=typeof IntersectionObserver==='function'?new IntersectionObserver((entries,observer)=>{for(const entry of entries)if(entry.isIntersecting&&(window.CineMATEMobileCatalog||entry.intersectionRatio>=.2)){observer.unobserve(entry.target);shelfActivation.get(entry.target)?.();}},{threshold:window.CineMATEMobileCatalog?0:.2}):null;
  rowObserver=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{for(const entry of entries)entry.target.dispatchEvent(new Event('scroll'))}):null;
 }
function addShelf(container,title,list,key=null,before=null,repeat=false,options={}){
 if(!list.length)return;
 const section=el('section',null,'catalog-shelf'),head=el('div',null,'shelf-head'),heading=el('h3',title,'shelf-title'),actions=el('div',null,'shelf-actions'),rail=el('div',null,'films shelf-rail');
 section.dataset.shelfKey=key===null?'recent':key;rail.setAttribute('aria-label',title);rail.tabIndex=0;
 const frame=el('div',null,'shelf-frame'),prev=el('button','‹','shelf-arrow shelf-prev'),next=el('button','›','shelf-arrow shelf-next');
 prev.type=next.type='button';prev.setAttribute('aria-label','Anterior: '+title);next.setAttribute('aria-label','Siguiente: '+title);
 function update(){const max=rail.scrollWidth-rail.clientWidth;prev.hidden=rail.scrollLeft<=2;next.hidden=max<=2||rail.scrollLeft>=max-2}
 function shift(dir){const card=rail.firstElementChild,step=card?card.getBoundingClientRect().width+(parseFloat(getComputedStyle(rail).columnGap)||0):rail.clientWidth;window.CineMATESlideShelf(rail,dir*step*Math.max(1,Math.floor(rail.clientWidth/step)))}
 prev.onclick=()=>shift(-1);next.onclick=()=>shift(1);let arrowFrame=0;rail.addEventListener('scroll',()=>{if(!arrowFrame)arrowFrame=requestAnimationFrame(()=>{arrowFrame=0;if(rail.isConnected)update()})},{passive:true});
 
 if(key!==null){const categoryLink=el('a',title,'shelf-category-link');categoryLink.href='/series.html?grupo='+encodeURIComponent(key);heading.replaceChildren(categoryLink)}
 head.append(heading,actions);
 // Only the first shelf builds its cards immediately. The others reserve one
 // row's height and create actual cards as the visitor approaches.
 const defer=key!==null&&!!shelfPreloadObserver;
 let prepared=false;
 function prepare(){
  if(prepared)return;prepared=true;
  if(shelfPreloadObserver)shelfPreloadObserver.unobserve(section);
  const fragment=document.createDocumentFragment();
  for(const m of list)fragment.append(card(m));
  rail.replaceChildren(fragment);
  if(section.isConnected)window.CineMATEArt?.prime?.(rail);
 }
 if(defer){
  const placeholder=el('div',null,'shelf-reserve');placeholder.setAttribute('aria-hidden','true');
  placeholder.append(el('div',null,'shelf-reserve-poster'),el('div',null,'shelf-reserve-details'));
  rail.append(placeholder);
 }else prepare();
 frame.append(rail,prev,next);section.append(head,frame);container.insertBefore(section,before);
 if(!defer)window.CineMATEArt?.prime?.(rail);
 if(defer){shelfPreparation.set(section,prepare);shelfPreloadObserver.observe(section)}

 prev.hidden=next.hidden=true;
 let activated=false;
 const activate=()=>{
  if(activated||!section.isConnected)return;activated=true;
  prepare();
  section.classList.remove('shelf-pending');
  if(key!==null&&(repeat||!revealedShelves.has(key))){
   if(!repeat)revealedShelves.add(key);
   if(!window.CineMATEMobileCatalog&&!reducedMotion.matches)section.classList.add('shelf-enter');
  }
  update();requestAnimationFrame(()=>{if(section.isConnected)update()});if(rowObserver)rowObserver.observe(rail);
 };
 if(key!==null&&shelfObserver){
  section.classList.add('shelf-progressive');
  if(!window.CineMATEMobileCatalog&&(repeat||!revealedShelves.has(key))&&!reducedMotion.matches)section.classList.add('shelf-pending');
  shelfActivation.set(section,activate);
  shelfObserver.observe(section);
  section.addEventListener('focusin',()=>{if(shelfObserver)shelfObserver.unobserve(section);activate()},{once:true});
 }else{
  // First shelf and browsers without IntersectionObserver stay immediately available.
  if(key!==null&&!repeat)revealedShelves.add(key);
  activate();
 }
 return section;
}


 function openGroup(key){
  if(window.cmLeaveCatalog)return window.cmLeaveCatalog('/series.html'+(key?'?grupo='+encodeURIComponent(key):''));
  window.CineMATEMobileCatalog?.saveList();
  activeGroup=groups.some(g=>g.key===key)?key:'';
  search.value='';
  const url=new URL(location.href);if(activeGroup)url.searchParams.set('grupo',activeGroup);else url.searchParams.delete('grupo');
  if(url.href!==location.href)history.pushState(null,'',url);
  render();heading.scrollIntoView({block:'start',behavior:reducedMotion.matches?'instant':'smooth'});
 }
 function render(){
  clearTimeout(inputTimer);
  window.CineMATECatalogScroll?.stop(grid);
  setupObservers();
  const q=norm(search.value);let group=groups.find(g=>g.key===activeGroup);
  if(!group&&activeGroup.startsWith('genero:')){const title=activeGroup.slice(7),wanted=norm(title);if(wanted)group={key:activeGroup,title,items:items.filter(s=>String(s.genre||'').split(/[,;|·]+/).some(v=>norm(v)===wanted))};}
  const filtered=Boolean(q||group);
  heading.textContent=group?.title||'Series';back.hidden=!filtered;
  grid.replaceChildren();grid.className=filtered?'films':'catalog-shelves';
  if(filtered){
   const terms=q.split(' ').filter(Boolean);
   const list=(group?group.items:items).filter(s=>{let text=textIndex.get(s);if(text===undefined){text=norm([s.title,s.seasonSearch,s.genre,s.publisher,s.country,s.year,window.CMDiscover?.info(s).keywords,window.CMDiscover?.info(s).people].join(' '));textIndex.set(s,text)}return terms.every(t=>text.includes(t))});
   if(window.CineMATECatalogScroll)window.CineMATECatalogScroll.gridList(grid,list,card);else{const frag=document.createDocumentFragment();for(const s of list)frag.append(card(s));grid.append(frag)}
   status.hidden=list.length>0;status.textContent=list.length?'':'No se encontraron series.';
  }else{
   status.hidden=true;status.textContent='';
   for(const g of groups)addShelf(grid,g.title,shelfItems(g),g.key,null,false,{onAll:()=>openGroup(g.key)});
   window.CineMATECatalogScroll?.shelves(grid,groups.map(g=>({...g,initial:shelfItems(g)})),(g,list,tail)=>addShelf(grid,g.title,list,g.key,tail,true),{remove:row=>{shelfObserver?.unobserve(row);shelfPreloadObserver?.unobserve(row);const rail=row.querySelector('.shelf-rail');if(rail)rowObserver?.unobserve(rail)}});
  }
 }
 let inputTimer=0;
 search.addEventListener('input',e=>{clearTimeout(inputTimer);if(loaded&&!e.isComposing)inputTimer=setTimeout(render,120)});
 search.addEventListener('compositionend',()=>{clearTimeout(inputTimer);if(loaded)inputTimer=setTimeout(render,120)});
 back.addEventListener('click',()=>openGroup(''));
 window.addEventListener('popstate',()=>{activeGroup=new URLSearchParams(location.search).get('grupo')||'';const mobile=window.CineMATEMobileCatalog,saved=mobile&&history.state?.cmList;
  search.value=saved?.query||'';if(loaded)render();if(saved)mobile.restore(saved)});
 // Merge late collections without replacing existing rails or moving focus.
 function supplement(data,extra){
  if(!extra?.length)return;
  if(document.body.inert){
   window.addEventListener('cinemate:catalog-resume',()=>supplement(data,extra),{once:true});
   return
  }
  const previous=new Set(groups.map(g=>g.key));
  if(!accept(data.series,data.indexVersion,extra))return;
  if(activeGroup||norm(search.value)){
   if(!grid.contains(document.activeElement))render();
   else{
    const afterFocus=()=>queueMicrotask(()=>{
     if(grid.contains(document.activeElement))return;
     grid.removeEventListener('focusout',afterFocus);
     if(activeGroup||norm(search.value))render()
    });
    grid.addEventListener('focusout',afterFocus);
   }
   return;
  }
  const tail=grid.querySelector('.discovery-tail');
  for(const g of groups){
   if(!previous.has(g.key)){
    addShelf(grid,g.title,shelfItems(g),g.key,tail);
   }else if(g.key==='coleccion-anime'){
    const row=grid.querySelector('[data-shelf-key="coleccion-anime"]');
    const list=selections.get(g.key);
    if(!row||!list)continue;
    const seen=new Set(list.map(s=>s.slug));
    const additions=g.items.filter(s=>!seen.has(s.slug)).slice(0,20-list.length);
    list.push(...additions);
    const rail=row.querySelector('.shelf-rail');
    if(!rail.querySelector('.shelf-reserve')){
     for(const item of additions)rail.append(card(item));
     rail.dispatchEvent(new Event('scroll'));
    }
   }
  }
 }
 async function refresh(){
  try{
   let extra;
   const anime=Promise.resolve().then(()=>window.CMAnimeSeries?.()).catch(()=>[]).then(list=>extra=list||[]);
   const request=window.CineMATECache?.request||fetch;
   let response;
   try{response=await request('/api/series-index?v=2',{signal:AbortSignal.timeout(5000)})}catch{}
   if(!response?.ok)response=await request('/series-data.json',{cache:'no-cache'});
   if(!response.ok)throw Error();
   const data=await (window.CineMATECache?.readJSON?.(response)??response.json());
   activeGroup=new URLSearchParams(location.search).get('grupo')||'';
   // A deep link to a group or restored search needs the complete result set.
   if(activeGroup||search.value||!window.CineMATEMobileCatalog)await anime;
   if(!accept(data.series,data.indexVersion,extra||[]))throw Error();
   loaded=true;render();window.CineMATEMobileCatalog?.restoreList();
   if(!extra)anime.then(list=>supplement(data,list));
  }
  catch{if(!loaded){status.hidden=false;status.replaceChildren(document.createTextNode('No se pudo cargar el catálogo completo. '));const retry=node('button','shelf-all','Reintentar');retry.type='button';retry.onclick=()=>{status.textContent='Cargando series…';refresh();};status.append(retry);}}finally{status.removeAttribute('aria-busy');window.CineMATEMask?.hide()}
 }
 refresh();
})();

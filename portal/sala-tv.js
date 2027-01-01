'use strict';
(()=>{
const $=id=>document.getElementById(id),origin=location.origin;
const sections=[
 ['home','Destacados','M3 10L12 3l9 7v11h-6v-7H9v7H3Z'],
 ['tv','TV en vivo','M3 5h18v13H3zM8 21h8M10 9l5 3-5 3z'],
 ['peliculas','Películas','M2 5h20v15H2zM2 10h20M7 5l-3 5m10-5-3 5m10-5-3 5'],
 ['series','Series','M3 8h18v13H3zM6 5h12M8 2h8M10 12l5 3-5 3z'],
 ['infantil','Infantil','M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0M8 9v1m8-1v1M8 15q4 5 8 0'],
 ['documentales','Documentales','M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0M2 12h20M12 2q-8 10 0 20 8-10 0-20'],
 ['musica','Música','M9 17V5l12-3v13M9 17a3 3 0 1 0-6 0 3 3 0 0 0 6 0m12-2a3 3 0 1 0-6 0 3 3 0 0 0 6 0'],
];
const rail=$('rail'),wall=$('wall'),play=$('play'),shade=$('shade');
const cache={},buttons=[],fields=['login','password','remember','submit','cancel'].map($);
const fmt=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const slug=s=>fmt(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100).replace(/-+$/,'')||'pelicula';
let section=0,pos=0,rows=[],visible=[],epoch=0,checking=null,busy=false,failed=false,focusBefore,session=null;
const search=$('search'), dots=$('dots');
let slides=[],slide=0,hero=false,rotation,detail=null,returnPos=0,photoToken=0;
const positions=new Map();
// Retain a second row only for Movies and Series. Do not cache detail or personal rows.
function keepRow(key,entry){
 const prior=lastRow.get(key);
 if((key==='peliculas'||key==='series')&&prior?.view===entry.view&&prior.start!==entry.start){
  entry.previous={view:prior.view,start:prior.start,nodes:prior.nodes}
 }
 lastRow.set(key,entry)
}
// Keep the original limit of three decoded backdrops on memory-constrained TVs.
const views=new Map(),lastRow=new Map(),backdrops=new Map();
const catalogs=['peliculas','series','infantil','documentales','musica'];
const reusable=k=>k==='home'||catalogs.includes(k);
// Share the same three image slots across the most recently visited catalogs.
function retainBackdrop(key,entry){
 backdrops.delete(key);
 backdrops.set(key,entry);
 if(backdrops.size>3)backdrops.delete(backdrops.keys().next().value)
}
function dropHome(){
 views.delete('home');lastRow.delete('home');backdrops.delete('home')
}
function keepView(key,list,featured=[]){
 const model=shelves?.get(list);
 if(!reusable(key)||!list.length||model?.incomplete||(!model&&key==='home'))return;
 views.set(key,{list,featured,labels:homeLabels,progress:model?.progress})
}
let columns=new Map(),catalogColumns;
let homeOrder=[],homeLabels=[];
function homeRows(list){
 homeLabels=[];
 const groups=window.CMDiscover.groups(list,['Grandes éxitos de taquilla','Clásicos que hicieron historia','Lo mejor de CineMATE']);
 const chosen=new Set();
 const first=[];
 // The remote moves by five cards. Leave partial groups in the chronological list.
 for(const {label,items} of groups){
  const batch=items.filter(m=>!chosen.has(m)&&(m.wide||m.poster)).slice(0,5);
  if(batch.length!==5)continue;
  homeLabels.push(label);
  for(const m of batch){chosen.add(m);first.push(m)}
 }
 return first.concat(list.filter(m=>!chosen.has(m)));
}
const saveTV=$('saveTV');
const catalogSections=sections.slice(1);
sections.push(
 ['resume','Continuar viendo','M22 12A10 10 0 1 1 12 2M12 6v6l4 2'],
 ['saved','Mi lista','M6 3h12v18l-6-4-6 4Z'],
 ['explore','Explorar','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z']
);
let folders=[],profile='',favorites=[],profileReady,partial=false,saveAfterLogin=false;
const personal=()=>current()==='resume'||current()==='saved';
function readRows(key){
 try{const list=JSON.parse(localStorage.getItem(key));return Array.isArray(list)?list.filter(Boolean):[]}catch{return []}
}
function progressRows(){
 return profile?readRows('cm-progress-v1:'+profile).reverse():[]
}
function watching(){
 const recent=new Map();
 for(const row of progressRows()){
  const key=String(row.key||'');
  if(key.startsWith('movie:')&&row.time>=10)recent.set('peliculas:'+key.slice(6),row);
  if(/^series:[^:]+$/.test(key)&&Number.isInteger(row.episode))recent.set(key,row)
 }
 return recent
}
function updateSave(m){
 saveTV.hidden=!m||!!m.children;
 const saved=m&&favorites.includes(identity(m));
 saveTV.textContent=saved?'✓ Mi lista':'+ Mi lista';
 saveTV.setAttribute('aria-pressed',String(!!saved));
 saveTV.title=saved?'Quitar de Mi lista':'Agregar a Mi lista'
}
saveTV.onclick=()=>{
 const m=item();if(!m||m.children||checking||!shade.hidden)return;
 if(!profile){
  if(session){saveTV.textContent='Perfil no disponible';return}
  saveAfterLogin=true;focusBefore=saveTV;
  $('chosen').textContent=m.title;$('submit').textContent='Ingresar y guardar';
  shade.hidden=false;lastField=0;focus($('login'));return
 }
 const id=identity(m),next=favorites.includes(id)?favorites.filter(x=>x!==id):[id,...favorites];
 try{localStorage.setItem('cm-tv-list:'+profile,JSON.stringify(next))}
 catch{saveTV.textContent='No se pudo guardar';return}
 favorites=next;updateSave(m);
 if(current()==='saved'&&!next.includes(id)){
  const index=detail?returnPos:pos;
  rows=rows.filter(x=>identity(x)!==id);apply(true,index)
 }
};
function tidy(value){
 return String(value||'').replace(/\*\*|[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'')
  .replace(/(?:\s*[|–—-]\s*)?(?:pel[ií]cula completa|full movie|audio latino|en espa[nñ]ol latino|full hd|1080p|720p)\s*$/i,'')
  .replace(/\s+/g,' ').trim()
}
const families=[
 ['Harry Potter',/\bharry potter\b/],['Star Wars',/\b(star wars|la guerra de las galaxias)\b/],
 ['Indiana Jones',/\bindiana jones\b/],['Volver al futuro',/\b(volver al futuro|back to the future)\b/],
 ['El padrino',/^(el padrino|the godfather)( |$)/],['Rocky',/^rocky( |$)/],
 ['El Señor de los Anillos',/\b(el senor de los anillos|lord of the rings)\b/],
 ['Batman',/\bbatman\b/],['Spider-Man',/\b(spider man|el hombre arana)\b/],
 ['Superman',/\bsuperman\b/],['Star Trek',/\bstar trek\b/]
];
function folder(title,children,summary=''){
 const first=children[0];
 return {title,id:title,section:'explore',children,summary,number:1,
  genre:children.length+(first?.children?' colecciones':' títulos'),wide:first?.wide,poster:first?.poster}
}
function unique(list){
 const seen=new Set();
 return list.filter(m=>{
  if(seen.has(m.id))return false;
  seen.add(m.id);for(const id of m.copies||[])seen.add(id);return true
 })
}
function collections(list,extract){
 const groups=new Map();
 for(const m of list)for(const label of new Set(extract(m))){
  const key=cleanText(label);
  if(!key||/^(varios|desconocido|sin datos|n a|unknown)$/.test(key))continue;
  if(!groups.has(key))groups.set(key,folder(label,[]));
  groups.get(key).children.push(m)
 }
 return [...groups.values()].filter(g=>g.children.length>1)
  .sort((a,b)=>b.children.length-a.children.length||a.title.localeCompare(b.title,'es'))
  .map(g=>folder(g.title,g.children.sort((a,b)=>(+a.year||9999)-(+b.year||9999))))
}
function weekly(films){
 const today=new Date();
 const week=Math.floor((today.getTime()-Date.UTC(1970,0,5,3))/604800000);
 const themes=[['Cine argentino',/argentin/],['Noche de terror',/terror|horror/],['Tiempo de western',/western|oeste/],
  ['Historias de amor',/romance|romantic/],['Cine clásico',/clasico/],['A pura acción',/accion/],['Comedias',/comedia/],['Suspenso',/suspenso|thriller/]];
 for(let i=0;i<themes.length;i++){
  const [name,pattern]=themes[(week+i)%themes.length];
  const picks=films.filter(m=>pattern.test(fmt([m.genre,m.country].join(' '))));
  if(!picks.length)continue;
  const start=(week*7)%picks.length;
  return {name,picks:picks.slice(start).concat(picks.slice(0,start)).slice(0,20)}
 }
 return {name:'Selección de CineMATE',picks:films.slice(week%films.length).concat(films.slice(0,week%films.length)).slice(0,20)}
}
function discover(movies,series){
 const films=unique(movies),year=new Date().getFullYear();
 const result=[];
 const add=(name,items,info)=>{if(items.length)result.push(folder(name,items,info))};
 for(const {label,items} of window.CMDiscover?.groups([...films,...series])||[])add(label,items);
 const feature=weekly(films);
 add('Esta semana · '+feature.name,feature.picks,'La selección semanal de CineMATE');
 const history=new Set([...watching().keys(),...(profile?readRows('cm-tv-seen:'+profile):[])]);
 const all=[...films,...series],byId=new Map(all.map(m=>[identity(m),m]));
 const watched=[...history].map(k=>byId.get(k)).filter(Boolean).slice(0,12);
 if(watched.length){
  const weights=new Map();
  const tags=m=>[...(m.directors||[]),...(m.cast||[]).slice(0,6),...(m.genre||'').split(/[,;·|/]/)].map(cleanText).filter(Boolean);
  watched.forEach((m,i)=>tags(m).forEach(t=>weights.set(t,(weights.get(t)||0)+12-i)));
  const ranked=all.filter(m=>!history.has(identity(m))).map(m=>[m,tags(m).reduce((n,t)=>n+(weights.get(t)||0),0)])
   .filter(pair=>pair[1]).sort((a,b)=>b[1]-a[1]).slice(0,40).map(pair=>pair[0]);
  add('Para vos',ranked,'Según los géneros, el reparto y la dirección de lo que viste.')
 }
 const recent=films.filter(m=>m.release?Date.parse(m.release)<=Date.now()&&Date.parse(m.release)>=Date.now()-365*86400000:+m.year===year);
 add('Estrenos recientes',recent.sort((a,b)=>String(b.release||b.year).localeCompare(String(a.release||a.year))),'Últimos doce meses o año en curso cuando solo conocemos el año.');
 add('Agregadas recientemente',films.slice().reverse().sort((a,b)=>(b.added||'').localeCompare(a.added||'')).slice(0,60),'Novedades del catálogo de películas.');
 add('Sagas y universos',collections(films,m=>[...(m.groups||[]),...families.filter(([,re])=>re.test(cleanText(m.title))||(m.aliases||[]).some(a=>re.test(cleanText(a)))).map(([name])=>name)]));
 add('Por intérprete',collections(all,m=>window.CMDiscover?.info(m).cast||m.cast||[]));
 add('Por dirección',collections(films,m=>m.directors||[]));
 return result
}
async function loadShelf(key,token){
 await profileReady;
 const ids=key==='resume'?[...watching().keys()]:favorites;
 const names=key==='explore'?['peliculas','series']:catalogSections.map(x=>x[0]).filter(k=>ids.some(id=>id.startsWith(k+':')));
 const lists=await Promise.allSettled(names.map(data));
 if(token!==epoch)return [];
 partial=lists.some(r=>r.status==='rejected');
 if(partial&&(!lists.some(r=>r.status==='fulfilled')||key==='explore'&&!lists[0].value))throw Error();
 if(key==='explore')return discover(lists[0].value,lists[1].value||[]);
 const map=new Map(lists.flatMap(r=>r.value||[]).map(m=>[identity(m),m]));
 return ids.map(id=>map.get(id)).filter(Boolean)
}
function openFolder(m){
 folders.push({rows,pos,name:m.title});rows=m.children;apply(true)
}
function closeFolder(){
 const last=folders.pop();rows=last.rows;apply(true,last.pos)
}

// The original flat lists still back the hero, details and search.
const shelves=window.CMTVShelves;
const catalogView=list=>shelves?.get(list)?.view||list;
function cell(index){
 const layout=shelves?.get(visible);
 const page=layout?layout.byIndex[index]:Math.floor(index/5);
 const band=layout?.bands[page];
 const offset=index-(band?.start||0);
 const col=offset%5,start=index-col;
 return {page,band,offset,col,start,end:Math.min(start+5,band?.end??visible.length)}
}
function snapshot(){
 const index=detail?returnPos:pos,card=catalogView(rows)[index],layout=shelves?.get(rows);
 return {section,tvFilter,selectedId:inLive()?visible[pos]?.id:card?.id,shelf:layout?.bands[layout.byIndex[index]]?.label,selectedSection:card?.section,homeOrder,path:folders.map(f=>f.name),pos:detail?returnPos:pos,heroId:hero?item()?.id:null,
  columns:[...(detail?catalogColumns:columns)]}
}
function moveTo(next,vertical=0){
 const source=cell(pos);
 if(source.band&&!visible[next]){
  const bands=shelves.get(visible).bands;
  next=next>pos?bands[source.page+1]?.start:bands[source.page-1]?.end-1;
  if(!visible[next])return
 }
 const target=cell(next);
 columns.set(source.page,source.offset);
 pos=next;
 if(source.start===target.start)focus(selectedButton());
 else showPage(true,vertical)
}
function moveRow(d,repeat){
 const source=cell(pos),page=source.page+d;
 if(page<0){
  if(!repeat&&!featured())focus(play);
 }else{
  const next=shelves?.get(visible)?.bands[page];
  const start=next?.start??page*5;
  if(source.band&&!next)return;
  if(start<visible.length)moveTo(Math.min(start+(columns.get(page)??source.col),(next?.end??visible.length)-1),d)
 }

}
const current=()=>sections[section][0],item=()=>hero?slides[slide]:detail||visible[pos];
function drawSlides(){
 const pool=rows.filter(m=>m.wide);
 if(!pool.length)pool.push(...rows.filter(m=>m.poster));
 for(let i=0;i<Math.min(8,pool.length);i++){
  const j=i+Math.floor(Math.random()*(pool.length-i));
  [pool[i],pool[j]]=[pool[j],pool[i]];
 }
 const editorial=rows.find(m=>window.CMDiscover?.info(m).labels.has('Lo mejor de CineMATE')&&(m.wide||m.poster))||weekly(rows).picks.find(m=>m.wide||m.poster);
 if(editorial&&pool.includes(editorial))pool.unshift(...pool.splice(pool.indexOf(editorial),1));
 if(window.CMDiscover?.rank){
  const rank=window.CMDiscover.rank;
  const hits=pool.filter(m=>rank(m)<Infinity).sort((a,b)=>rank(a)-rank(b)).slice(0,5);
  return hits.concat(pool.filter(m=>!hits.includes(m))).slice(0,8)
 }
 return pool.slice(0,8)
}
function carousel(saved){
 slides=drawSlides();
 if(homeOrder.length){
  const wanted=new Set(homeOrder),found=new Map();
  for(const m of rows)if(wanted.has(m.id))found.set(m.id,m);
  slides=homeOrder.map(id=>found.get(id)).filter(Boolean)
   .concat(slides.filter(m=>!wanted.has(m.id))).slice(0,8)
 }
 homeOrder=slides.map(m=>m.id);
 const prior=homeOrder.indexOf(saved?.heroId);
 slide=Math.max(0,prior);hero=!!slides.length&&(!saved||prior>=0);
}
function rotate(){
 clearTimeout(rotation);
 if(!hero||slides.length<2||document.hidden||!shade.hidden||checking||busy||document.activeElement!==play)return;
 rotation=setTimeout(()=>stepSlide(1),5000);
}
function stepSlide(d){
 slide=(slide+d+slides.length)%slides.length;
 title(item());
}
function featured(){
 if(section||!slides.length||detail)return false;
 hero=true;title(item());focus(play);return true
}
play.onfocus=rotate;play.onblur=()=>clearTimeout(rotation);
document.addEventListener('visibilitychange',rotate);
function choose(m){
 if(!m)return;
 if(m.children){openFolder(m);return}
 if(m.section==='tv'){title(m);focus(play);return}
 if(!detail){returnPos=pos;catalogColumns=columns}
 detail=m;hero=false;columns=new Map();
 const tag=m.tag;
 const source=shelves?.get(rows)?.related.get(m.section)||rows;
 visible=source.filter(x=>x!==m&&tag&&x.tag===tag);
 if(!visible.length)visible=source.filter(x=>x!==m);
 pos=0;
 if(visible.length)showPage(false);
 else{wall.replaceChildren();$('group').textContent=$('counter').textContent='';title(m)}
 focus(play)
}
function leaveDetail(){
 if(!detail)return;
 detail=null;apply(false,returnPos);columns=catalogColumns;
}
function focus(el){if(el)el.focus({preventScroll:true})}
function time(){$('clock').textContent=new Date().toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit',hour12:false})}
time();setInterval(time,30000);
function setUser(u){
 const nextProfile=String(u?.username||u?.id||'').toLowerCase();
 if(nextProfile!==profile&&views.get('home')?.progress)dropHome();
 profile=nextProfile;
 favorites=profile?readRows('cm-tv-list:'+profile).filter(x=>typeof x==='string'):[];
 if(item())updateSave(item());
 $('logout').hidden=!u;session=u;if(inLive())cuePreview();$('account').textContent=u?(u.name||u.username||'Mi cuenta'):'Invitado'}
const toHex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
async function proof(password,salt){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 const bytes=Uint8Array.from(salt.match(/../g),x=>parseInt(x,16));
 return toHex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes,iterations:600000},key,256)));
}
async function api(action,data={},controller=new AbortController()){
 const limit=setTimeout(()=>controller.abort(),18000);
 let r;try{r=await fetch('/api/accounts',{signal:controller.signal,method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({action,...data})})}catch{throw Error('Revisá la conexión y volvé a intentar.')}finally{clearTimeout(limit)}
 let j;try{j=await r.json()}catch{throw Error('El servicio no respondió correctamente. Volvé a intentar.')}if(!r.ok||!j.ok)throw Object.assign(Error(j.error||'No se pudo completar el ingreso.'),{status:r.status});return j;
}
// Share only the outstanding profile read. A cancelled Play must not cancel startup.
let profileRead;
function readProfile(){
 if(!profileRead)profileRead=api('me',{profileOnly:true}).finally(()=>{profileRead=null});
 return profileRead
}
async function data(key){
 if(key==='infantil')return (await feedData(key)).filter(m=>!window.CMDiscover?.childAnime(m));
 if(key!=='series')return feedData(key);
 const [series,children]=await Promise.all([feedData(key),feedData('infantil').catch(()=>[])]);
 const ids=new Set(series.map(m=>m.id));
 const anime=children.filter(m=>window.CMDiscover?.childAnime(m)&&!ids.has(m.id));
 return series.concat(anime.map((m,i)=>({...m,section:'series',collectionAnime:true,genre:'Anime',tag:'Anime',number:series.length+i+1})));
}
// Only the public, filtered /api/sala movie cards. Never persist playback or account responses.
let movieViewsStale=false;
const movieBackup='cm-tv-public-movies-v17';
// Keep serialization off the initial render path, even on slower WebViews.
function saveMovies(list){
 const time=Date.now(),parts=[];
 let index=0,size=0,compact=false;
 function schedule(){
  if(window.requestIdleCallback)window.requestIdleCallback(step,{timeout:1500});
  else setTimeout(step,32)
 }
 function step(){
  try{
   const stop=performance.now()+4;
   do{
    const batch=list.slice(index,index+48);
    if(!validMovies(batch))return;
    const part=JSON.stringify(compact?batch.map(({cast,credits,aliases,summary,...card})=>card):batch).slice(1,-1);
    parts.push(part);size+=part.length+1;index+=batch.length;
    if(size>=3500000){
     if(compact){sessionStorage.removeItem(movieBackup);return}
     compact=true;index=size=parts.length=0;
     return schedule()
    }
   }while(index<list.length&&performance.now()<stop);
   if(index<list.length)return schedule();
   const raw='{"time":'+time+',"compact":'+compact+',"list":['+parts.join(',')+']}';
   if(raw.length<3500000)sessionStorage.setItem(movieBackup,raw)
  }catch{}
 }
 setTimeout(schedule,350)
}
function validMovies(list){
 return Array.isArray(list)&&list.length&&
   list.every(m=>m&&typeof m.id==='string'&&m.id&&typeof m.title==='string'&&m.title&&
    (!m.copies||Array.isArray(m.copies))&&[m.poster,m.wide].every(v=>!v||typeof v==='string'&&/^(?:https:\/\/|\/(?!\/))/.test(v)))
}
function readMovies(){
 try{
  const {time,list,compact}=JSON.parse(sessionStorage.getItem(movieBackup));
  const age=Date.now()-time;
  if(Number.isFinite(time)&&age>=0&&age<6*3600000&&validMovies(list)&&
     list.some(m=>String(m.id)===String(saved.returnCard.id)))return {list,compact:compact!==false,age}
 }catch{}
}
function prepareFeed(key,list){
 return list.map((m,i)=>{
  // Leave the public feed unchanged until its idle backup finishes.
  if(key==='peliculas')m={...m};
  m.section=key;m.number=i+1;
  if(key!=='tv'){
   m.routeTitle=m.title;
   m.title=tidy(m.title)||m.title;
   m.genre=tidy(m.genre);
   if(!/^\d{4}$/.test(m.year))m.year='';
  }
  m.tag=key==='tv'?m.country:(m.genre||'').split(/[,;·|/]/)[0].trim();
  return m
 })
}
function feedData(key){
 const prepare=list=>prepareFeed(key,list);
 if(cache[key])return cache[key];
 // Reuse the head request exactly once; no duplicate download on TV WebView.
 const early=key==='peliculas'&&window.cmTVHomeFeed;
 if(early)delete window.cmTVHomeFeed;
 async function requestFeed(retry=false){
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),20000);
  try{
   const response=await fetch('/api/sala?v=17&seccion='+key+(key==='tv'?'&external=1':''),{
    signal:abort.signal,...(retry?{cache:'reload'}:{})
   });
   if(!response.ok)throw Error('TV feed '+response.status);
   return await response.json()
  }finally{clearTimeout(timer)}
 }
 function nonempty(list){
  if(!Array.isArray(list)||!list.length)throw Error('Empty TV feed');
  if(key==='peliculas'&&list.some(m=>!m||typeof m!=='object'))throw Error('Invalid TV feed');
  return list
 }
 // Returning from a film is a new document in many Android TV WebViews.
 // Restore public cards first. A compact snapshot still needs full search metadata.
 const prior=key==='peliculas'&&saved?.returnCard?.section==='peliculas'?readMovies():null;
 // A recent full snapshot needs no network. Older snapshots paint immediately
 // and revalidate once in the background when returning from playback.
 if(prior&&!prior.compact&&!early&&prior.age<300000){
  const restored=Promise.resolve(prepare(prior.list));
  cache[key]=restored;
  return restored
 }
 const first=(early||requestFeed()).then(nonempty);
 // Retry only movies, including failed preloads. Both screens share this attempt.
 const network=key!=='peliculas'?first:first.catch(async()=>{
  await new Promise(resolve=>setTimeout(resolve,600));
  return nonempty(await requestFeed(true))
 });
 const backup=prior?.list;
 const fresh=key==='peliculas'?network.then(list=>{
  if(backup&&!validMovies(list))throw Error('Invalid movie refresh');
  saveMovies(list);return list
 }):network;
 const feed=backup?Promise.resolve(backup):fresh;
 const task=feed.then(list=>{
  const prepared=prepare(list);
  if(list===backup){
   fresh.then(latest=>{
    if(cache[key]!==task)return;
    const cards=prepare(latest);
    cache[key]=Promise.resolve(cards);
    movieViewsStale=true;
    // Keep the mounted row and its focus intact. The next visit uses fresh cards.
   }).catch(()=>{}); // Keep the usable session copy if the refresh fails.
  }
  return prepared
 }).catch(e=>{delete cache[key];throw e});
 cache[key]=task;
 return task
}
function remember(){
 // Store only presentation fields for the visible row. No links to media,
 // event handlers, full catalogs or folder contents go in the return preview.
 const {start,end}=cell(pos);
 const strip=!inLive()&&!personal()&&current()!=='explore'?visible.slice(start,end).map(
  ({section,id,title,poster,wide,number,children})=>({section,id,title,poster,wide,number,children:!!children})
 ):[];
 try{sessionStorage.setItem('sala-v6',JSON.stringify({...snapshot(),strip,returnCard:item()?.section!=='tv'?item():null,returnGroup:$('group').textContent,detailId:detail?.id,detailSection:detail?.section,finder:fromResults?{term,restoreId,originView,browse}:null}))}catch{}
}
const colors=['#354e76','#583c77','#843d59','#8d502d','#325483','#334264'];
// Fetch missing art only for visible TV cards. Never block navigation or
// overwrite a different selection after a slow response.
const artPending=new Map(), artQueue=[];
let artBusy=0;
function drainArt(){
 while(artBusy<3&&artQueue.length){
  const {mark,m,id}=artQueue.shift();
  if(!mark.isConnected)continue;
  let task=artPending.get(id);
  if(!task){
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000);
   task=fetch('/api/ok-info?id='+id,{signal:ctrl.signal})
    .then(r=>r.ok?r.json():{}).catch(()=>({})).finally(()=>{
     clearTimeout(timer);artPending.delete(id);
    });
   artPending.set(id,task);
  }
  artBusy++;
  task.then(data=>{
   if(!mark.isConnected||!/^https:\/\//.test(data.poster||''))return;
   const img=document.createElement('img');img.alt='';img.referrerPolicy='no-referrer';
   if(mark.parentElement?.id==='photo')img.className='portrait';
   img.onload=()=>{
    if(!mark.isConnected||img.naturalWidth<100)return;
    if(!m.summary&&data.synopsis)m.summary=data.synopsis;
    m.poster=data.poster;
    mark.replaceWith(img);
   };
   img.src=data.poster;
  }).finally(()=>{artBusy--;drainArt()});
 }
}
const missingArt=new WeakMap();
const artObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries)if(isIntersecting){
  artObserver.unobserve(target);
  const job=missingArt.get(target);
  if(job)artQueue.push(job);
 }
 drainArt();
}):null;
function fallback(host,m){
 const branded=m.section==='peliculas'||m.section==='series';
 const mark=document.createElement('em');
 if(branded){
  mark.className='cm-missing-art';
  mark.textContent=m.title;
  mark.setAttribute('aria-hidden','true');
  host.style.backgroundImage='none';
 }else{
 mark.textContent=m.title.split(/\s+/).slice(0,4).filter(w=>/[a-z0-9]/i.test(fmt(w))).map(w=>w[0]).join('').toUpperCase();
 if(mark.textContent.length<2)mark.textContent=m.title.slice(0,4);
 host.style.backgroundImage='radial-gradient(ellipse at 80% 40%,'+colors[m.number%colors.length]+',#101620 80%)';
 }
 host.prepend(mark);
 const id=String(m.id).match(/^editorial-ok-(\d+)$/)?.[1]||m.artKey;
 if(id&&artObserver){
  missingArt.set(mark,{mark,m,id});
  artObserver.observe(mark);
 }
}
rail.addEventListener('focusin',()=>document.body.classList.add('navOpen'));
rail.addEventListener('focusout',e=>{
 if(!rail.contains(e.relatedTarget))document.body.classList.remove('navOpen')
});
// Only the live TV section uses a vertical, windowed list.
const inLive=()=>current()==='tv'&&visible.length>0&&!failed;
const preview=$('livePreview'),statusLine=$('liveStatus');
let tuneDelay,previewTimeout,previewFrame,previewId;
let previewBadge,previewBadgeTimer;
function clearPreviewBadge(){
 clearTimeout(previewBadgeTimer);
 previewBadge?.remove();previewBadge=null
}
function showPreviewBadge(m){
 const badge=document.createElement('div');
 badge.id='previewBadge';badge.setAttribute('aria-hidden','true');
 badge.style.cssText='position:absolute;inset:0;z-index:2;pointer-events:none;display:flex;flex-direction:column;justify-content:space-between';
 const bar='display:flex;align-items:center;box-sizing:border-box;padding:0 4%;background:#0b1321;color:white;font:600 1.35vw Arial,sans-serif';
 const top=document.createElement('div'),bottom=document.createElement('div');
 top.style.cssText=bar+';height:20%';
 const label=document.createElement('span');
 label.style.cssText='overflow:hidden;white-space:nowrap;text-overflow:ellipsis';
 label.textContent='Estás viendo: '+m.title;top.append(label);
 bottom.style.cssText=bar+';height:18%;justify-content:space-between;color:#edcf92';
 const live=document.createElement('span');
 live.style.cssText='color:white;font-size:1.05vw;letter-spacing:.08em';
 live.textContent='● EN VIVO';
 bottom.append('CineMATE  ·  '+String(m.number).padStart(3,'0'),live);
 badge.append(top,bottom);previewBadge=badge;preview.append(badge);
 previewBadgeTimer=setTimeout(clearPreviewBadge,6000)
}
function stopPreview(reuse=false){
 clearPreviewBadge();
 clearTimeout(tuneDelay);clearTimeout(previewTimeout);
 previewId=null;
 // Reuse only a ready, same-origin player. Events such as pagehide always dispose it.
 let kept=false;
 if(reuse===true){
  try{kept=previewFrame?.contentWindow?.cmTunePreview?.(null)===true}catch{}
 }
 if(!kept){previewFrame?.remove();previewFrame=null}
 statusLine.hidden=false;statusLine.textContent=''
}
function cuePreview(){
 if(radio||!inLive()||!finder.hidden||!shade.hidden||document.hidden){stopPreview();return}
 const m=item();
 if(previewId===m.id&&session)return;
 stopPreview(Boolean(session));
 if(!session){statusLine.textContent='Ingresá para ver la señal en vivo';return}
 previewId=m.id;
 statusLine.textContent='Sintonizando…';
 if(m.poster){
  const logo=new Image();
  logo.alt='';logo.referrerPolicy='no-referrer';
  logo.style.cssText='position:absolute;bottom:56%;width:24%;height:27%;object-fit:contain';
  logo.onerror=()=>logo.remove();logo.src=m.poster;statusLine.prepend(logo)
 }
 // Coalesce remote repeats without reloading the guide and player libraries.
 tuneDelay=setTimeout(()=>{
  const title=m.title+' en vivo';
  previewTimeout=setTimeout(()=>{statusLine.textContent='Vista previa no disponible'},18000);
  if(previewFrame){
   previewFrame.title=title;
   try{if(previewFrame.contentWindow.cmTunePreview(m.id))return}catch{}
   previewFrame.remove()
  }
  const frame=document.createElement('iframe');
  frame.title=title;frame.tabIndex=-1;frame.allow='autoplay; encrypted-media';
  frame.src=destination(m)+'?cmPreview=1';
  previewFrame=frame;preview.append(frame)
 },120)
}
window.addEventListener('message',e=>{
 if(!previewFrame||e.origin!==origin||e.source!==previewFrame.contentWindow||e.data?.channel!==previewId)return;
 if(e.data.state!=='playing'&&e.data.state!=='unavailable')return;
 clearTimeout(previewTimeout);
 if(e.data.state==='unavailable')clearPreviewBadge();
 else if(!statusLine.hidden)showPreviewBadge(item());
 statusLine.hidden=e.data.state==='playing';
 statusLine.textContent=statusLine.hidden?'':'Vista previa no disponible'
});
window.addEventListener('pagehide',stopPreview);
document.addEventListener('visibilitychange',()=>{if(inLive())cuePreview()});
function selectedButton(){
 return inLive()?wall.querySelector('[aria-current="true"]'):wall.children[pos%5]
}
function liveRows(move){
 const first=Math.max(0,Math.min(pos-3,visible.length-7));
 const nodes=[];
 const prior=new Map([...wall.children].map(b=>[b.dataset.channel,b]));
 $('group').textContent=['TV en vivo',tvFilter?.topic,tvFilter?.country].filter(Boolean).join(' · ');
 $('counter').textContent='';
 for(let i=first;i<Math.min(first+7,visible.length);i++){
  const m=visible[i],old=prior.get(m.id);
  if(old&&old.dataset.index===String(i)){
   old.setAttribute('aria-current',String(i===pos));nodes.push(old);continue
  }
  const button=document.createElement('button');
  button.dataset.channel=m.id;button.dataset.index=String(i);
  button.className='tile live';button.setAttribute('aria-current',String(i===pos));
  const number=document.createElement('small'),logo=document.createElement('div'),name=document.createElement('span');
  number.textContent=String(m.number).padStart(3,'0');
  name.textContent=m.title;logo.textContent=m.title.slice(0,2).toUpperCase();
  if(m.poster){
   const image=new Image();image.alt='';image.referrerPolicy='no-referrer';
   image.onload=()=>logo.replaceChildren(image);image.src=m.poster
  }
  button.append(number,logo,name);
  button.onclick=()=>{if(i===pos)watch();else{pos=i;liveRows(true)}};
  nodes.push(button)
 }
 wall.replaceChildren(...nodes);title(item());
 if(move)focus(selectedButton())
}

let paintedCard=null;
function title(m){
 if(!m)return;
 paintedCard=hero||detail||!reusable(current())?null:m;
 $('label').textContent=(sections.find(x=>x[0]===m.section)||[])[1];
 updateSave(m);
 $('name').textContent=m.title;
 $('name').style.fontSize=m.title.length>56?'2.28vw':m.title.length>42?'2.65vw':'';
 $('name').title=m.title;
 $('meta').textContent=[m.year,m.genre,m.country].filter(Boolean).join('   ·   ');
 $('story').textContent=m.section==='tv'?(m.summary||''):tidy(m.summary);
 if(inLive()){
  play.textContent='▶　Ver en vivo';play.hidden=false;cuePreview();return
 }
 const photo=$('photo');
 dots.replaceChildren();
 if(hero)slides.forEach((x,i)=>{const dot=document.createElement('i');if(i===slide)dot.className='on';dots.append(dot)});
 rotate();
 const id=m.section+':'+m.id;
 if(photo.dataset.id!==id){
  photo.dataset.id=id;
  if(!hero&&m.section==='tv')photo.replaceChildren();
  const token=++photoToken;
  const key=current(),ready=backdrops.get(key);
  if(ready?.id===id&&ready.src===(m.wide||m.poster)){
   retainBackdrop(key,ready);
   ready.img.getAnimations?.().forEach(a=>a.cancel());
   photo.style.backgroundImage='none';photo.replaceChildren(ready.img)
  }else{
   const img=new Image();
   const firstHero=hero&&!photo.lastElementChild;
   if(firstHero)img.fetchPriority='high';
   img.alt='';img.referrerPolicy='no-referrer';
   const missing=()=>{if(token===photoToken){photo.replaceChildren();fallback(photo,m)}};
   img.onerror=()=>{
    if(token!==photoToken)return;
    if(m.wide&&m.poster&&!img.className){img.className='portrait';img.src=m.poster}
    else missing()
   };
   img.onload=async()=>{
    try{await img.decode()}catch{}
    if(token!==photoToken)return;
    if(reusable(key)&&img.naturalWidth)retainBackdrop(key,{id,src:m.wide||m.poster,img});
    const prior=photo.lastElementChild;
    photo.style.backgroundImage='none';
    photo.replaceChildren(img);
    if(hero&&!firstHero&&img.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
     if(prior&&hero&&!img.className){photo.prepend(prior);setTimeout(()=>{if(photo.lastElementChild!==prior)prior.remove()},1200)}
     img.animate([{opacity:0},{opacity:1}],{duration:hero?1200:220});
    }
   };
   if(!m.wide||m.section==='tv')img.className='portrait';
   if(m.wide||m.poster)img.src=(m.wide||m.poster).replace(/\/original\//,'/w1280/');
   else missing();
  }
  const next=hero&&slides[(slide+1)%slides.length];
  if(ready?.id!==id&&next?.wide){const preload=new Image();preload.fetchPriority='low';preload.src=next.wide.replace(/\/original\//,'/w1280/')}
 }
 const resume=current()==='resume'&&watching().get(identity(m));
 play.textContent=m.children?'Ver selección':m.section==='tv'?'▶　Ver en vivo':resume?'▶　Continuar '+(m.section==='series'?'E'+(resume.episode+1):Math.floor(resume.time/60)+':'+String(resume.time%60).padStart(2,'0')):'▶　Reproducir';
 if(m.section==='series')play.textContent='Elegir capítulo';
 play.hidden=false;
}
function showPage(move=true,direction=0){
 document.body.classList.toggle('liveGuide',inLive());
 if(inLive()){liveRows(move);return}
 wall.motion?.cancel();
 if(direction&&wall.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  wall.motion=wall.animate([{transform:'translateY('+(direction*12)+'px)',opacity:.78},{transform:'translateY(0)',opacity:1}],{duration:170,easing:'cubic-bezier(.22,.72,.22,1)'});
 }
 const {start,end,band}=cell(pos);
 $('counter').textContent='';
 $('group').textContent=detail?(visible[0]?.tag===detail.tag&&detail.tag?'Títulos similares':'Más para ver'):(folders.length?folders[folders.length-1].name:band?band.label:section?sections[section][1]:homeLabels[start/5]||'Agregadas recientemente');
 if(partial)$('counter').textContent='Carga parcial';
 if(!visible.length){
  wall.replaceChildren();updateSave(null);++photoToken;delete $('photo').dataset.id;dots.replaceChildren();$('photo').replaceChildren();$('photo').style.backgroundImage='none';$('name').textContent=failed?'No se pudo cargar la sección':'Sin resultados';
  $('story').textContent=failed?'Presioná OK para reintentar.':'Buscá otro título.';
  $('label').textContent=$('meta').textContent='';play.hidden=!failed;play.textContent='Reintentar';
  if(personal()&&!failed){
   $('name').textContent=partial?'No se pudo completar la carga':!profile?'Ingresá para ver tu selección':current()==='saved'?'Tu lista está vacía':'Todavía no hay títulos en curso';
   $('story').textContent=partial?'Volvé a abrir la sección.':!profile?'Elegí un título e ingresá al reproducir.':current()==='saved'?'Usá + Mi lista en la ficha de un título.':'Acá aparecen las películas y series con avance guardado.';
  }
  if(move)focus(failed?play:buttons[section]);return
 }
 const key=current(),recent=lastRow.get(key);
 const cached=recent?.start===start?recent:recent?.previous;
 const retain=!detail&&!folders.length&&reusable(key)&&views.get(key)?.list===rows;
 if(retain&&cached?.view===visible&&cached.start===start&&cached.nodes.length===end-start){
  if(cached!==recent)keepRow(key,cached);
  if(wall.children.length!==cached.nodes.length||cached.nodes.some((node,i)=>wall.children[i]!==node)){
   wall.replaceChildren(...cached.nodes)
  }
 }else{
  const nodes=visible.slice(start,end).map((m,i)=>tile(m,start+i));
  if(retain)keepRow(key,{view:visible,start,nodes});
  wall.replaceChildren(...nodes)
 }
 title(item());if(move)focus(hero?play:selectedButton())
}
function tile(m,index){
  const button=document.createElement('button'),caption=document.createElement('span');
  button.className='tile'+(m.section==='tv'?' live':m.children?' folder':'');
  if(m.wide||m.poster){
   const img=document.createElement('img');img.alt='';img.decoding='async';img.referrerPolicy='no-referrer';
   if(!section&&!detail&&index<5)img.fetchPriority='high';
   const missing=()=>{img.remove();fallback(button,m)};
   img.onerror=()=>{img.onerror=missing;if(m.wide&&m.poster&&m.wide!==m.poster)img.src=m.poster;else missing()};
   img.src=(m.wide||m.poster).replace(/\/(?:original|w1280)\//,'/w500/');button.append(img)
  }else fallback(button,m)
  caption.textContent=(m.section==='tv'?String(m.number).padStart(3,'0')+' · ':'')+m.title;
  const frame=document.createElement('div');
  frame.className='caption';frame.append(caption);button.append(frame);
  button.setAttribute('aria-label',caption.textContent);
  if(index===undefined){button.disabled=true;return button}
  button.onfocus=()=>{
   hero=false;pos=index;if(!detail&&paintedCard!==m)title(m);
   const extra=caption.scrollHeight-frame.clientHeight;
   if(extra>1&&caption.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    button.scrollTitle=caption.animate([{transform:'translateY(0)',offset:0},{transform:'translateY(0)',offset:.2},{transform:'translateY(-'+extra+'px)',offset:.8},{transform:'translateY(-'+extra+'px)',offset:1}],
     {duration:Math.max(4600,extra*85),iterations:Infinity,direction:'alternate',easing:'linear'})
   }
  };
  button.onblur=()=>button.scrollTitle?.cancel();
  button.onclick=()=>{if(visible[index]!==m)return;pos=index;hero=false;choose(m)};
  return button
}
function apply(move=false,keep=0,render=true){
 columns=new Map();detail=null;visible=catalogView(rows);
 if(current()==='tv'&&tvFilter){
  const selected=rows[keep],list=filterChannels(tvFilter);
  if(list.length){visible=list;keep=Math.max(0,list.indexOf(selected))}
  else tvFilter=null
 }

 pos=Math.min(keep,Math.max(0,visible.length-1));
 if(!visible[pos]&&shelves?.get(visible))pos=0;

 if(render)showPage(move)
}
// Only public TV cards. Never persist accounts, progress or playback data here.
const homeKey='cm-tv-home-v2';
function cacheHome(list,featured){
 try{
  const compact=({directors,director,duration,id,title,routeTitle,section,poster,wide,year,genre,country,tag,summary,copies,artKey,number})=>
   ({directors,director,duration,id,title,routeTitle,section,poster,wide,year,genre,country,tag,summary,copies,artKey,number});
  const sample=JSON.stringify({time:Date.now(),labels:homeLabels,cards:list.slice(0,50).map(compact),featured:featured.map(compact)});
  if(sample.length<128000)localStorage.setItem(homeKey,sample);
 }catch{}
}
function recentHome(){
 try{
  const sample=window.cmTVSample||JSON.parse(localStorage.getItem(homeKey));
  delete window.cmTVSample;
  if(!sample||!(Date.now()-sample.time>=0&&Date.now()-sample.time<300000))return;
  const valid=m=>m&&m.section==='peliculas'&&typeof m.title==='string'&&typeof m.id==='string'&&
   [m.poster,m.wide].every(url=>!url||typeof url==='string'&&/^(?:https:\/\/|\/(?!\/))/.test(url))&&
   (!m.copies||Array.isArray(m.copies));
  if(!Array.isArray(sample.cards)||!sample.cards.length||sample.cards.length>50||!sample.cards.every(valid)
    ||!Array.isArray(sample.featured)||!sample.featured.length||sample.featured.length>8||!sample.featured.every(valid))return;
  return sample
 }catch{}
}
function organize(key,list,token,saved){
 if(!shelves||!['home','peliculas','series','infantil','documentales','musica'].includes(key))return;
 const initial=key==='home'?homeLabels.map((name,i)=>[name,list.slice(i*5,i*5+5)]):[];
 let model;
 if(key==='home'||key==='peliculas'){
  // A presentation failure must not hide an otherwise usable movie feed.
  try{model=shelves.build(key,list,initial,folder)}
  catch(error){console.warn('TV: no se pudieron agrupar las películas',error);return}
 }else model=shelves.build(key,list,initial,folder);
 if(key!=='home'||!model)return;
 // Append secondary shelves without blocking the first movie or moving the focus.
 const extras=Promise.all(['series','infantil','documentales','musica'].map(k=>data(k).catch(()=>[])));
 const ready=Promise.all([extras,profileReady]).then(([lists])=>{
  // A quick section change must not leave a retained home without its lower rows.
  if(token===epoch||views.get(key)?.list===list){
   const progress=watching();
   shelves.extras(model,lists,progress);
   model.progress=JSON.stringify([...progress.keys()]);
   model.incomplete=lists.some(l=>!l.length);
   const home=views.get(key);
   if(home?.list===list){
    home.progress=model.progress;
    if(model.incomplete)dropHome()
   }
  }
 });
 if(saved?.selectedSection&&saved.selectedSection!=='peliculas')return ready
}
function restoredIndex(saved){
 if(!saved?.selectedId)return -1;
 const view=catalogView(rows),layout=shelves?.get(rows);
 const matches=m=>m?.id===saved.selectedId&&(!saved.selectedSection||m.section===saved.selectedSection);
 if(layout&&matches(view[saved.pos])&&layout.bands[layout.byIndex[saved.pos]]?.label===saved.shelf)return saved.pos;
 const band=layout?.bands.find(b=>b.label===saved.shelf);
 if(band){
  for(let i=band.start;i<band.end;i++)if(matches(view[i]))return i
 }
 return view.findIndex(matches)
}
function expandHome(list){
 // Reuse mounted cards so their click handlers, focus and running animations survive.
 const byId=new Map(list.map(m=>[m.id,m]));
 const same=rows.length===Math.min(list.length,50)&&rows.every((m,i)=>list[i]?.id===m.id&&list[i].poster===m.poster&&list[i].wide===m.wide&&list[i].title===m.title);
 if(!same||!slides.every(m=>byId.has(m.id))){
  // Keep any in-flight play verification attached to the same film.
  const active=item(),updated=byId.get(active?.id);
  if(updated&&active){
   const i=list.indexOf(updated);
   list[i]=Object.assign(active,updated);
  }
  return false
 }
 const count=rows.length;
 for(let i=0;i<count;i++)Object.assign(rows[i],list[i]);
 for(const m of slides)Object.assign(m,byId.get(m.id));
 for(let i=count;i<list.length;i++)rows.push(list[i]);
 if(detail){
  const more=rows.filter(x=>x!==detail&&detail.tag&&x.tag===detail.tag);
  const related=more.length?more:rows.filter(x=>x!==detail);
  if(visible.every((m,i)=>related[i]===m)&&visible.length>=5)visible=related;
  else{
   const selected=visible[pos],move=wall.contains(document.activeElement);
   visible=related;pos=Math.max(0,visible.indexOf(selected));showPage(move);
  }
 }
 return true
}
// Parse only complete objects at the outer array level. Never persist this sample.
function firstMovies(prefix){
 if(!prefix||!/^\s*\[/.test(prefix))return [];
 let depth=0,quoted=false,last=0,count=0;
 for(let i=prefix.indexOf('[')+1;i<prefix.length;i++){
  const c=prefix[i];
  if(quoted){
   if(c==='\\')i++;
   else if(c==='"')quoted=false
  }else if(c==='"')quoted=true;
  else if(c==='{'||c==='[')depth++;
  else if(c==='}'||c===']'){
   if(--depth<0)break;
   if(!depth){last=i+1;if(++count===50)break}
  }
 }
 if(count<5)return [];
 const sample=JSON.parse(prefix.slice(0,last)+']');
 if(!validMovies(sample))return [];
 return unique(prepareFeed('peliculas',sample)).filter(m=>m.wide||m.poster)
}
let switching=false,returnRetry=null;
function cancelSwitch(){
 if(!switching)return;
 epoch++;switching=false;
 wall.style.pointerEvents='';
 $('top').inert=false;
 focus(buttons[section]);if(inLive())cuePreview()
}
async function load(n,saved,startup=false){
 // Leave the last painted view in place until the next feed is ready.
 const token=++epoch,key=sections[n][0];
 returnRetry=null;
 // Invalidate on entry, even if the refresh completed before the first render.
 if(movieViewsStale&&(key==='home'||key==='peliculas')){
  movieViewsStale=false;
  dropHome();views.delete('peliculas');lastRow.delete('peliculas');backdrops.delete('peliculas')
 }
 const warm=views.get(key);
 let preview=!warm&&!n&&!saved?recentHome():null;
 let progressive=false,waiting=true;
 if(startup&&!n&&!saved){
  const first=window.cmTVFirst;
  delete window.cmTVFirst;
  if(preview)window.cmTVHasHome=true;
  else if(first){
   first.then(prefix=>{
    if(!waiting||token!==epoch||!prefix)return;
    // Let fast downloads finish without flashing a temporary row.
    setTimeout(()=>{
     if(!waiting||token!==epoch||!switching||!finder.hidden||!shade.hidden||rail.contains(document.activeElement))return;
     let sample;
     try{sample=firstMovies(prefix)}catch{return}
     if(sample.length<5)return;
     activate();
     rows=window.CMDiscover?homeRows(sample):sample;
     carousel();
     progressive=true;preview=true;
     apply(true);wall.style.pointerEvents=''
    },Math.max(0,300-performance.now()))
   }).catch(()=>{})
  }
 }
 switching=!preview;
 clearTimeout(rotation);
 wall.style.pointerEvents='none';$('top').inert=switching;
 function activate(){
  stopPreview();clearTimeout(rotation);hero=false;detail=null;slides=[];dots.replaceChildren();
  document.body.classList.toggle('catalogMenu',reusable(key));
  folders=[];section=n;failed=false;rows=visible=[];pos=0;
  buttons.forEach((b,i)=>b.classList.toggle('current',i===n));
  tvFilter=key==='tv'?saved?.tvFilter||null:null;
  $('top').inert=false;switching=false
 }
 if(startup&&saved?.returnCard){
  section=n;
  if(Array.isArray(saved.strip)&&saved.strip.length<=5){
   wall.replaceChildren(...saved.strip.map(m=>tile(m)))
  }
  title(saved.returnCard);$('group').textContent=saved.returnGroup||'';
  buttons.forEach((b,i)=>b.classList.toggle('current',i===n))
 }
 if(preview){
  activate();
  rows=preview.cards;homeLabels=preview.labels||[];slides=preview.featured;slide=0;hero=true;
  homeOrder=slides.map(m=>m.id);
  apply(true);wall.style.pointerEvents='';
 }
 if(startup&&!preview&&!saved?.returnCard)$('group').textContent='Cargando '+sections[n][1]+'…';
 try{
  const shelf=['resume','saved','explore'].includes(key);
  // Fetch in parallel with the first paint of the saved frame.
  const paint=(preview||startup&&saved?.returnCard)&&!document.hidden?new Promise(resolve=>{
   const timer=setTimeout(resolve,80);
   requestAnimationFrame(()=>setTimeout(()=>{clearTimeout(timer);resolve()},0))
  }):null;
  // Paint the saved row before parsing a large session snapshot on a slow TV.
  const returning=paint&&startup&&saved?.returnCard?.section==='peliculas'&&(key==='home'||key==='peliculas');
  if(returning){await paint;if(token!==epoch)return}
  const items=warm?warm.list:shelf?await loadShelf(key,token):await data(n?key:'peliculas');
  waiting=false;
  if(paint&&!returning)await paint;
  if(token!==epoch)return;
  if(!shelf)partial=false;
  let full=warm||n?items:unique(items.slice().reverse()).sort((a,b)=>(b.added||'').localeCompare(a.added||''));
  if(!warm&&!n&&window.CMDiscover){
   full=homeRows(full);
  }
  if(progressive&&hero&&slide===0&&!checking&&!busy&&shade.hidden&&finder.hidden&&document.activeElement===play){
   // Reapply the normal editorial order when the viewer has not navigated.
   homeOrder=[];preview=false
  }
  if(preview){
   if(expandHome(full)){
     cacheHome(rows,slides);
     const prior=snapshot();
     organize(key,rows,token);
     keepView(key,rows,slides);
     const restored=restoredIndex(prior);
     if(detail)returnPos=Math.max(0,restored);
     else if(shelves?.get(rows)){
      visible=catalogView(rows);pos=Math.max(0,restored);
      if(pos>=5||!wall.children.length||cell(pos).band?.label!==$('group').textContent)showPage(wall.contains(document.activeElement))
     }
     return
    }
   saved={...snapshot(),detailId:detail?.id,detailSection:detail?.section};
  }
  const pending=!warm&&organize(key,full,token,saved);
  if(pending)await pending;
  if(token!==epoch)return;
  if(!preview)activate();
  rows=full;
  for(const name of saved?.path||[]){
   const view=catalogView(rows),index=view.findIndex(m=>m?.children&&m.title===name);
   if(index<0)break;
   folders.push({rows,pos:index,name});rows=view[index].children
  }
  if(!n&&!folders.length){
   if(warm){
    homeLabels=warm.labels;slides=warm.featured;
    const prior=slides.findIndex(m=>m.id===saved?.heroId);
    slide=Math.max(0,prior);hero=!!slides.length&&(!saved||prior>=0)
   }else carousel(saved)
  }
  if(!warm&&!folders.length)keepView(key,full,slides);

  const restored=restoredIndex(saved);
  const target=saved?.detailId&&finder.hidden&&catalogView(rows).find(
   m=>m?.id===saved.detailId&&(!saved.detailSection||m.section===saved.detailSection));
  apply(!rail.contains(document.activeElement)&&finder.hidden&&shade.hidden,restored>=0?restored:saved?saved.pos:0,!target);
  if(tvFinder)renderTV(document.activeElement===countryBtn);
  if(!warm&&!n&&!folders.length)cacheHome(full,slides);
  columns=new Map(saved?.columns||[]);
  if(target){
   document.body.classList.toggle('liveGuide',inLive());
   const priorFocus=document.activeElement;
   choose(target);
   if(!shade.hidden||rail.contains(priorFocus))focus(priorFocus)
  }
 }catch{
  if(token!==epoch)return;
  if(preview){
   try{localStorage.removeItem(homeKey)}catch{}
   rows=visible=[];slides=[];hero=false;detail=null;clearTimeout(rotation)
  }
  if(startup&&saved?.returnCard?.section==='peliculas'&&(key==='home'||key==='peliculas')){
   // Keep the saved frame when even the backup is unavailable.
   activate();failed=true;returnRetry=saved;
   updateSave(null);play.hidden=false;play.textContent='Reintentar';
   $('story').textContent='No pudimos actualizar el catálogo. Presioná OK para reintentar.';
   if(finder.hidden&&shade.hidden&&!rail.contains(document.activeElement))focus(play);
   return
  }
  activate();failed=true;if(tvFinder)renderTV();showPage(finder.hidden&&shade.hidden&&!rail.contains(document.activeElement))
 }
 finally{waiting=false;if(token===epoch)wall.style.pointerEvents=''}
}
function destination(m){
 const id=encodeURIComponent(m.id);
 if(m.section==='tv')return '/canal/'+id;
 if(m.section==='peliculas')return '/pelicula/'+slug([m.routeTitle||m.title,m.year].filter(Boolean).join(' '))+'--'+id;
 if(m.collectionAnime)return '/infantil.html?id='+id+'&serieTV=1';
 if(m.section==='series')return '/serie.html?id='+id;
 return '/'+m.section+'.html?id='+id+'&continuar=1'
}
function launchInfo(m){
 if(m.section==='tv')return null;
 const director=m.director||(Array.isArray(m.directors)?m.directors.join(', '):m.directors);
 const meta=[m.year,director,m.genre,m.country,m.duration?m.duration+' min':''].filter(Boolean).join(' · ');
 const art=(m.wide||m.poster||'').replace('/original/','/w1280/');
 return {title:m.title,meta,summary:tidy(m.summary||m.synopsis),art}
}
function proceed(){
 stopPreview();
 const m=selection?.card||item();if(!m)return;
 const url=new URL(destination(m),origin);
 if(selection){
  url.searchParams.set('episodio',selection.episode);
  if(selection.season!=null)url.searchParams.set('temporada',selection.season)
 }
 selection=null;
 url.searchParams.set('cmSala','1');
 const cover=launchInfo(m);
 if(cover){
  cover.itemId=url.searchParams.get('id');
  window.cmLaunch?.show(cover)
 }
 try{
  if(profile)localStorage.setItem('cm-progress-profile-v1',profile);
  else localStorage.removeItem('cm-progress-profile-v1');
  const copies=m.section==='peliculas'?(m.copies||[]).map(id=>({...m,id})).map(destination):[];
  sessionStorage.setItem('cm-tv-play',JSON.stringify({path:url.pathname,id:identity(m),profile,copies,cover}))
 }catch{}
 remember();clearTimeout(rotation);location.assign(url.href)
}
const logout=$('logout'),signOut=$('signOut'),stay=$('stay'),confirmExit=$('confirmExit');
let signingOut=false;
logout.onclick=()=>{
 if(!session||checking||busy||!shade.hidden||!finder.hidden)return;
 clearTimeout(rotation);
 $('exitInfo').textContent='Vas a liberar un lugar para otro dispositivo.';
 signOut.hidden=false;focus(stay)
};
stay.onclick=()=>{if(!signingOut){signOut.hidden=true;focus(logout)}};
confirmExit.onclick=async()=>{
 if(signingOut||signOut.hidden)return;
 signingOut=true;$('exitInfo').textContent='Cerrando sesión…';
 try{
  await api('logout');
  try{
   localStorage.removeItem('cm-progress-profile-v1');
   sessionStorage.removeItem('cm-tv-play');sessionStorage.removeItem('sala-v6')
  }catch{}
  setUser(null);location.replace('/sala-tv')
 }catch(e){
  signingOut=false;$('exitInfo').textContent=e.message;focus(confirmExit)
 }
};
function closeGate(){
 if(busy)return;
 selection=null;saveAfterLogin=false;closeKeys();shade.hidden=true;$('password').value='';$('msg').textContent='';focus(focusBefore||play);if(inLive())cuePreview()
}
// Only offer seasons present in the filtered TV feed. Keep the original
// catalog position even when playback starts in a different season.
const picker=document.createElement('div');
picker.id='episodesTV';picker.hidden=true;
picker.setAttribute('role','region');
picker.setAttribute('aria-label','Temporadas y capítulos');
picker.innerHTML='<div class="episodeBar"><h2>Episodios</h2><div class="seasonBar"><button aria-label="Temporada anterior">‹</button><strong></strong><button aria-label="Temporada siguiente">›</button></div><span role="status"></span></div><section></section><p></p>';
document.querySelector('main').append(picker);
const [previousSeason,nextSeason]=picker.querySelectorAll('button');
const episodeList=picker.querySelector('section'),seasonName=picker.querySelector('strong'),notice=picker.querySelector('[role=status]');
const hints=picker.querySelector('p'),background=[$('top'),rail,document.querySelector('header')];
let retrySeason=null,selection=null,requestSeason=null,seasonCards=[],seasonIndex=0,episodeIndex=0;
const seasonBar=picker.querySelector('.seasonBar');
seasonBar.tabIndex=-1;
let episodeView=null,onSeasons=false;
function pickerFocus(seasons){
 onSeasons=seasons;
 hints.innerHTML=seasons?
  '<b>←　→</b> Temporada<b>↓</b> Capítulos<b>↑</b> Ficha<b>Atrás</b> Volver':
  '<b>←　→</b> Capítulo<b>↑</b> '+(seasonCards.length>1?'Temporadas':'Ficha')+'<b>OK</b> Reproducir<b>Atrás</b> Volver';
 if(seasons)focus(seasonBar);
 else focus(episodeList.querySelector('[data-index="'+episodeIndex+'"]'))
}
function closeEpisodes(){
 requestSeason?.abort();requestSeason=null;
 episodeView?.abort.abort();episodeView=null;seasonCards=[];retrySeason=null;
 picker.hidden=true;document.body.classList.remove('choosingEpisodes');
 for(const el of background)el.inert=false;
 episodeList.replaceChildren();focus(play)
}
function setThumb(button,id){
 if(!/^[a-zA-Z0-9_-]{11}$/.test(id||''))return;
 const img=new Image();
 img.alt='';img.decoding='async';img.referrerPolicy='no-referrer';
 img.onload=()=>{
  if(img.naturalWidth>=300&&button.isConnected)button.querySelector('.episodeStill').replaceChildren(img)
 };
 img.src='https://i.ytimg.com/vi/'+id+'/hqdefault.jpg'
}
async function loadEpisodeArt(view){
 const {data,card}=view;
 if(!data.playlist||card.collectionAnime)return;
 try{
  const response=await fetch('/episode-thumbs/'+encodeURIComponent(card.id)+'.json',{signal:view.abort.signal});
  if(!response.ok)return;
  const entry=await response.json();
  if(view!==episodeView||entry.playlist!==data.playlist||entry.ids?.length!==data.count||!Array.isArray(entry.ids))return;
  view.ids=entry.ids;
  for(const button of episodeList.children)setThumb(button,view.ids[button.dataset.index])
 }catch{} // The series art remains visible if no stills are available.
}
function episodeTile(view,i){
 const {card,data,season,progress,last}=view;
 const ep=data.episodes?.[i],position=ep?.position??i;
 const b=document.createElement('button');
 b.dataset.index=i;
 b.innerHTML='<span class="episodeStill"></span><span class="episodeLabel"></span>';
 const label=data.directEpisodes&&ep?.title||'Episodio '+(i+1);
 b.lastElementChild.textContent=label;b.title=label;
 const art=card.wide||card.poster;
 if(art){
  const image=new Image();image.alt='';image.onerror=()=>image.remove();
  image.src=art.replace(/\/(?:original|w1280)\//,'/w500/');b.firstElementChild.append(image)
 }
 if(position===last)b.classList.add('resumeEpisode');
 const duration=ep?.seconds||ep?.minutes*60;
 const time=progress.get('series:'+card.id+':episode:'+(data.directEpisodes?ep?.id:position));
 if(time>0&&duration>0){
  const track=document.createElement('i');
  track.style.setProperty('--played',Math.min(100,time/duration*100)+'%');b.append(track)
 }
 if(view.ids)setThumb(b,view.ids[i]);
 else if(data.provider!=='okru'&&season==null)setThumb(b,ep?.id);
 b.onclick=()=>{
  if(requestSeason||retrySeason||episodeView!==view)return;
  selection={card,season,episode:season==null?position+1:ep.id};closeEpisodes();watch()
 };
 return b
}
function selectEpisode(i){
 const view=episodeView;
 if(!view||i<0||i>=view.data.count||retrySeason)return;
 episodeIndex=i;
 const count=view.data.count,start=Math.max(0,Math.min(i-2,count-5));
 // Retain overlapping cards and never mount more than five episodes.
 for(const b of [...episodeList.children]){
  if(+b.dataset.index<start||+b.dataset.index>=start+5)b.remove()
 }
 for(let j=start;j<Math.min(start+5,count);j++){
  const current=episodeList.children[j-start];
  if(!current||+current.dataset.index!==j)episodeList.insertBefore(episodeTile(view,j),current||null)
 }
 notice.textContent=(i+1)+' de '+count;
 if(!onSeasons)focus(episodeList.children[i-start])
}
// Anime in Series keeps its existing collection player and episode identifiers.
async function animeSeasons(card,signal){
 const ref=/^lacartoons-(\d+)$/.exec(card.id);
 const response=await fetch(ref?'/api/cartoons?series='+ref[1]:'/api/collection-index?section=infantil',{signal});
 if(!response.ok)throw Error();
 const payload=await response.json();
 if(!ref){
  const data=payload.items.find(s=>s.slug===card.id);
  return [{card,label:'Capítulos',data:{...data,directEpisodes:true}}]
 }
 const groups=new Map();
 for(const e of payload.episodes){
  if(!/^\d{1,12}$/.test(e.id)||!Number.isInteger(e.season)||typeof e.title!=='string')continue;
  if(!groups.has(e.season))groups.set(e.season,[]);
  groups.get(e.season).push(e)
 }
 return [...groups].map(([season,episodes])=>({card,season,label:'Temporada '+season,
  data:{count:episodes.length,directEpisodes:true,episodes}}))
}
async function seriesSeason(card,first,signal){
 const [cards,response]=await Promise.all([feedData('series'),fetch('/api/series-index?id='+encodeURIComponent(card.id),{signal})]);
 if(!response.ok)throw Error();
 const {series}=await response.json();
 const allowed=new Map(cards.map(c=>[c.id,c]));
 const available=series.filter(s=>allowed.has(s.slug)&&!s.hidden&&s.provider!=='drive');
 const data=available.find(s=>s.slug===card.id);
 const family=first&&window.CineMATESeasons.families(available).get(card.id);
 // Some providers use a single playlist for several seasons. The player
 // and saved progress always use the position in the complete playlist.
 if(first&&!family&&data?.directEpisodes&&data.episodes?.some(e=>Number.isInteger(e.season))){
  const groups=new Map();
  data.episodes.forEach((e,position)=>{
   const number=Number.isInteger(e.season)?e.season:null;
   if(!groups.has(number))groups.set(number,[]);
   groups.get(number).push({...e,position})
  });
  const choices=[...groups].map(([n,episodes])=>({card,label:n==null?'Otros capítulos':'Temporada '+n,
   data:{count:episodes.length,directEpisodes:true,episodes,provider:data.provider}}));
  return {data:choices[0].data,choices,title:card.title}
 }
 const choices=family?family.entries.map(e=>({card:allowed.get(e.item.slug),label:e.label})):[{card,label:'Capítulos'}];
 return {data,choices,title:family?.title||card.title}
}
async function showSeason(index,first=false){
 if(!first&&!seasonCards[index])return;
 retrySeason=null;requestSeason?.abort();
 const task=requestSeason=new AbortController();
 const limit=setTimeout(()=>task.abort(),12000);
 const card=first?item():seasonCards[index].card;
 notice.textContent='Cargando capítulos…';
 try{
  let data,choices,title;
  if(!first&&seasonCards[index].data)data=seasonCards[index].data;
  else if(card.collectionAnime){
   choices=first?await animeSeasons(card,task.signal):seasonCards;
   data=choices[index]?.data;title=card.title
  }else ({data,choices,title}=await seriesSeason(card,first,task.signal));
  if(requestSeason!==task)return;
  const last=watching().get(identity(card))?.episode;
  if(first&&choices.length){
   const resumed=Number.isInteger(last)?choices.findIndex(s=>s.data?.episodes?.some(e=>e.position===last)):-1;
   index=resumed>=0?resumed:choices.findIndex(s=>s.card.id===card.id);
   data=choices[index]?.data||data
  }
  if(!Number.isInteger(data?.count)||data.count<1||data.count>2000)throw Error();
  if(first)seasonCards=choices;
  seasonIndex=index;
  seasonName.textContent=seasonCards[index].label==='Capítulos'?'Temporada 1':seasonCards[index].label;
  previousSeason.disabled=index===0;nextSeason.disabled=index===seasonCards.length-1;
  previousSeason.hidden=nextSeason.hidden=seasonCards.length===1;
  const initial=data.episodes?.some(e=>e.position!=null)?
   data.episodes.findIndex(e=>e.position===last):last;
  episodeView?.abort.abort();
  episodeView={card,data,season:seasonCards[index].season,last,abort:new AbortController(),
   progress:new Map(progressRows().map(row=>[row.key,row.time]))};
  episodeList.replaceChildren();
  pickerFocus(onSeasons);
  selectEpisode(initial>=0&&initial<data.count?initial:0);
  loadEpisodeArt(episodeView)
 }catch{
  if(requestSeason===task){retrySeason=()=>showSeason(index,first);notice.textContent='No se pudo cargar. OK para reintentar.'}
 }finally{
  clearTimeout(limit);
  if(requestSeason===task)requestSeason=null
 }
}
function openEpisodes(){
 clearTimeout(rotation);onSeasons=false;seasonCards=[];seasonIndex=episodeIndex=0;
 hints.textContent='';seasonName.textContent='';
 previousSeason.hidden=nextSeason.hidden=true;
 for(const el of background)el.inert=true;
 document.body.classList.add('choosingEpisodes');
 picker.hidden=false;showSeason(0,true)
}
previousSeason.onclick=()=>showSeason(seasonIndex-1);
nextSeason.onclick=()=>showSeason(seasonIndex+1);
function episodeKey(k,repeat){
 if(k==='up'){
  if(repeat)return true;
  if(onSeasons||seasonCards.length<2)closeEpisodes();
  else pickerFocus(true)
 }else if(k==='down'){
  if(onSeasons&&!repeat)pickerFocus(false)
 }else if(k==='left'||k==='right'){
  const step=k==='left'?-1:1;
  if(onSeasons){if(!repeat&&!requestSeason)showSeason(seasonIndex+step)}
  else if(!requestSeason)selectEpisode(episodeIndex+step)
 }
 else if(['ok','play','playPause'].includes(k)&&!requestSeason){
  if(retrySeason)retrySeason();
  else episodeList.querySelector('[data-index="'+episodeIndex+'"]')?.click()
 }
 return true
}
async function watch(){
 if(failed){if(!switching)load(section,returnRetry,!!returnRetry);return}
 if(switching)return;
 if(item()?.children){openFolder(item());return}
 if(!item()||checking||busy||!shade.hidden)return;
 if(!selection&&item().section==='series'){openEpisodes();return}
 focusBefore=document.activeElement;
 clearTimeout(rotation);
 const chosen=item(),request=checking=new AbortController();
 window.cmLaunch?.show(launchInfo(chosen));
 let result;
 try{result=await readProfile()}
 catch(error){
  if(checking!==request)return;
  checking=null;window.cmLaunch?.clear();
  if(error.status===401||error.status===403){
   setUser(null);title(chosen);
   $('chosen').textContent=chosen.title;
   $('submit').textContent='Ingresar y reproducir';
   $('msg').textContent=error.message;
   shade.hidden=false;lastField=0;focus($('login'));return
  }
  selection=null;play.textContent='Reintentar verificación';
  focus(play);clearTimeout(rotation);
  return
 }
 if(checking!==request)return;
 checking=null;
 if(chosen!==item()){selection=null;window.cmLaunch?.clear();return}
 setUser(result.user);title(chosen);
 if(session){proceed();return}
 window.cmLaunch?.clear();
 $('chosen').textContent=chosen.title;
 $('submit').textContent='Ingresar y reproducir';
 shade.hidden=false;lastField=0;focus($('login'))
}
$('gate').onsubmit=async e=>{
 e.preventDefault();if(busy||shade.hidden||editing||e.submitter!==$('submit')&&document.activeElement!==$('submit'))return;
 const login=$('login').value.trim(),password=$('password').value;
 if(!login||!password){$('msg').textContent='Completá usuario y contraseña.';return}
 busy=true;$('msg').textContent='Verificando…';
 try{
  const s=await api('salt',{login});
  const p=await proof(s.previewShared?password.toLowerCase():password,s.salt);
  const result=await api('login',{login,proof:p,remember:$('remember').checked});
  if(!result.user)throw Error('Volvé a intentar.');
  setUser(result.user);$('password').value='';
  if(saveAfterLogin){
   busy=false;closeGate();
   if(!favorites.includes(identity(item())))saveTV.click()
  }else proceed()
 }catch(err){$('msg').textContent=err.message;focus($('password'))}finally{busy=false}
};
$('cancel').onclick=closeGate;play.onclick=watch;
// Prepare at most the first visible row when the remote pauses on a menu.
function primeRow(key,n,button){
 if(document.activeElement!==button||document.hidden||n===section||lastRow.has(key))return;
 const list=views.get(key)?.list;
 if(!list&&canPrepare()&&!switching&&!cache[key]){
  feedData(key).then(()=>prepareMenu(key)).catch(()=>{});
  return
 }
 if(!list||positions.has(n))return;
 const view=catalogView(list),band=shelves?.get(list)?.bands[0];
 const cards=view.slice(0,Math.min(5,band?.end??view.length));
 if(cards.length)lastRow.set(key,{view,start:0,nodes:cards.map((m,i)=>tile(m,i))})
}
let menuTimer;
sections.forEach(([key,name,path],n)=>{
 const b=document.createElement('button');b.setAttribute('aria-label',name);
 b.innerHTML='<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round"><path d="'+path+'"/></svg>';
 const label=document.createElement('span');label.textContent=key==='home'?'Inicio':name;b.append(label);buttons.push(b);rail.append(b);
 if(catalogs.includes(key))b.onfocus=()=>{
  clearTimeout(menuTimer);
  menuTimer=setTimeout(()=>primeRow(key,n,b),110)
 };
 if(key==='tv')b.onfocus=()=>{if(!cache.tv)data('tv').catch(()=>{})};
 b.onclick=()=>{
  if(!finder.hidden)hideFinder();
  if(switching&&rows.length){cancelSwitch();focus(b)}
  fromResults=false;  if(n===section&&!failed&&!partial&&!personal()&&current()!=='explore'){enterContent();return}
  if(rows.length)positions.set(section,snapshot());
  load(n,positions.get(n)).then(()=>{if(section===n&&document.activeElement===b)enterContent()})
 }
});
// An action, not a catalog section. Keep existing section and saved indices stable.
let radio=null,openingRadio=false;
const radioButton=document.createElement('button');
radioButton.setAttribute('aria-label','Radios del Mundo');
radioButton.innerHTML='<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8"><path d="M3 8l16-6M3 8h18v13H3zM5 11h7"/><circle cx="16" cy="15" r="3"/></svg><span>Radios</span>';
buttons.push(radioButton);rail.append(radioButton);
radioButton.onclick=async()=>{
 if(openingRadio||radio)return;
 if(switching&&rows.length){cancelSwitch();focus(radioButton)}
 openingRadio=true;
 const label=radioButton.querySelector('span');
 label.textContent='Abriendo…';
 try{
  const {openRadio}=await import('/radios.js');
  label.textContent='Radios';
  if(document.activeElement!==radioButton)return;
  stopPreview();
  radio=openRadio({profile,tv:true,returnTo:radioButton,onClose(){
   radio=null;if(inLive())cuePreview()
  }});
 }catch{label.textContent='Reintentar radios';if(inLive())cuePreview()}
 finally{openingRadio=false}
};
function enterContent(){if(inLive())cuePreview();focus(hero||detail||failed?play:selectedButton()||buttons[section])}
const finder=$('finder'),letters=$('letters'),covers=$('covers'),phrase=$('phrase');
const lens=document.createElement('button');
lens.setAttribute('aria-label','Búsqueda');
lens.innerHTML=search.querySelector('svg').outerHTML+'<span>Búsqueda</span>';
rail.prepend(lens);
const cleanText=x=>fmt(x).replace(/[^a-z0-9]+/g,' ').trim();
const indexes=new Map();
let term='',matches=[],cursor=0,keyPos=2,generation=0,pending=0,missed=false,delay;
let originView=null,fromResults=false,restoreId='';
const identity=m=>m.section+':'+m.id;
const translations=[
 ['heat','fuego contra fuego'],['the godfather','el padrino'],['home alone','mi pobre angelito','solo en casa'],
 ['back to the future','volver al futuro','regreso al futuro'],['die hard','duro de matar','la jungla de cristal'],
 ['the shining','el resplandor'],['pretty woman','mujer bonita'],['the terminator','terminator']
];
function aliases(card){
 const names=[card.title,card.routeTitle,...(card.aliases||[])].filter(Boolean).map(cleanText);
 return [...new Set([...names,...translations.filter(g=>g.some(s=>names.includes(s))).flat()])].filter(Boolean)
}
function typo(a,b){
 if(a.length<4||Math.abs(a.length-b.length)>1)return false;
 if(a.length>b.length)return typo(b,a);
 let i=0;while(i<a.length&&a[i]===b[i])i++;
 if(a.length!==b.length)return a.slice(i)===b.slice(i+1);
 return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2))
}
// Match a partial surname or multiple prefixes within the same person's name.
function personMatch(entry,words){
 return entry.people.find(p=>words.every(w=>p.parts.some(t=>t.startsWith(w))));
}
function matchScore(m,words,q){
 if(m.names.includes(q))return 0;
 if(/^\d{4}$/.test(q)&&m.card.section!=='tv'){
  if(String(m.card.year)===q)return 1;
  return m.names.some(n=>n.includes(q))?2:-1;
 }
 if(q.length>=3&&personMatch(m,words))return 1;
 if(m.names.some(n=>n.startsWith(q+' ')||(' '+n+' ').includes(' '+q+' ')))return 1;
 if(m.names.some(n=>n.startsWith(q)))return 2;
 if(q.length>=4&&m.names.some(name=>typo(q,name)))return 2;
 if(q==='dc'&&m.card.section!=='tv')return m.tokens.includes(q)?1:-1;
 if(words.every(w=>m.tokens.some(t=>t===w||w.length<4&&t.startsWith(w)))||
    words.every(w=>m.titleTokens.some(t=>t.startsWith(w))))return 3;
 if(words.every(w=>m.tokens.some(t=>t===w||typo(w,t))))return 4;
 return -1
}
// Live TV uses the existing keyboard and the public cards already loaded by the guide.
const tvTopics=['Noticias','Cine','Deportes','Infantil','Anime','Series','Música','Documentales',
 'Entretenimiento','Aire','Streaming','Radios','Cultura y educación','Religión','Institucional','TV general'];
const topicHints=[/\b(noticias|news|noticiero|noticias24|cnn|euronews)\b/,/\b(cine|cinema|movies|films|peliculas)\b/,
 /\b(sports?|deportes|futbol|espn|formula 1)\b/,/\b(kids|infantil|cartoon network|disney junior)\b/,/\banime\b/,
 /\b(series|novelas|telenovelas)\b/,/\b(musica|music|mtv)\b/,
 /\b(documentary|documentales|docubox|discovery channel|national geographic|nat geo)\b|^history( |$)/];
const topicsByCard=new WeakMap();
function channelTopics(m){
 if(!topicsByCard.has(m)){
  const name=cleanText(m.title),genre=cleanText(m.genre);
  const primary=({'formula 1':'Deportes',cristiano:'Religión','series animadas':'Series'})[genre]||m.genre;
  const list=tvTopics.filter((t,i)=>i<15&&(cleanText(t)===cleanText(primary)||topicHints[i]?.test(name)));
  topicsByCard.set(m,list.length?list:['TV general'])
 }
 return topicsByCard.get(m)
}
let tvFinder=false,tvFilter=null,country='',countryMenu=false,optionsTV=[];
const countryBtn=$('countryTV'),allBtn=$('allTV');
function filterChannels(f){
 return rows.filter(m=>(!f.country||m.country===f.country)&&(!f.topic||channelTopics(m).includes(f.topic)))
}
function showChannels(f,selected){
 const list=f?filterChannels(f):rows;
 if(!list.length)return;
 hideFinder();originView=null;tvFilter=f;visible=list;
 pos=Math.max(0,list.indexOf(selected));showPage(true)
}
function renderTV(move=false){
 const wasGrid=covers.contains(document.activeElement);
 const q=cleanText(term);
 const pool=country?rows.filter(m=>m.country===country):rows;
 const countries=[...new Set(rows.map(m=>m.country).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
 countryBtn.textContent=(country||'Todos los países')+' ▾';
 allBtn.textContent=countryMenu?'Volver':'Ver todos';
 phrase.textContent=term;
 phrase.dataset.hint=countryMenu?'Buscar país':'Buscar canal por nombre o número';
 let heading;
 if(countryMenu){
  heading='Elegí un país';
  optionsTV=['',...countries].filter(c=>cleanText(c||'Todos los países').includes(q)).map(c=>({
   label:c||'Todos los países',select:()=>{country=c;toggleCountries(false)}
  }))
 }else if(q){
  heading='Canales';
  const numeric=/^\d+$/.test(q);
  const found=pool.filter(m=>numeric?m.number===Number(q)||cleanText(m.title).includes(q):
   q.split(' ').every(w=>cleanText([m.title,m.genre,m.country,...channelTopics(m)].join(' ')).includes(w)));
  if(numeric)found.sort((a,b)=>Number(b.number===+q)-Number(a.number===+q));
  optionsTV=found.map(m=>({label:String(m.number).padStart(3,'0')+' · '+m.title,card:m,
   select:()=>showChannels(country?{country}:null,m)}))
 }else{
  heading='Explorar canales';
  const available=new Set(pool.flatMap(channelTopics));
  optionsTV=tvTopics.filter(t=>available.has(t)).map(topic=>({label:topic,art:tvTopics.indexOf(topic),
   select:()=>showChannels({country,topic})}))
 }
 $('resultTitle').textContent=optionsTV.length?heading:failed?'Canales no disponibles':!rows.length?'Cargando…':'Sin resultados';
 cursor=0;drawTV(move||wasGrid)
}
function toggleCountries(open){
 countryMenu=open;term='';renderTV(true)
}
countryBtn.onclick=()=>toggleCountries(!countryMenu);
allBtn.onclick=()=>countryMenu?toggleCountries(false):showChannels(country?{country}:null);
function drawTV(move){
 const size=countryMenu?15:cleanText(term)?6:9;
 const first=Math.floor(cursor/size)*size;
 covers.classList.toggle('countries',countryMenu);
 covers.replaceChildren();
 optionsTV.slice(first,first+size).forEach((option,i)=>{
  const b=document.createElement('button'),label=document.createElement('span');
  label.textContent=option.label;b.title=option.label;
  if(option.art!=null){
   const art=document.createElement('i');
   art.style.backgroundPosition=(option.art%4*100/3)+'% '+(Math.floor(option.art/4)*100/3)+'%';
   b.className='topic';b.append(art)
  }else if(option.card){
   const box=document.createElement('div'),m=option.card;
   if(m.poster){
    const img=new Image();img.alt='';img.referrerPolicy='no-referrer';
    img.onerror=()=>img.remove();img.src=m.poster;box.append(img)
   }
   b.append(box)
  }
  b.append(label);b.onfocus=()=>{cursor=first+i};b.onclick=option.select;covers.append(b)
 });
 $('tvPage').textContent=optionsTV.length>size?(first/size+1)+'/'+Math.ceil(optionsTV.length/size)+ (first+size<optionsTV.length?' ↓':' ↑'):'';
 if(move)focus(covers.children[cursor-first]||countryBtn)
}
function tvKey(k){
 const a=document.activeElement;
 if(a===countryBtn||a===allBtn){
  if(k==='ok')a.click();
  else if(k==='left')focus(a===allBtn?countryBtn:letters.children[keyPos]);
  else if(k==='right')focus(allBtn);
  else if(k==='down')focus(covers.children[0]);
  return true
 }
 if(!covers.contains(a)||!['left','right','up','down'].includes(k))return false;
 if(k==='left'&&cursor%3===0)focus(letters.children[keyPos]);
 else if(k==='up'&&cursor<3)focus(countryBtn);
 else{
  const next=cursor+({left:-1,right:1,up:-3,down:3})[k];
  if(next>=0&&next<optionsTV.length){
   const local=Array.from(covers.children).indexOf(a)+next-cursor;
   cursor=next;
   if(covers.children[local])focus(covers.children[local]);else drawTV(true)
  }
  else if(k==='down'&&Math.floor(cursor/3)<Math.floor((optionsTV.length-1)/3)){cursor=optionsTV.length-1;drawTV(true)}
 }
 return true
}
// On-demand catalog. Keep the live channel finder and its own keyboard flow separate.
const tabs=$('catalogTabs'), modes=['peliculas','series','documentales','infantil','musica'];
const categories=['Actores','Directores','Géneros','Años','Países','Mejor puntuadas','Marvel','DC','Anime','Premiadas','Clásicos','Sagas'];
const labelsByCategory={5:'Las mejor valoradas',6:'Marvel',7:'DC',8:'Anime',9:'Ganadoras del Oscar',10:'Grandes clásicos'};
let browse={mode:'peliculas',category:-1,group:''};
const atTopics=()=>browse.category<0&&!cleanText(term);
const browsingGroups=()=>browse.category>=0&&!labelsByCategory[browse.category]&&!browse.group;
const selectedTab=()=>tabs.children[modes.indexOf(browse.mode)];
function clearPhrase(){
 clearTimeout(delay);restoreId='';term='';phrase.textContent='';cursor=0
}
for(const mode of modes){
 const b=document.createElement('button');
 b.textContent=sections.find(s=>s[0]===mode)[1];
 b.onclick=()=>{
  clearPhrase();browse={mode,category:-1,group:''};
  startCatalog();focus(covers.children[0]||selectedTab())
 };
 tabs.append(b)
}
function availableTopics(){
 if(browse.mode==='peliculas')return categories.map((_,i)=>i);
 const entries=indexes.get(browse.mode)||[];
 return categories.map((_,i)=>i).filter(i=>entries.some(({card})=>{
  if(labelsByCategory[i])return window.CMDiscover?.info(card).labels.has(labelsByCategory[i]);
  return categoryNames(card,i).some(Boolean)
 }))
}
function drawTopics(indices){
 covers.replaceChildren();matches=[];cursor=0;
 indices.forEach(i=>{
  const title=categories[i];
  const b=document.createElement('button'),label=document.createElement('span');
  b.className='catalogTile';b.dataset.index=i;
  b.style.backgroundPosition=(i%4*100/3)+'% '+Math.floor(i/4)*50+'%';
  label.textContent=title;b.append(label);
  b.onclick=()=>{
   clearPhrase();browse.category=i;renderMatches();
   if(!covers.firstChild)restoreId='first';
   focus(covers.children[0]||selectedTab())
  };
  covers.append(b)
 })
}
// Only request the historical supplement when browsing countries or ratings.
// Never override current catalog data, or include titles outside the active index.
let referenceTask,referenceFilms,groupCache;
function referenceFor(m){
 const row=m.section==='peliculas'&&referenceFilms?.[m.id];
 return row&&row[0]===m.year?row:null
}
function ratingFor(m){
 const row=referenceFor(m);
 if(m.vote_average||!row)return window.CMDiscover?.info(m).score||0;
 return row[2]>=7&&row[3]>=100?(row[2]*row[3]+650)/(row[3]+100):0
}
function categoryNames(m,i){
 const split=s=>String(s||'').split(/[,;·|/]/);
 switch(i){
  case 0:return window.CMDiscover?.info(m).cast||m.cast||[];
  case 1:return m.directors?.length?m.directors:[m.director];
  case 2:return split(m.genre);
  case 3:return [m.year];
  case 4:return m.country?split(m.country):referenceFor(m)?.[1]||[];
  case 11:{
   const names=aliases(m);
   const sagas=families.filter(([,re])=>names.some(n=>re.test(n))).map(([name])=>name);
   for(const label of window.CMDiscover?.info(m).labels||[]){
    if(['Rápidos y Furiosos','Jurassic Park','Harry Potter','Star Wars'].includes(label)||/^colección /i.test(label))sagas.push(label)
   }
   return sagas.concat((m.groups||[]).filter(g=>/\b(saga|franquicia|colección|collection|trilogía)\b/i.test(g)))
  }
  default:return []
 }
}
function catalogGroups(cards,i){
 const groups=new Map();
 for(const m of cards){
  const seen=new Set();
  for(const value of categoryNames(m,i)){
   const title=String(value||'').trim(),id=cleanText(title);
   if(!id||seen.has(id)||/^(varios|desconocido|sin datos|n a|unknown)$/.test(id))continue;
   seen.add(id);
   if(!groups.has(id))groups.set(id,{id,section:'category',title,children:[]});
   const g=groups.get(id);g.children.push(m);
   if(!g.wide&&!g.poster){g.wide=m.wide;g.poster=m.poster}
  }
 }
 const collator=new Intl.Collator('es',{numeric:true,sensitivity:'base'});
 return [...groups.values()].sort((a,b)=>i===3?b.title-a.title:collator.compare(a.title,b.title))
}
function renderMatches(){
 if(tvFinder){renderTV();return}
 const {mode,category,group}=browse;
 covers.classList.toggle('catalogTopics',atTopics());
 if(atTopics()){
  const indices=availableTopics();
  $('resultTitle').textContent=indices.length?'Explorar '+selectedTab().textContent.toLowerCase():pending?'Buscando…':missed?'No se pudo cargar el catálogo':'Sin categorías';
  if(!covers.firstChild||!covers.firstChild.classList.contains('catalogTile')||covers.dataset.mode!==mode||indices.length!==covers.children.length){
   const move=covers.contains(document.activeElement);
   covers.dataset.mode=mode;drawTopics(indices);
   if(move)focus(covers.children[0]||selectedTab())
  }
  return
 }
 if(mode==='peliculas'&&(category===4||category===5)&&!referenceFilms){
  const token=generation;
  covers.replaceChildren();$('resultTitle').textContent='Buscando…';
  if(!referenceTask)referenceTask=fetch('/sala-referencias.json').then(r=>r.json()).then(data=>data.films).catch(()=>null);
  referenceTask.then(data=>{
   referenceFilms=data||{};
   if(token===generation&&browse.category===category)renderMatches()
  });
  return
 }
 const entries=indexes.get(mode)||[],q=cleanText(term),words=q.split(' ');
 const wasGrid=covers.contains(document.activeElement);
 const wanted=restoreId||(wasGrid&&matches[cursor]&&identity(matches[cursor]));
 let title=categories[category]||'Resultados';
 if(category<0){
  const buckets=[[],[],[],[],[]];
  for(const entry of entries){
   const rank=matchScore(entry,words,q);
   if(rank>=0)buckets[rank].push(entry.card)
  }
  matches=buckets.flat()
 }else{
  const cards=unique(entries.map(e=>e.card)),label=labelsByCategory[category];
  if(category===5){
   matches=cards.filter(m=>ratingFor(m)>0).sort((a,b)=>ratingFor(b)-ratingFor(a));
   if(matches.some(m=>!m.vote_average))title+=' · TMDB 2017'
  }else if(label){
   matches=cards.filter(m=>window.CMDiscover?.info(m).labels.has(label));
  }else{
   if(groupCache?.entries!==entries||groupCache.category!==category||groupCache.refs!==referenceFilms){
    groupCache={entries,category,refs:referenceFilms,groups:catalogGroups(cards,category)}
   }
   const groups=groupCache.groups;
   if(group){
    const selected=groups.find(g=>g.id===group);
    matches=selected?.children||[];title=selected?.title||title
   }else matches=q?groups.filter(g=>words.every(w=>g.id.includes(w))):groups
  }
 }
 cursor=wanted?Math.max(0,matches.findIndex(m=>identity(m)===wanted)):0;
 $('resultTitle').textContent=matches.length?title:(pending?'Buscando…':missed?'No se pudo completar la búsqueda':title+' · Sin resultados');
 const restore=restoreId&&!pending;
 if(restore)restoreId='';
 $('resultTitle').dataset.title=$('resultTitle').textContent;
 drawCovers(!!wasGrid||!!restore)
}
function catalogBack(){
 if(browse.group){
  restoreId='category:'+browse.group;browse.group='';renderMatches();return true
 }
 if(browse.category<0)return false;
 const i=browse.category;clearPhrase();browse.category=-1;renderMatches();focus(covers.querySelector('[data-index="'+i+'"]')||selectedTab());return true
}
function catalogKey(k){
 const a=document.activeElement;
 if(tabs.contains(a)){
  const i=Array.from(tabs.children).indexOf(a);
  if(k==='left')focus(tabs.children[i-1]||letters.children[keyPos]);
  if(k==='right')focus(tabs.children[i+1]);
  if(k==='down')focus(covers.children[0]||letters.children[keyPos]);
  if(k==='ok')a.click();
  return k!=='rewind'
 }
 if(!covers.contains(a))return false;
 const i=Array.from(covers.children).indexOf(a),cols=atTopics()?4:3;
 if(k==='up'&&i<cols&&cursor<6){focus(selectedTab());return true}
 if(!atTopics()||!['left','right','up','down'].includes(k))return false;
 if(k==='left'&&i%4===0)focus(letters.children[keyPos]);
 else if(k!=='right'||i%4!==3)focus(covers.children[i+({left:-1,right:1,up:-4,down:4}[k])]);
 return true
}
function drawCovers(move){
 covers.replaceChildren();
 const first=Math.floor(cursor/6)*6;
 if(matches.length>6)$('resultTitle').textContent=$('resultTitle').dataset.title+' · '+(first/6+1)+'/'+Math.ceil(matches.length/6);
 matches.slice(first,first+6).forEach((m,i)=>{
  const b=document.createElement('button'),box=document.createElement('div'),label=document.createElement('span'),meta=document.createElement('small');
  const src=m.wide||m.poster;
  if(src){
   const img=new Image();img.alt='';img.referrerPolicy='no-referrer';
   img.onerror=()=>{img.remove();fallback(box,m)};
   img.src=src.replace(/\/(?:original|w1280)\//,'/w500/');box.append(img)
  }else fallback(box,m);
  label.textContent=m.title;
  const query=cleanText(term);
  const person=!m.children&&query.length>=3&&window.CMDiscover?.info(m).people.find(name=>query.split(' ').every(w=>cleanText(name).split(' ').some(t=>t.startsWith(w))));
  const vote=browse.category===5&&(m.vote_average||referenceFor(m)?.[2]);
  meta.textContent=m.children?m.children.length+(m.children.length===1?" título":" títulos"):[vote?'★ '+vote+'/10':person||sections.find(s=>s[0]===m.section)[1],m.year].filter(Boolean).join(' · ');
  b.append(box,label,meta);b.onfocus=()=>{cursor=first+i};
  b.onclick=()=>{
   if(!m.children){pick(m);return}
   browse.group=m.id;restoreId='';renderMatches();focus(covers.children[0])
  };covers.append(b)
 });
 if(move)focus(covers.children[cursor%6]||letters.children[keyPos])
}
function editPhrase(c){
 if(!tvFinder&&!browsingGroups()&&browse.category>=0){
  browse.category=-1;browse.group='';term=''
 }
 restoreId='';
 term=(c==='Borrar'?term.slice(0,-1):term+(c==='Espacio'?' ':c)).slice(0,72);
 phrase.textContent=term;phrase.scrollLeft=phrase.scrollWidth;
 if(tvFinder){renderTV();return}
 clearTimeout(delay);delay=setTimeout(renderMatches,65)
}
for(const [i,c] of ['Borrar','Espacio',...'abcdefghijklmnñopqrstuvwxyz1234567890'].entries()){
 const b=document.createElement('button');b.textContent=c;
 if(i<2)b.className='cmd';
 b.onfocus=()=>{keyPos=i};b.onclick=()=>editPhrase(c);letters.append(b)
}
function hideFinder(){
 ++generation;clearTimeout(delay);finder.hidden=true;
 groupCache=null;document.body.classList.remove('catalogOpen');covers.classList.remove('catalogTopics');
 tvFinder=false;finder.classList.remove('tvFinder');covers.classList.remove('countries');optionsTV=[];
 covers.replaceChildren();matches=[];cursor=0;
 // Only retain the active index and movies between searches.
 for(const key of indexes.keys())if(key!==current()&&key!=='peliculas')indexes.delete(key);
}
function openFinder(resume=false){
 stopPreview();
 if(!resume){
  originView={...snapshot(),detailId:detail?.id,detailSection:detail?.section};
  term='';keyPos=2;restoreId=''
 }
 fromResults=false;
 clearTimeout(rotation);finder.hidden=false;phrase.textContent=term;
 if(current()==='tv'&&!resume){
  tvFinder=true;country=tvFilter?.country||'';countryMenu=false;
  finder.classList.add('tvFinder');renderTV(true);return
 }
 if(!resume||!modes.includes(browse.mode))browse={mode:modes.includes(current())?current():'peliculas',category:-1,group:''};
 document.body.classList.add('catalogOpen');
 focus(letters.children[keyPos]);startCatalog()
}
function startCatalog(){
 for(const b of tabs.children)b.setAttribute('aria-pressed',String(b===selectedTab()));
 const token=++generation;
 const todo=catalogSections.filter(([k])=>k===browse.mode&&!indexes.has(k));
 pending=todo.length;missed=false;renderMatches();
 for(const [k,name] of todo){
  data(k).then(async list=>{
   const entries=[];
   for(let i=0;i<list.length;i++){
    if(i&&i%180===0)await new Promise(resolve=>setTimeout(resolve,0));
    if(token!==generation)return;
    const card=list[i];
    const names=aliases(card);
    const extra=window.CMDiscover?.info(card);
    const people=(extra?.people||[...(card.cast||[]),...(card.directors||[])]).map(name=>({name,parts:cleanText(name).split(' ')}));
    const tokens=cleanText([...names,extra?.keywords,extra?.cast,card.groups,card.genre,card.year,card.country,name,card.credits,card.directors,card.cast].join(' ')).split(' ');
    entries.push({card,names,tokens,people,titleTokens:names.join(' ').split(' ')})
   }
   indexes.set(k,entries)
  }).catch(()=>{if(token===generation)missed=true}).finally(()=>{
   if(token===generation){pending--;clearTimeout(delay);delay=setTimeout(renderMatches,55)}
  })
 }
}
function pick(m){
 tvFilter=null;
 const results=indexes.get(m.section);
 hideFinder();fromResults=true;restoreId=identity(m);
 positions.set(originView.section,originView);
 folders=[];partial=false;section=sections.findIndex(s=>s[0]===m.section);
 ++epoch;hero=false;slides=[];failed=false;wall.style.pointerEvents='';
 buttons.forEach((b,i)=>b.classList.toggle('current',i===section));
 rows=results.map(x=>x.card);
 apply(false,rows.indexOf(m));choose(m)
}
function exitFinder(){
 hideFinder();
 const saved=originView;originView=null;restoreId='';
 if(saved&&(folders.map(f=>f.name).join('/')!==saved.path?.join('/')||section!==saved.section||detail?.id!==saved.detailId||pos!==saved.pos||hero!==!!saved.heroId)){
  load(saved.section,saved)
 }else enterContent()
}
function finderKey(k){
 if(tvFinder&&tvKey(k))return true;
 restoreId='';
 if(!tvFinder&&catalogKey(k))return true;
 if(k==='ok'){if(letters.contains(document.activeElement)||covers.contains(document.activeElement))document.activeElement.click();return true}
 if(k==='rewind'){editPhrase('Borrar');return true}
 if(covers.contains(document.activeElement)){
  if(k==='left'&&cursor%3===0){focus(letters.children[keyPos]);return true}
  const n=cursor+({left:-1,right:1,up:-3,down:3}[k]||0);
  if(n>=0&&n<matches.length){
   const page=Math.floor(cursor/6);cursor=n;
   if(Math.floor(n/6)!==page)drawCovers(true);else focus(covers.children[n%6])
  }
 }else{
  let n=keyPos;
  const end=letters.children.length-1,col=n<2?n:(n-2)%7;
  if(k==='right'&&(n===1||col===6||n===end)){
   clearTimeout(delay);renderMatches();focus(covers.children[0]||(tvFinder?countryBtn:selectedTab()));return true
  }
  if(k==='left'&&col)n--;
  if(k==='right')n++;
  if(k==='up'&&n>=2)n=n<9?(col<3?0:1):n-7;
  if(k==='down')n=n<2?(n?6:2):Math.floor((n-2)/7)===Math.floor((end-2)/7)?n:Math.min(n+7,end);
  focus(letters.children[n])
 }
 return true
}
lens.onclick=search.onclick=()=>{if(finder.hidden)openFinder(fromResults&&current()!=='tv');else focus(letters.children[keyPos])};

// Keep remote input inside the dialog. WebView can otherwise dismiss the IME on Back.
const pad=$('pad'), keys=$('keys');
let editing=null,capital=false,symbols=false,keyIndex=0,lastField=0;
const commands=['↑ Mayús','#+=','Espacio','Borrar','Listo'];
const alphabet=['1234567890','qwertyuiop','asdfghjklñ','zxcvbnm._@'];
const special=['1234567890','!@#$%&*+-=',"()[]{}<>:/","?,;~^|\\'\x22"+String.fromCharCode(96)];
function drawKeys(){
 const chars=(symbols?special:alphabet).join('');
 keys.replaceChildren();
 for(const val of [...(capital?chars.toUpperCase():chars),...commands]){
  const key=document.createElement('button');key.type='button';
  key.textContent=val==='#+='&&symbols?'ABC':val==='↑ Mayús'&&capital?'↓ Minús':val;
  key.onclick=()=>typeKey(val);keys.append(key);
 }
 focus(keys.children[keyIndex]);
}
function openKeys(field){
 if(busy)return;
 if(shade.hidden)return;

 editing=field;lastField=fields.indexOf(field);keyIndex=10;capital=symbols=false;
 $('padTitle').textContent=field.placeholder;pad.hidden=false;
 field.classList.add('editing');drawKeys();
}
function closeKeys(advance=false){
 if(!editing)return;
 editing.classList.remove('editing');editing=null;pad.hidden=true;

 focus(fields[lastField+(advance?1:0)]);
}
function typeKey(val){
 if(!editing)return;
 if(val==='Listo'){closeKeys(true);return}
 if(val==='↑ Mayús'){capital=!capital;drawKeys();return}
 if(val==='#+='){symbols=!symbols;drawKeys();return}
 if(val==='Borrar')editing.value=editing.value.slice(0,-1);
 else if(editing.value.length<editing.maxLength)editing.value+=val==='Espacio'?' ':val;
 editing.dispatchEvent(new Event('input',{bubbles:true}));

 editing.scrollLeft=editing.scrollWidth;
}
function keyRemote(k){
 const row=Math.floor(keyIndex/10),col=keyIndex%10;
 if(k==='ok'){keys.children[keyIndex].click();return true}
 if(k==='left'||k==='right'){
  const n=row===4?5:10;
  keyIndex=row*10+(col+(k==='right'?1:n-1))%n;
 }else if(k==='down')keyIndex=row<3?keyIndex+10:row===3?40+Math.floor(col/2):keyIndex;
 else if(k==='up')keyIndex=row===4?30+col*2:Math.max(0,keyIndex-10);
 else if(k==='rewind')typeKey('Borrar');
 focus(keys.children[keyIndex]);return true
}
fields.forEach((field,i)=>{
 field.addEventListener('focus',()=>{lastField=i});
 if(i<2)field.addEventListener('click',()=>openKeys(field));
});
document.addEventListener('focusin',e=>{
 if(shade.hidden)return;
 if(editing&&!keys.contains(e.target))focus(keys.children[keyIndex]);
 else if(!editing&&!shade.contains(e.target))focus(fields[lastField])
});
function back(){
 if(!picker.hidden){closeEpisodes();return true}
 if(switching&&rows.length){cancelSwitch();return true}
 if(radio)return radio.back();
 if(!signOut.hidden){stay.click();return true}
 if(checking){
  checking.abort();checking=null;selection=null;window.cmLaunch?.clear();
  if(item())title(item());
  return true
 }
 if(editing){closeKeys();return true}
 if(!shade.hidden){closeGate();return true}
 if(tvFinder&&countryMenu){toggleCountries(false);return true}
 if(!finder.hidden){if(!tvFinder&&catalogBack())return true;exitFinder();return true}
 if(inLive()&&tvFilter){showChannels(null,item());return true}
 if(fromResults){openFinder(true);return true}
 const a=document.activeElement;
 if(detail){leaveDetail();enterContent();return true}
 if(folders.length&&!rail.contains(a)){closeFolder();return true}

 if(!rail.contains(a)){focus(buttons[section]);return true}
 if(section){focus(buttons[0]);buttons[0].click();return true}
 if(a!==buttons[0]){focus(buttons[0]);return true}

 return false
}
window.cmAndroidTVBack=back;
window.cmAndroidTVKey=(k,action='down',repeat=false)=>{
 if(action!=='down'||(repeat&&['ok','play','playPause'].includes(k)))return true;
 if(!picker.hidden)return episodeKey(k,repeat);
 if(switching&&(!rail.contains(document.activeElement)||!['up','down','ok'].includes(k)))return true;
 if(radio)return radio.key(k);
 const a=document.activeElement,up=k==='up',down=k==='down',left=k==='left',right=k==='right';
 if(!signOut.hidden){
  if(!signingOut){
   if(left||up)focus(stay);
   else if(right||down)focus(confirmExit);
   else if(k==='ok'&&(a===stay||a===confirmExit))a.click()
  }
  return true
 }
 if(!shade.hidden){
  if(busy)return true;
  if(k==='play'||k==='playPause')k='ok';
  if(editing)return keyRemote(k);
  const j=fields.includes(a)?fields.indexOf(a):lastField;
  if(!fields.includes(a))focus(fields[j]);
  if(up||down)focus(fields[Math.max(0,Math.min(fields.length-1,j+(up?-1:1)))]);
  else if(j<2&&k==='ok')openKeys(fields[j]);
  else if(k==='ok')fields[j].click();
  else if((left||right)&&a===$('remember'))a.click();
  return true
 }
 if(checking)return true;
 if(!finder.hidden)return finderKey(k);
 if(a===lens){
  if(down)focus(buttons[0]);
  else if(right)enterContent();
  else if(k==='ok')lens.click();
  return true
 }

 if(k==='play'||k==='playPause'){if(a===search)search.click();else if(detail&&wall.contains(a))choose(visible[pos]);else watch();return true}
 if(a===saveTV){
  if(k==='menu'){focus(buttons[section]);return true}
  if(k==='ok')saveTV.click();
  else if(up)focus(search);
  else if(down)focus(selectedButton()||play);
  else if(left)focus(play);
  return true
 }
 if(inLive()&&wall.contains(a)){
  if(up||down||k==='channelUp'||k==='channelDown'){
   const delta=up||k==='channelUp'?-1:1;
   pos=(pos+delta+visible.length)%visible.length;liveRows(true)
  }else if(left||k==='menu')focus(buttons[section]);
  else if(right)focus(play);
  else if(k==='ok')watch();
  return true
 }
 if(inLive()&&a===play&&(left||down)){focus(selectedButton());return true}
 if(a===play&&right&&!hero&&!saveTV.hidden&&(section||detail)){focus(saveTV);return true}
 if(a===logout){
  if(left)focus(search);
  else if(right&&!saveTV.hidden)focus(saveTV);
  else if(down)focus(play.hidden?buttons[section]:play);
  else if(k==='ok')logout.click();
  return true
 }
 if(a===search){if(right&&!logout.hidden)focus(logout);else if(right&&!saveTV.hidden)focus(saveTV);else if(k==='ok')search.click();else if(left)focus(buttons[section]);else if(down)focus(play.hidden?search:play);return true}
 if(a===play&&up){if(!repeat)focus(search);return true}
 if(a===play&&hero&&left){
  if(slide>0)stepSlide(-1);
  else if(!repeat)focus(buttons[section]);
  return true
 }
 if(a===play&&hero&&(right||k==='rewind')&&slides.length>1){stepSlide(right?1:-1);return true}
 if(a===play&&right&&!section&&!detail&&featured())return true;
 if(k==='menu'){focus(buttons[section]);return true}

 if(k==='rewind'&&wall.contains(a)&&pos>0){moveTo(pos-1);return true}
 if(k==='ok'){if(a===document.body)focus(buttons[section]);else a.click();return true}
 if(rail.contains(a)){
  const i=buttons.indexOf(a);
  if(up&&i===0){if(switching)return true;if(!repeat)focus(lens);return true}
  if(up||down)focus(buttons[Math.max(0,Math.min(buttons.length-1,i+(down?1:-1)))]);
  if(right){if(a===radioButton)a.click();else enterContent()}

 }else if(a===play){
  if(left&&!repeat)focus(buttons[section]);
  else if(down)focus(selectedButton()||play)
 }else if(wall.contains(a)){
  if(up||down)moveRow(down?1:-1,repeat);
  else if(left&&pos%5!==0)moveTo(pos-1);
  else if(left&&!repeat)focus(buttons[section]);
  else if(right&&pos+1<visible.length)moveTo(pos+1)
 }else enterContent();

 return true
};
document.addEventListener('keydown',e=>{
 if(radio)return;
 if(!finder.hidden&&(e.key==='Backspace'||e.key.length===1&&!e.ctrlKey&&!e.metaKey)){e.preventDefault();editPhrase(e.key==='Backspace'?'Borrar':e.key);return}
 if(editing&&e.key.length===1&&!e.ctrlKey&&!e.metaKey){e.preventDefault();typeKey(e.key);return}
 if(editing&&e.key==='Backspace'){e.preventDefault();typeKey('Borrar');return}
 if(e.key==='Escape'){e.preventDefault();back();return}
 const k=({ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',Enter:'ok'})[e.key];
 if(k){
  
  e.preventDefault();window.cmAndroidTVKey(k,'down',e.repeat)
 }
});
let saved;
try{saved=JSON.parse(sessionStorage.getItem('sala-v6'));sessionStorage.removeItem('sala-v6')}catch{}
if(!saved||!sections[saved.section])saved=null;
if(saved?.finder&&sections[saved.finder.originView?.section]){
 ({term,restoreId,originView}=saved.finder);
 if(saved.finder.browse)browse=saved.finder.browse;
 fromResults=true
}
if(Array.isArray(saved?.homeOrder))homeOrder=saved.homeOrder.slice(0,8);
setUser(null);
profileReady=readProfile().then(r=>{if(shade.hidden&&!busy)setUser(r.user)}).catch(()=>{});
load(saved?saved.section:0,saved,true);
// Prepare public menus during idle time. Interactive loads always take priority.
// Use the existing feed promises, including after returning from a film.
function prepareMenu(key){
 if(document.hidden||views.has(key))return;
 if(switching){setTimeout(()=>prepareMenu(key),300);return}
 const source=cache[key];
 if(!source)return;
 data(key).then(list=>{
  if(source!==cache[key]||views.has(key)||switching||!list.length)return;
  if(key==='series'&&!cache.infantil)return;
  organize(key,list,epoch);
  keepView(key,list);
  const n=sections.findIndex(s=>s[0]===key);
  if(n>=0)primeRow(key,n,buttons[n])
 }).catch(()=>{})
}
// Never start speculative transfers on a metered connection or behind an active load.
function canPrepare(){
 const connection=window.navigator?.connection;
 return !document.hidden&&!connection?.saveData&&!['slow-2g','2g'].includes(connection?.effectiveType)
}
if(sections[saved?.section]?.[0]!=='tv'){
 catalogs.forEach((key,i)=>{
  setTimeout(()=>{
   if(document.hidden||views.has(key)||(!cache[key]&&!canPrepare()))return;
   if(switching&&!cache[key])return;
   feedData(key).then(()=>{
    const run=()=>prepareMenu(key);
    if(window.requestIdleCallback)window.requestIdleCallback(run,{timeout:1200});
    else setTimeout(run,80)
   }).catch(()=>{})
  },120+i*130)
 })
}
window.addEventListener('pageshow',e=>{if(e.persisted){window.cmLaunch?.clear();busy=false;closeGate();
 const home=views.get('home');
 if(home?.progress&&home.progress!==JSON.stringify([...watching().keys()]))dropHome();
 focus(hero||detail?play:selectedButton());rotate();profileReady=readProfile().then(r=>setUser(r.user)).catch(()=>setUser(null));if(personal()||current()==='explore')load(section,snapshot())}});
})();

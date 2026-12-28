'use strict';
(()=>{
const $=id=>document.getElementById(id),grid=$('grid'),screen=$('gameScreen'),status=$('gameStatus');
// Keep the fixed player outside layout containers that may clip it.
document.body.append($('gamePlayer'));
const demo={id:'lj65',title:'LJ65',system:'Nintendo NES',core:'nes',genre:'Puzzle',urls:['https://raw.githubusercontent.com/bfirsh/jsnes/main/roms/lj65/lj65.nes','https://cdn.jsdelivr.net/gh/bfirsh/jsnes@main/roms/lj65/lj65.nes']};
const freeGames=[['pixel-viper','Pixel Viper','Acción','#136b55'],['thwaite','Thwaite','Acción','#a24f34'],['croom','Concentration Room','Puzzle','#536caa'],['robotfindskitten','Robot Finds Kitten','Aventura','#6d487e'],['rhde','RHDE: Furniture Fight','Estrategia','#a37435'],['2048','2048','Puzzle','#427d76']].map(([id,title,genre,color])=>({id,title,genre,color,system:'Nintendo NES',core:'nes',urls:['https://raw.githubusercontent.com/jimmykurc/nes-web-emu/main/roms/'+id+'.nes','https://cdn.jsdelivr.net/gh/jimmykurc/nes-web-emu@main/roms/'+id+'.nes']}));demo.color='#314c85';
const cores={nes:'fceumm',snes:'snes9x',segaMD:'genesis_plus_gx',neogeo:'fbneo',gba:'mgba',nds:'desmume',n64:'n64',mame:'mame2003',psx:'psx'};
const systems={nes:'Nintendo NES',snes:'Super Nintendo',segaMD:'Sega Mega Drive',neogeo:'Neo Geo',gba:'Game Boy Advance',nds:'Nintendo DS',n64:'Nintendo 64',mame:'Arcade MAME',psx:'PlayStation 1'};
const extCore={nes:'nes',smc:'snes',sfc:'snes',md:'segaMD',gen:'segaMD',smd:'segaMD',gba:'gba',zip:'neogeo',nds:'nds',n64:'n64',z64:'n64',v64:'n64'};
let games=[],selected=null,blobUrl=null,biosBlobUrl=null,downloadController=null,loadId=0,renderLimit=96,loadTimer=null;
const downloads=window.CineMATEGameDownloads;
 // Local snapshots are separate from the disposable ROM cache; no server requests.
 let saveDB,saveSession=null;
 function openSaves(){
  if(saveDB)return saveDB;
  saveDB=new Promise(resolve=>{try{const r=indexedDB.open('cinemate-retro-saves-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('states');r.onsuccess=()=>resolve(r.result);r.onerror=r.onblocked=()=>resolve(null)}catch(_){resolve(null)}});
  return saveDB
 }
 async function readSnapshot(key){try{const db=await openSaves();if(!db)return null;return await new Promise(resolve=>{const r=db.transaction('states').objectStore('states').get(key);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>resolve(null)})}catch(_){return null}}
 async function writeSnapshot(key,data){
  try{const db=await openSaves();if(!db)return false;return await new Promise(resolve=>{const t=db.transaction('states','readwrite');t.oncomplete=()=>resolve(true);t.onerror=t.onabort=()=>resolve(false);t.objectStore('states').put(data,key)})}catch(_){return false}
 }
 function snapshot(session=saveSession){
  if(!session?.active||!session.ready||session.busy)return Promise.resolve(false);
  try{const gm=session.gm;if(typeof gm.supportsStates==='function'&&!gm.supportsStates())return Promise.resolve(false);
   const raw=gm.getState();const copy=raw&&typeof raw.then!=='function'?new Uint8Array(raw).slice():null;
   session.busy=true;
   return Promise.resolve(copy||raw).then(data=>{const bytes=new Uint8Array(data).slice();if(!bytes.length||bytes.length>64*1024*1024)return false;return writeSnapshot(session.key,{bytes,at:Date.now()})}).catch(()=>false).finally(()=>{session.busy=false})
  }catch(_){return Promise.resolve(false)}
 }
 function endSaveSession(){const session=saveSession;if(!session)return;clearInterval(session.timer);snapshot(session);try{session.gm.saveSaveFiles?.()}catch(_){}session.active=false;saveSession=null}
 async function startSaveSession(f,g,resume){
  endSaveSession();const gm=f.contentWindow?.EJS_emulator?.gameManager;if(!gm||typeof gm.getState!=='function'||typeof gm.loadState!=='function')return;
  const session={gm,key:g.core+':'+g.id,active:true,ready:false,busy:false,timer:null};saveSession=session;
  if(resume){const saved=await readSnapshot(session.key);if(!session.active||saveSession!==session)return;try{if(saved?.bytes?.length&&(typeof gm.supportsStates!=='function'||gm.supportsStates())){gm.loadState(new Uint8Array(saved.bytes));f.dataset.localResume='restored'}}catch(_){}}
  if(!session.active||saveSession!==session)return;session.ready=true;
  session.timer=setInterval(()=>{if(!document.hidden)snapshot(session)},30000)
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)snapshot()});window.addEventListener('pagehide',()=>{snapshot();try{saveSession?.gm.saveSaveFiles?.()}catch(_){}});
const text=(tag,value,cls)=>{const node=document.createElement(tag);node.textContent=value;if(cls)node.className=cls;return node};
const message=(value,error=false)=>{status.textContent=value;status.classList.toggle('game-error',error)};
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function cover(g){
 const color=g.color||'#304a59';
 const icons={
 lj65:'<g fill="#e9ad45"><path d="M70 96h80v40h-40v40H70z"/><path fill="#48aabd" d="M160 150h80v40h-40v40h-40z"/><path fill="#e67758" d="M70 218h80v40H70z"/><path fill="#dfd8b2" d="M160 240h80v40h-80z"/></g>',
 'pixel-viper':'<path d="M58 250h108v-54H95v-54h125v-45h54" fill="none" stroke="#c7ec76" stroke-width="24" stroke-linejoin="round"/><circle cx="265" cy="97" r="4" fill="#19261d"/><rect x="54" y="92" width="20" height="20" fill="#ec6d62"/>',
 thwaite:'<g stroke="#ffe0a0" stroke-width="5"><path d="M40 290 138 100M120 290 220 85M210 290 260 155" opacity=".7"/><path d="M20 290h260v25H20z" fill="#172333"/><path d="M32 290v-55h36v55m18 0v-78h37v78m35 0v-42h40v42" fill="#edbd70"/></g><circle cx="220" cy="85" r="29" fill="#f58d4e"/>',
 croom:'<g fill="#e5c477" stroke="#10283a" stroke-width="5"><rect x="44" y="90" width="60" height="80" rx="5"/><rect x="120" y="90" width="60" height="80" rx="5"/><rect x="196" y="90" width="60" height="80" rx="5"/><rect x="44" y="185" width="60" height="80" rx="5"/><rect x="120" y="185" width="60" height="80" rx="5"/><rect x="196" y="185" width="60" height="80" rx="5"/></g><g fill="#334e76"><circle cx="74" cy="130" r="15"/><circle cx="226" cy="225" r="15"/><path d="m130 205 40 40m0-40-40 40" stroke="#334e76" stroke-width="9"/></g>',
 robotfindskitten:'<g fill="#9ed4dd"><rect x="74" y="99" width="150" height="110" rx="12"/><rect x="102" y="215" width="94" height="60" rx="8"/><path d="M149 99V70" stroke="#9ed4dd" stroke-width="8"/><circle cx="149" cy="65" r="10" fill="#eac77c"/></g><g fill="#1a2a39"><rect x="100" y="131" width="33" height="24"/><rect x="166" y="131" width="33" height="24"/><path d="M120 180h60" stroke="#1a2a39" stroke-width="8"/></g>',
 rhde:'<g fill="#d8a05d" stroke="#2b2530" stroke-width="8"><path d="M44 220V122h76v60h126v38z"/><path d="M48 220v60m190-60v60M125 181v-70h95v70" fill="none"/><rect x="46" y="148" width="74" height="72" rx="12"/><rect x="120" y="181" width="127" height="40" rx="9"/></g>',
 '2048':'<g font-size="36" font-family="system-ui" font-weight="800" text-anchor="middle"><rect x="48" y="95" width="94" height="94" rx="12" fill="#efd4a2"/><rect x="157" y="95" width="94" height="94" rx="12" fill="#f4b467"/><rect x="48" y="204" width="94" height="94" rx="12" fill="#f49557"/><rect x="157" y="204" width="94" height="94" rx="12" fill="#d9ae49"/><text x="95" y="154" fill="#584332">2</text><text x="204" y="154" fill="#584332">8</text><text x="95" y="263" fill="#fff">64</text><text x="204" y="263" fill="#fff" font-size="28">2048</text></g>'};
 const words=g.title.split(/\s+/);let lines=[''];for(const w of words){let i=lines.length-1;if((lines[i]+' '+w).trim().length>17&&lines[i])lines.push(w);else lines[i]=(lines[i]+' '+w).trim()}lines=lines.slice(0,3);
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450" viewBox="0 0 300 450"><defs><linearGradient id="g" x2="0.8" y2="1"><stop stop-color="'+color+'"/><stop offset="1" stop-color="#101820"/></linearGradient><pattern id="p" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M0 24 24 0" stroke="#ffffff" opacity=".07"/></pattern></defs><rect width="300" height="450" fill="url(#g)"/><rect width="300" height="450" fill="url(#p)"/><rect x="15" y="15" width="270" height="420" rx="12" fill="none" stroke="#ffffff" stroke-opacity=".28"/>'+ (icons[g.id]||'<g fill="#a9cbc7"><rect x="60" y="130" width="180" height="100" rx="28"/><path d="M90 180h60m-30-30v60" stroke="#22343e" stroke-width="14"/><circle cx="192" cy="170" r="10" fill="#d98d6d"/><circle cx="213" cy="193" r="10" fill="#d98d6d"/></g>')+'<rect x="0" y="323" width="300" height="127" fill="#081117" opacity=".84"/><text x="150" y="'+(386-(lines.length-1)*15)+'" text-anchor="middle" fill="#fff2d9" font-family="system-ui,sans-serif" font-size="26" font-weight="800">'+lines.map((line,i)=>'<tspan x="150" dy="'+(i?30:0)+'">'+esc(line)+'</tspan>').join('')+'</text></svg>')
}

// Recognizable series and explicit genre terms; unknown titles are not guessed.

const {normalize,genreOf,categoryOf,categoryOrder}=window.CineMATERetroCategories;
const titleOf=g=>g.title.replace(/\s*\[[^\]]*\]/g,'').replace(/\s*\((?:[^)]*(?:USA|Europe|Japan|World|Brazil|Spain|France|Germany|Rev|PRG|En,|Beta|Proto)|[UEJWFSGI]|JU|JUE|UE|JE|[A-Z]{2})[^)]*\)/gi,'').replace(/_/g,' ').trim()||g.title;
const rawCategory=(new URLSearchParams(location.search).get('grupo')||'').replace(/^(?:Super Nintendo|Sega Mega Drive|Neo Geo|Game Boy Advance|Nintendo DS|Nintendo 64) · /,'');
const pageCategory=({'Peleas':'Luchas','Peleas callejeras':'Luchas','Acción y disparos':'Acción','Aventura':'Aventuras','Puzzle y juegos de mesa':'Puzles y juegos de mesa','Otros juegos · por clasificar':'Más juegos'})[rawCategory]||rawCategory;
const categoryUrl=name=>'/juegos.html'+(name?'?grupo='+encodeURIComponent(name):'');
const categoryHeading=$('gameCatalogTitle'),back=$('gameCatalogBack');
const listPageSize=24;
let listingLimit=listPageSize,resizeObserver=null,listObserver=null;
const reduceGameMotion=matchMedia('(prefers-reduced-motion: reduce)');
let coverObserver=null,gameRevealObserver=null;
// Local optimized WebP copies are optional: original verified covers remain the fallback.
let gameArtManifest=Object.create(null),gameArtHD=Object.create(null),gameArtFallback=Object.create(null),artManifestRequest;
function readGameArtManifest(){
 if(artManifestRequest)return artManifestRequest;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),1500);
 const read=path=>fetch(path,{signal:controller.signal,cache:'default'}).then(r=>r.ok?r.json():null).then(data=>data&&typeof data==='object'&&!Array.isArray(data)?data:Object.create(null)).catch(()=>Object.create(null));
 artManifestRequest=Promise.all([read('/game-art/manifest.json'),read('/game-art/hd-manifest.json'),read('/game-art/fallback-manifest.json')]).then(([standard,hd,fallback])=>{gameArtManifest=standard;gameArtHD=hd;gameArtFallback=fallback}).finally(()=>clearTimeout(timer));
 return artManifestRequest;
}
const coverQueue=[];let coverActive=0,coverFrame=0;
function scheduleCoverQueue(){
 if(!coverFrame)coverFrame=requestAnimationFrame(()=>{coverFrame=0;runCoverQueue()});
}
function runCoverQueue(){
 if(document.hidden)return;
 for(let i=coverQueue.length-1;i>=0;i--)if(!coverQueue[i].poster.isConnected)coverQueue.splice(i,1);
 const distance=job=>{const r=job.poster.getBoundingClientRect();return Math.max(0,r.top-innerHeight,-r.bottom)+Math.max(0,r.left-innerWidth,-r.right)};
 coverQueue.sort((a,b)=>Number(b.priority)-Number(a.priority)||distance(a)-distance(b));
 const limit=navigator.connection?.saveData||/^(slow-2g|2g)$/.test(navigator.connection?.effectiveType||'')?3:6;
 while(coverActive<limit&&coverQueue.length){
  const job=coverQueue.shift();if(!job.poster.isConnected)continue;
  coverActive++;
  const img=job.img,poster=job.poster,original=job.url;
  const width=poster.getBoundingClientRect().width||180;
  const selected=width*Math.min(devicePixelRatio||1,2)>320?'640':'320';
  const file=gameArtManifest[original]?.[selected];
  const local=typeof file==='string'&&/^[a-f0-9]{24}-(320|640)\.webp$/.test(file)?'/game-art/'+file:null;
  const hd=gameArtHD[original],target=width*Math.min(devicePixelRatio||1,3);
  const hdSize=target<=480?'480':target<=960?'960':'1440';
  const hdFile=hd?.[hdSize];
  const hdLocal=typeof hdFile==='string'&&/^[a-f0-9]{24}-hd(480|960|1440)\.webp$/.test(hdFile)?'/game-art/'+hdFile:null;
  const choices=[...new Set([hdLocal,local,original].filter(Boolean))];let cursor=0,finished=false,timer=0;
  function finish(ok){
   if(finished)return;finished=true;clearTimeout(timer);img.onload=img.onerror=null;
   if(ok)img.classList.add('cm-game-art-ready');else img.remove();
   coverActive--;scheduleCoverQueue();
  }
  function fail(){
   clearTimeout(timer);if(poster.isConnected&&++cursor<choices.length)start(choices[cursor]);else finish(false)
  }
  function start(src){
   timer=setTimeout(fail,16000);img.src=src;
   if(img.complete&&img.naturalWidth)finish(true)
  }
  img.onload=()=>finish(true);img.onerror=fail;poster.append(img);start(choices[0]);
 }
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleCoverQueue()});

function resetGameObservers(){
 coverObserver?.disconnect();gameRevealObserver?.disconnect();
 coverObserver=typeof IntersectionObserver==='function'?new IntersectionObserver((entries,observer)=>{
  for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);entry.target.cmLoadPoster?.()}
 },{rootMargin:'440px 160px',threshold:0}):null;
 gameRevealObserver=typeof IntersectionObserver==='function'&&!reduceGameMotion.matches?new IntersectionObserver((entries,observer)=>{
  for(const entry of entries)if(entry.isIntersecting){
   const target=entry.target;observer.unobserve(target);
   if(target.classList.contains('catalog-shelf')){target.classList.remove('shelf-pending');target.classList.add('shelf-enter')}
   else{target.classList.remove('cm-game-pending');target.classList.add('cm-game-enter')}
  }
 },{threshold:.06}):null;
}
function observeGameReveal(node,shelf=false){
 if(!gameRevealObserver)return;
 node.classList.add(shelf?'shelf-pending':'cm-game-pending');gameRevealObserver.observe(node);
}
function mountGameCover(poster,url,priority){
 const img=document.createElement('img');img.className='game-cover-art';img.alt='';img.loading='eager';img.decoding='async';img.fetchPriority=priority?'high':'auto';
 let requested=false;
 function load(){
  if(requested)return;requested=true;coverObserver?.unobserve(poster);
  coverQueue.push({poster,url,img,priority});scheduleCoverQueue();
 }
 poster.cmLoadPoster=load;
 if(priority||!coverObserver)load();else coverObserver.observe(poster);
}

function cardFor(g,priority=false,reveal=false){
 const title=titleOf(g),card=text('article','','film'),poster=text('div','','poster game-poster'),details=text('div','','details');
 poster.setAttribute('role','button');poster.tabIndex=0;poster.setAttribute('aria-label','Jugar: '+title);
 const fallback=text('div','','game-cover-fallback'),mate=document.createElement('img');mate.src='/mate-transparent-icon.webp';mate.alt='';mate.loading='lazy';mate.decoding='async';fallback.append(mate);poster.append(fallback);
 const alternative=gameArtFallback[g.id]?.file;
 const art=typeof g.poster==='string'&&g.poster?g.poster:typeof alternative==='string'&&/^[a-f0-9]{24}-fallback\.webp$/.test(alternative)?'/game-art/'+alternative:'';
 if(art)mountGameCover(poster,art,priority);
 if(!art){fallback.classList.add('cm-game-title-fallback');fallback.append(text('strong',title),text('span',g.system||'CineMATE Retro'))}

 const go=()=>play(g);poster.onclick=go;poster.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}};
 details.append(text('h3',title));card.append(poster,details);if(reveal)observeGameReveal(card);return card;
}
function shelfFor(name,list){
 const section=text('section','','catalog-shelf'),header=text('div','','shelf-head'),heading=text('h3',name,'shelf-title');
 const categoryLink=text('a',name,'game-category-link');categoryLink.href=categoryUrl(name);heading.replaceChildren(categoryLink);
 header.append(heading);section.append(header);
 const frame=text('div','','shelf-frame'),rail=text('div','','films shelf-rail'),prev=text('button','‹','shelf-arrow shelf-prev'),next=text('button','›','shelf-arrow shelf-next');
 rail.tabIndex=0;rail.setAttribute('aria-label',name);prev.type=next.type='button';prev.setAttribute('aria-label','Anterior: '+name);next.setAttribute('aria-label','Siguiente: '+name);
 // Progressive horizontal browsing: append new cards before reaching the end.
 const batch=8;
 let loaded=0,arrowFrame=0;
 function appendBatch(){
  const end=Math.min(loaded+batch,list.length);
  if(end<=loaded)return;
  const fragment=document.createDocumentFragment();
  for(let i=loaded;i<end;i++)fragment.append(cardFor(list[i]));
  rail.append(fragment);loaded=end;
 }
 function prepareAhead(){
  if(!rail.clientWidth)return;
  const remaining=rail.scrollWidth-rail.clientWidth-rail.scrollLeft;
  if(loaded<list.length&&remaining<=rail.clientWidth*0.75)appendBatch();
 }
 const arrows=()=>{
  if(!rail.clientWidth)return;
  prepareAhead();
  prev.hidden=rail.scrollLeft<=2;
  next.hidden=loaded>=list.length&&rail.scrollWidth-rail.clientWidth-rail.scrollLeft<=2;
 };
 const shift=d=>{
  if(d>0)prepareAhead();
  if(window.CineMATESlideShelf)window.CineMATESlideShelf(rail,d*rail.clientWidth);
  else rail.scrollBy({left:d*rail.clientWidth,behavior:'smooth'});
 };
 prev.onclick=()=>shift(-1);next.onclick=()=>shift(1);
 rail.addEventListener('scroll',()=>{if(!arrowFrame)arrowFrame=requestAnimationFrame(()=>{arrowFrame=0;if(rail.isConnected)arrows()})},{passive:true});
 rail.addEventListener('keydown',e=>{if(e.target===rail&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();shift(e.key==='ArrowLeft'?-1:1)}});
 next.addEventListener('pointerenter',prepareAhead,{passive:true});
 appendBatch();
 frame.append(rail,prev,next);section.append(frame);grid.append(section);observeGameReveal(section,true);requestAnimationFrame(arrows);resizeObserver?.observe(rail);
}
function render(){
 const term=normalize($('gameSearch').value.trim());
 const filtered=games.filter(g=>(!pageCategory||g.category===pageCategory)&&(!term||g.searchText.includes(term)));
 listObserver?.disconnect();listObserver=null;resizeObserver?.disconnect();resizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{for(const e of entries)e.target.dispatchEvent(new Event('scroll'))}):null;
 resetGameObservers();grid.replaceChildren();categoryHeading.textContent=pageCategory||'Juegos';back.hidden=!pageCategory;
 grid.className=pageCategory||term?'films':'catalog-shelves';
 if(!filtered.length){if(games.length)grid.append(text('p','No se encontraron juegos.','muted'));return}
 if(pageCategory||term){
  const initial=filtered.slice(0,listingLimit);const firstRow=innerWidth<=600?2:innerWidth<=1000?3:6;
  for(let i=0;i<initial.length;i++)grid.append(cardFor(initial[i],i<firstRow,true));
  if(filtered.length>listingLimit){
   const tail=text('div','','game-discovery-tail');tail.setAttribute('aria-hidden','true');tail.style.cssText='grid-column:1/-1;height:1px;padding:0;pointer-events:none';
   grid.append(tail);
   const appendMore=()=>{if(!tail.isConnected)return;const end=Math.min(listingLimit+listPageSize,filtered.length),frag=document.createDocumentFragment();for(const g of filtered.slice(listingLimit,end))frag.append(cardFor(g,false,true));grid.insertBefore(frag,tail);listingLimit=end;if(end>=filtered.length){listObserver?.disconnect();tail.remove()}};
   if('IntersectionObserver' in window){listObserver=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){listObserver.unobserve(tail);appendMore();if(tail.isConnected)listObserver.observe(tail)}},{rootMargin:'600px 0px'});listObserver.observe(tail)}
   else while(tail.isConnected)appendMore();
  }
  return;
 }
 const groups=new Map();for(const g of filtered){const n=g.category;if(!groups.has(n))groups.set(n,[]);groups.get(n).push(g)}
 for(const n of [...new Set([...categoryOrder,...groups.keys()])])if(groups.has(n))shelfFor(n,groups.get(n));
}

const mobilePad=matchMedia('(pointer:coarse)');
const touchRoot=$('gameTouch'),player=$('gamePlayer');
const padDefaults={size:100,directionSize:100,opacity:30,height:35.28,directionHeight:34.86,left:6.5,right:4.375,direction:'cross'};
let padActive=false,heldPointers=new Map(),heldInputs=new Set(),heldValues=new Map(),padPrefs={...padDefaults},editingPad=false;
const padRanges=[['size',70,145],['directionSize',70,145],['opacity',15,90],['height',24,76],['directionHeight',24,76],['left',1,22],['right',1,22]];
try{const stored=JSON.parse(localStorage.getItem('cm-retro-pad-v6')||'{}');for(const [k,min,max] of padRanges)if(Number.isFinite(stored[k]))padPrefs[k]=Math.max(min,Math.min(max,stored[k]));if(['cross','stick'].includes(stored.direction))padPrefs.direction=stored.direction}catch(_){}
const padStyle=document.createElement('style');
padStyle.textContent=`
@media(pointer:coarse){
#gamePlayer .game-screen{inset:0;height:100%;top:0;bottom:0}
#gamePlayer .game-heading,#gamePlayer .game-tools{display:none!important}
#gamePlayer #cmPadMenuButton{display:grid}
#gamePlayer #gameTouch.cm-pad:not([hidden]){display:block;position:absolute;inset:0;width:100%;height:100%;max-width:none;padding:0;margin:0;z-index:7;pointer-events:none;--pad-unit:clamp(40px,min(14.5dvh,8vw),76px);--direction-unit:clamp(100px,min(35dvh,20vw),180px)}
#gamePlayer #gameTouch .cm-pad-button,#gamePlayer #gameTouch .cm-dpad{pointer-events:auto;touch-action:none;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
#gamePlayer #gameTouch .cm-pad-button{display:grid;place-items:center;position:relative;width:var(--pad-unit);height:var(--pad-unit);min-width:0;min-height:0;border-radius:50%;border:1.5px solid #ffffffa8;background:rgba(255,255,255,var(--pad-alpha,.34));color:#fff;font:700 clamp(15px,4dvh,22px)/1 system-ui;text-shadow:0 1px 3px #000b;box-shadow:0 2px 5px #0003;padding:0}
#gamePlayer #gameTouch .cm-pad-button.cm-held{background:#ffffffb8;border-color:#fff;color:#17232b;text-shadow:none}
#gamePlayer #gameTouch .cm-dpad{position:absolute;left:max(var(--pad-left,2%),env(safe-area-inset-left));top:clamp(calc(var(--direction-unit)*.5*var(--direction-scale,1) + 5px),var(--pad-direction-y,42%),calc(100% - var(--direction-unit)*.5*var(--direction-scale,1) - 5px));transform:translateY(-50%) scale(var(--direction-scale,1));transform-origin:left center;width:var(--direction-unit);height:var(--direction-unit);border:1px solid #ffffff50;border-radius:50%;background:rgba(255,255,255,calc(var(--pad-alpha,.34)*.25));display:grid;place-items:center}
#gamePlayer #gameTouch .cm-dpad svg{width:94%;height:94%;pointer-events:none}
#gamePlayer #gameTouch .cm-dpad path{fill:rgba(255,255,255,var(--pad-alpha,.34));stroke:#ffffffc0;stroke-width:1.1}
#gamePlayer #gameTouch .cm-dpad text{fill:#fff;font:700 15px system-ui;text-anchor:middle}
#gamePlayer #gameTouch .cm-dpad .cm-stick-ball{fill:rgba(255,255,255,var(--pad-alpha,.34));stroke:#ffffffc0;stroke-width:1.2}
#gamePlayer #gameTouch .cm-dpad.cm-held .cm-stick-ball{fill:rgba(255,255,255,.62);stroke:#fff}
#gamePlayer #gameTouch .cm-actions{position:absolute;right:max(var(--pad-right,2%),env(safe-area-inset-right));top:var(--pad-y,46%);transform:translateY(-50%) scale(var(--pad-scale,1));transform-origin:right center;display:grid;gap:7px;pointer-events:none;align-items:center}
#gamePlayer #gameTouch .cm-actions.two{grid-template-columns:repeat(2,var(--pad-unit))}
#gamePlayer #gameTouch .cm-actions.two .cm-pad-button:first-child{transform:translateY(12px)}
#gamePlayer #gameTouch .cm-actions.two .cm-pad-button:last-child{transform:translateY(-12px)}
#gamePlayer #gameTouch .cm-actions.four{grid-template-columns:repeat(3,calc(var(--pad-unit)*.83));grid-template-rows:repeat(3,calc(var(--pad-unit)*.83));gap:3px;justify-items:center}
#gamePlayer #gameTouch .cm-actions.four button:nth-child(1){grid-area:1/2}#gamePlayer #gameTouch .cm-actions.four button:nth-child(2){grid-area:2/1}#gamePlayer #gameTouch .cm-actions.four button:nth-child(3){grid-area:2/3}#gamePlayer #gameTouch .cm-actions.four button:nth-child(4){grid-area:3/2}
#gamePlayer #gameTouch .cm-actions.six{grid-template-columns:repeat(3,var(--pad-unit));gap:clamp(4px,1.2dvh,9px);padding-right:calc(var(--pad-unit)*.24)}
#gamePlayer #gameTouch .cm-actions.six button:nth-child(-n+3){margin-left:calc(var(--pad-unit)*.24)}#gamePlayer #gameTouch .cm-actions.six button:nth-child(3n+1){transform:translateY(calc(var(--pad-unit)*.22))}#gamePlayer #gameTouch .cm-actions.six button:nth-child(3n+2){transform:translateY(calc(var(--pad-unit)*-.02))}#gamePlayer #gameTouch .cm-actions.six button:nth-child(3n){transform:translateY(calc(var(--pad-unit)*-.10))}
#gamePlayer #gameTouch .cm-system{position:absolute;bottom:max(12px,env(safe-area-inset-bottom));left:max(18px,env(safe-area-inset-left));right:max(22px,env(safe-area-inset-right));display:flex;justify-content:space-between;gap:8px;pointer-events:none}
#gamePlayer #gameTouch .cm-system button,#gamePlayer #gameTouch .cm-shoulder{width:auto;min-width:58px;height:32px;padding:0 12px;font-size:12px;border-radius:12px}
#gamePlayer #gameTouch .cm-system .cm-start{background:radial-gradient(circle,#970000 0%,#b80000 57%,#de0000 68%,#ff2828 74%,#740000 78%,#eaeef0 80%,#a3a9ad 82%,transparent 85%),linear-gradient(145deg,#3d4145 0%,#f5f7f9 24%,#777d82 43%,#e8ebed 61%,#585d62 82%,#171819 100%);border:1.5px solid #4c5053;border-radius:50%;width:clamp(42px,12dvh,64px);height:clamp(42px,12dvh,64px);padding:0;min-width:0;box-shadow:inset 0 1px 2px #fff9,0 2px 4px #0007;color:#f1f1f1;text-shadow:0 1px 1px #320000,0 0 1px #fff7;font-size:clamp(10px,2.7dvh,15px)}
#gamePlayer #gameTouch .cm-system .cm-start.cm-held,#gamePlayer #gameTouch .cm-system .cm-start:active{background:radial-gradient(circle,#e00000 0%,#f91414 57%,#ff3c3c 73%,#940000 78%,#eaeef0 80%,#a3a9ad 82%,transparent 85%),linear-gradient(145deg,#3d4145 0%,#f5f7f9 24%,#777d82 43%,#e8ebed 61%,#585d62 82%,#171819 100%);color:white;box-shadow:inset 0 2px 4px #0008;text-shadow:0 1px 1px #510000}
#gamePlayer #gameTouch .cm-system .cm-select{align-self:end}
#gamePlayer #gameTouch .cm-dpad.cm-cross{border:0;background:transparent}
#gamePlayer #gameTouch .cm-dpad.cm-cross path{stroke-width:1.15;stroke:#ffffffad}
#gamePlayer #gameTouch .cm-dpad.cm-cross .cm-direction-light{fill:#fff;opacity:0;pointer-events:none}
#gamePlayer #gameTouch .cm-dpad.cm-cross .cm-direction-light.cm-held{opacity:.30}
#gamePlayer #gameTouch .cm-shoulder{position:absolute;top:max(12px,env(safe-area-inset-top))}
#gamePlayer #gameTouch .cm-left{left:max(12px,env(safe-area-inset-left))}
#gamePlayer #gameTouch .cm-right{right:max(60px,calc(env(safe-area-inset-right) + 55px))}
#gamePlayer #cmPadMenuButton{position:absolute;right:max(10px,env(safe-area-inset-right));top:max(8px,env(safe-area-inset-top));z-index:10;width:42px;height:42px;place-items:center;border:1px solid #ffffff60;border-radius:12px;background:#102b35cc;color:white;font-size:23px;padding:0}
#gamePlayer #cmPadMenuButton img{width:36px;height:36px;object-fit:contain;pointer-events:none}
#gamePlayer #cmPadMenuButton{background:#10182085;border-color:#ffffff40}
#gamePlayer #cmPadMenu{position:absolute;z-index:11;right:max(10px,env(safe-area-inset-right));top:56px;width:min(300px,85vw);max-height:calc(100dvh - 65px);overflow:auto;background:#112a31f5;border:1px solid #75949e;border-radius:14px;padding:12px;display:grid;gap:9px;color:white;font:14px system-ui}
#gamePlayer #cmPadMenu button{background:#233e46;border:1px solid #ffffff35;border-radius:8px;color:white;padding:10px;text-align:left}
#gamePlayer #gameTouch.cm-editing .cm-actions,#gamePlayer #gameTouch.cm-editing .cm-dpad{pointer-events:auto;touch-action:none;outline:2px dashed #f5cd79;outline-offset:6px;border-radius:12px}
#gamePlayer #cmPadEditDone{position:absolute;z-index:15;top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);background:#19383e;color:white;border:1px solid #ffffff80;border-radius:10px;padding:10px 14px;font:600 13px system-ui;max-width:60%;white-space:normal}
#gamePlayer #cmPadMenu label{display:grid;gap:3px}#gamePlayer #cmPadMenu input{width:100%;accent-color:#80bbc1}
}
@media(pointer:coarse) and (orientation:portrait){
#gamePlayer #gameTouch.cm-pad:not([hidden]){--pad-unit:clamp(34px,12vw,60px);--direction-unit:clamp(92px,32vw,155px)}
#gamePlayer #gameTouch .cm-dpad{top:clamp(48%,calc(var(--pad-direction-y,42%) + 20%),85%)}
#gamePlayer #gameTouch .cm-actions{top:clamp(48%,calc(var(--pad-y,46%) + 18%),84%)}
#gamePlayer #gameTouch .cm-shoulder{top:52%}
#gamePlayer #gameTouch .cm-actions.six{--pad-unit:clamp(32px,11vw,56px);gap:5px;right:max(var(--pad-right,2%),env(safe-area-inset-right))}
#gamePlayer #gameTouch .cm-actions.four{right:max(var(--pad-right,2%),env(safe-area-inset-right))}
#gamePlayer #gameTouch .cm-right{right:max(12px,env(safe-area-inset-right))}
}
`;
/* Approved 800 × 360 landscape reference. */
padStyle.textContent += `
@media (pointer:coarse){
#gamePlayer #cmPadMenuButton{background:transparent;border:none;box-shadow:none;color:#ffffffaa;font-size:26px}
#gamePlayer #gameTouch .cm-system button{transition:opacity .4s ease}
#gamePlayer #gameTouch.cm-playing .cm-system button{opacity:.35}
#gamePlayer #gameTouch.cm-playing .cm-system button.cm-held,
#gamePlayer #gameTouch.cm-playing .cm-system button:active{opacity:1}
}
@media (pointer:coarse) and (orientation:landscape){
#gamePlayer #gameTouch.cm-pad:not([hidden]){--pad-unit:min(16.1111dvh,7.25vw);--direction-unit:min(43.5185dvh,19.5833vw)}
#gamePlayer #gameTouch .cm-dpad svg{width:100%;height:100%}
#gamePlayer #gameTouch .cm-dpad{top:clamp(calc(var(--direction-unit)*.5*var(--direction-scale,1) + 5px),calc(var(--pad-direction-y,34.86%) + 10%),calc(100% - var(--direction-unit)*.5*var(--direction-scale,1) - 5px))}
#gamePlayer #gameTouch .cm-actions{top:calc(var(--pad-y,35.28%) + 10%)}
#gamePlayer #gameTouch .cm-actions.six{gap:calc(var(--pad-unit)*.137931) calc(var(--pad-unit)*.12069);padding-right:calc(var(--pad-unit)*.137931)}
#gamePlayer #gameTouch .cm-actions.six button{--row-x:0px;--col-y:0px;margin-left:0;transform:translate(var(--row-x),var(--col-y));font-size:calc(var(--pad-unit)*.275862)}
#gamePlayer #gameTouch .cm-actions.six button:nth-child(-n+3){margin-left:0;--row-x:calc(var(--pad-unit)*.137931)}
#gamePlayer #gameTouch .cm-actions.six button:nth-child(3n+1){--col-y:calc(var(--pad-unit)*.103448);transform:translate(var(--row-x),var(--col-y))}
#gamePlayer #gameTouch .cm-actions.six button:nth-child(3n+2){--col-y:0px;transform:translate(var(--row-x),var(--col-y))}
#gamePlayer #gameTouch .cm-actions.six button:nth-child(3n){--col-y:calc(var(--pad-unit)*-.103448);transform:translate(var(--row-x),var(--col-y))}
#gamePlayer #gameTouch .cm-system{inset:0;display:block;pointer-events:none}
#gamePlayer #gameTouch .cm-system .cm-select{position:absolute;left:18.75%;top:84.1667%;transform:translate(-50%,-50%);width:min(15.8333dvh,7.125vw);height:min(6.3889dvh,2.875vw);min-width:0;padding:0;font-size:clamp(9px,2.5dvh,15px);border-radius:8px}
#gamePlayer #gameTouch .cm-system .cm-start{position:absolute;left:81.25%;top:84.1667%;transform:translate(-50%,-50%);width:min(11.6667dvh,5.25vw);height:min(11.6667dvh,5.25vw);min-width:0;padding:0;font-size:clamp(9px,2.5dvh,15px);border-radius:50%}
}
`;
padStyle.textContent += '\n@media(pointer:fine){#gamePlayer.cm-config-open .game-heading,#gamePlayer.cm-config-open .game-tools,#gamePlayer.cm-config-open #gameKeys{visibility:hidden!important;pointer-events:none!important}#gamePlayer.cm-config-open .game-heading button,#gamePlayer.cm-config-open .game-tools button{pointer-events:none!important}}';
padStyle.textContent += '\n#gamePlayer #gameTouch .cm-n64-cross{position:absolute;left:max(1%,env(safe-area-inset-left));bottom:max(4px,env(safe-area-inset-bottom));display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);gap:1px;pointer-events:none;--pad-unit:clamp(20px,7dvh,36px)} #gamePlayer #gameTouch .cm-n64-cross button{font-size:12px;border-radius:5px} #gamePlayer #gameTouch .cm-n64-cross button:nth-child(1){grid-area:1/2} #gamePlayer #gameTouch .cm-n64-cross button:nth-child(2){grid-area:2/1} #gamePlayer #gameTouch .cm-n64-cross button:nth-child(3){grid-area:2/3} #gamePlayer #gameTouch .cm-n64-cross button:nth-child(4){grid-area:3/2}';
 padStyle.textContent += '\n#gamePlayer #gameTouch .cm-n64-ab{top:auto;bottom:18%;transform:scale(var(--pad-scale,1))} #gamePlayer #gameTouch .cm-n64-c{position:absolute;right:max(4%,env(safe-area-inset-right));top:20%;display:grid;grid-template-columns:repeat(3,var(--pad-unit));grid-template-rows:repeat(3,var(--pad-unit));--pad-unit:clamp(25px,min(8dvh,4.5vw),44px);gap:2px;pointer-events:none} #gamePlayer #gameTouch .cm-n64-c button{background:#a98a24a8;font-size:14px} #gamePlayer #gameTouch .cm-n64-c button:nth-child(1){grid-area:1/2} #gamePlayer #gameTouch .cm-n64-c button:nth-child(2){grid-area:2/1} #gamePlayer #gameTouch .cm-n64-c button:nth-child(3){grid-area:2/3} #gamePlayer #gameTouch .cm-n64-c button:nth-child(4){grid-area:3/2} #gamePlayer #gameTouch .cm-neo-actions{grid-template-columns:repeat(4,var(--pad-unit));--pad-unit:clamp(32px,min(13dvh,6vw),64px);gap:5px} #gamePlayer #gameTouch .cm-neo-actions button:nth-child(2){transform:translateY(-8px)} #gamePlayer #gameTouch .cm-neo-actions button:nth-child(3){transform:translateY(-13px)} #gamePlayer #gameTouch .cm-neo-actions button:nth-child(4){transform:translateY(-8px)}';
 padStyle.textContent += '\n#gamePlayer #gameTouch .cm-psx-stick{position:absolute;bottom:max(8%,env(safe-area-inset-bottom));width:clamp(54px,min(23dvh,12vw),100px);aspect-ratio:1;pointer-events:auto;touch-action:none;user-select:none} #gamePlayer #gameTouch .cm-psx-stick svg{width:100%;height:100%;pointer-events:none} #gamePlayer #gameTouch .cm-psx-left{left:30%} #gamePlayer #gameTouch .cm-psx-right{right:30%} #gamePlayer #gameTouch .cm-psx-click{position:absolute;bottom:1%;width:40px;height:25px;border-radius:7px;font-size:10px} #gamePlayer #gameTouch .cm-psx-click-left{left:32%} #gamePlayer #gameTouch .cm-psx-click-right{right:32%} #gamePlayer #gameTouch .cm-psx-l2{left:max(80px,calc(env(safe-area-inset-left) + 75px))} #gamePlayer #gameTouch .cm-psx-r2{right:max(130px,calc(env(safe-area-inset-right) + 125px))}';
 padStyle.textContent += '\n#gamePlayer #cmPadEditDone:not([hidden]){z-index:2147483645;pointer-events:auto!important;touch-action:manipulation;min-height:44px;cursor:pointer}';
document.head.append(padStyle);
const menuButton=text('button','☰');menuButton.id='cmPadMenuButton';menuButton.type='button';menuButton.hidden=true;menuButton.setAttribute('aria-label','Opciones de CineMATE');menuButton.setAttribute('aria-expanded','false');player.append(menuButton);
const padMenu=text('div','');padMenu.id='cmPadMenu';padMenu.hidden=true;player.append(padMenu);
let menuTimer;
function closePadMenu(){clearTimeout(menuTimer);padMenu.hidden=true;menuButton.setAttribute('aria-expanded','false')}
function armMenu(){clearTimeout(menuTimer);menuTimer=setTimeout(closePadMenu,6000)}
menuButton.onclick=()=>{if(editingPad){stopEditing();return}if(!padMenu.hidden){closePadMenu();return}padMenu.hidden=false;menuButton.setAttribute('aria-expanded','true');armMenu()};
padMenu.addEventListener('pointerdown',()=>clearTimeout(menuTimer));padMenu.addEventListener('pointerup',armMenu);padMenu.addEventListener('input',armMenu);
for(const [label,id] of [['Pantalla completa','gameFull'],['Reiniciar juego','gameRestart'],['Volver al catálogo','gameBack']]){const b=text('button',label);b.type='button';b.onclick=()=>{closePadMenu();$(id).click()};padMenu.append(b)}
const padSliders=new Map();
function applyPadPrefs(){for(const [key,value] of Object.entries({'--pad-scale':padPrefs.size/100,'--direction-scale':padPrefs.directionSize/100,'--pad-alpha':padPrefs.opacity/100,'--pad-y':padPrefs.height+'%','--pad-direction-y':padPrefs.directionHeight+'%','--pad-left':padPrefs.left+'%','--pad-right':padPrefs.right+'%'}))touchRoot.style.setProperty(key,value);for(const [k,input] of padSliders)input.value=padPrefs[k];try{localStorage.setItem('cm-retro-pad-v6',JSON.stringify(padPrefs))}catch(_){}}
const padLabels={size:'Tamaño de botones',directionSize:'Tamaño del direccional',opacity:'Transparencia (opacidad)',height:'Altura de botones',directionHeight:'Altura del direccional',left:'Margen izquierdo',right:'Margen derecho'};
for(const [k,min,max] of padRanges){const l=text('label',padLabels[k]),input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.value=padPrefs[k];input.oninput=()=>{padPrefs[k]=Number(input.value);applyPadPrefs()};l.append(input);padMenu.append(l);padSliders.set(k,input)}
const editDone=text('button','Guardar posición');editDone.id='cmPadEditDone';editDone.type='button';editDone.hidden=true;player.append(editDone);
function stopEditing(){
 editingPad=false;
 const drag=editDrag;editDrag=null;
 if(drag)try{if(touchRoot.hasPointerCapture(drag.id))touchRoot.releasePointerCapture(drag.id)}catch(_){}
 releasePad();
 touchRoot.classList.remove('cm-editing');editDone.hidden=true;closePadMenu();
 menuButton.setAttribute('aria-label','Opciones de CineMATE');
 applyPadPrefs();
}
function finishPadEdit(e){
 if(!editingPad)return;
 e?.preventDefault();e?.stopImmediatePropagation();stopEditing();
}
editDone.textContent='Guardar y jugar';
editDone.setAttribute('aria-label','Guardar posición y volver al juego');
editDone.addEventListener('pointerdown',e=>{e.stopPropagation();try{editDone.setPointerCapture(e.pointerId)}catch(_){}});
editDone.addEventListener('pointerup',finishPadEdit);
editDone.addEventListener('touchend',finishPadEdit,{passive:false});
editDone.addEventListener('click',finishPadEdit);

const editButton=text('button','Mover controles con el dedo');editButton.type='button';editButton.onclick=()=>{if(!padActive)return;releasePad();closePadMenu();editingPad=true;editDrag=null;touchRoot.classList.add('cm-editing');menuButton.setAttribute('aria-label','Guardar posición y volver al juego');editDone.hidden=false};padMenu.prepend(editButton);
const resetButton=text('button','Restablecer diseño');resetButton.type='button';resetButton.onclick=()=>{releasePad();padPrefs={...padDefaults};directionSelect.value=padPrefs.direction;if(selected)buildPad(selected);else applyPadPrefs()};padMenu.append(resetButton);
let editDrag=null;
touchRoot.addEventListener('pointerdown',e=>{if(!editingPad)return;const group=e.target.closest('.cm-dpad,.cm-actions');e.preventDefault();e.stopImmediatePropagation();if(!group||editDrag)return;const root=touchRoot.getBoundingClientRect(),b=group.getBoundingClientRect(),direction=group.classList.contains('cm-dpad');editDrag={id:e.pointerId,direction,x:e.clientX,y:e.clientY,left:b.left-root.left,right:root.right-b.right,center:b.top-root.top+b.height/2,w:root.width,h:root.height};try{touchRoot.setPointerCapture(e.pointerId)}catch(_){}},true);
touchRoot.addEventListener('pointermove',e=>{if(!editingPad||editDrag?.id!==e.pointerId)return;e.preventDefault();e.stopImmediatePropagation();const d=editDrag,clamp=(n,min,max)=>Math.max(min,Math.min(max,n));const y=100*(d.center+e.clientY-d.y)/d.h-(matchMedia('(orientation:portrait)').matches?(d.direction?20:18):10);padPrefs[d.direction?'directionHeight':'height']=clamp(y,24,76);padPrefs[d.direction?'left':'right']=clamp(100*(d.direction?d.left+e.clientX-d.x:d.right-e.clientX+d.x)/d.w,1,22);applyPadPrefs()},true);
for(const type of ['pointerup','pointercancel','lostpointercapture'])touchRoot.addEventListener(type,e=>{if(editDrag?.id===e.pointerId){editDrag=null;try{if(touchRoot.hasPointerCapture(e.pointerId))touchRoot.releasePointerCapture(e.pointerId)}catch(_){}e.stopImmediatePropagation()}},true);
const directionLabel=text('label','Tipo de direccional'),directionSelect=document.createElement('select');for(const [v,l] of [['cross','Cruceta'],['stick','Joystick circular']]){const option=text('option',l);option.value=v;directionSelect.append(option)}directionSelect.value=padPrefs.direction;directionSelect.onchange=()=>{releasePad();padPrefs.direction=directionSelect.value;if(selected)buildPad(selected);else applyPadPrefs()};directionLabel.append(directionSelect);padMenu.append(directionLabel);
const nativeToggle=text('button','Usar controles originales');nativeToggle.type='button';padMenu.append(nativeToggle);
function manager(){try{return screen.querySelector('iframe')?.contentWindow?.EJS_emulator?.gameManager}catch(_){return null}}
function analogInputs(x,y,axis=16){
  const distance=Math.hypot(x,y),dead=.12;if(distance<=dead)return [];
  const strength=Math.min(1,(distance-dead)/(.72-dead)),out=[];
  const add=(v,negative,positive)=>{const value=Math.round(Math.abs(v)/distance*strength*0x7fff);if(value)out.push([v<0?negative:positive,value])};
  add(x,axis+1,axis);add(y,axis+3,axis+2);return out
 }
 function sendPad(next){const gm=manager();if(!gm||typeof gm.simulateInput!=='function'){heldInputs.clear();heldValues.clear();return}
  for(const n of heldValues.keys())if(!next.has(n))gm.simulateInput(0,n,0);
  for(const [n,value] of next)if(heldValues.get(n)!==value)gm.simulateInput(0,n,value);
  heldValues=next;heldInputs=new Set(next.keys())
 }
function refreshPad(){const next=new Map();for(const inputs of heldPointers.values())for(const input of inputs){const [n,value]=Array.isArray(input)?input:[input,['n64','psx'].includes(selected?.core)&&input>=16&&input<=23?0x7fff:1];next.set(n,Math.max(next.get(n)||0,value))}sendPad(next);for(const node of touchRoot.querySelectorAll('[data-pad-input]'))node.classList.toggle('cm-held',heldInputs.has(Number(node.dataset.padInput)));const stick=touchRoot.querySelector('.cm-dpad');const moving=(selected?.core==='n64'?[16,17,18,19]:[4,5,6,7]).some(n=>heldInputs.has(n));stick?.classList.toggle('cm-held',moving);for(const zone of touchRoot.querySelectorAll('[data-pad-direction]'))zone.classList.toggle('cm-held',heldInputs.has(Number(zone.dataset.padDirection)));if(!moving)stick?.querySelector('.cm-stick-knob')?.removeAttribute('transform')}
function releasePad(){heldPointers.clear();refreshPad()}
window.addEventListener('blur',releasePad);document.addEventListener('visibilitychange',()=>{if(document.hidden)releasePad()});
function bindPad(node,resolve){let ids=new Set();node.addEventListener('pointerdown',e=>{if(!padActive||editingPad)return;e.preventDefault();e.stopPropagation();ids.add(e.pointerId);node.setPointerCapture(e.pointerId);heldPointers.set(e.pointerId,resolve(e));refreshPad()});node.addEventListener('pointermove',e=>{if(!ids.has(e.pointerId)||!heldPointers.has(e.pointerId)||!padActive)return;e.preventDefault();heldPointers.set(e.pointerId,resolve(e));refreshPad()});const up=e=>{if(!ids.delete(e.pointerId))return;heldPointers.delete(e.pointerId);refreshPad()};for(const n of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(n,up);node.addEventListener('contextmenu',e=>e.preventDefault())}
function padButton(label,input,cls=''){const b=text('button',label,'cm-pad-button '+cls);b.type='button';b.dataset.padInput=input;bindPad(b,e=>{if(e.type==='pointerdown'||!b.closest('.cm-actions'))return [input];const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('.cm-actions [data-pad-input]');return hit&&touchRoot.contains(hit)?[Number(hit.dataset.padInput)]:[]});return b}
function crossDirections(x,y,previous=[]){
 const ax=Math.abs(x),ay=Math.abs(y),distance=Math.hypot(x,y);
 if(distance<(previous.length ? .085 : .12))return [];
 const horizontal=x<0?6:7,vertical=y<0?4:5;
 const sameDiagonal=previous.includes(horizontal)&&previous.includes(vertical);
 const threshold=sameDiagonal ? .22 : .32;
 if(Math.min(ax,ay)>=Math.max(ax,ay)*threshold)return [horizontal,vertical];
 return ax>=ay?[horizontal]:[vertical];
}
function buildPad(g){touchRoot.classList.add('cm-pad');touchRoot.replaceChildren();
 const n64=g.core==='n64',psx=g.core==='psx',arcade=g.core==='mame';const directionInputs=dirs=>dirs;
 const d=text('div','','cm-dpad');d.setAttribute('aria-label','Joystick de ocho direcciones');d.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#ffffff0b" stroke="#ffffff70" stroke-width=".8"/><circle cx="50" cy="50" r="34" fill="none" stroke="#ffffff26" stroke-width=".7" stroke-dasharray="2 4"/><g class="cm-stick-knob"><circle cx="50" cy="50" r="23" class="cm-stick-ball"/><circle cx="50" cy="50" r="18" fill="none" stroke="#ffffff40" stroke-width=".7"/></g></svg>';
 if(!n64&&!arcade&&(psx||padPrefs.direction==='cross')){d.classList.add('cm-cross');d.setAttribute('aria-label','Cruceta de ocho direcciones');d.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M35 5Q33 5 33 8V33H8Q5 33 5 36V64Q5 67 8 67H33V92Q33 95 36 95H64Q67 95 67 92V67H92Q95 67 95 64V36Q95 33 92 33H67V8Q67 5 64 5Z"/><rect class="cm-direction-light" data-pad-direction="4" x="35" y="8" width="30" height="25" rx="3"/><rect class="cm-direction-light" data-pad-direction="5" x="35" y="67" width="30" height="25" rx="3"/><rect class="cm-direction-light" data-pad-direction="6" x="8" y="35" width="25" height="30" rx="3"/><rect class="cm-direction-light" data-pad-direction="7" x="67" y="35" width="25" height="30" rx="3"/><text x="50" y="26">▲</text><text x="50" y="86">▼</text><text x="19" y="55">◀</text><text x="81" y="55">▶</text></svg>'}
 const knob=d.querySelector('.cm-stick-knob');
 const center=()=>{knob?.removeAttribute('transform')};
 bindPad(d,e=>{const b=d.getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/(b.width/2),y=(e.clientY-b.top-b.height/2)/(b.height/2),distance=Math.hypot(x,y);if(d.classList.contains('cm-cross'))return directionInputs(crossDirections(x,y,heldPointers.get(e.pointerId)||[]));if(distance<(n64 ? .12 : .17)){center();return []}const travel=23*Math.min(1,distance/(n64 ? .72 : .65));knob?.setAttribute('transform','translate('+(x/distance*travel).toFixed(2)+' '+(y/distance*travel).toFixed(2)+')');if(n64)return analogInputs(x,y);const sector=(Math.round(Math.atan2(y,x)/(Math.PI/4))+8)%8;return directionInputs([[7],[7,5],[5],[5,6],[6],[6,4],[4],[4,7]][sector])});
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])d.addEventListener(evt,center);

 touchRoot.append(d);
  if(n64){
   const cross=text('div','','cm-n64-cross');cross.setAttribute('aria-label','Cruceta digital Nintendo 64');
   for(const [label,input] of [['▲',4],['◀',6],['▶',7],['▼',5]])cross.append(padButton(label,input));
   touchRoot.append(cross);
  }
 const sixFight=g.core==='snes'&&/street\s*fighter/i.test(g.title);
 const layout=psx?[['△',9],['□',1],['○',8],['×',0]]:arcade?[['1',0],['2',8],['3',1],['4',9],['5',10],['6',11]]:n64?[['B',1],['A',0]]:g.core==='segaMD'?[['X',10],['Y',9],['Z',11],['A',1],['B',0],['C',8]]:sixFight?[['Y',1],['X',9],['L',10],['B',0],['A',8],['R',11]]:(g.core==='snes'||g.core==='nds')?[['X',9],['Y',1],['A',8],['B',0]]:g.core==='neogeo'?[['B',8],['A',0],['D',9],['C',1]]:[['B',0],['A',8]];
 const actions=text('div','','cm-actions '+({2:'two',4:'four',6:'six'}[layout.length]));for(const [label,n] of layout)actions.append(padButton(label,n));if(n64)actions.classList.add('cm-n64-ab');if(g.core==='neogeo'){actions.classList.remove('four');actions.classList.add('cm-neo-actions');actions.replaceChildren(...[['A',0],['B',8],['C',1],['D',9]].map(([label,n])=>padButton(label,n)))}touchRoot.append(actions);
  if(n64){const c=text('div','','cm-n64-c');c.setAttribute('aria-label','Botones C Nintendo 64');for(const [label,n] of [['▲',23],['◀',21],['▶',20],['▼',22]])c.append(padButton(label,n));touchRoot.append(c)}
 if(n64||psx||(g.core==='snes'&&!sixFight)||g.core==='gba'||g.core==='nds')touchRoot.append(padButton('L',10,'cm-shoulder cm-left'),padButton('R',11,'cm-shoulder cm-right'));
 if(psx){
   touchRoot.querySelector('.cm-left').textContent='L1';touchRoot.querySelector('.cm-right').textContent='R1';
   touchRoot.append(padButton('L2',12,'cm-shoulder cm-psx-l2'),padButton('R2',13,'cm-shoulder cm-psx-r2'));
   for(const [label,axis,side,clickInput] of [['L',16,'left',14],['R',20,'right',15]]){
    const stick=text('div','','cm-psx-stick cm-psx-'+side);stick.setAttribute('aria-label','Palanca analógica '+label);stick.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#ffffff13" stroke="#ffffff80"/><g class="cm-psx-knob"><circle cx="50" cy="50" r="25" class="cm-stick-ball" fill="#ffffff50" stroke="#ffffffb0"/><text x="50" y="55" fill="white" text-anchor="middle" font-size="15">'+label+'</text></g></svg>';
    const knob=stick.querySelector('.cm-psx-knob'),center=()=>knob.removeAttribute('transform');
    bindPad(stick,e=>{const b=stick.getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/(b.width/2),y=(e.clientY-b.top-b.height/2)/(b.height/2),r=Math.hypot(x,y);if(r<=.12){center();return []}const t=20*Math.min(1,r/.72);knob.setAttribute('transform','translate('+(x/r*t)+' '+(y/r*t)+')');return analogInputs(x,y,axis)});
    for(const evt of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(evt,center);
    touchRoot.append(stick,padButton(label+'3',clickInput,'cm-psx-click cm-psx-click-'+side));
   }
  }
  const sys=text('div','','cm-system');sys.append(padButton(n64?'Z':g.core==='segaMD'?'MODE':(g.core==='neogeo'||arcade)?'COIN':'SELECT',n64?12:2,'cm-select'),padButton('START',3,'cm-start'));touchRoot.append(sys);applyPadPrefs()
}
function setCustomPad(enabled){releasePad();const f=screen.querySelector('iframe');const gm=manager();if(enabled&&(!gm||typeof gm.simulateInput!=='function'))return false;try{const doc=f?.contentDocument;if(!doc)return false;let css=doc.getElementById('cm-hide-native-pad');if(enabled&&!css){css=doc.createElement('style');css.id='cm-hide-native-pad';css.textContent='.ejs_virtualGamepad_parent{display:none!important}';doc.head.append(css)}else if(!enabled)css?.remove()}catch(_){return false}padActive=enabled;touchRoot.hidden=!enabled;nativeToggle.textContent=enabled?'Usar controles originales':'Usar controles CineMATE';return true}
nativeToggle.onclick=()=>{setCustomPad(!padActive);closePadMenu()};
function resetPad(){touchRoot.classList.remove('cm-playing');releasePad();stopEditing();editDrag=null;padActive=false;touchRoot.hidden=true;menuButton.hidden=true;closePadMenu()}
function prepareMobilePad(g){if(!mobilePad.matches)return;const native64=false;for(const n of [editButton,resetButton,directionLabel,nativeToggle,...Array.from(padSliders.values(),input=>input.parentElement)])n.hidden=native64;directionLabel.hidden=native64||['n64','psx','mame'].includes(g.core);menuButton.hidden=false;if(!native64){buildPad(g);nativeToggle.textContent='Usar controles CineMATE'}}
function activateMobilePad(){if(mobilePad.matches&&selected)setCustomPad(true)}
touchRoot.addEventListener('pointerdown',e=>{if(padActive&&!editingPad&&e.target.closest('.cm-pad-button,.cm-dpad,.cm-psx-stick'))touchRoot.classList.add('cm-playing')},true);


/* Desktop control settings: close the emulator dialog without unloading the ROM. */
let desktopControlCleanup=null,desktopControlEscape=null,keyboardCleanup=null;
function installDesktopControlExit(f){
 if(mobilePad.matches||desktopControlCleanup)return;
 const doc=f.contentDocument,win=f.contentWindow;if(!doc?.body||!win)return;
 const host=$('gamePlayer');let menu=null,observer=null,waiting=null,returnButton=null,escapeConsumed=false;
 const visible=el=>Boolean(el&&el.isConnected&&!el.hidden&&win.getComputedStyle(el).display!=='none'&&el.getClientRects().length);
 const currentMenu=()=>win.EJS_emulator?.frontend?.controlMenu||doc.querySelector('.ejs_control_body')?.closest('.ejs_popup_container');
 const capturePopup=()=>{const frontend=win.EJS_emulator?.frontend;const sub=frontend?.controlPopup?.parentElement?.parentElement;return sub&&menu?.contains(sub)?sub:menu?.querySelector('.ejs_popup_container')};
 function syncDialog(){host.classList.toggle('cm-config-open',visible(menu))}
 function closeSettings(cancelOnly=false){
  if(!visible(menu))return false;
  const sub=capturePopup();
  if(visible(sub)){sub.setAttribute('hidden','');if(cancelOnly)return true}
  const frontend=win.EJS_emulator?.frontend;
  const nativeLabel=typeof frontend?.localization==='function'?frontend.localization('Close'):'Cerrar';
  const close=[...menu.children].find(el=>el.classList.contains('ejs_button')&&[nativeLabel,'Close','Cerrar'].includes(el.textContent.trim()));
  if(close)close.click();
  if(visible(menu))menu.style.display='none';
  syncDialog();doc.activeElement?.blur?.();win.focus();showControls();return true;
 }
 function keydown(e){if(e.key!=='Escape'||!visible(menu))return;e.preventDefault();e.stopImmediatePropagation();escapeConsumed=true;if(!e.repeat)closeSettings(true)}
 function keyup(e){if(e.key==='Escape'&&escapeConsumed){escapeConsumed=false;e.preventDefault();e.stopImmediatePropagation()}}
 function attach(){
  const candidate=currentMenu();if(!candidate||candidate===menu)return;
  observer?.disconnect();menu=candidate;menu.classList.add('cm-retro-control-popup');
  returnButton=doc.createElement('button');returnButton.type='button';returnButton.className='cm-retro-return';returnButton.textContent='Volver a la partida';returnButton.title='Cerrar ajustes (Esc)';returnButton.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();closeSettings()});menu.append(returnButton);
  observer=new win.MutationObserver(syncDialog);observer.observe(menu,{attributes:true,attributeFilter:['style','hidden','class']});syncDialog();
 }
 const css=doc.createElement('style');css.textContent='.cm-retro-control-popup>.cm-retro-return{position:absolute;top:10px;right:14px;z-index:100000;min-height:36px;padding:7px 14px;background:#17353b;color:#fff;border:1px solid #7a969a;border-radius:999px;font:600 14px/1.2 system-ui,sans-serif;cursor:pointer;box-shadow:0 2px 10px #0008}.cm-retro-control-popup>.cm-retro-return:focus-visible{outline:2px solid #fff;outline-offset:3px}.cm-retro-control-popup>h4{padding-inline:165px;box-sizing:border-box}';doc.head.append(css);
 waiting=new win.MutationObserver(attach);waiting.observe(doc.body,{childList:true,subtree:true});
 win.addEventListener('keydown',keydown,true);win.addEventListener('keyup',keyup,true);desktopControlEscape=keydown;
 desktopControlCleanup=()=>{waiting.disconnect();observer?.disconnect();win.removeEventListener('keydown',keydown,true);win.removeEventListener('keyup',keyup,true);returnButton?.remove();css.remove();host.classList.remove('cm-config-open');desktopControlEscape=null;desktopControlCleanup=null};
 attach();
}
window.addEventListener('keydown',e=>desktopControlEscape?.(e),true);

function installN64Keyboard(f){
  if(mobilePad.matches||selected?.core!=='n64'||keyboardCleanup)return;
  const win=f.contentWindow,doc=f.contentDocument,gm=manager();if(!win||!doc||!gm)return;
  const mapping={KeyW:19,KeyS:18,KeyA:17,KeyD:16,ArrowUp:4,ArrowDown:5,ArrowLeft:6,ArrowRight:7,KeyK:0,KeyJ:1,KeyU:10,KeyO:11,KeyL:12,KeyT:23,KeyF:21,KeyH:20,KeyG:22,Enter:3};
  const pressed=new Map();
  function release(){for(const n of pressed.values())gm.simulateInput(0,n,0);pressed.clear()}
  function handle(e){const n=mapping[e.code];if(n===undefined)return;
   if(e.type==='keyup'&&pressed.has(e.code)){e.preventDefault();e.stopImmediatePropagation();pressed.delete(e.code);gm.simulateInput(0,n,0);return}
   if(e.type!=='keydown'||e.ctrlKey||e.altKey||e.metaKey||e.target?.closest?.('input,textarea,select,[contenteditable=true]'))return;
   const menu=win.EJS_emulator?.frontend?.controlMenu;
   if(menu?.isConnected&&menu.getClientRects().length&&win.getComputedStyle(menu).visibility!=='hidden'&&win.getComputedStyle(menu).display!=='none')return;
   e.preventDefault();e.stopImmediatePropagation();if(pressed.has(e.code))return;pressed.set(e.code,n);gm.simulateInput(0,n,n>=16&&n<=23?0x7fff:1)
  }
  for(const target of [window,win]){target.addEventListener('keydown',handle,true);target.addEventListener('keyup',handle,true);target.addEventListener('blur',release)}
  keyboardCleanup=()=>{release();for(const target of [window,win]){target.removeEventListener('keydown',handle,true);target.removeEventListener('keyup',handle,true);target.removeEventListener('blur',release)}keyboardCleanup=null}
 }
 function clean(){endSaveSession();keyboardCleanup?.();desktopControlCleanup?.();resetPad();loadId++;downloadController?.abort();downloadController=null;clearTimeout(loadTimer);if(biosBlobUrl){URL.revokeObjectURL(biosBlobUrl);biosBlobUrl=null}screen.replaceChildren();if(blobUrl){URL.revokeObjectURL(blobUrl);blobUrl=null}$('gameTouch').hidden=true;$('gameKeys').hidden=true}
let catalogScrollPosition=0;
async function play(g,{resume=true}={}){
 if(!selected){catalogScrollPosition=window.scrollY;window.CineMATEBack?.enter('game',()=>$('gameBack').click())}
 clean();const id=loadId;selected=g;document.documentElement.classList.add('cm-game-open');document.body.classList.add('cm-game-open');$('gamePlayer').classList.remove('cm-controls-hidden');$('gameTitle').textContent=g.title;$('gameCatalog').hidden=true;$('gamePlayer').hidden=false;window.scrollTo(0,0);message('Cargando juego…');prepareMobilePad(g);
 try{
  if(!Object.hasOwn(cores,g.core))throw Error('Consola no compatible.');
  let file=g.file;
  const controller=new AbortController();downloadController=controller;
  async function loadFile(url,title){
   if(downloads?.enabled){
    const saved=await downloads.read(url);if(id!==loadId)throw Error('Cancelado');
    if(saved)return saved;
   }
   if(id!==loadId)throw Error('Cancelado');
   
   const response=await fetch(url,{signal:controller.signal});if(!response.ok)throw Error('No se pudo cargar el juego.');
   const bytes=await response.blob();if(!bytes.size||/^(text\/html|application\/json)/i.test(bytes.type))throw Error('No se pudo cargar el juego.');
   if(id!==loadId)throw Error('Cancelado');
   if(downloads?.enabled)await downloads.put(url,bytes,title);
   return bytes;
  }
  if(!file){
   for(const url of g.urls||[]){try{file=await loadFile(url,g.title);break}catch(_){if(id!==loadId)return}}
  }
  if(id!==loadId)return;
  if(!file)throw Error('No se pudo cargar el juego.');
  blobUrl=URL.createObjectURL(file);
  const f=document.createElement('iframe');f.dataset.resume=resume?'1':'0';f.allow='autoplay; fullscreen; gamepad';f.title=g.title;f.allowFullscreen=true;
  const ext=({nes:'nes',snes:'sfc',segaMD:'md',neogeo:'zip',gba:'gba',nds:'nds',n64:'z64',mame:'zip',psx:'chd'})[g.core];
  const filename=g.file?.name||g.filename||g.title+'.'+ext;
  const config={core:cores[g.core],shader:'disabled',url:blobUrl,name:g.title,filename,gameId:Array.from(String(g.id)).reduce((h,c)=>(Math.imul(h,31)+c.charCodeAt(0))>>>0,17)||1};
  if(g.biosUrl){
   config.bios=new URL(g.biosUrl,location.href).href;
   if(downloads?.enabled){try{const bios=await loadFile(g.biosUrl,'Recursos de '+g.system);if(id!==loadId)return;biosBlobUrl=URL.createObjectURL(bios);config.bios=biosBlobUrl}catch(_){if(id!==loadId)return}}
  }
  if(id!==loadId)return;
  downloadController=null;message('Cargando juego…');
  const cfg=JSON.stringify(config).replace(/</g,'\\u003c');
  f.srcdoc='<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,#game{margin:0;width:100%;height:100%;background:#000;overflow:hidden}</style></head><body><div id="game"></div><script>const cfg='+cfg+';window.EJS_player="#game";window.EJS_core=cfg.core;window.EJS_gameName=cfg.name;window.EJS_gameID=cfg.gameId;window.EJS_pathtodata="https://cdn.emulatorjs.org/stable/data/";window.EJS_color="#27575d";window.EJS_language="es-ES";window.EJS_startOnLoaded=true;window.EJS_fixedSaveInterval=10000;window.EJS_defaultOptions={shader:cfg.shader};if(cfg.core==="n64"){window.EJS_controlScheme="n64";window.EJS_defaultControls={"0":{"0":{"value":"k","value2":"BUTTON_2"},"1":{"value":"j","value2":"BUTTON_4"},"3":{"value":"enter","value2":"START"},"4":{"value":"up arrow","value2":"DPAD_UP"},"5":{"value":"down arrow","value2":"DPAD_DOWN"},"6":{"value":"left arrow","value2":"DPAD_LEFT"},"7":{"value":"right arrow","value2":"DPAD_RIGHT"},"8":{"value":"","value2":"BUTTON_1"},"9":{"value":"","value2":"BUTTON_3"},"10":{"value":"u","value2":"LEFT_TOP_SHOULDER"},"11":{"value":"o","value2":"RIGHT_TOP_SHOULDER"},"12":{"value":"l","value2":"LEFT_BOTTOM_SHOULDER"},"13":{"value":"","value2":"RIGHT_BOTTOM_SHOULDER"},"16":{"value":"d","value2":"LEFT_STICK_X:+1"},"17":{"value":"a","value2":"LEFT_STICK_X:-1"},"18":{"value":"s","value2":"LEFT_STICK_Y:+1"},"19":{"value":"w","value2":"LEFT_STICK_Y:-1"},"20":{"value":"h","value2":"RIGHT_STICK_X:+1"},"21":{"value":"f","value2":"RIGHT_STICK_X:-1"},"22":{"value":"g","value2":"RIGHT_STICK_Y:+1"},"23":{"value":"t","value2":"RIGHT_STICK_Y:-1"}},"1":{},"2":{},"3":{}}}else if(!["mame2003","psx"].includes(cfg.core))window.EJS_defaultControls={"0":{"0":{"value":"j","value2":"BUTTON_2"},"1":{"value":"i","value2":"BUTTON_4"},"2":{"value":"shift","value2":"SELECT"},"3":{"value":"enter","value2":"START"},"4":{"value":"w","value2":"DPAD_UP"},"5":{"value":"s","value2":"DPAD_DOWN"},"6":{"value":"a","value2":"DPAD_LEFT"},"7":{"value":"d","value2":"DPAD_RIGHT"},"8":{"value":"k","value2":"BUTTON_1"},"9":{"value":"l","value2":"BUTTON_3"},"10":{"value":"u","value2":"LEFT_TOP_SHOULDER"},"11":{"value":"o","value2":"RIGHT_TOP_SHOULDER"},"12":{"value":"","value2":"LEFT_BOTTOM_SHOULDER"},"13":{"value":"","value2":"RIGHT_BOTTOM_SHOULDER"},"14":{"value":"","value2":"LEFT_STICK"},"15":{"value":"","value2":"RIGHT_STICK"},"16":{"value":"","value2":"LEFT_STICK_X:+1"},"17":{"value":"","value2":"LEFT_STICK_X:-1"},"18":{"value":"","value2":"LEFT_STICK_Y:+1"},"19":{"value":"","value2":"LEFT_STICK_Y:-1"},"20":{"value":"","value2":"RIGHT_STICK_X:+1"},"21":{"value":"","value2":"RIGHT_STICK_X:-1"},"22":{"value":"","value2":"RIGHT_STICK_Y:+1"},"23":{"value":"","value2":"RIGHT_STICK_Y:-1"},"24":{"value":"1"},"25":{"value":"2"},"26":{"value":"3"},"27":{"value":"add"},"28":{"value":"space"},"29":{"value":"subtract"}},"1":{},"2":{},"3":{}};if(!window.EJS_defaultControls)window.EJS_defaultControls={"0":{},"1":{},"2":{},"3":{}};const physical={0:"BUTTON_2",1:"BUTTON_4",2:"SELECT",3:"START",4:"DPAD_UP",5:"DPAD_DOWN",6:"DPAD_LEFT",7:"DPAD_RIGHT",8:"BUTTON_1",9:"BUTTON_3",10:"LEFT_TOP_SHOULDER",11:"RIGHT_TOP_SHOULDER",12:"LEFT_BOTTOM_SHOULDER",13:"RIGHT_BOTTOM_SHOULDER",14:"LEFT_STICK",15:"RIGHT_STICK",16:"LEFT_STICK_X:+1",17:"LEFT_STICK_X:-1",18:"LEFT_STICK_Y:+1",19:"LEFT_STICK_Y:-1",20:"RIGHT_STICK_X:+1",21:"RIGHT_STICK_X:-1",22:"RIGHT_STICK_Y:+1",23:"RIGHT_STICK_Y:-1"};for(let p=0;p<4;p++){const controls=window.EJS_defaultControls[p]||={};const map=cfg.core==="n64"?{0:"BUTTON_1",1:"BUTTON_3",3:"START",4:"DPAD_UP",5:"DPAD_DOWN",6:"DPAD_LEFT",7:"DPAD_RIGHT",10:"LEFT_TOP_SHOULDER",11:"RIGHT_TOP_SHOULDER",12:"LEFT_BOTTOM_SHOULDER",16:"LEFT_STICK_X:+1",17:"LEFT_STICK_X:-1",18:"LEFT_STICK_Y:+1",19:"LEFT_STICK_Y:-1",20:"RIGHT_STICK_X:+1",21:"RIGHT_STICK_X:-1",22:"RIGHT_STICK_Y:+1",23:"RIGHT_STICK_Y:-1"}:physical;for(const [index,value2] of Object.entries(map))controls[index]={...controls[index],value2}};if(cfg.bios)window.EJS_biosUrl=cfg.bios;const notify=(kind)=>parent.postMessage({cmGame:kind},location.origin==="null"?"*":location.origin);window.EJS_ready=()=>notify("ready");window.EJS_onGameStart=()=>{window.focus();notify("start");try{const emu=window.EJS_emulator;if(emu?.frontend?.changeSettingOption)emu.frontend.changeSettingOption("shader",cfg.shader);else if(emu?.enableShader)emu.enableShader(cfg.shader)}catch(e){console.warn("CineMATE Retro: filtro HQ no disponible",e)}};let lastActivity=0,lastPointer=null;function pointerActivity(e){if(e.pointerType&&e.pointerType!=="mouse"&&e.pointerType!=="pen")return;const point=e.clientX+":"+e.clientY;if(e.type==="pointermove"&&lastPointer===point)return;lastPointer=point;if(Date.now()-lastActivity>100){lastActivity=Date.now();notify("activity")}}for(const event of ["pointermove","pointerdown"])document.addEventListener(event,pointerActivity,{passive:true});(async()=>{try{const r=await fetch(cfg.url);if(!r.ok)throw Error("ROM");window.EJS_gameUrl=new File([await r.blob()],cfg.filename);const loader=document.createElement("script");loader.src=window.EJS_pathtodata+"loader.js";loader.onerror=()=>notify("error");document.body.append(loader)}catch(e){notify("error")}})();<\/script></body></html>';
  screen.append(f);loadTimer=setTimeout(()=>{if(id===loadId)message('El juego tarda en iniciar. Podés reiniciar o volver al catálogo.',true)},g.core==='psx'?180000:60000);showControls();
 }catch(e){if(id===loadId)message(e.message||String(e),true)}
}
window.addEventListener('message',e=>{const f=screen.querySelector('iframe');if(!f||e.source!==f.contentWindow)return;switch(e.data?.cmGame){case 'ready':message('');installDesktopControlExit(f);break;case 'start':clearTimeout(loadTimer);message('');installDesktopControlExit(f);activateMobilePad();installN64Keyboard(f);startSaveSession(f,selected,f.dataset.resume!=='0');if(selected?.core==='n64'&&!mobilePad.matches){f.focus();f.contentWindow?.focus()}break;case 'activity':if(!mobilePad.matches)showControls();break;case 'error':clearTimeout(loadTimer);message('No se pudo cargar el emulador. Volvé a intentar.',true);break}});
$('gameBack').onclick=()=>{window.CineMATEBack?.leave('game');if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});clearTimeout(hideTimer);clean();selected=null;document.documentElement.classList.remove('cm-game-open');document.body.classList.remove('cm-game-open');$('gamePlayer').classList.remove('cm-controls-hidden');$('gamePlayer').hidden=true;$('gameCatalog').hidden=false;message('');requestAnimationFrame(()=>window.scrollTo({top:catalogScrollPosition,behavior:'instant'}))};
$('gameRestart').onclick=()=>{if(selected)play(selected,{resume:false})};
$('gameFull').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('gamePlayer').requestFullscreen()}catch(e){message('El dispositivo no permite pantalla completa desde este navegador.',true)}};
let hideTimer,lastControlPointer=null;
function hideControls(){
 const player=$('gamePlayer');
 if(!selected||mobilePad.matches)return;
 const focused=document.activeElement;
 if(focused?.closest('.game-heading,.game-tools'))focused.blur();
 player.classList.add('cm-controls-hidden');
}
function showControls(){
 if(!selected||mobilePad.matches)return;
 const player=$('gamePlayer');player.classList.remove('cm-controls-hidden');
 clearTimeout(hideTimer);hideTimer=setTimeout(hideControls,6000);
}
function pointerControls(e){
 if(e.pointerType&&e.pointerType!=='mouse'&&e.pointerType!=='pen')return;
 const point=e.clientX+':'+e.clientY;
 if(e.type==='pointermove'&&lastControlPointer===point)return;
 lastControlPointer=point;showControls();
}
$('gamePlayer').addEventListener('pointermove',pointerControls,{passive:true});
$('gamePlayer').addEventListener('pointerdown',pointerControls,{passive:true});
$('gamePlayer').addEventListener('focusin',e=>{if(e.target.matches('button')&&e.target.matches(':focus-visible'))showControls()});
document.addEventListener('keydown',e=>{if(e.key==='Tab'&&selected&&!mobilePad.matches)showControls()},true);
document.addEventListener('fullscreenchange',()=>{
 lastControlPointer=null;
 if(document.fullscreenElement&&selected&&!mobilePad.matches){clearTimeout(hideTimer);hideControls()}
 else showControls();
});
$('gameSearch').addEventListener('input',()=>{listingLimit=listPageSize;render()});
const catalogStatus=document.createElement('p');
catalogStatus.className='muted';
catalogStatus.setAttribute('role','status');
$('gameSearch').after(catalogStatus);
const retry=document.createElement('button');
retry.type='button';retry.className='shelf-all';retry.textContent='Reintentar';retry.hidden=true;
catalogStatus.after(retry);
let loadingCatalog=false;
async function loadCatalog(){
 if(loadingCatalog)return;
 loadingCatalog=true;retry.hidden=true;catalogStatus.hidden=false;catalogStatus.textContent='Cargando…';
 try{
  const artReady=readGameArtManifest();
  async function readCatalog(path){
  const res=await fetch(path,{credentials:'same-origin',cache:retry.dataset.refresh==='1'?'reload':'default'});
  if(!res.ok)throw Error('HTTP '+res.status);
  const data=await res.json();
  if(!Array.isArray(data.games)||!data.games.length)throw Error('Respuesta inválida');
  return data;
}
let data;
try{data=await readCatalog('/api/retro')}
catch(error){console.warn('CineMATE: API de juegos no disponible',error);data=await readCatalog('/retro-catalog-backup.json')}
  await artReady;
  const seen=new Set(games.map(g=>g.id));
  let count=0;
  const romPath=/^\/(?:cinemate\/)?api\/retro\?rom=/;
  const romBase='/api/retro?rom=';
  for(const g of data.games){
   if(!g.id||typeof g.title!=='string'||!Object.hasOwn(cores,g.core)||typeof g.url!=='string'||!romPath.test(g.url))continue;
   g.url=g.url.replace(romPath,romBase);
   if(typeof g.biosUrl==='string')g.biosUrl=g.biosUrl.replace(romPath,romBase);
   count++;
   if(seen.has(g.id))continue;
   seen.add(g.id);const category=g.manualGenre||categoryOf(g);games.push({...g,category,searchText:normalize([titleOf(g),g.title,g.system,genreOf(g),category].join(' ')),urls:[g.url]});
  }
  render();
  catalogStatus.hidden=true;
 }catch(e){catalogStatus.hidden=false;catalogStatus.textContent='No se pudo cargar el catálogo.';retry.hidden=false}
 finally{loadingCatalog=false}
}
retry.onclick=()=>{retry.dataset.refresh='1';loadCatalog()};
render();
loadCatalog();
})();
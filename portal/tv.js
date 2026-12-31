'use strict';
(()=>{
const $=id=>document.getElementById(id),linearEngine=window.CineMATELinear,catalog=[...(linearEngine?.definitions||[]),...JSON.parse($('tvCatalog').textContent)],media=$('tvMedia'),screen=$('tvScreen'),cover=$('tvCover'),loading=$('tvLoading'),error=$('tvError'),normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),el=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
const params=new URLSearchParams(location.search);
const preview=window!==window.top&&params.get('cmPreview')==='1';
const sala=preview||params.get('cmSala')==='1'||/CineMATE-TV\//.test(navigator.userAgent);
if(sala){
 for(let i=catalog.length-1;i>=0;i--){
  const c=catalog[i];
  if(c.central||c.linear||c.driveLoop||c.id.startsWith('cm-')||/^cinemate\b/i.test(c.name))catalog.splice(i,1)
 }
}else{
// Keep the original position of CineMATE's own channels as the IPTV list grows.
const firstIPTV=catalog.findIndex(c=>c.id.startsWith('tv-')&&c.hls&&c.directorySource);
catalog.splice(Math.floor((firstIPTV<0?catalog.length:firstIPTV) / 2), 0, {id:'cm-central',name:'CineMATE Central',short:'CENTRAL',category:'Programación propia',country:'Argentina',logo:'/mate-transparent-hd.webp',central:true});
catalog.splice(catalog.findIndex(c=>c.id==='cm-central')+1,0,{id:'cm-music',name:'CineMATE Music',short:'MUSIC',category:'Música',country:'Argentina',logo:'/mate-transparent-hd.webp',central:true,music:true});
catalog.splice(catalog.findIndex(c=>c.id==='cm-music')+1,0,{id:'cm-kids',name:'CineMATE Kids',short:'KIDS',category:'Infantil',country:'Argentina',logo:'/mate-transparent-hd.webp',central:true,kids:true});
const themeChannels=[['classics','Classics','Cine clásico'],['retro','Retro','Cine de los 80 y 90'],['noir','Noir','Cine negro y policial'],['western','Western','Western'],['action','Action','Acción y aventuras'],['terror','Terror','Terror y misterio'],['comedy','Comedy','Comedia'],['argentino','Argentino','Cine argentino'],['series','Series','Series y ficciones']];
catalog.splice(catalog.findIndex(c=>c.id==='cm-kids')+1,0,...themeChannels.map(([theme,label,category])=>({id:'cm-'+theme,name:'CineMATE '+label,short:label.toUpperCase(),category,country:'Argentina',logo:'/mate-transparent-hd.webp',central:true,theme})));
}
let centralFrame=null,centralTitle='',centralNext='',centralNextTime='',selected=catalog[0],generation=0,hls=null,yt=null,playerTimer=null,linearTimer=null,started=false,playing=false,hlsLib=null,ytLib=null,live={},gelatinaTimer=null;
const read=(k,fallback)=>{try{return JSON.parse(localStorage.getItem(k))??fallback}catch(_){return fallback}},write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(_){}};
const numbers=new Map(catalog.map((c,i)=>[c,String(i+1).padStart(3,'0')]));
const adult=c=>c.adult===true||Number(c.minAge)>=18||/(?:\+18|18\+|\badultos?\b|\badult\b|\bxxx\b|\bpornografia\b)/.test(normal([c.category,c.rating,c.ageRating,c.name].join(' ')));
const country=$('tvCountry'),kind=$('tvKind'),allowAdult=$('tvAdult'),search=$('tvSearch');
const category=c=>adult(c)?'Solo adultos (+18)':c.category;
const permitted=c=>!adult(c)||allowAdult.checked;
function choices(input,values){
 const prior=input.value;
 input.length=1;
 for(const v of [...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es')))input.add(new Option(v,v));
 input.value=values.includes(prior)?prior:'';
}
function updateFilters(){
 const allowed=catalog.filter(permitted);
 choices(country,allowed.map(c=>c.country));
 choices(kind,allowed.filter(c=>!country.value||c.country===country.value).map(category));
}
allowAdult.parentElement.hidden=!catalog.some(adult);
updateFilters();
// Keep the native category selector for exact filters and reuse its change handler.
function installChannelTopics(){
 const pane=kind.closest('.tv-sidebar'),filters=kind.closest('.tv-filters');
 if(!pane||!filters)return;
 const themes=['Noticias','Cine','Deportes','Infantil','Anime','Series','Música','Documentales','Entretenimiento','Aire','Streaming','Radios','Cultura y educación','Religión','Institucional','TV general'];
 const aliases={'Cristiano':'Religión','Fórmula 1':'Deportes','Series animadas':'Series'};
 const genres=new WeakMap();
 function topics(c){
  if(genres.has(c))return genres.get(c);
  const name=normal(c.name),genre=aliases[c.category]||c.category,values=new Set();
  if(!adult(c)){
   if(themes.includes(genre)&&genre!=='TV general')values.add(genre);
   if(/\b(documentales|documentary|discovery channel|national geographic|nat geo|docubox)\b/.test(name)||/^history\b/.test(name))values.add('Documentales');
   if(/\b(deportes?|sports?|espn|futbol|formula 1)\b/.test(name))values.add('Deportes');
   if(/\b(anime)\b/.test(name))values.add('Anime');
   if(/\b(cine|peliculas|movies|cinema)\b/.test(name)||c.theme)values.add('Cine');
   if(/\b(series|novelas|telenovelas)\b/.test(name))values.add('Series');
   if(/\b(noticias|news|cnn|euronews)\b/.test(name))values.add('Noticias');
   if(/\b(kids|cartoon network|infantil)\b/.test(name))values.add('Infantil');
   if(/\b(musica|music|mtv)\b/.test(name))values.add('Música');
   if(!values.size)values.add('TV general')
  }
  genres.set(c,values);return values
 }
 pane.classList.add('cm-channel-browser');
 const strip=el('div','cm-themes'),bar=el('div','cm-theme-bar'),toggle=el('button','','Ver temáticas ›'),reset=el('button','','Todos los canales');
 toggle.type=reset.type='button';strip.id='channelTopics';strip.setAttribute('aria-label','Temáticas');
 toggle.setAttribute('aria-controls',strip.id);bar.append(reset,toggle);filters.after(strip,bar);
 function expand(on){
  pane.classList.toggle('cm-show-themes',on);
  toggle.setAttribute('aria-expanded',String(on));toggle.textContent=on?'Cerrar temáticas':'Ver temáticas ›'
 }
 function chooseTopic(value){
  channelTopic=value;kind.value='';expand(false);filterList();
  strip.querySelector('[aria-pressed=true]')?.scrollIntoView({inline:'nearest',block:'nearest'})
 }
 const buttons=themes.map((label,i)=>{
  const b=el('button');b.type='button';b.append(el('span','',label));
  b.style.backgroundPosition=(i%4*100/3)+'% '+Math.floor(i/4)*100/3+'%';
  b.onclick=()=>chooseTopic(channelTopic===label?'':label);strip.append(b);return b
 });
 reset.onclick=()=>{search.value=country.value='';updateFilters();chooseTopic('');strip.scrollLeft=0};
 toggle.onclick=()=>expand(!pane.classList.contains('cm-show-themes'));
 kind.addEventListener('change',()=>{channelTopic='';expand(false)});
 function refresh(){
  const available=new Set();
  for(const c of catalog)if(permitted(c)&&visibleChannel(c)&&(!country.value||country.value===c.country))for(const topic of topics(c))available.add(topic);
  if(!available.has(channelTopic))channelTopic='';
  buttons.forEach((b,i)=>{
   b.hidden=!available.has(themes[i]);
   b.setAttribute('aria-pressed',String(channelTopic===themes[i]))
  });
  strip.hidden=!available.size;
  reset.textContent=channelTopic||kind.value||country.value||search.value?'Ver todos los canales':'Todos los canales'
 }
 expand(false);
 channelFits=c=>!channelTopic||topics(c).has(channelTopic);
 refreshTopics=refresh
}
let channelTopic='',channelFits=()=>true,refreshTopics=()=>{};
if(!sala)installChannelTopics();

function matches(c,q=normal(search.value.trim())){
 return permitted(c)&&visibleChannel(c)&&channelFits(c)&&(!country.value||country.value===c.country)&&(!kind.value||kind.value===category(c))&&
 (!q||numbers.get(c).startsWith(q)||Number(q)===Number(numbers.get(c))||normal([c.name,c.short,category(c),c.country].join(' ')).includes(q));
}
const requested=new URLSearchParams(location.search).get('canal')||location.pathname.match(/^\/canal\/([a-z0-9-]+)\/?$/)?.[1];const startupPool=catalog.filter(c=>permitted(c)&&!c.directorySource&&!c.central&&!c.driveLoop);const startupChoices=startupPool.length?startupPool:catalog;selected=catalog.find(c=>permitted(c)&&c.id===requested)||startupChoices[Math.floor(Math.random()*startupChoices.length)];
const nativeMobile=/CineMATE-Mobile\//.test(navigator.userAgent);
/* Mobile TV: the page owns the touch layer even while an embedded source starts.
   No change to desktop TV, the provider's media, or the station remote. */
const phoneTV=!nativeMobile&&!/(?:;\s*wv\b|\bWebView\b|Version\/4\.0|Android TV|GoogleTV|SmartTV|CineMATE)/i.test(navigator.userAgent)&&/Android.*Mobile|iPhone|iPod/i.test(navigator.userAgent);
const standaloneTV=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const portraitGuide=()=>phoneTV&&!sala&&matchMedia('(orientation:portrait) and (max-width:850px)').matches;
let tvOrientation=false,orientationPending=false,orientationEpoch=0,requestingTV=false,preferWindow=false;
function releasePhoneTV(){
 if(!phoneTV)return;
 orientationEpoch++;
 if(tvOrientation||orientationPending)try{window.screen.orientation?.unlock?.()}catch(_){}
 tvOrientation=false;
}
function syncPhoneTV(on){
 if(!phoneTV)return;
 const active=on&&power;
 document.documentElement.classList.toggle('cm-web-tv-open',active);
 if(!active||portraitGuide()&&document.fullscreenElement!==theater||preferWindow&&document.fullscreenElement!==theater||(!standaloneTV&&document.fullscreenElement!==theater)){
  releasePhoneTV();return;
 }
 const orientation=window.screen.orientation;
 if(tvOrientation||orientationPending||!orientation?.lock)return;
 orientationPending=true;
 const epoch=orientationEpoch;
 Promise.resolve().then(()=>{if(epoch!==orientationEpoch)throw Error('inactive');return orientation.lock('landscape')}).then(()=>{
  if(epoch===orientationEpoch&&expanded&&power)tvOrientation=true;
  else try{orientation.unlock?.()}catch(_){}
 }).catch(()=>{}).finally(()=>{orientationPending=false});
}
async function enterPhoneTV(retry=false){
 if(!phoneTV||!power||requestingTV)return;
 if(!retry&&portraitGuide()&&document.fullscreenElement!==theater){syncPhoneTV(true);return}
 if(retry)preferWindow=false;
 if(!expanded)setExpanded(true);
 if(preferWindow)return;
 if(document.fullscreenElement===theater){syncPhoneTV(true);return}
 if(!document.fullscreenElement&&navigator.userActivation?.isActive&&document.fullscreenEnabled&&theater.requestFullscreen){
  requestingTV=true;
  try{await theater.requestFullscreen();if(!power||!expanded){if(document.fullscreenElement===theater)await document.exitFullscreen()}}
  catch(_){/* Rotation prompt stays available if the browser disallows fullscreen. */}
  finally{requestingTV=false}
 }
 syncPhoneTV(true);
}
function installTvGuard(){
 const topBar=el('div','cm-tv-topbar');
 const brand=el('a','cm-tv-wordmark');
 brand.href='/';brand.setAttribute('aria-label','CineMATE · Volver al inicio');
 const gold=el('b');gold.textContent='MATE';brand.append('Cine',gold);
 const title=el('span','cm-tv-top-title');
 title.id='cmTvTopTitle';
 topBar.append(brand,title);
 screen.append(topBar);
 // Check the mounted source again after a channel change or a provider fallback.
 const guardedFrame=frame=>{
  try{
   const url=new URL(frame.src,location.href);
   return /^(?:(?:www\.)?youtube(?:-nocookie)?\.com|(?:www\.)?ok\.ru)$/.test(url.hostname)||
    (url.origin===location.origin&&url.pathname==='/central.html'&&url.searchParams.get('host')==='tv');
  }catch(_){return false}
 };
 const style=el('style');style.id='cm-tv-page-guard-style';
 style.textContent='body.cm-tv #tvScreen{isolation:isolate}body.cm-tv #tvScreen>.cm-tv-page-guard{position:absolute;inset:0;z-index:3;background:linear-gradient(to bottom,rgba(8,19,24,.035),transparent 22%,transparent 76%,rgba(8,19,24,.09));touch-action:none;user-select:none;pointer-events:auto}body.cm-tv #tvScreen>.cm-tv-page-guard[hidden]{display:none!important}body.cm-tv #tvScreen.cm-tv-guard-active>.cm-app-tv-mask{display:none!important}body.cm-tv #tvScreen.cm-tv-guard-active #tvMedia iframe,body.cm-tv #tvScreen.cm-tv-guard-active #tvMedia video{pointer-events:none!important}';
 document.head.append(style);
 const guard=el('div','cm-tv-page-guard');guard.hidden=true;guard.setAttribute('aria-hidden','true');screen.append(guard);
 const sync=()=>{
  const frames=Array.from(media.querySelectorAll('iframe'));
  const protectedFeed=frames.some(guardedFrame);
  const available=power&&cover.hidden&&error.hidden;
  const active=available&&(protectedFeed||(!selected.driveLoop&&(selected.central||!!media.querySelector('video')||(nativeMobile&&frames.length>0))));
  screen.classList.toggle('cm-tv-guard-active',active);
  guard.hidden=!active;
  for(const frame of frames){
   if(active){
    if(!frame.hasAttribute('data-cm-tv-tab'))frame.dataset.cmTvTab=frame.getAttribute('tabindex')??'';
    frame.tabIndex=-1;
    if(document.activeElement===frame)frame.blur();
   }else if(frame.hasAttribute('data-cm-tv-tab')){
    if(frame.dataset.cmTvTab==='')frame.removeAttribute('tabindex');
    else frame.setAttribute('tabindex',frame.dataset.cmTvTab);
    delete frame.dataset.cmTvTab;
   }
  }
 };
 // Keep the video out of keyboard navigation even if the provider requests focus.
 window.addEventListener('blur',()=>setTimeout(()=>{
  const frame=document.activeElement;
  if(!document.hidden&&frame?.tagName==='IFRAME'&&media.contains(frame)){if(!guard.hidden)frame.blur();showRemote()}
 },0));
 if(phoneTV){
  const fixed=el('style');
  fixed.textContent='html.cm-web-tv-open,html.cm-web-tv-open body.cm-tv{overflow:hidden!important;overscroll-behavior:none;height:100%}html.cm-web-tv-open body.cm-tv #tvTheater.tv-expanded{position:fixed!important;inset:0!important;margin:0!important;width:100%!important;height:100dvh!important;max-height:none!important;grid-template: minmax(0,1fr) / minmax(0,1fr)}html.cm-web-tv-open #tvScreen{min-width:0;min-height:0}html.cm-web-tv-open #tvTheater .tv-sidebar.tv-mobile-grid.is-open{overscroll-behavior:contain;position:absolute!important;inset:8px 8px auto auto!important;margin:0!important;transform:none!important;max-height:calc(100% - 16px)!important;height:calc(100% - 16px)!important;grid-area:1/1!important}';
  document.head.append(fixed);
  const rotate=el('section','cm-tv-rotate');rotate.setAttribute('aria-label','Orientación de TV en vivo');
  const rotateTitle=el('strong','','TV en vivo');const rotateCopy=el('p','','Girá el celular para ver la televisión en horizontal.');
  const rotateButton=el('button','','Ver en horizontal');rotateButton.type='button';rotateButton.addEventListener('click',()=>void enterPhoneTV(true));
  const rotateBack=el('a','','Volver al inicio');rotateBack.href='/';if(!sala){
   const pick=el('button','','Canales');pick.type='button';pick.onclick=e=>{e.stopPropagation();$('tvMobileChannels')?.click()};
   rotate.append(pick,rotateButton,rotateBack)
  }else rotate.append(rotateTitle,rotateCopy,rotateButton,rotateBack);theater.append(rotate);
  const rotateStyle=el('style');rotateStyle.textContent='.cm-tv-rotate{display:none} @media(orientation:portrait){html.cm-web-tv-open .cm-tv-rotate{position:absolute;inset:0;z-index:1000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;box-sizing:border-box;background:#101114;color:#fff;text-align:center;font:600 16px/1.4 system-ui} .cm-tv-rotate strong{font:700 25px Georgia,serif;color:#e2c18a}.cm-tv-rotate p{max-width:300px;margin:0}.cm-tv-rotate button,.cm-tv-rotate a{padding:10px 18px;border:1px solid #b89a61;border-radius:9px;background:#1c2930;color:#fff;text-decoration:none;font:600 15px system-ui}.cm-tv-rotate a{background:transparent;border-color:#555}}';document.head.append(rotateStyle);
  for(const target of [guard,$('tvReveal')])target.addEventListener('pointerup',()=>{if(expanded&&!fallbackHistory)void enterPhoneTV()});
 }
 const wake=e=>{e.preventDefault();e.stopPropagation();if(e.pointerId!=null)try{guard.setPointerCapture(e.pointerId)}catch(_){}showRemote()};
 guard.addEventListener('pointerdown',wake);
 $('tvReveal').addEventListener('pointerdown',e=>{if(!guard.hidden){if(phoneTV&&expanded&&!fallbackHistory)void enterPhoneTV();wake(e)}});
 guard.addEventListener('click',e=>{e.preventDefault();e.stopPropagation()});
 guard.addEventListener('contextmenu',e=>e.preventDefault());
 guard.addEventListener('dblclick',e=>{e.preventDefault();e.stopPropagation()});

 const observer=new MutationObserver(sync);observer.observe(media,{childList:true,subtree:true,attributes:true,attributeFilter:['src']});for(const node of [cover,error])observer.observe(node,{attributes:true,attributeFilter:['hidden']});sync();
}

let power=!nativeMobile, muted=false, audioTouched=false,audioBlocked=false,volume=Math.max(0,Math.min(100,Number(read('cm-tv-volume',75))||0));
function soundIsOff(){return muted||audioBlocked||!volume}
function syncControls(){const p=$('tvPower'),s=$('tvSound');p.setAttribute('aria-pressed',String(power));p.setAttribute('aria-label',power?'Apagar televisión':'Encender televisión');p.title=p.getAttribute('aria-label');s.setAttribute('aria-pressed',String(!soundIsOff()));s.setAttribute('aria-label',soundIsOff()?'Activar sonido':'Silenciar');s.title=s.getAttribute('aria-label');$('tvChannelName').textContent=selected.name;$('tvChannelName').title=selected.name;const badge=$('centralLive');if(badge)badge.hidden=!(power&&playing);}
function applyAudio(){if(selected.okVideo){const frame=media.querySelector('iframe[data-ok-channel]');if(frame){const off=soundIsOff()?'1':'0';if(frame.dataset.muted!==off){frame.dataset.muted=off;frame.src=okChannelURL(selected,off)}}}if(centralFrame)centralCommand('audio',{muted:soundIsOff()});try{if(yt){yt.setVolume(volume);if(soundIsOff())yt.mute();else yt.unMute()}}catch(_){}for(const v of media.querySelectorAll('video')){v.volume=volume/100;v.muted=soundIsOff()}syncControls()}
function setSound(on){audioTouched=true;audioBlocked=false;muted=!on;if(on&&volume===0){volume=75;write('cm-tv-volume',volume)}applyAudio();if(on&&power){try{yt?.playVideo()}catch(_){}for(const v of media.querySelectorAll('video'))v.play().catch(()=>{})}}
// Spread background checks across active TVs, including after resume.
const tvPollDelay=ms=>ms+Math.floor(Math.random()*15000);
let visibility={},visibilityLoading=false,visibilityAt=0,metadataAt=0;
const protectedChannel=c=>c.central||c.id==='magic-kids'||c.id==='hiox-gelatina'||c.linear||c.hls||c.okVideo||c.driveLoop;
const visibleChannel=c=>protectedChannel(c)||visibility[c.id]?.hidden!==true;
async function refreshVisibility(){if(document.hidden||visibilityLoading||(sala&&(!power||Date.now()-visibilityAt<60000)))return;visibilityLoading=true;try{const r=await fetch('/tv-supervisor.json',{cache:'no-cache',signal:AbortSignal.timeout(7000)});if(!r.ok)return;const d=await r.json();if(!d.channels||typeof d.channels!=='object')return;visibilityAt=Date.now();const next={...visibility};for(const c of catalog){const v=d.channels[c.id]?.visibility;if(!protectedChannel(c)&&v&&typeof v.hidden==='boolean')next[c.id]=v}if(JSON.stringify(next)!==JSON.stringify(visibility)){visibility=next;render()}}catch{}finally{visibilityLoading=false}}
function stepChannel(delta){const i=catalog.indexOf(selected);for(let n=1;n<=catalog.length;n++){const c=catalog[(i+delta*n+catalog.length*2)%catalog.length];if(matches(c)){select(c,true);return}}}
const clockFormat=new Intl.DateTimeFormat('es-AR',{timeZone:'America/Argentina/Buenos_Aires',hour:'2-digit',minute:'2-digit'});
function updateClock(){const node=$('tvClock'),value=clockFormat.format(new Date())+' hs';if(node.textContent!==value)node.textContent=value;}
updateClock();setInterval(updateClock,15000);
function filterButtons(target,values,active,change){target.replaceChildren();for(const value of values){const b=el('button','tv-filter',value);b.type='button';b.setAttribute('aria-pressed',String(value===active));b.onclick=()=>change(value);target.append(b)}}
function render(){if(preview)return;refreshTopics();const list=$('tvChannels');list.replaceChildren();const q=normal($('tvSearch').value.trim());let count=0;for(const c of catalog){if(!matches(c,q))continue;count++;const row=el('div','tv-channel'+(c===selected?' active':'')),tune=el('button','tv-tune'),mark=el('span','tv-channel-icon',c.short),info=el('span','tv-channel-text');if(c.central)mark.classList.add('central-logo');tune.type='button';tune.setAttribute('aria-pressed',String(c===selected));if(c.logo){const img=el('img','tv-logo-image');img.alt='';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';mark.append(img);img.addEventListener('load',()=>{mark.classList.add('has-logo');for(const n of [...mark.childNodes])if(n!==img)n.remove();if(c.central)mark.append(el('span','cm-channel-brand-name',c.name))},{once:true});img.addEventListener('error',()=>{img.remove();mark.classList.remove('has-logo')},{once:true});img.src=c.logo}info.append(el('span','tv-channel-name',c.name),el('span','tv-channel-info',c.country+' · '+c.category));tune.append(el('span','tv-number',numbers.get(c)));if(c.logo)tune.append(mark);tune.append(info);tune.onclick=()=>select(c,true);row.append(tune);list.append(row)}$('tvEmpty').hidden=count>0}
function placeCentralControls(){
 const guide=$('centralGuideToggle'), expandButton=$('tvFullscreen');
 const target=document.querySelector('.tv-remote');
 if(guide.parentElement!==target)target.append(guide,expandButton);
}
function updateFriendsGraphics(){const branded=Boolean(selected.driveLoop);const active=branded&&power&&playing&&Boolean(centralTitle);const bug=$('friendsChannelBug'),watch=$('friendsNowPlaying');if(!bug||!watch)return;bug.hidden=!active;watch.hidden=!active;if(active){const img=bug.querySelector('img'),logo=selected.logo||'/'+selected.id+'-logo.svg';if(img&&img.getAttribute('src')!==logo)img.src=logo;if(img)img.alt=selected.name;$('friendsWatchTitle').textContent=centralTitle;}}
function updateBar(){placeCentralControls();syncControls();updateFriendsGraphics();$('tvTitle').textContent=selected.name;const topTitle=$('cmTvTopTitle');if(topTitle)topTitle.textContent=selected.name;$('tvMeta').textContent=[selected.country,selected.category,playing?'En reproducción':''].filter(Boolean).join(' · ');$('tvCoverTitle').textContent=selected.name;document.body.classList.toggle('central-selected',Boolean(selected.central));$('centralGuideToggle').hidden=!selected.central;if(!selected.central)$('centralGuide').hidden=true;if((selected.central||selected.driveLoop)&&centralTitle)$('tvMeta').textContent='Estás viendo: '+centralTitle;const bar=$('cmNowNext');if(bar){bar.hidden=!selected.central;$('cmNowTitle').textContent=centralTitle||'Sintonizando…';$('cmNextTitle').textContent=centralNext||'Consultando programación…';$('cmNextTime').textContent=centralNextTime?' · '+centralNextTime:'';if(!selected.central)$('cmDailyButton').setAttribute('aria-expanded','false')}}
let metadataLoading=false;
async function loadMetadata(force=false){if(document.hidden||metadataLoading||(sala&&(!power||(!force&&Date.now()-metadataAt<300000))))return;metadataLoading=true;try{const r=await fetch('/tv-live.json',{cache:'no-cache',signal:AbortSignal.timeout(6000)});if(r.ok){const l=await r.json();if(l?.channels&&typeof l.channels==='object'){live=l.channels;metadataAt=Date.now()}}}catch(_){}finally{metadataLoading=false}}
loadMetadata();setInterval(loadMetadata,sala?tvPollDelay(600000):300000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){updateClock();void loadMetadata();void refreshVisibility()}});
function clear(){if(tntDispose){tntDispose();tntDispose=null}centralFrame=null;centralTitle='';centralNext='';centralNextTime='';clearTimeout(gelatinaTimer);clearTimeout(linearTimer);clearTimeout(playerTimer);if(hls){try{hls.destroy()}catch(_){}hls=null}if(yt){try{yt.destroy()}catch(_){}yt=null}for(const v of media.querySelectorAll('video')){v.pause();v.removeAttribute('src');v.load()}media.replaceChildren();playing=false}
function shareChannel(c){if(preview||!c?.id)return;const u=new URL('/canal/'+encodeURIComponent(c.id),location.origin);u.searchParams.set('v','1');if(sala)u.searchParams.set('cmSala','1');history.replaceState(history.state,'',u)}
function select(c,play){$('centralGuide').hidden=true;centralTitle='';centralNext='';centralNextTime='';selected=c;write('cm-tv-channel',c.id);shareChannel(c);updateBar();render();if(play)start();else{generation++;clear();cover.hidden=false;loading.hidden=true;error.hidden=true}}
function script(url,ready,timeout=10000){return new Promise((resolve,reject)=>{if(ready())return resolve();const s=el('script');s.src=url;s.async=true;let timer=setTimeout(()=>{s.remove();reject(Error('Tiempo de carga'))},timeout);s.onload=()=>{clearTimeout(timer);resolve()};s.onerror=()=>{clearTimeout(timer);s.remove();reject(Error('No se pudo cargar el reproductor'))};document.head.append(s)})}
function getHls(timeout=10000){if(!hlsLib)hlsLib=script('https://cdn.jsdelivr.net/npm/hls.js@1.6.15/dist/hls.min.js',()=>!!window.Hls,timeout).then(()=>{if(!window.Hls)throw Error('HLS no disponible');return window.Hls}).catch(e=>{hlsLib=null;throw e});return hlsLib}
function getYT(){if(window.YT?.Player)return Promise.resolve(window.YT);if(!ytLib)ytLib=new Promise((resolve,reject)=>{let timer=setTimeout(()=>{ytLib=null;reject(Error('YouTube no disponible'))},10000);window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);resolve(window.YT)};const s=el('script');s.src='https://www.youtube.com/iframe_api';s.async=true;s.onerror=()=>{clearTimeout(timer);s.remove();ytLib=null;reject(Error('YouTube no disponible'))};document.head.append(s)});return ytLib}
function previewState(state){
 if(preview)window.parent.postMessage({channel:selected.id,state},location.origin)
}
function success(token,active=true){if(token!==generation)return;if(active)previewState('playing');clearTimeout(playerTimer);loading.hidden=true;cover.hidden=true;error.hidden=true;playing=active;updateBar();showRemote()}
function fail(token,c,detail=''){if(token!==generation)return;previewState('unavailable');generation++;clear();loading.hidden=true;cover.hidden=true;error.hidden=false;$('tvErrorText').textContent=c.id==='hiox-gelatina'?(detail||'Buscando la próxima transmisión en vivo de Gelatina…'):'El canal no está disponible en este momento.'+(c.id==='magic-kids'&&detail?' ('+detail+')':'');updateBar();if(c.id==='hiox-gelatina'){const next=generation;gelatinaTimer=setTimeout(()=>{if(power&&selected.id===c.id&&next===generation)start()},90000)};if(c.id!=='magic-kids'&&!c.linear&&!c.hls&&!c.okVideo&&!c.driveLoop)void superviseFailure(c,generation,detail)}

// Failure-only enhancement: no request, timer or source change while playback succeeds.
const supervisorTried=new Map();
async function superviseFailure(c,failedGeneration,detail){
 const current=()=>power&&generation===failedGeneration&&selected.id===c.id&&!error.hidden;
 if(!current())return;
 const blocked=/no permite insertar|solo.*youtube|reproducci[oó]n integrada/i.test(detail);
 let message=blocked?c.name+': esta emisión no permite reproducción en CineMATE.':c.name+': señal temporalmente no disponible.';
 const text=$('tvErrorText');
 text.textContent=message+' Buscaremos una nueva emisión.';
 // Preserve Gelatina's existing retry; add retries only for other failed external YouTube channels.
 if(c.id!=='hiox-gelatina')gelatinaTimer=setTimeout(()=>{if(current())start()},120000);
 try{
  const r=await fetch('/api/tv-supervisor?id='+encodeURIComponent(c.id),{signal:AbortSignal.timeout(10000)});
  if(!r.ok||!current())return;
  const x=await r.json();if(!current())return;
  const age=Date.now()-Date.parse(x.checkedAt||'');
  if(!(age>=0&&age<45*60000))return;
  if(x.status==='upcoming'&&Date.parse(x.nextAt)>Date.now()){
   const when=new Intl.DateTimeFormat('es-AR',{timeZone:'America/Argentina/Buenos_Aires',weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}).format(new Date(x.nextAt));
   text.textContent=c.name+' · Próxima emisión anunciada: '+when+' (hora argentina). CineMATE volverá a comprobar la señal.';return;
  }
  if(blocked||x.status==='embedding_disabled'){text.textContent=c.name+': esta emisión no permite reproducción integrada. Buscaremos la próxima señal disponible.';return}
  if(x.status==='ended'||x.status==='offline')text.textContent=c.name+': la emisión consultada terminó o está fuera del aire. No hay un próximo horario confirmado. Volveremos a comprobar la señal.';
  else if(x.status==='live_metadata')text.textContent=c.name+': se detectó una transmisión, pero no se pudo reproducir. Volveremos a intentarlo.';
  else text.textContent=c.name+': no pudimos confirmar una señal disponible. No hay un próximo horario confirmado. Volveremos a comprobarla.';
  const last=supervisorTried.get(c.id);
  if(x.status==='live_metadata'&&age<15*60000&&c.channel&&x.channelId===c.channel&&/^[A-Za-z0-9_-]{11}$/.test(x.video||'')&&x.video!==c.video&&x.video!==live[c.id]?.video&&(!last||last.video!==x.video||Date.now()-last.at>300000)){
   supervisorTried.set(c.id,{video:x.video,at:Date.now()});error.hidden=true;loading.hidden=false;youtube({...c,video:x.video},++generation);
  }
 }catch(_){}
}
function timeLimit(token,c,fallback){clearTimeout(playerTimer);playerTimer=setTimeout(()=>{if(token!==generation)return;fallback?fallback():fail(token,c)},20000)}
async function gelatina(c,token){
 let data=null;
 try{const r=await fetch('/api/tv-current?id=hiox-gelatina',{signal:AbortSignal.timeout(10000)});if(r.ok)data=await r.json()}catch(_){}
 if(token!==generation)return;
 if(data?.status==='embedding_disabled'){fail(token,c,'Gelatina no permite insertar esta emisión. Se buscará la próxima.');return}
 if(data?.status==='offline'){fail(token,c,'Gelatina está fuera del aire. Se buscará la próxima emisión.');return}
 if(data?.status==='live'&&/^[A-Za-z0-9_-]{11}$/.test(data.video||'')){youtube({...c,video:data.video},token);return}
 await loadMetadata(true);if(token!==generation)return;
 youtube(c,token);
}
async function youtube(c,token,useDirect=true){
 if(token!==generation)return;clear();loading.hidden=false;if(!c.channel&&!c.video){fail(token,c);return}
 const entry=live[c.id],age=Date.now()-Date.parse(entry?.checkedAt||''),video=/^[A-Za-z0-9_-]{11}$/.test(c.video||'')?c.video:(useDirect&&age>=0&&age<90*60*1000&&/^[A-Za-z0-9_-]{11}$/.test(entry?.video||'')?entry.video:'');
 let failed=false;const retry=(reason='')=>{if(token!==generation||failed)return;failed=true;if(video&&!c.video&&c.channel)youtube(c,++generation,false);else fail(token,c,reason)};
 const iframe=el('iframe'),src=new URL(video?'https://www.youtube.com/embed/'+video:'https://www.youtube.com/embed/live_stream');
 if(!video)src.searchParams.set('channel',c.channel);for(const [k,v] of Object.entries({autoplay:'1',playsinline:'1',fs:'0',enablejsapi:'1',origin:location.origin,mute:soundIsOff()?'1':'0',controls:'0',disablekb:'1'}))src.searchParams.set(k,v);
 iframe.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-presentation');iframe.src=src.href;iframe.title=c.name+' en vivo';iframe.allow='autoplay; encrypted-media; picture-in-picture';iframe.allowFullscreen=false;iframe.referrerPolicy='strict-origin-when-cross-origin';media.append(iframe);timeLimit(token,c,retry);
 try{const YT=await getYT();if(token!==generation)return;yt=new YT.Player(iframe,{events:{
 onReady:e=>{if(token!==generation)return;yt=e.target;applyAudio();loading.hidden=true;try{e.target.playVideo()}catch(_){}},
 onAutoplayBlocked:()=>{if(token!==generation)return;loading.hidden=true;if(!soundIsOff()){audioBlocked=true;applyAudio();try{yt?.playVideo()}catch(_){}return}clearTimeout(playerTimer)},
 onStateChange:e=>{if(token!==generation)return;if(e.data===YT.PlayerState.PLAYING)success(token,true);else if(e.data===YT.PlayerState.PAUSED){if(power&&playing){try{const edge=e.target.getDuration();if(Number.isFinite(edge)&&edge>0)e.target.seekTo(edge,true);e.target.playVideo()}catch(_){}}else{playing=false;updateBar()}}else if(e.data===YT.PlayerState.ENDED)retry()},
 onError:e=>{if(c.id==='hiox-gelatina'&&[101,150].includes(e.data)){fail(token,c,'YouTube no permite insertar esta emisión. Se buscará la próxima.');return}retry([101,150].includes(e.data)?'YouTube no permite insertar esta emisión.':'')}
 }})}catch(_){retry()}
}
function maintainLinearVideo(v,token,slot=null){if(!nativeMobile)return;const active=()=>token===generation&&power&&media.contains(v);const resync=()=>{if(!active()||!playing)return;try{if(slot){const target=Math.max(0,(Date.now()-slot.start)/1000);if(Math.abs(v.currentTime-target)>3&&(!Number.isFinite(v.duration)||target<v.duration))v.currentTime=target}else if(v.seekable.length){const edge=v.seekable.end(v.seekable.length-1);if(edge-v.currentTime>15)v.currentTime=Math.max(v.seekable.start(v.seekable.length-1),edge-3)}if(v.playbackRate!==1)v.playbackRate=1;if(v.paused&&!v.ended)v.play().catch(()=>{})}catch(_){}};for(const event of ['pause','seeked','ratechange'])v.addEventListener(event,resync);document.addEventListener('visibilitychange',()=>{if(!document.hidden)resync()},{signal:(()=>{const ac=new AbortController();const observer=new MutationObserver(()=>{if(!media.contains(v)){ac.abort();observer.disconnect()}});observer.observe(media,{childList:true});return ac.signal})()})}
function tntAudioPackets(data){
 const a=data instanceof Uint8Array?data:new Uint8Array(data),out=new Uint8Array(a.length);let pid=-1,w=0,pts=null;
 for(let i=0;i+188<=a.length;i+=188){
  if(a[i]!==71) return null;
  const id=((a[i+1]&31)<<8)|a[i+2],ctrl=a[i+3];
  if(!(ctrl&16))continue;
  let j=i+4+((ctrl&32)?1+a[i+4]:0);
  if(j>=i+188)continue;
  if(a[i+1]&64){
   if(j+14>i+188||a[j]||a[j+1]||a[j+2]!==1||(a[j+3]&224)!==192)continue;
   if(pid<0)pid=id;
   if(pid!==id)continue;
   if(pts===null&&(a[j+7]&128))pts=(a[j+9]&14)*536870912+a[j+10]*4194304+(a[j+11]&254)*16384+a[j+12]*128+(a[j+13]>>1);
   j+=9+a[j+8];
  }
  if(id===pid&&j<i+188){out.set(a.subarray(j,i+188),w);w+=i+188-j}
 }
 return pts===null?null:{pts,pid,bytes:out.slice(0,w)}
}
// TNT lleva MPEG Layer II en el TS. En Chrome móvil sincronizamos el PCM con el reloj del video.
let tntDispose=null,tntLibrary=null;
function tntDecoder(){
 if(!tntLibrary)tntLibrary=new Promise((resolve,reject)=>{
  const s=el('script');
  s.src='https://cdn.jsdelivr.net/npm/mpg123-decoder@1.0.3/dist/mpg123-decoder.min.js';
  s.crossOrigin='anonymous';
  s.integrity='sha384-aQpkjUAn6ujDRSPr6OEnQSdUFdWPOeoMYIgweD7351f5ZBGOo4E6atnIS4Mid0+f';
  const timer=setTimeout(()=>{s.remove();reject(Error('Tiempo de audio'))},15000);
  s.onload=()=>{clearTimeout(timer);resolve(window['mpg123-decoder']?.MPEGDecoder)};
  s.onerror=()=>{clearTimeout(timer);reject(Error('Audio no disponible'))};
  document.head.append(s)
 }).catch(()=>{tntLibrary=null;return null});
 return tntLibrary
}
function tntSound(v,signal,web=false){
 const continuousAudio=web||(sala&&!preview)||/CineMATE-TV\/|Android TV|GoogleTV|SmartTV/i.test(navigator.userAgent);
 let nextTime=null;
 const ctx=new AudioContext(),gain=ctx.createGain(),queue=[],nodes=new Set();
 let decoder,original,base=null,origin=null,active=false,rate=1;
 gain.connect(ctx.destination);
 const resume=event=>{
  // El botón alterna el sonido al hacer clic. Evitar activarlo dos veces en un toque.
  if(web&&event&&event.type!=='click'&&event.target?.closest?.('#tvSound'))return;
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
 };
 for(const event of ['pointerdown','touchend','keydown','click'])document.addEventListener(event,resume,{signal,capture:true});
 if(web&&ctx.state==='suspended'&&!muted&&volume){
  // Si Chrome exige un gesto, mantener el botón de sonido en el estado correcto.
  audioBlocked=true;applyAudio();
  ctx.addEventListener('statechange',()=>{
   if(ctx.state==='running'&&audioBlocked&&!signal.aborted&&!muted){
    audioBlocked=false;applyAudio()
   }
  },{signal})
 }
 resume();
 function reset(){
  for(const n of nodes){n.stop();n.disconnect()}
  nodes.clear();origin=null;nextTime=null;
  for(const part of queue)part.sent=false
 }
 function sync(){
  gain.gain.value=v.muted?0:v.volume;
  if(!active||v.paused||base===null||ctx.state!=='running'||v.playbackRate<=0)return;
  // Esperar el gesto de reproducción sin perder los fragmentos ya descargados.
  if(!web&&!original&&queue.length){
   try{
    const silent=ctx.createGain();silent.gain.value=0;
    original=ctx.createMediaElementSource(v);original.connect(silent);silent.connect(ctx.destination)
   }catch(_){return}
  }
  const now=v.currentTime,clock=ctx.currentTime;
  if(rate!==v.playbackRate||origin===null||Math.abs((clock-origin)*rate-now)>.12){
   reset();rate=v.playbackRate;origin=clock-now/rate
  }
  for(const part of queue){
   if(part.sent)continue;
   let start=part.pts-base;
   const wrap=8589934592/90000;
   start+=Math.round((now-start)/wrap)*wrap;
   if(start>now+.5||start+part.buffer.duration<=now)continue;
   const node=ctx.createBufferSource();
   node.buffer=part.buffer;node.playbackRate.value=rate;node.connect(gain);
   node.onended=()=>{nodes.delete(node);node.disconnect()};
   if(continuousAudio){
    // Las marcas MPEG pueden variar unos milisegundos entre fragmentos contiguos.
    // Encadenar por muestras y volver al reloj del video ante discontinuidades.
    const target=origin+start/rate;
    const contiguous=nextTime!==null&&Math.abs(target-nextTime)*rate<=.04;
    const at=contiguous?nextTime:target;
    const when=Math.max(clock,at,nextTime??clock);
    const offset=(when-at)*rate;
    if(offset>=part.buffer.duration){node.disconnect();part.sent=true;continue}
    node.start(when,offset);
    nextTime=at+part.buffer.duration/rate
   }else node.start(Math.max(clock,origin+start/rate),Math.max(0,now-start));
   nodes.add(node);part.sent=true
  }
 }
 for(const ev of ['pause','waiting','seeking','ended'])v.addEventListener(ev,()=>{active=false;reset()},{signal});
 v.addEventListener('playing',()=>{active=true;sync()},{signal});
 v.addEventListener('volumechange',sync,{signal});
 const timer=setInterval(sync,80);
 signal.addEventListener('abort',()=>{clearInterval(timer);reset();queue.length=0;decoder?.free();ctx.close().catch(()=>{})},{once:true});
 const ready=tntDecoder().then(async Decoder=>{
  if(!Decoder||signal.aborted)return;
  const d=new Decoder();await d.ready;
  if(signal.aborted)d.free();else decoder=d
 }).catch(()=>{});
 const packets=new WeakMap();
 const attach=(h,H)=>{
  h.on(H.Events.INIT_PTS_FOUND,(_,e)=>{if(e.id==='main'||!e.id)base=e.initPTS/e.timescale});
  h.on(H.Events.FRAG_LOADED,async(_,e)=>{
   if(e.frag.type!=='main'||signal.aborted)return;
   const a=web?packets.get(e.frag):tntAudioPackets(e.payload);if(!a)return;
   await ready;if(!decoder||signal.aborted||queue.some(p=>p.pts===a.pts/90000))return;
   try{
    const r=decoder.decode(a.bytes);if(!r.samplesDecoded)return;
    const buffer=ctx.createBuffer(r.channelData.length,r.samplesDecoded,r.sampleRate);
    r.channelData.forEach((samples,i)=>buffer.copyToChannel(samples,i));
    queue.push({pts:a.pts/90000,buffer});if(queue.length>7)queue.shift();
    sync()
   }catch(_){}
  })
 }
 // En la web, retirar solo los paquetes MP2 que decodificamos. El navegador
 // recibe los paquetes de video originales y no intenta abrir MP2 como MP3.
 if(web)attach.loader=H=>class extends H.DefaultConfig.loader{
  load(context,config,callbacks){
   super.load(context,config,{...callbacks,onSuccess:(response,stats,request,...rest)=>{
    const frag=request.frag;
    if(frag?.type==='main'&&decoder&&!signal.aborted){
     const data=response.data instanceof Uint8Array?response.data:new Uint8Array(response.data);
     const a=tntAudioPackets(data);
     if(a&&a.bytes.length>4&&a.bytes[0]===0xff&&(a.bytes[1]&0xf6)===0xf4){
      packets.set(frag,a);
      for(let i=0;i+188<=data.length;i+=188){
       if((((data[i+1]&31)<<8)|data[i+2])!==a.pid)continue;
       data[i+1]=31;data[i+2]=255;data[i+3]=16
      }
     }
    }
    callbacks.onSuccess(response,stats,request,...rest)
   }})
  }
 };
 attach.ready=ready;
 return attach
}
async function tntStream(c,token,attempt=0){
 const v=el('video'),ac=new AbortController(),{signal}=ac;
 v.controls=!preview;v.autoplay=true;v.playsInline=true;v.muted=soundIsOff();v.volume=volume/100;
 media.append(v);
 let last=0,progress=performance.now(),startedAt=0;
 const valid=()=>token===generation&&!signal.aborted&&power;
 function retry(){
  if(!valid())return;
  if(attempt>=2){
   if(!v.canPlayType('application/vnd.apple.mpegurl'))return fail(token,c);
   const fallbackToken=++generation;clear();return stream(c,fallbackToken,false)
  }
  const next=++generation;clear();loading.hidden=false;
  playerTimer=setTimeout(()=>{if(next===generation&&power)tntStream(c,next,attempt+1)},1000*(attempt+1))
 }
 const watch=setInterval(()=>{
  if(!valid()||!startedAt)return;
  if(v.paused||document.hidden||v.currentTime!==last){last=v.currentTime;progress=performance.now()}
  else if(performance.now()-progress>10000)return retry();
  if(performance.now()-startedAt>45000&&!v.paused&&v.currentTime>0)attempt=0
 },1000);
 tntDispose=()=>{clearInterval(watch);ac.abort()};
 v.addEventListener('error',retry,{signal});
 v.addEventListener('ended',retry,{signal});
 v.addEventListener('playing',()=>{if(valid()){startedAt=progress=performance.now();success(token)}},{once:true,signal});
 const play=()=>v.play().catch(e=>{
  if(!valid()||e.name!=='NotAllowedError')return;
  audioBlocked=true;applyAudio();v.play().catch(()=>{if(valid()){loading.hidden=true;clearTimeout(playerTimer)}})
 });
 v.addEventListener('loadedmetadata',play,{once:true,signal});
 playerTimer=setTimeout(retry,35000);
 let audio;
 const web=!sala&&!nativeMobile&&!/Android TV|GoogleTV|SmartTV/i.test(navigator.userAgent);
 if(window.AudioContext){try{audio=tntSound(v,signal,web)}catch(_){}}
 try{
  const H=await getHls(18000);if(!valid())return;
  if(!H.isSupported()){if(v.canPlayType('application/vnd.apple.mpegurl')){v.src=c.hls;play();return}return retry()}
  if(web&&audio){await audio.ready;if(!valid())return}
  const h=hls=new H({...(web&&audio?{fLoader:audio.loader(H)}:{}),enableWorker:!audio,lowLatencyMode:false,maxBufferLength:20,backBufferLength:15});
  audio?.(h,H);
  h.on(H.Events.ERROR,(_,d)=>{if(d.fatal)retry()});
  h.on(H.Events.MANIFEST_PARSED,()=>{if(valid())play()});
  h.loadSource(c.hls);h.attachMedia(v)
 }catch(_){retry()}
}
async function stream(c,token,retry=true){
 if(retry&&c.id==='tv-cl-tnt-sports-premium-hd'&&!nativeMobile&&window.MediaSource&&(!/iPhone|iPad|iPod/i.test(navigator.userAgent)))return tntStream(c,token);
 const v=el('video');v.controls=!nativeMobile&&!preview;v.autoplay=true;v.playsInline=true;v.preload='auto';v.muted=soundIsOff();v.volume=volume/100;media.append(v);maintainLinearVideo(v,token);
 const nativeHls=!!v.canPlayType('application/vnd.apple.mpegurl');
 const tryMse=retry&&nativeHls&&!sala&&c.id==='tv-cl-tnt-sports-premium-hd'&&
  /Android/i.test(navigator.userAgent)&&(nativeMobile||/Mobile/i.test(navigator.userAgent))&&
  !/Android TV|GoogleTV|SmartTV/i.test(navigator.userAgent)&&
  !!window.MediaSource?.isTypeSupported?.('audio/mpeg');
 let failed=false;const fallback=()=>{if(token!==generation||failed)return;failed=true;
 if(tryMse||(c.id==='tv-ar-chaco-tv'&&retry&&!playing)){
  const next=++generation;
  clear();
  return stream(c,next,false);
 }
 c.channel?youtube(c,++generation):fail(token,c)};v.addEventListener('playing',()=>success(token),{once:true});v.addEventListener('loadedmetadata',()=>{if(token!==generation)return;loading.hidden=true;v.play().catch(e=>{if(token===generation&&e.name==='NotAllowedError')clearTimeout(playerTimer)})},{once:true});v.addEventListener('error',fallback,{once:true});timeLimit(token,c,fallback);try{if(nativeHls&&!tryMse){v.src=c.hls;v.play().catch(()=>{});return}const Hls=await getHls();if(token!==generation||failed)return;if(!Hls.isSupported()){fallback();return}hls=new Hls({enableWorker:true,...(c.id==='tv-ar-chaco-tv'?{lowLatencyMode:false,liveSyncDurationCount:1}:{lowLatencyMode:true}),maxBufferLength:12,backBufferLength:20,startLevel:preview?0:-1,capLevelToPlayerSize:preview,abrBandWidthUpFactor:0.75});hls.on(Hls.Events.ERROR,(_,d)=>{if(d.fatal||(tryMse&&d.details==='bufferAddCodecError'))fallback()});hls.on(Hls.Events.MANIFEST_PARSED,()=>{if(token===generation)v.play().catch(()=>{})});hls.loadSource(c.hls);hls.attachMedia(v)}catch(_){fallback()}}
async function magicStream(c,token){
 const v=el('video');v.controls=!nativeMobile&&!preview;v.autoplay=true;v.playsInline=true;v.preload='auto';v.muted=soundIsOff();v.volume=volume/100;media.append(v);maintainLinearVideo(v,token);
 let failed=false;
 const reject=detail=>{if(token!==generation||failed)return;failed=true;fail(token,c,detail)};
 const play=()=>{if(token!==generation||failed)return;v.play().catch(e=>{if(token!==generation||failed)return;if(e.name==='NotAllowedError'){if(!v.muted){audioBlocked=true;applyAudio();play();return}clearTimeout(playerTimer);loading.hidden=true}else if(e.name!=='AbortError'){reject('Reproducción: '+e.name)}})};
 v.addEventListener('playing',()=>success(token),{once:true});
 v.addEventListener('loadedmetadata',()=>{if(token!==generation||failed)return;loading.hidden=true;play()},{once:true});
 v.addEventListener('error',()=>reject('Error multimedia '+(v.error?.code||'desconocido')),{once:true});
 clearTimeout(playerTimer);playerTimer=setTimeout(()=>reject('Tiempo de conexión agotado'),45000);
 try{
  if(v.canPlayType('application/vnd.apple.mpegurl')){v.src=c.hls;play();return}
  const Hls=await getHls();if(token!==generation||failed)return;
  if(!Hls.isSupported()){reject('HLS no compatible');return}
  hls=new Hls({enableWorker:true,lowLatencyMode:false,startLevel:preview?0:-1,capLevelToPlayerSize:preview,abrBandWidthUpFactor:0.75});
  hls.on(Hls.Events.ERROR,(_,d)=>{if(d.fatal){const status=Number(d.response?.code);reject(String(d.details||d.type||'Error HLS')+(status>0?' / HTTP '+status:''))}});
  hls.on(Hls.Events.MANIFEST_PARSED,play);
  hls.loadSource(c.hls);hls.attachMedia(v)
 }catch(e){reject('No se pudo iniciar HLS: '+(e?.name||'Error'))}
}
async function linearPlay(c,token){
 await linearEngine.ready();if(token!==generation)return;
 const slot=linearEngine.at(c.id);if(!slot){fail(token,c);$('tvErrorText').textContent='El canal no está disponible en este momento.';return}
 const program=slot.program, remaining=()=>Math.max(100,slot.end-Date.now()+100);
 const arm=()=>{clearTimeout(linearTimer);linearTimer=setTimeout(()=>{if(selected===c)start()},remaining())};
 const failed=()=>{if(token!==generation)return;fail(token,c);arm()};
 arm();clearTimeout(playerTimer);playerTimer=setTimeout(failed,20000);
 if(program.video){
  const iframe=el('iframe'),u=new URL('https://www.youtube.com/embed/'+program.video);
  for(const [k,v] of Object.entries({autoplay:'1',playsinline:'1',enablejsapi:'1',origin:location.origin,mute:soundIsOff()?'1':'0',start:String(Math.max(0,Math.floor(slot.offset))),controls:'0',disablekb:'1',fs:'0'}))u.searchParams.set(k,v);
  iframe.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-presentation');iframe.src=u.href;iframe.title=program.title;iframe.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';iframe.allowFullscreen=true;iframe.referrerPolicy='strict-origin-when-cross-origin';media.append(iframe);
  try{const YT=await getYT();if(token!==generation)return;yt=new YT.Player(iframe,{events:{onReady:e=>{if(token!==generation)return;yt=e.target;applyAudio();loading.hidden=true;try{e.target.seekTo(Math.max(0,(Date.now()-slot.start)/1000),true);e.target.playVideo()}catch(_){}},onStateChange:e=>{if(token!==generation)return;if(e.data===YT.PlayerState.PLAYING)success(token,true);if(power&&playing&&e.data===YT.PlayerState.PAUSED){try{e.target.seekTo(Math.max(0,(Date.now()-slot.start)/1000),true);e.target.playVideo()}catch(_){}}if(e.data===YT.PlayerState.ENDED){playing=false;updateBar()}},onError:failed}})}catch(_){failed()}
 }else{
  const v=el('video');v.controls=!nativeMobile&&!preview;v.autoplay=true;v.playsInline=true;v.preload='auto';v.muted=soundIsOff();v.volume=volume/100;v.src=program.url;media.append(v);maintainLinearVideo(v,token,slot);
  v.addEventListener('loadedmetadata',()=>{if(token!==generation)return;try{v.currentTime=Math.min(Math.max(0,(Date.now()-slot.start)/1000),Number.isFinite(v.duration)?Math.max(0,v.duration-0.1):Infinity)}catch(_){}loading.hidden=true;v.play().catch(e=>{if(token===generation&&e.name==='NotAllowedError')clearTimeout(playerTimer)})},{once:true});
  v.addEventListener('playing',()=>success(token,true),{once:true});v.addEventListener('error',failed,{once:true});v.addEventListener('ended',()=>{if(token===generation){playing=false;updateBar()}});
 }
}
// Drive previews are opaque cross-origin players. Rotate scheduled blocks locally.
const driveLoops=new Map();
function driveSlot(state,now){
 const epoch=Date.UTC(2026,0,1,3),durations=state.queue.map(ep=>(Number.isFinite(ep.slotMinutes)&&ep.slotMinutes>=1&&ep.slotMinutes<=180?ep.slotMinutes:state.slotMinutes)*60000),cycle=durations.reduce((a,b)=>a+b,0);
 let offsetMs=((now-epoch)%cycle+cycle)%cycle,index=0;while(index<durations.length-1&&offsetMs>=durations[index]){offsetMs-=durations[index];index++;}
 return {ep:state.queue[index],index,start:now-offsetMs,end:now-offsetMs+durations[index],offset:Math.floor(offsetMs/1000)};
}
const driveNow=state=>Date.now()+state.clockDelta;
async function driveLoopPlay(c,token){
  try{
    if(!/^[a-z0-9-]{1,100}$/.test(c.id))throw Error('Canal inválido');
    let state=driveLoops.get(c.id);
    if(!state){
      const before=Date.now();
      const configResponse=await fetch('/'+c.id+'.json?v=shared-clock2',{cache:'no-cache',signal:AbortSignal.timeout(10000)});
      if(!configResponse.ok)throw Error('No hay programación');
      const stamp=Date.parse(configResponse.headers.get('Date')||''),midpoint=(before+Date.now())/2;
      const clockDelta=Number.isFinite(stamp)&&Math.abs(stamp-midpoint)<600000?stamp-midpoint:0;
      const config=await configResponse.json();
      let seriesResponse;try{seriesResponse=await fetch('/api/series-index?id='+encodeURIComponent(config.seriesSlug)+'&channel='+encodeURIComponent(c.id),{signal:AbortSignal.timeout(8000)})}catch(_){}
      if(!seriesResponse?.ok)seriesResponse=await fetch('/series-data.json',{cache:'default',signal:AbortSignal.timeout(10000)});
      if(!seriesResponse.ok)throw Error('No hay programación');
      const catalog=await seriesResponse.json();
      const data=catalog.series?.find(s=>s.slug===config.seriesSlug&&s.hidden===true&&s.channel===c.id&&s.provider==='drive');
      if(!data||!Array.isArray(data.episodes)||!data.episodes.length||!data.episodes.every(e=>/^[\w-]{20,100}$/.test(e.id||'')&&Number.isInteger(e.season)&&Number.isInteger(e.episode)))throw Error('Programación inválida');
      const queue=[...data.episodes].sort((a,b)=>a.season-b.season||a.episode-b.episode);
      state={queue,title:data.title,clockDelta,slotMinutes:Number.isFinite(config.slotMinutes)&&config.slotMinutes>=1&&config.slotMinutes<=180?config.slotMinutes:45,activeEnd:0};
      if(token!==generation)return;
      driveLoops.set(c.id,state);
    }
    if(token!==generation)return;
    // Shared wall-clock schedule, independent of visits, browser storage and channel switching.
    const slot=driveSlot(state,driveNow(state)),ep=slot.ep;
    state.activeEnd=slot.end;
    centralTitle=state.title+' · T'+ep.season+' E'+String(ep.episode).padStart(2,'0')+(ep.language==='Subtitulado'?' · Subtitulado':'');
    if(c.id==='friends-24-7'&&ep.title){const name=String(ep.title).replace(/^Episodio\s+\d+\s*·\s*/i,'').trim();if(name)centralTitle+=' · '+name;}
    if(c.id==='escalofrios-24-7'){centralTitle=state.title+' · '+ep.title;}
    if(c.id!=='friends-24-7'&&c.id!=='escalofrios-24-7'&&ep.title){const name=String(ep.title).replace(/^Episodio\s+\d+\s*·\s*/i,'').trim();if(name)centralTitle+=' · '+name;}
    // Opt-in ER trial, with fallback to the original player.
    if(c.id==='er-24-7'&&new URLSearchParams(location.search).get('erDirect')==='1'&&!state.directFailed){
      const v=el('video');v.autoplay=true;v.playsInline=true;v.controls=false;v.disablePictureInPicture=true;v.preload='metadata';
      const active=()=>token===generation&&power&&selected===c&&media.contains(v);
      let ready=false;
      const fallback=()=>{if(!active())return;state.directFailed=true;start()};
      const sync=()=>{if(!active()||!v.readyState)return;
        const target=(driveNow(state)-slot.start)/1000;
        if(driveNow(state)>=slot.end){start();return}
        if(Number.isFinite(v.duration)&&target>=v.duration){fallback();return}
        if(!v.seeking&&Math.abs(v.currentTime-target)>1.5){try{v.currentTime=Math.max(0,target)}catch(_){fallback();return}}
        if(v.playbackRate!==1)v.playbackRate=1;
      };
      v.addEventListener('loadedmetadata',()=>{sync();if(active())v.play().catch(fallback)},{once:true});
      v.addEventListener('playing',()=>{if(!active())return;sync();if(!ready&&active()){ready=true;success(token,true)}});
      for(const event of ['seeked','ratechange','timeupdate'])v.addEventListener(event,sync);
      v.addEventListener('pause',()=>{if(active()&&ready&&!v.ended){sync();v.play().catch(fallback)}});
      v.addEventListener('ended',fallback);v.addEventListener('error',fallback,{once:true});
      const ac=new AbortController();const observer=new MutationObserver(()=>{if(!media.contains(v)){ac.abort();observer.disconnect()}});
      observer.observe(media,{childList:true});
      document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()},{signal:ac.signal});
      media.append(v);applyAudio();
      v.src='https://drive.usercontent.google.com/download?id='+encodeURIComponent(ep.id)+'&export=download';
      linearTimer=setTimeout(()=>{if(active())start()},Math.max(100,slot.end-driveNow(state)+100));
      timeLimit(token,c,fallback);return;
    }
    const frame=el('iframe');frame.title=centralTitle;
    frame.setAttribute('sandbox','allow-scripts allow-same-origin');
    const url=new URL('https://drive.google.com/file/d/'+encodeURIComponent(ep.id)+'/preview');
    url.searchParams.set('autoplay','1');
    // Drive may ignore timestamps on preview embeds; request the scheduled position without bypassing provider controls.
    url.searchParams.set('t',String(slot.offset)+'s');
    frame.src=url.href;
    frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
    const current=()=>token===generation&&power&&selected===c;
    const arm=(expected)=>{clearTimeout(linearTimer);linearTimer=setTimeout(()=>{if(expected===generation&&power&&selected===c)start()},Math.max(100,slot.end-driveNow(state)+100))};
    const unavailable=()=>{if(!current())return;fail(token,c);arm(generation)};
    frame.addEventListener('load',()=>{if(!current()||!media.contains(frame))return;if(driveNow(state)>=slot.end){start();return}success(token,true)},{once:true});
    frame.addEventListener('error',unavailable,{once:true});
    media.append(frame);updateBar();
    arm(token);timeLimit(token,c,unavailable);
  }catch(_){if(token===generation)fail(token,c)}
}
// Rejoin the current scheduled slot after a suspended tab or sleeping device.
document.addEventListener('visibilitychange',()=>{
  if(document.hidden||!power||!selected.driveLoop)return;
  const state=driveLoops.get(selected.id);
  if(state&&state.activeEnd&&driveNow(state)>=state.activeEnd)start();
});
function centralCommand(action,extra={}){try{centralFrame?.contentWindow?.postMessage({type:'central-command',action,...extra},location.origin)}catch(_){}}
function okChannelURL(c,off){const u=new URL('https://ok.ru/videoembed/'+c.okVideo);u.searchParams.set('autoplay','1');u.searchParams.set('muted',off);return u.href}
function okChannelPlay(c,token){if(!/^\d{1,20}$/.test(c.okVideo)){fail(token,c);return}const frame=el('iframe');frame.dataset.okChannel=c.id;frame.dataset.muted=soundIsOff()?'1':'0';frame.title=c.name;frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';frame.addEventListener('load',()=>{if(token!==generation||!media.contains(frame))return;success(token,true)},{once:true});frame.addEventListener('error',()=>fail(token,c),{once:true});frame.src=okChannelURL(c,frame.dataset.muted);media.append(frame);timeLimit(token,c)}
function centralPlay(c,token){const frame=el('iframe');frame.src='/central.html?embed=1&host=tv&mute='+(soundIsOff()?'1':'0')+'&v=channels6'+(c.music?'&music=1':c.kids?'&kids=1':c.theme?'&theme='+encodeURIComponent(c.theme):'');frame.title=c.name;frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;centralFrame=frame;media.append(frame);frame.addEventListener('load',()=>{if(token!==generation||centralFrame!==frame)return;loading.hidden=true;cover.hidden=true;showRemote()},{once:true});timeLimit(token,c,()=>{if(token===generation){loading.hidden=true;cover.hidden=true}})}
window.addEventListener('message',e=>{if(e.origin!==location.origin||!centralFrame||e.source!==centralFrame.contentWindow||e.data?.type!=='central-status'||!selected.central)return;if(e.data.muted===true){audioBlocked=true;syncControls()}if(e.data.ready===false){playing=false;syncControls()}if(typeof e.data.nextTitle==='string')centralNext=e.data.nextTitle;if(typeof e.data.nextTime==='string')centralNextTime=e.data.nextTime;if(typeof e.data.title==='string'){centralTitle=e.data.title;updateBar()}if(Array.isArray(e.data.guideRows))renderCentralGuide(e.data.guideRows);if(e.data.ready&&(!desktopExpanded()||!playing))success(generation,true);if(e.data.activity)showRemote()});
function closeCentralGuide(){const panel=$('centralGuide');panel.hidden=true;$('cmDailyButton')?.setAttribute('aria-expanded','false');$('centralGuideToggle')?.setAttribute('aria-expanded','false');showRemote()}
function openCentralGuide(){if(!selected.central)return;const panel=$('centralGuide');if(!panel.hidden){closeCentralGuide();return}panel.hidden=false;$('cmDailyButton')?.setAttribute('aria-expanded','true');$('centralGuideToggle').setAttribute('aria-expanded','true');$('centralGuideRows').textContent='Cargando programación…';centralCommand('guide');}
function renderCentralGuide(rows){const panel=$('centralGuide');if(panel.hidden)return;const list=$('centralGuideRows');list.replaceChildren();const fmt=new Intl.DateTimeFormat('es-AR',{timeZone:'America/Argentina/Buenos_Aires',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});const now=Date.now();$('centralGuideDay').textContent=new Intl.DateTimeFormat('es-AR',{timeZone:'America/Argentina/Buenos_Aires',weekday:'long',day:'numeric',month:'long'}).format(new Date(now));for(const r of rows){if(!Number.isFinite(r.start)||!Number.isFinite(r.end))continue;const active=r.start<=now&&now<r.end;const line=el('div','central-guide-row'+(active?' current':'')),time=el('time','',fmt.format(new Date(r.start))),title=el('strong','',r.title||'Continuidad');line.append(time,title);if(active)line.id='cmCurrentGuideRow';list.append(line)}if(!rows.length)list.textContent='Programación no disponible.';const active=list.querySelector('.current');if(active)list.scrollTop=Math.max(0,active.offsetTop-list.offsetTop-12)}
$('centralGuideToggle').onclick=openCentralGuide;$('cmDailyButton')?.addEventListener('click',openCentralGuide);$('cmGuideClose')?.addEventListener('click',closeCentralGuide);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('centralGuide').hidden){e.preventDefault();e.stopImmediatePropagation();closeCentralGuide()}},true);
function start(force=false){audioBlocked=false;const resume=!power;power=true;if(resume&&sala){void loadMetadata();void refreshVisibility()}if(phoneTV)void enterPhoneTV();if(!selected.central&&!expanded){theater.classList.remove('tv-controls-hidden');reveal.hidden=true}showRemote();const token=++generation,c=selected;clear();started=true;cover.hidden=true;error.hidden=true;loading.hidden=false;updateBar();if(c.central)centralPlay(c,token);else if(c.driveLoop)driveLoopPlay(c,token);else if(c.id==='magic-kids'&&c.hls)magicStream(c,token);else if(c.id==='hiox-gelatina')gelatina(c,token);else if(c.linear)linearPlay(c,token);else if(c.hls)stream(c,token);else if(c.okVideo)okChannelPlay(c,token);else youtube(c,token)}
$('tvPower').onclick=()=>{if(!power){start();return}power=false;if(phoneTV){syncPhoneTV(false);if(expanded)void exitTheater()}generation++;clear();cover.hidden=false;loading.hidden=true;error.hidden=true;updateBar()};$('tvSound').onclick=()=>setSound(soundIsOff());$('tvPrevious').onclick=()=>stepChannel(-1);$('tvNext').onclick=()=>stepChannel(1);document.addEventListener('click',e=>{if((audioTouched&&!audioBlocked)||!e.isTrusted||!power||e.target.closest('a,#tvSound,#tvPower'))return;setSound(true)},true);$('tvStart').onclick=()=>start(true);function filterList(){render();$('tvChannels').scrollTop=0}
search.addEventListener('input',filterList);
country.onchange=()=>{updateFilters();filterList()};
kind.onchange=filterList;
allowAdult.onchange=()=>{
 updateFilters();
 if(!permitted(selected)){channelTopic='';search.value=country.value=kind.value='';updateFilters();select(catalog.find(c=>matches(c)),power)}
 filterList();
};
const theater=$('tvTheater'),expand=$('tvFullscreen'),reveal=$('tvReveal');let theaterTimer=null,expanded=false,fallbackHistory=false;
const desktopExpanded=()=>expanded&&!matchMedia('(max-width:850px), (max-width:1100px) and (pointer:coarse)').matches;
let lastDesktopPointer=null;
function showRemote(){theater.classList.remove('tv-controls-hidden');reveal.hidden=true;if(selected.central)centralCommand('remote',{visible:true});clearTimeout(theaterTimer);theaterTimer=setTimeout(()=>{const desktop=desktopExpanded();if(!power||(!playing&&(!desktop||!cover.hidden||!loading.hidden||!error.hidden)))return;if(theater.querySelector('.tv-mobile-grid.is-open')||(!desktop&&theater.querySelector('.tv-remote :focus-visible'))||!$('centralGuide').hidden){showRemote();return}theater.classList.add('tv-controls-hidden');reveal.hidden=false;if(selected.central)centralCommand('remote',{visible:false})},6000)}
function setExpanded(on){
 const full=document.fullscreenElement===theater;
 if(!nativeMobile)on=true;
 const showExit=nativeMobile?on:full;
 expanded=on;syncPhoneTV(on);lastDesktopPointer=null;theater.classList.toggle('tv-expanded',on);document.body.classList.toggle('tv-theater-open',on);expand.setAttribute('aria-label',showExit?'Salir de pantalla completa':'Pantalla completa');expand.title=expand.getAttribute('aria-label');expand.querySelector('span').textContent=showExit?'Salir':'Ampliar';clearTimeout(theaterTimer);theater.classList.remove('tv-controls-hidden');reveal.hidden=true;showRemote()}
async function exitTheater(){if(!nativeMobile&&document.fullscreenElement!==theater)return;if(document.fullscreenElement===theater){try{await document.exitFullscreen()}catch(_){}return}if(fallbackHistory&&history.state?.cmTvTheater){history.back();return}fallbackHistory=false;setExpanded(false)}
expand.onclick=async()=>{
 if(!nativeMobile){
  if(phoneTV&&document.fullscreenElement!==theater){await enterPhoneTV(true);return}
  if(document.fullscreenElement===theater){await exitTheater();return}
  if(theater.requestFullscreen&&document.fullscreenEnabled){
   preferWindow=false;
   try{await theater.requestFullscreen()}catch(_){preferWindow=true}
  }
  setExpanded(true);return;
 }
 if(expanded){await exitTheater();return}try{if((!nativeMobile||selected.driveLoop)&&theater.requestFullscreen&&document.fullscreenEnabled){await theater.requestFullscreen();if(document.fullscreenElement===theater){setExpanded(true);return}}}catch(_){}if(!expanded){history.pushState({...history.state,cmTvTheater:true},'',location.href);fallbackHistory=true;setExpanded(true)}};
document.addEventListener('fullscreenchange',()=>{
 if(!nativeMobile){
  preferWindow=document.fullscreenElement!==theater;
  setExpanded(true);return;
 }
 if(document.fullscreenElement===theater)setExpanded(true);else if(expanded&&!fallbackHistory)setExpanded(false)});
window.addEventListener('popstate',()=>{if(fallbackHistory&&!history.state?.cmTvTheater){fallbackHistory=false;setExpanded(false)}});
document.addEventListener('keydown',e=>{if(!expanded)return;if(e.key==='Escape'){e.preventDefault();void exitTheater()}else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){if(e.target.closest('input,button,select,a'))return;e.preventDefault();stepChannel(e.key==='ArrowLeft'?-1:1);showRemote()}else showRemote()});
reveal.onclick=()=>showRemote();theater.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;if(desktopExpanded()){const point=[e.clientX,e.clientY];if(lastDesktopPointer&&lastDesktopPointer[0]===point[0]&&lastDesktopPointer[1]===point[1])return;lastDesktopPointer=point}showRemote()},{passive:true});theater.addEventListener('pointerdown',()=>showRemote(),{passive:true});theater.addEventListener('focusin',()=>showRemote());theater.addEventListener('pointerenter',()=>showRemote(),{passive:true});
window.addEventListener('pagehide',()=>{releasePhoneTV();generation++;clear()});window.addEventListener('pageshow',e=>{if(e.persisted&&power)start()});
if(preview){
 // Use the existing live stream loaders without mounting a second channel guide.
 if(selected.id!==requested)return;
 const style=el('style');
 style.textContent='body.cm-tv>*:not(#tvMedia){display:none!important}body.cm-tv #tvMedia{display:block!important;position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;background:#080f1a}body.cm-tv #tvMedia :is(video,iframe){width:100%!important;height:100%!important;border:0;object-fit:contain}';
 document.head.append(style);document.body.append(media);
 window.cmTunePreview=id=>{
  if(id===null){generation++;clear();return true}
  const channel=catalog.find(c=>c.id===id&&permitted(c)&&visibleChannel(c));
  if(!channel){window.parent.postMessage({channel:id,state:'unavailable'},location.origin);return true}
  selected=channel;start();return true
 };
 start();return
}
installTvGuard();shareChannel(selected);render();updateBar();if(nativeMobile){cover.hidden=false;loading.hidden=true;error.hidden=true}else{setExpanded(true);start()}void refreshVisibility();setInterval(refreshVisibility,sala?tvPollDelay(180000):60000);
if(linearEngine)linearEngine.ready().then(()=>{render();updateBar();});
})();
'use strict';(()=>{for(const a of document.querySelectorAll('.header-menu a,.mobile-nav a')){if(a.getAttribute('href')==='/#cartelera')a.setAttribute('href','/peliculas.html')}const href='/tv.html';for(const nav of document.querySelectorAll('.header-menu,.mobile-nav')){if(nav.querySelector('a[href="'+href+'"]'))continue;const a=document.createElement('a');a.href=href;a.className='cm-tv-link';if(nav.classList.contains('mobile-nav')){a.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="m8 2 4 4 4-4"/></svg><span>TV en vivo</span>';const acct=nav.querySelector('.cm-mobile-account');nav.insertBefore(a,acct||null)}else{a.textContent='TV en vivo';const search=nav.querySelector('.header-search');nav.insertBefore(a,search||null)}}})();
;(()=>{
function placeDropdown(left,right,width,viewport,margin=12){const preferred=(left+right)/2<=viewport/2?left:right-width;return Math.max(margin,Math.min(preferred,viewport-margin-width))}
 const mobile=matchMedia('(max-width:800px)');
 const selector='.masthead .header-menu .genre-menu-panel';
 function reposition(){
   const viewport=document.documentElement.clientWidth;
   for(const panel of document.querySelectorAll(selector)){
     if(!mobile.matches){panel.style.removeProperty('--cm-dropdown-x');continue}
     if(panel.hidden||!panel.getClientRects().length)continue;
     const group=panel.closest('.genre-menu');
     if(!group)continue;
     const anchor=group.getBoundingClientRect();
     panel.style.setProperty('--cm-dropdown-x','0px');
     const box=panel.getBoundingClientRect();
     const target=placeDropdown(anchor.left,anchor.right,box.width,viewport);
     panel.style.setProperty('--cm-dropdown-x',(target-box.left)+'px');
   }
 }
 const header=document.querySelector('.masthead .header-menu');
 if(!header)return;
 const observer=new MutationObserver(reposition);
 observer.observe(header,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','aria-expanded']});
 window.addEventListener('resize',reposition,{passive:true});
 if(window.visualViewport)window.visualViewport.addEventListener('resize',reposition,{passive:true});
 if(document.fonts?.ready)document.fonts.ready.then(reposition);
 reposition();
})();

/* Unified portrait catalogue navigation. Keep the native film/search controls intact. */
;(()=>{
 const nav=document.querySelector('.masthead .header-menu');if(!nav)return;
 const MOVIE_GENRE_ALIASES=Object.freeze({"accion":"Acción","action":"Acción","aventura":"Aventuras","aventuras":"Aventuras","adventure":"Aventuras","animacion":"Animación","animation":"Animación","comedia":"Comedia","comedy":"Comedia","crimen":"Crimen","crime":"Crimen","policial":"Crimen","policiales":"Crimen","policiaco":"Crimen","policiaca":"Crimen","criminal":"Crimen","drama":"Drama","documental":"Documentales","documentales":"Documentales","documentary":"Documentales","familia":"Familiar","familiar":"Familiar","family":"Familiar","fantasia":"Fantasía","fantasy":"Fantasía","historia":"Historia","historico":"Historia","history":"Historia","terror":"Terror","horror":"Terror","musica":"Música","music":"Música","misterio":"Misterio","mystery":"Misterio","romance":"Romance","romantica":"Romance","romantico":"Romance","ciencia ficcion":"Ciencia ficción","science fiction":"Ciencia ficción","sci-fi":"Ciencia ficción","suspenso":"Suspenso","suspense":"Suspenso","thriller":"Suspenso","belico":"Bélico","belica":"Bélico","guerra":"Bélico","war":"Bélico","western":"Western","oeste":"Western","cine del oeste":"Western","cine negro":"Cine negro","film noir":"Cine negro","noir":"Cine negro","pelicula de tv":"Película de TV","tv movie":"Película de TV"});
const EXTRA_GENRE_ALIASES=Object.freeze({'anime':'Anime','japanese animation':'Anime','animacion japonesa':'Anime','cine mexicano':'Cine mexicano','mexican cinema':'Cine mexicano','peliculas familiares':'Familiar','infantil y familiar':'Familiar','biografico':'Biográfico','artes marciales':'Artes marciales','martial arts':'Artes marciales','docudrama':'Docudrama','cine policiaco':'Crimen','cine policial':'Crimen','police':'Crimen','policial criminal':'Crimen','thriller policiaco':'Crimen','thriller psicologico':'Suspenso','suspenso psicologico':'Suspenso','cine de terror':'Terror','ciencia-ficcion':'Ciencia ficción','sci fi':'Ciencia ficción','clasico':'Cine clásico','clasicos':'Cine clásico','classic':'Cine clásico','musicales':'Musical','musical':'Musical','cine musical':'Musical','concierto':'Música','conciertos':'Música','recital':'Música','recitales':'Música','conciertos y recitales':'Música','argentine cinema':'Cine argentino','cine nacional argentino':'Cine argentino','historica':'Historia','biografia':'Biográfico'});
const movieGenresCache=new WeakMap();
function movieGenres(m){
 const cached=movieGenresCache.get(m);if(cached)return cached;
 const seen=new Set(),values=[m.genre,m.genres].flat(2).filter(Boolean).flatMap(s=>String(typeof s==='object'?s.name||'':s).split(/[,;|·/]+/)).map(s=>s.trim()).filter(Boolean);
 const year=String(m.year??'').trim();
 if(/^\d{4}$/.test(year)&&Number(year)>=1888&&Number(year)<=1999)values.push('Cine clásico');
 const countries=[m.country,m.countries,m.productionCountry,m.production_countries].flat(2).filter(Boolean).map(x=>typeof x==='object'?[x.name,x.iso_3166_1].filter(Boolean).join(' '):String(x));
 if(countries.some(x=>/(^|[^a-z])(argentina|argentine|argentin[oa]|ar)([^a-z]|$)/.test(normalize(x))))values.push('Cine argentino');
 if(countries.some(x=>/(^|[^a-z])(mexico|mexican[oa]?|mx)([^a-z]|$)/.test(normalize(x))))values.push('Cine mexicano');
 const animation=values.some(x=>['animacion','animation','anime','animacion japonesa','japanese animation'].includes(genreKey(x)));
 if(animation&&countries.some(x=>/(^|[^a-z])(japon|japan|jp)([^a-z]|$)/.test(normalize(x))))values.push('Anime');
 if(values.some(x=>['anime','animacion japonesa','japanese animation'].includes(genreKey(x))))values.push('Animación');
 if(/^\d{4}$/.test(year)&&Number(year)>=1930&&Number(year)<=1999)values.push('Cine de los años '+String(Math.floor(Number(year)/10)*10).slice(-2));
 const result=values.map(s=>MOVIE_GENRE_ALIASES[genreKey(s)]||EXTRA_GENRE_ALIASES[genreKey(s)]||s).filter(s=>{const key=genreKey(s);if(!key||seen.has(key))return false;seen.add(key);return true});
 movieGenresCache.set(m,result);return result;
}
function normalize(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}
function genreKey(value){return normalize(value).trim().replace(/\s+/g,' ')}
function genreLabel(value){const label=String(value||'').trim().replace(/\s+/g,' ');return label?label[0].toLocaleUpperCase('es')+label.slice(1):'Sin género'}
 const mobile=matchMedia('(max-width:600px) and (orientation:portrait)');
 const movie=nav.querySelector('a[href="/peliculas.html"]');
 if(movie&&!movie.closest('.genre-menu')){
   const wrap=document.createElement('div');wrap.className='genre-menu cm-movie-menu cm-mobile-movie-menu';
   const toggle=document.createElement('button');toggle.type='button';toggle.id='genreToggle';toggle.className='header-link';toggle.setAttribute('aria-label','Elegir género de películas');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','genreMenu');
   toggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
   const panel=document.createElement('div');panel.id='genreMenu';panel.className='genre-menu-panel';panel.hidden=true;panel.setAttribute('aria-label','Elegir género');
   movie.before(wrap);wrap.append(movie,toggle,panel);
   const link=(label,key='')=>{const a=document.createElement('a');a.className='genre-choice';a.textContent=label;a.href='/peliculas.html'+(key?'?genero='+encodeURIComponent(key):'');panel.append(a)};
   link('Todas las películas');let loaded=false,loading=false;
   async function load(){
    if(loaded||loading)return;loading=true;
    const status=document.createElement('span');status.className='collection-menu-status';status.textContent='Cargando géneros…';panel.append(status);
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
    try{const r=await fetch('/api/catalog',{signal:controller.signal});if(!r.ok)throw Error('Catálogo');const data=await r.json();if(!Array.isArray(data.movies))throw Error('Catálogo');const groups=new Map();for(const m of data.movies){if(!m||!m.title||!m.id)continue;const values=movieGenres(m);for(const label of values.length?values:[''])groups.set(genreKey(label)||'__sin_genero',genreLabel(label))}for(const [key,label] of [...groups].sort((a,b)=>a[1].localeCompare(b[1],'es')))link(label,key);loaded=true;status.remove()}
    catch(_){status.textContent='No se pudieron cargar los géneros.';const retry=document.createElement('button');retry.type='button';retry.className='genre-choice';retry.textContent='Reintentar';retry.onclick=()=>{status.remove();retry.remove();load()};panel.append(retry)}
    finally{clearTimeout(timer);loading=false}
   }
   function close(){panel.hidden=true;toggle.setAttribute('aria-expanded','false')}
   toggle.onclick=()=>{if(!panel.hidden){close();return}panel.hidden=false;toggle.setAttribute('aria-expanded','true');load()};
   document.addEventListener('pointerdown',e=>{if(!wrap.contains(e.target))close()});
   document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();close();toggle.focus({preventScroll:true})}});
   mobile.addEventListener('change',()=>{if(!mobile.matches)close()});
 }
 if(!nav.querySelector('.header-search')){
   const search=document.createElement('a');search.href='/?buscar=';search.className='header-search cm-mobile-only-search';search.setAttribute('aria-label','Buscar en todo CineMATE');search.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>';nav.append(search)
 }
 const bottom=document.querySelector('.mobile-nav');
 if(bottom&&!bottom.querySelector('.cm-mobile-account')){
  const account=document.createElement('a');account.href='/#ingresar';account.className='cm-mobile-account cm-nav-account-fallback';account.setAttribute('aria-label','Ingresar');account.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg><span>Ingresar</span>';bottom.append(account)
 }
 if(bottom?.querySelector('.cm-mobile-account'))document.body.classList.add('cm-mobile-account-ready');
 if(location.pathname==='/tv.html')for(const link of document.querySelectorAll('.header-menu a[href="/tv.html"],.mobile-nav a[href="/tv.html"]'))link.setAttribute('aria-current','page');
})();

/* Android/browser Back: consume a local view before traversing the catalogue. */
;(()=>{
 if(window.CineMATEBack||!matchMedia('(any-pointer: coarse)').matches)return;
 const rawPush=history.pushState.bind(history),rawReplace=history.replaceState.bind(history);
 const doc=Date.now().toString(36)+Math.random().toString(36).slice(2,8);
 const route=()=>location.pathname+location.search+location.hash;
 const state=()=>history.state&&typeof history.state==='object'?history.state:{};
 const q=s=>document.querySelector(s);
 const visible=e=>!!e&&!e.hidden&&!e.closest('[hidden]')&&e.getClientRects().length>0;
 const home=()=>['/','/index.html'].includes(location.pathname)&&!location.search&&(!location.hash||location.hash==='#hero'||location.hash==='#cartelera');
 let serial=0,activated=false,handling=false,queued=false,lastGuard=null,previousInternal=false,traversing=false;
 let sameDocumentParent=false;
 try{const ref=new URL(document.referrer);previousInternal=ref.origin===location.origin&&ref.pathname+ref.search!==location.pathname+location.search}catch(_){}
 // Track real SPA routes without interfering with the app's own popstate listener.
 history.pushState=function(data,title,url){
   const before=route();rawPush(data,title,url);
   if(route()!==before){sameDocumentParent=true;lastGuard=null}
   else if(state().cmTvTheater)lastGuard=state().cmNavGuard||null;
 };
 history.replaceState=function(data,title,url){
   const old=state();const keep={};
   if(old.cmNavBase)keep.cmNavBase=old.cmNavBase;
   if(old.cmNavGuard)keep.cmNavGuard=old.cmNavGuard;
   rawReplace(Object.assign({},data||{},keep),title,url);
   if(state().cmNavGuard?.doc===doc){lastGuard={...state().cmNavGuard,href:route()};rawReplace({...state(),cmNavGuard:lastGuard},'',location.href)}
 };
 function parent(){
   const p=location.pathname,params=new URLSearchParams(location.search);
   if(p.startsWith('/pelicula/'))return '/peliculas.html';
   if(p==='/serie.html'||p==='/el-puntero.html')return '/series.html';
   if(p.startsWith('/canal/'))return '/tv.html';
   if(params.has('id')||params.has('grupo')||params.has('genero'))return p;
   if(params.has('buscar'))return '/';
   return '/';
 }
 function transient(){
   const intro=q('.cm-intro-overlay:not(.cm-out) .cm-intro-skip');if(visible(intro))return ()=>intro.click();
   const fullscreen=document.fullscreenElement||document.webkitFullscreenElement;
   if(fullscreen)return ()=>{try{Promise.resolve((document.exitFullscreen||document.webkitExitFullscreen)?.call(document)).catch(()=>{})}catch(_){}};
   const fake=q('.cm-pilot-theater');if(fake)return ()=>window.CineMATEContinuity?.mobileExit(fake);
   const guide=q('#centralGuide:not([hidden])');if(visible(guide))return ()=>q('#centralGuideToggle:not([hidden]),#cmDailyButton')?.click();
   const picker=q('.tv-mobile-grid.is-open');if(visible(picker))return ()=>q('#tvMobileClose')?.click();
   const dialog=q('dialog[open]');if(dialog)return ()=>dialog.close();
   const menus=[...document.querySelectorAll('.masthead .header-menu button[aria-expanded="true"],.cm-preview-explore[aria-expanded="true"]')];
   if(menus.length)return ()=>menus.forEach(b=>b.click());
   if(document.body.classList.contains('cm-game-open'))return ()=>q('#gameBack')?.click();
   if(document.body.classList.contains('cm-title-series')&&q('#player:not([hidden])'))return ()=>q('#close')?.click();
   const screen=q('.collection-screen:not([hidden])');if(screen&&screen.querySelector('iframe,video')){
     return ()=>{const back=screen.nextElementSibling?.querySelector('.cm-view-back');if(back)back.click();else{window.CineMATEContinuity?.reset(screen);screen.replaceChildren();screen.hidden=true}};
   }
   return null;
 }
 function arm(){
   if(handling||traversing||!activated||state().cmTvTheater)return;
   if(state().cmNavGuard?.doc===doc){lastGuard=state().cmNavGuard;return}
   if(home()&&!transient())return;
   const base=state(),token={doc,id:++serial,href:route(),internal:previousInternal||sameDocumentParent};
   rawReplace({...base,cmNavBase:token},'',location.href);
   rawPush({...base,cmNavBase:token,cmNavGuard:token},'',location.href);lastGuard=token;
 }
 function schedule(){
   if(queued)return;queued=true;queueMicrotask(()=>{queued=false;arm()});
 }
 // A genuine gesture makes the protective history entry eligible on Android Chrome.
 function activate(){activated=true;arm();schedule()}
 document.addEventListener('pointerdown',activate,true);
 document.addEventListener('click',activate,true);
 document.addEventListener('keydown',e=>{if(e.isTrusted)activate()},true);
 document.addEventListener('cinemate:viewportchange',schedule);
 document.addEventListener('fullscreenchange',schedule);
 new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','class','aria-expanded']});
 window.addEventListener('pageshow',()=>{traversing=false;lastGuard=state().cmNavGuard||null;schedule()});
 window.addEventListener('popstate',e=>{
   const incoming=e.state||{},from=lastGuard;
   lastGuard=incoming.cmNavGuard||null;
   if(traversing){traversing=false;return}
   if(!from||from.doc!==doc||incoming.cmNavGuard||incoming.cmNavBase?.id!==from.id||incoming.cmNavBase?.doc!==doc){schedule();return}
   e.stopImmediatePropagation();
   handling=true;
   const action=transient();
   if(action){
     // A TV channel URL or search filter may have been replaced while the guard was active.
     // Restore the current logical route only when closing an in-page layer.
     if(route()!==from.href)rawReplace({...incoming},'',from.href);
     try{action()}finally{
       handling=false;
       // Re-arm the same page: the next Back can return to its catalogue.
       arm();schedule();
     }
     return;
   }
   handling=false;
   if(from.internal||home()){traversing=true;history.back();return}
   location.replace(parent());
 },true);
 window.CineMATEBack={arm,schedule};
})();

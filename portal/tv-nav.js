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
 const sectionMovie=movie?.closest('[data-section-movie]');
 if(movie&&(sectionMovie||!movie.closest('.genre-menu'))){
   const wrap=sectionMovie||document.createElement('div');
   const toggle=wrap.querySelector('button')||document.createElement('button');
   const panel=wrap.querySelector('.genre-menu-panel')||document.createElement('div');
   if(!sectionMovie){
     wrap.className='genre-menu cm-movie-menu cm-mobile-movie-menu';
     toggle.type='button';toggle.id='genreToggle';toggle.className='header-link';toggle.setAttribute('aria-label','Elegir género de películas');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','genreMenu');
     toggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
     panel.id='genreMenu';panel.className='genre-menu-panel';panel.hidden=true;panel.setAttribute('aria-label','Elegir género');
     movie.before(wrap);wrap.append(movie,toggle,panel);
   }
   const link=(label,key='')=>{const a=document.createElement('a');a.className='genre-choice';a.textContent=label;a.href='/peliculas.html'+(key?'?genero='+encodeURIComponent(key):'');panel.append(a)};
   link('Todas las películas');let loaded=false,loading=false;
   async function load(){
    if(loaded||loading)return;loading=true;
    const status=document.createElement('span');status.className='collection-menu-status';status.textContent='Cargando géneros…';panel.append(status);
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
    try{const r=await (window.CineMATECache?.request||fetch)('/api/catalog',{signal:controller.signal});if(!r.ok)throw Error('Catálogo');const data=await r.json();if(!Array.isArray(data.movies))throw Error('Catálogo');const groups=new Map();for(const m of data.movies){if(!m||!m.title||!m.id)continue;const values=movieGenres(m);for(const label of values.length?values:[''])groups.set(genreKey(label)||'__sin_genero',genreLabel(label))}for(const [key,label] of [...groups].sort((a,b)=>a[1].localeCompare(b[1],'es')))link(label,key);loaded=true;status.remove()}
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


/* Real same-document playback history. Ordinary links keep native browser history. */
;(()=>{
 if(window.CineMATEBack)return;
 const doc=Date.now().toString(36)+Math.random().toString(36).slice(2);
 const href=()=>location.pathname+location.search+location.hash;
 let active=[],last=[],lastHref=href(),pending=false,scheduled=false,restoring=false;
 const marker=s=>s?.cmLocalView?.doc===doc?s.cmLocalView.keys:[];
 function enter(key,close){
   if(restoring)return;
   // A new title can reuse the same player key while its URL has changed.
   if(lastHref!==href()){active=[];last=[];lastHref=href()}
   const current=active.find(x=>x.key===key);
   if(current){current.close=close;return}
   // Reopening before the queued close runs reuses the existing history entry.
   const keys=marker(history.state);
   if(keys.length===active.length+1&&keys[active.length]===key&&
      active.every((entry,i)=>entry.key===keys[i])&&!pending){
     active.push({key,close});last=keys;return;
   }
   active.push({key,close});last=active.map(x=>x.key);
   history.pushState({...history.state,cmLocalView:{doc,keys:last}},'',location.href);
 }
 function flush(){
   scheduled=false;if(restoring||pending)return;
   const keys=marker(history.state),wanted=active.map(x=>x.key);
   if(lastHref!==href()||!keys.length)return;
   if(keys.length>wanted.length&&wanted.every((k,i)=>keys[i]===k)){
     pending=true;history.go(wanted.length-keys.length);
   }
 }
 function leave(key){
   const i=active.findIndex(x=>x.key===key);if(i<0)return;
   active.splice(i);
   if(!restoring&&!scheduled){scheduled=true;queueMicrotask(flush)}
 }
 window.addEventListener('popstate',e=>{
   const next=marker(e.state),same=lastHref===href(),was=last;
   pending=false;
   if(!same){active=[];last=next;lastHref=href();return}
   if(!was.length&&!next.length)return;
   // Prevent film route handlers from remounting a player when only a local layer changed.
   e.stopImmediatePropagation();
   restoring=true;
   try{
     while(active.length>next.length||active.some((x,i)=>x.key!==next[i])){
       const top=active.pop();if(!top)break;try{top.close()}catch(_){}
     }
     const now=active.map(x=>x.key);
     // A closed session is not recreated by Forward; don't leave a phantom playback state.
     if(next.length!==now.length||next.some((k,i)=>k!==now[i])){
       const s={...history.state};if(now.length)s.cmLocalView={doc,keys:now};else delete s.cmLocalView;
       history.replaceState(s,'',location.href);
     }
     last=now;
   }finally{restoring=false}
 },true);
 window.addEventListener('pageshow',()=>{lastHref=href();last=marker(history.state);pending=false});
 window.CineMATEBack={enter,leave};
})();

;(()=>{
 const mount=()=>{
  for(const nav of document.querySelectorAll('.masthead .header-menu,.mobile-nav')){
   if(nav.querySelector('a[href^="/biblioteca"]')){
    if(nav.classList.contains('mobile-nav')){nav.classList.add('cm-with-library');nav.style.setProperty('--slots',nav.children.length)}
    continue
   }
   const games=nav.querySelector('a[href="/juegos.html"]');
   if(!games)continue;
   const mobile=nav.classList.contains('mobile-nav');
   const a=document.createElement('a');a.href='/biblioteca';a.className='cm-library-link';a.setAttribute('aria-label','Biblioteca');
   if(mobile){
    a.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14"/></svg><span>Biblioteca</span>';
   }else a.textContent='Biblioteca';
   const anchor=games.closest('.genre-menu')||games;
   anchor.before(a);
   if(mobile){nav.classList.add("cm-with-library");nav.style.setProperty("--slots",nav.children.length)}
  }
 };
 const css=document.createElement('style');
 css.textContent='.cinema .masthead{position:sticky;top:0}.cm-book-popup{position:fixed;z-index:99999;left:4vw;right:4vw;background:#112127;border:1px solid #476064;border-radius:14px;padding:8px}.cm-book-popup a{display:block;padding:13px;color:#fff}.cm-library-menu [hidden],.cm-book-popup[hidden]{display:none!important}@media(max-width:600px) and (orientation:portrait){.cinema .mobile-nav.cm-with-library{grid-template-columns:repeat(var(--slots,7),minmax(0,1fr))!important}.cinema .mobile-nav.cm-with-library>a{flex:1 1 0!important;min-width:0!important;padding-inline:0!important;font-size:clamp(8px,2.4vw,11px)!important;letter-spacing:-.2px}.cinema .mobile-nav.cm-with-library>a span{font-size:inherit!important}.cinema .mobile-nav.cm-with-library .cm-library-link svg{width:22px;height:22px}.cinema .masthead:has(~ .mobile-nav) .header-menu>.cm-library-link{display:none!important}}';
 document.head.append(css);
 function init(){
 mount();
 const links=['Libros','Cómics','Mangas','Revistas'].map((label,i)=>'<a class="genre-choice" href="/biblioteca?grupo='+['libros','comics','mangas','revistas'][i]+'">'+label+'</a>').join('');
 for(const a of document.querySelectorAll('.header-menu a[href^="/biblioteca"],.mobile-nav a[href^="/biblioteca"]')){
 const mobile=!!a.closest('.mobile-nav'),panel=document.createElement('div');
 let trigger=a,box=a;
 panel.hidden=true;
 panel.id=mobile?'cmBooksMobile':'cmBooks';
 panel.innerHTML=(mobile?'<a href="/biblioteca">Biblioteca</a>':'')+links;
 if(mobile){panel.className='cm-book-popup';document.body.append(panel)}
 else if(a.parentElement.classList.contains('cm-library-menu')){
 box=a.parentElement;trigger=box.querySelector('button');
 panel.className='genre-menu-panel collection-menu-panel';box.append(panel);
 }else{
 box=document.createElement('div');box.className='genre-menu cm-movie-menu collection-menu cm-library-menu';
 a.before(box);trigger=document.createElement('button');trigger.type='button';trigger.className='header-link';
 trigger.setAttribute('aria-label','Categorías de Biblioteca');
 trigger.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
 panel.className='genre-menu-panel collection-menu-panel';box.append(a,trigger,panel);
 }
 trigger.setAttribute('aria-controls',panel.id);
 function show(on){panel.hidden=!on;trigger.setAttribute('aria-expanded',String(on));if(mobile&&on)panel.style.bottom=(innerHeight-a.closest('nav').getBoundingClientRect().top+6)+'px'}
 show(false);
 trigger.addEventListener('click',e=>{e.preventDefault();show(panel.hidden)});
 document.addEventListener('click',e=>{if(!box.contains(e.target))show(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){show(false);trigger.focus()}});
 }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

// Radio loads only on demand. Keep the bottom navigation and its slot count intact.
;(()=>{
 const nav=document.querySelector('.masthead .header-menu');
 if(!nav)return;
 const link=nav.querySelector('.cm-radios')||document.createElement('a');
 if(link.dataset.bound)return;
 link.dataset.bound='true';
 if(!link.isConnected){
 link.className='cm-radios';link.href='#radios';link.textContent='Radios';
 link.setAttribute('aria-label','Radios del Mundo');
 link.setAttribute('aria-haspopup','dialog');
 link.style.cssText='display:inline-flex!important;align-items:center;min-height:36px';
 const live=nav.querySelector('.cm-tv-link');
 if(live)live.after(link);else nav.append(link);
 }
 link.addEventListener('click',async e=>{
  e.preventDefault();e.stopPropagation();
  if(link.hasAttribute('aria-busy'))return;
  link.setAttribute('aria-busy','true');
  try{
   const {openRadio}=await import('/radios.js');
   let profile='';
   try{profile=localStorage.getItem('cm-progress-profile-v1')||''}catch{}
   openRadio({profile,returnTo:link});
  }catch{link.textContent='Reintentar radios'}
  finally{link.removeAttribute('aria-busy')}
 });
})();

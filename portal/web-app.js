'use strict';
(()=>{
 const ua=navigator.userAgent;
 if(!/Android.*Mobile|iPhone|iPod/i.test(ua)||/;\s*wv\b|WebView|Android TV|SmartTV|CineMATE|Version\/4\.0/i.test(ua))return;
 const standalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
 const nav=document.querySelector('.mobile-nav');
 if(nav){
  if(!nav.querySelector('a[href="/juegos.html"]')){
   const games=document.createElement('a');
   games.href='/juegos.html';
   games.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="7" width="18" height="11" rx="4"/><path d="M7 10v5m-2.5-2.5h5M15 11h.01M18 14h.01"/></svg>Juegos';
   nav.insertBefore(games,nav.querySelector('.cm-tv-link,.cm-mobile-account'));
  }
  const current=()=>{
   let page=location.pathname;
   if(/^\/(index|serie|series|peliculas|infantil|musica|documentales|juegos|tv|biblioteca)$/.test(page))page+='.html';
   if(page==='/index.html')page='/';
   if(page==='/serie.html'||page==='/el-puntero.html')page='/series.html';
   if(page.startsWith('/pelicula/'))page='/peliculas.html';
   for(const link of nav.querySelectorAll('a')){
    const path=link.getAttribute('href')==='#hero'?'/':link.pathname;
    if(path===page&&!link.classList.contains('cm-mobile-account'))link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
    link.querySelector('svg')?.setAttribute('aria-hidden','true');
   }
  };
  current();window.addEventListener('popstate',current);window.addEventListener('cinemate:detail',current);
  nav.classList.add('cm-web-nav');
 }
 const style=document.createElement('style');
 style.textContent=`
 @media (max-width:600px) and (orientation:portrait){
  .cinema .mobile-nav.cm-web-nav{grid-template-columns:repeat(6,minmax(0,1fr));padding-bottom:calc(8px + env(safe-area-inset-bottom))!important}
  .cinema .mobile-nav.cm-web-nav>a{box-sizing:border-box;min-height:44px;min-width:0;flex:1 1 0;justify-content:center;align-items:center;touch-action:manipulation}
  .cinema .mobile-nav.cm-web-nav>a:not([aria-current]){color:#d4e5e6!important}
  .cinema .mobile-nav.cm-web-nav>a[aria-current]{color:#e7c58b!important;font-weight:700}
  .cinema .mobile-nav.cm-web-nav>a:focus-visible{outline:2px solid #e7c58b;outline-offset:1px}
 }
 #cmHomeShortcut{display:block;margin:4px auto;padding:10px 14px;min-height:44px;border:0;background:transparent;color:#e7c58b;font:600 14px/1.4 system-ui}
 #cmHomeShortcut[hidden],body:is(.film-detail,.cm-search-view) #cmHomeShortcut{display:none}
 #cmInstallHelp{background:#111b23;color:#f8f5ed;border:1px solid #ffffff38;padding:22px;border-radius:18px;width:min(86vw,360px);box-sizing:border-box;font:16px/1.5 system-ui}
 #cmInstallHelp::backdrop{background:#000b}
 #cmInstallHelp h2{font:700 22px/1.2 Georgia;color:#e7c58b;margin:0}
 #cmInstallHelp button{width:100%;background:#e7c58b;color:#101114;border:0;border-radius:24px;min-height:44px;font:650 16px system-ui}
 `;
 document.head.append(style);
 const button=document.getElementById('cmHomeShortcut');
 if(!button||standalone())return;
 let install=null;
 button.hidden=false;
 window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();install=event;
 });
 window.addEventListener('appinstalled',()=>{install=null;button.hidden=true});
 window.addEventListener('pageshow',()=>{if(standalone())button.hidden=true});
 button.onclick=async()=>{
  if(install){
   const request=install;install=null;
   try{await request.prompt();if((await request.userChoice).outcome==='accepted')button.hidden=true;return}catch{}
  }
  const help=document.getElementById('cmInstallHelp');
  const message=/iPhone|iPod/i.test(ua)
   ?'Abrí CineMATE en Safari, tocá Compartir y elegí «Agregar a pantalla de inicio». Si aparece «Abrir como app web», activalo y tocá Agregar.'
   :'Abrí CineMATE en Chrome y tocá el menú de tres puntos. Elegí «Agregar a la pantalla principal» o «Instalar aplicación» y confirmá.';
  if(!help?.showModal){alert(message);return}
  help.querySelector('p').textContent=message;
  help.showModal();
 };
})();

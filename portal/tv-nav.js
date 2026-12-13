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

'use strict';
(()=>{
 const ua=navigator.userAgent;
 if(/Android TV|SmartTV|GoogleTV|CineMATE-TV/i.test(ua))return;
 const phone=/Android.*Mobile|iPhone|iPod/i.test(ua)&&!/;\s*wv\b|WebView|CineMATE|Version\/4\.0/i.test(ua);
 if(!phone&&!document.body.hasAttribute('data-catalog-nav'))return;
 const net=navigator.connection;
 const save=!!net?.saveData||/^(slow-)?2g$/.test(net?.effectiveType);
 const light=save||navigator.deviceMemory<=2||navigator.hardwareConcurrency<=4;
 const route=()=>location.pathname+location.search+location.hash;
 const rails=()=>Array.from(document.querySelectorAll('.shelf-rail'));
 const field=()=>document.querySelector('#seriesSearch,#collectionSearch,#search');
 const snapshot=()=>({url:route(),y:scrollY,x:rails().map(r=>r.scrollLeft),query:field()?.value||'',
  count:document.querySelectorAll('#grid>.film,#collectionGrid>.film').length});
 let generation=0,stopRestore=null;
 function restore(state){
  stopRestore?.();
  const id=++generation;
  let frame=0,settle=0,first=true;
  const viewport=window.visualViewport;
  const apply=()=>{
   frame=0;
   if(stopRestore!==cleanup||generation!==id||state.url!==route()){cleanup();return}
   let adjusted=false;
   rails().forEach((rail,i)=>{
    if(state.x[i]!=null&&Math.abs(rail.scrollLeft-state.x[i])>1){rail.scrollTo({left:state.x[i],behavior:'instant'});adjusted=true}
   });
   if(Math.abs(scrollY-state.y)>1){window.scrollTo({top:state.y,behavior:'instant'});adjusted=true}
   if(adjusted||first)window.dispatchEvent(new Event('cinemate:scroll-adjusted'));
   first=false;
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(apply)};
  function cleanup(){
   if(frame)cancelAnimationFrame(frame);frame=0;clearTimeout(settle);
   window.removeEventListener('resize',schedule);
   window.removeEventListener('orientationchange',schedule);
   document.removeEventListener('fullscreenchange',schedule);
   document.removeEventListener('webkitfullscreenchange',schedule);
   viewport?.removeEventListener('resize',schedule);
   if(stopRestore===cleanup)stopRestore=null;
  }
  // Exiting fullscreen may restore the portrait viewport several frames later.
  // Retry only during this bounded transition, and cancel on intentional input.
  stopRestore=cleanup;
  window.addEventListener('resize',schedule,{passive:true});
  window.addEventListener('orientationchange',schedule,{passive:true});
  document.addEventListener('fullscreenchange',schedule);
  document.addEventListener('webkitfullscreenchange',schedule);
  viewport?.addEventListener('resize',schedule,{passive:true});
  apply();
  settle=setTimeout(()=>{if(frame)cancelAnimationFrame(frame);apply();cleanup()},1400);
 }
 // Keep the live grid when a movie is a same-document history entry.
 let previous=null;
 function remember(){
  previous=snapshot();saveList();
  return {cmFromCatalog:true};
 }
 function resume(){
  if(!previous||previous.url!==route())return false;
  const saved=previous;previous=null;
  restore(saved);return true;
 }
 // Preserve a list reached through a regular link even if the browser evicts it.
 function saveList(){
  const list=snapshot();
  try{history.replaceState({...history.state,cmList:list},'',location.href)}catch{}
 }
 const saved=history.state?.cmList;
 let pending=saved?.url===route()?saved:null;
 if(pending&&field())field().value=pending.query;
 function restoreList(){
  if(!pending||pending.url!==route())return;
  const state=pending;pending=null;
  restore(state);
 }
 function cancel(){generation++;stopRestore?.();pending=null}
 window.addEventListener('pageshow',e=>{if(e.persisted&&history.state?.cmList?.url===route())restore(history.state.cmList)});
 window.addEventListener('wheel',cancel,{passive:true});
 document.addEventListener('input',cancel,true);
 // On desktop keep the existing rendering and input behavior. Only share
 // list restoration when the browser rebuilds a document on Back.
 if(!phone){
  const grid=document.querySelector('#grid,#collectionGrid');
  if(!grid)return;
  window.CineMATEListHistory={remember,resume,saveList,restore};
  document.addEventListener('pointerdown',cancel,{capture:true,passive:true});
  document.addEventListener('keydown',cancel,true);
  document.addEventListener('click',event=>{
   const link=event.target.closest('a[href]');
   if(link&&!link.target&&link.origin===location.origin&&!event.defaultPrevented&&
      !event.ctrlKey&&!event.metaKey&&!document.body.classList.contains('film-detail')&&
      !document.querySelector('#collectionDetail:not([hidden])'))saveList();
  },true);
  if(pending){
   const ready=new MutationObserver(()=>{
    if(!pending||grid.querySelector('.film,.catalog-shelf,.series-card')){
     ready.disconnect();restoreList();
    }
   });
   ready.observe(grid,{childList:true,subtree:true});
   window.addEventListener('pagehide',()=>ready.disconnect(),{once:true});
  }
  return;
 }
 const targets='.poster,.film,.series-card,.episode-card,.collection-episode-card,.shelf-rail a,.shelf-category-link,.shelf-all,#cmPhoneTitle .pt-sheet :is(a,button),#cmPhoneTitle .pt-actions button';
 let touch=null;
 document.addEventListener('pointerdown',e=>{
  cancel();touch=null;
  if(!e.isPrimary||e.pointerType!=='touch')return;
  const target=e.target.closest(targets);
  if(target)touch={target,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
 },{capture:true,passive:true});
 function track(e){
  if(touch?.id!==e.pointerId)return;
  if(e.type==='pointercancel'||Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>12)touch.moved=true;
  if(e.type!=='pointermove')touch.until=performance.now()+500;
 }
 for(const type of ['pointermove','pointerup','pointercancel'])document.addEventListener(type,track,{capture:true,passive:true});
 document.addEventListener('click',e=>{
  const t=touch;touch=null;
  if(t?.moved&&e.detail&&performance.now()<=t.until&&t.target.contains(e.target)){
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  const link=e.target.closest('a[href]');
  if(!link||link.target||e.defaultPrevented||e.ctrlKey||e.metaKey||link.origin!==location.origin||!document.querySelector('#grid,#collectionGrid'))return;
  if(!document.body.classList.contains('film-detail')&&!document.querySelector('#cmPhoneTitle[open]'))saveList();
 },true);
 function backToList(){
  if(history.state?.cmKidsDetail){history.back();return true}
  if(!document.referrer||history.length<2)return false;
  const from=new URL(document.referrer);
  if(from.origin!==location.origin||!/^\/(?:(?:index|series|peliculas|infantil|documentales|musica)(?:\.html)?)?$/.test(from.pathname)||from.searchParams.has('id'))return false;
  history.back();return true;
 }
 window.CineMATEMobileCatalog={save,light,remember,resume,restore,saveList,restoreList,backToList,
  get count(){return pending?.count||0}};
})();

'use strict';
(()=>{
 const ua=navigator.userAgent;
 if(navigator.standalone||matchMedia('(display-mode: standalone)').matches||/;\s*wv\b|WebView|Android TV|SmartTV|GoogleTV|CineMATE|Version\/4\.0/i.test(ua)||!(/Android.*Mobile/i.test(ua)||/iPhone|iPod/i.test(ua)))return;
 const net=navigator.connection;
 const save=!!net?.saveData||/^(slow-)?2g$/.test(net?.effectiveType);
 const light=save||navigator.deviceMemory<=2||navigator.hardwareConcurrency<=4;
 const route=()=>location.pathname+location.search+location.hash;
 const rails=()=>Array.from(document.querySelectorAll('.shelf-rail'));
 const field=()=>document.querySelector('#seriesSearch,#collectionSearch');
 const snapshot=()=>({url:route(),y:scrollY,x:rails().map(r=>r.scrollLeft),query:field()?.value||'',
  count:document.querySelectorAll('#grid>.film,#collectionGrid>.film').length});
 let generation=0;
 function restore(state){
  const id=++generation;
  const apply=()=>{
   if(generation!==id||state.url!==route())return;
   rails().forEach((rail,i)=>{if(state.x[i]!=null&&rail.scrollLeft!==state.x[i])rail.scrollTo({left:state.x[i],behavior:'instant'})});
   if(Math.abs(scrollY-state.y)>1)window.scrollTo({top:state.y,behavior:'instant'});
   window.dispatchEvent(new Event('cinemate:scroll-adjusted'));
  };
  requestAnimationFrame(()=>{apply();requestAnimationFrame(apply)});
 }
 // Keep the live grid when a movie is a same-document history entry.
 let previous=null;
 function remember(){
  previous=snapshot();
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
 function cancel(){generation++;pending=null}
 window.addEventListener('pageshow',e=>{if(e.persisted&&history.state?.cmList?.url===route())restore(history.state.cmList)});
 window.addEventListener('wheel',cancel,{passive:true});
 document.addEventListener('input',cancel,true);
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
  if(!document.referrer||history.length<2)return false;
  const from=new URL(document.referrer);
  if(from.origin!==location.origin||!/^\/(?:index\.html|series\.html|peliculas\.html|(?:infantil|documentales|musica)\.html)?$/.test(from.pathname)||from.searchParams.has('id'))return false;
  history.back();return true;
 }
 window.CineMATEMobileCatalog={save,light,remember,resume,restore,saveList,restoreList,backToList,
  get count(){return pending?.count||0}};
})();

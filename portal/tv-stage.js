'use strict';
(()=>{
 const root=document.documentElement;
 const find=selector=>document.querySelector(selector);
 const movie=location.pathname.startsWith('/pelicula/');
 const series=/^\/serie(?:\.html)?$/.test(location.pathname);
 const live=location.pathname.startsWith('/canal/');
 let started=false,leaving=false,installed=false;
 const startedAt=Date.now();
 function leave(){
  if(leaving)return true;
  leaving=true;
  root.classList.remove('tvReady','tvFailed');
  // Back through the local player states, keeping the catalog entry and scroll position.
  const ref=new URL(document.referrer||'/',location.origin);
  if(ref.origin===location.origin&&/^\/sala-tv(?:\.html)?\/?$/.test(ref.pathname)){
   history.back();
  }else location.replace('/sala-tv');
  return true;
 }
 window.addEventListener('popstate',()=>{if(leaving)history.back()});
 function install(){
  if(installed||typeof window.cmAndroidTVBack!=='function')return;
  const back=window.cmAndroidTVBack;
  window.cmAndroidTVBack=()=>{
   if(find('dialog[open],.tv-sidebar.is-open,#centralGuide:not([hidden]),.cm-web-shield:not([hidden]),.cm-app-lock-shield:not([hidden])'))return back();
   return leave();
  };
  installed=true;
 }
 function check(){
  if(leaving)return;
  install();
  const player=find(live?'#tvTheater.tv-expanded':'.cm-tv-playing');
  const manual=movie&&find('#screen>iframe[data-toky-preview]');
  if((player||manual)&&installed){
   root.classList.add('tvReady');
   if(manual)manual.focus();
   root.classList.remove('tvFailed');
   clearInterval(timer);
   return;
  }
  if(!started&&(movie||series)){
   const go=find(movie?'.player-cover-play:enabled':'#playSeries:enabled');
   if(go&&go.getClientRects().length){started=true;go.click()}
  }
  if(Date.now()-startedAt>22000){
   root.classList.add('tvFailed');
   clearInterval(timer);
   if(!installed)window.cmAndroidTVBack=leave;
  }
 }
 const timer=setInterval(check,80);
 window.addEventListener('pagehide',()=>clearInterval(timer));
 window.addEventListener('pageshow',e=>{if(e.persisted)location.replace('/sala-tv')});
})();

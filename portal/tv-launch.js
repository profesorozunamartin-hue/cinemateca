'use strict';
(()=>{
 const root=document.documentElement;
 let card;
 function clear(){
  card?.remove();card=null;
  root.classList.remove('cm-launching');
 }
 function show(info){
  if(!info?.title||card)return;
  card=document.createElement('div');
  card.id='cmLaunch';
  card.setAttribute('role','status');
  card.setAttribute('aria-label','Cargando '+info.title);
  card.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#101620;color:white;text-align:center;overflow:hidden';
  const view=card.attachShadow({mode:'open'});
  view.innerHTML=`<style>
   .art,.shade{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 37%}
   .shade{background:linear-gradient(#09101bb3,#09101b66 35%,#09101be8 83%,#09101b)}
   .brand,.loading,.details{position:absolute;left:6%;right:6%}
   .brand{top:5%;font:bold 1.55vw Arial;letter-spacing:.12em}
   .loading{top:15%;font:bold 2vw Georgia;color:#ffe7bb}
   .loading img{display:block;width:38vh;height:38vh;object-fit:contain;margin:0 auto 2vh}
   i{font-style:normal;animation:pulse 1.2s infinite}
   i+i{animation-delay:.2s}i+i+i{animation-delay:.4s}
   @keyframes pulse{0%,65%,100%{opacity:.22}35%{opacity:1}}
   .details{bottom:6%;text-shadow:0 2px 6px #000}
   .title,.summary,.meta{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
   .title{font:bold 2.5vw/1.1 Georgia}
   .meta{font:bold 1.2vw/1.3 Arial;-webkit-line-clamp:1}
   .summary{font:1.25vw/1.35 Arial;color:#e4e9ed;max-width:72vw;margin:auto}
   .meta:not(:empty),.summary:not(:empty){margin-top:1.1vh}
  </style><div class="shade"></div><div class="brand">CineMATE</div>
  <div class="loading"><img alt="" src="/mate-transparent-hd.webp">Cargando<i>.</i><i>.</i><i>.</i></div>
  <div class="details"><div class="title"></div><div class="meta"></div><div class="summary"></div></div>`;
  view.querySelector('img').onerror=function(){this.onerror=null;this.src='/mate-transparent-icon.webp'};
  for(const field of ['title','meta','summary'])view.querySelector('.'+field).textContent=info[field]||'';
  if(info.art){
   const image=new Image();image.className='art';image.alt='';
   image.onerror=()=>image.remove();image.src=info.art;view.prepend(image)
  }
  root.classList.add('cm-launching');
  root.append(card);
 }
 // The player may know the running time or synopsis missing from the TV feed.
 function complete(cover){
  if(!card||!cover)return;
  const meta=card.shadowRoot.querySelector('.meta');
  const duration=cover.querySelector('.player-cover-details p')?.textContent.match(/\b\d+ min\b/)?.[0];
  if(duration&&!meta.textContent.includes(duration))meta.textContent=[meta.textContent,duration].filter(Boolean).join(' · ');
  const summary=card.shadowRoot.querySelector('.summary');
  if(!summary.textContent)summary.textContent=cover.querySelector('.cm-title-summary')?.textContent||'';
 }
 window.cmLaunch={show,clear,complete};
 if(new URLSearchParams(location.search).get('cmSala')!=='1')return;
 try{
  const saved=JSON.parse(sessionStorage.getItem('cm-tv-play'));
  const path=location.pathname.replace(/\.html$/,'');
  if(saved?.path?.replace(/\.html$/,'')===path&&saved.cover?.itemId===new URLSearchParams(location.search).get('id')){
   show(saved.cover)
  }
 }catch{}
})();

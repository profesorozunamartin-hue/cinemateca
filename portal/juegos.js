'use strict';
(()=>{
const $=id=>document.getElementById(id),grid=$('gameGrid'),screen=$('gameScreen'),status=$('gameStatus');
const demo={id:'lj65',title:'LJ65',system:'Nintendo NES',core:'nes',genre:'Puzzle',urls:['https://raw.githubusercontent.com/bfirsh/jsnes/main/roms/lj65/lj65.nes','https://cdn.jsdelivr.net/gh/bfirsh/jsnes@main/roms/lj65/lj65.nes']};
const freeGames=[['pixel-viper','Pixel Viper','Acción','#136b55'],['thwaite','Thwaite','Acción','#a24f34'],['croom','Concentration Room','Puzzle','#536caa'],['robotfindskitten','Robot Finds Kitten','Aventura','#6d487e'],['rhde','RHDE: Furniture Fight','Estrategia','#a37435'],['2048','2048','Puzzle','#427d76']].map(([id,title,genre,color])=>({id,title,genre,color,system:'Nintendo NES',core:'nes',urls:['https://raw.githubusercontent.com/jimmykurc/nes-web-emu/main/roms/'+id+'.nes','https://cdn.jsdelivr.net/gh/jimmykurc/nes-web-emu@main/roms/'+id+'.nes']}));demo.color='#314c85';
let games=[demo,...freeGames],selected=null,browser=null,blobUrl=null,loadId=0,corePromise=null,demoPromise=null,art=null,renderLimit=96;
const text=(tag,value,cls)=>{const node=document.createElement(tag);node.textContent=value;if(cls)node.className=cls;return node};
const message=(value,error=false)=>{status.textContent=value;status.classList.toggle('game-error',error)};
function script(src){return new Promise((resolve,reject)=>{const el=document.createElement('script');el.src=src;el.onload=resolve;el.onerror=()=>{el.remove();reject(new Error('No se pudo descargar el emulador'))};document.head.append(el)})}
async function getCore(){
 if(window.jsnes?.Browser)return window.jsnes;
 if(!corePromise)corePromise=(async()=>{for(const url of ['https://cdn.jsdelivr.net/npm/jsnes@2/dist/jsnes.min.js','https://unpkg.com/jsnes@2/dist/jsnes.min.js']){try{await script(url);if(window.jsnes?.Browser)return window.jsnes}catch(_){}}throw new Error('No se pudo cargar JSNES. Revisá la conexión y volvé a intentar.')})().catch(e=>{corePromise=null;throw e});
 return corePromise
}
function validNES(bytes){return bytes.length>=16&&bytes[0]===78&&bytes[1]===69&&bytes[2]===83&&bytes[3]===26}
const romCache=new Map();
async function getROM(g){if(g.file)return new Uint8Array(await g.file.arrayBuffer());if(!romCache.has(g.id)){const p=(async()=>{for(const url of g.urls||[]){try{const r=await fetch(url);if(!r.ok)continue;const b=new Uint8Array(await r.arrayBuffer());if(validNES(b))return b}catch(_){}}throw Error('No se pudo cargar el juego. Volvé a intentar.')})().catch(e=>{romCache.delete(g.id);throw e});romCache.set(g.id,p)}return romCache.get(g.id)}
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
function render(){
 const term=$('gameSearch').value.trim().toLocaleLowerCase('es');const visible=games.filter(g=>[g.title,g.system,g.genre].join(' ').toLocaleLowerCase('es').includes(term));grid.replaceChildren();
 for(const g of visible.slice(0,renderLimit)){
  const card=text('article','','film'),poster=text('div','','poster game-poster'),details=text('div','','details');
  poster.setAttribute('role','button');poster.tabIndex=0;poster.setAttribute('aria-label','Jugar: '+g.title);poster.append(text('span',g.title,'game-name'));
  {const img=document.createElement('img');img.src=cover(g);img.alt='';img.loading='lazy';img.decoding='async';poster.append(img)}
  const go=()=>play(g);poster.onclick=go;poster.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}};
  details.append(text('h3',g.title));const button=text('button','Jugar');button.type='button';button.onclick=go;details.append(button);card.append(poster,details);grid.append(card)
 }
 if(!visible.length)grid.append(text('p','No se encontraron juegos.','muted'));
 if(visible.length>renderLimit){const more=text('button','Ver más juegos','shelf-all');more.type='button';more.onclick=()=>{renderLimit+=96;render()};grid.append(more)}
}
function clean(){loadId++;if(browser){try{browser.destroy()}catch(_){}browser=null}screen.replaceChildren();if(blobUrl){URL.revokeObjectURL(blobUrl);blobUrl=null}$('gameTouch').hidden=true;$('gameKeys').hidden=true}
async function play(g){
 clean();const id=loadId;selected=g;document.documentElement.classList.add('cm-game-open');document.body.classList.add('cm-game-open');$('gamePlayer').classList.remove('cm-controls-hidden');$('gameTitle').textContent=g.title;$('gameCatalog').hidden=true;$('gamePlayer').hidden=false;window.scrollTo(0,0);message('Cargando juego…');
 try{
  if(g.core==='nes'){
   const bytes=await getROM(g);
   if(!validNES(bytes))throw Error('El archivo no tiene una cabecera NES válida.');
   const js=await getCore();if(id!==loadId)return;
   browser=new js.Browser({container:screen,onError:e=>{if(id===loadId)message('Error del emulador: '+(e?.message||String(e)),true)}});
   browser.loadROM(bytes);$('gameTouch').hidden=false;$('gameKeys').hidden=false;message('');screen.tabIndex=0;screen.focus({preventScroll:true});requestAnimationFrame(()=>browser?.fitInParent());showControls();
  }else{
   let file=g.file;if(!file&&g.urls?.length){const response=await fetch(g.urls[0],{credentials:'same-origin'});if(!response.ok)throw Error('No se pudo cargar el juego privado.');file=await response.blob()}
   if(id!==loadId)return;
   if(!file)throw Error('Este juego todavía no está disponible.');
   blobUrl=URL.createObjectURL(file);
   const f=document.createElement('iframe');f.allow='autoplay; fullscreen; gamepad';f.title=g.title;f.allowFullscreen=true;
   const cfg=JSON.stringify(blobUrl);
   f.srcdoc='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,#game{margin:0;width:100%;height:100%;background:#000}</style></head><body><div id="game"></div><script>window.EJS_player="#game";window.EJS_core="snes";window.EJS_gameUrl='+cfg+';window.EJS_pathtodata="https://cdn.emulatorjs.org/stable/data/";window.EJS_startOnLoaded=true;window.EJS_onGameStart=function(){parent.postMessage({cmGameStart:true},location.origin==="null"?"*":location.origin)};<\/script><script src="https://cdn.emulatorjs.org/stable/data/loader.js" onerror="document.getElementById(\'game\').textContent=\'No se pudo cargar EmulatorJS\'"><\/script></body></html>';
   screen.append(f);message('Cargando juego…')
  }
 }catch(e){if(id===loadId)message(e.message||String(e),true)}
}
window.addEventListener('message',e=>{const f=screen.querySelector('iframe');if(f&&e.source===f.contentWindow&&e.data?.cmGameStart)message('')});
$('gameBack').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});clearTimeout(hideTimer);clean();selected=null;document.documentElement.classList.remove('cm-game-open');document.body.classList.remove('cm-game-open');$('gamePlayer').classList.remove('cm-controls-hidden');$('gamePlayer').hidden=true;$('gameCatalog').hidden=false;message('');window.scrollTo(0,0)};
$('gameRestart').onclick=()=>{if(selected)play(selected)};
$('gameFull').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('gamePlayer').requestFullscreen()}catch(e){message('El dispositivo no permite pantalla completa desde este navegador.',true)}};
let hideTimer;
function showControls(){if(!selected)return;const player=$('gamePlayer');player.classList.remove('cm-controls-hidden');clearTimeout(hideTimer);if(!matchMedia('(pointer:coarse)').matches)hideTimer=setTimeout(()=>{if(selected&&!player.querySelector('.game-heading :focus-visible,.game-tools :focus-visible'))player.classList.add('cm-controls-hidden')},6000)}
$('gamePlayer').addEventListener('pointermove',showControls,{passive:true});$('gamePlayer').addEventListener('pointerdown',showControls,{passive:true});$('gamePlayer').addEventListener('focusin',showControls);
window.addEventListener('resize',()=>browser?.fitInParent());document.addEventListener('fullscreenchange',()=>{browser?.fitInParent();showControls()});
const gameKeys=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Enter','x','z','X','Z','Shift','Control']);
window.addEventListener('keydown',e=>{if(!selected)return;if(e.key==='Escape'){showControls();return}if(gameKeys.has(e.key)&&!e.target.closest?.('button'))e.preventDefault()},{capture:true});
for(const button of $('gameTouch').querySelectorAll('button[data-key]')){
 const handle=(down,e)=>{e.preventDefault();if(!browser)return;const k=window.jsnes.Controller['BUTTON_'+button.dataset.key];if(down){try{button.setPointerCapture(e.pointerId)}catch(_){}browser.nes.buttonDown(1,k)}else browser.nes.buttonUp(1,k)};
 button.addEventListener('pointerdown',e=>handle(true,e));for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,e=>handle(false,e));
}
$('gameSearch').addEventListener('input',()=>{renderLimit=96;render()});
$('gameImport').onclick=()=>$('gameFiles').click();
$('gameFiles').addEventListener('change',()=>{
 const known=new Set(games.filter(g=>g.file).map(g=>g.file.name+'|'+g.file.size));
 for(const file of $('gameFiles').files){const ext=file.name.split('.').pop().toLowerCase();if(!['nes','smc','sfc'].includes(ext))continue;const key=file.name+'|'+file.size;if(known.has(key))continue;known.add(key);games.push({id:'local-'+games.length,title:file.name.replace(/\.(nes|smc|sfc)$/i,''),system:ext==='nes'?'Nintendo NES':'Super Nintendo',core:ext==='nes'?'nes':'snes',file})}
 $('gameFiles').value='';renderLimit=96;$('gameSearch').value='';render()
});
const catalogStatus=document.createElement('p');
catalogStatus.className='muted';
catalogStatus.setAttribute('role','status');
$('gameSearch').after(catalogStatus);
const retry=document.createElement('button');
retry.type='button';retry.className='shelf-all';retry.textContent='Reintentar cargar juegos';retry.hidden=true;
catalogStatus.after(retry);
let loadingCatalog=false;
async function loadCatalog(){
 if(loadingCatalog)return;
 loadingCatalog=true;retry.hidden=true;catalogStatus.textContent='Cargando catálogo de juegos…';
 try{
  const res=await fetch('/api/retro',{credentials:'omit',cache:'no-store',headers:{Accept:'application/json'}});
  if(!res.ok)throw Error('HTTP '+res.status);
  const data=await res.json();
  if(!Array.isArray(data.games))throw Error('Respuesta inválida');
  const seen=new Set(games.map(g=>g.id));
  let count=0;
  for(const g of data.games){
   if(!g.id||typeof g.title!=='string'||!['nes','snes'].includes(g.core)||typeof g.url!=='string'||!g.url.startsWith('/api/retro?rom='))continue;
   count++;
   if(seen.has(g.id))continue;
   seen.add(g.id);games.push({...g,urls:[g.url]});
  }
  render();
  catalogStatus.textContent=count.toLocaleString('es-AR')+' juegos de la colección · '+games.length.toLocaleString('es-AR')+' disponibles';
 }catch(e){catalogStatus.textContent='No se pudo cargar el catálogo ('+(e.message||'error de conexión')+').';retry.hidden=false}
 finally{loadingCatalog=false}
}
retry.onclick=loadCatalog;
render();
loadCatalog();
})();
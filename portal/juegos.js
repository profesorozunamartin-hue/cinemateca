'use strict';
(()=>{
const $=id=>document.getElementById(id),grid=$('gameGrid'),screen=$('gameScreen'),status=$('gameStatus');
const demo={id:'lj65',title:'LJ65',system:'Nintendo NES',core:'nes',genre:'Puzzle',urls:['https://raw.githubusercontent.com/bfirsh/jsnes/main/roms/lj65/lj65.nes','https://cdn.jsdelivr.net/gh/bfirsh/jsnes@main/roms/lj65/lj65.nes']};
let games=[demo],selected=null,browser=null,blobUrl=null,loadId=0,corePromise=null,demoPromise=null,art=null,renderLimit=96;
const text=(tag,value,cls)=>{const node=document.createElement(tag);node.textContent=value;if(cls)node.className=cls;return node};
const message=(value,error=false)=>{status.textContent=value;status.classList.toggle('game-error',error)};
function script(src){return new Promise((resolve,reject)=>{const el=document.createElement('script');el.src=src;el.onload=resolve;el.onerror=()=>{el.remove();reject(new Error('No se pudo descargar el emulador'))};document.head.append(el)})}
async function getCore(){
 if(window.jsnes?.Browser)return window.jsnes;
 if(!corePromise)corePromise=(async()=>{for(const url of ['https://cdn.jsdelivr.net/npm/jsnes@2/dist/jsnes.min.js','https://unpkg.com/jsnes@2/dist/jsnes.min.js']){try{await script(url);if(window.jsnes?.Browser)return window.jsnes}catch(_){}}throw new Error('No se pudo cargar JSNES. Revisá la conexión y volvé a intentar.')})().catch(e=>{corePromise=null;throw e});
 return corePromise
}
function validNES(bytes){return bytes.length>=16&&bytes[0]===78&&bytes[1]===69&&bytes[2]===83&&bytes[3]===26}
async function getDemo(){
 if(!demoPromise)demoPromise=(async()=>{for(const url of demo.urls){try{const r=await fetch(url);if(!r.ok)continue;const b=new Uint8Array(await r.arrayBuffer());if(validNES(b))return b}catch(_){}}throw new Error('La ROM de prueba no está disponible en su fuente.')})().catch(e=>{demoPromise=null;throw e});
 return demoPromise
}
function render(){
 const term=$('gameSearch').value.trim().toLocaleLowerCase('es');const visible=games.filter(g=>[g.title,g.system,g.genre].join(' ').toLocaleLowerCase('es').includes(term));grid.replaceChildren();
 for(const g of visible.slice(0,renderLimit)){
  const card=text('article','','film'),poster=text('div','','poster game-poster'),details=text('div','','details');
  poster.setAttribute('role','button');poster.tabIndex=0;poster.setAttribute('aria-label','Jugar: '+g.title);poster.append(text('span',g.title,'game-name'));
  if(g.id==='lj65'&&art){const img=document.createElement('img');img.src=art;img.alt='';img.style.objectFit='contain';img.style.background='#090b10';poster.append(img)}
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
   const bytes=g.file?new Uint8Array(await g.file.arrayBuffer()):await getDemo();
   if(!validNES(bytes))throw Error('El archivo no tiene una cabecera NES válida.');
   const js=await getCore();if(id!==loadId)return;
   browser=new js.Browser({container:screen,onError:e=>{if(id===loadId)message('Error del emulador: '+(e?.message||String(e)),true)}});
   browser.loadROM(bytes);$('gameTouch').hidden=false;$('gameKeys').hidden=false;message('');screen.tabIndex=0;screen.focus({preventScroll:true});requestAnimationFrame(()=>browser?.fitInParent());showControls();
  }else{
   if(!g.file)throw Error('Este juego todavía no está disponible.');
   blobUrl=URL.createObjectURL(g.file);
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
render();
// The demo thumbnail is a real emulated frame; failure leaves a plain title, never a fabricated cover.
(async()=>{try{const bytes=await getDemo(),js=await getCore();let frame;const nes=new js.NES({emulateSound:false,onFrame:f=>{frame=f}});nes.loadROM(bytes);for(let n=0;n<90;n++)nes.frame();if(!frame)return;const canvas=document.createElement('canvas');canvas.width=256;canvas.height=240;const ctx=canvas.getContext('2d'),im=ctx.createImageData(256,240);for(let i=0;i<frame.length;i++){const p=frame[i],j=i*4;im.data[j]=p&255;im.data[j+1]=(p>>8)&255;im.data[j+2]=(p>>16)&255;im.data[j+3]=255}ctx.putImageData(im,0,0);art=canvas.toDataURL('image/png');if(!selected)render()}catch(_){}})();
})();
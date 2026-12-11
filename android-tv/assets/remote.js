(()=>{
if(window.cmAndroidTVKey)return;
const viewport=document.querySelector('meta[name=viewport]');if(viewport)viewport.content='width=1280, initial-scale=1';
const style=document.createElement('style');style.textContent=':focus-visible,.cm-tv-remote-focus{outline:3px solid #e2c18a!important;outline-offset:2px!important}';document.head.append(style);
const $=id=>document.getElementById(id);
function shown(x){if(!x||x.disabled||x.closest('[hidden],[aria-hidden=true]'))return false;const s=getComputedStyle(x),r=x.getBoundingClientRect();return s.visibility!=='hidden'&&s.display!=='none'&&r.width>0&&r.height>0;}
function mark(x){if(!x)return;document.querySelectorAll('.cm-tv-remote-focus').forEach(y=>y.classList.remove('cm-tv-remote-focus'));x.classList.add('cm-tv-remote-focus');x.focus({preventScroll:true});x.scrollIntoView({block:'nearest',inline:'nearest'});}
function reveal(){const t=$('tvTheater');if(t?.classList.contains('tv-controls-hidden'))$('tvReveal')?.click();else if(t)t.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',bubbles:true}));}
function candidates(){const guide=$('centralGuide'),side=document.querySelector('.tv-sidebar.is-open');const panel=shown(guide)?guide:shown(side)?side:document;return [...panel.querySelectorAll('button,a[href],input,select,[tabindex="0"]')].filter(x=>x.id!=='tvReveal'&&shown(x)&&(!x.closest('.tv-remote')||!$('tvTheater')?.classList.contains('tv-controls-hidden')));}
window.cmAndroidTVKey=function(key){
 const t=$('tvTheater');if(key==='channelUp'||key==='channelDown'){reveal();$(key==='channelUp'?'tvNext':'tvPrevious')?.click();return true;}
 if(key==='menu'){reveal();$('tvMobileChannels')?.click();const a=candidates();mark(a.find(x=>x.closest('.tv-channel.active'))||a[0]);return true;}
 const hidden=t?.classList.contains('tv-controls-hidden');reveal();
 let list=candidates(),active=document.activeElement;if(hidden||!list.includes(active)){const first=t?.classList.contains('tv-expanded')?list.find(x=>x.id==='tvMobileChannels')||list.find(x=>x.id==='tvPower'):list.find(x=>x.closest('.tv-channel.active'));mark(first||list[0]);return true;}
 if(key==='ok'){if(active.matches('input,select')){active.focus();active.click();}else active.click();return true;}
 const a=active.getBoundingClientRect(),cx=a.left+a.width/2,cy=a.top+a.height/2;let best=null,score=Infinity;
 for(const x of list){if(x===active)continue;const r=x.getBoundingClientRect(),dx=r.left+r.width/2-cx,dy=r.top+r.height/2-cy,main=key==='left'?-dx:key==='right'?dx:key==='up'?-dy:dy,cross=key==='left'||key==='right'?Math.abs(dy):Math.abs(dx);if(main<2)continue;const s=main+cross*3+cross*cross/(main+1);if(s<score){score=s;best=x;}}
 if(best)mark(best);return true;
};
window.cmAndroidTVBack=function(){const guide=$('centralGuide');if(shown(guide)){$('cmGuideClose')?.click();return true;}if(document.querySelector('.tv-sidebar.is-open')){$('tvMobileClose')?.click();return true;}if($('tvTheater')?.classList.contains('tv-expanded')){$('tvFullscreen')?.click();return true;}return false;};
})();
(()=>{
'use strict';
if(window===top||location.origin!=='https://drive.google.com'||!/^\/file\/d\/[\w-]+\/preview\/?$/.test(location.pathname)||window.__cmTvDriveInstalled)return;
window.__cmTvDriveInstalled=true;
const origin='https://cinemateca.pages.dev',flag='data-cm-tv-drive-quiet';
const css='html['+flag+'] :is(.ytp-chrome-bottom,.ytp-chrome-top,.ytp-gradient-bottom,.ytp-gradient-top,.ytp-chrome-top-buttons,.ytp-progress-bar-container,.ytp-tooltip,.ytp-bezel,.vjs-control-bar,.plyr__controls,.mejs__controls){opacity:0!important;pointer-events:none!important;visibility:hidden!important}html['+flag+'] video::-webkit-media-controls{opacity:0!important;pointer-events:none!important}';
const install=()=>{const s=document.createElement('style');s.textContent=css;document.documentElement.append(s)};
if(document.documentElement)install();else document.addEventListener('DOMContentLoaded',install,{once:true});
let quiet=false,video=null,playing=false,lastPaused=null,announced=false;
function sync(){document.documentElement?.toggleAttribute(flag,!!(quiet&&playing&&video?.isConnected&&!video.paused&&!video.ended&&!video.error&&!document.hidden&&!document.fullscreenElement))}
function publish(){if(!video?.isConnected)return;if(!announced){announced=true;parent.postMessage({cmDriveReady:true},origin)}const paused=video.paused;if(paused!==lastPaused){lastPaused=paused;parent.postMessage({cmDrivePaused:paused},origin)}}
function find(){if(!video?.isConnected){video=[...document.querySelectorAll('video')].find(v=>!v.paused)||document.querySelector('video');announced=false;lastPaused=null;playing=!!video&&!video.paused&&video.readyState>=3}publish();sync()}
document.addEventListener('playing',e=>{if(e.target instanceof HTMLVideoElement){video=e.target;playing=true;publish();sync()}},true);
for(const type of ['pause','ended','emptied','waiting','seeking','error','abort'])document.addEventListener(type,e=>{if(e.target===video){playing=false;publish();sync()}},true);
for(const type of ['pointerdown','keydown','touchstart'])document.addEventListener(type,()=>{quiet=false;sync()},true);
document.addEventListener('visibilitychange',sync);document.addEventListener('fullscreenchange',sync);
window.addEventListener('pagehide',()=>{quiet=false;sync()});
window.addEventListener('message',e=>{
 if(e.source!==parent||e.origin!==origin||!e.data||typeof e.data!=='object')return;
 if(typeof e.data.cmQuiet==='boolean'){quiet=e.data.cmQuiet;find();return}
 const cmd=e.data.cmCommand;if(!['playPause','play','pause','rewind','forward'].includes(cmd))return;
 find();if(!video)return;quiet=false;sync();
 if(cmd==='play'||cmd==='playPause'&&video.paused)video.play().catch(()=>{});
 else if(cmd==='pause'||cmd==='playPause')video.pause();
 else if(Number.isFinite(video.duration))video.currentTime=Math.max(0,Math.min(video.duration,video.currentTime+(cmd==='rewind'?-10:10)));
});
document.addEventListener('DOMContentLoaded',find,{once:true});
})();
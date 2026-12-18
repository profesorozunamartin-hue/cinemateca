import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../portal/continuity.js',import.meta.url),'utf8');
const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
function setup(){
 const node=()=>({classList:{add(){this.visible=true},remove(){this.visible=false}},append(){},inert:false});
 const controls=node(),lock={},unlock={},media=node(),banner=node(),topBanner=node(),shield={hidden:true,append(){}};
 const jobs=new Map(),screen={querySelectorAll:()=>[controls],append(){}};
 let now=0;
 const state={lock,unlock,media,banner,topBanner,shield,screen,timer:0,locked:false,visibleUntil:0,unlockTimer:0,settings:null,
  setTimeout(fn,ms){jobs.set(fn,now+ms);return fn},clearTimeout(fn){jobs.delete(fn)},
  show(){banner.classList.add();topBanner.classList.add()}};
 runInNewContext(part('function holdLockedBars','function installFilmControls')+
  part('function hide(){clearTimeout(timer)','function expire()')+
  part('const reveal=()=>holdLockedBars','\n }'),state);
 return {state,controls,click:el=>el.onclick({stopPropagation(){}}),advance(ms){
  now+=ms;for(const [fn,end] of jobs)if(end<=now){jobs.delete(fn);fn()}
 }};
}
test('Lock blocks input now, holds both bars for six full seconds, then stays locked',()=>{
 const {state:s,controls,click,advance}=setup();
 s.timer=s.setTimeout(s.hide,50);
 click(s.lock);assert.ok(s.media.inert&&controls.inert&&!s.shield.hidden);
 advance(5999);assert.ok(s.topBanner.classList.visible&&s.banner.classList.visible&&!s.unlock.hidden);
 advance(1);assert.ok(!s.topBanner.classList.visible&&!s.banner.classList.visible&&s.unlock.hidden);
 assert.ok(s.media.inert&&controls.inert&&s.locked);
 click(s.shield);assert.ok(s.topBanner.classList.visible&&!s.unlock.hidden);
});
test('Another tap restarts the hold, unlocking cancels the old timer',()=>{
 const {state:s,controls,click,advance}=setup();
 click(s.lock);advance(5000);click(s.shield);advance(5000);
 assert.ok(s.topBanner.classList.visible&&s.locked);
 click(s.unlock);advance(1200);
 assert.ok(s.shield.hidden&&!controls.inert&&!s.media.inert&&!s.locked);
 assert.ok(s.topBanner.classList.visible&&s.banner.classList.visible);
});

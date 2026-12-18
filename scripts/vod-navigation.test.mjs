// Run with node --test scripts/vod-navigation.test.mjs. No network or npm packages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = name => readFileSync(new URL('../portal/'+name, import.meta.url),'utf8');
const app = read('app.js');
const nav = read('tv-nav.js');
const continuity = read('continuity.js');
function section(source, first, after) {
  const start = source.indexOf(first);
  const end = after ? source.indexOf(after,start+1) : source.length;
  assert.ok(start>=0 && end>start, 'Missing code for '+first);
  return source.slice(start,end);
}
function historyFixture() {
  const handlers = {};
  const location = {pathname:'/pelicula/a--one',search:'',hash:''};
  const entries = [null];
  const window = {addEventListener(name,fn){handlers[name]=fn}};
  const history = {
    get state(){return entries.at(-1)},
    pushState(state){entries.push(state)},
    replaceState(state){entries[entries.length-1]=state},
    go(delta){
      entries.splice(delta);
      handlers.popstate({state:this.state,stopImmediatePropagation(){}});
    }
  };
  runInNewContext(section(nav,'/* Real same-document playback history.'),{window,location,history,queueMicrotask});
  return {back:window.CineMATEBack,history,entries,location};
}

test('Returning from the next movie restores the new title',()=>{
  const {back,history,location}=historyFixture();
  const calls=[];
  back.enter('movie-play',()=>calls.push('one'));
  location.pathname='/pelicula/b--two';
  history.pushState(null);
  back.enter('movie-play',()=>calls.push('two'));
  history.go(-1);
  assert.deepEqual(calls,['two']);
});

test('Retry updates the close action without stacking extra history',()=>{
  const {back,history,entries}=historyFixture();
  const calls=[];
  back.enter('movie-play',()=>calls.push('original'));
  back.enter('movie-play',()=>calls.push('retry'));
  assert.equal(entries.length,2);
  history.go(-1);
  assert.deepEqual(calls,['retry']);
});

test('Close and reopen within one task does not leave a phantom entry',async()=>{
  const {back,entries,history}=historyFixture();
  const calls=[];
  back.enter('episode',()=>calls.push('old'));
  back.leave('episode');
  back.enter('episode',()=>calls.push('new'));
  await Promise.resolve();
  assert.equal(entries.length,2);
  history.go(-1);
  assert.deepEqual(calls,['new']);
});

test('Desktop theater closes before playback',()=>{
  const {back,history}=historyFixture();
  const calls=[];
  for(const key of ['movie-play','theater'])back.enter(key,()=>calls.push(key));
  history.go(-1);
  assert.deepEqual(calls,['theater']);
  history.go(-1);
  assert.deepEqual(calls,['theater','movie-play']);
});

test('History keeps the open film even if a refresh lacks its double-hyphen ID',()=>{
  const movie={id:'editorial-ytbatch--QhF7DhMHFE',title:'David Vs. Goliat - La Batalla de la Fe'};
  let restored;
  const screen={replaceChildren(value){restored=value}};
  const env={
    detailMovie:movie, actorDialog:null, pendingCatalog:{movies:[]}, movies:[], catalogReady:true,
    screenHasMoviePlayback:()=>true, window:{}, $:()=>screen, player:()=>({type:'iframe'}),
    makePlayerCover:m=>m, location:{}, detailError:msg=>assert.fail(msg)
  };
  const source=['normalize','filmPath','routeId'].map(name=>app.split('\n').find(line=>line.startsWith('function '+name+'('))).join('\n');
  runInNewContext(source+'\n'+section(app,'function restoreMovieCover(','function mountPlayer(')+
    section(app,'function syncRoute(event)','async function shareCurrentFilm'),env);
  env.location.pathname=env.filmPath(movie);
  assert.equal(env.routeId(),movie.id);
  env.syncRoute({type:'popstate'});
  assert.equal(restored,movie);
  assert.equal(env.restoreMovieCover({...movie,id:'older'}),false);
  assert.equal(restored,movie);
  env.location.pathname='/pelicula/unknown--broken%';
  assert.equal(env.routeId(),'');
});

test('A detached player is disposed once, without destroying a reused frame',async()=>{
  for(const connected of [true,false]){
    let count=0;
    const env={
      media:{isConnected:true,removeEventListener(){}},yt:{destroy(){count++}},
      alive:true,options:{},nativePlayers:new WeakMap(),observer:null,poll:null,wait:null,
      tools:{remove(){}},removeFilmGuard(){},hide(){},clearInterval,clearTimeout,queueMicrotask,
      time(){},end(){},error(){},waiting(){},playing(){}
    };
    runInNewContext(section(continuity,'  function stop(){\n   if(!alive)return;','  states.set(screen,{stop});'),env);
    env.stop();env.stop();
    env.media.isConnected=connected;
    await Promise.resolve();
    assert.equal(count,connected?0:1);
  }
});

test('Mobile movie cover lasts six seconds and cancels on navigation',()=>{
  for(const provider of ['youtube','okru','drive','archive','mega','dropbox'])
  for(const leave of [true,false]){
    let now=0,watch,removed=false;
    const jobs=new Map();
    const screen={prepend(frame){frame.parentNode=this},querySelector(){return null}};
    const cover={
      parentNode:screen,classList:{add(){}},querySelector(){return null},
      remove(){removed=true;this.parentNode=null}
    };
    const api={phoneBrowser:true,prepare:()=>true,ownFullscreen(){},bindVod(){},attach(){},enterDesktopFull(){}};
    const env={
      URL,window:{CineMATEContinuity:api,dispatchEvent(){}},navigator:{userAgent:'Android Mobile'},
      Date:{now:()=>now},CustomEvent:class{},rememberContinuity(){},
      setTimeout(fn,ms){jobs.set(fn,now+ms);return fn},clearTimeout(fn){jobs.delete(fn)},
      MutationObserver:class{constructor(fn){watch=fn}observe(){}disconnect(){}},
      $:id=>id==='screen'?screen:{parentElement:{}},el:()=>({tagName:'IFRAME',setAttribute(){},addEventListener(){}})
    };
    runInNewContext(section(app,'function mountPlayer(','// TokyVideo needs'),env);
    env.mountPlayer({title:'Película',provider,id:'1'},
      {type:'iframe',src:'https://www.youtube.com/embed/abcdefghijk'},0,true,cover);
    assert.deepEqual([...jobs.values()],[6000]);
    now=5999;
    assert.equal(removed,false);
    if(leave){cover.parentNode=null;watch()}
    now=6000;
    for(const [fn,time] of jobs)if(time<=now)fn();
    assert.equal(removed,!leave);
    assert.equal(jobs.size,0);
  }
});

test('Phone title never requests landscape, Play locks it and Back releases it',async()=>{
  const calls=[];
  let media=false;
  const screen={querySelector:()=>media};
  const context={mobileScreen:screen,webVod:true,nativeMobile:false,phoneBrowser:true,
    nativeFull:()=>screen,orientationPending:null,orientationOwner:null,screen,
    window:{screen:{orientation:{lock:value=>calls.push(value),unlock:()=>calls.push('release')}}}};
  runInNewContext(section(continuity,'function unlockOrientation','function mobileFullChanged'),context);
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  context.requestLandscape(screen);
  await tick();
  assert.deepEqual(calls,[]);
  media=true;
  context.requestLandscape(screen);
  await tick();
  assert.deepEqual(calls,['landscape']);
  media=false;
  context.unlockOrientation(screen);
  context.requestLandscape(screen);
  await tick();
  assert.deepEqual(calls,['landscape','release']);
  media=true;
  context.requestLandscape(screen);
  media=false;
  await tick();
  assert.deepEqual(calls,['landscape','release']);
});

test('Phone portrait fallback rotates only playback and leaves the title scrollable',()=>{
  const sheet=section(continuity,'// One phone title page.');
  assert.doesNotMatch(sheet,/rotate\(|setPointerCapture/);
  assert.match(sheet,/touch-action:pan-y/);
  const css=section(continuity,'@media (orientation:portrait){','transform-origin:top left');
  const selectors=css.slice(css.indexOf('\n'),css.lastIndexOf('{')).trim().split('\n');
  assert.equal(selectors.length,2);
  for(const selector of selectors)assert.match(selector,/:has\(.*iframe:not\(\[data-toky-preview\]\),>??video/);
});

test('Mobile episodes and collections release even without provider events',()=>{
  for(const series of [true,false])for(const src of ['https://ok.ru/videoembed/123','https://www.youtube.com/embed/abcdefghijk']){
    let now=0,releases=0,watch;
    const timers=new Map();
    const screen={matches:()=>!series,querySelector:()=>null,querySelectorAll:()=>[],dispatchEvent(){}};
    const frame={src,dataset:{},isConnected:true,parentNode:screen};
    const ctx={URL,webVod:true,nativeMobile:false,document:{body:{classList:{contains:()=>series}}},
      bindVod(){},carryBars(){},CustomEvent:class{},Date:{now:()=>now},
      MutationObserver:class{constructor(fn){watch=fn}observe(){}disconnect(){}},
      setTimeout(fn,ms){timers.set(fn,now+ms);return fn},clearTimeout(fn){timers.delete(fn)}};
    runInNewContext(section(continuity,'function sectionPlayback(',' window.CineMATEContinuity={'),ctx);
    assert.equal(ctx.sectionPlayback(screen,frame,()=>releases++),true);
    now=5999;watch();
    assert.equal(releases,0);
    assert.deepEqual([...timers.values()],[6000]);
    now=6000;
    for(const fn of timers.keys())fn();
    assert.equal(releases,1);
    assert.equal(timers.size,0);
  }
});

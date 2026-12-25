import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../portal/app.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('function watchMovieStart'),source.indexOf('function mountPlayer('));
function fixture(provider='okru',tv=false){
 let ms=0,serial=0,changed,controls=false,fade=false,activity=0;
 const scheduled=new Map(),win=new EventTarget(),screen=new EventTarget(),media=new EventTarget();
 const origin=provider==='youtube'?'https://www.youtube.com':'https://ok.ru';
 Object.assign(media,{tagName:provider==='local'?'VIDEO':'IFRAME',src:origin+'/embed/test',parentNode:screen,isConnected:true,contentWindow:{}});
 const cover={parentNode:screen,remove(){this.parentNode=null},classList:{add(){fade=true},remove(){fade=false}},setAttribute(){},removeAttribute(){}};
 screen.querySelector=s=>s.includes('cm-captain-')&&controls;
 screen.append=c=>c.parentNode=screen;
 screen.addEventListener('cinemate:playeractivity',()=>activity++);
 const watch=runInNewContext(code+';watchMovieStart',{
  window:win,document:{documentElement:{classList:{contains:()=>tv}}},navigator:{userAgent:tv?'CineMATE-TV/0.6':'Desktop'},
  MutationObserver:class{constructor(cb){changed=cb}observe(){}disconnect(){changed=()=>{}}},
  setTimeout(fn,delay){scheduled.set(++serial,{fn,time:ms+delay});return serial},clearTimeout:id=>scheduled.delete(id),
  performance:{now:()=>ms},URL,CustomEvent,matchMedia:()=>({matches:false}),COVER_FADE_MS:800
 });
 const manual=watch(screen,media,cover,provider);
 return {
  manual,load(){media.dispatchEvent(new Event('load'))},
  bars(){controls=true;changed()},detach(){media.isConnected=false;media.parentNode=null;changed()},
  send(event,stale=false){
   if(provider==='local')return media.dispatchEvent(new Event(event));
   const data=provider==='youtube'?JSON.stringify({event:'onStateChange',info:event}):{event};
   win.dispatchEvent(Object.assign(new Event('message'),{origin,data,source:stale?{}:media.contentWindow}));
  },
  advance(delta){
   const end=ms+delta;
   for(;;){
    const pair=[...scheduled].sort((a,b)=>a[1].time-b[1].time)[0];
    if(!pair||pair[1].time>end)break;
    scheduled.delete(pair[0]);ms=pair[1].time;pair[1].fn();
   }
   ms=end;
  },
  state:()=>cover.parentNode?(fade?'fade':'cover'):'movie',resets:()=>activity
 };
}
for(const tv of [false,true]){
 test((tv?'TV':'PC')+' conserva portada 12 s y reinicia el reloj al finalizar el fundido',()=>{
  const p=fixture('okru',tv);p.load();p.send('waiting');p.advance(12000);
  assert.equal(p.state(),'cover');p.send('playing');assert.equal(p.state(),'cover');
  p.bars();p.advance(799);assert.equal(p.resets(),0);p.advance(1);
  assert.equal(p.state(),'movie');assert.equal(p.resets(),1);
 });
}
test('Arranque rápido y corte durante la transición',()=>{
 const p=fixture();p.send('started');p.bars();p.advance(5999);assert.equal(p.state(),'cover');
 p.advance(2);assert.equal(p.state(),'fade');p.send('buffering');p.advance(16000);
 assert.equal(p.state(),'cover');p.send('resumed');p.advance(800);assert.equal(p.state(),'movie');
});
test('PC ignora saltos breves y cubre una interrupción real',()=>{
 const p=fixture('youtube');p.send(1);p.bars();p.advance(6800);
 p.send(3);p.advance(200);p.send(1);p.advance(200);assert.equal(p.resets(),1);
 p.send(3);p.advance(400);assert.equal(p.state(),'cover');p.send(1);assert.equal(p.state(),'movie');assert.equal(p.resets(),2);
});
test('YouTube sigue cargando después del plazo manual',()=>{
 const p=fixture('youtube');p.load();p.send(3);p.advance(20000);assert.equal(p.state(),'cover');
 p.send(1);p.bars();p.advance(800);assert.equal(p.state(),'movie');
});
test('Un iframe tardío no se descubre por el reloj y se conserva el inicio manual',()=>{
 const p=fixture('youtube');p.advance(19000);assert.equal(p.state(),'cover');
 p.load();p.advance(2400);assert.equal(p.state(),'movie');
});
test('Se descartan señales ajenas y trabajo pendiente al cambiar de película',()=>{
 const p=fixture();p.load();p.send('error',true);p.advance(7000);assert.equal(p.state(),'cover');
 p.send('playing');p.bars();p.detach();p.send('playing');p.advance(50000);assert.equal(p.resets(),0);
});
test('Archivo directo espera playing y permite reproducir cuando se bloquea autoplay',()=>{
 const p=fixture('local');p.advance(12000);assert.equal(p.state(),'cover');p.send('playing');p.advance(800);assert.equal(p.state(),'movie');
 const m=fixture('local');m.manual(true);m.advance(6800);assert.equal(m.state(),'movie');
});
test('Error devuelve el control al panel de recuperación',()=>{
 const p=fixture();p.send('error');p.advance(20000);assert.equal(p.state(),'movie');assert.equal(p.resets(),0);
});
test('Reloj real de TV espera la máscara de carga y reinicia por interacción',()=>{
 const win=new EventTarget(),doc=new EventTarget(),classes=new Set(),styles=new Map();
 const frame={tagName:'IFRAME',src:'https://ok.ru/videoembed/123',contentWindow:{}};
 let now=0,idx=0,sync,covered=true;
 const queue=new Map();
 const host={
  classList:{contains:k=>classes.has(k),remove:(...ks)=>ks.forEach(k=>classes.delete(k)),add:k=>classes.add(k),toggle:(k,v)=>v?classes.add(k):classes.delete(k)},
  style:{setProperty:(k,v)=>styles.set(k,v),removeProperty:k=>styles.delete(k)},
  setAttribute(){},removeAttribute(){},
  querySelector:s=>s.startsWith(':scope > iframe')?frame:s.startsWith(':scope > .cm-tv-hold')&&covered?{}:null
 };
 Object.assign(doc,{documentElement:{classList:{contains:()=>false}},head:{append(){}},createElement:()=>({}),querySelector:s=>s==='.cm-tv-playing'?host:null});
 const send=event=>win.dispatchEvent(Object.assign(new Event('message'),{origin:'https://ok.ru',source:frame.contentWindow,data:{event}}));
 function advance(delta){
  const end=now+delta;
  for(;;){
   const row=[...queue].sort((a,b)=>a[1].time-b[1].time)[0];
   if(!row||row[1].time>end)break;
   queue.delete(row[0]);now=row[1].time;row[1].fn();sync();
  }
  now=end;
 }
 runInNewContext(readFileSync(new URL('../portal/tv-stage.js',import.meta.url),'utf8'),{
  document:doc,window:win,navigator:{},location:new URL('https://cinemateca.pages.dev/pelicula/test?cmSala=1'),
  MutationObserver:class{constructor(cb){sync=cb}observe(){}},
  performance:{now:()=>now},setInterval(){},clearInterval(){},
  setTimeout(fn,delay){queue.set(++idx,{fn,time:now+delay});return idx},clearTimeout:id=>queue.delete(id)
 });
 const timer=()=>styles.get('--cm-tv-countdown');
 advance(12000);assert.equal(timer(),undefined);
 send('playing');covered=false;sync();advance(159);assert.equal(timer(),undefined);
 advance(1);assert.match(timer(),/6 s/);
 advance(5000);assert.match(timer(),/1 s/);
 doc.dispatchEvent(new Event('keydown'));assert.match(timer(),/6 s/);
 advance(5999);assert.ok(!classes.has('cm-tv-asleep'));
 advance(1);assert.ok(classes.has('cm-tv-asleep'));
 send('buffering');advance(7000);assert.equal(timer(),undefined);
 send('resumed');advance(160);assert.match(timer(),/6 s/);
});
test('PC cuenta seis segundos completos desde la retirada de la portada',()=>{
 const continuity=readFileSync(new URL('../portal/continuity.js',import.meta.url),'utf8');
 const timerCode=continuity.slice(continuity.indexOf(' function covered(){'),continuity.indexOf(' const mediaActivityEvents='));
 const eventCode=continuity.split('\n').find(line=>line.includes("document.addEventListener('cinemate:playeractivity'"));
 let now=0,deadline=0,expire,visible=false,covered=true;
 const screen=Object.assign(new EventTarget(),{isConnected:true,closest:()=>null,querySelector:()=>covered});
 const media={isConnected:true};
 const banner={isConnected:true,classList:{add(){visible=true},remove(){visible=false}}};
 const initial=runInNewContext(timerCode+'\n'+eventCode+'\ninitial',{
  screen,media,banner,document:screen,Date:{now:()=>now},initialShown:false,locked:false,topBanner:null,settings:null,
  updateNative:null,mobile:false,focusedMovieActivation:()=>false,visibleUntil:0,timer:0,
  setTimeout(fn,ms){expire=fn;deadline=now+ms;return 1},clearTimeout(){}
 });
 initial();assert.equal(visible,false);
 covered=false;now=12000;initial();
 now=12800;screen.dispatchEvent(new CustomEvent('cinemate:playeractivity',{detail:{media}}));
 now=deadline;expire();assert.equal(visible,true);assert.equal(deadline,18800);
 now=deadline;expire();assert.equal(visible,false);
});

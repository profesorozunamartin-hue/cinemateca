'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const file=require('node:path').resolve(__dirname,'../portal/tv-stage.js');
const id='drive-1ikr2EoLF7NLEZvcN07Zv2Hz03krBf4dw';
function fixture(film=id){
 const src=fs.readFileSync(file,'utf8');
 const cutoff=src.indexOf(' const poll=setInterval(sample,350);');
 assert.ok(cutoff>0);
 const instrumented=src.slice(0,cutoff)+`
 globalThis.harness={
  bind(h,f){host=h;media=f;source=f.src;transition('loading')},
  event(e,f){providerMessage(e,f)},
  state(){return state},
  stop(){stopped=true;clearStartupRetry()}
 };
 })();`;
 let time=0,seq=0,timers=new Map(),plays=0,reloads=0,frameSrc='https://ok.ru/videoembed/123?autoplay=1';
 const frame={tagName:'IFRAME',isConnected:true,contentWindow:{postMessage(data,origin){assert.equal(origin,'https://ok.ru');assert.equal(data.action,'play');plays++}},get src(){return frameSrc},set src(value){frameSrc=value;reloads++}};
 const attrs=new Set();
 const classList={contains:k=>attrs.has(k),add:(...ks)=>ks.forEach(k=>attrs.add(k)),remove:(...ks)=>ks.forEach(k=>attrs.delete(k)),toggle:(k,v)=>v?attrs.add(k):attrs.delete(k)};
 const host={classList,style:{setProperty(){},removeProperty(){}},querySelector(){return null},removeAttribute(){},setAttribute(){}};
 const root={classList:{contains(){return false}},style:{}};
 const ctx={URLSearchParams,URL,Date,JSON,location:{pathname:'/pelicula/test--'+film,search:'?cmSala=1',origin:'https://cinemateca.pages.dev'},navigator:{},performance:{now:()=>time},document:{documentElement:root,querySelector:()=>null,createElement:()=>({}),head:{append(){}}},window:{},sessionStorage:{getItem:()=>null},setTimeout(fn,delay){const token=++seq;timers.set(token,{fn,at:time+delay});return token},clearTimeout(token){timers.delete(token)}};
 vm.runInNewContext(instrumented,ctx);
 ctx.harness.bind(host,frame);
 function advance(ms){const end=time+ms;while(true){const first=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!first||first[1].at>end)break;timers.delete(first[0]);time=first[1].at;first[1].fn()}time=end}
 const send=(data,origin='https://ok.ru')=>ctx.harness.event({source:frame.contentWindow,origin,data},frame);
 return {advance,send,state:ctx.harness.state,stop:ctx.harness.stop,counts:()=>[plays,reloads]};
}
test('RoboCop 2: retry autoplay once and reload once if still waiting',()=>{const f=fixture();f.advance(8000);assert.deepEqual(f.counts(),[1,0]);f.advance(10000);assert.deepEqual(f.counts(),[1,1]);f.advance(60000);assert.deepEqual(f.counts(),[1,1])});
test('RoboCop 2: serialized OK event cancels recovery, including later buffering',()=>{const f=fixture();f.advance(8000);f.send('{"event":"playing"}');assert.equal(f.state(),'playing');f.advance(12000);f.send({event:'buffering'});f.advance(30000);assert.deepEqual(f.counts(),[1,0])});
test('Other movies and untrusted message origin are unaffected',()=>{const f=fixture('another');f.advance(30000);assert.deepEqual(f.counts(),[0,0]);const g=fixture();g.send('{"event":"playing"}','https://example.org');assert.equal(g.state(),'loading');g.stop();g.advance(30000);assert.deepEqual(g.counts(),[0,0])});

test('OK bridge accepts JSON-string playback only for the target title on TV',()=>{
 const js=fs.readFileSync(require('node:path').resolve(__dirname,'../portal/continuity.js'),'utf8');
 const start=js.indexOf('function attachOk('),end=js.indexOf('function sectionPlayback(',start);
 assert.ok(start>0&&end>start);
 function mock(ua,film=id){
  const listeners=[],attaches=[],screen={};
  const frame={src:'https://ok.ru/videoembed/123?autoplay=1',title:'Test',parentNode:screen,isConnected:true,contentWindow:{postMessage(){}}};
  const context={nativeMobile:false,navigator:{userAgent:ua},location:{pathname:'/pelicula/test--'+film},window:{addEventListener:(t,fn)=>listeners.push(fn),removeEventListener(){}},MutationObserver:class{observe(){}disconnect(){}},attach:(...args)=>attaches.push(args),JSON,Math,Number};
  vm.runInNewContext(js.slice(start,end)+';globalThis.bind=attachOk;',context);
  assert.ok(context.bind(screen,frame,{film:{title:'Test'},offset:0}));
  return {send:data=>listeners[0]({source:frame.contentWindow,origin:'https://ok.ru',data}),attaches};
 }
 const tv=mock('CineMATE-TV/0.6');tv.send('{"event":"started","duration":7000}');assert.equal(tv.attaches.length,1);
 const pc=mock('Chrome');pc.send('{"event":"started","duration":7000}');assert.equal(pc.attaches.length,0);pc.send({event:'started',duration:7000});assert.equal(pc.attaches.length,1);
 const other=mock('CineMATE-TV/0.6','other');other.send('{"event":"started","duration":7000}');assert.equal(other.attaches.length,0);other.send({event:'started',duration:7000});assert.equal(other.attaches.length,1);
});

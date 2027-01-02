const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../assets/ok-player.js'),'utf8');
function fixture(offset=0){
 let clock=1,pos=10,writes=0,cb;
 const v={duration:7200,videoWidth:1280,isConnected:true,readyState:4,volume:1,paused:false,
  play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true},
  get currentTime(){return pos},set currentTime(x){pos=x;writes++},
  requestVideoFrameCallback(f){cb=f}};
 const ui={style:{},append(){},querySelector(){return {}},querySelectorAll(){return Array.from({length:6},()=>({}))},attachShadow(){return ui}};
 const document={body:ui,createElement:()=>ui,querySelectorAll:q=>q==='video'&&v.isConnected?[v]:[]};
 const window={},navigator={onLine:true};
 vm.runInNewContext(src+'("test",'+offset+',true,.4,true)',{window,document,navigator,performance:{now:()=>clock},setInterval(){}});
 const m=window.cmMovie;m.state();
 function step(seconds,shift=0,move=true){
  clock+=seconds*1000;if(move&&!v.paused)pos+=seconds;
  if(shift!==null)cb(clock,{mediaTime:pos-shift});return m.state()
 }
 return {v,m,step,navigator,writes:()=>writes};
}
test('no corrections for healthy playback, temporary delay or seek',()=>{
 const f=fixture();for(let i=0;i<3600;i++)assert(!f.step(2,.03).recover);
 f.step(2,1);f.step(2,1);f.step(2);assert.equal(f.writes(),0);
 f.m.key('forward');assert(!f.step(2,2).recover);assert.equal(f.writes(),1)
});
test('persistent frame lag triggers only one soft resync then bounded native recovery',()=>{
 const f=fixture();f.step(6);for(let i=0;i<3;i++)assert(!f.step(2,.9).recover);
 assert.equal(f.writes(),1);
 let result;for(let i=0;i<5;i++)result=f.step(2,1);
 assert(result.recover);assert.equal(f.writes(),1)
});
test('frozen image with moving clock and stalled media clock',()=>{
 const f=fixture();f.step(6);assert(!f.step(4,null).recover);assert(f.step(5,null).recover);
 const g=fixture();g.step(6);assert(!g.step(8,null,false).recover);assert(g.step(2,null,false).recover)
});
test('offline reset preserves position and resumes with prior volume and mute',()=>{
 const f=fixture();const at=f.step(12).time;
 f.navigator.onLine=false;f.v.readyState=0;f.v.currentTime=0;
 assert(!f.step(70,null,false).recover);f.navigator.onLine=true;
 const s=f.step(1,null,false);assert(s.recover);assert.equal(s.time,at);
 const g=fixture(s.time);assert.equal(g.v.currentTime,at);assert.equal(g.v.volume,.4);assert(g.v.muted)
});
test('manual pause, background, ended and short outage',()=>{
 const f=fixture();f.step(6);f.m.key('pause');assert(!f.step(100).recover);
 f.m.suspend(true);assert(!f.step(70).recover);f.m.suspend(false);assert(f.v.paused);
 f.m.key('play');f.step(1);assert(!f.step(6,null,false).recover);assert(!f.step(2).recover);
 f.v.ended=true;assert(f.step(12,null,false).ended)
});

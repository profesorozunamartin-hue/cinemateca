'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(file,'utf8');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.TV_CHROME||undefined});
 try{
  const host='https://cinemateca.pages.dev',p=await browser.newPage({viewport:{width:1280,height:720},userAgent:'CineMATE-TV/0.6'});
  p.setDefaultTimeout(4500);
  const errors=[],loads=[];let session=true;
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  const source=read('functions/api/sala.js').replace("import {onRequestGet as films} from './catalog.js';",'');
  const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  const catalog=JSON.parse(read('portal/tv-channels.json')).channels;
  const tv=read('portal/tv.html');
  const filtered=catalog.filter(c=>!c.driveLoop&&!c.id.startsWith('cm-')&&!c.linear);
  const list=async url=>await (await onRequestGet({request:new Request(url),env:{ASSETS:{fetch:()=>Response.json({channels:catalog})}}})).json();
  const external=await list(host+'/api/sala?seccion=tv&external=1&v=17');
  assert(external.length>700&&external.every(m=>filtered.some(c=>c.id===m.id)));
  assert(!external.some(m=>/cinemate/i.test(m.title)));
  assert((await list(host+'/api/sala?seccion=tv')).some(m=>m.id==='cm-central'));
  console.log('TV cards',external.length,'of',catalog.length,'source entries');
  // Local media producer. All channel selection and preview code runs unmodified.
  await p.addInitScript(()=>{
   HTMLMediaElement.prototype.canPlayType=()=>"";
   window.Hls=class {
    static isSupported(){return true}
    static Events={};
    on(){} destroy(){} loadSource(){}
    attachMedia(v){
     const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;
     const ctx=canvas.getContext('2d');v.srcObject=canvas.captureStream(15);
     setInterval(()=>{ctx.fillStyle='#235579';ctx.fillRect(0,0,640,360);ctx.fillStyle='white';ctx.font='28px Arial';ctx.fillText(location.pathname,28,160);ctx.fillText(String(Date.now()),28,205)},80)
    }
   }
  });
  const html=tv.replace(/(<script id="tvCatalog" type="application\/json">)[\s\S]*?<\/script>/,(_,tag)=>tag+JSON.stringify(catalog.map(c=>({...c,hls:'/local.m3u8'})))+'</script>');
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url()),s=u.pathname;
   if(s==='/api/accounts')return r.fulfill({json:{ok:true,user:session?{username:'beta'}:null}});
   if(s==='/api/sala')return r.fulfill({json:u.searchParams.get('seccion')==='tv'?await list(u):[{id:'x',title:'Film',wide:'/mock'}]});
   if(s.startsWith('/canal/')){
    loads.push(s);return r.fulfill({contentType:'text/html',body:html})
   }
   if(s==='/sala-tv'||/^\/(tv|sala-tv)\.(js|css)$/.test(s))return r.fulfill({path:'portal'+(s==='/sala-tv'?s+'.html':s)});
   return r.abort()
  });
  const key=(...ks)=>p.evaluate(keys=>keys.forEach(k=>k==='back'?window.cmAndroidTVBack():window.cmAndroidTVKey(k)),ks);
  async function enter(){
   await p.goto(host+'/sala-tv');await p.waitForSelector('#play:visible');
   await key('back','down','ok');await p.waitForSelector('#wall .live:focus')
  }
  const playing=()=>p.waitForFunction(()=>document.querySelector('#liveStatus').hidden&&document.querySelector('#livePreview iframe')?.contentDocument?.querySelector('video')?.currentTime>0.15);
  await enter();await playing();
  assert.equal(await p.evaluate(()=>document.querySelector('#livePreview iframe').contentDocument.querySelector('video').muted),false);
  assert.equal(await p.locator('#name').textContent(),external[0].title);
  assert.equal(await p.locator('#wall .live[aria-current=true]').count(),1);
  for(const width of [1280,1920]){
   await p.setViewportSize({width,height:width*9/16});
   assert(await p.evaluate(()=>{
    const rect=x=>x.getBoundingClientRect(),rows=[...document.querySelectorAll('#wall button')].map(rect),view=rect(document.querySelector('#livePreview'));
    return rows.every((r,i)=>r.right<view.left&&r.bottom<innerHeight&&(!i||r.top>rows[i-1].bottom))&&rect(document.querySelector('#play')).bottom<innerHeight
   }))
  }
  await key('up');assert.equal(await p.locator('#name').textContent(),external.at(-1).title);
  await key(...Array(31).fill('down'));await playing();
  assert.equal(loads.length,2);assert.equal(loads.at(-1),'/canal/'+external[30].id);
  await key('ok');await p.waitForURL(host+'/canal/'+external[30].id+'?cmSala=1');
  assert.equal(await p.locator('#tvChannelName').textContent(),external[30].title);
  const names=await p.locator('#tvChannels .tv-channel-name').allTextContents();
  assert(names.length>700&&!names.some(n=>/cinemate/i.test(n)||catalog.some(c=>c.driveLoop&&c.name===n)));
  await p.goBack();await playing();assert.equal(await p.locator('#name').textContent(),external[30].title);
  await key('back','down','ok');await p.waitForSelector('.tile:not(.live)');
  assert.equal(await p.locator('#livePreview iframe').count(),0);
  await p.goto(host+'/sala-tv');await p.waitForSelector('#play:visible');
  await key('back','down','ok');await playing();
  await p.locator('#search').click();assert.equal(await p.locator('#livePreview iframe').count(),0);
  await p.keyboard.type('cinemate');await p.waitForSelector('#resultTitle:text("Sin resultados")');
  await key('back');await playing();
  session=false;await enter();await key('ok');await p.waitForSelector('#shade:visible');
  assert.equal(await p.locator('#livePreview iframe').count(),0);
  assert.deepEqual(errors,[]);console.log('PASS vertical guide, video, debounce, wrap, full screen, return, cleanup, guest')
 }finally{await browser.close()}
})().catch(e=>{console.error(String(e),e.stack?.split('\n').slice(-3));process.exitCode=1});

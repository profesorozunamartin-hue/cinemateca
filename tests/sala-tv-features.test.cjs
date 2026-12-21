'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=process.env.TV_PORTAL||path.resolve(__dirname,'../portal');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.TV_CHROME||undefined});
 try{
  const p=await browser.newPage({viewport:{width:1280,height:720}});
  p.setDefaultTimeout(3000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  let username='demo';
  const films=[
   {id:'heat',title:'Fuego contra fuego',year:'1995',genre:'Acción',directors:['Michael Mann'],cast:['Al Pacino'],copies:['backup']},
   {id:'backup',title:'Heat en español',year:'1995',copies:['heat']},
   {id:'two',title:'Heatseeker',year:'1995',genre:'Acción',directors:['Michael Mann'],cast:['Al Pacino']},
   {id:'three',title:'Rocky II',year:String(new Date().getFullYear()),genre:'Drama'},
   {id:'four',title:'**Rocky** 🎬',year:'1976',genre:'Drama',aliases:['Boxeo']}
  ];
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url()),file=u.pathname.slice(1);
   if(file==='api/accounts')return r.fulfill({json:{ok:true,user:{username}}});
   if(file==='api/sala'){
    const k=u.searchParams.get('seccion');
    return r.fulfill({json:k==='peliculas'?films:[{id:k,title:k,genre:'Drama'}]})
   }
   if(file.startsWith('sala-tv'))return r.fulfill({path:path.join(root,file==='sala-tv'?'sala-tv.html':file)});
   return r.fulfill({body:''})
  });
  const key=(...keys)=>p.evaluate(keys=>{for(const k of keys)k==='back'?window.cmAndroidTVBack():window.cmAndroidTVKey(k)},keys);
  const open=async name=>{
   await p.locator('#rail button[aria-label="'+name+'"]').evaluate(b=>b.focus());
   await key('ok');await p.waitForFunction(name=>document.getElementById('group').textContent===name,name)
  };
  const title=()=>p.locator('#name').textContent();
  await p.goto('https://cinemateca.pages.dev/sala-tv');
  await p.waitForSelector('#play:visible');
  await p.evaluate(()=>localStorage.setItem('cm-progress-v1:demo',JSON.stringify([{key:'movie:heat',time:125},{key:'series:series',time:0,episode:3}])));
  await open('Continuar viendo');
  assert.match(await p.locator('#play').innerText(),/E4/);
  await key('right','ok');
  assert.match(await p.locator('#play').innerText(),/2:05/);
  await key('right','ok');
  assert.equal(await p.locator('#saveTV').getAttribute('aria-pressed'),'true');
  await open('TV en vivo');await key('right','right','ok');
  await p.reload();await p.waitForSelector('#play:visible');
  await open('Mi lista');assert.equal(await p.locator('.tile').count(),2);
  await key('ok','right','ok');assert.equal(await title(),'Fuego contra fuego');
  await open('Explorar');
  assert.match(await title(),/Esta semana/);
  await key('right');assert.equal(await title(),'Para vos');
  await key('ok');assert.equal(await title(),'Heatseeker');
  await key('back','right','ok');assert.equal(await title(),'Rocky II');
  await key('back','right','ok');assert.equal(await title(),'Rocky');
  await key('back','right','ok','ok');assert.equal(await title(),'Rocky');
  await key('right');assert.equal(await title(),'Rocky II');
  await key('back','back','right','ok');assert.equal(await title(),'Al Pacino');
  await key('back','right','ok');assert.equal(await title(),'Michael Mann');
  for(const [q,expect] of [['heat','Fuego contra fuego'],['roky','Rocky'],['boxeo','Rocky'],['michale mann','Fuego contra fuego']]){
   await p.locator('#search').click();await p.keyboard.type(q);
   await p.waitForFunction(expected=>document.querySelector('#covers span')?.textContent===expected,expect);
   await key('back')
  }
  await open('Continuar viendo');
  await key('right','ok','ok');
  await p.waitForURL('**/pelicula/**');
  assert.deepEqual(await p.evaluate(()=>JSON.parse(sessionStorage.getItem('cm-tv-play')).copies),['/pelicula/fuego-contra-fuego-1995--backup']);
  await p.goBack();await p.waitForSelector('#play:visible');
  assert.equal(await title(),'Fuego contra fuego');
  username='otro';await p.reload();await p.waitForSelector('#play:visible');
  await open('Mi lista');assert.equal(await p.locator('.tile').count(),0);
  assert.equal(await p.locator('#rail button').count(),11);
  for(const width of [1280,1920]){
   await p.setViewportSize({width,height:width*9/16});
   assert(await p.evaluate(()=>{const r=document.querySelector('nav');return r.scrollHeight<=r.clientHeight+1}))
  }
  assert.deepEqual(errors,[]);
  console.log('PASS resume, list, profile isolation, editorial, recommendations, releases, additions, sagas, people, search, TV layout')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

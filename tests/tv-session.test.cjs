'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.TV_CHROME||undefined});
 try{
  const p=await browser.newPage();
  p.setDefaultTimeout(4000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const user={name:'Prueba Uno',username:'pruebauno'};
  let mode='active',exits=0,logins=0;
  const host='https://cinemateca.pages.dev';
  await p.route('**/*',r=>{
   const path=new URL(r.request().url()).pathname;
   if(path==='/api/accounts'){
    const {action}=r.request().postDataJSON();
    const fail=(status,error)=>r.fulfill({status,json:{ok:false,error}});
    if(action==='logout'){
     exits++;
     if(mode==='offline')return fail(503,'Sin conexión');
     mode='guest'
    }
    if(action==='salt')return r.fulfill({json:{ok:true,salt:'01'.repeat(32)}});
    if(action==='login'){logins++;mode='active'}
    if(mode==='suspended')return fail(403,'Tu suscripción está suspendida.');
    if(mode==='revoked')return fail(403,'Volvé a iniciar sesión.');
    return r.fulfill({json:{ok:true,user:mode==='guest'?null:user}})
   }
   if(path==='/api/sala')return r.fulfill({json:[{id:'a',title:'Prueba',wide:'/mock'}]});
   if(path.startsWith('/sala-tv'))return r.fulfill({path:'portal'+(path==='/sala-tv'?path+'.html':path)});
   return r.fulfill({body:'<body></body>',contentType:'text/html'})
  });
  const key=(...ks)=>p.evaluate(ks=>ks.forEach(k=>k==='back'?window.cmAndroidTVBack():window.cmAndroidTVKey(k)),ks);
  const open=async()=>{await p.goto(host+'/sala-tv');await p.waitForSelector('#play:visible')};
  await open();await p.waitForSelector('#logout:visible');
  await key('up','right','ok','right','back');assert.equal(exits,0);
  mode='offline';await key('ok','right','ok');await p.waitForSelector('#exitInfo:text("Sin conexión")');
  assert.equal(await p.locator('#account').innerText(),user.name);
  mode='active';await key('ok');await p.waitForSelector('#account:text("Invitado")');assert.equal(exits,2);
  assert.equal(await p.locator('#logout').isVisible(),false);
  mode='suspended';await open();await key('ok');await p.waitForSelector('#msg:text("suspendida")');
  await key('back');mode='revoked';await key('ok');await p.waitForSelector('#msg:text("Volvé a iniciar sesión")');
  await key('ok');await p.keyboard.type(user.username);await key('back','down','ok');
  await p.keyboard.type('demo');await key('back','down','down','ok');
  await p.waitForURL('**/pelicula/**');assert.equal(logins,1);assert.deepEqual(errors,[]);
  console.log('PASS TV logout cancel, offline retry, guest, suspension and re-login on same TV')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

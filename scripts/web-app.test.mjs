import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=file=>readFileSync(new URL('../portal/'+file,import.meta.url),'utf8');
function open(ua,standalone=false){
 const button={hidden:true},events={},help={querySelector(){return this},showModal(){this.open=true}};
 const context={navigator:{userAgent:ua,standalone},matchMedia:()=>({matches:standalone}),
 document:{querySelector:()=>null,head:{append(){}},createElement:()=>({}),getElementById:id=>id==='cmHomeShortcut'?button:help},
 window:{addEventListener:(key,fn)=>events[key]=fn}};
 runInNewContext(read('web-app.js'),context);
 return {button,events,help};
}
test('Home screen mode starts at the catalog with no orientation lock',()=>{
 const m=JSON.parse(read('cinemate.webmanifest'));
 assert.equal(m.start_url,'/');assert.equal(m.display,'standalone');assert.equal(m.orientation,undefined);
 assert.deepEqual(m.icons.map(i=>i.sizes),['192x192','512x512']);
 const f=read('continuity.js').split('\n').find(s=>s.includes('function isPhoneBrowser('));
 const detect=runInNewContext('('+f+')');
 for(const ua of ['iPhone AppleWebKit','Android Mobile']){
  assert.equal(detect(ua,true),true);
  assert.equal(open(ua,true).button.hidden,true);
 }
 assert.equal(detect('Android Mobile CineMATE-Mobile/1',true),false);
});
test('Only a tap launches a native prompt and accepting hides the shortcut',async()=>{
 const {button,events}=open('Android Mobile');
 let count=0;
 events.beforeinstallprompt({preventDefault(){},prompt(){count++},userChoice:Promise.resolve({outcome:'accepted'})});
 assert.equal(count,0);await button.onclick();assert.equal(count,1);assert.equal(button.hidden,true);
});
test('Manual instructions follow the phone platform',async()=>{
 for(const [ua,app] of [['iPhone Safari','Safari'],['Android Mobile','Chrome']]){
  const {button,help}=open(ua);
  await button.onclick();assert.ok(help.open&&help.textContent.includes(app));
 }
});
test('Existing desktop and APK never see the shortcut',()=>{
 for(const ua of ['Windows','Android Mobile CineMATE-Mobile/1'])assert.ok(open(ua).button.hidden);
});

'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
// Exercise the actual progress store isolated from the players.
const source=fs.readFileSync('portal/continuity.js','utf8');
const from=source.indexOf(" const progressScope='cm-progress-profile-v1';");
const to=source.indexOf(' if(!nativeMobile)window.CineMATEProgress=progress;',from);
assert.ok(from>=0&&to>from);
const storage=new Map();
const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
function open(){const context={localStorage,window:{},nativeMobile:false};vm.runInNewContext(source.slice(from,to)+';window.CineMATEProgress=progress;',context);return context.window.CineMATEProgress}
let progress=open();
const profile='cm-progress-profile-v1';
progress.put('movie:a',45);assert.equal(progress.get('movie:a'),null);
localStorage.setItem(profile,'martin');progress.put('movie:a',245.9);progress.put('series:test',0,4);
assert.equal(open().get('movie:a').time,245);assert.equal(open().get('series:test').episode,4);
localStorage.setItem(profile,'another');assert.equal(progress.get('movie:a'),null);progress.put('movie:a',31);
localStorage.setItem(profile,'martin');assert.equal(progress.get('movie:a').time,245);
progress.put('movie:a',NaN);assert.equal(progress.get('movie:a').time,245);
progress.remove('movie:a');assert.equal(progress.get('movie:a'),null);
for(let i=0;i<300;i++)progress.put('movie:'+i,i);
assert.equal(JSON.parse(storage.get('cm-progress-v1:martin')).length,250);
localStorage.setItem('cm-progress-v1:martin','{bad');assert.equal(progress.get('movie:299'),null);assert.doesNotThrow(()=>progress.put('movie:b',10));
console.log('Continuidad: persistencia, separación de perfiles, eliminación, límites y datos dañados OK');

'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const portal=path.resolve(__dirname,'../portal');
const html=fs.readFileSync(path.join(portal,'sala-tv.html'),'utf8');
const script=fs.readFileSync(path.join(portal,'sala-tv.js'),'utf8');
const head=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const data=script.slice(script.indexOf('function data(key)'),script.indexOf('function remember()'));
const url='/api/sala?v=17&seccion=peliculas';
function setup({saved=null,fail=false}={}){
 const requests=[];
 let rejectNext=fail;
 const context=vm.createContext({
  window:{},cache:{},sessionStorage:{getItem:()=>saved},
  tidy:v=>String(v||'').trim(),setTimeout,clearTimeout,AbortController,
  fetch:async address=>{
   requests.push(address);
   const ok=!rejectNext;rejectNext=false;
   return {ok,json:async()=>[{id:'test',title:'  Prueba  ',year:'2026',genre:'Drama'}]}
  }
 });
 vm.runInContext(head,context);
 vm.runInContext(data,context);
 return {context,requests,read:key=>vm.runInContext('data('+JSON.stringify(key)+')',context)}
}
test('cold TV startup requests movies before the UI script and reuses that download',async()=>{
 const {context,requests,read}=setup();
 assert.deepEqual(requests,[url]);
 const feed=read('peliculas');
 assert.equal(read('peliculas'),feed);
 const cards=await feed;
 assert.equal(cards[0].title,'Prueba');
 assert.equal(cards[0].section,'peliculas');
 assert.equal(cards[0].number,1);
 assert.equal(context.window.cmTVHomeFeed,undefined);
 assert.deepEqual(requests,[url]);
 assert.match(html,/<h2 id="group">Cargando Destacados…<\/h2>/);
});
test('failed startup feed clears the in-memory cache and allows the existing retry',async()=>{
 const {requests,read}=setup({fail:true});
 await assert.rejects(read('peliculas'));
 assert.equal((await read('peliculas'))[0].title,'Prueba');
 assert.deepEqual(requests,[url,url]);
});
test('returning to a saved section does not download the home feed unnecessarily',async()=>{
 const {requests,read}=setup({saved:'{"section":3}'});
 assert.deepEqual(requests,[]);
 await read('series');
 assert.deepEqual(requests,['/api/sala?v=17&seccion=series']);
});
test('other sections are independent of the early movies request',async()=>{
 const {requests,read}=setup();
 await read('tv');
 await read('peliculas');
 assert.deepEqual(requests,[url,'/api/sala?v=17&seccion=tv&external=1']);
});

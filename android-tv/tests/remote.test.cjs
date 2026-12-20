'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../assets/remote.js'),'utf8');
function fixture(){
 const scheduled=[],nodes=[],mem=new Map(),ids=new Map();let dialog=null,screen=null;
 function make(id,x=20,y=20,tag='BUTTON',attrs={}){
  const klass=new Set();const item={id,tagName:tag,isConnected:true,disabled:false,tabIndex:0,clicked:0,style:{},attrs,classList:{contains:k=>klass.has(k),add:k=>klass.add(k),remove:k=>klass.delete(k)},getBoundingClientRect:()=>({left:x,top:y,width:120,height:50,right:x+120,bottom:y+50}),getAttribute:k=>attrs[k]||null,closest:()=>null,matches:q=>{
   if(tag==='INPUT'&&q.includes('input:not('))return attrs.type!=='checkbox';
   if(tag==='IFRAME'&&q.includes('iframe'))return true;
   if(tag==='BUTTON'&&q.includes('.player-cover-play'))return id==='play';
   return false;
  },focus:()=>{doc.activeElement=item},scrollIntoView:()=>{},click:()=>{item.clicked++},querySelector:()=>null,querySelectorAll:()=>[],contains:()=>false,dispatchEvent:()=>true};
  ids.set(id,item);return item;
 }
 const body=make('body',0,0,'BODY'),html=make('html',0,0,'HTML');
 const doc={body,documentElement:html,head:{append(){}},activeElement:body,createElement:()=>({}),querySelector:q=>q==='meta[name=viewport]'?{}:null,
 querySelectorAll:q=>q.startsWith('#player:not')?(screen?[screen]:[]):q.startsWith('dialog[open]')?(dialog?[dialog]:[]):q==='.cm-tv-remote-focus'?nodes.filter(n=>n.classList.contains('cm-tv-remote-focus')):nodes,
 getElementById:k=>ids.get(k)||null,addEventListener(){}};
 const win={addEventListener(){},scrollBy(){}},ctx={window:win,document:doc,location:{origin:'https://cinemateca.pages.dev',pathname:'/',search:'',hash:''},history:{state:null,back(){}},innerHeight:720,innerWidth:1280,getComputedStyle:()=>({display:'block',visibility:'visible',pointerEvents:'auto'}),sessionStorage:{getItem:k=>mem.get(k)||null,setItem:(k,v)=>mem.set(k,v)},requestAnimationFrame:f=>scheduled.push(f),Event:class{},PointerEvent:class{},CustomEvent:class{}};
 vm.runInNewContext(source,ctx);return {win,doc,nodes,make,html,setDialog:d=>dialog=d,setScreen:s=>screen=s,flush:()=>{while(scheduled.length)scheduled.shift()()}};
}
const f=fixture(),a=f.make('first',20,20),b=f.make('second',200,20),c=f.make('third',20,120);
f.nodes.push(a,b,c);f.flush();assert.equal(f.doc.activeElement,a);
f.win.cmAndroidTVKey('right');assert.equal(f.doc.activeElement,b);
f.win.cmAndroidTVKey('left');assert.equal(f.doc.activeElement,a);
f.win.cmAndroidTVKey('down');assert.equal(f.doc.activeElement,c);
f.win.cmAndroidTVKey('ok');assert.equal(c.clicked,1);f.win.cmAndroidTVKey('ok','down',true);assert.equal(c.clicked,1);
const dialog=f.make('modal',20,20,'DIALOG'),field=f.make('username',50,50,'INPUT',{type:'text'}),submit=f.make('submit',50,150);
dialog.querySelectorAll=()=>[field,submit];f.setDialog(dialog);
f.win.cmAndroidTVKey('right');assert.equal(f.doc.activeElement,field);assert.equal(f.win.cmAndroidTVKey('ok'),'keyboard');
f.win.cmAndroidTVKey('down');assert.equal(f.doc.activeElement,submit);f.win.cmAndroidTVKey('ok');assert.equal(submit.clicked,1);
f.setDialog(null);
const screen=f.make('screen'),close=f.make('close');screen.querySelector=q=>q.startsWith(':scope>iframe')?{}:null;screen.closest=q=>q==='#player'?{querySelector:()=>close}:null;f.setScreen(screen);
assert.equal(f.win.cmAndroidTVBack(),true);assert.equal(close.clicked,1);
f.setScreen(null);f.html.classList.add('cm-game-open');assert.equal(f.win.cmAndroidTVKey('right','down'),'native');assert.equal(f.win.cmAndroidTVKey('right','up'),'native');
console.log('TV remote: direction, activation, form input, modal isolation, playback back, game keyup/down OK.');

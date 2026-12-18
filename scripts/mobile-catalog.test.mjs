import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=name=>readFileSync(new URL('../portal/'+name+'.js',import.meta.url),'utf8');
function fixture(ua='Android Mobile',saveData=false){
 const events={},frames=[],field={value:'cine'},rail={scrollLeft:327,scrollTo({left}){this.scrollLeft=left}};
 const list={classList:{add(){}},querySelectorAll:()=>[]};
 const ctx={URL,URLSearchParams,Event,performance,scrollY:1543,matchMedia:()=>({matches:false}),
  navigator:{userAgent:ua,connection:{saveData},hardwareConcurrency:8},
  history:{state:{test:true},replaceState(value){this.state=value},length:3,back(){this.called=true}},
  document:{querySelectorAll:q=>q==='.shelf-rail'?[rail]:[],querySelector:()=>field,addEventListener:(k,f)=>events[k]=f,body:list},
  location:{pathname:'/',search:'?buscar=cine&tipo=peliculas',hash:'',origin:'https://cinemateca.pages.dev'},
  requestAnimationFrame:fn=>frames.push(fn)};
 ctx.window={addEventListener(){},dispatchEvent(){},scrollTo:({top})=>ctx.scrollY=top};
 runInNewContext(read('mobile-catalog'),ctx);
 return {ctx,events,rail,field,m:ctx.window.CineMATEMobileCatalog,flush(){while(frames.length)frames.shift()()}};
}
test('Phone catalog leaves desktop and APK alone',()=>{
 for(const ua of ['Windows Chrome','Android Mobile CineMATE-Mobile/1','Android; wv Mobile'])assert.equal(fixture(ua).m,undefined);
});
test('Back restores the actual search, type and both axes without a new render',()=>{
 const {ctx,rail,m,flush}=fixture();
 assert.equal(m.remember().cmFromCatalog,true);
 rail.scrollLeft=ctx.scrollY=0;
 const app=read('app'),search={value:''};
 Object.assign(ctx,{phoneCatalog:m,actorDialog:null,routeId:()=>null,restoreCatalog:()=>true,
  searchRoute:()=>true,searchTypes:['todo','peliculas'],searchType:'todo',seriesSearchState:'loading',homeCollectionState:'loading',
  $:()=>search,setSearchOpen:(open,focus)=>{assert.ok(open);assert.equal(focus,false)},render:()=>assert.fail()});
 runInNewContext(app.slice(app.indexOf('function syncRoute(event)'),app.indexOf('async function shareCurrentFilm')),ctx);
 ctx.syncRoute({type:'popstate'});flush();
 assert.equal(ctx.searchType,'peliculas');assert.equal(search.value,'cine');assert.equal(ctx.scrollY,1543);assert.equal(rail.scrollLeft,327);
 assert.equal(m.resume(),false);
});
test('A different category and a new gesture invalidate a stale restore',()=>{
 const {ctx,m,events,flush}=fixture();
 m.remember();ctx.location.search='?genero=accion';assert.equal(m.resume(),false);
 m.saveList();assert.ok(ctx.history.state.test);assert.equal(ctx.history.state.cmList.query,'cine');
 m.remember();ctx.scrollY=10;m.resume();events.pointerdown({isPrimary:false});flush();assert.equal(ctx.scrollY,10);
});
test('Swiping suppresses the accidental click, not a fresh tap or keyboard activation',()=>{
 const {events}=fixture();
 const target={closest:s=>s==='a[href]'?null:target,contains:n=>n===target};
 function click(dx,detail){
  const e={isPrimary:true,target,pointerType:'touch',pointerId:1,clientX:20,clientY:20};
  events.pointerdown(e);events.pointerup({...e,type:'pointerup',clientX:20+dx});
  let blocked=false;
  events.click({target,detail,preventDefault(){blocked=true},stopImmediatePropagation(){}});
  return blocked;
 }
 assert.ok(click(42,1));assert.ok(!click(5,1));assert.ok(!click(60,0));
});
test('Small thumbnails use bounded sources and keep an error fallback',()=>{
 for(const save of [false,true]){
  const {ctx}=fixture('Android Mobile',save);
  runInNewContext(read('art-quality'),ctx);
  const img={loading:'lazy',removeAttribute(){}};
  ctx.window.CineMATEArt.set(img,'https://image.tmdb.org/t/p/w780/a.jpg');
  assert.ok(img.src.includes(save?'/w342/':'/w500/'));
  ctx.window.CineMATEArt.set(img,'https://i.ytimg.com/vi/abcdefghijk/maxresdefault.jpg');
  assert.ok(img.src.endsWith('hqdefault.jpg'));img.onerror();assert.ok(img.src.endsWith('mqdefault.jpg'));
 }
});

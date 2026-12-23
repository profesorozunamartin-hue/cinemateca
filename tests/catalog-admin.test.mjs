import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareBase,onRequestGet,tvFilms} from '../functions/api/catalog.js';
import {adminMovies,onRequestPost} from '../functions/api/admin.js';
import {readCorrections,applyCorrections,moviePatch} from '../functions/_catalog-corrections.js';
import {onRequestGet as posterResponse} from '../functions/api/poster.js';
import {allowed} from '../functions/_tv.js';

function bucket(){
 const values=new Map();
 return {
  values,
  async get(key){const r=values.get(key);return r&&{etag:r.etag,size:r.bytes.length,json:async()=>JSON.parse(new TextDecoder().decode(r.bytes)),arrayBuffer:async()=>r.bytes.slice().buffer}},
  async put(key,value,opts={}){
   const prev=values.get(key),cond=opts.onlyIf||{};
   if(cond.etagMatches&&prev?.etag!==cond.etagMatches||cond.etagDoesNotMatch==='*'&&prev)return null;
   const v={etag:crypto.randomUUID(),bytes:typeof value==='string'?new TextEncoder().encode(value):new Uint8Array(value)};
   values.set(key,v);return {etag:v.etag};
  },
  async delete(key){values.delete(key)}
 };
}
const native={id:'native-1',title:'Obra nativa de prueba',year:'2020',url:'https://ok.ru/video/123',provider:'okru',published:true,poster:'',duration:90};
const draft={...native,id:'native-draft',title:'Borrador de prueba',url:'https://ok.ru/video/456',published:false};
const source=[native,draft];
const tapadera=rows=>rows.find(m=>m.title==='La tapadera'&&String(m.year)==='1993');
test('Admin combina los mismos títulos que el catálogo y mantiene borradores e identidades',()=>{
 const base=prepareBase([native]),admin=adminMovies(source,{records:[]});
 assert.ok(base.length>5800);
 assert.equal(admin.length,base.length+1);
 assert.equal(tapadera(admin).id,tapadera(base).id);
 assert.equal(tapadera(admin).published,true);
 assert.equal(admin.find(m=>m.id===draft.id).published,false);
 assert.equal(admin.find(m=>m.id===native.id).catalogManaged,false);
 assert.equal(new Set(admin.map(m=>m.id)).size,admin.length);
});
test('Auth, edición de enlace/caratula con ID estable, borrador, publicación, foto y eliminación en web/TV',async t=>{
 const saved={fetch:globalThis.fetch,caches:globalThis.caches};
 t.after(()=>{for(const [k,v] of Object.entries(saved))if(v===undefined)delete globalThis[k];else globalThis[k]=v});
 const env={RETRO_BUCKET:bucket()};
 globalThis.caches={default:{delete:async()=>true,match:async()=>null,put:async()=>{}},open:async()=>({delete:async()=>true})};
 const forwarded=[];
 globalThis.fetch=async(_,options)=>{
  if(options?.method==='POST'){
   const body=JSON.parse(options.body);forwarded.push(body.action);
   if(body.key!=='test-admin')return Response.json({ok:false,error:'Clave incorrecta'});
   if(body.action==='save'){assert.equal(body.movie.id,native.id);return Response.json({ok:true,id:native.id});}
   assert.equal(body.action,'list','Las fichas editoriales no se duplican en Apps Script');
   return Response.json({ok:true,movies:source,pending:[],posterUploads:true,actorPhotosSupported:true,playerCoverSupported:true});
  }
  return Response.json({movies:[native]});
 };
 const origin='https://cinemateca.pages.dev';
 async function admin(action,data={},key='test-admin'){
  const req=new Request(origin+'/api/admin',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({action,key,...data})});
  const response=await onRequestPost({request:req,env});return {status:response.status,body:await response.json()};
 }
 const publicMovies=async()=>{const r=await onRequestGet({request:new Request(origin+'/api/catalog'),env,waitUntil(){}});assert.equal(r.status,200);return (await r.json()).movies};
 const list=await admin('list'),film=tapadera(list.body.movies);
 assert.ok(film.catalogManaged);assert.equal(film.catalogRevision,'');
 assert.equal((await admin('save',{movie:{id:film.id,poster:'https://example.com/una.jpg'}},'wrong')).status,403);
 assert.equal(env.RETRO_BUCKET.values.size,0);
 const revision=film.catalogRevision;
 const save=await admin('save',{movie:{id:film.id,title:film.title,poster:'https://example.com/una.jpg',url:'https://ok.ru/videoembed/7654321',published:true},revision});
 assert.equal(save.status,200,JSON.stringify(save.body));
 const updated=tapadera((await admin('list')).body.movies);
 assert.equal(updated.id,film.id);assert.equal(updated.url,'https://ok.ru/video/7654321');assert.equal(updated.poster,'https://example.com/una.jpg');
 assert.equal(updated.manualPoster,true);
 assert.equal(tapadera(await publicMovies()).poster,updated.poster);
 assert.equal(tapadera(await tvFilms(allowed,env)).url,updated.url);
 assert.equal((await admin('save',{movie:{id:film.id,title:film.title,poster:'https://example.com/stale.jpg'},revision})).status,409);
 assert.equal((await admin('save',{movie:{id:film.id,url:native.url},revision:updated.catalogRevision})).status,400);
 const photo=await admin('save',{movie:{id:film.id,published:false},revision:updated.catalogRevision,posterData:'data:image/jpeg;base64,/9j/2Q=='});
 assert.equal(photo.status,200,JSON.stringify(photo.body));
 const hidden=tapadera((await admin('list')).body.movies);assert.equal(hidden.published,false);
 assert.equal(tapadera(await publicMovies()),undefined);
 assert.equal(tapadera(await tvFilms(allowed,env)),undefined);
 const poster=await posterResponse({request:new Request(hidden.poster),env,waitUntil(){}});
 assert.equal(poster.status,200);assert.equal(poster.headers.get('Content-Type'),'image/jpeg');
 assert.deepEqual(new Uint8Array(await poster.arrayBuffer()),Uint8Array.of(255,216,255,217));
 const published=await admin('save',{movie:{id:film.id,published:true},revision:hidden.catalogRevision});assert.equal(published.status,200);
 assert.equal(tapadera(await publicMovies()).id,film.id);
 const current=tapadera((await admin('list')).body.movies);
 assert.equal((await admin('delete',{id:film.id,revision:current.catalogRevision})).status,200);
 assert.equal(tapadera((await admin('list')).body.movies),undefined);
 assert.equal(tapadera(await publicMovies()),undefined);
 assert.equal(tapadera(await tvFilms(allowed,env)),undefined);
 assert.ok(forwarded.every(x=>x==='list'));
 const nativeSave=await admin('save',{movie:{id:native.id,title:native.title,url:native.url}});assert.equal(nativeSave.status,200);assert.equal(forwarded.at(-1),'save');
});
test('Las correcciones de fuente eliminan referencias antiguas y no alteran otros campos',()=>{
 const base=[{id:'a',title:'Prueba',provider:'drive',url:'https://drive.google.com/file/d/abcdefghijk/view',driveId:'abcdefghijk',cast:[{name:'Actor'}],posterFallbacks:['https://example.com/old.jpg']}];
 const patch=moviePatch(base[0],{url:'https://ok.ru/video/222',poster:'https://example.com/new.jpg'},[]);
 const result=applyCorrections(base,{records:[{id:'a',fields:patch,deleted:false}]})[0];
 assert.equal(result.id,'a');assert.equal(result.driveId,undefined);assert.equal(result.provider,'okru');assert.equal(result.poster,'https://example.com/new.jpg');assert.deepEqual(result.cast,base[0].cast);assert.deepEqual(result.posterFallbacks,[]);assert.equal(allowed(result),true);
});

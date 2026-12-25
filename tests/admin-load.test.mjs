import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {onRequestPost} from '../functions/api/admin.js';

test('Admin autentica cada operación, conserva cambios y detecta conflictos',async t=>{
 const origin='https://admin.test';
 const movies=[{id:'one',published:true,title:'Ejemplo',year:'2000',url:'https://ok.ru/video/123'}];
 let db,reads=0,writes=0;
 const env={RETRO_BUCKET:{get:async()=>db&&{json:async()=>JSON.parse(db),etag:'1'},put:async(_,s)=>{db=s;writes++;return {}}}};
 t.mock.method(globalThis,'fetch',async(_,o)=>{
  const data=JSON.parse(o.body);
  assert.equal(data.action,'list');reads++;
  return Response.json(data.key==='test'?{ok:true,movies}:{ok:false});
 });
 const send=async(action,data={})=>onRequestPost({env,request:new Request(origin+'/api/admin',{method:'POST',headers:{origin},body:JSON.stringify({action,key:'test',...data})})});
 const initial=await (await send('list')).json();
 const {id}=initial.movies.find(m=>m.catalogManaged);
 const input={movie:{id,title:'Edición de prueba'},revision:''};
 assert.equal((await send('save',{...input,key:'invalid'})).status,403);
 assert.equal((await send('save',input)).status,200);
 assert.equal((await send('save',input)).status,409);
 const list=async()=> (await (await send('list')).json()).movies;
 assert.equal((await list()).find(m=>m.id===id).title,input.movie.title);
 movies[0].title='Nuevo título';
 assert.equal((await list()).find(m=>m.id==='one').title,'Nuevo título');
 assert.equal(reads,6);assert.equal(writes,1);
});
const js=readFileSync(new URL('../portal/admin.js',import.meta.url),'utf8');
function client(fetch){
 const ctx={fetch,key:'test',setTimeout:fn=>fn(),status:s=>ctx.message=s,refresh:async()=>{throw Error()}};
 runInNewContext(js.slice(js.indexOf('async function api('),js.indexOf('async function run(')),ctx);
 return ctx;
}
test('Reintenta lectura ante HTML 503 una sola vez',async()=>{
 let n=0;const c=client(async()=>++n===1?new Response('HTML',{status:503}):Response.json({ok:true}));
 assert.ok((await c.api('list')).ok);assert.equal(n,2);
});
test('No repite guardado ni eliminación ante respuesta inválida',async()=>{
 let n=0;const c=client(async()=>{n++;return new Response('HTML',{status:500})});
 for(const a of ['save','delete'])await assert.rejects(c.api(a),/confirmar el cambio/);
 assert.equal(n,2);
 assert.equal(await c.refreshAfterChange('Borrador guardado.'),false);
 assert.match(c.message,/Borrador guardado.*Actualizar/);
});
test('Ficha nativa se guarda una sola vez y un enlace duplicado se rechaza',async t=>{
 const origin='https://admin.test', movie={id:'native',title:'Original',published:true,url:'https://youtu.be/ABCDEFGHIJK',provider:'youtube'};
 let saves=0;
 t.mock.method(globalThis,'fetch',async(_,o)=>{
  const data=JSON.parse(o.body);
  if(data.action==='list')return Response.json({ok:true,movies:[movie]});
  saves++;return Response.json({ok:true});
 });
 const send=async url=>onRequestPost({env:{},request:new Request(origin+'/api/admin',{method:'POST',headers:{origin},body:JSON.stringify({action:'save',key:'test',movie:{...movie,title:'Nuevo',url}})})});
 assert.equal((await send(movie.url)).status,200);
 const {rows}=await import('../functions/_data/ok-films-20261223.js');
 assert.equal((await send('https://ok.ru/video/'+rows[0][0])).status,400);
 assert.equal(saves,1);
});

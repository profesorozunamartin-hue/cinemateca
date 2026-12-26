import test from 'node:test';
import assert from 'node:assert/strict';
import {guard,burst} from '../functions/_traffic.js';
import {previewAccount} from '../functions/_entry.js';
const request=ip=>new Request('https://test.cinemateca.pages.dev/api/accounts',{headers:{'CF-Connecting-IP':ip}});
const ok=()=>new Response(null,{status:200});
const denied=()=>new Response(null,{status:401});
test('1000 successes behind one address do not consume the failure allowance',async()=>{
 const req=request('192.0.2.1');
 const responses=await Promise.all(Array.from({length:1000},()=>guard(req,'shared',ok)));
 assert.ok(responses.every(r=>r.status===200));
});
test('Separate counters, cooldown and cache storage without credentials',async t=>{
 t.mock.timers.enable({apis:['Date'],now:100000});
 const values=new Map();
 globalThis.caches={open:async()=>({match:async k=>values.has(k)?Response.json(values.get(k)):undefined,put:async(k,r)=>values.set(k,await r.json())})};
 try{
  const req=request('192.0.2.2');
  for(let i=0;i<30;i++)assert.equal((await guard(req,'shared',denied)).status,401);
  const r=await guard(req,'shared',ok);
  assert.equal(r.status,429);assert.equal(r.headers.get('Retry-After'),'60');
  assert.equal((await guard(req,'admin',ok)).status,200);
  assert.equal((await guard(request('192.0.2.3'),'shared',ok)).status,200);
  for(const [key,row] of values){assert.ok(!key.includes('192.0.2.2'));assert.deepEqual(Object.keys(row),['n','until'])}
  t.mock.timers.tick(60001);
  assert.equal((await guard(req,'shared',ok)).status,200);
 }finally{delete globalThis.caches}
});
test('Admin counts invalid keys but not validation errors or upstream outages',async()=>{
 const req=request('192.0.2.4');
 for(let i=0;i<15;i++){
  assert.equal((await guard(req,'admin',()=>Response.json({error:'Datos inválidos'},{status:400}))).status,400);
  assert.equal((await guard(req,'admin',()=>new Response(null,{status:503}))).status,503);
 }
 for(let i=0;i<12;i++)assert.equal((await guard(req,'admin',()=>Response.json({error:'Clave incorrecta'},{status:400}))).status,400);
 assert.equal((await guard(req,'admin',ok)).status,429);
});
test('Missing verifier fails closed for shared sign-in only',async()=>{
 const env={CM_PREVIEW_SECRET:'x'.repeat(64)},req=request('192.0.2.5');
 assert.equal((await previewAccount(env,req,{action:'salt',login:'acceso'})).status,503);
 assert.equal(await previewAccount(env,req,{action:'salt',login:'test'}),null);
});
test('Burst limits expire, isolated by service',t=>{
 t.mock.timers.enable({apis:['Date'],now:100000});
 const req=request('192.0.2.6');
 for(let i=0;i<600;i++)assert.equal(burst(req,'poster',600),null);
 assert.equal(burst(req,'poster',600).status,429);
 assert.equal(burst(req,'backdrop',600),null);
 t.mock.timers.tick(60001);assert.equal(burst(req,'poster',600),null);
});

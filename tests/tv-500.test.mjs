import test from 'node:test'
import assert from 'node:assert/strict'
import {createHmac,randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {transaction} from '../functions/_access.js'
import {authenticateEntry,GRANT,REAL} from '../functions/_entry.js'
import {onRequestPost} from '../functions/api/accounts.js'
import {onRequestGet} from '../functions/api/sala.js'
import {TVAccounts} from '../workers/tv-accounts/index.mjs'
const file=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
const token=()=>randomBytes(32).toString('hex')
function storage(){
 const objects=new Map()
 return {
  async get(k){const v=objects.get(k);return v&&{httpEtag:v.tag,arrayBuffer:async()=>v.b.buffer}},
  async put(k,b,{onlyIf}){const prev=objects.get(k)
   if(prev?onlyIf.get('If-Match')!==prev.tag:!onlyIf.has('If-None-Match'))return null
   objects.set(k,{b,tag:'"'+crypto.randomUUID()+'"'});return true}
 }
}
// No external requests. Execute the actual Apps Script against in-memory sheets.
function google(secret){
 const tables={Usuarios:[],Sesiones:[],Actividad:[]},cache={},pepper=token()
 const sheet=n=>({
  getLastRow:()=>tables[n].length+1,getMaxRows:()=>10000,
  getRangeList:cells=>({setValue:v=>cells.forEach(x=>tables[n][Number(x.slice(1))-2][8]=v)}),
  getRange:(start,col,count)=>({
   getValues:()=>tables[n].slice(start-2,start-2+count).map(v=>[...v]),
   setValues:rows=>{assert.equal(col,1);assert.equal(rows.length,count);tables[n].splice(start-2,count,...rows)}
  })
 })
 const ctx=vm.createContext({
  SpreadsheetApp:{openById:()=>({getSheetByName:sheet}),flush:()=>{}},
  Utilities:{computeHmacSha256Signature:(s,key)=>[...createHmac('sha256',key).update(s).digest()]},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>({PASSWORD_PEPPER:pepper,PROXY_SECRET:secret,ACCOUNTS_SHEET_ID:'local'})[k]})},
  CacheService:{getScriptCache:()=>({get:k=>cache[k],put:(k,v)=>cache[k]=v,getAll:keys=>Object.fromEntries(keys.map(k=>[k,cache[k]])),putAll:values=>Object.assign(cache,values)})},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})},
  ContentService:{createTextOutput:text=>({setMimeType:()=>text}),MimeType:{JSON:'json'}}
 })
 vm.runInContext(file('apps-script/accounts/Code.gs'),ctx)
 const sizes=[]
 return {tables,sizes,ctx,fetch:async(url,{body})=>{
  assert.equal(String(url),'https://script.google.com/macros/s/mock/exec')
  const batch=JSON.parse(body)
  assert.equal(batch.action,'tvBatch')
  sizes.push(batch.items.length)
  return new Response(ctx.doPost({postData:{contents:body}}))
 }}
}
test('500 individual TV accounts, local batched Apps Script, channel feed and playback authorization',async t=>{
 const n=500,origin='https://cinemateca.pages.dev'
 const env={CINEMATE_ENTRY_ENABLED:'1',CM_TV_BATCH:'1',CINEMATE_ACCOUNTS_URL:'https://script.google.com/macros/s/mock/exec',CINEMATE_ACCOUNTS_SECRET:token(),RETRO_BUCKET:storage()}
 const gas=google(env.CINEMATE_ACCOUNTS_SECRET)
 t.mock.method(globalThis,'fetch',gas.fetch)
 const coordinator=new TVAccounts({},env)
 env.TV_ACCOUNTS={idFromName:s=>s,get:()=>({fetch:(url,init)=>coordinator.fetch(new Request(url,init))})}
 const profiles=Array.from({length:n},(_,i)=>{
  const id='u'+i,login='person'+i,salt=token(),proof=token()
  gas.tables.Usuarios.push([id,login,login,login+'@example.invalid',salt,gas.ctx.cmDigest('password:'+proof),'activo',Date.now(),0])
  return {id,login,salt,proof,i}
 })
 await transaction(env,db=>{
  db.rows=profiles.map(({id,login})=>({id:'plan'+id,userId:id,username:login,devices:1,until:'2099-01-01',history:[]}))
  return {write:true}
 })
 const post=async(p,data)=>{
  const request=new Request(origin+'/api/accounts',{method:'POST',headers:{origin,'User-Agent':'CineMATE-TV/1',cookie:p.cookie||'','CF-Connecting-IP':'2001:db8::'+p.i.toString(16)},body:JSON.stringify(data)})
  const response=await onRequestPost({env,request})
  assert.equal(response.status,200)
  const j=await response.json()
  assert.equal(j.ok,true)
  return {j,cookie:response.headers.get('set-cookie')?.split(';')[0]}
 }
 await Promise.all(profiles.map(async p=>{
  const {j}=await post(p,{action:'salt',login:p.login})
  assert.equal(j.salt,p.salt)
 }))
 await Promise.all(profiles.map(async p=>{
  const r=await post(p,{action:'login',login:p.login,proof:p.proof})
  assert.equal(r.j.user.id,p.id);assert.ok(r.cookie.startsWith(REAL+'='))
  p.cookie=r.cookie
 }))
 await Promise.all(profiles.map(async p=>{
  const r=await post(p,{action:'me',profileOnly:true})
  assert.equal(r.j.user.id,p.id);assert.ok(r.cookie.startsWith(GRANT+'='))
  p.cookie+='; '+r.cookie
 }))
 const calls=gas.sizes.length
 await Promise.all(profiles.map(async p=>{
  const request=new Request(origin+'/canal/test',{headers:{'User-Agent':'CineMATE-TV/1',cookie:p.cookie}})
  assert.equal((await authenticateEntry(env,request)).ok,true)
 }))
 assert.equal(gas.sizes.length,calls)
 assert.equal(gas.tables.Sesiones.length,n);assert.equal(gas.tables.Actividad.length,n)
 assert.ok(gas.sizes.every(size=>size<=100))
 assert.equal(gas.sizes.reduce((a,b)=>a+b),3*n)
 assert.ok(calls<3*n/2)
 t.diagnostic('500 accounts, 1500 logical checks, '+calls+' mock Google calls, no extra Google call at playback')
 const catalog=file('portal/tv-channels.json')
 let hits=0
 const ctx={request:new Request(origin+'/api/sala?v=17&seccion=tv'),env:{ASSETS:{fetch:async()=>{hits++;return new Response(catalog)}}}}
 await Promise.all(profiles.map(async()=>{
  const r=await onRequestGet(ctx)
  assert.equal(r.status,200);assert.ok((await r.json()).length>0)
 }))
 assert.equal(hits,1)
})

test('Mixed profiles keep ordering, reject inactive accounts and expire old sessions',()=>{
 const g=google(token())
 const now=Date.now()
 const items=['activo','desactivado','activo'].map((state,i)=>{
  const id='a'+i,session=token()
  g.tables.Usuarios.push([id,id,id,id+'@example.invalid',token(),token(),state,now,now])
  g.tables.Sesiones.push([g.ctx.cmDigest('session:'+session),id,now+(i===2?-60000:60000)])
  return {action:'me',session,client:token()}
 })
 const result=g.ctx.cmTVBatch(items).results
 assert.equal(result[0].data.user.id,'a0')
 assert.equal(result[1].data.user,null)
 assert.equal(result[2].data.user,null)
 assert.equal(g.tables.Actividad.length,0)
})

test('Google outage returns a retryable response without re-submitting the batch',async t=>{
 const coordinator=new TVAccounts({},{CINEMATE_ACCOUNTS_URL:'https://script.google.com/macros/s/mock/exec',CINEMATE_ACCOUNTS_SECRET:token()})
 let calls=0
 t.mock.method(globalThis,'fetch',async()=>{calls++;return new Response(null,{status:503})})
 const log=t.mock.method(console,'error',()=>{})
 const results=await Promise.all(Array.from({length:20},()=>coordinator.fetch(new Request('https://private.invalid/check',{method:'POST',body:JSON.stringify({action:'me',client:token(),session:token()})}))))
 assert.ok(results.every(r=>r.status===503))
 assert.equal(calls,1)
 assert.equal(log.mock.callCount(),1)
 assert.deepEqual(log.mock.calls[0].arguments,['tv_accounts_batch_unavailable',{count:20}])
})

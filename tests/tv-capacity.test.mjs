import {useDevice,forgetDevice} from '../functions/_devices.js'
import {transaction} from '../functions/_access.js'
import {entryGrantState} from '../functions/_subscriptions.js'
import assert from 'node:assert/strict'
function mock(){
 let objects=new Map(),reads=0
 return {CINEMATE_ACCOUNTS_SECRET:crypto.randomUUID()+crypto.randomUUID(),RETRO_BUCKET:{
 async get(k){reads++;let v=objects.get(k);return v&&{httpEtag:v.tag,arrayBuffer:async()=>v.b.buffer}},
 async put(k,b,{onlyIf}){let prev=objects.get(k);if(prev?onlyIf.get('If-Match')!==prev.tag:!onlyIf.has('If-None-Match'))return null;
 objects.set(k,{b,tag:'"'+crypto.randomUUID()+'"'});return true}},reads:()=>reads}
}
import test from 'node:test'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {onRequestPost} from '../functions/api/accounts.js'
import {authenticateEntry,REAL,GRANT} from '../functions/_entry.js'
import {onRequestGet} from '../functions/api/sala.js'
const file=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')

test('TV checks profile once and rechecks current access on playback',async t=>{
 const env={...mock(),CINEMATE_ENTRY_ENABLED:'1',CINEMATE_ACCOUNTS_URL:'https://script.google.com/macros/s/mock/exec'}
 const row={id:'account',userId:'user',devices:1,until:'2099-01-01',history:[]}
 const save=()=>transaction(env,db=>{db.rows=[row];return {write:true}})
 await save()
 const session='a'.repeat(64),origin='https://cinemateca.pages.dev'
 await useDevice(env,row,session,'')
 await assert.rejects(()=>useDevice(env,row,'b'.repeat(64),''),/límite/)
 let calls=0
 t.mock.method(globalThis,'fetch',async(_,options)=>{
  const payload=JSON.parse(options.body)
  assert.equal(payload.profileOnly,true)
  calls++
  return Response.json({ok:true,user:{id:row.userId},library:[]})
 })
 const cookie=REAL+'='+session
 const request=new Request(origin+'/api/accounts',{method:'POST',headers:{origin,cookie},body:JSON.stringify({action:'me',profileOnly:true})})
 const response=await onRequestPost({env,request})
 assert.equal(response.status,200)
 assert.equal(response.headers.get('cache-control'),'no-store')
 const grant=response.headers.get('set-cookie').split(';')[0]
 assert.ok(grant.startsWith(GRANT+'='))
 const play=async()=> (await authenticateEntry(env,new Request(origin+'/canal/test',{headers:{cookie:cookie+'; '+grant}}))).ok
 assert.equal(await play(),true)
 for(const change of [{suspended:true},{until:'2000-01-01'},{accountDisabled:true},{generation:'released'}]){
  const old={...row}
  Object.assign(row,change);await save();assert.equal(await play(),false)
  for(const key in change)delete row[key]
  Object.assign(row,old);await save()
 }
 await forgetDevice(env,row,session)
 assert.equal(await play(),false)
 assert.equal(calls,1)
})
test('50 independent TV subscriptions, local storage only',async()=>{
 const env=mock()
 const rows=Array.from({length:50},(_,i)=>({id:'plan'+i,userId:'test'+i,devices:1,until:'2099-01-01',history:[]}))
 await transaction(env,db=>{db.rows=rows;return {write:true}})
 await Promise.all(rows.map(async r=>{
  assert.equal(await useDevice(env,r,r.id,''),1)
  assert.equal((await entryGrantState(env,r.userId,r.id)).id,r.id)
 }))
})
test('Channel list coalesces 50 requests and reuses public cache',async t=>{
 const stored=new Map()
 let hits=0
 const old=globalThis.caches
 t.after(()=>{if(old)globalThis.caches=old;else delete globalThis.caches})
 globalThis.caches={open:async()=>({match:async k=>stored.get(k)?.clone(),put:async(k,r)=>stored.set(k,r)})}
 const ctx={request:new Request('https://test.invalid/api/sala?v=17&seccion=tv'),env:{ASSETS:{fetch:async()=>{
  hits++
  return Response.json({channels:[{id:'one',name:'One',hls:'https://test.invalid/video.m3u8'},{id:'hidden',driveLoop:true}]})
 }}}}
 async function read(){
  const r=await onRequestGet(ctx)
  assert.equal(r.status,200)
  assert.match(r.headers.get('cache-control'),/max-age=90/)
  const data=await r.json()
  assert.equal(data.length,1)
  assert.equal(data[0].hls,undefined)
 }
 await Promise.all(Array.from({length:50},read))
 await read();assert.equal(hits,1)
})
test('Apps Script rate checks and writes stay locked, regular reads run outside lock',()=>{
 let locked=false,library=0,writes=0
 const context=vm.createContext({
  LockService:{getScriptLock:()=>({tryLock:()=>{assert.ok(!locked);return locked=true},releaseLock:()=>{locked=false}})},
  SpreadsheetApp:{flush:()=>assert.ok(locked)}
 })
 vm.runInContext(file('apps-script/accounts/Code.gs'),context)
 let last=Date.now()
 context.cmRate=()=>assert.ok(locked)
 context.cmFind=()=>{assert.ok(!locked);return {v:[0,0,0,0,'salt']}}
 context.cmSession=()=>({v:['user','test','test',0,0,0,'activo',0,last]})
 context.cmLibrary=()=>{assert.ok(!locked);library++;return []}
 context.cmActivity=()=>{assert.ok(locked);writes++}
 assert.equal(context.cmDispatch({action:'salt'}).salt,'salt')
 context.cmDispatch({action:'me',profileOnly:true})
 assert.equal(library,0)
 context.cmDispatch({action:'me'})
 assert.equal(library,1)
 assert.equal(writes,0)
 last=0;context.cmDispatch({action:'me'})
 assert.equal(writes,1);assert.ok(!locked)
})

test('50 existing accounts: sign-in, profile and playback with simulated Google and R2',async t=>{
 const env={...mock(),CINEMATE_ENTRY_ENABLED:'1',CINEMATE_ACCOUNTS_URL:'https://script.google.com/macros/s/mock/exec'}
 const origin='https://cinemateca.pages.dev'
 const rows=Array.from({length:50},(_,i)=>({id:'plan'+i,userId:'user'+i,username:'test'+i,devices:1,until:'2099-01-01',history:[]}))
 await transaction(env,db=>{db.rows=rows;return {write:true}})
 const sessions=new Map()
 let calls=0
 t.mock.method(globalThis,'fetch',async(_,opts)=>{
  const b=JSON.parse(opts.body)
  calls++
  if(b.action==='login'){
   const row=rows.find(r=>r.username===b.login)
   const user={id:row.userId,username:row.username}
   sessions.set(b.fresh,user)
   return Response.json({ok:true,user,session:b.fresh})
  }
  assert.equal(b.action,'me')
  return Response.json({ok:true,user:sessions.get(b.session)})
 })
 const post=(data,cookie='')=>onRequestPost({env,request:new Request(origin+'/api/accounts',{method:'POST',headers:{origin,cookie},body:JSON.stringify(data)})})
 await Promise.all(rows.map(async row=>{
  const login=await post({action:'login',login:row.username})
  assert.equal(login.status,200)
  const cookie=login.headers.get('set-cookie').split(';')[0]
  const profile=await post({action:'me',profileOnly:true},cookie)
  assert.equal((await profile.json()).user.id,row.userId)
  const grant=profile.headers.get('set-cookie').split(';')[0]
  const playback=await authenticateEntry(env,new Request(origin+'/canal/test',{headers:{cookie:cookie+'; '+grant}}))
  assert.equal(playback.ok,true)
 }))
 assert.equal(sessions.size,50)
 assert.equal(calls,100)
})

test('TV profile reads join only while pending',async()=>{
 const js=file('portal/sala-tv.js')
 let calls=0
 const read=vm.runInNewContext(js.slice(js.indexOf('let profileRead;'),js.indexOf('function data(key)'))+';readProfile',{api:async()=>++calls})
 assert.deepEqual(await Promise.all([read(),read()]),[1,1])
 assert.equal(await read(),2)
})

test('TV ignores hidden or powered-off refreshes and debounces immediate resumes',async()=>{
 const js=file('portal/tv.js')
 const calls=[]
 const ctx=vm.createContext({AbortSignal,document:{hidden:false},catalog:[],power:true,sala:true,live:{},fetch:async path=>{
  calls.push(path)
  return Response.json({channels:{}})
 }})
 vm.runInContext(js.slice(js.indexOf('const tvPollDelay='),js.indexOf('function stepChannel('))+js.slice(js.indexOf('let metadataLoading='),js.indexOf('loadMetadata();setInterval')),ctx)
 const check=async()=>{await ctx.refreshVisibility();await ctx.loadMetadata()}
 ctx.power=false;await check()
 ctx.power=true;ctx.document.hidden=true;await check()
 assert.equal(calls.length,0)
 ctx.document.hidden=false;await check();await check()
 assert.deepEqual(calls,['/tv-supervisor.json','/tv-live.json'])
})

// Local integration audit; all Sheets, mail, catalog HTTP and R2 writes use fictitious in-memory data.
// Run from the repository root: CINEMATE_TEST_MASTER_PASSWORD=... node scripts/access-audit.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createHmac, randomUUID, pbkdf2Sync, createHash } from 'node:crypto';
import {onRequestPost as accountPost} from '../functions/api/accounts.js';
import {onRequestPost as adminPost} from '../functions/api/admin.js';
import {onRequest as gate} from '../functions/_middleware.js';
import {transaction} from '../functions/_access.js';

const origin='https://prueba-ingreso.cinemateca.pages.dev', prod='https://cinemateca.pages.dev';
const masterPassword=process.env.CINEMATE_TEST_MASTER_PASSWORD;
if(!masterPassword)throw Error('Set CINEMATE_TEST_MASTER_PASSWORD for the shared-access tests.');
const SECRETS={PROXY_SECRET:'a'.repeat(48),PASSWORD_PEPPER:'b'.repeat(48),ADMIN_KEY:'ADMIN-FAKE-ONLY-TEST',ACCOUNTS_SHEET_ID:'mock'};
const env={CM_PREVIEW_SECRET:'p'.repeat(64),CINEMATE_ACCOUNTS_SECRET:SECRETS.PROXY_SECRET,CINEMATE_ACCOUNTS_URL:'https://script.google.com/macros/s/mock_accounts/exec'};
const storage=new Map();let etag=0;
const clone=buffer=>Uint8Array.from(buffer);
const makeObject=x=>({httpEtag:x.etag,arrayBuffer:async()=>clone(x.bytes).buffer,text:async()=>new TextDecoder().decode(x.bytes)});
env.RETRO_BUCKET={
 async get(k){const x=storage.get(k);return x?makeObject(x):null},
 async head(k){return this.get(k)},
 async put(k,v,{onlyIf}={}){const old=storage.get(k);if(onlyIf?.get('if-match')!==null&&onlyIf?.get('if-match')!==undefined&&onlyIf.get('if-match')!==old?.etag)return null;if(onlyIf?.get('if-none-match')==='*'&&old)return null;const x={etag:'"'+(++etag)+'"',bytes:typeof v==='string'?new TextEncoder().encode(v):clone(v)};storage.set(k,x);return makeObject(x)},
 async delete(k){storage.delete(k)}
};
const sheets=new Map(), cache=new Map(), mails=[];
const headers={Usuarios:['id','nombre','usuario','correo','salt','verifier','estado','creado','ultimo'],Sesiones:['digest','usuarioId','vence'],Enlaces:['digest','usuarioId','tipo','vence'],MisPelis:['usuarioId','peliculaId','guardada','ultimaSeleccion','cantidad'],Incidencias:['id','peliculaId','titulo','enlace','motivo','comentario','fecha','estado','avisos'],Actividad:['usuarioId','dia']};
for(const [name,header] of Object.entries(headers))sheets.set(name,[header]);
function sheet(n){const data=sheets.get(n);assert(data,'sheet '+n);return {
 getLastRow:()=>data.length,
 getRange:(r,c,count,cols)=>({getValues:()=>data.slice(r-1,r-1+count).map(row=>row.slice(c-1,c-1+cols)),setValues:v=>{for(let i=0;i<v.length;i++){data[r-1+i]??=[];for(let j=0;j<v[i].length;j++)data[r-1+i][c-1+j]=v[i][j]}}}),
 appendRow:v=>{data.push([...v])},deleteRow:r=>data.splice(r-1,1)
}}
const sandbox={
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>SECRETS[k]||null,setProperty:(k,v)=>SECRETS[k]=v})},
 Utilities:{computeHmacSha256Signature:(s,k)=>Array.from(createHmac('sha256',k).update(s).digest(),x=>x>127?x-256:x),getUuid:randomUUID},
 ContentService:{createTextOutput:raw=>({raw,setMimeType(){return this}}),MimeType:{JSON:'application/json'}},
 LockService:{getScriptLock:()=>({tryLock:()=>true,waitLock:()=>{},releaseLock:()=>{}})},
 SpreadsheetApp:{flush:()=>{},openById:()=>({getSheetByName:sheet})},
 CacheService:{getScriptCache:()=>({get:k=>cache.get(k)?.value||null,put:(k,value,seconds)=>cache.set(k,{value,seconds})})},
 MailApp:{sendEmail:v=>mails.push(v),getRemainingDailyQuota:()=>100},
 UrlFetchApp:{fetch:()=>({getContentText:()=>JSON.stringify({movies:[{id:'test-movie',title:'Fictional Movie',url:'https://example.invalid/movie'}]})})},
 console:{log(){},warn(){}}, Date, Math, JSON, Set, Object, Number, String
};
vm.createContext(sandbox);vm.runInContext(fs.readFileSync('apps-script/accounts/Code.gs','utf8'),sandbox);
let legacyAppsScript=false;
globalThis.fetch=async(url,opts={})=>{
 const u=new URL(String(url)),body=JSON.parse(opts.body||'{}');
 if(u.origin!=='https://script.google.com')throw Error('Unexpected external URL: '+u.origin);
 if(u.pathname==='/macros/s/mock_accounts/exec'){const payload=JSON.parse(sandbox.doPost({postData:{contents:JSON.stringify(body)}}).raw);if(legacyAppsScript)delete payload.resetUserId;return Response.json(payload)}
 if(body.key!==SECRETS.ADMIN_KEY)return Response.json({ok:false,error:'Clave incorrecta.'});
 if(body.action==='list')return Response.json({ok:true,movies:[],pending:[]});
 if(body.action==='save'||body.action==='delete')throw Error('TEST MUST NOT MUTATE CATALOG');
 return Response.json({ok:false,error:'Mock catalog only supports list'});
};
let ip=0;
function cookiesOf(r){return r.headers.getSetCookie().map(x=>x.split(';')[0]).filter(x=>!x.endsWith('=')).join('; ')}
function takeCookie(r,name='__Host-cinemate_session'){return r.headers.getSetCookie().find(x=>x.startsWith(name+'=')&&!x.startsWith(name+'=;'))?.split(';')[0]||''}
async function post(handler,action,body={},cookie='',host=origin,source=host){
 const r=await handler({request:new Request(host+(handler===adminPost?'/api/admin':'/api/accounts'),{method:'POST',headers:{Origin:source,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.'+(++ip%250+1),Cookie:cookie},body:JSON.stringify({action,...body})}),env});
 return {status:r.status,data:await r.json(),cookie:takeCookie(r),shared:takeCookie(r,'__Host-cm_preview_shared'),setCookies:r.headers.getSetCookie()};
}
const admin=(action,body={},key=SECRETS.ADMIN_KEY)=>post(adminPost,action,{key,...body});
const acct=(action,body={},cookie='',host=origin,source=host)=>post(accountPost,action,body,cookie,host,source);
const derive=(pw,salt)=>pbkdf2Sync(pw,Buffer.from(salt,'hex'),600000,32,'sha256').toString('hex');
// Use only a synthetic test credential, independent of the deployed verifier.
const testSalt=fs.readFileSync('functions/_entry.js','utf8').match(/const SALT='([a-f0-9]+)'/)[1];
env.CM_SHARED_VERIFIER=createHash('sha256').update(derive(masterPassword.toLowerCase(),testSalt)).digest('hex');
const credentials=(username,pw)=>{const salt=createHash('sha256').update(username).digest('hex'),proof=derive(pw,salt);return {username,email:username+'@example.invalid',salt,verifier:createHash('sha256').update(proof).digest('hex')}};
const checks=[];let failures=0;
async function check(label,fn){for(const k of cache.keys())if(k.startsWith("rate:"))cache.delete(k);try{await fn();checks.push({label,ok:true});console.log('OK',label)}catch(e){failures++;checks.push({label,ok:false,error:e.message});console.log('FAIL',label,'—',e.message)}}
function ok(r){assert.equal(r.data.ok,true,r.data.error);return r.data}
function denied(r,pattern){assert.equal(r.data.ok,false);if(pattern)assert.match(r.data.error,pattern);return r}
let distributor, user, second, pending, row, activeCookie, grantCookie, old, recoverToken, shared;
const password='clave-local-ficticia-2026';
async function access(op,body={},key=distributor){const list=ok(await admin('access',{op:'list'},key));return admin('access',{op,revision:list.revision,date:list.date,...body},key)}
async function signIn(login,pw,remember=true,cookie='',host=origin){let s=await acct('salt',{login},cookie,host);if(!s.data.ok)return s;return acct('login',{login,proof:derive(s.data.previewShared?pw.toLowerCase():pw,s.data.salt),remember},cookie,host)}
async function route(path,cookie='',host=origin){return gate({request:new Request(host+path,{headers:{Cookie:cookie}}),env,next:async()=>new Response('protected')})}
await check('Administrador: clave incorrecta rechazada',async()=>denied(await admin('list',{},'fake-wrong')));
await check('Administrador: catálogo y emisión manual de distribuidor',async()=>{ok(await admin('list'));ok(await admin('distributor',{op:'issue',manual:'dist-clave-ficticia-2026'}));distributor='CM-D2-dist-clave-ficticia-2026';assert.equal(ok(await admin('list',{},distributor)).role,'distributor')});
await check('Distribuidor no puede editar catálogo ni administrar distribuidores',async()=>{for(const a of ['save','delete','discover','actorPhoto','distributor'])denied(await admin(a,{},distributor),/no permitida|inválida/);denied(await admin('list',{},'CM-D2-clave-falsa-2026'))});
await check('Distribuidor puede crear cuenta pendiente manual, admin puede verla',async()=>{pending=credentials('auditoria_usuario',password);let p=ok(await access('create',{count:1,name:'Cuenta de prueba',devices:2,period:'1m',identities:[pending]}));row=p.rows.find(x=>x.username===pending.username);assert(row?.pending);assert.equal(row.devices,2);assert.equal('verifier' in row,false);assert.equal(ok(await admin('access',{op:'list'})).rows[0].id,row.id)});
await check('Cuenta duplicada rechazada',async()=>denied(await access('create',{count:1,name:'Duplicado',devices:2,period:'1m',identities:[pending]}),/ya tiene|ya existe/));
await check('Contraseña normal es sensible a mayúsculas y minúsculas',async()=>denied(await signIn(pending.username,password.toUpperCase()),/incorrectos/));
await check('Contraseña incorrecta no activa cuenta pendiente',async()=>{denied(await signIn(pending.username,'incorrecta'),/incorrectos/);assert.equal(sheets.get('Usuarios').length,1)});
await check('Ingreso real activa la cuenta, cookie segura y Recordar dispositivo',async()=>{const r=await signIn('AUDITORIA_USUARIO',password);const u=ok(r);user=u.user;activeCookie=r.cookie;assert(user.id);assert.equal(user.subscription.devices,2);assert.equal(user.subscription.connected,1);assert.match(r.setCookies.join(';'),/Secure; HttpOnly; SameSite=Lax; Max-Age=2592000/);assert.equal(ok(await acct('me',{},activeCookie)).user.id,user.id);const db=ok(await admin('access',{op:'list'}));assert.equal(db.rows.find(x=>x.id===row.id).pending,false)});
await check('Segunda sesión permitida, tercera rechazada',async()=>{let r=await signIn(pending.username,password,false);second=r.cookie;assert.equal(ok(r).user.subscription.connected,2);assert(!r.setCookies[0].includes('Max-Age'));denied(await signIn(pending.username,password),/límite de dispositivos/)});
await check('El mismo navegador puede reingresar sin ocupar otra plaza',async()=>{const r=await signIn(pending.username,password,true,activeCookie);ok(r);assert.equal(r.data.user.subscription.connected,2);old=activeCookie;activeCookie=r.cookie});
await check('El cierre de sesión libera una plaza',async()=>{ok(await acct('logout',{},second));let r=await signIn(pending.username,password);ok(r);second=r.cookie;assert.equal(r.data.user.subscription.connected,2)});
await check('Página protegida sin sesión redirige al ingreso y API devuelve 401',async()=>{let r=await route('/biblioteca');assert.equal(r.status,302);assert.match(r.headers.get('location'),/ingreso\.html/);assert.equal((await route('/api/catalog')).status,401);assert.equal((await route('/admin')).status,200)});
await check('Usuario autenticado puede entrar y recibe grant temporal',async()=>{const r=await route('/peliculas',activeCookie);assert.equal(r.status,200);grantCookie=takeCookie(r,'__Host-cm_preview_grant');assert(grantCookie);assert.match(r.headers.get('cache-control'),/private, no-store/)});
await check('Distribuidor suspende; cuenta ya abierta no puede seguir ingresando',async()=>{ok(await access('suspend',{ids:[row.id],confirm:true}));denied(await acct('me',{},activeCookie),/suspendida/);let r=await route('/peliculas',activeCookie+'; '+grantCookie);assert.equal(r.status,302,'Grant activo permite entrar tras suspender')});
await check('Distribuidor reactiva cuenta y usuario vuelve a iniciar sesión',async()=>{ok(await access('resume',{ids:[row.id]}));const r=await signIn(pending.username,password);ok(r);activeCookie=r.cookie;assert.equal(r.data.user.subscription.connected,1)});
await check('Administrador puede liberar dispositivos; sesiones anteriores caducan',async()=>{ok(await access('release',{ids:[row.id]},SECRETS.ADMIN_KEY));denied(await acct('me',{},activeCookie),/Volvé a iniciar sesión/);const r=await signIn(pending.username,password);ok(r);activeCookie=r.cookie});
await check('Recuperación automatizada: correo, token, cambio y reutilización denegada',async()=>{ok(await acct('recover',{login:pending.username}));const email=mails.at(-1);assert.equal(email.to,pending.email);recoverToken=email.body.match(/#recuperar=([a-f0-9]{64})/)[1];const salt='c'.repeat(64);ok(await acct('reset',{token:recoverToken,salt,proof:derive('clave-nueva-ficticia-2026',salt)}));denied(await acct('reset',{token:recoverToken,salt,proof:derive('otra-clave-ficticia-2026',salt)}),/inválido|vencido/);denied(await signIn(pending.username,password),/incorrectos/);const r=await signIn(pending.username,'clave-nueva-ficticia-2026');ok(r);activeCookie=r.cookie});
await check('Recuperar contraseña libera los dos cupos previamente ocupados',async()=>{
 const extra=await signIn(pending.username,'clave-nueva-ficticia-2026');ok(extra);
 assert.equal(extra.data.user.subscription.connected,2);
 const prior=await route('/peliculas',activeCookie),prevGrant=takeCookie(prior,'__Host-cm_preview_grant');
 ok(await acct('recover',{login:pending.username}));
 const token=mails.at(-1).body.match(/#recuperar=([a-f0-9]{64})/)[1],salt='d'.repeat(64);
 const reset=ok(await acct('reset',{token,salt,proof:derive('clave-nueva-final-2026',salt)}));
 assert.equal('resetUserId' in reset,false);
 assert.equal((await route('/peliculas',activeCookie+'; '+prevGrant)).status,302);
 const sign=await signIn(pending.username,'clave-nueva-final-2026');ok(sign);activeCookie=sign.cookie;
 assert.equal(sign.data.user.subscription.connected,1);
});
await check('Recuperación compatible con Apps Script actualmente desplegado, sin metadatos nuevos',async()=>{
 legacyAppsScript=true;
 try{
  const second=await signIn(pending.username,'clave-nueva-final-2026');ok(second);assert.equal(second.data.user.subscription.connected,2);
  ok(await acct('recover',{login:pending.username}));
  const list=ok(await admin('access',{op:'list'}));assert(!('recovery' in list.rows.find(x=>x.id===row.id)));
  const token=mails.at(-1).body.match(/#recuperar=([a-f0-9]{64})/)[1],salt='f'.repeat(64);
  ok(await acct('reset',{token,salt,proof:derive('clave-nueva-final-2026',salt)}));
  const r=await signIn(pending.username,'clave-nueva-final-2026');ok(r);activeCookie=r.cookie;assert.equal(r.data.user.subscription.connected,1);
 }finally{legacyAppsScript=false}
});
await check('Distribuidor desactiva y activa desde el servicio de cuentas, sin grant residual',async()=>{
 const before=await route('/series',activeCookie),g=takeCookie(before,'__Host-cm_preview_grant');
 ok(await acct('adminState',{key:distributor,id:user.id,enabled:false}));
 assert.equal((await acct('me',{},activeCookie)).data.user,null);
 assert.equal((await route('/series',activeCookie+'; '+g)).status,302);
 denied(await signIn(pending.username,'clave-nueva-final-2026'),/habilitada/);
 ok(await acct('adminState',{key:distributor,id:user.id,enabled:true}));
 const r=await signIn(pending.username,'clave-nueva-final-2026');ok(r);activeCookie=r.cookie;
});
await check('Cerrar sesión invalida también un grant de navegación previo',async()=>{
 const r=await route('/series',activeCookie),g=takeCookie(r,'__Host-cm_preview_grant');
 ok(await acct('logout',{},activeCookie));assert.equal((await route('/series',activeCookie+'; '+g)).status,302);
 activeCookie=(await signIn(pending.username,'clave-nueva-final-2026')).cookie;
});
await check('Administrador crea lote de dos cuentas manuales y reserva el nombre maestro',async()=>{
 const ids=[credentials('auditoria_admin001','clave-admin-uno-2026'),credentials('auditoria_admin002','clave-admin-dos-2026')];
 const list=ok(await access('create',{count:2,name:'Lote ficticio',devices:1,period:'7d',identities:ids},SECRETS.ADMIN_KEY));
 assert.equal(list.issued.length,2);assert(list.rows.filter(x=>list.issued.includes(x.id)).every(x=>x.devices===1&&x.pending));
 denied(await access('create',{count:1,name:'Nombre reservado',devices:1,period:'7d',identities:[credentials('acceso','fake-password-test')]},SECRETS.ADMIN_KEY),/reservado/);
 const account=await signIn(ids[0].username,'clave-admin-uno-2026');ok(account);denied(await signIn(ids[0].username,'clave-admin-uno-2026'),/límite/);
});
await check('Suscripción vencida impide acceder y extensión restaura ingreso',async()=>{
 await transaction(env,db=>{const r=db.rows.find(x=>x.id===row.id);r.until='2020-01-01';r.auto=false;return {write:'admin'}});
 denied(await signIn(pending.username,'clave-nueva-final-2026'),/venció/);
 assert.equal((await route('/series',activeCookie)).status,302);
 ok(await access('extend',{ids:[row.id],period:'1m'}));let r=await signIn(pending.username,'clave-nueva-final-2026');ok(r);activeCookie=r.cookie;
});
await check('Renovación automática se ejecuta en la fecha correcta',async()=>{
 await transaction(env,db=>{const r=db.rows.find(x=>x.id===row.id);r.until='2026-01-16';r.period='1m';r.auto=true;r.anchor=16;return {write:'admin'}});
 const r=ok(await admin('access',{op:'list'})).rows.find(x=>x.id===row.id);
 assert(r.until>=new Date(Date.now()-3*3600000).toISOString().slice(0,10));
 assert(r.history.some(x=>x.detail.includes('Renovación automática')));
});
await check('Invitación por correo requiere suscripción vinculada; después permite ingresar',async()=>{
 const login='auditoria_invitado';ok(await acct('adminCreate',{key:SECRETS.ADMIN_KEY,name:'Invitado ficticio',username:login,email:login+'@example.invalid'}));
 const token=mails.at(-1).body.match(/#recuperar=([a-f0-9]{64})/)[1],salt='e'.repeat(64);
 ok(await acct('reset',{token,salt,proof:derive('clave-invitado-local-2026',salt)}));
 denied(await signIn(login,'clave-invitado-local-2026'),/suscripción activa/);
 const d=ok(await admin('access',{op:'list'}));const u=d.users.find(x=>x.username===login);
 ok(await access('create',{count:1,name:'Invitado ficticio',devices:1,period:'15d',identities:[{userId:u.id}]},SECRETS.ADMIN_KEY));
 ok(await signIn(login,'clave-invitado-local-2026'));
});
await check('Cuenta no puede autorregistrarse en la rama de prueba',async()=>denied(await acct('register',{name:'Intruso'}),/administrador|distribuidor/));
await check('Origen de API ajeno se rechaza',async()=>{const r=await acct('health',{},'',origin,'https://evil.invalid');assert.equal(r.status,403)});
await check('Maestro simultáneo sin límite, mayúsculas/minúsculas y sin privilegios',async()=>{for(let i=0;i<4;i++){const r=await signIn('ACCESO',Array.from(masterPassword,(ch,i)=>i%2?ch.toUpperCase():ch.toLowerCase()).join(''),i!==0);ok(r);assert(r.shared);shared=r.shared;assert.equal((await route('/biblioteca',shared)).status,200)}denied(await acct('adminList',{key:masterPassword},shared));denied(await admin('list',{},masterPassword))});
await check('Cookie alterada no autoriza acceso',async()=>assert.equal((await route('/biblioteca',shared.slice(0,-1)+(shared.endsWith('a')?'b':'a'))).status,302));
await check('Maestro cierra sesión y se elimina cookie',async()=>{const r=await acct('logout',{},shared);ok(r);assert.match(r.setCookies.join(';'),/__Host-cm_preview_shared=;.*Max-Age=0/)});
await check('Revocación del distribuidor expira su acceso y preserva las cuentas',async()=>{ok(await admin('distributor',{op:'revoke'}));denied(await admin('access',{op:'list'},distributor));assert(ok(await admin('access',{op:'list'})).rows.some(r=>r.id===row.id))});
await check('Producción no hereda el acceso hasta activación explícita',async()=>{assert.equal((await route('/', '',prod)).status,200);const r=await acct('salt',{login:'acceso'},'',prod);assert(!r.data.previewShared)});
await check('Activación explícita en producción simulada protege rutas y mantiene maestro voluntario',async()=>{
 env.CINEMATE_ENTRY_ENABLED='1';
 try{
  assert.equal((await route('/', '',prod)).status,302);
  assert.equal((await route('/admin','',prod)).status,200);
  denied(await acct('register',{},'',prod),/administrador|distribuidor/);
  assert.equal((await route('/series',shared,prod)).status,302);
  let r=await acct('salt',{login:'acceso'},'',prod);assert.equal(r.data.previewShared,undefined);
  env.CINEMATE_SHARED_ACCESS_ENABLED='1';
  r=await signIn('ACCESO',masterPassword.toUpperCase(),true,'',prod);ok(r);assert(r.shared);
  assert.equal((await route('/',r.shared,prod)).status,200);
  assert.equal((await route('/',r.shared,origin)).status,302);
 }finally{delete env.CINEMATE_ENTRY_ENABLED;delete env.CINEMATE_SHARED_ACCESS_ENABLED}
});
await check('Preview realista sin backend: maestro funciona de forma aislada',async()=>{
 const backup={...env};delete env.CINEMATE_ACCOUNTS_URL;delete env.CINEMATE_ACCOUNTS_SECRET;delete env.RETRO_BUCKET;
 try{const h=ok(await acct('health'));assert(h.sharedOnly);const login=await signIn('acceso',masterPassword);ok(login);assert.equal((await route('/series',login.shared)).status,200);denied(await acct('register'),/administrador|distribuidor/)}
 finally{Object.assign(env,backup)}
});
await check('Cobertura de rutas: páginas, manifiestos y APIs protegidas',async()=>{
 const routes=JSON.parse(fs.readFileSync('portal/_routes.json','utf8'));
 for(const path of ['/','/peliculas','/series','/biblioteca','/juegos','/tv','/api/*','/catalog.json','/catalogo-lectura-v1.js','/friends-24-7.json'])assert(routes.include.includes(path),path);
});
await check('Respuesta de email de recuperación no revela si el usuario existe',async()=>{
 const count=mails.length;ok(await acct('recover',{login:'no-existe-audit'}));assert.equal(mails.length,count);
});
await check('Servicio real simulado limita intentos repetidos de contraseña',async()=>{
 for(let i=0;i<8;i++){const r=await signIn(pending.username,'incorrecta');denied(r,/incorrectos/)}
 denied(await signIn(pending.username,'incorrecta'),/Demasiados intentos/);
});
await check('Clave maestra incorrecta no obtiene cookie ni acceso',async()=>{
 const r=await signIn('acceso','incorrecta');denied(r,/incorrectos/);assert.equal(r.shared,'');
});
console.log('TOTAL '+(checks.length-failures)+'/'+checks.length);

if(failures)process.exitCode=1;

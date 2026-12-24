// Proyecto Apps Script INDEPENDIENTE: instalar desde la cuenta remitente.
const CM_SCHEMA={Usuarios:['id','nombre','usuario','correo','salt','verifier','estado','creado','ultimo'],Sesiones:['digest','usuarioId','vence'],Enlaces:['digest','usuarioId','tipo','vence'],MisPelis:['usuarioId','peliculaId','guardada','ultimaSeleccion','cantidad'],Incidencias:['id','peliculaId','titulo','enlace','motivo','comentario','fecha','estado','avisos'],Actividad:['usuarioId','dia']};
const CM_PUBLIC='https://cinemateca.pages.dev';
const CM_CATALOG='https://script.google.com/macros/s/AKfycbye3RClZwkkR3k7QL3CU2Ivhhn_DGhixQmlWnVYExT2BSjaO_3UVVOEtOWdS0VPEkQ/exec';
const cmProps=()=>PropertiesService.getScriptProperties();
const cmJson=o=>ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const cmNow=()=>Date.now();
const cmHex=s=>/^[a-f0-9]{64}$/.test(String(s||''));
const cmText=(s,n)=>String(s||'').trim().slice(0,n);
const cmSafe=s=>/^[=+@-]/.test(s)?"'"+s:s;
function cmEqual(a,b){a=String(a||'');b=String(b||'');let d=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)d|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return d===0}
let cmPepper;
function cmDigest(s){const key=cmPepper||(cmPepper=cmProps().getProperty('PASSWORD_PEPPER'));if(!key||key.length<43)throw Error('Configuración pendiente');return Utilities.computeHmacSha256Signature(String(s),key).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('')}
function setupCineMATEAccounts(){
 const p=cmProps();if(!p.getProperty('PROXY_SECRET')||p.getProperty('PROXY_SECRET').length<43||!p.getProperty('PASSWORD_PEPPER')||p.getProperty('PASSWORD_PEPPER').length<43||!p.getProperty('ADMIN_KEY'))throw Error('Configurá las tres propiedades privadas antes de ejecutar.');
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{let id=p.getProperty('ACCOUNTS_SHEET_ID');const ss=id?SpreadsheetApp.openById(id):SpreadsheetApp.create('CineMATE — Comunidad');if(!id)p.setProperty('ACCOUNTS_SHEET_ID',ss.getId());for(const [name,headers] of Object.entries(CM_SCHEMA)){let sh=ss.getSheetByName(name);if(!sh){sh=ss.insertSheet(name);sh.getRange(1,1,1,headers.length).setValues([headers]);sh.setFrozenRows(1)}}console.log(ss.getUrl());return ss.getUrl()}finally{lock.releaseLock()}
}
let cmWorkbook;
function cmSheet(n){if(cmWorkbook)return cmWorkbook.getSheetByName(n);const id=cmProps().getProperty('ACCOUNTS_SHEET_ID');if(!id)throw Error('Configuración pendiente');cmWorkbook=SpreadsheetApp.openById(id);return cmWorkbook.getSheetByName(n)}
function cmRows(n){const sh=cmSheet(n),count=sh.getLastRow()-1;return count>0?sh.getRange(2,1,count,CM_SCHEMA[n].length).getValues().map((v,i)=>({v,row:i+2})):[]}
function cmSet(n,r,v){cmSheet(n).getRange(r,1,1,v.length).setValues([v])}
function cmAppend(n,v){cmSheet(n).appendRow(v)}
function cmRemove(n,rows){if(!rows.length)return;const sh=cmSheet(n);rows.sort((a,b)=>b.row-a.row).forEach(r=>sh.deleteRow(r.row))}
function cmRate(key,max,seconds){const c=CacheService.getScriptCache(),k='rate:'+cmDigest(key),n=Number(c.get(k)||0);if(n>=max)throw Error('Demasiados intentos. Volvé a intentar más tarde.');c.put(k,String(n+1),seconds)}
function cmFind(login){const v=cmText(login,254).toLowerCase();return cmRows('Usuarios').find(r=>String(r.v[2]).toLowerCase()===v||String(r.v[3]).toLowerCase()===v)}
function cmUser(id){return cmRows('Usuarios').find(r=>r.v[0]===id)}
function cmPublicUser(u){return {id:u.v[0],name:u.v[1],username:u.v[2]}}
function cmSession(raw){if(!cmHex(raw))return null;const d=cmDigest('session:'+raw),s=cmRows('Sesiones').find(r=>cmEqual(r.v[0],d)&&Number(r.v[2])>cmNow());if(!s)return null;const u=cmUser(s.v[1]);return u&&u.v[6]==='activo'?u:null}
// Login runs under the script lock. Expiry is always enforced by cmSession.
function cmCleanSessions(){
 const cache=CacheService.getScriptCache();
 if(cache.get('sessions-cleaned'))return;
 cmRemove('Sesiones',cmRows('Sesiones').filter(r=>Number(r.v[2])<=cmNow()));
 cache.put('sessions-cleaned','1',3600);
}
function cmLogin(u,token){if(!cmHex(token))throw Error('Solicitud inválida');cmCleanSessions();cmAppend('Sesiones',[cmDigest('session:'+token),u.v[0],cmNow()+30*86400000]);cmActivity(u);return {user:cmPublicUser(u),session:token}}
function cmActivity(u){const day=Math.floor(cmNow()/86400000);if(Math.floor(Number(u.v[8])/86400000)===day)return;if(!cmRows('Actividad').some(r=>r.v[0]===u.v[0]&&r.v[1]===day)){cmAppend('Actividad',[u.v[0],day]);u.v[8]=cmNow();cmSet('Usuarios',u.row,u.v)}}
function cmMail(u,kind,token){if(!cmHex(token))throw Error('Solicitud inválida');const origin=cmProps().getProperty('PUBLIC_ORIGIN')||CM_PUBLIC;if(!/^https:\/\/(?:[a-z0-9-]+\.)?cinemateca\.pages\.dev$/.test(origin))throw Error('Origen de correo inválido');const id=u.v[0],link=origin+'/#'+(kind==='verify'?'verificar':'recuperar')+'='+token;
 cmRate('mail-global',70,3600);if(MailApp.getRemainingDailyQuota()<1)throw Error('Servicio de correo temporalmente agotado.');
 cmRemove('Enlaces',cmRows('Enlaces').filter(r=>Number(r.v[3])<=cmNow()||(r.v[1]===id&&r.v[2]===kind)));
 cmAppend('Enlaces',[cmDigest('link:'+token),id,kind,cmNow()+(kind==='verify'||u.v[6]==='invitado'?24*60:20)*60000]);
 MailApp.sendEmail({to:String(u.v[3]),subject:kind==='verify'?'Confirmá tu cuenta CineMATE':'Recuperá tu contraseña de CineMATE',name:'CineMATE',body:'Hola, '+u.v[1]+'.\n\n'+(kind==='verify'?'Confirmá tu cuenta:':'Creá una nueva contraseña:')+'\n'+link+'\n\nSi no solicitaste este correo, podés ignorarlo.'});
}
function cmLink(raw,kind){if(!cmHex(raw))throw Error('Enlace inválido o vencido.');const d=cmDigest('link:'+raw),r=cmRows('Enlaces').find(x=>cmEqual(x.v[0],d)&&x.v[2]===kind&&Number(x.v[3])>cmNow());if(!r)throw Error('Enlace inválido o vencido.');const u=cmUser(r.v[1]);if(!u||u.v[6]==='desactivado')throw Error('Enlace inválido o vencido.');return {r,u}}
function cmCatalog(){const cache=CacheService.getScriptCache(),old=cache.get('catalog');if(old)return JSON.parse(old);const r=UrlFetchApp.fetch(CM_CATALOG,{muteHttpExceptions:true});const j=JSON.parse(r.getContentText());if(!Array.isArray(j.movies))throw Error('Catálogo temporalmente no disponible');const m=j.movies.map(x=>({id:String(x.id),title:String(x.title),url:String(x.url||''),genre:String(x.genre||'')}));const s=JSON.stringify(m);if(s.length<70000)cache.put('catalog',s,120);return m}
function cmMovie(id){id=cmText(id,150);const m=cmCatalog().find(x=>x.id===id);if(!m)throw Error('Película no disponible');return m}
function cmLibrary(id){return cmRows('MisPelis').filter(r=>r.v[0]===id).map(r=>({id:r.v[1],saved:r.v[2]===true,selected:Number(r.v[3])||0,count:Number(r.v[4])||0}))}
function cmStats(){const users=cmRows('Usuarios'),act=cmRows('Actividad'),lib=cmRows('MisPelis'),day=Math.floor(cmNow()/86400000),cut=n=>day-n+1;const active=n=>new Set(act.filter(r=>Number(r.v[1])>=cut(n)).map(r=>r.v[0])).size;const days={};for(const r of act)(days[r.v[0]]||(days[r.v[0]]=new Set())).add(r.v[1]);const counts={};for(const r of lib){const x=counts[r.v[1]]||(counts[r.v[1]]={id:r.v[1],selections:0,saved:0});x.selections+=Number(r.v[4])||0;x.saved+=r.v[2]===true?1:0}const returning=Object.values(days).filter(x=>x.size>1).length;return {registered:users.length,active1:active(1),active7:active(7),active30:active(30),returnRate:Object.keys(days).length?returning/Object.keys(days).length:0,films:Object.values(counts).sort((a,b)=>b.selections-a.selections).slice(0,100)}}
// Keep rate counters and mutations serialized. Read-only lookups can run in parallel.
function cmLocked(fn){
 const lock=LockService.getScriptLock();
 if(!lock.tryLock(8000))throw Error('Servicio ocupado. Volvé a intentar.');
 try{return fn()}finally{lock.releaseLock()}
}
// A private proxy batch has one lock, one snapshot and ordered results.
// The public API does not accept tvBatch. No caller supplies a sheet index.
function cmAppendMany(name,values){
 if(!values.length)return;
 const sheet=cmSheet(name),first=sheet.getLastRow()+1;
 const extra=first+values.length-1-sheet.getMaxRows();
 if(extra>0)sheet.insertRowsAfter(sheet.getMaxRows(),extra);
 sheet.getRange(first,1,values.length,values[0].length).setValues(values);
}
function cmBatchLimits(items){
 const cache=CacheService.getScriptCache();
 const groups=items.map(b=>{
  const client=cmText(b.client,128)||'unknown',keys=[['all:'+client,120,60]];
  if(b.action==='salt')keys.push(['salt:'+client,20,600]);
  if(b.action==='login')keys.push(['login:'+client,15,900],['login-user:'+cmText(b.login,254).toLowerCase(),8,900]);
  return keys.map(([key,max,ttl])=>['rate:'+cmDigest(key),max,ttl]);
 });
 const keys=[...new Set(groups.flat().map(x=>x[0]))];
 const counts=cache.getAll(keys),writes={};
 const allowed=groups.map(group=>group.every(([key,max,ttl])=>{
  const n=Number(counts[key]||0);
  if(n>=max)return false;
  if(!writes[ttl])writes[ttl]={};
  writes[ttl][key]=counts[key]=String(n+1);
  return true;
 }));
 for(const ttl in writes)cache.putAll(writes[ttl],Number(ttl));
 return allowed;
}
function cmTVBatch(items){
 if(!Array.isArray(items)||!items.length||items.length>100||
    items.some(b=>!b||!['login','salt','me'].includes(b.action)||!cmHex(b.client)))throw Error('Lote inválido.');
 return cmLocked(()=>{
  const allowed=cmBatchLimits(items);
  const users=cmRows('Usuarios'),byId=new Map(users.map(u=>[u.v[0],u]));
  const byLogin=new Map();
  for(const u of users)for(const value of [u.v[2],u.v[3]]){
   const login=String(value).toLowerCase();
   if(!byLogin.has(login))byLogin.set(login,u);
  }
  const now=cmNow(),day=Math.floor(now/86400000),newSessions=[],active=new Map();
  const sessions=new Map();
  if(items.some(b=>b.action==='me')){
   for(const s of cmRows('Sesiones'))if(Number(s.v[2])>now)sessions.set(s.v[0],s.v[1]);
  }
  const results=items.map((b,index)=>{
   if(!allowed[index])return {index,data:{ok:false,error:'Demasiados intentos. Volvé a intentar más tarde.'}};
   const login=cmText(b.login,254).toLowerCase();
   let u=byLogin.get(login);
   if(b.action==='salt')return {index,data:{ok:true,salt:u?u.v[4]:cmDigest('fake:'+login)}};
   if(b.action==='me'){
    u=cmHex(b.session)?byId.get(sessions.get(cmDigest('session:'+b.session))):null;
    if(!u||u.v[6]!=='activo')return {index,data:{ok:true,user:null,library:[]}};
   }else{
    if(!u||!cmHex(b.proof)||!cmEqual(u.v[5],cmDigest('password:'+b.proof)))
     return {index,data:{ok:false,error:'Usuario o contraseña incorrectos.'}};
    if(!cmHex(b.fresh))return {index,data:{ok:false,error:'Solicitud inválida'}};
    if(u.v[6]==='pendiente'){
     u.v[6]='activo';cmSet('Usuarios',u.row,u.v);
     cmRemove('Enlaces',cmRows('Enlaces').filter(r=>r.v[1]===u.v[0]&&r.v[2]==='verify'));
    }
    if(u.v[6]!=='activo')return {index,data:{ok:false,error:'La cuenta no está habilitada.'}};
    newSessions.push([cmDigest('session:'+b.fresh),u.v[0],now+30*86400000]);
   }
   if(Math.floor(Number(u.v[8])/86400000)!==day)active.set(u.v[0],u);
   const data={ok:true,user:cmPublicUser(u)};
   if(b.action==='login')data.session=b.fresh;else data.library=[];
   return {index,data};
  });
  if(active.size){
   const prior=new Set(cmRows('Actividad').filter(r=>r.v[1]===day).map(r=>r.v[0]));
   cmAppendMany('Actividad',[...active.keys()].filter(id=>!prior.has(id)).map(id=>[id,day]));
   const cells=[...active.values()].map(u=>'I'+u.row);
   cmSheet('Usuarios').getRangeList(cells).setValue(now);
  }
  if(newSessions.length){cmCleanSessions();cmAppendMany('Sesiones',newSessions)}
  SpreadsheetApp.flush();
  return {results};
 });
}
function cmDispatch(b){
 if(b.action==='tvBatch')return cmTVBatch(b.items);
 if(b.action!=='salt'&&b.action!=='me')return cmLocked(()=>{
  try{return cmAction(b)}finally{SpreadsheetApp.flush()}
 });
 const client=cmText(b.client,128)||'unknown';
 cmLocked(()=>{
  cmRate('all:'+client,120,60);
  if(b.action==='salt')cmRate('salt:'+client,20,600);
 });
 if(b.action==='salt'){
  const u=cmFind(b.login);
  return {salt:u?u.v[4]:cmDigest('fake:'+cmText(b.login,254).toLowerCase())}
 }
 let u=cmSession(b.session);
 // Only the first visit of the day can write. Re-read under lock before updating.
 if(u&&Math.floor(Number(u.v[8]||0)/86400000)!==Math.floor(cmNow()/86400000)){
  u=cmLocked(()=>{
   const current=cmSession(b.session);
   if(current){cmActivity(current);SpreadsheetApp.flush()}
   return current;
  });
 }
 return {user:u?cmPublicUser(u):null,library:u&&!b.profileOnly?cmLibrary(u.v[0]):[]}
}
function cmAction(b){
 const a=b.action,client=cmText(b.client,128)||'unknown';
 cmRate('all:'+client,120,60);
 if(a==='health')return {ready:true};

 if(a==='register'){
  cmRate('register:'+client,5,3600);const name=cmText(b.name,80),username=cmText(b.username,32).toLowerCase()||('u_'+Utilities.getUuid().replace(/-/g,'').slice(0,24)),email=cmText(b.email,254).toLowerCase();
  if(!name||! /^[a-z0-9_.]{3,32}$/.test(username)||! /^[a-z0-9][a-z0-9.!#$%&'*+/=?^_`{|}~-]*@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)||!cmHex(b.salt)||!cmHex(b.proof))throw Error('Revisá los datos del registro.');
  if(cmFind(username)||cmFind(email))throw Error('No se pudo crear la cuenta. Si ya tenés una, recuperá tu contraseña.');
  if(!cmHex(b.fresh))throw Error('Solicitud inválida');const id=Utilities.getUuid(),v=[id,cmSafe(name),username,cmSafe(email),b.salt,cmDigest('password:'+b.proof),'activo',cmNow(),0];cmAppend('Usuarios',v);return cmLogin({v,row:cmSheet('Usuarios').getLastRow()},b.fresh);
 }
 if(a==='verify'){const {r,u}=cmLink(b.token,'verify');if(u.v[6]!=='pendiente')throw Error('Enlace inválido o vencido.');u.v[6]='activo';cmSet('Usuarios',u.row,u.v);cmRemove('Enlaces',[r]);return {}}
 if(a==='login'){
  const login=cmText(b.login,254).toLowerCase();cmRate('login:'+client,15,900);cmRate('login-user:'+login,8,900);
  const u=cmFind(login);if(!u||!cmHex(b.proof)||!cmEqual(u.v[5],cmDigest('password:'+b.proof)))throw Error('Usuario o contraseña incorrectos.');
  if(u.v[6]==='pendiente'){u.v[6]='activo';cmSet('Usuarios',u.row,u.v);cmRemove('Enlaces',cmRows('Enlaces').filter(r=>r.v[1]===u.v[0]&&r.v[2]==='verify'))}if(u.v[6]!=='activo')throw Error('La cuenta no está habilitada.');
  return cmLogin(u,b.fresh);
 }
 if(a==='recover'){const login=cmText(b.login,254).toLowerCase();cmRate('recover:'+client,5,3600);cmRate('recover-user:'+login,3,3600);const u=cmFind(login);if(u&&u.v[6]!=='desactivado'){try{cmMail(u,'reset',b.fresh)}catch(e){console.warn('No se pudo enviar correo de cuenta')}}return {}}
 if(a==='reset'){const {r,u}=cmLink(b.token,'reset');if(!cmHex(b.salt)||!cmHex(b.proof))throw Error('Solicitud inválida');u.v[4]=b.salt;u.v[5]=cmDigest('password:'+b.proof);u.v[6]='activo';cmSet('Usuarios',u.row,u.v);cmRemove('Enlaces',[r]);cmRemove('Sesiones',cmRows('Sesiones').filter(x=>x.v[1]===u.v[0]));return {resetUserId:u.v[0]}}
 if(a==='report'){
  cmRate('report:'+client,5,3600);const movie=cmMovie(b.id),reason=cmText(b.reason,30),note=cmText(b.note,500);if(!['reproduccion','audio','imagen','titulo','otro'].includes(reason))throw Error('Elegí un motivo.');
  const existing=cmRows('Incidencias').find(r=>r.v[1]===movie.id&&r.v[4]===reason&&r.v[7]==='pendiente'&&(!note||r.v[5]===note));
  if(existing){existing.v[8]=Number(existing.v[8])+1;cmSet('Incidencias',existing.row,existing.v)}else cmAppend('Incidencias',[Utilities.getUuid(),movie.id,cmSafe(movie.title),cmSafe(movie.url),reason,cmSafe(note),cmNow(),'pendiente',1]);return {};
 }
 if(a.startsWith('admin')){
  cmRate('admin:'+client,30,600);if(!cmProps().getProperty('ADMIN_KEY')||!cmEqual(b.key,cmProps().getProperty('ADMIN_KEY')))throw Error('Clave incorrecta.');
  if(a==='adminCreate'){
 const name=cmText(b.name,80),username=cmText(b.username,32).toLowerCase(),email=cmText(b.email,254).toLowerCase();if(!name||!/^[a-z0-9_.]{3,32}$/.test(username)||!/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)||!cmHex(b.fresh))throw Error('Revisá los datos.');if(cmFind(username)||cmFind(email))throw Error('La cuenta ya existe.');const v=[Utilities.getUuid(),cmSafe(name),username,cmSafe(email),cmDigest('invite-salt:'+b.fresh),cmDigest('invite:'+b.fresh),'invitado',cmNow(),0];cmAppend('Usuarios',v);cmMail({v},'reset',b.fresh);return {};
 }
 if(a==='adminList')return {users:cmRows('Usuarios').map(r=>({id:r.v[0],name:r.v[1],username:r.v[2],email:r.v[3],state:r.v[6],created:r.v[7],last:r.v[8]})),reports:cmRows('Incidencias').map(r=>({id:r.v[0],movieId:r.v[1],title:r.v[2],url:r.v[3],reason:r.v[4],note:r.v[5],date:r.v[6],state:r.v[7],count:r.v[8]})),stats:cmStats()};
  if(a==='adminReport'){const r=cmRows('Incidencias').find(x=>x.v[0]===b.id);if(!r)throw Error('Aviso no encontrado');r.v[7]=b.resolved===true?'resuelta':'pendiente';cmSet('Incidencias',r.row,r.v);return {}}
  if(a==='adminState'){const u=cmUser(b.id);if(!u)throw Error('Cuenta no encontrada');if(b.enabled===true){if(u.v[6]!=='desactivado')throw Error('Estado incorrecto');u.v[6]='activo'}else{u.v[6]='desactivado';cmRemove('Sesiones',cmRows('Sesiones').filter(x=>x.v[1]===u.v[0]));cmRemove('Enlaces',cmRows('Enlaces').filter(x=>x.v[1]===u.v[0]))}cmSet('Usuarios',u.row,u.v);return {}}
  if(a==='adminReset'){const u=cmUser(b.id);if(!u||u.v[6]==='desactivado')throw Error('Cuenta no disponible');cmMail(u,'reset',b.fresh);return {}}
  throw Error('Acción desconocida');
 }
 const u=cmSession(b.session);
 if(a==='logout'){if(cmHex(b.session))cmRemove('Sesiones',cmRows('Sesiones').filter(r=>cmEqual(r.v[0],cmDigest('session:'+b.session))));return {}}
 if(!u)throw Error('Ingresá a tu cuenta.');
 if(a==='library')return {library:cmLibrary(u.v[0])};
 if(a==='save'||a==='select'){
  cmActivity(u);const movie=cmMovie(b.id),r=cmRows('MisPelis').find(x=>x.v[0]===u.v[0]&&x.v[1]===movie.id),v=r?r.v:[u.v[0],movie.id,false,0,0];if(a==='save')v[2]=b.saved===true;else{if(cmNow()-Number(v[3])>60000)v[4]=Number(v[4])+1;v[3]=cmNow()}if(r)cmSet('MisPelis',r.row,v);else cmAppend('MisPelis',v);return {library:cmLibrary(u.v[0])}
 }
 throw Error('Acción desconocida');
}
function doGet(){return cmJson({ok:false,error:'Método no permitido'})}
function doPost(e){
 try{const raw=e.postData.contents;if(raw.length>210000)return cmJson({ok:false,error:'Solicitud demasiado grande'});const b=JSON.parse(raw),secret=cmProps().getProperty('PROXY_SECRET');if(!secret||secret.length<43||!cmEqual(secret,b.secret))return cmJson({ok:false,error:'No autorizado'});if(b.action!=='tvBatch'&&raw.length>12000)return cmJson({ok:false,error:'Solicitud demasiado grande'});return cmJson({ok:true,...cmDispatch(b)})}catch(e){return cmJson({ok:false,error:String(e.message||'No se pudo completar la operación').slice(0,180)})}
}

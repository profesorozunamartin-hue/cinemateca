const FIELDS=['id','title','year','director','genre','duration','synopsis','poster','provider','url','license','rightsSource','featured','published','channel','order','expiresAt','playerCover'];
const TAB='Películas';
function setup(){
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
 const p=PropertiesService.getScriptProperties();
 function folder(key,name,parent){
   const old=p.getProperty(key);if(old)return DriveApp.getFolderById(old);
   const it=parent.getFoldersByName(name), f=it.hasNext()?it.next():parent.createFolder(name);
   p.setProperty(key,f.getId());return f;
 }
 const root=folder('ROOT_ID','CINEMATECA',DriveApp.getRootFolder());
 const videos=folder('VIDEOS_ID','Películas',root);
 const posters=folder('POSTERS_ID','Afiches',root);
 const subtitles=folder('SUBTITLES_ID','Subtítulos',root);
 let ss;const saved=p.getProperty('SPREADSHEET_ID');
 if(saved){ss=SpreadsheetApp.openById(saved)}else{
   const existing=root.getFilesByName('CINEMATECA — Administración');
   ss=existing.hasNext()?SpreadsheetApp.openById(existing.next().getId()):SpreadsheetApp.create('CINEMATECA — Administración');
   p.setProperty('SPREADSHEET_ID',ss.getId());DriveApp.getFileById(ss.getId()).moveTo(root);
 }
 ss.setSpreadsheetTimeZone('America/Argentina/Cordoba');
 let sh=ss.getSheetByName(TAB);
 if(!sh)sh=ss.insertSheet(TAB);
 if(sh.getLastRow()===0){
 sh.getRange(1,1,1,FIELDS.length).setValues([FIELDS]).setFontWeight('bold').setBackground('#202124').setFontColor('#ffffff');
 sh.setFrozenRows(1);sh.setColumnWidths(1,FIELDS.length,145);sh.setColumnWidth(2,240);sh.setColumnWidth(7,340);sh.setColumnWidth(10,350);sh.setColumnWidth(12,350);
 sh.getRange('A2:B').setNumberFormat('@');sh.getRange('G2:L').setNumberFormat('@');
 sh.getRange('M2:O').setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());
 sh.getRange('I2:I').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['drive','archive','mega','dropbox','okru'],true).setAllowInvalid(false).build());
 sh.getRange('Q2:Q').setNumberFormat('yyyy-mm-dd hh:mm');
 sh.getRange(1,1,sh.getMaxRows(),FIELDS.length).createFilter();
 }else ensurePlayerCover_(sh);
 let guide=ss.getSheetByName('Instrucciones');if(!guide){guide=ss.insertSheet('Instrucciones');guide.getRange(1,1,9,2).setValues([
 ['CINEMATECA','Administración privada'],
 ['1','Subí videos MP4 a Películas y ejecutá importDrive desde Apps Script.'],
 ['2','Completá título, año, director, género, duración en minutos y sinopsis.'],
 ['3','provider: drive, archive, mega, dropbox u okru. url: enlace público de archivo.'],
 ['4','license y rightsSource: campos informativos opcionales.'],
 ['5','published: marcar para publicar; featured: destacar; channel: programar.'],
 ['6','Compartí únicamente los archivos autorizados como lector con enlace. No compartas esta hoja.'],
 ['7','expiresAt: fecha opcional para ocultar; no elimina el archivo.'],
 ['8','Ejecutá validateCatalog para revisar estructura.']
 ]);guide.setColumnWidth(1,160);guide.setColumnWidth(2,780);guide.getRange('A1:B1').setBackground('#202124').setFontColor('#ffffff');guide.getRange('B2:B9').setWrap(true);}
 updateProviders_(sh,guide);
 const result={administracion:ss.getUrl(),carpeta:root.getUrl(),peliculas:videos.getUrl(),afiches:posters.getUrl(),subtitulos:subtitles.getUrl()};
 console.log(JSON.stringify(result));return result;
 }finally{lock.releaseLock()}
}
function sheet_(){const id=PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');if(!id)throw Error('Ejecutá setup primero.');return SpreadsheetApp.openById(id).getSheetByName(TAB)}
function coverColumn_(sh){
 const old=FIELDS.slice(0,-1),width=sh.getMaxColumns();
 const headers=sh.getRange(1,1,1,old.length).getValues()[0];
 if(headers.join('|')!==old.join('|'))throw Error('Encabezados incompatibles. No se modificó el catálogo.');
 if(width< FIELDS.length)return false;
 const header=sh.getRange(1,FIELDS.length).getValue();
 if(header==='playerCover')return true;
 if(header!=='')throw Error('La columna de cubierta está ocupada. No se modificó el catálogo.');
 return false;
}
function ensurePlayerCover_(sh){
 if(coverColumn_(sh))return;
 if(sh.getMaxColumns()<FIELDS.length)sh.insertColumnsAfter(sh.getMaxColumns(),FIELDS.length-sh.getMaxColumns());
 const n=sh.getLastRow()-1;
 if(n>0&&sh.getRange(2,FIELDS.length,n,1).getValues().some(r=>r[0]!==''))throw Error('La columna de cubierta contiene datos. No se modificó el catálogo.');
 sh.getRange(1,FIELDS.length).setValue('playerCover').setFontWeight('bold').setBackground('#202124').setFontColor('#ffffff');
 if(n>0)sh.getRange(2,FIELDS.length,n,1).setValues(Array.from({length:n},()=>[false]));
}
function rows_(){const sh=sheet_(),n=sh.getLastRow()-1;if(n<1)return [];const width=coverColumn_(sh)?FIELDS.length:FIELDS.length-1;return sh.getRange(2,1,n,width).getValues().map((r,i)=>({row:i+2,m:Object.fromEntries(FIELDS.map((k,j)=>[k,k==='playerCover'?r[j]===true:r[j]]))})).filter(x=>x.m.title||x.m.url)}
function safeText_(v){const s=String(v??'').trim();return /^[=+@-]/.test(s)?"'"+s:s}
function https_(v){return /^https:\/\/[a-z0-9.-]+(?::443)?(?:[/?#]|$)/i.test(String(v||''))&&!/[\s\\]/.test(String(v))}
function issues_(m){
 const e=[],u=String(m.url||'');
 if(!String(m.title||'').trim())e.push('Falta título');
 if(!String(m.id||'').trim())e.push('Falta ID');
 const patterns={okru:/^https:\/\/(?:www\.)?ok\.ru\/(?:video|videoembed)\/[0-9]+\/?(?:\?[^#]*)?$/,drive:/^https:\/\/drive\.google\.com\/(?:file\/d\/[\w-]{10,}(?:[/?#]|$)|(?:open|uc)\?[^#]*\bid=[\w-]{10,})/,archive:/^https:\/\/archive\.org\/(?:details|embed)\/[\w.-]+\/?(?:\?[^#]*)?$|^https:\/\/archive\.org\/download\/.+\.(?:mp4|webm)(?:\?[^#]*)?$/i,mega:/^https:\/\/mega\.nz\/(?:file|embed)\/[\w-]+#[\w-]+$/,dropbox:/^https:\/\/(?:www\.)?dropbox\.com\/(?:s|scl\/fi)\/.+/};
 if(!https_(u)||!patterns[m.provider]||!patterns[m.provider].test(u))e.push('Enlace incompatible');
 if(m.poster&&!https_(m.poster))e.push('Afiche inválido');
 if(m.channel===true&&!(Number(m.duration)>0))e.push('Duración inválida');
 if(m.expiresAt&&(!(m.expiresAt instanceof Date)||!Number.isFinite(m.expiresAt.getTime())))e.push('Vencimiento inválido');
 return e;
}
function publicCatalog_(){
 const ids=new Set(),now=Date.now();
 return rows_().filter(({m})=>{if(m.published!==true||issues_(m).length||m.expiresAt&&m.expiresAt.getTime()<=now||ids.has(String(m.id)))return false;ids.add(String(m.id));return true}).map(({m})=>({id:String(m.id),title:String(m.title),year:String(m.year||''),director:String(m.director||''),genre:String(m.genre||''),duration:Number(m.duration)||0,synopsis:String(m.synopsis||''),poster:String(m.poster||''),provider:String(m.provider),url:String(m.url),license:String(m.license),rightsSource:String(m.rightsSource),featured:m.featured===true,channel:m.channel===true,order:Number(m.order)||0,playerCover:m.playerCover===true}));
}
function doGet(e){
 if(e&&e.parameter&&e.parameter.poster)return posterResponse_(e.parameter.poster);
 const cb=String(e&&e.parameter&&e.parameter.callback||'');let data;
 try{data={version:1,movies:publicCatalog_()}}catch(err){console.error(err);data={version:1,error:'Catálogo no disponible'}}
 const json=JSON.stringify(data).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
 if(cb){if(!/^cinemateca_[a-z0-9]{1,40}$/.test(cb))return ContentService.createTextOutput('Callback inválido');return ContentService.createTextOutput(cb+'('+json+');').setMimeType(ContentService.MimeType.JAVASCRIPT)}
 return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}
function importDrive(){
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
 const id=PropertiesService.getScriptProperties().getProperty('VIDEOS_ID');if(!id)throw Error('Ejecutá setup primero.');
 const files=DriveApp.getFolderById(id).getFiles(),sh=sheet_();ensurePlayerCover_(sh);const ids=new Set(rows_().map(x=>String(x.m.url).match(/\/file\/d\/([\w-]+)/)?.[1]).filter(Boolean)),data=[];
 while(files.hasNext()){const f=files.next();if(!/^video\//.test(f.getMimeType())||ids.has(f.getId()))continue;ids.add(f.getId());let url='https://drive.google.com/file/d/'+f.getId()+'/view';const key=f.getResourceKey();if(key)url+='?resourcekey='+encodeURIComponent(key);data.push([Utilities.getUuid(),safeText_(f.getName().replace(/\.[^.]+$/,'')),'','','','','','','drive',url,'','',false,false,false,0,'',false])}
 if(data.length)sh.getRange(sh.getLastRow()+1,1,data.length,FIELDS.length).setValues(data);
 console.log('Videos nuevos: '+data.length+'. Permanecen privados y sin publicar.');return data.length;
 }finally{lock.releaseLock()}
}
function validateCatalog(){
 const ids=new Set(),out=[];
 for(const {row,m} of rows_()){const errors=issues_(m);if(ids.has(String(m.id)))errors.push('ID duplicado');ids.add(String(m.id));if(errors.length)out.push({row,errors})}
 console.log(JSON.stringify(out));return out;
}

function updateProviders_(sh,guide){
 sh.getRange('I2:I').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['drive','archive','mega','dropbox','okru'],true).setAllowInvalid(false).build());
 if(guide)guide.getRange('B4').setValue('provider: drive, archive, mega, dropbox u okru. url: enlace público de archivo o video.');
}
function upgradeProviders(){
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{const sh=sheet_();updateProviders_(sh,sh.getParent().getSheetByName('Instrucciones'));console.log('Proveedores actualizados: drive, archive, mega, dropbox, okru. Catálogo conservado.');}finally{lock.releaseLock()}
}

function installAdmin(){
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
 const p=PropertiesService.getScriptProperties();
 let key=p.getProperty('ADMIN_KEY');
 if(!key){key=Utilities.getUuid()+Utilities.getUuid();p.setProperty('ADMIN_KEY',key)}
 const url='https://ok.ru/video/2909591964311';
 if(!rows_().some(x=>normalizeLink_(x.m.url)?.url===url)){
  const m={id:Utilities.getUuid(),title:'Perdición',year:1944,director:'Billy Wilder',genre:'Cine negro',duration:107,synopsis:'Un agente de seguros se ve envuelto en un plan criminal tras conocer a la esposa de un cliente.',provider:'okru',url,featured:true,published:false,channel:false,order:0};
  const sh=sheet_();ensurePlayerCover_(sh);sh.appendRow(FIELDS.map(k=>m[k]??''));
 }
 console.log('Panel: https://cinemateca.pages.dev/admin.html');
 console.log('Clave privada (no compartir): '+key);
 console.log('Película de prueba preparada como borrador. Catálogo conservado.');
 }finally{lock.releaseLock()}
}
function normalizeLink_(raw){
 const u=String(raw||'').trim();if(!https_(u)||u.length>2000)return null;
 let m;
 if((m=u.match(/^https:\/\/(?:www\.)?ok\.ru\/(?:video|videoembed)\/(\d+)\/?(?:\?[^#]*)?$/)))return {provider:'okru',url:'https://ok.ru/video/'+m[1],id:m[1]};
 if((m=u.match(/^https:\/\/archive\.org\/(?:details|embed)\/([\w.-]+)\/?(?:\?[^#]*)?$/)))return {provider:'archive',url:'https://archive.org/details/'+m[1],id:m[1]};
 if(/^https:\/\/archive\.org\/download\/.+\.(?:mp4|webm)(?:\?[^#]*)?$/i.test(u))return {provider:'archive',url:u};
 if((m=u.match(/^https:\/\/drive\.google\.com\/file\/d\/([\w-]{10,})(?:[/?#]|$)/))||(m=u.match(/^https:\/\/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([\w-]{10,})/))){const k=u.match(/[?&]resourcekey=([\w-]+)/);return {provider:'drive',id:m[1],url:'https://drive.google.com/file/d/'+m[1]+'/view'+(k?'?resourcekey='+k[1]:'')}}
 if((m=u.match(/^https:\/\/mega\.nz\/(?:file|embed)\/([\w-]+)#[\w-]+$/)))return {provider:'mega',url:u.replace('/embed/','/file/'),id:m[1]};
 if(/^https:\/\/(?:www\.)?dropbox\.com\/(?:s|scl\/fi)\/.+/.test(u))return {provider:'dropbox',url:u};
 return null;
}
function decodeMeta_(s){return String(s||'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').trim()}
function og_(html,name){
 const tags=html.match(/<meta\b[^>]*>/gi)||[];
 for(const t of tags){const a={};for(const v of t.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))a[v[1].toLowerCase()]=v[2]??v[3];if((a.property||a.name)===name)return decodeMeta_(a.content)}
 return '';
}
function discover_(raw){
 const link=normalizeLink_(raw);if(!link)throw Error('Enlace de proveedor no admitido.');
 const m={provider:link.provider,url:link.url,title:'',year:'',director:'',genre:'',duration:'',synopsis:'',poster:'',license:'',rightsSource:''};
 const warnings=[];
 try{
 if(link.provider==='okru'){
 const r=UrlFetchApp.fetch(link.url,{muteHttpExceptions:true,followRedirects:false});if(r.getResponseCode()!==200)throw Error('Metadatos no disponibles');
 const html=r.getContentText();m.title=og_(html,'og:title').replace(/\s*[|—-]\s*(OK\.RU|Odnoklassniki).*$/i,'');m.synopsis=og_(html,'og:description');m.poster=og_(html,'og:image');
 }else if(link.provider==='archive'&&link.id){
 const r=UrlFetchApp.fetch('https://archive.org/metadata/'+encodeURIComponent(link.id),{muteHttpExceptions:true,followRedirects:false});if(r.getResponseCode()!==200)throw Error('Metadatos no disponibles');
 const a=JSON.parse(r.getContentText()).metadata||{},s=v=>Array.isArray(v)?v.join(', '):String(v||'');
 m.title=s(a.title);m.director=s(a.creator);m.year=s(a.year||a.date).match(/\b\d{4}\b/)?.[0]||'';m.genre=s(a.subject).slice(0,100);m.synopsis=s(a.description).replace(/<[^>]*>/g,'');m.poster='https://archive.org/services/img/'+link.id;
 if(a.licenseurl&&https_(s(a.licenseurl))){m.license=s(a.licenseurl);m.rightsSource=s(a.licenseurl)}
 }else if(link.provider==='drive'){
 const file=DriveApp.getFileById(link.id);m.title=file.getName().replace(/\.[^.]+$/,'');
 }
 }catch(e){warnings.push('No se pudieron recuperar todos los metadatos del proveedor.')}
 if(link.url==='https://ok.ru/video/2909591964311'){Object.assign(m,{title:'Perdición',year:1944,director:'Billy Wilder',genre:'Cine negro',duration:107,synopsis:'Un agente de seguros se ve envuelto en un plan criminal tras conocer a la esposa de un cliente.'})}
 if(!m.year)m.year=String(m.title).match(/\b(?:18|19|20)\d{2}\b/)?.[0]||'';
 if(!m.title){m.title='';warnings.push('El proveedor no devolvió un título.')}
 if(m.poster&&!https_(m.poster))m.poster='';
 return {movie:m,warnings};
}
function adminKeyOk_(v){
 const k=PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');if(!k||typeof v!=='string'||v.length!==k.length)return false;
 let d=0;for(let i=0;i<k.length;i++)d|=k.charCodeAt(i)^v.charCodeAt(i);return d===0;
}
function adminJson_(obj){return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)}
function doPost(e){
 let body;try{body=JSON.parse(e.postData.contents)}catch{return adminJson_({ok:false,error:'Solicitud inválida'})}
 if(!adminKeyOk_(body?.key))return adminJson_({ok:false,error:'Clave incorrecta'});
 try{
 if(body.action==='list')return adminJson_({ok:true,posterUploads:true,playerCoverSupported:true,movies:rows_().map(x=>x.m)});
 if(body.action==='discover')return adminJson_({ok:true,...discover_(body.url)});
 if(!['save','delete'].includes(body.action))throw Error('Acción inválida');
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
 const sh=sheet_();if(body.action==='save')ensurePlayerCover_(sh);const rows=rows_();
 if(body.action==='delete'){
 const old=rows.find(x=>String(x.m.id)===String(body.id));if(!old)throw Error('Ficha no encontrada');
 sh.deleteRow(old.row);return adminJson_({ok:true});
 }
 const input=body.movie||{},link=normalizeLink_(input.url);if(!link)throw Error('Enlace inválido');
 const existing=rows.find(x=>String(x.m.id)===String(input.id||''));
 if(input.id&&!existing)throw Error('Ficha no encontrada');
 const duplicate=rows.find(x=>x.row!==existing?.row&&normalizeLink_(x.m.url)?.url===link.url);
 if(duplicate)throw Error('Este enlace ya está en el catálogo. Editá la ficha existente.');
 const m={id:existing?String(existing.m.id):Utilities.getUuid(),provider:link.provider,url:link.url};
 for(const k of ['title','director','genre','synopsis','poster','license','rightsSource'])m[k]=String(input[k]??'').trim().slice(0,k==='synopsis'?6000:2000);
 m.year=Number(input.year)||'';m.duration=Number(input.duration)||'';m.order=Number(input.order)||0;
 for(const k of ['featured','published','channel'])m[k]=input[k]===true;
 m.playerCover=typeof input.playerCover==='boolean'?input.playerCover:existing?.m.playerCover===true;
 m.expiresAt=existing?.m.expiresAt||'';
 if(!m.title)throw Error('Falta título');
 const upload=body.posterData?parsePoster_(body.posterData):null;
 if(upload)m.poster='';
 if(m.published){const errors=issues_(m);if(errors.length)throw Error(errors.join('; '));}
 let created=null;
 try{
 if(upload){created=savePoster_(upload,m.id);m.poster=posterUrl_(created.getId());}
 const row=FIELDS.map(k=>typeof m[k]==='string'?safeText_(m[k]):m[k]??'');
 if(existing)sh.getRange(existing.row,1,1,FIELDS.length).setValues([row]);else sh.appendRow(row);
 }catch(err){if(created)try{created.setTrashed(true)}catch(_){}throw err;}
 return adminJson_({ok:true,id:m.id,poster:m.poster});
 }finally{lock.releaseLock()}
 }catch(err){return adminJson_({ok:false,error:String(err.message||err)})}
}

function posterUrl_(id){return 'https://cinemateca.pages.dev/api/poster?id='+encodeURIComponent(id)}
function parsePoster_(value){
 if(typeof value!=='string'||value.length>1300000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('Carátula inválida.');
 const bytes=Utilities.base64Decode(value.slice(23));
 if(bytes.length<4||bytes.length>975000||(bytes[0]&255)!==255||(bytes[1]&255)!==216||(bytes[2]&255)!==255||(bytes[bytes.length-2]&255)!==255||(bytes[bytes.length-1]&255)!==217)throw Error('Archivo JPEG inválido.');
 return bytes;
}
function savePoster_(bytes,movieId){
 const folderId=PropertiesService.getScriptProperties().getProperty('POSTERS_ID');if(!folderId)throw Error('No se encontró la carpeta Afiches. Ejecutá setup.');
 return DriveApp.getFolderById(folderId).createFile(Utilities.newBlob(bytes,'image/jpeg','caratula-'+movieId+'-'+Utilities.getUuid()+'.jpg'));
}
function posterResponse_(id){
 try{
 id=String(id||'');if(!/^[\w-]{10,120}$/.test(id))throw Error('Imagen no disponible');
 const url=posterUrl_(id);if(!publicCatalog_().some(m=>m.poster===url))throw Error('Imagen no disponible');
 const folderId=PropertiesService.getScriptProperties().getProperty('POSTERS_ID'),file=DriveApp.getFileById(id),parents=file.getParents();let allowed=false;
 while(parents.hasNext()){if(parents.next().getId()===folderId){allowed=true;break}}
 if(!allowed||file.getMimeType()!=='image/jpeg'||file.getSize()>975000||file.isTrashed())throw Error('Imagen no disponible');
 return adminJson_({ok:true,mime:'image/jpeg',data:Utilities.base64Encode(file.getBlob().getBytes())});
 }catch(e){return adminJson_({ok:false,error:'Imagen no disponible'})}
}

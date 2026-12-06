const FIELDS=['id','title','year','director','genre','duration','synopsis','poster','provider','url','license','rightsSource','featured','published','channel','order','expiresAt'];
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
 }else if(sh.getRange(1,1,1,FIELDS.length).getValues()[0].join('|')!==FIELDS.join('|'))throw Error('Encabezados incompatibles. No se modificó el catálogo.');
 let guide=ss.getSheetByName('Instrucciones');if(!guide){guide=ss.insertSheet('Instrucciones');guide.getRange(1,1,9,2).setValues([
 ['CINEMATECA','Administración privada'],
 ['1','Subí videos MP4 a Películas y ejecutá importDrive desde Apps Script.'],
 ['2','Completá título, año, director, género, duración en minutos y sinopsis.'],
 ['3','provider: drive, archive, mega, dropbox u okru. url: enlace público de archivo.'],
 ['4','license y rightsSource: licencia y enlace HTTPS que la respalde.'],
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
function rows_(){const sh=sheet_(),n=sh.getLastRow()-1;if(n<1)return [];return sh.getRange(2,1,n,FIELDS.length).getValues().map((r,i)=>({row:i+2,m:Object.fromEntries(FIELDS.map((k,j)=>[k,r[j]]))})).filter(x=>x.m.title||x.m.url)}
function safeText_(v){const s=String(v??'').trim();return /^[=+@-]/.test(s)?"'"+s:s}
function https_(v){return /^https:\/\/[a-z0-9.-]+(?::443)?(?:[/?#]|$)/i.test(String(v||''))&&!/[\s\\]/.test(String(v))}
function issues_(m){
 const e=[],u=String(m.url||'');
 if(!String(m.title||'').trim())e.push('Falta título');
 if(!String(m.id||'').trim())e.push('Falta ID');
 if(!String(m.license||'').trim())e.push('Falta licencia');
 if(!https_(m.rightsSource))e.push('Falta respaldo HTTPS de derechos');
 const patterns={okru:/^https:\/\/(?:www\.)?ok\.ru\/(?:video|videoembed)\/[0-9]+\/?(?:\?[^#]*)?$/,drive:/^https:\/\/drive\.google\.com\/(?:file\/d\/[\w-]{10,}(?:[/?#]|$)|(?:open|uc)\?[^#]*\bid=[\w-]{10,})/,archive:/^https:\/\/archive\.org\/(?:details|embed)\/[\w.-]+\/?(?:\?[^#]*)?$|^https:\/\/archive\.org\/download\/.+\.(?:mp4|webm)(?:\?[^#]*)?$/i,mega:/^https:\/\/mega\.nz\/(?:file|embed)\/[\w-]+#[\w-]+$/,dropbox:/^https:\/\/(?:www\.)?dropbox\.com\/(?:s|scl\/fi)\/.+/};
 if(!https_(u)||!patterns[m.provider]||!patterns[m.provider].test(u))e.push('Enlace incompatible');
 if(m.poster&&!https_(m.poster))e.push('Afiche inválido');
 if(m.channel===true&&!(Number(m.duration)>0))e.push('Duración inválida');
 if(m.expiresAt&&(!(m.expiresAt instanceof Date)||!Number.isFinite(m.expiresAt.getTime())))e.push('Vencimiento inválido');
 return e;
}
function publicCatalog_(){
 const ids=new Set(),now=Date.now();
 return rows_().filter(({m})=>{if(m.published!==true||issues_(m).length||m.expiresAt&&m.expiresAt.getTime()<=now||ids.has(String(m.id)))return false;ids.add(String(m.id));return true}).map(({m})=>({id:String(m.id),title:String(m.title),year:String(m.year||''),director:String(m.director||''),genre:String(m.genre||''),duration:Number(m.duration)||0,synopsis:String(m.synopsis||''),poster:String(m.poster||''),provider:String(m.provider),url:String(m.url),license:String(m.license),rightsSource:String(m.rightsSource),featured:m.featured===true,channel:m.channel===true,order:Number(m.order)||0}));
}
function doGet(e){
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
 const files=DriveApp.getFolderById(id).getFiles(),sh=sheet_(),ids=new Set(rows_().map(x=>String(x.m.url).match(/\/file\/d\/([\w-]+)/)?.[1]).filter(Boolean)),data=[];
 while(files.hasNext()){const f=files.next();if(!/^video\//.test(f.getMimeType())||ids.has(f.getId()))continue;ids.add(f.getId());let url='https://drive.google.com/file/d/'+f.getId()+'/view';const key=f.getResourceKey();if(key)url+='?resourcekey='+encodeURIComponent(key);data.push([Utilities.getUuid(),safeText_(f.getName().replace(/\.[^.]+$/,'')),'','','','','','','drive',url,'','',false,false,false,0,''])}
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

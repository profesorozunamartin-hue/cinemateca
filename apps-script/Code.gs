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
 sh.getRange('I2:I').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['drive','archive','mega','dropbox','okru','tokyvideo','youtube'],true).setAllowInvalid(false).build());
 sh.getRange('Q2:Q').setNumberFormat('yyyy-mm-dd hh:mm');
 sh.getRange(1,1,sh.getMaxRows(),FIELDS.length).createFilter();
 }else ensurePlayerCover_(sh);
 let guide=ss.getSheetByName('Instrucciones');if(!guide){guide=ss.insertSheet('Instrucciones');guide.getRange(1,1,9,2).setValues([
 ['CINEMATECA','Administración privada'],
 ['1','Subí videos MP4 a Películas y ejecutá importDrive desde Apps Script.'],
 ['2','Completá título, año, director, género, duración en minutos y sinopsis.'],
 ['3','provider: drive, archive, mega, dropbox, okru, tokyvideo o youtube. url: enlace público de archivo.'],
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
 const patterns={youtube:/^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/,tokyvideo:/^https:\/\/www\.tokyvideo\.com\/embed\/[1-9]\d{0,14}$/,okru:/^https:\/\/(?:www\.)?ok\.ru\/(?:video|videoembed)\/[0-9]+\/?(?:\?[^#]*)?$/,drive:/^https:\/\/drive\.google\.com\/(?:file\/d\/[\w-]{10,}(?:[/?#]|$)|(?:open|uc)\?[^#]*\bid=[\w-]{10,})/,archive:/^https:\/\/archive\.org\/(?:details|embed)\/[\w.-]+\/?(?:\?[^#]*)?$|^https:\/\/archive\.org\/download\/.+\.(?:mp4|webm)(?:\?[^#]*)?$/i,mega:/^https:\/\/mega\.nz\/(?:file|embed)\/[\w-]+#[\w-]+$/,dropbox:/^https:\/\/(?:www\.)?dropbox\.com\/(?:s|scl\/fi)\/.+/};
 if(!https_(u)||!patterns[m.provider]||!patterns[m.provider].test(u))e.push('Enlace incompatible');
 if(m.poster&&!https_(m.poster))e.push('Afiche inválido');
 if(m.channel===true&&!(Number(m.duration)>0))e.push('Duración inválida');
 if(m.expiresAt&&(!(m.expiresAt instanceof Date)||!Number.isFinite(m.expiresAt.getTime())))e.push('Vencimiento inválido');
 return e;
}
function publicCatalog_(){
 const ids=new Set(),now=Date.now();let art=new Map();try{art=tmdbRecords_()}catch(err){console.warn('Imágenes TMDB no disponibles: '+String(err.message||err))}
 return rows_().filter(({m})=>{if(m.published!==true||issues_(m).length||m.expiresAt&&m.expiresAt.getTime()<=now||ids.has(String(m.id)))return false;ids.add(String(m.id));return true}).map(({m})=>({id:String(m.id),title:String(m.title),year:String(m.year||''),director:String(m.director||''),genre:String(m.genre||''),duration:Number(m.duration)||0,synopsis:String(m.synopsis||''),poster:String(m.poster||''),provider:String(m.provider),url:String(m.url),license:String(m.license),rightsSource:String(m.rightsSource),featured:m.featured===true,channel:m.channel===true,order:Number(m.order)||0,playerCover:m.playerCover===true,...tmdbPublicArt_(m,art)}));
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
 sh.getRange('I2:I').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['drive','archive','mega','dropbox','okru','tokyvideo','youtube'],true).setAllowInvalid(false).build());
 if(guide)guide.getRange('B4').setValue('provider: drive, archive, mega, dropbox, okru, tokyvideo o youtube. url: enlace público de archivo o video.');
}
function upgradeProviders(){
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{const sh=sheet_();updateProviders_(sh,sh.getParent().getSheetByName('Instrucciones'));console.log('Proveedores actualizados: drive, archive, mega, dropbox, okru, tokyvideo. Catálogo conservado.');}finally{lock.releaseLock()}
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
 if((m=u.match(/^https:\/\/(?:www\.)?youtube\.com\/watch\?(?:[^#]*&)?v=([A-Za-z0-9_-]{11})(?:&[^#]*)?$/))||(m=u.match(/^https:\/\/(?:www\.)?youtube\.com\/embed\/([A-Za-z0-9_-]{11})\/?(?:\?[^#]*)?$/))||(m=u.match(/^https:\/\/youtu\.be\/([A-Za-z0-9_-]{11})\/?(?:\?[^#]*)?$/)))return {provider:'youtube',url:'https://www.youtube.com/watch?v='+m[1],id:m[1]};
 if((m=u.match(/^https:\/\/(?:www\.)?tokyvideo\.com\/(?:[a-z]{2}\/)?embed\/([1-9]\d{0,14})\/?(?:\?[^#]*)?$/i)))return {provider:'tokyvideo',url:'https://www.tokyvideo.com/embed/'+m[1],id:m[1]};
 if((m=u.match(/^https:\/\/(?:www\.)?tokyvideo\.com\/(?:([a-z]{2})\/)?video\/([a-z0-9][a-z0-9_-]{0,250})\/?(?:\?[^#]*)?$/i)))return {provider:'tokyvideo',url:'https://www.tokyvideo.com/'+(m[1]?m[1].toLowerCase()+'/':'')+'video/'+m[2],page:true};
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
// Only official Tokyvideo embeds are accepted; never extract a media stream.
function tokyEmbedFromHtml_(html){
 const candidates=new Set();
 function add(raw){
  const u=String(raw||'').replace(/&amp;/g,'&').trim();
  const m=u.match(/^https:\/\/(?:www\.)?tokyvideo\.com\/(?:[a-z]{2}\/)?embed\/([1-9]\d{0,14})\/?(?:\?[^#]*)?$/i);
  if(m)candidates.add(m[1]);
 }
 for(const key of ['og:video','og:video:url','og:video:secure_url','twitter:player'])add(og_(html,key));
 if(candidates.size===1)return 'https://www.tokyvideo.com/embed/'+[...candidates][0];
 if(candidates.size>1)return '';
 // Share dialogs may contain escaped HTML or a JSON-escaped embed URL.
 const normalized=String(html).replace(/\\\//g,'/').replace(/&quot;|&#34;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
 for(const m of normalized.matchAll(/https:\/\/(?:www\.)?tokyvideo\.com\/(?:[a-z]{2}\/)?embed\/([1-9]\d{0,14})(?=[/?#"'\\\s<>]|$)/gi))candidates.add(m[1]);
 return candidates.size===1?'https://www.tokyvideo.com/embed/'+[...candidates][0]:'';
}
function resolveTokyLink_(link){
 if(!link.page)return {link,html:''};
 const fallback='Tokyvideo no devolvió un código de inserción único. En Compartir, copiá el enlace oficial de inserción (https://www.tokyvideo.com/embed/...) y pegalo en CineMATE.';
 let html;
 try{
  const r=UrlFetchApp.fetch(link.url,{muteHttpExceptions:true,followRedirects:false});
  if(r.getResponseCode()!==200)throw Error(fallback);
  html=r.getContentText();
 }catch(e){throw Error(fallback)}
 const embed=tokyEmbedFromHtml_(html);if(!embed)throw Error(fallback);
 return {link:normalizeLink_(embed),html};
}
function discover_(raw){
 let link=normalizeLink_(raw);if(!link)throw Error('Enlace de proveedor no admitido.');
 let tokyHtml='';
 if(link.provider==='tokyvideo'){const resolved=resolveTokyLink_(link);link=resolved.link;tokyHtml=resolved.html;}
 const m={provider:link.provider,url:link.url,title:'',year:'',director:'',genre:'',duration:'',synopsis:'',poster:'',license:'',rightsSource:''};
 const warnings=[];
 try{
 if(link.provider==='tokyvideo'){
 if(tokyHtml){m.title=og_(tokyHtml,'og:title').replace(/\s*[|—-]\s*TokyVideo.*$/i,'');m.synopsis=og_(tokyHtml,'og:description');m.poster=og_(tokyHtml,'og:image')}
 }else if(link.provider==='okru'){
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
 if(body.action==='list')return adminJson_(tmdbAdminList_());
 if(body.action==='tmdbBootstrap')return adminJson_(tmdbBootstrap_(body));
 if(body.action==='tmdbPreview')return adminJson_(tmdbPreview_(body.bankId));
 if(body.action==='actorPhoto')return adminJson_(actorPhotoSave_(body));
 if(body.action==='discover')return adminJson_({ok:true,...discover_(body.url)});
 if(!['save','delete'].includes(body.action))throw Error('Acción inválida');
 // Resolve a public Tokyvideo page before acquiring the spreadsheet lock.
 let resolvedLink=null;
 if(body.action==='save'){
  const parsed=normalizeLink_(body.movie?.url);
  if(!parsed)throw Error('Enlace inválido');
  resolvedLink=parsed.provider==='tokyvideo'?resolveTokyLink_(parsed).link:parsed;
 }
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
 const sh=sheet_();if(body.action==='save')ensurePlayerCover_(sh);const rows=rows_();
 if(body.action==='delete'){
 const old=rows.find(x=>String(x.m.id)===String(body.id));if(!old)throw Error('Ficha no encontrada');
 sh.deleteRow(old.row);return adminJson_({ok:true});
 }
 const input=body.movie||{},link=resolvedLink;if(!link)throw Error('Enlace inválido');
 const existing=rows.find(x=>String(x.m.id)===String(input.id||''));
 if(input.id&&!existing)throw Error('Ficha no encontrada');
 const duplicate=rows.find(x=>x.row!==existing?.row&&normalizeLink_(x.m.url)?.url===link.url);
 if(body.bankId){const records=tmdbRecords_(),bank=records.get('bank:'+String(body.bankId))?.data;if(bank?.film){const candidate={...bank.film,tmdbId:bank.tmdbId||bank.film.tmdbId};if(rows.some(x=>x.row!==existing?.row&&tmdbSame_(candidate,{...x.m,...tmdbPublicArt_(x.m,records)})))throw Error('Esta película ya tiene una ficha guardada.');}}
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
 if(link.provider==='youtube')updateProviders_(sh,sh.getParent().getSheetByName('Instrucciones'));
 if(link.provider==='tokyvideo'&&PropertiesService.getScriptProperties().getProperty('TOKYVIDEO_VALIDATION_V1')!=='1'){
  updateProviders_(sh,sh.getParent().getSheetByName('Instrucciones'));
  PropertiesService.getScriptProperties().setProperty('TOKYVIDEO_VALIDATION_V1','1');
 }
 if(existing)sh.getRange(existing.row,1,1,FIELDS.length).setValues([row]);else sh.appendRow(row);
 if(body.bankId)try{tmdbLinkBank_(String(body.bankId),m)}catch(err){console.error('No se pudo vincular el fondo TMDB: '+String(err.message||err))}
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
 const url=posterUrl_(id);if(!publicCatalog_().some(m=>m.poster===url||m.cast?.some(a=>a.manualPhoto===url)))throw Error('Imagen no disponible');
 const folderId=PropertiesService.getScriptProperties().getProperty('POSTERS_ID'),file=DriveApp.getFileById(id),parents=file.getParents();let allowed=false;
 while(parents.hasNext()){if(parents.next().getId()===folderId){allowed=true;break}}
 if(!allowed||file.getMimeType()!=='image/jpeg'||file.getSize()>975000||file.isTrashed())throw Error('Imagen no disponible');
 return adminJson_({ok:true,mime:'image/jpeg',data:Utilities.base64Encode(file.getBlob().getBytes())});
 }catch(e){return adminJson_({ok:false,error:'Imagen no disponible'})}
}


// TMDB editorial automation. Uses the original spreadsheet; no new Drive folders,
// no change to the columns/IDs of Películas, and no automatic publication.
const TMDB_TAB='TMDB Editorial',TMDB_HOURLY=10,TMDB_RUNTIME_MS=180000;
const TMDB_TOKEN_PROP='TMDB_READ_TOKEN',TMDB_TRIGGER_PROP='TMDB_AUTOMATION_ACTIVE';
function tmdbSheet_(create=false){
 const id=PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
 if(!id)return null;
 const ss=SpreadsheetApp.openById(id);let sh=ss.getSheetByName(TMDB_TAB);
 if(!sh&&create){sh=ss.insertSheet(TMDB_TAB);sh.getRange(1,1,1,2).setValues([['key','json']]);sh.setFrozenRows(1);sh.setColumnWidth(1,220);sh.setColumnWidth(2,600)}
 return sh;
}
function tmdbRecords_(){
 const map=new Map(),sh=tmdbSheet_();if(!sh||sh.getLastRow()<2)return map;
 sh.getRange(2,1,sh.getLastRow()-1,2).getValues().forEach((r,i)=>{try{if(r[0])map.set(String(r[0]),{row:i+2,data:JSON.parse(r[1])})}catch(_){}});
 return map;
}
function tmdbPut_(sh,map,key,data){
 const old=map.get(key),row=old?old.row:sh.getLastRow()+1;
 if(row>sh.getMaxRows())sh.insertRowsAfter(sh.getMaxRows(),Math.max(100,row-sh.getMaxRows()));
 sh.getRange(row,1,1,2).setValues([[key,JSON.stringify(data)]]);map.set(key,{row,data});
}
function tmdbFold_(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}
function tmdbYear_(s){const y=String(s||'').match(/^\d{4}/);return y?Number(y[0]):0}
function tmdbNames_(m){return [...new Set([m.title,m.original,m.originalTitle,m.original_title,...(Array.isArray(m.aliases)?m.aliases:[])].map(tmdbFold_).filter(Boolean))]}
function tmdbFingerprint_(m){return JSON.stringify([tmdbFold_(m.title),tmdbYear_(m.year),tmdbFold_(m.director)])}
function tmdbSame_(a,b){
 if(a.tmdbId&&b.tmdbId&&Number(a.tmdbId)===Number(b.tmdbId))return true;
 if(!tmdbYear_(a.year)||tmdbYear_(a.year)!==tmdbYear_(b.year))return false;
 const names=new Set(tmdbNames_(a));return tmdbNames_(b).some(x=>names.has(x));
}
function tmdbDirectorYear_(a,b){return tmdbYear_(a.year)===tmdbYear_(b.year)&&!!tmdbFold_(a.director)&&tmdbFold_(a.director)===tmdbFold_(b.director)}
function tmdbPath_(s){return typeof s==='string'&&/^\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(s)}
function tmdbImageUrl_(p,size){return tmdbPath_(p)?'https://image.tmdb.org/t/p/'+size+p:''}
function tmdbSafeArt_(url,size){return typeof url==='string'&&new RegExp('^https://image\\.tmdb\\.org/t/p/'+size+'/[A-Za-z0-9_-]+\\.(?:jpg|jpeg|png|webp)$','i').test(url)}
function tmdbPublicArt_(m,records){
 const fp=tmdbFingerprint_(m),data=records.get('movie:'+m.id)?.data,castRecord=records.get('cast:'+m.id)?.data;
 const art=data?.fingerprint===fp?data:{};
 const cast=castRecord?.fingerprint===fp&&Array.isArray(castRecord.cast)&&castRecord.cast.length?castRecord.cast:art.cast;
 return {...(art.tmdbId?{tmdbId:art.tmdbId}:{}),...(tmdbSafeArt_(art.backdrop,'w1280')?{backdrop:art.backdrop}:{}),...(Array.isArray(cast)?{cast:tmdbCleanCast_(cast).map(a=>{const manual=records.get('person:'+a.id)?.data?.photo;return actorPhotoSafe_(manual)?{...a,manualPhoto:manual}:a})}:{})};
}
function actorPhotoSafe_(url){return typeof url==='string'&&url.length<=2000&&https_(url)}
function tmdbCleanCast_(list){
 const seen=new Set(),out=[];
 for(const a of Array.isArray(list)?list:[]){
  const id=Number(a?.id),name=String(a?.name||'').trim().slice(0,160);
  if(!Number.isSafeInteger(id)||id<=0||!name||seen.has(id))continue;
  seen.add(id);out.push({id,name,photo:tmdbSafeArt_(a.photo,'w185')?a.photo:''});
  if(out.length>=50)break;
 }
 return out;
}
// Store manual portraits independently from TMDB movie data.
function actorPhotoSave_(body){
 const id=Number(body.id),mode=body.mode;
 if(!Number.isSafeInteger(id)||id<=0)throw Error('Actor inválido.');
 if(!['upload','url','remove'].includes(mode))throw Error('Acción inválida.');
 const bytes=mode==='upload'?parsePoster_(body.photoData):null;
 const external=mode==='url'?String(body.photo||'').trim():'';
 if(mode==='url'&&(!actorPhotoSafe_(external)||/^https:\/\/(?:www\.)?cinemateca\.pages\.dev(?::443)?(?:[/?#]|$)/i.test(external)))throw Error('Ingresá una URL HTTPS pública de imagen externa.');
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
  const map=tmdbRecords_(),now=Date.now();
  if(!rows_().some(({m})=>m.published===true&&!issues_(m).length&&(!m.expiresAt||m.expiresAt.getTime()>now)&&tmdbPublicArt_(m,map).cast?.some(a=>a.id===id)))throw Error('El actor no tiene películas publicadas.');
  let created=null,photo=external;
  try{
   if(bytes){created=savePoster_(bytes,'actor-'+id);photo=posterUrl_(created.getId())}
   tmdbPut_(tmdbSheet_(true),map,'person:'+id,{photo,updatedAt:Date.now()});
  }catch(err){if(created)try{created.setTrashed(true)}catch(_){}throw err}
  return {ok:true,id,manualPhoto:photo};
 }finally{lock.releaseLock()}
}
function tmdbCast_(info){
 return tmdbCleanCast_((info.credits?.cast||info.cast||[]).map(a=>({id:a.id,name:a.name,photo:tmdbImageUrl_(a.profile_path,'w185')})));
}
function tmdbPending_(records){
 return [...records.entries()].filter(([k,v])=>k.startsWith('bank:')&&v.data.film).map(([k,{data}])=>({...data.film,...(data.poster?{poster:data.poster}:{}),...(data.backdrop?{backdrop:data.backdrop}:{}),...(data.tmdbId?{tmdbId:data.tmdbId}:{})}));
}
function tmdbAdminList_(){
 const p=PropertiesService.getScriptProperties(),records=tmdbRecords_(),movies=rows_().map(({m})=>({...m,...tmdbPublicArt_(m,records)}));
 return {ok:true,posterUploads:true,actorPhotosSupported:true,playerCoverSupported:true,movies,pending:tmdbPending_(records),tmdbAutomation:{configured:!!p.getProperty(TMDB_TOKEN_PROP),active:p.getProperty(TMDB_TRIGGER_PROP)==='1',seeded:p.getProperty('TMDB_BANK_SEEDED')==='1'}};
}
function tmdbBootstrap_(body){
 const p=PropertiesService.getScriptProperties(),token=String(body.token||'').trim();
 if(!/^[\w.-]{30,4096}$/.test(token))throw Error('Token TMDB inválido.');
 const bank=Array.isArray(body.bank)?body.bank:[];
 if(bank.length>2000)throw Error('Banco demasiado grande.');
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
  const sh=tmdbSheet_(true),map=tmdbRecords_(),add=[];
  for(const m of bank){
   if(!m||!/^classic-\d+$/.test(String(m.bankId))||!m.title||!tmdbYear_(m.year))continue;
   const k='bank:'+m.bankId;if(map.has(k))continue;
   const film={bankId:String(m.bankId),title:String(m.title),original:String(m.original||m.title),year:tmdbYear_(m.year),director:String(m.director||''),duration:Number(m.duration)||0,genre:String(m.genre||''),synopsis:String(m.synopsis||''),aliases:Array.isArray(m.aliases)?m.aliases.map(String).slice(0,15):[],poster:tmdbSafeArt_(m.poster,'w780')?m.poster:''};
   add.push([k,JSON.stringify({film})]);map.set(k,{data:{film}});
  }
  if(add.length){const required=sh.getLastRow()+add.length;if(required>sh.getMaxRows())sh.insertRowsAfter(sh.getMaxRows(),required-sh.getMaxRows());sh.getRange(sh.getLastRow()+1,1,add.length,2).setValues(add)}
  p.setProperty(TMDB_TOKEN_PROP,token);p.setProperty('TMDB_BANK_SEEDED','1');
 }finally{lock.releaseLock()}
 // Some deployments require the owner to authorize the trigger from the editor.
 try{tmdbInstallTrigger_()}catch(e){console.warn('Autorizar installTmdbAutomation desde el editor: '+String(e.message||e))}
 return tmdbAdminList_();
}
function tmdbInstallTrigger_(){
 const p=PropertiesService.getScriptProperties();
 if(!p.getProperty(TMDB_TOKEN_PROP)||p.getProperty('TMDB_BANK_SEEDED')!=='1')throw Error('Primero ingresá al panel de administración actualizado para sincronizar el banco y la clave.');
 const triggers=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='tmdbAutomation');
 if(!triggers.length||p.getProperty('TMDB_SCHEDULE_VERSION')!=='hourly-v2'){
  ScriptApp.newTrigger('tmdbAutomation').timeBased().everyHours(1).create();
  for(const t of triggers)ScriptApp.deleteTrigger(t);
  p.setProperty('TMDB_SCHEDULE_VERSION','hourly-v2');
 }else for(const t of triggers.slice(1))ScriptApp.deleteTrigger(t);
 p.setProperty(TMDB_TRIGGER_PROP,'1');
}
function installTmdbAutomation(){
 tmdbInstallTrigger_();
 const result=tmdbAutomation();console.log(JSON.stringify(result));return result;
}
function tmdbRequest_(path,params){
 const token=PropertiesService.getScriptProperties().getProperty(TMDB_TOKEN_PROP);
 if(!token)throw Error('TMDB no está configurado.');
 const qs=Object.keys(params||{}).map(k=>encodeURIComponent(k)+'='+encodeURIComponent(String(params[k]))).join('&');
 const r=UrlFetchApp.fetch('https://api.themoviedb.org/3/'+path+(qs?'?'+qs:''),{method:'get',headers:{Authorization:'Bearer '+token,Accept:'application/json'},muteHttpExceptions:true,followRedirects:false});
 if(r.getResponseCode()!==200)throw Error('TMDB HTTP '+r.getResponseCode());
 return JSON.parse(r.getContentText());
}
function tmdbDetails_(id,language='es-AR'){
 const info=tmdbRequest_('movie/'+Number(id),{language,append_to_response:'credits,images,alternative_titles',include_image_language:'es,en,null,'+(language==='es-AR'?'es-AR':'es-ES')});
 if(info.original_language&&!['es','en'].includes(info.original_language))info.images=tmdbRequest_('movie/'+Number(id)+'/images',{include_image_language:'es,en,null,'+info.original_language});
 return info;
}
function tmdbDirectors_(info){return [...new Set((info.credits?.crew||[]).filter(c=>c.job==='Director').map(c=>String(c.name||'')).filter(Boolean))]}
function tmdbChoosePoster_(info){
 const original=String(info.original_language||''),priority=x=>x.iso_639_1==='es'?3:x.iso_639_1===original?2:x.iso_639_1==='en'?1:0;
 const list=(info.images?.posters||[]).filter(x=>tmdbPath_(x.file_path)&&x.width>=500&&x.height>=700&&x.aspect_ratio>=.5&&x.aspect_ratio<=.83);
 list.sort((a,b)=>priority(b)-priority(a)||Number(b.width>=780)-Number(a.width>=780)||(b.vote_average||0)-(a.vote_average||0)||(b.vote_count||0)-(a.vote_count||0)||b.width-a.width);
 if(list.length)return tmdbImageUrl_(list[0].file_path,'w780');
 // Do not claim HD for a poster of unknown or insufficient resolution.
 return '';
}
function tmdbChooseBackdrop_(info){
 const list=(info.images?.backdrops||[]).filter(x=>tmdbPath_(x.file_path)&&x.width>=1280&&x.height>=720&&x.aspect_ratio>=1.65&&x.aspect_ratio<=2.2);
 list.sort((a,b)=>Number(b.iso_639_1==null)-Number(a.iso_639_1==null)||Number(b.width>=1920)-Number(a.width>=1920)||(b.vote_average||0)-(a.vote_average||0)||(b.vote_count||0)-(a.vote_count||0)||b.width-a.width);
 return list.length?tmdbImageUrl_(list[0].file_path,'w1280'):'';
}
function tmdbFromInfo_(info){return {tmdbId:Number(info.id),poster:tmdbChoosePoster_(info),backdrop:tmdbChooseBackdrop_(info),cast:tmdbCast_(info),genres:cmMovieGenreNames_(info)}}
function tmdbMatchInfo_(m,info,allowDirector){
 if(!info||!info.id||tmdbYear_(m.year)!==tmdbYear_(info.release_date))return false;
 const names=new Set(tmdbNames_(m)),titles=[info.title,info.original_title,...(info.alternative_titles?.titles||[]).map(x=>x.title)].map(tmdbFold_);
 const titleMatch=titles.some(t=>names.has(t)),dir=tmdbFold_(m.director);
 if(dir){
  const directors=tmdbDirectors_(info).map(tmdbFold_);
  if(!directors.some(n=>n===dir||(' '+dir+' ').includes(' '+n+' ')))return false;
 }
 return titleMatch||Boolean(allowDirector&&dir);
}
function tmdbLookup_(m){
 const year=tmdbYear_(m.year);if(!year)return null;
 if(m.tmdbId&&/^\d+$/.test(String(m.tmdbId))){const info=tmdbDetails_(m.tmdbId);return tmdbMatchInfo_(m,info,true)?tmdbFromInfo_(info):null}
 const queries=[...new Set([m.original,m.title,...(m.aliases||[])].filter(Boolean).map(String))].slice(0,3);
 const tried=new Set();
 for(const query of queries){
  const search=tmdbRequest_('search/movie',{query,year,language:'es-AR',include_adult:'false',page:1});
  const pool=(search.results||[]).filter(x=>Number.isInteger(x.id)&&tmdbYear_(x.release_date)===year&&!tried.has(x.id)).slice(0,5),exact=pool.filter(x=>tmdbNames_(m).includes(tmdbFold_(x.title))||tmdbNames_(m).includes(tmdbFold_(x.original_title)));
  const candidates=exact.length?exact:tmdbFold_(m.director)?pool:[];
  const matched=[];
  for(const x of candidates.slice(0,3)){tried.add(x.id);const info=tmdbDetails_(x.id);if(tmdbMatchInfo_(m,info,false))matched.push(info)}
  if(matched.length===1)return tmdbFromInfo_(matched[0]);
  if(matched.length>1)return null;
 }
 return null;
}
function tmdbSettled_(record){
 return !!record&&(['complete','partial','none'].includes(record.state)||(record.state==='error'&&Number(record.attempts||1)>=3));
}
function tmdbDue_(record,now){
 if(!record)return true;
 if(tmdbSettled_(record))return false;
 return record.state!=='error'||!record.at||now-Number(record.at)>=55*60000;
}
function tmdbResult_(old,result,error){
 const now=Date.now();
 if(error)return {...old,state:'error',attempts:Number(old.state==='error'?(old.attempts||1):0)+1,at:now};
 if(!result)return {...old,state:'none',at:now};
 const next={...old,...result,poster:result.poster||old.poster||'',backdrop:result.backdrop||old.backdrop||'',at:now};
 next.state=next.poster&&next.backdrop?'complete':next.poster||next.backdrop?'partial':'none';return next;
}
function tmdbUpdateBank_(bankId){
 const key='bank:'+bankId,initial=tmdbRecords_().get(key)?.data;if(!initial?.film)return null;
 const film={...initial.film,...(initial.tmdbId?{tmdbId:initial.tmdbId}:{})};
 if(!tmdbDue_(initial,Date.now()))return {...film,poster:initial.poster||film.poster||'',backdrop:initial.backdrop||'',tmdbId:initial.tmdbId};
 let result=null,error=false;try{result=tmdbLookup_(film)}catch(e){error=true;console.warn('TMDB: '+String(e.message||e))}
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
  const map=tmdbRecords_(),old=map.get(key)?.data;if(!old?.film)return null;
  const next=old.state==='complete'?old:tmdbResult_(old,result,error);tmdbPut_(tmdbSheet_(true),map,key,next);
  return {...next.film,poster:next.poster||next.film.poster||'',backdrop:next.backdrop||'',tmdbId:next.tmdbId};
 }finally{lock.releaseLock()}
}
function tmdbPreview_(id){
 id=String(id||'');if(!/^(?:classic-\d+|tmdb-\d+)$/.test(id))throw Error('Ficha inválida.');
 if(!PropertiesService.getScriptProperties().getProperty(TMDB_TOKEN_PROP))return {ok:true,film:null};
 const stage=PropertiesService.getScriptProperties().getProperty('TMDB_INITIAL_STAGE')||'published';
 if(stage==='pending')return {ok:true,film:tmdbUpdateBank_(id)};
 const old=tmdbRecords_().get('bank:'+id)?.data;
 return {ok:true,film:old?.film?{...old.film,poster:old.poster||old.film.poster||'',backdrop:old.backdrop||'',tmdbId:old.tmdbId}:null};
}
function tmdbLinkBank_(bankId,m){
 const map=tmdbRecords_(),bank=map.get('bank:'+bankId)?.data;if(!bank?.film||!tmdbSame_(bank.film,m))return;
 const record={fingerprint:tmdbFingerprint_(m),tmdbId:bank.tmdbId||bank.film.tmdbId||0,poster:bank.poster||'',backdrop:bank.backdrop||'',posterAtSync:String(m.poster||''),state:bank.state||'partial',at:Date.now(),...(Array.isArray(bank.cast)?{cast:tmdbCleanCast_(bank.cast)}:{})};
 tmdbPut_(tmdbSheet_(true),map,'movie:'+m.id,record);
}
function tmdbUpdateMovie_(movie){
 const key='movie:'+movie.id,fp=tmdbFingerprint_(movie),old=tmdbRecords_().get(key)?.data;
 const prior=old?.fingerprint===fp?old:{fingerprint:fp};
 if(!tmdbDue_(prior,Date.now()))return false;
 let result=null,error=false;
 try{result=tmdbLookup_({...movie,...(prior.tmdbId?{tmdbId:prior.tmdbId}:{})})}catch(e){error=true;console.warn('TMDB: '+String(e.message||e))}
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
  const row=rows_().find(x=>String(x.m.id)===String(movie.id));
  if(!row||tmdbFingerprint_(row.m)!==fp)return false;
  const map=tmdbRecords_(),record=map.get(key)?.data;
  const current=record?.fingerprint===fp?record:{fingerprint:fp};
  const next=tmdbResult_(current,result,error);
  // Compare the original image with the current cell, preserving a manual edit
  // made during the lookup or after the first successful synchronization.
  const before=String(row.m.poster||''),unchanged=before===String(movie.poster||'');
  const manualChanged=typeof current.posterAtSync==='string'&&current.posterAtSync!==before;
  let changed=false;
  if(result?.poster&&tmdbSafeArt_(result.poster,'w780')&&unchanged&&!manualChanged&&(row.m.published===true||!before)){
   if(before!==result.poster){if(typeof next.previousPoster!=='string')next.previousPoster=before;sheet_().getRange(row.row,FIELDS.indexOf('poster')+1).setValue(result.poster);changed=true}
   next.posterAtSync=result.poster;
  }else if(typeof current.posterAtSync!=='string'&&unchanged&&result)next.posterAtSync=before;
  next.fingerprint=fp;tmdbPut_(tmdbSheet_(true),map,key,next);
  return changed;
 }finally{lock.releaseLock()}
}
function tmdbNewFilm_(info){
 const year=tmdbYear_(info.release_date),title=String(info.title||'').trim(),original=String(info.original_title||title).trim(),directors=tmdbDirectors_(info),genre=(info.genres||[]).map(x=>x.name).filter(Boolean).join(', '),synopsis=String(info.overview||'').trim(),duration=Number(info.runtime)||0,art=tmdbFromInfo_(info);
 if(year<1920||year>1999||!title||!directors.length||!genre||!synopsis||!duration||!art.poster||info.adult===true)return null;
 const film={bankId:'tmdb-'+info.id,tmdbId:info.id,title,original,year,director:directors.join(', '),duration,genre,synopsis,aliases:[...new Set((info.alternative_titles?.titles||[]).filter(x=>['AR','ES','MX','US','GB'].includes(x.iso_3166_1)).map(x=>String(x.title||'')).filter(Boolean))].slice(0,12),poster:art.poster};
 return {film,...art,state:art.backdrop?'complete':'partial',at:Date.now()};
}
function tmdbDiscover_(deadline){
 const p=PropertiesService.getScriptProperties(),hour=Math.floor(Date.now()/3600000);
 let quota,cursor;
 try{quota=JSON.parse(p.getProperty('TMDB_HOURLY_STATE')||'{}')}catch(_){quota={}}
 try{cursor=JSON.parse(p.getProperty('TMDB_DISCOVERY_CURSOR')||'{}')}catch(_){cursor={}}
 if(quota.hour!==hour)quota={hour,count:0};
 if(!Array.isArray(cursor.pages)||cursor.pages.length!==9)cursor={lane:0,pages:Array(9).fill(1),pos:0};
 const save=()=>p.setProperty('TMDB_DISCOVERY_CURSOR',JSON.stringify(cursor));
 let added=0,pagesScanned=0;
 while(quota.count<TMDB_HOURLY&&Date.now()<deadline-15000&&pagesScanned<20){
  if(cursor.pages.every(n=>n===0))break;
  const lane=cursor.lane%9,page=cursor.pages[lane];
  if(!page){cursor.lane=(lane+1)%9;cursor.pos=0;save();continue}
  const decade=1920+10*lane,spanish=lane===8;
  const params={language:'es-AR',include_adult:'false',include_video:'false','primary_release_date.gte':(spanish?1920:decade)+'-01-01','primary_release_date.lte':(spanish?1999:decade+9)+'-12-31','vote_count.gte':!spanish&&decade<=1930?5:20,'vote_average.gte':6,sort_by:'vote_count.desc',page};
  if(spanish)params.with_original_language='es';
  let found;try{found=tmdbRequest_('discover/movie',params)}catch(e){console.warn(String(e.message||e));break}
  pagesScanned++;
  const candidates=found.results||[];
  const records=tmdbRecords_(),known=[...tmdbPending_(records),...rows_().map(({m})=>({...m,...tmdbPublicArt_(m,records)}))];
  while(cursor.pos<candidates.length&&quota.count<TMDB_HOURLY&&Date.now()<deadline-15000){
   const x=candidates[cursor.pos];
   let data=null;
   if(x.poster_path&&x.id&&!known.some(m=>tmdbSame_(m,{tmdbId:x.id,title:x.title,original:x.original_title,year:tmdbYear_(x.release_date)}))){
    try{let info=tmdbDetails_(x.id);if(!info.overview&&Date.now()<deadline-15000)info=tmdbDetails_(x.id,'es-ES');data=tmdbNewFilm_(info)}
    catch(e){console.warn(String(e.message||e));if(/TMDB HTTP (?:401|403|429|5\d\d)/.test(String(e.message||e)))return added}
   }
   if(data&&!known.some(m=>tmdbSame_(m,data.film)||tmdbDirectorYear_(m,data.film))){
    const lock=LockService.getScriptLock();lock.waitLock(10000);
    try{
     const map=tmdbRecords_(),key='bank:'+data.film.bankId;
     const all=[...tmdbPending_(map),...rows_().map(({m})=>({...m,...tmdbPublicArt_(m,map)}))];
     if(!map.has(key)&&!all.some(m=>tmdbSame_(m,data.film)||tmdbDirectorYear_(m,data.film))){
      quota.count++;p.setProperty('TMDB_HOURLY_STATE',JSON.stringify(quota));
      tmdbPut_(tmdbSheet_(true),map,key,data);known.push(data.film);added++;
     }
    }finally{lock.releaseLock()}
   }
   cursor.pos++;save();
  }
  if(cursor.pos>=candidates.length){
   cursor.pages[lane]=page>=Math.min(500,Number(found.total_pages)||page)||!candidates.length?0:page+1;
   cursor.lane=(lane+1)%9;cursor.pos=0;save();
  }
 }
 return added;
}
// Enrich already published titles without changing any existing movie cells or artwork.
function tmdbSyncPublishedCast_(deadline,retryUnmatched=false){
 const initial=tmdbRecords_(),now=Date.now();let checked=0,updated=0;
 for(const {m} of rows_()){
  if(m.published!==true||issues_(m).length||m.expiresAt&&m.expiresAt.getTime()<=now)continue;
  const fp=tmdbFingerprint_(m),key='cast:'+m.id,old=initial.get(key)?.data,art=initial.get('movie:'+m.id)?.data;
  if(art?.fingerprint===fp&&Array.isArray(art.cast)&&art.cast.length)continue;
  if(old?.fingerprint===fp&&(Array.isArray(old.cast)&&old.cast.length||!retryUnmatched&&now-Number(old.at||0)<86400000))continue;
  if(Date.now()>=deadline-15000)break;
  checked++;let cast=null;
  try{
   const id=art?.fingerprint===fp?Number(art.tmdbId):0;
   if(Number.isSafeInteger(id)&&id>0){cast=tmdbCast_(tmdbRequest_('movie/'+id+'/credits',{language:'es-AR'}))}
   else{const match=tmdbLookup_(m);if(match)cast=match.cast}
  }catch(e){console.warn('TMDB reparto: '+String(e.message||e));if(/TMDB HTTP (?:401|403|429|5\d\d)/.test(String(e.message||e)))break}
  const lock=LockService.getScriptLock();if(!lock.tryLock(5000))continue;
  try{
   const current=rows_().find(x=>String(x.m.id)===String(m.id))?.m;
   if(!current||current.published!==true||tmdbFingerprint_(current)!==fp)continue;
   const map=tmdbRecords_(),record={fingerprint:fp,at:Date.now(),...(Array.isArray(cast)?{cast:tmdbCleanCast_(cast)}:{})};
   tmdbPut_(tmdbSheet_(true),map,key,record);if(record.cast?.length)updated++;
  }finally{lock.releaseLock()}
 }
 return {checked,updated};
}
// Manual backfill: only published films, no discovery, no fixed batch size.
function tmdbCastCoverage_(){
 const records=tmdbRecords_(),now=Date.now();let total=0,withCast=0,unmatched=0,notChecked=0;
 for(const {m} of rows_()){
  if(m.published!==true||issues_(m).length||m.expiresAt&&m.expiresAt.getTime()<=now)continue;
  total++;
  if(tmdbPublicArt_(m,records).cast?.length){withCast++;continue}
  const old=records.get('cast:'+m.id)?.data;
  if(old?.fingerprint===tmdbFingerprint_(m))unmatched++;else notChecked++;
 }
 return {publicadas:total,conReparto:withCast,sinReparto:total-withCast,sinCoincidenciaOReintento:unmatched,repartosPorRevisar:notChecked};
}
function syncPublishedCast(){
 const gate=LockService.getUserLock();
 if(!gate.tryLock(1000)){const busy={ok:true,busy:true};console.log(JSON.stringify(busy));return busy}
 try{
  if(!PropertiesService.getScriptProperties().getProperty(TMDB_TOKEN_PROP))throw Error('TMDB no está configurado.');
  const sync=tmdbSyncPublishedCast_(Date.now()+270000,true);
  const result={ok:true,repartosRevisados:sync.checked,repartosActualizados:sync.updated,...tmdbCastCoverage_()};
  console.log(JSON.stringify(result));return result;
 }finally{gate.releaseLock()}
}
function tmdbAutomation(){
 const gate=LockService.getUserLock();if(!gate.tryLock(1000))return {ok:true,busy:true};
 try{
  const p=PropertiesService.getScriptProperties();
  if(!p.getProperty(TMDB_TOKEN_PROP)||p.getProperty('TMDB_BANK_SEEDED')!=='1')return {ok:false,error:'Primero ingresá al panel actualizado.'};
  const deadline=Date.now()+TMDB_RUNTIME_MS;
  const genresSync=cmReviewGenres_(Math.min(deadline-60000,Date.now()+35000),12);
  const castSync=tmdbSyncPublishedCast_(deadline-30000);
  let stage=p.getProperty('TMDB_INITIAL_STAGE')||'published';
  let pub=0,drafts=0,bankProcessed=0,changed=0,added=0;
  const movies=()=>rows_().map(x=>x.m);
  const movieRecord=(map,m)=>{const a=map.get('movie:'+m.id)?.data;return a?.fingerprint===tmdbFingerprint_(m)?a:null};
  const remainingMovies=published=>{const map=tmdbRecords_();return movies().filter(m=>(published?m.published===true:m.published!==true&&!m.poster)&&!tmdbSettled_(movieRecord(map,m)))};
  const remainingBank=()=>{const map=tmdbRecords_(),existing=movies();return tmdbPending_(map).filter(m=>!existing.some(x=>tmdbSame_(x,m))&&!tmdbSettled_(map.get('bank:'+m.bankId)?.data))};
  const runMovies=published=>{
   const map=tmdbRecords_();
   for(const m of remainingMovies(published)){
    if(Date.now()>=deadline-15000)break;
    if(!tmdbDue_(movieRecord(map,m),Date.now()))continue;
    if(tmdbUpdateMovie_(m))changed++;
    if(published)pub++;else drafts++;
   }
  };
  if(stage==='published'){
   runMovies(true);
   if(!remainingMovies(true).length){stage='pending';p.setProperty('TMDB_INITIAL_STAGE',stage)}
  }
  if(stage==='pending'){
   runMovies(false);
   const map=tmdbRecords_();
   for(const m of remainingBank()){
    if(Date.now()>=deadline-15000)break;
    if(!tmdbDue_(map.get('bank:'+m.bankId)?.data,Date.now()))continue;
    tmdbUpdateBank_(m.bankId);bankProcessed++;
   }
   if(!remainingMovies(false).length&&!remainingBank().length){stage='discover';p.setProperty('TMDB_INITIAL_STAGE',stage)}
  }
  if(stage==='discover'&&Date.now()<deadline-15000)added=tmdbDiscover_(deadline);
  const result={ok:true,etapa:stage,publicadasRevisadas:pub,borradoresRevisados:drafts,caratulasActualizadas:changed,pendientesRevisadas:bankProcessed,publicadasPorRevisar:stage==='published'?remainingMovies(true).length:0,pendientesPorRevisar:stage==='discover'?0:remainingBank().length+remainingMovies(false).length,nuevasPendientes:added,repartosRevisados:castSync.checked,repartosActualizados:castSync.updated,...tmdbCastCoverage_(),generosRevisados:genresSync.revisadas,generosActualizados:genresSync.actualizadas.length,generosPendientes:genresSync.restantes};
  console.log(JSON.stringify(result));return result;
 }finally{gate.releaseLock()}
}


// Selección cerrada de veinte películas argentinas publicadas en YouTube.
const HIOX_ARGENTINAS=[
  [
    "La Tigra, Chaco",
    "f2RJNwwcSeU",
    75,
    "Federico Godfrid, Juan Pablo Sasiaín",
    "Drama"
  ],
  [
    "Mochila de plomo",
    "qFkRRODvqqU",
    68,
    "Darío Mascambroni",
    "Drama, Suspenso"
  ],
  [
    "Igual si llueve",
    "W9kDo9RIqBw",
    64,
    "Fernando Gatti",
    "Drama"
  ],
  [
    "Tres D",
    "3eJIyYrfXVI",
    91,
    "Rosendo Ruiz",
    "Drama, Romance"
  ],
  [
    "Infierno grande",
    "iBA7qpePHFo",
    74,
    "Alberto Romero",
    "Drama, Suspenso"
  ],
  [
    "Expiación",
    "3M7YuYNPGmY",
    87,
    "Raúl Perrone",
    "Drama"
  ],
  [
    "El cuento del tío",
    "Xh6iW7g9x5w",
    72,
    "Nacho Guggiari",
    "Comedia"
  ],
  [
    "Traslasierra",
    "8OjgvHxhMG8",
    84,
    "Juanpa Sasiaín",
    "Drama"
  ],
  [
    "Paula",
    "k1PDQT88TZI",
    93,
    "Florencia Wehbe",
    "Drama"
  ],
  [
    "Anuncian sismos",
    "t_N-XHQVmGw",
    67,
    "Caliri Marcow",
    "Drama"
  ],
  [
    "La máquina que escupe monstruos y la chica de mis sueños",
    "DxjmITCyIT8",
    87,
    "",
    "Ciencia ficción, Comedia"
  ],
  [
    "Primero enero",
    "nwJikb_SLmc",
    59,
    "Darío Mascambroni",
    "Drama"
  ],
  [
    "La estrella",
    "L8L7R7DgO4Y",
    64,
    "",
    "Drama"
  ],
  [
    "Maturita",
    "S6-OuCUrxGU",
    75,
    "Rosendo Ruiz",
    "Drama"
  ],
  [
    "Flipper",
    "qY7wOb2ZeaI",
    123,
    "Matías Szulanski",
    "Comedia, Policial"
  ],
  [
    "Ahora y siempre",
    "DtVyZ4IA1ME",
    65,
    "Rosendo Ruiz",
    "Drama"
  ],
  [
    "Mañana tal vez",
    "Xph-QWdKaoU",
    62,
    "Florencia Wehbe",
    "Drama"
  ],
  [
    "Minievo",
    "ymn5u3nhbdM",
    62,
    "Rosendo Ruiz",
    "Aventuras, Fantasía"
  ],
  [
    "El colchón",
    "tkK1TbaETfg",
    61,
    "María Eugenia Verón",
    "Comedia, Drama"
  ],
  [
    "Historias de hotel",
    "__6LrU854Z0",
    70,
    "Juanjo Martínez",
    "Comedia"
  ]
];

function hioxMatchMovie_(row){
 const [title,video,duration,director]=row;
 const names=new Set([tmdbFold_(title)]);
 const search=tmdbRequest_('search/movie',{query:title,language:'es-AR',include_adult:'false',page:1});
 const hits=(search.results||[]).filter(x=>Number.isInteger(x.id)&&(names.has(tmdbFold_(x.title))||names.has(tmdbFold_(x.original_title)))).slice(0,8);
 const matches=[];
 for(const hit of hits){
  const info=tmdbDetails_(hit.id);
  if(info.adult===true||!(info.production_countries||[]).some(c=>c.iso_3166_1==='AR')||!tmdbYear_(info.release_date))continue;
  const dirs=tmdbDirectors_(info),expected=tmdbFold_(director);
  if(expected){
   const compatible=dirs.some(name=>{const n=tmdbFold_(name);return (' '+expected+' ').includes(' '+n+' ')||(' '+n+' ').includes(' '+expected+' ')||(expected.includes('sasiain')&&n.includes('sasiain'));});
   if(!compatible)continue;
  }
  if(info.runtime&&Math.abs(Number(info.runtime)-duration)>20)continue;
  matches.push(info);
 }
 return matches.length===1?matches[0]:null;
}
// Ejecutar manualmente en el proyecto existente. No altera fichas guardadas.
function importarCineArgentinoHiox(){
 const deadline=Date.now()+240000;
 if(!PropertiesService.getScriptProperties().getProperty(TMDB_TOKEN_PROP))throw Error('TMDB no está configurado.');
 const sh=sheet_();
 {const lock=LockService.getScriptLock();lock.waitLock(30000);try{ensurePlayerCover_(sh);updateProviders_(sh,sh.getParent().getSheetByName('Instrucciones'));}finally{lock.releaseLock()}}
 const report={publicadas:[],duplicadas:[],pendientes:[]};
 for(const row of HIOX_ARGENTINAS){
  const [title,video,duration,director,genre]=row,url='https://www.youtube.com/watch?v='+video;
  if(Date.now()>deadline){report.pendientes.push({title,motivo:'Límite de ejecución; ejecutar nuevamente'});continue;}
  if(rows_().some(x=>normalizeLink_(x.m.url)?.url===url)){report.duplicadas.push(title);continue;}
  try{
   const info=hioxMatchMovie_(row);
   if(!info){report.pendientes.push({title,motivo:'No se encontró una ficha inequívoca en TMDB'});continue;}
   const art=tmdbFromInfo_(info);
   if(!art.poster||!art.cast?.length){report.pendientes.push({title,motivo:'Falta carátula HD o reparto en TMDB'});continue;}
   const m={id:Utilities.getUuid(),title,year:tmdbYear_(info.release_date),director:tmdbDirectors_(info).join(', ')||director,genre:(info.genres||[]).map(g=>g.name).filter(Boolean).join(', ')||genre,duration,synopsis:String(info.overview||''),poster:art.poster,provider:'youtube',url,license:'',rightsSource:'',featured:false,published:true,channel:false,order:0,playerCover:true,expiresAt:''};
   const issues=issues_(m);if(issues.length)throw Error(issues.join('; '));
   const lock=LockService.getScriptLock();lock.waitLock(30000);
   try{
    const records=tmdbRecords_();
    if(rows_().some(x=>normalizeLink_(x.m.url)?.url===url||tmdbSame_({...m,tmdbId:art.tmdbId},{...x.m,...tmdbPublicArt_(x.m,records)}))){report.duplicadas.push(title);continue;}
    const record={...art,fingerprint:tmdbFingerprint_(m),posterAtSync:m.poster,state:art.backdrop?'complete':'partial',at:Date.now()};
    tmdbPut_(tmdbSheet_(true),records,'movie:'+m.id,record);
    sh.appendRow(FIELDS.map(k=>typeof m[k]==='string'?safeText_(m[k]):m[k]??''));
    report.publicadas.push(title);
   }finally{lock.releaseLock();}
  }catch(e){report.pendientes.push({title,motivo:String(e.message||e)});}
 }
 console.log(JSON.stringify(report,null,2));return report;
}


// Movie Central: importación exacta de las 23 películas seleccionadas.
function movieCentralMatch_(row){
 // Independently cross-checked original titles for ambiguous translations.
 const hints={
  1:{names:['And Then There Was One'],directors:['David Jones','David Hugh Jones']},
  2:{names:['Get Smart, Again!']},
  4:{names:['Black Dawn'],directors:['John De Bello','John DeBello']},
  5:{names:['Far from Home']},
  7:{names:['Rare Birds']},
  8:{names:['A Killing in a Small Town']},
  9:{names:['In the Eyes of a Stranger']},
  10:{names:['After the Storm','Después de la tormenta']},
  11:{names:['My Father Is a Hero','The Enforcer','Kap ba ba dik sung','Gei ba ba de xin','給爸爸的信'],directors:['Corey Yuen','Yuen Kwai']},
  14:{names:['An American Daughter','Trial by Media']},
  17:{names:["A Soldier's Revenge","Soldier's Heart"],directors:['Michael Feifer','Mike Feifer']},
  19:{names:['The Other Side of Hell']},
  21:{names:['Splat!','In Your Face'],year:2002,directors:['Tim Tommasino','Tim Tommasion']},
  22:{names:['A Wedding for Bella','The Bread, My Sweet']}
 };
 const hint=hints[row.position]||{};
 // Reviewed film identities: IMDb, distributor and cast records.
 const reviewed={12:{imdb:'tt0325651',years:[2005,2006],names:['Jesus, Mary and Joey','Welcome Back Miss Mary'],cast:['Stacy Keach','Tess Harper','Olympia Dukakis']},13:{imdb:'tt6587216',years:[2018,2019,2020],names:['La cinta de Alex',"Alex's Strip"],directors:['Irene Zoe Alameda']},17:{imdb:'tt9302994',years:[2019,2020],names:["A Soldier's Revenge","Soldier's Heart"],directors:['Michael Feifer','Mike Feifer'],cast:['Neal Bledsoe','Val Kilmer','AnnaLynne McCord']},21:{imdb:'tt0327940',years:[2002],names:['In Your Face','Splat'],directors:['Tim Tommasino','Tim Tommasion']}};
 const review=reviewed[row.position];
 if(review){
  const found=tmdbRequest_('find/'+review.imdb,{external_source:'imdb_id',language:'en-US'});
  const hits=(found.movie_results||[]).filter(x=>Number.isInteger(x.id));
  if(hits.length===1){
   const info=tmdbDetails_(hits[0].id);
   if(info.adult!==true&&review.years.includes(tmdbYear_(info.release_date)))return info;
  }
  return null;
 }
 // Position 16's official credits match The Dalton Gang, already published
 // from position 23. Do not assign the same film to a distinct upload without review.
 if(row.position===16)return null;
 // Identifiers verified against public film credits and the distributor metadata.
 // A direct IMDb match avoids localized title and abbreviated director mismatches.
 const imdbByPosition={1:'tt0109115',2:'tt0097423',7:'tt0295552',9:'tt0104498',11:'tt0113153',14:'tt0217249',17:'tt9302994',19:'tt0078043',21:'tt0327940',22:'tt0281680'};
 if(imdbByPosition[row.position]){
  const result=tmdbRequest_('find/'+imdbByPosition[row.position],{external_source:'imdb_id',language:'es-AR'});
  const matches=(result.movie_results||[]).filter(x=>Number.isInteger(x.id));
  if(matches.length===1){
   const info=tmdbDetails_(matches[0].id);
   if(info.adult!==true&&tmdbYear_(info.release_date)===tmdbYear_(row.year||hint.year))return info;
  }
 }
 const year=tmdbYear_(row.year||hint.year),director=tmdbFold_(row.director);
 const directors=[...new Set([row.director,...(hint.directors||[])].filter(Boolean))];
 const names=[...new Set([row.originalTitle,...(hint.names||[]),row.title,row.suggestedTitle].map(x=>String(x||'').trim()).filter(Boolean))];
 if(!year||!director)return null;
 const duration=Math.round(row.durationSeconds/60), tried=new Set(), exact=[];
 for(const query of names){
  const result=tmdbRequest_('search/movie',{query,year,language:'es-AR',include_adult:'false',page:1});
  for(const hit of (result.results||[]).slice(0,8)){
   if(tried.has(hit.id))continue;tried.add(hit.id);
   if(tmdbYear_(hit.release_date)!==year)continue;
   const info=tmdbDetails_(hit.id);
   if(info.adult===true||!info.runtime||Math.abs(Number(info.runtime)-duration)>18)continue;
   if(!directors.some(d=>tmdbMatchInfo_({year,director:d,title:names[0],aliases:names.slice(1)},info,false)))continue;
   exact.push(info);
  }
 }
 if(exact.length===1)return exact[0];
 if(exact.length>1)return null;
 // Promotional titles sometimes omit the film's name. Require independent
 // agreement of director, year, runtime and at least two source cast names.
 if(!row.castHint)return null;
 const people=tmdbRequest_('search/person',{query:row.director,language:'es-AR',include_adult:'false',page:1});
 const dirs=(people.results||[]).filter(x=>tmdbFold_(x.name)===director);
 if(dirs.length!==1)return null;
 const result=tmdbRequest_('discover/movie',{with_crew:dirs[0].id,primary_release_year:year,language:'es-AR',include_adult:'false',page:1});
 if(Number(result.total_pages)>1)return null;
 const matches=[];
 for(const hit of (result.results||[]).slice(0,20)){
  const info=tmdbDetails_(hit.id);
  if(info.adult===true||tmdbYear_(info.release_date)!==year||!info.runtime||Math.abs(Number(info.runtime)-duration)>18)continue;
  if(!tmdbDirectors_(info).some(n=>tmdbFold_(n)===director))continue;
  const cast=tmdbFold_(row.castHint);
  const agreeing=(info.credits?.cast||[]).filter(a=>tmdbFold_(a.name).split(' ').length>=2&&(' '+cast+' ').includes(' '+tmdbFold_(a.name)+' '));
  if(agreeing.length>=2)matches.push(info);
 }
 return matches.length===1?matches[0]:null;
}
function importarMovieCentral23(){
 const deadline=Date.now()+240000;
 if(!PropertiesService.getScriptProperties().getProperty(TMDB_TOKEN_PROP))throw Error('TMDB no está configurado.');
 const response=UrlFetchApp.fetch('https://cinemateca.pages.dev/movie-central-23.json?v=4',{muteHttpExceptions:true});
 if(response.getResponseCode()!==200)throw Error('La preparación de enlaces todavía no está disponible.');
 const manifest=JSON.parse(response.getContentText());
 if(manifest.publisher!=='UCQJZ7iNyu1wBhwmkfB9lS5g'||manifest.playlist!=='https://www.youtube.com/playlist?list=PLE-F9hLrTNLafdu0nUt3mudcamcpOtBDY'||!Array.isArray(manifest.movies)||manifest.movies.length!==23)throw Error('Colección no válida.');
 const report={publicadas:[],duplicadas:[],pendientes:[]},sh=sheet_();
 {const lock=LockService.getScriptLock();lock.waitLock(30000);try{ensurePlayerCover_(sh);updateProviders_(sh,sh.getParent().getSheetByName('Instrucciones'));}finally{lock.releaseLock()}}
 for(const row of manifest.movies){
  const title=row.suggestedTitle||row.playlistTitle;
  if(row.status!=='ready'||!/^[A-Za-z0-9_-]{11}$/.test(row.video||'')||!row.license){report.pendientes.push({title,motivo:row.reason||'Enlace no confirmado'});continue}
  if(Date.now()>deadline){report.pendientes.push({title,motivo:'Límite de ejecución; ejecutar nuevamente'});continue}
  const url='https://www.youtube.com/watch?v='+row.video;
  if(rows_().some(x=>normalizeLink_(x.m.url)?.url===url)){report.duplicadas.push(title);continue;}
  try{
   const info=movieCentralMatch_(row);
   if(!info){report.pendientes.push({title,motivo:'No se identificó la película de manera inequívoca en TMDB'});continue}
   let art=tmdbFromInfo_(info),synopsis=String(info.overview||'').trim();
   // Use the film's official TMDB poster even if no HD scan exists.
   if(!art.poster&&tmdbPath_(info.poster_path))art.poster=tmdbImageUrl_(info.poster_path,'w780');
   if(!art.poster||!art.cast?.length||!synopsis){
    const es=tmdbDetails_(info.id,'es-ES');
    const en=tmdbDetails_(info.id,'en-US');
    const esArt=tmdbFromInfo_(es),enArt=tmdbFromInfo_(en);
    art={...art,poster:art.poster||esArt.poster||enArt.poster||tmdbImageUrl_(es.poster_path||en.poster_path,'w780'),backdrop:art.backdrop||esArt.backdrop||enArt.backdrop,cast:art.cast?.length?art.cast:esArt.cast?.length?esArt.cast:enArt.cast};
    synopsis=synopsis||String(es.overview||'').trim();
    if(!synopsis&&en.overview)synopsis=LanguageApp.translate(en.overview,'en','es');
   }
   // Recover missing credits for Splat from independently verified cast names.
   if(row.position===21&&!art.cast?.length){
    const names=["Keir O'Donnell","Kyle Walls","D'Destin Kauffmann","Michelle Borth","Stacy Matulis","Zakk Moore","Scott Halberstadt","Joey Acuna Jr.","Michael Gaarde"];
    const cast=[];
    for(const name of names){
     const res=tmdbRequest_('search/person',{query:name,language:'en-US',page:1,include_adult:'false'});
     const hits=(res.results||[]).filter(p=>tmdbFold_(p.name)===tmdbFold_(name));
     if(hits.length===1)cast.push({id:hits[0].id,name,photo:tmdbImageUrl_(hits[0].profile_path,'w185')});
    }
    art.cast=tmdbCleanCast_(cast);
   }
   const genre=(info.genres||[]).map(g=>g.name).filter(Boolean).join(', ')||row.genre;
   const name=String(row.suggestedTitle||row.title||info.title||info.original_title||'').trim(),dirs=tmdbDirectors_(info).join(', ')||row.director||(row.position===13?'Irene Zoe Alameda':row.position===21?'Tim Tommasino':'');
   const missing=[!art.poster?'afiche':null,!art.cast?.length?'reparto':null,!synopsis?'sinopsis':null,!name?'título':null,!dirs?'dirección':null].filter(Boolean);
   if(missing.length){report.pendientes.push({title,motivo:'Falta '+missing.join(', '),tmdbId:info.id});continue}
   const m={id:Utilities.getUuid(),title:name,year:tmdbYear_(info.release_date),director:dirs,genre,duration:Math.round(row.durationSeconds/60),synopsis,poster:art.poster,provider:'youtube',url,license:String(row.license),rightsSource:url,featured:false,published:true,channel:false,order:0,playerCover:true,expiresAt:''};
   const issues=issues_(m);if(issues.length)throw Error(issues.join('; '));
   const lock=LockService.getScriptLock();lock.waitLock(30000);
   try{
    const records=tmdbRecords_();
    if(rows_().some(x=>normalizeLink_(x.m.url)?.url===url||tmdbSame_({...m,tmdbId:art.tmdbId},{...x.m,...tmdbPublicArt_(x.m,records)}))){report.duplicadas.push(title);continue}
    tmdbPut_(tmdbSheet_(true),records,'movie:'+m.id,{...art,fingerprint:tmdbFingerprint_(m),posterAtSync:m.poster,state:art.backdrop?'complete':'partial',at:Date.now()});
    sh.appendRow(FIELDS.map(k=>typeof m[k]==='string'?safeText_(m[k]):m[k]??''));
    report.publicadas.push(name);
   }finally{lock.releaseLock()}
  }catch(e){report.pendientes.push({title,motivo:String(e.message||e)})}
 }
 console.log(JSON.stringify(report,null,2));return report;
}


function importarPowerRangers1995(){
 const url='https://www.youtube.com/watch?v=-au72ahRuJk';
 if(rows_().some(x=>normalizeLink_(x.m.url)?.url===url)){console.log('La película ya está cargada.');return;}
 const probe=UrlFetchApp.fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(url),{muteHttpExceptions:true});
 if(probe.getResponseCode()!==200)throw Error('YouTube no confirmó el reproductor de este enlace: '+probe.getResponseCode());
 const embed=JSON.parse(probe.getContentText());
 if(!String(embed.html||'').includes('/embed/-au72ahRuJk')||!/power\s*rangers/i.test(String(embed.title||'')))throw Error('El enlace no pudo identificarse como Power Rangers.');
 const found=tmdbRequest_('find/tt0113820',{external_source:'imdb_id',language:'es-AR'});
 const hits=(found.movie_results||[]).filter(x=>tmdbYear_(x.release_date)===1995);
 if(hits.length!==1)throw Error('Ficha cinematográfica no identificada.');
 const info=tmdbDetails_(hits[0].id);
 if(!tmdbDirectors_(info).some(n=>tmdbFold_(n)==='bryan spicer'))throw Error('Director no coincide.');
 const art=tmdbFromInfo_(info);
 if(!art.poster&&tmdbPath_(info.poster_path))art.poster=tmdbImageUrl_(info.poster_path,'w780');
 if(!art.poster||!art.cast?.length)throw Error('Falta carátula o reparto.');
 const m={id:Utilities.getUuid(),title:'Power Rangers: la película',year:1995,director:'Bryan Spicer',genre:'Acción, Aventuras, Fantasía, Ciencia ficción, Familiar',duration:Number(info.runtime)||95,synopsis:'Los Power Rangers deben recuperar sus poderes y detener a Ivan Ooze, un antiguo enemigo liberado que amenaza a Zordon y a la Tierra.',poster:art.poster,provider:'youtube',url,license:'',rightsSource:'',featured:false,published:true,channel:false,order:0,playerCover:true,expiresAt:''};
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
  const records=tmdbRecords_();
  if(rows_().some(x=>normalizeLink_(x.m.url)?.url===url||tmdbSame_({...m,tmdbId:art.tmdbId},{...x.m,...tmdbPublicArt_(x.m,records)}))){console.log('La película ya está cargada.');return;}
  const errors=issues_(m);if(errors.length)throw Error(errors.join('; '));
  const sh=sheet_();ensurePlayerCover_(sh);updateProviders_(sh,sh.getParent().getSheetByName('Instrucciones'));
  tmdbPut_(tmdbSheet_(true),records,'movie:'+m.id,{...art,fingerprint:tmdbFingerprint_(m),posterAtSync:m.poster,state:art.backdrop?'complete':'partial',at:Date.now()});
  sh.appendRow(FIELDS.map(k=>typeof m[k]==='string'?safeText_(m[k]):m[k]??''));
  console.log('Publicada: '+m.title);
 }finally{lock.releaseLock();}
}


/** Complete film genres from the already configured TMDB account.
 * Only the genre column is modified. Existing editorial tags are retained.
 * No film, link, image, publication status or actor record is replaced.
 */
const CM_GENRE_NAMES=Object.freeze({"accion":"Acción","action":"Acción","aventura":"Aventuras","aventuras":"Aventuras","adventure":"Aventuras","animacion":"Animación","animation":"Animación","comedia":"Comedia","comedy":"Comedia","crimen":"Crimen","crime":"Crimen","policial":"Crimen","policiales":"Crimen","policiaco":"Crimen","policiaca":"Crimen","criminal":"Crimen","drama":"Drama","documental":"Documental","documentales":"Documental","documentary":"Documental","familia":"Familiar","familiar":"Familiar","family":"Familiar","fantasia":"Fantasía","fantasy":"Fantasía","historia":"Historia","historico":"Historia","history":"Historia","terror":"Terror","horror":"Terror","musica":"Música","music":"Música","misterio":"Misterio","mystery":"Misterio","romance":"Romance","romantica":"Romance","romantico":"Romance","ciencia ficcion":"Ciencia ficción","science fiction":"Ciencia ficción","sci fi":"Ciencia ficción","suspenso":"Suspenso","suspense":"Suspenso","thriller":"Suspenso","belico":"Bélico","belica":"Bélico","guerra":"Bélico","war":"Bélico","western":"Western","oeste":"Western","cine del oeste":"Western","cine negro":"Cine negro","film noir":"Cine negro","noir":"Cine negro","pelicula de tv":"Película de TV","tv movie":"Película de TV"});
const CM_TMDB_GENRES=Object.freeze({"28":"Acción","12":"Aventuras","16":"Animación","35":"Comedia","80":"Crimen","99":"Documental","18":"Drama","10751":"Familiar","14":"Fantasía","36":"Historia","27":"Terror","10402":"Música","9648":"Misterio","10749":"Romance","878":"Ciencia ficción","10770":"Película de TV","53":"Suspenso","10752":"Bélico","37":"Western"});
function cmMovieGenreNames_(info){
 return [...new Set((info?.genres||[]).map(g=>CM_TMDB_GENRES[g.id]).filter(Boolean))];
}
function cmMergeGenres_(existing,confirmed=[]){
 const out=[],seen=new Set();
 for(const raw of [...String(existing||'').split(/[,;|·/]+/),...confirmed]){
  const label=String(raw||'').trim();if(!label)continue;
  const name=CM_GENRE_NAMES[tmdbFold_(label)]||label,key=tmdbFold_(name);
  if(!key||seen.has(key))continue;seen.add(key);out.push(name);
 }
 return out.join(', ');
}
function cmReviewGenres_(deadline,limit,force=false){
 const initial=tmdbRecords_(),now=Date.now(),sh=sheet_();
 const report={revisadas:0,actualizadas:[],sinCambios:[],sinCoincidencia:[],errores:[],restantes:0,total:0,porGenero:{}};
 const candidates=rows_().filter(({m})=>m.published===true&&!issues_(m).length&&(!m.expiresAt||m.expiresAt.getTime()>now));
 report.total=candidates.length;
 for(const {m} of candidates){
  if(report.revisadas>=limit||Date.now()>deadline-15000)break;
  const fp=tmdbFingerprint_(m),key='genres:'+m.id,prior=initial.get(key)?.data;
  if(prior?.fingerprint===fp&&prior.state==='complete'&&prior.result===String(m.genre||''))continue;
  if(!force&&prior?.fingerprint===fp&&prior.state!=='complete'&&now-Number(prior.at||0)<86400000)continue;
  report.revisadas++;
  let confirmed=[],matchId=0,error='';
  try{
   const art=initial.get('movie:'+m.id)?.data,linked=art?.fingerprint===fp?Number(art.tmdbId):0;
   if(Number.isSafeInteger(linked)&&linked>0){
    const info=tmdbRequest_('movie/'+linked,{language:'es-AR',append_to_response:'credits,alternative_titles'});
    if(info.adult!==true&&tmdbMatchInfo_(m,info,true)){
     confirmed=cmMovieGenreNames_(info);matchId=linked;
    }
   }
   if(!confirmed.length){
    const match=tmdbLookup_(m);
    if(match?.tmdbId&&Array.isArray(match.genres)&&match.genres.length){confirmed=match.genres;matchId=Number(match.tmdbId)}
   }
  }catch(e){error=String(e.message||e);report.errores.push({title:m.title,motivo:error})}
  const lock=LockService.getScriptLock();if(!lock.tryLock(5000)){report.errores.push({title:m.title,motivo:'Catálogo ocupado'});continue;}
  try{
   const current=rows_().find(x=>String(x.m.id)===String(m.id));
   if(!current||current.m.published!==true||tmdbFingerprint_(current.m)!==fp)continue;
   const before=String(current.m.genre||''),after=cmMergeGenres_(before,confirmed);
   if(after!==before){sh.getRange(current.row,FIELDS.indexOf('genre')+1).setValue(safeText_(after));report.actualizadas.push({title:m.title,antes:before,despues:after})}
   else if(confirmed.length)report.sinCambios.push(m.title);
   if(!confirmed.length&&!error)report.sinCoincidencia.push(m.title);
   const map=tmdbRecords_();
   tmdbPut_(tmdbSheet_(true),map,key,{fingerprint:fp,state:confirmed.length?'complete':error?'error':'unmatched',result:after,tmdbId:matchId,genres:confirmed,at:Date.now()});
  }finally{lock.releaseLock()}
  if(/TMDB HTTP (?:401|403|429|5\\d\\d)/.test(error))break;
 }
 const map=tmdbRecords_(),remaining=rows_().filter(({m})=>m.published===true&&!issues_(m).length&&(!m.expiresAt||m.expiresAt.getTime()>Date.now()));
 report.restantes=remaining.filter(({m})=>{const a=map.get('genres:'+m.id)?.data;return a?.fingerprint!==tmdbFingerprint_(m)||a.state!=='complete'||a.result!==String(m.genre||'')}).length;
 for(const {m} of remaining)for(const name of cmMergeGenres_(m.genre).split(', ').filter(Boolean))report.porGenero[name]=(report.porGenero[name]||0)+1;
 return report;
}
function completarGenerosCineMATE(){
 const gate=LockService.getUserLock();if(!gate.tryLock(5000))throw Error('La actualización automática está ejecutándose.');
 try{
  if(!PropertiesService.getScriptProperties().getProperty(TMDB_TOKEN_PROP))throw Error('TMDB no está configurado.');
  const report=cmReviewGenres_(Date.now()+235000,500,true);
  console.log(JSON.stringify(report,null,2));return report;
 }finally{gate.releaseLock()}
}

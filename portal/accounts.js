/* CineMATE: cuentas opcionales. No bloquea catálogo ni reproducción. */
(()=>{
'use strict';
let user=null,library=[],ready=false,surface,body,loadingScreen,loginDialog,surfaceBack,account,profileWrap,profilePanel,mobileAccount,saveButton,reportButton,notice,currentPage='',generation=0,libraryTab='saved';
let confirmedLibrary=[],libraryQueue=Promise.resolve(),saveNotice,saveNoticeTimer;const pendingSaves=new Map();
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const button=(text,fn,cls='cm-action')=>{const n=node('button',text,cls);n.type='button';n.onclick=fn;return n};
const hidden=(n,v)=>{n.hidden=!!v};
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
const randomSalt=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
async function proof(password,salt){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 const bytes=Uint8Array.from(salt.match(/../g),x=>parseInt(x,16));
 return hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes,iterations:600000},key,256)));
}
async function api(action,data={}){
 const r=await fetch('/api/accounts',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({action,...data})});
 const j=await r.json();if(!r.ok||!j.ok)throw Error(j.error||'No se pudo completar la operación.');return j;
}
function current(){return typeof detailMovie==='undefined'?null:detailMovie}
function catalogue(){return typeof movies==='undefined'?[]:movies}
function setMateLoading(active){
 if(!loadingScreen)return;
 if(active){
  if(!loadingScreen.open){loadingScreen.showModal();document.body.classList.add('cm-waiting')}
 }else{
  if(loadingScreen.open)loadingScreen.close();
  document.body.classList.remove('cm-waiting');
 }
}
function status(text,error=false){
 notice.replaceChildren();notice.classList.toggle('cm-error',error);
 const busy=text==='Procesando…'||text==='Verificando…';
 setMateLoading(busy);
 if(busy)return;
 notice.textContent=text;
 if(text){const f=body.querySelector('form');if(f)f.after(notice);else body.append(notice)}
}
function setupLoadingScreen(){
 loadingScreen=node('dialog',undefined,'cm-loading-screen');
 loadingScreen.setAttribute('aria-label','Preparando el mate');
 loadingScreen.addEventListener('cancel',e=>e.preventDefault());
 const content=node('div',undefined,'cm-loading-content'),mate=node('img',undefined,'cm-loading-logo');
 mate.src='/mate-transparent-icon.webp';mate.alt='';mate.width=192;mate.height=192;
 const brand=node('div','Cine','startup-name');brand.append(node('b','MATE'));
 const line=node('div',undefined,'cm-mate-line'),dots=node('span',undefined,'cm-mate-dots');dots.setAttribute('aria-hidden','true');
 for(let i=0;i<3;i++)dots.append(node('span','.'));
 line.append(node('span','Preparando el mate'),dots);line.setAttribute('role','status');
 content.append(mate,brand,line);loadingScreen.append(content);document.body.append(loadingScreen);
}
// Reflect favorites immediately; reconcile all server snapshots in request order.
function rebuildLibrary(){
 const rows=new Map(confirmedLibrary.map(x=>[String(x.id),{...x}]));
 for(const [id,op] of pendingSaves){
  const row=rows.get(id)||{id,saved:false,selected:0,count:0};
  rows.set(id,{...row,saved:op.saved});
 }
 library=[...rows.values()];
}
function acceptLibrary(rows){confirmedLibrary=Array.isArray(rows)?rows:[];rebuildLibrary()}
function resetLibrary(rows=[]){pendingSaves.clear();confirmedLibrary=[];acceptLibrary(rows);libraryQueue=Promise.resolve()}
function queueLibrary(owner,task){
 const next=libraryQueue.then(()=>{if(user===owner)return task()});
 libraryQueue=next.catch(()=>{});return next;
}
function redrawFavorites(){
 refreshButtons();
 if(currentPage==='library')drawLibrary();
}
function favoriteError(message){
 if(!saveNotice)return;
 clearTimeout(saveNoticeTimer);saveNotice.textContent=message;saveNotice.hidden=false;
 saveNoticeTimer=setTimeout(()=>{saveNotice.hidden=true},6500);
}
async function setSaved(id,saved){
 if(!user)return;
 id=String(id);if(pendingSaves.has(id))return;
 const owner=user,op={saved};pendingSaves.set(id,op);rebuildLibrary();redrawFavorites();
 try{
  await queueLibrary(owner,async()=>{
   const result=await api('save',{id,saved});
   if(user!==owner)return;
   pendingSaves.delete(id);acceptLibrary(result.library);redrawFavorites();
  });
 }catch(e){
  if(user!==owner||pendingSaves.get(id)!==op)return;
  pendingSaves.delete(id);rebuildLibrary();redrawFavorites();
  favoriteError(saved?'No se pudo guardar la película. Volvé a intentarlo.':'No se pudo quitar la película. Volvé a intentarlo.');
 }
}
function refreshButtons(){
 renderProfile();
 const label=user?'Mis pelis':'Ingresar';
 mobileAccount.replaceChildren(libraryIcon(user?'saved':'account'),node('span',label));
 mobileAccount.setAttribute('aria-label',user?'Abrir Mis pelis':'Iniciar sesión');
 if(mobileAccount.tagName==='A')mobileAccount.href=user?'#mis-pelis':'#ingresar';
 mobileAccount.hidden=false;
 const m=current(),saved=m&&library.some(x=>String(x.id)===String(m.id)&&x.saved);
 hidden(saveButton,!m||!ready);saveButton.textContent=saved?'✓ Guardada en Mis pelis':'+ Guardar en Mis pelis';saveButton.setAttribute('aria-pressed',String(!!saved));
 const syncing=!!m&&pendingSaves.has(String(m.id));saveButton.disabled=syncing;saveButton.setAttribute('aria-busy',String(syncing));saveButton.title=syncing?'Sincronizando con tu cuenta':'';
 hidden(reportButton,!m||!ready);
}
const accountHashes={login:'#ingresar',register:'#registro',recover:'#recuperar-clave',reset:'#nueva-clave',verify:'#verificacion',library:'#mis-pelis',account:'#mi-cuenta',privacy:'#privacidad'};
function hideSurface(){
 closeProfile();
 if(!currentPage)return;
 generation++;currentPage='';surface.hidden=true;body.replaceChildren();status('');
 if(loginDialog.open)loginDialog.close();
 document.body.classList.remove('cm-account-view','cm-auth-view','cm-login-open');
}
function closeSurface(){
 const report=currentPage==='report';hideSurface();
 if(report)return;
 if(Object.values(accountHashes).includes(location.hash))history.replaceState(null,'',location.pathname+location.search);
}
function goCatalogue(){
 closeSurface();if(typeof browseHome==='function')browseHome();
 window.scrollTo({top:0,behavior:'instant'});
}
function open(page){
 closeProfile();
 if(page!=='login'&&loginDialog.open){loginDialog.close();document.body.classList.remove('cm-login-open')}
 if(page==='report'){
  if(currentPage&&currentPage!=='report')closeSurface();
  document.getElementById('screen').nextElementSibling.after(surface);
  surface.classList.add('cm-inline');surface.hidden=false;
  show(page);surface.scrollIntoView({block:'nearest',behavior:'smooth'});return;
 }
 if(typeof detailMovie!=='undefined'&&detailMovie)restoreCatalog();
 if(typeof closeGenreMenu==='function')closeGenreMenu();
 if(typeof setSearchOpen==='function')setSearchOpen(false);
 surface.classList.remove('cm-inline');surface.hidden=false;
 const hash=accountHashes[page];
 if(hash&&location.hash!==hash)history.pushState(null,'','/'+hash);
 if(page==='login'){
  document.body.classList.remove('cm-account-view','cm-auth-view');
  loginDialog.append(surface);show(page);
  if(!loginDialog.open)loginDialog.showModal();
  document.body.classList.add('cm-login-open');
  return;
 }
 document.querySelector('main').prepend(surface);
 document.body.classList.add('cm-account-view');
 show(page);window.scrollTo({top:0,behavior:'instant'});
}
function show(page){
 generation++;currentPage=page;body.replaceChildren();status('');surface.dataset.page=page;
 document.body.classList.toggle('cm-auth-view',['register','recover','reset','verify','privacy'].includes(page));
 surfaceBack.textContent=page==='login'?'×':'‹ Volver';surfaceBack.setAttribute('aria-label',page==='login'?'Cerrar inicio de sesión':'Volver al catálogo');
 const heading=node('h2',({login:'Iniciar sesión',register:'Creá tu cuenta',recover:'Recuperá tu contraseña',reset:'Creá una nueva contraseña',verify:'Verificá tu cuenta',library:'Mis pelis',report:'Informar de un problema',account:'Mi cuenta',privacy:'Tu privacidad'})[page]||'CineMATE');
 heading.id='cm-page-title';
 if(page==='library')return;
 if(page==='report'){body.append(heading);return}
 const mast=node('div',undefined,'cm-page-heading');
 const brand=node('div',undefined,'cm-brand'),mark=node('img');mark.src='/mate-transparent-icon.webp';mark.alt='';mark.width=64;mark.height=70;
 const name=node('span','Cine','cm-brand-name');name.append(node('b','MATE'));brand.append(mark,name);mast.append(brand,heading);body.append(mast);
}
function field(form,label,name,type='text',options={}){
 const lab=node('label',label),input=node('input');input.name=name;input.type=type;input.required=options.required!==false;input.maxLength=options.max||254;if(options.autocomplete)input.autocomplete=options.autocomplete;if(options.min)input.minLength=options.min;lab.append(input);form.append(lab);return input;
}
function passwordToggle(input){
 const toggle=button('Mostrar contraseña',()=>{const visible=input.type==='password';input.type=visible?'text':'password';toggle.textContent=visible?'Ocultar contraseña':'Mostrar contraseña';toggle.setAttribute('aria-pressed',String(visible))},'cm-password-toggle');toggle.setAttribute('aria-pressed','false');input.parentElement.append(toggle);
}
function description(text){body.append(node('p',text,'cm-muted'))}
function submit(form,label,handler){
 const b=node('button',label,'primary');b.type='submit';form.append(b);
 form.onsubmit=async e=>{e.preventDefault();if(b.disabled)return;const g=generation;b.disabled=true;status('Procesando…');try{await handler(new FormData(form),g)}catch(err){if(g===generation)status(err.message||'Ocurrió un problema.',true)}finally{b.disabled=false;if(g===generation&&loadingScreen?.open)setMateLoading(false)}};
}
function link(text,fn){body.append(button(text,fn,'cm-link'))}
function form(){const f=node('form');f.className='cm-form';body.append(f);return f}
function validatePassword(a,b){if(a!==b)throw Error('Las contraseñas no coinciden.');if(a.length<10||a.length>128)throw Error('Elegí una contraseña de entre 10 y 128 caracteres.')}
function login(){
 open('login');description('Ingresá para guardar tus películas favoritas.');
 const f=form();field(f,'Correo electrónico o usuario','login','text',{autocomplete:'username'});passwordToggle(field(f,'Contraseña','password','password',{autocomplete:'current-password',max:128}));
 submit(f,'Ingresar',async(d,g)=>{const identifier=String(d.get('login')).trim(),s=await api('salt',{login:identifier});const v=await api('login',{login:identifier,proof:await proof(String(d.get('password')),s.salt)});user=v.user;resetLibrary();try{const owner=user;await queueLibrary(owner,async()=>{const r=await api('library');if(user===owner)acceptLibrary(r.library)})}catch{}refreshButtons();if(g===generation)goCatalogue()});
 link('¿Olvidaste tu contraseña?',recover);const c=node('div',undefined,'cm-create-account');c.append(node('p','¿No tenés cuenta?'),button('Registrarme gratis',register,'cm-secondary'));body.append(c);
}
function register(){
 open('register');
 const f=form();field(f,'Nombre','name','text',{max:80,autocomplete:'given-name'});field(f,'Correo electrónico','email','email',{autocomplete:'email'});const pw=field(f,'Contraseña','password','password',{min:10,max:128,autocomplete:'new-password'});passwordToggle(pw);f.append(node('small','Al menos 10 caracteres.','cm-hint'));
 submit(f,'Crear cuenta',async(d,g)=>{const password=String(d.get('password'));validatePassword(password,password);const salt=randomSalt();const result=await api('register',{name:d.get('name'),email:d.get('email'),salt,proof:await proof(password,salt)});if(!result.user)throw Error('El registro todavía no está actualizado. Volvé a intentar más tarde.');user=result.user;resetLibrary();refreshButtons();if(g===generation)myLibrary()});
 link('Ya tengo cuenta',login);link('Privacidad',privacy);
}
function recover(){
 open('recover');description('Ingresá tu correo electrónico o usuario. Si existe una cuenta, recibirás un enlace de acceso o recuperación.');
 const f=form();field(f,'Correo electrónico o usuario','login','text',{autocomplete:'username'});submit(f,'Enviar enlace',async(d,g)=>{await api('recover',{login:d.get('login')});if(g!==generation)return;show('recover');description('Si la cuenta existe, recibirás un correo. Revisá también la carpeta de correo no deseado.');link('Volver al inicio de sesión',login)});link('Volver',login);
}
function reset(token){
 open('reset');const f=form();field(f,'Nueva contraseña','password','password',{min:10,max:128,autocomplete:'new-password'});field(f,'Repetí la contraseña','confirm','password',{min:10,max:128,autocomplete:'new-password'});submit(f,'Guardar contraseña',async(d,g)=>{const pw=String(d.get('password'));validatePassword(pw,String(d.get('confirm')));const salt=randomSalt();await api('reset',{token,salt,proof:await proof(pw,salt)});if(g!==generation)return;login();status('Contraseña actualizada. Ingresá con tu nueva clave.')});
}
async function verify(token){
 open('verify');status('Verificando…');const g=generation;try{await api('verify',{token});if(g!==generation)return;login();status('Tu cuenta está verificada. Ya podés ingresar.')}catch(e){if(g===generation){status(e.message,true);link('Solicitar un nuevo enlace',recover)}}
}
function privacy(){open('privacy');description('El registro es opcional. Si creás una cuenta, se guarda tu nombre, usuario, correo, credenciales protegidas, películas guardadas, selecciones de reproducción y días de acceso. Usamos estos datos para tu cuenta, recomendaciones y estadísticas del servicio. No se almacena el vídeo ni el minuto de reproducción.');description('Podés solicitar ayuda o la eliminación de tu cuenta escribiendo a martinozuna.autor@gmail.com.');link('Volver',user?accountPage:register)}
function genres(m){return String(m.genre||'').toLowerCase().split(/[,;|·]+/).map(x=>x.trim()).filter(Boolean)}
function shelf(title,items,options={},target=body){
 if(!items.length)return;
 const section=node('section',undefined,'cm-shelf');if(title){const head=node('div',undefined,'cm-shelf-heading');head.append(node('h3',title));section.append(head)}
 const grid=node('div',undefined,'cm-cards');
 for(const m of items){
  const wrap=node('article',undefined,'cm-film-card');
  const card=button('',()=>{closeSurface();play(m)},'cm-card');
  card.setAttribute('aria-label','Ver '+m.title);
  const poster=node('div',undefined,'cm-poster'),fallback=node('span',m.title);
  poster.append(fallback);
  try{if(new URL(m.poster).protocol==='https:'){const img=node('img');img.src=m.poster;img.loading='lazy';img.decoding='async';img.alt='';img.onerror=()=>img.remove();poster.append(img)}}catch{}
  const hover=node('span','▶','cm-poster-play');hover.setAttribute('aria-hidden','true');poster.append(hover);
  card.append(poster,node('span',m.title,'cm-card-title'));
  if(m.year)card.append(node('span',String(m.year),'cm-card-year'));
  wrap.append(card);
  if(options.saved){const remove=button('×',()=>setSaved(String(m.id),false),'cm-remove');remove.disabled=pendingSaves.has(String(m.id));remove.setAttribute('aria-label','Quitar '+m.title+' de Mis pelis');remove.title='Quitar de Mis pelis';wrap.append(remove)}
  grid.append(wrap);
 }
 section.append(grid);target.append(section);
}
function libraryIcon(kind){
 const paths={chevron:'M6 9l6 6 6-6',saved:'M6 4h12v16l-6-4-6 4z',recent:'M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5m4-1v5l3 2',recommended:'M12 3l2.5 5.5 6 .8-4.4 4.2 1.1 6L12 16.6l-5.2 2.9 1-6L3.5 9.3l6-.8z',account:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21v-2a8 8 0 0 1 16 0v2',explore:'M3 5h18v14H3zM3 9h18M7 5l3 4m4-4 3 4',back:'M10 6l-6 6 6 6M4 12h16',logout:'M10 4H4v16h6m5-13 5 5-5 5m-7-5h12',lock:'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3'};
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.6');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');path.setAttribute('d',paths[kind]||paths.saved);svg.append(path);return svg;
}
function libraryNav(label,kind,handler,cls='cm-library-navitem'){
 const b=button('',handler,cls);b.append(libraryIcon(kind),node('span',label));return b;
}
function emptyLibrary(target,kind){
 const empty=node('div',undefined,'cm-library-empty'),copy=node('div',undefined,'cm-empty-copy');
 empty.append(libraryIcon(kind==='recent'?'recent':'saved'));
 copy.append(node('h3',kind==='recent'?'Todavía no hay películas recientes':'Todavía no guardaste películas'),node('p',kind==='recent'?'Las películas que elijas reproducir aparecerán acá.':'Agregá tus favoritas desde el catálogo.'));
 empty.append(copy,button('Explorar catálogo',goCatalogue,'cm-secondary'));target.append(empty);
}
function featuredDiscovery(target){
 const list=catalogue().slice().sort((a,b)=>Number(!!b.featured)-Number(!!a.featured)).slice(0,10);
 if(list.length)shelf('Descubrí películas',list,{},target);
}
async function logoutAccount(){
 try{await api('logout');user=null;resetLibrary();refreshButtons();goCatalogue()}catch(e){status(e.message,true)}
}
function drawLibrary(){
 if(!user||currentPage!=='library')return;
 const oldFocus=document.activeElement?.dataset?.libraryNav;
 show('library');
 const byId=new Map(catalogue().map(m=>[String(m.id),m])),lookup=rows=>rows.map(x=>byId.get(String(x.id))).filter(Boolean);
 const saved=lookup(library.filter(x=>x.saved)),recent=lookup(library.filter(x=>x.selected).sort((a,b)=>b.selected-a.selected)).slice(0,40);
 const prefs=new Set([...saved,...recent].flatMap(genres)),known=new Set([...saved,...recent].map(x=>String(x.id)));
 const recommended=catalogue().filter(m=>!known.has(String(m.id))&&genres(m).some(g=>prefs.has(g))).slice(0,12);
 const layout=node('div',undefined,'cm-library-layout'),sidebar=node('aside',undefined,'cm-library-sidebar'),main=node('div',undefined,'cm-library-main');
 const title=node('h2','Mis pelis','cm-library-title');title.id='cm-page-title';
 const profile=node('div',undefined,'cm-library-profile'),avatar=node('span',String(user.name||'C').trim().charAt(0).toUpperCase(),'cm-library-avatar'),identity=node('div',undefined,'cm-library-identity');identity.append(node('strong',user.name||'Mi cuenta'));profile.append(avatar,identity);
 sidebar.append(title,profile);
 const nav=node('nav',undefined,'cm-library-navigation');nav.setAttribute('aria-label','Mis pelis');
 for(const [id,label,count] of [['saved','Guardadas',saved.length],['recent','Recientes',recent.length],['recommended','Para vos',null],['account','Mi cuenta',null]]){
  const b=libraryNav(label,id,()=>{libraryTab=id;drawLibrary()});b.dataset.libraryNav=id;
  if(libraryTab===id)b.setAttribute('aria-current','page');
  if(count!==null)b.append(node('span',String(count),'cm-nav-count'));nav.append(b);
 }
 sidebar.append(nav);
 const bottom=node('div',undefined,'cm-library-bottom');
 bottom.append(libraryNav('Volver al catálogo','back',goCatalogue),libraryNav('Cerrar sesión','logout',logoutAccount));sidebar.append(bottom);
 const titles={saved:'Películas guardadas',recent:'Vistas recientemente',recommended:'Para vos',account:'Mi cuenta'};
 const top=node('div',undefined,'cm-library-main-head'),heading=node('h3',titles[libraryTab]||titles.saved);
 top.append(heading);
 if(libraryTab==='saved'||libraryTab==='recent'){const total=libraryTab==='saved'?saved.length:recent.length;top.append(node('span',total+(total===1?' película':' películas'),'cm-library-total'))}
 main.append(top);layout.append(sidebar,main);body.append(layout);
 if(libraryTab==='account'){
  const panel=node('section',undefined,'cm-account-details'),name=node('div',undefined,'cm-account-detail');
  name.append(node('span','Nombre','cm-muted'),node('strong',user.name||''));panel.append(name);
  const detail=(title,value)=>{const row=node('div',undefined,'cm-account-detail');row.append(node('span',title,'cm-muted'),node('strong',value));panel.append(row)};
  detail('Usuario',user.username);
  const sub=user.subscription;
  if(sub){detail('Vigencia',sub.until.split('-').reverse().join('/'));detail('Sesiones en uso',sub.connected+' de '+sub.devices);detail('Renovación automática',sub.auto?'Sí':'No')}
  panel.append(libraryNav('Cambiar o recuperar contraseña','lock',recover,'cm-account-setting'),libraryNav('Privacidad','account',privacy,'cm-account-setting'));main.append(panel);
 }else if(typeof catalogReady!=='undefined'&&!catalogReady){
  const loading=node('p','Cargando películas…','cm-muted');loading.setAttribute('role','status');main.append(loading);
 }else if(libraryTab==='saved'){
  if(saved.length)shelf('',saved,{saved:true},main);else{emptyLibrary(main,'saved');featuredDiscovery(main)}
 }else if(libraryTab==='recent'){
  if(recent.length)shelf('',recent,{},main);else{emptyLibrary(main,'recent');featuredDiscovery(main)}
 }else if(libraryTab==='recommended'){
  if(recommended.length)shelf('',recommended,{},main);else featuredDiscovery(main);
 }
 if(oldFocus){const b=nav.querySelector('[data-library-nav="'+oldFocus+'"]');if(b)b.focus({preventScroll:true})}
}
function loadLibraryTab(tab){
 if(!user)return login();libraryTab=tab;open('library');drawLibrary();
 const owner=user;queueLibrary(owner,async()=>{const r=await api('library');if(user!==owner)return;acceptLibrary(r.library);redrawFavorites()}).catch(()=>{});
}
function myLibrary(){loadLibraryTab('saved')}
function accountPage(){loadLibraryTab('account')}
function toggleSaved(){
 const m=current();if(!m)return;if(!user)return login();
 const id=String(m.id);if(pendingSaves.has(id))return;
 return setSaved(id,!library.some(x=>String(x.id)===id&&x.saved));
}
function report(){
 const m=current();if(!m)return;open('report');description('¿Qué problema encontraste con '+m.title+'?');
 const f=form();const label=node('label','Motivo'),select=node('select');select.name='reason';select.required=true;
 for(const [value,text] of [['','Elegí una opción'],['reproduccion','La película no se reproduce'],['audio','Problemas con el audio'],['imagen','Mala calidad de imagen'],['titulo','La película no corresponde al título'],['otro','Otro problema']]){const o=node('option',text);o.value=value;select.append(o)}label.append(select);f.append(label);
 const note=node('label','Comentario adicional (opcional)'),area=node('textarea');area.name='note';area.rows=3;area.maxLength=500;note.append(area);f.append(note);
 submit(f,'Enviar aviso',async(d,g)=>{await api('report',{id:String(m.id),reason:d.get('reason'),note:d.get('note')});if(g!==generation)return;show('report');description('Gracias por ayudarnos a mejorar CineMATE. Recibimos tu aviso.');link('Cerrar',()=>closeSurface())});
}
function closeProfile(restoreFocus=false){
 if(!profilePanel||profilePanel.hidden)return;
 profilePanel.hidden=true;account.setAttribute('aria-expanded','false');
 if(restoreFocus)account.focus();
}
function openProfile(){
 if(!user){login();return}
 if(typeof closeGenreMenu==='function')closeGenreMenu();
 profilePanel.hidden=false;account.setAttribute('aria-expanded','true');
}
function renderProfile(){
 const wasOpen=!profilePanel.hidden;
 account.replaceChildren();profilePanel.replaceChildren();
 const avatar=node('span',undefined,'cm-header-avatar');
 if(user){avatar.textContent=String(user.name||'C').trim().charAt(0).toUpperCase()||'C'}else avatar.append(libraryIcon('account'));
 account.append(avatar);
 account.classList.toggle('cm-guest',!user);
 if(!user){account.append(node('span','Ingresar','cm-header-guest-label'));account.setAttribute('aria-label','Iniciar sesión');account.title='Iniciar sesión';account.removeAttribute('aria-controls');account.removeAttribute('aria-expanded');profilePanel.hidden=true;return}
 const arrow=libraryIcon('chevron');arrow.classList.add('cm-profile-chevron');account.append(arrow);
 account.setAttribute('aria-label','Menú de perfil de '+user.name);account.title='Mi cuenta';account.setAttribute('aria-controls','cm-profile-panel');account.setAttribute('aria-expanded',String(wasOpen));
 const identity=node('div',undefined,'cm-profile-identity'),mark=node('span',avatar.textContent,'cm-header-avatar');const copy=node('div',undefined,'cm-profile-name');
 copy.append(node('strong',user.name||'Mi cuenta'));identity.append(mark,copy);profilePanel.append(identity);
 for(const [label,kind,fn] of [['Mis pelis','saved',myLibrary],['Mi cuenta','account',accountPage],['Cerrar sesión','logout',logoutAccount]]){
  const b=libraryNav(label,kind,()=>{closeProfile();fn()},'cm-profile-item');profilePanel.append(b);
 }
 profilePanel.hidden=!wasOpen;
}
function setupProfile(nav){
 profileWrap=node('div',undefined,'cm-header-profile');
 account=button('',()=>{if(!user)return login();if(profilePanel.hidden)openProfile();else closeProfile()},'cm-profile-trigger');
 profilePanel=node('div',undefined,'cm-profile-panel');profilePanel.id='cm-profile-panel';profilePanel.hidden=true;
 profileWrap.append(account,profilePanel);nav.append(profileWrap);
 document.addEventListener('pointerdown',e=>{if(!profileWrap.contains(e.target))closeProfile()});
 document.addEventListener('focusin',e=>{if(!profileWrap.contains(e.target))closeProfile()});
 profileWrap.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!profilePanel.hidden){e.preventDefault();e.stopPropagation();closeProfile(true)}
  else if(e.key==='ArrowDown'&&e.target===account&&user){e.preventDefault();openProfile();profilePanel.querySelector('button')?.focus()}
 });
 window.addEventListener('popstate',()=>closeProfile());window.addEventListener('hashchange',()=>closeProfile());
}
function setup(){
 setupLoadingScreen();
 saveNotice=node('div',undefined,'cm-save-notice');saveNotice.hidden=true;saveNotice.setAttribute('role','alert');document.body.append(saveNotice);
 surface=node('section',undefined,'cm-page');surface.hidden=true;surface.setAttribute('aria-labelledby','cm-page-title');
 surfaceBack=button('‹ Volver',()=>['report','login'].includes(currentPage)?closeSurface():goCatalogue(),'cm-page-back');surfaceBack.setAttribute('aria-label','Volver al catálogo');body=node('div',undefined,'cm-page-body');notice=node('p',undefined,'cm-notice');notice.setAttribute('role','status');surface.append(surfaceBack,body,notice);document.querySelector('main').prepend(surface);
 loginDialog=node('dialog',undefined,'cm-login-dialog');loginDialog.setAttribute('aria-labelledby','cm-page-title');
 loginDialog.addEventListener('cancel',e=>{e.preventDefault();if(!loadingScreen.open&&currentPage==='login')closeSurface()});
 loginDialog.addEventListener('click',e=>{if(e.target===loginDialog&&!loadingScreen.open&&currentPage==='login')closeSurface()});
 document.body.append(loginDialog);
 const nav=document.querySelector('.header-menu');setupProfile(nav);
 const mobileNav=document.querySelector('.mobile-nav');
 mobileAccount=document.getElementById('cmMobileAccount');
 if(!mobileAccount){mobileAccount=node('a',undefined,'cm-mobile-account');mobileAccount.id='cmMobileAccount';mobileNav.append(mobileAccount)}
 mobileAccount.onclick=e=>{e.preventDefault();user?myLibrary():login()};
 const actions=node('div',undefined,'cm-film-actions');saveButton=button('+ Guardar en Mis pelis',toggleSaved);reportButton=button('Informar de un problema',report,'cm-link');actions.append(saveButton,reportButton);document.getElementById('screen').after(actions);
 window.addEventListener('cinemate:detail',()=>{if(current()&&currentPage&&currentPage!=='report')closeSurface();if(!current()&&currentPage==='report')closeSurface();refreshButtons()});
 window.addEventListener('cinemate:catalog',()=>{if(currentPage==='library')drawLibrary()});
 document.addEventListener('click',e=>{if(currentPage&&e.target.closest('.masthead .logo,[data-browse-home],[data-browse-catalog],#genreToggle,#searchToggle,.genre-choice'))closeSurface()},true);
 window.addEventListener('popstate',syncAccountRoute);
 window.addEventListener('hashchange',syncAccountRoute);window.addEventListener('cinemate:selection',e=>{if(!user)return;const owner=user;queueLibrary(owner,async()=>{const r=await api('select',{id:String(e.detail)});if(user!==owner)return;acceptLibrary(r.library);redrawFavorites()}).catch(()=>{})});
 refreshButtons();
}
function syncAccountRoute(){
 const hash=location.hash,handlers={'#mis-pelis':myLibrary,'#mi-cuenta':accountPage,'#ingresar':login,'#registro':register,'#recuperar-clave':recover,'#privacidad':privacy};
 if(handlers[hash]){if(accountHashes[currentPage]!==hash)handlers[hash]();return}
 if(currentPage&&currentPage!=='report'&&hash!==accountHashes[currentPage])hideSurface();
}
async function init(){
 setup();
 try{const h=await api('health');ready=!!h.ready;refreshButtons();if(ready){const me=await api('me');if(!user){user=me.user;resetLibrary(me.library)}refreshButtons()}}catch{/* El acceso permanece visible incluso si falla la consulta de sesión. */}
 const match=location.hash.match(/^#(verificar|recuperar)=([a-f0-9]{64})$/);if(match){history.replaceState(null,'',location.pathname+location.search);if(match[1]==='verificar')verify(match[2]);else reset(match[2])}else syncAccountRoute()
}
init();
})();

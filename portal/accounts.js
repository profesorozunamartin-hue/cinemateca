/* CineMATE: cuentas opcionales. No bloquea catálogo ni reproducción. */
(()=>{
'use strict';
let user=null,library=[],ready=false,surface,body,account,libraryButton,mobileAccount,saveButton,reportButton,notice,currentPage='',generation=0,libraryTab='saved';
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
function status(text,error=false){notice.textContent=text;notice.classList.toggle('cm-error',error)}
function refreshButtons(){
 account.textContent=user?user.name:'Iniciar sesión';hidden(libraryButton,!user);mobileAccount.textContent=user?'Mis pelis':'Mi cuenta';
 const m=current(),saved=m&&library.some(x=>String(x.id)===String(m.id)&&x.saved);
 hidden(saveButton,!m||!ready);saveButton.textContent=saved?'✓ Guardada en Mis pelis':'+ Guardar en Mis pelis';saveButton.setAttribute('aria-pressed',String(!!saved));
 hidden(reportButton,!m||!ready);
}
const accountHashes={login:'#ingresar',register:'#registro',recover:'#recuperar-clave',reset:'#nueva-clave',verify:'#verificacion',library:'#mis-pelis',account:'#mi-cuenta',privacy:'#privacidad'};
function hideSurface(){
 if(!currentPage)return;
 generation++;currentPage='';surface.hidden=true;body.replaceChildren();status('');document.body.classList.remove('cm-account-view');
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
 if(page==='report'){
  if(currentPage&&currentPage!=='report')closeSurface();
  document.getElementById('screen').nextElementSibling.after(surface);
  surface.classList.add('cm-inline');surface.hidden=false;
  show(page);surface.scrollIntoView({block:'nearest',behavior:'smooth'});return;
 }
 if(typeof detailMovie!=='undefined'&&detailMovie)restoreCatalog();
 if(typeof closeGenreMenu==='function')closeGenreMenu();
 if(typeof setSearchOpen==='function')setSearchOpen(false);
 document.querySelector('main').prepend(surface);surface.classList.remove('cm-inline');
 document.body.classList.add('cm-account-view');surface.hidden=false;
 const hash=accountHashes[page];
 if(hash&&location.hash!==hash)history.pushState(null,'','/'+hash);
 show(page);window.scrollTo({top:0,behavior:'instant'});
}
function show(page){
 generation++;currentPage=page;body.replaceChildren();status('');surface.dataset.page=page;
 const heading=node('h2',({login:'Iniciar sesión',register:'Creá tu cuenta',recover:'Recuperá tu contraseña',reset:'Creá una nueva contraseña',verify:'Verificá tu cuenta',library:'Mis pelis',report:'Informar de un problema',account:'Mi cuenta',privacy:'Tu privacidad'})[page]||'CineMATE');
 heading.id='cm-page-title';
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
 form.onsubmit=async e=>{e.preventDefault();if(b.disabled)return;const g=generation;b.disabled=true;status('Procesando…');try{await handler(new FormData(form),g)}catch(err){if(g===generation)status(err.message||'Ocurrió un problema.',true)}finally{b.disabled=false}};
}
function link(text,fn){body.append(button(text,fn,'cm-link'))}
function form(){const f=node('form');f.className='cm-form';body.append(f);return f}
function validatePassword(a,b){if(a!==b)throw Error('Las contraseñas no coinciden.');if(a.length<10||a.length>128)throw Error('Elegí una contraseña de entre 10 y 128 caracteres.')}
function login(){
 open('login');description('Ingresá para guardar tus películas favoritas.');
 const f=form();field(f,'Correo electrónico o usuario','login','text',{autocomplete:'username'});passwordToggle(field(f,'Contraseña','password','password',{autocomplete:'current-password',max:128}));
 submit(f,'Ingresar',async(d,g)=>{const identifier=String(d.get('login')).trim(),s=await api('salt',{login:identifier});const v=await api('login',{login:identifier,proof:await proof(String(d.get('password')),s.salt)});user=v.user;try{library=(await api('library')).library||[]}catch{library=[]}refreshButtons();if(g===generation)myLibrary()});
 link('¿Olvidaste tu contraseña?',recover);const c=node('div',undefined,'cm-create-account');c.append(node('p','¿No tenés cuenta?'),button('Registrarme gratis',register,'cm-secondary'));body.append(c);
}
function register(){
 open('register');
 const f=form();field(f,'Nombre','name','text',{max:80,autocomplete:'given-name'});field(f,'Correo electrónico','email','email',{autocomplete:'email'});const pw=field(f,'Contraseña','password','password',{min:10,max:128,autocomplete:'new-password'});passwordToggle(pw);f.append(node('small','Al menos 10 caracteres.','cm-hint'));
 submit(f,'Crear cuenta',async(d,g)=>{const password=String(d.get('password'));validatePassword(password,password);const salt=randomSalt();const result=await api('register',{name:d.get('name'),email:d.get('email'),salt,proof:await proof(password,salt)});if(!result.user)throw Error('El registro todavía no está actualizado. Volvé a intentar más tarde.');user=result.user;library=[];refreshButtons();if(g===generation)myLibrary()});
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
function shelf(title,items,options={}){
 if(!items.length)return;
 const section=node('section',undefined,'cm-shelf'),head=node('div',undefined,'cm-shelf-heading');head.append(node('h3',title),node('span',String(items.length),'cm-count'));section.append(head);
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
  if(options.saved){const remove=button('×',async()=>{remove.disabled=true;try{library=(await api('save',{id:String(m.id),saved:false})).library;refreshButtons();drawLibrary()}catch(e){status(e.message,true);remove.disabled=false}},'cm-remove');remove.setAttribute('aria-label','Quitar '+m.title+' de Mis pelis');remove.title='Quitar de Mis pelis';wrap.append(remove)}
  grid.append(wrap);
 }
 section.append(grid);body.append(section);
}
function emptyLibrary(){
 const empty=node('div',undefined,'cm-empty'),mark=node('img');mark.src='/mate-transparent-icon.webp';mark.alt='';mark.width=96;mark.height=106;empty.append(mark,node('h3','Tus películas favoritas, acá.'),node('p','Guardá las películas que quieras volver a encontrar.'),button('Explorar películas',goCatalogue,'primary'));body.append(empty);
}
function drawLibrary(){
 if(!user||currentPage!=='library')return;
 show('library');
 const byId=new Map(catalogue().map(m=>[String(m.id),m])),lookup=rows=>rows.map(x=>byId.get(String(x.id))).filter(Boolean);
 const saved=lookup(library.filter(x=>x.saved)),recent=lookup(library.filter(x=>x.selected).sort((a,b)=>b.selected-a.selected)).slice(0,40);
 const prefs=new Set([...saved,...recent].flatMap(genres)),known=new Set([...saved,...recent].map(x=>String(x.id)));
 const recommended=catalogue().filter(m=>!known.has(String(m.id))&&genres(m).some(g=>prefs.has(g))).slice(0,12);
 const tabs=node('nav',undefined,'cm-library-tabs');tabs.setAttribute('aria-label','Mis pelis');
 for(const [id,title] of [['saved','Guardadas'],['recent','Recientes'],['recommended','Para vos']]){const b=button(title,()=>{libraryTab=id;drawLibrary()},'cm-tab');b.setAttribute('aria-pressed',String(libraryTab===id));tabs.append(b)}
 const profile=button('Mi cuenta',accountPage,'cm-profile-link');tabs.append(profile);body.append(tabs);
 if(typeof catalogReady!=='undefined'&&!catalogReady){body.append(node('p','Cargando películas…','cm-muted'));return}
 if(libraryTab==='saved'){if(saved.length)shelf('Guardadas',saved,{saved:true});else emptyLibrary()}
 if(libraryTab==='recent'){if(recent.length)shelf('Recientes',recent);else{const empty=node('div',undefined,'cm-empty cm-empty-simple');empty.append(node('h3','Todavía no elegiste ninguna película.'),button('Explorar películas',goCatalogue,'primary'));body.append(empty)}}
 if(libraryTab==='recommended'){if(recommended.length)shelf('Para vos',recommended);else{const items=catalogue().slice().sort((a,b)=>Number(!!b.featured)-Number(!!a.featured)).slice(0,12);shelf('Descubrí películas',items);if(!items.length)emptyLibrary()}}
}
function myLibrary(){
 if(!user)return login();
 open('library');libraryTab='saved';drawLibrary();
 const id=user.id;api('library').then(r=>{if(!user||user.id!==id)return;library=r.library||[];refreshButtons();if(currentPage==='library')drawLibrary()}).catch(()=>{});
}
function accountPage(){if(!user)return login();open('account');description(user.name);link('Mis pelis',myLibrary);link('Cambiar o recuperar contraseña',recover);link('Tu privacidad',privacy);link('Cerrar sesión',async()=>{try{await api('logout');user=null;library=[];refreshButtons();closeSurface()}catch(e){status(e.message,true)}})}
async function toggleSaved(){
 const m=current();if(!m)return;if(!user)return login();saveButton.disabled=true;try{const saved=!library.some(x=>String(x.id)===String(m.id)&&x.saved);library=(await api('save',{id:String(m.id),saved})).library;refreshButtons()}catch(e){open('account');status(e.message,true)}finally{saveButton.disabled=false}
}
function report(){
 const m=current();if(!m)return;open('report');description('¿Qué problema encontraste con '+m.title+'?');
 const f=form();const label=node('label','Motivo'),select=node('select');select.name='reason';select.required=true;
 for(const [value,text] of [['','Elegí una opción'],['reproduccion','La película no se reproduce'],['audio','Problemas con el audio'],['imagen','Mala calidad de imagen'],['titulo','La película no corresponde al título'],['otro','Otro problema']]){const o=node('option',text);o.value=value;select.append(o)}label.append(select);f.append(label);
 const note=node('label','Comentario adicional (opcional)'),area=node('textarea');area.name='note';area.rows=3;area.maxLength=500;note.append(area);f.append(note);
 submit(f,'Enviar aviso',async(d,g)=>{await api('report',{id:String(m.id),reason:d.get('reason'),note:d.get('note')});if(g!==generation)return;show('report');description('Gracias por ayudarnos a mejorar CineMATE. Recibimos tu aviso.');link('Cerrar',()=>closeSurface())});
}
function setup(){
 surface=node('section',undefined,'cm-page');surface.hidden=true;surface.setAttribute('aria-labelledby','cm-page-title');
 const close=button('‹ Volver',()=>currentPage==='report'?closeSurface():goCatalogue(),'cm-page-back');close.setAttribute('aria-label','Volver al catálogo');body=node('div',undefined,'cm-page-body');notice=node('p',undefined,'cm-notice');notice.setAttribute('role','status');surface.append(close,body,notice);document.querySelector('main').prepend(surface);
 const nav=document.querySelector('.header-menu');account=button('Iniciar sesión',()=>user?accountPage():login(),'cm-account-button');libraryButton=button('Mis pelis',myLibrary,'cm-account-button');nav.append(libraryButton,account);
 const mobileNav=document.querySelector('.mobile-nav');mobileAccount=button('Mi cuenta',()=>user?myLibrary():login(),'cm-mobile-account');mobileNav.append(mobileAccount);
 const actions=node('div',undefined,'cm-film-actions');saveButton=button('+ Guardar en Mis pelis',toggleSaved);reportButton=button('Informar de un problema',report,'cm-link');actions.append(saveButton,reportButton);document.getElementById('screen').after(actions);
 window.addEventListener('cinemate:detail',()=>{if(current()&&currentPage&&currentPage!=='report')closeSurface();if(!current()&&currentPage==='report')closeSurface();refreshButtons()});
 window.addEventListener('cinemate:catalog',()=>{if(currentPage==='library')drawLibrary()});
 document.addEventListener('click',e=>{if(currentPage&&e.target.closest('.masthead .logo,[data-browse-home],[data-browse-catalog],#genreToggle,#searchToggle,.genre-choice'))closeSurface()},true);
 window.addEventListener('popstate',syncAccountRoute);
 window.addEventListener('hashchange',syncAccountRoute);window.addEventListener('cinemate:selection',async e=>{if(!user)return;try{library=(await api('select',{id:String(e.detail)})).library;refreshButtons()}catch{}});
 refreshButtons();
}
function syncAccountRoute(){
 const hash=location.hash,handlers={'#mis-pelis':myLibrary,'#mi-cuenta':accountPage,'#ingresar':login,'#registro':register,'#recuperar-clave':recover,'#privacidad':privacy};
 if(handlers[hash]){if(accountHashes[currentPage]!==hash)handlers[hash]();return}
 if(currentPage&&currentPage!=='report'&&hash!==accountHashes[currentPage])hideSurface();
}
async function init(){
 try{const h=await api('health');if(!h.ready)return;ready=true;const me=await api('me');user=me.user;library=me.library||[];setup();const match=location.hash.match(/^#(verificar|recuperar)=([a-f0-9]{64})$/);if(match){history.replaceState(null,'',location.pathname+location.search);if(match[1]==='verificar')verify(match[2]);else reset(match[2])}else syncAccountRoute()}catch{/* El catálogo sigue funcionando sin cuentas. */}
}
init();
})();

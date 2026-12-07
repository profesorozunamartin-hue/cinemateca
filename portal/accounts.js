/* CineMATE: cuentas opcionales. No bloquea catálogo ni reproducción. */
(()=>{
'use strict';
let user=null,library=[],ready=false,dialog,body,account,libraryButton,mobileAccount,saveButton,reportButton,notice,currentPage='',generation=0;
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
function open(page){if(!dialog.open)dialog.showModal();show(page)}
function show(page){
 generation++;currentPage=page;body.replaceChildren();status('');
 const heading=node('h2',({login:'Iniciar sesión',register:'Creá tu cuenta',recover:'Recuperá tu contraseña',reset:'Creá una nueva contraseña',verify:'Verificá tu cuenta',library:'Mis pelis',report:'Informar de un problema',account:'Mi cuenta',privacy:'Tu privacidad'})[page]||'CineMATE');
 heading.id='cm-dialog-title';body.append(heading);
}
function field(form,label,name,type='text',options={}){
 const lab=node('label',label),input=node('input');input.name=name;input.type=type;input.required=options.required!==false;input.maxLength=options.max||254;if(options.autocomplete)input.autocomplete=options.autocomplete;if(options.min)input.minLength=options.min;lab.append(input);form.append(lab);return input;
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
 open('login');description('Ingresá para guardar y organizar tus películas. Podés mirar sin una cuenta.');
 const f=form();field(f,'Usuario o correo electrónico','login','text',{autocomplete:'username'});field(f,'Contraseña','password','password',{autocomplete:'current-password',max:128});
 submit(f,'Ingresar',async(d,g)=>{const identifier=String(d.get('login')).trim(),s=await api('salt',{login:identifier});const v=await api('login',{login:identifier,proof:await proof(String(d.get('password')),s.salt)});user=v.user;try{library=(await api('library')).library||[]}catch{library=[]}refreshButtons();if(g===generation)myLibrary()});
 link('¿Olvidaste tu contraseña?',recover);link('Registrarme gratis',register);
}
function register(){
 open('register');description('Tu cuenta es gratuita y opcional.');
 const f=form();field(f,'Nombre','name','text',{max:80,autocomplete:'given-name'});const u=field(f,'Usuario','username','text',{max:32,min:3,autocomplete:'username'});u.pattern='[A-Za-z0-9_.]{3,32}';field(f,'Correo electrónico','email','email',{autocomplete:'email'});field(f,'Contraseña (mínimo 10 caracteres)','password','password',{min:10,max:128,autocomplete:'new-password'});field(f,'Repetí la contraseña','confirm','password',{min:10,max:128,autocomplete:'new-password'});
 const consent=node('label',undefined,'cm-consent'),check=node('input');check.type='checkbox';check.required=true;consent.append(check,document.createTextNode(' Acepto que CineMATE guarde mis favoritos, selecciones y actividad de cuenta para personalizar el servicio.'));f.append(consent);
 submit(f,'Crear cuenta gratuita',async(d,g)=>{const pw=String(d.get('password'));validatePassword(pw,String(d.get('confirm')));const salt=randomSalt();await api('register',{name:d.get('name'),username:d.get('username'),email:d.get('email'),salt,proof:await proof(pw,salt)});if(g!==generation)return;show('verify');description('Te enviamos un enlace de verificación. Abrilo desde tu correo para activar la cuenta.');link('Volver al inicio de sesión',login)});
 link('Ya tengo cuenta',login);link('Cómo usamos tus datos',privacy);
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
function shelf(title,items,empty){
 const section=node('section',undefined,'cm-shelf');section.append(node('h3',title));if(!items.length)section.append(node('p',empty,'cm-muted'));else{const grid=node('div',undefined,'cm-cards');for(const m of items){const card=button('',()=>{dialog.close();play(m)},'cm-card');const poster=node('div',undefined,'cm-poster');try{if(new URL(m.poster).protocol==='https:'){const img=node('img');img.src=m.poster;img.loading='lazy';img.alt='';img.onerror=()=>img.remove();poster.append(img)}}catch{}poster.append(node('span',m.title));card.append(poster,node('span',m.title,'cm-card-title'));grid.append(card)}section.append(grid)}body.append(section);
}
function myLibrary(){
 if(!user)return login();open('library');description('Tus películas, en cualquier dispositivo.');
 const byId=new Map(catalogue().map(m=>[String(m.id),m])),lookup=rows=>rows.map(x=>byId.get(String(x.id))).filter(Boolean);
 const saved=lookup(library.filter(x=>x.saved)),recent=lookup(library.filter(x=>x.selected).sort((a,b)=>b.selected-a.selected)).slice(0,40);
 const prefs=new Set([...saved,...recent].flatMap(genres)),known=new Set([...saved,...recent].map(x=>String(x.id)));
 const recommended=catalogue().filter(m=>!known.has(String(m.id))&&genres(m).some(g=>prefs.has(g))).slice(0,12);
 shelf('Guardadas',saved,'Todavía no guardaste ninguna película.');shelf('Vistas recientemente',recent,'Todavía no seleccionaste películas para reproducir.');shelf('Para vos',recommended,'Guardá o elegí películas para recibir recomendaciones.');
 link('Mi cuenta',accountPage);
}
function accountPage(){if(!user)return login();open('account');description(user.name+' · '+user.username);link('Mis pelis',myLibrary);link('Cambiar o recuperar contraseña',recover);link('Tu privacidad',privacy);link('Cerrar sesión',async()=>{try{await api('logout');user=null;library=[];refreshButtons();dialog.close()}catch(e){status(e.message,true)}})}
async function toggleSaved(){
 const m=current();if(!m)return;if(!user)return login();saveButton.disabled=true;try{const saved=!library.some(x=>String(x.id)===String(m.id)&&x.saved);library=(await api('save',{id:String(m.id),saved})).library;refreshButtons()}catch(e){open('account');status(e.message,true)}finally{saveButton.disabled=false}
}
function report(){
 const m=current();if(!m)return;open('report');description('¿Qué problema encontraste con '+m.title+'?');
 const f=form();const label=node('label','Motivo'),select=node('select');select.name='reason';select.required=true;
 for(const [value,text] of [['','Elegí una opción'],['reproduccion','La película no se reproduce'],['audio','Problemas con el audio'],['imagen','Mala calidad de imagen'],['titulo','La película no corresponde al título'],['otro','Otro problema']]){const o=node('option',text);o.value=value;select.append(o)}label.append(select);f.append(label);
 const note=node('label','Comentario adicional (opcional)'),area=node('textarea');area.name='note';area.rows=3;area.maxLength=500;note.append(area);f.append(note);
 submit(f,'Enviar aviso',async(d,g)=>{await api('report',{id:String(m.id),reason:d.get('reason'),note:d.get('note')});if(g!==generation)return;show('report');description('Gracias por ayudarnos a mejorar CineMATE. Recibimos tu aviso.');link('Cerrar',()=>dialog.close())});
}
function setup(){
 dialog=node('dialog',undefined,'cm-dialog');dialog.setAttribute('aria-labelledby','cm-dialog-title');
 const close=button('×',()=>dialog.close(),'cm-close');close.setAttribute('aria-label','Cerrar');body=node('div',undefined,'cm-dialog-body');notice=node('p',undefined,'cm-notice');notice.setAttribute('role','status');dialog.append(close,body,notice);document.body.append(dialog);dialog.addEventListener('close',()=>{generation++;currentPage='';body.replaceChildren();status('')});
 const nav=document.querySelector('.header-menu');account=button('Iniciar sesión',()=>user?accountPage():login(),'cm-account-button');libraryButton=button('Mis pelis',myLibrary,'cm-account-button');nav.append(libraryButton,account);
 const mobileNav=document.querySelector('.mobile-nav');mobileAccount=button('Mi cuenta',()=>user?myLibrary():login(),'cm-mobile-account');mobileNav.append(mobileAccount);
 const actions=node('div',undefined,'cm-film-actions');saveButton=button('+ Guardar en Mis pelis',toggleSaved);reportButton=button('Informar de un problema',report,'cm-link');actions.append(saveButton,reportButton);document.getElementById('screen').after(actions);
 window.addEventListener('cinemate:detail',refreshButtons);window.addEventListener('cinemate:selection',async e=>{if(!user)return;try{library=(await api('select',{id:String(e.detail)})).library;refreshButtons()}catch{}});
 refreshButtons();
}
async function init(){
 try{const h=await api('health');if(!h.ready)return;ready=true;const me=await api('me');user=me.user;library=me.library||[];setup();const match=location.hash.match(/^#(verificar|recuperar)=([a-f0-9]{64})$/);if(match){history.replaceState(null,'',location.pathname+location.search);if(match[1]==='verificar')verify(match[2]);else reset(match[2])}}catch{/* El catálogo sigue funcionando sin cuentas. */}
}
init();
})();

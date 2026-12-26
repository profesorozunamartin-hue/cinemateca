'use strict';
(()=>{
const form=document.getElementById('entryForm'),status=document.getElementById('entryStatus'),submit=form.querySelector('button[type=submit]');
let busy=false,finished=false;
const toHex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
async function proof(password,salt){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 const bytes=Uint8Array.from(salt.match(/../g),x=>parseInt(x,16));
 return toHex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes,iterations:600000},key,256)));
}
async function api(action,data={}){
 const r=await fetch('/api/accounts',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({action,...data})});
 let j;try{j=await r.json()}catch{throw Error('El servicio no respondió correctamente. Volvé a intentar.')}if(!r.ok||!j.ok)throw Error(j.error||'No se pudo completar el ingreso.');return j;
}
function target(){
 const raw=new URLSearchParams(location.search).get('next')||'/';
 try{const u=new URL(raw,location.origin);if(u.origin!==location.origin||!raw.startsWith('/')||raw.startsWith('//')||/^\/(?:ingreso(?:\.html)?|api|admin(?:\.html)?)(?:\/|$)/i.test(u.pathname))return '/';return u.pathname+u.search+(!u.hash&&location.hash&&!/^#(?:verificar|recuperar)=/.test(location.hash)?location.hash:u.hash)}catch{return '/'}
}
function message(s,error=false){status.textContent=s;status.classList.toggle('error',error)}
function profile(user){try{if(user?.username)localStorage.setItem('cm-progress-profile-v1',String(user.username).toLowerCase());else localStorage.removeItem('cm-progress-profile-v1')}catch(_){}}
function enter(){
 if(finished)return;finished=true;message('');
 const destination=target();
 const root=document.documentElement;
 root.classList.add('leaving');
 root.classList.remove('checking');
 form.elements.password.value='';
 const dest=new URL(destination,location.origin);
 // The home document plays the intro while it loads the catalog.
 if(['/','/index.html'].includes(dest.pathname)&&!dest.search&&(!dest.hash||dest.hash==='#hero')){
  location.replace('/#cm-entrada');
  return;
 }
 const navigate=()=>location.replace(destination);
 if(typeof window.CMPlayEntryIntro==='function')window.CMPlayEntryIntro(navigate);else navigate();
}
form.addEventListener('submit',async e=>{
 e.preventDefault();if(busy||finished)return;busy=true;submit.disabled=true;form.setAttribute('aria-busy','true');message('Verificando…');
 try{const d=new FormData(form),login=String(d.get('login')).trim(),password=String(d.get('password'));
 const s=await api('salt',{login});const p=await proof(s.previewShared?password.toLowerCase():password,s.salt);
 const result=await api('login',{login,proof:p,remember:d.get('remember')==='on'});if(!result.user)throw Error('No se pudo confirmar la cuenta.');profile(result.user);enter();
 }catch(err){message(err.message||'No se pudo ingresar.',true)}
 finally{busy=false;if(!finished){submit.disabled=false;form.removeAttribute('aria-busy')}}
});
(async()=>{
 try{const me=await api('me');if(!busy&&!finished&&(document.documentElement.classList.contains('checking')||(!form.elements.login.value&&!form.elements.password.value))){profile(me.user);if(me.user)enter()}}catch{/* La sesión vencida permite reintentar. */}finally{document.documentElement.classList.remove('checking')}})();
})();
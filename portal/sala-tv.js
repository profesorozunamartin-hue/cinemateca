'use strict';
(()=>{
const $=id=>document.getElementById(id),origin=location.origin;
const sections=[
 ['home','Destacados','M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z'],
 ['tv','TV en vivo','M3 5h18v13H3zM8 21h8M10 9l5 3-5 3z'],
 ['peliculas','Películas','M2 5h20v15H2zM2 10h20M7 5l-3 5m10-5-3 5m10-5-3 5'],
 ['series','Series','M3 8h18v13H3zM6 5h12M8 2h8M10 12l5 3-5 3z'],
 ['infantil','Infantil','M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0M8 9v1m8-1v1M8 15q4 5 8 0'],
 ['documentales','Documentales','M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0M2 12h20M12 2q-8 10 0 20 8-10 0-20'],
 ['musica','Música','M9 17V5l12-3v13M9 17a3 3 0 1 0-6 0 3 3 0 0 0 6 0m12-2a3 3 0 1 0-6 0 3 3 0 0 0 6 0'],
 ['biblioteca','Biblioteca','M12 6Q7 3 2 5v15q5-2 10 0 5-2 10 0V5q-5-2-10 1v14']
];
const rail=$('rail'),wall=$('wall'),query=$('query'),filter=$('filter'),play=$('play'),shade=$('shade');
const cache={},buttons=[],fields=['login','password','remember','submit','cancel'].map($);
const fmt=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const slug=s=>fmt(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100).replace(/-+$/,'')||'pelicula';
let section=0,pos=0,group='',rows=[],visible=[],groups=[],epoch=0,checking=false,busy=false,failed=false,loadTimer,focusBefore,session=null;
const current=()=>sections[section][0],item=()=>visible[pos];
function focus(el){if(el)el.focus({preventScroll:true})}
function time(){$('clock').textContent=new Date().toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'})}
time();setInterval(time,30000);
function setUser(u){session=u;$('account').textContent=u?(u.name||u.username||'Mi cuenta'):'Invitado'}
const toHex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
async function proof(password,salt){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 const bytes=Uint8Array.from(salt.match(/../g),x=>parseInt(x,16));
 return toHex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes,iterations:600000},key,256)));
}
async function api(action,data={}){
 const controller=new AbortController(),limit=setTimeout(()=>controller.abort(),18000);
 let r;try{r=await fetch('/api/accounts',{signal:controller.signal,method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({action,...data})})}catch{throw Error('Revisá la conexión y volvé a intentar.')}finally{clearTimeout(limit)}
 let j;try{j=await r.json()}catch{throw Error('El servicio no respondió correctamente. Volvé a intentar.')}if(!r.ok||!j.ok)throw Error(j.error||'No se pudo completar el ingreso.');return j;
}
function data(key){
 if(cache[key])return cache[key];
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),20000);
 const task=fetch('/api/sala?seccion='+key,{signal:abort.signal}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(list=>{
  if(!list.length)throw Error();
  return list.map((m,i)=>{
   if(key==='biblioteca')m={id:m[0],title:m[1],genre:m[2]};
   m.section=key;m.number=i+1;
   m.tag=key==='tv'?m.country:(m.genre||'').split(/[,;·|/]/)[0].trim();
   return m
  })
 }).catch(e=>{delete cache[key];throw e}).finally(()=>clearTimeout(timer));
 if(key!=='biblioteca')cache[key]=task;
 return task
}
function remember(){
 try{sessionStorage.setItem('sala-v6',JSON.stringify({section,pos,group,q:query.value}))}catch{}
}
const colors=['#16685f','#583c77','#843d59','#8d502d','#325483','#155364'];
function fallback(host,m){
 const mark=document.createElement('em');
 mark.textContent=m.title.split(/\s+/).slice(0,4).map(w=>w[0]).join('').toUpperCase();
 if(mark.textContent.length<2)mark.textContent=m.title.slice(0,4);
 host.style.backgroundImage='radial-gradient(ellipse at 80% 40%,'+colors[m.number%colors.length]+',#0d2025 80%)';
 host.prepend(mark);
}
rail.addEventListener('focusin',()=>document.body.classList.add('navOpen'));
rail.addEventListener('focusout',()=>document.body.classList.remove('navOpen'));
function title(m){
 if(!m)return;
 $('label').textContent=(sections.find(x=>x[0]===m.section)||[])[1];
 $('name').textContent=m.title;
 $('meta').textContent=[m.year,m.genre,m.country].filter(Boolean).join('   ·   ');
 $('story').textContent=m.summary||'';
 const photo=$('photo');
 if(photo.dataset.id!==m.section+m.id&&photo.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  if(photo.motion)photo.motion.cancel();
  photo.motion=photo.animate([{opacity:.45},{opacity:1}],{duration:280});
 }
 photo.dataset.id=m.section+m.id;
 photo.replaceChildren();
 const picture=m.wide||m.poster;
 $('photo').style.backgroundImage=picture?'url('+JSON.stringify(picture.replace(/\/original\//,'/w780/'))+')':'none';
 $('photo').style.backgroundSize=m.section==='tv'||!m.wide?'contain':'cover';
 $('photo').style.backgroundRepeat='no-repeat';$('photo').style.backgroundPosition=m.wide?'center':'80% center';
 if(!picture)fallback($('photo'),m);
 play.textContent=m.section==='biblioteca'?'Leer':m.section==='tv'?'▶　Ver en vivo':'▶　Reproducir';
 play.hidden=false;
}
function showPage(move=true,direction=0){
 if(direction&&wall.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  if(wall.motion)wall.motion.cancel();
  wall.motion=wall.animate([{transform:'translateY('+(direction*24)+'px)',opacity:.48},{transform:'translateY(0)',opacity:1}],{duration:240,easing:'cubic-bezier(.22,.72,.22,1)'});
 }
 wall.replaceChildren();
 const start=Math.floor(pos/5)*5;
 $('counter').textContent=visible.length?(pos+1)+' / '+visible.length:'';
 $('group').textContent=group||sections[section][1];
 if(!visible.length){
  $('photo').replaceChildren();$('photo').style.backgroundImage='none';$('name').textContent=failed?'No se pudo cargar la sección':'Sin resultados';
  $('story').textContent=failed?'Presioná OK para reintentar.':'Cambiá el filtro o buscá otro título.';
  $('label').textContent=$('meta').textContent='';play.hidden=!failed;play.textContent='Reintentar';
  if(move)focus(failed?play:query);return
 }
 visible.slice(start,start+5).forEach((m,i)=>{
  const button=document.createElement('button'),caption=document.createElement('span');
  button.className='tile'+(m.section==='tv'?' live':'');
  if(m.wide||m.poster){
   const img=document.createElement('img');img.alt='';img.decoding='async';img.referrerPolicy='no-referrer';
   img.onerror=()=>{img.onerror=null;if(m.wide&&m.poster)img.src=m.poster;else{img.remove();fallback(button,m)}};
   img.src=(m.wide||m.poster).replace(/\/(?:original|w1280)\//,'/w500/');button.append(img)
  }else fallback(button,m)
  caption.textContent=(m.section==='tv'?String(m.number).padStart(3,'0')+' · ':'')+m.title;
  button.append(caption);
  button.onfocus=()=>{pos=start+i;title(m);$('counter').textContent=(pos+1)+' / '+visible.length};
  button.onclick=()=>{if(visible[start+i]!==m)return;pos=start+i;title(m);focus(play)};
  wall.append(button)
 });
 title(item());if(move)focus(wall.children[pos%5])
}
function apply(move=false,keep=0){
 const terms=fmt(query.value).split(/\s+/).filter(Boolean);
 visible=rows.filter(m=>(!group||m.tag===group)&&(!terms.length||terms.every(q=>fmt([m.number,m.title,m.genre,m.year,m.country].join(' ')).includes(q))));
 pos=Math.min(keep,Math.max(0,visible.length-1));
 filter.textContent=(current()==='tv'?'País':'Categoría')+'   ‹  '+(group||'Todos')+'  ›';
 showPage(move)
}
async function load(n,saved){
 section=n;const token=++epoch;
 buttons.forEach((b,i)=>b.classList.toggle('current',i===n));
 failed=false;rows=visible=[];groups=[];pos=0;play.hidden=true;
 query.value=saved?saved.q:'';group=saved?saved.group:'';
 wall.style.pointerEvents='none';
 const waiting=setTimeout(()=>{if(token===epoch)$('group').textContent='Cargando '+sections[n][1]+'…'},350);
 filter.hidden=n===0;filter.textContent='Todos';
 try{
  const key=current(),items=await data(n?key:'peliculas');
  if(token!==epoch)return;
  rows=n?items:items.slice().reverse().sort((a,b)=>Number(!!b.wide)-Number(!!a.wide));
  groups=['',...new Set(rows.map(m=>m.tag).filter(Boolean).sort((a,b)=>a.localeCompare(b,'es')))];
  if(!groups.includes(group))group='';
  apply(!rail.contains(document.activeElement)&&document.activeElement!==query,saved?saved.pos:0)
 }catch{if(token===epoch){failed=true;showPage(!rail.contains(document.activeElement))}}
 finally{clearTimeout(waiting);if(token===epoch)wall.style.pointerEvents=''}
}
function destination(m){
 const id=encodeURIComponent(m.id);
 if(m.section==='tv')return '/canal/'+id;
 if(m.section==='biblioteca')return '/biblioteca#'+id;
 if(m.section==='peliculas')return '/pelicula/'+slug([m.title,m.year].filter(Boolean).join(' '))+'--'+id+'#tvplay';
 if(m.section==='series')return '/serie.html?id='+id+'#tvplay';
 return '/'+m.section+'.html?id='+id+'&continuar=1'
}
function proceed(){
 const m=item();if(!m)return;
 remember();location.assign(destination(m))
}
function closeGate(){
 if(busy)return;
 closeKeys();shade.hidden=true;$('password').value='';$('msg').textContent='';focus(focusBefore||play)
}
async function watch(){
 if(failed){load(section);return}
 if(!item()||checking||busy||!shade.hidden)return;
 focusBefore=document.activeElement;
 checking=true;const chosen=item();play.textContent='Verificando…';
 try{setUser((await api('me')).user)}catch{setUser(null)}
 checking=false;if(chosen!==item())return;title(chosen);
 if(session){proceed();return}
 $('chosen').textContent=chosen.title;
 $('submit').textContent=chosen.section==='biblioteca'?'Ingresar y leer':'Ingresar y reproducir';
 shade.hidden=false;lastField=0;focus($('login'))
}
$('gate').onsubmit=async e=>{
 e.preventDefault();if(busy||shade.hidden||editing||e.submitter!==$('submit')&&document.activeElement!==$('submit'))return;
 const login=$('login').value.trim(),password=$('password').value;
 if(!login||!password){$('msg').textContent='Completá usuario y contraseña.';return}
 busy=true;$('msg').textContent='Verificando…';
 try{
  const s=await api('salt',{login});
  const p=await proof(s.previewShared?password.toLowerCase():password,s.salt);
  const result=await api('login',{login,proof:p,remember:$('remember').checked});
  if(!result.user)throw Error('Volvé a intentar.');
  setUser(result.user);$('password').value='';proceed()
 }catch(err){$('msg').textContent=err.message;focus($('password'))}finally{busy=false}
};
$('cancel').onclick=closeGate;play.onclick=watch;
sections.forEach(([key,name,path],n)=>{
 const b=document.createElement('button');b.setAttribute('aria-label',name);
 b.innerHTML='<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round"><path d="'+path+'"/></svg>';
 b.append(document.createTextNode(name));buttons.push(b);rail.append(b);
 b.onclick=()=>{clearTimeout(loadTimer);if(n!==section||failed||!item()){load(n).then(()=>{if(section===n&&document.activeElement===b)focus(wall.children[pos%5]||play)})}else focus(wall.children[pos%5])}
});
function change(d){if(!groups.length)return;group=groups[(groups.indexOf(group)+d+groups.length)%groups.length];apply()}
filter.onclick=()=>change(1);
let debounce;query.oninput=()=>{clearTimeout(debounce);debounce=setTimeout(()=>apply(),130)};
const textInput=a=>a===query||a===$('login')||a===$('password');
// Keep remote input inside the dialog. WebView can otherwise dismiss the IME on Back.
const pad=$('pad'), keys=$('keys');
let editing=null,capital=false,symbols=false,keyIndex=0,lastField=0;
const commands=['↑ Mayús','#+=','Espacio','Borrar','Listo'];
const alphabet=['1234567890','qwertyuiop','asdfghjklñ','zxcvbnm._@'];
const special=['1234567890','!@#$%&*+-=',"()[]{}<>:/","?,;~^|\\'\x22"+String.fromCharCode(96)];
function drawKeys(){
 const chars=(symbols?special:alphabet).join('');
 keys.replaceChildren();
 for(const val of [...(capital?chars.toUpperCase():chars),...commands]){
  const key=document.createElement('button');key.type='button';
  key.textContent=val==='#+='&&symbols?'ABC':val==='↑ Mayús'&&capital?'↓ Minús':val;
  key.onclick=()=>typeKey(val);keys.append(key);
 }
 focus(keys.children[keyIndex]);
}
function openKeys(field){
 if(busy||shade.hidden)return;
 editing=field;lastField=fields.indexOf(field);keyIndex=10;capital=symbols=false;
 $('padTitle').textContent=field.placeholder;pad.hidden=false;
 field.classList.add('editing');drawKeys();
}
function closeKeys(advance=false){
 if(!editing)return;
 editing.classList.remove('editing');editing=null;pad.hidden=true;
 focus(fields[lastField+(advance?1:0)]);
}
function typeKey(val){
 if(!editing)return;
 if(val==='Listo'){closeKeys(true);return}
 if(val==='↑ Mayús'){capital=!capital;drawKeys();return}
 if(val==='#+='){symbols=!symbols;drawKeys();return}
 if(val==='Borrar')editing.value=editing.value.slice(0,-1);
 else if(editing.value.length<editing.maxLength)editing.value+=val==='Espacio'?' ':val;
 editing.dispatchEvent(new Event('input',{bubbles:true}));
 editing.scrollLeft=editing.scrollWidth;
}
function keyRemote(k){
 const row=Math.floor(keyIndex/10),col=keyIndex%10;
 if(k==='ok'){keys.children[keyIndex].click();return true}
 if(k==='left'||k==='right'){
  const n=row===4?5:10;
  keyIndex=row*10+(col+(k==='right'?1:n-1))%n;
 }else if(k==='down')keyIndex=row<3?keyIndex+10:row===3?40+Math.floor(col/2):keyIndex;
 else if(k==='up')keyIndex=row===4?30+col*2:Math.max(0,keyIndex-10);
 else if(k==='rewind')typeKey('Borrar');
 focus(keys.children[keyIndex]);return true
}
fields.forEach((field,i)=>{
 field.addEventListener('focus',()=>{lastField=i});
 if(i<2)field.addEventListener('click',()=>openKeys(field));
});
document.addEventListener('focusin',e=>{
 if(shade.hidden)return;
 if(editing&&!keys.contains(e.target))focus(keys.children[keyIndex]);
 else if(!editing&&!shade.contains(e.target))focus(fields[lastField])
});
function back(){
 if(editing){closeKeys();return true}
 if(!shade.hidden){closeGate();return true}
 if(query.value||group){query.value=group='';apply(true);return true}
 if(document.activeElement===play&&item()){focus(wall.children[pos%5]);return true}
 if(!rail.contains(document.activeElement)){focus(buttons[section]);return true}
 if(section){load(0);focus(buttons[0]);return true}
 return false
}
window.cmAndroidTVBack=back;
window.cmAndroidTVKey=(k,action='down',repeat=false)=>{
 if(action!=='down'||(repeat&&['ok','play','playPause'].includes(k)))return true;
 const a=document.activeElement,up=k==='up',down=k==='down',left=k==='left',right=k==='right';
 if(!shade.hidden){
  if(busy)return true;
  if(k==='play'||k==='playPause')k='ok';
  if(editing)return keyRemote(k);
  const j=fields.includes(a)?fields.indexOf(a):lastField;
  if(!fields.includes(a))focus(fields[j]);
  if(up||down)focus(fields[Math.max(0,Math.min(fields.length-1,j+(up?-1:1)))]);
  else if(j<2&&k==='ok')openKeys(fields[j]);
  else if(k==='ok')fields[j].click();
  else if((left||right)&&a===$('remember'))a.click();
  return true
 }
 if(k==='play'||k==='playPause'){watch();return true}
 if(left&&!rail.contains(a)&&a!==filter){clearTimeout(loadTimer);focus(buttons[section]);return true}
 if(k==='rewind'&&item()&&pos>0){pos--;showPage(true,-1);return true}
 if(k==='menu'){focus(buttons[section]);return true}
 if(k==='ok'){if(textInput(a))return 'keyboard';if(a===document.body)focus(buttons[section]);else a.click();return true}
 if(rail.contains(a)){
  const i=buttons.indexOf(a);
  if(up||down){const next=Math.max(0,Math.min(buttons.length-1,i+(down?1:-1)));focus(buttons[next]);clearTimeout(loadTimer);loadTimer=setTimeout(()=>{if(document.activeElement===buttons[next]&&next!==section)load(next)},210)}
  if(right){clearTimeout(loadTimer);if(i!==section||!item()){focus(query);load(i).then(()=>{if(section===i&&document.activeElement===query)focus(wall.children[pos%5]||play)})}else focus(wall.children[pos%5])}
 }else if(a===query||a===filter){
  if(up)focus(wall.children[pos%5]||buttons[section]);
  else if(a===filter&&(left||right))change(right?1:-1);
  else if(right&&!filter.hidden)focus(filter);
  else if(left)focus(buttons[section]);
  else if(down&&a===filter)focus(query);
 }else if(a===play){if(left)focus(buttons[section]);else if(down)focus(wall.children[pos%5]||query)}
 else if(item()){
  if(up&&pos<5)focus(play);
  else if(down&&Math.floor(pos/5)*5+5>=visible.length)focus(query);
  else{const next=Math.max(0,Math.min(visible.length-1,pos+(right?1:left?-1:up?-5:down?5:0)));
   if(Math.floor(next/5)===Math.floor(pos/5))focus(wall.children[next%5]);else{const d=next>pos?1:-1;pos=next;showPage(true,d)}}
 }else focus(buttons[section]);
 return true
};
document.addEventListener('keydown',e=>{
 if(editing&&e.key.length===1&&!e.ctrlKey&&!e.metaKey){e.preventDefault();typeKey(e.key);return}
 if(editing&&e.key==='Backspace'){e.preventDefault();typeKey('Borrar');return}
 if(e.key==='Escape'){e.preventDefault();back();return}
 const k=({ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',Enter:'ok'})[e.key];
 if(k&&!(e.target===query&&['left','right'].includes(k))){
  if(k==='ok'&&e.target===query){e.preventDefault();focus(wall.children[0]);return}
  e.preventDefault();window.cmAndroidTVKey(k,'down',e.repeat)
 }
});
let saved;
try{saved=JSON.parse(sessionStorage.getItem('sala-v6'));sessionStorage.removeItem('sala-v6')}catch{}
if(!saved||!sections[saved.section])saved=null;
load(saved?saved.section:0,saved);setUser(null);
api('me').then(r=>{if(shade.hidden&&!busy)setUser(r.user)}).catch(()=>{});
window.addEventListener('pageshow',e=>{if(e.persisted){busy=false;closeGate();focus(wall.children[pos%5]);api('me').then(r=>setUser(r.user)).catch(()=>setUser(null))}});
})();

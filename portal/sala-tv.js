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
];
const rail=$('rail'),wall=$('wall'),play=$('play'),shade=$('shade');
const cache={},buttons=[],fields=['login','password','remember','submit','cancel'].map($);
const fmt=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const slug=s=>fmt(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100).replace(/-+$/,'')||'pelicula';
let section=0,pos=0,rows=[],visible=[],epoch=0,checking=null,busy=false,failed=false,focusBefore,session=null;
const search=$('search'), dots=$('dots');
let slides=[],slide=0,hero=false,rotation,detail=null,returnPos=0,photoToken=0;
const positions=new Map();
let columns=new Map(),catalogColumns;
let homeOrder=[];
function snapshot(){
 return {section,homeOrder,pos:detail?returnPos:pos,heroId:hero?item()?.id:null,
  columns:[...(detail?catalogColumns:columns)]}
}
function moveTo(next,vertical=0){
 const page=Math.floor(pos/5),target=Math.floor(next/5);
 columns.set(page,pos%5);
 pos=next;
 if(page===target)focus(wall.children[pos%5]);
 else showPage(true,vertical)
}
function moveRow(d,repeat){
 const page=Math.floor(pos/5)+d;
 if(page<0){
  if(!repeat&&!featured())focus(play);
 }else if(page*5<visible.length)moveTo(Math.min(page*5+(columns.get(page)??pos%5),visible.length-1),d)

}
const current=()=>sections[section][0],item=()=>hero?slides[slide]:detail||visible[pos];
function carousel(saved){
 const pool=rows.filter(m=>m.wide);
 if(!pool.length)pool.push(...rows.filter(m=>m.poster));
 for(let i=0;i<Math.min(8,pool.length);i++){
  const j=i+Math.floor(Math.random()*(pool.length-i));
  [pool[i],pool[j]]=[pool[j],pool[i]];
 }
 slides=pool.slice(0,8);
 if(homeOrder.length){
  const wanted=new Set(homeOrder),found=new Map();
  for(const m of rows)if(wanted.has(m.id))found.set(m.id,m);
  slides=homeOrder.map(id=>found.get(id)).filter(Boolean)
   .concat(slides.filter(m=>!wanted.has(m.id))).slice(0,8)
 }
 homeOrder=slides.map(m=>m.id);
 const prior=homeOrder.indexOf(saved?.heroId);
 slide=Math.max(0,prior);hero=!!slides.length&&(!saved||prior>=0);
}
function rotate(){
 clearTimeout(rotation);
 if(!hero||slides.length<2||document.hidden||!shade.hidden||checking||busy||document.activeElement!==play)return;
 rotation=setTimeout(()=>stepSlide(1),5000);
}
function stepSlide(d){
 slide=(slide+d+slides.length)%slides.length;
 title(item());
}
function featured(){
 if(section||!slides.length||detail)return false;
 hero=true;title(item());focus(play);return true
}
play.onfocus=rotate;play.onblur=()=>clearTimeout(rotation);
document.addEventListener('visibilitychange',rotate);
function choose(m){
 if(!m)return;
 if(m.section==='tv'){title(m);focus(play);return}
 if(!detail){returnPos=pos;catalogColumns=columns}
 detail=m;hero=false;columns=new Map();
 const tag=m.tag;
 visible=rows.filter(x=>x!==m&&tag&&x.tag===tag);
 if(!visible.length)visible=rows.filter(x=>x!==m);
 pos=0;
 if(visible.length)showPage(false);
 else{wall.replaceChildren();$('group').textContent=$('counter').textContent='';title(m)}
 focus(play)
}
function leaveDetail(){
 if(!detail)return;
 detail=null;apply(false,returnPos);columns=catalogColumns;
}
function focus(el){if(el)el.focus({preventScroll:true})}
function time(){$('clock').textContent=new Date().toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit',hour12:false})}
time();setInterval(time,30000);
function setUser(u){session=u;$('account').textContent=u?(u.name||u.username||'Mi cuenta'):'Invitado'}
const toHex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
async function proof(password,salt){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 const bytes=Uint8Array.from(salt.match(/../g),x=>parseInt(x,16));
 return toHex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes,iterations:600000},key,256)));
}
async function api(action,data={},controller=new AbortController()){
 const limit=setTimeout(()=>controller.abort(),18000);
 let r;try{r=await fetch('/api/accounts',{signal:controller.signal,method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({action,...data})})}catch{throw Error('Revisá la conexión y volvé a intentar.')}finally{clearTimeout(limit)}
 let j;try{j=await r.json()}catch{throw Error('El servicio no respondió correctamente. Volvé a intentar.')}if(!r.ok||!j.ok)throw Error(j.error||'No se pudo completar el ingreso.');return j;
}
function data(key){
 if(cache[key])return cache[key];
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),20000);
 const task=fetch('/api/sala?v=12&seccion='+key,{signal:abort.signal}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(list=>{
  if(!list.length)throw Error();
  return list.map((m,i)=>{
   m.section=key;m.number=i+1;
   m.tag=key==='tv'?m.country:(m.genre||'').split(/[,;·|/]/)[0].trim();
   return m
  })
 }).catch(e=>{delete cache[key];throw e}).finally(()=>clearTimeout(timer));
 cache[key]=task;
 return task
}
function remember(){
 try{sessionStorage.setItem('sala-v6',JSON.stringify({...snapshot(),detailId:detail?.id,finder:fromResults?{term,restoreId,originView}:null}))}catch{}
}
const colors=['#354e76','#583c77','#843d59','#8d502d','#325483','#334264'];
function fallback(host,m){
 const mark=document.createElement('em');
 mark.textContent=m.title.split(/\s+/).slice(0,4).map(w=>w[0]).join('').toUpperCase();
 if(mark.textContent.length<2)mark.textContent=m.title.slice(0,4);
 host.style.backgroundImage='radial-gradient(ellipse at 80% 40%,'+colors[m.number%colors.length]+',#101620 80%)';
 host.prepend(mark);
}
rail.addEventListener('focusin',()=>document.body.classList.add('navOpen'));
rail.addEventListener('focusout',()=>document.body.classList.remove('navOpen'));
function title(m){
 if(!m)return;
 $('label').textContent=(sections.find(x=>x[0]===m.section)||[])[1];
 $('name').textContent=m.title;
 $('name').style.fontSize=m.title.length>56?'2.28vw':m.title.length>42?'2.65vw':'';
 $('name').title=m.title;
 $('meta').textContent=[m.year,m.genre,m.country].filter(Boolean).join('   ·   ');
 $('story').textContent=m.summary||'';
 const photo=$('photo');
 dots.replaceChildren();
 if(hero)slides.forEach((x,i)=>{const dot=document.createElement('i');if(i===slide)dot.className='on';dots.append(dot)});
 rotate();
 const id=m.section+':'+m.id;
 if(photo.dataset.id!==id){
  photo.dataset.id=id;
  if(!hero&&m.section==='tv')photo.replaceChildren();
  const token=++photoToken;
  const img=new Image();
  img.alt='';img.referrerPolicy='no-referrer';
  const missing=()=>{if(token===photoToken){photo.replaceChildren();fallback(photo,m)}};
  img.onerror=()=>{
   if(token!==photoToken)return;
   if(m.wide&&m.poster&&!img.className){img.className='portrait';img.src=m.poster}
   else missing()
  };
  img.onload=()=>{
   if(token!==photoToken)return;
   const prior=photo.lastElementChild;
   photo.style.backgroundImage='none';
   photo.replaceChildren(img);
   if(img.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    if(prior&&hero&&!img.className){photo.prepend(prior);setTimeout(()=>prior.remove(),1200)}
    img.animate([{opacity:0},{opacity:1}],{duration:hero?1200:220});
   }
  };
  if(!m.wide||m.section==='tv')img.className='portrait';
  if(m.wide||m.poster)img.src=(m.wide||m.poster).replace(/\/original\//,'/w1280/');
  else missing();
  const next=hero&&slides[(slide+1)%slides.length];
  if(next?.wide){const preload=new Image();preload.src=next.wide.replace(/\/original\//,'/w1280/')}
 }
 play.textContent=m.section==='tv'?'▶　Ver en vivo':'▶　Reproducir';
 play.hidden=false;
}
function showPage(move=true,direction=0){
 wall.motion?.cancel();
 if(direction&&wall.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  wall.motion=wall.animate([{transform:'translateY('+(direction*12)+'px)',opacity:.78},{transform:'translateY(0)',opacity:1}],{duration:170,easing:'cubic-bezier(.22,.72,.22,1)'});
 }
 wall.replaceChildren();
 const start=Math.floor(pos/5)*5;
 $('counter').textContent='';
 $('group').textContent=detail?(visible[0]?.tag===detail.tag&&detail.tag?'Títulos similares':'Más para ver'):(section?sections[section][1]:'Agregadas recientemente');
 if(!visible.length){
  ++photoToken;delete $('photo').dataset.id;dots.replaceChildren();$('photo').replaceChildren();$('photo').style.backgroundImage='none';$('name').textContent=failed?'No se pudo cargar la sección':'Sin resultados';
  $('story').textContent=failed?'Presioná OK para reintentar.':'Buscá otro título.';
  $('label').textContent=$('meta').textContent='';play.hidden=!failed;play.textContent='Reintentar';
  if(move)focus(failed?play:search);return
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
  const frame=document.createElement('div');
  frame.className='caption';frame.append(caption);button.append(frame);
  button.setAttribute('aria-label',caption.textContent);
  button.onfocus=()=>{
   hero=false;pos=start+i;if(!detail)title(m);
   const extra=caption.scrollHeight-frame.clientHeight;
   if(extra>1&&caption.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    button.scrollTitle=caption.animate([{transform:'translateY(0)',offset:0},{transform:'translateY(0)',offset:.2},{transform:'translateY(-'+extra+'px)',offset:.8},{transform:'translateY(-'+extra+'px)',offset:1}],
     {duration:Math.max(4600,extra*85),iterations:Infinity,direction:'alternate',easing:'linear'})
   }
  };
  button.onblur=()=>button.scrollTitle?.cancel();
  button.onclick=()=>{if(visible[start+i]!==m)return;pos=start+i;hero=false;choose(m)};
  wall.append(button)
 });
 title(item());if(move)focus(hero?play:wall.children[pos%5])
}
function apply(move=false,keep=0){
 columns=new Map();detail=null;visible=rows;

 pos=Math.min(keep,Math.max(0,visible.length-1));

 showPage(move)
}
async function load(n,saved){
 clearTimeout(rotation);hero=false;detail=null;slides=[];dots.replaceChildren();
 section=n;const token=++epoch;
 buttons.forEach((b,i)=>b.classList.toggle('current',i===n));
 failed=false;rows=visible=[];pos=0;play.hidden=true;

 ++photoToken;delete $('photo').dataset.id;$('photo').replaceChildren();
 wall.motion?.cancel();wall.replaceChildren();
 for(const id of ['name','label','story','meta','group','counter'])$(id).textContent='';
 wall.style.pointerEvents='none';
 const waiting=setTimeout(()=>{if(token===epoch)$('group').textContent='Cargando '+sections[n][1]+'…'},350);

 try{
  const key=current(),items=await data(n?key:'peliculas');
  if(token!==epoch)return;
  rows=n?items:items.slice().reverse();
  if(!n)carousel(saved);

  apply(!rail.contains(document.activeElement)&&finder.hidden,saved?saved.pos:0);
  if(wall.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
   wall.motion=wall.animate([{opacity:.65},{opacity:1}],{duration:150});
  columns=new Map(saved?.columns||[]);
  if(saved?.detailId&&finder.hidden)choose(rows.find(m=>m.id===saved.detailId))
 }catch{if(token===epoch){failed=true;showPage(finder.hidden&&!rail.contains(document.activeElement))}}
 finally{clearTimeout(waiting);if(token===epoch)wall.style.pointerEvents=''}
}
function destination(m){
 const id=encodeURIComponent(m.id);
 if(m.section==='tv')return '/canal/'+id;
 if(m.section==='peliculas')return '/pelicula/'+slug([m.title,m.year].filter(Boolean).join(' '))+'--'+id;
 if(m.section==='series')return '/serie.html?id='+id;
 return '/'+m.section+'.html?id='+id+'&continuar=1'
}
function proceed(){
 const m=item();if(!m)return;
 const url=new URL(destination(m),origin);
 url.searchParams.set('cmSala','1');
 remember();clearTimeout(rotation);location.assign(url.href)
}
function closeGate(){
 if(busy)return;
 closeKeys();shade.hidden=true;$('password').value='';$('msg').textContent='';focus(focusBefore||play)
}
async function watch(){
 if(failed){load(section);return}
 if(!item()||checking||busy||!shade.hidden)return;
 focusBefore=document.activeElement;
 clearTimeout(rotation);
 const chosen=item(),request=checking=new AbortController();
 play.textContent='Verificando…';
 let result;
 try{result=await api('me',{},request)}
 catch{
  if(checking!==request)return;
  checking=null;
  play.textContent='Reintentar verificación';
  focus(play);clearTimeout(rotation);
  return
 }
 if(checking!==request)return;
 checking=null;
 if(chosen!==item())return;
 setUser(result.user);title(chosen);
 if(session){proceed();return}
 $('chosen').textContent=chosen.title;
 $('submit').textContent='Ingresar y reproducir';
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
 const label=document.createElement('span');label.textContent=name;b.append(label);buttons.push(b);rail.append(b);
 if(key==='tv')b.onfocus=()=>{if(!cache.tv)data('tv').catch(()=>{})};
 b.onclick=()=>{
  fromResults=false;  if(n===section&&!failed){enterContent();return}
  if(rows.length)positions.set(section,snapshot());
  load(n,positions.get(n)).then(()=>{if(section===n&&document.activeElement===b)enterContent()})
 }
});
function enterContent(){focus(hero||detail||failed?play:wall.children[pos%5]||search)}
const finder=$('finder'),letters=$('letters'),covers=$('covers'),phrase=$('phrase');
const lens=document.createElement('button');
lens.setAttribute('aria-label','Búsqueda');
lens.innerHTML=search.querySelector('svg').outerHTML+'<span>Búsqueda</span>';
rail.prepend(lens);
const cleanText=x=>fmt(x).replace(/[^a-z0-9]+/g,' ').trim();
const indexes=new Map();
let term='',matches=[],cursor=0,keyPos=2,generation=0,pending=0,missed=false,delay;
let originView=null,fromResults=false,restoreId='';
const identity=m=>m.section+':'+m.id;
function matchScore(m,words,q){
 let missing;
 for(const word of words)if(!m.base.includes(word)){
  if(!m.people.length)return -1;
  (missing||(missing=[])).push(word)
 }
 if(missing&&!m.people.some(name=>missing.every(w=>name.includes(w))))return -1;
 return m.title===q?0:m.title.startsWith(q)?1:m.title.includes(q)?2:missing?3:4
}
function renderMatches(){
 const q=cleanText(term),words=q.split(' ');
 const last=covers.contains(document.activeElement)?matches[cursor]:null;
 const buckets=[[],[],[],[],[]];
 for(const [key] of sections.slice(1)){
  const entries=indexes.get(key)||[];
  if(!q){for(const entry of entries.slice(0,3))buckets[0].push(entry.card);continue}
  for(const entry of entries){
   const rank=matchScore(entry,words,q);
   if(rank>=0)buckets[rank].push(entry.card)
  }
 }
 matches=buckets.flat();
 const wanted=restoreId||(last&&identity(last));
 cursor=wanted?Math.max(0,matches.findIndex(m=>identity(m)===wanted)):0;
 $('resultTitle').textContent=matches.length?(q?'Resultados':'Explorar'):(pending?'Buscando…':missed?'No se pudo completar la búsqueda':'Sin resultados');
 const restore=restoreId&&!pending;
 if(restore)restoreId='';
 drawCovers(!!last||!!restore)
}
function drawCovers(move){
 covers.replaceChildren();
 const first=Math.floor(cursor/6)*6;
 matches.slice(first,first+6).forEach((m,i)=>{
  const b=document.createElement('button'),box=document.createElement('div'),label=document.createElement('span'),meta=document.createElement('small');
  const src=m.wide||m.poster;
  if(src){
   const img=new Image();img.alt='';img.referrerPolicy='no-referrer';
   img.onerror=()=>{img.remove();fallback(box,m)};
   img.src=src.replace(/\/(?:original|w1280)\//,'/w500/');box.append(img)
  }else fallback(box,m);
  label.textContent=m.title;
  meta.textContent=[sections.find(s=>s[0]===m.section)[1],m.year].filter(Boolean).join(' · ');
  b.append(box,label,meta);b.onfocus=()=>{cursor=first+i};
  b.onclick=()=>pick(m);covers.append(b)
 });
 if(move)focus(covers.children[cursor%6]||letters.children[keyPos])
}
function editPhrase(c){
 restoreId='';
 term=(c==='Borrar'?term.slice(0,-1):term+(c==='Espacio'?' ':c)).slice(0,72);
 phrase.textContent=term;phrase.scrollLeft=phrase.scrollWidth;
 clearTimeout(delay);delay=setTimeout(renderMatches,65)
}
for(const [i,c] of ['Borrar','Espacio',...'abcdefghijklmnñopqrstuvwxyz1234567890'].entries()){
 const b=document.createElement('button');b.textContent=c;
 if(i<2)b.className='cmd';
 b.onfocus=()=>{keyPos=i};b.onclick=()=>editPhrase(c);letters.append(b)
}
function hideFinder(){
 ++generation;clearTimeout(delay);finder.hidden=true;
 covers.replaceChildren();matches=[];cursor=0;
 // Only retain the active index and movies between searches.
 for(const key of indexes.keys())if(key!==current()&&key!=='peliculas')indexes.delete(key);
}
function openFinder(resume=false){
 if(!resume){
  originView={...snapshot(),detailId:detail?.id};
  term='';keyPos=2;restoreId=''
 }
 fromResults=false;
 clearTimeout(rotation);finder.hidden=false;phrase.textContent=term;
 focus(letters.children[keyPos]);
 const token=++generation;
 const todo=sections.slice(1).filter(([k])=>!indexes.has(k));
 pending=todo.length;missed=false;renderMatches();
 for(const [k,name] of todo){
  data(k).then(async list=>{
   const entries=[];
   for(let i=0;i<list.length;i++){
    if(i&&i%180===0)await new Promise(resolve=>setTimeout(resolve,0));
    if(token!==generation)return;
    const card=list[i];
    entries.push({
     card,title:cleanText(card.title),
     base:cleanText([card.title,card.genre,card.year,card.country,name,card.credits,k==='tv'?card.number:''].join(' ')),
     people:(card.cast||[]).map(cleanText)
    })
   }
   indexes.set(k,entries)
  }).catch(()=>{if(token===generation)missed=true}).finally(()=>{
   if(token===generation){pending--;clearTimeout(delay);delay=setTimeout(renderMatches,55)}
  })
 }
}
function pick(m){
 const results=indexes.get(m.section);
 hideFinder();fromResults=true;restoreId=identity(m);
 positions.set(originView.section,originView);
 section=sections.findIndex(s=>s[0]===m.section);
 ++epoch;hero=false;slides=[];failed=false;wall.style.pointerEvents='';
 buttons.forEach((b,i)=>b.classList.toggle('current',i===section));
 rows=results.map(x=>x.card);
 apply(false,rows.indexOf(m));choose(m)
}
function exitFinder(){
 hideFinder();
 const saved=originView;originView=null;restoreId='';
 if(saved&&(section!==saved.section||detail?.id!==saved.detailId||pos!==saved.pos||hero!==!!saved.heroId)){
  load(saved.section,saved)
 }else enterContent()
}
function finderKey(k){
 restoreId='';
 if(k==='ok'){if(letters.contains(document.activeElement)||covers.contains(document.activeElement))document.activeElement.click();return true}
 if(k==='rewind'){editPhrase('Borrar');return true}
 if(covers.contains(document.activeElement)){
  if(k==='left'&&cursor%3===0){focus(letters.children[keyPos]);return true}
  const n=cursor+({left:-1,right:1,up:-3,down:3}[k]||0);
  if(n>=0&&n<matches.length){
   const page=Math.floor(cursor/6);cursor=n;
   if(Math.floor(n/6)!==page)drawCovers(true);else focus(covers.children[n%6])
  }
 }else{
  let n=keyPos;
  const end=letters.children.length-1,col=n<2?n:(n-2)%7;
  if(k==='right'&&(n===1||col===6||n===end)){
   clearTimeout(delay);renderMatches();focus(covers.children[0]);return true
  }
  if(k==='left'&&col)n--;
  if(k==='right')n++;
  if(k==='up'&&n>=2)n=n<9?(col<3?0:1):n-7;
  if(k==='down')n=n<2?(n?6:2):Math.floor((n-2)/7)===Math.floor((end-2)/7)?n:Math.min(n+7,end);
  focus(letters.children[n])
 }
 return true
}
lens.onclick=search.onclick=()=>{if(finder.hidden)openFinder(fromResults);else focus(letters.children[keyPos])};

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
 if(busy)return;
 if(shade.hidden)return;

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
 if(checking){
  checking.abort();checking=null;
  if(item())title(item());
  return true
 }
 if(editing){closeKeys();return true}
 if(!shade.hidden){closeGate();return true}
 if(!finder.hidden){exitFinder();return true}
 if(fromResults){openFinder(true);return true}
 const a=document.activeElement;
 if(detail){leaveDetail();enterContent();return true}

 if(!rail.contains(a)){focus(buttons[section]);return true}
 if(section){focus(buttons[0]);buttons[0].click();return true}
 if(a!==buttons[0]){focus(buttons[0]);return true}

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
 if(checking)return true;
 if(!finder.hidden)return finderKey(k);
 if(a===lens){
  if(down)focus(buttons[0]);
  else if(right)enterContent();
  else if(k==='ok')lens.click();
  return true
 }

 if(k==='play'||k==='playPause'){if(a===search)search.click();else if(detail&&wall.contains(a))choose(visible[pos]);else watch();return true}
 if(a===search){if(k==='ok')search.click();else if(left)focus(buttons[section]);else if(down)focus(play.hidden?search:play);return true}
 if(a===play&&up){if(!repeat)focus(search);return true}
 if(a===play&&hero&&left){
  if(slide>0)stepSlide(-1);
  else if(!repeat)focus(buttons[section]);
  return true
 }
 if(a===play&&hero&&(right||k==='rewind')&&slides.length>1){stepSlide(right?1:-1);return true}
 if(a===play&&right&&!section&&!detail&&featured())return true;
 if(k==='menu'){focus(buttons[section]);return true}

 if(k==='rewind'&&wall.contains(a)&&pos>0){moveTo(pos-1);return true}
 if(k==='ok'){if(a===document.body)focus(buttons[section]);else a.click();return true}
 if(rail.contains(a)){
  const i=buttons.indexOf(a);
  if(up&&i===0){if(!repeat)focus(lens);return true}
  if(up||down)focus(buttons[Math.max(0,Math.min(buttons.length-1,i+(down?1:-1)))]);
  if(right)enterContent()

 }else if(a===play){
  if(left&&!repeat)focus(buttons[section]);
  else if(down)focus(wall.children[pos%5]||play)
 }else if(wall.contains(a)){
  if(up||down)moveRow(down?1:-1,repeat);
  else if(left&&pos>0)moveTo(pos-1);
  else if(left&&!repeat)focus(buttons[section]);
  else if(right&&pos+1<visible.length)moveTo(pos+1)
 }else enterContent();

 return true
};
document.addEventListener('keydown',e=>{
 if(!finder.hidden&&(e.key==='Backspace'||e.key.length===1&&!e.ctrlKey&&!e.metaKey)){e.preventDefault();editPhrase(e.key==='Backspace'?'Borrar':e.key);return}
 if(editing&&e.key.length===1&&!e.ctrlKey&&!e.metaKey){e.preventDefault();typeKey(e.key);return}
 if(editing&&e.key==='Backspace'){e.preventDefault();typeKey('Borrar');return}
 if(e.key==='Escape'){e.preventDefault();back();return}
 const k=({ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',Enter:'ok'})[e.key];
 if(k){
  
  e.preventDefault();window.cmAndroidTVKey(k,'down',e.repeat)
 }
});
let saved;
try{saved=JSON.parse(sessionStorage.getItem('sala-v6'));sessionStorage.removeItem('sala-v6')}catch{}
if(!saved||!sections[saved.section])saved=null;
if(saved?.finder&&sections[saved.finder.originView?.section]){({term,restoreId,originView}=saved.finder);fromResults=true}
if(Array.isArray(saved?.homeOrder))homeOrder=saved.homeOrder.slice(0,8);
load(saved?saved.section:0,saved);setUser(null);
api('me').then(r=>{if(shade.hidden&&!busy)setUser(r.user)}).catch(()=>{});
window.addEventListener('pageshow',e=>{if(e.persisted){busy=false;closeGate();focus(hero||detail?play:wall.children[pos%5]);rotate();api('me').then(r=>setUser(r.user)).catch(()=>{})}});
})();

'use strict';
(()=>{
const labels={home:'Resumen',movies:'Películas',series:'Series',infantil:'Infantil',documentales:'Documentales',musica:'Música',tv:'TV en vivo',juegos:'Juegos',descargas:'Descargas',biblioteca:'Biblioteca',categorias:'Categorías',art:'Portadas',actors:'Actores',access:'Cuentas y accesos',community:'Comunidad',settings:'Configuración'};
const ws=$('workspace'),bar=ws.querySelector('.admin-workspace-nav'),menu=$('adminView'),community=$('studioCommunity');
const elem=(tag,txt,cls)=>{const n=node(tag,txt);if(cls)n.className=cls;return n};
function button(label,fn,cls){
 const b=elem('button',label,cls);b.type='button';
 b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn()}catch(e){notify(e.message)}finally{b.disabled=false}};
 return b;
}
const area=elem('div',null,'studio-area'),main=elem('div'),head=elem('div',null,'studio-head'),title=elem('h1'),notice=elem('p',null,'studio-notice');
notice.setAttribute('role','status');
const mobile=button('☰ Menú',()=>{bar.classList.toggle('expanded');mobile.setAttribute('aria-expanded',String(bar.classList.contains('expanded')))},'studio-toggle');
head.append(mobile,title);area.append(head,notice,main,$('movieAdmin'),$('actorAdmin'),$('accessAdmin'));
if(community){community.id='studioCommunity';area.append(community)}
ws.prepend(bar);ws.append(area);menu.replaceChildren();
const notify=s=>{notice.textContent=s;notice.hidden=!s};
const preset=STANDARD.slice();
function setCategories(names){
 categories=genreList(names.join(','));
 STANDARD.splice(0,STANDARD.length,...genreList([...preset,...categories].join(',')));
}
const call=(section,op='list',data={})=>api('studio',{section,op,...data});
const dialog=elem('dialog',null,'studio-dialog'),sheet=elem('form'),msg=elem('p',null,'studio-notice');
msg.setAttribute('role','status');dialog.append(sheet);ws.append(dialog);
let current='',generation=0,categories=[],catalogReady=false,loading=null,sessionId=0;
function loadFilms(){
 if(loading)return loading;
 const owner=sessionId;
 loading=api('list',{clientEdits:true}).then(async data=>{
  if(owner!==sessionId||ws.hidden)return;
  if(!Array.isArray(data.movies))throw Error('No se recibieron las fichas.');
  await refresh(data);
  if(owner===sessionId)catalogReady=true;
 }).finally(()=>{if(owner===sessionId)loading=null});
 return loading;
}
const heading=(t,...buttons)=>{const row=elem('div',null,'studio-tools');row.append(elem('h2',t),...buttons);return row};
for(const [id,label] of Object.entries(labels)){
 const b=button(label,()=>go(id));b.dataset.view=id;menu.append(b);
}
bar.prepend(elem('strong','Administración','studio-brand'));
bar.insertBefore($('distributor'),$('logout'));
function hideLegacy(){
 $('movieAdmin').hidden=true;$('accessAdmin').hidden=true;$('actorAdmin').hidden=true;
}
async function go(id,withSummary=false){
 if(ws.hidden||!key||distributorMode&&id!=='access')return;
 const ticket=++generation;current=id;bar.classList.remove('expanded');mobile.setAttribute('aria-expanded','false');
 if(dialog.open)dialog.close();stop();main.replaceChildren();title.textContent=labels[id];notify('');
 if(id!=='access')window.cmAccess?.close();
 ws.classList.toggle('community-view',id==='community');ws.classList.remove('access-open');
 hideLegacy();

 for(const b of menu.children)b.setAttribute('aria-pressed',String(id===b.dataset.view));
 window.scrollTo({top:0});
 if(!catalogReady&&id==='home'&&!withSummary){
  const quick=elem('section',null,'panel');
  quick.append(heading('Accesos rápidos'),
   button('Agregar película',async()=>{await go('movies');if(current==='movies'&&catalogReady)$('link').focus()},'primary'),
   button('Administrar series',()=>go('series')),button('Gestionar usuarios',()=>go('access')));
  const summary=elem('section',null,'panel');
  summary.append(heading('Catálogo de películas'),button('Ver cifras y últimas películas',()=>go('home',true)));
  main.append(quick,summary);return;
 }
 if(!catalogReady&&['home','movies','actors','art'].includes(id)){
  notify('Cargando fichas de películas… Podés usar el menú.');
  try{await loadFilms()}catch(e){
   if(ticket===generation&&!ws.hidden){
    notify('No se pudieron cargar las fichas. '+e.message);
    main.append(button('Reintentar',()=>go(id,withSummary)),button('Gestionar usuarios',()=>go('access')));
   }
   return;
  }
  if(ticket!==generation||ws.hidden)return;
  notify('');
 }
 if(['actors','access','movies'].includes(id))setAdminView(id);
 if(id==='home'){
  const cards=elem('div',null,'studio-stats');
  for(const [name,count,to,tab] of [['Publicadas',movies.filter(m=>m.published===true).length,'movies','published'],['Borradores',movies.filter(m=>m.published!==true).length,'movies','draft'],['Pendientes',availablePending.length,'movies','pending'],['Sin portada',movies.filter(m=>!m.poster).length,'art']]){
   const b=button('',async()=>{await go(to);if(tab)setTab(tab)});b.append(elem('strong',count.toLocaleString('es-AR')),elem('span',name));cards.append(b);
  }
  const quick=elem('section',null,'panel');
  quick.append(heading('Accesos rápidos'),button('Agregar película',()=>{go('movies');$('link').focus()},'primary'),button('Administrar series',()=>go('series')),button('Gestionar usuarios',()=>go('access')));
  main.append(elem('p','Catálogo de películas','studio-kicker'),cards,quick);
  const recent=elem('section',null,'panel');recent.append(heading('Películas publicadas',button('Ver todas',()=>{go('movies');setTab('published')})));
  for(const m of movies.filter(m=>m.published===true).slice(0,5))recent.append(rowFor(m,()=>openFilm(m)));
  main.append(recent);return;
 }
 if(id==='movies'){
  main.append(heading('Fichas',button('+ Cargar a mano',()=>show({})),button('Reparto y fondos',()=>go('art'))));
 }
 if(id==='settings'){
  const pane=elem('section',null,'panel');pane.append(heading('Administración'),button('Clave de distribuidor',()=>$('distributor').click()),button('Categorías',()=>go('categorias')),button('Limpieza de cuentas',()=>go('access')));
  pane.append(elem('p','La limpieza, los dispositivos y las renovaciones se administran en Cuentas y accesos. La programación se configura en cada película.'));main.append(pane);return;
 }
 if(['access','actors','movies','community'].includes(id))return;
 if(id==='art'){gallery();return}
 notify('Cargando '+labels[id].toLowerCase()+'…');
 try{
  const data=await call(id);
  if(ticket!==generation||ws.hidden)return;
  notify('');listing(id,data);
 }catch(e){if(ticket===generation)notify(e.message)}
}
function openFilm(m){go('movies');show(m)}
function rowFor(m,edit,extra){
 const box=elem('div',null,'studio-row');
 const art=m.poster||m.logo||(m.image&&/^[\w-]{11}$/.test(m.image)?'https://i.ytimg.com/vi/'+m.image+'/hqdefault.jpg':'');
 const img=elem('img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>{img.onerror=null;img.src='/mate-transparent-icon.webp'};img.src=art||'/mate-transparent-icon.webp';
 const summary=elem('div');summary.append(elem('strong',m.title||m.name),elem('small',[m.year,m.genre||m.category,m.country,m.system,m.count?m.count+' ep.':'',m.pendingDraft?'Borrador':''].filter(Boolean).join(' · ')));
 const actions=elem('div');actions.append(button('Editar',edit));if(extra)actions.append(extra);box.append(img,summary,actions);return box;
}
function filterList(panel,rows,render,initial=''){
 const q=elem('input'),t=elem('select'),list=elem('div'),pager=elem('div',null,'studio-tools'),tools=elem('div',null,'studio-tools');
 q.type='search';q.placeholder='Buscar por título, género o autor';q.setAttribute('aria-label',q.placeholder);
 t.setAttribute('aria-label','Filtrar catálogo');
 for(const [id,label] of [['','Todo'],['missing','Sin portada'],['draft','Borradores'],['edit','Con cambios']])t.add(new Option(label,id));
 t.value=initial;tools.append(q,t);panel.append(tools,list,pager);
 let page=0;
 function draw(){
  const term=fold(q.value);
  const hits=rows.filter(m=>(!t.value||t.value==='missing'&&!m.poster&&!m.logo&&!m.image||t.value==='draft'&&m.pendingDraft||t.value==='edit'&&m.edited)&&(!term||fold([m.title,m.name,m.genre,m.category,m.country,m.publisher,m.director,m.year].join(' ')).includes(term)));
  const n=Math.max(1,Math.ceil(hits.length/20));page=Math.min(n-1,page);list.replaceChildren();
  for(const m of hits.slice(page*20,page*20+20))list.append(render(m));
  const prev=button('Anterior',()=>{page--;draw()}),next=button('Siguiente',()=>{page++;draw()});
  prev.disabled=!page;next.disabled=page>=n-1;
  pager.replaceChildren(elem('span',hits.length+' fichas · '+(page+1)+' / '+n),prev,next);
 }
 t.onchange=q.oninput=()=>{page=0;draw()};draw();
}
function gallery(){
 const panel=elem('section',null,'panel');
 panel.append(heading('Portadas y reparto'),elem('p','Editá la carátula en la ficha de la película. Usá «Fondo y reparto» para completar el arte horizontal y los actores. Para otras secciones, elegí su catálogo en el menú.'));
 filterList(panel,movies,m=>rowFor(m,()=>openFilm(m),m.id&&m.published?button('Fondo y reparto',async()=>{
  const data=await call('peliculas');if(current==='art')editor('peliculas',data,m);
 }):null),'');main.append(panel);
}
function listing(k,data){
 const panel=elem('section',null,'panel'),map=new Map(data.edits.map(r=>[r.id,r]));
 const rows=data.baseRows.map(m=>{
  const id=String(m.slug||m.id),r=map.get(id);map.delete(id);
  return {...m,...r?.live,...r?.draft,_key:id,edited:!!r,pendingDraft:!!r?.draft};
 });
 for(const r of map.values())rows.unshift({...r.live,...r.draft,_key:r.id,edited:true,pendingDraft:!!r.draft});
 if(k==='categorias')setCategories(rows.filter(r=>!r.pendingDraft).map(r=>r.title));
 const buttons=[button('Actualizar',()=>go(k))];
 if(k!=='juegos'&&(k!=='descargas'||!rows.length))buttons.unshift(button('+ Agregar',()=>editor(k,data,{}),'primary'));
 panel.append(heading(labels[k],...buttons));
 if(k==='categorias')panel.append(elem('p','Estas categorías se ofrecen al editar una ficha. Cambiar el nombre de una opción conserva las etiquetas de las fichas ya publicadas.'));
 if(k==='descargas')panel.append(elem('p','Enlace del botón de Android en Más juegos. Al restaurar se usa la descarga original.'));
 if(k==='juegos')panel.append(elem('p','Los juegos provienen del inventario de ROM. Acá podés editar su título, categoría y portada.'));
 if(k==='biblioteca')panel.append(elem('p','Las nuevas lecturas requieren un PDF con acceso directo desde el navegador.'));
 filterList(panel,rows,m=>rowFor(m,()=>editor(k,data,m),m.edited?button('Restaurar',async()=>{
  if(!confirm('¿Quitar los cambios de esta ficha? Si la creaste acá dejará de publicarse.'))return;
  await call(k,'restore',{id:m._key,revision:data.revision});await go(k);
 }):null));main.append(panel);
}
function field(parent,label,value='',kind='text'){
 const l=elem('label',label),el=elem(Array.isArray(kind)?'select':kind==='textarea'?'textarea':'input');
 if(Array.isArray(kind)){for(const [id,text] of kind)el.add(new Option(text,id))}
 else if(kind!=='textarea')el.type=kind;
 el.value=value??'';l.append(el);parent.append(l);return el;
}
async function upload(k,file){
 if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>15*1024*1024)throw Error('Elegí un JPG, PNG o WebP de hasta 15 MB.');
 const image=await createImageBitmap(file),cv=elem('canvas'),factor=Math.min(1,1600/Math.max(image.width,image.height));
 cv.width=Math.max(1,Math.round(image.width*factor));cv.height=Math.max(1,Math.round(image.height*factor));
 cv.getContext('2d').drawImage(image,0,0,cv.width,cv.height);image.close();
 for(const quality of [.86,.72,.56,.40]){
  const image=cv.toDataURL('image/jpeg',quality);
  if(image.length<1190000)return (await call(k,'image',{image})).url;
 }
 throw Error('La imagen es demasiado grande.');
}
function mediaId(value,provider){
 const raw=value.trim();if(!raw.includes('/'))return raw;
 const u=new URL(raw);
 if(provider==='drive')return u.searchParams.get('id')||u.pathname.split('/d/')[1]?.split('/')[0]||'';
 if(provider==='okru')return u.pathname.split('/').filter(Boolean).pop();
 return u.searchParams.get('v')||u.pathname.split('/').filter(Boolean).pop();
}
function editor(k,data,m){
 sheet.replaceChildren();msg.textContent='';
 const formBox=elem('div',null,'studio-fields'),actions=elem('div',null,'studio-tools');
 const cancel=button('Cerrar',()=>dialog.close());
 sheet.append(heading(m.title||m.name||labels[k],cancel),formBox,msg,actions);
 const values=[],videoSections=['series','infantil','documentales','musica'],id=m._key||m.id;
 function input(key,label,def=m[key],type='text'){
  const f=field(formBox,label,def,type);
  values.push(row=>{row[key]=f.value.trim()});return f;
 }
 if(k!=='peliculas')input('title',k==='categorias'?'Nombre de la categoría':'Título',m.title||m.name).required=true;
 if(k==='descargas')input('url','Enlace al APK',m.url||'/descargas/RetrogamesPremium.apk');
 if(k==='peliculas'){
  const before=(Array.isArray(m.cast)?m.cast:[]).map(x=>x?.name||x).join(', ');
  const cast=field(formBox,'Reparto, separado por comas',before,'textarea');
  values.push(row=>{if(before!==cast.value)row.cast=cast.value});
 }
 if(!['categorias','descargas','peliculas'].includes(k)){
  if(k==='biblioteca'){
   if(!id||m.createdByPanel){input('genre','Tipo',m.genre||'Libros',[['Libros','Libro'],['Cómics','Cómic'],['Mangas','Manga']]);input('publisher','Autor o colección');input('bookURL','Enlace directo al PDF',''+(m.bookURL||''),'url')}
  }else{
   const genre=input('genre','Categorías separadas por comas',m.manualGenre||m.genre||m.category||'');
   if(categories.length){
    const select=field(formBox,'Agregar una categoría','',[['','Elegir…'],...categories.map(x=>[x,x])]);
    select.onchange=()=>{genre.value=genreList(genre.value+', '+select.value).join(', ');select.value=''};
   }
  }
 }
 if(k==='tv'||videoSections.includes(k))input('country','País');
 if(k==='tv'){
  const v=field(formBox,'Señal de YouTube · enlace o ID',m.video||'');
  values.push(r=>{if(v.value.trim()&&v.value!==m.video)r.video=mediaId(v.value,'youtube')});
 }
 if(videoSections.includes(k)){
  input('publisher','Canal o productora');input('year','Año');input('director','Dirección');input('synopsis','Sinopsis',m.synopsis,'textarea');
  if(k==='series'){
   const season=field(formBox,'Temporada (opcional)',m.title?.match(/Temporada (\d+)$/i)?.[1]||'','number');season.min=1;season.max=99;
   values.push(r=>{if(season.value)r.title=r.title.replace(/\s*Temporada \d+$/i,'')+' Temporada '+season.value});
  }
  const options=[['youtube','YouTube'],['playlist','Lista de YouTube']];
  if(k==='series')options.push(['okru','OK.ru'],['drive','Drive · solo web y móvil']);
  if(id)options.unshift(['keep','Conservar reproducción actual']);
  const provider=field(formBox,'Fuente',id?'keep':'youtube',options);
  const existing=(Array.isArray(m.episodes)?m.episodes:[]).filter(e=>e.id).map(e=>[e.id,e.title||'',e.minutes||0].join(' | ')).join('\n');
  const eps=field(formBox,'Un episodio por línea · enlace o ID | título | minutos',existing||m.video||'','textarea');
  const add=button('+ Agregar episodio',()=>{
   const number=eps.value.split('\n').filter(Boolean).length+1;
   const item=elem('div',null,'studio-tools');
   const url=field(item,'Enlace o ID',''),name=field(item,'Título','Episodio '+number),duration=field(item,'Minutos','0','number');
   item.append(button('Añadir a la lista',()=>{
    if(!url.value.trim())return url.focus();
    eps.value=[eps.value.trim(),[url.value.trim(),name.value.replaceAll('|',' '),duration.value].join(' | ')].filter(Boolean).join('\n');
    item.remove();eps.scrollTop=eps.scrollHeight;
   }),button('Cancelar',()=>item.remove()));
   eps.parentElement.after(item);url.focus();
  });
  eps.parentElement.append(add);
  eps.rows=6;eps.placeholder='Pegá el enlace de un video o varios episodios en orden.';
  const playlist=field(formBox,'Enlace o ID de la lista',m.playlist),count=field(formBox,'Cantidad de episodios',m.count||1,'number');
  provider.onchange=()=>{eps.parentElement.hidden=['keep','playlist'].includes(provider.value);playlist.parentElement.hidden=count.parentElement.hidden=provider.value!=='playlist'};provider.onchange();
  values.push(r=>{
   if(provider.value==='keep')return;
   if(provider.value==='playlist'){r.playlist=playlist.value.includes('/')?new URL(playlist.value).searchParams.get('list'):playlist.value.trim();r.count=Number(count.value);if(!r.playlist)throw Error('Falta la lista.');return}
   if(!eps.value.trim()){if(id)throw Error('Agregá episodios o conservá la reproducción actual.');return}
   r.provider=provider.value;
   r.episodes=eps.value.split(/\r?\n/).filter(s=>s.trim()).map(line=>{
    const [url,title='',minutes='0']=line.split('|');
    return {id:mediaId(url,r.provider),title:title.trim(),minutes:Number(minutes)};
   });
  });
 }
 let uploading=0;
 function artwork(key,label,initial){
  const box=elem('div',null,'studio-art'),url=field(box,label+' · URL',initial||''),file=field(box,'Subir imagen','','file'),img=elem('img');file.accept='image/jpeg,image/png,image/webp';
  function preview(){img.hidden=!url.value;if(url.value&&/^(https:\/\/|\/(?!\/))/.test(url.value))img.src=url.value}
  img.alt='';img.referrerPolicy='no-referrer';box.append(img);formBox.append(box);url.oninput=preview;preview();
  file.onchange=async()=>{if(!file.files.length)return;uploading++;msg.textContent='Optimizando imagen…';try{url.value=await upload(k,file.files[0]);preview();msg.textContent='Imagen preparada. Guardá la ficha.'}catch(e){msg.textContent=e.message}finally{uploading--}};
  values.push(r=>{if(url.value.trim()!==(initial||''))r[key]=url.value.trim()});
 }
 if(!['categorias','descargas','peliculas'].includes(k))artwork('poster',k==='tv'?'Logo':'Portada',m.poster||m.logo);
 if(k==='peliculas'||videoSections.includes(k))artwork('backdrop','Fondo horizontal',m.backdrop);
 async function persist(publish){
  if(!sheet.reportValidity())return;
  if(uploading){msg.textContent='Esperá a que termine la carga.';return}
  sheet.inert=true;msg.textContent='Guardando…';
  try{
   const fields={};values.forEach(fn=>fn(fields));
   await call(k,'save',{id,revision:data.revision,fields,publish});
   dialog.close();
   if(k==='peliculas'){await refresh();await go('art')}else await go(k);
   notify(publish?'Cambios publicados. El catálogo puede tardar unos minutos en actualizarse.':'Borrador guardado.');
  }catch(e){msg.textContent=e.message}finally{sheet.inert=false}
 }
 sheet.onsubmit=e=>e.preventDefault();
 if(videoSections.includes(k)||k==='tv')actions.append(button('Guardar borrador',()=>persist(false)));
 actions.append(button('Guardar y publicar',()=>persist(true),'primary'));
 dialog.showModal();dialog.scrollTop=0;
}
new MutationObserver(()=>{
 if(ws.hidden){sessionId++;catalogReady=false;loading=null;generation++;current='';main.replaceChildren();dialog.close();sheet.replaceChildren();setCategories([]);return}
 ws.classList.toggle('studio-owner',!distributorMode);
 if(distributorMode)return;
 go('home');
 call('categorias').then(data=>{if(!ws.hidden)setCategories(data.edits.filter(r=>r.live).map(r=>r.live.title))}).catch(()=>{});
}).observe(ws,{attributes:true,attributeFilter:['hidden']});
})();

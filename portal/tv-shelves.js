// TV presentation only. Each shelf holds references to admitted cards.
'use strict';
(()=>{
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const norm=s=>normalize(s).replace(/[^a-z0-9]+/g,' ').trim();
function genreKey(value){return normalize(value).trim().replace(/\s+/g,' ')}
function genreLabel(value){const label=String(value||'').trim().replace(/\s+/g,' ');return label?label[0].toLocaleUpperCase('es')+label.slice(1):'Sin género'}
const MOVIE_GENRE_ALIASES=Object.freeze({"accion":"Acción","action":"Acción","aventura":"Aventuras","aventuras":"Aventuras","adventure":"Aventuras","animacion":"Animación","animation":"Animación","comedia":"Comedia","comedy":"Comedia","crimen":"Crimen","crime":"Crimen","policial":"Crimen","policiales":"Crimen","policiaco":"Crimen","policiaca":"Crimen","criminal":"Crimen","drama":"Drama","documental":"Documentales","documentales":"Documentales","documentary":"Documentales","familia":"Familiar","familiar":"Familiar","family":"Familiar","fantasia":"Fantasía","fantasy":"Fantasía","historia":"Historia","historico":"Historia","history":"Historia","terror":"Terror","horror":"Terror","musica":"Música","music":"Música","misterio":"Misterio","mystery":"Misterio","romance":"Romance","romantica":"Romance","romantico":"Romance","ciencia ficcion":"Ciencia ficción","science fiction":"Ciencia ficción","sci-fi":"Ciencia ficción","suspenso":"Suspenso","suspense":"Suspenso","thriller":"Suspenso","belico":"Bélico","belica":"Bélico","guerra":"Bélico","war":"Bélico","western":"Western","oeste":"Western","cine del oeste":"Western","cine negro":"Cine negro","film noir":"Cine negro","noir":"Cine negro","pelicula de tv":"Película de TV","tv movie":"Película de TV"});
const EXTRA_GENRE_ALIASES=Object.freeze({'anime':'Anime','japanese animation':'Anime','animacion japonesa':'Anime','cine mexicano':'Cine mexicano','mexican cinema':'Cine mexicano','peliculas familiares':'Familiar','infantil y familiar':'Familiar','biografico':'Biográfico','artes marciales':'Artes marciales','martial arts':'Artes marciales','docudrama':'Docudrama','cine policiaco':'Crimen','cine policial':'Crimen','police':'Crimen','policial criminal':'Crimen','thriller policiaco':'Crimen','thriller psicologico':'Suspenso','suspenso psicologico':'Suspenso','cine de terror':'Terror','ciencia-ficcion':'Ciencia ficción','sci fi':'Ciencia ficción','clasico':'Cine clásico','clasicos':'Cine clásico','classic':'Cine clásico','musicales':'Musical','musical':'Musical','cine musical':'Musical','concierto':'Música','conciertos':'Música','recital':'Música','recitales':'Música','conciertos y recitales':'Música','argentine cinema':'Cine argentino','cine nacional argentino':'Cine argentino','historica':'Historia','biografia':'Biográfico'});
const movieGenresCache=new WeakMap();
function movieGenres(m){
 const cached=movieGenresCache.get(m);if(cached)return cached;
 const seen=new Set(),values=[m.genre,m.genres].flat(2).filter(Boolean).flatMap(s=>String(typeof s==='object'?s.name||'':s).split(/[,;|·/]+/)).map(s=>s.trim()).filter(Boolean);
 if(/\b(navidad|naviden[oa]s?|christmas|scrooge|papa noel|santa claus|nochebuena|noel|weihnachten)\b/.test(normalize([m.title,m.original||m.aliases?.[0],...values].filter(Boolean).join(' ')))||/^(holly star|my santa|the three dogateers)$/i.test(String(m.original||m.title||'')))values.push('Navidad');
 const year=String(m.year??'').trim();
 if(/^\d{4}$/.test(year)&&Number(year)>=1888&&Number(year)<=1999)values.push('Cine clásico');
 const countries=[m.country,m.countries,m.productionCountry,m.production_countries].flat(2).filter(Boolean).map(x=>typeof x==='object'?[x.name,x.iso_3166_1].filter(Boolean).join(' '):String(x));
 if(countries.some(x=>/(^|[^a-z])(argentina|argentine|argentin[oa]|ar)([^a-z]|$)/.test(normalize(x))))values.push('Cine argentino');
 if(countries.some(x=>/(^|[^a-z])(mexico|mexican[oa]?|mx)([^a-z]|$)/.test(normalize(x))))values.push('Cine mexicano');
 const animation=values.some(x=>['animacion','animation','anime','animacion japonesa','japanese animation'].includes(genreKey(x)));
 if(animation&&countries.some(x=>/(^|[^a-z])(japon|japan|jp)([^a-z]|$)/.test(normalize(x))))values.push('Anime');
 if(values.some(x=>['anime','animacion japonesa','japanese animation'].includes(genreKey(x))))values.push('Animación');
 if(/^\d{4}$/.test(year)&&Number(year)>=1930&&Number(year)<=1999)values.push('Cine de los años '+String(Math.floor(Number(year)/10)*10).slice(-2));
 const result=values.map(s=>MOVIE_GENRE_ALIASES[genreKey(s)]||EXTRA_GENRE_ALIASES[genreKey(s)]||s).filter(s=>{const key=genreKey(s);if(!key||seen.has(key))return false;seen.add(key);return true});
 movieGenresCache.set(m,result);return result;
}
function genreGroups(list){const groups=new Map();for(const m of list){const values=movieGenres(m);for(const value of values.length?values:['']){const key=genreKey(value)||'__sin_genero';if(!groups.has(key))groups.set(key,{key,label:genreLabel(value),movies:[]});groups.get(key).movies.push(m)}}return [...groups.values()].sort((a,b)=>a.key==='__sin_genero'?1:b.key==='__sin_genero'?-1:a.label.localeCompare(b.label,'es'))}
const decadeGenre=key=>/^cine de los anos [3-9]0$/.test(key);
const collectionGenre=key=>decadeGenre(key)||['cine clasico','cine argentino','cine mexicano','cine mudo'].includes(key);
const formatGenre=key=>['anime','animacion','documentales','musica','pelicula de tv','docudrama'].includes(key);
const networkOrder=['Nickelodeon','Cartoon Network','Fox Kids','Hanna-Barbera','Disney','Warner Channel','Marvel','Otros'];
function networkGroups(list){
 const groups=new Map();
 for(const card of list){
  const label=card.network||card.genre?.split(' · ')[0]||'Más títulos';
  if(!groups.has(label))groups.set(label,[]);
  groups.get(label).push(card)
 }
 const order=name=>networkOrder.includes(name)?networkOrder.indexOf(name): -1;
 return [...groups].sort(([a,x],[b,y])=>order(a)-order(b)||y.length-x.length||a.localeCompare(b,'es'))
}
function seriesGroups(list){
  const definitions=[
   ['argentinas','Series argentinas',s=>s.country==='Argentina'],
   ['internacionales','Series internacionales',s=>Boolean(s.country)&&s.country!=='Argentina'],
   ['drama','Drama',s=>/\bdrama\b|dramatic/.test(norm(s.genre))],
   ['comedia','Comedia',s=>/comedia|humor|sitcom/.test(norm(s.genre))],
   ['policial','Policial',s=>/\bpolicial\b/.test(norm(s.genre))],
   ['suspenso','Suspenso y misterio',s=>/suspenso|misterio/.test(norm(s.genre))],
   ['telenovela','Telenovelas',s=>/\btelenovela\b/.test(norm(s.genre))],
   ['juvenil','Juveniles y familiares',s=>/juvenil|familiar/.test(norm(s.genre))],
   ['aventuras','Acción y aventuras',s=>/accion|aventuras/.test(norm(s.genre))],
   ['historia','Históricas y de época',s=>/historic|epoca/.test(norm(s.genre))],
   ['fantastico','Fantasía',s=>/fantastic|fantasia/.test(norm(s.genre))],
   ['unitarios','Miniseries y unitarios',s=>/miniserie|unitario/.test(norm(s.genre))]
  ];
  const result=definitions.map(([key,title,test])=>({key,title,items:list.filter(test)})).filter(g=>g.items.length);
 const classified=new Set(result.filter(g=>!['argentinas','internacionales'].includes(g.key)).flatMap(g=>g.items));
 const extras=(window.CMDiscover?.groups(list)||[]).filter(g=>['Marvel','DC','Anime','Doramas y cine coreano','Superhéroes'].includes(g.label));
 const anime=extras.find(g=>g.label==='Anime');
 return [['Anime',anime?.items],...result.map(g=>[g.title,g.items]),...extras.filter(g=>g!==anime).map(g=>[g.label,g.items]),
  ['Más series y programas',list.filter(m=>!classified.has(m)&&!m.collectionAnime)]]
}
function cinema(list,home,initial,folder){
 const groups=window.CMDiscover?.groups(list)||[];
 const curated=new Map(groups.map(g=>[g.label,g.items]));
 const genres=genreGroups(list);
 const result=[],used=new Set();
 function add(label,items=curated.get(label)){
  if(!items?.length||used.has(label))return;
  used.add(label);result.push([label,items])
 }
 if(home){
  for(const [label,first] of initial){
   const chosen=new Set(first);
   add(label,first.concat((curated.get(label)||[]).filter(m=>!chosen.has(m))))
  }
  for(const label of ['Grandes éxitos de taquilla','Clásicos que hicieron historia','Lo mejor de CineMATE','Las mejor valoradas'])add(label);
  add('Agregadas recientemente',list.slice().sort((a,b)=>(b.added||'').localeCompare(a.added||'')||b.number-a.number));
  add('Explorar colecciones',groups.map(g=>folder(g.label,g.items)));
  for(const label of ['Películas imprescindibles','Marvel','DC','Anime','Doramas y cine coreano','Para disfrutar en familia','Terror y suspenso','Joyas ocultas','Grandes clásicos'])add(label);
  add('Especiales navideños',genres.find(g=>g.key==='navidad')?.movies.filter(m=>!movieGenres(m).some(t=>/\b(terror|horror|slasher)\b/i.test(t))));
  for(const g of genres)if(!decadeGenre(g.key)&&!['cine clasico','navidad'].includes(g.key)&&g.movies.length>=10)add(g.label,g.movies);
 }else{
  for(const g of groups)if(!/^Años (80|90)$/.test(g.label))add(g.label);
  const section=g=>g.key==='__sin_genero'?4:decadeGenre(g.key)?3:collectionGenre(g.key)?2:formatGenre(g.key)?1:0;
  for(const g of genres.sort((a,b)=>section(a)-section(b))){
   if(!used.has(g.label))add(g.label,g.movies);
   else{
    const row=result.find(r=>r[0]===g.label);
    row[1]=[...new Set([...row[1],...g.movies])]
   }
  }
 }
 return result
}
const layouts=new WeakMap();
function build(key,list,initial,folder){
 const home=key==='home';
 const groups=home||key==='peliculas'?cinema(list,home,initial,folder):
  key==='series'?seriesGroups(list):networkGroups(list);
 const view=[],bands=[],byIndex=[];
 function append(label,cards){
  if(!cards?.length)return;
  // Keep each shelf on the existing five-column grid. Unused cells are
  // sparse and never rendered or treated as catalog entries.
  view.length=Math.ceil(view.length/5)*5;
  const start=view.length,index=bands.length;
  for(const card of cards){byIndex[view.length]=index;view.push(card)}
  bands.push({label,start,end:view.length})
 }
 for(const [name,cards] of groups)append(name,cards);
 if(!view.length)return;
 const model={view,bands,byIndex,append,source:list,related:new Map()};
 layouts.set(list,model);layouts.set(view,model);
 return model
}
function extras(model,lists,progress){
 const [series,kids,docs,music]=lists;
 for(const list of lists)if(list.length)model.related.set(list[0].section,list);
 const resume=new Map([...progress.keys()].map(key=>[key,null]));
 if(resume.size){
  for(const item of model.source.concat(series)){
   const id=item.section+':'+item.id;
   if(resume.has(id))resume.set(id,item)
  }
  model.append('Continuar viendo',[...resume.values()].filter(m=>m?.section))
 }
 model.append('Series argentinas',series.filter(m=>m.country==='Argentina'));
 model.append('Series internacionales',series.filter(m=>m.country!=='Argentina'));
 model.append('Infantil',kids);model.append('Documentales',docs);model.append('Música',music);
 const tags=new Map();
 for(const m of series)for(const t of new Set(m.genre.split(/[,;|·]+/).map(t=>t.trim()).filter(Boolean))){
  if(!tags.has(t))tags.set(t,[]);
  tags.get(t).push(m)
 }
 for(const [name,items] of tags)if(items.length>=10)model.append('Series · '+name,items);
 for(const [name,items] of networkGroups(kids))if(items.length>=10)model.append(name,items)
}
window.CMTVShelves={build,extras,get:list=>layouts.get(list)}
})();

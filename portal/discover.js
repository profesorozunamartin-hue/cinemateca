// Shared by the portal, standalone web app and TV. Only classify visible records.
(()=>{
 'use strict';
 const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const names=(...fields)=>fields.flat(2).map(v=>typeof v==='object'?v?.name:v).filter(Boolean);
 const rules=[
  ['Marvel',/\b(marvel|mcu|avengers|los vengadores|iron man|hombre de hierro|thor|hulk|spider ?man|hombre arana|capitan america|captain america|black panther|pantera negra|doctor strange|doctor extrano|guardianes de la galaxia|ant man|deadpool|wolverine|x men|xmen|daredevil|viuda negra|black widow|los (4|cuatro) fantasticos|wandavision|loki|eternals|shang chi|morbius|venom|punisher|ghost rider)\b/],
  ['DC',/\b(dc comics|dceu|batman|batichica|batgirl|superman|supergirl|superchica|el hombre de acero|man of steel|guason|joker|aquaman|wonder woman|mujer maravilla|liga de la justicia|justice league|the flash|linterna verde|green lantern|shazam|black adam|harley quinn|suicide squad|escuadron suicida|el caballero (de la noche|oscuro)|dark knight|watchmen|gatubela|catwoman|jovenes titanes|teen titans)\b/],
  ['Anime',/\b(anime|animacion japonesa|japanese animation|ghibli|dragon ball|naruto|one piece|pokemon|digimon|samurai x|caballeros del zodiaco|saint seiya|sailor moon|evangelion|demon slayer|kimetsu no yaiba|jujutsu kaisen|ataque a los titanes|mazinger z|supercampeones|ranma|viaje de chihiro|mi vecino totoro|princesa mononoke)\b/],
  ['Disney',/\b(disney|frozen|moana|vaiana|el rey leon|lilo (y|and) stitch|zootopia|encanto de disney|mickey mouse|pato donald)\b/],
  ['Pixar',/\b(pixar|toy story|buscando a (nemo|dory)|finding nemo|wall e|ratatouille|monsters (inc|university)|intensa mente|intensamente|los increibles|inside out|cars 2|cars 3)\b/],
  ['DreamWorks',/\b(dream ?works|shrek|kung fu panda|como entrenar a tu dragon|how to train your dragon|megamind|megamente)\b/],
  ['Harry Potter',/\b(harry potter|animales fantasticos|fantastic beasts)\b/],
  ['Star Wars',/\b(star wars|guerra de las galaxias|mandalorian|rogue one|obi wan kenobi)\b/],
  ['Rápidos y Furiosos',/\b(rapidos? y furiosos?|fast (and )?furious|hobbs (y|and) shaw|a todo gas)\b/],
  ['Jurassic Park',/\b(jurassic (park|world)|parque jurasico|mundo jurasico)\b/],
  ['Basadas en hechos reales',/\b(hechos reales|historia real|true story)\b/],
  ['Ganadoras del Oscar',/\b(ganador[ae]s? (de(l)? |de un )?oscar|oscar winner)\b/]
 ];
 // Match exact works in the visible feed, never introduce a film or a source.
 const blockbusters='terminator 2 el juicio final 1991|terminator 2 judgment day 1991|terminator 2 1991|titanic 1997|jurassic park 1993|parque jurasico 1993|matrix 1999|the matrix 1999|gladiador 2000|gladiator 2000|batman 2022|the batman 2022|avengers infinity war 2018|los vengadores 2012|the avengers 2012|volver al futuro 1985|back to the future 1985|mujer bonita 1990|pretty woman 1990|superman 1978|rocky iii 1982|rambo 1982|first blood 1982|rambo ii 1985|batman inicia 2005|el caballero de la noche 2008|batman 1989|el rey leon 1994|forrest gump 1994|shrek 2001|toy story 1995|thor 2011|thor ragnarok 2017|el hombre arana 2002|spider man 2002'.split('|');
 const classics='perdicion 1944|double indemnity 1944|casablanca 1942|el padrino 1972|bonnie y clyde 1967|bonnie and clyde 1967|vertigo 1958|ciudadano kane 1941|el tercer hombre 1949|psicosis 1960|un tranvia llamado deseo 1951|laura 1944|las aventuras de robin hood 1938'.split('|');
 const hitRanks=new Map(blockbusters.map((key,i)=>[key,i]));
 const classicRanks=new Map(classics.map((key,i)=>[key,i]));
 function rank(m,list=hitRanks){
  const keys=[m.title,m.original,m.originalTitle,m.original_title].filter(Boolean).map(t=>norm(t)+' '+Number(m.year));
  return Math.min(...keys.map(k=>list.get(k)??Infinity));
 }
 const picks=new Set(('el padrino 1972|el padrino ii 1974|casablanca 1942|el pianista 2002|el secreto de sus ojos 2009|matrix 1999|los infiltrados 2006|el viaje de chihiro 2001|batman inicia 2005|los vengadores 2012|doce del patibulo 1967|el ciudadano 1941|el resplandor 1980|psicosis 1960|volver al futuro 1985|titanic 1997|gladiador 2000|forrest gump 1994|la lista de schindler 1993|pulp fiction 1994|el caballero de la noche 2008|el silencio de los inocentes 1991|el bueno el malo y el feo 1966|la vida es bella 1997|el exorcista 1973|parasitos 2019|nueve reinas 2000|relatos salvajes 2014|terminator 2 el juicio final 1991|taxi driver 1976|millennium actress 2001|superman 1978|el padrino iii 1990|batman 2022|el archivo de odessa 1974|la tapadera 1993|el jurado 2003|perdicion 1944|un tranvia llamado deseo 1951|el halcon maltes 1941|doce hombres en pugna 1957|barrio chino 1974|nido de ratas 1954|el tesoro de la sierra madre 1948|tiempos modernos 1936|ciudadano kane 1941|el tercer hombre 1949|el bueno el feo y el malo 1966|vivir 1952|los 400 golpes 1959|esperando la carroza 1985|la patagonia rebelde 1974|jurassic park 1993|el puente sobre el rio kwai 1957|los angeles al desnudo 1997|la noche del cazador 1955|la conversacion 1974|el hombre que mato a liberty valance 1962|sed de mal 1958|avengers infinity war 2018|rocky iii 1982|el bonaerense 2002').split('|'));
 const spotlight=new Set(('casablanca 1942|el padrino 1972|psicosis 1960|taxi driver 1976|matrix 1999|el pianista 2002|los infiltrados 2006|jurassic park 1993|esperando la carroza 1985|el bueno el feo y el malo 1966|los vengadores 2012|batman inicia 2005|relatos salvajes 2014|el secreto de sus ojos 2009|el viaje de chihiro 2001|tiempos modernos 1936|millennium actress 2001|ciudadano kane 1941|el resplandor 1980|avengers infinity war 2018').split('|'));
 const winners=new Set(('casablanca 1942|el padrino 1972|el padrino ii 1974|el pianista 2002|los infiltrados 2006|matrix 1999|jurassic park 1993|ciudadano kane 1941|barrio chino 1974|nido de ratas 1954|el puente sobre el rio kwai 1957|el tesoro de la sierra madre 1948|el secreto de sus ojos 2009|el viaje de chihiro 2001|los angeles al desnudo 1997|un tranvia llamado deseo 1951|el tercer hombre 1949|titanic 1997|gladiador 2000|la lista de schindler 1993|forrest gump 1994|parasitos 2019').split('|'));
 // Supplement sparse credits only on an exact title and release year.
 const credits=new Map([
  ['casablanca 1942',['Humphrey Bogart','Ingrid Bergman','Paul Henreid']],
  ['matrix recargado 2003',['Keanu Reeves','Laurence Fishburne','Carrie-Anne Moss']],
  ['el pianista 2002',['Adrien Brody','Thomas Kretschmann']],
  ['los infiltrados 2006',['Leonardo DiCaprio','Matt Damon','Jack Nicholson','Mark Wahlberg']],
  ['la tapadera 1993',['Tom Cruise','Jeanne Tripplehorn','Gene Hackman']],
  ['el jurado 2003',['John Cusack','Rachel Weisz','Dustin Hoffman','Gene Hackman']],
  ['iron man el hombre de hierro 2008',['Robert Downey Jr.','Gwyneth Paltrow','Jeff Bridges']],
  ['iron man 2 2010',['Robert Downey Jr.','Gwyneth Paltrow','Scarlett Johansson','Mickey Rourke']],
  ['iron man 3 2013',['Robert Downey Jr.','Gwyneth Paltrow','Ben Kingsley']],
  ['avengers era de ultron 2015',['Robert Downey Jr.','Chris Evans','Chris Hemsworth','Mark Ruffalo','Scarlett Johansson','Jeremy Renner']],
  ['thor el mundo oscuro 2013',['Chris Hemsworth','Natalie Portman','Tom Hiddleston']],
  ['superman 3 1983',['Christopher Reeve','Richard Pryor']],
  ['superman 4 en busca de la paz 1987',['Christopher Reeve','Gene Hackman']],
  ['black adam 2022',['Dwayne Johnson','Pierce Brosnan']],
  ['guason 2 folie a deux 2024',['Joaquin Phoenix','Lady Gaga']],
  ['capitan america y el soldado del invierno 2014',['Chris Evans','Scarlett Johansson','Anthony Mackie']],
  ['hulk el hombre increible 2008',['Edward Norton','Liv Tyler','Tim Roth']]
 ]);
 const gems=new Set(['apenas un delincuente 1949','una carta para momo 2011','la isla de giovanni 2014','el archivo de odessa 1974','gallito ciego 2001','millennium actress 2001','la noche del raton 2015','viaje a agartha 2011','goshu el violoncelista 1982','el momento de matar 1968']);
 const priority=['Lo mejor de CineMATE','Las mejor valoradas','Películas imprescindibles','Marvel','DC','Anime','Doramas y cine coreano','Para disfrutar en familia','Terror y suspenso','Joyas ocultas','Grandes clásicos','Superhéroes',...rules.slice(3).map(r=>r[0]),'Cine argentino','Cine asiático','Años 80','Años 90'];
 // Only existing children's records. Keep the network and the original detail URL.
 const kidsAnime=new Set([
  'yu-gi-oh-gx-latino',
  'lacartoons-511', // Ángel, la niña de las flores
  'lacartoons-247', 'lacartoons-248', // Capitán Centella, Capitán Futuro
  'lacartoons-301', 'lacartoons-246', // D'Artacán, El Galáctico
  'lacartoons-430', 'lacartoons-245', // El Rey Arturo, El Vengador
  'lacartoons-250', 'lacartoons-302', // Fuerza G, Sam el rey del judo
  'lacartoons-244', // Super Magnetrón
  'lacartoons-272', 'lacartoons-273', 'lacartoons-274' // Transformers
 ]);
 function childAnime(m){
  const age=names(m.genre,m.genres,m.rating,m.ageRating,m.classification,m.category).join(' ');
  return m.section==='infantil' && !m.hidden && !m.adult && !(Number(m.minAge)>=18)
   && !/(?:\+18|18\+|\badult(?:os?)?\b|\bxxx\b|\bsam\s*18\b|\bnc-17\b)/i.test(age)
   && kidsAnime.has(m.slug||m.id);
 }
 const cache=new WeakMap();
 function info(m){
  if(cache.has(m))return cache.get(m);
  const title=norm(names(m.title,m.original,m.originalTitle,m.original_title,m.aliases).join(' '));
  const genre=norm(names(m.genre,m.genres,m.category,m.originalGenre).join(' '));
  const country=norm(names(m.country,m.countries,m.productionCountry,m.production_countries).join(' '));
  const source=[title,genre,norm(names(m.groups,m.saga,m.collection,m.belongs_to_collection,m.universe,m.franchise,m.network,m.studio,m.production_companies).join(' '))].join(' ');
  const labels=new Set(),add=x=>labels.add(x);
  for(const [label,re] of rules)if(re.test(source))add(label);
  if(/\b(the joker is wild|the night watchmen)\b/.test(title))labels.delete('DC');
  if(/\b(el todopoderoso thor|almighty thor)\b/.test(title))labels.delete('Marvel');
  if(/\bdc\b/.test(genre)||names(m.groups,m.universe).some(x=>norm(x)==='dc'))add('DC');
  if(labels.has('Marvel')||labels.has('DC')||/\bsuper ?heroes?\b/.test(genre))add('Superhéroes');
  const japan=/\b(japon|japan|jp)\b/.test(country);
  if(japan&&/\b(animacion|animation)\b/.test(genre))add('Anime');
  if(m.section==='infantil'){
   if(childAnime(m))add('Anime');else labels.delete('Anime');
  }
  const korean=/\b(korea|corea|kr|corean[ao]s?|korean|surcorean[ao]s?|k ?dramas?)\b/.test(country+' '+genre);
  if(korean||/\bdoramas?\b/.test(genre))add('Doramas y cine coreano');
  if(korean||japan||labels.has('Anime')||/\bip man\b/.test(title)||/\b(china|hong kong|taiwan|india|tailandia|thailand|asia)\b/.test(country))add('Cine asiático');
  if(/\b(argentina|argentino|ar)\b/.test(country+' '+genre))add('Cine argentino');
  if(/\b(familiar|familia|family|infantil)\b/.test(genre))add('Para disfrutar en familia');
  if(/\b(terror|horror|suspenso|thriller)\b/.test(genre))add('Terror y suspenso');
  const year=Number(m.year),work=norm(m.title)+' '+year;
  if(year>=1888&&year<2000)add('Grandes clásicos');
  if(rank(m)<Infinity)add('Grandes éxitos de taquilla');
  else if(year>=1888&&year<=1979)add('Clásicos que hicieron historia');
  if(year>=1980&&year<2000)add(year<1990?'Años 80':'Años 90');
  const votes=Number(m.vote_count??m.voteCount??m.tmdbVotes),rating=Number(m.vote_average??m.voteAverage??m.tmdbRating);
  const rated=votes>=100&&rating>=7&&rating<=10;
  const score=rated?(rating*votes+650)/(votes+100):0;
  if(rated)add('Las mejor valoradas');
  if(picks.has(work)||/\bimprescindibles\b/.test(genre))add('Películas imprescindibles');
  if(gems.has(work)||/\bjoyas ocultas\b/.test(genre))add('Joyas ocultas');
  if(winners.has(work))add('Ganadoras del Oscar');
  if(m.featured===true||spotlight.has(work)||score>=7.5)add('Lo mejor de CineMATE');
  for(const tag of String(m.genre||'').split(/[,;|·/]/))if(/^colecci[oó]n\s+\S/i.test(tag.trim()))add(tag.trim());
  const keywords=[...labels];
  if(korean)keywords.push('coreanas coreanos coreana coreano kdrama k drama');
  if(labels.has('Superhéroes'))keywords.push('super heroes superheroe');
  if(labels.has('Anime'))keywords.push('animacion japonesa');
  const cast=[...new Set(names(m.cast,m.castNames,m.actors,credits.get(work)))];
  const data={labels,keywords:keywords.join(' '),score,cast,people:[...names(m.director,m.directors),...cast]};
  cache.set(m,data);return data;
 }
 const compare=(a,b)=>Number(b.featured===true)-Number(a.featured===true)||(+a.order||0)-(+b.order||0)||info(b).score-info(a).score||Number(!!b.poster)-Number(!!a.poster);
 function groups(list,only){
  const map=new Map((only||priority).map(x=>[x,[]]));
  for(const m of list)for(const label of info(m).labels){
   if(only&&!map.has(label))continue;
   if(!map.has(label))map.set(label,[]);
   map.get(label).push(m);
  }
  return [...map].filter(([,items])=>items.length).map(([label,items])=>{
   if(label==='Grandes éxitos de taquilla')items.sort((a,b)=>rank(a)-rank(b));
   else if(label==='Clásicos que hicieron historia')items.sort((a,b)=>rank(a,classicRanks)-rank(b,classicRanks)||compare(a,b));
   else if(label==='Las mejor valoradas')items.sort((a,b)=>info(b).score-info(a).score);
   else items.sort(compare);
   return {label,items};
  });
 }
 window.CMDiscover={childAnime,info,groups,compare,norm,rank};
})();

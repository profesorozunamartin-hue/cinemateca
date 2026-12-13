'use strict';
(()=>{
const $=id=>document.getElementById(id),grid=$('gameGrid'),screen=$('gameScreen'),status=$('gameStatus');
// Keep the fixed player outside layout containers that may clip it.
document.body.append($('gamePlayer'));
const demo={id:'lj65',title:'LJ65',system:'Nintendo NES',core:'nes',genre:'Puzzle',urls:['https://raw.githubusercontent.com/bfirsh/jsnes/main/roms/lj65/lj65.nes','https://cdn.jsdelivr.net/gh/bfirsh/jsnes@main/roms/lj65/lj65.nes']};
const freeGames=[['pixel-viper','Pixel Viper','Acción','#136b55'],['thwaite','Thwaite','Acción','#a24f34'],['croom','Concentration Room','Puzzle','#536caa'],['robotfindskitten','Robot Finds Kitten','Aventura','#6d487e'],['rhde','RHDE: Furniture Fight','Estrategia','#a37435'],['2048','2048','Puzzle','#427d76']].map(([id,title,genre,color])=>({id,title,genre,color,system:'Nintendo NES',core:'nes',urls:['https://raw.githubusercontent.com/jimmykurc/nes-web-emu/main/roms/'+id+'.nes','https://cdn.jsdelivr.net/gh/jimmykurc/nes-web-emu@main/roms/'+id+'.nes']}));demo.color='#314c85';
const cores={nes:'fceumm',snes:'snes9x',segaMD:'genesis_plus_gx',neogeo:'fbneo',gba:'mgba'};
const systems={nes:'Nintendo NES',snes:'Super Nintendo',segaMD:'Sega Mega Drive',neogeo:'Neo Geo',gba:'Game Boy Advance'};
const extCore={nes:'nes',smc:'snes',sfc:'snes',md:'segaMD',gen:'segaMD',smd:'segaMD',gba:'gba',zip:'neogeo'};
let games=[],selected=null,blobUrl=null,loadId=0,renderLimit=96,loadTimer=null;
const text=(tag,value,cls)=>{const node=document.createElement(tag);node.textContent=value;if(cls)node.className=cls;return node};
const message=(value,error=false)=>{status.textContent=value;status.classList.toggle('game-error',error)};
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function cover(g){
 const color=g.color||'#304a59';
 const icons={
 lj65:'<g fill="#e9ad45"><path d="M70 96h80v40h-40v40H70z"/><path fill="#48aabd" d="M160 150h80v40h-40v40h-40z"/><path fill="#e67758" d="M70 218h80v40H70z"/><path fill="#dfd8b2" d="M160 240h80v40h-80z"/></g>',
 'pixel-viper':'<path d="M58 250h108v-54H95v-54h125v-45h54" fill="none" stroke="#c7ec76" stroke-width="24" stroke-linejoin="round"/><circle cx="265" cy="97" r="4" fill="#19261d"/><rect x="54" y="92" width="20" height="20" fill="#ec6d62"/>',
 thwaite:'<g stroke="#ffe0a0" stroke-width="5"><path d="M40 290 138 100M120 290 220 85M210 290 260 155" opacity=".7"/><path d="M20 290h260v25H20z" fill="#172333"/><path d="M32 290v-55h36v55m18 0v-78h37v78m35 0v-42h40v42" fill="#edbd70"/></g><circle cx="220" cy="85" r="29" fill="#f58d4e"/>',
 croom:'<g fill="#e5c477" stroke="#10283a" stroke-width="5"><rect x="44" y="90" width="60" height="80" rx="5"/><rect x="120" y="90" width="60" height="80" rx="5"/><rect x="196" y="90" width="60" height="80" rx="5"/><rect x="44" y="185" width="60" height="80" rx="5"/><rect x="120" y="185" width="60" height="80" rx="5"/><rect x="196" y="185" width="60" height="80" rx="5"/></g><g fill="#334e76"><circle cx="74" cy="130" r="15"/><circle cx="226" cy="225" r="15"/><path d="m130 205 40 40m0-40-40 40" stroke="#334e76" stroke-width="9"/></g>',
 robotfindskitten:'<g fill="#9ed4dd"><rect x="74" y="99" width="150" height="110" rx="12"/><rect x="102" y="215" width="94" height="60" rx="8"/><path d="M149 99V70" stroke="#9ed4dd" stroke-width="8"/><circle cx="149" cy="65" r="10" fill="#eac77c"/></g><g fill="#1a2a39"><rect x="100" y="131" width="33" height="24"/><rect x="166" y="131" width="33" height="24"/><path d="M120 180h60" stroke="#1a2a39" stroke-width="8"/></g>',
 rhde:'<g fill="#d8a05d" stroke="#2b2530" stroke-width="8"><path d="M44 220V122h76v60h126v38z"/><path d="M48 220v60m190-60v60M125 181v-70h95v70" fill="none"/><rect x="46" y="148" width="74" height="72" rx="12"/><rect x="120" y="181" width="127" height="40" rx="9"/></g>',
 '2048':'<g font-size="36" font-family="system-ui" font-weight="800" text-anchor="middle"><rect x="48" y="95" width="94" height="94" rx="12" fill="#efd4a2"/><rect x="157" y="95" width="94" height="94" rx="12" fill="#f4b467"/><rect x="48" y="204" width="94" height="94" rx="12" fill="#f49557"/><rect x="157" y="204" width="94" height="94" rx="12" fill="#d9ae49"/><text x="95" y="154" fill="#584332">2</text><text x="204" y="154" fill="#584332">8</text><text x="95" y="263" fill="#fff">64</text><text x="204" y="263" fill="#fff" font-size="28">2048</text></g>'};
 const words=g.title.split(/\s+/);let lines=[''];for(const w of words){let i=lines.length-1;if((lines[i]+' '+w).trim().length>17&&lines[i])lines.push(w);else lines[i]=(lines[i]+' '+w).trim()}lines=lines.slice(0,3);
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450" viewBox="0 0 300 450"><defs><linearGradient id="g" x2="0.8" y2="1"><stop stop-color="'+color+'"/><stop offset="1" stop-color="#101820"/></linearGradient><pattern id="p" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M0 24 24 0" stroke="#ffffff" opacity=".07"/></pattern></defs><rect width="300" height="450" fill="url(#g)"/><rect width="300" height="450" fill="url(#p)"/><rect x="15" y="15" width="270" height="420" rx="12" fill="none" stroke="#ffffff" stroke-opacity=".28"/>'+ (icons[g.id]||'<g fill="#a9cbc7"><rect x="60" y="130" width="180" height="100" rx="28"/><path d="M90 180h60m-30-30v60" stroke="#22343e" stroke-width="14"/><circle cx="192" cy="170" r="10" fill="#d98d6d"/><circle cx="213" cy="193" r="10" fill="#d98d6d"/></g>')+'<rect x="0" y="323" width="300" height="127" fill="#081117" opacity=".84"/><text x="150" y="'+(386-(lines.length-1)*15)+'" text-anchor="middle" fill="#fff2d9" font-family="system-ui,sans-serif" font-size="26" font-weight="800">'+lines.map((line,i)=>'<tspan x="150" dy="'+(i?30:0)+'">'+esc(line)+'</tspan>').join('')+'</text></svg>')
}

// Recognizable series and explicit genre terms; unknown titles are not guessed.
const genreRules=[
 ['Peleas',/\b(street fighter|mortal kombat|killer instinct|fatal fury|art of fighting|king of fighters|world heroes|samurai shodown|samurai spirits|dragon\s*ball|butouden|hyper dimension|ranma|clay fighter|clayfighter|primal rage|weaponlord|power instinct|tuff e nuff|doomsday warrior|fight(er|ing)?|boxing|boxe|wrestl\w*|wwf|wwe|saturday night slam masters|super fire pro)\b/],
 ['Peleas callejeras',/\b(final fight|streets of rage|double dragon|battletoads|teenage mutant ninja turtles|turtles in time|rival turf|rushing beat|brawl brothers|the peace keepers|knights of the round|king of dragons|captain commando|combatribes|sonic blast man|spider.?man and venom|maximum carnage|separation anxiety|batman returns|undercover cops|super double dragon|iron commando)\b/],
 ['Carreras',/\b(mario kart|f.?zero|top gear|rock n.?roll racing|rock n roll racing|super off road|formula.?1|f1|grand prix|race|racing|racer|rally|nascar|indy|motocross|bike|biker|super chase|road riot|battle cars|lamborghini|exhaust heat|street racer|speed racer|outlander|micro machines)\b/],
 ['Deportes',/\b(soccer|football|futbol|fifa|iss|international superstar|super soccer|winning eleven|basketball|nba|basket|baseball|mlb|ken griffey|nfl|madden|nhl|hockey|tennis|golf|olympic|olympics|volleyball|volley|rugby|cricket|sports|skiing|snowboard|surfing|skateboard|billiards|pool|bowling|fishing|fishing derby|pel[eé]|j league|j\.league|captain tsubasa|super formation soccer)\b/],
 ['Rol y estrategia',/\b(final fantasy|chrono trigger|dragon quest|dragon warrior|secret of mana|seiken densetsu|breath of fire|lufia|earthbound|mother 2|romancing saga|saga|tales of phantasia|star ocean|ogre battle|tactics ogre|fire emblem|front mission|bahamut lagoon|super robot|sd gundam|langrisser|der langrisser|shin megami|megami tensei|wizardry|ultima|dungeon master|illusion of gaia|illusion of time|terranigma|soul blazer|secret of evermore|treasure hunter g|live a live|super mario rpg|simcity|sim city|civilization|populous|actraiser|nobunaga|romance of the three kingdoms|aerobiz|theme park|harvest moon|rpg|strategy|shining force|bomberman wars)\b/],
 ['Plataformas',/\b(super mario(?! kart| rpg)|mario bros|yoshi|donkey kong|kirby|sonic(?! blast man)|mega man|megaman|rockman|castlevania|contra(?! force)|super metroid|metroid|aladdin|lion king|mickey|donald duck|ducktales|duck tales|goof troop|bonkers|tiny toon|animaniacs|bubsy|earthworm jim|sparkster|rocket knight|super adventure island|adventure island|joe and mac|joe mac|caveman ninja|pocky|plok|cool spot|jungle book|toy story|flintstones|smurfs|asterix|obeli[xk]|tintin|tom and jerry|bugs bunny|looney tunes|road runner|porky pig|daze before christmas|do re mi fantasy|magic sword|super ghouls|ghouls n ghosts|demon.?s crest|super putty|putty squad|super turrican|turrican|pitfall|prince of persia|james pond|zool|the mask|blackthorne|blackhawk|cool world|prehistorik|oscar|super james pond|mr\.? nutz|skyblazer|sky blazer|super valis|valis|super bonk)\b/],
 ['Acción y disparos',/\b(contra|super c|probotector|gradius|parodius|r.?type|axelay|darius|area 88|u\.?n\.? squadron|thunder spirits|super aleste|space megaforce|bio metal|biometal|phalanx|raiden|strike gunner|aero fighters|sonic wings|super strike eagle|star fox|starwing|super smash tv|smash tv|total carnage|wild guns|sunset riders|zombies ate|ghoul patrol|doom|wolfenstein|super scope|metal combat|battle clash|operation logic bomb|super sw iv|super star wars|star wars|robocop|terminator|judge dredd|demolition man|alien|predator|jurassic park|batman|spider.?man|x.?men|wolverine|punisher|indiana jones|superman|waterworld|true lies|lawnmower man|syndicate|desert strike|jungle strike|urban strike|strike|shooter|shooting|gunner|gunship|choplifter|super battletank|tanks|wing commander|super conflict|rampart|cybernator|assault suits|metal warriors|mechwarrior|super earth defense force|edf|super r.?type|firepower|nosferatu)\b/],
 ['Aventura',/\b(zelda|link to the past|mystic quest|adventure|scooby.?doo|clock tower|another world|out of this world|flashback|lost vikings|equino[xk]|shadowrun|sos|survival|mystery|detective|sherlock|carmen sandiego|uninvited|leisure suit|monkey island|king.?s quest|quest for glory|jungle no ouja|wonder project|evo|e\.v\.o)\b/],
 ['Puzzle y juegos de mesa',/\b(tetris|dr\.? mario|puyo|puzzle|bomberman|panel de pon|tetris attack|yoshi.?s cookie|wordtris|columns|breakout|arkanoid|pac.?man|ms\.? pac|q.?bert|klax|lemmings|sokoban|picross|mahjong|shogi|go bang|othello|reversi|chess|checkers|monopoly|scrabble|jeopardy|wheel of fortune|quiz|trivia|casino|poker|blackjack|solitaire|pinball|bingo|board game|jigsaw|bust.?a.?move|puzzle bobble|ballz|troddlers|wario.?s woods|wild snake|super buster bros)\b/]
];
const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[_-]+/g,' ');
function genreOf(g){
 if(g.genre&&g.genre!=='Retro'&&g.genre!=='Otros')return g.genre;
 const title=normalize(g.title).replace(/\[[^\]]*\]|\([^)]*\)/g,' ').trim();
 for(const [genre,pattern] of genreRules)if(pattern.test(title))return genre;
 return 'Otros juegos · por clasificar';
}
const categoryOf=g=>g.file?'Mis juegos':g.core==='nes'?'Juegos clásicos':(systems[g.core]||g.system||'Otros juegos')+' · '+genreOf(g);
const genreOrder=['Peleas','Peleas callejeras','Acción y disparos','Plataformas','Carreras','Deportes','Aventura','Rol y estrategia','Puzzle y juegos de mesa','Otros juegos · por clasificar'];
const categoryOrder=['Juegos clásicos',...['Super Nintendo','Sega Mega Drive','Neo Geo','Game Boy Advance'].flatMap(s=>genreOrder.map(g=>s+' · '+g)),'Mis juegos'];
const categoryLimits=new Map();
const categorySelect=$('gameCategory');
function render(){
 const term=normalize($('gameSearch').value.trim());
 const groups=new Map();
 for(const g of games){const name=categoryOf(g);if(!groups.has(name))groups.set(name,[]);groups.get(name).push(g)}
 const order=[...new Set([...categoryOrder,...groups.keys()])].filter(n=>groups.has(n));
 const previous=categorySelect.value;
 categorySelect.replaceChildren(new Option('Todas las categorías',''),...order.map(n=>new Option(n+' ('+groups.get(n).length+')',n)));
 if(groups.has(previous))categorySelect.value=previous;
 const chosen=categorySelect.value;
 grid.replaceChildren();
 let found=0;
 for(const name of order){
  if(chosen&&chosen!==name)continue;
  const list=groups.get(name).filter(g=>normalize([g.title,g.system,genreOf(g),name].join(' ')).includes(term));
  if(!list.length)continue;found+=list.length;
  const section=text('section','','game-category');
  const heading=text('h2',name,'game-category-title');
  const header=text('div','','shelf-head');header.append(heading);
  const count=text('span',list.length+' juegos','muted game-count');header.append(count);section.append(header);
  const frame=text('div','','shelf-frame');
  const shelf=text('div','','films shelf-rail');shelf.setAttribute('aria-label',name);shelf.tabIndex=0;
  const prev=text('button','‹','shelf-arrow shelf-prev'),next=text('button','›','shelf-arrow shelf-next');
  prev.type=next.type='button';prev.setAttribute('aria-label','Anteriores: '+name);next.setAttribute('aria-label','Siguientes: '+name);
  const arrows=()=>{prev.hidden=shelf.scrollLeft<=2;next.hidden=shelf.scrollWidth-shelf.clientWidth-shelf.scrollLeft<=2};
  const shift=d=>{if(window.CineMATESlideShelf)window.CineMATESlideShelf(shelf,d*shelf.clientWidth);else shelf.scrollBy({left:d*shelf.clientWidth,behavior:'smooth'})};
  prev.onclick=()=>shift(-1);next.onclick=()=>shift(1);shelf.addEventListener('scroll',arrows,{passive:true});
  shelf.addEventListener('keydown',e=>{if(e.target===shelf&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();shift(e.key==='ArrowLeft'?-1:1)}});
  frame.append(shelf,prev,next);section.append(frame);
  const limit=categoryLimits.get(name)||(chosen||term?48:24);
  for(const g of list.slice(0,limit)){
   const card=text('article','','film'),poster=text('div','','poster game-poster'),details=text('div','','details');
   poster.setAttribute('role','button');poster.tabIndex=0;poster.setAttribute('aria-label','Jugar: '+g.title);poster.append(text('span',g.title,'game-name'));
   const img=document.createElement('img');img.src=cover(g);img.alt='';img.loading='lazy';img.decoding='async';poster.append(img);
   const go=()=>play(g);poster.onclick=go;poster.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}};
   details.append(text('h3',g.title));const button=text('button','Jugar');button.type='button';button.onclick=go;details.append(button);card.append(poster,details);shelf.append(card);
  }
  if(list.length>limit){const more=text('button','Mostrar '+Math.min(48,list.length-limit)+' juegos más','shelf-all');more.type='button';more.onclick=()=>{categoryLimits.set(name,limit+48);render()};section.append(more)}
  grid.append(section);requestAnimationFrame(arrows);window.addEventListener('resize',arrows,{once:true});
 }
 if(!found)grid.append(text('p','No se encontraron juegos.','muted'));
}
categorySelect.addEventListener('change',()=>{categoryLimits.clear();render()});
function clean(){loadId++;clearTimeout(loadTimer);screen.replaceChildren();if(blobUrl){URL.revokeObjectURL(blobUrl);blobUrl=null}$('gameTouch').hidden=true;$('gameKeys').hidden=true}
async function play(g){
 clean();const id=loadId;selected=g;document.documentElement.classList.add('cm-game-open');document.body.classList.add('cm-game-open');$('gamePlayer').classList.remove('cm-controls-hidden');$('gameTitle').textContent=g.title;$('gameCatalog').hidden=true;$('gamePlayer').hidden=false;window.scrollTo(0,0);message('Cargando juego…');
 try{
  if(!Object.hasOwn(cores,g.core))throw Error('Consola no compatible.');
  let file=g.file;
  if(!file){
   for(const url of g.urls||[]){try{const response=await fetch(url);if(!response.ok)continue;const bytes=await response.blob();if(!bytes.size)continue;file=bytes;break}catch(_){}}
  }
  if(id!==loadId)return;
  if(!file)throw Error('No se pudo cargar el juego.');
  blobUrl=URL.createObjectURL(file);
  const f=document.createElement('iframe');f.allow='autoplay; fullscreen; gamepad';f.title=g.title;f.allowFullscreen=true;
  const ext=({nes:'nes',snes:'sfc',segaMD:'md',neogeo:'zip',gba:'gba'})[g.core];
  const filename=g.file?.name||g.filename||g.title+'.'+ext;
  const config={core:cores[g.core],shader:'disabled',url:blobUrl,name:g.title,filename,gameId:Array.from(String(g.id)).reduce((h,c)=>(Math.imul(h,31)+c.charCodeAt(0))>>>0,17)||1};
  if(g.core==='neogeo'&&g.biosUrl)config.bios=new URL(g.biosUrl,location.href).href;
  const cfg=JSON.stringify(config).replace(/</g,'\\u003c');
  f.srcdoc='<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,#game{margin:0;width:100%;height:100%;background:#000;overflow:hidden}</style></head><body><div id="game"></div><script>const cfg='+cfg+';window.EJS_player="#game";window.EJS_core=cfg.core;window.EJS_gameName=cfg.name;window.EJS_gameID=cfg.gameId;window.EJS_pathtodata="https://cdn.emulatorjs.org/stable/data/";window.EJS_color="#27575d";window.EJS_language="es-ES";window.EJS_startOnLoaded=true;window.EJS_defaultOptions={shader:cfg.shader};window.EJS_defaultControls={"0":{"0":{"value":"j","value2":"BUTTON_2"},"1":{"value":"i","value2":"BUTTON_4"},"2":{"value":"shift","value2":"SELECT"},"3":{"value":"enter","value2":"START"},"4":{"value":"w","value2":"DPAD_UP"},"5":{"value":"s","value2":"DPAD_DOWN"},"6":{"value":"a","value2":"DPAD_LEFT"},"7":{"value":"d","value2":"DPAD_RIGHT"},"8":{"value":"k","value2":"BUTTON_1"},"9":{"value":"l","value2":"BUTTON_3"},"10":{"value":"u","value2":"LEFT_TOP_SHOULDER"},"11":{"value":"o","value2":"RIGHT_TOP_SHOULDER"},"12":{"value":"","value2":"LEFT_BOTTOM_SHOULDER"},"13":{"value":"","value2":"RIGHT_BOTTOM_SHOULDER"},"14":{"value":"","value2":"LEFT_STICK"},"15":{"value":"","value2":"RIGHT_STICK"},"16":{"value":"","value2":"LEFT_STICK_X:+1"},"17":{"value":"","value2":"LEFT_STICK_X:-1"},"18":{"value":"","value2":"LEFT_STICK_Y:+1"},"19":{"value":"","value2":"LEFT_STICK_Y:-1"},"20":{"value":"","value2":"RIGHT_STICK_X:+1"},"21":{"value":"","value2":"RIGHT_STICK_X:-1"},"22":{"value":"","value2":"RIGHT_STICK_Y:+1"},"23":{"value":"","value2":"RIGHT_STICK_Y:-1"},"24":{"value":"1"},"25":{"value":"2"},"26":{"value":"3"},"27":{"value":"add"},"28":{"value":"space"},"29":{"value":"subtract"}},"1":{},"2":{},"3":{}};if(cfg.bios)window.EJS_biosUrl=cfg.bios;const notify=(kind)=>parent.postMessage({cmGame:kind},location.origin==="null"?"*":location.origin);window.EJS_ready=()=>notify("ready");window.EJS_onGameStart=()=>{window.focus();notify("start");try{const emu=window.EJS_emulator;if(emu?.frontend?.changeSettingOption)emu.frontend.changeSettingOption("shader",cfg.shader);else if(emu?.enableShader)emu.enableShader(cfg.shader)}catch(e){console.warn("CineMATE Retro: filtro HQ no disponible",e)}};let lastActivity=0;for(const event of ["pointermove","pointerdown","keydown","focusin"])document.addEventListener(event,()=>{if(Date.now()-lastActivity>150){lastActivity=Date.now();notify("activity")}}, {passive:true});(async()=>{try{const r=await fetch(cfg.url);if(!r.ok)throw Error("ROM");window.EJS_gameUrl=new File([await r.blob()],cfg.filename);const loader=document.createElement("script");loader.src=window.EJS_pathtodata+"loader.js";loader.onerror=()=>notify("error");document.body.append(loader)}catch(e){notify("error")}})();<\/script></body></html>';
  screen.append(f);loadTimer=setTimeout(()=>{if(id===loadId)message('El juego tarda en iniciar. Podés reiniciar o volver al catálogo.',true)},45000);showControls();
 }catch(e){if(id===loadId)message(e.message||String(e),true)}
}
window.addEventListener('message',e=>{const f=screen.querySelector('iframe');if(!f||e.source!==f.contentWindow)return;switch(e.data?.cmGame){case 'ready':message('');break;case 'start':clearTimeout(loadTimer);message('');break;case 'activity':showControls();break;case 'error':clearTimeout(loadTimer);message('No se pudo cargar el emulador. Volvé a intentar.',true);break}});
$('gameBack').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});clearTimeout(hideTimer);clean();selected=null;document.documentElement.classList.remove('cm-game-open');document.body.classList.remove('cm-game-open');$('gamePlayer').classList.remove('cm-controls-hidden');$('gamePlayer').hidden=true;$('gameCatalog').hidden=false;message('');window.scrollTo(0,0)};
$('gameRestart').onclick=()=>{if(selected)play(selected)};
$('gameFull').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('gamePlayer').requestFullscreen()}catch(e){message('El dispositivo no permite pantalla completa desde este navegador.',true)}};
let hideTimer;
function showControls(){if(!selected)return;const player=$('gamePlayer');player.classList.remove('cm-controls-hidden');clearTimeout(hideTimer);if(!matchMedia('(pointer:coarse)').matches)hideTimer=setTimeout(()=>{if(selected&&!player.querySelector('.game-heading :focus-visible,.game-tools :focus-visible'))player.classList.add('cm-controls-hidden')},6000)}
$('gamePlayer').addEventListener('pointermove',showControls,{passive:true});$('gamePlayer').addEventListener('pointerdown',showControls,{passive:true});$('gamePlayer').addEventListener('focusin',showControls);
document.addEventListener('fullscreenchange',showControls);
$('gameSearch').addEventListener('input',()=>{categoryLimits.clear();render()});
$('gameImport').onclick=()=>$('gameFiles').click();
$('gameFiles').addEventListener('change',()=>{
 const known=new Set(games.filter(g=>g.file).map(g=>g.file.name+'|'+g.file.size));
 for(const file of $('gameFiles').files){const ext=file.name.split('.').pop().toLowerCase();if(!Object.hasOwn(extCore,ext))continue;const key=file.name+'|'+file.size;if(known.has(key))continue;known.add(key);games.push({id:'local-'+games.length,title:file.name.replace(/\.[^.]+$/,''),system:systems[extCore[ext]],core:extCore[ext],file})}
 $('gameFiles').value='';categoryLimits.clear();$('gameSearch').value='';render()
});
const catalogStatus=document.createElement('p');
catalogStatus.className='muted';
catalogStatus.setAttribute('role','status');
$('gameSearch').after(catalogStatus);
const retry=document.createElement('button');
retry.type='button';retry.className='shelf-all';retry.textContent='Reintentar cargar juegos';retry.hidden=true;
catalogStatus.after(retry);
let loadingCatalog=false;
async function loadCatalog(){
 if(loadingCatalog)return;
 loadingCatalog=true;retry.hidden=true;catalogStatus.textContent='Cargando catálogo de juegos…';
 try{
  const res=await fetch('/api/retro',{credentials:'omit',cache:'no-store',headers:{Accept:'application/json'}});
  if(!res.ok)throw Error('HTTP '+res.status);
  const data=await res.json();
  if(!Array.isArray(data.games))throw Error('Respuesta inválida');
  const seen=new Set(games.map(g=>g.id));
  let count=0;
  for(const g of data.games){
   if(!g.id||typeof g.title!=='string'||!Object.hasOwn(cores,g.core)||typeof g.url!=='string'||!g.url.startsWith('/api/retro?rom='))continue;
   count++;
   if(seen.has(g.id))continue;
   seen.add(g.id);games.push({...g,urls:[g.url]});
  }
  render();
  catalogStatus.textContent=count.toLocaleString('es-AR')+' juegos de la colección · '+games.length.toLocaleString('es-AR')+' disponibles';
 }catch(e){catalogStatus.textContent='No se pudo cargar el catálogo ('+(e.message||'error de conexión')+').';retry.hidden=false}
 finally{loadingCatalog=false}
}
retry.onclick=loadCatalog;
render();
loadCatalog();
})();
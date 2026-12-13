const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const error=(status,message)=>new Response(JSON.stringify({error:message}),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
const systems={nes:'Nintendo NES',snes:'Super Nintendo',segaMD:'Sega Mega Drive',neogeo:'Neo Geo',gba:'Game Boy Advance'};
const validKey=/^roms\/(nes\/[a-f0-9]{64}\.nes|snes\/[a-f0-9]{64}\.(?:sfc|smc)|segaMD\/[a-f0-9]{64}\.(?:md|gen|smd)|neogeo\/[a-f0-9]{64}\.zip|gba\/[a-f0-9]{64}\.gba)$/;
// Reversible public curation: never deletes stored ROMs or alters other console catalogs.
const nesSelection=new Set([
  "Contra (U)",
  "Super C (U)",
  "Contra Force",
  "Jackal (U)",
  "Shatterhand",
  "Power Blade (U) [!]",
  "Power Blade 2 (U)",
  "Metal Storm (U)",
  "Teenage Mutant Ninja Turtles II - The Arcade Game",
  "Teenage Mutant Ninja Turtles III - The Manhattan Project",
  "Double Dragon II - The Revenge",
  "Double Dragon III - The Rosetta Stone",
  "Battletoads (U)",
  "Battletoads Double Dragon (U)",
  "Mighty Final Fight (U)",
  "Batman (U)",
  "Batman - Return of the Joker (U)",
  "Batman Returns (U)",
  "Darkwing Duck (U)",
  "Super Mario Bros (JU) (PRG 0)",
  "Super Mario Bros 2 (U) (PRG 1)",
  "Super Mario Bros 3 (U) (PRG 0)",
  "Kirby's Adventure (U) (PRG 1) [!]",
  "Little Samson (U)",
  "Felix the Cat (U)",
  "Tiny Toon Adventures",
  "Ninja Gaiden (U) [!]",
  "Ninja Gaiden 2 - The Dark Sword of Chaos (U)",
  "Ninja Gaiden 3 - The Ancient Ship of Doom (U) [!]",
  "Castlevania (U) (PRG 0)",
  "Castlevania III - Dracula's Curse (U) [!]",
  "Bucky O'Hare (U) [!]",
  "Mega Man 2 (U)",
  "Mega Man 3 (U) [!]",
  "Mega Man 4 (U)",
  "Mega Man 5 (U)",
  "Mega Man 6 (U)",
  "Duck Tales (U)",
  "Duck Tales 2 (U)",
  "Chip 'n Dale Rescue Rangers (U) [!]"
]);
function curateNES(rows){
 const used=new Set();
 return rows.filter(g=>{
  if(!g.key.startsWith('roms/nes/'))return true;
  if(!nesSelection.has(g.title)||used.has(g.title))return false;
  used.add(g.title);return true;
 });
}
export async function onRequestGet({request,env}){
 try{
  if(!env.RETRO_BUCKET)return error(503,'Colección pendiente de configuración.');
  const url=new URL(request.url);
  const key=url.searchParams.get('rom');
  if(key===null){
   const object=await env.RETRO_BUCKET.get('catalog/games.json');
   if(!object)return error(404,'El catálogo todavía no está disponible.');
   const data=await object.json();
   const rows=curateNES((data.games||[]).filter(g=>typeof g.key==='string'&&validKey.test(g.key)&&typeof g.title==='string'));
   const hasBios=rows.some(g=>g.key.startsWith('roms/neogeo/'))&&!!(await env.RETRO_BUCKET.head('bios/neogeo.zip'));
   const games=rows.map(g=>{
    const core=g.key.split('/')[1],ext=g.key.split('.').pop();
    const filename=typeof g.filename==='string'?g.filename.split(/[\\/]/).pop():g.title+'.'+ext;
    return {id:g.id,title:g.title,core,system:systems[core],genre:'Retro',filename,url:'/api/retro?rom='+encodeURIComponent(g.key),...(core==='neogeo'&&hasBios?{biosUrl:'/api/retro?rom=bios%2Fneogeo.zip'}:{})};
   });
   return new Response(JSON.stringify({games}),{headers:{...headers,'Cache-Control':'private, max-age=60','Content-Type':'application/json; charset=utf-8'}});
  }
  if(!validKey.test(key)&&key!=='bios/neogeo.zip')return error(400,'Juego inválido.');
  const object=await env.RETRO_BUCKET.get(key);
  if(!object)return error(404,'Juego no encontrado.');
  return new Response(object.body,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Length':String(object.size)}});
 }catch{return error(502,'No se pudo consultar la colección de juegos.')}
}

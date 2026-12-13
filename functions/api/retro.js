const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const error=(status,message)=>new Response(JSON.stringify({error:message}),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
const systems={nes:'Nintendo NES',snes:'Super Nintendo',segaMD:'Sega Mega Drive',neogeo:'Neo Geo',gba:'Game Boy Advance'};
const validKey=/^roms\/(nes\/[a-f0-9]{64}\.nes|snes\/[a-f0-9]{64}\.(?:sfc|smc)|segaMD\/[a-f0-9]{64}\.(?:md|gen|smd)|neogeo\/[a-f0-9]{64}\.zip|gba\/[a-f0-9]{64}\.gba)$/;
export async function onRequestGet({request,env}){
 try{
  if(!env.RETRO_BUCKET)return error(503,'Colección pendiente de configuración.');
  const url=new URL(request.url);
  const key=url.searchParams.get('rom');
  if(key===null){
   const object=await env.RETRO_BUCKET.get('catalog/games.json');
   if(!object)return error(404,'El catálogo todavía no está disponible.');
   const data=await object.json();
   const rows=(data.games||[]).filter(g=>typeof g.key==='string'&&validKey.test(g.key)&&typeof g.title==='string');
   const hasBios=rows.some(g=>g.key.startsWith('roms/neogeo/'))&&!!(await env.RETRO_BUCKET.head('bios/neogeo.zip'));
   const games=rows.map(g=>{
    const core=g.key.split('/')[1],ext=g.key.split('.').pop();
    const filename=typeof g.filename==='string'?g.filename.split(/[\\/]/).pop():g.title+'.'+ext;
    return {id:g.id,title:g.title,core,system:systems[core],genre:'Retro',filename,url:'/api/retro?rom='+encodeURIComponent(g.key),...(core==='neogeo'&&hasBios?{biosUrl:'/api/retro?rom=bios%2Fneogeo.zip'}:{})};
   });
   return new Response(JSON.stringify({games}),{headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
  }
  if(!validKey.test(key)&&key!=='bios/neogeo.zip')return error(400,'Juego inválido.');
  const object=await env.RETRO_BUCKET.get(key);
  if(!object)return error(404,'Juego no encontrado.');
  return new Response(object.body,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Length':String(object.size)}});
 }catch{return error(502,'No se pudo consultar la colección de juegos.')}
}

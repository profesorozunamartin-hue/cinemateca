// Public TV browsing. Never serialize complete source records, playback URLs or episode lists.
import {onRequestGet as films} from './catalog.js';
const clean=(v,n=140)=>String(v??'').trim().slice(0,n);
const picture=v=>typeof v==='string'&&/^(?:https:\/\/|\/(?!\/))/.test(v)&&!/(?:\.m3u8|\.mp4|\/videoembed\/|\/file\/d\/|\/watch\?)/i.test(v)?v:'';
function names(...fields){
 return [...new Set(fields.flat(2).map(x=>clean(typeof x==='string'?x:x?.name,100)).filter(x=>x&&!/https?:|www\./i.test(x)))];
}
function card(m){
 // Filter before grouping copies so automatic retries cannot select Drive.
 if(/^drive$/i.test(clean(m.provider))||[m.url,m.embed,m.video,m.src].some(value=>/^https?:\/\/drive\.google\.com(?:\/|$)/i.test(value)))return [];
 const title=clean(m.title||m.name),id=clean(m.slug||m.id);
 if(!id||!title||m.hidden||m.adult||Number(m.minAge)>=18||/(?:18\+|\+18|\badultos?\b|\bxxx\b)/i.test([m.rating,m.genre,m.category,m.ageRating].join(' ')))return [];
 const poster=picture(m.poster)||picture(m.logo)||picture(m.image)||(/^[\w-]{11}$/.test(m.image)?'https://i.ytimg.com/vi/'+m.image+'/hqdefault.jpg':'');
 const date=v=>/^\d{4}-\d{2}-\d{2}/.test(String(v))?clean(v,10):'';
 return [{id,title,poster,
  aliases:names(m.original,m.originalTitle,m.original_title,m.alternativeTitles,m.titleEs,m.titleLatino,m.aliases),
  directors:names(m.director,m.directors),
  groups:names(m.saga,m.franchise,m.collection,m.belongs_to_collection,m.universe),
  added:date(m.addedAt||m.createdAt||m.dateAdded),release:date(m.releaseDate||m.release_date),
  cast:names(m.cast,m.castNames,m.actors),credits:names(m.director,m.directors,m.genres,m.category,m.original,m.author,m.artist),wide:picture(m.backdrop),year:clean(m.year,8),genre:clean(m.genre||m.network||m.category),country:clean(m.country),summary:clean(m.synopsis||m.description,360)}];
}
const own=['central','music','kids','classics','retro','noir','western','action','terror','comedy','argentino','series','docs','select'];
async function load(ctx,section){
 const asset=async path=>{const r=await ctx.env.ASSETS.fetch(new Request(new URL('/'+path,ctx.request.url)));if(!r.ok)throw Error('asset');return r};
 const json=async path=>(await asset(path)).json();
 if(section==='peliculas'){
  const response=await films(ctx);if(!response.ok)throw Error('catalog');
  // Only match eligible copies of the same work. Keep provider details out of public cards.
  const works=new Map(),cards=[];
  for(const film of (await response.json()).movies){
   const [entry]=card(film);
   if(!entry)continue;
   cards.push(entry);
   const ref=film.tmdbId||film.tmdb_id;
   const name=String(film.originalTitle||film.original||entry.title).toLowerCase().trim();
   const key=ref&&/^\d+$/.test(ref)?'tmdb:'+ref:
    entry.directors.length&&/^\d{4}$/.test(entry.year)?JSON.stringify([name,entry.year,entry.directors.join(',').toLowerCase()]):null;
   if(!key)continue;
   if(!works.has(key))works.set(key,[]);
   works.get(key).push(entry)
  }
  for(const copies of works.values())if(copies.length>1)
   for(const entry of copies)entry.copies=copies.filter(x=>x.id!==entry.id).slice(0,4).map(x=>x.id);
  return cards;
 }
 if(section==='series')return (await json('series-data.json')).series.flatMap(card);
 if(section==='tv'){
  const data=await json('tv-channels.json');
  if(new URL(ctx.request.url).searchParams.get('external')==='1'){
   return data.channels.filter(c=>!c.central&&!c.linear&&!c.driveLoop&&!c.id.startsWith('cm-')&&!/^cinemate\b/i.test(c.name)).flatMap(card)
  }
  const items=own.map((k,i)=>({id:'cm-'+k,name:'CineMATE '+['Central','Music','Infantil','Classics','Retro','Cine negro','Western','Acción','Terror','Comedia','Argentino','Series','Documentales','Selección'][i],logo:'/mate-transparent-icon.webp',country:'Argentina'}));
  return items.concat(data.channels).flatMap(card);
 }
 if(section==='biblioteca'){
  const encoded=await (await asset('lectores-34752.txt')).text();
  const stream=new Blob([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'));
  const [dirs,rows]=await new Response(stream).json();
  return [['book','El Sepulto','Novela'],['comic','El Sepulto','Cómic'],...rows.map(([d,title],i)=>['item-'+i,clean(title),clean(dirs[d][0])])];
 }
 let rows=(await json('collections-data.json')).items.filter(m=>m.section===section&&m.count>0&&(m.video||m.playlist||m.directOk));
 if(section==='infantil'){
  const extra=await json('cartoons-data.json');
  rows=rows.concat(extra.items.filter(m=>m.section==='infantil'&&(m.directOk||m.reference)&&allowedCartoon(m)));
 }
 return [...new Map(rows.flatMap(card).map(c=>[c.id,c])).values()];
}
export async function onRequestGet(ctx){
 const section=new URL(ctx.request.url).searchParams.get('seccion');
 if(!['peliculas','series','infantil','documentales','musica','biblioteca','tv'].includes(section))return new Response(null,{status:400});
 try{
  const data=await load(ctx,section);
  // Preserve the previous response for other clients and cached TV builds.
  if(new URL(ctx.request.url).searchParams.get('v')!=='17'&&section!=='biblioteca'){
   for(const entry of data)for(const key of ['aliases','directors','groups','added','release','copies'])delete entry[key]
  }
  return new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public,max-age=120','X-Content-Type-Options':'nosniff'}});
 }catch{return new Response('[]',{status:503,headers:{'Cache-Control':'no-store'}})}
}
const unavailableMarvel=new Set(["lacartoons-391","lacartoons-211","lacartoons-213","lacartoons-170","lacartoons-390","lacartoons-210"]);
const selectedNickelodeon=new Set(["lacartoons-446","lacartoons-199","lacartoons-370","lacartoons-448","lacartoons-191","lacartoons-445","lacartoons-364","lacartoons-399","lacartoons-367","lacartoons-198","lacartoons-167","lacartoons-454","lacartoons-151","lacartoons-155","lacartoons-138","lacartoons-200","lacartoons-447","lacartoons-154","lacartoons-149"]);
const selectedOtros=new Set(["lacartoons-495","lacartoons-511","lacartoons-508","lacartoons-247","lacartoons-248","lacartoons-499","lacartoons-301","lacartoons-288","lacartoons-506","lacartoons-289","lacartoons-232","lacartoons-246","lacartoons-243","lacartoons-241","lacartoons-430","lacartoons-245","lacartoons-509","lacartoons-504","lacartoons-436","lacartoons-431","lacartoons-505","lacartoons-250","lacartoons-234","lacartoons-429","lacartoons-496","lacartoons-489","lacartoons-331","lacartoons-516","lacartoons-328","lacartoons-326","lacartoons-497","lacartoons-432","lacartoons-507","lacartoons-493","lacartoons-514","lacartoons-434","lacartoons-287","lacartoons-513","lacartoons-302","lacartoons-271","lacartoons-330","lacartoons-235","lacartoons-244","lacartoons-272","lacartoons-273","lacartoons-274","lacartoons-433","lacartoons-324","lacartoons-498","lacartoons-323","lacartoons-392","lacartoons-490","lacartoons-428","lacartoons-327"]);
const selectedWarner=new Set(["lacartoons-230","lacartoons-266","lacartoons-126","lacartoons-228","lacartoons-172","lacartoons-127","lacartoons-134","lacartoons-229","lacartoons-128","lacartoons-427","lacartoons-130","lacartoons-186"]);
function allowedCartoon(m){return m.network==='Marvel'?!unavailableMarvel.has(m.slug):({Nickelodeon:selectedNickelodeon,Otros:selectedOtros,'Warner Channel':selectedWarner})[m.network]?.has(m.slug)}

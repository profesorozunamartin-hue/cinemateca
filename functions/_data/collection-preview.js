import {shareMeta} from './share-preview.js';
const SITE='https://cinemateca.pages.dev';
const art={
 'filosofia-aqui-y-ahora':'/featured/feinmann.webp',
 'borges-por-piglia':'https://www.cadena3.com/admin/playerswf/fotos/ARCHI_896471.jpg',
 'los-maestros-del-pensamiento-tomas-abraham':'/featured/abraham-hero.webp',
 'el-rati-horror-show':'https://aquafilms.com.ar/wp-content/uploads/2014/03/ERHS-400x600.jpg'
};
async function asset(env,path,origin){return env.ASSETS.fetch(new Request(new URL(path,origin)))}
async function read(env,path,origin){const r=await asset(env,path,origin);if(!r.ok)throw Error('Catalog unavailable');return r.json()}
export async function collectionPage(context,section){
 const {request,env}=context,u=new URL(request.url),slug=u.searchParams.get('id')||'';
 let page=await asset(env,'/'+section+'.html',u.origin);
 if(!page.ok)page=await asset(env,'/'+section,u.origin);
 if(!page.ok||!/^[a-z0-9-]{1,150}$/.test(slug))return page;
 try{
  const data=await read(env,'/collections-data.json',u.origin);
  let row=data.items?.find(s=>s.section===section&&s.slug===slug);
  if(!row&&section==='infantil'){const d=await read(env,'/cartoons-data.json',u.origin);row=d.items?.find(s=>s.section===section&&s.slug===slug)}
  if(!row?.title)return page;
  const id=[row.image,row.video,...(row.episodes||[]).map(e=>e.id)].find(x=>/^[\w-]{11}$/.test(x||''));
  const thumbnail=id?'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg':'';
  const title=row.title+' | CineMATE',description=row.synopsis||[row.genre,row.publisher,row.count>1?row.count+' episodios':''].filter(Boolean).join(' · ');
  let image=art[slug]||row.poster||thumbnail;
  if(slug==='debate-foucault-chomsky'){
   try{
    const cover=await asset(env,'/featured/foucault-chomsky-poster.webp',u.origin);
    if(cover.ok&&/^image\//i.test(cover.headers.get('content-type')||''))image='/featured/foucault-chomsky-poster.webp';
   }catch{}
  }
  const url=SITE+'/'+section+'.html?id='+encodeURIComponent(slug)+(u.searchParams.get('v')==='2'?'&v=2':'');
  const html=shareMeta(await page.clone().text(),{title,description,image,url,type:row.count>1?'video.tv_show':'video.other',fallbackImages:[thumbnail]});
  return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'public, max-age=60','X-Content-Type-Options':'nosniff'}});
 }catch{return page}
}

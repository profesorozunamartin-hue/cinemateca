import {tvData,onTV} from './_tv.js';
import {shareMeta} from './_data/share-preview.js';
const SITE='https://cinemateca.pages.dev';
async function asset(env,path,origin){return env.ASSETS.fetch(new Request(new URL(path,origin)))}
export async function onRequestGet(context){
 const {request,env}=context,u=new URL(request.url),slug=u.searchParams.get('id')||'';
 const response=await asset(env,'/serie.html',u.origin);
 const page=response.ok?response:await asset(env,'/serie',u.origin);
 if(!page.ok)return page;
 if(!/^[a-z0-9-]{1,150}$/.test(slug))return page;
 try{
  const catalog=onTV(request)?await tvData(context,'series-data.json'):await asset(env,'/series-data.json',u.origin);
  if(!catalog.ok)return page;
  const data=await catalog.json(),row=data.series?.find(s=>s.slug===slug);
  if(row?.hidden===true&&/^[a-z0-9-]{1,100}$/.test(row.channel||''))return Response.redirect(new URL('/canal/'+row.channel,u.origin).href,302);
  if(!row?.title)return page;
  let description=row.synopsis||'';
  if(!description){try{const local=await asset(env,'/series-synopses.json',u.origin);if(local.ok)description=(await local.json())[slug]||''}catch{}}
  description=description||[row.genre,row.country,row.publisher,row.count+' episodios'].filter(Boolean).join(' · ');
  const html=shareMeta(await page.clone().text(),{title:row.title+' | CineMATE',description,image:row.poster,url:SITE+'/serie.html?id='+encodeURIComponent(slug)+(u.searchParams.get('v')==='2'?'&v=2':''),type:'video.tv_show'});
  return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'public, max-age=60','X-Content-Type-Options':'nosniff'}});
 }catch{return page}
}

import {appendTVChannels} from '../_data/tv-argentina-extra.js';
import {tvTemplate} from '../_studio.js';
import {shareMeta} from '../_data/share-preview.js';
const SITE='https://cinemateca.pages.dev';
const VERSION='1';
async function template(context){
  let response=await context.env.ASSETS.fetch(new URL('/tv.html',context.request.url));
  if(response.status>=300&&response.status<400)response=await context.env.ASSETS.fetch(new URL('/tv',context.request.url));
  if(!response.ok)response=await context.env.ASSETS.fetch(new URL('/tv',context.request.url));
  if(!response.ok)throw Error('TV asset unavailable');
  let source=await response.text();
  const params=new URL(context.request.url).searchParams;
  if(/CineMATE-TV\//.test(context.request.headers.get('User-Agent')||'')||params.get('cmSala')==='1'||params.get('cmPreview')==='1'){
    source=source.replace(/(<script\s+id="tvCatalog"\s+type="application\/json">)([\s\S]*?)(<\/script>)/i,
      (_,open,data,close)=>open+JSON.stringify(appendTVChannels(JSON.parse(data))).replaceAll('<','\\u003c')+close);
  }
  const html=await tvTemplate(context.env,source);
  const match=html.match(/<script\s+id="tvCatalog"\s+type="application\/json">([\s\S]*?)<\/script>/i);
  return {html,channels:match?JSON.parse(match[1]):[]};
}
const pathFor=id=>'/canal/'+encodeURIComponent(id)+'?v='+VERSION;
const logoFor=id=>SITE+'/canal/logo-'+encodeURIComponent(id)+'?v='+VERSION;
async function logo(context,c){
  if(c?.panelLogo&&c.logo)return Response.redirect(c.logo,302);
  if(!c?.logo)return new Response('Logo unavailable',{status:404});
  try{
    const source=new URL(c.logo);
    if(source.protocol!=='https:'||source.username||source.password)throw Error('Invalid logo');
    const r=await fetch(source.href,{redirect:'follow',signal:AbortSignal.timeout(6500),headers:{Accept:'image/png,image/jpeg,image/webp,image/*;q=0.8'}});
    const type=(r.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
    if(!r.ok||!['image/png','image/jpeg','image/webp','image/gif','image/avif','image/svg+xml'].includes(type)||Number(r.headers.get('content-length'))>3000000)throw Error('Logo unavailable');
    const bytes=await r.arrayBuffer();
    if(bytes.byteLength>3000000||!bytes.byteLength)throw Error('Logo size');
    return new Response(bytes,{headers:{'Content-Type':type,'Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'cross-origin'}});
  }catch{return Response.redirect(c.logo,302)}
}
export async function onRequestGet(context){
  const u=new URL(context.request.url),id=String(context.params?.id||u.searchParams.get('canal')||'');
  let data;try{data=await template(context)}catch{return new Response('No se pudo cargar TV en vivo.',{status:503})}
  const {html,channels}=data;
  if(id.startsWith('logo-'))return logo(context,channels.find(c=>c.id===id.slice(5)));
  const c=channels.find(c=>c.id===id);
  const title=c?c.name+' en vivo | CineMATE':'TV en vivo | CineMATE';
  const description=c?'Mirá '+c.name+' en CineMATE. '+[c.country,c.category].filter(Boolean).join(' · ')+'.':'Televisión en vivo, canales argentinos e internacionales.';
  const url=c?SITE+pathFor(c.id):SITE+'/tv';
  const page=shareMeta(html,{title,description,image:c?.logo?logoFor(c.id):SITE+'/cinemate-og-v3.jpg',url,fallbackImages:c?.logo?[c.logo]:[]});
  return new Response(page,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}

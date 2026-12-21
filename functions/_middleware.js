import {authenticateEntry,entryEnabled} from './_entry.js';
import {shareMeta} from './_data/share-preview.js';
import {onRequestGet as readCatalog} from './api/catalog.js';
const SHARE_BOT=/WhatsApp|facebookexternalhit|Facebot|meta-externalagent|meta-externalfetcher/i;
const shareEscape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// A sharing crawler gets an isolated HTML document, never the authenticated player,
// catalog payload, provider link, or any account/session information.
async function movieSharePreview(context,url){
 const raw=url.pathname.slice('/pelicula/'.length),cut=raw.indexOf('--');
 let id='';try{id=cut<0?'':decodeURIComponent(raw.slice(cut+2))}catch{}
 let movie=null,status=404;
 if(id&&id.length<=160){
  try{const response=await readCatalog(context);
   if(!response.ok)status=503;
   else{const payload=await response.json();movie=Array.isArray(payload.movies)?payload.movies.find(m=>String(m.id)===id):null;status=movie?200:404;}
  }catch{status=503}
 }
 const title=movie?String(movie.title)+(movie.year?' ('+movie.year+')':'')+' | CineMATE':'CineMATE';
 const description=movie?String(movie.synopsis||[movie.year,movie.director,movie.genre].filter(Boolean).join(' · ')||'Disponible en CineMATE.'):'Ingresá a CineMATE para explorar el catálogo.';
 const canonical=new URL(url.pathname,url.origin).href;
 const login=new URL('/ingreso.html',url.origin);login.searchParams.set('next',url.pathname+url.search);
 const html=shareMeta('<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>CineMATE</title></head><body><h1>'+shareEscape(title)+'</h1><p>'+shareEscape(description)+'</p><a href="'+shareEscape(login.href)+'">Ingresar a CineMATE</a></body></html>',{title,description,image:movie?.poster||movie?.backdrop,url:canonical,type:movie?'video.movie':'website'});
 return new Response(html,{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Vary':'User-Agent','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'"}});
}
export async function onRequest(context){
 const {request,env,next}=context,url=new URL(request.url),path=url.pathname;
 const tv=request.method==='GET'&&/CineMATE-TV\//.test(request.headers.get('User-Agent')||'');
 // Earlier APKs start at the web home. Only the public TV shell is redirected.
 if(tv&&['/','/index.html','/index'].includes(path)){
  return new Response(null,{status:302,headers:{Location:new URL('/sala-tv',url).href,'Cache-Control':'private, no-store',Vary:'User-Agent'}});
 }
 if(path==='/api/sala'&&request.method==='GET')return next();
 const gated=entryEnabled(env,request.url);
 if(!gated&&!tv)return next();
 // Administration has its own independent credentials; keep public art endpoints available to it.
 if(path==='/descargas/cinemate-tv.apk')return next();
 if(/^\/api\/(?:accounts|admin|poster|backdrop)(?:\/|$)/.test(path)||/^\/(?:admin|ingreso)(?:\.html|\/|$)/.test(path)||path==='/creditos.html'||path==='/creditos')return next();
 const gate=gated?await authenticateEntry(env,request):{ok:true};
 if(!gate.ok){
  if(request.method==='GET'&&/^\/pelicula\/[^/]+$/.test(path)&&SHARE_BOT.test(request.headers.get('User-Agent')||''))return movieSharePreview(context,url);
  if(path.startsWith('/api/')||/\.(?:json|js)$/i.test(path))return new Response(JSON.stringify({ok:false,error:'Ingresá a CineMATE.'}),{status:401,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
  const dest=new URL('/ingreso.html',url.origin);dest.searchParams.set('next',path+url.search);
  return new Response(null,{status:302,headers:{Location:dest.href,'Cache-Control':'no-store'}});
 }
 let response=await next();
 if(tv&&url.searchParams.get('cmSala')==='1'&&/^\/(?:pelicula\/|canal\/|(?:serie|infantil|documentales|musica)(?:\.html)?$)/.test(path)
    &&response.ok&&response.headers.get('Content-Type')?.includes('text/html')){
  response=new HTMLRewriter().on('head',{element(head){
   head.prepend(`<style>
    html:not(.tvReady){background:#101620!important}
    html:not(.tvReady) body{opacity:0!important}
    html:not(.tvReady)::after{content:"CineMATE";position:fixed;inset:0;display:grid;place-items:center;background:#101620;color:#edcf92;font:bold 4vw Georgia;z-index:2147483647}
    html.tvReady .cm-toky-cover{display:none!important}
    html.tvReady #screen>iframe[data-toky-preview]{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:2147483001!important}
    html.tvFailed:not(.tvReady)::after{content:"No se pudo iniciar. Presioná Atrás para volver.";font:2vw Arial}
   </style><script defer src="/tv-stage.js?v=10"></script>`,{html:true});
  }}).transform(response);
 }
 const out=new Response(response.body,response);
 out.headers.set('Cache-Control','private, no-store');
 if(gate.cookie)out.headers.append('Set-Cookie',gate.cookie);
 return out;
}

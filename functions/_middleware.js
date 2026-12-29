import {versioned} from './_web-cache.js';
import {decorate,tvTemplate,live} from './_studio.js';
import {tvData} from './_tv.js';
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
 if(!gated&&!tv)return versioned(request,await next());
 // Administration has its own independent credentials; keep public art endpoints available to it.
 if(path==='/descargas/cinemate-tv.apk'||path==='/r3.apk')return next();
 if(/^\/api\/(?:accounts|admin|poster|backdrop|studio-art)(?:\/|$)/.test(path)||/^\/(?:admin|ingreso)(?:\.html|\/|$)/.test(path)||path==='/creditos.html'||path==='/creditos')return next();
 const gate=gated?await authenticateEntry(env,request):{ok:true};
 if(gate.busy){
  const headers={'Cache-Control':'no-store','Retry-After':'5','Content-Type':'text/plain; charset=utf-8'};
  return new Response('El servicio está ocupado. Volvé a intentar en unos segundos.',{status:503,headers});
 }
 if(!gate.ok){
  if(request.method==='GET'&&/^\/pelicula\/[^/]+$/.test(path)&&SHARE_BOT.test(request.headers.get('User-Agent')||''))return movieSharePreview(context,url);
  if(path.startsWith('/api/')||/\.(?:json|js)$/i.test(path))return new Response(JSON.stringify({ok:false,error:'Ingresá a CineMATE.'}),{status:401,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
  const dest=new URL('/ingreso.html',url.origin);dest.searchParams.set('next',path+url.search);
  return new Response(null,{status:302,headers:{Location:dest.href,'Cache-Control':'no-store'}});
 }
 // Apply the TV data selection only after normal access checks.
 let response;
 if(tv&&['/api/catalog','/series-data.json','/tv-channels.json'].includes(path)){
  try{response=await tvData(context,path.slice(1))}
  catch{return new Response(null,{status:503,headers:{'Cache-Control':'no-store'}})}
 }else response=await next();
 if(request.method==='GET'&&response.ok){
  const file=path.slice(1);
  if(['/tv','/tv.html'].includes(path)){
   const html=await tvTemplate(env,await response.text());
   response=new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private,no-store'}});
  }else if(['/mas-juegos','/mas-juegos.html'].includes(path)){
   const item=(await live(env,'descargas'))[0];
   if(item)response=new HTMLRewriter().on('a[download]',{element(el){el.setAttribute('href',item.url);el.setInnerContent('↓ '+item.title)}}).transform(response);
  }else if((!tv||!['series-data.json','tv-channels.json'].includes(file))&&
    (['series-data.json','tv-channels.json','collections-data.json','cartoons-data.json','retro-catalog-backup.json'].includes(file)||
     (file==='api/retro'&&!url.searchParams.has('rom')&&response.headers.get('content-type')?.includes('json')))){
   const data=await decorate(env,file==='api/retro'?'retro-catalog-backup.json':file,await response.json());
   response=Response.json(data,{headers:{'Cache-Control':'private,max-age=45','X-Content-Type-Options':'nosniff'}});
  }
 }
 if(path.startsWith('/canal/')&&(tv||url.searchParams.get('cmPreview')==='1'||url.searchParams.get('cmSala')==='1')&&response.ok&&response.headers.get('Content-Type')?.includes('text/html')){
  response=new HTMLRewriter().on('script[src^="/tv.js?"]',{element(script){
   script.setAttribute('src','/tv.js?v=20-poll')
  }}).transform(response)
 }
 if(tv&&url.searchParams.get('cmSala')==='1'&&/^\/(?:pelicula\/|canal\/|(?:serie|infantil|documentales|musica)(?:\.html)?$)/.test(path)
    &&response.ok&&response.headers.get('Content-Type')?.includes('text/html')){
  response=new HTMLRewriter().on('script[src^="/continuity.js?"]',{element(script){
   if(path.endsWith('--drive-1ikr2EoLF7NLEZvcN07Zv2Hz03krBf4dw'))script.setAttribute('src','/continuity.js?v=tv-robocop2-1')
  }}).on('head',{element(head){
   head.prepend(`<style>
    html.cm-launching:not(.tvReady)::after{display:none!important}
    html.cm-launching body .cm-tv-playing>.cm-tv-hold{display:none!important}
    html:not(.tvReady){background:#101620!important}
    html:not(.tvReady) body{opacity:0!important}
    html:not(.tvReady)::after{content:"CineMATE";position:fixed;inset:0;display:grid;place-items:center;background:#101620;color:#edcf92;font:bold 4vw Georgia;z-index:2147483647}
    html.tvReady .cm-toky-cover{display:none!important}
    html.tvReady #screen>iframe[data-toky-preview]{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:2147483001!important}
    html.tvFailed:not(.tvReady)::after{content:"No se pudo iniciar. Presioná Atrás para volver.";font:2vw Arial}
    /* Only the TV shell injects this style. Preserve the original button and OK handler. */
    html body #tvTheater #tvFullscreen{display:none!important}
    html body #tvTheater #cmChannelStep{display:grid;grid-template-rows:1fr 1fr;gap:3px;flex:none;height:clamp(48px,8vh,72px);width:clamp(46px,5vw,76px)}
    html body #tvTheater #cmChannelStep button{width:100%!important;height:100%!important;min-height:0!important;padding:0!important;border-radius:9px!important}
    html body #tvTheater #cmChannelStep svg{width:clamp(18px,2.7vh,27px)!important;height:clamp(18px,2.7vh,27px)!important}
    html body #tvTheater #tvMobileChannels svg,
    html body #tvTheater #tvMobileChannels::before,
    html body .cm-tv-provider-entry,html body .cm-native-fallback{display:none!important}
    html body .cm-tv-actions:empty,
    html body .cm-tv-actions:not(:has(>.cm-tv-transport)){display:none!important}
    html.cm-android-tv body #tvTheater button#tvMobileChannels:not([hidden]){
     width:auto!important;min-width:max-content!important;gap:0!important;padding:0!important;
     background:transparent!important;box-shadow:none!important;border:0!important;outline:none!important;color:#f7faf9!important
    }
    html body #tvTheater #tvMobileChannels span{
     display:grid!important;place-items:center;padding:0 1.2vw!important;height:100%;box-sizing:border-box;
     border:1px solid #4a515c!important;border-radius:12px!important;background:#292f39!important;color:#f7faf9!important
    }
    html body #tvTheater #tvMobileChannels:is(:focus-visible,.cm-tv-remote-focus) span{
     box-shadow:0 0 0 2px #e6bd7b!important;border-color:#e6bd7b!important
    }
    html body .cm-tv-playing:has(>.cm-web-title,>.cm-captain-header,>.cm-native-player-title)>.cm-tv-branded-head{display:none!important}
    html body .cm-tv-playing:has(>.cm-captain-controls)>.cm-tv-actions{display:none!important}
    html body .cm-tv-playing.cm-stage-loading>.cm-tv-branded-head{display:none!important}
    html.cm-android-tv body .cm-tv-playing>.cm-tv-actions{top:auto!important;bottom:0!important;right:0!important;left:0!important;justify-content:center;padding:14px;background:#141921}
    html.cm-android-tv body .cm-tv-playing>.cm-tv-branded-head{top:0;left:0;right:0;max-width:none;border-radius:0;background:#141921;border:0;padding:16px}
    html body #tvTheater.cm-stage-loading #tvMedia:not(:empty)::after,
    html body .cm-tv-playing.cm-stage-loading:not(.cm-stage-manual)::after{
     content:"";position:absolute;inset:0;pointer-events:none;background:#101620 url('/mate-transparent-icon.webp') center/8vw auto no-repeat;z-index:2
    }
    html body .cm-tv-playing.cm-stage-loading:not(.cm-stage-manual)::after{
     z-index:45;background-image:url('/mate-transparent-icon.webp'),linear-gradient(#10162099,#101620dd),var(--cm-stage-art,none);
     background-size:8vw auto,cover,cover
    }
    html body .cm-tv-playing.cm-stage-loading>:is(.cm-tv-hold,.player-cover,.cm-episode-mask){z-index:90!important}

    html body #tvTheater.cm-stage-slow #tvMedia:not(:empty)::after,
    html body .cm-tv-playing.cm-stage-slow:not(.cm-stage-manual)::after{
     content:"La reproducción está demorando…";display:grid;place-items:center;color:#f7faf9;font:500 1.6vw Arial;background-position:center 32%
    }
    html body #tvTheater:not(.cm-tv-asleep):not(.tv-controls-hidden) .tv-remote-wrap,
    html body #tvTheater:not(.cm-tv-asleep):not(.tv-controls-hidden) #tvScreen>.cm-tv-topbar{
     opacity:1!important;visibility:visible!important
    }
    html body .cm-tv-playing.cm-stage-manual::before,
    html body .cm-tv-playing.cm-stage-manual::after{
     content:"";position:absolute;inset:0 0 auto;height:12%;background:#141921;pointer-events:none;z-index:44
    }
    html body .cm-tv-playing.cm-stage-manual::after{inset:auto 0 0}
   </style>${path.startsWith('/canal/')?'':'<script src="/tv-launch.js?v=1"></script>'}<script defer src="/tv-stage.js?v=24"></script>`,{html:true});
  }}).transform(response);
 }
 if(!tv)response=await versioned(request,response);
 const out=new Response(response.body,response);
 out.headers.set('Cache-Control','private, no-store');
 if(gate.cookie)out.headers.append('Set-Cookie',gate.cookie);
 return out;
}

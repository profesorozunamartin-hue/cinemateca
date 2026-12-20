import {authenticateEntry,entryEnabled} from './_entry.js';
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

import {tvData,onTV} from '../_tv.js';
import {shareMeta,previewImage} from '../_data/share-preview.js';
import { onRequestGet as catalog } from '../api/catalog.js';
const SITE='https://cinemateca.pages.dev';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function filmPath(m){const slug=String([m.title,m.year].filter(Boolean).join(' ')).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,100).replace(/-+$/,'')||'pelicula';return '/pelicula/'+slug+'--'+encodeURIComponent(String(m.id))}
function snapshotMatches(request,version){
 if(!version||!/^[0-9]+\.[A-Z]{2}\.(?:verified|not-needed|unconfigured)\.[0-9]+$/.test(version)||!/CineMATE-Mobile\//.test(request.headers.get('User-Agent')||''))return false;
 return (request.headers.get('Cookie')||'').split(';').some(x=>x.trim()==='cm_catalog_snapshot='+version);
}
function makePage(template, data, m, fresh=false,compact=false){
 const title=m?m.title+(m.year?' ('+m.year+')':'')+' | CineMATE':'Película no disponible | CineMATE';
 const description=m?String(m.synopsis||[m.year,m.director,m.genre].filter(Boolean).join(' · ')||'Disponible en CineMATE.'):'Consultá el catálogo de CineMATE.';
 const image=previewImage(m?.poster||m?.backdrop);
 const isIsidro=m?.id==='editorial-isidro-velazquez-2010';
 const url=m?SITE+filmPath(m)+(isIsidro?'?v=4':fresh?'?v=2':''):SITE;
 const video=m?.provider==='youtube'?String(m.url||'').match(/[?&]v=([\w-]{11})(?:&|$)/)?.[1]:'';
 const thumb=video?'https://i.ytimg.com/vi/'+video+'/hqdefault.jpg':'';
 const primary=isIsidro?SITE+'/isidro-portada.webp?share=4':m?.poster||m?.backdrop||thumb||image;
 let html=shareMeta(template,{title,description,image:primary,url,type:m?'video.movie':'website',fallbackImages:isIsidro?[]:[m?.backdrop,thumb]});
 if(isIsidro)html=html.replace(/(<meta property="og:image:secure_url"[^>]*>)/, '$1\n<meta property="og:image:type" content="image/webp">\n<meta property="og:image:width" content="1600">\n<meta property="og:image:height" content="900">');
 if(!m)html=html.replace('</head>','<meta name="robots" content="noindex"></head>');
 html=html.replace('<body class="cinema">','<body class="cinema film-detail">');
 // Render the existing branded loader on the first paint of every direct movie URL.
 html=html.replace('<div id="startupSplash" class="startup-splash" role="status" aria-live="polite" hidden>','<div id="startupSplash" class="startup-splash" role="status" aria-live="polite" aria-label="Cargando película">');
 html=html.replace('<p>Preparando la cartelera…</p></div>','<p>Cargando…</p></div><noscript><style>#startupSplash{display:none!important}</style><p>Activá JavaScript para ver la película. <a href="/peliculas">Volver al catálogo</a></p></noscript><script>setTimeout(function(){var s=document.getElementById("startupSplash");if(s&&!s.hidden){var p=s.querySelector("p");if(p){p.textContent="La carga está demorando. ";var a=document.createElement("a");a.href="/peliculas";a.textContent="Volver al catálogo";a.style.color="inherit";p.append(a)}}},30000)</script>');

 if(data){const json=JSON.stringify(data).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');html=html.replace('</body>',()=>'<script type="application/json" id="'+(compact?'filmDetail':'filmCatalog')+'">'+json+'</script></body>')}
 return html;
}
export async function onRequestGet(context){
 const raw=String(context.params.film||''),cut=raw.indexOf('--');
 let id='';try{id=cut<0?'':decodeURIComponent(raw.slice(cut+2))}catch{}
 const asset=await context.env.ASSETS.fetch(new URL('/',context.request.url));
 if(!asset.ok)return new Response('No se pudo cargar CineMATE.',{status:503});
 const template=await asset.text();
 let data=null,m=null,status=503,compact=false;
 if(onTV(context.request)){
  try{
   const result=await (await tvData(context,'api/catalog')).json();
   m=result.movies.find(x=>String(x.id)===id)||null;
   status=m?200:404;
   data={movies:m?[m]:[],catalogVersion:'tv-single'};
  }catch{data={movies:[],catalogVersion:'tv-single'}}
 }else try{const response=await catalog(context);if(response.ok){const version=response.headers.get('X-CineMATE-Catalog-Version')||'';const result=await response.json();if(Array.isArray(result.movies)){m=result.movies.find(x=>String(x.id)===id)||null;status=m?200:404;compact=!!m&&snapshotMatches(context.request,version);data=compact?{movie:m,catalogVersion:version}:{...result,catalogVersion:version}}}}catch{}
 return new Response(makePage(template,data,m,new URL(context.request.url).searchParams.get('v')==='2',compact),{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}

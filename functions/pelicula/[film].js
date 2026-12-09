import {shareMeta,previewImage} from '../_data/share-preview.js';
import { onRequestGet as catalog } from '../api/catalog.js';
const SITE='https://cinemateca.pages.dev';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function filmPath(m){const slug=String([m.title,m.year].filter(Boolean).join(' ')).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,100).replace(/-+$/,'')||'pelicula';return '/pelicula/'+slug+'--'+encodeURIComponent(String(m.id))}
function makePage(template, data, m, fresh=false){
 const title=m?m.title+(m.year?' ('+m.year+')':'')+' | CineMATE':'Película no disponible | CineMATE';
 const description=m?String(m.synopsis||[m.year,m.director,m.genre].filter(Boolean).join(' · ')||'Disponible en CineMATE.'):'Consultá el catálogo de CineMATE.';
 const image=previewImage(m?.poster||m?.backdrop);
 const isIsidro=m?.id==='editorial-isidro-velazquez-2010';
 const url=m?SITE+filmPath(m)+(isIsidro?'?v=3':fresh?'?v=2':''):SITE;
 const video=m?.provider==='youtube'?String(m.url||'').match(/[?&]v=([\w-]{11})(?:&|$)/)?.[1]:'';
 const thumb=video?'https://i.ytimg.com/vi/'+video+'/hqdefault.jpg':'';
 const primary=(isIsidro?m?.backdrop:null)||m?.poster||m?.backdrop||thumb||image;
 let html=shareMeta(template,{title,description,image:primary,url,type:m?'video.movie':'website',fallbackImages:isIsidro?[m?.poster,thumb]:[m?.backdrop,thumb]});
 if(isIsidro&&primary===SITE+'/isidro-portada.webp')html=html.replace(/(<meta property="og:image:secure_url"[^>]*>)/, '$1\n<meta property="og:image:type" content="image/webp">\n<meta property="og:image:width" content="1600">\n<meta property="og:image:height" content="900">');
 if(!m)html=html.replace('</head>','<meta name="robots" content="noindex"></head>');
 html=html.replace('<body class="cinema">','<body class="cinema film-detail">');
 if(data){const json=JSON.stringify(data).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');html=html.replace('</body>',()=>'<script type="application/json" id="filmCatalog">'+json+'</script></body>')}
 return html;
}
export async function onRequestGet(context){
 const raw=String(context.params.film||''),cut=raw.lastIndexOf('--');
 let id='';try{id=cut<0?'':decodeURIComponent(raw.slice(cut+2))}catch{}
 const asset=await context.env.ASSETS.fetch(new URL('/',context.request.url));
 if(!asset.ok)return new Response('No se pudo cargar CineMATE.',{status:503});
 const template=await asset.text();
 let data=null,m=null,status=503;
 try{const response=await catalog(context);if(response.ok){const result=await response.json();if(Array.isArray(result.movies)){data=result;m=result.movies.find(x=>String(x.id)===id)||null;status=m?200:404}}}catch{}
 return new Response(makePage(template,data,m,new URL(context.request.url).searchParams.get('v')==='2'),{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}

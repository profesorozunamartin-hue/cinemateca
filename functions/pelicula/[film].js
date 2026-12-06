import { onRequestGet as catalog } from '../api/catalog.js';
const SITE='https://cinemateca.pages.dev';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function filmPath(m){const slug=String([m.title,m.year].filter(Boolean).join(' ')).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,100).replace(/-+$/,'')||'pelicula';return '/pelicula/'+slug+'--'+encodeURIComponent(String(m.id))}
function imageUrl(m){try{const u=new URL(m.poster);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href}catch{}return SITE+'/cinemate-og-v3.jpg'}
function makePage(template, data, m){
 const title=m?m.title+(m.year?' ('+m.year+')':'')+' | CineMATE':'Película no disponible | CineMATE';
 const description=m?String(m.synopsis||[m.year,m.director,m.genre].filter(Boolean).join(' · ')||'Disponible en CineMATE.').slice(0,300):'Consultá el catálogo de CineMATE.';
 const image=m?imageUrl(m):SITE+'/cinemate-og-v3.jpg';
 const url=m?SITE+filmPath(m):SITE;
 let html=template.replace(/<title>[^<]*<\/title>/,()=>'<title>'+esc(title)+'</title>');
 const tags={'description':description,'og:title':title,'og:description':description,'og:url':url,'og:image':image,'og:image:alt':m?m.title:'CineMATE','twitter:image':image,'og:type':m?'video.movie':'website','twitter:card':m?'summary':'summary_large_image'};
 for(const [name,value] of Object.entries(tags)){html=html.replace(new RegExp('<meta (?:name|property)="'+name+'" content="[^"]*">'),tag=>tag.replace(/content="[^"]*"/,()=> 'content="'+esc(value)+'"'))}
 // Posters may have arbitrary dimensions or formats.
 html=html.replace(/<meta property="og:image:(?:type|width|height)" content="[^"]*">/g,'');
 html=html.replace('</head>','<link rel="canonical" href="'+esc(url)+'">'+(m?'':'<meta name="robots" content="noindex">')+'</head>');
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
 return new Response(makePage(template,data,m),{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}

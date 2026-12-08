const SITE='https://cinemateca.pages.dev';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function previewImage(value){
 try{const u=new URL(String(value||''),SITE);if(value&&u.protocol==='https:'&&!u.username&&!u.password)return u.href}catch{}
 return SITE+'/cinemate-og-v3.jpg';
}
export function shareMeta(html,{title,description,image,url,type='website',fallbackImages=[]}){
 const fullTitle=String(title||'CineMATE').trim(),desc=String(description||'Explorá el catálogo de CineMATE.').replace(/\s+/g,' ').trim().slice(0,300),art=previewImage(image);
 html=html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i,()=>'<title>'+esc(fullTitle)+'</title>');
 // Remove only preview-related meta tags, keeping all layout and player markup.
 html=html.replace(/<meta\b[^>]*>/gi,tag=>{
  const name=tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
  return name&&(name==='description'||name.startsWith('og:')||name.startsWith('twitter:'))?'':tag;
 });
 html=html.replace(/<link\b[^>]*\brel\s*=\s*["']canonical["'][^>]*>/gi,'');
 const og={'og:title':fullTitle,'og:description':desc,'og:type':type,'og:url':url,'og:site_name':'CineMATE','og:locale':'es_AR','og:image':art,'og:image:secure_url':art,'og:image:alt':fullTitle};
 const tw={'twitter:card':'summary_large_image','twitter:title':fullTitle,'twitter:description':desc,'twitter:image':art,'twitter:image:alt':fullTitle};
 const alternatives=[...new Set(fallbackImages.filter(Boolean).map(previewImage))].filter(x=>x!==art&&x!==SITE+'/cinemate-og-v3.jpg').map(x=>'<meta property="og:image" content="'+esc(x)+'">');
 const tags=['<meta name="description" content="'+esc(desc)+'">',...Object.entries(og).map(([k,v])=>'<meta property="'+k+'" content="'+esc(v)+'">'),...alternatives,...Object.entries(tw).map(([k,v])=>'<meta name="'+k+'" content="'+esc(v)+'">'),'<link rel="canonical" href="'+esc(url)+'">'].join('\n');
 return html.replace(/<\/head>/i,()=>tags+'\n</head>');
}

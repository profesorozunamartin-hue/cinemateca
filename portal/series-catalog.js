'use strict';
(()=>{
 const grid=document.getElementById('grid'),status=document.getElementById('seriesStatus'),search=document.getElementById('seriesSearch'),country=document.getElementById('seriesCountry');
 const puntero={slug:'el-puntero',title:'El puntero',country:'Argentina',genre:'Drama político',publisher:'eltrece',count:39,poster:'https://www.eltrecetv.com.ar/resizer/v2/el-puntero-3NHJTBVVRFAIPOOBQ23DCBZ4ZQ.jpg?auth=12fd87f4b69a94f7fe25f1b928cc9a92f68dabdddb254a3cf6ce6c3d8fb94897&width=767'};
 let items=[puntero],loaded=false;
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const artAllowed=url=>url===puntero.poster||/^https:\/\/i\.ytimg\.com\/vi\/[\w-]{11}\/(?:hqdefault|mqdefault)\.jpg$/.test(url||'');
 function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;}
 function card(s){
  const article=node('article','film'),link=node('a','poster'),fallback=node('span','series-fallback',s.title);
  link.href=s.slug==='el-puntero'?'/el-puntero.html':'/serie.html?id='+encodeURIComponent(s.slug);link.setAttribute('aria-label','Ver '+s.title);
  fallback.setAttribute('aria-hidden','true');link.append(fallback);
  if(artAllowed(s.poster)){const img=node('img','series-art');img.alt='';img.loading='lazy';img.decoding='async';img.addEventListener('error',()=>img.remove(),{once:true});img.src=s.poster;link.append(img);}
  const mate=node('img','series-mate');mate.src='/mate-transparent-icon.webp';mate.alt='';link.append(mate);
  const details=node('div','details');details.append(node('h3','',s.title),node('p','',[s.genre,s.country].filter(Boolean).join(' · ')),node('p','',s.count+' episodios'));article.append(link,details);return article;
 }
 function accept(data){
  if(!Array.isArray(data)||data.length<2)return false;
  const map=new Map([[puntero.slug,puntero]]);
  for(const s of data){if(!s||!/^[-a-z0-9]{1,150}$/i.test(s.slug)||typeof s.title!=='string'||!s.title.trim()||!Number.isInteger(s.count)||s.count<1||s.count>2000||map.has(s.slug))continue;map.set(s.slug,s);}
  items=[...map.values()].sort((a,b)=>(a.slug===puntero.slug?-1:b.slug===puntero.slug?1:(a.country==='Argentina'?0:1)-(b.country==='Argentina'?0:1)||a.title.localeCompare(b.title,'es')));
  const chosen=country.value;country.replaceChildren(new Option('Todos los países',''));
  [...new Set(items.map(s=>s.country).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es')).forEach(c=>country.add(new Option(c,c)));
  if([...country.options].some(o=>o.value===chosen))country.value=chosen;
  return true;
 }
 function render(){
  const q=norm(search.value),c=country.value,filtered=items.filter(s=>(!c||s.country===c)&&(!q||norm([s.title,s.genre,s.publisher,s.country].join(' ')).includes(q)));
  const frag=document.createDocumentFragment();for(const s of filtered)frag.append(card(s));grid.replaceChildren(frag);
  if(loaded)status.textContent=filtered.length?filtered.length+' fichas de series y temporadas':'No se encontraron series.';
 }
 search.addEventListener('input',render);country.addEventListener('change',render);
 try{const stored=JSON.parse(localStorage.getItem('cm-series-catalog-v1')||'null');if(stored&&accept(stored)){loaded=true;render();}}catch{}
 async function refresh(){
  try{const response=await fetch('/api/series');if(!response.ok)throw Error();const data=await response.json();if(!accept(data.series))throw Error();loaded=true;render();try{localStorage.setItem('cm-series-catalog-v1',JSON.stringify(data.series));}catch{}}
  catch{if(!loaded){status.replaceChildren(document.createTextNode('No se pudo cargar el catálogo completo. '));const retry=node('button','shelf-all','Reintentar');retry.type='button';retry.onclick=()=>{status.textContent='Cargando series…';refresh();};status.append(retry);}}
 }
 refresh();
})();
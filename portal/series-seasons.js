'use strict';
(()=>{
 const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const overrides={
  'es-mi-sueno-con-guido-kaczka':['ES MI SUEÑO con Guido Kaczka',1],
  'es-mi-sueno-temporada-2-con-guido-kaczka':['ES MI SUEÑO con Guido Kaczka',2],
  'si-lo-se-no-vengo':['Si lo sé no vengo',1,'Primera etapa'],
  'si-lo-se-no-vengo-2o-etapa':['Si lo sé no vengo',2,'Segunda etapa']
 };
 function parse(s){
  if(overrides[s.slug])return overrides[s.slug];
  const title=String(s.title||'');
  let m=title.match(/^(.*?)\s*[.:(–—-]?\s*temporada\s+(\d{1,2})\s*\)?\s*$/i);
  if(!m)m=title.match(/^(.*?)\s*[.:(–—-]?\s*T(\d{1,2})(?:\s*\(\d{4}\))?\s*$/i);
  if(m)return [m[1].trim(),Number(m[2])];
  m=title.match(/^(.*?)\s*\(?\s*(primera|segunda|tercera|cuarta|quinta)\s+temporada\s*\)?$/i);
  if(m)return [m[1].trim(),['primera','segunda','tercera','cuarta','quinta'].indexOf(m[2].toLowerCase())+1];
  return null;
 }
 function families(items){
  const byKey=new Map();
  for(const s of items){
   const p=parse(s);if(!p||!p[0]||!p[1])continue;
   const key=[fold(p[0]),fold(s.country),fold(s.publisher)].join('|');
   if(!byKey.has(key))byKey.set(key,[]);
   byKey.get(key).push({item:s,title:p[0],number:p[1],label:p[2]||'Temporada '+p[1]});
  }
  const out=new Map();
  for(const entries of byKey.values()){
   if(entries.length<2||new Set(entries.map(e=>e.number)).size!==entries.length)continue;
   entries.sort((a,b)=>a.number-b.number);
   const family={title:entries[0].title,entries};
   for(const e of entries)out.set(e.item.slug,family);
  }
  return out;
 }
 function collapse(items){
  const index=families(items),seen=new Set(),out=[];
  for(const item of items){
   const f=index.get(item.slug);
   if(!f){out.push(item);continue}
   const first=f.entries[0].item;
   if(seen.has(first.slug))continue;
   seen.add(first.slug);
   const genre=[...new Set(f.entries.flatMap(e=>String(e.item.genre||'').split(/[,;·|]+/).map(x=>x.trim()).filter(Boolean)))].join(' · ');
   out.push({...first,title:f.title,genre,count:f.entries.reduce((n,e)=>n+e.item.count,0),seasonCount:f.entries.length,seasonSearch:f.entries.map(e=>e.item.title+' '+e.label).join(' ')});
  }
  return out;
 }
 window.CineMATESeasons={families,collapse};
})();

// Produce candidatos para revisión. Nunca modifica las fichas publicadas.
import {appendFileSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {mergeEditorialFilms} from '../functions/_data/editorial-films.js';
import {mergeOkFilms} from '../functions/_data/ok-films-20261223.js';
const key=process.env.TMDB_READ_TOKEN;
const fold=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const missing=m=>!String(m.poster||'').trim()||!String(m.synopsis||'').trim();
const rows=mergeOkFilms(mergeEditorialFilms([])).filter(missing).sort((a,b)=>Number(!!a.poster)-Number(!!b.poster));
const output='revision-fichas.jsonl';
const save=value=>appendFileSync(output,JSON.stringify(value)+'\n');
let api=!!key, next=0;
async function find(m){
 const title=m.original||m.title;
 const params=api?{query:title,language:'es-AR',include_adult:'false'}:{term:m.title,country:'AR',media:'movie',entity:'movie',lang:'es_es',limit:'20'};
 if(api&&m.year)params.year=m.year;
 const url=(api?'https://api.themoviedb.org/3/search/movie?':'https://itunes.apple.com/search?')+new URLSearchParams(params);
 await wait(Math.max(0,next-Date.now()));
 next=Date.now()+(api?350:3400);
 const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(10000),headers:api?{Authorization:'Bearer '+key}:{}});
 if(api&&[401,403].includes(r.status)){api=false;return find(m)}
 if(r.status===429)next=Date.now()+Math.max(60000,Number(r.headers.get('Retry-After'))*1000||0);
 if(!r.ok)throw Error('HTTP '+r.status);
 const names=[m.title,m.original,...(Array.isArray(m.aliases)?m.aliases:[])].map(fold).filter(Boolean);
 const hits=(await r.json()).results.filter(x=>{
   const year=(x.release_date||x.releaseDate||'').slice(0,4);
   if(m.year&&String(m.year)!==year)return false;
   if(x.trackTimeMillis&&m.duration&&Math.abs(x.trackTimeMillis/60000-m.duration)>8)return false;
   return [x.title,x.original_title,x.trackName].some(s=>names.includes(fold(s)));
 });
 if(hits.length!==1)return {status:hits.length?'ambiguo':'sin coincidencia'};
 const x=hits[0];
 const poster=api&&/^\/[\w-]+\.jpg$/.test(x.poster_path)?'https://image.tmdb.org/t/p/w780'+x.poster_path:
 /^https:\/\/is\d+\.mzstatic\.com\//.test(x.artworkUrl100)?x.artworkUrl100.replace('100x100bb','600x600bb'):undefined;
 return {status:m.year?'candidato':'verificar año',fuente:api?'TMDB':'Apple',ref:x.id||x.trackId,
   titulo:x.title||x.trackName,fecha:x.release_date||x.releaseDate,poster:m.poster?undefined:poster,
   sinopsis:m.synopsis?undefined:x.overview||x.longDescription};
}
let count=0,failures=0,candidates=0;
console.log('Fichas pendientes',rows.length);
for(const m of rows){
 const base={id:m.id,title:m.title,year:m.year};
 if(process.argv.includes('--offline')){save(base);continue}
 try{
   const result=await find(m);
   save({...base,...result});
   if(result.poster||result.sinopsis)candidates++;
   failures=0;
 }catch(e){
   save({...base,status:'error de consulta',reason:e.name});
   if(++failures>=10)throw Error('Se detuvo la búsqueda por indisponibilidad del proveedor');
 }
 if(++count%50===0||count===rows.length)console.log({count,candidates});
}

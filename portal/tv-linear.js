'use strict';
(()=>{
 const EPOCH=Date.UTC(2026,0,1,3), byId=new Map(), norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim(), validId=x=>/^[\w-]{11}$/.test(x||'');
 const definitions=[{id:'cm-noir',name:'CineMATE Cine Negro',short:'CM NOIR',category:'Cine Negro',country:'Argentina',linear:true},{id:'cm-kids',name:'CineMATE Infantil',short:'CM KIDS',category:'Infantil',country:'Argentina',linear:true},{id:'cm-docs',name:'CineMATE Documentales',short:'CM DOC',category:'Documentales',country:'Argentina',linear:true},{id:'cm-select',name:'CineMATE Western',short:'CM CINE',category:'Cine',country:'Argentina',linear:true}];
 const fetchJSON=async path=>{try{const r=await fetch(path,{signal:AbortSignal.timeout(10000),cache:'no-cache'});return r.ok?await r.json():null}catch(_){return null}};
 function source(m){try{const u=new URL(m.url);if(u.protocol!=='https:'||u.username||u.password)return null;if(['youtube.com','www.youtube.com','youtu.be'].includes(u.hostname)){const id=u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v')||u.pathname.match(/^\/embed\/([\w-]{11})\/?$/)?.[1];return validId(id)?{video:id}:null}if(u.hostname==='archive.org'&&/^\/download\/.+\.(mp4|webm)$/i.test(u.pathname))return {url:u.href};if(['dropbox.com','www.dropbox.com'].includes(u.hostname)&&/^\/(s|scl\/fi)\//.test(u.pathname)){u.searchParams.delete('dl');u.searchParams.set('raw','1');return {url:u.href}}if(m.linearApproved===true&&/\.(mp4|webm)$/i.test(u.pathname))return {url:u.href}}catch(_){}return null}
 function make(m){const src=source(m),seconds=Number(m.durationSeconds)||Number(m.duration||m.minutes)*60;if(!src||!m.title||!Number.isFinite(seconds)||seconds<30||seconds>43200)return null;return {id:String(m.id||src.video||src.url),title:String(m.title),seconds:Math.round(seconds),genre:norm(m.genre),...src}}
 function approved(m,ids){const lic=norm(m.license);return m.linearApproved===true||m.broadcastAllowed===true||ids.has(String(m.id))||/^(dominio publico|public domain|cc0|creative commons zero)(\b|$)/.test(lic)}
 function build(items){const unique=new Map();for(const p of items)if(p&&!unique.has(p.id))unique.set(p.id,p);return [...unique.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)}
 function isNoir(p){return /cine negro|film noir|neo[ -]?noir|\bnoir\b/.test(p.genre)}
 function isKids(p){return /infantil|\bfamiliar\b|\bpara ninos\b/.test(p.genre)}
 const choices=[['Western',/western|oeste/],['Terror',/terror|horror/],['Drama',/drama/],['Comedia',/comedia/],['Acción',/accion/],['Ciencia ficción',/ciencia ficcion/],['Suspenso',/suspenso|thriller/],['Aventuras',/aventura/]];
 const officialDocs=new Set(['DW Documental','Canal Encuentro','Televisión Pública','Señal Colombia','CONICET Documental']);
 let promise;
 async function load(){const [cat,coll,config]=await Promise.all([fetchJSON('/api/catalog'),fetchJSON('/collections-data.json'),fetchJSON('/tv-linear-programs.json?v=2')]);
 const ids=new Set((config?.approvedMovieIds||[]).map(String)), movies=(Array.isArray(cat?.movies)?cat.movies:[]).filter(m=>approved(m,ids)).map(make).filter(Boolean);
 const curated=(Array.isArray(config?.programs)?config.programs:[]).filter(p=>p.linearApproved===true).map(p=>({channel:p.channel,program:make(p)})).filter(p=>p.program);
 const extra=id=>curated.filter(p=>p.channel===id).map(p=>p.program);
 const docs=(Array.isArray(coll?.items)?coll.items:[]).filter(p=>p.section==='documentales'&&officialDocs.has(p.publisher)&&validId(p.video)&&Number(p.minutes)>0).map(p=>make({id:'yt-'+p.video,title:p.title,genre:'Documental',url:'https://www.youtube.com/watch?v='+p.video,minutes:p.minutes})).filter(Boolean);
 byId.set('cm-noir',build([...movies.filter(isNoir),...extra('cm-noir')]));
 byId.set('cm-kids',build([...movies.filter(isKids),...extra('cm-kids')]));
 byId.set('cm-docs',build([...docs,...movies.filter(p=>/documental/.test(p.genre)),...extra('cm-docs')]));
 const pool=movies.filter(p=>!isNoir(p)&&!isKids(p)&&!/documental/.test(p.genre));
 const ranked=choices.map(([name,re])=>({name,items:pool.filter(p=>re.test(p.genre))})).sort((a,b)=>b.items.length-a.items.length||b.items.reduce((s,p)=>s+p.seconds,0)-a.items.reduce((s,p)=>s+p.seconds,0));
 const best=extra('cm-select').length?{name:'Western',items:pool.filter(p=>/western|oeste/.test(p.genre))}:ranked[0];if(best?.items.length){definitions[3].name='CineMATE '+best.name;definitions[3].category=best.name}
 byId.set('cm-select',build([...(best?.items||[]),...extra('cm-select')]));
 return definitions;
 }
 function ready(){return promise||(promise=load().catch(()=>definitions))}
 function at(id,now=Date.now()){const list=byId.get(id)||[];const total=list.reduce((s,p)=>s+p.seconds*1000,0);if(!total)return null;let pos=((now-EPOCH)%total+total)%total;let i=0;for(;i<list.length-1&&pos>=list[i].seconds*1000;i++)pos-=list[i].seconds*1000;const p=list[i],start=now-pos,end=start+p.seconds*1000;return {program:p,start,end,offset:pos/1000,next:list[(i+1)%list.length],nextEnd:end+list[(i+1)%list.length].seconds*1000}}
 window.CineMATELinear={definitions,ready,at};
})();

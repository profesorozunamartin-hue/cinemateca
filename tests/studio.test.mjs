import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decorate,live,studio,tvTemplate} from '../functions/_studio.js';
import {compactSeries} from '../functions/api/series-index.js';
import {allowed} from '../functions/_tv.js';
const original={slug:'demo',title:'Original',directEpisodes:true,episodes:[{id:'abcdefghijk',minutes:24}],count:1};
function fixture(){
 const map=new Map();
 const env={RETRO_BUCKET:{get:async k=>map.get(k),put:async(k,v)=>{map.set(k,{httpEtag:'"1"',json:async()=>JSON.parse(v)});return true}},ASSETS:{fetch:async()=>Response.json({series:[original],items:[],games:[],channels:[]})}};
 const run=async(section,payload)=>studio(env,new Request('https://example.org/api/admin'),{section,...payload},data=>data);
 return {env,run};
}
test('Un borrador no cambia la ficha publicada. Se preservan los episodios y las revisiones.',async()=>{
 const {env,run}=fixture(),read=async()=>(await decorate(env,'series-data.json',{series:[original]})).series;
 const edit={op:'save',id:'demo',fields:{title:'Nueva',poster:'https://example.org/cover.jpg'},revision:'0'};
 const d=await run('series',edit);
 assert.deepEqual(await read(),[original]);
 await assert.rejects(()=>run('series',edit),e=>e.status===409);
 const p=await run('series',{...edit,publish:true,revision:d.revision});
 const [row]=await read();assert.equal(row.title,'Nueva');assert.deepEqual(row.episodes,original.episodes);
 await run('series',{op:'restore',id:'demo',revision:p.revision});assert.deepEqual(await read(),[original]);
});
test('Temporadas, fuentes y restricción de Drive en TV',async()=>{
 const {env,run}=fixture();
 await run('series',{op:'save',revision:'0',publish:true,fields:{title:'Serie Temporada 2',provider:'drive',episodes:[{id:'a'.repeat(26),title:'Inicio',minutes:15}]}});
 const data=await decorate(env,'series-data.json',{series:[original]});
 assert.equal(compactSeries(data,true).series[0].episodeIndexValid,true);
 assert.equal(allowed(data.series[0]),false);assert.ok(allowed(original));
});
test('Aislamiento de catálogos y rechazo de enlaces inseguros',async()=>{
 const {env,run}=fixture();
 for(const section of ['infantil','documentales','musica'])await run(section,{op:'save',revision:'0',publish:true,fields:{title:section,episodes:[{id:'abcdefghijk',title:'Inicio',minutes:5}]}});
 assert.equal((await decorate(env,'collections-data.json',{items:[]})).items.length,3);
 assert.equal((await decorate(env,'cartoons-data.json',{items:[]})).items.length,0);
 await assert.rejects(run('tv',{op:'save',revision:'0',publish:true,fields:{title:'Canal',poster:'javascript:void(0)',video:'abcdefghijk'}}));
 await run('tv',{op:'save',revision:'0',publish:true,fields:{title:'Canal',video:'abcdefghijk'}});
 assert.match(await tvTemplate(env,'<script id="tvCatalog" type="application/json">[]</script>'),/"name":"Canal"/);
 assert.equal((await live(env,'juegos')).length,0);
});

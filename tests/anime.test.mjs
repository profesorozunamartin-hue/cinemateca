import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {onRequestGet} from '../functions/api/sala.js';
import {prepareBase} from '../functions/api/catalog.js';
const read=name=>readFileSync(new URL('../portal/'+name,import.meta.url),'utf8');
const window={};
runInNewContext(read('discover.js'),{window});
const {childAnime,info,groups}=window.CMDiscover;
const anime=m=>info(m).labels.has('Anime');
test('Anime conserva las películas etiquetadas en un único grupo',()=>{
 const movies=prepareBase([]);
 const rows=groups(movies).filter(g=>g.label==='Anime');
 assert.equal(rows.length,1);
 const tagged=movies.filter(m=>/anime/i.test(m.genre));
 console.log(tagged.length,rows[0].items.length);
 assert(tagged.length>0 && tagged.every(m=>rows[0].items.includes(m)));
});
test('Infantil solo incorpora fichas seleccionadas y visibles',()=>{
 const items=['collections','cartoons'].flatMap(k=>JSON.parse(read(k+'-data.json')).items);
 const chosen=items.filter(childAnime);
 assert.equal(chosen.length,14);
 assert(chosen.every(anime));
 for(const props of [{hidden:true},{adult:true},{minAge:18},{rating:'18+'},{slug:'otro',genre:'Anime'}])
 assert(!anime({...chosen[0],...props}));
});
for(const section of ['series','infantil'])test('Anime en TV '+section,async()=>{
 const response=await onRequestGet({request:new Request('https://cinemateca.pages.dev/api/sala?v=17&seccion='+section),env:{ASSETS:{fetch:async r=>Response.json(JSON.parse(read(new URL(r.url).pathname.slice(1))))}},waitUntil(){}});
 assert.equal(response.status,200);
 const rows=(await response.json()).map(m=>({...m,section})).filter(anime);
 console.log(section,rows.map(m=>m.id));
 assert.equal(rows.length,section==='infantil'?14:1);
 assert.equal(new Set(rows.map(m=>m.id)).size,rows.length);
});

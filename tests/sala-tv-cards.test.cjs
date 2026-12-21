'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 // Run the real card serializer with a local catalog in place of the upstream API.
 const source=fs.readFileSync(path.join(__dirname,'../functions/api/sala.js'),'utf8')
  .replace("import {onRequestGet as films} from './catalog.js';","const films=ctx=>Response.json({movies:ctx.movies});");
 const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 const film={title:'Fuego contra fuego',originalTitle:'Heat',year:'1995',director:'Michael Mann',cast:[{name:'Al Pacino'}],video:'https://example.invalid/private.mp4',provider:'test'};
 const movies=[{...film,id:'a'},{...film,id:'b'},{...film,id:'c',hidden:true},{...film,id:'d',minAge:18},{...film,id:'e',year:'2002'},{...film,id:'f',director:'Otro'}];
 const read=async v=>(await onRequestGet({request:new Request('https://example.org/api/sala?v='+v+'&seccion=peliculas'),movies})).json();
 const rows=await read(17);
 assert.deepEqual(rows.map(m=>m.id),['a','b','e','f']);
 assert.deepEqual(rows[0].copies,['b']);
 assert.deepEqual(rows[1].copies,['a']);
 assert.equal(rows[2].copies,undefined);
 assert.equal(rows[3].copies,undefined);
 assert.deepEqual(rows[0].aliases,['Heat']);
 assert.deepEqual(rows[0].directors,['Michael Mann']);
 assert.deepEqual(rows[0].cast,['Al Pacino']);
 assert(!JSON.stringify(rows).includes('private.mp4'));
 assert(!rows.some(m=>'video' in m||'provider' in m));
 assert(!(await read(12)).some(m=>'copies' in m||'aliases' in m));
 console.log('PASS eligible copies only, metadata, playback URL isolation, legacy schema')
})().catch(e=>{console.error(String(e));process.exitCode=1});

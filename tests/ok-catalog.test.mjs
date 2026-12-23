import test from 'node:test';
import assert from 'node:assert/strict';
import {rows,mergeOkFilms} from '../functions/_data/ok-films-20261223.js';
import {allowed} from '../functions/_tv.js';
import {onRequestGet} from '../functions/api/ok-info.js';

const [video,title,year]=rows[0];
const url='https://ok.ru/video/'+video;
test('El lote no duplica videos ni incrementa la deuda histórica de fichas',()=>{
  assert.equal(new Set(rows.map(r=>r[0])).size,rows.length);
  const films=mergeOkFilms([]);
  assert.equal(films.length,rows.length);
  const pending=films.filter(m=>!m.poster||!m.synopsis);
  assert.ok(pending.length<=3605);
  for(const m of films.slice(3649)){
    assert.ok(m.genre&&m.duration&&m.synopsis&&/^https:\/\//.test(m.poster));
  }
  assert.equal(mergeOkFilms(films).length,films.length);
});
test('Drive pasa a OK antes del filtro TV, conserva identidad y respeta otro año',()=>{
  const old={id:'original',title,year,provider:'drive',driveId:'d',url:'https://drive.google.com/file/d/d',poster:'https://example.org/a.jpg'};
  const remake={...old,id:'remake',year:'2025'};
  const [film,other]=mergeOkFilms([old,remake]);
  assert.equal(film.id,old.id);
  assert.ok(film.synopsis);
  assert.equal(film.imdbId,'tt0349683');
  assert.equal(film.poster,old.poster);
  assert.equal(film.url,url);
  assert.equal(film.provider,'okru');
  assert.equal(allowed(film),true);
  assert.equal(allowed(old),false);
  assert.deepEqual(remake,other);
  assert.equal(allowed(other),false);
});
test('Sin evidencia de mejora se mantiene el OK anterior',()=>{
  const current={id:'a',title,year,url:'https://ok.ru/video/123',provider:'okru'};
  assert.deepEqual(mergeOkFilms([current])[0],current);
});
test('Metadatos por ID conocido, coincidencia exacta y respaldo de video restringido',async t=>{
  const saved=['fetch','caches','HTMLRewriter'].map(k=>[k,globalThis[k]]);
  t.after(()=>{for(const [k,v] of saved)if(v===undefined)delete globalThis[k];else globalThis[k]=v});
  globalThis.caches={default:{match:async()=>null,put:async()=>{}}};
  const get=id=>onRequestGet({env:{},request:new Request('https://example.org/api/ok-info?id='+id),waitUntil(){}});
  assert.equal((await get('unknown')).status,404);
  let image='https://i.mycdn.me/i?r=abc',match=true;
  globalThis.HTMLRewriter=class{
    on(_,handler){this.handler=handler;return this}
    transform(r){this.handler.element({getAttribute:()=>image});return r}
  };
  globalThis.fetch=async address=>{
    if(address===url)return new Response('meta',{headers:{'Content-Type':'text/html'}});
    assert.ok(address.startsWith('https://itunes.apple.com/search?'));
    return Response.json({results:[{trackName:title,releaseDate:match?year:'1900',artworkUrl100:'https://is1.mzstatic.com/art/100x100bb.jpg',longDescription:'Ficha'}]});
  };
  assert.equal((await (await get(video)).json()).poster,'https://is1.mzstatic.com/art/600x600bb.jpg');
  match=false;
  assert.deepEqual(await (await get(video)).json(),{poster:image,preview:true});
  image='https://mycdn.me.example.org/i';
  assert.deepEqual(await (await get(video)).json(),{});
});

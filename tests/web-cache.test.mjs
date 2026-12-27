import test from 'node:test';
import assert from 'node:assert/strict';
import {versioned} from '../functions/_web-cache.js';

const check=(path,tag='new')=>new Request('https://example.org/'+path,{headers:{'X-CM-Check':tag}});
test('La versión depende del contenido, no del reloj ni de la renovación de la sesión',async()=>{
 const data={movies:[{id:1,title:'A'}]};
 const first=await versioned(check('api/catalog'),Response.json(data));
 const tag=first.headers.get('X-CM-Content');
 assert.match(tag,/^[0-9a-f]{64}$/);
 assert.deepEqual(await first.json(),data);
 const again=await versioned(check('api/catalog',tag),Response.json(data,{headers:{'X-CineMATE-Catalog-Version':'later'}}));
 assert.equal(again.status,204);assert.equal(await again.text(),'');
 data.movies[0].title='B';
 const updated=await versioned(check('api/catalog',tag),Response.json(data));
 assert.notEqual(updated.headers.get('X-CM-Content'),tag);
 assert.deepEqual(await updated.json(),data);
});
test('Sin cambios sobre TV, sesiones, errores, HTML o clientes anteriores',async()=>{
 const data=Response.json({items:[]});
 for(const path of ['api/accounts','api/sala','api/series-index?channel=uno','api/admin','api/poster','radios.js'])
  assert.equal(await versioned(check(path),data),data);
 const denied=Response.json({error:true},{status:401}),html=new Response('Ingresá');
 for(const response of [denied,html])assert.equal(await versioned(check('api/catalog'),response),response);
 assert.equal(await versioned(new Request('https://example.org/api/catalog'),data),data);
});

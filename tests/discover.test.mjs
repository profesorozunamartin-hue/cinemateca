import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const window={};
runInNewContext(readFileSync(new URL('../portal/discover.js',import.meta.url),'utf8'),{window});
const {info,groups}=window.CMDiscover;
test('Colecciones, alias y controles de falsos positivos',()=>{
 for(const [title,label] of [['Batman','DC'],['Iron Man 2','Marvel'],['Naruto','Anime'],['Thor','Superhéroes'],['Toy Story','Pixar']])assert(info({title}).labels.has(label));
 assert(!info({title:'The Joker Is Wild'}).labels.has('DC'));
 assert(!info({title:'El Todopoderoso Thor'}).labels.has('Marvel'));
 assert(info({genre:'Animación',country:'Japón'}).labels.has('Anime'));
 assert(!info({genre:'Animación',country:'Argentina'}).labels.has('Anime'));
 assert(info({country:'Corea del Sur'}).keywords.includes('coreanas'));
});
test('Las colecciones no alteran el orden de origen ni inventan notas',()=>{
 const a=Object.freeze({title:'Batman',year:2022,order:2,genre:'Colección Especial'}),
 b=Object.freeze({title:'Otra',genre:'Colección Especial',order:1,featured:true}),
 c=Object.freeze({title:'Otra más',vote_average:8,vote_count:500});
 const list=Object.freeze([a,b,c]);
 const group=label=>groups(list).find(g=>g.label===label).items;
 assert.equal(group('Colección Especial')[0],b);
 assert.equal(group('Lo mejor de CineMATE')[0],b);
 assert.equal(group('Las mejor valoradas').length,1);
 assert.equal(group('Las mejor valoradas')[0],c);
 assert.equal(groups([]).length,0);
});
test('Conserva reparto y dirección y distingue nuevas versiones',()=>{
 const people=info({title:'Casablanca',year:1942,cast:[{name:'Ingrid Bergman'}],castNames:['Peter Lorre'],directors:['Michael Curtiz']}).people;
 for(const name of ['Ingrid Bergman','Peter Lorre','Michael Curtiz','Humphrey Bogart'])assert(people.includes(name));
 assert.equal(info({title:'Casablanca',year:2026}).people.length,0);
});

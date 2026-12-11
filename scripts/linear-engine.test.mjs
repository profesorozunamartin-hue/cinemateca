import assert from 'node:assert/strict';
import {plan,at,replacement,DAY} from './linear-engine.mjs';
const from=Date.UTC(2026,11,14,3);
const eps=Array.from({length:20},(_,i)=>({id:'e'+i,title:'Episodio '+(i+1),kind:'episode',seriesId:'test',season:1,episode:i+1,seconds:1200,video:'A'+String(i).padStart(10,'0'),approved:true}));
const films=Array.from({length:45},(_,i)=>({id:'f'+i,title:'Película '+i,kind:'film',genre:'Western',seconds:3600,video:'B'+String(i).padStart(10,'0'),approved:true}));
const ad={id:'ad',title:'Anuncio',kind:'ad',seconds:30,video:'C0000000000',approved:true,commercialApproved:true};
const config={id:'test',horizonDays:14,noRepeatDays:14,allowAds:true,rules:[{id:'novela',mode:'series',days:[1,2,3,4,5],start:'19:00',end:'20:00',seriesIds:['test']},{id:'cine',mode:'random',days:[0,1,2,3,4,5,6],start:'14:00',end:'15:00',genres:['Western']}]};
const inventory=[...eps,...films,ad],make=(opts={})=>plan({config,inventory,from,...opts}),p=make(),seq=x=>x.rows.filter(r=>r.program?.seriesId).map(r=>r.program.episode);
assert.deepEqual(seq(p),[1,2,3,4,5,6,7,8,9,10]);
assert.equal(p.rows[0].start,from);assert.equal(p.rows.at(-1).end,from+14*DAY);
assert(p.rows.every((r,i)=>i===0||r.start===p.rows[i-1].end));
assert.deepEqual(p,make({inventory:[...inventory].reverse()}));
const scheduled=p.rows.filter(r=>r.program?.kind==='film');assert.equal(new Set(scheduled.map(r=>r.program.id)).size,scheduled.length);
assert(p.rows.every(r=>r.program?.kind!=='ad'));
assert.equal(at(p,scheduled[0].start).id,scheduled[0].id);
assert.equal(replacement(p.rows.find(r=>r.program?.seriesId)),null);
assert.deepEqual(seq(make({checks:{e0:{status:'blocked'}}})),[]);
assert.deepEqual(seq(make({state:p,checks:{e0:{status:'blocked'}}})),[]);
const first=p.rows.find(r=>r.program?.seriesId);
assert.deepEqual(seq(make({state:p,now:first.end+1,outcomes:{[first.id]:'missed'}})),[1,1,2,3,4,5,6,7,8,9]);
assert.deepEqual(seq(make({state:p,from:from+7*DAY,now:from+7*DAY})),[6,7,8,9,10,11,12,13,14,15]);
assert.throws(()=>make({config:{...config,rules:[...config.rules,{...config.rules[0],id:'overlap'}]}}));
assert.throws(()=>make({inventory:inventory.filter(p=>p.id!=='e1')}));
console.log('Comprobaciones: secuencia, continuidad, determinismo, sin repetición, publicidad, reemplazos, bloqueo, recuperación, segunda semana y solapamientos.');

// Editorial priority beats decade preference, preserves eligibility and applies to reserves.
const editorialFilms=[{id:'excellent',title:'Obra reconocida',kind:'film',year:1950,genre:'Western',seconds:3600,video:'Q0000000001',approved:true},{id:'unknown',title:'Sin revisar',kind:'film',year:1990,genre:'Western',seconds:3600,video:'Q0000000002',approved:true},{id:'excluded',title:'Excluida',kind:'film',year:1990,genre:'Western',seconds:3600,video:'Q0000000003',approved:true}];
const editorialConfig={id:'editorial',horizonDays:1,scheduleRevision:2,rules:[{id:'central-test',mode:'random',days:[0,1,2,3,4,5,6],start:'20:00',end:'22:00',kinds:['film'],genres:['Western'],preferYears:[1980,1999]}],editorialQuality:{excellent:{tier:3},excluded:{tier:-1}}};
const editorialPlan=plan({config:editorialConfig,inventory:editorialFilms,from});
const editorialRows=editorialPlan.rows.filter(r=>r.program);
assert.deepEqual(editorialRows.map(r=>r.program.id),['excellent','unknown']);
assert.deepEqual(editorialRows[0].reserves.map(p=>p.id),['unknown']);
assert(!editorialRows.some(r=>r.reserves.some(p=>p.id==='excluded')));

// The best eligible movie is reserved for its flagship slot, not spent earlier.
const primeConfig={...editorialConfig,editorialPrimeReservation:true,rules:[{id:'morning',mode:'random',days:[0,1,2,3,4,5,6],start:'10:00',end:'11:00',kinds:['film'],genres:['Western']},{...editorialConfig.rules[0],maxPrograms:1}]};
const primePlan=plan({config:primeConfig,inventory:editorialFilms,from});
assert.equal(primePlan.rows.find(r=>r.ruleId==='morning'&&r.program)?.program.id,'unknown');
assert.equal(primePlan.rows.find(r=>r.ruleId==='central-test'&&r.program)?.program.id,'excellent');
assert(!primePlan.rows.some(r=>r.ruleId==='morning'&&r.reserves.some(p=>p.id==='excellent')));

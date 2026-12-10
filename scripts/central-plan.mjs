import fs from 'node:fs/promises';
import {plan,dayStart,DAY} from './linear-engine.mjs';
const read=async(p,optional=false)=>{try{return JSON.parse(await fs.readFile(p,'utf8'))}catch(e){if(optional&&e.code==='ENOENT')return {};throw e}};
const write=async(p,v)=>fs.writeFile(p,JSON.stringify(v,null,2)+'\n');
const config=await read('config/central-channel.json');
if(!config.enabled){console.log('Motor preparado. Central conserva el piloto hasta que se autorice la activación.');process.exit(0)}
const now=Date.now(),state=await read('config/central-state.json',true),health=await read('portal/central-health.json',true),outcomes=await read('config/central-outcomes.json',true);
const inventory=(await read('config/central-inventory.json')).programs;
if(!inventory?.some(p=>p.approved===true)||!config.rules?.length)throw Error('No se publica una grilla sin inventario y reglas aprobadas');
const activation=Date.parse(config.activationDate+'T00:00:00-03:00');
if(!/^\d{4}-\d{2}-\d{2}$/.test(config.activationDate||'')||!Number.isFinite(activation)||activation!==dayStart(activation))throw Error('Fecha de activación inválida');
const from=Math.max(activation,dayStart(now));
if(!state.rows?.length&&activation<dayStart(now))throw Error('Primera publicación requiere fecha de activación de hoy o posterior');
const autoMissed={...(state.autoMissed||{})};
for(const r of state.rows||[]){if(r.program?.seriesId&&r.start<=now&&now<r.end&&health.checks?.[r.program.id]?.status==='blocked')autoMissed[r.id]='missed'}
const result=plan({config,inventory,checks:health.checks||{},state,from,now,outcomes:{...autoMissed,...(outcomes.slots||{})}});
result.autoMissed=autoMissed;
const publicPlan={version:result.version,channel:result.channel,from:result.from,to:result.to,rows:result.rows};
await write('config/central-state.json',result);
await write('portal/central-plan.json',publicPlan);
console.log('Grilla publicada: '+result.rows.length+' espacios, '+result.incidents.length+' incidencias de planificación. La historia indica espacios transcurridos, no espectadores o reproducción certificada.');

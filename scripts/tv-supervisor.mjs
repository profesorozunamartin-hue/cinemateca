import {readFile,writeFile} from 'node:fs/promises';
import {inspectChannel} from '../functions/_data/tv-supervisor.js';
const data=JSON.parse(await readFile(new URL('../portal/tv-channels.json',import.meta.url),'utf8'));
const channels=data.channels.filter(c=>c.id!=='magic-kids'&&!c.hls&&!c.linear);
const results={};let index=0;
await Promise.all(Array.from({length:5},async()=>{
 while(index<channels.length){const c=channels[index++];results[c.id]=await inspectChannel(c);}
}));
const ordered=Object.fromEntries(channels.map(c=>[c.id,results[c.id]]));
await writeFile(new URL('../portal/tv-supervisor.json',import.meta.url),JSON.stringify({checkedAt:new Date().toISOString(),channels:ordered},null,2)+'\n');
console.log('Channels checked:',channels.length, Object.values(ordered).reduce((a,x)=>(a[x.status]=(a[x.status]||0)+1,a),{}));

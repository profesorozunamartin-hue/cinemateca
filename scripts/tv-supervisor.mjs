import {readFile,writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile);
import {inspectChannel,visibilityFor} from '../functions/_data/tv-supervisor.js';
const data=JSON.parse(await readFile(new URL('../portal/tv-channels.json',import.meta.url),'utf8'));
let previous={};try{previous=JSON.parse(await readFile(new URL('../portal/tv-supervisor.json',import.meta.url),'utf8')).channels||{}}catch{}
const channels=data.channels.filter(c=>c.id!=='magic-kids'&&!c.hls&&!c.linear);

const validVideo=x=>/^[A-Za-z0-9_-]{11}$/.test(x||'');
const validChannel=x=>/^UC[A-Za-z0-9_-]{22}$/.test(x||'');
async function metadata(url,flat=false){
 const {stdout}=await exec('yt-dlp',['--skip-download','--no-warnings','--ignore-no-formats-error',...(flat?['--flat-playlist','--playlist-end','5']:['--no-playlist']),'--dump-single-json',url],{timeout:30000,maxBuffer:4*1024*1024});
 return JSON.parse(stdout);
}
function fromMetadata(c,m){
 const row={status:'unknown',checkedAt:new Date().toISOString()};
 if(!validVideo(m?.id)||(validChannel(c.channel)?m.channel_id!==c.channel:m.id!==c.video))return row;
 if(m.playable_in_embed===false)return {...row,status:'embedding_disabled',video:m.id};
 const start=Number(m.release_timestamp)*1000;
 if(m.live_status==='is_upcoming'&&Number.isFinite(start)&&start>Date.now())return {...row,status:'upcoming',nextAt:new Date(start).toISOString()};
 if(m.live_status==='is_live')return {...row,status:'live_metadata',video:m.id,channelId:m.channel_id,...(m.playable_in_embed===true?{embeddable:true}:{})};
 if(['was_live','post_live'].includes(m.live_status))return {...row,status:'ended'};
 return row;
}
async function secondary(c,primary){
 let result=primary;
 if(!['unknown','ended','offline','embedding_disabled'].includes(primary.status)&&!(primary.status==='live_metadata'&&primary.embeddable!==true))return primary;
 const channel=validChannel(c.channel)?c.channel:null;
 const url=channel?'https://www.youtube.com/channel/'+channel+'/live':validVideo(c.video)?'https://www.youtube.com/watch?v='+c.video:null;
 if(!url)return primary;
 try{const x=fromMetadata(c,await metadata(url));if(x.status!=='unknown'&&(primary.status!=='embedding_disabled'||x.embeddable===true||x.status==='embedding_disabled'))result=x}catch{}
 if(channel&&['hiox-gelatina','hiox-urbana','pocoyo'].includes(c.id)&&['unknown','ended','offline','embedding_disabled'].includes(result.status)){
  try{
   const list=await metadata('https://www.youtube.com/channel/'+channel+'/streams',true);
   for(const item of (list.entries||[]).filter(x=>x&&validVideo(x.id)&&!['was_live','not_live','post_live'].includes(x.live_status)).slice(0,3)){
    try{const x=fromMetadata(c,await metadata('https://www.youtube.com/watch?v='+item.id));if(['live_metadata','upcoming'].includes(x.status))return x}catch{}
   }
  }catch{}
 }
 return result;
}

const results={};let index=0;
await Promise.all(Array.from({length:5},async()=>{
 while(index<channels.length){const c=channels[index++];results[c.id]=await secondary(c,await inspectChannel(c));}
}));
const ordered=Object.fromEntries(channels.map(c=>[c.id,{...results[c.id],visibility:visibilityFor(results[c.id],previous[c.id]?.visibility)}]));
await writeFile(new URL('../portal/tv-supervisor.json',import.meta.url),JSON.stringify({checkedAt:new Date().toISOString(),channels:ordered},null,2)+'\n');
console.log('Channels checked:',channels.length, Object.values(ordered).reduce((a,x)=>(a[x.status]=(a[x.status]||0)+1,a),{}));

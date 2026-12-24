// Private binding only. Never persist request bodies, profiles or session values.
import {upstream} from '../../functions/_account-service.js';
const maxBatch=100,wait=70,capacity=1200;
export default {fetch(){return new Response(null,{status:404})}};
const busy=()=>Response.json({ok:false,error:'Servicio ocupado. Volvé a intentar.'},{status:503});
export class TVAccounts {
 constructor(ctx,env){
  this.env=env;
  this.queue=[];
  this.active=0;
  this.timer=null;
 }
 async fetch(request){
  if(request.method!=='POST'||new URL(request.url).pathname!=='/check')return new Response(null,{status:404});
  const item=await request.json();
  if(!['salt','login','me'].includes(item.action)||!item.client)return new Response(null,{status:400});
  if(this.queue.length>=capacity){console.warn('tv_accounts_full');return busy()}
  return new Promise(resolve=>{
   this.queue.push({item,resolve,at:Date.now()});
   this.schedule();
  });
 }
 schedule(){
  if(!this.queue.length||this.active>=2)return;
  if(this.timer!==null)clearTimeout(this.timer);
  const delay=this.queue.length>=maxBatch?0:Math.max(0,wait+this.queue[0].at-Date.now());
  this.timer=setTimeout(()=>{this.timer=null;void this.flush()},delay);
 }
 async flush(){
  const now=Date.now();
  let expired=0;
  while(this.queue.length&&now-this.queue[0].at>12000){
   this.queue.shift().resolve(busy());
   expired++;
  }
  if(expired)console.warn('tv_accounts_expired',{count:expired});
  if(!this.queue.length)return;
  const group=this.queue.splice(0,maxBatch);
  this.active++;
  this.schedule();
  try{
   const endpoint=new URL(this.env.CINEMATE_ACCOUNTS_URL);
   if(endpoint.origin!=='https://script.google.com'||!/^\/macros\/s\/[\w-]+\/exec$/.test(endpoint.pathname)||!this.env.CINEMATE_ACCOUNTS_SECRET)throw Error();
   const result=await upstream(endpoint,{action:'tvBatch',secret:this.env.CINEMATE_ACCOUNTS_SECRET,items:group.map(x=>x.item)},AbortSignal.timeout(15500-(now-group[0].at)));
   if(!result.ok||result.results?.length!==group.length)throw Error();
   const responses=result.results.map((row,i)=>{
    if(row.index!==i||typeof row.data?.ok!=='boolean')throw Error();
    return Response.json(row.data,{headers:{'Cache-Control':'no-store'}});
   });
   group.forEach((x,i)=>x.resolve(responses[i]));
   const failed=result.results.filter(row=>!row.data.ok).length;
   if(failed||now-group[0].at>2000||Date.now()-now>4000)
    console.warn('tv_accounts_slow_or_failed',{count:group.length,failed,delay:now-group[0].at,ms:Date.now()-now});
  }catch{
   console.error('tv_accounts_batch_unavailable',{count:group.length});
   for(const x of group)x.resolve(busy());
  }finally{this.active--;this.schedule()}
 }
}

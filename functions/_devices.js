// Keep conditional writes scoped to one account. Never persist a session cookie.
const path=row=>'private/cinemate/devices/'+row.id+'.json';
const hash=async token=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('');
const deny=(message,status=403)=>{throw Object.assign(new Error(message),{status})};
async function devices(env,row,change){
 const key=path(row);
 for(let i=0;i<4;i++){
  const object=await env.RETRO_BUCKET.get(key);
  const state=object?JSON.parse(new TextDecoder().decode(await object.arrayBuffer())):{};
  const sessions=(state.generation===row.generation?state.sessions||[]:[]).filter(s=>s.until>Date.now()).slice(-row.devices);
  const next=change(sessions);
  if(!next)return sessions.length;
  const value=new TextEncoder().encode(JSON.stringify({generation:row.generation,sessions:next}));
  const onlyIf=new Headers(object?{'If-Match':object.httpEtag}:{'If-None-Match':'*'});
  if(await env.RETRO_BUCKET.put(key,value,{onlyIf,httpMetadata:{cacheControl:'no-store'}}))return next.length;
 }
 deny('Hubo otro ingreso a esta cuenta. Volvé a intentar.',409);
}
export async function useDevice(env,row,token,previous){
 const id=await hash(token),old=previous&&await hash(previous);
 return devices(env,row,sessions=>{
  if(sessions.some(s=>s.id===id))return;
  if(previous===undefined&&row.generation)deny('Volvé a iniciar sesión.');
  const active=sessions.filter(s=>s.id!==old);
  if(active.length>=row.devices)deny('Llegaste al límite de dispositivos. Cerrá sesión en otro equipo.');
  return [...active,{id,until:Date.now()+30*86400000}];
 });
}
export async function forgetDevice(env,row,token){
 const id=await hash(token);
 return devices(env,row,sessions=>sessions.some(s=>s.id===id)?sessions.filter(s=>s.id!==id):null);
}

// A signed page grant is valid only while its session remains registered.
export async function hasDevice(env,row,token){
 const id=await hash(token),object=await env.RETRO_BUCKET.get(path(row));
 if(!object)return false;
 const state=JSON.parse(new TextDecoder().decode(await object.arrayBuffer()));
 return state.generation===row.generation&&(state.sessions||[]).some(s=>s.id===id&&s.until>Date.now());
}

// One revocable capability. Neither the bucket nor the browser gets a plaintext
// copy of the administrator credential from this module.
const path='private/cinemate/distributor-v1.enc';
const enc=new TextEncoder();
export const isDistributor=k=>typeof k==='string'&&/^CM-D[12]-/.test(k);
async function wrappingKey(env,token){
 const source=await crypto.subtle.importKey('raw',enc.encode(env.CINEMATE_ACCOUNTS_SECRET),'HKDF',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:enc.encode(token),info:enc.encode(path)},source,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function manageDistributor(env,{op,key,manual},reply){
 const bucket=env.RETRO_BUCKET;
 if(!bucket||!env.CINEMATE_ACCOUNTS_SECRET)return reply({ok:false,error:'Falta configurar el almacenamiento de cuentas.'},503);
 if(op==='status')return reply({ok:true,active:!!await bucket.head(path)});
 if(op==='revoke'){
  await bucket.delete(path);
  return reply({ok:true,active:false});
 }
 if(op!=='issue')return reply({ok:false,error:'Operación inválida.'},400);
 if(manual!==undefined&&(typeof manual!=='string'||manual.length<12||manual.length>80||manual.trim()!==manual||/[\x00-\x1f\x7f]/.test(manual)||manual===key||isDistributor(manual)))
  return reply({ok:false,error:'Usá una clave distinta de la de administración, de 12 a 80 caracteres, sin espacios en los extremos ni prefijos CM-D1- o CM-D2-.'},400);
 const token=manual!==undefined?'CM-D2-'+manual:'CM-D1-'+Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv},await wrappingKey(env,token),enc.encode(key));
 const bytes=new Uint8Array(12+sealed.byteLength);
 bytes.set(iv);bytes.set(new Uint8Array(sealed),12);
 if(!await bucket.put(path,bytes,{httpMetadata:{cacheControl:'no-store'}}))throw Error();
 return reply({ok:true,active:true,token:manual??token});
}
// Only the allowlisted Community actions require the original upstream key.
export async function distributorCredential(env,token){
 if(!/^CM-D(?:1-[a-f0-9]{48}|2-.{12,80})$/u.test(token)||!env.CINEMATE_ACCOUNTS_SECRET)return null;
 const stored=await env.RETRO_BUCKET?.get(path);
 if(!stored)return null;
 const bytes=new Uint8Array(await stored.arrayBuffer());
 try{
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},await wrappingKey(env,token),bytes.slice(12));
  return new TextDecoder().decode(raw);
 }catch{return null}
}

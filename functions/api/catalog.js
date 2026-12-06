const ENDPOINT='https://script.google.com/macros/s/AKfycbye3RClZwkkR3k7QL3CU2Ivhhn_DGhixQmlWnVYExT2BSjaO_3UVVOEtOWdS0VPEkQ/exec';
function reply(data,status=200){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}
export async function onRequestGet(){
 try{const r=await fetch(ENDPOINT,{redirect:'follow',headers:{Accept:'application/json'}});if(!r.ok)return reply({error:'Apps Script respondió HTTP '+r.status},502);const data=await r.json();if(!Array.isArray(data.movies))return reply({error:'Apps Script no devolvió un catálogo válido'},502);return reply({movies:data.movies});}catch(e){return reply({error:'No se pudo obtener el catálogo de Apps Script'},502)}
}

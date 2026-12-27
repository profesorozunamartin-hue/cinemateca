// Only public browsing data. Never version a login response, player or account.
const allowed=new Set(['/api/catalog','/api/series-index','/api/collection-index',
 '/collections-data.json','/cartoons-data.json']);
export async function versioned(request,response){
 const url=new URL(request.url),prior=request.headers.get('X-CM-Check');
 if(!prior||request.method!=='GET'||!allowed.has(url.pathname)||url.searchParams.has('channel')||
    response.status!==200||!response.headers.get('Content-Type')?.includes('application/json'))return response;
 // The snapshot timestamp can change without any editorial change.
 let tag=response.headers.get('X-CM-Content');
 if(!tag){
  const data=await response.arrayBuffer();
  response=new Response(data,response);
  try{tag=await fingerprint(data)}catch{return response}
 }
 const headers=new Headers(response.headers);
 headers.set('X-CM-Content',tag);
 headers.set('Cache-Control','private, no-store');
 headers.delete('Content-Length');
 if(prior===tag){
  headers.delete('Content-Encoding');
  return new Response(null,{status:204,headers});
 }
 return new Response(response.body,{headers});
}
export async function fingerprint(data){
 const hash=await crypto.subtle.digest('SHA-256',data);
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}

const key='MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE1XSV4PO1F0yo2n4VzH3QGCNB/bCEKZOjH1K+QFp/JyuTZ5bGTZQLzJzRfDH3S65N0HKl0w1PajXIss3io/UvLw==';
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const fail=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});
export async function onRequestPost({request}){
 if(request.headers.get('Origin')!==new URL(request.url).origin || request.headers.get('Content-Type')!=='application/json')return fail(403);
 try{
 const [id,sig]=await request.json();
 if(!/^[A-Za-z0-9_-]{15,120}$/.test(id)||sig.length!==88)return fail(400);
 const pub=await crypto.subtle.importKey('spki',bytes(key),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
 if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pub,bytes(sig),new TextEncoder().encode(id)))return fail(403);
 const res=await fetch('https://drive.usercontent.google.com/download?id='+id+'&export=download&confirm=t',{redirect:'follow'});
 if(!res.ok||/text\/html/i.test(res.headers.get('Content-Type')||'')&&!res.headers.has('Content-Disposition'))return fail(424);
 return new Response(res.body,{headers:{'Content-Type':'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}});
 }catch{return fail(502)}
}
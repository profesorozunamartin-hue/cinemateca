import {live} from '../_studio.js';

export async function onRequestGet({request,env}) {
  const id = new URL(request.url).searchParams.get('id');
  const missing = () => new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
  if (!/^[a-f0-9-]{36}$/.test(id || '')) return missing();
  const rows = await live(env,'biblioteca');
  const row = rows.find(r => r.id === 'cmx-'+id && r.bookURL === '/api/studio-pdf?id='+id);
  if (!row || !row.pdfBytes) return missing();
  const path = 'private/cinemate/books/'+id;
  const keys = row.pdfParts === 2 ? [path+'.0',path+'.1'] : [path];
  const objects = await Promise.all(keys.map(key => env.RETRO_BUCKET.get(key)));
  if (objects.some(obj => !obj) || objects.reduce((n,obj) => n+obj.size,0) !== row.pdfBytes) return missing();
  const body = objects.length === 1 ? objects[0].body :
    new Blob(await Promise.all(objects.map(obj => obj.arrayBuffer())));
  return new Response(body,{headers:{
    'Content-Type':'application/pdf',
    'Content-Length':String(row.pdfBytes),
    'Cache-Control':'private, max-age=3600',
    'X-Content-Type-Options':'nosniff',
    'Cross-Origin-Resource-Policy':'same-origin'
  }});
}

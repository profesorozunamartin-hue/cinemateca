const key = 'apks/RetrogamesPremium.apk';
export async function onRequest({request, env}) {
  const headers = new Headers({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
  if (!['GET','HEAD'].includes(request.method)) {
    headers.set('Allow','GET, HEAD');
    return new Response(null,{status:405,headers});
  }
  try {
    const bucket = env.RETRO_BUCKET;
    const object = request.method === 'HEAD' ? await bucket.head(key) : await bucket.get(key);
    if (!object) return new Response(null,{status:404,headers});
    headers.set('Content-Type','application/vnd.android.package-archive');
    headers.set('Content-Disposition','attachment; filename="RetrogamesPremium.apk"');
    headers.set('Content-Length',String(object.size));
    headers.set('ETag',object.httpEtag);
    return new Response(object.body ?? null,{headers});
  } catch {
    return new Response(null,{status:503,headers});
  }
}

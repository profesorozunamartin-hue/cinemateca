// Public, direct APK download for Android TV. No catalog or account access.
const RELEASE = 'https://github.com/profesorozunamartin-hue/cinemateca/releases/download/tv-prueba-rambo-iii/CineMATE-TV-Rambo-III.apk';
const FILENAME = 'CineMATE-TV-Rambo-III.apk';
export async function onRequest({request}) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
  }
  const headers = new Headers({Accept:'application/octet-stream'});
  const range = request.headers.get('Range');
  if (range && /^bytes=(?:\d+-\d*|-\d+)$/.test(range)) headers.set('Range',range);
  let upstream;
  try {
    upstream = await fetch(RELEASE,{method:request.method,headers,redirect:'follow'});
  } catch {
    return new Response('Descarga temporalmente no disponible.',{status:502,headers:{'Cache-Control':'no-store'}});
  }
  if (![200,206,416].includes(upstream.status) || /text\/html/i.test(upstream.headers.get('Content-Type') || '')) {
    return new Response('Descarga temporalmente no disponible.',{status:502,headers:{'Cache-Control':'no-store'}});
  }
  const out = new Headers({
    'Content-Type':'application/vnd.android.package-archive',
    'Content-Disposition':'attachment; filename="'+FILENAME+'"',
    'X-Content-Type-Options':'nosniff',
    'Cache-Control':'public, max-age=300'
  });
  for(const key of ['Content-Length','Content-Range','Accept-Ranges','ETag','Last-Modified']){
    const value=upstream.headers.get(key);if(value)out.set(key,value);
  }
  return new Response(request.method==='HEAD'?null:upstream.body,{status:upstream.status,headers:out});
}


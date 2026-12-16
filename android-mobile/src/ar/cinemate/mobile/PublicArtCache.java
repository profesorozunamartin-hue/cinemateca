package ar.cinemate.mobile;

import android.content.Context;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import java.io.File;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import okhttp3.Cache;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.ResponseBody;
import okhttp3.MediaType;

// Only anonymous, public artwork. Never intercept pages, APIs, account data,
// playback, video manifests, audio, ranges, or requests with credentials.
final class PublicArtCache {
 private static final long MB=1024L*1024L;
 private static PublicArtCache instance;
 private final OkHttpClient client;
 private PublicArtCache(File directory,long size) {
  client=new OkHttpClient.Builder().cache(new Cache(directory,size))
    .followRedirects(false).followSslRedirects(false)
    .connectTimeout(5,TimeUnit.SECONDS).readTimeout(8,TimeUnit.SECONDS)
    .callTimeout(12,TimeUnit.SECONDS).build();
 }
 static synchronized PublicArtCache get(Context context) {
  if(instance!=null)return instance;
  try {
   File root=context.getCacheDir();
   long free=root.getUsableSpace();
   if(free<200*MB)return null;
   long size=Math.min(250*MB,Math.max(10*MB,free/20));
   instance=new PublicArtCache(new File(root,"public-art-http-v1"),size);
   return instance;
  }catch(Exception ignored){return null;}
 }
 static boolean isPublicArt(Uri u) {
  if(!"https".equals(u.getScheme())||u.getHost()==null||u.getUserInfo()!=null||(u.getPort()!=-1&&u.getPort()!=443))return false;
  String h=u.getHost().toLowerCase(Locale.ROOT),p=u.getPath();
  if(p==null)return false;
  String lower=p.toLowerCase(Locale.ROOT);
  boolean raster=lower.matches(".*\\.(webp|jpg|jpeg|png|avif|gif)$");
  if("cinemateca.pages.dev".equals(h))return raster&&!p.startsWith("/api/");
  if("image.tmdb.org".equals(h))return p.startsWith("/t/p/")&&raster;
  if("i.ytimg.com".equals(h))return (p.startsWith("/vi/")||p.startsWith("/vi_webp/"))&&raster;
  if("m.media-amazon.com".equals(h))return p.startsWith("/images/")&&raster;
  if("img.cinenacional.com".equals(h)||"pics.filmaffinity.com".equals(h))return raster;
  return false;
 }
 WebResourceResponse intercept(WebResourceRequest req) {
  if(req.isForMainFrame()||!"GET".equals(req.getMethod())||!isPublicArt(req.getUrl()))return null;
  Response response=null;
  try{
   Request.Builder request=new Request.Builder().url(req.getUrl().toString());
   for(Map.Entry<String,String> e:req.getRequestHeaders().entrySet()){
    String h=e.getKey().toLowerCase(Locale.ROOT);
    if(h.equals("authorization")||h.equals("cookie")||h.equals("range")||h.startsWith("if-"))return null;
    if(h.equals("accept")||h.equals("accept-language")||h.equals("user-agent")||h.equals("referer")||h.equals("origin")||h.equals("cache-control")||h.equals("pragma"))request.header(e.getKey(),e.getValue());
   }
   response=client.newCall(request.build()).execute();
   ResponseBody body=response.body();
   MediaType type=body==null?null:body.contentType();
   if(response.code()!=200||body==null||type==null||!"image".equals(type.type())||response.header("Set-Cookie")!=null){response.close();return null;}
   Map<String,String> headers=new LinkedHashMap<>();
   for(String name:response.headers().names()){
    String h=name.toLowerCase(Locale.ROOT);
    if(h.equals("content-encoding")||h.equals("transfer-encoding")||h.equals("connection")||h.equals("content-length")||h.equals("set-cookie"))continue;
    headers.put(name,android.text.TextUtils.join(", ",response.headers(name)));
   }
   final Response owned=response;
   InputStream stream=new FilterInputStream(body.byteStream()){
    @Override public void close()throws IOException{try{super.close();}finally{owned.close();}}
   };
   return new WebResourceResponse(type.type()+"/"+type.subtype(),null,200,"OK",headers,stream);
  }catch(Exception ignored){if(response!=null)response.close();return null;}
 }
}

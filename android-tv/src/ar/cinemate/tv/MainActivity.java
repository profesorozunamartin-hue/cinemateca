package ar.cinemate.tv;

import android.app.Activity;
import android.app.AlertDialog;
import android.os.Bundle;
import android.graphics.Color;
import android.net.Uri;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.content.Context;
import java.util.HashSet;
import java.util.Collections;
import android.os.SystemClock;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;

public class MainActivity extends Activity {
 private static final String HOME="https://cinemateca.pages.dev/sala-tv";
 private WebView web;
 private FrameLayout root;
 private View full;
 private WebChromeClient.CustomViewCallback fullCallback;
 private String remoteScript="",driveScript="";
 private long lastDirection=0;
 private String readAsset(String name){try(InputStream in=getAssets().open(name);ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1)out.write(buf,0,n);return out.toString("UTF-8");}catch(Exception ignored){return "";}}
 private boolean ready=false, errorShown=false;
 private int navigationGeneration=0;
 private final HashSet<Integer> forwardedKeys=new HashSet<>();
 private void immersive(){getWindow().getDecorView().setSystemUiVisibility(5894);}
 @Override public void onCreate(Bundle state){
  super.onCreate(state);getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);immersive();
  root=new FrameLayout(this);root.setBackgroundColor(Color.BLACK);setContentView(root);
  startBrowser();
 }
 private long lastLost=-60000L;
 private void startBrowser(){
  if(isFinishing()||isDestroyed())return;
  try{openBrowser();}catch(RuntimeException ex){
   android.util.Log.e("CineMATE","WebView initialization failed",ex);
   dropBrowser();
   retryBrowser("No se pudo iniciar Android System WebView. Actualizalo desde Play Store y volvé a intentar.");
  }
 }
 private void retryBrowser(String reason){
  if(isFinishing()||isDestroyed())return;
  new AlertDialog.Builder(this).setTitle("CineMATE TV").setMessage(reason).setPositiveButton("Reintentar",(d,w)->startBrowser()).setNegativeButton("Salir",(d,w)->finish()).setOnCancelListener(d->finish()).show();
 }
 private androidx.media3.exoplayer.ExoPlayer pilot;
 private androidx.media3.ui.PlayerView video;
 private boolean resumePilot;
 private static boolean targetId(String id){
  try{
   byte[] digest=java.security.MessageDigest.getInstance("SHA-256").digest(id.getBytes(java.nio.charset.StandardCharsets.UTF_8));
   return "e89e8b55b2e038ac28650229e39cad6304ea44837be0c6d42e5bcd4fd57c1248".equals(new java.math.BigInteger(1,digest).toString(16));
  }catch(Exception e){return false;}
 }
 private void checkPilot(int generation,int tries){
  if(web==null||generation!=navigationGeneration||pilot!=null||tries<=0||web.getUrl()==null)return;
  Uri page=Uri.parse(web.getUrl());
  if(!allowed(page)||!"1".equals(page.getQueryParameter("cmSala"))||!page.getPath().startsWith("/pelicula/"))return;
  String[] parts=page.getPath().split("--drive-",2);
  if(parts.length!=2||!targetId(parts[1]))return;
  String id=parts[1];
  // Only after the authenticated movie page mounts its own Drive player.
  web.evaluateJavascript("Array.from(document.querySelectorAll('#screen>iframe')).some(f=>f.src.split('?')[0]==='https://drive.google.com/file/d/"+id+"/preview')",result->{
   if(web==null||generation!=navigationGeneration||pilot!=null)return;
   if(!"true".equals(result)){web.postDelayed(()->checkPilot(generation,tries-1),300);return;}
   if(isFinishing()||isDestroyed())return;
   if(!hasWindowFocus()){web.postDelayed(()->checkPilot(generation,tries-1),300);return;}
   try{startPilot(id);}catch(RuntimeException e){pilotFailed();}
  });
 }
 private void startPilot(String id){
  video=new androidx.media3.ui.PlayerView(this);
  video.setBackgroundColor(Color.BLACK);
  video.setControllerShowTimeoutMs(6000);
  video.setShowBuffering(androidx.media3.ui.PlayerView.SHOW_BUFFERING_ALWAYS);
  final androidx.media3.exoplayer.ExoPlayer player=new androidx.media3.exoplayer.ExoPlayer.Builder(this)
    .setSeekBackIncrementMs(10000).setSeekForwardIncrementMs(10000).build();
  pilot=player;
  player.setTrackSelectionParameters(player.getTrackSelectionParameters().buildUpon().setPreferredAudioLanguage("es").build());
  video.setPlayer(player);
  web.evaluateJavascript("document.querySelector('#screen>iframe')?.contentWindow?.postMessage({cmCommand:'pause'},'https://drive.google.com')",null);
  root.addView(video,new FrameLayout.LayoutParams(-1,-1));
  video.requestFocus();
  player.addListener(new androidx.media3.common.Player.Listener(){
   @Override public void onPlayerError(androidx.media3.common.PlaybackException error){
    if(pilot==player)pilotFailed();
   }
   @Override public void onPlaybackStateChanged(int state){
    if(pilot==player&&state==androidx.media3.common.Player.STATE_ENDED)exitPilot();
   }
  });
  player.setMediaItem(androidx.media3.common.MediaItem.fromUri("https://drive.usercontent.google.com/download?export=download&id="+id));
  player.prepare();player.play();
  root.postDelayed(()->{if(pilot==player&&player.getPlaybackState()==androidx.media3.common.Player.STATE_BUFFERING)pilotFailed();},20000);
 }
 private void pilotFailed(){
  stopPilot();
  android.widget.Toast.makeText(this,"ExoPlayer no pudo iniciar Rambo III. Volvemos al reproductor habitual.",android.widget.Toast.LENGTH_LONG).show();
 }
 private void stopPilot(){
  resumePilot=false;
  if(video!=null){video.setPlayer(null);root.removeView(video);video=null;}
  if(pilot!=null){androidx.media3.exoplayer.ExoPlayer old=pilot;pilot=null;old.release();if(web!=null)web.requestFocus();}
 }
 private void exitPilot(){
  stopPilot();
  if(web!=null&&web.canGoBack())web.goBack();else if(web!=null)web.loadUrl(HOME);
 }
 private boolean pilotKey(KeyEvent e){
  int k=e.getKeyCode();
  if(k==KeyEvent.KEYCODE_VOLUME_UP||k==KeyEvent.KEYCODE_VOLUME_DOWN||k==KeyEvent.KEYCODE_VOLUME_MUTE)return super.dispatchKeyEvent(e);
  if(k==KeyEvent.KEYCODE_BACK){
   if(e.getAction()==KeyEvent.ACTION_UP&&!e.isCanceled()){
    if(video.isControllerFullyVisible())exitPilot();else video.showController();
   }
   return true;
  }
  if((k==KeyEvent.KEYCODE_DPAD_CENTER||k==KeyEvent.KEYCODE_ENTER)&&!video.isControllerFullyVisible()){
   if(e.getAction()==KeyEvent.ACTION_DOWN){if(pilot.isPlaying())pilot.pause();else pilot.play();video.showController();}
   return true;
  }
  return super.dispatchKeyEvent(e);
 }
 private WebView movie;
 private boolean background;
 private String movieUrl,movieTitle;
 private int retries;
 private double checkpoint,level;
 private boolean silent,retryPending,manualRetry;
 private long retryWindow;
 private boolean hasNetwork(){
  try{
   android.net.ConnectivityManager cm=(android.net.ConnectivityManager)getSystemService(Context.CONNECTIVITY_SERVICE);
   return cm==null||cm.getActiveNetwork()!=null;
  }catch(RuntimeException ignored){return true;}
 }
 private void retryMovie(WebView v){
  if(v!=movie||retryPending||manualRetry)return;
  retryPending=true;
  root.postDelayed(()->reopen(v),retries==0?250:4000);
 }
 private void reopen(WebView v){
  if(v!=movie||!retryPending)return;
  if(background||!hasNetwork()){
   root.postDelayed(()->reopen(v),1500);return;
  }
  long now=SystemClock.elapsedRealtime();
  if(now-retryWindow>120000){retries=0;retryWindow=now;}
  retryPending=false;
  if(retries>=2){
   manualRetry=true;
   android.widget.Toast.makeText(this,"No se pudo retomar. OK para reintentar o Atrás para salir.",android.widget.Toast.LENGTH_LONG).show();
   return;
  }
  if(retries==0)retryWindow=now;
  retries++;
  stopMovie();
  try{startMovie(true);}catch(RuntimeException failure){
   stopMovie();if(web!=null)web.evaluateJavascript("window.cmOKHost?.close(false)",null);
  }
 }

 private void stopMovie(){
  retryPending=manualRetry=false;
  WebView old=movie;movie=null;
  if(old!=null){root.removeView(old);old.destroy();if(web!=null)web.requestFocus();}
 }
 private void finishMovie(WebView v,boolean fallback){
  if(v!=movie)return;
  stopMovie();
  if(web!=null)web.evaluateJavascript("window.cmOKHost?.close("+fallback+")",null);
 }
 private void movieKey(String k){
  final WebView v=movie;
  if(retryPending||manualRetry){
   if(k.equals("back")){finishMovie(v,false);return;}
   if(k.equals("pause")){retryPending=false;manualRetry=true;return;}
   if(manualRetry&&(k.equals("ok")||k.equals("play")||k.equals("playPause"))){
    retries=0;manualRetry=false;retryMovie(v);
   }
   return;
  }
  v.evaluateJavascript("window.cmMovie?window.cmMovie.key('"+k+"'):"+k.equals("back"),r->{
   if(movie==v&&k.equals("back")&&!"false".equals(r)){
    v.evaluateJavascript("window.cmMovie?.state()",state->{
     if(movie!=v)return;
     progress(state);finishMovie(v,false);
    });
   }
  });
 }
 private void progress(String result){
  try{
   org.json.JSONObject s=new org.json.JSONObject(result);
   if(web!=null&&s.optBoolean("started"))web.evaluateJavascript("window.cmOKHost?.tick("+s.optInt("time",0)+","+s.optBoolean("ended")+")",null);
  }catch(Exception ignored){}
 }
 private void pollMovie(WebView v){
  if(movie!=v)return;
  if(retryPending||manualRetry)return;
  if(background){root.postDelayed(()->pollMovie(v),500);return;}
  v.evaluateJavascript("window.cmMovie?.state()",result->{
   if(movie!=v||manualRetry||retryPending)return;
   if(background){root.postDelayed(()->pollMovie(v),500);return;}
   try{
    org.json.JSONObject s=new org.json.JSONObject(result);
    if(s.optBoolean("failed")){if(retries>0)retryMovie(v);else finishMovie(v,true);return;}
    if(s.optBoolean("started")){
     v.setAlpha(1);progress(result);
     checkpoint=Math.max(0,s.optDouble("time",checkpoint));
     if(s.optBoolean("recover")){
      level=Math.min(1,Math.max(0,s.optDouble("volume",level)));
      silent=s.optBoolean("muted",silent);
      retryMovie(v);return;
     }
     if(s.optBoolean("ended")){finishMovie(v,false);return;}
    }
   }catch(Exception ignored){}
   root.postDelayed(()->pollMovie(v),v.getAlpha()<1?350:2000);
  });
 }
 private void openMovie(String message){
  if(movie!=null||web==null||web.getUrl()==null||pilot!=null||background)return;
  Uri page=Uri.parse(web.getUrl());
  if(!allowed(page)||!page.getPath().startsWith("/pelicula/")||!"1".equals(page.getQueryParameter("cmSala")))return;
  try{
   org.json.JSONObject data=new org.json.JSONObject(message);
   String id=data.getString("id");
   if(!id.matches("[0-9]{1,24}"))return;
   final String url="https://ok.ru/videoembed/"+id+"?autoplay=1";
   final String title=org.json.JSONObject.quote(data.getString("title"));
   final int offset=data.optInt("offset",0);
   final int generation=navigationGeneration;
   web.evaluateJavascript("window.cmOKHost?.ack()",ack->{
    if(generation!=navigationGeneration||movie!=null||!"true".equals(ack))return;
    movieUrl=url;movieTitle=title;checkpoint=offset;retries=0;level=1;silent=false;
    try{startMovie(false);}catch(RuntimeException ex){
     stopMovie();if(web!=null)web.evaluateJavascript("window.cmOKHost?.close(true)",null);
    }
   });
  }catch(Exception ignored){}
 }
 private void startMovie(boolean recovering){
  final String url=movieUrl;
  final String script=readAsset("ok-player.js")+"("+movieTitle+","+checkpoint+","+recovering+","+level+","+silent+");";
  final WebView v=new WebView(this);movie=v;
  v.setBackgroundColor(Color.BLACK);v.setAlpha(.01f);
  WebSettings settings=v.getSettings();
  settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);
  settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);
  settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  settings.setMediaPlaybackRequiresUserGesture(false);
  v.setWebChromeClient(new WebChromeClient());
  v.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView w,String to){return !url.equals(to);}
   @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){return req.isForMainFrame()&&!url.equals(req.getUrl().toString());}
   @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest req){
    String host=req.getUrl().getHost();
    if(host!=null&&host.matches("(?i)(.*\\.)?(mc\\.yandex\\.ru|top-fwz1\\.mail\\.ru|xray\\.mail\\.ru|tns-counter\\.ru|apptracer\\.ru)"))
     return new WebResourceResponse("text/plain","utf-8",new java.io.ByteArrayInputStream(new byte[0]));
    return null;
   }
   private void inject(String at){if(movie==v&&url.equals(at))v.evaluateJavascript(script,null);}
   @Override public void onPageCommitVisible(WebView w,String at){inject(at);}
   @Override public void onPageFinished(WebView w,String at){inject(at);}
   @Override public boolean onRenderProcessGone(WebView w,RenderProcessGoneDetail d){finishMovie(v,true);return true;}
   @Override public void onReceivedError(WebView w,WebResourceRequest req,WebResourceError error){if(req.isForMainFrame()){if(recovering)retryMovie(v);else finishMovie(v,true);}}
  });
  root.addView(v,new FrameLayout.LayoutParams(-1,-1));
  v.requestFocus();v.loadUrl(url);
  root.postDelayed(()->pollMovie(v),400);
  root.postDelayed(()->{if(movie==v&&v.getAlpha()<1){if(recovering)retryMovie(v);else finishMovie(v,true);}},45000);
 }
 private void dropBrowser(){
  stopMovie();
  stopPilot();
  ready=false;navigationGeneration++;forwardedKeys.clear();
  if(full!=null){root.removeView(full);full=null;fullCallback=null;}
  WebView old=web;web=null;
  if(old!=null){root.removeView(old);old.destroy();}
 }
 private void openBrowser(){
  remoteScript=readAsset("ok-host.js")+"\n"+readAsset("remote.js");driveScript=readAsset("drive.js");
  web=new WebView(this);web.setBackgroundColor(Color.BLACK);root.addView(web,new FrameLayout.LayoutParams(-1,-1));
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setMediaPlaybackRequiresUserGesture(false);s.setUseWideViewPort(true);s.setLoadWithOverviewMode(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setJavaScriptCanOpenWindowsAutomatically(false);s.setTextZoom(100);s.setUserAgentString(s.getUserAgentString()+" CineMATE-TV/0.8");s.setCacheMode(WebSettings.LOAD_DEFAULT);
  try{if(WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)){
   WebViewCompat.addWebMessageListener(web,"cmOkOpen",Collections.singleton("https://cinemateca.pages.dev"),
    (view,message,origin,mainFrame,reply)->{if(mainFrame&&view==web)openMovie(message.getData());});
  }}catch(RuntimeException ignored){}
  try{if(WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)){
   WebViewCompat.addDocumentStartJavaScript(web,remoteScript,Collections.singleton("https://cinemateca.pages.dev"));
   WebViewCompat.addDocumentStartJavaScript(web,driveScript,Collections.singleton("https://drive.google.com"));
  }}catch(RuntimeException ignored){/* onPageFinished installs navigation on older WebViews. */}
  CookieManager.getInstance().setAcceptCookie(true);
  web.setFocusable(true);web.setFocusableInTouchMode(true);web.requestFocus();
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail detail){
    if(v!=web)return true;
    android.util.Log.w("CineMATE","Renderer lost, crash="+detail.didCrash());
    dropBrowser();
    long now=SystemClock.elapsedRealtime();boolean repeat=now-lastLost<60000L;lastLost=now;
    if(repeat)retryBrowser("Android cerró el reproductor. Liberá memoria o actualizá Android System WebView.");
    else root.postDelayed(MainActivity.this::startBrowser,400);
    return true;
   }
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){if(!req.isForMainFrame())return false;return !allowed(req.getUrl());}
   @Override public boolean shouldOverrideUrlLoading(WebView v,String url){return !allowed(Uri.parse(url));}
   @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){stopMovie();stopPilot();ready=false;navigationGeneration++;forwardedKeys.clear();}
   @Override public void onPageFinished(WebView v,String url){if(v==web&&url!=null&&allowed(Uri.parse(url))){final int generation=navigationGeneration;checkPilot(generation,100);web.evaluateJavascript(remoteScript+"\n;typeof window.cmAndroidTVKey==='function'",r->{if(generation==navigationGeneration&&web!=null)ready="true".equals(r);});}}
   @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError error){if(v==web&&req.isForMainFrame()&&!errorShown&&!isFinishing()){errorShown=true;ready=false;new AlertDialog.Builder(MainActivity.this).setTitle("CineMATE TV").setMessage("No se pudo conectar. Verificá Internet.").setPositiveButton("Reintentar",(d,w)->{errorShown=false;if(web!=null)web.loadUrl(HOME);}).setNegativeButton("Salir",(d,w)->finish()).setOnDismissListener(d->errorShown=false).show();}}
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public void onShowCustomView(View view,CustomViewCallback callback){if(full!=null){callback.onCustomViewHidden();return;}full=view;fullCallback=callback;web.setVisibility(View.INVISIBLE);root.addView(view,new FrameLayout.LayoutParams(-1,-1));immersive();}
   @Override public void onHideCustomView(){closeFull();}
  });
  web.loadUrl(HOME);
 }
 private boolean allowed(Uri u){return u.getPath()!=null&&!u.getPath().matches("(?i)^/(juegos|games|retro)([.]html|/.*)?$")&&"https".equals(u.getScheme())&&"cinemateca.pages.dev".equals(u.getHost())&&(u.getPort()==-1||u.getPort()==443)&&u.getUserInfo()==null;}
 private void closeFull(){if(full==null)return;root.removeView(full);full=null;web.setVisibility(View.VISIBLE);web.requestFocus();WebChromeClient.CustomViewCallback cb=fullCallback;fullCallback=null;if(cb!=null)cb.onCustomViewHidden();immersive();}
 @Override public void onWindowFocusChanged(boolean focus){super.onWindowFocusChanged(focus);if(focus)immersive();}
 @Override public boolean dispatchKeyEvent(KeyEvent e){
  if(pilot!=null)return pilotKey(e);
  String k=null;switch(e.getKeyCode()){
   case KeyEvent.KEYCODE_DPAD_LEFT:k="left";break;case KeyEvent.KEYCODE_DPAD_RIGHT:k="right";break;case KeyEvent.KEYCODE_DPAD_UP:k="up";break;case KeyEvent.KEYCODE_DPAD_DOWN:k="down";break;case KeyEvent.KEYCODE_DPAD_CENTER:case KeyEvent.KEYCODE_ENTER:k="ok";break;
   case KeyEvent.KEYCODE_CHANNEL_UP:k="channelUp";break;case KeyEvent.KEYCODE_CHANNEL_DOWN:k="channelDown";break;case KeyEvent.KEYCODE_MENU:k="menu";break;
   case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:k="playPause";break;case KeyEvent.KEYCODE_MEDIA_PLAY:k="play";break;case KeyEvent.KEYCODE_MEDIA_PAUSE:k="pause";break;case KeyEvent.KEYCODE_MEDIA_REWIND:k="rewind";break;case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD:k="forward";break;
  }
  if(movie!=null){
   if(e.getKeyCode()==KeyEvent.KEYCODE_BACK){
    if(e.getAction()==KeyEvent.ACTION_UP&&!e.isCanceled())movieKey("back");
    return true;
   }
   if(k==null)return super.dispatchKeyEvent(e);
   if(e.getAction()==KeyEvent.ACTION_DOWN){
    long now=SystemClock.uptimeMillis();
    if(e.getRepeatCount()>0&&(!(k.equals("left")||k.equals("right"))||now-lastDirection<120))return true;
    lastDirection=now;movieKey(k);
   }
   return true;
  }
  if(k!=null&&web!=null&&ready&&(e.getAction()==KeyEvent.ACTION_DOWN||e.getAction()==KeyEvent.ACTION_UP)){
   if(e.getAction()==KeyEvent.ACTION_DOWN&&e.getRepeatCount()>0&&(k.equals("left")||k.equals("right")||k.equals("up")||k.equals("down"))){long now=SystemClock.uptimeMillis();if(now-lastDirection<110)return true;lastDirection=now;}
   final int generation=navigationGeneration,code=e.getKeyCode();
   final KeyEvent copy=new KeyEvent(e);final boolean down=e.getAction()==KeyEvent.ACTION_DOWN;
   web.evaluateJavascript("window.cmAndroidTVKey?window.cmAndroidTVKey('"+k+"','"+(down?"down":"up")+"',"+(e.getRepeatCount()>0)+"):false",r->{
    if(web==null||generation!=navigationGeneration||isFinishing())return;
    if(down&&"\"keyboard\"".equals(r)){
     web.requestFocus();web.post(()->{InputMethodManager ime=(InputMethodManager)getSystemService(Context.INPUT_METHOD_SERVICE);if(ime!=null&&web!=null)ime.showSoftInput(web,InputMethodManager.SHOW_IMPLICIT);});return;
    }
    final boolean nativeKey="\"native\"".equals(r);
    if(down&&nativeKey)forwardedKeys.add(code);
    if(nativeKey||!down&&forwardedKeys.contains(code)){View destination=full!=null?full:web;destination.dispatchKeyEvent(copy);}
    if(!down)forwardedKeys.remove(code);
   });return true;
  }
  return super.dispatchKeyEvent(e);
 }
 @Override public void onBackPressed(){if(movie!=null){movieKey("back");return;}if(pilot!=null){exitPilot();return;}if(full!=null){closeFull();if(web!=null&&ready)web.postDelayed(()->{if(ready&&web!=null)dispatchBack();},100);return;}dispatchBack();}
 private void dispatchBack(){if(!ready){if(web!=null&&web.canGoBack())web.goBack();else finish();return;}web.evaluateJavascript("window.cmAndroidTVBack?window.cmAndroidTVBack():false",r->{if(web==null||isFinishing())return;if(!"true".equals(r)){if(web.canGoBack())web.goBack();else new AlertDialog.Builder(this).setTitle("Salir de CineMATE TV").setPositiveButton("Salir",(d,w)->finish()).setNegativeButton("Cancelar",null).show();}});}
 @Override protected void onPause(){super.onPause();background=true;if(movie!=null){movie.evaluateJavascript("window.cmMovie?.suspend(true)",null);movie.onPause();}if(pilot!=null){resumePilot=pilot.getPlayWhenReady();pilot.pause();}if(web!=null){web.onPause();CookieManager.getInstance().flush();}}
 @Override protected void onResume(){super.onResume();background=false;if(movie!=null){movie.onResume();movie.evaluateJavascript("window.cmMovie?.suspend(false)",null);}if(pilot!=null&&resumePilot)pilot.play();if(web!=null)web.onResume();immersive();}
 @Override protected void onDestroy(){dropBrowser();super.onDestroy();}
}

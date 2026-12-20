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
 private void dropBrowser(){
  ready=false;navigationGeneration++;forwardedKeys.clear();
  if(full!=null){root.removeView(full);full=null;fullCallback=null;}
  WebView old=web;web=null;
  if(old!=null){root.removeView(old);old.destroy();}
 }
 private void openBrowser(){
  remoteScript=readAsset("remote.js");driveScript=readAsset("drive.js");
  web=new WebView(this);web.setBackgroundColor(Color.BLACK);root.addView(web,new FrameLayout.LayoutParams(-1,-1));
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setMediaPlaybackRequiresUserGesture(false);s.setUseWideViewPort(true);s.setLoadWithOverviewMode(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setJavaScriptCanOpenWindowsAutomatically(false);s.setTextZoom(100);s.setUserAgentString(s.getUserAgentString()+" CineMATE-TV/0.6");s.setCacheMode(WebSettings.LOAD_DEFAULT);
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
   @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){ready=false;navigationGeneration++;forwardedKeys.clear();}
   @Override public void onPageFinished(WebView v,String url){if(v==web&&url!=null&&allowed(Uri.parse(url))){final int generation=navigationGeneration;web.evaluateJavascript(remoteScript+"\n;typeof window.cmAndroidTVKey==='function'",r->{if(generation==navigationGeneration&&web!=null)ready="true".equals(r);});}}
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
  String k=null;switch(e.getKeyCode()){
   case KeyEvent.KEYCODE_DPAD_LEFT:k="left";break;case KeyEvent.KEYCODE_DPAD_RIGHT:k="right";break;case KeyEvent.KEYCODE_DPAD_UP:k="up";break;case KeyEvent.KEYCODE_DPAD_DOWN:k="down";break;case KeyEvent.KEYCODE_DPAD_CENTER:case KeyEvent.KEYCODE_ENTER:k="ok";break;
   case KeyEvent.KEYCODE_CHANNEL_UP:k="channelUp";break;case KeyEvent.KEYCODE_CHANNEL_DOWN:k="channelDown";break;case KeyEvent.KEYCODE_MENU:k="menu";break;
   case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:k="playPause";break;case KeyEvent.KEYCODE_MEDIA_PLAY:k="play";break;case KeyEvent.KEYCODE_MEDIA_PAUSE:k="pause";break;case KeyEvent.KEYCODE_MEDIA_REWIND:k="rewind";break;case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD:k="forward";break;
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
 @Override public void onBackPressed(){if(full!=null){closeFull();if(web!=null&&ready)web.postDelayed(()->{if(ready&&web!=null)dispatchBack();},100);return;}dispatchBack();}
 private void dispatchBack(){if(!ready){if(web!=null&&web.canGoBack())web.goBack();else finish();return;}web.evaluateJavascript("window.cmAndroidTVBack?window.cmAndroidTVBack():false",r->{if(web==null||isFinishing())return;if(!"true".equals(r)){if(web.canGoBack())web.goBack();else new AlertDialog.Builder(this).setTitle("Salir de CineMATE TV").setPositiveButton("Salir",(d,w)->finish()).setNegativeButton("Cancelar",null).show();}});}
 @Override protected void onPause(){super.onPause();if(web!=null){web.onPause();CookieManager.getInstance().flush();}}
 @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();immersive();}
 @Override protected void onDestroy(){dropBrowser();super.onDestroy();}
}

package ar.cinemate.tv;

import android.app.Activity;
import android.app.AlertDialog;
import android.os.Bundle;
import android.graphics.Color;
import android.net.Uri;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;

public class MainActivity extends Activity {
 private static final String HOME="https://cinemateca.pages.dev/tv.html";
 private WebView web;
 private FrameLayout root;
 private View full;
 private WebChromeClient.CustomViewCallback fullCallback;
 private String remoteScript="";
 private boolean ready=false;
 private void immersive(){getWindow().getDecorView().setSystemUiVisibility(5894);}
 @Override public void onCreate(Bundle state){
  super.onCreate(state);getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);immersive();
  try(InputStream in=getAssets().open("remote.js");ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1)out.write(buf,0,n);remoteScript=out.toString("UTF-8");}catch(Exception ignored){}
  root=new FrameLayout(this);root.setBackgroundColor(Color.BLACK);web=new WebView(this);web.setBackgroundColor(Color.BLACK);root.addView(web,new FrameLayout.LayoutParams(-1,-1));setContentView(root);
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setMediaPlaybackRequiresUserGesture(false);s.setUseWideViewPort(true);s.setLoadWithOverviewMode(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setJavaScriptCanOpenWindowsAutomatically(false);
  web.setFocusable(true);web.setFocusableInTouchMode(true);web.requestFocus();
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){if(!req.isForMainFrame())return false;return !allowed(req.getUrl());}
   @Override public boolean shouldOverrideUrlLoading(WebView v,String url){return !allowed(Uri.parse(url));}
   @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){ready=false;}
   @Override public void onPageFinished(WebView v,String url){if(allowed(Uri.parse(url))){web.evaluateJavascript(remoteScript,null);ready=true;}}
   @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError error){if(req.isForMainFrame())new AlertDialog.Builder(MainActivity.this).setTitle("CineMATE TV").setMessage("No se pudo conectar. Verificá Internet.").setPositiveButton("Reintentar",(d,w)->web.loadUrl(HOME)).setNegativeButton("Salir",(d,w)->finish()).show();}
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public void onShowCustomView(View view,CustomViewCallback callback){if(full!=null){callback.onCustomViewHidden();return;}full=view;fullCallback=callback;web.setVisibility(View.INVISIBLE);root.addView(view,new FrameLayout.LayoutParams(-1,-1));immersive();}
   @Override public void onHideCustomView(){closeFull();}
  });
  web.loadUrl(HOME);
 }
 private boolean allowed(Uri u){return "https".equals(u.getScheme())&&"cinemateca.pages.dev".equals(u.getHost());}
 private void closeFull(){if(full==null)return;root.removeView(full);full=null;web.setVisibility(View.VISIBLE);web.requestFocus();WebChromeClient.CustomViewCallback cb=fullCallback;fullCallback=null;if(cb!=null)cb.onCustomViewHidden();immersive();}
 @Override public void onWindowFocusChanged(boolean focus){super.onWindowFocusChanged(focus);if(focus)immersive();}
 @Override public boolean dispatchKeyEvent(KeyEvent e){
  String k=null;switch(e.getKeyCode()){
   case KeyEvent.KEYCODE_DPAD_LEFT:k="left";break;case KeyEvent.KEYCODE_DPAD_RIGHT:k="right";break;case KeyEvent.KEYCODE_DPAD_UP:k="up";break;case KeyEvent.KEYCODE_DPAD_DOWN:k="down";break;case KeyEvent.KEYCODE_DPAD_CENTER:case KeyEvent.KEYCODE_ENTER:k="ok";break;
   case KeyEvent.KEYCODE_CHANNEL_UP:k="channelUp";break;case KeyEvent.KEYCODE_CHANNEL_DOWN:k="channelDown";break;case KeyEvent.KEYCODE_MENU:k="menu";break;
  }
  if(k!=null&&web!=null&&ready){if(e.getAction()==KeyEvent.ACTION_DOWN)web.evaluateJavascript("window.cmAndroidTVKey&&window.cmAndroidTVKey('"+k+"')",null);return true;}
  return super.dispatchKeyEvent(e);
 }
 @Override public void onBackPressed(){if(full!=null){closeFull();return;}if(!ready){finish();return;}web.evaluateJavascript("window.cmAndroidTVBack?window.cmAndroidTVBack():false",r->{if(!"true".equals(r)){if(web.canGoBack())web.goBack();else new AlertDialog.Builder(this).setTitle("Salir de CineMATE TV").setPositiveButton("Salir",(d,w)->finish()).setNegativeButton("Cancelar",null).show();}});}
 @Override protected void onPause(){super.onPause();if(web!=null)web.onPause();}
 @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();immersive();}
 @Override protected void onDestroy(){if(web!=null){web.stopLoading();web.destroy();}super.onDestroy();}
}
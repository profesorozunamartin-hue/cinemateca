package ar.cinemate.mobile;
import android.app.Activity;
import android.app.AlertDialog;
import android.os.Bundle;
import android.graphics.Color;
import android.net.Uri;
import android.view.View;
import android.webkit.*;
import android.widget.FrameLayout;

public class MainActivity extends Activity {
 private static final String HOME="https://cinemateca.pages.dev/";
 private WebView web;
 private FrameLayout root;
 private View full;
 private WebChromeClient.CustomViewCallback fullCallback;
 private boolean errorShown=false;
 private void bars(){getWindow().getDecorView().setSystemUiVisibility(full!=null?5894:0);getWindow().setStatusBarColor(Color.rgb(19,22,27));getWindow().setNavigationBarColor(Color.rgb(19,22,27));}
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  root=new FrameLayout(this);root.setBackgroundColor(Color.BLACK);web=new WebView(this);web.setBackgroundColor(Color.BLACK);root.addView(web,new FrameLayout.LayoutParams(-1,-1));setContentView(root);bars();
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setMediaPlaybackRequiresUserGesture(false);s.setUseWideViewPort(true);s.setLoadWithOverviewMode(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setJavaScriptCanOpenWindowsAutomatically(false);
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){if(!req.isForMainFrame())return false;return !allowed(req.getUrl());}
   @Override public boolean shouldOverrideUrlLoading(WebView v,String url){return !allowed(Uri.parse(url));}
   @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){errorShown=false;}
   @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError err){if(req.isForMainFrame()&&!errorShown&&!isFinishing()){errorShown=true;new AlertDialog.Builder(MainActivity.this).setTitle("CineMATE").setMessage("No se pudo conectar. Verificá Internet.").setPositiveButton("Reintentar",(d,w)->web.loadUrl(HOME)).setNegativeButton("Salir",(d,w)->finish()).show();}}
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public void onShowCustomView(View view,CustomViewCallback callback){if(full!=null){callback.onCustomViewHidden();return;}full=view;fullCallback=callback;web.setVisibility(View.INVISIBLE);root.addView(view,new FrameLayout.LayoutParams(-1,-1));bars();}
   @Override public void onHideCustomView(){closeFull();}
  });
  if(state==null||web.restoreState(state)==null)web.loadUrl(HOME);
 }
 private boolean allowed(Uri u){return "https".equals(u.getScheme())&&"cinemateca.pages.dev".equals(u.getHost());}
 private void closeFull(){if(full==null)return;root.removeView(full);full=null;web.setVisibility(View.VISIBLE);WebChromeClient.CustomViewCallback cb=fullCallback;fullCallback=null;if(cb!=null)cb.onCustomViewHidden();bars();}
 @Override public void onWindowFocusChanged(boolean focus){super.onWindowFocusChanged(focus);if(focus)bars();}
 @Override public void onBackPressed(){if(full!=null){closeFull();return;}if(web.canGoBack())web.goBack();else new AlertDialog.Builder(this).setTitle("Salir de CineMATE").setPositiveButton("Salir",(d,w)->finish()).setNegativeButton("Cancelar",null).show();}
 @Override protected void onSaveInstanceState(Bundle state){web.saveState(state);super.onSaveInstanceState(state);}
 @Override protected void onPause(){super.onPause();if(web!=null){web.onPause();web.pauseTimers();}}
 @Override protected void onResume(){super.onResume();if(web!=null){web.onResume();web.resumeTimers();}bars();}
 @Override protected void onDestroy(){if(web!=null){web.stopLoading();root.removeView(web);web.destroy();}super.onDestroy();}
}
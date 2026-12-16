package ar.cinemate.mobile;
import android.app.Activity;
import android.app.AlertDialog;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.net.Uri;
import android.view.View;
import android.view.MotionEvent;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.content.res.Configuration;
import android.os.Build;
import android.webkit.*;
import android.widget.FrameLayout;

public class MainActivity extends Activity {
 private static final String HOME="https://cinemateca.pages.dev/";
 private WebView web;
 private FrameLayout root;
 private View full;
 private WebChromeClient.CustomViewCallback fullCallback;
 private boolean errorShown=false,foreground=false,landscape=false,checking=false;
 private int navigationGeneration=0,checkSequence=0;
 private final Handler ui=new Handler(Looper.getMainLooper());
 // Evaluate only the trusted top-level page. No JavaScript bridge is exposed to external media frames.
 private static final String PLAYING="(()=>{if(location.origin!=='https://cinemateca.pages.dev'||!document.body)return null;const visible=e=>e&&!e.closest('[hidden]')&&getComputedStyle(e).display!=='none';if(document.documentElement.classList.contains('cm-game-open')||document.body.classList.contains('cm-game-open'))return true;for(const e of document.querySelectorAll('#player:not([hidden]) #screen,.collection-screen:not([hidden])'))if(visible(e)&&(e.querySelector('iframe,video,.cm-episode-mask,.player-cover-loading')||document.body.classList.contains('cm-title-series')))return true;const tv=document.getElementById('tvCover');if(tv&&tv.hidden&&document.getElementById('tvMedia'))return true;if(location.pathname==='/central.html'&&document.querySelector('#media iframe,#media video'))return true;return false})()";
 private static final String LOGO="(()=>{if(location.origin!=='https://cinemateca.pages.dev'||window.__cmMobileLogo)return;window.__cmMobileLogo=true;document.addEventListener('click',e=>{const a=e.target.closest?.('.masthead .logo');if(!a)return;if(location.pathname!=='/'&&location.pathname!=='/index.html'){try{sessionStorage.setItem('cm-mobile-intro-manual','1')}catch(_){}}},true)})()";
 private void orient(boolean next){if(landscape==next)return;landscape=next;setRequestedOrientation(next?ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE:ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);bars();}
 private final Runnable orientationTick=new Runnable(){@Override public void run(){
  if(!foreground||web==null)return;
  if(full!=null){orient(true);}
  else if(!checking&&allowed(Uri.parse(web.getUrl()==null?"":web.getUrl()))){
   checking=true;final int generation=navigationGeneration,sequence=++checkSequence;
   web.evaluateJavascript(PLAYING,value->{if(sequence!=checkSequence)return;checking=false;if(foreground&&generation==navigationGeneration&&full==null&&("true".equals(value)||"false".equals(value)))orient("true".equals(value));});
   ui.postDelayed(()->{if(checkSequence==sequence&&checking){checking=false;checkSequence++;}},1200);
  }
  ui.postDelayed(this,120);
 }};

 private void bars(){boolean viewing=full!=null||landscape;getWindow().getDecorView().setSystemUiVisibility(viewing?5894:0);if(Build.VERSION.SDK_INT>=30){WindowInsetsController controller=getWindow().getInsetsController();if(controller!=null){controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);if(viewing)controller.hide(WindowInsets.Type.systemBars());else controller.show(WindowInsets.Type.systemBars());}}getWindow().setStatusBarColor(Color.rgb(19,22,27));getWindow().setNavigationBarColor(Color.rgb(19,22,27));}
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
  root=new FrameLayout(this);root.setBackgroundColor(Color.BLACK);web=new WebView(this);web.setBackgroundColor(Color.BLACK);root.addView(web,new FrameLayout.LayoutParams(-1,-1));setContentView(root);bars();
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setTextZoom(100);s.setMediaPlaybackRequiresUserGesture(false);s.setUseWideViewPort(true);s.setLoadWithOverviewMode(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setJavaScriptCanOpenWindowsAutomatically(false);s.setUserAgentString(s.getUserAgentString()+" CineMATE-Mobile/0.4");
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){if(!req.isForMainFrame())return false;return !allowed(req.getUrl());}
   @Override public boolean shouldOverrideUrlLoading(WebView v,String url){return !allowed(Uri.parse(url));}
   @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){errorShown=false;navigationGeneration++;checkSequence++;checking=false;if(full==null)orient(false);}
   @Override public void onPageFinished(WebView v,String url){if(allowed(Uri.parse(url))){v.evaluateJavascript(LOGO,null);}}
   @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError err){if(req.isForMainFrame()&&!errorShown&&!isFinishing()){errorShown=true;new AlertDialog.Builder(MainActivity.this).setTitle("CineMATE").setMessage("No se pudo conectar. Verificá Internet.").setPositiveButton("Reintentar",(d,w)->web.loadUrl(HOME)).setNegativeButton("Salir",(d,w)->finish()).show();}}
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public void onShowCustomView(View view,CustomViewCallback callback){if(full!=null){callback.onCustomViewHidden();return;}full=view;fullCallback=callback;web.setVisibility(View.INVISIBLE);root.addView(view,new FrameLayout.LayoutParams(-1,-1));orient(true);bars();}
   @Override public void onHideCustomView(){closeFull();}
  });
  if(state==null||web.restoreState(state)==null)web.loadUrl(HOME);
 }
 private boolean allowed(Uri u){return "https".equals(u.getScheme())&&"cinemateca.pages.dev".equals(u.getHost());}
 private void closeFull(){if(full==null)return;root.removeView(full);full=null;web.setVisibility(View.VISIBLE);WebChromeClient.CustomViewCallback cb=fullCallback;fullCallback=null;if(cb!=null)cb.onCustomViewHidden();bars();}
 @Override public void onConfigurationChanged(Configuration configuration){super.onConfigurationChanged(configuration);bars();ui.postDelayed(()->bars(),120);}
 @Override public boolean dispatchTouchEvent(MotionEvent event){
  if(web!=null&&landscape&&(event.getActionMasked()==MotionEvent.ACTION_DOWN||event.getActionMasked()==MotionEvent.ACTION_UP)&&allowed(Uri.parse(web.getUrl()==null?"":web.getUrl())))web.evaluateJavascript("(()=>{const s=document.querySelector('.cm-phone-browser-view.cm-pilot-expanded');if(s)s.dispatchEvent(new CustomEvent('cinemate:mobileactivity',{bubbles:true}));})()",null);
  return super.dispatchTouchEvent(event);
 }
 @Override public void onWindowFocusChanged(boolean focus){super.onWindowFocusChanged(focus);if(focus)bars();}
 @Override public void onBackPressed(){if(full!=null){closeFull();return;}if(web.canGoBack())web.goBack();else new AlertDialog.Builder(this).setTitle("Salir de CineMATE").setPositiveButton("Salir",(d,w)->finish()).setNegativeButton("Cancelar",null).show();}
 @Override protected void onSaveInstanceState(Bundle state){web.saveState(state);super.onSaveInstanceState(state);}
 @Override protected void onPause(){foreground=false;checking=false;checkSequence++;ui.removeCallbacks(orientationTick);super.onPause();if(web!=null){web.onPause();web.pauseTimers();}}
 @Override protected void onResume(){super.onResume();foreground=true;ui.removeCallbacks(orientationTick);ui.post(orientationTick);if(web!=null){web.onResume();web.resumeTimers();}bars();}
 @Override protected void onDestroy(){foreground=false;ui.removeCallbacks(orientationTick);if(web!=null){web.stopLoading();root.removeView(web);web.destroy();}super.onDestroy();}
}
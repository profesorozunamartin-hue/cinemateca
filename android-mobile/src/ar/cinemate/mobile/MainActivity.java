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
import org.json.JSONObject;
import androidx.media3.common.util.UnstableApi;

@UnstableApi
public class MainActivity extends Activity {
 private static final String HOME="https://cinemateca.pages.dev/";
 private WebView web;
 private PublicArtCache artCache;
 private boolean cinemaLocked=false,unlockGesture=false;
 private android.widget.TextView unlockButton;
 private final Runnable hideUnlock=()->{if(unlockButton!=null)unlockButton.setVisibility(View.GONE);};
 private NativeCinemaPlayer nativePlayer;
 private boolean openingNative=false;
 private String nativeSource="";
 private void playerActivity(){
  if(cinemaLocked)return;
  if(nativePlayer!=null){nativePlayer.show();return;}
  if(web!=null&&foreground&&landscape&&full==null&&allowed(Uri.parse(web.getUrl()==null?"":web.getUrl())))
   web.evaluateJavascript(PLAYER_ACTIVITY,null);
 }
 private FrameLayout root;
 private View full;
 private WebChromeClient.CustomViewCallback fullCallback;
 private boolean errorShown=false,foreground=false,landscape=false,checking=false;
 private int navigationGeneration=0,checkSequence=0;
 private final Handler ui=new Handler(Looper.getMainLooper());
 // Evaluate only the trusted top-level page. No JavaScript bridge is exposed to external media frames.
 private static final String PLAYING="(()=>{if(location.origin!=='https://cinemateca.pages.dev'||!document.body)return null;\n const visible=e=>e&&!e.closest('[hidden]')&&getComputedStyle(e).display!=='none';\n if(!document.getElementById('cm-app-only-10')){const s=document.createElement('style');s.id='cm-app-only-10';s.textContent=\"\\nhtml.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded:has(>iframe){--cm-mobile-edge:0px;--cm-native-top:0px;padding:0!important;overflow:hidden!important;background:#000}\\nhtml.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded:has(>iframe)>iframe{position:absolute!important;inset:0!important;height:100%!important;width:100%!important;max-width:none!important;max-height:none!important;border:0!important}\\nhtml.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded:has(>iframe)>.cm-native-settings,html.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded:has(>iframe)>.cm-mobile-reveal,html.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded:has(>iframe)>.cm-pilot-exit{display:none!important}\\nhtml.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded:has(>iframe)>.cm-app-plaque{box-sizing:border-box!important;position:absolute!important;display:flex!important;align-items:center!important;height:clamp(32px,10dvh,40px)!important;min-height:0!important;gap:8px!important;border:1px solid #d8ad52!important;border-radius:9px!important;background:linear-gradient(115deg,#10171e,#0a2535 58%,#10171e)!important;padding:3px 10px!important;pointer-events:none!important;box-shadow:inset 0 1px 8px #82a5b426!important;visibility:hidden!important;opacity:0!important;transition:opacity .18s ease,visibility .18s!important;transform:none!important;overflow:hidden!important;z-index:15!important}\\nhtml.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded:has(>iframe)>.cm-native-player-title.cm-app-plaque{top:6px!important;left:8px!important;right:auto!important;width:max-content!important;max-width:calc(100% - 152px)!important;height:clamp(42px,13dvh,50px)!important}\\nhtml.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded:has(>iframe)>.cm-vod-brand.cm-app-plaque{bottom:6px!important;right:8px!important;left:auto!important;width:max-content!important;max-width:calc(100% - 16px)!important}\\nhtml.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded[data-cm-app-provider=\\\"okru\\\"]>.cm-native-player-title.cm-app-plaque,html.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded[data-cm-app-provider=\\\"drive\\\"]>.cm-native-player-title.cm-app-plaque{max-width:calc(100% - 16px)!important}\\nhtml.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded:has(>iframe)>.cm-app-plaque.cm-app-awake{visibility:visible!important;opacity:1!important}\\nhtml.cm-native-mobile .cinema .cm-app-plaque img{height:26px!important;width:26px!important;object-fit:contain;flex:none}\\nhtml.cm-native-mobile .cinema .cm-app-plaque strong{font:700 clamp(16px,4.7dvh,20px) Georgia,serif!important;color:#fff!important;flex:none}\\nhtml.cm-native-mobile .cinema .cm-app-plaque strong b{color:#dfbd7d!important}\\nhtml.cm-native-mobile .cinema .cm-app-plaque .cm-app-copy{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border-left:1px solid #bca36b;padding-left:8px;font:italic 700 clamp(13px,3.8dvh,16px) Georgia,serif;color:white}\\nhtml.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded>.player-cover-fading{transition-duration:.18s!important}\\nhtml.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded:has(>iframe){position:fixed!important;inset:0!important;width:100vw!important;height:100dvh!important;max-width:none!important;max-height:none!important;margin:0!important;border:0!important;border-radius:0!important}\\nhtml.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded>.cm-vod-brand.cm-app-plaque .cm-app-lock{pointer-events:auto!important;flex:none;display:grid;place-items:center;width:32px;height:32px;border:0;border-left:1px solid #bca36b;background:transparent;color:#f1e0bc;padding:4px;cursor:pointer}\\nhtml.cm-native-mobile .cinema .cm-app-lock svg{width:19px;height:19px;stroke:currentColor;fill:none;stroke-width:1.8}\\nhtml.cm-native-mobile .cinema .cm-app-plaque:not(.cm-app-awake) .cm-app-lock{pointer-events:none!important}\\n\";document.head.append(s)}\n const game=document.documentElement.classList.contains('cm-game-open')||document.body.classList.contains('cm-game-open');if(game)return {playing:true};\n for(const e of document.querySelectorAll('#player:not([hidden]) #screen,.collection-screen:not([hidden])')){\n if(!visible(e))continue;\n const v=e.querySelector(':scope > video'),frame=e.querySelector(':scope > iframe');\n const f=e.querySelector('iframe,video,.cm-episode-mask,.player-cover-loading:not([hidden])');if(!f||(!frame&&!v&&!e.classList.contains('cm-pilot-expanded')))continue;\n const title=v?.title||frame?.title||document.getElementById('watchTitle')?.textContent||document.title;\n if(frame){\n  let provider='other';try{const host=new URL(frame.src).hostname;if(/(^|\\.)youtube(?:-nocookie)?\\.com$/.test(host))provider='youtube';else if(/(^|\\.)ok\\.ru$/.test(host))provider='okru';else if(host==='drive.google.com')provider='drive'}catch(_){}if(e.dataset.cmAppProvider!==provider)e.dataset.cmAppProvider=provider;\n  const ready=matchMedia('(orientation: landscape)').matches&&e.classList.contains('cm-pilot-expanded')&&!e.querySelector(':scope > .player-cover:not(.player-cover-fading),:scope > .cm-episode-mask:not(.cm-episode-mask-leaving)')&&!!e.querySelector(':scope > .cm-vod-brand')&&!!e.querySelector(':scope > .cm-native-player-title');\n  if(!ready){frame.__cmAppPlaquesReady=false}\n  else if(!frame.__cmAppPlaquesReady||window.__cmAppActiveFrame!==frame){frame.__cmAppPlaquesReady=true;window.__cmAppActiveFrame=frame;if(!window.__cmAppLocked)window.__cmAppUntil=Date.now()+6000}\n  const plaque=(el,copy)=>{if(!el)return;if(!el.classList.contains('cm-app-plaque')){el.classList.add('cm-app-plaque');const logo=document.createElement('img');logo.src='/mate-transparent-icon.webp';logo.alt='';const name=document.createElement('strong');name.append('Cine');const g=document.createElement('b');g.textContent='MATE';name.append(g);const msg=document.createElement('span');msg.className='cm-app-copy';el.replaceChildren(logo,name,msg)}const msg=el.querySelector('.cm-app-copy');if(msg&&msg.textContent!==copy)msg.textContent=copy;if(el.classList.contains('cm-vod-brand')&&!el.querySelector('.cm-app-lock')){const lock=document.createElement('button');lock.type='button';lock.className='cm-app-lock';lock.title='Bloquear reproducción';lock.setAttribute('aria-label','Bloquear reproducción');lock.innerHTML='<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"5\" y=\"10\" width=\"14\" height=\"11\" rx=\"2\"/><path d=\"M8 10V7a4 4 0 0 1 8 0v3M12 14v3\"/></svg>';lock.onclick=ev=>{ev.stopPropagation();window.__cmAppLocked=true;window.__cmAppLockRequested=true;window.__cmAppUntil=0;for(const p of e.querySelectorAll('.cm-app-plaque'))p.classList.remove('cm-app-awake')};el.append(lock)}const awake=ready&&!window.__cmAppLocked&&Date.now()<(window.__cmAppUntil||0);el.classList.toggle('cm-app-awake',awake)};\n  plaque(e.querySelector(':scope > .cm-native-player-title'),'Estás viendo: '+title);\n  plaque(e.querySelector(':scope > .cm-vod-brand'),'Seguí disfrutando de CineMATE');\n  const api=window.CineMATEContinuity?.nativePlayer?.(frame);\n  if(api){try{const state=api.getPlayerState();if(typeof state==='number'&&!frame.dataset.cmAppInitialized){api.setVolume(100);api.unMute();if(state===-1||state===5)api.playVideo();frame.dataset.cmAppInitialized='1'}if(state===1){const cover=e.querySelector(':scope > .player-cover.player-cover-transition:not(.player-cover-fading)');if(cover&&!cover.dataset.cmAppReady){cover.dataset.cmAppReady='1';cover.classList.add('player-cover-fading');cover.inert=true;cover.setAttribute('aria-hidden','true');setTimeout(()=>{if(cover.isConnected)cover.remove()},220)}}}catch(_){}}\n }\n if(v&&!v.dataset.cmNativeAttempt&&/^https:\\/\\//.test(v.currentSrc||v.src||'')){return {playing:true,url:v.currentSrc||v.src,title,position:Math.max(0,Math.floor((v.currentTime||0)*1000))}}\n return {playing:true,drivePoint:window.__cmDrivePoint?.(),lockRequested:!!window.__cmAppLockRequested}}\n const tv=document.getElementById('tvCover'),theater=document.getElementById('tvTheater'),expand=document.getElementById('tvFullscreen');\n if(document.body.classList.contains('cm-tv')&&tv&&theater&&expand&&document.getElementById('tvMedia')){\n  if(!window.__cmAppTvBound){window.__cmAppTvBound=true;document.addEventListener('click',ev=>{if(ev.target.closest?.('.tv-tune,#tvStart,#tvPower,#tvPrevious,#tvNext')&&!theater.classList.contains('tv-expanded'))window.__cmAppTvEntered=false},true)}\n  if(!tv.hidden){window.__cmAppTvEntered=false;return {playing:theater.classList.contains('tv-expanded')}}\n  if(!window.__cmAppTvEntered){window.__cmAppTvEntered=true;if(!theater.classList.contains('tv-expanded'))expand.click()}\n  return {drivePoint:window.__cmDrivePoint?.(),playing:theater.classList.contains('tv-expanded')||document.fullscreenElement===theater};\n }if(location.pathname==='/central.html'&&document.querySelector('#media iframe,#media video'))return {playing:true};window.__cmAppActiveFrame=null;return {playing:false}})()";
 private static final String PLAYER_POLISH="(()=>{\n if(location.origin!=='https://cinemateca.pages.dev'||!matchMedia('(orientation: landscape)').matches||window.__cmAppLocked)return;\n const selector='html.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded[data-cm-app-provider=\"youtube\"]:has(>iframe)';\n for(const e of document.querySelectorAll(selector)){\n  if(e.closest('[hidden]')||!e.getClientRects().length||e.querySelector(':scope > .player-cover:not(.player-cover-fading),:scope > .cm-episode-mask:not(.cm-episode-mask-leaving)'))continue;\n  const frame=e.querySelector(':scope > iframe'),brand=e.querySelector(':scope > .cm-vod-brand.cm-app-plaque');\n  if(!frame||!brand)continue;\n  let host;try{host=new URL(frame.src).hostname}catch(_){continue}\n  if(!/(^|\\.)youtube(?:-nocookie)?\\.com$/.test(host))continue;\n  if(!document.getElementById('cm-player-polish-0131')){\n   const style=document.createElement('style');style.id='cm-player-polish-0131';\n   style.textContent='.cm-app-mate-mark{display:none!important}@media (orientation: landscape){'+selector+'>.cm-vod-brand.cm-app-plaque{height:clamp(46px,13.5dvh,54px)!important}'+selector+'>.cm-app-mate-mark{position:absolute!important;left:3.2%!important;bottom:6px!important;width:clamp(44px,13dvh,54px)!important;height:clamp(44px,13dvh,54px)!important;display:grid!important;place-items:center;background:#0d1922!important;border-radius:10px;z-index:16!important;opacity:0;visibility:hidden;pointer-events:none;transition:opacity .18s ease,visibility .18s}'+selector+'>.cm-app-mate-mark img{width:82%;height:82%;object-fit:contain;pointer-events:none}'+selector+':has(>.cm-vod-brand.cm-app-awake):not(:has(>.player-cover:not(.player-cover-fading),>.cm-episode-mask:not(.cm-episode-mask-leaving)))>.cm-app-mate-mark{opacity:1;visibility:visible;pointer-events:auto}}';\n   document.head.append(style)\n  }\n  if(!e.querySelector(':scope > .cm-app-mate-mark')){\n   const mark=document.createElement('div');mark.className='cm-app-mate-mark';mark.setAttribute('aria-hidden','true');\n   const img=document.createElement('img');img.src='/mate-transparent-icon.webp';img.alt='';mark.append(img);mark.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation()});e.append(mark)\n  }\n }\n})()";
 private static final String TV_MASK="(()=>{\n if(location.origin!=='https://cinemateca.pages.dev'||!document.body?.classList.contains('cm-tv'))return;\n const theater=document.getElementById('tvTheater'),screen=document.getElementById('tvScreen'),media=document.getElementById('tvMedia');\n if(!theater||!screen||!media)return;\n let layer=screen.querySelector(':scope > .cm-app-tv-mask');\n const active=!!media.querySelector(':scope > video,:scope > iframe')&&matchMedia('(orientation: landscape)').matches&&theater.classList.contains('tv-expanded')&&['tvCover','tvLoading','tvError'].every(id=>document.getElementById(id)?.hidden===true);\n if(!active){if(layer)layer.hidden=true;return}\n if(!document.getElementById('cm-app-tv-mask-css')){\n  const style=document.createElement('style');style.id='cm-app-tv-mask-css';style.textContent='body.cm-tv #tvTheater #tvScreen>.cm-app-tv-mask{position:absolute;inset:0;z-index:3;display:block;background:linear-gradient(to bottom,rgba(8,19,24,.035),transparent 22%,transparent 76%,rgba(8,19,24,.09));touch-action:none;user-select:none;pointer-events:auto}body.cm-tv #tvTheater #tvScreen>.cm-app-tv-mask[hidden]{display:none!important}';document.head.append(style)\n }\n if(!layer){layer=document.createElement('div');layer.className='cm-app-tv-mask';layer.setAttribute('aria-hidden','true');layer.addEventListener('pointerdown',ev=>{ev.preventDefault();ev.stopPropagation();document.getElementById('tvReveal')?.click()});layer.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation()});layer.addEventListener('contextmenu',ev=>ev.preventDefault());screen.append(layer)}\n layer.hidden=false\n})()";
 private static final String PLAYER_ACTIVITY="(()=>{if(!matchMedia('(orientation: landscape)').matches||window.__cmAppLocked)return;const s=document.querySelector('.cm-phone-browser-view.cm-pilot-expanded');if(!s||s.closest('[hidden]')||!s.querySelector(':scope > iframe'))return;window.__cmAppUntil=Date.now()+6000;s.dispatchEvent(new CustomEvent('cinemate:mobileactivity',{bubbles:true}));})()";
 private static final String LOGO="(()=>{if(location.origin!=='https://cinemateca.pages.dev'||window.__cmMobileLogo)return;window.__cmMobileLogo=true;document.addEventListener('click',e=>{const a=e.target.closest?.('.masthead .logo');if(!a)return;if(location.pathname!=='/'&&location.pathname!=='/index.html'){try{sessionStorage.setItem('cm-mobile-intro-manual','1')}catch(_){}}},true)})()";
 private static final String DRIVE_WATCH="(()=>{if(window===top||!/^\\/file\\/d\\/[\\w-]+\\/preview\\/?$/.test(location.pathname))return;\nlet used=false;\nconst send=on=>parent.postMessage({cmDrivePlaying:on},'https://cinemateca.pages.dev');\nfunction cancel(){used=true;send(false)}\ndocument.addEventListener('pointerdown',e=>{if(!used&&e.isTrusted)cancel()},true);\ndocument.addEventListener('playing',e=>{\n const v=e.target;if(used||!(v instanceof HTMLVideoElement)||v.paused)return;\n used=true;send(true);\n for(const event of ['pause','ended','emptied','error','waiting'])v.addEventListener(event,()=>send(false),{once:true});\n},true);\nwindow.addEventListener('pagehide',()=>send(false),{once:true});\n})()";
 private static final String DRIVE_HOST="(()=>{if(top!==window)return;\nlet target=null,seq=0;\nwindow.addEventListener('message',e=>{\n if(e.origin!=='https://drive.google.com'||typeof e.data?.cmDrivePlaying!=='boolean')return;\n const f=[...document.querySelectorAll('#screen>iframe,.collection-screen>iframe,#tvMedia>iframe')].find(i=>i.contentWindow===e.source);\n if(!f||!/^https:\\/\\/drive\\.google\\.com\\/file\\/d\\/[\\w-]+\\/preview(?:[/?#]|$)/.test(f.src))return;\n if(!e.data.cmDrivePlaying){if(target?.f===f)target=null;return}\n if(f.__cmTapped===f.src)return;\n f.__cmTapped=f.src;target={f,src:f.src,at:performance.now(),id:++seq};\n});\nwindow.__cmDrivePoint=(id=0)=>{\n if(!target)return null;\n const {f,src,at}=target,age=performance.now()-at;\n if(!f.isConnected||f.src!==src||age>3500||document.hidden||window.__cmAppLocked){target=null;return null}\n if(age<950||!matchMedia('(orientation: landscape)').matches||!f.closest('.cm-pilot-expanded,#tvTheater.tv-expanded'))return null;\n if(id?target.id!==id||!target.sent:target.sent)return null;\n const r=f.getBoundingClientRect(),x=r.left+r.width*.5,y=r.top+r.height*.35;\n if(r.width<innerWidth*.65||r.height<innerHeight*.6||document.elementFromPoint(x,y)!==f)return null;\n const point={x:x/innerWidth,y:y/innerHeight,id:target.id,age};\n if(id)target=null;else target.sent=true;\n return point;\n};\n})()";
 private long lastTouch=-10000;
 private int gestureEpoch;
 private void installDriveWatch(){
  if(!getPackageName().endsWith(".drivetest"))return;
  if(androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.DOCUMENT_START_SCRIPT)){
   androidx.webkit.WebViewCompat.addDocumentStartJavaScript(web,DRIVE_HOST,java.util.Collections.singleton("https://cinemateca.pages.dev"));
   androidx.webkit.WebViewCompat.addDocumentStartJavaScript(web,DRIVE_WATCH,java.util.Collections.singleton("https://drive.google.com"));
  }
 }
 private boolean tapAllowed(int epoch){
  return epoch==gestureEpoch&&foreground&&landscape&&!cinemaLocked&&full==null&&nativePlayer==null&&!openingNative&&web!=null&&web.hasWindowFocus()&&web.isShown()&&web.getUrl()!=null&&allowed(Uri.parse(web.getUrl()));
 }
 private void driveTap(JSONObject point,int epoch,long first,float prevX,float prevY){
  if(!tapAllowed(epoch))return;
  long now=android.os.SystemClock.uptimeMillis();
  if(now-lastTouch<point.optLong("age",3500)+100||first!=0&&now-first>android.view.ViewConfiguration.getDoubleTapTimeout()-20)return;
  int id=point.optInt("id");
  float x=(float)point.optDouble("x")*web.getWidth(),y=(float)point.optDouble("y")*web.getHeight();
  if(id<=0||!(x>web.getWidth()*.35&&x<web.getWidth()*.65&&y>web.getHeight()*.22&&y<web.getHeight()*.48))return;
  if(first!=0&&(Math.abs(x-prevX)>2||Math.abs(y-prevY)>2))return;
  for(int action:new int[]{MotionEvent.ACTION_DOWN,MotionEvent.ACTION_UP}){
   MotionEvent ev=MotionEvent.obtain(now,android.os.SystemClock.uptimeMillis(),action,x,y,0);
   ev.setSource(android.view.InputDevice.SOURCE_TOUCHSCREEN);
   try{web.dispatchTouchEvent(ev);}finally{ev.recycle();}
  }
  if(first==0)ui.postDelayed(()->{
   if(!tapAllowed(epoch))return;
   web.evaluateJavascript("window.__cmDrivePoint?.("+id+")",value->{try{driveTap(new JSONObject(value),epoch,now,x,y);}catch(Exception ignored){}});
  },100);
 }
 private void orient(boolean next){if(landscape==next)return;landscape=next;if(!next)setCinemaLocked(false);if(next)getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);setRequestedOrientation(next?ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE:ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);bars();}
 private final Runnable orientationTick=new Runnable(){@Override public void run(){
  if(!foreground||web==null)return;
  if(nativePlayer!=null||openingNative||full!=null){orient(true);}
  else if(!checking&&allowed(Uri.parse(web.getUrl()==null?"":web.getUrl()))){
   checking=true;final int generation=navigationGeneration,sequence=++checkSequence;
   web.evaluateJavascript(PLAYING,value->{if(sequence!=checkSequence)return;checking=false;if(foreground&&generation==navigationGeneration&&full==null&&nativePlayer==null&&!openingNative){try{JSONObject state=new JSONObject(value);orient(state.optBoolean("playing"));if(landscape&&state.optBoolean("playing"))web.evaluateJavascript(PLAYER_POLISH,null);if(state.optBoolean("lockRequested")&&!cinemaLocked)setCinemaLocked(true);if(state.optJSONObject("drivePoint")!=null)driveTap(state.optJSONObject("drivePoint"),gestureEpoch,0,0,0);if(state.has("url"))openNative(state);}catch(Exception ignored){}}});
   ui.postDelayed(()->{if(checkSequence==sequence&&checking){checking=false;checkSequence++;}},1200);
  }
  ui.postDelayed(this,nativePlayer!=null||full!=null?750:landscape?180:350);
 }};

 private void bars(){if(Build.VERSION.SDK_INT>=28){android.view.WindowManager.LayoutParams p=getWindow().getAttributes();int cutout=landscape?android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES:android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_DEFAULT;if(p.layoutInDisplayCutoutMode!=cutout){p.layoutInDisplayCutoutMode=cutout;getWindow().setAttributes(p);}}if(Build.VERSION.SDK_INT>=30)getWindow().setDecorFitsSystemWindows(false);boolean viewing=true;getWindow().getDecorView().setSystemUiVisibility(viewing?5894:0);if(Build.VERSION.SDK_INT>=30){WindowInsetsController controller=getWindow().getInsetsController();if(controller!=null){controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);if(viewing)controller.hide(WindowInsets.Type.systemBars());else controller.show(WindowInsets.Type.systemBars());}}getWindow().setStatusBarColor(Color.rgb(19,22,27));getWindow().setNavigationBarColor(Color.rgb(19,22,27));}
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
  setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
  root=new FrameLayout(this);root.setBackgroundColor(Color.BLACK);web=new WebView(this);web.setBackgroundColor(Color.BLACK);web.setOnLongClickListener(v->landscape);root.addView(web,new FrameLayout.LayoutParams(-1,-1));setContentView(root);bars();
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setTextZoom(100);s.setMediaPlaybackRequiresUserGesture(false);s.setUseWideViewPort(true);s.setLoadWithOverviewMode(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setJavaScriptCanOpenWindowsAutomatically(false);s.setSupportMultipleWindows(true);s.setCacheMode(WebSettings.LOAD_DEFAULT);s.setUserAgentString(s.getUserAgentString()+" CineMATE-Mobile/0.14.1");
  installDriveWatch();artCache=PublicArtCache.get(getApplicationContext());
  web.setWebViewClient(new WebViewClient(){
   @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){return artCache==null?null:artCache.intercept(req);}
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){if(req.isForMainFrame())return !allowed(req.getUrl());if(!landscape||!req.hasGesture())return false;Uri u=req.getUrl();String p=u.getPath();if(p==null)return true;return !allowed(u)&&!(p.startsWith("/embed/")||p.startsWith("/videoembed/")||p.startsWith("/player/")||p.endsWith("/preview"));}
   @Override public boolean shouldOverrideUrlLoading(WebView v,String url){return !allowed(Uri.parse(url));}
   @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){errorShown=false;gestureEpoch++;navigationGeneration++;checkSequence++;checking=false;if(full==null)orient(false);}
   @Override public void onPageFinished(WebView v,String url){if(allowed(Uri.parse(url))){v.evaluateJavascript(LOGO,null);}}
   @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError err){if(req.isForMainFrame()&&!errorShown&&!isFinishing()){errorShown=true;new AlertDialog.Builder(MainActivity.this).setTitle("CineMATE").setMessage("No se pudo conectar. Verificá Internet.").setPositiveButton("Reintentar",(d,w)->web.loadUrl(allowed(req.getUrl())?req.getUrl().toString():HOME)).setNegativeButton("Salir",(d,w)->finish()).show();}}
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public boolean onCreateWindow(WebView v,boolean dialog,boolean gesture,android.os.Message resultMsg){return false;}
   @Override public void onShowCustomView(View view,CustomViewCallback callback){if(full!=null){callback.onCustomViewHidden();return;}full=view;fullCallback=callback;web.setVisibility(View.INVISIBLE);root.addView(view,new FrameLayout.LayoutParams(-1,-1));orient(true);bars();}
   @Override public void onHideCustomView(){closeFull();}
  });
  if(state==null||web.restoreState(state)==null)web.loadUrl(HOME);
 }
 private void openNative(JSONObject data){
  if(nativePlayer!=null||openingNative||!foreground)return;
  Uri uri=Uri.parse(data.optString("url"));if(!"https".equals(uri.getScheme())||uri.getHost()==null||uri.getUserInfo()!=null)return;
  openingNative=true;nativeSource=uri.toString();final String src=JSONObject.quote(nativeSource);
  final int generation=navigationGeneration;
  web.evaluateJavascript("(()=>{const v=[...document.querySelectorAll('#screen>video,.collection-screen>video')].find(x=>(x.currentSrc||x.src)==="+src+");if(!v)return false;v.dataset.cmNativeAttempt='1';v.pause();return true})()",result->{
   openingNative=false;if(!"true".equals(result)||!foreground||generation!=navigationGeneration||nativePlayer!=null)return;
   try{
    orient(true);
    nativePlayer=new NativeCinemaPlayer(this,uri,data.optString("title","CineMATE"),data.optLong("position",0),()->setCinemaLocked(true),(position,fallback)->{
     NativeCinemaPlayer previous=nativePlayer;nativePlayer=null;setCinemaLocked(false);
     if(previous!=null)root.removeView(previous.view());
     web.setVisibility(View.VISIBLE);bars();
     if(fallback){
      web.evaluateJavascript("(()=>{const v=[...document.querySelectorAll('#screen>video,.collection-screen>video')].find(x=>(x.currentSrc||x.src)==="+src+");if(v){try{v.currentTime="+(position/1000.0)+"}catch(_){}v.play().catch(()=>{})}})()",null);
     }else{
      web.evaluateJavascript("(()=>{if(history.state?.cmLocalView?.keys?.length){history.back();return true}const b=document.querySelector('#close,.cm-view-back');if(b){b.click();return true}return false})()",null);
     }
    });
    root.addView(nativePlayer.view(),new FrameLayout.LayoutParams(-1,-1));web.setVisibility(View.INVISIBLE);bars();
   }catch(Exception error){nativePlayer=null;web.setVisibility(View.VISIBLE);web.evaluateJavascript("(()=>{const v=[...document.querySelectorAll('#screen>video,.collection-screen>video')].find(x=>(x.currentSrc||x.src)==="+src+");if(v)v.play().catch(()=>{})})()",null);}
  });
 }
 private int dp(float x){return Math.round(x*getResources().getDisplayMetrics().density);}
 private void setCinemaLocked(boolean locked){
  cinemaLocked=locked;unlockGesture=false;ui.removeCallbacks(hideUnlock);
  if(unlockButton!=null)unlockButton.setVisibility(View.GONE);
  if(nativePlayer!=null)nativePlayer.setLocked(locked);
  if(web!=null&&allowed(Uri.parse(web.getUrl()==null?"":web.getUrl())))web.evaluateJavascript("(()=>{window.__cmAppLocked="+locked+";window.__cmAppLockRequested=false;window.__cmAppUntil="+(locked?"0":"Date.now()+6000")+";if(window.__cmAppLocked)for(const p of document.querySelectorAll('.cm-app-plaque'))p.classList.remove('cm-app-awake')})()",null);
 }
 private void revealUnlock(){
  if(unlockButton==null){
   unlockButton=new android.widget.TextView(this);unlockButton.setText("🔒");unlockButton.setTextSize(20);unlockButton.setTextColor(Color.WHITE);unlockButton.setGravity(android.view.Gravity.CENTER);unlockButton.setContentDescription("Desbloquear reproducción");
   android.graphics.drawable.GradientDrawable bg=new android.graphics.drawable.GradientDrawable();bg.setColor(Color.rgb(12,33,39));bg.setCornerRadius(dp(12));bg.setStroke(dp(1),Color.rgb(184,154,94));unlockButton.setBackground(bg);unlockButton.setOnClickListener(v->{setCinemaLocked(false);playerActivity();});
   FrameLayout.LayoutParams lp=new FrameLayout.LayoutParams(dp(48),dp(48),android.view.Gravity.CENTER);root.addView(unlockButton,lp);
  }
  unlockButton.bringToFront();unlockButton.setVisibility(View.VISIBLE);ui.removeCallbacks(hideUnlock);ui.postDelayed(hideUnlock,3000);
 }
 private boolean allowed(Uri u){return "https".equals(u.getScheme())&&"cinemateca.pages.dev".equals(u.getHost());}
 private void closeFull(){if(full==null)return;root.removeView(full);full=null;web.setVisibility(View.VISIBLE);WebChromeClient.CustomViewCallback cb=fullCallback;fullCallback=null;if(cb!=null)cb.onCustomViewHidden();bars();}
 @Override public void onConfigurationChanged(Configuration configuration){super.onConfigurationChanged(configuration);bars();ui.postDelayed(()->{bars();playerActivity();},120);}
 @Override public boolean dispatchTouchEvent(MotionEvent event){
  int action=event.getActionMasked();if(action==MotionEvent.ACTION_DOWN){gestureEpoch++;lastTouch=android.os.SystemClock.uptimeMillis();}
  if(cinemaLocked){if(action==MotionEvent.ACTION_DOWN){android.graphics.Rect r=new android.graphics.Rect();unlockGesture=unlockButton!=null&&unlockButton.getVisibility()==View.VISIBLE&&unlockButton.getGlobalVisibleRect(r)&&r.contains((int)event.getRawX(),(int)event.getRawY());if(!unlockGesture)revealUnlock();}if(unlockGesture)return super.dispatchTouchEvent(event);return true;}
  if(action==MotionEvent.ACTION_DOWN||action==MotionEvent.ACTION_UP)playerActivity();
  if(action==MotionEvent.ACTION_UP&&foreground&&!landscape){ui.removeCallbacks(orientationTick);ui.postDelayed(orientationTick,60);}
  return super.dispatchTouchEvent(event);
 }
 @Override public void onWindowFocusChanged(boolean focus){super.onWindowFocusChanged(focus);if(focus)bars();}
 @Override public void onBackPressed(){if(cinemaLocked){setCinemaLocked(false);playerActivity();return;}if(nativePlayer!=null){nativePlayer.close(false);return;}if(full!=null){closeFull();return;}if(landscape&&web!=null){web.evaluateJavascript("(()=>{const back=document.getElementById('gameBack');if(back&&document.documentElement.classList.contains('cm-game-open')){back.click();return true}const tv=document.getElementById('tvTheater');if(document.body.classList.contains('cm-tv')&&tv?.classList.contains('tv-expanded')){if(document.getElementById('tvPower')?.getAttribute('aria-pressed')==='true')document.getElementById('tvPower').click();if(tv.classList.contains('tv-expanded'))document.getElementById('tvFullscreen')?.click();return true}const s=document.querySelector('.cm-phone-browser-view.cm-pilot-expanded');if(s&&window.CineMATEContinuity?.mobileBack){window.CineMATEContinuity.mobileBack(s);return true}return false})()",v->{if(!foreground||web==null)return;if(!"true".equals(v)){if(web.canGoBack())web.goBack();else web.loadUrl(HOME);}ui.removeCallbacks(orientationTick);ui.post(orientationTick);});return;}if(web.canGoBack())web.goBack();else new AlertDialog.Builder(this).setTitle("Salir de CineMATE").setPositiveButton("Salir",(d,w)->finish()).setNegativeButton("Cancelar",null).show();}
 @Override protected void onSaveInstanceState(Bundle state){web.saveState(state);super.onSaveInstanceState(state);}
 @Override protected void onPause(){gestureEpoch++;ui.removeCallbacks(hideUnlock);if(unlockButton!=null)unlockButton.setVisibility(View.GONE);if(nativePlayer!=null)nativePlayer.pause();foreground=false;checking=false;checkSequence++;ui.removeCallbacks(orientationTick);super.onPause();if(web!=null){web.onPause();web.pauseTimers();}}
 @Override protected void onResume(){super.onResume();if(nativePlayer!=null)nativePlayer.resume();foreground=true;ui.removeCallbacks(orientationTick);ui.post(orientationTick);if(web!=null){web.onResume();web.resumeTimers();}bars();}
 @Override protected void onDestroy(){if(nativePlayer!=null){nativePlayer.dispose();nativePlayer=null;}foreground=false;ui.removeCallbacksAndMessages(null);if(web!=null){web.stopLoading();root.removeView(web);web.destroy();}super.onDestroy();}
}
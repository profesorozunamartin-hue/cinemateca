package ar.cinemate.mobile;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.ImageView;
import android.widget.SeekBar;
import android.widget.ProgressBar;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.TrackSelectionParameters;
import androidx.media3.common.Tracks;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.ui.PlayerView;
import androidx.media3.ui.AspectRatioFrameLayout;
import java.util.ArrayList;
import java.util.TreeSet;
import java.util.Locale;

@UnstableApi
final class NativeCinemaPlayer {
 interface Listener { void closed(long position, boolean fallback); }
 private final Activity activity;
 private final Listener listener;
 private final FrameLayout root;
 private final PlayerView surface;
 private final ExoPlayer player;
 private final Handler ui=new Handler(Looper.getMainLooper());
 private final LinearLayout top,bottom,tools,progress;
 private final TextView play,clock,cc,quality;
 private final SeekBar seek;
 private final TextView sound;
 private final ProgressBar loading;
 private boolean suspended,dragging,closed,pausedByLifecycle,settingsOpen,locked;
 private AlertDialog dialog;
 private final int gold=Color.rgb(220,190,125),white=Color.rgb(246,244,235);
 private int limit=0;
 private final Runnable hide=this::hideControls;
 private void hideControls(){if(!closed&&(locked||(!dragging&&!settingsOpen))){ui.removeCallbacks(tick);top.setVisibility(View.INVISIBLE);bottom.setVisibility(View.INVISIBLE);tools.setVisibility(View.INVISIBLE);progress.setVisibility(View.INVISIBLE);play.setVisibility(View.INVISIBLE);}}
 private final Runnable tick=new Runnable(){public void run(){if(closed||locked||suspended||progress.getVisibility()!=View.VISIBLE)return;refresh();ui.postDelayed(this,300);}};
 NativeCinemaPlayer(Activity a,Uri uri,String title,long start,Runnable onLock,Listener cb){
  activity=a;listener=cb;root=new FrameLayout(a);root.setBackgroundColor(Color.BLACK);
  player=new ExoPlayer.Builder(a).setSeekBackIncrementMs(10000).setSeekForwardIncrementMs(10000).build();
  player.setAudioAttributes(new AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(),true);
  player.setTrackSelectionParameters(player.getTrackSelectionParameters().buildUpon().setMaxVideoSize(Integer.MAX_VALUE,Integer.MAX_VALUE).build());
  surface=new PlayerView(a);surface.setUseController(false);surface.setResizeMode(AspectRatioFrameLayout.RESIZE_MODE_FIT);surface.setShutterBackgroundColor(Color.BLACK);surface.setPlayer(player);
  root.addView(surface,new FrameLayout.LayoutParams(-1,-1));
  loading=new ProgressBar(a);FrameLayout.LayoutParams spinner=new FrameLayout.LayoutParams(dp(40),dp(40),Gravity.CENTER);root.addView(loading,spinner);
  top=bar();FrameLayout.LayoutParams t=new FrameLayout.LayoutParams(-2,dp(44),Gravity.TOP|Gravity.START);t.setMargins(dp(8),dp(5),dp(144),0);root.addView(top,t);
  ImageView logo=new ImageView(a);logo.setImageResource(a.getResources().getIdentifier("icon","drawable",a.getPackageName()));logo.setScaleType(ImageView.ScaleType.FIT_CENTER);top.addView(logo,box(30,30));
  TextView name=brand();top.addView(name,box(-2,-1));top.addView(rule(),box(1,26));
  TextView movie=label("Estás viendo: "+title,16);movie.setSingleLine(true);movie.setMaxWidth(dp(310));movie.setEllipsize(android.text.TextUtils.TruncateAt.END);movie.setPadding(dp(8),0,dp(4),0);movie.setTypeface(Typeface.SERIF,Typeface.BOLD_ITALIC);top.addView(movie,box(-2,-1));
  tools=new LinearLayout(a);tools.setGravity(Gravity.CENTER_VERTICAL);FrameLayout.LayoutParams tc=new FrameLayout.LayoutParams(-2,dp(44),Gravity.TOP|Gravity.END);tc.setMargins(0,dp(5),dp(8),0);root.addView(tools,tc);
  cc=button("CC","Subtítulos",()->{boolean disabled=player.getTrackSelectionParameters().disabledTrackTypes.contains(C.TRACK_TYPE_TEXT);player.setTrackSelectionParameters(player.getTrackSelectionParameters().buildUpon().setTrackTypeDisabled(C.TRACK_TYPE_TEXT,!disabled).build());refresh();});tools.addView(cc,box(44,40));
  quality=button("⚙","Calidad y ajustes",this::options);tools.addView(quality,box(44,40));
  sound=button("♪","Silenciar o activar sonido",()->{player.setVolume(player.getVolume()>0?0:1);refresh();});tools.addView(sound,box(44,40));
  bottom=bar();FrameLayout.LayoutParams b=new FrameLayout.LayoutParams(-2,dp(44),Gravity.BOTTOM|Gravity.END);b.setMargins(dp(8),0,dp(8),dp(5));root.addView(bottom,b);
  ImageView mark=new ImageView(a);mark.setImageResource(a.getResources().getIdentifier("icon","drawable",a.getPackageName()));mark.setScaleType(ImageView.ScaleType.FIT_CENTER);bottom.addView(mark,box(30,30));bottom.addView(brand(),box(-2,-1));bottom.addView(rule(),box(1,26));TextView enjoy=label("Seguí disfrutando de CineMATE",16);enjoy.setTypeface(Typeface.SERIF,Typeface.BOLD_ITALIC);enjoy.setSingleLine(true);enjoy.setPadding(dp(8),0,dp(4),0);bottom.addView(enjoy,box(-2,-1));bottom.addView(rule(),box(1,26));bottom.addView(button("🔒","Bloquear reproducción",onLock),box(40,40));
  play=button("Ⅱ","Reproducir o pausar",()->{if(player.isPlaying())player.pause();else player.play();refresh();});play.setTextSize(28);GradientDrawable circle=new GradientDrawable();circle.setShape(GradientDrawable.OVAL);circle.setColor(0x99000000);play.setBackground(circle);root.addView(play,new FrameLayout.LayoutParams(dp(60),dp(60),Gravity.CENTER));
  progress=new LinearLayout(a);progress.setOrientation(LinearLayout.VERTICAL);progress.setPadding(dp(12),0,dp(12),0);progress.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,new int[]{Color.TRANSPARENT,0x99000000}));FrameLayout.LayoutParams pp=new FrameLayout.LayoutParams(-1,dp(52),Gravity.BOTTOM);pp.bottomMargin=dp(49);root.addView(progress,pp);
  clock=label("0:00 / 0:00",12);progress.addView(clock,new LinearLayout.LayoutParams(-1,dp(20)));
  seek=new SeekBar(a);seek.setMax(1000);seek.setProgressTintList(android.content.res.ColorStateList.valueOf(0xffe91b39));seek.setThumbTintList(android.content.res.ColorStateList.valueOf(0xffe91b39));seek.setContentDescription("Posición de reproducción");progress.addView(seek,new LinearLayout.LayoutParams(-1,dp(32)));
  seek.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){public void onStartTrackingTouch(SeekBar s){dragging=true;show();}public void onProgressChanged(SeekBar s,int p,boolean user){if(user)show();}public void onStopTrackingTouch(SeekBar s){long d=player.getDuration();if(d>0&&player.isCurrentMediaItemSeekable())player.seekTo(d*s.getProgress()/1000);dragging=false;show();}});
  surface.setOnClickListener(v->show());
  player.addListener(new Player.Listener(){@Override public void onPlaybackStateChanged(int state){if(closed)return;loading.setVisibility(state==Player.STATE_BUFFERING?View.VISIBLE:View.GONE);if(state==Player.STATE_ENDED){player.pause();show();}refresh();}@Override public void onIsPlayingChanged(boolean playing){if(!closed)refresh();}@Override public void onPlayerError(PlaybackException e){if(closed)return;close(true);}});
  player.setMediaItem(MediaItem.fromUri(uri),Math.max(0,start));player.prepare();player.play();
  a.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);show();
 }
 View view(){return root;}
 private int dp(float n){return Math.round(n*activity.getResources().getDisplayMetrics().density);}
 private LinearLayout.LayoutParams box(int w,int h){return new LinearLayout.LayoutParams(w<0?w:dp(w),h<0?h:dp(h));}
 private GradientDrawable glass(){GradientDrawable d=new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{Color.rgb(24,55,50),Color.rgb(8,25,29)});d.setCornerRadius(dp(12));d.setStroke(dp(1),Color.rgb(160,141,91));return d;}
 private TextView brand(){TextView v=label("CineMATE",20);android.text.SpannableString text=new android.text.SpannableString("CineMATE");text.setSpan(new android.text.style.ForegroundColorSpan(gold),4,8,0);v.setText(text);v.setTypeface(Typeface.SERIF,Typeface.BOLD);v.setPadding(dp(3),0,dp(7),0);return v;}
 private View rule(){View v=new View(activity);v.setBackgroundColor(gold);return v;}
 private LinearLayout bar(){LinearLayout l=new LinearLayout(activity);l.setGravity(Gravity.CENTER_VERTICAL);l.setPadding(dp(5),dp(2),dp(5),dp(2));l.setBackground(glass());return l;}
 private TextView label(String text,int size){TextView v=new TextView(activity);v.setText(text);v.setTextSize(size);v.setTextColor(white);v.setGravity(Gravity.CENTER_VERTICAL);return v;}
 private TextView button(String text,String desc,Runnable action){TextView v=label(text,16);v.setGravity(Gravity.CENTER);v.setContentDescription(desc);v.setFocusable(true);v.setClickable(true);v.setOnClickListener(w->{show();action.run();});return v;}
 void setLocked(boolean value){locked=value;if(value){ui.removeCallbacks(tick);ui.removeCallbacks(hide);ui.postDelayed(hide,6000);}else show();}
 void show(){if(closed||locked||suspended)return;top.setVisibility(View.VISIBLE);bottom.setVisibility(View.VISIBLE);tools.setVisibility(View.VISIBLE);progress.setVisibility(View.VISIBLE);play.setVisibility(View.VISIBLE);ui.removeCallbacks(hide);ui.postDelayed(hide,6000);ui.removeCallbacks(tick);ui.post(tick);}
 private String stamp(long ms){if(ms<0)return "0:00";long sec=ms/1000;return sec>=3600?String.format(Locale.ROOT,"%d:%02d:%02d",sec/3600,(sec/60)%60,sec%60):String.format(Locale.ROOT,"%d:%02d",sec/60,sec%60);}
 private void refresh(){if(closed||suspended||locked||progress.getVisibility()!=View.VISIBLE)return;long d=player.getDuration(),p=player.getCurrentPosition();clock.setText(stamp(p)+" / "+(d>0?stamp(d):"En vivo"));seek.setEnabled(d>0&&player.isCurrentMediaItemSeekable());if(!dragging&&d>0)seek.setProgress((int)Math.min(1000,1000*p/d));sound.setText(player.getVolume()>0?"♪":"×");play.setText(player.isPlaying()?"Ⅱ":"▶");cc.setVisibility(player.getCurrentTracks().containsType(C.TRACK_TYPE_TEXT)?View.VISIBLE:View.GONE);cc.setTextColor(player.getTrackSelectionParameters().disabledTrackTypes.contains(C.TRACK_TYPE_TEXT)?white:gold);quality.setText("⚙");}
 private void options(){if(closed||settingsOpen)return;TreeSet<Integer> heights=new TreeSet<>();for(Tracks.Group group:player.getCurrentTracks().getGroups())if(group.getType()==C.TRACK_TYPE_VIDEO)for(int i=0;i<group.length;i++)if(group.isTrackSupported(i)&&group.getTrackFormat(i).height>0)heights.add(group.getTrackFormat(i).height);
  ArrayList<Integer> values=new ArrayList<>();ArrayList<String> names=new ArrayList<>();values.add(0);names.add("Automática (recomendada)");for(int h:heights.descendingSet()){values.add(h);names.add("Hasta "+h+"p");}
  int index=Math.max(0,values.indexOf(limit));settingsOpen=true;ui.removeCallbacks(hide);
  dialog=new AlertDialog.Builder(activity).setTitle("Calidad de video").setSingleChoiceItems(names.toArray(new String[0]),index,(d,i)->{limit=values.get(i);TrackSelectionParameters.Builder p=player.getTrackSelectionParameters().buildUpon();p.setMaxVideoSize(Integer.MAX_VALUE,limit==0?Integer.MAX_VALUE:limit);player.setTrackSelectionParameters(p.build());d.dismiss();}).setNegativeButton("Cerrar",null).create();
  dialog.setOnDismissListener(d->{settingsOpen=false;dialog=null;show();});dialog.show();
 }
 void pause(){if(closed)return;suspended=true;ui.removeCallbacks(tick);ui.removeCallbacks(hide);if(locked)hideControls();pausedByLifecycle=player.getPlayWhenReady();player.pause();}
 void resume(){if(closed)return;suspended=false;if(progress.getVisibility()==View.VISIBLE)show();if(pausedByLifecycle){pausedByLifecycle=false;player.play();}}
 void close(boolean fallback){if(closed)return;closed=true;long pos=player.getCurrentPosition();ui.removeCallbacksAndMessages(null);if(dialog!=null)dialog.dismiss();surface.setPlayer(null);player.release();activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);listener.closed(pos,fallback);}
 void dispose(){if(closed)return;closed=true;ui.removeCallbacksAndMessages(null);if(dialog!=null)dialog.dismiss();surface.setPlayer(null);player.release();activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);}
}

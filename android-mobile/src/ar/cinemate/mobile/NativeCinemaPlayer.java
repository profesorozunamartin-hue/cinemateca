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
 private final LinearLayout top,bottom;
 private final TextView play,clock,cc,quality;
 private final SeekBar seek,volume;
 private final ProgressBar loading;
 private boolean dragging,closed,pausedByLifecycle,settingsOpen;
 private AlertDialog dialog;
 private final int gold=Color.rgb(220,190,125),white=Color.rgb(246,244,235);
 private int limit=0;
 private final Runnable hide=this::hideControls;
 private void hideControls(){if(!closed&&!dragging&&!settingsOpen){top.setVisibility(View.INVISIBLE);bottom.setVisibility(View.INVISIBLE);}}
 private final Runnable tick=new Runnable(){public void run(){if(closed)return;refresh();ui.postDelayed(this,300);}};
 NativeCinemaPlayer(Activity a,Uri uri,String title,long start,Listener cb){
  activity=a;listener=cb;root=new FrameLayout(a);root.setBackgroundColor(Color.BLACK);
  player=new ExoPlayer.Builder(a).setSeekBackIncrementMs(10000).setSeekForwardIncrementMs(10000).build();
  player.setAudioAttributes(new AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(),true);
  player.setTrackSelectionParameters(player.getTrackSelectionParameters().buildUpon().setMaxVideoSize(Integer.MAX_VALUE,Integer.MAX_VALUE).build());
  surface=new PlayerView(a);surface.setUseController(false);surface.setResizeMode(AspectRatioFrameLayout.RESIZE_MODE_FIT);surface.setShutterBackgroundColor(Color.BLACK);surface.setPlayer(player);
  root.addView(surface,new FrameLayout.LayoutParams(-1,-1));
  loading=new ProgressBar(a);FrameLayout.LayoutParams spinner=new FrameLayout.LayoutParams(dp(40),dp(40),Gravity.CENTER);root.addView(loading,spinner);
  top=bar();FrameLayout.LayoutParams t=new FrameLayout.LayoutParams(-1,dp(52),Gravity.TOP);t.setMargins(dp(8),dp(5),dp(8),0);root.addView(top,t);
  top.addView(button("‹","Volver",()->close(false)),box(46,44));
  ImageView logo=new ImageView(a);logo.setImageResource(a.getResources().getIdentifier("icon","drawable",a.getPackageName()));logo.setScaleType(ImageView.ScaleType.FIT_CENTER);top.addView(logo,box(36,36));
  TextView name=label("CineMATE",20);name.setTextColor(gold);name.setTypeface(Typeface.SERIF,Typeface.BOLD);top.addView(name,box(-2,-1));
  TextView movie=label(title,16);movie.setSingleLine(true);movie.setEllipsize(android.text.TextUtils.TruncateAt.END);movie.setPadding(dp(10),0,dp(5),0);movie.setTypeface(Typeface.SERIF,Typeface.BOLD);top.addView(movie,new LinearLayout.LayoutParams(0,-1,1));
  cc=button("CC","Subtítulos",()->{boolean disabled=player.getTrackSelectionParameters().disabledTrackTypes.contains(C.TRACK_TYPE_TEXT);player.setTrackSelectionParameters(player.getTrackSelectionParameters().buildUpon().setTrackTypeDisabled(C.TRACK_TYPE_TEXT,!disabled).build());refresh();});top.addView(cc,box(46,44));
  quality=button("HD","Calidad y ajustes",this::options);top.addView(quality,box(48,44));
  bottom=bar();FrameLayout.LayoutParams b=new FrameLayout.LayoutParams(-1,dp(54),Gravity.BOTTOM);b.setMargins(dp(8),0,dp(8),dp(5));root.addView(bottom,b);
  play=button("▶","Reproducir o pausar",()->{if(player.isPlaying())player.pause();else player.play();refresh();});bottom.addView(play,box(46,44));
  bottom.addView(button("−10","Retroceder diez segundos",()->player.seekBack()),box(48,44));bottom.addView(button("+10","Avanzar diez segundos",()->player.seekForward()),box(48,44));
  clock=label("0:00 / 0:00",12);bottom.addView(clock,box(-2,-1));
  seek=new SeekBar(a);seek.setMax(1000);seek.setProgressTintList(android.content.res.ColorStateList.valueOf(gold));seek.setThumbTintList(android.content.res.ColorStateList.valueOf(gold));seek.setContentDescription("Posición de reproducción");bottom.addView(seek,new LinearLayout.LayoutParams(0,dp(44),1));
  seek.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){public void onStartTrackingTouch(SeekBar s){dragging=true;show();}public void onProgressChanged(SeekBar s,int p,boolean user){if(user)show();}public void onStopTrackingTouch(SeekBar s){long d=player.getDuration();if(d>0&&player.isCurrentMediaItemSeekable())player.seekTo(d*s.getProgress()/1000);dragging=false;show();}});
  volume=new SeekBar(a);volume.setMax(100);volume.setProgress(100);volume.setProgressTintList(android.content.res.ColorStateList.valueOf(gold));volume.setThumbTintList(android.content.res.ColorStateList.valueOf(gold));volume.setContentDescription("Volumen");bottom.addView(button("♪","Silenciar o activar sonido",()->{player.setVolume(player.getVolume()>0?0:1);refresh();}),box(42,44));bottom.addView(volume,box(85,44));
  volume.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){public void onStartTrackingTouch(SeekBar s){dragging=true;show();}public void onProgressChanged(SeekBar s,int p,boolean user){if(user){player.setVolume(p/100f);show();}}public void onStopTrackingTouch(SeekBar s){dragging=false;show();}});
  surface.setOnClickListener(v->{if(top.getVisibility()==View.VISIBLE){ui.removeCallbacks(hide);hide.run();}else show();});
  player.addListener(new Player.Listener(){@Override public void onPlaybackStateChanged(int state){if(closed)return;loading.setVisibility(state==Player.STATE_BUFFERING?View.VISIBLE:View.GONE);if(state==Player.STATE_ENDED){player.pause();show();}refresh();}@Override public void onIsPlayingChanged(boolean playing){if(!closed)refresh();}@Override public void onPlayerError(PlaybackException e){if(closed)return;close(true);}});
  player.setMediaItem(MediaItem.fromUri(uri),Math.max(0,start));player.prepare();player.play();
  a.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);show();ui.post(tick);
 }
 View view(){return root;}
 private int dp(float n){return Math.round(n*activity.getResources().getDisplayMetrics().density);}
 private LinearLayout.LayoutParams box(int w,int h){return new LinearLayout.LayoutParams(w<0?w:dp(w),h<0?h:dp(h));}
 private GradientDrawable glass(){GradientDrawable d=new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{Color.rgb(24,55,50),Color.rgb(8,25,29)});d.setCornerRadius(dp(12));d.setStroke(dp(1),Color.rgb(160,141,91));return d;}
 private LinearLayout bar(){LinearLayout l=new LinearLayout(activity);l.setGravity(Gravity.CENTER_VERTICAL);l.setPadding(dp(5),dp(2),dp(5),dp(2));l.setBackground(glass());return l;}
 private TextView label(String text,int size){TextView v=new TextView(activity);v.setText(text);v.setTextSize(size);v.setTextColor(white);v.setGravity(Gravity.CENTER_VERTICAL);return v;}
 private TextView button(String text,String desc,Runnable action){TextView v=label(text,16);v.setGravity(Gravity.CENTER);v.setContentDescription(desc);v.setFocusable(true);v.setClickable(true);v.setOnClickListener(w->{show();action.run();});return v;}
 void show(){if(closed)return;top.setVisibility(View.VISIBLE);bottom.setVisibility(View.VISIBLE);ui.removeCallbacks(hide);ui.postDelayed(hide,5000);}
 private String stamp(long ms){if(ms<0)return "0:00";long sec=ms/1000;return sec>=3600?String.format(Locale.ROOT,"%d:%02d:%02d",sec/3600,(sec/60)%60,sec%60):String.format(Locale.ROOT,"%d:%02d",sec/60,sec%60);}
 private void refresh(){if(closed)return;long d=player.getDuration(),p=player.getCurrentPosition();clock.setText(stamp(p)+" / "+(d>0?stamp(d):"En vivo"));seek.setEnabled(d>0&&player.isCurrentMediaItemSeekable());if(!dragging&&d>0)seek.setProgress((int)Math.min(1000,1000*p/d));volume.setProgress(Math.round(player.getVolume()*100));play.setText(player.isPlaying()?"Ⅱ":"▶");cc.setVisibility(player.getCurrentTracks().containsType(C.TRACK_TYPE_TEXT)?View.VISIBLE:View.GONE);cc.setTextColor(player.getTrackSelectionParameters().disabledTrackTypes.contains(C.TRACK_TYPE_TEXT)?white:gold);quality.setText(limit==0?"AUTO":limit+"p");}
 private void options(){if(closed||settingsOpen)return;TreeSet<Integer> heights=new TreeSet<>();for(Tracks.Group group:player.getCurrentTracks().getGroups())if(group.getType()==C.TRACK_TYPE_VIDEO)for(int i=0;i<group.length;i++)if(group.isTrackSupported(i)&&group.getTrackFormat(i).height>0)heights.add(group.getTrackFormat(i).height);
  ArrayList<Integer> values=new ArrayList<>();ArrayList<String> names=new ArrayList<>();values.add(0);names.add("Automática (recomendada)");for(int h:heights.descendingSet()){values.add(h);names.add("Hasta "+h+"p");}
  int index=Math.max(0,values.indexOf(limit));settingsOpen=true;ui.removeCallbacks(hide);
  dialog=new AlertDialog.Builder(activity).setTitle("Calidad de video").setSingleChoiceItems(names.toArray(new String[0]),index,(d,i)->{limit=values.get(i);TrackSelectionParameters.Builder p=player.getTrackSelectionParameters().buildUpon();p.setMaxVideoSize(Integer.MAX_VALUE,limit==0?Integer.MAX_VALUE:limit);player.setTrackSelectionParameters(p.build());d.dismiss();}).setNegativeButton("Cerrar",null).create();
  dialog.setOnDismissListener(d->{settingsOpen=false;dialog=null;show();});dialog.show();
 }
 void pause(){if(closed)return;pausedByLifecycle=player.isPlaying();player.pause();}
 void resume(){if(!closed&&pausedByLifecycle){pausedByLifecycle=false;player.play();}}
 void close(boolean fallback){if(closed)return;closed=true;long pos=player.getCurrentPosition();ui.removeCallbacksAndMessages(null);if(dialog!=null)dialog.dismiss();surface.setPlayer(null);player.release();activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);listener.closed(pos,fallback);}
 void dispose(){if(closed)return;closed=true;ui.removeCallbacksAndMessages(null);if(dialog!=null)dialog.dismiss();surface.setPlayer(null);player.release();activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);}
}

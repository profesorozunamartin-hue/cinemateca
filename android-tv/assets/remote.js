(()=>{
'use strict';
if(window!==top||location.origin!=='https://cinemateca.pages.dev'||window.cmAndroidTVKey)return;
// The TV catalog owns its focus and only mounts the current rows.
if(/^\/sala-tv(?:\.html)?\/?$/.test(location.pathname))return;
if(!document.body){document.addEventListener('DOMContentLoaded',()=>{if(!window.cmAndroidTVKey)boot()},{once:true});return}
boot();
function boot(){
if(window.cmAndroidTVKey)return;
if(location.hash==='#tvplay'){
 history.replaceState(history.state,'',location.pathname+location.search);
 let tries=0;
 const resume=setInterval(()=>{
  const trigger=document.querySelector('.player-cover-play:not([disabled]),#playSeries:not([disabled]),.cm-title-play-button:not([disabled])');
  if(trigger&&trigger.getClientRects().length){clearInterval(resume);trigger.click()}
  else if(++tries>120)clearInterval(resume);
 },150);
}

const $=id=>document.getElementById(id),html=document.documentElement;
const viewport=document.querySelector('meta[name=viewport]');if(viewport)viewport.content='width=1280';
html.classList.add('cm-android-tv');
const style=document.createElement('style');style.id='cm-android-tv-style';
style.textContent=`
html.cm-android-tv{scroll-behavior:auto!important}
html.cm-android-tv body{overscroll-behavior:none!important}
html.cm-android-tv .catalog-shelf{opacity:1!important;animation:none!important;transform:none!important}
html.cm-android-tv .shelf-rail{scroll-behavior:auto!important;scroll-snap-type:none!important}
html.cm-android-tv .shelf-rail>.film,html.cm-android-tv .shelf-rail>.episode-card,html.cm-android-tv .shelf-rail>.collection-episode-card{animation:none!important;transform:none!important;transition:none!important;opacity:1!important}
html.cm-android-tv .film .poster,html.cm-android-tv .film .details,html.cm-android-tv .shelf-head{animation:none!important;transition:none!important}
html.cm-android-tv .masthead,html.cm-android-tv .masthead *,html.cm-android-tv .shelf-rail .details,html.cm-android-tv .tv-remote{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
html.cm-android-tv .shelf-arrow{pointer-events:none!important}
html.cm-android-tv .cm-tv-playing{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;max-width:none!important;max-height:none!important;margin:0!important;border:0!important;border-radius:0!important;padding:0!important;background:#000;z-index:2147483000!important;overflow:hidden!important}
html.cm-android-tv .cm-tv-playing>iframe,html.cm-android-tv .cm-tv-playing>video{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;border:0!important;object-fit:contain!important}
html.cm-android-tv .cm-tv-playing>.cm-captain-controls{box-sizing:border-box!important;max-width:100%!important;left:0!important;right:0!important;bottom:0!important}
html.cm-android-tv .cm-tv-playing>.cm-captain-header{box-sizing:border-box!important;max-width:100%!important}
html.cm-android-tv .cm-tv-playing:has(>.cm-captain-header)>.cm-tv-branded-head{display:none!important}
html.cm-android-tv .cm-tv-playing:has(>.cm-captain-header)>.cm-tv-actions{top:calc(clamp(52px,12.2%,94px) + 8px)}
html.cm-android-tv .cm-tv-playing:has(>.cm-captain-controls) .cm-tv-transport,html.cm-android-tv .cm-tv-playing:has(>.cm-captain-controls) .cm-tv-provider-entry{display:none!important}
html.cm-android-tv .cm-tv-playing:not(.cm-tv-asleep):not(:has(>.cm-tv-hold,>.player-cover:not(.player-cover-fading),>.cm-episode-mask:not(.cm-episode-mask-leaving)))>:is(.cm-captain-controls,.cm-captain-header){opacity:1!important;visibility:visible!important}
html.cm-android-tv .cm-tv-playing:not(.cm-tv-asleep):not(:has(>.cm-tv-hold,>.player-cover:not(.player-cover-fading),>.cm-episode-mask:not(.cm-episode-mask-leaving)))>.cm-captain-controls{pointer-events:auto!important}
html.cm-android-tv #tvMedia video::-webkit-media-controls{display:none!important}
html.cm-android-tv .cm-tv-playing.cm-tv-asleep>:is(.cm-captain-controls,.cm-captain-header,.cm-vod-brand,.cm-web-title,.cm-pilot-exit,.cm-tv-actions,.cm-tv-branded-head,.cm-desktop-share-cover){visibility:hidden!important;opacity:0!important;pointer-events:none!important}
html.cm-android-tv #tvTheater.cm-tv-asleep :is(.tv-remote-wrap,.cm-tv-topbar,.cm-tv-actions){visibility:hidden!important;opacity:0!important;pointer-events:none!important}
html.cm-android-tv .cm-tv-actions{position:absolute;right:14px;top:12px;z-index:50;display:flex;gap:8px;align-items:center;max-width:95%}
html.cm-android-tv .cm-tv-actions button,html.cm-android-tv .cm-tv-lock-shield button{font:600 16px system-ui;color:#f8f5eb;background:#17262e;border:1px solid #b99a61;border-radius:8px;padding:10px 14px;min-height:42px;cursor:pointer}
html.cm-android-tv .cm-tv-branded-head{position:absolute;left:14px;top:12px;max-width:55%;z-index:49;color:#fff;background:#17262eeb;border:1px solid #b99a61;border-radius:8px;padding:10px 14px;font:600 16px system-ui;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
html.cm-android-tv .cm-tv-hold{position:absolute!important;inset:0!important;z-index:80!important;display:flex!important;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:#101114;overflow:hidden;pointer-events:none;color:#fff}
html.cm-android-tv .cm-tv-hold .cm-tv-cover-art{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.3}
html.cm-android-tv .cm-tv-hold .cm-tv-cover-mate{position:relative;width:84px;height:84px;object-fit:contain}
html.cm-android-tv .cm-tv-hold strong{position:relative;font:700 27px Georgia,serif;color:#e2c18a;text-align:center;max-width:85%}

html.cm-android-tv{--tv-nav:252px;--tv-safe:36px}
html.cm-android-tv.cm-tv-sidebar-layout body{box-sizing:border-box;padding-left:var(--tv-nav)!important}
html.cm-android-tv.cm-tv-sidebar-layout body>.cm-header-shell{height:0!important;position:static!important;overflow:visible!important;pointer-events:auto!important}
html.cm-android-tv.cm-tv-sidebar-layout .masthead{position:fixed!important;inset:0 auto 0 0!important;width:var(--tv-nav)!important;height:100vh!important;box-sizing:border-box;z-index:100!important;transform:none!important;pointer-events:auto!important;background:#14242e!important;border:0!important;border-right:1px solid #354954!important;box-shadow:none!important;overflow:visible!important;transition:none!important}
html.cm-android-tv .masthead:before{display:none!important}
html.cm-android-tv.cm-tv-sidebar-layout .masthead .nav{box-sizing:border-box;display:flex!important;flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important;gap:18px!important;width:100%!important;max-width:none!important;height:100%!important;min-height:0!important;padding:28px 16px 24px!important}
html.cm-android-tv .masthead .logo{order:0!important;display:flex!important;justify-content:center!important;gap:7px!important;flex:0 0 auto!important;margin:0!important;padding:8px 2px!important;border-radius:14px}
html.cm-android-tv .masthead .brand-mark{width:45px!important;height:49px!important}
html.cm-android-tv .masthead .logo span{font-size:31px!important;letter-spacing:-1px!important}
html.cm-android-tv .masthead .header-menu{order:1!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important;flex:1 1 auto!important;gap:3px!important;width:100%!important;min-height:0!important;margin:0!important;overflow:visible!important}
html.cm-android-tv .masthead .header-menu>:is(a,button,.genre-menu,.cm-header-profile){width:100%!important;box-sizing:border-box;margin:0!important}
html.cm-android-tv .masthead .header-menu>a,html.cm-android-tv .masthead .genre-menu>a,html.cm-android-tv .masthead .header-search,html.cm-android-tv .masthead .cm-profile-trigger{box-sizing:border-box;display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:10px!important;width:100%!important;min-height:47px!important;padding:7px 13px!important;border:0!important;border-radius:13px!important;color:#f6f4ed!important;background:transparent!important;font:600 23px/1.2 system-ui,sans-serif!important;text-decoration:none!important;white-space:nowrap!important}
html.cm-android-tv .masthead .genre-menu{display:block!important;position:relative!important}
html.cm-android-tv .masthead .genre-menu>a{padding-right:35px!important}
html.cm-android-tv .masthead .genre-menu>button{position:absolute!important;right:9px!important;top:50%!important;transform:translateY(-50%) rotate(-90deg)!important;pointer-events:none!important;padding:0!important;width:22px!important;height:22px!important;min-height:0!important}
html.cm-android-tv .masthead .genre-menu-panel,html.cm-android-tv .masthead .cm-profile-panel{position:absolute!important;left:calc(100% + 12px)!important;right:auto!important;top:0!important;bottom:auto!important;transform:none!important;min-width:260px!important;max-width:380px!important;max-height:55vh!important;z-index:120!important;background:#1b303b!important;border-radius:14px!important;padding:8px!important;box-shadow:0 8px 24px #0009!important}
html.cm-android-tv .masthead .genre-choice{font-size:22px!important;padding:10px 14px!important;min-height:42px!important;border-radius:10px!important}
html.cm-android-tv .masthead .header-search:after{content:'Buscar';font:inherit}
html.cm-android-tv .masthead .header-search svg{width:25px!important;height:25px!important}
html.cm-android-tv .masthead .cm-profile-trigger:not(.cm-guest):after{content:'Mi cuenta';font:inherit}
html.cm-android-tv .masthead .cm-profile-chevron{order:2!important;margin-left:auto!important;width:18px!important;height:18px!important}
html.cm-android-tv .masthead .cm-profile-trigger:after{order:1!important}
html.cm-android-tv .masthead .cm-header-guest-label{font-size:23px!important}
html.cm-android-tv .masthead .cm-profile-trigger .cm-header-avatar{width:32px!important;height:32px!important;flex:none!important}
html.cm-android-tv .masthead .cm-header-profile{position:relative!important;flex:none!important;align-self:stretch!important;margin:0!important}
html.cm-android-tv .masthead .cm-profile-panel{top:auto!important;bottom:0!important}
html.cm-android-tv.cm-tv-sidebar-layout main{min-width:0!important;max-width:100%!important}
html.cm-android-tv.cm-tv-sidebar-layout .wrap:not(.nav){padding-inline:var(--tv-safe)!important}
html.cm-android-tv.cm-tv-sidebar-layout .hero-content{max-width:100%!important}
html.cm-android-tv.cm-tv-sidebar-layout #heroTitle{font-size:clamp(34px,4.2vw,57px)!important;line-height:1.1!important}
html.cm-android-tv .hero-slide,html.cm-android-tv .hero-art,html.cm-android-tv .film,html.cm-android-tv .episode-card{transition:none!important;animation:none!important}
html.cm-android-tv .cm-tv-remote-focus{outline:none!important;scroll-margin:8px;border-radius:12px!important;box-shadow:0 0 0 3px #e6bd7b88!important}
html.cm-android-tv .masthead .header-menu .cm-tv-remote-focus,html.cm-android-tv .masthead .logo.cm-tv-remote-focus,html.cm-android-tv button.cm-tv-remote-focus{background:#e6bd7b!important;color:#15222b!important;box-shadow:none!important;outline:none!important}
html.cm-android-tv .masthead .header-menu .cm-tv-remote-focus svg{color:#15222b!important}
html.cm-android-tv .film:has(>.poster.cm-tv-remote-focus){outline:none!important;border-radius:14px!important;box-shadow:0 0 0 3px #e6bd7b88!important}
html.cm-android-tv .film>.poster.cm-tv-remote-focus{box-shadow:none!important;outline:none!important}
html.cm-android-tv .film:has(>.poster.cm-tv-remote-focus) .details{color:#e6bd7b!important}
html.cm-android-tv .cm-tv-playing :is(.cm-web-lock,.cm-app-lock,.cm-film-lock,.cm-captain-lock,.cm-pilot-exit,.cm-pilot-fullscreen,.cm-film-full,.cm-film-back,.cm-desktop-share-cover){display:none!important}
html.cm-android-tv .cm-tv-playing>.cm-captain-controls{padding-inline:var(--tv-safe)!important;padding-bottom:20px!important}
html.cm-android-tv .cm-tv-playing>.cm-captain-header{padding-inline:var(--tv-safe)!important}
html.cm-android-tv .cm-tv-playing:has(>.cm-captain-controls)>.cm-tv-actions{display:none!important}
html.cm-android-tv .cm-tv-actions{top:auto!important;right:var(--tv-safe)!important;left:var(--tv-safe)!important;bottom:32px!important;justify-content:center!important;gap:16px!important;max-width:none!important}
html.cm-android-tv .cm-tv-actions button{font-size:22px!important;min-height:52px!important;padding:10px 24px!important;border-radius:26px!important}
html.cm-android-tv .cm-tv-branded-head{left:var(--tv-safe)!important;top:26px!important;font-size:22px!important;border:0!important;background:#14242edb!important}
html.cm-android-tv #cmHomeShortcut{display:none!important}
@media(max-height:680px){html.cm-android-tv .masthead .nav{padding-block:14px!important;gap:8px!important}html.cm-android-tv .masthead .header-menu{gap:1px!important}html.cm-android-tv .masthead .header-menu>a,html.cm-android-tv .masthead .genre-menu>a,html.cm-android-tv .masthead .header-search,html.cm-android-tv .masthead .cm-profile-trigger{min-height:40px!important;font-size:21px!important;padding-block:5px!important}}
@media(max-height:560px){html.cm-android-tv .masthead .nav{padding-block:8px!important;gap:4px!important}html.cm-android-tv .masthead .brand-mark{width:35px!important;height:38px!important}html.cm-android-tv .masthead .header-menu>a,html.cm-android-tv .masthead .genre-menu>a,html.cm-android-tv .masthead .header-search,html.cm-android-tv .masthead .cm-profile-trigger{min-height:36px!important;font-size:20px!important}}
html.cm-android-tv.cm-tv-sidebar-layout{--tv-nav:96px}
html.cm-android-tv.cm-tv-sidebar-layout body{background:radial-gradient(ellipse at 70% 0,#153942,#081419 70%) fixed!important}
html.cm-android-tv.cm-tv-sidebar-layout .masthead{background:linear-gradient(90deg,#071518,transparent)!important;border:none!important;pointer-events:auto!important}
html.cm-android-tv.cm-tv-sidebar-layout .masthead.open-rail{width:370px!important;background:linear-gradient(90deg,#061217 20%,#061217f2 62%,transparent)!important}
html.cm-android-tv.cm-tv-sidebar-layout .masthead .nav,html.cm-android-tv.cm-tv-sidebar-layout .masthead .header-menu{position:static!important;justify-content:center!important;align-items:flex-start!important;padding:0!important;gap:5px!important;transform:none!important;flex-wrap:nowrap!important}
html.cm-android-tv .masthead .logo{position:absolute!important;top:3vh!important;left:27px!important}
html.cm-android-tv .masthead .logo span,html.cm-android-tv [data-retro-menu],html.cm-android-tv a[href*="juegos"],html.cm-android-tv .masthead .genre-menu>button,html.cm-android-tv .masthead .cm-profile-chevron,html.cm-android-tv .masthead [hidden],html.cm-android-tv .shelf-arrow,html.cm-android-tv .masthead .header-search:after,html.cm-android-tv .masthead .cm-profile-trigger:after{display:none!important;content:none!important}
html.cm-android-tv .masthead .header-menu .tv-link{box-sizing:border-box!important;display:flex!important;overflow:hidden!important;white-space:nowrap!important;align-items:center!important;justify-content:flex-start!important;gap:15px!important;padding:0 15px!important;margin:0 0 0 22px!important;width:58px!important;height:min(7.5vh,58px)!important;min-height:0!important;border:0!important;border-radius:14px!important;font:600 22px/1.1 system-ui!important;color:#e3eeef!important;flex:none!important;background:transparent!important}
html.cm-android-tv .masthead .header-menu .tv-link>svg{flex:none!important;width:28px!important;height:28px!important;color:inherit!important}
html.cm-android-tv .masthead.open-rail .header-menu .tv-link{width:246px!important}
html.cm-android-tv .masthead .header-menu .tv-link[aria-current=page]{color:#ffcc83!important;background:#25404a!important}
html.cm-android-tv .masthead .header-menu .tv-link.cm-tv-remote-focus{background:linear-gradient(110deg,#115266,#118478)!important;color:white!important;box-shadow:inset 5px 0 #ffcc83!important}
html.cm-android-tv .masthead .genre-menu-panel:not([hidden]),html.cm-android-tv .masthead .cm-profile-panel:not([hidden]){display:flex!important;flex-direction:column!important;position:fixed!important;inset:12vh auto auto 275px!important;transform:none!important;width:330px!important;max-height:74vh!important;overflow:auto!important;background:#102832!important;padding:12px!important;border-radius:18px!important;z-index:110!important}
html.cm-android-tv .masthead .cm-profile-panel:not([hidden]){inset:85px 40px auto auto!important}
html.cm-android-tv .masthead :is(.genre-choice,.cm-profile-item){flex:none!important;font-size:21px!important;padding:12px!important}
html.cm-android-tv .masthead .header-menu :is(.header-search,.cm-header-profile,.cm-account-link,.tv-time):not([hidden]){position:fixed!important;top:20px!important;right:196px!important;display:flex!important;align-items:center!important;justify-content:center!important;margin:0!important;padding:0!important;width:48px!important;height:48px!important;border-radius:50%!important;background:#19313b!important;color:white!important}
html.cm-android-tv .masthead .header-menu :is(.cm-header-profile,.cm-account-link):not([hidden]){right:132px!important}
html.cm-android-tv .masthead .header-menu .tv-time:not([hidden]){right:32px!important;font:600 22px system-ui!important;width:86px!important;background:transparent!important}
html.cm-android-tv .masthead .header-menu :is(.header-search,.cm-profile-trigger,.cm-account-link).cm-tv-remote-focus{box-shadow:0 0 0 4px #ffcc83!important;border-radius:50%!important}
html.cm-android-tv.cm-tv-sidebar-layout body:not(.film-detail)>main{box-sizing:border-box!important;padding-top:84px!important;max-width:100%!important;min-width:0!important}
html.cm-android-tv .tv-board{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:0 36px 23px 20px}
html.cm-android-tv .tv-board button{position:relative;border:0;padding:0;overflow:hidden;background:#17313c;color:white;border-radius:15px;aspect-ratio:1.94;width:100%;text-align:left}
html.cm-android-tv .tv-board button:nth-child(-n+2){grid-column:span 2;aspect-ratio:1.85}
html.cm-android-tv .tv-board img[hidden]{display:none!important}
html.cm-android-tv .tv-board img{width:100%;height:100%;display:block;object-fit:cover;object-position:center 30%}
html.cm-android-tv .tv-board strong{position:absolute;inset:auto 0 0;padding:22% 6% 6%;font:600 20px/1.1 system-ui;background:linear-gradient(transparent,#031017f5);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
html.cm-android-tv .tv-board button:nth-child(-n+2) strong{font:700 32px/1.1 Georgia}
html.cm-android-tv .tv-board button.cm-tv-remote-focus{transform:scale(1.023)!important;z-index:2;box-shadow:0 0 0 4px #ffcc83!important;color:white!important}
html.cm-android-tv body:is(.catalog-filtered,.film-detail,.cm-auth-view,.cm-page-open) .tv-board,html.cm-android-tv body:has(.tv-board) :is(#hero,#heroControls),html.cm-android-tv body:is(.film-detail,.tv-theater-open) .masthead,html.cm-android-tv body:has(.cm-tv-playing) .masthead{display:none!important}
html.cm-android-tv .cinema .shelf-rail:not(.collection-episode-rail){grid-auto-columns:calc((100% - 4 * var(--rail-gap,16px))/5)!important}
html.cm-android-tv body.cm-tv:not(.tv-theater-open) .tv-layout{display:grid!important;grid-template-columns:minmax(0,1fr) 300px!important;gap:20px!important;height:calc(100vh - 112px)!important}
html.cm-android-tv body.cm-tv:not(.tv-theater-open) .tv-layout>.tv-stage{grid-column:1!important;grid-row:1!important;min-width:0!important}
html.cm-android-tv body.cm-tv:not(.tv-theater-open) .tv-layout>.tv-sidebar{grid-column:2!important;grid-row:1!important;display:flex!important;flex-direction:column!important;position:static!important;transform:none!important;min-height:0!important;width:auto!important}
html.cm-android-tv .tv-channel-name{font-size:19px!important}
html.cm-android-tv .tv-heading{display:none!important}
html.cm-android-tv body.cm-tv #tvChannels{overflow:auto!important;max-height:100%!important;min-height:0!important}
html.cm-android-tv .tv-tune.cm-tv-remote-focus *{color:#09161c!important}
html.cm-android-tv.cm-tv-sidebar-layout body.film-detail{padding-left:0!important}
html.cm-android-tv .cinema #screen:has(>.cm-detail-cover:not(.player-cover-transition,.cm-toky-cover)):not(.cm-tv-playing){height:auto!important;min-height:74vh!important;aspect-ratio:auto!important;overflow:visible!important}
html.cm-android-tv .cinema #screen:not(.cm-tv-playing)>.cm-detail-cover:not(.player-cover-transition,.cm-toky-cover),html.cm-android-tv .cinema .cm-detail-intro .cm-title-layout{display:grid!important;position:relative!important;inset:auto!important;grid-template-columns:53% 45%!important;grid-template-rows:auto minmax(175px,auto) auto!important;gap:14px 2%!important;width:100%!important;box-sizing:border-box!important;padding:24px 30px!important;height:auto!important;max-height:none!important;min-height:490px!important;align-items:start!important;background:#0b1b23!important}
html.cm-android-tv .cinema #screen .cm-detail-cover:not(.player-cover-transition,.cm-toky-cover)>:is(.player-cover-mate,.player-cover-brand){display:none!important}
html.cm-android-tv .cinema #screen:not(.cm-tv-playing) .cm-detail-cover:not(.player-cover-transition,.cm-toky-cover)>.player-cover-art{position:absolute!important;inset:24px 30px auto auto!important;width:42%!important;height:260px!important;object-fit:cover!important;border-radius:18px!important;opacity:.82!important}
html.cm-android-tv .cinema #screen:not(.cm-tv-playing) .cm-detail-cover:not(.player-cover-transition,.cm-toky-cover)>.player-cover-play{position:relative!important;inset:auto!important;transform:none!important;grid-area:1/2/3/3!important;place-self:center!important;z-index:4!important}
html.cm-android-tv .cinema #screen:not(.cm-tv-playing) .cm-detail-cover:not(.player-cover-transition,.cm-toky-cover)>.player-cover-details{display:block!important;position:static!important;grid-area:1/1!important;text-align:left!important;transform:none!important;width:100%!important}
html.cm-android-tv .cinema #screen .player-cover-details h3{font:700 32px/1.08 Georgia!important}
html.cm-android-tv .cinema .cm-title-layout>.cm-title-center{grid-area:1/2/3/3!important}
html.cm-android-tv .cinema :is(#screen .cm-detail-cover:not(.player-cover-transition),.cm-title-layout)>.cm-title-info{position:static!important;grid-area:2/1!important;max-height:240px!important;overflow:auto!important;width:auto!important;text-align:left!important;transform:none!important}
html.cm-android-tv .cinema .cm-title-layout>.cm-title-info{grid-row:1/3!important}
html.cm-android-tv .cinema :is(#screen .cm-detail-cover:not(.player-cover-transition),.cm-title-layout)>.cm-title-similar:not([hidden]){grid-area:3/1/4/3!important;position:static!important;display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:14px!important;width:100%!important;max-width:none!important;transform:none!important}
html.cm-android-tv .cm-title-similar h2{grid-column:1/-1!important}
html.cm-android-tv .cm-title-info p,html.cm-android-tv .cm-title-related strong{font-size:18px!important;line-height:1.35!important}
`;document.head.append(style);
const controls='button,a[href],input:not([type=hidden]),select,textarea,[role="button"][tabindex], [contenteditable=true]';
const icons={
 inicio:'M3 11L12 3L21 11V21H15V14H9V21H3Z',
 peliculas:'M3 9H21V21H3ZM3 9L2 5L20 2L21 6ZM7 5L10 8M14 4L17 7',
 series:'M3 6H21V20H3ZM6 3H18M10 10L15 13L10 16Z',
 infantil:'M3 12A9 9 0 1 0 21 12A9 9 0 1 0 3 12M8 10H9M15 10H16M8 15Q12 19 16 15',
 documentales:'M3 12A9 9 0 1 0 21 12A9 9 0 1 0 3 12M3 12H21M12 3Q4 12 12 21Q20 12 12 3',
 musica:'M9 17V5L20 3V15M9 17A3 3 0 1 1 6 14H9M20 15A3 3 0 1 1 17 12H20',
 biblioteca:'M3 4H7V20H3ZM10 4V20M14 5L18 4L22 19L18 20Z',
 tv:'M2 5H22V18H2ZM8 21H16M10 9L15 12L10 15Z'
};
let savedCard=null,lastNav=null,boardSource=null;
const gamePath=p=>/^\/(?:juegos|retro|games)(?:\.html|\/|$)/i.test(p);
document.addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(a&&gamePath(a.pathname)){e.preventDefault();e.stopImmediatePropagation()}},true);
function setupRail(h){
 if(!h)return;
 h.querySelectorAll('[data-retro-menu],a[href*="juegos"],a[href*="/retro"]').forEach(a=>(a.closest('.genre-menu')||a).remove());
 if(!h.querySelector('[data-tv-home]')){const a=document.createElement('a');a.href='/';a.textContent='Destacados';a.dataset.tvHome='1';h.prepend(a)}
 if(!h.querySelector('.tv-time')){
  const t=document.createElement('time');t.className='tv-time';h.append(t);
  const tick=()=>{if(!t.isConnected)return;const d=new Date();t.textContent=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');setTimeout(tick,60000-d.getSeconds()*1000)};tick()
 }
 for(const a of h.querySelectorAll(':scope>a:not(.header-search,.cm-account-link),:scope>.genre-menu>a')){
  if(a.classList.contains('tv-link'))continue;
  const key=a.pathname.split('/')[1].split('.')[0]||'inicio';
  a.classList.add('tv-link');a.setAttribute('aria-label',a.textContent.trim());
  if(a.pathname===location.pathname)a.setAttribute('aria-current','page');
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linejoin':'round','stroke-linecap':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
  path.setAttribute('d',icons[key]||icons.series);svg.append(path);a.prepend(svg);
 }
}
function makeBoard(){
 if(document.body.matches('.film-detail,.catalog-filtered,.cm-auth-view,.cm-tv,.cm-title-series')||!/^\/(?:index|series|peliculas|musica|infantil|documentales)?(?:\.html)?\/?$/.test(location.pathname))return;
 const main=document.querySelector('main'),first=main?.querySelector('.film .poster');
 if(!first||first===boardSource&&main.querySelector('.tv-board'))return;
 const picks=[],seen=new Set();
 for(const el of main.querySelectorAll('.film .poster')){
  if(el.closest('[hidden],[aria-hidden=true],.shelf-reserve')||!el.matches('a[href],button,[role=button]'))continue;
  const img=el.querySelector('img'),name=el.closest('.film').querySelector('h3')?.textContent||el.getAttribute('aria-label')?.replace(/^Ver película: /,'')||img?.alt;
  if(!name||seen.has(name)||!img?.getAttribute('src')||gamePath(el.pathname||''))continue;
  seen.add(name);picks.push({el,name,img});if(picks.length===6)break
 }
 if(picks.length<6)return;
 boardSource=first;const board=document.createElement('section');board.className='tv-board';board.setAttribute('aria-label','Destacados');
 for(const [i,{el,name,img}] of picks.entries()){
  const b=document.createElement('button'),art=new Image(),caption=document.createElement('strong');
  b.type='button';b.setAttribute('aria-label',name);caption.textContent=name;art.alt='';art.decoding='async';art.fetchPriority=i<2?'high':'auto';
  let wide='';try{if(typeof movies!=='undefined'&&Array.isArray(movies))wide=movies.find(m=>m.title===name)?.backdrop||''}catch{}
  art.onerror=()=>{art.onerror=()=>{art.hidden=true};art.src=img.currentSrc||img.src};art.src=/^https:\/\//.test(wide)?wide:img.currentSrc||img.src;
  b.append(art,caption);b.onclick=()=>{savedCard=b;el.click()};board.append(b)
 }
 const old=main.querySelector('.tv-board');if(old)old.replaceWith(board);else main.prepend(board);
}
function railKey(a,key){
 if(activePlayer||scope()!==document||menuPanel())return false;
 const nav=navItems(),idx=nav.indexOf(a),tiles=[...document.querySelectorAll('.tv-board button')],i=tiles.indexOf(a);
 const tools=[...document.querySelectorAll('.masthead .header-search,.masthead .cm-profile-trigger,.masthead .cm-account-link')].filter(actionable);
 const toContent=()=>{const n=[savedCard,tiles[0],document.querySelector('.tv-channel.active .tv-tune'),document.querySelector('.tv-tune'),document.querySelector('.film .poster')].find(actionable)||list().find(x=>!x.closest('.masthead')&&inViewport(x));if(n)mark(n)};
 const toNav=()=>{const n=[lastNav,...nav.filter(x=>x.hasAttribute('aria-current')),...nav].find(actionable);if(n)mark(n,false)};
 if(idx>=0){
  lastNav=a;
  if(key==='up'||key==='down'){const n=nav[idx+(key==='up'?-1:1)]||(key==='up'?tools[0]:null);if(n)mark(n,false);return true}
  if(key==='right'){if(a.pathname!==location.pathname)a.click();else toContent();return true}
  if(key==='ok'){const b=a.closest('.genre-menu')?.querySelector(':scope>button');if(b){b.click();const p=menuPanel(),n=p&&list(p)[0];if(n)mark(n);else if(!p)a.click()}else if(a.pathname===location.pathname)toContent();else a.click();return true}
  return key==='left'
 }
 if(tools.includes(a)&&direction[key]){const j=tools.indexOf(a);if(key==='down')toContent();else if(key==='left'&&!j)toNav();else if(key!=='up')mark(tools[j+(key==='left'?-1:1)],false);return true}
 if(i>=0&&direction[key]){
  savedCard=a;
  if(key==='left'&&(i===0||i===2))toNav();
  else if(key==='up'&&i<2){if(tools.length)mark(tools[0],false);else toNav()}
  else if(key==='down'&&i>=2){const row=[...document.querySelectorAll(rowSelector)].find(r=>shown(r)&&rowCards(r).length);const opts=row?rowCards(row):list().filter(x=>x.matches('.film .poster'));mark(geometric(a,opts,'down')||opts[0])}
  else if(!(key==='right'&&(i===1||i===5)))mark(tiles[key==='up'?Math.floor((i-2)/2):key==='down'?2+i*2:i+(key==='left'?-1:1)]);
  return true
 }
 if(a.id==='tvFullscreen'&&key==='right'){mark(document.querySelector('.tv-channel.active .tv-tune')||document.querySelector('.tv-tune'));return true}
 if(a.matches('.tv-tune')){
  if(key==='ok'){if(a.getAttribute('aria-pressed')==='true'&&$('tvCover')?.hidden)$('tvFullscreen')?.click();else{a.click();mark(document.querySelector('.tv-channel.active .tv-tune'))}return true}
  if(key==='left'){mark($('tvFullscreen'));return true}
  if(key==='down'||key==='up'){const x=a.parentElement[key==='up'?'previousElementSibling':'nextElementSibling']?.querySelector('.tv-tune')||(key==='up'?$('tvSearch'):null);if(x)mark(x);return true}
 }
 if(key==='up'&&rowOf(a)&&tiles.length&&shown(tiles[0])&&rowOf(a)===document.querySelector(rowSelector)){mark(geometric(a,tiles.slice(2),'up')||tiles[2]);return true}
 return false
}

function syncSidebar(){
 const h=document.querySelector('.masthead .header-menu');
 html.classList.toggle('cm-tv-sidebar-layout',!!h&&!document.body.classList.contains('cm-auth-view'));
 if(h){setupRail(h);makeBoard()}
 if(h)for(const b of h.querySelectorAll('.genre-menu>button'))if(b.tabIndex!==-1)b.tabIndex=-1;
 const pause=$('heroPause');if(pause&&pause.getAttribute('aria-label')==='Pausar carrusel'&&!pause.dataset.cmTvPaused){pause.dataset.cmTvPaused='1';pause.click()}
}
const navSelector='.masthead .tv-link';
function navItems(){return [...document.querySelectorAll(navSelector)].filter(actionable)}
function menuPanel(){return [...document.querySelectorAll('.masthead .genre-menu-panel:not([hidden]),.masthead .cm-profile-panel:not([hidden])')].find(shown)}
function closeMenu(p){const b=p?.parentElement?.querySelector(':scope > button');if(b){b.click();mark(p.parentElement.querySelector(':scope > a')||b,false);return true}return false}
const rowSelector='.shelf-rail,.episode-grid';
const direction={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
const profileKey='cm-tv-focus-v5';let memory={};try{memory=JSON.parse(sessionStorage.getItem(profileKey)||'{}')||{}}catch(_){}
const route=()=>location.pathname+location.search+location.hash;
let saveTimer=0,focused=null,moveToken=0,queued=false,activePlayer=null,activeMedia=null,holdTimer=0,sleepTimer=0,lastActivity=0,wasCover=false,live=false,driveReady=false,drivePaused=false;
function rect(x){return x.getBoundingClientRect()}
function shown(x){
 if(!x||!x.isConnected||x.disabled||x.getAttribute('aria-disabled')==='true'||x.closest('[hidden],[inert],[aria-hidden="true"]'))return false;
 const s=getComputedStyle(x);if(s.display==='none'||s.visibility!=='visible'||Number(s.opacity)===0||s.contentVisibility==='hidden'||s.pointerEvents==='none')return false;
 const r=rect(x);return r.width>0&&r.height>0;
}
function inViewport(x){const r=rect(x);return r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth}
function mediaOf(s){return s?.querySelector(':scope > iframe:not([data-toky-preview]),:scope > video')||null}
function playing(){return [...document.querySelectorAll('#player:not([hidden]) #screen,.collection-screen:not([hidden])')].find(s=>shown(s)&&mediaOf(s))||null}
function livePlayer(){const t=$('tvTheater');return shown(t)&&t.classList.contains('tv-expanded')&&$('tvCover')?.hidden? t:null}
function provider(s,m){try{return m?.tagName==='IFRAME'&&new URL(m.src).hostname==='drive.google.com'?'drive':m?.tagName==='VIDEO'?'video':'other'}catch{return 'other'}}
function isDrive(){return provider(activePlayer,activeMedia)==='drive'}
function drivePost(data){if(isDrive())activeMedia.contentWindow?.postMessage(data,'https://drive.google.com')}
function pageLock(s){return s?.querySelector(':scope > .cm-web-shield:not([hidden]),:scope > .cm-app-lock-shield:not([hidden])')}
function modal(){return [...document.querySelectorAll('dialog[open],.cm-intro-overlay[role=dialog]')].filter(shown).pop()||null}
function removeFocus(){if(focused){focused.classList.remove('cm-tv-remote-focus');if(document.activeElement===focused)focused.blur();focused=null}}
function coverPresent(s){return !!s?.querySelector(':scope > .player-cover:not(.player-cover-fading),:scope > .cm-episode-mask:not(.cm-episode-mask-leaving)')}
function setQuiet(on){if(!activePlayer)return;activePlayer.classList.toggle('cm-tv-asleep',on);if(on){removeFocus();if(document.activeElement===activeMedia)activeMedia.blur();if(live)activePlayer.classList.add('tv-controls-hidden')}drivePost({cmQuiet:on})}
function wake(){
 if(!activePlayer)return;
 lastActivity=Date.now();clearTimeout(sleepTimer);setQuiet(false);
 if(live){$('tvReveal')?.click();activePlayer.classList.remove('tv-controls-hidden')}
 else activePlayer.dispatchEvent(new CustomEvent('cinemate:playeractivity',{bubbles:true,detail:{media:activeMedia}}));
 sleepTimer=setTimeout(()=>{if(!activePlayer)return;if(coverPresent(activePlayer)||activePlayer.querySelector(':scope > .cm-tv-hold')||shown($('centralGuide'))||shown(document.querySelector('.tv-sidebar.is-open'))){wake();return}setQuiet(true)},6000);
}
function hold(s,m){
 if(live)return;
 const cover=s.querySelector(':scope > .player-cover,:scope > .cm-episode-mask');
 const layer=document.createElement('div');layer.className='cm-tv-hold';layer.setAttribute('aria-hidden','true');
 const art=cover?.querySelector('img.player-cover-art,img.cm-episode-mask-art')||document.querySelector('#hero .hero-art,.collection-intro-art');
 if(art?.currentSrc||art?.src){const img=document.createElement('img');img.className='cm-tv-cover-art';img.src=art.currentSrc||art.src;img.alt='';layer.append(img)}
 const logo=document.createElement('img');logo.className='cm-tv-cover-mate';logo.src='/mate-transparent-icon.webp';logo.alt='';const title=document.createElement('strong');title.textContent=m.title||document.title;layer.append(logo,title);s.append(layer);
 holdTimer=setTimeout(()=>{if(activePlayer===s&&activeMedia===m){layer.remove();if(!coverPresent(s))wake();schedule()}},6000);
}
function button(parent,label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;parent.append(b);return b}
function playerActions(s,m){
 const actions=document.createElement('div');actions.className='cm-tv-actions';
 const head=document.createElement('div');head.className='cm-tv-branded-head';head.textContent='CineMATE · '+(m.title||document.title);
 if(live)return;
 const native=s.querySelector(':scope > .cm-captain-controls');
 const drive=provider(s,m)==='drive';
 if(!live&&!native&&(drive||m.tagName==='VIDEO')){
  button(actions,'−10 s',()=>mediaCommand('rewind')).className='cm-tv-transport';const toggle=button(actions,'Reproducir / Pausar',()=>mediaCommand('playPause'));toggle.className='cm-tv-play-toggle cm-tv-transport';button(actions,'+10 s',()=>mediaCommand('forward')).className='cm-tv-transport';
 }
 if(!live&&m.tagName==='IFRAME')button(actions,'Controles del video',()=>{wake();removeFocus();m.focus({preventScroll:true})}).className='cm-tv-provider-entry';
 s.append(head);if(actions.childElementCount)s.append(actions);
}
function cleanupPlayer(){
 clearTimeout(holdTimer);clearTimeout(sleepTimer);if(activePlayer){drivePost({cmQuiet:false});activePlayer.classList.remove('cm-tv-playing','cm-tv-asleep');activePlayer.querySelectorAll(':scope > .cm-tv-hold,:scope > .cm-tv-actions,:scope > .cm-tv-branded-head,:scope > .cm-tv-lock-shield').forEach(e=>e.remove())}
 activePlayer=activeMedia=null;live=driveReady=drivePaused=false;wasCover=false;
}
function syncPlayer(){
 const s=playing(),t=s?null:livePlayer(),p=s||t,m=s?mediaOf(s):t?.querySelector('#tvMedia > iframe,#tvMedia > video');
 if(!p||!m){if(activePlayer)cleanupPlayer();return}
 if(activePlayer===p&&activeMedia===m){const covered=coverPresent(p);if(wasCover&&!covered&&!p.querySelector(':scope > .cm-tv-hold'))wake();wasCover=covered;return}
 cleanupPlayer();activePlayer=p;activeMedia=m;live=!!t;wasCover=coverPresent(p);
 if(!live){p.classList.add('cm-tv-playing');hold(p,m)}playerActions(p,m);
 removeFocus();wake();
}
function leavePlayback(s){
 if(pageLock(s)){wake();return true}
 const close=s.closest('#player')?.querySelector('#close')||s.nextElementSibling?.querySelector('.cm-view-back');
 if(close){close.click();return true}
 if(history.state?.cmLocalView?.keys?.length||window.CineMATEBack){history.back();return true}
 return false;
}
function mediaCommand(key){
 if(pageLock(activePlayer)||live)return true;
 const s=activePlayer,m=activeMedia;if(!s||!m)return false;
 const selector=['playPause','play','pause'].includes(key)?'.cm-captain-toggle':key==='rewind'?'.cm-film-rewind':'.cm-captain-skip:not(.cm-film-rewind)';
 const b=s.querySelector(selector);
 if(b&&!b.disabled){if(key==='play'&&!b.classList.contains('paused')||key==='pause'&&b.classList.contains('paused'))return true;b.click();return true}
 if(m.tagName==='VIDEO'){
  if(['play','pause','playPause'].includes(key)){if(key==='play'||key==='playPause'&&m.paused)m.play().catch(()=>{});else m.pause()}
  else if(Number.isFinite(m.duration))m.currentTime=Math.max(0,Math.min(m.duration,m.currentTime+(key==='rewind'?-10:10)));
  return true;
 }
 if(isDrive()&&driveReady){drivePost({cmCommand:key});return true}
 if(m.tagName==='IFRAME'){m.focus({preventScroll:true});return 'native'}
 return false;
}
window.addEventListener('message',e=>{if(e.origin!=='https://drive.google.com'||!isDrive()||e.source!==activeMedia.contentWindow)return;
 if(e.data?.cmDriveReady===true){driveReady=true;drivePost({cmQuiet:activePlayer.classList.contains('cm-tv-asleep')})}
 if(typeof e.data?.cmDrivePaused==='boolean'){driveReady=true;drivePaused=e.data.cmDrivePaused;const b=activePlayer.querySelector('.cm-tv-play-toggle');if(b)b.textContent=drivePaused?'Reproducir':'Pausar';if(drivePaused)wake()}
});
function scope(){
 const d=modal();if(d)return d;
 const guide=$('centralGuide');if(shown(guide))return guide;
 const side=document.querySelector('.tv-sidebar.is-open');if(shown(side))return side;
 if(activePlayer){if(pageLock(activePlayer))return pageLock(activePlayer);return activePlayer}
 if(document.body.classList.contains('film-detail')&&shown($('player')))return $('player');
 return document;
}
function actionable(x){
 if(!shown(x)||x.tabIndex<0||x.matches('.masthead .logo,#heroPause,#heroDots button')||x.matches('.shelf-arrow,#tvReveal,.cm-pilot-exit,.cm-pilot-fullscreen')||x.closest('.shelf-reserve,.cm-tv-hold'))return false;
 if(x.closest('.cm-tv-lock-shield[hidden]')||x.closest('.cm-tv-asleep'))return false;
 if(activePlayer&&!live&&(activePlayer.querySelector(':scope > .cm-tv-hold')||coverPresent(activePlayer)))return false;
 return true;
}
function list(root=scope()){
 if(root!==document)return [...root.querySelectorAll(controls)].filter(actionable);
 const near=new Set([...root.querySelectorAll(rowSelector)].filter(row=>{const r=rect(row);return r.bottom>-innerHeight&&r.top<innerHeight*2}));
 const all=[...root.querySelectorAll(controls)].filter(x=>{const row=rowOf(x);return (!row||near.has(row))&&actionable(x)});
 return all;
}
function rowOf(x){return x?.closest(rowSelector)}
function rowCards(row){return [...row.querySelectorAll(controls)].filter(x=>actionable(x)&&rowOf(x)===row)}
function keyFor(x){const r=rowOf(x),row=r?.closest('.catalog-shelf')?.dataset.shelfKey||r?.getAttribute('aria-label')||'';const ident=x.id||x.getAttribute('href')||x.dataset.episode||x.getAttribute('aria-label')||x.textContent?.trim();return ident?row+'|'+ident:null}
function mark(x,scroll=true){
 if(!shown(x))return false;if(x.closest('.tv-board'))savedCard=x;if(focused!==x)removeFocus();focused=x;document.querySelector('.masthead')?.classList.toggle('open-rail',!!x.closest('.tv-link,.genre-menu-panel'));if(x.matches('.tv-tune,.genre-choice,.cm-profile-item')){x.scrollIntoView({block:'nearest'});scroll=false}x.classList.add('cm-tv-remote-focus');
 try{x.focus({preventScroll:true})}catch(_){x.focus()}
 if(scroll&&x.closest('.masthead')){if(!inViewport(x))x.scrollIntoView({block:'nearest',inline:'nearest'});}
 else if(scroll){const row=rowOf(x),r=rect(x);if(row){const rr=rect(row);if(r.left<rr.left+5)row.scrollLeft+=r.left-rr.left-8;else if(r.right>rr.right-5)row.scrollLeft+=r.right-rr.right+8}
  const y=rect(x);if(y.top<30||y.bottom>innerHeight-24)window.scrollBy(0,y.top<30?y.top-36:y.bottom-innerHeight+30);
  if(!row&&(r.left<0||r.right>innerWidth))x.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'});
 }
 const k=keyFor(x);if(k){memory[route()]=k;clearTimeout(saveTimer);saveTimer=setTimeout(saveMemory,180)}
 return true;
}
function saveMemory(){try{sessionStorage.setItem(profileKey,JSON.stringify(Object.fromEntries(Object.entries(memory).slice(-30))))}catch(_){}}
window.addEventListener('pagehide',saveMemory);
function initial(items){
 if(items.includes(savedCard)&&inViewport(savedCard)&&focused?.matches('.player-cover-play,#close'))return savedCard;if(document.body.classList.contains('film-detail')&&items.some(x=>x.matches('.player-cover-play')))return items.find(x=>x.matches('.player-cover-play'));const remembered=memory[route()];return items.find(x=>inViewport(x)&&remembered&&keyFor(x)===remembered)
 ||items.find(x=>inViewport(x)&&x.matches('.tv-board button,.tv-channel.active .tv-tune'))
 ||items.find(x=>inViewport(x)&&x.matches('#entryForm input:not([type=checkbox]),#heroPlay,.cm-title-play-button,.player-cover-play,.cm-captain-toggle,#tvMobileChannels,.cm-tv-play-toggle'))
 ||items.find(x=>inViewport(x)&&rowOf(x))||items.find(inViewport)||items[0];
}
function geometric(a,items,key){const v=direction[key],r=rect(a),ax=r.left+r.width/2,ay=r.top+r.height/2;let best=null,score=Infinity;
 for(const x of items){if(x===a)continue;const q=rect(x),dx=q.left+q.width/2-ax,dy=q.top+q.height/2-ay,main=dx*v[0]+dy*v[1],cross=Math.abs(dx*v[1]-dy*v[0]);if(main<3)continue;const n=main+cross*4+cross*cross/(main+1);if(n<score){score=n;best=x}}return best
}
function adjacentRow(a,key){
 const row=rowOf(a);if(!row)return false;
 if(key==='left'||key==='right'){
  let card=a;while(card.parentElement&&card.parentElement!==row)card=card.parentElement;
  const step=key==='left'?'previousElementSibling':'nextElementSibling';let next=card[step];
  while(next){const n=(next.matches(controls)&&actionable(next)?next:[...next.querySelectorAll(controls)].find(x=>actionable(x)&&rowOf(x)===row));if(n){mark(n);return true}next=next[step]}
  if(key==='left'){const nav=navItems();if(nav.length)mark(geometric(a,nav,'left')||nav[0])}return true
 }
 const rows=[...scope().querySelectorAll(rowSelector)].filter(r=>r.isConnected&&!r.closest('[hidden],[inert],[aria-hidden=true]'));
 let next=rows[rows.indexOf(row)+(key==='up'?-1:1)];const tail=key==='down'&&!next?scope().querySelector('.discovery-tail'):null;if(!next&&!tail)return false;
 const center=rect(a).left+rect(a).width/2,token=++moveToken;
 const find=()=>{if(!next){const all=[...scope().querySelectorAll(rowSelector)];next=all[all.indexOf(row)+1]}return next?rowCards(next).reduce((best,x)=>!best||Math.abs(rect(x).left+rect(x).width/2-center)<Math.abs(rect(best).left+rect(best).width/2-center)?x:best,null):null};
 let n=find();if(n){mark(n);return true}
 // A reserved shelf is not a focus stop. Materialise it by bringing its row into view.
 (next||tail).scrollIntoView({block:'center',behavior:'auto'});let tries=0;
 const retry=()=>{if(token!==moveToken)return;n=find();if(n)mark(n);else if(++tries<20)setTimeout(retry,30);};setTimeout(retry,30);return true;
}
function gameActive(){return html.classList.contains('cm-game-open')&&!document.querySelector('.cm-config-open')}
function click(x){if(!actionable(x))return false;if(x.matches('input[type=checkbox]')){x.click();return true;}if(x.matches('input:not([type=checkbox],[type=radio],[type=range],[type=button],[type=submit]),textarea,[contenteditable=true]'))return 'keyboard';if(x.matches('select'))return 'native';x.click();syncPlayer();schedule();return true}
window.cmAndroidTVKey=function(key,action='down',repeat=false){
 if(gameActive()&&['left','right','up','down','ok'].includes(key))return 'native';
 if(action!=='down')return false;
 if(repeat&&['ok','menu','playPause','play','pause','channelUp','channelDown'].includes(key))return true;
 syncPlayer();const asleep=activePlayer?.classList.contains('cm-tv-asleep');if(activePlayer)wake();
 if(pageLock(activePlayer)){const items=list();if(!items.includes(focused))mark(initial(items));else if(key==='ok'&&!asleep)return click(focused);return true}
 if(['playPause','play','pause','rewind','forward'].includes(key))return mediaCommand(key);
 if(key==='channelUp'||key==='channelDown'){if(live)$(key==='channelUp'?'tvNext':'tvPrevious')?.click();return true}
 if(key==='menu'&&!activePlayer&&scope()===document&&navItems().length){mark(navItems()[0],false);return true}
 if(key==='menu'){if(live)$('tvMobileChannels')?.click();schedule();return true}
 if(document.activeElement===activeMedia&&activeMedia?.tagName==='IFRAME'&&!asleep)return 'native';
 let a=focused;
 if(!asleep&&a&&document.activeElement===a&&actionable(a)&&scope().contains(a)){
  if(railKey(a,key))return true;
  if(key==='ok'){const result=click(a);if(a.matches('.cm-profile-trigger')){const p=menuPanel();if(p){const n=list(p)[0];if(n)mark(n)}}return result}
  if(a.matches('input[type=range],select')&&(key==='left'||key==='right'))return 'native';
  const panel=menuPanel(),nav=navItems(),idx=nav.indexOf(a);
  if(panel&&panel.contains(a)){if(key==='left')return closeMenu(panel);if(key==='up'||key==='down'){const opts=list(panel),n=opts[opts.indexOf(a)+(key==='down'?1:-1)];if(n)mark(n);return true}}
  if(direction[key]){moveToken++;if(adjacentRow(a,key))return true}
 }
 let items=list();
 if(!asleep&&items.includes(document.activeElement)&&document.activeElement!==a){a=document.activeElement;mark(a,false)}
 if(asleep||!items.includes(a)||document.activeElement!==a){mark(initial(items));return true}
 if(key==='ok')return click(a);
 if(a.matches('input[type=range],select')&&(key==='left'||key==='right'))return 'native';
 if(!direction[key])return true;
 moveToken++;if(adjacentRow(a,key))return true;
 const target=geometric(a,items,key);if(target)mark(target);return true;
};
window.cmAndroidTVLocked=()=>false;
window.cmAndroidTVBack=function(){
 if(!document.querySelector('dialog[open],.cm-intro-overlay')&&/^\/(?:index\.html)?$/.test(location.pathname)&&/CineMATE-TV\/0\.6/.test(navigator.userAgent)){location.replace('/sala-tv');return true}

 moveToken++;syncPlayer();
 if(pageLock(activePlayer)){wake();return true}
 const panel=menuPanel();if(!activePlayer&&panel&&closeMenu(panel))return true;
 if(!activePlayer&&focused?.matches('.tv-link')&&scope()===document){const n=[savedCard,document.querySelector('.tv-board button'),document.querySelector('.tv-tune'),document.querySelector('.film .poster')].find(actionable);if(n){mark(n);return true}}
 if(shown($('centralGuide'))){$('cmGuideClose')?.click();return true}
 if(shown(document.querySelector('.tv-sidebar.is-open'))){$('tvMobileClose')?.click();return true}
 const d=modal();if(d){if(d.classList.contains('cm-intro-overlay'))d.querySelector('.cm-intro-skip')?.click();else{const close=d.querySelector('button[aria-label="Cerrar"],button[aria-label="Volver"],[data-close]');if(shown(close))close.click();else if(d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close?.()}return true}
 if(gameActive()&&$('gameBack')){$('gameBack').click();return true}
 if(activePlayer&&!live)return leavePlayback(activePlayer);
 if(live){if(document.fullscreenElement===activePlayer){document.exitFullscreen?.();return true}return false}
 if(history.state?.cmLocalView?.keys?.length){history.back();return true}
 if(document.body.classList.contains('film-detail')&&$('close')){$('close').click();return true}
 const back=document.querySelector('.cm-surface-back,.cm-library-back');if(shown(back)){back.click();return true}
 return false;
};
function restore(){queued=false;syncSidebar();syncPlayer();if(activePlayer?.classList.contains('cm-tv-asleep')||document.activeElement===activeMedia)return;const root=scope();if(focused&&document.activeElement===focused&&root.contains(focused)&&actionable(focused))return;const items=list(root);if(!items.length)return;mark(items.includes(document.activeElement)?document.activeElement:initial(items),false)}
function schedule(){if(!queued){queued=true;requestAnimationFrame(restore)}}
for(const event of ['popstate','pageshow','cinemate:detail','cinemate:catalog','fullscreenchange'])window.addEventListener(event,schedule);
document.addEventListener('click',schedule,true);
new MutationObserver(records=>{if(records.some(r=>r.type==='childList'&&([...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.classList?.contains('cm-tv-remote-focus')))||r.type==='attributes'&&r.attributeName==='hidden'))schedule()}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
syncSidebar();
schedule();
}
})();


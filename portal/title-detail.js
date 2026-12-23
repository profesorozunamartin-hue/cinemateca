'use strict';
(()=> {
 const make=(tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value!=null)e.textContent=value;return e};
 const clean=v=>typeof v==='string'?v.trim():'';
 const norm=v=>clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ');
 const groupName=v=>norm(v).replace(/\s*[-—–·:]?\s*temporada\s+\d+.*$/,'').trim();
 const words=m=>new Set([m.genre,m.network,m.genres].flat(2).filter(Boolean).flatMap(v=>norm(typeof v==='object'?v.name:v).split(/[,;|·/]+/)).map(v=>v.trim()).filter(v=>v&&!['cine clasico','cine argentino'].includes(v)));
 function names(m){return [...new Set([m.cast,m.castNames,m.actors].flat(2).map(v=>clean(typeof v==='object'?v?.name:v)).filter(Boolean))].slice(0,8)}
 function img(url,cls){if(typeof url!=='string'||!url.trim())return null;let u;try{u=new URL(url,location.origin);if(u.protocol!=='https:'||u.username||u.password)return null}catch{return null}const a=make('img',cls);a.alt='';a.loading='lazy';a.decoding='async';a.onerror=()=>a.remove();a.src=u.href;return a}
 function info(m,summary){const left=make('aside','cm-title-info');left.setAttribute('aria-label','Información del título');
  left.append(make('h2','cm-title-heading','Sinopsis'));
  if(summary){summary.classList.add('cm-title-summary');left.append(summary);if(!clean(summary.textContent)){const empty=make('p','cm-title-empty','Sinopsis no disponible.');left.append(empty);const update=()=>{empty.hidden=!!clean(summary.textContent)};new MutationObserver(update).observe(summary,{childList:true,characterData:true,subtree:true});update()}}
  else left.append(make('p','cm-title-summary',clean(m.synopsis)||'Sinopsis no disponible.'));
  const director=clean(m.director),cast=names(m);
  const credits=make('div','cm-title-credits');
  function field(label,value){if(!value)return;const line=make('p');line.append(make('strong','',label+' '),document.createTextNode(value));credits.append(line)}
  field('Dirección:',director);field('Reparto:',cast.join(', '));if(credits.childNodes.length)left.append(credits);
  return left;
 }
 function similar(m,list,options={}){const panel=make('aside','cm-title-similar');panel.setAttribute('aria-label','Títulos similares');const tags=words(m),seen=new Set([groupName(m.title)]);
  const candidates=(Array.isArray(list)?list:[]).filter(x=>x&&clean(x.title)&&x.hidden!==true&&x.published!==false&&String(x.id??x.slug)!==String(m.id??m.slug)&&!seen.has(groupName(x.title))&&(!options.section||x.section===options.section)).map(x=>({x,score:[...words(x)].filter(t=>tags.has(t)).length})).filter(o=>o.score>0).sort((a,b)=>b.score-a.score);
  panel.append(make('h2','cm-title-heading','Similares'));let n=0;
  for(const {x} of candidates){const key=groupName(x.title);if(seen.has(key))continue;const url=options.href?.(x);if(typeof url!=='string'||!url.startsWith('/')||url.startsWith('//'))continue;seen.add(key);
   const link=make('a','cm-title-related');link.href=url;const art=make('span','cm-title-related-art');const pic=img(options.art?.(x)||x.poster||'','');if(pic){pic.onerror=()=>{pic.remove();art.classList.add('cm-no-related-art')};art.append(pic)}else art.classList.add('cm-no-related-art');const text=make('span','cm-title-related-copy');text.append(make('strong','',x.title),make('small','',[x.year,clean(x.genre).split(/[,·]/)[0]||x.network].filter(Boolean).join(' · ')));link.append(art,text);panel.append(link);if(++n===3)break;
  }
  if(!n)panel.hidden=true;return panel;
 }
 function movie(cover,m,list,options){if(!cover||cover.classList.contains('cm-detail-cover'))return;cover.classList.add('cm-detail-cover');cover.append(info(m),similar(m,list,options));}
 function layout(root,m,list,options={}){if(!root||root.classList.contains('cm-detail-intro'))return;const copy=options.copy,button=options.button;if(!copy||!button)return;
  const title=options.title||copy.querySelector('h1'),meta=options.meta||copy.querySelector('.hero-meta'),summary=options.summary||copy.querySelector('.hero-synopsis');if(!title)return;
  const left=info(m,summary),middle=make('div','cm-title-center'),mark=img('/mate-transparent-hd.webp','cm-title-mate');const brand=make('span','cm-title-brand','CineMATE');const playArea=make('div','cm-title-play-area');if(mark){mark.loading='eager';playArea.append(mark)}button.classList.add('cm-title-play-button');button.setAttribute('aria-label','Reproducir '+m.title);button.textContent='▶';playArea.append(button);middle.append(brand,playArea,title);if(meta)middle.append(meta);
  const right=similar(m,list,options);root.classList.add('cm-detail-intro');copy.classList.add('cm-title-layout');copy.prepend(left,middle,right);return {right,refresh(items){const next=similar(m,items,options);right.replaceWith(next)}};
 }
 window.CineMATETitleDetail=Object.freeze({movie,layout});
})();
// The installed TV WebView injects its remote after the page has loaded.
;(()=>{
 if(!/CineMATE-TV\//.test(navigator.userAgent)||window!==top)return;
 const root=document.documentElement;
 function install(){
  const remote=window.cmAndroidTVKey;
  if(!root.classList.contains('cm-android-tv')||typeof remote!=='function')return;
  observer.disconnect();
  window.cmAndroidTVKey=function(key,action='down',repeat=false){
   const a=document.activeElement;
   const bar=a?.closest('.cm-captain-controls,.cm-vod-brand');
   if(action!=='down'||!bar||!a.matches('input[type=range]:enabled')||
      !bar.closest('.cm-tv-playing:not(.cm-tv-asleep)')||!['left','right','up','down'].includes(key))
    return remote(key,action,repeat);
   // Let the APK handle lock screens, wake timers and modal focus first.
   const result=remote(key==='up'||key==='down'?'right':key,action,repeat);
   if(result!=='native'||document.activeElement!==a)return result;
   if(key==='left'||key==='right'){
    const row=[...bar.querySelectorAll('button,input[type=range],select')].filter(x=>{
     const style=getComputedStyle(x);
     return !x.disabled&&x.tabIndex>=0&&x.offsetWidth&&x.offsetHeight&&style.visibility==='visible'&&style.pointerEvents!=='none'&&Number(style.opacity)>0;
    }).sort((x,y)=>x.getBoundingClientRect().left-y.getBoundingClientRect().left);
    const i=row.indexOf(a),next=row[i+(key==='right'?1:-1)];
    if(i>=0&&next){
     next.focus({preventScroll:true});
     remote('syncFocus','down',false);
    }
   }else{
    const step=a.matches('.cm-captain-volume,.cm-native-vol')?5:10;
    const old=a.value;
    a.valueAsNumber+=(key==='up'?step:-step);
    if(a.value!==old)for(const event of ['input','change'])a.dispatchEvent(new Event(event,{bubbles:true}));
   }
   return true;
  };
 }
 const observer=new MutationObserver(install);
 observer.observe(root,{attributes:true,attributeFilter:['class']});
 install();
})();

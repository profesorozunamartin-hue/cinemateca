'use strict';
(()=>{
 const yt=/^https:\/\/(?:i\d?\.ytimg\.com|img\.youtube\.com)\/vi\/([\w-]{11})\/(?:maxresdefault|sddefault|hqdefault|mqdefault|default)\.jpg(?:\?.*)?$/;
 const tmdb=/^https:\/\/image\.tmdb\.org\/t\/p\/(w(?:92|154|185|342|500))\/([\w-]+\.(?:jpg|jpeg|png|webp))$/i;
 const la=/^https:\/\/(?:www\.)?lacartoons\.com\/rails\/active_storage\/representations\/proxy\/([^/]+)\/[^/]+\/([^/?#]+)$/;
 function safe(raw){if(typeof raw!=='string'||!raw.trim())return '';try{const u=new URL(raw,location.origin);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}}
 function catalogArt(raw){
  return /^(?:https:\/\/|\/series-ok\/[a-z0-9-]+\.jpg$)/i.test(raw||'')?safe(raw):'';
 }
 function variants(raw){const url=safe(raw);if(!url)return [];const y=url.match(yt),t=url.match(tmdb),l=url.match(la);
  if(y)return [{url:'https://i.ytimg.com/vi/'+y[1]+'/maxresdefault.jpg',minW:1280,minH:720},{url:'https://i.ytimg.com/vi/'+y[1]+'/sddefault.jpg',minW:640,minH:360},{url,minW:150,minH:150},{url:'https://i.ytimg.com/vi/'+y[1]+'/hqdefault.jpg',minW:300,minH:180}];
  if(t)return [{url:'https://image.tmdb.org/t/p/w780/'+t[2],minW:720,minH:1000},{url,minW:1,minH:1}];
  if(l)return [{url:'https://www.lacartoons.com/rails/active_storage/blobs/proxy/'+l[1]+'/'+l[2],minW:720,minH:720},{url,minW:1,minH:1}];
  return [{url,minW:1,minH:1}];
 }
 function thumbnail(raw){
  const url=safe(raw),y=url.match(yt);
  if(y){
   const base='https://i.ytimg.com/vi/'+y[1]+'/';
   return [...['hqdefault.jpg','mqdefault.jpg','sddefault.jpg'].map(name=>({url:base+name,minW:300,minH:170})),{url,minW:300,minH:170}];
  }
  const match=url.match(/^https:\/\/image\.tmdb\.org\/t\/p\/(?:original|w[0-9]+)\/([\w-]+\.(?:jpg|jpeg|webp|png))$/i);
  if(match){
   const width=window.CineMATEMobileCatalog.save?342:500;
   return [width,width===342?500:342].map(w=>({url:'https://image.tmdb.org/t/p/w'+w+'/'+match[1],minW:150,minH:150})).concat({url,minW:1,minH:1});
  }
  return variants(raw);
 }
 function set(img,raw,backups=[],done=()=>{},failed=()=>img.remove()){
  const choose=window.CineMATEMobileCatalog&&img.loading==='lazy'?thumbnail:variants;
  const list=[...choose(raw),...backups.flatMap(choose)].filter((x,i,a)=>a.findIndex(v=>v.url===x.url)===i);let i=0;
  img.removeAttribute('srcset');img.removeAttribute('sizes');
  const responsive=img.loading==='lazy'&&choose!==thumbnail;
  function next(){const c=list[i++];if(!c){img.onload=img.onerror=null;failed();return}img.onload=()=>{if(img.naturalWidth<c.minW||img.naturalHeight<c.minH){next();return}img.onload=img.onerror=null;done(img)};img.onerror=next;img.removeAttribute('srcset');img.removeAttribute('sizes');const match=responsive&&c.url.match(/^https:\/\/image\.tmdb\.org\/t\/p\/(?:original|w780)\/([\w-]+\.(?:jpg|jpeg|png|webp))$/i);if(match){
   if(i===1&&window.CineMATEPoster){
    const target=Math.min(innerWidth*(innerWidth<=600 ? .55 : innerWidth<=1000 ? .33 : .25)*devicePixelRatio,780);
    const width=[342,500,780].find(w=>w>=target)||780;
    if(window.CineMATEPoster(img,'https://image.tmdb.org/t/p/w'+width+'/'+match[1])){
     img.onload=()=>{if(img.naturalWidth<150||img.naturalHeight<150){next();return}img.onload=img.onerror=null;done(img)};
     return;
    }
   }
   // Retry the catalog URL directly if the browser selected a broken rendition.
   const retry=()=>{if(img.currentSrc===c.url)return next();img.onerror=next;img.onload=()=>{if(!img.naturalWidth)return next();img.onload=img.onerror=null;done(img)};img.removeAttribute('srcset');img.removeAttribute('sizes');img.src=c.url};
   img.onerror=retry;
   img.sizes='(max-width:600px) 55vw,(max-width:1000px) 33vw,25vw';img.srcset=[342,500,780].map(w=>'https://image.tmdb.org/t/p/w'+w+'/'+match[1]+' '+w+'w').join(', ');img.onload=()=>{if(img.naturalWidth<150||img.naturalHeight<150){retry();return}img.onload=img.onerror=null;done(img)}}else if(i===1&&window.CineMATEPoster?.(img,c.url))return;img.src=c.url}
  next();
 }
 function movieFallback(m){if(m.provider!=='youtube')return '';try{const u=new URL(m.url),id=u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v')||u.pathname.match(/^\/embed\/([\w-]{11})$/)?.[1];return /^[\w-]{11}$/.test(id||'')?'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg':''}catch{return ''}}
 // Prioritise only a few nearby cards after their thumbnail sources have been chosen.
 // Do not upgrade lightweight catalog thumbnails to full-resolution title art.
 function prime(container){
  const phone=window.CineMATEMobileCatalog;
  if(!phone||!container?.isConnected||container.closest('[hidden]')||document.body.classList.contains('film-detail'))return;
  const rect=container.getBoundingClientRect();
  if(rect.top>innerHeight+350||rect.bottom<0)return;
  const cards=Array.from(container.children).filter(node=>node.matches('.film,.series-card')).slice(0,phone.save?1:2);
  for(const card of cards){
   const poster=card.querySelector('.poster');
   poster?.cmLoadPoster?.();
   const img=poster?.querySelector('img')||card.querySelector('img.series-art');
   if(img?.hasAttribute('src')){img.fetchPriority='high';img.loading='eager'}
  }
 }
 function missing(host,title){
  const mark=document.createElement('span');
  mark.className='cm-missing-art';
  mark.setAttribute('aria-hidden','true');
  mark.textContent=title;
  host.classList.add('cm-no-art');host.replaceChildren(mark);
 }
 function poster(host,title,source){
  source=catalogArt(source);
  if(!source){missing(host,title);return}
  const image=document.createElement('img');
  image.className='series-art';image.alt='';image.loading='lazy';image.decoding='async';
  host.append(image);
  set(image,source,[],undefined,()=>missing(host,title));
 }
 function recover(host,source,done=()=>{}){
  const mark=host.querySelector('.cm-missing-art');
  if(!mark)return;
  const image=document.createElement('img');image.alt='';image.decoding='async';
  set(image,source,[],()=>{
   if(mark.parentNode!==host)return;
   host.classList.remove('cm-no-art');mark.replaceWith(image);done();
  });
 }
 window.CineMATEArt={catalogArt,missing,poster,recover,set,variants,movieFallback,prime};
})();

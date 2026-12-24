/* Native links and scrollable photographs remain usable without scripting. */
(() => {
 'use strict';
 const one=s=>document.querySelector(s);
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const save=navigator.connection?.saveData;
 const slides=one('.workshop-reel');
 if(slides){
  const nav=one('.workshop-options'),group=[...nav.querySelectorAll('[data-first]')];
  let at=0, timer;
  const n=slides.children.length;
  const show=i=>{
   at=Math.min(n-1,Math.max(0,i));
   nav.querySelector('span').textContent=(at+1)+' / '+n;
   group.forEach((b,k)=>b.setAttribute('aria-pressed',String(Math.floor(at/3)===k)));
  };
  function go(i,instant=false){
   const next=(i+n)%n;
   const anim=!instant&&!motion.matches&&Math.abs(next-at)===1;
   show(next);
   slides.scrollTo({left:at*slides.clientWidth,behavior:anim?'smooth':'instant'});
  }
  nav.hidden=false;
  group.forEach(b=>b.onclick=()=>go(Number(b.dataset.first)));
  nav.lastElementChild.previousElementSibling.onclick=()=>go(at-1);
  nav.lastElementChild.onclick=()=>go(at+1);
  slides.addEventListener('keydown',e=>{
   const step={ArrowLeft:at-1,ArrowRight:at+1,Home:0,End:n-1}[e.key];
   if(step!==undefined){e.preventDefault();go(step)}
  });
  slides.addEventListener('scroll',()=>{
   clearTimeout(timer);
   timer=setTimeout(()=>show(Math.round(slides.scrollLeft/(slides.clientWidth||1))),120);
  },{passive:true});
  if('ResizeObserver' in window)new ResizeObserver(()=>go(at,true)).observe(slides);
  show(0);
 }
 const movie=one('.company-hero video');
 if(movie){
  movie.muted=true;
  const hero=movie.closest('.company-hero');
  let automatic=!save&&!motion.matches,active=false;
  const stop=()=>{automatic=false;movie.loop=false};
  function update(){
   if(!automatic)return;
   if(active&&!document.hidden){
    movie.loop=true;
    movie.play()?.catch(e=>{if(e.name!=='AbortError')stop()});
   }else movie.pause();
  }
  for(const name of ['click','keydown'])hero.addEventListener(name,e=>{
   if(e.target.closest('.local-film'))stop();
  },true);
  motion.addEventListener?.('change',()=>{if(automatic&&motion.matches){stop();movie.pause()}});
  document.addEventListener('visibilitychange',update);
  if('IntersectionObserver' in window)new IntersectionObserver(([e])=>{
   active=e.isIntersecting;update();
  }).observe(hero);
 }
 const map=one('.visit-map');
 if(map){
  const plan=one('.visit-plan'),controls=one('.visit-switch');
  const [more,less]=controls.querySelectorAll('button');
  const view=plan.parentElement;
  let zoom=0,x=0,y=0,drag=null;
  function move(dx,dy){
   const bound=(v,size)=>Math.sign(v)*Math.min(Math.abs(v),size*zoom*.18);
   x=bound(dx,view.clientWidth);y=bound(dy,view.clientHeight);
   plan.style.setProperty('--dx',x+'px');
   plan.style.setProperty('--dy',y+'px');
  }
  function scale(level){
   zoom=Math.min(3,Math.max(0,level));
   plan.style.setProperty('--mag',1+zoom*.36);
   view.toggleAttribute('data-zoomed',zoom>0);
   view.tabIndex=zoom?0:-1;
   move(x,y);
   more.disabled=zoom===3;less.disabled=zoom===0;
  }
  view.addEventListener('keydown',e=>{
   const d={ArrowLeft:[50,0],ArrowRight:[-50,0],ArrowDown:[0,-50],ArrowUp:[0,50],Home:[-x,-y]}[e.key];
   if(d&&zoom){e.preventDefault();move(x+d[0],y+d[1])}
  });
  view.addEventListener('pointerdown',e=>{
   if(!zoom||e.button||!e.isPrimary||e.target.closest('button,a'))return;
   view.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,x:e.clientX-x,y:e.clientY-y};
  });
  view.addEventListener('pointermove',e=>{
   if(drag?.id===e.pointerId)move(e.clientX-drag.x,e.clientY-drag.y);
  });
  view.addEventListener('lostpointercapture',()=>drag=null);
  if('ResizeObserver' in window)new ResizeObserver(()=>move(x,y)).observe(view);
  if('IntersectionObserver' in window)new IntersectionObserver(([e],watch)=>{
   if(e.isIntersecting){view.setAttribute('data-located','');watch.disconnect()}
  },{threshold:.3}).observe(view);
  more.onclick=()=>scale(zoom+1);
  less.onclick=()=>scale(zoom-1);
  controls.hidden=false;
  scale(0);
 }
 const stories=one('.works-story');
 if(stories){
  function open(){
   if(location.hash!=='#stories')return;
   stories.open=true;
   requestAnimationFrame(()=>stories.scrollIntoView({block:'start',behavior:'instant'}));
  }
  document.querySelectorAll('a[href="#stories"]').forEach(a=>a.addEventListener('click',()=>stories.open=true));
  window.addEventListener('hashchange',open);
  open();
 }
 // Keep the link itself functional, including history, new tabs and slow connections.
 let pending,delay,timeout,notice;
 function clear(){
  clearTimeout(delay);clearTimeout(timeout);
  if(pending)pending.removeAttribute('data-awaiting');
  notice?.remove();
  pending=null;
 }
 window.addEventListener('click',e=>{
  clear();
  const a=e.target.closest?.('a[href]');
  if(!a||e.defaultPrevented||e.button||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||
     a.origin!==location.origin||a.target||a.download||!a.pathname.endsWith('/')||a.pathname===location.pathname)return;
  pending=a;
  delay=setTimeout(()=>{
   a.setAttribute('data-awaiting','');
   if(!a.closest('.site-header,.home-switch,#menu,footer'))return;
   notice=document.createElement('div');
   notice.className='visit-wait';notice.setAttribute('role','status');
   notice.textContent=a.textContent.trim()?'Открываем «'+a.textContent.trim()+'»…':'Загрузка страницы…';
   (a.closest('dialog[open]')||document.body).append(notice);
  },420);
  timeout=setTimeout(clear,9500);
 });
 for(const type of ['pagehide','pageshow','pointerdown','keydown','popstate'])window.addEventListener(type,clear,{passive:true});
 // Start the next visible row in advance. Do not fetch galleries inside closed disclosures.
 const selector='.sketch > img, .related-photo img, .sa-shortcut img, .rf-store img, .sa-still img, .hub-style img';
 const images=[...document.querySelectorAll('main img[loading="lazy"]')].filter(el=>el.matches(selector)&&!el.closest('dialog,.thumbnails,details,.sa-reel'));
 if(!save&&images.length&&'IntersectionObserver' in window){
  const warm=new IntersectionObserver(events=>{
   for(const e of events){
    if(!e.isIntersecting)continue;
    warm.unobserve(e.target);
    if(!e.target.complete&&e.target.getAttribute('src'))e.target.loading='eager';
   }
  },{rootMargin:'1900px 0px 1900px'});
  images.forEach(img=>warm.observe(img));
 }
 // A failed original must not strand the caption or destination behind an empty rectangle.
 const showProblem=img=>{
  if(!(img instanceof HTMLImageElement)||!img.matches(selector)||img.closest('dialog')||!img.getAttribute('src'))return;
  if(!img.complete||img.naturalWidth||img.parentElement?.querySelector('.missing-photo'))return;
  const hint=document.createElement('span');
  hint.className='missing-photo';hint.textContent=img.closest('a')?'Фото недоступно · Открыть раздел':'Фото недоступно';
  img.after(hint);
 };
 document.addEventListener('error',e=>setTimeout(()=>showProblem(e.target),80),true);
 document.addEventListener('load',e=>{
  const img=e.target;
  if(!(img instanceof HTMLImageElement)||!img.naturalWidth)return;
  img.removeAttribute('data-instant');
  if(img.nextElementSibling?.matches('.missing-photo'))img.nextElementSibling.remove();
 },true);
 document.querySelectorAll('img[src]').forEach(img=>{
  if(img.complete&&img.naturalWidth)img.removeAttribute('data-instant');
  else showProblem(img);
 });
})();

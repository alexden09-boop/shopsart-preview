/* Keep links native. The old page remains readable until the response commits.
   One tab-local handoff lets the next document choose an entrance before paint. */
(() => {
 'use strict';
 // The src is always an independent verified fallback for a responsive copy.
 document.addEventListener('error',e=>{
  const image=e.target;
  if(!(image instanceof HTMLImageElement)||!image.srcset||!image.getAttribute('src')||image.currentSrc===image.src)return;
  image.removeAttribute('srcset');image.removeAttribute('sizes');
 },true);
 const root=document.documentElement;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const key='shopsart.journey.1';
 const entry=()=>window.navigation?.currentEntry;
 const type=()=>performance.getEntriesByType('navigation')[0]?.type;
 const exits='a.piece:is([data-photo-link],[data-project]),a.related-item[data-sa-link]';
 const clean=url=>url.origin===location.origin&&url.pathname.endsWith('/')&&
   url.pathname!==location.pathname&&!url.search&&!url.hash;
 const eligible=a=>a&&clean(a)&&(!a.target||a.target==='_self')&&!a.hasAttribute('download');
 let picked=null,swapped=false,stopTimer,pressTimer;
 const nav=()=>{try{return JSON.parse(sessionStorage.getItem(key))}catch{return null}};
 const store=data=>{try{
   if(data)sessionStorage.setItem(key,JSON.stringify(data));
   else sessionStorage.removeItem(key);
 }catch{}};
 function finish(){
  clearTimeout(stopTimer);
  delete root.dataset.saRoute;
  delete root.dataset.saPending;
  delete root.dataset.saBar;
  delete root.dataset.saHistory;
 }
 function release(){
  clearTimeout(pressTimer);
  picked?.link.removeAttribute('data-sa-press');
  picked=null;
 }
 function cancel(){finish();release()}
 function arrive(cached){
  const data=nav();
  store(null);
  if(motion.matches||!data||Date.now()-data.time>3200||location.hash||location.search||
     (!cached&&type()==='reload')||root.classList.contains('draft-pending')||
     (data.to?data.to!==location.pathname:!data.target||data.target!==entry()?.key))return;
  if(!cached&&type()==='back_forward'&&data.direction==='forward'&&!data.traversal)return;
  const from=window.navigation?.activation?.from?.key;
  if(!cached&&from&&data.source&&from!==data.source)return;
  finish();
  root.dataset.saRoute=data.direction;
  if(data.traversal)root.dataset.saHistory='';
  if(!data.bar&&data.direction!=='return')root.dataset.saBar='arrive';
  // Reserve the shared frame before the browser paints the destination.
  // It is never kept invisible waiting for a slow or unsupported renderer.
  if(data.photo&&!data.traversal){
   root.dataset.saPending='';
   setTimeout(()=>delete root.dataset.saPending,365);
  }
  stopTimer=setTimeout(finish,760);
 }
 function depart(activation){
  if(motion.matches||activation?.navigationType==='reload')return;
  const to=activation?.entry;
  const from=activation?.from||entry();
  const traversal=activation?.navigationType==='traverse';
  const intent=picked&&Date.now()-picked.time<4500?picked:null;
  let url=to?.url?new URL(to.url):null;
  if(!url&&!traversal&&intent)url=intent.link;
  if(url?!clean(url):!traversal||!to?.key)return;
  if(!traversal&&!intent&&activation?.navigationType!=='replace')return;
  const reverse=traversal?to.index<from?.index:intent?.up;
  const bar=document.querySelector('.site-header')?.getBoundingClientRect();
  store({source:from?.key,target:to?.key,time:Date.now(),to:url?.pathname,
         direction:reverse?'return':'forward',traversal,
         bar:bar&&bar.top>=-1,photo:!!intent?.photo&&url?.href===intent?.link.href});
 }
 arrive(false);
 window.addEventListener('pageswap',e=>{swapped=true;depart(e.activation)});
 window.addEventListener('pagehide',()=>{
  if(!swapped)depart(null);
  swapped=false;cancel();
 });
 window.addEventListener('pageshow',e=>{if(e.persisted)arrive(true)});
 window.addEventListener('click',e=>{
  const link=e.target.closest?.('a[href]');
  if(!eligible(link)||e.defaultPrevented||motion.matches||document.hidden||e.button||
     e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
  cancel();
  picked={link,photo:link.matches(exits),up:!!link.closest('.crumb'),time:Date.now()};
  link.setAttribute('data-sa-press','');
  // A cancelled or very slow navigation leaves no overlay or disabled control.
  pressTimer=setTimeout(()=>link.removeAttribute('data-sa-press'),260);
 });
 for(const name of ['pointerdown','touchstart','keydown','wheel']){
  window.addEventListener(name,cancel,{capture:true,passive:true});
 }
 motion.addEventListener?.('change',cancel);
 // Warm a single likely page at a time. Never prefetch a search, a file,
 // a form endpoint, an external URL or anything in data-saver mode.
 const connection=navigator.connection;
 if(connection?.saveData||/2g/.test(connection?.effectiveType)||!matchMedia('(hover:hover)').matches)return;
 const warmed=new Set();
 let timer;
 document.addEventListener('pointerover',e=>{
  const a=e.target.closest?.('a[href]');
  if(!eligible(a)||a.contains(e.relatedTarget)||warmed.has(a.href)||warmed.size>=3)return;
  clearTimeout(timer);
  timer=setTimeout(()=>{
   if(document.hidden||!a.matches(':hover')||!eligible(a)||warmed.size>=3)return;
   const hint=document.createElement('link');
   hint.rel='prefetch';hint.href=a.href;hint.as='document';
   if(!hint.relList.supports('prefetch'))return;
   warmed.add(a.href);document.head.append(hint);
  },150);
 },{passive:true});
})();

// The browser still navigates immediately. On arrival the native compositor
// animates just the two photo frames, never a frozen copy of the full document.
(()=>{
 if(!document.startViewTransition||!window.navigation||!('onpageswap' in window)||
    !CSS.supports('view-transition-name: sa-selected-shot'))return;
 const root=document.documentElement;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const selector='a.piece:is([data-project],[data-photo-link]),a.related-item[data-sa-link]';
 const key='shopsart.photo.v1';
 let picked=null,release=null;
 function matches(a){
  return a.matches(selector)&&!a.hasAttribute('download')&&(!a.target||a.target==='_self')&&
    a.origin===location.origin&&a.pathname!==location.pathname&&!a.search&&!a.hash;
 }
 // If storage is unavailable, the existing project link fallback remains active.
 try{sessionStorage.getItem(key)}catch{return}
 window.shopsartNativePhoto={matches};
 window.addEventListener('click',e=>{
  const a=e.target.closest?.(selector);
  picked=a&&matches(a)&&!e.defaultPrevented&&e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&
   !e.altKey&&!reduced.matches?a:null;
 });
 const cards=()=>Array.from(document.querySelectorAll(selector));
 const detail=()=>document.querySelector('main .detail-main');
 const visible=r=>r.width>0&&r.height>0&&r.bottom>20&&r.top<innerHeight-20&&r.left<innerWidth&&r.right>0;
 function read(){
  const state=JSON.parse(sessionStorage.getItem(key)||'{}');
  return Array.isArray(state.pairs)?state:{pairs:[]};
 }
 function save(state){sessionStorage.setItem(key,JSON.stringify(state))}
 function capture(box){
  const img=box?.querySelector('img');
  if(!img?.naturalWidth||!img.complete||document.querySelector('dialog[open]'))return;
  const r=box.getBoundingClientRect();
  const rail=box.closest('.related-row')?.getBoundingClientRect();
  if(rail&&(r.left<rail.left-5||r.right>rail.right+5))return;
  if(!visible(r))return;
  const rect=img.getBoundingClientRect();
  const css=getComputedStyle(img);
  return {x:r.x,y:r.y,w:r.width,h:r.height,fit:css.objectFit,original:img.src,
   grade:img.dataset.grade||'',position:css.objectPosition,padX:css.paddingLeft,padY:css.paddingTop,
   src:img.currentSrc||img.src,zoom:rect.width/r.width,vw:innerWidth,vh:innerHeight};
 }
 function swap(event){
  const a=event.activation,to=a?.entry,from=a?.from||navigation.currentEntry;
  if(!to||!from?.key||reduced.matches)return;
  const state=read();
  let pair,back=false,box;
  if(a.navigationType==='traverse'){
   // Chromium may omit the URL on traversal. Entry keys distinguish nested lists
   // and the same project visited from two different cards in a single tab.
   pair=state.pairs.find(p=>p.list===from.key&&p.detail===to.key||p.detail===from.key&&p.list===to.key);
   if(!pair&&to.url)pair=state.pairs.find(p=>
    p.list===from.key&&p.url===to.url||p.detail===from.key&&p.src===to.url);
   if(!pair)return;
   back=from.key===pair.detail;
   box=back?detail():cards()[pair.index]?.querySelector('.sketch,.related-photo');
  }else if(picked&&picked.href===to.url&&matches(picked)){
   const index=cards().indexOf(picked);
   if(index<0)return;
   pair={list:from.key,index,url:to.url,src:location.href,
         row:picked.closest('.related-row')?.scrollLeft,
         filter:document.querySelector('.filters [aria-pressed=true]')?.dataset.filter||'',
         query:document.querySelector('#list-query')?.value||''};
   box=picked.querySelector('.sketch,.related-photo');
  }else return;
  if(to.url&&to.url!==(back?pair.src:pair.url))return;
  const frame=capture(box);
  if(back&&!frame){
   // When a reader scrolls below the big photo, still restore the list filter.
   state.returning={pair,time:Date.now()};save(state);return;
  }
  if(!frame)return;
  state.next={pair,back,time:Date.now(),frame};
  save(state);
 }
 function restore(pair){
  const input=document.querySelector('#list-query');
  const buttons=Array.from(document.querySelectorAll('.filters button'));
  if(pair.query&&input)input.value=pair.query;
  if(pair.filter)for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.filter===pair.filter));
  if(pair.query||pair.filter)window.applyList?.();
  const link=cards()[pair.index];
  if(link?.href===pair.url&&Number.isFinite(pair.row)){
   link.closest('.related-row')?.scrollTo({left:pair.row,behavior:'instant'});
  }
  if(link?.href===pair.url)return link.querySelector('.sketch,.related-photo');
 }
 function fly({frame,back},box){
  const img=box?.querySelector('img');
  if(!img||document.querySelector('dialog[open]')||new URL(frame.src).origin!==location.origin||
     Math.abs(frame.vw-innerWidth)>30||Math.abs(frame.vh-innerHeight)>140)return;
  const controller=new AbortController(),signal=controller.signal;
  const ghost=document.createElement('span'),copy=new Image();
  let vt;
  function clear(){
   if(signal.aborted)return;
   controller.abort();
   clearTimeout(deadline);
   ghost.remove();
   box.removeAttribute('data-sa-shot');
   box.removeAttribute('data-sa-waiting');
   delete root.dataset.saTravel;
   delete root.dataset.saChange;
   delete root.dataset.saPending;
   root.style.removeProperty('--travel-origin');
   release=null;
  }
  release=()=>{vt?.skipTransition();clear()};
  const deadline=setTimeout(release,310);
  for(const name of ['pointerdown','keydown','wheel','touchstart','pagehide']){
   window.addEventListener(name,release,{signal,passive:true,capture:true});
  }
  // Mobile Chromium also fires resize while committing its initial viewport.
  const width=innerWidth,height=innerHeight;
  const resized=()=>{if(innerWidth!==width||innerHeight!==height)release?.()};
  window.addEventListener('resize',resized,{signal,passive:true});
  reduced.addEventListener('change',release,{signal});
  ghost.className='sa-photo-source';
  ghost.setAttribute('aria-hidden','true');
  Object.assign(ghost.style,{left:frame.x+'px',top:frame.y+'px',width:frame.w+'px',height:frame.h+'px'});
  copy.alt='';
  Object.assign(copy.style,{objectFit:frame.fit,objectPosition:frame.position||'50% 50%',
   boxSizing:'border-box',paddingInline:frame.padX||'0px',paddingBlock:frame.padY||'0px'});
  copy.style.scale=String(frame.zoom);
  copy.src=frame.src;
  if(frame.grade){copy.dataset.grade=frame.grade;window.saStudio?.grade(copy)}
  ghost.append(copy);
  // If the destination is still decoding, retain the actual outgoing photo.
  // Never wait on it before following a link, and never steal a click.
  copy.decode().then(()=>{
   if(signal.aborted||ghost.isConnected||document.hidden||!visible(box.getBoundingClientRect()))return;
   box.setAttribute('data-sa-waiting','');
   document.body.append(ghost);
  },clear);
  // Avoid late flights and empty snapshots on a slow connection. While decoding
  // both images the real page keeps its normal loading and focus behaviour.
  Promise.all([img.decode(),copy.decode(),document.fonts.ready]).then(()=>{
   if(signal.aborted)return;
   requestAnimationFrame(()=>{
    if(signal.aborted)return;
    if(document.hidden||!box.isConnected||!visible(box.getBoundingClientRect())||reduced.matches){clear();return}
    clearTimeout(deadline);
    root.style.setProperty('--travel-origin',getComputedStyle(img).objectPosition);
    if(frame.original!==img.src)root.dataset.saChange='';
    root.dataset.saTravel=back?'back':'open';
    delete root.dataset.saPending;
    box.setAttribute('data-sa-waiting','');
    ghost.setAttribute('data-sa-shot','');
    document.body.append(ghost);
    try{
     vt=document.startViewTransition(()=>{
      if(signal.aborted)return;
      ghost.remove();
      box.removeAttribute('data-sa-waiting');
      box.setAttribute('data-sa-shot','');
     });
     vt.ready.catch(clear);
     vt.finished.then(clear,clear);
    }catch{clear()}
   });
  },clear);
 }
 function reveal(){
  const state=read(),next=state.next;
  if(state.returning){
   const {pair,time}=state.returning;
   delete state.returning;save(state);
   if(pair.list===navigation.currentEntry?.key&&location.href===pair.src&&Date.now()-time<2200)restore(pair);
  }
  if(!next)return;
  delete state.next;
  save(state);
  const {pair,back,time}=next;
  const entry=navigation.currentEntry;
  if(reduced.matches||Date.now()-time>2100||location.href!==(back?pair.src:pair.url)||
     navigation.activation?.navigationType==='reload'||!entry?.key)return;
  const origin=navigation.activation?.from?.key;
  if(origin&&origin!==(back?pair.detail:pair.list))return;
  if(back?entry.key!==pair.list:pair.detail&&entry.key!==pair.detail)return;
  if(!back){
   pair.detail=entry.key;
   state.pairs=[pair,...state.pairs.filter(p=>p.list!==pair.list)].slice(0,12);
   save(state);
  }
  fly(next,back?restore(pair):detail());
 }
 const arrive=()=>{try{reveal()}catch{release?.()}};
 window.addEventListener('pageswap',e=>{release?.();try{swap(e)}catch{}});
 window.addEventListener('pagehide',()=>{picked=null;release?.()});
 window.addEventListener('pageshow',e=>{if(e.persisted)arrive()});
 document.addEventListener('DOMContentLoaded',arrive,{once:true});
})();

/* WebKit and browsers without the snapshot/Navigation APIs. No interception of link clicks. */
(()=>{
 if(window.shopsartNativePhoto)return;
 const key='studio-pair-v3',reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const selector='a.piece:is([data-photo-link],[data-project]),a.related-item[data-sa-link]';
 const root=document.documentElement;
 const matches=a=>a.matches(selector)&&!a.hasAttribute('download')&&a.origin===location.origin&&
   !a.hash&&!a.search&&(!a.target||a.target==='_self')&&a.pathname!==location.pathname;
 let state;
 try{state=JSON.parse(sessionStorage.getItem(key))||{}}catch{return}
 window.shopsartNativePhoto={matches};
 const write=(value)=>{state=value;try{sessionStorage.setItem(key,JSON.stringify(value))}catch{}};
 const capture=frame=>{
  const img=frame?.querySelector('img');
  if(!img?.naturalWidth)return;
  const r=frame.getBoundingClientRect();
  if(!r.width||r.bottom<8||r.top>innerHeight-8)return;
  const style=getComputedStyle(img);
  return {x:r.x,y:r.y,w:r.width,h:r.height,fit:style.objectFit,pos:style.objectPosition,
   grade:img.dataset.grade,px:style.paddingLeft,py:style.paddingTop,src:img.currentSrc||img.src,original:img.src,screen:innerWidth};
 };
 const cards=()=>[...document.querySelectorAll(selector)];
 const big=()=>document.querySelector('main .detail-main');
 let ghost,stop;
 window.addEventListener('click',e=>{
  const a=e.target.closest?.(selector);
  if(!a||!matches(a)||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.button||reduced.matches)return;
  const frame=capture(a.querySelector('.sketch,.related-photo'));if(!frame)return;
  write({list:location.href,detail:a.href,departed:location.href,frame,index:cards().indexOf(a),time:Date.now(),scroll:scrollY,
   row:a.closest('.related-row')?.scrollLeft,filter:document.querySelector('.filters [aria-pressed=true]')?.dataset.filter||'',
   query:document.querySelector('#list-query')?.value||''});
 });
 window.addEventListener('pagehide',()=>{
  stop?.();
  // Some engines report a refresh as a new push after history.forward().
  // Require the immediately preceding document to be the opposite endpoint.
  if(state.detail===location.href)write({...state,departed:location.href,back:capture(big()),time:Date.now()});
  else if(state.list===location.href)write({...state,departed:location.href,time:Date.now()});
  else write({});
 });
 function show(cached){
  try{state=JSON.parse(sessionStorage.getItem(key))||{}}catch{return}
  const travel=performance.getEntriesByType('navigation')[0]?.type;
  if(reduced.matches||!state.time||Date.now()-state.time>2800||(!cached&&travel==='reload'))return;
  const back=location.href===state.list&&(cached||travel==='back_forward');
  if(state.departed!==(back?state.detail:state.list))return;
  if(!back&&location.href!==state.detail)return;
  if(back){
   const q=document.querySelector('#list-query');
   if(q)q.value=state.query;
   for(const b of document.querySelectorAll('.filters button'))b.setAttribute('aria-pressed',String(b.dataset.filter===state.filter));
   if(q||state.filter)window.applyList?.();
  }
  const link=cards()[state.index],box=back?link?.querySelector('.sketch,.related-photo'):big(),frame=back?state.back:state.frame;
  if(back&&link?.href===state.detail&&Number.isFinite(state.row))link.closest('.related-row')?.scrollTo({left:state.row,behavior:'instant'});
  const img=box?.querySelector('img');
  if(!img||!frame||Math.abs(innerWidth-frame.screen)>30||back&&link.href!==state.detail)return;
  let active=true;
  const ctl=new AbortController();
  ghost=document.createElement('span');
  ghost.className='sa-photo-source portable-photo';ghost.setAttribute('aria-hidden','true');
  const copy=new Image();
  if(new URL(frame.src).origin!==location.origin)return;
  copy.src=frame.src;
  Object.assign(copy.style,{objectFit:frame.fit,objectPosition:frame.pos,boxSizing:'border-box',paddingInline:frame.px,paddingBlock:frame.py});
  if(frame.grade){copy.dataset.grade=frame.grade;window.saStudio?.grade(copy)}
  ghost.append(copy);
  stop=()=>{
   if(!active)return;
   active=false;clearTimeout(timer);ctl.abort();ghost.remove();box.removeAttribute('data-sa-waiting');
   delete root.dataset.saTravel;delete root.dataset.saPending;
  };
  for(const name of ['pointerdown','wheel','touchstart','resize','keydown'])window.addEventListener(name,stop,{signal:ctl.signal,passive:true,capture:true});
  reduced.addEventListener('change',stop,{signal:ctl.signal});
  const timer=setTimeout(stop,360);
  Promise.all([img.decode(),copy.decode(),document.fonts.ready]).then(()=>requestAnimationFrame(()=>{
   const r=box.getBoundingClientRect();
   if(!active||!r.width||r.bottom<0||r.top>innerHeight||!box.animate){stop();return}
   clearTimeout(timer);
   root.dataset.saTravel=back?'back':'open';
   Object.assign(ghost.style,{left:frame.x+'px',top:frame.y+'px',width:frame.w+'px',height:frame.h+'px'});
   const last=img.cloneNode(false);last.alt='';last.loading='eager';
   const css=getComputedStyle(img);
   Object.assign(last.style,{objectFit:css.objectFit,objectPosition:css.objectPosition,boxSizing:'border-box',paddingInline:css.paddingLeft,paddingBlock:css.paddingTop});
   last.removeAttribute('srcset');last.removeAttribute('sizes');last.src=img.currentSrc||img.src;ghost.append(last);
   document.body.append(ghost);box.setAttribute('data-sa-waiting','');
   const phone=innerWidth<=760;
   const cfg={duration:back?(phone?356:425):(phone?455:560),easing:back?'cubic-bezier(.31,.1,.18,1)':'cubic-bezier(.27,.69,.14,1)',fill:'both'};
   last.animate([{opacity:0},{opacity:0,offset:.28},{opacity:1,offset:.42},{opacity:1}],{...cfg,easing:'linear'});
   if(frame.original!==img.src)copy.animate([{filter:'none',offset:.16},{filter:'blur(4px)',offset:.33},{filter:'blur(4px)'}],{...cfg,easing:'linear'});
   // Move the crop window separately. Both photos keep their natural aspect ratios.
   const w=Math.max(frame.w,r.width),h=Math.max(frame.h,r.height);
   const place=(x,y,width,height)=>({
    transform:'translate3d('+(x+(width-w)/2)+'px,'+(y+(height-h)/2)+'px,0)',
    clipPath:'inset('+((h-height)/2)+'px '+((w-width)/2)+'px round 7px)'
   });
   Object.assign(ghost.style,{left:'0',top:'0',width:w+'px',height:h+'px'});
   const fit=(el,width,height)=>{
    Object.assign(el.style,{width:width+'px',height:height+'px',left:(w-width)/2+'px',top:(h-height)/2+'px'});
   };
   fit(copy,frame.w,frame.h);fit(last,r.width,r.height);
   copy.animate([{transform:'scale(1)'},{transform:'scale('+Math.max(r.width/frame.w,r.height/frame.h)+')'}],cfg);
   last.animate([{transform:'scale('+Math.max(frame.w/r.width,frame.h/r.height)+')'},{transform:'scale(1)'}],cfg);
   ghost.animate([place(frame.x,frame.y,frame.w,frame.h),place(r.x,r.y,r.width,r.height)],cfg).finished.then(stop,stop);
  }),stop);
 }
 document.addEventListener('DOMContentLoaded',()=>show(false),{once:true});
 window.addEventListener('pageshow',e=>{if(e.persisted)show(true)});
})();

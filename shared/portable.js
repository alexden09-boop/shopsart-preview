/* WebKit and browsers without the snapshot/Navigation APIs. No interception of link clicks. */
(()=>{
 if(window.shopsartNativePhoto)return;
 const key='studio-pair-v2',reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const selector='a.piece:is([data-photo-link],[data-project])';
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
  return {x:r.x,y:r.y,w:r.width,h:r.height,fit:style.objectFit,src:img.currentSrc||img.src,screen:innerWidth};
 };
 const cards=()=>[...document.querySelectorAll(selector)];
 const big=()=>document.querySelector('main .detail-main');
 let ghost,stop;
 window.addEventListener('click',e=>{
  const a=e.target.closest?.(selector);
  if(!a||!matches(a)||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.button||reduced.matches)return;
  const frame=capture(a.querySelector('.sketch'));if(!frame)return;
  write({list:location.href,detail:a.href,frame,index:cards().indexOf(a),time:Date.now(),scroll:scrollY,
   filter:document.querySelector('.filters [aria-pressed=true]')?.dataset.filter||'',
   query:document.querySelector('#list-query')?.value||''});
 });
 window.addEventListener('pagehide',()=>{
  stop?.();
  if(state.detail===location.href)write({...state,back:capture(big()),time:Date.now()});
 });
 function show(cached){
  try{state=JSON.parse(sessionStorage.getItem(key))||{}}catch{return}
  const travel=performance.getEntriesByType('navigation')[0]?.type;
  if(reduced.matches||!state.time||Date.now()-state.time>2800||(!cached&&travel==='reload'))return;
  const back=location.href===state.list&&(cached||travel==='back_forward');
  if(!back&&location.href!==state.detail)return;
  if(back){
   const q=document.querySelector('#list-query');
   if(q)q.value=state.query;
   for(const b of document.querySelectorAll('.filters button'))b.setAttribute('aria-pressed',String(b.dataset.filter===state.filter));
   if(q||state.filter)window.applyList?.();
  }
  const link=cards()[state.index],box=back?link?.querySelector('.sketch'):big(),frame=back?state.back:state.frame;
  const img=box?.querySelector('img');
  if(!img||!frame||Math.abs(innerWidth-frame.screen)>30||back&&link.href!==state.detail)return;
  let active=true;
  const ctl=new AbortController();
  ghost=document.createElement('span');
  ghost.className='sa-photo-source portable-photo';ghost.setAttribute('aria-hidden','true');
  const copy=new Image();
  if(new URL(frame.src).origin!==location.origin)return;
  copy.src=frame.src;copy.style.objectFit=frame.fit;ghost.append(copy);
  stop=()=>{
   if(!active)return;
   active=false;ctl.abort();ghost.remove();box.removeAttribute('data-sa-waiting');
   delete root.dataset.saTravel;
  };
  for(const name of ['pointerdown','wheel','touchstart','resize','keydown'])window.addEventListener(name,stop,{signal:ctl.signal,passive:true,capture:true});
  reduced.addEventListener('change',stop,{signal:ctl.signal});
  const timer=setTimeout(stop,360);
  Promise.all([img.decode(),copy.decode()]).then(()=>requestAnimationFrame(()=>{
   const r=box.getBoundingClientRect();
   if(!active||!r.width||r.bottom<0||r.top>innerHeight||!box.animate){stop();return}
   clearTimeout(timer);
   root.dataset.saTravel=back?'back':'open';
   Object.assign(ghost.style,{left:frame.x+'px',top:frame.y+'px',width:frame.w+'px',height:frame.h+'px'});
   const last=img.cloneNode(false);last.alt='';last.loading='eager';
   last.style.objectFit=getComputedStyle(img).objectFit;ghost.append(last);
   document.body.append(ghost);box.setAttribute('data-sa-waiting','');
   const cfg={duration:back?435:590,easing:'cubic-bezier(.22,.74,.19,1)',fill:'both'};
   last.animate([{opacity:0},{opacity:0,offset:.3},{opacity:1}],cfg);
   ghost.animate([{left:frame.x+'px',top:frame.y+'px',width:frame.w+'px',height:frame.h+'px'},
    {left:r.x+'px',top:r.y+'px',width:r.width+'px',height:r.height+'px'}],cfg).finished.then(stop,stop);
  }),stop);
 }
 document.addEventListener('DOMContentLoaded',()=>show(false),{once:true});
 window.addEventListener('pageshow',e=>{if(e.persisted)show(true)});
})();

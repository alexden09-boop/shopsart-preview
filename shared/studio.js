/* A bounded band of fine detail. The overlay fades out near black and
   white so outlines cannot turn into light fringes. No re-encoding. */
(() => {
 const NS='http://www.w3.org/2000/svg';
 const defs=document.createElementNS(NS,'svg');
 defs.setAttribute('aria-hidden','true');
 defs.setAttribute('focusable','false');
 defs.setAttribute('width','0');defs.setAttribute('height','0');
 defs.style.cssText='position:absolute;pointer-events:none;overflow:hidden';
 const profiles={soft:[.21,.067],photo:[.145,.052],fine:[.08,.031],line:[.11,.040]};
 defs.innerHTML='<defs>'+Object.entries(profiles).map(([name,[s,limit]])=>{
  const ramp=Array.from({length:65},(_,i)=>(.5+limit*Math.tanh((i/64-.5)/limit)).toFixed(5)).join(' ');
  const channels=['R','G','B'].map(c=>'<feFunc'+c+' type="table" tableValues="'+ramp+'"/>').join('');
  return '<filter id="sa-lens-'+name+'" color-interpolation-filters="sRGB" x="0%" y="0%" width="100%" height="100%">'+
    '<feConvolveMatrix order="3" kernelMatrix="0 '+(-s)+' 0 '+(-s)+' '+4*s+' '+(-s)+' 0 '+(-s)+' 0" divisor="1" bias=".5" edgeMode="duplicate" preserveAlpha="true"/>'+
    '<feComponentTransfer result="detail">'+channels+'</feComponentTransfer>'+
    '<feBlend in="detail" in2="SourceGraphic" mode="overlay"/>'+
    '</filter>';
 }).join('')+'</defs>';
 document.body.append(defs);
})();

;/* Screen-only colour profiles; all album and thumbnail sources remain intact. */
(()=>{
 'use strict';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const mobile=matchMedia('(pointer:coarse), (max-width:760px)');
 const all=(selector,node=document)=>[...node.querySelectorAll(selector)];
 const curve='cubic-bezier(.19,.73,.19,1)';
 const pending=new WeakMap();
 const hold=new Set();
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 function grade(img){
  const values=img.dataset.grade?.split(',').map(Number);
  if(!values||values.length!==6){
   for(const name of ['--proof','--detail-x','--detail-y'])img.style.removeProperty(name);
   return;
  }
  const [gain,contrast,saturation,temp,x,y]=values;
  const neutral=temp?' url(#sa-neutral-'+(temp+3)+')':'';
  img.style.setProperty('--proof','brightness('+gain/1000+') contrast('+contrast/1000+') saturate('+saturation/1000+')'+neutral);
  img.style.setProperty('--detail-x',x+'%');
  img.style.setProperty('--detail-y',y+'%');
 }
 function tone(){
  if(!document.querySelector('[data-grade]'))return;
  // Six small white-point adjustments, limited to +/- 1.65% per channel.
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('aria-hidden','true');svg.setAttribute('width','0');svg.setAttribute('height','0');
  svg.style.position='absolute';
  const levels=[-3,-2,-1,1,2,3];
  svg.innerHTML='<defs>'+levels.map(k=>{
   const d=k*.0055;
   return '<filter id="sa-neutral-'+(k+3)+'" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="'+(1-d)+' 0 0 0 0  0 1 0 0 0  0 0 '+(1+d)+' 0 0  0 0 0 1 0"/></filter>';
  }).join('')+'</defs>';
  document.body.append(svg);
  all('img[data-grade]').forEach(grade);
 }
 function finish(img){
  pending.get(img)?.();
 }
 function swap(img,change,direction,quiet=false){
  const parent=img.parentElement;
  const existing=parent.querySelector('.studio-old');
  const last=existing&&(!img.complete||!img.naturalWidth)?existing:img;
  const src=last.currentSrc||last.src;
  const ready=!!last.naturalWidth&&last.complete;
  const copy=ready?last.cloneNode(false):null;
  finish(img);
  parent.querySelector('.store-lines')?.remove();
  if(!copy||quiet||reduced.matches||!img.animate||document.hidden){
   change();return;
  }
  copy.classList.add('studio-old');copy.removeAttribute('id');
  copy.loading='eager';copy.alt='';copy.setAttribute('aria-hidden','true');
  copy.removeAttribute('srcset');copy.removeAttribute('sizes');
  copy.src=src;copy.style.removeProperty('opacity');
  parent.append(copy);
  img.style.opacity='0';
  let seq=[],dead=false;
  function clean(){
   if(dead)return;dead=true;clearTimeout(timer);
   seq.forEach(a=>a.cancel());copy.remove();img.style.removeProperty('opacity');
   pending.delete(img);hold.delete(clean);
  }
  const timer=setTimeout(clean,3000);
  pending.set(img,clean);hold.add(clean);
  change();
  const next=img.currentSrc||img.src;
  const detail=img.dataset.grade?.split(',').slice(4).map(Number);
  const x=detail?.[0]??50,y=detail?.[1]??50;
  const sign=direction<0?-1:1;
  // Only consecutive angles of this album can share a measured landmark.
  const align=Math.abs(direction)===1&&(sign>0?img:copy).dataset.aligned?.split(',').map(Number);
  function reveal(){
   if(dead)return;
   if(!parent.isConnected||!img.naturalWidth||reduced.matches||img.src===src&&next===src){clean();return}
   const time=mobile.matches?390:540;
   img.style.removeProperty('opacity');
   let start='50% 50%',end=x+'% '+y+'%',dx=-sign*2.7,dy=0;
   let out=1.062,into=img.closest('.enlarged')?1.035:1.057;
   if(align?.length===5){
    const [u,v,a,b,ratio]=align;
    start=(sign>0?u:a)+'% '+(sign>0?v:b)+'%';
    end=(sign>0?a:u)+'% '+(sign>0?b:v)+'%';
    dx=clamp((a-u)*sign*.41,-4.2,4.2);
    dy=clamp((b-v)*sign*.41,-2.8,2.8);
    const scale=sign>0?ratio/100:100/ratio;
    // Never distort the room. Keep large perspective changes a short dissolve.
    out=1.028+clamp((scale-1)*.34,0,.075);
    into=1.028+clamp((1/scale-1)*.34,0,.075);
   }
   const travel=(x,y,k)=>'translate('+x+'%, '+y+'%) scale('+k+')';
   // The decoded incoming view is opaque under the departing photo throughout.
   seq.push(copy.animate([
    {transformOrigin:start,transform:'none',opacity:1},
    {transformOrigin:start,transform:travel(dx,dy,out),opacity:0}
   ],{duration:time*.87,easing:'cubic-bezier(.36,.1,.22,1)',fill:'both'}));
   seq.push(img.animate([
    {opacity:1,transformOrigin:end,transform:travel(-dx,-dy,into)},
    {opacity:1,transformOrigin:end,transform:'none'}
   ],{duration:time,easing:curve,fill:'both'}));
   seq[1].onfinish=clean;
  }
  if(img.complete&&img.naturalWidth)reveal();
  else img.decode().then(reveal,()=>{if(!dead&&img.complete)clean()});
 }
 function release(){for(const end of [...hold])end()}
 window.addEventListener('pagehide',release);
 reduced.addEventListener('change',release);
 window.saStudio={grade,swap,finish,release};
 tone();
 /* One-finger swipes respect page scrolling. Pinch and pan are confined to the open viewer. */
function gestures(album,big,turn,move){
 const surface=album?.querySelector('.enlarged'),img=surface?.querySelector('img');
 if(!surface||!img)return;
 const pinch=document.createElement('button');
 pinch.type='button';pinch.className='studio-zoom';
 pinch.innerHTML='<svg class="i" aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M6.5 10h7"/><path class="zoom-tick" d="M10 6.5v7"/></svg>';
 album.append(pinch);
 const length=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
 let z=1,x=0,y=0,mode=null,initial,tap=0,drag=null;
 function limit(){
  const w=img.clientWidth,h=img.clientHeight;
  const ratio=Math.min(w/img.naturalWidth,h/img.naturalHeight);
  const a=Math.max(0,(ratio*img.naturalWidth*z-w)/2)||0;
  const b=Math.max(0,(ratio*img.naturalHeight*z-h)/2)||0;
  x=clamp(x,-a,a);y=clamp(y,-b,b);
 }
 function apply(smooth=false){
  limit();
  img.classList.toggle('zoom-ease',smooth&&!reduced.matches);
  img.style.transform=z>1?'translate3d('+x+'px,'+y+'px,0) scale('+z+')':'';
  album.classList.toggle('studio-zoomed',z>1);
  pinch.setAttribute('aria-label',z===1?'Увеличить детали':'Вернуть исходный масштаб');
  pinch.setAttribute('aria-pressed',String(z>1));
 }
 function reset(){
  z=1;x=y=0;mode=null;drag=null;tap=0;
  img.style.removeProperty('translate');
  finish(img);apply();
 }
 function toggle(px=0,py=0){
  finish(img);z=z===1?2.45:1;
  x=-px*(z-1);y=-py*(z-1);apply(true);
 }
 function offset(a,b=a){
  const r=surface.getBoundingClientRect();
  return [(a.clientX+b.clientX-r.left-r.right)/2,(a.clientY+b.clientY-r.top-r.bottom)/2];
 }
 function zoomStart(e){
  if(e.touches.length!==2)return;
  finish(img);mode='pinch';const [a,b]=e.touches;
  const [u,v]=offset(a,b);
  initial={dist:Math.max(1,length(a,b)),z,ox:(u-x)/z,oy:(v-y)/z};
 }
 surface.addEventListener('touchstart',e=>{
  if(e.target.closest('button'))return;
  if(e.touches.length!==1){zoomStart(e);return}
  const a=e.touches[0];mode=z>1?'pan':'swipe';
  initial={x:a.clientX,y:a.clientY,tx:x,ty:y,time:performance.now()};
 },{passive:true});
 surface.addEventListener('touchmove',e=>{
  if(!mode)return;
  if(e.cancelable)e.preventDefault();
  const [a,b]=e.touches;
  if(mode==='pinch'&&b){
   const [u,v]=offset(a,b);
   z=clamp(initial.z*length(a,b)/initial.dist,1,4);
   x=u-initial.ox*z;y=v-initial.oy*z;apply();
  }else if(mode==='pan'){
   x=initial.tx+a.clientX-initial.x;y=initial.ty+a.clientY-initial.y;apply();
  }else if(mode==='swipe'){
   const dx=a.clientX-initial.x,dy=a.clientY-initial.y;
   img.style.translate=Math.abs(dx)>Math.abs(dy)?clamp(dx*.23,-68,68)+'px 0':'0 '+clamp(dy*.22,0,66)+'px';
  }
 },{passive:false});
 surface.addEventListener('touchend',e=>{
  if(!mode)return;
  if(e.cancelable)e.preventDefault();
  const prev=mode;mode=null;img.style.removeProperty('translate');
  if(prev==='pinch'||e.touches.length){
   if(z<1.04)reset();
   tap=0;return;
  }
  const a=e.changedTouches[0],dx=a.clientX-initial.x,dy=a.clientY-initial.y;
  if(Math.abs(dx)+Math.abs(dy)<15&&performance.now()-initial.time<330){
   if(tap&&performance.now()-tap<315){toggle(...offset(a));tap=0}
   else tap=performance.now();
  }else if(prev==='swipe'){
   if(Math.abs(dx)>34&&Math.abs(dx)>Math.abs(dy)*1.3)turn(dx<0?1:-1);
   else if(dy>92&&Math.abs(dx)<dy*.6)album.querySelector('.dismiss').click();
  }
 },{passive:false});
 surface.addEventListener('touchcancel',()=>{mode=null;img.style.removeProperty('translate')});
 pinch.onclick=()=>toggle();
 surface.addEventListener('dblclick',e=>{if(e.target===img)toggle(...offset(e))});
 img.draggable=false;
 img.addEventListener('pointerdown',e=>{
  if(z===1||e.pointerType==='touch'||e.button)return;
  drag={x:e.clientX,y:e.clientY,tx:x,ty:y};img.setPointerCapture(e.pointerId);
 });
 img.addEventListener('pointermove',e=>{
  if(!drag||e.pointerType==='touch')return;
  x=drag.tx+e.clientX-drag.x;y=drag.ty+e.clientY-drag.y;apply();
 });
 img.addEventListener('lostpointercapture',()=>{drag=null});
 album.addEventListener('close',reset);
 window.addEventListener('resize',()=>{if(album.open)reset()});
 reduced.addEventListener('change',reset);
 album.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&z>1){e.preventDefault();e.stopPropagation();toggle()}
  if(e.key==='+'||e.key==='-'||e.key==='='){
   z=clamp(z*(e.key==='-'?.625:1.6),1,4);apply(true);e.preventDefault();
  }
 });
 reset();
 if(big){
  let start=null;
  big.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
  big.addEventListener('touchmove',e=>{
   if(!start||e.touches.length!==1||!e.cancelable)return;
   const a=e.touches[0],x=Math.abs(a.clientX-start.clientX),y=Math.abs(a.clientY-start.clientY);
   if(x>8&&x>1.4*y)e.preventDefault();
  },{passive:false});
  big.addEventListener('touchcancel',()=>start=null);
  big.addEventListener('touchend',e=>{
   if(!start||e.touches.length)return;
   const a=e.changedTouches[0],dx=a.clientX-start.clientX,dy=a.clientY-start.clientY;
   start=null;
   if(Math.abs(dx)>36&&Math.abs(dx)>1.4*Math.abs(dy)){
    if(e.cancelable)e.preventDefault();move(dx<0?1:-1);
   }
  },{passive:false});
 }
 return reset;
}
window.saStudio.gestures=gestures;
window.studioMountViewer?.();

/* Actual sample colours remain visible at rest. The highlight is temporary and reversible. */
function finishes(){
 const type=document.body.dataset.finish;
 const links=[['elementy-iz-naturalnogo','oak'],['vysokoglyancevye-paneli','lacquer'],
  ['metallizirovannyj-plastik','metal'],['steklyannye-vitriny','glass'],
  ['zerkala-dlya-magazinov','glass'],['cvetovaya-gamma','laminate']];
 const sources=[];
 if(type){
  for(const s of all('main .piece .sketch,main .detail-main,main .opening .sketch')){
   const section=s.closest('.catalog-band')?.querySelector('h2')?.textContent||'';
   if(!/реализован|наши работы/i.test(section))sources.push([s,type]);
  }
 }
 for(const a of all('a.category[href]')){
  const group=links.find(([route])=>a.pathname.startsWith('/shopsart-preview/'+route));
  const img=a.querySelector('img');
  if(group&&img)sources.push([img.parentElement,group[1]]);
 }
 for(const [el,kind] of sources){
  if(el.dataset.surface)continue;
  el.dataset.surface=kind;
  const host=el.closest('a,button')||el;
  const light=document.createElement('span');
  light.className='material-light';light.setAttribute('aria-hidden','true');
  el.append(light);
  let frame=0,timeout=0;
  function show(e){
   if(reduced.matches)return;
   el.classList.add('polished');
   if(frame)return;
   frame=requestAnimationFrame(()=>{
    frame=0;
    const b=el.getBoundingClientRect();
    const u=e.clientX?clamp((e.clientX-b.x)/b.width,0,1):.53;
    const v=e.clientY?clamp((e.clientY-b.y)/b.height,0,1):.41;
    light.style.setProperty('--beam',Math.round(u*100)+'%');
    light.style.setProperty('--level',Math.round(v*100)+'%');
    light.style.setProperty('--tilt',Math.round(100+v*21)+'deg');
   });
  }
  function stop(){el.classList.remove('polished');clearTimeout(timeout)}
  host.addEventListener('pointermove',show,{passive:true});
  host.addEventListener('pointerenter',show,{passive:true});
  host.addEventListener('pointerdown',e=>{show(e);clearTimeout(timeout);timeout=setTimeout(stop,690)},{passive:true});
  host.addEventListener('pointerleave',stop);
  host.addEventListener('pointercancel',stop);
  host.addEventListener('focusin',e=>{if(host.matches(':focus-visible'))show(e)});
  host.addEventListener('focusout',stop);
 }
}
finishes();

/* Handoff between the punctuation already present in the two layouts. */
function punctuation(){
 const key='studio-point-v2';
 const titles='main h1, main section h2';
 const root=document.documentElement;
 const point=el=>{
  if(!el)return;
  const mark=el.querySelector('em')||el;
  const style=getComputedStyle(mark,mark===el?'::after':null);
  if(style.display==='none'||style.content==='none'&&mark===el)return;
  const range=new Range();
  range.selectNodeContents(el);
  const last=[...range.getClientRects()].filter(r=>r.width>0).pop();
  if(!last)return;
  const r=el.getBoundingClientRect(),size=parseFloat(getComputedStyle(el).fontSize);
  if(r.bottom<0||r.top>innerHeight)return;
  return {x:Math.min(innerWidth-4,last.right+size*.09),y:last.bottom-size*.28};
 };
 const visible=()=>all(titles).map(point).find(p=>p&&p.y>4&&p.y<innerHeight);
 let previous;
 function land(el,p){
  if(!el||!p||reduced.matches||!el.animate)return;
  const q=point(el);
  if(!q||q.y<0||q.y>innerHeight)return;
  // On a cross-page handoff the photo is the moving object. Keep the red
  // punctuation beside its own heading, clear of the breadcrumb and copy.
  const settle=el.matches('h1')&&!!root.dataset.saRoute;
  const dx=settle?9:clamp(p.x-q.x,-innerWidth*.85,innerWidth*.85);
  const dy=settle?12:clamp(p.y-q.y,-innerHeight*.72,innerHeight*.72);
  if(Math.abs(dx)+Math.abs(dy)<20)return;
  const target=el.querySelector('em')||el;
  if(!('pseudoElement' in KeyframeEffect.prototype)&&target===el)return;
  const params={duration:mobile.matches?520:690,easing:'cubic-bezier(.33,.04,.16,1)',fill:'backwards'};
  if(settle){params.duration=310;params.delay=mobile.matches?95:145}
  if(target===el)params.pseudoElement='::after';
  const rise=Math.min(64,(Math.abs(dx)+Math.abs(dy))*.12);
  try{
   const a=target.animate([
    {transform:'translate('+dx+'px,'+dy+'px) scale(.74)',opacity:.2},
    {transform:'translate('+(dx*.5)+'px,'+(dy*.46-rise)+'px) scale(1.09)',opacity:1,offset:.46},
    {transform:'translate(0,0) scale('+(settle?1.09:1.24)+')',opacity:1,offset:.89},
    {transform:'none',opacity:1}
   ],params);
   if(target===el&&a.effect.pseudoElement!=='::after'){a.cancel();return}
   a.id='signature-point';
   const cancel=()=>a.cancel();
   reduced.addEventListener('change',cancel);
   const events=['wheel','touchstart','pointerdown','keydown','pagehide'];
   for(const name of events)window.addEventListener(name,cancel,{passive:true});
   a.finished.catch(()=>{}).finally(()=>{
    reduced.removeEventListener('change',cancel);
    for(const name of events)window.removeEventListener(name,cancel);
   });
  }catch{}
 }
 let memo;
 try{memo=JSON.parse(sessionStorage.getItem(key));sessionStorage.removeItem(key)}catch{}
 const current=performance.getEntriesByType('navigation')[0]?.type;
 if(memo&&memo.url===location.pathname&&current!=='reload'&&Date.now()-memo.start<3000&&!reduced.matches&&location.pathname!=='/shopsart-preview/'){
  document.fonts.ready.then(()=>requestAnimationFrame(()=>land(document.querySelector('main h1'),memo.from)));
 }
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[href]');
  if(!a||reduced.matches||e.button!==0||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||a.target||a.download||a.origin!==location.origin||a.pathname===location.pathname||a.hash)return;
  const r=a.getBoundingClientRect();
  const from=visible()||{x:r.x+r.width*.76,y:r.y+Math.min(r.height-4,38)};
  try{sessionStorage.setItem(key,JSON.stringify({from,url:a.pathname,start:Date.now()}))}catch{}
 },true);
 // On the front page the existing precise draft animation owns the heading until it finishes.
 if(location.pathname!=='/shopsart-preview/'||!('IntersectionObserver' in window))return;
 const watch=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(!entry.isIntersecting)continue;
   const el=entry.target;
   watch.unobserve(el);
   const p=point(el);
   if(!p)continue;
   if(previous&&!root.matches('.draft-active,.draft-pending')){
    const from={x:previous.x,y:Math.max(p.y-128,0)};
    setTimeout(()=>{if(point(el))land(el,from)},350);
   }
   previous=p;
  }
 },{threshold:.9});
 for(const el of all('main section h2'))watch.observe(el);
}
punctuation();

/* Trace only real edges. Align with the resolved object-fit image, not its element. */
function drawings(){
 if(!('IntersectionObserver' in window)||reduced.matches||navigator.connection?.saveData)return;
 const candidates=all(':is(.inner-projects,.inner-design) :is(.shelf .piece .sketch,.detail-main) > img:first-child, .atlas-selection .sketch > img:first-child');
 if(!candidates.length)return;
 const started=new Set();
 const observer=new IntersectionObserver(entries=>{
  let order=0;
  for(const entry of entries){
   if(!entry.isIntersecting)continue;
   const img=entry.target;
   observer.unobserve(img);
   const src=img.getAttribute('src');
   const normalized=src.replace('/shopsart-photos/','/shopsart-preview/');
   const url=img.dataset.traceSrc||(normalized.startsWith('/shopsart-preview/media/')?normalized.replace('/shopsart-preview/media/','/shopsart-preview/lines/')+'.json':'');
   if(!url||started.has(src))continue;
   started.add(src);
   const box=img.parentElement,detail=box.classList.contains('detail-main');
   const wait=detail?390:Math.min(order++,4)*65;
   async function load(){
    if(reduced.matches||document.hidden||img.getAttribute('src')!==src)return;
    const r=box.getBoundingClientRect();
    if(r.bottom<1||r.top>innerHeight||r.width<110)return;
    try{
     const [data]=await Promise.all([fetch(url,{credentials:'same-origin'}).then(r=>r.ok?r.json():null),img.decode()]);
     if(!data||reduced.matches||document.hidden||img.getAttribute('src')!==src)return;
     // Keep the new heading and photo transition independent of the drawing.
     if(detail&&document.documentElement.dataset.saTravel)await new Promise(r=>setTimeout(r,245));
     if(img.getAttribute('src')===src)trace(box,img,data,detail);
    }catch{/* The photograph is always present, including when a drawing cannot be read. */}
   }
   setTimeout(load,wait);
  }
 },{threshold:.28});
 for(const img of candidates)observer.observe(img);
 reduced.addEventListener('change',()=>{observer.disconnect();all('.store-lines').forEach(n=>n.remove())},{once:true});
 function trace(box,img,data,detail){
  const w=img.clientWidth,h=img.clientHeight;
  const r=box.getBoundingClientRect();
  if(!w||!h||r.bottom<0||r.top>innerHeight||!data.structure?.length||!img.naturalWidth)return;
  const css=getComputedStyle(img);
  const px=parseFloat(css.paddingLeft)||0,py=parseFloat(css.paddingTop)||0;
  const sw=w-px*2,sh=h-py*2;
  const scale=(css.objectFit==='cover'?Math.max:Math.min)(sw/img.naturalWidth,sh/img.naturalHeight);
  const rw=img.naturalWidth*scale,rh=img.naturalHeight*scale;
  const pos=css.objectPosition.split(' ').map(s=>s.endsWith('%')?parseFloat(s)/100:.5);
  const dx=px+(sw-rw)*pos[0],dy=py+(sh-rh)*(pos[1]??.5);
  const paths=[];
  for(const arr of data.structure){
   const x0=arr[0],y0=arr[1],x1=arr[arr.length-2],y1=arr[arr.length-1];
   const length=Math.hypot((x1-x0)*rw/data.w,(y1-y0)*rh/data.h);
   if(length<Math.min(rh,rw)*.075||Math.abs(x1-x0)+Math.abs(y1-y0)<9)continue;
   paths.push({arr,length});
  }
  paths.sort((p,q)=>q.length-p.length);
  const strokes=paths.slice(0,detail?69:32);
  if(!strokes.length)return;
  const canvas=document.createElement('canvas'),dpr=Math.min(devicePixelRatio,2);
  canvas.className='store-lines';canvas.setAttribute('aria-hidden','true');
  canvas.width=w*dpr;canvas.height=h*dpr;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  ctx.scale(dpr,dpr);ctx.lineCap='round';ctx.lineJoin='round';
  box.append(canvas);
  const intro=performance.now(),duration=detail?1310:1010;
  const shapes=strokes.map(({arr,length},i)=>{
   const path=new Path2D();
   for(let j=0;j<arr.length-1;j+=2){
    const x=dx+rw*arr[j]/data.w,y=dy+rh*arr[j+1]/data.h;
    if(j===0)path.moveTo(x,y);else path.lineTo(x,y);
   }
   const offset=.24*i/strokes.length+.13*arr[1]/data.h;
   return {path,length,offset};
  });
  function paint(now){
   const t=(now-intro)/duration;
   if(t>=1||!canvas.isConnected||img.clientWidth!==w||img.clientHeight!==h||reduced.matches){
    canvas.remove();return;
   }
   canvas.style.transform=getComputedStyle(img).transform;
   ctx.clearRect(0,0,w,h);
   const fade=Math.min(1,t*10,(1-t)*3.3);
   for(let i=0;i<shapes.length;i++){
    const {path,length,offset}=shapes[i];
    if(t<offset)continue;
    const p=1-(1-Math.min(1,(t-offset)/.40))**2;
    ctx.setLineDash([Math.max(.05,length*p*1.04),length*3]);
    ctx.globalAlpha=fade*(i<9?.94:i<22?.68:.43);
    ctx.strokeStyle='rgba(40,26,12,.43)';ctx.lineWidth=i<9?2.45:1.75;ctx.stroke(path);
    ctx.strokeStyle=i===1||i===6?'#ff4a38':'#fffdf2';ctx.lineWidth=i<9?1.32:.93;ctx.stroke(path);
   }
   requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);
 }
}
drawings();

})();

;// The existing gallery owns navigation, zoom, focus and touch gestures.
// Observe its selection so the index follows thumbnails, gestures and modal turns.
;(() => {
  const index = document.querySelector('.drawing-index .document-list');
  if (!index) return;
  const strip = document.querySelector('.detail-photos .thumbnails');
  const preview = document.querySelector('.detail-photos .big-photo');
  const jump = document.querySelector('.drawing-caption');
  const title = jump.querySelector('span');
  const toggle = document.querySelector('.detail-photos [data-all-shots]');
  const rows = [...index.querySelectorAll('button[data-sheet]')];
  let current = index.querySelector('[aria-current=true]');

  // Keep the choice on this entry only. A fresh visit still starts at the cover.
  // Restoring via the gallery controls keeps their own position and zoom in sync.
  function remember(sheet, expanded) {
    const saved = history.state?.shopsArtDrawing;
    if (saved?.sheet === sheet && saved.expanded === expanded) return;
    try {
      const state = {...history.state, shopsArtDrawing:{sheet, expanded}};
      const fragment = /^#drawing-\d+$/.test(location.hash) ? '#' + current.id : location.href;
      history.replaceState(state, '', fragment);
    } catch { /* Private or rate-limited history must not block navigation. */ }
  }

  function restore() {
    const saved = history.state?.shopsArtDrawing;
    const fragment = /^#drawing-(\d+)$/.exec(location.hash);
    const sheet = saved?.sheet ?? (fragment && Number(fragment[1]) - 1);
    if (!Number.isInteger(sheet) || !rows[sheet]) return;
    const thumb = strip.querySelector('[data-select="' + sheet + '"]');
    if (thumb?.getAttribute('aria-pressed') === 'false') thumb.click();
    if (saved && strip.classList.contains('expanded') !== saved.expanded) toggle.click();
  }

  function sync() {
    const active = strip.querySelector('[aria-pressed=true]');
    const row = active && rows[Number(active.dataset.select)];
    if (!row) return;
    if (row !== current) {
      current?.removeAttribute('aria-current');
      current = row;
      current.setAttribute('aria-current', 'true');
      jump.setAttribute('href', '#' + current.id);
      title.textContent = current.textContent;
      preview.setAttribute('aria-label', 'Увеличить — ' + current.textContent);
      preview.querySelector('img').alt = current.textContent;
    }
    const expanded = strip.classList.contains('expanded');
    remember(Number(active.dataset.select), expanded);
    if (!expanded) return;
    // Scroll only the strip. A modal turn must never move the page behind it.
    const box = strip.getBoundingClientRect();
    const cell = active.getBoundingClientRect();
    if (cell.top < box.top || cell.bottom > box.bottom) {
      strip.scrollTop += cell.top - box.top - 5;
    }
  }

  const observer = new MutationObserver(sync);
  observer.observe(strip, {attributes:true, attributeFilter:['class']});
  for (const thumb of strip.querySelectorAll('button[data-select]')) {
    observer.observe(thumb, {attributes:true, attributeFilter:['aria-pressed']});
  }
  addEventListener('popstate', restore);
  addEventListener('pageshow', restore);
  restore();
  sync();
})();

;// Progressive enhancement of native horizontal scrolling. All destinations are ordinary links.
;(() => {
 const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
 for (const group of document.querySelectorAll('.related-group')) {
  const controls = group.querySelector('.related-move');
  if (!controls) continue;
  const row = group.querySelector('.related-row');
  const [prev,next] = controls.querySelectorAll('button');
  const update = () => {
   const max = row.scrollWidth - row.clientWidth;
   controls.hidden = max < 2;
   row.classList.toggle('is-scrollable', !controls.hidden);
   prev.disabled = row.scrollLeft < 1;
   next.disabled = row.scrollLeft > max - 1;
  };
  const shift = direction => {
   const step = row.children[1].offsetLeft - row.children[0].offsetLeft;
   row.scrollBy({left: direction * step,behavior: reduced.matches ? 'instant' : 'smooth'});
  };
  prev.addEventListener('click',() => shift(-1));
  next.addEventListener('click',() => shift(1));
  row.addEventListener('scroll',update,{passive:true});
  if ('ResizeObserver' in window) new ResizeObserver(update).observe(row);
  else window.addEventListener('resize',update,{passive:true});
  update();
 }
})();


;/* Native scrolling keeps links, keyboard focus and swipe available without JS. */
(() => {
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 for(const link of document.querySelectorAll('[data-article-shot]')){
  link.addEventListener('click',e=>{
   if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.defaultPrevented)return;
   const thumb=document.querySelector('button[data-select="'+link.dataset.articleShot+'"]');
   const viewer=document.querySelector('button.big-photo');
   if(!thumb||!viewer)return;
   e.preventDefault();
   thumb.click();
   viewer.click();
   document.querySelector('#album')?.addEventListener('close',()=>link.focus({preventScroll:true}),{once:true});
  });
 }
 for(const form of document.querySelectorAll('.sa-contact')){
  form.addEventListener('submit',e=>{
   e.preventDefault();
   form.querySelector('[data-open="quote"]').click();
   document.querySelector('#quote[open]')?.addEventListener('close',()=>{
    form.querySelector('[type=submit]').focus({preventScroll:true});
   },{once:true});
  });
 }
 for(const container of document.querySelectorAll('.sa-carousel')){
  const track=container.querySelector(':scope > .sa-reel');
  const controls=track.nextElementSibling;
  const [prev,dots,next]=controls.children;
  const cards=[...track.children];
  let stops=[],active=0,desired,scheduled=0,reset;
  function paint(){
   scheduled=0;
   if(!stops.length)return;
   active=stops.reduce((best,n,j)=>Math.abs(n-track.scrollLeft)<Math.abs(stops[best]-track.scrollLeft)?j:best,0);
   Array.from(dots.children).forEach((b,j)=>{
    if(j===active)b.setAttribute('aria-current','true');
    else b.removeAttribute('aria-current');
   });
  }
  function move(j){
   if(!stops.length)return;
   const dest=(j+stops.length)%stops.length;
   desired=dest;
   const jump=Math.abs(stops[dest]-track.scrollLeft)>track.clientWidth*1.25;
   track.scrollTo({left:stops[dest],behavior:reduced.matches||jump?'instant':'smooth'});
   clearTimeout(reset);reset=setTimeout(()=>desired=undefined,550);
  }
  function rebuild(){
   const width=track.clientWidth;
   if(!width||!cards.length)return;
   const step=Number(getComputedStyle(container).getPropertyValue('--per'))||1;
   const x0=cards[0].offsetLeft, max=track.scrollWidth-width;
   stops=[];
   for(let i=0;i<cards.length;i+=step)stops.push(Math.min(cards[i].offsetLeft-x0,max));
   controls.hidden=max<2;
   dots.replaceChildren();
   if(!controls.hidden){
    stops.forEach((value,i)=>{
     const button=document.createElement('button');
     button.type='button';
     button.setAttribute('aria-label','Показать '+(i+1)+' из '+stops.length);
     button.onclick=()=>move(i);
     dots.appendChild(button);
    });
   }
   paint();
  }
  prev.onclick=()=>move((desired??active)-1);
  next.onclick=()=>move((desired??active)+1);
  track.addEventListener('scroll',()=>{if(!scheduled)scheduled=requestAnimationFrame(paint)},{passive:true});
  track.addEventListener('pointerdown',()=>desired=undefined,{passive:true});
  track.addEventListener('keydown',e=>{
   if(e.target!==track||e.metaKey||e.altKey||e.ctrlKey)return;
   const current=desired??active;
   const to={ArrowLeft:current-1,ArrowRight:current+1,Home:0,End:stops.length-1}[e.key];
   if(to!==undefined){e.preventDefault();move(to)}
  });
  new ResizeObserver(rebuild).observe(track);
  rebuild();
 }
})();

;/* Native horizontal overflow is also the no-script gallery. */
(() => {
 const reel=document.querySelector('.rf-reel');
 if(!reel)return;
 const track=reel.querySelector('.rf-track');
 const nav=reel.querySelector('.rf-transport');
 const counter=nav.querySelector('.rf-count');
 const captions=reel.querySelector('.rf-legend').children;
 const dots=Array.from(nav.querySelectorAll('.rf-dots button'));
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const size=dots.length;
 let target=null, index=0, timer;
 const width=()=>track.getBoundingClientRect().width;
 function show(n){
  if(n===index)return;
  dots[index].setAttribute('aria-pressed','false');
  captions[index].hidden=true;
  index=n;
  captions[n].hidden=false;
  dots[n].setAttribute('aria-pressed','true');
  counter.textContent=String(n+1).padStart(2,'0')+' / '+size;
 }
 function position(){
  return Math.max(0,Math.min(size-1,Math.round(track.scrollLeft/(width()||1))));
 }
 function settle(){
  target=null;
  show(position());
 }
 function go(n){
  target=(n+size)%size;
  const left=target*width();
  clearTimeout(timer);
  const distance=Math.abs(left-track.scrollLeft);
  const animate=!reduce.matches && distance>1 && distance<=1.5*width();
  track.scrollTo({left,behavior:animate?'smooth':'instant'});
  if(!animate){settle();return}
  timer=setTimeout(settle,850);
 }
 function step(delta){go((target??index)+delta)}
 nav.firstElementChild.onclick=()=>step(-1);
 nav.lastElementChild.onclick=()=>step(1);
 dots.forEach((dot,i)=>{dot.onclick=()=>go(i)});
 reel.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
  switch(e.key){
   case 'ArrowLeft':step(-1);break;
   case 'ArrowRight':step(1);break;
   case 'Home':go(0);break;
   case 'End':go(size-1);break;
   default:return;
  }
  e.preventDefault();
  if(e.target.closest('.rf-dots'))dots[target??index].focus({preventScroll:true});
 });
 track.addEventListener('scroll',()=>{
  clearTimeout(timer);
  timer=setTimeout(settle,110);
 },{passive:true});
 track.addEventListener('pointerdown',settle,{passive:true});
 if(window.ResizeObserver)new ResizeObserver(()=>{
  const n=target??index;
  track.scrollLeft=width()*n;
  settle();
 }).observe(track);
 nav.hidden=false;
 settle();
})();

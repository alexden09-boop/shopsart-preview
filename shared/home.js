'use strict';
const one=s=>document.querySelector(s),many=s=>Array.from(document.querySelectorAll(s));

const less=matchMedia('(prefers-reduced-motion: reduce)');
/* Та же композиция при клике, свайпе и навигации с клавиатуры. */
(function initHero(){
 const stage=one('.wall'),pics=one('.wall .pics'),shots=many('.wall .shot'),info=one('#slide-info');
 const credit=one('.scene-credit'),label=one('.scene-name'),number=one('.scene-number');
 const wrap=i=>(i+shots.length)%shots.length;
 let current=0,timer=0,gesture=null,preview=null;
 const warmShot=index=>{
  const image=shots[index].querySelector('img');
  if(image.loading==='lazy')image.loading='eager';
 };
 for(const [id,dir] of [['#back',-1],['#next',1]]){
  const warm=()=>warmShot(wrap(current+dir));
  for(const name of ['pointerenter','focus','pointerdown'])one(id).addEventListener(name,warm,{passive:true});
 }
 // При каждом открытии ждём появления стрелок. Время вне экрана не вычитается.
 const dismissCue=(function initCue(){
  const cue=one('.scene-cue'),button=one('#next');
  if(!cue)return ()=>{};
  const events=new AbortController(),options={signal:events.signal,passive:true};
  let remaining=2500,started=null,checkFrame=0;
  function dismiss(){
   if(events.signal.aborted)return;
   cue.hidden=true;
   events.abort();
   clearTimeout(clock);
   if(checkFrame)cancelAnimationFrame(checkFrame);
  }
  function check(){
   if(checkFrame)cancelAnimationFrame(checkFrame);
   checkFrame=0;
   const r=button.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
   const underPaper=document.documentElement.matches('.draft-pending,.draft-active');
   const onScreen=!underPaper&&document.visibilityState!=='hidden'&&y>95&&y<innerHeight&&x>0&&x<innerWidth;
   // Шапка или открытый диалог могут перекрывать кнопку.
   const top=onScreen&&document.elementFromPoint?.(x,y);
   if(onScreen&&(!top||button.contains(top))){
    if(started!==null)return;
    started=performance.now();
    cue.hidden=false;
    cue.classList.remove('suspended');
    clock=setTimeout(dismiss,remaining);
   }else if(started!==null){
    clearTimeout(clock);
    remaining=Math.max(0,remaining-(performance.now()-started));
    started=null;
    cue.classList.add('suspended');
   }
  }
  function schedule(){if(!checkFrame)checkFrame=requestAnimationFrame(check)}
  let clock=setTimeout(()=>{
   for(const name of ['scroll','resize','pageshow'])window.addEventListener(name,schedule,options);
   // В фоновой вкладке requestAnimationFrame может уже не вызываться.
   document.addEventListener('visibilitychange',check,options);
   document.addEventListener('draft:complete',schedule,options);
   document.addEventListener('close',schedule,{...options,capture:true});
   one('header')?.addEventListener('transitionend',schedule,options);
   check();
  },900);
  return dismiss;
 })();
 // После вступления подсвечиваем фрагмент того же чертежа под указателем.
 const ink=shots.map(shot=>shot.querySelector('.scene-ink'));
 let frame=0,fadeTimer=0,point=null;
 function dim(){
  if(frame)cancelAnimationFrame(frame);
  clearTimeout(fadeTimer);
  frame=fadeTimer=0;
  point=null;
  shots[current].classList.remove('inspecting');
 }
 stage.addEventListener('animationend',e=>{
  if(e.animationName==='trace-fade'&&!less.matches&&ink[current].contains(e.target)){
   shots[current].classList.add('inspectable');
  }
 });
 function illuminate(e){
  if(less.matches||timer||!shots[current].classList.contains('inspectable'))return;
  point={x:e.clientX,y:e.clientY,touch:e.pointerType==='touch'};
  if(frame)return;
  frame=requestAnimationFrame(()=>{
   frame=0;
   // Координаты плоскости включают кадрирование и текущий масштаб фотографии.
   const layer=ink[current],box=layer.getBoundingClientRect();
   if(!box.width||!box.height)return;
   layer.style.setProperty('--light-x',100*(point.x-box.left)/box.width+'%');
   layer.style.setProperty('--light-y',100*(point.y-box.top)/box.height+'%');
   shots[current].classList.add('inspecting');
   clearTimeout(fadeTimer);
   fadeTimer=setTimeout(dim,point.touch?1050:720);
  });
 }
 stage.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')dim()});
 function announce(){
  const name=shots[current].querySelector('img').alt;
  label.textContent=name;
  number.textContent=String(current+1).padStart(2,'0');
  info.textContent=name+' · '+(current+1)+' из '+shots.length;
 }
 function settle(){
  dim();
  clearTimeout(timer);
  timer=0;preview=null;
  stage.classList.remove('dragging');
  pics.classList.remove('mixing','blending');
  for(const key of ['--scene-mix','--scene-dir','--scene-duration'])pics.style.removeProperty(key);
  for(const [i,shot] of shots.entries()){
   shot.hidden=i!==current;
   if(shot.hidden)shot.classList.remove('presented','inspectable');
   shot.classList.remove('incoming','outgoing');
  }
 }
 function prepare(index,dir){
  if(preview===index&&!timer)return;
  const shot=shots[index],returning=!shot.hidden;
  warmShot(index);
  settle();
  // При быстром возврате фиксируем скрытое состояние до повтора анимации.
  if(returning&&!less.matches)void shot.offsetWidth;
  preview=index;
  shot.hidden=false;
  shot.classList.add('incoming');
  pics.classList.add('mixing');
  pics.style.setProperty('--scene-dir',dir);
  pics.style.setProperty('--scene-mix',0);
 }
 function finish(accept,duration){
  const next=shots[preview];
  if(!next)return;
  if(accept){
   dismissCue();
   const old=shots[current];
   old.setAttribute('aria-hidden','true');
   current=preview;
   next.setAttribute('aria-hidden','false');
   announce();
   // Фон остаётся непрозрачным под проявляющейся фотографией.
   old.classList.add('outgoing');
   next.classList.remove('outgoing');
   next.classList.add('presented');
   credit.classList.remove('updating');
   if(!less.matches){void credit.offsetWidth;credit.classList.add('updating')}
  }
  stage.classList.remove('dragging');
  if(less.matches){settle();return}
  pics.style.setProperty('--scene-duration',duration+'ms');
  void next.offsetWidth;
  pics.classList.add('blending');
  pics.style.setProperty('--scene-mix',accept?1:0);
  timer=setTimeout(settle,duration+32);
 }
 function move(dir,index=wrap(current+dir)){
  if(index===current)return;
  gesture=null;
  prepare(index,dir);finish(true,820);
 }
 document.addEventListener('draft:replay',()=>{
  dismissCue();gesture=null;current=0;settle();
  shots.forEach((s,i)=>s.setAttribute('aria-hidden',String(i!==0)));
  shots[0].classList.remove('inspectable');shots[0].classList.add('presented');
  announce();
 });
 one('#next').addEventListener('click',()=>move(1));
 one('#back').addEventListener('click',()=>move(-1));
 stage.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key==='ArrowRight')move(1);
  else if(e.key==='ArrowLeft')move(-1);
  else if(e.key==='Home')move(-1,0);
  else if(e.key==='End')move(1,shots.length-1);
  else return;
  e.preventDefault();
 });
 stage.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||e.target.closest('button,a')||gesture)return;
  dim();
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,start:performance.now(),width:Math.max(1,stage.clientWidth),drag:false};
  stage.setPointerCapture?.(e.pointerId);
 });
 stage.addEventListener('pointermove',e=>{
  if(!gesture){
   if(e.pointerType==='mouse'&&!e.buttons){
    if(e.target.closest('.showfoot,a,button'))dim();
    else illuminate(e);
   }
   return;
  }
  if(gesture.id!==e.pointerId)return;
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
  if(!gesture.drag){
   if(Math.max(Math.abs(dx),Math.abs(dy))<8)return;
   if(Math.abs(dx)<Math.abs(dy)*1.35){gesture=null;return}
   gesture.drag=true;
  }
  if(less.matches)return;
  prepare(wrap(current+(dx<0?1:-1)),dx<0?1:-1);
  stage.classList.add('dragging');
  pics.style.setProperty('--scene-mix',Math.min(1,Math.abs(dx)/gesture.width));
 });
 function release(e){
  if(!gesture||gesture.id!==e.pointerId)return;
  const g=gesture;gesture=null;
  const dx=e.clientX-g.x,dy=e.clientY-g.y;
  const accepted=e.type==='pointerup'&&Math.abs(dx)>Math.min(72,g.width*.13)&&Math.abs(dx)>Math.abs(dy)*1.25;
  if(accepted){
   const dir=dx<0?1:-1;
   prepare(wrap(current+dir),dir);
   finish(true,Math.round(560-295*Math.min(1,Math.abs(dx)/g.width)));
  }else if(g.drag&&preview!==null)finish(false,260);
  else if(e.type==='pointerup'&&e.pointerType==='touch'&&!g.drag&&Math.hypot(dx,dy)<8&&performance.now()-g.start<450){
   illuminate(e);
  }
 }
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(evt,release);
 less.addEventListener?.('change',()=>{
  gesture=null;settle();
  shots[current].classList.remove('inspectable');
 });
 announce();
})();


// При каждой загрузке подсвечиваем видимые точки по очереди появления на экране.
(function lightPunctuation(){
 if(less.matches||!('IntersectionObserver' in window))return;
 // У двухстрочного заголовка точка находится внизу, поэтому ждём последнюю строку.
 const threshold=.94;
 const appear=new IntersectionObserver(entries=>{
  for(const entry of entries){
   const el=entry.target;
   if(!entry.isIntersecting||entry.intersectionRatio<threshold)continue;
   appear.unobserve(el);
   el.classList.add('first-light');
   function finish(e){
    if(e.animationName==='mark-light'&&e.target!==el.lastElementChild)return;
    if(!['period-light','slider-light','mark-light'].includes(e.animationName))return;
    el.classList.remove('first-light');
    el.removeEventListener('animationend',finish);
    el.removeEventListener('animationcancel',finish);
   }
   el.addEventListener('animationend',finish);
   el.addEventListener('animationcancel',finish);
  }
 },{threshold});
 const watch=()=>{
  if(!less.matches)many('.panorama h1 em,main section h2,main .viewdots,#atelier-slider').forEach(el=>appear.observe(el));
 };
 if(document.documentElement.matches('.draft-pending,.draft-active')){
  document.addEventListener('draft:complete',watch,{once:true});
 }else watch();
 less.addEventListener?.('change',()=>appear.disconnect(),{once:true});
})();

/* Два раскрывающихся списка в основной навигации. */
const siteHeader=(function initSiteNav(){
 const nav=one('.site-nav'),canHover=matchMedia('(hover:hover) and (pointer:fine)');
 const groups=many('.site-nav .nav-group');
 let current=null,locked=false,timer=0;
 const cancelTimer=()=>{clearTimeout(timer);timer=0};
 const toggle=group=>group.querySelector('.nav-toggle');
 const panel=group=>group.querySelector('.nav-popover');
 function close(restore=false){
  cancelTimer();
  if(!current)return;
  const trigger=toggle(current);
  trigger.setAttribute('aria-expanded','false');
  panel(current).hidden=true;
  current=null;locked=false;
  if(restore)trigger.focus({preventScroll:true});
 }
 function open(group,pinned=false){
  cancelTimer();
  if(current!==group)close();
  current=group;locked=pinned;
  toggle(group).setAttribute('aria-expanded','true');
  panel(group).hidden=false;
 }
 groups.forEach(group=>{
  const button=toggle(group),links=Array.from(panel(group).querySelectorAll('a'));
  button.addEventListener('click',()=>{
   if(group===current&&locked)close();
   else open(group,true);
  });
  group.addEventListener('keydown',e=>{
   const index=links.indexOf(e.target);
   let next;
   if(e.key==='Escape'&&group===current){
    e.preventDefault();close(true);return;
   }
   if(e.key==='ArrowDown')next=(index+1)%links.length;
   else if(e.key==='ArrowUp')next=index<1?links.length-1:index-1;
   else if(e.key==='Home'&&index>=0)next=0;
   else if(e.key==='End'&&index>=0)next=links.length-1;
   else return;
   e.preventDefault();open(group,true);links[next].focus();
  });
  group.addEventListener('pointerenter',e=>{
   if(e.pointerType!=='mouse'||!canHover.matches)return;
   if(current===group){cancelTimer();return}
   if(locked)return;
   cancelTimer();timer=setTimeout(()=>open(group),110);
  });
  group.addEventListener('pointerleave',e=>{
   if(e.pointerType!=='mouse'||locked)return;
   cancelTimer();
   if(current)timer=setTimeout(()=>close(),160);
  });
  group.addEventListener('focusout',e=>{
   if(group===current&&e.relatedTarget&&!group.contains(e.relatedTarget))close();
  });
  panel(group).addEventListener('click',e=>{if(e.target.closest('a'))close(true)});
 });
 document.addEventListener('pointerdown',e=>{
  if(!current?.contains(e.target))close();
 });
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&current)close(nav.contains(document.activeElement));
 });
 document.addEventListener('focusin',e=>{if(current&&!current.contains(e.target))close()});
 window.addEventListener('resize',()=>close());
 window.addEventListener('blur',()=>close());

 // Считаем путь от последней точки разворота. Мелкие движения пальца не меняют состояние.
 const root=document.documentElement,header=one('.site-header');
 let pivot=0,hidden=false;
 function position(){
  const limit=Math.max(0,root.scrollHeight-window.innerHeight);
  return Math.max(0,Math.min(window.scrollY||0,limit));
 }
 function setHidden(next,y){
  pivot=y;
  if(next===hidden)return;
  hidden=next;
  if(hidden)close();
  root.classList.toggle('header-hidden',hidden);
 }
 function reveal(){
  root.classList.remove('section-descent');
  setHidden(false,position());
 }
 function update(){
  const y=position();
  if(one('dialog[open]')){pivot=y;return}
  if(y<=header.offsetHeight){setHidden(false,y);return}
  if(y===pivot)return;
  if(hidden){
   pivot=Math.max(pivot,y);
   if(pivot-y>=14)reveal();
  }else{
   pivot=Math.min(pivot,y);
   if(y-pivot>=24){
    setHidden(true,y);
    root.classList.remove('section-descent');
   }
  }
 }
 // При переходе сверху раздел выравнивается по верхнему краю. При возврате
 // к нему снизу нужно сразу учесть высоту появляющейся шапки.
 function prepareSection(section){
  if(!section)return;
  if(section.getBoundingClientRect().top<=header.offsetHeight+24){reveal();return}
  if(!hidden)root.classList.add('section-descent');
 }
 function alignAnchor(hash){
  if(['#catalog','#plan','#projects','#process'].includes(hash))prepareSection(one(hash));
 }
 document.addEventListener('click',e=>{
  if(!e.defaultPrevented&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey)alignAnchor(e.target.closest('a[href^="#"]')?.hash);
 });
 alignAnchor(location.hash);
 window.addEventListener('scrollend',()=>root.classList.remove('section-descent'));
 header.addEventListener('focusin',reveal);
 window.addEventListener('pageshow',update);
 return {update,reveal};
})();

(function initCallback(){
 const form=one('#callback-form'),name=one('#callback-name'),phone=one('#callback-phone');
 const validate=()=>{
  const number=phone.value.trim();
  name.setCustomValidity(name.value&&!name.value.trim()?'Введите имя.':'');
  phone.setCustomValidity(number&&/^\+?[\d ()–-]+$/.test(number)&&/^\d{7,15}$/.test(number.replace(/\D/g,''))?'':'Укажите телефон с кодом города или оператора.');
 };
 form.addEventListener('input',validate);
 form.addEventListener('submit',e=>{
  e.preventDefault();validate();
  if(!form.reportValidity())return;
  const text='Здравствуйте! Прошу перезвонить мне.\n\nИмя: '+name.value.trim()+'\nТелефон: '+phone.value.trim();
  window.location.href='mailto:design@shopsart.ru?subject='+encodeURIComponent('Заказ обратного звонка')+'&body='+encodeURIComponent(text);
 });
})();


/* Каталог. В каждой группе показаны все карточки. */
(function initCatalog(){
 const root=one('#catalog'),rail=one('.catalog-rail'),picker=one('.department-picker');
 const buttons=many('.department'),cards=many('#catalog-results .category');
 const input=one('#catalog-query'),clear=one('#clear-catalog'),result=one('#directory-info'),empty=one('.directory-empty');
 const mobile=matchMedia('(max-width:760px)');
 const findCards=shopFinder().catalog(cards);
 let chosen=0;
 /* Индикатор меню, смена раздела и сортировка результатов. */
function createCatalogMotion(){
 const body=one('.catalog-body'),grid=one('#catalog-results'),list=one('.catalog-categories');
 const flyout=one('#departments'),fine=matchMedia('(hover:hover) and (pointer:fine)');
 const canAnimate=()=>!less.matches && typeof grid.animate==='function';
 const moving=new Set(),overlay=document.createElement('div');
 const curve='cubic-bezier(.2,.79,.22,1)',silk='cubic-bezier(.34,0,.16,1)';
 let entering,frame=0,activePhoto=null,menuMove=null;
 overlay.className='catalog-outgoing';overlay.setAttribute('aria-hidden','true');overlay.inert=true;
 body.prepend(overlay);
 function play(node,frames,ms,delay=0,easing=curve,onEnd=null){
  if(!canAnimate())return null;
  const a=node.animate(frames,{duration:ms,delay,easing,fill:node===overlay?'both':'backwards'});
  moving.add(a);
  a.onfinish=()=>{
   if(!moving.delete(a))return;
   onEnd?.();
   if(node===overlay)a.cancel();
  };
  a.oncancel=()=>moving.delete(a);
  return a;
 }
 function stop(){
  for(const a of moving)a.cancel();
  moving.clear();
  overlay.replaceChildren();
  body.classList.remove('resizing');
 }
 // Дубликат только надписей внутри движущейся маски. Оригинальные кнопки остаются на месте.
 const marker=document.createElement('div');
 marker.className='catalog-marker';marker.setAttribute('aria-hidden','true');
 const copies=buttons.map(b=>{
  const label=b.firstElementChild.cloneNode(true);
  marker.append(label);return label;
 });
 list.append(marker);
 function locate(animate=true){
  if(mobile.matches||!list.offsetWidth||window.CSS?.supports?.('clip-path','polygon(0 0,100% 0,50% 100%)')===false){list.classList.remove('marker-ready');return}
  list.classList.add('marker-ready');
  marker.classList.toggle('marker-jump',!animate);
  const origin=list.getBoundingClientRect();
  const metrics=buttons.map(b=>{
   const box=b.getBoundingClientRect(),label=b.firstElementChild.getBoundingClientRect();
   return [box.top-origin.top,box.height,label.left-origin.left,label.top-origin.top,label.width];
  });
  const selected=buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true');
  const [y,h]=metrics[selected<0?chosen:selected];
  copies.forEach((s,i)=>{
   const [,,left,top,w]=metrics[i];
   s.style.cssText='top:'+top+'px;left:'+left+'px;width:'+w+'px';
  });
  marker.style.setProperty('--from',y+'px');
  marker.style.setProperty('--middle',(y+h/2)+'px');
  marker.style.setProperty('--to',(y+h)+'px');
  marker.classList.toggle('marker-hidden',selected<0);
 }
 if('ResizeObserver'in window){
  const ro=new ResizeObserver(()=>locate(false));
  ro.observe(list);buttons.forEach(b=>ro.observe(b));
 }
 if(document.fonts)document.fonts.ready.then(()=>locate(false));
 // Порядок задаётся положением на сетке. Задержка не растёт на длинных списках.
 function wave(cardsInView,mode,dir=1){
  if(!canAnimate()||!cardsInView.length)return;
  // Уже видимые плитки рисуются вместе с листом. Второе движение изменило бы замер их контуров.
  if(mode==='scroll'&&document.documentElement.matches('.draft-active,.draft-pending,.ink-story'))return;
  const search=mode==='search',first=mode==='scroll';
  const boxes=cardsInView.map(el=>el.getBoundingClientRect());
  const top=Math.min(...boxes.map(b=>b.top)),left=Math.min(...boxes.map(b=>b.left));
  cardsInView.forEach((card,i)=>{
   const b=boxes[i],col=Math.round((b.left-left)/Math.max(1,b.width)),row=Math.round((b.top-top)/Math.max(1,b.height));
   const delay=search?Math.min(i*10,50):Math.min(165,col*35+row*47);
   const photo=card.querySelector('.category-photo'),name=card.querySelector('.category-name');
   if(search){
    play(card,[{opacity:.15,transform:'translateY(7px) scale(.978)'},{opacity:1,transform:'none'}],210,delay);
    return;
   }
   const y=first?16:dir*15;
   const start=first?'inset(5% 3% 15% 3% round 14px)':dir>0?'inset(0 1% 88% 1% round 11px)':'inset(88% 1% 0 1% round 11px)';
   play(photo,[{opacity:first ? .15 : .04,clipPath:start},{opacity:1,offset:.6},{opacity:1,clipPath:'inset(0% 0% 0% 0% round 0px)'}],
    first?510:435,delay,first?curve:silk);
   play(card,[{transform:'translateY('+y+'px) scale(.956)'},{transform:'translateY(0px) scale(1)'}],first?535:485,delay);
   play(name,[{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],305,delay+(first?75:124));
  });
 }
 function observeCards(candidates){
  if(document.body?.classList?.contains('inner'))return;
  if(!candidates.length||!canAnimate()||!('IntersectionObserver' in window))return;
  const observer=new IntersectionObserver(events=>{
   if(entering!==observer)return;
   const fresh=[];
   events.forEach(({isIntersecting,target})=>{
    if(!isIntersecting||target.hidden)return;
    observer.unobserve(target);
    target.classList.remove('waiting-for-view');
    fresh.push(target);
   });
   wave(fresh,'scroll');
  },{rootMargin:'0px 0px 8px',threshold:0});
  entering=observer;
  candidates.forEach(c=>{c.classList.add('waiting-for-view');observer.observe(c)});
 }
 function stopObserver(){
  if(!entering)return;
  entering.disconnect();entering=null;
  for(const a of cards)a.classList.remove('waiting-for-view');
 }
 function before(mode){
  if(mode==='init'||mode==='same')return null;
  stopObserver();
  releasePhoto();
  if(!canAnimate()){stop();return null}
  const area=body.getBoundingClientRect();
  const previous=new Map(),interrupted=mode==='group'&&moving.size>0;
  for(const a of cards){
   if(a.hidden)continue;
   const r=a.getBoundingClientRect();
   if(r.bottom<=0||r.top>=window.innerHeight)continue;
   const snapshot={rect:r};
   if(interrupted){
    const photo=getComputedStyle(a.querySelector('.category-photo'));
    snapshot.clip=photo.clipPath;
    snapshot.alpha=photo.opacity;
    snapshot.caption=getComputedStyle(a.querySelector('.category-name')).opacity;
   }
   previous.set(a,snapshot);
  }
  stop();
  return {area,previous};
 }
 function swap(previous,area,dir){
  const fragments=document.createDocumentFragment();
  for(const [a,{rect,clip,alpha,caption}] of previous){
   const ghost=document.createElement('div');
   ghost.className='catalog-echo';
   ghost.style.cssText='top:'+(rect.top-area.top)+'px;left:'+(rect.left-area.left)+'px;width:'+rect.width+'px';
   // Не копируем ссылки, id, разметку наведения или обработчики предыдущего раздела.
   const img=a.querySelector('img').cloneNode(false);
   img.loading='eager';
   const wrap=document.createElement('span');wrap.className='category-photo';wrap.append(img);
   const name=a.querySelector('.category-name').cloneNode(true);
   if(clip)wrap.style.clipPath=clip;
   if(alpha)wrap.style.opacity=alpha;
   if(caption)name.style.opacity=caption;
   ghost.append(wrap,name);
   fragments.append(ghost);
  }
  if(!fragments.childElementCount)return;
  overlay.append(fragments);
  play(overlay,[{opacity:1,transform:'none'},{opacity:0,transform:'translateY('+(-9*dir)+'px)'}],
    265,0,'cubic-bezier(.42,0,.35,1)',()=>overlay.replaceChildren());
 }
 function after(mode,els,prior,dir){
  locate();
  if(mode==='init'){observeCards(els);return}
  if(!prior||!canAnimate())return;
  const {area,previous}=prior,search=mode==='search';
  const height=body.getBoundingClientRect().height;
  const places=els.map(a=>[a,a.getBoundingClientRect()]);
  if(!search)swap(previous,area,dir);
  if(Math.abs(area.height-height)>3){
   body.classList.add('resizing');
   play(body,[{height:area.height+'px'},{height:height+'px'}],search?245:435,0,silk,()=>body.classList.remove('resizing'));
  }
  if(!els.length){
   play(empty,[{opacity:.15,transform:'translateY(6px)'},{opacity:1,transform:'none'}],215);
   return;
  }
  const fresh=[],later=[];
  for(const [a,r] of places){
   const last=previous.get(a)?.rect;
   if(search&&last){
    const dx=last.left-r.left,dy=last.top-r.top;
    if(Math.hypot(dx,dy)>1){
     const x=Math.sign(dx)*Math.min(195,Math.abs(dx)),y=Math.sign(dy)*Math.min(106,Math.abs(dy));
     play(a,[{opacity:.66,transform:'translate('+x+'px,'+y+'px)'},{opacity:1,transform:'none'}],270);
    }
   }else if(r.top<window.innerHeight+36&&r.bottom>-36)fresh.push(a);
   else if(!search)later.push(a);
  }
  wave(fresh,mode,dir);
  observeCards(later);
 }
 function pickerMotion(open){
  menuMove?.cancel();menuMove=null;
  flyout.classList.remove('fold-away');flyout.inert=false;
  if(!mobile.matches||!canAnimate())return;
  const folded={clipPath:'inset(0 0 96% 0 round 7px)',opacity:.12,transform:'translateY(-5px)'};
  const shown={clipPath:'inset(0 0 0% 0 round 7px)',opacity:1,transform:'none'};
  if(!open){flyout.classList.add('fold-away');flyout.inert=true}
  menuMove=flyout.animate(open?[folded,shown]:[shown,folded],{duration:open?310:165,easing:open?curve:'ease-out'});
  const current=menuMove;
  current.onfinish=()=>{
   if(menuMove!==current)return;
   flyout.classList.remove('fold-away');flyout.inert=false;menuMove=null;
  };
 }
 // На сенсорном экране нет наклона. Для мыши используется один кадр на перемещение.
 function releasePhoto(){
  if(frame){cancelAnimationFrame(frame);frame=0}
  if(!activePhoto)return;
  for(const k of ['--lean-x','--lean-y','--light-x','--light-y'])activePhoto.style.removeProperty(k);
  activePhoto=null;
 }
 grid.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||!fine.matches||less.matches||!window.requestAnimationFrame)return;
  const photo=e.target.closest('.category')?.querySelector('.category-photo');
  if(photo!==activePhoto)releasePhoto();
  if(!photo)return;
  activePhoto=photo;
  if(frame)cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>{
   frame=0;
   const b=photo.getBoundingClientRect();
   const clamp=v=>Math.max(0,Math.min(1,v));
   const x=clamp((e.clientX-b.left)/(b.width||1)),y=clamp((e.clientY-b.top)/(b.height||1));
   photo.style.setProperty('--lean-x',((.5-y)*6).toFixed(2)+'deg');
   photo.style.setProperty('--lean-y',((x-.5)*7).toFixed(2)+'deg');
   photo.style.setProperty('--light-x',(x*100).toFixed(1)+'%');
   photo.style.setProperty('--light-y',(y*100).toFixed(1)+'%');
  });
 });
 grid.addEventListener('pointerleave',releasePhoto);
 grid.addEventListener('pointercancel',releasePhoto);
 function interrupt(){
  stop();releasePhoto();
  menuMove?.cancel();menuMove=null;
  flyout.classList.remove('fold-away');flyout.inert=false;
  if(less.matches)stopObserver();
  locate(false);
 }
 less.addEventListener?.('change',interrupt);
 mobile.addEventListener?.('change',interrupt);
 window.addEventListener('resize',()=>{if(!('ResizeObserver'in window))locate(false)});
 return {before,after,pickerMotion};
}


 const motion=createCatalogMotion();
 const isExpanded=()=>picker.getAttribute('aria-expanded')==='true';
 function togglePicker(open,focus=false){
  const changed=open!==isExpanded();
  picker.setAttribute('aria-expanded',String(open));
  if(changed)motion.pickerMotion(open);
  if(focus)(open?buttons[chosen]:picker).focus({preventScroll:true});
 }
 function render(mode,dir=1){
  const prior=motion.before(mode);
  const found=findCards(input.value),searching=!!found;
  const visible=[];
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(!searching&&chosen===i)));
  cards.forEach((a,i)=>{
   const matches=searching?found.ids.has(i):Number(a.dataset.group)===chosen;
   a.hidden=!matches;
   if(matches)visible.push(a);
  });
  const title=buttons[chosen].querySelector('strong').textContent;
  picker.querySelector('span').textContent=searching?'Выбрать раздел':title;
  clear.hidden=!input.value;
  empty.hidden=visible.length!==0;
  result.textContent=searching?found.notice+'Найдено направлений — '+visible.length:title+' · '+visible.length;
  result.classList.toggle('visually-hidden',!searching||visible.length===0);
  motion.after(mode,visible,prior,dir);
 }
 function showGroup(i,keyboard=false){
  const shouldMove=root.getBoundingClientRect().top<one('header').getBoundingClientRect().bottom-5;
  const dir=i<chosen?-1:1,mode=i===chosen&&!input.value?'same':'group';
  chosen=i;input.value='';
  togglePicker(false,mobile.matches&&(keyboard||rail.contains(document.activeElement)));
  render(mode,dir);
  if(shouldMove){
   siteHeader.reveal();
   root.scrollIntoView({block:'start',behavior:less.matches?'instant':'smooth'});
  }
 }
 function moveFocus(e,i){
  let j;
  if(e.key==='Home')j=0;
  else if(e.key==='End')j=buttons.length-1;
  else if(e.key==='ArrowDown'||e.key==='ArrowRight')j=(i+1)%buttons.length;
  else if(e.key==='ArrowUp'||e.key==='ArrowLeft')j=(i+buttons.length-1)%buttons.length;
  else return;
  e.preventDefault();buttons[j].focus();
 }
 buttons.forEach((b,i)=>{
  b.addEventListener('click',e=>showGroup(i,e.detail===0));
  b.addEventListener('keydown',e=>moveFocus(e,i));
 });
 picker.addEventListener('click',e=>togglePicker(!isExpanded(),e.detail===0));
 picker.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){e.preventDefault();togglePicker(true,true)}
 });
 rail.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&isExpanded()){e.preventDefault();togglePicker(false,true)}
 });
 rail.addEventListener('focusout',e=>{if(e.relatedTarget&&!rail.contains(e.relatedTarget))togglePicker(false)});
 document.addEventListener('pointerdown',e=>{if(isExpanded()&&!rail.contains(e.target))togglePicker(false)});
 mobile.addEventListener?.('change',()=>togglePicker(false));
 one('.catalog-list').addEventListener('click',()=>{if(mobile.matches)togglePicker(false,true)});
 function reset(){input.value='';render('search');input.focus()}
 clear.addEventListener('click',reset);
 one('.directory-empty button').addEventListener('click',reset);
 input.addEventListener('input',()=>{togglePicker(false);render('search')});
 input.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&input.value){e.preventDefault();reset()}
  else if(e.key==='ArrowDown'){const a=cards.find(a=>!a.hidden);if(a){e.preventDefault();a.focus()}}
 });
 render('init');
})();


const steps=many('.steps details'),pics=many('.stagepics img');
steps.forEach((el,i)=>{
 el.querySelector('summary').addEventListener('click',e=>{
  e.preventDefault();switchStage(i)
 });
});
if('IntersectionObserver' in window&&!less.matches){
 const io=new IntersectionObserver(events=>events.forEach(e=>{
  if(e.isIntersecting){io.unobserve(e.target);e.target.classList.add('seen')}
 }),{threshold:.035});
 many('[data-reveal]').forEach(x=>io.observe(x));
}
function closeDialogs(){many('dialog[open]').forEach(d=>d.close())}
function openDialog(b){
 const id=b.dataset.open,d=document.getElementById(id);
 if(id==='quote'){
  if(b.dataset.plan)one('#kind').selectedIndex=1;
  else if(one('#kind').selectedIndex===1&&!one('#brief').value)one('#kind').selectedIndex=0;
 }
 closeDialogs();
 
 d.showModal();d.scrollTop=0;
 if(id==='find'){one('#q').value='';query();one('#q').focus()}
}
many('[data-open]').forEach(b=>b.onclick=()=>openDialog(b));
many('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
many('dialog').forEach(d=>d.addEventListener('click',e=>{
 if(e.target.closest('a')){d.close();return}
 if(e.target===d){
  let r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();
 }
}));
function normalize(q){return q.toLowerCase().replaceAll('ё','е').replace(/[^a-zа-я0-9]+/g,' ').trim()}
/* Local vocabulary: title, reported context and terms actually mentioned in a page. */
function shopFinder(){
 if(shopFinder.api)return shopFinder.api;
 const groups={c:'Каталог',w:'Наши работы',d:'Дизайн интерьеров',p:'Проектирование',b:'Блог',h:'Мебель для дома',i:'О компании и услуги'};
 const sectionTerms={c:'каталог',w:'фотографии работы',d:'дизайн интерьер',p:'проектирование проекты',b:'статьи новости',h:'дом',i:''};
 const omit=new Set('а для на под по в во со из от к до с у о и как мне нужны нужна нужен где заказать подобрать найти посмотреть купить'.split(' '));
 const general=new Set(['магазин','торговый','мебель','оборудование']);
 const same=[
  [/^(обув|туфл|ботин|кроссов|сапог)/,'обувь'],[/^одежд/,'одежда'],
  [/^(примерочн|примерк)/,'примерочные'],[/^(вешал|вешил|рейл|reil|rail)/,'вешала'],
  [/^(стеллаж|стелаж|стилаж)/,'стеллажи'],[/^витрин/,'витрины'],[/^остров/,'островок'],
  [/^(кофейн(я|и|ю|ях|е|ей)|кафе|кофешоп|cafe|coffee)$/,'кафе'],
  [/^(ресеп|рецеп|ресэп|reception)/,'ресепшен'],[/^(касс|кэшдеск)/,'касса'],
  [/^магазин/,'магазин'],[/^торгов/,'торговый'],[/^оборудован/,'оборудование'],[/^мебел/,'мебель'],
  [/^ювелир/,'ювелирный'],[/^(детск|ребен|дет(и|ей|ям|ях)$|игруш)/,'детские'],[/^зеркал/,'зеркало'],
  [/^(парикмахер|барбершоп|барбер)/,'барбершоп'],[/^косметик/,'косметика'],
  [/^кни(г|ж)/,'книги'],[/^вин(о|а|у|н(ы|ый|ое|ая|ого|ых|ые|ом|ому|ыми|ым|ой))$/,'вино'],
  [/^стек(л|ол)/,'стекло'],[/^план(а|у|е|ы|иров[а-я]*)?$/,'план'],[/^зал(а|е|ы|ов)?$/,'зал'],
  [/^сум(к|ок)/,'сумки'],[/^(свет|освещен|подсвет)/,'освещение'],[/^металл/,'металл'],
  [/^проектир/,'проектирование'],[/^(фото|снимк)/,'фотографии'],[/^(3д|3d)$/,'3d'],
  [/^пинко$/,'pinko'],[/^лофт(а|е)?$|^loft$/,'лофт'],[/^интерьер/,'интерьер'],
  [/^подар(к|ок)/,'подарки'],[/^(манекен|маникен)/,'манекены'],[/^музе/,'музей']
 ];
 const stem=w=>{
  if(!w||w.length<2)return w;
  for(const [re,key] of same)if(re.test(w))return key;
  if(!/^[а-я]{5,}$/.test(w))return w;
  const root=w.replace(/(иями|ями|ами|ого|его|ому|ему|ыми|ими|ая|яя|ым|им|ый|ий|ое|ее|ие|ые|ую|юю|ых|их|ах|ях|ам|ям|ом|ем|ой|ей|ов|ев|ы|и|я|а|у|е|ь)$/,'');
  return root.length>=4?root:w;
 };
 const split=s=>normalize(s).split(' ').filter(t=>t&&!omit.has(t));
 const keyboard="qwertyuiop[]asdfghjkl;'zxcvbnm,.",ru="йцукенгшщзхъфывапролджэячсмитьбю";
 function switchKeys(word){
  const [a,b]=/[a-z]/.test(word)?[keyboard,ru]:[ru,keyboard];
  return Array.from(word,x=>a.includes(x)?b[a.indexOf(x)]:x).join('');
 }
 // One adjacent transposition, substitution, omission or extra character.
 function close(a,b){
  if(Math.abs(a.length-b.length)>1)return false;
  if(a.length>b.length)[a,b]=[b,a];
  let i=0;
  while(i<a.length&&a[i]===b[i])i++;
  if(a.length!==b.length)return a.slice(i)===b.slice(i+1);
  return a.slice(i+1)===b.slice(i+1)||
   (a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
 }
 function build(rows,directory=false){
  const dict=new Map(),known=new Set();
  const index=s=>new Set(split(s).map(word=>{
   const term=stem(word);
   dict.set(word,(dict.get(word)||0)+1);
   known.add(term);
   return term;
  }));
  const docs=rows.map(([title,url,extra],id)=>{
   // A previous local build can still be cached when this script is updated.
   const [tag,context,mentions]=/^[cwdpbhi][012]\|/.test(extra)?extra.split('|'):['i0',extra,''];
   const group=tag[0],priority=Number(tag[1]);
   const areas=[...mentions.matchAll(/м²([\d.]+)/g)].map(m=>m[1]);
   return {id,title,url,group,priority,areas,norm:normalize(title),
    head:index(title),keys:index(context),text:index(mentions.replace(/м²[\d.]+/g,'')),
    section:index(sectionTerms[group]||'')};
  });
  const vocabulary=Array.from(dict.keys()).sort((a,b)=>dict.get(b)-dict.get(a));
  const recognized=s=>dict.has(s)||known.has(stem(s));
  function parse(query){
   let area='',fixed=false;
   const source=query.toLowerCase().replace(/ё/g,'е')
    .replace(/(^|\s)3\s+[дd](?=\s|$)/g,(_,space)=>space+'3d')
    .replace(/(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:кв(?:адратн[а-я]*|\.?)\s*м(?:етр[а-я]*)?|м[²2])/g,(_,n)=>{
    area=n.replace(',','.');return ' ';
   });
   const words=source.split(/\s+/).flatMap(raw=>{
    const alt=switchKeys(raw);
    if(raw.length>=3&&!recognized(raw)&&recognized(alt)&&raw!==alt){
     fixed=true;return [alt];
    }
    return split(raw).map(w=>{
     if(recognized(w)||w.length<4||/[\d]/.test(w))return w;
     const other=switchKeys(w);
     const prefix=vocabulary.some(s=>s.startsWith(w));
     const hit=recognized(other)?other:prefix?'':vocabulary.find(s=>s.length>=4&&close(w,s));
     if(hit){fixed=true;return hit}
     return w;
    });
   }).filter(w=>!omit.has(w));
   const parts=[...new Set(words.map(stem))];
   const focus=parts.filter(w=>!general.has(w));
   return {parts,wanted:focus.length?focus:parts,words,area,fixed};
  }
  function search(query){
   if(!query.trim())return null;
   const {parts,wanted,words,area,fixed}=parse(query);
   if(!wanted.length&&!area)return {items:[],notice:'Уточните запрос. '};
   const scored=[];
   const has=(set,term)=>set.has(term)||(term.length>=2&&!known.has(term)&&[...set].some(w=>w.startsWith(term)));
   for(const doc of docs){
    let score=0,depth=0,mentions=0;
    for(const term of parts){
     const n=has(doc.head,term)?34:has(doc.keys,term)?16:has(doc.section,term)?11:has(doc.text,term)?5:0;
     if(wanted.includes(term)){
      if(n){depth++;score+=n;if(n===5)mentions++}
     }else if(n)score+=n*.12;
    }
    if(!depth&&wanted.length)continue;
    if(area&&!wanted.length&&!doc.areas.includes(area))continue;
    const exact=doc.norm===words.join(' ');
    const priority=doc.priority*(mentions===depth?3:6);
    // A department with a matching product in the actual page text is more
    // actionable than an article, even when the latter has both words in its title.
    if(doc.group==='c'&&doc.priority===2){
     const clothes=doc.head.has('одежда');
     if((wanted.includes('примерочные')||wanted.includes('вешала'))&&clothes)score+=42;
     if(wanted.includes('обувь')&&doc.head.has('обувь')&&wanted.includes('стеллажи'))score+=31;
    }
    if(!wanted.some(w=>!general.has(w))&&doc.url==='/shopsart-preview/catalog/')score+=80;
    if(wanted.includes('островок')&&doc.group==='w'&&doc.keys.has('островок'))score+=17;
    if(doc.priority===1&&(
       (doc.group==='d'&&wanted.includes('дизайн'))||
       (doc.group==='w'&&wanted.includes('фотографии'))||
       (doc.group==='p'&&wanted.includes('проектирование'))))score+=31;
    if(wanted.includes('план')&&doc.norm.includes('расстановка'))score+=30;
    score+=priority + (exact?90:0) + (doc.group==='c'?3:0) - Math.min(7,doc.head.size*.7);
    scored.push({doc,score,depth,mentions,exact});
   }
   const best=scored.reduce((n,r)=>Math.max(n,r.depth),0);
   let chosen=scored.filter(r=>r.depth===best);
   const exact=chosen.find(r=>r.exact);
   if(exact&&/^[a-z0-9]+$/i.test(exact.doc.norm))chosen=chosen.filter(r=>r.exact);
   if(chosen.some(r=>r.mentions===0)){
    chosen=chosen.filter(r=>r.mentions<r.depth||r.depth===0||
     wanted.includes('вешала')&&r.doc.head.has('одежда'));
   }
   if(directory&&best===1&&chosen.some(r=>wanted.some(w=>r.doc.head.has(w))))
    chosen=chosen.filter(r=>wanted.some(w=>r.doc.head.has(w)));
   const notes=[];
   if(area&&chosen.length){
    const fits=chosen.filter(r=>r.doc.areas.includes(area));
    if(fits.length)chosen=fits;
    else notes.push('Точных совпадений на '+area+' м² нет. Показываем без учёта площади.');
   }
   if(chosen.length&&best<wanted.length)notes.push('Совпала только часть запроса.');
   if(fixed&&chosen.length)notes.push('По запросу «'+words.join(' ')+'».');
   if(!directory&&chosen.length&&wanted.includes('вешала')&&/рейл/i.test(query))notes.push('Поиск по слову «вешала».');
   if(!directory&&chosen.length&&chosen.every(r=>r.mentions===r.depth&&r.depth>0))
    notes.push('Упоминания в тексте страниц.');
   const items=chosen.sort((a,b)=>b.score-a.score||a.doc.id-b.doc.id).map(r=>r.doc);
   return {items,notice:notes.length?notes.join(' ')+' ':''};
  }
  return search;
 }
 function catalog(cards){
  // Match these related subjects only on directions with relevant products.
  const related={
   'Одежда':'примерочные вешала',
   'Детские магазины':'примерочные вешала',
   'Подарки':'островные стойки',
   'Книги':'островок',
   'Вино':'островной',
   'Автосалоны и автотовары':'островные стойки'
  };
  let lookup;
  return raw=>{
   if(!raw.trim())return null;
   lookup??=build(cards.map(el=>{
    const title=el.dataset.searchTitle||el.textContent.trim();
    const extra=title==='Обувь'?'стеллажи':'';
    return [title,el.href,'c2|'+el.dataset.query+' '+(related[title]||'')+'|'+extra];
   }),true);
   const result=lookup(raw);
   return {ids:new Set(result.items.map(d=>d.id)),notice:result.notice};
  };
 }
 return shopFinder.api={build,groups,catalog};
}

const searchDialog=(()=>{
 const dialog=one('#find'),field=one('#q'),status=one('#count'),out=one('#results'),more=one('#more');
 const engine=shopFinder(),pageSize=12;
 let lookup,loading=false,shown=0,view=[],active='',matches=[],notice='';
 function element(tag,text,cls){
  const el=document.createElement(tag);el.textContent=text;
  if(cls)el.className=cls;
  return el;
 }
 const moreResults=one('#sitewide-search');
 if(moreResults)moreResults.onclick=()=>{
  const text=one('#catalog-query').value;
  openDialog(moreResults);
  field.value=text;query();
 };
 const filters=element('div','','find-filters');
 filters.setAttribute('role','group');filters.setAttribute('aria-label','Разделы сайта');
 status.after(filters);
 const suggestions=['Магазины одежды','Обувь','Витрины','Торговые островки','Примерочные','Вешала','Кафе','Расстановка в 3D'];
 function examples(){
  const hints=element('div','','find-hints');
  for(const word of suggestions){
   const b=element('button',word);
   b.type='button';
   b.onclick=()=>{field.value=word;query();field.focus({preventScroll:true})};
   hints.append(b);
  }
  out.append(hints);
 }
 function append(){
  const end=Math.min(view.length,shown+pageSize);
  const frag=document.createDocumentFragment();
  for(;shown<end;shown++){
   const doc=view[shown],a=element('a','','small-link');
   a.href=doc.url;a.dataset.local='yes';
   a.append(element('span',doc.title));
   if(!active)a.append(element('small',engine.groups[doc.group]));
   a.append(one('#result-icon').content.firstElementChild.cloneNode(true));
   frag.append(a);
  }
  out.append(frag);more.hidden=shown>=view.length;
 }
 function render(){
  view=active?matches.filter(d=>d.group===active):matches;
  for(const b of filters.children)b.setAttribute('aria-pressed',String(b.value===active));
  status.textContent=notice+'Найдено страниц — '+view.length;
  out.replaceChildren();shown=0;append();
 }
 function query(){
  if(!lookup){load();return}
  const result=lookup(field.value);
  active='';more.hidden=true;
  filters.replaceChildren();out.replaceChildren();dialog.scrollTop=0;
  if(!result?.items.length){
   status.textContent=result?'Совпадений нет. Попробуйте другое слово.':'Быстрый поиск';
   examples();
   return;
  }
  matches=result.items;notice=result.notice;
  const groups=[...new Set(matches.map(d=>d.group))];
  if(groups.length>1){
   for(const key of ['',...groups]){
    const b=element('button',engine.groups[key]||'Все');
    b.type='button';b.value=key;
    b.onclick=()=>{active=key;render()};
    filters.append(b);
   }
  }
  render();
 }
 function load(){
  if(loading)return;
  loading=true;out.replaceChildren();filters.replaceChildren();more.hidden=true;
  out.setAttribute('aria-busy','true');
  status.textContent='Загружаем список страниц…';
  const script=document.createElement('script');
  script.src=one('#search-source').content.querySelector('script').src;
  function failed(){
   script.remove();loading=false;out.removeAttribute('aria-busy');
   status.textContent='Не удалось загрузить поиск.';
   const again=element('button','Попробовать ещё раз','under');
   again.type='button';again.onclick=load;out.replaceChildren(again);
  }
  script.onerror=failed;
  script.onload=()=>{
   if(!Array.isArray(window.shopsartPages)||!window.shopsartPages.length)return failed();
   try{lookup=engine.build(window.shopsartPages)}
   catch{return failed()}
   loading=false;script.remove();out.removeAttribute('aria-busy');query();
  };
  document.head.append(script);
 }
 field.oninput=e=>{if(!e.isComposing)query()};
 more.onclick=()=>{
  const start=shown;append();
  out.children[start]?.focus({preventScroll:true});
 };
 dialog.addEventListener('keydown',e=>{
  if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
  const links=[...out.querySelectorAll('a')],i=links.indexOf(e.target);
  if(!links.length||i<0&&e.target!==field)return;
  if(e.key==='ArrowDown'&&i<links.length-1){e.preventDefault();links[i+1].focus()}
  if(e.key==='ArrowUp'&&i>=0){e.preventDefault();(links[i-1]||field).focus()}
  if(e.key==='Enter'&&e.target===field){e.preventDefault();links[0].click()}
 });
 return query;
})();
function query(){searchDialog()}

one('#request').onsubmit=e=>{
 e.preventDefault();const title=one('#kind').value;
 const content='Здравствуйте! Меня интересует '+title.toLowerCase()+'.\n\n'+one('#brief').value.trim();
 window.location.href='mailto:design@shopsart.ru?subject='+encodeURIComponent(title)+'&body='+encodeURIComponent(content);
};

/* Состояния и анимации локального макета */
function playMotion(el,frames,ms=500,delay=0,curve='cubic-bezier(.21,.77,.17,1)'){
 if(!el.animate||less.matches)return null;
 return el.animate(frames,{duration:ms,delay,easing:curve,fill:'backwards'});
}
const cover=one('#play'),movieBox=one('.film');
let scheduled=0;
function scrollPaint(){
 scheduled=0;
 siteHeader.update();
 const h=window.innerHeight;
 const r=movieBox.getBoundingClientRect();
 if(!less.matches&&r.top<h&&r.bottom>0&&!cover.hidden)
  cover.style.setProperty('--drift',(4.6*((r.top+r.height*.5-h*.5)/(h+r.height))).toFixed(2)+'%');
}
function queuePaint(){if(!scheduled)scheduled=requestAnimationFrame(scrollPaint)}
window.addEventListener('scroll',queuePaint,{passive:true});
window.addEventListener('resize',queuePaint);scrollPaint();
if('ResizeObserver'in window)new ResizeObserver(queuePaint).observe(document.body);
/* Home and offer. The video clock is authoritative, including when a device drops frames. */
(() => {
 const ui=document.querySelector('#plan .atelier[data-fps]');
 if(!ui)return;
 const host=ui.parentElement, dialog=document.querySelector('#atelier-dialog');
 const find=s=>ui.querySelector(s), scene=find('.atelier-scene'),frame=find('.atelier-frame');
 let video=find('video');
 const play=find('.atelier-toggle'),expand=find('.atelier-expand');
 const range=find('#atelier-slider'), clock=find('.forma-clock');
 const keys=Array.from(ui.querySelectorAll('.atelier-key'));
 const stops=keys.map(k=>Number(k.dataset.frame)), fps=Number(ui.dataset.fps), last=stops.at(-1);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const clamp=n=>Math.max(0,Math.min(last,n));
 const stamp=s=>'0:'+String(Math.floor(s)).padStart(2,'0');
 const nearest=n=>stops.reduce((a,b,i)=>Math.abs(b-n)<Math.abs(stops[a]-n)?i:a,0);
 const chapter=n=>n<88?0:n<175?1:n<236?2:n<308?3:n<492?4:n<588?5:6;
 let cursor=0, active=-1, raf=0, intro=0, hand=false, seen=false, pending=null;
 let dragging=null, playing=false, resume=false, fallback=null, generation=0;
 video.muted=true;
 function paint(n){
  cursor=clamp(n);
  const index=Math.round(cursor), percent=(100*cursor/last).toFixed(2);
  const section=fallback?nearest(index):chapter(index);
  const done=index===last&&!playing;
  if(active!==section){
   active=section;
   keys.forEach((key,i)=>key.setAttribute('aria-pressed',String(i===active)));
   scene.setAttribute('aria-label',keys[active].getAttribute('aria-label')+' — магазин одежды, 140 м²');
  }
  const time=stamp(cursor/fps);
  const label=keys[active].getAttribute('aria-label')+', '+time;
  if(range.getAttribute('aria-valuetext')!==label)range.setAttribute('aria-valuetext',label);
  const status=playing?'playing':done?'end':'paused';
  if(status!==ui.dataset.state)ui.dataset.state=status;
  const action=playing?'Приостановить сборку':done?'Повторить сборку':index?'Продолжить сборку':'Запустить сборку';
  if(play.getAttribute('aria-label')!==action)play.setAttribute('aria-label',action);
  if(frame.dataset.index!==String(index)){
   frame.dataset.index=String(index);
   ui.style.setProperty('--value',percent+'%');
   range.value=percent;
   const text=time+' / '+stamp(last/fps);
   if(clock.textContent!==text)clock.textContent=text;
  }
 }
 function pause(){
  ++generation;
  cancelAnimationFrame(raf);
  video.pause();playing=false;resume=false;
  paint(cursor);
 }
 function manual(){
  clearTimeout(intro);intro=0;hand=true;resume=false;
 }
 function prepareVideo(){
  if(!fallback&&video.preload==='none'){
   video.preload='auto';
   if(!video.readyState)video.load();
  }
 }
 function seek(n){
  n=clamp(n);
  if(fallback){
   const i=nearest(n);fallback.src=keys[i].dataset.still;paint(stops[i]);return;
  }
  prepareVideo();
  if(video.readyState===0)pending=n;
  else{pending=null;video.currentTime=n/fps}
  paint(n);
 }
 function tick(){
  if(!playing)return;
  if(video.ended){playing=false;paint(last);return}
  paint(video.currentTime*fps);
  raf=requestAnimationFrame(tick);
 }
 function start(){
  if(fallback||playing)return;
  prepareVideo();
  if(cursor>=last-.5)seek(0);
  const id=++generation;
  playing=true;paint(cursor);
  video.play().then(()=>{
   if(id!==generation)return;
   cancelAnimationFrame(raf);tick();
  }).catch(()=>{
   if(id===generation){playing=false;paint(cursor)}
  });
 }
 function toggle(){manual();if(playing)pause();else start()}
 function jump(n){manual();pause();seek(n)}
 function useStills(){
  if(fallback)return;
  manual();pause();
  fallback=new Image();fallback.alt='';fallback.draggable=false;
  frame.replaceChildren(fallback);
  ui.classList.add('forma-stills');
  play.hidden=true;clock.hidden=true;
  document.querySelector('#atelier-tip').textContent='Выберите этап под изображением или проведите по нему влево и вправо.';
  seek(cursor||stops[4]);
 }
 const original={video:video.getAttribute('src'),stills:keys.map(k=>k.dataset.still)};
 const stockLabels=[keys[3].textContent,keys[3].getAttribute('aria-label')];
 function bindFilm(clip){
  clip.addEventListener('error',()=>{if(clip===video)useStills()});
  clip.addEventListener('loadedmetadata',()=>{if(clip===video&&pending!==null)seek(pending)});
  clip.addEventListener('ended',()=>{if(clip===video&&clip.ended){pause();paint(last)}});
 }
 bindFilm(video);
 // Decode and seek off screen. Keep the existing frame until the replacement is ready.
 ui.setDressing=async alternate=>{
  const pass=alternate||original;
  const running=playing, before=cursor;
  manual();pause();
  const id=generation;
  const target=!running&&cursor<207?last:cursor;
  if(!fallback){
   const next=video.cloneNode(false);
   next.removeAttribute('poster');next.removeAttribute('data-poster');
   next.preload='auto';next.playsInline=true;next.muted=true;
   const loaded=await new Promise(resolve=>{
    let done=false;
    const complete=ok=>{
     if(done)return;
     done=true;clearTimeout(timer);next.onloadedmetadata=next.onseeked=next.onerror=null;
     resolve(ok);
    };
    const timer=setTimeout(()=>complete(false),7000);
    next.onerror=()=>complete(false);
    next.onloadedmetadata=()=>{next.currentTime=target/fps};
    next.onseeked=()=>complete(true);
    next.src=pass.video;
   });
   if(!loaded||generation!==id||before!==cursor){
    next.removeAttribute('src');next.load();
    if(running&&generation===id&&seen)start();
    return false;
   }
   const old=video;
   video=next;pending=null;bindFilm(next);
   old.replaceWith(next);
   if(!reduced.matches&&target===before){
    next.before(old);
    next.animate?.([{opacity:0},{opacity:1}],{duration:280,easing:'ease-out'});
   }
   setTimeout(()=>{old.remove();old.removeAttribute('src');old.load()},310);
  }
  keys.forEach((key,i)=>key.dataset.still=pass.stills[i]);
  keys[3].textContent=alternate?'Основа':stockLabels[0];
  keys[3].setAttribute('aria-label',alternate?'Конструкции без товара':stockLabels[1]);
  active=-1;
  if(fallback)seek(target);else paint(target);
  if(running&&target<last&&(!document.hidden&&(seen||dialog.open)))start();
  return true;
 };
 ui.pauseForCase=()=>{
  const shouldResume=playing;
  manual();pause();
  const id=generation;
  return ()=>{if(shouldResume&&id===generation&&seen&&!document.hidden)start()};
 };
 play.addEventListener('click',toggle);
 for(const key of keys)key.addEventListener('click',()=>jump(+key.dataset.frame));
 range.addEventListener('input',()=>jump(Number(range.value)*last/100));
 range.addEventListener('pointerdown',()=>{manual();pause()});
 range.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  const d={ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1,PageDown:-fps,PageUp:fps,Home:-last,End:last}[e.key];
  if(!d)return;
  e.preventDefault();
  if(fallback){
   const idx=e.key==='Home'?0:e.key==='End'?keys.length-1:nearest(cursor)+Math.sign(d);
   jump(stops[Math.max(0,Math.min(keys.length-1,idx))]);
  }else jump(Math.round(cursor)+d);
 });
 // Preserve vertical page scrolling. A horizontal drag follows the pointer, even outside the image.
 scene.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||dragging)return;
  dragging={id:e.pointerId,x:e.clientX,y:e.clientY,width:scene.getBoundingClientRect().width,active:false};
  scene.setPointerCapture?.(e.pointerId);
 });
 scene.addEventListener('pointermove',e=>{
  if(!dragging||e.pointerId!==dragging.id)return;
  const dx=e.clientX-dragging.x,dy=e.clientY-dragging.y;
  if(!dragging.active){
   if(Math.max(Math.abs(dx),Math.abs(dy))<6)return;
   if(Math.abs(dy)>Math.abs(dx)){dragging=null;return}
   manual();pause();dragging.active=true;dragging.start=cursor;
   ui.classList.add('scrubbing');
  }
  seek(dragging.start+1.35*last*dx/dragging.width);
 });
 function release(e){
  if(e.pointerId!==dragging?.id)return;
  const tap=e.type==='pointerup'&&!dragging.active;
  dragging=null;ui.classList.remove('scrubbing');
  if(tap&&!fallback)toggle();
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])scene.addEventListener(type,release);
 // A DOM move must not restart the film or discard the current frame on older browsers.
 function moveTo(target){
  if(target.moveBefore)target.moveBefore(ui,null);
  else{
   const keep=playing,n=cursor;
   pause();target.append(ui);seek(n);
   if(keep)start();
  }
 }
 expand.addEventListener('click',()=>{
  if(dialog.open){dialog.close();return}
  host.style.minHeight=host.getBoundingClientRect().height+'px';
  moveTo(dialog);dialog.showModal();
  expand.setAttribute('aria-label','Закрыть увеличенную модель');
  expand.focus({preventScroll:true});visibility();
 });
 dialog.addEventListener('close',()=>{
  moveTo(host);host.style.minHeight='';
  expand.setAttribute('aria-label','Увеличить модель');
  expand.focus({preventScroll:true});visibility();
 });
 function drawing(){
  return !dialog.open&&(scene.matches('.ink-queued,.ink-plotting')||
   document.documentElement.matches('.draft-pending,.draft-active'));
 }
 function visibility(){
  clearTimeout(intro);intro=0;
  if(document.hidden||(!seen&&!dialog.open)){
   if(playing){
    const rewind=!hand&&cursor<fps*1.25;
    pause();
    if(rewind)seek(0);
    else resume=true;
   }
   return;
  }
  if(fallback||playing)return;
  prepareVideo();
  if(reduced.matches){
   if(!hand&&cursor===0)seek(stops[4]);
   return;
  }
  if(drawing())return;
  if(resume){resume=false;start();return}
  if(!hand&&cursor===0)intro=setTimeout(()=>{
   intro=0;
   if(!drawing()&&!document.hidden&&!hand&&(seen||dialog.open))start();
  },450);
 }
 document.addEventListener('plan:drawn',visibility);
 document.addEventListener('draft:complete',visibility);
 if('IntersectionObserver' in window){
  const observe=new IntersectionObserver(events=>{
   const e=events[events.length-1],height=Math.min(e.boundingClientRect.height,e.rootBounds?.height||innerHeight);
   const ratio=e.intersectionRect.height/Math.max(1,height);
   const visible=e.isIntersecting&&ratio>=(seen ? .08 : .72);
   if(visible!==seen){seen=visible;visibility()}
  },{threshold:Array.from({length:51},(_,i)=>i/50)});
  observe.observe(host);
 }else prepareVideo();
 document.addEventListener('visibilitychange',visibility);
 reduced.addEventListener?.('change',()=>{if(reduced.matches)jump(stops[4])});
 if(video.error)useStills();
 else if(reduced.matches&&video.preload!=='none')seek(stops[4]);
 else paint(0);
})();




if('IntersectionObserver'in window&&!less.matches){
 const obs=new IntersectionObserver(entries=>entries.forEach(({isIntersecting,target})=>{
  if(!isIntersecting)return;
  obs.unobserve(target);target.classList.add('seen');

 }),{threshold:.15});
 many('.workitem,.sec-head,footer .bottom>div').forEach((el,i)=>{
  if(el.matches('.workitem,footer .bottom>div'))el.style.setProperty('--lag',Array.from(el.parentElement.children).indexOf(el)*72+'ms');
  obs.observe(el);
 });
}

const pictureBox=one('.stagepics'),stagePanel=one('.steps');
let changing=[];
function switchStage(i){
 if(steps[i].open)return;
 const from=steps.map(x=>x.getBoundingClientRect().height);
 changing.forEach(a=>a?.cancel());changing=[];
 pictureBox.querySelector('.exit-frame')?.remove();
 const last=pics.find(img=>!img.hidden);
 steps.forEach((d,j)=>{d.open=i===j});pics.forEach((img,j)=>img.hidden=j!==i);
 if(less.matches||!pictureBox.animate)return;
 if(!document.documentElement.classList.contains('ink-story')){
 const hide=last.cloneNode(true);hide.classList.add('exit-frame');hide.hidden=false;hide.alt='';hide.setAttribute('aria-hidden','true');pictureBox.append(hide);
 const out=playMotion(hide,[{clipPath:'inset(0)'},{clipPath:'inset(0 0 100% 0)'}],610,0,'cubic-bezier(.63,.02,.2,1)');
 if(out)out.onfinish=()=>hide.remove();else hide.remove();
 changing.push(out,playMotion(pics[i],[{transform:'scale(1.09)'},{transform:'none'}],790));
 }
 const target=steps.map(el=>el.getBoundingClientRect().height);
 steps.forEach((el,j)=>{if(from[j]!==target[j])changing.push(playMotion(el,[{height:from[j]+'px'},{height:target[j]+'px'}],475))});
 changing.push(playMotion(steps[i].querySelector('div'),[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],380,80));
}
const viewer=one('#lightbox'),fullPic=one('.lens img'),caption=one('#project-name'),seq=one('#seq');
/* The homepage shows one photograph per department or publication. All the
   images in an album have their own official title and destination. */
const frontAlbums={"shops":[{"src":"/shopsart-preview/shared/front/52f9adc3e5803373.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-detskix-magazinax/","title":"Детские магазины","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых детских магазинах","key":0,"action":"Открыть раздел"},{"src":"/shopsart-preview/shared/front/b0108edf27f8bf88.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-magazinax-odezhdy/","title":"Магазины одежды","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах одежды","key":6,"action":"Открыть раздел"},{"src":"/shopsart-preview/shared/front/311b1367c70ec37a.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-magazinax-obuvi/","title":"Магазины обуви","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах обуви","key":1,"action":"Открыть раздел"},{"src":"/shopsart-preview/shared/front/8eb1b9cac6b03a15.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-yuvelirnyx-magazinax/","title":"Ювелирные магазины","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых ювелирных магазинах","key":2,"action":"Открыть раздел"},{"src":"/shopsart-preview/shared/front/096bf48024e9704e.webp","path":"/shopsart-preview/fotografii-torgovyx-stellazhej-v-otkrytyx-magazinax/","title":"Стеллажи","label":"Наши работы","alt":"Фотографии торговых стеллажей в открытых магазинах","key":7,"action":"Открыть раздел"},{"src":"/shopsart-preview/shared/front/af7d1067a42ef86b.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-magazinax-kosmetiki/","title":"Магазины косметики","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах косметики","key":8,"action":"Открыть раздел"},{"src":"/shopsart-preview/shared/front/ad69526c8f646796.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-magazinax-sumok/","title":"Магазины сумок","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах сумок","key":9,"action":"Открыть раздел"},{"src":"/shopsart-preview/shared/front/6c94d24306554c68.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-magazinax-podarkov/","title":"Магазины подарков","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах подарков","key":10,"action":"Открыть раздел"},{"src":"/shopsart-preview/shared/front/2e008b8771c9b76f.webp","path":"/shopsart-preview/fotografii-otkrytyx-magazinov-bizhuterii/","title":"Магазины бижутерии","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах бижутерии","key":11,"action":"Открыть раздел"},{"src":"/shopsart-preview/shared/front/499e15a81ed7d7bb.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-magazinax-oruzhiya-i-rybalki/","title":"Магазины оружия","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах оружия и рыбалки","key":12,"action":"Открыть раздел"},{"src":"/shopsart-preview/shared/front/a794292f458b3249.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-magazinax-posudy/","title":"Магазины посуды и постельного белья","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах посуды и постельного белья","key":13,"action":"Открыть раздел"},{"src":"/shopsart-preview/shared/front/22c858c305689e09.webp","path":"/shopsart-preview/fotografii-mebeli-dlya-kafe-barov-i-restoranov/","title":"Мебель для кафе, баров и ресторанов","label":"Наши работы","alt":"Мебель для кафе баров и ресторанов: стойка и посадочная зона","key":14,"action":"Открыть раздел"},{"src":"/shopsart-preview/shared/front/cb0e511617ea2d8d.webp","path":"/shopsart-preview/fotografii-otkrytyx-magazinov-cvetov/","title":"Магазины цветов","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах цветов","key":15,"action":"Открыть раздел"},{"src":"/shopsart-preview/shared/front/37f1d67cf588b60f.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-magazinax-knig/","title":"Магазины книг","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах книг","key":16,"action":"Открыть раздел"},{"src":"/shopsart-preview/shared/front/5da97e520084adf5.webp","path":"/shopsart-preview/fotografii-mebeli-dlya-avtotovarov/","title":"Мебель для автотоваров","label":"Наши работы","alt":"Фотографии мебели для автотоваров","key":17,"action":"Открыть раздел"},{"src":"/shopsart-preview/shared/front/2224a9962dec9fac.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-raznyx-magazinax/","title":"Другие магазины","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых разных магазинах","key":18,"action":"Открыть раздел"}],"news":[{"src":"/shopsart-preview/shared/front/99a9d9333a00c114.webp","path":"/shopsart-preview/novye-fotografii-kremlevskoe-zoloto-zolotistye-vitriny/","title":"Фотографии КРЕМЛЁВСКОЕ ЗОЛОТО с золотистыми витринами","alt":"Орнаментальный золотистый прилавок в ювелирном магазине Кремлёвское золото","label":"Новости · 13 Дек","key":3,"action":"Читать"},{"src":"/shopsart-preview/shared/front/b97432d22bf53373.webp","path":"/shopsart-preview/novye-fotografii-kremlevskoe-zoloto-bordovye-vitriny/","title":"Фотографии КРЕМЛЁВСКОЕ ЗОЛОТО с бордовыми витринами","alt":"Фронтальный вид бордового прилавка в ювелирном магазине Кремлёвское золото","label":"Новости · 12 Дек","key":19,"action":"Читать"},{"src":"/shopsart-preview/shared/front/10a4dbc942a7c12a.webp","path":"/shopsart-preview/novyj-dizajn-yuvelirnogo-magazina-kremlevskoe-zoloto/","title":"Новый дизайн ювелирного магазина Кремлёвское золото","alt":"Центральный орнаментальный прилавок в дизайне интерьера ювелирного магазина Кремлёвское золото","label":"Новости · 11 Дек","key":20,"action":"Читать"},{"src":"/shopsart-preview/shared/front/d8df1cc4e9569f7c.webp","path":"/shopsart-preview/obnovlena-kollekciya-kremlevskoe-zoloto-dlya-yuvelirnyh-magazinov/","title":"КРЕМЛЁВСКОЕ ЗОЛОТО — обновлённая коллекция для ювелирных магазинов","alt":"Интерьер ювелирного магазина Кремлёвское золото с белыми и бордовыми витринами и орнаментальным прилавком","label":"Новости · 10 Дек","key":21,"action":"Читать"},{"src":"/shopsart-preview/shared/front/c4b370a49e963e09.webp","path":"/shopsart-preview/novyj-dizajn-yuvelirnogo-magazina-zelenye-steny-korichnevaya-klassika/","title":"Новый дизайн ювелирного магазина с зелёными стенами","alt":"Общий вид с прилавком и зоной кресел в дизайне интерьера ювелирного магазина на основе коллекции КОРИЧНЕВАЯ КЛАССИКА","label":"Новости · 09 Дек","key":22,"action":"Читать"},{"src":"/shopsart-preview/shared/front/1af6a1f230fddcfd.webp","path":"/shopsart-preview/novyj-dizajn-yuvelirnogo-magazina-jewelry-korichnevaya-klassika/","title":"Новый дизайн ювелирного магазина JEWELRY на основе КОРИЧНЕВОЙ КЛАССИКИ","alt":"Прямой прилавок и ступенчатая группа витрин в дизайне интерьера ювелирного магазина JEWELRY на основе коллекции КОРИЧНЕВАЯ КЛАССИКА","label":"Новости · 08 Дек","key":23,"action":"Читать"},{"src":"/shopsart-preview/shared/front/966de41c8809a628.webp","path":"/shopsart-preview/obnovlen-dizajn-yuvelirnogo-magazina-belaya-klassika/","title":"Обновлён дизайн интерьера ювелирного магазина — БЕЛАЯ КЛАССИКА","alt":"Дизайн интерьера ювелирного магазина БЕЛАЯ КЛАССИКА: белые витрины, центральные прилавки, овальная люстра, касса и стол с двумя креслами","label":"Новости · 07 Дек","key":24,"action":"Читать"},{"src":"/shopsart-preview/shared/front/c813b1a59ac34541.webp","path":"/shopsart-preview/dizajn-antikvarnogo-magazina-korichnevaya-klassika/","title":"Дизайн антикварного магазина на основе КОРИЧНЕВОЙ КЛАССИКИ","alt":"Пристенные шкафы по обеим сторонам зала, стол с вазой и люстра в интерьере антикварного магазина","label":"Новости · 06 Дек","key":25,"action":"Читать"},{"src":"/shopsart-preview/shared/front/2bd298dfb9a50c25.webp","path":"/shopsart-preview/dizajn-magazina-podarkov-dlya-doma-korichnevaya-klassika/","title":"Дизайн магазина подарков для дома на основе КОРИЧНЕВОЙ КЛАССИКИ","alt":"Два ряда коричневых торговых шкафов, зелёный кассовый прилавок и стол с чайной посудой в интерьере магазина подарков для дома","label":"Новости · 05 Дек","key":26,"action":"Читать"},{"src":"/shopsart-preview/shared/front/c6cf89e7d39d4c35.webp","path":"/shopsart-preview/novyj-dizajn-magazina-podarkov-mars-aerodar/","title":"Новый дизайн магазина подарков Mars на основе коллекции АЭРОДАР","alt":"Красные островные стеллажи, пристенные полки и фигурный световой контур под потолком в интерьере Mars","label":"Новости · 04 Дек","key":27,"action":"Читать"},{"src":"/shopsart-preview/shared/front/03dee01e28037970.webp","path":"/shopsart-preview/novyj-dizajn-magazina-podarkov-youpiter-aerodar/","title":"Новый дизайн магазина подарков YOUPITER на основе коллекции АЭРОДАР","alt":"Красный островной стол с украшениями, касса с геометрическим рисунком и платки на панели в интерьере YOUPITER","label":"Новости · 03 Дек","key":28,"action":"Читать"},{"src":"/shopsart-preview/shared/front/696a6c1962689544.webp","path":"/shopsart-preview/torgovoe-oborudovanie-aerodar-dlya-aeroportov-i-vokzalov/","title":"Торговое оборудование АЭРОДАР для аэропортов и вокзалов","alt":"Прямой вид торгового зала с оборудованием АЭРОДАР, пристенными секциями, экспозиционным столом и красной кассовой зоной","label":"Новости · 02 Дек","key":29,"action":"Читать"},{"src":"/shopsart-preview/shared/front/eddc2b238c482b12.webp","path":"/shopsart-preview/novyj-dizajn-magazina-podarkov-podarki-dlya-vas-belyj-stil/","title":"Новый дизайн магазина подарков Подарки для вас — БЕЛЫЙ СТИЛЬ","alt":"Овальный стол с подарками, белые подсвеченные стеллажи БЕЛЫЙ СТИЛЬ и остеклённый вход магазина Подарки для вас","label":"Новости · 02 Дек","key":30,"action":"Читать"},{"src":"/shopsart-preview/shared/front/8684fd9d80a8d35d.webp","path":"/shopsart-preview/novyj-dizajn-interera-magazina-podarkov-fixzone-dar/","title":"Новый дизайн магазина подарков FIXZONE на основе коллекции ДАР","alt":"Три островных стеллажа ДАР с кофемашинами, чайниками и блендерами в интерьере магазина FIXZONE","label":"Новости · 01 Дек","key":31,"action":"Читать"},{"src":"/shopsart-preview/shared/front/0389beab4e49cafe.webp","path":"/shopsart-preview/novye-vizualizacii-magazina-podarkov-podarki-zdes-dar/","title":"Подарки здесь — визуализации интерьера: подарки по поводам","alt":"Новогодняя выкладка на островном стеллаже и пристенных полках, магазин Подарки здесь, коллекция ДАР","label":"Новости · 01 Дек","key":32,"action":"Читать"},{"src":"/shopsart-preview/shared/front/d345a1cfeefeb288.webp","path":"/shopsart-preview/novye-vizualizacii-magazina-podarkov-kupi-slona-dar/","title":"Купи слона — новый дизайн интерьера магазина подарков","alt":"Общий вид прохода, островных стеллажей и стены с домашним декором, магазин Купи слона, коллекция ДАР","label":"Новости · 30 Ноя","key":33,"action":"Читать"},{"src":"/shopsart-preview/shared/front/da5497476a39fdea.webp","path":"/shopsart-preview/novaya-kollekciya-torgovogo-oborudovaniya-dar/","title":"ДАР — новая коллекция торгового оборудования для подарков и сувениров","alt":"Торговое оборудование ДАР в магазине подарков и сувениров с островными и пристенными стеллажами","label":"Новости · 30 Ноя","key":34,"action":"Читать"},{"src":"/shopsart-preview/shared/front/d64fd95acde71c8b.webp","path":"/shopsart-preview/novaya-stojka-dlya-prodazhi-suvenirnoj-produkcii-v-aeroportu/","title":"Новая стойка для продажи сувенирной продукции в зале аэропорта","alt":"Стойка для продажи сувенирной продукции в зале аэропорта с прозрачными полками","label":"Новости · 29 Ноя","key":35,"action":"Читать"}],"articles":[{"src":"/shopsart-preview/shared/front/6a842b5de54ec968.webp","path":"/shopsart-preview/torgovye-ostrova-dlya-aeroportov-tc-i-vokzalov/","title":"Торговые острова для аэропортов, ТЦ и вокзалов","alt":"Островные стойки для сувениров с зелёным корпусом и полосатым навесом","label":"Статьи · 07 Дек","key":4,"action":"Читать"},{"src":"/shopsart-preview/shared/front/c61a6c33fb5dd959.webp","path":"/shopsart-preview/perforirovannye-paneli-mdf-oazis-dlya-magazinov/","title":"Перфорированные панели для магазинов: цвет и выкладка ОАЗИС","alt":"Полки с кружками, бутылками и блокнотами, коллекция ОАЗИС","label":"Статьи · 30 Ноя","key":36,"action":"Читать"},{"src":"/shopsart-preview/shared/front/c0b1edfcdc4e9538.jpg","path":"/shopsart-preview/knigi-kosmetika-kofe-ustrojstvo-torgovogo-ostrova/","title":"Книги, косметика или кофе: как товар определяет устройство торгового острова","alt":"Торговое оборудование острова книг КиТ ТРЦ МЕГА Химки Фото 01","label":"Статьи · 23 Ноя","key":37,"action":"Читать"},{"src":"/shopsart-preview/shared/front/ec96cbddd53df3d9.jpg","path":"/shopsart-preview/uxod-i-obsluzhivanie-torgovoj-mebeli/","title":"Уход и обслуживание торговой мебели: как сохранить внешний вид и удобство работы","alt":"Торговое оборудование 2 магазина сувениров Москвариум ВДНХ ЦВЕТНЫЕ МЕТАЛЛИЧЕСКИЕ СТЕЛЛАЖИ Фото 01","label":"Статьи · 16 Ноя","key":38,"action":"Читать"},{"src":"/shopsart-preview/shared/front/25e47b7f58656be2.webp","path":"/shopsart-preview/magazin-posudy-i-postelnogo-belya-vykladka-xranenie/","title":"Как оборудовать магазин посуды и постельного белья: выкладка, демонстрация и хранение","alt":"Вход в магазин посуды Сезоны с витринами и островными столами","label":"Статьи · 09 Ноя","key":39,"action":"Читать"},{"src":"/shopsart-preview/shared/front/e62fd6b18c83cc8b.webp","path":"/shopsart-preview/odna-kartina-ili-seriya-v-bare-i-restorane/","title":"Одна картина или серия: как оформить стену в баре и ресторане","alt":"Картина Кардинал — ценитель вина","label":"Статьи · 02 Ноя","key":40,"action":"Читать"},{"src":"/shopsart-preview/shared/front/c72b2820a034db06.webp","path":"/shopsart-preview/texnicheskoe-zadanie-na-torgovoe-oborudovanie/","title":"Техническое задание на торговое оборудование: что подготовить до заказа мебели","alt":"Комплект демонстрационных столов коллекция торгового оборудования БОГЕМИЯ","label":"Статьи · 26 Окт","key":41,"action":"Читать"},{"src":"/shopsart-preview/shared/front/e0bf1be5963028e1.webp","path":"/shopsart-preview/rabochee-mesto-florista-stol-xranenie-upakovka/","title":"Рабочее место флориста: как спроектировать стол, хранение и зону упаковки","alt":"Рабочий стол флориста коллекция торгового оборудования БУКЕТ","label":"Статьи · 19 Окт","key":5,"action":"Читать"},{"src":"/shopsart-preview/shared/front/afe5f3f950ad9b5f.webp","path":"/shopsart-preview/muzeynaya-mebel-dlya-smennyx-ekspozicij/","title":"Музейная мебель для сменных экспозиций: что предусмотреть в конструкции","alt":"Мебель для ГЕОЛОГИЧЕСКОГО музея Дизайн 01","label":"Статьи · 14 Окт","key":42,"action":"Читать"},{"src":"/shopsart-preview/shared/front/6946114c9fd54d36.jpg","path":"/shopsart-preview/top-10-konstrukcij-ispolzuemyx-v-osnashhenii-magazinov/","title":"Топ-10 конструкций используемых в оснащении магазинов","alt":"Торговое оборудование 2 магазина сувениров Москвариум ВДНХ ЦВЕТНЫЕ МЕТАЛЛИЧЕСКИЕ СТЕЛЛАЖИ Фото 21","label":"Статьи · 03 Мар","key":43,"action":"Читать"},{"src":"/shopsart-preview/shared/front/d57d0237a52615ea.jpg","path":"/shopsart-preview/torgovoe-oborudovanie-dlya-detskix-butikov-roskoshno-i-eksklyuzivno/","title":"Оборудование для детских бутиков: роскошно и эксклюзивно","alt":"Оборудование для детских бутиков: роскошно и эксклюзивно","label":"Статьи · 09 Ноя","key":44,"action":"Читать"},{"src":"/shopsart-preview/shared/front/cd123d62e7f35305.jpg","path":"/shopsart-preview/resepshn-na-zakaz/","title":"Ресепшн на заказ","alt":"Ресепшны из массива Президент","label":"Статьи · 27 Фев","key":45,"action":"Читать"},{"src":"/shopsart-preview/shared/front/fcc755fe488a102b.jpg","path":"/shopsart-preview/vstraivaemaya-korpusnaya-mebel-dlya-doma-i-kvartiry/","title":"Встраиваемая корпусная мебель для дома и квартиры","alt":"Дизайн интерьера для гардеробных 1 мебель КЛАССИЧЕСКИЙ СТИЛЬ Дизайн 3","label":"Статьи · 15 Дек","key":46,"action":"Читать"},{"src":"/shopsart-preview/shared/front/fbb5ca615be5dd72.jpg","path":"/shopsart-preview/mebel-dlya-ofisov-ot-rabochego-mesta-do-predstavitelstva/","title":"Мебель для офисов: от рабочего места до представительства","alt":"Мебель для офисов: от рабочего места до представительства","label":"Статьи · 30 Мар","key":47,"action":"Читать"},{"src":"/shopsart-preview/shared/front/672575c56cf3842e.jpg","path":"/shopsart-preview/mebel-dlya-ofisa-kriterii-vybora/","title":"Мебель для офиса: критерии выбора","alt":"Мебель для офиса: критерии выбора","label":"Статьи · 09 Фев","key":48,"action":"Читать"},{"src":"/shopsart-preview/shared/front/519a61d72e7d5f8b.jpg","path":"/shopsart-preview/obzor-populyarnyx-stilej-dlya-interera-kafe/","title":"Обзор популярных стилей для интерьера кафе","alt":"dizajn-interera-dlya-kafe-barov-restoranov-0025.jpg","label":"Статьи · 31 Янв","key":49,"action":"Читать"},{"src":"/shopsart-preview/shared/front/e61471c804435847.jpg","path":"/shopsart-preview/obzor-populyarnyx-stilej-dlya-interera-parikmaxerskix-salonov/","title":"Обзор популярных стилей для интерьера парикмахерских салонов","alt":"dizajn-interera-dlya-salonov-krasoty-0015.jpg","label":"Статьи · 31 Янв","key":50,"action":"Читать"},{"src":"/shopsart-preview/shared/front/5361700013cb2c71.jpg","path":"/shopsart-preview/kak-uvelichit-prodazhi-za-schet-pravilnoj-rasstanovki-torgovogo-oborudovaniya/","title":"Как увеличить продажи за счет правильной расстановки торгового оборудования","alt":"План расстановки оборудования детского магазина","label":"Статьи · 07 Окт","key":51,"action":"Читать"}]};
const works=many('.workitem');let viewing=null,angle=0,movePhoto=null,drag=null;
function rotateView(dir){
 if(!viewing)return;
 angle=(angle+dir+viewing.length)%viewing.length;
 const frame=viewing[angle],link=one('#fullproject');
 caption.textContent=frame.title;
 link.href=frame.path;
 link.firstChild.nodeValue=frame.action+' ';
 fullPic.src=frame.src;fullPic.alt=frame.alt;
 seq.textContent=String(angle+1).padStart(2,'0')+' / '+String(viewing.length).padStart(2,'0')+'　'+frame.label;
 document.dispatchEvent(new CustomEvent('ink:angle',{detail:frame.key}));
 movePhoto?.cancel();movePhoto=dir?playMotion(fullPic,[{opacity:.56,transform:'translateX('+(dir*3)+'%) scale(1.045)'},{opacity:1,transform:'none'}],440):null;
}
function enlarge(card){
 const src=card.querySelector('.imgwrap').getBoundingClientRect();
 viewing=frontAlbums[card.dataset.album];
 angle=Number(card.dataset.frameIndex);
 rotateView(0);
 closeDialogs();viewer.showModal();viewer.scrollTop=0;
 const dest=viewer.getBoundingClientRect();
 if(dest.width>0)playMotion(viewer,[{opacity:.53,transform:'translate('+(src.left+src.width/2-dest.left-dest.width/2)+'px,'+(src.top+src.height/2-dest.top-dest.height/2)+'px) scale('+src.width/dest.width+')'},{opacity:1,transform:'none'}],475);
}
works.forEach(card=>{
 card.querySelector('.open-project').onclick=()=>enlarge(card);
 card.querySelector('.imgwrap').onclick=e=>{
  if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();enlarge(card)}
 };
});


one('#before').onclick=()=>rotateView(-1);one('#after').onclick=()=>rotateView(1);
viewer.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();rotateView(e.key==='ArrowLeft'?-1:1)}});
one('.lens').addEventListener('pointerdown',e=>{
 if(e.target.closest('button')||!e.isPrimary)return;drag=[e.clientX,e.clientY];e.currentTarget.setPointerCapture?.(e.pointerId)
});
one('.lens').addEventListener('pointerup',e=>{if(!drag)return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];drag=null;if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.4)rotateView(dx<0?1:-1)});
one('.lens').addEventListener('pointercancel',()=>drag=null);
fullPic.ondragstart=e=>e.preventDefault();
;(()=>{
const projectLinework={"scenes":{"plan":{"w":1440,"h":960,"structure":[[166.08,52.78,178.14,40.73],[1262.27,53.23,1274.33,41.18],[117.13,877.3,129.19,865.24],[117.51,94.26,129.58,82.21],[1310.69,427.52,1322.75,415.47],[1310.8,94.75,1322.86,82.7],[165.66,915.69,177.73,903.64],[619.85,915.88,631.91,903.82],[807.79,915.95,819.85,903.9],[1261.98,916.14,1274.04,904.08],[171.71,871.29,172.09,88.25,1268.28,88.7,1268.17,421.47],[171.71,871.29,185.81,871.3,186.18,102.35,1254.19,102.79,1254.08,421.47,1268.17,421.47],[392.89,98.68,392.86,98.44,392.77,98.21,392.62,98.02,392.42,97.87,392.2,97.77,391.95,97.74,210.61,97.67,210.37,97.7,210.14,97.79,209.95,97.94,209.8,98.14,209.7,98.36,209.67,98.6,209.64,160.93,209.67,161.17,209.77,161.4,209.92,161.59,210.11,161.74,210.34,161.84,210.58,161.87,391.92,161.94,392.17,161.91,392.39,161.82,392.59,161.67,392.74,161.47,392.83,161.25,392.86,161.0,392.89,98.68],[214.35,129.77,388.18,129.84],[215.91,151.38,215.93,108.16],[386.6,151.45,386.62,108.23],[588.64,98.76,588.61,98.52,588.51,98.29,588.37,98.1,588.17,97.95,587.94,97.85,587.7,97.82,406.36,97.75,406.12,97.78,405.89,97.87,405.69,98.02,405.55,98.22,405.45,98.44,405.42,98.69,405.39,161.01,405.42,161.25,405.52,161.48,405.67,161.67,405.86,161.82,406.09,161.92,406.33,161.95,587.67,162.02,587.92,161.99,588.14,161.9,588.34,161.75,588.49,161.55,588.58,161.33,588.61,161.08,588.64,98.76],[410.1,129.85,583.93,129.92],[411.66,151.46,411.68,108.24],[582.35,151.53,582.37,108.31],[1034.95,98.94,1034.92,98.7,1034.82,98.47,1034.67,98.28,1034.48,98.13,1034.25,98.04,1034.01,98.0,852.67,97.93,852.42,97.96,852.2,98.05,852.0,98.2,851.85,98.4,851.76,98.62,851.73,98.87,851.7,161.19,851.73,161.43,851.83,161.66,851.98,161.86,852.17,162.01,852.4,162.1,852.64,162.13,1033.99,162.21,1034.23,162.17,1034.45,162.08,1034.65,161.93,1034.8,161.74,1034.89,161.51,1034.93,161.27,1034.95,98.94],[856.41,130.03,1030.24,130.1],[857.97,151.64,857.99,108.42],[1028.66,151.71,1028.68,108.49],[532.14,379.05,532.0,377.99,531.6,377.01,530.95,376.17,530.11,375.52,529.13,375.11,528.07,374.97,348.29,374.9,347.24,375.04,346.25,375.44,345.41,376.09,344.76,376.93,344.36,377.91,344.22,378.97,344.2,424.07,344.33,425.12,344.74,426.11,345.39,426.95,346.23,427.6,347.21,428.0,348.27,428.14,528.05,428.22,529.1,428.08,530.09,427.67,530.93,427.03,531.58,426.18,531.98,425.2,532.12,424.15,532.14,379.05],[351.25,401.52,525.09,401.59],[352.81,423.13,352.83,379.91],[523.51,423.2,523.53,379.98],[1095.92,379.28,1095.78,378.22,1095.38,377.24,1094.73,376.4,1093.89,375.75,1092.9,375.34,1091.85,375.2,912.07,375.13,911.01,375.27,910.03,375.67,909.19,376.32,908.54,377.16,908.13,378.15,907.99,379.2,907.98,424.3,908.12,425.36,908.52,426.34,909.17,427.18,910.01,427.83,910.99,428.24,912.05,428.37,1091.83,428.45,1092.89,428.31,1093.87,427.9,1094.71,427.26,1095.36,426.41,1095.77,425.43,1095.9,424.38,1095.92,379.28],[915.03,401.75,1088.87,401.82],[916.59,423.37,916.61,380.14],[1087.29,423.44,1087.31,380.21],[532.03,633.53,531.89,632.48,531.49,631.5,530.84,630.65,530.0,630.01,529.02,629.6,527.96,629.46,348.17,629.39,347.12,629.53,346.14,629.93,345.29,630.58,344.65,631.42,344.24,632.4,344.1,633.46,344.08,678.56,344.22,679.62,344.62,680.6,345.27,681.44,346.11,682.09,347.09,682.5,348.15,682.64,527.94,682.71,528.99,682.57,529.97,682.16,530.82,681.52,531.47,680.67,531.87,679.69,532.01,678.64,532.03,633.53],[351.14,656.01,524.97,656.08],[352.69,677.63,352.71,634.4],[523.4,677.7,523.42,634.47],[1095.83,633.76,1095.69,632.71,1095.29,631.73,1094.64,630.89,1093.8,630.24,1092.81,629.83,1091.76,629.69,911.97,629.62,910.92,629.76,909.93,630.16,909.09,630.81,908.44,631.65,908.04,632.63,907.9,633.69,907.88,678.79,908.02,679.85,908.42,680.83,909.07,681.67,909.91,682.32,910.9,682.73,911.95,682.87,1091.74,682.94,1092.79,682.8,1093.78,682.4,1094.62,681.75,1095.27,680.91,1095.67,679.92,1095.81,678.87,1095.83,633.76],[914.94,656.24,1088.77,656.31],[916.49,677.86,916.51,634.63],[1087.2,677.93,1087.22,634.7],[1041.68,101.92,1037.61,101.92,1037.55,266.34,1041.62,266.35,1041.68,101.92],[1151.3,101.97,1147.23,101.96,1147.17,266.39,1151.24,266.39,1151.3,101.97],[1257.79,102.01,1253.72,102.01,1253.66,266.43,1257.73,266.43,1257.79,102.01],[843.51,98.08,843.45,97.64,843.28,97.22,843.0,96.86,842.65,96.59,842.23,96.42,841.78,96.36,598.59,96.26,598.14,96.32,597.72,96.49,597.37,96.76,597.09,97.12,596.92,97.53,596.86,97.98,596.85,125.85,596.91,126.3,597.08,126.72,597.35,127.07,597.71,127.35,598.13,127.52,598.57,127.58,841.77,127.68,842.22,127.62,842.63,127.45,842.99,127.17,843.26,126.82,843.44,126.4,843.49,125.95,843.51,98.08],[842.27,253.74,841.23,245.83,838.18,238.47,833.33,232.14,827.01,227.28,819.65,224.23,811.74,223.19,628.52,223.11,620.62,224.15,613.25,227.2,606.92,232.05,602.07,238.37,599.01,245.73,597.97,253.64,597.97,259.9,599.0,267.8,602.05,275.17,606.9,281.5,613.23,286.35,620.59,289.41,628.49,290.45,811.72,290.52,819.62,289.49,826.99,286.44,833.31,281.59,838.17,275.27,841.22,267.9,842.27,260.0,842.27,253.74],[232.3,264.92,232.26,264.59,232.13,264.29,231.93,264.03,231.67,263.83,231.37,263.71,231.05,263.66,185.0,263.65,184.68,263.69,184.38,263.81,184.12,264.01,183.92,264.27,183.79,264.57,183.75,264.9,183.67,436.22,183.71,436.54,183.84,436.85,184.04,437.11,184.29,437.31,184.6,437.43,184.92,437.47,230.96,437.49,231.29,437.45,231.59,437.32,231.85,437.13,232.05,436.87,232.17,436.56,232.22,436.24,232.3,264.92],[232.21,445.01,232.17,444.69,232.05,444.38,231.85,444.12,231.59,443.92,231.28,443.8,230.96,443.76,184.92,443.74,184.59,443.78,184.29,443.91,184.03,444.1,183.83,444.36,183.71,444.67,183.66,444.99,183.58,616.32,183.62,616.64,183.75,616.95,183.95,617.21,184.21,617.41,184.51,617.53,184.83,617.57,230.88,617.59,231.2,617.55,231.5,617.43,231.76,617.23,231.96,616.97,232.09,616.66,232.13,616.34,232.21,445.01],[232.13,625.11,232.08,624.79,231.96,624.48,231.76,624.22,231.5,624.03,231.2,623.9,230.87,623.86,184.83,623.84,184.51,623.88,184.2,624.01,183.95,624.21,183.75,624.46,183.62,624.77,183.58,625.09,183.5,796.43,183.54,796.75,183.66,797.06,183.86,797.32,184.12,797.52,184.42,797.64,184.75,797.68,230.79,797.7,231.12,797.66,231.42,797.53,231.68,797.34,231.88,797.08,232.0,796.77,232.05,796.45,232.13,625.11],[1224.34,382.38,1223.89,379.02,1222.6,375.88,1220.53,373.19,1217.84,371.12,1214.71,369.82,1211.34,369.38,1163.73,369.36,1160.37,369.8,1157.23,371.1,1154.54,373.16,1152.48,375.85,1151.18,378.99,1150.73,382.35,1150.68,540.37,1151.12,543.73,1152.42,546.87,1154.48,549.56,1157.17,551.63,1160.31,552.93,1163.67,553.37,1211.28,553.39,1214.64,552.95,1217.78,551.65,1220.47,549.59,1222.54,546.9,1223.84,543.76,1224.28,540.4,1224.34,382.38],[414.5,797.78,414.06,792.14,412.74,786.65,410.58,781.42,407.63,776.6,403.96,772.3,399.66,768.63,394.85,765.67,389.63,763.51,384.13,762.19,378.5,761.74,372.86,762.18,367.36,763.5,362.14,765.66,357.32,768.61,353.02,772.28,349.35,776.58,346.39,781.4,344.23,786.62,342.9,792.11,342.46,797.75,342.9,803.38,344.22,808.88,346.38,814.1,349.33,818.92,353.0,823.22,357.29,826.9,362.11,829.85,367.33,832.02,372.83,833.34,378.46,833.79,384.1,833.34,389.59,832.03,394.82,829.87,399.64,826.91,403.94,823.25,407.61,818.95,410.57,814.13,412.73,808.91,414.05,803.41,414.5,797.78],[498.28,807.21,497.92,802.49,496.81,797.89,495.0,793.52,492.53,789.49,489.46,785.89,485.87,782.81,481.84,780.34,477.47,778.53,472.87,777.42,468.15,777.05,463.43,777.42,458.83,778.52,454.46,780.33,450.43,782.8,446.83,785.87,443.75,789.47,441.28,793.5,439.47,797.87,438.36,802.47,437.99,807.18,438.36,811.9,439.46,816.5,441.27,820.87,443.74,824.91,446.81,828.51,450.4,831.58,454.44,834.05,458.81,835.87,463.41,836.97,468.12,837.35,472.84,836.98,477.44,835.87,481.81,834.07,485.85,831.6,489.44,828.52,492.52,824.93,494.99,820.9,496.8,816.53,497.91,811.93,498.28,807.21],[805.36,526.21,803.84,514.66,799.39,503.89,792.3,494.64,783.06,487.55,772.3,483.08,760.74,481.56,638.59,481.51,627.04,483.03,616.27,487.48,607.03,494.57,599.93,503.81,595.46,514.57,593.94,526.12,595.45,537.68,599.91,548.44,607.0,557.69,616.24,564.79,627.0,569.25,638.55,570.78,760.71,570.83,772.26,569.31,783.03,564.86,792.27,557.77,799.37,548.52,803.83,537.76,805.36,526.21],[857.78,642.91,857.39,638.01,856.25,633.23,854.37,628.69,851.8,624.49,848.61,620.76,844.88,617.56,840.69,614.99,836.15,613.11,831.37,611.96,826.47,611.57,821.57,611.96,816.79,613.1,812.25,614.98,808.06,617.55,804.32,620.74,801.12,624.47,798.55,628.66,796.67,633.2,795.52,637.98,795.13,642.88,795.52,647.78,796.66,652.56,798.54,657.1,801.11,661.3,804.3,665.03,808.04,668.23,812.23,670.8,816.77,672.68,821.54,673.83,826.44,674.22,831.34,673.83,836.12,672.69,840.67,670.81,844.86,668.24,848.6,665.05,851.79,661.32,854.36,657.13,856.24,652.59,857.39,647.81,857.78,642.91]],"details":[[694.85,27.9,697.2,25.55,697.19,37.31],[709.77,37.32,709.78,25.56,703.9,33.79,712.13,33.79],[721.6,25.56,723.95,25.57,725.12,26.74,726.3,27.92,726.29,34.97,725.12,36.15,723.94,37.32,721.59,37.32,720.42,36.14,719.24,34.97,719.24,27.91,720.42,26.74,721.6,25.56],[731.82,25.57,734.18,25.57,735.35,26.75,736.53,27.92,736.52,34.98,735.35,36.15,734.17,37.33,731.82,37.33,730.64,36.15,729.47,34.97,729.47,27.92,730.65,26.74,731.82,25.57],[742.05,25.57,744.4,25.57,745.58,26.75,746.75,27.93,746.75,34.98,745.58,36.16,744.4,37.33,742.05,37.33,740.87,36.15,739.7,34.98,739.7,27.92,740.88,26.75,742.05,25.57],[104.23,505.09,101.88,502.74,113.64,502.74],[101.88,493.68,101.89,491.33,103.06,490.16,104.24,488.98,111.29,488.99,112.47,490.16,113.64,491.34,113.64,493.69,112.47,494.87,111.29,496.04,104.23,496.04,103.06,494.86,101.88,493.68],[101.89,478.34,101.89,475.99,103.07,474.81,104.25,473.64,111.3,473.64,112.48,474.82,113.65,475.99,113.65,478.35,112.47,479.52,111.3,480.7,104.24,480.69,103.07,479.52,101.89,478.34],[101.9,468.11,101.9,465.76,103.07,464.58,104.25,463.41,111.31,463.41,112.48,464.59,113.66,465.76,113.65,468.12,112.48,469.29,111.3,470.47,104.25,470.46,103.07,469.29,101.9,468.11],[101.9,457.88,101.9,455.53,103.08,454.36,104.26,453.18,111.31,453.18,112.49,454.36,113.66,455.54,113.66,457.89,112.48,459.06,111.31,460.24,104.25,460.23,103.08,459.06,101.9,457.88],[1338.23,270.6,1326.47,270.6,1334.7,276.48,1334.71,268.25],[1328.83,261.13,1327.65,259.96,1326.48,258.78,1326.48,256.43,1327.66,255.26,1328.83,254.08,1330.01,254.08,1333.53,255.26,1337.06,261.14,1338.24,261.14,1338.24,254.08],[1326.48,243.85,1326.48,249.73,1332.36,250.91,1331.18,248.56,1331.19,247.38,1331.19,245.03,1332.36,243.85,1335.89,243.85,1337.06,245.03,1338.24,246.21,1338.24,248.56,1337.06,249.73,1335.89,250.91],[1326.49,238.32,1326.49,235.97,1327.66,234.8,1328.84,233.62,1335.89,233.63,1337.07,234.8,1338.24,235.98,1338.24,238.33,1337.07,239.5,1335.89,240.68,1328.84,240.68,1327.66,239.5,1326.49,238.32],[384.33,919.41,378.45,919.41,377.27,925.29,379.62,924.11,380.8,924.12,383.15,924.12,384.32,925.29,384.32,928.82,383.15,930.0,381.97,931.17,379.62,931.17,378.44,929.99,377.27,928.82],[394.97,919.42,397.32,919.42,398.49,920.59,399.67,922.95,398.49,924.12,397.32,925.3,394.96,925.3,393.79,924.12,392.61,922.94,393.79,920.59,394.97,919.42],[394.96,925.3,397.32,925.3,398.49,926.47,399.67,928.83,398.49,930.0,397.31,931.18,394.96,931.18,393.79,930.0,392.61,928.82,393.79,926.47,394.96,925.3],[405.2,919.42,407.55,919.42,408.72,920.6,409.9,921.78,409.9,928.83,408.72,930.01,407.54,931.18,405.19,931.18,404.02,930.0,402.84,928.83,402.84,921.77,404.02,920.6,405.2,919.42],[415.43,919.43,417.78,919.43,418.95,920.6,420.13,921.78,420.13,928.83,418.95,930.01,417.77,931.19,415.42,931.18,414.25,930.01,413.07,928.83,413.07,921.78,414.25,920.6,415.43,919.43],[698.42,921.89,699.59,920.72,700.77,919.54,703.12,919.54,704.3,920.72,705.47,921.9,705.47,923.07,704.29,926.6,698.41,930.12,698.41,931.3,705.47,931.3],[719.64,931.31,719.64,919.55,713.76,927.78,721.99,927.78],[726.34,919.55,728.7,919.55,729.87,920.73,731.05,921.91,731.04,928.96,729.87,930.14,728.69,931.31,726.34,931.31,725.16,930.14,723.99,928.96,723.99,921.9,725.17,920.73,726.34,919.55],[736.57,919.56,738.93,919.56,740.1,920.73,741.28,921.91,741.27,928.97,740.1,930.14,738.92,931.32,736.57,931.32,735.39,930.14,734.22,928.96,734.22,921.91,735.4,920.73,736.57,919.56],[1026.62,919.68,1020.74,919.67,1019.56,925.55,1021.91,924.38,1023.09,924.38,1025.44,924.38,1026.62,925.56,1026.62,929.08,1025.44,930.26,1024.26,931.43,1021.91,931.43,1020.74,930.26,1019.56,929.08],[1037.26,919.68,1039.61,919.68,1040.79,920.86,1041.96,923.21,1040.79,924.39,1039.61,925.56,1037.26,925.56,1036.08,924.38,1034.91,923.21,1036.08,920.86,1037.26,919.68],[1037.26,925.56,1039.61,925.56,1040.79,926.74,1041.96,929.09,1040.78,930.26,1039.61,931.44,1037.26,931.44,1036.08,930.26,1034.91,929.09,1036.08,926.74,1037.26,925.56],[1047.49,919.68,1049.84,919.69,1051.02,920.86,1052.19,922.04,1052.19,929.09,1051.01,930.27,1049.84,931.44,1047.49,931.44,1046.31,930.27,1045.14,929.09,1045.14,922.04,1046.31,920.86,1047.49,919.68],[1057.72,919.69,1060.07,919.69,1061.25,920.87,1062.42,922.04,1062.42,929.1,1061.24,930.27,1060.07,931.45,1057.72,931.45,1056.54,930.27,1055.37,929.1,1055.37,922.04,1056.54,920.86,1057.72,919.69],[1126.56,108.42,1059.22,108.39,1059.22,112.69,1126.55,112.72,1126.56,108.42],[1135.39,142.67,1135.2,140.19,1134.61,137.76,1133.66,135.46,1132.36,133.33,1130.74,131.43,1128.84,129.81,1126.72,128.51,1124.41,127.55,1121.99,126.97,1119.5,126.77,1117.01,126.97,1114.59,127.55,1112.28,128.5,1110.16,129.8,1108.26,131.42,1106.64,133.32,1105.34,135.45,1104.38,137.75,1103.8,140.17,1103.6,142.66,1103.8,145.15,1104.38,147.57,1105.33,149.88,1106.63,152.0,1108.25,153.9,1110.15,155.52,1112.27,156.83,1114.58,157.78,1117.0,158.36,1119.49,158.56,1121.98,158.37,1124.4,157.78,1126.71,156.83,1128.83,155.53,1130.73,153.91,1132.35,152.01,1133.66,149.89,1134.61,147.58,1135.19,145.16,1135.39,142.67],[1041.94,262.43,1043.09,259.44,1044.25,258.2,1045.41,259.44,1046.56,262.43,1047.72,265.42,1048.87,266.66,1050.03,265.42,1051.19,262.43,1052.35,259.44,1053.5,258.21,1054.66,259.45,1055.82,262.44,1056.97,265.43,1058.13,266.67,1059.28,265.43,1060.44,262.44,1061.6,259.45,1062.76,258.21,1063.91,259.45,1065.07,262.44,1066.23,265.43,1067.38,266.67,1068.54,265.43,1069.7,262.44,1070.85,259.45,1072.01,258.21,1073.17,259.45,1074.32,262.44,1075.48,265.43,1076.64,266.67,1077.79,265.43,1078.95,262.45,1080.11,259.46,1081.27,258.22,1082.42,259.46,1083.58,262.45,1084.73,265.44,1085.89,266.68,1087.05,265.44,1088.2,262.45,1089.36,259.46,1090.52,258.22,1091.68,259.46,1092.83,262.45,1093.99,265.44,1095.14,266.68,1096.3,265.44,1097.46,262.45,1098.62,259.46,1099.77,258.23,1100.93,259.46,1102.08,262.46,1103.24,265.45,1104.4,266.68,1105.55,265.45,1106.71,262.46,1107.87,259.47,1109.03,258.23,1110.18,259.47,1111.34,262.46,1112.49,265.45,1113.65,266.69,1114.81,265.45,1115.97,262.46,1117.12,259.47,1118.28,258.23,1119.44,259.47,1120.59,262.46,1121.75,265.45,1122.9,266.69,1124.06,265.45,1125.22,262.46,1126.38,259.48,1127.53,258.24,1128.69,259.48,1129.85,262.47,1131.0,265.46,1132.16,266.7,1133.32,265.46,1134.47,262.47,1135.63,259.48,1136.79,258.24,1137.94,259.48,1139.1,262.47,1140.26,265.46,1141.41,266.7,1142.57,265.46,1143.73,262.47],[1236.17,108.46,1168.84,108.43,1168.84,112.74,1236.17,112.77,1236.17,108.46],[1245.01,142.72,1244.82,140.23,1244.23,137.81,1243.28,135.5,1241.98,133.37,1240.36,131.48,1238.46,129.86,1236.34,128.55,1234.03,127.6,1231.61,127.01,1229.12,126.82,1226.63,127.01,1224.21,127.59,1221.9,128.55,1219.78,129.85,1217.88,131.47,1216.26,133.36,1214.96,135.49,1214.0,137.79,1213.42,140.22,1213.22,142.71,1213.42,145.19,1214.0,147.62,1214.95,149.92,1216.25,152.05,1217.87,153.95,1219.77,155.57,1221.89,156.87,1224.2,157.83,1226.62,158.41,1229.11,158.61,1231.6,158.41,1234.02,157.83,1236.33,156.88,1238.45,155.57,1240.35,153.96,1241.97,152.06,1243.28,149.93,1244.23,147.63,1244.81,145.2,1245.01,142.72],[1151.56,262.48,1152.71,259.49,1153.87,258.25,1155.03,259.49,1156.18,262.48,1157.34,265.47,1158.5,266.71,1159.65,265.47,1160.81,262.48,1161.97,259.49,1163.13,258.25,1164.28,259.49,1165.44,262.48,1166.59,265.47,1167.75,266.71,1168.91,265.47,1170.06,262.48,1171.22,259.49,1172.38,258.26,1173.54,259.49,1174.69,262.48,1175.85,265.47,1177.0,266.71,1178.16,265.48,1179.32,262.49,1180.48,259.5,1181.63,258.26,1182.79,259.5,1183.95,262.49,1185.1,265.48,1186.26,266.72,1187.41,265.48,1188.57,262.49,1189.73,259.5,1190.89,258.26,1192.04,259.5,1193.2,262.49,1194.35,265.48,1195.51,266.72,1196.67,265.48,1197.83,262.49,1198.98,259.5,1200.14,258.27,1201.3,259.51,1202.45,262.5,1203.61,265.49,1204.76,266.73,1205.92,265.49,1207.08,262.5,1208.24,259.51,1209.39,258.27,1210.55,259.51,1211.71,262.5,1212.86,265.49,1214.02,266.73,1215.18,265.49,1216.33,262.5,1217.49,259.51,1218.65,258.27,1219.8,259.51,1220.96,262.5,1222.12,265.49,1223.27,266.73,1224.43,265.49,1225.59,262.51,1226.74,259.52,1227.9,258.28,1229.06,259.52,1230.21,262.51,1231.37,265.5,1232.53,266.74,1233.68,265.5,1234.84,262.51,1236.0,259.52,1237.16,258.28,1238.31,259.52,1239.47,262.51,1240.62,265.5,1241.78,266.74,1242.94,265.5,1244.09,262.51,1245.25,259.52,1246.41,258.29,1247.57,259.52,1248.72,262.52,1249.88,265.51,1251.03,266.74,1252.19,265.51,1253.35,262.52],[702.9,250.16,702.82,249.59,702.6,249.06,702.25,248.6,701.8,248.26,701.27,248.04,700.7,247.96,662.81,247.95,662.24,248.02,661.71,248.24,661.26,248.59,660.91,249.04,660.69,249.57,660.61,250.14,660.61,254.05,660.69,254.62,660.9,255.15,661.25,255.6,661.71,255.95,662.24,256.17,662.8,256.25,700.7,256.26,701.27,256.19,701.8,255.97,702.25,255.62,702.6,255.17,702.82,254.64,702.89,254.07,702.9,250.16],[697.42,235.63,697.37,235.24,697.22,234.88,696.99,234.58,696.68,234.34,696.32,234.19,695.93,234.14,667.59,234.13,667.2,234.18,666.84,234.33,666.54,234.56,666.3,234.87,666.15,235.23,666.1,235.62,666.1,241.96,666.15,242.34,666.3,242.7,666.53,243.01,666.84,243.25,667.2,243.4,667.58,243.45,695.93,243.46,696.31,243.41,696.67,243.26,696.98,243.02,697.22,242.71,697.37,242.36,697.42,241.97,697.42,235.63],[755.75,249.2,755.68,248.69,755.49,248.22,755.18,247.81,754.77,247.5,754.3,247.31,753.79,247.24,736.57,247.23,736.06,247.3,735.59,247.49,735.18,247.81,734.87,248.21,734.67,248.68,734.61,249.19,734.6,270.72,734.67,271.23,734.86,271.7,735.17,272.11,735.58,272.42,736.05,272.61,736.56,272.68,753.78,272.69,754.29,272.62,754.76,272.43,755.17,272.11,755.48,271.71,755.67,271.24,755.74,270.73,755.75,249.2],[218.14,394.97,217.97,393.63,217.45,392.38,216.63,391.31,215.56,390.49,214.31,389.98,212.98,389.8,202.95,389.79,201.62,389.97,200.37,390.49,199.3,391.31,198.48,392.38,197.96,393.62,197.78,394.96,197.77,422.05,197.95,423.39,198.46,424.64,199.28,425.71,200.35,426.53,201.6,427.05,202.94,427.22,212.96,427.23,214.3,427.05,215.54,426.54,216.61,425.72,217.44,424.65,217.95,423.4,218.13,422.06,218.14,394.97],[212.5,408.51,212.23,403.83,211.44,399.7,210.23,396.64,208.75,395.02,207.17,395.02,205.69,396.64,204.48,399.7,203.69,403.82,203.41,408.51,203.69,413.2,204.47,417.32,205.68,420.38,207.16,422.01,208.74,422.01,210.22,420.38,211.43,417.32,212.22,413.2,212.5,408.51],[193.88,360.58,196.24,355.57,206.34,354.56,216.99,353.55,222.08,355.35,224.42,358.87,222.46,363.65,217.37,365.29,199.75,365.91,193.88,363.79,193.88,360.58],[193.89,340.54,196.24,345.55,206.34,346.57,216.99,347.6,222.08,345.8,224.43,342.27,222.48,337.5,217.39,335.85,199.77,335.22,193.9,337.33,193.89,340.54],[218.2,279.08,218.02,277.75,217.51,276.5,216.69,275.43,215.62,274.61,214.37,274.09,213.03,273.91,203.01,273.91,201.67,274.09,200.42,274.6,199.35,275.42,198.53,276.49,198.02,277.74,197.84,279.08,197.83,306.17,198.0,307.5,198.52,308.75,199.34,309.82,200.41,310.64,201.65,311.16,202.99,311.34,213.01,311.34,214.35,311.17,215.6,310.65,216.67,309.83,217.49,308.76,218.01,307.51,218.18,306.18,218.2,279.08],[212.55,292.63,212.28,287.94,211.49,283.82,210.29,280.76,208.81,279.13,207.23,279.13,205.75,280.76,204.54,283.82,203.75,287.94,203.47,292.62,203.74,297.31,204.53,301.43,205.74,304.49,207.22,306.12,208.79,306.12,210.28,304.49,211.49,301.43,212.28,297.31,212.55,292.63],[193.77,598.63,196.12,593.62,206.22,592.6,216.87,591.59,221.96,593.39,224.31,596.92,222.35,601.69,217.26,603.34,199.64,603.95,193.77,601.84,193.77,598.63],[193.78,578.58,196.13,583.59,206.23,584.62,216.88,585.64,221.97,583.84,224.32,580.32,222.36,575.54,217.27,573.89,199.66,573.26,193.78,575.37,193.78,578.58],[218.08,517.12,217.91,515.78,217.39,514.54,216.57,513.47,215.5,512.64,214.26,512.13,212.92,511.95,202.9,511.95,201.56,512.12,200.31,512.64,199.24,513.46,198.42,514.53,197.9,515.78,197.72,517.11,197.71,544.21,197.89,545.54,198.4,546.79,199.22,547.86,200.29,548.68,201.54,549.2,202.88,549.38,212.9,549.38,214.24,549.21,215.48,548.69,216.56,547.87,217.38,546.8,217.89,545.55,218.07,544.22,218.08,517.12],[212.44,530.67,212.17,525.98,211.38,521.86,210.17,518.8,208.69,517.17,207.12,517.17,205.63,518.8,204.42,521.85,203.63,525.98,203.36,530.66,203.63,535.35,204.41,539.47,205.62,542.53,207.1,544.16,208.68,544.16,210.16,542.53,211.37,539.47,212.16,535.35,212.44,530.67],[193.83,482.74,196.18,477.73,206.28,476.71,216.93,475.7,222.02,477.5,224.37,481.03,222.41,485.8,217.31,487.44,199.7,488.06,193.82,485.95,193.83,482.74],[193.84,462.69,196.18,467.7,206.28,468.73,216.93,469.75,222.02,467.95,224.37,464.43,222.42,459.65,217.33,458.0,199.71,457.37,193.84,459.48,193.84,462.69],[217.97,755.17,217.79,753.84,217.28,752.59,216.46,751.52,215.39,750.7,214.14,750.18,212.8,750.0,202.78,750.0,201.44,750.18,200.2,750.69,199.13,751.51,198.3,752.58,197.79,753.83,197.61,755.17,197.6,782.26,197.77,783.6,198.29,784.85,199.11,785.92,200.18,786.74,201.43,787.26,202.76,787.43,212.79,787.44,214.12,787.26,215.37,786.74,216.44,785.92,217.26,784.85,217.78,783.61,217.96,782.27,217.97,755.17],[212.33,768.72,212.05,764.03,211.27,759.91,210.06,756.85,208.58,755.22,207.0,755.22,205.52,756.85,204.31,759.91,203.52,764.03,203.24,768.72,203.51,773.4,204.3,777.53,205.51,780.59,206.99,782.21,208.57,782.21,210.05,780.59,211.26,777.53,212.05,773.41,212.33,768.72],[193.71,720.79,196.06,715.78,206.17,714.76,216.82,713.75,221.9,715.55,224.25,719.08,222.29,723.85,217.2,725.5,199.58,726.11,193.71,724.0,193.71,720.79],[193.72,700.74,196.07,705.75,206.17,706.77,216.82,707.8,221.91,706.0,224.26,702.48,222.3,697.7,217.22,696.05,199.6,695.42,193.72,697.53,193.72,700.74],[218.03,639.28,217.85,637.94,217.33,636.69,216.51,635.62,215.44,634.8,214.2,634.28,212.86,634.11,202.84,634.1,201.5,634.28,200.25,634.8,199.18,635.62,198.36,636.69,197.84,637.93,197.67,639.27,197.65,666.36,197.83,667.7,198.34,668.95,199.16,670.02,200.23,670.84,201.48,671.36,202.82,671.53,212.84,671.54,214.18,671.36,215.43,670.85,216.5,670.03,217.32,668.96,217.84,667.71,218.01,666.37,218.03,639.28],[212.38,652.82,212.11,648.14,211.32,644.01,210.12,640.95,208.63,639.33,207.06,639.33,205.57,640.95,204.36,644.01,203.57,648.13,203.3,652.82,203.57,657.51,204.36,661.63,205.56,664.69,207.04,666.32,208.62,666.32,210.1,664.69,211.31,661.63,212.1,657.51,212.38,652.82],[1221.75,381.68,1221.51,379.81,1220.79,378.07,1219.64,376.58,1218.15,375.44,1216.42,374.72,1214.55,374.47,1213.61,374.47,1211.75,374.71,1210.01,375.43,1208.52,376.58,1207.37,378.07,1206.65,379.81,1206.41,381.67,1206.35,541.1,1206.6,542.96,1207.31,544.7,1208.46,546.19,1209.95,547.34,1211.69,548.06,1213.55,548.3,1214.49,548.3,1216.36,548.06,1218.09,547.34,1219.59,546.2,1220.73,544.7,1221.45,542.97,1221.7,541.1,1221.75,381.68],[1204.96,498.89,1204.67,496.68,1203.81,494.62,1202.46,492.85,1200.69,491.5,1198.63,490.64,1196.42,490.35,1163.54,490.34,1161.33,490.63,1159.27,491.48,1157.5,492.83,1156.14,494.6,1155.29,496.66,1155.0,498.87,1154.98,538.18,1155.27,540.39,1156.13,542.45,1157.48,544.21,1159.25,545.57,1161.31,546.42,1163.52,546.72,1196.4,546.73,1198.61,546.44,1200.67,545.59,1202.44,544.23,1203.8,542.47,1204.65,540.41,1204.94,538.2,1204.96,498.89],[1204.98,441.73,1204.68,439.52,1203.83,437.46,1202.48,435.69,1200.71,434.33,1198.65,433.48,1196.44,433.19,1163.56,433.18,1161.35,433.47,1159.29,434.32,1157.52,435.67,1156.16,437.44,1155.31,439.5,1155.02,441.71,1155.0,481.02,1155.29,483.22,1156.15,485.28,1157.5,487.05,1159.27,488.41,1161.33,489.26,1163.54,489.55,1196.42,489.57,1198.63,489.28,1200.69,488.43,1202.46,487.07,1203.82,485.3,1204.67,483.25,1204.96,481.04,1204.98,441.73],[1204.99,384.57,1204.7,382.36,1203.85,380.3,1202.5,378.53,1200.73,377.17,1198.67,376.32,1196.46,376.03,1163.58,376.02,1161.37,376.31,1159.31,377.16,1157.54,378.51,1156.18,380.28,1155.33,382.34,1155.04,384.55,1155.02,423.85,1155.31,426.06,1156.17,428.12,1157.52,429.89,1159.29,431.25,1161.35,432.1,1163.56,432.39,1196.44,432.41,1198.65,432.12,1200.71,431.26,1202.48,429.91,1203.84,428.14,1204.69,426.08,1204.98,423.87,1204.99,384.57],[892.26,560.7,892.0,551.04,891.19,541.41,889.84,531.84,887.96,522.36,885.55,513.01,882.62,503.8,879.18,494.77,875.23,485.95,870.8,477.36,865.9,469.04,860.53,461.0,854.72,453.28,848.49,445.89,841.86,438.87,834.84,432.23,827.46,425.99,819.74,420.18,811.71,414.8,803.38,409.89,794.8,405.45,785.98,401.5,776.96,398.05,767.75,395.11,758.4,392.7,748.92,390.81,739.35,389.45,729.72,388.64,720.07,388.36,710.41,388.63,700.78,389.44,691.21,390.78,681.73,392.67,672.37,395.08,663.17,398.01,654.14,401.45,645.31,405.39,636.73,409.82,628.4,414.73,620.37,420.09,612.64,425.9,605.26,432.13,598.23,438.77,591.59,445.79,585.35,453.17,579.54,460.88,574.17,468.92,569.26,477.24,564.82,485.82,560.87,494.64,557.42,503.67,554.48,512.87,552.06,522.23,550.17,531.7,548.82,541.27,548.0,550.9,547.72,560.56,547.99,570.22,548.8,579.85,550.15,589.42,552.03,598.9,554.44,608.25,557.37,617.46,560.81,626.49,564.75,635.31,569.18,643.9,574.09,652.23,579.46,660.26,585.26,667.99,591.49,675.37,598.13,682.4,605.15,689.04,612.53,695.28,620.25,701.09,628.28,706.46,636.6,711.37,645.18,715.81,654.0,719.76,663.03,723.21,672.24,726.15,681.59,728.57,691.07,730.46,700.64,731.81,710.26,732.63,719.92,732.91,729.58,732.64,739.21,731.83,748.78,730.48,758.26,728.6,767.62,726.19,776.83,723.26,785.86,719.82,794.68,715.88,803.26,711.44,811.59,706.54,819.63,701.17,827.35,695.36,834.74,689.13,841.76,682.5,848.4,675.48,854.64,668.1,860.45,660.38,865.82,652.34,870.74,644.02,875.18,635.44,879.13,626.62,882.58,617.59,885.51,608.39,887.93,599.03,889.82,589.56,891.17,579.99,891.99,570.36,892.26,560.7],[801.84,526.21,800.44,515.57,796.34,505.65,789.81,497.14,781.3,490.6,771.38,486.49,760.74,485.08,638.59,485.03,627.95,486.43,618.03,490.53,609.52,497.06,602.98,505.57,598.87,515.49,597.46,526.13,598.86,536.77,602.96,546.68,609.49,555.2,618.0,561.74,627.92,565.85,638.56,567.25,760.71,567.3,771.35,565.91,781.27,561.8,789.78,555.27,796.32,546.76,800.43,536.85,801.84,526.21],[647.58,519.41,647.45,518.42,647.07,517.49,646.46,516.7,645.66,516.09,644.74,515.7,643.74,515.57,623.23,515.56,622.24,515.7,621.31,516.08,620.52,516.69,619.91,517.48,619.52,518.41,619.39,519.4,619.38,536.0,619.51,536.99,619.9,537.92,620.51,538.71,621.3,539.32,622.23,539.71,623.22,539.84,643.73,539.85,644.73,539.72,645.65,539.33,646.45,538.72,647.06,537.93,647.44,537.01,647.57,536.01,647.58,519.41],[626.44,517.76,629.18,522.14,637.79,522.15,640.53,517.76],[682.59,504.08,682.46,503.09,682.08,502.16,681.47,501.36,680.67,500.75,679.75,500.37,678.75,500.24,658.24,500.23,657.24,500.36,656.32,500.74,655.52,501.35,654.91,502.15,654.53,503.07,654.4,504.07,654.39,520.67,654.52,521.66,654.91,522.59,655.51,523.38,656.31,523.99,657.23,524.37,658.23,524.51,678.74,524.51,679.74,524.38,680.66,524.0,681.46,523.39,682.07,522.6,682.45,521.67,682.58,520.68,682.59,504.08],[661.45,502.43,664.19,506.81,672.8,506.82,675.54,502.43],[684.3,534.77,684.17,533.78,683.79,532.86,683.18,532.06,682.38,531.45,681.46,531.07,680.46,530.94,659.95,530.93,658.95,531.06,658.03,531.44,657.23,532.05,656.62,532.84,656.24,533.77,656.11,534.76,656.1,551.36,656.23,552.36,656.62,553.28,657.22,554.08,658.02,554.69,658.94,555.07,659.94,555.2,680.45,555.21,681.45,555.08,682.37,554.7,683.17,554.09,683.78,553.29,684.16,552.37,684.29,551.38,684.3,534.77],[663.16,533.12,665.9,537.51,674.51,537.51,677.25,533.13],[719.23,523.36,719.1,522.36,718.71,521.44,718.1,520.64,717.31,520.03,716.38,519.65,715.39,519.52,694.88,519.51,693.88,519.64,692.96,520.02,692.16,520.63,691.55,521.43,691.17,522.35,691.04,523.34,691.03,539.95,691.16,540.94,691.54,541.86,692.15,542.66,692.95,543.27,693.87,543.65,694.87,543.78,715.38,543.79,716.37,543.66,717.3,543.28,718.1,542.67,718.71,541.88,719.09,540.95,719.22,539.96,719.23,523.36],[698.09,521.7,700.82,526.09,709.44,526.09,712.18,521.71],[770.91,522.28,770.74,520.08,770.22,517.93,769.37,515.88,768.22,514.0,766.78,512.31,765.1,510.88,763.22,509.72,761.17,508.87,759.02,508.36,756.82,508.18,754.61,508.35,752.46,508.87,750.42,509.71,748.53,510.87,746.85,512.3,745.41,513.99,744.26,515.87,743.41,517.91,742.89,520.06,742.72,522.27,742.89,524.47,743.41,526.63,744.25,528.67,745.41,530.56,746.84,532.24,748.52,533.67,750.41,534.83,752.45,535.68,754.6,536.2,756.81,536.37,759.01,536.2,761.16,535.68,763.21,534.84,765.09,533.68,766.78,532.25,768.21,530.56,769.37,528.68,770.22,526.64,770.73,524.49,770.91,522.28],[854.72,642.91,854.38,638.48,853.34,634.17,851.65,630.07,849.33,626.29,846.45,622.91,843.08,620.03,839.3,617.71,835.2,616.01,830.89,614.98,826.47,614.63,822.05,614.97,817.73,616.01,813.63,617.7,809.85,620.02,806.48,622.9,803.59,626.27,801.27,630.05,799.57,634.15,798.54,638.46,798.19,642.88,798.53,647.31,799.57,651.62,801.26,655.72,803.58,659.5,806.46,662.88,809.83,665.76,813.61,668.08,817.71,669.78,822.02,670.81,826.44,671.16,830.87,670.82,835.18,669.78,839.28,668.09,843.06,665.77,846.44,662.89,849.32,659.52,851.64,655.74,853.34,651.64,854.37,647.33,854.72,642.91],[840.94,639.14,840.83,638.29,840.5,637.5,839.98,636.82,839.3,636.29,838.51,635.96,837.66,635.85,815.26,635.84,814.41,635.95,813.62,636.28,812.94,636.8,812.41,637.49,812.08,638.28,811.97,639.13,811.97,646.65,812.08,647.5,812.41,648.29,812.93,648.97,813.61,649.5,814.4,649.83,815.26,649.94,837.65,649.95,838.5,649.84,839.3,649.51,839.98,648.98,840.5,648.3,840.83,647.51,840.94,646.66,840.94,639.14],[834.99,642.9,834.89,642.37,834.57,641.86,834.06,641.37,833.36,640.92,832.49,640.52,831.47,640.17,830.33,639.9,829.09,639.69,827.79,639.57,826.46,639.53,825.12,639.57,823.82,639.69,822.58,639.89,821.44,640.17,820.42,640.51,819.55,640.91,818.85,641.36,818.34,641.85,818.03,642.36,817.92,642.89,818.03,643.42,818.34,643.93,818.85,644.42,819.55,644.87,820.42,645.27,821.44,645.62,822.58,645.89,823.82,646.1,825.12,646.22,826.45,646.26,827.79,646.22,829.09,646.1,830.33,645.9,831.47,645.62,832.49,645.28,833.36,644.88,834.06,644.43,834.57,643.94,834.89,643.43,834.99,642.9],[328.46,242.8,328.19,239.27,327.36,235.83,326.01,232.56,324.16,229.54,321.87,226.85,319.18,224.55,316.16,222.7,312.89,221.35,309.45,220.52,305.92,220.24,302.39,220.52,298.95,221.34,295.68,222.69,292.67,224.54,289.97,226.84,287.67,229.53,285.82,232.54,284.47,235.81,283.64,239.25,283.36,242.78,283.64,246.31,284.46,249.75,285.81,253.02,287.66,256.04,289.96,258.73,292.65,261.03,295.66,262.88,298.93,264.23,302.37,265.06,305.9,265.34,309.43,265.06,312.87,264.24,316.14,262.89,319.16,261.04,321.85,258.74,324.15,256.05,326.0,253.03,327.36,249.77,328.18,246.33,328.46,242.8],[1200.55,788.7,1200.27,785.17,1199.45,781.73,1198.09,778.46,1196.25,775.44,1193.95,772.75,1191.26,770.45,1188.24,768.6,1184.97,767.25,1181.53,766.42,1178.0,766.14,1174.48,766.42,1171.03,767.24,1167.76,768.59,1164.75,770.44,1162.06,772.74,1159.76,775.43,1157.91,778.45,1156.55,781.71,1155.72,785.16,1155.44,788.68,1155.72,792.21,1156.55,795.65,1157.9,798.92,1159.75,801.94,1162.04,804.63,1164.73,806.93,1167.75,808.78,1171.02,810.14,1174.46,810.97,1177.99,811.25,1181.52,810.97,1184.96,810.15,1188.23,808.79,1191.25,806.94,1193.94,804.65,1196.24,801.96,1198.09,798.94,1199.44,795.67,1200.27,792.23,1200.55,788.7]],"hatch":[[159.58,46.75,1280.83,47.21],[172.09,83.95,172.12,36.19],[1268.29,84.4,1268.3,36.64],[123.16,883.8,123.55,75.71],[167.41,871.29,112.59,871.27],[167.79,88.25,112.98,88.23],[1316.72,434.02,1316.83,76.2],[1272.48,421.48,1327.29,421.5],[1272.59,88.71,1327.4,88.73],[159.17,909.66,1280.54,910.12],[171.71,875.6,171.69,920.24],[625.9,875.78,625.88,920.42],[813.83,875.86,813.82,920.5],[1268.02,876.05,1268.01,920.68],[183.05,102.35,197.15,88.26],[207.48,102.36,221.58,88.27],[231.91,102.37,246.01,88.28],[256.34,102.38,270.44,88.29],[280.76,102.39,294.87,88.3],[305.19,102.4,319.29,88.31],[329.62,102.41,343.72,88.32],[354.05,102.42,368.15,88.33],[378.48,102.43,392.58,88.34],[402.91,102.44,417.01,88.35],[427.34,102.45,441.44,88.36],[451.77,102.46,465.87,88.37],[476.2,102.47,490.3,88.38],[500.63,102.48,514.73,88.39],[525.06,102.49,539.16,88.4],[549.49,102.5,563.59,88.41],[573.92,102.51,588.02,88.42],[598.35,102.52,612.45,88.43],[622.78,102.53,636.88,88.44],[647.21,102.54,661.31,88.45],[671.64,102.55,685.74,88.46],[696.07,102.56,710.17,88.47],[720.5,102.57,734.59,88.48],[744.92,102.58,759.02,88.49],[769.35,102.59,783.45,88.5],[793.78,102.6,807.88,88.51],[818.21,102.61,832.31,88.52],[842.64,102.62,856.74,88.53],[867.07,102.63,881.17,88.54],[891.5,102.64,905.6,88.55],[915.93,102.65,930.03,88.56],[940.36,102.66,954.46,88.57],[964.79,102.67,978.89,88.58],[989.22,102.68,1003.32,88.59],[1013.65,102.69,1027.75,88.6],[1038.08,102.7,1052.18,88.61],[1062.51,102.71,1076.61,88.62],[1086.94,102.72,1101.04,88.63],[1111.37,102.73,1125.47,88.64],[1135.8,102.74,1149.9,88.65],[1160.23,102.75,1174.32,88.66],[1184.66,102.76,1198.75,88.67],[1209.08,102.77,1223.18,88.68],[1233.51,102.78,1247.61,88.69],[171.71,867.37,185.82,853.28],[171.73,842.94,185.83,828.85],[171.74,818.51,185.84,804.42],[171.75,794.08,185.85,779.99],[171.76,769.64,185.86,755.55],[171.77,745.21,185.88,731.12],[171.79,720.78,185.89,706.69],[171.8,696.35,185.9,682.26],[171.81,671.91,185.91,657.82],[171.82,647.48,185.92,633.39],[171.83,623.05,185.93,608.96],[171.84,598.62,185.95,584.53],[171.86,574.19,185.96,560.1],[171.87,549.76,185.97,535.67],[171.88,525.32,185.98,511.24],[171.89,500.89,185.99,486.8],[171.9,476.46,186.01,462.37],[171.92,452.03,186.02,437.94],[171.93,427.6,186.03,413.51],[171.94,403.17,186.04,389.08],[171.95,378.74,186.05,364.65],[171.96,354.31,186.06,340.22],[171.97,329.88,186.08,315.79],[171.99,305.45,186.09,291.36],[172.0,281.02,186.1,266.93],[172.01,256.59,186.11,242.51],[172.02,232.16,186.12,218.08],[172.03,207.74,186.13,193.65],[172.05,183.31,186.15,169.22],[172.06,158.88,186.16,144.79],[172.07,134.45,186.17,120.36],[1254.08,416.77,1268.18,402.68],[1254.09,392.34,1268.19,378.25],[1254.1,367.91,1268.2,353.82],[1254.1,343.48,1268.2,329.39],[1254.11,319.05,1268.21,304.96],[1254.12,294.62,1268.22,280.53],[1254.13,270.19,1268.23,256.1],[1254.14,245.76,1268.24,231.67],[1254.15,221.33,1268.24,207.24],[1254.15,196.9,1268.25,182.82],[1254.16,172.47,1268.26,158.39],[1254.17,148.05,1268.27,133.96],[1254.18,123.62,1268.28,109.53],[625.9,871.48,597.71,871.46],[580.48,871.46,552.29,871.45],[535.06,871.44,506.87,871.43],[489.64,871.42,461.45,871.41],[444.22,871.4,416.03,871.39],[398.81,871.38,370.61,871.37],[353.39,871.36,325.2,871.35],[307.97,871.35,279.78,871.33],[262.55,871.33,234.36,871.32],[217.13,871.31,188.94,871.3],[813.84,871.55,842.03,871.56],[859.26,871.57,887.45,871.58],[904.67,871.59,932.86,871.6],[950.09,871.61,978.28,871.62],[995.51,871.63,1023.7,871.64],[1040.93,871.65,1069.12,871.66],[1086.35,871.66,1114.54,871.68],[1131.77,871.68,1159.96,871.7],[1177.18,871.7,1205.38,871.71],[1222.6,871.72,1250.79,871.73],[1268.17,422.26,1268.16,449.27],[1268.16,467.28,1268.15,494.3],[1268.14,512.31,1268.13,539.32],[1268.13,557.33,1268.12,584.35],[1268.11,602.36,1268.1,629.37],[1268.1,647.38,1268.09,674.4],[1268.08,692.41,1268.07,719.43],[1268.07,737.44,1268.06,764.45],[1268.05,782.46,1268.04,809.48],[1268.04,827.49,1268.03,854.51],[389.17,102.2,389.14,101.96,389.04,101.73,388.9,101.54,388.7,101.39,388.47,101.29,388.23,101.26,214.33,101.19,214.08,101.22,213.86,101.32,213.66,101.47,213.51,101.66,213.42,101.89,213.39,102.13,213.36,157.41,213.39,157.65,213.49,157.88,213.64,158.07,213.83,158.22,214.06,158.31,214.3,158.35,388.21,158.42,388.45,158.39,388.68,158.29,388.87,158.14,389.02,157.95,389.11,157.72,389.15,157.48,389.17,102.2],[224.13,151.42,230.24,152.12,225.86,139.01,230.17,133.85,227.43,128.83,230.33,123.43,233.86,110.25,225.25,108.13,224.07,118.34,222.97,126.72,221.16,133.53,224.13,151.42],[237.29,147.26,243.39,147.97,240.78,139.02,243.32,133.85,240.58,128.84,243.48,123.44,245.25,114.41,238.4,112.3,235.46,118.35,236.12,126.72,234.32,133.54,237.29,147.26],[250.44,152.56,256.55,153.27,257.22,139.03,256.48,133.86,253.74,128.85,256.64,123.44,255.12,109.12,251.56,107.0,245.32,118.35,249.28,126.73,247.47,133.54,250.44,152.56],[263.6,147.15,269.7,147.86,269.08,139.03,269.63,133.86,266.89,128.85,269.79,123.45,269.57,114.55,264.71,112.43,259.78,118.36,262.43,126.73,260.63,133.55,263.6,147.15],[276.75,151.66,282.86,152.36,278.76,139.03,282.79,133.87,280.05,128.86,282.95,123.45,286.2,110.05,277.87,107.93,276.4,118.36,275.59,126.74,273.78,133.55,276.75,151.66],[289.9,148.94,296.01,149.65,292.72,139.04,295.94,133.87,293.2,128.86,296.1,123.46,298.54,112.77,291.02,110.66,288.75,118.37,288.74,126.75,286.94,133.56,289.9,148.94],[308.54,149.36,314.65,150.07,314.94,139.05,314.58,133.88,311.84,128.87,314.74,123.47,313.59,112.37,309.65,110.25,303.8,118.37,307.38,126.75,305.57,133.56,308.54,149.36],[321.69,151.34,327.8,152.05,327.8,139.05,327.73,133.89,324.99,128.87,327.89,123.47,327.05,110.4,322.81,108.29,317.25,118.38,320.53,126.76,318.73,133.57,321.69,151.34],[334.85,147.37,340.96,148.08,337.32,139.06,340.88,133.89,338.15,128.88,341.05,123.48,343.83,114.38,335.96,112.27,334.04,118.39,333.68,126.76,331.88,133.57,334.85,147.37],[348.0,152.59,354.11,153.3,350.26,139.06,354.04,133.9,351.3,128.89,354.2,123.48,357.2,109.17,349.12,107.05,347.41,118.39,346.84,126.77,345.03,133.58,348.0,152.59],[361.16,147.14,367.27,147.85,367.02,139.07,367.19,133.9,364.45,128.89,367.35,123.49,366.75,114.64,362.27,112.52,356.96,118.4,359.99,126.77,358.19,133.59,361.16,147.14],[374.31,151.8,380.42,152.51,380.89,139.08,380.35,133.91,377.61,128.9,380.51,123.49,379.18,109.99,375.43,107.87,369.39,118.4,373.15,126.78,371.34,133.59,374.31,151.8],[584.92,102.28,584.89,102.04,584.79,101.81,584.64,101.62,584.45,101.47,584.22,101.37,583.98,101.34,410.08,101.27,409.83,101.3,409.61,101.4,409.41,101.55,409.26,101.74,409.17,101.97,409.14,102.21,409.11,157.49,409.14,157.73,409.24,157.96,409.39,158.15,409.58,158.3,409.81,158.39,410.05,158.43,583.96,158.5,584.2,158.47,584.43,158.37,584.62,158.22,584.77,158.03,584.86,157.8,584.9,157.56,584.92,102.28],[419.88,147.12,425.99,147.83,421.61,139.09,425.92,133.93,423.18,128.91,426.08,123.51,429.61,114.7,420.99,112.59,419.82,118.42,418.72,126.8,416.91,133.61,419.88,147.12],[433.03,152.61,439.14,153.32,436.53,139.1,439.07,133.93,436.33,128.92,439.23,123.52,441.0,109.22,434.15,107.11,431.21,118.43,431.87,126.8,430.07,133.62,433.03,152.61],[446.19,147.49,452.3,148.2,452.97,139.11,452.23,133.94,449.49,128.93,452.39,123.52,450.86,114.35,447.3,112.24,441.07,118.43,445.03,126.81,443.22,133.62,446.19,147.49],[459.34,151.28,465.45,151.99,464.83,139.11,465.38,133.94,462.64,128.93,465.54,123.53,465.32,110.58,460.46,108.46,455.53,118.44,458.18,126.81,456.38,133.63,459.34,151.28],[472.5,149.57,478.61,150.28,474.51,139.11,478.54,133.95,475.8,128.94,478.7,123.53,481.94,112.3,473.61,110.18,472.15,118.44,471.34,126.82,469.53,133.63,472.5,149.57],[485.65,148.89,491.76,149.6,488.47,139.12,491.69,133.95,488.95,128.94,491.85,123.54,494.29,112.99,486.77,110.87,484.5,118.45,484.49,126.83,482.69,133.64,485.65,148.89],[504.29,151.85,510.4,152.56,510.69,139.13,510.33,133.96,507.59,128.95,510.49,123.55,509.34,110.04,505.4,107.93,499.55,118.45,503.12,126.83,501.32,133.64,504.29,151.85],[517.44,147.2,523.55,147.91,523.55,139.13,523.48,133.97,520.74,128.95,523.64,123.55,522.79,114.7,518.56,112.58,513.0,118.46,516.28,126.84,514.48,133.65,517.44,147.2],[530.6,152.67,536.7,153.38,533.07,139.14,536.63,133.97,533.9,128.96,536.8,123.56,539.58,109.25,531.71,107.13,529.79,118.47,529.43,126.84,527.63,133.66,530.6,152.67],[543.75,147.45,549.86,148.16,546.01,139.14,549.79,133.98,547.05,128.97,549.95,123.56,552.94,114.47,544.87,112.35,543.16,118.47,542.59,126.85,540.78,133.66,543.75,147.45],[556.91,151.44,563.01,152.15,562.77,139.15,562.94,133.98,560.2,128.97,563.1,123.57,562.5,110.5,558.02,108.38,552.71,118.48,555.74,126.85,553.94,133.67,556.91,151.44],[570.06,149.47,576.17,150.18,576.64,139.16,576.1,133.99,573.36,128.98,576.26,123.57,574.93,112.48,571.17,110.36,565.14,118.48,568.9,126.86,567.09,133.67,570.06,149.47],[1031.23,102.46,1031.2,102.22,1031.1,101.99,1030.95,101.8,1030.76,101.65,1030.53,101.56,1030.29,101.52,856.38,101.45,856.14,101.49,855.91,101.58,855.72,101.73,855.57,101.92,855.48,102.15,855.44,102.39,855.42,157.67,855.46,157.91,855.55,158.14,855.7,158.33,855.89,158.48,856.12,158.58,856.36,158.61,1030.27,158.68,1030.51,158.65,1030.74,158.56,1030.93,158.41,1031.08,158.21,1031.17,157.98,1031.21,157.74,1031.23,102.46],[866.19,147.3,872.3,148.01,867.92,139.28,872.23,134.11,869.49,129.1,872.39,123.7,875.92,114.89,867.3,112.77,866.13,118.6,865.03,126.98,863.22,133.79,866.19,147.3],[879.35,152.1,885.45,152.81,882.84,139.28,885.38,134.11,882.64,129.1,885.54,123.7,887.31,110.1,880.46,107.98,877.52,118.61,878.18,126.99,876.38,133.8,879.35,152.1],[892.5,148.92,898.61,149.63,899.28,139.29,898.54,134.12,895.8,129.11,898.7,123.71,897.17,113.28,893.61,111.17,887.38,118.61,891.34,126.99,889.53,133.8,892.5,148.92],[905.66,149.89,911.76,150.6,911.14,139.29,911.69,134.13,908.95,129.11,911.85,123.71,911.63,112.33,906.77,110.22,901.84,118.62,904.49,127.0,902.69,133.81,905.66,149.89],[918.81,151.34,924.92,152.05,920.82,139.3,924.85,134.13,922.11,129.12,925.01,123.72,928.25,110.89,919.92,108.77,918.46,118.63,917.64,127.0,915.84,133.81,918.81,151.34],[931.97,147.77,938.07,148.48,934.78,139.3,938.0,134.14,935.26,129.12,938.16,123.72,940.6,114.47,933.08,112.35,930.81,118.63,930.8,127.01,929.0,133.82,931.97,147.77],[950.6,152.8,956.71,153.51,957.0,139.31,956.64,134.14,953.9,129.13,956.8,123.73,955.65,109.46,951.71,107.34,945.86,118.64,949.43,127.02,947.63,133.83,950.6,152.8],[963.76,147.3,969.86,148.01,969.86,139.32,969.79,134.15,967.05,129.14,969.95,123.74,969.1,114.96,964.86,112.85,959.31,118.64,962.59,127.02,960.79,133.83,963.76,147.3],[976.91,152.23,983.02,152.94,979.38,139.32,982.94,134.15,980.21,129.14,983.1,123.74,985.89,110.05,978.02,107.93,976.1,118.65,975.74,127.03,973.94,133.84,976.91,152.23],[990.06,148.83,996.17,149.54,992.32,139.33,996.1,134.16,993.36,129.15,996.26,123.75,999.25,113.46,991.17,111.34,989.46,118.65,988.9,127.03,987.09,133.84,990.06,148.83],[1003.22,150.07,1009.32,150.78,1009.08,139.33,1009.25,134.17,1006.51,129.15,1009.41,123.75,1008.81,112.23,1004.33,110.11,999.02,118.66,1002.05,127.04,1000.25,133.85,1003.22,150.07],[1016.37,151.25,1022.48,151.96,1022.95,139.34,1022.41,134.17,1019.67,129.16,1022.57,123.76,1021.24,111.06,1017.48,108.94,1011.45,118.66,1015.21,127.04,1013.4,133.85,1016.37,151.25],[361.03,418.97,367.14,419.67,367.58,410.77,367.07,405.6,364.33,400.59,367.23,395.19,365.93,386.2,362.15,384.09,356.14,390.09,359.87,398.47,358.06,405.28,361.03,418.97],[374.19,423.25,380.29,423.96,380.09,410.77,380.22,405.61,377.49,400.59,380.39,395.19,379.74,381.93,375.3,379.81,369.95,390.1,373.02,398.48,371.22,405.29,374.19,423.25],[387.34,420.86,393.45,421.57,389.64,410.78,393.38,405.61,390.64,400.6,393.54,395.2,396.5,384.33,388.46,382.21,386.71,390.1,386.18,398.48,384.37,405.29,387.34,420.86],[400.5,420.92,406.6,421.62,402.93,410.78,406.53,405.62,403.8,400.6,406.69,395.2,409.52,384.29,401.61,382.17,399.73,390.11,399.33,398.49,397.53,405.3,400.5,420.92],[413.65,423.23,419.76,423.94,419.71,410.79,419.69,405.62,416.95,400.61,419.85,395.21,419.05,381.98,414.77,379.87,409.25,390.11,412.49,398.49,410.68,405.31,413.65,423.23],[426.81,419.01,432.92,419.72,433.24,410.8,432.84,405.63,430.1,400.62,433.0,395.21,431.82,386.21,427.92,384.09,422.03,390.12,425.64,398.5,423.84,405.31,426.81,419.01],[445.44,424.35,451.55,425.05,448.31,410.8,451.48,405.64,448.74,400.62,451.64,395.22,454.03,380.89,446.56,378.78,444.24,390.13,444.28,398.51,442.47,405.32,445.44,424.35],[458.6,418.95,464.71,419.65,460.58,410.81,464.63,405.64,461.9,400.63,464.8,395.23,468.07,386.3,459.71,384.19,458.28,390.13,457.43,398.51,455.63,405.32,458.6,418.95],[471.75,423.4,477.86,424.11,477.18,410.81,477.79,405.65,475.05,400.63,477.95,395.23,477.78,381.86,472.87,379.74,467.99,390.14,470.59,398.52,468.78,405.33,471.75,423.4],[484.91,420.77,491.02,421.47,491.71,410.82,490.94,405.65,488.21,400.64,491.11,395.24,489.56,384.5,486.02,382.39,479.77,390.14,483.74,398.52,481.94,405.33,484.91,420.77],[498.06,421.1,504.17,421.8,501.61,410.82,504.1,405.66,501.36,400.64,504.26,395.24,505.97,384.19,499.18,382.07,496.18,390.15,496.9,398.53,495.09,405.34,498.06,421.1],[511.22,423.15,517.32,423.86,512.93,410.83,517.25,405.66,514.52,400.65,517.41,395.25,520.96,382.14,512.33,380.02,511.17,390.16,510.05,398.53,508.25,405.35,511.22,423.15],[924.81,419.2,930.92,419.9,931.36,411.0,930.85,405.83,928.11,400.82,931.01,395.42,929.71,386.43,925.92,384.32,919.92,390.32,923.65,398.7,921.84,405.51,924.81,419.2],[937.97,424.55,944.07,425.26,943.87,411.0,944.0,405.84,941.27,400.82,944.16,395.42,943.52,381.09,939.08,378.98,933.72,390.33,936.8,398.71,935.0,405.52,937.97,424.55],[951.12,419.17,957.23,419.87,953.42,411.01,957.16,405.84,954.42,400.83,957.32,395.43,960.28,386.49,952.23,384.37,950.49,390.34,949.96,398.71,948.15,405.53,951.12,419.17],[964.28,423.57,970.39,424.27,966.71,411.01,970.31,405.85,967.58,400.84,970.47,395.43,973.3,382.1,965.39,379.98,963.51,390.34,963.11,398.72,961.31,405.53,964.28,423.57],[977.43,421.01,983.54,421.72,983.49,411.02,983.47,405.85,980.73,400.84,983.63,395.44,982.82,384.66,978.54,382.54,973.03,390.34,976.27,398.72,974.46,405.54,977.43,421.01],[990.59,421.25,996.7,421.96,997.02,411.03,996.62,405.86,993.88,400.85,996.78,395.44,995.6,384.43,991.7,382.32,985.81,390.35,989.42,398.73,987.62,405.54,990.59,421.25],[1009.22,423.4,1015.33,424.1,1012.09,411.03,1015.26,405.87,1012.52,400.85,1015.42,395.45,1017.81,382.3,1010.34,380.19,1008.02,390.36,1008.06,398.74,1006.25,405.55,1009.22,423.4],[1022.38,419.3,1028.49,420.01,1024.36,411.04,1028.41,405.87,1025.68,400.86,1028.57,395.46,1031.85,386.41,1023.49,384.29,1022.06,390.37,1021.21,398.74,1019.41,405.55,1022.38,419.3],[1035.53,424.58,1041.64,425.29,1040.96,411.04,1041.57,405.88,1038.83,400.86,1041.73,395.46,1041.56,381.14,1036.65,379.02,1031.76,390.37,1034.37,398.75,1032.56,405.56,1035.53,424.58],[1048.69,419.15,1054.8,419.86,1055.49,411.05,1054.72,405.88,1051.99,400.87,1054.88,395.47,1053.34,386.58,1049.8,384.47,1043.55,390.37,1047.52,398.75,1045.72,405.57,1048.69,419.15],[1061.84,423.71,1067.95,424.42,1065.39,411.05,1067.88,405.89,1065.14,400.88,1068.04,395.47,1069.75,382.03,1062.96,379.92,1059.96,390.38,1060.68,398.76,1058.87,405.57,1061.84,423.71],[1075.0,420.92,1081.11,421.62,1076.71,411.06,1081.03,405.89,1078.3,400.88,1081.19,395.48,1084.74,384.84,1076.11,382.72,1074.95,390.39,1073.83,398.76,1072.03,405.58,1075.0,420.92],[360.92,673.46,367.02,674.16,363.16,665.26,366.95,660.09,364.21,655.08,367.11,649.68,370.13,640.69,362.03,638.58,360.34,644.58,359.75,652.96,357.95,659.77,360.92,673.46],[374.07,677.74,380.18,678.45,376.57,665.26,380.11,660.1,377.37,655.08,380.27,649.68,383.03,636.42,375.19,634.3,373.24,644.59,372.91,652.97,371.1,659.78,374.07,677.74],[387.23,675.36,393.33,676.06,393.35,665.27,393.26,660.1,390.52,655.09,393.42,649.69,392.55,638.82,388.34,636.7,382.76,644.59,386.06,652.97,384.26,659.78,387.23,675.36],[400.38,675.41,406.49,676.11,406.76,665.28,406.42,660.11,403.68,655.09,406.58,649.69,405.45,638.77,401.5,636.66,395.66,644.6,399.22,652.98,397.41,659.79,400.38,675.41],[413.54,677.72,419.64,678.43,416.33,665.28,419.57,660.11,416.84,655.1,419.74,649.7,422.2,636.47,414.65,634.36,412.41,644.6,412.37,652.98,410.57,659.8,413.54,677.72],[426.69,673.51,432.8,674.21,428.72,665.28,432.73,660.12,429.99,655.11,432.89,649.7,436.12,640.7,427.81,638.58,426.33,644.61,425.53,652.99,423.72,659.8,426.69,673.51],[445.33,678.84,451.44,679.54,450.84,665.29,451.37,660.13,448.63,655.11,451.53,649.71,451.27,635.38,446.44,633.27,441.48,644.62,444.16,653.0,442.36,659.81,445.33,678.84],[458.49,673.44,464.59,674.14,465.25,665.3,464.52,660.13,461.78,655.12,464.68,649.72,463.17,640.79,459.6,638.68,453.38,644.62,457.32,653.0,455.52,659.81,458.49,673.44],[471.64,677.89,477.75,678.6,475.1,665.3,477.68,660.14,474.94,655.12,477.84,649.72,479.63,636.35,472.75,634.23,469.84,644.63,470.48,653.01,468.67,659.82,471.64,677.89],[484.8,675.26,490.9,675.96,486.53,665.31,490.83,660.14,488.09,655.13,490.99,649.73,494.51,639.0,485.91,636.88,484.72,644.63,483.63,653.01,481.83,659.82,484.8,675.26],[497.95,675.59,504.06,676.29,502.75,665.31,503.99,660.15,501.25,655.13,504.15,649.73,504.61,638.68,499.06,636.56,494.82,644.64,496.79,653.02,494.98,659.83,497.95,675.59],[511.11,677.65,517.21,678.35,518.06,665.32,517.14,660.15,514.4,655.14,517.3,649.74,515.6,636.63,512.22,634.51,505.81,644.64,509.94,653.02,508.14,659.84,511.11,677.65],[924.72,673.69,930.83,674.39,926.96,665.49,930.75,660.32,928.01,655.31,930.91,649.91,933.93,640.93,925.83,638.81,924.14,644.81,923.55,653.19,921.75,660.0,924.72,673.69],[937.87,679.04,943.98,679.75,940.37,665.49,943.91,660.33,941.17,655.31,944.07,649.91,946.83,635.58,938.98,633.47,937.04,644.82,936.71,653.2,934.9,660.01,937.87,679.04],[951.03,673.66,957.14,674.37,957.15,665.5,957.06,660.33,954.32,655.32,957.22,649.92,956.35,640.97,952.14,638.86,946.56,644.82,949.86,653.2,948.06,660.02,951.03,673.66],[964.18,678.06,970.29,678.76,970.57,665.51,970.22,660.34,967.48,655.33,970.38,649.92,969.25,636.59,965.29,634.47,959.46,644.83,963.02,653.21,961.21,660.02,964.18,678.06],[977.34,675.5,983.45,676.21,980.13,665.51,983.37,660.34,980.63,655.33,983.53,649.93,986.0,639.15,978.45,637.03,976.21,644.84,976.17,653.21,974.37,660.03,977.34,675.5],[990.49,675.74,996.6,676.45,992.52,665.52,996.53,660.35,993.79,655.34,996.69,649.93,999.92,638.93,991.6,636.81,990.13,644.84,989.33,653.22,987.52,660.03,990.49,675.74],[1009.13,677.89,1015.24,678.6,1014.64,665.52,1015.17,660.36,1012.43,655.34,1015.33,649.94,1015.07,636.79,1010.24,634.68,1005.28,644.85,1007.96,653.23,1006.16,660.04,1009.13,677.89],[1022.29,673.79,1028.39,674.5,1029.05,665.53,1028.32,660.36,1025.58,655.35,1028.48,649.95,1026.97,640.9,1023.4,638.78,1017.18,644.85,1021.12,653.23,1019.32,660.04,1022.29,673.79],[1035.44,679.07,1041.55,679.78,1038.9,665.53,1041.48,660.37,1038.74,655.35,1041.64,649.95,1043.43,635.63,1036.55,633.51,1033.64,644.86,1034.27,653.24,1032.47,660.05,1035.44,679.07],[1048.6,673.64,1054.7,674.35,1050.33,665.54,1054.63,660.37,1051.89,655.36,1054.79,649.96,1058.31,641.07,1049.71,638.95,1048.52,644.87,1047.43,653.24,1045.63,660.06,1048.6,673.64],[1061.75,678.2,1067.86,678.91,1066.55,665.55,1067.79,660.38,1065.05,655.37,1067.95,649.96,1068.41,636.52,1062.86,634.4,1058.61,644.87,1060.59,653.25,1058.78,660.06,1061.75,678.2],[1074.91,675.41,1081.01,676.12,1081.86,665.55,1080.94,660.38,1078.2,655.37,1081.1,649.97,1079.4,639.33,1076.02,637.21,1069.61,644.87,1073.74,653.25,1071.94,660.07,1074.91,675.41],[1132.89,142.67,1132.72,140.58,1132.23,138.53,1131.43,136.59,1130.33,134.8,1128.97,133.2,1127.37,131.84,1125.58,130.74,1123.64,129.93,1121.6,129.44,1119.5,129.28,1117.41,129.44,1115.36,129.93,1113.42,130.73,1111.63,131.83,1110.03,133.2,1108.67,134.79,1107.57,136.58,1106.76,138.52,1106.27,140.57,1106.11,142.66,1106.27,144.76,1106.76,146.8,1107.56,148.74,1108.66,150.53,1110.02,152.13,1111.62,153.5,1113.41,154.59,1115.35,155.4,1117.4,155.89,1119.49,156.06,1121.59,155.89,1123.63,155.4,1125.57,154.6,1127.36,153.5,1128.96,152.14,1130.33,150.54,1131.42,148.75,1132.23,146.81,1132.72,144.77,1132.89,142.67],[1041.15,262.43,1144.51,262.47],[1242.51,142.72,1242.34,140.62,1241.85,138.58,1241.05,136.64,1239.95,134.85,1238.59,133.25,1236.99,131.88,1235.2,130.78,1233.26,129.98,1231.21,129.49,1229.12,129.32,1227.03,129.49,1224.98,129.98,1223.04,130.78,1221.25,131.88,1219.65,133.24,1218.29,134.84,1217.19,136.63,1216.38,138.57,1215.89,140.61,1215.73,142.71,1215.89,144.8,1216.38,146.84,1217.18,148.78,1218.28,150.58,1219.65,152.17,1221.24,153.54,1223.03,154.64,1224.97,155.44,1227.02,155.93,1229.11,156.1,1231.21,155.94,1233.25,155.45,1235.19,154.64,1236.98,153.55,1238.58,152.18,1239.95,150.59,1241.04,148.79,1241.85,146.85,1242.34,144.81,1242.51,142.72],[1150.77,262.47,1254.13,262.52],[1111.15,296.89,1111.15,289.79,1115.41,289.79,1115.41,296.89],[1118.04,296.89,1118.04,289.79,1120.88,289.79,1121.59,290.5,1122.3,291.21,1122.3,291.92,1120.88,293.34,1118.04,293.34],[1124.93,289.79,1124.93,296.9,1129.2,289.79,1129.2,296.9],[1131.82,296.9,1131.83,289.79,1133.96,294.06,1136.09,289.8,1136.09,296.9],[1142.98,289.8,1138.72,289.8,1138.72,296.9,1142.98,296.9],[1138.72,293.35,1142.27,293.35],[1145.61,296.9,1145.61,289.8,1148.45,289.8,1149.16,290.51,1149.87,291.22,1149.87,291.93,1148.45,293.35,1145.61,293.35],[1153.92,289.8,1155.35,289.8,1156.06,290.51,1156.77,291.23,1156.76,295.49,1156.05,296.2,1155.34,296.91,1153.92,296.91,1153.21,296.2,1152.5,295.49,1152.5,291.22,1153.21,290.51,1153.92,289.8],[1159.4,289.81,1159.39,291.94,1160.1,292.65,1160.82,293.36,1163.66,293.36],[1163.66,289.81,1163.66,296.91],[1166.29,289.81,1166.29,296.91],[1166.29,293.36,1170.55,293.36],[1170.55,289.81,1170.55,296.91],[1173.18,289.81,1173.18,293.36,1173.18,296.92],[1173.18,293.36,1176.02,293.36,1176.73,294.08,1176.73,295.5,1176.02,296.92,1173.18,296.92],[1178.15,289.81,1178.15,296.92],[1184.34,289.82,1180.07,289.81,1180.07,296.92,1184.33,296.92],[1180.07,293.37,1183.62,293.37],[658.32,126.82,658.33,97.07],[720.17,126.84,720.18,97.09],[782.03,126.87,782.04,97.12],[836.98,254.79,836.09,247.98,833.46,241.64,829.29,236.18,823.84,232.0,817.49,229.37,810.69,228.47,629.58,228.4,622.77,229.29,616.42,231.92,610.97,236.1,606.79,241.54,604.15,247.89,603.26,254.69,603.25,258.84,604.15,265.65,606.77,272.0,610.95,277.45,616.4,281.63,622.74,284.26,629.55,285.16,810.66,285.24,817.47,284.34,823.82,281.72,829.27,277.54,833.45,272.09,836.08,265.75,836.98,258.94,836.98,254.79],[702.1,314.22,702.09,322.25],[706.92,314.22,702.09,318.23,706.91,322.25],[709.89,322.25,712.3,314.22,714.71,322.26],[710.69,318.24,713.91,318.24],[722.51,315.83,721.7,315.03,720.9,314.22,719.29,314.22,718.49,315.03,717.68,315.83,717.68,320.65,718.49,321.45,719.29,322.26,720.9,322.26,721.7,321.46,722.5,320.65],[730.3,315.83,729.5,315.03,728.69,314.23,727.09,314.23,726.28,315.03,725.48,315.83,725.48,320.65,726.28,321.46,727.08,322.26,728.69,322.26,729.49,321.46,730.3,320.66],[733.27,322.26,735.68,314.23,738.09,322.27],[734.08,318.25,737.29,318.25],[186.44,379.53,231.23,379.55],[186.46,321.59,231.25,321.61],[206.73,360.59,206.23,359.3,204.84,358.26,202.83,357.69,200.6,357.69,198.59,358.26,197.2,359.29,196.7,360.59,197.2,361.88,198.59,362.91,200.6,363.49,202.83,363.49,204.84,362.92,206.23,361.88,206.73,360.59],[206.74,340.54,206.24,339.25,204.85,338.22,202.84,337.64,200.61,337.64,198.6,338.22,197.21,339.25,196.71,340.54,197.21,341.83,198.6,342.87,200.61,343.44,202.84,343.44,204.85,342.87,206.24,341.84,206.74,340.54],[186.35,559.63,231.14,559.65],[186.38,501.68,231.17,501.7],[206.61,598.63,206.12,597.34,204.73,596.31,202.72,595.73,200.49,595.73,198.48,596.3,197.09,597.34,196.59,598.63,197.08,599.92,198.47,600.96,200.48,601.53,202.71,601.53,204.72,600.96,206.12,599.92,206.61,598.63],[206.62,578.59,206.13,577.3,204.74,576.26,202.73,575.68,200.5,575.68,198.49,576.26,197.1,577.29,196.6,578.58,197.09,579.87,198.48,580.91,200.49,581.48,202.72,581.49,204.73,580.91,206.12,579.88,206.62,578.59],[206.67,482.74,206.17,481.45,204.78,480.41,202.77,479.84,200.54,479.84,198.53,480.41,197.14,481.45,196.64,482.74,197.14,484.03,198.53,485.06,200.54,485.64,202.77,485.64,204.78,485.07,206.17,484.03,206.67,482.74],[206.68,462.7,206.18,461.4,204.79,460.37,202.78,459.79,200.55,459.79,198.54,460.37,197.15,461.4,196.65,462.69,197.15,463.98,198.54,465.02,200.55,465.59,202.78,465.6,204.79,465.02,206.18,463.99,206.68,462.7],[186.26,739.73,231.05,739.75],[186.29,681.79,231.08,681.8],[206.55,720.79,206.06,719.5,204.67,718.47,202.66,717.89,200.43,717.89,198.42,718.46,197.03,719.5,196.53,720.79,197.03,722.08,198.42,723.12,200.43,723.69,202.66,723.69,204.67,723.12,206.06,722.08,206.55,720.79],[206.56,700.75,206.07,699.45,204.68,698.42,202.67,697.84,200.44,697.84,198.43,698.42,197.04,699.45,196.54,700.74,197.04,702.03,198.43,703.07,200.44,703.64,202.67,703.64,204.68,703.07,206.07,702.04,206.56,700.75],[270.56,564.24,263.37,562.08,270.56,559.93],[266.96,563.52,266.96,560.65],[263.37,557.27,270.56,557.27],[263.37,552.95,266.97,557.27,270.56,552.96],[264.81,545.98,264.09,546.7,263.38,547.42,263.37,548.85,264.09,549.57,264.81,550.29,269.13,550.29,269.85,549.58,270.57,548.86,270.57,547.42,269.85,546.7,269.13,545.98],[263.38,539.0,263.38,543.32,270.57,543.32,270.57,539.01],[266.97,543.32,266.97,539.72],[264.82,532.03,264.1,532.75,263.38,533.47,263.38,534.91,264.1,535.62,264.82,536.34,269.13,536.35,269.85,535.63,270.57,534.91,270.57,533.47,269.85,532.75,269.13,532.03],[264.82,525.06,264.1,525.77,263.39,526.49,263.38,527.93,264.1,528.65,264.82,529.37,269.14,529.37,269.86,528.65,270.57,527.93,270.58,526.5,269.86,525.78,269.14,525.06],[263.39,522.39,268.42,520.24],[263.39,518.08,270.58,521.68],[270.58,515.42,263.39,513.26,270.58,511.11],[266.99,514.7,266.99,511.83],[270.58,508.45,263.39,508.45,263.4,505.57,264.11,504.85,264.83,504.13,265.55,504.13,266.99,505.57,266.99,508.45],[263.4,501.47,266.99,501.47,270.59,501.47],[266.99,501.47,266.99,498.6,267.71,497.88,269.15,497.88,270.59,498.6,270.59,501.47],[263.4,496.44,270.59,496.44],[410.35,797.78,409.96,792.79,408.79,787.93,406.88,783.3,404.27,779.04,401.03,775.23,397.22,771.99,392.96,769.37,388.34,767.45,383.48,766.28,378.49,765.89,373.51,766.28,368.64,767.45,364.02,769.36,359.76,771.97,355.95,775.22,352.7,779.02,350.09,783.28,348.17,787.9,347.0,792.76,346.61,797.75,347.0,802.74,348.16,807.6,350.08,812.22,352.69,816.49,355.93,820.29,359.73,823.54,364.0,826.16,368.62,828.07,373.48,829.24,378.46,829.64,383.45,829.24,388.31,828.08,392.94,826.17,397.2,823.56,401.0,820.31,404.25,816.51,406.87,812.24,408.79,807.62,409.96,802.76,410.35,797.78],[372.76,797.76,384.2,797.77],[378.48,803.48,378.48,792.05],[494.13,807.21,493.82,803.14,492.87,799.17,491.31,795.4,489.18,791.92,486.53,788.82,483.43,786.17,479.95,784.04,476.18,782.47,472.21,781.52,468.15,781.2,464.08,781.52,460.11,782.47,456.34,784.03,452.86,786.16,449.76,788.81,447.11,791.91,444.98,795.38,443.41,799.15,442.46,803.12,442.14,807.19,442.46,811.25,443.41,815.22,444.97,818.99,447.1,822.47,449.74,825.57,452.85,828.22,456.32,830.36,460.09,831.92,464.06,832.87,468.12,833.2,472.19,832.88,476.16,831.93,479.93,830.37,483.41,828.24,486.51,825.59,489.16,822.49,491.3,819.01,492.86,815.24,493.81,811.27,494.13,807.21],[462.42,807.19,473.85,807.2],[468.13,812.91,468.14,801.48],[308.1,242.79,323.88,246.71,339.49,247.81,353.21,242.81,338.55,235.44,322.47,237.0,308.1,242.79,339.96,241.08],[307.76,241.6,316.04,240.94,323.58,237.4,326.99,229.26,316.48,227.26,310.16,233.18,307.76,241.6,320.16,231.6],[306.82,240.8,316.85,228.27,324.26,214.71,325.34,200.31,312.62,210.42,307.44,225.51,306.82,240.8,318.33,211.49],[305.6,240.62,308.38,232.38,308.23,223.67,302.2,216.87,296.06,225.95,298.88,234.54,305.6,240.62,301.53,224.37],[304.48,241.13,297.67,227.29,288.77,215.34,276.44,208.74,280.01,224.11,291.21,234.67,304.48,241.13,283.39,219.4],[303.81,242.17,296.68,235.99,288.01,232.3,278.7,234.79,285.06,244.33,294.75,245.55,303.81,242.17,285.84,238.68],[303.81,243.41,289.34,243.57,275.59,246.46,265.19,254.73,279.89,258.09,293.29,252.53,303.81,243.41,277.08,253.04],[304.48,244.45,295.15,249.22,287.55,256.31,285.38,266.46,297.31,263.94,303.1,254.87,304.48,244.45,292.43,260.96],[305.6,244.96,299.91,256.96,296.98,269.6,300.32,281.56,309.34,270.59,309.69,257.19,305.6,244.96,303.59,270.95],[306.82,244.78,307.84,256.44,311.6,267.35,320.35,274.45,322.57,261.58,316.24,251.46,306.82,244.78,317.88,264.87],[307.76,243.98,315.17,253.4,324.45,260.67,335.84,262.04,330.55,249.88,319.52,244.66,307.76,243.98,328.4,255.2],[1179.96,787.72,1195.84,784.23,1210.32,778.29,1220.38,767.71,1203.98,767.62,1190.26,776.16,1179.96,787.72,1207.75,772.04],[1179.12,786.81,1186.25,782.54,1191.44,776.02,1190.87,767.21,1180.57,770.08,1177.53,778.19,1179.12,786.81,1185.79,772.34],[1177.93,786.5,1181.36,770.83,1181.97,755.38,1176.54,742.0,1169.63,756.7,1171.69,772.53,1177.93,786.5,1175.22,755.12],[1176.75,786.89,1175.58,778.27,1171.59,770.53,1163.15,767.11,1161.69,777.97,1168.03,784.42,1176.75,786.89,1165.89,774.13],[1175.97,787.84,1163.73,778.46,1150.45,771.7,1136.46,771.27,1146.49,783.46,1161.22,787.94,1175.97,787.84,1147.43,777.74],[1175.84,789.07,1166.7,786.7,1157.3,787.24,1150.06,793.6,1160.0,799.33,1169.22,796.12,1175.84,789.07,1158.18,793.92],[1176.39,790.18,1163.49,796.75,1152.46,805.44,1146.81,817.47,1161.47,813.96,1171.01,803.02,1176.39,790.18,1156.71,810.68],[1177.44,790.81,1171.21,799.23,1167.55,808.96,1170.11,819.02,1179.68,811.47,1180.85,800.77,1177.44,790.81,1173.99,810.96],[1178.68,790.78,1178.91,804.06,1181.9,816.68,1190.2,825.92,1193.41,812.09,1187.77,799.92,1178.68,790.78,1188.42,814.96],[1179.7,790.08,1185.79,800.07,1194.0,808.17,1204.99,810.65,1201.27,798.13,1191.1,791.88,1179.7,790.08,1198.52,803.17],[1180.18,788.94,1191.0,794.09,1202.55,796.49,1213.37,792.66,1203.22,784.11,1191.02,784.32,1180.18,788.94,1203.66,789.84],[704.95,854.63,704.96,846.13,708.36,846.13,709.21,846.98,709.21,848.68,709.21,849.53,708.36,850.38,704.96,850.38],[704.96,850.38,708.36,850.38,709.21,851.23,710.06,852.93,709.2,853.78,708.35,854.63,704.95,854.63],[713.2,846.13,718.3,854.64],[713.2,854.64,718.3,846.14],[723.15,846.14,724.85,846.14,725.7,846.99,726.55,847.84,726.55,852.94,725.7,853.79,724.85,854.64,723.15,854.64,722.3,853.79,721.45,852.94,721.45,847.84,722.3,846.99,723.15,846.14],[729.69,853.79,729.69,855.49],[729.69,853.79,730.54,853.79,731.4,846.14,733.95,846.14,734.79,853.79,735.65,853.79,735.64,855.5],[729.69,853.79,735.65,853.79]],"red":[[625.88,876.62,625.89,860.95],[813.85,876.69,813.85,861.03],[739.3,267.76,751.05,267.76],[886.49,560.71,886.23,551.37,885.45,542.07,884.15,532.82,882.33,523.66,880.0,514.61,877.17,505.71,873.84,496.99,870.03,488.46,865.75,480.16,861.01,472.12,855.82,464.35,850.21,456.88,844.19,449.75,837.77,442.96,830.99,436.54,823.86,430.51,816.4,424.89,808.63,419.7,800.59,414.95,792.29,410.66,783.77,406.84,775.05,403.51,766.15,400.67,757.11,398.33,747.95,396.51,738.7,395.2,729.4,394.41,720.06,394.14,710.73,394.4,701.42,395.18,692.17,396.49,683.01,398.3,673.97,400.63,665.07,403.47,656.34,406.79,647.82,410.6,639.52,414.89,631.47,419.63,623.7,424.81,616.24,430.43,609.1,436.45,602.31,442.86,595.89,449.64,589.87,456.78,584.25,464.24,579.06,472.0,574.31,480.04,570.02,488.34,566.2,496.86,562.86,505.58,560.02,514.48,557.69,523.52,555.86,532.68,554.55,541.93,553.76,551.24,553.5,560.57,553.76,569.91,554.54,579.21,555.84,588.46,557.66,597.62,559.99,606.67,562.82,615.57,566.14,624.29,569.96,632.82,574.24,641.12,578.98,649.17,584.17,656.93,589.78,664.4,595.8,671.54,602.21,678.33,609.0,684.74,616.13,690.77,623.59,696.39,631.35,701.58,639.4,706.33,647.69,710.62,656.21,714.44,664.94,717.78,673.84,720.62,682.88,722.95,692.04,724.78,701.28,726.09,710.59,726.88,719.93,727.14,729.26,726.88,738.57,726.1,747.82,724.8,756.98,722.98,766.02,720.65,774.92,717.82,783.65,714.49,792.17,710.68,800.47,706.4,808.52,701.66,816.29,696.47,823.75,690.86,830.89,684.84,837.68,678.42,844.1,671.64,850.13,664.5,855.75,657.04,860.94,649.28,865.69,641.24,869.97,632.94,873.79,624.42,877.13,615.7,879.97,606.8,882.3,597.76,884.13,588.6,885.44,579.35,886.23,570.04,886.49,560.71],[160.59,88.2,183.45,88.21],[172.02,99.64,172.03,76.77],[1256.92,88.65,1279.79,88.66],[1268.35,100.09,1268.36,77.22],[160.21,871.34,183.08,871.35],[171.64,882.78,171.65,859.91],[1256.66,871.78,1279.53,871.79],[1268.09,883.22,1268.1,860.35],[719.89,826.92,719.92,744.69],[705.19,764.89,719.92,742.49,734.63,764.9]]}},"letters":{"inter":{"3":["M639 -20Q475 -20 347 36Q219 93 146 193Q73 293 71 424H396Q398 371 431 331Q463 291 518 268Q572 246 641 246Q711 246 765 271Q819 296 849 340Q880 384 880 441Q880 500 847 545Q815 590 755 615Q695 640 612 640H472V877H612Q682 877 736 902Q789 926 820 969Q850 1012 850 1069Q850 1124 824 1166Q798 1207 752 1230Q705 1253 643 1253Q579 1253 527 1231Q475 1208 443 1168Q412 1127 411 1071H100Q102 1200 173 1299Q244 1398 367 1454Q490 1510 644 1510Q799 1510 916 1454Q1033 1398 1098 1303Q1163 1207 1163 1089Q1163 964 1084 881Q1005 797 879 775V765Q1045 743 1131 651Q1217 558 1217 419Q1217 292 1143 192Q1069 93 939 36Q808 -20 639 -20Z",7342,2048],"?":["M358 460V485Q358 612 380 684Q402 757 444 800Q487 843 547 881Q614 924 660 974Q705 1024 705 1094Q705 1143 682 1179Q659 1215 620 1235Q580 1256 533 1256Q486 1256 445 1235Q404 1215 378 1176Q351 1136 349 1078H46Q47 1225 114 1321Q180 1416 291 1463Q401 1510 534 1510Q680 1510 793 1463Q905 1415 969 1325Q1033 1235 1033 1106Q1033 978 971 893Q909 808 806 747Q750 713 713 679Q675 645 658 600Q640 554 640 485V460ZM500 -20Q418 -20 367 28Q316 77 316 155Q316 233 367 281Q418 329 500 329Q582 329 633 281Q684 233 684 155Q684 77 633 28Q582 -20 500 -20Z",5306,2048],"D":["M627 0H237V278H612Q750 278 844 326Q938 374 985 477Q1033 581 1033 745Q1033 910 985 1013Q938 1116 844 1164Q749 1212 612 1212H230V1490H630Q855 1490 1018 1401Q1180 1311 1268 1145Q1356 978 1356 745Q1356 513 1268 346Q1180 179 1017 89Q854 0 627 0ZM417 1490V0H94V1490Z",9539,2048],"К":["M996 0 504 632H417V0H94V1490H417V898H500L968 1490H1371L791 770L1399 0Z",7798,2048],"Н":["M94 0V1490H417V878H1046V1490H1369V0H1046V612H417V0Z",7979,2048],"О":["M769 -20Q571 -20 412 70Q253 160 161 330Q69 501 69 744Q69 988 161 1160Q253 1331 412 1421Q571 1510 769 1510Q968 1510 1126 1421Q1285 1331 1377 1160Q1469 988 1469 744Q1469 501 1377 330Q1285 159 1126 69Q968 -20 769 -20ZM769 266Q883 266 966 321Q1049 376 1095 483Q1140 589 1140 744Q1140 900 1095 1007Q1049 1114 966 1169Q883 1224 769 1224Q657 1224 573 1169Q490 1114 444 1007Q398 900 398 744Q398 589 444 483Q490 376 573 321Q657 266 769 266Z",7414,2048],"Р":["M94 0V1490H686Q855 1490 975 1425Q1095 1361 1159 1246Q1223 1131 1223 982Q1223 833 1158 719Q1093 606 971 542Q849 479 678 479H302V737H623Q712 737 771 768Q830 799 859 855Q888 910 888 982Q888 1056 859 1111Q830 1165 771 1195Q712 1225 622 1225H417V0Z",7284,2048],"а":["M407 -21Q301 -21 217 16Q132 54 85 128Q37 201 37 312Q37 405 70 468Q104 531 163 570Q221 609 296 630Q372 650 455 658Q552 667 611 676Q670 685 697 703Q724 722 724 757V762Q724 828 682 864Q640 901 564 901Q483 901 434 865Q386 830 371 775L76 796Q97 898 160 973Q223 1049 326 1090Q428 1132 565 1132Q661 1132 747 1110Q833 1087 900 1041Q967 995 1005 924Q1043 852 1043 755V0H741V156H733Q705 103 660 63Q615 23 552 1Q489 -21 407 -21ZM500 197Q566 197 617 224Q668 250 698 296Q727 341 727 399V515Q713 506 688 498Q663 491 633 485Q603 479 573 474Q543 470 518 466Q464 458 424 441Q384 423 362 394Q341 366 341 323Q341 261 385 229Q430 197 500 197Z",6371,2048],"б":["M1021 1527 1117 1318Q1070 1280 1013 1261Q956 1243 877 1236Q797 1230 682 1229Q552 1227 470 1188Q389 1149 347 1064Q304 980 290 843H302Q351 945 442 1001Q533 1058 668 1058Q811 1058 919 995Q1026 932 1086 816Q1146 699 1145 536Q1146 366 1079 241Q1013 115 890 47Q767 -21 596 -21Q340 -21 193 138Q45 298 44 602V691Q45 1097 204 1292Q363 1487 672 1490Q755 1491 821 1491Q888 1490 938 1497Q988 1504 1021 1527ZM598 223Q667 224 717 260Q767 297 794 364Q822 431 821 525Q822 619 794 684Q767 750 717 784Q667 818 596 818Q544 818 502 798Q460 779 431 741Q401 704 386 649Q371 595 370 525Q369 386 430 305Q491 224 598 223Z",7686,2048],"в":["M90 0V1118H566Q775 1117 896 1039Q1017 960 1017 815Q1017 725 949 664Q881 604 759 582Q862 575 934 537Q1005 498 1043 438Q1081 378 1081 305Q1081 210 1029 141Q977 72 879 36Q781 0 640 0ZM386 237H640Q703 237 739 267Q775 297 774 350Q775 407 739 441Q703 474 640 474H386ZM386 658H574Q641 658 679 687Q717 717 717 767Q717 818 676 846Q636 874 566 874H386Z",6356,2048],"г":["M858 1118V868H398V0H90V1118Z",3773,2048],"д":["M3 -328V251H88Q125 273 149 325Q172 376 186 446Q200 517 209 597Q217 677 223 756L252 1118H1119V251H1292V-328H988V0H314V-328ZM405 251H819V874H522L512 756Q500 577 477 453Q454 329 405 251Z",7965,2048],"е":["M601 -21Q429 -21 303 48Q178 118 111 247Q44 376 44 554Q44 726 111 857Q178 987 300 1059Q422 1132 587 1132Q699 1132 796 1096Q892 1061 965 989Q1037 918 1077 812Q1117 706 1117 564V478H168V672H963L814 623Q814 707 789 768Q763 829 713 862Q663 896 589 896Q515 896 464 862Q412 828 385 769Q359 711 359 634V496Q359 408 389 345Q420 282 476 248Q532 214 606 214Q657 214 698 229Q739 243 769 272Q799 300 814 341L1108 323Q1086 219 1020 141Q953 64 847 21Q741 -21 601 -21Z",7439,2048],"з":["M65 319H372Q376 264 422 233Q468 201 541 202Q615 201 664 236Q714 271 714 336Q714 376 695 405Q675 434 640 451Q605 468 558 467H399V674H558Q627 674 665 707Q704 739 704 788Q704 844 665 878Q625 912 558 911Q492 912 448 881Q404 851 402 804H95Q96 905 156 979Q215 1052 317 1092Q419 1132 544 1132Q682 1132 782 1094Q882 1056 936 985Q991 915 990 816Q991 728 932 668Q873 608 767 583V571Q835 567 893 535Q950 502 984 445Q1018 388 1018 309Q1018 206 956 132Q895 58 788 18Q681 -21 542 -21Q407 -21 300 18Q194 57 131 133Q69 209 65 319Z",5779,2048],"и":["M393 419 786 1118H1099V0H796V700L403 0H90V1118H393Z",6473,2048],"к":["M90 0V1118H408V687H494L791 1118H1164L773 561L1168 0H790L521 391H408V0Z",5892,2048],"л":["M25 0 24 251H60Q113 252 146 286Q179 321 196 403Q214 484 219 622L238 1118H1094V0H790V868H524L506 530Q498 390 471 289Q443 188 395 124Q346 60 278 30Q209 0 120 0Z",5815,2048],"м":["M752 350 1049 1118H1290L858 0H647L225 1118H465ZM393 1118V0H90V1118ZM1128 0V1118H1427V0Z",10407,2048],"н":["M868 685V437H287V685ZM393 1118V0H90V1118ZM1066 1118V0H765V1118Z",7338,2048],"о":["M597 -21Q426 -21 302 51Q178 123 111 253Q44 383 44 555Q44 728 111 858Q178 987 302 1060Q426 1132 597 1132Q768 1132 892 1060Q1016 987 1082 858Q1149 728 1149 555Q1149 383 1082 253Q1016 123 892 51Q768 -21 597 -21ZM598 226Q673 226 723 268Q774 311 799 385Q825 460 825 556Q825 653 799 727Q774 801 723 843Q673 885 598 885Q523 885 472 843Q420 801 395 727Q369 653 369 556Q369 460 395 385Q420 311 472 268Q523 226 598 226Z",5407,2048],"п":["M90 0V1118H1072V0H769V868H389V0Z",5939,2048],"р":["M90 -418V1118H403V928H417Q438 975 477 1023Q516 1070 579 1101Q642 1132 734 1132Q856 1132 958 1069Q1061 1006 1123 878Q1185 751 1185 557Q1185 370 1125 242Q1065 114 962 48Q860 -18 733 -18Q644 -18 581 12Q519 42 479 87Q438 132 417 180H408V-418ZM630 235Q704 235 755 276Q805 317 832 390Q858 463 858 558Q858 654 832 726Q806 798 755 839Q705 879 630 879Q557 879 506 840Q455 801 428 729Q401 656 401 558Q401 461 428 388Q455 316 506 275Q558 235 630 235Z",7194,2048],"с":["M597 -21Q424 -21 300 52Q176 125 110 255Q44 384 44 555Q44 726 111 856Q178 986 301 1059Q425 1132 596 1132Q744 1132 855 1078Q966 1025 1030 927Q1094 830 1099 699H799Q791 755 766 797Q740 839 698 862Q657 885 600 885Q530 885 479 847Q427 809 398 736Q369 663 369 558Q369 453 397 379Q426 304 478 265Q530 226 600 226Q679 226 733 276Q787 327 799 416H1099Q1093 285 1030 187Q968 88 858 33Q747 -21 597 -21Z",5397,2048],"т":["M31 868V1118H1049V868H691V0H387V868Z",4273,2048],"у":["M285 -418Q225 -419 173 -410Q120 -401 85 -386L157 -149L167 -152Q244 -175 300 -163Q355 -152 383 -79L399 -34L0 1118H335L561 302H573L801 1118H1138L707 -118Q676 -209 622 -276Q569 -344 486 -381Q404 -418 285 -418Z",6234,2048],"ш":["M90 1118H393V251H701V1118H1005V251H1313V1118H1618V0H90Z",8761,2048],"ы":["M286 777H622Q845 778 970 672Q1095 565 1096 387Q1096 271 1039 184Q982 97 876 48Q770 0 622 0H90V1118H393V250H622Q697 250 746 287Q795 325 796 385Q795 449 746 489Q697 529 622 528H286ZM1212 0V1118H1531V0Z",8726,2048],"ь":["M286 777H622Q845 778 970 672Q1095 565 1096 387Q1096 271 1039 184Q982 97 876 48Q770 0 622 0H90V1118H393V250H622Q697 250 746 287Q795 325 796 385Q795 449 746 489Q697 529 622 528H286Z",5853,2048],"я":["M742 0V869H539Q454 868 411 829Q368 790 369 739Q368 686 410 649Q453 612 537 611H850V400H537Q391 400 285 444Q179 487 122 566Q64 645 65 749Q64 858 122 941Q179 1024 286 1071Q393 1118 539 1118H1040V0ZM35 0 345 584H649L338 0Z",7568,2048]}},"structure":[[0,4.7,367,59.3],[149,0.0,378,38.6],[379,0.0,382,559.1],[0,28.3,99,41.4,106,44.3,111,51.8,115,653.7,112,661.3,106,665.1,0,687.9],[136,247.3,361,253.9,364,555.3],[136,248.3,139,601.7,302,571.4],[6,711.0,249,655.6],[128,713.0,261,679.4],[0,155.5,108,160.2],[0,425.3,112,418.7],[0,552.5,112,538.4],[379,74.7,697,120.0,698,241.7],[719,0.0,985,65.0,1053,63.1,1113,81.4,1113,182.7],[986,65.0,986,167.7],[1053,64.1,1053,171.5],[1113,100.7,1199,122.9,1308,120.0,1309,394.2],[1200,122.9,1200,186.5],[1308,128.7,1909,106.5,1910,96.8,1978,94.0,1978,438.5],[1981,143.2,1981,456.4],[1980,147.0,1981,40.5,1989,40.5,1989,20.7,2006,18.8,2004,617.8,2015,619.7],[2042,0.9,2041,697.4,2015,620.6,2013,354.8,2040,368.0],[1980,447.0,1907,447.0,1907,135.5],[1905,446.1,1811,443.2],[1308,429.1,1380,432.8],[380,103.6,519,120.0,520,269.7,381,268.8],[562,126.8,674,140.3,675,268.8,563,268.8,562,126.8],[1060,179.0,1121,186.5,1121,334.1,1061,344.5,1060,179.0],[795,0.0,991,33.9,1287,113.3,1325,116.2],[1023,0.0,1327,97.8],[1044,0.0,1327,93.0],[1325,108.4,1467,99.7],[1400,0.0,1559,91.1],[1421,0.0,1565,87.2],[1552,98.8,1979,79.5],[1775,0.0,1820,102.6],[1791,0.0,1828,99.7],[1861,15.1,1972,10.4],[1529,97.8,1529,127.7,1525,127.7,1525,164.9,1534,164.9,1533,127.7,1529,127.7],[1645,97.8,1645,124.8,1641,124.8,1641,164.9,1650,164.9,1649,124.8,1645,124.8],[1308,160.2,1495,154.6,1498,353.9],[1310,167.7,1490,162.1,1490,219.3,1309,220.2],[1311,226.8,1491,224.0,1492,345.4],[1521,287.5,1521,153.6,1688,151.8,1688,323.9],[1532,351.1,1532,218.4,1677,216.5,1677,288.4],[1544,213.7,1544.7,207.1,1547,200.7,1550.6,194.6,1555.5,189.0,1561.7,183.9,1568.9,179.6,1577,176.1,1585.7,173.6,1595,172.0,1604.5,171.5,1614,171.9,1623.2,173.4,1632.1,175.9,1640.2,179.2,1647.6,183.5,1653.8,188.3,1658.9,194.0,1662.7,200.0,1665.1,206.4,1666,212.9],[1713,324.8,1714,148.0,1908,144.1],[1726,320.1,1726,155.5,1905,151.8,1905,398.9],[1727,213.7,1906,209.9],[1727,221.2,1907,218.4],[1554,218.4,1554,301.5,1549,309.9,1550,313.6,1558,317.3,1558,348.2],[1582,218.4,1582,299.6,1589,309.9,1586,314.5,1581,318.3,1581,335.1],[1549,310.8,1587,309.9]],"details":[[0,39.6,99,51.8,107,54.6,112,657.5],[136,253.9,353,259.5,362,254.8],[136,608.3,295,577.0],[1,368.9,110,366.1],[0,206.2,96,206.2],[3,4.7,3,28.3],[28,9.4,28,31.1],[54,13.2,54,33.9],[78,17.0,78,37.7],[103,20.7,103,41.4],[127,24.5,133,687.0],[150,28.3,152,243.6],[171,32.0,172,244.5],[193,34.9,194,244.5],[213,37.7,214,245.5],[234,40.5,235,246.4],[254,43.3,255,246.4],[273,46.2,274,246.4],[292,49.0,294,247.3],[311,51.8,313,247.3],[328,54.6,329,248.3],[347,56.5,348,250.1],[365,36.7,368,558.1],[6,691.4,7,710.6],[33,685.5,34,704.5],[58,680.0,59,699.1],[81,675.0,82,694.0],[106,669.5,107,688.5],[156,605.8,157,677.6],[177,602.0,178,673.0],[198,598.3,199,668.4],[219,594.5,220,663.8],[238,591.1,239,659.7],[257,587.6,258,634.8],[276,584.2,277,634.8],[1908,438.5,1979,439.4],[2046,578.9,2082,644.3],[1973,178.0,1973,392.4],[1998,117.1,1999,589.4],[1907,413.9,1843,413.0],[2042,581.8,2083,582.7],[562,126.8,551,125.8,551,254.8],[1053,179.9,1060,179.0],[1055,179.9,1055,343.5],[1082,238.0,1078,223.1,1082,209.9,1087,202.4,1097,207.1,1102,216.5,1099,241.7,1097,238.9,1100,267.9,1118,288.4],[1084,251.1,1087,262.3,1094,264.1,1097,256.7],[1085,262.3,1081,270.7,1063,282.8],[1082,267.9,1089,287.5,1081,299.6,1091,326.7,1104,282.8],[1163,0.0,1186,11.3,1204,18.8,1210,16.0,1211,30.1,1220,33.0,1234,33.0,1242,39.6,1264,49.0,1297,54.6,1304,50.9,1309,43.3,1309,30.1,1301,19.8,1309,17.9,1369,13.2],[1243,31.1,1245,14.1,1256,6.6,1280,4.7,1348,2.8],[1333,64.1,1338,39.6,1349,29.2,1364,26.4,1442,29.2],[1357,64.1,1360,47.1,1368,45.2,1444,47.1],[1502,0.0,1540,17.9,1572,40.5,1602,40.5,1780,31.1],[1578,0.0,1594,15.1,1600,38.6],[1611,10.4,1665,5.7,1719,2.8],[1818,3.8,1857,4.7,1868,49.9],[1780,40.5,1787,44.3,1794,47.1],[1553,0.0,1553,60.3,1540,62.2,1549,72.7,1565,73.7,1558,61.2,1553,60.3],[1418,89.1,1458,103.6],[1729,71.8,1735,95.9],[1023,5.7,1011.2,24.5,1004.3,20.7,1015,2.8,1023,5.7],[1080,24.5,1070.2,43.3,1064.4,39.6,1073.3,21.7,1080,24.5],[1120,36.7,1110.2,55.6,1104.4,51.8,1113.3,33.9,1120,36.7],[1161,51.8,1150.2,70.8,1143.8,66.9,1153.6,49.0,1161,51.8],[1196,62.2,1187.2,81.4,1182,77.5,1190,59.3,1196,62.2],[1232,72.7,1224.2,92.0,1219.5,88.2,1226.6,69.8,1232,72.7],[1265,85.3,1258.1,104.6,1254.1,100.7,1260.3,82.4,1265,85.3],[1297,97.8,1290.1,117.1,1286.1,113.3,1292.3,94.9,1297,97.8],[1322,105.5,1316.1,124.8,1312.6,121.0,1318,102.6,1322,105.5],[1445,32.0,1436.2,50.9,1431,47.1,1439,29.2,1445,32.0],[1517,79.5,1509.2,98.8,1504.5,94.9,1511.6,76.6,1517,79.5],[1537,89.1,1529.2,108.4,1524.5,104.6,1531.6,86.2,1537,89.1],[1309,124.8,1309,135.5,1317,135.5,1317,124.8],[1337,123.9,1337,134.5,1345,134.5,1345,123.9],[1371,122.7,1371,133.3,1379,133.3,1379,122.7],[1407,121.6,1407,132.2,1415,132.2,1415,121.6],[1442,120.3,1442,130.9,1450,130.9,1450,120.3],[1739,110.4,1739,121.0,1747,121.0,1747,110.4],[1774,109.1,1774,119.7,1782,119.7,1782,109.1],[1814,107.8,1814,118.4,1822,118.4,1822,107.8],[1855,106.4,1855,117.0,1863,117.0,1863,106.4],[1892,105.1,1892,115.8,1900,115.8,1900,105.1],[970,9.4,968.8,12.2,965.5,14.3,961,15.1,956.5,14.3,953.2,12.2,952,9.4,953.2,6.6,956.5,4.5,961,3.8,965.5,4.5,968.8,6.6,970,9.4],[1459,55.6,1458.1,57.9,1455.5,59.6,1452,60.3,1448.5,59.6,1445.9,57.9,1445,55.6,1445.9,53.2,1448.5,51.5,1452,50.9,1455.5,51.5,1458.1,53.2,1459,55.6],[1474,63.1,1473.1,66.0,1470.5,68.1,1467,68.9,1463.5,68.1,1460.9,66.0,1460,63.1,1460.9,60.3,1463.5,58.2,1467,57.5,1470.5,58.2,1473.1,60.3,1474,63.1],[1555,105.5,1554.2,107.5,1552,108.9,1549,109.4,1546,108.9,1543.8,107.5,1543,105.5,1543.8,103.6,1546,102.2,1549,101.7,1552,102.2,1554.2,103.6,1555,105.5],[1353,64.1,1351.1,65.0,1346,65.7,1339,66.0,1332,65.7,1326.9,65.0,1325,64.1,1326.9,63.1,1332,62.5,1339,62.2,1346,62.5,1351.1,63.1,1353,64.1],[1244,30.1,1241.9,32.0,1236,33.4,1228,33.9,1220,33.4,1214.1,32.0,1212,30.1,1214.1,28.3,1220,26.8,1228,26.4,1236,26.8,1241.9,28.3,1244,30.1],[1308,150.8,1498,146.1],[1337,166.8,1337,219.3],[1389,164.9,1389,218.4],[1441,164.0,1441,217.4],[1339,228.7,1339,318.3],[1389,225.9,1389,251.1],[1486,224.0,1486,336.0],[1726,148.0,1908,144.1],[1782,154.6,1782,213.7],[1841,154.6,1841,210.9],[1902,152.7,1902,210.9],[1903,220.2,1903,398.0],[1780,220.2,1780,240.8],[1677,219.3,1676,292.1],[1636,218.4,1636,318.3],[1598,230.5,1676,229.6],[1637,253.9,1676,253.9],[1544,211.8,1666,209.9],[1559,211.8,1560,207.3,1562.8,203.1,1567.5,199.1,1573.7,195.9,1581.3,193.1,1589.8,191.3,1598.9,190.3,1608.3,190.3,1617.5,191.3,1626,192.9,1633.7,195.6,1640,198.9,1644.8,202.7,1647.9,207.0,1649,211.4],[1582,211.8,1583.1,207.8,1586.3,204.1,1591.4,201.2,1597.7,199.3,1604.8,198.7,1611.9,199.2,1618.3,201.1,1623.4,203.9,1626.8,207.6,1628,211.6],[1555,191.2,1580,210.9],[1578,177.1,1594,200.5],[1605,171.5,1605,197.7],[1633,177.1,1617,199.6],[1654,192.1,1628,210.9],[1559,322.0,1580,322.9],[1511,353.9,1511,288.4,1526,288.4,1526,352.0],[1667,321.1,1667,288.4,1678,288.4,1678,321.1],[1810,491.4,1985,492.3],[1816,545.9,1997,550.6],[1778,616.8,2006,631.0],[1727,685.1,2035,709.0],[1827,447.0,1862,690.8],[1930,449.8,1984,706.0],[1208,666.1,1403,686.0],[1211,625.3,1401,640.5],[1337,516.8,1234,668.0],[1207,546.8,1399,555.3],[475,652.8,560,657.5,724,608.3],[476,604.5,546,589.4],[481,709.0,567,675.6],[621,712.0,742,667.0],[392,392.4,770,361.4],[394,471.6,769,423.4],[392,546.8,545,523.4],[769,315.5,769,357.6],[769,372.7,769,419.6],[769,433.8,769,481.0],[1410.5,376.0,1414.7,678.0],[1684.2,377.9,1686.6,687.0],[1414.7,678.4,1426.6,669.4,1484.5,673.0],[1484.5,667.0,1484.5,673.0,1685.8,687.2,1676.8,706.3,1403.0,688.0,1403.0,694.4,1676.8,714.4,1676.8,706.3],[1484.6,490.7,1484.6,496.6],[1715.6,498.0,1715.6,505.0,1760.1,461.0,1760.3,597.7,1716.0,681.7],[1571.7,386.7,1684.3,388.4],[1694.1,388.5,1718.2,388.9,1718.3,419.2,1770.0,419.9,1769.9,452.2,1750.7,452.1],[1474.2,411.3,1510.1,398.9],[1575.7,408.6,1684.1,409.7],[1694.0,409.7,1712.2,395.2,1712.5,437.9,1750.5,438.7,1750.7,470.3,1722.1,497.9],[1722.2,464.9,1750.5,438.7],[1716.5,517.1,1734.7,497.7,1736.0,639.4],[1717.0,560.0,1727.7,546.0,1728.6,662.0],[1735.1,537.0,1759.4,503.1],[1735.2,590.1,1760.1,550.0],[700,127.7,775,124.8,781,127.7],[779,130.6,779,475.3],[835,147.0,902,145.1],[906,146.1,906,481.9],[956,154.6,962,154.6,961,353.9],[1171,184.6,1172,326.7],[705,186.5,768,190.2],[790,192.1,854,196.8],[913,207.1,952,209.9],[969,207.1,1017,208.0],[1125,221.2,1166,224.0],[1178,224.0,1229,229.6],[869,249.2,901,249.2],[913,250.1,947,249.2],[870,285.6,898,284.7],[913,284.7,948,284.7],[914,315.5,951,315.5],[1304,443.2,1368,441.3],[1303,464.0,1358,463.1],[1361,456.4,1398,456.4],[1339,416.8,1325,487.6],[1369,418.7,1354,492.3],[1796,485.7,1796,526.2],[1806,435.7,1807,489.5],[773,477.2,776,563.8],[804,553.4,805,566.6],[884,614.9,1034,622.5],[1049,622.5,1112,625.3],[1122,626.3,1168,629.1],[1165,608.3,1196,596.9],[555,588.4,577,696.5],[139,538.4,196,541.2,246,524.3],[139,551.5,196,554.4,246,537.5],[139,564.7,196,567.6,246,550.6],[139,578.0,196,580.8,246,563.8],[250,566.6,299,569.5,334,558.1],[152,494.2,160,487.6,181,486.7,192,495.2],[254,529.9,263,522.4,276,522.4,278,527.1],[298,586.5,306,591.2,316,592.2,322,585.6,327,583.7,334,588.4],[339,586.5,347,591.2,357,592.2,363,585.6,368,583.7,375,588.4],[380,586.5,388,591.2,398,592.2,404,585.6,409,583.7,416,588.4],[421,586.5,429,591.2,439,592.2,445,585.6,450,583.7,457,588.4],[306,609.2,314,614.0,324,614.9,330,608.3,335,606.4,342,611.1],[347,609.2,355,614.0,365,614.9,371,608.3,376,606.4,383,611.1],[388,609.2,396,614.0,406,614.9,412,608.3,417,606.4,424,611.1],[429,609.2,437,614.0,447,614.9,453,608.3,458,606.4,465,611.1],[298,632.0,306,636.7,316,637.6,322,631.0,327,629.1,334,633.9],[339,632.0,347,636.7,357,637.6,363,631.0,368,629.1,375,633.9],[380,632.0,388,636.7,398,637.6,404,631.0,409,629.1,416,633.9],[421,632.0,429,636.7,439,637.6,445,631.0,450,629.1,457,633.9],[1366.9,249.4,1366.9,244.8,1362.7,233.3,1363.5,228.8,1367.8,225.7,1375.4,224.9,1380.5,228.8,1381.4,233.3,1378,244.8,1377.1,248.6],[1365.2,247.1,1349.9,251.0,1344.8,253.2,1340.6,267.0,1338.9,283.8,1341.4,304.5,1344,312.2,1347.4,311.5,1345.7,290.7,1348.2,270.1,1352.5,283.1,1349.9,300.0,1372.9,301.5,1391.6,300.0,1389.9,283.1,1394.1,268.5,1396.7,279.3,1396.7,302.2,1401.8,309.9,1405.2,286.2,1403.5,261.7,1400.1,254.1,1395,251.0,1378.8,247.1,1365.2,247.1],[1355,251.0,1365.2,255.5,1372,256.3,1382.2,254.8,1389,251.0],[1350.8,300.0,1346.5,323.7,1357.6,323.7,1366.1,303.8,1380.5,305.3,1389,324.4,1395,324.4,1391.6,300.0],[1435.5,249.7,1435.5,244.6,1430.9,232.2,1431.8,227.3,1436.4,223.9,1444.7,223.1,1450.2,227.3,1451.1,232.2,1447.4,244.6,1446.5,248.8],[1433.6,247.1,1417.1,251.3,1411.6,253.8,1407,268.8,1405.1,287.0,1407.9,309.5,1410.6,317.8,1414.3,317.0,1412.5,294.5,1415.2,272.1,1419.8,286.2,1417.1,304.5,1441.9,306.1,1462.2,304.5,1460.3,286.2,1464.9,270.4,1467.7,282.1,1467.7,307.0,1473.2,315.3,1476.9,289.5,1475,262.9,1471.4,254.6,1465.8,251.3,1448.4,247.1,1433.6,247.1],[1422.6,251.3,1433.6,256.3,1441,257.1,1452,255.5,1459.4,251.3],[1418,304.5,1413.4,330.2,1425.4,330.2,1434.6,308.7,1450.2,310.3,1459.4,331.1,1465.8,331.1,1462.2,304.5],[1760,245.5,1760,239.9,1755,225.9,1756,220.2,1761,216.5,1770,215.6,1776,220.2,1777,225.9,1773,239.9,1772,244.5],[1758,242.7,1740,247.3,1734,250.1,1729,266.9,1727,287.5,1730,312.7,1733,322.0,1737,321.1,1735,295.9,1738,270.7,1743,286.5,1740,307.1,1767,308.9,1789,307.1,1787,286.5,1792,268.8,1795,281.9,1795,309.9,1801,319.2,1805,290.3,1803,260.4,1799,251.1,1793,247.3,1774,242.7,1758,242.7],[1746,247.3,1758,252.9,1766,253.9,1778,252.0,1786,247.3],[1741,307.1,1736,336.0,1749,336.0,1759,311.7,1776,313.6,1786,336.9,1793,336.9,1789,307.1],[1852,244.5,1852,238.9,1847,224.9,1848,219.3,1853,215.6,1862,214.6,1868,219.3,1869,224.9,1865,238.9,1864,243.6],[1850,241.7,1832,246.4,1826,249.2,1821,266.0,1819,286.5,1822,311.7,1825,321.1,1829,320.1,1827,294.9,1830,269.7,1835,285.6,1832,306.1,1859,308.0,1881,306.1,1879,285.6,1884,267.9,1887,280.9,1887,308.9,1893,318.3,1897,289.3,1895,259.5,1891,250.1,1885,246.4,1866,241.7,1850,241.7],[1838,246.4,1850,252.0,1858,252.9,1870,251.1,1878,246.4],[1830,389.6,1834,395.2,1833,403.6,1842,403.6,1843,390.5],[1873,389.6,1874,402.7,1889,402.7,1886,397.1,1881,392.4],[56.8,212.7,63.2,216.5,60,221.2,45.6,225.2,24.8,231.3,16,251.6,12,270.9,25.6,273.0,34.4,264.9,38.4,247.6,34.4,290.3,36,323.9,80.8,322.8,81.6,291.3,80.8,252.7,89.6,272.0,104.8,269.9,102.4,245.6,92.8,231.3,74.4,225.2,60,222.1],[43.2,228.2,49.6,236.4,60,232.3,70.4,236.4,76.8,228.2],[45.6,232.3,57.6,244.5,56.8,269.9,58.4,319.8],[778.7,194.0,783.3,197.7,781,202.4,770.6,206.9,755.5,214.0,749.1,237.3,746.2,259.5,756.1,261.8,762.4,252.5,765.3,232.7,762.4,281.7,763.6,320.1,796.1,319.0,796.7,282.8,796.1,238.5,802.5,260.7,813.5,258.3,811.7,230.3,804.8,214.0,791.4,206.9,781,203.4],[768.8,210.4,773.5,219.8,781,215.1,788.5,219.8,793.2,210.4],[770.6,215.1,779.3,229.1,778.7,258.3,779.8,315.5],[840.1,194.0,843.9,197.7,842,202.4,833.4,206.7,820.9,213.5,815.6,235.9,813.2,257.2,821.4,259.5,826.6,250.5,829,231.5,826.6,278.5,827.6,315.5,854.5,314.3,855,279.6,854.5,237.1,859.8,258.3,868.9,256.1,867.4,229.2,861.7,213.5,850.6,206.7,842,203.4],[831.9,210.1,835.8,219.1,842,214.6,848.2,219.1,852.1,210.1],[833.4,214.6,840.6,228.1,840.1,256.1,841,311.0],[979.3,209.0,982.7,212.7,981,217.4,973.4,221.3,962.5,227.1,957.9,246.3,955.8,264.5,962.9,266.5,967.6,258.8,969.7,242.5,967.6,282.8,968.4,314.5,991.9,313.6,992.3,283.7,991.9,247.2,996.5,265.5,1004.5,263.6,1003.3,240.5,998.2,227.1,988.6,221.3,981,218.4],[972.2,224.2,975.5,231.8,981,228.0,986.5,231.8,989.8,224.2],[973.4,228.0,979.7,239.6,979.3,263.6,980.2,310.7],[1010.2,209.9,1013.8,213.7,1012,218.4,1003.7,222.1,991.8,227.6,986.7,246.1,984.4,263.7,992.2,265.5,997.3,258.2,999.6,242.5,997.3,281.2,998.2,311.7,1024,310.8,1024.4,282.1,1024,247.1,1029,264.6,1037.8,262.7,1036.4,240.6,1030.9,227.6,1020.3,222.1,1012,219.3],[1002.3,224.8,1006,232.3,1012,228.6,1018,232.3,1021.7,224.8],[1003.7,228.6,1010.6,239.7,1010.2,262.7,1011.1,308.0],[1140.5,220.2,1143.5,224.0,1142,228.7,1135.2,231.8,1125.3,236.4,1121.1,251.5,1119.2,265.9,1125.7,267.4,1129.8,261.3,1131.7,248.5,1129.8,280.3,1130.6,305.2,1151.9,304.5,1152.3,281.0,1151.9,252.3,1156.1,266.7,1163.3,265.2,1162.1,247.0,1157.6,236.4,1148.8,231.8,1142,229.6],[1134,234.2,1137.1,240.1,1142,237.2,1146.9,240.1,1150,234.2],[1218.7,225.9,1221.3,229.6,1220,234.3,1214.2,237.3,1205.9,241.5,1202.4,255.7,1200.8,269.3,1206.2,270.7,1209.8,265.0,1211.4,252.9,1209.8,282.7,1210.4,306.1,1228.3,305.4,1228.6,283.5,1228.3,256.5,1231.8,269.9,1237.9,268.5,1237,251.5,1233.1,241.5,1225.8,237.3,1220,235.2],[1213.3,239.5,1215.8,245.1,1220,242.3,1224.2,245.1,1226.7,239.5],[1239.8,340.7,1244.2,344.5,1242,349.2,1231.9,353.7,1217.4,360.9,1211.2,385.0,1208.4,407.8,1217.9,410.2,1224.1,400.6,1226.9,380.2,1224.1,430.8,1225.2,470.6,1256.6,469.4,1257.1,431.9,1256.6,386.2,1262.7,409.0,1273.4,406.6,1271.7,377.8,1265,360.9,1252.1,353.7,1242,350.1],[1230.2,357.4,1234.7,367.0,1242,362.2,1249.3,367.0,1253.8,357.4],[1231.9,362.2,1240.3,376.6,1239.8,406.6,1240.9,465.8],[1270.9,343.5,1275.1,347.3,1273,352.0,1263.5,356.7,1249.7,364.1,1243.9,388.9,1241.2,412.4,1250.2,414.9,1256,404.9,1258.7,383.9,1256,436.0,1257.1,477.2,1286.8,476.0,1287.3,437.4,1286.8,390.1,1292.6,413.7,1302.7,411.1,1301.1,381.5,1294.7,364.1,1282.5,356.7,1273,352.9],[1261.9,360.4,1266.1,370.3,1273,365.4,1279.9,370.3,1284.1,360.4],[1263.5,365.4,1271.4,380.2,1270.9,411.1,1271.9,472.2],[1382.4,324.8,1387.6,328.5,1385,333.2,1373.3,336.6,1356.4,341.6,1349.3,358.1,1346,373.8,1357.1,375.5,1364.2,368.9,1367.5,354.8,1364.2,389.6,1365.5,416.8,1401.9,415.9,1402.6,390.3,1401.9,359.0,1409.1,374.7,1421.4,373.1,1419.5,353.1,1411.7,341.6,1396.7,336.6,1385,334.1],[1371.4,339.1,1376.6,345.7,1385,342.4,1393.5,345.7,1398.7,339.1],[1766.8,343.5,1771.2,347.3,1769,352.0,1758.9,357.0,1744.4,365.1,1738.2,391.9,1735.4,417.3,1744.9,420.1,1751.1,409.3,1753.9,386.6,1751.1,443.0,1752.2,487.6,1783.6,486.3,1784.1,444.4,1783.6,393.2,1789.7,418.8,1800.4,416.0,1798.7,383.8,1792,365.1,1779.1,357.0,1769,352.9],[1757.2,361.0,1761.7,371.8,1769,366.4,1776.3,371.8,1780.8,361.0],[1758.9,366.4,1767.3,382.5,1766.8,416.0,1767.9,482.2],[810.9,340.7,815.1,344.5,813,349.2,803.6,353.5,790.1,360.2,784.4,382.5,781.8,403.7,790.6,406.0,796.4,397.1,799,378.1,796.4,425.0,797.4,462.1,826.5,461.0,827,426.1,826.5,383.7,832.2,404.8,842.1,402.6,840.6,375.9,834.3,360.2,822.4,353.5,813,350.1],[802.1,356.8,806.2,365.8,813,361.3,819.8,365.8,823.9,356.8],[803.6,361.3,811.4,374.8,810.9,402.6,812,457.6],[152,329.5,153,336.9,156.1,341.6,160.3,353.9,164.2,492.3,153,494.2],[161,330.0,162,337.5,165.1,342.2,169.3,354.4,173.2,495.7,162,497.6],[170,328.4,171,335.9,174.1,340.6,178.3,352.8,182.2,497.0,171,498.8],[179,331.0,180,338.4,183.1,343.2,187.3,355.4,191.2,493.8,180,495.7],[188,327.5,189,335.0,192.1,339.7,196.3,351.9,200.2,493.2,189,495.1],[197,331.9,198,339.4,201.1,344.1,205.3,356.3,209.2,500.4,198,502.3],[206,326.7,207,334.1,210.1,338.8,214.3,351.1,218.2,489.5,207,491.4],[215,332.5,216,340.0,219.1,344.8,223.3,357.0,227.2,498.3,216,500.2],[224,326.1,225,333.6,228.1,338.3,232.3,350.5,236.2,494.6,225,496.5],[233,333.0,234,340.5,237.1,345.2,241.3,357.5,245.2,495.9,234,497.8],[242,325.7,243,333.2,246.1,337.9,250.3,350.1,254.2,491.4,243,493.3],[733,197.7,734,205.2,737.5,209.9,742.2,222.1,746.5,301.5,734,303.3],[743,198.3,744,205.8,747.5,210.5,752.2,222.7,756.5,304.8,744,306.7],[753,196.7,754,204.2,757.5,208.9,762.2,221.1,766.5,306.0,754,307.9],[763,199.2,764,206.7,767.5,211.4,772.2,223.6,776.5,303.0,764,304.8],[801,194.9,802,202.4,805.1,207.1,809.3,219.3,813.2,308.0,802,309.9],[810,195.5,811,203.0,814.1,207.7,818.3,219.9,822.2,311.4,811,313.2],[819,193.9,820,201.4,823.1,206.1,827.3,218.3,831.2,312.6,820,314.4],[859,194.9,860,202.4,862.2,207.1,865.4,219.3,868.5,312.7,860,314.5],[866,195.5,867,203.0,869.2,207.7,872.4,219.9,875.5,316.0,867,317.9],[928,209.9,929,217.4,932.1,222.1,936.3,234.3,940.2,260.4,929,262.3],[937,210.5,938,218.0,941.1,222.7,945.3,234.8,949.2,263.8,938,265.6],[946,208.9,947,216.4,950.1,221.1,954.3,233.2,958.2,265.0,947,266.8],[1184,227.7,1185,235.2,1186.7,239.9,1189.5,252.0,1192.1,301.5,1185,303.3],[1190,228.3,1191,235.8,1192.7,240.4,1195.5,252.6,1198.1,304.8,1191,306.7],[1196,226.7,1197,234.2,1198.7,238.8,1201.5,251.0,1204.1,306.0,1197,307.9],[833,345.4,834,352.9,836.6,357.6,840.4,369.9,843.8,448.9,834,450.8],[841,346.0,842,353.5,844.6,358.2,848.4,370.4,851.8,452.3,842,454.2],[849,344.4,850,351.9,852.6,356.6,856.4,368.8,859.8,453.5,850,455.4],[857,346.9,858,354.4,860.6,359.2,864.4,371.4,867.8,450.4,858,452.3],[865,343.4,866,351.0,868.6,355.7,872.4,367.9,875.8,449.7,866,451.6],[873,347.9,874,355.4,876.6,360.1,880.4,372.3,883.8,457.0,874,458.9],[881,342.6,882,350.1,884.6,354.8,888.4,367.1,891.8,446.1,882,447.9],[1061,365.2,1062,372.7,1065.5,377.4,1070.2,389.6,1074.5,481.9,1062,483.8],[1071,365.7,1072,373.2,1075.5,377.9,1080.2,390.1,1084.5,485.3,1072,487.2],[1081,364.1,1082,371.7,1085.5,376.3,1090.2,388.5,1094.5,486.6,1082,488.5],[1091,366.7,1092,374.2,1095.5,378.9,1100.2,391.1,1104.5,483.5,1092,485.3],[1101,363.2,1102,370.7,1105.5,375.4,1110.2,387.6,1114.5,482.8,1102,484.7],[1111,367.6,1112,375.1,1115.5,379.8,1120.2,392.0,1124.5,490.1,1112,492.0],[1121,362.4,1122,369.9,1125.5,374.6,1130.2,386.8,1134.5,479.1,1122,481.0],[1145,346.4,1146,353.9,1149.1,358.6,1153.3,370.8,1157.2,501.8,1146,503.6],[1154,346.9,1155,354.4,1158.1,359.2,1162.3,371.4,1166.2,505.1,1155,507.0],[1163,345.3,1164,352.8,1167.1,357.6,1171.3,369.8,1175.2,506.4,1164,508.2],[1172,347.9,1173,355.4,1176.1,360.1,1180.3,372.3,1184.2,503.3,1173,505.1],[1181,344.4,1182,351.9,1185.1,356.6,1189.3,368.8,1193.2,502.6,1182,504.5],[1190,348.8,1191,356.3,1194.1,361.0,1198.3,373.2,1202.2,509.8,1191,511.7],[1199,343.5,1200,351.1,1203.1,355.8,1207.3,368.0,1211.2,498.9,1200,500.8],[1208,349.5,1209,357.0,1212.1,361.7,1216.3,373.9,1220.2,507.7,1209,509.6],[1401,323.9,1402,331.3,1404.6,336.0,1408.4,348.2,1411.8,363.3,1402,365.2],[1409,324.4,1410,331.9,1412.6,336.6,1416.4,348.8,1419.8,366.7,1410,368.6],[1417,322.8,1418,330.3,1420.6,335.0,1424.4,347.2,1427.8,367.9,1418,369.8],[1425,325.4,1426,332.8,1428.6,337.5,1432.4,349.7,1435.8,364.8,1426,366.7],[1433,321.9,1434,329.4,1436.6,334.0,1440.4,346.3,1443.8,364.1,1434,366.0],[1719,344.5,1720,352.0,1723.1,356.7,1727.3,368.9,1731.2,413.0,1720,414.9],[1728,345.0,1729,352.6,1732.1,357.3,1736.3,369.5,1740.2,416.4,1729,418.3],[1737,343.4,1738,351.0,1741.1,355.7,1745.3,367.9,1749.2,417.6,1738,419.5],[1746,346.0,1747,353.5,1750.1,358.2,1754.3,370.4,1758.2,414.5,1747,416.4],[956,383.0,1047,374.6,1039,491.4,968,486.7,958,383.0],[966,392.4,992,391.4,1007,387.7,1041,383.9],[993,392.4,999,429.1,997,485.7],[1099,377.4,1112,372.7,1113,480.1],[1352,388.6,1361,388.6,1362,397.1],[1416,388.6,1420,420.6],[537,301.5,533,268.8,540,262.3,565,262.3,576,268.8,581,294.9,577,303.3,545,306.1,537,301.5],[540,265.1,539,259.5,545,257.6,556,258.5,563,262.3,572,277.2,574,294.0],[535,368.0,531,335.1,538,328.5,563,328.5,574,335.1,579,361.4,575,369.9,543,372.7,535,368.0],[538,331.3,537,325.7,543,323.9,554,324.8,561,328.5,570,343.5,572,360.5],[533,434.7,529,401.8,536,395.2,561,395.2,572,401.8,577,428.1,573,436.6,541,439.4,533,434.7],[536,398.0,535,392.4,541,390.5,552,391.4,559,395.2,568,410.2,570,427.2],[534,502.7,530,469.7,537,463.1,562,463.1,573,469.7,578,496.1,574,504.6,542,507.4,534,502.7],[537,465.9,536,460.2,542,458.3,553,459.3,560,463.1,569,478.2,571,495.2],[466,298.7,463.1,305.3,455.6,309.3,446.4,309.3,438.9,305.3,436,298.7,438.9,292.0,446.4,288.0,455.6,288.0,463.1,292.0,466,298.7],[462,369.9,459.1,376.5,451.6,380.6,442.4,380.6,434.9,376.5,432,369.9,434.9,363.2,442.4,359.2,451.6,359.2,459.1,363.2,462,369.9],[458,441.3,455.1,448.0,447.6,452.1,438.4,452.1,430.9,448.0,428,441.3,430.9,434.6,438.4,430.6,447.6,430.6,455.1,434.6,458,441.3],[465,514.9,462.1,521.6,454.6,525.6,445.4,525.6,437.9,521.6,435,514.9,437.9,508.2,445.4,504.2,454.6,504.2,462.1,508.2,465,514.9],[684,355.8,681.1,362.4,673.6,366.5,664.4,366.5,656.9,362.4,654,355.8,656.9,349.1,664.4,345.0,673.6,345.0,681.1,349.1,684,355.8],[693,481.0,690.1,487.7,682.6,491.8,673.4,491.8,665.9,487.7,663,481.0,665.9,474.3,673.4,470.2,682.6,470.2,690.1,474.3,693,481.0],[382,307.1,383.7,297.7,391.3,292.1,404,296.8,408.1,293.1,417.4,297.7,424.9,301.5,437.1,304.3,440,308.9,433,311.7,388.4,312.7,382,307.1],[469,302.4,470.8,293.1,478.8,287.5,492.2,292.1,496.5,288.4,506.2,293.1,514.1,296.8,527,299.6,530,304.3,522.7,307.1,475.7,308.0,469,302.4],[586,303.3,588.2,294.0,597.8,288.4,614.1,293.1,619.3,289.3,631.1,294.0,640.8,297.7,656.3,300.5,660,305.2,651.1,308.0,594.1,308.9,586,303.3],[684,300.5,685.3,291.2,690.7,285.6,700,290.3,702.9,286.5,709.6,291.2,715.1,294.9,723.9,297.7,726,302.4,721,305.2,688.6,306.1,684,300.5],[382,383.0,383.6,373.6,390.3,368.0,401.8,372.7,405.4,368.9,413.7,373.6,420.5,377.4,431.4,380.2,434,384.9,427.8,387.7,387.7,388.6,382,383.0],[465,377.4,467,368.0,475.6,362.4,490.1,367.1,494.7,363.3,505.3,368.0,513.8,371.8,527.7,374.6,531,379.2,523.1,382.1,472.3,383.0,465,377.4],[596,366.1,597.6,356.7,604.5,351.1,616.1,355.8,619.9,352.0,628.3,356.7,635.2,360.5,646.4,363.3,649,368.0,642.6,370.8,601.8,371.8,596,366.1],[685,362.4,686.7,352.9,694.3,347.3,707,352.0,711.1,348.2,720.4,352.9,727.9,356.7,740.1,359.5,743,364.2,736,367.1,691.4,368.0,685,362.4],[382,456.4,383.7,447.0,390.8,441.3,402.9,446.1,406.8,442.3,415.6,447.0,422.7,450.8,434.3,453.6,437,458.3,430.4,461.2,388.1,462.1,382,456.4],[480,445.1,482,435.7,490.4,430.0,504.7,434.7,509.3,430.9,519.7,435.7,528.1,439.4,541.8,442.3,545,447.0,537.2,449.8,487.2,450.8,480,445.1],[591,431.9,593.1,422.4,602.2,416.8,617.6,421.5,622.5,417.7,633.7,422.4,642.8,426.2,657.5,429.1,661,433.8,652.6,436.6,598.7,437.6,591,431.9],[670,421.5,672,412.1,680.7,406.4,695.5,411.1,700.2,407.4,710.9,412.1,719.6,415.8,733.7,418.7,737,423.4,729,426.2,677.4,427.2,670,421.5],[383,529.9,384.6,520.5,391.3,514.9,402.8,519.6,406.4,515.8,414.7,520.5,421.5,524.3,432.4,527.1,435,531.8,428.8,534.6,388.7,535.6,383,529.9],[603,496.1,604.7,486.7,612.1,481.0,624.7,485.7,628.7,481.9,637.8,486.7,645.2,490.4,657.2,493.3,660,498.0,653.2,500.8,609.3,501.8,603,496.1],[696,481.0,697.5,471.6,704,465.9,715,470.6,718.5,466.8,726.5,471.6,733,475.3,743.5,478.2,746,482.9,740,485.7,701.5,486.7,696,481.0],[674,239.9,727,238.0,734,303.3,720,303.3],[729,297.7,693,294.9],[877,306.1,904,305.2],[559,556.2,582,557.2,624.3,555.8,638.7,557.2,648.3,551.5,652.1,545.9],[563.9,548.7,587,549.7,629.2,548.3,643.6,549.7,653.2,544.0,657.1,538.4],[558.6,541.2,581.6,542.2,623.9,540.7,638.3,542.2,647.9,536.5,651.7,530.9],[561.8,533.7,584.8,534.6,627.1,533.2,641.5,534.6,651.1,529.0,654.9,523.4],[568.2,526.2,591.2,527.1,633.4,525.7,647.8,527.1,657.4,521.5,661.3,515.8],[559,526.2,601.2,504.6,649.2,499.9,668.4,504.6,633.9,524.3,605.1,523.4,592.6,528.1,559,526.2],[649,560.0,674.2,560.9,720.4,559.5,736.2,560.9,746.7,555.3,750.9,549.7],[653.9,552.5,679.1,553.4,725.3,552.0,741.1,553.4,751.6,547.8,755.8,542.2],[648.6,545.0,673.8,545.9,720,544.5,735.7,545.9,746.2,540.3,750.4,534.6],[651.8,537.5,677,538.4,723.2,537.0,738.9,538.4,749.4,532.8,753.6,527.1],[658.2,529.9,683.4,530.9,729.6,529.5,745.3,530.9,755.8,525.2,760,519.6],[649,529.9,695.2,508.3,747.7,503.6,768.7,508.3,730.9,528.1,699.4,527.1,685.8,531.8,649,529.9],[834,564.7,854.4,565.7,891.8,564.3,904.6,565.7,913.1,560.0,916.5,554.4],[838.9,557.2,859.3,558.1,896.7,556.7,909.5,558.1,918,552.5,921.4,546.8],[833.6,549.7,854,550.6,891.4,549.2,904.1,550.6,912.6,545.0,916,539.3],[836.8,542.2,857.2,543.1,894.6,541.7,907.3,543.1,915.8,537.5,919.2,531.8],[843.2,534.6,863.6,535.6,901,534.2,913.7,535.6,922.2,529.9,925.6,524.3],[834,534.6,871.4,513.0,913.9,508.3,930.9,513.0,900.3,532.8,874.8,531.8,863.8,536.5,834,534.6],[921,569.5,944,570.4,986.3,569.0,1000.7,570.4,1010.3,564.7,1014.1,559.1],[925.9,561.9,949,562.8,991.2,561.4,1005.6,562.8,1015.2,557.2,1019.1,551.5],[920.6,554.4,943.6,555.3,985.9,553.9,1000.3,555.3,1009.9,549.7,1013.7,544.0],[923.8,546.8,946.8,547.8,989.1,546.4,1003.5,547.8,1013.1,542.2,1016.9,536.5],[930.2,539.3,953.2,540.3,995.4,538.9,1009.8,540.3,1019.4,534.6,1023.3,529.0],[921,539.3,963.2,517.7,1011.2,513.0,1030.4,517.7,995.9,537.5,967.1,536.5,954.6,541.2,921,539.3],[1024,575.2,1043.9,576.1,1080.4,574.7,1092.9,576.1,1101.2,570.4,1104.5,564.7],[1028.9,567.6,1048.9,568.5,1085.4,567.1,1097.8,568.5,1106.1,562.8,1109.4,557.2],[1023.6,560.0,1043.5,560.9,1080,559.5,1092.5,560.9,1100.8,555.3,1104.1,549.7],[1026.8,552.5,1046.7,553.4,1083.2,552.0,1095.7,553.4,1104,547.8,1107.3,542.2],[1033.2,545.0,1053.1,545.9,1089.6,544.5,1102,545.9,1110.3,540.3,1113.7,534.6],[1024,545.0,1060.5,523.4,1102,518.7,1118.6,523.4,1088.7,543.1,1063.8,542.2,1053.1,546.8,1024,545.0],[1107,559.1,1126.2,560.0,1161.4,558.6,1173.4,560.0,1181.4,554.4,1184.6,548.7],[1111.9,551.5,1131.1,552.5,1166.3,551.1,1178.3,552.5,1186.3,546.8,1189.5,541.2],[1106.6,544.0,1125.8,545.0,1161,543.6,1173,545.0,1181,539.3,1184.2,533.7],[1109.8,536.5,1129,537.5,1164.2,536.0,1176.2,537.5,1184.2,531.8,1187.4,526.2],[1116.2,529.0,1135.4,529.9,1170.6,528.5,1182.6,529.9,1190.6,524.3,1193.8,518.7],[1111.3,521.5,1130.5,522.4,1165.7,521.0,1177.7,522.4,1185.7,516.8,1188.9,511.2],[1107,529.0,1142.2,507.4,1182.2,502.7,1198.2,507.4,1169.4,527.1,1145.4,526.2,1135,530.9,1107,529.0]],"furniture":[[381,311.7,769,304.3,769,314.5,382,326.7],[382,388.6,769,360.5,769,371.8,383,404.6],[382,467.8,769,420.6,769,430.9,383,481.9],[382,544.0,756,486.7],[382,559.1,430,560.9,570,532.8],[1377.5,367.8,1718.9,370.3,1718.9,378.3,1377.5,375.4,1377.5,367.8],[1401.0,375.7,1405.0,684.0],[1693.8,378.2,1697.1,702.8,1686.7,702.0],[1474.2,411.1,1663.1,413.9,1663.2,463.7,1684.3,464.0],[1694.7,464.4,1722.2,464.9,1722.2,497.9,1695.3,496.9],[1684.2,496.8,1474.4,490.2,1474.2,411.1],[1477.6,496.4,1684.7,503.9],[1695.0,504.4,1715.5,505.1,1715.7,681.9,1696.5,680.9],[1686.4,680.1,1479.4,666.4,1477.6,496.4],[1427,377.4,1427,433.8,1469,434.7],[1462,420.6,1472,392.4,1485,388.6,1486,375.5],[1523,377.4,1530,409.2],[1524,354.8,1554,352.9,1558,368.0,1531,367.1,1524,354.8],[1593,364.2,1609,356.7,1645,355.8,1658,368.0],[1684,361.4,1694,352.9,1714,353.9,1719,368.0],[1475,396.1,1484,398.9,1508,417.7,1508,426.2,1494,424.3,1474,405.5,1475,396.1],[700,238.9,698,121.9,784,121.0,785,474.4],[705,231.5,704,135.5,771,133.5,772,301.5],[785,138.3,825,144.1,825,200.5],[829,194.0,829,143.2,910,140.3,911,490.4],[838,196.8,838,152.7,900,151.8,901,488.6],[910,150.8,965,148.9,966,366.1],[930,158.3,956,159.3,957,366.1],[966,164.0,991,165.8,1054,162.1,1054,337.9],[992,208.0,992,172.4,1048,170.5,1048,334.1],[1120,183.7,1175,183.7,1176,337.9],[1121,191.2,1166,189.3,1168,336.0],[1176,186.5,1202,187.4,1203,319.2],[1204,194.9,1252,194.0,1254,336.9],[787,325.7,898,324.8],[789,344.5,894,333.2],[970,365.2,1099,343.5,1100,351.1,974,372.7],[1098,336.9,1294,336.0],[1149,523.4,1267,533.7,1279,529.9,1279,478.2],[1271,473.4,1272,528.1],[1567,342.6,1567,336.9,1794,336.0,1794,342.6],[1769,479.1,1770,545.0,1762,544.0],[1302,409.2,1383,404.6,1383,413.0,1302,420.6],[1327,418.7,1327,523.4,1356,503.6,1359,414.9],[1360,418.7,1378,417.7,1366,486.7],[1793,425.3,1843,420.6,1842,430.9,1795,434.7],[1834,432.8,1812,519.6,1811,435.7],[559,556.2,534,560.0,534,574.2,1094,603.6,1215,555.3,1215,537.5,1191,534.6],[534,560.0,1093,578.0,1215,537.5],[1093,578.0,1094,603.6],[552,576.1,578,713.0,586,713.0,560,576.1],[590,577.0,591,713.0,599,713.0,598,578.0],[724,584.6,749,709.0,757,713.0,733,583.7],[752,584.6,750,681.3],[781,594.1,780,712.0],[1039,600.7,1039,712.0,1047,712.0,1046,600.7],[1082,604.5,1061,713.0,1070,713.0,1092,603.6],[1117,596.9,1117,712.0],[1156,579.9,1158,712.0],[1196,563.8,1161,711.0,1169,711.0,1200,564.7],[883,684.1,884,607.3,1165,623.4,1209,603.6,1209,682.2,1198,687.0],[941,617.8,940,663.2,807,713.0],[891,613.0,891,675.6,940,657.5],[1168,630.1,1172,707.0,1200,697.4,1200,609.2],[746,476.3,829,475.3,837,556.2,759,560.0,746,476.3],[285,636.7,287,589.4,293,575.2,308,568.5,371,557.2,455,560.0,474,565.7,477,584.6,474,655.6,459,658.5],[253,635.8,455,657.5,463,713.0],[261,713.0,252,636.7],[139,501.8,167,494.2,223,496.1,240,499.9,248,508.3,248,580.8],[249,535.6,277,527.1,314,529.0,329,532.8,335,541.2,335,562.8],[139,526.2,196,529.0,246,511.2],[248,550.6,303,553.4,334,544.0],[138,268.8,264,270.7],[138,321.1,270,324.8,280,346.4,279,513.0],[1835,308.9,1830,368.0,1829,388.6,1841,389.6,1848,352.0,1858,317.3,1867,353.9,1872,388.6,1883,388.6,1882,352.9,1880,307.1]],"fine":[[986,68.9,1052,66.9],[1031,4.7,1326,97.8],[1409,3.8,1562,93.0],[1779,2.8,1823,103.6],[1552,101.7,1979,82.4],[965.7,10.4,965,11.1,963.8,11.8,962.4,12.2,960.9,12.2,959.4,12.1,958,11.7,956.9,11.0,956.2,10.3,956,9.4],[1456.7,56.5,1456,57.3,1454.8,57.9,1453.4,58.3,1451.9,58.4,1450.4,58.2,1449,57.8,1447.9,57.2,1447.2,56.4,1447,55.6],[1471.7,64.1,1471,64.8,1469.8,65.5,1468.4,65.9,1466.9,66.0,1465.4,65.8,1464,65.4,1462.9,64.7,1462.2,64.0,1462,63.1],[1553.7,106.5,1553,107.3,1551.8,107.9,1550.4,108.3,1548.9,108.4,1547.4,108.2,1546,107.9,1544.9,107.2,1544.2,106.4,1544,105.5],[364,256.7,368,258.5,368,555.3],[282,403.6,355,261.3],[141,269.7,182,269.7,180,285.6,176,291.2,172,284.7,172,280.0],[703,129.7,775,126.7,775,167.6],[832,148.9,901,146.0,901,186.4],[913,157.4,957,154.5,957,194.8],[992,172.4,1049,169.5,1049,209.8],[1124,190.2,1166,187.3,1166,227.6],[1180,193.0,1197,190.1,1197,230.4],[1208,201.5,1247,198.6,1247,238.8],[1341,166.8,1341,219.3],[1393,166.8,1393,219.3],[1445,166.8,1445,219.3],[1786,154.6,1786,207.1],[1845,154.6,1845,207.1],[1308,157.4,1496,151.8,1501,155.5,1502,350.1],[1723,218.4,1723,152.7,1904,148.9],[1535,217.4,1679,214.6,1679,288.4],[1548,306.1,1587,305.2],[1552,314.5,1584,313.6],[1540,214.5,1540.6,207.7,1542.5,201.0,1545.8,194.6,1550.4,188.7,1556.2,183.3,1563.1,178.5,1570.9,174.6,1579.4,171.5,1588.5,169.2,1597.9,168.0,1607.5,167.7,1617.1,168.5,1626.4,170.2,1635.2,173.0,1643.3,176.5,1650.7,180.9,1657,186.1,1662.2,191.8,1666.1,198.0,1668.7,204.6,1669.9,211.2],[390,325.7,767,313.6],[395,330.4,760,318.3],[390,403.6,767,370.8],[395,408.3,760,375.5],[390,481.0,767,430.0],[395,485.7,760,434.7],[391,558.1,561,532.8],[396,562.8,554,537.5],[539,269.7,544,268.8,547,272.5,572,271.6,572,279.1,545,280.0,545,299.6,575,297.7],[554,274.4,557,274.4,557,279.1,554,279.1,554,274.4],[537,336.0,542,335.1,545,338.8,570,337.9,570,345.4,543,346.4,543,366.1,573,364.2],[552,340.7,555,340.7,555,345.4,552,345.4,552,340.7],[535,402.7,540,401.8,543,405.5,568,404.6,568,412.1,541,413.0,541,432.8,571,430.9],[550,407.4,553,407.4,553,412.1,550,412.1,550,407.4],[536,470.6,541,469.7,544,473.4,569,472.5,569,480.1,542,481.0,542,500.8,572,498.9],[551,475.3,554,475.3,554,480.1,551,480.1,551,475.3],[446.2,305.9,443.5,301.6,443.3,296.5,445.7,292.0,450,289.6,454.9,289.8,459,292.8,460.9,297.5,460.2,302.5,457,306.4],[442.2,377.1,439.5,372.8,439.3,367.7,441.7,363.2,446,360.8,450.9,360.9,455,364.0,456.9,368.7,456.2,373.7,453,377.7],[438.2,448.6,435.5,444.3,435.3,439.2,437.7,434.6,442,432.2,446.9,432.4,451,435.4,452.9,440.1,452.2,445.2,449,449.2],[445.2,522.1,442.5,517.8,442.3,512.7,444.7,508.2,449,505.8,453.9,506.0,458,509.0,459.9,513.7,459.2,518.8,456,522.7],[664.2,363.0,661.5,358.7,661.3,353.6,663.7,349.1,668,346.6,672.9,346.8,677,349.8,678.9,354.5,678.2,359.6,675,363.6],[673.2,488.3,670.5,483.9,670.3,478.8,672.7,474.3,677,471.8,681.9,472.0,686,475.1,687.9,479.8,687.2,484.9,684,488.8],[382.6,306.1,395.3,307.1,414.5,308.0,431.9,306.1,437.7,305.2],[469.6,301.5,483,302.4,503.2,303.3,521.5,301.5,527.6,300.5],[586.7,302.4,603,303.3,627.4,304.3,649.6,302.4,657,301.5],[684.4,299.6,693.7,300.5,707.5,301.5,720.1,299.6,724.3,298.7],[382.5,382.1,394,383.0,411.1,383.9,426.7,382.1,431.9,381.1],[465.7,376.4,480.2,377.4,502,378.3,521.8,376.4,528.4,375.5],[596.5,365.2,608.2,366.1,625.7,367.1,641.6,365.2,646.9,364.2],[685.6,361.4,698.3,362.4,717.5,363.3,734.9,361.4,740.7,360.5],[382.6,455.5,394.7,456.4,412.8,457.4,429.3,455.5,434.8,454.6],[480.7,444.2,495,445.1,516.4,446.1,535.9,444.2,542.4,443.2],[591.7,430.9,607.1,431.9,630.2,432.8,651.2,430.9,658.2,430.0],[670.7,420.6,685.4,421.5,707.5,422.4,727.6,420.6,734.3,419.6],[383.5,529.0,395,529.9,412.1,530.9,427.7,529.0,432.9,528.1],[603.6,495.2,616.1,496.1,634.9,497.1,652,495.2,657.7,494.2],[696.5,480.1,707.5,481.0,724,481.9,739,480.1,744,479.1],[1477,493.3,1682,500.3],[1488,502.7,1678,509.3],[1481,661.3,1683,674.6],[1491,670.8,1684,684.1],[1696,676.5,1712,677.5,1712,510.2,1697,509.3],[1478,414.9,1655,418.7,1656,467.8,1681,468.7],[1497,406.4,1658,410.2,1664,413.9,1664,459.3,1681,459.3],[1494,424.3,1508,428.1,1510,426.2,1510,417.7,1486,396.1],[1493,417.7,1502,421.5],[1560,414.9,1613,417.7],[1661,463.1,1677,452.7,1728,454.6,1733,456.4,1742,450.8],[1739,472.5,1742,529.9,1737,532.8,1736,511.2],[1737,547.8,1743,545.0,1745,583.7,1738,591.2],[535,564.7,1092,583.7,1215,541.2],[535,572.3,1092,600.7,1212,554.4],[772,588.4,772,595.0,1083,613.0],[1060,602.6,1166,608.3],[890,613.0,891,606.4,1037,613.0],[1038,623.4,887,614.9,887,678.4],[1118,618.7,1164,621.5,1203,606.4],[1402,382.1,1407,380.2,1410,657.5],[1685,380.2,1688,383.0,1691,689.8],[807,709.0,881,681.3,879,609.2],[585.9,513.0,595.5,510.2,609.9,512.1,606,517.7,597.4,517.7,585.9,513.0],[603.2,518.7,595.5,523.4,591.6,526.2],[678.4,516.8,688.9,514.0,704.7,515.8,700.5,521.5,691,521.5,678.4,516.8],[697.3,522.4,688.9,527.1,684.7,529.9],[857.8,521.5,866.3,518.7,879.1,520.5,875.7,526.2,868,526.2,857.8,521.5],[873.1,527.1,866.3,531.8,862.9,534.6],[947.9,526.2,957.5,523.4,971.9,525.2,968,530.9,959.4,530.9,947.9,526.2],[965.2,531.8,957.5,536.5,953.6,539.3],[1047.2,531.8,1055.5,529.0,1068,530.9,1064.7,536.5,1057.2,536.5,1047.2,531.8],[1062.2,537.5,1055.5,542.2,1052.2,545.0],[1129.4,515.8,1137.4,513.0,1149.4,514.9,1146.2,520.5,1139,520.5,1129.4,515.8],[1143.8,521.5,1137.4,526.2,1134.2,529.0],[1352.5,252.7,1360.1,257.5,1372,259.8,1383.1,258.3,1391.6,251.9],[1352.5,297.9,1365.2,300.3,1381.4,299.5,1390.7,298.8],[1419.8,253.1,1428.1,258.3,1441,260.9,1453,259.1,1462.2,252.3],[1419.8,302.0,1433.6,304.6,1451.1,303.8,1461.2,303.0],[1743,248.3,1752,253.9,1766,256.7,1779,254.8,1789,247.3],[1743,301.5,1758,304.3,1777,303.3,1788,302.4],[1835,247.3,1844,252.9,1858,255.7,1871,253.9,1881,246.4],[1835,300.5,1850,303.3,1869,302.4,1880,301.5],[1818,424.3,1841,422.4,1841,429.1,1828,430.0],[1598,362.4,1614,359.5,1639,358.6,1651,364.2],[1590,176.1,1588,180.8,1597,187.4,1612,187.4,1624,179.9,1623,174.3]],"hatch":[[740.7,4.1,743.9,0.7],[752.6,7.0,758.7,0.7],[764.6,10.0,773.5,0.7],[776.6,12.9,788.3,0.7],[788.6,15.8,801.6,2.3],[800.6,18.8,814.3,4.4],[812.5,21.8,827,6.6],[824.5,24.7,839.8,8.8],[836.5,27.7,852.5,10.9],[848.5,30.6,865.2,13.2],[860.5,33.5,877.9,15.4],[872.5,36.6,890.6,17.5],[884.4,39.5,903.3,19.7],[896.4,42.4,916,21.9],[908.4,45.4,928.7,24.1],[920.4,48.3,941.4,26.3],[932.4,51.2,954.1,28.4],[944.4,54.2,966.9,30.7],[956.3,57.2,979.6,32.9],[968.3,60.1,992.1,35.2],[980.3,63.0,1003.9,38.3],[994.1,64.2,1015.8,41.4],[1009.3,63.7,1027.6,44.6],[1024.5,63.3,1039.4,47.7],[1039.7,62.9,1051.3,50.8],[1054.8,62.6,1063.1,53.9],[1066.3,66.0,1074.9,57.0],[1077.8,69.5,1086.8,60.1],[1089.4,73.0,1098.6,63.2],[1100.9,76.6,1110.4,66.4],[1112.4,80.1,1122.3,69.5],[1114.6,93.6,1134.1,72.7],[1121.7,101.9,1145.9,75.9],[1133.6,105.0,1157.8,79.1],[1145.5,108.0,1169.6,82.3],[1157.4,111.1,1181.4,85.5],[1169.4,114.2,1193.3,88.6],[1181.3,117.3,1205.1,91.7],[1193.2,120.4,1216.9,94.9],[1206.5,121.9,1228.8,98.1],[1222,121.3,1240.6,101.3],[1237.5,120.5,1252.4,104.5],[1252.9,119.8,1264.3,107.7],[1268.4,119.0,1276.1,110.8],[1283.9,118.4,1288,113.9],[1299.4,117.7,1301.5,115.4],[1970.8,80.6,1978.6,91.4],[1954.2,81.4,1963.3,93.9],[1937.7,82.2,1946.7,94.5],[1921.1,83.0,1930.1,95.3],[1904.6,83.7,1913.5,96.0],[1888.1,84.5,1903.7,105.9],[1871.5,85.2,1887,106.6],[1855,85.9,1870.4,107.2],[1838.5,86.7,1853.7,107.9],[1821.9,87.5,1837.1,108.4],[1805.4,88.3,1820.5,109.0],[1788.8,89.0,1803.8,109.7],[1772.3,89.8,1787.2,110.3],[1755.8,90.6,1770.5,110.9],[1739.2,91.3,1753.9,111.5],[1722.7,92.1,1737.2,112.1],[1706.2,92.8,1720.6,112.8],[1689.6,93.6,1704,113.4],[1673.1,94.3,1687.3,113.9],[1656.5,95.1,1670.7,114.6],[1640,95.9,1654,115.2],[1623.5,96.7,1637.4,115.9],[1606.9,97.4,1620.7,116.4],[1590.4,98.2,1604.1,117.0],[1573.9,99.0,1587.4,117.7],[1557.3,99.6,1570.8,118.3],[1540.8,100.4,1554.2,118.9],[1524.2,101.2,1537.5,119.5],[1507.7,102.0,1520.9,120.1],[1491.2,102.7,1504.2,120.8],[1474.6,103.5,1487.6,121.4],[1458.1,104.3,1470.9,121.9],[1441.6,105.1,1454.3,122.6],[1425,105.8,1437.6,123.2],[1408.5,106.6,1421,123.8],[1391.9,107.3,1404.4,124.5],[1375.4,108.0,1387.7,125.0],[1358.9,108.8,1371.1,125.7],[1342.3,109.6,1354.4,126.3],[1325.8,110.4,1337.8,126.9],[1310.4,112.8,1321.1,127.5],[1578.7,45.4,1585.3,40.4],[1589,54.5,1608.9,39.3],[1608,57.0,1632.6,38.2],[1632,55.7,1656.3,37.1],[1656,54.4,1679.9,36.1],[1680,52.9,1703.6,34.9],[1704,51.6,1727.3,33.9],[1728,50.3,1750.9,32.8],[1752,49.0,1774.6,31.7],[1776,47.6,1785.8,40.1],[1200.7,131.5,1210.3,123.2],[1207.9,140.9,1228.8,122.7],[1225.3,141.3,1247.3,122.2],[1242.7,141.8,1265.8,121.7],[1260.1,142.2,1284.3,121.2],[1277.4,142.7,1302.8,120.7],[1294.8,143.2,1306.8,132.8],[1,7.1,2,25.8],[26,10.6,27.1,28.8],[52,14.4,53.1,32.0],[76,17.9,77.2,34.9],[101,21.6,102.2,38.1],[125,25.1,126.3,681.3],[148,28.4,149.3,244.5],[169,31.4,170.3,245.2],[191,34.6,192.4,245.8],[211,37.5,212.4,246.4],[232,40.5,233.5,247.1],[252,43.4,253.5,247.6],[271,46.2,272.5,248.2],[290,49.0,291.6,248.7],[309,51.7,310.6,249.4],[326,54.2,327.7,249.9],[345,56.9,346.7,250.4],[138.2,263.9,144,257.5],[147.3,268.3,156.8,257.8],[160.1,268.6,169.6,258.0],[172.9,268.8,182.4,258.3],[185.8,269.1,195.2,258.5],[198.6,269.4,208,258.8],[211.4,269.5,220.8,259.1],[224.3,269.8,233.6,259.4],[234.6,272.8,246.4,259.7],[234.6,287.4,259.3,259.9],[234.6,301.9,272.1,260.2],[234.6,316.4,284.9,260.5],[243.2,321.3,297.7,260.8],[255.2,322.6,310.5,261.1],[267.1,323.8,323.3,261.3],[273.6,331.1,336.1,261.5],[277.9,340.9,348.9,261.8],[279.7,353.5,346.5,279.0],[280,367.8,328.5,313.6],[280.2,382.2,310.4,348.3],[280.4,396.5,292.3,383.2],[0.5,34.5,3.4,30.4],[4.3,39.3,10,31.3],[10.9,40.1,16.7,32.1],[17.6,40.9,23.3,33.0],[24.3,41.7,29.9,33.8],[30.9,42.5,36.6,34.7],[37.6,43.2,43.2,35.5],[44.3,44.1,49.8,36.4],[51,44.8,56.5,37.2],[57.6,45.7,63.1,38.1],[64.3,46.4,69.7,38.9],[71,47.2,76.4,39.8],[77.6,48.0,83,40.6],[84.3,48.8,89.6,41.4],[91,49.6,96.1,42.5],[97.6,50.4,101.5,45.0],[104.1,51.4,106,48.9],[2.2,551.5,6.7,545.6],[14.6,549.9,19.1,544.1],[27,548.3,31.4,542.5],[39.5,546.6,43.8,540.9],[51.9,544.9,56.1,539.4],[64.3,543.2,68.4,537.8],[76.7,541.5,80.8,536.2],[89.2,539.8,93.1,534.7],[101.6,538.1,105.4,533.1],[700.6,127.4,704.2,123.5],[705.6,130.7,712.3,123.2],[713.8,130.4,720.5,123.0],[722,130.1,728.6,122.8],[730.3,129.9,736.8,122.6],[738.5,129.5,744.9,122.4],[746.7,129.2,753,122.2],[755,128.9,761.2,121.9],[763.2,128.6,769.3,121.7],[771.4,128.2,777.5,121.6],[829.6,146.7,833.2,142.7],[834.6,150.0,841.4,142.5],[842.8,149.7,849.5,142.3],[851.1,149.3,857.7,142.1],[859.3,149.0,865.8,141.8],[867.6,148.8,873.9,141.6],[875.8,148.4,882.1,141.4],[884,148.1,890.2,141.2],[892.3,147.8,898.4,141.0],[900.5,147.4,904.4,143.2],[910.6,155.2,914.3,151.3],[915.7,158.3,922.5,150.9],[924.1,157.9,930.8,150.6],[932.5,157.4,939,150.3],[940.9,156.9,947.3,150.0],[949.3,156.4,955.5,149.7],[957.6,156.0,960.4,153.0],[989.6,170.2,993.2,166.3],[994.6,173.4,1001.4,166.1],[1002.9,173.1,1009.6,165.8],[1011.2,172.7,1017.8,165.5],[1019.5,172.3,1026,165.3],[1027.8,171.9,1034.2,165.1],[1036.1,171.6,1042.3,164.8],[1044.4,171.2,1050.5,164.5],[1121.6,188.1,1125.3,184.1],[1126.7,191.2,1133.5,183.7],[1135.1,190.7,1141.8,183.5],[1143.5,190.1,1150.1,183.1],[1151.9,189.7,1158.3,182.8],[1160.3,189.2,1166.6,182.4],[1177.6,190.9,1181.5,186.7],[1183,193.6,1190.1,186.0],[1192,192.6,1198.7,185.2],[1205.6,199.3,1209.3,195.4],[1210.7,202.4,1217.6,195.0],[1219.2,201.9,1225.9,194.6],[1227.6,201.3,1234.1,194.3],[1236,200.8,1242.4,193.9],[1244.5,200.3,1250.4,193.9],[773,131.6,774,471.6],[903,152.7,904,481.9],[961,166.8,962,355.8],[1050,173.3,1051,331.3],[1168,191.2,1169,336.0],[1201,194.9,1202,309.9],[1251,200.5,1252,333.2],[1492.8,172.4,1503.6,162.6],[1493.1,191.0,1512.4,173.4],[1493.4,209.5,1512.5,192.1],[1493.7,227.9,1512.6,210.9],[1494,246.4,1512.7,229.5],[1494.3,264.8,1512.8,248.1],[1494.6,283.2,1512.9,266.7],[1494.9,301.7,1513,285.3],[1495.1,320.0,1513.1,303.9],[1495.4,338.5,1513.2,322.5],[1501.2,352.1,1513.3,341.1],[1522.6,165.1,1534.3,154.5],[1522.6,183.8,1539.6,168.5],[1522.6,202.6,1539.9,186.9],[1532.5,212.6,1540.3,205.4],[1670.6,164.1,1682.4,153.4],[1670.6,182.9,1685.4,169.6],[1670.6,201.7,1685.4,188.3],[1680.6,211.4,1685.4,207.1],[1715.6,159.4,1721.6,154.0],[1715.6,178.2,1723.4,171.3],[1715.6,197.0,1723.4,190.0],[1715.6,215.7,1723.4,208.8],[1715.6,234.5,1723.4,227.5],[1715.6,253.2,1723.4,246.2],[1715.6,271.9,1723.4,265.0],[1715.6,290.5,1723.4,283.6],[1715.6,309.2,1723.4,302.3],[1555.6,229.8,1561.4,224.7],[1555.6,248.5,1561.4,243.3],[1555.6,267.1,1561.4,262.0],[1555.6,285.8,1561.4,280.7],[1555.6,304.5,1561.4,299.3],[1979.7,150.5,1991.3,139.8],[1979.9,169.1,1991.1,159.0],[1980.1,187.8,1991,177.8],[1980.2,206.4,1990.9,196.8],[1980.4,225.0,1990.7,215.6],[1980.6,243.5,1990.6,234.5],[1980.8,262.0,1990.4,253.3],[1981,280.6,1990.3,272.2],[1981.2,299.0,1990.2,290.9],[1981.4,317.6,1990,309.8],[1981.5,336.1,1989.9,328.5],[1981.7,354.7,1989.8,347.5],[1981.9,373.4,1989.6,366.4],[1982.1,392.0,1989.5,385.3],[1982.3,410.7,1989,404.6],[1982.5,429.3,1985.3,426.8],[1339,179.9,1310,216.5],[1339,188.3,1315,218.4],[1386,165.8,1346,214.6],[1386,174.3,1351,216.5],[1436,164.9,1398,210.9],[1436,173.3,1403,212.7],[1489,164.9,1460,201.5],[1489,173.3,1465,203.4],[1769,160.2,1728,209.9],[1769,168.6,1733,211.8],[1831,155.5,1787,209.9],[1831,164.0,1792,211.8],[1890,156.4,1847,207.1],[1890,164.9,1852,209.0],[1602,219.3,1571,256.7],[1602,227.7,1576,258.5],[1629,219.3,1608,249.2],[1629,227.7,1613,251.1],[393.9,333.1,398.2,326.9],[417.1,332.3,421.3,326.2],[440.4,331.4,444.5,325.5],[463.6,330.6,467.7,324.7],[486.9,329.7,490.8,324.0],[510.1,328.9,514,323.3],[533.4,328.1,537.2,322.6],[556.6,327.1,560.3,321.8],[579.8,326.3,583.5,321.1],[603.1,325.5,606.7,320.3],[626.3,324.6,629.8,319.6],[649.6,323.8,653,318.8],[672.8,322.9,676.2,318.2],[696.1,322.1,699.3,317.4],[719.3,321.3,722.5,316.7],[742.6,320.4,745.7,315.9],[765.8,319.6,767.5,317.1],[394.2,410.6,398.7,404.1],[418.4,408.4,422.8,402.0],[442.6,406.2,446.9,400.0],[466.7,404.0,471,397.9],[490.9,401.8,495.1,395.8],[515.1,399.6,519.1,393.8],[539.2,397.4,543.2,391.7],[563.4,395.3,567.3,389.6],[587.6,393.0,591.4,387.5],[611.8,390.9,615.5,385.4],[635.9,388.7,639.6,383.4],[660.1,386.5,663.6,381.3],[684.3,384.3,687.7,379.2],[708.4,382.1,711.8,377.2],[732.6,379.9,735.9,375.1],[756.8,377.8,760,373.1],[394.5,487.5,399.2,480.7],[419.6,484.1,424.2,477.4],[444.6,480.6,449.1,474.0],[469.6,477.1,474,470.7],[494.6,473.7,499,467.4],[519.7,470.2,523.9,464.1],[544.7,466.8,548.9,460.8],[569.7,463.3,573.8,457.5],[594.8,459.8,598.7,454.2],[619.8,456.4,623.7,450.8],[644.8,452.9,648.6,447.5],[669.9,449.6,673.5,444.2],[694.9,446.1,698.5,440.9],[719.9,442.6,723.4,437.6],[745,439.2,748.4,434.2],[395.6,564.5,400.4,557.7],[421,560.6,425.5,554.0],[446.4,556.6,450.7,550.4],[471.7,552.7,475.8,546.8],[497.1,548.7,501,543.1],[522.5,544.8,526.2,539.5],[547.9,540.9,551.3,535.9],[543,282.8,544,299.6,539,297.7,538,272.5],[541,349.2,542,366.1,537,364.2,536,338.8],[539,415.8,540,432.8,535,430.9,534,405.5],[540,483.8,541,500.8,536,498.9,535,473.4],[1380.8,374.8,1386.6,368.8],[1394.7,374.9,1400.4,368.8],[1408.5,375.0,1414.2,368.9],[1422.4,375.1,1428,369.0],[1436.2,375.2,1441.8,369.1],[1450,375.2,1455.6,369.3],[1463.9,375.3,1469.4,369.4],[1477.7,375.4,1483.2,369.5],[1491.6,375.5,1497,369.6],[1505.4,375.6,1510.8,369.8],[1519.3,375.6,1524.6,369.9],[1533.1,375.7,1538.4,370.0],[1546.9,375.8,1552.2,370.1],[1560.8,375.9,1566,370.2],[1574.6,376.0,1579.8,370.3],[1588.5,376.1,1593.7,370.4],[1602.3,376.1,1607.5,370.5],[1616.1,376.2,1621.3,370.6],[1630,376.2,1635.1,370.8],[1643.8,376.3,1648.9,370.9],[1657.7,376.4,1662.7,371.0],[1671.5,376.4,1676.5,371.1],[1685.4,376.5,1690.3,371.2],[1699.2,376.6,1704.1,371.4],[1713,376.7,1717.4,372.0],[1479.6,496.0,1484.8,491.3],[1489.1,497.7,1495.7,491.7],[1500,498.2,1506.7,492.1],[1510.9,498.6,1517.6,492.5],[1521.8,498.9,1528.5,492.9],[1532.8,499.4,1539.4,493.3],[1543.7,499.8,1550.4,493.7],[1554.6,500.2,1561.3,494.1],[1565.6,500.5,1572.2,494.5],[1576.5,501.0,1583.2,494.9],[1587.4,501.4,1594.1,495.4],[1598.4,501.8,1605,495.7],[1609.3,502.2,1615.9,496.1],[1620.2,502.6,1626.9,496.5],[1631.1,503.0,1637.8,497.0],[1642.1,503.4,1648.7,497.3],[1653,503.8,1659.7,497.7],[1663.9,504.2,1670.6,498.2],[1674.9,504.6,1681.5,498.6],[1406.2,693.1,1410.8,688.2],[1418.7,694.1,1423.4,689.1],[1431.1,695.2,1435.9,690.0],[1443.6,696.2,1448.5,691.0],[1456,697.2,1461.1,691.9],[1468.5,698.3,1473.6,692.9],[1481,699.3,1486.2,693.8],[1493.4,700.4,1498.7,694.8],[1505.9,701.4,1511.3,695.7],[1518.4,702.5,1523.9,696.7],[1530.8,703.5,1536.4,697.6],[1543.3,704.6,1549,698.6],[1555.8,705.6,1561.5,699.5],[1568.2,706.7,1574.1,700.5],[1580.7,707.8,1586.7,701.4],[1593.2,708.9,1599.2,702.4],[1605.6,710.0,1611.8,703.3],[1618.1,711.1,1624.4,704.3],[1631.3,711.3,1636.9,705.1],[1644.8,711.3,1649.5,706.1],[1658.3,711.3,1662,707.1],[1671.7,711.3,1674.6,708.1],[1727.1,504.6,1731.2,502.9],[1717.5,514.8,1731.2,509.1],[1716.8,521.3,1731.2,515.3],[1716.8,527.4,1731.2,521.4],[1716.8,533.6,1731.2,527.6],[1716.8,539.8,1731.2,533.8],[1716.8,545.9,1731.2,539.9],[1716.8,552.1,1727.7,547.5],[1716.8,558.3,1721.9,556.1],[1716.8,564.1,1724.2,561.0],[1716.8,569.3,1724.2,566.2],[1716.8,574.5,1724.2,571.4],[1716.8,579.7,1724.2,576.6],[1716.8,584.8,1724.2,581.8],[1716.8,590.0,1724.2,586.9],[1716.8,595.2,1724.2,592.1],[1716.8,600.4,1724.2,597.3],[1716.8,605.5,1724.2,602.5],[1716.8,610.8,1724.2,607.6],[1716.8,616.0,1721.4,614.0],[1483,531.7,1484.4,547.1,1484.9,562.7,1484.2,578.2,1482.9,593.8,1482.2,609.3,1482.7,625.0,1484.1,640.5,1485.5,656.0],[1491.9,593.6,1491,601.5,1489.8,609.2,1489.4,617.0,1490.1,624.9,1491.7,632.6,1492.9,640.4,1493.1,648.3,1492.1,656.0],[1497.9,526.4,1496.9,532.4,1496.8,538.4,1497.9,544.4,1499.4,550.4,1500.4,556.4,1500.1,562.5,1499,568.5,1498,574.6],[1506.6,535.0,1507.3,543.7,1506.7,552.5,1505.5,561.2,1504.7,569.9,1504.9,578.7,1506.2,587.6,1507.7,596.4,1508.4,605.2],[1513.3,515.2,1514.6,531.1,1514.8,547.0,1513.9,562.9,1512.7,579.0,1512.2,595.0,1512.9,611.1,1514.5,627.1,1515.7,643.2],[1521.9,508.4,1522.2,526.1,1521.3,543.7,1520.1,561.4,1519.5,579.2,1520.2,597.0,1521.7,614.8,1523,632.5,1523.3,650.3],[1527.7,520.1,1526.8,537.2,1526.8,554.4,1528,571.6,1529.6,588.9,1530.4,606.2,1530,623.4,1528.8,640.8,1527.9,658.1],[1534.5,508.8,1534.1,527.2,1534.9,545.5,1536.4,564.0,1537.6,582.4,1537.7,601.0,1536.8,619.5,1535.6,637.9,1535.2,656.5],[1542.2,508.4,1541.6,517.0,1542.2,525.5,1543.6,534.1,1545,542.5,1545.3,551.1,1544.5,559.6,1543.3,568.1,1542.7,576.8],[1549.2,510.0,1549.1,520.5,1550.1,531.1,1551.7,541.6,1552.7,552.2,1552.5,562.7,1551.4,573.4,1550.3,584.0,1550.2,594.6],[1559.3,504.5,1559.7,515.5,1558.9,526.5,1557.7,537.5,1557.1,548.4,1557.6,559.3,1559.1,570.4,1560.4,581.5,1560.8,592.6],[1567.1,520.5,1566.6,530.3,1565.4,540.3,1564.5,550.1,1564.7,560.0,1566,570.0,1567.5,580.0,1568.2,590.0,1567.7,600.0],[1574.6,509.1,1574,524.8,1572.7,540.5,1571.9,556.1,1572.3,571.9,1573.7,587.7,1575.1,603.6,1575.7,619.4,1575.1,635.2],[1582.1,561.9,1581.9,573.4,1580.8,584.9,1579.7,596.4,1579.6,607.8,1580.7,619.3,1582.2,630.8,1583.2,642.3,1583,653.7],[1587.9,507.7,1586.9,514.0,1586.8,520.4,1587.8,526.7,1589.4,533.0,1590.4,539.3,1590.2,545.6,1589,552.0,1588,558.3],[1597,582.3,1596.3,589.0,1595.1,595.8,1594.4,602.6,1594.9,609.3,1596.4,616.2,1597.8,623.0,1598.2,629.8,1597.4,636.5],[1603.4,588.6,1604.6,594.4,1604.7,600.1,1603.8,605.9,1602.6,611.7,1602.2,617.5,1603,623.3,1604.5,628.9,1605.8,634.7],[1611.1,561.0,1612.2,569.5,1612.1,577.8,1611.1,586.2,1610,594.7,1609.7,603.0,1610.7,611.4,1612.2,619.8,1613.3,628.2],[1618.1,563.2,1619.5,570.8,1619.9,578.3,1619.1,585.8,1617.8,593.3,1617.2,600.8,1617.8,608.4,1619.2,615.9,1620.6,623.4],[1626.7,529.2,1627.2,545.9,1626.6,562.7,1625.3,579.6,1624.6,596.6,1625,613.4,1626.4,630.4,1627.9,647.2,1628.3,664.2],[1633.9,542.3,1634.8,548.3,1634.4,554.3,1633.2,560.2,1632.3,566.2,1632.3,572.2,1633.5,578.2,1635,584.1,1635.9,590.2],[1640,510.0,1639.2,525.5,1639.4,540.9,1640.8,556.4,1642.3,571.9,1642.9,587.6,1642.3,603.1,1641.1,618.7,1640.3,634.2],[1648.2,507.9,1649.5,523.4,1649.8,538.9,1649,554.4,1647.8,569.9,1647.2,585.6,1647.9,601.2,1649.3,616.8,1650.7,632.4],[1655.7,557.0,1654.5,570.8,1654.2,584.5,1655.1,598.3,1656.7,612.0,1657.8,625.7,1657.8,639.4,1656.8,653.3,1655.6,667.0],[1663.2,536.2,1662,549.6,1661.7,562.9,1662.7,576.4,1664.2,589.9,1665.3,603.4,1665.3,616.8,1664.3,630.3,1663.1,643.7],[1671.5,529.4,1670.3,545.9,1669.4,562.5,1669.5,579.0,1670.8,595.7,1672.3,612.4,1673.1,628.9,1672.6,645.6,1671.4,662.3],[1679.1,576.4,1677.9,586.4,1676.9,596.6,1677,606.6,1678.2,616.6,1679.7,626.7,1680.6,636.8,1680.2,646.8,1679,656.9],[1514,645.2,1516,623.4,1521,600.1,1519,576.1,1516,567.6,1514,573.8,1512,587.0,1513,618.8,1510,645.2],[1583,633.9,1585,608.4,1590,581.1,1588,553.0,1585,543.1,1583,550.3,1581,565.7,1582,603.0,1579,633.9],[1646,564.7,1648,550.8,1653,535.9,1651,520.4,1648,514.9,1646,518.9,1644,527.4,1645,547.8,1642,564.7],[555,576.1,581,709.0],[593,578.9,594,709.0],[727,587.5,752,709.0],[1042,603.6,1042,709.0],[1085,606.4,1064,709.0],[1199,563.8,1164,709.0],[776.3,597.4,783.2,591.3],[792.8,598.3,799.9,592.2],[809.3,599.4,816.6,593.0],[825.7,600.4,833.3,593.7],[842.2,601.4,850,594.6],[858.7,602.4,866.6,595.3],[875.1,603.4,883.3,596.2],[891.6,604.4,900,596.9],[908.1,605.4,916.7,597.8],[924.5,606.4,933.4,598.5],[941,607.3,950.1,599.3],[957.5,608.4,966.8,600.1],[973.9,609.3,983.5,600.9],[990.4,610.4,1000.2,601.8],[1006.9,611.3,1016.9,602.5],[1023.3,612.4,1033.6,603.3],[1039.8,613.3,1050.3,604.1],[1056.3,614.4,1067,604.9],[1072.8,615.3,1083.6,605.7],[1096.6,588.9,1103.8,581.3],[1096.6,598.8,1118,576.3],[1109.7,594.8,1132.3,571.2],[1124.9,588.9,1146.5,566.1],[1140,582.9,1160.8,561.0],[1155.1,576.9,1175,556.0],[1170.2,570.9,1189.3,551.0],[1185.4,564.9,1203.5,545.9],[1200.5,558.9,1212.4,546.5],[1161.1,709.5,1208.6,675.3],[1178.5,711.5,1226.4,676.8],[1198.4,711.5,1244.3,678.3],[1218.4,711.5,1262.1,679.8],[1238.3,711.5,1280,681.4],[1258.7,711.1,1297.8,682.8],[1284.6,706.6,1315.7,684.3],[1310.6,702.3,1333.5,685.8],[1336.5,698.0,1351.4,687.4],[1362.4,693.6,1369.2,688.8],[1327.3,711.4,1332.6,707.3],[1343.5,711.4,1360.4,698.7],[1359.8,711.4,1386.3,691.4],[1376,711.4,1401,692.6],[1392.3,711.4,1415.7,693.7],[1408.5,711.4,1430.4,694.9],[1424.7,711.4,1445.1,696.0],[1441,711.4,1459.9,697.2],[1457.2,711.4,1474.6,698.3],[1473.5,711.4,1489.3,699.4],[1489.7,711.4,1504,700.6],[1506,711.4,1518.7,701.7],[1522.2,711.4,1533.4,702.9],[1538.4,711.4,1548.1,704.0],[1554.7,711.4,1562.8,705.1],[1570.9,711.4,1577.5,706.3],[1587.2,711.4,1592.2,707.5],[1603.4,711.4,1606.9,708.7],[820.8,711.5,832.7,703.0],[839.5,711.5,874.1,687.3],[858.2,711.5,915.5,671.6],[876.9,711.5,939.2,668.2],[895.6,711.5,959.9,666.8],[914.3,711.5,980.7,665.4],[933.1,711.5,1001.4,664.0],[951.8,711.5,1022.2,662.5],[970.5,711.5,1040.1,663.1],[989.2,711.5,1054.8,665.9],[1007.9,711.5,1069.4,668.7],[1026.6,711.5,1085.7,670.3],[1045.3,711.5,1104.4,670.3],[1064.1,711.5,1123.2,670.3],[1082.8,711.5,1141.9,670.3],[1101.5,711.5,1160.6,670.3],[1120.2,711.5,1160.5,683.4],[1139.9,710.8,1155.8,699.5],[562.8,550.6,618.5,550.6,635.8,549.7,654,537.5],[653.2,554.4,714.1,554.4,733,553.4,753,541.2],[837.4,559.1,886.7,559.1,902,558.1,918.2,545.9],[924.8,563.8,980.5,563.8,997.8,562.8,1016,550.6],[1027.3,569.5,1075.5,569.5,1090.4,568.5,1106.2,556.2],[1110.2,553.4,1156.6,553.4,1171,552.5,1186.2,540.3],[1877,501.8,1893,502.3],[1875,505.5,1900,506.5],[1871,510.2,1892,510.6],[1902,591.2,1918,591.8],[1900,595.0,1925,596.0],[1896,599.8,1917,600.1],[1844,664.2,1860,664.7],[1842,668.0,1867,668.9],[1838,672.7,1859,673.1],[1336,550.6,1352,551.2],[1334,554.4,1359,555.3],[1330,559.1,1351,559.4],[1851,577.0,1867,577.6],[1849,580.8,1874,581.8],[1845,585.6,1866,585.9],[1358.4,270.9,1360.1,282.9,1353.3,297.2],[1386.5,264.6,1382.2,281.3,1388.2,294.0],[1426.3,272.9,1428.1,285.8,1420.8,301.2],[1456.6,266.0,1452,284.0,1458.5,297.7],[1750,269.7,1752,283.7,1744,300.5],[1783,262.3,1778,281.9,1785,296.8],[1842,268.8,1844,282.8,1836,299.6],[1875,261.3,1870,280.9,1877,295.9]],"catalog":{"0":[[775,225,765,221,767,208,846,60,851,54,856,54,862,60,944,214,943,223,933,228],[847,67,772,214],[772,233,950,233,988,336,994,361,993,368,988,372,975,375,720,371,718,366,721,355],[764,256,950,258],[936,233,958,283,971,321,977,352,975,369],[736,331,969,333],[622,528,614,523,614,512,662,389,667,383,677,379,838,378,850,382,853,406,847,519,841,530,825,533],[778,378,677,378,672,381,664,394],[3,756,15,733,34,707,75,667,116,594,141,557,160,536,181,520,198,513,224,507,268,503,331,505,408,514,435,522,462,539,483,563,528,631,569,648,607,672,646,707,668,738,690,797,691,813,688,821,681,827,667,833,661,849,653,856,594,858],[997,378,868,379,858,386,856,406,856,519,860,532,873,536,997,536],[106,628,137,582,160,557,184,540,209,531,268,527,344,531,407,542,444,558],[244,661,157,655,151,652,150,633,162,605,176,584,194,571,219,563,243,564,250,568,251,581],[267,558,261,853],[300,653,300,572,304,565,312,563,350,570,381,588,410,622,425,656],[439,558,442,550,450,548,469,559,495,589,519,628,483,650,475,648,468,637],[536,633,539,549,545,538,719,536,737,540,742,556,742,672,739,686,733,690,722,692,625,689],[558,542,722,544],[72,669,446,672,462,669,483,661,528,631],[747,672,747,556,749,546,753,541,767,539,950,543,954,546,956,680,954,691,950,695,936,697,757,691,749,687],[8,733,26,712,48,695,68,686,92,681,472,683,524,694,566,714,608,748,653,800],[961,681,965,549,972,542,997,542],[6,778,11,765,25,744,57,720,81,710,108,706,148,712,172,725,184,734,203,757,217,792,225,850],[8,756,36,734,67,718,94,711,122,711],[486,653,517,681,578,719,606,747],[3,842,15,807,27,787,40,772,55,760,72,753,100,749,131,755,153,765,167,776,181,804,189,853,406,858,409,836,418,809,439,777,455,765,471,759,511,758,542,764,554,771,569,785,583,811,592,856],[178,842,174,865,163,886,145,902,123,912,100,914,77,908,57,895,42,876,34,854,34,830,42,807,57,789,77,776,100,770,123,772,145,781,163,797,174,818,178,842],[406,856,410,806,424,768,444,741,457,731,484,719,498,716,528,718,557,727,571,735,596,756,606,769,622,800],[667,731,668,716,673,703,679,696,690,692,848,699,854,706,855,717,854,845,848,853,838,856,619,856],[431,786,446,764,464,749,484,738,515,733,535,735,565,746,591,764,611,789],[145,842,141,859,130,872,114,880,97,880,81,872,70,859,67,842,70,825,81,811,97,804,114,804,130,811,141,825,145,842],[68,836,73,822,83,810,97,805,112,805,125,812,134,824],[656,756,650,757,641,752,633,744,631,736,635,732,643,733,652,741,657,749,656,756],[997,700,877,698,865,705,861,722,861,839,866,853,883,858,997,858],[578,850,574,874,562,896,544,913,521,923,497,925,473,919,452,905,437,886,429,862,429,838,437,814,452,795,473,781,497,775,521,777,544,787,562,804,574,826,578,850],[543,850,539,868,528,882,512,889,494,889,478,882,466,868,462,850,466,832,478,818,494,811,512,811,528,818,539,832,543,850],[464,844,469,829,479,818,494,812,509,812,523,820,533,832],[244,858,281,878,392,878],[33,919,428,919],[614,864,986,864]],"1":[[261,861,178,858,185,696,206,517,234,352,253,272,267,231,333,200,394,153,407,135,425,98,439,84,457,77,483,74,518,76,542,84,555,99,583,153,717,222,736,271,759,348,772,403,786,490,803,654,814,847,802,853,761,858,725,856,705,682,683,447],[436,136,440,114,448,98,462,86,483,81,512,80,531,87,547,104,553,125],[428,97,422,159,428,220,438,258,477,357,488,401,492,439],[544,92,554,119,560,147,558,206,548,253,511,361,504,398,500,439],[417,131,381,236,453,292],[394,153,383,211,269,233],[428,156,459,148,494,145,530,148,561,156],[572,128,611,228,539,283],[281,239,358,203,394,181],[458,158,528,158,528,194,458,194],[578,153,606,206,714,225],[469,181,519,181],[267,233,282,248,296,280,305,318,311,375,311,418,303,489,306,584,297,731,300,840,307,845,333,850,556,854,651,846,683,839,694,833,690,769,694,567,690,496,683,442,682,358,685,311,691,281,703,247,717,225],[300,303,313,293,361,246,397,222],[603,183,694,231],[264,244,283,295,301,364,314,386],[402,233,399,238,393,236,393,230,399,229,402,233],[400,231,442,258],[381,236,424,280,448,311,469,352,481,396,486,461,489,844],[586,214,556,261],[608,228,568,271,540,317,518,372,503,436,506,853],[599,222,596,227,590,225,590,219,596,217,599,222],[600,236,655,284,671,303,681,319],[714,239,696,291,682,368,675,381],[353,317,376,391,394,503,405,522,425,536],[656,314,638,349,622,388,611,428,606,464],[314,364,349,519,370,636,380,737,381,844],[369,356,396,499,425,608],[581,350,575,394,565,442,552,481,536,517],[678,358,644,473,622,590,613,713,617,844],[264,856,302,543,311,442],[233,461,236,504,234,567,226,639,217,683],[489,442,503,442,503,472,489,472],[428,456,442,462,455,464,469,462,483,456],[508,456,533,458,556,447],[494,467,497,847],[783,472,764,523,757,547,756,576,761,600],[317,597,336,558,367,558],[319,744,347,581,358,581,325,747],[336,617,347,592,356,594],[611,567,617,558,642,553],[619,572,633,569,675,728,667,731],[631,583,642,608,633,614],[300,772,381,786,486,792],[431,761,481,753],[308,783,378,795,478,800],[550,742,603,750,647,747],[506,789,614,783,689,772],[508,797,631,791,692,783],[183,847,229,850,258,847],[183,858,183,914,219,918,256,914,261,861],[499,836,496,841,490,839,490,833,496,831,499,836],[728,842,772,847,808,842],[728,858,731,917,777,921,808,917,806,856]],"2":[[106,392,105,367,108,340,116,314,132,273,160,223,191,180,211,156,223,156,247,175,284,212,349,295,404,384,499,558,526,598,544,619,571,640,596,650,627,657,684,662,696,672,732,686,887,734,901,744,909,757,912,774,911,800,752,839,622,860,571,864,523,863,480,856,461,850,442,837,415,798,339,637,304,578,265,531,246,517,228,511,220,514,212,525,202,576,194,725,194,807,197,833,167,833,168,707,160,591,141,493,125,441],[217,156,254,212,288,273,408,542,435,597,466,641,489,663,514,680,541,691,569,697,599,696,632,690,683,669],[222,158,252,196,292,262,329,337,423,545,461,613,484,644,502,661,522,674,544,684,577,692,599,693,632,688,652,681,681,667],[211,186,196,203,175,234,147,294,130,353,128,381,131,394],[236,172,297,245,362,335,420,430,498,574,528,612,558,638,589,653,630,664,683,669],[225,194,193,277,176,335,172,372,176,387,183,397],[233,308,262,361,271,368,281,367],[106,392,182,440,239,480,282,517,323,561,345,591,363,623,426,768,446,795,461,806,502,814,555,815,825,787,911,781],[117,397,176,431,225,464,266,495,314,542,339,572,369,620,436,767,452,788,467,798,500,805,533,806,796,777,865,776,908,781],[183,397,267,453,310,490,336,516,369,557,388,585,409,629,419,658],[172,617,175,551,179,529,188,508,197,501,214,499,236,506,261,519,297,549,312,565,338,602,369,661,410,756,428,787,448,811,459,820,486,831,532,839,597,839,651,833,908,794],[206,564,213,525,220,515,231,511,251,521,283,550],[664,683,717,717,806,725,852,734,892,747],[592,717,629,739,657,747,707,743,770,744,835,748,889,756],[167,811,194,811],[172,833,172,811],[189,811,189,833],[206,825,403,825],[167,836,383,833],[422,794,431,807,449,822,486,839,533,846,589,844],[461,850,536,859,635,857,767,843,897,819],[617,858,844,854,906,850]],"3":[[531,108,527,124,516,136,501,141,485,140,472,130,465,116,465,100,472,86,485,77,501,75,516,81,527,93,531,108],[639,86,635,101,624,113,608,117,593,113,582,101,578,86,582,71,593,60,608,56,624,60,635,71,639,86],[425,133,421,150,409,163,393,169,376,167,362,157,354,142,354,125,362,109,376,100,393,97,409,104,421,117,425,133],[473,102,483,89,500,85,509,93],[539,100,539,90,541,81,546,75,553,74,560,77,565,84,569,94,569,104,567,113,562,119,555,120,549,117,543,110,539,100],[428,124,428,113,430,103,435,97,442,95,450,99,456,106,460,117,461,128,459,138,454,144,446,146,439,142,433,135,428,124],[660,90,662,80,667,72,674,68,680,69,686,74,689,82,690,93,688,103,683,111,677,115,670,114,664,109,661,101,660,90],[783,97,779,114,768,127,752,133,734,131,720,121,712,106,712,89,720,73,734,63,752,61,768,68,779,80,783,97],[323,163,319,152,320,141,323,134,329,130,337,130,345,135,352,143,357,154,359,165,357,174,352,180,345,182,336,179,329,172,323,163],[325,178,321,195,309,207,293,214,276,212,262,202,254,186,254,169,262,154,276,144,293,142,309,148,321,161,325,178],[721,90,732,77,750,72,760,81],[262,171,274,157,292,152,302,162],[258,222,254,239,244,253,228,260,211,260,195,253,184,239,181,222,184,205,195,192,211,184,228,184,244,192,254,205,258,222],[250,202,247,196,244,191,241,186,240,181,240,178,240,176,242,176,244,177,247,179,251,183,254,188,258,193,262,199,265,205,268,210,270,215,271,219,271,222,270,223,268,222,265,221,262,218,258,213,254,208,250,202],[794,113,799,103,807,96,815,92,822,93,827,99,830,108,829,119,826,130,820,139,812,145,804,146,797,142,793,135,792,124,794,113],[917,142,913,159,902,172,886,180,869,180,854,172,843,159,839,142,843,125,854,111,869,104,886,104,902,111,913,125,917,142],[197,269,193,286,182,299,165,305,148,303,134,293,126,278,126,261,134,245,148,236,165,234,182,240,193,253,197,269],[134,262,146,249,164,244,174,253],[619,167,744,192,764,206,744,214,603,194,592,181,600,167],[535,216,535,224,529,235,517,247,501,258,486,264,473,266,465,262,465,254,471,243,483,231,499,220,514,214,527,212,535,216],[907,164,911,159,916,154,920,150,924,147,927,145,929,144,930,144,931,146,930,149,928,153,926,158,922,163,918,169,914,174,910,179,906,184,902,187,898,190,896,192,894,192,893,191,893,188,894,185,896,180,899,175,903,170,907,164],[158,325,154,342,144,355,128,363,111,363,95,355,84,342,81,325,84,308,95,295,111,287,128,287,144,295,154,308,158,325],[994,197,991,215,980,230,964,239,945,241,928,236,914,223,907,206,907,188,914,171,928,159,945,153,964,155,980,164,991,179,994,197],[339,328,411,289,469,250],[917,188,931,172,954,166,966,177],[425,281,428,289,425,300,416,308,406,311,397,308,394,300,398,289,406,281,416,278,425,281],[811,253,808,264,798,275,782,283,762,290,740,292,719,291,701,287,689,279,684,269,686,258,696,248,712,239,733,233,755,230,776,231,793,236,806,243,811,253],[128,386,124,403,113,417,98,424,80,424,65,417,54,403,50,386,54,369,65,356,80,348,98,348,113,356,124,369,128,386],[375,339,371,354,361,366,346,372,330,370,317,361,309,347,309,331,317,317,330,308,346,306,361,311,371,323,375,339],[800,263,797,273,786,282,770,290,750,294,730,295,712,292,700,285,695,276,698,266,708,256,724,249,744,245,764,244,782,247,794,254,800,263],[60,378,73,364,92,358,103,369],[317,332,328,320,344,315,353,324],[610,346,602,355,589,359,571,360,552,355,533,347,518,335,509,322,506,310,510,299,521,292,536,290,555,292,574,299,592,309,604,321,611,334,610,346],[602,345,595,352,581,355,564,353,545,346,529,337,518,326,514,315,517,306,528,301,544,301,562,305,580,314,594,324,602,336,602,345],[306,370,301,364,297,358,295,353,295,349,297,347,300,346,304,348,309,352,315,357,320,363,324,369,327,375,328,379,327,382,325,383,321,383,316,380,311,375,306,370],[314,389,310,404,299,415,283,419,268,415,257,404,253,389,257,374,268,362,283,358,299,362,310,374,314,389],[678,322,700,292,739,300,761,328,758,364],[725,308,721,319,711,325,700,323,693,314,693,303,700,294,711,292,721,298,725,308],[753,357,744,364,729,366,713,362,696,353,684,340,679,327,681,315,690,308,704,306,721,310,737,320,749,332,755,345,753,357],[111,456,107,472,96,485,79,491,62,489,48,480,40,464,40,447,48,432,62,422,79,420,96,426,107,439,111,456],[492,369,525,350,564,361,581,389,567,439],[737,420,727,441,710,457,689,467,666,469,644,463,625,450,612,431,606,409,608,386,618,365,634,348,655,338,678,336,700,342,719,356,733,375,739,397,737,420],[303,447,299,464,288,478,273,485,255,485,240,478,229,464,225,447,229,430,240,417,255,409,273,409,288,417,299,430,303,447],[619,392,653,344,686,356,706,386,661,397],[576,420,569,426,555,428,538,425,520,418,504,407,493,396,490,385,493,376,504,372,520,373,538,378,555,387,569,398,576,410,576,420],[235,439,248,425,267,420,278,430],[554,436,559,458,556,480,546,500,530,516,510,525,488,527,467,522,448,509,434,492,426,470,425,447,432,426,445,408,463,395,484,389,506,391,527,400,543,416,554,436],[900,358,896,374,886,386,871,391,855,390,842,380,834,366,834,350,842,336,855,327,871,325,886,331,896,343,900,358],[122,503,118,520,108,533,92,541,75,541,59,533,48,520,44,503,48,486,59,472,75,465,92,465,108,472,118,486,122,503],[842,352,853,339,869,335,878,343],[55,495,67,481,86,475,97,485],[453,433,481,408,514,414,533,436,497,469,458,458],[301,496,293,502,285,505,278,507,272,506,269,504,269,499,271,493,276,486,282,480,290,474,298,469,306,466,312,466,317,468,319,471,318,477,314,483,308,490,301,496],[900,417,896,432,886,444,871,450,855,448,842,439,834,425,834,409,842,395,855,385,871,384,886,389,896,401,900,417],[367,528,363,546,351,560,334,568,316,568,299,560,287,546,283,528,287,510,299,495,316,487,334,487,351,495,363,510,367,528],[153,567,149,585,137,599,120,607,102,607,85,599,74,585,69,567,74,549,85,534,102,526,120,526,137,534,149,549,153,567],[864,475,860,492,848,505,832,511,815,509,801,499,793,484,793,466,801,451,815,441,832,439,848,445,860,458,864,475],[395,560,388,570,380,578,371,580,363,578,358,572,356,562,358,550,363,539,371,530,380,524,388,524,395,529,399,537,399,548,395,560],[801,468,813,454,831,449,840,459],[467,575,463,592,452,605,436,613,419,613,404,605,393,592,389,575,393,558,404,545,419,537,436,537,452,545,463,558,467,575],[814,514,810,531,798,544,782,550,765,548,751,538,743,523,743,505,751,490,765,480,782,478,798,484,810,497,814,514],[399,567,411,553,431,547,441,557],[203,636,199,654,187,669,170,677,152,677,135,669,124,654,119,636,124,618,135,604,152,595,170,595,187,604,199,618,203,636],[130,628,144,612,164,607,176,617],[719,558,716,575,705,589,689,596,672,596,656,589,646,575,642,558,646,541,656,528,672,520,689,520,705,528,716,541,719,558],[603,586,599,604,588,619,572,628,554,630,536,625,522,612,515,595,515,577,522,560,536,548,554,542,572,544,588,553,599,568,603,586],[747,528,750,539,750,549,746,557,740,561,732,561,724,556,717,548,712,537,711,527,712,517,717,511,724,509,733,512,740,519,747,528],[509,582,507,594,501,604,494,609,486,610,479,605,473,597,471,585,472,573,476,561,483,554,491,550,499,552,505,559,509,570,509,582],[652,551,664,536,684,531,694,541],[641,567,642,580,640,590,634,598,627,601,619,599,611,592,605,582,603,570,603,558,607,548,614,543,622,543,630,547,636,556,641,567],[197,678,217,644,236,647,272,636],[480,753,473,774,459,793,437,809,411,821,380,827,347,828,314,824,282,815,254,801,231,784,214,763,205,741,204,719,210,698,225,679,246,663,273,652,303,645,336,644,369,648,401,657,429,671,452,688,469,709,478,731,480,753],[441,734,434,752,420,768,400,780,376,787,348,790,319,787,292,779,268,767,249,751,236,733,231,714,234,696,244,679,261,665,284,655,310,650,339,650,367,655,393,665,415,679,430,696,439,715,441,734],[455,737,449,755,436,771,416,784,390,793,362,798,331,797,302,791,274,781,252,767,235,750,225,732,223,713,229,695,242,679,262,666,287,657,316,652,346,653,376,659,403,669,426,683,443,700,453,718,455,737],[986,583,982,601,970,616,954,624,935,624,918,616,907,601,903,583,907,565,918,551,935,543,954,543,970,551,982,565,986,583],[242,686,333,656,411,669,439,708,386,736,300,733],[272,678,306,706,358,708,400,678],[913,609,917,614,921,620,924,625,927,629,928,633,929,636,929,637,927,638,925,637,922,635,919,632,915,629,910,624,906,619,902,613,898,608,894,603,891,598,889,594,888,591,888,588,888,587,890,587,893,589,896,591,900,594,904,599,908,604,913,609],[914,642,910,660,898,674,881,682,863,682,846,674,835,660,831,642,835,624,846,609,863,601,881,601,898,609,910,624,914,642],[841,633,855,618,876,612,887,623],[804,667,807,679,806,690,802,699,796,704,788,704,779,700,771,692,765,681,763,669,763,657,767,648,774,643,782,643,791,647,798,656,804,667],[739,706,735,724,723,738,706,746,688,746,671,738,660,724,656,706,660,687,671,673,688,665,706,665,723,673,735,687,739,706],[300,733,317,783],[821,720,810,723,797,720,783,711,773,697,767,682,767,668,773,658,784,655,798,658,811,667,822,681,828,696,827,710,821,720],[603,753,599,772,587,788,570,798,551,800,532,794,517,781,509,763,509,743,517,725,532,712,551,706,570,708,587,718,599,734,603,753],[386,736,361,781],[648,722,651,734,650,745,646,754,639,759,631,759,622,754,615,746,610,735,607,723,608,711,612,703,619,698,627,698,636,702,643,711,648,722],[521,743,536,726,559,719,572,732],[461,739,522,739,528,778,489,794,464,789],[925,774,934,799,937,825,934,851,926,873,914,893,897,907,876,916,854,919,831,916,809,906,789,891,771,872,758,848,750,823,747,797,749,772,757,749,770,729,787,715,807,706,829,703,852,706,874,716,895,731,912,751,925,774],[753,769,808,708,875,714,928,775,936,844,883,906,808,892,764,850],[808,708,864,750,828,811,775,761],[828,811,858,839,892,814,864,750,878,717],[892,814,917,853,878,906,858,839]],"4":[[501,112,474,115,438,135,407,165,385,199,360,262,343,385],[493,129,449,149,390,221,374,265,360,349],[507,124,490,121,454,135,418,171],[535,126,515,126,471,146,449,168,426,218,424,279],[435,226,451,182,479,151,512,138,538,138,562,146,607,188,632,238,649,293,660,360],[443,388,432,343,432,271,440,229,465,179,488,160,515,154,554,182,576,221,588,257,593,301,588,385,562,388,562,396,618,396],[429,182,401,229,385,288,379,382,393,385,407,382,401,265,421,207],[593,207,615,268,621,326,615,385,593,385],[415,257,412,315,424,426,404,426,404,449,410,457,426,446,449,446,449,429,440,424,440,412],[601,224,610,224,615,235,638,326,640,382,626,388,621,385],[640,238,660,296,674,399,682,404,707,399,754,399],[343,382,271,385,265,390,240,393,218,410,171,626,146,788,143,846,157,868,188,882,301,912,312,921,346,924,607,882,840,854],[254,410,260,626,282,738,282,760,260,782,240,790,240,796,226,807,218,807,185,826,179,835,154,843],[265,393,274,404,288,410,393,404],[349,382,374,382],[479,368,465,374,460,385,443,385],[285,399,393,396,393,438,399,457],[479,368,493,371,496,379],[229,418,210,515,210,538,199,574,196,624],[499,368,538,368,551,376],[226,415,238,418,238,426],[276,412,274,460,288,462],[465,385,501,382,512,404,526,468,546,524,551,529,579,529,585,535,585,554,579,554],[410,393,415,412,410,424],[265,421,268,560],[490,404,446,407,443,396,496,393,501,410,501,454],[510,385,549,382],[649,376,651,410],[565,401,615,404],[682,385,754,382,760,388,768,446,832,640,832,657,851,732],[457,426,457,446,449,454,424,454],[568,404,582,454,632,454,662,521,674,532,688,532,690,526,682,479],[626,396,629,421],[674,390,712,393],[412,462,424,518,449,538,454,549,438,546,415,524,401,465,368,462,293,468,274,476,288,554],[660,404,660,418,674,421,676,460],[640,412,646,415,649,440,640,440,638,435,640,412],[626,421,632,449],[415,465,449,465],[462,535,462,512,449,462,501,460,512,476,532,543,560,551,571,549],[674,454,649,462,649,474,665,507,682,526],[529,476,524,479,524,490,535,526,543,529],[557,476,574,476,585,518,571,518,565,512,557,476],[551,479,540,482,551,518],[593,518,604,526,585,535],[288,571,304,699,326,804],[304,626,343,857],[32,740,143,738],[851,738,862,785,857,821,840,838,812,840,812,846,843,849],[857,738,968,735],[176,868,299,904,329,904,407,882,529,868,557,860],[154,904,204,904,229,918,276,924,312,921],[512,885,540,882]],"5":[[382,162,338,188,324,190,321,196],[388,168,374,182,332,199],[382,165,404,171,412,182],[596,215,554,243,543,260,507,290,474,285,465,240,429,193,351,212,326,204,307,204,299,212,299,226,310,254,268,299,268,315,293,335,340,343],[560,215,574,185,590,176,649,182,660,188,660,196,640,212,624,243,593,274,535,301,515,299],[293,224,254,271,260,299],[296,238,257,285],[557,215,562,218,615,193,632,199,649,196],[560,199,532,238],[660,188,674,188,688,196,696,221,696,246,718,262,718,271,688,307,688,318,696,321],[593,221,599,229,590,243,593,254],[538,249,540,243,526,251,521,265],[590,254,590,260,568,279,524,296],[162,360,376,362,407,354,476,351,496,346,546,346,574,354,610,357],[476,293,476,301,504,310,501,299,485,296],[574,299,621,285,638,288],[643,282,671,299,668,307,635,326,612,329,604,338],[718,271,724,276,724,293,715,310,693,338,679,340],[524,310,599,326,643,310,654,299],[160,365,168,371,282,374,290,379,371,376],[285,351,335,346],[510,312,543,326],[162,374,162,476,176,479,182,757],[376,349,421,338],[718,285,699,315],[435,338,474,340],[496,329,549,335,565,343,576,343,579,338],[293,385,288,418,288,493,188,490],[376,374,526,382],[615,340,724,365],[685,346,832,371,835,468,832,482,821,488,818,829,815,835,796,840,790,849,599,904],[362,388,357,443],[368,388,368,485,485,493,529,501,535,396],[529,388,535,390,543,376,557,371,646,371],[626,357,660,371,710,368,732,382,732,390,674,390],[554,385,560,468,557,493,549,507,549,738,554,762,543,893],[546,396,543,507,549,507],[182,479,210,476,288,482],[665,396,668,482],[676,396,679,474,674,488,671,688],[732,401,738,421,740,479,738,526],[221,846,374,876,374,646,379,507,385,501,526,515,532,521,535,593,529,599,532,643,526,707,529,746,524,751,526,768],[362,490,365,868],[285,507,290,510,296,851],[565,493,674,488],[568,504,646,499,651,590,662,668,660,829],[740,479,818,479],[32,765,179,762,182,840,201,843,210,851],[532,771,526,821,532,829,532,899,538,910],[196,851,193,857,249,862,538,921,626,921],[826,754,968,751],[379,876,535,907],[615,915,688,904]],"6":[[312,310,288,274,271,212,293,190,310,182,360,182,390,204,399,218,399,229,371,312,343,318,343,465,349,468,351,535,360,529,360,496,371,490,382,499,379,471,360,471],[282,226,326,226,332,232,354,226,354,232,385,232],[435,368,424,365,421,310,457,282,476,276,482,288,482,362,460,368,460,485,454,488,454,507],[296,468,307,460,307,318,321,315,324,465,318,471,318,535,285,535,285,471,276,468,274,607],[301,318,296,321,296,468,290,471],[462,290,460,360],[446,301,443,360],[371,318,371,471],[362,321,360,462,354,462],[432,310,432,368],[418,365,412,382,412,482,404,488,401,510,396,515],[440,365,440,488,432,532],[426,371,424,485,415,490],[482,362,485,371,468,385,471,476,474,393],[557,360,557,668,551,665,549,521,543,499,535,493,532,379,521,374,518,360,512,360,507,368,515,510],[488,368,485,485,490,490,493,515,501,521,501,532,496,538,468,535,465,488,460,482],[554,360,604,354,643,360,646,365,640,490,649,499,646,707],[204,510,193,501,196,454,212,438,246,424,249,507,260,512,260,593,271,612,268,840,274,849,290,851,346,849,346,760,385,754,385,543,390,538,390,526],[596,365,593,662,607,665,618,493,629,488,635,360],[221,446,212,460,210,624,179,626,176,618,188,596,188,507],[232,440,232,499],[701,379,707,379,710,396,707,435,701,440,710,512,707,540,693,538,693,432,699,426,701,379],[718,388,721,538,715,546,715,646,699,646],[721,390,732,390,754,404,751,432],[379,465,390,471,390,518],[196,512,193,590,188,593],[243,507,232,512,232,593,238,624,257,624],[240,510,246,593],[410,485,415,490,415,512,407,518,404,538,451,538,454,515,460,515],[749,538,757,535,757,435,738,432,735,535,743,546,743,643,751,649,812,649,815,679,835,685,843,699,843,735,838,751,826,768,804,785,804,790,882,793,882,940,840,951,846,968],[496,485,501,488,501,507,507,512,512,510],[524,485,529,496,524,507],[293,540,312,543,310,843],[429,546,429,757,471,757,476,762,474,876,349,871,340,879,274,876],[296,543,293,618],[351,543,351,738,357,740],[682,540,674,546,668,543,668,499,660,493,654,685],[390,538,396,757,412,754,412,546],[635,499,629,640,632,757,640,754,640,524],[368,546,362,574,362,721,357,738],[518,521,524,665,538,688,532,751,524,757,507,751,507,549,510,540,518,540],[679,493,682,535],[179,588,165,624,162,968],[471,543,471,724],[496,543,499,690,496,704,476,724],[254,596,254,618],[682,543,688,543,693,557,693,646,682,649,682,654,688,657,693,679,712,676,712,657],[665,549,665,646],[179,632,182,879],[671,551,674,649],[754,538,782,546,782,646],[679,551,679,624],[204,632,204,843],[290,624,296,629,296,843],[785,540,790,540,790,646],[621,676,612,682,612,754,604,754,601,682,593,682,590,690,593,751,571,754],[562,715,565,685,554,682,549,751,538,754],[726,665,729,676,765,676,765,662,785,662,785,657],[801,660,804,676,779,676],[621,688,618,782,635,782],[724,696,715,701,710,735,676,738,671,707,676,693,724,688,724,696,729,696],[738,693,743,699,774,696,782,704,785,735,829,738,832,701,826,693,765,685],[565,718,565,751,557,757,549,751],[682,704,704,701],[649,712,649,735,662,746,662,751,676,762,696,762],[654,746,651,751,657,765,682,779,690,793],[188,851,271,846],[638,771,638,790],[185,862,251,865,296,857],[585,807,612,801,621,793,688,804,688,857],[671,779,671,788,679,790,685,785],[346,851,346,874],[682,796,801,796],[196,888,179,885,176,968],[276,868,276,968],[207,882,201,968],[204,882,268,882,268,968],[296,868,343,868],[771,804,771,871,699,868,676,862],[312,885,293,885,293,968],[301,893,326,893,329,885],[340,879,346,885,346,968],[346,885,351,879,474,885,476,951,471,968],[779,807,779,865],[310,899,310,968],[482,885,629,876,635,871,779,882,874,871],[626,876,626,926],[776,871,874,860],[774,885,771,954,696,949,674,940],[688,968,701,960,715,968],[779,954,840,951],[793,968,826,968]],"7":[[453,156,447,172,432,180,415,177,404,164,404,147,415,134,432,131,447,139,453,156],[511,150,505,166,490,175,474,172,463,159,463,141,474,128,490,125,505,134,511,150],[397,169,391,186,377,194,360,191,349,178,349,161,360,148,377,145,391,153,397,169],[463,152,463,161,462,167,460,171,457,172,455,168,453,162,451,153,451,145,452,138,454,134,456,134,459,137,461,144,463,152],[406,161,407,169,407,176,406,180,403,181,400,178,397,172,394,164,393,156,393,149,394,145,397,144,400,147,403,153,406,161],[347,183,342,198,329,205,314,203,304,191,304,176,314,164,329,161,342,169,347,183],[569,150,564,166,549,175,532,172,521,159,521,141,532,128,549,125,564,134,569,150],[244,203,239,217,226,225,211,222,201,210,201,195,211,184,226,181,239,188,244,203],[521,150,521,158,519,165,517,169,514,169,512,165,510,158,509,150,510,142,512,135,514,131,517,131,519,135,521,142,521,150],[308,206,302,222,288,230,271,227,260,214,260,197,271,184,288,181,302,189,308,206],[625,153,619,169,604,177,588,174,577,161,577,144,588,131,604,128,619,137,625,153],[203,222,198,237,184,244,169,241,160,230,160,215,169,203,184,200,198,208,203,222],[578,152,577,160,575,167,573,170,570,170,568,166,567,159,566,151,567,143,569,136,572,133,574,133,577,137,578,143,578,152],[264,222,258,238,243,247,226,244,215,231,215,214,226,201,243,198,258,206,264,222],[169,244,164,261,149,269,132,266,121,253,121,236,132,223,149,220,164,228,169,244],[633,161,631,169,628,175,625,178,622,177,621,173,621,166,622,158,625,150,628,144,631,141,633,141,635,146,635,152,633,161],[686,167,681,183,667,193,650,193,636,183,631,167,636,150,650,140,667,140,681,150,686,167],[219,250,214,266,199,275,182,272,171,259,171,241,182,228,199,225,214,234,219,250],[125,272,119,288,104,297,88,294,77,281,77,264,87,251,104,248,119,256,125,272],[693,180,690,187,686,193,683,197,680,198,678,195,678,190,680,184,682,176,685,168,689,162,692,159,695,158,697,160,697,165,695,172,693,180],[744,189,739,205,725,215,708,215,694,205,689,189,694,173,708,162,725,162,739,173,744,189],[189,283,184,300,170,310,153,310,139,300,133,283,139,267,153,257,170,257,184,267,189,283],[565,208,562,217,549,228,527,241,502,251,478,257,460,258,452,253,455,244,468,233,490,221,515,210,539,204,557,203,565,208],[560,213,556,221,542,232,520,244,495,253,473,257,460,257,457,250,466,240,485,229,509,218,533,211,552,209,560,213],[103,303,97,319,82,327,65,324,54,311,54,294,65,281,82,278,97,287,103,303],[789,211,783,227,768,236,751,233,740,220,740,203,751,189,768,186,783,195,789,211],[92,336,86,352,71,361,54,358,43,345,43,328,54,314,71,311,86,320,92,336],[161,331,156,347,142,357,125,357,111,347,106,331,111,314,125,304,142,304,156,314,161,331],[456,294,450,314,434,327,414,330,396,322,385,305,385,284,396,267,414,259,434,262,450,275,456,294],[669,258,664,276,648,287,629,287,614,276,608,258,614,240,629,229,648,229,664,240,669,258],[814,242,808,258,793,266,776,263,765,250,765,233,776,220,793,217,808,226,814,242],[86,369,81,386,67,396,50,396,36,386,31,369,36,353,50,343,67,343,81,353,86,369],[153,369,147,386,134,396,116,396,103,386,97,369,103,353,116,343,134,343,147,353,153,369],[831,272,825,288,810,297,793,294,782,281,782,264,793,251,810,248,825,256,831,272],[609,291,617,301,619,312,615,319,606,321,594,317,584,308,579,297,580,288,587,283,598,284,609,291],[390,353,378,345,372,335,372,326,379,321,391,320,404,324,416,333,422,342,422,351,415,357,403,358,390,353],[86,406,81,422,67,432,50,432,36,422,31,406,36,389,50,379,67,379,81,389,86,406],[161,408,155,426,140,437,121,437,106,426,100,408,106,390,121,379,140,379,155,390,161,408],[592,350,586,370,571,383,550,386,532,377,521,360,521,340,532,323,550,314,571,317,586,330,592,350],[411,383,405,403,390,416,370,419,351,411,340,394,340,373,351,356,370,348,390,350,405,364,411,383],[847,303,841,321,826,332,807,332,792,321,786,303,792,285,807,274,826,274,841,285,847,303],[92,442,86,458,72,468,55,468,41,458,36,442,41,425,55,415,72,415,86,425,92,442],[183,450,177,470,160,482,140,482,123,470,117,450,123,430,140,418,160,418,177,430,183,450],[800,359,789,353,782,345,783,336,790,330,802,329,815,333,824,340,828,349,823,356,813,360,800,359],[106,481,100,497,86,507,69,507,55,497,50,481,55,464,69,454,86,454,100,464,106,481],[544,383,553,386,560,390,565,393,568,396,569,398,567,399,563,400,557,399,549,397,541,395,533,392,525,388,520,385,517,382,516,380,518,379,522,379,529,379,536,381,544,383],[569,433,564,454,549,469,528,475,507,469,492,454,486,433,492,412,507,397,528,392,549,397,564,412,569,433],[406,456,400,475,384,488,364,491,346,483,335,466,335,445,346,428,364,420,384,423,400,436,406,456],[197,489,191,508,174,521,154,521,137,508,131,489,137,469,154,457,174,457,191,469,197,489],[825,389,819,408,802,421,781,421,765,408,758,389,765,369,781,357,802,357,819,369,825,389],[136,525,130,545,113,557,92,557,76,545,69,525,76,505,92,493,113,493,130,505,136,525],[495,455,501,467,504,477,504,486,500,490,493,490,484,484,476,475,468,464,464,453,462,443,465,437,470,435,478,438,487,445,495,455],[228,519,221,539,205,551,184,551,167,539,161,519,167,500,184,488,205,488,221,500,228,519],[481,492,475,512,460,528,439,533,418,528,403,512,397,492,403,471,418,456,439,450,460,456,475,471,481,492],[731,461,772,419],[731,486,725,507,710,522,689,528,668,522,653,507,647,486,653,465,668,450,689,444,710,450,725,465,731,486],[811,419,819,431,832,441,893,465,911,476,915,486,914,492,894,514],[164,572,158,592,141,604,120,604,104,592,97,572,104,553,120,541,141,541,158,553,164,572],[264,556,258,575,241,587,220,587,204,575,197,556,204,536,220,524,241,524,258,536,264,556],[217,614,210,635,194,649,172,652,152,643,140,625,140,603,152,584,172,575,194,579,210,593,217,614],[308,594,303,614,287,627,267,630,249,622,238,605,238,584,249,567,267,559,287,562,303,575,308,594],[791,597,785,628,767,653,740,668,709,671,679,662,656,641,644,613,644,582,656,553,679,533,709,523,740,526,767,542,785,567,791,597],[367,628,360,649,344,663,322,666,302,657,290,639,290,617,302,598,322,589,344,592,360,607,367,628],[778,597,772,624,755,645,730,657,703,657,679,645,662,624,656,597,662,571,679,549,703,538,730,538,755,549,772,571,778,597],[264,661,258,682,243,697,222,703,201,697,186,682,181,661,186,640,201,625,222,619,243,625,258,640,264,661],[939,553,933,572,918,586,898,589,879,580,868,563,868,543,879,525,898,517,918,520,933,533,939,553],[667,578,680,556,719,553,729,577,686,602],[431,667,425,688,410,703,389,708,368,703,353,688,347,667,353,646,368,631,389,625,410,631,425,646,431,667],[965,600,959,625,942,645,918,654,892,651,871,636,858,613,858,587,871,564,892,549,918,546,942,555,959,575,965,600],[322,700,317,721,301,736,281,742,260,736,244,721,239,700,244,679,260,664,281,658,301,664,317,679,322,700],[956,600,950,622,933,638,911,644,889,638,873,622,867,600,873,578,889,562,911,556,933,562,950,578,956,600],[875,586,884,570,912,568,920,585,889,604],[424,685,428,678,432,672,436,666,440,663,442,662,444,662,444,665,443,670,441,676,438,683,434,691,430,698,426,705,422,710,418,713,416,715,414,714,414,711,415,706,417,700,420,693,424,685],[506,708,499,729,483,744,461,747,441,738,429,719,429,697,441,679,461,670,483,673,499,687,506,708],[406,750,400,773,384,791,362,800,338,797,318,783,307,762,307,738,318,717,338,703,362,700,384,709,400,727,406,750],[967,689,960,712,943,730,919,736,896,730,879,712,872,689,879,665,896,648,919,642,943,648,960,665,967,689],[600,750,594,772,578,788,556,794,533,788,517,772,511,750,517,728,533,712,556,706,578,712,594,728,600,750],[401,766,405,758,409,749,412,742,416,737,419,734,421,733,422,734,423,737,423,743,422,750,420,758,417,767,414,776,410,785,406,792,403,798,400,803,397,805,395,805,394,803,394,798,394,792,396,784,398,776,401,766],[517,789,511,813,494,832,470,841,445,838,424,824,413,802,413,776,424,754,445,740,470,736,494,745,511,764,517,789],[867,700,861,718,846,729,827,729,811,718,806,700,811,682,827,671,846,671,861,682,867,700],[697,753,692,774,676,789,656,794,635,789,619,774,614,753,619,732,635,717,656,711,676,717,692,732,697,753],[875,695,876,703,876,711,875,716,873,719,871,718,869,715,866,708,864,701,863,692,863,684,864,677,865,673,867,672,869,674,872,679,874,686,875,695],[794,728,788,747,771,759,751,759,734,747,728,728,734,708,751,696,771,696,788,708,794,728],[615,752,615,762,613,770,611,778,609,782,606,783,604,782,601,777,600,770,599,761,599,751,599,741,601,732,603,725,605,721,608,719,610,721,613,726,614,733,615,742,615,752],[809,710,812,720,812,729,810,734,806,736,801,733,795,726,791,717,788,707,788,698,790,693,794,691,799,694,805,701,809,710],[728,736,729,750,724,760,716,765,706,761,699,750,695,736,697,723,704,715,714,715,723,723,728,736],[897,756,891,779,876,797,853,805,829,802,810,789,799,768,799,744,810,722,829,709,853,706,876,714,891,732,897,756],[512,800,517,786,523,774,531,767,538,764,544,767,549,775,551,787,550,801,547,816,541,829,534,838,527,843,520,843,514,838,511,828,510,815,512,800],[650,819,644,844,627,863,604,872,579,869,558,854,546,832,546,807,558,784,579,770,604,767,627,776,644,795,650,819],[786,803,780,827,763,846,740,855,715,852,694,838,682,815,682,790,694,768,715,753,740,750,763,759,780,778,786,803],[780,783,776,772,774,761,773,751,774,745,778,743,783,744,788,749,795,758,800,768,805,780,809,791,810,802,810,809,807,814,803,814,798,811,792,804,786,795,780,783],[647,813,646,799,648,786,652,776,659,771,666,772,673,778,679,788,683,801,685,816,684,830,681,842,675,849,668,851,661,848,655,840,650,828,647,813]],"8":[[954,43,965,43,965,60,938,76,901,110,888,115,746,229,757,254,749,271,721,290,612,396,607,396,590,415,551,443,521,476,496,493,460,532,449,532,438,543,429,560,435,604,412,629,399,638,379,640,365,635,360,626],[943,32,943,38,926,35,924,51,910,65,738,196],[965,46,740,218,735,229,740,229],[860,110,560,340],[729,218,626,301,507,388,499,399,462,418,451,407,462,390,501,379,554,338,546,315],[546,318,535,315,524,329,476,362,468,351,526,304,524,296,512,299,468,340,462,340,432,376,415,382,407,396,374,418,365,429,346,443,340,438,326,440,321,449,324,460,315,468,293,476,257,510,271,540,290,554,296,554,324,524,338,521],[735,238,724,249,696,257,696,265],[685,271,660,285,660,290,615,321],[699,271,688,279,682,299],[679,293,646,312,646,318,629,329,629,357,615,371],[479,429,604,326,618,326,618,335,435,474,435,479],[674,307,651,332,632,340],[624,346,615,349,599,379,462,507,454,507,440,490,421,485,426,476],[424,362,415,365,407,379],[454,360,468,365,468,376,457,379,446,393,435,390,426,379],[457,365,426,390],[438,399,421,390,362,443,338,457,329,451],[432,399,354,465],[462,426,462,438,449,443,357,524,351,546,324,590,324,601,296,654,282,701,271,715,251,721,246,665,290,649,315,579,349,529,349,515,454,432],[490,404,471,426,457,426,443,412,376,468,376,476,388,476,449,426],[335,462,340,476,307,504,296,507,285,521,268,510],[329,468,296,488,271,510],[324,526,326,538,301,579,282,629,254,651,229,651,176,690,32,829],[354,476,357,485,340,496,332,510,349,504,376,476],[429,501,446,510,446,521,332,601],[412,510,426,507,429,499,415,501,415,518,426,521,429,512],[424,549,410,560],[365,621,374,629,390,632,424,607,426,582,415,568,396,574,379,593,385,612,399,624],[393,621,382,624,374,604,362,601,346,632,343,679,351,699,360,704,357,718,324,743,301,751,290,746,282,749,254,774],[226,665,129,751,62,824,49,826,35,840,35,849,76,888],[318,635,307,668,324,710,338,712,343,707,329,682,326,640,318,635],[238,660,224,679,224,701,232,710,232,738,224,746,207,785],[174,751,146,785,138,785,124,799],[324,721,324,726,310,735],[124,782,79,835,62,824],[260,779,243,815,188,899,185,910,171,926,165,926,162,951],[60,832,85,851,88,860,96,862,160,929],[32,854,32,860,126,960],[93,876,90,874,76,885],[82,893,85,896,99,879,104,882,90,899,93,907],[110,888,112,896,99,912,112,915,121,901,118,899,110,907],[179,926,190,929,254,918,296,904,368,890,379,882,410,882],[129,907,112,924,107,921,110,915],[138,910,115,932],[76,968,149,968,238,943,379,929],[32,943,32,949,43,957,112,946],[118,932,132,954,143,960]],"9":[[171,32,240,32],[60,54,65,54,68,68,54,90,74,96],[293,32,374,32],[615,132,588,129,521,110,501,112,490,129,499,179,540,324,540,343,549,357,549,410,543,424,546,446,524,485,518,512],[576,154,601,143,665,149,671,160,693,154,715,157],[538,154,526,154,512,176,521,188,518,196,551,312,551,340,560,354,554,379,560,407,554,418,557,449,540,474,526,521,543,529,543,540,515,546],[79,257,79,290,90,288,99,271,96,260,104,254,107,262,99,268],[726,190,749,188,785,165,815,157],[724,201,749,199,776,188,799,171,821,165,854,174,888,174],[568,218,574,224,568,240,557,249,546,271],[238,326,246,321,293,315,290,307,282,307,274,296,285,276,326,276,332,293,324,312,329,315],[954,165,932,171,904,188,901,199,962,171],[590,254,568,296,562,321],[88,354,62,360,60,351,74,351,74,343,88,343,93,349,115,346,135,365,154,399,171,410,188,401,193,385,210,365,207,351],[240,335,276,326,326,324],[329,312,382,329,382,346,404,354,424,374,435,374,449,360,474,354,499,362,515,379,526,407,529,440,512,488,493,510],[226,354,226,338,251,343,326,335,357,338],[65,365,82,371,93,385,107,454,104,479,110,488],[99,371,104,371,118,399,135,454,138,482,118,488,118,512,32,518],[238,346,240,357,271,357,271,351,238,346],[268,365,232,362,210,379,190,432,190,479,238,479,249,474,254,412,262,382,274,371,268,365],[104,390,124,479],[582,321,599,326,601,335,568,371,565,385,576,385,585,374],[171,410,179,551],[449,501,451,451,440,412,440,390,457,376,471,376,499,401,501,449,488,479,457,504],[390,388,407,426,412,457,404,460,399,451,382,454],[968,368,846,396,696,440,621,485,601,507,585,554,565,562],[593,393,638,407,640,418,579,457],[190,485,190,496,224,504,235,501,235,488],[518,438,507,476,482,504,476,501],[860,401,968,379],[562,440,574,438,574,449,554,468,546,488],[779,424,860,415,932,415,943,410],[846,410,968,401],[240,515,218,529,215,554,224,629,238,665],[701,451,626,493,621,507,632,538,629,546,610,546],[32,560,79,562,93,554,132,551],[293,507,432,507,507,521,512,535,499,551,451,557,451,524,446,518,293,515],[760,432,851,435,968,457],[746,438,762,443,838,443,843,449,857,446,862,451],[32,571,62,574,149,565,210,565],[229,535,240,546,285,554,410,554],[32,582,140,588],[235,549,238,610,257,615,290,615,307,610,307,560],[32,590,101,596,154,593],[860,454,910,454,943,462,951,471,968,471],[32,601,210,601],[710,490,718,488,724,499,735,501,743,524,754,524,790,551,838,571],[685,493,690,501,738,518],[307,562,393,565,443,560],[610,515,599,535,599,551,615,568,624,568,638,554,657,546,688,543],[32,612,76,612,90,618,149,618,182,612],[635,515,668,529,699,535],[460,568,457,615,515,635,524,574,538,549],[32,635,60,646,110,651],[551,565,562,571,585,568,615,579,635,610,635,640],[821,521,826,554,838,557,840,565,865,585,910,604],[524,679,540,615,538,576,532,579,529,624,512,701,529,701,557,688,568,688,599,668],[646,601,660,574,688,554,721,554,746,562,801,568,849,588],[829,526,843,551,868,574],[32,665,115,671,121,665,160,671,235,665],[593,588,582,588,593,662,588,668,576,671,551,632,543,629],[301,671,243,668,238,679,193,685,138,701,115,712,101,726,99,751,121,774,121,779,182,807,218,815,232,829,260,840,340,854,415,857,424,862,435,857,449,860],[696,590,688,574,679,576,679,585,701,610,732,624],[590,593,601,649,610,654],[654,604,651,635,665,679,674,679,693,654,726,638,771,643],[901,574,899,571,918,604,929,610],[724,607,749,626,785,635,801,646,843,660,846,665,851,665,851,638,843,643,843,651],[932,585,946,604,968,662,968,701],[646,643,654,676,618,696],[932,599,960,671,960,740,951,760,932,779,926,796,912,801,910,812],[110,746,132,768,174,782,229,793,282,796],[607,685,604,693,501,749,479,749,471,760,543,760],[860,654,865,649,874,654,890,682,885,690,896,696,901,710,899,718,876,735,879,732],[282,749,296,765,296,788,276,788,274,782],[721,676,724,688,738,688,746,696,762,699,771,707,779,704,788,712,804,715,829,729,849,724,874,751],[346,796,471,796,488,790,540,788,585,771,640,740,651,743,649,751,607,768,601,776],[140,779,165,790,215,801,293,804,315,810,474,804,551,796,579,785],[629,707,651,718,662,718,674,707,738,704,757,710],[899,682,915,726,910,729,910,760,893,757,890,738],[554,818,640,782,665,754,674,754,799,799,874,832,968,860],[221,821,218,829,226,838,246,846,310,857],[565,796,607,788,638,774],[57,882,74,890,107,896,115,907,126,907,132,912,157,912,171,918,193,915,201,921,229,924],[235,876,240,879,249,874,265,879,271,888,299,893,299,899,357,882,493,890,504,901,524,907,560,893],[443,882,493,876,515,888,535,885],[338,899,357,896,374,901,421,896,432,904,460,901,468,910,488,907,493,899],[512,874,546,879,562,871,629,876,638,871,651,874,665,868,726,871],[635,888,679,893,696,885,790,882],[518,929,543,929,546,935,568,943,585,943,593,938],[424,965,438,960,443,951,474,957,482,949,493,954,529,951,532,957,543,957],[543,954,560,951,576,962,615,957,629,962,643,951,690,957,696,951,707,951,712,968]],"10":[[149,124,599,124,604,32],[146,129,849,132,849,124,607,124],[896,151,96,149,96,157,293,160,896,157],[49,174,65,174,65,165,924,165],[65,174,924,171],[57,224,54,221,54,235,46,232,46,190,51,185,951,185,951,218,943,218,938,207,924,210,918,218,899,218,890,207,882,207,868,218,851,218,846,210,832,207,821,218,801,218,793,207,779,207,768,218,754,218,743,207,732,207,718,218,704,218,693,207,682,207,671,218,660,218,649,207,635,207,624,218,615,218,599,207],[57,199,893,199],[49,210,57,210,76,235,107,257,107,271],[74,221,90,207,101,207,110,215,146,207,154,215,171,215,179,207,193,207,201,215,215,215,226,207],[79,226,93,215,115,226,135,221,138,215,165,226,190,215,196,224,212,226,226,215,235,215,246,226,262,226,274,215,282,215,293,226,310,226,326,215,338,226,351,226,365,215,374,215,379,224,396,226,410,215,418,215,429,226,443,226,454,215,462,215,474,226,490,226,507,215,518,226,535,226,546,215,554,215,565,226,579,226,599,215,612,226,626,226,646,215,657,226,674,226,690,215,701,226,724,226,740,215,751,226,771,226,790,215,799,226,824,226,835,215],[96,226,118,240,871,238,876,232,871,226],[149,262,149,360,154,362,154,374,135,376,140,257,168,260],[174,290,212,290,215,285,279,262,279,257,293,254,324,257,324,262,360,271,371,279],[112,271,112,668],[549,257,549,271,457,271,457,465],[451,262,449,496,460,507,474,507,488,496,488,482,479,471,465,468,449,474],[585,290,596,276,621,274,649,257,696,254,732,271,746,288,754,288,757,299],[104,346,104,662],[940,215,896,251,896,332],[368,385,365,412,335,418,326,385,310,382,299,374,301,351,329,343,332,357,340,360,340,346,354,335,354,329,365,326,374,332,371,354,396,354,401,368,410,371,410,388,415,388],[754,312,765,315,788,307,818,307,854,315,854,254,862,251,865,326,860,326,854,315],[157,418,185,418,185,396,168,388,157,393,157,418,151,424,154,440],[715,301,718,310,710,318,707,332,715,332,729,312,743,310],[568,326,574,335,574,396,582,415,593,421,593,435],[296,412,307,404,307,390,282,376,274,382,276,407,296,412,304,443,332,440,332,424],[226,399,235,393,254,393,260,407,257,415,249,421,226,418,226,399],[851,343,860,338,868,340,854,440,815,440,818,390,779,390,779,440,682,440,679,396,649,396,646,440,588,440,582,451,862,451,865,465,854,512,854,560],[421,374,426,388,424,443,410,443,407,418,385,415],[754,354,754,343,743,340,729,360,738,371,762,371,771,379,788,379],[721,349,712,354,710,368,679,396],[743,357,779,357,785,346,793,346,799,354,826,362],[224,565,221,549,210,543,201,560,199,588,168,588,165,612,138,612,140,454,424,454,424,515],[896,379,893,649,865,651,862,626,588,629,585,624],[740,382,738,393,726,390,707,399,704,410,699,410,704,418,701,432],[574,415,574,540,543,532,524,535],[521,462,515,471,493,471,485,462,485,446,499,438,512,438,524,454,543,457,554,474,549,490,535,496,526,493,524,499],[374,482,362,488,357,507,326,524,326,532,340,535,351,526,351,521],[226,549,232,549,238,562,243,562,238,532,246,532,271,565],[196,612,274,610,288,604,368,607,368,576,401,576,410,571,407,562,385,560,379,554,382,546,401,546],[496,535,499,512,512,504,532,507,526,518,529,535],[404,540,404,532,374,535,368,543,340,546,340,557,349,562,376,562],[474,518,474,524,462,526,462,535,476,540,474,551,435,535],[832,460,832,490,824,501,821,529,810,529,804,524,801,504,785,504,779,510],[690,501,693,496,685,493,668,504,643,510,632,529,635,535,674,535,679,554,662,560,657,551,643,551,643,576,621,593,593,593,593,612,618,612,621,593],[874,451,874,607,868,621],[699,510,738,524,743,535,757,532,749,524,740,526],[701,518,688,518,682,532,690,540,690,560,704,565],[521,574,521,565,507,568,510,579,532,585,540,576,557,576,565,585],[210,682,199,674,174,674,162,685,138,679,138,632,424,629,426,693,401,699],[843,512,840,565,854,568,865,599,862,612,843,612],[449,590,462,599,438,607,435,635,440,638,443,629],[501,590,493,604,471,610,471,601,488,588,501,590],[568,590,554,596,560,618,549,629,540,624,518,629,515,651],[96,668,60,676,60,690,71,699,71,704,60,710],[451,610,451,621,490,621,485,646,485,693],[568,593,576,599,574,688],[207,671,235,676,235,665,249,668,257,676,251,699,238,701,235,688,210,682,185,699,176,693,174,710],[624,612,768,612,771,593,788,593,790,607],[349,657,332,654,315,662,307,682,326,685,340,679,340,671,349,668],[457,632,457,701,482,715,493,738,501,738,507,729,512,749,521,749,529,738,538,738,546,749,554,743,551,732,540,729,538,712,546,712,546,721,557,724,562,738,574,738,576,729,585,726,588,746,582,751,585,768,579,774,579,785],[79,701,85,699,90,704,96,721,126,724,135,740],[390,660,399,654,404,657,399,676,382,682,374,679,354,696],[507,665,507,632,499,632,499,679,507,682],[774,612,804,610,807,593,824,593,824,612,835,612,838,593,854,590],[49,743,57,726,79,721,79,732,57,740,51,749],[271,707,276,701,293,704,299,693,276,690,265,699,276,715],[171,740,146,740,140,729,174,715,179,735,193,732,199,721,251,712,285,726,290,735,276,757,262,751,257,738],[207,729,199,746,182,749,171,757,162,779,179,776,179,765,199,762,196,785,204,790,204,824,240,826,262,818,262,801,271,788,351,782,354,751,365,743,371,718,385,710],[840,635,840,660,829,676,768,668,762,662,729,668,710,682,701,707,712,724,721,724,729,712,793,712,804,690,821,676],[476,704,521,688,562,690,582,699,596,715,601,757,610,762,632,762,638,746,632,740,618,740],[324,771,338,762,338,757,329,751,326,740,307,740,301,757,315,762,310,776,312,782],[43,785,62,790,62,796,54,799,60,807,99,807,154,796],[882,682,893,679,907,685,918,699,951,718,954,732,946,743,926,749,910,740,907,726],[151,807,143,821,143,838,207,838,215,868,212,874],[551,768,557,774,557,785,543,785,538,771,507,760,510,774,521,774,526,782,538,779],[371,799,379,812,432,818,465,812,460,860,451,874,399,874,388,840,388,812],[490,785,499,788,496,840,485,840,479,835,479,807,488,799,490,785],[307,815,304,829,315,840,318,868,324,874,346,871],[579,793,621,788,643,790,662,771],[146,846,138,849,138,862,210,854],[132,865,118,874,71,876,68,885,107,888,140,876],[140,888,165,879,232,882,276,868,310,874,318,868],[885,751,874,779,854,779,846,771,846,765,860,768],[629,818,626,832,635,843,638,874,601,868,546,882,496,876,488,885,468,882],[507,812,507,843,515,868,554,871,568,860],[749,785,674,790,674,815],[732,788,732,799,743,815,738,829,743,832,754,876],[818,779,832,782,838,793,846,790,876,804,938,804,946,799,954,779],[354,876,379,871,407,888,457,885],[743,818,771,826,807,826,799,838,793,868,788,874,776,874,776,882,788,879],[857,807,857,846,862,862,871,874,890,876],[788,882,807,876,818,882,846,879,885,888,924,888,943,882,968,885]],"11":[[185,282,543,226,574,226,838,268,885,279,890,285,888,293,865,299,860,376,879,388,874,393,860,393,851,401],[201,429,112,404,101,354,101,324,110,296,215,318,446,382,693,326],[118,304,112,332,118,393],[429,390,140,315,129,315,126,324,132,390,457,496],[524,379,854,299],[321,338,454,374],[696,321,718,321,785,304,790,299,857,288],[118,676,140,690,538,838,562,835,601,812,612,799,693,757,696,751,807,696,840,674,893,651,899,635,885,626,874,626,812,662,762,685,760,690,588,776,585,782,560,790,546,801,529,801,121,657,118,588,129,585,526,712,549,712,560,701,599,682,607,682,757,607,896,546,893,538,876,532,876,524,893,518,893,510,882,504,888,426,904,424,907,412,899,407,854,401],[165,457,329,482,401,499,424,512,465,524,462,501,468,493,471,424,460,399],[149,454,218,429,412,493,454,512,462,510],[432,396,454,401],[207,443,307,474],[112,562,135,551,129,526,129,471,135,460,401,507],[665,401,701,396,785,399,824,393,862,379],[146,468,143,526,151,551,149,560],[160,485,157,474,174,474,412,515],[468,521,501,524,538,538,588,546,876,432],[157,488,157,524,165,554],[168,488,388,524,471,543],[574,518,665,493,807,440,824,429,851,424],[521,524,568,535,590,535,768,465],[135,551,143,571,168,579,193,579,354,610,551,654,582,665,626,657,693,626],[115,774,104,762,99,715,101,682,112,676,112,671,101,665,93,638,96,574,104,568,532,704,543,704,546,699],[157,565,335,596,593,657],[107,579,110,660],[526,524,532,518,582,529],[412,543,451,551,496,571,535,576],[254,574,343,588,590,643],[193,588,543,699,607,671],[704,557,721,554,757,535,782,532,785,524,838,515,865,504,874,507],[871,538,699,624],[596,557,590,579,593,660],[118,671,121,668,529,824,543,824,546,818,557,818,601,799,643,771,854,657],[124,690,124,743],[876,565,868,599,871,621],[393,679,488,707],[885,638,865,651],[540,724,546,726,538,765,543,793],[868,671,874,726],[640,765,596,790,551,804],[538,846,543,860,543,899]],"12":[[610,112,612,107,632,107,635,112,643,112,646,121],[588,140,588,112,604,112,601,146,607,146,604,251,599,262,601,304,593,310,588,190,590,149,601,143],[635,112,635,146,629,149,629,307,646,318,657,318,657,312],[646,126,651,129,651,149],[579,154,576,218,582,251,582,307,571,326,549,346,532,382,526,826,538,862,529,871,529,968],[640,146,646,149,649,238,643,299],[654,235,657,307],[476,335,474,326,482,324,504,396,512,449,512,507,499,549,460,593,432,610,357,610,326,588,290,549,276,512,276,446,290,379,310,321,318,326,329,321,349,321,357,340,340,460],[318,326,288,451,288,512,299,540,312,551,343,532,340,476,349,471,457,471,468,479,465,485],[468,326,454,324,451,335,476,335,482,343,504,451,501,468],[460,343,443,343,457,432],[468,340,482,385,493,462],[657,318,693,354,707,388,710,410,710,835,701,862,710,882,710,968],[657,335,635,368,640,393,643,590,640,832,646,849,682,854,696,846,704,818,701,404,688,362,665,338,657,335],[560,476,557,449,543,438,543,390,554,362,562,354,574,354,582,368,574,390,579,849,574,857,557,857,549,849,549,838,571,835],[312,476,332,471],[379,549,368,546,360,535,354,482,451,482,457,501,451,526,443,540,429,549],[499,474,493,474,493,510,485,532,465,551,462,562,426,590],[468,485,465,524,451,551],[562,479,560,565,546,604,549,838],[493,532,479,557],[362,615,376,632,410,635,424,621,426,610],[371,624,376,618,412,618],[379,646,385,707,376,788,379,804,371,818,329,854,290,851,296,843,318,843,343,829],[396,640,396,729,401,743,393,790],[588,801,590,682,601,679,601,832,596,840,588,840],[32,796,376,793],[382,785,388,788,388,812,379,824],[399,788,407,793,399,804],[415,793,521,793],[368,810,351,824],[401,804,412,824,421,826],[365,832,438,829,468,849,496,849],[388,838,385,876,407,876,404,862],[290,857,288,865,293,871,360,876],[290,860,346,868,368,865,371,857],[426,838,435,843,426,846,418,860,421,876,412,876],[399,843,401,854,415,851,421,857],[468,838,493,843,493,849],[607,824,610,849,604,865],[543,865,554,871,615,871,612,843],[376,882,376,910],[385,885,390,968],[421,882,424,893,410,907,410,968],[635,846,624,849,624,865,651,860],[665,840,688,840],[404,885,401,893,415,899],[576,860,607,860],[546,879,543,968],[401,907,396,929,396,968],[551,882,576,888,576,968],[635,871,646,876,693,871,699,876,704,968],[649,876,643,885,643,968]],"13":[[821,771,282,796,224,788,218,679,221,154,207,154,201,674,204,854,262,874,318,874,626,854,835,849,832,835,788,832],[226,154,496,162,496,260,254,257,257,271,732,279,746,274],[504,165,507,260],[746,204,743,182,754,171,765,174,765,265,746,265],[538,274,535,285,515,288,496,299,499,376,493,385,254,385,254,396,501,401],[507,257,532,257,538,262,554,260,557,254],[607,260,649,260,662,265,665,257],[743,246,740,265,724,262],[665,262,704,265,707,260],[771,265,807,268,807,279,762,282,765,385,740,388,740,335],[690,285,690,304,649,307,649,321,638,321],[582,301,649,307],[582,310,582,321,574,321,574,382,565,382,565,368,546,368],[507,318,510,343,549,343,549,318,521,318],[599,310,599,362],[743,293,743,321],[621,321,632,321,632,351,621,351],[649,321,718,321],[510,346,507,385],[615,332,615,360,607,360,607,351,615,351],[735,321,724,321,724,385,715,385,715,365],[690,349,690,376,699,376,699,354],[743,346,751,346,754,365,740,368],[632,382,632,388,624,388,624,368,632,368,632,382,657,382,657,374],[638,368,682,368,682,382,701,382],[501,399,735,399],[529,415,532,424,512,424,512,507,501,507,501,415,526,404,657,407,657,424,649,424],[565,412,565,424,549,424,549,440,532,440,532,454,521,457],[612,424,649,424,649,412],[774,385,807,388,810,393,804,407,771,415],[662,407,715,404],[557,424,557,488,565,488,565,429],[590,482,590,449,599,449,599,424,607,424,604,488],[743,410,740,399,807,399],[762,401,762,504,740,504,740,496,754,490,754,474,746,471],[640,429,640,440,682,440,682,424,657,424],[682,424,699,424,699,471,718,471],[529,457,532,488,549,488,549,451],[229,535,262,526,268,510,493,504],[732,432,724,432,724,471,732,471],[271,521,504,524,549,518],[649,462,649,471,632,471,632,479,624,482],[754,454,754,462,740,465,740,490],[532,490,532,507,549,507,549,499,532,499],[582,488,582,496,554,499],[599,499,599,507,590,507,590,496,615,499],[732,524,729,515,557,518,549,526,499,538,496,649,590,649],[549,535,549,601,521,601],[607,524,607,568,596,568],[599,524,599,579],[657,518,657,535,712,535,715,524],[510,543,510,638],[749,518,765,521,762,638,724,638,724,588],[746,524,738,535,749,535,751,540,740,540],[657,540,657,551,649,551,649,593],[657,551,696,551,699,543],[582,568,582,585,565,585,565,596],[735,543,724,543,724,582,735,582],[649,568,632,568,632,599,640,599,643,576],[624,571,624,615,649,615],[582,590,582,632,565,632,565,607],[590,590,590,640,571,640],[671,576,682,574,682,582,690,582,690,574,718,574],[754,576,749,565,740,568,740,585],[496,649,268,654,265,662,271,668,507,662,546,657,549,665,499,674,499,774,743,762,810,765],[549,607,549,635,524,632,524,624],[740,582,754,582,754,590,740,590,740,599,749,596],[718,599,707,599,707,590,715,590,712,615,707,615,707,604],[740,599,740,629,749,632],[621,640,640,640,640,624,657,626],[596,649,740,646],[649,657,560,657,554,662,557,668,699,665,740,660],[671,638,718,638],[582,657,579,712],[657,657,715,654,715,662],[512,679,512,762],[751,646,796,640,824,643,821,651,762,657,765,754],[565,674,565,757],[540,688,540,754,524,754,524,762],[757,657,740,654,740,676,754,676,751,662],[715,668,715,693,699,693,699,740,682,740,682,715],[549,699,549,762],[754,676,751,707,740,707,740,682],[557,710,557,738,540,738],[724,682,724,757],[229,779,490,768],[251,785,493,776],[710,701,707,751],[665,715,665,726,649,726,649,746],[285,807,829,782,840,796,840,826,832,835],[751,707,754,724,729,724],[754,724,754,729,740,732,740,746,749,746]],"14":[[801,260,693,271,693,221,688,221,685,271,646,279,629,279,490,240,371,254,365,260,351,257,346,262,346,293,246,307,171,279,132,282,132,399,126,404,79,412,88,721,99,735,110,738,218,812,243,821,899,682,907,676,915,382,907,379,843,390],[151,290,257,329,612,285],[368,265,424,282],[699,224,824,254,826,260,812,268,765,274,749,271,721,279,643,288,643,335,740,326,790,343,824,338],[351,293,424,288],[835,257,829,368],[254,454,254,421,262,412,635,362],[685,290,685,324],[835,265,840,265,838,374],[193,462,226,479,810,396,818,382,829,379,838,388],[196,451,226,465,249,460,293,460,807,382],[262,760,257,496,268,490,829,407,835,410,832,579,840,579,838,568],[640,343,643,399],[649,360,762,346],[846,357,899,371],[229,479,235,810],[865,426,862,415,871,401,888,399,896,404,899,485],[32,554,74,549],[865,649,257,768,249,776,249,790,257,796,388,765,888,665],[832,579,832,646],[854,660,896,657]],"15":[[268,154,779,154,782,126,779,121,262,118,265,612],[274,162,274,265,279,268],[512,160,512,612,288,624],[288,160,288,512],[312,157,421,160,426,162,426,174],[296,160,296,385],[312,165,315,615],[304,179,304,268],[465,160,465,388,474,390,474,512],[474,160,474,390],[488,160,488,512],[521,160,521,268,532,268,535,260,532,168,543,160],[526,160,526,390],[546,176,549,604],[651,171,651,162,688,162],[688,160,688,501,696,501,696,160],[557,185,554,504],[740,162,740,376],[749,165,749,265,740,265],[776,162,776,610],[768,165,765,610],[279,276,274,276,274,385,282,388],[304,279,304,382],[532,268,532,276,521,276,521,388,529,388],[532,276,535,507,521,507,521,393],[749,271,746,501],[296,390,296,518,288,518,290,615],[274,404,274,504],[304,401,307,501],[479,388,479,399,465,399,465,510,474,510],[526,399,526,507],[740,396,738,607,657,604,557,610],[276,515,274,618],[321,515,432,510,429,590],[310,515,304,521,307,551],[296,518,299,615],[321,524,432,521],[432,518,465,518,468,524,465,607],[535,504,535,604],[557,504,651,501],[465,518,488,518,488,607],[521,512,518,612],[521,515,526,515,526,604],[474,524,474,607],[654,512,557,515,557,604],[307,568,307,612],[685,596,688,510,696,510,696,596],[743,507,749,510,746,607],[235,682,243,676,268,676,307,693,774,668,779,660,779,626,774,618,710,618,304,638,265,624,262,676],[526,612,549,610],[288,696,307,704,743,682,749,676],[282,690,282,849,288,857,290,885,318,904,335,907,735,874,740,868,738,838,329,868,315,865,290,849],[321,715,326,740],[746,688,749,721,743,765],[146,907,304,907],[749,871,857,857]],"16":[[49,355,68,353,76,334,93,324,541,314,545,386,436,403],[107,347,97,357,74,364,78,422,74,426,66,422,45,424,32,434,30,445],[95,336,120,336,132,349,149,470],[107,349,114,357,122,418,128,534],[234,332,324,328],[222,332,236,347,334,339],[739,268,682,266,676,299],[334,326,355,507],[343,326,357,378,359,430,366,451,364,491,368,495],[343,328,434,326],[443,324,449,395],[449,326,464,393],[682,307,684,293,691,293,691,307,709,316,709,330,716,334,726,332,732,324,747,326],[680,324,674,311,645,314,649,366],[734,307,747,314,874,314,882,326,889,378,745,372,739,376,739,397],[678,324,676,336,684,353,716,357],[745,330,747,345,741,355,716,355],[970,307,953,307,943,328,945,372],[551,384,611,374,686,374,691,389,739,389],[428,409,868,422,970,397],[426,414,449,422,653,426,668,430,682,447,701,530],[628,395,682,389],[434,514,428,434,436,428,478,434,595,436,601,441,616,436,661,439,676,455,699,561,701,630],[630,395,634,401,743,403,751,399],[889,378,970,382],[78,534,84,555,109,570,114,595,132,605,145,605],[589,472,570,486,486,480,476,468,470,476,476,486,493,493,572,497,586,489,593,476],[755,464,753,434,711,436,709,626],[132,559,145,549,176,543,336,536,418,557,422,597,407,605],[893,430,895,482,889,495,820,493,759,499,759,539,770,545,795,536,970,526],[782,432,789,436,845,434],[864,432,870,436,930,422],[745,443,745,532,753,616,782,620,795,601,834,593,870,595],[970,409,945,418,947,499,951,507,970,509],[122,551,126,580,136,584,136,570,124,570],[368,536,382,528,432,520,436,572,447,614,443,651,447,668,453,668],[193,584,199,574,224,568,366,555],[199,584,264,574,389,564,414,566],[126,711,132,701,145,618,155,616,159,618,159,634,139,743,145,764],[772,528,768,530,793,524,924,516],[197,680,203,655,201,630,203,624,211,624,211,674,205,680,203,707,205,766],[336,739,332,609,343,611,345,739],[420,605,424,697,432,732],[970,561,895,557,893,568,905,580,903,586,872,601,876,609,970,611],[211,682,214,761],[970,566,959,580,947,586,903,597],[430,649,434,709,441,728],[64,797,161,849,197,851,207,847,214,826,391,803,403,811,439,818,445,814,439,739,451,730,480,730],[784,618,799,636,855,643,851,689,841,726],[718,632,745,634,753,645,720,641,703,643,703,649],[739,655,734,649,701,651,695,703],[451,691,482,705,561,716,682,714,720,703,753,870,699,874],[709,693,761,655,782,649,793,653,791,664,766,672,759,682,766,776],[747,651,705,682,701,703],[268,764,220,768,209,776,222,780,334,766,334,749],[224,761,334,747],[61,784,111,776,118,780,116,791,78,795],[197,766,199,782,128,789,139,772,197,766],[903,651,891,647,868,647,830,832,843,839,841,845],[476,722,482,716,486,718,468,791,436,970],[341,761,353,776,416,805,434,807,422,736,347,745,347,766],[970,684,961,678,959,653,951,653,951,674,964,724,959,732,907,728,857,732],[480,872,555,861,559,739,555,726,505,724,499,728,459,949,451,970],[780,672,778,743,768,801,778,809,816,814],[928,651,909,651,907,664,924,664,928,651],[749,720,743,684,734,691,743,724],[843,674,841,697,793,701],[553,868,555,874,570,870,568,845,578,730,643,726,649,734,639,822,607,830,586,855],[664,811,709,807,709,720,676,722,666,730,659,807,647,843,643,878,647,895,641,905,634,970],[859,697,916,707,949,724,947,686,930,686],[859,693,930,686],[218,843,399,816],[30,868,151,851],[155,836,197,830,199,845],[778,728,839,730,820,818,818,853],[749,739,761,843,761,870,757,870],[768,811,770,864,782,899,782,916,768,922,730,922,657,970],[639,822,632,864,599,855],[445,884,403,899,253,970],[476,895,630,899,628,886,597,878,589,870,589,859],[803,826,776,826,780,866,822,859,824,866,782,876,782,884],[834,822,845,822,857,832,970,841],[439,914,309,970],[659,870,680,872,691,880,766,878,761,870],[828,864,853,847,861,849,855,866,836,874],[647,893,653,889,686,893,766,891,770,911,649,901],[859,866,970,876],[628,907,622,970],[780,893,828,882,847,889,970,899],[851,870,872,876,970,884],[893,884,970,893],[943,905,901,907,803,970]],"17":[[451,30,453,293,441,334,430,418],[805,30,805,453,761,455,759,447,772,441,766,405,755,395,718,389,718,289,703,280,666,280,670,253,661,220,524,220,514,241,516,278,461,286],[476,30,480,74,478,257,482,270],[493,30,495,272],[841,30,839,466,761,470,753,603,741,618,747,641,734,649,686,659,680,666,674,666,672,659,691,651,691,645,653,651],[466,72,464,84,468,86,472,76,466,72],[757,30,757,391],[770,30,768,399],[795,30,797,443,789,445,789,439],[464,89,466,136],[780,57,786,59,786,68,778,66,780,57],[470,134,466,136,464,199],[786,122,786,130,780,132,780,122,786,122],[468,203,464,209,466,264],[791,182,780,182,778,191,786,193,791,182],[526,236,528,245,570,253,626,249,636,259,595,268,522,268],[459,318,457,322,466,330,457,357,455,426,451,430,380,401,303,384,272,389,255,399],[780,245,778,255,782,257,786,247,780,245],[945,234,970,232],[457,322,453,322,439,418],[943,239,947,243,970,243],[311,393,303,405,307,422],[257,418,255,409,261,405,303,409],[336,401,345,411,411,426],[299,418,297,422,261,422,264,430,278,439,297,441],[311,422,330,428,384,430,389,443,397,449,430,449,422,511],[303,430,305,451,324,445,324,430],[680,378,689,382,707,380],[347,439,336,441,328,461],[643,391,670,386,707,393],[322,457,336,464,349,447,370,447],[297,455,289,482,282,564,286,586,301,591],[628,407,630,411,682,414,689,405,686,401,630,399,628,407],[447,430,461,461],[314,457,305,530,305,593,320,620],[370,449,395,453],[636,411,636,428,628,428,628,416],[670,441,686,443,701,418,741,420,745,424],[434,464,447,478,459,509],[434,472,432,511],[634,595,643,445,661,441,664,476,653,599],[720,428,747,428],[701,436,722,439,732,449,730,455,720,453],[674,461,680,453,697,447,711,449],[314,524,345,516,474,518],[716,449,711,480],[722,459,722,466,743,466,751,472,747,576,741,593],[705,466,699,526],[459,507,484,511],[314,532,453,545],[314,536,314,595],[741,474,730,491,726,549,739,553,734,614],[711,493,711,520,703,539,668,532,670,528],[472,536,603,534],[609,530,605,543,570,559],[307,599,295,607,295,624,324,636,326,653,480,651,491,657,489,686,493,691,509,691,553,676,551,666],[324,620,616,624],[726,555,724,609],[645,603,634,632,626,632,622,624,626,607,645,603],[491,657,609,659,614,655,611,628],[30,736,461,736,480,724,491,732,530,730,524,711],[653,628,664,620,730,614],[30,747,95,747],[530,691,566,680,605,678,611,674,607,668],[618,691,614,695,555,695,555,718,580,726,580,734,572,743,511,747,503,741,484,741,472,747,476,866,470,874,470,891,445,903,395,951],[580,664,582,668,609,666],[559,670,582,668],[672,661,639,661,624,670,624,701,618,724,607,722,605,707,609,703],[493,691,468,701,447,728],[486,701,501,701,503,716,511,716,509,695],[518,701,545,701,545,697],[30,797,466,793],[580,734,970,732],[605,743,597,793,582,797,578,899,572,905,547,907,549,916,597,909,657,941,686,939,732,922],[614,739,605,793,966,784,968,791],[449,891,407,895,345,911,322,928,322,936,330,945,378,957,476,964,499,953,503,964,511,964],[970,789,947,830],[474,870,484,878,482,901,514,903],[572,872,561,878,505,878,507,899],[891,841,886,822,901,820,905,832,897,834,899,845,970,853],[524,886,532,893,547,889],[439,920,468,901,472,909],[428,934,461,916,518,922,516,914,489,909,486,914],[586,886,597,886,597,893,616,897,647,920,678,930],[905,832,970,841],[603,884,643,884,711,899,753,924,755,934,732,951,695,964,647,970],[889,839,880,841,882,851,899,855,903,851],[561,916,557,953],[549,920,551,961,686,947],[572,970,689,955,720,943,732,928],[368,964,405,970],[505,951,514,951,520,964,549,959]],"18":[[643,30,645,268,622,274,589,272,572,278,518,280,514,286],[601,30,601,266],[836,30,834,257],[172,155,172,147,345,143,374,157,416,199],[159,151,143,159,128,197],[868,30,866,257],[934,30,934,157],[184,211,409,209,372,168,351,159],[74,218,72,214,103,199,166,201],[76,226,78,234,95,236,103,216],[161,203,159,218,170,234,170,255,191,259,191,249,178,247],[141,209,151,214,141,216,141,209],[207,203,359,201],[180,209,178,220,182,230,193,234,193,245],[193,228,201,224,257,234,316,222,386,220],[70,247,64,261,61,293],[72,251,86,278,93,330,111,341],[199,230,274,253,280,266],[420,197,436,195,455,205,441,218],[414,205,430,211],[76,268,66,303,68,299],[384,216,386,220,434,220,451,230],[284,243,334,247,441,234],[970,128,922,182,922,268,932,299,920,334],[76,276,80,330,74,357],[382,226,411,228,418,224],[166,336,166,293,178,270,182,286,172,307,174,370,180,368],[282,272,207,264,203,278,214,291,289,295,291,278,301,280,303,289],[970,141,961,153,961,164,970,166],[651,276,886,266,895,261,897,205,916,203],[59,309,68,366],[191,293,199,295,197,303,191,301,191,293],[314,282,318,286,370,286,382,276,401,278],[180,299,184,368],[316,278,374,278],[449,266,468,266,461,284,409,284],[472,266,505,259,507,278,493,284,478,282,466,293,459,293,459,289],[376,289,399,289,409,276,457,274,464,278],[503,286,509,299,509,330,497,359,364,368,336,378,326,397],[322,301,409,299,453,293],[326,305,330,309,453,303,455,297],[72,368,105,368,111,345,153,355],[299,326,422,326,497,316],[247,339,299,343,309,351,307,357,239,351,236,339,230,336,226,345,230,359,249,361,257,368,316,368,357,361],[932,218,947,222,951,230,953,278,947,293,939,284,941,264],[264,332,311,336,328,351,349,353],[116,359,145,361],[376,349,457,347,474,341,482,326,501,322],[943,228,930,243,932,259,943,257],[70,376,68,420],[61,378,59,428],[189,370,184,397,197,403],[378,357,484,351,499,345,499,339],[78,393,80,449],[111,405,197,409,201,405,326,403],[357,372,368,399],[505,384,536,376,605,374,649,357,657,359],[970,280,961,297,970,320,966,326],[328,407,336,468,253,472,220,480,216,486,214,697,216,705,234,720,393,807,484,791,534,789,945,714],[716,343,909,334,924,345,949,424,970,428],[941,301,961,299],[366,399,376,491],[661,359,693,543],[655,364,684,541],[314,476,478,536,493,555,495,572],[364,545,391,549,447,539,474,545,486,559],[970,530,936,528,732,553,707,564,668,559,497,578,493,582,493,641,499,647,572,630,818,601],[720,568,818,593],[499,653,497,724,499,730,822,680,826,676,826,609],[836,591,872,576,932,568],[824,605,826,599,836,601,870,589,970,576],[245,730,239,766,97,786,91,797,97,809],[251,736,253,761,311,774,384,811,391,822,393,857],[30,949,366,893,943,776,953,780,953,851],[549,839,947,768,955,709,970,705],[486,797,472,805,416,814,407,851,397,853],[845,743,947,724],[961,736,961,757,970,761],[970,772,961,776,961,851,968,855,964,864,947,857,949,851,957,851],[964,884,964,939,968,941]],"19":[[93,30,93,401,89,407,70,405,51,416,41,436],[105,30,103,486],[122,30,122,418,130,426],[247,30,249,339,243,359,220,353,193,299],[261,30,261,330,270,345],[370,30,374,32,374,528,368,532,284,534,291,480,278,476],[389,30,391,539,289,543],[357,36,357,376,311,422,303,418,316,378,311,361,316,349,307,334],[443,30,445,564],[614,30,609,70,626,74,628,61,624,61],[647,55,770,30],[839,30,836,116],[849,34,843,157],[603,134,603,184,843,153],[839,159,603,195,603,349,636,395,628,407,603,418,603,524,649,528],[845,170,866,172,970,157],[839,168,839,351],[847,172,849,389],[718,226,718,230,695,224,695,218,716,218,722,203,747,207,755,222],[670,236,649,245,649,253,689,232,705,232],[751,230,778,243,801,243,809,257,824,255],[130,351,143,351,168,386,191,405,195,426,189,434],[703,274,693,282,682,280,686,266,716,274,745,264],[578,382,578,351,572,345,574,297,568,295,553,393],[757,289,757,295,766,295,776,286,766,282,734,297,730,307],[561,345,553,345,449,443],[693,309,699,309,703,326,716,336,722,351],[555,353,472,432,503,609,457,609],[280,472,351,399,357,401,357,524],[774,330,755,341,757,353,774,359,766,424,757,428,755,441,797,447,803,455,807,561,801,641,805,647,805,697],[186,443,201,459,211,459,224,472,230,472,230,480],[749,361,707,357,703,370,711,420,747,418],[30,484,78,478,97,482],[836,355,839,536,807,536],[30,495,105,491],[226,480,205,482,211,536,164,541],[464,443,495,607],[120,534,120,557,232,555],[30,551,64,655,61,926,68,932],[649,497,657,449,782,453],[126,539,170,549,280,547,282,539],[766,470,664,466,655,505,659,518],[284,549,432,545,434,566],[103,591,107,582,124,586,116,593,107,591],[93,599,76,607,66,603,61,607,70,643],[43,620,45,886,30,891],[136,634,141,624,357,607,422,607],[628,626,643,568,661,524,672,528,780,530,793,539,784,639,801,641],[428,584,455,582,464,578,464,572,426,574,422,580,424,601],[668,534,647,593],[143,634,693,726],[136,641,216,657],[670,553,741,555,743,561],[453,595,451,609,426,609,424,620,430,622],[78,659,101,786,101,809,82,857,82,872,120,893,122,970],[403,611,399,622,407,624,405,634,393,630,380,634,380,649,403,653,457,651,489,659,516,659],[659,564,780,568],[816,545,839,547,839,641,843,647,970,661],[451,616,451,624,470,624,480,645,522,643],[509,611,628,624],[632,626,639,626,649,597,730,597],[645,607,776,607],[74,705,84,766,84,826,72,857,72,932,116,970],[620,651,578,655,530,649,526,657,584,664,659,655,724,670],[182,734,253,724,345,726,347,730,334,745,316,749,297,776,214,791,159,814,141,839,103,864,99,876],[184,728,205,720,268,714,339,718],[530,668,676,672],[428,695,430,764,407,768],[189,743,241,734,316,743],[320,755,276,828,176,839,120,861,105,876],[501,709,443,699,445,770,449,774,453,770,470,772],[726,734,714,734,705,747,699,743,697,728,728,718,970,678],[970,691,793,720,793,766,839,776,843,782,841,797,732,786,720,793,724,809,718,820,709,820,697,805,686,807,682,820,684,876,793,884,797,914,807,924,803,951,789,949,786,924],[528,780,520,776,522,755,528,749,618,732,643,732,655,739,661,734],[401,770,326,774,297,824,301,828,368,832,411,851],[416,778,422,782,426,799,426,832,416,866,386,878,322,878,326,905,316,918,299,918,291,897,270,903,268,970],[522,766,582,772,649,770,655,759,655,741],[661,736,666,741,664,816],[670,736,676,739,680,801,674,811,674,884,693,895,716,901,728,899,778,920],[536,786,566,795,628,799,628,816,634,822,655,818],[128,895,161,905,207,889,236,884],[657,801,653,801,653,814,661,820,661,870,649,876],[45,907,51,939,70,943,101,970],[128,932,251,907,261,899],[130,922,216,903],[841,803,841,936],[651,886,634,916,603,909,536,920,532,926,539,930,539,953,520,957,514,951,514,934,524,926,522,911,534,903,632,880,645,880,651,886],[655,884,661,882,661,895,630,930,624,951,543,953],[676,886,672,897,674,970],[664,903,661,918,636,949,636,970],[728,899,782,897,786,903,784,920],[693,943,682,934,684,907,774,941]],"20":[[61,30,61,195,30,195],[53,32,55,195],[347,30,347,159],[61,195,334,195],[30,203,57,203],[64,201,61,695],[68,203,334,203],[55,207,53,641],[364,203,361,174,355,166,349,166,343,174,343,214,347,218,384,216,361,207],[368,168,389,172,391,195],[380,178,382,203],[391,193,407,193,424,184,430,191],[386,201,611,203],[628,164,639,166,639,207,661,209,661,218,620,216,624,211,628,164],[299,232,316,234,357,226],[357,228,401,224,414,230,422,228],[353,228,355,532,351,532],[347,239,347,534],[672,203,951,203,949,197],[416,247,418,241,424,264],[716,195,951,197],[584,243,586,236,607,228,670,228,701,222],[645,236,643,453],[668,232,709,257],[189,426,184,472],[207,432,203,443,207,534,191,539,184,532],[176,451,170,445,166,447,178,478,172,482,172,528,184,528,184,480,178,478],[86,536,164,530],[264,545,266,541,920,541,926,545,926,586,918,595,920,774,889,780,116,784,111,778,82,776,82,711,74,707],[93,543,166,541],[424,526,428,505,582,505,582,532,426,532,424,526],[86,589,255,582],[86,593,89,597,239,591,884,591,891,595],[126,599,364,603,880,601,889,595],[30,693,57,691],[30,709,70,705,78,697],[76,780,30,809],[101,789,103,816,97,822,30,822],[114,791,120,822,970,822],[118,799,878,799],[124,807,886,805],[928,699,970,697],[926,772,966,795],[884,780,891,803,968,799],[897,786,914,791,911,795]],"21":[[211,30,211,157,72,159,76,195,64,207,64,214,76,211,86,199],[297,30,261,53,261,68],[355,30,391,51,405,68],[420,30,420,393,578,395,580,30],[591,30,595,414],[51,126,51,122,205,122],[30,128,53,139,59,136,59,130],[30,141,43,191,45,224],[714,30,747,51],[753,30,753,130],[761,30,761,182],[791,30,791,214],[801,30,801,97,805,103,970,103],[411,105,414,403,576,407,584,403,582,399],[78,166,209,166],[211,161,211,795,207,801,153,795],[91,172,95,209],[159,414,147,203,136,201,128,214,118,349,118,470,141,472,145,441,159,436],[189,203,180,214,168,347,168,432],[193,214,191,274,201,368],[970,114,805,114,801,120,803,136,945,134,951,136,951,143,803,145,803,155,951,157,953,164,803,166,801,211],[136,236,134,434,124,439],[143,249,145,436],[839,172,832,197],[845,174,841,199,845,207,864,214,859,191,866,172],[874,172,868,197,882,226],[970,159,964,191,961,255],[914,172,916,211],[828,205,801,224,801,482,797,489,803,503,801,547],[830,201,843,218,861,226,843,355,841,449,855,445,857,399],[918,191,947,220,964,464],[897,201,924,222,914,247,911,357,914,428,926,449],[899,205,886,234],[899,220,911,226,916,220],[870,228,864,278,868,357],[878,232,884,243,889,274,891,376],[932,226,936,234,928,274,930,384,924,443],[195,364,199,478,172,478],[924,241,922,311],[164,436,168,486,172,491,193,486],[330,430,318,426,305,430,309,482,349,484,355,470],[653,386,659,436,649,443,649,457,632,445],[228,484,253,474,301,470],[359,472,430,472,464,464,489,464],[789,507,226,507,222,501,228,497,793,499,795,568],[661,424,699,424,701,430],[493,464,505,455,518,455,532,468,532,476,509,476,495,470,493,464],[643,441,639,436,616,436,614,472,622,480,741,482,741,441,666,441],[449,470,451,476,439,476,434,482,530,486,541,482,545,472,609,472],[282,530,286,518,299,522,345,520,349,524,343,530,328,532,282,530],[672,464,676,476,730,474,726,466,707,470,691,464,691,459,672,464],[747,472,797,489],[472,530,474,520,534,524,530,532,472,530],[918,455,955,451],[918,453,911,466,914,482,959,478,964,468,928,468,924,478],[603,514,603,566,786,566,786,507],[926,457,928,461,964,459],[672,532,668,528,672,516,728,518,730,522],[282,599,289,584,297,589,349,589,345,597,286,603,282,599],[732,520,724,532,714,532],[684,526,716,526],[589,605,426,605,426,570,586,570,589,616,426,616,426,764],[818,530,893,559,901,557,886,543,826,522,816,524,807,541],[655,574,786,572,791,601,780,634,597,634,597,641,780,643,776,691,780,720,799,749,811,757,816,770],[589,616,589,701,503,703,482,709,480,755,491,770,589,761,805,764],[872,557,851,616,832,701,830,734],[676,586,724,589,730,584],[278,680,286,659,336,664,343,659],[289,676,311,678,349,668,343,661],[680,607,689,595,714,595,722,603],[895,568,868,716,861,814,857,826,845,834,843,845,859,970],[691,655,680,655,670,664,670,680],[674,661,682,666,728,664,730,668,722,682,714,680,714,672],[334,768,324,766,293,776,280,770,286,753,295,757,343,757,339,770],[593,703,753,707,764,711,764,739],[30,799,151,799],[430,761,451,772,464,768],[226,805,220,807,222,814,484,814],[226,805,484,805],[472,774,453,778,482,795,484,816,495,828,839,828,847,832],[30,849,484,847,482,914,489,970],[128,849,70,928],[234,857,226,874,218,878,166,878,159,874,93,970],[482,843,486,834,501,839,624,841,826,839],[228,878,476,878],[749,941,741,932,514,932,507,928,507,855,514,851,774,851,786,922,793,924,797,918,793,853,826,851,847,970],[870,791,970,791],[516,878,774,878],[476,911,449,909,443,914,434,970],[851,851,970,849],[516,909,722,907,778,916],[853,878,901,880,970,966]],"22":[[718,41,705,41,676,124,328,124,322,120,295,41,284,39,282,43,314,124,330,149,670,149,678,145,718,41],[305,39,393,39,407,107,330,109,305,39],[405,41,493,39,495,107,418,109,405,41],[136,101,147,95,153,99,153,107,147,111,130,107,132,116,143,116,143,111],[505,39,593,39,582,107,507,109,505,39],[601,41,695,39,672,107,593,109,601,41],[216,184,220,197,216,205,205,205,207,186,216,184],[349,172,339,172,336,178,357,232,368,243,634,243,643,239,666,180,664,172,653,172],[353,174,649,172,634,214,576,214,580,172],[355,178,368,214,428,214,422,172],[345,176,368,226,634,226,643,218,655,178],[872,89,880,89,882,101,872,99,872,89],[497,174,497,214,434,211],[505,172,505,214,566,214,572,180],[243,228,251,236,243,247,236,247,234,239,243,234,243,228],[797,180,786,203,791,214,797,214,797,203],[380,255,372,255,370,261,393,307,614,307,634,259,624,255],[439,257,386,255,384,259,393,282,499,282,499,261],[439,255,505,257],[276,284,276,299,284,297,280,286],[505,255,620,257],[566,261,564,282,609,282,618,261],[503,282,557,280],[753,251,761,253,757,264,749,264,753,251],[609,318,599,349,574,355,409,353,395,318,609,318],[409,322,409,328,422,334,499,332,499,324],[507,324,509,334,545,332,547,324],[553,332,584,334,593,332,597,322],[39,461,80,470,109,482],[155,539,157,447,164,445,164,622],[36,466,59,518,59,551,47,553,41,528],[661,380,659,374,670,364,672,374,661,380],[172,461,191,468,195,474,195,614,174,616],[174,464,172,611],[270,605,266,622,224,626,222,474,216,474,211,620,203,622,201,678],[103,505,111,509,111,520,101,530,101,547,93,549,84,541,78,564,72,564,59,551],[261,501,241,491,234,499,234,509,241,516,236,541,245,555,251,553,251,539],[424,468,576,466,576,611,424,611,424,468],[434,516,436,528,451,522,451,516,443,511,443,497,451,486,468,486,484,497,486,518,476,524,476,532,484,539,484,568,466,578,468,605,430,605,432,532],[111,566,109,614,66,624,30,626],[280,530,291,528,301,559,299,572,318,576,320,614,311,624],[230,545,230,614,264,609,264,541,255,543],[970,432,889,464,889,484,903,491,905,526,916,522,922,474,934,474,941,532],[845,449,845,636,970,661],[770,489,745,497,739,505,736,607,741,620,776,624,776,614,745,609,745,568,749,561,776,559,778,478,784,478,789,624],[824,466,832,468,828,622,811,618,809,553,811,472,824,466],[116,616,139,616,139,589,147,584,151,616],[726,507,707,518,714,601,707,605,707,636,701,643,680,643,676,684,655,684,628,674,616,676],[509,561,520,557,518,534,536,545,541,557,564,559,570,555],[839,484,839,670,834,670,832,682],[970,468,961,482,961,495,970,497],[30,643,111,632,118,645,136,645,136,661],[126,639,128,630,164,628,164,651,151,655,153,676],[286,626,278,614,284,603,297,622,293,632],[728,539,726,611,718,620,718,636,739,649,734,653,699,651,697,724,705,728,782,730],[970,503,970,507,955,505,949,526,941,528],[468,603,566,603,572,584],[524,589,526,580,551,580,568,586],[309,651,309,720,303,724,211,726,207,730,209,770,205,789,155,824],[68,666,74,709,93,705,145,705,149,828,72,834],[336,626,361,632,368,664,470,659],[905,532,918,534,918,545,907,547,905,532],[147,680,132,666,126,666,124,674,134,686],[289,639,320,639,326,649,326,678,334,684,391,672],[776,561,776,614],[274,649,318,649],[474,622,532,622,534,618],[76,699,143,693],[143,697,149,684,199,682,203,691],[505,628,511,639,520,639,524,647,532,649,532,666,489,668,474,661],[499,630,495,639,516,659],[149,703,199,691],[684,636,672,626,674,609,666,609,661,624,643,632,639,664],[259,680,259,711,228,718],[470,661,480,641,489,645,486,659],[474,668,461,680,459,784,505,791,543,784,541,674,530,668],[30,757,53,747,59,749,59,814,55,818],[539,661,634,661],[886,622,891,626,918,624,947,632,953,641,970,643],[845,674,872,670,889,676,889,682,876,686,868,697],[809,693,843,693,849,701,855,701,855,695,866,689,866,678],[786,705,753,693,745,695,747,714,778,720],[951,680,951,709,945,722,874,720],[822,701,866,716],[891,701,949,714],[374,828,351,828,307,905,295,901,182,903,178,909,178,970],[786,732,789,805,793,814,849,864,868,872],[874,724,870,726,868,876,889,884,961,886],[357,834,353,849,353,932,324,953,324,970],[970,757,964,757,964,861,970,876],[347,870,320,932,314,959],[307,905,307,970]],"23":[[61,143,51,143,49,153,51,472],[59,143,57,693,64,709],[66,145,68,157,330,159],[118,178,122,180,120,197,86,216,76,232],[122,180,130,182,128,228,136,241,149,243],[168,197,170,182,178,180,166,222],[226,182,214,222,205,230],[264,199,264,184,272,178,272,201,261,228],[314,197,314,184,322,178,322,199,309,232,320,299,318,486,324,518,307,522,305,384,299,330],[489,164,480,164,480,151,489,151,491,176,489,299],[182,203,199,261,191,397,195,449,189,486,211,484,207,464,214,407,211,236,201,241],[368,176,368,197,376,207,391,272,380,366,376,482,393,484,411,441],[226,203,232,207,239,239,251,266,239,434,253,495,274,489,259,297],[330,186,330,214,343,268,336,303,332,486,334,524,339,528,349,526,353,378,347,309,351,291],[405,195,405,182,414,178,414,195,420,199,430,274,424,339,428,357,432,357,447,264,445,249,449,239,461,232,461,222],[497,293,499,166,909,164],[91,234,109,332,111,464],[278,203,295,291,295,330],[82,239,76,291,76,439],[159,228,149,270,141,501,145,511,155,509,157,493,153,480,155,347],[164,226,168,228,168,264,184,332,184,378],[457,195,457,180,464,178,466,193,451,236],[368,197,355,228,361,243,361,334],[414,195,405,232,405,268,416,320,418,374,405,439],[605,197,603,182,611,178,611,199,605,201,589,241,589,261,580,282,586,393,584,484,580,491,557,491,553,482,549,441,551,297],[549,197,549,180,555,178,578,266],[255,234,264,234,261,274,278,359,278,445],[468,201,474,218,482,320,480,832],[557,199,551,201,530,249,520,289,507,405,507,489],[745,197,745,184,751,178,755,180,755,197,732,234,734,249,718,368,714,459],[611,199,620,207,630,251,634,409],[911,207,914,153,924,149,930,157,930,216],[759,199,772,220,780,251,786,253,789,234,816,195,814,180],[555,216,568,251,561,284,559,436,564,468],[464,239,453,409,457,457,447,464],[872,195,872,182,880,180,882,197,870,205,868,214,853,224,841,243],[605,222,607,293,597,491,609,493,614,484],[670,216,659,232,659,280,639,466],[678,224,686,224,697,355,686,509,666,505,680,255],[749,220,743,243,753,245,755,224,761,220,772,251,764,449,774,470,770,674],[814,255,809,247,816,241,820,220,828,220,826,236,836,245,834,280,839,291,839,409,830,466],[449,291,439,453,447,499,457,501,466,495],[891,220,909,230,909,241,922,261,941,426,936,499,899,503,897,464],[751,247,755,314,753,449,764,468,766,486,759,578],[818,249,811,347,799,424,799,455,805,468,803,493,839,497,843,472,851,457,857,426,851,301],[572,289,574,453,570,461],[666,278,664,368],[255,359,259,453],[491,324,491,834],[249,372,249,434,259,468],[830,295,822,336,820,455],[74,439,74,503,80,509,99,509,101,503],[830,343,824,457],[126,468,111,470,114,528,107,541],[782,374,780,411,789,466,774,470],[189,495,186,520,164,518,164,541,159,545,141,541,103,545],[197,495,195,545,226,547,220,614,207,616,164,605,136,630,134,643],[257,505,253,568,247,574,245,655,257,674,334,674,334,689,136,695,130,689,136,666,128,655,128,645],[97,514,101,518,95,545,91,674],[403,489,409,599,395,605],[391,493,382,589],[105,549,103,672,105,676,122,674],[591,501,591,570,580,674,601,680,601,686,497,693],[891,472,886,524,897,684,901,691,914,691,918,705,882,705,880,836,876,841,761,841,757,834,759,770,755,761,720,759],[432,528,432,593,409,599],[855,503,855,680,891,682],[145,636,176,634,189,641,232,645],[611,559,618,664,611,691,657,693,664,689,732,686,814,695,880,695],[330,645,355,620,364,620,386,634,424,632,443,643],[341,668,391,666,451,674,457,649,449,636],[347,643,439,651,445,641],[336,655,391,653,418,657],[91,824,76,845,68,847,64,864,70,866,97,832,91,816,91,707,76,703,66,714,68,847],[97,701,103,703,101,866,97,868],[155,703,474,701],[414,674,345,674,345,680,434,682],[111,922,151,901,480,901,480,928,489,932,493,839,620,836,624,832,624,755,670,753],[355,764,320,770,239,768,239,826],[249,818,261,816,284,834,305,832,324,811,322,791],[109,839,226,836,232,839,230,859],[151,882,480,880,480,836,366,839],[666,755,664,766,636,768,634,851,641,857],[30,864,51,868,57,934],[647,772,645,855,641,857,645,866,755,864],[91,891,86,880,66,880,66,928,72,939,45,941,39,936,41,930,57,932],[222,866,359,868,391,857,432,853],[141,880,141,886,103,893,99,886,107,878,147,882],[495,880,870,878,876,880,876,893,855,899,491,901],[880,836,916,868,918,857,899,841],[472,932,480,941,578,928,886,934,886,911],[970,864,928,866,930,897,970,897],[936,930,936,936,930,939,907,934,909,926,941,930]],"24":[[30,297,51,274,76,270,105,284,120,301],[282,259,305,239,330,228,361,230,391,245,416,272,443,320,468,399,472,430],[407,276,382,251,357,241,318,245,278,276,251,318,230,368,216,432,218,474],[84,268,109,270,132,284,164,316,180,341,191,370],[357,222,393,234,449,282,486,343,501,380,511,393,516,418,522,420,509,545,511,651,520,709],[278,845,297,868,324,882,355,884,382,872,416,836,436,799,459,732,472,674,480,526,466,422,447,359,416,297,393,270,364,253,343,253,318,266,297,284,272,322,239,416,222,528,224,630,243,739,276,820,305,853,326,864],[30,330,41,311,59,295,82,286,99,291,130,326,164,411],[103,276,128,297,147,330,168,389,174,432],[716,207,670,207,634,222,603,251,578,286,557,330,536,397,522,489,518,574],[678,184,718,186,747,195,820,241,824,251,874,301,897,349,903,380],[628,905,641,918,668,930,711,932,743,920,768,897,770,886,797,853,826,791,849,707,859,639,859,501,845,416,824,345,789,276,764,245,730,222,695,218,657,232,620,266,597,297,568,361,551,420,541,482,536,599,549,711,570,786,597,845,624,882,651,905,684,918,707,918,734,909,759,893],[711,195,745,205,768,224,814,289,843,359,864,464],[195,372,205,407,203,509],[847,284,886,389,901,464,907,570,899,674,880,757,851,839,807,905,776,936,751,949],[166,416,180,503,180,609,159,734,132,799,105,832,82,845,66,845,41,834,30,822],[180,397,193,436,197,503],[493,430,503,522,501,636,493,693,468,782,443,834,409,876,368,901,332,899],[216,478,209,568,214,643,222,686,218,697,222,741,243,807,276,864,299,882,305,895,336,909,470,920,634,943],[201,620,203,682,176,774,147,828,120,855],[195,630,191,682,178,736,149,807,136,826,103,857,91,861,64,859],[891,603,886,672,876,728,851,809,828,857,793,905,753,939,711,955,678,953],[524,655,539,778,555,824,589,884,626,926,643,934,645,943,659,949,664,957,739,970],[30,795,41,814,68,834],[30,809,45,828,55,832],[30,834,43,847],[41,851,53,864,72,870,176,874,291,891],[116,859,159,861],[280,841,320,872,355,876],[30,899,47,889,89,895,122,932,141,970],[59,895,30,922],[632,903,664,920,691,926,734,916]],"25":[[330,253,322,249,264,259,222,282,216,314,216,414,30,414],[318,239,414,222,541,216,551,209],[566,205,572,209,607,209,668,201,724,203,884,222,970,226],[411,230,449,230,474,236,543,228],[326,251,359,249,366,255,372,253],[405,239,445,241,461,247,455,257,441,261],[586,220,597,226,605,243,689,234],[374,257,416,261],[597,226,601,220,624,228,676,228],[468,249,532,243,584,255],[407,266,439,266],[580,241,599,253,676,245,709,247],[768,222,743,218,745,230,764,230],[470,266,499,270],[526,264,534,270,559,264,582,266],[595,259,618,266,697,253],[718,239,749,243,770,255,791,255,828,243],[539,276,568,274],[566,278,593,278],[30,372,91,372,101,376],[884,234,889,230,918,234],[886,234,891,241,905,243,934,241],[609,284,626,289,639,303],[97,393,95,401,107,405],[970,301,649,345,655,405,653,745,657,797],[703,386,689,378,672,351,970,309],[636,316,659,339],[30,422,216,422,220,426,224,686,232,707,266,714,270,764,280,791,293,795,318,791,330,730,341,726,416,749,543,778,611,801],[693,361,726,359],[741,357,751,372],[941,330,970,336],[30,789,259,743],[286,705,301,709,309,720,326,722],[276,716,297,724,297,789],[280,726,284,786],[339,736,366,745],[328,780,403,759,445,766],[326,791,407,774],[278,795,270,828,270,878],[320,797,332,851],[330,949,607,911,699,893,728,878,970,826],[882,761,970,741],[624,801,653,809,678,799],[726,795,776,784,784,801,784,820,778,832,736,841,724,864],[628,805,634,843,616,830,624,818],[718,797,709,795,684,803,684,886],[893,764,924,766,970,780],[722,795,711,870],[591,824,609,822,616,826],[589,841,618,849,632,843],[630,845,645,882,657,891],[243,953,328,945]],"26":[[30,76,314,280],[476,30,468,49,445,57,418,76,386,136,370,214,364,364],[482,36,489,51,526,64,553,86,593,153,611,230,614,397,697,453],[432,72,414,97,391,149,380,197,372,307],[432,74,449,72,482,82,514,107,541,145,559,182,572,232,576,355],[501,61,507,72,516,66],[393,95,378,99,355,132,341,178,334,222],[970,70,793,211,655,332,624,353],[582,157,597,201,605,255,605,353],[334,274,326,343,297,384,278,451,280,472,293,497,303,505,320,505,328,530,322,553,330,561,355,570,409,655,482,753,486,778,495,791,503,795,536,791,611,743],[374,305,411,291,443,291,482,305,505,320],[495,322,455,328,443,343],[447,345,474,332,520,326,564,366,576,368,580,361,589,361,591,376,582,376,578,366],[349,353,359,368,351,397,332,401,324,395,324,384],[332,355,324,370,336,380,343,366,332,355],[445,353,449,357,493,339],[430,353,386,397,370,422],[407,361,397,376,380,386,368,411],[478,355,491,347,507,351,576,393,676,464,689,461,695,453],[509,343,532,353],[349,374,343,391,336,391,336,384],[316,389,299,416,291,445],[597,351,599,386,605,389],[497,468,414,393,405,393,393,405,372,441,372,449,395,478,528,614,534,616,545,607,570,564],[326,403,332,411,326,426],[332,411,345,409,318,459,311,497],[570,374,603,401],[330,503,326,493,336,453,353,420,361,418,364,428,345,459,334,511],[361,457,347,493,345,543],[970,376,884,580,882,597,870,616],[291,505,289,524,305,545,322,549],[495,472,566,534,574,551,582,551],[724,457,686,470,649,497],[739,459,695,476,643,511],[739,455,753,464,759,480,751,530,716,611,676,672],[701,453,734,451],[691,489,649,516,609,555,561,616,520,682,497,736,497,753,522,755,561,743],[299,530,311,526,309,539],[645,489,607,524,532,639],[720,472,728,486,724,518,693,593],[745,480,743,509,730,539,732,547],[632,520,557,609],[730,545,695,618,639,693,582,747,526,778],[711,601,657,684,607,736,584,753],[630,597,628,603,634,611,630,645],[643,636,634,659,616,686,593,709,584,707,576,718,578,722,568,728],[580,657,524,693],[572,661,578,666,520,718],[614,661,591,691,530,726]],"27":[[204,147,201,135,190,127,192,120,500,117],[234,133,249,135,261,145,284,149,291,145],[184,143,188,457],[304,127,450,129],[286,136,300,142,450,138],[195,156,204,160,206,152,227,154,222,163,206,165,204,160],[452,135,512,138,529,133,575,142,721,138,726,142,734,135,751,140,769,131,808,131,816,124],[211,170,209,179,217,186,213,193,202,190,197,177,209,176],[229,176,234,165,243,165,252,170,256,190,495,186],[505,119,816,120],[245,168,238,177,240,443],[259,174,266,168,480,172,496,181],[265,176,290,181,484,179],[193,190,195,418],[741,193,737,201,735,735,268,734,270,675,315,673,327,689,332,689],[263,195,268,202,268,671],[272,201,318,197,734,197,737,201],[480,168,486,163,507,168,518,163,523,168],[514,179,525,172,735,168,753,179,762,165,771,165,776,174],[206,222,204,423,197,438,211,430,217,402,211,397],[518,181,741,177],[495,188,751,190,751,181],[234,231,227,261,227,429,234,443],[794,152,778,152,778,160,799,165,801,156],[758,183,766,190,762,329,766,423],[618,225,630,208,691,209],[819,183,817,455],[630,227,630,243,612,249,598,275,603,279,614,270],[803,197,798,243],[798,201,791,208,785,247,792,277,791,357,785,377,791,420],[767,233,773,234,778,425,773,438],[792,245,799,249,803,411,799,423,808,436],[523,318,509,316,493,379,491,409,505,416],[514,427,512,389,529,320,541,320,532,388,534,414,514,427],[602,384,596,316,609,320,619,384,618,413,611,418,603,416],[623,322,621,332,637,389],[685,316,696,313,693,332,694,348,687,354,678,350],[627,324,641,372],[240,447,236,454,222,450,213,455,217,468,224,464],[231,475,222,495,234,488,227,479],[147,537,135,504,124,493,117,514,120,584],[197,486,206,529,204,694,208,700,213,696],[238,486,242,489,238,703,231,709],[129,521,133,586,143,628,167,798],[231,507,231,666],[136,536,142,543,172,798],[329,532,329,512,341,516,340,527,329,532],[771,455,789,454,791,468,762,470,766,459],[570,498,559,507,546,505,546,498,561,502],[798,466,801,459,812,461,812,468,798,466],[347,546,343,539,334,539,329,552,354,559],[559,532,557,520,566,514,564,530,557,536,559,566],[571,532,573,521,578,521,573,587],[778,502,789,502,799,491,807,491,799,525,791,521,796,516],[748,509,744,741,750,750,762,751,773,734,796,737,807,750,807,760],[454,562,464,566,471,584,455,577,454,562],[445,568,425,573,427,587,439,591],[135,630,140,705,170,894,179,914,192,899,202,903,309,899,830,903],[452,584,447,593,425,603],[418,589,423,618,457,641,459,634,452,625,438,621,427,603],[798,534,799,680],[259,632,256,632,259,746,243,751,236,741,240,732,236,719,225,716,227,741,236,741],[459,594,470,593,477,607,470,607,463,594],[482,627,477,628,475,639,484,644,493,641],[668,602,676,603,676,614,659,614,627,637,630,644],[359,657,368,653,406,666,434,662],[652,611,618,637,607,639],[432,659,498,652],[493,660,495,668,521,666,536,648],[548,650,539,660,545,680,488,678],[381,669,389,676,406,678,450,676,459,684,457,698],[593,644,573,646,571,639,593,637,607,650],[218,725,215,710,206,705,202,714,209,723,201,723,206,742,197,748,201,773,208,773],[643,639,668,630,691,655,693,664,675,659,673,648,643,644,643,639],[570,698,605,655,623,652,628,655,621,710],[634,646,630,719],[265,742,283,746,739,742],[236,760,229,764,233,778,220,776,206,785],[197,773,197,787,215,796,225,794,245,780,245,769,236,762],[250,753,254,757,751,757],[279,766,259,769,263,787,254,791,258,799,265,794,288,799,429,796,439,801,452,799,468,808,488,805],[293,771,284,771,281,778,299,780,299,791,268,785],[293,769,480,769],[516,766,580,771,723,769,748,766,753,751],[785,721,796,709,803,709,792,728,785,725],[434,778,459,787,477,782,486,773,527,778,527,787,520,787,518,780],[464,801,471,791,482,791,498,803,520,794],[516,803,543,807,553,799,577,796,725,798,726,801],[785,780,771,778,775,766,771,762,758,771,760,783,783,796],[698,780,678,782,701,791,719,785],[710,776,717,782,734,776,734,787,726,785],[773,805,798,810,808,808,810,801,803,799,801,805]],"28":[[120,30,120,274,124,286],[384,30,382,34,389,41,403,43,418,41,420,30],[578,30,570,72],[586,30,589,41,647,61,680,68],[530,45,541,41,564,45],[686,30,766,59,764,99],[286,124,289,107,297,103,299,126],[572,180,568,211,553,214,301,155,303,132,284,130,278,145,264,145,205,130,178,155,176,822,195,832,216,832,805,759,811,751,809,432,799,432,795,436,795,718,791,739,243,797,241,184,245,176,786,289,793,293,795,426],[530,78,557,72,566,76,566,82,541,89,532,86,530,78],[307,132,314,134,314,151],[657,84,668,80,693,84],[772,61,932,124],[774,61,772,103,776,109,799,118],[695,109,701,78,764,97],[280,153,289,164,303,164],[61,195,51,193,51,203,59,203,61,195],[780,174,849,193,857,201,855,749,861,755,936,764,936,824,180,970],[655,116,672,109,691,114,682,124,659,124,655,116],[30,228,111,243],[257,207,272,209,276,195,282,193,747,289,776,299,774,307,786,316,786,709,776,716,772,730,305,778,278,778,274,759,253,757,253,211,257,207],[803,141,807,124,822,120,859,132,874,147,882,145],[561,166,566,176,578,184,580,201,593,203,597,216],[799,147,797,153,782,157,761,153,764,145,791,143,799,147],[74,264,82,266,80,276,74,276,74,264],[122,291,120,659,30,664],[945,139,943,164,970,172],[849,176,857,172,880,174,874,182,851,182,849,176],[595,220,753,259,759,253,759,236,766,241,764,249],[30,324,43,326,39,339,30,336],[82,347,78,336,84,332,91,341,82,347],[847,243,824,230,811,239,816,253,845,264],[970,214,957,216,957,222,970,222],[766,249,776,249,784,266,807,270,811,278,809,424],[330,336,366,339,399,351,414,364,424,393,424,434,409,439,378,432,378,403,368,380,349,378,341,386,341,416,347,434,403,499,420,534,420,580,414,603,397,622,372,630,336,630,316,624,301,609,291,576,293,532,339,536,339,578,347,591,370,591,380,570,374,536,309,459,295,430,293,374,297,357,309,343,330,336],[936,249,934,253,905,255,905,261,922,264,939,257],[936,261,926,280,876,318],[970,264,955,270,945,282,945,343],[480,359,518,364,530,370,568,614,564,626,534,626,526,591,514,584,482,586,476,624,436,624,474,370,480,359],[584,622,599,626,664,622,661,589,626,589,618,580,618,384,599,376,582,376,582,741],[501,403,484,545,489,549,520,549,505,403],[684,391,741,397,751,403,747,428,711,426,711,489,749,495,747,524,711,524,711,586,753,593,753,620,747,624,684,624,680,618,680,395,684,391],[941,457,918,451,920,428,932,395,943,399,951,451,941,457],[911,405,909,411,901,414,880,411,882,405,911,405],[720,455,774,443,778,436],[970,401,961,403,964,409,970,409],[861,420,884,420,884,426,861,428],[632,478,674,466],[953,420,970,422,955,430],[878,534,889,539,884,557,874,551,878,534],[955,532,964,532,968,539,961,557,951,549,955,532],[72,689,80,686,82,697,74,697,72,689],[589,630,591,741],[130,932,157,951,170,953,584,876],[355,970,970,839],[397,970,970,849],[945,768,943,824],[589,884,589,878,795,836],[120,932,122,970],[945,822,970,820],[605,934,632,945]],"29":[[493,64,474,66,466,78,464,97,478,122,480,136,476,147,457,159],[493,59,518,61,528,80],[491,66,516,78,524,91,524,105,514,118,511,136,499,143],[482,116,474,101,476,82,484,86,493,120,493,136,489,136],[461,180,455,166,443,168,436,182,432,239,420,257,372,280,316,299],[472,159,486,161,522,153,541,159,539,168,480,174,478,182],[482,184,509,186,518,184,520,178],[445,191,478,197,551,191,547,245,532,259,526,259],[547,180,555,176,555,189],[541,205,530,214,522,253],[551,249,553,257,534,272,493,274,455,293],[422,261,430,289],[434,259,455,274,468,274],[559,245,568,257,591,270,680,303,691,311,691,328],[395,282,391,291,366,301],[303,305,297,318,301,370,359,524,386,632,380,676,339,747,324,793,316,851,318,970],[426,289,401,299],[320,311,347,318,355,305],[305,309,361,416,370,443,426,459,472,457],[514,282,514,286,534,286,595,305],[430,303,436,305,453,297],[505,299,474,309,449,332],[330,336,343,349,361,384,366,411],[307,341,322,368,330,418],[309,357,320,395],[639,328,611,414,609,434],[689,336,691,349,680,399,666,436,649,457,636,495,611,607,616,670,649,732,666,774,682,876,682,970],[643,407,641,382,659,341,674,336,676,357,664,411],[561,351,557,384,570,407,568,424],[666,355,664,384,643,430,636,468,630,476],[407,399,389,426],[551,393,549,407,561,420],[384,428,393,436,430,441,486,426],[491,422,514,420],[516,424,555,430,574,441,607,441,622,455,630,455],[484,455,503,449,572,451,603,459],[391,468,384,470,389,491,401,495,403,507],[393,470,399,493],[601,466,616,470,624,484,624,499],[395,503,393,509,407,545,420,605],[524,526,520,534,526,561,524,591],[607,543,597,561,591,593],[528,593,524,605,528,618],[432,634,447,630,453,639,451,653,432,661,430,639],[420,639,411,645,420,678,407,699,395,739],[578,628,574,628,572,655,559,657,559,661,518,682,468,726],[576,666,593,716,578,716],[472,730,480,743,507,743,511,747,553,743],[593,716,616,774,620,816],[357,797,368,805,374,820,366,893,368,970],[393,811,382,855,384,970],[347,839,341,853,347,970],[622,816,628,866,628,945],[524,953,511,970]],"30":[[968,126,391,111,372,139,361,172,341,205,164,570,82,724,86,747,80,759,86,791,99,797,218,797,511,811,803,818],[311,174,316,170,351,168],[430,447,426,455,434,464,449,455],[309,495,293,493,295,501,303,499],[253,520,251,539,257,545,259,559,268,557,272,532],[482,524,480,514,489,511,493,518,482,524],[184,584,197,593,205,591,207,599,201,601,197,593],[389,561,395,574,414,574,411,580,399,584,393,582,395,578],[557,551,564,553,566,570,576,572,586,568,586,557,574,547],[449,589,434,584,432,595,445,597],[361,605,359,599,349,601,351,609,361,605],[170,653,180,653,191,643,199,647],[203,641,214,641,218,649,251,651,255,680,245,682,243,674,251,672],[416,609,434,614,432,622,422,620,422,609],[193,653,191,676,172,670],[353,628,339,626,332,630,332,645],[355,624,353,630,359,636,389,647],[793,553,780,553,780,559,793,559],[459,609,480,622,476,634],[766,572,761,572,761,566,772,566,770,580,780,586,780,595,774,597,776,609],[943,551,959,572,951,574,951,566],[243,676,234,676,230,686,220,693,214,691],[368,678,366,670,376,666,391,678,391,684],[839,597,834,599,830,593,849,593,872,616,893,620,897,626],[332,686,347,680,357,689,353,684],[432,676,401,670,401,678,414,689,424,689,432,676],[107,751,93,743,89,728,93,724,203,726,222,732,243,728,716,741,728,745,970,747],[447,664,464,680,484,686],[839,599,853,607,861,624],[311,703,332,707,332,701,326,699,318,703],[505,672,516,668,532,682,524,686,505,678,505,672],[822,622,818,630,809,630,814,620,826,622],[153,734,157,745,170,739,182,741,184,751],[395,697,428,697,432,701,430,709,401,716,399,722],[770,639,795,636,801,647,807,647],[111,749,128,755,172,753,211,759,445,766],[214,734,211,741,218,745,230,745,230,739],[105,764,91,759,91,776,97,782],[755,647,755,661,782,672,784,686],[751,651,745,657,751,672,768,682,782,676],[114,761,103,784,116,784,118,774],[105,761,145,766],[580,686,576,693,559,697],[239,749,245,753,266,749,301,753,305,741],[580,686,624,689,647,701,649,707],[655,676,651,686,657,686,655,705,643,709],[149,761,189,761],[605,693,632,703,643,718],[314,745,316,749,334,749,341,743],[339,739,349,755,401,757],[599,699,597,711,614,716,616,728],[351,743,364,741,380,751,393,751],[222,768,197,776,195,786],[220,764,234,768,307,766,355,770,364,776],[822,672,826,666,836,668,834,674,822,672],[918,653,970,664],[259,768,264,786,255,795],[420,753,447,753,459,749,459,743],[784,684,809,682,814,689,801,691,801,686],[293,772,284,786,272,789,268,795],[107,803,434,818,970,832],[709,701,728,709,730,720,718,718],[389,770,370,772,366,782,357,782],[449,764,457,768,482,768,489,761,561,764],[841,707,839,697,828,697,828,705,839,718,849,722,859,718],[307,786,305,793,326,786],[416,774,399,774,389,780,391,786,407,791],[555,755,582,753,586,747],[739,718,747,730,736,732,732,724],[914,703,909,697,891,697,889,701,911,707],[489,768,607,770],[464,776,466,786,445,791,449,780,464,776],[472,776,482,776,491,784,493,774],[514,774,518,789,530,789,539,780,586,780,591,776],[678,749,666,770,693,774],[578,764,595,768,607,764,609,770],[918,720,922,730,911,730,905,724,891,730,909,736],[626,776,636,778,643,772,666,770],[711,774,707,776,736,772,745,776,857,780],[880,766,884,770,918,770,924,780],[924,774,936,774,941,766,955,772],[857,778,916,778],[866,782,866,791,895,793],[791,811,824,814],[907,793,924,797,916,811,903,809,907,793],[593,853,624,853,630,849],[630,849,647,853,661,849,676,855,699,853],[826,818,878,822,886,816,899,818],[695,849,701,855,709,851,726,855,726,851],[918,820,968,824],[809,851,841,857,853,853],[876,853,914,861]],"31":[[314,64,303,68,305,872,301,909],[497,109,322,61,322,320],[328,70,334,249],[336,76,605,147],[484,478,493,468,505,422,611,149,701,174,707,191,705,811,326,955,303,951,276,934,234,920,230,914],[316,314,320,382,320,939],[324,320,328,468],[718,714,916,711,920,705],[334,774,328,791,326,918],[205,903,207,909,232,918],[705,824,707,966],[147,945,161,936,174,939],[174,943,216,949,230,945],[228,947,280,955,297,953]],"32":[[47,582,174,486,249,420,601,134,955,239],[607,230,564,286,434,409,364,514,320,559,284,607,224,659],[584,234,518,309,486,334,359,464,266,574,205,636],[668,195,618,243,591,286,507,359,497,378,457,416,451,439],[705,180,651,234,632,282,603,309,586,341,572,349],[736,180,730,203,736,214,784,199],[824,241,757,297,668,359,622,403,505,472,445,516,420,526,389,553],[943,305,768,514,472,849,468,849,472,782,468,776,224,668,203,664,51,593,39,595,41,643,47,661,41,705,49,720,274,824,328,855,434,903,447,914,461,916,472,895,486,889,516,849,541,826],[832,209,743,276,682,307,664,324,647,328],[841,214,747,284,701,309,672,334,661,336,655,347],[507,301,434,368,366,443,268,536,228,586,172,639],[953,245,922,284,728,486,703,522,643,580,628,601],[468,366,397,443,355,480,257,597,201,651],[957,251,949,303,970,326],[874,353,789,449,707,551,666,589,632,607,614,611,584,651,570,659,545,695,516,722,509,736,474,772],[901,378,891,382,809,482,593,724,499,836,441,884],[355,432,299,482,153,630],[945,320,901,372],[957,339,949,341,924,366,895,409,872,430],[345,470,295,520,236,593,184,643],[320,474,161,634],[859,382,718,549],[407,466,372,520,345,545,303,601,257,647,232,664],[543,480,449,547,409,582,276,682],[507,486,255,674],[514,491,395,584,264,678],[911,409,882,439],[843,472,843,480,820,497,801,526,751,576,699,645,672,668,672,674,605,751],[868,436,857,453],[878,445,872,455,861,455],[393,557,386,557,328,607,291,628],[70,616,132,655],[153,647,197,672,249,724],[57,666,72,668,168,718,345,795],[697,572,659,605,614,628],[178,672,197,682,228,716,247,728],[211,676,251,711,301,768],[224,678,330,782],[659,620,628,643,591,653],[582,653,589,664,599,666,639,645],[551,697,586,689,611,674],[299,726,366,795],[599,689,586,699,534,716],[297,732,361,805,459,847],[518,736,570,724],[559,732,551,741,520,749,491,766],[601,757,536,824],[476,784,532,768],[524,778,478,799]],"33":[[920,403,501,793,505,826,486,816,209,574,93,480,80,441,122,403,299,274,489,122,495,122,843,351,832,368,643,528],[834,353,676,486,622,536,599,566,536,618],[807,361,661,489,557,591,528,607],[84,439,497,784],[793,353,686,449],[926,403,926,430,905,453,918,470,916,480,859,530,741,651,701,680,607,774,601,774,584,801,574,805],[918,420,509,799],[97,491,211,589,249,628,272,643,282,657,297,664,307,678,380,736],[801,401,686,503,634,543],[74,518,76,505,84,497,93,497,120,528,147,547,232,628],[880,368,922,395],[911,391,895,409,849,443,799,497,764,526],[893,378,851,422],[843,407,832,418,836,426,809,443,720,534],[603,466,497,559,453,591],[589,468,453,582],[899,447,851,497,795,543,786,555,616,709],[897,466,851,501,772,582,514,820],[820,449,726,534],[618,497,586,526,572,526,522,568],[816,470,755,528,686,582],[718,528,676,559,609,622],[689,543,668,555,593,628],[220,639,272,689,286,695],[714,576,599,680],[297,628,495,793],[284,699,332,736,332,743,339,743,366,774,380,780,422,822,482,868,491,880,503,878,507,870],[386,743,495,834,514,834],[551,772,534,786],[530,793,511,807],[534,841,511,866]]},"sources":{"p0":"/shopsart-preview/shared/draw-1efd601df75f7ca8.json","p6":"/shopsart-preview/shared/draw-63f40680057df834.json","p1":"/shopsart-preview/shared/draw-e8c1f5d544f1cce8.json","p2":"/shopsart-preview/shared/draw-64affc6d120cecf5.json","p7":"/shopsart-preview/shared/draw-0999a9e2b5b91395.json","p8":"/shopsart-preview/shared/draw-b10da11839d2eaf8.json","p9":"/shopsart-preview/shared/draw-bbf2ac5d10f1c4bc.json","p10":"/shopsart-preview/shared/draw-c402b208c129a18a.json","p11":"/shopsart-preview/shared/draw-8fac583e1996ebcf.json","p12":"/shopsart-preview/shared/draw-a83484f426dd8f04.json","p13":"/shopsart-preview/shared/draw-3b24a3865621c3e6.json","p14":"/shopsart-preview/shared/draw-21bd0633ed606a5b.json","p15":"/shopsart-preview/shared/draw-4d23c727322ee721.json","p16":"/shopsart-preview/shared/draw-fd62d25e7dc1a019.json","p17":"/shopsart-preview/shared/draw-6976a2293b34700e.json","p18":"/shopsart-preview/shared/draw-c744d3a6b9257622.json","p3":"/shopsart-preview/shared/draw-ccfdc7efd0413d42.json","p19":"/shopsart-preview/shared/draw-8998b31e8b7cd56d.json","p20":"/shopsart-preview/shared/draw-e3aa25bf4a284bc9.json","p21":"/shopsart-preview/shared/draw-3872f3dbf53e3157.json","p22":"/shopsart-preview/shared/draw-372e83794d936af1.json","p23":"/shopsart-preview/shared/draw-11c52dff651c9e03.json","p24":"/shopsart-preview/shared/draw-c84264a0dc3a8f3d.json","p25":"/shopsart-preview/shared/draw-ad875fa0a097c96e.json","p26":"/shopsart-preview/shared/draw-7cb6ff68213b3fff.json","p27":"/shopsart-preview/shared/draw-cdd3b59802431a88.json","p28":"/shopsart-preview/shared/draw-701092e53726fe3c.json","p29":"/shopsart-preview/shared/draw-aab671ae8684bb0e.json","p30":"/shopsart-preview/shared/draw-a53872f93fd15bb8.json","p31":"/shopsart-preview/shared/draw-e679cc5d6da97c01.json","p32":"/shopsart-preview/shared/draw-6401f849a80c6519.json","p33":"/shopsart-preview/shared/draw-c10cbe19a6dd6297.json","p34":"/shopsart-preview/shared/draw-bfb65984bbca92be.json","p35":"/shopsart-preview/shared/draw-e7b4a6c372b046f2.json","p4":"/shopsart-preview/shared/draw-6fe8365e407635cd.json","p36":"/shopsart-preview/shared/draw-b913497b29bc0325.json","p37":"/shopsart-preview/shared/draw-e54c45b0211c7a82.json","p38":"/shopsart-preview/shared/draw-9ecbab360b35671e.json","p39":"/shopsart-preview/shared/draw-22d7bbb4a0819916.json","p40":"/shopsart-preview/shared/draw-04a6c65af240a1aa.json","p41":"/shopsart-preview/shared/draw-d8f8e74623f25f73.json","p5":"/shopsart-preview/shared/draw-7454fa1d92e88428.json","p42":"/shopsart-preview/shared/draw-a0ff709d4febe7a9.json","p43":"/shopsart-preview/shared/draw-ff70e43fc5cd579f.json","p44":"/shopsart-preview/shared/draw-c6afc46fa2ebefac.json","p45":"/shopsart-preview/shared/draw-4e45d17feab74122.json","p46":"/shopsart-preview/shared/draw-9d62244d43dc9d8e.json","p47":"/shopsart-preview/shared/draw-a71f7f6a5faa0d6f.json","p48":"/shopsart-preview/shared/draw-8aa276b323b9574b.json","p49":"/shopsart-preview/shared/draw-2a2bf24074aaea9b.json","p50":"/shopsart-preview/shared/draw-e5d98bab17b34720.json","p51":"/shopsart-preview/shared/draw-352cb72b5f5953da.json","s0":"/shopsart-preview/shared/draw-6e7b7b050587fa5b.json","s1":"/shopsart-preview/shared/draw-dcf2ab26c57293ce.json","s2":"/shopsart-preview/shared/draw-83dc0ac7a07acb5e.json","film":"/shopsart-preview/shared/draw-63f40680057df834.json"}};
// Контуры относятся к исходному квадрату 1000×1000 с тем же кадрированием, что у плитки.
function drawCategoryInk(c,box,paths,phase,scroll){
 if(!paths?.length||phase<=0||phase>=1&&scroll)return;
 const [x,y,w,h]=box,side=w*1.055;
 const hold=Math.min(1,phase*1.7),fade=scroll?Math.min(1,(1-phase)*2.8):1;
 const factor=side/1000;
 c.save();
 c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,Math.min(w/8,12));else c.rect(x,y,w,h);c.clip();
 if(scroll){
  c.globalAlpha=fade*.9;c.fillStyle='#fcfbf7';c.fillRect(x,y,w,h);
 }
 c.translate(x+(w-side)/2,y+(h-side)/2);c.scale(factor,factor);
 c.lineJoin='round';c.lineCap='round';
 const heads=[];
 for(let i=0;i<paths.length;i++){
  const path=paths[i],large=path.length>26;
  const u=Math.min(1,(hold-.26*path[1]/1000-.11*(i%7)/7)/(large?.6:.42));
  if(u<=0)continue;
  const count=path.length/2-1,index=(1-(1-u)**1.45)*count,stop=Math.floor(index);
  c.beginPath();c.moveTo(path[0],path[1]);
  for(let j=1;j<=stop;j++)c.lineTo(path[2*j],path[2*j+1]);
  if(stop<count){
   const f=index-stop,j=2*stop;
   const px=path[j]+(path[j+2]-path[j])*f,py=path[j+1]+(path[j+3]-path[j+1])*f;
   c.lineTo(px,py);
   if(large&&heads.length<4)heads.push([px,py,u]);
  }
  c.lineWidth=(large?1.06:.68)/factor;
  c.globalAlpha=fade*(large?.87:.65);
  c.strokeStyle=large?'#353e3e':i%9===1?'#c32922':'#536361';c.stroke();
 }
 c.fillStyle='#c9221d';
 for(const [x,y,u] of heads){
  c.globalAlpha=fade*Math.sin(Math.PI*u);
  c.beginPath();c.arc(x,y,1.56/factor,0,Math.PI*2);c.fill();
 }
 c.restore();
}

/* Координаты — CSS-пиксели. Этот же рисовальщик используется в локальных видео. */
function createProjectDrawing(c,layout,lines){
 const {w,h,top,bottom,photo,header,catalog,rows,actions,nav,font,tracking,family}=layout;
 const small=w<=760,edge=rows[0][0],heroH=bottom-top;
 const paper='#fcfbf7',ink='#303839',blue='#657875',red='#cc261f',soft='#acb4b1';
 const clamp=x=>Math.min(1,Math.max(0,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x));
 const rand=n=>{const a=Math.sin(n*37.27+7.61)*45758.5453;return a-Math.floor(a)};
 const strokes=[],type=[],rings=[],tiles=[];
 // Нарастание по длине ломаной даёт постоянную скорость карандаша на каждом сегменте.
 function stroke(p,start,duration,color=ink,width=.85,alpha=.72,dust=0,dashed=false){
  const arc=[0];
  for(let j=2;j<p.length;j+=2)arc.push(arc[arc.length-1]+Math.hypot(p[j]-p[j-2],p[j+1]-p[j-1]));
  strokes.push({p,arc,start,duration,color,width,alpha,dust,dashed,seed:strokes.length+1});
 }
 function box([x,y,a,b],at,span,color=blue,alpha=.57){
  stroke([x,y+b,x,y,x+a,y],at,span,color,.93,alpha,3);
  stroke([x+a,y,x+a,y+b,x,y+b],at+.06,span,color,.85,alpha,2);
 }
 function tick(x,y,t,k=4){
  stroke([x-k,y+k,x+k,y-k],t,.12,red,1.3,.96,2);
 }
 function dimension(x,x2,y,t){
  stroke([x-9,y,x2+9,y],t,.27,red,.78,.85,5);
  for(const [i,a] of [x,x2].entries()){
   stroke([a,y-9,a,y+10],t+i*.18,.14,ink,.68,.62);
   tick(a,y,t+.05+i*.17);
  }
 }
 function glyphs(row,at,sz,weight,space,face,color){
  type.push({row,at,sz,weight,space,face,color});
 }
 // Осевые штрихи повторяют сетку реальных колонок. Красные засечки образуют размерные цепочки.
 for(const x of [edge,w-edge]){
  stroke([x,0,x,h],.025,.85,blue,.64,.41,4,true);
 }
 stroke([0,top,w,top],.11,.42,ink,.9,.72,9);
 stroke([0,bottom,w,bottom],.74,.45,ink,.93,.6,9);
 const logo=header[0];
 if(logo){
  const [x,y,a,b]=logo,u=a*.235,v=b*.76;
  for(const path of [[0,0,.17,0,.06,.65,.36,0,.69,0,.08,1,0,1,0,0],[.31,1,.91,0,1,0,1,1,.8,1,.92,.35,.64,1,.31,1]]){
   stroke(path.map((n,i)=>i%2?y+n*v:x+n*u),0,.29,red,1.28,1,7);
  }
  stroke([x-7,y+v+4,x+a+7,y+v+4],.01,.31,ink,.66,.55);
  tick(x,y+v+4,.08);tick(x+a,y+v+4,.23);
 }
 header.slice(1).forEach(([x,y,a,b])=>{
  const t=.015+.13*y/top+.08*x/w;
  if(b>32&&a>70)box([x,y,a,b],t,.27,blue,.42);
  else stroke([x,y+b,x+a,y+b],t,.21,ink,.8,.42,3);
 });
 const originX=photo[0],originY=photo[1],sx=photo[2]/2083,sy=photo[3]/755;
 const map=p=>p.map((v,i)=>i%2?originY+v*sy:originX+v*sx);
 // Каждый контур следует за исходным кадром, в том числе при портретном кадрировании.
 const roomStart=strokes.length;
 for(const [key,base,weight,power] of [['structure',.10,1.03,.86],['furniture',.29,1.15,.88],['details',.44,.78,.68],['fine',.53,.8,.62],['hatch',.63,.65,.38]]){
  lines[key]?.forEach((raw,i)=>{
   const p=map(raw),xs=[],ys=[];
   for(let j=0;j<p.length;j+=2){xs.push(p[j]);ys.push(p[j+1])}
   const x1=Math.min(...xs),x2=Math.max(...xs),y1=Math.min(...ys),y2=Math.max(...ys);
   if(x2<0||x1>w||y2<top||y1>bottom)return;
   const length=Math.hypot(x2-x1,y2-y1);
   const y=clamp((y1-top)/heroH),start=base+.45*y+.14*rand(i+base);
   const duration=.15+Math.min(.46,length/650)+.12*rand(i*4);
   const strength=key==='details'?.76+.24*rand(i):1;
   const hatch=key==='hatch',fine=key==='fine';
   const shade=hatch?'#4e6160':fine?'#344140':key==='details'?blue:ink;
   stroke(p,start,hatch?duration*.74:duration,shade,weight,power*strength,
      hatch||fine?0:length>100?4:length>32&&i%3===0?2:0);
  });
 }
 // Выносные линии точно привязаны к верхней перекладине кассы.
 const [x0,y0,x1,y1]=map([1377.5,367.8,1718.9,370.3]);
 const measure=y0-(small?14:22);
 if(x0>edge+4&&x1<w-edge/2&&measure>top+12){
  dimension(x0,x1,measure,.6);
  stroke([x0,measure+5,x0,y0-3],.65,.18,blue,.65,.82);
  stroke([x1,measure+5,x1,y1-3],.86,.18,blue,.65,.82);
 }
 const roomEnd=strokes.length;
 const titleY=rows[0][1],titleH=rows[0][3];
 rows.forEach(([x,y,a,b,value,baseline],i)=>{
  const at=.29+.13*i,tail=x+a;
  stroke([x-8,y+b*.87,tail+9,y+b*.87],at-.09,.4,blue,.63,.54,4);
  stroke([tail+5,y+b*.1,tail+5,y+b*.97],at+.19,.18,blue,.6,.54);
  glyphs([x,y,a,b,value,baseline],at,font,layout.weight||720,tracking,family,ink);
 });
 dimension(edge,rows[0][0]+rows[0][2],titleY-Math.min(15,titleH*.24),.20);
 actions.forEach((rect,i)=>box(rect,.7+.07*i,.36,i?blue:red,.8));
 const [cx,cy,cw,ch]=actions[1],side=small?(w<=370?7:8):9,mx=cx+side+2,my=cy+ch/2;
 const cube=[0,-1,1,-.5,1,.5,0,1,-1,.5,-1,-.5,0,-1];
 stroke(cube.map((v,i)=>(i%2?my:mx)+v*side),.85,.29,ink,1.1,.94,3);
 stroke([mx-side,my-side/2,mx,my,mx+side,my-side/2],.93,.19,ink,.92,.95);
 stroke([mx,my,mx,my+side],1,.18,ink,.92,.95);
 nav.forEach(([x,y,a,b],i)=>rings.push([x+a*.5,y+b*.5,a*.49,.88+.04*i]));
 catalog.forEach(([x,y,a,b,index],i)=>{
  if(y>h||x>=w)return;
  const t=1.02+Math.min(.30,(y-bottom)*.00095)+.11*x/w;
  if(index!==undefined&&lines.catalog?.[index]){
   tiles.push({box:[x,y,a,b],points:lines.catalog[index],start:t+.035});
   stroke([x,y-4,x+a,y-4],t,.26,blue,.58,.54,3);
   tick(x,y-4,t+.03,3);tick(x+a,y-4,t+.25,3);return;
  }
  if(i===0){
   const label=layout.catalogType,sz=label?.size||b/1.06;
   glyphs([x,y,a,b,label?.value||'Каталог',label?.baseline],t,sz,label?.weight||720,
    label?.tracking??(-.023*sz),label?.family||family,ink);
   stroke([x-3,y+b,x+a+4,y+b],t,.33,blue,.7,.62,5);
  }else if(b<28)stroke([x,y+b,x+a,y+b],t,.25,blue,.8,.52,3);
  else{
   box([x,y,a,b],t,.36,i===2?red:blue);
   if(a/b<1.12&&b>50){
    stroke([x,y,x+a,y+b],t+.06,.35,blue,.57,.45,2,true);
    stroke([x+a,y,x,y+b],t+.07,.35,blue,.57,.45,2,true);
    tick(x,y,t+.12,3);
   }
  }
 });
 function motes(x,y,p,n,seed){
  if(!n||p>=1||p<=0)return;
  const k=Math.sin(p*Math.PI)**.45;
  for(let j=0;j<n;j++){
   const r=seed*19+j,u=(p*2.7+rand(r))%1;
   const a=rand(r+91)*6.283,dist=u*(7+rand(r+31)*19),size=(1+1.8*rand(2*r))*(1-.5*u);
   c.globalAlpha=k*(1-u)*.92;c.fillStyle=j%3===0?red:ink;
   c.fillRect(x+Math.cos(a)*dist,y+Math.sin(a)*dist+u*u*5,size,size);
  }
  if(n>3){
   c.fillStyle=red;c.globalAlpha=k;
   c.beginPath();c.arc(x,y,1.75,0,Math.PI*2);c.fill();
  }
 }
 function pencil(s,t){
  const {p,arc,start,duration,color,width,alpha,dust,dashed,seed}=s;
  if(t<=start)return;
  const u=clamp((t-start)/duration),dist=arc[arc.length-1]*(1-(1-u)**1.44);
  c.beginPath();c.moveTo(p[0],p[1]);
  let x=p[0],y=p[1];
  for(let i=1;i<arc.length;i++){
   const f=Math.min(1,(dist-arc[i-1])/(arc[i]-arc[i-1]||1));
   x=p[2*i-2]+f*(p[2*i]-p[2*i-2]);y=p[2*i-1]+f*(p[2*i+1]-p[2*i-1]);
   c.lineTo(x,y);if(f<1)break;
  }
  c.globalAlpha=alpha;c.lineWidth=width;c.strokeStyle=color;
  if(dashed)c.setLineDash([6,5]);
  c.stroke();if(dashed)c.setLineDash([]);
  if(dust)motes(x,y,u,dust,seed);
 }
 function veil(x,y,a,b,horizontal){
  const gradient=horizontal?c.createLinearGradient(x,y,x+a,y):c.createLinearGradient(x,y,x,y+b);
  gradient.addColorStop(0,paper);gradient.addColorStop(.58,paper+'f3');gradient.addColorStop(1,paper+'00');
  c.globalAlpha=.96;c.fillStyle=gradient;c.fillRect(x,y,a,b);
 }
 return function render(t){
  c.save();
  c.clearRect(0,0,w,h);
  c.fillStyle=paper;c.fillRect(0,0,w,h);
  const grid=small?18:24;
  c.lineCap='round';c.lineJoin='round';
  c.globalAlpha=.14;c.lineWidth=.55;c.strokeStyle=soft;c.beginPath();
  for(let x=edge%grid;x<w;x+=grid){c.moveTo(x,0);c.lineTo(x,h)}
  for(let y=top%grid;y<h;y+=grid){c.moveTo(0,y);c.lineTo(w,y)}
  c.stroke();
  c.save();c.beginPath();c.rect(0,top,w,heroH);c.clip();
  for(let i=roomStart;i<roomEnd;i++)pencil(strokes[i],t);
  if(small)veil(0,bottom,w,-(bottom-titleY+64),false);
  else veil(0,top,Math.min(w,edge+rows[2][2]*1.43),heroH,true);
  c.restore();
  for(let i=0;i<roomStart;i++)pencil(strokes[i],t);
  for(let i=roomEnd;i<strokes.length;i++)pencil(strokes[i],t);
  for(const {box,points,start} of tiles)drawCategoryInk(c,box,points,(t-start)/1.01,false);
  for(const {row:[x,y,a,b,label,baseline],at,sz,weight,space,face,color} of type){
   if(t<at)continue;
   const u=clamp((t-at)/.48),pen=(a+8)*(1-(1-u)**1.65);
   // Когда под строкой проявляется тёмная фотография, бумажные буквы переходят в белые.
   const white=y>=top&&y<bottom?smooth((t-1.44-.36*(y+b*.5-top)/heroH)/.12):0;
   const lineY=baseline||y+b*.5;
   c.save();c.beginPath();c.rect(x-4,y-8,pen,b+16);c.clip();
   c.textBaseline=baseline?'alphabetic':'middle';c.textAlign='left';c.font=weight+' '+sz+'px '+face;
   c.letterSpacing=space+'px';c.lineWidth=.82;c.strokeStyle=color;c.fillStyle=color;
   if(white){
    c.shadowColor='rgba(12,13,14,'+(.78*white)+')';c.shadowBlur=sz*.15;
   }
   c.globalAlpha=.9*(1-white);c.strokeText(label,x,lineY);
   c.globalAlpha=(.84+.16*white)*smooth((t-at-.22)/.42);
   c.fillStyle='rgb('+[48,56,57].map(v=>Math.round(v+(255-v)*white)).join(',')+')';
   c.fillText(label,x,lineY);
   c.restore();motes(x-3+pen,y+b*.63,u,7,5);
  }
  if(t>.85&&t<2.31){
   const [x,y,a,b]=actions[0],k=smooth((t-.85)/.38);
   const button=layout.primary,size=button?.size||layout.buttonSize||Math.max(14,Math.min(18,w*.0114));
   c.save();c.globalAlpha=k*.93;c.fillStyle=red;c.beginPath();
   if(c.roundRect)c.roundRect(x,y,a,b,5);else c.rect(x,y,a,b);
   c.fill();
   c.textAlign='left';c.textBaseline=button?.baseline?'alphabetic':'middle';
   c.font=(button?.weight||650)+' '+size+'px '+(button?.family||layout.bodyFamily||family);
   c.letterSpacing=(button?.tracking??(-.015*size))+'px';c.fillStyle='#fff';
   c.fillText(button?.value||actions[0][4]||'Смотреть каталог',x+(layout.buttonPad||23),button?.y??(y+b*.5));
   if(w>345){
    const ax=x+a-(layout.buttonPad||23)-10,ay=y+b/2;
    c.lineWidth=1.6;c.strokeStyle='#fff';c.beginPath();
    c.moveTo(ax-7,ay);c.lineTo(ax+7,ay);c.moveTo(ax+2,ay-5);c.lineTo(ax+7,ay);c.lineTo(ax+2,ay+5);c.stroke();
   }
   c.restore();
  }
  if(t>1.02&&t<2.31){
   const text=layout.secondary;
   if(text){
    c.save();c.fillStyle=ink;c.font=(text.weight||650)+' '+text.size+'px '+(text.family||layout.bodyFamily||family);
    c.textAlign='left';c.textBaseline=text.baseline?'alphabetic':'middle';
    c.letterSpacing=(text.tracking??(-.015*text.size))+'px';
    c.globalAlpha=.92*smooth((t-1.02)/.22)*(1-smooth((t-1.65)/.25));
    c.fillText(text.value,text.x,text.y);c.restore();
   }
  }
  for(const [x,y,r,at] of rings){
   if(t<at)continue;
   const a=6.28319*smooth((t-at)/.39)-1.57;
   c.beginPath();c.strokeStyle=ink;c.lineWidth=1;c.globalAlpha=.8;
   c.arc(x,y,r,-1.57,a);c.stroke();
   const dir=x===rings[0][0]?-1:1;
   if(t>at+.18){
    c.globalAlpha=clamp((t-at-.18)/.21)*.92;c.lineWidth=1.4;
    c.beginPath();c.moveTo(x-7*dir,y);c.lineTo(x+7*dir,y);
    c.moveTo(x+2*dir,y-5);c.lineTo(x+7*dir,y);c.lineTo(x+2*dir,y+5);c.stroke();
   }
   motes(x+r*Math.cos(a),y+r*Math.sin(a),clamp((t-at)/.39),3,9);
  }
  // Никакой жёсткой границы. Из бумаги проступает живая страница, сначала шапка, затем интерьер и каталог.
  c.globalCompositeOperation='destination-out';c.globalAlpha=1;
  for(const [y,end,at,lag,span] of [[0,top,.16,.18,.39],[top,bottom,1.31,.36,.56],[bottom,h,1.88,.3,.49]]){
   if(y>=h||t<=at)continue;
   const g=c.createLinearGradient(0,y,0,end);
   for(let i=0;i<=10;i++)g.addColorStop(i/10,'rgba(0,0,0,'+smooth((t-at-lag*i/10)/span)+')');
   c.fillStyle=g;c.fillRect(0,Math.round(y),w,Math.round(end)-Math.round(y));
  }
  c.restore();
 };
}

/* Реальные штрихи для каждой фотографии. Перо движется вдоль ломаной по расстоянию. */
const inkUnit=x=>Math.min(1,Math.max(0,x));
const inkEase=x=>inkUnit(x)**2*(3-2*inkUnit(x));
function inkDust(c,x,y,u,n=0){
 if(u<=0||u>=1)return;
 c.save();
 const k=Math.sin(Math.PI*u)**.45;
 c.fillStyle='#d03026';c.globalAlpha=.96*k;
 c.beginPath();c.arc(x,y,1.52,0,Math.PI*2);c.fill();
 for(let j=0;j<6;j++){
  const r=(u*2.7+j*.313)%1,a=j*2.7+n*1.41;
  c.globalAlpha=k*(1-r)*.88;c.fillStyle=j%3?'#435454':'#c92a20';
  const d=1.6-.82*r;
  c.fillRect(x+Math.cos(a)*r*(9+j),y+Math.sin(a)*r*10+r*r*4,d,d);
 }
 c.restore();
}
function inkRuler(c,x,y,w,u){
 if(u<=0)return;
 const end=x+w*(1-(1-inkUnit(u))**2.25);
 c.save();c.lineWidth=.85;c.strokeStyle='#c92620';c.globalAlpha=.78;
 c.beginPath();c.moveTo(x,y);c.lineTo(end,y);c.stroke();
 for(const px of [x,end]){
  c.beginPath();c.moveTo(px-3.5,y+3.5);c.lineTo(px+3.5,y-3.5);c.stroke();
 }
 inkDust(c,end,y,u,3);
 c.restore();
}
function inkSurface(host,extra=0){
 const box=host.getBoundingClientRect(),width=host.clientWidth||box.width,height=host.clientHeight||box.height;
 if(width<2||height<2)return null;
 const layer=document.createElement('canvas'),c=layer.getContext('2d');
 if(!c)return null;
 const w=width+extra*2,h=height+extra*2;
 const ratio=Math.min(2,window.devicePixelRatio||1,Math.sqrt(1760000/(w*h)));
 layer.width=Math.round(w*ratio);layer.height=Math.round(h*ratio);
 layer.className='ink-layer';layer.setAttribute('aria-hidden','true');
 layer.style.cssText='inset:-'+extra+'px auto auto -'+extra+'px;width:'+w+'px;height:'+h+'px';
 c.scale(layer.width/w,layer.height/h);c.translate(extra,extra);
 c.lineJoin='round';c.lineCap='round';
 return {layer,c,w:width,h:height};
}
function drawLettering(host,dictionary){
 const surface=inkSurface(host,9);
 if(!surface||!window.Path2D)return;
 const {c,w,h,layer}=surface,box=host.getBoundingClientRect(),style=getComputedStyle(host);
 const size=parseFloat(style.fontSize),dark=!!host.closest('footer');
 // Положение базовой линии учитывает переносы, интерлиньяж и ширину глифов браузера.
 const probe=document.createElement('span');
 probe.style.cssText='display:inline-block;width:0;height:0;vertical-align:baseline';
 host.append(probe);
 const baseline=probe.getBoundingClientRect().top-box.top,range=document.createRange(),glyphs=[];
 const texts=document.createTreeWalker(host,NodeFilter.SHOW_TEXT);
 for(let node=texts.nextNode();node;node=texts.nextNode()){
  for(let i=0;i<node.length;i++){
   const ch=node.data[i];if(!dictionary[ch])continue;
   range.setStart(node,i);range.setEnd(node,i+1);
   const b=range.getBoundingClientRect(),[path,length,em]=dictionary[ch];
   if(b.width>0)glyphs.push({p:new Path2D(path),length,k:size/em,x:b.x-box.x,y:b.y-box.y});
  }
 }
 probe.remove();if(!glyphs.length)return;
 const last=glyphs[glyphs.length-1],dy=baseline-last.y;
 const start=glyphs[0].x,right=Math.min(w,last.x+size*.7);
 const stroke=dark?'#f8f2e7':'#24302f';
 host.append(layer);
 return {...surface,draw(t){
  c.clearRect(-9,-9,w+18,h+18);
  const a=1-inkEase((t-.72)/.28);
  inkRuler(c,start,h+1,right-start,inkEase(t/.56));
  for(let i=0;i<glyphs.length;i++){
   const g=glyphs[i],v=inkUnit((t-.39*i/glyphs.length)/.36);
   if(v<=0)continue;
   c.save();c.translate(g.x,g.y+dy);c.scale(g.k,-g.k);
   c.strokeStyle=stroke;c.lineWidth=Math.min(1,size*.023)/g.k;
   if(v<1)c.setLineDash([g.length*v,g.length*1.03]);
   c.globalAlpha=.86;c.stroke(g.p);
   c.globalAlpha=inkEase((v-.52)/.48);c.fillStyle=style.color;c.fill(g.p);
   c.restore();
   if(i%4===0)inkDust(c,g.x+size*v*.5,g.y+dy-size*.75*(1-v),v,i);
  }
  layer.style.opacity=a;host.style.setProperty('--ink-fill',inkEase((t-.68)/.25));
 }};
}
function inkPlate(host,key,data){
 const surface=inkSurface(host);
 if(!surface)return;
 const {c,w,h,layer}=surface;
 const kind=host.dataset.inkPlate;
 const small=kind==='tile',plan=kind==='plan',film=kind==='film',lens=kind==='lens';
 const definition=small?data.catalog[key]:data.scenes[key];
 if(!definition)return;
 const bg=plan?'#f5f4f0':'#fcfbf7',units=w>770?1.12:w<340?.92:1;
 const image=host.querySelector('img.visible')||host.querySelector('img:not([hidden])');
 const pens=[];
 if(!small){
  for(const [name,delay,color,alpha,weight] of [
   ['structure',.015,'#283434',.94,plan?3.3:1.04],
   ['details',.135,'#405354',.77,plan?2.2:.78],
   ['hatch',.235,'#536865',.43,plan?1.25:.63],
   ['red',.275,'#c92620',.98,3.8]
  ]){
   const lines=[];
   for(const [j,points] of (definition[name]||[]).entries()){
    const distances=[0];let total=0;
    for(let i=2;i<points.length;i+=2){
     total+=Math.hypot(points[i]-points[i-2],points[i+1]-points[i-1]);distances.push(total);
    }
    if(!total)continue;
    const x=points[0]/definition.w,y=points[1]/definition.h;
    const start=delay+.215*y+.047*x+.068*((j*.61803)%1);
    const span=.112+.18*Math.min(1,total/definition.w*2)+.052*((j*.2873)%1);
    lines.push({points,distances,total,start,span,tip:name==='red'||(name!=='hatch'&&total>definition.w*.13&&j%3===0)});
   }
   pens.push({lines,color,alpha,weight});
  }
 }
 host.append(layer);
 function architecture(t,fade){
  // Отображаем исходный объект в том же масштабе и с тем же кадрированием, что и object-fit.
  const box=host.getBoundingClientRect(),target=image?.getBoundingClientRect()||box;
  const bw=target.width||w,bh=target.height||h;
  const k=(plan||lens?Math.min:Math.max)(bw/definition.w,bh/definition.h);
  const x=target.left-box.left+(bw-definition.w*k)*.5;
  const y=target.top-box.top+(bh-definition.h*k)*(film?.55:.5);
  const tips=[];
  c.save();c.translate(x,y);c.scale(k,k);
  for(const {lines,color,alpha,weight} of pens){
   c.beginPath();
   for(const line of lines){
    const u=inkUnit((t-line.start)/line.span);
    if(u<=0)continue;
    const points=line.points,arc=line.distances,d=line.total*(1-(1-u)**1.55);
    c.moveTo(points[0],points[1]);
    for(let i=1;i<arc.length;i++){
     if(arc[i]<=d||u===1){c.lineTo(points[i*2],points[i*2+1]);continue}
     const frac=(d-arc[i-1])/(arc[i]-arc[i-1]||1),j=i*2;
     const px=points[j-2]+frac*(points[j]-points[j-2]),py=points[j-1]+frac*(points[j+1]-points[j-1]);
     c.lineTo(px,py);
     if(line.tip&&tips.length<15)tips.push([x+px*k,y+py*k,u]);
     break;
    }
   }
   c.lineWidth=plan?Math.max(.49/k,weight):weight*units/k;
   c.strokeStyle=color;c.globalAlpha=alpha*fade;c.stroke();
  }
  c.restore();
  for(const [i,p] of tips.entries())inkDust(c,...p,i);
 }
 return {...surface,draw(t){
  const paper=1-inkEase((t-.59)/.385),fade=1-inkEase((t-.71)/.29);
  c.clearRect(0,0,w,h);
  c.fillStyle=bg;c.globalAlpha=paper;c.fillRect(0,0,w,h);
  const pitch=small?17:w<460?22:30;
  c.beginPath();
  for(let x=w*.5%pitch;x<w;x+=pitch){c.moveTo(x,0);c.lineTo(x,h)}
  for(let y=h*.5%pitch;y<h;y+=pitch){c.moveTo(0,y);c.lineTo(w,y)}
  c.lineWidth=.68;c.strokeStyle='#667674';c.globalAlpha=.106*paper;c.stroke();c.globalAlpha=1;
  if(small){
   drawCategoryInk(c,[0,0,w,h],definition,t,false);
   layer.style.opacity=fade;
  }else architecture(t,fade);
  if(!plan&&t<.84){
   c.save();
   const a=inkEase(t/.50),out=1-inkEase((t-.50)/.32);
   c.strokeStyle='#7a8a86';c.lineWidth=.76;c.globalAlpha=.64*out;
   const d=small?7:13;
   c.beginPath();c.moveTo(d,h*a);c.lineTo(d,0);c.lineTo(d+w*a,0);
   c.moveTo(w-d,h*(1-a));c.lineTo(w-d,h);c.lineTo(w*(1-a),h);c.stroke();
   if(!small){
    c.globalAlpha=out;
    inkRuler(c,w*.07,d,w*.35,inkUnit(t/.5));
   }
   c.restore();
  }
  if(film){
   const r=(host.querySelector('.watch')?.offsetWidth||70)*.5;
   const progress=inkEase((t-.18)/.36);
   c.save();c.translate(w/2,h/2);c.lineWidth=1.25;c.strokeStyle='#c92820';c.globalAlpha=fade;
   c.beginPath();c.arc(0,0,r,-Math.PI/2,progress*Math.PI*2-Math.PI/2);c.stroke();
   if(progress>.5){
    c.beginPath();c.moveTo(-r*.16,-r*.28);c.lineTo(r*.29,0);c.lineTo(-r*.16,r*.28);c.closePath();
    c.globalAlpha=fade*inkUnit((progress-.5)*2);c.stroke();
   }
   c.restore();
  }
 }};
}

/* На первом проходе у каждого изображения свой рисунок. Состояние хранится только до перезагрузки. */
function startInkStory(data,{covered=false,requested=false}={}){
 const root=document.documentElement;
 const enabled=()=>!less.matches||requested;
 if(!enabled()||!window.IntersectionObserver||!window.requestAnimationFrame||!document.createElement('canvas').getContext('2d'))return;
 const control=new AbortController(),events={passive:true,signal:control.signal};
 const plates=new Map(),painted=new Set(),active=new Map(),prepared=new Set();
 const delayed=new Set(),moving=new Set();
 let raf=0;
 const plan=one('.atelier-scene'),film=one('.film'),stage=one('.stagepics'),lens=one('#lightbox .lens');
 const photos=many('.imgwrap img'),process=many('.stagepics img'),categories=many('#catalog-results .category-photo');
 const headings=many('main section h2,footer h2');
 const copies=many([
  '.catalog-search','.department-picker','.catalog-categories .department>span','.catalog-list','#catalog-results .category-name',
  '#plan .eyebrow','#plan p','#plan .actions>*','#plan small','.atelier-toggle','.atelier-expand','.atelier-track','.atelier-key',
  'main .sec-head .txt','.workitem .news-title small','.workitem .news-title h3','.open-project',
  '.steps summary','.steps details p','.steps details .under','.journal a','footer .sec-head .primary',
  'footer .bottom>div>*','footer .end>*',
  '.inner .cover-copy :is(p,.eyebrow,.actions>*)','.inner .leadtext :is(p,.eyebrow,.actions>*)',
  '.inner .sample-caption','.inner .sample p','.inner .contact-grid>div','.inner .next-links>a',
  '.inner .direction .sample-caption','.inner .filters button','.inner .review','.inner .fact-strip>div','.inner .numbered article','.inner .reading p'
 ].join(','));
 const keyOf=el=>{
  const kind=el.dataset.inkPlate;
  if(kind==='tile')return el.closest('.category').dataset.index;
  if(kind==='photo')return el.querySelector('img')?.getAttribute('src');
  if(kind==='project')return 'p'+photos.indexOf(el.querySelector('img.visible'));
  if(kind==='stage')return 's'+process.findIndex(im=>!im.hidden);
  if(kind==='lens')return el.dataset.inkView;
  return kind;
 };
 function index(el,kind){
  if(el){el.dataset.inkPlate=kind;plates.set(el,kind)}
 }
 categories.forEach(el=>index(el,'tile'));
 many('.inner .sketch').forEach(el=>index(el,'photo'));
 many('.workitem .imgwrap').forEach(el=>index(el,'project'));
 index(stage,'stage');index(film,'film');index(lens,'lens');
 if(!less.matches)index(plan,'plan');
 const cancelCopy=el=>{
  el.classList.remove('ink-copy','ink-bars');el.style.removeProperty('--ink-delay');moving.delete(el);
 };
 function restore(el){
  el.classList.remove('ink-queued','ink-writing','ink-plotting');
  el.style.removeProperty('--ink-fill');
  prepared.delete(el);
 }
 function end(el,complete=true){
  const job=active.get(el);
  if(job){
   if(job.key&&complete)painted.add(job.key);
   job.surface.layer.remove();active.delete(el);
  }
  restore(el);
  if(el===plan)document.dispatchEvent(new Event('plan:drawn'));
 }
 function prepare(el){
  prepared.add(el);el.classList.add('ink-queued');
  observer.observe(el);
 }
 function shutdown(){
  control.abort();observer.disconnect();angles.disconnect();
  cancelAnimationFrame(raf);
  for(const el of active.keys())end(el);
  for(const el of prepared)restore(el);
  for(const el of moving)cancelCopy(el);
  for(const id of delayed)clearTimeout(id);
  root.classList.remove('ink-story');
  for(const el of copies)el.classList.remove('ink-caption');
  for(const el of plates.keys())delete el.dataset.inkPlate;
 }
 function queue(){if(!raf&&active.size&&!document.hidden)raf=requestAnimationFrame(frame)}
 function frame(now){
  raf=0;
  if(!enabled()){shutdown();return}
  if(document.hidden)return;
  let more=false;
  for(const [el,job] of active){
   const b=el.getBoundingClientRect();
   const dt=Math.max(0,Math.min(64,now-job.last));
   job.last=now;
   if(!b.width||!b.height||b.bottom<=0||b.top>=innerHeight){
    const retry=b.top>=innerHeight&&job.p<.64&&!job.fast&&el!==lens;
    end(el,!retry);
    if(retry)prepare(el);
    continue;
   }
   if(job.delay>0){job.delay-=dt;more=true;continue}
   // Первые штрихи видны сразу. Основную часть рисунка не тратим за нижней кромкой экрана.
   const fraction=(innerHeight-b.top)/Math.min(b.height,innerHeight*.72);
   const max=job.fast||fraction>=.53||b.top<=0?1:.185+fraction*.44;
   const t=Math.max(job.p,Math.min(max,job.p+dt/job.duration));
   if(t>=1){end(el);continue}
   if(t!==job.p){
    job.p=t;
    try{job.surface.draw(t)}catch(err){console.warn('Прорисовка элемента',err);end(el);continue}
   }
   if(t<max)more=true;
  }
  if(more)queue();
 }
 // Загружаем контуры каждого ракурса только вблизи экрана. Отказ сети не скрывает фото.
 const drawings=new Map();
 function nearby(key){
  if(data.scenes[key])return Promise.resolve(data.scenes[key]);
  if(!drawings.has(key))drawings.set(key,(async()=>{
   const request=new AbortController(),timeout=setTimeout(()=>request.abort(),850);
   try{
    const res=await fetch(data.sources[key],{signal:request.signal});
    if(!res.ok)throw Error('drawing');
    return data.scenes[key]=await res.json();
   }finally{clearTimeout(timeout);drawings.delete(key)}
  })());
  return drawings.get(key);
 }
 const approach=new IntersectionObserver(entries=>{
  for(const {isIntersecting,target} of entries){
   if(!isIntersecting)continue;
   approach.unobserve(target);
   const key=keyOf(target);
   if(data.sources[key])nearby(key).catch(()=>{});
  }
 },{rootMargin:'420px 0px'});
 for(const [el,kind] of plates)if(['project','stage','film'].includes(kind))approach.observe(el);
 control.signal.addEventListener('abort',()=>approach.disconnect(),{once:true});

 async function letterOrImage(el,fast=false){
  const kind=plates.get(el),key=kind?keyOf(el):null;
  if(active.has(el)){
   if(active.get(el).key===key)return;
   end(el,false);
  }
  if((kind&&(!key||painted.has(key)))||(el===film&&one('#play').hidden)||
     (el===plan&&(el.closest('dialog')||+one('#atelier-slider').value>0))){
   restore(el);return;
  }
  const b=el.getBoundingClientRect();
  if(!b.width||!b.height){restore(el);return}
  if((kind==='photo'||data.sources?.[key])&&!data.scenes[key]){
   try{data.scenes[key]=await (data.sources?.[key]?nearby(key):data.fetchLines(key))}
   catch{if(key===keyOf(el)&&!active.has(el))restore(el);return}
   if(key!==keyOf(el)&&prepared.has(el)&&!control.signal.aborted){letterOrImage(el,fast);return}
   if(control.signal.aborted||!enabled()||key!==keyOf(el)||active.has(el))return;
   if(!prepared.has(el)&&!fast)return;
   if(el.getBoundingClientRect().top>=innerHeight){prepare(el);return}
  }
  let surface;
  try{
   surface=kind?inkPlate(el,key,data):drawLettering(el,data.letters.inter);
   if(!surface){restore(el);return}
   el.classList.add(kind?'ink-plotting':'ink-writing');
   surface.draw(0);
  }catch(err){
   console.warn('Подготовка чертежа',err);
   surface?.layer.remove();restore(el);return;
  }
  el.classList.remove('ink-queued');prepared.delete(el);
  const duration=fast?(kind==='stage'?1090:740):
    ({photo:el.classList.contains('full-image')?1930:el.closest('.small-photo')?780:1490,tile:1240,project:1690,stage:1810,film:2010,plan:1490,lens:840})[kind]||1080;
  const delay=fast||!kind||kind==='plan'?0:Math.min(195,210*b.left/innerWidth);
  active.set(el,{p:0,last:performance.now(),duration,delay,surface,key,fast});
  queue();
 }
 function copy(el){
  const b=el.getBoundingClientRect();
  let delay=el.closest('.news-title')?100:el.closest('.atelier-tools')?130:20;
  if(el.classList.contains('category-name'))delay+=135;
  if(el.closest('.cover-copy,.leadtext'))delay+=el.closest('.actions')?400:215;
  if(el.closest('.filters'))delay+=Math.min(260,300*b.left/innerWidth);
  if(el.closest('.bottom')||el.closest('.journal')||el.closest('.atelier-keys'))delay+=Math.min(252,256*b.left/innerWidth);
  if(el.parentElement?.matches('.bottom>div,.news-title>div'))delay+=Array.from(el.parentElement.children).indexOf(el)*70;
  el.style.setProperty('--ink-delay',Math.round(delay)+'ms');
  restore(el);el.classList.add('ink-copy');moving.add(el);
  const line=el.closest('.bottom,.journal,.end');
  if(line){line.classList.add('ink-bars');moving.add(line)}
  const id=setTimeout(()=>{
   delayed.delete(id);cancelCopy(el);if(line)cancelCopy(line);
  },delay+1080);
  delayed.add(id);
 }
 const observer=new IntersectionObserver(entries=>{
  if(document.hidden||!enabled())return;
  for(const {target:el,isIntersecting,intersectionRatio} of entries){
   if(!isIntersecting||intersectionRatio<.02||!prepared.has(el))continue;
   observer.unobserve(el);
   if(el.classList.contains('ink-caption'))copy(el);
   else letterOrImage(el);
  }
 },{threshold:.02});
 function pictureChanged(el){
  if(!el||prepared.has(el)||!enabled())return;
  const b=el.getBoundingClientRect();
  if(b.bottom<=0||b.top>=innerHeight||!b.height)return;
  letterOrImage(el,true);
 }
 const angles=new MutationObserver(records=>{
  for(const group of new Set(records.map(r=>r.target.parentElement)))pictureChanged(group);
 });
 for(const img of [...photos,...process])angles.observe(img,{attributes:true,attributeFilter:['class','hidden']});
 document.addEventListener('ink:photo',e=>{
  if(plates.has(e.target)){
   end(e.target,false);letterOrImage(e.target,true);
  }
 },events);
 if(lens){
  document.addEventListener('ink:angle',e=>{
   lens.dataset.inkView='p'+e.detail;
   requestAnimationFrame(()=>{if(!control.signal.aborted&&lens.closest('dialog').open)pictureChanged(lens)});
  },events);
  lens.closest('dialog').addEventListener('close',()=>end(lens,false),events);
 }
 function interrupt(e){
  // Касание в начале вертикального свайпа ещё не означает выбор карточки.
  if(e.type==='pointerdown'&&e.pointerType==='touch')return;
  const el=e.target.closest?.('[data-ink-plate],.workitem,.atelier,.category,.ink-caption,dialog,.film');
  if(!el)return;
  const subject=el.matches('.atelier')?plan:el.matches('.category,.workitem')?el.querySelector('[data-ink-plate]'):el;
  if(subject&&(prepared.has(subject)||active.has(subject))){
   observer.unobserve(subject);end(subject);
  }
  if(el.classList.contains('ink-copy'))cancelCopy(el);
 }
 for(const evt of ['focusin','pointerdown','click','input','keydown']){
  document.addEventListener(evt,interrupt,{...events,capture:true});
 }
 function resume(){
  if(document.hidden){cancelAnimationFrame(raf);raf=0;return}
  for(const el of prepared){observer.unobserve(el);observer.observe(el)}
  for(const job of active.values())job.last=performance.now();
  queue();
 }
 document.addEventListener('visibilitychange',resume,events);
 window.addEventListener('scroll',queue,events);
 window.addEventListener('resize',()=>{
  for(const [el,job] of active){
   const b=el.getBoundingClientRect();
   if(Math.abs(b.width-job.surface.w)>2||Math.abs(b.height-job.surface.h)>2){
    end(el,false);
    if(b.bottom>0&&b.top<innerHeight)letterOrImage(el);else prepare(el);
   }
  }
  queue();
 },events);
 less.addEventListener?.('change',shutdown,{...events,once:true});
 root.classList.add('ink-story');
 for(const el of copies)el.classList.add('ink-caption');
 // Вступление успело нарисовать только верхние плитки. Если его пропустили, не теряем остальные.
 const all=[...plates.keys(),...headings,...copies];
 const initial=all.map(el=>el.getBoundingClientRect());
 all.forEach((el,i)=>{
  if(el===lens)return;
  const b=initial[i];
  const shown=covered&&el.closest('#catalog')&&b.height&&b.top+b.height*.48<innerHeight&&b.bottom>0;
  if(shown||el.hasAttribute('data-arrived')){
   if(plates.has(el))painted.add(keyOf(el));
  }else prepare(el);
 });
 return shutdown;
}

// Запуск на главной. После прорисовки полотно удаляется, остаются исходные элементы сайта.
(function buildFromPaper(){
 const root=document.documentElement;
 const pending=()=>root.classList.contains('draft-pending');
 const reduced=()=>less.matches;
 const rect=el=>{
  const b=el.getBoundingClientRect();return [b.left,b.top,b.width,b.height];
 };
 const visible=([x,y,w,h])=>w>0&&h>0&&x<innerWidth&&y<innerHeight&&y+h>0;
 function sheet(name,limit){
  const node=document.createElement('canvas'),c=node.getContext('2d');
  if(!c)throw new Error('Canvas 2D недоступен');
  node.className=name;node.setAttribute('aria-hidden','true');
  const w=root.clientWidth,h=innerHeight;
  const scale=Math.min(devicePixelRatio||1,2,Math.sqrt(limit/(w*h)));
  node.width=Math.ceil(w*scale);node.height=Math.ceil(h*scale);
  node.style.width=w+'px';node.style.height=h+'px';
  c.scale(node.width/w,node.height/h);
  return {node,c,w,h};
 }
 // Снимаем метрики после загрузки шрифтов, в том числе при повторе и смене ширины.
 function typography(style){
  return {family:style.fontFamily,size:parseFloat(style.fontSize),
   weight:style.fontWeight,tracking:parseFloat(style.letterSpacing)||0};
 }
 function baseline(el){
  const probe=document.createElement('span');
  probe.style.cssText='display:inline-block;vertical-align:baseline;width:0;height:0';
  el.append(probe);
  return probe;
 }
 function actionText(el){
  // Текст первой кнопки — анонимный flex-элемент. Абсолютная проба измеряет
  // ту же строку, не добавляя промежуток между надписью и стрелкой.
  const bounds=el.getBoundingClientRect(),value=el.textContent.trim();
  const sample=document.createElement('span');
  sample.style.cssText='position:absolute;inset:0 auto auto 0;white-space:nowrap;visibility:hidden;font:inherit;line-height:inherit;letter-spacing:inherit';
  sample.textContent=value;
  const probe=baseline(sample);
  el.append(sample);
  const line=sample.getBoundingClientRect();
  const y=bounds.top+(bounds.height-line.height)/2+probe.getBoundingClientRect().top-line.top;
  sample.remove();
  return {...typography(getComputedStyle(el)),value,x:bounds.left,y,baseline:true};
 }
 function measure(w,h){
  const hero=one('.panorama'),title=one('#headline');
  const {top,bottom}=hero.getBoundingClientRect(),style=getComputedStyle(title);
  const photo=rect(hero.querySelector('.scene-photo'));
  const heading=typography(style);
  const labels=many('#headline .row>span');
  const baselines=labels.map(baseline);
  const catalogTitle=one('#catalog-title'),catalogProbe=baseline(catalogTitle);
  const catalogType={...typography(getComputedStyle(catalogTitle)),value:catalogTitle.textContent.trim(),
   baseline:catalogProbe.getBoundingClientRect().top};
  const rows=labels.map((el,i)=>{
   const range=document.createRange();range.selectNodeContents(el.firstChild);
   const row=rect(el);row[2]=range.getBoundingClientRect().width;
   return [...row,el.firstChild.textContent,baselines[i].getBoundingClientRect().top];
  });
  baselines.forEach(el=>el.remove());
  catalogProbe.remove();
  const btn=hero.querySelector('.actions .primary'),link=hero.querySelector('.hero-plan');
  const actions=[rect(btn),rect(link)],nav=many('.scene-nav button').map(rect);
  const buttonPad=parseFloat(getComputedStyle(btn).paddingLeft);
  const primary=actionText(btn),secondary=actionText(link.querySelector('span'));
  const header=many('.mast-info>.brand,.mast-since,.mast-address,.mast-phones,.mast-mail,.order-call,.browse,.nav-unit,.site-search').map(rect).filter(visible);
  const catalog=many('#catalog-title,.catalog-search,.department-picker,.department,.category-photo,.category-name')
   .map(el=>{
    const box=rect(el);
    if(el.matches('.category-photo'))box.push(el.closest('.category').dataset.index);
    return box;
   }).filter(visible);
  if(!w||!h||!rows[0][2]||!photo[2]||top<0||scrollY>3)return null;
  return {w,h,top,bottom,header,rows,actions,nav,catalog,photo,font:heading.size,tracking:heading.tracking,
   family:heading.family,weight:heading.weight,catalogType,buttonPad,primary,secondary};
 }
 let stopStory=null;
 function continueDrawing(covered=false,requested=false){
  if(stopStory)return;
  stopStory=startInkStory(projectLinework,{covered,requested});
 }
 const button=one('#replay-draft');
 let session=null;
 const supported=!!(window.requestAnimationFrame&&window.CanvasRenderingContext2D);
 if(button)button.disabled=!supported;
 if(!supported)return;
 root.setAttribute('data-draft-engine','ready');
 const duration=3350;
 function play(manual){
  if(session)session();
  const controller=new AbortController(),options={capture:true,passive:true,signal:controller.signal};
  let paper=null,raf=0,guard=0,done=false,draw=null,dirty=true;
  let previous=null,elapsed=0,ready=false;
  session=finish;
  function finish(){
   if(done)return;
   done=true;clearTimeout(guard);cancelAnimationFrame(raf);
   controller.abort();paper?.node.remove();paper=null;draw=null;session=null;
   root.classList.remove('draft-pending','draft-active','draft-requested');
   continueDrawing(elapsed>=2900,manual);
   document.dispatchEvent(new Event('draft:complete'));
  }
  function reflow(){
   const next=sheet('draft-sheet',2650000);
   const layout=measure(next.w,next.h);
   if(!layout)return false;
   draw=createProjectDrawing(next.c,layout,projectLinework);
   paper?.node.remove();paper=next;document.body.append(paper.node);
   root.classList.replace('draft-pending','draft-active');
   dirty=false;
   return true;
  }
  function watchdog(){
   clearTimeout(guard);guard=setTimeout(finish,Math.max(2400,6000-elapsed));
  }
  function step(now){
   raf=0;
   if(done||document.hidden)return;
   if(previous!==null)elapsed+=Math.min(80,Math.max(0,now-previous));
   previous=now;
   if(elapsed>=duration){finish();return}
   try{
    if(dirty&&!reflow()){finish();return}
    draw(elapsed/1250);
    raf=requestAnimationFrame(step);
   }catch(error){
    console.warn('Не удалось продолжить чертёж',error);finish();
   }
  }
  function resume(){
   if(done||raf||document.hidden||!ready)return;
   previous=null;watchdog();raf=requestAnimationFrame(step);
  }
  function start(){
   if(done||ready)return;
   ready=true;clearTimeout(guard);
   if(!manual&&reduced()){finish();return}
   if(scrollY>3)window.scrollTo({top:0,behavior:'instant'});
   resume();
  }
  for(const name of ['pointerdown','wheel','touchstart','pagehide','hashchange'])
   window.addEventListener(name,finish,options);
  window.addEventListener('keydown',e=>{
   if(!['F5','Control','Meta','Shift','Alt'].includes(e.key))finish();
  },options);
  window.addEventListener('scroll',()=>{if(draw&&scrollY>3)finish()},options);
  window.addEventListener('resize',()=>{dirty=true},options);
  document.addEventListener('visibilitychange',()=>{
   if(!document.hidden){resume();return}
   clearTimeout(guard);cancelAnimationFrame(raf);raf=0;
  },options);
  less.addEventListener?.('change',finish,options);
  // Считаем только отрисованные кадры видимой вкладки, после разбора всех встроенных ресурсов.
  guard=setTimeout(start,260);
  const photo=one('.scene-photo img');
  Promise.allSettled([document.fonts?.ready,photo?.decode?.()]).then(start);
  // Если запасной таймер запустил анимацию до загрузки шрифта, обновим размеры без сброса времени.
  document.fonts?.ready?.then(()=>{if(!done&&ready)dirty=true});
 }
 button?.addEventListener('click',()=>{
  if(session)session();
  stopStory?.();stopStory=null;
  root.classList.add('draft-requested','draft-page','draft-pending');
  document.dispatchEvent(new Event('draft:replay'));
  if(scrollY>0)window.scrollTo({top:0,behavior:'instant'});
  play(true);
 });
 if(pending())play(root.classList.contains('draft-requested'));
 else continueDrawing();
})();

})();

// Загружаем вид и соседние ракурсы незадолго до появления блока.
(()=>{
 const io='IntersectionObserver' in window?new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting)load(entry.target);
 },{rootMargin:'820px 0px'}):null;
 function load(group){
  io?.unobserve(group);
  for(const img of group.querySelectorAll('img[data-src]')){
   img.loading='eager';
   img.src=img.dataset.src;delete img.dataset.src;
  }
  for(const video of group.querySelectorAll('video[data-poster]')){
   video.poster=video.dataset.poster;delete video.dataset.poster;
  }
 }
 for(const group of document.querySelectorAll('.imgwrap,.stagepics,.film,.atelier-scene')){
  if(!io){load(group);continue}
  io.observe(group);
  const card=group.closest('.card,.workitem')||group;
  for(const event of ['pointerenter','focusin','pointerdown','click']){
   card.addEventListener(event,()=>load(group),{passive:true,capture:true,once:true});
  }
 }
})();

/* Локальная подсветка полок. Координаты привязаны к фотографиям шириной 400
   условных единиц. У каждой полки свои края источника и глубина засветки.
   Последние пять чисел — концы измеряемой кромки и отступ размерной линии. */
(() => {
 const data = {
  // Семь серий стеклянных витрин.
  '767c5db89560d3bd':[[[116,56,145,58,47],[149,58,170,58,42],[174,59,220,60,37],[174,79,220,79,23],[174,92,220,92,22]], [107,143,221,139,14]],
  '1c0671d74a2bfe8c':[[[175,70,226,64,52],[228,64,281,59,61],[283,59,343,54,76],[345,54,397,50,82],[26,60,155,64,81]], [176,133,378,186,15]],
  'b8592d86d5f230b5':[[[52,16,171,16,108],[175,16,278,16,107],[282,16,387,16,104],[120,109,204,109,79]], [54,51,380,51,15]],
  '74683a1a7cde8186':[[[83,66,152,66,86],[172,68,230,68,75],[256,67,342,67,85],[255,101,342,101,48]], [254,132,343,139,16]],
  '1648fb715e4b13c7':[[[7,54,88,54,78],[90,54,176,54,80],[179,54,231,54,82],[326,61,375,61,90]], [70,146,167,133,16]],
  '1a6623fa43aefc2c':[[[76,12,164,15,92],[166,15,244,20,90],[246,21,326,11,101],[34,106,190,103,87],[194,103,342,106,86]], [74,101,245,97,-15]],
  'c8d68b884b0a2d5f':[[[130,32,175,33,99],[183,34,234,35,102],[239,36,282,37,103]], [104,163,307,148,15]],
  // Коллекции ювелирного оборудования.
  'c104b0f1dfd1dd11':[[[104,65,152,66,51],[169,68,213,69,48],[225,72,259,73,43],[33,188,234,158,51]], [52,187,241,158,14]],
  '7fd82fe8c1df8e9a':[[[86,32,131,36,54],[145,41,176,44,55],[86,77,131,78,43],[145,79,176,80,40],[29,55,70,55,84]], [85,138,178,132,17]],
  '30c80251714ff2d0':[[[81,72,127,73,77],[173,77,205,78,58],[244,79,269,80,40],[301,82,317,82,40],[166,131,238,137,69],[241,138,345,131,68]], [162,190,239,220,15]],
  'db3fb7da88eebafa':[[[22,123,155,104,55],[167,103,247,116,44],[249,118,378,171,62],[44,199,153,176,54]], [27,185,173,151,15]],
  '6aca7a61f6b1d77f':[[[95,80,141,76,51],[159,72,232,66,67],[297,56,389,45,95],[42,164,251,204,61]], [96,182,273,213,14]],
  // Заглавные фотографии направлений «Дизайн» и «Наши работы».
  '30411398b694b3':[[[89,47,224,47,119],[233,47,359,46,128]], [88,40,357,39,-15]],
  '8bcec20366242a':[[[50,75,149,79,33],[150,80,220,84,29],[50,108,149,108,34],[151,108,221,107,33]], [52,45,215,68,-13]],
  'b27310b68fbc09':[[[47,51,108,51,71],[151,79,192,79,56],[236,56,293,56,73],[57,169,244,174,44]], [55,184,249,193,15]],
  '76b1814cbf6cb8':[[[6,34,196,71,55],[57,184,95,192,37],[96,192,209,171,49],[296,137,342,143,37]], [96,193,216,169,14]],
  '9a1c47d65e6dea':[[[133,78,200,86,42],[133,126,200,128,53],[134,183,200,176,42],[214,92,254,96,39],[261,101,312,98,39],[318,91,365,86,39]], [132,183,201,175,14]],
  '096e32f3f0030b':[[[62,46,137,38,81],[154,35,278,22,107],[158,141,270,144,65],[76,128,141,131,63]], [157,129,279,136,-16]],
  'a116c6c6d51576':[[[66,128,116,128,28],[66,157,116,157,29],[248,128,298,128,28],[248,156,298,156,30],[128,192,232,192,84]], [129,100,233,100,-15]],
  'b7e18327b9a02c':[[[5,113,196,103,86],[198,102,396,80,106],[8,186,192,222,96],[200,222,397,273,91]], [48,106,192,94,15]],
  '478e0b552a21af':[[[119,195,198,200,38],[119,253,201,262,55],[204,261,223,248,53],[141,123,154,123,46],[310,118,334,118,58]], [112,254,198,263,15]],
  'd5c2774b55cc1d':[[[14,123,182,134,40],[183,133,324,143,40],[11,168,323,179,47]], [60,103,323,118,15]],
  'eff008bb247e4d':[[[65,129,118,139,46],[157,128,189,123,39],[206,121,264,111,42],[66,277,193,250,56],[293,91,357,132,47]], [60,268,197,245,14]],
  // Реализованные салоны и эскизы. Угол съёмки для каждого кадра свой.
  '76c268558c920c11ae':[[[93,91,134,92,41],[146,92,179,93,37],[187,95,217,96,32],[30,180,118,191,38],[120,191,273,157,44]], [120,234,279,171,17]],
  'b2eb9eea6de9f01d62':[[[178,33,235,32,66],[255,31,309,28,69],[328,25,389,22,75],[38,205,221,173,66]], [176,99,313,103,17]],
  '0da2d11e7685193625':[[[46,43,98,65,46],[48,88,98,94,41],[48,129,98,128,40],[272,145,385,146,35]], [269,180,389,181,14]],
  '1754f85575a77f8d33':[[[71,89,123,90,42],[139,93,177,95,38],[193,95,225,96,36],[32,178,122,190,48],[122,190,257,158,41]], [122,229,280,168,16]],
  '658af271a558769bf9':[[[250,85,279,85,34],[292,82,317,82,36],[342,78,375,78,41],[104,155,209,163,39],[214,164,387,187,69]], [101,181,208,210,15]],
  'f580690d70c29bd0db':[[[207,103,222,103,25],[232,103,247,103,25],[257,103,273,103,26],[80,166,135,166,39],[292,100,349,80,42]], [205,162,273,162,14]],
  'db7b71bf653a72084b':[[[178,103,192,103,23],[200,103,214,103,23],[221,103,235,103,23],[117,34,155,30,78],[29,202,79,216,56]], [117,34,157,30,-15]],
  'fe9e653b251fed7931':[[[66,94,81,94,58],[193,105,205,106,36],[331,70,352,65,51],[108,148,171,148,38],[171,148,252,139,35]], [173,190,248,177,14]],
  // Два проекта на главной с тремя сменяемыми ракурсами.
  'fc5a2ce7760f0da8':[[[81,76,99,76,58],[306,76,326,76,60],[91,153,199,153,42],[201,153,308,153,42]], [91,199,310,199,16]],
  'ecf9b7e18e02339e':[[[43,36,56,38,56],[137,76,148,81,41],[130,109,240,109,29],[131,137,248,137,29]], [131,135,243,135,14]],
  'bc7cf562c478410c':[[[163,145,351,168,67],[94,80,111,80,32],[187,216,301,254,26]], [171,156,333,178,14]],
  '42e3a3fc8eb76cee':[[[134,76,181,78,40],[202,80,241,81,37],[254,84,285,85,33],[105,135,211,149,31],[213,150,322,164,44]], [215,176,326,204,16]],
  'f8e1f96cbbdac642':[[[176,83,194,81,54],[201,77,222,73,66],[232,69,260,62,81],[272,59,314,49,102],[328,45,392,29,116]], [272,154,391,166,16]]
 };
 data.fd5377a6df5845de=data['76c268558c920c11ae'];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const mouse=matchMedia('(hover: hover) and (pointer: fine)');
 let unique=0;
 function blueprint(img,[lights,ruler]){
  const h=400*img.naturalHeight/img.naturalWidth;
  const id='sl-wash-'+(++unique);
  const [x,y,a,b,d]=ruler,slant=(b-y)/(a-x),dir=d<0?-1:1;
  const ticks=[x,a].map((p,i)=>{
   const q=(i?b:y)+d;
   return 'M'+(p-4)+' '+(q+4)+'l8 -8';
  }).join(' ');
  // Свет убывает от кромки полки к её основанию, не меняя экспозиции всего снимка.
  const beams=lights.map(([l,t,r,v,reach],i)=>{
   const width=r-l;
   const skew=(v-t)/width;
   return `<g class="sl-pool" style="--delay:${i*48}ms" transform="matrix(1 ${skew} 0 1 ${l} ${t})">
    <rect width="${width}" height="${reach}" fill="url(#${id})"/>
    <path d="M1 0 H${width-1}" stroke-width="4" opacity=".19"/>
    <path d="M2 0 H${width-2}" stroke-width="1.25"/>
   </g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" viewBox="0 0 400 ${h}" preserveAspectRatio="xMidYMid slice">
    <defs>
     <radialGradient id="${id}" cx=".5" cy="0" r=".55" gradientTransform="scale(1 1.8)">
      <stop stop-color="#fff5c8" stop-opacity=".62"/><stop offset=".45" stop-color="#ffe2b1" stop-opacity=".36"/>
      <stop offset="1" stop-color="#ffce80" stop-opacity="0"/>
     </radialGradient>
    </defs>
    <g stroke="#fff9db" stroke-linecap="round">${beams}</g>
    <g class="sl-rule" fill="none" stroke="#fff" stroke-linecap="round">
     <path class="sl-ext" d="M${x} ${y}v${d+dir*6}M${a} ${b}v${d+dir*6}" pathLength="1"/>
     <path class="sl-measure" d="M${x-6} ${y+d-6*slant} L${a+6} ${b+d+6*slant}" pathLength="1"/>
     <path class="sl-ends" d="${ticks}" stroke="#ee382d" stroke-width="2.1" pathLength="1"/>
    </g>
   </svg>`;
 }
 // Оболочка начинает масштабироваться с фото. Сами SVG строятся при первом
 // наведении или фокусе с клавиатуры, не затрагивая загрузку других изображений.
 for(const owner of document.querySelectorAll('main .piece,main .direction,main .workitem .card')){
  const registered=[];
  for(const img of owner.querySelectorAll('.sketch:not([data-contain]) > img,.imgwrap > img')){
   const key=(img.getAttribute('src')||img.dataset.src)?.split('/').pop().split('.')[0];
   if(!Object.hasOwn(data,key))continue;
   const layer=document.createElement('span');
   layer.className='sl-light';
   layer.setAttribute('aria-hidden','true');
   img.after(layer);
   const paint=()=>{
    if(!img.naturalWidth)return;
    const css=getComputedStyle(img);
    if(!layer.firstChild)layer.innerHTML=blueprint(img,data[key]);
    const svg=layer.firstElementChild;
    svg.setAttribute('preserveAspectRatio','xMidYMid '+(css.objectFit==='cover'?'slice':'meet'));
    svg.style.boxSizing='border-box';
    svg.style.padding=css.padding;
   };
   registered.push(paint);
   if(!img.naturalWidth)img.addEventListener('load',()=>{
    if(owner.classList.contains('sl-on'))paint();
   },{once:true});
  }
  if(!registered.length)continue;
  const show=()=>{
   if(reduced.matches)return;
   for(const paint of registered)paint();
   owner.classList.add('sl-on');
  };
  const hide=()=>owner.classList.remove('sl-on');
  owner.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&mouse.matches)show()});
  owner.addEventListener('pointerleave',()=>{if(!owner.matches(':focus-visible'))hide()});
  owner.addEventListener('focus',()=>{if(owner.matches(':focus-visible'))show()});
  owner.addEventListener('blur',hide);
  owner.addEventListener('pointerdown',hide,{passive:true});
 }
})();

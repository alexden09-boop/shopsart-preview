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
  window.dispatchEvent(new Event('draft:slide'));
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
 // A large panorama may still be decoding. Keep the current shot, label and
 // drawing together until the next shot is ready, even after rapid clicks.
 let requestId=0,requested=null;
 function cancelLoad(){
  ++requestId;requested=null;
  stage.removeAttribute('aria-busy');
 }
 function loaded(index){
  const img=shots[index].querySelector('img');
  return img.complete&&img.naturalWidth>0;
 }
 function move(dir,index=wrap((requested??current)+dir),duration=820){
  cancelLoad();
  gesture=null;
  if(index===current){if(preview!==null)settle();return}
  const id=requestId;
  const show=()=>{
   if(id!==requestId)return;
   cancelLoad();
   prepare(index,dir);finish(true,duration);
  };
  warmShot(index);
  if(loaded(index)){show();return}
  if(preview!==null)settle();
  requested=index;
  stage.setAttribute('aria-busy','true');
  const image=shots[index].querySelector('img');
  image.decode().then(show,()=>{
   if(id!==requestId)return;
   if(loaded(index)){show();return}
   cancelLoad();
   // A bad frame must not strand the other directions.
   for(let n=1;n<shots.length-1;n++){
    const alt=wrap(index+n*dir);
    const img=shots[alt].querySelector('img');
    if(alt!==current&&(!img.complete||img.naturalWidth)){move(dir,alt,duration);break}
   }
  });
 }
 window.addEventListener('pagehide',cancelLoad);

 document.addEventListener('draft:replay',()=>{
  cancelLoad();dismissCue();gesture=null;current=0;settle();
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
  cancelLoad();dim();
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
  const target=wrap(current+(dx<0?1:-1));
  warmShot(target);
  if(!loaded(target))return;
  prepare(target,dx<0?1:-1);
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
   move(dir,wrap(current+dir),Math.round(560-295*Math.min(1,Math.abs(dx)/g.width)));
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
 let lower=false;
 const watchSections=()=>{
  if(lower||less.matches)return;
  lower=true;many('main section h2,main .viewdots,#atelier-slider').forEach(el=>appear.observe(el));
 };
 const watch=()=>{
  watchSections();
  if(!less.matches)many('.panorama h1 em').forEach(el=>appear.observe(el));
 };
 if(document.documentElement.matches('.draft-pending,.draft-active')){
  document.addEventListener('draft:sections',watchSections,{once:true});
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
 // This entry only. A new tab or an ordinary visit to the homepage starts fresh.
const validGroup = n => Number.isInteger(n) && n >= 0 && n < buttons.length;
const savedGroup = history.state?.shopsArtDirectory;
let chosen = validGroup(savedGroup?.group) ? savedGroup.group : 0;
function rememberDepartment(link) {
 const entry = {group: chosen};
 if (link) {
  entry.card = link.getAttribute('href');
  entry.y = scrollY;
  entry.top = link.getBoundingClientRect().top;
  entry.width = innerWidth;
 }
 history.replaceState({...history.state, shopsArtDirectory:entry}, '');
}
root.addEventListener('click', e => {
 const link = e.target.closest('#catalog-results a.category[href]');
 if (!link || input.value.trim() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
 rememberDepartment(link);
}, true);
// Render the correct group immediately above. Let native scroll restoration run
// first. Correct only an actual return to a card, never a reload or a fresh URL.
window.addEventListener('pageshow', event => {
 const state = history.state?.shopsArtDirectory;
 if (event.persisted || !state?.card || performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') return;
 const link = cards.find(card => !card.hidden && card.getAttribute('href') === state.card);
 if (!link || input.value.trim()) return;
 rememberDepartment();
 requestAnimationFrame(() => {
  if (input.value.trim() || chosen !== state.group || document.querySelector('dialog[open]')) return;
  const target = state.width === innerWidth ? state.y :
   scrollY + link.getBoundingClientRect().top - Math.min(innerHeight * .42, Math.max(100, state.top));
  if (Math.abs(scrollY - target) > 2) scrollTo({top:target, behavior:'instant'});
 });
}, {once:true});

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
  chosen=i;input.value='';rememberDepartment();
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
 if(id==='quote')prepareQuote(b);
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
   const [tag,context,mentions,label='']=/^[cwdpbhi][012]\|/.test(extra)?extra.split('|'):['i0',extra,''];
   const group=tag[0],priority=Number(tag[1]);
   const areas=[...mentions.matchAll(/м²([\d.]+)/g)].map(m=>m[1]);
   return {id,title,url,label,group,priority,areas,norm:normalize(title),
    head:index(title),keys:index(context),text:index(mentions.replace(/м²[\d.]+/g,'')),
    section:index(sectionTerms[group]||'')};
  });
  const vocabulary=Array.from(dict.keys()).sort((a,b)=>dict.get(b)-dict.get(a));
  const recognized=s=>dict.has(s)||known.has(stem(s));
  function parse(query){
   let area='',fixed=false;
   const source=query.toLowerCase().replace(/ё/g,'е').replace(/(^|[^а-яa-z0-9])зара(?=$|[^а-яa-z0-9])/g,'$1zara')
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
   return {items,partial:best<wanted.length,confirmResult:fixed||!!(area&&notes.length),notice:notes.length?notes.join(' ')+' ':''};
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
 // The page index stays lazy. Only product references and names need the
 // separate model and option index.
 let modelIndex,modelLoad,modelFailure=false,submitted='',confirmResult=false;
 function chooseFirst(){
  const first=out.querySelector('a');
  // A partial match is a suggestion, not the SKU that was requested.
  if(confirmResult)first?.focus();
  else first?.click();
 }
 function finishEnter(){
  const ready=dialog.open&&submitted&&submitted===field.value;
  submitted='';
  if(ready)chooseFirst();
 }
 const letters={
  а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',
  л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',
  ц:'ts',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'
 };
 const shapes={а:'a',в:'b',е:'e',к:'k',м:'m',н:'h',о:'o',р:'p',с:'c',т:'t',у:'y',х:'x'};
 const pageAliases={зара:'zara',капика:'kapika',пинко:'pinko',мск:'москва',
  спб:'санкт петербург',питер:'санкт петербург',питере:'санкт петербург',хайтек:'хай тек',логик:'logic'};
 function phrase(value){
  return normalize(value).split(' ').map(w=>pageAliases[w]||w).join(' ');
 }
 let identities;
 function pageIdentities(){
  const hints=window.shopsartModelHints||{},named=new Set(),places=new Map(),catalog=new Map();
  function add(map,key,doc){
   if(!map.has(key))map.set(key,[]);
   if(!map.get(key).some(x=>x.url===doc.url))map.get(key).push(doc);
  }
  for(const name of hints.names||[])named.add(phrase(name));
  for(const [title,url,extra] of window.shopsartPages){
   const [tag,,,label='',city='']=extra.split('|'),group=tag[0];
   const doc={title,url,group,label};
   const name=phrase(title);
   if(group==='c'){
    const alias=hints.collections?.[url];
    add(catalog,name,doc);
    if(alias)add(catalog,phrase(alias),{...doc,title:title.includes(alias)?title:title+' · '+alias,alias:true});
   }else if(named.has(name)&&!catalog.has(name)){
    // Keep an existing page reachable even when its title is also a model.
    add(catalog,name,doc);
   }
   for(const place of [city,label,...label.split(' · ')]){
    if(!place)continue;
    const where=phrase(place);
    const item={...doc,label:label||city};
    const forms=[where];
    if(place===city){
     if(/а$/.test(where))forms.push(where.slice(0,-1)+'е');
     else if(/[бвгджзклмнпрстфхцчшщ]$/.test(where))forms.push(where+'е');
    }
    for(const cityForm of forms){
     add(places,name+' '+cityForm,item);
     add(places,cityForm+' '+name,item);
    }
   }
  }
  const descriptions=new Set((hints.descriptions||[]).map(phrase));
  return {named,places,catalog,descriptions};
 }
 function pageMatch(raw,code){
  const {places,catalog}=identities;
  const text=phrase(raw);
  const place=places.get(text)||places.get(text.split(' ').filter(t=>!/^(?:магазин[аы]?|в|г|город)$/.test(t)).join(' '));
  if(place){
   const items=place.slice().sort((a,b)=>Number(b.group==='w')-Number(a.group==='w'));
   return {items,notice:'',confirmResult:items.length>1};
  }
  if(/^\s*(?:арт(?:икул)?|sku|модель)(?=\s|$)/i.test(raw))return;
  const key=phrase(code),exact=catalog.get(key);
  const explicit=/^\s*коллекци[яи](?=\s|$)/i.test(raw);
  if(!exact||(!explicit&&!exact.some(d=>d.alias)&&key===normalize(raw)&&!identities.named.has(key)))return;
  // Include all existing page results below the exact collection.
  const items=exact.slice().sort((a,b)=>Number(b.group==='c')-Number(a.group==='c')||
   (Number(!!a.alias)-Number(!!b.alias))*(explicit?-1:1));
  for(const doc of lookup(raw)?.items||[]){
   if(!exact.some(x=>x.url===doc.url))items.push(doc);
  }
  return {items,notice:'',confirmResult:exact.length>1,collections:exact.length};
 }
 function nameQuery(value){
  const q=phrase(value),tokens=q.split(' ');
  if(identities.named.has(q)||identities.descriptions.has(q))return true;
  if(tokens.length<2)return false;
  const padded=' '+q+' ';
  for(const name of identities.named)if(padded.includes(' '+name+' '))return true;
  return productTerms(q).length>=3&&tokens.some(t=>/^(?:витрин|вешал|стол|стойк|касс|ресеп|тумб|прилав|стеллаж|кронштейн)/.test(t));
 }
 function dimensions(value){
  // Separate measurements written as 1300(h)х2000×700мм without
  // interpreting prices or unrelated descriptive prose as dimensions.
  return value.toLowerCase().replace(/(\d)\s*(?:\(h\))?\s*[хx×](?=\s*\d)/g,'$1 ');
 }
 function productTerms(value){
  const text=dimensions(value).replace(/(\d)\s*мм(?![а-я])/g,'$1')
   .replace(/без\s+(?:подсветк|освещен)[а-я]*/g,' нет ')
   .replace(/(?:подсветк|освещен)[а-я]*/g,' есть ');
  return phrase(text).split(' ').filter(t=>t&&!/^(?:для|со?|в|на|под|по|и|мм|h)$/.test(t));
 }
 function modelKeys(code){
  const words=code.toLowerCase().replaceAll('ё','е').replaceAll('логик','logic').match(/[a-zа-я]+|\d+/g)||[];
  const join=list=>list.join(' ').replace(/([a-zа-я]) (?=[a-zа-я])/g,'$1');
  const raw=join(words);
  const plain=join(words.map(w=>/^\d+$/.test(w)?String(Number(w)):w));
  // Try the same printed number in both alphabets before dropping zeroes.
  // B-001 is a visual alias of В-001, not a shortcut for B-1.
  const forms=k=>[k,k.replace(/[а-я]/g,c=>shapes[c]??c),k.replace(/[а-я]/g,c=>letters[c]??c)];
  return [...forms(raw),...forms(plain)];
 }
 function correctedCodes(value){
  const fixes=new Set();
  if(value.length>32||!/\d/.test(value)||!/[а-яёa-z]/i.test(value))return fixes;
  const text=value.toLowerCase();
  for(let i=0;i<text.length;i++){
   const a=text[i],b=text[i+1]||'';
   const replace=(pair,n=2)=>fixes.add(text.slice(0,i)+pair+text.slice(i+n));
   if(a==='0'&&/[а-яё]/.test((text[i-1]||'')+b))replace('о',1);
   if(/[оo]/.test(a)&&/\d/.test((text[i-1]||'')+b))replace('0',1);
   if(/[a-zа-яё]/.test(a)&&/[a-zа-яё]/.test(b))replace(a===b?a:b+a);
  }
  return fixes;
 }
 function modelLookup(pages){
  const tables=Array.from({length:6},()=>new Map()),products=[],names=new Map();
  function add(code,ref){
   modelKeys(code).forEach((key,i)=>{
    const table=tables[i];
    if(!table.has(key))table.set(key,[]);
    const bucket=table.get(key);
    // Keep both row codes behind a shortened NX or TCE reference.
    const position=bucket.findIndex(r=>r.product===ref.product);
    if(position<0)bucket.push(ref);
    else if(!bucket[position].codes.includes(ref.codes[0])){
     bucket[position]={product:ref.product,codes:[...bucket[position].codes,...ref.codes]};
    }
   });
  }
  for(const [path,context,rows] of pages){
   for(const [id,title,codes,showCode,specs='',variants=[]] of rows){
    const product={title,url:path+'#'+id,group:'c',model:context,showCode,specs,variants};
    products.push(product);
    const printed=title.split(' · ')[0],labels=new Set([phrase(printed)]);
    for(const [,name] of title.matchAll(/[«“"]([^»”"]+)[»”"]/g))labels.add(phrase(name));
    for(const key of labels){
     if(!names.has(key))names.set(key,[]);
     names.get(key).push({product});
    }
    for(const code of codes){
     const ref={codes:[code],product};
     add(code,ref);
     if(/^TCE \d+\/\d+$/.test(code))add(code.split('/')[0],ref);
     const split=code.match(/^(\d+)\s+(.+)$/)||code.match(/^(.+?)\s*[- ]\s*(\d+)$/);
     if(split)add(split[2]+' '+split[1],ref);
    }
   }
  }
  function match(value){
   const keys=modelKeys(value);
   for(let i=0;i<tables.length;i++){
    const hits=tables[i].get(keys[i]);
    if(hits)return hits;
   }
   return [];
  }
  function select({product,codes},extra){
   let {title,url,group,model,showCode,specs,variants}=product;
   const code=codes?.[0];
   if(extra.length){
    product.terms??=new Set(productTerms(title+' '+model+' '+specs));
    // A heading can mention both sides or a generic “Цвет ДСП” link.
    // A detail which occurs in the option rows must be checked there.
    if(variants.length)product.optionTerms??=new Set(variants.flatMap(([,sku,values])=>productTerms(values)));
    extra=extra.filter(t=>!product.terms.has(t)||product.optionTerms?.has(t));
   }
   const matching=codes&&variants.filter(([,sku])=>sku&&codes.includes(sku));
   if(matching?.length){
    // For options such as ВП-002 light the light is a different printed
    // code of the same cabinet. An explicit "без подсветки" must not pick it.
    const light=extra.some(t=>t==='есть'||t==='лайт'||t==='light');
    variants=light?variants.filter(([,sku])=>codes.includes(sku)||codes.includes(sku.replace(/ light$/i,''))):matching;
   }
   if(extra.length){
    variants=variants.filter(([,sku,values])=>{
     const terms=productTerms(sku+' '+values);
     return extra.every(t=>terms.includes(t==='лайт'?'light':t));
    });
    if(!variants.length)return;
    // “1875 хром” is a complete finish, not shorthand for “1875 матовый хром”.
    const exact=variants.filter(([,sku,values])=>productTerms(values).join(' ')===extra.join(' '));
    if(exact.length)variants=exact;
   }
   const option=variants.length===1?variants[0]:null;
   if(option){
    const [path,id]=url.split('#');
    url=path+'?variant='+encodeURIComponent(option[0])+'#'+id;
   }
   const caption=option?.[0]||(showCode?code:'');
   if(caption&&!title.includes(caption))title+=' · '+caption;
   return {title,url,group,model,ambiguous:variants.length>1};
  }
  function result(items,correction=false){
   const ambiguous=items.length>1||items.some(d=>d.ambiguous);
   const notice=correction?'Точного совпадения нет. Проверьте похожий артикул. ':
    ambiguous?'Выберите нужное исполнение. ':'';
   return {items,notice,confirmResult:ambiguous||correction};
  }
  return (value,byName)=>{
   const hits=match(value);
   const named=names.get(phrase(value));
   if(named){
    const unique=[...new Map([...named,...hits].map(hit=>[hit.product.url,hit])).values()];
    return result(unique.map(hit=>select(hit,[])));
   }
   if(hits.length)return result(hits.map(hit=>select(hit,[])));
   // Accept a pasted product title or a code with options. All requested
   // details must belong to this card and, where applicable, the same row.
   const words=normalize(dimensions(value)).split(' ');
   if(words.length>40)return null;
   let hadCode=false;
   for(let cut=1;cut<words.length;cut++){
    for(const [code,extra] of [[words.slice(0,-cut),words.slice(-cut)],[words.slice(cut),words.slice(0,cut)]]){
     const key=code.join(' ');
     if(!/\d/.test(key)||!/[а-яa-z]/.test(key))continue;
     const refs=match(key);
     if(!refs.length)continue;
     hadCode=true;
     const terms=productTerms(extra.join(' '));
     const items=refs.map(ref=>select(ref,terms)).filter(Boolean);
     if(items.length)return result(items);
    }
   }
   if(!hadCode&&(byName||nameQuery(value))){
    const terms=productTerms(value),items=[],exact=[];
    for(const product of products){
     product.titleWords??=productTerms(product.title);
     if(!terms.some(t=>product.titleWords.includes(t)))continue;
     const doc=select({product},terms);
     if(doc)(product.titleWords.join(' ')===terms.join(' ')?exact:items).push(doc);
    }
    if(exact.length)return result(exact.concat(items));
    if(items.length)return result(items);
   }
   const fixes=new Map();
   for(const other of correctedCodes(value)){
    for(const ref of match(other))fixes.set(ref.product.url,select(ref,[]));
   }
   if(fixes.size)return result([...fixes.values()],true);
   return null;
  };
 }
 function models(raw){
  const code=raw.replace(/^\s*(?:sku|art|арт(?:икул)?|модель|коллекци[яи])(?=[\s.:№#\d])[\s.:]*/i,'').trim();
  if(submitted!==raw)submitted='';
  identities??=pageIdentities();
  const exact=pageMatch(raw,code);
  const reference=/\d|^(?:(?:манекен\s+)?[a-z]{2}-[a-z]{1,2}|ts[_ -]?zs|nsc|окта[. ]*софит)$/i.test(code);
  const area=/(?:^|[^a-zа-яё\d])\d+(?:[.,]\d+)?\s*(?:м[²2]|кв(?:адратн[а-яё]*|\.?)\s*м(?:етр[а-яё]*)?)(?![a-zа-яё\d])/i;
  const byName=!reference&&nameQuery(code);
  const combined=exact?.collections&&identities.named.has(phrase(raw));
  if((exact&&!combined)||(!reference&&!byName)||/^3\s*[dд]$/i.test(code)||area.test(code)){
   out.removeAttribute('aria-busy');
   return exact||null;
  }
  if(modelIndex){
   const found=modelIndex(code,byName);
   if(combined&&found){
    exact.items.splice(exact.collections,0,...found.items);
    exact.confirmResult=true;
    return exact;
   }
   // A generic noun may also be the entire caption of just one item.
   // Do not turn "Касса" into a direct jump to a cosmetics collection.
   const term=phrase(raw);
   if(found&&!reference&&!term.includes(' ')&&identities.descriptions.has(term)){
    const pages=lookup(raw);
    if(pages?.items.length&&!pages.partial&&!pages.confirmResult){
     return {items:[...pages.items,...found.items],notice:'',confirmResult:true};
    }
    found.confirmResult=true;
   }
   if(found)return found;
   const pages=lookup(raw);
   if(pages?.items.length&&pages.partial&&reference){
    pages.notice='Точного совпадения по артикулу нет. '+pages.notice;
    pages.confirmResult=true;
   }
   return pages;
  }
  if(modelFailure)return exact||null;
  if(!modelLoad){
   const controller=new AbortController();
   const timeout=setTimeout(()=>controller.abort(),6000);
   modelLoad=fetch('/shopsart-preview/shared/model-index.json',{signal:controller.signal})
    .then(res=>{if(!res.ok)throw Error('Missing product index');return res.json()})
    .then(data=>{modelIndex=modelLookup(data)})
    .catch(()=>{modelFailure=true})
    .finally(()=>{
     clearTimeout(timeout);
     modelLoad=null;
     const waiting=out.hasAttribute('aria-busy');
     out.removeAttribute('aria-busy');
     if(dialog.open&&waiting){
      // Always use the current text after a slow load. Never restore an old query.
      query();
      if(modelFailure)status.textContent='Не удалось загрузить модели. '+status.textContent;
      if(modelIndex)finishEnter();
     }
     submitted='';modelFailure=false;
    });
  }
  filters.replaceChildren();out.replaceChildren();more.hidden=true;
  out.setAttribute('aria-busy','true');
  status.textContent='Ищем модели…';
  return false;
 }
 // Hidden sample grids need to be reopened before navigating to the anchor.
 function revealModel(hash){
  if(!/^#sample-\d+$/.test(hash))return;
  const target=document.getElementById(hash.slice(1));
  if(!target?.closest('[hidden]'))return;
  one('.no-projects [data-reset]')?.click();
  target.querySelector('button')?.focus({preventScroll:true});
  target.scrollIntoView({block:'start',behavior:'instant'});
 }
 window.addEventListener('hashchange',()=>revealModel(location.hash));
 document.addEventListener('DOMContentLoaded',()=>revealModel(location.hash),{once:true});
 document.addEventListener('click',e=>{
  const a=e.target.closest('#results a.model-hit');
  if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
  if(a.href===location.href)requestAnimationFrame(()=>revealModel(a.hash));
 });
 one('#q').addEventListener('keydown',e=>{
  if(e.isComposing||e.key!=='Enter'||(!modelLoad&&!loading)||out.children.length)return;
  if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  e.preventDefault();submitted=field.value;
 });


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
   if(doc.model){
    a.classList.add('model-hit');
    a.append(element('small',doc.model));
   }else if(doc.label){
    a.classList.add('page-hit');
    a.append(element('small',(active?'':engine.groups[doc.group]+' · ')+doc.label));
   }else if(!active)a.append(element('small',engine.groups[doc.group]));
   a.append(one('#result-icon').content.firstElementChild.cloneNode(true));
   frag.append(a);
  }
  out.append(frag);more.hidden=shown>=view.length;
 }
 function render(){
  view=active?matches.filter(d=>d.group===active):matches;
  for(const b of filters.children)b.setAttribute('aria-pressed',String(b.value===active));
  status.textContent=notice+(view.every(d=>d.model)?'Найдено моделей — ':view.some(d=>d.model)?'Найдено результатов — ':'Найдено страниц — ')+view.length;
  out.replaceChildren();shown=0;append();
 }
 function query(){
  if(!lookup){load();return}
  const modelResult=models(field.value);
  if(modelResult===false)return;
  const result=modelResult||lookup(field.value);
  confirmResult=modelFailure||!!result?.confirmResult||!!result?.partial;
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
  renderSearch();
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
   loading=false;script.remove();out.removeAttribute('aria-busy');query();if(!modelLoad)finishEnter();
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
  if(e.key==='Enter'&&e.target===field){e.preventDefault();chooseFirst()}
 });
 // A result click changes the current entry only. Other history owners
 // (catalogue, drawings, mobile menu) keep their own fields and URLs.
 let returning=null;
 out.addEventListener('click',e=>{
  const a=e.target.closest('a');
  if(!a||e.defaultPrevented||e.button!==0||e.ctrlKey||e.altKey||e.shiftKey||e.metaKey||
     a.target||a.href===location.href||a.origin!==location.origin)return;
  const saSearch={
   page:location.href,term:field.value,active,shown,scroll:dialog.scrollTop,selected:a.href
  };
  try{history.replaceState({...history.state,saSearch},'')}catch{/* Navigation still works. */}
 },true);

 function restoreSearch(e){
  const state=history.state;
  const saved=state?.saSearch;
  if(!saved||saved.page!==location.href)return;
  const rest={...state};
  delete rest.saSearch;
  try{history.replaceState(rest,'')}catch{}
  // Direct reload opens a fresh page. Back can revive a cached document,
  // rebuild the page or simply traverse two anchors in the same document.
  if(e.type==='pageshow'&&!e.persisted&&performance.getEntriesByType('navigation')[0]?.type==='reload')return;
  if(typeof saved.term!=='string'||!saved.term||one('dialog[open]:not(#find)'))return;
  returning=saved;
  field.value=saved.term;
  if(!dialog.open){
   // Avoid bringing up the mobile keyboard when returning to the list.
   const auto=field.autofocus;
   field.autofocus=false;
   dialog.showModal();
   field.autofocus=auto;
  }
  query();
 }
 function renderSearch(){
  const saved=returning?.term===field.value?returning:null;
  returning=null;
  if(saved&&matches.some(item=>item.group===saved.active))active=saved.active;
  render();
  if(!saved||!dialog.open)return;
  const target=view.findIndex(item=>new URL(item.url,location.href).href===saved.selected);
  const limit=Math.min(view.length,Math.max(saved.shown,target+1));
  while(shown<limit)append();
  const link=out.children[target];
  link?.focus({preventScroll:true});
  dialog.scrollTop=saved.scroll;
  if(link){
   const box=link.getBoundingClientRect(),frame=dialog.getBoundingClientRect();
   if(box.top<frame.top||box.bottom>frame.bottom)link.scrollIntoView({block:'nearest',behavior:'instant'});
  }
 }
 dialog.addEventListener('close',()=>{returning=null;submitted=''});
 field.addEventListener('input',()=>{returning=null});
 window.addEventListener('pageshow',restoreSearch);
 window.addEventListener('popstate',restoreSearch);

 return query;
})();
function query(){searchDialog()}

// The reference comes from the current frame. The editable note never stores a
// generated name, SKU or link. Keep drafts on this page only, out of web storage.
const prepareQuote=(()=>{
 const dialog=one('#quote'),form=one('#request'),type=one('#kind'),brief=one('#brief');
 const drafts=new Map();
 let current;
 const clean=value=>(value||'').replace(/\s+/g,' ').trim();
 const text=node=>clean(node?.textContent);
 const make=(tag,label='')=>{
  const el=document.createElement(tag);el.textContent=label;return el;
 };
 const summary=make('div'),preview=make('details'),letter=make('pre');
 const header=make('div');
 header.id='quote-head';
 header.append(dialog.querySelector('.close'),dialog.querySelector('.eyebrow'),dialog.querySelector('h2'));
 dialog.prepend(header);
 summary.id='quote-object';
 summary.hidden=true;
 form.before(summary);
 const chooser=make('div'),picker=make('select'),pickerLabel=make('label','Исполнение');
 picker.id='quote-variant';
 pickerLabel.htmlFor=picker.id;
 chooser.hidden=true;
 chooser.append(pickerLabel,picker);
 form.prepend(chooser);
 preview.id='quote-preview';
 letter.tabIndex=0;
 const copyText=make('button','Скопировать текст'),feedback=make('span');
 copyText.id='quote-copy';
 copyText.type='button';
 feedback.id='quote-feedback';
 feedback.setAttribute('role','status');
 const cover=make('summary','Показать текст письма');
 preview.addEventListener('toggle',()=>{cover.textContent=preview.open?'Скрыть текст письма':'Показать текст письма'});
 preview.append(cover,copyText,feedback,letter);
 copyText.addEventListener('click',async()=>{
  const body=letter.textContent;
  const fresh=()=>dialog.open&&preview.open&&body===letter.textContent;
  try{
   await navigator.clipboard.writeText(body);
   if(fresh())feedback.textContent='Текст скопирован';
  }catch{
   if(!fresh())return;
   const selection=window.getSelection();
   const range=document.createRange();
   range.selectNodeContents(letter);
   selection.removeAllRanges();
   selection.addRange(range);
   feedback.textContent='Скопируйте выделенный текст вручную';
  }
 });
 form.after(preview);

 // Include labelled properties without copying the entire product description.
 // In older fitting collections the variant table is a sequence of paragraphs.
 function specifications(card){
  if(!card)return [];
  const lines=Array.from(card.querySelectorAll('.model-field,.model-price,.sample-specs>div'),text);
  let table=false;
  for(const p of card.querySelectorAll('.model-copy>p,:scope>p')){
   const line=text(p);
   if(/^Артикул.*\//i.test(line))table=true;
   if(table||/Артикул/i.test(line)){
    lines.push(line);
   }else if(/^(?:Размер|Габарит|Высота|Глубина|Ширина|Длина|Диаметр|Возможная глубина|Возможное количество)/i.test(line)){
    lines.push(line.split(/(?<=мм\.)\s+(?=[А-ЯЁ][а-яё])/)[0]);
   }else if(card.matches('.album-product')&&line.length<=180){
    lines.push(line);
   }
  }
  return [...new Set(lines.filter(Boolean))];
 }

 function optionsFor(card){
  if(!card)return [];
  const rows=[];
  for(const table of card.querySelectorAll('.model-table')){
   const keys=Array.from(table.tHead.rows[0].cells,text);
   for(const tr of table.tBodies[0].rows){
    if(tr.classList.contains('variant-note'))continue;
    const values=Array.from(tr.cells,text);
    const note=tr.nextElementSibling?.matches('.variant-note')?text(tr.nextElementSibling):'';
    const lighting=keys.length===2&&/освещение/i.test(keys[1])&&/^(есть|нет)$/.test(values[1]);
    const label=lighting ? values[0]+(values[1]==='есть'?' · с подсветкой':' · без подсветки')
      :values.map((v,i)=>keys[i].endsWith(', мм')&&/^\d+$/.test(v)?v+' мм':v).join(' · ');
    rows.push({keys,values,note,label,lighting,ref:tr.dataset.variant});
   }
  }
  return rows;
 }
 function detailsFor(item){
  const lines=[...item.details];
  if(!item.options.length)return lines;
  const option=item.options[picker.value];
  if(option){
   option.keys.forEach((key,i)=>lines.push(key+': '+option.values[i]));
   if(lines.some(s=>s.startsWith('Артикул в каталоге:'))&&lines.includes('Кронштейн: правый')){
    lines.push('Уточните артикул правого кронштейна.');
   }
   if(option.note)lines.push(option.note);
   return lines;
  }
  let header='';
  for(const row of item.options){
   if(row.lighting){lines.push(row.label);continue}
   const h=row.keys.join(' / ');
   if(h!==header){lines.push(h+':');header=h}
   lines.push(row.values.join('/')+(row.note?' '+row.note:''));
  }
  return lines;
 }

 function selection(trigger){
  const plan=trigger.dataset.plan||document.body.matches('.inner-offer');
  if(window.saPaintings&&!type.querySelector('[data-painting]')){
   const option=make('option','Картина для интерьера');
   option.dataset.painting='';
   type.append(option);
  }
  const kind=plan?1:window.saPaintings?type.querySelector('[data-painting]').index:
             document.body.matches('.inner-design,.inner-planning')?2:
             document.body.matches('.inner-home')?4:0;
  const page=text(one('main h1')).replace(/\.$/,'');
  const choice=trigger.closest('.model-card')?.querySelector('[data-model]');
  const frame=choice?photos.find(btn=>btn.dataset.select===choice.dataset.sheet):
              trigger.closest('#album')?frames[place]:
              trigger.closest('.leadtext')&&typeof photos!=='undefined'?photos[pos]:null;
  const n=frame?.dataset.select;
  const model=n!==undefined&&document.getElementById('model-'+n);
  const drawing=n!==undefined&&one('.document-list [data-sheet="'+n+'"]');
  const equipment=(frame?.closest('[data-equipment]')||
                   (n!==undefined&&one('[data-equipment][data-sheet="'+n+'"]')))?.parentElement;
  const sample=frame?.closest('.sample')||
               (frame?.dataset.quoteOrigin&&document.getElementById(frame.dataset.quoteOrigin));
  const card=model||drawing||equipment||sample||frame?.closest('[data-catalog-frame]');
  let name='',fragment='',details=[],painting;
  if(card){
   fragment='#'+card.id;
   name=drawing?text(drawing).replace(/^(?=\d)/,'Лист '):
        text(card.querySelector('h3,strong'))||card.dataset.sampleName||clean(frame.querySelector('img')?.alt);
   details=specifications(card);
   if(frame.dataset.quoteOrigin){
    painting=window.saPaintingSelection?.current();
    if(painting?.id===card.id&&painting.total>1){
     fragment='?angle='+painting.angle+fragment;
     details.push('Ракурс '+painting.angle+' из '+painting.total);
    }
    for(const field of many('#album .art-body dt')){
     if(/^(?:Артикул|Размер)/.test(text(field))){
      details.push(text(field)+': '+text(field.nextElementSibling));
     }
    }
   }
  }else if(n!==undefined){
   const shot=frame.dataset.shotIds?.trim().split(/\s+/)[0]||Number(n)+1;
   fragment='?shot='+shot;
   name='Фото '+(Number(n)+1);
   const caption=clean(frame.dataset.photoCaption)||text(frame.querySelector('strong'));
   if(caption&&caption!==page)details=[caption];
  }else if(plan&&one('#plan')){
   fragment='#plan';
   name='Расстановка оборудования в 3D';
  }
  const distinct=s=>s.replace(/\.$/,'').toLowerCase();
  const tab=document.title.replace(/ — Искусство интерьеров$/,'');
  const reference=tab.startsWith(page+' · ')||tab.startsWith(page+' (архив)')?tab:page;
  const title=name&&(reference!==page||!distinct(name).includes(distinct(page)))
      ?reference+' — '+name:name||reference;
  const url=new URL(location.pathname+fragment,location.origin);
  // A local preview address would point to the recipient's own computer.
  const local=false;
  return {
   key:url.href+(plan?'|plan':''), kind:equipment?0:kind, title,
   group:card?.id.split('-')[0],options:optionsFor(card),card:card||null,
   local,href:url.href, specific:!!name, image:painting?.image||frame?.querySelector('img'),
   details:details.filter(s=>distinct(s)!==distinct(name))
  };
 }

 function reference(item){
  const url=new URL(item.href);
  const option=item.options[picker.value];
  if(option?.ref)url.search='?variant='+encodeURIComponent(option.ref);
  return url;
 }
 // Follow a link inside this document without destroying typed notes. New
 // tabs still follow the ordinary URL and receive no private form fields.
 function follow(event){
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const url=new URL(event.currentTarget.href);
  if(url.origin!==location.origin||url.pathname!==location.pathname)return;
  const shot=url.searchParams.has('shot');
  const angle=url.searchParams.has('angle');
  const model=/^#model-\d+$/.test(url.hash);
  if(!angle&&!shot&&!model)return;
  const target=shot?one('.detail-main'):document.getElementById(url.hash.slice(1));
  if(!target)return;
  event.preventDefault();
  dialog.close();
  if(url.href!==location.href){
   const state={...history.state};
   delete state.shopsArtPanel;
   delete state.shopsArtGallery;
   try{history.pushState(state,'',url)}
   catch{location.assign(url);return}
  }
  if(angle&&window.saPaintingSelection?.restore())return;
  if(model||shot)galleryState.restore(true);
  if(model)window.saVariant?.restore();
  const control=model?target.querySelector('[data-model]'):target;
  control?.focus({preventScroll:true});
  target.scrollIntoView({block:shot?'center':'start',behavior:'instant'});
 }
 function showReference(item){
  summary.hidden=!item.specific;
  summary.replaceChildren();
  if(!item.specific)return;
  const link=make('a',item.title);
  link.id='quote-source';
  link.href=reference(item).href;
  link.addEventListener('click',follow);
  const copy=make('div');
  copy.append(link);
  if(item.image){
   const thumb=make('img');thumb.alt='';thumb.src=item.image.currentSrc||item.image.src;
   summary.append(thumb);
  }
  const details=detailsFor(item);
  if(details.length){
   const lines=make('div',details.join('\n'));
   if(details.join(' ').length>160){
    const fold=make('details');
    fold.append(make('summary','Характеристики'),lines);
    copy.append(fold);
   }else copy.append(lines);
  }
  summary.append(copy);
 }
 function update(){
  feedback.textContent='';
  const note=brief.value.trim();
  const url=reference(current);
  const parts=['Здравствуйте! Меня интересует '+type.value[0].toLowerCase()+type.value.slice(1)+'.','',
               current.title,current.local?url.pathname+url.search+url.hash:url.href,...detailsFor(current)];
  if(current.contact)parts.push('',current.contact);
  if(note)parts.push('',note);
  letter.textContent=parts.join('\n');
 }
 picker.addEventListener('change',()=>{
  window.saVariant?.select(current.card,current.options[picker.value]?.ref||'');
  showReference(current);
 });
 form.addEventListener('input',update);
 form.addEventListener('change',update);
 form.onsubmit=e=>{
  e.preventDefault();
  update();
  window.location.href='mailto:design@shopsart.ru?subject='+encodeURIComponent(type.value)
   +'&body='+encodeURIComponent(letter.textContent);
 };
 return trigger=>{
  const previous=current;
  if(current)drafts.set(current.key,{kind:type.selectedIndex,note:brief.value,variant:picker.value});
  current=selection(trigger);
  const contact=trigger.closest('.sa-contact');
  if(contact){
   current.key+=':contact';
   current.contact=[...contact.querySelectorAll('input,textarea')].flatMap(field=>{
    const value=field.value.trim();
    return value?[field.labels[0].firstChild.textContent.trim()+': '+value]:[];
   }).join('\n');
  }
  const saved=drafts.get(current.key);
  const similar=current.group&&current.group===previous?.group;
  type.selectedIndex=saved?.kind??(similar?type.selectedIndex:current.kind);
  brief.value=saved?.note??'';
  chooser.hidden=current.options.length<2;
  picker.replaceChildren(new Option('Все варианты',''));
  current.options.forEach((row,i)=>picker.add(new Option(row.label,String(i))));
  const selected=current.card?.dataset.selectedVariant;
  const index=current.options.findIndex(row=>row.ref===selected);
  picker.value=selected===undefined?(saved?.variant??''):index<0?'':String(index);
  preview.open=!!current.contact;
  showReference(current);
  update();
 };
})();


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
 let dressing=null, switching=0, fullQuality=false;
 const stream=url=>fullQuality?url:(window.saClip?.(url)||url);
 if(stream(original.video)!==original.video)video.src=stream(original.video);
 const stockLabels=[keys[3].textContent,keys[3].getAttribute('aria-label')];
 function bindFilm(clip){
  clip.addEventListener('error',()=>{if(clip===video)useStills()});
  clip.addEventListener('loadedmetadata',()=>{if(clip===video&&pending!==null)seek(pending)});
  clip.addEventListener('ended',()=>{if(clip===video&&clip.ended){pause();paint(last)}});
 }
 bindFilm(video);
 // Decode and seek off screen. Keep the existing frame until the replacement is ready.
 ui.setDressing=async (alternate,preserve=false)=>{
  const pass=alternate||original;
  const task=++switching;
  const running=playing, before=cursor;
  manual();pause();
  const id=generation;
  const target=!preserve&&!running&&cursor<207?last:cursor;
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
    next.src=stream(pass.video);
   });
   if(!loaded||generation!==id||before!==cursor){
    next.removeAttribute('src');next.load();
    if(task===switching)switching=0;
    if(running&&generation===id&&(seen||dialog.open)&&!document.hidden)start();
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
  switching=0;dressing=alternate;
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
 // Film, furniture outlines, close-up and dimension lines share one 3:2 space.
// Keep the media elements in place so seeking, the frame cache and focus survive.
(() => {
 const tools = document.createElement('div');
 tools.className = 'view-scale';
 tools.setAttribute('role','group');
 tools.setAttribute('aria-label','Масштаб модели');
 tools.innerHTML = '<button type="button" aria-label="Отдалить" data-step="-1">−</button>'
  + '<output aria-label="Масштаб" aria-live="off">100%</output>'
  + '<button type="button" aria-label="Приблизить" data-step="1">+</button>'
  + '<button type="button" class="view-fit" aria-label="Показать весь кадр">'
  + '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">'
  + '<path d="M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6"/></svg>Целиком</button>';
 scene.after(tools);
 const [out, plus, fit] = tools.querySelectorAll('button'), readout = tools.querySelector('output');
 const limit = (v, max) => Math.min(max, Math.max(-max, v));
 const bounded = v => Math.min(4, Math.max(1, v));
 const pointers = new Map();
 let x = 0, y = 0, scale = 1, imageW, imageH, width, height;
 let anchor, owned = false, moved = false, blockClick = false, customized = false;
 function render() {
  x = limit(x, Math.max(0, (imageW * scale - width) / 2));
  y = limit(y, Math.max(0, (imageH * scale - height) / 2));
  scene.style.setProperty('--view-x', x + 'px');
  scene.style.setProperty('--view-y', y + 'px');
  scene.style.setProperty('--view-scale', scale);
  scene.classList.toggle('view-pannable', scale > 1);
  const label = Math.round(scale * 100) + '%';
  if (readout.textContent !== label) readout.textContent = label;
  out.disabled = fit.disabled = scale === 1;
  plus.disabled = scale === 4;
 }
 function layout(reset) {
  if (!dialog.open) return;
  const rect = scene.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  if (!reset && width === rect.width && height === rect.height) return;
  width = rect.width;
  height = rect.height;
  const before = imageW;
  imageW = Math.min(width, height * 1.5);
  imageH = imageW / 1.5;
  scene.style.setProperty('--view-width', imageW + 'px');
  scene.style.setProperty('--view-height', imageH + 'px');
  if (reset) customized = false;
  if (!customized) {
   // Fill the phone's taller viewing area. "Целиком" always shows all four edges.
   scale = Math.min(1.55, Math.max(1, height / imageH, width / imageW));
   if (scale < 1.01) scale = 1;
   x = y = 0;
  } else {
   x *= imageW / before;
   y *= imageW / before;
  }
  render();
 }
 function zoom(value, originX=0, originY=0) {
  const next = bounded(value);
  x = originX - (originX - x) * next / scale;
  y = originY - (originY - y) * next / scale;
  scale = next;
  customized = true;
  render();
 }
 fit.onclick = () => zoom(1);
 for (const button of [out, plus]) button.onclick = () => zoom(scale + +button.dataset.step * .5);
 scene.addEventListener('wheel', e => {
  if (!dialog.open || e.ctrlKey || e.metaKey || !e.deltaY || e.target.closest('button')) return;
  e.preventDefault();
  const r = scene.getBoundingClientRect();
  const pixels = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
  zoom(scale * Math.exp(-limit(pixels, 180) * .002), e.clientX-r.left-width/2, e.clientY-r.top-height/2);
 }, {passive:false});

 // The first finger can still scrub an unzoomed movie. A second one transfers
 // control here without seeking or triggering the tap-to-play action.
 function sample() {
  const [a, b=a] = pointers.values();
  const rect = scene.getBoundingClientRect();
  return {x:(a.clientX+b.clientX-rect.left-rect.right)/2,
          y:(a.clientY+b.clientY-rect.top-rect.bottom)/2,
          distance:Math.max(1, Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))};
 }
 function startGesture() {
  anchor = {...sample(), scale, left:x, top:y};
 }
 scene.addEventListener('pointerdown', e => {
  if (!dialog.open || e.button !== 0 || e.target.closest('button,.x-options')) return;
  if (!pointers.size) {
   blockClick = moved = false;
   owned = scale > 1;
  }
  pointers.set(e.pointerId, e);
  if (pointers.size > 1) {
   moved = owned = true;
   if (dragging) release({pointerId:dragging.id, type:'pointercancel'});
  }
  startGesture();
  if (!owned) return;
  e.stopPropagation();
  e.target.setPointerCapture?.(e.pointerId);
 }, true);
 scene.addEventListener('pointermove', e => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, e);
  if (!owned) return;
  const point = sample();
  if (!moved && Math.hypot(point.x - anchor.x, point.y - anchor.y) < 5) return;
  moved = customized = true;
  scale = bounded(anchor.scale * point.distance / anchor.distance);
  x = point.x - (anchor.x - anchor.left) * scale / anchor.scale;
  y = point.y - (anchor.y - anchor.top) * scale / anchor.scale;
  render();
 }, true);
 function end(e) {
  if (!pointers.delete(e.pointerId) || !owned) return;
  if (pointers.size) startGesture();
  else {
   blockClick = moved;
   if (!moved && e.type === 'pointerup' && !fallback && !e.target.closest('.x-closeup,.x-map,button')) toggle();
   owned = false;
  }
 }
 for (const kind of ['pointerup','pointercancel','lostpointercapture']) scene.addEventListener(kind, end, true);
 scene.addEventListener('click', e => {
  if ((blockClick || moved && pointers.size) && e.detail && !e.target.closest('button')) {
   e.preventDefault();
   e.stopImmediatePropagation();
  }
 }, true);
 scene.addEventListener('focusin', e => {
  if (!dialog.open || !e.target.matches('.x-map path:focus-visible')) return;
  const r = e.target.getBoundingClientRect(), box = scene.getBoundingClientRect();
  if (r.left < box.left || r.right > box.right || r.top < box.top || r.bottom > box.bottom) {
   x += (box.left + box.right - r.left - r.right) / 2;
   y += (box.top + box.bottom - r.top - r.bottom) / 2;
   render();
  }
 });
 const resize = new ResizeObserver(() => layout(false));
 new MutationObserver(() => {
  pointers.clear();
  owned = moved = blockClick = false;
  if (dialog.open) {
   layout(true);
   resize.observe(scene);
  } else {
   resize.disconnect();
   scene.classList.remove('view-pannable');
  }
 }).observe(dialog, {attributes:true, attributeFilter:['open']});
 let detail = false;
 new MutationObserver(() => {
  const next = ui.classList.contains('x-active');
  if (next !== detail) {
   detail = next;
   layout(true);
  }
 }).observe(ui, {attributes:true, attributeFilter:['class']});
})();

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
  // Keep the decoded frame and its playhead while the original is being fetched.
  if(!fallback&&!switching&&video.getAttribute('src')!==(dressing||original).video){
   fullQuality=true;
   ui.setDressing(dressing,true).then(ok=>{if(!ok&&!switching)fullQuality=false});
  }
 });
 dialog.addEventListener('close',()=>{
  moveTo(host);host.style.minHeight='';
  expand.setAttribute('aria-label','Увеличить модель');
  expand.focus({preventScroll:true});visibility();
 });
 function drawing(){
  return !dialog.open&&(scene.matches('.ink-queued,.ink-plotting')||
   document.documentElement.matches('.draft-pending,.draft-active:not(.ink-story)'));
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
 document.addEventListener('draft:sections',visibility);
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
const frontAlbums={"shops":[{"src":"/shopsart-preview/shared/front/52f9adc3e5803373.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-detskix-magazinax/","title":"Детские магазины","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых детских магазинах","key":0,"action":"Открыть раздел","fidelity":"photo"},{"src":"/shopsart-preview/shared/front/b0108edf27f8bf88.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-magazinax-odezhdy/","title":"Магазины одежды","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах одежды","key":6,"action":"Открыть раздел","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/311b1367c70ec37a.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-magazinax-obuvi/","title":"Магазины обуви","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах обуви","key":1,"action":"Открыть раздел","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/8eb1b9cac6b03a15.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-yuvelirnyx-magazinax/","title":"Ювелирные магазины","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых ювелирных магазинах","key":2,"action":"Открыть раздел","fidelity":"photo"},{"src":"/shopsart-preview/shared/front/096bf48024e9704e.webp","path":"/shopsart-preview/fotografii-torgovyx-stellazhej-v-otkrytyx-magazinax/","title":"Стеллажи","label":"Наши работы","alt":"Фотографии торговых стеллажей в открытых магазинах","key":7,"action":"Открыть раздел","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/af7d1067a42ef86b.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-magazinax-kosmetiki/","title":"Магазины косметики","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах косметики","key":8,"action":"Открыть раздел","fidelity":"photo"},{"src":"/shopsart-preview/shared/front/ad69526c8f646796.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-magazinax-sumok/","title":"Магазины сумок","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах сумок","key":9,"action":"Открыть раздел","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/6c94d24306554c68.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-magazinax-podarkov/","title":"Магазины подарков","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах подарков","key":10,"action":"Открыть раздел","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/2e008b8771c9b76f.webp","path":"/shopsart-preview/fotografii-otkrytyx-magazinov-bizhuterii/","title":"Магазины бижутерии","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах бижутерии","key":11,"action":"Открыть раздел","fidelity":"photo"},{"src":"/shopsart-preview/shared/front/499e15a81ed7d7bb.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-magazinax-oruzhiya-i-rybalki/","title":"Магазины оружия","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах оружия и рыбалки","key":12,"action":"Открыть раздел","fidelity":"photo"},{"src":"/shopsart-preview/shared/front/a794292f458b3249.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-magazinax-posudy/","title":"Магазины посуды и постельного белья","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах посуды и постельного белья","key":13,"action":"Открыть раздел","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/22c858c305689e09.webp","path":"/shopsart-preview/fotografii-mebeli-dlya-kafe-barov-i-restoranov/","title":"Мебель для кафе, баров и ресторанов","label":"Наши работы","alt":"Мебель для кафе баров и ресторанов: стойка и посадочная зона","key":14,"action":"Открыть раздел","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/cb0e511617ea2d8d.webp","path":"/shopsart-preview/fotografii-otkrytyx-magazinov-cvetov/","title":"Магазины цветов","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах цветов","key":15,"action":"Открыть раздел","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/37f1d67cf588b60f.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-magazinax-knig/","title":"Магазины книг","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых магазинах книг","key":16,"action":"Открыть раздел","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/5da97e520084adf5.webp","path":"/shopsart-preview/fotografii-mebeli-dlya-avtotovarov/","title":"Мебель для автотоваров","label":"Наши работы","alt":"Фотографии мебели для автотоваров","key":17,"action":"Открыть раздел","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/2224a9962dec9fac.webp","path":"/shopsart-preview/fotografii-torgovogo-oborudovaniya-v-otkrytyx-raznyx-magazinax/","title":"Другие магазины","label":"Наши работы","alt":"Фотографии торгового оборудования в открытых разных магазинах","key":18,"action":"Открыть раздел","fidelity":"fine"}],"news":[{"src":"/shopsart-photos/media/archive/28de57da2e5be14342.webp","path":"/shopsart-preview/dizajn-magazina-oliver-weber-na-devyati-vizualizaciyax/","title":"Дизайн магазина OLIVER WEBER на девяти визуализациях","alt":"Светлый прилавок и синяя стена с вывеской — дизайн интерьера ювелирного магазина OLIVER WEBER, коллекция СОВРЕМЕННЫЙ СТИЛЬ","label":"Новости · 23 Дек","key":52,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-photos/media/archive/9a84390c2d749d3819.webp","path":"/shopsart-preview/dizajn-interera-yuvelirnogo-salona-prestizh-novye-vizualizacii/","title":"Дизайн интерьера ювелирного салона ПРЕСТИЖ на новых визуализациях","alt":"Длинный бордовый прилавок и пристенные шкафы — дизайн интерьера ювелирного салона ПРЕСТИЖ, коллекция СОВРЕМЕННЫЙ СТИЛЬ","label":"Новости · 22 Дек","key":53,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-photos/media/archive/fe9e653b251fed7931.webp","path":"/shopsart-preview/novye-fotografii-torgovogo-oborudovaniya-yuvelirnogo-magazina-prestige/","title":"Торговое оборудование магазина PRESTIGE на новых фотографиях","alt":"Фотографии торгового оборудования ювелирного магазина PRESTIGE — вид от входа на островную витрину","label":"Новости · 18 Дек","key":54,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-photos/media/archive/4c3ce59a0b0e9f96bd.webp","path":"/shopsart-preview/novye-fotografii-torgovogo-oborudovaniya-yuvelirnogo-magazina-benardi/","title":"Торговое оборудование магазина Benardi в новой фотогалерее","alt":"Фотографии торгового оборудования ювелирного магазина Benardi — ювелирный прилавок и витрины под вывеской benardi","label":"Новости · 17 Дек","key":55,"action":"Читать","fidelity":"photo"},{"src":"/shopsart-photos/media/archive/f580690d70c29bd0db.webp","path":"/shopsart-preview/novye-fotografii-torgovogo-oborudovaniya-yuvelirnogo-butika-gimart/","title":"Торговое оборудование бутика ГИМАРТ в новой фотогалерее","alt":"Фотографии торгового оборудования ювелирного бутика ГИМАРТ — общий вид бутика и центральный проход","label":"Новости · 16 Дек","key":56,"action":"Читать","fidelity":"photo"},{"src":"/shopsart-photos/media/archive/e819026d386eef4e02.webp","path":"/shopsart-preview/novye-fotografii-torgovogo-oborudovaniya-yuvelirnogo-salona-zolotoj-imidzh/","title":"Торговое оборудование ювелирного салона Золотой имидж в новой фотогалерее","alt":"Зал с прилавком, люстрой и витринами под вывеской в ювелирном салоне Золотой имидж","label":"Новости · 15 Дек","key":57,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-photos/media/archive/17ea27c10867a44dbb.webp","path":"/shopsart-preview/novye-fotografii-yuvelirnogo-magazina-kofe-s-molokom/","title":"Новые фотографии ювелирного магазина Кофе с молоком","alt":"Общий вид ювелирного зала в ювелирном магазине коллекции Кофе с молоком","label":"Новости · 14 Дек","key":58,"action":"Читать","fidelity":"photo"},{"src":"/shopsart-preview/shared/front/99a9d9333a00c114.webp","path":"/shopsart-preview/novye-fotografii-kremlevskoe-zoloto-zolotistye-vitriny/","title":"Фотографии КРЕМЛЁВСКОЕ ЗОЛОТО с золотистыми витринами","alt":"Орнаментальный золотистый прилавок в ювелирном магазине Кремлёвское золото","label":"Новости · 13 Дек","key":3,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/b97432d22bf53373.webp","path":"/shopsart-preview/novye-fotografii-kremlevskoe-zoloto-bordovye-vitriny/","title":"Фотографии КРЕМЛЁВСКОЕ ЗОЛОТО с бордовыми витринами","alt":"Фронтальный вид бордового прилавка в ювелирном магазине Кремлёвское золото","label":"Новости · 12 Дек","key":19,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/10a4dbc942a7c12a.webp","path":"/shopsart-preview/novyj-dizajn-yuvelirnogo-magazina-kremlevskoe-zoloto/","title":"Новый дизайн ювелирного магазина Кремлёвское золото","alt":"Центральный орнаментальный прилавок в дизайне интерьера ювелирного магазина Кремлёвское золото","label":"Новости · 11 Дек","key":20,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/d8df1cc4e9569f7c.webp","path":"/shopsart-preview/obnovlena-kollekciya-kremlevskoe-zoloto-dlya-yuvelirnyh-magazinov/","title":"КРЕМЛЁВСКОЕ ЗОЛОТО — обновлённая коллекция для ювелирных магазинов","alt":"Интерьер ювелирного магазина Кремлёвское золото с белыми и бордовыми витринами и орнаментальным прилавком","label":"Новости · 10 Дек","key":21,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/c4b370a49e963e09.webp","path":"/shopsart-preview/novyj-dizajn-yuvelirnogo-magazina-zelenye-steny-korichnevaya-klassika/","title":"Новый дизайн ювелирного магазина с зелёными стенами","alt":"Общий вид с прилавком и зоной кресел в дизайне интерьера ювелирного магазина на основе коллекции КОРИЧНЕВАЯ КЛАССИКА","label":"Новости · 09 Дек","key":22,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/1af6a1f230fddcfd.webp","path":"/shopsart-preview/novyj-dizajn-yuvelirnogo-magazina-jewelry-korichnevaya-klassika/","title":"Новый дизайн ювелирного магазина JEWELRY на основе КОРИЧНЕВОЙ КЛАССИКИ","alt":"Прямой прилавок и ступенчатая группа витрин в дизайне интерьера ювелирного магазина JEWELRY на основе коллекции КОРИЧНЕВАЯ КЛАССИКА","label":"Новости · 08 Дек","key":23,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/966de41c8809a628.webp","path":"/shopsart-preview/obnovlen-dizajn-yuvelirnogo-magazina-belaya-klassika/","title":"Обновлён дизайн интерьера ювелирного магазина — БЕЛАЯ КЛАССИКА","alt":"Дизайн интерьера ювелирного магазина БЕЛАЯ КЛАССИКА: белые витрины, центральные прилавки, овальная люстра, касса и стол с двумя креслами","label":"Новости · 07 Дек","key":24,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/c813b1a59ac34541.webp","path":"/shopsart-preview/dizajn-antikvarnogo-magazina-korichnevaya-klassika/","title":"Дизайн антикварного магазина на основе КОРИЧНЕВОЙ КЛАССИКИ","alt":"Пристенные шкафы по обеим сторонам зала, стол с вазой и люстра в интерьере антикварного магазина","label":"Новости · 06 Дек","key":25,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/2bd298dfb9a50c25.webp","path":"/shopsart-preview/dizajn-magazina-podarkov-dlya-doma-korichnevaya-klassika/","title":"Дизайн магазина подарков для дома на основе КОРИЧНЕВОЙ КЛАССИКИ","alt":"Два ряда коричневых торговых шкафов, зелёный кассовый прилавок и стол с чайной посудой в интерьере магазина подарков для дома","label":"Новости · 05 Дек","key":26,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/c6cf89e7d39d4c35.webp","path":"/shopsart-preview/novyj-dizajn-magazina-podarkov-mars-aerodar/","title":"Новый дизайн магазина подарков Mars на основе коллекции АЭРОДАР","alt":"Красные островные стеллажи, пристенные полки и фигурный световой контур под потолком в интерьере Mars","label":"Новости · 04 Дек","key":27,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/03dee01e28037970.webp","path":"/shopsart-preview/novyj-dizajn-magazina-podarkov-youpiter-aerodar/","title":"Новый дизайн магазина подарков YOUPITER на основе коллекции АЭРОДАР","alt":"Красный островной стол с украшениями, касса с геометрическим рисунком и платки на панели в интерьере YOUPITER","label":"Новости · 03 Дек","key":28,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/696a6c1962689544.webp","path":"/shopsart-preview/torgovoe-oborudovanie-aerodar-dlya-aeroportov-i-vokzalov/","title":"Торговое оборудование АЭРОДАР для аэропортов и вокзалов","alt":"Прямой вид торгового зала с оборудованием АЭРОДАР, пристенными секциями, экспозиционным столом и красной кассовой зоной","label":"Новости · 02 Дек","key":29,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/eddc2b238c482b12.webp","path":"/shopsart-preview/novyj-dizajn-magazina-podarkov-podarki-dlya-vas-belyj-stil/","title":"Новый дизайн магазина подарков Подарки для вас — БЕЛЫЙ СТИЛЬ","alt":"Овальный стол с подарками, белые подсвеченные стеллажи БЕЛЫЙ СТИЛЬ и остеклённый вход магазина Подарки для вас","label":"Новости · 02 Дек","key":30,"action":"Читать","fidelity":"photo"},{"src":"/shopsart-preview/shared/front/8684fd9d80a8d35d.webp","path":"/shopsart-preview/novyj-dizajn-interera-magazina-podarkov-fixzone-dar/","title":"Новый дизайн магазина подарков FIXZONE на основе коллекции ДАР","alt":"Три островных стеллажа ДАР с кофемашинами, чайниками и блендерами в интерьере магазина FIXZONE","label":"Новости · 01 Дек","key":31,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/0389beab4e49cafe.webp","path":"/shopsart-preview/novye-vizualizacii-magazina-podarkov-podarki-zdes-dar/","title":"Подарки здесь — визуализации интерьера: подарки по поводам","alt":"Новогодняя выкладка на островном стеллаже и пристенных полках, магазин Подарки здесь, коллекция ДАР","label":"Новости · 01 Дек","key":32,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/d345a1cfeefeb288.webp","path":"/shopsart-preview/novye-vizualizacii-magazina-podarkov-kupi-slona-dar/","title":"Купи слона — новый дизайн интерьера магазина подарков","alt":"Общий вид прохода, островных стеллажей и стены с домашним декором, магазин Купи слона, коллекция ДАР","label":"Новости · 30 Ноя","key":33,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/da5497476a39fdea.webp","path":"/shopsart-preview/novaya-kollekciya-torgovogo-oborudovaniya-dar/","title":"ДАР — новая коллекция торгового оборудования для подарков и сувениров","alt":"Торговое оборудование ДАР в магазине подарков и сувениров с островными и пристенными стеллажами","label":"Новости · 30 Ноя","key":34,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/d64fd95acde71c8b.webp","path":"/shopsart-preview/novaya-stojka-dlya-prodazhi-suvenirnoj-produkcii-v-aeroportu/","title":"Новая стойка для продажи сувенирной продукции в зале аэропорта","alt":"Стойка для продажи сувенирной продукции в зале аэропорта с прозрачными полками","label":"Новости · 29 Ноя","key":35,"action":"Читать","fidelity":"fine"}],"articles":[{"src":"/shopsart-photos/media/archive/a4f4a222bb94be8fd7.jpg","path":"/shopsart-preview/torgovaya-mebel-dlya-knig-raznyx-formatov/","title":"От тонкого комикса до большого альбома: как спроектировать торговую мебель для разных книг","alt":"Дизайн интерьера 1 книжного магазина комиксов торговое оборудование КНИГОЛЮБ Дизайн 01","label":"Статьи · 21 Дек","key":59,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-photos/media/archive/f7467e3f8f0058ba03.webp","path":"/shopsart-preview/magaziny-v-aeroportah-i-torgovye-ostrova/","title":"Магазины в аэропортах и торговые острова: дизайн и оборудование","alt":"Ряд островных стоек для сувениров с полосатыми навесами вдоль остекления аэропорта","label":"Статьи · 14 Дек","key":60,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/6a842b5de54ec968.webp","path":"/shopsart-preview/torgovye-ostrova-dlya-aeroportov-tc-i-vokzalov/","title":"Торговые острова для аэропортов, ТЦ и вокзалов","alt":"Островные стойки для сувениров с зелёным корпусом и полосатым навесом","label":"Статьи · 07 Дек","key":4,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/c61a6c33fb5dd959.webp","path":"/shopsart-preview/perforirovannye-paneli-mdf-oazis-dlya-magazinov/","title":"Перфорированные панели для магазинов: цвет и выкладка ОАЗИС","alt":"Полки с кружками, бутылками и блокнотами, коллекция ОАЗИС","label":"Статьи · 30 Ноя","key":36,"action":"Читать","fidelity":"photo"},{"src":"/shopsart-preview/shared/front/c0b1edfcdc4e9538.jpg","path":"/shopsart-preview/knigi-kosmetika-kofe-ustrojstvo-torgovogo-ostrova/","title":"Книги, косметика или кофе: как товар определяет устройство торгового острова","alt":"Торговое оборудование острова книг КиТ ТРЦ МЕГА Химки Фото 01","label":"Статьи · 23 Ноя","key":37,"action":"Читать","fidelity":"photo"},{"src":"/shopsart-preview/shared/front/ec96cbddd53df3d9.jpg","path":"/shopsart-preview/uxod-i-obsluzhivanie-torgovoj-mebeli/","title":"Уход и обслуживание торговой мебели: как сохранить внешний вид и удобство работы","alt":"Торговое оборудование 2 магазина сувениров Москвариум ВДНХ ЦВЕТНЫЕ МЕТАЛЛИЧЕСКИЕ СТЕЛЛАЖИ Фото 01","label":"Статьи · 16 Ноя","key":38,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/25e47b7f58656be2.webp","path":"/shopsart-preview/magazin-posudy-i-postelnogo-belya-vykladka-xranenie/","title":"Как оборудовать магазин посуды и постельного белья: выкладка, демонстрация и хранение","alt":"Вход в магазин посуды Сезоны с витринами и островными столами","label":"Статьи · 09 Ноя","key":39,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/e62fd6b18c83cc8b.webp","path":"/shopsart-preview/odna-kartina-ili-seriya-v-bare-i-restorane/","title":"Одна картина или серия: как оформить стену в баре и ресторане","alt":"Картина Кардинал — ценитель вина","label":"Статьи · 02 Ноя","key":40,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/c72b2820a034db06.webp","path":"/shopsart-preview/texnicheskoe-zadanie-na-torgovoe-oborudovanie/","title":"Техническое задание на торговое оборудование: что подготовить до заказа мебели","alt":"Комплект демонстрационных столов коллекция торгового оборудования БОГЕМИЯ","label":"Статьи · 26 Окт","key":41,"action":"Читать","fidelity":"soft"},{"src":"/shopsart-preview/shared/front/e0bf1be5963028e1.webp","path":"/shopsart-preview/rabochee-mesto-florista-stol-xranenie-upakovka/","title":"Рабочее место флориста: как спроектировать стол, хранение и зону упаковки","alt":"Рабочий стол флориста коллекция торгового оборудования БУКЕТ","label":"Статьи · 19 Окт","key":5,"action":"Читать","fidelity":"soft"},{"src":"/shopsart-preview/shared/front/afe5f3f950ad9b5f.webp","path":"/shopsart-preview/muzeynaya-mebel-dlya-smennyx-ekspozicij/","title":"Музейная мебель для сменных экспозиций: что предусмотреть в конструкции","alt":"Мебель для ГЕОЛОГИЧЕСКОГО музея Дизайн 01","label":"Статьи · 14 Окт","key":42,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/6946114c9fd54d36.jpg","path":"/shopsart-preview/top-10-konstrukcij-ispolzuemyx-v-osnashhenii-magazinov/","title":"Топ-10 конструкций используемых в оснащении магазинов","alt":"Торговое оборудование 2 магазина сувениров Москвариум ВДНХ ЦВЕТНЫЕ МЕТАЛЛИЧЕСКИЕ СТЕЛЛАЖИ Фото 21","label":"Статьи · 03 Мар","key":43,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/d57d0237a52615ea.jpg","path":"/shopsart-preview/torgovoe-oborudovanie-dlya-detskix-butikov-roskoshno-i-eksklyuzivno/","title":"Оборудование для детских бутиков: роскошно и эксклюзивно","alt":"Оборудование для детских бутиков: роскошно и эксклюзивно","label":"Статьи · 09 Ноя","key":44,"action":"Читать","fidelity":"photo"},{"src":"/shopsart-preview/shared/front/cd123d62e7f35305.jpg","path":"/shopsart-preview/resepshn-na-zakaz/","title":"Ресепшн на заказ","alt":"Ресепшны из массива Президент","label":"Статьи · 27 Фев","key":45,"action":"Читать","fidelity":"photo"},{"src":"/shopsart-preview/shared/front/fcc755fe488a102b.jpg","path":"/shopsart-preview/vstraivaemaya-korpusnaya-mebel-dlya-doma-i-kvartiry/","title":"Встраиваемая корпусная мебель для дома и квартиры","alt":"Дизайн интерьера для гардеробных 1 мебель КЛАССИЧЕСКИЙ СТИЛЬ Дизайн 3","label":"Статьи · 15 Дек","key":46,"action":"Читать","fidelity":"photo"},{"src":"/shopsart-preview/shared/front/fbb5ca615be5dd72.jpg","path":"/shopsart-preview/mebel-dlya-ofisov-ot-rabochego-mesta-do-predstavitelstva/","title":"Мебель для офисов: от рабочего места до представительства","alt":"Мебель для офисов: от рабочего места до представительства","label":"Статьи · 30 Мар","key":47,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/672575c56cf3842e.jpg","path":"/shopsart-preview/mebel-dlya-ofisa-kriterii-vybora/","title":"Мебель для офиса: критерии выбора","alt":"Мебель для офиса: критерии выбора","label":"Статьи · 09 Фев","key":48,"action":"Читать","fidelity":"photo"},{"src":"/shopsart-preview/shared/front/519a61d72e7d5f8b.jpg","path":"/shopsart-preview/obzor-populyarnyx-stilej-dlya-interera-kafe/","title":"Обзор популярных стилей для интерьера кафе","alt":"dizajn-interera-dlya-kafe-barov-restoranov-0025.jpg","label":"Статьи · 31 Янв","key":49,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/e61471c804435847.jpg","path":"/shopsart-preview/obzor-populyarnyx-stilej-dlya-interera-parikmaxerskix-salonov/","title":"Обзор популярных стилей для интерьера парикмахерских салонов","alt":"dizajn-interera-dlya-salonov-krasoty-0015.jpg","label":"Статьи · 31 Янв","key":50,"action":"Читать","fidelity":"fine"},{"src":"/shopsart-preview/shared/front/5361700013cb2c71.jpg","path":"/shopsart-preview/kak-uvelichit-prodazhi-za-schet-pravilnoj-rasstanovki-torgovogo-oborudovaniya/","title":"Как увеличить продажи за счет правильной расстановки торгового оборудования","alt":"План расстановки оборудования детского магазина","label":"Статьи · 07 Окт","key":51,"action":"Читать","fidelity":"line"}]};
const works=many('.workitem');let viewing=null,angle=0,movePhoto=null,drag=null;
function rotateView(dir){
 if(!viewing)return;
 angle=(angle+dir+viewing.length)%viewing.length;
 const frame=viewing[angle],link=one('#fullproject');
 const storeTitle=viewing===frontAlbums.shops && works.find(el=>
    el.dataset.album==='shops' && Number(el.dataset.frameIndex)===angle)?.querySelector('.rf-label');
 caption.textContent=storeTitle?.textContent||frame.title;
 link.href=frame.path;
 link.firstChild.nodeValue=frame.action+' ';
 fullPic.dataset.fidelity=frame.fidelity;fullPic.src=frame.src;fullPic.alt=frame.alt;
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
 if(card.dataset.album==='shops')return;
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
const projectLinework={"scenes":{"plan":{"w":1440,"h":960,"structure":[[166.08,52.78,178.14,40.73],[1262.27,53.23,1274.33,41.18],[117.13,877.3,129.19,865.24],[117.51,94.26,129.58,82.21],[1310.69,427.52,1322.75,415.47],[1310.8,94.75,1322.86,82.7],[165.66,915.69,177.73,903.64],[619.85,915.88,631.91,903.82],[807.79,915.95,819.85,903.9],[1261.98,916.14,1274.04,904.08],[171.71,871.29,172.09,88.25,1268.28,88.7,1268.17,421.47],[171.71,871.29,185.81,871.3,186.18,102.35,1254.19,102.79,1254.08,421.47,1268.17,421.47],[392.89,98.68,392.86,98.44,392.77,98.21,392.62,98.02,392.42,97.87,392.2,97.77,391.95,97.74,210.61,97.67,210.37,97.7,210.14,97.79,209.95,97.94,209.8,98.14,209.7,98.36,209.67,98.6,209.64,160.93,209.67,161.17,209.77,161.4,209.92,161.59,210.11,161.74,210.34,161.84,210.58,161.87,391.92,161.94,392.17,161.91,392.39,161.82,392.59,161.67,392.74,161.47,392.83,161.25,392.86,161.0,392.89,98.68],[214.35,129.77,388.18,129.84],[215.91,151.38,215.93,108.16],[386.6,151.45,386.62,108.23],[588.64,98.76,588.61,98.52,588.51,98.29,588.37,98.1,588.17,97.95,587.94,97.85,587.7,97.82,406.36,97.75,406.12,97.78,405.89,97.87,405.69,98.02,405.55,98.22,405.45,98.44,405.42,98.69,405.39,161.01,405.42,161.25,405.52,161.48,405.67,161.67,405.86,161.82,406.09,161.92,406.33,161.95,587.67,162.02,587.92,161.99,588.14,161.9,588.34,161.75,588.49,161.55,588.58,161.33,588.61,161.08,588.64,98.76],[410.1,129.85,583.93,129.92],[411.66,151.46,411.68,108.24],[582.35,151.53,582.37,108.31],[1034.95,98.94,1034.92,98.7,1034.82,98.47,1034.67,98.28,1034.48,98.13,1034.25,98.04,1034.01,98.0,852.67,97.93,852.42,97.96,852.2,98.05,852.0,98.2,851.85,98.4,851.76,98.62,851.73,98.87,851.7,161.19,851.73,161.43,851.83,161.66,851.98,161.86,852.17,162.01,852.4,162.1,852.64,162.13,1033.99,162.21,1034.23,162.17,1034.45,162.08,1034.65,161.93,1034.8,161.74,1034.89,161.51,1034.93,161.27,1034.95,98.94],[856.41,130.03,1030.24,130.1],[857.97,151.64,857.99,108.42],[1028.66,151.71,1028.68,108.49],[532.14,379.05,532.0,377.99,531.6,377.01,530.95,376.17,530.11,375.52,529.13,375.11,528.07,374.97,348.29,374.9,347.24,375.04,346.25,375.44,345.41,376.09,344.76,376.93,344.36,377.91,344.22,378.97,344.2,424.07,344.33,425.12,344.74,426.11,345.39,426.95,346.23,427.6,347.21,428.0,348.27,428.14,528.05,428.22,529.1,428.08,530.09,427.67,530.93,427.03,531.58,426.18,531.98,425.2,532.12,424.15,532.14,379.05],[351.25,401.52,525.09,401.59],[352.81,423.13,352.83,379.91],[523.51,423.2,523.53,379.98],[1095.92,379.28,1095.78,378.22,1095.38,377.24,1094.73,376.4,1093.89,375.75,1092.9,375.34,1091.85,375.2,912.07,375.13,911.01,375.27,910.03,375.67,909.19,376.32,908.54,377.16,908.13,378.15,907.99,379.2,907.98,424.3,908.12,425.36,908.52,426.34,909.17,427.18,910.01,427.83,910.99,428.24,912.05,428.37,1091.83,428.45,1092.89,428.31,1093.87,427.9,1094.71,427.26,1095.36,426.41,1095.77,425.43,1095.9,424.38,1095.92,379.28],[915.03,401.75,1088.87,401.82],[916.59,423.37,916.61,380.14],[1087.29,423.44,1087.31,380.21],[532.03,633.53,531.89,632.48,531.49,631.5,530.84,630.65,530.0,630.01,529.02,629.6,527.96,629.46,348.17,629.39,347.12,629.53,346.14,629.93,345.29,630.58,344.65,631.42,344.24,632.4,344.1,633.46,344.08,678.56,344.22,679.62,344.62,680.6,345.27,681.44,346.11,682.09,347.09,682.5,348.15,682.64,527.94,682.71,528.99,682.57,529.97,682.16,530.82,681.52,531.47,680.67,531.87,679.69,532.01,678.64,532.03,633.53],[351.14,656.01,524.97,656.08],[352.69,677.63,352.71,634.4],[523.4,677.7,523.42,634.47],[1095.83,633.76,1095.69,632.71,1095.29,631.73,1094.64,630.89,1093.8,630.24,1092.81,629.83,1091.76,629.69,911.97,629.62,910.92,629.76,909.93,630.16,909.09,630.81,908.44,631.65,908.04,632.63,907.9,633.69,907.88,678.79,908.02,679.85,908.42,680.83,909.07,681.67,909.91,682.32,910.9,682.73,911.95,682.87,1091.74,682.94,1092.79,682.8,1093.78,682.4,1094.62,681.75,1095.27,680.91,1095.67,679.92,1095.81,678.87,1095.83,633.76],[914.94,656.24,1088.77,656.31],[916.49,677.86,916.51,634.63],[1087.2,677.93,1087.22,634.7],[1041.68,101.92,1037.61,101.92,1037.55,266.34,1041.62,266.35,1041.68,101.92],[1151.3,101.97,1147.23,101.96,1147.17,266.39,1151.24,266.39,1151.3,101.97],[1257.79,102.01,1253.72,102.01,1253.66,266.43,1257.73,266.43,1257.79,102.01],[843.51,98.08,843.45,97.64,843.28,97.22,843.0,96.86,842.65,96.59,842.23,96.42,841.78,96.36,598.59,96.26,598.14,96.32,597.72,96.49,597.37,96.76,597.09,97.12,596.92,97.53,596.86,97.98,596.85,125.85,596.91,126.3,597.08,126.72,597.35,127.07,597.71,127.35,598.13,127.52,598.57,127.58,841.77,127.68,842.22,127.62,842.63,127.45,842.99,127.17,843.26,126.82,843.44,126.4,843.49,125.95,843.51,98.08],[842.27,253.74,841.23,245.83,838.18,238.47,833.33,232.14,827.01,227.28,819.65,224.23,811.74,223.19,628.52,223.11,620.62,224.15,613.25,227.2,606.92,232.05,602.07,238.37,599.01,245.73,597.97,253.64,597.97,259.9,599.0,267.8,602.05,275.17,606.9,281.5,613.23,286.35,620.59,289.41,628.49,290.45,811.72,290.52,819.62,289.49,826.99,286.44,833.31,281.59,838.17,275.27,841.22,267.9,842.27,260.0,842.27,253.74],[232.3,264.92,232.26,264.59,232.13,264.29,231.93,264.03,231.67,263.83,231.37,263.71,231.05,263.66,185.0,263.65,184.68,263.69,184.38,263.81,184.12,264.01,183.92,264.27,183.79,264.57,183.75,264.9,183.67,436.22,183.71,436.54,183.84,436.85,184.04,437.11,184.29,437.31,184.6,437.43,184.92,437.47,230.96,437.49,231.29,437.45,231.59,437.32,231.85,437.13,232.05,436.87,232.17,436.56,232.22,436.24,232.3,264.92],[232.21,445.01,232.17,444.69,232.05,444.38,231.85,444.12,231.59,443.92,231.28,443.8,230.96,443.76,184.92,443.74,184.59,443.78,184.29,443.91,184.03,444.1,183.83,444.36,183.71,444.67,183.66,444.99,183.58,616.32,183.62,616.64,183.75,616.95,183.95,617.21,184.21,617.41,184.51,617.53,184.83,617.57,230.88,617.59,231.2,617.55,231.5,617.43,231.76,617.23,231.96,616.97,232.09,616.66,232.13,616.34,232.21,445.01],[232.13,625.11,232.08,624.79,231.96,624.48,231.76,624.22,231.5,624.03,231.2,623.9,230.87,623.86,184.83,623.84,184.51,623.88,184.2,624.01,183.95,624.21,183.75,624.46,183.62,624.77,183.58,625.09,183.5,796.43,183.54,796.75,183.66,797.06,183.86,797.32,184.12,797.52,184.42,797.64,184.75,797.68,230.79,797.7,231.12,797.66,231.42,797.53,231.68,797.34,231.88,797.08,232.0,796.77,232.05,796.45,232.13,625.11],[1224.34,382.38,1223.89,379.02,1222.6,375.88,1220.53,373.19,1217.84,371.12,1214.71,369.82,1211.34,369.38,1163.73,369.36,1160.37,369.8,1157.23,371.1,1154.54,373.16,1152.48,375.85,1151.18,378.99,1150.73,382.35,1150.68,540.37,1151.12,543.73,1152.42,546.87,1154.48,549.56,1157.17,551.63,1160.31,552.93,1163.67,553.37,1211.28,553.39,1214.64,552.95,1217.78,551.65,1220.47,549.59,1222.54,546.9,1223.84,543.76,1224.28,540.4,1224.34,382.38],[414.5,797.78,414.06,792.14,412.74,786.65,410.58,781.42,407.63,776.6,403.96,772.3,399.66,768.63,394.85,765.67,389.63,763.51,384.13,762.19,378.5,761.74,372.86,762.18,367.36,763.5,362.14,765.66,357.32,768.61,353.02,772.28,349.35,776.58,346.39,781.4,344.23,786.62,342.9,792.11,342.46,797.75,342.9,803.38,344.22,808.88,346.38,814.1,349.33,818.92,353.0,823.22,357.29,826.9,362.11,829.85,367.33,832.02,372.83,833.34,378.46,833.79,384.1,833.34,389.59,832.03,394.82,829.87,399.64,826.91,403.94,823.25,407.61,818.95,410.57,814.13,412.73,808.91,414.05,803.41,414.5,797.78],[498.28,807.21,497.92,802.49,496.81,797.89,495.0,793.52,492.53,789.49,489.46,785.89,485.87,782.81,481.84,780.34,477.47,778.53,472.87,777.42,468.15,777.05,463.43,777.42,458.83,778.52,454.46,780.33,450.43,782.8,446.83,785.87,443.75,789.47,441.28,793.5,439.47,797.87,438.36,802.47,437.99,807.18,438.36,811.9,439.46,816.5,441.27,820.87,443.74,824.91,446.81,828.51,450.4,831.58,454.44,834.05,458.81,835.87,463.41,836.97,468.12,837.35,472.84,836.98,477.44,835.87,481.81,834.07,485.85,831.6,489.44,828.52,492.52,824.93,494.99,820.9,496.8,816.53,497.91,811.93,498.28,807.21],[805.36,526.21,803.84,514.66,799.39,503.89,792.3,494.64,783.06,487.55,772.3,483.08,760.74,481.56,638.59,481.51,627.04,483.03,616.27,487.48,607.03,494.57,599.93,503.81,595.46,514.57,593.94,526.12,595.45,537.68,599.91,548.44,607.0,557.69,616.24,564.79,627.0,569.25,638.55,570.78,760.71,570.83,772.26,569.31,783.03,564.86,792.27,557.77,799.37,548.52,803.83,537.76,805.36,526.21],[857.78,642.91,857.39,638.01,856.25,633.23,854.37,628.69,851.8,624.49,848.61,620.76,844.88,617.56,840.69,614.99,836.15,613.11,831.37,611.96,826.47,611.57,821.57,611.96,816.79,613.1,812.25,614.98,808.06,617.55,804.32,620.74,801.12,624.47,798.55,628.66,796.67,633.2,795.52,637.98,795.13,642.88,795.52,647.78,796.66,652.56,798.54,657.1,801.11,661.3,804.3,665.03,808.04,668.23,812.23,670.8,816.77,672.68,821.54,673.83,826.44,674.22,831.34,673.83,836.12,672.69,840.67,670.81,844.86,668.24,848.6,665.05,851.79,661.32,854.36,657.13,856.24,652.59,857.39,647.81,857.78,642.91]],"details":[[694.85,27.9,697.2,25.55,697.19,37.31],[709.77,37.32,709.78,25.56,703.9,33.79,712.13,33.79],[721.6,25.56,723.95,25.57,725.12,26.74,726.3,27.92,726.29,34.97,725.12,36.15,723.94,37.32,721.59,37.32,720.42,36.14,719.24,34.97,719.24,27.91,720.42,26.74,721.6,25.56],[731.82,25.57,734.18,25.57,735.35,26.75,736.53,27.92,736.52,34.98,735.35,36.15,734.17,37.33,731.82,37.33,730.64,36.15,729.47,34.97,729.47,27.92,730.65,26.74,731.82,25.57],[742.05,25.57,744.4,25.57,745.58,26.75,746.75,27.93,746.75,34.98,745.58,36.16,744.4,37.33,742.05,37.33,740.87,36.15,739.7,34.98,739.7,27.92,740.88,26.75,742.05,25.57],[104.23,505.09,101.88,502.74,113.64,502.74],[101.88,493.68,101.89,491.33,103.06,490.16,104.24,488.98,111.29,488.99,112.47,490.16,113.64,491.34,113.64,493.69,112.47,494.87,111.29,496.04,104.23,496.04,103.06,494.86,101.88,493.68],[101.89,478.34,101.89,475.99,103.07,474.81,104.25,473.64,111.3,473.64,112.48,474.82,113.65,475.99,113.65,478.35,112.47,479.52,111.3,480.7,104.24,480.69,103.07,479.52,101.89,478.34],[101.9,468.11,101.9,465.76,103.07,464.58,104.25,463.41,111.31,463.41,112.48,464.59,113.66,465.76,113.65,468.12,112.48,469.29,111.3,470.47,104.25,470.46,103.07,469.29,101.9,468.11],[101.9,457.88,101.9,455.53,103.08,454.36,104.26,453.18,111.31,453.18,112.49,454.36,113.66,455.54,113.66,457.89,112.48,459.06,111.31,460.24,104.25,460.23,103.08,459.06,101.9,457.88],[1338.23,270.6,1326.47,270.6,1334.7,276.48,1334.71,268.25],[1328.83,261.13,1327.65,259.96,1326.48,258.78,1326.48,256.43,1327.66,255.26,1328.83,254.08,1330.01,254.08,1333.53,255.26,1337.06,261.14,1338.24,261.14,1338.24,254.08],[1326.48,243.85,1326.48,249.73,1332.36,250.91,1331.18,248.56,1331.19,247.38,1331.19,245.03,1332.36,243.85,1335.89,243.85,1337.06,245.03,1338.24,246.21,1338.24,248.56,1337.06,249.73,1335.89,250.91],[1326.49,238.32,1326.49,235.97,1327.66,234.8,1328.84,233.62,1335.89,233.63,1337.07,234.8,1338.24,235.98,1338.24,238.33,1337.07,239.5,1335.89,240.68,1328.84,240.68,1327.66,239.5,1326.49,238.32],[384.33,919.41,378.45,919.41,377.27,925.29,379.62,924.11,380.8,924.12,383.15,924.12,384.32,925.29,384.32,928.82,383.15,930.0,381.97,931.17,379.62,931.17,378.44,929.99,377.27,928.82],[394.97,919.42,397.32,919.42,398.49,920.59,399.67,922.95,398.49,924.12,397.32,925.3,394.96,925.3,393.79,924.12,392.61,922.94,393.79,920.59,394.97,919.42],[394.96,925.3,397.32,925.3,398.49,926.47,399.67,928.83,398.49,930.0,397.31,931.18,394.96,931.18,393.79,930.0,392.61,928.82,393.79,926.47,394.96,925.3],[405.2,919.42,407.55,919.42,408.72,920.6,409.9,921.78,409.9,928.83,408.72,930.01,407.54,931.18,405.19,931.18,404.02,930.0,402.84,928.83,402.84,921.77,404.02,920.6,405.2,919.42],[415.43,919.43,417.78,919.43,418.95,920.6,420.13,921.78,420.13,928.83,418.95,930.01,417.77,931.19,415.42,931.18,414.25,930.01,413.07,928.83,413.07,921.78,414.25,920.6,415.43,919.43],[698.42,921.89,699.59,920.72,700.77,919.54,703.12,919.54,704.3,920.72,705.47,921.9,705.47,923.07,704.29,926.6,698.41,930.12,698.41,931.3,705.47,931.3],[719.64,931.31,719.64,919.55,713.76,927.78,721.99,927.78],[726.34,919.55,728.7,919.55,729.87,920.73,731.05,921.91,731.04,928.96,729.87,930.14,728.69,931.31,726.34,931.31,725.16,930.14,723.99,928.96,723.99,921.9,725.17,920.73,726.34,919.55],[736.57,919.56,738.93,919.56,740.1,920.73,741.28,921.91,741.27,928.97,740.1,930.14,738.92,931.32,736.57,931.32,735.39,930.14,734.22,928.96,734.22,921.91,735.4,920.73,736.57,919.56],[1026.62,919.68,1020.74,919.67,1019.56,925.55,1021.91,924.38,1023.09,924.38,1025.44,924.38,1026.62,925.56,1026.62,929.08,1025.44,930.26,1024.26,931.43,1021.91,931.43,1020.74,930.26,1019.56,929.08],[1037.26,919.68,1039.61,919.68,1040.79,920.86,1041.96,923.21,1040.79,924.39,1039.61,925.56,1037.26,925.56,1036.08,924.38,1034.91,923.21,1036.08,920.86,1037.26,919.68],[1037.26,925.56,1039.61,925.56,1040.79,926.74,1041.96,929.09,1040.78,930.26,1039.61,931.44,1037.26,931.44,1036.08,930.26,1034.91,929.09,1036.08,926.74,1037.26,925.56],[1047.49,919.68,1049.84,919.69,1051.02,920.86,1052.19,922.04,1052.19,929.09,1051.01,930.27,1049.84,931.44,1047.49,931.44,1046.31,930.27,1045.14,929.09,1045.14,922.04,1046.31,920.86,1047.49,919.68],[1057.72,919.69,1060.07,919.69,1061.25,920.87,1062.42,922.04,1062.42,929.1,1061.24,930.27,1060.07,931.45,1057.72,931.45,1056.54,930.27,1055.37,929.1,1055.37,922.04,1056.54,920.86,1057.72,919.69],[1126.56,108.42,1059.22,108.39,1059.22,112.69,1126.55,112.72,1126.56,108.42],[1135.39,142.67,1135.2,140.19,1134.61,137.76,1133.66,135.46,1132.36,133.33,1130.74,131.43,1128.84,129.81,1126.72,128.51,1124.41,127.55,1121.99,126.97,1119.5,126.77,1117.01,126.97,1114.59,127.55,1112.28,128.5,1110.16,129.8,1108.26,131.42,1106.64,133.32,1105.34,135.45,1104.38,137.75,1103.8,140.17,1103.6,142.66,1103.8,145.15,1104.38,147.57,1105.33,149.88,1106.63,152.0,1108.25,153.9,1110.15,155.52,1112.27,156.83,1114.58,157.78,1117.0,158.36,1119.49,158.56,1121.98,158.37,1124.4,157.78,1126.71,156.83,1128.83,155.53,1130.73,153.91,1132.35,152.01,1133.66,149.89,1134.61,147.58,1135.19,145.16,1135.39,142.67],[1041.94,262.43,1043.09,259.44,1044.25,258.2,1045.41,259.44,1046.56,262.43,1047.72,265.42,1048.87,266.66,1050.03,265.42,1051.19,262.43,1052.35,259.44,1053.5,258.21,1054.66,259.45,1055.82,262.44,1056.97,265.43,1058.13,266.67,1059.28,265.43,1060.44,262.44,1061.6,259.45,1062.76,258.21,1063.91,259.45,1065.07,262.44,1066.23,265.43,1067.38,266.67,1068.54,265.43,1069.7,262.44,1070.85,259.45,1072.01,258.21,1073.17,259.45,1074.32,262.44,1075.48,265.43,1076.64,266.67,1077.79,265.43,1078.95,262.45,1080.11,259.46,1081.27,258.22,1082.42,259.46,1083.58,262.45,1084.73,265.44,1085.89,266.68,1087.05,265.44,1088.2,262.45,1089.36,259.46,1090.52,258.22,1091.68,259.46,1092.83,262.45,1093.99,265.44,1095.14,266.68,1096.3,265.44,1097.46,262.45,1098.62,259.46,1099.77,258.23,1100.93,259.46,1102.08,262.46,1103.24,265.45,1104.4,266.68,1105.55,265.45,1106.71,262.46,1107.87,259.47,1109.03,258.23,1110.18,259.47,1111.34,262.46,1112.49,265.45,1113.65,266.69,1114.81,265.45,1115.97,262.46,1117.12,259.47,1118.28,258.23,1119.44,259.47,1120.59,262.46,1121.75,265.45,1122.9,266.69,1124.06,265.45,1125.22,262.46,1126.38,259.48,1127.53,258.24,1128.69,259.48,1129.85,262.47,1131.0,265.46,1132.16,266.7,1133.32,265.46,1134.47,262.47,1135.63,259.48,1136.79,258.24,1137.94,259.48,1139.1,262.47,1140.26,265.46,1141.41,266.7,1142.57,265.46,1143.73,262.47],[1236.17,108.46,1168.84,108.43,1168.84,112.74,1236.17,112.77,1236.17,108.46],[1245.01,142.72,1244.82,140.23,1244.23,137.81,1243.28,135.5,1241.98,133.37,1240.36,131.48,1238.46,129.86,1236.34,128.55,1234.03,127.6,1231.61,127.01,1229.12,126.82,1226.63,127.01,1224.21,127.59,1221.9,128.55,1219.78,129.85,1217.88,131.47,1216.26,133.36,1214.96,135.49,1214.0,137.79,1213.42,140.22,1213.22,142.71,1213.42,145.19,1214.0,147.62,1214.95,149.92,1216.25,152.05,1217.87,153.95,1219.77,155.57,1221.89,156.87,1224.2,157.83,1226.62,158.41,1229.11,158.61,1231.6,158.41,1234.02,157.83,1236.33,156.88,1238.45,155.57,1240.35,153.96,1241.97,152.06,1243.28,149.93,1244.23,147.63,1244.81,145.2,1245.01,142.72],[1151.56,262.48,1152.71,259.49,1153.87,258.25,1155.03,259.49,1156.18,262.48,1157.34,265.47,1158.5,266.71,1159.65,265.47,1160.81,262.48,1161.97,259.49,1163.13,258.25,1164.28,259.49,1165.44,262.48,1166.59,265.47,1167.75,266.71,1168.91,265.47,1170.06,262.48,1171.22,259.49,1172.38,258.26,1173.54,259.49,1174.69,262.48,1175.85,265.47,1177.0,266.71,1178.16,265.48,1179.32,262.49,1180.48,259.5,1181.63,258.26,1182.79,259.5,1183.95,262.49,1185.1,265.48,1186.26,266.72,1187.41,265.48,1188.57,262.49,1189.73,259.5,1190.89,258.26,1192.04,259.5,1193.2,262.49,1194.35,265.48,1195.51,266.72,1196.67,265.48,1197.83,262.49,1198.98,259.5,1200.14,258.27,1201.3,259.51,1202.45,262.5,1203.61,265.49,1204.76,266.73,1205.92,265.49,1207.08,262.5,1208.24,259.51,1209.39,258.27,1210.55,259.51,1211.71,262.5,1212.86,265.49,1214.02,266.73,1215.18,265.49,1216.33,262.5,1217.49,259.51,1218.65,258.27,1219.8,259.51,1220.96,262.5,1222.12,265.49,1223.27,266.73,1224.43,265.49,1225.59,262.51,1226.74,259.52,1227.9,258.28,1229.06,259.52,1230.21,262.51,1231.37,265.5,1232.53,266.74,1233.68,265.5,1234.84,262.51,1236.0,259.52,1237.16,258.28,1238.31,259.52,1239.47,262.51,1240.62,265.5,1241.78,266.74,1242.94,265.5,1244.09,262.51,1245.25,259.52,1246.41,258.29,1247.57,259.52,1248.72,262.52,1249.88,265.51,1251.03,266.74,1252.19,265.51,1253.35,262.52],[702.9,250.16,702.82,249.59,702.6,249.06,702.25,248.6,701.8,248.26,701.27,248.04,700.7,247.96,662.81,247.95,662.24,248.02,661.71,248.24,661.26,248.59,660.91,249.04,660.69,249.57,660.61,250.14,660.61,254.05,660.69,254.62,660.9,255.15,661.25,255.6,661.71,255.95,662.24,256.17,662.8,256.25,700.7,256.26,701.27,256.19,701.8,255.97,702.25,255.62,702.6,255.17,702.82,254.64,702.89,254.07,702.9,250.16],[697.42,235.63,697.37,235.24,697.22,234.88,696.99,234.58,696.68,234.34,696.32,234.19,695.93,234.14,667.59,234.13,667.2,234.18,666.84,234.33,666.54,234.56,666.3,234.87,666.15,235.23,666.1,235.62,666.1,241.96,666.15,242.34,666.3,242.7,666.53,243.01,666.84,243.25,667.2,243.4,667.58,243.45,695.93,243.46,696.31,243.41,696.67,243.26,696.98,243.02,697.22,242.71,697.37,242.36,697.42,241.97,697.42,235.63],[755.75,249.2,755.68,248.69,755.49,248.22,755.18,247.81,754.77,247.5,754.3,247.31,753.79,247.24,736.57,247.23,736.06,247.3,735.59,247.49,735.18,247.81,734.87,248.21,734.67,248.68,734.61,249.19,734.6,270.72,734.67,271.23,734.86,271.7,735.17,272.11,735.58,272.42,736.05,272.61,736.56,272.68,753.78,272.69,754.29,272.62,754.76,272.43,755.17,272.11,755.48,271.71,755.67,271.24,755.74,270.73,755.75,249.2],[218.14,394.97,217.97,393.63,217.45,392.38,216.63,391.31,215.56,390.49,214.31,389.98,212.98,389.8,202.95,389.79,201.62,389.97,200.37,390.49,199.3,391.31,198.48,392.38,197.96,393.62,197.78,394.96,197.77,422.05,197.95,423.39,198.46,424.64,199.28,425.71,200.35,426.53,201.6,427.05,202.94,427.22,212.96,427.23,214.3,427.05,215.54,426.54,216.61,425.72,217.44,424.65,217.95,423.4,218.13,422.06,218.14,394.97],[212.5,408.51,212.23,403.83,211.44,399.7,210.23,396.64,208.75,395.02,207.17,395.02,205.69,396.64,204.48,399.7,203.69,403.82,203.41,408.51,203.69,413.2,204.47,417.32,205.68,420.38,207.16,422.01,208.74,422.01,210.22,420.38,211.43,417.32,212.22,413.2,212.5,408.51],[193.88,360.58,196.24,355.57,206.34,354.56,216.99,353.55,222.08,355.35,224.42,358.87,222.46,363.65,217.37,365.29,199.75,365.91,193.88,363.79,193.88,360.58],[193.89,340.54,196.24,345.55,206.34,346.57,216.99,347.6,222.08,345.8,224.43,342.27,222.48,337.5,217.39,335.85,199.77,335.22,193.9,337.33,193.89,340.54],[218.2,279.08,218.02,277.75,217.51,276.5,216.69,275.43,215.62,274.61,214.37,274.09,213.03,273.91,203.01,273.91,201.67,274.09,200.42,274.6,199.35,275.42,198.53,276.49,198.02,277.74,197.84,279.08,197.83,306.17,198.0,307.5,198.52,308.75,199.34,309.82,200.41,310.64,201.65,311.16,202.99,311.34,213.01,311.34,214.35,311.17,215.6,310.65,216.67,309.83,217.49,308.76,218.01,307.51,218.18,306.18,218.2,279.08],[212.55,292.63,212.28,287.94,211.49,283.82,210.29,280.76,208.81,279.13,207.23,279.13,205.75,280.76,204.54,283.82,203.75,287.94,203.47,292.62,203.74,297.31,204.53,301.43,205.74,304.49,207.22,306.12,208.79,306.12,210.28,304.49,211.49,301.43,212.28,297.31,212.55,292.63],[193.77,598.63,196.12,593.62,206.22,592.6,216.87,591.59,221.96,593.39,224.31,596.92,222.35,601.69,217.26,603.34,199.64,603.95,193.77,601.84,193.77,598.63],[193.78,578.58,196.13,583.59,206.23,584.62,216.88,585.64,221.97,583.84,224.32,580.32,222.36,575.54,217.27,573.89,199.66,573.26,193.78,575.37,193.78,578.58],[218.08,517.12,217.91,515.78,217.39,514.54,216.57,513.47,215.5,512.64,214.26,512.13,212.92,511.95,202.9,511.95,201.56,512.12,200.31,512.64,199.24,513.46,198.42,514.53,197.9,515.78,197.72,517.11,197.71,544.21,197.89,545.54,198.4,546.79,199.22,547.86,200.29,548.68,201.54,549.2,202.88,549.38,212.9,549.38,214.24,549.21,215.48,548.69,216.56,547.87,217.38,546.8,217.89,545.55,218.07,544.22,218.08,517.12],[212.44,530.67,212.17,525.98,211.38,521.86,210.17,518.8,208.69,517.17,207.12,517.17,205.63,518.8,204.42,521.85,203.63,525.98,203.36,530.66,203.63,535.35,204.41,539.47,205.62,542.53,207.1,544.16,208.68,544.16,210.16,542.53,211.37,539.47,212.16,535.35,212.44,530.67],[193.83,482.74,196.18,477.73,206.28,476.71,216.93,475.7,222.02,477.5,224.37,481.03,222.41,485.8,217.31,487.44,199.7,488.06,193.82,485.95,193.83,482.74],[193.84,462.69,196.18,467.7,206.28,468.73,216.93,469.75,222.02,467.95,224.37,464.43,222.42,459.65,217.33,458.0,199.71,457.37,193.84,459.48,193.84,462.69],[217.97,755.17,217.79,753.84,217.28,752.59,216.46,751.52,215.39,750.7,214.14,750.18,212.8,750.0,202.78,750.0,201.44,750.18,200.2,750.69,199.13,751.51,198.3,752.58,197.79,753.83,197.61,755.17,197.6,782.26,197.77,783.6,198.29,784.85,199.11,785.92,200.18,786.74,201.43,787.26,202.76,787.43,212.79,787.44,214.12,787.26,215.37,786.74,216.44,785.92,217.26,784.85,217.78,783.61,217.96,782.27,217.97,755.17],[212.33,768.72,212.05,764.03,211.27,759.91,210.06,756.85,208.58,755.22,207.0,755.22,205.52,756.85,204.31,759.91,203.52,764.03,203.24,768.72,203.51,773.4,204.3,777.53,205.51,780.59,206.99,782.21,208.57,782.21,210.05,780.59,211.26,777.53,212.05,773.41,212.33,768.72],[193.71,720.79,196.06,715.78,206.17,714.76,216.82,713.75,221.9,715.55,224.25,719.08,222.29,723.85,217.2,725.5,199.58,726.11,193.71,724.0,193.71,720.79],[193.72,700.74,196.07,705.75,206.17,706.77,216.82,707.8,221.91,706.0,224.26,702.48,222.3,697.7,217.22,696.05,199.6,695.42,193.72,697.53,193.72,700.74],[218.03,639.28,217.85,637.94,217.33,636.69,216.51,635.62,215.44,634.8,214.2,634.28,212.86,634.11,202.84,634.1,201.5,634.28,200.25,634.8,199.18,635.62,198.36,636.69,197.84,637.93,197.67,639.27,197.65,666.36,197.83,667.7,198.34,668.95,199.16,670.02,200.23,670.84,201.48,671.36,202.82,671.53,212.84,671.54,214.18,671.36,215.43,670.85,216.5,670.03,217.32,668.96,217.84,667.71,218.01,666.37,218.03,639.28],[212.38,652.82,212.11,648.14,211.32,644.01,210.12,640.95,208.63,639.33,207.06,639.33,205.57,640.95,204.36,644.01,203.57,648.13,203.3,652.82,203.57,657.51,204.36,661.63,205.56,664.69,207.04,666.32,208.62,666.32,210.1,664.69,211.31,661.63,212.1,657.51,212.38,652.82],[1221.75,381.68,1221.51,379.81,1220.79,378.07,1219.64,376.58,1218.15,375.44,1216.42,374.72,1214.55,374.47,1213.61,374.47,1211.75,374.71,1210.01,375.43,1208.52,376.58,1207.37,378.07,1206.65,379.81,1206.41,381.67,1206.35,541.1,1206.6,542.96,1207.31,544.7,1208.46,546.19,1209.95,547.34,1211.69,548.06,1213.55,548.3,1214.49,548.3,1216.36,548.06,1218.09,547.34,1219.59,546.2,1220.73,544.7,1221.45,542.97,1221.7,541.1,1221.75,381.68],[1204.96,498.89,1204.67,496.68,1203.81,494.62,1202.46,492.85,1200.69,491.5,1198.63,490.64,1196.42,490.35,1163.54,490.34,1161.33,490.63,1159.27,491.48,1157.5,492.83,1156.14,494.6,1155.29,496.66,1155.0,498.87,1154.98,538.18,1155.27,540.39,1156.13,542.45,1157.48,544.21,1159.25,545.57,1161.31,546.42,1163.52,546.72,1196.4,546.73,1198.61,546.44,1200.67,545.59,1202.44,544.23,1203.8,542.47,1204.65,540.41,1204.94,538.2,1204.96,498.89],[1204.98,441.73,1204.68,439.52,1203.83,437.46,1202.48,435.69,1200.71,434.33,1198.65,433.48,1196.44,433.19,1163.56,433.18,1161.35,433.47,1159.29,434.32,1157.52,435.67,1156.16,437.44,1155.31,439.5,1155.02,441.71,1155.0,481.02,1155.29,483.22,1156.15,485.28,1157.5,487.05,1159.27,488.41,1161.33,489.26,1163.54,489.55,1196.42,489.57,1198.63,489.28,1200.69,488.43,1202.46,487.07,1203.82,485.3,1204.67,483.25,1204.96,481.04,1204.98,441.73],[1204.99,384.57,1204.7,382.36,1203.85,380.3,1202.5,378.53,1200.73,377.17,1198.67,376.32,1196.46,376.03,1163.58,376.02,1161.37,376.31,1159.31,377.16,1157.54,378.51,1156.18,380.28,1155.33,382.34,1155.04,384.55,1155.02,423.85,1155.31,426.06,1156.17,428.12,1157.52,429.89,1159.29,431.25,1161.35,432.1,1163.56,432.39,1196.44,432.41,1198.65,432.12,1200.71,431.26,1202.48,429.91,1203.84,428.14,1204.69,426.08,1204.98,423.87,1204.99,384.57],[892.26,560.7,892.0,551.04,891.19,541.41,889.84,531.84,887.96,522.36,885.55,513.01,882.62,503.8,879.18,494.77,875.23,485.95,870.8,477.36,865.9,469.04,860.53,461.0,854.72,453.28,848.49,445.89,841.86,438.87,834.84,432.23,827.46,425.99,819.74,420.18,811.71,414.8,803.38,409.89,794.8,405.45,785.98,401.5,776.96,398.05,767.75,395.11,758.4,392.7,748.92,390.81,739.35,389.45,729.72,388.64,720.07,388.36,710.41,388.63,700.78,389.44,691.21,390.78,681.73,392.67,672.37,395.08,663.17,398.01,654.14,401.45,645.31,405.39,636.73,409.82,628.4,414.73,620.37,420.09,612.64,425.9,605.26,432.13,598.23,438.77,591.59,445.79,585.35,453.17,579.54,460.88,574.17,468.92,569.26,477.24,564.82,485.82,560.87,494.64,557.42,503.67,554.48,512.87,552.06,522.23,550.17,531.7,548.82,541.27,548.0,550.9,547.72,560.56,547.99,570.22,548.8,579.85,550.15,589.42,552.03,598.9,554.44,608.25,557.37,617.46,560.81,626.49,564.75,635.31,569.18,643.9,574.09,652.23,579.46,660.26,585.26,667.99,591.49,675.37,598.13,682.4,605.15,689.04,612.53,695.28,620.25,701.09,628.28,706.46,636.6,711.37,645.18,715.81,654.0,719.76,663.03,723.21,672.24,726.15,681.59,728.57,691.07,730.46,700.64,731.81,710.26,732.63,719.92,732.91,729.58,732.64,739.21,731.83,748.78,730.48,758.26,728.6,767.62,726.19,776.83,723.26,785.86,719.82,794.68,715.88,803.26,711.44,811.59,706.54,819.63,701.17,827.35,695.36,834.74,689.13,841.76,682.5,848.4,675.48,854.64,668.1,860.45,660.38,865.82,652.34,870.74,644.02,875.18,635.44,879.13,626.62,882.58,617.59,885.51,608.39,887.93,599.03,889.82,589.56,891.17,579.99,891.99,570.36,892.26,560.7],[801.84,526.21,800.44,515.57,796.34,505.65,789.81,497.14,781.3,490.6,771.38,486.49,760.74,485.08,638.59,485.03,627.95,486.43,618.03,490.53,609.52,497.06,602.98,505.57,598.87,515.49,597.46,526.13,598.86,536.77,602.96,546.68,609.49,555.2,618.0,561.74,627.92,565.85,638.56,567.25,760.71,567.3,771.35,565.91,781.27,561.8,789.78,555.27,796.32,546.76,800.43,536.85,801.84,526.21],[647.58,519.41,647.45,518.42,647.07,517.49,646.46,516.7,645.66,516.09,644.74,515.7,643.74,515.57,623.23,515.56,622.24,515.7,621.31,516.08,620.52,516.69,619.91,517.48,619.52,518.41,619.39,519.4,619.38,536.0,619.51,536.99,619.9,537.92,620.51,538.71,621.3,539.32,622.23,539.71,623.22,539.84,643.73,539.85,644.73,539.72,645.65,539.33,646.45,538.72,647.06,537.93,647.44,537.01,647.57,536.01,647.58,519.41],[626.44,517.76,629.18,522.14,637.79,522.15,640.53,517.76],[682.59,504.08,682.46,503.09,682.08,502.16,681.47,501.36,680.67,500.75,679.75,500.37,678.75,500.24,658.24,500.23,657.24,500.36,656.32,500.74,655.52,501.35,654.91,502.15,654.53,503.07,654.4,504.07,654.39,520.67,654.52,521.66,654.91,522.59,655.51,523.38,656.31,523.99,657.23,524.37,658.23,524.51,678.74,524.51,679.74,524.38,680.66,524.0,681.46,523.39,682.07,522.6,682.45,521.67,682.58,520.68,682.59,504.08],[661.45,502.43,664.19,506.81,672.8,506.82,675.54,502.43],[684.3,534.77,684.17,533.78,683.79,532.86,683.18,532.06,682.38,531.45,681.46,531.07,680.46,530.94,659.95,530.93,658.95,531.06,658.03,531.44,657.23,532.05,656.62,532.84,656.24,533.77,656.11,534.76,656.1,551.36,656.23,552.36,656.62,553.28,657.22,554.08,658.02,554.69,658.94,555.07,659.94,555.2,680.45,555.21,681.45,555.08,682.37,554.7,683.17,554.09,683.78,553.29,684.16,552.37,684.29,551.38,684.3,534.77],[663.16,533.12,665.9,537.51,674.51,537.51,677.25,533.13],[719.23,523.36,719.1,522.36,718.71,521.44,718.1,520.64,717.31,520.03,716.38,519.65,715.39,519.52,694.88,519.51,693.88,519.64,692.96,520.02,692.16,520.63,691.55,521.43,691.17,522.35,691.04,523.34,691.03,539.95,691.16,540.94,691.54,541.86,692.15,542.66,692.95,543.27,693.87,543.65,694.87,543.78,715.38,543.79,716.37,543.66,717.3,543.28,718.1,542.67,718.71,541.88,719.09,540.95,719.22,539.96,719.23,523.36],[698.09,521.7,700.82,526.09,709.44,526.09,712.18,521.71],[770.91,522.28,770.74,520.08,770.22,517.93,769.37,515.88,768.22,514.0,766.78,512.31,765.1,510.88,763.22,509.72,761.17,508.87,759.02,508.36,756.82,508.18,754.61,508.35,752.46,508.87,750.42,509.71,748.53,510.87,746.85,512.3,745.41,513.99,744.26,515.87,743.41,517.91,742.89,520.06,742.72,522.27,742.89,524.47,743.41,526.63,744.25,528.67,745.41,530.56,746.84,532.24,748.52,533.67,750.41,534.83,752.45,535.68,754.6,536.2,756.81,536.37,759.01,536.2,761.16,535.68,763.21,534.84,765.09,533.68,766.78,532.25,768.21,530.56,769.37,528.68,770.22,526.64,770.73,524.49,770.91,522.28],[854.72,642.91,854.38,638.48,853.34,634.17,851.65,630.07,849.33,626.29,846.45,622.91,843.08,620.03,839.3,617.71,835.2,616.01,830.89,614.98,826.47,614.63,822.05,614.97,817.73,616.01,813.63,617.7,809.85,620.02,806.48,622.9,803.59,626.27,801.27,630.05,799.57,634.15,798.54,638.46,798.19,642.88,798.53,647.31,799.57,651.62,801.26,655.72,803.58,659.5,806.46,662.88,809.83,665.76,813.61,668.08,817.71,669.78,822.02,670.81,826.44,671.16,830.87,670.82,835.18,669.78,839.28,668.09,843.06,665.77,846.44,662.89,849.32,659.52,851.64,655.74,853.34,651.64,854.37,647.33,854.72,642.91],[840.94,639.14,840.83,638.29,840.5,637.5,839.98,636.82,839.3,636.29,838.51,635.96,837.66,635.85,815.26,635.84,814.41,635.95,813.62,636.28,812.94,636.8,812.41,637.49,812.08,638.28,811.97,639.13,811.97,646.65,812.08,647.5,812.41,648.29,812.93,648.97,813.61,649.5,814.4,649.83,815.26,649.94,837.65,649.95,838.5,649.84,839.3,649.51,839.98,648.98,840.5,648.3,840.83,647.51,840.94,646.66,840.94,639.14],[834.99,642.9,834.89,642.37,834.57,641.86,834.06,641.37,833.36,640.92,832.49,640.52,831.47,640.17,830.33,639.9,829.09,639.69,827.79,639.57,826.46,639.53,825.12,639.57,823.82,639.69,822.58,639.89,821.44,640.17,820.42,640.51,819.55,640.91,818.85,641.36,818.34,641.85,818.03,642.36,817.92,642.89,818.03,643.42,818.34,643.93,818.85,644.42,819.55,644.87,820.42,645.27,821.44,645.62,822.58,645.89,823.82,646.1,825.12,646.22,826.45,646.26,827.79,646.22,829.09,646.1,830.33,645.9,831.47,645.62,832.49,645.28,833.36,644.88,834.06,644.43,834.57,643.94,834.89,643.43,834.99,642.9],[328.46,242.8,328.19,239.27,327.36,235.83,326.01,232.56,324.16,229.54,321.87,226.85,319.18,224.55,316.16,222.7,312.89,221.35,309.45,220.52,305.92,220.24,302.39,220.52,298.95,221.34,295.68,222.69,292.67,224.54,289.97,226.84,287.67,229.53,285.82,232.54,284.47,235.81,283.64,239.25,283.36,242.78,283.64,246.31,284.46,249.75,285.81,253.02,287.66,256.04,289.96,258.73,292.65,261.03,295.66,262.88,298.93,264.23,302.37,265.06,305.9,265.34,309.43,265.06,312.87,264.24,316.14,262.89,319.16,261.04,321.85,258.74,324.15,256.05,326.0,253.03,327.36,249.77,328.18,246.33,328.46,242.8],[1200.55,788.7,1200.27,785.17,1199.45,781.73,1198.09,778.46,1196.25,775.44,1193.95,772.75,1191.26,770.45,1188.24,768.6,1184.97,767.25,1181.53,766.42,1178.0,766.14,1174.48,766.42,1171.03,767.24,1167.76,768.59,1164.75,770.44,1162.06,772.74,1159.76,775.43,1157.91,778.45,1156.55,781.71,1155.72,785.16,1155.44,788.68,1155.72,792.21,1156.55,795.65,1157.9,798.92,1159.75,801.94,1162.04,804.63,1164.73,806.93,1167.75,808.78,1171.02,810.14,1174.46,810.97,1177.99,811.25,1181.52,810.97,1184.96,810.15,1188.23,808.79,1191.25,806.94,1193.94,804.65,1196.24,801.96,1198.09,798.94,1199.44,795.67,1200.27,792.23,1200.55,788.7]],"hatch":[[159.58,46.75,1280.83,47.21],[172.09,83.95,172.12,36.19],[1268.29,84.4,1268.3,36.64],[123.16,883.8,123.55,75.71],[167.41,871.29,112.59,871.27],[167.79,88.25,112.98,88.23],[1316.72,434.02,1316.83,76.2],[1272.48,421.48,1327.29,421.5],[1272.59,88.71,1327.4,88.73],[159.17,909.66,1280.54,910.12],[171.71,875.6,171.69,920.24],[625.9,875.78,625.88,920.42],[813.83,875.86,813.82,920.5],[1268.02,876.05,1268.01,920.68],[183.05,102.35,197.15,88.26],[207.48,102.36,221.58,88.27],[231.91,102.37,246.01,88.28],[256.34,102.38,270.44,88.29],[280.76,102.39,294.87,88.3],[305.19,102.4,319.29,88.31],[329.62,102.41,343.72,88.32],[354.05,102.42,368.15,88.33],[378.48,102.43,392.58,88.34],[402.91,102.44,417.01,88.35],[427.34,102.45,441.44,88.36],[451.77,102.46,465.87,88.37],[476.2,102.47,490.3,88.38],[500.63,102.48,514.73,88.39],[525.06,102.49,539.16,88.4],[549.49,102.5,563.59,88.41],[573.92,102.51,588.02,88.42],[598.35,102.52,612.45,88.43],[622.78,102.53,636.88,88.44],[647.21,102.54,661.31,88.45],[671.64,102.55,685.74,88.46],[696.07,102.56,710.17,88.47],[720.5,102.57,734.59,88.48],[744.92,102.58,759.02,88.49],[769.35,102.59,783.45,88.5],[793.78,102.6,807.88,88.51],[818.21,102.61,832.31,88.52],[842.64,102.62,856.74,88.53],[867.07,102.63,881.17,88.54],[891.5,102.64,905.6,88.55],[915.93,102.65,930.03,88.56],[940.36,102.66,954.46,88.57],[964.79,102.67,978.89,88.58],[989.22,102.68,1003.32,88.59],[1013.65,102.69,1027.75,88.6],[1038.08,102.7,1052.18,88.61],[1062.51,102.71,1076.61,88.62],[1086.94,102.72,1101.04,88.63],[1111.37,102.73,1125.47,88.64],[1135.8,102.74,1149.9,88.65],[1160.23,102.75,1174.32,88.66],[1184.66,102.76,1198.75,88.67],[1209.08,102.77,1223.18,88.68],[1233.51,102.78,1247.61,88.69],[171.71,867.37,185.82,853.28],[171.73,842.94,185.83,828.85],[171.74,818.51,185.84,804.42],[171.75,794.08,185.85,779.99],[171.76,769.64,185.86,755.55],[171.77,745.21,185.88,731.12],[171.79,720.78,185.89,706.69],[171.8,696.35,185.9,682.26],[171.81,671.91,185.91,657.82],[171.82,647.48,185.92,633.39],[171.83,623.05,185.93,608.96],[171.84,598.62,185.95,584.53],[171.86,574.19,185.96,560.1],[171.87,549.76,185.97,535.67],[171.88,525.32,185.98,511.24],[171.89,500.89,185.99,486.8],[171.9,476.46,186.01,462.37],[171.92,452.03,186.02,437.94],[171.93,427.6,186.03,413.51],[171.94,403.17,186.04,389.08],[171.95,378.74,186.05,364.65],[171.96,354.31,186.06,340.22],[171.97,329.88,186.08,315.79],[171.99,305.45,186.09,291.36],[172.0,281.02,186.1,266.93],[172.01,256.59,186.11,242.51],[172.02,232.16,186.12,218.08],[172.03,207.74,186.13,193.65],[172.05,183.31,186.15,169.22],[172.06,158.88,186.16,144.79],[172.07,134.45,186.17,120.36],[1254.08,416.77,1268.18,402.68],[1254.09,392.34,1268.19,378.25],[1254.1,367.91,1268.2,353.82],[1254.1,343.48,1268.2,329.39],[1254.11,319.05,1268.21,304.96],[1254.12,294.62,1268.22,280.53],[1254.13,270.19,1268.23,256.1],[1254.14,245.76,1268.24,231.67],[1254.15,221.33,1268.24,207.24],[1254.15,196.9,1268.25,182.82],[1254.16,172.47,1268.26,158.39],[1254.17,148.05,1268.27,133.96],[1254.18,123.62,1268.28,109.53],[625.9,871.48,597.71,871.46],[580.48,871.46,552.29,871.45],[535.06,871.44,506.87,871.43],[489.64,871.42,461.45,871.41],[444.22,871.4,416.03,871.39],[398.81,871.38,370.61,871.37],[353.39,871.36,325.2,871.35],[307.97,871.35,279.78,871.33],[262.55,871.33,234.36,871.32],[217.13,871.31,188.94,871.3],[813.84,871.55,842.03,871.56],[859.26,871.57,887.45,871.58],[904.67,871.59,932.86,871.6],[950.09,871.61,978.28,871.62],[995.51,871.63,1023.7,871.64],[1040.93,871.65,1069.12,871.66],[1086.35,871.66,1114.54,871.68],[1131.77,871.68,1159.96,871.7],[1177.18,871.7,1205.38,871.71],[1222.6,871.72,1250.79,871.73],[1268.17,422.26,1268.16,449.27],[1268.16,467.28,1268.15,494.3],[1268.14,512.31,1268.13,539.32],[1268.13,557.33,1268.12,584.35],[1268.11,602.36,1268.1,629.37],[1268.1,647.38,1268.09,674.4],[1268.08,692.41,1268.07,719.43],[1268.07,737.44,1268.06,764.45],[1268.05,782.46,1268.04,809.48],[1268.04,827.49,1268.03,854.51],[389.17,102.2,389.14,101.96,389.04,101.73,388.9,101.54,388.7,101.39,388.47,101.29,388.23,101.26,214.33,101.19,214.08,101.22,213.86,101.32,213.66,101.47,213.51,101.66,213.42,101.89,213.39,102.13,213.36,157.41,213.39,157.65,213.49,157.88,213.64,158.07,213.83,158.22,214.06,158.31,214.3,158.35,388.21,158.42,388.45,158.39,388.68,158.29,388.87,158.14,389.02,157.95,389.11,157.72,389.15,157.48,389.17,102.2],[224.13,151.42,230.24,152.12,225.86,139.01,230.17,133.85,227.43,128.83,230.33,123.43,233.86,110.25,225.25,108.13,224.07,118.34,222.97,126.72,221.16,133.53,224.13,151.42],[237.29,147.26,243.39,147.97,240.78,139.02,243.32,133.85,240.58,128.84,243.48,123.44,245.25,114.41,238.4,112.3,235.46,118.35,236.12,126.72,234.32,133.54,237.29,147.26],[250.44,152.56,256.55,153.27,257.22,139.03,256.48,133.86,253.74,128.85,256.64,123.44,255.12,109.12,251.56,107.0,245.32,118.35,249.28,126.73,247.47,133.54,250.44,152.56],[263.6,147.15,269.7,147.86,269.08,139.03,269.63,133.86,266.89,128.85,269.79,123.45,269.57,114.55,264.71,112.43,259.78,118.36,262.43,126.73,260.63,133.55,263.6,147.15],[276.75,151.66,282.86,152.36,278.76,139.03,282.79,133.87,280.05,128.86,282.95,123.45,286.2,110.05,277.87,107.93,276.4,118.36,275.59,126.74,273.78,133.55,276.75,151.66],[289.9,148.94,296.01,149.65,292.72,139.04,295.94,133.87,293.2,128.86,296.1,123.46,298.54,112.77,291.02,110.66,288.75,118.37,288.74,126.75,286.94,133.56,289.9,148.94],[308.54,149.36,314.65,150.07,314.94,139.05,314.58,133.88,311.84,128.87,314.74,123.47,313.59,112.37,309.65,110.25,303.8,118.37,307.38,126.75,305.57,133.56,308.54,149.36],[321.69,151.34,327.8,152.05,327.8,139.05,327.73,133.89,324.99,128.87,327.89,123.47,327.05,110.4,322.81,108.29,317.25,118.38,320.53,126.76,318.73,133.57,321.69,151.34],[334.85,147.37,340.96,148.08,337.32,139.06,340.88,133.89,338.15,128.88,341.05,123.48,343.83,114.38,335.96,112.27,334.04,118.39,333.68,126.76,331.88,133.57,334.85,147.37],[348.0,152.59,354.11,153.3,350.26,139.06,354.04,133.9,351.3,128.89,354.2,123.48,357.2,109.17,349.12,107.05,347.41,118.39,346.84,126.77,345.03,133.58,348.0,152.59],[361.16,147.14,367.27,147.85,367.02,139.07,367.19,133.9,364.45,128.89,367.35,123.49,366.75,114.64,362.27,112.52,356.96,118.4,359.99,126.77,358.19,133.59,361.16,147.14],[374.31,151.8,380.42,152.51,380.89,139.08,380.35,133.91,377.61,128.9,380.51,123.49,379.18,109.99,375.43,107.87,369.39,118.4,373.15,126.78,371.34,133.59,374.31,151.8],[584.92,102.28,584.89,102.04,584.79,101.81,584.64,101.62,584.45,101.47,584.22,101.37,583.98,101.34,410.08,101.27,409.83,101.3,409.61,101.4,409.41,101.55,409.26,101.74,409.17,101.97,409.14,102.21,409.11,157.49,409.14,157.73,409.24,157.96,409.39,158.15,409.58,158.3,409.81,158.39,410.05,158.43,583.96,158.5,584.2,158.47,584.43,158.37,584.62,158.22,584.77,158.03,584.86,157.8,584.9,157.56,584.92,102.28],[419.88,147.12,425.99,147.83,421.61,139.09,425.92,133.93,423.18,128.91,426.08,123.51,429.61,114.7,420.99,112.59,419.82,118.42,418.72,126.8,416.91,133.61,419.88,147.12],[433.03,152.61,439.14,153.32,436.53,139.1,439.07,133.93,436.33,128.92,439.23,123.52,441.0,109.22,434.15,107.11,431.21,118.43,431.87,126.8,430.07,133.62,433.03,152.61],[446.19,147.49,452.3,148.2,452.97,139.11,452.23,133.94,449.49,128.93,452.39,123.52,450.86,114.35,447.3,112.24,441.07,118.43,445.03,126.81,443.22,133.62,446.19,147.49],[459.34,151.28,465.45,151.99,464.83,139.11,465.38,133.94,462.64,128.93,465.54,123.53,465.32,110.58,460.46,108.46,455.53,118.44,458.18,126.81,456.38,133.63,459.34,151.28],[472.5,149.57,478.61,150.28,474.51,139.11,478.54,133.95,475.8,128.94,478.7,123.53,481.94,112.3,473.61,110.18,472.15,118.44,471.34,126.82,469.53,133.63,472.5,149.57],[485.65,148.89,491.76,149.6,488.47,139.12,491.69,133.95,488.95,128.94,491.85,123.54,494.29,112.99,486.77,110.87,484.5,118.45,484.49,126.83,482.69,133.64,485.65,148.89],[504.29,151.85,510.4,152.56,510.69,139.13,510.33,133.96,507.59,128.95,510.49,123.55,509.34,110.04,505.4,107.93,499.55,118.45,503.12,126.83,501.32,133.64,504.29,151.85],[517.44,147.2,523.55,147.91,523.55,139.13,523.48,133.97,520.74,128.95,523.64,123.55,522.79,114.7,518.56,112.58,513.0,118.46,516.28,126.84,514.48,133.65,517.44,147.2],[530.6,152.67,536.7,153.38,533.07,139.14,536.63,133.97,533.9,128.96,536.8,123.56,539.58,109.25,531.71,107.13,529.79,118.47,529.43,126.84,527.63,133.66,530.6,152.67],[543.75,147.45,549.86,148.16,546.01,139.14,549.79,133.98,547.05,128.97,549.95,123.56,552.94,114.47,544.87,112.35,543.16,118.47,542.59,126.85,540.78,133.66,543.75,147.45],[556.91,151.44,563.01,152.15,562.77,139.15,562.94,133.98,560.2,128.97,563.1,123.57,562.5,110.5,558.02,108.38,552.71,118.48,555.74,126.85,553.94,133.67,556.91,151.44],[570.06,149.47,576.17,150.18,576.64,139.16,576.1,133.99,573.36,128.98,576.26,123.57,574.93,112.48,571.17,110.36,565.14,118.48,568.9,126.86,567.09,133.67,570.06,149.47],[1031.23,102.46,1031.2,102.22,1031.1,101.99,1030.95,101.8,1030.76,101.65,1030.53,101.56,1030.29,101.52,856.38,101.45,856.14,101.49,855.91,101.58,855.72,101.73,855.57,101.92,855.48,102.15,855.44,102.39,855.42,157.67,855.46,157.91,855.55,158.14,855.7,158.33,855.89,158.48,856.12,158.58,856.36,158.61,1030.27,158.68,1030.51,158.65,1030.74,158.56,1030.93,158.41,1031.08,158.21,1031.17,157.98,1031.21,157.74,1031.23,102.46],[866.19,147.3,872.3,148.01,867.92,139.28,872.23,134.11,869.49,129.1,872.39,123.7,875.92,114.89,867.3,112.77,866.13,118.6,865.03,126.98,863.22,133.79,866.19,147.3],[879.35,152.1,885.45,152.81,882.84,139.28,885.38,134.11,882.64,129.1,885.54,123.7,887.31,110.1,880.46,107.98,877.52,118.61,878.18,126.99,876.38,133.8,879.35,152.1],[892.5,148.92,898.61,149.63,899.28,139.29,898.54,134.12,895.8,129.11,898.7,123.71,897.17,113.28,893.61,111.17,887.38,118.61,891.34,126.99,889.53,133.8,892.5,148.92],[905.66,149.89,911.76,150.6,911.14,139.29,911.69,134.13,908.95,129.11,911.85,123.71,911.63,112.33,906.77,110.22,901.84,118.62,904.49,127.0,902.69,133.81,905.66,149.89],[918.81,151.34,924.92,152.05,920.82,139.3,924.85,134.13,922.11,129.12,925.01,123.72,928.25,110.89,919.92,108.77,918.46,118.63,917.64,127.0,915.84,133.81,918.81,151.34],[931.97,147.77,938.07,148.48,934.78,139.3,938.0,134.14,935.26,129.12,938.16,123.72,940.6,114.47,933.08,112.35,930.81,118.63,930.8,127.01,929.0,133.82,931.97,147.77],[950.6,152.8,956.71,153.51,957.0,139.31,956.64,134.14,953.9,129.13,956.8,123.73,955.65,109.46,951.71,107.34,945.86,118.64,949.43,127.02,947.63,133.83,950.6,152.8],[963.76,147.3,969.86,148.01,969.86,139.32,969.79,134.15,967.05,129.14,969.95,123.74,969.1,114.96,964.86,112.85,959.31,118.64,962.59,127.02,960.79,133.83,963.76,147.3],[976.91,152.23,983.02,152.94,979.38,139.32,982.94,134.15,980.21,129.14,983.1,123.74,985.89,110.05,978.02,107.93,976.1,118.65,975.74,127.03,973.94,133.84,976.91,152.23],[990.06,148.83,996.17,149.54,992.32,139.33,996.1,134.16,993.36,129.15,996.26,123.75,999.25,113.46,991.17,111.34,989.46,118.65,988.9,127.03,987.09,133.84,990.06,148.83],[1003.22,150.07,1009.32,150.78,1009.08,139.33,1009.25,134.17,1006.51,129.15,1009.41,123.75,1008.81,112.23,1004.33,110.11,999.02,118.66,1002.05,127.04,1000.25,133.85,1003.22,150.07],[1016.37,151.25,1022.48,151.96,1022.95,139.34,1022.41,134.17,1019.67,129.16,1022.57,123.76,1021.24,111.06,1017.48,108.94,1011.45,118.66,1015.21,127.04,1013.4,133.85,1016.37,151.25],[361.03,418.97,367.14,419.67,367.58,410.77,367.07,405.6,364.33,400.59,367.23,395.19,365.93,386.2,362.15,384.09,356.14,390.09,359.87,398.47,358.06,405.28,361.03,418.97],[374.19,423.25,380.29,423.96,380.09,410.77,380.22,405.61,377.49,400.59,380.39,395.19,379.74,381.93,375.3,379.81,369.95,390.1,373.02,398.48,371.22,405.29,374.19,423.25],[387.34,420.86,393.45,421.57,389.64,410.78,393.38,405.61,390.64,400.6,393.54,395.2,396.5,384.33,388.46,382.21,386.71,390.1,386.18,398.48,384.37,405.29,387.34,420.86],[400.5,420.92,406.6,421.62,402.93,410.78,406.53,405.62,403.8,400.6,406.69,395.2,409.52,384.29,401.61,382.17,399.73,390.11,399.33,398.49,397.53,405.3,400.5,420.92],[413.65,423.23,419.76,423.94,419.71,410.79,419.69,405.62,416.95,400.61,419.85,395.21,419.05,381.98,414.77,379.87,409.25,390.11,412.49,398.49,410.68,405.31,413.65,423.23],[426.81,419.01,432.92,419.72,433.24,410.8,432.84,405.63,430.1,400.62,433.0,395.21,431.82,386.21,427.92,384.09,422.03,390.12,425.64,398.5,423.84,405.31,426.81,419.01],[445.44,424.35,451.55,425.05,448.31,410.8,451.48,405.64,448.74,400.62,451.64,395.22,454.03,380.89,446.56,378.78,444.24,390.13,444.28,398.51,442.47,405.32,445.44,424.35],[458.6,418.95,464.71,419.65,460.58,410.81,464.63,405.64,461.9,400.63,464.8,395.23,468.07,386.3,459.71,384.19,458.28,390.13,457.43,398.51,455.63,405.32,458.6,418.95],[471.75,423.4,477.86,424.11,477.18,410.81,477.79,405.65,475.05,400.63,477.95,395.23,477.78,381.86,472.87,379.74,467.99,390.14,470.59,398.52,468.78,405.33,471.75,423.4],[484.91,420.77,491.02,421.47,491.71,410.82,490.94,405.65,488.21,400.64,491.11,395.24,489.56,384.5,486.02,382.39,479.77,390.14,483.74,398.52,481.94,405.33,484.91,420.77],[498.06,421.1,504.17,421.8,501.61,410.82,504.1,405.66,501.36,400.64,504.26,395.24,505.97,384.19,499.18,382.07,496.18,390.15,496.9,398.53,495.09,405.34,498.06,421.1],[511.22,423.15,517.32,423.86,512.93,410.83,517.25,405.66,514.52,400.65,517.41,395.25,520.96,382.14,512.33,380.02,511.17,390.16,510.05,398.53,508.25,405.35,511.22,423.15],[924.81,419.2,930.92,419.9,931.36,411.0,930.85,405.83,928.11,400.82,931.01,395.42,929.71,386.43,925.92,384.32,919.92,390.32,923.65,398.7,921.84,405.51,924.81,419.2],[937.97,424.55,944.07,425.26,943.87,411.0,944.0,405.84,941.27,400.82,944.16,395.42,943.52,381.09,939.08,378.98,933.72,390.33,936.8,398.71,935.0,405.52,937.97,424.55],[951.12,419.17,957.23,419.87,953.42,411.01,957.16,405.84,954.42,400.83,957.32,395.43,960.28,386.49,952.23,384.37,950.49,390.34,949.96,398.71,948.15,405.53,951.12,419.17],[964.28,423.57,970.39,424.27,966.71,411.01,970.31,405.85,967.58,400.84,970.47,395.43,973.3,382.1,965.39,379.98,963.51,390.34,963.11,398.72,961.31,405.53,964.28,423.57],[977.43,421.01,983.54,421.72,983.49,411.02,983.47,405.85,980.73,400.84,983.63,395.44,982.82,384.66,978.54,382.54,973.03,390.34,976.27,398.72,974.46,405.54,977.43,421.01],[990.59,421.25,996.7,421.96,997.02,411.03,996.62,405.86,993.88,400.85,996.78,395.44,995.6,384.43,991.7,382.32,985.81,390.35,989.42,398.73,987.62,405.54,990.59,421.25],[1009.22,423.4,1015.33,424.1,1012.09,411.03,1015.26,405.87,1012.52,400.85,1015.42,395.45,1017.81,382.3,1010.34,380.19,1008.02,390.36,1008.06,398.74,1006.25,405.55,1009.22,423.4],[1022.38,419.3,1028.49,420.01,1024.36,411.04,1028.41,405.87,1025.68,400.86,1028.57,395.46,1031.85,386.41,1023.49,384.29,1022.06,390.37,1021.21,398.74,1019.41,405.55,1022.38,419.3],[1035.53,424.58,1041.64,425.29,1040.96,411.04,1041.57,405.88,1038.83,400.86,1041.73,395.46,1041.56,381.14,1036.65,379.02,1031.76,390.37,1034.37,398.75,1032.56,405.56,1035.53,424.58],[1048.69,419.15,1054.8,419.86,1055.49,411.05,1054.72,405.88,1051.99,400.87,1054.88,395.47,1053.34,386.58,1049.8,384.47,1043.55,390.37,1047.52,398.75,1045.72,405.57,1048.69,419.15],[1061.84,423.71,1067.95,424.42,1065.39,411.05,1067.88,405.89,1065.14,400.88,1068.04,395.47,1069.75,382.03,1062.96,379.92,1059.96,390.38,1060.68,398.76,1058.87,405.57,1061.84,423.71],[1075.0,420.92,1081.11,421.62,1076.71,411.06,1081.03,405.89,1078.3,400.88,1081.19,395.48,1084.74,384.84,1076.11,382.72,1074.95,390.39,1073.83,398.76,1072.03,405.58,1075.0,420.92],[360.92,673.46,367.02,674.16,363.16,665.26,366.95,660.09,364.21,655.08,367.11,649.68,370.13,640.69,362.03,638.58,360.34,644.58,359.75,652.96,357.95,659.77,360.92,673.46],[374.07,677.74,380.18,678.45,376.57,665.26,380.11,660.1,377.37,655.08,380.27,649.68,383.03,636.42,375.19,634.3,373.24,644.59,372.91,652.97,371.1,659.78,374.07,677.74],[387.23,675.36,393.33,676.06,393.35,665.27,393.26,660.1,390.52,655.09,393.42,649.69,392.55,638.82,388.34,636.7,382.76,644.59,386.06,652.97,384.26,659.78,387.23,675.36],[400.38,675.41,406.49,676.11,406.76,665.28,406.42,660.11,403.68,655.09,406.58,649.69,405.45,638.77,401.5,636.66,395.66,644.6,399.22,652.98,397.41,659.79,400.38,675.41],[413.54,677.72,419.64,678.43,416.33,665.28,419.57,660.11,416.84,655.1,419.74,649.7,422.2,636.47,414.65,634.36,412.41,644.6,412.37,652.98,410.57,659.8,413.54,677.72],[426.69,673.51,432.8,674.21,428.72,665.28,432.73,660.12,429.99,655.11,432.89,649.7,436.12,640.7,427.81,638.58,426.33,644.61,425.53,652.99,423.72,659.8,426.69,673.51],[445.33,678.84,451.44,679.54,450.84,665.29,451.37,660.13,448.63,655.11,451.53,649.71,451.27,635.38,446.44,633.27,441.48,644.62,444.16,653.0,442.36,659.81,445.33,678.84],[458.49,673.44,464.59,674.14,465.25,665.3,464.52,660.13,461.78,655.12,464.68,649.72,463.17,640.79,459.6,638.68,453.38,644.62,457.32,653.0,455.52,659.81,458.49,673.44],[471.64,677.89,477.75,678.6,475.1,665.3,477.68,660.14,474.94,655.12,477.84,649.72,479.63,636.35,472.75,634.23,469.84,644.63,470.48,653.01,468.67,659.82,471.64,677.89],[484.8,675.26,490.9,675.96,486.53,665.31,490.83,660.14,488.09,655.13,490.99,649.73,494.51,639.0,485.91,636.88,484.72,644.63,483.63,653.01,481.83,659.82,484.8,675.26],[497.95,675.59,504.06,676.29,502.75,665.31,503.99,660.15,501.25,655.13,504.15,649.73,504.61,638.68,499.06,636.56,494.82,644.64,496.79,653.02,494.98,659.83,497.95,675.59],[511.11,677.65,517.21,678.35,518.06,665.32,517.14,660.15,514.4,655.14,517.3,649.74,515.6,636.63,512.22,634.51,505.81,644.64,509.94,653.02,508.14,659.84,511.11,677.65],[924.72,673.69,930.83,674.39,926.96,665.49,930.75,660.32,928.01,655.31,930.91,649.91,933.93,640.93,925.83,638.81,924.14,644.81,923.55,653.19,921.75,660.0,924.72,673.69],[937.87,679.04,943.98,679.75,940.37,665.49,943.91,660.33,941.17,655.31,944.07,649.91,946.83,635.58,938.98,633.47,937.04,644.82,936.71,653.2,934.9,660.01,937.87,679.04],[951.03,673.66,957.14,674.37,957.15,665.5,957.06,660.33,954.32,655.32,957.22,649.92,956.35,640.97,952.14,638.86,946.56,644.82,949.86,653.2,948.06,660.02,951.03,673.66],[964.18,678.06,970.29,678.76,970.57,665.51,970.22,660.34,967.48,655.33,970.38,649.92,969.25,636.59,965.29,634.47,959.46,644.83,963.02,653.21,961.21,660.02,964.18,678.06],[977.34,675.5,983.45,676.21,980.13,665.51,983.37,660.34,980.63,655.33,983.53,649.93,986.0,639.15,978.45,637.03,976.21,644.84,976.17,653.21,974.37,660.03,977.34,675.5],[990.49,675.74,996.6,676.45,992.52,665.52,996.53,660.35,993.79,655.34,996.69,649.93,999.92,638.93,991.6,636.81,990.13,644.84,989.33,653.22,987.52,660.03,990.49,675.74],[1009.13,677.89,1015.24,678.6,1014.64,665.52,1015.17,660.36,1012.43,655.34,1015.33,649.94,1015.07,636.79,1010.24,634.68,1005.28,644.85,1007.96,653.23,1006.16,660.04,1009.13,677.89],[1022.29,673.79,1028.39,674.5,1029.05,665.53,1028.32,660.36,1025.58,655.35,1028.48,649.95,1026.97,640.9,1023.4,638.78,1017.18,644.85,1021.12,653.23,1019.32,660.04,1022.29,673.79],[1035.44,679.07,1041.55,679.78,1038.9,665.53,1041.48,660.37,1038.74,655.35,1041.64,649.95,1043.43,635.63,1036.55,633.51,1033.64,644.86,1034.27,653.24,1032.47,660.05,1035.44,679.07],[1048.6,673.64,1054.7,674.35,1050.33,665.54,1054.63,660.37,1051.89,655.36,1054.79,649.96,1058.31,641.07,1049.71,638.95,1048.52,644.87,1047.43,653.24,1045.63,660.06,1048.6,673.64],[1061.75,678.2,1067.86,678.91,1066.55,665.55,1067.79,660.38,1065.05,655.37,1067.95,649.96,1068.41,636.52,1062.86,634.4,1058.61,644.87,1060.59,653.25,1058.78,660.06,1061.75,678.2],[1074.91,675.41,1081.01,676.12,1081.86,665.55,1080.94,660.38,1078.2,655.37,1081.1,649.97,1079.4,639.33,1076.02,637.21,1069.61,644.87,1073.74,653.25,1071.94,660.07,1074.91,675.41],[1132.89,142.67,1132.72,140.58,1132.23,138.53,1131.43,136.59,1130.33,134.8,1128.97,133.2,1127.37,131.84,1125.58,130.74,1123.64,129.93,1121.6,129.44,1119.5,129.28,1117.41,129.44,1115.36,129.93,1113.42,130.73,1111.63,131.83,1110.03,133.2,1108.67,134.79,1107.57,136.58,1106.76,138.52,1106.27,140.57,1106.11,142.66,1106.27,144.76,1106.76,146.8,1107.56,148.74,1108.66,150.53,1110.02,152.13,1111.62,153.5,1113.41,154.59,1115.35,155.4,1117.4,155.89,1119.49,156.06,1121.59,155.89,1123.63,155.4,1125.57,154.6,1127.36,153.5,1128.96,152.14,1130.33,150.54,1131.42,148.75,1132.23,146.81,1132.72,144.77,1132.89,142.67],[1041.15,262.43,1144.51,262.47],[1242.51,142.72,1242.34,140.62,1241.85,138.58,1241.05,136.64,1239.95,134.85,1238.59,133.25,1236.99,131.88,1235.2,130.78,1233.26,129.98,1231.21,129.49,1229.12,129.32,1227.03,129.49,1224.98,129.98,1223.04,130.78,1221.25,131.88,1219.65,133.24,1218.29,134.84,1217.19,136.63,1216.38,138.57,1215.89,140.61,1215.73,142.71,1215.89,144.8,1216.38,146.84,1217.18,148.78,1218.28,150.58,1219.65,152.17,1221.24,153.54,1223.03,154.64,1224.97,155.44,1227.02,155.93,1229.11,156.1,1231.21,155.94,1233.25,155.45,1235.19,154.64,1236.98,153.55,1238.58,152.18,1239.95,150.59,1241.04,148.79,1241.85,146.85,1242.34,144.81,1242.51,142.72],[1150.77,262.47,1254.13,262.52],[1111.15,296.89,1111.15,289.79,1115.41,289.79,1115.41,296.89],[1118.04,296.89,1118.04,289.79,1120.88,289.79,1121.59,290.5,1122.3,291.21,1122.3,291.92,1120.88,293.34,1118.04,293.34],[1124.93,289.79,1124.93,296.9,1129.2,289.79,1129.2,296.9],[1131.82,296.9,1131.83,289.79,1133.96,294.06,1136.09,289.8,1136.09,296.9],[1142.98,289.8,1138.72,289.8,1138.72,296.9,1142.98,296.9],[1138.72,293.35,1142.27,293.35],[1145.61,296.9,1145.61,289.8,1148.45,289.8,1149.16,290.51,1149.87,291.22,1149.87,291.93,1148.45,293.35,1145.61,293.35],[1153.92,289.8,1155.35,289.8,1156.06,290.51,1156.77,291.23,1156.76,295.49,1156.05,296.2,1155.34,296.91,1153.92,296.91,1153.21,296.2,1152.5,295.49,1152.5,291.22,1153.21,290.51,1153.92,289.8],[1159.4,289.81,1159.39,291.94,1160.1,292.65,1160.82,293.36,1163.66,293.36],[1163.66,289.81,1163.66,296.91],[1166.29,289.81,1166.29,296.91],[1166.29,293.36,1170.55,293.36],[1170.55,289.81,1170.55,296.91],[1173.18,289.81,1173.18,293.36,1173.18,296.92],[1173.18,293.36,1176.02,293.36,1176.73,294.08,1176.73,295.5,1176.02,296.92,1173.18,296.92],[1178.15,289.81,1178.15,296.92],[1184.34,289.82,1180.07,289.81,1180.07,296.92,1184.33,296.92],[1180.07,293.37,1183.62,293.37],[658.32,126.82,658.33,97.07],[720.17,126.84,720.18,97.09],[782.03,126.87,782.04,97.12],[836.98,254.79,836.09,247.98,833.46,241.64,829.29,236.18,823.84,232.0,817.49,229.37,810.69,228.47,629.58,228.4,622.77,229.29,616.42,231.92,610.97,236.1,606.79,241.54,604.15,247.89,603.26,254.69,603.25,258.84,604.15,265.65,606.77,272.0,610.95,277.45,616.4,281.63,622.74,284.26,629.55,285.16,810.66,285.24,817.47,284.34,823.82,281.72,829.27,277.54,833.45,272.09,836.08,265.75,836.98,258.94,836.98,254.79],[702.1,314.22,702.09,322.25],[706.92,314.22,702.09,318.23,706.91,322.25],[709.89,322.25,712.3,314.22,714.71,322.26],[710.69,318.24,713.91,318.24],[722.51,315.83,721.7,315.03,720.9,314.22,719.29,314.22,718.49,315.03,717.68,315.83,717.68,320.65,718.49,321.45,719.29,322.26,720.9,322.26,721.7,321.46,722.5,320.65],[730.3,315.83,729.5,315.03,728.69,314.23,727.09,314.23,726.28,315.03,725.48,315.83,725.48,320.65,726.28,321.46,727.08,322.26,728.69,322.26,729.49,321.46,730.3,320.66],[733.27,322.26,735.68,314.23,738.09,322.27],[734.08,318.25,737.29,318.25],[186.44,379.53,231.23,379.55],[186.46,321.59,231.25,321.61],[206.73,360.59,206.23,359.3,204.84,358.26,202.83,357.69,200.6,357.69,198.59,358.26,197.2,359.29,196.7,360.59,197.2,361.88,198.59,362.91,200.6,363.49,202.83,363.49,204.84,362.92,206.23,361.88,206.73,360.59],[206.74,340.54,206.24,339.25,204.85,338.22,202.84,337.64,200.61,337.64,198.6,338.22,197.21,339.25,196.71,340.54,197.21,341.83,198.6,342.87,200.61,343.44,202.84,343.44,204.85,342.87,206.24,341.84,206.74,340.54],[186.35,559.63,231.14,559.65],[186.38,501.68,231.17,501.7],[206.61,598.63,206.12,597.34,204.73,596.31,202.72,595.73,200.49,595.73,198.48,596.3,197.09,597.34,196.59,598.63,197.08,599.92,198.47,600.96,200.48,601.53,202.71,601.53,204.72,600.96,206.12,599.92,206.61,598.63],[206.62,578.59,206.13,577.3,204.74,576.26,202.73,575.68,200.5,575.68,198.49,576.26,197.1,577.29,196.6,578.58,197.09,579.87,198.48,580.91,200.49,581.48,202.72,581.49,204.73,580.91,206.12,579.88,206.62,578.59],[206.67,482.74,206.17,481.45,204.78,480.41,202.77,479.84,200.54,479.84,198.53,480.41,197.14,481.45,196.64,482.74,197.14,484.03,198.53,485.06,200.54,485.64,202.77,485.64,204.78,485.07,206.17,484.03,206.67,482.74],[206.68,462.7,206.18,461.4,204.79,460.37,202.78,459.79,200.55,459.79,198.54,460.37,197.15,461.4,196.65,462.69,197.15,463.98,198.54,465.02,200.55,465.59,202.78,465.6,204.79,465.02,206.18,463.99,206.68,462.7],[186.26,739.73,231.05,739.75],[186.29,681.79,231.08,681.8],[206.55,720.79,206.06,719.5,204.67,718.47,202.66,717.89,200.43,717.89,198.42,718.46,197.03,719.5,196.53,720.79,197.03,722.08,198.42,723.12,200.43,723.69,202.66,723.69,204.67,723.12,206.06,722.08,206.55,720.79],[206.56,700.75,206.07,699.45,204.68,698.42,202.67,697.84,200.44,697.84,198.43,698.42,197.04,699.45,196.54,700.74,197.04,702.03,198.43,703.07,200.44,703.64,202.67,703.64,204.68,703.07,206.07,702.04,206.56,700.75],[270.56,564.24,263.37,562.08,270.56,559.93],[266.96,563.52,266.96,560.65],[263.37,557.27,270.56,557.27],[263.37,552.95,266.97,557.27,270.56,552.96],[264.81,545.98,264.09,546.7,263.38,547.42,263.37,548.85,264.09,549.57,264.81,550.29,269.13,550.29,269.85,549.58,270.57,548.86,270.57,547.42,269.85,546.7,269.13,545.98],[263.38,539.0,263.38,543.32,270.57,543.32,270.57,539.01],[266.97,543.32,266.97,539.72],[264.82,532.03,264.1,532.75,263.38,533.47,263.38,534.91,264.1,535.62,264.82,536.34,269.13,536.35,269.85,535.63,270.57,534.91,270.57,533.47,269.85,532.75,269.13,532.03],[264.82,525.06,264.1,525.77,263.39,526.49,263.38,527.93,264.1,528.65,264.82,529.37,269.14,529.37,269.86,528.65,270.57,527.93,270.58,526.5,269.86,525.78,269.14,525.06],[263.39,522.39,268.42,520.24],[263.39,518.08,270.58,521.68],[270.58,515.42,263.39,513.26,270.58,511.11],[266.99,514.7,266.99,511.83],[270.58,508.45,263.39,508.45,263.4,505.57,264.11,504.85,264.83,504.13,265.55,504.13,266.99,505.57,266.99,508.45],[263.4,501.47,266.99,501.47,270.59,501.47],[266.99,501.47,266.99,498.6,267.71,497.88,269.15,497.88,270.59,498.6,270.59,501.47],[263.4,496.44,270.59,496.44],[410.35,797.78,409.96,792.79,408.79,787.93,406.88,783.3,404.27,779.04,401.03,775.23,397.22,771.99,392.96,769.37,388.34,767.45,383.48,766.28,378.49,765.89,373.51,766.28,368.64,767.45,364.02,769.36,359.76,771.97,355.95,775.22,352.7,779.02,350.09,783.28,348.17,787.9,347.0,792.76,346.61,797.75,347.0,802.74,348.16,807.6,350.08,812.22,352.69,816.49,355.93,820.29,359.73,823.54,364.0,826.16,368.62,828.07,373.48,829.24,378.46,829.64,383.45,829.24,388.31,828.08,392.94,826.17,397.2,823.56,401.0,820.31,404.25,816.51,406.87,812.24,408.79,807.62,409.96,802.76,410.35,797.78],[372.76,797.76,384.2,797.77],[378.48,803.48,378.48,792.05],[494.13,807.21,493.82,803.14,492.87,799.17,491.31,795.4,489.18,791.92,486.53,788.82,483.43,786.17,479.95,784.04,476.18,782.47,472.21,781.52,468.15,781.2,464.08,781.52,460.11,782.47,456.34,784.03,452.86,786.16,449.76,788.81,447.11,791.91,444.98,795.38,443.41,799.15,442.46,803.12,442.14,807.19,442.46,811.25,443.41,815.22,444.97,818.99,447.1,822.47,449.74,825.57,452.85,828.22,456.32,830.36,460.09,831.92,464.06,832.87,468.12,833.2,472.19,832.88,476.16,831.93,479.93,830.37,483.41,828.24,486.51,825.59,489.16,822.49,491.3,819.01,492.86,815.24,493.81,811.27,494.13,807.21],[462.42,807.19,473.85,807.2],[468.13,812.91,468.14,801.48],[308.1,242.79,323.88,246.71,339.49,247.81,353.21,242.81,338.55,235.44,322.47,237.0,308.1,242.79,339.96,241.08],[307.76,241.6,316.04,240.94,323.58,237.4,326.99,229.26,316.48,227.26,310.16,233.18,307.76,241.6,320.16,231.6],[306.82,240.8,316.85,228.27,324.26,214.71,325.34,200.31,312.62,210.42,307.44,225.51,306.82,240.8,318.33,211.49],[305.6,240.62,308.38,232.38,308.23,223.67,302.2,216.87,296.06,225.95,298.88,234.54,305.6,240.62,301.53,224.37],[304.48,241.13,297.67,227.29,288.77,215.34,276.44,208.74,280.01,224.11,291.21,234.67,304.48,241.13,283.39,219.4],[303.81,242.17,296.68,235.99,288.01,232.3,278.7,234.79,285.06,244.33,294.75,245.55,303.81,242.17,285.84,238.68],[303.81,243.41,289.34,243.57,275.59,246.46,265.19,254.73,279.89,258.09,293.29,252.53,303.81,243.41,277.08,253.04],[304.48,244.45,295.15,249.22,287.55,256.31,285.38,266.46,297.31,263.94,303.1,254.87,304.48,244.45,292.43,260.96],[305.6,244.96,299.91,256.96,296.98,269.6,300.32,281.56,309.34,270.59,309.69,257.19,305.6,244.96,303.59,270.95],[306.82,244.78,307.84,256.44,311.6,267.35,320.35,274.45,322.57,261.58,316.24,251.46,306.82,244.78,317.88,264.87],[307.76,243.98,315.17,253.4,324.45,260.67,335.84,262.04,330.55,249.88,319.52,244.66,307.76,243.98,328.4,255.2],[1179.96,787.72,1195.84,784.23,1210.32,778.29,1220.38,767.71,1203.98,767.62,1190.26,776.16,1179.96,787.72,1207.75,772.04],[1179.12,786.81,1186.25,782.54,1191.44,776.02,1190.87,767.21,1180.57,770.08,1177.53,778.19,1179.12,786.81,1185.79,772.34],[1177.93,786.5,1181.36,770.83,1181.97,755.38,1176.54,742.0,1169.63,756.7,1171.69,772.53,1177.93,786.5,1175.22,755.12],[1176.75,786.89,1175.58,778.27,1171.59,770.53,1163.15,767.11,1161.69,777.97,1168.03,784.42,1176.75,786.89,1165.89,774.13],[1175.97,787.84,1163.73,778.46,1150.45,771.7,1136.46,771.27,1146.49,783.46,1161.22,787.94,1175.97,787.84,1147.43,777.74],[1175.84,789.07,1166.7,786.7,1157.3,787.24,1150.06,793.6,1160.0,799.33,1169.22,796.12,1175.84,789.07,1158.18,793.92],[1176.39,790.18,1163.49,796.75,1152.46,805.44,1146.81,817.47,1161.47,813.96,1171.01,803.02,1176.39,790.18,1156.71,810.68],[1177.44,790.81,1171.21,799.23,1167.55,808.96,1170.11,819.02,1179.68,811.47,1180.85,800.77,1177.44,790.81,1173.99,810.96],[1178.68,790.78,1178.91,804.06,1181.9,816.68,1190.2,825.92,1193.41,812.09,1187.77,799.92,1178.68,790.78,1188.42,814.96],[1179.7,790.08,1185.79,800.07,1194.0,808.17,1204.99,810.65,1201.27,798.13,1191.1,791.88,1179.7,790.08,1198.52,803.17],[1180.18,788.94,1191.0,794.09,1202.55,796.49,1213.37,792.66,1203.22,784.11,1191.02,784.32,1180.18,788.94,1203.66,789.84],[704.95,854.63,704.96,846.13,708.36,846.13,709.21,846.98,709.21,848.68,709.21,849.53,708.36,850.38,704.96,850.38],[704.96,850.38,708.36,850.38,709.21,851.23,710.06,852.93,709.2,853.78,708.35,854.63,704.95,854.63],[713.2,846.13,718.3,854.64],[713.2,854.64,718.3,846.14],[723.15,846.14,724.85,846.14,725.7,846.99,726.55,847.84,726.55,852.94,725.7,853.79,724.85,854.64,723.15,854.64,722.3,853.79,721.45,852.94,721.45,847.84,722.3,846.99,723.15,846.14],[729.69,853.79,729.69,855.49],[729.69,853.79,730.54,853.79,731.4,846.14,733.95,846.14,734.79,853.79,735.65,853.79,735.64,855.5],[729.69,853.79,735.65,853.79]],"red":[[625.88,876.62,625.89,860.95],[813.85,876.69,813.85,861.03],[739.3,267.76,751.05,267.76],[886.49,560.71,886.23,551.37,885.45,542.07,884.15,532.82,882.33,523.66,880.0,514.61,877.17,505.71,873.84,496.99,870.03,488.46,865.75,480.16,861.01,472.12,855.82,464.35,850.21,456.88,844.19,449.75,837.77,442.96,830.99,436.54,823.86,430.51,816.4,424.89,808.63,419.7,800.59,414.95,792.29,410.66,783.77,406.84,775.05,403.51,766.15,400.67,757.11,398.33,747.95,396.51,738.7,395.2,729.4,394.41,720.06,394.14,710.73,394.4,701.42,395.18,692.17,396.49,683.01,398.3,673.97,400.63,665.07,403.47,656.34,406.79,647.82,410.6,639.52,414.89,631.47,419.63,623.7,424.81,616.24,430.43,609.1,436.45,602.31,442.86,595.89,449.64,589.87,456.78,584.25,464.24,579.06,472.0,574.31,480.04,570.02,488.34,566.2,496.86,562.86,505.58,560.02,514.48,557.69,523.52,555.86,532.68,554.55,541.93,553.76,551.24,553.5,560.57,553.76,569.91,554.54,579.21,555.84,588.46,557.66,597.62,559.99,606.67,562.82,615.57,566.14,624.29,569.96,632.82,574.24,641.12,578.98,649.17,584.17,656.93,589.78,664.4,595.8,671.54,602.21,678.33,609.0,684.74,616.13,690.77,623.59,696.39,631.35,701.58,639.4,706.33,647.69,710.62,656.21,714.44,664.94,717.78,673.84,720.62,682.88,722.95,692.04,724.78,701.28,726.09,710.59,726.88,719.93,727.14,729.26,726.88,738.57,726.1,747.82,724.8,756.98,722.98,766.02,720.65,774.92,717.82,783.65,714.49,792.17,710.68,800.47,706.4,808.52,701.66,816.29,696.47,823.75,690.86,830.89,684.84,837.68,678.42,844.1,671.64,850.13,664.5,855.75,657.04,860.94,649.28,865.69,641.24,869.97,632.94,873.79,624.42,877.13,615.7,879.97,606.8,882.3,597.76,884.13,588.6,885.44,579.35,886.23,570.04,886.49,560.71],[160.59,88.2,183.45,88.21],[172.02,99.64,172.03,76.77],[1256.92,88.65,1279.79,88.66],[1268.35,100.09,1268.36,77.22],[160.21,871.34,183.08,871.35],[171.64,882.78,171.65,859.91],[1256.66,871.78,1279.53,871.79],[1268.09,883.22,1268.1,860.35],[719.89,826.92,719.92,744.69],[705.19,764.89,719.92,742.49,734.63,764.9]]}},"letters":{"inter":{"3":["M639 -20Q475 -20 347 36Q219 93 146 193Q73 293 71 424H396Q398 371 431 331Q463 291 518 268Q572 246 641 246Q711 246 765 271Q819 296 849 340Q880 384 880 441Q880 500 847 545Q815 590 755 615Q695 640 612 640H472V877H612Q682 877 736 902Q789 926 820 969Q850 1012 850 1069Q850 1124 824 1166Q798 1207 752 1230Q705 1253 643 1253Q579 1253 527 1231Q475 1208 443 1168Q412 1127 411 1071H100Q102 1200 173 1299Q244 1398 367 1454Q490 1510 644 1510Q799 1510 916 1454Q1033 1398 1098 1303Q1163 1207 1163 1089Q1163 964 1084 881Q1005 797 879 775V765Q1045 743 1131 651Q1217 558 1217 419Q1217 292 1143 192Q1069 93 939 36Q808 -20 639 -20Z",7342,2048],"?":["M358 460V485Q358 612 380 684Q402 757 444 800Q487 843 547 881Q614 924 660 974Q705 1024 705 1094Q705 1143 682 1179Q659 1215 620 1235Q580 1256 533 1256Q486 1256 445 1235Q404 1215 378 1176Q351 1136 349 1078H46Q47 1225 114 1321Q180 1416 291 1463Q401 1510 534 1510Q680 1510 793 1463Q905 1415 969 1325Q1033 1235 1033 1106Q1033 978 971 893Q909 808 806 747Q750 713 713 679Q675 645 658 600Q640 554 640 485V460ZM500 -20Q418 -20 367 28Q316 77 316 155Q316 233 367 281Q418 329 500 329Q582 329 633 281Q684 233 684 155Q684 77 633 28Q582 -20 500 -20Z",5306,2048],"D":["M627 0H237V278H612Q750 278 844 326Q938 374 985 477Q1033 581 1033 745Q1033 910 985 1013Q938 1116 844 1164Q749 1212 612 1212H230V1490H630Q855 1490 1018 1401Q1180 1311 1268 1145Q1356 978 1356 745Q1356 513 1268 346Q1180 179 1017 89Q854 0 627 0ZM417 1490V0H94V1490Z",9539,2048],"К":["M996 0 504 632H417V0H94V1490H417V898H500L968 1490H1371L791 770L1399 0Z",7798,2048],"Н":["M94 0V1490H417V878H1046V1490H1369V0H1046V612H417V0Z",7979,2048],"О":["M769 -20Q571 -20 412 70Q253 160 161 330Q69 501 69 744Q69 988 161 1160Q253 1331 412 1421Q571 1510 769 1510Q968 1510 1126 1421Q1285 1331 1377 1160Q1469 988 1469 744Q1469 501 1377 330Q1285 159 1126 69Q968 -20 769 -20ZM769 266Q883 266 966 321Q1049 376 1095 483Q1140 589 1140 744Q1140 900 1095 1007Q1049 1114 966 1169Q883 1224 769 1224Q657 1224 573 1169Q490 1114 444 1007Q398 900 398 744Q398 589 444 483Q490 376 573 321Q657 266 769 266Z",7414,2048],"Р":["M94 0V1490H686Q855 1490 975 1425Q1095 1361 1159 1246Q1223 1131 1223 982Q1223 833 1158 719Q1093 606 971 542Q849 479 678 479H302V737H623Q712 737 771 768Q830 799 859 855Q888 910 888 982Q888 1056 859 1111Q830 1165 771 1195Q712 1225 622 1225H417V0Z",7284,2048],"Т":["M38 1224V1490H1269V1224H814V0H494V1224Z",5441,2048],"а":["M407 -21Q301 -21 217 16Q132 54 85 128Q37 201 37 312Q37 405 70 468Q104 531 163 570Q221 609 296 630Q372 650 455 658Q552 667 611 676Q670 685 697 703Q724 722 724 757V762Q724 828 682 864Q640 901 564 901Q483 901 434 865Q386 830 371 775L76 796Q97 898 160 973Q223 1049 326 1090Q428 1132 565 1132Q661 1132 747 1110Q833 1087 900 1041Q967 995 1005 924Q1043 852 1043 755V0H741V156H733Q705 103 660 63Q615 23 552 1Q489 -21 407 -21ZM500 197Q566 197 617 224Q668 250 698 296Q727 341 727 399V515Q713 506 688 498Q663 491 633 485Q603 479 573 474Q543 470 518 466Q464 458 424 441Q384 423 362 394Q341 366 341 323Q341 261 385 229Q430 197 500 197Z",6371,2048],"б":["M1021 1527 1117 1318Q1070 1280 1013 1261Q956 1243 877 1236Q797 1230 682 1229Q552 1227 470 1188Q389 1149 347 1064Q304 980 290 843H302Q351 945 442 1001Q533 1058 668 1058Q811 1058 919 995Q1026 932 1086 816Q1146 699 1145 536Q1146 366 1079 241Q1013 115 890 47Q767 -21 596 -21Q340 -21 193 138Q45 298 44 602V691Q45 1097 204 1292Q363 1487 672 1490Q755 1491 821 1491Q888 1490 938 1497Q988 1504 1021 1527ZM598 223Q667 224 717 260Q767 297 794 364Q822 431 821 525Q822 619 794 684Q767 750 717 784Q667 818 596 818Q544 818 502 798Q460 779 431 741Q401 704 386 649Q371 595 370 525Q369 386 430 305Q491 224 598 223Z",7686,2048],"в":["M90 0V1118H566Q775 1117 896 1039Q1017 960 1017 815Q1017 725 949 664Q881 604 759 582Q862 575 934 537Q1005 498 1043 438Q1081 378 1081 305Q1081 210 1029 141Q977 72 879 36Q781 0 640 0ZM386 237H640Q703 237 739 267Q775 297 774 350Q775 407 739 441Q703 474 640 474H386ZM386 658H574Q641 658 679 687Q717 717 717 767Q717 818 676 846Q636 874 566 874H386Z",6356,2048],"г":["M858 1118V868H398V0H90V1118Z",3773,2048],"д":["M3 -328V251H88Q125 273 149 325Q172 376 186 446Q200 517 209 597Q217 677 223 756L252 1118H1119V251H1292V-328H988V0H314V-328ZM405 251H819V874H522L512 756Q500 577 477 453Q454 329 405 251Z",7965,2048],"е":["M601 -21Q429 -21 303 48Q178 118 111 247Q44 376 44 554Q44 726 111 857Q178 987 300 1059Q422 1132 587 1132Q699 1132 796 1096Q892 1061 965 989Q1037 918 1077 812Q1117 706 1117 564V478H168V672H963L814 623Q814 707 789 768Q763 829 713 862Q663 896 589 896Q515 896 464 862Q412 828 385 769Q359 711 359 634V496Q359 408 389 345Q420 282 476 248Q532 214 606 214Q657 214 698 229Q739 243 769 272Q799 300 814 341L1108 323Q1086 219 1020 141Q953 64 847 21Q741 -21 601 -21Z",7439,2048],"з":["M65 319H372Q376 264 422 233Q468 201 541 202Q615 201 664 236Q714 271 714 336Q714 376 695 405Q675 434 640 451Q605 468 558 467H399V674H558Q627 674 665 707Q704 739 704 788Q704 844 665 878Q625 912 558 911Q492 912 448 881Q404 851 402 804H95Q96 905 156 979Q215 1052 317 1092Q419 1132 544 1132Q682 1132 782 1094Q882 1056 936 985Q991 915 990 816Q991 728 932 668Q873 608 767 583V571Q835 567 893 535Q950 502 984 445Q1018 388 1018 309Q1018 206 956 132Q895 58 788 18Q681 -21 542 -21Q407 -21 300 18Q194 57 131 133Q69 209 65 319Z",5779,2048],"и":["M393 419 786 1118H1099V0H796V700L403 0H90V1118H393Z",6473,2048],"к":["M90 0V1118H408V687H494L791 1118H1164L773 561L1168 0H790L521 391H408V0Z",5892,2048],"л":["M25 0 24 251H60Q113 252 146 286Q179 321 196 403Q214 484 219 622L238 1118H1094V0H790V868H524L506 530Q498 390 471 289Q443 188 395 124Q346 60 278 30Q209 0 120 0Z",5815,2048],"м":["M752 350 1049 1118H1290L858 0H647L225 1118H465ZM393 1118V0H90V1118ZM1128 0V1118H1427V0Z",10407,2048],"н":["M868 685V437H287V685ZM393 1118V0H90V1118ZM1066 1118V0H765V1118Z",7338,2048],"о":["M597 -21Q426 -21 302 51Q178 123 111 253Q44 383 44 555Q44 728 111 858Q178 987 302 1060Q426 1132 597 1132Q768 1132 892 1060Q1016 987 1082 858Q1149 728 1149 555Q1149 383 1082 253Q1016 123 892 51Q768 -21 597 -21ZM598 226Q673 226 723 268Q774 311 799 385Q825 460 825 556Q825 653 799 727Q774 801 723 843Q673 885 598 885Q523 885 472 843Q420 801 395 727Q369 653 369 556Q369 460 395 385Q420 311 472 268Q523 226 598 226Z",5407,2048],"п":["M90 0V1118H1072V0H769V868H389V0Z",5939,2048],"р":["M90 -418V1118H403V928H417Q438 975 477 1023Q516 1070 579 1101Q642 1132 734 1132Q856 1132 958 1069Q1061 1006 1123 878Q1185 751 1185 557Q1185 370 1125 242Q1065 114 962 48Q860 -18 733 -18Q644 -18 581 12Q519 42 479 87Q438 132 417 180H408V-418ZM630 235Q704 235 755 276Q805 317 832 390Q858 463 858 558Q858 654 832 726Q806 798 755 839Q705 879 630 879Q557 879 506 840Q455 801 428 729Q401 656 401 558Q401 461 428 388Q455 316 506 275Q558 235 630 235Z",7194,2048],"с":["M597 -21Q424 -21 300 52Q176 125 110 255Q44 384 44 555Q44 726 111 856Q178 986 301 1059Q425 1132 596 1132Q744 1132 855 1078Q966 1025 1030 927Q1094 830 1099 699H799Q791 755 766 797Q740 839 698 862Q657 885 600 885Q530 885 479 847Q427 809 398 736Q369 663 369 558Q369 453 397 379Q426 304 478 265Q530 226 600 226Q679 226 733 276Q787 327 799 416H1099Q1093 285 1030 187Q968 88 858 33Q747 -21 597 -21Z",5397,2048],"т":["M31 868V1118H1049V868H691V0H387V868Z",4273,2048],"у":["M285 -418Q225 -419 173 -410Q120 -401 85 -386L157 -149L167 -152Q244 -175 300 -163Q355 -152 383 -79L399 -34L0 1118H335L561 302H573L801 1118H1138L707 -118Q676 -209 622 -276Q569 -344 486 -381Q404 -418 285 -418Z",6234,2048],"ш":["M90 1118H393V251H701V1118H1005V251H1313V1118H1618V0H90Z",8761,2048],"ы":["M286 777H622Q845 778 970 672Q1095 565 1096 387Q1096 271 1039 184Q982 97 876 48Q770 0 622 0H90V1118H393V250H622Q697 250 746 287Q795 325 796 385Q795 449 746 489Q697 529 622 528H286ZM1212 0V1118H1531V0Z",8726,2048],"ь":["M286 777H622Q845 778 970 672Q1095 565 1096 387Q1096 271 1039 184Q982 97 876 48Q770 0 622 0H90V1118H393V250H622Q697 250 746 287Q795 325 796 385Q795 449 746 489Q697 529 622 528H286Z",5853,2048],"я":["M742 0V869H539Q454 868 411 829Q368 790 369 739Q368 686 410 649Q453 612 537 611H850V400H537Q391 400 285 444Q179 487 122 566Q64 645 65 749Q64 858 122 941Q179 1024 286 1071Q393 1118 539 1118H1040V0ZM35 0 345 584H649L338 0Z",7568,2048]}},"sourceSize":[2083,755],"structure":[[1,2,378,38,377,0],[0,29,100,41,108,44,112,54,114,648,112,660,103,665,0,685],[136,602,135,248,360,251,361,559],[376,0,381,558],[378,102,519,120,520,268,379,265],[561,125,675,138,676,270,563,268,561,125],[381,313,769,302,769,314,381,326],[381,390,769,360,769,371,381,403],[381,455,768,420,768,430,381,467],[382,532,567,505],[379,543,431,548,566,516],[718,0,986,66,1051,64,1110,81,1111,101,1199,122,1308,118,1309,158],[1308,126,1716,113,1910,105,1910,430],[1310,151,1497,146,1496,360],[1517,357,1517,151,1687,146,1690,326],[1713,336,1713,145,1910,140],[1726,336,1726,155,1903,152,1905,405,1804,405],[1727,211,1752,211],[1782,210,1846,209],[1874,208,1903,208],[1728,219,1754,219],[1778,218,1845,218],[1870,217,1904,217],[1780,154,1781,211],[1841,154,1842,209],[1910,446,1983,449,1982,20,2003,19],[2007,0,2006,601,2045,705],[2040,0,2044,719,2064,755],[1308,362,1308,157,1490,152,1490,361],[1308,219,1360,217],[1383,217,1432,216],[1453,215,1491,215],[1308,226,1361,225],[1385,225,1432,224],[1453,224,1490,223],[1337,157,1337,218],[1386,155,1387,216],[1439,154,1440,215],[1530,356,1531,218,1677,216,1678,328],[1530,210,1678,208],[1544,210,1549,199,1557,188,1569,179,1580,173,1592,170,1605,169,1619,170,1632,174,1645,180,1654,188,1662,200,1666,209],[1530,154,1530,345],[785,137,827,141,910,138,911,246],[911,150,966,148,967,362],[968,160,988,163,1054,161,1057,351],[1056,177,1119,186,1120,337],[1120,183,1174,180,1175,337],[1176,185,1203,185,1204,332],[1205,193,1252,193,1255,337],[699,305,698,122,783,120,785,474],[770,304,770,131,705,134,705,304],[703,187,788,187],[790,191,869,193],[915,208,1015,206],[875,249,946,249],[876,280,947,280],[876,317,949,316],[872,326,1012,326],[784,485,783,353,850,338,901,339],[988,351,1111,344],[1100,337,1293,336],[1277,474,1278,530,1214,532],[532,558,557,551],[533,559,1098,586,1217,538,1217,552,1098,604,533,574,533,559],[1098,586,1098,604],[1195,538,1217,537],[550,575,584,743,600,743,600,577],[561,576,590,714,590,577],[724,584,750,715,759,715,759,587],[776,593,776,735,785,735,941,666,943,618],[785,596,785,725,935,660,935,618],[881,686,882,606,1162,614,1210,602,1210,683,1165,728,1153,728,1153,628,1109,627],[1037,602,1037,755],[1050,754,1080,601],[1061,755,1092,602],[1195,563,1168,695,1168,577],[1205,557,1177,690,1200,673,1201,592],[128.2,26.2,131.3,677.3],[124.8,28.5,127.4,678.5],[364.0,36.6,367.1,556.4],[0.3,3.4,358.8,56.9],[2024.2,369.2,2026.0,639.0],[257.6,677.3,0.5,744.3],[1302.1,135.5,1304.6,394.8],[796.1,1.1,1024.4,58.7],[159.9,0.3,371.4,35.9],[150.6,29.7,151.8,242.4],[147.3,30.8,148.5,242.4],[172.4,33.1,173.5,242.4],[169.3,34.3,169.8,242.4],[193.3,36.6,194.5,243.6],[190.2,37.8,190.9,243.6],[213.5,41.3,214.5,243.6],[210.1,41.3,211.3,243.6],[233.6,42.4,234.7,243.6],[230.4,43.6,231.4,243.6],[252.5,45.9,254.0,244.8],[249.4,47.1,250.6,244.8],[291.1,49.4,292.3,245.9],[271.5,48.3,273.1,244.8],[268.2,50.6,270.0,244.8],[287.9,52.9,289.2,245.9],[310.3,55.2,311.1,245.9],[342.6,56.4,344.0,247.1],[328.3,56.4,329.4,245.9],[307.1,56.4,308.0,245.9],[1590.0,34.0,1778.4,24.2],[345.9,57.6,347.2,245.9],[360.5,58.7,361.3,247.1],[325.1,58.7,326.2,245.9],[878.5,10,1055.3,56.2],[1973.0,176.2,1973.1,354.1],[1975.6,176.2,1975.7,354.1],[1046,170.3,1046.3,344.8],[2013.2,426.2,2013.1,599.4],[1059.7,178.5,1060.8,343.6],[594.3,580.8,593.9,739.0],[861.6,13.6,1012.4,51.1],[1047.8,602.9,1048.4,752.9],[267.4,362.2,268.9,511],[739.8,681.1,604.2,733.5],[214.3,355.3,218.6,493.6],[2020.4,491.3,2021.3,628.5],[1111.7,81.6,1240.0,113.8],[550.3,125.0,552.0,255.3],[1539.9,221.5,1540.5,350.6],[726.3,609.1,603.0,644.9],[1050.1,215.7,1050.4,343.6],[382.0,284.4,509.9,284.3],[556.7,535.8,432.8,559.4],[1856.5,15.9,1982,8],[379.6,271.2,505.2,273.3],[209.9,366.9,210.9,492.4],[255.3,380.8,257.9,502.9],[1858.6,19.7,1978.6,13.8],[906.7,255.2,906.9,375],[1160.3,371.5,1158.4,486.6],[1593.5,220.4,1594.2,335.5],[1248.1,205.2,1248.6,319.2],[196.6,377.3,196.4,491.3],[778.5,307.5,776.3,420.4],[237.0,382.0,237.3,494.8],[1852.8,12.1,1964.5,5.3],[232.0,254.9,343.6,256.1],[1122.6,612.2,1122.8,723.8]],"furniture":[[1377.5,367.8,1718.9,370.3,1718.9,378.3,1377.5,375.4,1377.5,367.8],[1401,375.7,1405,684],[1693.8,378.2,1697.1,702.8,1686.7,702],[1474.2,411.1,1663.1,413.9,1663.2,463.7,1684.3,464],[1694.7,464.4,1722.2,464.9,1722.2,497.9,1695.3,496.9],[1684.2,496.8,1474.4,490.2,1474.2,411.1],[1477.6,496.4,1684.7,503.9],[1695,504.4,1715.5,505.1,1715.7,681.9,1696.5,680.9],[1686.4,680.1,1479.4,666.4,1477.6,496.4],[251,634,456,655,471,755],[287,634,288,587,296,575,314,569,389,557,461,560,472,568,474,616,470,657,456,658],[747,474,830,474,837,557,758,557,746,475],[775,562,776,483,800,483,814,562,776,562],[1358,246,1366,243,1364,237,1363,228,1365,225,1371,223,1378,224,1381,230,1380,237,1378,244,1389,248],[1344,309,1343,285,1344,262,1347,254,1358,246,1387,247,1394,252,1398,262,1400,283,1398,309],[1350,307,1353,286,1350,266],[1391,263,1389,284,1392,307,1350,307,1349,336],[1409,306,1408,266,1411,252,1416,247,1433,242,1431,237,1431,227,1435,222,1441,220,1447,221,1450,225,1450,232,1447,242,1460,247,1465,253,1469,268,1469,306],[1419,263,1419,278,1416,308,1460,308,1457,279,1459,264],[1418,309,1421,323],[1459,307,1455,357,1446,357],[1729,305,1728,279,1733,250,1736,246,1758,239,1755,228,1756,217,1760,213,1767,212,1773,214,1776,220,1775,230,1771,239,1791,247,1794,255,1798,277,1794,308],[1740,260,1743,278,1738,305,1787,306,1784,280,1786,258],[1742,306,1744,338],[1786,307,1781,355],[1825,309,1823,277,1827,251,1830,247,1849,239,1846,231,1847,220,1849,215,1857,212,1865,213,1868,219,1868,230,1865,237,1884,245,1892,252,1896,279,1891,310],[1830,255,1837,274,1832,307,1879,309,1878,263],[1833,306,1833,324,1829,383,1840,385,1856,323,1869,387,1881,387,1881,337,1878,309],[1832,387,1833,400,1841,400,1839,387],[1870,388,1871,402,1882,402,1879,388],[1830,247,1857,260,1884,245],[1840,246,1857,250,1871,240],[1349,393,1352,367,1347,365,1356,341,1371,334,1382,331,1395,332,1408,341,1422,368],[1360,351,1358,392],[1380,416,1401,418],[1410,416,1412,403],[1527,163,1527,124,1531,124,1531,163,1527,163],[1640,161,1640,122,1649,122,1649,161,1640,161],[1529,124,1529,0],[1644,122,1644,100],[1370,414,1361,508,1327,525,1325,416],[1306,413,1356,414,1384,406,1384,414,1356,422,1305,422],[1798,414,1845,419,1844,427,1802,427],[1837,428,1810,542],[1822,428,1807,508],[0.8,543,108.9,529.6],[0.4,424.3,108.7,416.4],[733.8,584.2,753.3,690.8],[229.1,385.5,226.7,493.6],[0.4,40.8,107.6,53.4],[0.5,151,107.5,155.3],[1575.0,400.6,1680.8,402.2],[271.9,404.1,271.9,508.7],[138.9,516.2,242.3,502.7],[1181.0,385.5,1185.9,489.0],[1999.7,114.5,1999.7,218],[786.6,596.0,886.6,600.7],[252.4,416.9,253.6,513.4],[404.1,479.6,499.4,466.4],[1716.4,227.3,1717.4,322.7],[904.1,391.3,904.2,486.6],[906.6,392.4,906.9,487.8],[1249.4,8.0,1343.6,5.9],[1998.9,218,1998.5,309.9],[1163.2,393.6,1162.7,485.5],[1050,65.7,1050.7,156.4],[471.5,647.9,560.9,654.4],[137.8,256.2,227.3,258.0],[1802.1,482.0,1802.1,571.5],[985.9,69.2,986,157.6],[1158.1,627.3,1158.4,714.5],[948.3,650.0,1034.4,656.3],[1575.1,221.5,1575.6,306.4],[1845.9,5.4,1928.5,0.2],[260.1,401.7,263.8,484.3],[170,407.7,160.4,489.2],[883.8,156.4,884.0,237.8],[550.2,595.3,472.3,615.4],[148.9,371.5,151.7,451.7],[840.2,569,920.4,571.8],[1109.7,102.9,1109.9,183.1],[29.5,550.7,108.8,539.8],[471.5,652.0,550.6,658],[1630.7,36.5,1709.9,32.5],[962.4,241.3,962.9,320.4],[797.1,742.1,874.8,750.8],[1546.5,236.6,1547.5,314.5],[920.3,572.0,997.2,576],[1026.1,576.2,1103.0,579.8],[1995.9,141.3,1995.1,218.1],[1315.1,313.4,1316.1,390.1],[1189.5,383.1,1188.4,459.9],[1090.9,406.4,1099.5,482.0],[757.0,225.2,764.3,300.6],[1554.1,41.1,1629.8,37.9],[920.4,568.3,996,571.8],[955.2,218,955.6,293.6],[1101.9,74.3,1174.1,93.8],[1985.4,106.4,1988.2,180.8],[248.4,385.5,247.6,459.9],[776.3,121.5,776.6,195.9],[1813.9,249.4,1814.4,323.8],[1035.4,234.3,1037.9,307.6],[2046.1,581.4,2081,645.8],[546.2,579.5,474.8,596.4],[776.3,199.4,776.7,272.7],[139.7,509.2,212,500.3],[1197.6,440.1,1200.8,512.4],[352.3,265.4,318.8,329.4],[136.6,252.5,208.7,253.9],[904.1,294.8,904.3,366.9],[1084.6,403,1093.8,474.1],[1200.6,437.8,1206.8,508.6],[1039.8,236.6,1042.2,307.5],[1834.4,454.8,1905.3,457.4],[1712.1,32.6,1782.0,28.7],[1445.9,100.1,1515.7,96],[277.3,418,276.8,487.8],[150.4,605.2,150.8,675.0],[960.2,297.1,960.7,366.9],[822.3,226.2,822.7,295.9],[1909.9,96.4,1979.7,93.7],[802.0,243.6,810.1,312.3],[1175.2,92.5,1242.3,108.1],[171.1,600.5,172.7,669.2],[1836.7,439.2,1905.3,441.6],[248.3,584.4,180.7,596.5],[1355.2,47.2,1423.8,43.9],[245.2,392.4,244.6,461],[154.1,604.1,154.2,672.7],[602.8,743.3,670.4,750.3],[843.6,548.7,911,552.4],[1110.7,424.9,1113.3,492.4],[192,597.1,193.5,664.6],[175.5,600.6,175.9,668],[831.9,556,898.4,561.5],[1264.5,3.1,1330.8,0.7],[213.2,593.6,213.6,659.9],[216.7,592.4,216.7,658.7],[196.4,595.9,196.8,662.2],[535.5,503.0,470.3,514.4],[2050.0,596.8,2081,655.1],[998.1,239.0,998.5,304.1],[1796.6,483.1,1796.4,548.3],[233.2,590.1,233.1,655.2],[236.7,589.0,236.6,654.1],[223.6,415.7,224,480.8],[535.6,587,472.6,601.6],[573.9,444.9,637.7,437.3],[1415.6,702.5,1479.7,707.3],[1120.4,489.7,1184.3,491.4],[850.0,371.6,854.6,435.4],[1098.3,20.2,1158.5,40.7],[855.6,707,798.7,735.1],[1148.6,0.8,1207.6,23.7],[1512.4,286.6,1513.2,349.4],[44.2,252.9,42.4,315.7],[1473.4,242.4,1474.0,305.2],[2012.9,365.7,2013.3,427.3],[40.2,254.1,39.1,315.7],[911.9,387.8,912,449.4],[748.3,220.4,746.7,281.9],[529.6,500.3,469.2,511],[1028.5,552.5,1089.0,553.5],[1026.2,571.8,1086.6,573.1],[893.8,615.7,894,676.2],[779.7,409.9,779.7,470.3],[1776.5,487.8,1776.5,548.3],[1973.1,464.5,1972.5,525.0],[1364.5,41.5,1424.9,39.4],[1577.3,714.9,1636.6,719.9],[874.7,254.0,877.2,313.4],[1912.2,438.6,1971.5,440.3],[1192.6,436.7,1194.7,496.0],[27.1,552.9,28.2,612.2],[1166.4,425.0,1165.5,484.3],[650.6,548.6,709.9,550.5],[960.4,422.7,960.3,482.0],[1988.3,182.0,1988.5,241.3],[832,370.2,838.1,428.5],[1413.3,468.1,1471.7,471.5],[841.1,247.1,840.6,305.2],[1175.5,429.7,1174.2,487.8],[1027.3,557.7,1085.5,557.8],[738.5,489.5,714.5,490.5,689.5,500.5,667.5,505.5,626.5,504.5,615.5,508.5,606.5,509.5,596.5,515.5,591.5,515.5,567.5,523.5,563.5,526.5,564.5,531.5,559.5,535.5,562.5,533.5],[295.5,571.5,140.5,600.5],[577.5,455.5,570.5,458.5,567.5,461.5,562.5,473.5,562.5,487.5,566.5,492.5,564.5,496.5,555.5,495.5,552.5,491.5,554.5,478.5,559.5,473.5,562.5,463.5,557.5,462.5,554.5,459.5,551.5,459.5,547.5,462.5,536.5,461.5,534.5,464.5,532.5,464.5,528.5,469.5,528.5,480.5,532.5,485.5,531.5,497.5,533.5,499.5],[147.5,1.5,288.5,25.5],[680.5,398.5,677.5,400.5,670.5,400.5,665.5,410.5,660.5,408.5,653.5,409.5,648.5,412.5,645.5,417.5,641.5,417.5,633.5,412.5,622.5,411.5,620.5,413.5,608.5,412.5,605.5,416.5,598.5,413.5,593.5,413.5,591.5,415.5,589.5,427.5,618.5,430.5],[538.5,325.5,531.5,328.5,528.5,331.5,528.5,338.5,531.5,344.5,531.5,350.5,537.5,361.5,532.5,366.5,524.5,367.5,516.5,360.5,510.5,357.5,502.5,358.5,495.5,352.5,487.5,349.5,479.5,352.5,476.5,355.5,465.5,355.5,463.5,359.5,463.5,370.5],[2029.5,521.5,2029.5,649.5],[1136.5,509.5,1141.5,511.5,1139.5,515.5,1125.5,528.5,1123.5,532.5,1113.5,542.5,1110.5,543.5,1095.5,542.5,1085.5,531.5,1074.5,524.5,1052.5,530.5,1039.5,536.5,1037.5,539.5,1039.5,537.5],[109.5,203.5,109.5,266.5,105.5,282.5,105.5,311.5,101.5,317.5,103.5,316.5],[1193.5,347.5,1194.5,352.5,1190.5,357.5,1188.5,351.5,1184.5,351.5,1181.5,354.5,1178.5,351.5,1174.5,351.5,1171.5,354.5,1169.5,352.5,1165.5,352.5,1163.5,358.5,1158.5,363.5,1157.5,362.5,1162.5,353.5,1161.5,350.5,1158.5,350.5,1155.5,353.5,1155.5,356.5,1152.5,361.5,1151.5,358.5,1153.5,348.5,1151.5,346.5,1145.5,347.5,1144.5,349.5,1145.5,353.5,1143.5,355.5,1144.5,358.5,1142.5,361.5,1140.5,355.5,1142.5,347.5,1139.5,345.5,1135.5,347.5,1136.5,351.5,1134.5,352.5,1131.5,361.5,1126.5,367.5,1129.5,364.5],[631.5,163.5,626.5,166.5,625.5,174.5,627.5,189.5,632.5,206.5,630.5,211.5,625.5,215.5,623.5,213.5,624.5,208.5,619.5,194.5,603.5,175.5,600.5,169.5,603.5,167.5,606.5,169.5,611.5,169.5],[543.5,256.5,536.5,261.5,527.5,263.5,526.5,265.5,531.5,280.5,531.5,291.5,529.5,293.5,519.5,288.5,513.5,288.5,510.5,290.5,498.5,289.5,492.5,293.5,478.5,291.5,475.5,300.5,475.5,306.5],[670.5,146.5,642.5,160.5,642.5,162.5,647.5,164.5,660.5,175.5,660.5,180.5,654.5,193.5,653.5,205.5,651.5,201.5,634.5,183.5,630.5,175.5],[662.5,341.5,657.5,343.5,653.5,347.5,651.5,358.5,644.5,357.5,634.5,349.5,626.5,349.5,622.5,346.5,610.5,344.5,606.5,348.5,597.5,348.5,595.5,353.5,596.5,359.5,612.5,359.5,614.5,361.5,614.5,364.5],[1191.5,520.5,1193.5,519.5,1194.5,521.5,1177.5,533.5,1166.5,538.5,1164.5,540.5,1164.5,543.5,1158.5,549.5,1155.5,548.5,1152.5,544.5,1148.5,544.5,1147.5,547.5,1154.5,553.5,1159.5,553.5,1175.5,544.5,1179.5,544.5,1191.5,539.5,1192.5,537.5],[578.5,455.5,584.5,456.5,589.5,463.5,593.5,464.5,597.5,468.5,598.5,472.5,603.5,473.5,609.5,470.5,620.5,470.5,624.5,474.5,632.5,476.5,642.5,476.5,660.5,485.5,664.5,485.5,667.5,491.5,662.5,494.5],[221.5,329.5,229.5,329.5,228.5,331.5,225.5,330.5,223.5,339.5,229.5,342.5,230.5,354.5,233.5,354.5,236.5,358.5,238.5,368.5,237.5,375.5,233.5,382.5,228.5,382.5,226.5,380.5,229.5,362.5,224.5,362.5],[1301.5,43.5,1323.5,43.5,1325.5,45.5,1323.5,47.5,1297.5,47.5,1290.5,54.5,1285.5,54.5,1279.5,51.5,1271.5,53.5,1262.5,53.5,1256.5,51.5,1252.5,52.5],[906.5,148.5,906.5,245.5],[698.5,441.5,698.5,465.5,696.5,467.5,691.5,468.5,690.5,474.5,682.5,470.5,677.5,470.5,671.5,472.5,668.5,477.5,668.5,483.5,674.5,490.5,681.5,490.5,684.5,488.5,689.5,489.5,692.5,487.5,692.5,483.5],[154.5,329.5,154.5,338.5,150.5,344.5,150.5,366.5,152.5,371.5,160.5,371.5,162.5,370.5,164.5,364.5,163.5,346.5,161.5,343.5,161.5,339.5,157.5,334.5,157.5,330.5,155.5,329.5],[386.5,288.5,390.5,288.5,394.5,291.5,399.5,291.5,403.5,288.5,410.5,288.5,424.5,299.5,433.5,301.5,435.5,293.5,440.5,288.5,449.5,287.5,455.5,289.5,458.5,292.5,464.5,305.5,463.5,307.5],[565.5,138.5,567.5,148.5,572.5,155.5,574.5,163.5,580.5,171.5,585.5,173.5,592.5,172.5,595.5,175.5,591.5,179.5,587.5,180.5,587.5,184.5,593.5,185.5,599.5,179.5,599.5,174.5,597.5,170.5,598.5,164.5],[2002.5,406.5,2000.5,408.5,2001.5,413.5,1995.5,438.5,1995.5,469.5,1998.5,477.5,1996.5,491.5,1997.5,493.5,1999.5,493.5],[1416.5,325.5,1412.5,327.5,1404.5,327.5,1400.5,330.5,1404.5,332.5,1415.5,333.5,1418.5,330.5,1423.5,330.5,1427.5,337.5,1431.5,337.5,1434.5,340.5,1442.5,361.5,1440.5,363.5,1436.5,359.5,1434.5,359.5,1433.5,364.5],[169.5,316.5,173.5,313.5,179.5,317.5,182.5,317.5,187.5,314.5,192.5,315.5,197.5,318.5,197.5,322.5,202.5,328.5,197.5,331.5,198.5,357.5,200.5,360.5,198.5,375.5],[942.5,284.5,944.5,286.5,941.5,288.5,946.5,295.5,944.5,299.5,945.5,310.5,943.5,312.5,939.5,310.5,938.5,296.5,918.5,295.5,916.5,300.5,917.5,310.5,914.5,312.5],[1081.5,634.5,1066.5,710.5,1062.5,724.5,1057.5,754.5],[487.5,180.5,492.5,194.5,492.5,201.5,489.5,211.5,485.5,217.5,483.5,225.5,483.5,235.5,485.5,238.5,493.5,239.5,499.5,237.5,508.5,229.5,505.5,232.5],[706.5,505.5,703.5,507.5,687.5,508.5,655.5,525.5,642.5,528.5,640.5,525.5,628.5,521.5,622.5,522.5],[1256.5,340.5,1273.5,341.5,1273.5,364.5,1268.5,377.5,1268.5,389.5,1270.5,398.5,1272.5,400.5,1273.5,408.5],[1766.5,352.5,1759.5,355.5,1759.5,366.5,1754.5,374.5,1754.5,387.5,1755.5,388.5,1755.5,396.5,1757.5,401.5,1756.5,402.5,1757.5,406.5,1756.5,412.5,1754.5,410.5,1753.5,406.5,1754.5,399.5,1752.5,389.5,1752.5,373.5,1754.5,369.5,1753.5,358.5],[434.5,203.5,441.5,209.5,440.5,220.5,437.5,223.5,432.5,221.5,428.5,217.5,430.5,216.5,437.5,218.5,436.5,215.5,414.5,211.5,408.5,222.5,403.5,227.5,405.5,230.5,404.5,232.5,398.5,237.5,392.5,236.5,386.5,237.5,382.5,241.5,382.5,243.5],[780.5,209.5,780.5,307.5],[1186.5,48.5,1283.5,81.5],[427.5,218.5,425.5,220.5,425.5,223.5,428.5,227.5,422.5,229.5,420.5,231.5,419.5,235.5,415.5,238.5,412.5,243.5,410.5,244.5,399.5,244.5,398.5,243.5,390.5,244.5,387.5,242.5,388.5,240.5,405.5,240.5,411.5,235.5,411.5,231.5,413.5,229.5,415.5,234.5,414.5,235.5],[1521.5,259.5,1521.5,351.5],[669.5,413.5,670.5,412.5,677.5,413.5,698.5,413.5,700.5,412.5,702.5,419.5,712.5,419.5,713.5,421.5,718.5,419.5,730.5,419.5,734.5,418.5,736.5,416.5,735.5,413.5,729.5,412.5,723.5,406.5,719.5,405.5],[382.5,274.5,473.5,275.5],[2002.5,23.5,2003.5,25.5,2003.5,112.5],[1648.5,360.5,1651.5,356.5,1651.5,352.5,1648.5,348.5,1646.5,348.5,1647.5,352.5,1645.5,353.5,1641.5,348.5,1641.5,342.5,1642.5,341.5,1667.5,341.5,1668.5,342.5,1665.5,346.5,1663.5,346.5,1661.5,348.5,1660.5,347.5,1660.5,351.5,1657.5,354.5,1655.5,354.5,1654.5,353.5,1655.5,350.5,1658.5,348.5,1657.5,348.5]],"details":[[1410.5,376,1414.7,678],[1684.2,377.9,1686.6,687],[1414.7,678.4,1426.6,669.4,1484.5,673],[1484.5,667,1484.5,673,1685.8,687.2,1676.8,706.3,1403,688,1403,694.4,1676.8,714.4,1676.8,706.3],[1484.6,490.7,1484.6,496.6],[1715.6,498,1715.6,505,1760.1,461,1760.3,597.7,1716,681.7],[1571.7,386.7,1684.3,388.4],[1694.1,388.5,1718.2,388.9,1718.3,419.2,1770,419.9,1769.9,452.2,1750.7,452.1],[1474.2,411.3,1510.1,398.9],[1575.7,408.6,1684.1,409.7],[1694,409.7,1712.2,395.2,1712.5,437.9,1750.5,438.7,1750.7,470.3,1722.1,497.9],[1722.2,464.9,1750.5,438.7],[1716.5,517.1,1734.7,497.7,1736,639.4],[1717,560,1727.7,546,1728.6,662],[1735.1,537,1759.4,503.1],[1735.2,590.1,1760.1,550],[1549,209,1551,204,1558,202,1565,209,1571,203,1579,202,1581,209,1587,202,1594,197,1603,196,1612,197,1618,203,1619,209],[1619,209,1622,204,1627,201,1633,202,1637,208,1639,202,1646,200,1652,207,1657,202,1663,204],[1564,183,1575,191,1581,203],[1582,173,1588,184,1588,198],[1602,169,1601,183,1602,196],[1623,173,1618,183,1617,201],[1645,182,1634,191,1627,201],[1551,196,1561,196,1571,190,1584,190,1597,184,1607,184,1619,190,1630,190,1643,196,1658,196],[1560,220,1560,307,1579,307,1579,223],[1552,308,1587,308,1586,313,1553,313,1552,308],[1554,313,1559,318,1580,318,1586,313],[1559,319,1559,338],[1581,318,1581,336],[1631,221,1631,328],[1635,220,1635,327],[1610,223,1610,335],[1670,290,1670,323],[1566,338,1668,335],[1494,368,1496,354,1524,355,1527,366],[1532,352,1555,352,1562,367],[1533,378,1540,400],[1556,378,1568,408,1547,408,1536,379],[1521,408,1521,388,1527,387,1530,407],[1466,413,1470,402,1479,391,1487,397],[1371,334,1380,346,1393,333],[1377,333,1382,339,1391,333],[1368,248,1377,250,1380,245],[1352,311,1350,327,1347,340],[1366,311,1367,331],[1389,310,1391,327],[1328,107,1445,104,1510,101],[1574,92,1981,81],[1313,113,1313,133,1320,133,1320,112],[989,0,1319,105],[1020,0,1325,99],[1400,0,1555,91],[1430,0,1570,90],[1018,8,1005,25,1014,31,1027,14,1018,8],[1073,25,1063,42,1073,47,1083,30,1073,25],[1112,36,1103,53,1112,58,1122,42,1112,36],[1157,48,1145,68,1155,73,1165,55,1157,48],[1190,62,1182,79,1191,83,1200,66,1190,62],[1226,74,1219,89,1227,93,1235,78,1226,74],[1261,83,1255,102,1264,105,1270,88,1261,83],[533,561,1095,592,1216,544],[718,583,772,587,1097,603],[946,617,1040,624],[1058,630,1116,631,1116,725],[1163,577,1162,712],[1759,531,1759,556,1741,575],[1721,548,1734,540],[1490,675,1680,687],[1478,497,1683,504],[1045,347,1060,347,1066,357],[1079,281,1085,290,1097,285],[1061,284,1075,269,1079,246,1077,224,1083,205,1092,202,1101,209,1102,228,1099,255,1097,260,1118,272],[1080,225,1087,219,1098,226],[1081,243,1089,251,1095,247],[1085,256,1091,259,1097,254],[1080,277,1088,288,1088,309],[1091,285,1098,306,1095,321],[959,382,997,376,1038,375,1055,483],[960,392,969,482],[1001,382,997,483],[1010,394,1036,390,1034,402,1012,404,1010,394],[967,389,993,395,993,404,973,400],[1338,115,1338,133,1347,133,1347,115],[1370,114,1370,131,1379,131,1379,114],[1405,113,1405,130,1414,130,1414,112],[1439,112,1439,129,1448,129,1448,112],[1740,102,1740,119,1749,119,1749,102],[1776,101,1776,118,1785,118,1785,101],[1813,100,1813,117,1822,117,1822,100],[1850,99,1850,116,1860,116,1860,99],[1889,98,1889,115,1900,115,1900,98],[246,533.4,191.8,553.3],[245.1,559.5,191.2,579.4],[1913.3,457.1,1970.5,462.0],[977.2,665.6,1034.4,670.2],[977.4,682.8,1034.4,687.5],[841.3,554.3,898.3,557.5],[1177.8,432,1181.9,489.0],[140.1,526.1,197.1,528.9],[991.4,244.9,995.8,301.8],[1582.0,96.7,1639.0,94.3],[1558.8,685.8,1615.7,688.9],[1054.0,2.1,1108.0,20.2],[1115.2,434.3,1117,491.2],[1831.5,487.7,1834.5,543.7],[2047.1,700.6,2065.8,753.3],[104.2,244.8,100.7,300.6],[1313.6,241.3,1314.3,297.1],[751.4,245.0,755.4,300.7],[658.7,542.2,714.6,541.7],[1869,488.9,1868.8,544.8],[1198.6,125.0,1198.7,180.8],[1120.5,386.8,1129.2,441.5],[1084.1,436.7,1091.9,491.5],[2079.6,336.5,2075.5,391.4],[1034.1,542.0,1089.0,545.2],[140.1,552.9,194.8,555.4],[1306.4,18.2,1361.1,16.3],[845.9,546.4,900.6,548.2],[140.1,579.7,194.8,581.5],[937.8,557.5,992.4,558.6],[1769.2,482.0,1769.4,536.6],[339.7,442.4,339.5,497.1],[1419.8,3.8,1466.2,32.4],[854.8,390,861.1,443.7],[248.2,550.3,301.8,552.9],[1418.0,436.0,1471.6,437.8],[993.6,170.4,1047.1,169.0],[1170.2,182.0,1170.2,235.5],[614.5,283.5,668,283.5],[1620.4,691.4,1673.8,691.0],[1062.1,57.9,1113.5,72.3],[954.3,507.9,911.0,538.2],[141.2,538.3,193.6,541.7],[1840.9,487.8,1842.1,540.2],[275.5,580.8,275.3,633.1],[1650.0,259.9,1650.0,312.2],[19.4,556.4,19.9,608.7],[1719.6,157.6,1719.1,209.9],[154.5,377.3,155.8,429.6],[1708.8,428,1761.1,428.9],[243.8,537.2,195.5,555.2],[219.0,366.8,223.6,418],[0.5,154.2,51.7,158.2],[843.1,376.2,848.5,427.3],[692.4,479.7,743.6,480.9],[827.1,234.3,827.0,285.5],[140.1,576.8,191.3,578.5],[1419.2,465.0,1470.4,466.8],[1665.7,258.7,1665.6,309.9],[271.9,582.0,271.8,633.1],[1988.2,314.5,1988.3,365.7],[726.8,244.8,721.2,295.6],[244.9,511.3,197.0,528.2],[282.5,583.0,279.7,633.3],[96.6,226.1,89.6,275.9],[1147.0,437.7,1144.8,487.8],[89,221.5,85.3,271.6],[1035.4,548.4,1085.4,549.9],[1272.3,476.2,1273.1,526.2],[249.4,565.3,299.4,566.6],[994.7,167.1,1044.8,165.8],[0.6,207.4,50.6,207.8],[662.2,558.0,712.2,558.7],[1356.8,456.4,1355.5,506.4],[694.7,485.0,744.7,485.7],[1149.2,560.5,1103.1,579.1],[24.1,269.3,30,318.4],[175.2,426.2,170.2,475.1],[864.3,370.4,867.3,419.2],[1441.3,162.1,1490.2,160.3],[746.4,715.5,702.2,736.5],[1184.2,386.6,1186,435.5],[650.6,536.6,699.5,536.1],[0.5,200.6,49.4,201.7],[72.1,165.7,73,214.5],[776.2,421.5,775.5,470.4],[1538.9,145.5,1587.8,144.9],[1642.0,273.8,1645.5,321.6],[846.9,380.7,850.6,428.5],[203.2,443.5,201.8,491.2],[1153.4,422.7,1152.0,470.4],[1169.7,433.2,1167.7,480.8],[1154.0,186.6,1153.9,234.3],[945.9,546.0,993.6,545.6],[77.3,613.5,30.8,622.6],[1041.3,441.3,1033.8,487.9],[1337.6,176,1383.7,186.1],[813.4,0.5,858.8,12.1],[0.5,160.6,47.1,163.4],[812.6,415.6,814.3,462.2],[1429.6,679.8,1476.2,683.2],[256.1,584.3,256.2,630.8],[879.9,405.2,887.7,450.6],[76.8,255.3,82.9,300.8],[1279.4,537.8,1279.5,583.1],[1657.5,416.9,1657.7,462.2],[19.9,270.3,23.7,314.6],[2079.5,171.3,2070.7,214.8],[980,254.1,975.5,298.3],[722.2,235.3,718.8,279.6],[206.1,398.2,204,442.5],[252.5,586.6,253.4,630.8],[200.9,393.6,201.7,437.8],[1993.3,315.7,1993.1,359.9],[1453.5,379.6,1453.5,423.8],[1778.6,378.5,1786.2,421.8],[1258.5,421.5,1254.8,464.7],[1274.3,430.8,1277.0,473.9],[154.6,434.4,158.3,477.4],[955.2,378.6,958.5,421.6],[45.9,604.8,89.0,606.2],[663.3,554.4,706.4,555.3],[1549.4,559.9,1551,602.9],[1513.0,541.3,1512.6,584.3],[818.4,145.9,818.5,189.0],[1121.5,74.1,1162.3,85.1],[1006.0,393.6,1003.4,435.6],[938.9,561.2,980.9,563.7],[150.5,536.2,192.5,538.4],[1989.5,458.7,1987.9,500.6],[1904.6,505.2,1904.9,547.1],[887.3,195.9,887.1,237.8],[51.1,159.9,51.4,201.8],[275.7,363.4,276.4,405.2],[952.9,549.9,994.8,549.9],[642.7,629.5,602.8,641.0],[251,635.4,257.7,676.3],[99.5,234.0,93.1,274.7],[1819.0,537.5,1829.6,577.4],[1076.5,400.5,1081.5,441.3],[731.4,258.7,727.4,299.4],[59.1,276.1,56.5,316.9],[894.7,615.2,935.4,617.5],[621.5,500.2,662.1,496.8],[1507.6,40.2,1548.3,40.8],[295.4,422.7,295.8,463.4],[1976.4,463.4,1976.7,504.1],[815.5,227.3,813.3,268.0],[2047.7,658.7,2047.5,699.4],[1225.3,428.5,1224.2,469.2],[727.2,139.2,767.0,143.8],[1126.9,401.6,1132.6,441.2],[1066.7,393.7,1061.7,433.4],[748.3,714.3,740.3,753.4],[507.5,449.4,547.2,446.4],[1791.3,439.0,1795.4,478.5],[1248.7,426.1,1246.2,465.8],[794.2,228.5,790.3,268],[968.1,484.9,1007.5,489.6],[1298.0,429.6,1299.1,469.2],[938.7,384.3,937.6,423.9],[1305.1,582,1304.1,621.5],[247.7,461,247.5,500.6],[1160.7,263.4,1160.8,302.9],[1371.2,458.7,1371.2,498.3],[834.3,149.4,834.2,189.0],[1205.2,199.1,1244.8,198.5],[515.8,189.0,509.8,227.7],[303.1,537.5,265.0,545.6],[30.7,265.7,35.9,304.2],[192.7,331.9,189.2,370.5],[1252.9,427.2,1249.9,465.7],[0.6,429.4,39.0,426.4],[32.0,586.3,70.4,584.0],[1808.2,290.1,1806.4,328.5],[1814.3,537.8,1815.9,576.2],[1029.7,261,1028.1,299.5],[1640.1,720.6,1678.5,722.0],[975.7,250.6,972.3,288.9],[956.4,434.3,955.6,472.7],[1389.0,163.5,1427.4,162.4],[1395.9,377.3,1396.8,415.7],[1537.4,252.9,1537.3,291.3],[878,204.1,878.2,242.4],[1331.0,456.5,1329.7,494.8],[1781.8,378.3,1788.1,415.8],[44.6,557.8,82.1,552.3],[1538.9,712.4,1576.2,715.3],[1229.8,429.5,1227.8,466.9],[174.7,387.7,172.7,425.1],[835,369.2,839.4,406.3],[840.1,150.4,877.3,152.6],[1804.9,441.2,1803.8,478.5],[1727.7,371.5,1726.7,408.7],[838.1,151.7,838.8,189.0],[854,535.4,891.3,534.8],[1245.4,297.1,1245.8,334.3],[1359.2,427.3,1360.1,464.5],[1215.6,430.8,1214.7,468.1],[615.7,365.5,652.9,365.0],[1340.1,164.0,1377.3,163.3],[1236.7,264.5,1236.2,301.8],[750.1,584.3,749.9,621.5],[67.1,249.4,67.5,286.6],[1233.5,429.7,1233.9,466.9],[890.3,1,926.2,9.8],[1338.1,457.4,1331.5,493.5],[379.3,249.6,415.5,255.3],[1768.9,352.7,1766.2,389.1],[976.2,2.8,1011.2,12.9],[1284.7,378.6,1289.9,414.6],[1057.8,382.0,1055.6,418.1],[878.3,452.8,880.2,488.9],[1214.7,471.5,1217.1,507.5],[742.3,380.8,740.4,416.9],[1243.3,429.6,1243.9,465.7],[988.4,250.6,989.5,286.7],[450.6,177.4,486.6,177.2],[788.7,230.8,787.2,266.8],[1238.0,429.6,1237.7,465.7],[743.4,264.5,742.7,300.6],[1305.2,21.8,1341.3,22.0],[955.3,163.4,955.1,199.4],[2026.6,373.8,2026.8,409.9],[2002.4,456.4,2001.4,492.4],[837.4,229.7,833.8,265.5],[1207.4,480.6,1213.2,516.1],[66.9,633.4,31.8,640.5],[1340.3,464.6,1333.3,499.7],[1091.0,388.7,1099.2,423.3],[1868.1,258.9,1872.5,293.8],[1738.0,376,1733.9,411.0],[1979.5,495.9,1981.5,530.9],[0.5,368.8,35.6,367.3],[2045.9,578.8,2080.9,580.4],[1208.5,372.8,1204.7,407.6],[1864.9,261.1,1868.9,296.0],[1076.1,690.3,1111.1,693.2],[1118.4,387.8,1115.6,422.8],[1797.8,378.5,1799.1,413.4],[734.3,126.2,769.2,124.7],[1211.9,257.5,1212.9,292.5],[841.3,146.5,876.2,145.5],[1999.1,501.7,1998.3,536.6],[1351.3,457.5,1352.0,492.5],[949.8,232.0,949.5,266.9],[97.5,269.2,98.2,304.1],[989.8,166.9,990.2,201.7],[86.1,272.7,86.5,307.6],[264.5,559.7,299.4,561.9],[2001.7,266.9,2001.7,301.7],[809.5,226.2,809.6,261],[372.8,329.7,373.9,364.5],[1391.1,189.8,1425,197.1],[715.6,564.7,749.5,560.5],[841.1,179.8,875.1,183.4],[472.5,661,470,695.0],[393.8,537,427.6,533],[61.5,247.1,63.5,280.9],[886.2,455.2,885.9,489.0],[865.0,279.9,868.9,313.4],[73.8,164.6,107.6,165.1],[1642.4,697.5,1676.2,698.4],[194.4,378.5,193.5,412.2],[1216.8,373.8,1217.4,407.6],[1981.0,611.1,1983.1,644.8],[1326.4,534.3,1326.5,568],[1391.2,186.9,1423.8,193.9],[814.1,282.9,817.5,315.9],[869.2,404.1,874.7,436.7],[1733.5,174.8,1734.8,207.8],[382,245.7,414.5,249.9],[756.3,384.3,754.1,416.9],[836.1,429.7,838.2,462.3],[1441.4,197.6,1473.7,202.9],[717,242.5,714.2,275.0],[1833.1,51.3,1865.7,49.6],[51.7,564.1,84.3,565.4],[1737.7,661,1738.8,693.6],[2039.0,720.3,2039.8,752.9],[1674.8,509.9,1676.0,542.4],[2008.1,630.8,2009.6,663.4],[1404.4,258.7,1403.8,291.3],[993.4,170.3,993.6,202.9],[1209.9,26.4,1242.4,26.2],[892.8,454.1,893,486.6],[833.5,264.5,833.4,297.1],[1068,728.7,1100.6,729.2],[1314.5,393.8,1347.1,394.2],[2080.0,263.3,2076.3,294.9],[1191.9,271.7,1195.4,303.2],[1141.2,371.3,1144.0,402.9],[219,337.6,221.5,369.2],[1876.1,129.5,1907.6,127.4],[819.8,226.1,816.5,257.5],[75,185.5,106.5,187.8],[1918.9,552.9,1920.2,584.4],[1211.5,438.9,1209.8,470.4],[1234.5,258.7,1233.1,290.2],[1797.8,429.6,1799.9,461],[2081.2,178.5,2078.7,209.9],[1744,176.1,1745.4,207.5],[1741.5,373.8,1740.3,405.2],[1002.8,274.1,1009.1,304.9],[1081.2,407.6,1085.2,438.8],[1830.8,473.0,1862.2,473.5],[862.0,239.0,861.6,270.4],[1071.5,726.1,1102.9,726.2],[1524.4,287.8,1524.5,319.2],[1228.9,378.5,1228.8,409.9],[1625.0,257.6,1624.9,289.0],[685.5,360.1,716.9,360.1],[1533.6,283.1,1533.7,314.5],[785.5,327.6,816.8,326.3],[603.3,130.7,597.7,161.4],[673.2,621.1,643.2,629.2],[1098.9,423.7,1104.1,454.3],[1995.1,391.1,1990.4,421.6],[1060.7,458.6,1062.3,489.2],[22.4,234.3,17.8,264.5],[470.4,248.4,440.2,253.4],[805.2,428.5,808.4,458.9],[974.7,13.2,1004.1,21.4],[1285.7,438.9,1289,469.2],[891.2,402.9,894.5,433.2],[981,270.3,978.2,300.6],[1126.9,437.9,1122.5,468.0],[646.4,643.6,644.2,674.0],[1080.8,672.2,1111.1,674.2],[928.5,537.8,958.8,539.6],[1835.4,46.6,1865.7,45.2],[1904.8,552.9,1905.4,583.2],[1910.9,585.4,1911.9,615.7],[207.3,366.9,206.5,397.1],[1642.9,550.6,1643.7,580.8],[1911.6,551.7,1911.2,582.0],[897,600.7,927.3,601.9],[257.6,333.2,258.6,363.4],[1747.9,376.1,1748.8,406.4],[1220.7,373.8,1220.0,404.1],[1678.3,609.9,1679,640.1],[874.9,458.7,875.4,489.0],[1805.9,516.9,1805.6,547.1],[1718.4,720.3,1718.8,750.6],[1447.4,166.9,1447.1,197.1],[1290.1,481.3,1320.4,481.2],[877.1,405.2,876.9,435.5],[1430.5,169.2,1430.7,199.4],[1000.8,237.8,1002.0,268.0],[1024.8,52.5,1054.0,59],[1867.6,126.9,1838.9,134.2],[1442.2,202.9,1471.6,205.8],[1887.6,255.2,1884.7,284.5],[840,411.1,843.7,440.1],[1172.5,400.5,1175,429.6],[1882.8,549.4,1881.7,578.6],[1747,187.8,1776.2,189.4],[575.7,269.2,577,298.3],[929.8,152.8,928.6,182.0],[909.8,459.8,910.9,489],[170.7,425,167.9,454.1],[1005.2,716.6,1034.4,717.7],[1644.7,219.9,1673.8,220.2],[1827.1,494.8,1828.2,523.8],[725.4,377.3,726.3,406.4],[337.9,344.8,336.4,373.8],[1644.8,247.9,1673.9,248.6],[64.9,168,65.1,197.1],[1973.1,408.7,1973.1,437.8],[749.1,387.8,749.2,416.9],[1549.2,500.6,1549.4,529.7],[1199.3,249.4,1199,278.5],[984.2,272.7,983.7,301.7],[742.3,435.5,743.0,464.5],[1001.0,531.8,972.6,537.2],[231.4,282.3,234.2,311.1],[1996.8,354.6,1989.4,382.4],[166.9,598.4,138.8,604.6],[787.6,146.4,815.8,149.7],[5.7,286.3,8.8,314.5],[879.3,369.2,883.1,397.3],[990,510.5,1018.1,506.9],[1237.1,469.1,1240.3,497.2],[840.5,378.3,843,406.4],[1123.8,620.8,1151.9,622.8],[164.5,268.2,192.6,266.4],[1112.2,395.9,1111.3,424.0],[160.7,397.1,158.6,425.0],[1083.1,657.5,1111.1,659.5],[1818,6.2,1846.0,4.9],[302.1,353.5,295.9,380.8],[1248.3,370.3,1247.6,398.3],[1887.6,479.6,1887.3,507.6],[928.7,461.0,929.1,488.9],[733.1,436.6,732.4,464.5],[867.3,459.8,865.8,487.7],[1976.0,409.9,1976.1,437.8],[1214.5,339.6,1242.4,339.9],[1997.8,322.7,1997.6,350.6],[878.2,155.2,878.1,183.1],[1477,254.1,1477.0,282.0],[846.1,240.1,846.1,268],[1640.0,261,1639.9,289.0],[1055.2,532.8,1083.1,533.4],[1052.1,391.4,1049.2,419.2],[107.7,548.1,80.6,552.9],[1618.0,301.6,1615.3,328.7],[13.5,235.3,10,262.2],[1719.1,378.8,1724.9,405.3],[620.1,240,646.8,245.1],[434.5,175.1,438.3,201.8],[740.2,234.3,744.4,260.9],[1737.9,309.8,1740.4,336.6],[1084.3,719.5,1111.1,721.8],[1771.1,380.9,1772.9,407.8],[1277.8,373.8,1276.5,400.7],[974.9,718.0,975.5,744.8],[1803,24.0,1829.8,21.7],[1239.5,379.7,1236.4,406.4],[1802.4,600.5,1801.6,627.4],[818.3,429.7,817.1,456.5],[592.4,538.6,619.2,537.5],[1499.4,502.9,1500.5,529.7],[579.6,284.3,606.4,283.9],[1106.8,462.2,1108.3,489.0],[1372.7,458.2,1399.4,458.8],[1804.1,387.5,1830.8,388.0],[887.0,156.4,887.2,183.1],[1905.5,590.1,1905.9,616.9],[1327.6,241.3,1328.0,268],[889.6,616.9,889.5,643.6],[1165.8,392.4,1165.6,419.2],[742.4,329.4,769.2,329.4],[897.9,455.2,897.9,482.0],[190,385.5,190,412.2],[1167.3,265.7,1167.3,292.4],[119.2,362.2,119.2,389.0],[335.1,0.6,335.1,27.3],[705.2,378.5,705.3,405.2],[1915.7,696.9,1942.4,697.3],[1159.3,213.4,1158.4,240.1],[881.4,697.1,881.7,723.8],[1064.5,366.8,1091.2,365.7],[259.6,375,260,401.7],[168.3,336.7,170.9,363.2],[1081.4,465.6,1084.7,491.8],[79.5,317.6,105.6,320.0],[0.3,553.9,26.2,550.7],[17.5,236.5,12.7,262.1],[809.5,400.5,805.4,426.2],[1784.4,131.3,1759.3,138.0],[1305.2,28.3,1331.0,25.3],[81.9,581.4,107.5,578.1],[1794.4,441.2,1797.5,466.8],[1071.5,491.8,1097.1,494.4],[1282.1,378.5,1284.3,404.2],[719.8,377.3,718.0,403.0],[1420.3,511.9,1446.0,513.7],[1035.5,565.9,1061.2,567.4],[2003.3,699.3,2004.7,725],[956,474.7,931.0,480.4],[697.1,520.2,672.3,527.1],[174.5,361.0,175.5,386.7],[738.9,440.1,736.6,465.7],[1107.5,361.2,1110.1,386.7],[65.6,366.7,91.3,366.1],[1104.7,375.0,1103.1,400.6],[706.3,129.8,732.0,128.2],[491.7,662.2,490.5,687.9],[1761.3,659.8,1760.7,685.5],[948.7,286.6,949.7,312.2],[699.1,378.5,699.5,404.1],[390.1,258.4,415.7,257.4],[1625.0,307.6,1625.9,333.2],[1980.8,548.2,1981.7,573.8],[1272.6,540.1,1273.3,565.7],[699.3,318.0,699.1,343.6],[829.7,283.1,830.1,308.7],[684.3,420.5,709.9,421.7],[0.6,372.5,26.1,371.2],[1321.5,61.9,1347.1,62.2],[707.4,378.5,708.8,404.1],[1918,685.8,1943.6,686.7],[1322.7,66.2,1348.3,66.5],[946.0,663.8,971.5,665.2],[1672.5,258.7,1672.8,284.3],[1807.8,263.4,1807.6,289.0],[0.6,546.5,26.2,546.7],[936.3,714.5,936.4,740.1],[900.7,455.2,900.6,480.8],[1708.2,563.4,1708.3,589.0],[1404.2,702.9,1404.7,728.5],[1130.3,458.7,1132.0,484.2],[1029.6,491.9,1055.1,490.2],[1234.1,379.7,1232.2,405.2],[285.6,534.9,260.9,540.9],[313.8,545.4,289,550.9],[446.1,242.3,421.3,247.4],[1384.5,139.9,1359.6,144.7],[1222.3,249.2,1227.7,273.7],[1227.1,591.7,1252.0,588.7],[415.5,119.2,420.2,143.9],[164.6,494.2,139.9,497.9],[1777.5,553.5,1777.5,657.5,1782.5,662.5,1783.5,667.5],[1905.5,619.5,1907.5,641.5,1905.5,642.5,1905.5,645.5,1907.5,650.5,1908.5,663.5,1906.5,670.5,1899.5,671.5,1892.5,669.5,1889.5,670.5,1884.5,668.5,1868.5,667.5,1863.5,664.5,1864.5,659.5],[1157.5,188.5,1164.5,188.5,1167.5,194.5,1167.5,249.5,1165.5,251.5,1167.5,258.5,1165.5,261.5,1166.5,264.5],[744.5,197.5,718.5,224.5,710.5,258.5,709.5,273.5],[1479.5,683.5,1557.5,687.5],[11.5,687.5,12.5,707.5,25.5,704.5,27.5,706.5,18.5,710.5,9.5,711.5,7.5,708.5,7.5,702.5,5.5,698.5,6.5,689.5,4.5,688.5,5.5,689.5],[1396.5,8.5,1397.5,10.5,1390.5,29.5,1392.5,33.5,1401.5,33.5,1403.5,31.5,1407.5,12.5,1404.5,12.5,1399.5,31.5],[752.5,337.5,750.5,340.5,767.5,342.5,770.5,345.5,769.5,349.5,743.5,353.5,734.5,358.5,719.5,359.5],[1205.5,340.5,1205.5,345.5,1209.5,351.5,1202.5,354.5,1206.5,360.5,1203.5,365.5,1202.5,373.5,1199.5,376.5,1196.5,374.5,1197.5,368.5,1201.5,362.5,1200.5,358.5,1198.5,357.5,1199.5,352.5,1195.5,351.5,1190.5,357.5,1189.5,356.5],[867.5,513.5,874.5,506.5,880.5,506.5,881.5,503.5,884.5,501.5,893.5,503.5,917.5,503.5,920.5,501.5,919.5,497.5,921.5,495.5,921.5,492.5,918.5,491.5,910.5,499.5,910.5,501.5],[1431.5,608.5,1442.5,608.5,1446.5,611.5,1443.5,615.5,1443.5,620.5,1445.5,623.5,1442.5,626.5,1444.5,628.5,1442.5,629.5,1444.5,631.5,1444.5,636.5,1441.5,639.5,1443.5,638.5,1445.5,642.5,1442.5,645.5,1428.5,644.5,1419.5,640.5],[193.5,414.5,194.5,429.5,190.5,454.5,190.5,477.5,186.5,489.5,187.5,490.5],[1761.5,688.5,1761.5,721.5,1759.5,723.5,1727.5,719.5,1726.5,710.5],[1987.5,29.5,1986.5,104.5],[471.5,118.5,487.5,154.5,494.5,166.5,495.5,176.5,500.5,184.5,501.5,193.5],[734.5,335.5,728.5,337.5,707.5,337.5,706.5,343.5,712.5,344.5,718.5,348.5,728.5,346.5,731.5,349.5,734.5,341.5,738.5,338.5,737.5,335.5],[770.5,374.5,769.5,410.5,767.5,412.5,760.5,405.5,760.5,376.5],[1796.5,158.5,1803.5,161.5,1805.5,163.5,1804.5,166.5,1808.5,167.5,1814.5,166.5,1817.5,163.5,1824.5,164.5,1826.5,168.5,1823.5,171.5,1820.5,168.5,1817.5,174.5,1819.5,177.5,1823.5,177.5,1830.5,185.5,1831.5,181.5,1829.5,179.5,1827.5,180.5],[1017.5,222.5,1012.5,230.5,1012.5,250.5,1021.5,273.5,1020.5,280.5,1015.5,275.5,1012.5,266.5],[61.5,677.5,61.5,695.5,74.5,692.5,77.5,694.5,68.5,698.5,59.5,699.5,57.5,697.5,55.5,678.5],[36.5,682.5,36.5,701.5,50.5,699.5,50.5,702.5,35.5,705.5,32.5,702.5,30.5,683.5],[53.5,209.5,51.5,212.5,45.5,215.5,41.5,215.5,38.5,213.5,28.5,213.5,25.5,215.5,25.5,218.5,28.5,221.5,38.5,219.5,42.5,222.5,51.5,218.5,60.5,227.5,62.5,227.5],[1040.5,503.5,1047.5,504.5,1053.5,509.5,1056.5,520.5,1023.5,541.5,1010.5,546.5],[1354.5,625.5,1374.5,626.5,1377.5,627.5,1380.5,631.5,1374.5,637.5,1363.5,637.5,1353.5,634.5,1341.5,634.5,1340.5,633.5,1343.5,631.5],[1224.5,392.5,1224.5,406.5,1219.5,411.5,1223.5,421.5,1215.5,429.5,1205.5,425.5,1202.5,422.5,1202.5,416.5,1208.5,409.5,1208.5,404.5],[1837.5,445.5,1907.5,447.5],[730.5,505.5,714.5,511.5,701.5,521.5,699.5,521.5,701.5,525.5,698.5,529.5,667.5,532.5],[233.5,386.5,231.5,414.5,231.5,455.5],[531.5,415.5,531.5,419.5,526.5,425.5,521.5,425.5,517.5,428.5,511.5,428.5,507.5,426.5,501.5,426.5,497.5,430.5,482.5,428.5,480.5,430.5,477.5,442.5],[985.5,510.5,961.5,514.5,956.5,520.5,939.5,532.5,927.5,535.5,925.5,538.5,927.5,543.5],[1361.5,513.5,1362.5,515.5,1360.5,517.5,1348.5,521.5,1331.5,532.5,1334.5,553.5,1334.5,567.5],[1191.5,516.5,1192.5,518.5,1189.5,521.5,1187.5,521.5,1175.5,530.5,1165.5,535.5,1157.5,536.5,1152.5,540.5,1148.5,537.5,1154.5,534.5,1155.5,530.5,1149.5,529.5,1147.5,527.5,1148.5,529.5],[1211.5,687.5,1211.5,728.5,1213.5,736.5,1211.5,739.5,1211.5,754.5],[604.5,242.5,613.5,242.5,622.5,246.5,600.5,247.5,599.5,255.5,602.5,262.5,607.5,265.5,609.5,263.5,612.5,263.5],[266.5,286.5,268.5,284.5,271.5,286.5,268.5,289.5,270.5,301.5,272.5,303.5,276.5,303.5,278.5,307.5,282.5,310.5,284.5,319.5,282.5,322.5,273.5,324.5,267.5,323.5,264.5,320.5,263.5,321.5],[165.5,313.5,168.5,315.5,165.5,321.5,165.5,326.5,173.5,328.5,170.5,331.5,166.5,331.5,163.5,329.5,160.5,322.5,151.5,322.5,148.5,320.5,148.5,316.5,141.5,315.5,139.5,313.5,140.5,315.5],[1757.5,634.5,1745.5,637.5,1743.5,639.5,1720.5,690.5,1721.5,689.5],[552.5,325.5,569.5,329.5,573.5,331.5,576.5,335.5,580.5,350.5,584.5,356.5,582.5,365.5,574.5,371.5,576.5,370.5],[929.5,330.5,930.5,332.5,936.5,331.5,941.5,340.5,955.5,344.5,955.5,339.5,948.5,338.5,942.5,335.5,944.5,331.5,954.5,330.5],[917.5,405.5,917.5,414.5,921.5,419.5,920.5,433.5,922.5,436.5,922.5,452.5,925.5,455.5,924.5,458.5,920.5,456.5,919.5,464.5],[1377.5,433.5,1374.5,437.5,1371.5,453.5,1373.5,455.5,1386.5,455.5,1387.5,436.5,1384.5,433.5,1378.5,433.5],[641.5,529.5,639.5,531.5,634.5,527.5,605.5,524.5,594.5,527.5,576.5,526.5],[897.5,186.5,899.5,190.5,899.5,204.5,896.5,204.5,896.5,196.5,894.5,196.5,892.5,207.5,894.5,210.5,898.5,210.5,900.5,213.5,890.5,218.5,892.5,217.5],[262.5,327.5,275.5,327.5,278.5,330.5,278.5,341.5,283.5,349.5,285.5,359.5,287.5,362.5,286.5,366.5,284.5,365.5,281.5,357.5],[279.5,641.5,332.5,647.5,343.5,647.5],[1205.5,700.5,1204.5,722.5,1202.5,724.5,1200.5,722.5,1200.5,711.5,1196.5,711.5,1194.5,714.5,1194.5,727.5,1197.5,728.5,1201.5,724.5],[25.5,317.5,32.5,323.5,32.5,327.5,36.5,327.5,36.5,321.5,38.5,319.5,44.5,325.5,51.5,324.5,56.5,320.5,77.5,319.5],[108.5,667.5,108.5,683.5,111.5,684.5,120.5,682.5,120.5,685.5,107.5,688.5,104.5,685.5,104.5,669.5],[1123.5,189.5,1139.5,189.5,1143.5,191.5,1145.5,197.5,1145.5,217.5,1147.5,220.5,1145.5,226.5,1150.5,231.5,1149.5,230.5],[581.5,275.5,643.5,275.5],[920.5,341.5,918.5,343.5,918.5,346.5,914.5,347.5,912.5,351.5,920.5,359.5,926.5,360.5,928.5,362.5,926.5,368.5,926.5,375.5,924.5,377.5,920.5,375.5,920.5,361.5],[1032.5,406.5,1024.5,428.5,1002.5,467.5,1003.5,466.5],[1273.5,420.5,1277.5,419.5,1284.5,425.5,1280.5,445.5,1280.5,468.5,1282.5,474.5,1282.5,472.5],[1025.5,560.5,1028.5,562.5,1053.5,561.5,1073.5,564.5,1087.5,563.5],[1797.5,550.5,1796.5,611.5],[1911.5,703.5,1909.5,705.5,1909.5,708.5,1913.5,708.5,1917.5,712.5,1917.5,728.5,1915.5,730.5,1908.5,730.5,1905.5,727.5,1907.5,721.5,1905.5,709.5,1904.5,710.5],[1417.5,87.5,1416.5,91.5,1441.5,100.5,1445.5,98.5,1421.5,88.5,1418.5,88.5],[1010.5,273.5,1009.5,278.5,1013.5,285.5,1014.5,304.5,1010.5,309.5,1012.5,314.5,1006.5,315.5,999.5,313.5,999.5,307.5],[1189.5,498.5,1180.5,511.5,1168.5,522.5,1168.5,525.5,1172.5,525.5,1180.5,518.5,1194.5,500.5,1194.5,498.5],[408.5,571.5,425.5,571.5,428.5,574.5,432.5,573.5,433.5,574.5,431.5,576.5,433.5,579.5,439.5,581.5,443.5,585.5,443.5,592.5,444.5,593.5,451.5,593.5,456.5,598.5,456.5,604.5,459.5,606.5,463.5,605.5,466.5,606.5,469.5,609.5,470.5,613.5],[730.5,588.5,745.5,671.5],[1873.5,169.5,1870.5,172.5,1866.5,171.5,1866.5,176.5,1871.5,176.5,1873.5,179.5,1873.5,183.5,1880.5,187.5,1878.5,193.5,1884.5,193.5,1886.5,196.5,1885.5,200.5,1879.5,201.5,1878.5,204.5],[839.5,319.5,840.5,325.5,842.5,326.5,861.5,325.5,863.5,327.5,863.5,330.5,884.5,330.5,886.5,332.5,886.5,334.5,884.5,335.5],[804.5,402.5,805.5,405.5,802.5,421.5,802.5,431.5,797.5,450.5,797.5,454.5,800.5,461.5],[845.5,529.5,855.5,523.5,867.5,519.5,874.5,519.5,875.5,518.5,888.5,519.5,890.5,518.5,898.5,521.5,906.5,521.5,908.5,523.5,907.5,530.5,904.5,537.5,908.5,538.5,907.5,537.5],[612.5,286.5,605.5,287.5,600.5,290.5,589.5,289.5,587.5,295.5,587.5,301.5,610.5,303.5],[1245.5,373.5,1244.5,385.5,1241.5,393.5,1242.5,404.5,1241.5,408.5,1238.5,411.5,1238.5,417.5,1236.5,419.5,1227.5,418.5,1225.5,420.5],[1070.5,433.5,1064.5,439.5,1066.5,465.5,1070.5,490.5],[1810.5,584.5,1808.5,590.5,1810.5,593.5,1809.5,605.5,1811.5,610.5,1809.5,641.5],[1872.5,736.5,1914.5,739.5,1916.5,741.5,1918.5,754.5],[93.5,422.5,92.5,423.5,74.5,423.5,73.5,424.5,46.5,426.5,46.5,441.5,45.5,442.5,46.5,444.5,46.5,452.5,45.5,453.5,46.5,458.5],[2028.5,492.5,2028.5,571.5],[796.5,196.5,806.5,195.5,824.5,198.5,820.5,203.5,821.5,207.5,818.5,220.5,816.5,223.5,814.5,223.5],[261.5,327.5,260.5,331.5,262.5,334.5,265.5,334.5,268.5,331.5,275.5,332.5,275.5,353.5,279.5,356.5,278.5,347.5],[56.5,336.5,58.5,339.5,75.5,339.5,82.5,337.5,104.5,348.5,109.5,352.5,108.5,350.5],[141.5,523.5,190.5,526.5,197.5,525.5],[1266.5,31.5,1267.5,34.5,1260.5,42.5,1255.5,42.5,1247.5,45.5,1223.5,37.5,1219.5,37.5,1218.5,34.5],[442.5,356.5,433.5,359.5,430.5,364.5,430.5,372.5,433.5,376.5,432.5,377.5,422.5,376.5,418.5,374.5,414.5,369.5,400.5,362.5,392.5,364.5,388.5,367.5,383.5,365.5],[1843.5,542.5,1841.5,553.5,1842.5,565.5,1840.5,568.5,1841.5,574.5,1837.5,575.5,1837.5,577.5,1840.5,577.5,1842.5,579.5,1841.5,580.5,1851.5,581.5,1852.5,582.5,1851.5,583.5,1843.5,583.5,1842.5,582.5,1841.5,583.5,1841.5,586.5,1849.5,588.5],[198.5,317.5,201.5,314.5,203.5,314.5,206.5,317.5,218.5,317.5,224.5,314.5,230.5,314.5,232.5,316.5,233.5,323.5,235.5,323.5,237.5,316.5,236.5,312.5],[107.5,322.5,108.5,325.5,106.5,327.5,87.5,327.5,84.5,324.5,75.5,323.5,75.5,326.5,72.5,329.5,72.5,333.5,77.5,333.5,80.5,335.5],[920.5,376.5,918.5,388.5,920.5,390.5,924.5,389.5,926.5,391.5,926.5,400.5,930.5,404.5,929.5,407.5,925.5,407.5,924.5,404.5,920.5,402.5,920.5,400.5,924.5,398.5],[1781.5,423.5,1783.5,423.5,1787.5,427.5,1786.5,441.5,1783.5,443.5,1781.5,448.5,1778.5,474.5],[1829.5,631.5,1826.5,634.5,1826.5,636.5,1831.5,647.5,1828.5,650.5,1825.5,649.5,1820.5,650.5,1820.5,652.5,1827.5,654.5,1827.5,658.5,1822.5,659.5,1823.5,660.5,1822.5,661.5,1850.5,665.5],[1974.5,361.5,1976.5,372.5,1973.5,385.5,1973.5,397.5,1970.5,401.5,1970.5,403.5,1968.5,404.5,1967.5,401.5,1973.5,373.5],[463.5,117.5,464.5,121.5,470.5,126.5,476.5,141.5,477.5,151.5,474.5,157.5,475.5,156.5,477.5,158.5,476.5,161.5,480.5,165.5,479.5,166.5],[1216.5,245.5,1217.5,253.5,1215.5,263.5,1221.5,275.5,1223.5,298.5],[840.5,346.5,863.5,348.5,863.5,358.5,858.5,378.5],[890.5,367.5,890.5,381.5,894.5,392.5,892.5,395.5,887.5,387.5,882.5,370.5],[1203.5,382.5,1202.5,391.5,1198.5,395.5,1200.5,411.5,1197.5,418.5,1193.5,422.5,1193.5,434.5],[868.5,664.5,846.5,674.5,840.5,675.5,830.5,681.5,821.5,684.5,820.5,683.5,818.5,686.5,816.5,686.5],[894.5,703.5,895.5,721.5,886.5,724.5,882.5,727.5,883.5,730.5,880.5,738.5,881.5,749.5],[613.5,287.5,625.5,287.5,638.5,294.5,647.5,296.5,656.5,295.5,655.5,292.5,652.5,290.5,654.5,292.5],[1182.5,312.5,1194.5,312.5,1196.5,315.5,1192.5,318.5,1182.5,317.5,1179.5,315.5,1179.5,321.5,1183.5,325.5,1182.5,330.5,1185.5,333.5,1184.5,332.5],[925.5,419.5,928.5,420.5,929.5,426.5,929.5,450.5,932.5,457.5,932.5,469.5],[1418.5,379.5,1420.5,398.5,1419.5,404.5,1416.5,408.5,1416.5,431.5],[617.5,489.5,599.5,492.5,597.5,499.5,590.5,505.5,570.5,507.5],[1352.5,497.5,1332.5,506.5,1331.5,516.5,1340.5,514.5,1353.5,507.5],[1803.5,629.5,1802.5,645.5,1804.5,649.5,1802.5,654.5,1802.5,661.5,1804.5,664.5,1803.5,671.5,1805.5,674.5,1805.5,681.5],[1715.5,699.5,1716.5,704.5,1714.5,718.5,1690.5,716.5,1686.5,714.5,1687.5,709.5],[1605.5,247.5,1605.5,276.5,1604.5,277.5,1605.5,278.5,1605.5,301.5,1602.5,303.5,1599.5,303.5,1597.5,301.5,1597.5,296.5,1598.5,295.5,1602.5,297.5,1602.5,296.5],[1790.5,13.5,1781.5,16.5,1790.5,28.5,1798.5,24.5,1801.5,25.5,1789.5,33.5,1784.5,30.5,1786.5,32.5],[439.5,114.5,441.5,117.5,440.5,128.5,456.5,128.5,457.5,125.5,454.5,122.5,452.5,115.5,449.5,116.5,451.5,120.5,450.5,121.5],[962.5,152.5,962.5,203.5],[1730.5,351.5,1725.5,353.5,1724.5,361.5,1722.5,364.5,1719.5,360.5,1719.5,356.5,1721.5,353.5,1712.5,353.5,1711.5,361.5,1706.5,366.5],[1820.5,360.5,1820.5,381.5,1818.5,383.5,1804.5,383.5,1801.5,375.5,1796.5,370.5],[1025.5,407.5,1019.5,417.5,1014.5,433.5,1010.5,439.5,1003.5,458.5],[1471.5,536.5,1463.5,538.5,1425.5,538.5,1420.5,540.5],[1135.5,549.5,1118.5,560.5,1114.5,568.5,1108.5,566.5,1105.5,563.5,1106.5,566.5,1103.5,566.5,1102.5,569.5,1095.5,573.5],[2018.5,560.5,2018.5,611.5],[1197.5,521.5,1199.5,523.5,1213.5,523.5,1214.5,524.5,1242.5,523.5,1243.5,524.5,1267.5,525.5],[1080.5,291.5,1079.5,299.5,1076.5,302.5,1075.5,307.5,1083.5,323.5,1087.5,324.5,1088.5,321.5,1084.5,312.5,1085.5,310.5],[1798.5,333.5,1802.5,338.5,1807.5,351.5,1804.5,354.5,1795.5,354.5,1794.5,367.5,1792.5,366.5,1791.5,361.5],[1261.5,418.5,1264.5,420.5,1263.5,425.5,1264.5,432.5,1266.5,434.5,1266.5,467.5],[1476.5,380.5,1475.5,384.5,1473.5,386.5,1470.5,386.5,1468.5,395.5,1464.5,400.5,1459.5,411.5,1457.5,419.5,1458.5,427.5],[247.5,561.5,244.5,564.5,198.5,581.5],[1815.5,578.5,1815.5,618.5,1816.5,626.5,1817.5,625.5],[568.5,699.5,566.5,707.5,561.5,711.5,557.5,710.5,532.5,718.5,527.5,717.5,525.5,715.5,526.5,714.5],[923.5,331.5,924.5,337.5,928.5,343.5,927.5,347.5,923.5,351.5,924.5,354.5,927.5,354.5,929.5,349.5,940.5,358.5,941.5,369.5,944.5,378.5,944.5,382.5,942.5,386.5],[1806.5,52.5,1810.5,52.5,1812.5,55.5,1810.5,57.5,1808.5,56.5,1804.5,58.5,1809.5,68.5,1813.5,66.5,1816.5,69.5,1808.5,71.5,1808.5,74.5,1812.5,79.5,1811.5,80.5],[408.5,110.5,409.5,130.5,407.5,133.5,381.5,132.5],[1798.5,327.5,1800.5,326.5,1803.5,329.5,1802.5,333.5,1807.5,340.5,1809.5,349.5,1813.5,350.5,1816.5,353.5,1820.5,353.5,1824.5,357.5,1824.5,365.5],[826.5,348.5,828.5,351.5,846.5,360.5,853.5,366.5,856.5,381.5,855.5,387.5],[1191.5,362.5,1182.5,373.5,1177.5,371.5,1173.5,372.5,1172.5,382.5,1169.5,391.5,1169.5,400.5],[560.5,392.5,569.5,395.5,574.5,402.5,576.5,410.5,582.5,422.5,582.5,426.5,580.5,428.5,581.5,429.5,577.5,433.5],[15.5,351.5,18.5,349.5,33.5,354.5,35.5,356.5,32.5,359.5,24.5,362.5,22.5,364.5,21.5,361.5,25.5,355.5,21.5,355.5,16.5,359.5,6.5,360.5,0.5,364.5,1.5,364.5],[1038.5,504.5,1036.5,505.5,1036.5,507.5,1039.5,508.5,1038.5,509.5,1036.5,509.5,1021.5,525.5,1009.5,532.5,1000.5,540.5,997.5,541.5,995.5,539.5,996.5,538.5,995.5,537.5,994.5,539.5,981.5,539.5],[420.5,147.5,420.5,162.5,426.5,172.5,426.5,186.5,428.5,195.5],[1125.5,255.5,1127.5,259.5,1127.5,270.5,1131.5,288.5,1130.5,293.5,1134.5,297.5,1135.5,303.5],[12.5,326.5,13.5,330.5,11.5,334.5,12.5,337.5,10.5,339.5,11.5,341.5,15.5,341.5,21.5,346.5,26.5,347.5,37.5,342.5,43.5,343.5,42.5,342.5],[70.5,342.5,66.5,348.5,68.5,350.5,78.5,351.5,87.5,355.5,96.5,355.5,99.5,358.5,99.5,361.5,94.5,366.5],[828.5,381.5,827.5,391.5,834.5,429.5],[1302.5,423.5,1305.5,454.5,1322.5,455.5],[1192.5,524.5,1193.5,523.5,1197.5,526.5,1207.5,527.5,1240.5,527.5],[1102.5,556.5,1106.5,559.5,1104.5,561.5,1091.5,564.5,1087.5,567.5,1062.5,569.5],[1864.5,582.5,1865.5,586.5,1863.5,590.5,1866.5,594.5,1865.5,600.5,1861.5,601.5,1841.5,599.5,1841.5,594.5,1840.5,595.5],[1456.5,594.5,1456.5,608.5,1453.5,617.5,1454.5,625.5,1462.5,627.5,1464.5,626.5,1466.5,619.5],[723.5,606.5,713.5,610.5,675.5,620.5],[1303.5,624.5,1304.5,634.5,1301.5,640.5,1301.5,649.5,1304.5,665.5,1302.5,667.5,1302.5,672.5],[1915.5,662.5,1914.5,666.5,1919.5,668.5,1958.5,666.5],[1112.5,725.5,1069.5,751.5,1067.5,754.5,1069.5,752.5],[342.5,259.5,333.5,268.5,331.5,268.5,328.5,271.5,310.5,281.5,307.5,284.5,300.5,287.5,297.5,290.5,295.5,290.5,283.5,298.5,279.5,299.5,278.5,301.5,279.5,300.5],[326.5,513.5,327.5,519.5,324.5,528.5,316.5,528.5,311.5,526.5,292.5,527.5,290.5,525.5,281.5,525.5,277.5,527.5,272.5,527.5],[85.5,673.5,85.5,690.5,89.5,690.5,94.5,688.5,98.5,688.5,99.5,689.5,98.5,690.5,83.5,693.5,82.5,692.5,82.5,683.5,79.5,681.5,79.5,674.5],[976.5,165.5,978.5,165.5,981.5,168.5,978.5,174.5,979.5,201.5,977.5,203.5,970.5,202.5],[443.5,219.5,443.5,235.5,439.5,238.5,422.5,242.5,415.5,248.5,418.5,246.5],[47.5,224.5,52.5,231.5,54.5,232.5,62.5,230.5,65.5,233.5,52.5,235.5,44.5,225.5,46.5,228.5],[157.5,277.5,160.5,275.5,184.5,275.5,190.5,276.5,192.5,279.5,188.5,281.5,182.5,279.5],[1006.5,357.5,1003.5,360.5,1004.5,364.5,1016.5,364.5,1024.5,361.5,1022.5,357.5,1007.5,357.5],[1028.5,432.5,1014.5,459.5,1001.5,478.5,1002.5,477.5],[1253.5,541.5,1254.5,544.5,1252.5,547.5,1255.5,585.5,1252.5,586.5],[305.5,591.5,308.5,587.5,319.5,588.5,321.5,591.5,322.5,600.5,320.5,602.5,318.5,602.5,313.5,597.5,306.5,596.5,306.5,598.5,308.5,597.5],[299.5,601.5,293.5,604.5,292.5,609.5,295.5,613.5,306.5,616.5,308.5,608.5,307.5,602.5,300.5,601.5],[1204.5,633.5,1204.5,677.5,1206.5,677.5,1205.5,676.5],[1768.5,633.5,1770.5,639.5,1770.5,680.5],[1550.5,0.5,1550.5,26.5,1568.5,37.5,1566.5,35.5],[1285.5,26.5,1287.5,28.5,1287.5,32.5,1284.5,34.5,1283.5,41.5,1279.5,46.5,1272.5,49.5,1260.5,49.5,1256.5,47.5,1257.5,48.5],[915.5,212.5,916.5,217.5,921.5,219.5,919.5,221.5,919.5,226.5,923.5,243.5,921.5,244.5,915.5,236.5,916.5,238.5],[1666.5,224.5,1663.5,228.5,1642.5,228.5,1639.5,247.5,1641.5,248.5],[1865.5,327.5,1865.5,334.5,1869.5,346.5,1870.5,373.5],[1120.5,542.5,1119.5,544.5,1111.5,548.5,1107.5,546.5,1097.5,546.5,1090.5,548.5,1091.5,551.5,1103.5,549.5],[1916.5,587.5,1920.5,589.5,1920.5,600.5,1922.5,604.5,1920.5,606.5,1921.5,618.5,1919.5,621.5,1919.5,625.5,1922.5,624.5,1922.5,627.5],[1136.5,727.5,1130.5,728.5,1120.5,737.5,1105.5,744.5,1091.5,754.5],[1193.5,683.5,1192.5,686.5,1179.5,693.5,1171.5,699.5,1170.5,701.5,1171.5,704.5,1169.5,706.5,1169.5,708.5,1172.5,708.5,1179.5,702.5,1185.5,699.5,1184.5,696.5,1172.5,704.5],[581.5,185.5,583.5,185.5,586.5,188.5,592.5,200.5,600.5,210.5,611.5,217.5,618.5,217.5],[770.5,331.5,770.5,333.5,767.5,336.5,743.5,336.5,742.5,342.5,745.5,342.5,748.5,338.5,745.5,341.5],[1044.5,442.5,1038.5,487.5],[1789.5,493.5,1788.5,531.5,1781.5,531.5],[333.5,540.5,334.5,551.5,332.5,554.5,301.5,566.5],[945.5,666.5,947.5,709.5,946.5,711.5],[663.5,341.5,672.5,341.5,677.5,344.5,674.5,345.5,676.5,347.5,675.5,349.5,677.5,353.5,677.5,357.5,675.5,359.5,670.5,358.5,670.5,353.5,672.5,350.5,671.5,345.5,664.5,345.5,661.5,347.5,659.5,346.5],[214.5,431.5,216.5,492.5],[886.5,356.5,885.5,355.5,887.5,354.5,893.5,361.5,905.5,384.5,904.5,385.5,902.5,384.5,889.5,360.5],[1467.5,34.5,1477.5,41.5,1493.5,49.5,1503.5,56.5,1525.5,68.5,1524.5,67.5],[241.5,326.5,241.5,328.5,245.5,329.5,241.5,331.5,236.5,331.5,236.5,333.5,238.5,333.5,240.5,335.5,240.5,348.5,239.5,349.5,240.5,357.5,247.5,360.5,256.5,358.5],[616.5,511.5,621.5,512.5,617.5,514.5,603.5,516.5,601.5,517.5,604.5,520.5,603.5,521.5,598.5,519.5,593.5,519.5,594.5,521.5,593.5,522.5,589.5,521.5,577.5,523.5],[1988.5,538.5,1992.5,537.5,1994.5,539.5,1996.5,546.5,1995.5,560.5,1998.5,572.5,2000.5,574.5,1999.5,580.5,2000.5,587.5,2002.5,589.5,2000.5,591.5],[1779.5,17.5,1790.5,11.5,1792.5,16.5,1794.5,18.5,1796.5,18.5,1792.5,9.5,1788.5,9.5,1781.5,13.5,1774.5,4.5,1776.5,0.5,1775.5,1.5,1773.5,0.5,1773.5,1.5],[1998.5,606.5,1997.5,607.5,2001.5,610.5,2000.5,618.5,2002.5,619.5,2005.5,635.5,2004.5,636.5,1994.5,636.5,1996.5,646.5,1995.5,647.5,1991.5,646.5],[1600.5,350.5,1597.5,353.5,1596.5,351.5,1589.5,351.5,1587.5,353.5,1586.5,359.5,1584.5,361.5,1582.5,355.5,1583.5,353.5,1582.5,350.5,1571.5,351.5,1569.5,354.5,1560.5,353.5],[1984.5,659.5,1986.5,661.5,1984.5,663.5,1985.5,667.5,1983.5,669.5,1985.5,671.5,1985.5,673.5,1983.5,674.5,1985.5,676.5,1985.5,680.5,1983.5,682.5,1983.5,684.5,1987.5,687.5,1988.5,692.5,1983.5,693.5,1982.5,696.5,1985.5,696.5,1989.5,699.5,1994.5,698.5],[781.5,644.5,781.5,699.5],[1131.5,0.5,1131.5,25.5,1160.5,34.5],[649.5,587.5,651.5,587.5,653.5,589.5,645.5,592.5,642.5,590.5,636.5,590.5,631.5,592.5,633.5,595.5,634.5,594.5,658.5,593.5],[869.5,252.5,868.5,255.5,869.5,257.5,869.5,274.5,870.5,277.5,872.5,277.5,872.5,261.5,871.5,260.5,871.5,252.5,870.5,252.5],[1925.5,530.5,1967.5,530.5,1968.5,531.5,1976.5,531.5,1977.5,533.5],[22.5,556.5,23.5,557.5,23.5,589.5,24.5,590.5,24.5,607.5,23.5,608.5,24.5,608.5],[644.5,610.5,651.5,610.5,653.5,612.5,665.5,610.5,666.5,612.5,662.5,613.5,659.5,616.5,656.5,615.5,638.5,618.5,637.5,616.5],[1483.5,707.5,1485.5,708.5,1501.5,708.5,1503.5,710.5,1507.5,711.5,1536.5,712.5],[850.5,254.5,853.5,282.5,855.5,287.5,856.5,306.5],[70.5,342.5,82.5,345.5,99.5,352.5,102.5,355.5,102.5,362.5,104.5,365.5,103.5,366.5,94.5,366.5],[1148.5,404.5,1156.5,412.5,1153.5,414.5,1155.5,418.5,1151.5,422.5,1141.5,416.5,1140.5,409.5,1142.5,408.5,1142.5,406.5,1139.5,405.5,1139.5,397.5],[1328.5,397.5,1332.5,399.5,1340.5,399.5,1341.5,401.5,1340.5,402.5,1339.5,401.5,1338.5,403.5,1337.5,402.5,1323.5,402.5,1319.5,400.5,1309.5,399.5,1309.5,401.5,1312.5,401.5],[793.5,408.5,792.5,409.5,792.5,438.5,794.5,442.5,794.5,450.5,791.5,458.5,793.5,456.5],[1253.5,470.5,1252.5,471.5,1253.5,472.5,1252.5,475.5,1253.5,481.5,1253.5,506.5,1252.5,507.5,1253.5,508.5,1252.5,509.5,1244.5,509.5,1244.5,514.5],[1100.5,484.5,1099.5,485.5,1099.5,493.5,1103.5,496.5,1104.5,502.5,1097.5,507.5,1097.5,510.5,1101.5,507.5,1103.5,508.5,1106.5,507.5,1118.5,493.5],[1203.5,702.5,1205.5,754.5],[1433.5,379.5,1438.5,381.5,1437.5,384.5,1438.5,424.5,1437.5,426.5,1438.5,425.5],[1981.5,453.5,1980.5,493.5,1982.5,493.5,1982.5,484.5],[1854.5,596.5,1867.5,598.5,1865.5,600.5,1842.5,599.5,1841.5,598.5,1835.5,599.5,1834.5,598.5,1838.5,595.5,1837.5,595.5],[390.5,173.5,391.5,175.5,392.5,174.5,397.5,175.5,400.5,173.5,403.5,173.5,410.5,177.5,408.5,179.5,400.5,180.5,398.5,178.5,394.5,179.5,393.5,177.5,382.5,174.5],[409.5,179.5,413.5,180.5,414.5,197.5,413.5,198.5,411.5,198.5,404.5,193.5,385.5,184.5],[244.5,521.5,234.5,524.5,232.5,526.5,227.5,527.5,219.5,531.5,194.5,539.5],[467.5,146.5,465.5,146.5,465.5,150.5,463.5,152.5,459.5,151.5,457.5,152.5,453.5,147.5,451.5,148.5,451.5,150.5,449.5,152.5,446.5,150.5,443.5,153.5,443.5,156.5,441.5,158.5,442.5,165.5,441.5,169.5,443.5,168.5],[1121.5,725.5,1116.5,729.5,1114.5,728.5,1112.5,731.5,1110.5,731.5,1081.5,749.5,1076.5,754.5,1078.5,752.5],[605.5,530.5,620.5,530.5,629.5,532.5,630.5,534.5,629.5,535.5,625.5,533.5,608.5,532.5],[1477.5,285.5,1477.5,308.5,1480.5,309.5,1480.5,312.5,1477.5,314.5,1477.5,320.5,1486.5,320.5],[1269.5,421.5,1272.5,419.5,1277.5,419.5,1283.5,424.5,1287.5,424.5,1289.5,422.5,1290.5,423.5,1289.5,430.5,1291.5,436.5,1291.5,445.5,1295.5,446.5],[1813.5,440.5,1812.5,444.5,1808.5,444.5,1808.5,483.5],[1760.5,703.5,1741.5,703.5,1740.5,704.5,1736.5,703.5,1737.5,701.5,1758.5,701.5],[1274.5,568.5,1273.5,569.5,1274.5,570.5,1274.5,580.5,1273.5,581.5,1274.5,588.5,1273.5,589.5,1275.5,598.5,1274.5,599.5,1275.5,600.5,1274.5,606.5,1276.5,610.5,1276.5,614.5],[1330.5,605.5,1331.5,606.5,1331.5,624.5,1329.5,632.5,1327.5,633.5,1322.5,631.5,1319.5,632.5,1316.5,630.5,1314.5,631.5,1310.5,630.5],[1127.5,378.5,1125.5,377.5,1127.5,374.5,1127.5,370.5,1125.5,370.5,1123.5,367.5,1129.5,360.5,1129.5,356.5,1133.5,348.5,1131.5,345.5,1125.5,345.5,1124.5,342.5],[1253.5,374.5,1255.5,384.5,1255.5,394.5,1249.5,406.5,1253.5,408.5,1251.5,410.5,1252.5,411.5,1254.5,411.5,1255.5,409.5,1253.5,407.5],[1914.5,452.5,1959.5,456.5]],"fine":[[1374.5,0.5,1369.5,19.5,1373.5,20.5,1379.5,0.5],[229.5,260.5,234.5,264.5,231.5,266.5,221.5,266.5,214.5,268.5,196.5,266.5],[1124.5,267.5,1124.5,276.5,1127.5,288.5,1127.5,302.5,1129.5,309.5,1130.5,308.5],[971.5,332.5,978.5,332.5,988.5,337.5,998.5,336.5,1006.5,342.5,1014.5,345.5],[64.5,352.5,60.5,354.5,56.5,353.5,55.5,355.5,42.5,354.5,42.5,360.5,40.5,362.5,32.5,362.5,28.5,364.5],[594.5,472.5,589.5,475.5,577.5,476.5,579.5,482.5,578.5,487.5,580.5,492.5,577.5,495.5,576.5,502.5],[1867.5,546.5,1866.5,569.5,1864.5,571.5,1845.5,570.5],[2026.5,710.5,2026.5,754.5],[958.5,3.5,952.5,7.5,952.5,11.5,954.5,13.5,961.5,15.5,966.5,14.5,970.5,11.5,970.5,7.5,965.5,4.5,959.5,3.5],[834.5,299.5,836.5,309.5,839.5,311.5,860.5,318.5,865.5,318.5,868.5,315.5],[1619.5,340.5,1618.5,347.5,1620.5,350.5,1618.5,352.5,1607.5,352.5,1604.5,347.5,1605.5,341.5,1609.5,343.5,1610.5,348.5],[803.5,358.5,813.5,364.5,812.5,395.5],[441.5,360.5,437.5,367.5,438.5,373.5,441.5,377.5,447.5,377.5,449.5,375.5,450.5,368.5,447.5,362.5,442.5,360.5],[1257.5,375.5,1259.5,391.5,1257.5,395.5,1258.5,400.5,1256.5,404.5,1257.5,410.5,1260.5,415.5,1259.5,418.5],[1987.5,398.5,1987.5,441.5],[401.5,576.5,416.5,576.5,427.5,578.5,431.5,584.5,422.5,594.5],[471.5,697.5,472.5,708.5,470.5,718.5,473.5,739.5,474.5,738.5],[737.5,215.5,737.5,236.5,732.5,257.5],[935.5,227.5,932.5,230.5,931.5,244.5,935.5,245.5,935.5,240.5,938.5,232.5,938.5,227.5,936.5,227.5],[2074.5,410.5,2072.5,411.5,2072.5,413.5,2079.5,417.5,2076.5,420.5,2075.5,441.5,2082.5,443.5],[384.5,437.5,392.5,441.5,395.5,441.5,400.5,438.5,407.5,438.5,422.5,447.5,418.5,443.5],[217.5,512.5,205.5,518.5,196.5,517.5,189.5,520.5,180.5,520.5,177.5,518.5,175.5,519.5],[257.5,520.5,247.5,525.5,247.5,528.5,249.5,529.5,257.5,526.5,266.5,525.5,264.5,521.5,258.5,520.5],[933.5,674.5,937.5,677.5,936.5,712.5,938.5,713.5,937.5,712.5],[1803.5,28.5,1826.5,28.5,1834.5,34.5,1835.5,44.5],[897.5,149.5,900.5,153.5,900.5,161.5,899.5,164.5,893.5,169.5,893.5,177.5,890.5,185.5,891.5,186.5,892.5,183.5],[92.5,224.5,93.5,229.5,89.5,265.5],[1209.5,229.5,1227.5,229.5,1228.5,227.5,1227.5,225.5,1208.5,225.5],[1167.5,295.5,1166.5,309.5,1159.5,306.5,1146.5,307.5,1144.5,310.5,1140.5,310.5],[263.5,341.5,263.5,360.5,267.5,359.5,267.5,341.5],[1254.5,340.5,1252.5,350.5,1247.5,353.5,1244.5,351.5,1221.5,351.5],[814.5,393.5,820.5,393.5,822.5,395.5,821.5,421.5,819.5,428.5],[1176.5,388.5,1178.5,429.5],[868.5,501.5,873.5,506.5,860.5,517.5,856.5,519.5,838.5,518.5],[707.5,520.5,722.5,521.5,724.5,523.5,713.5,534.5,701.5,535.5],[1193.5,632.5,1193.5,673.5],[528.5,673.5,528.5,691.5,526.5,704.5,529.5,714.5],[1636.5,349.5,1637.5,352.5,1633.5,355.5,1614.5,356.5,1609.5,362.5,1603.5,365.5],[1282.5,347.5,1284.5,347.5,1290.5,355.5,1290.5,366.5,1288.5,372.5,1282.5,365.5,1282.5,360.5],[1124.5,350.5,1125.5,352.5,1121.5,361.5,1113.5,370.5,1113.5,366.5,1119.5,360.5,1118.5,358.5,1120.5,352.5],[1310.5,365.5,1310.5,394.5,1314.5,397.5,1320.5,397.5],[793.5,407.5,793.5,447.5],[1992.5,423.5,1991.5,454.5,1987.5,457.5,1985.5,455.5,1985.5,452.5],[400.5,598.5,391.5,604.5,384.5,604.5,381.5,601.5,367.5,601.5,363.5,604.5,360.5,604.5],[314.5,616.5,309.5,620.5,309.5,622.5,313.5,629.5,320.5,631.5,322.5,629.5,323.5,620.5,315.5,616.5],[1110.5,701.5,1082.5,717.5,1079.5,721.5,1078.5,720.5,1071.5,724.5],[1342.5,187.5,1355.5,188.5,1356.5,199.5,1354.5,201.5,1341.5,200.5],[1178.5,223.5,1195.5,224.5,1197.5,226.5,1196.5,228.5,1178.5,227.5],[1987.5,278.5,1989.5,284.5,1987.5,306.5,1991.5,307.5,1997.5,313.5],[1474.5,308.5,1475.5,333.5,1461.5,338.5],[811.5,330.5,812.5,333.5,810.5,337.5,812.5,339.5,824.5,339.5,826.5,337.5,826.5,334.5,824.5,332.5,813.5,333.5],[800.5,372.5,799.5,376.5,804.5,388.5,803.5,391.5,797.5,381.5,794.5,371.5],[1293.5,361.5,1300.5,368.5,1299.5,387.5,1302.5,393.5,1302.5,397.5,1304.5,397.5],[1156.5,372.5,1156.5,403.5,1152.5,407.5,1149.5,406.5],[966.5,413.5,970.5,431.5,980.5,452.5],[1127.5,532.5,1126.5,535.5,1128.5,536.5,1144.5,521.5,1146.5,523.5,1145.5,511.5,1142.5,511.5],[1028.5,19.5,1037.5,20.5,1066.5,29.5],[1208.5,27.5,1208.5,29.5,1212.5,31.5,1232.5,32.5,1230.5,34.5,1220.5,34.5],[481.5,165.5,485.5,168.5,483.5,171.5,481.5,169.5,478.5,170.5,476.5,166.5,468.5,166.5,464.5,164.5,460.5,168.5,457.5,165.5,459.5,168.5],[408.5,135.5,409.5,144.5,404.5,150.5,398.5,151.5,395.5,149.5,391.5,149.5,386.5,151.5,384.5,148.5,382.5,149.5],[1178.5,193.5,1191.5,195.5,1194.5,198.5,1194.5,220.5],[998.5,218.5,1008.5,214.5,1010.5,217.5,1018.5,219.5,1026.5,228.5,1033.5,232.5],[1850.5,265.5,1849.5,274.5,1843.5,293.5,1845.5,296.5,1843.5,303.5],[93.5,278.5,92.5,289.5,95.5,301.5,95.5,308.5,93.5,310.5,89.5,310.5],[209.5,319.5,209.5,326.5,207.5,328.5,207.5,333.5,204.5,338.5,202.5,357.5],[664.5,345.5,660.5,348.5,659.5,351.5,660.5,358.5,664.5,362.5,672.5,363.5,677.5,355.5,676.5,351.5],[294.5,377.5,287.5,389.5,286.5,395.5,280.5,402.5,277.5,415.5],[899.5,425.5,900.5,446.5,898.5,448.5,895.5,444.5,897.5,434.5],[1149.5,591.5,1128.5,602.5,1124.5,602.5,1123.5,609.5,1129.5,609.5],[750.5,625.5,751.5,663.5],[1547.5,0.5,1547.5,22.5,1546.5,23.5,1533.5,15.5,1534.5,16.5],[1505.5,77.5,1505.5,83.5,1514.5,93.5,1521.5,92.5,1524.5,88.5,1521.5,87.5,1516.5,90.5],[410.5,161.5,412.5,168.5,407.5,171.5,382.5,170.5],[465.5,170.5,461.5,172.5,443.5,171.5,441.5,174.5,441.5,178.5,447.5,178.5,445.5,178.5],[25.5,233.5,29.5,234.5,31.5,237.5,31.5,246.5,33.5,256.5,36.5,262.5,36.5,267.5],[1145.5,254.5,1143.5,257.5,1143.5,265.5,1144.5,268.5,1151.5,267.5,1151.5,256.5,1149.5,254.5,1146.5,254.5],[266.5,291.5,267.5,301.5,259.5,306.5,259.5,316.5,261.5,325.5],[655.5,299.5,652.5,301.5,634.5,300.5,618.5,302.5],[1241.5,303.5,1234.5,305.5,1233.5,326.5,1236.5,329.5,1241.5,331.5,1240.5,330.5],[1892.5,313.5,1891.5,319.5,1893.5,324.5,1889.5,331.5,1893.5,336.5,1895.5,343.5,1901.5,345.5,1900.5,344.5],[1208.5,316.5,1210.5,318.5,1212.5,316.5,1219.5,316.5,1224.5,321.5,1223.5,324.5,1216.5,323.5,1214.5,321.5,1210.5,321.5,1208.5,323.5],[1243.5,354.5,1241.5,362.5,1237.5,366.5,1235.5,371.5,1231.5,372.5,1230.5,370.5,1234.5,365.5,1237.5,356.5],[914.5,357.5,912.5,361.5,911.5,385.5,908.5,381.5,909.5,376.5],[1117.5,427.5,1122.5,434.5,1120.5,464.5],[770.5,433.5,770.5,470.5],[946.5,500.5,951.5,500.5,963.5,509.5,983.5,505.5],[345.5,648.5,382.5,651.5],[9.5,8.5,25.5,10.5,29.5,13.5,29.5,29.5],[838.5,196.5,838.5,200.5,840.5,203.5,838.5,205.5,835.5,203.5,826.5,203.5,823.5,206.5,824.5,211.5,821.5,218.5],[1396.5,197.5,1421.5,201.5,1423.5,212.5],[1621.5,263.5,1621.5,274.5,1619.5,277.5,1616.5,277.5,1616.5,288.5,1617.5,290.5,1623.5,290.5],[194.5,275.5,196.5,274.5,200.5,276.5,213.5,276.5,218.5,283.5,228.5,283.5],[846.5,271.5,845.5,294.5,850.5,302.5,849.5,307.5],[1620.5,298.5,1621.5,297.5,1623.5,299.5,1622.5,332.5],[48.5,329.5,46.5,340.5,43.5,340.5,38.5,337.5,32.5,337.5,26.5,339.5,29.5,342.5],[1224.5,357.5,1214.5,373.5,1210.5,393.5],[549.5,346.5,551.5,347.5,555.5,358.5,560.5,363.5,565.5,363.5,566.5,361.5,559.5,355.5,557.5,351.5],[612.5,421.5,616.5,424.5,621.5,425.5,644.5,425.5,648.5,423.5],[764.5,434.5,764.5,470.5],[846.5,468.5,847.5,485.5,850.5,489.5,836.5,503.5],[1185.5,493.5,1186.5,494.5,1176.5,507.5,1168.5,515.5,1159.5,518.5,1157.5,521.5,1159.5,519.5],[1144.5,540.5,1133.5,548.5,1123.5,552.5,1109.5,561.5,1108.5,560.5],[141.5,550.5,177.5,551.5],[1297.5,102.5,1290.5,113.5,1269.5,110.5,1266.5,108.5],[1717.5,149.5,1717.5,184.5],[1125.5,230.5,1126.5,233.5,1123.5,236.5,1126.5,234.5,1133.5,237.5,1138.5,234.5,1146.5,237.5,1152.5,235.5],[510.5,237.5,499.5,245.5,485.5,245.5,480.5,241.5,482.5,239.5,480.5,239.5],[259.5,285.5,260.5,293.5,256.5,296.5,256.5,299.5,247.5,311.5,239.5,312.5],[1032.5,316.5,1033.5,337.5,1040.5,344.5,1034.5,337.5],[1266.5,348.5,1269.5,347.5,1270.5,350.5,1267.5,352.5,1266.5,358.5,1260.5,370.5,1267.5,373.5],[1754.5,352.5,1748.5,355.5,1744.5,353.5,1736.5,355.5,1735.5,363.5,1730.5,370.5,1732.5,368.5],[441.5,356.5,451.5,357.5,456.5,361.5,459.5,367.5,461.5,377.5,460.5,380.5],[789.5,368.5,792.5,374.5,794.5,387.5,799.5,395.5,799.5,398.5,803.5,398.5],[789.5,374.5,789.5,385.5,791.5,392.5,797.5,404.5,802.5,405.5],[530.5,395.5,527.5,399.5,530.5,410.5,540.5,411.5,538.5,414.5,531.5,413.5],[1330.5,426.5,1330.5,440.5,1341.5,442.5,1340.5,444.5,1335.5,445.5,1333.5,443.5],[1006.5,554.5,1009.5,556.5,1008.5,559.5,993.5,555.5,979.5,556.5],[405.5,583.5,407.5,585.5,414.5,586.5,418.5,589.5,418.5,599.5,425.5,600.5,426.5,602.5,428.5,602.5],[759.5,719.5,759.5,754.5],[34.5,12.5,52.5,15.5,53.5,31.5],[1793.5,48.5,1797.5,53.5,1796.5,59.5,1802.5,66.5,1801.5,73.5,1804.5,77.5,1804.5,82.5],[1461.5,58.5,1457.5,61.5,1456.5,65.5,1459.5,68.5,1468.5,67.5,1471.5,63.5,1467.5,58.5,1462.5,58.5],[1543.5,61.5,1556.5,61.5,1566.5,71.5,1562.5,75.5,1556.5,75.5],[514.5,147.5,506.5,150.5,505.5,155.5,508.5,169.5,515.5,171.5],[447.5,183.5,446.5,184.5,448.5,186.5,456.5,188.5,461.5,193.5,475.5,194.5,479.5,192.5],[607.5,248.5,615.5,253.5,631.5,256.5,634.5,262.5,633.5,265.5],[444.5,291.5,441.5,294.5,441.5,300.5,449.5,305.5,451.5,303.5,450.5,294.5,445.5,291.5],[717.5,440.5,717.5,453.5,719.5,464.5,724.5,463.5,729.5,465.5],[705.5,442.5,705.5,465.5,707.5,467.5,713.5,467.5,716.5,465.5],[1809.5,443.5,1809.5,477.5],[1908.5,457.5,1909.5,478.5,1912.5,484.5,1912.5,488.5,1910.5,490.5],[871.5,492.5,863.5,500.5,854.5,499.5,852.5,502.5,846.5,504.5,841.5,508.5],[885.5,521.5,883.5,523.5,876.5,523.5,864.5,530.5,852.5,532.5],[964.5,530.5,954.5,532.5,954.5,534.5,962.5,535.5,968.5,534.5,970.5,532.5,968.5,530.5,965.5,530.5],[1116.5,549.5,1116.5,552.5,1111.5,556.5,1109.5,556.5,1107.5,552.5,1104.5,551.5,1087.5,557.5],[58.5,17.5,65.5,16.5,76.5,19.5,78.5,25.5,78.5,34.5],[1796.5,37.5,1796.5,39.5,1792.5,43.5,1788.5,40.5,1780.5,39.5,1780.5,42.5,1784.5,45.5,1790.5,46.5,1792.5,44.5],[982.5,174.5,984.5,176.5,983.5,202.5,988.5,203.5],[1786.5,190.5,1795.5,190.5,1799.5,193.5,1799.5,195.5,1795.5,199.5,1797.5,200.5,1792.5,206.5,1786.5,203.5],[1335.5,245.5,1335.5,277.5],[1331.5,292.5,1329.5,298.5,1331.5,305.5,1329.5,309.5,1326.5,310.5,1324.5,307.5,1320.5,307.5,1319.5,312.5],[535.5,299.5,532.5,301.5,529.5,300.5,509.5,303.5,502.5,302.5],[1759.5,313.5,1760.5,317.5,1757.5,320.5,1754.5,332.5,1748.5,338.5,1750.5,345.5],[796.5,354.5,795.5,360.5,801.5,365.5,801.5,370.5,799.5,371.5,794.5,364.5,788.5,361.5,789.5,362.5],[1354.5,394.5,1357.5,396.5,1364.5,397.5,1378.5,396.5,1379.5,402.5,1381.5,403.5,1380.5,402.5],[658.5,412.5,652.5,416.5,652.5,420.5,663.5,422.5,663.5,414.5,659.5,412.5],[1046.5,513.5,1043.5,517.5,1038.5,516.5,1030.5,520.5,1027.5,525.5,1017.5,533.5],[28.5,618.5,28.5,623.5,0.5,628.5],[82.5,20.5,84.5,19.5,99.5,22.5,101.5,24.5,101.5,37.5],[618.5,139.5,622.5,138.5,628.5,143.5,635.5,146.5,644.5,145.5,647.5,139.5],[1888.5,173.5,1889.5,172.5,1891.5,174.5,1899.5,176.5,1898.5,178.5,1891.5,181.5,1888.5,184.5,1891.5,189.5,1890.5,193.5],[979.5,211.5,984.5,221.5,998.5,229.5,1003.5,237.5],[1096.5,264.5,1100.5,268.5,1110.5,272.5,1113.5,275.5,1116.5,290.5],[263.5,270.5,262.5,278.5,259.5,280.5,259.5,283.5,264.5,282.5,266.5,276.5,266.5,271.5,264.5,270.5],[1536.5,316.5,1537.5,325.5,1534.5,328.5,1534.5,348.5],[1999.5,358.5,1999.5,370.5,1997.5,375.5,1999.5,384.5,1996.5,389.5,1997.5,388.5],[504.5,369.5,503.5,370.5,517.5,370.5,528.5,373.5,534.5,372.5],[1803.5,389.5,1803.5,400.5,1824.5,401.5],[1073.5,400.5,1072.5,417.5,1067.5,432.5],[1423.5,406.5,1420.5,409.5,1420.5,431.5,1424.5,431.5,1425.5,433.5],[440.5,426.5,451.5,426.5,456.5,428.5,463.5,437.5,463.5,444.5],[1773.5,453.5,1774.5,475.5,1776.5,477.5,1776.5,480.5,1774.5,483.5,1772.5,483.5],[367.5,564.5,370.5,568.5,368.5,571.5,358.5,571.5,353.5,574.5,362.5,574.5],[254.5,568.5,286.5,569.5],[324.5,605.5,323.5,610.5,331.5,619.5,336.5,619.5,337.5,612.5,341.5,606.5],[353.5,608.5,359.5,620.5,354.5,623.5,350.5,632.5,344.5,632.5],[818.5,221.5,820.5,221.5,821.5,224.5,822.5,223.5,823.5,224.5,824.5,222.5,823.5,220.5,826.5,216.5,829.5,208.5,831.5,209.5,829.5,214.5,833.5,217.5,830.5,222.5,829.5,221.5,830.5,217.5],[1033.5,247.5,1033.5,286.5,1034.5,291.5],[1111.5,294.5,1111.5,301.5,1112.5,302.5,1111.5,305.5,1111.5,332.5,1105.5,333.5],[1074.5,429.5,1077.5,430.5,1077.5,434.5,1075.5,435.5,1069.5,432.5,1066.5,437.5,1083.5,453.5,1083.5,455.5,1080.5,458.5,1079.5,457.5],[1752.5,570.5,1752.5,589.5,1753.5,590.5,1752.5,598.5,1754.5,599.5,1751.5,606.5,1750.5,599.5],[637.5,584.5,642.5,585.5,632.5,589.5,624.5,589.5,612.5,594.5,606.5,595.5,604.5,593.5],[1884.5,638.5,1883.5,639.5,1863.5,639.5,1863.5,642.5,1865.5,642.5,1866.5,644.5,1864.5,646.5,1862.5,652.5,1866.5,658.5,1867.5,657.5,1866.5,656.5],[977.5,9.5,986.5,10.5,993.5,13.5,999.5,13.5,1007.5,16.5,1006.5,15.5],[1445.5,51.5,1442.5,52.5,1440.5,55.5,1442.5,58.5,1450.5,59.5,1454.5,56.5,1453.5,53.5,1446.5,51.5],[1316.5,65.5,1315.5,70.5,1314.5,66.5,1313.5,67.5,1314.5,88.5],[1473.5,174.5,1471.5,186.5,1452.5,182.5],[709.5,194.5,717.5,196.5,719.5,195.5,740.5,197.5],[759.5,206.5,752.5,214.5,751.5,217.5,754.5,220.5,758.5,219.5,760.5,210.5,762.5,208.5],[1820.5,226.5,1815.5,229.5,1815.5,238.5,1817.5,243.5,1820.5,243.5,1825.5,239.5,1821.5,241.5],[1428.5,252.5,1447.5,254.5,1459.5,252.5],[1246.5,263.5,1245.5,294.5],[1847.5,264.5,1844.5,279.5,1838.5,295.5],[984.5,316.5,999.5,320.5,1009.5,319.5,1013.5,322.5],[1837.5,324.5,1838.5,342.5,1835.5,347.5,1835.5,354.5,1836.5,353.5],[867.5,348.5,881.5,354.5,886.5,358.5,888.5,362.5,888.5,370.5],[897.5,398.5,897.5,429.5],[934.5,444.5,934.5,449.5,937.5,449.5,937.5,426.5],[835.5,462.5,832.5,463.5,829.5,467.5,807.5,470.5],[676.5,475.5,674.5,479.5,675.5,484.5,679.5,486.5,683.5,484.5,684.5,478.5,681.5,475.5,677.5,475.5],[373.5,622.5,374.5,628.5,381.5,634.5,390.5,634.5,397.5,627.5],[975.5,686.5,976.5,695.5,974.5,715.5,976.5,716.5],[743.5,724.5,739.5,732.5,731.5,740.5,723.5,754.5],[1298.5,385.5,1299.5,428.5],[357.5,590.5,361.5,594.5,365.5,593.5,374.5,598.5,376.5,598.5,376.5,596.5,371.5,592.5,372.5,591.5,376.5,594.5,378.5,594.5,382.5,599.5,384.5,596.5],[1257.5,2.5,1248.5,3.5,1242.5,7.5,1237.5,17.5,1238.5,22.5],[1434.5,38.5,1440.5,33.5,1443.5,35.5,1436.5,43.5,1427.5,40.5,1429.5,42.5,1427.5,44.5],[1162.5,191.5,1163.5,200.5,1160.5,206.5,1158.5,203.5,1160.5,202.5,1159.5,192.5],[928.5,212.5,929.5,218.5,939.5,219.5,947.5,218.5,949.5,216.5,953.5,217.5],[2068.5,215.5,2066.5,221.5,2067.5,226.5,2080.5,239.5,2080.5,242.5,2082.5,243.5],[1803.5,233.5,1802.5,238.5,1808.5,241.5,1808.5,260.5],[1004.5,240.5,1005.5,252.5,1008.5,266.5,1006.5,268.5],[444.5,245.5,441.5,248.5,426.5,250.5,422.5,252.5,420.5,249.5,416.5,252.5],[1129.5,259.5,1139.5,264.5,1137.5,268.5,1136.5,284.5],[1015.5,305.5,1017.5,313.5,1027.5,314.5,1031.5,311.5,1037.5,311.5],[869.5,289.5,873.5,306.5,873.5,319.5],[1211.5,302.5,1213.5,304.5,1222.5,302.5,1225.5,304.5,1229.5,303.5,1231.5,306.5,1229.5,310.5,1224.5,313.5],[706.5,320.5,707.5,331.5,726.5,331.5],[1876.5,323.5,1871.5,332.5,1871.5,341.5,1877.5,347.5,1877.5,353.5],[1431.5,336.5,1430.5,335.5,1433.5,334.5,1436.5,337.5,1440.5,346.5,1445.5,344.5,1446.5,345.5,1446.5,353.5],[318.5,331.5,304.5,358.5,307.5,355.5],[1277.5,357.5,1271.5,387.5],[547.5,352.5,554.5,365.5,558.5,367.5,571.5,367.5],[1113.5,371.5,1130.5,379.5,1137.5,386.5,1137.5,383.5,1135.5,382.5],[390.5,376.5,389.5,377.5,393.5,380.5,418.5,382.5],[1294.5,470.5,1295.5,474.5,1321.5,472.5],[445.5,499.5,455.5,499.5,461.5,502.5,466.5,510.5,467.5,516.5],[1152.5,508.5,1153.5,507.5,1155.5,509.5,1154.5,524.5,1161.5,525.5,1162.5,520.5],[557.5,523.5,527.5,529.5],[928.5,545.5,932.5,547.5,932.5,550.5,929.5,554.5,924.5,555.5,923.5,560.5,919.5,566.5,922.5,563.5],[390.5,576.5,386.5,580.5,379.5,577.5,371.5,583.5,366.5,583.5,363.5,579.5],[348.5,589.5,354.5,591.5,352.5,595.5,353.5,602.5,349.5,604.5,344.5,600.5,343.5,596.5],[932.5,674.5,921.5,680.5,918.5,680.5,916.5,685.5,905.5,686.5],[738.5,724.5,714.5,752.5,714.5,754.5],[1218.5,36.5,1219.5,37.5,1219.5,57.5,1222.5,56.5,1221.5,38.5],[1857.5,170.5,1854.5,171.5,1854.5,174.5,1856.5,175.5,1853.5,176.5,1854.5,179.5,1858.5,182.5,1854.5,188.5,1859.5,193.5,1861.5,189.5,1863.5,188.5,1866.5,192.5,1864.5,194.5],[1872.5,186.5,1878.5,187.5,1877.5,190.5,1879.5,192.5,1875.5,194.5,1876.5,197.5,1873.5,200.5,1871.5,198.5,1871.5,194.5,1865.5,198.5,1861.5,194.5,1860.5,195.5,1862.5,196.5],[565.5,467.5,573.5,464.5,578.5,464.5,584.5,462.5,583.5,459.5,577.5,458.5,568.5,464.5,567.5,463.5,571.5,459.5],[630.5,547.5,629.5,548.5,621.5,548.5,619.5,550.5,588.5,549.5],[445.5,614.5,450.5,607.5,445.5,605.5,443.5,603.5,442.5,599.5,439.5,598.5,440.5,597.5,440.5,586.5,436.5,587.5,434.5,583.5,434.5,584.5],[1152.5,585.5,1149.5,588.5,1142.5,589.5,1124.5,599.5,1121.5,599.5,1120.5,609.5],[1989.5,141.5,1993.5,142.5,1993.5,179.5],[1133.5,240.5,1130.5,248.5,1129.5,259.5,1131.5,261.5,1131.5,266.5,1134.5,274.5,1134.5,281.5],[816.5,260.5,820.5,267.5,820.5,277.5,819.5,278.5,820.5,298.5,819.5,299.5,821.5,299.5],[162.5,279.5,175.5,289.5,179.5,289.5,182.5,287.5,185.5,295.5,187.5,295.5,188.5,293.5,186.5,285.5],[417.5,563.5,425.5,563.5,426.5,564.5,432.5,563.5,433.5,564.5,430.5,566.5,423.5,567.5,421.5,565.5,420.5,566.5,409.5,566.5],[510.5,622.5,512.5,621.5,516.5,622.5,517.5,625.5,520.5,625.5,523.5,623.5,530.5,623.5,531.5,624.5,530.5,627.5,521.5,630.5,519.5,628.5,515.5,628.5],[1544.5,100.5,1540.5,101.5,1538.5,104.5,1540.5,108.5,1546.5,108.5,1550.5,105.5,1550.5,102.5,1545.5,100.5],[825.5,152.5,826.5,177.5,824.5,179.5,826.5,178.5],[1379.5,164.5,1379.5,177.5,1382.5,177.5,1382.5,164.5],[57.5,222.5,63.5,221.5,76.5,224.5,77.5,218.5,75.5,216.5,76.5,218.5],[744.5,208.5,739.5,216.5,743.5,219.5,747.5,218.5,749.5,210.5,753.5,208.5],[6.5,234.5,7.5,242.5,3.5,253.5,2.5,263.5],[801.5,289.5,804.5,294.5,804.5,303.5,807.5,316.5,807.5,314.5],[1167.5,311.5,1168.5,315.5,1166.5,317.5,1156.5,316.5,1152.5,318.5,1152.5,323.5,1156.5,324.5],[1887.5,364.5,1890.5,367.5,1890.5,387.5,1888.5,389.5,1884.5,389.5],[953.5,446.5,951.5,458.5,948.5,462.5,948.5,470.5,951.5,473.5,950.5,472.5],[1074.5,451.5,1072.5,458.5,1072.5,480.5],[332.5,540.5,305.5,552.5],[1146.5,552.5,1144.5,555.5,1136.5,559.5,1132.5,559.5,1123.5,565.5,1121.5,564.5,1122.5,561.5],[542.5,674.5,544.5,675.5,544.5,683.5,546.5,687.5,541.5,690.5,531.5,691.5],[1145.5,731.5,1124.5,746.5,1123.5,754.5],[672.5,751.5,699.5,753.5],[73.5,159.5,72.5,161.5,104.5,161.5,106.5,160.5,108.5,162.5,107.5,160.5],[855.5,205.5,858.5,206.5,862.5,210.5,862.5,216.5,870.5,223.5,872.5,227.5,873.5,242.5],[827.5,288.5,827.5,297.5,826.5,298.5,826.5,306.5,828.5,312.5,827.5,313.5,825.5,312.5,823.5,299.5],[269.5,337.5,270.5,338.5,270.5,347.5,269.5,348.5,270.5,350.5,269.5,351.5,271.5,353.5,271.5,377.5],[1180.5,355.5,1178.5,358.5,1175.5,358.5,1174.5,362.5,1166.5,370.5,1164.5,391.5],[1101.5,402.5,1104.5,410.5,1104.5,417.5,1105.5,418.5,1105.5,435.5,1106.5,436.5,1105.5,442.5],[853.5,436.5,858.5,447.5,855.5,448.5,855.5,452.5,857.5,457.5,856.5,460.5,853.5,460.5,851.5,458.5,850.5,449.5],[486.5,135.5,494.5,154.5,499.5,159.5,503.5,160.5],[1856.5,218.5,1851.5,220.5,1854.5,237.5,1852.5,240.5,1853.5,241.5,1851.5,242.5],[511.5,231.5,508.5,235.5,497.5,242.5,484.5,241.5],[596.5,239.5,599.5,242.5,595.5,250.5,595.5,257.5,599.5,264.5,598.5,262.5],[892.5,253.5,892.5,255.5,896.5,255.5,900.5,258.5,900.5,276.5],[1081.5,259.5,1082.5,266.5,1085.5,270.5,1083.5,275.5,1085.5,274.5,1087.5,276.5,1092.5,276.5,1093.5,279.5],[548.5,283.5,550.5,293.5,548.5,297.5,539.5,297.5,535.5,294.5],[14.5,284.5,14.5,298.5,17.5,312.5],[1584.5,285.5,1590.5,285.5,1591.5,307.5],[2077.5,297.5,2078.5,302.5,2075.5,307.5,2073.5,316.5,2077.5,319.5,2082.5,320.5],[1828.5,310.5,1829.5,324.5,1827.5,326.5,1816.5,326.5],[1436.5,323.5,1438.5,324.5,1440.5,333.5,1448.5,340.5,1452.5,349.5],[1843.5,342.5,1840.5,370.5],[1674.5,328.5,1672.5,331.5,1672.5,335.5,1681.5,335.5,1687.5,331.5,1687.5,329.5,1683.5,333.5],[1417.5,339.5,1421.5,340.5,1424.5,345.5,1429.5,364.5],[1161.5,351.5,1162.5,352.5,1156.5,362.5,1154.5,370.5,1151.5,372.5,1145.5,371.5],[867.5,352.5,874.5,355.5,883.5,364.5,887.5,376.5],[1152.5,376.5,1151.5,389.5,1148.5,394.5,1148.5,401.5,1146.5,404.5],[1391.5,434.5,1390.5,453.5,1391.5,455.5,1398.5,455.5],[167.5,495.5,168.5,496.5,166.5,498.5,141.5,502.5],[400.5,513.5,409.5,512.5,426.5,522.5,425.5,520.5],[748.5,532.5,728.5,540.5,723.5,538.5,720.5,539.5],[110.5,549.5,110.5,577.5],[1010.5,557.5,1014.5,559.5,1022.5,555.5,1024.5,557.5,1022.5,560.5,1012.5,564.5],[424.5,615.5,422.5,617.5,421.5,616.5,417.5,621.5,417.5,628.5,429.5,628.5],[676.5,644.5,674.5,663.5,675.5,667.5,678.5,669.5,676.5,667.5],[700.5,737.5,680.5,747.5,672.5,747.5],[824.5,196.5,824.5,200.5,821.5,201.5,819.5,204.5,817.5,204.5,814.5,201.5,811.5,201.5,811.5,203.5,808.5,205.5,805.5,202.5,794.5,202.5],[897.5,299.5,900.5,301.5,898.5,304.5,896.5,304.5,896.5,306.5,900.5,307.5,899.5,313.5,880.5,313.5],[451.5,137.5,451.5,141.5,454.5,141.5,455.5,137.5,457.5,137.5,459.5,141.5,462.5,140.5,462.5,137.5,458.5,137.5],[0.5,209.5,16.5,211.5,26.5,210.5],[962.5,211.5,962.5,238.5],[1807.5,222.5,1808.5,225.5,1803.5,227.5,1803.5,231.5,1808.5,231.5,1811.5,234.5,1809.5,238.5,1811.5,236.5],[1334.5,230.5,1353.5,231.5,1355.5,234.5,1355.5,239.5],[953.5,296.5,956.5,298.5,955.5,322.5],[815.5,318.5,809.5,321.5,788.5,323.5],[47.5,344.5,46.5,349.5,49.5,350.5,62.5,350.5,60.5,348.5,64.5,347.5],[1055.5,363.5,1057.5,362.5,1059.5,365.5,1057.5,367.5,1039.5,366.5,1038.5,368.5],[41.5,427.5,41.5,454.5],[1354.5,429.5,1355.5,451.5,1353.5,453.5,1350.5,452.5],[850.5,430.5,851.5,445.5,854.5,457.5],[605.5,477.5,605.5,482.5,602.5,485.5,620.5,484.5],[172.5,488.5,172.5,492.5,178.5,495.5,195.5,493.5],[110.5,501.5,110.5,528.5],[395.5,584.5,399.5,584.5,402.5,586.5,402.5,588.5,399.5,591.5,401.5,595.5,412.5,595.5],[627.5,595.5,625.5,597.5,625.5,601.5,630.5,601.5,634.5,599.5,642.5,600.5,646.5,598.5],[26.5,613.5,20.5,618.5,0.5,621.5],[733.5,725.5,717.5,734.5,716.5,736.5,709.5,738.5,707.5,737.5],[576.5,744.5,557.5,750.5,552.5,753.5],[1041.5,0.5,1046.5,3.5,1069.5,10.5,1077.5,14.5,1077.5,13.5],[1854.5,157.5,1856.5,160.5,1851.5,165.5,1848.5,165.5,1846.5,167.5,1847.5,171.5,1850.5,173.5,1846.5,174.5,1845.5,178.5,1848.5,180.5,1851.5,178.5,1851.5,175.5,1850.5,175.5],[1357.5,190.5,1364.5,192.5,1372.5,192.5,1377.5,194.5,1362.5,196.5,1359.5,195.5],[501.5,225.5,499.5,227.5,489.5,231.5,488.5,234.5,497.5,233.5,503.5,230.5,507.5,226.5,503.5,229.5],[1192.5,236.5,1194.5,233.5,1196.5,235.5,1195.5,268.5],[207.5,359.5,207.5,356.5,211.5,355.5,210.5,354.5,211.5,334.5,214.5,330.5,219.5,331.5,218.5,330.5],[499.5,356.5,501.5,358.5,498.5,360.5,496.5,358.5,490.5,356.5,486.5,356.5,477.5,360.5,476.5,358.5,468.5,359.5,467.5,358.5,468.5,357.5],[991.5,358.5,990.5,359.5,993.5,364.5,992.5,366.5,979.5,367.5,979.5,369.5,977.5,371.5,976.5,370.5,974.5,371.5,972.5,368.5,968.5,369.5,967.5,366.5],[29.5,631.5,27.5,642.5,0.5,647.5],[491.5,691.5,489.5,697.5,490.5,708.5,488.5,710.5,488.5,712.5,492.5,715.5,488.5,721.5,481.5,722.5],[975.5,711.5,974.5,715.5,967.5,714.5,960.5,715.5,962.5,719.5,961.5,726.5,959.5,727.5,961.5,729.5,961.5,731.5,958.5,734.5],[80.5,219.5,83.5,221.5,83.5,225.5,79.5,232.5,74.5,230.5,67.5,230.5,66.5,231.5,67.5,236.5,68.5,235.5,67.5,231.5],[48.5,608.5,59.5,608.5,67.5,610.5,85.5,609.5],[167.5,671.5,168.5,672.5,166.5,674.5,155.5,676.5,151.5,679.5,147.5,679.5,145.5,677.5,132.5,679.5],[936.5,708.5,937.5,713.5,940.5,712.5,946.5,714.5,947.5,725.5,942.5,729.5,948.5,729.5],[1767.5,0.5,1767.5,3.5,1774.5,10.5,1772.5,17.5,1777.5,21.5,1773.5,17.5],[1812.5,131.5,1796.5,137.5,1793.5,137.5,1790.5,134.5,1786.5,133.5],[77.5,194.5,76.5,195.5,85.5,204.5,89.5,210.5,90.5,219.5],[604.5,195.5,605.5,208.5,608.5,208.5,610.5,204.5,612.5,204.5,615.5,208.5],[840.5,216.5,843.5,216.5,847.5,219.5,847.5,238.5],[1796.5,222.5,1795.5,224.5,1798.5,225.5,1797.5,236.5,1794.5,233.5,1795.5,226.5],[645.5,260.5,642.5,263.5,654.5,263.5,664.5,266.5],[234.5,282.5,235.5,284.5,242.5,285.5,244.5,289.5,241.5,292.5,237.5,292.5,235.5,286.5],[611.5,291.5,612.5,295.5,616.5,298.5,629.5,298.5,634.5,296.5],[386.5,293.5,385.5,295.5,389.5,299.5,389.5,301.5,404.5,303.5],[804.5,330.5,805.5,335.5,801.5,339.5,798.5,338.5,791.5,340.5,788.5,346.5,789.5,345.5],[1175.5,364.5,1171.5,367.5,1169.5,371.5,1167.5,388.5],[738.5,383.5,736.5,396.5,737.5,403.5,735.5,409.5],[553.5,411.5,552.5,415.5,557.5,425.5,561.5,429.5,569.5,429.5],[1768.5,456.5,1768.5,478.5,1764.5,480.5],[444.5,499.5,439.5,501.5,435.5,506.5,435.5,516.5,438.5,520.5,437.5,519.5],[1047.5,508.5,1046.5,510.5,1050.5,514.5,1050.5,518.5,1034.5,530.5],[456.5,525.5,451.5,528.5,447.5,527.5,440.5,531.5,430.5,532.5],[418.5,562.5,407.5,565.5,403.5,564.5,400.5,567.5,395.5,565.5,397.5,567.5],[1025.5,563.5,999.5,572.5],[983.5,565.5,990.5,566.5,991.5,569.5,992.5,567.5,997.5,569.5,1005.5,567.5],[366.5,604.5,371.5,605.5,373.5,609.5,378.5,612.5,382.5,611.5,390.5,613.5],[434.5,599.5,432.5,602.5,431.5,601.5,430.5,610.5,432.5,612.5,438.5,610.5,443.5,611.5],[646.5,675.5,639.5,681.5,621.5,683.5],[895.5,724.5,896.5,739.5,899.5,739.5,907.5,735.5],[957.5,734.5,959.5,736.5,963.5,736.5,966.5,739.5,965.5,744.5,960.5,747.5,959.5,754.5],[1257.5,13.5,1256.5,14.5,1264.5,17.5,1269.5,23.5,1269.5,29.5,1266.5,36.5,1264.5,38.5,1263.5,36.5,1261.5,37.5,1259.5,36.5],[1521.5,213.5,1521.5,249.5],[3.5,291.5,2.5,308.5,4.5,323.5,0.5,324.5],[1760.5,313.5,1759.5,315.5,1761.5,321.5,1758.5,326.5,1757.5,334.5,1755.5,338.5,1752.5,338.5,1752.5,341.5,1757.5,341.5],[1119.5,341.5,1119.5,345.5,1122.5,348.5,1120.5,350.5,1116.5,350.5,1113.5,353.5,1113.5,358.5,1111.5,360.5,1110.5,355.5,1112.5,347.5],[245.5,464.5,245.5,500.5],[636.5,609.5,634.5,611.5,631.5,610.5,619.5,612.5,616.5,610.5,613.5,613.5,607.5,612.5,613.5,610.5,612.5,610.5],[106.5,625.5,80.5,631.5,70.5,632.5],[1127.5,0.5,1128.5,23.5],[1488.5,77.5,1485.5,78.5,1485.5,81.5,1493.5,81.5,1496.5,78.5,1489.5,77.5],[1670.5,93.5,1651.5,94.5,1645.5,97.5],[1290.5,100.5,1284.5,109.5,1268.5,105.5],[1408.5,140.5,1417.5,140.5,1422.5,144.5,1423.5,142.5,1425.5,142.5,1426.5,144.5,1430.5,143.5],[1368.5,170.5,1366.5,171.5,1366.5,175.5,1370.5,177.5,1375.5,177.5,1375.5,173.5,1369.5,171.5],[914.5,172.5,915.5,197.5],[511.5,182.5,510.5,192.5,502.5,196.5,495.5,196.5],[787.5,203.5,790.5,208.5,804.5,218.5,808.5,224.5],[731.5,218.5,731.5,225.5,727.5,234.5,726.5,243.5],[456.5,221.5,460.5,224.5,460.5,228.5,472.5,233.5,476.5,238.5],[911.5,253.5,917.5,259.5,916.5,276.5],[62.5,292.5,62.5,315.5],[702.5,349.5,710.5,354.5,715.5,354.5,717.5,352.5,720.5,354.5,727.5,354.5],[2014.5,354.5,2015.5,353.5,2031.5,365.5,2038.5,368.5],[253.5,362.5,252.5,363.5,255.5,366.5,256.5,373.5,249.5,377.5,249.5,383.5],[1028.5,366.5,1026.5,368.5,1010.5,368.5,1006.5,369.5,1004.5,372.5],[1100.5,369.5,1101.5,394.5],[172.5,380.5,170.5,405.5],[710.5,380.5,712.5,400.5,715.5,403.5,714.5,402.5],[1767.5,391.5,1771.5,412.5,1770.5,416.5],[1378.5,420.5,1378.5,429.5,1386.5,429.5,1386.5,421.5],[230.5,467.5,230.5,492.5],[942.5,483.5,953.5,483.5,959.5,485.5,965.5,485.5,966.5,483.5],[277.5,491.5,277.5,516.5],[228.5,496.5,238.5,498.5,245.5,502.5,247.5,505.5,247.5,510.5],[1099.5,497.5,1089.5,506.5,1089.5,509.5,1092.5,509.5,1100.5,500.5],[748.5,522.5,739.5,527.5,723.5,531.5],[838.5,522.5,848.5,523.5,839.5,529.5,841.5,531.5,843.5,527.5],[907.5,540.5,908.5,545.5,906.5,547.5,897.5,544.5,888.5,545.5],[402.5,606.5,403.5,617.5,414.5,616.5,416.5,618.5],[949.5,680.5,957.5,682.5,974.5,683.5],[813.5,688.5,800.5,693.5,790.5,699.5,792.5,698.5],[1148.5,688.5,1142.5,693.5,1138.5,694.5,1137.5,697.5,1149.5,700.5],[878.5,751.5,898.5,752.5,900.5,754.5,902.5,753.5],[1573.5,0.5,1576.5,4.5,1589.5,13.5,1594.5,18.5,1595.5,28.5,1593.5,31.5],[1024.5,230.5,1024.5,237.5,1023.5,238.5,1025.5,241.5,1025.5,245.5,1020.5,259.5,1021.5,264.5,1021.5,263.5],[484.5,370.5,486.5,364.5,489.5,361.5,495.5,361.5,499.5,363.5,508.5,363.5,511.5,361.5,514.5,365.5],[44.5,356.5,46.5,357.5,47.5,360.5,50.5,361.5,65.5,361.5,67.5,363.5,77.5,363.5],[1347.5,431.5,1346.5,435.5,1347.5,434.5,1353.5,435.5,1354.5,434.5,1355.5,436.5,1354.5,437.5,1346.5,437.5,1346.5,442.5,1353.5,442.5],[1135.5,442.5,1134.5,477.5],[862.5,462.5,863.5,463.5,862.5,488.5,861.5,489.5,853.5,489.5],[1190.5,719.5,1190.5,735.5,1189.5,736.5,1190.5,754.5],[947.5,731.5,947.5,735.5,960.5,736.5,965.5,738.5,964.5,739.5,957.5,739.5,955.5,741.5,957.5,743.5],[1533.5,72.5,1556.5,87.5],[496.5,135.5,498.5,141.5,497.5,149.5,498.5,152.5,502.5,155.5,499.5,152.5],[1123.5,205.5,1137.5,206.5,1140.5,209.5,1140.5,216.5],[24.5,238.5,27.5,249.5,27.5,262.5],[832.5,241.5,833.5,247.5,831.5,248.5,831.5,264.5],[1760.5,242.5,1759.5,245.5,1752.5,250.5,1738.5,250.5],[546.5,267.5,547.5,270.5,545.5,279.5,547.5,280.5,550.5,277.5,553.5,279.5,554.5,282.5],[153.5,280.5,152.5,284.5,147.5,281.5,146.5,275.5,142.5,275.5,144.5,279.5],[1828.5,268.5,1830.5,279.5,1830.5,291.5,1831.5,290.5],[1319.5,281.5,1318.5,297.5,1320.5,305.5],[801.5,287.5,800.5,289.5,798.5,288.5,800.5,296.5,798.5,303.5,799.5,308.5],[1072.5,313.5,1075.5,317.5,1074.5,332.5,1072.5,337.5],[532.5,345.5,538.5,346.5,536.5,336.5,533.5,336.5,533.5,338.5,530.5,341.5],[1133.5,326.5,1141.5,326.5,1156.5,333.5,1155.5,332.5],[1731.5,328.5,1730.5,336.5,1734.5,338.5,1735.5,350.5],[542.5,331.5,544.5,335.5,544.5,343.5,547.5,344.5,548.5,338.5,546.5,336.5],[1689.5,345.5,1692.5,350.5,1694.5,349.5,1696.5,352.5,1694.5,366.5],[814.5,350.5,817.5,356.5,827.5,361.5,833.5,368.5,834.5,367.5],[1146.5,353.5,1150.5,351.5,1151.5,355.5,1143.5,370.5],[1252.5,354.5,1251.5,361.5,1245.5,371.5,1239.5,372.5],[1048.5,371.5,1047.5,379.5,1049.5,395.5],[390.5,373.5,389.5,374.5,394.5,373.5,401.5,377.5,411.5,378.5,410.5,377.5],[803.5,373.5,808.5,377.5,809.5,396.5],[1264.5,415.5,1267.5,415.5,1269.5,417.5,1269.5,425.5,1279.5,431.5,1278.5,430.5],[1068.5,376.5,1065.5,377.5,1064.5,382.5,1064.5,398.5],[439.5,426.5,433.5,429.5,429.5,434.5,428.5,443.5,430.5,447.5],[713.5,465.5,709.5,462.5,709.5,442.5],[1895.5,463.5,1889.5,465.5,1871.5,464.5],[263.5,486.5,263.5,503.5,261.5,509.5,262.5,508.5],[1009.5,491.5,1010.5,496.5,1004.5,500.5,999.5,506.5,1003.5,502.5,1005.5,504.5],[945.5,500.5,939.5,501.5,938.5,504.5,944.5,506.5,952.5,506.5,951.5,505.5],[1135.5,540.5,1139.5,536.5,1141.5,538.5,1123.5,549.5],[914.5,553.5,909.5,556.5,890.5,554.5],[1151.5,587.5,1152.5,610.5],[1009.5,614.5,1033.5,615.5],[965.5,688.5,964.5,691.5,966.5,694.5,962.5,702.5,964.5,704.5,962.5,712.5],[1167.5,698.5,1165.5,716.5,1160.5,717.5],[173.5,260.5,166.5,264.5,141.5,266.5,139.5,268.5],[1056.5,354.5,1057.5,358.5,1056.5,362.5,1054.5,364.5,1050.5,361.5,1048.5,361.5,1046.5,364.5,1043.5,364.5,1043.5,366.5,1046.5,367.5,1045.5,368.5,1046.5,374.5],[1092.5,360.5,1095.5,360.5,1097.5,362.5,1096.5,364.5,1098.5,365.5,1096.5,367.5,1098.5,373.5,1097.5,378.5,1098.5,380.5,1094.5,384.5,1095.5,387.5,1094.5,389.5],[794.5,406.5,796.5,408.5,794.5,410.5,797.5,416.5,796.5,418.5,797.5,439.5],[152.5,455.5,152.5,489.5],[2018.5,455.5,2018.5,489.5],[926.5,564.5,941.5,566.5,960.5,565.5],[641.5,186.5,638.5,184.5,639.5,183.5,638.5,174.5,640.5,172.5,641.5,173.5,639.5,170.5,640.5,168.5,644.5,172.5,643.5,178.5,645.5,179.5],[407.5,170.5,406.5,172.5,402.5,169.5,401.5,170.5,400.5,167.5,397.5,168.5,392.5,167.5,391.5,166.5,392.5,163.5,388.5,160.5,381.5,161.5],[942.5,158.5,953.5,158.5,955.5,160.5,954.5,161.5,947.5,161.5,935.5,159.5],[1225.5,234.5,1228.5,237.5,1229.5,267.5],[1705.5,333.5,1706.5,334.5,1704.5,336.5,1689.5,336.5,1688.5,334.5,1690.5,331.5,1688.5,329.5,1686.5,331.5,1681.5,330.5],[306.5,355.5,307.5,354.5,308.5,355.5,308.5,363.5,309.5,364.5,308.5,366.5,309.5,367.5,308.5,373.5,309.5,386.5],[1332.5,365.5,1332.5,380.5,1335.5,380.5,1336.5,375.5,1335.5,368.5,1333.5,365.5],[1658.5,381.5,1657.5,384.5,1642.5,384.5,1641.5,383.5,1642.5,382.5,1655.5,382.5],[749.5,529.5,736.5,534.5,729.5,535.5,725.5,537.5,726.5,538.5,725.5,539.5,718.5,539.5],[547.5,734.5,547.5,735.5,548.5,734.5,552.5,736.5,557.5,736.5,567.5,740.5,579.5,741.5],[1176.5,3.5,1189.5,4.5,1193.5,8.5,1197.5,7.5],[1365.5,20.5,1371.5,24.5,1388.5,24.5],[1383.5,0.5,1377.5,22.5],[1474.5,0.5,1474.5,23.5],[632.5,163.5,636.5,163.5,645.5,167.5,654.5,176.5],[382.5,185.5,404.5,197.5,403.5,196.5],[432.5,188.5,433.5,198.5,428.5,200.5,429.5,208.5],[744.5,198.5,765.5,197.5],[931.5,202.5,954.5,201.5],[970.5,213.5,973.5,217.5,977.5,217.5,980.5,220.5,979.5,223.5,973.5,222.5,970.5,224.5],[1231.5,242.5,1237.5,247.5,1239.5,255.5,1239.5,264.5],[1796.5,243.5,1800.5,245.5,1798.5,248.5,1800.5,254.5,1800.5,264.5],[938.5,253.5,936.5,263.5,938.5,269.5,938.5,276.5],[1642.5,259.5,1644.5,257.5,1665.5,257.5],[1872.5,257.5,1874.5,280.5],[894.5,259.5,885.5,262.5,885.5,265.5,891.5,265.5,896.5,262.5],[1184.5,281.5,1184.5,304.5],[149.5,285.5,148.5,300.5,150.5,301.5,151.5,305.5],[151.5,301.5,155.5,299.5,163.5,300.5,160.5,304.5,153.5,306.5],[1884.5,286.5,1883.5,293.5,1887.5,295.5,1888.5,307.5],[1900.5,304.5,1895.5,308.5,1895.5,316.5,1899.5,318.5,1899.5,320.5,1896.5,321.5],[1099.5,320.5,1100.5,331.5,1098.5,334.5,1095.5,325.5],[142.5,329.5,147.5,330.5,148.5,334.5,146.5,336.5,142.5,336.5,140.5,334.5,140.5,331.5,139.5,332.5],[1716.5,345.5,1714.5,343.5,1716.5,341.5,1724.5,342.5,1724.5,339.5,1716.5,338.5],[1261.5,353.5,1261.5,361.5,1258.5,364.5,1256.5,371.5,1254.5,373.5,1252.5,372.5],[1233.5,355.5,1226.5,371.5,1219.5,371.5],[1774.5,355.5,1774.5,366.5,1771.5,378.5],[937.5,368.5,937.5,372.5,933.5,373.5,934.5,388.5],[1129.5,384.5,1135.5,388.5,1135.5,405.5],[1843.5,388.5,1866.5,389.5],[546.5,399.5,545.5,407.5,548.5,409.5,549.5,399.5,547.5,399.5],[1301.5,399.5,1302.5,406.5,1306.5,409.5,1311.5,405.5,1308.5,399.5],[441.5,431.5,447.5,430.5,451.5,433.5,454.5,439.5,453.5,445.5],[571.5,468.5,569.5,470.5,571.5,472.5,580.5,472.5,583.5,469.5,589.5,468.5],[541.5,480.5,540.5,488.5,544.5,489.5,545.5,482.5,544.5,480.5,542.5,480.5],[1142.5,526.5,1143.5,527.5,1132.5,537.5,1123.5,543.5],[415.5,538.5,420.5,538.5,421.5,540.5,405.5,542.5],[749.5,547.5,735.5,552.5,732.5,552.5,730.5,549.5,727.5,549.5],[434.5,628.5,432.5,630.5,431.5,629.5,430.5,638.5,436.5,639.5,438.5,636.5,436.5,638.5],[902.5,690.5,913.5,691.5,915.5,693.5,914.5,703.5],[1148.5,711.5,1125.5,725.5],[878.5,186.5,878.5,198.5,877.5,199.5,870.5,199.5,869.5,197.5,868.5,198.5,859.5,198.5],[953.5,216.5,955.5,215.5,955.5,212.5,947.5,213.5,945.5,216.5,943.5,214.5,944.5,212.5,939.5,213.5,937.5,212.5,934.5,214.5,934.5,216.5],[1648.5,245.5,1662.5,245.5,1664.5,236.5,1673.5,236.5],[139.5,278.5,141.5,281.5,147.5,283.5,143.5,297.5,143.5,302.5,147.5,303.5],[986.5,417.5,991.5,420.5,980.5,423.5,979.5,425.5,984.5,430.5,986.5,430.5,989.5,433.5,988.5,434.5,989.5,435.5,989.5,434.5],[933.5,419.5,930.5,426.5,932.5,426.5,934.5,428.5,932.5,431.5,934.5,432.5,935.5,443.5,934.5,444.5,931.5,443.5,932.5,444.5],[1138.5,441.5,1138.5,448.5,1140.5,451.5,1141.5,457.5,1141.5,473.5],[889.5,454.5,890.5,486.5],[1371.5,0.5,1366.5,17.5,1364.5,19.5,1361.5,19.5],[1506.5,0.5,1506.5,2.5,1518.5,5.5,1525.5,9.5],[1325.5,14.5,1347.5,14.5],[1549.5,28.5,1548.5,35.5,1545.5,37.5,1533.5,35.5],[1798.5,34.5,1800.5,39.5,1804.5,43.5,1806.5,42.5,1806.5,40.5,1802.5,32.5],[1671.5,93.5,1693.5,93.5],[1751.5,164.5,1748.5,167.5,1730.5,167.5],[1316.5,165.5,1323.5,165.5,1325.5,167.5,1326.5,173.5,1333.5,174.5],[1817.5,194.5,1820.5,193.5,1826.5,200.5,1825.5,202.5,1817.5,203.5,1817.5,205.5],[1986.5,212.5,1986.5,234.5],[976.5,237.5,986.5,236.5,985.5,233.5,976.5,233.5],[670.5,238.5,658.5,244.5,648.5,243.5],[1321.5,239.5,1317.5,242.5,1317.5,249.5,1318.5,251.5,1322.5,251.5,1324.5,253.5,1324.5,256.5],[1857.5,264.5,1859.5,283.5,1858.5,286.5],[1187.5,282.5,1188.5,304.5],[1659.5,311.5,1658.5,322.5,1652.5,329.5,1649.5,329.5],[1334.5,320.5,1332.5,325.5,1326.5,324.5,1323.5,326.5,1321.5,325.5,1319.5,320.5],[1709.5,316.5,1699.5,321.5,1697.5,319.5,1694.5,319.5,1694.5,326.5],[894.5,349.5,894.5,355.5,900.5,357.5,899.5,351.5,895.5,349.5],[1321.5,354.5,1343.5,355.5],[1177.5,375.5,1173.5,387.5,1173.5,397.5],[1068.5,377.5,1089.5,387.5],[1264.5,379.5,1265.5,394.5,1263.5,395.5,1263.5,400.5],[1382.5,379.5,1383.5,401.5],[1424.5,407.5,1425.5,423.5,1427.5,428.5],[1133.5,409.5,1134.5,431.5],[1985.5,456.5,1986.5,478.5],[811.5,461.5,800.5,465.5,789.5,466.5],[702.5,501.5,685.5,506.5,680.5,506.5],[1051.5,616.5,1073.5,617.5],[858.5,660.5,857.5,662.5,859.5,660.5,867.5,660.5,870.5,662.5,877.5,661.5],[980.5,716.5,1002.5,717.5],[1153.5,732.5,1153.5,754.5],[1164.5,732.5,1167.5,754.5],[797.5,736.5,786.5,743.5,786.5,754.5],[1349.5,7.5,1354.5,8.5,1357.5,7.5,1359.5,4.5,1366.5,4.5,1367.5,5.5,1368.5,0.5,1361.5,1.5],[933.5,8.5,928.5,11.5,944.5,15.5,954.5,16.5],[1316.5,60.5,1317.5,91.5],[404.5,109.5,404.5,115.5,400.5,121.5,381.5,119.5],[1163.5,216.5,1162.5,223.5,1162.5,244.5,1163.5,245.5,1164.5,244.5,1163.5,244.5],[805.5,228.5,807.5,259.5],[1762.5,338.5,1776.5,338.5,1777.5,339.5,1777.5,341.5,1773.5,343.5,1773.5,353.5],[226.5,327.5,221.5,328.5,221.5,333.5,220.5,334.5,216.5,333.5,214.5,336.5,216.5,343.5,216.5,349.5],[1294.5,339.5,1293.5,340.5,1277.5,340.5,1277.5,352.5,1276.5,353.5,1277.5,353.5],[1607.5,352.5,1605.5,350.5,1600.5,349.5,1602.5,347.5,1600.5,341.5,1593.5,341.5,1594.5,346.5,1596.5,348.5],[1687.5,360.5,1692.5,352.5,1688.5,349.5,1688.5,347.5,1689.5,346.5,1692.5,349.5,1696.5,349.5,1697.5,345.5,1694.5,345.5,1693.5,347.5],[243.5,364.5,246.5,366.5,245.5,372.5,246.5,383.5,241.5,389.5,240.5,394.5],[1149.5,473.5,1148.5,487.5,1151.5,486.5,1151.5,473.5,1150.5,473.5],[247.5,566.5,246.5,571.5,220.5,581.5],[70.5,599.5,69.5,600.5,42.5,600.5,39.5,601.5],[459.5,612.5,460.5,613.5,464.5,612.5,468.5,615.5,467.5,622.5,463.5,626.5,461.5,623.5,464.5,616.5],[412.5,199.5,403.5,201.5,382.5,202.5],[501.5,245.5,514.5,252.5,513.5,253.5,509.5,251.5,507.5,252.5,505.5,249.5,498.5,246.5],[1338.5,245.5,1338.5,275.5],[788.5,272.5,789.5,274.5,788.5,275.5,788.5,284.5,790.5,286.5,792.5,294.5,792.5,298.5,790.5,300.5,788.5,300.5],[1731.5,377.5,1732.5,378.5,1731.5,407.5],[666.5,411.5,669.5,414.5,673.5,414.5,675.5,416.5,674.5,418.5,670.5,417.5,670.5,421.5,666.5,425.5,670.5,422.5,671.5,425.5],[2002.5,442.5,2002.5,452.5,1999.5,455.5,1997.5,467.5,1999.5,469.5,1999.5,472.5],[1189.5,462.5,1188.5,468.5,1189.5,469.5,1190.5,492.5],[308.5,566.5,332.5,557.5,334.5,558.5,334.5,562.5],[449.5,620.5,455.5,620.5,458.5,624.5,456.5,627.5,457.5,632.5,461.5,633.5,465.5,638.5,463.5,635.5],[1750.5,168.5,1751.5,166.5,1752.5,167.5,1765.5,166.5,1764.5,164.5,1753.5,164.5],[840.5,203.5,842.5,202.5,844.5,204.5,844.5,206.5,838.5,219.5,839.5,229.5],[1458.5,210.5,1458.5,211.5,1479.5,211.5,1480.5,210.5,1486.5,211.5],[1192.5,240.5,1192.5,246.5,1190.5,248.5,1192.5,269.5],[1205.5,11.5,1203.5,13.5,1201.5,12.5,1189.5,13.5,1185.5,9.5,1179.5,9.5,1180.5,10.5],[492.5,127.5,495.5,128.5,499.5,137.5,500.5,143.5,497.5,144.5,493.5,140.5,495.5,142.5],[1773.5,147.5,1801.5,147.5],[1817.5,185.5,1822.5,188.5,1816.5,192.5,1814.5,192.5,1812.5,189.5,1809.5,189.5,1806.5,192.5,1800.5,190.5],[945.5,231.5,943.5,235.5,942.5,245.5,944.5,244.5,947.5,232.5],[766.5,261.5,766.5,289.5],[1114.5,332.5,1114.5,306.5,1115.5,305.5,1114.5,305.5],[1200.5,304.5,1200.5,332.5],[1642.5,304.5,1642.5,315.5,1643.5,316.5,1642.5,317.5,1641.5,332.5],[1124.5,316.5,1136.5,316.5,1137.5,317.5,1136.5,318.5,1137.5,319.5,1134.5,321.5,1125.5,321.5,1124.5,322.5],[1820.5,333.5,1819.5,336.5,1820.5,342.5,1823.5,347.5,1822.5,348.5,1820.5,348.5,1814.5,340.5,1816.5,338.5,1817.5,339.5],[262.5,340.5,263.5,342.5,262.5,359.5,264.5,360.5,263.5,364.5,260.5,365.5],[1348.5,401.5,1350.5,402.5,1351.5,405.5,1371.5,404.5,1372.5,405.5,1370.5,406.5],[2001.5,423.5,2000.5,451.5],[465.5,451.5,473.5,451.5,474.5,452.5,472.5,454.5,463.5,454.5,461.5,452.5,460.5,453.5,456.5,452.5,457.5,453.5],[510.5,611.5,511.5,612.5,510.5,616.5,507.5,613.5,501.5,614.5,501.5,616.5,508.5,619.5,509.5,622.5,507.5,623.5],[618.5,168.5,622.5,179.5,621.5,184.5,623.5,192.5,622.5,193.5,620.5,191.5],[1319.5,189.5,1317.5,190.5,1317.5,200.5,1318.5,201.5,1317.5,202.5,1317.5,215.5],[1374.5,189.5,1377.5,189.5,1382.5,196.5,1382.5,213.5],[658.5,195.5,658.5,201.5,660.5,205.5,659.5,208.5,666.5,210.5,666.5,208.5,661.5,205.5],[1639.5,292.5,1640.5,294.5,1639.5,297.5,1640.5,319.5],[212.5,294.5,214.5,296.5,215.5,311.5,208.5,313.5,205.5,312.5],[1464.5,309.5,1462.5,319.5,1464.5,323.5,1464.5,327.5,1466.5,328.5,1465.5,335.5],[1688.5,336.5,1688.5,341.5,1691.5,342.5,1710.5,341.5],[247.5,333.5,244.5,341.5,242.5,343.5,250.5,342.5,251.5,344.5,244.5,345.5],[1270.5,416.5,1267.5,420.5,1268.5,424.5,1271.5,427.5,1269.5,429.5,1270.5,430.5,1269.5,442.5],[849.5,452.5,847.5,453.5,851.5,463.5,849.5,465.5,847.5,462.5,847.5,458.5,841.5,457.5]],"hatch":[[1470.5,0.5,1470.5,21.5],[1397.5,11.5,1400.5,12.5,1396.5,22.5,1395.5,30.5],[1130.5,28.5,1151.5,35.5],[1218.5,37.5,1217.5,56.5,1218.5,55.5],[1355.5,168.5,1355.5,172.5,1362.5,173.5,1362.5,169.5,1356.5,168.5],[932.5,178.5,931.5,199.5],[1813.5,178.5,1814.5,181.5,1810.5,185.5,1805.5,185.5,1802.5,182.5,1804.5,179.5,1807.5,179.5],[2081.5,211.5,2079.5,216.5,2080.5,232.5],[1857.5,218.5,1864.5,219.5,1864.5,224.5,1861.5,233.5],[1123.5,222.5,1143.5,222.5],[1018.5,225.5,1019.5,226.5,1017.5,232.5,1016.5,246.5],[1454.5,228.5,1463.5,230.5,1463.5,236.5,1457.5,239.5],[1900.5,233.5,1900.5,244.5,1890.5,245.5],[1031.5,238.5,1029.5,259.5],[1614.5,250.5,1620.5,250.5,1622.5,252.5,1622.5,257.5,1620.5,259.5,1614.5,259.5],[1186.5,257.5,1188.5,259.5,1188.5,269.5,1179.5,269.5],[1327.5,280.5,1324.5,301.5],[1072.5,311.5,1065.5,332.5],[838.5,316.5,829.5,319.5,824.5,326.5,821.5,326.5],[718.5,320.5,717.5,325.5,719.5,328.5,727.5,328.5,731.5,330.5,730.5,329.5],[838.5,327.5,829.5,328.5,829.5,331.5,834.5,332.5,836.5,331.5,836.5,329.5],[1543.5,327.5,1547.5,328.5,1547.5,341.5,1543.5,342.5],[1244.5,341.5,1245.5,345.5,1238.5,347.5,1231.5,346.5,1229.5,343.5],[1094.5,351.5,1098.5,350.5,1099.5,353.5,1096.5,358.5,1089.5,363.5,1091.5,362.5],[1127.5,382.5,1127.5,385.5,1132.5,395.5,1132.5,403.5],[1061.5,435.5,1060.5,456.5],[1256.5,467.5,1262.5,468.5,1265.5,472.5,1263.5,474.5,1258.5,474.5,1255.5,471.5,1256.5,470.5],[719.5,471.5,740.5,475.5],[1886.5,471.5,1888.5,469.5,1903.5,470.5,1904.5,474.5],[1152.5,507.5,1150.5,522.5,1147.5,525.5,1150.5,523.5],[1187.5,531.5,1179.5,536.5,1180.5,538.5,1190.5,534.5,1191.5,535.5],[1030.5,542.5,1025.5,547.5,1018.5,548.5,1012.5,552.5,1010.5,551.5,1011.5,552.5],[782.5,551.5,801.5,551.5,802.5,553.5],[837.5,603.5,837.5,620.5,839.5,622.5,838.5,620.5],[1114.5,617.5,1111.5,620.5,1093.5,618.5],[928.5,0.5,930.5,2.5,947.5,6.5],[1876.5,156.5,1874.5,159.5,1870.5,159.5,1872.5,163.5,1871.5,166.5,1865.5,165.5],[1884.5,168.5,1884.5,170.5,1887.5,173.5,1886.5,175.5,1878.5,175.5,1876.5,178.5,1878.5,176.5],[1828.5,224.5,1828.5,231.5,1825.5,233.5,1821.5,233.5,1818.5,236.5,1821.5,234.5],[1409.5,228.5,1410.5,248.5],[1468.5,228.5,1474.5,233.5,1474.5,236.5,1472.5,238.5,1465.5,237.5],[1222.5,233.5,1222.5,236.5,1216.5,242.5,1211.5,239.5,1208.5,239.5,1207.5,237.5],[1331.5,242.5,1343.5,242.5,1345.5,250.5],[1430.5,247.5,1428.5,248.5,1426.5,253.5,1420.5,254.5,1419.5,257.5,1415.5,260.5],[982.5,248.5,982.5,268.5],[918.5,259.5,933.5,258.5,934.5,253.5],[865.5,259.5,865.5,271.5,863.5,272.5,863.5,278.5],[1732.5,306.5,1735.5,318.5,1732.5,319.5,1730.5,314.5],[1791.5,309.5,1791.5,312.5,1797.5,322.5,1794.5,324.5,1792.5,322.5,1793.5,320.5],[1014.5,329.5,1018.5,329.5,1020.5,331.5,1025.5,345.5],[1664.5,350.5,1663.5,354.5,1660.5,357.5,1655.5,358.5,1651.5,364.5,1650.5,363.5],[1034.5,355.5,1028.5,356.5,1028.5,360.5,1033.5,363.5,1031.5,366.5,1032.5,368.5],[1187.5,374.5,1187.5,394.5],[1024.5,379.5,1022.5,381.5,1013.5,383.5,1005.5,391.5],[886.5,401.5,885.5,404.5,887.5,421.5],[1099.5,458.5,1103.5,465.5,1103.5,476.5],[1206.5,459.5,1208.5,479.5],[882.5,490.5,882.5,493.5,875.5,495.5,869.5,500.5,866.5,500.5],[938.5,497.5,932.5,502.5,932.5,505.5,922.5,504.5],[907.5,506.5,907.5,509.5,900.5,512.5,896.5,512.5,893.5,515.5,896.5,513.5],[976.5,521.5,961.5,524.5,957.5,527.5],[977.5,521.5,981.5,523.5,979.5,526.5,967.5,526.5,968.5,527.5],[1190.5,533.5,1210.5,532.5],[752.5,561.5,761.5,561.5,764.5,563.5,772.5,564.5],[1024.5,565.5,1024.5,571.5,1026.5,567.5,1028.5,569.5,1031.5,566.5,1033.5,568.5],[1172.5,586.5,1175.5,586.5,1177.5,588.5,1175.5,590.5,1179.5,599.5,1179.5,603.5],[1051.5,625.5,1071.5,626.5],[1128.5,661.5,1148.5,663.5],[1128.5,676.5,1148.5,677.5],[716.5,694.5,736.5,697.5],[1146.5,708.5,1126.5,719.5],[1416.5,27.5,1432.5,37.5,1433.5,40.5],[1813.5,32.5,1814.5,51.5],[1813.5,131.5,1824.5,131.5,1830.5,134.5,1831.5,132.5],[823.5,155.5,823.5,174.5],[933.5,165.5,952.5,167.5],[899.5,169.5,899.5,184.5,895.5,185.5],[1086.5,232.5,1085.5,237.5,1086.5,240.5,1088.5,240.5,1090.5,234.5,1087.5,232.5],[1572.5,249.5,1570.5,259.5,1571.5,268.5],[651.5,288.5,654.5,286.5,660.5,291.5,663.5,301.5],[987.5,294.5,988.5,309.5,990.5,313.5],[1213.5,355.5,1215.5,364.5,1209.5,370.5,1212.5,367.5],[1281.5,347.5,1281.5,353.5,1287.5,360.5,1288.5,359.5,1284.5,355.5],[1834.5,361.5,1834.5,380.5],[1243.5,416.5,1248.5,413.5,1257.5,420.5,1253.5,415.5],[1852.5,464.5,1841.5,466.5,1838.5,469.5,1833.5,468.5],[1853.5,464.5,1868.5,464.5,1868.5,468.5],[729.5,509.5,710.5,518.5],[995.5,513.5,987.5,519.5,983.5,518.5,986.5,515.5,990.5,514.5],[927.5,545.5,915.5,553.5,912.5,549.5,909.5,549.5],[961.5,553.5,980.5,553.5],[1019.5,569.5,1000.5,576.5],[595,141,580,156],[596,156,587,165],[784,0,775,9],[796,4,788,12],[809,7,801,15],[821,11,814,18],[834,14,827,21],[572,276,545,303],[864,0,857,7],[847,17,840,24],[880,0,869,11],[860,20,852,28],[872,24,865,31],[563,333,553,343],[885,27,878,34],[662,250,653,259],[550,362,542,370],[898,30,891,37],[911,33,904,40],[550,394,542,402],[924,36,917,43],[563,397,542,418],[936,40,929,47],[570,406,558,418],[553,423,542,434],[976,16,964,28],[949,43,942,50],[572,420,565,427],[988,20,977,31],[962,46,955,53],[740,268,733,275],[1001,23,990,34],[975,49,968,56],[740,284,731,293],[558,466,547,477],[804,236,796,244],[689,351,681,359],[1034,22,1015,41],[737,319,730,326],[577,479,569,487],[1047,25,1028,44],[802,270,794,278],[754,318,747,325],[597,475,582,490],[1059,29,1040,48],[744,344,736,352],[1104,0,1094,10],[1060,44,1053,51],[797,307,789,315],[576,528,561,543],[1120,0,1106,14],[640,480,629,491],[590,530,565,555],[1126,10,1115,21],[1097,39,1078,58],[594,542,580,556],[1148,4,1135,17],[1099,53,1091,61],[1159,9,1142,26],[654,514,644,524],[636,532,623,545],[1171,13,1155,29],[1134,50,1116,68],[897,287,884,300],[673,511,666,518],[657,527,626,558],[1182,18,1162,38],[1146,54,1129,71],[1216,0,1207,9],[1194,22,1172,44],[1127,89,1119,97],[720,496,713,503],[1232,0,1211,21],[1206,26,1184,48],[1170,62,1160,72],[1140,92,1132,100],[889,343,882,350],[873,359,866,366],[1240,8,1226,22],[1214,34,1199,49],[1182,66,1165,83],[1153,95,1145,103],[876,372,869,379],[1253,11,1242,22],[1181,83,1174,90],[1166,98,1157,107],[878,386,870,394],[722,542,709,555],[1261,19,1251,29],[1236,44,1225,55],[1206,74,1188,92],[1178,102,1170,110],[745,535,733,547],[728,552,719,561],[1286,10,1273,23],[1249,47,1235,61],[1219,77,1201,95],[1191,105,1183,113],[951,345,942,354],[745,551,737,559],[1302,10,1289,23],[1284,28,1265,47],[1257,55,1246,66],[1204,108,1196,116],[1026,286,1017,295],[958,354,945,367],[873,439,864,448],[843,469,835,477],[1304,24,1287,41],[1272,56,1258,70],[1243,85,1228,100],[1027,301,1020,308],[980,348,972,356],[959,369,946,382],[884,444,873,455],[844,484,837,491],[1314,30,1299,45],[1288,56,1270,74],[1255,89,1241,103],[987,357,977,367],[953,391,943,401],[1335,25,1319,41],[1310,50,1282,78],[1254,106,1245,115],[954,406,942,418],[1357,19,1318,58],[1314,62,1293,83],[1279,97,1272,104],[996,380,988,388],[956,420,941,435],[1392,0,1385,7],[1368,24,1334,58],[1312,80,1305,87],[1107,285,1100,292],[985,407,971,421],[953,439,935,457],[1395,13,1387,21],[1382,26,1371,37],[1358,50,1349,59],[1338,70,1321,87],[1304,104,1294,114],[1110,298,1103,305],[1029,379,1020,388],[946,462,935,473],[1375,49,1329,95],[1016,408,1008,416],[987,437,980,444],[1422,18,1404,36],[1392,48,1338,102],[1070,370,1061,379],[1016,424,1007,433],[995,445,973,467],[1408,48,1355,101],[1087,369,1079,377],[1040,416,1024,432],[994,462,974,482],[1468,4,1460,12],[1427,45,1371,101],[1362,110,1352,120],[1043,429,1020,452],[916,556,905,567],[1488,0,1477,11],[1452,36,1387,101],[1060,428,1053,435],[1037,451,1003,485],[1504,0,1479,25],[1395,109,1385,119],[1034,470,1013,491],[894,610,887,617],[1513,7,1489,31],[1452,68,1432,88],[1049,471,1042,478],[1525,11,1499,37],[1483,53,1476,60],[1463,73,1443,93],[1428,108,1419,117],[1525,27,1516,36],[1493,59,1457,95],[1568,0,1561,7],[1543,25,1534,34],[1525,43,1518,50],[1503,65,1493,75],[1485,83,1473,95],[1461,107,1453,115],[1577,7,1570,14],[1504,80,1490,94],[1478,106,1468,116],[1600,0,1590,10],[1586,14,1579,21],[1556,44,1538,62],[1523,77,1513,87],[1494,106,1485,115],[1616,0,1597,19],[1573,43,1558,58],[1525,91,1501,115],[1363,253,1354,262],[1632,0,1603,29],[1589,43,1566,66],[1543,89,1534,98],[1525,107,1518,114],[1464,168,1453,179],[1377,255,1357,275],[1648,0,1619,29],[1606,42,1567,81],[1391,257,1357,291],[1664,0,1636,28],[1623,41,1577,87],[1571,93,1551,113],[1485,179,1474,190],[1386,278,1362,302],[1680,0,1653,27],[1641,39,1593,87],[1386,294,1378,302],[1362,318,1355,325],[1696,0,1670,26],[1658,38,1610,86],[1597,99,1584,112],[1441,255,1424,272],[1385,311,1375,321],[1226,470,1219,477],[1712,0,1687,25],[1675,37,1626,86],[1614,98,1600,112],[1558,154,1535,177],[1457,255,1423,289],[1235,477,1220,492],[1020,692,1009,703],[1728,0,1704,24],[1692,36,1643,85],[1631,97,1617,111],[1454,274,1425,303],[1236,492,1221,507],[1744,0,1721,23],[1709,35,1659,85],[1640,104,1633,111],[1590,154,1571,173],[1454,290,1441,303],[1760,0,1738,22],[1725,35,1676,84],[1664,96,1650,110],[1607,153,1595,165],[1448,312,1439,321],[1321,439,1310,450],[1768,8,1755,21],[1742,34,1692,84],[1680,96,1666,110],[1623,153,1612,164],[1454,322,1444,332],[1792,0,1783,9],[1759,33,1709,83],[1699,93,1683,109],[1636,156,1626,166],[1808,0,1796,12],[1776,32,1734,74],[1716,92,1699,109],[1816,8,1802,22],[1779,45,1741,83],[1732,92,1716,108],[1673,151,1648,176],[1436,388,1423,401],[1832,8,1821,19],[1798,42,1758,82],[1749,91,1742,98],[1683,157,1657,183],[1606,234,1598,242],[1451,389,1441,399],[1436,404,1428,412],[1848,8,1830,26],[1825,31,1817,39],[1812,44,1805,51],[1794,62,1774,82],[1765,91,1754,102],[1683,173,1664,192],[1572,284,1565,291],[1468,388,1458,398],[1451,405,1441,415],[1854,18,1837,35],[1833,39,1810,62],[1800,72,1791,81],[1782,90,1766,106],[1684,188,1669,203],[1492,380,1484,388],[1451,421,1439,433],[1865,23,1846,42],[1834,54,1813,75],[1798,90,1789,99],[1508,380,1491,397],[1470,418,1457,431],[1882,22,1863,41],[1851,53,1824,80],[1810,94,1799,105],[1524,380,1510,394],[1899,21,1840,80],[1831,89,1824,96],[1606,314,1598,322],[1916,20,1857,79],[1847,89,1833,103],[1933,19,1873,79],[1864,88,1855,97],[1761,191,1751,201],[1950,18,1889,79],[1880,88,1866,102],[1775,193,1764,204],[1966,18,1906,78],[2000,0,1985,15],[1978,22,1922,78],[1913,87,1904,96],[1978,38,1939,77],[1978,54,1955,77],[1731,509,1721,519],[1731,525,1721,535],[1693,691,1685,699],[1713,687,1706,694]],"catalog":{"0":[[775,225,765,221,767,208,846,60,851,54,856,54,862,60,944,214,943,223,933,228],[847,67,772,214],[772,233,950,233,988,336,994,361,993,368,988,372,975,375,720,371,718,366,721,355],[764,256,950,258],[936,233,958,283,971,321,977,352,975,369],[736,331,969,333],[622,528,614,523,614,512,662,389,667,383,677,379,838,378,850,382,853,406,847,519,841,530,825,533],[778,378,677,378,672,381,664,394],[3,756,15,733,34,707,75,667,116,594,141,557,160,536,181,520,198,513,224,507,268,503,331,505,408,514,435,522,462,539,483,563,528,631,569,648,607,672,646,707,668,738,690,797,691,813,688,821,681,827,667,833,661,849,653,856,594,858],[997,378,868,379,858,386,856,406,856,519,860,532,873,536,997,536],[106,628,137,582,160,557,184,540,209,531,268,527,344,531,407,542,444,558],[244,661,157,655,151,652,150,633,162,605,176,584,194,571,219,563,243,564,250,568,251,581],[267,558,261,853],[300,653,300,572,304,565,312,563,350,570,381,588,410,622,425,656],[439,558,442,550,450,548,469,559,495,589,519,628,483,650,475,648,468,637],[536,633,539,549,545,538,719,536,737,540,742,556,742,672,739,686,733,690,722,692,625,689],[558,542,722,544],[72,669,446,672,462,669,483,661,528,631],[747,672,747,556,749,546,753,541,767,539,950,543,954,546,956,680,954,691,950,695,936,697,757,691,749,687],[8,733,26,712,48,695,68,686,92,681,472,683,524,694,566,714,608,748,653,800],[961,681,965,549,972,542,997,542],[6,778,11,765,25,744,57,720,81,710,108,706,148,712,172,725,184,734,203,757,217,792,225,850],[8,756,36,734,67,718,94,711,122,711],[486,653,517,681,578,719,606,747],[3,842,15,807,27,787,40,772,55,760,72,753,100,749,131,755,153,765,167,776,181,804,189,853,406,858,409,836,418,809,439,777,455,765,471,759,511,758,542,764,554,771,569,785,583,811,592,856],[178,842,174,865,163,886,145,902,123,912,100,914,77,908,57,895,42,876,34,854,34,830,42,807,57,789,77,776,100,770,123,772,145,781,163,797,174,818,178,842],[406,856,410,806,424,768,444,741,457,731,484,719,498,716,528,718,557,727,571,735,596,756,606,769,622,800],[667,731,668,716,673,703,679,696,690,692,848,699,854,706,855,717,854,845,848,853,838,856,619,856],[431,786,446,764,464,749,484,738,515,733,535,735,565,746,591,764,611,789],[145,842,141,859,130,872,114,880,97,880,81,872,70,859,67,842,70,825,81,811,97,804,114,804,130,811,141,825,145,842],[68,836,73,822,83,810,97,805,112,805,125,812,134,824],[656,756,650,757,641,752,633,744,631,736,635,732,643,733,652,741,657,749,656,756],[997,700,877,698,865,705,861,722,861,839,866,853,883,858,997,858],[578,850,574,874,562,896,544,913,521,923,497,925,473,919,452,905,437,886,429,862,429,838,437,814,452,795,473,781,497,775,521,777,544,787,562,804,574,826,578,850],[543,850,539,868,528,882,512,889,494,889,478,882,466,868,462,850,466,832,478,818,494,811,512,811,528,818,539,832,543,850],[464,844,469,829,479,818,494,812,509,812,523,820,533,832],[244,858,281,878,392,878],[33,919,428,919],[614,864,986,864]],"1":[[261,861,178,858,185,696,206,517,234,352,253,272,267,231,333,200,394,153,407,135,425,98,439,84,457,77,483,74,518,76,542,84,555,99,583,153,717,222,736,271,759,348,772,403,786,490,803,654,814,847,802,853,761,858,725,856,705,682,683,447],[436,136,440,114,448,98,462,86,483,81,512,80,531,87,547,104,553,125],[428,97,422,159,428,220,438,258,477,357,488,401,492,439],[544,92,554,119,560,147,558,206,548,253,511,361,504,398,500,439],[417,131,381,236,453,292],[394,153,383,211,269,233],[428,156,459,148,494,145,530,148,561,156],[572,128,611,228,539,283],[281,239,358,203,394,181],[458,158,528,158,528,194,458,194],[578,153,606,206,714,225],[469,181,519,181],[267,233,282,248,296,280,305,318,311,375,311,418,303,489,306,584,297,731,300,840,307,845,333,850,556,854,651,846,683,839,694,833,690,769,694,567,690,496,683,442,682,358,685,311,691,281,703,247,717,225],[300,303,313,293,361,246,397,222],[603,183,694,231],[264,244,283,295,301,364,314,386],[402,233,399,238,393,236,393,230,399,229,402,233],[400,231,442,258],[381,236,424,280,448,311,469,352,481,396,486,461,489,844],[586,214,556,261],[608,228,568,271,540,317,518,372,503,436,506,853],[599,222,596,227,590,225,590,219,596,217,599,222],[600,236,655,284,671,303,681,319],[714,239,696,291,682,368,675,381],[353,317,376,391,394,503,405,522,425,536],[656,314,638,349,622,388,611,428,606,464],[314,364,349,519,370,636,380,737,381,844],[369,356,396,499,425,608],[581,350,575,394,565,442,552,481,536,517],[678,358,644,473,622,590,613,713,617,844],[264,856,302,543,311,442],[233,461,236,504,234,567,226,639,217,683],[489,442,503,442,503,472,489,472],[428,456,442,462,455,464,469,462,483,456],[508,456,533,458,556,447],[494,467,497,847],[783,472,764,523,757,547,756,576,761,600],[317,597,336,558,367,558],[319,744,347,581,358,581,325,747],[336,617,347,592,356,594],[611,567,617,558,642,553],[619,572,633,569,675,728,667,731],[631,583,642,608,633,614],[300,772,381,786,486,792],[431,761,481,753],[308,783,378,795,478,800],[550,742,603,750,647,747],[506,789,614,783,689,772],[508,797,631,791,692,783],[183,847,229,850,258,847],[183,858,183,914,219,918,256,914,261,861],[499,836,496,841,490,839,490,833,496,831,499,836],[728,842,772,847,808,842],[728,858,731,917,777,921,808,917,806,856]],"2":[[106,392,105,367,108,340,116,314,132,273,160,223,191,180,211,156,223,156,247,175,284,212,349,295,404,384,499,558,526,598,544,619,571,640,596,650,627,657,684,662,696,672,732,686,887,734,901,744,909,757,912,774,911,800,752,839,622,860,571,864,523,863,480,856,461,850,442,837,415,798,339,637,304,578,265,531,246,517,228,511,220,514,212,525,202,576,194,725,194,807,197,833,167,833,168,707,160,591,141,493,125,441],[217,156,254,212,288,273,408,542,435,597,466,641,489,663,514,680,541,691,569,697,599,696,632,690,683,669],[222,158,252,196,292,262,329,337,423,545,461,613,484,644,502,661,522,674,544,684,577,692,599,693,632,688,652,681,681,667],[211,186,196,203,175,234,147,294,130,353,128,381,131,394],[236,172,297,245,362,335,420,430,498,574,528,612,558,638,589,653,630,664,683,669],[225,194,193,277,176,335,172,372,176,387,183,397],[233,308,262,361,271,368,281,367],[106,392,182,440,239,480,282,517,323,561,345,591,363,623,426,768,446,795,461,806,502,814,555,815,825,787,911,781],[117,397,176,431,225,464,266,495,314,542,339,572,369,620,436,767,452,788,467,798,500,805,533,806,796,777,865,776,908,781],[183,397,267,453,310,490,336,516,369,557,388,585,409,629,419,658],[172,617,175,551,179,529,188,508,197,501,214,499,236,506,261,519,297,549,312,565,338,602,369,661,410,756,428,787,448,811,459,820,486,831,532,839,597,839,651,833,908,794],[206,564,213,525,220,515,231,511,251,521,283,550],[664,683,717,717,806,725,852,734,892,747],[592,717,629,739,657,747,707,743,770,744,835,748,889,756],[167,811,194,811],[172,833,172,811],[189,811,189,833],[206,825,403,825],[167,836,383,833],[422,794,431,807,449,822,486,839,533,846,589,844],[461,850,536,859,635,857,767,843,897,819],[617,858,844,854,906,850]],"3":[[531,108,527,124,516,136,501,141,485,140,472,130,465,116,465,100,472,86,485,77,501,75,516,81,527,93,531,108],[639,86,635,101,624,113,608,117,593,113,582,101,578,86,582,71,593,60,608,56,624,60,635,71,639,86],[425,133,421,150,409,163,393,169,376,167,362,157,354,142,354,125,362,109,376,100,393,97,409,104,421,117,425,133],[473,102,483,89,500,85,509,93],[539,100,539,90,541,81,546,75,553,74,560,77,565,84,569,94,569,104,567,113,562,119,555,120,549,117,543,110,539,100],[428,124,428,113,430,103,435,97,442,95,450,99,456,106,460,117,461,128,459,138,454,144,446,146,439,142,433,135,428,124],[660,90,662,80,667,72,674,68,680,69,686,74,689,82,690,93,688,103,683,111,677,115,670,114,664,109,661,101,660,90],[783,97,779,114,768,127,752,133,734,131,720,121,712,106,712,89,720,73,734,63,752,61,768,68,779,80,783,97],[323,163,319,152,320,141,323,134,329,130,337,130,345,135,352,143,357,154,359,165,357,174,352,180,345,182,336,179,329,172,323,163],[325,178,321,195,309,207,293,214,276,212,262,202,254,186,254,169,262,154,276,144,293,142,309,148,321,161,325,178],[721,90,732,77,750,72,760,81],[262,171,274,157,292,152,302,162],[258,222,254,239,244,253,228,260,211,260,195,253,184,239,181,222,184,205,195,192,211,184,228,184,244,192,254,205,258,222],[250,202,247,196,244,191,241,186,240,181,240,178,240,176,242,176,244,177,247,179,251,183,254,188,258,193,262,199,265,205,268,210,270,215,271,219,271,222,270,223,268,222,265,221,262,218,258,213,254,208,250,202],[794,113,799,103,807,96,815,92,822,93,827,99,830,108,829,119,826,130,820,139,812,145,804,146,797,142,793,135,792,124,794,113],[917,142,913,159,902,172,886,180,869,180,854,172,843,159,839,142,843,125,854,111,869,104,886,104,902,111,913,125,917,142],[197,269,193,286,182,299,165,305,148,303,134,293,126,278,126,261,134,245,148,236,165,234,182,240,193,253,197,269],[134,262,146,249,164,244,174,253],[619,167,744,192,764,206,744,214,603,194,592,181,600,167],[535,216,535,224,529,235,517,247,501,258,486,264,473,266,465,262,465,254,471,243,483,231,499,220,514,214,527,212,535,216],[907,164,911,159,916,154,920,150,924,147,927,145,929,144,930,144,931,146,930,149,928,153,926,158,922,163,918,169,914,174,910,179,906,184,902,187,898,190,896,192,894,192,893,191,893,188,894,185,896,180,899,175,903,170,907,164],[158,325,154,342,144,355,128,363,111,363,95,355,84,342,81,325,84,308,95,295,111,287,128,287,144,295,154,308,158,325],[994,197,991,215,980,230,964,239,945,241,928,236,914,223,907,206,907,188,914,171,928,159,945,153,964,155,980,164,991,179,994,197],[339,328,411,289,469,250],[917,188,931,172,954,166,966,177],[425,281,428,289,425,300,416,308,406,311,397,308,394,300,398,289,406,281,416,278,425,281],[811,253,808,264,798,275,782,283,762,290,740,292,719,291,701,287,689,279,684,269,686,258,696,248,712,239,733,233,755,230,776,231,793,236,806,243,811,253],[128,386,124,403,113,417,98,424,80,424,65,417,54,403,50,386,54,369,65,356,80,348,98,348,113,356,124,369,128,386],[375,339,371,354,361,366,346,372,330,370,317,361,309,347,309,331,317,317,330,308,346,306,361,311,371,323,375,339],[800,263,797,273,786,282,770,290,750,294,730,295,712,292,700,285,695,276,698,266,708,256,724,249,744,245,764,244,782,247,794,254,800,263],[60,378,73,364,92,358,103,369],[317,332,328,320,344,315,353,324],[610,346,602,355,589,359,571,360,552,355,533,347,518,335,509,322,506,310,510,299,521,292,536,290,555,292,574,299,592,309,604,321,611,334,610,346],[602,345,595,352,581,355,564,353,545,346,529,337,518,326,514,315,517,306,528,301,544,301,562,305,580,314,594,324,602,336,602,345],[306,370,301,364,297,358,295,353,295,349,297,347,300,346,304,348,309,352,315,357,320,363,324,369,327,375,328,379,327,382,325,383,321,383,316,380,311,375,306,370],[314,389,310,404,299,415,283,419,268,415,257,404,253,389,257,374,268,362,283,358,299,362,310,374,314,389],[678,322,700,292,739,300,761,328,758,364],[725,308,721,319,711,325,700,323,693,314,693,303,700,294,711,292,721,298,725,308],[753,357,744,364,729,366,713,362,696,353,684,340,679,327,681,315,690,308,704,306,721,310,737,320,749,332,755,345,753,357],[111,456,107,472,96,485,79,491,62,489,48,480,40,464,40,447,48,432,62,422,79,420,96,426,107,439,111,456],[492,369,525,350,564,361,581,389,567,439],[737,420,727,441,710,457,689,467,666,469,644,463,625,450,612,431,606,409,608,386,618,365,634,348,655,338,678,336,700,342,719,356,733,375,739,397,737,420],[303,447,299,464,288,478,273,485,255,485,240,478,229,464,225,447,229,430,240,417,255,409,273,409,288,417,299,430,303,447],[619,392,653,344,686,356,706,386,661,397],[576,420,569,426,555,428,538,425,520,418,504,407,493,396,490,385,493,376,504,372,520,373,538,378,555,387,569,398,576,410,576,420],[235,439,248,425,267,420,278,430],[554,436,559,458,556,480,546,500,530,516,510,525,488,527,467,522,448,509,434,492,426,470,425,447,432,426,445,408,463,395,484,389,506,391,527,400,543,416,554,436],[900,358,896,374,886,386,871,391,855,390,842,380,834,366,834,350,842,336,855,327,871,325,886,331,896,343,900,358],[122,503,118,520,108,533,92,541,75,541,59,533,48,520,44,503,48,486,59,472,75,465,92,465,108,472,118,486,122,503],[842,352,853,339,869,335,878,343],[55,495,67,481,86,475,97,485],[453,433,481,408,514,414,533,436,497,469,458,458],[301,496,293,502,285,505,278,507,272,506,269,504,269,499,271,493,276,486,282,480,290,474,298,469,306,466,312,466,317,468,319,471,318,477,314,483,308,490,301,496],[900,417,896,432,886,444,871,450,855,448,842,439,834,425,834,409,842,395,855,385,871,384,886,389,896,401,900,417],[367,528,363,546,351,560,334,568,316,568,299,560,287,546,283,528,287,510,299,495,316,487,334,487,351,495,363,510,367,528],[153,567,149,585,137,599,120,607,102,607,85,599,74,585,69,567,74,549,85,534,102,526,120,526,137,534,149,549,153,567],[864,475,860,492,848,505,832,511,815,509,801,499,793,484,793,466,801,451,815,441,832,439,848,445,860,458,864,475],[395,560,388,570,380,578,371,580,363,578,358,572,356,562,358,550,363,539,371,530,380,524,388,524,395,529,399,537,399,548,395,560],[801,468,813,454,831,449,840,459],[467,575,463,592,452,605,436,613,419,613,404,605,393,592,389,575,393,558,404,545,419,537,436,537,452,545,463,558,467,575],[814,514,810,531,798,544,782,550,765,548,751,538,743,523,743,505,751,490,765,480,782,478,798,484,810,497,814,514],[399,567,411,553,431,547,441,557],[203,636,199,654,187,669,170,677,152,677,135,669,124,654,119,636,124,618,135,604,152,595,170,595,187,604,199,618,203,636],[130,628,144,612,164,607,176,617],[719,558,716,575,705,589,689,596,672,596,656,589,646,575,642,558,646,541,656,528,672,520,689,520,705,528,716,541,719,558],[603,586,599,604,588,619,572,628,554,630,536,625,522,612,515,595,515,577,522,560,536,548,554,542,572,544,588,553,599,568,603,586],[747,528,750,539,750,549,746,557,740,561,732,561,724,556,717,548,712,537,711,527,712,517,717,511,724,509,733,512,740,519,747,528],[509,582,507,594,501,604,494,609,486,610,479,605,473,597,471,585,472,573,476,561,483,554,491,550,499,552,505,559,509,570,509,582],[652,551,664,536,684,531,694,541],[641,567,642,580,640,590,634,598,627,601,619,599,611,592,605,582,603,570,603,558,607,548,614,543,622,543,630,547,636,556,641,567],[197,678,217,644,236,647,272,636],[480,753,473,774,459,793,437,809,411,821,380,827,347,828,314,824,282,815,254,801,231,784,214,763,205,741,204,719,210,698,225,679,246,663,273,652,303,645,336,644,369,648,401,657,429,671,452,688,469,709,478,731,480,753],[441,734,434,752,420,768,400,780,376,787,348,790,319,787,292,779,268,767,249,751,236,733,231,714,234,696,244,679,261,665,284,655,310,650,339,650,367,655,393,665,415,679,430,696,439,715,441,734],[455,737,449,755,436,771,416,784,390,793,362,798,331,797,302,791,274,781,252,767,235,750,225,732,223,713,229,695,242,679,262,666,287,657,316,652,346,653,376,659,403,669,426,683,443,700,453,718,455,737],[986,583,982,601,970,616,954,624,935,624,918,616,907,601,903,583,907,565,918,551,935,543,954,543,970,551,982,565,986,583],[242,686,333,656,411,669,439,708,386,736,300,733],[272,678,306,706,358,708,400,678],[913,609,917,614,921,620,924,625,927,629,928,633,929,636,929,637,927,638,925,637,922,635,919,632,915,629,910,624,906,619,902,613,898,608,894,603,891,598,889,594,888,591,888,588,888,587,890,587,893,589,896,591,900,594,904,599,908,604,913,609],[914,642,910,660,898,674,881,682,863,682,846,674,835,660,831,642,835,624,846,609,863,601,881,601,898,609,910,624,914,642],[841,633,855,618,876,612,887,623],[804,667,807,679,806,690,802,699,796,704,788,704,779,700,771,692,765,681,763,669,763,657,767,648,774,643,782,643,791,647,798,656,804,667],[739,706,735,724,723,738,706,746,688,746,671,738,660,724,656,706,660,687,671,673,688,665,706,665,723,673,735,687,739,706],[300,733,317,783],[821,720,810,723,797,720,783,711,773,697,767,682,767,668,773,658,784,655,798,658,811,667,822,681,828,696,827,710,821,720],[603,753,599,772,587,788,570,798,551,800,532,794,517,781,509,763,509,743,517,725,532,712,551,706,570,708,587,718,599,734,603,753],[386,736,361,781],[648,722,651,734,650,745,646,754,639,759,631,759,622,754,615,746,610,735,607,723,608,711,612,703,619,698,627,698,636,702,643,711,648,722],[521,743,536,726,559,719,572,732],[461,739,522,739,528,778,489,794,464,789],[925,774,934,799,937,825,934,851,926,873,914,893,897,907,876,916,854,919,831,916,809,906,789,891,771,872,758,848,750,823,747,797,749,772,757,749,770,729,787,715,807,706,829,703,852,706,874,716,895,731,912,751,925,774],[753,769,808,708,875,714,928,775,936,844,883,906,808,892,764,850],[808,708,864,750,828,811,775,761],[828,811,858,839,892,814,864,750,878,717],[892,814,917,853,878,906,858,839]],"4":[[501,112,474,115,438,135,407,165,385,199,360,262,343,385],[493,129,449,149,390,221,374,265,360,349],[507,124,490,121,454,135,418,171],[535,126,515,126,471,146,449,168,426,218,424,279],[435,226,451,182,479,151,512,138,538,138,562,146,607,188,632,238,649,293,660,360],[443,388,432,343,432,271,440,229,465,179,488,160,515,154,554,182,576,221,588,257,593,301,588,385,562,388,562,396,618,396],[429,182,401,229,385,288,379,382,393,385,407,382,401,265,421,207],[593,207,615,268,621,326,615,385,593,385],[415,257,412,315,424,426,404,426,404,449,410,457,426,446,449,446,449,429,440,424,440,412],[601,224,610,224,615,235,638,326,640,382,626,388,621,385],[640,238,660,296,674,399,682,404,707,399,754,399],[343,382,271,385,265,390,240,393,218,410,171,626,146,788,143,846,157,868,188,882,301,912,312,921,346,924,607,882,840,854],[254,410,260,626,282,738,282,760,260,782,240,790,240,796,226,807,218,807,185,826,179,835,154,843],[265,393,274,404,288,410,393,404],[349,382,374,382],[479,368,465,374,460,385,443,385],[285,399,393,396,393,438,399,457],[479,368,493,371,496,379],[229,418,210,515,210,538,199,574,196,624],[499,368,538,368,551,376],[226,415,238,418,238,426],[276,412,274,460,288,462],[465,385,501,382,512,404,526,468,546,524,551,529,579,529,585,535,585,554,579,554],[410,393,415,412,410,424],[265,421,268,560],[490,404,446,407,443,396,496,393,501,410,501,454],[510,385,549,382],[649,376,651,410],[565,401,615,404],[682,385,754,382,760,388,768,446,832,640,832,657,851,732],[457,426,457,446,449,454,424,454],[568,404,582,454,632,454,662,521,674,532,688,532,690,526,682,479],[626,396,629,421],[674,390,712,393],[412,462,424,518,449,538,454,549,438,546,415,524,401,465,368,462,293,468,274,476,288,554],[660,404,660,418,674,421,676,460],[640,412,646,415,649,440,640,440,638,435,640,412],[626,421,632,449],[415,465,449,465],[462,535,462,512,449,462,501,460,512,476,532,543,560,551,571,549],[674,454,649,462,649,474,665,507,682,526],[529,476,524,479,524,490,535,526,543,529],[557,476,574,476,585,518,571,518,565,512,557,476],[551,479,540,482,551,518],[593,518,604,526,585,535],[288,571,304,699,326,804],[304,626,343,857],[32,740,143,738],[851,738,862,785,857,821,840,838,812,840,812,846,843,849],[857,738,968,735],[176,868,299,904,329,904,407,882,529,868,557,860],[154,904,204,904,229,918,276,924,312,921],[512,885,540,882]],"5":[[382,162,338,188,324,190,321,196],[388,168,374,182,332,199],[382,165,404,171,412,182],[596,215,554,243,543,260,507,290,474,285,465,240,429,193,351,212,326,204,307,204,299,212,299,226,310,254,268,299,268,315,293,335,340,343],[560,215,574,185,590,176,649,182,660,188,660,196,640,212,624,243,593,274,535,301,515,299],[293,224,254,271,260,299],[296,238,257,285],[557,215,562,218,615,193,632,199,649,196],[560,199,532,238],[660,188,674,188,688,196,696,221,696,246,718,262,718,271,688,307,688,318,696,321],[593,221,599,229,590,243,593,254],[538,249,540,243,526,251,521,265],[590,254,590,260,568,279,524,296],[162,360,376,362,407,354,476,351,496,346,546,346,574,354,610,357],[476,293,476,301,504,310,501,299,485,296],[574,299,621,285,638,288],[643,282,671,299,668,307,635,326,612,329,604,338],[718,271,724,276,724,293,715,310,693,338,679,340],[524,310,599,326,643,310,654,299],[160,365,168,371,282,374,290,379,371,376],[285,351,335,346],[510,312,543,326],[162,374,162,476,176,479,182,757],[376,349,421,338],[718,285,699,315],[435,338,474,340],[496,329,549,335,565,343,576,343,579,338],[293,385,288,418,288,493,188,490],[376,374,526,382],[615,340,724,365],[685,346,832,371,835,468,832,482,821,488,818,829,815,835,796,840,790,849,599,904],[362,388,357,443],[368,388,368,485,485,493,529,501,535,396],[529,388,535,390,543,376,557,371,646,371],[626,357,660,371,710,368,732,382,732,390,674,390],[554,385,560,468,557,493,549,507,549,738,554,762,543,893],[546,396,543,507,549,507],[182,479,210,476,288,482],[665,396,668,482],[676,396,679,474,674,488,671,688],[732,401,738,421,740,479,738,526],[221,846,374,876,374,646,379,507,385,501,526,515,532,521,535,593,529,599,532,643,526,707,529,746,524,751,526,768],[362,490,365,868],[285,507,290,510,296,851],[565,493,674,488],[568,504,646,499,651,590,662,668,660,829],[740,479,818,479],[32,765,179,762,182,840,201,843,210,851],[532,771,526,821,532,829,532,899,538,910],[196,851,193,857,249,862,538,921,626,921],[826,754,968,751],[379,876,535,907],[615,915,688,904]],"6":[[312,310,288,274,271,212,293,190,310,182,360,182,390,204,399,218,399,229,371,312,343,318,343,465,349,468,351,535,360,529,360,496,371,490,382,499,379,471,360,471],[282,226,326,226,332,232,354,226,354,232,385,232],[435,368,424,365,421,310,457,282,476,276,482,288,482,362,460,368,460,485,454,488,454,507],[296,468,307,460,307,318,321,315,324,465,318,471,318,535,285,535,285,471,276,468,274,607],[301,318,296,321,296,468,290,471],[462,290,460,360],[446,301,443,360],[371,318,371,471],[362,321,360,462,354,462],[432,310,432,368],[418,365,412,382,412,482,404,488,401,510,396,515],[440,365,440,488,432,532],[426,371,424,485,415,490],[482,362,485,371,468,385,471,476,474,393],[557,360,557,668,551,665,549,521,543,499,535,493,532,379,521,374,518,360,512,360,507,368,515,510],[488,368,485,485,490,490,493,515,501,521,501,532,496,538,468,535,465,488,460,482],[554,360,604,354,643,360,646,365,640,490,649,499,646,707],[204,510,193,501,196,454,212,438,246,424,249,507,260,512,260,593,271,612,268,840,274,849,290,851,346,849,346,760,385,754,385,543,390,538,390,526],[596,365,593,662,607,665,618,493,629,488,635,360],[221,446,212,460,210,624,179,626,176,618,188,596,188,507],[232,440,232,499],[701,379,707,379,710,396,707,435,701,440,710,512,707,540,693,538,693,432,699,426,701,379],[718,388,721,538,715,546,715,646,699,646],[721,390,732,390,754,404,751,432],[379,465,390,471,390,518],[196,512,193,590,188,593],[243,507,232,512,232,593,238,624,257,624],[240,510,246,593],[410,485,415,490,415,512,407,518,404,538,451,538,454,515,460,515],[749,538,757,535,757,435,738,432,735,535,743,546,743,643,751,649,812,649,815,679,835,685,843,699,843,735,838,751,826,768,804,785,804,790,882,793,882,940,840,951,846,968],[496,485,501,488,501,507,507,512,512,510],[524,485,529,496,524,507],[293,540,312,543,310,843],[429,546,429,757,471,757,476,762,474,876,349,871,340,879,274,876],[296,543,293,618],[351,543,351,738,357,740],[682,540,674,546,668,543,668,499,660,493,654,685],[390,538,396,757,412,754,412,546],[635,499,629,640,632,757,640,754,640,524],[368,546,362,574,362,721,357,738],[518,521,524,665,538,688,532,751,524,757,507,751,507,549,510,540,518,540],[679,493,682,535],[179,588,165,624,162,968],[471,543,471,724],[496,543,499,690,496,704,476,724],[254,596,254,618],[682,543,688,543,693,557,693,646,682,649,682,654,688,657,693,679,712,676,712,657],[665,549,665,646],[179,632,182,879],[671,551,674,649],[754,538,782,546,782,646],[679,551,679,624],[204,632,204,843],[290,624,296,629,296,843],[785,540,790,540,790,646],[621,676,612,682,612,754,604,754,601,682,593,682,590,690,593,751,571,754],[562,715,565,685,554,682,549,751,538,754],[726,665,729,676,765,676,765,662,785,662,785,657],[801,660,804,676,779,676],[621,688,618,782,635,782],[724,696,715,701,710,735,676,738,671,707,676,693,724,688,724,696,729,696],[738,693,743,699,774,696,782,704,785,735,829,738,832,701,826,693,765,685],[565,718,565,751,557,757,549,751],[682,704,704,701],[649,712,649,735,662,746,662,751,676,762,696,762],[654,746,651,751,657,765,682,779,690,793],[188,851,271,846],[638,771,638,790],[185,862,251,865,296,857],[585,807,612,801,621,793,688,804,688,857],[671,779,671,788,679,790,685,785],[346,851,346,874],[682,796,801,796],[196,888,179,885,176,968],[276,868,276,968],[207,882,201,968],[204,882,268,882,268,968],[296,868,343,868],[771,804,771,871,699,868,676,862],[312,885,293,885,293,968],[301,893,326,893,329,885],[340,879,346,885,346,968],[346,885,351,879,474,885,476,951,471,968],[779,807,779,865],[310,899,310,968],[482,885,629,876,635,871,779,882,874,871],[626,876,626,926],[776,871,874,860],[774,885,771,954,696,949,674,940],[688,968,701,960,715,968],[779,954,840,951],[793,968,826,968]],"7":[[453,156,447,172,432,180,415,177,404,164,404,147,415,134,432,131,447,139,453,156],[511,150,505,166,490,175,474,172,463,159,463,141,474,128,490,125,505,134,511,150],[397,169,391,186,377,194,360,191,349,178,349,161,360,148,377,145,391,153,397,169],[463,152,463,161,462,167,460,171,457,172,455,168,453,162,451,153,451,145,452,138,454,134,456,134,459,137,461,144,463,152],[406,161,407,169,407,176,406,180,403,181,400,178,397,172,394,164,393,156,393,149,394,145,397,144,400,147,403,153,406,161],[347,183,342,198,329,205,314,203,304,191,304,176,314,164,329,161,342,169,347,183],[569,150,564,166,549,175,532,172,521,159,521,141,532,128,549,125,564,134,569,150],[244,203,239,217,226,225,211,222,201,210,201,195,211,184,226,181,239,188,244,203],[521,150,521,158,519,165,517,169,514,169,512,165,510,158,509,150,510,142,512,135,514,131,517,131,519,135,521,142,521,150],[308,206,302,222,288,230,271,227,260,214,260,197,271,184,288,181,302,189,308,206],[625,153,619,169,604,177,588,174,577,161,577,144,588,131,604,128,619,137,625,153],[203,222,198,237,184,244,169,241,160,230,160,215,169,203,184,200,198,208,203,222],[578,152,577,160,575,167,573,170,570,170,568,166,567,159,566,151,567,143,569,136,572,133,574,133,577,137,578,143,578,152],[264,222,258,238,243,247,226,244,215,231,215,214,226,201,243,198,258,206,264,222],[169,244,164,261,149,269,132,266,121,253,121,236,132,223,149,220,164,228,169,244],[633,161,631,169,628,175,625,178,622,177,621,173,621,166,622,158,625,150,628,144,631,141,633,141,635,146,635,152,633,161],[686,167,681,183,667,193,650,193,636,183,631,167,636,150,650,140,667,140,681,150,686,167],[219,250,214,266,199,275,182,272,171,259,171,241,182,228,199,225,214,234,219,250],[125,272,119,288,104,297,88,294,77,281,77,264,87,251,104,248,119,256,125,272],[693,180,690,187,686,193,683,197,680,198,678,195,678,190,680,184,682,176,685,168,689,162,692,159,695,158,697,160,697,165,695,172,693,180],[744,189,739,205,725,215,708,215,694,205,689,189,694,173,708,162,725,162,739,173,744,189],[189,283,184,300,170,310,153,310,139,300,133,283,139,267,153,257,170,257,184,267,189,283],[565,208,562,217,549,228,527,241,502,251,478,257,460,258,452,253,455,244,468,233,490,221,515,210,539,204,557,203,565,208],[560,213,556,221,542,232,520,244,495,253,473,257,460,257,457,250,466,240,485,229,509,218,533,211,552,209,560,213],[103,303,97,319,82,327,65,324,54,311,54,294,65,281,82,278,97,287,103,303],[789,211,783,227,768,236,751,233,740,220,740,203,751,189,768,186,783,195,789,211],[92,336,86,352,71,361,54,358,43,345,43,328,54,314,71,311,86,320,92,336],[161,331,156,347,142,357,125,357,111,347,106,331,111,314,125,304,142,304,156,314,161,331],[456,294,450,314,434,327,414,330,396,322,385,305,385,284,396,267,414,259,434,262,450,275,456,294],[669,258,664,276,648,287,629,287,614,276,608,258,614,240,629,229,648,229,664,240,669,258],[814,242,808,258,793,266,776,263,765,250,765,233,776,220,793,217,808,226,814,242],[86,369,81,386,67,396,50,396,36,386,31,369,36,353,50,343,67,343,81,353,86,369],[153,369,147,386,134,396,116,396,103,386,97,369,103,353,116,343,134,343,147,353,153,369],[831,272,825,288,810,297,793,294,782,281,782,264,793,251,810,248,825,256,831,272],[609,291,617,301,619,312,615,319,606,321,594,317,584,308,579,297,580,288,587,283,598,284,609,291],[390,353,378,345,372,335,372,326,379,321,391,320,404,324,416,333,422,342,422,351,415,357,403,358,390,353],[86,406,81,422,67,432,50,432,36,422,31,406,36,389,50,379,67,379,81,389,86,406],[161,408,155,426,140,437,121,437,106,426,100,408,106,390,121,379,140,379,155,390,161,408],[592,350,586,370,571,383,550,386,532,377,521,360,521,340,532,323,550,314,571,317,586,330,592,350],[411,383,405,403,390,416,370,419,351,411,340,394,340,373,351,356,370,348,390,350,405,364,411,383],[847,303,841,321,826,332,807,332,792,321,786,303,792,285,807,274,826,274,841,285,847,303],[92,442,86,458,72,468,55,468,41,458,36,442,41,425,55,415,72,415,86,425,92,442],[183,450,177,470,160,482,140,482,123,470,117,450,123,430,140,418,160,418,177,430,183,450],[800,359,789,353,782,345,783,336,790,330,802,329,815,333,824,340,828,349,823,356,813,360,800,359],[106,481,100,497,86,507,69,507,55,497,50,481,55,464,69,454,86,454,100,464,106,481],[544,383,553,386,560,390,565,393,568,396,569,398,567,399,563,400,557,399,549,397,541,395,533,392,525,388,520,385,517,382,516,380,518,379,522,379,529,379,536,381,544,383],[569,433,564,454,549,469,528,475,507,469,492,454,486,433,492,412,507,397,528,392,549,397,564,412,569,433],[406,456,400,475,384,488,364,491,346,483,335,466,335,445,346,428,364,420,384,423,400,436,406,456],[197,489,191,508,174,521,154,521,137,508,131,489,137,469,154,457,174,457,191,469,197,489],[825,389,819,408,802,421,781,421,765,408,758,389,765,369,781,357,802,357,819,369,825,389],[136,525,130,545,113,557,92,557,76,545,69,525,76,505,92,493,113,493,130,505,136,525],[495,455,501,467,504,477,504,486,500,490,493,490,484,484,476,475,468,464,464,453,462,443,465,437,470,435,478,438,487,445,495,455],[228,519,221,539,205,551,184,551,167,539,161,519,167,500,184,488,205,488,221,500,228,519],[481,492,475,512,460,528,439,533,418,528,403,512,397,492,403,471,418,456,439,450,460,456,475,471,481,492],[731,461,772,419],[731,486,725,507,710,522,689,528,668,522,653,507,647,486,653,465,668,450,689,444,710,450,725,465,731,486],[811,419,819,431,832,441,893,465,911,476,915,486,914,492,894,514],[164,572,158,592,141,604,120,604,104,592,97,572,104,553,120,541,141,541,158,553,164,572],[264,556,258,575,241,587,220,587,204,575,197,556,204,536,220,524,241,524,258,536,264,556],[217,614,210,635,194,649,172,652,152,643,140,625,140,603,152,584,172,575,194,579,210,593,217,614],[308,594,303,614,287,627,267,630,249,622,238,605,238,584,249,567,267,559,287,562,303,575,308,594],[791,597,785,628,767,653,740,668,709,671,679,662,656,641,644,613,644,582,656,553,679,533,709,523,740,526,767,542,785,567,791,597],[367,628,360,649,344,663,322,666,302,657,290,639,290,617,302,598,322,589,344,592,360,607,367,628],[778,597,772,624,755,645,730,657,703,657,679,645,662,624,656,597,662,571,679,549,703,538,730,538,755,549,772,571,778,597],[264,661,258,682,243,697,222,703,201,697,186,682,181,661,186,640,201,625,222,619,243,625,258,640,264,661],[939,553,933,572,918,586,898,589,879,580,868,563,868,543,879,525,898,517,918,520,933,533,939,553],[667,578,680,556,719,553,729,577,686,602],[431,667,425,688,410,703,389,708,368,703,353,688,347,667,353,646,368,631,389,625,410,631,425,646,431,667],[965,600,959,625,942,645,918,654,892,651,871,636,858,613,858,587,871,564,892,549,918,546,942,555,959,575,965,600],[322,700,317,721,301,736,281,742,260,736,244,721,239,700,244,679,260,664,281,658,301,664,317,679,322,700],[956,600,950,622,933,638,911,644,889,638,873,622,867,600,873,578,889,562,911,556,933,562,950,578,956,600],[875,586,884,570,912,568,920,585,889,604],[424,685,428,678,432,672,436,666,440,663,442,662,444,662,444,665,443,670,441,676,438,683,434,691,430,698,426,705,422,710,418,713,416,715,414,714,414,711,415,706,417,700,420,693,424,685],[506,708,499,729,483,744,461,747,441,738,429,719,429,697,441,679,461,670,483,673,499,687,506,708],[406,750,400,773,384,791,362,800,338,797,318,783,307,762,307,738,318,717,338,703,362,700,384,709,400,727,406,750],[967,689,960,712,943,730,919,736,896,730,879,712,872,689,879,665,896,648,919,642,943,648,960,665,967,689],[600,750,594,772,578,788,556,794,533,788,517,772,511,750,517,728,533,712,556,706,578,712,594,728,600,750],[401,766,405,758,409,749,412,742,416,737,419,734,421,733,422,734,423,737,423,743,422,750,420,758,417,767,414,776,410,785,406,792,403,798,400,803,397,805,395,805,394,803,394,798,394,792,396,784,398,776,401,766],[517,789,511,813,494,832,470,841,445,838,424,824,413,802,413,776,424,754,445,740,470,736,494,745,511,764,517,789],[867,700,861,718,846,729,827,729,811,718,806,700,811,682,827,671,846,671,861,682,867,700],[697,753,692,774,676,789,656,794,635,789,619,774,614,753,619,732,635,717,656,711,676,717,692,732,697,753],[875,695,876,703,876,711,875,716,873,719,871,718,869,715,866,708,864,701,863,692,863,684,864,677,865,673,867,672,869,674,872,679,874,686,875,695],[794,728,788,747,771,759,751,759,734,747,728,728,734,708,751,696,771,696,788,708,794,728],[615,752,615,762,613,770,611,778,609,782,606,783,604,782,601,777,600,770,599,761,599,751,599,741,601,732,603,725,605,721,608,719,610,721,613,726,614,733,615,742,615,752],[809,710,812,720,812,729,810,734,806,736,801,733,795,726,791,717,788,707,788,698,790,693,794,691,799,694,805,701,809,710],[728,736,729,750,724,760,716,765,706,761,699,750,695,736,697,723,704,715,714,715,723,723,728,736],[897,756,891,779,876,797,853,805,829,802,810,789,799,768,799,744,810,722,829,709,853,706,876,714,891,732,897,756],[512,800,517,786,523,774,531,767,538,764,544,767,549,775,551,787,550,801,547,816,541,829,534,838,527,843,520,843,514,838,511,828,510,815,512,800],[650,819,644,844,627,863,604,872,579,869,558,854,546,832,546,807,558,784,579,770,604,767,627,776,644,795,650,819],[786,803,780,827,763,846,740,855,715,852,694,838,682,815,682,790,694,768,715,753,740,750,763,759,780,778,786,803],[780,783,776,772,774,761,773,751,774,745,778,743,783,744,788,749,795,758,800,768,805,780,809,791,810,802,810,809,807,814,803,814,798,811,792,804,786,795,780,783],[647,813,646,799,648,786,652,776,659,771,666,772,673,778,679,788,683,801,685,816,684,830,681,842,675,849,668,851,661,848,655,840,650,828,647,813]],"8":[[954,43,965,43,965,60,938,76,901,110,888,115,746,229,757,254,749,271,721,290,612,396,607,396,590,415,551,443,521,476,496,493,460,532,449,532,438,543,429,560,435,604,412,629,399,638,379,640,365,635,360,626],[943,32,943,38,926,35,924,51,910,65,738,196],[965,46,740,218,735,229,740,229],[860,110,560,340],[729,218,626,301,507,388,499,399,462,418,451,407,462,390,501,379,554,338,546,315],[546,318,535,315,524,329,476,362,468,351,526,304,524,296,512,299,468,340,462,340,432,376,415,382,407,396,374,418,365,429,346,443,340,438,326,440,321,449,324,460,315,468,293,476,257,510,271,540,290,554,296,554,324,524,338,521],[735,238,724,249,696,257,696,265],[685,271,660,285,660,290,615,321],[699,271,688,279,682,299],[679,293,646,312,646,318,629,329,629,357,615,371],[479,429,604,326,618,326,618,335,435,474,435,479],[674,307,651,332,632,340],[624,346,615,349,599,379,462,507,454,507,440,490,421,485,426,476],[424,362,415,365,407,379],[454,360,468,365,468,376,457,379,446,393,435,390,426,379],[457,365,426,390],[438,399,421,390,362,443,338,457,329,451],[432,399,354,465],[462,426,462,438,449,443,357,524,351,546,324,590,324,601,296,654,282,701,271,715,251,721,246,665,290,649,315,579,349,529,349,515,454,432],[490,404,471,426,457,426,443,412,376,468,376,476,388,476,449,426],[335,462,340,476,307,504,296,507,285,521,268,510],[329,468,296,488,271,510],[324,526,326,538,301,579,282,629,254,651,229,651,176,690,32,829],[354,476,357,485,340,496,332,510,349,504,376,476],[429,501,446,510,446,521,332,601],[412,510,426,507,429,499,415,501,415,518,426,521,429,512],[424,549,410,560],[365,621,374,629,390,632,424,607,426,582,415,568,396,574,379,593,385,612,399,624],[393,621,382,624,374,604,362,601,346,632,343,679,351,699,360,704,357,718,324,743,301,751,290,746,282,749,254,774],[226,665,129,751,62,824,49,826,35,840,35,849,76,888],[318,635,307,668,324,710,338,712,343,707,329,682,326,640,318,635],[238,660,224,679,224,701,232,710,232,738,224,746,207,785],[174,751,146,785,138,785,124,799],[324,721,324,726,310,735],[124,782,79,835,62,824],[260,779,243,815,188,899,185,910,171,926,165,926,162,951],[60,832,85,851,88,860,96,862,160,929],[32,854,32,860,126,960],[93,876,90,874,76,885],[82,893,85,896,99,879,104,882,90,899,93,907],[110,888,112,896,99,912,112,915,121,901,118,899,110,907],[179,926,190,929,254,918,296,904,368,890,379,882,410,882],[129,907,112,924,107,921,110,915],[138,910,115,932],[76,968,149,968,238,943,379,929],[32,943,32,949,43,957,112,946],[118,932,132,954,143,960]],"9":[[171,32,240,32],[60,54,65,54,68,68,54,90,74,96],[293,32,374,32],[615,132,588,129,521,110,501,112,490,129,499,179,540,324,540,343,549,357,549,410,543,424,546,446,524,485,518,512],[576,154,601,143,665,149,671,160,693,154,715,157],[538,154,526,154,512,176,521,188,518,196,551,312,551,340,560,354,554,379,560,407,554,418,557,449,540,474,526,521,543,529,543,540,515,546],[79,257,79,290,90,288,99,271,96,260,104,254,107,262,99,268],[726,190,749,188,785,165,815,157],[724,201,749,199,776,188,799,171,821,165,854,174,888,174],[568,218,574,224,568,240,557,249,546,271],[238,326,246,321,293,315,290,307,282,307,274,296,285,276,326,276,332,293,324,312,329,315],[954,165,932,171,904,188,901,199,962,171],[590,254,568,296,562,321],[88,354,62,360,60,351,74,351,74,343,88,343,93,349,115,346,135,365,154,399,171,410,188,401,193,385,210,365,207,351],[240,335,276,326,326,324],[329,312,382,329,382,346,404,354,424,374,435,374,449,360,474,354,499,362,515,379,526,407,529,440,512,488,493,510],[226,354,226,338,251,343,326,335,357,338],[65,365,82,371,93,385,107,454,104,479,110,488],[99,371,104,371,118,399,135,454,138,482,118,488,118,512,32,518],[238,346,240,357,271,357,271,351,238,346],[268,365,232,362,210,379,190,432,190,479,238,479,249,474,254,412,262,382,274,371,268,365],[104,390,124,479],[582,321,599,326,601,335,568,371,565,385,576,385,585,374],[171,410,179,551],[449,501,451,451,440,412,440,390,457,376,471,376,499,401,501,449,488,479,457,504],[390,388,407,426,412,457,404,460,399,451,382,454],[968,368,846,396,696,440,621,485,601,507,585,554,565,562],[593,393,638,407,640,418,579,457],[190,485,190,496,224,504,235,501,235,488],[518,438,507,476,482,504,476,501],[860,401,968,379],[562,440,574,438,574,449,554,468,546,488],[779,424,860,415,932,415,943,410],[846,410,968,401],[240,515,218,529,215,554,224,629,238,665],[701,451,626,493,621,507,632,538,629,546,610,546],[32,560,79,562,93,554,132,551],[293,507,432,507,507,521,512,535,499,551,451,557,451,524,446,518,293,515],[760,432,851,435,968,457],[746,438,762,443,838,443,843,449,857,446,862,451],[32,571,62,574,149,565,210,565],[229,535,240,546,285,554,410,554],[32,582,140,588],[235,549,238,610,257,615,290,615,307,610,307,560],[32,590,101,596,154,593],[860,454,910,454,943,462,951,471,968,471],[32,601,210,601],[710,490,718,488,724,499,735,501,743,524,754,524,790,551,838,571],[685,493,690,501,738,518],[307,562,393,565,443,560],[610,515,599,535,599,551,615,568,624,568,638,554,657,546,688,543],[32,612,76,612,90,618,149,618,182,612],[635,515,668,529,699,535],[460,568,457,615,515,635,524,574,538,549],[32,635,60,646,110,651],[551,565,562,571,585,568,615,579,635,610,635,640],[821,521,826,554,838,557,840,565,865,585,910,604],[524,679,540,615,538,576,532,579,529,624,512,701,529,701,557,688,568,688,599,668],[646,601,660,574,688,554,721,554,746,562,801,568,849,588],[829,526,843,551,868,574],[32,665,115,671,121,665,160,671,235,665],[593,588,582,588,593,662,588,668,576,671,551,632,543,629],[301,671,243,668,238,679,193,685,138,701,115,712,101,726,99,751,121,774,121,779,182,807,218,815,232,829,260,840,340,854,415,857,424,862,435,857,449,860],[696,590,688,574,679,576,679,585,701,610,732,624],[590,593,601,649,610,654],[654,604,651,635,665,679,674,679,693,654,726,638,771,643],[901,574,899,571,918,604,929,610],[724,607,749,626,785,635,801,646,843,660,846,665,851,665,851,638,843,643,843,651],[932,585,946,604,968,662,968,701],[646,643,654,676,618,696],[932,599,960,671,960,740,951,760,932,779,926,796,912,801,910,812],[110,746,132,768,174,782,229,793,282,796],[607,685,604,693,501,749,479,749,471,760,543,760],[860,654,865,649,874,654,890,682,885,690,896,696,901,710,899,718,876,735,879,732],[282,749,296,765,296,788,276,788,274,782],[721,676,724,688,738,688,746,696,762,699,771,707,779,704,788,712,804,715,829,729,849,724,874,751],[346,796,471,796,488,790,540,788,585,771,640,740,651,743,649,751,607,768,601,776],[140,779,165,790,215,801,293,804,315,810,474,804,551,796,579,785],[629,707,651,718,662,718,674,707,738,704,757,710],[899,682,915,726,910,729,910,760,893,757,890,738],[554,818,640,782,665,754,674,754,799,799,874,832,968,860],[221,821,218,829,226,838,246,846,310,857],[565,796,607,788,638,774],[57,882,74,890,107,896,115,907,126,907,132,912,157,912,171,918,193,915,201,921,229,924],[235,876,240,879,249,874,265,879,271,888,299,893,299,899,357,882,493,890,504,901,524,907,560,893],[443,882,493,876,515,888,535,885],[338,899,357,896,374,901,421,896,432,904,460,901,468,910,488,907,493,899],[512,874,546,879,562,871,629,876,638,871,651,874,665,868,726,871],[635,888,679,893,696,885,790,882],[518,929,543,929,546,935,568,943,585,943,593,938],[424,965,438,960,443,951,474,957,482,949,493,954,529,951,532,957,543,957],[543,954,560,951,576,962,615,957,629,962,643,951,690,957,696,951,707,951,712,968]],"10":[[149,124,599,124,604,32],[146,129,849,132,849,124,607,124],[896,151,96,149,96,157,293,160,896,157],[49,174,65,174,65,165,924,165],[65,174,924,171],[57,224,54,221,54,235,46,232,46,190,51,185,951,185,951,218,943,218,938,207,924,210,918,218,899,218,890,207,882,207,868,218,851,218,846,210,832,207,821,218,801,218,793,207,779,207,768,218,754,218,743,207,732,207,718,218,704,218,693,207,682,207,671,218,660,218,649,207,635,207,624,218,615,218,599,207],[57,199,893,199],[49,210,57,210,76,235,107,257,107,271],[74,221,90,207,101,207,110,215,146,207,154,215,171,215,179,207,193,207,201,215,215,215,226,207],[79,226,93,215,115,226,135,221,138,215,165,226,190,215,196,224,212,226,226,215,235,215,246,226,262,226,274,215,282,215,293,226,310,226,326,215,338,226,351,226,365,215,374,215,379,224,396,226,410,215,418,215,429,226,443,226,454,215,462,215,474,226,490,226,507,215,518,226,535,226,546,215,554,215,565,226,579,226,599,215,612,226,626,226,646,215,657,226,674,226,690,215,701,226,724,226,740,215,751,226,771,226,790,215,799,226,824,226,835,215],[96,226,118,240,871,238,876,232,871,226],[149,262,149,360,154,362,154,374,135,376,140,257,168,260],[174,290,212,290,215,285,279,262,279,257,293,254,324,257,324,262,360,271,371,279],[112,271,112,668],[549,257,549,271,457,271,457,465],[451,262,449,496,460,507,474,507,488,496,488,482,479,471,465,468,449,474],[585,290,596,276,621,274,649,257,696,254,732,271,746,288,754,288,757,299],[104,346,104,662],[940,215,896,251,896,332],[368,385,365,412,335,418,326,385,310,382,299,374,301,351,329,343,332,357,340,360,340,346,354,335,354,329,365,326,374,332,371,354,396,354,401,368,410,371,410,388,415,388],[754,312,765,315,788,307,818,307,854,315,854,254,862,251,865,326,860,326,854,315],[157,418,185,418,185,396,168,388,157,393,157,418,151,424,154,440],[715,301,718,310,710,318,707,332,715,332,729,312,743,310],[568,326,574,335,574,396,582,415,593,421,593,435],[296,412,307,404,307,390,282,376,274,382,276,407,296,412,304,443,332,440,332,424],[226,399,235,393,254,393,260,407,257,415,249,421,226,418,226,399],[851,343,860,338,868,340,854,440,815,440,818,390,779,390,779,440,682,440,679,396,649,396,646,440,588,440,582,451,862,451,865,465,854,512,854,560],[421,374,426,388,424,443,410,443,407,418,385,415],[754,354,754,343,743,340,729,360,738,371,762,371,771,379,788,379],[721,349,712,354,710,368,679,396],[743,357,779,357,785,346,793,346,799,354,826,362],[224,565,221,549,210,543,201,560,199,588,168,588,165,612,138,612,140,454,424,454,424,515],[896,379,893,649,865,651,862,626,588,629,585,624],[740,382,738,393,726,390,707,399,704,410,699,410,704,418,701,432],[574,415,574,540,543,532,524,535],[521,462,515,471,493,471,485,462,485,446,499,438,512,438,524,454,543,457,554,474,549,490,535,496,526,493,524,499],[374,482,362,488,357,507,326,524,326,532,340,535,351,526,351,521],[226,549,232,549,238,562,243,562,238,532,246,532,271,565],[196,612,274,610,288,604,368,607,368,576,401,576,410,571,407,562,385,560,379,554,382,546,401,546],[496,535,499,512,512,504,532,507,526,518,529,535],[404,540,404,532,374,535,368,543,340,546,340,557,349,562,376,562],[474,518,474,524,462,526,462,535,476,540,474,551,435,535],[832,460,832,490,824,501,821,529,810,529,804,524,801,504,785,504,779,510],[690,501,693,496,685,493,668,504,643,510,632,529,635,535,674,535,679,554,662,560,657,551,643,551,643,576,621,593,593,593,593,612,618,612,621,593],[874,451,874,607,868,621],[699,510,738,524,743,535,757,532,749,524,740,526],[701,518,688,518,682,532,690,540,690,560,704,565],[521,574,521,565,507,568,510,579,532,585,540,576,557,576,565,585],[210,682,199,674,174,674,162,685,138,679,138,632,424,629,426,693,401,699],[843,512,840,565,854,568,865,599,862,612,843,612],[449,590,462,599,438,607,435,635,440,638,443,629],[501,590,493,604,471,610,471,601,488,588,501,590],[568,590,554,596,560,618,549,629,540,624,518,629,515,651],[96,668,60,676,60,690,71,699,71,704,60,710],[451,610,451,621,490,621,485,646,485,693],[568,593,576,599,574,688],[207,671,235,676,235,665,249,668,257,676,251,699,238,701,235,688,210,682,185,699,176,693,174,710],[624,612,768,612,771,593,788,593,790,607],[349,657,332,654,315,662,307,682,326,685,340,679,340,671,349,668],[457,632,457,701,482,715,493,738,501,738,507,729,512,749,521,749,529,738,538,738,546,749,554,743,551,732,540,729,538,712,546,712,546,721,557,724,562,738,574,738,576,729,585,726,588,746,582,751,585,768,579,774,579,785],[79,701,85,699,90,704,96,721,126,724,135,740],[390,660,399,654,404,657,399,676,382,682,374,679,354,696],[507,665,507,632,499,632,499,679,507,682],[774,612,804,610,807,593,824,593,824,612,835,612,838,593,854,590],[49,743,57,726,79,721,79,732,57,740,51,749],[271,707,276,701,293,704,299,693,276,690,265,699,276,715],[171,740,146,740,140,729,174,715,179,735,193,732,199,721,251,712,285,726,290,735,276,757,262,751,257,738],[207,729,199,746,182,749,171,757,162,779,179,776,179,765,199,762,196,785,204,790,204,824,240,826,262,818,262,801,271,788,351,782,354,751,365,743,371,718,385,710],[840,635,840,660,829,676,768,668,762,662,729,668,710,682,701,707,712,724,721,724,729,712,793,712,804,690,821,676],[476,704,521,688,562,690,582,699,596,715,601,757,610,762,632,762,638,746,632,740,618,740],[324,771,338,762,338,757,329,751,326,740,307,740,301,757,315,762,310,776,312,782],[43,785,62,790,62,796,54,799,60,807,99,807,154,796],[882,682,893,679,907,685,918,699,951,718,954,732,946,743,926,749,910,740,907,726],[151,807,143,821,143,838,207,838,215,868,212,874],[551,768,557,774,557,785,543,785,538,771,507,760,510,774,521,774,526,782,538,779],[371,799,379,812,432,818,465,812,460,860,451,874,399,874,388,840,388,812],[490,785,499,788,496,840,485,840,479,835,479,807,488,799,490,785],[307,815,304,829,315,840,318,868,324,874,346,871],[579,793,621,788,643,790,662,771],[146,846,138,849,138,862,210,854],[132,865,118,874,71,876,68,885,107,888,140,876],[140,888,165,879,232,882,276,868,310,874,318,868],[885,751,874,779,854,779,846,771,846,765,860,768],[629,818,626,832,635,843,638,874,601,868,546,882,496,876,488,885,468,882],[507,812,507,843,515,868,554,871,568,860],[749,785,674,790,674,815],[732,788,732,799,743,815,738,829,743,832,754,876],[818,779,832,782,838,793,846,790,876,804,938,804,946,799,954,779],[354,876,379,871,407,888,457,885],[743,818,771,826,807,826,799,838,793,868,788,874,776,874,776,882,788,879],[857,807,857,846,862,862,871,874,890,876],[788,882,807,876,818,882,846,879,885,888,924,888,943,882,968,885]],"11":[[185,282,543,226,574,226,838,268,885,279,890,285,888,293,865,299,860,376,879,388,874,393,860,393,851,401],[201,429,112,404,101,354,101,324,110,296,215,318,446,382,693,326],[118,304,112,332,118,393],[429,390,140,315,129,315,126,324,132,390,457,496],[524,379,854,299],[321,338,454,374],[696,321,718,321,785,304,790,299,857,288],[118,676,140,690,538,838,562,835,601,812,612,799,693,757,696,751,807,696,840,674,893,651,899,635,885,626,874,626,812,662,762,685,760,690,588,776,585,782,560,790,546,801,529,801,121,657,118,588,129,585,526,712,549,712,560,701,599,682,607,682,757,607,896,546,893,538,876,532,876,524,893,518,893,510,882,504,888,426,904,424,907,412,899,407,854,401],[165,457,329,482,401,499,424,512,465,524,462,501,468,493,471,424,460,399],[149,454,218,429,412,493,454,512,462,510],[432,396,454,401],[207,443,307,474],[112,562,135,551,129,526,129,471,135,460,401,507],[665,401,701,396,785,399,824,393,862,379],[146,468,143,526,151,551,149,560],[160,485,157,474,174,474,412,515],[468,521,501,524,538,538,588,546,876,432],[157,488,157,524,165,554],[168,488,388,524,471,543],[574,518,665,493,807,440,824,429,851,424],[521,524,568,535,590,535,768,465],[135,551,143,571,168,579,193,579,354,610,551,654,582,665,626,657,693,626],[115,774,104,762,99,715,101,682,112,676,112,671,101,665,93,638,96,574,104,568,532,704,543,704,546,699],[157,565,335,596,593,657],[107,579,110,660],[526,524,532,518,582,529],[412,543,451,551,496,571,535,576],[254,574,343,588,590,643],[193,588,543,699,607,671],[704,557,721,554,757,535,782,532,785,524,838,515,865,504,874,507],[871,538,699,624],[596,557,590,579,593,660],[118,671,121,668,529,824,543,824,546,818,557,818,601,799,643,771,854,657],[124,690,124,743],[876,565,868,599,871,621],[393,679,488,707],[885,638,865,651],[540,724,546,726,538,765,543,793],[868,671,874,726],[640,765,596,790,551,804],[538,846,543,860,543,899]],"12":[[610,112,612,107,632,107,635,112,643,112,646,121],[588,140,588,112,604,112,601,146,607,146,604,251,599,262,601,304,593,310,588,190,590,149,601,143],[635,112,635,146,629,149,629,307,646,318,657,318,657,312],[646,126,651,129,651,149],[579,154,576,218,582,251,582,307,571,326,549,346,532,382,526,826,538,862,529,871,529,968],[640,146,646,149,649,238,643,299],[654,235,657,307],[476,335,474,326,482,324,504,396,512,449,512,507,499,549,460,593,432,610,357,610,326,588,290,549,276,512,276,446,290,379,310,321,318,326,329,321,349,321,357,340,340,460],[318,326,288,451,288,512,299,540,312,551,343,532,340,476,349,471,457,471,468,479,465,485],[468,326,454,324,451,335,476,335,482,343,504,451,501,468],[460,343,443,343,457,432],[468,340,482,385,493,462],[657,318,693,354,707,388,710,410,710,835,701,862,710,882,710,968],[657,335,635,368,640,393,643,590,640,832,646,849,682,854,696,846,704,818,701,404,688,362,665,338,657,335],[560,476,557,449,543,438,543,390,554,362,562,354,574,354,582,368,574,390,579,849,574,857,557,857,549,849,549,838,571,835],[312,476,332,471],[379,549,368,546,360,535,354,482,451,482,457,501,451,526,443,540,429,549],[499,474,493,474,493,510,485,532,465,551,462,562,426,590],[468,485,465,524,451,551],[562,479,560,565,546,604,549,838],[493,532,479,557],[362,615,376,632,410,635,424,621,426,610],[371,624,376,618,412,618],[379,646,385,707,376,788,379,804,371,818,329,854,290,851,296,843,318,843,343,829],[396,640,396,729,401,743,393,790],[588,801,590,682,601,679,601,832,596,840,588,840],[32,796,376,793],[382,785,388,788,388,812,379,824],[399,788,407,793,399,804],[415,793,521,793],[368,810,351,824],[401,804,412,824,421,826],[365,832,438,829,468,849,496,849],[388,838,385,876,407,876,404,862],[290,857,288,865,293,871,360,876],[290,860,346,868,368,865,371,857],[426,838,435,843,426,846,418,860,421,876,412,876],[399,843,401,854,415,851,421,857],[468,838,493,843,493,849],[607,824,610,849,604,865],[543,865,554,871,615,871,612,843],[376,882,376,910],[385,885,390,968],[421,882,424,893,410,907,410,968],[635,846,624,849,624,865,651,860],[665,840,688,840],[404,885,401,893,415,899],[576,860,607,860],[546,879,543,968],[401,907,396,929,396,968],[551,882,576,888,576,968],[635,871,646,876,693,871,699,876,704,968],[649,876,643,885,643,968]],"13":[[821,771,282,796,224,788,218,679,221,154,207,154,201,674,204,854,262,874,318,874,626,854,835,849,832,835,788,832],[226,154,496,162,496,260,254,257,257,271,732,279,746,274],[504,165,507,260],[746,204,743,182,754,171,765,174,765,265,746,265],[538,274,535,285,515,288,496,299,499,376,493,385,254,385,254,396,501,401],[507,257,532,257,538,262,554,260,557,254],[607,260,649,260,662,265,665,257],[743,246,740,265,724,262],[665,262,704,265,707,260],[771,265,807,268,807,279,762,282,765,385,740,388,740,335],[690,285,690,304,649,307,649,321,638,321],[582,301,649,307],[582,310,582,321,574,321,574,382,565,382,565,368,546,368],[507,318,510,343,549,343,549,318,521,318],[599,310,599,362],[743,293,743,321],[621,321,632,321,632,351,621,351],[649,321,718,321],[510,346,507,385],[615,332,615,360,607,360,607,351,615,351],[735,321,724,321,724,385,715,385,715,365],[690,349,690,376,699,376,699,354],[743,346,751,346,754,365,740,368],[632,382,632,388,624,388,624,368,632,368,632,382,657,382,657,374],[638,368,682,368,682,382,701,382],[501,399,735,399],[529,415,532,424,512,424,512,507,501,507,501,415,526,404,657,407,657,424,649,424],[565,412,565,424,549,424,549,440,532,440,532,454,521,457],[612,424,649,424,649,412],[774,385,807,388,810,393,804,407,771,415],[662,407,715,404],[557,424,557,488,565,488,565,429],[590,482,590,449,599,449,599,424,607,424,604,488],[743,410,740,399,807,399],[762,401,762,504,740,504,740,496,754,490,754,474,746,471],[640,429,640,440,682,440,682,424,657,424],[682,424,699,424,699,471,718,471],[529,457,532,488,549,488,549,451],[229,535,262,526,268,510,493,504],[732,432,724,432,724,471,732,471],[271,521,504,524,549,518],[649,462,649,471,632,471,632,479,624,482],[754,454,754,462,740,465,740,490],[532,490,532,507,549,507,549,499,532,499],[582,488,582,496,554,499],[599,499,599,507,590,507,590,496,615,499],[732,524,729,515,557,518,549,526,499,538,496,649,590,649],[549,535,549,601,521,601],[607,524,607,568,596,568],[599,524,599,579],[657,518,657,535,712,535,715,524],[510,543,510,638],[749,518,765,521,762,638,724,638,724,588],[746,524,738,535,749,535,751,540,740,540],[657,540,657,551,649,551,649,593],[657,551,696,551,699,543],[582,568,582,585,565,585,565,596],[735,543,724,543,724,582,735,582],[649,568,632,568,632,599,640,599,643,576],[624,571,624,615,649,615],[582,590,582,632,565,632,565,607],[590,590,590,640,571,640],[671,576,682,574,682,582,690,582,690,574,718,574],[754,576,749,565,740,568,740,585],[496,649,268,654,265,662,271,668,507,662,546,657,549,665,499,674,499,774,743,762,810,765],[549,607,549,635,524,632,524,624],[740,582,754,582,754,590,740,590,740,599,749,596],[718,599,707,599,707,590,715,590,712,615,707,615,707,604],[740,599,740,629,749,632],[621,640,640,640,640,624,657,626],[596,649,740,646],[649,657,560,657,554,662,557,668,699,665,740,660],[671,638,718,638],[582,657,579,712],[657,657,715,654,715,662],[512,679,512,762],[751,646,796,640,824,643,821,651,762,657,765,754],[565,674,565,757],[540,688,540,754,524,754,524,762],[757,657,740,654,740,676,754,676,751,662],[715,668,715,693,699,693,699,740,682,740,682,715],[549,699,549,762],[754,676,751,707,740,707,740,682],[557,710,557,738,540,738],[724,682,724,757],[229,779,490,768],[251,785,493,776],[710,701,707,751],[665,715,665,726,649,726,649,746],[285,807,829,782,840,796,840,826,832,835],[751,707,754,724,729,724],[754,724,754,729,740,732,740,746,749,746]],"14":[[801,260,693,271,693,221,688,221,685,271,646,279,629,279,490,240,371,254,365,260,351,257,346,262,346,293,246,307,171,279,132,282,132,399,126,404,79,412,88,721,99,735,110,738,218,812,243,821,899,682,907,676,915,382,907,379,843,390],[151,290,257,329,612,285],[368,265,424,282],[699,224,824,254,826,260,812,268,765,274,749,271,721,279,643,288,643,335,740,326,790,343,824,338],[351,293,424,288],[835,257,829,368],[254,454,254,421,262,412,635,362],[685,290,685,324],[835,265,840,265,838,374],[193,462,226,479,810,396,818,382,829,379,838,388],[196,451,226,465,249,460,293,460,807,382],[262,760,257,496,268,490,829,407,835,410,832,579,840,579,838,568],[640,343,643,399],[649,360,762,346],[846,357,899,371],[229,479,235,810],[865,426,862,415,871,401,888,399,896,404,899,485],[32,554,74,549],[865,649,257,768,249,776,249,790,257,796,388,765,888,665],[832,579,832,646],[854,660,896,657]],"15":[[268,154,779,154,782,126,779,121,262,118,265,612],[274,162,274,265,279,268],[512,160,512,612,288,624],[288,160,288,512],[312,157,421,160,426,162,426,174],[296,160,296,385],[312,165,315,615],[304,179,304,268],[465,160,465,388,474,390,474,512],[474,160,474,390],[488,160,488,512],[521,160,521,268,532,268,535,260,532,168,543,160],[526,160,526,390],[546,176,549,604],[651,171,651,162,688,162],[688,160,688,501,696,501,696,160],[557,185,554,504],[740,162,740,376],[749,165,749,265,740,265],[776,162,776,610],[768,165,765,610],[279,276,274,276,274,385,282,388],[304,279,304,382],[532,268,532,276,521,276,521,388,529,388],[532,276,535,507,521,507,521,393],[749,271,746,501],[296,390,296,518,288,518,290,615],[274,404,274,504],[304,401,307,501],[479,388,479,399,465,399,465,510,474,510],[526,399,526,507],[740,396,738,607,657,604,557,610],[276,515,274,618],[321,515,432,510,429,590],[310,515,304,521,307,551],[296,518,299,615],[321,524,432,521],[432,518,465,518,468,524,465,607],[535,504,535,604],[557,504,651,501],[465,518,488,518,488,607],[521,512,518,612],[521,515,526,515,526,604],[474,524,474,607],[654,512,557,515,557,604],[307,568,307,612],[685,596,688,510,696,510,696,596],[743,507,749,510,746,607],[235,682,243,676,268,676,307,693,774,668,779,660,779,626,774,618,710,618,304,638,265,624,262,676],[526,612,549,610],[288,696,307,704,743,682,749,676],[282,690,282,849,288,857,290,885,318,904,335,907,735,874,740,868,738,838,329,868,315,865,290,849],[321,715,326,740],[746,688,749,721,743,765],[146,907,304,907],[749,871,857,857]],"16":[[49,355,68,353,76,334,93,324,541,314,545,386,436,403],[107,347,97,357,74,364,78,422,74,426,66,422,45,424,32,434,30,445],[95,336,120,336,132,349,149,470],[107,349,114,357,122,418,128,534],[234,332,324,328],[222,332,236,347,334,339],[739,268,682,266,676,299],[334,326,355,507],[343,326,357,378,359,430,366,451,364,491,368,495],[343,328,434,326],[443,324,449,395],[449,326,464,393],[682,307,684,293,691,293,691,307,709,316,709,330,716,334,726,332,732,324,747,326],[680,324,674,311,645,314,649,366],[734,307,747,314,874,314,882,326,889,378,745,372,739,376,739,397],[678,324,676,336,684,353,716,357],[745,330,747,345,741,355,716,355],[970,307,953,307,943,328,945,372],[551,384,611,374,686,374,691,389,739,389],[428,409,868,422,970,397],[426,414,449,422,653,426,668,430,682,447,701,530],[628,395,682,389],[434,514,428,434,436,428,478,434,595,436,601,441,616,436,661,439,676,455,699,561,701,630],[630,395,634,401,743,403,751,399],[889,378,970,382],[78,534,84,555,109,570,114,595,132,605,145,605],[589,472,570,486,486,480,476,468,470,476,476,486,493,493,572,497,586,489,593,476],[755,464,753,434,711,436,709,626],[132,559,145,549,176,543,336,536,418,557,422,597,407,605],[893,430,895,482,889,495,820,493,759,499,759,539,770,545,795,536,970,526],[782,432,789,436,845,434],[864,432,870,436,930,422],[745,443,745,532,753,616,782,620,795,601,834,593,870,595],[970,409,945,418,947,499,951,507,970,509],[122,551,126,580,136,584,136,570,124,570],[368,536,382,528,432,520,436,572,447,614,443,651,447,668,453,668],[193,584,199,574,224,568,366,555],[199,584,264,574,389,564,414,566],[126,711,132,701,145,618,155,616,159,618,159,634,139,743,145,764],[772,528,768,530,793,524,924,516],[197,680,203,655,201,630,203,624,211,624,211,674,205,680,203,707,205,766],[336,739,332,609,343,611,345,739],[420,605,424,697,432,732],[970,561,895,557,893,568,905,580,903,586,872,601,876,609,970,611],[211,682,214,761],[970,566,959,580,947,586,903,597],[430,649,434,709,441,728],[64,797,161,849,197,851,207,847,214,826,391,803,403,811,439,818,445,814,439,739,451,730,480,730],[784,618,799,636,855,643,851,689,841,726],[718,632,745,634,753,645,720,641,703,643,703,649],[739,655,734,649,701,651,695,703],[451,691,482,705,561,716,682,714,720,703,753,870,699,874],[709,693,761,655,782,649,793,653,791,664,766,672,759,682,766,776],[747,651,705,682,701,703],[268,764,220,768,209,776,222,780,334,766,334,749],[224,761,334,747],[61,784,111,776,118,780,116,791,78,795],[197,766,199,782,128,789,139,772,197,766],[903,651,891,647,868,647,830,832,843,839,841,845],[476,722,482,716,486,718,468,791,436,970],[341,761,353,776,416,805,434,807,422,736,347,745,347,766],[970,684,961,678,959,653,951,653,951,674,964,724,959,732,907,728,857,732],[480,872,555,861,559,739,555,726,505,724,499,728,459,949,451,970],[780,672,778,743,768,801,778,809,816,814],[928,651,909,651,907,664,924,664,928,651],[749,720,743,684,734,691,743,724],[843,674,841,697,793,701],[553,868,555,874,570,870,568,845,578,730,643,726,649,734,639,822,607,830,586,855],[664,811,709,807,709,720,676,722,666,730,659,807,647,843,643,878,647,895,641,905,634,970],[859,697,916,707,949,724,947,686,930,686],[859,693,930,686],[218,843,399,816],[30,868,151,851],[155,836,197,830,199,845],[778,728,839,730,820,818,818,853],[749,739,761,843,761,870,757,870],[768,811,770,864,782,899,782,916,768,922,730,922,657,970],[639,822,632,864,599,855],[445,884,403,899,253,970],[476,895,630,899,628,886,597,878,589,870,589,859],[803,826,776,826,780,866,822,859,824,866,782,876,782,884],[834,822,845,822,857,832,970,841],[439,914,309,970],[659,870,680,872,691,880,766,878,761,870],[828,864,853,847,861,849,855,866,836,874],[647,893,653,889,686,893,766,891,770,911,649,901],[859,866,970,876],[628,907,622,970],[780,893,828,882,847,889,970,899],[851,870,872,876,970,884],[893,884,970,893],[943,905,901,907,803,970]],"17":[[451,30,453,293,441,334,430,418],[805,30,805,453,761,455,759,447,772,441,766,405,755,395,718,389,718,289,703,280,666,280,670,253,661,220,524,220,514,241,516,278,461,286],[476,30,480,74,478,257,482,270],[493,30,495,272],[841,30,839,466,761,470,753,603,741,618,747,641,734,649,686,659,680,666,674,666,672,659,691,651,691,645,653,651],[466,72,464,84,468,86,472,76,466,72],[757,30,757,391],[770,30,768,399],[795,30,797,443,789,445,789,439],[464,89,466,136],[780,57,786,59,786,68,778,66,780,57],[470,134,466,136,464,199],[786,122,786,130,780,132,780,122,786,122],[468,203,464,209,466,264],[791,182,780,182,778,191,786,193,791,182],[526,236,528,245,570,253,626,249,636,259,595,268,522,268],[459,318,457,322,466,330,457,357,455,426,451,430,380,401,303,384,272,389,255,399],[780,245,778,255,782,257,786,247,780,245],[945,234,970,232],[457,322,453,322,439,418],[943,239,947,243,970,243],[311,393,303,405,307,422],[257,418,255,409,261,405,303,409],[336,401,345,411,411,426],[299,418,297,422,261,422,264,430,278,439,297,441],[311,422,330,428,384,430,389,443,397,449,430,449,422,511],[303,430,305,451,324,445,324,430],[680,378,689,382,707,380],[347,439,336,441,328,461],[643,391,670,386,707,393],[322,457,336,464,349,447,370,447],[297,455,289,482,282,564,286,586,301,591],[628,407,630,411,682,414,689,405,686,401,630,399,628,407],[447,430,461,461],[314,457,305,530,305,593,320,620],[370,449,395,453],[636,411,636,428,628,428,628,416],[670,441,686,443,701,418,741,420,745,424],[434,464,447,478,459,509],[434,472,432,511],[634,595,643,445,661,441,664,476,653,599],[720,428,747,428],[701,436,722,439,732,449,730,455,720,453],[674,461,680,453,697,447,711,449],[314,524,345,516,474,518],[716,449,711,480],[722,459,722,466,743,466,751,472,747,576,741,593],[705,466,699,526],[459,507,484,511],[314,532,453,545],[314,536,314,595],[741,474,730,491,726,549,739,553,734,614],[711,493,711,520,703,539,668,532,670,528],[472,536,603,534],[609,530,605,543,570,559],[307,599,295,607,295,624,324,636,326,653,480,651,491,657,489,686,493,691,509,691,553,676,551,666],[324,620,616,624],[726,555,724,609],[645,603,634,632,626,632,622,624,626,607,645,603],[491,657,609,659,614,655,611,628],[30,736,461,736,480,724,491,732,530,730,524,711],[653,628,664,620,730,614],[30,747,95,747],[530,691,566,680,605,678,611,674,607,668],[618,691,614,695,555,695,555,718,580,726,580,734,572,743,511,747,503,741,484,741,472,747,476,866,470,874,470,891,445,903,395,951],[580,664,582,668,609,666],[559,670,582,668],[672,661,639,661,624,670,624,701,618,724,607,722,605,707,609,703],[493,691,468,701,447,728],[486,701,501,701,503,716,511,716,509,695],[518,701,545,701,545,697],[30,797,466,793],[580,734,970,732],[605,743,597,793,582,797,578,899,572,905,547,907,549,916,597,909,657,941,686,939,732,922],[614,739,605,793,966,784,968,791],[449,891,407,895,345,911,322,928,322,936,330,945,378,957,476,964,499,953,503,964,511,964],[970,789,947,830],[474,870,484,878,482,901,514,903],[572,872,561,878,505,878,507,899],[891,841,886,822,901,820,905,832,897,834,899,845,970,853],[524,886,532,893,547,889],[439,920,468,901,472,909],[428,934,461,916,518,922,516,914,489,909,486,914],[586,886,597,886,597,893,616,897,647,920,678,930],[905,832,970,841],[603,884,643,884,711,899,753,924,755,934,732,951,695,964,647,970],[889,839,880,841,882,851,899,855,903,851],[561,916,557,953],[549,920,551,961,686,947],[572,970,689,955,720,943,732,928],[368,964,405,970],[505,951,514,951,520,964,549,959]],"18":[[643,30,645,268,622,274,589,272,572,278,518,280,514,286],[601,30,601,266],[836,30,834,257],[172,155,172,147,345,143,374,157,416,199],[159,151,143,159,128,197],[868,30,866,257],[934,30,934,157],[184,211,409,209,372,168,351,159],[74,218,72,214,103,199,166,201],[76,226,78,234,95,236,103,216],[161,203,159,218,170,234,170,255,191,259,191,249,178,247],[141,209,151,214,141,216,141,209],[207,203,359,201],[180,209,178,220,182,230,193,234,193,245],[193,228,201,224,257,234,316,222,386,220],[70,247,64,261,61,293],[72,251,86,278,93,330,111,341],[199,230,274,253,280,266],[420,197,436,195,455,205,441,218],[414,205,430,211],[76,268,66,303,68,299],[384,216,386,220,434,220,451,230],[284,243,334,247,441,234],[970,128,922,182,922,268,932,299,920,334],[76,276,80,330,74,357],[382,226,411,228,418,224],[166,336,166,293,178,270,182,286,172,307,174,370,180,368],[282,272,207,264,203,278,214,291,289,295,291,278,301,280,303,289],[970,141,961,153,961,164,970,166],[651,276,886,266,895,261,897,205,916,203],[59,309,68,366],[191,293,199,295,197,303,191,301,191,293],[314,282,318,286,370,286,382,276,401,278],[180,299,184,368],[316,278,374,278],[449,266,468,266,461,284,409,284],[472,266,505,259,507,278,493,284,478,282,466,293,459,293,459,289],[376,289,399,289,409,276,457,274,464,278],[503,286,509,299,509,330,497,359,364,368,336,378,326,397],[322,301,409,299,453,293],[326,305,330,309,453,303,455,297],[72,368,105,368,111,345,153,355],[299,326,422,326,497,316],[247,339,299,343,309,351,307,357,239,351,236,339,230,336,226,345,230,359,249,361,257,368,316,368,357,361],[932,218,947,222,951,230,953,278,947,293,939,284,941,264],[264,332,311,336,328,351,349,353],[116,359,145,361],[376,349,457,347,474,341,482,326,501,322],[943,228,930,243,932,259,943,257],[70,376,68,420],[61,378,59,428],[189,370,184,397,197,403],[378,357,484,351,499,345,499,339],[78,393,80,449],[111,405,197,409,201,405,326,403],[357,372,368,399],[505,384,536,376,605,374,649,357,657,359],[970,280,961,297,970,320,966,326],[328,407,336,468,253,472,220,480,216,486,214,697,216,705,234,720,393,807,484,791,534,789,945,714],[716,343,909,334,924,345,949,424,970,428],[941,301,961,299],[366,399,376,491],[661,359,693,543],[655,364,684,541],[314,476,478,536,493,555,495,572],[364,545,391,549,447,539,474,545,486,559],[970,530,936,528,732,553,707,564,668,559,497,578,493,582,493,641,499,647,572,630,818,601],[720,568,818,593],[499,653,497,724,499,730,822,680,826,676,826,609],[836,591,872,576,932,568],[824,605,826,599,836,601,870,589,970,576],[245,730,239,766,97,786,91,797,97,809],[251,736,253,761,311,774,384,811,391,822,393,857],[30,949,366,893,943,776,953,780,953,851],[549,839,947,768,955,709,970,705],[486,797,472,805,416,814,407,851,397,853],[845,743,947,724],[961,736,961,757,970,761],[970,772,961,776,961,851,968,855,964,864,947,857,949,851,957,851],[964,884,964,939,968,941]],"19":[[93,30,93,401,89,407,70,405,51,416,41,436],[105,30,103,486],[122,30,122,418,130,426],[247,30,249,339,243,359,220,353,193,299],[261,30,261,330,270,345],[370,30,374,32,374,528,368,532,284,534,291,480,278,476],[389,30,391,539,289,543],[357,36,357,376,311,422,303,418,316,378,311,361,316,349,307,334],[443,30,445,564],[614,30,609,70,626,74,628,61,624,61],[647,55,770,30],[839,30,836,116],[849,34,843,157],[603,134,603,184,843,153],[839,159,603,195,603,349,636,395,628,407,603,418,603,524,649,528],[845,170,866,172,970,157],[839,168,839,351],[847,172,849,389],[718,226,718,230,695,224,695,218,716,218,722,203,747,207,755,222],[670,236,649,245,649,253,689,232,705,232],[751,230,778,243,801,243,809,257,824,255],[130,351,143,351,168,386,191,405,195,426,189,434],[703,274,693,282,682,280,686,266,716,274,745,264],[578,382,578,351,572,345,574,297,568,295,553,393],[757,289,757,295,766,295,776,286,766,282,734,297,730,307],[561,345,553,345,449,443],[693,309,699,309,703,326,716,336,722,351],[555,353,472,432,503,609,457,609],[280,472,351,399,357,401,357,524],[774,330,755,341,757,353,774,359,766,424,757,428,755,441,797,447,803,455,807,561,801,641,805,647,805,697],[186,443,201,459,211,459,224,472,230,472,230,480],[749,361,707,357,703,370,711,420,747,418],[30,484,78,478,97,482],[836,355,839,536,807,536],[30,495,105,491],[226,480,205,482,211,536,164,541],[464,443,495,607],[120,534,120,557,232,555],[30,551,64,655,61,926,68,932],[649,497,657,449,782,453],[126,539,170,549,280,547,282,539],[766,470,664,466,655,505,659,518],[284,549,432,545,434,566],[103,591,107,582,124,586,116,593,107,591],[93,599,76,607,66,603,61,607,70,643],[43,620,45,886,30,891],[136,634,141,624,357,607,422,607],[628,626,643,568,661,524,672,528,780,530,793,539,784,639,801,641],[428,584,455,582,464,578,464,572,426,574,422,580,424,601],[668,534,647,593],[143,634,693,726],[136,641,216,657],[670,553,741,555,743,561],[453,595,451,609,426,609,424,620,430,622],[78,659,101,786,101,809,82,857,82,872,120,893,122,970],[403,611,399,622,407,624,405,634,393,630,380,634,380,649,403,653,457,651,489,659,516,659],[659,564,780,568],[816,545,839,547,839,641,843,647,970,661],[451,616,451,624,470,624,480,645,522,643],[509,611,628,624],[632,626,639,626,649,597,730,597],[645,607,776,607],[74,705,84,766,84,826,72,857,72,932,116,970],[620,651,578,655,530,649,526,657,584,664,659,655,724,670],[182,734,253,724,345,726,347,730,334,745,316,749,297,776,214,791,159,814,141,839,103,864,99,876],[184,728,205,720,268,714,339,718],[530,668,676,672],[428,695,430,764,407,768],[189,743,241,734,316,743],[320,755,276,828,176,839,120,861,105,876],[501,709,443,699,445,770,449,774,453,770,470,772],[726,734,714,734,705,747,699,743,697,728,728,718,970,678],[970,691,793,720,793,766,839,776,843,782,841,797,732,786,720,793,724,809,718,820,709,820,697,805,686,807,682,820,684,876,793,884,797,914,807,924,803,951,789,949,786,924],[528,780,520,776,522,755,528,749,618,732,643,732,655,739,661,734],[401,770,326,774,297,824,301,828,368,832,411,851],[416,778,422,782,426,799,426,832,416,866,386,878,322,878,326,905,316,918,299,918,291,897,270,903,268,970],[522,766,582,772,649,770,655,759,655,741],[661,736,666,741,664,816],[670,736,676,739,680,801,674,811,674,884,693,895,716,901,728,899,778,920],[536,786,566,795,628,799,628,816,634,822,655,818],[128,895,161,905,207,889,236,884],[657,801,653,801,653,814,661,820,661,870,649,876],[45,907,51,939,70,943,101,970],[128,932,251,907,261,899],[130,922,216,903],[841,803,841,936],[651,886,634,916,603,909,536,920,532,926,539,930,539,953,520,957,514,951,514,934,524,926,522,911,534,903,632,880,645,880,651,886],[655,884,661,882,661,895,630,930,624,951,543,953],[676,886,672,897,674,970],[664,903,661,918,636,949,636,970],[728,899,782,897,786,903,784,920],[693,943,682,934,684,907,774,941]],"20":[[61,30,61,195,30,195],[53,32,55,195],[347,30,347,159],[61,195,334,195],[30,203,57,203],[64,201,61,695],[68,203,334,203],[55,207,53,641],[364,203,361,174,355,166,349,166,343,174,343,214,347,218,384,216,361,207],[368,168,389,172,391,195],[380,178,382,203],[391,193,407,193,424,184,430,191],[386,201,611,203],[628,164,639,166,639,207,661,209,661,218,620,216,624,211,628,164],[299,232,316,234,357,226],[357,228,401,224,414,230,422,228],[353,228,355,532,351,532],[347,239,347,534],[672,203,951,203,949,197],[416,247,418,241,424,264],[716,195,951,197],[584,243,586,236,607,228,670,228,701,222],[645,236,643,453],[668,232,709,257],[189,426,184,472],[207,432,203,443,207,534,191,539,184,532],[176,451,170,445,166,447,178,478,172,482,172,528,184,528,184,480,178,478],[86,536,164,530],[264,545,266,541,920,541,926,545,926,586,918,595,920,774,889,780,116,784,111,778,82,776,82,711,74,707],[93,543,166,541],[424,526,428,505,582,505,582,532,426,532,424,526],[86,589,255,582],[86,593,89,597,239,591,884,591,891,595],[126,599,364,603,880,601,889,595],[30,693,57,691],[30,709,70,705,78,697],[76,780,30,809],[101,789,103,816,97,822,30,822],[114,791,120,822,970,822],[118,799,878,799],[124,807,886,805],[928,699,970,697],[926,772,966,795],[884,780,891,803,968,799],[897,786,914,791,911,795]],"21":[[211,30,211,157,72,159,76,195,64,207,64,214,76,211,86,199],[297,30,261,53,261,68],[355,30,391,51,405,68],[420,30,420,393,578,395,580,30],[591,30,595,414],[51,126,51,122,205,122],[30,128,53,139,59,136,59,130],[30,141,43,191,45,224],[714,30,747,51],[753,30,753,130],[761,30,761,182],[791,30,791,214],[801,30,801,97,805,103,970,103],[411,105,414,403,576,407,584,403,582,399],[78,166,209,166],[211,161,211,795,207,801,153,795],[91,172,95,209],[159,414,147,203,136,201,128,214,118,349,118,470,141,472,145,441,159,436],[189,203,180,214,168,347,168,432],[193,214,191,274,201,368],[970,114,805,114,801,120,803,136,945,134,951,136,951,143,803,145,803,155,951,157,953,164,803,166,801,211],[136,236,134,434,124,439],[143,249,145,436],[839,172,832,197],[845,174,841,199,845,207,864,214,859,191,866,172],[874,172,868,197,882,226],[970,159,964,191,961,255],[914,172,916,211],[828,205,801,224,801,482,797,489,803,503,801,547],[830,201,843,218,861,226,843,355,841,449,855,445,857,399],[918,191,947,220,964,464],[897,201,924,222,914,247,911,357,914,428,926,449],[899,205,886,234],[899,220,911,226,916,220],[870,228,864,278,868,357],[878,232,884,243,889,274,891,376],[932,226,936,234,928,274,930,384,924,443],[195,364,199,478,172,478],[924,241,922,311],[164,436,168,486,172,491,193,486],[330,430,318,426,305,430,309,482,349,484,355,470],[653,386,659,436,649,443,649,457,632,445],[228,484,253,474,301,470],[359,472,430,472,464,464,489,464],[789,507,226,507,222,501,228,497,793,499,795,568],[661,424,699,424,701,430],[493,464,505,455,518,455,532,468,532,476,509,476,495,470,493,464],[643,441,639,436,616,436,614,472,622,480,741,482,741,441,666,441],[449,470,451,476,439,476,434,482,530,486,541,482,545,472,609,472],[282,530,286,518,299,522,345,520,349,524,343,530,328,532,282,530],[672,464,676,476,730,474,726,466,707,470,691,464,691,459,672,464],[747,472,797,489],[472,530,474,520,534,524,530,532,472,530],[918,455,955,451],[918,453,911,466,914,482,959,478,964,468,928,468,924,478],[603,514,603,566,786,566,786,507],[926,457,928,461,964,459],[672,532,668,528,672,516,728,518,730,522],[282,599,289,584,297,589,349,589,345,597,286,603,282,599],[732,520,724,532,714,532],[684,526,716,526],[589,605,426,605,426,570,586,570,589,616,426,616,426,764],[818,530,893,559,901,557,886,543,826,522,816,524,807,541],[655,574,786,572,791,601,780,634,597,634,597,641,780,643,776,691,780,720,799,749,811,757,816,770],[589,616,589,701,503,703,482,709,480,755,491,770,589,761,805,764],[872,557,851,616,832,701,830,734],[676,586,724,589,730,584],[278,680,286,659,336,664,343,659],[289,676,311,678,349,668,343,661],[680,607,689,595,714,595,722,603],[895,568,868,716,861,814,857,826,845,834,843,845,859,970],[691,655,680,655,670,664,670,680],[674,661,682,666,728,664,730,668,722,682,714,680,714,672],[334,768,324,766,293,776,280,770,286,753,295,757,343,757,339,770],[593,703,753,707,764,711,764,739],[30,799,151,799],[430,761,451,772,464,768],[226,805,220,807,222,814,484,814],[226,805,484,805],[472,774,453,778,482,795,484,816,495,828,839,828,847,832],[30,849,484,847,482,914,489,970],[128,849,70,928],[234,857,226,874,218,878,166,878,159,874,93,970],[482,843,486,834,501,839,624,841,826,839],[228,878,476,878],[749,941,741,932,514,932,507,928,507,855,514,851,774,851,786,922,793,924,797,918,793,853,826,851,847,970],[870,791,970,791],[516,878,774,878],[476,911,449,909,443,914,434,970],[851,851,970,849],[516,909,722,907,778,916],[853,878,901,880,970,966]],"22":[[718,41,705,41,676,124,328,124,322,120,295,41,284,39,282,43,314,124,330,149,670,149,678,145,718,41],[305,39,393,39,407,107,330,109,305,39],[405,41,493,39,495,107,418,109,405,41],[136,101,147,95,153,99,153,107,147,111,130,107,132,116,143,116,143,111],[505,39,593,39,582,107,507,109,505,39],[601,41,695,39,672,107,593,109,601,41],[216,184,220,197,216,205,205,205,207,186,216,184],[349,172,339,172,336,178,357,232,368,243,634,243,643,239,666,180,664,172,653,172],[353,174,649,172,634,214,576,214,580,172],[355,178,368,214,428,214,422,172],[345,176,368,226,634,226,643,218,655,178],[872,89,880,89,882,101,872,99,872,89],[497,174,497,214,434,211],[505,172,505,214,566,214,572,180],[243,228,251,236,243,247,236,247,234,239,243,234,243,228],[797,180,786,203,791,214,797,214,797,203],[380,255,372,255,370,261,393,307,614,307,634,259,624,255],[439,257,386,255,384,259,393,282,499,282,499,261],[439,255,505,257],[276,284,276,299,284,297,280,286],[505,255,620,257],[566,261,564,282,609,282,618,261],[503,282,557,280],[753,251,761,253,757,264,749,264,753,251],[609,318,599,349,574,355,409,353,395,318,609,318],[409,322,409,328,422,334,499,332,499,324],[507,324,509,334,545,332,547,324],[553,332,584,334,593,332,597,322],[39,461,80,470,109,482],[155,539,157,447,164,445,164,622],[36,466,59,518,59,551,47,553,41,528],[661,380,659,374,670,364,672,374,661,380],[172,461,191,468,195,474,195,614,174,616],[174,464,172,611],[270,605,266,622,224,626,222,474,216,474,211,620,203,622,201,678],[103,505,111,509,111,520,101,530,101,547,93,549,84,541,78,564,72,564,59,551],[261,501,241,491,234,499,234,509,241,516,236,541,245,555,251,553,251,539],[424,468,576,466,576,611,424,611,424,468],[434,516,436,528,451,522,451,516,443,511,443,497,451,486,468,486,484,497,486,518,476,524,476,532,484,539,484,568,466,578,468,605,430,605,432,532],[111,566,109,614,66,624,30,626],[280,530,291,528,301,559,299,572,318,576,320,614,311,624],[230,545,230,614,264,609,264,541,255,543],[970,432,889,464,889,484,903,491,905,526,916,522,922,474,934,474,941,532],[845,449,845,636,970,661],[770,489,745,497,739,505,736,607,741,620,776,624,776,614,745,609,745,568,749,561,776,559,778,478,784,478,789,624],[824,466,832,468,828,622,811,618,809,553,811,472,824,466],[116,616,139,616,139,589,147,584,151,616],[726,507,707,518,714,601,707,605,707,636,701,643,680,643,676,684,655,684,628,674,616,676],[509,561,520,557,518,534,536,545,541,557,564,559,570,555],[839,484,839,670,834,670,832,682],[970,468,961,482,961,495,970,497],[30,643,111,632,118,645,136,645,136,661],[126,639,128,630,164,628,164,651,151,655,153,676],[286,626,278,614,284,603,297,622,293,632],[728,539,726,611,718,620,718,636,739,649,734,653,699,651,697,724,705,728,782,730],[970,503,970,507,955,505,949,526,941,528],[468,603,566,603,572,584],[524,589,526,580,551,580,568,586],[309,651,309,720,303,724,211,726,207,730,209,770,205,789,155,824],[68,666,74,709,93,705,145,705,149,828,72,834],[336,626,361,632,368,664,470,659],[905,532,918,534,918,545,907,547,905,532],[147,680,132,666,126,666,124,674,134,686],[289,639,320,639,326,649,326,678,334,684,391,672],[776,561,776,614],[274,649,318,649],[474,622,532,622,534,618],[76,699,143,693],[143,697,149,684,199,682,203,691],[505,628,511,639,520,639,524,647,532,649,532,666,489,668,474,661],[499,630,495,639,516,659],[149,703,199,691],[684,636,672,626,674,609,666,609,661,624,643,632,639,664],[259,680,259,711,228,718],[470,661,480,641,489,645,486,659],[474,668,461,680,459,784,505,791,543,784,541,674,530,668],[30,757,53,747,59,749,59,814,55,818],[539,661,634,661],[886,622,891,626,918,624,947,632,953,641,970,643],[845,674,872,670,889,676,889,682,876,686,868,697],[809,693,843,693,849,701,855,701,855,695,866,689,866,678],[786,705,753,693,745,695,747,714,778,720],[951,680,951,709,945,722,874,720],[822,701,866,716],[891,701,949,714],[374,828,351,828,307,905,295,901,182,903,178,909,178,970],[786,732,789,805,793,814,849,864,868,872],[874,724,870,726,868,876,889,884,961,886],[357,834,353,849,353,932,324,953,324,970],[970,757,964,757,964,861,970,876],[347,870,320,932,314,959],[307,905,307,970]],"23":[[61,143,51,143,49,153,51,472],[59,143,57,693,64,709],[66,145,68,157,330,159],[118,178,122,180,120,197,86,216,76,232],[122,180,130,182,128,228,136,241,149,243],[168,197,170,182,178,180,166,222],[226,182,214,222,205,230],[264,199,264,184,272,178,272,201,261,228],[314,197,314,184,322,178,322,199,309,232,320,299,318,486,324,518,307,522,305,384,299,330],[489,164,480,164,480,151,489,151,491,176,489,299],[182,203,199,261,191,397,195,449,189,486,211,484,207,464,214,407,211,236,201,241],[368,176,368,197,376,207,391,272,380,366,376,482,393,484,411,441],[226,203,232,207,239,239,251,266,239,434,253,495,274,489,259,297],[330,186,330,214,343,268,336,303,332,486,334,524,339,528,349,526,353,378,347,309,351,291],[405,195,405,182,414,178,414,195,420,199,430,274,424,339,428,357,432,357,447,264,445,249,449,239,461,232,461,222],[497,293,499,166,909,164],[91,234,109,332,111,464],[278,203,295,291,295,330],[82,239,76,291,76,439],[159,228,149,270,141,501,145,511,155,509,157,493,153,480,155,347],[164,226,168,228,168,264,184,332,184,378],[457,195,457,180,464,178,466,193,451,236],[368,197,355,228,361,243,361,334],[414,195,405,232,405,268,416,320,418,374,405,439],[605,197,603,182,611,178,611,199,605,201,589,241,589,261,580,282,586,393,584,484,580,491,557,491,553,482,549,441,551,297],[549,197,549,180,555,178,578,266],[255,234,264,234,261,274,278,359,278,445],[468,201,474,218,482,320,480,832],[557,199,551,201,530,249,520,289,507,405,507,489],[745,197,745,184,751,178,755,180,755,197,732,234,734,249,718,368,714,459],[611,199,620,207,630,251,634,409],[911,207,914,153,924,149,930,157,930,216],[759,199,772,220,780,251,786,253,789,234,816,195,814,180],[555,216,568,251,561,284,559,436,564,468],[464,239,453,409,457,457,447,464],[872,195,872,182,880,180,882,197,870,205,868,214,853,224,841,243],[605,222,607,293,597,491,609,493,614,484],[670,216,659,232,659,280,639,466],[678,224,686,224,697,355,686,509,666,505,680,255],[749,220,743,243,753,245,755,224,761,220,772,251,764,449,774,470,770,674],[814,255,809,247,816,241,820,220,828,220,826,236,836,245,834,280,839,291,839,409,830,466],[449,291,439,453,447,499,457,501,466,495],[891,220,909,230,909,241,922,261,941,426,936,499,899,503,897,464],[751,247,755,314,753,449,764,468,766,486,759,578],[818,249,811,347,799,424,799,455,805,468,803,493,839,497,843,472,851,457,857,426,851,301],[572,289,574,453,570,461],[666,278,664,368],[255,359,259,453],[491,324,491,834],[249,372,249,434,259,468],[830,295,822,336,820,455],[74,439,74,503,80,509,99,509,101,503],[830,343,824,457],[126,468,111,470,114,528,107,541],[782,374,780,411,789,466,774,470],[189,495,186,520,164,518,164,541,159,545,141,541,103,545],[197,495,195,545,226,547,220,614,207,616,164,605,136,630,134,643],[257,505,253,568,247,574,245,655,257,674,334,674,334,689,136,695,130,689,136,666,128,655,128,645],[97,514,101,518,95,545,91,674],[403,489,409,599,395,605],[391,493,382,589],[105,549,103,672,105,676,122,674],[591,501,591,570,580,674,601,680,601,686,497,693],[891,472,886,524,897,684,901,691,914,691,918,705,882,705,880,836,876,841,761,841,757,834,759,770,755,761,720,759],[432,528,432,593,409,599],[855,503,855,680,891,682],[145,636,176,634,189,641,232,645],[611,559,618,664,611,691,657,693,664,689,732,686,814,695,880,695],[330,645,355,620,364,620,386,634,424,632,443,643],[341,668,391,666,451,674,457,649,449,636],[347,643,439,651,445,641],[336,655,391,653,418,657],[91,824,76,845,68,847,64,864,70,866,97,832,91,816,91,707,76,703,66,714,68,847],[97,701,103,703,101,866,97,868],[155,703,474,701],[414,674,345,674,345,680,434,682],[111,922,151,901,480,901,480,928,489,932,493,839,620,836,624,832,624,755,670,753],[355,764,320,770,239,768,239,826],[249,818,261,816,284,834,305,832,324,811,322,791],[109,839,226,836,232,839,230,859],[151,882,480,880,480,836,366,839],[666,755,664,766,636,768,634,851,641,857],[30,864,51,868,57,934],[647,772,645,855,641,857,645,866,755,864],[91,891,86,880,66,880,66,928,72,939,45,941,39,936,41,930,57,932],[222,866,359,868,391,857,432,853],[141,880,141,886,103,893,99,886,107,878,147,882],[495,880,870,878,876,880,876,893,855,899,491,901],[880,836,916,868,918,857,899,841],[472,932,480,941,578,928,886,934,886,911],[970,864,928,866,930,897,970,897],[936,930,936,936,930,939,907,934,909,926,941,930]],"24":[[30,297,51,274,76,270,105,284,120,301],[282,259,305,239,330,228,361,230,391,245,416,272,443,320,468,399,472,430],[407,276,382,251,357,241,318,245,278,276,251,318,230,368,216,432,218,474],[84,268,109,270,132,284,164,316,180,341,191,370],[357,222,393,234,449,282,486,343,501,380,511,393,516,418,522,420,509,545,511,651,520,709],[278,845,297,868,324,882,355,884,382,872,416,836,436,799,459,732,472,674,480,526,466,422,447,359,416,297,393,270,364,253,343,253,318,266,297,284,272,322,239,416,222,528,224,630,243,739,276,820,305,853,326,864],[30,330,41,311,59,295,82,286,99,291,130,326,164,411],[103,276,128,297,147,330,168,389,174,432],[716,207,670,207,634,222,603,251,578,286,557,330,536,397,522,489,518,574],[678,184,718,186,747,195,820,241,824,251,874,301,897,349,903,380],[628,905,641,918,668,930,711,932,743,920,768,897,770,886,797,853,826,791,849,707,859,639,859,501,845,416,824,345,789,276,764,245,730,222,695,218,657,232,620,266,597,297,568,361,551,420,541,482,536,599,549,711,570,786,597,845,624,882,651,905,684,918,707,918,734,909,759,893],[711,195,745,205,768,224,814,289,843,359,864,464],[195,372,205,407,203,509],[847,284,886,389,901,464,907,570,899,674,880,757,851,839,807,905,776,936,751,949],[166,416,180,503,180,609,159,734,132,799,105,832,82,845,66,845,41,834,30,822],[180,397,193,436,197,503],[493,430,503,522,501,636,493,693,468,782,443,834,409,876,368,901,332,899],[216,478,209,568,214,643,222,686,218,697,222,741,243,807,276,864,299,882,305,895,336,909,470,920,634,943],[201,620,203,682,176,774,147,828,120,855],[195,630,191,682,178,736,149,807,136,826,103,857,91,861,64,859],[891,603,886,672,876,728,851,809,828,857,793,905,753,939,711,955,678,953],[524,655,539,778,555,824,589,884,626,926,643,934,645,943,659,949,664,957,739,970],[30,795,41,814,68,834],[30,809,45,828,55,832],[30,834,43,847],[41,851,53,864,72,870,176,874,291,891],[116,859,159,861],[280,841,320,872,355,876],[30,899,47,889,89,895,122,932,141,970],[59,895,30,922],[632,903,664,920,691,926,734,916]],"25":[[330,253,322,249,264,259,222,282,216,314,216,414,30,414],[318,239,414,222,541,216,551,209],[566,205,572,209,607,209,668,201,724,203,884,222,970,226],[411,230,449,230,474,236,543,228],[326,251,359,249,366,255,372,253],[405,239,445,241,461,247,455,257,441,261],[586,220,597,226,605,243,689,234],[374,257,416,261],[597,226,601,220,624,228,676,228],[468,249,532,243,584,255],[407,266,439,266],[580,241,599,253,676,245,709,247],[768,222,743,218,745,230,764,230],[470,266,499,270],[526,264,534,270,559,264,582,266],[595,259,618,266,697,253],[718,239,749,243,770,255,791,255,828,243],[539,276,568,274],[566,278,593,278],[30,372,91,372,101,376],[884,234,889,230,918,234],[886,234,891,241,905,243,934,241],[609,284,626,289,639,303],[97,393,95,401,107,405],[970,301,649,345,655,405,653,745,657,797],[703,386,689,378,672,351,970,309],[636,316,659,339],[30,422,216,422,220,426,224,686,232,707,266,714,270,764,280,791,293,795,318,791,330,730,341,726,416,749,543,778,611,801],[693,361,726,359],[741,357,751,372],[941,330,970,336],[30,789,259,743],[286,705,301,709,309,720,326,722],[276,716,297,724,297,789],[280,726,284,786],[339,736,366,745],[328,780,403,759,445,766],[326,791,407,774],[278,795,270,828,270,878],[320,797,332,851],[330,949,607,911,699,893,728,878,970,826],[882,761,970,741],[624,801,653,809,678,799],[726,795,776,784,784,801,784,820,778,832,736,841,724,864],[628,805,634,843,616,830,624,818],[718,797,709,795,684,803,684,886],[893,764,924,766,970,780],[722,795,711,870],[591,824,609,822,616,826],[589,841,618,849,632,843],[630,845,645,882,657,891],[243,953,328,945]],"26":[[30,76,314,280],[476,30,468,49,445,57,418,76,386,136,370,214,364,364],[482,36,489,51,526,64,553,86,593,153,611,230,614,397,697,453],[432,72,414,97,391,149,380,197,372,307],[432,74,449,72,482,82,514,107,541,145,559,182,572,232,576,355],[501,61,507,72,516,66],[393,95,378,99,355,132,341,178,334,222],[970,70,793,211,655,332,624,353],[582,157,597,201,605,255,605,353],[334,274,326,343,297,384,278,451,280,472,293,497,303,505,320,505,328,530,322,553,330,561,355,570,409,655,482,753,486,778,495,791,503,795,536,791,611,743],[374,305,411,291,443,291,482,305,505,320],[495,322,455,328,443,343],[447,345,474,332,520,326,564,366,576,368,580,361,589,361,591,376,582,376,578,366],[349,353,359,368,351,397,332,401,324,395,324,384],[332,355,324,370,336,380,343,366,332,355],[445,353,449,357,493,339],[430,353,386,397,370,422],[407,361,397,376,380,386,368,411],[478,355,491,347,507,351,576,393,676,464,689,461,695,453],[509,343,532,353],[349,374,343,391,336,391,336,384],[316,389,299,416,291,445],[597,351,599,386,605,389],[497,468,414,393,405,393,393,405,372,441,372,449,395,478,528,614,534,616,545,607,570,564],[326,403,332,411,326,426],[332,411,345,409,318,459,311,497],[570,374,603,401],[330,503,326,493,336,453,353,420,361,418,364,428,345,459,334,511],[361,457,347,493,345,543],[970,376,884,580,882,597,870,616],[291,505,289,524,305,545,322,549],[495,472,566,534,574,551,582,551],[724,457,686,470,649,497],[739,459,695,476,643,511],[739,455,753,464,759,480,751,530,716,611,676,672],[701,453,734,451],[691,489,649,516,609,555,561,616,520,682,497,736,497,753,522,755,561,743],[299,530,311,526,309,539],[645,489,607,524,532,639],[720,472,728,486,724,518,693,593],[745,480,743,509,730,539,732,547],[632,520,557,609],[730,545,695,618,639,693,582,747,526,778],[711,601,657,684,607,736,584,753],[630,597,628,603,634,611,630,645],[643,636,634,659,616,686,593,709,584,707,576,718,578,722,568,728],[580,657,524,693],[572,661,578,666,520,718],[614,661,591,691,530,726]],"27":[[204,147,201,135,190,127,192,120,500,117],[234,133,249,135,261,145,284,149,291,145],[184,143,188,457],[304,127,450,129],[286,136,300,142,450,138],[195,156,204,160,206,152,227,154,222,163,206,165,204,160],[452,135,512,138,529,133,575,142,721,138,726,142,734,135,751,140,769,131,808,131,816,124],[211,170,209,179,217,186,213,193,202,190,197,177,209,176],[229,176,234,165,243,165,252,170,256,190,495,186],[505,119,816,120],[245,168,238,177,240,443],[259,174,266,168,480,172,496,181],[265,176,290,181,484,179],[193,190,195,418],[741,193,737,201,735,735,268,734,270,675,315,673,327,689,332,689],[263,195,268,202,268,671],[272,201,318,197,734,197,737,201],[480,168,486,163,507,168,518,163,523,168],[514,179,525,172,735,168,753,179,762,165,771,165,776,174],[206,222,204,423,197,438,211,430,217,402,211,397],[518,181,741,177],[495,188,751,190,751,181],[234,231,227,261,227,429,234,443],[794,152,778,152,778,160,799,165,801,156],[758,183,766,190,762,329,766,423],[618,225,630,208,691,209],[819,183,817,455],[630,227,630,243,612,249,598,275,603,279,614,270],[803,197,798,243],[798,201,791,208,785,247,792,277,791,357,785,377,791,420],[767,233,773,234,778,425,773,438],[792,245,799,249,803,411,799,423,808,436],[523,318,509,316,493,379,491,409,505,416],[514,427,512,389,529,320,541,320,532,388,534,414,514,427],[602,384,596,316,609,320,619,384,618,413,611,418,603,416],[623,322,621,332,637,389],[685,316,696,313,693,332,694,348,687,354,678,350],[627,324,641,372],[240,447,236,454,222,450,213,455,217,468,224,464],[231,475,222,495,234,488,227,479],[147,537,135,504,124,493,117,514,120,584],[197,486,206,529,204,694,208,700,213,696],[238,486,242,489,238,703,231,709],[129,521,133,586,143,628,167,798],[231,507,231,666],[136,536,142,543,172,798],[329,532,329,512,341,516,340,527,329,532],[771,455,789,454,791,468,762,470,766,459],[570,498,559,507,546,505,546,498,561,502],[798,466,801,459,812,461,812,468,798,466],[347,546,343,539,334,539,329,552,354,559],[559,532,557,520,566,514,564,530,557,536,559,566],[571,532,573,521,578,521,573,587],[778,502,789,502,799,491,807,491,799,525,791,521,796,516],[748,509,744,741,750,750,762,751,773,734,796,737,807,750,807,760],[454,562,464,566,471,584,455,577,454,562],[445,568,425,573,427,587,439,591],[135,630,140,705,170,894,179,914,192,899,202,903,309,899,830,903],[452,584,447,593,425,603],[418,589,423,618,457,641,459,634,452,625,438,621,427,603],[798,534,799,680],[259,632,256,632,259,746,243,751,236,741,240,732,236,719,225,716,227,741,236,741],[459,594,470,593,477,607,470,607,463,594],[482,627,477,628,475,639,484,644,493,641],[668,602,676,603,676,614,659,614,627,637,630,644],[359,657,368,653,406,666,434,662],[652,611,618,637,607,639],[432,659,498,652],[493,660,495,668,521,666,536,648],[548,650,539,660,545,680,488,678],[381,669,389,676,406,678,450,676,459,684,457,698],[593,644,573,646,571,639,593,637,607,650],[218,725,215,710,206,705,202,714,209,723,201,723,206,742,197,748,201,773,208,773],[643,639,668,630,691,655,693,664,675,659,673,648,643,644,643,639],[570,698,605,655,623,652,628,655,621,710],[634,646,630,719],[265,742,283,746,739,742],[236,760,229,764,233,778,220,776,206,785],[197,773,197,787,215,796,225,794,245,780,245,769,236,762],[250,753,254,757,751,757],[279,766,259,769,263,787,254,791,258,799,265,794,288,799,429,796,439,801,452,799,468,808,488,805],[293,771,284,771,281,778,299,780,299,791,268,785],[293,769,480,769],[516,766,580,771,723,769,748,766,753,751],[785,721,796,709,803,709,792,728,785,725],[434,778,459,787,477,782,486,773,527,778,527,787,520,787,518,780],[464,801,471,791,482,791,498,803,520,794],[516,803,543,807,553,799,577,796,725,798,726,801],[785,780,771,778,775,766,771,762,758,771,760,783,783,796],[698,780,678,782,701,791,719,785],[710,776,717,782,734,776,734,787,726,785],[773,805,798,810,808,808,810,801,803,799,801,805]],"28":[[120,30,120,274,124,286],[384,30,382,34,389,41,403,43,418,41,420,30],[578,30,570,72],[586,30,589,41,647,61,680,68],[530,45,541,41,564,45],[686,30,766,59,764,99],[286,124,289,107,297,103,299,126],[572,180,568,211,553,214,301,155,303,132,284,130,278,145,264,145,205,130,178,155,176,822,195,832,216,832,805,759,811,751,809,432,799,432,795,436,795,718,791,739,243,797,241,184,245,176,786,289,793,293,795,426],[530,78,557,72,566,76,566,82,541,89,532,86,530,78],[307,132,314,134,314,151],[657,84,668,80,693,84],[772,61,932,124],[774,61,772,103,776,109,799,118],[695,109,701,78,764,97],[280,153,289,164,303,164],[61,195,51,193,51,203,59,203,61,195],[780,174,849,193,857,201,855,749,861,755,936,764,936,824,180,970],[655,116,672,109,691,114,682,124,659,124,655,116],[30,228,111,243],[257,207,272,209,276,195,282,193,747,289,776,299,774,307,786,316,786,709,776,716,772,730,305,778,278,778,274,759,253,757,253,211,257,207],[803,141,807,124,822,120,859,132,874,147,882,145],[561,166,566,176,578,184,580,201,593,203,597,216],[799,147,797,153,782,157,761,153,764,145,791,143,799,147],[74,264,82,266,80,276,74,276,74,264],[122,291,120,659,30,664],[945,139,943,164,970,172],[849,176,857,172,880,174,874,182,851,182,849,176],[595,220,753,259,759,253,759,236,766,241,764,249],[30,324,43,326,39,339,30,336],[82,347,78,336,84,332,91,341,82,347],[847,243,824,230,811,239,816,253,845,264],[970,214,957,216,957,222,970,222],[766,249,776,249,784,266,807,270,811,278,809,424],[330,336,366,339,399,351,414,364,424,393,424,434,409,439,378,432,378,403,368,380,349,378,341,386,341,416,347,434,403,499,420,534,420,580,414,603,397,622,372,630,336,630,316,624,301,609,291,576,293,532,339,536,339,578,347,591,370,591,380,570,374,536,309,459,295,430,293,374,297,357,309,343,330,336],[936,249,934,253,905,255,905,261,922,264,939,257],[936,261,926,280,876,318],[970,264,955,270,945,282,945,343],[480,359,518,364,530,370,568,614,564,626,534,626,526,591,514,584,482,586,476,624,436,624,474,370,480,359],[584,622,599,626,664,622,661,589,626,589,618,580,618,384,599,376,582,376,582,741],[501,403,484,545,489,549,520,549,505,403],[684,391,741,397,751,403,747,428,711,426,711,489,749,495,747,524,711,524,711,586,753,593,753,620,747,624,684,624,680,618,680,395,684,391],[941,457,918,451,920,428,932,395,943,399,951,451,941,457],[911,405,909,411,901,414,880,411,882,405,911,405],[720,455,774,443,778,436],[970,401,961,403,964,409,970,409],[861,420,884,420,884,426,861,428],[632,478,674,466],[953,420,970,422,955,430],[878,534,889,539,884,557,874,551,878,534],[955,532,964,532,968,539,961,557,951,549,955,532],[72,689,80,686,82,697,74,697,72,689],[589,630,591,741],[130,932,157,951,170,953,584,876],[355,970,970,839],[397,970,970,849],[945,768,943,824],[589,884,589,878,795,836],[120,932,122,970],[945,822,970,820],[605,934,632,945]],"29":[[493,64,474,66,466,78,464,97,478,122,480,136,476,147,457,159],[493,59,518,61,528,80],[491,66,516,78,524,91,524,105,514,118,511,136,499,143],[482,116,474,101,476,82,484,86,493,120,493,136,489,136],[461,180,455,166,443,168,436,182,432,239,420,257,372,280,316,299],[472,159,486,161,522,153,541,159,539,168,480,174,478,182],[482,184,509,186,518,184,520,178],[445,191,478,197,551,191,547,245,532,259,526,259],[547,180,555,176,555,189],[541,205,530,214,522,253],[551,249,553,257,534,272,493,274,455,293],[422,261,430,289],[434,259,455,274,468,274],[559,245,568,257,591,270,680,303,691,311,691,328],[395,282,391,291,366,301],[303,305,297,318,301,370,359,524,386,632,380,676,339,747,324,793,316,851,318,970],[426,289,401,299],[320,311,347,318,355,305],[305,309,361,416,370,443,426,459,472,457],[514,282,514,286,534,286,595,305],[430,303,436,305,453,297],[505,299,474,309,449,332],[330,336,343,349,361,384,366,411],[307,341,322,368,330,418],[309,357,320,395],[639,328,611,414,609,434],[689,336,691,349,680,399,666,436,649,457,636,495,611,607,616,670,649,732,666,774,682,876,682,970],[643,407,641,382,659,341,674,336,676,357,664,411],[561,351,557,384,570,407,568,424],[666,355,664,384,643,430,636,468,630,476],[407,399,389,426],[551,393,549,407,561,420],[384,428,393,436,430,441,486,426],[491,422,514,420],[516,424,555,430,574,441,607,441,622,455,630,455],[484,455,503,449,572,451,603,459],[391,468,384,470,389,491,401,495,403,507],[393,470,399,493],[601,466,616,470,624,484,624,499],[395,503,393,509,407,545,420,605],[524,526,520,534,526,561,524,591],[607,543,597,561,591,593],[528,593,524,605,528,618],[432,634,447,630,453,639,451,653,432,661,430,639],[420,639,411,645,420,678,407,699,395,739],[578,628,574,628,572,655,559,657,559,661,518,682,468,726],[576,666,593,716,578,716],[472,730,480,743,507,743,511,747,553,743],[593,716,616,774,620,816],[357,797,368,805,374,820,366,893,368,970],[393,811,382,855,384,970],[347,839,341,853,347,970],[622,816,628,866,628,945],[524,953,511,970]],"30":[[968,126,391,111,372,139,361,172,341,205,164,570,82,724,86,747,80,759,86,791,99,797,218,797,511,811,803,818],[311,174,316,170,351,168],[430,447,426,455,434,464,449,455],[309,495,293,493,295,501,303,499],[253,520,251,539,257,545,259,559,268,557,272,532],[482,524,480,514,489,511,493,518,482,524],[184,584,197,593,205,591,207,599,201,601,197,593],[389,561,395,574,414,574,411,580,399,584,393,582,395,578],[557,551,564,553,566,570,576,572,586,568,586,557,574,547],[449,589,434,584,432,595,445,597],[361,605,359,599,349,601,351,609,361,605],[170,653,180,653,191,643,199,647],[203,641,214,641,218,649,251,651,255,680,245,682,243,674,251,672],[416,609,434,614,432,622,422,620,422,609],[193,653,191,676,172,670],[353,628,339,626,332,630,332,645],[355,624,353,630,359,636,389,647],[793,553,780,553,780,559,793,559],[459,609,480,622,476,634],[766,572,761,572,761,566,772,566,770,580,780,586,780,595,774,597,776,609],[943,551,959,572,951,574,951,566],[243,676,234,676,230,686,220,693,214,691],[368,678,366,670,376,666,391,678,391,684],[839,597,834,599,830,593,849,593,872,616,893,620,897,626],[332,686,347,680,357,689,353,684],[432,676,401,670,401,678,414,689,424,689,432,676],[107,751,93,743,89,728,93,724,203,726,222,732,243,728,716,741,728,745,970,747],[447,664,464,680,484,686],[839,599,853,607,861,624],[311,703,332,707,332,701,326,699,318,703],[505,672,516,668,532,682,524,686,505,678,505,672],[822,622,818,630,809,630,814,620,826,622],[153,734,157,745,170,739,182,741,184,751],[395,697,428,697,432,701,430,709,401,716,399,722],[770,639,795,636,801,647,807,647],[111,749,128,755,172,753,211,759,445,766],[214,734,211,741,218,745,230,745,230,739],[105,764,91,759,91,776,97,782],[755,647,755,661,782,672,784,686],[751,651,745,657,751,672,768,682,782,676],[114,761,103,784,116,784,118,774],[105,761,145,766],[580,686,576,693,559,697],[239,749,245,753,266,749,301,753,305,741],[580,686,624,689,647,701,649,707],[655,676,651,686,657,686,655,705,643,709],[149,761,189,761],[605,693,632,703,643,718],[314,745,316,749,334,749,341,743],[339,739,349,755,401,757],[599,699,597,711,614,716,616,728],[351,743,364,741,380,751,393,751],[222,768,197,776,195,786],[220,764,234,768,307,766,355,770,364,776],[822,672,826,666,836,668,834,674,822,672],[918,653,970,664],[259,768,264,786,255,795],[420,753,447,753,459,749,459,743],[784,684,809,682,814,689,801,691,801,686],[293,772,284,786,272,789,268,795],[107,803,434,818,970,832],[709,701,728,709,730,720,718,718],[389,770,370,772,366,782,357,782],[449,764,457,768,482,768,489,761,561,764],[841,707,839,697,828,697,828,705,839,718,849,722,859,718],[307,786,305,793,326,786],[416,774,399,774,389,780,391,786,407,791],[555,755,582,753,586,747],[739,718,747,730,736,732,732,724],[914,703,909,697,891,697,889,701,911,707],[489,768,607,770],[464,776,466,786,445,791,449,780,464,776],[472,776,482,776,491,784,493,774],[514,774,518,789,530,789,539,780,586,780,591,776],[678,749,666,770,693,774],[578,764,595,768,607,764,609,770],[918,720,922,730,911,730,905,724,891,730,909,736],[626,776,636,778,643,772,666,770],[711,774,707,776,736,772,745,776,857,780],[880,766,884,770,918,770,924,780],[924,774,936,774,941,766,955,772],[857,778,916,778],[866,782,866,791,895,793],[791,811,824,814],[907,793,924,797,916,811,903,809,907,793],[593,853,624,853,630,849],[630,849,647,853,661,849,676,855,699,853],[826,818,878,822,886,816,899,818],[695,849,701,855,709,851,726,855,726,851],[918,820,968,824],[809,851,841,857,853,853],[876,853,914,861]],"31":[[314,64,303,68,305,872,301,909],[497,109,322,61,322,320],[328,70,334,249],[336,76,605,147],[484,478,493,468,505,422,611,149,701,174,707,191,705,811,326,955,303,951,276,934,234,920,230,914],[316,314,320,382,320,939],[324,320,328,468],[718,714,916,711,920,705],[334,774,328,791,326,918],[205,903,207,909,232,918],[705,824,707,966],[147,945,161,936,174,939],[174,943,216,949,230,945],[228,947,280,955,297,953]],"32":[[47,582,174,486,249,420,601,134,955,239],[607,230,564,286,434,409,364,514,320,559,284,607,224,659],[584,234,518,309,486,334,359,464,266,574,205,636],[668,195,618,243,591,286,507,359,497,378,457,416,451,439],[705,180,651,234,632,282,603,309,586,341,572,349],[736,180,730,203,736,214,784,199],[824,241,757,297,668,359,622,403,505,472,445,516,420,526,389,553],[943,305,768,514,472,849,468,849,472,782,468,776,224,668,203,664,51,593,39,595,41,643,47,661,41,705,49,720,274,824,328,855,434,903,447,914,461,916,472,895,486,889,516,849,541,826],[832,209,743,276,682,307,664,324,647,328],[841,214,747,284,701,309,672,334,661,336,655,347],[507,301,434,368,366,443,268,536,228,586,172,639],[953,245,922,284,728,486,703,522,643,580,628,601],[468,366,397,443,355,480,257,597,201,651],[957,251,949,303,970,326],[874,353,789,449,707,551,666,589,632,607,614,611,584,651,570,659,545,695,516,722,509,736,474,772],[901,378,891,382,809,482,593,724,499,836,441,884],[355,432,299,482,153,630],[945,320,901,372],[957,339,949,341,924,366,895,409,872,430],[345,470,295,520,236,593,184,643],[320,474,161,634],[859,382,718,549],[407,466,372,520,345,545,303,601,257,647,232,664],[543,480,449,547,409,582,276,682],[507,486,255,674],[514,491,395,584,264,678],[911,409,882,439],[843,472,843,480,820,497,801,526,751,576,699,645,672,668,672,674,605,751],[868,436,857,453],[878,445,872,455,861,455],[393,557,386,557,328,607,291,628],[70,616,132,655],[153,647,197,672,249,724],[57,666,72,668,168,718,345,795],[697,572,659,605,614,628],[178,672,197,682,228,716,247,728],[211,676,251,711,301,768],[224,678,330,782],[659,620,628,643,591,653],[582,653,589,664,599,666,639,645],[551,697,586,689,611,674],[299,726,366,795],[599,689,586,699,534,716],[297,732,361,805,459,847],[518,736,570,724],[559,732,551,741,520,749,491,766],[601,757,536,824],[476,784,532,768],[524,778,478,799]],"33":[[920,403,501,793,505,826,486,816,209,574,93,480,80,441,122,403,299,274,489,122,495,122,843,351,832,368,643,528],[834,353,676,486,622,536,599,566,536,618],[807,361,661,489,557,591,528,607],[84,439,497,784],[793,353,686,449],[926,403,926,430,905,453,918,470,916,480,859,530,741,651,701,680,607,774,601,774,584,801,574,805],[918,420,509,799],[97,491,211,589,249,628,272,643,282,657,297,664,307,678,380,736],[801,401,686,503,634,543],[74,518,76,505,84,497,93,497,120,528,147,547,232,628],[880,368,922,395],[911,391,895,409,849,443,799,497,764,526],[893,378,851,422],[843,407,832,418,836,426,809,443,720,534],[603,466,497,559,453,591],[589,468,453,582],[899,447,851,497,795,543,786,555,616,709],[897,466,851,501,772,582,514,820],[820,449,726,534],[618,497,586,526,572,526,522,568],[816,470,755,528,686,582],[718,528,676,559,609,622],[689,543,668,555,593,628],[220,639,272,689,286,695],[714,576,599,680],[297,628,495,793],[284,699,332,736,332,743,339,743,366,774,380,780,422,822,482,868,491,880,503,878,507,870],[386,743,495,834,514,834],[551,772,534,786],[530,793,511,807],[534,841,511,866]]},"sources":{"p0":"/shopsart-preview/shared/draw-1efd601df75f7ca8.json","p6":"/shopsart-preview/shared/draw-63f40680057df834.json","p1":"/shopsart-preview/shared/draw-e8c1f5d544f1cce8.json","p2":"/shopsart-preview/shared/draw-64affc6d120cecf5.json","p7":"/shopsart-preview/shared/draw-0999a9e2b5b91395.json","p8":"/shopsart-preview/shared/draw-b10da11839d2eaf8.json","p9":"/shopsart-preview/shared/draw-bbf2ac5d10f1c4bc.json","p10":"/shopsart-preview/shared/draw-c402b208c129a18a.json","p11":"/shopsart-preview/shared/draw-8fac583e1996ebcf.json","p12":"/shopsart-preview/shared/draw-a83484f426dd8f04.json","p13":"/shopsart-preview/shared/draw-3b24a3865621c3e6.json","p14":"/shopsart-preview/shared/draw-21bd0633ed606a5b.json","p15":"/shopsart-preview/shared/draw-4d23c727322ee721.json","p16":"/shopsart-preview/shared/draw-fd62d25e7dc1a019.json","p17":"/shopsart-preview/shared/draw-6976a2293b34700e.json","p18":"/shopsart-preview/shared/draw-c744d3a6b9257622.json","p3":"/shopsart-preview/shared/draw-ccfdc7efd0413d42.json","p19":"/shopsart-preview/shared/draw-8998b31e8b7cd56d.json","p20":"/shopsart-preview/shared/draw-e3aa25bf4a284bc9.json","p21":"/shopsart-preview/shared/draw-3872f3dbf53e3157.json","p22":"/shopsart-preview/shared/draw-372e83794d936af1.json","p23":"/shopsart-preview/shared/draw-11c52dff651c9e03.json","p24":"/shopsart-preview/shared/draw-c84264a0dc3a8f3d.json","p25":"/shopsart-preview/shared/draw-ad875fa0a097c96e.json","p26":"/shopsart-preview/shared/draw-7cb6ff68213b3fff.json","p27":"/shopsart-preview/shared/draw-cdd3b59802431a88.json","p28":"/shopsart-preview/shared/draw-701092e53726fe3c.json","p29":"/shopsart-preview/shared/draw-aab671ae8684bb0e.json","p30":"/shopsart-preview/shared/draw-a53872f93fd15bb8.json","p31":"/shopsart-preview/shared/draw-e679cc5d6da97c01.json","p32":"/shopsart-preview/shared/draw-6401f849a80c6519.json","p33":"/shopsart-preview/shared/draw-c10cbe19a6dd6297.json","p34":"/shopsart-preview/shared/draw-bfb65984bbca92be.json","p35":"/shopsart-preview/shared/draw-e7b4a6c372b046f2.json","p4":"/shopsart-preview/shared/draw-6fe8365e407635cd.json","p36":"/shopsart-preview/shared/draw-b913497b29bc0325.json","p37":"/shopsart-preview/shared/draw-e54c45b0211c7a82.json","p38":"/shopsart-preview/shared/draw-9ecbab360b35671e.json","p39":"/shopsart-preview/shared/draw-22d7bbb4a0819916.json","p40":"/shopsart-preview/shared/draw-04a6c65af240a1aa.json","p41":"/shopsart-preview/shared/draw-d8f8e74623f25f73.json","p5":"/shopsart-preview/shared/draw-7454fa1d92e88428.json","p42":"/shopsart-preview/shared/draw-a0ff709d4febe7a9.json","p43":"/shopsart-preview/shared/draw-ff70e43fc5cd579f.json","p44":"/shopsart-preview/shared/draw-c6afc46fa2ebefac.json","p45":"/shopsart-preview/shared/draw-4e45d17feab74122.json","p46":"/shopsart-preview/shared/draw-9d62244d43dc9d8e.json","p47":"/shopsart-preview/shared/draw-a71f7f6a5faa0d6f.json","p48":"/shopsart-preview/shared/draw-8aa276b323b9574b.json","p49":"/shopsart-preview/shared/draw-2a2bf24074aaea9b.json","p50":"/shopsart-preview/shared/draw-e5d98bab17b34720.json","p51":"/shopsart-preview/shared/draw-352cb72b5f5953da.json","s0":"/shopsart-preview/shared/draw-6e7b7b050587fa5b.json","s1":"/shopsart-preview/shared/draw-dcf2ab26c57293ce.json","s2":"/shopsart-preview/shared/draw-83dc0ac7a07acb5e.json","film":"/shopsart-preview/shared/draw-63f40680057df834.json","p52":"/shopsart-preview/lines/archive/28de57da2e5be14342.webp.json","p53":"/shopsart-preview/lines/archive/9a84390c2d749d3819.webp.json","p54":"/shopsart-preview/lines/archive/fe9e653b251fed7931.webp.json","p55":"/shopsart-preview/lines/archive/4c3ce59a0b0e9f96bd.webp.json","p56":"/shopsart-preview/lines/archive/f580690d70c29bd0db.webp.json","p57":"/shopsart-preview/lines/archive/e819026d386eef4e02.webp.json","p58":"/shopsart-preview/lines/archive/17ea27c10867a44dbb.webp.json","p59":"/shopsart-preview/lines/archive/a4f4a222bb94be8fd7.jpg.json","p60":"/shopsart-preview/lines/archive/f7467e3f8f0058ba03.webp.json"}};
// Контуры относятся к исходному квадрату 1000×1000 с тем же кадрированием, что у плитки.
function drawCategoryInk(c,box,paths,phase,scroll,image=null,radius=null){
 if(!paths?.length||phase<=0||phase>=1&&scroll)return;
 const [x,y,w,h]=box,side=image?.[2]||w*1.055;
 const hold=Math.min(1,phase*1.7),fade=scroll?Math.min(1,(1-phase)*2.8):1;
 const factor=side/1000;
 c.save();
 c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,radius??Math.min(w/8,12));else c.rect(x,y,w,h);c.clip();
 if(scroll){
  c.globalAlpha=fade*.9;c.fillStyle='#fcfbf7';c.fillRect(x,y,w,h);
 }
 c.translate(image?.[0]??x+(w-side)/2,image?.[1]??y+(h-side)/2);c.scale(factor,factor);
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

/* Per-frame drafting. Geometry is measured once per layout, in CSS pixels. */
function createProjectDrawing({layout,room,head,lower},lines){
 const {w,h,top,bottom,photo,rows,actions,nav,header,brand,divider,kicker,credit,catalogTitle,catalog}=layout;
 const small=w<=760,edge=rows[0].box[0],heroH=bottom-top;
 const paper='#fcfbf7',ink='#303839',blue='#657875',red='#cc261f',soft='#acb4b1';
 const clamp=x=>Math.min(1,Math.max(0,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x));
 const rand=n=>{const a=Math.sin(n*37.27+7.61)*45758.5453;return a-Math.floor(a)};
 const strokes=[];
 let c=room.c;
 function stroke(p,start,duration,color=ink,width=.85,alpha=.72,dust=0,dashed=false){
  const arc=[0],path=new Path2D();path.moveTo(p[0],p[1]);
  for(let j=2;j<p.length;j+=2){
   arc.push(arc[arc.length-1]+Math.hypot(p[j]-p[j-2],p[j+1]-p[j-1]));
   path.lineTo(p[j],p[j+1]);
  }
  strokes.push({p,path,arc,start,duration,color,width,alpha,dust,dashed,seed:strokes.length+1});
 }
 function tick(x,y,t,k=4){
  stroke([x-k,y+k,x+k,y-k],t,.12,red,1.25,.94,2);
 }
 function dimension(x,x2,y,t){
  stroke([x-7,y,x2+7,y],t,.27,red,.78,.79,4);
  for(const [i,a] of [x,x2].entries()){
   stroke([a,y-7,a,y+7],t+i*.18,.14,ink,.68,.62);
   tick(a,y,t+.05+i*.17);
  }
 }
 const [pw,ph]=lines.sourceSize;
 const [originX,originY,sw,sh]=photo,sx=sw/pw,sy=sh/ph;
 const map=p=>p.map((v,i)=>i%2?originY+v*sy:originX+v*sx);
 // Registration is relative to the uncropped image. Cull the outside of the
 // viewport without rescaling its contents when moving to a narrower screen.
 const layers=[
  ['structure',.07,1.08,.88,ink],['furniture',.19,1,.84,'#303a3b'],
  ['details',.33,.8,.68,'#3e4c4a'],['fine',.48,.72,.52,'#425250'],['hatch',.57,.64,.34,blue]
 ];
 for(const [key,base,weight,power,color] of layers){
  lines[key]?.forEach((raw,i)=>{
   const p=map(raw);
   let x1=Infinity,x2=-Infinity,y1=Infinity,y2=-Infinity;
   for(let j=0;j<p.length;j+=2){
    x1=Math.min(x1,p[j]);x2=Math.max(x2,p[j]);
    y1=Math.min(y1,p[j+1]);y2=Math.max(y2,p[j+1]);
   }
   if(x2<0||x1>w||y2<top||y1>bottom)return;
   const length=Math.hypot(x2-x1,y2-y1);
   const y=clamp((y1-top)/heroH),start=base+.47*y+.086*rand(i+base)+.056*clamp(x1/w);
   const duration=.15+Math.min(.43,length/800)+.088*rand(i*4);
   const strength=key==='details'?.74+.26*rand(i):1;
   stroke(p,start,duration,color,weight,power*strength,
      length>145&&i%3===0?4:length>50&&i%7===0?2:0);
  });
 }
 // Reuse the endpoints of the registered checkout contour, never a second set of coordinates.
 const rail=map(lines.furniture[0]),[x0,y0,x1,y1]=rail;
 const measure=y0-(small?14:22);
 if(x0>edge+rows[1].box[2]+38&&x1<w-12&&measure>top+12){
  dimension(x0,x1,measure,.6);
  stroke([x0,measure+5,x0,y0-3],.65,.18,blue,.65,.82);
  stroke([x1,measure+5,x1,y1-3],.86,.18,blue,.65,.82);
 }
 const guides=strokes.length;
 for(const x of [edge,w-edge])stroke([x,top,x,bottom],.055,.79,blue,.64,.31,3,true);
 rows.forEach(({box:[x,y,a,b],baseline},i)=>{
  const at=.23+.127*i;
  stroke([x-6,baseline+.5,x+a+6,baseline+.5],at-.06,.41,blue,.62,.48,4);
  stroke([x+a+5,y+b*.14,x+a+5,y+b*.96],at+.23,.18,blue,.6,.51);
 });
 const titleY=rows[0].box[1];
 dimension(edge,edge+rows[0].box[2],titleY-Math.min(11,rows[0].box[3]*.16),.15);
 const lastRoom=strokes.length;
 const [tx,ty,tw,th]=catalogTitle.box;
 stroke([tx-3,catalogTitle.baseline+2,tx+tw+4,catalogTitle.baseline+2],1.02,.37,blue,.7,.62,5);
 for(const item of catalog){
  const [x,y,a]=item.box;
  item.start=1.03+Math.min(.30,(y-bottom)*.0009)+.092*x/w;
  if(item.index!==undefined){
   stroke([x,y-4,x+a,y-4],item.start,.26,blue,.58,.54,3);
   tick(x,y-4,item.start+.03,3);tick(x+a,y-4,item.start+.25,3);
  }
 }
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
  if(u===1&&!dashed){
   c.globalAlpha=alpha;c.lineWidth=width;c.strokeStyle=color;c.stroke(s.path);return;
  }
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
 function paperGrid(y,end){
  c.save();
  c.clearRect(0,y-1,w,end-y+2);c.globalAlpha=1;
  c.fillStyle=paper;c.fillRect(0,y-1,w,end-y+2);
  const grid=small?18:24;
  c.lineCap='round';c.lineJoin='round';
  c.globalAlpha=.14;c.lineWidth=.55;c.strokeStyle=soft;c.beginPath();
  for(let px=edge%grid;px<w;px+=grid){c.moveTo(px,y);c.lineTo(px,end)}
  for(let py=top+Math.ceil((y-top)/grid)*grid;py<end;py+=grid){c.moveTo(0,py);c.lineTo(w,py)}
  c.stroke();
 }
 function wash(y,end,t,lag,span){
  if(t<=0)return;
  c.save();c.globalAlpha=1;c.globalCompositeOperation='destination-out';
  const g=c.createLinearGradient(0,y,0,end);
  for(let i=0;i<=12;i++)g.addColorStop(i/12,'rgba(0,0,0,'+smooth((t-lag*i/12)/span)+')');
  c.fillStyle=g;c.fillRect(0,y-1,w,end-y+2);c.restore();
 }
 function uncover([x,y,a,b],fraction,pad=2){
  if(fraction<=0)return;
  const u=smooth(fraction),feather=Math.min(23,a*.22);
  const at=x-pad+u*(a+2*pad+feather);
  c.save();c.globalCompositeOperation='destination-out';c.globalAlpha=1;
  const mask=c.createLinearGradient(at-feather,0,at,0);
  mask.addColorStop(0,'#000');mask.addColorStop(1,'#0000');
  c.fillStyle=mask;c.fillRect(x-pad,y-pad,a+pad*2,b+pad*2);
  c.restore();
 }
 function border(item,u,color,alpha=.84){
  if(u<=0||alpha<=0)return;
  const {box:[x,y,a,b],tip=0,radius=0}=item;
  const round=tip?Math.min(radius,6):radius;
  const length=(a+b)*2-(8-2*Math.PI)*round;
  c.save();c.strokeStyle=color;c.lineWidth=1;c.globalAlpha=alpha;
  if(u<1)c.setLineDash([smooth(u)*length,length*1.5]);
  c.beginPath();
  if(tip){
   c.moveTo(x+round,y);c.lineTo(x+a-tip,y);c.lineTo(x+a,y+b/2);
   c.lineTo(x+a-tip,y+b);c.lineTo(x+round,y+b);
   c.arcTo(x,y+b,x,y+b-round,round);c.lineTo(x,y+round);c.arcTo(x,y,x+round,y,round);c.closePath();
  }else if(c.roundRect)c.roundRect(x+.5,y+.5,a-1,b-1,round);
  else c.rect(x+.5,y+.5,a-1,b-1);
  c.stroke();c.restore();
 }
 function icon(item,u,alpha){
  if(!item.items||u<=0||alpha<=0)return;
  for(const path of item.items){
   c.save();c.transform(...path.matrix);
   c.strokeStyle=ink;c.lineWidth=path.weight;c.globalAlpha=alpha;
   c.setLineDash([path.length*smooth(u),path.length*1.2]);
   c.stroke(path.shape);c.restore();
  }
 }
 function title(item,u,span){
  if(u<=0||u>=span+.33)return;
  const {glyphs,baseline,font}=item;
  for(let i=0;i<glyphs.length;i++){
   const {x,k,p,length}=glyphs[i];
   const phase=u-span*i/glyphs.length;
   if(phase<=0||phase>=.33)continue;
   c.save();c.translate(x,baseline);c.scale(k,-k);
   c.globalAlpha=.94*(1-smooth((phase-.213)/.117));c.strokeStyle=ink;
   c.lineWidth=Math.min(1.13,font*.021)/k;
   if(phase<.222)c.setLineDash([length*smooth(phase/.222),length*1.05]);
   c.stroke(p);c.restore();
  }
 }
 function masthead(ms){
  c=head.c;paperGrid(0,top);
  const [x,y,a]=divider;
  c.strokeStyle=blue;c.globalAlpha=.4;c.lineWidth=.7;
  c.beginPath();c.moveTo(x,y-.5);c.lineTo(x+a*smooth((ms-80)/460),y-.5);c.stroke();
  for(const part of header){
   const [px,py]=part.box;
   const beat=ms-36-172*py/top-146*px/w;
   if(part.frame)border(part,beat/245,red,.76*(1-smooth((beat-187)/176)));
   uncover(part.box,(beat-(part.frame?126:15))/307,part.frame?2:1);
  }
  wash(0,top,ms-464,93,328);
  c.restore();traceBrand(c,brand,ms);
 }
 // No canvas replacement for HTML text, phone numbers, slide labels, or buttons.
 // Fade the graphite into the real ink at the same local time as the photo below.
 function live(item,t,u,slide=false,fade=false){
  const {box:[x,y,a,b],el}=item;
  const at=t-1.31-.36*clamp((y+b*.5-top)/heroH);
  // Change sign at the actual midpoint of the wash. An interpolated grey
  // foreground against the greying paper would be unreadable for a frame.
  const bright=at>.265;
  const contrast=1-smooth(Math.abs(at-.265)/.228);
  el.style.setProperty('--pen-ink',bright?'#fff':ink);
  el.style.setProperty('--pen-shadow',contrast>0?
   '0 1px 5px rgba('+(bright?'0,0,0,':'255,255,255,')+(.9*contrast)+')':'none');
  if(nav.includes(item))el.style.setProperty('--pen-glass',smooth((at-.16)/.31));
  el.style.setProperty('--pen-opacity',fade?smooth(u):u>0?1:0);
  if(slide){
   const p=Math.round(100*(a+22)*clamp(u))/100;
   el.style.setProperty('--pen-mask',u>=1?'none':'linear-gradient(90deg,black '+(p-11)+'px,transparent '+p+'px)');
  }
 }
 function picture(t){
  c=room.c;
  paperGrid(top,bottom);
  for(let i=0;i<guides;i++)pencil(strokes[i],t);
  if(small)veil(0,bottom,w,-(bottom-titleY+73),false);
  else{
   veil(0,top,Math.min(w,edge+rows[2].box[2]*1.56),heroH,true);
   const [x,y,a,b]=credit.box;
   const last=nav[nav.length-1].box,rx=last[0]+last[2];
   c.save();c.translate((x+rx)/2,y+b*.5);
   c.scale((rx-x)/2+115,85);
   const tint=c.createRadialGradient(0,0,.03,0,0,1);
   tint.addColorStop(0,paper+'f6');tint.addColorStop(.55,paper+'e6');tint.addColorStop(1,paper+'00');
   c.fillStyle=tint;c.globalAlpha=1;c.fillRect(-1,-1,2,2);c.restore();
  }
  for(let i=guides;i<lastRoom;i++)pencil(strokes[i],t);
  live(kicker,t,(t-.15)/.395,true);
  rows.forEach((row,i)=>{
   const u=t-.234-.124*i;
   title(row,u,.385);live(row,t,(u-.21)/.425,true);
  });
  const primary=actions[0],link=actions[1];
  border(primary,(t-.643)/.38,red,.9*(1-smooth((t-.97)/.19)));
  icon(link,(t-.789)/.291,.91*(1-smooth((t-1)/.2)));
  live(primary,t,(t-.87)/.31,true,true);live(link,t,(t-.99)/.26,true,true);
  live(credit,t,(t-.893)/.356,true,true);
  nav.forEach((item,i)=>{
   const [x,y,a,b]=item.box,r=(a-1)/2,cx=x+a/2,cy=y+b/2;
   const u=t-.84-.075*i,phase=smooth(u/.374),theta=2*Math.PI*phase-Math.PI/2;
   if(u>0&&u<.562){
    const alpha=.86*(1-smooth((u-.35)/.2));
    c.beginPath();c.strokeStyle=ink;c.lineWidth=1;c.globalAlpha=alpha;
    c.arc(cx,cy,r,-Math.PI/2,theta);c.stroke();icon(item,(u-.126)/.223,alpha);
    motes(cx+r*Math.cos(theta),cy+r*Math.sin(theta),phase,3,9);
   }
   live(item,t,(u-.35)/.187,false,true);
  });
  wash(top,bottom,t-1.31,.36,.56);c.restore();
 }
 function department(t,release){
  c=lower.c;paperGrid(bottom,h);
  for(let i=lastRoom;i<strokes.length;i++)pencil(strokes[i],t);
  title(catalogTitle,t-.997,.37);
  uncover([tx,ty,tw+th*.26,th],(t-1.21)/.42,4);
  for(const part of catalog){
   const u=t-part.start;
   if(u<=0)continue;
   if(part.index!==undefined){
    const points=lines.catalog?.[part.index];
    drawCategoryInk(c,part.box,points,(u-.035)/1.01,false,part.image,part.radius);
   }else{
    if(!part.label){
     border(part,u/.43,part.tip?red:blue,.78);
     icon(part,(u-.148)/.24,.78);
    }
    uncover(part.box,(u-.36)/.49);
   }
  }
  wash(bottom,h,t-1.88,.3,.49);
  if(release>0){
   c.globalCompositeOperation='destination-out';c.globalAlpha=release;c.fillStyle='#fff';
   c.fillRect(0,bottom-1,w,h-bottom+2);
  }
  c.restore();
 }
 let roomDone=false;
 function draw(t,ms,release){
  if(ms<1000)masthead(ms);
  if(!roomDone){
   picture(t);
   if(t>=2.23){room.node.style.visibility='hidden';roomDone=true}
  }
  if(lower&&release<1)department(t,release);
 }
 draw.clear=()=>{
  for(const {el} of [kicker,credit,...rows,...actions,...nav]){
   for(const name of ['--pen-ink','--pen-opacity','--pen-mask','--pen-glass','--pen-shadow'])el.style.removeProperty(name);
  }
 };
 return draw;
}

// Original 216 × 72 brand artwork. Only the four hairline outlines are
// drawn. Knockouts reveal the actual logo and lettering in the header.
function traceBrand(c,[x,y,w,h],ms){
 if(!w||!h||ms>=1000)return;
 const ease=n=>{n=Math.max(0,Math.min(1,n));return n*n*(3-2*n)};
 const parts=[
  [0,[[0,54.625],[0,0],[8.34,0],[0,54.625]]],
  [48,[[12.66,35.9],[18.25,0],[36.45,0],[12.66,35.9]]],
  [104,[[34.13,18],[28.42,54.625],[10.11,54.625],[34.13,18]]],
  [145,[[51.375,0],[51.375,54.625],[38.33,54.625],[46.74,0],[51.375,0]]]
 ];
 c.save();c.translate(x,y);c.scale(w/216,h/72);
 c.fillStyle='#fcfbf7';c.globalAlpha=1-ease((ms-650)/325);
 c.fillRect(-3,-3,222,78);
 // Independent contours keep the white negative spaces open at every scale.
 c.lineCap='butt';c.lineJoin='miter';c.miterLimit=2;c.strokeStyle='#cb1512';
 c.lineWidth=Math.min(1.38,1.02*216/w);
 for(const [delay,points] of parts){
  const progress=ease((ms-delay)/310);
  if(progress<=0)continue;
  const path=new Path2D();path.moveTo(...points[0]);let length=0;
  for(let i=1;i<points.length;i++){
   const [u,v]=points[i];
   length+=Math.hypot(u-points[i-1][0],v-points[i-1][1]);path.lineTo(u,v);
  }
  path.closePath();
  c.globalAlpha=.96*(1-ease((ms-480)/230));
  c.setLineDash(progress>=1?[]:[length*progress,length+1]);
  c.stroke(path);
 }
 c.setLineDash([]);
 // Soft travelling edges expose the actual pixels. No font substitution,
 // resampling of the mark or last-frame switch to a different wordmark.
 c.globalAlpha=1;c.globalCompositeOperation='destination-out';
 function reveal(left,top,width,height,start,span,vertical=false){
  if(ms<=start)return;
  const u=ease((ms-start)/span);
  if(u>=1){c.clearRect(left,top,width,height);return}
  const soft=vertical?10:17;
  const edge=(vertical?top:left)+u*((vertical?height:width)+soft);
  const gradient=vertical?c.createLinearGradient(0,edge-soft,0,edge):
   c.createLinearGradient(edge-soft,0,edge,0);
  gradient.addColorStop(0,'#000');gradient.addColorStop(1,'#0000');
  c.fillStyle=gradient;c.fillRect(left,top,width,height);
 }
 reveal(-2,-2,58,60,365,360,true);
 reveal(56,-1,162,28,185,470);
 reveal(56,27,162,31,264,478);
 reveal(-2,58,220,16,430,477);
 c.restore();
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
  '.rf-intro p','.rf-label','.rf-icons a','.rf-furniture p','.rf-furniture li',
  '.rf-design h3','.rf-design p','.rf-checks li','.rf-reasons li','.rf-link','.rf-retail p',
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
  if(kind==='project')return 'p'+(el.closest('.workitem')?.dataset.inkPhoto??photos.indexOf(el.querySelector('img.visible')));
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
 index(stage,'stage');index(lens,'lens');
 // The first 74 frames of the native film already draw this floor plan.
 // A separate canvas over the video would draw it twice and flash on handoff.
 if(!less.matches&&!plan?.querySelector('video'))index(plan,'plan');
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
  const shown=covered&&el.closest('#catalog')&&b.height&&b.top+scrollY+b.height*.48<covered;
  if(shown||el.hasAttribute('data-arrived')){
   if(plates.has(el))painted.add(keyOf(el));
  }else prepare(el);
 });
 return shutdown;
}

// Запуск на главной. После прорисовки полотно удаляется, остаются исходные элементы сайта.
(function buildFromPaper(){
 const root=document.documentElement;
 const mast=one('.site-header'),hero=one('.panorama');
 const pending=()=>root.classList.contains('draft-pending');
 const reduced=()=>less.matches;
 const rect=el=>{
  const b=el.getBoundingClientRect();
  return [b.left,b.top+scrollY,b.width,b.height];
 };
 const mastRect=el=>{
  const b=el.getBoundingClientRect();
  return [b.left,b.top-mast.getBoundingClientRect().top,b.width,b.height];
 };
 const visible=([x,y,w,h])=>w>0&&h>0&&x<innerWidth&&y<innerHeight&&y+h>0;
 // Each backing store has its own origin. The hero sheet lives behind the
 // actual controls, the header sticks, the catalogue tracks document scroll.
 function sheet(name,w,h,top,density,limit){
  const node=document.createElement('canvas'),c=node.getContext('2d');
  if(!c)throw new Error('Canvas 2D недоступен');
  node.className=name;node.setAttribute('aria-hidden','true');
  const scale=Math.min(density,2,Math.sqrt(limit/(w*h)));
  node.width=Math.ceil(w*scale);node.height=Math.ceil(h*scale);
  node.style.width=w+'px';node.style.height=h+'px';
  c.scale(node.width/w,node.height/h);c.translate(0,-top);
  return {node,c};
 }
 function lettering(el){
  const style=getComputedStyle(el),font=parseFloat(style.fontSize);
  const marker=document.createElement('span');
  marker.style.cssText='display:inline-block;vertical-align:baseline;width:0;height:0';
  el.append(marker);
  const baseline=rect(marker)[1],range=document.createRange(),glyphs=[];
  const text=el.firstChild;
  for(let i=0;i<text.length;i++){
   const recipe=projectLinework.letters?.inter?.[text.data[i]];
   if(!recipe)continue;
   range.setStart(text,i);range.setEnd(text,i+1);
   const {x,width}=range.getBoundingClientRect();
   const [outline,length,units]=recipe;
   glyphs.push({p:new Path2D(outline),x,width,length,k:font/units});
  }
  marker.remove();
  range.selectNodeContents(text);
  const box=rect(el);box[2]=range.getBoundingClientRect().right-box[0];
  const dot=el.querySelector('em');
  if(dot)box[2]=Math.max(box[2],rect(dot)[0]+rect(dot)[2]-box[0]);
  return {box,baseline,font,glyphs,el:el.closest('.row')||el};
 }
 function controlShape(el){
  const box=rect(el),items=[];
  // Reuse the live icon path, its viewBox transform and its actual stroke.
  for(const path of el.querySelectorAll('svg path')){
   const m=path.getScreenCTM();
   if(!m||!path.getClientRects().length)continue;
   const length=path.getTotalLength();
   if(!length)continue;
   items.push({shape:new Path2D(path.getAttribute('d')),length,
    matrix:[m.a,m.b,m.c,m.d,m.e,m.f+scrollY],weight:parseFloat(getComputedStyle(path).strokeWidth)});
  }
  return {box,items,radius:parseFloat(getComputedStyle(el).borderRadius),el};
 }
 function photoFrame(){
  const img=hero.querySelector('.shot:first-child .scene-photo>img');
  const [x,y,w,h]=rect(img),[a,b]=projectLinework.sourceSize;
  const scale=Math.max(w/a,h/b);
  // All four pictures use centred cover. Their container already accounts for
  // the mobile crop, so a second percentage offset here would move the drawing.
  return [x+(w-a*scale)/2,y+(h-b*scale)/2,a*scale,b*scale];
 }
 function measure(){
  const bounds=hero.getBoundingClientRect(),w=bounds.width;
  const top=bounds.top+scrollY,bottom=bounds.bottom+scrollY;
  const h=Math.max(innerHeight,bottom),photo=photoFrame();
  const rows=many('#headline .row>span').map(lettering);
  if(!w||!h||!rows[0].box[2]||!photo[2]||top<=0)return null;
  const brand=mastRect(mast.querySelector('.brand img'));
  const header=[];
  for(const el of many('.mast-since,.mast-address,.mast-phones,.mast-mail,.order-call,.browse,.nav-unit,.site-search')){
   const box=mastRect(el);
   if(!visible(box))continue;
   if(el.matches('.order-call,.browse,.nav-unit,.site-search')){
    header.push({box,frame:el.matches('.order-call,.browse'),radius:parseFloat(getComputedStyle(el).borderRadius)});
    continue;
   }
   const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),range=document.createRange();
   const lines=[];
   for(let node=walker.nextNode();node;node=walker.nextNode()){
    if(!node.textContent.trim())continue;
    range.selectNodeContents(node);
    for(const r of range.getClientRects()){
     if(!r.width)continue;
     const y=r.top-mast.getBoundingClientRect().top;
     const row=lines.find(other=>Math.abs(other[1]-y)<4);
     if(!row)lines.push([r.x,y,r.width,r.height]);
     else{
      const x=Math.min(r.x,row[0]);
      row[2]=Math.max(r.right,row[0]+row[2])-x;row[0]=x;
      row[3]=Math.max(y+r.height,row[1]+row[3])-Math.min(y,row[1]);row[1]=Math.min(y,row[1]);
     }
    }
   }
   for(const box of lines)header.push({box});
  }
  const divider=mastRect(mast.querySelector('.mast-menu'));
  const actions=[controlShape(hero.querySelector('.actions .primary')),controlShape(hero.querySelector('.hero-plan'))];
  const nav=many('.scene-nav button').map(controlShape);
  const kicker=controlShape(one('#replay-draft')),credit=controlShape(hero.querySelector('.scene-credit'));
  const catalog=[],catalogTitle=lettering(one('#catalog-title'));
  for(const el of many('.catalog-search,.department-picker,.department,.category-photo,.category-name')){
   const box=rect(el);if(!visible(box))continue;
   const item={box};
   if(el.matches('.category-photo')){
    item.index=el.closest('.category').dataset.index;
    item.image=rect(el.querySelector('img'));
    item.radius=parseFloat(getComputedStyle(el).borderRadius);
   }else if(el.matches('.category-name'))item.label=true;
   else if(el.matches('.department')){
    const bg=getComputedStyle(el,'::before');
    const marker=one('.catalog-marker');
    if(el.getAttribute('aria-pressed')==='true'){
     item.tip=parseFloat(marker&&getComputedStyle(marker).getPropertyValue('--tip'))||18;
    }else box[2]=parseFloat(bg.width)||box[2];
    item.radius=parseFloat(bg.borderTopLeftRadius);
   }else Object.assign(item,controlShape(el));
   catalog.push(item);
  }
  return {w,h,top,bottom,photo,rows,actions,nav,header,brand,divider,kicker,credit,catalogTitle,catalog};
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
  let previous=null,elapsed=0,headElapsed=0,ready=false,released=null,heartbeat=0;
  session=finish;
  function removeSheets(){
   if(!paper)return;
   paper.room.node.remove();paper.head.node.remove();paper.lower?.node.remove();
   draw?.clear();paper=null;draw=null;
  }
  function finish(){
   if(done)return;
   done=true;clearTimeout(guard);cancelAnimationFrame(raf);
   controller.abort();removeSheets();session=null;
   root.classList.remove('draft-pending','draft-active','draft-requested');
   continueDrawing(elapsed>=2900?innerHeight:0,manual);
   document.dispatchEvent(new Event('draft:complete'));
  }
  function reflow(){
   const layout=measure();
   if(!layout)return false;
   const {w,h,top,bottom}=layout;
   const room=sheet('draft-sheet',w,bottom-top,top,devicePixelRatio||1,2700000);
   const head=sheet('draft-cap',w,top,0,2,1320000);
   const lower=h>bottom+1?sheet('draft-catalog',w,h-bottom,bottom,devicePixelRatio||1,1300000):null;
   const next={layout,room,head,lower};
   const paint=createProjectDrawing(next,projectLinework);
   removeSheets();paper=next;draw=paint;
   hero.querySelector('.wall').insertBefore(room.node,hero.querySelector('.showfoot'));
   mast.append(head.node);
   if(lower){lower.node.style.top=bottom+'px';document.body.append(lower.node)}
   root.classList.replace('draft-pending','draft-active');
   dirty=false;
   return true;
  }
  function watchdog(){
   heartbeat=performance.now();
   clearTimeout(guard);guard=setTimeout(finish,4200);
  }
  function releaseSections(now){
   if(released!==null||scrollY<=3)return;
   released=now;
   continueDrawing(elapsed>=2700?paper.layout.h:0,manual);
   document.dispatchEvent(new Event('draft:sections'));
  }
  function suspend(){
   clearTimeout(guard);cancelAnimationFrame(raf);raf=0;previous=null;
  }
  function step(now){
   raf=0;
   if(done||document.hidden)return;
   try{
    if(dirty&&!reflow()){finish();return}
    releaseSections(now);
    const {layout}=paper;
    const inView=scrollY<layout.bottom-1;
    const showHeader=headElapsed<1000&&!root.classList.contains('header-hidden');
    const dt=previous===null?0:Math.min(80,Math.max(0,now-previous));
    previous=now;
    if(inView)elapsed+=dt;
    if(inView||showHeader)headElapsed+=dt;
    if(elapsed>=duration){finish();return}
    const release=released===null?0:Math.min(1,(now-released)/170);
    if(now-heartbeat>1200)watchdog();
    draw(elapsed/1250,headElapsed,release);
    if(headElapsed>=1000)paper.head.node.remove();
    if(release>=1)paper.lower?.node.remove();
    if(!inView&&!showHeader&&release>=1){suspend();return}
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
   resume();
  }
  // Scrolling is not a request to skip the animation. Explicit use of a
  // covered control, including a horizontal swipe, still takes precedence.
  for(const name of ['pagehide','draft:slide'])window.addEventListener(name,finish,options);
  for(const name of ['click','focusin'])window.addEventListener(name,e=>{
   const el=e.target.closest?.('button,a,input,select');
   if(el&&!el.matches('#replay-draft')&&el.closest('.site-header,.panorama'))finish();
  },options);
  window.addEventListener('keydown',e=>{
   if(e.key==='Escape')finish();
  },options);
  function onScroll(){
   if(!dirty&&released!==null&&paper&&scrollY>=paper.layout.bottom-1&&
     (headElapsed>=1000||root.classList.contains('header-hidden')))return;
   resume();
  }
  window.addEventListener('scroll',onScroll,options);
  mast.addEventListener('transitionstart',e=>{
   if(e.target===mast&&e.propertyName==='transform'&&headElapsed<1000)onScroll();
  },options);
  window.addEventListener('resize',()=>{dirty=true;resume()},options);
  document.addEventListener('visibilitychange',()=>{
   if(!document.hidden){resume();return}
   suspend();
  },options);
  less.addEventListener?.('change',finish,options);
  // Считаем только отрисованные кадры видимой вкладки, после разбора всех встроенных ресурсов.
  guard=setTimeout(start,260);
  const photo=one('.scene-photo img');
  Promise.allSettled([document.fonts?.ready,photo?.decode?.(),mast.querySelector('.brand img')?.decode?.()]).then(start);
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

;// Only registered dialogs get a transient history entry. Filters, photo changes
// and player controls do not create an entry per interaction.
(() => {
 const panels = new Map();
 const current = () => history.state?.shopsArtPanel;
 let previous = current(), opening, closing = false, handoff;
 function register(id, options) {
  const selectors = [].concat(options.trigger);
  panels.set(id, {...options, selectors, trigger:selectors.join(',')});
  if (!options.header) return;
  const dialog = document.getElementById(id);
  const close = dialog?.querySelector('button.close'), title = dialog?.querySelector('h2');
  if (!close || !title) return;
  const head = document.createElement('div');
  head.className = 'drawer-head';
  dialog.prepend(head);
  head.append(close, title);
 }

 register('menu', {trigger:'[data-open="menu"]', header:true});
 register('catalog-all', {trigger:'[data-open="catalog-all"]', header:true});
 // A user opens a temporary window. Programmatic restoration of a link
 // (such as ?angle=...) is already a history step of its own.
 register('album', {trigger:['[data-sheet]','[data-enlarge]'],gesture:true});
 register('find', {trigger:'[data-open="find"]',gesture:true});
 register('quote', {trigger:'[data-open="quote"]',gesture:true});
 register('callback', {trigger:'[data-open="callback"]',gesture:true});
 // These two move an existing player or construct a fresh dialog on each open.
 register('atelier-dialog', {trigger:'.atelier-expand,.x-wide', reopen:() => document.querySelector('.atelier-expand')?.click()});
 register('case-study', {trigger:'.case-trigger', reopen:() => document.querySelector('.case-trigger')?.click()});
 register('lightbox', {
  trigger:'.workitem .open-project,.workitem .imgwrap',
  reopen:(dialog, trigger) => {
   if (dialog.querySelector('#fullproject[href]')) dialog.showModal();
   else trigger?.click();
  }
 });
 register('atlas-pick', {
  // Marker count changes with orientation. An index among all pins would
  // put the wrong control on screen after rotating a phone.
  trigger:['.atlas-all','.atlas-search','.atlas-count','.atlas-pin'],
  handoff:'.atlas-index button',
  reopen:(dialog, trigger) => {
   if (dialog.querySelector('.atlas-index button') || dialog.querySelector('input').value) dialog.showModal();
   else (trigger && !trigger.matches('.atlas-pin') ? trigger : document.querySelector('.atlas-search')).click();
  }
 });
 // Window listeners can run in registration order for popstate. Let the
 // gallery itself decide whether this step returns from a dialog.
 const retaining = () => !current() && ['album','quote'].includes(previous?.id);
 window.saPanelHistory = {register,retaining};

 function source(entry) {
  if (entry.parent) return source(entry.parent);
  const selector = panels.get(entry.id)?.selectors[entry.kind || 0];
  return selector ? document.querySelectorAll(selector)[entry.index] : null;
 }
 function snapshot(id, trigger) {
  const {selectors} = panels.get(id);
  const kind = Math.max(0, selectors.findIndex(selector => trigger?.matches(selector)));
  const buttons = document.querySelectorAll(selectors[kind]);
  const r = trigger?.getBoundingClientRect();
  const offset = r?.height ? (r.top + r.height / 2) / innerHeight : .5;
  return {id, kind, hash:location.hash, y:scrollY, width:innerWidth, height:innerHeight,
          index:Array.prototype.indexOf.call(buttons, trigger), offset};
 }
 function remember(id) {
  const options = panels.get(id);
  if (closing || !options) return;
  if (options.gesture && opening?.id !== id) return;
  if (current() && !(id === 'quote' && current().id === 'album')) return;
  const entry = opening?.id === id ? opening : snapshot(id, document.activeElement);
  if (current()) {
   // The quote replaces the photo dialog. No form text is copied to history.
   entry.parent = current();
   history.replaceState({...history.state,shopsArtPanel:entry},'');
  } else history.pushState({...history.state, shopsArtPanel:entry}, '');
  previous = entry;
 }
 function restore(entry) {
  if (!entry || !panels.has(entry.id) || document.querySelector('dialog[open]')) return;
  const dialog = document.getElementById(entry.id), options = panels.get(entry.id);
  if (options.reopen) options.reopen(dialog, source(entry));
  else dialog?.showModal();
 }
 function restoreScroll(entry) {
  // Native restoration runs after popstate. Wait for the player to return
  // to its slot, and use the original trigger as the reference on rotation.
  const url = location.href;
  requestAnimationFrame(() => requestAnimationFrame(() => {
   if (current() || location.href !== url || document.querySelector('dialog[open]')) return;
   const origin = entry.parent || entry;
   let anchor = source(origin);
   if (anchor?.matches('.imgwrap')) anchor = anchor.closest('a');
   if (!anchor?.offsetWidth && entry.id === 'catalog-all') anchor = document.querySelector('.department-picker');
   if (!anchor?.offsetWidth && entry.id === 'atelier-dialog') anchor = document.querySelector('.x-wide');
   if (document.activeElement === document.body) anchor?.focus({preventScroll:true});
   let y = origin.y;
   const resized=innerWidth !== origin.width || innerHeight !== origin.height;
   // Selecting a photograph can change the height of the gallery above the
   // clicked card. Preserve the visible position of the button in that case.
   if (resized || (origin.id === 'album' && anchor?.matches('[data-sheet],[data-enlarge]'))) {
    const rect = anchor?.getBoundingClientRect();
    if (rect?.height) {
     const center = innerHeight * (resized ? Math.max(.18, Math.min(.82, origin.offset)) : origin.offset);
     y = scrollY + rect.top + rect.height / 2 - center;
    }
   }
   // Cancel any native smooth jump to the old #model anchor even if the
   // browser has not yet moved the first pixel of that jump.
   scrollTo({top:y, behavior:'instant'});
  }));
 }
 function leave(callback) {
  if (closing) return;
  closing = true;
  handoff = callback;
  history.back();
 }

 document.addEventListener('click', event => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const panel = target.closest('dialog[open]');
  if (!panel) {
   opening = null;
   for (const [id, options] of panels) {
    if (options.gesture && !event.isTrusted) continue;
    const trigger = target.closest(options.trigger);
    if (trigger) { opening = snapshot(id, trigger); break; }
   }
   return;
  }
  if (panel.id !== current()?.id || event.defaultPrevented) return;
  const options = panels.get(panel.id);
  if (!options) return;
  // Transfer ownership before a second dialog opens or a map result changes
  // the city/album URL. Replay the action only after the parent entry is back.
  const next = target.closest('[data-open]') || (options.handoff && target.closest(options.handoff));
  if (next) {
   if (panel.id === 'album' && next.dataset.open === 'quote') {
    opening = snapshot('quote', next);
    return;
   }
   event.preventDefault();
   event.stopImmediatePropagation();
   leave(() => { if (next.isConnected && panel.open) next.click(); });
   return;
  }
  const link = target.closest('a[href]');
  if (!link || link.origin !== location.origin || link.target || link.hasAttribute('download')
      || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
  // The results handler keeps its own term, filters, scroll and focused link.
  if (panel.id === 'find') return;
  if (link.id === 'quote-source') {
   event.preventDefault();
   event.stopImmediatePropagation();
   leave(() => { if (link.isConnected && panel.open) link.click(); });
   return;
  }
  // The destination takes the transient slot. Back returns to the page once.
  event.preventDefault();
  const {shopsArtPanel, ...rest} = history.state;
  history.replaceState(rest, '');
  previous = null;
  panel.close();
  location.replace(link.href);
 }, true);

 document.addEventListener('beforetoggle', event => {
  if (event.newState === 'open' && event.target.matches('dialog')) remember(event.target.id);
  if (event.newState === 'closed' && panels.has(event.target.id) &&
      current()?.id === event.target.id && !opening &&
      !(event.target.id === 'find' && history.state?.saSearch)) leave();
 }, true);
 // Older browsers may not dispatch a toggle event on <dialog>.
 document.addEventListener('click', () => {
  if (opening && document.getElementById(opening.id)?.open) remember(opening.id);
  opening = null;
 });
 document.addEventListener('close', event => {
  const panel = event.target;
  if (panel.id === 'find' && history.state?.saSearch) return;
  if (!panel.open && panels.has(panel.id) && current()?.id === panel.id) leave();
 }, true);
 window.addEventListener('popstate', () => {
  const entry = current(), from = previous, step = handoff;
  previous = entry;
  closing = false;
  handoff = null;
  if (step) { step(); return; }
  if (from && panels.has(from.id) && from.id !== entry?.id) {
   const panel = document.getElementById(from.id);
   if (panel?.open) panel.close();
   // A same-page result uses a new fragment. Let the browser scroll to
   // that target instead of refocusing the search icon above the grid.
   if (!entry && (from.id !== 'find' || from.hash === location.hash)) restoreScroll(from);
  }
  restore(entry);
 });
 // Deferred scripts create the display-case player and the atlas controls.
 window.addEventListener('pageshow', event => {
  const entry=current();
  if (!event.persisted && panels.get(entry?.id)?.gesture && !document.querySelector('dialog[open]')) {
   // A reload cannot restore a previous document's unsent form or zoom state.
   const {shopsArtPanel,...rest}=history.state;
   history.replaceState(rest,'');
   previous=null;
   return;
  }
  restore(entry);
 });
})();


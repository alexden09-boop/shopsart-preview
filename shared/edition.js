(() => {
 'use strict';
 const panel=document.querySelector('.ed-panel');
 if(!panel)return;
 const $=sel=>panel.querySelector(sel);
 const box=$('.ed-media'), dialog=$('.ed-dialog'), view=$('.ed-view'), screen=$('.ed-screen');
 const expand=$('.ed-expand'), play=$('.ed-play'), count=$('.ed-count'), notice=$('.ed-notice');
 const steps=$('.ed-steps'), buttons=Array.from(steps.children), side=$('.ed-side');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const story=panel.id==='stories';
 const save=!!navigator.connection?.saveData;
 let visible=false, manual=false, inMotion=false, resume=false, started=false;
 let activate, toggle, travel, enter, moving, done=false;
 const two=x=>String(x).padStart(2,'0');
 function status(running,end=false){
  inMotion=running;done=end;
  view.dataset.state=running?'playing':end?'ended':'paused';
  const action=running?'Пауза':end?'Смотреть сначала':story?'Смотреть историю':'Воспроизвести';
  play.setAttribute('aria-label',action);
  play.title=action;
 }
 function mark(i){
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
 }
 function hand(){
  manual=true;resume=false;
 }
 function fullscreen(){
  if(dialog.open){dialog.close();return}
  hand();
  box.style.height=box.offsetHeight+'px';
  side.style.minHeight=side.offsetHeight+'px';
  move(dialog,view);
  move(dialog,steps);
  dialog.showModal();
  expand.setAttribute('aria-label','Свернуть');
  expand.focus({preventScroll:true});
  moving(true);
 }
 function move(parent,el,first=null){
  if(parent.moveBefore)parent.moveBefore(el,first);
  else parent.insertBefore(el,first);
 }
 dialog.addEventListener('close',()=>{
  move(box,view);
  move(side,steps,side.firstChild);
  box.style.height='';side.style.minHeight='';
  expand.setAttribute('aria-label','На весь экран');
  expand.focus({preventScroll:true});
  moving(false);exposure();
 });
 expand.addEventListener('click',fullscreen);
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
 play.addEventListener('click',()=>{hand();toggle()});
 buttons.forEach((b,i)=>b.addEventListener('click',()=>{hand();activate(i)}));
 dialog.addEventListener('keydown',e=>{
  if(e.target.matches('input,select')||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
   e.preventDefault();e.stopPropagation();hand();travel(e.key==='ArrowRight'?1:-1);
  }else if(e.key===' '&&e.target===dialog){
   e.preventDefault();hand();toggle();
  }
 });
 function exposure(){
  const show=(dialog.open||visible)&&!document.hidden;
  if(!show){
   if(inMotion){toggle();resume=true}
   return;
  }
  if(!started){
   started=true;
   enter(!manual&&!save&&!reduce.matches);
  }else if(resume){
   resume=false;
   if(!inMotion&&!done&&!reduce.matches)toggle();
  }
 }
 if(story){
  // Injected only within edition.js's story branch. Preserve raw IDs for all
// incoming and outgoing URLs while ordinary next/previous skips repeats.
const shotGroups={"/shopsart-preview/fotografii-torgovoj-mebeli-detskogo-magazina-emelya-iz-kollekcii-karamel/":[[1,10],[2],[3],[4],[5],[6],[7],[8],[9],[11],[12],[13],[14],[15],[16],[17],[18],[19],[20],[21],[22],[23],[24],[25],[26],[27],[28],[29],[30],[31],[32],[33]]};
const storyAlbums=window.saStories.map(album=>{
 const numbers=album.photos.map((frames,s)=>shotGroups[album.routes[s]] || frames.map((_,i)=>[i+1]));
 return {
  ...album,numbers,
  photos:numbers.map((ids,s)=>ids.map(([first])=>album.photos[s][first-1])),
  starts:numbers.map((ids,s)=>ids.findIndex(group=>group.includes(album.starts[s]))+1)
 };
});

  const albums=storyAlbums, select=$('.ed-picker select'), title=$('.ed-picker h2');
  const locationLine=$('.ed-location'), slides=$('.ed-slides'), link=$('.ed-link');
  const query=new URL(location.href).searchParams;
  let album=albums.find(x=>x.key===query.get('story'))||albums[0];
  let stage=[1,2,3].includes(+query.get('step'))?Number(query.get('step'))-1:0;
  const requested=Number(query.get('shot'));
  const sourceShot=()=>album.numbers[stage][index][0];
  const initial=album.numbers[stage].findIndex(ids=>ids.includes(requested));
  let index=initial<0?album.starts[stage]-1:initial;
  let ticket=0, timer=0, ready=false;
  const name=()=>buttons[stage].querySelector('b').textContent;
  const total=()=>album.photos[stage].length;
  function describe(){
   select.value=album.key;
   $('.ed-number').textContent=two(albums.indexOf(album)+1)+' / '+two(albums.length);
   title.textContent=album.name;
   locationLine.textContent=album.place;
   buttons.forEach((b,i)=>b.querySelector('small').textContent=album.photos[i].length);
   dialog.setAttribute('aria-label',album.name+' · '+name());
   mark(stage);
   count.textContent=two(index+1)+' / '+two(total());
   link.href=album.routes[stage]+'?shot='+sourceShot();
   link.firstChild.nodeValue=['Открыть чертежи ','Открыть визуализации ','Открыть фотографии '][stage];
   slides.setAttribute('aria-label',album.name+' · '+name()+'. Открыть крупнее');
  }
  function writeURL(){
   const url=new URL(location.href);
   url.searchParams.set('story',album.key);url.searchParams.set('step',stage+1);
   url.searchParams.set('shot',sourceShot());
   url.hash=panel.id;
   history.replaceState(history.state,'',url);
  }
  function halt(end=false){
   clearTimeout(timer);
   status(false,end);
   slides.classList.remove('ed-running');
  }
  function wait(){
   clearTimeout(timer);
   if(!inMotion||!ready)return;
   if(stage===2){halt(true);return}
   slides.classList.remove('ed-running');
   void slides.offsetWidth;
   slides.classList.add('ed-running');
   timer=setTimeout(()=>{if(inMotion)pick(stage+1,true)},3400);
  }
  function render(){
   const id=++ticket;
   clearTimeout(timer);ready=false;
   describe();notice.hidden=true;
   slides.classList.remove('ed-running');
   const img=new Image();
   img.alt=album.name+' · '+name()+', '+(index+1)+' из '+total();
   img.draggable=false;
   img.decoding='async';
   if(stage===0&&index===album.starts[0]-1){
    const [zoom,x,y]=album.planFocus;
    img.className='ed-drawing';
    img.style.setProperty('--ed-zoom',zoom);
    img.style.transformOrigin=x+'% '+y+'%';
   }
   img.onload=async()=>{
    try{await img.decode()}catch{}
    if(ticket!==id)return;
    // A few archived covers survive only as thumbnails. Avoid blowing them up.
    if(img.naturalWidth<500)img.style.objectFit='scale-down';
    const old=slides.lastElementChild;
    slides.replaceChildren(...(old?[old]:[]),img);
    ready=true;
    if(old&&!reduce.matches){
     const keys=stage?[{opacity:0,transform:'scale(1.035)'},{opacity:1,transform:'scale(1)'}]:
        [{opacity:0},{opacity:1}];
     img.animate(keys,
       {duration:660,easing:'cubic-bezier(.22,.7,.2,1)'});
     old.animate([{opacity:1},{opacity:0}],{duration:570,fill:'forwards'}).finished.then(()=>old.remove(),()=>{});
    }else old?.remove();
    wait();
   };
   img.onerror=()=>{
    if(ticket!==id)return;
    halt();slides.replaceChildren();
    notice.textContent='Не удалось загрузить кадр. Выберите другой или откройте альбом.';
    notice.hidden=false;
   };
   if(stage)img.dataset.fidelity='photo';
   img.src=album.photos[stage][index];
  }
  function pick(i,auto=false){
   if(!auto)halt();
   stage=i;
   index=album.starts[stage]-1;
   render();
   if(!auto||manual)writeURL();
  }
  activate=i=>pick(i);
  travel=amount=>{
   halt();
   index=(index+amount+total())%total();
   render();writeURL();
  };
  toggle=()=>{
   if(inMotion){halt();return}
   status(true);
   if(stage===2)pick(0,true);
   else if(!ready)render();
   else wait();
  };
  select.addEventListener('change',()=>{
   hand();album=albums.find(x=>x.key===select.value)||albums[0];pick(0);
  });
  $('.ed-prev').addEventListener('click',()=>{hand();travel(-1)});
  $('.ed-next').addEventListener('click',()=>{hand();travel(1)});
  let touch=null;
  slides.tabIndex=0;
  slides.setAttribute('role','button');
  slides.addEventListener('keydown',e=>{
   if(e.key==='Enter'||e.key===' '){e.preventDefault();fullscreen()}
   else if(!dialog.open&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();hand();travel(e.key==='ArrowLeft'?-1:1);
   }
  });
  slides.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0)touch=[e.clientX,e.clientY]});
  slides.addEventListener('pointercancel',()=>{touch=null});
  slides.addEventListener('pointerup',e=>{
   if(!touch)return;
   const x=e.clientX-touch[0],y=e.clientY-touch[1];touch=null;
   if(Math.abs(x)>36&&Math.abs(x)>Math.abs(y)*1.3){hand();travel(x<0?1:-1)}
   else if(Math.abs(x)+Math.abs(y)<10)fullscreen();
  });
  moving=()=>{};
  enter=auto=>{
   if(manual&&slides.children.length)return;
   status(auto&&!query.has('story')&&stage===0);
   render();
  };
  describe();
 }else{
  const data=window.saCraft, seek=$('.ed-seek'), video=$('video');
  const master=video.dataset.full;
  const light=window.saClip?.(master)||master;
  const stamp=t=>'0:'+two(Math.floor(t/30));
  const nearest=n=>data.frames.reduce((a,f,i)=>Math.abs(f-n)<Math.abs(data.frames[a]-n)?i:a,0);
  let frame=0, active=-1, raf=0, pending=null, stills=false, serial=0;
  video.muted=true;
  function paint(value){
   frame=Math.max(0,Math.min(480,Math.round(value)));
   const i=stills?nearest(frame):data.cuts.reduce((p,k,j)=>frame>=k?j:p,0);
   if(active!==i){
    active=i;mark(i);
    video.setAttribute('aria-label',buttons[i].querySelector('b').textContent);
   }
   seek.value=frame;
   seek.style.setProperty('--pos',(frame/4.8)+'%');
   seek.setAttribute('aria-valuetext',buttons[i].querySelector('b').textContent+', '+stamp(frame));
   const label=stamp(frame)+' / 0:16';
   if(count.textContent!==label)count.textContent=label;
  }
  function stop(end=false){
   serial++;video.pause();cancelAnimationFrame(raf);status(false,end);
  }
  function update(){
   if(!inMotion||video.ended)return;
   if(!video.seeking&&pending===null)paint(video.currentTime*30);
   raf=requestAnimationFrame(update);
  }
  function load(original=false){
   if(stills)return;
   if(video.hasAttribute('src')&&(!original||video.dataset.retry||video.getAttribute('src')===master))return;
   pending=frame;
   video.src=original?master:light;
   video.preload='auto';
   video.load();
  }
  function jump(n){
   n=Math.max(0,Math.min(480,n));
   if(stills){
    const i=nearest(n);video.poster=data.posters[i];paint(data.frames[i]);return;
   }
   load(dialog.open);
   if(video.readyState){pending=null;video.currentTime=n/30}
   else pending=n;
   paint(n);
  }
  function run(){
   if(stills||inMotion)return;
   const id=++serial;
   load(dialog.open);
   if(frame>=480)jump(0);
   status(true);
   video.play().then(()=>{if(id===serial)update()}).catch(()=>{if(id===serial)stop()});
  }
  video.addEventListener('loadedmetadata',()=>{if(pending!==null)jump(pending)});
  video.addEventListener('ended',()=>{stop(true);paint(480)});
  video.addEventListener('error',()=>{
   if(stills)return;
   const retry=light!==master&&!video.dataset.retry;
   const playing=inMotion;
   stop();
   if(retry){
    video.dataset.retry='1';pending=frame;
    video.src=video.getAttribute('src')===master?light:master;
    video.load();
    if(playing)run();
    return;
   }
   stills=true;video.removeAttribute('src');video.load();
   play.hidden=true;seek.hidden=true;count.hidden=true;
   jump(frame);
  });
  activate=i=>{stop();jump(data.frames[i]);status(false,i===buttons.length-1)};
  travel=amount=>activate(Math.max(0,Math.min(buttons.length-1,active+amount)));
  toggle=()=>inMotion?stop():run();
  video.addEventListener('click',()=>{hand();toggle()});
  seek.addEventListener('input',()=>{hand();stop();jump(+seek.value)});
  moving=full=>{
   if(stills)return;
   const running=inMotion;
   stop(frame===480&&!running);
   if(full&&!video.dataset.retry)load(true);
   if(video.hasAttribute('src'))jump(frame);
   if(running)run();
  };
  enter=auto=>{
   if(manual)return;
   if(auto)run();
   else{paint(480);status(false,true)}
  };
  paint(0);
 }
 reduce.addEventListener?.('change',()=>{
  if(reduce.matches&&inMotion){hand();toggle()}
 });
 document.addEventListener('visibilitychange',exposure);
 if('IntersectionObserver' in window){
  const watcher=new IntersectionObserver(entries=>{
   const e=entries.at(-1);
   const ratio=e.intersectionRect.height/Math.max(1,Math.min(e.boundingClientRect.height,innerHeight));
   const next=e.isIntersecting&&ratio>(visible ? .08 : .48);
   if(visible!==next){visible=next;exposure()}
  },{threshold:Array.from({length:21},(_,i)=>i/20)});
  watcher.observe(box);
 }else{visible=true;exposure()}
})();

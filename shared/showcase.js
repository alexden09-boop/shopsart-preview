/* One physical assembly, two directions. Timings match model.py at 30 fps. */
(()=>{
 const asset={"video":"case-3a601b1f3548.mp4","reverse":"return-0d4bf2a38db9.mp4","stills":["case-0-9f7765d6da2b.webp","case-46-e66a1cd033ed.webp","case-79-08e1702638ab.webp","case-116-a0cb390a1c1d.webp","case-145-504f74633b47.webp","case-174-31c8c7624643.webp","case-210-3dabf2686d37.webp"]}, root='/shopsart-preview/shared/case/';
 const target=document.querySelector('#plan>div:first-child,.split-intro .leadtext');
 if(!target)return;
 const steps=[
  [0,'Витрина в сборе','Стеклянный колпак повторяет изгиб основания. Свет спрятан под верхней кромкой.'],
  [46,'Стекло','Колпак приподнимается целиком. Его нижний профиль обрамляет стекло по периметру.'],
  [79,'Подсветка','Внутри рамки проходит световая лента. Рассеиватель направляет свет на выкладку.'],
  [116,'Стойки','Четыре тонкие опоры удерживают световую рамку над лотками.'],
  [145,'Крепления и лотки','Опоры садятся на штифты. Между креплениями помещается съёмная вставка с мягкими лотками.'],
  [174,'Столешница','Каменная плита выступает за край корпуса и служит опорой для всей экспозиции.'],
  [210,'Корпус и цоколь','Вертикальные рейки огибают углы корпуса. Утопленный цоколь открывает нижнюю кромку фасада.']
 ];
 const svg=d=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
 const button=document.createElement('button');
 button.type='button';button.className='case-trigger';button.setAttribute('aria-haspopup','dialog');
 button.innerHTML='<img loading="lazy" alt="" width="58" height="58" src="'+root+asset.stills[6]+'"><span>Разобрать витрину<small>3D-модель по слоям</small></span>'+svg('M6 18 18 6M6 6h12v12');
 target.append(button);
 const dialog=document.createElement('dialog');
 dialog.id='case-study';dialog.setAttribute('aria-labelledby','cs-heading');
 dialog.innerHTML=`
  <button type="button" class="cs-exit" aria-label="Закрыть модель">${svg('M6 6l12 12M6 18 18 6')}</button>
  <div class="cs-layout">
   <div class="cs-left">
    <div class="cs-stage" role="group" aria-label="Разбор ювелирной витрины">
     <img class="cs-still" loading="lazy" alt="Ювелирная витрина" src="${root+asset.stills[0]}">
     <video muted playsinline disablepictureinpicture preload="none" aria-hidden="true"></video>
     <video muted playsinline disablepictureinpicture preload="none" aria-hidden="true"></video>
    </div>
    <div class="cs-controls">
     <button class="cs-play" type="button" aria-label="Разобрать"></button>
     <input type="range" min="0" max="210" step="1" value="0" aria-label="Степень разбора витрины">
     <button class="cs-return" type="button" aria-label="Собрать обратно">${svg('M4 10a8 8 0 1 1 2 8M4 4v6h6')}</button>
    </div>
   </div>
   <div class="cs-info">
    <div class="cs-intro">Демонстрационная модель</div>
    <h2 id="cs-heading">Ювелирная витрина<span>.</span></h2>
    <div class="cs-steps" role="group" aria-label="Этапы разбора">
     ${steps.map((s,i)=>'<button type="button"><span>0'+(i+1)+'</span>'+s[1]+'</button>').join('')}
    </div>
    <p class="cs-note" aria-live="polite"></p>
   </div>
  </div>`;
 const one=sel=>dialog.querySelector(sel);
 const range=one('input'),stage=one('.cs-stage'),still=one('.cs-still'),note=one('.cs-note');
 const clips=Array.from(dialog.querySelectorAll('video')),keys=Array.from(dialog.querySelectorAll('.cs-steps button'));
 const play=one('.cs-play'),reverse=one('.cs-return');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const marks=steps.map(s=>s[0]);
 const nearest=n=>marks.reduce((a,b,i)=>Math.abs(n-b)<Math.abs(n-marks[a])?i:a,0);
 let frame=0,active=-1,ticket=0,raf=0,playing=false,back=false,failed=false,release;
 const playIcon=svg('M7 4v16l13-8Z'),pauseIcon=svg('M8 5v14M16 5v14');
 function paint(n){
  frame=Math.max(0,Math.min(210,Math.round(n)));
  range.value=frame;
  range.style.setProperty('--pos',frame/2.1+'%');
  const i=nearest(frame);
  if(active!==i){
   active=i;
   keys.forEach((key,j)=>key.setAttribute('aria-pressed',String(i===j)));
   note.textContent=steps[i][2];
   range.setAttribute('aria-valuetext',steps[i][1]);
   still.alt=steps[i][1];
  }
  if(play.dataset.running!==String(playing)){
   play.dataset.running=String(playing);
   play.innerHTML=playing?pauseIcon:playIcon;
  }
  play.setAttribute('aria-label',playing?'Пауза':failed||reduced.matches?'Следующий этап':frame===210?'Повторить разбор':'Продолжить разбор');
  reverse.disabled=frame===0;
 }
 function stop(){
  ++ticket;cancelAnimationFrame(raf);
  clips.forEach(c=>c.pause());playing=false;paint(frame);
 }
 function show(el){
  clips.forEach(c=>c.classList.toggle('cs-show',c===el));
 }
 function snap(n){
  stop();
  const i=nearest(n);
  still.src=root+asset.stills[i];show(still);paint(marks[i]);
 }
 function fail(id){
  if(id!==ticket)return;
  failed=true;snap(frame);
 }
 function travel(to,scrub=false){
  stop();
  if(reduced.matches||failed){snap(to);return}
  const id=ticket;
  const from=frame,rev=!scrub&&to<from;
  back=rev;
  const clip=clips[rev?1:0];
  const pos=()=>Math.round(30*clip.currentTime);
  const now=()=>rev?210-pos():pos();
  const start=(rev?210-from:from)/30;
  if(scrub)paint(to);
  function arrive(){
   if(id!==ticket)return;
   show(clip);
   if(scrub||from===to){paint(to);return}
   playing=true;paint(from);
   function tick(){
    if(id!==ticket)return;
    const n=now();
    if(clip.ended||(rev?n<=to:n>=to)){
     stop();clip.currentTime=(rev?210-to:to)/30;paint(to);return;
    }
    paint(n);raf=requestAnimationFrame(tick);
   }
   clip.play().then(()=>{if(id===ticket)tick()}).catch(()=>fail(id));
  }
  function seek(){
   if(id!==ticket)return;
   clip.onloadedmetadata=null;
   const at=scrub?to/30:start;
   if(Math.abs(clip.currentTime-at)<.004&&clip.readyState>=2&&!clip.seeking){arrive();return}
   clip.onseeked=()=>{clip.onseeked=null;arrive()};
   clip.currentTime=at;
  }
  clip.onerror=()=>fail(id);
  if(!clip.getAttribute('src')){
   clip.muted=true;clip.preload='auto';
   clip.onloadedmetadata=seek;
   const url=root+(rev?asset.reverse:asset.video);
   clip.src=window.saClip?.(url)||url;
  }else if(clip.readyState>=1)seek();
  else clip.onloadedmetadata=seek;
 }
 function toggle(){
  if(playing){stop();return}
  if(failed||reduced.matches){snap(marks[(active+1)%marks.length]);return}
  if(frame===210){back=false;snap(0)}
  travel(back&&frame>0?0:210);
 }
 play.onclick=toggle;
 reverse.onclick=()=>travel(0);
 keys.forEach((key,i)=>key.onclick=()=>travel(marks[i]));
 range.oninput=()=>travel(+range.value,true);
 range.onkeydown=e=>{
  if((failed||reduced.matches)&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();snap(marks[Math.min(6,Math.max(0,active+(['ArrowRight','ArrowUp'].includes(e.key)?1:-1)))]);
  }
 };
 let drag=null;
 stage.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  drag={x:e.clientX,n:frame,changed:false,id:e.pointerId};
  stage.setPointerCapture(e.pointerId);
 };
 stage.onpointermove=e=>{
  if(e.pointerId!==drag?.id)return;
  const dx=e.clientX-drag.x;
  if(Math.abs(dx)>5)drag.changed=true;
  if(drag.changed)travel(Math.max(0,Math.min(210,drag.n+dx*270/stage.clientWidth)),true);
 };
 stage.onpointerup=e=>{
  if(e.pointerId===drag?.id&&!drag.changed)toggle();
  drag=null;
 };
 stage.onpointercancel=()=>drag=null;
 let intro;
 button.onclick=()=>{
  if(!dialog.isConnected)document.body.append(dialog);
  release=document.querySelector('.atelier')?.pauseForCase?.();
  failed=false;back=false;active=-1;
  snap(0);dialog.showModal();dialog.scrollTop=0;
  if(!reduced.matches)intro=setTimeout(()=>travel(210),550);
 };
 for(const name of ['pointerdown','keydown'])dialog.addEventListener(name,()=>clearTimeout(intro),true);
 one('.cs-exit').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{clearTimeout(intro);drag=null;stop();dialog.remove();release?.();release=null});
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
 reduced.addEventListener('change',()=>{if(dialog.open&&reduced.matches)snap(frame)});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open){clearTimeout(intro);stop()}});
})();

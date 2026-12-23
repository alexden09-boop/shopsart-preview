// Independent of the 3D timeline. The original HTML includes native controls
// for clients without JS. Install the entire replacement before hiding them.
(() => {
 const videos = document.querySelectorAll('.local-film > video[controls]');
 const icons = {
  play:'<path fill="currentColor" stroke="none" d="M5 3.8c0-1 1-1.6 1.9-1.1l14 8.2a1.3 1.3 0 0 1 0 2.2l-14 8.2A1.3 1.3 0 0 1 5 20.2Z"/>',
  pause:'<path stroke-width="4" d="M7.5 5v14m9-14v14"/>',
  sound:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  silent:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
  expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  shrink:'<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5m-16 0h5v5"/>',
  pip:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M12 12h7v5h-7z"/>'
 };
 const label=(el,name,icon)=>{
  if(el.getAttribute('aria-label')===name)return;
  el.setAttribute('aria-label',name);
  el.title=name;
  if(icon)el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[icon]+'</svg>';
 };
 const make=(parent,tag,cls)=>{
  const el=document.createElement(tag);
  el.className='film-'+cls;
  parent.append(el);
  return el;
 };
 const button=(parent,cls,name,icon,action)=>{
  const el=make(parent,'button',cls);
  el.type='button';
  label(el,name,icon);
  el.addEventListener('click',action);
  return el;
 };
 const slider=(bar,cls,name,step)=>{
  const el=make(bar,'input',cls);
  el.type='range'; el.min='0'; el.max='1'; el.step=step; el.value='0';
  label(el,name);
  return el;
 };
 const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
 for(const v of videos){
  const area=document.createElement('div');
  area.className='film-player';
  area.setAttribute('role','group');
  area.setAttribute('aria-label',v.getAttribute('aria-label'));
  const picture=make(area,'div','picture');
  const start=button(picture,'start','Смотреть видео','play',toggle);
  start.tabIndex=-1;
  const bar=make(area,'div','bar');
  const play=button(bar,'toggle','Воспроизвести','play',toggle);
  const seek=slider(bar,'seek','Перемотка, секунды','any');
  const time=make(bar,'span','time');
  time.setAttribute('aria-hidden','true');
  const mute=button(bar,'mute','Выключить звук','sound',()=>{
   const wasSilent=v.muted||!v.volume;
   if(!v.volume)v.volume=1;
   v.muted=!wasSilent;
  });
  const volume=slider(bar,'volume','Громкость','.02');
  volume.addEventListener('input',()=>{
   v.volume=Number(volume.value);
   v.muted=!v.volume;
   audio();
  });
  if(document.pictureInPictureEnabled && v.requestPictureInPicture){
   const pip=button(bar,'pip','Картинка в картинке','pip',async()=>{
    try {
     if(document.pictureInPictureElement===v)await document.exitPictureInPicture();
     else await v.requestPictureInPicture();
    } catch { pip.hidden=true; }
   });
   v.addEventListener('enterpictureinpicture',()=>label(pip,'Вернуть видео на страницу','pip'));
   v.addEventListener('leavepictureinpicture',()=>label(pip,'Картинка в картинке','pip'));
  }
  if((document.fullscreenEnabled&&area.requestFullscreen)||v.webkitEnterFullscreen){
   const full=button(bar,'full','На весь экран','expand',async()=>{
    try {
     if(document.fullscreenElement===area)await document.exitFullscreen();
     else if(document.fullscreenEnabled && area.requestFullscreen)await area.requestFullscreen();
     else v.webkitEnterFullscreen();
    } catch { if(v.webkitEnterFullscreen && v.webkitSupportsFullscreen)v.webkitEnterFullscreen(); }
   });
   area.addEventListener('fullscreenchange',()=>{
    const large=document.fullscreenElement===area;
    label(full,large?'Свернуть':'На весь экран',large?'shrink':'expand');
   });
  }
  const problem=make(area,'div','problem');
  problem.setAttribute('role','status');
  problem.hidden=true;
  const message=make(problem,'span','reason');
  const link=make(problem,'a','direct');
  link.href=v.src;
  link.textContent='Открыть MP4';
  function failed(){
   message.textContent=v.error?'Не удалось загрузить видео.':'Браузер не запустил видео.';
   problem.hidden=false;
  }
  function toggle(){
   if(!v.paused){v.pause();return}
   if(v.error)v.load();
   if(v.ended)v.currentTime=0;
   v.play()?.catch(e=>{if(e.name!=='AbortError')failed()});
  }
  function state(){
   const idle=v.paused||v.ended;
   if(!idle){
    problem.hidden=true;
    for(const other of videos)if(other!==v && !other.paused)other.pause();
    if(document.activeElement===start)play.focus({preventScroll:true});
   }
   start.hidden=!idle;
   label(play,idle?(v.ended?'Повторить':'Воспроизвести'):'Пауза',idle?'play':'pause');
  }
  function audio(){
   const off=v.muted||!v.volume;
   label(mute,off?'Включить звук':'Выключить звук',off?'silent':'sound');
   volume.value=off?'0':String(v.volume);
   volume.style.setProperty('--played',(off?0:v.volume*100)+'%');
   volume.setAttribute('aria-valuetext',Math.round(Number(volume.value)*100)+'%');
  }
  let requested=null, seekingFrame=0;
  function progress(){
   const duration=Number.isFinite(v.duration)?v.duration:0;
   seek.disabled=!duration;
   seek.max=String(duration||1);
   const elapsed=Math.min(requested??(v.currentTime||0),duration);
   const position=clock(elapsed);
   const total=duration?clock(duration):'–:––';
   seek.value=String(elapsed);
   seek.style.setProperty('--played',(duration?elapsed*100/duration:0)+'%');
   seek.setAttribute('aria-valuetext',position+' из '+total);
   const display=position+' / '+total;
   if(time.textContent!==display)time.textContent=display;
  }
  // Only dispatch the next seek once the decoder has committed the previous
  // one. Otherwise a quick scrub can land on the first frame in WebKit.
  function commit(){
   seekingFrame=0;
   if(requested===null||v.seeking)return;
   const target=requested;
   requested=null;
   if(Math.abs(v.currentTime-target)>.005)v.currentTime=target;
  }
  function jump(seconds){
   if(!Number.isFinite(v.duration))return;
   requested=Math.max(0,Math.min(v.duration,seconds));
   progress();
   if(!seekingFrame)seekingFrame=requestAnimationFrame(commit);
  }
  v.addEventListener('seeked',()=>{if(!seekingFrame)commit()});
  seek.addEventListener('input',()=>jump(Number(seek.value)));
  seek.addEventListener('keydown',e=>{
   const delta={ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1,PageUp:5,PageDown:-5}[e.key];
   if(!delta && e.key!=='Home' && e.key!=='End')return;
   e.preventDefault();
   jump(e.key==='Home'?0:e.key==='End'?v.duration:(requested??Number(seek.value))+delta);
  });
  v.addEventListener('click',toggle);
  for(const name of ['play','pause','ended'])v.addEventListener(name,state);
  for(const name of ['timeupdate','durationchange','loadedmetadata','seeked','ended'])v.addEventListener(name,progress);
  v.addEventListener('volumechange',audio);
  v.addEventListener('error',failed);
  v.addEventListener('loadeddata',()=>{problem.hidden=true});
  if(v.error)failed();
  v.before(area);
  picture.prepend(v);
  v.style.aspectRatio=v.getAttribute('width')+' / '+v.getAttribute('height');
  v.controls=false;
  state(); audio(); progress();
 }
})();

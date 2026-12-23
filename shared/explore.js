/* Интерактивная экспозиция. Все координаты относятся к кадру 630 исходной камеры. */
(()=>{
 const ui=document.querySelector('#plan .atelier[data-fps]');
 if(!ui)return;
 const media={"cash":{"points":[[185.76,489.01],[1135.61,444.58]],"in":"cash-in-93ad02bf92ab.mp4","back":"cash-back-75907ca89bb7.mp4","images":["cash-0-c84eaf30ff0f.webp","cash-1-9fdca427000f.webp","cash-2-3380d052ac26.webp"]},"wall":{"points":[[452.03,122.35],[978.0,182.45]],"in":"wall-in-e049616943a6.mp4","back":"wall-back-4f2c0a826d2b.mp4","images":["wall-0-4890eac0d2c7.webp","wall-1-e0d07059c5eb.webp","wall-2-3ccca59cd2d1.webp"]},"rail":{"points":[[298.47,875.76],[1002.86,692.4]],"in":"rail-in-2fa72484dbac.mp4","back":"rail-back-a5773d6eb6f0.mp4","images":["rail-0-ee9820dc0620.webp","rail-1-5243640815eb.webp","rail-2-4b9122d43243.webp"]},"table":{"points":[[141.04,478.63],[1142.63,375.97]],"in":"table-in-c2e458d2f4a4.mp4","back":"table-back-a4bfd96caf7f.mp4","images":["table-0-1c2e561fd1b9.webp","table-1-b719cb0aec08.webp","table-2-fbf786cc221f.webp"]},"podium":{"points":[[453.66,454.22],[935.46,388.67]],"in":"podium-in-f2ee353afc45.mp4","back":"podium-back-e09cfe30b714.mp4","images":["podium-0-e74b1f750ba1.webp","podium-1-9380095841d5.webp","podium-2-c383a19fa727.webp"]},"rings":{"points":[[189.13,380.69],[1074.06,484.87]],"in":"rings-in-c44d20dc37a7.mp4","back":"rings-back-f298a8b7c541.mp4","images":["rings-0-bf18e8d9ed75.webp","rings-1-185302c181a4.webp","rings-2-d6428319413f.webp"]},"wallLeft":{"points":[[462.0,182.45],[987.97,122.35]],"in":"wallLeft-in-46f1c5d3e5be.mp4","back":"wallLeft-back-acd635cf6434.mp4","images":["wallLeft-0-d5b67da85e04.webp","wallLeft-1-b742155dc637.webp","wallLeft-2-8abeaf0d7941.webp"]},"wallCorner":{"points":[[523.15,248.55],[941.52,133.87]],"in":"wallCorner-in-a1052d532514.mp4","back":"wallCorner-back-140f3f462f14.mp4","images":["wallCorner-0-fc4d88922477.webp","wallCorner-1-6c0be9348d7d.webp","wallCorner-2-55e075d9db2e.webp"]},"railLeft":{"points":[[437.14,692.4],[1141.53,875.76]],"in":"railLeft-in-c339cf36296c.mp4","back":"railLeft-back-a42cc7eacafc.mp4","images":["railLeft-0-5ee147ec701f.webp","railLeft-1-98affcc4d77f.webp","railLeft-2-ded7ceffd37c.webp"]}}, bare={"video":"empty-3a8167bf2274.mp4","stills":["empty-74-c9fd7049402b.webp","empty-169-fbf3baa85533.webp","empty-221-8df2c51b8748.webp","empty-301-05e8d47d87aa.webp","empty-356-d08997c47d52.webp","empty-543-7a6ca2b7773a.webp","empty-630-24666da37ac7.webp"],"views":{"cash":{"in":"empty-cash-in-1890b2a716f1.mp4","back":"empty-cash-back-72959516a227.mp4","images":["empty-cash-0-941f0f9b7cf9.webp","empty-cash-1-42066336ca26.webp","empty-cash-2-4fafe6c29d7c.webp"]},"wall":{"in":"empty-wall-in-95a6b64c275c.mp4","back":"empty-wall-back-0504a3eb8a61.mp4","images":["empty-wall-0-6bc794c72af6.webp","empty-wall-1-63b51822b47e.webp","empty-wall-2-d924c1c5f97a.webp"]},"rail":{"in":"empty-rail-in-db157ae148e2.mp4","back":"empty-rail-back-65ed658864de.mp4","images":["empty-rail-0-77e23af158e4.webp","empty-rail-1-1e47f4c2546d.webp","empty-rail-2-836101fa0fa8.webp"]},"table":{"in":"empty-table-in-13ba518b1196.mp4","back":"empty-table-back-26ba6706fb13.mp4","images":["empty-table-0-fcf758b28743.webp","empty-table-1-fecec178f5dc.webp","empty-table-2-d9e17f1d4e2c.webp"]},"podium":{"in":"empty-podium-in-d36458225ad5.mp4","back":"empty-podium-back-656105bb51e0.mp4","images":["empty-podium-0-6e3a1a54a79f.webp","empty-podium-1-bf9cb435487a.webp","empty-podium-2-de42402adb2f.webp"]},"rings":{"in":"empty-rings-in-c2f4dac08049.mp4","back":"empty-rings-back-14d8dd7c6ce8.mp4","images":["empty-rings-0-22b192221875.webp","empty-rings-1-7bd5e75d0c39.webp","empty-rings-2-4000e2a6a9b1.webp"]},"wallLeft":{"in":"empty-wallLeft-in-5156a0f07252.mp4","back":"empty-wallLeft-back-912ee5e4f0fb.mp4","images":["empty-wallLeft-0-44b7fd5a49b8.webp","empty-wallLeft-1-0410fba4f350.webp","empty-wallLeft-2-ce5f3cb5b294.webp"]},"wallCorner":{"in":"empty-wallCorner-in-b91aec674770.mp4","back":"empty-wallCorner-back-eddc433116ca.mp4","images":["empty-wallCorner-0-9f1d80122ce3.webp","empty-wallCorner-1-4a2871da95dd.webp","empty-wallCorner-2-f14d19f2d0c9.webp"]},"railLeft":{"in":"empty-railLeft-in-3bf745051a3b.mp4","back":"empty-railLeft-back-f495f56b7063.mp4","images":["empty-railLeft-0-67ad5f180d36.webp","empty-railLeft-1-10e22728085b.webp","empty-railLeft-2-8eba5d62dfeb.webp"]}}}, base='/shopsart-preview/shared/explore/';
 let undressed=false, switching=false;
 const sources=(k,empty=undressed)=>empty?bare.views[k]:media[k];
 const wood=[['Дуб','#bc8354'],['Хвойный','#17504a'],['Орех','#603621']];
 const metal=[['Матовая латунь','#c4995b'],['Хром','#b8bcc1'],['Графит','#34373d']];
 const items={
  cash:['Кассовая стойка','3 120 × 860 × 1 130','Травертин, реечный фасад и подсветка под столешницей.',wood,
   'M497 480 Q497 473 553 473 V430 H609 V473 L740 470 V430 H790 V470 Q852 470 852 480 L846 565 L500 575Z',47,40],
  wall:['Пристенная витрина','2 396 × 890 × 3 561','Световая арка, латунная штанга и два выдвижных ящика.',wood,
   'M817 224H1056L1040 566L818 574Z',64,16],
  rail:['Напольное вешало','2 400 × 680 × 1 847','Металлическая рама на каменном основании со вставкой в тон.',metal,
   'M1039 419Q1039 398 1055 398H1307Q1321 399 1318 420L1310 614Q1348 636 1325 647L1038 655Q992 647 1030 617Z',82,35],
  table:['Островной стол','2 700 × 1 140 × 860','Столешница из камня толщиной 58 мм и рельефное основание.',[wood[1],wood[0],wood[2]],
   'M427 599Q427 585 489 577L489 549H559V570H575V529H645L650 567H661V535H731V565H791Q782 529 812 528Q836 532 832 563Q980 578 908 611L906 720Q905 751 817 754L516 768Q451 769 450 728L446 618Q427 611 427 599Z',47,49],
  podium:['Круглый подиум','Ø 800 × 660','Каменная крышка, рейки по окружности и латунный цоколь.',wood,
   'M995 693Q996 672 1048 666L1055 628L1073 626Q1095 565 1121 626L1138 630L1143 676Q1238 704 1171 739L1168 831Q1155 897 1022 842L1014 720Q995 713 995 693Z',77,55],
  rings:['Подвесные кольца','Ø 2 790 и Ø 1 770','Два металлических профиля с тёплым рассеянным светом.',metal,
   'M414 135C413 23 971 38 972 136Q971 158 945 167C1057 224 705 255 623 205Q421 190 414 135Z',49,29]
 };
 // Одинаковая конструкция в разных местах имеет свою траекторию и свои материалы.
 items.wallLeft=[...items.wall.slice(0,4),'M232 210L499 216V580L245 582Z',26,15];
 items.wallCorner=[...items.wall.slice(0,4),'M0 204L222 209L232 586H0Z',19,14];
 items.railLeft=[...items.rail.slice(0,4),'M0 400L310 399Q328 400 328 419L342 641Q372 670 332 683L0 696Z',16,35];
 const labels={wall:'Витрина справа',wallLeft:'Витрина слева',wallCorner:'Витрина у дерева',railLeft:'Вешало слева',rail:'Вешало справа'};
 const title=k=>labels[k]||items[k][0];
 const keys=['cash','wall','rail','podium','table','railLeft','wallCorner','wallLeft','rings'], reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const scene=ui.querySelector('.atelier-scene'), dialog=document.querySelector('#atelier-dialog');
 const last=Array.from(ui.querySelectorAll('.atelier-key')).at(-1), expand=ui.querySelector('.atelier-expand');
 const one=s=>ui.querySelector('.x-'+s);
 const icon=d=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
 const left=icon('M20 12H4m7-7-7 7 7 7'),right=icon('M4 12h16m-7-7 7 7-7 7');
 const rule=icon('M3 16 16 3l5 5L8 21zM7 12l2 2m1-5 3 3m0-6 2 2');
 const cursor=icon('M5 4l5 15 2-6 6-2zM13 13l6 6');
 const picker=keys.map(k=>`<option value="${k}">${title(k)}</option>`).join('');
 const switcher='<button type="button" class="x-stock" aria-label="Без товара" aria-pressed="false"><span>Без товара</span><i aria-hidden="true"></i></button>';
 const polygons=['wall','wallLeft','wallCorner','rail','railLeft','rings','cash','table','podium'].map(k=>
  `<path data-key="${k}" d="${items[k][4]}" role="button" aria-label="${title(k)}" tabindex="0"/>`).join('');
 scene.insertAdjacentHTML('beforeend',`
  <div class="x-overview" hidden>
   <svg class="x-map" viewBox="0 0 1440 960" aria-label="Выберите мебель" role="group">${polygons}</svg>
   <span class="x-tag" aria-hidden="true" hidden></span>
  </div>
  <div class="x-closeup" hidden>
   <div class="x-media"></div>
   <svg class="x-measure" viewBox="0 0 1440 960" aria-hidden="true" hidden></svg>
   <div class="x-options">
    <button class="x-back" type="button">${left} В зал</button>
    ${switcher}
    <button class="x-rule" type="button" aria-label="Показать размер" aria-pressed="false">${rule}</button>
    <button class="x-wide" type="button" aria-label="Увеличить модель"></button>
   </div>
   <div class="x-issue" role="status" hidden></div>
  </div>`);
 ui.insertAdjacentHTML('beforeend',`
  <div class="x-toolbar">
   <button type="button" class="x-skip">${cursor} Рассмотреть мебель</button>
   <div class="x-choice" hidden>
    <span>${cursor} Нажмите на предмет в зале</span>
    <label><select aria-label="Выберите предмет в зале"><option value="">Выбрать предмет</option>${picker}</select>${icon('m6 9 6 6 6-6')}</label>
   </div>
   ${switcher}
  </div>
  <span class="x-pass-error" role="status" hidden></span>
  <div class="x-sheet" role="group" aria-label="Характеристики предмета" hidden>
   <div class="x-line">
    <div aria-live="polite"><strong class="x-title"></strong><div class="x-size"></div></div>
    <div class="x-arrows">
     <button type="button" class="x-prev" aria-label="Предыдущий предмет">${left}</button>
     <button type="button" class="x-next" aria-label="Следующий предмет">${right}</button>
    </div>
   </div>
   <div class="x-material"></div>
   <div class="x-finishes" role="group" aria-label="Варианты отделки">
    <span class="x-name" aria-live="polite"></span>
    ${[0,1,2].map(n=>`<button type="button" data-finish="${n}" aria-pressed="false"></button>`).join('')}
   </div>
  </div>`);
 const map=one('map'),tag=one('tag'),choice=one('choice'), select=choice.querySelector('select');
 const view=one('media'),closeup=one('closeup'),measurement=one('measure'),issue=one('issue');
 const finishes=Array.from(one('finishes').querySelectorAll('button')),selected={};
 let key=null,request=0,flight=null,returnTo=null,ready=false,still=null;
 const canMove=()=>!reduced.matches&&!navigator.connection?.saveData;
 function preview(path){
  const k=path.dataset.key;
  if(!k)return;
  tag.textContent=title(k);
  tag.style.left=items[k][5]+'%';tag.style.top=items[k][6]+'%';tag.hidden=false;
 }
 map.addEventListener('pointerover',e=>{if(e.pointerType!=='touch')preview(e.target)});
 map.addEventListener('focusin',e=>preview(e.target));
 for(const name of ['pointerout','focusout'])map.addEventListener(name,()=>tag.hidden=true);
 function pick(e){
  const k=e.target.dataset.key;if(!k)return;
  if(e.type==='keydown'){
   if(!['Enter',' '].includes(e.key))return;
   e.preventDefault();
  }
  open(k,e.target);
 }
 map.addEventListener('click',pick);
 map.addEventListener('keydown',pick);
 // Не передаём касания объектов обработчику перемотки исходного фильма.
 for(const el of [map,closeup])el.addEventListener('pointerdown',e=>e.stopPropagation());
 one('skip').onclick=()=>{last.click();sync();select.focus({preventScroll:true})};
 select.onchange=()=>{const k=select.value;select.value='';if(k)open(k,select)};
 function reset(){
  ++request;
  if(flight){flight(false);flight=null}
  view.replaceChildren();still=null;key=null;ready=false;
  ui.classList.remove('x-active','x-busy','x-leaving');
  one('sheet').hidden=closeup.hidden=true;
  if(ui.dataset.state==='end')scene.setAttribute('aria-label',last.getAttribute('aria-label')+' — магазин одежды, 140 м²');
 }
 function sync(){
  const hall=ui.dataset.state==='end';
  if(!hall&&key)reset();
  scene.setAttribute('role',hall?'group':'img');
  one('overview').hidden=choice.hidden=!hall||!!key;
  one('skip').hidden=hall;
  one('toolbar').hidden=!!key;
  if(!hall)tag.hidden=true;
 }
 new MutationObserver(sync).observe(ui,{attributes:true,attributeFilter:['data-state']});
 function zoomIcon(){
  one('wide').innerHTML=icon(dialog.open?'M5 5l14 14m0-14L5 19':'M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6');
  one('wide').setAttribute('aria-label',dialog.open?'Закрыть увеличенную модель':'Увеличить модель');
 }
 one('wide').onclick=()=>{expand.click();zoomIcon();one('wide').focus({preventScroll:true})};
 dialog.addEventListener('close',()=>{zoomIcon();if(key)one('wide').focus({preventScroll:true})});
 // Каждый полёт заканчивается на точном ракурсе отдельного рендера.
 function move(src){
  if(!canMove())return Promise.resolve(false);
  return new Promise(resolve=>{
   const clip=document.createElement('video');
   clip.muted=true;clip.playsInline=true;clip.disablePictureInPicture=true;
   clip.setAttribute('aria-hidden','true');
   let done=false;
   const finish=ok=>{
    if(done)return;
    done=true;clearTimeout(timer);flight=null;clip.pause();
    if(!ok){clip.remove();clip.removeAttribute('src');clip.load()}
    resolve(ok);
   };
   const timer=setTimeout(()=>finish(false),3300);
   flight=finish;
   clip.onended=()=>finish(true);clip.onerror=()=>finish(false);
   clip.onplaying=()=>clip.classList.add('x-shown');
   clip.src=window.saClip?.(base+src)||base+src;view.append(clip);
   clip.play().catch(()=>finish(false));
  });
 }
 function render(k,i,empty=undressed){
  const img=new Image();
  img.alt=items[k][0]+', '+items[k][3][i][0];img.draggable=false;
  // На внешнем хостинге выбранный ракурс конкурирует с перемоткой основного MP4.
  img.fetchPriority='high';
  img.src=base+sources(k,empty).images[i];
  return new Promise(resolve=>{
   const timer=setTimeout(()=>{img.removeAttribute('src');resolve(null)},30000);
   img.decode().then(()=>resolve(img),()=>resolve(null)).finally(()=>clearTimeout(timer));
  });
 }
 function mount(img){
  const previous=Array.from(view.children);
  view.append(img);still=img;
  img.classList.add('x-shown');
  if(canMove()&&previous.length)img.animate?.([{opacity:0},{opacity:1}],{duration:245,easing:'ease-out'});
  setTimeout(()=>previous.forEach(node=>node.remove()),canMove()?280:0);
 }
 function draw(k){
  const [[ax,a0],[bx,b0]]=media[k].points;
  const offset=k.startsWith('wall')?132:k==='cash'?-62:0;
  const ay=a0+offset,by=b0+offset;
  const dx=bx-ax,dy=by-ay,length=Math.hypot(dx,dy),nx=-dy/length*24,ny=dx/length*24;
  const x=(ax+bx)/2,y=(ay+by)/2;
  const text=items[k][1].split(/ × | и /)[0]+' мм';
  measurement.innerHTML=`${offset?`<path opacity=".72" pathLength="1" d="M${ax} ${a0}V${ay} M${bx} ${b0}V${by}"/>`:""}<path d="M${ax} ${ay}L${bx} ${by} M${ax-nx} ${ay-ny}l${nx*2} ${ny*2} M${bx-nx} ${by-ny}l${nx*2} ${ny*2}" pathLength="1"/>
   <rect x="${x-154}" y="${y-45}" rx="14" width="308" height="90"/><text x="${x}" y="${y+16}" text-anchor="middle">${text}</text>`;
 }
 function detail(k,i){
  const [title,size,material,options]=items[k];
  one('title').textContent=labels[k]||title;
  one('size').textContent=size+' мм';
  one('material').textContent=material;
  one('name').textContent=options[i][0];
  scene.setAttribute('aria-label',(labels[k]||title)+' — '+options[i][0]);
  finishes.forEach((b,j)=>{
   const [label,color]=options[j];b.style.setProperty('--swatch',color);
   b.setAttribute('aria-label',label);b.title=label;b.setAttribute('aria-pressed',String(i===j));
  });
 }
 function busy(value){
  ready=!value;
  ui.classList.toggle('x-busy',value);
  view.setAttribute('aria-busy',String(value));
  for(const button of [one('prev'),one('next'),one('rule'),...finishes])button.disabled=value;
  one('options').querySelector('.x-stock').disabled=value||switching;
 }
 function showRule(on){
  measurement.toggleAttribute('hidden',!on);
  one('rule').setAttribute('aria-pressed',String(on));
 }
 one('rule').onclick=()=>showRule(measurement.hasAttribute('hidden'));
 async function open(k,source){
  if(switching||!items[k]||ui.dataset.state!=='end'||(key&&!ready))return;
  const token=++request,fromRoom=!key,previous=key;
  if(source)returnTo=source;
  key=k;tag.hidden=issue.hidden=true;showRule(false);
  ui.classList.add('x-active');sync();busy(true);
  closeup.hidden=one('sheet').hidden=false;
  const i=selected[k]||0;
  detail(k,i);draw(k);zoomIcon();
  if(fromRoom)one('back').focus({preventScroll:true});
  const [img,arrived]=await Promise.all([render(k,i),fromRoom&&move(sources(k).in)]);
  if(token!==request)return;
  if(img)mount(img);
  else if(previous){
   key=previous;detail(key,selected[key]||0);draw(key);
   issue.textContent='Не удалось загрузить следующий ракурс';issue.hidden=false;
  }else if(arrived){
   selected[k]=0;detail(k,0);
  }else{
   issue.textContent='Не удалось загрузить ракурс. Попробуйте ещё раз.';issue.hidden=false;
  }
  busy(false);
  if(!img&&!arrived&&!previous)one('rule').disabled=true;
 }
 finishes.forEach((button,i)=>button.onclick=async()=>{
  if(!ready||!key)return;
  const token=++request,k=key;
  issue.hidden=true;
  const img=await render(k,i);
  if(token!==request)return;
  if(!img){issue.textContent='Отделка не загрузилась. Попробуйте ещё раз.';issue.hidden=false;return}
  selected[k]=i;detail(k,i);mount(img);one('rule').disabled=false;
 });
 const switches=Array.from(ui.querySelectorAll('.x-stock'));
 const emptyMasks={
  table:'M427 599 Q428 568 651 565 Q951 553 927 606 L907 621 L906 722 Q902 752 820 754 L520 768 Q450 771 450 725 L446 620 Z',
  podium:'M996 698 C998 644 1211 662 1195 719 L1170 752 L1170 824 Q1149 891 1018 842 L1013 720 Z'
 };
 async function changeDressing(){
  if(switching||(key&&!ready))return;
  switching=true;
  const empty=!undressed,k=key;
  const error=one('pass-error');
  error.hidden=true;
  switches.forEach(btn=>{btn.disabled=true;btn.setAttribute('aria-busy','true')});
  if(k){++request;busy(true)}
  try{
   const surface=k?await render(k,selected[k]||0,empty):null;
   if(k&&!surface)throw Error('preview');
   const ok=await ui.setDressing(empty?{video:base+bare.video,stills:bare.stills.map(p=>base+p)}:null);
   if(!ok)throw Error('film');
   undressed=empty;
   ui.dataset.dressing=empty?'empty':'stocked';
   switches.forEach(btn=>btn.setAttribute('aria-pressed',String(empty)));
   for(const [name,d] of Object.entries(emptyMasks)){
    map.querySelector('[data-key="'+name+'"]').setAttribute('d',empty?d:items[name][4]);
   }
   if(k&&key===k){mount(surface);detail(k,selected[k]||0)}
   sync();
  }catch{
   error.textContent='Не удалось сменить вид. Повторите ещё раз.';
   error.hidden=false;
  }finally{
   switching=false;
   switches.forEach(btn=>{btn.disabled=false;btn.removeAttribute('aria-busy')});
   if(k&&key===k)busy(false);
  }
 }
 switches.forEach(btn=>btn.addEventListener('click',changeDressing));
 function step(dir){
  if(!key||!ready)return;
  const focus=document.activeElement;
  open(keys[(keys.indexOf(key)+dir+keys.length)%keys.length]).then(()=>{
   if(key&&ready&&document.activeElement===document.body&&focus?.isConnected)focus.focus({preventScroll:true});
  });
 }
 one('prev').onclick=()=>step(-1);one('next').onclick=()=>step(1);
 async function back(){
  if(!key)return;
  const animate=ready&&canMove()&&still;
  const token=++request;
  if(animate){
   ui.classList.add('x-leaving');busy(true);showRule(false);issue.hidden=true;
   await move(sources(key).back);
  }
  if(request!==token)return;
  reset();sync();
  returnTo?.focus({preventScroll:true});returnTo=null;
 }
 one('back').onclick=back;
 ui.addEventListener('keydown',e=>{
  if(!key||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();back()}
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
 },true);
 dialog.addEventListener('cancel',e=>{if(key){e.preventDefault();back()}});
 reduced.addEventListener?.('change',()=>{if(flight)flight(false)});
 sync();
})();


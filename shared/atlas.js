/* Geographic positions are projected at build time. No external layer or geocoder. */
(()=>{
 const root=document.querySelector('.atlas');
 const get=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)];
 const {cities,bounds,remaining:unplaced,groups=[],hints={},lenses={}}=JSON.parse(document.getElementById('atlas-data').textContent);
 // Keep source album numbers stable for saved links. Group only confirmed
 // byte-identical sets, never photographs from different places.
 const relatives=new Map();
 for(const group of groups)for(const path of Object.keys(group))relatives.set(path,group);
 const variants=new Map(),first=new Map();
 function collect(rows){
  const kept=[];
  for(const row of rows){
   const group=relatives.get(row[1]);
   if(!group){kept.push(row);continue}
   if(!variants.has(group)){
    variants.set(group,[]);kept.push(row);
   }
   variants.get(group).push(row);
   first.set(row,variants.get(group)[0]);
  }
  return kept;
 }
 for(const c of cities){
  c.sources=c.items;c.items=collect(c.sources);
 }
 const remaining=collect(unplaced);
 const siblings=row=>variants.get(relatives.get(row[1]))||[row];
 function alternatives(container,path){
  const group=relatives.get(path);
  container.replaceChildren();container.hidden=!group;
  if(!group)return;
  const intro=document.createElement('span');
  intro.textContent='Один альбом в двух разделах';
  container.append(intro);
  for(const [url,name] of Object.entries(group)){
   const a=document.createElement('a');
   a.href=url;a.textContent=name;container.append(a);
  }
 }
 const byId=id=>cities.find(c=>c.id===id);
 const type=url=>url.startsWith('/shopsart-preview/dizajn-interera-')?'3D':url.startsWith('/shopsart-preview/dizajn-proekt-')?'Чертежи':'';
 const works=cities.flatMap(c=>c.items);
 const documents=works.filter(row=>type(row[1])).length;
 const photos=works.length+remaining.length-documents;
 const map=get('.atlas-map'),land=get('.atlas-land g'),pins=get('.atlas-marks');
 const link=get('.piece'),image=link.querySelector('img');
 const picker=get('#atlas-pick'),search=picker.querySelector('input'),index=get('.atlas-index');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const local=new URL(location.href).searchParams;
 let city=byId(local.get('city'))||cities[0];
 const initialRow=city.sources[Number(local.get('album'))-1]||city.sources[0];
 let slot=city.items.indexOf(first.get(initialRow)||initialRow);
 const [x0,y0,x1,y1]=bounds,home=[(x0+x1)/2,(y0+y1)/2];
 let center=home,zoom=1,scale=1,drag,frame,flight,blockClick=false;
 const grid=get('.atlas-net');
 const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
 const width=()=>map.clientWidth,height=()=>map.clientHeight;
 const closeEnough=(p,q,d)=>Math.hypot(p.x-q.x,p.y-q.y)<d;
 const cityAt=(c,w=width(),h=height())=>({x:(c.point[0]-center[0])*scale+w/2,y:(c.point[1]-center[1])*scale+h/2});
 const order=['Москва','Санкт-Петербург','Южно-Сахалинск','Сургут','Сочи','Архангельск','Самара','Петропавловск-Камчатский'];
 function draw(effect=''){
  const w=width(),h=height();
  if(!w||!h)return;
  if(effect!=='moving')hidePreview();
  const narrow=w<540,diam=narrow||matchMedia('(pointer:coarse)').matches?44:34;
  map.parentNode.classList.toggle('raised',zoom>1);
  scale=Math.min((w-(narrow?44:78))/(x1-x0),(h-82)/(y1-y0))*zoom;
  if(scale<=0)return;
  center=center.map((v,i)=>clamp(v,[x0,y0][i],[x1,y1][i]));
  land.setAttribute('transform','translate('+(w/2-center[0]*scale)+' '+(h/2-center[1]*scale)+') scale('+scale+')');
  map.style.setProperty('--region-opacity',String(clamp(.42+(zoom-1)*.12,.42,.88)));
  // An oversized SVG dash pattern otherwise costs more than all the pins combined.
  grid.style.display=zoom>4?'none':'';
  grid.style.opacity=String(.72*clamp((4-zoom)*.5,0,1));
  if(effect==='moving'){
   for(const node of pins.children){
    const p=cityAt(byId(node.dataset.mapId),w,h);
    node.style.left=p.x+'px';node.style.top=p.y+'px';
   }
   return;
  }
  const rank=c=>city===c?-1:order.includes(c.city)?order.indexOf(c.city):20;
  const groups=[],viewport=map.getBoundingClientRect();
  const protectedAreas=all('.atlas-tools,.atlas-browse,.atlas-credit').map(node=>{
   const r=node.getBoundingClientRect();
   return [r.left-viewport.left,r.top-viewport.top,r.right-viewport.left,r.bottom-viewport.top];
  });
  const radius=diam/2;
  for(const c of cities.slice().sort((a,b)=>rank(a)-rank(b))){
   const p=cityAt(c,w,h);
   if(p.x<radius||p.x>w-radius||p.y<radius||p.y>h-radius)continue;
   if(zoom>1&&protectedAreas.some(([x,y,r,d])=>p.x>x-radius&&p.x<r+radius&&p.y>y-radius&&p.y<d+radius))continue;
   const near=groups.find(q=>closeEnough(p,q,diam));
   if(near)near.members.push(c);
   else groups.push({...p,members:[c]});
  }
  const busy=protectedAreas.map(([x,y,r,d])=>[x-5,y-5,r+5,d+5]);
  for(const p of groups)busy.push([p.x-15,p.y-15,p.x+15,p.y+15]);
  const lay=document.createDocumentFragment(),focus=document.activeElement?.dataset.mapId;
  for(const {x,y,members} of groups){
   const c=members[0],multi=members.length>1;
   const b=document.createElement('button');
   b.type='button';b.dataset.mapId=c.id;
   b.style.left=x+'px';b.style.top=y+'px';
   b.setAttribute('aria-pressed',String(city===c));
   b.setAttribute('aria-label',multi?'Приблизить места рядом с точкой «'+c.city+'» ('+members.length+')':c.city);
   b.dataset.ids=members.map(s=>s.id).join(' ');
   b.className='atlas-pin'+(multi?' group':'');
   const core=document.createElement('i');if(multi)core.textContent=members.length;b.append(core);
   const tag=document.createElement('span');tag.textContent=c.city;
   if(c===city||rank(c)<20||zoom>2.5){
    const len=c.city.length*(narrow?6.55:7.3)+10;
    const offsets=[[18,-9],[-len-18,-9],[-len/2,-35],[-len/2,17],[12,-28],[-len-10,-28],[-len+24,-36],[10,15]];
    for(const [dx,dy] of offsets){
     const a=x+dx,t=y+dy,r=a+len,d=t+18;
     if(a<3||r>w-3||t<3||d>h-3||busy.some(z=>a<z[2]&&r>z[0]&&t<z[3]&&d>z[1]))continue;
     Object.assign(tag.style,{left:'calc(50% + '+dx+'px)',top:'calc(50% + '+dy+'px)'});
     busy.push([a-3,t-3,r+3,d+3]);b.append(tag);break;
    }
   }
   b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')preview(b,members)});
   b.addEventListener('pointerleave',hidePreview);
   b.addEventListener('focus',()=>{if(b.matches(':focus-visible'))preview(b,members)});
   b.addEventListener('blur',hidePreview);
   b.onclick=event=>{
    if(blockClick&&event.detail!==0)return;
    if(multi){
     // A second selection opens the precise city even for closely spaced suburbs.
     const xs=members.map(m=>m.point[0]),ys=members.map(m=>m.point[1]);
     const spread=Math.max(1,Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
     const next=Math.min(175,Math.max(zoom*2.7,zoom*Math.min(w,h)*.71/(spread*scale)));
     if(zoom>=165){openList(members);return}
     if(city!==c)select(c,0);
     move(next,c.point);
    }else select(c,0);
   };
   lay.append(b);
  }
  const origins=new Map();
  for(const node of pins.children)for(const id of node.dataset.ids.split(' '))origins.set(id,node);
  pins.replaceChildren(lay);
  if(effect==='expand')bloom(origins);
  if(focus)pins.querySelector('[data-map-id="'+focus+'"]')?.focus({preventScroll:true});
  for(const b of all('[data-zoom]')) b.disabled=+b.dataset.zoom===2?zoom>=175:zoom<=1;
 }
 function move(z,point,immediate=false){
  cancelAnimationFrame(frame);
  z=clamp(z,1,175);if(z===1)point=home;
  flight={zoom:z,point};
  const from=center,old=zoom,begin=performance.now();
  const distance=Math.hypot((from[0]-point[0])*scale/width(),(from[1]-point[1])*scale/height());
  // When searching far beyond the current viewport, pull back to show the journey.
  const wide=distance>1.3&&Math.min(z,old)>1.5;
  const floor=clamp(old/(distance*1.35),1,Math.min(z,old));
  const duration=immediate||reduced.matches?0:wide?985:620;
  hidePreview();removeTrail();map.classList.toggle('map-flying',!!duration);
  const smooth=t=>t*t*(3-2*t);
  function tick(now){
   const t=duration?clamp((now-begin)/duration,0,1):1,q=smooth(t);
   zoom=wide?(t<.5?old*Math.pow(floor/old,smooth(t*2)):floor*Math.pow(z/floor,smooth(2*t-1))):old*Math.pow(z/old,q);
   // Weight the focal point by scale so it stays in frame throughout the zoom.
   const mix=wide?smooth(clamp((t-.25)*2,0,1)):q*z/((1-q)*old+q*z);
   center=from.map((v,i)=>v+(point[i]-v)*mix);
   if(t===1){zoom=z;center=point}
   if(t<1){draw('moving');frame=requestAnimationFrame(tick)}
   else{
    flight=null;map.classList.remove('map-flying');draw('expand');pulse();remember();
   }
  }
  tick(begin);
 }
 for(const b of all('[data-zoom]'))b.onclick=()=>{
  const factor=+b.dataset.zoom;
  const target=flight?.zoom??zoom;
  move(factor?target*factor:1,target<=1?city.point:(flight?.point??center));
 };
 map.addEventListener('pointerdown',e=>{
  blockClick=false;
  if(e.button||!e.isPrimary||zoom<=1||e.target.closest('button'))return;
  if(flight){
   cancelAnimationFrame(frame);flight=null;map.classList.remove('map-flying');draw();remember();
  }
  removeTrail();map.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,from:center};
 });
 map.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.abs(dx)+Math.abs(dy)<4)return;
  blockClick=true;center=[drag.from[0]-dx/scale,drag.from[1]-dy/scale];draw();
 });
 map.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId){drag=null;remember()}});
 function remember(){
  history.replaceState({...history.state,atlas:{zoom,center}},'');
 }
 function select(c,n,initial=false,source){
  hidePreview();
  const previous=city,oldSlot=slot;
  city=c;slot=(n+city.items.length)%city.items.length;
  const row=source||city.items[slot], [name,url,photo,category,profile,,lines]=row;
  const count=city.items.length;
  get('.atlas-city').textContent=city.city;
  get('.atlas-title strong').textContent=name;
  get('.atlas-caption').textContent=type(url)?type(url)+' · '+category+' · Поставка мебели':category;
  get('.atlas-label span').textContent=type(url)?'Проект и поставка':'Наши работы';
  get('.atlas-count').textContent=(slot+1)+' / '+count;
  get('.atlas-paging').hidden=count===1;
  get('.atlas-live').textContent=city.city+', '+name+', '+(slot+1)+' из '+count;
  link.href=url;
  alternatives(get('.atlas-selection .atlas-alternatives'),url);
  image.dataset.traceSrc=lines;
  const assign=()=>{
   image.dataset.fidelity=lenses[photo]||'photo';
   image.src=photo;image.dataset.grade=profile||'';
   window.saStudio?.grade(image);
  };
  if(!initial&&window.saStudio){
   const direction=previous===c?Math.sign(n-oldSlot):1;
   window.saStudio.swap(image,assign,direction);
  }else assign();
  image.alt=name;
  if(!initial){
   const next=new URL(location.href);
   next.searchParams.set('city',city.id);next.searchParams.set('album',city.sources.indexOf(row)+1);
   history.replaceState(history.state,'',next);
  }
  if(initial||previous!==c)draw();
  if(!initial&&previous!==c){
   trail(previous,c);
   if(!reduced.matches)get('.atlas-city').animate([{opacity:.18,translate:'0 7px'},{opacity:1,translate:'none'}],{duration:380,easing:'ease-out'});
  }
  if(!initial)pulse();
 }
 for(const b of all('[data-atlas-step]'))b.onclick=()=>select(city,slot+Number(b.dataset.atlasStep));
 let start;
 link.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
 link.addEventListener('touchcancel',()=>start=null);
 link.addEventListener('touchmove',e=>{
  if(!start||e.touches.length!==1||city.items.length<2||!e.cancelable)return;
  const a=e.touches[0],x=Math.abs(a.clientX-start.clientX),y=Math.abs(a.clientY-start.clientY);
  if(x>8&&x>1.5*y)e.preventDefault();
 },{passive:false});
 link.addEventListener('touchend',e=>{
  if(!start||e.touches.length)return;
  const end=e.changedTouches[0],dx=end.clientX-start.clientX,dy=end.clientY-start.clientY;
  if(Math.abs(dx)>40&&Math.abs(dx)>1.5*Math.abs(dy)&&city.items.length>1){
   if(e.cancelable)e.preventDefault();select(city,slot+(dx<0?1:-1));
  }
  start=null;
 },{passive:false});
 const normal=s=>s.normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const termsByRow=new Map();
 function indexRow(row,place,detail){
  const [title,path]=row;
  termsByRow.set(row,normal([title,place,detail,type(path),hints[path],relatives.get(path)?.[path]].join(' ')));
 }
 for(const c of cities)for(const row of c.sources)indexRow(row,c.city,row[5]);
 for(const row of unplaced)indexRow(row,'',row[2]);
 let scope,view='cities';
 function results(){
  index.replaceChildren();
  const q=normal(search.value),terms=q.split(' ').filter(Boolean);
  const matches=text=>terms.every(term=>text.includes(term));
  const find=row=>siblings(row).find(variant=>matches(termsByRow.get(variant)));
  const items=[];
  for(const c of scope.slice().sort((a,b)=>a.city.localeCompare(b.city,'ru'))){
   if(view==='cities'&&matches(normal(c.city)))items.push([c,0,c.city,plural(c.items.length,'работа','работы','работ'),undefined,c.items[0][7]]);
   else c.items.forEach((base,i)=>{
    const row=find(base);if(!row)return;
    const [name,url,photo,caption,grade,detail,lines,thumb]=row;
    const kind=type(url);
    if(view==='docs'&&!kind||view==='photos'&&kind)return;
    const meta=view==='current'?caption:c.city;
    items.push([c,i,name,kind?kind+' · '+meta:meta,detail,thumb,row]);
   });
  }
  if(view==='all'||view==='photos'||view==='other'||q&&view==='cities'){
   remaining.forEach(base=>{
    const row=find(base);if(!row)return;
    const [name,url,detail,thumb]=row;
    items.push([null,url,name,'Без точки',detail,thumb,row]);
   });
  }
  for(const [c,i,title,sub,desc,thumb,row] of items){
   const b=document.createElement('button'),meta=document.createElement('small');
   const label=document.createElement('span');
   const img=new Image();img.loading='lazy';img.decoding='async';img.alt='';img.src=thumb;
   b.type='button';label.textContent=title;meta.textContent=sub;b.append(img,label,meta);
   if(desc&&desc!==title){
    const note=document.createElement('small');note.textContent=desc;label.append(note);
   }
   b.setAttribute('aria-pressed',String(c===city&&(desc===undefined||slot===i)));
   if(row)b.dataset.albumUrl=row[1];
   b.onclick=()=>{
    if(!c){picker.close();location.assign(i);return}
    picker.close();select(c,i,false,row);
    if(zoom>1)move(zoom,c.point);
    if(map.getBoundingClientRect().top<0)map.parentNode.scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});
   };index.append(b);
   if(!c&&relatives.has(i)){
    const extra=document.createElement('div');extra.className='atlas-alternatives';
    alternatives(extra,i);index.append(extra);
   }
  }
  index.scrollTop=0;get('.atlas-empty').hidden=!!items.length;
 }
 function openList(group=cities,mode='cities'){
  hidePreview();
  scope=group;view=mode;
  get('#atlas-list-title').textContent={cities:'Найти на карте',all:'Все работы',photos:'Фото работ',docs:'3D и чертежи',current:city.city,other:'Без точки на карте'}[view];
  get('.atlas-unplaced').textContent=view==='other'?'Все работы':'Без точки ('+remaining.length+')';
  get('.atlas-photos').textContent=view==='photos'?'Все работы':'Фото ('+photos+')';
  get('.atlas-docs').textContent=view==='docs'?'Все работы':'3D и чертежи ('+documents+')';
  search.placeholder=mode==='current'||mode==='other'?'Найти проект':'Место или название проекта';
  search.value='';results();if(!picker.open)picker.showModal();
  if(!matchMedia('(pointer:coarse)').matches)search.focus();
 }
 get('.atlas-search').onclick=()=>openList();
 get('.atlas-all').onclick=()=>openList(cities,'all');
 get('.atlas-count').onclick=()=>openList([city],'current');
 get('.atlas-photos').onclick=()=>openList(cities,view==='photos'?'all':'photos');
 get('.atlas-docs').onclick=()=>openList(cities,view==='docs'?'all':'docs');
 get('.atlas-unplaced').onclick=()=>view==='other'?openList(cities,'all'):openList([],'other');
 picker.querySelector('.dismiss').onclick=()=>picker.close();
 search.oninput=results;
 search.onkeydown=e=>{
  if(e.key!=='Enter'||e.isComposing)return;
  e.preventDefault();index.firstElementChild?.click();
 };
 picker.addEventListener('click',e=>{
  if(e.target!==picker)return;
  const r=picker.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)picker.close();
 });
 // The same projection and real city coordinates drive drawing, selections and clusters.
const timings={stroke:1740,settle:440,hop:745,echo:1060};
const ns='http://www.w3.org/2000/svg',ease='cubic-bezier(.21,.72,.24,1)';
const running=new Set();
let routeLayer=null;
function play(node,frames,options={}){
 if(!node||reduced.matches||!node.animate)return;
 const anim=node.animate(frames,{duration:timings.settle,easing:ease,fill:'backwards',...options});
 running.add(anim);
 const done=()=>running.delete(anim);
 anim.finished.then(done,done);return anim;
}
function removeTrail(){routeLayer?.remove();routeLayer=null}
let previewTimer,tip;
function hidePreview(){
 clearTimeout(previewTimer);tip?.remove();tip=null;
}
function plural(n,one,two,many){
 return n+' '+(n%100>=11&&n%100<=14?many:n%10===1?one:n%10>=2&&n%10<=4?two:many);
}
function preview(button,members){
 hidePreview();
 previewTimer=setTimeout(()=>{
  if(!button.isConnected||map.classList.contains('map-flying')||drag||picker.open)return;
  const c=members[0],places=members.length;
  const amount=members.reduce((n,m)=>n+m.items.length,0);
  const info=document.createElement('div'),photo=document.createElement('img');
  const title=document.createElement('strong'),meta=document.createElement('small');
  info.className='atlas-peek';info.setAttribute('aria-hidden','true');
  photo.alt='';photo.src=c.items[c===city?slot:0][7];
  title.textContent=c.city+(places>1?' и рядом':'');
  meta.textContent=(places>1?plural(places,'место','места','мест')+' · ':'')+plural(amount,'работа','работы','работ');
  info.append(photo,title,meta);map.append(info);tip=info;
  const x=parseFloat(button.style.left),y=parseFloat(button.style.top);
  const w=info.offsetWidth,h=info.offsetHeight,up=y>h+27;
  info.style.left=clamp(x-w/2,7,width()-w-7)+'px';
  info.style.top=(up?y-h-21:y+21)+'px';
  play(info,[{opacity:0,translate:'0 '+(up?5:-5)+'px'},{opacity:1,translate:'none'}],{duration:225});
 },145);
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')hidePreview()});
map.addEventListener('pointerdown',hidePreview,{passive:true});
function pulse(delay=0){
 if(reduced.matches)return;
 const active=pins.querySelector('[aria-pressed=true]');if(!active)return;
 const ring=document.createElement('span');
 ring.className='atlas-ping';ring.setAttribute('aria-hidden','true');
 active.querySelectorAll('.atlas-ping').forEach(n=>n.remove());active.append(ring);
 const a=play(ring,[{opacity:0,scale:.32},{opacity:.83,scale:.7,offset:.21},{opacity:0,scale:1.55}],
              {duration:timings.echo,delay,easing:'cubic-bezier(.2,.48,.29,1)'});
 a?.finished.then(()=>ring.remove(),()=>ring.remove());
}
function bloom(origins){
 if(reduced.matches)return;
 for(const node of pins.children){
  const old=origins.get(node.dataset.mapId);
  const x=old?parseFloat(old.style.left)-parseFloat(node.style.left):0;
  const y=old?parseFloat(old.style.top)-parseFloat(node.style.top):0;
  if((x||y)&&old!==node){
   // Fan grouped dots out of the parent cluster only over the final few pixels.
   const k=Math.min(1,54/Math.hypot(x,y));
   play(node,[{translate:(x*k)+'px '+(y*k)+'px',opacity:0},{translate:'0px 0px',opacity:1}]);
  }
  if(!old||old.dataset.ids!==node.dataset.ids){
   play(node.querySelector('i'),[{scale:.4,opacity:0},{scale:1.12,opacity:1,offset:.72},{scale:1}]);
  }
  play(node.querySelector('span'),[{opacity:0,translate:'0 4px'},{opacity:1,translate:'none'}],{delay:85,duration:290});
 }
}
function trail(from,to){
 removeTrail();
 if(reduced.matches)return;
 const p=cityAt(from),q=cityAt(to),dist=Math.hypot(q.x-p.x,q.y-p.y);
 if(dist<36||[p,q].some(v=>v.x<0||v.x>width()||v.y<0||v.y>height()))return;
 const y=clamp(Math.min(p.y,q.y)-dist*.32,15,height()-10);
 const line='M'+p.x+' '+p.y+' Q'+(p.x+q.x)/2+' '+y+' '+q.x+' '+q.y;
 const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.classList.add('atlas-trail');svg.setAttribute('aria-hidden','true');
 path.setAttribute('d',line);path.setAttribute('pathLength','1');
 svg.append(path);map.insertBefore(svg,pins);routeLayer=svg;
 if(CSS.supports('offset-path','path("M0 0 L1 1")')){
  const tip=document.createElementNS(ns,'circle');
  tip.setAttribute('r',3.65);
  tip.style.offsetPath='path("'+line+'")';svg.append(tip);
  play(tip,[{offsetDistance:'0%',opacity:0},{opacity:1,offset:.12},
   {offsetDistance:'100%',opacity:1,offset:.59},{offsetDistance:'100%',opacity:0,offset:.77},{opacity:0}],
   {duration:timings.hop,easing:'cubic-bezier(.31,0,.25,1)'});
 }
 const a=play(path,[{strokeDashoffset:1},{strokeDashoffset:0,offset:.59},{strokeDashoffset:-1}],
              {duration:timings.hop,easing:'cubic-bezier(.31,0,.25,1)'});
 a?.finished.then(()=>svg.remove(),()=>svg.remove());
}
function entrance(){
 if(reduced.matches||performance.getEntriesByType('navigation')[0]?.type==='back_forward')return;
 const base=get('.atlas-mainland'),edge=base.cloneNode(false);
 edge.removeAttribute('id');edge.setAttribute('class','atlas-tracing');edge.setAttribute('pathLength','1');
 // Only the mainland takes the long pen stroke. Islands fill in with the paper.
 const longest=base.getAttribute('d').split('Z').sort((a,b)=>b.length-a.length)[0];
 edge.setAttribute('d',longest+'Z');land.append(edge);
 const line=play(edge,[{strokeDashoffset:1,opacity:0},{opacity:1,offset:.08},{strokeDashoffset:0,opacity:.93,offset:.78},{strokeDashoffset:0,opacity:0}],{duration:timings.stroke,easing:'cubic-bezier(.27,.16,.44,1)',delay:70});
 line?.finished.then(()=>edge.remove(),()=>edge.remove());
 play(base,[{opacity:.34},{opacity:1}],{duration:1280});
 play(get('.atlas-regions'),[{opacity:0},{opacity:1,offset:.55},{opacity:.42}],{duration:1340,delay:180});
 play(get('.atlas-net'),[{opacity:.04},{opacity:.72}],{duration:1200});
 for(const node of pins.children){
  const delay=245+parseFloat(node.style.left)/width()*610;
  play(node.querySelector('i'),[{opacity:0,scale:.22},{opacity:1,scale:1.16,offset:.68},{scale:1}],{delay,duration:470});
  play(node.querySelector('span'),[{opacity:0,translate:'0 7px'},{opacity:1,translate:'none'}],{duration:370,delay:delay+100});
 }
 pulse(730);
}
function cancelMotion(){
 for(const a of running)a.cancel();
 hidePreview();removeTrail();
 if(map.classList.contains('map-flying')){
  cancelAnimationFrame(frame);flight=null;map.classList.remove('map-flying');draw();remember();
 }
}
reduced.addEventListener('change',cancelMotion);
window.addEventListener('pagehide',cancelMotion);
map.parentNode.addEventListener('pointerdown',()=>{
 if(!map.classList.contains('map-flying'))cancelMotion();
},{capture:true,passive:true});

 const saved=history.state?.atlas;
 if(saved&&saved.center?.length===2&&saved.center.every(Number.isFinite)&&saved.zoom>=1&&saved.zoom<=175){
  zoom=saved.zoom;center=saved.center;
 }
 select(city,slot,true,initialRow);
 let size=[width(),height()];
 new ResizeObserver(()=>{
  if(size[0]!==width()||size[1]!==height()){size=[width(),height()];removeTrail();draw()}
 }).observe(map);
 entrance();
})();

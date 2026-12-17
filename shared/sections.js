'use strict';
const one=s=>document.querySelector(s),many=s=>Array.from(document.querySelectorAll(s));

const less=matchMedia('(prefers-reduced-motion: reduce)');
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

if(one("#catalog")){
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


}

if(one(".atelier-slot")){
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


}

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

// Размер фотографии при object-fit с учётом кадрирования, полей и текущего наведения.
 function photoArea(img){
  const b=img.getBoundingClientRect(),css=getComputedStyle(img);
  const x=parseFloat(css.paddingLeft),y=parseFloat(css.paddingTop);
  const w=b.width-2*x,h=b.height-2*y;
  const fit=(css.objectFit==='cover'?Math.max:Math.min)(w/img.naturalWidth,h/img.naturalHeight);
  const scale=css.objectFit==='scale-down'?Math.min(1,fit):fit;
  const width=img.naturalWidth*scale,height=img.naturalHeight*scale;
  return {x:b.x+b.width/2,y:b.y+b.height/2,width,height};
 }
function projectTransition(){
 const key='shopsart.transition';
 let prev;
 try{
  prev=JSON.parse(sessionStorage.getItem(key));
  sessionStorage.removeItem(key);
 }catch{}
 if(!Element.prototype.animate)return;
 // Передаём в новую страницу только расположение выбранного кадра. Обычная ссылка не ждёт анимацию.
 document.addEventListener('click',e=>{
  if(less.matches||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
  const link=e.target.closest('a[data-project]');
  if(!link||link.target||link.origin!==location.origin)return;
  const tile=link.querySelector('.sketch'),img=tile?.querySelector('img');
  if(!img?.naturalWidth)return;
  const rect=tile.getBoundingClientRect();
  const data={time:Date.now(),from:location.href,url:link.href,src:img.src,vw:innerWidth,vh:innerHeight,
   box:photoArea(img),width:rect.width,height:rect.height};
  try{sessionStorage.setItem(key,JSON.stringify(data))}catch{}
 });
 const shot=one('.detail-main'),img=shot?.querySelector('img');
 if(!img||!prev||less.matches||prev.url!==location.href||prev.src!==img.src||!prev.box||
    Date.now()-prev.time>2400||prev.vw!==innerWidth||Math.abs(prev.vh-innerHeight)>100||
    performance.getEntriesByType?.('navigation')[0]?.type==='reload')return;
 if(document.referrer&&document.referrer!==prev.from.split('#')[0])return;
 const rect=shot.getBoundingClientRect();
 if(rect.top>innerHeight-30||rect.bottom<30)return;
 const root=document.documentElement;
 const watch=new AbortController();
 let flying=null,anim=null;
 const finish=()=>{
  if(watch.signal.aborted)return;
  watch.abort();anim?.cancel();flying?.remove();
  root.classList.remove('project-arriving');
 };
 root.classList.add('project-arriving','from-project-card');
 for(const ev of ['pointerdown','keydown','scroll','resize','pagehide']){
  window.addEventListener(ev,finish,{once:true,passive:true,signal:watch.signal});
 }
 less.addEventListener?.('change',finish,{once:true,signal:watch.signal});
 const timeout=setTimeout(finish,230);
 function run(){
  if(watch.signal.aborted)return;
  clearTimeout(timeout);
  const from=prev.box,to=photoArea(img),b=shot.getBoundingClientRect();
  const ratio=from.width/to.width;
  if(!img.naturalWidth||!Number.isFinite(ratio)||!ratio){finish();return}
  const crop=(w,h,scale)=>{
   const x=Math.max(0,(to.width-w/scale)/2),y=Math.max(0,(to.height-h/scale)/2);
   return 'inset('+y+'px '+x+'px round '+(5/scale)+'px)';
  };
  flying=img.cloneNode(false);flying.className='project-travel';flying.alt='';
  flying.setAttribute('aria-hidden','true');
  Object.assign(flying.style,{top:to.y-to.height/2+'px',left:to.x-to.width/2+'px',width:to.width+'px',height:to.height+'px'});
  document.body.append(flying);
  anim=flying.animate([
   {transform:'translate('+(from.x-to.x)+'px,'+(from.y-to.y)+'px) scale('+ratio+')',clipPath:crop(prev.width,prev.height,ratio)},
   {transform:'none',clipPath:crop(b.width,b.height,1)}
  ],{duration:540,easing:'cubic-bezier(.22,.75,.19,1)',fill:'both'});
  anim.onfinish=anim.oncancel=finish;
 }
 Promise.all([img.decode?.(),document.fonts.ready]).then(run,finish).catch(finish);
}
if(!window.shopsartNativePhoto)projectTransition();

// Все копии живут внутри диалога. Исходная фотография и кнопка сохраняют фокус и размеры.
function setupPhotoMotion(dialog){
 if(!dialog)return;
 const image=dialog.querySelector('.enlarged img'),stage=image.parentElement;
 const ease='cubic-bezier(.22,.76,.19,1)',active=new Set();
 const canMove=()=>!less.matches&&typeof image.animate==='function';
 let owner=null,copy=null,version=0,closing=false;
 function play(el,frames,duration,delay=0,easing=ease){
  const a=el.animate(frames,{duration,delay,easing,fill:'both'});
  active.add(a);
  a.onfinish=()=>{
   // При закрытии оставляем невидимые элементы в последнем кадре до возврата фотографии.
   if(closing)return;
   a.cancel();active.delete(a);
  };
  return a;
 }
 function clear(){
  ++version;
  for(const a of active)a.cancel();
  active.clear();copy?.remove();copy=null;
  dialog.classList.remove('closing-photo');
  owner?.classList.remove('photo-origin');
  image.style.removeProperty('opacity');
  closing=false;
 }
 function flight(origin,back){
  const src=origin?.querySelector('img'),windowBox=origin?.querySelector('.sketch');
  if(!src||!windowBox||!src.naturalWidth||!image.naturalWidth||src.src!==image.src)return;
  const b=windowBox.getBoundingClientRect();
  if(!b.width||b.bottom<10||b.top>innerHeight-10||b.right<0||b.left>innerWidth)return;
  const from=photoArea(src),to=photoArea(image),ratio=from.width/to.width;
  if(!Number.isFinite(ratio)||!ratio)return;
  const cutX=Math.max(0,(from.width-b.width)/ratio/2),cutY=Math.max(0,(from.height-b.height)/ratio/2);
  copy=image.cloneNode(false);
  copy.className='photo-in-flight';
  copy.alt='';copy.setAttribute('aria-hidden','true');
  Object.assign(copy.style,{left:to.x-to.width/2+'px',top:to.y-to.height/2+'px',width:to.width+'px',height:to.height+'px'});
  dialog.append(copy);
  if(back)origin.classList.add('photo-origin');
  image.style.opacity='0';
  // Масштаб одинаковый по обеим осям. При увеличении становятся видны края исходного кадра.
  const thumb={transform:'translate('+(from.x-to.x)+'px,'+(from.y-to.y)+'px) scale('+ratio+')',
   clipPath:'inset('+cutY+'px '+cutX+'px round '+(5/ratio)+'px)'};
  const full={transform:'translate(0px,0px) scale(1)',clipPath:'inset(0px 0px round 0px)'};
  const a=play(copy,back?[full,thumb]:[thumb,full],back?315:490,0,back?'cubic-bezier(.35,.03,.19,1)':'cubic-bezier(.19,.73,.19,1)');
  return a;
 }
 function open(trigger){
  clear();owner=trigger;
  dialog.showModal();dialog.scrollTop=0;
  if(!canMove())return;
  const a=flight(owner,false);
  if(a){
   a.onfinish=()=>{image.style.removeProperty('opacity');copy?.remove();copy=null;active.delete(a);a.cancel()};
  }else{
   play(image,[{opacity:.15,transform:'scale(.966)'},{opacity:1,transform:'none'}],340);
  }
  play(stage,[{opacity:0},{opacity:1}],290);
  play(dialog.querySelector('.album-caption'),[{opacity:0,translate:'0 -8px'},{opacity:1,translate:'none'}],300,115);
  dialog.querySelectorAll('.dismiss,[data-turn]').forEach((el,i)=>{
   play(el,[{opacity:0,scale:'.86'},{opacity:1,scale:'1'}],210,155+i*21);
  });
 }
 function turn(direction){
  if(closing)return;
  clear();
  if(!dialog.open||!canMove()||!image.naturalWidth)return;
  const token=version;
  // Предыдущий ракурс остаётся до декодирования нового, в том числе при медленном чтении файла.
  const previous=copy=image.cloneNode(false);
  previous.alt='';previous.className='previous-angle';previous.setAttribute('aria-hidden','true');
  stage.append(previous);
  image.style.opacity='0';
  return ()=>{
   const reveal=()=>{
    if(token!==version||!dialog.open)return;
    image.style.removeProperty('opacity');
    const shift=direction>0?1:-1;
    const a=play(previous,[{opacity:1,transform:'none'},{opacity:0,transform:'translateX('+(-shift*5)+'%) scale(.98)'}],335);
    a.onfinish=()=>{previous.remove();if(copy===previous)copy=null;active.delete(a);a.cancel()};
    play(image,[{opacity:0,transform:'translateX('+(shift*6)+'%) scale(1.015)'},{opacity:1,transform:'none'}],415);
    play(dialog.querySelector('.album-caption span'),[{opacity:0,translate:'0 5px'},{opacity:1,translate:'none'}],230);
   };
   if(image.complete&&image.naturalWidth)reveal();
   else image.decode().then(reveal,()=>{if(token===version)clear()});
  };
 }
 function close(){
  if(closing){clear();dialog.close();return}
  if(!canMove()||copy?.classList.contains('photo-in-flight')){clear();dialog.close();return}
  clear();closing=true;
  const a=flight(owner,true);
  dialog.classList.add('closing-photo');
  const fade=play(stage,[{opacity:1},{opacity:0}],a?255:175);
  play(dialog.querySelector('.album-caption'),[{opacity:1},{opacity:0}],155);
  play(dialog.querySelector('.dismiss'),[{opacity:1},{opacity:0}],135);
  (a||fade).onfinish=()=>{dialog.close();clear()};
 }
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
 dialog.addEventListener('click',e=>{
  const box=dialog.getBoundingClientRect();
  const outside=e.target===dialog&&(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom);
  if(!outside&&!e.target.closest('[data-close]'))return;
  e.stopPropagation();e.preventDefault();close();
 },true);
 dialog.addEventListener('close',()=>{if(!dialog.open){clear();owner=null}});
 function settle(){
  if(closing)dialog.close();
  clear();
 }
 window.addEventListener('resize',settle);
 less.addEventListener?.('change',settle);
 return {open,turn,get closing(){return closing}};
}

/* Сценарии внутренних страниц локальной версии */
window.addEventListener('scroll',siteHeader.update,{passive:true});
const cards=many('.sample'),filters=many('.filters button'),needle=one('#list-query');
const related=one('#related'),otherCards=many('#related .sample');
const bands=many('.catalog-band'),chooser=one('.catalog-filter');
function applyList(){
 const group=one('.filters [aria-pressed=true]')?.dataset.filter||'';
 const terms=normalize(needle?.value||'').split(' ').filter(Boolean);
 let count=0;
 for(const item of cards){
  const show=(!group||item.dataset.group===group)&&terms.every(w=>normalize(item.textContent+' '+(item.querySelector('img')?.alt||'')+' '+(item.dataset.group||'')+' '+(item.closest('.catalog-band')?.querySelector('h2')?.textContent||'')).includes(w));
  const newlyVisible=item.hidden;
  item.hidden=!show;
  if(!show)continue;
  if(newlyVisible&&item.animate&&!less.matches){
   const last=item.getAnimations().find(x=>x.id==='filter');
   if(last)last.cancel();
   item.animate([{opacity:.34,translate:'0 10px'},{opacity:1,translate:'none'}],
     {id:'filter',duration:380,easing:'cubic-bezier(.22,.74,.15,1)',delay:Math.min(count,5)*32,fill:'backwards'});
  }
  count++;
 }
 for(const band of bands)band.hidden=!band.querySelector('.sample:not([hidden])');
 if(chooser){
  const summary=chooser.querySelector('summary');
  const label=group?'Раздел — '+group+'. Изменить фильтр':'Выбрать раздел';
  summary.setAttribute('aria-label',label);summary.title=label;
  chooser.classList.toggle('has-filter',!!group);
 }
 if(related){
  // Сводим результаты в одну сетку. При сбросе возвращаем исходный порядок и подзаголовок.
  const searching=!!terms.length;
  if(searching!==related.hidden){
   const grid=one(searching?'.shelf .samples':'#related .samples');
   for(const el of otherCards){
    el.toggleAttribute('data-other',searching);
    grid.append(el);
   }
   related.hidden=searching;
   one('.shelf-count a').hidden=searching;
  }
 }
 const reset=one('.no-projects');
 if(reset)reset.hidden=!!count;
 const tally=one('[data-tally]');
 if(tally){
  tally.dataset.initial||=tally.textContent;
  tally.textContent=terms.length?'Найдено — '+count:tally.dataset.initial;
 }
}
for(const button of filters)button.addEventListener('click',()=>{
 for(const f of filters)f.setAttribute('aria-pressed',String(f===button));
 applyList();
 if(chooser){chooser.open=false;chooser.querySelector('summary').focus({preventScroll:true})}
});
if(chooser){
 document.addEventListener('pointerdown',e=>{if(chooser.open&&!chooser.contains(e.target))chooser.open=false},{passive:true});
 document.addEventListener('focusin',e=>{if(chooser.open&&!chooser.contains(e.target))chooser.open=false});
 chooser.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();chooser.open=false;chooser.querySelector('summary').focus()}
 });
}
needle?.addEventListener('input',applyList);
one('[data-reset]')?.addEventListener('click',()=>{
 if(needle)needle.value='';
 for(const f of filters)f.setAttribute('aria-pressed',String(!f.dataset.filter));
 applyList();needle?.focus();
});
const photos=many('[data-select]'),big=one('.detail-main'),album=one('#album');
const photoMotion=setupPhotoMotion(album);
let pos=0,place=0,frames=[];
// Both the inline preview and the dialog take all parameters from the same
// gallery item. Clear attributes from the previous frame even on fast swipes.
function setGalleryImage(img,source){
 for(const key of ['hd','photoView','limit']){
  if(source.dataset[key])img.dataset[key]=source.dataset[key];
  else delete img.dataset[key];
 }
 if(source.dataset.limit)img.style.setProperty('--source-width',source.dataset.limit+'px');
 else img.style.removeProperty('--source-width');
 if(source.dataset.hd)img.srcset=source.dataset.hd+' 1x';
 else img.removeAttribute('srcset');
 img.src=source.src;
}
function photoAt(i){
 if(!photos.length)return;
 const n=(i+photos.length)%photos.length;
 if(n===pos)return;
 pos=n;
 photos.forEach((b,j)=>b.setAttribute('aria-pressed',String(pos===j)));
 const strip=one('.thumbnails'),indexLabel=one('.step-index');
 if(indexLabel)indexLabel.textContent=(pos+1)+' / '+photos.length;
 if(!strip.classList.contains('expanded')){
  const cell=photos[pos].getBoundingClientRect(),box=strip.getBoundingClientRect();
  if(cell.left<box.left||cell.right>box.right)strip.scrollBy({left:cell.left-box.left-4,behavior:less.matches?'instant':'smooth'});
 }
 const img=big.querySelector('img');
 setGalleryImage(img,photos[pos].querySelector('img'));
}
photos.forEach((el,i)=>el.onclick=()=>photoAt(i));
many('[data-step]').forEach(b=>b.onclick=()=>photoAt(pos+Number(b.dataset.step)));
many('[data-sheet]').forEach(b=>b.onclick=()=>{
 frames=photos;showFrame(Number(b.dataset.sheet));photoMotion.open(b);
});
const allShots=one('[data-all-shots]');
if(allShots)allShots.onclick=()=>{
 const strip=one('.thumbnails'),full=strip.classList.toggle('expanded');
 allShots.textContent=full?'Свернуть':'Все фото ('+photos.length+')';
 allShots.setAttribute('aria-expanded',String(full));
 if(!full)photos[pos].scrollIntoView({block:'nearest',inline:'center',behavior:'instant'});
};
function showFrame(i){
 if(!frames.length||photoMotion.closing)return;
 const reveal=album.open?photoMotion.turn(i-place):null;
 place=(i+frames.length)%frames.length;
 const target=frames[place];
 const image=one('#album img');
 setGalleryImage(image,target.querySelector('img'));
 const label=target.querySelector('strong')?.textContent||one('main h1').textContent;
 image.alt=label;
 one('.album-caption strong').textContent=label;
 const note=one('.album-caption p'),source=target.querySelector('img');
 const caption=target.dataset.photoCaption||source?.dataset.photoCaption||
   (target.closest('.catalog-band')&&source?.alt)||target.parentNode.querySelector('p')?.textContent||'';
 note.textContent=caption===label?'':caption;
 note.scrollTop=0;
 one('.album-caption span').textContent=frames.length===1?'':(place+1)+' / '+frames.length;
 for(const b of many('[data-turn]'))b.hidden=frames.length<=1;
 window.saPaintings?.select(target,image);
 reveal?.();
}
for(const button of many('[data-enlarge]')){
 button.onclick=()=>{
  const art=window.saPaintings?.frames(button,showFrame);
  if(art){frames=art;showFrame(0);photoMotion.open(button);return}
  const scope=button.closest('.catalog-band')||document;
  frames=big?photos:Array.from(scope.querySelectorAll('.piece[data-enlarge]')).filter(el=>!el.closest('[hidden]'));
  if(!frames.length)frames=[button];
  showFrame(big?pos:frames.indexOf(button));
  photoMotion.open(button);
 };
}
many('[data-turn]').forEach(b=>b.onclick=()=>showFrame(place+Number(b.dataset.turn)));
document.addEventListener('keydown',e=>{
 if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
 const dir=e.key==='ArrowRight'?1:-1;
 if(album?.open){e.preventDefault();showFrame(place+dir)}
 else if(big&&!one('dialog[open]')&&e.target.closest('.detail-photos')){
  e.preventDefault();photoAt(pos+dir);photos[pos]?.focus({preventScroll:true});
 }
});
function swipe(el,move){
 if(!el)return;
 let origin=null;
 el.addEventListener('touchstart',e=>{
  origin=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null;
 },{passive:true});
 el.addEventListener('touchend',e=>{
  if(!origin)return;
  const dx=e.changedTouches[0].clientX-origin[0],dy=e.changedTouches[0].clientY-origin[1];
  if(Math.abs(dx)>44&&Math.abs(dx)>1.5*Math.abs(dy))move(dx<0?1:-1);
  origin=null;
 },{passive:true});
}
swipe(one('.enlarged'),d=>showFrame(place+d));
swipe(big,d=>photoAt(pos+d));
const copy=one('#copy-address');
if(copy)copy.onclick=async()=>{
 const address=one('#address');
 try{
  await navigator.clipboard.writeText(address.textContent);
  copy.textContent='Адрес скопирован';
 }catch{
  const range=document.createRange();range.selectNodeContents(address);
  getSelection().removeAllRanges();getSelection().addRange(range);
  copy.textContent='Адрес выделен';
 }
 setTimeout(()=>copy.textContent='Скопировать адрес',2400);
};
document.addEventListener('click',e=>{
 const trigger=e.target.closest('[data-open="quote"]');
 if(!trigger)return;
 const brief=one('#brief'),type=one('#kind');
 type.selectedIndex=trigger.dataset.plan||document.body.matches('.inner-offer')?1:document.body.matches('.inner-design,.inner-planning')?2:document.body.matches('.inner-home')?4:0;
 if(brief.value===brief.dataset.auto||!brief.value){
  const option=trigger.closest('#album')&&!big?one('.album-caption strong').textContent:'';
  brief.value=one('main h1').textContent+(option?' — '+option:'')+'. ';
  brief.dataset.auto=brief.value;
 }
},true);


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

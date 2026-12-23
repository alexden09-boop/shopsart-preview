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

if(one("#catalog")){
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
  window.saStudio?.release();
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
 function turn(direction,studio=false){
  if(closing)return;
  clear();
  if(studio)return;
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
  window.studioResetZoom?.();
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
 const exact=directoryMatches(terms);
 let count=0;
 for(const item of cards){
  const show=(!group||item.dataset.group===group)&&(exact ? exact.has(item) : terms.every(w=>normalize(item.textContent+' '+(item.querySelector('img')?.alt||'')+' '+(item.dataset.group||'')+' '+(item.closest('.catalog-band')?.querySelector('h2')?.textContent||'')).includes(w)));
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
// Build the small local index on demand from the printed names and references.
// The general word search still handles descriptions, materials and dimensions.
const directoryMatches = (() => {
 let index;
 const latin = {а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',
  л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',
  ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
 const similar = {а:'a',в:'b',е:'e',к:'k',м:'m',н:'h',о:'o',р:'p',с:'c',т:'t',у:'y',х:'x'};
 const unpadded = key => key.replace(/\d+/g,n=>n.replace(/^0+(?=\d)/,''));
 function forms(value) {
  const key = normalize(value).replaceAll(' ', '');
  return [key, key.replace(/[а-я]/g,c=>similar[c]||c), key.replace(/[а-я]/g,c=>latin[c]??c)];
 }

 function build() {
  const collection = bands[0]?.querySelector('h2')?.textContent.match(/Коллекция «([^»]+)»/)?.[1];
  const heading = one('main h1')?.textContent || '';
  const material = heading.match(/ЛДСП|МДФ|пластик|Манекен/i)?.[0];
  return cards.map(item => {
   const alt = item.querySelector('img')?.alt || '';
   const name = item.dataset.sampleName || alt;
   const title = normalize(item.querySelector('strong')?.textContent || '');
   const refs = [];
   const part = name.match(/^(\d{1,3})(?:\s+([^.]+))?\.\s*([А-ЯЁа-яё]+)/);
   if (part && (item.dataset.sampleName || item.id.startsWith('example-'))) {
    // Собственный номер модели, а не порядковый номер элемента на странице.
    const [, number, prefix, noun] = part;
    refs.push(number);
    for (const word of [prefix || noun, collection || heading]) {
     if (word) refs.push(number+word, word+number);
    }
   } else if (/^Артикул/i.test(name)) {
    const code = name.replace(/^Артикул\s*:?\s*#?/i,'');
    for (const id of (material === 'ЛДСП' ? code.split(' ')[0] : code).split(',')) {
     refs.push(id);
     if (material) refs.push(material+id);
    }
   }
   const codes = refs.flatMap(forms);
   return {item, title, names:forms(title), codes:new Set(codes), short:new Set(codes.map(unpadded)),
    text:normalize([title,item.textContent,alt,item.dataset.group,item.closest('.catalog-band')?.querySelector('h2')?.textContent].join(' '))};
  });
 }

 return terms => {
  if (!terms.length || !document.body.classList.contains('inner-catalog')) return null;
  index ||= build();
  const phrase = terms.join(' ');
  const keys = forms(phrase.replace(/^(?:арт|артикул|модель|коллекция) /,'')).filter(Boolean);
  if (/\d/.test(phrase)) {
   // Prefer exact digits before trying «РО3» for the printed «03 РО».
   const direct = index.filter(row=>keys.some(key=>row.codes.has(key)));
   if (direct.length) return new Set(direct.map(row=>row.item));
   const short = keys.map(unpadded);
   const matches = index.filter(row=>short.some(key=>row.short.has(key)));
   if (matches.length) return new Set(matches.map(row=>row.item));
  }
  // «Дар» must not match «подарков» or «Аэродар». Keep genuine mentions
  // of a collection in the captions of completed interiors.
  const named = index.filter(row=>keys.some(key=>row.names.includes(key)));
  if (!named.length) return null;
  const titles = named.map(row=>row.title);
  return new Set(index.filter(row=>titles.some(name=>(' '+row.text+' ').includes(' '+name+' '))).map(row=>row.item));
 };
})();

// A list belongs to its history entry, even when navigation did not animate a photo.
// Run before the browser restores the scroll offset so the list has its old height.
(() => {
 if (!needle || !cards.length) return;
 const current = () => history.state?.shopsArtList;
 const selected = () => one('.filters [aria-pressed=true]')?.dataset.filter || '';

 function remember(event) {
  const item = {query:needle.value, group:selected()};
  const saved = current();
  if (saved?.group === item.group && saved.query === item.query) return;
  try {
   // A deliberate filter change can hide the model we originally jumped to.
   // Do not reopen it and cancel the buyer's new filter on the next Back.
   const stale = event && /^#sample-\d+$/.test(location.hash) &&
    document.getElementById(location.hash.slice(1))?.closest('[hidden]');
   history.replaceState({...history.state, shopsArtList:item}, '', stale ? location.href.split('#')[0] : location.href);
  } catch { /* The list remains usable if history writes are restricted. */ }
 }

 function show(query, group) {
  if (needle.value === query && selected() === group) return;
  needle.value = query;
  for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.filter === group));
  applyList();
 }

 function reveal() {
  const hash = location.hash;
  if (hash === '#selection') {
   // The introductory link must reach the collection even after selecting
   // just the interiors or entering a query with no results.
   if (bands[0]?.hidden || one('.no-projects:not([hidden])')) show('', '');
  } else if (/^#(?:example|sample)-\d+$/.test(hash)) {
   const target = document.getElementById(hash.slice(1));
   if (target?.closest('[hidden]')) {
    show('', '');
    target.querySelector('button')?.focus({preventScroll:true});
    target.scrollIntoView({block:'start', behavior:'instant'});
   }
  }
  remember();
 }

 function visit() {
  const saved = current();
  if (saved) show(saved.query, saved.group);
  else reveal(); // A new fragment starts with a fresh history entry.
 }

 needle.addEventListener('input', remember);
 for (const button of filters) button.addEventListener('click', remember);
 one('[data-reset]')?.addEventListener('click', remember);
 document.addEventListener('click', e => {
  // A second click on the current fragment does not fire hashchange.
  const link = e.target.closest('a[href]');
  if (!link?.hash || link.href !== location.href || e.defaultPrevented || e.button !== 0 ||
      e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || link.target) return;
  reveal();
 });
 window.addEventListener('popstate', visit);
 window.addEventListener('hashchange', visit);
 window.addEventListener('pageshow', visit);
 visit();
})();

const photos=many('[data-select]:not([data-shot-repeat])'),big=one('.detail-main'),album=one('#album');
const photoMotion=setupPhotoMotion(album);
let pos=0,place=0,frames=[];
const storyAnchor=one('.leadtext a[href*="?story="]');
// Included in sections.js after the page gallery has been identified. Other
// viewers (equipment, grouped products, paintings) have their own frame lists.
const galleryState = (() => {
  const strip = one('.detail-photos .thumbnails');
  const drawings = !!one('.drawing-index .document-list');
  // Several galleries consolidate repeated files. Keep the old 1-based shot
  // numbers in incoming links and use the first equivalent number on exit.
  const ids = photos.map((button, i) => button.dataset.shotIds
    ? button.dataset.shotIds.trim().split(/\s+/).map(Number) : [i + 1]);
  let restoring = false;

  function align(instant = false) {
    if (!strip || !photos[pos]) return;
    const box = strip.getBoundingClientRect();
    const cell = photos[pos].getBoundingClientRect();
    const pad = 5; // selected thumbnail outline and offset
    if (strip.classList.contains('expanded')) {
      // Only scroll the grid, even while the dialog obscures the page.
      if (cell.top < box.top + pad) strip.scrollTop += cell.top - box.top - pad;
      else if (cell.bottom > box.bottom - pad) strip.scrollTop += cell.bottom - box.bottom + pad;
    } else if (cell.left < box.left + pad || cell.right > box.right - pad) {
      strip.scrollBy({left: cell.left - box.left - pad,
                      behavior: instant || less.matches ? 'instant' : 'smooth'});
    }
  }

  function save(returning = false) {
    const shot = ids[pos][0];
    if (storyAnchor) {
      const story = new URL(storyAnchor.href);
      story.searchParams.set('shot', shot);
      storyAnchor.href = story.href;
    }
    if (restoring) return;
    const expanded = strip.classList.contains('expanded');
    const previous = history.state?.shopsArtGallery;
    if (!returning && !drawings && previous?.shot === shot && previous.expanded === expanded) return;
    try {
      const url = new URL(location.href);
      // When a shared product link is already open, keep it in sync with
      // explicit turns. Never carry the previous shelf's finish to another SKU.
      if (!drawings && modelAt(url.hash) >= 0) {
        const card = document.getElementById('model-' + photos[pos].dataset.select);
        const same = card && url.hash === '#' + card.id;
        if (card) url.hash = card.id;
        else {
          url.hash = '';
          url.searchParams.set('shot', shot);
        }
        const option = card?.dataset.selectedVariant;
        if (option) url.searchParams.set('variant', option);
        else if (!same || option === '') url.searchParams.delete('variant');
      }
      if (url.searchParams.has('shot')) url.searchParams.set('shot', shot);
      // documents.js owns the sheet, expanded state and #drawing-N fragment.
      // Keep an incoming ?shot link shareable after a turn as well.
      if (drawings) {
        if (url.href !== location.href) history.replaceState(history.state, '', url);
        return;
      }
      history.replaceState({...history.state, shopsArtGallery: {shot, expanded}}, '', url);
    } catch { /* Still allow browsing when history writes are restricted. */ }
  }

  function modelAt(hash) {
    if (!/^#model-\d+$/.test(hash)) return -1;
    const sheet = document.getElementById(hash.slice(1))?.querySelector('[data-model]')?.dataset.sheet;
    return sheet == null ? -1 : photos.findIndex(photo => photo.dataset.select === sheet);
  }

  function restore(direct = false) {
    const saved = !drawings && !direct && history.state?.shopsArtGallery;
    const shot = saved?.shot ?? Number(new URL(location.href).searchParams.get('shot'));
    const model = !drawings && !saved ? modelAt(location.hash) : -1;
    const wanted = model >= 0 ? model : ids.findIndex(group => group.includes(shot));
    restoring = true;
    try {
      if (saved && allShots && saved.expanded !== strip.classList.contains('expanded')) allShots.click();
      if (wanted >= 0 && wanted !== pos) photoAt(wanted, true);
      else save(); // The first photo must also override the story's default starting point.
      align(true);
    } finally {
      restoring = false;
    }
  }

  function start() {
    if (!strip || !photos.length) return;
    restore();
    addEventListener('popstate', () => {
      if (window.saPanelHistory?.retaining()) { retain(); return; }
      if (drawings) return;
      if (history.state?.shopsArtGallery || modelAt(location.hash) >= 0 ||
          new URL(location.href).searchParams.has('shot')) restore();
      else save();
    });
    // Account for rotation and changes in the number of grid columns.
    if (window.ResizeObserver) new ResizeObserver(() => align(true)).observe(strip);
    else addEventListener('resize', () => align(true));
  }

  function retain() {
    if (!strip || !photos[pos]) return;
    if (!drawings) {
      save(true);
      return;
    }
    const sheet = Number(photos[pos].dataset.select);
    const row = document.querySelector('.document-list [data-sheet="'+sheet+'"]');
    if (!row) return;
    const drawing = {sheet, expanded:strip.classList.contains('expanded')};
    const url = new URL(location.href);
    if (/^#drawing-\d+$/.test(url.hash)) url.hash = row.id;
    if (url.searchParams.has('shot')) url.searchParams.set('shot', ids[pos][0]);
    history.replaceState({...history.state,shopsArtDrawing:drawing},'',url);
  }
  return {start, save, align, restore, modelAt, retain};
})();
const rememberShot = galleryState.save;

// Both the inline preview and the dialog take all parameters from the same
// gallery item. Clear attributes from the previous frame even on fast swipes.
function setGalleryImage(img,source){
 for(const key of ['hd','photoView','limit','grade','aligned','fidelity']){
  if(source.dataset[key])img.dataset[key]=source.dataset[key];
  else delete img.dataset[key];
 }
 if(source.dataset.limit)img.style.setProperty('--source-width',source.dataset.limit+'px');
 else img.style.removeProperty('--source-width');
 for(const key of ['width','height']){
  if(source.hasAttribute(key))img.setAttribute(key,source.getAttribute(key));
  else img.removeAttribute(key);
 }
 img.removeAttribute('sizes');
 if(source.dataset.hd)img.srcset=source.dataset.hd+' 1x';
 else img.removeAttribute('srcset');
 img.src=source.src;
 window.saStudio?.grade(img);
}
const modelJumps=many('.model-jump').map(a=>[a,a.querySelector('span').textContent]);
function modelDetails(i){
 if(!modelJumps.length)return;
 const card=document.getElementById('model-'+photos[i]?.dataset.select),name=card?.querySelector('h3')?.textContent?.trim();
 const amount=card?.querySelector('.model-price b')?.textContent;
 if(name)photos[i].dataset.modelTitle=name;
 const label=name||photos[i]?.querySelector('img')?.alt||one('main h1').textContent;
 if(big){
  big.querySelector('img').alt=label;
  big.closest('button')?.setAttribute('aria-label','Увеличить — '+label);
 }
 for(const [a,fallback] of modelJumps){
  a.setAttribute('href',card?'#'+card.id:'#models');
  a.querySelector('span').textContent=name?(name+(amount?'  ·  от '+amount:'')):fallback;
 }
}
modelDetails(pos);
const shotCaption=one('.album-shot');
function photoAt(i,instant=false){
 const move=i-pos;
 if(!photos.length)return;
 const n=(i+photos.length)%photos.length;
 if(n===pos)return;
 pos=n;
 modelDetails(pos);
 if(shotCaption)shotCaption.textContent=photos[pos].dataset.modelTitle||photos[pos].dataset.photoCaption;
 rememberShot();
 photos.forEach((b,j)=>b.setAttribute('aria-pressed',String(pos===j)));
 const strip=one('.thumbnails'),indexLabel=one('.step-index');
 if(indexLabel)indexLabel.textContent=(pos+1)+' / '+photos.length;
 galleryState.align(instant||album?.open);
 const img=big.querySelector('img');
 const source=photos[pos].querySelector('img');
 if(!modelJumps.length&&source.alt)img.alt=source.alt;
 const apply=()=>setGalleryImage(img,source);
 if(window.saStudio)window.saStudio.swap(img,apply,move,instant||album?.open);
 else apply();
}
photos.forEach((el,i)=>el.onclick=()=>photoAt(i));

many('[data-step]').forEach(b=>b.onclick=()=>photoAt(pos+Number(b.dataset.step)));
many('[data-sheet]').forEach(b=>b.onclick=()=>{
 const origin=Number(b.dataset.sheet);
 const sheet=photos[origin]?.dataset.select===b.dataset.sheet?origin:
  photos.findIndex(el=>el.dataset.select===b.dataset.sheet||el.dataset.shotIds?.split(' ').includes(String(origin+1)));
 if(sheet<0)return;
 if(b.matches('[data-model],.ha-choice')||b.closest('.document-list')){
  b.focus({preventScroll:true});photoAt(sheet,true);
 }
 frames=photos;showFrame(sheet);photoMotion.open(b);
});
const allShots=one('[data-all-shots]');
if(allShots)allShots.onclick=()=>{
 const strip=one('.thumbnails'),full=strip.classList.toggle('expanded');
 allShots.textContent=full?'Свернуть':(allShots.dataset.compactLabel||'Все фото ('+photos.length+')');
 allShots.setAttribute('aria-expanded',String(full));
 galleryState.align(true);
 rememberShot();
};
galleryState.start();
function showFrame(i){
 if(!frames.length||photoMotion.closing)return;
 const delta=i-place;
 if(album.open)window.studioResetZoom?.();
 const animated=album.open&&!!window.saStudio;
 const reveal=album.open?photoMotion.turn(delta,animated):null;
 place=(i+frames.length)%frames.length;
 const target=frames[place];
 const image=one('#album img');
 const apply=()=>setGalleryImage(image,target.querySelector('img'));
 if(animated)window.saStudio.swap(image,apply,delta);
 else apply();
 if(frames===photos&&album.open)photoAt(place,true);
 const label=target.querySelector('strong')?.textContent||one('main h1').textContent;
 image.alt=frames===photos&&target.dataset.modelTitle||label;
 one('.album-caption strong').textContent=label;
 const note=one('.album-caption p'),source=target.querySelector('img');
 const caption=target.dataset.photoCaption||source?.dataset.photoCaption||
   (target.closest('.catalog-band')&&source?.alt)||target.parentNode.querySelector('p')?.textContent||'';
 note.textContent=caption===label?'':caption;
 if(frames!==photos)note.parentNode.classList.remove('model-data');
 if(modelJumps.length&&frames===photos){
  const card=document.getElementById('model-'+target.dataset.select);
  const name=card?.querySelector('h3')?.textContent?.trim();
  const text=note.textContent;
  const split=name&&text.startsWith(name)&&name!==text;
  note.parentNode.classList.toggle('model-data',!!split);
  if(split){
   note.textContent='';
   let cursor=0;
   const line=(cls,end)=>{
    const b=document.createElement('b');b.className=cls;
    b.textContent=text.slice(cursor,end);note.append(b);cursor=end;
   };
   line('model-name',name.length);
   const cost=/Цена от:\s*\d+(?:,\d+)?\s*руб\./.exec(text);
   for(const node of card.querySelectorAll('.model-field')){
    const field=node.textContent.trim();
    const pos=text.indexOf(field,cursor);
    if(pos<cursor||text.slice(cursor,pos).trim())break;
    line('model-dimension',pos+field.length);
   }
   if(cost&&cost.index>=cursor){
    if(text.slice(cursor,cost.index).trim())line('model-dimension',cost.index);
    line('model-amount',cost.index+cost[0].length);
   }
   note.append(document.createTextNode(text.slice(cursor)));
  }
 }
 note.parentNode.scrollTop=0;
 note.closest('.album-caption').scrollTop=0;
 note.scrollTop=0;
 one('.album-caption span').textContent=frames.length===1?'':(place+1)+' / '+frames.length;
 for(const b of many('[data-turn]'))b.hidden=frames.length<=1;
 window.saPaintings?.select(target,image);
 reveal?.();
}
for(const button of many('[data-enlarge]')){
 button.onclick=()=>{
  if(button.hasAttribute('data-catalog-frame')){
   frames=Array.from(button.closest('.catalog-set-grid').querySelectorAll('[data-catalog-frame]'));
   showFrame(frames.indexOf(button));photoMotion.open(button);return;
  }
  if(button.hasAttribute('data-equipment')){
   frames=Array.from(button.closest('.album-products').querySelectorAll('[data-equipment]'));
   showFrame(frames.indexOf(button));photoMotion.open(button);return;
  }
  const art=window.saPaintings?.frames(button,showFrame);
  if(art){
   for(const tile of art)tile.dataset.quoteOrigin=button.closest('.sample').id;
   frames=art;showFrame(0);photoMotion.open(button);return}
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
window.studioMountViewer=()=>{
 window.studioResetZoom=window.saStudio.gestures(album,big,
  d=>{if(frames.length>1)showFrame(place+d)}, d=>photoAt(pos+d));
};
if(window.saStudio?.gestures)window.studioMountViewer();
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


;// Identify an option by its printed values, never a table position.
(() => {
 const tables = many('.model-card .model-table');
 if (!tables.length) return;
 const options = new Map();

 function select(card, value, fromTable = false) {
  const entry = options.get(card);
  if (!entry) return;
  const {rows, request} = entry;
  const chosen = rows.get(value);
  card.dataset.selectedVariant = chosen ? value : '';
  for (const row of rows.values()) {
   row.querySelector('.variant-choice').setAttribute('aria-pressed',String(row === chosen));
  }
  request.hidden = !chosen;
  if (fromTable) {
   const index = galleryState.modelAt('#' + card.id);
   if (index >= 0) photoAt(index, true);
  }
  const url = new URL(location.href);
  if (!fromTable && (url.hash !== '#' + card.id || !url.searchParams.has('variant'))) return;
  if (!fromTable && (chosen || !value) && (url.searchParams.get('variant') || '') === value) return;
  url.hash = card.id;
  url.searchParams.delete('shot');
  if (chosen) url.searchParams.set('variant',value);
  else url.searchParams.delete('variant');
  if (url.href !== location.href) {
   try { history.replaceState(history.state,'',url); } catch { /* The quote still has its link. */ }
  }
 }

 function restore() {
  const url = new URL(location.href);
  const card = document.getElementById(url.hash.slice(1));
  if (!options.has(card)) return;
  const ref = url.searchParams.get('variant');
  if (ref !== null) select(card,ref);
 }

 for (const table of tables) {
  const card = table.closest('.model-card');
  if (!options.has(card)) {
   const request = document.createElement('button');
   request.type = 'button';
   request.dataset.open = 'quote';
   request.className = 'variant-request';
   request.setAttribute('aria-haspopup','dialog');
   request.setAttribute('aria-controls','quote');
   request.textContent = 'Рассчитать этот вариант';
   request.hidden = true;
   request.addEventListener('click',()=>openDialog(request));
   card.querySelector('.model-copy').append(request);
   options.set(card,{rows:new Map(),request});
  }
  const {rows} = options.get(card);
  for (const row of table.querySelectorAll('tr[data-variant]')) {
   const ref = row.dataset.variant;
   const control = document.createElement('button');
   control.type = 'button';
   control.className = 'variant-choice';
   control.setAttribute('aria-pressed','false');
   const values = Array.from(row.cells,cell=>cell.textContent.trim());
   const label = values.map((value,i)=>table.tHead.rows[0].cells[i].textContent + ' ' + value).join(', ');
   control.setAttribute('aria-label','Выбрать для расчёта. ' + label);
   control.title = 'Выбрать для расчёта';
   control.textContent = values[0];
   row.cells[0].replaceChildren(control);
   rows.set(ref,row);
   row.addEventListener('click',e=>{
    if (e.defaultPrevented || e.button !== 0 ||
        (e.detail && window.getSelection()?.toString() && row.contains(window.getSelection().anchorNode))) return;
    select(card,card.dataset.selectedVariant === ref ? '' : ref,true);
   });
  }
 }
 window.saVariant = {select,restore};
 restore();
 addEventListener('popstate',restore);
})();

;// The painting viewer creates a separate strip of angles each time a card opens.
// Read the actual selected tile, including when a swipe or a keyboard shortcut
// changed it. Keep ordinary #example-N links as links to the product grid.
;(() => {
  const album = document.getElementById('album');
  if (!album || !window.saPaintings) return;

  const selected = () => album.querySelector('.art-tile[aria-pressed="true"]');
  function current() {
    if (!album.open || !album.classList.contains('art-active')) return null;
    const tile = selected();
    if (!tile?.dataset.quoteOrigin) return null;
    return {
      id: tile.dataset.quoteOrigin,
      angle: Number(tile.dataset.angle) + 1,
      total: tile.parentElement.children.length,
      image: tile.querySelector('img')
    };
  }

  function target() {
    const raw = new URL(location.href).searchParams.get('angle');
    if (!/^[1-9]\d*$/.test(raw) || !/^#example-[1-9]\d*$/.test(location.hash)) return null;
    const id = location.hash.slice(1);
    const button = document.getElementById(id)?.querySelector('button.piece[data-enlarge]');
    return button && {id, button, angle: Number(raw)};
  }

  function align() {
    const tile = selected();
    if (!album.open || !tile) return;
    const strip = tile.parentElement;
    const active = tile.getBoundingClientRect(), box = strip.getBoundingClientRect();
    if (active.left < box.left) strip.scrollLeft += active.left - box.left - 10;
    if (active.right > box.right) strip.scrollLeft += active.right - box.right + 10;
  }

  function restore() {
    const next = target(), active = current();
    if (!next) {
      if (active) album.close();
      return false;
    }
    if (document.querySelector('dialog[open]:not(#album)')) return false;
    if (active?.id !== next.id) {
      if (album.open) album.close();
      if (next.button.closest('[hidden]')) document.querySelector('[data-reset]')?.click();
      next.button.scrollIntoView({block:'center', behavior:'instant'});
      next.button.focus({preventScroll:true});
      next.button.click();
    }
    const tile = album.querySelector('.art-tile[data-angle="'+(next.angle-1)+'"]');
    if (!tile) {
      if (album.open) album.close();
      return false;
    }
    if (tile.getAttribute('aria-pressed') !== 'true') {
      tile.click();
      // When both views are cached, do not dissolve from the default front view.
      window.saStudio?.finish(album.querySelector('.enlarged img'));
    }
    align();
    return true;
  }

  // Only maintain a URL that was explicitly opened as a deep link. Ordinary
  // browsing must not grow the history stack or take over page-level filtering.
  const sync = new MutationObserver(() => {
    const active = current();
    if (!active) return;
    const entry = target();
    if (!entry || entry.id === active.id && entry.angle === active.angle) return;
    const url = new URL(location.href);
    url.searchParams.set('angle', String(active.angle));
    url.hash = active.id;
    try { history.replaceState(history.state, '', url); }
    catch { /* The full gallery remains usable in restricted history modes. */ }
  });
  sync.observe(album, {subtree:true, attributeFilter:['aria-pressed']});
  window.saPaintingSelection = {current, restore};
  addEventListener('popstate', restore);
  addEventListener('resize', align);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', restore, {once:true});
  } else restore();
})();

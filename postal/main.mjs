import { carriers, counties, modes, points } from './runtime/atlas.js';
import { accelerate, advance, assist, buy, capacity, current, dueIn, finalStop, frameKey, free, load, newGame, nextShift, plan, quote, ready, send, slotCount, suggested, toggle, trace, workers } from './runtime/game.js';
import { cargo, icon, logo, logoTag } from './runtime/icons.js';
import { MapView } from './runtime/map.js';
import { renderPage } from './runtime/pages.js';

const $=id=>document.getElementById(id);
const storageKey='postal.routebook.1';
const prefersStill=matchMedia('(prefers-reduced-motion: reduce)');
let prefs={sound:true,still:prefersStill.matches,speed:1};
let s,stored=true;
try {
  const snapshot=JSON.parse(localStorage.getItem(storageKey));
  if(snapshot?.s?.version===1) {s=snapshot.s; Object.assign(prefs,snapshot.prefs);}
} catch {stored=false;}
s??=newGame();
function save() {
  try {localStorage.setItem(storageKey,JSON.stringify({s,prefs}));}
  catch { if(stored) say('Storage unavailable. Keep this tab open.');stored=false; }
}
const sound=Object.fromEntries(['stamp','horn','ding'].map(key=>[key,new Audio('./assets/'+key+'.mp3')]));
function play(name) {
  if(!prefs.sound)return;
  const clip=sound[name];clip.volume=name==='horn'?.24:.42;clip.currentTime=0;
  clip.play().catch(()=>{});
}
const scene=new MapView($('back'),$('front'),$('field'));
const dialog=$('sheet');
let frame={hub:s.home,mode:0},modal='',param=0,toastTimer,summaryTimer;
let draft={home:s.home,world:s.world,partner:s.partner,rush:Number(s.rush)};
const base=()=>({hub:s.home,mode:0});
if(s.selected.length) frame=current(load(s)[0]);
function say(message) {
  clearTimeout(toastTimer);
  $('toast').textContent=message;
  toastTimer=setTimeout(()=>$('toast').textContent='',2400);
}
function content(el,html) {
  if(el._last===html)return;
  const focused=el.contains(document.activeElement)?document.activeElement?.dataset.focus:null;
  el.innerHTML=html; el._last=html;
  if(focused) el.querySelector('[data-focus="'+focused+'"]')?.focus({preventScroll:true});
}
function btn(action,value,label,body,style='') {
  return `<button data-do="${action}" data-id="${value}" data-focus="${action}-${value}" aria-label="${label}" class="${style}">${body}</button>`;
}

function hud() {
  const layer=frame.mode===-1?'Depot':modes[frame.mode].title;
  content($('hud'), `${logo()}
    <div id="time">
      <button id="shift" class="lozenge night" data-do="brief" data-focus="day" aria-label="Day ${s.day}, ${s.served} of ${s.jobs.length} delivered. Shift goals">
        ${s.rush?icon('bolt'):icon('sun')}<b>Day ${s.day}</b><span class="track"><i style="width:${100*s.served/s.jobs.length}%"></i></span>
        ${icon('package')}<strong>${s.served}/${s.jobs.length}</strong>
      </button>
      <button id="layer" class="lozenge" data-do="layers" data-focus="layer" aria-label="Change map, now ${layer}">${icon(frame.mode===-1?'depot':frame.mode<2?'pin':'globe')}${layer}${icon('down')}</button>
    </div>
    <div id="funds">
      <button id="cash" class="lozenge night" data-do="garage" data-focus="cash" aria-label="${s.coins} coins. Upgrade fleet">${icon('coin')}<b>${s.coins.toLocaleString('en-US')}</b></button>
      ${btn('speed',0,'Change speed. Currently '+prefs.speed+' times',prefs.speed+'×','square')}
      ${btn('pause',0,'Pause and settings',icon('pause'),'square')}
    </div>`);
  const count=s.jobs.filter(j=>j.status==='waiting').length;
  content($('tools'),[
    ['atlas','map','Network'],[frame.mode<0?'backMap':'floor',frame.mode<0?'map':'depot',frame.mode<0?'Map':'Depot'],['garage','garage','Garage'],
  ].map(([page,art,label])=>btn(page,0,label,icon(art)+'<span>'+label+'</span>'+(page==='floor'&&s.started&&count?'<sup>'+count+'</sup>':''),'raised')).join(''));
}

function stops() {
  const {g}=scene;
  if (frame.mode<0) {content($('towns'),'');return;}
  const route=plan(s);
  const items=ready(s).filter(j=>frameKey(current(j))===frameKey(frame));
  const names=[...points(s,frame.hub,frame.mode),counties[frame.hub].hub];
  const html=names.map((name,i)=>{
    const [x,y]=g.pts[i];
    const jobs=items.filter(j=>current(j).point===i);
    const chosen=jobs.find(j=>s.selected.includes(j.id));
    const status=i===6?'hub':chosen?'picked':jobs.length?'available':'away';
    const leg=chosen&&route?.legs.find(l=>l.id===chosen.id);
    const eta=leg?`<em class="${leg.late?'late':''}">${leg.late?'Late · ':''}${Math.ceil(leg.end-s.time)}s</em>`:'';
    const badge=chosen?s.selected.indexOf(chosen.id)+1:jobs.some(j=>j.issue)?'!':jobs.length>1?jobs.length:icon('package');
    const desc=i===6?'Depot':chosen?'Unload':jobs.length?'Load parcel':'Town details';
    return `<button class="stop ${status}" data-do="town" data-id="${i}" data-focus="stop${i}" aria-label="${name}, ${desc}" style="left:${x}px;top:${y+(i===6?17:10)*g.k+(g.h<200?18:Math.max(23,Math.min(33,g.w*.028)))}px">${eta}<span>${i===6?icon('star'):''}${name}${jobs.length?'<i>'+badge+'</i>':''}</span></button>`;
  }).join('');
  content($('towns'),html);
}

function card(j) {
  const f=current(j),sel=s.selected.indexOf(j.id),wide=f.town.length;
  const level=f.mode?modes[f.mode].title:'';
  const origin=f.hub===s.home?'':counties[f.hub].hub;
  const desc=carriers[j.brand].name+' to '+f.town+(j.issue?', trace required':', '+j.size+' slots');
  return `<div class="card" data-job="${j.id}">
    <button class="pick ${origin?'transfer':''} ${sel>=0?'selected':''} ${j.issue?'problem':''}" data-do="pick" data-id="${j.id}" data-focus="pick${j.id}" aria-pressed="${sel>=0}" aria-label="${desc}">
    ${logoTag(j.brand)}${cargo(j.brand)}
    ${sel>=0?'<b class="mark">'+(sel+1)+'</b>':j.issue?'<b class="mark issue">!</b>':level?'<b class="mark">'+icon(f.mode>1?'jet':'van')+'</b>':''}
    ${j.size>1?'<b class="mark size">×2</b>':''}
    ${origin?'<span class="origin">'+origin+' →</span>':''}
    <strong class="name ${wide>=12?'wide':wide>=9?'long':''}">${f.town}</strong>
    <span class="stats"><span>${icon('clock')}<b class="due"></b></span><span>${icon('coin')}${quote(s,j)}</span></span>
    <span class="timer"><i></i></span>
    </button>
    ${btn('details',j.id,'Track '+desc,icon('info'),'info')}
  </div>`;
}

function cards() {
  const jobs=ready(s),orders=$('orders');
  // Keep the remaining cards in place while clocks tick. Insert returning
  // transfers before unsorted space, with a live count for overflow.
  const key=jobs.map(j=>[j.id,j.stage,j.issue,quote(s,j)]).join('|')+':'+s.selected+':'+s.served;
  if(orders.dataset.key===key)return;
  orders.dataset.key=key;
  const waiting=s.jobs.filter(j=>j.status==='waiting');
  const ghosts=Array.from({length:Math.max(0,4-jobs.length)},(_,i)=>{
    const pending=waiting[i];
    return `<div class="card">${pending?btn('floor',0,'Go to depot',icon('depot')+'Sorting…','ghost'):'<span class="ghost">'+icon('check')+'Cleared</span>'}</div>`;
  }).join('');
  const scroll=orders.scrollLeft;
  content(orders,jobs.map(card).join('')+ghosts);
  orders.scrollLeft=scroll;
}

function tickLabels() {
  for(const node of $('orders').querySelectorAll('[data-job]')) {
    const j=s.jobs[+node.dataset.job],sec=dueIn(s,j),el=node.querySelector('.due');
    const value=sec<=0?'Late':sec+'s';
    if(el.textContent!==value) {
      el.textContent=value;
      node.querySelector('.pick').classList.toggle('urgent',sec<=10);
      node.querySelector('.timer i').style.transform='scaleX('+Math.min(1,Math.max(0,sec/j.window))+')';
      const desc=carriers[j.brand].name+' to '+current(j).town+', '+j.size+' slots, '+value+', '+quote(s,j)+' coins'+(j.issue?', trace required':'');
      node.querySelector('.pick').setAttribute('aria-label',desc);
    }
  }
}

function actions() {
  const route=plan(s),jobs=load(s),suggestion=route?null:suggested(s,frame)[0];
  const mode=route?.mode??(suggestion?current(suggestion).mode:Math.max(0,frame.mode));
  const slots=capacity(s,mode),n=slotCount(jobs),fleet=modes[mode].fleet;
  const busy=!free(s,mode);
  const sec=busy?Math.ceil(Math.min(...s.flights.filter(f=>f.mode===mode).map(f=>f.end-s.time))):0;
  const eta=route?.legs.filter(l=>l.id!==undefined);
  const extra=eta?.reduce((total,leg)=>total+(leg.late?0:leg.extra),0);
  const late=eta?.some(l=>l.late);
  let caption=!s.started?'Tap parcels to load your van':s.streak>1?s.streak+' on time in a row!':'Pick stops in delivery order';
  if(s.started && !ready(s).length) caption=s.served===s.jobs.length?'All delivered!':s.jobs.some(j=>j.status==='waiting')?'Visit the depot to help sort':'Last parcels on the way';
  if(ready(s).some(j=>j.issue))caption='Tap ! to trace a parcel';
  if(!s.started && s.day>1) caption='Tap a parcel to see its route';
  if(s.rush && !route) caption="Rush · 60% more on time";
  if(route) caption=late?'Late stop · try a different order':eta.map(l=>current(s.jobs[l.id]).town+' '+Math.ceil(l.end-s.time)+'s').join(' → ')+(extra?' · +'+extra:'');
  const count=ready(s).length;
  content($('prompt'),`<button data-do="manifest" data-focus="manifest" aria-label="All parcels and tracking">${icon('package')}<strong>Parcels${count>4?' ('+count+')':''}</strong>${icon('down')}</button><i class="divider"></i><span>${caption}</span>${count>4?btn('more',0,'Scroll parcels','More ›','homebtn'):''}`);
  const boost=s.charge===3;
  const stock=Array.from({length:slots},(_,i)=>'<i class="slot '+(i<n?'filled':'')+'">'+icon(i<n?'package':'plus')+'</i>').join('');
  const cells=Array.from({length:3},(_,i)=>'<i class="'+(i<s.charge?'up':'')+'"></i>').join('');
  content($('actions'),`
    <div id="load">
      <button class="vehicle" data-do="manifest" data-focus="vehicles" aria-label="Fleet and tracking">${icon(mode<2?'truck':'jet')}<span><strong>${n} / ${slots}</strong><small>${free(s,mode)} ${fleet.toLowerCase()}${free(s,mode)===1?'':'s'} free</small></span></button>
      <span class="slots">${stock}</span>
    </div>
    <button class="power ${boost?'active':''} ${s.boost?'armed':''}" data-do="boost" data-focus="boost" aria-pressed="${s.boost}" aria-label="Turbo, ${s.charge} of 3 charges">${icon('bolt')}<span>${s.boost?'Turbo on':boost?'Use turbo':'Turbo'}</span><span class="cells">${cells}</span></button>
    <button class="gold" id="send" data-do="send" data-focus="send" ${busy && route?'disabled':''}>${busy&&route?'Back in '+sec+'s':!count?(s.jobs.some(j=>j.status==='waiting')?'Help sort':'Track fleet'):!route?(suggestion?'Quick load':'Trace parcel'):'Send '+fleet.toLowerCase()}${icon(busy&&route?'clock':'arrow')}</button>`);
}

function traffic() {
  const active=s.flights.map(f=>{
    const route=f.legs.find(l=>l.id!==undefined&&!l.done);
    const text=route?current(s.jobs[route.id]).town:'Return';
    return btn('flight',f.run,'Track '+modes[f.mode].fleet+' to '+text,icon(f.mode<2?'truck':'jet')+'<span>'+text+'</span>'+Math.ceil((route?.end??f.end)-s.time)+'s','raised moving');
  }).join('');
  content($('traffic'),active);
}

function floor() {
  const visible=frame.mode<0;
  $('floor').hidden=!visible;
  if(!visible)return;
  const busy=workers(s);
  const waiting=s.jobs.filter(j=>j.status==='waiting');
  const team=['Urgent','Transfers','Express','Value'];
  content($('floor'),`<div class="belt night raised"><strong>Sorting · ${waiting.length} left</strong>
    <div>${team.map((t,i)=>btn('priority',i,'Prioritize '+t,t,s.priority===i?'focus':'')).join('')}</div>
    <small>${busy.length?'Tap a box to help the team':'Send parcels to clear the belt'}</small></div>
    <div id="sorting">${busy.map(j=>btn('assist',j.id,'Help sort parcel '+(j.id+1),cargo(j.brand)+current(j).town+'<span class="track"><i id="sort'+j.id+'"></i></span>','raised')).join('')}</div>
    ${btn('backMap',0,'Back to routes',icon('map')+' Routes','gold')}`);
  for(const j of busy)$('sort'+j.id).style.width=j.sorted*100+'%';
}

function render() {
  hud();stops();cards();tickLabels();actions();traffic();floor();
  document.body.classList.toggle('still',prefs.still);
}
function look(f) {
  if(frameKey(f)!==frameKey(frame)) {
    $('toast').textContent='';
    frame={hub:f.hub,mode:f.mode};
    scene.draw(s,frame);
  }
}
function resize() {scene.resize(s,frame);stops();}
window.addEventListener('resize',resize);
new ResizeObserver(resize).observe($('field'));
function openPage(page,id=0) {
  clearTimeout(toastTimer); $('toast').textContent='';
  const same=modal===page;
  const offset=same?dialog.scrollTop:0;
  const selected=same?document.activeElement?.name:null;
  const focus=same?document.activeElement?.dataset.do:'';
  modal=page;param=id;
  dialog.innerHTML=renderPage({s,frame,prefs,stored,draft},page,id);
  if(!dialog.open)dialog.showModal();
  const focusTarget=focus && [...dialog.querySelectorAll('button')].find(b=>b.dataset.do===focus && +b.dataset.id===id);
  (focusTarget||(selected&&dialog.querySelector('select[name='+selected+']'))||$('heading')).focus({preventScroll:true});
  dialog.scrollTop=offset;
}
function close() {
  if(s.result && modal!=='result') {openPage('result');return;}
  modal='';dialog.close();
}
dialog.addEventListener('cancel',e=>{ e.preventDefault();if(modal!=='result')close(); });
dialog.addEventListener('click',e=>{
  if(e.target===dialog && modal!=='result') {
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)close();
  }
});
function select(id) {
  const job=s.jobs[id];
  if(job.issue) { openPage('details',id);return; }
  const problem=toggle(s,id);
  if(problem==='Different route') {
    openPage('switch',id);
    return;
  }
  if(problem) {say('Vehicle full. Send it or tap a parcel to unload.');return;}
  play('stamp');
  look(current(job));
}
function dispatch() {
  if(!s.selected.length) {
    if(!ready(s).length) {if(s.jobs.some(j=>j.status==='waiting'))look({hub:s.home,mode:-1});else openPage('manifest');return;}
    const picks=suggested(s,frame);
    if(!picks.length) {select(ready(s)[0].id);return;}
    for(const j of picks)toggle(s,j.id);
    look(current(picks[0]));play('stamp');
    $('orders').querySelector('.selected')?.scrollIntoView({block:'nearest',inline:'nearest'});
    $('events').textContent='Loaded '+picks.map(j=>current(j).town).join(', ')+'. Ready to send.';
    return;
  }
  const f=send(s);
  if(!f)return;
  look(f);play('horn');
  $('orders').scrollLeft=0;
  const n=f.legs.filter(l=>l.id!==undefined).length;
  $('events').textContent=modes[f.mode].fleet+' dispatched with '+n+' parcels.';
  if(f.full) say(f.boost?'Turbo! Half travel time':'Full load! +10 per on-time stop');
}

function act(action,id) {
  switch(action) {
    case 'pick': select(id);break;
    case 'replace': s.selected=[];close();select(id);break;
    case 'clear': s.selected=[];close();break;
    case 'send': dispatch();break;
    case 'more': {
      const row=$('orders');
      row.scrollLeft=row.scrollLeft+row.clientWidth>=row.scrollWidth-3?0:row.scrollLeft+row.clientWidth;
      break;
    }
    case 'speed':
      prefs.speed=prefs.speed===1?2:prefs.speed===2?.5:1;
      say(prefs.speed===1?'Normal speed':prefs.speed===2?'Double speed':'Relaxed · half speed');break;
    case 'boost':
      if(s.charge<3)say('Three on-time stops charge a double-speed run.');
      else {s.boost=!s.boost; play('stamp');}break;
    case 'floor': look({hub:s.home,mode:-1});break;
    case 'backMap': look(s.selected.length?current(load(s)[0]):base());break;
    case 'town': {
      if(id===6) {look({hub:frame.hub,mode:-1});break;}
      const here=ready(s).filter(j=>frameKey(current(j))===frameKey(frame) && current(j).point===id);
      const j=here.find(j=>s.selected.includes(j.id))??here[0];
      if(j) select(j.id); else openPage('town',id);
      break;
    }
    case 'priority':s.priority=id;play('stamp');break;
    case 'assist':assist(s,s.jobs[id]);play('stamp');break;
    case 'close':close();break;
    case 'view':close();look({hub:s.home,mode:id});break;
    case 'follow':close();look(current(s.jobs[id]));break;
    case 'accelerate':
      if(accelerate(s,id)) {play('horn');look(s.flights.find(f=>f.run===id));close();say('Turbo! Remaining travel time halved.');}
      break;
    case 'watch':close();look(s.flights.find(f=>f.run===id)??base());break;
    case 'load': close();select(id);break;
    case 'trace':{
      const j=s.jobs[param],f=current(j);
      if(trace(s,param,points(s,f.hub,f.mode)[id])) {
        close(); look(f); play('ding');
        say(j.mistake?'Label fixed · ready to load':'Parcel found! +35');
      }else openPage('details',param);
      break;
    }
    case 'buy':{
      if(buy(s,id)) play('ding');
      openPage('garage',id);break;
    }
    case 'sound':prefs.sound=!prefs.sound;play('stamp');openPage('pause');break;
    case 'motion':prefs.still=!prefs.still;openPage('pause');break;
    case 'new':{
      s=newGame(); frame=base();draft={home:0,world:0,partner:0,rush:0};close();resize();break;
    }
    case 'home':draft.home=id;openPage('result');break;
    case 'next':
      if(nextShift(s,draft.home,draft.world,draft.partner,draft.rush)) {
        close();frame=base();resize();play('stamp');
        if(s.day===3)openPage('details',0);
        else if(s.day<=4 || s.weather) openPage('brief');
      }
      break;
    default:openPage(action,id);
  }
  render();save();
}

document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-do]');
  if(!b || b.disabled || (s.result&&!dialog.open))return;
  const {do:action,id='0'}=b.dataset;
  act(action,action==='buy'?id:Number(id));
});
dialog.addEventListener('change',e=>{
  if(['home','partner','world','rush'].includes(e.target.name)) {
    draft[e.target.name]=Number(e.target.value);
    openPage('result');
  }
});
window.addEventListener('keydown',e=>{
  if(dialog.open || e.altKey || e.ctrlKey || e.metaKey || e.repeat || s.result)return;
  if(/^[1-9]$/.test(e.key)) {
    const j=ready(s)[+e.key-1]; if(j) act('pick',j.id);
  } else if(e.key==='Escape'||e.key.toLowerCase()==='p') act('pause',0);
  else if(e.key.toLowerCase()==='t')act('boost',0);
  else if(e.key===' ' && !e.target.closest('button')){e.preventDefault();act('send',0);}
});
$('front').parentElement.addEventListener('click',e=>{
  if(e.target!==document.querySelector('main')||dialog.open||s.result)return;
  const f=s.flights.find(f=>{
    if(frameKey(f)!==frameKey(frame))return false;
    const {x,y}=scene.position(f,s.time);
    return Math.hypot(x-e.clientX,y-6-e.clientY)<25;
  });
  if(f)openPage('flight',f.run);
});
function drop(e) {
  const place=e.frame.town;
  play('ding');
  $('events').textContent=place+(e.last?' delivered':' transferred')+(e.ok?' on time':' late')+', '+e.amount+' coins.';
  if(e.contract)say('Carrier contract complete! +150');
  else if(!e.last)say('Transfer at '+place+' · sorting for '+finalStop(s.jobs[e.id]));
  else if(e.ok && s.charge===3 && s.streak===3)say('Turbo ready! Tap the lightning bolt.');
  if(frameKey(e.frame)!==frameKey(frame))return;
  const [x,y]=scene.g.pts[e.frame.point];
  const pop=document.createElement('span');
  pop.className='pop'+(e.ok?'':' miss');
  pop.style.left=x+'px';pop.style.top=y+'px';
  pop.innerHTML=icon('coin')+'+'+e.amount;
  $('notes').append(pop);
  setTimeout(()=>pop.remove(),1750);
}

let last=0,lastPaint=0,lastUI=0,lastSave=0;
function animate(now) {
  const delta=Math.min(.25,(now-last)/1000);
  last=now;
  const live=s.started&&!dialog.open&&!s.result&&!document.hidden;
  if(live) {
    const n=s.flights.length;
    const events=advance(s,delta*prefs.speed);
    for(const ev of events) if(ev.type==='drop')drop(ev);
    if(events.length || n!==s.flights.length) {
      render();save();
      if(s.result) {
        draft={home:s.home,world:s.world,partner:s.partner,rush:Number(s.rush)};
        clearTimeout(summaryTimer);summaryTimer=setTimeout(()=>openPage('result'),prefs.still?0:850);
      }
    }
    if(now-lastUI>=160) {
      tickLabels();traffic();floor();actions();stops();lastUI=now;
    }
    if(now-lastSave>=1000){save();lastSave=now;}
  }
  if(now-lastPaint>= (prefs.still?100:30) && (!dialog.open||lastPaint===0)) {
    scene.animate(s,now/1000,prefs.still);lastPaint=now;
  }
  requestAnimationFrame(animate);
}
document.addEventListener('visibilitychange',()=>{
  last=performance.now();
  if(document.hidden) {
    if(s.started&&!s.result&&!dialog.open)openPage('pause');
    save();
  }
});
window.addEventListener('pagehide',save);
resize();render();
if(s.result)openPage('result');
else if(s.started)openPage('pause');
if(!stored)say('Storage unavailable · progress lasts this visit.');
requestAnimationFrame(animate);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});

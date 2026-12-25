import { carriers, counties, modes, points } from './runtime/atlas.js';
import { activate, arrange, itinerary, moveFirst, undoSort, belt, focused, restore, sortParcel, staged, through, accelerate, advance, assist, buy, current, dueIn, frameKey, free, load, newGame, nextShift, plan, quote, ready, send, loadOn, outbound, ticket, trace, workers } from './runtime/game.js';
import { card, carrierTip, desk, overview, preview, routeSlip, waypoint } from './runtime/dispatch.js';
import { icon, logo } from './runtime/icons.js';
import { lesson, coachHTML, teamHTML, scannerHTML, intakeHTML, bayHTML, vehicle } from './runtime/depot.js';
import { MapView } from './runtime/map.js';
import { renderPage } from './runtime/pages.js';

const $=id=>document.getElementById(id);
const storageKey='postal.routebook.1';
const prefersStill=matchMedia('(prefers-reduced-motion: reduce)');
let prefs={sound:true,still:prefersStill.matches,speed:1};
let s,stored=true,career=null,introduce=false;
try {
  const snapshot=JSON.parse(localStorage.getItem(storageKey));
  if(snapshot?.s) {
    introduce=[1,2].includes(snapshot.s.version);
    s=restore(snapshot.s);
    Object.assign(prefs,snapshot.prefs);
  }
} catch {stored=false;}
s??=newGame();
function save() {
  try {localStorage.setItem(storageKey,JSON.stringify({s:career?.s??s,prefs}));}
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
let frame={hub:s.home,mode:-1},modal='',param=0,toastTimer,summaryTimer;
let draft={home:s.home,world:s.world,partner:s.partner,rush:Number(s.rush)};
const base=()=>({hub:s.home,mode:0});
if(s.onMap && s.lastMap && modes[s.lastMap.mode] && counties[s.lastMap.hub])frame=s.lastMap;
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

$('wordmark').innerHTML=logo();
function hud() {
  const layer=frame.mode===-1?'Depot':modes[frame.mode].title;
  content($('time'),`
      <button id="shift" class="lozenge night" data-do="brief" data-focus="day" aria-label="Day ${s.day}, ${s.served} of ${s.jobs.length} delivered. Shift goals">
        ${s.rush?icon('bolt'):icon('sun')}<b>${career?'Practice':'Day '+s.day}</b><span class="track"><i style="width:${100*s.served/s.jobs.length}%"></i></span>
        ${icon('package')}<strong>${s.served}/${s.jobs.length}</strong>
      </button>
      <button id="layer" class="lozenge" data-do="layers" data-focus="layer" aria-label="Change map, now ${layer}">${icon(frame.mode===-1?'depot':frame.mode<2?'pin':'globe')}${layer}${icon('down')}</button>
  `);
  content($('funds'),`
      <button id="cash" class="lozenge night" data-do="garage" data-focus="cash" aria-label="${s.coins} coins. Upgrade fleet">${icon('coin')}<b>${s.coins.toLocaleString('en-US')}</b></button>
      ${btn('speed',0,'Change speed. Currently '+prefs.speed+' times',prefs.speed+'×','square')}
      ${btn('pause',0,'Pause and settings',icon('pause'),'square')}
  `);
  const count=belt(s).length;
  content($('tools'),[
    ['atlas','globe','Network'],[frame.mode<0?'backMap':'floor',frame.mode<0?'map':'depot',frame.mode<0?'Routes':'Depot'],['garage','garage','Garage'],
  ].map(([page,art,label])=>btn(page,0,label,icon(art)+'<span>'+label+'</span>'+(page==='floor'&&count?'<sup>'+count+'</sup>':''),'raised')).join(''));
}

function stops() {
  const {g}=scene;
  if (frame.mode<0) {content($('towns'),'');return;}
  const route=plan(s);
  const items=ready(s).filter(j=>frameKey(outbound(j))===frameKey(frame));
  const names=[...points(s,frame.hub,frame.mode),counties[frame.hub].hub];
  const html=names.map((name,i)=>{
    const [x,y]=g.pts[i];
    const jobs=items.filter(j=>outbound(j).point===i);
    const chosen=jobs.find(j=>s.selected.includes(j.id));
    const status=i===6?'hub':chosen?'picked':jobs.length?'available':'away';
    const leg=chosen&&route?.legs.find(l=>l.collect===chosen.id || l.id===chosen.id);
    const eta=leg?`<em class="${leg.late?'late':''}">${leg.late?'Late · ':''}${Math.ceil(leg.end-s.time)}s</em>`:'';
    const badge=chosen?s.selected.indexOf(chosen.id)+1:jobs.some(j=>j.issue)?'!':jobs.length>1?jobs.length:icon('package');
    const desc=i===6?'Depot':chosen?'Unload':jobs.length?'Load parcel':'Town details';
    return `<button class="stop ${status}" data-do="town" data-id="${i}" data-focus="stop${i}" aria-label="${name}, ${desc}" style="left:${x}px;top:${y+(i===6?17:10)*g.k+(g.h<200?18:Math.max(23,Math.min(33,g.w*.028)))}px">${eta}<span>${i===6?icon('star'):''}${name}${jobs.length?'<i>'+badge+'</i>':''}</span></button>`;
  }).join('');
  content($('towns'),html);
}

// Keep each ticket in place while unrelated scans or timers update.
function cards(run) {
  const jobs=ready(s),orders=$('orders');
  const map=frame.mode>=0;
  const waiting=map?[...belt(s),...s.jobs.filter(j=>j.status==='waiting')].slice(0,Math.max(0,4-jobs.length)):[];
  const items=jobs.map(j=>['job',j.id,card(s,j,btn)]);
  for(const j of waiting)items.push(['pending',j.id,preview(j,btn)]);
  if(!items.length)items.push(['summary',0,overview(s,btn)]);
  else if(items.length<=2 && !waiting.length) {
    const extra=run?routeSlip(run,btn):carrierTip(s,jobs);
    if(extra)items.push(['summary',0,extra]);
  }
  const existing=new Map([...orders.children].map(node=>[node.dataset.key,node]));
  for(const [index,[kind,id,html]] of items.entries()) {
    let node=existing.get(kind+id);
    existing.delete(kind+id);
    if(!node) {
      node=document.createElement('div');
      node.dataset.key=kind+id;
      node.className=kind==='summary'?'overview':'card';
      if(kind==='job')node.dataset.job=id;
    }
    if(node!==orders.children[index])orders.insertBefore(node,orders.children[index]??null);
    content(node,html);
  }
  for(const node of existing.values())node.remove();
}

function tickLabels() {
  for(const stamp of $('orders').querySelectorAll('[data-clock]')) {
    const j=s.jobs[+stamp.dataset.clock],sec=dueIn(s,j);
    const value=j.due===null?'Queued':sec<=0?'Late':sec+'s';
    if(stamp.textContent!==value) {
      stamp.textContent=value;
      stamp.classList.toggle('warn',j.due!==null && sec<=10);
    }
  }
  for(const node of $('orders').querySelectorAll('[data-job]')) {
    const j=s.jobs[+node.dataset.job],sec=dueIn(s,j),el=node.querySelector('.due');
    const value=sec<=0?'Late':sec+'s';
    if(el.textContent!==value) {
      el.textContent=value;
      node.querySelector('.pick').classList.toggle('urgent',sec<=10);
      node.querySelector('.timer i').style.transform='scaleX('+Math.min(1,Math.max(0,sec/j.window))+')';
      const verb=j.issue?'Trace':s.selected.includes(j.id)?'Unload':staged(s,j)?'Resume parked load':'Load';
      const desc=verb+'. '+carriers[j.brand].name+(current(j).pickup?' pickup in ':' to ')+current(j).town+', '+modes[outbound(j).mode].fleet+', '+j.size+' slots, '+value+', '+quote(s,j)+' coins';
      node.querySelector('.pick').setAttribute('aria-label',desc);
    }
  }
}

function actions(run,guide) {
  const ui=desk(s,frame,guide,run,btn);
  const changed=$('prompt')._last!==ui.header;
  content($('prompt'),ui.header);
  if(changed)updateMore();
  content($('actions'),ui.actions);
}
function updateMore() {
  const button=$('prompt').querySelector('[data-do="more"]');
  if(!button)return;
  const row=$('orders');
  const end=row.scrollLeft+row.clientWidth>=row.scrollWidth-3;
  button.textContent=end?'‹ First':'More ›';
  button.setAttribute('aria-label',end?'First parcels':'More parcels');
}
$('orders').addEventListener('scroll',updateMore,{passive:true});

function traffic() {
  const waypoints=new Map(s.flights.map(f=>[f.run,waypoint(s,f)]));
  const active=s.flights.map(f=>{
    const {town}=waypoints.get(f.run);
    return btn('flight',f.run,'Track '+modes[f.mode].fleet+' to '+town,vehicle(f.mode)+'<span>'+town+'</span><time data-run="'+f.run+'"></time>','raised moving');
  }).join('');
  content($('traffic'),active);
  for(const time of $('traffic').querySelectorAll('time')) {
    const value=waypoints.get(Number(time.dataset.run)).eta+'s';
    if(time.textContent!==value)time.textContent=value;
  }
  const tracker=$('orders').querySelector('[data-tracking]');
  if(tracker) {
    const trip=s.flights.find(f=>f.run===Number(tracker.dataset.tracking));
    if(!trip)return;
    const {eta,end}=waypoints.get(trip.run);
    const clock=tracker.querySelector('time');
    if(clock.textContent!==eta+'s')clock.textContent=eta+'s';
    const progress=Math.min(100,100*(s.time-trip.depart)/(end-trip.depart));
    tracker.style.setProperty('--progress',progress+'%');
  }
}

function floor() {
  if(frame.mode>=0)return;
  content($('team'),teamHTML(s,btn));
  content($('scanning'),scannerHTML(s,btn));
  if(!drag)content($('sorting'),intakeHTML(s));
  content($('bays'),bayHTML(s,btn));
  for(const clock of $('bays').querySelectorAll('[data-bay]')) {
    const sec=Math.ceil(Math.min(...s.flights.filter(f=>f.mode===+clock.dataset.bay).map(f=>f.end-s.time)));
    if(clock.textContent!==sec+'s')clock.textContent=sec+'s';
  }
  for(const j of workers(s)) {
    const meter=$('scan'+j.id);
    if(meter)meter.style.width=j.sorted*100+'%';
  }
  for(const j of belt(s)) {
    const el=$('intake'+j.id);
    if(!el)continue;
    const t=dueIn(s,j), caption=t>0?t+'s':'Late';
    if(el.textContent!==caption)el.textContent=caption;
    el.classList.toggle('urgent',t<=10);
  }
}

function coaching(step) {
  const coach=$('coach');
  const html=coachHTML(step,btn,!!career);
  coach.hidden=!step;
  content(coach,html);
  const target=step?.target?document.querySelector(step.target):null;
  if(spot!==target){
    spot?.classList.remove('hint');
    target?.classList.add('hint');
    spot=target;
  }
  document.body.classList.toggle('loading',!!target?.matches('.pick,#send'));
}
let spot=null, reveal=null, drag=null, ignoreClick=false;
function render() {
  document.body.classList.toggle('still',prefs.still);
  document.body.classList.toggle('inside',frame.mode<0);
  $('floor').hidden=frame.mode>=0;
  const run=itinerary(s),guide=lesson(s,frame);
  hud();cards(run);tickLabels();actions(run,guide);traffic();floor();coaching(guide);
  if(!scene.g || scene.frame!==frame || scene.hasCoach!==!$('coach').hidden) {
    scene.hasCoach=!$('coach').hidden;
    resize();
  } else stops();
  if(reveal) {
    const node=document.querySelector(reveal);
    if(node)node.scrollIntoView({block:'nearest',inline:'nearest'});
    if(stamp) {
      const parcel=node?.querySelector('.parcel');
      if(parcel)slideParcel(parcel,stamp);
      stamp=null;
    }
    reveal=null;
  }
}
function look(f) {
  if(frameKey(f)!==frameKey(frame)) {
    if(f.mode>=0) {
      activate(s,f);
      s.lastMap={hub:f.hub,mode:f.mode};
    }
    s.onMap=f.mode>=0;
    $('toast').textContent='';
    $('notes').replaceChildren();
    frame={hub:f.hub,mode:f.mode};
  }
}
function resize() {scene.resize(s,frame);stops();updateMore();}
window.addEventListener('resize',resize);
new ResizeObserver(resize).observe($('field'));
new ResizeObserver(()=>{if(frame.mode<0)resize();}).observe($('crew'));
function openPage(page,id=0) {
  clearTimeout(toastTimer); $('toast').textContent='';
  const same=modal===page;
  const offset=same?dialog.scrollTop:0;
  const selected=same?document.activeElement?.name:null;
  const focus=same?document.activeElement?.dataset.do:'';
  modal=page;param=id;
  dialog.innerHTML=renderPage({s,frame,prefs,stored,draft,practice:!!career},page,id);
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
  const problem=arrange(s,id);
  if(problem) {say('Full. Tap a parcel to unload.');return;}
  play('stamp');
  if(frame.mode>=0)look(outbound(job));
  reveal='[data-do="pick"][data-id="'+id+'"]';
}

function locate(id) {
  const j=s.jobs[id];
  if(!j)return;
  const f=outbound(j);
  if(j.status==='belt'||j.status==='waiting') {
    look({hub:f.hub,mode:-1});
    if(j.status==='belt') {
      s.focusId=id;
      reveal='[data-do="belt"][data-id="'+id+'"]';
    }
  } else {
    if(j.status==='ready' && frameKey(f)===frameKey(frame))activate(s,f);
    look(f);
    reveal='[data-do="pick"][data-id="'+id+'"]';
  }
}
// All three ways back from a map honour the tracked shipment. A transfer
// never changes the selected parcel while a player is working on the floor.
function toFloor() {
  const job=s.jobs[lesson(s,frame)?.id];
  if(job?.status==='belt')locate(job.id);
  else look({hub:s.home,mode:-1});
}

let stamp=null;
function slideParcel(parcel,{from,bay}) {
  const dest=parcel.getBoundingClientRect();
  if(!dest.width||!dest.height)return;
  const copy=parcel.cloneNode(true);
  copy.classList.add('flying');
  $('notes').append(copy);
  const at=(box,scale)=>'translate('+(box.left+box.width/2-24)+'px,'+(box.top+box.height/2-18)+'px) scale('+scale+')';
  const slide=copy.animate([
    {transform:at(from,.85)},{transform:at(bay,1.15),offset:.45},
    {transform:at(dest,.75),opacity:.2}
  ],{duration:315,easing:'ease-out'});
  slide.onfinish=()=>copy.remove();
}

function sort(id,lane) {
  const j=s.jobs[id];
  const result=sortParcel(s,id,lane);
  if(!result)return;
  play('stamp');
  $('toast').textContent='';
  if(!prefs.still) {
    const from=$('sorting').querySelector('[data-id="'+id+'"]').getBoundingClientRect();
    const bay=$('bays').querySelector('[data-id="'+lane+'"]').getBoundingClientRect();
    stamp={from,bay};
  }
  if(result.amount)wallet(result.amount);
  $('events').textContent=current(j).town+' sorted to '+modes[lane].title+'. '+result.amount+' coins.';
  reveal='[data-job="'+id+'"]';
  $('sorting').scrollLeft=0;
}

function dispatch() {
  if(!s.selected.length) {
    const problem=ready(s).find(j=>j.issue);
    if(problem)openPage('details',problem.id);
    else if(!ready(s).length) {
      if(belt(s).length)toFloor();
      else if(s.jobs.some(j=>j.status==='waiting')) {
        look({hub:s.home,mode:-1});
        const scanner=workers(s)[0];
        if(scanner)assist(s,scanner);
      } else openPage('fleet');
    }
    return;
  }
  const watch=s.selected.includes(s.coaching?through(s)?.id:s.pinned);
  const f=send(s);
  if(!f)return;
  if(frame.mode>=0||watch)look(f);
  play('horn');
  $('orders').scrollLeft=0;
  const n=f.legs.filter(l=>l.id!==undefined).length;
  $('events').textContent=modes[f.mode].fleet+' dispatched with '+n+' parcels.';
  if(f.full && !watch && !f.legs.some(l=>s.jobs[l.id]?.recovery||s.jobs[l.id]?.assignment))say(f.boost?'Turbo! Half travel time':'Full load! +10 per on-time stop');
}

function act(action,id) {
  switch(action) {
    case 'pick': select(id);break;
    case 'belt': s.focusId=id;play('stamp');break;
    case 'sort': {
      const job=focused(s);
      if(job)sort(job.id,id);
      else {
        const parcel=ready(s).find(j=>outbound(j).mode===id);
        const f=parcel?outbound(parcel):{hub:s.home,mode:id};
        activate(s,f);look(f);
      }
      break;
    }
    case 'pin':s.coaching=false;s.pinned=id;close();locate(id);break;
    case 'unpin':s.coaching=false;s.pinned=null;break;
    case 'locate':locate(id);break;
    case 'guide':s.coaching=true;s.pinned=null;close();locate(lesson(s,frame).id);break;
    case 'practice':
      if(!career)career={s,frame,draft};
      s=newGame();
      draft={home:0,world:0,partner:0,rush:0};
      frame={hub:0,mode:-1};close();break;
    case 'return':
      if(career) {
        ({s,frame,draft}=career);career=null;
        if(s.result)openPage('result');else close();
      }
      break;
    case 'send': if(modal==='run')close();dispatch();break;
    case 'undo':
      if(s.lastSort===id && undoSort(s)) {
        locate(id);
        play('stamp');
        $('events').textContent=current(s.jobs[id]).town+' back on the belt.';
      }
      break;
    case 'first':
      if(moveFirst(s,id)) {play('stamp');openPage('run',id);}
      break;
    case 'more': {
      const row=$('orders');
      row.scrollLeft=row.scrollLeft+row.clientWidth>=row.scrollWidth-3?0:row.scrollLeft+row.clientWidth;
      break;
    }
    case 'speed':
      prefs.speed=prefs.speed===1?2:prefs.speed===2?.5:1;
      say(prefs.speed===1?'Normal speed':prefs.speed===2?'Double speed':'Relaxed · half speed');break;
    case 'boost':
      if(s.charge<3)say('3 on-time stops charge Turbo.');
      else {s.boost=!s.boost; play('stamp');}break;
    case 'floor': toFloor();break;
    case 'backMap': look(s.selected.length?outbound(load(s)[0]):s.lastMap??base());break;
    case 'town': {
      if(id===6) {toFloor();break;}
      const here=ready(s).filter(j=>frameKey(outbound(j))===frameKey(frame) && outbound(j).point===id);
      const j=here.find(j=>s.selected.includes(j.id))??here[0];
      if(j) select(j.id); else openPage('town',id);
      break;
    }
    case 'priority':s.priority=id;s.teamSet=true;play('stamp');close();break;
    case 'assist':assist(s,s.jobs[id]);play('stamp');break;
    case 'close':close();break;
    case 'view':close();if(id===-1)toFloor();else look({hub:s.home,mode:id});break;
    case 'follow':close();locate(id);break;
    case 'accelerate':
      if(accelerate(s,id)) {play('horn');look(s.flights.find(f=>f.run===id));close();say('Turbo · Half the time left');}
      break;
    case 'watch':close();look(s.flights.find(f=>f.run===id)??base());break;
    case 'loadOn':{
      const j=s.jobs[param], problem=loadOn(s,param,id);
      close();
      if(problem)say('Full. Unload a parcel first.');
      else {
        if(frame.mode>=0)look(outbound(j));
        reveal='[data-job="'+j.id+'"]';
        play('stamp');
      }
      break;
    }
    case 'load': close();select(id);break;
    case 'trace':{
      const j=s.jobs[param];
      if(trace(s,param,id)) {
        play('ding');
        reveal='[data-job="'+j.id+'"]';
        if(j.recovery)openPage('pickup',j.id);
        else {
          close();
          if(frame.mode>=0)look(outbound(j));
          say(j.mistake?'Case solved · ready to load':'Case solved! +35');
        }
      } else openPage('details',param);
      break;
    }
    case 'buy':{
      if(buy(s,id)) play('ding');
      openPage('garage',id);break;
    }
    case 'sound':prefs.sound=!prefs.sound;play('stamp');openPage('pause');break;
    case 'motion':prefs.still=!prefs.still;openPage('pause');break;
    case 'new':{
      s=newGame(); frame={hub:s.home,mode:-1};draft={home:0,world:0,partner:0,rush:0};close();resize();break;
    }
    case 'home':draft.home=id;openPage('result');break;
    case 'next':
      if(nextShift(s,draft.home,draft.world,draft.partner,draft.rush)) {
        close();frame={hub:s.home,mode:-1};play('stamp');
        say('Day '+s.day+' · '+counties[s.home].hub+' · '+(s.rush?'Rush':'Standard'));
      }
      break;
    default:openPage(action,id);
  }
  render();save();
}

document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-do]');
  if(ignoreClick && b?.dataset.do==='belt'){ignoreClick=false;return;}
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
  if(e.key.toLowerCase()==='d')act(frame.mode<0?'backMap':'floor',0);
  else if(frame.mode<0 && /^[zxcv]$/i.test(e.key))act('sort','zxcv'.indexOf(e.key.toLowerCase()));
  else if(/^[1-9]$/.test(e.key)) {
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
  const place=e.frame.pickup?counties[e.frame.hub].hub:e.frame.town;
  play('ding');
  $('events').textContent=place+(e.last?' delivered':' transferred')+(e.ok?' on time':' late')+', '+e.amount+' coins.';
  if(e.contract)say('Carrier contract complete! +150');
  else if(!e.last && lesson(s,frame)?.id!==e.id)say('Transfer · '+current(s.jobs[e.id]).town);
  else if(e.ok && s.charge===3 && s.streak===3)say('Turbo ready! Tap the bolt.');
  if(frameKey(e.frame)!==frameKey(frame)) {wallet(e.amount);return;}
  const [x,y]=scene.g.pts[e.frame.pickup?6:e.frame.point];
  reward(x,y,'+'+e.amount,e.ok);
}
function wallet(amount) {
  const cash=$('cash').getBoundingClientRect();
  $('notes').querySelector('.earned')?.remove();
  const pop=document.createElement('span');
  pop.className='earned';
  pop.textContent='+'+amount;
  pop.style.left=(cash.left+cash.width/2)+'px';
  pop.style.top=(cash.top+cash.height/2)+'px';
  $('notes').append(pop);
  setTimeout(()=>pop.remove(),600);
}
function reward(x,y,label,ok) {
  const pop=document.createElement('span');
  pop.className='pop'+(ok?'':' miss');
  pop.style.left=x+'px';pop.style.top=y+'px';
  pop.innerHTML=icon('coin')+label;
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
    for(const ev of events) {
      if(ev.type==='drop')drop(ev);
      if(ev.type==='misroute') {
        say(ticket(s,s.jobs[ev.id])+' in '+ev.frame.town+' · Trace !');
      }
      if(ev.type==='recovered')say('Recovered · Sort '+current(s.jobs[ev.id]).town+' again');
    }
    if(events.length || n!==s.flights.length) {
      render();save();
      if(s.result) {
        draft={home:s.home,world:s.world,partner:s.partner,rush:Number(s.rush)};
        clearTimeout(summaryTimer);summaryTimer=setTimeout(()=>openPage('result'),prefs.still?0:850);
      }
    }
    if(now-lastUI>=160) {
      const run=itinerary(s),guide=lesson(s,frame);
      // The order of parcels only changes on player actions or arrivals.
      // Refresh just the live slip or tracker between those events.
      const summary=$('orders').querySelector('.overview');
      if(summary && run)content(summary,routeSlip(run,btn));
      else if(summary?.querySelector('[data-tracking]'))content(summary,overview(s,btn));
      tickLabels();traffic();floor();actions(run,guide);stops();coaching(guide);lastUI=now;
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
// Returning players see the new controls once on a practice belt.
// The career is frozen underneath, and Skip immediately restores it.
if(introduce && (s.day>1 || s.started || s.result || s.sortedCount || s.selected.length || !through(s))) {
  act('practice',0);
} else {
  if(introduce) {s.coaching=true;s.pinned=null;save();}
  render();
  if(s.result)openPage('result');
  else if(s.started)openPage('pause');
}
if(!stored)say('Progress lasts this visit.');
requestAnimationFrame(animate);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});

// Scrolling the belt horizontally remains native. A deliberate vertical
// movement picks up a ticket. Tap + bay and keyboard work without dragging.
const conveyor=$('sorting');
conveyor.addEventListener('pointerdown',e=>{
  const button=e.target.closest('[data-do="belt"]');
  if(!button || !e.isPrimary || e.button!==0 || drag)return;
  ignoreClick=false;
  drag={id:Number(button.dataset.id),button,x:e.clientX,y:e.clientY,pointer:e.pointerId};
});
window.addEventListener('pointermove',e=>{
  if(!drag||drag.pointer!==e.pointerId)return;
  if(!drag.ghost) {
    const y=Math.abs(e.clientY-drag.y),x=Math.abs(e.clientX-drag.x);
    if(x>9 && x>y){drag=null;return;}
    if(y<8)return;
    const ghost=drag.button.cloneNode(true);
    ghost.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
    ghost.removeAttribute('data-do');ghost.removeAttribute('data-focus');
    ghost.classList.add('carrying');
    ghost.setAttribute('aria-hidden','true');ghost.tabIndex=-1;
    document.body.append(ghost);drag.ghost=ghost;
    drag.button.setPointerCapture(e.pointerId);
  }
  drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px';
  const over=document.elementFromPoint(e.clientX,e.clientY)?.closest('.bay');
  if(over!==drag.over){drag.over?.classList.remove('aim');over?.classList.add('aim');drag.over=over;}
});
function finishDrag(e) {
  if(!drag || (e.pointerId!=null&&drag.pointer!==e.pointerId))return;
  const {id,over,ghost}=drag;
  drag=null;
  if(ghost) {
    ghost.remove();over?.classList.remove('aim');
    ignoreClick=true;
    if(e.type==='pointerup' && over && !dialog.open && !s.result && frame.mode<0)
      sort(id,Number(over.dataset.id));
    render();save();
  }
}
window.addEventListener('pointercancel',finishDrag);
window.addEventListener('pointerup',finishDrag);
window.addEventListener('blur',finishDrag);

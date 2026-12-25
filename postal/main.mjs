import { carriers, counties, modes, points } from './runtime/atlas.js';
import { activate, arrange, belt, focused, restore, sortParcel, staged, through, routeName, accelerate, advance, assist, buy, capacity, current, dueIn, finalStop, frameKey, free, load, newGame, nextShift, plan, quote, ready, send, slotCount, loadOn, outbound, ticket, trace, workers } from './runtime/game.js';
import { cargo, icon, logo, logoTag } from './runtime/icons.js';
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
if(s.selected.length) frame=outbound(load(s)[0]);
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
        ${s.rush?icon('bolt'):icon('sun')}<b>${career?'Practice':'Day '+s.day}</b><span class="track"><i style="width:${100*s.served/s.jobs.length}%"></i></span>
        ${icon('package')}<strong>${s.served}/${s.jobs.length}</strong>
      </button>
      <button id="layer" class="lozenge" data-do="layers" data-focus="layer" aria-label="Change map, now ${layer}">${icon(frame.mode===-1?'depot':frame.mode<2?'pin':'globe')}${layer}${icon('down')}</button>
    </div>
    <div id="funds">
      <button id="cash" class="lozenge night" data-do="garage" data-focus="cash" aria-label="${s.coins} coins. Upgrade fleet">${icon('coin')}<b>${s.coins.toLocaleString('en-US')}</b></button>
      ${btn('speed',0,'Change speed. Currently '+prefs.speed+' times',prefs.speed+'×','square')}
      ${btn('pause',0,'Pause and settings',icon('pause'),'square')}
    </div>`);
  const count=belt(s).length;
  content($('tools'),[
    ['atlas','map','Network'],[frame.mode<0?'backMap':'floor',frame.mode<0?'pin':'depot',frame.mode<0?'Routes':'Depot'],['garage','garage','Garage'],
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

function card(j) {
  const f=current(j),sel=s.selected.indexOf(j.id),wide=f.town.length;
  const service=outbound(j).mode;
  const origin=j.recovery?'Collect':f.pickup?'Pick up':f.hub===s.home?'':counties[f.hub].hub;
  const desc=carriers[j.brand].name+' to '+f.town+(j.issue?', trace required':', '+j.size+' slots');
  const parked=staged(s,j)&&sel<0;
  return `<div class="card" data-job="${j.id}">
    <button class="pick ${origin?'transfer':''} ${sel>=0?'selected':parked?'parked':''} ${j.issue?'problem':''} ${j.recovery?'recall':''}" data-do="pick" data-id="${j.id}" data-focus="pick${j.id}" aria-pressed="${sel>=0}" aria-label="${desc}">
    ${logoTag(j.brand)}${cargo(j.brand)}
    ${sel>=0?'<b class="mark">'+(sel+1)+'</b>':parked?'<b class="mark">P</b>':j.issue?'<b class="mark issue">!</b>':'<b class="mark">'+vehicle(service)+'</b>'}
    ${j.size>1?'<b class="mark size">×2</b>':''}
    ${origin?'<span class="origin">'+origin+(f.pickup?'':' →')+'</span>':''}
    <strong class="name ${wide>=12?'wide':wide>=9?'long':''}">${f.town}</strong>
    <span class="stats"><span>${icon('clock')}<b class="due"></b></span><span>${icon('coin')}${quote(s,j)}</span></span>
    <span class="timer"><i></i></span>
    </button>
    ${btn('details',j.id,'Track '+desc,icon('info'),'info')}
  </div>`;
}

function cards() {
  const jobs=ready(s),orders=$('orders');
  // Empty slots become a live view of the belt while dispatching on a map.
  const waiting=[...belt(s),...s.jobs.filter(j=>j.status==='waiting')];
  const key=jobs.map(j=>[j.id,j.stage,j.issue,outbound(j).mode,!!j.recovery,quote(s,j),staged(s,j)]).join('|')+':'+s.selected+':'+s.served+':'+frameKey(frame)+':'+waiting.map(j=>[j.id,j.stage,j.status]);
  if(orders.dataset.key===key)return;
  orders.dataset.key=key;
  const ghosts=Array.from({length:Math.max(0,4-jobs.length)},(_,i)=>{
    const pending=waiting[i];
    let empty='<span class="ghost">'+icon('package')+'<span>Slot '+(i+jobs.length+1)+'</span></span>';
    if(!pending)empty='<span class="ghost">'+icon('check')+'Cleared</span>';
    else if(frame.mode>=0) {
      const f=current(pending);
      const label=pending.status==='belt'?'Sort':'Scan';
      empty=btn('locate',pending.id,label+' '+routeName(f)+' at depot',
        '<span>'+label+' · '+modes[f.mode].fleet+'</span>'+cargo(pending.brand)+'<b>'+f.town+'</b><small data-clock="'+pending.id+'"></small>','ghost preview');
    }
    return `<div class="card">${empty}</div>`;
  }).join('');
  const scroll=orders.scrollLeft;
  content(orders,jobs.map(card).join('')+ghosts);
  orders.scrollLeft=scroll;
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
      const vehicleName=frame.mode>=0 && frame.hub===current(j).hub && !j.recovery && !staged(s,j)?
        'Load on '+modes[frame.mode].fleet: modes[outbound(j).mode].fleet;
      const desc=(staged(s,j)&&!s.selected.includes(j.id)?'Parked load. ':'')+carriers[j.brand].name+(current(j).pickup?' pickup in ':' to ')+current(j).town+', '+vehicleName+', '+j.size+' slots, '+value+', '+quote(s,j)+' coins'+(j.issue?', trace required':'');
      node.querySelector('.pick').setAttribute('aria-label',desc);
    }
  }
}

function actions() {
  const route=plan(s),jobs=load(s),stocked=ready(s);
  const problem=stocked.find(j=>j.issue);
  const idleMode=frame.mode>=0?frame.mode:stocked.length?outbound(stocked[0]).mode:0;
  const mode=route?.mode??idleMode;
  const slots=capacity(s,mode),n=slotCount(jobs),fleet=modes[mode].fleet;
  const busy=!free(s,mode);
  const sec=busy?Math.ceil(Math.min(...s.flights.filter(f=>f.mode===mode).map(f=>f.end-s.time))):0;
  const eta=route?.legs.filter(l=>l.id!==undefined);
  const extra=eta?.reduce((total,leg)=>total+(leg.late||s.jobs[leg.id].assignment?0:leg.extra),0);
  const late=eta?.some(l=>l.late);
  let caption=!s.started?'Tap a card to load it':s.streak>1?s.streak+' on time in a row!':'Pick stops in delivery order';
  if(s.started && !ready(s).length) caption=s.served===s.jobs.length?'All delivered!':s.jobs.some(j=>j.status==='waiting')?'Visit the depot to help sort':'Last parcels on the way';
  if(!s.started && s.day>1) caption='Tap a parcel to see its route';
  if(s.rush && !route) caption="Rush · 60% more on time";
  if(route) caption=late?'Late stop · try a different order':eta.map(l=>outbound(s.jobs[l.id]).town+' '+Math.ceil(l.end-s.time)+'s').join(' → ')+(extra?' · +'+extra:'');
  const count=stocked.length;
  const unsorted=belt(s).length, queued=s.jobs.some(j=>j.status==='waiting');
  const onFloor=frame.mode<0;
  if(!count && (unsorted||queued))caption=unsorted?(onFloor?'Sorted parcels land here':unsorted+' to sort at the depot'):'Team scanning…';
  if(!route && count && onFloor)caption=s.sortChain>1?s.sortChain+' in a row · '+s.sortPay+' earned':'Tap cards in stop order';
  if(!route && Object.keys(s.parked).length)caption='Tap P to resume a parked load';
  if(!route && !onFloor && stocked.some(j=>current(j).hub===frame.hub && !staged(s,j)))caption='Tap cards to load this '+fleet.toLowerCase();
  if(!route && problem)caption='Tap ! to investigate';
  if(!route && !problem && stocked.some(j=>j.recovery))caption='Load Collect to bring it back';
  const emptyLabel=unsorted?(onFloor?'Tap a bay':'Depot · '+unsorted):queued?'Help scan':'Track fleet';
  const command=route?(busy?'Back in '+sec+'s':'Send '+fleet.toLowerCase()):problem?'Trace parcel':count?'Tap a parcel':emptyLabel;
  const instruction=!route && !problem && (count || (unsorted && onFloor));
  content($('prompt'),`<button data-do="manifest" data-focus="manifest" aria-label="All parcels and tracking">${icon('package')}<strong>Parcels${count>4?' ('+count+')':''}</strong>${icon('down')}</button><i class="divider"></i><span>${caption}</span>${count>4?btn('more',0,'Scroll parcels','More ›','homebtn'):''}`);
  const boost=s.charge===3;
  const stock=Array.from({length:slots},(_,i)=>'<i class="slot '+(i<n?'filled':'')+'">'+icon(i<n?'package':'plus')+'</i>').join('');
  const cells=Array.from({length:3},(_,i)=>'<i class="'+(i<s.charge?'up':'')+'"></i>').join('');
  content($('actions'),`
    <div id="load">
      <button class="vehicle" data-do="manifest" data-focus="vehicles" aria-label="Fleet and tracking">${vehicle(mode)}<span><strong>${n} / ${slots}</strong><small>${free(s,mode)} ${fleet.toLowerCase()}${free(s,mode)===1?'':'s'} free</small></span></button>
      <span class="slots">${stock}</span>
    </div>
    <button class="power ${boost?'active':''} ${s.boost?'armed':''}" data-do="boost" data-focus="boost" aria-pressed="${s.boost}" aria-label="Turbo, ${s.charge} of 3 charges">${icon('bolt')}<span>${s.boost?'Turbo on':boost?'Use turbo':'Turbo'}</span><span class="cells">${cells}</span></button>
    ${instruction?`<span class="instruction" id="send">${command}</span>`:
      `<button class="gold" id="send" data-do="send" data-focus="send" ${busy && route?'disabled':''}>${command}${icon(busy&&route?'clock':'arrow')}</button>`}`);
}

function traffic() {
  const active=s.flights.map(f=>{
    const route=f.legs.find(l=>(l.id!==undefined&&!l.done)||(l.collect!==undefined&&l.end>s.time));
    const text=route?(route.to===6?counties[f.hub].hub:outbound(s.jobs[route.collect??route.id]).town):'Return';
    return btn('flight',f.run,'Track '+modes[f.mode].fleet+' to '+text,vehicle(f.mode)+'<span>'+text+'</span>'+Math.ceil((route?.end??f.end)-s.time)+'s','raised moving');
  }).join('');
  content($('traffic'),active);
}

function floor() {
  if(frame.mode>=0)return;
  content($('team'),teamHTML(s,btn));
  for(const button of $('team').querySelectorAll('button'))
    button.setAttribute('aria-pressed',String(+button.dataset.id===s.priority));
  content($('scanning'),scannerHTML(s,btn));
  if(!drag)content($('sorting'),intakeHTML(s));
  content($('bays'),bayHTML(s,btn));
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

function coaching() {
  const step=lesson(s,frame);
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
}
let spot=null, reveal=null, drag=null, ignoreClick=false;
function render() {
  document.body.classList.toggle('still',prefs.still);
  document.body.classList.toggle('inside',frame.mode<0);
  $('floor').hidden=frame.mode>=0;
  hud();cards();tickLabels();actions();traffic();floor();coaching();
  if(!scene.g || scene.frame!==frame || scene.hasCoach!==!$('coach').hidden) {
    scene.hasCoach=!$('coach').hidden;
    resize();
  } else stops();
  if(reveal) {
    const node=document.querySelector(reveal);
    if(node)node.scrollIntoView({block:'nearest',inline:'nearest'});
    reveal=null;
  }
}
function look(f) {
  if(frameKey(f)!==frameKey(frame)) {
    if(f.mode>=0)activate(s,f);
    $('toast').textContent='';
    $('notes').replaceChildren();
    frame={hub:f.hub,mode:f.mode};
  }
}
function resize() {scene.resize(s,frame);stops();}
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
  const problem=arrange(s,id,frame);
  if(problem) {say('Vehicle full. Send it or tap a parcel to unload.');return;}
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
function sort(id,lane) {
  const j=s.jobs[id];
  const result=sortParcel(s,id,lane);
  if(!result)return;
  play('stamp');
  $('toast').textContent='';
  const box=document.querySelector('[data-do="sort"][data-id="'+lane+'"]').getBoundingClientRect();
  if(result.amount)reward(box.x+box.width/2,box.y,'+'+result.amount,true);
  $('events').textContent=current(j).town+' sorted to '+modes[lane].title+'. '+result.amount+' coins.';
  reveal='[data-job="'+id+'"]';
  $('sorting').scrollLeft=0;
}

function dispatch() {
  if(!s.selected.length) {
    const problem=ready(s).find(j=>j.issue);
    if(problem)openPage('details',problem.id);
    else if(!ready(s).length) {
      if(belt(s).length)locate(focused(s).id);
      else if(s.jobs.some(j=>j.status==='waiting')) {
        look({hub:s.home,mode:-1});
        const scanner=workers(s)[0];
        if(scanner)assist(s,scanner);
      } else openPage('manifest');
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
      $('orders').dataset.key='';
      s=newGame();
      draft={home:0,world:0,partner:0,rush:0};
      frame={hub:0,mode:-1};close();break;
    case 'return':
      if(career) {
        ({s,frame,draft}=career);career=null;
        $('orders').dataset.key='';
        if(s.result)openPage('result');else close();
      }
      break;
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
    case 'backMap': look(s.selected.length?outbound(load(s)[0]):base());break;
    case 'town': {
      if(id===6) {look({hub:frame.hub,mode:-1});break;}
      const here=ready(s).filter(j=>frameKey(outbound(j))===frameKey(frame) && outbound(j).point===id);
      const j=here.find(j=>s.selected.includes(j.id))??here[0];
      if(j) select(j.id); else openPage('town',id);
      break;
    }
    case 'priority':s.priority=id;s.teamSet=true;play('stamp');break;
    case 'assist':assist(s,s.jobs[id]);play('stamp');break;
    case 'close':close();break;
    case 'view':close();look({hub:s.home,mode:id});break;
    case 'follow':close();locate(id);break;
    case 'accelerate':
      if(accelerate(s,id)) {play('horn');look(s.flights.find(f=>f.run===id));close();say('Turbo! Remaining travel time halved.');}
      break;
    case 'watch':close();look(s.flights.find(f=>f.run===id)??base());break;
    case 'loadOn':{
      const j=s.jobs[param], problem=loadOn(s,param,id);
      close();
      if(problem)say('Vehicle full. Unload a parcel first.');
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
  else if(!e.last && lesson(s,frame)?.id!==e.id)say('Transfer at '+place+' · scan for '+current(s.jobs[e.id]).town);
  else if(e.ok && s.charge===3 && s.streak===3)say('Turbo ready! Tap the lightning bolt.');
  if(frameKey(e.frame)!==frameKey(frame))return;
  const [x,y]=scene.g.pts[e.frame.pickup?6:e.frame.point];
  reward(x,y,'+'+e.amount,e.ok);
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
        reveal='[data-job="'+ev.id+'"]';
        say(ticket(s,s.jobs[ev.id])+' in '+ev.frame.town+' · Tap ! to trace');
      }
      if(ev.type==='recovered')say('Back at '+counties[ev.frame.hub].hub+' · Sort '+current(s.jobs[ev.id]).town+' again');
    }
    if(events.length || n!==s.flights.length) {
      render();save();
      if(s.result) {
        draft={home:s.home,world:s.world,partner:s.partner,rush:Number(s.rush)};
        clearTimeout(summaryTimer);summaryTimer=setTimeout(()=>openPage('result'),prefs.still?0:850);
      }
    }
    if(now-lastUI>=160) {
      tickLabels();traffic();floor();actions();stops();coaching();lastUI=now;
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
if(!stored)say('Storage unavailable · progress lasts this visit.');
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

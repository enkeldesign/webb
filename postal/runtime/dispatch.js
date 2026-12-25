import { carriers, counties, modes } from './atlas.js';
import { belt, capacity, current, free, load, outbound, quote, ready, routeName, slotCount, staged, through } from './game.js';
import { cargo, icon, logoTag } from './icons.js';
import { vehicle } from './depot.js';

export function card(s,j,btn) {
  const f=current(j),sel=s.selected.indexOf(j.id),wide=f.town.length;
  const service=outbound(j).mode;
  const origin=j.recovery?'Collect':f.pickup?'Pick up':f.hub===s.home?'':counties[f.hub].hub;
  const desc=carriers[j.brand].name+' to '+f.town+(j.issue?', trace required':', '+j.size+' slots');
  const parked=staged(s,j)&&sel<0;
  const flag=j.issue?'! Trace':parked?'Parked':(sel>=0?(sel+1)+' · ':'')+modes[service].fleet;
  return `<button class="pick type${service} ${origin?'transfer':''} ${sel>=0?'selected':parked?'parked':''} ${j.issue?'problem':''} ${j.recovery?'recall':''}" data-do="pick" data-id="${j.id}" data-focus="pick${j.id}" aria-pressed="${sel>=0}" aria-label="${desc}">
    <span class="booking">${flag}</span>
    ${logoTag(j.brand)}${cargo(j.brand)}
    ${j.size>1?'<b class="mark size">×2</b>':''}
    ${through(s)===j?'<span class="tracker">'+icon('star')+'</span>':''}
    ${origin?'<span class="origin">'+origin+(f.pickup?'':' →')+'</span>':''}
    <strong class="name ${wide>=12?'wide':wide>=9?'long':''}">${f.town}</strong>
    <span class="stats"><span>${icon('clock')}<b class="due"></b></span><span>${icon('coin')}${quote(s,j)}</span></span>
    <span class="timer"><i></i></span>
    </button>
    ${btn('details',j.id,'Track '+desc,icon('info'),'info')}`;
}

export function preview(j,btn) {
  const f=current(j);
  const label=j.status==='belt'?'Sort':'Scan';
  return btn('locate',j.id,label+' '+routeName(f)+' at depot',
    '<span>'+label+' · '+modes[f.mode].title+'</span>'+cargo(j.brand)+'<b>'+f.town+'</b><small data-clock="'+j.id+'"></small>','ghost preview');
}

export function carrierTip(s,jobs) {
  // A single, relevant bonus in the spare space. No new action to learn.
  const j=jobs.find(j=>!j.issue && !j.assignment && !j.recovery && !staged(s,j));
  if(!j)return '';
  const tip=j.brand===1?'Deliver to '+current(j).town+' first for +25.':carriers[j.brand].rule;
  return '<aside class="perk">'+logoTag(j.brand)+'<span>'+tip+'</span></aside>';
}

export function waypoint(s,f) {
  const leg=f.legs.find(l=>(l.id!==undefined&&!l.done)||(l.collect!==undefined&&l.end>s.time));
  const town=!leg||leg.to===6?counties[f.hub].hub:outbound(s.jobs[leg.collect??leg.id]).town;
  const end=leg?.end??f.end;
  return {town,end,eta:Math.ceil(end-s.time),returning:!leg||leg.to===6};
}

export function overview(s,btn) {
  if(s.flights.length) {
    // When the desk is clear, the next vehicle doubles as a live tracker.
    const trips=s.flights.map(f=>({f,...waypoint(s,f)}));
    const {f,town,returning}=trips.sort((a,b)=>a.end-b.end)[0];
    const label=returning?'Returning to ':'Next stop · ';
    return btn('flight',f.run,'Track '+modes[f.mode].fleet+' to '+town,
      `<span data-tracking="${f.run}"><b>${label}${town}<time></time></b>
        <span class="roadline"><span>${vehicle(f.mode)}</span>${icon('depot')}</span></span>`,'dispatch-watch');
  }
  if(s.started && !belt(s).length) {
    const waiting=s.jobs.some(j=>j.status==='waiting');
    return '<div class="in-flight">'+icon(waiting?'depot':'truck')+
      (waiting?'Next batch scanning…':s.served===s.jobs.length?'All delivered!':'Last parcels on the road')+'</div>';
  }
  return `<div class="flow">
    <span>${cargo(0)}Sort</span>${icon('arrow')}
    <span>${vehicle(0)}Load</span>${icon('arrow')}
    <span>${icon('map')}Send</span>
  </div>`;
}

export function routeSlip({trip,stops,extra},btn) {
  const rows=stops.map(({stop,eta,late},i)=>
    `<span class="${late?'misses':''}"><b>${i+1}</b>${stop.town}<small>${eta}s</small></span>`).join('');
  const total=extra?'<strong>+'+extra+' bonus</strong>':'';
  return btn('run',0,'Check '+modes[trip.mode].fleet+' route and change stop order',
    rows+'<span>'+total+'<u>Edit route</u></span>','slip');
}

export function desk(s,frame,guide,run,btn) {
  const stocked=ready(s), count=stocked.length;
  const problem=stocked.find(j=>j.issue);
  const unsorted=belt(s).length, queued=s.jobs.some(j=>j.status==='waiting');
  const onFloor=frame.mode<0;
  const mode=run?.trip.mode??0;
  const slots=capacity(s,mode),n=slotCount(load(s)),fleet=modes[mode].fleet;
  const busy=run && !free(s,mode);
  const sec=busy?Math.ceil(Math.min(...s.flights.filter(f=>f.mode===mode).map(f=>f.end-s.time))):0;
  const undo=onFloor && s.jobs[s.lastSort]?.status==='ready' && !staged(s,s.jobs[s.lastSort]);
  let caption='';
  if(run) {
    const {stops,extra}=run;
    const rerouted=stops.find(entry=>entry.job.assignment);
    const single=stops.length===1;
    const label=rerouted?'Via '+rerouted.stop.town:single?stops[0].stop.town+' '+stops[0].eta+'s':stops.length+' stops';
    const bonus=stops.some(stop=>stop.late)?' · Late':extra?' · +'+extra:'';
    caption=btn('run',0,'Edit route. '+label+bonus,'<span>'+label+bonus+'</span>'+icon('down'),'route-link');
  } else {
    let line=count+' ready';
    if(problem)line=stocked.filter(j=>j.issue).length+' to trace';
    else if(stocked.some(j=>j.recovery))line='Pickup ready';
    else if(stocked.some(j=>staged(s,j)))line='Tap Parked to resume';
    else if(count && !guide?.target)line='Tap to load';
    else if(!count)line=!s.started?'First send starts the clock':unsorted?unsorted+' to sort':queued?'Scanning…':'On the road';
    caption='<span>'+line+'</span>';
  }
  const header=`<button data-do="manifest" data-id="0" data-focus="manifest" aria-label="All parcels and tracking">${icon('package')}<strong>Parcels${count>4?' ('+count+')':''}</strong>${icon('down')}</button>
    <i class="divider"></i>${caption}
    ${undo?btn('undo',s.lastSort,'Undo last sort. '+current(s.jobs[s.lastSort]).town,'Undo sort','undo'):''}
    ${count>4?btn('more',0,'Scroll parcels','More ›','homebtn'):''}`;

  const emptyLabel=unsorted?'Depot · '+unsorted:queued?'Help scan':'Track fleet';
  const command=run?(busy?'Back in '+sec+'s':'Send '+fleet.toLowerCase()):problem?'Trace parcel':emptyLabel;
  const idle=!run && !problem && (count || (unsorted && onFloor));
  const boost=s.charge===3;
  const stock=Array.from({length:slots},(_,i)=>'<i class="slot '+(i<n?'filled':'')+'">'+icon(i<n?'package':'plus')+'</i>').join('');
  const cells=Array.from({length:3},(_,i)=>'<i class="'+(i<s.charge?'up':'')+'"></i>').join('');
  const vehicleLabel=run?n+' / '+slots:'Fleet';
  const available=free(s,mode);
  const small=run?available+' '+fleet.toLowerCase()+(available===1?'':'s')+' free':s.flights.length+' out';
  const actions=`
    <div id="load">
      <button class="vehicle" data-do="${run?'run':'fleet'}" data-focus="vehicles" aria-label="${run?'Edit '+fleet+' route, '+n+' of '+slots+' slots':'Track fleet'}">${vehicle(run?mode:0)}<span><strong>${vehicleLabel}</strong><small>${small}</small></span></button>
      ${run?'<span class="slots">'+stock+'</span>':''}
    </div>
    <button class="power ${boost?'active':''} ${s.boost?'armed':''}" data-do="boost" data-focus="boost" aria-pressed="${s.boost}" aria-label="Turbo, ${s.charge} of 3 charges">${icon('bolt')}<span>${s.boost?'Turbo on':boost?'Use turbo':'Turbo'}</span><span class="cells">${cells}</span></button>
    ${idle?`<span class="idle" id="send">Send ${icon('arrow')}</span>`:
      `<button class="gold" id="send" data-do="send" data-focus="send" ${busy && run?'disabled':''}>${command}${icon(busy&&run?'clock':'arrow')}</button>`}`;
  return {header,actions};
}

import { counties, modes } from './atlas.js';
import { belt, capacity, current, finalStop, focused, frameKey, free, limit, outbound, ready, routeName, slotCount, staged, through, ticket, workers } from './game.js';
import { cargo, icon, logoTag } from './icons.js';

// Observe the real shift. The guide never fills a vehicle or gates a tap.
export function lesson(s,frame) {
  const guide=s.coaching && through(s);
  let parcel=guide || s.jobs[s.pinned];
  if(!parcel)return null;
  const local=s.jobs[0];
  const intro=guide && !guide.stage && !guide.recovery && !guide.issue &&
    !['moving','done'].includes(guide.status);
  if(intro && (local.issue || local.recovery || local.status==='belt' || (local.status==='ready' && !staged(s,local)
    && guide.status==='ready' && !s.started)))parcel=local;

  const id=parcel.id, label=ticket(s,parcel);
  const f=current(parcel), trip=outbound(parcel), mode=modes[trip.mode];
  const depot=frame.mode===-1, watching=frameKey(trip)===frameKey(frame);
  const pick='[data-do="pick"][data-id="'+id+'"]';
  const hub=counties[f.hub].hub;
  const fleet=mode.fleet.toLowerCase();
  const chapter=parcel.status==='belt'?1:s.selected.includes(id)?3:2;
  const stages=['','Sort the highlighted parcel','Load in stop order',s.started?'Send the load':'Send your first delivery'];
  const title=parcel.recovery?'Collect · '+label:intro?stages[chapter]:
    (guide?'Letter':label)+' · '+mode.title+' '+(parcel.stage+1)+'/'+parcel.path.length;
  const step=(text,target=null,button='',action='locate',heading=title)=>({
    id,text,title:heading,target,button,action,chapter:intro&&!parcel.issue&&!parcel.recovery?chapter:0,tracked:parcel===guide&&!intro
  });
  if(parcel.status==='done')return step(finalStop(parcel)+' · '+parcel.payout+' coins',null,'Done','unpin','Delivered · '+label);
  if(parcel.status==='moving') {
    const collected=trip.pickup && s.flights.some(run=>run.legs.some(l=>l.collect===id && l.end<=s.time));
    const text=collected?'Picked up. Now returning to '+hub+'.':
      trip.pickup?'Picking up in '+trip.town+'.':'On the way to '+trip.town+'.';
    return watching?step(text,'#tools [data-do="floor"]','Depot','floor'):step(text,null,'Watch');
  }
  if(parcel.status==='waiting')return step('Scanning at '+hub+'.',null,depot?'':'Depot');
  if(parcel.status==='belt') {
    if(!depot)return step('Back to the depot for '+f.town+'.','#tools [data-do="floor"]','Depot');
    if(focused(s)!==parcel)return step('Select '+f.town+' on the belt.','[data-do="belt"][data-id="'+id+'"]','Find','locate',intro?'Choose a parcel':title);
    return step('Tap '+mode.title+' for '+f.town+'.','[data-do="sort"][data-id="'+f.mode+'"]');
  }
  if(parcel.issue)return step('Find the missing parcel for '+f.town+'.',pick,ready(s).indexOf(parcel)>=4?'Trace':'','details',parcel.issue);
  if(!s.selected.includes(id)) {
    if(staged(s,parcel))return step('Tap '+f.town+' to resume the '+fleet+'.',pick,'Find');
    const others=s.parked[frameKey(trip)]??s.selected;
    const aboard=others.map(i=>s.jobs[i]).filter(j=>frameKey(outbound(j))===frameKey(trip));
    if(slotCount(aboard)+parcel.size>capacity(s,trip.mode))
      return step('Make room on the '+fleet+' for '+f.town+'.',null,'View');
    return step('Tap '+f.town+' below to load the '+fleet+'.',pick,ready(s).indexOf(parcel)>=4?'Find':'');
  }
  if(!free(s,trip.mode))return step('Waiting for a free '+fleet+'. Keep sorting.');
  return step(parcel.assignment?'Check the stop before sending.':'Tap Send '+fleet+(!s.started?' to start the clock.':'.'),'#send');
}

export function coachHTML(step,btn,practice) {
  if(!step)return '';
  const done=step.action==='unpin';
  const exit=practice?'return':'unpin', hide=practice?'Skip':'Hide';
  const badge=step.chapter?'<b class="step-no">'+step.chapter+'</b>':step.tracked?icon('star'):'';
  return `${badge}<div><strong>${step.title}</strong><span>${step.text}</span></div>
    ${step.button?btn(done?exit:step.action,step.id,step.button,step.button,'seek'):''}
    ${done?'':btn(exit,0,practice?'Return to career':'Hide guidance',hide,'hide-guide')}`;
}

export const vehicle=i=>icon(['truck','van','lorry','jet'][i]);
export const priorities=[
  ['Urgent','Shortest time left'],
  ['Transfers','Parcels changing vehicles'],
  ['Express','DLH express orders'],
  ['Value','Highest base pay'],
];
export function teamHTML(s,btn) {
  const priority=priorities[s.priority][0];
  return btn('crew',0,'Crew priority. Scan '+priority+' first','<span>Crew ·</span> '+priority+icon('down'),'crew-menu');
}
export function scannerHTML(s,btn) {
  const staff=workers(s);
  if(!staff.length) {
    if(!s.jobs.some(j=>j.status==='waiting'))return '';
    if(!s.started)return '';
    return '<span class="scan-state">'+(belt(s).length>=5?'Belt full':'Desk full')+'</span>';
  }
  return staff.map(j=>btn('assist',j.id,'Help scan '+current(j).town,icon('bolt')+' Scan <span class="track"><i id="scan'+j.id+'"></i></span>','scanner')).join('');
}
export function intakeHTML(s) {
  const list=belt(s), chosen=focused(s);
  if(!list.length) {
    const msg=ready(s).length?'Belt clear':s.jobs.some(j=>j.status==='waiting')?'Crew scanning…':'All parcels on the road';
    return '<span class="empty-belt">'+msg+'</span>';
  }
  return list.map(j=>{
    const f=current(j), mode=modes[f.mode], id=j.id;
    return `<button data-do="belt" data-id="${id}" data-focus="belt-${id}" class="ticket-box type${f.mode}" aria-pressed="${j===chosen}"
        aria-label="${ticket(s,j)}. ${routeName(f)}. ${mode.title} ${mode.fleet}. Select to sort.">
      <span class="strip">${mode.title}</span>
      <span class="case">${cargo(j.brand)}${j.stage?'<small>'+counties[f.hub].hub+' →</small>':logoTag(j.brand)}</span>
      <b class="${f.town.length>9?'compact':''}">${f.town}</b>
      <span class="intake-time" id="intake${id}"></span>
      ${through(s)===j?'<span class="tracker">'+icon('star')+'</span>':''}
    </button>`;
  }).join('');
}
export function bayHTML(s,btn) {
  const empty=!belt(s).length;
  return modes.map((m,i)=>{
    const total=limit(s,i),available=free(s,i);
    const fleet=available+' of '+total+' free';
    const label=empty?'View '+m.title+' routes':m.title+' bay, '+m.fleet+', '+fleet;
    const status=empty?'View map':available?available+' free':'Back in <time data-bay="'+i+'"></time>';
    return btn('sort',i,label,
      `<strong>${m.title}</strong><span>${vehicle(i)}${m.fleet}</span><small>${status}</small>`, 'bay type'+i+(available||empty?'':' out'));
  }).join('');
}

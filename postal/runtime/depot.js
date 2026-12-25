import { counties, modes } from './atlas.js';
import { belt, current, finalStop, focused, frameKey, free, limit, outbound, ready, routeName, staged, through, ticket, workers } from './game.js';
import { cargo, icon, logoTag } from './icons.js';

// A lesson observes real shipment state. Nothing here gates an action,
// dispatches a vehicle or advances a clock on the player's behalf.
export function lesson(s,frame) {
  const guide=s.coaching && through(s);
  let parcel=guide || s.jobs[s.pinned];
  if(!parcel)return null;

  // Teach one tap at a time. If either parcel goes out early the coach
  // follows the real trip and never asks for an already completed action.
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
  const title=parcel.recovery?'Collect · '+label:intro?'Depot · '+f.town:
    label+' · '+mode.title+' '+(parcel.stage+1)+'/'+parcel.path.length;
  const step=(text,target=null,button='',action='locate',heading=title)=>({id,text,title:heading,target,button,action});
  if(parcel.status==='done')return step(finalStop(parcel)+' · '+parcel.payout+' coins',null,'Done','unpin','Delivered · '+label);
  if(parcel.status==='moving') {
    const collected=trip.pickup && s.flights.some(run=>run.legs.some(l=>l.collect===id && l.end<=s.time));
    const text=collected?'Picked up. Now returning to '+hub+'.':
      trip.pickup?'Collecting in '+trip.town+'. Keep sorting.':'On the way to '+trip.town+'.';
    return watching?step(text,'[data-do="floor"]','Depot','floor'):step(text,null,'Watch');
  }
  if(parcel.status==='waiting')return step('Scanning at '+hub+'.',null,depot?'':'Depot');
  if(parcel.status==='belt') {
    if(!depot)return step('Go to the belt for '+f.town+'.','[data-do="floor"]','Depot');
    if(focused(s)!==parcel)return step('Select '+f.town+' on the belt.','[data-do="belt"][data-id="'+id+'"]','Find');
    const text=intro?(parcel===local?'Tap Local for the Timrå van.':'Tap Local for Söråker.'):
      'Tap '+mode.title+' for '+f.town+'.';
    return step(text,'[data-do="sort"][data-id="'+f.mode+'"]');
  }
  if(parcel.issue)return step('Check the evidence to find '+label+'.',pick,'Trace','details',parcel.issue);
  if(!s.selected.includes(id)) {
    if(staged(s,parcel))return step('Tap P on '+f.town+' to resume.',pick,'Find');
    if(!depot && !watching && frame.hub===f.hub && !parcel.recovery)
      return step('Switch to '+mode.title+' for '+f.town+'.',null,mode.title);
    const outside=ready(s).indexOf(parcel)>=4;
    return step('Tap '+f.town+' below to load the '+mode.fleet.toLowerCase()+'.',pick,outside?'Find':'');
  }
  if(!free(s,trip.mode))return step('Waiting for a free '+mode.fleet.toLowerCase()+'. Keep sorting.');
  return step(parcel.assignment?'Check the stop before sending.':'Tap Send '+mode.fleet.toLowerCase()+'.','#send');
}

export function coachHTML(step,btn,practice) {
  if(!step)return '';
  const done=step.action==='unpin';
  const exit=practice?'return':'unpin', hide=practice?'Skip':'Hide';
  return `<div><strong>${step.title}</strong><span>${step.text}</span></div>
    ${step.button?btn(done?exit:step.action,step.id,step.button,step.button,'seek'):''}
    ${done?'':btn(exit,0,practice?'Return to career':'Hide guidance',hide,'hide-guide')}`;
}

export const vehicle=i=>icon(['truck','van','lorry','jet'][i]);
export function teamHTML(s,btn) {
  const team=['Urgent','Transfers','Express','Value'];
  return `<span>Scan first</span>${team.map((t,i)=>btn('priority',i,'Scan '+t+' first',t,s.priority===i?'focus':'')).join('')}`;
}
export function scannerHTML(s,btn) {
  const staff=workers(s);
  if(!staff.length) {
    const message=s.jobs.some(j=>j.status==='waiting')?(belt(s).length?'Clear belt space':'Send a load'):'All scanned';
    return '<span class="scan-state">'+message+'</span>';
  }
  return staff.map(j=>btn('assist',j.id,'Help scan '+current(j).town,icon('bolt')+' Scan <span class="track"><i id="scan'+j.id+'"></i></span>','scanner')).join('');
}
export function intakeHTML(s) {
  const list=belt(s), chosen=focused(s);
  if(!list.length) {
    const msg=ready(s).length?'Load the sorted parcels below':s.jobs.some(j=>j.status==='waiting')?'Crew scanning the next labels…':'All parcels on the road';
    return '<span class="empty-belt">'+msg+'</span>';
  }
  return list.map(j=>{
    const f=current(j), mode=modes[f.mode], id=j.id;
    return `<button data-do="belt" data-id="${id}" data-focus="belt-${id}" class="ticket-box type${f.mode}" aria-pressed="${j===chosen}"
        aria-label="${ticket(s,j)}. ${routeName(f)}. ${mode.fleet}. Select to sort.">
      <span class="strip">${mode.fleet}</span>
      <span class="case">${cargo(j.brand)}${j.stage?'<small>'+counties[f.hub].hub+' →</small>':logoTag(j.brand)}</span>
      <b class="${f.town.length>9?'compact':''}">${f.town}</b>
      <span class="intake-time" id="intake${id}"></span>
      ${through(s)===j?'<span class="tracker">'+icon('star')+'</span>':''}
    </button>`;
  }).join('');
}
export function bayHTML(s,btn) {
  return modes.map((m,i)=>{
    const total=limit(s,i),available=free(s,i);
    const cargo=ready(s).filter(j=>outbound(j).mode===i);
    const aboard=cargo.filter(j=>staged(s,j)).length;
    const stock=aboard?aboard+' loaded':cargo.length?cargo.length+' ready':'';
    const fleet=available+'/'+total+' free';
    return btn('sort',i,m.title+' bay, '+m.fleet+', '+fleet+', '+stock,
      `<strong>${m.title}</strong><span>${vehicle(i)}${m.fleet}</span><small>${fleet}</small>${stock?'<i>'+stock+'</i>':''}`, 'bay type'+i+(available?'':' out'));
  }).join('');
}

import { counties, modes } from './atlas.js';
import { belt, current, finalStop, focused, frameKey, free, limit, ready, routeName, staged, through, ticket, workers } from './game.js';
import { cargo, icon, logoTag } from './icons.js';

// A lesson observes real shipment state. Nothing here gates an action,
// dispatches a vehicle or advances a clock on the player's behalf.
export function lesson(s,frame) {
  const guide=s.coaching && through(s);
  const parcel=guide || s.jobs[s.pinned];
  if(!parcel) return null;
  const f=current(parcel), mode=modes[f.mode], depot=frame.mode===-1;
  const active=s.selected.includes(parcel.id), onVehicle=staged(s,parcel);
  const label=ticket(s,parcel);
  const step={id:parcel.id,action:'locate',button:'Find',title:label+' · '+mode.title+' '+(parcel.stage+1)+'/'+parcel.path.length};
  const go=(text,target,overrides)=>({...step,text,target,...overrides});
  const base='Depot · ';
  if(guide && !parcel.stage && !['moving','done'].includes(parcel.status)) {
    const local=s.jobs[0];
    const goal=[local,parcel].find(j=>j.status==='belt');
    if(goal) {
      const first=goal===local;
      const title=base+(first?'1/3 · Read the label':'2/3 · Share a van');
      if(!depot)return go('Return to the belt to sort '+current(goal).town+'.', '[data-do="floor"]',{title,id:goal.id,button:'Depot'});
      if(focused(s)!==goal)return go('Select '+current(goal).town+' on the belt. The label tells you which vehicle it needs.','[data-do="belt"][data-id="'+goal.id+'"]',{title,id:goal.id});
      return go(first?'Timrå needs a van. Tap the Local bay or drag the box there.':'Sort Söråker to Local too. The van can pick up a letter on its Timrå round.',
        '[data-do="sort"][data-id="0"]',{id:goal.id,title,button:''});
    }
    if(!s.teamSet && !active && !s.started) {
      return go('Choose Transfers to scan connections first. You can also load the van now.',
        depot?'[data-do="priority"][data-id="1"]':'[data-do="floor"]',{title:base+'3/3 · Direct the crew',button:depot?'':'Depot'});
    }
  }
  const title=(guide?'Follow ':'')+label+' · '+mode.title+' '+(parcel.stage+1)+'/'+parcel.path.length;
  const context={title};
  const point='[data-do="pick"][data-id="'+parcel.id+'"]';
  const hub=counties[f.hub].hub;
  if(parcel.status==='done')return go('Delivered in '+finalStop(parcel)+'! '+parcel.log.length+' stops, '+parcel.payout+' coins.',null,{title:'Delivered · '+label,action:'unpin',button:'Done'});
  if(parcel.status==='moving') {
    const flight=s.flights.find(item=>item.legs.some(l=>l.id===parcel.id&&!l.done));
    const collected=f.pickup && flight?.legs.some(l=>l.collect===parcel.id&&l.end<=s.time);
    const message=f.pickup?(collected?'Picked up! The van is returning to '+hub+'.':'The van will collect in '+f.town+' and return to '+hub+'.'):'On the way to '+f.town+'.';
    const watching=frameKey(f)===frameKey(frame);
    const tip=guide && [
      collected?'Sort it again at the depot.':depot?'Start a truck load while you wait.':'Tap Depot to sort more.',
      'Switch routes to park a load. Tap P to resume.',
      'Tap a moving vehicle to see its cargo and Turbo.',
      'Final leg! Check Parcels for the full journey.'
    ][parcel.stage];
    return go(message+(tip?' '+tip:''),watching?'[data-do="floor"]':null,{title,button:watching?'Depot':'Watch',action:watching?'floor':'locate'});
  }
  if(parcel.status==='waiting') {
    const scanning=workers(s).includes(parcel);
    const wait=scanning?'Tap Scan to help the crew.':'Keep sorting while it waits for a scan.';
    return go('At '+hub+'. '+wait,depot?'[data-do="assist"][data-id="'+parcel.id+'"]':'[data-do="floor"]',{title,button:depot?'':'Depot'});
  }
  if(parcel.status==='belt') {
    if(!depot)return go('At '+hub+'. Return to the belt for the '+mode.title+' leg to '+f.town+'.','[data-do="floor"]',{title,button:'Depot'});
    if(focused(s)!==parcel)return go('Find '+f.town+' on the belt at '+hub+'.','[data-do="belt"][data-id="'+parcel.id+'"]',context);
    const tip=guide && parcel.stage===1?' Same letter, same deadline.':'';
    return go('At '+hub+', sort '+f.town+' into '+mode.title+'.'+tip,'[data-do="sort"][data-id="'+f.mode+'"]',{title,button:''});
  }
  if(parcel.issue)return go('Match the bag number to the scan register to repair its label.',point,{title,button:'Trace',action:'details'});
  if(!active) {
    if(onVehicle)return go('Tap the P on '+f.town+' to resume its parked load.',point,context);
    if(guide && f.pickup && !s.selected.length && s.jobs[0].status==='ready' && !staged(s,s.jobs[0]) && depot) {
      return go('Tap Quick load for both stops, or tap the two cards in stop order. A full van pays extra.','#send',{title,button:''});
    }
    const park=s.selected.length && frameKey(f)!==frameKey(current(s.jobs[s.selected[0]]));
    const tip=park?' Your other load stays parked.':'';
    return go('Tap '+f.town+' below to load the '+mode.fleet.toLowerCase()+' at '+hub+'.'+tip,point,context);
  }
  if(!free(s,f.mode))return go('The fleet is busy. This load will wait while you send another route.',null,{title,button:''});
  const send='Send the '+mode.fleet.toLowerCase()+' to '+f.town+'. ';
  const tip=!s.started?'This starts the clock.':parcel.stage===parcel.path.length-1?'This is the final leg.':'Sort more parcels while it travels.';
  return go(send+tip,'#send',{title,button:''});
}

export function coachHTML(step,btn) {
  if(!step)return '';
  return `<div><strong>${step.title}</strong><span>${step.text}</span></div>
    ${step.button?btn(step.action,step.id,step.button,step.button,'seek'):''}
    ${step.action==='unpin'?'':btn('unpin',0,'Hide guidance',icon('close'),'hide-guide')}`;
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
    const cargo=ready(s).filter(j=>current(j).mode===i);
    const aboard=cargo.filter(j=>staged(s,j)).length;
    const stock=aboard?aboard+' loaded':cargo.length?cargo.length+' ready':'';
    const fleet=available+'/'+total+' free';
    return btn('sort',i,m.title+' bay, '+m.fleet+', '+fleet+', '+stock,
      `<strong>${m.title}</strong><span>${vehicle(i)}${m.fleet}</span><small>${fleet}</small>${stock?'<i>'+stock+'</i>':''}`, 'bay type'+i+(available?'':' out'));
  }).join('');
}

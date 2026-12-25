import { carriers, counties, district, districts, modes, overseas, points } from './atlas.js';
import { capacity, current, conditions, free, itinerary, limit, load, slotCount, dueIn, finalStop, frameKey, goal, outbound, staged, partnerGoal, rank, routeName, ticket, through, upgrades } from './game.js';
import { priorities, vehicle } from './depot.js';
import { icon, logoTag, cargo } from './icons.js';

const b=(action,id,label,kind='option',disabled=false)=>`<button class="${kind}" data-do="${action}" data-id="${id}" ${disabled?'disabled':''}>${label}</button>`;
const money=n=>`<span class="money">${icon('coin')}${n.toLocaleString('en-US')}</span>`;
const note=(title,body)=>`<article><b>${title}</b><p>${body}</p></article>`;
const row=(body,right='')=>`<div class="row"><div>${body}</div>${right}</div>`;
const status={done:'Delivered',moving:'In transit',waiting:'Scanning',belt:'Sort at depot',ready:'Ready'};
const select=(key,label,options,chosen)=>`<label class="row">${label}<select name="${key}">${options.map(([id,text])=>`<option value="${id}" ${id===chosen?'selected':''}>${text}</option>`).join('')}</select></label>`;
const bar=(n,max)=>`<span class="track"><i style="width:${Math.min(100,n*100/max)}%"></i></span>`;
const from=f=>counties[f.hub].hub;
const clock=(s,j)=>j.status==='done'?(j.log.at(-1).ok?'On time':'Late'):j.due===null?'Queued':dueIn(s,j)>0?dueIn(s,j)+'s':'Overdue';

function manifest(s,list=s.jobs) {
  return list.map(j=>{
    const f=outbound(j),problem=j.issue&&j.status==='ready';
    const name=problem?'! '+j.issue:j.recovery?'Collect in '+f.town:routeName(f);
    return b('details',j.id,`<span class="ident">${logoTag(j.brand)}<small>${ticket(s,j)}</small></span>
      <span class="journey">${name}<small>${staged(s,j)?(s.selected.includes(j.id)?'Loaded':'Parked'):status[j.status]} · ${modes[f.mode].title}${j.stage<j.path.length-1?' · to '+finalStop(j):''}</small></span>
      <span class="${j.log.at(-1)?.ok===false||dueIn(s,j)<0?'warn':''}">${clock(s,j)}</span>`,'job');
  }).join('');
}
function traceCase(s,j) {
  const f=current(j), report=j.caseFile;
  const lost=j.detours?.at(-1)?.stop;
  const missed=report.rejected.length;
  const origin=lost?'Sent to '+lost.town+' by '+modes[lost.mode].fleet.toLowerCase()+' · Label for '+f.town:
    'From '+j.from+' via '+from(f);
  const prize=lost?'Locate it to book a pickup.':'First try earns 35 coins.';
  return `<div class="ticket case-ticket">
      <div class="case-head">${logoTag(j.brand)}<span>${clock(s,j)}</span></div>
      <b>${ticket(s,j)} · ${j.cargo}</b><p>${origin}</p>
      <div class="evidence">${report.evidence.map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join('')}</div>
    </div>
    ${!lost&&j.cargo==='Lost birthday gift'?'<p>“My gift from Chicago is stuck in Stockholm. Can you get it to Timrå?”</p>':''}
    <p>${report.clue}</p>
    <h3>${report.prompt}</h3>
    <div role="status" class="case-rule ${missed?'wrong':''}">${missed?
      '−'+4*missed+'s · '+report.hint:prize+' Each miss costs 4s.'}</div>
    <div class="choices">${report.choices.map((choice,i)=>b('trace',i,choice,'option',report.rejected.includes(i))).join('')}</div>`;
}

function pickup(s,j) {
  const f=j.recovery;
  return `<div class="ticket">${cargo(j.brand)}${logoTag(j.brand)}<b>${ticket(s,j)} · ${clock(s,j)}</b>
    <p>${routeName(f)}</p></div>
    <p>Bring it back to ${from(f)}, then sort it again for ${j.path[j.stage].town}. The original deadline still applies.</p>
    ${b('load',j.id,vehicle(f.mode)+' Load pickup on '+modes[f.mode].fleet.toLowerCase(),'gold')}
    ${b('close',0,'Collect later','link')}`;
}

function details(s,j) {
  const f=outbound(j);
  const working=j.status==='ready';
  if(j.issue && working) return traceCase(s,j);
  const c=carriers[j.brand];
  const stops=j.path.map((part,i)=>{
    const rec=j.log[i];
    return `<li class="${rec?'passed':j.stage===i?'now':''}"><b>${routeName(part)}</b><small>${modes[part.mode].title} · ${rec?(rec.ok?'On time':'Late')+' · '+rec.amount+' coins':j.stage===i?status[j.status]:'Connection'}</small></li>`;
  }).join('');
  return `<div class="ticket">${cargo(j.brand)}${logoTag(j.brand)}<b>${j.cargo}</b>
    <p>${j.size} slot${j.size===2?'s':''} · ${clock(s,j)} · From ${j.from}</p></div>
    ${(j.detours??[]).map(d=>note(d.returned?'Recovered from '+d.stop.town:'Collect in '+d.stop.town,
      modes[d.stop.mode].fleet+' · '+d.stop.town+' → '+from(d.stop)+(d.returned?' · Back at depot':''))).join('')}
    <ol class="route">${stops}</ol>
    ${working && !j.recovery?`<div class="bay-picker">
      <h3>Choose a vehicle</h3>
      <p>Booked · ${modes[f.mode].title} to ${f.town}</p>
      <div>${modes.map((m,i)=>b('loadOn',i,vehicle(i)+m.title,'option'+(i===f.mode?' assigned':''))).join('')}</div></div>`:''}
    ${note('Carrier bonus',c.rule)}
    ${working && (staged(s,j)||j.recovery)?b('load',j.id,s.selected.includes(j.id)?'Unload parcel':staged(s,j)?'Resume load':'Load pickup for '+f.town,'gold'):''}
    ${j.status!=='done'?b('pin',j.id,icon('pin')+' Follow '+ticket(s,j)):''}
    ${j.status!=='done'?b('follow',j.id,['belt','waiting'].includes(j.status)?'Find on belt':'View '+from(f)+' · '+modes[f.mode].title):''}
    ${b('manifest',0,'All parcels','link')}`;
}
function routePages(s,frame) {
  const active=new Map();
  for(const j of s.jobs) if(j.status==='ready' || j.status==='moving') {
    const f=outbound(j);
    if(f.hub!==s.home)active.set(frameKey(f),j);
  }
  return `<p>Viewing ${from(frame)} · ${frame.mode<0?'Sorting floor':modes[frame.mode].title}. Partly loaded vehicles stay parked when you change routes.</p>
    ${b('view',-1,icon('depot')+' Sorting floor')}
    ${active.size?'<h3>Connecting routes</h3>'+Array.from(active.values(),j=>b('follow',j.id,routeName(outbound(j))+' · '+modes[outbound(j).mode].title)).join(''):''}
    <h3>${counties[s.home].hub} routes</h3>
    ${modes.map((mode,i)=>row('<b>'+mode.title+' · '+mode.fleet+'</b><small>'+mode.verb+'</small>',b('view',i,'View'))).join('')}
    ${b('atlas',0,'All 21 counties','gold')}`;
}

function atlasMap(s) {
  // A postal map, with district colours rather than political boundaries.
  return `<div class="atlas-map">
    <svg viewBox="0 0 170 112" aria-hidden="true">
      <path d="M66 3 82 8 89 19 75 29 71 38 60 43 58 51 64 58 74 66 64 74 55 77 51 93 40 95 33 103 20 101 24 93 13 78 13 66 26 60 23 48 32 41 30 33 44 31 48 21 55 19Z" fill="#9ac75a" stroke="#fff1ba" stroke-width="2" stroke-linejoin="round"/>
      <path d="M27 67 42 60 59 57 64 58 74 66 64 74 55 77 50 82 39 76 31 72Z" fill="#ffd363"/>
      <path d="M14 72 31 72 39 76 50 82 54 80 51 93 40 95 33 103 20 101 24 93 13 78Z" fill="#ff9c5e"/>
      <path d="M75 77 79 82 70 91 69 84Z" fill="#ffd363" stroke="#fff1ba"/>
      <path d="m43 68 9 2-5 2-7-2Z M29 69l6 3-4 5-6-4Z" fill="#59b5ce"/>
      ${counties.map(({x,y},i)=>`<circle cx="${x}" cy="${y}" r="${i===s.home?3.7:2.05}" fill="${i===s.home?'#ffde47':s.owned.includes(i)?'#143c59':'#fff8e2'}" stroke="#193956" stroke-width=".8"/>`).join('')}
      <g font-size="7" fill="#163d5a" font-family="Postal">
      ${districts.map((title,i)=>`<path d="M${[85,71,58][i]} ${[20,69,92][i]} 100 ${[25,60,90][i]}" stroke="#245977" stroke-width=".8" fill="none" stroke-dasharray="2 2"/>
        <text x="104" y="${[27,62,92][i]}">${title}  ${s.owned.filter(id=>district(id)===i).length}/7</text>`).join('')}</g>
    </svg>
    <strong>${icon('pin')}${counties[s.home].hub}</strong></div>`;
}

function atlas(s) {
  const domestic=counties.flatMap(c=>[c.hub,...c.towns]).filter(t=>s.collection[t]).length;
  return `<div class="medals">${icon('map')}<span>${s.owned.length} / 21 served</span><span>${icon('star')}${s.stars}</span></div>
    ${atlasMap(s)}
    <p>All 21 depots are available. Mark each one with an on-time delivery. Choose any depot as tomorrow’s base.</p>
    ${note('Gold seals · '+s.seals.length+' / 21','Finish a perfect Rush shift from each depot to earn its seal and 500 extra coins.')}
    ${b('layers',0,'Change map','primary')}${b('brands',0,'Carrier rewards','link')}
    <h3>Swedish postmarks · ${domestic} / 147</h3>
    ${districts.map((districtName,d)=>`<details ${d===district(s.home)?'open':''}><summary>${districtName} · ${s.owned.filter(i=>district(i)===d).length}/7</summary>
      ${counties.slice(d*7,d*7+7).map((c,i)=>{
        const id=d*7+i,owned=s.owned.includes(id),count=c.towns.filter(t=>s.collection[t]).length;
        return b('county',id,`${icon(owned?'star':'pin')}<span>${c.name}<small>${c.hub}${s.home===id?' · Home':s.seals.includes(id)?' · Gold seal':''}</small></span><b>${count}/6</b>`,'county');
      }).join('')}</details>`).join('')}
    <h3>Overseas postmarks · ${Object.keys(s.collection).length-domestic} / 36</h3>
    ${overseas.map(([name,...places])=>'<details><summary>'+name+' · '+places.filter(t=>s.collection[t]).length+'/6</summary>'+stamps(s,places)+'</details>').join('')}`;
}
function stamps(s,towns) {
  return '<div class="stamps">'+towns.map(t=>`<span class="${s.collection[t]?'earned':''}">${s.collection[t]?icon('check'):''}${t}</span>`).join('')+'</div>';
}
function carriersPage(s) {
  return `<p>On-time stops build loyalty. Each rank adds 5% to that carrier’s base pay. Choose a contract after each shift.</p>${carriers.map((c,i)=>{
    const level=rank(s.counts[i]),next=6*(level+1)**2;
    return row(logoTag(i)+'<p>'+c.rule+'</p><small>'+s.counts[i]+' stops · '+(level===5?'Max rank':next+' for next rank')+'</small>','<b>+'+level*5+'%</b>');
  }).join('')}`;
}
function briefing(s) {
  const [weather,event]=conditions[s.weather];
  return `<div class="medals">${icon('sun')}${counties[s.home].hub} · ${weather}</div><p>${event}</p>
    ${s.rush?note('Rush shift','Tighter deadlines. Every on-time stop pays 60% extra.'):''}
    ${note('Get all '+s.jobs.length+' parcels delivered','One star for finishing, two for '+goal(s)+' on time and three for a perfect shift. Each star pays 100 coins.')}
    ${row(logoTag(s.partner)+'<p>Deliver '+partnerGoal(s)+' partner parcels on time for 150 extra coins.</p>',bar(s.partnerCount,partnerGoal(s)))}
    ${note('Sorting team',s.sortedCount+' sorted · '+s.errors+' misrouted · '+s.sortPay+' coins')}
    ${note('Overseas circuit',overseas[s.world][0]+' · Choose any circuit after each shift.')}
    ${row('On time · '+s.onTime+'/'+s.jobs.length,bar(s.onTime,s.jobs.length))}
    ${row('Best streak this shift','<b>'+s.longest+'</b>')}${row('Earnings',money(s.sales))}
    ${b('close',0,'Back to work','gold')}${b('brands',0,'Carrier bonuses','link')}`;
}

function result(s,draft,practice) {
  const title=['','All delivered','Great shift','Perfect shift'][s.result.medals];
  return `<div class="victory"><div class="stars">${[1,2,3].map(i=>'<span class="'+(s.result.medals>=i?'won':'')+'">'+icon('star')+'</span>').join('')}</div>
    <h3>${title}!</h3><span>${s.onTime}/${s.jobs.length} on time · ${s.longest} best streak</span></div>
    ${row('Sorting · '+s.sortedCount+' parcels',money(s.sortPay))}
    ${row('Cases solved','<b>'+s.helped+' · '+s.errors+' misrouted</b>')}${row('Routes and bonuses',money(s.sales-s.sortPay))}${row(s.result.seal?'Stars + new gold seal':'Star reward',money(s.result.reward))}
    ${s.newHubs.length?note('New hubs served',s.newHubs.map(i=>counties[i].hub).join(' · ')):''}
    ${practice?b('return',0,'Return to career','gold'):''}
    <h3>Plan day ${s.day+1}</h3>
    ${select('rush','Shift',['Standard','Rush · +60%'].map((m,i)=>[i,m]),draft.rush)}
    ${draft.rush?'<small>Shorter deadlines. A perfect Rush shift earns this depot’s gold seal.</small>':''}
    ${select('home','Home depot',counties.map((c,i)=>[i,c.hub]),draft.home)}
    ${select('world','Overseas',overseas.map((list,i)=>[i,list[0]]),draft.world)}
    ${select('partner','Contract',carriers.map((c,i)=>[i,c.name]),draft.partner)}
    <small>${carriers[draft.partner].rule} Earn 150 more for meeting the carrier goal.</small>
    ${b('next',0,'Start day '+(s.day+1)+icon('arrow'),'gold')}
    ${b('garage',0,icon('garage')+' Garage · '+money(s.coins),'option')}
    ${b('manifest',0,'Review deliveries','link')}`;
}
function garage(s) {
  return `<div class="medals">${icon('garage')}Fleet upgrades ${money(s.coins)}</div><p>Upgrades take effect across all your depots. Vehicles already on the road finish their current trip as planned.</p>
  ${Object.entries(upgrades).map(([key,u])=>{
    const price=u.prices[s.levels[key]];
    return row(`<b>${u.name} · ${s.levels[key]}/${u.prices.length}</b><small>${u.desc}</small>`,b('buy',key,price?money(price):icon('check')+' Max','gold',!price||price>s.coins));
  }).join('')}
  ${b('close',0,s.result?'Plan tomorrow':'Back to work','link')}`;
}
function fleet(s) {
  const list=modes.map((m,i)=>{
    const active=s.flights.filter(f=>f.mode===i).map(f=>
      b('flight',f.run,'#'+f.run+' · '+Math.ceil(f.end-s.time)+'s','option')).join('');
    const loads=new Map();
    for(const j of s.jobs)if(staged(s,j)&&outbound(j).mode===i)loads.set(outbound(j).hub,j);
    const parked=Array.from(loads.values(),j=>b('follow',j.id,
      (s.selected.includes(j.id)?'Loading':'Parked')+' · '+from(outbound(j)),'option')).join('');
    return `<article class="fleet-row"><b>${vehicle(i)}${m.title} · ${m.fleet}</b>
      <small>${free(s,i)} of ${limit(s,i)} free · ${capacity(s,i)} slots each</small>${active}${parked}</article>`;
  }).join('');
  return list+b('manifest',0,'Track parcels','link');
}

function crew(s) {
  return `<p>What should the crew scan first? Tap Scan on the floor to help with a label.</p>
    ${priorities.map(([label,desc],i)=>b('priority',i,
      '<span>'+label+'<small>'+desc+'</small></span>'+(s.priority===i?icon('check'):''),
      'priority '+(s.priority===i?'gold':'option'))).join('')}
    <small>Your choice applies across all depots. You still sort each parcel.</small>`;
}

// All figures come from the live route. Editing the order changes neither
// the clock nor any parcel's bay, and only Send commits the journey.
function runSheet(s,{trip,stops,extra}) {
  const mode=modes[trip.mode];
  const details=stops.map(({job,stop,eta,dueAt,late,extra},i)=>{
    const dest=stop.pickup?'Collect in '+stop.town:stop.town;
    const label=job.assignment?'Label for '+current(job).town:job.recovery?'Return to depot':carriers[job.brand].rule;
    const timing=eta+'s'+(stop.pickup?' · Back in '+dueAt+'s':'');
    return `<article class="run-stop">
        <div><b>${i+1}. ${dest}</b>${extra?money('+'+extra):''}</div>
        <div><span class="${late?'misses':''}">${timing} · ${late?'Late':clock(s,job)+' left'}</span>${logoTag(job.brand)}</div>
        <small>${label}</small>
        <div>${b('details',job.id,'View ticket','link')}${i?b('first',job.id,'Make first','option'):''}</div>
      </article>`;
  }).join('');
  return `<div class="medals">${vehicle(trip.mode)}${from(trip)} · ${slotCount(load(s))}/${capacity(s,trip.mode)} slots</div>
    ${details}
    <div role="status" class="extra-pay"><b>${trip.full?'Full load · ':''}Estimated bonus</b>${money('+'+extra)}</div>
    <small>Fill every slot for 10 extra coins per on-time parcel. Base pay, streaks and Rush pay are separate.</small>
    ${b('send',0,'Send '+mode.fleet.toLowerCase()+icon('arrow'),'gold',!free(s,trip.mode))}
    ${b('close',0,'Back to loading','link')}`;
}

function guide() {
  return note('1. Sort','Tap the bay that matches the highlighted label. Tap another parcel to select it, or drag it to a bay. Undo puts the last parcel back. Every third new sort pays 20 coins.')+
    note('2. Load','Tap a sorted parcel to load it onto its bay’s vehicle. Tap it again to unload. A ×2 crate takes two slots. Tap a parked parcel to resume that load. Use the info button to switch vehicles.')+
    note('3. Send','Load in stop order. Tap the route above the parcels to change the order or see bonuses. Send starts the clock. While the vehicle travels, set priorities in Crew and tap Scan to help.')+
    note('4. Follow a delivery','Open Parcels, choose a ticket and tap Follow. The same ticket needs a new sort at every transfer. Local pickups reach the depot when the van returns.')+
    note('5. Investigate ! cards','Read the clues. A wrong answer costs 4 seconds. If you sent a parcel the wrong way, send a pickup to bring it back, then sort it again.')+
    note('6. Keep the chain going','Three on-time stops charge Turbo. Tap the bolt before sending or open a moving vehicle to halve remaining travel time. A late stop breaks your streak.')+
    note('Keyboard','D switches between depot and routes. Z, X, C and V sort to the four bays. Use 1–9 for sorted parcels, Space to send when no control has focus, T for turbo and P to pause.')+
    b('brands',0,'Meet the carriers','gold')+b('close',0,'Back to work','link');
}

export function renderPage({s,frame,prefs,stored,draft,practice},page,id) {
  let title='',html='';
  switch(page) {
    case 'pause':
      title=practice?'Practice paused':'Paused';
      html=b('close',0,'Resume shift','gold')+
        (practice?b('return',0,'Return to career')+'<small>Practice does not change your saved shift.</small>':b('practice',0,'Play depot & delivery tutorial')+'<small>Practise on a fresh belt. Your current shift stays saved.</small>')+
        (s.day===1&&through(s)&&!s.coaching?b('guide',0,'Show live guidance'):'')+b('help',0,'How to play')+b('brief',0,'Today’s goals')+b('sound',0,'Sound · '+(prefs.sound?'On':'Off'))+b('motion',0,'Reduced motion · '+(prefs.still?'On':'Off'))+
        (practice?'':'<small>'+(stored?'Saved on this device':'Browser storage is unavailable')+' · '+s.total+' delivered · Best streak '+s.record+'</small>'+b('reset',0,'Start over','link'));break;
    case 'reset':
      title='Start over?';html='<p>This clears your POSTAL career on this device, including all depots and upgrades.</p>'+b('pause',0,'Keep my progress','gold')+b('new',0,'Erase this career','link');break;
    case 'help':title='How to play';html=guide();break;
    case 'atlas':title='Network';html=atlas(s);break;
    case 'county': {
      const c=counties[id];title=c.name;
      html=note(c.hub+' · '+districts[district(id)],'Available as a home depot. Best rating here '+(s.best[id]||0)+'/3.')+
        '<h3>Local cargo · '+c.cargo+'</h3>'+stamps(s,[c.hub,...c.towns])+b('atlas',0,'All counties');break;
    }
    case 'town': {
      const name=points(s,frame.hub,frame.mode)[id];title=name;
      const list=s.jobs.filter(j=>outbound(j).town===name);
      html=note('On-time stops · '+(s.collection[name]||0),list.length?'Parcels on today’s manifest':'No scheduled stops here today.')+manifest(s,list)+b('close',0,'Back to routes','gold');break;
    }
    case 'fleet':title='Fleet';html=fleet(s);break;
    case 'crew':title='Scan first';html=crew(s);break;
    case 'run': {
      const run=itinerary(s);
      title=modes[run.trip.mode].fleet+' route';
      html=runSheet(s,run);break;
    }
    case 'layers':title='Route maps';html=routePages(s,frame);break;
    case 'brief':title='Day '+s.day;html=briefing(s);break;
    case 'garage':title='Garage';html=garage(s);break;
    case 'manifest': {
      title='Parcels';
      const order=['ready','belt','moving','waiting','done'];
      const jobs=[...s.jobs].sort((a,b)=>order.indexOf(a.status)-order.indexOf(b.status)||Number(!!b.issue)-Number(!!a.issue)||a.due-b.due);
      html='<p>Tap a parcel to inspect its journey.</p>'+manifest(s,jobs)+b('close',0,s.result?'Shift report':'Back to routes','gold');break;
    }
    case 'flight': {
      const f=s.flights.find(item=>item.run===id);
      title=modes[f.mode].fleet+' #'+id;
      html=note(from(f)+' · '+(f.boost?'Turbo':'In transit'),'Available again in '+Math.ceil(f.end-s.time)+' seconds.')+
        manifest(s,f.legs.filter(l=>l.id!==undefined).map(l=>s.jobs[l.id]))+
        (f.boost?'':b('accelerate',id,icon('bolt')+'Turbo · '+s.charge+'/3','option',s.charge!==3))+b('watch',id,'Watch route','gold');break;
    }
    case 'pickup':
      title='Found in '+s.jobs[id].recovery.town;html=pickup(s,s.jobs[id]);break;
    case 'details':{
      const j=s.jobs[id];
      title=j.issue && j.status==='ready'?(j.detours?.length?'Misrouted · ':'')+j.issue:ticket(s,j);
      html=details(s,j);break;
    }
    case 'brands':title='Carriers';html=carriersPage(s)+b('close',0,'Close','gold');break;
    case 'result':title='Day '+s.day+' complete';html=result(s,draft,practice);break;
    default:throw new Error('Unknown page: '+page);
  }
  return `<header><h2 id="heading" tabindex="-1">${title}</h2>${page==='result'?'':b('close',0,icon('close')+'<span class="sr">Close</span>','square')}</header><div class="sheet-body">${html}</div>`;
}

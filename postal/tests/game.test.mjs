import test from 'node:test';
import assert from 'node:assert/strict';
import { counties, carriers, modes, points, overseas, link } from '../runtime/atlas.js';
import {
  accelerate, advance, assist, buy, capacity, current, frameKey, free, goal, load,
  newGame, nextShift, plan, quote, ready, send, slotCount, startShift, toggle, trace,
  upgrades, workers, activate, arrange, belt, focused, restore, sortParcel, staged, through, ticket, outbound, loadOn,
} from '../runtime/game.js';

import { lesson } from '../runtime/depot.js';
import { assignCase, caseTypes } from '../runtime/cases.js';

const answer=j=>j.caseFile.choices.indexOf(j.caseFile.target);

const depot={hub:0,mode:-1};
function sort(s,...ids) {
  for(const id of ids)assert.ok(sortParcel(s,id,current(s.jobs[id]).mode)?.ok);
}
const fresh=(day=1,extra={})=>startShift(Object.assign(newGame(412),{day},extra));
function pick(s,...ids) {
  for(const id of ids) {
    if(s.jobs[id].status==='belt')sort(s,id);
    assert.equal(toggle(s,id),'');
  }
}

test('every one of 183 postmarks is reachable, including all 20 other domestic hubs from every home',()=>{
  const names=new Set();
  for(const [hub,c] of counties.entries()) {
    assert.equal(c.towns.length,6);
    const connected=new Set();
    for(let day=4;day<=10;day++) for(const mode of [0,1,2,3]) {
      const row=points({day,world:day%6},hub,mode);
      assert.equal(new Set(row).size,6);
      for(const town of row) {
        assert.ok(town);
        names.add(town);
        if(mode===1||mode===2)connected.add(town);
      }
    }
    assert.equal(connected.size,20);
    assert(!connected.has(c.hub));
  }
  assert.equal(internationalCount(),36);
  assert.equal(names.size,183);
  function internationalCount(){return new Set(overseas.flatMap(list=>list.slice(1))).size;}
});

test('the first belt offers every mode and the crew cannot sort for the player',()=>{
  const s=newGame();
  advance(s,100);
  assert.equal(s.time,0);
  assert.equal(ready(s).length,0);
  assert.equal(belt(s).length,5);
  assert.deepEqual(new Set(belt(s).map(j=>current(j).mode)),new Set([0,1,2,3]));
  assert.equal(toggle(s,0),'Unavailable');
  assert.deepEqual(s.selected,[]);
  assert.equal(focused(s),s.jobs[0]);
  sort(s,4);
  assert.equal(sortParcel(s,4,3),null);
  assert.equal(s.errors,0);
  assert.equal(s.sortChain,1);
  assert.equal(focused(s),s.jobs[0]);
  sort(s,2,0,1);
  assert.equal(s.sortPay,35);
  assert.equal(s.coins,185);
  assert.equal(s.time,0);
  assert.equal(arrange(s,4),'');
  assert.equal(send(s).mode,3);
  advance(s,25);
  assert.equal(ready(s).length,3);
  assert.ok(belt(s).length>1);
});

test('a shared van collects on its way back and the four handoffs keep one ticket and deadline',()=>{
  const s=newGame(), j=through(s), due=j.due;
  assert.equal(ticket(s,j),'P01-02');
  assert.deepEqual(j.path.map(f=>[counties[f.hub].hub,f.town]),[
    ['Sundsvall','Söråker'],['Sundsvall','Gävle'],['Gävle','Stockholm'],['Stockholm','København']
  ]);
  assert.match(lesson(s,depot).text,/Tap Local.*Timrå/);
  sort(s,0); assert.match(lesson(s,depot).text,/Tap Local.*Söråker/);
  sort(s,1); assert.match(lesson(s,depot).text,/Tap Timrå/);
  s.priority=1;s.teamSet=true;
  pick(s,0,1);
  const before=structuredClone(s);
  const f=plan(s);
  assert.equal(f.full,true);
  assert.deepEqual(f.legs.map(l=>l.to),[1,2,6]);
  assert.equal(f.legs[0].extra,35);
  assert.equal(f.legs[1].collect,1);
  assert.equal(f.legs[2].id,1);
  assert.deepEqual(s,before);
  assert.deepEqual(send(s),f);
  assert.equal(send(s),null);
  const drops=advance(s,8).filter(e=>e.type==='drop');
  assert.deepEqual(drops.map(e=>e.id),[0]);
  assert.equal(j.stage,0);
  assert.match(lesson(s,f).text,/returning/);
  advance(s,5);
  assert.equal(j.status,'waiting');
  assert.equal(s.served,1);
  assert.equal(s.flights.length,0);
  for(const mode of [1,2,3]) {
    advance(s,5);
    assert.equal(j.status,'belt');
    assert.equal(j.stage,mode);
    assert.equal(j.due,due);
    assert.equal(toggle(s,j.id),'Unavailable');
    assert.match(lesson(s,depot).title,new RegExp(modes[mode].title));
    sort(s,j.id);
    assert.equal(arrange(s,j.id),'');
    const outbound=send(s);
    assert.equal(outbound.mode,mode);
    advance(s,12);
  }
  assert.equal(s.served,2);
  assert.equal(j.log.length,4);
  assert(j.log.every(l=>l.ok));
  assert.equal(j.status,'done');
  assert.match(lesson(s,depot).title,/Delivered/);
  assert.equal(s.coins,150+s.sales);
});

test('a double crate fills a van and incompatible loads park independently across a save',()=>{
  let s=newGame();
  s.jobs[3].path=[link(s,0,0,3)];
  sort(s,0,1,2,3,4);
  pick(s,3);
  assert.equal(toggle(s,1),'No room');
  assert.equal(slotCount(load(s)),capacity(s,0));
  pick(s,3);
  for(const id of [1,0,2,4])assert.equal(arrange(s,id),'');
  assert.deepEqual(s.selected,[4]);
  assert.deepEqual(s.parked,{'0-0':[1,0],'0-1':[2]});
  s=restore(JSON.parse(JSON.stringify(s)));
  assert.equal(send(s).mode,3);
  assert(staged(s,s.jobs[0]));
  assert.deepEqual(s.selected,[]);
  assert.equal(arrange(s,0),'');
  assert.deepEqual(s.selected,[1,0]);
  activate(s,current(s.jobs[2]));
  assert.deepEqual(s.selected,[2]);
  assert.equal(send(s).mode,1);
  assert.equal(arrange(s,1),'');
  const van=send(s);
  assert.deepEqual(van.legs.map(l=>l.to),[2,1,6]);
  assert.equal(van.legs.at(-1).id,1);
  assert.equal(s.flights.length,3);
  assert.deepEqual(s.parked,{});
  advance(s,14);
  assert.equal(s.jobs[1].stage,1);
});

test('the guide adapts to travelling first, switching views, hiding, and pinning a different job',()=>{
  const s=newGame();
  const map={hub:0,mode:2};
  assert.equal(lesson(s,map).button,'Depot');
  pick(s,3);send(s);
  pick(s,1);send(s);
  assert.equal(lesson(s,depot).button,'Watch');
  s.coaching=false;
  assert.equal(lesson(s,depot),null);
  s.pinned=0;
  assert.equal(lesson(s,depot).id,0);
  s.levels.express=1;
  advance(s,15);
  assert.equal(s.jobs[1].status,'belt');
  assert.equal(s.jobs[0].status,'belt');
  assert.equal(lesson(s,depot).id,0);
});

test('an earlier active career keeps trips, timers, upgrades, coins and selected loads',()=>{
  const s=fresh(7);
  s.levels.motor=2;
  pick(s,2);send(s);pick(s,3);advance(s,1);
  const old=structuredClone(s);
  for(const field of ['parked','sortedCount','sortChain','sortPay','errors','coaching','teamSet','focusId','pinned'])delete old[field];
  old.version=1;
  const r=restore(old);
  assert.equal(r.version,3);
  for(const field of ['flights','selected','coins','levels','jobs','day','time'])assert.deepEqual(r[field],s[field]);
  assert.equal(r.coaching,false);
  assert.deepEqual(r.parked,{});
  assert(send(r));
  const idle=restore({...newGame(),version:1});
  assert(idle.coaching && through(idle));
});

test('incompatible loads and unavailable vehicles never swallow parcels',()=>{
  const s=fresh(4);
  sort(s,2);pick(s,0);
  assert.equal(toggle(s,2),'Different route');
  assert.deepEqual(s.selected,[0]);
  send(s);
  assert.equal(toggle(s,0),'Unavailable');
  const early=newGame();
  early.jobs[2].path=[link(early,0,0,0)];
  pick(early,0);send(early);
  pick(early,1);send(early);
  pick(early,2);
  assert.equal(send(early),null);
  assert.deepEqual(early.selected,[2]);
  advance(early,10);
  assert(send(early));
});

test('rescuing a moving vehicle preserves its position, spends one charge and changes actual deadline outcome',()=>{
  const s=newGame();
  s.jobs[0].due=3;
  pick(s,0);
  const f=send(s);
  assert(f.legs[0].late);
  advance(s,1);
  const ratio=()=> (s.time-f.legs[0].start)/(f.legs[0].end-f.legs[0].start);
  const old=ratio();
  assert.equal(accelerate(s,f.run),false);
  s.charge=3;
  s.boost=true;
  assert(accelerate(s,f.run));
  assert(Math.abs(old-ratio())<1e-8);
  assert.equal(s.charge,0);
  assert.equal(s.boost,false);
  advance(s,2);
  assert.equal(s.onTime,1);
});

test('Chicago case keeps an ID, deadline, loss penalty and scan history across Stockholm and Sundsvall',()=>{
  const s=fresh(3);
  const j=s.jobs[0];
  assert.equal(j.from,'Chicago');
  assert.deepEqual(j.path.map(f=>[counties[f.hub].hub,f.town]),[['Stockholm','Sundsvall'],['Sundsvall','Timrå']]);
  sort(s,0);
  assert.equal(toggle(s,0),'Trace parcel');
  const due=j.due;
  const correct=answer(j),miss=(correct+1)%4;
  assert(!trace(s,0,miss));
  assert(!trace(s,0,miss));
  assert.equal(j.due,due-4);
  assert(trace(s,0,correct));
  assert(!trace(s,0,correct));
  assert.equal(s.sales,s.sortPay);
  pick(s,0);
  const journey=send(s);
  advance(s,journey.legs[0].end-.1);
  assert.equal(j.stage,0);
  advance(s,.2);
  assert.equal(j.stage,1);
  assert.equal(s.served,0);
  advance(s,8);
  assert.equal(j.status,'belt');
  assert.equal(j.due,due-4);
  pick(s,0);send(s);advance(s,8);
  assert.equal(s.served,1);
  assert.equal(j.log.length,2);
  assert.equal(s.collection['Timrå'],1);
});

test('scanners honour priorities, accept help, and respect capacity',()=>{
  const s=fresh(6);
  assert.equal(workers(s).length,0);
  pick(s,0);send(s);
  s.priority=3;
  const [job]=workers(s);
  const values=s.jobs.filter(j=>j.status==='waiting').map(j=>quote(s,j));
  assert.equal(quote(s,job),Math.max(...values));
  assist(s,job);assist(s,job);assist(s,job);
  advance(s,.1);
  assert.equal(job.status,'belt');
  assert.equal(workers(s).length,0);
});

test('a late shipment still completes but breaks the chain and earns no on-time hub mark',()=>{
  const s=fresh(2);
  const job=s.jobs[2];
  s.streak=9;job.due=0;
  const promised=quote(s,job);
  pick(s,2);send(s);advance(s,10);
  assert.equal(job.log[0].ok,false);
  assert.equal(s.streak,0);
  assert.equal(s.owned.length,1);
  assert.equal(job.log[0].amount,Math.ceil(promised/3));
  assert.equal(job.stage,1);
});

test('buying upgrades is bounded and cannot reroute a vehicle already out',()=>{
  const s=newGame();
  assert.equal(buy(s,'motor'),false);
  pick(s,1);const f=send(s);const trip=structuredClone(f);
  s.coins=100000;
  for(const [name,item] of Object.entries(upgrades)){
    for(const price of item.prices){
      const cash=s.coins;assert(buy(s,name));assert.equal(s.coins,cash-price);
    }
    assert(!buy(s,name));
  }
  assert.deepEqual(f,trip);
  assert.equal(capacity(s,0),3);
  assert.equal(free(s,0),2);
  assert(!buy(s,'bogus'));
});

// A simple dispatcher never abandons a late job. This is intentionally a
// liveness check, not an expectation that all approaches get perfect scores.
function play(s) {
  const opening=s.coins-s.sales;
  for(let turn=0;turn<900 && !s.result;turn++) {
    sort(s,...belt(s).map(j=>j.id));
    for(const job of ready(s)) {
      if(!free(s,current(job).mode) || job.status!=='ready')continue;
      if(job.issue) assert(trace(s,job.id,answer(job)));
      pick(s,job.id);
      for(const other of ready(s)) if(other!==job && !other.issue &&
        frameKey(current(other))===frameKey(current(job)) &&
        slotCount(load(s))+other.size<=capacity(s,current(job).mode))pick(s,other.id);
      if(s.charge===3)s.boost=true;
      assert(send(s));
    }
    advance(s,.5);
  }
  assert(s.result,'stalled day '+s.day);
  assert(s.jobs.every(j=>j.status==='done'&&j.log.length===j.path.length));
  assert.equal(s.coins,opening+s.sales+s.result.reward);
  assert.equal(s.served,s.jobs.length);
  assert.equal(s.result.medals,1+Number(s.onTime>=goal(s))+Number(s.onTime===s.served));
  const balance=s.coins;
  advance(s,300);assert.equal(s.coins,balance);
}

test('resume in transit produces the same shift as uninterrupted play',()=>{
  const s=fresh(4);
  pick(s,0);send(s); advance(s,1.3);
  const restored=JSON.parse(JSON.stringify(s));
  playRemainder(s);playRemainder(restored);
  assert.deepEqual(s,restored);
  function playRemainder(state) {
    advance(state,1);
    play(state);
  }
});

test('a perfect Rush earns one gold seal per depot and does not duplicate it',()=>{
  const s=fresh(1,{rush:true});
  for(let i=0;i<2;i++){
    s.jobs=s.jobs.slice(0,2);
    play(s);
    assert.equal(s.result.reward,i===0?800:300);
    assert.deepEqual(s.seals,[0]);
    assert(!nextShift(s,99,0,0));
    assert(nextShift(s,0,0,0,true));
    assert(!nextShift(s,0,0,0,true));
  }
});

test('long campaign covers every depot, all six circuits, weather and all four levels with and without upgrades',()=>{
  const s=newGame(52);
  const seen=new Set(),routes=new Set(),weather=new Set(),brands=new Set();
  for(let i=0;i<70;i++){
    if(i===28) for(const key of Object.keys(upgrades))while(buy(s,key)){}
    s.priority=i%4;
    play(s);
    seen.add(s.home);weather.add(s.weather);
    for(const job of s.jobs) {
      brands.add(job.brand);
      for(const f of job.path){
        routes.add(f.mode);
        assert.equal(points(s,f.hub,f.mode)[f.point],f.town);
      }
    }
    const next=s.owned.find(id=>!seen.has(id))??s.owned[i%s.owned.length];
    assert(nextShift(s,next,i%6,i%6,i%2));
  }
  assert.equal(s.owned.length,21);
  assert.equal(seen.size,21);
  assert.equal(routes.size,modes.length);
  assert.equal(brands.size,carriers.length);
  assert.equal(weather.size,6);
});

test('the automatic tutorial tracks only manual loads and can be dismissed',()=>{
  const s=newGame();
  assert(s.coaching);
  sort(s,0,1);
  assert.equal(send(s),null);
  assert.equal(lesson(s,depot).id,0);
  assert.equal(arrange(s,0),'');
  assert.deepEqual(s.selected,[0]);
  assert.equal(lesson(s,depot).id,1);
  assert.equal(arrange(s,1),'');
  assert.deepEqual(s.selected,[0,1]);
  assert.equal(lesson(s,depot).target,'#send');
  assert.equal(s.started,false);
  assert.equal(plan(s).full,true);
  pick(s,1);
  assert.equal(plan(s).full,false);
  s.coaching=false;
  assert.equal(lesson(s,depot),null);
});

test('all 21 home depots, contracts and overseas circuits are available at the first day change',()=>{
  const s=newGame(55);
  s.jobs=s.jobs.slice(0,1);play(s);
  assert.deepEqual(s.owned,[0]);
  for(let i=0;i<counties.length;i++) {
    const next=structuredClone(s);
    assert(nextShift(next,i,i%6,i%6));
    assert.equal(next.home,i);
    assert.equal(next.coaching,false);
    assert.equal(through(next).path.length,4);
    assert.equal(new Set(belt(next).map(j=>current(j).mode)).size,4);
  }
});

test('a wrong bay creates a case at the actual stop and a manual round trip back to the original belt',()=>{
  let s=newGame(2167);
  const due=s.jobs[0].due;
  assert(sortParcel(s,0,1).ok);
  assert.equal(current(s.jobs[0]).town,'Timrå');
  assert.equal(outbound(s.jobs[0]).town,'Östersund');
  assert.equal(s.errors,0);
  pick(s,0);
  const truck=send(s);
  assert.equal(truck.mode,1);
  advance(s,truck.legs[0].end-.05);
  assert.equal(s.jobs[0].issue,'');
  assert.equal(s.errors,0);
  const events=advance(s,.1);
  assert.equal(events.at(-1).type,'misroute');
  assert.equal(s.errors,1);
  assert.equal(s.served,0);
  assert.equal(s.jobs[0].log.length,0);
  assert.equal(s.streak,0);
  assert.equal(s.charge,0);
  assert.deepEqual(s.collection,{});
  assert.equal(s.sales,5);
  assert.equal(toggle(s,0),'Trace parcel');
  const file=structuredClone(s.jobs[0].caseFile),miss=(answer(s.jobs[0])+1)%4;
  assert(!trace(s,0,miss));
  s=restore(JSON.parse(JSON.stringify(s)));
  const j=s.jobs[0];
  assert.deepEqual(j.caseFile.choices,file.choices);
  assert(!trace(s,0,miss));
  assert.equal(j.due,due-4);
  assert(trace(s,0,answer(j)));
  assert.equal(current(j).town,'Östersund');
  assert.equal(j.recovery.pickup,true);
  assert.equal(s.selected.length,0);
  assert.equal(s.sales,5);
  assert(loadOn(s,0,0));
  pick(s,0);assert.equal(send(s),null);
  advance(s,6);
  const recovery=send(s);
  assert.equal(recovery.legs[0].collect,0);
  advance(s,recovery.legs[0].end-s.time+.1);
  assert.equal(j.status,'moving');
  assert.equal(j.log.length,0);
  assert(advance(s,13).some(e=>e.type==='recovered'));
  assert.equal(j.status,'belt');
  assert.equal(current(j).town,'Timrå');
  assert.equal(j.due,due-4);
  assert.equal(sortParcel(s,0,0).amount,0);
  assert.equal(s.sales,5);
  pick(s,0);send(s);advance(s,6);
  assert.equal(s.served,1);
  assert.equal(s.onTime,1);
  assert.equal(j.detours.length,1);
  assert.equal(j.log.length,1);
  assert.deepEqual(s.collection,{'Timrå':1});
});

test('manual vehicle changes work with parked loads, full vehicles and corrections before departure',()=>{
  const s=newGame(47);
  sort(s,0,1,2,3,4);
  assert.equal(loadOn(s,0,1),'');
  assert.equal(arrange(s,2),'');
  assert.deepEqual(s.selected,[0,2]);
  assert.equal(arrange(s,3),'');
  assert.equal(arrange(s,4),'');
  const snapshot=structuredClone(s);
  assert.equal(loadOn(s,3,1),'No room');
  assert.deepEqual(s,snapshot);
  assert.equal(loadOn(s,0,0),'');
  assert.deepEqual(s.parked['0-1'],[2]);
  assert.deepEqual(s.selected,[0]);
  assert.equal(outbound(s.jobs[0]),current(s.jobs[0]));
  assert.equal(loadOn(s,0,0),'');
  assert.deepEqual(s.selected,[0]);
  send(s);
  assert(loadOn(s,0,3));
  advance(s,5);
  assert.equal(s.errors,0);
  assert.equal(s.served,1);
});

test('two misloaded parcels can share a recovery truck and keep separate deadlines',()=>{
  const s=newGame();
  sort(s,0,1);
  for(const id of [0,1])assert.equal(loadOn(s,id,1),'');
  assert.equal(send(s).mode,1);advance(s,20);
  assert.equal(s.errors,2);
  assert.equal(s.served,0);
  assert.notEqual(s.jobs[0].caseFile.type,s.jobs[1].caseFile.type);
  for(const id of [0,1]) {
    const j=s.jobs[id];
    assert(trace(s,id,answer(j)));pick(s,id);
  }
  const trip=send(s);
  assert.equal(trip.legs.filter(l=>l.collect!==undefined).length,2);
  advance(s,trip.end-s.time-1);
  assert.equal(s.jobs[0].status,'moving');
  assert.equal(s.jobs[1].status,'moving');
  advance(s,12);
  for(const id of [0,1]){
    assert.equal(s.jobs[id].status,'belt');
    assert.equal(s.jobs[id].stage,0);
    assert.equal(s.jobs[id].due,s.jobs[id].window);
    assert.equal(s.jobs[id].log.length,0);
  }
  play(s);
});

test('all six case families rotate, have a unique answer and survive reopening',()=>{
  const s=newGame(325);
  let previous;
  const sets=new Map(caseTypes.map(key=>[key,new Set()]));
  for(let n=0;n<100;n++) {
    const round=new Set();
    for(let i=0;i<caseTypes.length;i++){
      const j={};
      assignCase(s,j);
      const file=j.caseFile;
      const snapshot=structuredClone(file);
      assignCase(s,j);
      assert.deepEqual(file,snapshot);
      assert.notEqual(file.type,previous);
      previous=file.type;
      round.add(file.type);
      assert.equal(new Set(file.choices).size,4);
      assert(file.choices.includes(file.target));
      sets.get(file.type).add(answer(j));
      assert(file.evidence.length>=2);
    }
    assert.equal(round.size,caseTypes.length);
  }
  for(const indices of sets.values())assert.equal(indices.size,4);
});

test('every distinct guess costs time, no repeat penalty or payout exploit, old case files migrate',()=>{
  const s=fresh(3);
  sort(s,0);
  const j=s.jobs[0];
  delete j.caseFile;
  j.issue='Torn label';
  s.version=2;
  const migrated=restore(s), due=j.due, cash=s.coins;
  assert.equal(migrated.version,3);
  const hit=answer(j);
  assert(!trace(s,0,-1));
  assert(!trace(s,0,4));
  for(let i=1;i<=3;i++) {
    assert(!trace(s,0,(hit+i)%4));
    assert(!trace(s,0,(hit+i)%4));
    assert.equal(j.due,due-i*4);
  }
  assert(trace(s,0,hit));
  assert(!trace(s,0,hit));
  assert.equal(s.coins,cash);
  const clean=fresh(3);
  sort(clean,0);
  const correct=answer(clean.jobs[0]);
  assert(trace(clean,0,correct));
  assert(!trace(clean,0,correct));
  assert.equal(clean.coins,150+5+35);
});

test('an explicit rebooking lets a local parcel ride with a legitimate regional stop',()=>{
  const s=newGame(531);
  sort(s,0,2);
  const regional=current(s.jobs[2]);
  assert.equal(arrange(s,2),'');
  assert.equal(loadOn(s,0,regional.mode),'');
  assert.deepEqual(s.selected,[2,0]);
  assert.equal(current(s.jobs[0]).mode,0);
  assert.equal(outbound(s.jobs[0]).mode,1);
  assert.equal(s.errors,0);
  const f=send(s);
  assert.equal(f.mode,1);
  const events=advance(s,15);
  assert(events.some(e=>e.id===2 && e.type==='drop'));
  assert(events.some(e=>e.id===0 && e.type==='misroute'));
  assert.equal(s.jobs[2].stage,1);
  assert.equal(s.jobs[0].stage,0);
  assert.equal(s.jobs[0].log.length,0);
  assert.equal(s.errors,1);
});

test('each report is solvable from the evidence on screen without the stored answer',()=>{
  const s=newGame(863);
  const number=text=>Number(text.match(/[\d.]+/)[0]);
  const minutes=text=>{const [h,m]=text.split(':').map(Number);return h*60+m;};
  for(let n=0;n<600;n++) {
    const j={};
    assignCase(s,j);
    const {type,choices,evidence,target}=j.caseFile;
    const values=evidence.map(row=>row[1]);
    let matches;
    switch(type){
      case 'label': {
        const [start,,end]=values[0].split(' ');
        matches=choices.filter(text=>text.startsWith('Bag '+start) && text[6]===end && text.endsWith(values[1]));
        break;
      }
      case 'departure': {
        const first=minutes(values[0])+number(values[1]);
        const best=Math.min(...choices.map(minutes).filter(t=>t>=first));
        matches=choices.filter(t=>minutes(t)===best);
        break;
      }
      case 'cages':
        matches=choices.filter(c=>c!==values[1] && Math.abs(number(c)-number(values[0]))===1);
        break;
      case 'trail': {
        let bin=values[0].at(-1);
        for(const scan of values.slice(1))if(scan[0]===bin)bin=scan.at(-1);
        matches=choices.filter(c=>c==='Bin '+bin);
        break;
      }
      case 'freight':
        matches=choices.filter(c=>Math.abs(number(c)+number(values[2])+number(values[1])-number(values[0]))<.01);
        break;
      case 'seal':{
        const delta=(number(values[3])-number(values[0]))/3;
        matches=choices.filter(c=>number(c)===number(values[0])+delta*values.indexOf('?'));
        break;
      }
    }
    assert.deepEqual(matches,[target],type);
  }
});

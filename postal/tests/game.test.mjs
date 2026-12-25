import test from 'node:test';
import assert from 'node:assert/strict';
import { counties, carriers, modes, points, overseas, link } from '../runtime/atlas.js';
import {
  accelerate, advance, assist, buy, capacity, current, frameKey, free, goal, load,
  newGame, nextShift, plan, quote, ready, send, slotCount, startShift, toggle, trace,
  upgrades, workers, activate, arrange, belt, focused, restore, sortParcel, staged, through, ticket, suggested,
} from '../runtime/game.js';

import { lesson } from '../runtime/depot.js';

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
  assert.deepEqual(suggested(s,depot),[]);
  assert.equal(focused(s),s.jobs[0]);
  sort(s,4);
  assert.equal(sortParcel(s,4,3),null);
  assert.deepEqual(sortParcel(s,2,0),{ok:false,mode:1});
  assert.equal(s.errors,1);
  assert.equal(s.sortChain,0);
  assert.equal(focused(s),s.jobs[2]);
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
  assert.match(lesson(s,depot).title,/1\/3/);
  sort(s,0); assert.match(lesson(s,depot).title,/2\/3/);
  sort(s,1); assert.match(lesson(s,depot).title,/3\/3/);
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
  assert.deepEqual(suggested(s,depot),[]);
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
  assert.equal(r.version,2);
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
  assert(!trace(s,0,'Malmö'));
  assert(!trace(s,0,'Malmö'));
  assert.equal(j.due,due-4);
  assert(trace(s,0,'Sundsvall'));
  assert(!trace(s,0,'Sundsvall'));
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
      if(job.issue) assert(trace(s,job.id,current(job).town));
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

test('quick load suggests an editable express pair without starting the shift',async()=>{
  const s=newGame();sort(s,0,1);
  const picks=suggested(s,{hub:0,mode:0});
  assert.equal(picks[0].brand,1);
  assert.equal(picks.length,2);
  assert.equal(s.started,false);
  assert.deepEqual(s.selected,[]);
  for(const j of picks)pick(s,j.id);
  assert.equal(plan(s).full,true);
  pick(s,picks[1].id);
  assert.equal(plan(s).full,false);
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

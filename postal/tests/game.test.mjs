import test from 'node:test';
import assert from 'node:assert/strict';
import { counties, carriers, modes, points, overseas } from '../runtime/atlas.js';
import {
  accelerate, advance, assist, buy, capacity, current, frameKey, free, goal, load,
  newGame, nextShift, plan, quote, ready, send, slotCount, startShift, toggle, trace,
  upgrades, workers,
} from '../runtime/game.js';

const fresh=(day=1,extra={})=>startShift(Object.assign(newGame(412),{day},extra));
function pick(s,...ids) {
  for(const id of ids) assert.equal(toggle(s,id),'');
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

test('first pickup leaves clock stopped, doubles fill the van and planning does not mutate',()=>{
  const s=newGame();
  advance(s,100);
  assert.equal(s.time,0);
  assert.equal(ready(s).length,4);
  pick(s,3);
  assert.equal(toggle(s,1),'No room');
  assert.equal(slotCount(load(s)),capacity(s,0));
  pick(s,3,1,0);
  const before=structuredClone(s);
  const f=plan(s);
  assert.equal(f.full,true);
  assert.deepEqual(f.legs.map(l=>l.to),[2,1,6]);
  assert.equal(f.legs[0].extra,35);
  assert.deepEqual(s,before);
  assert.deepEqual(send(s),f);
  assert.equal(send(s),null);
  const drops=advance(s,13).filter(e=>e.type==='drop');
  assert.deepEqual(drops.map(e=>e.id),[1,0]);
  assert.equal(s.served,2);
  assert.equal(s.flights.length,0);
  assert.equal(s.coins,150+s.sales);
});

test('incompatible loads and unavailable vehicles never swallow parcels',()=>{
  const s=fresh(4);
  pick(s,0);
  assert.equal(toggle(s,1),'Different route');
  assert.deepEqual(s.selected,[0]);
  send(s);
  assert.equal(toggle(s,0),'Unavailable');
  const early=newGame();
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
  assert.equal(toggle(s,0),'Trace parcel');
  const due=j.due;
  assert(!trace(s,0,'Malmö'));
  assert(!trace(s,0,'Malmö'));
  assert.equal(j.due,due-4);
  assert(trace(s,0,'Sundsvall'));
  assert(!trace(s,0,'Sundsvall'));
  assert.equal(s.sales,0);
  pick(s,0);send(s);advance(s,5);
  assert.equal(j.stage,1);
  assert.equal(s.served,0);
  advance(s,8);
  assert.equal(j.status,'ready');
  assert.equal(j.due,due-4);
  pick(s,0);send(s);advance(s,8);
  assert.equal(s.served,1);
  assert.equal(j.log.length,2);
  assert.equal(s.collection['Timrå'],1);
});

test('sorters honour priorities, accept help, and respect capacity',()=>{
  const s=fresh(6);
  assert.equal(workers(s).length,0);
  pick(s,0);send(s);
  s.priority=3;
  const [job]=workers(s);
  const values=s.jobs.filter(j=>j.status==='waiting').map(j=>quote(s,j));
  assert.equal(quote(s,job),Math.max(...values));
  assist(s,job);assist(s,job);assist(s,job);
  advance(s,.1);
  assert.equal(job.status,'ready');
  assert.equal(workers(s).length,0);
});

test('a late shipment still completes but breaks the chain and does not unlock a depot',()=>{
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
  const opening=s.coins;
  for(let turn=0;turn<900 && !s.result;turn++) {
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
    assert(!nextShift(s,3,0,0));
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
  const {suggested}=await import('../runtime/game.js');
  const s=newGame();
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

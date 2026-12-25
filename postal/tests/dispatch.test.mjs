import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activate, advance, arrange, belt, current, focused, itinerary, loadOn, moveFirst, newGame,
  outbound, ready, restore, send, sortParcel, startShift, through, trace, undoSort,
} from '../runtime/game.js';
import { lesson } from '../runtime/depot.js';
import { desk, waypoint } from '../runtime/dispatch.js';
import { renderPage } from '../runtime/pages.js';

const depot={hub:0,mode:-1};
const restoreShift=s=>restore(JSON.parse(JSON.stringify(s)));
const sort=(s,id)=>sortParcel(s,id,current(s.jobs[id]).mode);
const btn=(action,id,label,text)=>'<button data-do="'+action+'">'+text+'</button>';
const prompt=s=>desk(s,depot,lesson(s,depot),itinerary(s),btn);

test('one chapter at a time through the first shared van, even with no clock running',()=>{
  const s=newGame(35);
  for(const [chapter,id] of [[1,0],[1,1],[2,0],[2,1],[3,1]]) {
    const next=lesson(s,depot);
    assert.deepEqual([next.chapter,next.id],[chapter,id]);
    const {header,actions}=prompt(s);
    if(chapter===1)assert.doesNotMatch(header+actions,/Tap to load|Tap a parcel/);
    if(chapter===1)sort(s,id);
    if(chapter===2)assert.equal(arrange(s,id),'');
    if(chapter===3)assert.match(actions,/Send van/);
    assert.equal(s.time,0);
    assert(!s.started);
  }
  assert.equal(lesson(s,send(s)).tracked,true);
});

test('viewing a different map parks its own load without changing a normal tap or correcting a wrong bay',()=>{
  const s=newGame(8);
  const regional=current(s.jobs[2]);
  sort(s,2);sort(s,0);sortParcel(s,1,1);
  activate(s,regional);
  arrange(s,2);arrange(s,0);
  assert.deepEqual(s.parked['0-1'],[2]);
  assert.equal(outbound(s.jobs[0]).town,'Timrå');
  activate(s,current(s.jobs[0]));
  arrange(s,1);
  assert.deepEqual(s.selected,[2,1]);
  assert.equal(outbound(s.jobs[1]).mode,1);
  assert.equal(current(s.jobs[1]).mode,0);
  assert.equal(s.errors,0);
});

test('undo restores the exact belt position and deadline and never duplicates pay or steals a staged parcel',()=>{
  const s=newGame(450);
  const ids=belt(s).map(j=>j.id);
  const due=s.jobs[0].due;
  sortParcel(s,0,2);
  assert.match(prompt(s).header,/Undo/);
  const coins=s.coins;
  assert(undoSort(s));
  assert.equal(focused(s),s.jobs[0]);
  assert.deepEqual(belt(s).map(j=>j.id),ids);
  assert.equal(outbound(s.jobs[0]),current(s.jobs[0]));
  assert(!undoSort(s));
  assert.equal(sort(s,0).amount,0);
  assert.equal(s.coins,coins);
  assert.equal(s.jobs[0].due,due);
  assert.equal(s.sortedCount,1);
  arrange(s,0);
  activate(s,current(s.jobs[2]));
  assert(!undoSort(s));
  assert.deepEqual(s.parked['0-0'],[0]);
});

test('undo cannot replace the evidence, remove a rejected answer or repay a solved case',()=>{
  const s=newGame(99);
  s.jobs[2].issue='Check required';
  sort(s,2);
  const j=s.jobs[2],i=j.caseFile.choices.indexOf(j.caseFile.target);
  trace(s,2,(i+1)%4);
  const file=structuredClone(j.caseFile),due=j.due;
  assert(undoSort(s));
  sort(s,2);
  assert.deepEqual(j.caseFile,file);
  assert.equal(j.due,due);
  assert(trace(s,2,i));
  const balance=s.coins;
  assert(undoSort(s));
  sort(s,2);
  assert.equal(j.issue,'');
  assert.equal(s.coins,balance);
  assert(!trace(s,2,i));
});

test('a late-arriving connection cannot jump the queue or displace the selected label',()=>{
  let s=newGame(9);
  sort(s,1);arrange(s,1);send(s);
  s=restoreShift(s);
  const first=focused(s).id;
  advance(s,18);
  const j=through(s);
  assert.equal(j.status,'belt');
  assert.equal(focused(s).id,first);
  sort(s,4);sort(s,3);sort(s,j.id);
  assert.deepEqual(ready(restoreShift(s)).map(j=>j.id),[4,3,j.id]);
});

test('changing the stop order reprices the trip without changing any other booking or starting the clock',()=>{
  const s=newGame(75);
  for(const id of [3,0,1]){sort(s,id);arrange(s,id);}
  const before=structuredClone(s);
  const forecast=itinerary(s);
  assert.deepEqual(s,before);
  assert.equal(forecast.extra,60);
  assert.deepEqual(forecast.stops.map(l=>[l.stop.town,l.eta,l.dueAt]),[['Timrå',5,5],['Söråker',8,13]]);
  assert.match(renderPage({s},'run'),/Make first/);
  assert(moveFirst(s,1));
  assert.equal(itinerary(s).extra,35);
  assert(!moveFirst(s,3));
  assert.deepEqual(s.parked,before.parked);
  assert(moveFirst(s,0));
  assert.equal(s.time,0);
  assert.deepEqual(send(s),forecast.trip);
  assert.equal(itinerary(s),null);
  advance(s,14);
  assert.equal(s.bonuses,60);
});

test('pickup preview accounts for returning to the hub, turbo, late stops and wrong shipments',()=>{
  const s=newGame(0);
  sort(s,0);sort(s,1);
  arrange(s,0);arrange(s,1);
  s.jobs[1].due=9;
  assert(itinerary(s).stops[1].late);
  assert.equal(itinerary(s).extra,35);
  s.boost=true;
  assert(!itinerary(s).stops[1].late);
  assert.equal(itinerary(s).extra,60);
  loadOn(s,0,1);
  assert.equal(itinerary(s).extra,0);
  assert.equal(itinerary(s).stops[0].stop.town,'Östersund');
});

test('the idle desk tracks the next real stop, then the return that completes the pickup',()=>{
  const s=newGame(9);
  sort(s,0);sort(s,1);arrange(s,0);arrange(s,1);
  const trip=send(s);
  assert.equal(waypoint(s,trip).town,'Timrå');
  advance(s,5);
  assert.equal(waypoint(s,trip).town,'Söråker');
  advance(s,3);
  assert.equal(waypoint(s,trip).town,'Sundsvall');
});

test('first-shift time allowance is scoped to the rest of the standard opening shift',()=>{
  const s=newGame(2);
  assert.deepEqual([0,1,2,4].map(i=>s.jobs[i].window),[56,139,113,90]);
  assert.equal(startShift({...s,rush:true}).jobs[4].window,37);
  assert.equal(startShift({...s,day:2}).jobs[0].window,44);
  assert.equal(restoreShift(s).jobs[4].window,90);
});

test('trying to add a crate to a full parked van leaves the active truck untouched',()=>{
  const s=newGame(7);
  for(const id of [0,1,2]){sort(s,id);arrange(s,id);}
  sortParcel(s,3,0);
  const before=structuredClone(s);
  assert.equal(arrange(s,3),'No room');
  assert.deepEqual(s,before);
});

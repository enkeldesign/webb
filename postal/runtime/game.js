import { carriers, counties, link, modes, points } from './atlas.js';

export const upgrades = {
  racks: { name:'Roof racks', desc:'One more slot on every van.', prices:[850] },
  motor: { name:'Powertrain', desc:'Cut all travel times by 8% per level.', prices:[600,1600,3200] },
  sort: { name:'Roller belts', desc:'Sort parcels 22% faster per level.', prices:[440,1200,2600] },
  staff: { name:'Extra hands', desc:'A second sorter for the whole network.', prices:[2200] },
  vans: { name:'Third van', desc:'Add another local route at once.', prices:[3800] },
  hangar: { name:'Second hangar', desc:'An extra plane and jet for simultaneous flights.', prices:[4600] },
  freight: { name:'Haulage yard', desc:'Keep two regional trucks on the road.', prices:[2900] },
  express: { name:'Transfer chute', desc:'Automatically sort arriving connections in 1.5s, even with a full belt.', prices:[6500] },
  chill: { name:'Thermal bags', desc:'Extend deadlines by 3s per level.', prices:[1000,2500,4800] },
};
export const conditions = [
  ['Clear skies','Normal service across the network.'],
  ['Flower market','Brung and Frost pay 25% more.'],
  ['Roadworks','The striped road is 3 seconds slower.'],
  ['Tailwind','All flights are 25% faster.'],
  ['Express rush','More DLH express orders. All pay 15% extra.'],
  ['Double stamps','Carrier progress doubles on every punctual handoff.'],
];
const round = x => Math.round(x*100)/100;
function random(s,n) {
  s.seed = (Math.imul(s.seed,1664525)+1013904223) >>> 0;
  return Math.floor(s.seed / 4294967296*n);
}

export function newGame(seed = Date.now()) {
  const s = {
    version:1, seed:seed>>>0, coins:150, stars:0, home:0, day:1, world:0, partner:0,
    owned:[0], collection:{}, best:{}, counts:carriers.map(()=>0),
    levels:Object.fromEntries(Object.keys(upgrades).map(k=>[k,0])),
    total:0, record:0, priority:0, rush:false, seals:[],
  };
  return startShift(s);
}

export const current = job => job.path[job.stage];
export const finalStop = job => job.path.at(-1).town;
export const frameKey = f => f.hub + '-' + f.mode;
export const ready = s => s.jobs.filter(j=>j.status==='ready');
export const slotCount = jobs => jobs.reduce((n,j)=>n+j.size,0);
export const capacity = (s,mode) => modes[mode].seats + (mode===0?s.levels.racks:0);
export const limit = (s,mode) => mode===0 ? 2+s.levels.vans : 1+(mode===1?s.levels.freight:s.levels.hangar);
export const free = (s,mode) => limit(s,mode)-s.flights.filter(f=>f.mode===mode).length;
export const rank = count => Math.min(5,Math.floor(Math.sqrt(count/6)));
export const dueIn = (s,j) => Math.ceil((j.due ?? s.time+j.window)-s.time);
export const goal = s => Math.ceil(s.jobs.length * .75);
export const load = s => s.selected.map(id=>s.jobs[id]);
export const roadworks = (s,f) => s.weather===2 && f.mode<2 ? (s.day+f.hub)%6 : -1;
export const partnerGoal = s => Math.max(2,Math.floor(s.jobs.length/5));

function makeJob(s,id) {
  const first = s.day===1;
  const intro = first && id<4;
  const story = s.day===3 && id===0;
  const hub = story ? 7 : s.home;
  const chance = random(s,100);
  let mode = 0;
  if (s.day>=2 && (chance<34 || id===2)) mode=1;
  if (s.day>=3 && ((chance>=34 && chance<55) || id===1)) mode=2;
  if (s.day>=4 && ((chance>=55 && chance<72) || id===3)) mode=3;
  if (id===0) mode=story ? 2 : 0;
  if (id===2 && s.day>=2) mode=1;
  let point = intro ? [1,2,3,5][id] : random(s,6);
  // Avoid starving a collection of its final postmark. Prefer an unvisited
  // stop on the first regular departure for each map.
  if (!intro && !story && !s.jobs.some(j=>current(j).mode===mode)) {
    const fresh=points(s,hub,mode).map((town,i)=>s.collection[town]?-1:i).filter(i=>i>=0);
    if(fresh.length) point=fresh[random(s,fresh.length)];
  }
  if (story) point=points(s,hub,2).indexOf('Sundsvall');
  const path = [link(s,hub,mode,point)];
  // Some parcels go straight to the terminal. Others have a second or
  // third waybill, which stays with this job through every handoff.
  if (mode===1 || mode===2) {
    let next = path[0].to;
    if (mode===2 && s.day>=5 && random(s,4)===0) {
      path.push(link(s,next,1,random(s,6)));
      next=path.at(-1).to;
    }
    if (story || id===2 || random(s,100)<61) path.push(link(s,next,0,story?1:random(s,6)));
  }
  let brand = random(s,first ? 4 : 6);
  if (id%5===0) brand=s.partner;
  else if (s.weather===4 && random(s,4)===0) brand=1;
  if (intro) brand=id;
  if (story) brand=5;
  const issue = story || (s.day>1 && (id===5 || (id>6 && random(s,10)===0)));
  const base = (brand===1 ? 24 : brand===4 ? 29 : 38) + (first?10:0) - Math.min(11,Math.max(0,s.day-2)*1.5);
  const window = (s.rush ? Math.ceil(base*.52)+10*(path.length-1) : Math.ceil(base)+16*(path.length-1))
    + s.levels.chill*3;
  const job = {
    id, path, brand, size:brand===3?2:1, stage:0, status:'waiting',
    from:story?'Chicago':counties[hub].towns[(point+3)%6],
    cargo:story?'Lost birthday gift':brand===0?counties[hub].cargo:carriers[brand].goods,
    issue:issue ? (story?'Missing scan':id%2?'Wrong cage':'Torn label') : '',
    mistake:false, log:[], window, due:null, sorted:0, payout:0,
  };
  if (id<4) makeReady(s,job);
  return job;
}

function makeReady(s,job) {
  job.status='ready';
  if (job.due===null) job.due=round(s.time+job.window);
}

export function startShift(s) {
  const n = Math.min(26, 10 + (s.day-1)*2);
  Object.assign(s,{
    started:false, result:null, time:0, flights:[], selected:[], boost:false, charge:0,
    streak:0, longest:0, sales:0, onTime:0, served:0, bonuses:0, newHubs:[],
    weather:s.day===1?0:s.day===2?2:s.day===3?3:random(s,conditions.length),
    jobs:[], runs:0, helped:0, partnerCount:0, contractPaid:false,
  });
  for(let i=0;i<n;i++) s.jobs.push(makeJob(s,i));
  return s;
}

export function nextShift(s,home,world,partner,rush=false) {
  if (!s.result || !s.owned.includes(home) || !Number.isInteger(world) || world<0 || world>=6 || !carriers[partner]) return false;
  Object.assign(s,{home,world,partner,rush:Boolean(rush),day:s.day+1});
  startShift(s);
  return true;
}

export function buy(s,key) {
  const price = upgrades[key]?.prices[s.levels[key]];
  if (!price || price>s.coins) return false;
  s.coins-=price;
  s.levels[key]++;
  if (key==='chill') for(const j of s.jobs) {
    if(j.status==='done') continue;
    if(j.due!==null) j.due+=3;
    j.window+=3;
  }
  return true;
}

// Dispatch decisions use the exact same road graph as the moving vehicles.
// Adjacent towns share a bypass. For opposite towns, cut across the hub.
export function edgeTime(s,frame,a,b,boost=false) {
  const works = roadworks(s,frame);
  const base = (a===6 || b===6) ? 3.4+((frame.hub+Math.min(a,b)*7)%5)*.37 : 3.05;
  const slow = (a===6 || b===6) && (a===works || b===works);
  return round((base+(slow?3:0)) * [1,1.14,1.18,1.35][frame.mode] *
    (s.weather===3 && frame.mode>1?.75:1) * (1-s.levels.motor*.08) * (boost?.5:1));
}

function walk(s,frame,a,b,boost) {
  if (a===b) return [b];
  if(a===6 || b===6) return [b];
  const d=(b-a+6)%6, dir=d<=3?1:-1;
  const along=Array.from({length:Math.min(d,6-d)},(_,i)=>(a+6+(i+1)*dir)%6);
  const viaHub=edgeTime(s,frame,a,6,boost)+edgeTime(s,frame,6,b,boost);
  return along.length*edgeTime(s,frame,0,1,boost) <= viaHub ? along : [6,b];
}

export function quote(s,j) {
  const type = current(j).mode;
  const event = s.weather===4?1.15:s.weather===1 && [2,4].includes(j.brand)?1.25:1;
  return Math.round([55,75,60,115,65,56][j.brand] * modes[type].rate * event * (1+rank(s.counts[j.brand])*.05));
}

export function toggle(s,id) {
  const job=s.jobs[id];
  if (!job || job.status!=='ready' || s.result) return 'Unavailable';
  if (job.issue) return 'Trace parcel';
  if(s.selected.includes(id)) {
    s.selected.splice(s.selected.indexOf(id),1);
    return '';
  }
  const onboard=load(s), dest=current(job);
  if (onboard.length && frameKey(current(onboard[0]))!==frameKey(dest)) return 'Different route';
  if (slotCount(onboard)+job.size>capacity(s,dest.mode)) return 'No room';
  s.selected.push(id);
  return '';
}

export function plan(s) {
  const jobs=load(s);
  if(!jobs.length) return null;
  const {mode,hub}=current(jobs[0]);
  const full=slotCount(jobs)===capacity(s,mode);
  const f={mode,hub,full,legs:[],depart:s.time,boost:s.boost,run:s.runs+1};
  let from=6,t=s.time;
  for (const [index,job] of [...jobs,null].entries()) {
    const destination=job?current(job).point:6;
    for(const to of walk(s,f,from,destination,f.boost)) {
      const start=t;
      t=round(t+(to===from?.32:edgeTime(s,f,from,to,f.boost)));
      f.legs.push({from,to,start,end:t});
      from=to;
    }
    if(!job) break;
    const leg=f.legs.at(-1);
    const nearby=jobs.some(other=>other!==job && [1,5].includes((current(other).point-destination+6)%6));
    const extra = [full?15:0,index===0?25:0,nearby?25:0,0,t-f.depart<=6?35:0,new Set(jobs.map(j=>j.brand)).size>=3?40:0][job.brand];
    const late=t>job.due;
    Object.assign(leg,{id:job.id,late,extra:extra+(full?10:0),price:quote(s,job)});
  }
  f.end=t;
  return f;
}

export function send(s) {
  const f=plan(s);
  if (!f || free(s,f.mode)<1 || s.result) return null;
  for(const job of load(s)) job.status='moving';
  s.started=true;
  s.flights.push(f);
  s.runs++;
  if (s.boost) s.charge=0;
  s.boost=false;
  s.selected=[];
  return f;
}

// A driver can spend a full charge on a vehicle already out. Split the
// active leg at its current fraction so the vehicle never jumps backwards.
export function accelerate(s,run) {
  const f=s.flights.find(f=>f.run===run);
  if(!f || f.boost || s.charge!==3 || s.result) return false;
  f.boost=true;
  s.charge=0;
  s.boost=false;
  for(const leg of f.legs) {
    if(leg.end<=s.time) continue;
    leg.start=(leg.start+s.time)/2;
    leg.end=(leg.end+s.time)/2;
  }
  f.end=f.legs.at(-1).end;
  return true;
}

export function trace(s,id,town) {
  const j=s.jobs[id];
  if(!j?.issue || j.status!=='ready') return false;
  if (town!==current(j).town) {
    if(!j.mistake) j.due-=4;
    j.mistake=true;
    return false;
  }
  j.issue='';
  s.helped++;
  if(!j.mistake) { s.coins+=35; s.sales+=35; }
  return true;
}

const sortTime = (s,j) => (j.size===2?3.6:2.55)/(1+s.levels.sort*.22);
export function workers(s) {
  const key = j => [j.due ?? s.time+j.window, j.stage?-10:j.window, j.brand===1?-10:j.window, -quote(s,j)][s.priority];
  const queue=s.jobs.filter(j=>j.status==='waiting' && !(j.stage && s.levels.express)).sort((a,b)=>key(a)-key(b)||a.id-b.id);
  const vacancies=Math.max(0,4-ready(s).length);
  // A transfer can never be stuck behind a full intake belt for a different depot.
  return queue.filter((j,i)=>i<vacancies || j.stage).slice(0,1+s.levels.staff);
}
export const assist = (s,j) => {
  if(s.started && j?.status==='waiting') j.sorted=Math.min(.99,j.sorted+.34);
};

function arrive(s,f,leg,events) {
  leg.done=true;
  const j=s.jobs[leg.id];
  const frame=current(j), ok=leg.end<=j.due;
  const last=j.stage===j.path.length-1;
  if (j.brand===4) leg.extra=(leg.end-f.depart<=6?35:0)+(f.full?10:0);
  const amount=ok ? Math.round((leg.price + leg.extra + Math.min(5,s.streak)*3)*(s.rush?1.6:1)) : Math.ceil(leg.price/3);
  s.coins+=amount;
  s.sales+=amount;
  j.payout+=amount;
  s.streak=ok?s.streak+1:0;
  s.longest=Math.max(s.longest,s.streak);
  s.record=Math.max(s.record,s.streak);
  if(ok) {
    s.charge=Math.min(3,s.charge+1);
    s.collection[frame.town]=(s.collection[frame.town]||0)+1;
    s.counts[j.brand]+=s.weather===5?2:1;
    s.bonuses+=leg.extra;
    if(frame.to>=0 && !s.owned.includes(frame.to)) {
      s.owned.push(frame.to);
      s.newHubs.push(frame.to);
    }
  }
  const event={type:'drop',frame,amount,ok,last,id:j.id};
  events.push(event);
  j.log.push({at:leg.end,amount,ok});
  if(!last) {
    j.stage++;
    j.status='waiting';
    j.sorted=0;
    return;
  }
  j.status='done';
  s.served++;
  s.total++;
  if (ok) {
    s.onTime++;
    if (j.brand===s.partner) {
      s.partnerCount++;
      if (!s.contractPaid && s.partnerCount>=partnerGoal(s)) {
        s.contractPaid=true;
        s.coins+=150;
        s.sales+=150;
        event.contract=true;
      }
    }
  }
}

function finish(s) {
  const medals=1+Number(s.onTime>=goal(s))+Number(s.onTime===s.jobs.length);
  const seal=medals===3 && s.rush && !s.seals.includes(s.home);
  if(seal)s.seals.push(s.home);
  const reward=medals*100+(seal?500:0);
  const key=s.home;
  s.best[key]=Math.max(s.best[key]||0,medals);
  s.stars+=medals;
  s.coins+=reward;
  s.result={medals,reward,seal};
}

// Advance only while playing. Fixed substeps keep overlapping drops, staff
// and transfer clocks in chronological order across different frame rates.
export function advance(s,seconds) {
  const events=[];
  if(!s.started || s.result || !Number.isFinite(seconds)) return events;
  while(seconds>1e-7 && !s.result) {
    const dt=Math.min(.1,seconds);
    seconds-=dt;
    s.time=Math.round((s.time+dt)*1e6)/1e6;
    const team=workers(s);
    if(s.levels.express) team.push(...s.jobs.filter(j=>j.status==='waiting' && j.stage));
    for (const job of team) {
      job.sorted+=dt/(job.stage && s.levels.express ? 1.5 : sortTime(s,job));
      if(job.sorted>=.999999) {
        makeReady(s,job);
        events.push({type:'ready',id:job.id});
      }
    }
    const drops=[];
    for(const f of s.flights) for(const leg of f.legs) {
      if(leg.id!==undefined && !leg.done && leg.end<=s.time) drops.push({f,leg});
    }
    drops.sort((a,b)=>a.leg.end-b.leg.end);
    for(const {f,leg} of drops) arrive(s,f,leg,events);
    s.flights=s.flights.filter(f=>f.end>s.time);
    if(s.served===s.jobs.length) finish(s);
  }
  return events;
}

// Quick load helps a busy dispatcher without committing the departure. Give
// urgency precedence, then fill the same vehicle with the closest stops.
export function suggested(s,frame) {
  const options=ready(s).filter(j=>!j.issue).sort((a,b)=>a.due-b.due);
  const local=j=>frameKey(current(j))===frameKey(frame);
  const idle=j=>free(s,current(j).mode)>0;
  const first=options.find(j=>local(j)&&idle(j))??options.find(idle)??options.find(local)??options[0];
  if(!first)return [];
  const f=current(first), picked=[first];
  const nearby=j=>Math.min(Math.abs(f.point-current(j).point),6-Math.abs(f.point-current(j).point));
  const others=options.filter(j=>j!==first && frameKey(f)===frameKey(current(j)));
  for(const j of others.sort((a,b)=>nearby(a)-nearby(b)||a.due-b.due)){
    if(slotCount(picked)+j.size<=capacity(s,f.mode)) picked.push(j);
  }
  return picked;
}

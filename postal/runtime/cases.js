// Case evidence and choice order live on the shipment. Reopening a case or
// restoring a career must never change its answer or erase rejected options.
const digits=n=>String(n).padStart(2,'0');
const time=t=>digits(Math.floor(t/60)%24)+':'+digits(t%60);
const kg=t=>(t/10).toFixed(1)+' kg';

const reports={
  label(random) {
    const a=1+random(8), b=random(10), c=random(9), weight=12+random(68);
    const bag=(mid,end,w)=>'Bag '+a+mid+end+' · '+kg(w);
    const other=(b+1+random(8))%10;
    const target=bag(b,c,weight);
    return {
      title:'Torn label', prompt:'Which bag belongs on the route?',
      evidence:[['Label fragment',a+' ? '+c],['Intake scale',kg(weight)]],
      clue:'The middle digit is gone. Check both the label and the weight.',
      hint:'Ignore the middle digit. Two bags match the ends, but only one has the right weight.',
      target, choices:[target,bag(other,c,weight+2),bag(b,c+1,weight),bag(other,c+1,weight+2)]
    };
  },
  departure(random) {
    const arrival=60*(6+random(14))+random(60), unload=4+random(9);
    const ready=arrival+unload, next=ready+random(4);
    return {
      title:'Missed connection', prompt:'Which departure should take it?',
      evidence:[['Arrived',time(arrival)],['Unloading',unload+' min']],
      clue:'Choose the earliest departure the parcel can make. It can leave the minute unloading ends.',
      hint:'It is ready at '+time(ready)+'. Find the first departure at or after that time.',
      target:time(next), choices:[next,ready-1,arrival-2,next+3+random(7)].map(time)
    };
  },
  cages(random) {
    const neighbour=2+random(2),side=random(2)?1:-1;
    const closed=neighbour-side, label=i=>'Cage '+i;
    return {
      title:'Wrong cage', prompt:'Which cage should the driver open?',
      evidence:[['Camera', 'Beside '+neighbour],['Empty',label(closed)]],
      clue:'Cages 1 to 4 are in a row. The camera caught the parcel in a cage right next to cage '+neighbour+'.',
      hint:'Only cages '+(neighbour-1)+' and '+(neighbour+1)+' are next to it. One is empty.',
      target:label(neighbour+side),choices:[1,2,3,4].map(label)
    };
  },
  trail(random) {
    const [a,b,c,d]=shuffle(['A','B','C','D'],random), t=360+random(840);
    const bin=x=>'Bin '+x;
    const paths=[
      [[a,b],[b,c],[b,d]],
      [[b,c],[a,d],[d,b]],
      [[a,b],[c,a],[b,d]],
      [[b,c],[d,b],[a,c]],
      [[a,b],[b,c],[c,d]]
    ];
    const moves=paths[random(paths.length)];
    let location=a;
    const evidence=[[time(t),'Into '+a]];
    for(const [i,[from,to]] of moves.entries()) {
      if(location===from)location=to;
      evidence.push([time(t+2+i*3),from+' → '+to]);
    }
    const first=moves.find(([from])=>from===a);
    return {
      title:'Missing scan',prompt:'Where is the parcel now?',
      evidence,
      clue:'Each entry moves everything in the first bin at that time. Follow the parcel in time order.',
      hint:'Start in '+a+'. The first move takes it to '+first[1]+'. Only follow moves from its current bin.',
      target:bin(location),choices:[a,b,c,d].map(bin)
    };
  },
  freight(random) {
    const other=11+random(38), val=21+random(58), box=2+random(6);
    return {
      title:'Mixed freight',prompt:'Which loose parcel is missing its label?',
      evidence:[['Full crate',kg(val+other+box)],['Empty crate',kg(box)],['Other parcel',kg(other)]],
      clue:'The full crate held two parcels. One still has its label.',
      hint:'The two parcels together weighed '+kg(val+other)+'. Subtract the known parcel.',
      target:kg(val),choices:[val,val+box,val+other,val-1-random(4)].map(kg)
    };
  },
  seal(random) {
    const start=random(7), first=34+random(43);
    const step=(1+random(5))*(random(2)?1:-1), gap=1+random(2);
    const number=n=>'Seal '+(first+n*step);
    const van=n=>'Van '+(start+n+1);
    return {
      title:'Broken seal',prompt:'Which seal was on '+van(gap)+'?',
      evidence:[0,1,2,3].map(i=>[van(i),gap===i?'?':number(i)]),
      clue:'The seal numbers change by the same amount from one van to the next.',
      hint:'The numbers go '+(step>0?'up':'down')+' by '+Math.abs(step)+' each time. Start at '+number(gap-1)+'.',
      target:number(gap),choices:[number(gap),number(gap-3),number(gap+3),number(gap+4)]
    };
  }
};
export const caseTypes=Object.keys(reports);

function shuffle(items,random) {
  const values=items.slice();
  for(let i=values.length-1;i>0;i--) {
    const j=random(i+1);
    [values[i],values[j]]=[values[j],values[i]];
  }
  return values;
}

export function assignCase(s,j) {
  if(j.caseFile)return;
  // A separate draw pile keeps cases varied across days without re-rolling
  // tomorrow's cargo in response to a wrong delivery.
  s.caseSeed??=s.seed;
  const random=n=>{
    s.caseSeed=(Math.imul(s.caseSeed,1664525)+1013904223)>>>0;
    return Math.floor(s.caseSeed/4294967296*n);
  };
  if(!s.caseDeck?.length) {
    s.caseDeck=shuffle(caseTypes,random);
    if(s.caseDeck.at(-1)===s.lastCase)s.caseDeck.unshift(s.caseDeck.pop());
  }
  const type=s.lastCase=s.caseDeck.pop();
  const report=reports[type](random);
  const choices=shuffle(report.choices,random);
  j.caseFile={...report,type,choices,rejected:[]};
  j.issue=report.title;
}

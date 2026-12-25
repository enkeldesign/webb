import { kit } from './art.js';
import { counties } from './atlas.js';
import { outbound, frameKey, plan, roadworks, workers } from './game.js';

const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
function randomStream(seed) {
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}
const ring=[[0,1],[1,2],[2,3],[3,4],[4,5],[5,0]];
const edges=[...ring,...ring.map(([i])=>[6,i])];
function layout(width,height,field) {
  const {x,y,width:w,height:h}=field;
  const k=clamp(Math.min(w/710,h/465),Math.min(.68,h/305),1.58);
  const pts=[[.17,.251],[.476,.115],[.82,.238],[.831,.702],[.53,.877],[.177,.728],[.483,.494]]
    .map(([a,b])=>[x+a*w,y+b*h]);
  // One canonical curve per road. Routes can follow it in either direction.
  function between(a,b,t) {
    if (a>b) return between(b,a,1-t);
    const [x0,y0]=pts[a], [x1,y1]=pts[b];
    const bend=(a===0||a===3||a===5?1:-1)*k;
    const wave=Math.sin(t*Math.PI*2)*bend*Math.min(11,Math.hypot(x1-x0,y1-y0)/(k*14));
    const cross=Math.sin(t*Math.PI)*(b===6?8:15)*bend;
    return [x0+(x1-x0)*t+(Math.abs(y1-y0)>55?wave+cross:0), y0+(y1-y0)*t+wave-cross*.67];
  }
  function road(c,a,b) {
    c.beginPath(); c.moveTo(...pts[a]);
    for(let i=1;i<=38;i++) c.lineTo(...between(a,b,i/38));
  }
  return {width,height,x,y,w,h,k,pts,between,road};
}

// Planes use an ocean chart. These are schematic destinations just like
// the six stops on a road map, with a different coastline for each circuit.
function flightChart(c,g,s,frame) {
  const {width:W,height:H,k,pts,road}=g;
  const {ellipse,box,line,poly,gradient,pine,rock,bush,house,depot,plane,at}=kit(c);
  const world=frame.mode===3?s.world:-1;
  const r=randomStream(76543+frame.hub*47+world*79);
  box(gradient(0,H,'#409bbe','#63ced1','#3994bd'),0,0,W,H);
  for(let n=0;n<1500;n++) {
    const x=r()*W,y=r()*H;
    ellipse(n%5?'#edffff42':'#12779922',x,y,(2+r()*9)*k,k*.75);
  }
  function island(x,y,w,h,tone) {
    const edge=Array.from({length:29},(_,i)=>{
      const a=i/29*Math.PI*2;
      return [(1+r()*.13)*Math.sin(a),(1+r()*.28)*Math.cos(a)];
    });
    for(const [color,factor,yoff] of [['#359db4',1.22,5],['#92e2da',1.16,2],['#fff2c4',1.07,1],['#eec174',1.02,1],[tone,1,-1]]) {
      poly(color,...edge.flatMap(([dx,dy])=>[x+dx*factor*w,y+dy*factor*h+k*yoff]));
    }
  }
  const tone=['#a3cb58','#a6cf5b','#9fc67e','#eacc75','#82c653','#69bd72'][world]||'#98c758';
  for(let j=0;j<20;j++) {
    const x=r()*W,y=r()*H;
    if(pts.some(([a,b])=>Math.hypot(a-x,b-y)<110*k))continue;
    const sc=k*(.45+r()*.8);
    island(x,y,18*sc,10*sc,tone);
    if(j%2) rock(x,y,sc);else bush(x,y,sc);
  }
  for(const [a,b] of edges) {
    road(c,a,b);c.setLineDash([6*k,7*k]);c.lineWidth=4*k;c.strokeStyle='#13709666';c.stroke();
    c.strokeStyle='#fffef1';c.lineWidth=2*k;c.stroke();c.setLineDash([]);
  }
  for(const [i,[x,y]] of pts.entries()) {
    if(i===6) {
      island(x,y,78*k,39*k,'#90ca64');
      at(x,y,k,()=>{
        box('#586570',-66,-5,130,19,5);
        for(let l=-58;l<64;l+=14)box('#fffad6',l,5,7,2);
      });
      depot(x,y,k*.92);plane(x+44*k,y+6*k,k,0);
      continue;
    }
    const cold=world<0 && (i+frame.hub)%4===1;
    island(x,y,52*k,27*k,cold?'#e4f9ff':tone);
    at(x,y,k,()=>{
      for(let j=-1;j<2;j++) {
        const height=26+Math.round(r()*28),xx=13*j-8;
        box(['#577592','#447d94','#7f9aa4'][j+1],xx,-height,16,height);
        box('#f5f2d4',xx,-height,16,3);
        box('#19395844',xx+12,-height+3,4,height-3);
        for(let y=-height+6;y<-4;y+=6)for(let l=0;l<2;l++)box(r()<.25?'#ffd95a':'#cdebeb',xx+2+l*5,y,3,3);
      }
      if(world<3){
        pine(-31,0,1.14,1,cold);pine(32,0,.92,0,cold);
      }else{
        for(const z of [-32,32]){
          line('#97613e',3,z,0,z-2,-14,z,-24);
          for(const d of [-1,1]){
            poly('#36894d',z,-24,z+11*d,-22,z+14*d,-13,z+6*d,-19);
            poly('#65b740',z,-24,z+5*d,-31,z+13*d,-32,z+6*d,-27);
          }
        }
      }
      house(-13,6,.83,2,true,cold);house(15,4,.86,i%4,false,cold);
      bush(33,6,.7);
    });
  }
  return null;
}

function paint(c,g,s,frame) {
  const {width:W,height:H,x:X,y:Y,w,h,k,pts,road}=g;
  const {ellipse,box,line,poly,gradient,pine,rock,bush,house,lighthouse,depot,van}=kit(c);
  const r=randomStream(12042+frame.hub*47+frame.mode*519);
  const terrain=counties[frame.hub].terrain;
  const snow=terrain==='snow', farm=terrain==='farm';
  const alpine=terrain==='alpine'||snow;
  const palette=snow?['#deeff7','#f7fcff','#cee6f2']:farm?['#acca54','#cde56c','#99c85a']:['#7cbe59','#abda68','#8bc853'];
  const sea=terrain==='isles'||terrain==='coast';
  const quay=(y)=>X+w*(.945+.041*Math.sin((y-Y)/h*14+1)+.022*Math.cos((y-Y)/h*21)+.012*Math.sin(y*.08));
  const river=(y)=>X+w*(.698+.044*Math.sin((y-Y)/h*7-.85)+.019*Math.sin(y/(k*31)));
  const left=(y)=>X+w*(.046+.039*Math.cos((y-Y)/h*13)+.012*Math.sin(y/(k*17)));
  const inlet=terrain==='isles';
  const creek=!farm;
  const wet=(x,y)=> (sea && x>quay(y)) || (inlet && x<left(y)) || (creek && Math.abs(x-river(y))<(inlet?.045:.024)*w);
  // A clearance buffer for each road keeps new trees and buildings off the tarmac.
  const buffer=document.createElement('canvas');
  buffer.width=W;buffer.height=H;
  const b=buffer.getContext('2d');
  b.lineCap='round'; b.lineWidth=32*k;
  for(const edge of edges) {road(b,...edge); b.stroke();}
  for(let i=0;i<7;i++) {
    b.beginPath(); b.ellipse(...pts[i],(i===6?71:48)*k,(i===6?53:42)*k,0,0,Math.PI*2);b.fill();
  }
  const pixels=b.getImageData(0,0,W,H).data;
  const near=(x,y)=>pixels[((y|0)*W+(x|0))*4+3]>0;
  box(gradient(0,H,...palette),0,0,W,H);
  for(let i=0;i<260;i++) {
    const x=r()*W,y=r()*H,L=(12+r()*89)*k;
    ellipse(r()>.55?'#3b932411':'#fff88517',x,y,L,L*(.23+.6*r()));
  }
  // Patchwork fields with alternating crop rows and hedges.
  const plots=[];
  function field(x,y,scale,hay) {
    plots.push({x,y,scale});
    const a=scale*75,b=scale*44;
    for(const [color,off] of [['#658f36',3],[hay?'#f7cb52':'#9bbc3a',0]])
      poly(color,x-a,y+off,x,y-b+off,x+a,y+off,x,y+b+off);
    for(let t=.06;t<1;t+=.095) line(hay?'#e7a93c':'#80aa38',scale*3,x-a+a*t,y+b*t,x+a*t,y-b+b*t);
    for(let t=0;t<=1;t+=.25) {
      const px=x-a*t,py=y+b*(1-t);
      box('#967741',px,py-6*k,2*k,7*k);
    }
    line('#f4dfa0',1.8*k,x,y+b-4*k,x-a,y-4*k);
  }
  if(!snow) {
    field(X+w*.318,Y+h*.50,k*.89,true); field(X+w*.07,Y+h*.88,k*.74,false);
    field(X+w*.575,Y+h*.24,k*.65,farm);
    if(farm) {field(X+w*.88,Y+h*.46,k*1.1,true);field(X+w*.3,Y+h*.08,k*1.25,false);}
  }
  for(let i=0;i<3000;i++) {
    const x=r()*W, y=r()*H;
    if(i%13===0) {
      ellipse('#538e3540',x,y,3*k,1.6*k);
      ellipse(i%2?'#fff5b0':'#ffce44',x-k,y-k,1.65*k);
      ellipse('#ffffdd',x+2*k,y-2*k,k);
    } else if (i%4===0) {
      line('#468e3444',1.2*k,x-k,y-k*2,x,y,x+2*k,y-3*k);
    } else ellipse(i%2?'#47852d1c':'#ffffa15e',x,y,k*(r()*3+1),k*.86);
  }
  const water=gradient(0,H,'#419fc5','#52cbd6','#39aed2','#339fce');
  const shore=[
    ['#629940',8],['#e1bd6c',6],['#ffe29a',5],['#fff3c0',3],['#9ee3d6',2],['#62d4d1',0],[water,-4]
  ];
  c.lineJoin='round';
  for(const [color,pad] of shore) {
    const shift=pad*k;
    const path=(fn,offset,side)=>{
      c.fillStyle=color; c.beginPath();
      c.moveTo(side,-10);
      for(let y=-10;y<H+12;y+=6) c.lineTo(fn(y)+offset,y);
      c.lineTo(side,H+15); c.fill();
    };
    if(sea) path(quay,-shift,W);
    if(inlet) path(left,shift,0);
    if(creek) {
      c.strokeStyle=color; c.lineWidth=(inlet?.09:.048)*w+2*shift; c.beginPath();
      for(let y=-10;y<H+12;y+=5) c.lineTo(river(y),y);
      c.stroke();
    }
  }
  for(let i=0;i<2200;i++) {
    const x=r()*W,y=r()*H;
    if(wet(x,y)) ellipse(i%3?'#d7ffff5f':'#0f7abb33',x,y,r()*7*k,.8*k);
  }
  function mountain(x,y,size) {
    const q=size*k;
    ellipse('#24674238',x,y,q*.94,q*.26);
    poly('#8aa294',x-q,y,x,y-1.18*q,x+q*.85,y,x+q*.22,y+q*.16);
    poly('#637e82',x,y-1.18*q,x+q*.85,y,x+q*.22,y+q*.16,x-.14*q,y-q*.21);
    poly('#b6c09f',x-q,y,x,y-1.18*q,x-.48*q,y-.22*q);
    poly('#f5fff9',x-.49*q,y-.60*q,x,y-1.18*q,x+.39*q,y-.65*q,x+.14*q,y-.76*q,x,y-.58*q,x-.16*q,y-.76*q);
  }
  if(!inlet) {
    mountain(X+.05*w,Y+.13*h,63);mountain(X+.11*w,Y+.11*h,41);
    if(alpine) for(let j=0;j<6;j++) mountain(X+w*(.16+.12*j),Y-.03*h,r()*50+52);
  }
  if(sea) {
    const x=quay(Y+h*.5)+k*5,y=Y+h*.5;
    ellipse('#fbefbd',x,y,21*k,10*k);ellipse('#8cbf56',x,y-k*2,19*k,9*k);
    lighthouse(x,y,k*.86);
    rock(x-13*k,y+3*k,.8*k);
  }
  // Water crossings use planked causeways.
  function stroke(color,size) { c.strokeStyle=color; c.lineWidth=size*k; c.stroke(); }
  c.lineCap=c.lineJoin='round';
  for(const [color,size] of [['#3f743f4d',19],['#bc975a',15],['#fff0c4',13],['#f5cb86',10.8]]) {
    for(const edge of edges) {road(c,...edge);stroke(color,size);}
  }
  for (const [a,b] of edges) {
    road(c,a,b); c.setLineDash([6*k,6*k]);stroke('#fff3b7',1.6);c.setLineDash([]);
    if(!creek) continue;
    const isBridge=t=>{ const [x,y]=g.between(a,b,t);return Math.abs(x-river(y))<w*(inlet?.045:.024)+7*k; };
    const path=Array.from({length:101},(_,i)=>i/100).filter(isBridge);
    if(!path.length)continue;
    c.beginPath();
    for(const t of path)c.lineTo(...g.between(a,b,t));
    c.lineCap='butt';
    stroke('#815338',17);stroke('#ffd98a',14);stroke('#c78b50',11.5);
    c.setLineDash([1.5*k,4*k]);stroke('#edb672',11);c.setLineDash([]);c.lineCap='round';
    for(const t of [path[0],path.at(-1)]) {
      const [x,y]=g.between(a,b,t);
      for(const d of [-1,1]) {
        box('#8d6039',x-1.5*k,y+d*7*k-4*k,3*k,6*k);
        ellipse('#ffdea1',x,y+d*7*k-4*k,2.2*k,k);
      }
    }
  }
  const work=roadworks(s,frame);
  if(work>=0) {
    road(c,6,work); c.setLineDash([5*k,7*k]);stroke('#e67126',6);c.setLineDash([]);
  }

  const props=[];
  const place=(y,draw)=>props.push({y,draw});
  for(let j=0;j<Math.ceil(W*H/(k*k*5000));j++) {
    const a=r()*W,d=r()*H;
    const density=farm?6:13;
    for(let i=0;i<density;i++) {
      const x=a+(r()-.5)*k*82,y=d+(r()-.5)*k*64;
      const size=(.58+.8*r())*k;
      if(plots.some(p=>Math.abs(p.x-x)+1.55*Math.abs(p.y-y)<p.scale*77))continue;
      if(wet(x,y)||near(x,y)||near(x,y-12*size)||near(x,y-23*size))continue;
      const kind=r(),tone=Math.floor(r()*3);
      if(kind<.08) place(y,()=>rock(x,y,size));
      else if(kind<.27 && !snow)place(y,()=>bush(x,y,size*.93));
      else place(y,()=>pine(x,y,size,tone,snow));
    }
  }
  for(const [i,[x,y]] of pts.entries()) {
    if (i===6) {
      place(y,()=>{
        depot(x,y+9*k,k);
        van(x-29*k,y+10*k,k*.75,true);van(x+14*k,y+12*k,k*.8);
      });
    } else {
      const n=(i+frame.hub)%4;
      place(y,()=>{
        ellipse('#73984166',x,y,38*k,11*k);
        pine(x-28*k,y-5*k,.98*k,1,snow);pine(x+27*k,y-8*k,1.04*k,0,snow);
        house(x-2*k,y-10*k,k*.9,n%2?1:2,i%2,snow,frame.mode||i===1?2:1);
        house(x-14*k,y+1*k,k*.87,n,false,snow);
        house(x+13*k,y+5*k,k*.85,(n+2)%4,true,snow,frame.mode?2:1);
        bush(x-29*k,y+2*k,k*.69);bush(x+31*k,y+4*k,k*.86);
      });
    }
  }
  props.sort((a,b)=>a.y-b.y).forEach(p=>p.draw());
  return {river,wet};
}

function warehouse(c,g) {
  const {width:W,height:H}=g;
  const {line,box,gradient,poly,parcel,pine,ellipse,at,van}=kit(c);
  const belt=document.getElementById('sorting').getBoundingClientRect();
  const crew=document.getElementById('crew').getBoundingClientRect();
  const floor=belt.top-5, k=Math.min(1.7,W/440,Math.max(.45,crew.height/76));
  const mid=belt.left+belt.width/2;
  const compact=H<=540;
  g.station={k,mid,floor,compact};
  box(gradient(0,H,'#45697e','#8bacb2','#638090'),0,0,W,H);
  for(let i=-H;i<W+H;i+=66*k) for(const d of [-1,1])line('#2a485940',1.8,i,0,i+d*H*1.7,H);
  const base=compact?H*.37:floor-30*k;
  // Tall steel uprights and the glazed north wall of the sorting hall.
  box(gradient(0,base,'#33536c','#92b4bd'),0,0,W,base);
  for(let i=0;i<base;i+=10*k)line('#294c662e',1,0,i,W,i);
  const span=Math.max(106,122*k), n=Math.ceil(W/span);
  for(let i=-n;i<=n;i++) {
    const x=mid+span*(i-.5);
    at(x,base,1,()=>{
      box('#263f56',0,-119*k,span-5,110*k,4);
      box(gradient(-116*k,100*k,'#7ec7df','#dff3ea'),5,-114*k,span-15,100*k);
      for(let j=0;j<7;j++)pine(14+j*(span-26)/7,-16*k,k*(.75+.17*(j%3)),j%2,false);
      for(const row of [44,81])box('#36546b',4,-row*k,span-10,4*k);
      box('#375870',span*.5-5,-116*k,5*k,104*k);
      box('#34526a',-3,-base,9*k,base);
      box('#b2c7ca',-2,-base,2*k,base);
      box('#384957',-1,-14*k,span,6*k);
      if(i%2!==0){
        line('#29445d',2,span/2,-base,span/2,-108*k);
        poly('#f49c32',span/2-14*k,-102*k,span/2-6*k,-113*k,span/2+6*k,-113*k,span/2+14*k,-102*k);
        ellipse('#ffefbb',span/2,-102*k,12*k,2.4*k);
      }
    });
  }
  box('#294358',0,base-3*k,W,8*k);
  box('#f3b23e',0,base,W,3*k);
  if(!compact) {
    for(let i=0;i<2;i++) {
      const rack=Math.min(W*.25,158*k);
      const x=mid+(i?1:-1)*Math.min(belt.width*.36,W*.37)-rack/2;
      for(let row=0;row<3;row++){
        const yy=floor-row*28*k-11*k;
        box('#29455d',x,yy-26*k,rack,26*k);
        for(let l=0;l<Math.floor(rack/(19*k));l++) {
          const px=x+12*k+l*19*k;
          const size=(l+row)%3===1?1.13:1.55;
          parcel(px,yy-k,size*k);
          if((l+row)%3===1) parcel(px-2*k,yy-13*k,1.08*k);
        }
        box('#f29436',x,yy-2*k,rack,6*k);
        box('#ffcf7e',x,yy-2*k,rack,2*k);
      }
      for(const d of [0,rack-4*k])box('#324c67',x+d,floor-95*k,5*k,92*k);
    }
    if(W>1050) {
      van(60,floor+65,2,false,true);
      van(W-60,floor+65,2,true,true,true);
    }
  }
  // The actual DOM tickets are the parcels on this conveyor.
  const start=compact?belt.left-5:0,end=compact?belt.right+5:W,y=belt.top;
  box('#1a344b',start,y-3,end-start,belt.height+10,6);
  box('#607a88',start,y+5,end-start,belt.height-10);
  for(let i=start;i<end-13;i+=16)box(gradient(y,belt.height,'#c7ddd9','#7c959f','#a4bdc3'),i,y+6,13,belt.height-13,3);
  for(let i=start;i<end-10;i+=22)
    poly('#ffc33a',i,belt.bottom-4,i+11,belt.bottom-4,i+5,belt.bottom+3,i-6,belt.bottom+3);
}

// Static scenery repaints only on view or size changes. Moving props have
// their own transparent canvas so the phone never redraws a whole forest.
export class MapView {
  constructor(back,front,field) {Object.assign(this,{back,front,field});}
  resize(s,frame) {
    const W=this.back.clientWidth,H=this.back.clientHeight;
    const dpr=Math.min(window.devicePixelRatio || 1,2);
    for(const canvas of [this.back,this.front]) {
      canvas.width=W*dpr; canvas.height=H*dpr;
      canvas.getContext('2d').scale(dpr,dpr);
    }
    this.g=layout(W,H,this.field.getBoundingClientRect());
    this.c=this.front.getContext('2d');
    this.art=kit(this.c);
    this.draw(s,frame);
  }
  draw(s,frame) {
    this.frame=frame;
    const ctx=this.back.getContext('2d');
    if(frame.mode<0) warehouse(ctx,this.g);
    else if(frame.mode===3) this.land=flightChart(ctx,this.g,s,frame);
    else this.land=paint(ctx,this.g,s,frame);
  }
  position(f,time) {
    const leg=f.legs.find(l=>l.end>=time)??f.legs.at(-1);
    const {from:a,to:b}=leg;
    const t=clamp((time-leg.start)/(leg.end-leg.start),0,1);
    const [x,y]=this.g.between(a,b,t);
    const [dx,dy]=this.g.between(a,b,t+.02);
    return {x,y,angle:Math.atan2(dy-y,dx-x)};
  }
  animate(s,time,still) {
    const {c,art,g,frame}=this;
    const {width:W,height:H,w,h,k,pts,road}=g;
    const {line,ellipse,poly,person,parcel,plane,van}=art;
    c.clearRect(0,0,W,H);
    if(frame.mode<0) {
      const {mid,floor,k:scale,compact}=g.station;
      if(compact)return;
      const active=workers(s);
      for(let i=0;i<1+s.levels.staff;i++) {
        const xx=mid+(i-.5*s.levels.staff)*scale*50;
        const motion=active[i]&&!still?Math.sin(s.time*7)*4:0;
        person(xx,floor-2*scale,1.48*scale,i,motion);
      }
      return;
    }
    if(!still && frame.mode===3) {
      for(let j=0;j<6;j++){
        const x=(time*6+j*W*.43)%(W+200)-100, y=(j*H*.29+H*.08)%H;
        if(!pts.some(([px,py])=>Math.hypot(x-px,y-py)<87*k)){
          ellipse('#16688333',x,y+20*k,36*k,9*k);
          for(const d of [-1,1,0])ellipse('#ffffff78',x+d*19*k,y-(d?0:6)*k,21*k,d?9*k:15*k);
        }
      }
    }
    if(!still && frame.mode<3) {
      const y=H-(time*9+H*.52)%H,x=this.land.river(y);
      if(this.land.wet(x,y) && !['farm'].includes(counties[frame.hub].terrain) && Math.abs(y-g.y-h*.5)<h*.14) {
        art.at(x,y,k*.78,()=>{
          line('#e4ffffaa',2,-4,3,-8,11);line('#d4ffffaa',2,3,4,7,10);
          poly('#b84a28',-9,-2,8,-2,5,3,-5,3);poly('#fffdeb',-7,-3,1,-17,1,-3);poly('#ffe480',3,-3,3,-12,8,-3);
        });
      }
      for(let i=0;i<10;i++) {
        const x=(time*21+i*12+W*.15+Math.floor(i/5)*W*.51)%(W+120)-60;
        const y=g.y+h*(i<5?.31:.62)+Math.abs(i%5-2)*6+Math.sin(time+i)*4;
        const flap=Math.sin(time*5+i)*2.8;
        line('#29435280',1.8,x-4,y-flap+1,x,y+1,x+4,y-flap+1);
        line('#ffffef',1.7,x-4,y-flap,x,y,x+4,y-flap);
      }
    }
    const route=plan(s);
    const match=f=>f && frameKey(f)===frameKey(frame);
    for(const f of [...s.flights,route].filter(match)) {
      const preview=f===route;
      for(const leg of f.legs) {
        if(leg.end<s.time)continue;
        road(c,leg.from,leg.to);
        c.strokeStyle=preview?'#164667':'#376a9788';
        c.lineWidth=k*(preview?9:6);c.lineCap='round';c.stroke();
        c.strokeStyle=preview?'#ffcd32':'#f9fcff';c.lineWidth=(preview?5:3.1)*k;
        c.setLineDash([k*7,k*8]);c.lineDashOffset=still?0:-time*14*k;c.stroke();c.setLineDash([]);
      }
    }
    for (const f of s.flights.filter(match)) {
      const {x,y,angle}=this.position(f,s.time);
      if(f.boost) {ellipse('#ffcc4277',x,y,24*k);ellipse('#fff9b7aa',x,y,18*k);}
      if(f.mode===3) plane(x,y,k*1.35,angle);
      else van(x,y,k*1.22,Math.cos(angle)<0,f.mode>0,f.mode===2||f.run%2===0);
    }
    if(match(route)) for(const leg of route.legs) if(leg.id!==undefined) {
      const [x,y]=pts[outbound(s.jobs[leg.id]).point];
      ellipse('#ffdb3944',x,y-9*k,33*k,22*k);
    }
  }
}

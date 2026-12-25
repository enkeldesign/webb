// A small orthographic illustration kit shared by the road map and depot.
// The light comes from the upper left. All coordinates are local to the prop.
export function kit(c) {
  function at(x,y,k,fn) {
    c.save(); c.translate(x,y); c.scale(k,k); fn(); c.restore();
  }
  function poly(color,...p) {
    c.beginPath(); c.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2) c.lineTo(p[i],p[i+1]);
    c.closePath(); c.fillStyle=color; c.fill();
  }
  function ellipse(color,x,y,w,h=w) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2); c.fillStyle=color; c.fill();
  }
  function box(color,x,y,w,h,r=0) {
    c.fillStyle=color;
    if(!r) c.fillRect(x,y,w,h);
    else { c.beginPath(); c.roundRect(x,y,w,h,r); c.fill(); }
  }
  function line(color,w,...p) {
    c.beginPath(); c.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2) c.lineTo(p[i],p[i+1]);
    c.lineJoin=c.lineCap='round'; c.strokeStyle=color; c.lineWidth=w; c.stroke();
  }
  function gradient(y,h,...colors) {
    const g=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  }
  function shadow(x,y,w,h) { ellipse('#124a4838',x+2,y+2,w,h); }

  function pine(x,y,k,v,snow) {
    at(x,y,k,()=>{
      ellipse('#23604130',6,1,10,3.8);
      box('#795739',-1.6,-9,3.2,10,1);
      const dark=['#14715a','#215e50','#388252'][v], bright=['#4fac60','#35986b','#90bd46'][v];
      for(let j=0;j<3;j++) {
        const yy=-4-j*6.2, r=8.6-j*1.35;
        poly(dark,-r,yy,0,yy-15,r,yy,2,yy+2,-4,yy+1.6);
        poly(bright,-r,yy,0,yy-15,-1,yy-3,-4,yy+1.6);
        poly('#ffffff20',-1,yy-3,0,yy-15,4,yy+1,0,yy+1.8);
        if(snow) poly('#f2ffff',-r*.9,yy-2,0,yy-15,r*.82,yy-3,2,yy-5,-2,yy-2,-4,yy-3.5);
      }
    });
  }
  function bush(x,y,k) {
    at(x,y,k,()=>{
      shadow(0,0,9,4);
      ellipse('#478642',0,-4,8,7);
      ellipse('#82bb3c',-1,-6,7.3,6.1);
      ellipse('#b3d94b',-3,-8,4.7,3.7);
      ellipse('#609f39',5,-3,6,5);
      ellipse('#9bca39',4,-5,4.7,3.8);
    });
  }
  function rock(x,y,k) {
    at(x,y,k,()=>{
      shadow(0,1,7,3);
      poly('#869592',-7,1,-6,-4,0,-8,6,-5,8,1,3,3,-4,3);
      poly('#d5d9bb',-7,1,-6,-4,0,-8,6,-5,1,-2,-3,-3);
      poly('#b2bba9',-7,1,-3,-3,1,-2,3,3,-4,3);
    });
  }
  // Gabled Swedish houses in falun red, ochre, white and harbour blue.
  function house(x,y,k,n=0,flip=false,snow=false,floors=1) {
    at(x,y,k,()=>{
      if(flip) c.scale(-1,1);
      const [paint,side,roof,tile]=[
        ['#e04d32','#a52e23','#4d6380','#354766'],
        ['#ffd66c','#d99843','#e65826','#ac3422'],
        ['#fff3cf','#d8bc95','#db4928','#a03128'],
        ['#69bbcc','#33829d','#455879','#23385f'],
      ][n];
      const h=14*floors;
      poly('#163b3938',-16,-3,-2,6,22,6,30,1,10,-10);
      poly(side,-1,6,17,0,17,-h-1,-1,-h+4);
      poly(paint,-16,0,-16,-h,-9,-h-11,-1,-h+4,-1,6);
      for(let j=0;j<floors;j++) {
        const yy=-14*j;
        for(const i of [3,11]) {
          box('#fff9dc',i,yy-9-i*.3,4.8,6.5);
          box('#365573',i+1,yy-8-i*.3,2.7,4.2);
        }
        box('#fff8dc',-14,yy-10,4.8,6.1);
        box('#395979',-13,yy-9,2.9,4);
        box('#fcf3d9',-8,yy-8,5,j?6:11);
        box('#315172',-7,yy-7,3,j?4:9);
      }
      line('#fff0d4',1.8,-1,5,-1,-h+4);
      line('#fff0d4',1.6,16,-.5,16,-h-3);
      poly(tile,-10,-h-12,9,-h-18,20,-h,0,-h+6);
      poly(snow?'#f8feff':roof,-10,-h-12,9,-h-18,20,-h-2,0,-h+4);
      line('#ffffff35',1.2,-6,-h-10,11,-h-15);
      line('#fff1d2',2.4,-18,-h,-10,-h-12,0,-h+5);
      line(tile,2,-19,-h,-10,-h-14,0,-h+3);
      box('#884938',6,-h-19,4,8);
      box('#f3c7a4',5,-h-20,6,2);
    });
  }
  function envelope(x,y,k) {
    at(x,y,k,()=>{
      box('#fffdea',-9,-6,18,12,2);
      line('#dea124',1.5,-8,-4,0,2,8,-4);
    });
  }
  function depot(x,y,k) {
    at(x,y,k,()=>{
      shadow(5,1,65,21);
      box('#898f85',-56,-20,113,34,10);
      box('#b7b7a3',-56,-22,113,33,10);
      for(let i=-43;i<48;i+=17) line('#fffce1',1.8,i,2,i-3,8);
      poly('#a06a32',34,0,52,-10,52,-38,34,-32);
      box('#fff5cc',-43,-36,77,36,2);
      box('#dd9360',-43,-6,77,6);
      box('#d34526',-44,-37,79,9);
      poly('#a82c21',35,-28,53,-38,53,-46,35,-37);
      poly('#ec4921',-48,-37,-43,-52,32,-52,39,-37);
      poly('#ad3223',39,-37,57,-47,44,-59,32,-52);
      poly('#f97231',-43,-52,-28,-60,44,-60,32,-52);
      line('#ffb749',2,-43,-52,32,-52);
      for(let i=-40;i<31;i+=6) line('#ff9651',1,i,-50,i-2,-39);
      for(const i of [-37,-13,11]) {
        box('#76919c',i,-23,18,23,2);
        box('#233b55',i+1,-21,16,21,1);
        box('#3c586f',i+1,-21,16,5,1);
        line('#f5ac27',2.1,i+5,-26,i+13,-26);
        for(let j=0;j<2;j++) {
          box('#feaf2d',i+1+j*15,-8,2,8);
          box('#3f4552',i+1+j*15,-5,2,2);
        }
      }
      for(const i of [39,46]) box('#655845',i,-28-(i-39)*.55,4,11);
      box('#7f3623',-23,-57,37,29,6);
      box('#253e60',-23,-60,37,29,6);
      box('#ffb627',-20,-57,31,23,4);
      envelope(-4.5,-45.5,1.3);
      line('#dec8a1',2,27,-55,27,-81);
      box('#1373b2',28,-80,24,14);
      box('#ffdf46',35,-80,3,14); box('#ffdf46',28,-75,24,3);
      ellipse('#ffdb45',27,-82,2);
      parcel(-46,-2,.8); parcel(-39,2,.75); parcel(36,2,.8);
    });
  }
  function parcel(x,y,k) {
    at(x,y,k,()=>{
      box('#9e5524',-6,-10,12,11,1);
      box('#e59441',-6,-11,11,10,1);
      box('#ffd38a',-6,-11,11,3);
      box('#fff3bf',-2,-11,3,6);
      box('#fff8dc',1,-6,3,3);
    });
  }
  function lighthouse(x,y,k) {
    at(x,y,k,()=>{
      shadow(4,0,17,6);
      poly('#fdf4d5',-11,0,11,0,6,-42,-6,-42);
      for(let i=0;i<2;i++) {
        const w=10-2*i,h=-7-i*18;
        poly('#ee4936',-w,h,w,h,w-1,h-8,-w+1,h-8);
      }
      poly('#182d4e33',4,-41,6,-41,11,0,2,0);
      box('#394865',-9,-45,18,5,2);
      box('#234060',-6,-54,12,10);
      box('#ffdd51',-4,-53,8,7);
      poly('#eb3724',-10,-54,0,-64,10,-54);
      box('#394865',-3,-6,5,7,2);
      box('#394865',-1,-23,3,5,1);
    });
  }
  function van(x,y,k,left=false,truck=false,blue=false) {
    at(x,y,k,()=>{
      if(left)c.scale(-1,1);
      const color=blue?'#1782c5':'#ffb416',sun=blue?'#7ed8ff':'#ffe05a';
      const x0=truck?-28:-15;
      shadow(-2,1,-x0+2,5);
      box('#283d52',x0,-12,16-x0,13,3);
      box(color,x0,-16,5-x0,14,2);
      poly(sun,x0,-15,x0+4,-20,7,-20,5,-15);
      box('#f85432',x0,-5,5-x0,2);
      envelope((x0+5)/2,-10,.54);
      poly('#21354c',4,-15,11,-15,17,-8,17,-2,4,-2);
      box(color,4,-8,13,6,1);
      poly('#b4eaf3',6,-13,10,-13,13,-9,6,-9);
      box('#ffffbd',14,-7,4,3,1);
      for(const i of [x0+5,10]) {
        ellipse('#25324c',i,0,3.8);ellipse('#b9cddd',i,0,1.8);
      }
    });
  }
  function plane(x,y,k,angle) {
    at(x,y,k,()=>{
      c.rotate(angle);
      for(const [color,off] of [['#15294433',6],['#f5fbff',0]]) {
        poly(color,-18,off-1, -3,off-4,-10,off-20,-6,off-20,7,off-4,17,off-3,
          22,off,17,off+3,7,off+4,-6,off+20,-10,off+20,-3,off+4,-18,off+1);
      }
      ellipse('#267ab1',14,0,2,3);
      poly('#ef4932',-19,-9,-15,-9,-10,0,-15,9,-19,9,-17,0);
    });
  }
  function person(x,y,k,id,motion) {
    at(x,y,k,()=>{
      const skin=['#ffc28b','#b06438','#f5c29a'][id%3],uniform=['#1685c6','#f57b32','#33ae93'][id%3];
      shadow(0,0,12,5);
      box('#293f54',-7,-11,6,12,3); box('#293f54',1,-11,6,12,3);
      box(uniform,-9,-28,18,21,6);
      box('#ffea79',-9,-15,18,3);
      ellipse(skin,0,-33,10,10);
      for(const i of [-4,4]) {
        ellipse('#31384a',i,-33,1.4,2);
        ellipse(skin,2*i,-18-motion,4);
      }
      box(uniform,-11,-46,22,12,5);
      box('#2c4c6b',-9,-37,23,3,2);
      envelope(1,-41,.5);
      parcel(0,-11-motion,1.2);
    });
  }
  return {at,poly,ellipse,box,line,gradient,shadow,pine,bush,rock,house,depot,parcel,lighthouse,van,plane,person};
}

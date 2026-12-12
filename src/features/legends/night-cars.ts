import {type Road,axles,fleet} from './freeway-path';
import {type Pen,fill,line,light,shade} from './overpass';

const paint=[
  ['#9d51d6','#581671','#290d44'],['#ecc392','#b6885c','#473044'],
  ['#ef6169','#a80f32','#430c25'],['#86b4d6','#2b5581','#131e37'],
  ['#bdc5d3','#758197','#28273a'],['#63948c','#1b635c','#142432'],
  ['#99899f','#40364b','#1c1529'],['#fff4db','#c9bcbf','#494559'],
];
const models=[0,1,2,3,1,0,2,1,3,0,2,1,3];
const colors=[0,4,2,3,7,5,6,1,4,2,3,6,7];
const px=36;
// Original small-scale coachwork drawn in metres, nose toward positive X.
// Bake only fixed trim/paint. Hubs, lighting, shadows and roll stay live.
function model(index:number){
  const kind=models[index],slab=kind===0,truck=kind===3,suv=kind===1;
  const [bright,base,dark]=paint[colors[index]];
  const canvas=document.createElement('canvas');canvas.width=12*px;canvas.height=4*px;
  const c=canvas.getContext('2d')!;
  c.scale(px,px);c.translate(5,3);
  const axle=slab?1.59:truck?1.68:suv?1.51:1.39;
  const end=axle+(slab?.99:.84),top=truck?1.81:suv?1.71:slab?1.43:1.29;
  const rear=truck?-.81:suv?-1.86:slab?-1.27:-.97;
  const nose=truck?.68:suv?.58:.45;
  const belt=truck||suv?1.02:.84;
  const tire=truck?.398:suv?.37:.335;
  const trim=slab?'#ebdcb4':'#9597a9';
  // Glancing highlight along the roof, rolled sill, hood and C-pillar.
  const panel=shade(c,0,-belt-.19,0,-.16,bright,base,dark,base,dark);
  const shape=[-end,-.28,-end-.03,-belt+.05,-end+.13,-belt-.08,
    rear-.43,-belt-.13,rear,-top+.03,rear+.19,-top-.07,nose-.24,-top-.07,
    nose,-top-.02,1.24,-belt-.12,end-.24,-belt-.04,end,-belt+.08,end+.03,-.3,
    end-.13,-.2,-end+.22,-.21];
  fill(c,panel,...shape);line(c,bright,.055,...shape.slice(4,20));
  fill(c,shade(c,0,-top,0,-belt,'#7e7294','#172138','#070d1e','#151220'),
    rear-.21,-belt-.15,rear+.12,-top+.08,nose-.08,-top+.08,1.08,-belt-.14);
  line(c,trim,.047,rear-.31,-belt-.11,rear+.06,-top+.01,nose-.04,-top+.01,1.19,-belt-.1);
  if(!truck)line(c,dark,.095,-.33,-top,-.41,-belt-.08);
  if(suv)line(c,'#211b28',.09,-1.13,-top,-1.16,-belt-.06);
  line(c,'#ffe3b6',.045,rear-.32,-belt-.105,1.24,-belt-.105);
  if(truck)line(c,'#181728',.08,-end,-belt-.09,rear-.45,-belt-.1,rear-.45,-.28);
  if(suv)line(c,'#a9a1ae',.052,-1.55,-top-.1,-1.46,-top-.16,.27,-top-.16,.29,-top-.1);
  line(c,'#fae7d3a0',.047,-end+.05,-belt+.055,end-.04,-belt+.09);
  line(c,slab?'#f3c777':dark,.044,-end,-.58,end,-.54);
  line(c,slab?trim:'#c6b5b6',slab?.13:.068,-end-.02,-.32,end+.03,-.32);
  for(const x of [-.4,.98]){
    line(c,dark,.031,x,-belt-.06,x,-.36);
    line(c,trim,.056,x-1.07,-belt+.126,x-.86,-belt+.126);
  }
  line(c,base,.115,.89,-belt-.18,1.13,-belt-.16);
  for(const x of [-axle,axle]){
    c.fillStyle='#090913';c.beginPath();c.arc(x,-tire,tire+.056,0,Math.PI*2);c.fill();
    c.strokeStyle=slab?trim:dark;c.lineWidth=.045;c.beginPath();
    c.arc(x,-tire,tire+.064,Math.PI,Math.PI*2);c.stroke();
  }
  c.fillStyle='#e32035';c.fillRect(-end-.02,-belt+.02,.18,slab?.42:.25);
  c.fillStyle='#ffd7aa';c.fillRect(-end,-belt+.05,.085,.18);
  c.fillStyle='#fff6d9';c.fillRect(end-.3,-belt+.093,.31,.147);
  c.fillStyle='#f5ae53';c.fillRect(end-.37,-belt+.12,.07,.16);
  // Soft light on the road, short and directional, with a dark contact patch.
  c.globalCompositeOperation='destination-over';
  light(c,.05,.025,end+.76,.41,'#03030bfb');
  light(c,-end-.25,.02,1.51,.34,'#ff1e3f5d');
  light(c,end+1.22,-.01,3.2,.38,'#ffebaf69');
  fill(c,shade(c,end,0,end+2.8,0,'#ffefbe5a','#ffdb961a','#fff4cb00'),
    end,-belt+.07,end+2.81,-.55,end+2.81,.22,end,-belt+.27);
  c.globalCompositeOperation='source-over';
  light(c,end-.04,-belt+.15,.71,.41,'#fff2c1bb');
  light(c,-end,-belt+.14,.64,.46,'#ff2331b8');
  // Whole sprite includes spill beyond both bumpers.
  return {canvas,axle,tire,slab,end,belt,top};
}

export function makeModels(){return models.map((_,i)=>model(i))}
// twoWay: one road carries both directions. The nearer row samples the mirrored
// distance, and its facing and wheel roll follow that reversed travel.
export function animateDeck(r:Road,lamps:number[],sprites:ReturnType<typeof makeModels>,twoWay=false){
  const cars=[...fleet(r,r.near?2:0),...fleet(r,r.near?3:1)];
  return (c:Pen,t:number,rate:number)=>{
    for(const car of cars){
      const back=twoWay&&car.row===1;
      const d=back?r.length-car.at(t):car.at(t);
      const direction=back?-car.direction:car.direction;
      const {canvas,axle,tire,slab,end,belt,top}=sprites[car.index];
      const p=axles(r,d,car.row,axle*2);
      if(p.x< -8*p.sx||p.x>r.w+8*p.sx)continue;
      c.save();c.translate(p.x,p.y);c.rotate(p.angle);c.scale(p.sx*direction,p.sy);
      const phase=(d*direction)/tire;
      let lamp=0;
      for(const mast of lamps)lamp=Math.max(lamp,Math.exp(-((d-mast-1.38)**2)/18));
      // Contact and beams follow the tangent of the correct carriageway.
      c.globalAlpha=(r.near?.949:.86)+.047*lamp;
      c.drawImage(canvas,-5,-3,12,4);
      c.globalAlpha=1;
      if(lamp>.04){
        c.globalAlpha=.66*lamp;
        line(c,'#fff5bf',.078,-1,-top-.07,.31,-top-.07);
        line(c,'#ffcf7b',.063,-end,-belt+.064,end,-belt+.07);
        c.globalAlpha=1;
      }
      for(const x of [-axle,axle]){
        c.save();c.translate(x,-tire);c.scale(tire,tire);
        c.fillStyle='#080811';c.beginPath();c.arc(0,0,1,0,Math.PI*2);c.fill();
        c.fillStyle=slab?'#e5d7b3':'#888495';c.beginPath();c.arc(0,0,.74,0,Math.PI*2);c.fill();
        c.fillStyle='#222130';c.beginPath();c.arc(0,0,.58,0,Math.PI*2);c.fill();
        c.rotate(phase);
        line(c,'#dad2cfac',.23,-.56,0,.56,0);line(c,'#b8a8b0a3',.18,0,-.55,0,.55);
        c.restore();
        if(slab)line(c,'#fff5d7',.115,x-.065,-tire,x+.077,-tire-.028);
      }
      line(c,'#ff5562',.135,-end,-belt+.093,-end,-belt+.226);
      line(c,'#fffadf',.132,end-.22,-belt+.162,end,-belt+.162);
      if(rate>1.01){
        c.globalAlpha=Math.min(.43,(rate-1)*4);
        line(c,'#ffac6b',.07,-end,-.015,-end-.43,-.015);
      }
      c.restore();
    }
  };
}

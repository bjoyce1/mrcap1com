import {type Road} from './freeway-path';

export type Pen=CanvasRenderingContext2D;
type Ink=string|CanvasGradient;

export function line(c:Pen,color:Ink,w:number,...pts:number[]){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  c.stroke();
}
export function fill(c:Pen,color:Ink,...pts:number[]){
  c.fillStyle=color;c.beginPath();c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  c.closePath();c.fill();
}
export function shade(c:Pen,x:number,y:number,x2:number,y2:number,...inks:string[]){
  const g=c.createLinearGradient(x,y,x2,y2);
  inks.forEach((s,i)=>g.addColorStop(i/(inks.length-1),s));
  return g;
}
export function light(c:Pen,x:number,y:number,w:number,h:number,color:string){
  c.save();c.translate(x,y);c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(.36,color.slice(0,7)+Math.round(parseInt(color.slice(7),16)*.33).toString(16).padStart(2,'0'));g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
const signScale=(r:Road)=>Math.min(1.24,Math.max(.76,r.h/295));
export type Sign=[center:number,route:string,dir:string,place:string];
// compact: the single through-road in the hero, which always carries the centre sign.
// gutter: clear width in pixels beside the cabinet, when known.
export type DeckOptions={compact?:boolean;gutter?:number};
export function signsFor(r:Road,{compact,gutter}:DeckOptions={}):Sign[]{
  if(r.near)return [];
  const centre:Sign=[r.w*.5,'610','SOUTH LOOP','Exit 713 · Mixhouse'];
  if(compact)return [centre];
  const out:Sign[]=[],reach=74*signScale(r);
  let margin=Math.max(75,Math.min(131,r.w*.082));
  // A side sign is shown whole in the gutter beside the cabinet, or not at all.
  let sides=r.w>630;
  if(sides&&gutter!==undefined&&margin+reach+6>gutter){
    if(gutter>=2*reach+12)margin=gutter/2;else sides=false;
  }
  if(sides){
    out.push([margin,'45','SOUTH   •   MLK BLVD','South Park']);
    out.push([r.w-margin,'69','US 59   •   NORTH','3rd / 5th Ward']);
  }
  if(r.w>1110||r.w<=630)out.push(centre);
  return out;
}
function sign(c:Pen,r:Road,center:number,route:string,dir:string,place:string){
  const p=r.project(r.atPixel(center),-1.45);
  const k=signScale(r);
  c.save();c.translate(p.x,p.y);c.scale(k,k);
  // Braced posts on the far parapet. Correctly anchored even on the grade.
  for(const side of [-1,1]){
    const x=side*57, foot=Math.tan(p.angle)*x;
    line(c,'#100e1c',5,x,foot,x,-47);
    line(c,'#8f8796',1.15,x-1,foot,x-1,-47);
    line(c,'#535167',1.75,x,-19,x-side*18,-33);
    line(c,'#171320',3,x-4,foot,x+4,foot);
  }
  for(let x=-67;x<68;x+=12)line(c,'#73687a',1,x,-34,x+6,-28,x+12,-34);
  line(c,'#181621',3,-70,-28,70,-28);
  line(c,'#a99b90',.8,-70,-29,70,-29);
  c.translate(0,-52);
  c.fillStyle='#080a16';c.fillRect(-64,-20,128,43);
  c.fillStyle=shade(c,0,-19,0,19,'#236957','#084139','#072e2c');
  c.fillRect(-63,-19,126,38);
  c.strokeStyle='#d3dfc6';c.lineWidth=1;c.strokeRect(-61,-17,122,34);
  // Interstate shield and reflective lettering
  c.save();c.translate(-44,-1);
  const shield=new Path2D('M-12 -11 L-4 -12 L0 -10 L5 -12 L12 -11 C14 1 10 9 0 13 C-10 9 -14 1 -12 -11Z');
  c.fillStyle='#123968';c.fill(shield);
  c.strokeStyle='#f3eee1';c.lineWidth=1;c.stroke(shield);c.clip(shield);
  c.fillStyle='#b82936';c.fillRect(-13,-13,26,7);
  c.fillStyle='#fffbea';c.textAlign='center';c.font='bold 11px Arial';c.fillText(route,0,5,21);
  c.restore();
  c.textAlign='left';c.fillStyle='#c3dfcf';c.font='bold 8px Arial';c.fillText(dir,-24,-3,64);
  c.fillStyle='#fffae8';c.font='bold 11px Arial';c.fillText(place,-24,10,67);
  line(c,'#fffbea',1.65,49,3,56,-4,56,2);line(c,'#fffbea',1.65,49,-4,56,-4);
  for(const x of [-37,37]){
    light(c,x,14,33,22,'#fff3b42d');line(c,'#141522',3,x-6,20,x+6,20);
    line(c,'#f8d194',1,x-4,19,x+4,19);
  }
  c.restore();
}

// One static raster per viewport. Every strip shares the same projection
// as the wheel contact patches. Across distances are foreshortened.
export function deck(c:Pen,r:Road,options:DeckOptions={}){
  const {w,h,near,unit,length,project}=r;
  const strip=(a:number,b:number,color:Ink,from=0,to=length)=>{
    const n=Math.max(2,Math.ceil((to-from)*unit/12));
    c.beginPath();
    for(let i=0;i<=n;i++){const p=project(from+(to-from)*i/n,a);c.lineTo(p.x,p.y)}
    for(let i=n;i>=0;i--){const p=project(from+(to-from)*i/n,b);c.lineTo(p.x,p.y)}
    c.closePath();c.fillStyle=color;c.fill();
  };
  const visible=r.atPixel(-52);
  // Cast-in-place supports, crossheads, inset ribs and the shadow of the lip.
  for(let x=near?90:195;x<w+125;x+=near?308:269){
    const p=project(r.atPixel(x),1.96);
    c.save();c.translate(x,p.y);c.scale(p.unit,p.unit);
    const stone=shade(c,-1.5,0,1.5,0,'#161424','#393046','#201c2f','#100d1b');
    fill(c,stone,-3.8,0,3.8,0,1.25,2.1,1.1,30,-1.15,30,-1.28,2.1);
    line(c,'#564357',.075,-3.1,.41,-1.03,2.3,-.94,22);
    line(c,'#0e0d18',.115,.72,2.4,.64,22);
    c.fillStyle=shade(c,0,.3,0,3.1,'#070611','#0c081000');c.fillRect(-3.7,0,7.4,3.1);
    c.restore();
  }
  strip(1.33,3.16,'#06051265');
  strip(1.38,2.74,'#100f1d');
  strip(1.44,2.33,near?'#3a3545':'#2c293a');
  strip(2.21,2.42,'#211d30');
  strip(2.4,2.48,'#695063');
  strip(2.54,2.76,'#090916');
  strip(-1.75,-1.28,'#191829');
  strip(-1.77,-1.68,'#8f8392');
  strip(-1.4,1.43,near?'#252333':'#211f2e');
  strip(-1.38,-.8,'#17152288');
  strip(-.9,-.38,'#0a091532');strip(.42,.89,'#09061631');
  strip(1.05,1.4,'#110e1c70');
  strip(-1.27,-1.19,'#eca74ca3');strip(1.12,1.2,'#dfdada9b');
  for(let d=visible;d<length-1;d+=11.8){
    strip(-.044,.044,'#e6e2d49c',d,d+3.24);
    strip(-.049,.053,'#fff6be',d+3.33,d+3.46);
    strip(1.49,2.32,'#151422',d,d+.09);
    strip(1.59,1.69,'#aba1ae99',d+.12,d+.39);
    strip(1.59,1.69,'#aba1ae99',d+11.46,d+11.68);
  }
  // Paint subtle variations in asphalt grain once, never per animation frame.
  let seed=2713;
  const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  for(let i=0;i<w*2.6;i++){
    const p=project(rand()*length,rand()*2.65-1.31);
    c.fillStyle=i%3?'#c7caeb0a':'#02031230';
    c.fillRect(p.x,p.y,.6+rand()*4,.65);
  }
  strip(1.32,1.58,'#171829');strip(1.28,1.37,'#9a8e91');
  strip(1.47,1.54,'#574459');
  for(let d=visible;d<length;d+=4.8){
    strip(1.31,1.54,'#2e293a',d,d+.12);
    strip(1.38,1.49,near?'#ffc078':'#ffbe68be',d+.1,d+.35);
  }
  // Mast lamps, with the same stations used for the travelling car highlights.
  const stations:number[]=[];
  const signs=signsFor(r,options),reach=74*signScale(r);
  const spacing=Math.max(18,Math.min(30,246/unit));
  for(let i=0;i<Math.ceil(w/(2*spacing*unit))+1;i++){
    for(const side of [-1,1]){
      const d=r.atPixel(w/2)+side*(i+.5)*spacing;
      const p=project(d,-1.68);
      if(p.x<-70||p.x>w+70)continue;
      // Leave out a mast whose pole, arm or lamp head would cross a sign or its bracket.
      if(signs.some(([x])=>p.x+2.5*p.unit>x-reach&&p.x-.4*p.unit<x+reach))continue;
      stations.push(d);
      c.save();c.translate(p.x,p.y);c.scale(p.unit,p.unit);
      const m=near?4.54:5.8;
      line(c,'#0a0b16',.21,0,0,0,-m+.64,.28,-m+.18,1.3,-m);
      line(c,'#af8c77',.074,-.035,0,-.035,-m+.64,.28,-m+.22,1.27,-m-.03);
      line(c,'#232130',.25,1.04,-m,1.89,-m);
      line(c,'#fff5cb',.14,1.09,-m+.1,1.81,-m+.1);
      light(c,1.46,-m+.12,2.8,1.4,'#ffb551a0');
      light(c,1.46,-m+.12,1,.54,'#ffefa8da');
      light(c,1.4,1.55,6.6,1.46,near?'#ffbb6936':'#faa1592e');
      light(c,1.2,3.51,3.6,.46,'#ffb76429');
      c.restore();
    }
  }
  for(const s of signs)sign(c,r,...s);
  const fade=shade(c,0,.885*h,0,h,'#07061300','#080512b0');
  if(near){c.fillStyle=fade;c.fillRect(0,.885*h,w,h*.115)}
  return {stations};
}

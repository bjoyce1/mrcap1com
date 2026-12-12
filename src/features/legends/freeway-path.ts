// Distances and speed in metres and seconds. A quadratic bend in the ground
// plane is projected through a fixed camera. Both the concrete and the axles
// sample this same map. Positive along is screen right, positive across nearer.
export type Road = ReturnType<typeof road>;
export type Pose = {x:number;y:number;unit:number;angle:number};
export const wrap = (x:number,n:number)=>x-n*Math.floor(x/n);
export function road(w:number,h:number,near:boolean) {
  const unit = h/(near?29:39);
  const y0 = h*(near?.656:.35);
  const k = Math.min(near?.15:.134,.071*w/h);
  const f = Math.max(.76*w,2.65*h);
  const half = (.5*w+12*unit)*(1-k)/unit;
  const bend = k*f/(unit*half*half);
  // Analytic arc length for z = z0 - bend*x^2.
  function arc(x:number) {
    const a=2*bend*x;
    return .5*x*Math.hypot(1,a)+Math.asinh(a)/(4*bend);
  }
  const length=2*arc(half);
  function project(along:number,across=0):Pose {
    const d=along-length*.5;
    let x=d;
    for(let i=0;i<3;i++) x-=(arc(x)-d)/Math.hypot(1,2*bend*x);
    const zoom=1/(1-k*(x/half)**2);
    const u=zoom*unit;
    const q=(y0+across*unit);
    const slope=(2*k*x*q)/(unit*(half*half+k*x*x));
    return {x:.5*w+x*u,y:q*zoom,unit:u,angle:Math.atan(slope)};
  }
  function atPixel(px:number) {
    const x=(px-w/2)/unit;
    return .5*length+arc(2*x/(1+Math.sqrt(1+4*k*(x/half)**2)));
  }
  return {w,h,unit,near,length,project,atPixel};
}

export const laneCenters = [-.69,.69];
// Traffic in the near carriageway heads right. The fast lane passes on
// the left; a different cruise speed and formation for each of four lanes.
export const speeds = [18.7,22.25,23.6,19.1];
export const rateFor = (stage?:string,level=0)=>
  stage==='celebrating'?1+.04+.022*Math.min(3,Math.max(0,level||0)):
  stage==='spin-start'||stage==='spinning'||stage==='stopping'?1.058:1;
export const easeRate=(speed:number,target:number,dt:number)=>
  speed+(target-speed)*(-Math.expm1(-dt/1.28));

// Allocate fixed headway plus stagger. Drivers can give and take a little
// space, but their total excursion is smaller than the reserved gap.
// Independent of refresh rate. Wrapping occurs beyond both light beams.
export function fleet(r:Road,lane:number) {
  const row=lane%2;
  const speed=speeds[lane];
  const count=Math.max(2,Math.floor(r.length/(1.12*speed+3)));
  const pitch=r.length/count;
  const direction=r.near?1:-1;
  return Array.from({length:count},(_,i)=>{
    const seed=1.69*lane+i*2.396;
    const index=(i*7+lane*3)%13;
    const offset=pitch*(i+.24+.21*lane+.096*Math.sin(seed*1.81));
    return {index,direction,row,seed,speed,
      at(t:number) {
        return wrap(offset+direction*(t*speed+1.13*Math.sin(seed+t*.68)),r.length);
      }};
  });
}

// Sample both contacts. The chord through the tires gives the chassis angle
// even across a crest. Never rotate a westbound car upside down.
export function axles(r:Road,d:number,row:number,base:number) {
  const left=r.project(d-base/2,laneCenters[row]);
  const right=r.project(d+base/2,laneCenters[row]);
  const dx=right.x-left.x,dy=right.y-left.y;
  return {x:(left.x+right.x)/2,y:(left.y+right.y)/2,
    angle:Math.atan2(dy,dx),sx:Math.hypot(dx,dy)/base,sy:(left.unit+right.unit)/2};
}

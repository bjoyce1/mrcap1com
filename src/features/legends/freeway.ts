import { road,rateFor,easeRate } from './freeway-path';
import { deck } from './overpass';
import { makeModels,animateDeck } from './night-cars';

// compact: one two-way through-road (the upper deck drawn at twice the host height).
export function mountFreeway(host:HTMLDivElement,compact=false){
  const world=host.closest<HTMLElement>('.legends-world');
  const os=matchMedia('(prefers-reduced-motion: reduce)');
  const reduced=()=>os.matches||world?.classList.contains('reduce-motion');
  const base=document.createElement('canvas'),cars=document.createElement('canvas');
  const street=base.getContext('2d'),live=cars.getContext('2d');
  if(!street||!live)return ()=>{};
  const sprites=makeModels();
  const layers:ReturnType<typeof animateDeck>[]=[];
  let frame=0,previous=0,elapsed=0,rate=1,shown=true,w=0,h=0,dpr=0,gutter=-1;
  host.append(base,cars);
  const paint=()=>{
    live.clearRect(0,0,w,h);
    for(const draw of layers)draw(live,elapsed,rate);
  };
  const run=(now:number)=>{
    const ms=previous?now-previous:0;
    // One clock for every lane. Limit cadence on small screens without
    // integrating by frame count or racing to catch up after suspension.
    if(!previous||ms>=(w<=640?31:14.9)){
      const dt=Math.max(0,Math.min(.1,ms*.001));
      previous=now;
      const target=rateFor(world?.dataset.lgStage,Number(world?.dataset.lgLevel));
      const next=easeRate(rate,target,dt);
      elapsed+=dt*(rate+next)*.5;rate=next;
      paint();
    }
    frame=requestAnimationFrame(run);
  };
  const sync=()=>{
    const play=shown&&!document.hidden&&!reduced()&&w>0&&h>0;
    if(!play){
      cancelAnimationFrame(frame);frame=0;previous=0;
      return;
    }
    if(!frame)frame=requestAnimationFrame(run);
  };
  const layout=()=>{
    const width=host.clientWidth,height=host.clientHeight;
    const pixelRatio=Math.min(window.devicePixelRatio||1,width>1800?1.45:2);
    // Clear width beside the cabinet, so side signs are never cut by its edge.
    const cabinet=compact?null:world?.querySelector('.game-layout');
    const side=cabinet?Math.max(0,Math.round(cabinet.getBoundingClientRect().left-host.getBoundingClientRect().left)):-1;
    if(w===width&&h===height&&dpr===pixelRatio&&gutter===side)return;
    w=width;h=height;dpr=pixelRatio;gutter=side;
    if(!w||!h){sync();return}
    for(const canvas of [base,cars]){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    for(const c of [street,live]) c.setTransform(base.width/w,0,0,base.height/h,0,0);
    layers.length=0;
    street.clearRect(0,0,w,h);
    for(const near of compact?[false]:[false,true]){
      const r=road(w,compact?2*h:h,near);
      const {stations}=deck(street,r,{compact,gutter:gutter<0?undefined:gutter});
      layers.push(animateDeck(r,stations,sprites,compact));
    }
    paint();sync();
  };
  const ro=new ResizeObserver(layout);
  const io=new IntersectionObserver(items=>{shown=items[items.length-1].isIntersecting;sync()});
  const mo=new MutationObserver(sync);
  ro.observe(host);io.observe(host);
  if(world)mo.observe(world,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',sync);
  os.addEventListener('change',sync);
  window.addEventListener('resize',layout);
  layout();
  return ()=>{
    cancelAnimationFrame(frame);
    ro.disconnect();io.disconnect();mo.disconnect();
    document.removeEventListener('visibilitychange',sync);
    os.removeEventListener('change',sync);
    window.removeEventListener('resize',layout);
    base.remove();cars.remove();
  };
}

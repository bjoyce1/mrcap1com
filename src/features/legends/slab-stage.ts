import * as T from 'three';
import {buildFleetwood} from './fleetwood';
export {preloadFleetwood} from './fleetwood';

const ease=(x:number)=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)};
const fade=(x:number,a:number,b:number)=>ease((x-a)/(b-a));
// The stage keeps the scene clock, cues and speaker pulses; the Fleetwood rig owns the car, the camera and its shot change.
type SlabOpts={reduced:boolean;images:HTMLImageElement[];onCue?:(cue:'roll'|'lock'|'latch'|'drop'|'answer'|'ready')=>void;onFailure?:()=>void};
export function mountSlab(host:HTMLElement,opts:SlabOpts){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance',premultipliedAlpha:true});
 const el=renderer.domElement;el.style.cssText='position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none';
 el.setAttribute('aria-hidden','true');
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,1,16000);
 const frame=buildFleetwood(scene,camera,host,opts.images);
 function size(){
  const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
  const d=Math.min(devicePixelRatio||1,1.8,Math.sqrt(1550000/(w*h)));
  renderer.setSize(Math.round(w*d),Math.round(h*d),false);camera.aspect=w/h;
 }
 size();
 const pulses:{time:number;power:number}[]=[];
 let stopped=false,raf=0,started=0,next=0,last=0;
 function kick(power=1,delay=0){
  if(!stopped&&!opts.reduced)pulses.push({time:performance.now()+delay*1000,power});
 }
 const cues=[[0,'roll'],[2.06,'lock'],[2.66,'latch'],[3.41,'drop'],[3.89,'answer'],[4.38,'ready']] as const;
 function render(now:number){
  if(stopped)return;
  const t=opts.reduced?7:Math.max(0,(now-started)/1000);
  const track=fade(t,0,2.58);
  if(started)while(next<cues.length&&t>=cues[next][0]){
   const cue=cues[next++][1];
   if(cue==='drop'||cue==='answer')kick(cue==='drop'?1.14:.87);
   if(!opts.reduced||cue==='ready')opts.onCue?.(cue);
  }
  let bass=0,vibe=0;
  for(let i=pulses.length-1;i>=0;i--){
   const p=pulses[i],u=(now-p.time)/1000;
   if(u<0)continue;if(u>.82){pulses.splice(i,1);continue}
   const amp=p.power*(1-Math.exp(-138*u))*Math.exp(-6.1*u);
   bass+=amp*(1.26+.27*Math.sin(62*u));vibe+=amp*Math.sin(83*u);
  }
  bass=Math.min(1.15,bass);
  const braking=fade(t,1.84,2.02)*(1-fade(t,2.87,3.29));
  frame(t,bass,vibe,braking,opts.reduced);
  renderer.render(scene,camera);
  host.style.setProperty('--pt-bass',bass.toFixed(3));
  host.style.setProperty('--pt-pan',(1-track).toFixed(4));
 }
 function loop(now:number){
  if(stopped)return;
  if(now-last>=(now-started>5300&&!pulses.length?40:14)){render(now);last=now}
  if(!opts.reduced)raf=requestAnimationFrame(loop);
 }
 function dispose(){
  if(stopped)return;stopped=true;cancelAnimationFrame(raf);observer.disconnect();
  el.removeEventListener('webglcontextlost',lost);el.remove();
  const mats=new Set<T.Material>();
  scene.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();mats.add(o.material)}});
  mats.forEach(m=>{(m as T.MeshStandardMaterial).map?.dispose();m.dispose()});
  scene.clear();renderer.dispose();renderer.forceContextLoss();
 }
 function lost(e:Event){e.preventDefault();dispose();opts.onFailure?.()}
 const observer=new ResizeObserver(()=>{if(!stopped){size();if(opts.reduced)render(performance.now())}});
 el.addEventListener('webglcontextlost',lost);
 try{
  render(0);host.append(el);observer.observe(host);started=performance.now();
  raf=requestAnimationFrame(loop);
 }catch(e){dispose();throw e}
 return {kick,dispose};
}

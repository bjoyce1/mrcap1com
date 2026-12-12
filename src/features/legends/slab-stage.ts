import * as T from 'three';
import {buildFleetwood} from './fleetwood';
import {showTimes} from './fleetwood-motion';
import {buildApproach,roadMotion,DRIVE_IN} from './fleetwood-drive';
export {preloadFleetwood} from './fleetwood';
export {showTimes} from './fleetwood-motion';

const ease=(x:number)=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)};
const fade=(x:number,a:number,b:number)=>ease((x-a)/(b-a));
// The stage keeps the scene clock, cues and speaker pulses; the Fleetwood rig owns the car, the camera and its shot change.
type Cue=keyof typeof showTimes;
// The drive-in's own moments, read off its speed curve so the sound follows the picture: when the brakes come
// on, when the car stands still, and when the idle fades (the latch, on the shifted clock).
const when=(test:(t:number)=>boolean)=>{let t=0;while(t<DRIVE_IN&&!test(t))t+=.01;return +t.toFixed(2)};
export const driveTimes={brake:when(t=>roadMotion(t).accel>0)-.01,rest:when(t=>roadMotion(t).speed<=0),end:DRIVE_IN+showTimes.latch};
type SlabOpts={reduced:boolean;images:HTMLImageElement[];onCue?:(cue:Cue)=>void;onFailure?:()=>void};
export function mountSlab(host:HTMLElement,opts:SlabOpts){
 // The drawing buffer is kept between frames, so a resize or a recomposite never shows a cleared canvas.
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance',premultipliedAlpha:true,preserveDrawingBuffer:true});
 const el=renderer.domElement;el.style.cssText='position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none';
 el.setAttribute('aria-hidden','true');
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,1,16000);
 // One clock: the drive-in plays first on its own locked camera, then the parked shots run on elapsed minus
 // DRIVE_IN. Reduced motion skips the drive.
 const lead=opts.reduced?0:DRIVE_IN;
 const parked=new T.Group();scene.add(parked);
 const frame=buildFleetwood(parked,camera,host,opts.images);
 const approach=buildApproach(scene,camera,opts.images[3]);
 const shot=(driving:boolean)=>{approach.car.visible=driving;parked.visible=!driving};
 let box={w:1,h:1,top:0,stage:1,base:0},curb=false;
 // The parked 3/4 shot sees the street from higher up. Its backdrop is the same picture (curb at .56 of 1672x941)
 // sized to cover and placed so the curb sits just behind the far front tire, following the dolly.
 function street(on:boolean,height:number){
  if(on){
   const y=box.top+box.stage*T.MathUtils.clamp(.897-414/height,.16,.71);
   const b=Math.max(box.w*941/1672,box.h,y/.56,(box.h-y)/.44)*1.03,width=b*1672/941;
   if(!box.base){box.base=b;host.style.setProperty('--fw-bh',b.toFixed(1)+'px')}
   host.style.setProperty('--fw-bx',((box.w-width)*.28).toFixed(2)+'px');
   host.style.setProperty('--fw-by',(y-.56*b).toFixed(2)+'px');
   host.style.setProperty('--fw-bk',(b/box.base).toFixed(5));
  }
  if(on!==curb){curb=on;host.style.setProperty('--fw-hero',on?'1':'0')}
 }
 function size(){
  const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
  const d=Math.min(devicePixelRatio||1,1.8,Math.sqrt(1550000/(w*h)));
  const bw=Math.round(w*d),bh=Math.round(h*d);camera.aspect=w/h;
  // Measured on a resize only: the backdrop box is the full screen and starts above the stage.
  box={w,h:window.innerHeight,top:host.getBoundingClientRect().top,stage:h,base:0};
  // Setting a canvas size clears it, even to the same size, so only a real change resizes the buffer.
  if(bw===el.width&&bh===el.height)return false;
  renderer.setSize(bw,bh,false);return true;
 }
 size();
 // Cold-start guard: both shots, every plate and every shader go to the GPU before the clock starts, and the
 // result is read back. A shader that fails or a frame that comes back empty hands over to the still Fleetwood
 // instead of showing an empty street.
 let broken='';
 renderer.debug.onShaderError=(gl,program)=>{broken=gl.getProgramInfoLog(program)||'shader failed'};
 function warm(){
  const hidden:T.Object3D[]=[],maps=new Set<T.Texture>([approach.map]);
  // The drive-in first, at rest in frame, so its plate and both shaders are compiled and uploaded.
  shot(true);approach.frame(DRIVE_IN);
  renderer.initTexture(approach.map);renderer.compile(scene,camera);renderer.render(scene,camera);
  // Then both parked shots with every part shown, in the open pose, which is the frame that is read back.
  shot(false);frame(showTimes.ready+2,0,0,false);
  parked.traverse(o=>{
   if(!o.visible){o.visible=true;hidden.push(o)}
   const map=o instanceof T.Mesh?(o.material as T.MeshBasicMaterial).map:null;if(map)maps.add(map);
  });
  maps.forEach(map=>renderer.initTexture(map));
  renderer.compile(scene,camera);renderer.render(scene,camera);
  // The car sits low on a tall phone stage, so three rows are sampled from the middle down.
  const gl=renderer.getContext(),w=gl.drawingBufferWidth,row=new Uint8Array(w*4);
  let solid=0;
  for(const y of [.5,.35,.2]){
   gl.readPixels(0,Math.floor(gl.drawingBufferHeight*y),w,1,gl.RGBA,gl.UNSIGNED_BYTE,row);
   let n=0;for(let i=3;i<row.length;i+=4)if(row[i]>200)n++;
   solid=Math.max(solid,n);
  }
  hidden.forEach(o=>{o.visible=false});
  if(broken)throw new Error('713 stage shader: '+broken);
  if(solid<w*.1)throw new Error('713 stage drew an empty frame');
 }
 const pulses:{time:number;power:number}[]=[];
 let stopped=false,raf=0,started=0,next=0,last=0;
 function kick(power=1,delay=0){
  if(!stopped&&!opts.reduced)pulses.push({time:performance.now()+delay*1000,power});
 }
 // Every cue after the roll moves back once by the drive-in, so sounds, song and controls keep their order.
 const cues=(Object.entries(showTimes) as [Cue,number][]).map(([cue,sec]):[Cue,number]=>[cue,sec&&sec+lead]);
 function render(now:number){
  if(stopped)return;
  const elapsed=started?Math.max(0,(now-started)/1000):0,driving=elapsed<lead;
  const t=opts.reduced?7:Math.max(0,elapsed-lead);
  const track=fade(t,0,showTimes.lock+.52);
  if(started)while(next<cues.length&&(opts.reduced||elapsed>=cues[next][1])){
   const cue=cues[next++][0];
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
  // The parked rig still runs under the drive-in so the tap geometry is published; the drive then takes the camera.
  shot(driving);const m=frame(t,bass,vibe,opts.reduced);
  street(!driving&&m.isHero,m.height);
  if(driving)approach.frame(elapsed);
  renderer.render(scene,camera);
  host.style.setProperty('--pt-bass',bass.toFixed(3));
  host.style.setProperty('--pt-pan',(1-track).toFixed(4));
 }
 function loop(now:number){
  if(stopped)return;
  if(now-last>=(now-started>(lead+showTimes.ready)*1000+1100&&!pulses.length?40:14)){render(now);last=now}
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
 // A real resize redraws the current pose at once, in the same frame, on the running clock: cues, pulses and
 // music carry on untouched. Before the clock starts it redraws the opening pose.
 const observer=new ResizeObserver(()=>{
  if(stopped||!size())return;
  const now=performance.now();render(started?now:0);if(started)last=now;
 });
 el.addEventListener('webglcontextlost',lost);
 try{
  render(0);warm();render(0);host.append(el);observer.observe(host);
  // The clock starts on the first frame the browser actually presents, after both shots are on the GPU.
  raf=requestAnimationFrame(now=>{started=now;loop(now)});
 }catch(e){dispose();throw e}
 return {kick,dispose};
}

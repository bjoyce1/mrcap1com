import * as T from 'three';
import {buildFleetwood} from './fleetwood';
import {showTimes} from './fleetwood-motion';
export {preloadFleetwood} from './fleetwood';
export {showTimes} from './fleetwood-motion';

const ease=(x:number)=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)};
const fade=(x:number,a:number,b:number)=>ease((x-a)/(b-a));
// The stage keeps the scene clock, cues and speaker pulses; the Fleetwood rig owns the car, the camera and its shot change.
type Cue=keyof typeof showTimes;
type SlabOpts={reduced:boolean;images:HTMLImageElement[];onCue?:(cue:Cue)=>void;onFailure?:()=>void};
export function mountSlab(host:HTMLElement,opts:SlabOpts){
 // The drawing buffer is kept between frames, so a resize or a recomposite never shows a cleared canvas.
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance',premultipliedAlpha:true,preserveDrawingBuffer:true});
 const el=renderer.domElement;el.style.cssText='position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none';
 el.setAttribute('aria-hidden','true');
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,1,16000);
 const frame=buildFleetwood(scene,camera,host,opts.images);
 function size(){
  const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
  const d=Math.min(devicePixelRatio||1,1.8,Math.sqrt(1550000/(w*h)));
  const bw=Math.round(w*d),bh=Math.round(h*d);camera.aspect=w/h;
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
  const hidden:T.Object3D[]=[],maps=new Set<T.Texture>();
  scene.traverse(o=>{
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
 const cues=Object.entries(showTimes) as [Cue,number][];
 function render(now:number){
  if(stopped)return;
  const t=opts.reduced?7:Math.max(0,(now-started)/1000);
  const track=fade(t,0,showTimes.lock+.52);
  if(started)while(next<cues.length&&t>=cues[next][1]){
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
  frame(t,bass,vibe,opts.reduced);
  renderer.render(scene,camera);
  host.style.setProperty('--pt-bass',bass.toFixed(3));
  host.style.setProperty('--pt-pan',(1-track).toFixed(4));
 }
 function loop(now:number){
  if(stopped)return;
  if(now-last>=(now-started>showTimes.ready*1000+1100&&!pulses.length?40:14)){render(now);last=now}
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

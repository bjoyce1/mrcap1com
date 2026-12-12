import * as T from 'three';
import {buildSlab} from './slab-model';

const ease=(x:number)=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)};
const fade=(x:number,a:number,b:number)=>ease((x-a)/(b-a));
const lerp=T.MathUtils.lerp;
function garage(){
 // A dusk sky, dark buildings and long bright strips for the clear coat and spokes.
 const c=document.createElement('canvas');c.width=1024;c.height=512;
 const g=c.getContext('2d')!,sky=g.createLinearGradient(0,0,0,512);
 ['#60698c','#a3b8e2','#eacbbe','#ffca89','#47363c','#271522','#0a0c14','#3a2831','#39202d'].forEach((col,i)=>sky.addColorStop([0,.27,.4,.43,.45,.47,.54,.71,1][i],col));
 g.fillStyle=sky;g.fillRect(0,0,1024,512);
 for(let i=0;i<36;i++){
  const h=15+Math.sin(i*36)*12;g.fillStyle='#1a1628';g.fillRect(i*29,235-h,22,h+33);
  g.fillStyle=i%2?'#ffe2ae':'#d0dfff';g.fillRect(i*29+6,247-h,2,13);
 }
 for(const [x,y,w,h] of [[31,195,243,9],[340,147,320,16],[769,190,170,9],[80,250,180,4],[492,275,92,9],[801,248,193,6],[216,182,7,102],[605,154,9,130],[906,169,9,103]]){g.fillStyle='#fffbea';g.fillRect(x,y,w,h)}
 const tex=new T.CanvasTexture(c);tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace;return tex;
}
type SlabOpts={reduced:boolean;onCue?:(cue:'roll'|'lock'|'latch'|'drop'|'answer'|'ready')=>void;onFailure?:()=>void};
export function mountSlab(host:HTMLElement,opts:SlabOpts){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance',premultipliedAlpha:true});
 const el=renderer.domElement;el.style.cssText='position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none';
 el.setAttribute('aria-hidden','true');
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.095;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.035,65);
 const sky=garage();scene.environment=sky;scene.environmentIntensity=1.12;
 const makeLight=(col:number,p:number,x:number,y:number,z:number)=>{
  const l=new T.DirectionalLight(col,p);l.position.set(x,y,z);scene.add(l);return l;
 };
 makeLight(0xffdbbd,2.35,-4,5,3);makeLight(0xb0c7ff,1.18,4,4,-2);makeLight(0xff5550,.84,-1,.8,-4);
 const hit=makeLight(0xffb184,.2,1,1,4);
 const rig=buildSlab(scene);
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
  const wide=fade(t,.29,2.09),turn=fade(t,1.51,3.23),track=fade(t,0,2.58);
  const pop=fade(t,2.74,3.49);
  const spring=t<3.4?0:.031*Math.sin((t-3.4)*19)*Math.exp(-5*(t-3.4));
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
  const settle=t>2?Math.sin((t-2)*14)*Math.exp(-(t-2)*4):0;
  const braking=fade(t,1.84,2.02)*(1-fade(t,2.87,3.29));
  const roll=1-Math.pow(1-Math.min(t/2.21,1),2);
  rig.car.position.z=.18*(1-roll);
  rig.drive(roll*7.47,pop+spring,bass,vibe,braking,-settle*.027);
  hit.intensity=.17+bass*.99;
  const idle=opts.reduced?0:Math.sin((t-4.34)*.67)*fade(t,4.34,5.4);
  const yaw=lerp(1.30,.70,wide)-.604*turn+idle*.053;
  const aimX=lerp(-1.088,-.068,wide),aimY=lerp(.41,.744,wide)+.353*fade(t,2.71,3.34);
  const aimZ=lerp(.37,-.76,wide)+2.112*turn+.18*(1-roll);
  const distance=lerp(1.475,6.46,wide)-2.088*turn;
  const lift=lerp(-.079,.47,wide)-.774*turn-.14*pop;
  camera.position.set(aimX-Math.sin(yaw)*distance,aimY+lift+vibe*.011,aimZ+Math.cos(yaw)*distance);
  camera.lookAt(aimX+vibe*.006,aimY+vibe*.007,aimZ);
  const fit=(h:number,w:number)=>Math.max(h,w/camera.aspect);
  const open=fit(2.345,2.785),rolling=fit(2.386,5.95);
  const early=lerp(fit(.984,1.488),rolling,wide);
  const height=lerp(early,open,turn)*(1-.049*bass-.01*idle);
  camera.fov=Math.atan(height/(2*distance))*360/Math.PI;
  camera.updateProjectionMatrix();
  // Anchor the tires on the road as the view becomes taller than the car.
  const designHeight=lerp(lerp(.984,2.386,wide),2.345,turn);
  const sink=.342*Math.max(0,1-designHeight/lerp(early,open,turn));
  camera.projectionMatrix.elements[9]+=2*sink;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  host.style.setProperty('--pt-sink',(sink*100).toFixed(3)+'%');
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
  sky.dispose();scene.clear();renderer.dispose();renderer.forceContextLoss();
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

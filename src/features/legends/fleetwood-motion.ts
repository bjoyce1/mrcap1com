import * as T from 'three';
import {DRIVE_IN,rideAt} from './road-motion';

// Seconds on the same timeline as the 713 audio cues. The last 0.46 s of
// the lift transfer from the ram into the end stop before the bass hits.
export const showTimes={roll:0, lock:2.34, latch:3.01, drop:4.09, answer:4.57, ready:5.05} as const;
const step=(a:number,b:number,t:number)=>T.MathUtils.smoothstep(t,a,b);
const {sin,cos,exp,PI}=Math;
const mix=T.MathUtils.lerp;
// The lid as a hinged weight. The latch lets go and the seal pops it a few degrees, its own weight settles it back,
// then the struts take over, throw it up and lose their leverage near the top. A rubber stop catches it and it
// bounces. The struts push down on the car as they throw the lid and the stop yanks the car up when it arrives, so
// the body squats and then rocks from the same forces. Angles are in quarter turns; the body is in plate pixels.
const LID_STEP=1/480,ARRIVE=showTimes.drop-showTimes.latch-.04;
function throwLid(push:number,seconds:number){
 const n=Math.ceil(seconds/LID_STEP)+2,lid=new Float32Array(n),car=new Float32Array(n);
 let a=0,v=.62,y=0,vy=0,hit=0;const w=2*PI*1.35;
 for(let i=1;i<n;i++){
  const u=i*LID_STEP,over=a-1;
  let force=push*T.MathUtils.smoothstep(u,.17,.42)*(1-.74*a)-3.6*cos(Math.min(1,a)*PI/2)-1.5*v;
  if(over>0)force-=1250*over+17*v;
  v+=force*LID_STEP;a+=v*LID_STEP;
  if(a<0){a=0;v=Math.max(0,v)}
  if(a>=1&&!hit)hit=u;
  vy+=(-w*w*y-2*.2*w*vy-force*13)*LID_STEP;y+=vy*LID_STEP;
  lid[i]=a;car[i]=y;
 }
 return {lid,car,hit:hit||seconds};
}
let thrown:ReturnType<typeof throwLid>|undefined;
function lidAt(u:number){
 if(!thrown){
  // Find the strut force that brings the lid to its stop just ahead of the drop, so the picture lands on the beat.
  let lo=5,hi=60;
  for(let i=0;i<24;i++){const mid=(lo+hi)/2;if(throwLid(mid,2).hit>ARRIVE)lo=mid;else hi=mid}
  thrown=throwLid(hi,6);
 }
 if(u<=0)return {angle:0,body:0};
 const x=Math.min(thrown.lid.length-2,u/LID_STEP),i=Math.floor(x),k=x-i;
 return {angle:mix(thrown.lid[i],thrown.lid[i+1],k),body:mix(thrown.car[i],thrown.car[i+1],k)};
}
export function fleetwoodMotion(seconds:number,bass:number,vibe:number,aspect:number,reduced:boolean,shove=0){
  const t=reduced?7:seconds;
  const hit=reduced?0:Math.min(1.15,Math.max(0,bass));
  const isHero=t<showTimes.lock;
  // Reach the wide view early enough to read the entire side silhouette.
  const r=step(.055,1.93,t);
  const dolly=.93*(1-(1-r)**1.6)+.07*step(0,2.34,t);
  const head=step(2.34,3.135,t);
  const lid=reduced?{angle:1,body:0}:lidAt(t-showTimes.latch);
  // Past the stop the rubber gives a little; that part is kept apart so the lid's lighting never overshoots.
  const opening=Math.min(1,lid.angle),latch=lid.angle-opening;
  // The brake lights have been on since the side shot; the driver lets go before the trunk pops.
  const brake=1-step(2.81,3.14,t);
  const settle=reduced?0:rideAt(DRIVE_IN+t).heave+rideAt(DRIVE_IN+t).pitch*428+lid.body;
  // The camera approaches the fifth wheel, then makes room above the
  // hinge. Keep the bumper on the street and all speakers reachable.
  const finalH=Math.max(1118,1620/aspect);
  const wide=Math.max(840,1668/aspect),close=Math.max(450,690/aspect);
  const drift=reduced?0:step(4.28,6,t)*sin(.63*(t-4.28));
  const load=step(3.1,4.18,t);
  const height=isHero?mix(close,wide,dolly):Math.max(1092,1566/aspect,finalH*(1.061-.101*head+.040*load-.026*hit-.004*drift));
  const px=isHero?mix(-213,0,dolly)-19*sin(Math.PI*dolly):0;
  const jolt=reduced?0:vibe*1.1+settle+shove;
  const down=(isHero ? .897 : .938)-.5-(isHero?338:503)/height;
  const gold=step(4.05,4.45,t);
  return {t,hit,brake,opening,latch,isHero,height,dolly,px,jolt,down,gold};
}

// Chamber lighting follows actual surfaces, using the chrome, leather and
// lettering already present in the texture. The optical cues are one-shots.
const common=`
uniform float fTime;
uniform float fHit;
uniform float fLift;
uniform float fBrake;
float bell713(float x){ return exp(-x*x); }
float focus713(vec2 pos,vec2 center,vec2 radius){
 vec2 d=(pos-center)/radius;
 return exp(-dot(d,d));
}
`;
const begin=`
vec2 fpx=vec2(vMapUv.x,1.-vMapUv.y)*vec2(1536.,1024.);
float fx=fpx.x,fy=fpx.y;
float fLum=dot(diffuseColor.rgb,vec3(.24,.66,.10));
vec3 lightWarm=vec3(1.,.78,.51);
vec3 lightPearl=vec3(.68,.82,1.);
`;
const side=`
// Long, narrow sodium reflection travelling over the crown and chrome.
float fPass=smoothstep(.025,2.275,fTime);
float fStop=focus713(fpx,vec2(952.,526.),vec2(25.,112.))+focus713(fpx,vec2(1494.,474.),vec2(17.,86.));
diffuseColor.rgb+=vec3(.8,.045,.012)*fStop*fBrake;
float fLine=fx-(-220.+1960.*fPass)+.36*(fy-490.)+.0007*(fy-490.)*(fy-490.);
float fStrip=bell713(fLine/101.)*.13+bell713(fLine/17.)*.18;
float fClear=smoothstep(.016,.32,fLum);
float fWaist=bell713((fy-505.-.112*(fx-800.))/219.);
float fMetal=smoothstep(.055,.64,fLum)*smoothstep(565.,666.,fy);
diffuseColor.rgb+=lightWarm*fStrip*(.042+fClear*.69+fMetal)*fWaist;
diffuseColor.rgb+=lightPearl*bell713((fLine-120.)/260.)*.052*fClear;
`;
const tail=`
float fBrakeLens=focus713(fpx,vec2(269.,617.),vec2(33.,132.))+focus713(fpx,vec2(1265.,617.),vec2(33.,132.));
diffuseColor.rgb+=vec3(1.,.042,.01)*fBrakeLens*(fBrake*.53+.057*fHit);
float fSpare=length((fpx-vec2(767.,665.))/vec2(198.,190.));
float fChrome=smoothstep(.018,.44,fLum);
float fTrace=fx-.21*(fy-420.)-mix(100.,1360.,smoothstep(2.29,3.1,fTime));
diffuseColor.rgb+=lightPearl*fChrome*.44*bell713(fTrace/75.)*bell713((fSpare-.79)*2.75);
float fBeam=bell713((fx-770.)/675.)*bell713((fy-835.)/76.);
diffuseColor.rgb+=vec3(.15,.046,.017)*fChrome*fBeam*(fHit+fBrake*.5);
`;
const boot=`
if(fy<426.){
 // A dim etched tube lights up across the sign, with the smaller gold
 // letters switched on by the response beat. Only the existing ink lights.
 float fInk=smoothstep(.18,.61,fLum);
 float fTube=smoothstep(448.,488.,fx)*(1.-smoothstep(1048.,1088.,fx))*smoothstep(119.,143.,fy)*(1.-smoothstep(326.,348.,fy));
 float fWord=smoothstep(279.,294.,fy);
 float fPower=mix(smoothstep(3.68,3.824,fTime-(fx-453.)*.00056),smoothstep(4.08,4.32,fTime),fWord);
 float fRoom=.23+.77*smoothstep(.41,.99,fLift);
 diffuseColor.rgb*=fRoom*mix(1.,.074+fPower*(.93+.095*fHit),fInk*fTube);
 diffuseColor.rgb+=lightWarm*fInk*fTube*bell713((fPower-.73)/.24)*.27;
 float fEdge=fx-mix(178.,1360.,smoothstep(4.0,4.89,fTime))-.19*fy;
 diffuseColor.rgb+=lightWarm*bell713(fEdge/64.)*fInk*(1.-fTube)*.29;
}else{
 float fLive=smoothstep(.21,.96,fLift);
 float fBass=fHit*(.54+.46*fLive);
 float fR=length(vec2(abs(fx-766.)-211.,fy-617.));
 float fRim=bell713((fR-137.)/7.);
 float fRubber=bell713((fR-108.+4.*fHit)/14.);
 float fShine=smoothstep(.024,.49,fLum);
 diffuseColor.rgb*=.16+.84*fLive;
 diffuseColor.rgb+=lightWarm*fRim*fShine*(.045+.35*fBass);
 diffuseColor.rgb+=lightPearl*fRubber*(.37+.63*fShine)*.046*fBass;
}
`;

// Install once per rig. Share the clock across the textures. Shader sources
// stay constant across sessions and never access a previous playback instance.
export function installFleetwoodLights(root:T.Object3D,hero:T.Texture,closed:T.Texture,open:T.Texture){
 const uniforms={fTime:{value:0},fHit:{value:0},fLift:{value:0},fBrake:{value:0}};
 const seen=new Set<T.Material>();
 root.traverse(obj=>{
  if(!(obj instanceof T.Mesh))return;
  const m=obj.material;
  if(!(m instanceof T.MeshBasicMaterial)||seen.has(m)||!m.map)return;
  const kind=m.map===hero?'side':m.map===closed?'tail':m.map===open?'boot':'';
  if(!kind)return;
  seen.add(m);
  const code=kind==='side'?side:kind==='tail'?tail:boot;
  const old=m.onBeforeCompile.bind(m);
  m.onBeforeCompile=(shader,renderer)=>{
   old(shader,renderer);
   if(!shader.fragmentShader.includes('#include <alphatest_fragment>'))return;
   Object.assign(shader.uniforms,uniforms);
   shader.fragmentShader=common+shader.fragmentShader.replace('#include <alphatest_fragment>',
    '#include <alphatest_fragment>\n#ifdef USE_MAP\n{\n'+begin+code+'\n}\n#endif\n');
  };
  m.customProgramCacheKey=()=> '713-fleetwood-finish-2-'+kind;
  m.needsUpdate=true;
 });
 return (frame:ReturnType<typeof fleetwoodMotion>)=>{
  uniforms.fTime.value=frame.t;uniforms.fHit.value=frame.hit;uniforms.fLift.value=frame.opening;uniforms.fBrake.value=frame.brake;
 };
}

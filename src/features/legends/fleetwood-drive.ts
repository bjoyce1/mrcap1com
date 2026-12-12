import * as T from 'three';
import sideURL from './fleetwood-side.png';

// A side tracking shot before the existing Fleetwood close-up. The lateral
// axle plane is parallel to the sensor. Units below are in calibrated image
// pixels. 857 px between hubs, 111.6 px rolling radius. +Y points up.
const R=111.6, PP=285, BX=857, F=7650;
const tBrake=.86,tRest=2.64,brakeSec=tRest-tBrake;
export const DRIVE_IN=2.94;
const {sin,cos,PI}=Math;
const ramp=(t:number,a:number,b:number)=>T.MathUtils.smoothstep(t,a,b);
let incoming:Promise<HTMLImageElement>|undefined;
export function preloadApproach(){
 return incoming??=(()=>{const image=new Image();image.src=sideURL;
  return image.decode().then(()=>image).catch(e=>{incoming=undefined;throw e})})();
}

// Integral of the continuous velocity curve. Zero acceleration at the
// start and end of braking. No integration of distance from frame count.
export function roadMotion(t:number,distance=1792){
 const V=distance/(tBrake+.5*brakeSec);
 const q=T.MathUtils.clamp((t-tBrake)/brakeSec,0,1);
 const speed=V*(1-q*q*(3-2*q));
 const remaining=t<=tBrake?distance-V*Math.max(t,0):V*brakeSec*(.5-q+q**3-.5*q**4);
 const accel=6*V*q*(1-q)/brakeSec;
 return {remaining,speed,accel,radians:-remaining/R};
}
// Precompute the sprung mass response once. The body pivots independently
// of the wheel hubs; braking loads the front springs. Damp the rebound.
const Hz=180;
function suspension(){
 const values=new Float32Array(Math.ceil((DRIVE_IN+1)*Hz)+2);
 const w=2*PI*1.55,damp=.62;let v=0,q=0;
 for(let i=0;i<values.length;i++){
  const acceleration=roadMotion(i/Hz).accel/PP;
  const target=acceleration*.00375;
  v+=(w*w*(target-q)-2*w*damp*v)/Hz;q+=v/Hz;values[i]=q;
 }
 return values;
}
const response=suspension();
export function suspensionAngle(t:number){
 const x=T.MathUtils.clamp(t*Hz,0,response.length-2),lo=Math.floor(x);
 return T.MathUtils.lerp(response[lo],response[lo+1],x-lo);
}

// Project the very same front wheel photograph onto a shallow turned wheel
// with separate bead, gold stripe, rim, laced face and protruding hub.
// Both wheels share the unobstructed texture. The rear skirt occludes the
// top of the rear tire via the body aperture, independent of its rotation.
function wheelSurface(){
 const geometry=new T.BufferGeometry(),xyz:number[]=[],uv:number[]=[],idx:number[]=[];
 const path=[[0,20],[19,19],[25,17],[31,12],[65,5],[74,8],[78,5],[97,4],[101,3],[108,0],[111.6,-3]];
 const n=96;
 for(let j=0;j<path.length;j++)for(let i=0;i<=n;i++){
  const a=i/n*2*PI,r=path[j][0],x=r*cos(a),y=r*sin(a),k=j*(n+1)+i;
  xyz.push(x,y,path[j][1]);uv.push((269.5+x)/1536,1-(643.3-y)/1024);
  if(i<n&&j>0)idx.push(k-n-1,k,k+1,k-n-1,k+1,k-n);
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(idx);geometry.computeVertexNormals();
 return geometry;
}
const shaderHead=`
uniform float uTravel;
uniform float uBrake;
uniform float uBlur;
uniform float uRate;
`;
const shellFragment=`
vec2 px=vec2(vMapUv.x*1536.,(1.-vMapUv.y)*1024.);
vec2 f=px-vec2(269.5,643.3),r=px-vec2(1126.5,644.4);
// The chrome lips are part of the sprung body. The tires have room to move.
if(((length(f)<107.5 || (f.y>38. && abs(f.x)<min(103.,sqrt(max(0.,124.*124.-f.y*f.y))))) && px.y>531.+.0025*f.x*f.x) ||
   ((length(r)<108. || (r.y>38. && abs(r.x)<min(103.,sqrt(max(0.,124.*124.-r.y*r.y))))) && px.y>569.+.00188*r.x*r.x))discard;
float lum=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
float lampPos=px.x+(.24*(px.y-507.))-(uTravel*1880.-170.);
float bounce=exp(-pow(abs(lampPos)/121.,2.))*.14+exp(-pow(abs(lampPos)/18.,2.))*.13;
float surfaceGlow=smoothstep(.018,.39,lum);
diffuseColor.rgb+=vec3(.97,.77,.55)*surfaceGlow*bounce;
float lamp=length((px-vec2(1442.,530.))/vec2(13.,64.));
diffuseColor.rgb+=vec3(.83,.034,.009)*exp(-lamp*lamp)*uBrake;
float head=length((px-vec2(81.,543.))/vec2(36.,18.));
diffuseColor.rgb+=vec3(.63,.49,.32)*exp(-head*head);
`;
const wheelFragment=`
// Short symmetric shutter on the wires limits temporal aliasing without
// blurring the paint or dissolving the rim into a uniform grey circle.
vec2 dims=vec2(1536.,1024.);
vec2 center=vec2(269.5,1024.-643.3);
vec2 d=vMapUv*dims-center;
float radius=length(d);
if(radius<72. && radius>13.){
 vec3 integrated=diffuseColor.rgb;
 for(int j=-2;j<=2;j++){
  if(j==0)continue;
  float ang=float(j)*uBlur;
  float a=cos(ang),b=sin(ang);
  vec2 spun=vec2(a*d.x-b*d.y,b*d.x+a*d.y);
  integrated+=texture2D(map,(center+spun)/dims).rgb;
 }
 diffuseColor.rgb=integrated*.2;
}
float band=exp(-pow(abs(radius-67.)/11.,2.));
diffuseColor.rgb+=band*vec3(.07,.084,.103)*uRate;
`;
function finish(map:T.Texture,plate:boolean,uniforms:Record<string,{value:number}>){
 const material=new T.MeshBasicMaterial({map,alphaTest:.47,toneMapped:false,side:T.DoubleSide});
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.fragmentShader=shaderHead+shader.fragmentShader.replace('#include <alphatest_fragment>',
   '#include <alphatest_fragment>\n#ifdef USE_MAP\n{\n'+(plate?shellFragment:wheelFragment)+'\n}\n#endif\n');
 };
 material.customProgramCacheKey=()=>plate?'713-drive-body-v2':'713-drive-hubs-v2';
 return material;
}
export function buildApproach(scene:T.Scene,camera:T.PerspectiveCamera,image:HTMLImageElement){
 const car=new T.Group();scene.add(car);
 const uniform={uTravel:{value:0},uBrake:{value:0},uBlur:{value:0},uRate:{value:0}};
 const map=new T.Texture(image);
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.needsUpdate=true;
 // Put the body at z=0, the tires just behind the lips. Compensate the
 // depth difference in perspective so that their ground contacts match.
 const midX=-70,midY=-132;
 const sprung=new T.Group();sprung.position.set(midX,midY,0);car.add(sprung);
 const shell=new T.Mesh(new T.PlaneGeometry(1536,1024),finish(map,true,uniform));
 shell.position.set(-midX,-midY,0);sprung.add(shell);
 const rubber=new T.MeshBasicMaterial({color:'#100e12',toneMapped:false});
 const tires=[0,1].map(i=>{
  const unit=new T.Group(),x=midX+(i-.5)*BX;
  unit.position.set(x,midY,-22);
  const hub=new T.Mesh(wheelSurface(),finish(map,false,uniform));
  const backing=new T.Mesh(new T.CircleGeometry(R,96),rubber);backing.position.z=-5;
  unit.add(backing,hub);car.add(unit);return unit;
 });
 const pixels=new Uint8Array(64*64*4);
 for(let i=0;i<64;i++)for(let j=0;j<64;j++){
  const k=(i*64+j)*4;
  for(let c=0;c<3;c++)pixels[k+c]=255;
  const falloff=1-((i-31.5)/31.5)**2-((j-31.5)/31.5)**2;
  pixels[k+3]=255*Math.max(0,falloff)**2;
 }
 const soft=new T.DataTexture(pixels,64,64);soft.magFilter=T.LinearFilter;soft.minFilter=T.LinearFilter;soft.needsUpdate=true;
 const pool=(parent:T.Object3D,color:string,x:number,y:number,z:number,width:number,height:number,strength:number)=>{
  const mat=new T.MeshBasicMaterial({map:soft,color,opacity:strength,transparent:true,depthWrite:false,toneMapped:false});
  const o=new T.Mesh(new T.PlaneGeometry(width,height),mat);
  o.position.set(x,y,z);parent.add(o);return mat;
 };
 pool(car,'#05040c',0,-208,-43,1930,168,.96);
 for(const x of [midX-BX*.5,midX+BX*.5])pool(car,'#030108',x,midY-R+1,-44,384,46,1);
 const tail=pool(car,'#b00835',661,midY-R-8,-45,197,129,0);
 const front=pool(car,'#ffb862',-790,midY-R+9,-42,598,89,.235);
 const beam=pool(sprung,'#fee6be',-694-midX,-31-midY,9,141,72,.155);beam.blending=T.AdditiveBlending;
 const rear=pool(sprung,'#fa1923',674-midX,-15-midY,8,45,153,0);rear.blending=T.AdditiveBlending;
 car.visible=false;
 return {car,map,frame(t:number){
  // The camera stays locked until the car has completely stopped. Keep
  // a standard focal length across sizes; widen only the framing gate.
  const aspect=Math.max(.28,camera.aspect),height=Math.max(629,1638/aspect);
  const distance=Math.max(1792,785+.5*height*aspect);
  const m=roadMotion(t,distance);
  const amount=m.remaining/distance;
  const pressure=ramp(t,tBrake-.052,tBrake+.052);
  const pitch=suspensionAngle(t)*Math.min(1.3,distance/1792);
  car.position.x=m.remaining;
  sprung.rotation.z=pitch;
  sprung.position.y=midY-1.65*pitch/.012;
  for(const tire of tires){
   // Counter the perspective offset to keep both hubs aligned as the body travels.
   tire.position.x=midX+(tires.indexOf(tire)-.5)*BX;
   tire.position.x+=(tire.position.x+m.remaining)*12/F;
   tire.rotation.z=m.radians;
  }
  uniform.uTravel.value=1-amount;
  uniform.uRate.value=Math.min(1,m.speed/(PP*4));
  uniform.uBrake.value=pressure;
  uniform.uBlur.value=Math.min(.047,m.speed/R/205);
  tail.opacity=.025+.285*pressure;rear.opacity=.025+.33*pressure;
  front.opacity=.18+.039*(1-amount);
  camera.position.set(0,0,F);camera.up.set(0,1,0);camera.lookAt(0,0,0);
  camera.fov=2*Math.atan(height/(2*F))*180/Math.PI;camera.near=1;camera.far=2*F;
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[9]+=2*(.397-(132+R)/height);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
 }};
}

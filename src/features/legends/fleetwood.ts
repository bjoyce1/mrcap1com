// 713 photo-calibrated Fleetwood rig. Use this in the existing scene clock.
// The cut between focal lengths is at the brake cue. All panel UV coordinates
// refer to the three matching 1536 x 1024 transparent automotive plates.
import * as T from 'three';
// The low shot's plate with the still wheels lifted out; the turning ones are built in fleetwood-wheel.ts.
import heroURL from './fleetwood-rolling.webp';
import openURL from './fleetwood-open.png';
import closedURL from './fleetwood-closed.png';
import {fleetwoodMotion,installFleetwoodLights,showTimes} from './fleetwood-motion';
import {preloadApproach} from './fleetwood-drive';
import {buildSwanga} from './fleetwood-wheel';
import {DRIVE_IN,rideAt,roadMotion} from './road-motion';

export const fleetwoodStill=openURL;
type Plate=[number,number,number,number];
const W=1536,H=1024,F=7650;
const {sin,cos,exp,PI}=Math;
const mix=T.MathUtils.lerp;
let warming:Promise<HTMLImageElement[]>|undefined;
export function preloadFleetwood(){
 // Hero, closed and open plates, then the side plate for the drive-in: all four are decoded before a mount.
 return warming??=Promise.all([...[heroURL,closedURL,openURL].map(url=>{
  const image=new Image();image.decoding='async';image.src=url;
  return image.decode().then(()=>image);
 }),preloadApproach()]).catch(e=>{warming=undefined;throw e});
}
const place=(p:T.Object3D,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);return g};
function make<TG extends T.BufferGeometry,TM extends T.Material>(p:T.Object3D,g:TG,m:TM,x=0,y=0,z=0){
 const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o;
}
function paint(tex:T.Texture){return new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,alphaTest:.44,toneMapped:false})}
// The body rides on its springs while the tires stay on the road: each plate lifts its painted body by "lift" and
// leaves the tires, and everything bolted to the axles, where they are.
type Lift={value:T.Vector2};
const heroBody=`
float carried(vec2 p){
 float rear=min(length((p-vec2(563.,672.))/vec2(88.,166.)),length((p-vec2(626.,742.))/vec2(116.,108.)));
 float front=min(length((p-vec2(86.,532.))/vec2(31.,93.)),length((p-vec2(118.,575.))/vec2(56.,56.)));
 float caps=min(length(p-vec2(452.,688.))/25.,length(p-vec2(20.,531.))/14.);
 return smoothstep(1.,1.3,min(min(rear,front),caps));
}
float lifted(vec2 p){return mix(uLift.x,uLift.y,(p.x-86.)/477.);}
`;
const tailBody=`
float carried(vec2 p){
 float side=smoothstep(190.,206.,p.x)*(1.-smoothstep(1330.,1346.,p.x));
 float tire=max(1.-smoothstep(88.,104.,abs(p.x-288.)),1.-smoothstep(88.,104.,abs(p.x-1248.)));
 return side*(1.-tire*smoothstep(905.,985.,p.y));
}
float lifted(vec2 p){return uLift.x;}
`;
function sprung(m:T.MeshBasicMaterial,lift:Lift,body:string){
 m.onBeforeCompile=shader=>{
  shader.uniforms.uLift=lift;
  shader.fragmentShader='uniform vec2 uLift;\n'+body+shader.fragmentShader.replace('#include <map_fragment>',
   'vec2 bp=vec2(vMapUv.x,1.-vMapUv.y)*vec2(1536.,1024.);\ndiffuseColor*=texture2D(map,vMapUv-vec2(0.,lifted(bp)*carried(bp)/1024.));');
 };
 return m;
}
function dye(color:string){return new T.MeshBasicMaterial({color,side:T.DoubleSide,toneMapped:false})}
function surface(p:T.Object3D,material:T.MeshBasicMaterial,rect:Plate,z:number){
 const [x,y,r,b]=rect;
 const geo=new T.PlaneGeometry(r-x,b-y);
 const uv=geo.getAttribute('uv');
 for(let i=0;i<4;i++)uv.setXY(i,(x+uv.getX(i)*(r-x))/W,1-(b-uv.getY(i)*(b-y))/H);
 return make(p,geo,material,(x+r-W)/2,(H-y-b)/2,z);
}
function oval(p:T.Object3D,c:string,x:number,y:number,z:number,w:number,h:number,alpha:number){
 const pixels=new Uint8Array(96*96*4);
 for(let j=0;j<96;j++)for(let i=0;i<96;i++){
  const a=1-((i-47.5)/47.5)**2-((j-47.5)/47.5)**2,k=(j*96+i)*4;
  pixels[k]=pixels[k+1]=pixels[k+2]=255;pixels[k+3]=255*Math.max(0,a)**2;
 }
 const map=new T.DataTexture(pixels,96,96);map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
 const m=new T.MeshBasicMaterial({color:c,map,transparent:true,opacity:alpha,depthWrite:false,toneMapped:false});
 return make(p,new T.PlaneGeometry(w,h),m,x-W/2,H/2-y,z);
}
function cone(p:T.Object3D,map:T.Texture,cx:number){
 const cy=617;
 // Outer rubber stays clamped. Cone wall, dust cap and flexible surround
 // have separate radii and axial displacement. Use the original fabric grain.
 const profile=[
  [0,35,1,0],[19,32,1,1],[43,23,1,5],[51,14,1,9],[53,9,1,10],
  [59,10,.985,11],[77,15,.92,12],[95,22,.78,10],[99,25,.7,9],
  [105,33,.5,7],[111,34,.35,5],[117,31,.12,2],[121,24,0,0],[123,16,0,0]
 ];
 const n=80,stride=n+1,len=profile.length*stride;
 const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(len*3),3);
 const uv=new T.BufferAttribute(new Float32Array(len*2),2),colors=new T.BufferAttribute(new Float32Array(len*3),3);
 const indices:number[]=[],c:number[]=[],s:number[]=[];
 for(let i=0;i<=n;i++){c.push(cos(i*2*PI/n));s.push(sin(i*2*PI/n))}
 profile.forEach(([r],j)=>{
  for(let i=0;i<=n;i++){
   const k=j*stride+i;uv.setXY(k,(cx+r*c[i])/W,1-(cy-r*s[i])/H);
   if(i<n&&j)indices.push(k-stride,k,k+1,k+1,k-stride+1,k-stride);
  }
 });
 pos.setUsage(T.DynamicDrawUsage);colors.setUsage(T.DynamicDrawUsage);
 geo.setAttribute('position',pos);geo.setAttribute('uv',uv);geo.setAttribute('color',colors);geo.setIndex(indices);
 const m=paint(map);m.vertexColors=true;
 const o=make(p,geo,m,cx-W/2,H/2-cy,10);o.frustumCulled=false;
 return (a:number,v:number)=>{
  const excursion=Math.min(1.25,Math.max(0,a+.18*v));
  profile.forEach(([r,z,kick,flex],j)=>{
   const rad=r+flex*excursion;
   for(let i=0;i<=n;i++){
    const k=j*stride+i;
    pos.setXYZ(k,rad*c[i],Math.max(-121,rad*s[i]),z+kick*(62*excursion+v*8));
    const spec=(.72+.22*c[i]+.29*s[i])*(j===7||j===4?1.65:.67);
    const light=1+excursion*kick*spec;
    colors.setXYZ(k,light,light*.991,light+.11*excursion);
   }
  });
  pos.needsUpdate=colors.needsUpdate=true;
 };
}

export function buildFleetwood(scene:T.Object3D,camera:T.PerspectiveCamera,host:HTMLElement,images:HTMLImageElement[]){
 const [hero,closed,open]=images.slice(0,3).map(im=>{
  const map=new T.Texture(im);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.needsUpdate=true;return map;
 });
 const lead=place(scene),rear=place(scene);
 oval(lead,'#08050e',772,705,-11,1880,360,.95);
 oval(lead,'#06040c',597,831,-3,563,78,.98);
 oval(lead,'#06040c',140,620,-3,310,53,.94);
 const heroLift:Lift={value:new T.Vector2()},tailLift:Lift={value:new T.Vector2()};
 surface(lead,sprung(paint(hero),heroLift,heroBody),[0,0,W,H],0);
 // Rear and front wheels at the places, sizes and axle angles measured from the plate.
 const NEAR=200;
 const wheels=([[569,672,156.2,.507,-131,-11,.36],[91,532,83.9,.317,-71,1,.36]] as const).map(([x,y,size,facing,ax,ay])=>{
  const s=buildSwanga({lacing:true,cap:false}),reach=Math.sqrt(1-facing*facing)/Math.hypot(ax,ay);
  s.hub.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(ax*reach,ay*reach,facing));
  s.hub.scale.setScalar(size*(F-NEAR)/F);lead.add(s.hub);
  return {...s,x:x-W/2,y:H/2-y};
 });
 const glint=oval(lead,'#fff5dc',453,691,8,41,39,0);
 const sun=oval(lead,'#ffb269',295,484,8,220,9,0);
 // The body plate is a flat picture of a deep car: its cabin has to sit behind the raised lid, whose hinge is 388
 // back. The plate and its ground shadows are set behind the hinge and enlarged by the same ratio, so they
 // project exactly where they did and the open lid, sign and struts draw in front of the rear glass.
 const BACK=400,back=place(rear,0,0,-BACK);back.scale.set((F+BACK)/F,(F+BACK)/F,1);
 oval(back,'#05030c',768,974,-14,1560,179,.97);
 for(const x of [300,1236])oval(back,'#05030b',x,1012,-8,520,64,.95);
 // The matched body and rear glass remain stationary under the lid assembly.
 surface(back,sprung(paint(closed),tailLift,tailBody),[0,0,W,H],-4);
 const body=place(rear);
 const rack=surface(body,paint(open),[307,427,1225,790],1);
 const inside=place(body);const left=cone(inside,open,555),right=cone(inside,open,977);
 // The lenses themselves are lit on the plate by the motion shader; only their soft reflection on the street is added here.
 const roads=[269,1266].map(x=>{
  const road=oval(back,'#de1a3c',x,1001,-6,211,156,0);
  road.material.blending=T.AdditiveBlending;
  return road;
 });
 const leds=Array.from({length:13},(_,i)=>make(inside,new T.BoxGeometry(4.3,1,2),dye(i%4===0?'#ff7336':'#ffd37c'),(i-6)*6,-150,9));
 const hinge=place(body,0,91,-388);
 // Outside skin on the vertical return. The quilted interior runs along
 // the underside of the deck at 90 degrees and pivots into view.
 // The outer skin and its backing hang from the lid's rear edge as one lip. Flat boxes behind a curved lid show as
 // a rectangular matte once it is open, so nothing backs the quilted deck (it is painted on both faces) and the
 // lip folds away as it turns edge-on: the open plate already carries the lid's own drawn edge.
 const lip=place(hinge);
 const fascia=surface(lip,paint(closed),[310,414,1226,789],399);
 fascia.position.y-=91;
 const deck=surface(hinge,paint(open),[329,9,1207,433],198);
 deck.rotation.x=PI/2;deck.position.y=-8;
 const lining=dye('#280e2d'),edge=dye('#662473');
 make(lip,new T.BoxGeometry(909,364,6),lining,0,-179,393);
 make(lip,new T.BoxGeometry(909,6,8),edge,0,-359,390);
 const arms=[-1,1].map(s=>{
   const base=new T.Vector3(s*382,7,8);
   const arm=make(inside,new T.CylinderGeometry(3.3,4.1,1,14),dye('#e4d7c8'));
   const sleeve=make(inside,new T.CylinderGeometry(4.7,5.2,1,14),dye('#535066'));
   return (angle:number)=>{
     const top=new T.Vector3(s*379,-10,128).applyAxisAngle(new T.Vector3(1,0,0),angle).add(hinge.position);
     const axis=top.sub(base),length=axis.length();axis.normalize();
     for(const [o,l] of [[arm,length],[sleeve,length*.42]] as const){
       o.scale.y=l;o.position.copy(base).addScaledVector(axis,l*.5);
       o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis);
     }
   }
 });
 const up=new T.Vector3(0,1,0);
 // One set of lights per rig, installed before the first render. All timing below comes from fleetwoodMotion.
 const light=installFleetwoodLights(scene,hero,closed,open);
 return (time:number,bass:number,vibe:number,reduced:boolean,shove=0)=>{
  const m=fleetwoodMotion(time,bass,vibe,Math.max(.19,camera.aspect),reduced,shove);
  const {t,hit:a,opening,latch,isHero,height,dolly,px,jolt,down}=m;
  light(m);
  lead.visible=isHero;rear.visible=!isHero;

  rack.visible=opening>.001;inside.visible=opening>.245;
  hinge.rotation.x=-PI*.5*(opening+latch)+vibe*.0055;
  for(const f of arms)f(hinge.rotation.x);
  // Once the lid has reached its stop the lip stays folded, so a bounce never flashes its edge.
  const fold=t>showTimes.drop-.06?0:1-T.MathUtils.smoothstep(opening,.7,.985);lip.visible=fold>.012;lip.scale.y=Math.max(.012,fold);
  for(const road of roads)road.material.opacity=.04+.2*m.brake+.06*a;
  const activity=.5+.5*sin(t*12);
  if(inside.visible){
   left(a,vibe);right(a,vibe);
   leds.forEach((o,i)=>{
    const h=2+m.gold*Math.min(62,a*(26+21*(.5+.5*cos(i*1.91+t*8))+14*activity));
    o.scale.y=h;o.position.y=-160+h/2;
   });
  }
  camera.up.copy(up);camera.position.set(px,0,F);camera.lookAt(px,0,0);
  camera.fov=2*Math.atan(height/(2*F))*180/PI;camera.near=F-1000;camera.far=F+1300; // a tight depth range: the lid's skin, lining and sign sit only a few units apart
  camera.updateProjectionMatrix();camera.projectionMatrix.elements[9]+=2*down;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  glint.material.opacity=.9*exp(-(((t-.49)/.088)**2));
  sun.material.opacity=.45*sin(PI*dolly);sun.position.x=mix(-620,-350,dolly);

  // Low shot: the wheels keep turning by the same distance the road moves, and the body leans on its springs.
  // The near rear corner is about 1.45 times the side plate's scale, the far front corner about .75.
  if(isHero){
   const at=DRIVE_IN+t,road=roadMotion(at),ride=rideAt(at);
   heroLift.value.set((ride.heave-ride.pitch*428)*.75,(ride.heave+ride.pitch*428)*1.45+vibe);
   const k=(F-NEAR)/F;
   for(const w of wheels){w.hub.position.set(w.x*k+px*(1-k),w.y*k,NEAR);w.spin.rotation.z=road.radians}
  }
  tailLift.value.set(jolt,0);body.position.y=jolt;
  const center=.5+down+105/height;
  host.style.setProperty('--pt-sink',((down)*100).toFixed(3)+'%');
  host.style.setProperty('--fw-center',(center*100).toFixed(3)+'%');
  host.style.setProperty('--fw-span',((701/height)*host.clientHeight).toFixed(1)+'px');
  host.style.setProperty('--fw-height',((256/height)*host.clientHeight).toFixed(1)+'px');
  return m;
 };
}

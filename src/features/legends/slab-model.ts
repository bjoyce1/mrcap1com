import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
type Parent=T.Object3D;
type V=[number,number,number];
const pi=Math.PI;
const standard=(color:string,metalness=0,roughness=.4)=>new T.MeshStandardMaterial({color,metalness,roughness});
const lamp=(color:string)=>new T.MeshBasicMaterial({color,toneMapped:false});
const group=(p:Parent,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);return g};
function add(p:Parent,geo:T.BufferGeometry,m:T.Material,x:number,y:number,z:number){
 const obj=new T.Mesh(geo,m);obj.position.set(x,y,z);p.add(obj);return obj;
}
const box=(p:Parent,m:T.Material,w:number,h:number,d:number,x:number,y:number,z:number,r=0)=>add(p,r?new RoundedBoxGeometry(w,h,d,r<.025?1:2,r):new T.BoxGeometry(w,h,d),m,x,y,z);
function disc(p:Parent,m:T.Material,r:number,t:number,x:number,y:number,z:number,front=r){
 const o=add(p,new T.CylinderGeometry(front,r,t,r<.03?10:r<.112?24:48),m,x,y,z);o.rotation.x=pi/2;return o;
}
function ring(p:Parent,m:T.Material,r:number,t:number,x:number,y:number,z:number){
 return add(p,new T.TorusGeometry(r,t,t<.012?6:8,r<.1?24:p.scale.x<.1?30:64),m,x,y,z);
}
const unitY=new T.Vector3(0,1,0);
function rod(p:Parent,m:T.Material,a:V,b:V,r:number){
 const s=new T.Vector3(...a),v=new T.Vector3(...b).sub(s),mid=s.addScaledVector(v,.5);
 const mesh=add(p,new T.CylinderGeometry(r,r,v.length(),6,1,true),m,mid.x,mid.y,mid.z);
 mesh.quaternion.setFromUnitVectors(unitY,v.normalize());return mesh;
}
// Batch machined parts locally. Leave the cone, wheel, deck and body pivots separate.
function batch(p:Parent){
 const grouped=new Map<T.Material,T.Mesh[]>();
 for(const c of p.children){
  if(!(c instanceof T.Mesh)){batch(c);continue}
  if(!grouped.has(c.material))grouped.set(c.material,[]);
  grouped.get(c.material)!.push(c);
 }
 grouped.forEach((o,m)=>{
  if(o.length<2 || o.some(c=>!c.geometry.hasAttribute("uv")))return;
  const parts=o.map(c=>{c.updateMatrix();const g=c.geometry.index?c.geometry.toNonIndexed():c.geometry.clone();return g.applyMatrix4(c.matrix)});
  const solid=mergeGeometries(parts,false);parts.forEach(g=>g.dispose());
  if(!solid)return;
  o.forEach(c=>{p.remove(c);c.geometry.dispose()});add(p,solid,m,0,0,0);
 });
}
function canvasMat(w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 paint(canvas.getContext('2d')!);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
}
const graphic=(p:Parent,m:T.Material,w:number,h:number,x:number,y:number,z:number)=>add(p,new T.PlaneGeometry(w,h),m,x,y,z);
function leather(){
 const m=canvasMat(512,256,c=>{
  c.fillStyle='#481021';c.fillRect(0,0,512,256);
  for(let i=-2;i<10;i++)for(let j=-2;j<7;j++){
   const x=i*80+(j%2)*40,y=j*32;
   const light=c.createRadialGradient(x-4,y-9,3,x,y,36);
   light.addColorStop(0,'#8c2137');light.addColorStop(.58,'#561125');light.addColorStop(1,'#220917');
   c.fillStyle=light;c.beginPath();c.moveTo(x-40,y);c.lineTo(x,y-32);c.lineTo(x+40,y);c.lineTo(x,y+32);c.closePath();c.fill();
   c.strokeStyle='#d78368';c.setLineDash([4,4]);c.lineWidth=.9;c.stroke();
  }
 });
 m.transparent=false;m.depthWrite=true;return m;
}
function sign(){
 return canvasMat(1536,608,c=>{
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  c.font='italic bold 272px "Brush Script MT","Segoe Script",Georgia,serif';
  c.lineWidth=15;c.strokeStyle='#4c0817';c.strokeText('South Park',770,264,1310);
  for(const [blur,stroke] of [[62,16],[19,9],[5,3]] as const){
   c.lineWidth=stroke;c.strokeStyle=blur===62?'#f42731':blur===19?'#ff8765':'#fff2cc';
   c.shadowColor='#ff263f';c.shadowBlur=blur;c.strokeText('South Park',768,245,1310);
  }
  c.shadowBlur=6;c.shadowColor='#ff754a';c.fillStyle='#ffead4';c.fillText('South Park',768,245,1310);
  c.font='bold 86px Arial';c.fillStyle='#ffe3a0';
  // Give each letter its own position, independent of browser word spacing.
  [...'COALITION'].forEach((letter,i)=>c.fillText(letter,768+(i-4)*76,468,72));
  for(const s of [-1,1]){
   c.fillRect(768+475*s-(s===-1?166:0),464,166,5);
   c.beginPath();for(let i=0;i<10;i++){const a=i*pi/5-pi/2,r=i%2?16:39;c.lineTo(768+s*404+r*Math.cos(a),466+r*Math.sin(a))}c.fill();
  }
 });
}
function plate(){
 return canvasMat(600,280,c=>{
  c.fillStyle='#111019';c.fillRect(0,0,600,280);c.textAlign='center';c.fillStyle='#fff0ca';
  c.font='bold 43px Arial';c.fillText('★   T E X A S   ★',300,52);
  c.font='bold 146px Impact, sans-serif';c.fillText('SPC 713',300,212,531);
  c.fillStyle='#f4bd71';c.font='bold 24px Arial';c.fillText('H O U S T O N',300,257);
 });
}
export function buildSlab(scene:T.Scene){
 const car=group(scene),body=group(car),wheelPivots:T.Group[]=[],cones:T.Group[]=[];
 const red=new T.MeshPhysicalMaterial({color:'#a40522',metalness:.55,roughness:.23,clearcoat:1,clearcoatRoughness:.082});
 const ox=standard('#4e071a',.4,.25),chrome=standard('#faf8f4',.97,.125),gold=standard('#f4b348',.88,.19);
 const rubber=standard('#15141a',0,.62),leatherBlack=standard('#150f15',.1,.39),glass=standard('#151823',.6,.115);
 const shell=standard('#e5bf89',.22,.33),charcoal=standard('#272329',.4,.26),edge=standard('#0e0b12',.6,.225);
 const amber=lamp('#ffbc63'),coral=lamp('#ff2716'),brake=lamp('#ffb5a1'),line=lamp('#ffe092'),cream=standard('#f5e2c6',.08,.4);
 const quilt=leather(),sideWall=standard('#22212a',.14,.65),goldLine=lamp('#dfa157');
 const mat=canvasMat(128,128,c=>{const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#030108fd');g.addColorStop(.56,'#030109ee');g.addColorStop(1,'#01010a00');c.fillStyle=g;c.fillRect(0,0,128,128)});
 graphic(car,mat,3.93,8.3,0,.012,-.92).rotation.x=-pi/2;
 const spill=canvasMat(128,256,c=>{c.scale(1,2);const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#fc240093');g.addColorStop(1,'#df000000');c.fillStyle=g;c.fillRect(0,0,128,128)});spill.blending=T.AdditiveBlending;
 // A boxed ladder frame and deeply inset wheel tubs.
 box(body,edge,1.58,.58,5.18,0,.59,-1.14,.088);
 box(body,red,1.955,.27,4.51,0,.881,-1.55,.075);
 box(body,red,2.022,.122,4.51,0,.872,-1.55,.054);
 box(body,red,1.98,.145,1.46,0,.93,-3.094,.052);
 box(body,chrome,2.11,.135,.25,0,.401,-3.88,.054);
 box(body,glass,1.687,.284,.076,0,.727,-3.837,.024);
 for(let j=-21;j<22;j++)box(body,chrome,.013,.267,.035,j*.038,.732,-3.888);
 // Faceted pillarless coupe glasshouse, low cream landau roof and brightwork.
 const cab=new T.BufferGeometry(),points=[
 [-.951,.976,-2.59],[.951,.976,-2.59],[.95,.99,.769],[-.95,.99,.769],
 [-.81,1.426,-1.793],[.81,1.426,-1.793],[.82,1.426,.155],[-.82,1.426,.155]
 ];
 cab.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
 cab.setIndex([1,0,4,1,4,5,2,1,5,2,5,6,3,2,6,3,6,7,0,3,7,0,7,4,4,7,6,4,6,5]);
 const flat=cab.toNonIndexed();flat.computeVertexNormals();cab.dispose();glass.side=T.DoubleSide;add(body,flat,glass,0,0,0);
 box(body,red,1.714,.102,2.052,0,1.437,-.825,.05);
 box(body,cream,1.731,.112,.989,0,1.45,-.284,.05);
 box(body,chrome,1.744,.1,.033,0,1.448,-.777,.015);
 rod(body,chrome,[-.841,1.41,.157],[.841,1.41,.157],.022);
 for(const s of [-1,1]){
  const x=s*1.002;
  rod(body,chrome,[s*.957,.981,-2.59],[s*.816,1.443,-1.8],.032);
  rod(body,chrome,[s*.852,1.407,-1.82],[s*.852,1.407,.182],.017);
  rod(body,chrome,[s*.971,.988,-2.62],[s*.965,.988,.79],.023);
  rod(body,chrome,[s*.965,.978,-.415],[s*.837,1.407,-.414],.02);
  rod(body,cream,[s*.885,.989,.562],[s*.787,1.42,.031],.126);
  rod(body,chrome,[s*.862,.99,.734],[s*.796,1.42,.19],.028);
  // One solid quarter panel with cutouts for whitewall tires.
  const arch=new T.Shape();arch.moveTo(-3.86,.331);
  for(const z of [-2.786,.363]){
   arch.lineTo(z-.421,.331);for(let k=0;k<=24;k++){const a=pi*k/24;arch.lineTo(z-.42*Math.cos(a),.36+.413*Math.sin(a))}
   for(let k=0;k<24;k++){const v=(a:number):V=>[x*1.017,.353+.43*Math.sin(a),z-.43*Math.cos(a)];rod(body,chrome,v(k*pi/24),v((k+1)*pi/24),.012)}
   const wh=group(car,s*.905,.361,z);wh.rotation.y=s*pi/2;wheelPivots.push(wh);
   disc(wh,rubber,.356,.187,0,0,0);
   for(let tread=-1;tread<=1;tread++)ring(wh,rubber,.35,.009,0,0,tread*.05);
   ring(wh,sideWall,.297,.061,0,0,.067);
   ring(wh,cream,.263,.017,0,0,.119);
   ring(wh,goldLine,.286,.0055,0,0,.129);
   spoke(wh,.131,1);
   graphic(car,mat,.982,1.6,s*.955,.017,z).rotation.x=-pi/2;
  }
  arch.lineTo(1.558,.331);arch.lineTo(1.555,1.027);arch.lineTo(1.507,1.059);arch.lineTo(.61,1.04);arch.lineTo(-2.633,.99);arch.lineTo(-3.865,.91);arch.closePath();
  const g=new T.ExtrudeGeometry(arch,{depth:.179,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.016,bevelThickness:.014});
  const f=add(body,g,red,s*.913,.01,0);f.rotation.y=-pi/2;f.position.x+=.0895;
  box(body,chrome,.035,.036,5.415,x*1.014,.836,-1.15,.013);
  box(body,ox,.022,.02,5.412,x*1.016,.819,-1.15,.007);
  rod(body,gold,[x*1.016,.931,-3.47],[x*1.016,.986,1.53],.006);
  for(const [z,w] of [[-3.538,.61],[-1.211,2.28],[1.19,.67]])box(body,chrome,.036,.08,w,x*1.011,.361,z,.01);
  box(body,ox,.011,.573,.013,x*1.017,.654,-.232);
  box(body,chrome,.04,.051,.205,x*1.025,.902,-.408,.016);
  box(body,edge,.023,.02,.178,x*1.038,.898,-.408);
  box(body,chrome,.143,.043,.089,x*1.03,1.037,-2.16,.021);
  box(body,red,.224,.119,.136,x*1.125,1.09,-2.18,.051);
  box(body,chrome,.193,.096,.025,x*1.125,1.09,-2.119,.012);
  box(body,glass,.166,.075,.018,x*1.125,1.09,-2.105,.008);
  box(body,amber,.022,.065,.165,x*1.024,.74,-3.672,.01);
  box(body,coral,.022,.057,.111,x*1.024,.57,1.37,.01);
 }
 function spoke(p:Parent,z:number,k:number){
  const w=group(p,0,0,z);w.scale.setScalar(k);
  disc(w,charcoal,.243,.041,0,0,-.02);ring(w,chrome,.225,.021,0,0,.014);
  ring(w,gold,.201,.008,0,0,.023);
  // Cross-laced wires continue well past the lip into a polished elbow.
  disc(w,chrome,.068,.273,0,0,.135,.045);ring(w,gold,.047,.008,0,0,.272);
  for(let i=0;i<44;i++){
   const a=i*2*pi/44;
   for(const b of [-1,1]){
    const point=(angle:number,r:number,z:number):V=>[Math.cos(angle)*r,Math.sin(angle)*r,z];
    rod(w,b===1||i%6?chrome:gold,point(a,.211,.022),point(a+b*.56,b>0?.063:.05,b>0?.081:.259),.00355);
   }
  }
  ring(w,chrome,.049,.011,0,0,.26);disc(w,gold,.045,.081,0,0,.31,.028);
  disc(w,chrome,.03,.054,0,0,.373,.009);
 }

 // Trunk well, brushed sill, chrome bumper and molded audio rack.
 box(body,red,2.02,.21,.951,0,.402,1.106,.038);
 box(body,chrome,2.142,.16,.225,0,.336,1.565,.045);
 box(body,edge,2.09,.047,.047,0,.33,1.665,.014);
 box(body,chrome,1.71,.032,.053,0,.477,1.571,.012);
 box(body,edge,1.674,.57,.53,0,.745,1.08,.03);
 box(body,shell,1.646,.54,.098,0,.757,1.358,.034);
 box(body,ox,1.582,.503,.047,0,.755,1.414,.019);
 graphic(body,quilt,1.55,.478,0,.756,1.439);
 box(body,gold,.438,.224,.063,0,.339,1.694,.023);
 graphic(body,plate(),.404,.192,0,.337,1.727);
 for(const s of [-1,1]){
  const x=s*.93;
  box(body,chrome,.205,.562,.107,x,.752,1.546,.024);
  box(body,edge,.162,.53,.085,x,.752,1.568,.021);
  box(body,ox,.147,.502,.089,x,.752,1.573,.017);
  for(let i=0;i<15;i++)box(body,i===4?amber:coral,.121,.024,.018,x,.53+i*.032,1.615,.005);
  box(body,brake,.012,.475,.01,x-s*.046,.752,1.626);
  box(body,brake,.012,.475,.01,x+s*.046,.752,1.626);
  for(const y of [.664,.824])box(body,chrome,.156,.015,.012,x,y,1.629);
  box(body,chrome,.052,.213,.07,s*.545,.325,1.679,.02);
  box(body,rubber,.032,.143,.039,s*.545,.337,1.712,.012);
  box(body,leatherBlack,.196,.078,.068,s*.74,.353,1.664,.016);
  box(body,line,.181,.055,.041,s*.74,.352,1.681,.013);
  disc(body,edge,.056,.119,s*.807,.207,1.576);ring(body,chrome,.053,.008,s*.807,.207,1.636);
  graphic(car,spill,.87,2.75,x,.024,1.989).rotation.x=-pi/2;
  box(body,gold,.023,.51,.05,s*.821,.749,1.517,.01);
  // Faceted tweeters sit in the returns. Fixed surrounds surround mobile membranes.
  const woofer=(wx:number,wy:number,r:number)=>{
   const driver=group(body,wx,wy,1.45);driver.scale.setScalar(r);
   disc(driver,edge,1,.084,0,0,-.037);ring(driver,chrome,.966,.041,0,0,.111);
   ring(driver,gold,.896,.017,0,0,.12);ring(driver,leatherBlack,.78,.105,0,0,.095);
   for(let j=0;j<10;j++){const a=2*pi*j/10;disc(driver,gold,.022,.026,.905*Math.sin(a),.905*Math.cos(a),.144)}
   const cone=group(driver);cones.push(cone);
   const coneMat=standard('#393440',.41,.36);coneMat.side=T.DoubleSide;
   const funnel=add(cone,new T.CylinderGeometry(.738,.265,.175,60,1,true),coneMat,0,.0,.089);
   funnel.rotation.x=pi/2;
   if(r>.1)for(let i=0;i<6;i++)ring(cone,edge,.372+i*.052,.008,0,0,.043+i*.020);
   disc(cone,leatherBlack,.348,.07,0,0,.036);
   ring(cone,gold,.328,.014,0,0,.078);
   const dome=add(cone,new T.SphereGeometry(.312,28,14),charcoal,0,0,.068);dome.scale.z=.38;
   if(r>.1)graphic(cone,stamp,.46,.263,0,0,.192);
  };
  const stamp=canvasMat(256,128,c=>{c.fillStyle='#ffe3a0';c.font='italic 1000 100px Impact,Arial';c.textAlign='center';c.fillText('SPC',128,105,240)});
  woofer(s*.465,.753,.25);woofer(s*.707,.887,.074);woofer(s*.707,.621,.074);
  box(body,line,.501,.008,.018,s*.455,1.016,1.486);
 }
 // The amplifier meters respond to the same envelope as the cones.
 box(body,chrome,.398,.37,.082,0,.744,1.461,.024);
 box(body,charcoal,.37,.345,.044,0,.744,1.494,.014);
 for(let i=0;i<24;i++)box(body,i%3?edge:chrome,.006,.28,.011,-.163+.014*i,.75,1.518);
 box(body,edge,.363,.18,.027,0,.753,1.528,.011);
 const meter=group(body,0,.69,1.548);
 for(let i=-6;i<=6;i++)box(meter,i%4===0?coral:amber,.016,.096+.021*Math.cos(i*.91),.009,.024*i,.055,0);
 box(body,amber,.41,.006,.014,0,.538,1.485);
 // Fifth wheel rests in its sculpted deck case; the hinge carries the entire kit.
 const lid=group(body,0,1.057,.713);
 box(lid,red,1.646,.077,.854,0,.005,.427,.038);
 box(lid,red,1.639,.546,.081,0,-.228,.837,.035);
 box(lid,chrome,1.617,.025,.023,0,-.453,.879,.01);
 for(const s of [-1,1]){
  box(lid,chrome,.055,.013,.826,s*.744,.048,.447,.006);
  box(lid,chrome,.055,.476,.016,s*.744,-.208,.88,.007);
  box(lid,gold,.012,.461,.012,s*.742,-.209,.892);
 }
 disc(lid,chrome,.341,.127,0,-.192,.928);disc(lid,red,.319,.163,0,-.192,.962);
 ring(lid,chrome,.3,.022,0,-.192,1.039);ring(lid,cream,.266,.023,0,-.192,1.051);
 const fifth=group(lid,0,-.192,1.046);spoke(fifth,.008,1);
 const signPanel=group(lid,0,-.047,.405);signPanel.rotation.x=pi/2;
 box(signPanel,gold,1.56,.72,.044,0,0,0,.02);
 box(signPanel,leatherBlack,1.532,.69,.038,0,0,.015,.016);
 graphic(signPanel,quilt,1.494,.659,0,0,.038);
 box(signPanel,edge,1.414,.565,.038,0,0,.057,.019);
 for(const s of [-1,1]){
  box(signPanel,gold,1.42,.012,.02,0,s*.283,.082,.006);
  box(signPanel,gold,.012,.57,.02,s*.704,0,.082,.006);
 }
 const neon=sign();graphic(signPanel,neon,1.372,.551,0,0,.084);
 box(lid,ox,1.56,.391,.022,0,-.259,.784,.01);
 box(lid,amber,1.436,.017,.022,0,-.243,.763,.007);
 const struts=[-1,1].map(s=>rod(group(body),chrome,[s*.793,1,1.48],[s*.793,2,1.48],.012));
 batch(car);
 function drive(t:number,open:number,bass:number,vibe:number,brakes:number,dip:number){
  body.position.y=dip+vibe*.004;
  body.rotation.x=.006*brakes+.002*vibe;
  // Retract only the telescoping hub as the fifth wheel tilts skyward.
  fifth.scale.z=1-.934*T.MathUtils.smoothstep(open,0,.29);
  lid.rotation.x=-1.67*open+.009*vibe;
  neon.opacity=Math.min(1,Math.max(.1,(open-.56)*2.45));
  neon.color.setScalar(.88+bass*.41);
  for(const [index,arm] of struts.entries()){
   const x=index===0?-.793:.793,base=new T.Vector3(x,1,1.48);
   const diff=new T.Vector3(x,-.018,.566).applyQuaternion(lid.quaternion).add(lid.position).sub(base);
   arm.position.copy(base).addScaledVector(diff,.5);arm.scale.y=diff.length();arm.quaternion.setFromUnitVectors(unitY,diff.normalize());
  }
  cones.forEach((v,i)=>{const b=i%3===0?bass:bass*.42;v.position.z=b*.265+vibe*.053;v.scale.set(1+.136*b,1+.136*b,1+.24*b)});
  meter.scale.y=.08+.89*bass;
  brake.color.set('#ff8253').multiplyScalar(.53+.91*brakes+.22*bass);
  spill.opacity=.36+.16*brakes+.26*bass;
  wheelPivots.forEach((w,i)=>{w.rotation.z=(i<2?1:-1)*t;});
 }
 return {car,drive};
}

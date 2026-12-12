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
 // Hand-lofted body panels. +Z points to the back of the coupe, -X to the near side.
 const {abs,cos,sin,sqrt,exp,pow}=Math, lerp=T.MathUtils.lerp;
 const ease=(t:number,a:number,b:number)=>T.MathUtils.smoothstep(t,a,b);
 const bell=(v:number,w:number)=>exp(-(v*v)/(w*w));
 function sheet(p:Parent,mat:T.Material,nu:number,nv:number,sample:(u:number,v:number)=>V,reverse=false){
  const pts:number[]=[],uv:number[]=[],faces:number[]=[];
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
   const u=i/nu,v=j/nv;pts.push(...sample(u,v));uv.push(u,v);
   if(i===nu||j===nv)continue;
   const k=j*(nu+1)+i,b=k+nu+1;
   if(reverse)faces.push(k,b,k+1,b,b+1,k+1);else faces.push(k,k+1,b,b,k+1,b+1);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(faces);g.computeVertexNormals();
  // Curved panels are open shells: paint both faces so an open trunk or wheel arch never shows through the body.
  if(!mat.transparent)mat.side=T.DoubleSide;
  return add(p,g,mat,0,0,0);
 }
 function draw(p:Parent,m:T.Material,r:number,points:V[],count=40){
  const path=new T.CatmullRomCurve3(points.map(t=>new T.Vector3(...t)));
  return add(p,new T.TubeGeometry(path,Math.max(7,Math.round(count*.82)),r,5,false),m,0,0,0);
 }
 const samples=(n:number,fn:(u:number)=>V)=>Array.from({length:n+1},(_,i)=>fn(i/n));
 const enamel=red;
 enamel.color.set('#990324');enamel.roughness=.215;enamel.metalness=.49;
 enamel.clearcoatRoughness=.07;
 const tint=standard('#101622',.56,.102);
 const cut=standard('#230512',.41,.24),garnet=standard('#64021d',.58,.17);
 const wineGlass=standard('#990f25',.46,.16);wineGlass.emissive.set('#580313');
 const rimlight=lamp('#ffe2aa');
 const recess=standard('#120b14',.22,.4);
 // Flared fenders and a pinched waist.
 const shoulder=(z:number)=>.914+.135*bell(z-.54,1.01)+.042*bell(z+2.83,.61)-.14*ease(-z,3.48,4.04)-.058*ease(z,1.19,1.61);
 const span=(z:number)=>.973+.084*bell(z-.48,.876)+.062*bell(z+2.79,.685)-.109*ease(-z,3.63,4.036)-.061*ease(z,1.14,1.6);
 const hip=(z:number,y:number)=>{
  const v=y/shoulder(z);
  return span(z)+.039*bell(v-.67,.216)-.063*bell(v-.245,.142)-.108*ease(v,.82,1.057)+.012*bell(v-.865,.034);
 };
 const well=(z:number)=>Math.min(abs(z-.363),abs(z+2.786));
 const rocker=(z:number)=>.248+.041*ease(z,.92,1.6)+.06*ease(-z,3.37,4.0);
 const opening=(z:number)=>{const d=well(z);return d>=.426?rocker(z):rocker(z)+.524*sqrt(Math.max(0,1-(d/.426)**2))};
 const face=(s:number,z:number,y:number,out=0):V=>[s*(hip(z,y)+out),y,z];
 box(body,recess,1.56,.41,5.09,0,.505,-1.12,.096);
 // Deck ahead of the windshield, shoulder roll and rear haunches.
 sheet(body,red,25,55,(u,v)=>{
   const a=u*2-1,z=lerp(-4.006,.713,v),y=shoulder(z);
   return [a*hip(z,y),y+(.044+.018*bell(z+3.0,.63))*(1-a*a),z]
 },true);
 for(const s of [-1,1]){
  const side=s===1;
  sheet(body,enamel,141,22,(u,v)=>{
   const z=lerp(-4.006,1.495,u);
   return face(s,z,lerp(opening(z),shoulder(z),v));
  },side);
  sheet(body,red,32,7,(u,v)=>{
   const z=.708+u*.79,y=shoulder(z);
   return [s*lerp(hip(z,y),.809,v),y+v*(1.069-y)+.021*sin(v*pi),z]
  },side);
  for(const hub of [-2.786,.363]){
   const edgeCurve=(u:number,out:number):V=>{
    const z=hub-.426*cos(u*pi),y=rocker(z)+.524*sin(u*pi);
    return face(s,z,y,out);
   };
   sheet(body,leatherBlack,46,2,(u,v)=>edgeCurve(u,-v*.245),side);
   draw(body,chrome,.0125,samples(40,u=>edgeCurve(u,.008)),52);
   draw(body,gold,.004,samples(40,u=>{const [x,y,z]=edgeCurve(u,.013);return [x,y+.018,z]}),52);
   const wh=group(car,s*.916,.361,hub);wh.rotation.y=s*pi/2;wheelPivots.push(wh);
   disc(wh,rubber,.356,.19,0,0,0);
   for(let tread=-1;tread<=1;tread++)ring(wh,rubber,.35,.009,0,0,tread*.05);
   ring(wh,sideWall,.297,.061,0,0,.067);
   ring(wh,cream,.263,.017,0,0,.119);ring(wh,goldLine,.286,.0055,0,0,.129);
   spoke(wh,.131,1);graphic(car,mat,.986,1.67,s*.958,.017,hub).rotation.x=-pi/2;
  }
  for(const [a,b] of [[-3.919,-3.216],[-2.358,-.066],[.793,1.347]]){
   const sill=(u:number,h:number):V=>{const z=lerp(a,b,u);return face(s,z,rocker(z)+h,.01)};
   sheet(body,chrome,20,3,(u,v)=>sill(u,.018+.045*v),side);
   draw(body,gold,.005,samples(9,u=>sill(u,.081)),16);
  }
  for(const [h,r,m] of [[.887,.005,gold],[.87,.0035,rimlight],[.837,.0085,chrome]] as const){
   draw(body,m,r,samples(49,u=>{const z=-3.867+5.174*u;return face(s,z,shoulder(z)*h,.007)}),72);
  }
  draw(body,cut,.005,[face(s,-2.185,.903,.004),face(s,-2.147,.67,.004),face(s,-2.107,.36,.004),face(s,-1.96,.324,.004),face(s,-.356,.321,.004),face(s,-.253,.418,.004),face(s,-.213,.729,.004),face(s,-.17,.971,.004)],38);
  const handle=face(s,-.431,.768,.012);
  box(body,edge,.032,.044,.187,...handle,.018);
  box(body,chrome,.04,.03,.188,handle[0]+s*.008,handle[1]+.011,handle[2],.014);
  const mirror=group(body,s*1.026,1.018,-2.055);
  rod(mirror,chrome,[-s*.085,-.063,.025],[s*.054,.026,0],.019);
  const pod=add(mirror,new T.SphereGeometry(1,22,10),enamel,s*.077,.012,0);pod.scale.set(.128,.052,.09);
  const lens=add(mirror,new T.SphereGeometry(1,20,10),glass,s*.079,.015,.054);lens.scale.set(.095,.037,.028);
  draw(body,chrome,.008,[[s*.166,.013,.043],[s*.08,-.022,.065],[s*.01,.008,.044]],12);
 }
 // Radius nose with rolled leading edge. Flush chrome around the slim grille.
 sheet(body,red,42,9,(u,v)=>{const a=2*u-1,y=lerp(.313,shoulder(-4.006),v);return [a*hip(-4.006,y),y+.044*(1-a*a)*v,-4.006-.073*(1-a*a)*sin(pi*v)]},true);
 box(body,chrome,1.77,.097,.214,0,.377,-3.995,.047);
 box(body,edge,1.261,.15,.127,0,.603,-4.048,.058);
 for(let i=-15;i<=15;i++)box(body,chrome,.009,.106,.014,i*.037,.603,-4.115);
 // Rolled roof with a single uninterrupted sweep into the trunk. The curved
 // window openings and painted roof rails are sampled from the same profiles.
 const roof=(z:number)=>.958+.421*ease(z,-2.84,-1.41)-.299*ease(z,-.736,.70)+.016*bell(z+1.165,.62);
 const widthTop=(z:number)=>.773+.102*ease(-z,1.36,2.84)+.079*ease(z,-.71,.694);
 const windowBelt=(z:number)=>shoulder(z)+.006;
 const edgeRoof=(z:number)=>Math.max(windowBelt(z)+.01,roof(z)-.052);
 const roofPath=(z:number,a:number):V=>[a*widthTop(z),edgeRoof(z)+.052*(1-a**4),z];
 const sidePath=(s:number,z:number,v:number):V=>{
  const h=windowBelt(z);
  return [s*(lerp(hip(z,h-.008),widthTop(z),v)+.029*sin(pi*v)),lerp(h,edgeRoof(z),v),z];
 };
 const firstZ=-2.84,lastZ=.693;
 for(const [a,b,m] of [[firstZ,-1.91,tint],[-1.91,-.44,enamel],[-.44,lastZ,tint]] as const)
   sheet(body,m,32,30,(u,v)=>roofPath(lerp(a,b,v),u*2-1),true);
 for(const s of [-1,1]){
   const side=s===1;
   const profile=(u:number,v:number)=>{
     const z=lerp(firstZ,lastZ,u);
     return sidePath(s,z,v)
   };
   sheet(body,tint,62,7,profile,side);
   for(const [a,b] of [[-2.84,-2.435],[-.604,lastZ]]){
    const pillar=(u:number,v:number):V=>{
     const z=lerp(a+(a< -2?.025:.38)*(1-v),b,u),p=sidePath(s,z,v);
     p[0]+=s*.007;return p
    };
    sheet(body,red,26,9,pillar,side);
    if(a> -2)draw(body,chrome,.009,samples(12,v=>pillar(0,v)),16);
   }
   sheet(body,red,64,6,(u,v)=>{let z=lerp(firstZ,lastZ,u);let p=roofPath(z,s*(1-.087*v));p[1]+=.003;return p},side);
   draw(body,chrome,.012,samples(40,u=>profile(u,.996)),58);
   draw(body,chrome,.013,samples(41,u=>profile(u,.006)),57);
   draw(body,chrome,.009,samples(10,v=>sidePath(s,-.839-.068*v,v)),14);
   draw(body,cut,.007,samples(10,v=>sidePath(s,-.863-.068*v,v)),12);
 }
 for(const z of [-1.91,-.44,.672])draw(body,chrome,.012,samples(28,u=>roofPath(z,u*2-1)),32);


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

 // One continuous rolled rear bumper with inset plate, champagne spear
 // and tucked oval tips. Side returns curl back around the rear haunches.
 const rearBand=(u:number,v:number):V=>{
  const a=u*2-1;
  return [a*(1.043-.054*(2*v-1)**2),.226+.284*v+.038*a*a,
   1.63+.064*sin(pi*v)-.128*pow(a,4)-.048*pow(a,8)-.035*bell(a,.245)];
 };
 sheet(body,red,64,14,rearBand);
 const lineBack=(v:number,depth:number)=>samples(36,u=>{let [x,y,z]=rearBand(u,v);return [x,y,z+depth]});
 draw(body,chrome,.021,lineBack(.767,.011),50);
 draw(body,chrome,.013,lineBack(.177,.011),50);
 draw(body,gold,.005,lineBack(.826,.012),50);
 draw(body,cut,.012,lineBack(.717,.001),50);
 sheet(body,garnet,40,8,(u,v)=>{let [x,y,z]=rearBand(u,0);return [x*(1-.06*v),y-.033*sin(pi*v),lerp(z,1.138,v)]});
 sheet(body,red,40,8,(u,v)=>{let [x,y,z]=rearBand(u,1);return [x,y+.005*sin(pi*v),lerp(z,1.29,v)]},true);
 box(body,recess,1.64,.546,.536,0,.744,1.07,.06);
 box(body,shell,1.622,.536,.114,0,.757,1.358,.053);
 box(body,ox,1.582,.501,.047,0,.755,1.414,.022);
 graphic(body,quilt,1.55,.478,0,.756,1.439);
 box(body,chrome,.493,.244,.114,0,.352,1.638,.043);
 box(body,leatherBlack,.459,.217,.048,0,.352,1.687,.02);
 box(body,gold,.428,.205,.026,0,.352,1.707,.012);
 graphic(body,plate(),.404,.192,0,.352,1.721);
 for(const s of [-1,1]){
  const side=s===1;
  // Vertically curved flanks sweep around the tapered red lenses.
  const corner=(u:number,v:number):V=>{
    const y=lerp(.487,.999,v),b=hip(1.495,y),a=pi*u/2;
    return [s*lerp(.804,b,sin(a)),y+.024*sin(pi*v)*u,1.496+cos(a)*(.097+.026*sin(pi*v))];
  };
  sheet(body,enamel,24,16,corner,side);
  sheet(body,enamel,18,6,(u,v)=>{
   let [x,y,z]=corner(u,1);return [x,lerp(y,1.061-.059*u,v),lerp(z,1.433,v)]
  },side);
  sheet(body,garnet,16,9,(u,v)=>{
   const [x,y,z]=rearBand(side?1:0,v);
   return [lerp(x,s*hip(1.26,y),u),y,lerp(z,1.257,u)]
  },side);
  const sweep=(u:number,v:number,relief=0):V=>{
   const a=1.27*u+.139;
   const y=.602+.23*v+.064*sin(a)+.056*u*u;
   const z=1.464+.161*cos(a)+.015*sin(pi*v)+relief;
   return [s*(.809+.206*sin(a)+.027*sin(pi*v)+relief*sin(a)),y,z];
  };
  sheet(body,wineGlass,22,11,(u,v)=>sweep(u,v,0),side);
  for(const v of [0,1])draw(body,chrome,.011,samples(20,u=>sweep(u,v,.005)),22);
  for(const u of [0,1])draw(body,chrome,.011,samples(10,v=>sweep(u,v,.004)),12);
  for(const v of [.167,.49,.815]){
   draw(body,cut,.024,samples(20,u=>sweep(.022+.978*u,v,.002)),20);
   draw(body,coral,.017,samples(20,u=>sweep(.044+.94*u,v,.017)),20);
   draw(body,brake,.006,samples(20,u=>sweep(.044+.94*u,v+.026,.032)),20);
  }
  // Smooth radiused trim at the aperture with a short amber side marker.
  draw(body,chrome,.011,[[s*.748,.503,1.564],[s*.79,.507,1.574],[s*.807,.604,1.589],[s*.808,.854,1.578],[s*.805,.964,1.551],[s*.797,1.019,1.457],[s*.797,1.043,1.009]],28);
  draw(body,coral,.011,[[s*1.046,.814,1.491],[s*1.057,.834,1.416],[s*1.077,.846,1.298]],12);
  draw(body,amber,.012,samples(8,u=>{const z=-3.854+.204*u;return face(s,z,.637+.06*u,.014)}),14);
  const tip=group(body,s*.748,.242,1.589);tip.scale.x=1.86;
  disc(tip,chrome,.052,.101,0,0,-.008);
  disc(tip,edge,.046,.009,0,0,.043);
  ring(tip,chrome,.052,.007,0,0,.05);
  draw(body,brake,.008,samples(10,u=>{const z=1.566+.106*u;return [s*(.979-.15*u),.416-.031*u,z]}),12);
  graphic(car,spill,.907,2.67,s*.906,.024,1.899).rotation.x=-pi/2;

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
 // Arched deck, rolled-over trailing edge, recessed continental kit.
 const lid=group(body,0,1.057,.713);
 const fold=(u:number,v:number):V=>{
   const a=u*2-1,b=abs(a);
   const x=.819*a*(1-.112*pow(v,4)),y=.023+.066*(1-a*a)-.084*pow(v,5);
   const z=(.92-.106*pow(b,3))*v;
   return [x,y,z]
 };
 sheet(lid,red,46,16,fold,true);
 for(const s of [-1,1]){
   sheet(lid,red,19,8,(u,v)=>{const [x,y,z]=fold(s>0?1:0,u);return [x+s*.013*sin(v*pi),lerp(-.064,y,v),z]},s>0);
   draw(lid,chrome,.009,samples(25,u=>fold(s>0?1:0,u)),28);
   draw(lid,gold,.005,samples(25,u=>fold(s>0?.942:.058,u)),26);
 }
 const tail=(u:number,v:number):V=>{
   const [x,y,z]=fold(u,1);
   return [x*(1+.102*sin(v*pi*.93)),y-v*(.522-.059*(u*2-1)**2),z+.032*sin(pi*v)-.02*v]
 };
 sheet(lid,red,40,16,tail,true);
 sheet(lid,ox,40,15,(u,v)=>{const [x,y,z]=tail(u,v);return [x,y,z-.027]});
 for(const v of [.065,.948])draw(lid,chrome,.013,samples(40,u=>tail(u,v)),42);
 for(const u of [0,1]){
   draw(lid,chrome,.011,samples(14,v=>tail(u,v)),20);
   sheet(lid,red,18,6,(a,b)=>{let [x,y,z]=tail(u,a);return [x+Math.sign(x)*.015*sin(pi*b),y,z-.157*b]},u===0);
 }
 draw(lid,amber,.009,samples(36,u=>{let [x,y,z]=tail(.051+.898*u,.58);return [x,y,z-.036]}),42);
 const carrier=group(lid,0,-.202,.934);
 disc(carrier,chrome,.336,.154,0,0,0);disc(carrier,red,.315,.169,0,0,.013);
 ring(carrier,chrome,.307,.017,0,0,.093);ring(carrier,cream,.27,.021,0,0,.104);
 const fifth=group(carrier,0,0,.102);spoke(fifth,.008,1);
 const signPanel=group(lid,0,-.053,.397);signPanel.rotation.x=pi/2;
 // Quilt and chrome follow the surround. Round both corners and crown.
 const inlay=(u:number,v:number,z:number):V=>{
    const a=2*u-1,b=2*v-1;
    return [.808*a*(1-.133*b*b),b*(.388-.058*a*a)+.013*(1-a*a),z]
 };
 const border=(p:Parent,m:T.Material,scale:number,z:number,r:number)=>{
   const rim=(u:number,v:number):V=>{let [x,y]=inlay(u,v,0);return [scale*x,scale*y,z]};
   for(const s of [0,1]){
    draw(p,m,r,samples(20,u=>rim(u,s)),21);
    draw(p,m,r,samples(12,v=>rim(s,v)),14);
   }
 };
 sheet(signPanel,quilt,28,16,(u,v)=>inlay(u,v,.065));
 border(signPanel,chrome,1,.067,.019);border(signPanel,gold,.926,.074,.006);
 const neon=sign();graphic(signPanel,neon,1.358,.541,0,0,.083);

 const struts=[-1,1].map(s=>rod(group(body),chrome,[s*.793,1,1.48],[s*.793,2,1.48],.012));
 batch(car);
 function drive(t:number,open:number,bass:number,vibe:number,brakes:number,dip:number){
  body.position.y=dip+vibe*.004;
  body.rotation.x=.006*brakes+.002*vibe;
  // Retract only the telescoping hub as the fifth wheel tilts skyward.
  fifth.scale.z=1-.934*T.MathUtils.smoothstep(open,0,.29);
  const tuck=T.MathUtils.smoothstep(open,.54,.966);
  carrier.position.set(0,-.202+.520*tuck,.934-.217*tuck);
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

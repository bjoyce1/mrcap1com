// The street under the slab. One full-frame plane behind the car paints wet asphalt in true perspective and scrolls
// it by the distance the car has covered, so the road, the tires and the car always agree on the speed.
import * as T from 'three';

const vertex = 'void main(){gl_Position=vec4(position.xy,.99995,1.);}';
const fragment = `
precision highp float;
uniform vec2 uSize;      // drawing buffer
uniform vec4 uFrame;     // plate x at the left edge, plate y at the top edge, plate width, plate height
uniform vec4 uLens;      // principal x, horizon y, focal length, camera height in metres
uniform vec2 uAxis;      // driving direction on the ground: across, away
uniform vec4 uMove;      // distance covered in metres, speed in metres a second, car's near side, lane line
uniform float uDeep;     // plate pixels from the horizon to the tires
uniform float uPoles;
uniform float uFade;
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.31);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
// One octave that melts to its average when a pixel, or the distance moved in one frame, covers a whole grain.
float grain(vec2 p,vec2 foot,float freq){vec2 k=foot*freq;return mix(.5,noise(p*freq),exp(-1.6*dot(k,k)));}
float line(float d,float half_,float soft){return smoothstep(half_+soft,half_-soft,abs(d))*min(1.,half_/max(soft,half_)*1.2);}
void main(){
 vec2 s=gl_FragCoord.xy/uSize;
 vec2 px=vec2(uFrame.x+s.x*uFrame.z,uFrame.y+(1.-s.y)*uFrame.w);
 float q=px.y-uLens.y,r=(px.x-uLens.x)/uLens.z;
 vec3 color=vec3(0.);float alpha=0.;
 if(q>.5){
  float z=uLens.w*uLens.z/q;
  vec2 g=vec2(r,1.)*z;
  float a=dot(g,uAxis)+uMove.x,b=dot(g,vec2(uAxis.y,-uAxis.x));
  if(uAxis.y<.5&&uAxis.x<-.9)b=z;
  float shutter=uMove.y*.0135;
  vec2 foot=vec2(min(fwidth(a),4.)+shutter,min(fwidth(b),4.));
  vec2 p=vec2(a,b);
  float near=clamp(q/uDeep,0.,1.6);
  float rough=grain(p,foot,21.)*.42+grain(p+7.3,foot,6.3)*.34+grain(p+3.1,foot,1.7)*.24;
  float wet=smoothstep(.45,.72,grain(p*vec2(.55,1.)+19.,foot,.62));
  color=mix(vec3(.036,.028,.052),vec3(.235,.19,.24),rough*rough*1.5);
  // Low light rakes the rough stone; standing water carries the sunset.
  color+=vec3(.42,.21,.23)*wet*(.16+.26*exp(-near*2.1))*(.55+.9*rough);
  color+=vec3(.9,.6,.4)*pow(rough,7.)*1.5*(.35+.65*wet);
  // Joints cross the road every five metres, the same ones the suspension runs over.
  float joint=mod(a+2.5,5.)-2.5;
  color*=1.-.7*line(joint,.06,foot.x*.75);
  color+=vec3(.2,.165,.17)*line(joint-.13,.045,foot.x*.75);
  // Worn lane dashes on the near side.
  float dash=mod(a,4.2)-1.2,edge=foot.x*.75+.03;
  float paint=smoothstep(-edge,edge,dash+.8)*smoothstep(-edge,edge,.8-dash)*line(b-uMove.w,.075,foot.y+.008);
  color=mix(color,vec3(.70,.58,.36)*(.55+.5*rough),paint*.85);
  alpha=smoothstep(.02,.34,near)*.93;
  color*=1.-.62*smoothstep(1.02,1.75,near);
 }
 if(uPoles>.01){
  // Light poles across the street, 22 metres apart, passing slower than the road because they are farther away.
  float z=17.,scale=uLens.z/z,ground=uLens.w*uLens.z/z;
  float at=(r*z*uAxis.x)+uMove.x,d=(mod(at+11.,22.)-11.)*scale;
  float soft=.8+uMove.y*.0135*scale*.5,up=ground-q;
  float pole=smoothstep(3.4+soft,3.4-soft,abs(d))*min(1.,4.4/(soft+2.4))*step(0.,up)*step(up,6.2*scale);
  color=mix(color,vec3(.022,.018,.032),pole*uPoles);alpha=max(alpha,pole*uPoles*.96);
  float head=length(vec2(d,(up-6.2*scale)*1.6))/(.55*scale);
  float glow=exp(-head*head*.35)*uPoles;
  color+=vec3(1.,.72,.42)*glow;alpha=max(alpha,glow*.8);
  float pool=exp(-pow(d/(1.9*scale),2.)-pow((q-ground)/(uDeep*.24),2.))*step(1.,q)*uPoles;
  color+=vec3(.52,.32,.17)*pool*.5;
 }
 gl_FragColor=vec4(color,alpha*uFade*smoothstep(.0,.1,s.y));
}`;
export type RoadView = { x: number; y: number; w: number; h: number; lens: [number, number, number, number]; axis: [number, number]; travel: number; speed: number; car: number; lane: number; deep: number; poles: number; fade: number };
export function buildRoad(scene: T.Object3D) {
  const uniforms = { uSize: { value: new T.Vector2(1, 1) }, uFrame: { value: new T.Vector4() }, uLens: { value: new T.Vector4() }, uAxis: { value: new T.Vector2() }, uMove: { value: new T.Vector4() }, uDeep: { value: 1 }, uPoles: { value: 0 }, uFade: { value: 1 } };
  const material = new T.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms, transparent: true, depthWrite: false, toneMapped: false });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false; mesh.renderOrder = -10; scene.add(mesh);
  return {
    mesh,
    frame(v: RoadView, width: number, height: number) {
      uniforms.uSize.value.set(width, height); uniforms.uFrame.value.set(v.x, v.y, v.w, v.h); uniforms.uLens.value.set(...v.lens); uniforms.uAxis.value.set(...v.axis);
      uniforms.uMove.value.set(v.travel, v.speed, v.car, v.lane); uniforms.uDeep.value = v.deep; uniforms.uPoles.value = v.poles; uniforms.uFade.value = v.fade;
    },
  };
}

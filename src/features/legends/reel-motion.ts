// The regular reels' motion, taken from the promo: six contacts on 96 BPM eighth notes, one strip speed, one brake and
// one recoil. Pure numbers only, so the real spin, every preview and the tests read the same clock. Never sees a board.
export const BEAT_MS=312.5,FIRST_MS=750,TEASE_MS=700;
export const WIND_MS=90,ACCEL_MS=140,BRAKE_MS=170,RECOIL_MS=230;
/** In tiles: the small pull back before the roll, and how far a reel runs past its stop before it comes back. */
export const WIND=.24,RECOIL=.17;
/** Tiles per second the strip aims for; each reel lands close to it so it travels whole tiles. */
export const SPEED=10.5;
/** A winning tile's forward spring: its peak this long after contact, back to rest by SPRING_MS. */
export const POP_MS=70,SPRING_MS=340,POP_SCALE=1.24;

/** Fast reels (the player's own switch): the same stops in the same order, closer together. */
export const FAST_FIRST_MS=480,FAST_BEAT_MS=110,FAST_TEASE_MS=420;
/** The later spins of a long Free Spins Round: every reel all but together, as short as a reel can still brake. */
export const TURBO_FIRST_MS=420,TURBO_BEAT_MS=36;
export type ReelPace=boolean|'turbo';
/** When each reel makes contact, in ms from the start of motion. An anticipating reel and those after it wait longer. */
export function contactTimes(anticipate:readonly unknown[]=[],fast:ReelPace=false){
  let extra=0;
  const [first,beat,tease]=fast==='turbo'?[TURBO_FIRST_MS,TURBO_BEAT_MS,0]:fast?[FAST_FIRST_MS,FAST_BEAT_MS,FAST_TEASE_MS]:[FIRST_MS,BEAT_MS,TEASE_MS];
  return Array.from({length:6},(_,i)=>{if(anticipate[i])extra+=tease;return first+i*beat+extra;});
}
/** Whole tiles a reel travels to reach `contact` at close to SPEED, and the exact speed that makes it so. */
export function reelPlan(contact:number){
  const steady=Math.max(0,contact-WIND_MS-ACCEL_MS-BRAKE_MS)/1000;
  // Speeding up and braking each cover half of what full speed would in the same time.
  const span=steady+(ACCEL_MS+BRAKE_MS)/2000;
  const tiles=Math.max(3,Math.round(SPEED*span-RECOIL-WIND));
  return {tiles,speed:(tiles+RECOIL+WIND)/span,steady};
}
/** The strip's keyframes up to contact, where it sits RECOIL of a tile past its stop with no speed left. */
export function reelKeyframes(pitch:number,contact:number){
  const {tiles,speed,steady}=reelPlan(contact);
  const up=(n:number)=>`translate3d(0,${(-n*pitch).toFixed(3)}px,0)`;
  const rolling=-WIND+speed*ACCEL_MS/2000,braking=rolling+speed*steady;
  return [
    {transform:up(0),offset:0,easing:'cubic-bezier(.3,0,.4,1)'},
    {transform:up(-WIND),offset:WIND_MS/contact,easing:'cubic-bezier(.33,0,.67,.33)'},
    {transform:up(rolling),offset:(WIND_MS+ACCEL_MS)/contact,easing:'linear'},
    {transform:up(braking),offset:(contact-BRAKE_MS)/contact,easing:'cubic-bezier(.33,.67,.67,1)'},
    {transform:up(tiles+RECOIL),offset:1},
  ];
}
export type DeckCamera={x:number;y:number;z:number;perspective:number;scale:number;margin:number};
/** Where the four corners of a w by h deck land on screen under a camera, measured from the deck's centre. */
export function projectDeck(w:number,h:number,cam:Pick<DeckCamera,'x'|'y'|'z'|'perspective'|'scale'>){
  const rad=Math.PI/180,[cz,sz,cx,sx,cy,sy]=[cam.z,cam.z,cam.x,cam.x,cam.y,cam.y].map((a,i)=>i%2?Math.sin(a*rad):Math.cos(a*rad));
  return ([[-1,-1],[1,-1],[1,1],[-1,1]] as const).map(([i,j])=>{
    const px=i*w/2*cam.scale,py=j*h/2*cam.scale;
    const x1=px*cz-py*sz,y1=px*sz+py*cz;
    const y2=y1*cx,z2=y1*sx;
    const x3=x1*cy+z2*sy,z3=-x1*sy+z2*cy;
    const k=cam.perspective/(cam.perspective-z3);
    return [x3*k,y2*k] as [number,number];
  });
}
/** The deck's widest bank for its size: gentler on a phone, and scaled so every corner stays inside the deck's own
 * bounds plus a small margin of cabinet padding. */
export function deckCamera(width:number,height:number):DeckCamera{
  const k=Math.max(0,Math.min(1,(width-340)/420));
  const cam={y:6.5+3.5*k,x:3.5+2*k,z:-(1.2+.9*k),perspective:Math.max(900,width*1.9),scale:1,margin:Math.min(20,width*.028)};
  for(let i=0;i<4;i++){
    const over=Math.max(...projectDeck(width,height,cam).map(([x,y])=>Math.max(Math.abs(x)/(width/2+cam.margin),Math.abs(y)/(height/2+cam.margin))));
    cam.scale/=over;
  }
  cam.scale=Math.min(1.06,cam.scale);
  return cam;
}
/** The deck camera over a whole spin: winds into the bank favouring reel 1, then pulls level by the last contact. */
export function cameraKeyframes(width:number,height:number,total:number){
  const cam=deckCamera(width,height);
  const at=(t:number)=>`perspective(${cam.perspective.toFixed(0)}px) rotateY(${(cam.y*t).toFixed(3)}deg) rotateX(${(cam.x*t).toFixed(3)}deg) rotateZ(${(cam.z*t).toFixed(3)}deg) scale(${(1+(cam.scale-1)*t).toFixed(4)})`;
  return [
    {transform:at(0),offset:0,easing:'cubic-bezier(.2,.7,.25,1)'},
    {transform:at(1),offset:Math.min(.4,420/total),easing:'cubic-bezier(.45,.05,.3,1)'},
    {transform:at(0),offset:1},
  ];
}

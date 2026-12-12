// The startled look the Legends give the Breakthrough Wheel. Nothing is pasted on: each face is the owner's own
// portrait, reshaped around anchors measured on that portrait (eyes, brows, mouth line and chin, with the head's tilt).
// Brows rise, eyes open, and the jaw drops to open the mouth; shades, glasses, headwear, beards and hands stay as drawn.
// Presentation only: it reads no board and changes no outcome.

/** Anchors in percent of the portrait's width and height. The tile and its cut-out character share one frame. */
export type FaceAnchor={
  /** Eye (or lens) centres, viewer's left then right. */
  eyes:[[number,number],[number,number]];
  /** Half the height of the open eye. */
  eyeR:number;
  /** How far the brow sits above the eye centre. */
  brow:number;
  /** Centre of the line where the lips meet (or the lower edge of teeth already showing). */
  mouth:[number,number];
  mouthW:number;
  /** Bottom of the chin or beard below the mouth. */
  chin:[number,number];
  /** Head tilt in degrees, clockwise. */
  tilt:number;
  /** Shades keep the eyes hidden and untouched; clear glasses keep their frames still. */
  cover?:'shades'|'glasses';
  /** Teeth already show in the portrait, so none are drawn. */
  teeth?:false;
  /** Share of the full jaw drop this face can take before something in front of the chin would be disturbed. */
  drop?:number;
};

export const FACES:Record<string,FaceAnchor>={
  'cl-che':{eyes:[[55.2,30.8],[63.3,32.8]],eyeR:1.9,brow:3.5,mouth:[57.1,42.1],mouthW:7.2,chin:[56.6,47.6],tilt:13},
  'dope-e':{eyes:[[43,24.2],[60.3,22.8]],eyeR:3,brow:4,mouth:[52.6,38.2],mouthW:13,chin:[53.4,49.5],tilt:-5,cover:'shades',teeth:false},
  'ganxsta-nip':{eyes:[[48.1,29.8],[64.1,35]],eyeR:2.2,brow:2.7,mouth:[53.4,47.7],mouthW:10.5,chin:[51.6,53.8],tilt:18},
  'k-rino':{eyes:[[48.1,27],[65,33.1]],eyeR:3,brow:4,mouth:[50.9,44.9],mouthW:10,chin:[48.4,51.2],tilt:18,cover:'shades'},
  'k-water':{eyes:[[40.2,35],[56.1,30.8]],eyeR:1.9,brow:3.4,mouth:[51.4,44.4],mouthW:10,chin:[52.5,48.6],tilt:-15,cover:'glasses',drop:.8},
  'klondike-kat':{eyes:[[50,23.3],[62.7,27]],eyeR:1.8,brow:2.8,mouth:[56.1,37.9],mouthW:10,chin:[53.8,46],tilt:16},
  'komodo-dbx':{eyes:[[45.3,23.3],[60.3,28]],eyeR:2.1,brow:3.8,mouth:[47.2,38.4],mouthW:13,chin:[43.9,48.8],tilt:17},
  'mr-cap':{eyes:[[37.8,24.2],[48.6,19.5]],eyeR:1.6,brow:2.4,mouth:[45.8,32.2],mouthW:9,chin:[48.8,40.4],tilt:-20},
  'murder-one':{eyes:[[50.9,20.9],[63.1,24.2]],eyeR:1.8,brow:2.6,mouth:[56.1,33.2],mouthW:11,chin:[53.9,41.4],tilt:15},
  'point-blank':{eyes:[[45.3,21.4],[59.4,24.7]],eyeR:1.8,brow:2.3,mouth:[50.9,33.2],mouthW:11,chin:[48.4,44.2],tilt:13},
  'psk-13':{eyes:[[40.2,31.7],[62.7,28.9]],eyeR:3.4,brow:4.6,mouth:[55.2,47.8],mouthW:12.5,chin:[56.4,57.4],tilt:-7,cover:'shades'},
  'rapper-k':{eyes:[[45.3,23.8],[66.9,28.9]],eyeR:3.4,brow:4.6,mouth:[52.8,41.2],mouthW:12,chin:[50,53.4],tilt:13,cover:'shades'},
};
export const hasFace=(id:string)=>id in FACES;

type Source=HTMLImageElement|HTMLCanvasElement;
/** The measurements a face is drawn from, in canvas pixels on a head turned upright around `pivot`. */
export type FacePlan={rad:number;pivot:[number,number];eyes:[number,number][];r:number;brow:number;mouth:[number,number];half:number;jaw:number;open:number;cover?:'shades'|'glasses';teeth:boolean};
export function facePlan(face:FaceAnchor,size:number):FacePlan{
  const u=size/100,rad=face.tilt*Math.PI/180,cos=Math.cos(-rad),sin=Math.sin(-rad);
  const pivot:[number,number]=[(face.eyes[0][0]+face.eyes[1][0]+2*face.mouth[0])/4*u,(face.eyes[0][1]+face.eyes[1][1]+2*face.mouth[1])/4*u];
  const turn=([x,y]:[number,number]):[number,number]=>{const dx=x*u-pivot[0],dy=y*u-pivot[1];return [pivot[0]+dx*cos-dy*sin,pivot[1]+dx*sin+dy*cos];};
  const mouth=turn(face.mouth),chin=turn(face.chin),jaw=Math.max(1,chin[1]-mouth[1]);
  // The mouth opens as far as the jaw allows: never past what the chin or beard below it can absorb.
  const open=Math.min(face.mouthW*u*.56,jaw*.66)*(face.drop??1);
  return {rad,pivot,eyes:face.eyes.map(turn),r:face.eyeR*u,brow:face.brow*u,mouth,half:face.mouthW*u/2,jaw,open,cover:face.cover,teeth:face.teeth!==false};
}
const upright=new WeakMap<object,Map<string,HTMLCanvasElement>>();
/** The portrait turned so this face is upright: strips are sampled from it and drawn back turned the other way. */
function turned(img:Source,id:string,size:number,plan:FacePlan){
  let sizes=upright.get(img);if(!sizes){sizes=new Map();upright.set(img,sizes);}
  const key=id+':'+size;let canvas=sizes.get(key);
  if(!canvas){
    canvas=document.createElement('canvas');canvas.width=canvas.height=size;
    const c=canvas.getContext('2d')!;
    c.translate(plan.pivot[0],plan.pivot[1]);c.rotate(-plan.rad);c.translate(-plan.pivot[0],-plan.pivot[1]);
    c.drawImage(img,0,0,size,size);sizes.set(key,canvas);
  }
  return canvas;
}
const bulge=(t:number,power:number)=>Math.pow(Math.max(0,1-t*t),power);
/** Draw the portrait with its face startled by `k` (0 calm to 1 full). The canvas is square, the size of the portrait. */
export function drawScared(ctx:CanvasRenderingContext2D,img:Source,id:string,k:number){
  const size=ctx.canvas.width,face=FACES[id];
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,size,size);ctx.drawImage(img,0,0,size,size);
  if(!face||k<=.004)return;
  const plan=facePlan(face,size),src=turned(img,id,size,plan);
  ctx.save();
  ctx.translate(plan.pivot[0],plan.pivot[1]);ctx.rotate(plan.rad);ctx.translate(-plan.pivot[0],-plan.pivot[1]);
  // One column: each source span between neighbouring `from` rows is drawn into the matching `to` rows.
  const column=(x:number,from:number[],to:number[])=>{
    for(let i=1;i<from.length;i++){
      const sh=from[i]-from[i-1],dh=to[i]-to[i-1];
      if(sh>.01&&dh>.01)ctx.drawImage(src,x,from[i-1],1,sh,x,to[i-1],1.02,dh+.35);
    }
  };
  // Eyes and brows. Shades stay exactly as drawn; behind clear glasses the eyes open a little and the frames stay.
  if(plan.cover!=='shades'){
    const r=plan.r,soft=plan.cover==='glasses'?.55:1,lift=plan.cover==='glasses'?0:k*.8*r;
    for(const [ex,ey] of plan.eyes){
      const half=Math.round(2.5*r),browTop=ey-plan.brow-.65*r,browBot=Math.min(ey-plan.brow+.65*r,ey-.8*r),top=browTop-1.9*r,bottom=ey+2.1*r;
      for(let dx=-half;dx<=half;dx++){
        const f=bulge(dx/half,1.3),up=lift*f,grow=k*soft*f;
        const to=[top,browTop-up,browBot-up,ey-.8*r-grow*.5*r,ey+.8*r+grow*.3*r,bottom];
        for(let i=1;i<to.length;i++)to[i]=Math.max(to[i],to[i-1]+.2);
        column(Math.round(ex)+dx,[top,browTop,browBot,ey-.8*r,ey+.8*r,bottom],to);
      }
    }
  }
  // Jaw: everything from the lip line to the chin slides down, widest in the middle, and the neck below takes it up.
  const [mx,my]=plan.mouth,half=Math.round(plan.half),open=plan.open*k,below=plan.jaw*.7;
  const gap=(dx:number)=>open*bulge(dx/half,.62);
  ctx.save();
  ctx.beginPath();ctx.moveTo(mx-half,my);
  for(let dx=-half;dx<=half;dx++)ctx.lineTo(mx+dx,my+gap(dx)+.6);
  ctx.lineTo(mx+half,my);ctx.closePath();ctx.clip();
  const dark=ctx.createLinearGradient(0,my,0,my+open);
  dark.addColorStop(0,'#2b070c');dark.addColorStop(.55,'#4a0e16');dark.addColorStop(1,'#1c0407');
  ctx.fillStyle=dark;ctx.fillRect(mx-half,my-1,half*2,open+3);
  // Tongue low in the mouth, then the upper teeth under the lip.
  const tongue=ctx.createRadialGradient(mx,my+open*.92,0,mx,my+open*.92,half*.62);
  tongue.addColorStop(0,'#c75561');tongue.addColorStop(1,'#8a2c38');
  ctx.fillStyle=tongue;ctx.beginPath();ctx.ellipse(mx,my+open*1.02,half*.55,open*.42,0,0,Math.PI*2);ctx.fill();
  if(plan.teeth){
    const th=Math.min(open*.3,half*.34),tw=half*.74;
    const enamel=ctx.createLinearGradient(0,my,0,my+th);
    enamel.addColorStop(0,'#cfc6b6');enamel.addColorStop(.35,'#f4eee2');enamel.addColorStop(1,'#e2d9c8');
    ctx.fillStyle=enamel;ctx.beginPath();
    ctx.moveTo(mx-tw,my-1);ctx.lineTo(mx+tw,my-1);ctx.lineTo(mx+tw*.94,my+th*.8);ctx.quadraticCurveTo(mx,my+th*1.18,mx-tw*.94,my+th*.8);ctx.closePath();ctx.fill();
    ctx.strokeStyle='rgba(70,40,34,.45)';ctx.lineWidth=Math.max(.5,size/420);
    const teeth=6;ctx.beginPath();
    for(let i=1;i<teeth;i++){const x=mx-tw+2*tw*i/teeth;ctx.moveTo(x,my);ctx.lineTo(x,my+th*.95);}
    ctx.stroke();
  }
  // Shade under the upper lip so the mouth reads as deep, not painted on.
  const lip=ctx.createLinearGradient(0,my,0,my+open*.3);
  lip.addColorStop(0,'rgba(10,2,4,.55)');lip.addColorStop(1,'rgba(10,2,4,0)');
  ctx.fillStyle=lip;ctx.fillRect(mx-half,my,half*2,open*.3);
  ctx.restore();
  for(let dx=-half;dx<=half;dx++){
    const d=gap(dx);if(d<.05)continue;
    column(Math.round(mx)+dx,[my,my+plan.jaw,my+plan.jaw+below],[my+d,my+plan.jaw+d*.34,my+plan.jaw+below]);
  }
  ctx.restore();
}

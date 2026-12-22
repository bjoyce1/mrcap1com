import './signature-depth.css';
// Coordinates are in the approved 300-unit square portrait, independent of tile size.
// Each path describes a joint or foreground prop. The second path, where present,
// marks only the exposed area to clear, leaving the shirt or neck behind the joint.
type Canvas = CanvasRenderingContext2D;
type Part = { shape:string; clear?:string; x:number; y:number };
type Rig = { title:string; note:string; color:string; parts:Part[] };
const joint=(x:number,y:number,shape:string,clear?:string):Part=>({x,y,shape,clear});
export const SIGNATURES: Record<string,Rig> = {
  'k-rino': {
    title:'Cool nod', note:'Chin dip, then a streak of blue across the shades.', color:'#60d6ff',
    parts:[
      joint(155,148,'M75 0H266V146L173 151Q154 177 123 146L119 127Q121 116 108 114L94 100Z','M76 0H266V120L163 147L124 130L104 105Z'),
      joint(46,167,'M17 184L8 111L78 69L101 110Q123 115 121 125L108 136L110 150L72 163L62 189Z','M13 135L77 68L105 113L108 142L61 150L28 170Z')
    ]
  },
  'mr-cap': {
    title:'The callout',note:'The brim drops first. The mic hand follows on the beat.',color:'#d8a1ff',
    parts:[
      joint(150,146,'M60 0H206L200 60L212 78L209 102L200 118L186 136L164 147L140 146L120 138L114 126L104 117L92 113L92 88L64 74Z','M60 0H208L204 100L176 130L126 126L98 108L92 86L62 76Z'),
      joint(46,212,'M29 178L44 160L62 156L74 150L75 132L86 123L104 123L115 136L112 154L99 166L98 178L105 189L95 195L80 198L80 212L70 221L52 217L34 210Z','M34 178L46 164L64 160L78 152L79 134L88 127L102 127L111 138L108 152L95 166L94 178L100 188L92 191L77 194L76 210L68 217L52 213L37 206Z')
    ]
  },
  'klondike-kat': {
    title:'Chin up',note:'A slow chin lift over crossed arms, finished with a gold accent.',color:'#ffcd63',
    parts:[
      joint(145,138,'M54 0H232L203 119L178 144L141 143L105 119L80 108Z','M60 0H232V115L169 138L96 106Z'),
      joint(116,172,'M44 128L92 119L109 128Q130 147 158 151L201 147L252 193L207 203L80 202Z','M44 128L91 121L115 137L98 149L51 177Z')
    ]
  },
  'point-blank': {
    title:'Under the brim',note:'A measured bow and a silver glint along the fedora.',color:'#ff7760',
    parts:[
      joint(145,139,'M43 0H248V113L206 120L162 145L126 141L98 119L64 106Z','M46 0H248V107L170 133L102 113Z')
    ]
  },
  'k-water': {
    title:'Second look',note:'A sideways head turn against a planted hand, with a green lens flare.',color:'#58ffd0',
    parts:[
      joint(159,148,'M39 0H240L213 128L182 143L168 139L147 141L130 153L101 149L59 130Z','M48 0H245L215 132L181 139L134 140L86 143Z'),
      joint(127,190,'M109 190L133 165L138 147L153 140L170 138L182 145L180 172L157 187L140 193Z','')
    ]
  },
  'cl-che': {
    title:'Hair flip',note:'The shoulder leads. Curls swing back and the earring catches light.',color:'#ff81d6',
    parts:[
      joint(120,66,'M16 0H146L126 48L102 80L105 130L86 140L56 193L20 191Z','M15 0H122L99 52L94 120L50 170L16 188Z'),
      joint(179,140,'M178 4L225 0L282 100L222 153L196 153L181 143L193 121L228 101L200 54L189 33Z','M189 4L231 0L283 106L211 157L198 143L234 98L205 46Z'),
      joint(150,138,'M102 17L172 0L196 35L208 83L190 125L174 145L139 144L110 124L98 92Z','M133 27L185 23L206 72L183 123L147 122L111 91Z'),
      joint(115,99,'M105 98L122 95L128 115L118 135L106 128L102 111Z','')
    ]
  },
  'murder-one': {
    title:'Double take',note:'A sharp point and a quick nod. The cup stays level.',color:'#ff696c',
    parts:[
      joint(159,128,'M69 0H255V110L197 132L151 139L121 125L95 104Z','M72 0H255L211 115L155 125L110 108Z'),
      joint(53,149,'M28 92L75 69L94 74L102 103Q125 114 119 131L115 145L109 170L82 180L51 182L34 169Z','M42 104L70 69L95 74L112 112L113 154L96 165L62 170Z')
    ]
  },
  'rapper-k': {
    title:'Rep the South',note:'Both thumbs pull in toward the SPC lettering in a double beat.',color:'#df97ff',
    parts:[
      joint(149,170,'M91 0H256V112L224 141Q194 190 156 185Q102 180 88 135L75 86L89 74Z','M94 0H254V109L219 142Q188 184 151 173Q110 163 95 132L79 90Z'),
      joint(52,196,'M44 182L67 155L87 156L107 167L103 181Q124 190 114 199L96 195L75 196L64 205Z','M52 181L70 158L87 159L102 169L99 186L112 194L70 192L61 198Z'),
      joint(240,201,'M187 191L205 188L201 179L222 170L239 178L247 194L236 209L218 204L190 201Z','M190 193L208 191L204 182L222 174L236 181L243 194L232 205L220 202L193 198Z')
    ]
  },
  'komodo-dbx': {
    title:'Lean back',note:'A backward rock under the tilted cap, then an open-hand downbeat.',color:'#74c5ff',
    parts:[
      joint(136,155,'M68 0H290V145L208 151L201 168L175 163L155 180Q93 171 79 141L73 94Z','M71 0H286V142L202 148L195 164L171 160L153 171L92 155L78 120Z'),
      joint(51,202,'M35 192L62 164L68 146Q87 144 85 168L81 178L110 188Q115 199 103 199L88 195L107 216L101 224L82 217L86 226L77 230L53 215Z','M43 194L65 165L70 150Q85 148 82 167L79 182L107 191L103 196L78 192L104 218L82 211L82 226L55 211Z')
    ]
  },
  'ganxsta-nip': {
    title:'Split light',note:'The head banks forward as a red beam traces the skull side.',color:'#ff625d',
    parts:[
      joint(155,147,'M79 0H266V117L182 153L150 161L117 141L119 126L101 108L89 74Z','M88 0H260V103L190 141L141 139L116 118L94 73Z'),
      joint(55,167,'M37 141L69 124L79 94L96 92L103 124L118 138L110 174L99 188L50 186Z','M55 133L80 95L98 99L114 141L108 170L70 177Z')
    ]
  },
  'dope-e': {
    title:'Ice flash',note:'The rings come forward, then light travels back to the shades.',color:'#94ffc7',
    parts:[
      joint(161,152,'M58 0H241V121L207 128L176 159L142 155L113 129L92 108Z','M61 0H238V113L179 144L135 139L101 113Z'),
      joint(48,172,'M15 143L65 109L100 107L115 114L115 128L104 132L122 145L113 155L89 156L64 177L37 180Z','M27 143L69 109L98 108L113 121L104 148L71 161L48 176Z')
    ]
  },
  'psk-13': {
    title:'One-two',note:'Left and right hands take turns before the final two-hand point.',color:'#ffb256',
    parts:[
      joint(153,174,'M53 0H256V84L225 86L230 132L216 156Q197 194 155 193Q116 193 90 149L69 103L74 94Z','M57 0H254V78L221 84L225 130L211 156Q191 184 155 179Q112 178 97 145L73 108L79 94Z'),
      joint(61,207,'M40 201L56 174Q112 150 96 180Q117 188 107 204L99 204L84 224Q49 225 40 201Z','M45 199L61 177Q106 155 93 182L107 192L98 203L80 222L54 215Z'),
      joint(253,197,'M265 195L243 173Q198 167 210 189Q192 193 202 209L219 223Q247 233 265 195Z','M261 195L243 178Q207 170 213 190L201 201L220 220Q246 227 261 195Z')
    ]
  }
};

export type Textures={rest:HTMLImageElement;bg:HTMLImageElement;char:HTMLImageElement;plate:HTMLImageElement};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
function rise(t:number,a:number,b:number){const x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
function beat(t:number,a:number,b:number,c:number,d:number){return rise(t,a,b)*(1-rise(t,c,d))}
function plane(size:number){
  const c=document.createElement('canvas');c.width=c.height=size;
  const ctx=c.getContext('2d');
  if(!ctx)throw Error('No drawing context');
  ctx.setTransform(size/300,0,0,size/300,0,0);ctx.imageSmoothingEnabled=true;
  return ctx;
}
const draw=(ctx:Canvas,source:CanvasImageSource)=>ctx.drawImage(source,0,0,300,300);
function cut(ctx:Canvas,path:string,src:CanvasImageSource){
  ctx.save();ctx.clip(new Path2D(path));draw(ctx,src);ctx.restore();
}
function prepare(rig:Rig,art:Textures,size:number){
  const base=plane(size),mask=plane(size);
  draw(base,art.char);
  for(const part of rig.parts)if(part.clear)cut(mask,part.clear,art.char);
  base.globalCompositeOperation='destination-out';
  for(const dx of [-.55,.55])for(const dy of [-.55,.55])base.drawImage(mask.canvas,dx,dy,300,300);
  
  base.globalCompositeOperation='source-over';
  const limbs=rig.parts.map(part=>{
    const layer=plane(size);cut(layer,part.shape,art.char);return {...part,layer:layer.canvas}
  });
  return {base:base.canvas,limbs};
}
function star(c:Canvas,x:number,y:number,s:number,color:string,angle=0){
  if(s<.2)return;
  c.save();c.globalAlpha=.78;c.translate(x,y);c.rotate(angle);
  const light=c.createRadialGradient(0,0,0,0,0,s);
  light.addColorStop(0,'#ffffff');light.addColorStop(.23,color+'ab');light.addColorStop(1,color+'00');
  c.fillStyle=light;c.fillRect(-s,-s,s*2,s*2);
  c.beginPath();
  for(let j=0;j<8;j++){const r=j%2?s*.13:s,theta=j*Math.PI/4;c.lineTo(Math.cos(theta)*r,Math.sin(theta)*r)}
  c.fillStyle='#fff';c.fill();c.restore();
}
function glint(c:Canvas,outline:string,x:number,y:number,w:number,h:number,p:number,color:string){
  if(p<=0||p>=1)return;
  c.save();c.clip(new Path2D(outline));
  const at=x-22+(w+44)*p;c.translate(at,y+h*.5);c.rotate(.31);
  const strip=c.createLinearGradient(-16,0,16,0);
  strip.addColorStop(0,color+'00');strip.addColorStop(.42,color+'ac');strip.addColorStop(.51,'#ffffff');strip.addColorStop(.65,'#ffffff8a');strip.addColorStop(1,color+'00');
  c.globalCompositeOperation='screen';c.fillStyle=strip;c.fillRect(-18,-h-20,36,h*2+40);
  c.fillStyle=color+'aa';c.fillRect(-21,-h-20,2,h*2+40);c.restore();
}
function arc(c:Canvas,x:number,y:number,r:number,from:number,to:number,t:number,color:string){
  if(t<=0||t>=1)return;
  c.save();c.globalAlpha=Math.sin(Math.PI*t)*.68;c.strokeStyle=color;c.shadowColor=color;c.shadowBlur=3;c.lineWidth=2;c.lineCap='round';
  c.beginPath();c.arc(x,y,r+10*t,from+(to-from)*t*.5,from+(to-from)*(.5+t*.5));c.stroke();c.restore()
}

/** Sway direction, time of impact, shoulder turn, lift, depth and recoil.
 * Motion is on separate skyline, figure, foreground joints and type planes. */
export const PUNCH:Record<string,readonly number[]>={
 'k-rino':       [-1,.55, 9, 9, .31, .67],
 'mr-cap':       [ 1,.38,13,10, .34, .69],
 'klondike-kat': [-1,.50, 7,13, .28, .74],
 'point-blank':  [ 1,.33,11, 6, .30, .70],
 'k-water':      [-1,.39,16, 8, .27, .75],
 'cl-che':       [ 1,.42,14,11, .27, .76],
 'murder-one':   [-1,.29,14, 8, .31, .57],
 'rapper-k':     [ 1,.23, 9, 9, .26, .57],
 'komodo-dbx':   [-1,.56,10, 8, .29, .70],
 'ganxsta-nip':  [ 1,.47,15,11, .31, .68],
 'dope-e':       [-1,.29,12, 9, .29, .63],
 'psk-13':       [ 1,.20,11, 8, .24, .69]
};
const TALL=new Set(['rapper-k','psk-13','komodo-dbx']);
export function signatureRenderer(id:string,art:Textures,size=512){
  const rig=SIGNATURES[id],{base,limbs}=prepare(rig,art,size);
  const c=plane(size),color=rig.color,sky=plane(size),title=plane(size);
  c.canvas.width=c.canvas.height=Math.ceil(size*4/3);
  const ratio=c.canvas.width/400;c.setTransform(ratio,0,0,ratio,50*ratio,50*ratio);
  const relief=document.createElement('span');
  relief.className='sp-relief';
  relief.setAttribute('aria-hidden','true');
  c.canvas.className='sp-figure';title.canvas.className='sp-plate';
  relief.append(c.canvas,title.canvas);
  // The source plate is not identical to the original type on every card.
  // Use the full lower portion so crowns and small lettering stay crisp.
  // The big-headed trio's chins and hands reach lower, so their figures stay whole down to the crown line.
  const tall=TALL.has(id),split=tall?222:id==='cl-che'?185:205,solid=tall?224:218;
  // Feather the lower artwork in instead of cutting it straight across, so no hands or shirt repeat above the name.
  draw(title,art.rest);
  title.save();title.globalCompositeOperation='destination-in';
  const feather=title.createLinearGradient(0,tall?212:192,0,solid);
  feather.addColorStop(0,'transparent');feather.addColorStop(1,'#000');
  title.fillStyle=feather;title.fillRect(0,0,300,300);title.restore();
  draw(title,art.plate);
  const [direction,attack,turn,lift,travel,echo]=PUNCH[id];
  let drive=0;
  function pose(t:number){
    const envelope=beat(t,0,.16,.74,1);
    const strike=beat(t,Math.max(0,attack-.19),attack,attack+.035,attack+.25);
    const response=beat(t,echo-.14,echo,echo+.03,Math.min(1,echo+.22));
    const lean=direction*(strike-.66*response);
    const up=lift*(.5*envelope+.6*strike+.28*response);
    drive=Math.max(strike,response);
    const tilt=(id==='komodo-dbx'?-9:7)*strike-5*response;
    const sizeGain=travel*(.59*envelope+.43*strike+.31*response);
    const rot=turn*lean;
    // Each beat comes forward from the base of the shoulders. Keep the
    // horizontal reach restrained when the same Legend spans adjacent reels.
    c.canvas.style.transform='perspective(620px) translate3d('+(lean*2.35)+'%,'+(-up*.29)+'%,0) rotateY('+rot+'deg) rotateX('+tilt+'deg) rotateZ('+(-lean*3.5)+'deg) scale('+(1+sizeGain)+')';
    // The plate only swells a little from its base, so its edges never part from the frame.
    title.canvas.style.transform='perspective(580px) rotateX('+(-3*response)+'deg) scale('+(1+.03*response)+')';
    relief.style.opacity=String(beat(t,0,.078,.91,1));
    sky.canvas.style.transform='perspective(600px) rotateY('+(-rot*.45)+'deg) rotateX('+(-tilt*.76)+'deg) scale('+(1+.045*envelope)+')';
    sky.clearRect(0,0,300,300);draw(sky,art.rest);
    if(t<=0||t>=1)return;
    sky.save();
    sky.globalAlpha=beat(t,0,.08,.91,1);
    draw(sky,art.bg);sky.globalAlpha=.26*envelope;sky.fillStyle='#080411';sky.fillRect(0,0,300,300);
    sky.restore();
  }
  const move=(index:number,x=0,y=0,angle=0,scale=1,accent?:()=>void)=>{
    const part=limbs[index];c.save();const swell=1+drive*.24;
    c.translate(part.x+x*swell,part.y+y*swell);c.rotate(angle*1.25*Math.PI/180);
    const gain=1+(scale-1)*(1.22+.15*drive);c.scale(gain,gain);
    c.translate(-part.x,-part.y);draw(c,part.layer);accent?.();c.restore()
  };
  function render(t:number){
    pose(t);c.clearRect(-50,-50,400,400);
    if(t<=0||t>=1)return;
    draw(c,base);
    const pulse=(a:number,b:number,d:number,e:number)=>beat(t,a,b,d,e);
    const pass=(a:number,b:number)=>clamp((t-a)/(b-a));
    const flash=(x:number,y:number,r:number,a:number,b:number)=>star(c,x,y,r*Math.sin(Math.PI*pass(a,b)),color,t*.9);
    switch(id){
      case 'k-rino':{
        const nod=pulse(.04,.29,.33,.62),up=pulse(.38,.62,.68,.96),point=pulse(.38,.54,.64,.89);
        move(0,2*nod-2*up,9*nod+2*up,6*nod-5*up,1+.02*nod,()=>{
          glint(c,'M117 55Q142 62 179 87L218 96Q213 128 174 105L171 96Q151 107 126 88Z',118,56,101,59,pass(.36,.72),color);
          flash(201,103,14,.58,.78)
        });
        move(1,3*point,-3*point,-3*point,1+.105*point);break
      }
      case 'mr-cap':{
        const tip=pulse(.02,.22,.3,.52),hand=pulse(.22,.38,.52,.8),bounce=pulse(.51,.66,.7,.95);
        move(0,-3*tip,9*tip+2*bounce,-6*tip+2*bounce,1+.028*tip);
        flash(158,204,15,.5,.84);
        move(1,5*hand,-2*hand+2*bounce,-3*hand,1+.15*hand,()=>flash(95,136,9,.3,.57));
        arc(c,153,135,52,-.35,.65,pass(.29,.61),color);break
      }
      case 'klondike-kat':{
        const breath=pulse(.04,.31,.49,.88),lift=pulse(.14,.5,.69,.97);
        move(1,0,-4*breath,1.5*breath,1+.035*breath);
        move(0,3*lift,4*breath-10*lift,4*lift,1+.035*lift,()=>flash(101,84,14,.37,.73));
        arc(c,150,84,91,3.1,4.42,pass(.26,.8),color);break
      }
      case 'point-blank':{
        const bow=pulse(.04,.28,.46,.78),look=pulse(.51,.72,.77,.99);
        move(0,-3*bow,12*bow+3*look,6*bow-4*look,1+.025*bow,()=>{
          glint(c,'M75 53Q135 19 235 87L225 99Q149 49 77 70Z',70,30,174,70,pass(.22,.59),'#ffdcbc');
          flash(205,71,13,.47,.73)
        });flash(185,187,9,.66,.87);break
      }
      case 'k-water':{
        const tilt=pulse(.08,.38,.53,.77),back=pulse(.54,.76,.81,.99);
        move(0,-4*tilt+3*back,1.5*tilt,-8*tilt+3*back,1+.03*tilt,()=>{
          glint(c,'M94 104L137 92L148 92L190 76L189 102L153 111L143 107L135 121L106 125Z',95,79,100,42,pass(.28,.65),color);
          flash(180,83,11,.52,.7)
        });move(1,0,0,0);break
      }
      case 'cl-che':{
        const shoulder=pulse(.01,.25,.33,.65),turn=pulse(.16,.41,.48,.78),follow=pulse(.24,.52,.55,.88),settle=pulse(.57,.76,.82,1);
        move(0,-3*follow,2*follow,6.5*follow-2*settle,1+.04*follow);
        move(1,shoulder,shoulder,2.5*shoulder,1+.035*shoulder,()=>flash(212,53,12,.12,.38));
        move(2,2*turn,3*turn,4*turn-2*settle,1+.015*turn);
        move(3,5*turn,4*turn,14*follow-8*settle,1,()=>flash(118,120,13,.44,.78));break
      }
      case 'murder-one':{
        const jab=pulse(.1,.29,.38,.56),recoil=pulse(.35,.55,.59,.85),nod=pulse(.58,.72,.76,.98);
        move(0,4*recoil,5*recoil+5*nod,3*recoil-3*nod,1+.015*nod);
        move(1,-2*jab+3*recoil,-5*jab+3*recoil,-4*jab+2*recoil,1+.21*jab);
        arc(c,72,119,58,2.54,4.3,pass(.17,.45),color);arc(c,72,119,63,2.52,4,pass(.24,.51),'#ffcf94');
        flash(232,144,10,.49,.72);break
      }
      case 'rapper-k':{
        const hit=pulse(.04,.23,.27,.46)+pulse(.4,.54,.65,.92),nod=pulse(.24,.38,.45,.72);
        move(0,0,7*nod,4*nod,1+.03*nod);
        move(1,8*hit,-3*hit,5*hit,1+.065*hit);move(2,-8*hit,-5*hit,-4*hit,1+.075*hit);
        glint(c,'M100 176L128 190L158 200L190 180L200 212L150 220L102 210Z',98,176,104,44,pass(.54,.86),color);break
      }
      case 'komodo-dbx':{
        const lean=pulse(.04,.35,.41,.74),down=pulse(.37,.56,.66,.9);
        move(0,3*lean,4*lean+4*down,5*lean-3*down,1+.01*lean,()=>flash(226,32,12,.22,.52));
        move(1,6*down,6*down-5*lean,6*down-6*lean,1+.12*down);
        arc(c,79,151,58,.54,1.7,pass(.47,.78),color);break
      }
      case 'ganxsta-nip':{
        const tilt=pulse(.03,.26,.57,.91),hand=pulse(.36,.52,.61,.84);
        move(0,-3*tilt,7*tilt,6*tilt,1+.028*tilt,()=>{
          glint(c,'M185 67L217 87L204 125L172 151L155 142L172 101Z',154,60,70,96,pass(.23,.63),color);
          flash(194,100,15,.33,.7)
        });move(1,3*hand,-4*hand,-4*hand,1+.09*hand);break
      }
      case 'dope-e':{
        const hand=pulse(.02,.27,.43,.76),nod=pulse(.32,.56,.62,.92);
        move(0,3*nod,8*nod,4*nod,1+.02*nod,()=>{
          glint(c,'M96 69L143 55L146 50L193 41L189 70L149 81L142 72L132 92L102 98Z',94,43,105,56,pass(.51,.85),color);
          flash(169,56,14,.64,.91)
        });
        move(1,3*hand,-6*hand,-5*hand,1+.17*hand,()=>{flash(67,155,17,.16,.45);flash(80,141,15,.26,.56);flash(94,138,11,.36,.63)});break
      }
      case 'psk-13':{
        const both=pulse(.56,.69,.76,.97),left=pulse(.02,.17,.22,.4)+both*.8,right=pulse(.23,.4,.45,.6)+both*.8;
        move(0,0,both*7,-3*both,1+.02*both);move(1,2*left,-3*left,-4*left,1+.14*left);move(2,-3*right,-2*right,4*right,1+.125*right);
        flash(70,190,11,.07,.31);flash(256,188,11,.28,.55);flash(124,30,15,.61,.86);break
      }
    }
    // Fade open edges behind the name plate instead of trimming the forehead.
    c.save();c.globalCompositeOperation='destination-in';
    // Ends where the plate's feather turns solid, so no dark band opens between figure and name.
    const fade=c.createLinearGradient(0,split-12,0,solid);
    fade.addColorStop(0,'#000');fade.addColorStop(1,'transparent');
    c.fillStyle=fade;c.fillRect(-50,-50,400,400);c.restore();
  }
  render(0);
  return {canvas:sky.canvas,relief,render}
}

// Dimensional direct-drive deck. All geometry is drawn here. The only image is
// the supplied DJ Screw portrait, carried from the original tile to the label.
import './screw-deck.css';
import {attachVinyl} from './screw-interaction';
import {createPlatter,needleHeight,songRide} from './deck-physics';

type Pattern=readonly (readonly [number,number])[];
const sat=(x:number)=>Math.max(0,Math.min(1,x));
function ease(x:number){const v=sat(x);return v*v*(3-2*v)}
const step=(n:number,a:number,b:number)=>ease((n-a)/(b-a));
const repeat=(n:number,gen:(i:number)=>string)=>Array.from({length:n},(_,i)=>gen(i)).join('');
const rings=repeat(122,i=>{
  const radius=129+i*1.51;
  return '<circle r="'+radius.toFixed(1)+'" opacity="'+(.13+.1*Math.sin(i*.8)).toFixed(2)+'" />';
});
const band=(r:number)=>'<circle r="'+r+'" fill="none" stroke="#06050c" stroke-width="4"/><circle r="'+(r+2)+'" fill="none" stroke="#bab4d4" stroke-opacity=".47" stroke-width=".8"/>';
const grooves='<svg viewBox="-320 -320 640 640"><circle r="318" fill="#100f16" stroke="#71677c" stroke-width="2"/><circle r="313" stroke="#08070a" stroke-width="3" fill="none"/><g fill="none" stroke="#a7a3ba" stroke-width=".72">'+rings+'</g>'+[128,157,195,237,283,309].map(band).join('')+'<circle r="126" fill="#060608" stroke="#a07d4d" stroke-width="1.3"/></svg>';
const silver=(id:string,colors:string[],y=0)=>'<linearGradient id="'+id+'" x2="'+(y?'0':'1')+'" y2="'+y+'">'+colors.map((v,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+v+'"/>').join('')+'</linearGradient>';
const chrome=['#36333b','#cfcdc9','#fff8ef','#878387','#35303b','#8d8b98','#27242d'];
const metal=['#211e2a','#525063','#353240','#211f2a','#15141a'];
const gold=['#6b4521','#ffdd8b','#ffeabe','#ab702d','#4a2b17'];
const knob=(x:number,y:number,r:number)=>'<g transform="translate('+x+' '+y+')"><circle cy="5" r="'+(r+4)+'" fill="#07070b"/><circle r="'+r+'" fill="url(#sd-chrome)"/><circle r="'+(r-4)+'" fill="#191920" stroke="#09080e" stroke-width="2"/><circle r="'+(r-9)+'" fill="url(#sd-metal)" stroke="#656271" stroke-width="1"/><path d="M0 '+(-r+5)+'v12" stroke="#f3c477" stroke-width="3"/></g>';
const ticks=repeat(43,i=>'<path d="M924 '+(341+i*6.5)+' h'+(i%7===0?14:6)+'" stroke="#aca7ab" opacity=".8" stroke-width="1.6"/>');
const deckArt='<svg viewBox="0 0 1000 744" fill="none" xmlns="http://www.w3.org/2000/svg"><defs>'+
 silver('sd-metal',metal,1)+silver('sd-chrome',chrome)+silver('sd-gold',gold)+silver('sd-base',['#41404a','#252430','#2d2b39','#191823','#35333f'])+
 '<pattern id="sd-brush" width="8" height="4" patternUnits="userSpaceOnUse"><path d="M0 0h8M0 2h8" stroke="#b0aeb9" stroke-opacity=".078" stroke-width=".7"/></pattern></defs>'+
 '<rect x="3" y="3" width="994" height="738" rx="30" fill="url(#sd-base)" stroke="url(#sd-chrome)" stroke-width="6"/><rect x="9" y="8" width="982" height="728" rx="26" fill="url(#sd-brush)" stroke="#090810" stroke-width="2"/>'+
 '<rect x="16" y="15" width="968" height="713" rx="21" stroke="#b69462" stroke-opacity=".68" stroke-width="1.6"/>'+
 [ [37,37],[963,37],[37,707],[963,707] ].map(([x,y])=>'<g transform="translate('+x+' '+y+')"><circle r="8" fill="#15141c" stroke="#817776"/><path d="M-4 0H4M0 -4V4" stroke="#77757f" stroke-width="2"/></g>').join('')+
 '<circle cx="410" cy="374" r="351" fill="#0a090f" stroke="#07060a" stroke-width="4"/><circle cx="410" cy="374" r="347" fill="url(#sd-chrome)" stroke="#9f9da6" stroke-width="2"/>'+
 '<g font-family="Arial,sans-serif" text-anchor="middle" fill="#eeeae4"><text x="116" y="71" font-size="23" font-weight="1000" font-style="italic" letter-spacing="-1" fill="#f3d397">713 MIXHOUSE</text><text x="116" y="91" font-size="11" font-weight="700" letter-spacing="2.5">DIRECT DRIVE</text>'+
 '<rect x="60" y="625" width="100" height="63" rx="8" fill="#0b0b10"/><rect x="63" y="622" width="94" height="57" rx="6" fill="url(#sd-metal)" stroke="#777380"/><rect x="83" y="631" width="54" height="4" rx="2" fill="#ffac68"/><text x="110" y="660" font-size="12" font-weight="bold">START / STOP</text>'+
 '<path d="M751 321h110v342H751z" fill="#101017" stroke="#494458" stroke-width="2"/><rect x="877" y="300" width="81" height="359" rx="8" fill="#15141b" stroke="#595565"/>'+
 '<text x="918" y="322" font-size="11" font-weight="bold" letter-spacing="1">PITCH</text><path stroke="#05040a" stroke-width="11" d="M907 341v273"/><path stroke="#5d5a68" stroke-width="2" d="M914 341v273"/>'+ticks+
 '<rect x="885" y="526" width="44" height="30" rx="4" fill="url(#sd-metal)" stroke="#999398"/><path stroke="#f9d297" stroke-width="3" d="M887 541h40"/><circle cx="918" cy="639" r="4" fill="#99ead0"/>'+
 '<rect x="725" y="670" width="206" height="39" fill="#0f0f14" rx="4" stroke="#77717b"/><text x="827" y="696" font-style="italic" font-size="20" letter-spacing="4" font-weight="900" fill="#ecd19d">SPC • 713</text>'+
 '<text x="64" y="533" font-size="11" letter-spacing="2">POWER</text><text x="805" y="346" font-size="11" letter-spacing="3">LEVEL</text></g>'+
 knob(82,577,32)+knob(873,167,96)+knob(944,276,17)+
 '<path d="M45 575a37 37 0 0 1 59-28" stroke-width="4" stroke="#ff8654"/><rect x="47" y="399" width="30" height="56" rx="6" fill="url(#sd-chrome)" stroke="#0d0b11"/><path d="M74 403v48" stroke="#fa7552" stroke-width="5"/></svg>';
const armArt='<svg viewBox="0 0 174 580" fill="none"><defs>'+silver('sd-arm',chrome)+silver('sd-weight',metal,1)+silver('sd-brass',gold)+'</defs>'+
 '<rect x="72" y="26" width="30" height="160" rx="7" fill="url(#sd-arm)"/><rect x="48" y="17" width="78" height="61" rx="9" fill="url(#sd-arm)" stroke="#18171c" stroke-width="4"/>'+
 repeat(5,i=>'<path d="M50 '+(28+i*9)+'h74" stroke="#24222e" stroke-width="3"/>')+
 '<rect x="43" y="96" width="88" height="97" rx="13" fill="url(#sd-weight)" stroke="#08070c" stroke-width="4"/><rect x="56" y="99" width="62" height="84" rx="8" stroke="#aaa4a9" stroke-width="3"/>'+
 ['#080710','#54515e','#f2eee4','#86828a','#f0e5d4'].map((s,i)=>'<path d="M'+(87-[0,0,-1,2,5][i])+' 172 V320 C87 384 133 400 113 454 L99 487" stroke="'+s+'" stroke-width="'+[25,20,16,11,3][i]+'"/>').join('')+
 '<circle cx="87" cy="140" r="39" fill="url(#sd-arm)" stroke="#111019" stroke-width="3"/><circle cx="87" cy="140" r="28" fill="#211e29" stroke="#bc9965" stroke-width="3"/><circle cx="87" cy="140" r="14" fill="url(#sd-brass)"/>'+
 '<g transform="translate(99 482) rotate(22)"><rect x="-16" y="-22" width="32" height="43" rx="5" fill="url(#sd-brass)"/><path d="M-17 0h34l9 69h-50z" fill="#101016" stroke="#a2a0b2" stroke-width="3"/><rect x="-12" y="18" width="24" height="31" rx="3" fill="#39313b"/><path d="M19 14q45 4 40 -24" stroke="#c6bec2" stroke-width="7"/><path d="M-14 62h28v10H-14z" fill="#e59f46"/></g></svg>';

// Integrate angular velocity, never seek angles on a beat. This also produces
// the same groove position at 30/60/120 Hz and a natural upright final label.
export function deckClock(pattern:Pattern){
  const total=pattern.reduce((d,p)=>d+p[1],0);
  const rpm:number[]=[0], turns:number[]=[0];
  let elapsed=0, segment=0;
  for(let ms=5;ms<=total;ms+=5){
    while(segment+1<pattern.length && ms>elapsed+pattern[segment][1])elapsed+=pattern[segment++][1];
    const rate=pattern[segment][0];
    const normal=33.33-16*step(ms,3200,total-1050);
    const target=(rate===0?0:rate>.5?normal*1.58:normal)*step(ms,1730,2470)*(1-step(ms,total-1820,total-540));
    const previous=rpm[rpm.length-1];
    const speed=previous+(target-previous)*(1-Math.exp(-5/(rate===0?18:36)));
    rpm.push(speed);turns.push(turns[turns.length-1]+speed*0.03);
  }
  const factor=360*Math.round(turns[turns.length-1]/360)/turns[turns.length-1];
  return (ms:number)=>{
    const index=Math.floor(sat(ms/total)*(rpm.length-1));
    return {angle:turns[index]*factor,rpm:rpm[index]*factor,total};
  };
}

export function mountDeck(parent:HTMLElement,art:string,pattern:Pattern,opts:{xp?:number;preview?:boolean;interactive?:boolean;reduced?:boolean;sound?:()=>boolean;onRide?:(ride:{rate:number;level:number}|null)=>void;onChop?:()=>void;onMix?:(value:number)=>void;onSkip:()=>void}){
 const clock=deckClock(pattern);
 const shell=document.createElement('section');
 shell.className='sd-cinema';
 shell.setAttribute('aria-label','DJ Screw • Screw Time');shell.setAttribute('role','dialog');shell.setAttribute('aria-modal','true');
 shell.classList.toggle('sd-reduced',!!opts.reduced);
 shell.innerHTML='<div class="sd-haze"></div><div class="sd-brand"><span>713 MIXHOUSE &nbsp; / &nbsp; HOUSTON, TX</span><strong>SCREW TIME</strong></div>'+
 '<div class="sd-space"><div class="sd-table"><div class="sd-body">'+
 '<div class="sd-case"></div><div class="sd-top">'+deckArt+'</div>'+
 '<div class="sd-rpm"><b>33.3</b> RPM</div><div class="sd-vu"><i></i><i></i></div>'+
 '<div class="sd-platter"><div></div></div></div>'+
 '<div class="sd-vinyl"><div class="sd-grooves">'+grooves+'</div><div class="sd-light"></div>'+
 '<div class="sd-sleeve"><img class="sd-photo" alt=""><img class="sd-person" alt=""><div class="sd-ring"></div></div>'+
 '<div class="sd-pin"></div></div><div class="sd-arm">'+armArt+'</div></div></div>'+
 '<div class="sd-caption"><strong>DJ SCREW</strong><span>SLOWED &amp; CHOPPED</span></div>'+
 '<button type="button" class="sd-skip">Skip <span aria-hidden="true">››</span></button>';
 const q=(s:string)=>shell.querySelector<HTMLElement>('.sd-'+s)!;
 for(const i of shell.querySelectorAll('img'))i.src=art;
 const detail=q('caption').querySelector('span')!;
 detail.textContent=[opts.preview?'PREVIEW':'', 'SLOWED & CHOPPED',opts.xp?opts.xp.toLocaleString()+' XP':''].filter(Boolean).join('  •  ');
 // The matching B deck reuses the authored metalwork with namespaced SVG paint IDs.
 const b=document.createElement('div');b.className='sd-space sd-space-b';
 b.innerHTML='<div class="sd-table sd-table-b"><div class="sd-body"><div class="sd-case"></div><div class="sd-top">'+deckArt.replace(/sd-/g,'sdb-').replace('713 MIXHOUSE','713 MIXHOUSE B')+'</div><div class="sd-platter"><div></div></div></div><div class="sd-vinyl sd-disc-b">'+grooves+'<span><img src="/games/spc-legends/ui/713-mixhouse-label.webp" alt="713 MIXHOUSE" draggable="false"></span></div><div class="sd-arm">'+armArt.replace(/sd-/g,'sdb-')+'</div></div>';
 shell.append(b);
 const mixer=document.createElement('div');mixer.className='sd-mixer';
 mixer.innerHTML='<strong>713 MIXHOUSE</strong><label>Crossfader<input type="range" min="0" max="100" value="50" aria-label="Crossfader"></label><button type="button" class="sd-chop">CHOP</button><button type="button" class="sd-finish">Finish mix</button>';
 shell.append(mixer);mixer.querySelector<HTMLElement>('.sd-finish')!.hidden=!opts.interactive;
 const instructions=document.createElement('div');instructions.className='sd-instructions';instructions.textContent='Drag vinyl to scratch • Tap CHOP';shell.append(instructions);
 const feedback=document.createElement('div');feedback.className='sd-feedback';feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');feedback.textContent='Mix ready';shell.append(feedback);
 parent.appendChild(shell);
 const stage=q('space'),deck=q('table'),chassis=q('body'),platter=q('platter').firstElementChild as HTMLElement;
 const vinyl=q('vinyl'),groove=q('grooves'),light=q('light'),cover=q('sleeve'),pin=q('pin'),arm=q('arm');
 const speed=q('rpm').querySelector('b')!,meters=q('vu').querySelectorAll('i'),person=q('person');
 const skip=q('skip'),photo=q('photo');
 const oldFocus=document.activeElement as HTMLElement|null;
 const finish=mixer.querySelector<HTMLButtonElement>('.sd-finish')!,chop=mixer.querySelector<HTMLButtonElement>('.sd-chop')!;
 let finishing=false;
 const finishMix=()=>{finishing=true;finish.disabled=true;feedback.textContent='Finishing mix';};
 const hitChop=()=>{feedback.textContent='CHOP • triple repeat';scratches[0].chop();opts.onChop?.();};
 const fader=mixer.querySelector<HTMLInputElement>('input')!;
 const crossfade=()=>{opts.onMix?.(Number(fader.value));feedback.textContent='Mix '+(Number(fader.value)<50?'A':'B')+' • '+fader.value+'%';};
 fader.addEventListener('input',crossfade);
 const escape=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();opts.onSkip();return;}
   if(e.code==='Space' && !(e.target as HTMLElement)?.closest('.sd-cinema')){e.preventDefault();e.stopImmediatePropagation();return;}
   if(e.key.toLowerCase()==='c' && !(e.target instanceof HTMLInputElement)){e.preventDefault();e.stopImmediatePropagation();hitChop();}
   if(e.key==='Tab'){
     const controls=Array.from(shell.querySelectorAll<HTMLElement>('button:not([hidden]),input,[tabindex="0"]'));
     const first=controls[0],last=controls[controls.length-1];
     if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
     else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
   }
 };
 finish.addEventListener('click',finishMix);chop.addEventListener('click',hitChop);

 skip.addEventListener('click',opts.onSkip);
 document.addEventListener('keydown',escape,true);skip.focus({preventScroll:true});
 // Width-limited screens (phones) get a tighter frame so the deck keeps a side margin
 // through the camera push; boost enlarges the opening portrait on portrait phones.
 let tight=false,boost=1;
 const resize=()=>{
   const w=shell.clientWidth,h=shell.clientHeight;
   tight=(w*.90)/1110<Math.min((h*.75)/855,1.23);
   boost=tight&&h>w?1.55:1;
   const scale=Math.min((w*(tight?.84:.90))/1110,(h*.75)/855,1.23);
   stage.style.transform='translate(-50%,-50%) scale('+scale+')';
 };
 resize();window.addEventListener('resize',resize);
 vinyl.dataset.deck='A';const discB=b.querySelector<HTMLElement>('.sd-disc-b')!;discB.dataset.deck='B';
 const interactionOpts={sound:opts.sound??(()=>false),feedback:(text:string)=>{if(feedback.textContent!==text)feedback.textContent=text;},ready:()=>show>2400&&show<CLOSING,reduced:!!opts.reduced};
 const scratches=[attachVinyl(vinyl,interactionOpts),attachVinyl(discB,interactionOpts)];
 const total=clock(0).total,CLOSING=total-2300,HOLD_AT=6500,HOLD_MAX=8000;
 const wheelA=createPlatter(),wheelB=createPlatter();
 // `show` is the scene's own time. It waits while a hand is on a record, so scratching never eats the show.
 let raf=0,closed=false,lastReadout=-1,previousFrame=performance.now(),show=0,extra=0,held=0,riding=false,lastBase=0,sway=0,lastArm=0;
 const started=performance.now();
 function frame(now:number){
   if(closed)return;
   const past=Math.min(250,Math.max(0,now-previousFrame)),dt=Math.min(.1,past/1000);previousFrame=now;
   const touching=scratches.some(s=>s.dragging());let move=past;
   if(opts.reduced&&!finishing){move=0;show=4500;}
   else if(finishing)move=past*1.7;
   else if(touching&&held<HOLD_MAX){held+=past;move=0;}
   else if(opts.interactive){move=Math.min(past,Math.max(0,HOLD_AT-show));if(show>=HOLD_AT)extra+=dt*wheelA.rpm*6;}
   show=Math.min(total,show+move);
   const ms=show,base=clock(ms).angle+extra,turning=dt?(base-lastBase)/dt:0;lastBase=base;
   const hands=step(ms,2400,3300);
   // The motor runs steadily under the chops: they are done on the record, by hand, so the platter never stutters.
   const motor=opts.reduced?0:(33.33-16*step(ms,3200,total-1050))*step(ms,1730,1760)*(1-step(ms,total-1500,total-1200));
   wheelA.advance(dt,motor,scratches[0].dragging()?1:0);wheelB.advance(dt,motor*.83,scratches[1].dragging()?1:0);
   if(ms>=CLOSING)scratches.forEach(s=>s.letGo());
   const drive=opts.reduced?0:base;
   const pace=opts.reduced?0:turning;
   scratches[0].frame(dt,drive,pace,wheelA.rpm*6);scratches[1].frame(dt,drive*.83,pace*.83,wheelB.rpm*6);
   const upright=sat((ms-CLOSING)/(total-250-CLOSING)),endAt=opts.reduced?0:clock(total).angle+extra;
   scratches[0].record.settle(upright,endAt);scratches[1].record.settle(upright,endAt*.83);
   const angle=scratches[0].record.angle,bAngle=scratches[1].record.angle,rpm=wheelA.rpm;
   // The song is on deck A's record: it slows, stops and catches up with it.
   const touched=scratches[0].touched();
   if(touched){riding=true;opts.onRide?.(songRide(scratches[0].record.speed,scratches[0].dragging()?150:Math.max(60,turning)));}
   else if(riding){riding=false;opts.onRide?.(null);feedback.textContent='Back in the mix';}
   const scale=Math.min((shell.clientWidth*(tight?.84:.90))/1110,(shell.clientHeight*.75)/855,1.23);
   stage.style.transform='translate(-50%,-50%) translate('+(tight?0:-shell.clientWidth*.23*hands)+'px,'+(tight?-shell.clientHeight*.10*hands:0)+'px) scale('+(scale*(1-(tight?.10:.36)*hands))+')';
   b.style.transform='translate(-50%,-50%) scale('+(scale*(tight?.48:.64))+')';
   b.style.opacity=String(hands);mixer.style.opacity=instructions.style.opacity=feedback.style.opacity=String(hands);
   b.style.pointerEvents=mixer.style.pointerEvents=hands>.9?'auto':'none';
   b.querySelector<HTMLElement>('.sd-table-b')!.style.transform='rotateX(27deg)';
   discB.style.transform='translateZ(45px) rotate('+bAngle+'deg)';
   b.querySelector<HTMLElement>('.sd-platter > div')!.style.transform='rotate('+wheelB.angle+'deg)';
   b.querySelector<HTMLElement>('.sd-arm')!.style.transform='translateZ(70px) rotateZ(28deg)';
   const entrance=step(ms,0,490),wrap=step(ms,800,1760),shrink=step(ms,1010,2000);
   const land=step(ms,1240,2230),follow=step(ms,2350,total-860);
   const lift=step(ms,total-1040,total-600),cue=step(ms,1960,2890)*(1-step(ms,total-700,total-180));
   // The arm has its own weight: it lags its swing, rocks when it stops, and shivers when the groove is dragged under it.
   const armGoal=1.5+cue*(30.5+11*follow),armStep=armGoal-lastArm;lastArm=armGoal;
   sway+=armStep*-.35;sway*=Math.exp(-dt*5);const rock=sway*Math.cos(ms*.021);
   const shiver=touched?Math.max(-1,Math.min(1,scratches[0].record.speed/900))*.55*Math.sin(now*.09):0;
   const needle=ms<total-1040?needleHeight((ms-2690)/1000):lift,warp=(1-needle)*Math.sin(angle*Math.PI/180)*1.1;
   const back=step(ms,total-500,total);
   const close=step(ms,2380,5110)*(1-step(ms,total-2100,total-570));
   const punch=step(ms,30,480)*(1-step(ms,540,1240));
   // The record is let go just above the platter: it falls the last part and gives one small bounce.
   const drop=sat((ms-1240)/760),since=(ms-2000)/1000;
   const depth=122*(1-drop*drop)+(since>0&&since<.2?4*9*(since/.2)*(1-since/.2):0);
   shell.style.opacity=String((1-back)*step(ms,0,200));
   deck.style.transform='translate3d('+(93*(1-land)+(tight?2:31)*close)+'px,'+(-18*land+25*back)+'px,0) rotateX('+(33*land+7*close-6*follow)+'deg) rotateZ('+(-6*land+10*follow)+'deg) scale('+(1+(tight?.04:.072)*close)+')';
   chassis.style.opacity=String(wrap); // flattening is safe until the case has landed
   chassis.style.transform='translate3d(0,'+(135*(1-land))+'px,'+(-92*(1-land))+'px)';
   vinyl.style.transform='translateZ('+(40+depth)+'px) rotateX('+(-14*(1-entrance)-9*Math.sin(wrap*Math.PI))+'deg) rotateY('+(-29*(1-entrance)+10*punch)+'deg) scale('+((.48+.52*entrance+.045*punch)*(1+(boost-1)*(1-wrap)))+')';
   const recordSize=.58+.42*wrap;
   groove.style.transform='scale('+recordSize+') rotate('+angle+'deg)';
   light.style.transform='scale('+recordSize+') rotate('+(-9+15*follow)+'deg)';
   groove.style.opacity=light.style.opacity=String(wrap);
   cover.style.transform='translateZ(3px) rotate('+angle+'deg) scale('+(.86-.482*shrink)+')';
   cover.style.borderRadius=(5+45*wrap)+'%';
   person.style.transform='translateY(0) scale('+(1+.045*punch)+')';
   person.style.opacity=String(punch);
   // The punch zooms into the portrait, then the camera widens to the record.
   photo.style.transform='translateY('+(10*shrink)+'%) scale('+(1+.28*shrink)+')';
   pin.style.opacity=String(land);
   platter.style.transform='rotate('+wheelA.angle+'deg)';
   arm.style.opacity=String(step(ms,1480,2010));
   arm.style.transform='translateZ('+(69+warp+36*needle)+'px) rotateZ('+(armGoal+rock+shiver)+'deg)';
   if(ms-lastReadout>60){
     speed.textContent=rpm.toFixed(1);
     meters.forEach((m,i)=>{m.style.transform='scaleY('+(0.08+.87*sat(Math.abs(scratches[0].record.speed)/186)*(.72+.23*Math.cos(ms*.023+i)+.05*Math.sin(ms*.093)))+')'});
     lastReadout=ms;
   }
   if(ms>=total){opts.onSkip();return;}
   raf=requestAnimationFrame(frame);
 }
 frame(started);
 return ()=>{closed=true;cancelAnimationFrame(raf);window.removeEventListener('resize',resize);document.removeEventListener('keydown',escape,true);skip.removeEventListener('click',opts.onSkip);finish.removeEventListener('click',finishMix);chop.removeEventListener('click',hitChop);fader.removeEventListener('input',crossfade);scratches.forEach(s=>s.destroy());shell.remove();if(oldFocus?.isConnected)oldFocus.focus({preventScroll:true})};
}

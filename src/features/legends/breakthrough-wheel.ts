import { wheelArt } from './wheel-art';
import { DEMO_WEDGES, landingAngle, pickWedge, prizeLabel, recordDemoPrize, wedgeAtPointer } from './wheel-prizes';
import { prepareReactions } from './wheel-reactions';
import type { WheelTicket } from './wheel-rule';
import type { SynthSound } from './motion';
import { tally } from './hits';
import './breakthrough-wheel.css';

type Options={ticket:WheelTicket;reduced:boolean;sound:SynthSound;onDone:()=>void;index?:number};
/** One presentation. Its only reward writer is recordDemoPrize, a separate in-memory demonstration ledger.
 * Account award consumption deliberately stays unimplemented until server economics are commissioned. */
export function openWheel(root:HTMLElement,board:HTMLElement,options:Options){
  const {ticket,reduced,sound,onDone}=options;
  let closed=false,frame=0,clock=0,previous=0,phase:'reaction'|'impact'|'ready'|'spinning'|'result'='reaction';
  let angle=0,lastPeg=0,spinTime=0,result=false,recover=0;
  let reactions:Awaited<ReturnType<typeof prepareReactions>>|undefined;
  const animations:Animation[]=[],original=new Map<HTMLElement,string>();
  const focus=document.activeElement as HTMLElement|null;
  const node=document.createElement('div');node.className='bw-stage'+(reduced?' bw-reduced':'');
  node.setAttribute('role','region');node.setAttribute('aria-label','Breakthrough Bonus Wheel demonstration');
  const hole=document.createElement('div');hole.className='bw-hole';
  const veil=document.createElement('div');veil.className='bw-veil';
  const shards=document.createElement('div');shards.className='bw-fragments';
  const cracks=document.createElementNS('http://www.w3.org/2000/svg','svg');cracks.classList.add('bw-cracks');cracks.setAttribute('viewBox','0 0 600 300');cracks.setAttribute('preserveAspectRatio','none');
  cracks.innerHTML='<path d="M300 145 L270 122 L255 130 L220 89 L185 96 L151 50 M220 89 L235 42 L217 9 M270 122 L201 148 L176 139 L125 164 L89 151 L12 174 M300 145 L330 110 L346 114 L371 64 L420 50 L433 15 M371 64 L364 18 M300 145 L365 152 L383 137 L432 160 L470 139 L517 151 L596 110 M432 160 L446 192 L482 211 L469 263 M300 145 L280 180 L296 211 L254 245 L246 294 M280 180 L220 204 L188 189 L135 230 L143 274" fill="none" stroke="#0a040d" stroke-width="4"/><path d="M300 145 L270 122 L255 130 L220 89 L185 96 L151 50 M220 89 L235 42 L217 9 M270 122 L201 148 L176 139 L125 164 L89 151 L12 174 M300 145 L330 110 L346 114 L371 64 L420 50 L433 15 M300 145 L365 152 L383 137 L432 160 L470 139 L517 151 L596 110 M432 160 L446 192 L482 211 L469 263 M300 145 L280 180 L296 211 L254 245 L246 294 M280 180 L220 204 L188 189 L135 230 L143 274" fill="none" stroke="#e8cb9c" stroke-width=".65"/>';
  const console=document.createElement('div');console.className='bw-console';console.dataset.phase='reaction';
  console.innerHTML='<h3 class="bw-title"><span class="bw-kicker">SPC LEGENDS · DEMONSTRATION</span>BREAKTHROUGH BONUS</h3><div class="bw-rim"><div class="bw-disc">'+wheelArt()+'</div><span class="bw-prize" aria-hidden="true" hidden></span><span class="bw-pointer"><svg viewBox="0 0 40 70"><path d="M5 5 Q20 -1 35 5 L32 28 L20 65 L8 28 Z" fill="#d5b274" stroke="#332230" stroke-width="2"/><path d="M10 8 L30 8 L27 27 L20 48 L13 27 Z" fill="#f0e9ee"/><circle cx="20" cy="15" r="5" fill="#56355a"/></svg></span><button class="bw-hub" type="button" aria-label="Spin demonstration wheel"></button></div><div class="bw-caption"><span class="bw-message" role="status" aria-live="polite">Pressure building beneath the records...</span><div class="bw-actions"><button type="button" class="bw-spin" disabled>SPIN</button><button type="button" class="bw-skip">Skip wheel</button></div><small class="bw-note">Demo prizes only. Account XP and spins stay unchanged.</small></div>';
  const pulse=document.createElement('i');pulse.className='bw-pulse';
  node.append(hole,veil,console,cracks,pulse,shards);board.append(node);board.classList.add('bw-wheel-open');root.classList.add('bw-active');
  // The wheel owns input. Every part of the cabinet beside the board's own branch is made inert (the regular spin
  // button, HUD and links cannot be focused, clicked or reached by a hotkey) and that branch is raised, so the wheel
  // and its shadow paint above the game controls wherever the page is scrolled. The preview panel keeps its Stop.
  const lifted:HTMLElement[]=[],locked:HTMLElement[]=[];
  for(let el:HTMLElement|null=board;el&&el!==root;el=el.parentElement){
    el.classList.add('bw-lift');lifted.push(el);
    for(const other of Array.from(el.parentElement?.children??[])){
      if(other===el||!(other instanceof HTMLElement)||other.inert||other.classList.contains('lg-try-moves'))continue;
      other.inert=true;locked.push(other);
    }
  }
  const disc=console.querySelector<HTMLElement>('.bw-disc')!,rim=console.querySelector<HTMLElement>('.bw-rim')!,message=console.querySelector<HTMLElement>('.bw-message')!;
  const prize=console.querySelector<HTMLElement>('.bw-prize')!;
  const spin=console.querySelector<HTMLButtonElement>('.bw-spin')!,hub=console.querySelector<HTMLButtonElement>('.bw-hub')!,skip=console.querySelector<HTMLButtonElement>('.bw-skip')!,pointer=console.querySelector<HTMLElement>('.bw-pointer')!;
  hub.disabled=true;
  // The chosen wedge is fixed once, before movement, and never rerolled by skip or rapid taps.
  const seed=options.index??crypto.getRandomValues(new Uint32Array(1))[0],index=pickWedge(seed),end=landingAngle(index);
  function measure(){
    if(closed)return;
    const b=board.getBoundingClientRect();
    let top=12,bottom=innerHeight-12;
    for(const y of [1,innerHeight-2])for(let el=document.elementFromPoint(innerWidth/2,y);el&&el!==document.body;el=el.parentElement){
      if(root.contains(el))break;
      if(['fixed','sticky'].includes(getComputedStyle(el).position)){const r=el.getBoundingClientRect();if(y===1)top=Math.max(top,r.bottom+10);else bottom=Math.min(bottom,r.top-10);break;}
    }
    const size=Math.max(150,Math.min(b.width*.97,400,(bottom-top-185)));
    console.style.setProperty('--bw-size',size+'px');
    const height=console.getBoundingClientRect().height||size+185;
    const centre=Math.max(top+height/2,Math.min(bottom-height/2,b.top+b.height/2));
    console.style.top=(centre-b.top)+'px';
  }
  // The four qualifying records lock in turn, then one pulse runs through them to the point where the board gives.
  const records=ticket.hit.cells.map(key=>board.querySelector<HTMLElement>(`.reels [data-cell="${key}"]`)).filter((t):t is HTMLElement=>!!t);
  const LOCK=70,PULSE_AT=records.length*LOCK+110,PULSE_MS=430,CRACK_AT=PULSE_AT+PULSE_MS-40,BREAK_AT=CRACK_AT+900;
  const lockTimers:number[]=[];
  function lockRecords(){
    records.forEach((tile,i)=>{
      lockTimers.push(window.setTimeout(()=>{if(closed)return;tile.classList.add('latched');sound.strike(i);},i*LOCK));
      animations.push(tile.animate([{transform:'scale(1)'},{transform:'scale(.93)',offset:.24},{transform:'scale(1.05)',offset:.6},{transform:'scale(1)'}],{duration:320,delay:i*LOCK,easing:'cubic-bezier(.3,.6,.3,1)'}));
    });
    const b=board.getBoundingClientRect(),points=records.map(tile=>{const r=tile.getBoundingClientRect();return [r.left-b.left+r.width/2,r.top-b.top+r.height/2];});
    points.push([b.width/2,b.height*145/300]);
    const lengths=points.map((q,k)=>k?Math.hypot(q[0]-points[k-1][0],q[1]-points[k-1][1]):0),total=lengths.reduce((a,c)=>a+c,0)||1;let walked=0;
    const frames=points.map((q,k)=>{walked+=lengths[k];return {transform:`translate(${q[0]}px,${q[1]}px) scale(${k===points.length-1?1.7:1})`,opacity:1,offset:walked/total};});
    animations.push(pulse.animate([...frames.slice(0,-1),{...frames.at(-1)!,opacity:0}],{duration:PULSE_MS,delay:PULSE_AT,fill:'both',easing:'cubic-bezier(.4,0,.6,1)'}));
  }
  function close(notify=true){
    if(closed)return;closed=true;cancelAnimationFrame(frame);
    animations.forEach(a=>a.cancel());reactions?.destroy();lockTimers.forEach(clearTimeout);records.forEach(tile=>tile.classList.remove('latched'));
    for(const [tile,visibility] of original)tile.style.visibility=visibility;
    board.classList.remove('bw-wheel-open');root.classList.remove('bw-active');node.remove();
    lifted.forEach(el=>el.classList.remove('bw-lift'));locked.forEach(el=>{el.inert=false;});
    window.removeEventListener('resize',measure);window.removeEventListener('scroll',measure);document.removeEventListener('keydown',key,true);document.removeEventListener('visibilitychange',visibility);
    if(focus?.isConnected)focus.focus({preventScroll:true});if(notify)onDone();
  }
  function resultNow(){
    if(result||closed)return;result=true;phase='result';angle=end;
    disc.style.transform=`rotate(${angle}deg)`;console.dataset.phase='result';
    const selected=wedgeAtPointer(angle),p=DEMO_WEDGES[selected],totals=recordDemoPrize(ticket.spinId,selected);
    disc.querySelector(`[data-wedge="${selected}"]`)?.classList.add('is-result');
    message.textContent=`DEMO +${prizeLabel(p)} · Visit demo total: ${totals.xp} XP, ${totals.spins} spins. Nothing credited to your account.`;
    spin.textContent='Back to reels';spin.disabled=false;hub.disabled=true;skip.hidden=true;
    // A compact landed-prize punch over the hub: the demo amount rolls up to exactly the wedge under the pointer.
    prize.hidden=false;prize.textContent='+'+(reduced?p.amount:0)+' '+(p.kind==='xp'?'XP':p.amount===1?'SPIN':'SPINS');
    if(!reduced){
      animations.push(prize.animate([{transform:'translate(-50%,-50%) scale(1.5)',opacity:0},{transform:'translate(-50%,-50%) scale(.95)',opacity:1,offset:.55},{transform:'translate(-50%,-50%) scale(1)',opacity:1}],{duration:380,easing:'cubic-bezier(.3,.7,.3,1)'}));
      const from=performance.now(),unit=p.kind==='xp'?'XP':p.amount===1?'SPIN':'SPINS';
      const roll=(now:number)=>{if(closed)return;const t=Math.min(1,(now-from)/520);prize.textContent='+'+tally(p.amount,t)+' '+unit;if(t<1)requestAnimationFrame(roll);};
      requestAnimationFrame(roll);
    }
    sound.thump();sound.tone(784,.3,{gain:.018});sound.tone(1175,.42,{gain:.012,delay:.1});
    spin.focus({preventScroll:true});measure();
  }
  function start(){
    if(closed)return;if(phase==='result'){close();return;}if(phase!=='ready')return;
    phase='spinning';console.dataset.phase='spinning';spin.disabled=true;hub.disabled=true;spin.textContent='SPINNING';message.textContent='Demo wheel spinning. No account rewards.';skip.textContent='Skip spin';spinTime=0;lastPeg=0;
    if(reduced)resultNow();
  }
  const polygons=['polygon(0 0,100% 0,53% 48%,0 66%)','polygon(100% 0,100% 100%,59% 73%,53% 48%)','polygon(0 66%,53% 48%,59% 73%,100% 100%,0 100%)'];
  function breakTiles(){
    const box=board.getBoundingClientRect();
    board.querySelectorAll<HTMLElement>('.reels [data-cell]').forEach((tile,n)=>{
      const img=tile.querySelector<HTMLImageElement>(':scope>img');if(!img?.complete||!img.naturalWidth)return;
      const r=tile.getBoundingClientRect(),dx=r.left+r.width/2-box.left-box.width/2,dy=r.top+r.height/2-box.top-box.height/2;
      for(let j=0;j<3;j++){
        const piece=document.createElement('i');piece.className='bw-shard';piece.style.cssText=`left:${r.left-box.left+8}px;top:${r.top-box.top+170}px;width:${r.width}px;height:${r.height}px;background-image:url("${img.currentSrc||img.src}");clip-path:${polygons[j]};`;
        shards.append(piece);
        const sx=dx*(.8+j*.25)+(j-1)*r.width*.5,sy=dy*.65-r.height*(.5+j*.25),rx=(n%2?1:-1)*(65+j*38);
        animations.push(piece.animate([{transform:'translate3d(0,0,0) rotateX(0) rotateY(0)',opacity:1},{transform:`translate3d(${sx*.55}px,${sy}px,${45+j*22}px) rotateX(${rx*.4}deg) rotateY(${n*13}deg)`,opacity:.95,offset:.3},{transform:`translate3d(${sx}px,${sy+210}px,${80+j*35}px) rotateX(${rx}deg) rotateY(${n*27+j*35}deg) rotateZ(${j*27-27}deg)`,opacity:0}],{duration:900+n%3*70,easing:'cubic-bezier(.15,.55,.42,1)',fill:'forwards'}));
      }
      original.set(tile,tile.style.visibility);tile.style.visibility='hidden';
    });
    hole.style.opacity='1';cracks.style.opacity='0';message.textContent='The wheel breaks through.';sound.explode();sound.feel([25,15,35]);
    console.style.opacity='1';veil.style.opacity='1';
    animations.push(rim.animate([{transform:'translateZ(-330px) rotateX(63deg) rotateY(-27deg) scale(.5)'},{transform:'translateZ(24px) rotateX(-7deg) rotateY(5deg) scale(1.025)',offset:.7},{transform:'translateZ(0) rotateX(0) rotateY(0) scale(1)'}],{duration:850,easing:'cubic-bezier(.16,.7,.23,1)',fill:'both'}));
  }
  function ready(){phase='ready';console.dataset.phase='ready';message.textContent='Tap the hub, press SPIN, or swipe the rim.';spin.disabled=false;hub.disabled=false;spin.textContent='SPIN';skip.textContent='Skip wheel';spin.focus({preventScroll:true});measure();}
  function tick(now:number){
    if(closed)return;const dt=previous?Math.min(50,now-previous):0;previous=now;
    if(!document.hidden){
      clock+=dt;
      if(!reduced){
        if(phase==='reaction'){
          // Lock, pulse, then the faces: raised early and held at full for about a second before the board gives.
          reactions?.draw(Math.max(0,Math.min(1,(clock-PULSE_AT+150)/420)));
          cracks.style.opacity=String(Math.max(0,Math.min(1,(clock-CRACK_AT)/420)));
          if(clock>BREAK_AT){phase='impact';console.dataset.phase='impact';breakTiles();recover=clock;}
        }else if(phase==='impact'){
          reactions?.draw(Math.max(0,1-(clock-recover-300)/650));
          // The rim is already turning as it comes through, and ratchets down into its ready pose.
          const e=Math.min(1,(clock-recover)/1100),turn=-300*Math.pow(1-e,3);
          disc.style.transform=`rotate(${turn}deg)`;
          const notch=Math.floor(turn/22.5);
          if(notch!==lastPeg){lastPeg=notch;sound.ratchet(1-e,.006);pointer.style.transform=`rotate(${notch%2?-7:2}deg)`;}
          if(e===1){pointer.style.transform='';disc.style.transform='rotate(0deg)';reactions?.destroy();reactions=undefined;shards.replaceChildren();ready();}
        }
      }
      if(phase==='spinning'){
        spinTime+=dt;const t=Math.min(1,spinTime/6200);
        // Continuous acceleration for 13%, then a long mechanical coast. Integral of velocity, normalized to 1.
        const a=.13,travel=t<a?t*t/(2*a):a/2+(1-a)*(1-Math.pow((1-t)/(1-a),4))/4,total=a/2+(1-a)/4;
        angle=end*Math.min(1,travel/total);disc.style.transform=`rotate(${angle}deg)`;
        const peg=Math.floor(angle/11.25);
        if(peg!==lastPeg){const crossed=Math.min(12,peg-lastPeg);const pace=Math.min(1,crossed/6);sound.ratchet(pace,t>.82?.012:.007);lastPeg=peg;pointer.style.transform=`rotate(${peg%2?-9:3}deg)`;}
        if(t===1){pointer.style.transform='';resultNow();}
      }
    }
    frame=requestAnimationFrame(tick);
  }
  function key(e:KeyboardEvent){
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(phase==='spinning')resultNow();else close();}
    // Prevent document-level spin shortcuts behind this scene, without swallowing keyboard clicks on its buttons.
    if((e.key===' '||e.key==='Enter')&&!node.contains(e.target as Node)&&!(e.target as Element|null)?.closest?.('.lg-try-moves')){e.preventDefault();e.stopImmediatePropagation();}
  }
  function visibility(){previous=0;for(const a of animations){if(a.playState==='finished')continue;if(document.hidden)a.pause();else a.play();}}
  let touch:{x:number;y:number}|null=null;
  rim.addEventListener('pointerdown',e=>{touch={x:e.clientX,y:e.clientY};});
  rim.addEventListener('pointercancel',()=>{touch=null;});
  rim.addEventListener('pointerup',e=>{if(touch&&Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>35)start();touch=null;});
  spin.addEventListener('click',start);hub.addEventListener('click',start);
  skip.addEventListener('click',()=>{if(phase==='spinning')resultNow();else close();});
  document.addEventListener('keydown',key,true);
  // Keep the returned cancellation silent, as with the other stage controllers.
  window.addEventListener('resize',measure);window.addEventListener('scroll',measure,{passive:true});document.addEventListener('visibilitychange',visibility);
  measure();
  if(reduced){console.style.opacity='1';veil.style.opacity='1';hole.style.opacity='.94';ready();frame=requestAnimationFrame(tick);}
  else void prepareReactions(root,board).then(value=>{if(closed){value.destroy();return;}reactions=value;lockRecords();sound.tone(55,1.4,{wave:'sine',gain:.035,delay:PULSE_AT/1000});frame=requestAnimationFrame(tick);}).catch(()=>{if(!closed){console.style.opacity='1';veil.style.opacity='1';ready();frame=requestAnimationFrame(tick);}});
  return ()=>close(false);
}

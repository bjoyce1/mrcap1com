import {slabArt,skylineArt} from './trunk-art';
import {playTrunkBeat,trunkBeatQuarter} from './trunk-beat';
import {playSignature} from './signature-player';
import {layersFor} from './layers';
import './pop-trunk.css';

type Options = {
  preview:boolean; reduced:boolean; bonusXP:number;
  context:()=>AudioContext|null; onDone:()=>void;
};
const cuts=['South Park','Third Ward','Fifth Ward'];
export function shuffleTapes(rng=Math.random){
 const tapes=[0,1,2,0,1,2];
 for(let i=5;i>0;i--){const j=Math.floor(rng()*(i+1));[tapes[i],tapes[j]]=[tapes[j],tapes[i]];}
 return tapes;
}
export function mountTrunk(root:HTMLElement,opts:Options){
 const shell=document.createElement('dialog');
 const reduced=opts.reduced||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 shell.className='pt-show'+(reduced?' pt-still':'');
 shell.setAttribute('aria-label','713 Bonus • Pop the Trunk');
 const bag=shuffleTapes();
 shell.innerHTML='<div class="pt-sky">'+skylineArt+'</div><div class="pt-street"></div>'+
 '<div class="pt-content"><div class="pt-header"><div class="pt-score"><small>'+(opts.preview?'PREVIEW • ':'')+'713 BONUS</small><b>+'+opts.bonusXP.toLocaleString()+' XP</b></div><button class="pt-skip" type="button">Skip ››</button></div>'+
 '<div class="pt-scene"><div class="pt-car">'+slabArt+'</div></div>'+
 '<div class="pt-host"><div class="pt-portrait"></div><div aria-live="polite"><span>MR. CAP &nbsp; / &nbsp; 713 MIXHOUSE</span><strong>Find a matching pair</strong></div></div>'+
 '<div class="pt-rack">'+bag.map((_,i)=>'<button type="button" class="pt-tape" aria-label="Flip tape '+(i+1)+'"><span class="pt-paper">SIDE A &nbsp; • &nbsp; 0'+(i+1)+'</span><span class="pt-hole"><i></i><b></b><i></i></span><small>SPC &nbsp; C–60</small></button>').join('')+'</div>'+
 '<div class="pt-result" hidden><button class="pt-play" type="button">Replay beat</button><button class="pt-back" type="button">Back to reels</button></div></div>';
 const find=(s:string)=>shell.querySelector<HTMLElement>('.pt-'+s)!;
 const tapes=Array.from(shell.querySelectorAll<HTMLButtonElement>('.pt-tape'));
 const skip=find('skip'),host=find('portrait'),say=find('host').querySelector('strong')!;
 const avatar=layersFor('mr-cap');
 if(avatar){const img=new Image();img.src=avatar.rest;img.alt='Mr. CAP';host.append(img);}
 const focused=document.activeElement;
 root.appendChild(shell);
 shell.showModal();
 skip.focus({preventScroll:true});
 const timers=new Set<number>();
 const later=(ms:number,fn:()=>void)=>{const id=window.setTimeout(()=>{timers.delete(id);if(!done)fn()},ms);timers.add(id)};
 let done=false,lock=true,first=-1,matched=-1,beatTimer=0,stopPose:()=>void=()=>{},stopBeat:()=>void=()=>{};
 const sources=new Set<OscillatorNode>();
 function note(hz:number,sec:number,vol:number,delay=0,end=hz,shape:OscillatorType='sine'){
  const ctx=opts.context();if(!ctx||ctx.state==='closed'||done)return;
  if(ctx.state==='suspended')void ctx.resume().catch(()=>{});
  const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();
  o.frequency.setValueAtTime(hz,t);o.type=shape;o.frequency.exponentialRampToValueAtTime(end,t+sec*.65);
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+sec);
  o.connect(g);g.connect(ctx.destination);sources.add(o);o.onended=()=>{sources.delete(o);o.disconnect();g.disconnect()};o.start(t);o.stop(t+sec+.01);
 }
 function pose(){stopPose();if(!reduced&&avatar)stopPose=playSignature(host,'mr-cap',{duration:880,tile:true})}
 function stopMusic(){sources.forEach(s=>{s.onended=null;s.stop();s.disconnect()});sources.clear();stopBeat();stopBeat=()=>{};clearTimeout(beatTimer)}
 function beat(){
  if(matched<0||done)return;stopMusic();
  const quarter=trunkBeatQuarter(matched),ctx=opts.context();
  if(ctx&&ctx.state!=='closed'){
   if(ctx.state==='suspended')void ctx.resume().catch(()=>{});
   try{stopBeat=playTrunkBeat(ctx,matched).stop}catch{stopBeat=()=>{}}
  }
  // Restart the speaker and car bounce from the first beat, so a replay stays in step with the music.
  shell.style.setProperty('--pt-q',quarter+'s');
  shell.classList.remove('pt-mixing');void shell.offsetWidth;shell.classList.add('pt-mixing');
  beatTimer=window.setTimeout(()=>{if(done)return;stopBeat();stopBeat=()=>{};shell.classList.remove('pt-mixing')},quarter*8000+700);
  pose();
 }
 function clear(){
  if(done)return;done=true;
  stopPose();stopMusic();timers.forEach(id=>clearTimeout(id));timers.clear();
  shell.close();shell.remove();
  if(focused instanceof HTMLElement&&focused.isConnected)focused.focus({preventScroll:true});
 }
 function finish(){if(done)return;clear();opts.onDone()}
 shell.oncancel=e=>{e.preventDefault();finish()};
 shell.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();finish()}};
 skip.onclick=finish;find('back').onclick=finish;find('play').onclick=beat;
 function face(i:number,show:boolean){
  const t=tapes[i],track=bag[i];
  t.classList.toggle('pt-up',show);
  t.style.setProperty('--paper',show?['#ffc763','#7ae1d9','#ffa1bd'][track]:'#f2e5c8');
  t.querySelector('.pt-paper')!.textContent=show?cuts[track]:'SIDE A  •  0'+(i+1);
  t.setAttribute('aria-label',show?'Tape '+(i+1)+' • '+cuts[track]:'Flip tape '+(i+1));
 }
 tapes.forEach((t,i)=>t.onclick=()=>{
  if(lock||i===first||done)return;
  face(i,true);note(810,.081,.026,0,205,'square');note([220,261.625,196][bag[i]],.34,.066,.046);
  if(first<0){first=i;say.textContent='Match '+cuts[bag[i]];return}
  lock=true;
  if(bag[first]!==bag[i]){
   say.textContent='Try another pair';
   later(920,()=>{face(i,false);face(first,false);first=-1;lock=false;say.textContent='Find a matching pair'});return;
  }
  matched=bag[i];say.textContent=cuts[matched]+' • Matched!';
  for(const el of tapes)if(!el.classList.contains('pt-up'))el.classList.add('pt-out');
  beat();
  later(1050,()=>{
    find('rack').hidden=true;find('result').hidden=false;
    skip.textContent='Done';find('back').focus({preventScroll:true});
    if(!opts.preview)later(3100,finish);
  });
 });
 note(75,1.05,.095,0,35,'triangle');
 const ready=reduced?0:1740;
 later(reduced?0:890,()=>{note(165,.16,.082,0,40);note(850,.083,.022,.09,260,'square')});
 later(ready,()=>{lock=false;shell.classList.add('pt-ready');pose();note(160,.55,.145,0,42);note(110,.56,.06,.18,55)});
 return clear;
}

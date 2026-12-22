import dusk from '@/assets/southside-dusk.png.asset.json';
import still from './fleetwood-open.png';
import {playTrunkBeat,trunkBeatQuarter,trunkBeatHits} from './trunk-beat';
import {trunkSound,introHits,type BassHit} from './trunk-sound';
import {loadTrunkSong,playTrunkSong,SONG_TITLE} from './trunk-song';
import {playSignature} from './signature-player';
import {layersFor} from './layers';
import {createTape,knock} from './tape-physics';
import './pop-trunk.css';

type Options = {
  preview:boolean; reduced:boolean; bonusXP:number;
  context:()=>AudioContext|null; onDone:()=>void;
};
type Cue='roll'|'lock'|'latch'|'drop'|'answer'|'ready';
type Times=Record<Cue,number>;
type Slab={kick:(power?:number,delay?:number)=>void;dispose:()=>void};
const cuts=['South Park','Third Ward','Fifth Ward'];
const papers=['#f0c56a','#d5dbe0','#d98a93']; // gold, chrome, oxblood rose
const roots=[55,65.406,48.999];
export function shuffleTapes(rng=Math.random){
 const tapes=[0,1,2,0,1,2];
 for(let i=5;i>0;i--){const j=Math.floor(rng()*(i+1));[tapes[i],tapes[j]]=[tapes[j],tapes[i]];}
 return tapes;
}
const tapeSide=(kind:string,text:string)=>'<span class="pt-side '+kind+'"><span class="pt-paper">'+text+'</span><span class="pt-hole"><i></i><b></b><i></i></span><small>SPC &nbsp; C-60</small></span>';
// The car stage is a separate chunk. It and the three Fleetwood plates are fetched and decoded while the 713
// reels spin, and again here if that did not happen.
let stageModule:Promise<typeof import('./slab-stage')>|undefined;
// The one cue timeline (showTimes) arrives with the stage chunk, so the 3D car, the sounds and the still fallback
// all run on the same seconds.
let times:Times|undefined,drive:{brake:number;rest:number;end:number}|undefined;
const loadStage=()=>stageModule??=import('./slab-stage').then(m=>{times=m.showTimes;drive=m.driveTimes;return m}).catch(e=>{stageModule=undefined;throw e});
let carReady:Promise<{stage:typeof import('./slab-stage');images:HTMLImageElement[]}>|undefined;
const loadCar=()=>carReady??=loadStage().then(stage=>stage.preloadFleetwood().then(images=>({stage,images}))).catch(e=>{carReady=undefined;throw e});
export function preloadTrunk(){
 void loadCar().catch(()=>{});
 void loadTrunkSong().catch(()=>{}); // the real recording, ready for the trunk drop
 if(typeof Image!=='undefined'){const img=new Image();img.decoding='async';img.src=dusk.url}
}
export function mountTrunk(root:HTMLElement,opts:Options){
 const shell=document.createElement('dialog');
 const reduced=opts.reduced||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 shell.className='pt-show'+(reduced?' pt-still':'');
 shell.setAttribute('aria-label','713 Bonus • Pop the Trunk');
 shell.style.setProperty('--pt-dusk','url("'+dusk.url+'")');
 const bag=shuffleTapes();
 shell.innerHTML='<div class="pt-content"><div class="pt-header"><div class="pt-score"><small>'+(opts.preview?'PREVIEW • ':'')+'713 BONUS</small><b>+'+opts.bonusXP.toLocaleString()+' XP</b></div><button class="pt-skip" type="button">Skip ››</button></div>'+
 '<div class="pt-stage"><div class="pt-scene"><div class="pt-dusk"></div><div class="pt-curb"><i></i></div></div><div class="pt-fit"><div class="pt-car" hidden><img src="'+still+'" alt="" draggable="false"><i></i><i></i></div><button class="pt-subs" type="button" aria-label="Hit the bass" disabled></button></div><p class="pt-now" hidden><i></i><i></i><i></i><small>NOW PLAYING</small><span>'+SONG_TITLE+'</span></p></div>'+
 '<div class="pt-host"><div class="pt-portrait"></div><div aria-live="polite"><span>MR. CAP &nbsp; / &nbsp; TAP THE SUBS FOR BASS</span><strong>Find a matching pair</strong></div></div>'+
 '<div class="pt-tray"><div class="pt-rack">'+bag.map((track,i)=>'<button type="button" class="pt-tape" aria-label="Flip tape '+(i+1)+'"><span class="pt-shade"></span><span class="pt-body">'+tapeSide('pt-back-side','SIDE A &nbsp; • &nbsp; 0'+(i+1))+'<em></em><em></em><em></em><em></em>'+tapeSide('pt-front-side',cuts[track])+'</span></button>').join('')+'</div>'+
 '<div class="pt-result" hidden><button class="pt-play" type="button">Replay beat</button><button class="pt-back" type="button">Back to reels</button></div></div></div>';
 const find=(s:string)=>shell.querySelector<HTMLElement>('.pt-'+s)!;
 const tapes=Array.from(shell.querySelectorAll<HTMLButtonElement>('.pt-tape'));
 const skip=find('skip'),host=find('portrait'),say=find('host').querySelector('strong')!;
 const stage=find('stage'),subs=find('subs') as HTMLButtonElement,now=find('now');
 const avatar=layersFor('mr-cap');
 if(avatar){const img=new Image();img.src=avatar.rest;img.alt='Mr. CAP';host.append(img);}
 const focused=document.activeElement;
 root.appendChild(shell);
 shell.showModal();
 skip.focus({preventScroll:true});
 const timers=new Set<number>(),kicks=new Set<number>();
 const later=(ms:number,fn:()=>void)=>{const id=window.setTimeout(()=>{timers.delete(id);if(!done)fn()},ms);timers.add(id)};
 let done=false,lock=true,isReady=false,flat=false,first=-1,matched=-1,beatTimer=0,planTimer=0,lastTap=0;
 let slab:Slab|null=null,sound:ReturnType<typeof trunkSound>|null=null;
 let stopPose:()=>void=()=>{},stopBeat:()=>void=()=>{},stopSong:()=>void=()=>{};
 // The recording: 'wait' until it starts, 'on' while it plays, 'off' once the excerpt has ended, 'none' when it
 // could not be loaded, which brings back the synthesized bar and loops.
 let song:'wait'|'on'|'off'|'none'='wait',wanted=false,songRun=0,songTimer=0;
 // Every tape is its own small body. One loop moves them all and stops when nothing is moving.
 const bodies=tapes.map(()=>createTape()),skins=tapes.map(t=>t.querySelector<HTMLElement>('.pt-body')!),shades=tapes.map(t=>t.querySelector<HTMLElement>('.pt-shade')!);
 let tapeFrame=0,tapeTime=0,pair:[number,number,number]|null=null;
 bag.forEach((track,i)=>tapes[i].style.setProperty('--paper',papers[track]));
 function drawTape(i:number){
  const b=bodies[i],h=b.clearance();
  skins[i].style.opacity=b.mode==='box'?'0':'1';
  skins[i].style.transform='perspective(760px) translate3d('+b.x.x.toFixed(2)+'px,'+b.y.x.toFixed(2)+'px,'+h.toFixed(2)+'px) rotateX('+(b.flip.x+b.nod.x).toFixed(2)+'deg) rotateY('+b.lean.x.toFixed(2)+'deg) rotateZ('+b.turn.x.toFixed(2)+'deg) scale('+b.size.x.toFixed(4)+')';
  skins[i].style.setProperty('--reel',b.reel.angle.toFixed(1)+'deg');
  // The shadow stays on the tray: wider and fainter the higher the tape is.
  const up=Math.max(0,h-Math.min(0,b.y.x));
  shades[i].style.opacity=b.mode==='box'||b.mode==='gone'?'0':String(Math.max(0,.62-up*.0052));
  shades[i].style.transform='translate3d('+b.x.x.toFixed(2)+'px,'+(up*.22).toFixed(2)+'px,0) scale('+(1+up*.0016).toFixed(4)+')';
 }
 function moveTapes(now:number){
  tapeFrame=0;if(done)return;
  const dt=tapeTime?(now-tapeTime)/1000:1/60;tapeTime=now;let busy=false;
  bodies.forEach((b,i)=>{
   if(b.mode==='box')return;const fresh=!b.landed;b.advance(dt);
   if(fresh&&b.landed)kit()?.tick();
   if(b.mode==='gone'&&b.y.x>window.innerHeight)return;
   drawTape(i);if(!b.still())busy=true;
  });
  if(pair&&knock(bodies[pair[0]],bodies[pair[1]],pair[2])){const k=kit();k?.tick();if(song!=='on')k?.thump(.7);bump(.8,k?lag():0)}
  if(busy)tapeFrame=requestAnimationFrame(moveTapes);else tapeTime=0;
 }
 const wake=()=>{if(!reduced&&!tapeFrame&&!done){tapeTime=0;tapeFrame=requestAnimationFrame(moveTapes)}};
 // Thrown out of the open trunk, one after another, each on its own arc into the tray.
 function dealTapes(){
  if(reduced)return;
  const from=subs.getBoundingClientRect();
  tapes.forEach((t,i)=>later(i*95,()=>{
   const r=t.getBoundingClientRect();bodies[i].height=r.height;
   bodies[i].toss(from.left+from.width/2-r.left-r.width/2,from.top+from.height*.35-r.top-r.height/2,.66+Math.random()*.08,360,(i%2?1:-1)*(120+Math.random()*120));
   wake();
  }));
 }
 // Sound follows the game's switch: with it off there is no context and the scene stays silent.
 function kit(){
  const ctx=opts.context();if(done||!ctx||ctx.state==='closed')return null;
  if(ctx.state==='suspended')void ctx.resume().catch(()=>{});
  if(sound?.ctx!==ctx){sound?.stop();sound=trunkSound(ctx)}
  return sound;
 }
 // How long a scheduled sound takes to reach the speakers, so a cone moves when its note is heard.
 const lag=()=>{const c=sound?.ctx as AudioContext|undefined;return c?Math.min(.2,c.outputLatency||c.baseLatency||0):0};
 function bump(power:number,delay=0){
  if(done||reduced)return;
  if(slab){slab.kick(power,delay);return}
  if(!flat)return;
  const id=window.setTimeout(()=>{kicks.delete(id);stage.classList.remove('pt-thump');void stage.offsetWidth;stage.classList.add('pt-thump')},delay*1000);
  kicks.add(id);
 }
 function cancelPlan(){clearInterval(planTimer);planTimer=0;kicks.forEach(id=>clearTimeout(id));kicks.clear()}
 // Speaker kicks follow the bass notes exactly: each is handed to the stage just ahead of its note, so a
 // cancelled bar leaves nothing behind.
 function plan(hits:BassHit[]){
  cancelPlan();if(reduced)return;
  const start=performance.now()+lag()*1000;let next=0;
  const tick=()=>{
   const now=performance.now();
   while(next<hits.length&&start+hits[next].delay*1000-now<130){bump(hits[next].power,Math.max(0,(start+hits[next].delay*1000-now)/1000));next++}
   if(next>=hits.length){clearInterval(planTimer);planTimer=0}
  };
  planTimer=window.setInterval(tick,45);tick();
 }
 function pose(){stopPose();if(!reduced&&avatar)stopPose=playSignature(host,'mr-cap',{duration:880,tile:true})}
 function stopMusic(){cancelPlan();clearTimeout(beatTimer);clearTimeout(songTimer);stopBeat();stopBeat=()=>{};stopSong();stopSong=()=>{};now.hidden=true;sound?.cut()}
 // Plays the excerpt from its start, as recorded. The speakers follow its own kicks and bass notes, so nothing
 // synthesized runs under it. A slow download or a context still waiting for a gesture simply starts it later.
 function startSong(again=false){
  if(done||(wanted&&!again))return;wanted=true;
  const run=++songRun,ended=()=>{if(run!==songRun||done)return;song='off';now.hidden=true;cancelPlan()};
  loadTrunkSong().then(track=>{
   const go=()=>{
    if(done||run!==songRun)return;
    stopMusic();
    const k=kit();let lead=0;
    if(k){try{const p=playTrunkSong(k.ctx as AudioContext,track,ended);stopSong=p.stop;lead=p.lead;now.hidden=false}catch{/* silent, the speakers still move */}}
    if(now.hidden)songTimer=window.setTimeout(ended,track.seconds*1000);
    song='on';plan(track.hits.map(h=>({delay:h.delay+lead,power:h.power})));
   };
   const ctx=opts.context();
   if(ctx&&ctx.state==='suspended')ctx.resume().then(go,()=>{});else go();
  },error=>{
   if(done||run!==songRun)return;
   console.warn('713 trunk: the song could not be loaded, using the synthesized beat',error);
   song='none';
   if(matched>=0)beat();else if(isReady){kit()?.intro();plan(introHits())}
  });
 }
 function beat(){
  if(matched<0||done)return;stopMusic();
  const k=kit();
  if(k){try{stopBeat=playTrunkBeat(k.ctx,matched,k.out).stop}catch{stopBeat=()=>{}}}
  plan(trunkBeatHits(matched));
  beatTimer=window.setTimeout(()=>{stopBeat();stopBeat=()=>{}},trunkBeatQuarter(matched)*8000+700);
  pose();
 }
 function ready(){
  if(isReady||done)return;isReady=true;
  shell.classList.add('pt-ready');subs.disabled=false;pose();
  dealTapes();later(reduced?0:1180,()=>{lock=false});
  // The recording normally started at the drop; this covers reduced motion and the still Fleetwood.
  if(song==='none'){kit()?.intro();plan(introHits())}else startSong();
 }
 function cue(name:Cue){
  if(done)return;
  if(name==='ready'){ready();return}
  if(name==='drop')startSong(); // the recording comes in with the opening hit
  const k=kit();if(!k)return;
  // With the 3D car the roll follows the drive-in: brakes on, standstill, then idle until the latch. The still
  // Fleetwood has no drive, so its roll settles at the lock cue. The stop is part of the roll: no second brake.
  if(name==='roll'){const lock=times?.lock??2.34;k.roll(slab&&drive?drive:{brake:lock*.35,rest:lock,end:lock+.5})}
  else if(name==='lock')return;else if(name==='latch')k.latch(times&&times.drop-times.latch);
  else if(name==='drop')k.thump(1.15);else if(song==='none')k.thump(.9,0,41);
 }
 // Without WebGL the open-trunk Fleetwood plate stands in, on the same cue times, with CSS speaker pulses.
 function fallback(){
  if(done||flat)return;slab=null;flat=true;
  const late=isReady||stage.classList.contains('pt-live');
  stage.classList.remove('pt-live');stage.classList.add('pt-flat');if(late)stage.classList.add('pt-late');
  find('car').hidden=false;
  if(reduced||late||!times)ready();
  else for(const [name,sec] of Object.entries(times) as [Cue,number][])later(sec*1000,()=>{if(name==='drop'||name==='answer')bump(1);cue(name)});
 }
 loadCar().then(({stage:m,images})=>{
  if(done)return;
  try{slab=m.mountSlab(stage,{reduced,images,onCue:cue,onFailure:()=>{slab=null;fallback()}});stage.classList.add('pt-live')}
  catch(error){console.warn('713 trunk: 3D car unavailable, using the still Fleetwood',error);fallback()}
 },error=>{console.warn('713 trunk: 3D car unavailable, using the still Fleetwood',error);fallback()});
 function clear(){
  if(done)return;done=true;cancelAnimationFrame(tapeFrame);
  songRun++;stopPose();stopMusic();sound?.stop();sound=null;slab?.dispose();slab=null;
  timers.forEach(id=>clearTimeout(id));timers.clear();
  shell.close();shell.remove();
  if(focused instanceof HTMLElement&&focused.isConnected)focused.focus({preventScroll:true});
 }
 function finish(){if(done)return;clear();opts.onDone()}
 shell.oncancel=e=>{e.preventDefault();finish()};
 shell.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();finish()}};
 skip.onclick=finish;find('back').onclick=finish;
 // Replay restarts the actual recording from the top of the excerpt.
 find('play').onclick=()=>{if(song==='none')beat();else{startSong(true);pose()}};
 // The subs are a button after the reveal: each press is one bass hit, heard and seen together.
 subs.onclick=()=>{
  const now=performance.now();if(!isReady||done||now-lastTap<110)return;lastTap=now;
  const k=kit();k?.thump(1.1);bump(1.15,k?lag():0);
 };
 function face(i:number,show:boolean){
  const t=tapes[i];
  t.classList.toggle('pt-up',show);if(show)t.classList.add('pt-seen');
  t.setAttribute('aria-label',show?'Tape '+(i+1)+' • '+cuts[bag[i]]:'Flip tape '+(i+1));
  bodies[i].turnOver(show);wake();
 }
 // A tape gives under a finger and leans toward a mouse, so it feels picked up rather than clicked.
 tapes.forEach((t,i)=>{
  const b=bodies[i],free=()=>!lock&&i!==first&&!done&&!reduced;
  t.onpointerdown=()=>{if(free()){b.press(true);wake()}};
  t.onpointerup=t.onpointercancel=()=>{if(b.z.to<0){b.press(false);wake()}};
  t.onpointermove=e=>{
   if(e.pointerType!=='mouse'||!free())return;
   const r=t.getBoundingClientRect();
   b.nod.to=-((e.clientY-r.top)/r.height-.5)*22;b.lean.to=((e.clientX-r.left)/r.width-.5)*26;if(b.z.to>=0)b.z.to=9;wake();
  };
  t.onpointerleave=()=>{b.nod.to=b.lean.to=0;b.z.to=0;b.size.to=1;wake()};
 });
 // The two matching tapes slide together over the tray and knock; the rest lose their hold and fall away.
 function bringTogether(a:number,b:number){
  if(reduced){for(const [i,el] of tapes.entries())if(i!==a&&i!==b)el.classList.add('pt-out');return}
  const [l,r]=tapes[a].getBoundingClientRect().left<=tapes[b].getBoundingClientRect().left?[a,b]:[b,a];
  const rack=find('rack').getBoundingClientRect(),L=tapes[l].getBoundingClientRect(),R=tapes[r].getBoundingClientRect(),wide=L.width*1.12;
  const mx=rack.left+rack.width/2,my=rack.top+rack.height/2;
  for(const [i,box,way] of [[l,L,-1],[r,R,1]] as const){
   const k=bodies[i];tapes[i].classList.add('pt-lit');
   k.x.to=mx+way*wide*.515-box.left-box.width/2;k.y.to=my-box.top-box.height/2;k.z.to=24;k.size.to=1.1;k.reel.to=340;k.x.hz=1.9;
  }
  // Slots are apart by R minus L, so the gap between the two offsets at contact is the width less that.
  pair=[l,r,wide-(R.left-L.left)];
  tapes.forEach((_,i)=>{if(i!==l&&i!==r)later(40+Math.random()*170,()=>{bodies[i].drop((Math.random()-.5)*320,(Math.random()-.5)*420);wake()})});
  wake();
 }
 tapes.forEach((t,i)=>t.onclick=()=>{
  if(lock||i===first||done)return;
  bodies[i].press(false);bodies[i].nod.to=bodies[i].lean.to=0;
  face(i,true);
  // A soft click per tape. Only without the recording does a choice also land a bass note.
  const k=kit();k?.tick();
  if(song==='none'){k?.thump(.85,.04,roots[bag[i]]);bump(.9,.04+(k?lag():0))}
  if(first<0){first=i;later(reduced?0:240,()=>{if(first===i&&!lock)say.textContent='Match '+cuts[bag[i]]});return}
  lock=true;const other=first,seen=reduced?0:380; // the label has to be readable before the scene reacts to it
  if(bag[other]!==bag[i]){
   later(seen,()=>{say.textContent='Try another pair';bodies[i].shake(1);bodies[other].shake(-1);wake()});
   later(seen+640,()=>face(other,false));
   later(seen+730,()=>{face(i,false);first=-1;lock=false;say.textContent='Find a matching pair'});return;
  }
  matched=bag[i];
  later(seen,()=>{say.textContent=cuts[matched]+' • Matched!';bringTogether(other,i)});
  later(seen+80,()=>{if(song==='none')beat();else pose()}); // the recording plays on through a match
  later(seen+(reduced?700:1750),()=>{
    find('rack').classList.add('pt-gone');find('result').hidden=false;
    skip.textContent='Done';find('back').focus({preventScroll:true});
    if(!opts.preview)later(3100,finish);
  });
 });
 return clear;
}

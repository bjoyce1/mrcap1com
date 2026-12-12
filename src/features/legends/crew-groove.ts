/** The phase is measured from the start of each supplied audio file, in seconds.
 * Sample the playing element so the 15s cue, seeking and playbackRate all work.
 * No audio graph, duplicate playback, network fetch or access to spin data. */
type Grid = readonly [number,number];
const grid:Record<string,Grid>={
  capinternational:[88,.145], tiesthatbindus:[82.5,.486], respect:[120.98,.055],
  comegetitifyouwantit:[82,.435], comegetifyouwantit:[82,.435],
  betnonme:[105,.363], betonme:[105,.363], sothankful:[78.5,.060],
  newbetterdobetter:[80,.433], eternallegacy:[90,.396], lipsnhips:[76,.656],
  ifisayso:[70,.052], somethingyourenot:[81,.618], somethingyournot:[81,.618],
  lettertome:[90,.405], nobodycomesclose:[75,.458], thecoalition:[87.5,.060],
};
export function gridFor(title:string):Grid{
  const name=title.toLowerCase().replace(/[^a-z0-9]/g,'');
  return Object.prototype.hasOwnProperty.call(grid,name)?grid[name]:/screw|slowed|chopped|afteridie/.test(name)?[68,0]:[82,0];
}
const TAU=2*Math.PI;
const profiles:Record<string,readonly [number,number,number,number]>={
  // shoulder travel, bounce, roll, fraction of a beat behind the kick
  'k-rino':[.78,1.07,.70,.025], 'mr-cap':[.93,1.05,1,.085],
  'point-blank':[1.15,.82,1.10,.055], 'cl-che':[1.20,.92,1.29,.10],
  'klondike-kat':[.89,1,.92,.01], 'k-water':[.86,1.12,1.01,.09],
  'psk-13':[.78,1.14,.82,.015], 'dope-e':[1.04,.92,1.17,.06],
  'rapper-k':[.94,1.07,.84,.085], 'ganxsta-nip':[1,1.04,1.12,.036],
  'komodo-dbx':[1.14,.82,1.23,.075], 'murder-one':[.92,1.02,.91,.015],
};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(v:number)=>{v=clamp(v);return v*v*(3-2*v)};
const pulse=(t:number,start:number,peak:number,end:number)=>smooth((t-start)/(peak-start))*(1-smooth((t-peak)/(end-peak)));
export const answerDelay=(distance:number)=>90+Math.max(0,distance-1)*88;
export function groovePose(id:string,i:number,beat:number,energy:number,lead:number,ms:number){
  const [travel,bounce,roll,lag]=profiles[id]??[1,1,1,.05];
  const hands=i%2===0?1:-1,phase=beat-lag;
  const rock=Math.sin(Math.PI*phase+.19*i)*hands;
  // Settle into the kick and spring back through the shoulders.
  const down=Math.pow(.5+.5*Math.cos(TAU*phase),2);
  const backbeat=.5-.5*Math.cos(Math.PI*phase);
  const accent=.83+.28*backbeat;
  const direction=Math.sign(lead-i),self=lead===i;
  const t=ms-answerDelay(Math.abs(lead-i));
  const response=lead>=0&&!self&&t>0&&t<1740;
  const lean=response?pulse(t,0,285,1050)+.52*pulse(t,840,1160,1670):0;
  const jump=response?pulse(t,85,370,710)+.74*pulse(t,718,1040,1510):0;
  const focus=lead>=0&&ms>=0?pulse(ms,0,190,2050):0;
  const feel=energy*(1-(self?.84:.55)*focus);
  const x=travel*feel*2.75*rock+direction*4.9*lean;
  const y=bounce*feel*(down*accent*4.3-1.55)-3.45*jump+.78*lean;
  const angle=roll*feel*(rock*3.25+hands*(down-.4)) + direction*7.4*lean;
  const yaw=feel*rock*4+direction*13*lean;
  const scale=1+.034*jump+feel*.009*(1-down);
  return {x,y,angle,yaw,scale};
}

type MediaCue=(el:HTMLMediaElement,title:string)=>void;
const routes=new WeakMap<Element,MediaCue>();
export function cueCrewMusic(root:Element,el:HTMLMediaElement,title:string){
  const host=root.closest('.legends-world')??root.querySelector('.legends-world');
  if(host)routes.get(host)?.(el,title);
}
export function mountGroove(host:HTMLElement,canMove:()=>boolean,accent:(i:number,ms:number)=>void){
  const world=host.closest('.legends-world')!;
  const seats=Array.from(host.querySelectorAll<HTMLElement>('.crew-seat'),seat=>({
    seat, stand:seat.querySelector<HTMLElement>('.crew-stand')!
  }));
  let audio:HTMLMediaElement|undefined,bpm=82,offset=0;
  let handle=0,last=-1,beat=0,power=.50,lead=-1,at=-1,turn=0,lastAccent=-1,disposed=false;
  const play:MediaCue=(el,title)=>{
    audio=el;[bpm,offset]=gridFor(title);
  };
  routes.set(world,play);
  function rest(){
    cancelAnimationFrame(handle);handle=0;last=-1;
    for(const {stand} of seats){stand.style.removeProperty('transform');stand.style.removeProperty('transform-origin');stand.style.removeProperty('will-change')}
  }
  function frame(now:number){
    if(disposed||!canMove()){rest();return}
    handle=requestAnimationFrame(frame);
    if(last>=0 && now-last<31)return;
    const dt=last<0?0:Math.min(95,now-last);last=now;
    const playing=!!(audio&&!audio.paused&&!audio.ended&&!audio.muted&&audio.volume>0&&audio.readyState>=2);
    const elapsed=at<0?-1:now-at;
    if(playing&&audio){
      const source=(audio.currentTime-offset)*bpm/60;
      // Shift by whole bars only. A cue can change the bar but never lose the beat.
      beat=source+4*Math.round((beat-source)/4);
    }else beat+=dt*78/60000;
    const busy=host.classList.contains('on-mix')||host.classList.contains('on-hit');
    const strength=playing?1:busy?.73:.52;
    power+=(strength-power)*(1-Math.exp(-dt/180));
    if(!busy&&now-lastAccent>(playing?2*60000/bpm:2770)&&beat-Math.floor(beat)<.125){
      const i=[2,4,0,3,1,5][turn++%6];
      lastAccent=now;accent(i,playing?Math.round(1.85*60000/bpm):1320);
    }
    for(let i=0;i<seats.length;i++){
      const {stand,seat}=seats[i];
      const {x,y,angle,yaw,scale}=groovePose(seat.dataset.voice??'',i,beat,power,lead,elapsed);
      stand.style.transform='translate(-50%,31%) translate('+x.toFixed(2)+'%,'+y.toFixed(2)+'%) perspective(700px) rotateY('+yaw.toFixed(2)+'deg) rotateZ('+angle.toFixed(2)+'deg) scale('+scale.toFixed(3)+')';
    }
  }
  function sync(){
    if(!canMove()){rest();return}
    if(handle||disposed)return;
    for(const {stand} of seats){stand.style.transformOrigin='50% 65%';stand.style.willChange='transform'}
    handle=requestAnimationFrame(frame);
  }
  sync();
  return {
    hit:(i:number)=>{lead=i;at=performance.now();lastAccent=at+900},
    clear:()=>{lead=-1;at=-1},
    sync,
    destroy:()=>{disposed=true;rest();audio=undefined;if(routes.get(world)===play)routes.delete(world)}
  };
}

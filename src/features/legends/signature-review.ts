import { ARTISTS } from './config';
import { layersFor } from './layers';
import { SIGNATURES, signatureRenderer } from './signatures';
import { decodePortrait, HERO_GESTURE_MS, TILE_GESTURE_MS } from './signature-player';
import { symbolUrl } from './motion';
import './signature-review.css';

type Portrait = ReturnType<typeof signatureRenderer>;
const pad = (n:number) => String(n).padStart(2,'0');
const svg=(path:string)=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
const icons = {
  prev:svg('M5 5H8V19H5ZM19 5V19L9 12Z'), next:svg('M16 5H19V19H16ZM5 5V19L15 12Z'),
  play:svg('M6 3L21 12L6 21Z'), pause:svg('M5 4H10V20H5ZM14 4H19V20H14Z'),
  loop:svg('M12 5a8 8 0 1 1-7.8 9.8l2.4-.6A5.5 5.5 0 1 0 12 7.5V11L5 6.25 12 1.5Z')
};
export function mountSignatureReview(host:HTMLElement) {
  const ids = ARTISTS.map(a=>a.id);
  const n = ids.length;
  const art = ids.map(id=>layersFor(id));
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  host.innerHTML=`<div class="sr-body">
    <header><div class="sr-logo" role="img" aria-label="SPC Legends"></div><span class="sr-kicker">SPIN THE MIX</span><a class="sr-status" href="/legends">BACK TO GAME</a></header>
    <div class="sr-tools"><h1>Signature moves</h1><div class="sr-toggle" role="group" aria-label="View">
      <button data-cmd="solo" aria-pressed="true">Spotlight</button><button data-cmd="board" aria-pressed="false">On the reels</button>
    </div></div>
    <div class="sr-layout">
      <section class="sr-left" aria-label="Playback">
        <div class="sr-stage">
          <div class="sr-light"></div><div class="sr-art"></div><div class="sr-board" hidden></div>
          <span class="sr-load" role="status">Loading artwork…</span>
        </div>
        <div class="sr-label"><div><div class="sr-counter"></div><h2></h2></div><button data-cmd="tour" aria-pressed="false">Play all</button></div>
        <p class="sr-note"></p>
        <div class="sr-timeline"><input aria-label="Animation position" type="range" min="0" max="1000" step="1" value="0"><output></output></div>
        <div class="sr-controls">
          <button data-cmd="speed" aria-label="Toggle half speed">1×</button>
          <button data-cmd="prev" aria-label="Previous">${icons.prev}</button>
          <button data-cmd="play" aria-label="Play">${icons.play}</button>
          <button data-cmd="next" aria-label="Next">${icons.next}</button>
          <button data-cmd="replay" aria-label="Replay">${icons.loop}</button>
        </div>
      </section>
      <section class="sr-right" aria-label="Choose an artist">
        <div class="sr-heading"><h2>Choose a Legend</h2><span>12 ARTISTS</span></div>
        <div class="sr-grid"></div>
        <div class="sr-detail"><span class="sr-gem">✦</span><div><strong></strong><p></p></div></div>
      </section>
    </div>
    <footer><span>713 MIXHOUSE &nbsp; / &nbsp; SOUTH PARK COALITION</span><span>Preview only · No spins used</span></footer>
  </div>`;
  const el=<T extends HTMLElement=HTMLElement>(s:string)=>host.querySelector<T>(s)!;
  const cmd=(k:string)=>el<HTMLButtonElement>('[data-cmd="'+k+'"]');
  const range=el<HTMLInputElement>('input'), stage=el('.sr-art'), board=el('.sr-board'), status=el('.sr-load');
  const available=art.map((a,i)=>{
    const b=document.createElement('button');b.type='button';b.dataset.artist=String(i);
    b.setAttribute('aria-label',ARTISTS[i].name);b.title=ARTISTS[i].name;
    if(a){const img=new Image();img.src=a.rest;img.alt=ARTISTS[i].name;b.append(img)}
    else b.textContent=ARTISTS[i].name;
    el('.sr-grid').append(b);return b;
  });
  let disposed=false, ticket=0, index=0, reels=false, running=false, tour=!media.matches, half=false;
  let active:Portrait[]=[], last=0, elapsed=0, raf=0, ready=false;
  const duration=()=>reels?TILE_GESTURE_MS+5*95:HERO_GESTURE_MS;
  function draw(){
    const ms=Math.min(duration(),elapsed);
    active.forEach((r,i)=>r.render(reels?(ms-i*95)/TILE_GESTURE_MS:ms/HERO_GESTURE_MS));
    range.value=String(Math.round(1000*ms/duration()));
    el('output').textContent=(ms/1000).toFixed(2)+'s';
  }
  function labels(){
    cmd('play').innerHTML=running?icons.pause:icons.play;
    cmd('play').setAttribute('aria-label',running?'Pause':'Play');
    cmd('tour').setAttribute('aria-pressed',String(tour));
    cmd('tour').textContent=tour?'Stop tour':'Play all';
    cmd('speed').textContent=half?'½×':'1×';
    cmd('speed').setAttribute('aria-pressed',String(half));
  }
  function stop(){cancelAnimationFrame(raf);running=false;last=0;labels()}
  function tick(t:number){
    if(!running||disposed)return;
    if(last)elapsed+=Math.min(100,t-last)*(half ? .5 : 1);
    last=t;draw();
    if(elapsed>=duration()+(tour?650:0)){
      if(tour){void load((index+(reels?6:1))%n,true);return}
      stop();return;
    }
    raf=requestAnimationFrame(tick);
  }
  function play(restart=false){
    if(!ready)return;
    if(restart||elapsed>=duration())elapsed=0;
    cancelAnimationFrame(raf);running=true;last=0;labels();raf=requestAnimationFrame(tick);
  }
  function select(i:number){
    const artist=ARTISTS[i],info=SIGNATURES[artist.id];
    host.style.setProperty('--accent',reels?'#f1c979':info.color);
    el('.sr-counter').textContent=reels?'REELS  01 – 06  /  SET '+(i<6?'A':'B'):'LEGEND  '+pad(i+1)+'  /  '+n;
    el('.sr-label h2').textContent=reels?'SPC Unity':artist.name;
    el('.sr-note').textContent=reels?'Six artists in sequence, 95 ms apart.':info.title;
    el('.sr-detail strong').textContent=reels?'Six individual reactions':info.title;
    el('.sr-detail p').textContent=reels?'Select a portrait to preview its group. Use the arrows to switch sets.':info.note;
    cmd('solo').setAttribute('aria-pressed',String(!reels));cmd('board').setAttribute('aria-pressed',String(reels));
    available.forEach((b,k)=>b.setAttribute('aria-pressed',String(reels?Math.floor(k/6)===Math.floor(i/6):i===k)));
  }
  async function load(i:number,auto:boolean){
    const token=++ticket;stop();ready=false;elapsed=0;index=(i+n)%n;
    if(reels)index=index<6?0:6;
    select(index);stage.hidden=reels;board.hidden=!reels;
    host.classList.toggle('sr-reels',reels);
    status.hidden=false;status.textContent='Loading artwork…';
    active=[];stage.replaceChildren();board.replaceChildren();draw();
    try{
      const list=Array.from({length:reels?6:1},(_,j)=>index+j);
      const textures=await Promise.all(list.map(k=>{if(!art[k])throw Error();return decodePortrait(art[k]!)}));
      if(token!==ticket||disposed)return;
      active=textures.map((a,k)=>signatureRenderer(ids[index+k],a,reels?256:512));
      if(reels){
        for(let row=0;row<3;row++)for(let col=0;col<6;col++){
          if(row===1){const slot=document.createElement('span');slot.className='sp-mini';slot.append(active[col].canvas,active[col].relief);board.append(slot);continue}
          const img=new Image();img.alt='';
          img.src=symbolUrl(['mic','mixer','headphones','tape','vinyl','speakers'][(col+(row===2?3:0))%6]);
          board.append(img)
        }
      }else stage.append(active[0].canvas,active[0].relief);
      status.hidden=true;ready=true;draw();if(auto)play();
    }catch{
      if(token!==ticket||disposed)return;
      tour=false;labels();status.textContent='Artwork unavailable. Select a different Legend or replay to retry.';
    }
  }
  const act=(key:string)=>{
    if(key==='play'){if(running)stop();else if(!ready)void load(index,true);else play();return}
    if(key==='speed'){half=!half;labels();return}
    if(key==='tour'){tour=!tour;if(tour){if(ready)play(true);else void load(index,true)}else stop();labels();return}
    if(key==='solo'||key==='board'){reels=key==='board';void load(index,!media.matches);return}
    tour=false;labels();
    if(key==='replay'){if(ready)play(true);else void load(index,true);return}
    if(key==='next'||key==='prev')void load(index+(key==='next'?1:-1)*(reels?6:1),!media.matches);
  };
  const onClick=(e:Event)=>{
    const b=(e.target as Element)?.closest('button');if(!b)return;
    if(b.dataset.artist!==undefined){tour=false;void load(+b.dataset.artist,!media.matches)}
    else if(b.dataset.cmd)act(b.dataset.cmd);
  };
  const keys=(e:KeyboardEvent)=>{
    if(e.target===range||e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();act(e.key==='ArrowRight'?'next':'prev')}
  };
  const reduce=()=>{if(media.matches){tour=false;stop();elapsed=0;draw()}};
  const seek=()=>{tour=false;stop();elapsed=Number(range.value)/1000*duration();draw()};
  host.addEventListener('click',onClick);host.addEventListener('keydown',keys);
  range.addEventListener('input',seek);media.addEventListener('change',reduce);
  void load(0,!media.matches);
  return ()=>{disposed=true;ticket++;stop();active=[];host.removeEventListener('click',onClick);host.removeEventListener('keydown',keys);
    media.removeEventListener('change',reduce);range.removeEventListener('input',seek);host.replaceChildren()};
}

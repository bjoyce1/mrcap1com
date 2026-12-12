import { ARTISTS } from './config';
import { preloadLayers, layersReady } from './layers';
import { animateReels, HitShow, renderBoard, type ReelControl } from './motion';

// Presentation only. A temporary reel set uses the real cabinet, renderer and
// hit director. It never requests, saves or consumes a spin, even when signed in.
export const canPreviewMoves = import.meta.env.DEV || (typeof location !== 'undefined' && (
  location.hostname === 'id-preview--7f352d5d-72a0-4b6c-adeb-d26f44fc0b6c.lovable.app' ||
  /^7f352d5d-72a0-4b6c-adeb-d26f44fc0b6c(?:-thr-[a-z0-9-]+)?\.lovableproject\.com$/.test(location.hostname)
));

export function mountMoveDemo(root: HTMLElement) {
  if (!canPreviewMoves) return;
  const board = root.querySelector<HTMLElement>('[data-lg="board"]')!;
  const spin = root.querySelector<HTMLElement>('[data-lg="spin"]')!;
  const bar = document.createElement('div');
  bar.className = 'lg-try-moves';
  bar.innerHTML = '<span role="status">Animation preview · No spins used</span><button type="button">Test all 12</button><a href="/legends?signatures=1">Individual moves</a>';
  root.querySelector('.cabinet-inset')!.before(bar);
  const button = bar.querySelector('button')!, status = bar.querySelector('span')!;
  const music = ['mic','mixer','headphones','tape','vinyl','speakers'];
  const group = (start:number) => ARTISTS.slice(start,start+6).map((artist,i)=>[music[i],artist.id,music[(i+3)%6]]);
  const cells = music.map((_,i)=>i+':1');
  let cancel: (()=>void) | undefined;
  const stop = () => cancel?.();
  const onKey = (e:KeyboardEvent) => { if(e.key==='Escape')stop(); };
  function begin() {
    if (cancel) { stop(); return; }
    if (root.classList.contains('lg-spinning') || board.querySelector('.hit-pop')) {
      status.textContent = 'Wait for the current spin to finish';
      return;
    }
    const sample = document.createElement('div'), reels = document.createElement('div');
    sample.className = 'reel-board lg-try-board';
    sample.setAttribute('aria-label','Animation demo · no rewards');
    reels.className = 'reels';sample.append(reels);board.append(sample);
    const show = new HitShow(sample), control:ReelControl = {};
    let timer = 0, finished = false;
    const reduced = () => root.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    cancel = () => {
      finished = true; clearTimeout(timer); control.skip?.(); show.clear(); sample.remove();
      cancel = undefined; button.textContent = 'Test all 12'; status.textContent = 'Animation preview · No spins used';
    };
    button.textContent = 'Stop demo';
    board.scrollIntoView({block:'center',behavior:reduced()?'instant':'smooth'});
    const run = async (start:number) => {
      if (finished) return;
      const target = group(start), artists = target.map(col=>col[1]);
      status.textContent = (start ? 'Legends 7–12' : 'Legends 1–6')+' · Demo only';
      preloadLayers(artists);
      await animateReels(reels,group(start?0:6),target,{control,reducedMotion:reduced()});
      if (finished) return;
      renderBoard(reels,target,cells);
      const deadline = performance.now()+3800;
      function reveal() {
        if(finished)return;
        if(!reduced() && !artists.every(layersReady) && performance.now()<deadline){
          timer=window.setTimeout(reveal,70);return;
        }
        const next = () => {
          if(finished)return;
          timer = window.setTimeout(()=>{if(start)stop();else void run(6).catch(stop);},reduced()?2600:850);
        };
        show.play([{type:'unity',xp:0,cells}],{reducedMotion:reduced(),onDone:next});
      }
      reveal();
    };
    void run(0).catch(stop);
  }
  button.addEventListener('click',begin);
  spin.addEventListener('click',stop,true);
  document.addEventListener('keydown',onKey);
  return () => {
    stop();button.removeEventListener('click',begin);spin.removeEventListener('click',stop,true);
    document.removeEventListener('keydown',onKey);bar.remove();
  };
}

import { ARTISTS, SYMBOL_MAP } from './config';
import { openWheel } from './breakthrough-wheel';
import { WheelClaims } from './wheel-rule';
import { PRACTICE } from './bonus-preview';
import { isLegendsReviewHost } from './review-host';
import { preloadLayers, layersReady } from './layers';
import { animateReels, HitShow, PaylineOverlay, renderBoard, symbolUrl, SynthSound, type ReelControl, type Tease } from './motion';
import { BigWin } from './bigwin';
import { SweepFinale } from './sweep-finale';
import { holdScroll } from './preview-hold';
import { ImpactEffects } from './impact-effects';
import { sweepTease, tiersFor } from './fx';
import { celebrationLevel } from './stage';
import { PREVIEW_WINS, plainPreviewOutcome, previewOutcome, screwPreviewOutcome, trunkPreviewOutcome, vinylPreviewOutcome, wheelPreviewOutcome, type PreviewWin } from './signature-fixtures';
import { ScrewTime, screwTriggered } from './screw';
import { openTrunk, preloadTrunk, trunkBonus, trunkOpen } from './trunk-show';
import { resetCrew, setCrewDemoLineup } from './crew-stage';
import { cueCrewMusic } from './crew-groove';
import { WinSoundtrack, winningArtist } from './soundtrack';

// Presentation only. A temporary reel set uses the real cabinet, renderer and
// hit director. It never requests, saves or consumes a spin, even when signed in.
export const canPreviewMoves = import.meta.env.DEV || (typeof location !== 'undefined' && isLegendsReviewHost(location.hostname));

export function mountMoveDemo(root: HTMLElement) {
  if (!canPreviewMoves) return;
  const board = root.querySelector<HTMLElement>('[data-lg="board"]')!;
  const spin = root.querySelector<HTMLElement>('[data-lg="spin"]')!;
  const bar = document.createElement('div');
  bar.className = 'lg-try-moves';
  const option = (value:string, label:string) => '<option value="'+value+'">'+label+'</option>';
  bar.innerHTML = '<p><strong>Preview only · No spins used</strong><span role="status"></span></p>'+
    '<div><label for="lg-try-artist">Legend</label><select id="lg-try-artist" data-try="artist">'+ARTISTS.map(a=>option(a.id,a.name)).join('')+'</select></div>'+
    '<div><label for="lg-try-kind">Win type</label><select id="lg-try-kind" data-try="kind">'+PREVIEW_WINS.map(w=>option(w.id,w.label)).join('')+'</select></div>'+
    '<button type="button" data-try="screw-spin">DJ Screw spin</button><button type="button" data-try="trunk">713 Pop the Trunk</button><button type="button" data-try="vinyl">Texas Vinyl</button><button type="button" data-try="wheel">Test Wheel</button><button type="button" data-try="reels">Test reels</button><button type="button" data-try="win">Play winning spin</button>'+
    '<button type="button" data-try="all">Test all 12</button><button type="button" data-try="screw">Test DJ Screw</button><a href="/legends?signatures=1">Individual moves</a>'+
    PRACTICE.map(p=>'<button type="button" data-rehearse="'+p.kind+'">'+p.label+'</button>').join('');
  // Bonus Play rehearsals run on the game's own reels, so game.ts plays them and puts the player's totals back.
  bar.querySelectorAll<HTMLButtonElement>('[data-rehearse]').forEach(b=>b.addEventListener('click',()=>{ if(!cancel)root.dispatchEvent(new CustomEvent('lg-rehearse',{detail:b.dataset.rehearse})); }));
  // Above the header, so the crew stage sits directly on the reel numbers.
  root.querySelector('.cab-header')!.before(bar);
  const pick = <T extends HTMLElement>(name:string) => bar.querySelector<T>('[data-try="'+name+'"]')!;
  const button = pick<HTMLButtonElement>('all'), winButton = pick<HTMLButtonElement>('win'), screwButton = pick<HTMLButtonElement>('screw'), status = bar.querySelector('span')!;
  const screwSpin = pick<HTMLButtonElement>('screw-spin'), trunkButton = pick<HTMLButtonElement>('trunk'), vinylButton = pick<HTMLButtonElement>('vinyl'), wheelButton = pick<HTMLButtonElement>('wheel'), reelsButton = pick<HTMLButtonElement>('reels');
  const wheelClaims = new WheelClaims();
  const artistSelect = pick<HTMLSelectElement>('artist'), kindSelect = pick<HTMLSelectElement>('kind');
  const idle = () => { button.textContent = 'Test all 12'; winButton.textContent = 'Play winning spin'; screwButton.textContent = 'Test DJ Screw'; screwSpin.textContent = 'DJ Screw spin'; trunkButton.textContent = '713 Pop the Trunk'; vinylButton.textContent = 'Texas Vinyl'; wheelButton.textContent = 'Test Wheel'; reelsButton.textContent = 'Test reels'; status.textContent = ''; live = undefined; chip.hidden = true; };
  // A real spin or its celebration always comes first; a preview never starts over one.
  const gameBusy = () => root.classList.contains('lg-spinning') || !!board.querySelector('.hit-pop') || !!root.querySelector('.bigwin.is-open') || !!document.querySelector('.sd-cinema') || trunkOpen() || root.classList.contains('bw-reserved') || root.classList.contains('bw-active');
  // The turntable's song follows the game's own win music switch.
  const musicOn = () => root.querySelector('[data-lg="music"]')?.getAttribute('aria-pressed') === 'true';
  const reduced = () => root.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  // How far a fixed or sticky strip (site header, phone bottom bar) reaches into the screen at this edge, as measured now.
  const covered = (y:number, edge:'top'|'bottom') => {
    for (let el = document.elementFromPoint(innerWidth/2,y); el && el !== document.body; el = el.parentElement) {
      if (root.contains(el)) return 0;
      const position = getComputedStyle(el).position;
      if (position !== 'fixed' && position !== 'sticky') continue;
      const r = el.getBoundingClientRect();
      return edge === 'top' ? Math.max(0,r.bottom) : Math.max(0,innerHeight-r.top);
    }
    return 0;
  };
  // A small floating Stop, shown only while a preview runs and its own Stop button is off screen or under a bar.
  const chip = document.createElement('button');
  chip.type = 'button'; chip.className = 'lg-try-stop'; chip.textContent = 'Stop preview'; chip.hidden = true;
  root.append(chip);
  let live: HTMLElement | undefined;
  const placeChip = () => {
    if (!cancel || !live) { chip.hidden = true; return; }
    const top = covered(1,'top'), bottom = innerHeight-covered(innerHeight-2,'bottom'), r = live.getBoundingClientRect();
    chip.style.top = (top+8)+'px';
    chip.hidden = r.top >= top && r.bottom <= bottom;
  };
  // Bring the preview into view once, when it starts, between the bars measured on this screen. When the panel, its
  // status, the crew and the reels all fit, they are centred together. When they do not (phones, short windows), the
  // whole board sits just above the bottom bar with the crew over it, and the floating Stop stands in for the panel's
  // own. Nothing scrolls again after that, so a player who scrolls by hand is left alone.
  function frame(keep:HTMLElement) {
    live = keep;
    const gap = 12, top = covered(1,'top')+gap, bottom = innerHeight-covered(innerHeight-2,'bottom')-gap;
    const from = bar.getBoundingClientRect().top, reels = board.getBoundingClientRect();
    const room = bottom-top, span = reels.bottom-from;
    const move = span <= room ? from-(top+(room-span)/2) : reels.bottom-bottom;
    if (Math.abs(move) >= 2) window.scrollBy({top:move,behavior:reduced()?'instant':'smooth'});
    // From here to the preview's end only the player moves the page.
    hold.at(scrollY+(Math.abs(move) >= 2 ? move : 0),!reduced() && Math.abs(move) >= 2);
    placeChip();
  }
  const music = ['mic','mixer','headphones','tape','vinyl','speakers'];
  const group = (start:number) => ARTISTS.slice(start,start+6).map((artist,i)=>[music[i],artist.id,music[(i+3)%6]]);
  const cells = music.map((_,i)=>i+':1');
  const hold = holdScroll();
  let cancel: (()=>void) | undefined;
  const onTrack = (el:HTMLMediaElement,title:string) => cueCrewMusic(root,el,title);
  // Preview-only win music: its own player, never the game's, following the game's music switch. Existing songs only.
  const previewMusic = new WinSoundtrack(undefined,onTrack);
  const stop = () => cancel?.();
  // A preview stopped part way (button, Escape, failure, leaving) returns the crew to rest. A finished one does not.
  // A preview that plays to its end leaves its song running, as a real win does. Stopping it, starting another
  // preview or a real spin, switching music off or leaving the page ends the song.
  const halt = () => { previewMusic.stopNow(); if (cancel) { cancel(); resetCrew(root); } };
  const onKey = (e:KeyboardEvent) => { if(e.key==='Escape')halt(); };
  function begin() {
    if (cancel) { halt(); return; }
    if (gameBusy()) {
      status.textContent = 'Wait for the current spin to finish';
      return;
    }
    previewMusic.stopNow();
    const sample = document.createElement('div'), reels = document.createElement('div');
    sample.className = 'reel-board lg-try-board';
    sample.setAttribute('aria-label','Animation demo · no rewards');
    reels.className = 'reels';sample.append(reels);board.append(sample);
    const show = new HitShow(sample), control:ReelControl = {};
    let timer = 0, finished = false;
    cancel = () => {
      finished = true; clearTimeout(timer); control.skip?.(); show.clear(); sample.remove();
      setCrewDemoLineup(root,null); // back to the ordinary rotating casts
      hold.release(); cancel = undefined; idle();
    };
    button.textContent = 'Stop demo';
    frame(button);
    const run = async (start:number) => {
      if (finished) return;
      const target = group(start), artists = target.map(col=>col[1]);
      status.textContent = (start ? 'Legends 7–12' : 'Legends 1–6')+' · Demo only';
      preloadLayers(artists);
      // The stage shows this round's six configured Legends, each over their own reel.
      setCrewDemoLineup(root,artists);
      await animateReels(reels,group(start?0:6),target,{control,hits:cells,reducedMotion:reduced()});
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
          timer = window.setTimeout(()=>{if(start)stop();else void run(6).catch(halt);},reduced()?2600:850);
        };
        show.play([{type:'unity',xp:0,cells}],{reducedMotion:reduced(),onDone:next});
      }
      reveal();
    };
    void run(0).catch(halt);
  }
  // One complete winning spin for the chosen Legend, on a temporary reel set with the game's own renderers, sound
  // and win shows. The board is a local fixture scored by evaluateBoard: no spin is requested, used or saved, and
  // the real reels, result panel, XP and balances underneath are never touched.
  function playWin(mode:'legend'|'dj'|'trunk'|'vinyl'|'wheel'|'reels'='legend') {
    const dj = mode==='dj', trunk = mode==='trunk', vinyl = mode==='vinyl', wheel = mode==='wheel', plain = mode==='reels', fixed = dj || trunk || vinyl || wheel || plain;
    if (cancel) { halt(); return; }
    if (gameBusy()) { status.textContent = 'Wait for the current spin to finish'; return; }
    const artist = dj ? 'dj-screw' : artistSelect.value, kind = kindSelect.value as PreviewWin;
    const name = plain ? 'Regular spin' : wheel ? 'Breakthrough Wheel' : vinyl ? 'Texas Vinyl' : trunk ? '713 Bonus' : dj ? 'DJ Screw' : SYMBOL_MAP[artist]?.name ?? artist, label = plain ? 'No win' : wheel ? 'Four real records · Demo prizes only' : vinyl ? 'Line win, reel 6 record stays still' : trunk ? 'Pop the Trunk' : dj ? 'Texas Vinyl + Houston Skyline' : PREVIEW_WINS.find(w=>w.id===kind)?.label ?? '';
    const { board:target, wins, xp, hitCells } = plain ? plainPreviewOutcome() : wheel ? wheelPreviewOutcome() : vinyl ? vinylPreviewOutcome() : trunk ? trunkPreviewOutcome() : dj ? screwPreviewOutcome() : previewOutcome(artist, kind);
    // Start from the symbols the player can see right now.
    const prior = Array.from({length:6},()=>[] as string[]);
    root.querySelectorAll<HTMLElement>('[data-lg="reels"] [data-cell]').forEach(tile=>{
      const [col,row] = (tile.dataset.cell ?? '').split(':').map(Number);
      if (prior[col] && tile.dataset.symbol) prior[col][row] = tile.dataset.symbol;
    });
    const from = prior.every(col=>col.length===3 && col.every(Boolean)) ? prior : group(6);
    const sample = document.createElement('div'), reels = document.createElement('div');
    sample.className = 'reel-board lg-try-board';
    sample.setAttribute('aria-label','Winning spin preview · no rewards');
    reels.className = 'reels';sample.append(reels);board.append(sample);
    const lines = new PaylineOverlay(sample), show = new HitShow(sample), impacts = new ImpactEffects(sample);
    // Sound follows the game's own sound switch; a muted game gives a silent preview.
    const sound = new SynthSound();
    sound.setEnabled(root.querySelector('[data-lg="sound"]')?.getAttribute('aria-pressed') === 'true');
    const big = new BigWin(root, sound), control:ReelControl = {}, screw = new ScrewTime(root,onTrack);
    const finale = new SweepFinale(sound);
    big.el.classList.add('is-preview');
    big.el.querySelector('.bigwin-sub')!.textContent = 'PREVIEW ONLY • NO XP CREDITED • TAP TO CONTINUE';
    let timer = 0, finished = false, closeTrunk: (()=>void) | undefined, closeWheel: (()=>void) | undefined;
    const skip = () => control.skip?.();
    sample.addEventListener('click',skip);
    const strike = (hit:{index:number}) => sound.strike(hit.index);
    cancel = () => {
      finished = true; clearTimeout(timer); control.skip?.();
      closeWheel?.(); closeWheel = undefined; closeTrunk?.(); closeTrunk = undefined; screw.stop(); finale.destroy(); show.clear(); lines.clear(); lines.resize.disconnect(); impacts.destroy(); big.destroy(); sound.destroy();
      sample.removeEventListener('click',skip); sample.remove();
      hold.release(); cancel = undefined; idle();
    };
    winButton.textContent = 'Stop';if(dj)screwSpin.textContent='Stop DJ Screw spin';if(trunk)trunkButton.textContent='Stop 713 trunk';if(vinyl)vinylButton.textContent='Stop Texas Vinyl';if(wheel)wheelButton.textContent='Stop Wheel';if(plain){winButton.textContent='Play winning spin';reelsButton.textContent='Stop reels';}
    status.textContent = name+' · '+label+' · Spinning';
    frame(plain ? reelsButton : wheel ? wheelButton : vinyl ? vinylButton : trunk ? trunkButton : dj ? screwSpin : winButton);
    const run = async () => {
      if (!reduced()) preloadLayers(trunk ? ['mr-cap'] : fixed ? [] : [artist]);
      if (trunk) preloadTrunk(); // the 3D car and backdrop load while the reels spin
      const tease = sweepTease(target);
      const anticipate:Tease[] = target.map((_,i)=>tease.reels[i]?'sweep':false);
      previewMusic.stopNow();
      sound.feel(8); sound.spinStart();
      await animateReels(reels,from,target,{reducedMotion:reduced(),anticipate,hits:hitCells as string[],teaseColor:tease.artist?SYMBOL_MAP[tease.artist]?.color:'',control,
        onStop:i=>sound.stop(i),
        onAnticipate:()=>{sound.tease();if(!finished)status.textContent = name+' has landed on every reel so far';}});
      if (finished) return;
      renderBoard(reels,target,hitCells);
      // An ordinary spin that wins nothing ends at the landed board: no marks, no win show, nothing credited or spent.
      if (plain) { status.textContent = 'Regular spin · No win · Nothing spent'; timer = window.setTimeout(stop,1500); return; }
      wins.find(w=>w.type==='supreme')?.cells.forEach((cell:string)=>reels.querySelector('[data-cell="'+cell+'"]')?.classList.add('is-supreme'));
      const deadline = performance.now()+3800;
      const reveal = () => {
        if (finished) return;
        // Give the Legend's artwork a moment to finish loading, so the signature move plays instead of the flat pop.
        if (!fixed && !reduced() && !layersReady(artist) && performance.now()<deadline) { timer = window.setTimeout(reveal,70); return; }
        const sweep = wins.some(w=>w.type==='sweep'), major = sweep || tiersFor(xp).length>0, still = reduced();
        status.textContent = name+' · '+label+' · '+xp.toLocaleString()+' preview XP, not credited';
        lines.show(wins,{reducedMotion:still,autoCycle:false});
        const level = celebrationLevel({xp,wins});
        if (level>1) sound.stinger(level);
        sound.win(major);
        // The chosen Legend's confirmed preview win gets the same song choice a real win of that size would.
        if (!fixed && musicOn()) previewMusic.play({supreme:wins.some(w=>w.type==='supreme'),unity:wins.some(w=>w.type==='unity'),sweep,major,bonus:false,xp,artist:winningArtist(wins,target)},true);
        const end = (hold:number) => { if (!finished) timer = window.setTimeout(stop,hold); };
        if (wheel) {
          // The wheel's own first beat locks the four records, so no line show is replayed in front of it.
          const ticket = wheelClaims.claim(crypto.randomUUID(),target,wins,'test');
          if (ticket) { lines.clear(); closeWheel = openWheel(root,sample,{ticket,reduced:still,sound,index:3,onDone:()=>{closeWheel=undefined;stop();}}); return; }
        }
        show.play(wins,{reducedMotion:still,big:major,onStrike:strike,onBust:power=>sound.bust(power),onStep:w=>{
          lines.focus(w);
          if (w.type==='bonus' || w.type==='sweep' || (w.type==='line' && (w.count??0)>=5)) { impacts.burst(w.cells,still); sound.explode(); }
        },onDone:()=>{
          if (finished) return;
          lines.cycle();
          const bonus = trunk ? trunkBonus(wins) : undefined;
          if (bonus) {
            // The same scene a real 713 bonus opens, after the reel highlights. It stays until Skip or Back to reels.
            status.textContent = '713 Bonus · Pop the Trunk · Preview, no XP credited';
            closeTrunk = openTrunk(root,{preview:true,reduced:still,bonusXP:bonus.xp,onDone:()=>{closeTrunk=undefined;stop();}});
            return;
          }
          if (!sweep && !dj) { end(still?2600:1800); return; }
          // A Legend Sweep gets its one continuous payoff on the board; DJ Screw keeps the Big Win show. Both are marked as previews.
          const sweepWin = wins.find(w=>w.type==='sweep');
          if (sweepWin) lines.clear();
          void (sweepWin
            ? finale.play(sample,{cells:sweepWin.cells,name,xp,note:'Preview only · No XP credited',reducedMotion:still})
            : big.play({xp,kicker:'PREVIEW • SCREW TIME • '+name,art:symbolUrl(artist),layers:null,reducedMotion:still}))
            .then(()=>{
              if (finished) return;
              // A chosen Legend's Sweep is one sequence that ends back at the reels. Only DJ Screw's own preview opens his turntable.
              if (!dj || !screwTriggered(xp)) { end(still?600:1200); return; }
              status.textContent = name+' · '+label+' · DJ Screw Screw Time · Preview, no XP credited';
              previewMusic.stopNow(); // the turntable's song takes over
              screw.play({music:musicOn(),reducedMotion:still,xp,preview:true,interactive:dj,onEnd:()=>end(still?600:1200)});
            });
        }});
      };
      reveal();
    };
    void run().catch(halt);
  }
  // DJ Screw's turntable on its own: nothing is spun, credited or spent, and the board underneath is untouched.
  function playScrew() {
    if (cancel) { halt(); return; }
    if (gameBusy()) { status.textContent = 'Wait for the current spin to finish'; return; }
    previewMusic.stopNow();
    const screw = new ScrewTime(root,onTrack);
    cancel = () => { screw.stop(); cancel = undefined; idle(); };
    screwButton.textContent = 'Stop';
    status.textContent = 'DJ Screw · Screw Time · Preview only, no XP';
    screw.play({music:musicOn(),reducedMotion:reduced(),preview:true,interactive:true,onEnd:stop});
  }
  button.addEventListener('click',begin);
  screwButton.addEventListener('click',playScrew);
  const selectedWin = () => playWin();
  const djWin = () => playWin('dj');
  const trunkWin = () => playWin('trunk');
  const vinylWin = () => playWin('vinyl');
  const wheelWin = () => playWin('wheel');
  const reelsOnly = () => playWin('reels');
  winButton.addEventListener('click',selectedWin);
  screwSpin.addEventListener('click',djWin);
  trunkButton.addEventListener('click',trunkWin);
  vinylButton.addEventListener('click',vinylWin);
  wheelButton.addEventListener('click',wheelWin);
  reelsButton.addEventListener('click',reelsOnly);
  const blockSpin = (e:Event) => { if(cancel){e.preventDefault();e.stopImmediatePropagation();} else previewMusic.fadeOut(); };
  const musicButton = root.querySelector<HTMLElement>('[data-lg="music"]');
  // Runs after the game's own handler, so the switch already shows the new choice.
  const onMusicSwitch = () => { if (!musicOn()) previewMusic.stopNow(); };
  musicButton?.addEventListener('click',onMusicSwitch);
  spin.addEventListener('click',blockSpin,true);
  document.addEventListener('keydown',onKey);
  chip.addEventListener('click',halt);
  addEventListener('scroll',placeChip,{passive:true});addEventListener('resize',placeChip);
  return () => {
    halt();button.removeEventListener('click',begin);screwButton.removeEventListener('click',playScrew);winButton.removeEventListener('click',selectedWin);screwSpin.removeEventListener('click',djWin);trunkButton.removeEventListener('click',trunkWin);vinylButton.removeEventListener('click',vinylWin);wheelButton.removeEventListener('click',wheelWin);reelsButton.removeEventListener('click',reelsOnly);spin.removeEventListener('click',blockSpin,true);
    musicButton?.removeEventListener('click',onMusicSwitch);
    document.removeEventListener('keydown',onKey);removeEventListener('scroll',placeChip);removeEventListener('resize',placeChip);chip.remove();bar.remove();hold.destroy();
  };
}

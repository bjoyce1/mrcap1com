// Ported from the SPC Legends source package (src/ui/motion.js). Animation, sound and canvas only; never decides outcomes.
import {ALL_SYMBOL_MAP,SYMBOL_MAP,PAYLINES} from './config';
import {createBoard} from './engine';
import {freshSteps,hitSchedule,isArtist,type FreshStep,type HitWin} from './hits';
import {layerTextures,type LayerTextures} from './layers';
import {beginCrew,cheerCrew,tapCrew} from './crew-stage';
import {playSignature, TILE_GESTURE_MS} from './signature-player';
import { blastFor, type Blast } from './blast';
import { force } from './blast-physics';
import { useAudioAnalyzerStore } from '@/stores/audioAnalyzerStore';
import kRinoPortrait from '@/assets/legends/k-rino-portrait.webp.asset.json';
import murderOnePortrait from '@/assets/legends/murder-one-portrait.webp.asset.json';
import rapperKPortrait from '@/assets/legends/rapper-k-portrait.webp.asset.json';
import psk13Portrait from '@/assets/legends/psk-13-portrait.webp.asset.json';
import komodoDbxPortrait from '@/assets/legends/komodo-dbx-portrait.webp.asset.json';
import { VINYL_ART } from './vinyl-art';
import { TILE_THUMBS } from './tile-thumbs';
import { prepareVinylSpin, preloadVinylSpin, type VinylSpin } from './vinyl-spin';
import { POP_MS, POP_SCALE, RECOIL, RECOIL_MS, SPRING_MS, cameraKeyframes, contactTimes, reelKeyframes, reelPlan,type ReelPace} from './reel-motion';
// Symbols whose approved artwork was replaced: every card, reel strip, book entry and preview reads the same hosted image.
const PORTRAITS:Record<string,string>={'k-rino':kRinoPortrait.url,'murder-one':murderOnePortrait.url,'rapper-k':rapperKPortrait.url,'psk-13':psk13Portrait.url,'komodo-dbx':komodoDbxPortrait.url,vinyl:VINYL_ART.rest};
/** Set by animateReels while reels move; calling skip() lands every reel at its final stop. */
export type ReelControl={skip?:(()=>void)|null};
/** The parts of an engine win the overlay draws. */
export type Win={type:string;payline?:number;count?:number;symbol?:string;cells:string[];inspectionRejected?:boolean};
/** Per reel: false, or which tease lengthens and lights it ('bonus': two 713s landed; 'sweep': one artist on every reel so far). */
export type Tease=false|'bonus'|'sweep';
type ReelOptions={reducedMotion?:boolean;/** Shorter spin, same stops and same result. */fast?:ReelPace;anticipate?:(Tease|boolean)[];/** Confirmed winning cells ('col:row'), when the caller already has them: those tiles land with a stronger spring. */hits?:readonly string[];teaseColor?:string;control?:ReelControl;onReady?:()=>void;onStop?:(reel:number)=>void;onAnticipate?:(kind:Tease)=>void};
export const symbolUrl=(id:string)=>PORTRAITS[id]??`/games/spc-legends/symbols/${id}.webp`;
// Tile art that is loaded and decoded, by address. A reel strip only uses filler art from this set, and a spin waits a
// bounded moment for its landing art, so a moving reel never shows an empty frame where a picture is still arriving.
const artReady=new Set<string>(),artLoads=new Map<string,Promise<boolean>>();
export const ART_WAIT_MS=350;
export const artIsReady=(id:string)=>artReady.has(symbolUrl(id));
/** Load and decode one symbol's tile art. Resolves true once it can paint at once; a failure is forgotten and retried. */
export function warmArt(id:string){
  const url=symbolUrl(id);
  if(artReady.has(url))return Promise.resolve(true);
  let load=artLoads.get(url);
  if(!load){
    load=new Promise<boolean>(resolve=>{
      if(typeof Image==='undefined'){resolve(false);return;}
      const image=new Image();image.decoding='async';
      const done=(ok:boolean)=>{if(ok)artReady.add(url);else artLoads.delete(url);resolve(ok);};
      image.onerror=()=>done(false);
      image.onload=()=>{if(image.decode)image.decode().then(()=>done(true),()=>done(false));else done(true);};
      image.src=url;
    });
    artLoads.set(url,load);
  }
  return load;
}
/** Resolves once every listed symbol can paint, or after `ms` at the latest. It never rejects and never hides anything. */
export function whenArt(ids:Iterable<string>,ms=ART_WAIT_MS){
  const waiting=[...new Set(ids)].filter(id=>!artIsReady(id));
  if(!waiting.length)return Promise.resolve();
  return new Promise<void>(resolve=>{
    const timer=setTimeout(resolve,ms);
    void Promise.all(waiting.map(warmArt)).then(()=>{clearTimeout(timer);resolve();});
  });
}
/** Once per visit, after the first board is up: fetch the rest of the reel art one picture at a time, at low priority,
 * so a first spin rarely meets a picture that is still downloading. Skipped when the visitor asked to save data. */
let rosterWarm=false;
function warmRoster(){
  if(rosterWarm||typeof window==='undefined'||typeof Image==='undefined')return;
  rosterWarm=true;
  if((navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData)return;
  const ids=Object.keys(SYMBOL_MAP);
  const next=async()=>{const id=ids.shift();if(!id)return;await warmArt(id);setTimeout(next,60);};
  setTimeout(next,1500);
}
/** Art already painted on a board counts as ready. */
function noteShown(container:Element){
  container.querySelectorAll<HTMLImageElement>('.symbol-tile>img').forEach(image=>{
    const id=(image.parentElement as HTMLElement).dataset.symbol;
    if(id&&image.complete&&image.naturalWidth>0)artReady.add(symbolUrl(id));
  });
}
/** Filler symbols for a moving strip: random draws, kept only when their art is ready, topped up from `known`. */
export function fillerSymbols(count:number,known:string[],draw:()=>string[]=()=>createBoard()[0],ready:(id:string)=>boolean=artIsReady){
  const out:string[]=[];
  for(let tries=0;out.length<count&&tries<12;tries++)for(const id of draw()){if(ready(id))out.push(id);else void warmArt(id);}
  const spare=known.filter(ready),pool=spare.length?spare:known;
  for(let i=0;out.length<count&&pool.length;i++)out.push(pool[i%pool.length]);
  return out.slice(0,count);
}
/** True when the container already shows exactly this board as six settled reels of plain tiles. */
export function showsBoard(container:Element,board:string[][]){
  if(container.children.length!==6)return false;
  for(let col=0;col<6;col++){
    const reel=container.children[col],track=reel.firstElementChild;
    if(!reel.classList.contains('reel-window')||reel.classList.contains('spinning')||!track?.classList.contains('reel-track')||track.children.length!==3||!board[col])return false;
    for(let row=0;row<3;row++){
      const tile=track.children[row] as HTMLElement;
      if(tile.dataset.symbol!==board[col][row]||tile.classList.contains('filler')||tile.children.length!==1)return false;
    }
  }
  return true;
}
// The tiny copies are decoded once and kept, so they paint in the same frame a tile appears.
const thumbHold:HTMLImageElement[]=[];
function warmThumbs(){
  if(thumbHold.length||typeof Image==='undefined')return;
  for(const [,picture] of Object.values(TILE_THUMBS)){const image=new Image();image.src=picture;void image.decode?.().catch(()=>{});thumbHold.push(image);}
}
/** The tiny first-paint copy of a symbol's current tile art, or '' when none was made from that exact artwork. */
export function tileUnderlay(id:string){const thumb=TILE_THUMBS[id];return thumb&&thumb[0]===symbolUrl(id)?thumb[1]:'';}
/** Reel motor: GPU-accelerated symbol strips. Resolves only after the six staggered reels settle. */
export function makeTile(id,{mini=false,filler=false}={}){
  const sym=ALL_SYMBOL_MAP[id]??SYMBOL_MAP[id];
  const root=document.createElement('div');root.className=`symbol-tile${filler?' filler':''}`;root.dataset.symbol=id;
  if(filler)root.setAttribute('aria-hidden','true');else{root.setAttribute('role','img');root.setAttribute('aria-label',sym?.name||id);}
  const image=document.createElement('img');image.src=symbolUrl(id);image.alt='';image.loading=mini?'lazy':'eager';image.decoding=mini?'async':'sync';image.draggable=false;
  root.style.setProperty('--sym',sym?.color||'#ffd27a');
  // Until this tile's own sharp picture has decoded, it shows a tiny bundled copy of that same artwork behind it:
  // never an empty frame and never another symbol. Every tile gets one, moving strip fillers included, because a
  // picture that was loaded before can still need a moment to decode again. It is taken away once the sharp one paints.
  const thumb=tileUnderlay(id);
  if(thumb){
    warmThumbs();
    root.style.backgroundImage=`url("${thumb}")`;root.style.backgroundSize='cover';root.style.backgroundPosition='center';
    const clear=()=>{artReady.add(symbolUrl(id));root.style.removeProperty('background-image');root.style.removeProperty('background-size');root.style.removeProperty('background-position');};
    image.addEventListener('load',()=>{if(image.decode)image.decode().then(clear,clear);else clear();},{once:true});
  }
  root.appendChild(image);return root;
}
/** The win pop's frame for a Legend: same size, name and colour as his tile. His signature canvas is drawn inside from
 * the cached layer images, so it holds no images of its own and never waits on a decode. */
function makeSignatureHost(id:string){
  const sym=ALL_SYMBOL_MAP[id]??SYMBOL_MAP[id];
  const root=document.createElement('div');root.className='symbol-tile layered';root.dataset.symbol=id;
  root.setAttribute('role','img');root.setAttribute('aria-label',sym?.name||id);
  root.style.setProperty('--sym',sym?.color||'#ffd27a');
  return root;
}
/** Resolves true once every image in a flat pop can paint, false after 600 ms or a failed decode. */
function paintReady(pop:HTMLElement){
  return new Promise<boolean>(resolve=>{
    const timeout=window.setTimeout(()=>resolve(false),600);
    Promise.all(Array.from(pop.querySelectorAll('img')).map(image=>image.decode()))
      .then(()=>resolve(true),()=>resolve(false)).finally(()=>window.clearTimeout(timeout));
  });
}
export function renderBoard(container,board,hits=[]){
  const matched=new Set(hits);
  container.classList.toggle('has-wins',matched.size>0);
  // The reels have just landed on this board: keep those painted tiles and only mark them, so nothing is redrawn.
  if(showsBoard(container,board)){
    for(let col=0;col<6;col++){
      const reel=container.children[col],track=reel.firstElementChild as HTMLElement;
      reel.className=`reel-window${reel.classList.contains('settle')?' settle':''}`;
      // A stop rebound in its last few milliseconds ends here, so everything measured next sits on final geometry.
      track.getAnimations?.().forEach(a=>a.finish());
      for(let row=0;row<3;row++){
        const tile=track.children[row] as HTMLElement,key=`${col}:${row}`;
        // A landing spring in its last few milliseconds ends here too.
        tile.getAnimations?.().forEach(a=>a.finish());tile.style.removeProperty('transform-origin');
        tile.className=`symbol-tile${matched.has(key)?' match':''}`;tile.dataset.cell=key;tile.style.setProperty('--col',String(col));
      }
    }
    return;
  }
  container.replaceChildren();warmRoster();
  for(let col=0;col<6;col++){
    const reel=document.createElement('div');reel.className='reel-window';reel.setAttribute('role','group');reel.setAttribute('aria-label',`Reel ${col+1}`);
    const track=document.createElement('div');track.className='reel-track';
    for(let row=0;row<3;row++){
      const tile=makeTile(board[col][row]);tile.classList.toggle('match',matched.has(`${col}:${row}`));
      tile.dataset.cell=`${col}:${row}`;tile.style.setProperty('--col',String(col));track.appendChild(tile);
    }
    reel.append(track);container.append(reel);
  }
}
// Timing lives in reel-motion.ts: six contacts 312.5 ms apart, one strip speed, one brake, one recoil.
/** Spin all six reels to `target`. `control.skip()` (set while running) slams every reel to its final stop.
 * `anticipate[i]` only lengthens reel i's spin and lights it; it never changes which symbols land. `hits` only makes
 * those already confirmed cells land harder. The deck's camera bank is a transform on `container` alone: tile pitch
 * is measured before it starts and it is gone before this resolves, so everything measured afterwards is square.
 */
export async function animateReels(container:HTMLElement,previous:string[][],target:string[][],{reducedMotion=false,fast=false,anticipate=[],hits=[],teaseColor='',control={},onReady=()=>{},onStop=()=>{},onAnticipate=()=>{}}:ReelOptions={}){
  // The crew stage reacts to reels as they land. It is handed the reel number only, never the board.
  const crew=beginCrew(container),blast=reducedMotion?null:blastFor(container);
  if(reducedMotion){renderBoard(container,target);for(let i=0;i<6;i++){onStop(i);crew.land(i);}crew.finish();return;}
  container.setAttribute('aria-busy','true');
  container.classList.remove('has-wins');
  // Stop requests are honoured from the first tap, even before the reels have started moving.
  // Turbo keeps the deck level and drops the landing extras: hundreds of banks and jolts in a row would be too much.
  const turbo=fast==='turbo',running:Animation[]=[];let skipped=false;
  const finishAll=()=>{skipped=true;running.forEach(a=>{try{a.finish();}catch{/* already finished or cancelled */}});};
  control.skip=finishAll;onReady();
  // The board on screen stays exactly as it is until the strips are ready to move: its own painted tiles become the
  // top of each strip, so there is no emptied or rebuilt board between idle and spin.
  noteShown(container);
  const from=Array.from({length:6},(_,col)=>previous[col]||createBoard()[col]);
  if(!showsBoard(container,from))renderBoard(container,from);
  // Landing art that is still arriving gets a short, bounded head start. A slow or failed picture never holds the spin
  // and never hides its tile: the reel lands on the real symbol either way.
  await whenArt(target.flat());
  const known=[...new Set([...from.flat(),...target.flat()])];
  const contacts=contactTimes(anticipate,fast),winners=new Set(hits);
  const reels=[];
  for(let col=0;col<6;col++){
    const contact=contacts[col];
    const reel=container.children[col] as HTMLElement,track=reel.firstElementChild as HTMLElement;
    reel.className='reel-window spinning';
    track.getAnimations?.().forEach(a=>a.cancel());
    Array.from(reel.children).forEach(child=>{if(child!==track)child.remove();});
    Array.from(track.children).forEach(tile=>{tile.className='symbol-tile';tile.removeAttribute('data-cell');(tile as HTMLElement).getAnimations?.().forEach(a=>a.cancel());});
    // Visible sequence: before (3), whole moving tiles at the strip speed, final (3), and one more tile under the
    // stop so the recoil never uncovers an empty edge.
    const moving=reelPlan(contact).tiles-3;
    track.append(...fillerSymbols(moving,known).map(id=>makeTile(id,{filler:true})),...target[col].map(id=>makeTile(id)),...fillerSymbols(1,known).map(id=>makeTile(id,{filler:true})));
    // A light streak runs down the reel while it spins, and the window darkens in a curve where tiles enter and
    // leave (both transform or static only, so they cost nothing per frame).
    const streak=document.createElement('span');streak.className='reel-streak';streak.setAttribute('aria-hidden','true');
    const falloff=document.createElement('span');falloff.className='reel-falloff';falloff.setAttribute('aria-hidden','true');
    reel.append(streak,falloff);
    reels.push({reel,track,col,contact,stopped:false});
  }
  // Wait for layout; calculate step from actual tile geometry for any responsive viewport.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  // A width change mid-spin invalidates pixel distances, so settle immediately rather than land misaligned.
  // Height-only resizes (mobile URL bar collapsing while scrolling) leave tile sizes alone and are ignored.
  const startWidth=innerWidth,onResize=()=>{if(innerWidth!==startWidth)finishAll();};
  addEventListener('resize',onResize);
  // Anything left over from the last show lets go, so the deck is measured standing still.
  blast?.reset();
  // Every pitch is read on the square deck, before the camera moves it.
  const pitches=reels.map(({track})=>{const first=track.firstElementChild!,second=first.nextElementSibling!;return second.getBoundingClientRect().top-first.getBoundingClientRect().top;});
  const deck=container.getBoundingClientRect(),world=container.closest('.legends-world');
  world?.classList.add('reels-rolling');
  const camera=!turbo&&deck.width>0&&container.animate?container.animate(cameraKeyframes(deck.width,deck.height,contacts[5]),{duration:contacts[5]}):null;
  if(camera){running.push(camera);if(skipped)camera.finish();}
  let teased=false;
  const tasks=reels.map(async item=>{
    const {reel,track,col,contact}=item,pitch=pitches[col];
    // Small wind-up, steady travel, one decisive brake that ends a little past the stop.
    const animation=track.animate(reelKeyframes(pitch,contact),{duration:contact,fill:'forwards'});
    running.push(animation);if(skipped)animation.finish();
    await animation.finished.catch(()=>{});
    // Contact. Drop the strip above the three landed tiles and release the transform in the same step: those painted
    // tiles stay where they stopped, in one paint, and the settled reel is cheap to composite.
    while(track.children.length>4)track.firstElementChild!.remove();
    const under=track.lastElementChild!;
    animation.cancel();
    item.stopped=true;
    reel.classList.remove('spinning','anticipate','sweep-tease');reel.querySelectorAll('.reel-streak,.reel-falloff').forEach(node=>node.remove());
    reel.classList.add('settle');
    // One physical recoil on every normal stop, the same clock as the sound, the sparks and the crew; skipping
    // avoids extra movement.
    let recoil:Animation|null=null;
    if(!skipped){
      recoil=track.animate([{transform:`translate3d(0,${(-pitch*RECOIL).toFixed(3)}px,0)`},{transform:'translate3d(0,0,0)'}],{duration:RECOIL_MS,easing:'cubic-bezier(.22,.7,.3,1)'});
      running.push(recoil);
      const won=[0,1,2].map(row=>winners.has(`${col}:${row}`));
      if(!turbo){if(blast)blast.land(reel,col,won.some(Boolean));else stopSparks(reel);stopSweep(reel);}
      for(let row=0;row<3;row++){const tile=track.children[row] as HTMLElement;if(won[row])landHit(tile,row);else squash(tile);}
    }
    onStop(col);crew.land(col);
    // Only the very next reel lights, once every reel before it has landed: the wait never gives away a later reel.
    const next=reels[col+1],kind=next&&!next.stopped?anticipate[col+1]:false;
    if(!skipped&&kind&&reels.every(r=>r.col>col||r.stopped)){
      const sweep=kind==='sweep',first=!teased;teased=true;
      next.reel.classList.add('anticipate');if(sweep){next.reel.classList.add('sweep-tease');next.reel.style.setProperty('--tease',teaseColor||'#ffd27a');}
      blast?.stream(next.reel,sweep?teaseColor||'#ffd27a':'#ff4fd8');
      if(first||sweep)blast?.tease(sweep?(col===4?'ONE MORE!':'HOLD UP!'):'ONE MORE 713!');
      if(first)onAnticipate(sweep?'sweep':'bonus');
    }
    setTimeout(()=>reel.classList.remove('settle','landing'),520);
    // The reel counts as landed once it is back at exactly zero, so win marks are measured on resting tiles.
    if(recoil&&!turbo)await recoil.finished.catch(()=>{});
    under.remove();
  });
  try{await Promise.all(tasks);}
  finally{
    camera?.cancel();world?.classList.remove('reels-rolling');
    crew.finish();removeEventListener('resize',onResize);control.skip=null;container.removeAttribute('aria-busy');
  }
}
/** One gold reflection across a single reel as it makes contact. */
function stopSweep(reel:HTMLElement){
  const sweep=document.createElement('i');sweep.className='stop-sweep';sweep.setAttribute('aria-hidden','true');
  reel.append(sweep);sweep.addEventListener('animationend',()=>sweep.remove(),{once:true});setTimeout(()=>sweep.remove(),600);
}
/** Every other tile takes its weight too: squashed flat against the stop, then back to its own shape. */
function squash(tile:HTMLElement){
  tile.animate?.([{transform:'none'},{transform:'scale(1.035,.9)',offset:.22,easing:'cubic-bezier(.3,0,.3,1)'},{transform:'scale(.985,1.035)',offset:.55},{transform:'none'}],{duration:SPRING_MS});
}
/** A confirmed winning tile's contact: a short forward spring that peaks POP_MS after it lands, with a glint and its
 * gold edge. The outer rows grow inward so nothing is cut by the reel window. */
function landHit(tile:HTMLElement,row:number){
  tile.classList.add('land-hit','glint');tile.parentElement?.parentElement?.classList.add('landing');
  tile.style.transformOrigin=row===0?'50% 0%':row===2?'50% 100%':'50% 50%';
  const done=()=>{tile.classList.remove('land-hit');tile.style.removeProperty('transform-origin');};
  const spring=tile.animate?.([{transform:'scale(1)',easing:'cubic-bezier(.2,.8,.3,1)'},{transform:`scale(${POP_SCALE})`,offset:POP_MS/SPRING_MS,easing:'cubic-bezier(.3,0,.25,1)'},{transform:'scale(1)'}],{duration:SPRING_MS});
  if(spring)spring.finished.then(done,done);else done();
}
/** Six gold sparks kicked up from the base of a reel as it lands. */
function stopSparks(reel:HTMLElement){
  for(let i=0;i<6;i++){
    const spark=document.createElement('i');spark.className='stop-spark';spark.setAttribute('aria-hidden','true');
    spark.style.setProperty('--dx',`${(Math.random()-.5)*70}px`);spark.style.setProperty('--dy',`${-18-Math.random()*40}px`);
    reel.append(spark);spark.addEventListener('animationend',()=>spark.remove(),{once:true});setTimeout(()=>spark.remove(),650);
  }
}
const SVG='http://www.w3.org/2000/svg';
/** Draw winning paylines over the board. Lines take turns being emphasised unless motion is reduced. */
export class PaylineOverlay {
  board:HTMLElement;wins:Win[];timer:ReturnType<typeof setInterval>|null;reducedMotion:boolean;svg:SVGSVGElement;comets:HTMLDivElement;resize:ResizeObserver;
  private focusedWin:Win|null=null;
  autoCycle=true;paths:{win:Win;g:SVGGElement;comet:HTMLElement|null}[]=[];
  constructor(board:HTMLElement){
    this.board=board;this.wins=[];this.timer=null;this.reducedMotion=false;
    this.svg=document.createElementNS(SVG,'svg');this.svg.setAttribute('class','payline-overlay');this.svg.setAttribute('aria-hidden','true');
    // Comets ride their own layer as transform animations. Moving them inside the SVG made the browser repaint every
    // glowing line on every frame, which stuttered on large desktop boards.
    this.comets=document.createElement('div');this.comets.className='payline-comets';this.comets.setAttribute('aria-hidden','true');
    board.append(this.svg,this.comets);
    this.resize=new ResizeObserver(()=>this.wins.length&&this.draw());this.resize.observe(board);
  }
  /** autoCycle=false draws the lines dim and waits for focus()/cycle(), so the hit show can lead. */
  show(wins:Win[],{reducedMotion=false,autoCycle=true}={}){
    this.wins=wins.filter(w=>w.type==='line'||w.type==='unity'||w.type==='sweep'||w.type==='vertical');this.reducedMotion=reducedMotion;this.autoCycle=autoCycle;this.focusedWin=null;this.draw();
  }
  focus(win:Win){this.focusedWin=win;this.paths.forEach(p=>this.light(p,p.win===win));}
  cycle(){this.autoCycle=true;this.draw();}
  private clearComets(){this.comets.querySelectorAll<HTMLElement>('.payline-comet').forEach(el=>el.getAnimations().forEach(a=>a.cancel()));this.comets.replaceChildren();}
  clear(){this.wins=[];this.paths=[];this.focusedWin=null;clearInterval(this.timer);this.timer=null;this.svg.replaceChildren();this.clearComets();}
  private light(p:{g:SVGGElement;comet:HTMLElement|null},on:boolean){p.g.classList.toggle('focus',on);p.comet?.classList.toggle('focus',on);p.comet?.getAnimations().forEach(a=>{if(on){if(a.playState==='paused')a.play();}else a.pause();});}
  draw(){
    clearInterval(this.timer);this.timer=null;this.svg.replaceChildren();this.clearComets();
    const box=this.board.getBoundingClientRect();
    this.svg.setAttribute('viewBox',`0 0 ${box.width} ${box.height}`);
    const centre=key=>{const el=this.board.querySelector(`[data-cell="${key}"]`);if(!el)return null;const r=el.getBoundingClientRect();return [r.left-box.left+r.width/2,r.top-box.top+r.height/2];};
    this.paths=[];
    const paths=this.wins.map(win=>{
      const keys=win.type!=='line'?win.cells:(PAYLINES[(win.payline??0)-1]??[]).map((row,col)=>`${col}:${row}`);
      const points=keys.map(centre);if(points.some(p=>!p))return null;
      const lit=win.type!=='line'?points.length:Math.min(points.length,win.count??win.cells.length);
      const g=document.createElementNS(SVG,'g');g.setAttribute('class',win.type==='sweep'?'payline supreme-path sweep-path':win.type==='supreme'?'payline supreme-path':'payline');
      if(win.inspectionRejected)g.classList.add('is-rejected');
      g.style.setProperty('--line',win.inspectionRejected?'#b8a9c7':win.type==='sweep'?SYMBOL_MAP[win.symbol]?.color||'#ffd27a':win.type==='supreme'?'var(--gold)':win.type==='unity'?'#fff1c2':SYMBOL_MAP[win.symbol]?.color||'#ffd27a');
      // Faint guide across the full payline, bright stroke over the matched run, a node on each matched cell.
      const guide=document.createElementNS(SVG,'polyline');guide.setAttribute('class','payline-guide');guide.setAttribute('points',points.map(p=>p.join(',')).join(' '));
      const run=document.createElementNS(SVG,'polyline');run.setAttribute('class','payline-run');run.setAttribute('points',points.slice(0,lit).map(p=>p.join(',')).join(' '));
      // A thin white core keeps the line readable over tiles that share its colour.
      const core=run.cloneNode() as SVGPolylineElement;core.setAttribute('class','payline-core');
      g.append(guide,run,core);
      // A comet races along the matched run while this line is in focus: constant speed, so each corner gets its share of the 1.1 s by length.
      let comet:HTMLElement|null=null;
      if(!this.reducedMotion&&!win.inspectionRejected&&lit>=2){
        const pts=points.slice(0,lit),lengths=pts.map((p,k)=>k?Math.hypot(p[0]-pts[k-1][0],p[1]-pts[k-1][1]):0);
        const total=lengths.reduce((a,b)=>a+b,0)||1;let walked=0;
        comet=document.createElement('i');comet.className='payline-comet';comet.style.setProperty('--line',g.style.getPropertyValue('--line'));
        comet.animate(pts.map((p,k)=>{walked+=lengths[k];return {transform:`translate(${p[0]}px,${p[1]}px)`,offset:walked/total};}),{duration:1100,iterations:Infinity}).pause();
        this.comets.append(comet);
      }
      for(const [x,y] of points.slice(0,lit)){const dot=document.createElementNS(SVG,'circle');dot.setAttribute('cx',String(x));dot.setAttribute('cy',String(y));dot.setAttribute('r',String(Math.max(3,box.width/180)));dot.setAttribute('class','payline-node');g.append(dot);}
      this.svg.append(g);const entry={win,g,comet};this.paths.push(entry);return entry;
    }).filter(Boolean);
    if(!this.autoCycle){paths.forEach(p=>this.light(p,p.win===this.focusedWin));return;}
    if(this.reducedMotion||paths.length<2){paths.forEach(p=>this.light(p,true));return;}
    let i=Math.max(0,paths.findIndex(p=>p.win===this.focusedWin));const step=()=>{this.focusedWin=paths[i].win;paths.forEach((p,n)=>this.light(p,n===i));i=(i+1)%paths.length;};
    step();this.timer=setInterval(step,1500);
  }
}
/** The win celebration: winning tiles pop out over the reels, step by step (see hitSchedule).
 * Artists bob and tilt in their frame (their painted name banner rides along) with sparks; the Wild flashes gold; the 713 Bonus
 * spins up light rays. Clones sit in their own layer, so the reels underneath are never moved. */
export class HitShow {
  board:HTMLElement;layer:HTMLDivElement;timers:ReturnType<typeof setTimeout>[]=[];
  private generation=0;
  private blast:Blast|null=null;
  private onBust:(power:number)=>void=()=>{};
  private stopPortraits:(()=>void)[]=[];
  constructor(board:HTMLElement){
    this.board=board;this.layer=document.createElement('div');this.layer.className='hit-layer';this.layer.setAttribute('aria-hidden','true');board.append(this.layer);preloadVinylSpin();
  }
  clear(){
    this.generation++;this.blast?.leave();
    this.stopPortraits.splice(0).forEach(stop=>stop());
    this.timers.forEach(clearTimeout);this.timers=[];this.layer.replaceChildren();
    this.board.querySelectorAll('.popping').forEach(el=>el.classList.remove('popping'));this.board.classList.remove('hit-striking');
    // Every latched edge lets go in the same moment, so the win eases out as one.
    this.board.querySelectorAll('.latched').forEach(el=>el.classList.remove('latched'));
  }
  /** `onBust` fires as a win's Legend and its words slam down (0 to 1, how hard). `onStrike` fires as each confirmed cell latches (index counts strikes in this show). `latchOnly` strikes and
   * latches the cells without their feature pops, for a scene that takes over straight after. */
  play(wins:HitWin[],{reducedMotion=false,big=false,latchOnly=false,onStep=(_win:HitWin)=>{},onStrike=(_strike:{col:number;index:number})=>{},onBust=(_power:number)=>{},onDone=()=>{}}={}){
    this.clear();
    // Reels have settled and these wins are confirmed: the crew answers once, also when motion is reduced.
    cheerCrew(this.board,wins);
    const symbolAt=(key:string)=>this.board.querySelector<HTMLElement>(`.reels [data-cell="${key}"]`)?.dataset.symbol??'';
    const steps=reducedMotion?[]:freshSteps(hitSchedule(wins),key=>{const id=symbolAt(key);return isArtist(id)?'artist':id==='vinyl'?'vinyl':'flat';});
    // A sweep hands over to its payoff as soon as its cells have struck: steps that would only refocus a line are dropped.
    if(wins.some(w=>w.type==='sweep'))for(let i=steps.length-1;i>0;i--)if(!steps[i].fresh.length)steps.splice(i,1);
    if(!steps.length){onDone();return;}
    // Edges arrive with each strike instead of all at once; the plaque carries a sweep's weight, so it gets no shake.
    this.board.classList.add('hit-striking');this.strikes=0;this.onStrike=onStrike;this.onBust=onBust;
    this.blast=blastFor(this.board);this.blast?.measure();steps.forEach(s=>this.blast?.warm(s.win.symbol));
    if(big&&!wins.some(w=>w.type==='sweep'))this.blast?.shake(1);
    // Count each step from paint readiness. A cold decode must not take time
    // away from the sixth portrait. clear() also cancels pending continuations.
    const advance=async(index:number)=>{
      const step=steps[index];
      if(!step){this.clear();onDone();return;}
      const token=this.generation;
      onStep(step.win);
      if(token!==this.generation)return;
      await this.pop(step,latchOnly);
      if(token===this.generation)this.later(latchOnly?(step.fresh.at(-1)?.delay??0)+430:step.hold,()=>void advance(index+1));
    };
    this.later(0,()=>void advance(0));
  }
  private strikes=0;
  private onStrike:(strike:{col:number;index:number})=>void=()=>{};
  /** The tactile moment a confirmed cell joins the win: its real tile takes the fine edge and keeps it, the seat over
   * that reel answers, and the caller adds its accent. One per reel per step, so a column never double-taps. */
  private strike(tile:HTMLElement,col:number,first:boolean,power:number){
    tile.classList.add('latched');this.blast?.strike(tile,power);
    if(!first)return;
    tapCrew(this.board,col);
    this.onStrike({col,index:this.strikes++});
  }
  private later(ms:number,fn:()=>void){this.timers.push(setTimeout(fn,ms));}
  private async pop(step:FreshStep,latchOnly=false){
    const generation=this.generation;
    this.stopPortraits.splice(0).forEach(stop=>stop());
    this.layer.replaceChildren();this.board.querySelectorAll('.popping').forEach(el=>el.classList.remove('popping'));
    // Once the last tile of the win has struck, the payoff busts out of it.
    if(!latchOnly){
      const end=step.cells.at(-1),lead=end?this.board.querySelector<HTMLElement>(`.reels [data-cell="${end.key}"]`):null;
      this.later((step.fresh.length?Math.max(...step.fresh.map(c=>c.delay))+150:0),()=>void this.blast?.bust(step,lead,()=>this.onBust(power)));
    }
    const box=this.board.getBoundingClientRect();
    const prepared:{pop:HTMLDivElement;tile:HTMLElement;delay:number;id:string;textures:LayerTextures|null;vinyl:VinylSpin|null}[]=[];
    const reels=new Set<number>(),power=force(step.win);
    const latch=(tile:HTMLElement,cell:{col:number;delay:number})=>{const first=!reels.has(cell.col);reels.add(cell.col);this.later(cell.delay,()=>this.strike(tile,cell.col,first,power));};
    for(const cell of step.fresh){
      const tile=this.board.querySelector<HTMLElement>(`.reels [data-cell="${cell.key}"]`);if(!tile)continue;
      latch(tile,cell);
      if(latchOnly){tile.animate?.([{transform:'scale(1)'},{transform:'scale(.93)',offset:.22},{transform:'scale(1.045)',offset:.58},{transform:'scale(1)'}],{duration:340,delay:cell.delay,easing:'cubic-bezier(.3,.6,.3,1)'});continue;}
      const r=tile.getBoundingClientRect(),id=tile.dataset.symbol||'';
      const pop=document.createElement('div');
      const mult=step.win.type==='multiplier'||id==='double-wild';
      const wild=id==='wild'||id==='double-wild';
      pop.className=`hit-pop${isArtist(id)?' is-char':''}${wild?' is-wild':''}${id==='bonus'?' is-bonus':''}${mult?' is-mult':''}${step.win.type==='sweep'?' is-sweep':''}`;
      pop.style.cssText=`left:${r.left-box.left}px;top:${r.top-box.top}px;width:${r.width}px;height:${r.height}px;--d:${cell.delay}ms;--tilt:${(cell.col%2?1:-1)*(3+cell.row)}deg;--sym:${SYMBOL_MAP[id]?.color||'#ffd27a'}`;
      // A loaded Legend performs on a canvas drawn from the cached layer images. Everything else keeps the flat pop.
      const textures=isArtist(id)?layerTextures(id):null;
      pop.append(textures?makeSignatureHost(id):makeTile(id));
      // Multiplier finale: the tile flares and stamps its factor over the board.
      if(mult){const badge=document.createElement('span');badge.className='mult-badge';badge.textContent=`×${id==='double-wild'?2:((step.win as HitWin&{multiplier?:number}).multiplier??'')}`;pop.append(badge);}
      if(!textures)for(let k=0;k<8;k++){
        const spark=document.createElement('i'),a=(k/8)*Math.PI*2+Math.random()*.6,dist=.62+Math.random()*.38;
        spark.className='hit-spark';spark.style.setProperty('--dx',`${Math.cos(a)*dist*r.width}px`);spark.style.setProperty('--dy',`${Math.sin(a)*dist*r.height}px`);
        pop.append(spark);
      }
      // A winning Texas Vinyl turns its record. The still pieces go in now, so they decode with the tile's own image.
      const vinyl=id==='vinyl'?prepareVinylSpin(pop.firstElementChild as HTMLElement):null;
      prepared.push({pop,tile,delay:cell.delay,id,textures,vinyl});
    }
    // Flat pops hold new image elements, which may not be paint-ready yet. Each one waits on its own, for a bounded
    // time, and a tile that is not ready simply stays settled on the reel: one slow image never drops the whole step.
    // Cached Legend portraits need no wait at all.
    const flat=prepared.filter(p=>!p.textures);
    const skipped=new Set<HTMLDivElement>();
    if(flat.length){
      const ok=await Promise.all(flat.map(p=>paintReady(p.pop)));
      flat.forEach((p,i)=>{if(!ok[i])skipped.add(p.pop);});
      // A new spin, next win or unmount must not resurrect an obsolete celebration.
      if(generation!==this.generation)return;
    }
    for(const {pop,tile,delay,id,textures,vinyl} of prepared){
      if(skipped.has(pop))continue;
      this.layer.append(pop);
      if(!textures){tile.classList.add('popping');if(vinyl)this.stopPortraits.push(vinyl.start(delay));continue;}
      const host=pop.firstElementChild as HTMLElement;
      if(tile.classList.contains('is-supreme'))host.classList.add('signature-crown');
      // Every cell gets its own canvas and clock, even when one Legend fills several cells.
      const stop=playSignature(host,id,{delay,duration:TILE_GESTURE_MS,tile:true,images:textures});
      // No canvas (drawing unavailable): leave the settled tile showing instead of an empty frame.
      if(!host.querySelector('.lg-signature')){stop();pop.remove();continue;}
      this.stopPortraits.push(stop);tile.classList.add('popping');
    }
  }
}
/** "+150 XP" rising out of an element; skipped when motion is reduced. */
export function floatText(host:HTMLElement,text:string,{reducedMotion=false,signature=false}={}){
  if(reducedMotion)return;
  const el=document.createElement('span');el.className=signature?'xp-float signature-xp':'xp-float';el.textContent=text;el.setAttribute('aria-hidden','true');
  host.append(el);el.addEventListener('animationend',()=>el.remove(),{once:true});setTimeout(()=>el.remove(),2500);
}
export function animateCounter(el,from,to,{duration=650,reducedMotion=false}={}){
  if(reducedMotion||to===from){el.textContent=to.toLocaleString();return;}
  const start=performance.now();
  const run=(now)=>{
    const t=Math.min(1,(now-start)/duration),e=1-Math.pow(1-t,3);
    el.textContent=Math.round(from+(to-from)*e).toLocaleString();
    if(t<1)requestAnimationFrame(run);
  };requestAnimationFrame(run);
}
export class SynthSound {
  enabled:boolean;ctx:AudioContext|null;
  private master:GainNode|null=null;
  private wind:{source:AudioBufferSourceNode;gain:GainNode}|null=null;
  constructor(){this.enabled=false;this.ctx=null;}
  setEnabled(value){this.enabled=!!value;if(this.enabled){this.ctx=useAudioAnalyzerStore.getState().getContext();if(!this.master){this.master=this.ctx.createGain();this.master.connect(this.ctx.destination);}this.master.gain.setValueAtTime(1,this.ctx.currentTime);this.ctx.resume().catch(()=>{});}else{this.endSpin();if(this.ctx)this.master?.gain.setValueAtTime(0,this.ctx.currentTime);}}
  private noise(seconds:number,frequency:number,endFrequency:number,gain:number,loop=false){
    if(!this.enabled||!this.ctx||!this.master)return null;
    const ctx=this.ctx,t=ctx.currentTime,buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*seconds),ctx.sampleRate),data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1);
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),volume=ctx.createGain();source.buffer=buffer;source.loop=loop;
    filter.type='bandpass';filter.Q.value=loop ? .6 : 3;filter.frequency.setValueAtTime(frequency,t);filter.frequency.exponentialRampToValueAtTime(endFrequency,t+seconds);
    volume.gain.setValueAtTime(.0001,t);volume.gain.linearRampToValueAtTime(gain,t+.05);
    if(!loop)volume.gain.exponentialRampToValueAtTime(.0001,t+seconds);
    source.connect(filter);filter.connect(volume);volume.connect(this.master);source.start(t);
    if(!loop)source.stop(t+seconds+.02);
    source.onended=()=>{source.disconnect();filter.disconnect();volume.disconnect();};
    return {source,gain:volume};
  }
  endSpin(){if(!this.wind)return;try{this.wind.source.stop();}catch{/* already stopped */}this.wind=null;}
  /** Hit burst in the SPC palette of sound: a thunder crack, low boom and a gold chord in the cabinet key. Vertical stacks add a rising lightning sweep. */
  explode(vertical=false){
    this.noise(.08,5200,2400,.05);this.noise(.7,900,55,.07);this.thump();
    [196,294,392].forEach((note,i)=>this.tone(note,.5,{wave:'triangle',gain:.018,delay:.06+i*.03}));
    if(vertical){this.riser(.45);[784,1175,1568].forEach((note,i)=>this.tone(note,.22,{wave:'sine',gain:.014,delay:.12+i*.07}));}
    this.feel(vertical?[30,20,45]:[20,25,35]);
  }
  /** A brake screech tuned into the cabinet key: a gliding squeal with tremble, a rubber hiss and a soft chain jingle as it settles. */
  private screech(n:number){
    if(!this.enabled||!this.ctx||!this.master)return;
    const t=this.ctx.currentTime,osc=this.ctx.createOscillator(),lfo=this.ctx.createOscillator(),depth=this.ctx.createGain(),filter=this.ctx.createBiquadFilter(),vol=this.ctx.createGain();
    const top=1568+n*55;osc.type='sawtooth';osc.frequency.setValueAtTime(top,t);osc.frequency.exponentialRampToValueAtTime(top*.62,t+.2);
    lfo.frequency.value=34;depth.gain.value=28;lfo.connect(depth);depth.connect(osc.frequency);
    filter.type='bandpass';filter.Q.value=6;filter.frequency.value=2400;
    vol.gain.setValueAtTime(.0001,t);vol.gain.linearRampToValueAtTime(.011,t+.02);vol.gain.exponentialRampToValueAtTime(.0001,t+.22);
    osc.connect(filter);filter.connect(vol);vol.connect(this.master);osc.start(t);lfo.start(t);osc.stop(t+.24);lfo.stop(t+.24);
    osc.onended=()=>{osc.disconnect();lfo.disconnect();depth.disconnect();filter.disconnect();vol.disconnect();};
    this.noise(.18,3200,900,.018);
    this.tone(2637,.06,{wave:'sine',gain:.006,delay:.16});this.tone(3136,.07,{wave:'sine',gain:.005,delay:.2});
  }
  destroy(){this.endSpin();this.master?.disconnect();this.master=null;this.enabled=false;}
  tone(freq:number,duration=.09,{wave='sine' as OscillatorType,gain=.026,delay=0}={}){
    if(!this.enabled||!this.ctx)return;
    const t=this.ctx.currentTime+delay,osc=this.ctx.createOscillator(),vol=this.ctx.createGain();
    osc.type=wave;osc.frequency.setValueAtTime(freq,t);
    vol.gain.setValueAtTime(0,t);vol.gain.linearRampToValueAtTime(gain,t+.01);
    vol.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(vol);vol.connect(this.master??this.ctx.destination);osc.start(t);osc.stop(t+duration+.015);
  }
  /** A confirmed cell latching: a tiny dry click with a note that steps up the cabinet scale as the hits run across. */
  strike(index=0){
    const note=[392,440,523,587,659,784,880,1047][Math.min(7,Math.max(0,index))];
    this.noise(.03,4600,2600,.016);this.tone(note,.07,{wave:'triangle',gain:.019});this.tone(note/4,.05,{wave:'sine',gain:.026});this.feel(6);
  }
  /** One ratchet click; `speed` 0 to 1 raises it, so a spin can be heard gathering and losing pace. */
  ratchet(speed=0,gain=.007){this.tone(1300+900*Math.min(1,Math.max(0,speed)),.024,{wave:'triangle',gain});}
  /** A plaque landing: one weighted low hit with a short air push. */
  bass(){
    if(!this.enabled||!this.ctx)return;
    const t=this.ctx.currentTime,osc=this.ctx.createOscillator(),vol=this.ctx.createGain();
    osc.type='sine';osc.frequency.setValueAtTime(96,t);osc.frequency.exponentialRampToValueAtTime(36,t+.32);
    vol.gain.setValueAtTime(.16,t);vol.gain.exponentialRampToValueAtTime(.0001,t+.42);
    osc.connect(vol);vol.connect(this.master??this.ctx.destination);osc.start(t);osc.stop(t+.45);
    this.noise(.16,700,90,.05);this.feel([28,18,40]);
  }
  /** A Legend busting out: a hard crack, the plaque's low hit and a gold stab. `power` 0 to 1 opens it up. */
  bust(power=.6){
    this.noise(.06,6200,2600,.045+.03*power);this.noise(.34,1500,120,.05+.03*power);this.bass();
    [262,392,523,784].slice(0,2+Math.round(power*2)).forEach((note,i)=>this.tone(note,.34,{wave:'sawtooth',gain:.013,delay:.02+i*.022}));
  }
  /** A coin dropping into the XP counter. */
  coin(){[1568,2093].forEach((note,i)=>this.tone(note,.14,{wave:'triangle',gain:.02,delay:i*.06}));}
  /** A short pitch-dropping bass hit, the "thump" of a reel landing. */
  thump(){
    if(!this.enabled||!this.ctx)return;
    const t=this.ctx.currentTime,osc=this.ctx.createOscillator(),vol=this.ctx.createGain();
    osc.type='sine';osc.frequency.setValueAtTime(130,t);osc.frequency.exponentialRampToValueAtTime(48,t+.14);
    vol.gain.setValueAtTime(.09,t);vol.gain.exponentialRampToValueAtTime(.0001,t+.18);
    osc.connect(vol);vol.connect(this.master??this.ctx.destination);osc.start(t);osc.stop(t+.2);
  }
  stop(n){this.screech(n);this.thump();this.tone(260+n*73,.09,{wave:'triangle',gain:.022});this.feel(12);if(n===5)this.endSpin();}
  /** A filtered rising sweep under an anticipation tease. */
  riser(seconds=.9){
    if(!this.enabled||!this.ctx)return;
    const t=this.ctx.currentTime,osc=this.ctx.createOscillator(),filter=this.ctx.createBiquadFilter(),vol=this.ctx.createGain();
    osc.type='sawtooth';osc.frequency.setValueAtTime(180,t);osc.frequency.exponentialRampToValueAtTime(880,t+seconds);
    filter.type='lowpass';filter.frequency.setValueAtTime(600,t);filter.frequency.exponentialRampToValueAtTime(3200,t+seconds);
    vol.gain.setValueAtTime(0,t);vol.gain.linearRampToValueAtTime(.022,t+seconds*.8);vol.gain.exponentialRampToValueAtTime(.0001,t+seconds+.1);
    osc.connect(filter);filter.connect(vol);vol.connect(this.master??this.ctx.destination);osc.start(t);osc.stop(t+seconds+.15);
  }
  /** The Big Win count-up tick. */
  tick(){this.tone(1100+Math.random()*300,.025,{wave:'square',gain:.006});}
  /** Tier stinger: a bigger chord for each tier (1 BIG, 2 MEGA, 3 LEGENDARY). */
  tier(level:number){
    const chords=[[523,659,784],[587,740,880,1175],[523,659,784,1047,1319,1568]];
    this.thump();(chords[level-1]??chords[0]).forEach((note,i)=>this.tone(note,.45,{wave:'triangle',gain:.03,delay:i*.06}));
  }
  /** Phone vibration, only while sound is on (the same switch means "sound and feel"). */
  feel(pattern:number|number[]){if(this.enabled)try{navigator.vibrate?.(pattern);}catch{/* not supported */}}
  tease(){[440,554,659].forEach((note,i)=>this.tone(note,.16,{wave:'sine',gain:.02,delay:i*.07}));this.riser();}
  /** The lever pull: a short rising sweep as the reels wind up. */
  spinStart(){
    this.endSpin();this.wind=this.noise(1,220,1400,.016,true);
    // Swell the wind in, then let it breathe like spinning reels instead of flat static.
    if(this.wind&&this.ctx){const g=this.wind.gain.gain,t=this.ctx.currentTime;g.cancelScheduledValues(t);g.setValueAtTime(.0001,t);g.linearRampToValueAtTime(.022,t+.35);g.linearRampToValueAtTime(.013,t+.9);}
    this.riser(.32);this.tone(98,.35,{wave:'sine',gain:.03});this.tone(196,.12,{wave:'triangle',gain:.02});this.tone(294,.16,{wave:'triangle',gain:.012,delay:.05});
  }
  /** A new Legend joins the collection: a bright two-note chime. */
  unlock(){this.tone(1319,.18,{wave:'sine',gain:.022});this.tone(1760,.28,{wave:'sine',gain:.02,delay:.09});}
  /** Celebration stinger for level 2 (bonus or major) and level 3 (Unity, Supreme, Sweep). */
  stinger(level:number){
    const notes=level>=3?[392,523,659,784,1047]:[440,554,659];
    notes.forEach((note,i)=>this.tone(note,.3,{wave:'sawtooth',gain:.012,delay:.04+i*.05}));
    if(level>=3)this.riser(.6);
  }
  win(major=false){const notes=major?[392,523,659,784,988]:[392,494,587];notes.forEach((note,i)=>this.tone(note,.25,{wave:'triangle',gain:.033,delay:i*.08}));}
}

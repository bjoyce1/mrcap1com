// DJ Screw, Legendary Guardian: "Screw Time". On a qualifying win the game slows
// down and chops for about ten seconds while the supplied slowed and chopped mix plays at normal speed.
// Presentation only: it reads the finished outcome and never changes XP, spins, collections or server state.
import song from '@/assets/legends/after-i-die.mp3.asset.json';
import {mountDeck} from './screw-deck';

export const SCREW_ART='/games/spc-legends/symbols/dj-screw.webp';
export const SCREW_SONG={title:'After I Die (Point Blank x DJ Screw)',url:song.url};
export const SCREW_TRIGGER_XP=1000;
export const SCREW_CUE_SECONDS=15;
// The supplied recording is already slowed and chopped, so do not slow it a second time.
export const SCREW_PLAYBACK_RATE=1;

export function screwTriggered(xp:number):boolean{return xp>=SCREW_TRIGGER_XP;}

/** The visual slow and chop rhythm: [game animation speed, milliseconds]. About 10 seconds total. */
export const SCREW_PATTERN:readonly (readonly [number,number])[]=Object.freeze([
  [0.3,1400],[0,100],[0.75,130],[0,100],[0.75,130],
  [0.22,1500],[0,100],[0.7,130],[0,100],[0.7,130],[0,100],[0.7,130],
  [0.28,1300],[0.18,1200],[0,100],[0.75,130],[0,100],[0.75,130],
  [0.24,1400],[0,100],[0.75,130],[0,100],[0.75,130],[0.18,1100],
]);
export const screwDuration=()=>SCREW_PATTERN.reduce((t,[,ms])=>t+ms,0);

/** Pop-outs stay on their own clock, with brief holds and punchy forward chop beats. */
export function screwReelRate(rate:number):number{return rate===0?0:rate>0.5?2.4:1;}

export class ScrewTime{
  private el:HTMLAudioElement|null=null;
  private overlay:HTMLDivElement|null=null;
  private deck:(()=>void)|null=null;
  private onEnd:(()=>void)|null=null;
  private run=0;
  private timers:number[]=[];
  private ticker=0;
  private rate=1;
  private wasInert=false;
  private level=1;
  private fading:HTMLAudioElement|null=null;
  private fadeTimer=0;
  private chopTimers:number[]=[];
  private originalRates=new Map<Animation,number>();
  constructor(private root:HTMLElement,private onTrack?:(el:HTMLMediaElement,title:string)=>void){}
  preload(){for(const src of [SCREW_ART,'/games/spc-legends/ui/713-mixhouse-label.webp'])new Image().src=src;}
  /** Starts the song only, following the music switch. The returned ticket is void after the next stop(). */
  cue({music}:{music:boolean}):number{this.stop();if(music)this.startSong();return this.run;}
  /** False once a new spin, a stop or an unmount has ended the Screw Time this ticket was issued for. */
  current(ticket:number):boolean{return ticket===this.run;}
  /** Song and show together, for callers with nothing to play first. */
  play(opts:{music:boolean;reducedMotion:boolean;artistXP?:number;xp?:number;preview?:boolean;interactive?:boolean;onEnd?:()=>void}):number{
    const ticket=this.cue(opts);this.show(opts);return ticket;
  }
  /** The visual show: the direct-drive turntable, or a still card when motion is reduced. Call after the hit show
   *  and any Big Win have closed, so overlays never stack. onEnd fires when it finishes or is skipped, not on stop(). */
  show({reducedMotion,artistXP,xp=artistXP,preview=false,interactive=false,onEnd}:{reducedMotion:boolean;artistXP?:number;xp?:number;preview?:boolean;interactive?:boolean;onEnd?:()=>void}){
    this.onEnd=null;this.endShow();
    this.onEnd=onEnd??null;
    if(reducedMotion && !interactive){
      this.showOverlay(preview?undefined:artistXP,preview);
      this.timers.push(window.setTimeout(()=>{this.hideOverlay();this.finish();},2600));return;
    }
    this.deck=mountDeck(document.body,SCREW_ART,SCREW_PATTERN,{xp,preview,interactive,reduced:reducedMotion,onSkip:()=>this.endMotion(),sound:()=>this.root.querySelector('[data-lg="sound"]')?.getAttribute('aria-pressed')==='true',onRide:(ride:{rate:number;level:number}|null)=>this.ride(ride),onChop:()=>this.chop(),onMix:(value:number)=>{this.level=1-value/125;if(this.el)this.el.volume=this.level;}});
    // Artist tiles perform their own moves; other boards keep the whole-reel pop behind the deck.
    if(!reducedMotion&&!artistXP)this.root.querySelectorAll<HTMLElement>('[data-lg="reels"] > *').forEach((r,i)=>{r.classList.add('screw-reel');r.style.setProperty('--screw-i',String(i));});
    this.root.classList.add('screw-time');
    this.root.classList.toggle('screw-hands-on',!reducedMotion);
    this.wasInert=this.root.inert;this.root.inert=true;
    // Catch animations that begin during the show without changing audio speed or position.
    if(!reducedMotion)this.ticker=window.setInterval(()=>this.apply(),60);
    let t=0;
    for(const [rate,ms] of SCREW_PATTERN){
      if(!reducedMotion)this.timers.push(window.setTimeout(()=>{this.rate=rate;this.apply();},t));t+=ms;
    }
    // The deck ends itself, since a hand on the record holds the show. This only catches a page that stopped drawing.
    if(!interactive)this.timers.push(window.setTimeout(()=>this.endMotion(),t+12000));
  }
  private apply(){
    // Keep the guardian card on its own smooth clock. Only game animations follow the chop pattern.
    for(const a of this.root.getAnimations({subtree:true})){
      const target=(a.effect as KeyframeEffect|null)?.target;
      if(target?.closest('.hit-layer,.bigwin,.xp-float,.screw-overlay'))continue;
      // A new rate would rewind a finished entrance, such as the result text, and leave it hidden for minutes.
      if(a.playState==='finished')continue;
      if(!this.originalRates.has(a))this.originalRates.set(a,a.playbackRate);
      const rate='animationName' in a&&a.animationName==='screw-pop'?screwReelRate(this.rate):this.rate;
      try{
        if(typeof a.updatePlaybackRate==='function')a.updatePlaybackRate(rate);
        else a.playbackRate=rate;
      }catch{/* The animation finished between frames. */}
    }
    document.documentElement.style.setProperty('--screw-rate',String(this.rate||0.01));
  }
  private startSong(){
    clearInterval(this.fadeTimer);this.fading?.pause();this.fading=null;
    const el=new Audio(SCREW_SONG.url);el.preload='auto';
    el.playbackRate=SCREW_PLAYBACK_RATE;
    el.addEventListener('loadedmetadata',()=>{if(this.el===el&&Number.isFinite(el.duration))el.currentTime=Math.min(SCREW_CUE_SECONDS,Math.max(0,el.duration-1));},{once:true});
    this.el=el;this.level=1;try{this.onTrack?.(el,SCREW_SONG.title);}catch{/* a listener never interrupts the song */}void el.play().catch(()=>{});
  }
  /** Still card for reduced motion: above the reels with the total on an artist win, otherwise centered. */
  private showOverlay(artistXP?:number,preview=false){
    const o=document.createElement('div');o.className='screw-overlay is-simple';o.setAttribute('role','status');
    o.innerHTML=`<div class="screw-halo" aria-hidden="true"></div><div class="screw-portrait"><img src="${SCREW_ART}" alt="DJ Screw"></div><div class="screw-copy"><span>LEGENDARY GUARDIAN</span><strong>DJ SCREW</strong><em>SLOWED &amp; CHOPPED</em></div>`;
    if(preview)o.querySelector('span')!.textContent='PREVIEW ONLY';
    const board=artistXP?this.root.querySelector<HTMLElement>('[data-lg="board"]'):null;
    if(board && artistXP){
      const total=document.createElement('b');total.className='screw-total';
      total.textContent='+'+artistXP.toLocaleString()+' XP';o.append(total);
      o.querySelector('span')!.textContent='SCREW TIME';
      board.append(o);
    }else document.body.append(o);
    this.overlay=o;
  }
  private hideOverlay(){const o=this.overlay;this.overlay=null;if(!o)return;o.classList.add('is-leaving');window.setTimeout(()=>o.remove(),600);}
  private finish(){const done=this.onEnd;this.onEnd=null;done?.();}
  /** Ends the turntable (finished or skipped) and returns every game animation to its own tempo. */
  private endMotion(){
    this.timers.forEach(clearTimeout);this.timers=[];
    clearInterval(this.ticker);this.ticker=0;this.rate=1;
    // Restore each loop's previous tempo instead of overriding the cabinet's normal speed.
    for(const [a,rate] of this.originalRates){try{if(a.playState==='finished')continue;if(typeof a.updatePlaybackRate==='function')a.updatePlaybackRate(rate);else a.playbackRate=rate;}catch{/* finished */}}
    this.originalRates.clear();
    this.root.inert=this.wasInert;this.root.classList.remove('screw-time','screw-hands-on');this.root.querySelectorAll('.screw-reel').forEach(r=>r.classList.remove('screw-reel'));document.documentElement.style.removeProperty('--screw-rate');
    this.deck?.();this.deck=null;this.ride(null);
    this.hideOverlay();
    this.finish();
  }
  /** Clears any show in progress without touching the song. */
  private endShow(){
    this.timers.forEach(clearTimeout);this.timers=[];
    if(this.deck||this.ticker||this.root.classList.contains('screw-time'))this.endMotion();
    this.overlay?.remove();this.overlay=null;
  }
  /** Music switched off mid-win: the song fades, the show carries on. */
  silence(){
    this.chopTimers.forEach(clearTimeout);this.chopTimers=[];
    const el=this.el;this.el=null;
    clearInterval(this.fadeTimer);this.fading?.pause();this.fading=el;
    if(el){let v=el.volume;this.fadeTimer=window.setInterval(()=>{v-=0.1;if(v<=0){clearInterval(this.fadeTimer);el.pause();if(this.fading===el)this.fading=null;}else el.volume=v;},40);}
  }
  /** The song follows the record under a hand: pitch and level drop with it, then come back to normal speed. */
  private ride(ride:{rate:number;level:number}|null){
    const el=this.el;if(!el)return;
    el.preservesPitch=!ride;
    const rate=ride?ride.rate:SCREW_PLAYBACK_RATE;
    if(Math.abs(el.playbackRate-rate)>.02||!ride)el.playbackRate=rate;
    el.volume=Math.max(0,Math.min(1,this.level*(ride?ride.level:1)));
  }
  private chop(){
    const el=this.el;if(!el||el.paused)return;
    this.chopTimers.forEach(clearTimeout);this.chopTimers=[];
    const position=el.currentTime;
    for(const delay of [0,110,220])this.chopTimers.push(window.setTimeout(()=>{if(this.el===el)try{el.currentTime=position;}catch{/* seek unavailable */}},delay));
  }
  /** Holds the song low while another scene has the floor, then restores it. */
  duckSong(on:boolean){if(this.el)this.el.volume=on?.25:this.level;}
  isPlaying(){return !!this.el&&!this.el.paused;}
  /** Next spin or leaving the page: motion back to normal, song fades out. */
  stop(){
    this.run++;this.onEnd=null;
    this.endShow();
    this.silence();
  }
  destroy(){this.stop();clearInterval(this.fadeTimer);this.fading?.pause();this.fading=null;}
}

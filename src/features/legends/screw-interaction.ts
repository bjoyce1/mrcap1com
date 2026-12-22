import { useAudioAnalyzerStore } from '@/stores/audioAnalyzerStore';
import { createRecord } from './deck-physics';

/** Signed shortest arc, including either direction across the 360 degree seam. */
export function angularDelta(from:number,to:number){return ((to-from+540)%360)-180;}
export function dragAngle(x:number,y:number,cx:number,cy:number){return Math.atan2(y-cy,x-cx)*180/Math.PI;}

/** One continuous needle-on-vinyl voice. Its pitch and level follow the record, so a still hand is silent. */
function scratchVoice(allowed:()=>boolean){
  let src:AudioBufferSourceNode|null=null,band:BiquadFilterNode|null=null,gain:GainNode|null=null;
  return {
    follow(speed:number){
      if(!allowed()){gain?.gain.setTargetAtTime(0,gain.context.currentTime,.02);return;}
      if(!src){
        if(Math.abs(speed)<40)return;
        const ctx=useAudioAnalyzerStore.getState().getContext();void ctx.resume().catch(()=>{});
        // Rough groove noise with a few vowel-like swells, so moving through it sounds like a cut and not like wind.
        const n=Math.ceil(ctx.sampleRate*.8),buffer=ctx.createBuffer(1,n,ctx.sampleRate),data=buffer.getChannelData(0);let low=0;
        for(let i=0;i<n;i++){const t=i/ctx.sampleRate;low+=(Math.random()*2-1-low)*.35;data[i]=low*(.45+.55*Math.sin(t*2*Math.PI*5)**2)+.22*Math.sin(t*2*Math.PI*175)*Math.sin(t*2*Math.PI*2.5)**2;}
        src=ctx.createBufferSource();band=ctx.createBiquadFilter();gain=ctx.createGain();
        src.buffer=buffer;src.loop=true;band.type='bandpass';band.Q.value=1.3;gain.gain.value=0;
        src.connect(band);band.connect(gain);gain.connect(ctx.destination);src.start();
      }
      const t=src.context.currentTime,k=Math.min(3,Math.abs(speed)/220);
      src.playbackRate.setTargetAtTime(.35+k,t,.012);
      band!.frequency.setTargetAtTime((speed<0?520:820)+k*620,t,.012);
      gain!.gain.setTargetAtTime(k<.12?0:Math.min(.13,.05+k*.035),t,.01);
    },
    destroy(){try{src?.stop();}catch{/* ended */}src?.disconnect();band?.disconnect();gain?.disconnect();src=null;},
  };
}

/** Puts a hand on one record. The physics live in deck-physics.ts; this reads the pointer and the arrow keys. */
export function attachVinyl(el:HTMLElement,opts:{sound:()=>boolean;feedback:(text:string)=>void;ready?:()=>boolean;reduced:boolean}){
  const record=createRecord(),voice=scratchVoice(opts.sound);
  let last=0,pointer:number|null=null,normal=0,way=0;
  el.tabIndex=0;el.setAttribute('role','slider');el.setAttribute('aria-label','Scratch deck '+el.dataset.deck);
  el.setAttribute('aria-valuemin','0');el.setAttribute('aria-valuemax','359');
  // The deck is seen at a slant, so the record is an ellipse on screen: undo that before reading the angle.
  const angle=(e:PointerEvent)=>{const r=el.getBoundingClientRect(),cy=r.top+r.height/2;return dragAngle(e.clientX,cy+(e.clientY-cy)*r.width/Math.max(1,r.height),r.left+r.width/2,cy);};
  const say=(d:number)=>{const next=Math.sign(d);if(!next||next===way)return;way=next;opts.feedback('Deck '+el.dataset.deck+' scratching '+(d<0?'backward':'forward'));};
  const down=(e:PointerEvent)=>{if(pointer!==null||opts.ready?.()===false)return;e.preventDefault();pointer=e.pointerId;last=angle(e);way=0;record.grab();try{el.setPointerCapture(pointer);}catch{/* the pointer already left */}opts.feedback('Holding deck '+el.dataset.deck);};
  const move=(e:PointerEvent)=>{if(pointer!==e.pointerId)return;const next=angle(e),d=angularDelta(last,next);last=next;record.drag(d);if(Math.abs(d)>.8)say(d);};
  const up=(e:PointerEvent)=>{if(pointer!==e.pointerId)return;pointer=null;record.release(normal);if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);};
  const key=(e:KeyboardEvent)=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();if(opts.ready?.()===false)return;const d=e.key==='ArrowLeft'?-1:1;way=0;say(d);record.nudge(d);}};
  el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('lostpointercapture',up);el.addEventListener('keydown',key);
  return {
    record,
    /** Moves the record on by `dt` seconds. `base` is where the show clock has it, `speed` how fast that clock turns,
     *  `platter` how fast the platter is dragging it along once a hand lets go. */
    frame(dt:number,base:number,speed:number,platter:number){
      normal=platter;for(let left=dt;left>0;left-=1/120)record.advance(Math.min(left,1/120),base-speed*Math.max(0,left-1/120));
      if(!dt)record.advance(0,base);
      const touched=record.held||Math.abs(record.slip)>30;voice.follow(touched?record.speed:0);
      el.setAttribute('aria-valuenow',String(Math.round((record.angle%360+360)%360)));return record.angle;
    },
    touched:()=>record.held||Math.abs(record.slip)>30,
    dragging:()=>pointer!==null,
    chop:()=>record.chop(),
    letGo:()=>{if(pointer!==null){if(el.hasPointerCapture(pointer))el.releasePointerCapture(pointer);pointer=null;record.release(normal);}},
    destroy:()=>{if(pointer!==null&&el.hasPointerCapture(pointer))el.releasePointerCapture(pointer);pointer=null;el.removeEventListener('pointerdown',down);el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',up);el.removeEventListener('lostpointercapture',up);el.removeEventListener('keydown',key);voice.destroy();},
  };
}

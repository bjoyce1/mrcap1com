import { useAudioAnalyzerStore } from '@/stores/audioAnalyzerStore';

/** Signed shortest arc, including either direction across the 360 degree seam. */
export function angularDelta(from:number,to:number){return ((to-from+540)%360)-180;}
export function dragAngle(x:number,y:number,cx:number,cy:number){return Math.atan2(y-cy,x-cx)*180/Math.PI;}

export function attachVinyl(el:HTMLElement,opts:{sound:()=>boolean;feedback:(text:string)=>void;onScratch?:()=>void;reduced:boolean}){
  let rotation=0,velocity=0,last=0,time=0,pointer:number|null=null,lastNoise=0;
  const voices=new Set<AudioBufferSourceNode>(),timers:number[]=[];
  el.tabIndex=0;el.setAttribute('role','slider');el.setAttribute('aria-label','Scratch deck '+el.dataset.deck);
  el.setAttribute('aria-valuemin','0');el.setAttribute('aria-valuemax','359');
  const noise=(amount:number)=>{
    if(!opts.sound() || performance.now()-lastNoise<45)return;
    lastNoise=performance.now();opts.onScratch?.();
    const ctx=useAudioAnalyzerStore.getState().getContext();void ctx.resume().catch(()=>{});
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.09),ctx.sampleRate),data=b.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1);
    src.buffer=b;filter.type='bandpass';filter.Q.value=1.8;
    filter.frequency.setValueAtTime(600+Math.min(Math.abs(amount),40)*90,ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(230,ctx.currentTime+.085);
    gain.gain.setValueAtTime(.045,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.09);
    src.connect(filter);filter.connect(gain);gain.connect(ctx.destination);voices.add(src);
    src.onended=()=>{voices.delete(src);src.disconnect();filter.disconnect();gain.disconnect();};src.start();src.stop(ctx.currentTime+.095);
  };
  const angle=(e:PointerEvent)=>{const r=el.getBoundingClientRect();return dragAngle(e.clientX,e.clientY,r.left+r.width/2,r.top+r.height/2);};
  const change=(d:number)=>{rotation+=d;opts.feedback('Deck '+el.dataset.deck+' scratching '+(d<0?'backward':'forward'));noise(d);};
  const down=(e:PointerEvent)=>{if(pointer!==null)return;e.preventDefault();pointer=e.pointerId;last=angle(e);time=performance.now();velocity=0;el.setPointerCapture(pointer);};
  const move=(e:PointerEvent)=>{if(pointer!==e.pointerId)return;const next=angle(e),now=performance.now(),d=angularDelta(last,next);velocity=Math.max(-1.2,Math.min(1.2,d/Math.max(1,now-time)));last=next;time=now;change(d);};
  const up=(e:PointerEvent)=>{if(pointer!==e.pointerId)return;pointer=null;if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);};
  const key=(e:KeyboardEvent)=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();change(e.key==='ArrowLeft'?-22:22);velocity=e.key==='ArrowLeft'?-.4:.4;}};
  el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('lostpointercapture',up);el.addEventListener('keydown',key);
  return {frame:(dt:number)=>{if(pointer===null){rotation+=velocity*dt;velocity*=Math.exp(-dt/250);}el.setAttribute('aria-valuenow',String(Math.round((rotation%360+360)%360)));return rotation;},
    dragging:()=>pointer!==null,
    chop:()=>{noise(15);for(const delay of [110,220])timers.push(window.setTimeout(()=>noise(15),delay));},
    destroy:()=>{timers.forEach(clearTimeout);if(pointer!==null&&el.hasPointerCapture(pointer))el.releasePointerCapture(pointer);pointer=null;el.removeEventListener('pointerdown',down);el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',up);el.removeEventListener('lostpointercapture',up);el.removeEventListener('keydown',key);for(const v of voices){try{v.stop();}catch{/* ended */}}}};
}
import { ARTISTS } from './config';
import { layersFor } from './layers';
import { signatureRenderer, SIGNATURES } from './signatures';
import { casts, winningVoice, bringForward, type CrewWin } from './crew-choice';
import { mountGroove, answerDelay } from './crew-groove';
import './crew-stage.css';

type ArtistSlot = {
  seat:HTMLElement; pose:HTMLElement; picture:HTMLImageElement;
  id:string; stop:()=>void; effect?:Animation;
};
type Act = {start:()=>number; land:(key:number,i:number)=>void; finish:(key:number)=>void;
  show:(wins:readonly CrewWin[])=>void; reset:()=>void; demo:(ids:readonly string[]|null)=>void; hold:()=>()=>void;tap:(i:number,strong:boolean)=>void};
const stages = new WeakMap<Element,Act>();
function find(node:Element){
  const el=node.closest('.legends-world');
  return el?stages.get(el):undefined;
}
// Called by the shared reel runner. No access to a board, a spin request,
// credits or the next symbol. A superseded runner cannot cue a later one.
export function beginCrew(node:Element) {
  const stage=find(node), token=stage?.start()??-1;
  return {
    land:(i:number)=>stage?.land(token,i),
    finish:()=>stage?.finish(token)
  };
}
export const cheerCrew=(node:Element,wins:readonly CrewWin[])=>find(node)?.show(wins);
/** A light, local answer from the seat over one reel as a confirmed hit strikes there. It sees a reel number only. */
export const tapCrew=(node:Element,reel:number,strong=false)=>find(node)?.tap(reel,strong);
export const resetCrew=(node:Element)=>find(node)?.reset();
// Freeze the current visible cast for the wheel reaction, never replace it with a result-derived cast.
export const holdCrew=(node:Element)=>find(node)?.hold()??(()=>{});
// Preview only: the "Test all 12" demo names the six Legends it has configured, in reel order, so each one
// stands over their own reel. null returns the stage to its ordinary rotating casts. Never fed a real result.
export const setCrewDemoLineup=(node:Element,ids:readonly string[]|null)=>find(node)?.demo(ids);

export function mountCrew(root:HTMLElement){
  const host=root.querySelector<HTMLElement>('.lg-crew');
  if(!host)return ()=>{};
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let visible=true,disposed=false,serial=0,spinning=false,group=0,held=false;
  let rest=0,rotation=0,solo=0,feature=0;
  let lineup:readonly string[]|null=null;
  const canMove=()=>!held&&visible&&!document.hidden&&!motion.matches&&!root.classList.contains('reduce-motion')&&!disposed;
  const pictures=new Map<string,HTMLImageElement>();
  const names=new Map<string,string>(ARTISTS.map(a=>[a.id,a.name]));
  const add=(parent:HTMLElement,cls:string)=>{
    const el=document.createElement('span');el.className=cls;parent.append(el);return el;
  };
  const scene=add(host,'crew-panorama');
  for(let i=0;i<5;i++)add(scene,'crew-beam');
  const line=add(host,'crew-line');
  const slots:ArtistSlot[]=Array.from({length:6},(_,i)=>{
    const seat=add(line,'crew-seat');
    seat.style.setProperty('--pos',String(i));
    const stand=add(seat,'crew-stand'),pose=add(stand,'crew-pose');
    const picture=new Image();picture.alt='';picture.decoding='async';pose.append(picture);
    add(seat,'crew-foot');
    return {seat,pose,picture,id:'',stop:()=>{}};
  });
  const caption=add(host,'crew-caption');
  // Beat groove over the six seats. Its occasional accent reuses the jointed gesture; it never sees a board.
  const groove=mountGroove(host,canMove,(i,ms)=>gesture(slots[i],ms));
  const load=(id:string)=>{
    let img=pictures.get(id);
    if(!img){
      const src=layersFor(id)?.char;
      if(!src)return;
      img=new Image();img.decoding='async';img.src=src;
      pictures.set(id,img);
      void img.decode().catch(()=>{if(!img?.naturalWidth)pictures.delete(id)});
    }
    return img;
  };
  function place(slot:ArtistSlot,id:string){
    if(slot.id===id)return;
    const pic=load(id);if(!pic)return;
    slot.stop();slot.id=id;
    slot.seat.dataset.voice=id;
    slot.seat.style.setProperty('--voice',SIGNATURES[id]?.color??'#ffc75a');
    // Keep the last decoded picture until its successor has arrived.
    const put=()=>{
      if(disposed||slot.id!==id||!pic.naturalWidth)return;
      slot.picture.src=pic.src;
      slot.picture.dataset.voice=id;
      slot.seat.classList.add('has-art');
    };
    if(pic.complete&&pic.naturalWidth)put();
    else void pic.decode().then(put).catch(()=>{});
  }
  function assemble(which:number,entrance=false){
    group=which;
    slots.forEach((slot,i)=>{
      place(slot,(lineup??casts[which])[i]);
      if(entrance&&canMove())bump(slot,'enter',i*46);
    });
  }
  // Only the transparent figure is shown. The same rig that drives wins
  // supplies the individual head, wrist, shoulder, jewellery and hat passes.
  function gesture(slot:ArtistSlot,ms:number,delay=0){
    slot.stop();
    if(!canMove())return;
    const id=slot.id,src=load(id);
    if(!src||!SIGNATURES[id])return;
    let frame=0,done=false,fig:HTMLCanvasElement|undefined;
    const end=()=>{
      done=true;cancelAnimationFrame(frame);
      fig?.remove();slot.pose.classList.remove('acting');
    };
    slot.stop=end;
    const t0=performance.now()+delay;
    const start=()=>{
      if(done||slot.id!==id||!canMove()||!src.naturalWidth)return;
      try{
        // No card, sky or caption textures are needed for a silhouette.
        const rig=signatureRenderer(id,{char:src,rest:src,bg:src,plate:src},host!.clientWidth<550?176:312);
        fig=rig.relief.querySelector<HTMLCanvasElement>('.sp-figure')??undefined;
        if(!fig)return;
        fig.className='crew-joints';
        let last=0;
        function render(now:number){
          if(done||!canMove()||id!==slot.id||!fig||now>=t0+ms){end();return}
          if(now>t0&&now-last>28){
            last=now;
            try{
              rig.render(Math.max(.001,Math.min(.999,(now-t0)/ms)));
              if(fig.parentNode!==slot.pose){slot.pose.append(fig);slot.pose.classList.add('acting')}
            }catch{end();return}
          }
          frame=requestAnimationFrame(render);
        }
        frame=requestAnimationFrame(render);
      }catch{end()}
    };
    if(src.complete&&src.naturalWidth)start();
    else void src.decode().then(start).catch(end);
  }
  function bump(slot:ArtistSlot,kind:'land'|'enter'|'start'|'solo'|'answer',delay=0){
    slot.effect?.cancel();
    if(!canMove()||!slot.pose.animate)return;
    const win=kind==='solo',enter=kind==='enter';
    const sign=Number(slot.seat.style.getPropertyValue('--pos'))<3?1:-1;
    const up=win?5.3:kind==='land'?4.6:kind==='start'?2.8:3.7;
    const peak=win?1.11:kind==='land'?1.07:1.045;
    const turn=sign*(win?9:4);
    const pose=(lift:number,scale:number,yaw:number)=>'perspective(660px) translateY('+(-lift)+'%) rotateY('+yaw+'deg) scale('+scale+')';
    slot.effect=slot.pose.animate([
      {transform:pose(enter?-15:0,enter?.92:1,0),opacity:enter?0:1,offset:0},
      {transform:pose(-1.8,.984,-turn*.4),opacity:1,offset:.145},
      {transform:pose(up,peak,turn),offset:.34},
      {transform:pose(up*.53,1+(peak-1)*.72,-turn*.2),offset:.57},
      {transform:pose(.3,1.009,.5),offset:.89},
      {transform:pose(0,1,0),offset:1},
    ],{duration:win?1650:kind==='land'?520:690,delay,fill:'backwards',easing:'cubic-bezier(.24,.68,.38,1)'});
  }
  function clean(){
    clearTimeout(rest);clearTimeout(feature);
    host!.classList.remove('on-mix','on-hit','on-solo');
    caption.textContent='';
    groove.clear();
    for(const slot of slots){
      slot.stop();slot.effect?.cancel();
      slot.seat.classList.remove('solo','landed');
    }
  }
  function idle(){
    clearTimeout(rotation);
    if(!canMove()||spinning)return;
    rotation=window.setTimeout(()=>{
      if(!canMove()||spinning)return;
      solo++;
      // The groove supplies the idle accents now; this timer only rotates the two casts.
      if(solo%3===0&&!lineup){for(const s of slots)s.stop();assemble(1-group,true)}
      idle();
    },4700);
  }
  const act:Act={
    // Composes with the seat's own pose and groove: it moves the stand with `translate` and never cancels a gesture.
    tap(i,strong){
      const s=slots[i];
      if(disposed||!s||!canMove())return;
      const stand=s.pose.parentElement;
      if(!stand?.animate)return;
      const lift=strong?'-6%':'-3.4%';
      stand.animate([{translate:'0 0',filter:'brightness(1)'},{translate:'0 1.2%',filter:'brightness(1)',offset:.16},{translate:'0 '+lift,filter:'brightness('+(strong?1.3:1.2)+')',offset:.46},{translate:'0 0',filter:'brightness(1)'}],{duration:strong?460:330,easing:'cubic-bezier(.3,.7,.35,1)'});
    },
    hold(){held=true;clearTimeout(rotation);clean();return ()=>{held=false;if(!disposed)idle();};},
    start(){
      if(disposed)return -1;
      clearTimeout(rotation);clean();assemble(group);spinning=true;
      host!.classList.add('on-mix');
      slots.forEach((s,i)=>bump(s,'start',46*i));
      return ++serial;
    },
    land(key,i){
      if(disposed||key!==serial||!spinning||!slots[i])return;
      const s=slots[i];s.seat.classList.add('landed');
      bump(s,'land');gesture(s,740);
    },
    finish(key){
      if(disposed||key!==serial||!spinning)return;
      spinning=false;
      rest=window.setTimeout(()=>{clean();idle()},820);
    },
    show(wins){
      if(disposed||!wins.length)return;
      clearTimeout(rotation);clearTimeout(rest);clearTimeout(feature);spinning=false;
      const lead=winningVoice(wins);
      const {index,cast}=bringForward(slots.map(s=>s.id),lead??'');
      host!.classList.remove('on-mix');host!.classList.add('on-hit');
      host!.classList.toggle('on-solo',index>=0);
      caption.textContent=lead?names.get(lead)??'':'';
      // One call and response per confirmed show, after the winner is chosen. Group wins have no lead.
      if(index>=0)groove.hit(index);
      slots.forEach((s,i)=>{
        s.stop();s.seat.classList.remove('landed');
        s.seat.classList.toggle('solo',i===index);
        if(i===index){
          place(s,cast[i]);bump(s,'solo');gesture(s,1690,52);
        }else if(index<0){
          bump(s,'answer',80+Math.abs(2.5-i)*72);
          gesture(s,1180,i*84);
        }else{
          // Artist win: the groove leans and bounces these five inward, so no extra bump; each answers in turn.
          gesture(s,1200,answerDelay(Math.abs(index-i)));
        }
      });
      feature=window.setTimeout(()=>{clean();idle()},2210);
    },
    reset(){serial++;spinning=false;clean();idle()},
    demo(ids){
      if(disposed)return;
      const next=ids&&ids.length===6&&new Set(ids).size===6&&ids.every(id=>names.has(id)&&layersFor(id))?[...ids]:null;
      if(!next&&!lineup)return;
      lineup=next;
      for(const s of slots)s.stop();
      assemble(group);
    }
  };
  stages.set(root,act);
  assemble(0);
  for(const id of casts[1])load(id);
  function attention(){
    if(!canMove()){
      clearTimeout(rotation);
      for(const s of slots){s.stop();s.effect?.cancel()}
    }else if(!spinning)idle();
    groove.sync();
  }
  const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;attention()});
  io.observe(host);
  let reduced=root.classList.contains('reduce-motion');
  const change=new MutationObserver(()=>{
    const now=root.classList.contains('reduce-motion');
    if(now!==reduced){reduced=now;attention()}
  });
  change.observe(root,{attributes:true,attributeFilter:['class']});
  motion.addEventListener('change',attention);
  document.addEventListener('visibilitychange',attention);
  idle();
  return ()=>{
    disposed=true;serial++;stages.delete(root);clean();groove.destroy();clearTimeout(rotation);
    io.disconnect();change.disconnect();motion.removeEventListener('change',attention);
    document.removeEventListener('visibilitychange',attention);
    host.replaceChildren();pictures.clear();
  };
}

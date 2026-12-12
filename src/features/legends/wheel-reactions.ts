import { drawScared, hasFace } from './scare-face';
import { holdCrew } from './crew-stage';
/** Decoded, on-screen portraits only. Preparing this never hides anything; attach only after the canvas is painted. */
export async function prepareReactions(root:HTMLElement,board:HTMLElement){
  const release=holdCrew(root),items:{host:HTMLElement;canvas:HTMLCanvasElement;image:HTMLImageElement;id:string;crew:boolean}[]=[];
  board.querySelectorAll<HTMLElement>('.reels [data-cell][data-symbol]').forEach(tile=>{
    const id=tile.dataset.symbol!,image=tile.querySelector<HTMLImageElement>(':scope>img');
    if(hasFace(id)&&image?.complete&&image.naturalWidth)items.push({host:tile,canvas:document.createElement('canvas'),image,id,crew:false});
  });
  root.querySelectorAll<HTMLElement>('.crew-seat').forEach(seat=>{
    const id=seat.dataset.voice!,host=seat.querySelector<HTMLElement>('.crew-pose'),image=host?.querySelector<HTMLImageElement>('img');
    if(host&&hasFace(id)&&image?.complete&&image.naturalWidth)items.push({host,canvas:document.createElement('canvas'),image,id,crew:true});
  });
  for(const item of items){
    const {canvas,image,host,crew}=item;canvas.width=canvas.height=crew?360:256;
    canvas.className='bw-face';canvas.setAttribute('aria-hidden','true');canvas.dataset.face=item.id;
    if(crew)canvas.style.maskImage=getComputedStyle(image).maskImage;
    drawScared(canvas.getContext('2d')!,image,item.id,0);host.append(canvas);host.classList.add('bw-reacting');
  }
  let disposed=false;
  return {
    draw(k:number){if(disposed)return;for(const {canvas,image,id,crew} of items){drawScared(canvas.getContext('2d')!,image,id,k);if(crew)canvas.style.transform=`translateY(${-k*3}%) rotate(${-k*2}deg) scale(${1-k*.025})`;}},
    count:items.length,
    destroy(){if(disposed)return;disposed=true;for(const {host,canvas}of items){canvas.remove();host.classList.remove('bw-reacting');}release();}
  };
}

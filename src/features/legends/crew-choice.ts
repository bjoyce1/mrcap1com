// A stage slot is a position for an artist, never a predicted reel outcome.
export const casts = [
  ['k-water','point-blank','mr-cap','k-rino','cl-che','klondike-kat'],
  ['rapper-k','ganxsta-nip','dope-e','psk-13','murder-one','komodo-dbx'],
] as const;
const ids = new Set<string>(casts.flat());
export type CrewWin = {type:string; symbol?:string; xp?:number};
export function winningVoice(wins:readonly CrewWin[]){
  let best: CrewWin|undefined;
  for(const w of wins){
    if(!w.symbol||!ids.has(w.symbol))continue;
    if(!best || (w.type==='sweep' && best.type!=='sweep') ||
      ((w.type==='sweep')===(best.type==='sweep') && (w.xp??0)>(best.xp??0))) best=w;
  }
  return best?.symbol;
}
export function bringForward(current:readonly string[],id:string){
  const cast = [...current];
  if(!ids.has(id))return {cast,index:-1};
  const index=cast.indexOf(id);
  if(index!==-1)return {cast,index};
  const center=casts[0].some(s=>s===id)?2:3;
  cast[center]=id;
  return {cast,index:center};
}

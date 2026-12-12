import { PAYLINES } from './config';
/** Provisional presentation rule. Never alters the engine, probabilities or credited rewards. */
export const WHEEL_MIN_RECORDS = 4;
export type WheelWin = {type:string;symbol?:string;payline?:number;cells:readonly string[]};
export type WheelHit = {payline:number;cells:string[]};
export function wheelHit(board:readonly (readonly string[])[],wins:readonly WheelWin[]):WheelHit|null {
  for(const win of wins){
    if(win.type!=='line'||win.symbol!=='vinyl'||!Number.isInteger(win.payline))continue;
    const path=PAYLINES[win.payline!-1];
    if(!path)continue;
    const seen=new Set(win.cells);
    // Only the evaluated, contiguous run from reel one. A forged scattered cell list is not a payline.
    let run=0;const actual:string[]=[];
    for(let col=0;col<6;col++){
      const row=path[col],id=board[col]?.[row],key=col+':'+row;
      if(!seen.has(key)||!['vinyl','wild','double-wild'].includes(id))break;
      run++;if(id==='vinyl')actual.push(key);
    }
    if(run>=WHEEL_MIN_RECORDS&&actual.length>=WHEEL_MIN_RECORDS)return {payline:win.payline!,cells:actual};
  }
  return null;
}
export type WheelTicket = Readonly<{spinId:string;hit:WheelHit;mode:'test'|'confirmed-demo';rewardMode:'demo-only'}>;
/** One claim per freshly settled result. Recovered responses, history and repaint never earn a presentation ticket.
 * No client ticket is a real award. Commissioning rewards requires a server-issued, once-consumable award and a
 * server credit transaction; this draft deliberately has neither and cannot write account XP or spins. */
export class WheelClaims {
  private seen = new Set<string>();
  claim(spinId:string,board:readonly (readonly string[])[],wins:readonly WheelWin[],source:'test'|'confirmed'|'replay'|'history'|'paint'):WheelTicket|null{
    if(!spinId||!['test','confirmed'].includes(source)||this.seen.has(spinId))return null;
    const hit=wheelHit(board,wins);if(!hit)return null;
    this.seen.add(spinId);
    return Object.freeze({spinId,hit,mode:source==='test'?'test':'confirmed-demo',rewardMode:'demo-only'});
  }
}

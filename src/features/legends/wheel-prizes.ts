import { WHEEL_WEDGES, type Wedge } from '../../../supabase/functions/_shared/legends/bonus-play';
/** The wedges painted on the wheel, shared with the server. A demo spin only shows one; a won wheel shows the server's. */
export const DEMO_WEDGES = WHEEL_WEDGES;
export type DemoPrize = Wedge;
export const WEDGE_ANGLE = 360/DEMO_WEDGES.length;
export const prizeLabel=(p:DemoPrize)=>p.amount+' '+(p.kind==='xp'?'XP':p.amount===1?'SPIN':'SPINS');
export const pickWedge=(seed:number)=>((Math.trunc(seed)%DEMO_WEDGES.length)+DEMO_WEDGES.length)%DEMO_WEDGES.length;
/** Wedge zero is centred at noon. Always end on a centre, not on a boundary. */
export const landingAngle=(index:number,turns=6)=>turns*360-pickWedge(index)*WEDGE_ANGLE;
export const wedgeAtPointer=(rotation:number)=>pickWedge(Math.round(-rotation/WEDGE_ANGLE));
export type DemoTotals={xp:number;spins:number};
export const addDemoPrize=(totals:DemoTotals,prize:DemoPrize):DemoTotals=>({...totals,[prize.kind]:totals[prize.kind]+prize.amount});
// Visit-only so demonstrations cannot look like a persistent account balance.
let totals:DemoTotals={xp:0,spins:0};
const receipts=new Set<string>();
export function recordDemoPrize(ticket:string,index:number):DemoTotals{
  if(!receipts.has(ticket)){receipts.add(ticket);totals=addDemoPrize(totals,DEMO_WEDGES[pickWedge(index)]);}
  return {...totals};
}

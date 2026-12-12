/** Provisional, equal-size display wedges. These are NOT account entitlements or a production payout table. */
export const DEMO_WEDGES = Object.freeze([
  {kind:'xp',amount:100},{kind:'spins',amount:1},{kind:'xp',amount:250},{kind:'spins',amount:3},
  {kind:'xp',amount:100},{kind:'spins',amount:1},{kind:'xp',amount:500},{kind:'spins',amount:5},
] as const);
export type DemoPrize = typeof DEMO_WEDGES[number];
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

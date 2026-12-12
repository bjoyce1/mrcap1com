import {describe,expect,it} from 'vitest';
import {evaluateBoard} from './engine';
import {PAYLINES, ARTISTS} from './config';
import {wheelPreviewOutcome, vinylPreviewOutcome} from './signature-fixtures';
import {WheelClaims,wheelHit} from './wheel-rule';
import {DEMO_WEDGES,landingAngle,wedgeAtPointer,addDemoPrize,recordDemoPrize} from './wheel-prizes';
import {FACES,facePlan} from './scare-face';
import {isLegendsReviewHost} from './review-host';
const blank=()=>Array.from({length:6},()=>['mic','houston','tape']);
const row=(ids:string[])=>{const b=blank();ids.forEach((id,i)=>b[i][1]=id);return {board:b,...evaluateBoard(b)};};

describe('provisional Breakthrough Wheel eligibility',()=>{
  it('accepts four real vinyls on one evaluated winning line',()=>{
    const o=vinylPreviewOutcome();expect(wheelHit(o.board,o.wins)).toEqual({payline:1,cells:['0:1','1:1','2:1','3:1']});
  });
  it('rejects three vinyls even with enough wild substitutions for a six-cell win',()=>{
    const o=row(['vinyl','wild','vinyl','double-wild','vinyl','wild']);
    expect(o.wins.some(w=>w.type==='line'&&w.count===6)).toBe(true);expect(wheelHit(o.board,o.wins)).toBeNull();
  });
  it('allows wilds on the rest of a winning line only when four actual records are present',()=>{
    const o=row(['wild','vinyl','vinyl','double-wild','vinyl','vinyl']);expect(wheelHit(o.board,o.wins)?.cells).toEqual(['1:1','2:1','4:1','5:1']);
  });
  it('does not pool records on scattered cells or different winning lines',()=>{
    const b=blank();['0:0','1:2','3:0','5:2'].forEach(k=>{const [c,r]=k.split(':').map(Number);b[c][r]='vinyl';});
    expect(wheelHit(b,evaluateBoard(b).wins)).toBeNull();
    const o=row(['vinyl','vinyl','vinyl','houston','vinyl','vinyl']);expect(wheelHit(o.board,o.wins)).toBeNull();
  });
  it('ignores a cell list from the wrong line and vertical records',()=>{
    const o=vinylPreviewOutcome();expect(wheelHit(o.board,[{type:'line',symbol:'vinyl',payline:2,cells:['0:1','1:1','2:1','3:1']}])).toBeNull();
    expect(wheelHit(o.board,[{type:'vertical',symbol:'vinyl',cells:['0:0','0:1','0:2']}])).toBeNull();
  });
  it('issues only one ticket per spin despite several qualifying lines',()=>{
    const board=Array.from({length:6},()=>['vinyl','vinyl','vinyl']),wins=evaluateBoard(board).wins,claims=new WheelClaims();
    expect(wins.filter(w=>w.type==='line').length).toBe(PAYLINES.length);
    expect(claims.claim('confirmed-1',board,wins,'confirmed')?.rewardMode).toBe('demo-only');
    expect(claims.claim('confirmed-1',board,wins,'confirmed')).toBeNull();
  });
  it.each(['replay','paint','history'] as const)('never triggers from %s',source=>{
    const o=wheelPreviewOutcome();expect(new WheelClaims().claim('same',o.board,o.wins,source)).toBeNull();
  });
  it('test and confirmed result paths share eligibility without modifying their results',()=>{
    const o=wheelPreviewOutcome(),before=JSON.stringify(o),claims=new WheelClaims();
    expect(claims.claim('test',o.board,o.wins,'test')?.mode).toBe('test');
    expect(claims.claim('real-result-fixture',o.board,o.wins,'confirmed')?.mode).toBe('confirmed-demo');
    expect(JSON.stringify(o)).toBe(before);
  });
});
describe('demonstration prize ledger and physical pointer',()=>{
  it('lands every wedge exactly under the pointer after six turns',()=>{
    for(let i=0;i<DEMO_WEDGES.length;i++)expect(wedgeAtPointer(landingAngle(i))).toBe(i);
  });
  it('keeps test spin and XP totals separate and non-mutating',()=>{
    const t={xp:0,spins:0};expect(addDemoPrize(t,{kind:'spins',amount:3})).toEqual({xp:0,spins:3});expect(t).toEqual({xp:0,spins:0});
    expect(addDemoPrize(t,{kind:'xp',amount:500})).toEqual({xp:500,spins:0});
  });
  it('cannot add a demo prize twice when skip or a double tap repeats the result',()=>{
    const first=recordDemoPrize('unit-demo-only',3);expect(recordDemoPrize('unit-demo-only',7)).toEqual(first);
  });
});
describe('review-only controls and source portrait anchors',()=>{
  it.each(['mrcap1.com','www.mrcap1.com','mrcap1com.lovable.app','id-preview--another-project.lovable.app','id-preview-5--7f352d5d-72a0-4b6c-adeb-d26f44fc0b6c.lovable.app.evil.com'])('does not expose test controls at %s',host=>expect(isLegendsReviewHost(host)).toBe(false));
  it.each(['id-preview--7f352d5d-72a0-4b6c-adeb-d26f44fc0b6c.lovable.app','id-preview-5--7f352d5d-72a0-4b6c-adeb-d26f44fc0b6c.lovable.app','id-preview-abc123--7f352d5d-72a0-4b6c-adeb-d26f44fc0b6c.lovable.app'])('permits project preview %s',host=>expect(isLegendsReviewHost(host)).toBe(true));
  it('uses separate measured eye, mouth and tilt anchors for all 12 approved portraits',()=>{
    expect(Object.keys(FACES).sort()).toEqual(ARTISTS.map(a=>a.id).sort());
    expect(new Set(Object.values(FACES).map(f=>JSON.stringify([f.eyes,f.mouth,f.tilt]))).size).toBe(12);
    for(const f of Object.values(FACES)){const p=facePlan(f,512);expect(p.open).toBeGreaterThan(0);expect(p.open).toBeLessThan(p.jaw);expect(p.mouth[1]).toBeGreaterThan(Math.max(...p.eyes.map(e=>e[1])));}
    expect(FACES['k-rino'].cover).toBe('shades');
  });
});

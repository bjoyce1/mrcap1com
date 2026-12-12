import { describe, expect, it } from 'vitest';
import { ARTISTS, XP_TABLE } from './config';
import { validateBoard } from './engine';
import { trunkBonus } from './trunk-show';
import { shuffleTapes } from './pop-trunk';
import { sweepTease } from './fx';
import { previewBoard, previewOutcome, screwPreviewOutcome, trunkPreviewOutcome } from './signature-fixtures';

describe('Preview winning spins', () => {
  it('DJ Screw uses 1500 normally evaluated preview XP and no 713 bonus',()=>{
    const result=screwPreviewOutcome();
    expect(validateBoard(result.board)).toBe(true);
    expect(result.xp).toBe(1500);
    expect(result.board.every(col=>col[1]==='vinyl')).toBe(true);
    expect(result.wins.map(w=>w.type)).toEqual(['line','line']);
    expect(result.board.flat()).not.toContain('bonus');
  });
  it('713 Pop the Trunk uses the supplied board with exactly one 300 XP bonus',()=>{
    const result=trunkPreviewOutcome();
    expect(result.board).toEqual([["mic","bonus","tape"],["mixer","vinyl","headphones"],["legend","vinyl","houston"],["tape","bonus","speakers"],["mic","vinyl","headphones"],["speakers","bonus","mixer"]]);
    expect(validateBoard(result.board)).toBe(true);
    expect(result.wins).toEqual([{type:'bonus',count:3,xp:XP_TABLE.bonus,cells:['0:1','3:1','5:1']}]);
    expect(result.xp).toBe(300);
    expect(trunkBonus(result.wins)).toBe(result.wins[0]);
  });
  it('the trunk scene opens only for a confirmed bonus of three or more 713s',()=>{
    expect(trunkBonus(screwPreviewOutcome().wins)).toBeUndefined();
    expect(trunkBonus([{type:'bonus',count:2,xp:300}])).toBeUndefined();
    expect(trunkBonus([{type:'line',count:6,xp:750},{type:'bonus',count:4,xp:300}])?.count).toBe(4);
  });
  it('the tape rack always holds three matching pairs',()=>{
    for(const r of [0,.31,.77,.999])expect(shuffleTapes(()=>r).sort()).toEqual([0,0,1,1,2,2]);
  });
  it.each(ARTISTS.map(a => a.id))('line win for %s is one five of a kind and nothing else', id => {
    const { board, wins, xp, hitCells } = previewOutcome(id, 'line');
    expect(validateBoard(board)).toBe(true);
    expect(board.slice(0, 5).every(col => col[1] === id)).toBe(true);
    expect(board[5]).not.toContain(id);
    expect(wins).toHaveLength(1);
    expect(wins[0]).toMatchObject({ type: 'line', symbol: id, count: 5, payline: 1, xp: XP_TABLE.character[5] });
    expect(xp).toBe(XP_TABLE.character[5]);
    expect([...hitCells].sort()).toEqual(['0:1', '1:1', '2:1', '3:1', '4:1']);
  });

  it.each(ARTISTS.map(a => a.id))('Legend Sweep for %s scores the sweep, Supreme and the six line', id => {
    const { board, wins, xp, hitCells } = previewOutcome(id, 'sweep');
    expect(validateBoard(board)).toBe(true);
    expect(board.every(col => col[1] === id)).toBe(true);
    expect(wins.map(w => w.type)).toEqual(['sweep', 'supreme', 'line']);
    expect(wins[0]).toMatchObject({ symbol: id, xp: XP_TABLE.sweep });
    expect(wins[2]).toMatchObject({ symbol: id, count: 6, xp: XP_TABLE.character[6] });
    expect(xp).toBe(XP_TABLE.sweep + XP_TABLE.supreme + XP_TABLE.character[6]);
    expect([...hitCells].sort()).toEqual(['0:1', '1:1', '2:1', '3:1', '4:1', '5:1']);
    expect(sweepTease(board)).toEqual({ reels: [false, false, false, false, true, true], artist: id });
  });

  it('uses only music fillers around the Legend and refuses anything that is not a Legend', () => {
    const artists = new Set(ARTISTS.map(a => a.id));
    for (const kind of ['line', 'sweep'] as const)
      expect(previewBoard('k-rino', kind).flat().filter(s => artists.has(s) && s !== 'k-rino')).toEqual([]);
    expect(() => previewBoard('wild', 'sweep')).toThrow();
  });
});

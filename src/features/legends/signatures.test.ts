import { describe, expect, it } from 'vitest';
import { ARTISTS } from './config';
import { SIGNATURES } from './signatures';
import { layersFor } from './layers';
import { hitSchedule, HIT_STEP_MS } from './hits';
import { TILE_GESTURE_MS } from './signature-player';

describe('Artist signatures', () => {
  it('has one individually authored move for each of the current portraits', () => {
    expect(Object.keys(SIGNATURES).sort()).toEqual(ARTISTS.map(a => a.id).sort());
    expect(new Set(Object.values(SIGNATURES).map(a => a.title)).size).toBe(ARTISTS.length);
    for (const {id} of ARTISTS) {
      expect(layersFor(id)).toBeTruthy();
      expect(SIGNATURES[id].parts.length).toBeGreaterThan(0);
    }
  });
  it('leaves a hold after the last gesture and staggers each artist stack bottom up', () => {
    const wins = [
      {type:'unity', xp:500, cells:ARTISTS.slice(0,6).map((_,i)=>i+':1')},
      {type:'vertical',symbol:'mr-cap', xp:250, cells:['2:0','2:1','2:2']},
    ];
    const [unity, stack] = hitSchedule(wins);
    expect(unity.cells[5].delay + TILE_GESTURE_MS).toBeLessThan(HIT_STEP_MS);
    expect(stack.cells.map(c=>c.delay)).toEqual([180,90,0]);
    expect(wins[1].cells).toEqual(['2:0','2:1','2:2']);
  });
});

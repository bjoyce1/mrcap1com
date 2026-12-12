import { describe, expect, it } from 'vitest';
import { trunkBeatHits, trunkBeatQuarter } from './trunk-beat';
import { introHits } from './trunk-sound';

describe('713 trunk speaker kicks', () => {
  it('kick the speakers only on the bass notes of each tape, in order, inside one loop', () => {
    expect(trunkBeatHits(0).map(h => +h.delay.toFixed(3))).toEqual([.04, .64, 1.04, 1.64, 1.962, 2.24, 2.84]);
    for (const track of [0, 1, 2]) {
      const hits = trunkBeatHits(track), loop = trunkBeatQuarter(track) * 8;
      expect(hits.length).toBeGreaterThan(5);
      hits.forEach((h, i) => {
        expect(h.power).toBeGreaterThan(.5);
        expect(h.delay).toBeLessThan(loop + .04);
        if (i) expect(h.delay).toBeGreaterThan(hits[i - 1].delay);
      });
    }
  });
  it('the intro bar is one short syncopated bar of bass hits', () => {
    const hits = introHits();
    expect(hits).toHaveLength(6);
    expect(hits[0].delay).toBeCloseTo(.04);
    expect(hits[hits.length - 1].delay).toBeLessThan(1.7);
    // Not every hit lands on a quarter note.
    expect(hits.some(h => Math.round((h.delay - .04) / .105) % 4 !== 0)).toBe(true);
  });
});

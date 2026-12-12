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

import { bassHits } from './trunk-song';
describe('713 trunk song speakers', () => {
  it('finds the kicks of a recording and ignores steady bass and treble', () => {
    const rate = 22050, data = new Float32Array(rate * 4), kicks = [.5, 1.25, 2, 3.1];
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      data[i] = .08 * Math.sin(2 * Math.PI * 55 * t) + .3 * Math.sin(2 * Math.PI * 3000 * t); // drone and hats
      for (const k of kicks) if (t >= k && t < k + .25) data[i] += .8 * Math.exp(-14 * (t - k)) * Math.sin(2 * Math.PI * 60 * (t - k));
    }
    const hits = bassHits([data], rate);
    expect(hits).toHaveLength(kicks.length);
    hits.forEach((h, i) => { expect(Math.abs(h.delay - kicks[i])).toBeLessThan(.04); expect(h.power).toBeGreaterThan(.6); expect(h.power).toBeLessThanOrEqual(1.15); });
    expect(bassHits([new Float32Array(rate)], rate)).toEqual([]);
  });
  it('never reads past the 30 second preview', () => {
    const rate = 8000, data = new Float32Array(rate * 33);
    for (const k of [10, 29, 31, 32]) for (let i = 0; i < rate * .2; i++) data[k * rate + i] = .9 * Math.exp(-14 * i / rate) * Math.sin(2 * Math.PI * 60 * i / rate);
    expect(bassHits([data], rate).map(h => Math.round(h.delay))).toEqual([10, 29]);
  });
});

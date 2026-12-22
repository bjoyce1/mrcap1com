import { describe, expect, it } from 'vitest';
import { MIN_SPIN_GAP_MS, autoAllowance, autoStops } from './auto-spin';
import { FAST_BEAT_MS, contactTimes } from './reel-motion';
import type { Balance } from './balance';

const balance = (welcomeLeft: number, dailyLeft: number, paid = 0) => ({ welcomeLeft, dailyLeft, paid, paidSpins: paid, paidLeft: paid } as unknown as Balance);

describe('auto spin', () => {
  it('counts free spins and never paid ones', () => {
    expect(autoAllowance(balance(10, 20))).toBe(30);
    expect(autoAllowance(balance(0, 0, 500))).toBe(0);
  });
  it('stops when free spins run out, even with paid spins left', () => {
    expect(autoStops([], balance(0, 0, 500))).toBe(true);
    expect(autoStops([], balance(0, 1))).toBe(false);
  });
  it.each(['sweep', 'bonus'])('stops for a %s', type => expect(autoStops([{ type }], balance(5, 5))).toBe(true));
  it('carries on through everyday wins', () => expect(autoStops([{ type: 'supreme' }, { type: 'unity' }], balance(5, 5))).toBe(false));
  it('waits longer than the server limit of 1.2 seconds', () => expect(MIN_SPIN_GAP_MS).toBeGreaterThan(1200));
});

describe('fast reels', () => {
  it('land in the same order, sooner, and still make one reel wait', () => {
    const plain = contactTimes(), fast = contactTimes([], true);
    expect(fast).toHaveLength(6);
    fast.forEach((t, i) => { expect(t).toBeLessThan(plain[i]); if (i) expect(t - fast[i - 1]).toBe(FAST_BEAT_MS); });
    expect(contactTimes([false, false, 'sweep'], true)[2]).toBeGreaterThan(fast[2]);
  });
});

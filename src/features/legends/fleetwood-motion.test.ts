import { describe, expect, it } from 'vitest';
import { fleetwoodMotion, showTimes } from './fleetwood-motion';

describe('713 Fleetwood timeline', () => {
  it('keeps the owner cue times in order', () => {
    expect(showTimes).toEqual({ roll: 0, lock: 2.34, latch: 3.01, drop: 4.09, answer: 4.57, ready: 5.05 });
  });
  it('cuts to the rear shot at the brake cue', () => {
    expect(fleetwoodMotion(showTimes.lock - .01, 0, 0, 2, false).isHero).toBe(true);
    expect(fleetwoodMotion(showTimes.lock, 0, 0, 2, false).isHero).toBe(false);
  });
  it('keeps the lid shut until the latch and has it open for the drop', () => {
    expect(fleetwoodMotion(showTimes.latch, 0, 0, 2, false).opening).toBe(0);
    const drop = fleetwoodMotion(showTimes.drop, 0, 0, 2, false);
    expect(drop.opening + drop.latch).toBeGreaterThan(.97);
    expect(drop.opening).toBeLessThanOrEqual(1.001);
  });
  it('shows the finished scene at once with reduced motion', () => {
    const still = fleetwoodMotion(0, 1, 1, .46, true);
    expect(still).toMatchObject({ isHero: false, hit: 0, latch: 0, jolt: 0, brake: 0 });
    expect(still.opening).toBeCloseTo(1, 2);
  });
});

import { describe, expect, it } from 'vitest';
import { DRIVE_IN, roadMotion } from './fleetwood-drive';

describe('713 drive-in', () => {
  it('starts a full run away and rolls at steady speed until the brakes at .86 s', () => {
    expect(roadMotion(0).remaining).toBeCloseTo(1792, 3);
    expect(roadMotion(.5).speed).toBeCloseTo(roadMotion(.86).speed, 6);
    expect(roadMotion(.86).accel).toBe(0);
    expect(roadMotion(1.2).accel).toBeGreaterThan(0);
  });
  it('stands still on its mark from 2.64 s, before the cut to the parked shots', () => {
    for (const t of [2.64, 2.8, DRIVE_IN]) {
      const m = roadMotion(t);
      expect(m.speed).toBe(0);
      expect(Math.abs(m.remaining)).toBeLessThan(1e-6);
    }
    expect(DRIVE_IN).toBe(2.94);
  });
  it('never rolls backwards', () => {
    for (let t = 0; t < DRIVE_IN; t += .02) expect(roadMotion(t + .02).remaining).toBeLessThanOrEqual(roadMotion(t).remaining + 1e-9);
  });
});

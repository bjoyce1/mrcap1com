import { describe, expect, it } from 'vitest';
import { BRAKE_AT, CRUISE, DRIVE_IN, REST_AT, TIRE, rideAt, roadMotion, screenOffset } from './road-motion';
import { showTimes } from './fleetwood-motion';

const STEP = 1 / 240;
describe('713 arrival', () => {
  it('cruises, brakes across the cut and stands still before the trunk shot', () => {
    expect(roadMotion(1).speed).toBe(CRUISE);
    expect(roadMotion(DRIVE_IN).speed).toBeGreaterThan(CRUISE * .5);
    expect(roadMotion(REST_AT).speed).toBe(0);
    expect(REST_AT).toBeGreaterThan(DRIVE_IN); expect(REST_AT).toBeLessThan(DRIVE_IN + showTimes.lock);
  });
  it('never rolls backwards and never jumps in speed', () => {
    for (let t = 0; t < REST_AT + 1; t += STEP) {
      const a = roadMotion(t), b = roadMotion(t + STEP);
      expect(b.travel).toBeGreaterThanOrEqual(a.travel - 1e-9);
      expect(Math.abs(b.speed - a.speed)).toBeLessThan(5);
    }
  });
  it('covers exactly the distance its speed adds up to, and turns the wheels by it', () => {
    let sum = 0; for (let t = 0; t < REST_AT; t += STEP) sum += roadMotion(t + STEP / 2).speed * STEP;
    const end = roadMotion(REST_AT + 2);
    expect(Math.abs(end.travel - sum)).toBeLessThan(8);
    expect(end.radians).toBeCloseTo(end.travel / TIRE, 9);
    expect(end.radians).toBeGreaterThan(6 * Math.PI);
  });
  it('drives into frame at road speed from fully outside it', () => {
    for (const distance of [1792, 2300]) {
      expect(screenOffset(0, distance)).toBeCloseTo(distance, 6);
      expect((screenOffset(0, distance) - screenOffset(.1, distance)) / .1).toBeCloseTo(CRUISE, 3);
      expect(Math.abs(screenOffset(2.4, distance))).toBeLessThan(80);
    }
  });
  it('dips the nose under braking, rocks back once stopped and comes to rest', () => {
    expect(rideAt(DRIVE_IN).pitch).toBeGreaterThan(.012);
    let low = 1; for (let t = REST_AT; t < REST_AT + .6; t += STEP) low = Math.min(low, rideAt(t).pitch);
    expect(low).toBeLessThan(-.004);
    expect(Math.abs(rideAt(DRIVE_IN + 4.8).pitch)).toBeLessThan(.0008);
  });
});

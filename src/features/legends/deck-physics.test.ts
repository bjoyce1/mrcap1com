import { describe, expect, it } from 'vitest';
import { createPlatter, createRecord, needleHeight, songRide } from './deck-physics';

const DT = 1 / 120;
describe('Screw Time turntable', () => {
  it('winds the platter up through the motor instead of snapping to speed', () => {
    const p = createPlatter(); p.advance(DT, 33.33); expect(p.rpm).toBeLessThan(1);
    for (let t = 0; t < 1; t += DT) p.advance(DT, 33.33); expect(p.rpm).toBeCloseTo(33.33, 5);
    for (let t = 0; t < 1; t += DT) p.advance(DT, 0); expect(p.rpm).toBe(0);
  });
  it('leaves an untouched record exactly on the show clock', () => {
    const r = createRecord(); for (let i = 1; i <= 200; i++) r.advance(DT, i * 1.5); expect(r.angle).toBeCloseTo(300, 9);
  });
  it('stops under a hand while the platter keeps turning, then is dragged back up to speed', () => {
    const r = createRecord(), p = createPlatter(); let at = 0;
    const go = (s: number) => { for (let t = 0; t < s; t += DT) { at += 200 * DT; r.advance(DT, at); p.advance(DT, 33.33, r.held ? 1 : 0); } };
    go(.6); r.grab(); go(.3); expect(Math.abs(r.speed)).toBeLessThan(1); expect(p.rpm).toBeGreaterThan(30);
    r.release(200); r.advance(DT, at += 200 * DT); expect(r.speed).toBeLessThan(60); go(.3); expect(r.speed).toBeCloseTo(200, 3);
  });
  it('keeps the speed of the hand on release, in either direction', () => {
    const r = createRecord(); r.grab(); for (let i = 0; i < 30; i++) { r.drag(-5); r.advance(DT, 0); }
    r.release(0); r.advance(DT, 0); expect(r.speed).toBeLessThan(-450); for (let i = 0; i < 120; i++) r.advance(DT, 0); expect(r.speed).toBe(0);
  });
  it('always ends with the label upright', () => {
    for (const pull of [0, -500, 137, 2222]) {
      const r = createRecord(); r.grab(); for (let i = 0; i < 80; i++) { r.drag(pull / 80); r.advance(DT, i); } r.release(0);
      for (let i = 0; i <= 100; i++) { r.advance(DT, 79 + i * 2.81); r.settle(i / 100, 360); }
      expect(Math.abs(r.angle / 360 - Math.round(r.angle / 360))).toBeLessThan(1e-6);
    }
  });
  it('sets the needle down with small hops that end in the groove', () => {
    expect(needleHeight(0)).toBe(1); expect(needleHeight(.3)).toBeCloseTo(0, 9); expect(needleHeight(.375)).toBeCloseTo(.13, 6); expect(needleHeight(1)).toBe(0);
  });
  it('makes the song follow the record and fall silent when it is held still', () => {
    expect(songRide(200, 200)).toEqual({ rate: 1, level: 1 }); expect(songRide(0, 200).level).toBe(0); expect(songRide(-200, 200).level).toBeLessThan(1);
  });
});

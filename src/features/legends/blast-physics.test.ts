import { describe, expect, it } from 'vitest';
import { STEP, coinPath, force, kickFrames, leapFrames, shout, springCurve, stepPiece, type Piece } from './blast-physics';

const piece = (over: Partial<Piece> = {}): Piece => ({ kind: 'coin', x: 0, y: 0, vx: 300, vy: -600, g: 1800, drag: .6, size: 8, rot: 0, vr: 5, age: 0, life: 2, color: '#fff', ...over });

describe('bust-out physics', () => {
  it('throws a piece up and brings it back down', () => {
    const p = piece(); let top = 0;
    for (let t = 0; t < 1; t += STEP) { stepPiece(p); top = Math.min(top, p.y); }
    expect(top).toBeLessThan(-60); expect(p.y).toBeGreaterThan(0); expect(p.x).toBeGreaterThan(150);
  });
  it('bounces lower each time and never sinks through the floor', () => {
    const p = piece({ floor: 100, vy: 0 }), peaks: number[] = []; let last = p.vy;
    for (let t = 0; t < 3; t += STEP) { stepPiece(p); expect(p.y).toBeLessThanOrEqual(100.001); if (last < 0 && p.vy >= 0) peaks.push(100 - p.y); last = p.vy; }
    expect(peaks.length).toBeGreaterThan(1);
    peaks.slice(1).forEach((h, i) => expect(h).toBeLessThan(peaks[i]));
  });
  it('springs past the mark when bouncy, not when stiff, and ends exactly on it', () => {
    expect(Math.max(...springCurve(.6))).toBeGreaterThan(1.1);
    expect(Math.max(...springCurve(0))).toBeLessThan(1.02);
    for (const b of [0, .4, .6]) { const c = springCurve(b); expect(c[0]).toBe(0); expect(c.at(-1)).toBe(1); expect(Math.abs(c.at(-2)! - 1)).toBeLessThan(.03); }
  });
  it('leaps from the tile and lands square', () => {
    const f = leapFrames({ x: -200, y: 80, scale: .25, rotate: -14 }, 60);
    expect(f[0].transform).toContain('translate3d(-200.00px,80.00px,0) scale(0.2500) rotate(-14.00deg)');
    expect(f.at(-1)!.transform).toMatch(/translate3d\(-?0\.00px,-?0\.00px,0\) scale\(1\.0000\) rotate\(-?0\.00deg\)/);
  });
  it('kicks the cabinet harder with more power, stays small, and always comes to rest', () => {
    const reach = (p: number) => Math.max(...kickFrames(p, 900).map(f => Math.abs(Number(f.transform.match(/,(-?[\d.]+)px,0/)![1]))));
    expect(reach(1)).toBeGreaterThan(reach(.3)); expect(reach(5)).toBeLessThanOrEqual(16);
    expect(kickFrames(1, 900).at(-1)!.transform).toMatch(/translate3d\(-?0\.00px,-?0\.00px,0\) rotate\(-?0\.000deg\) scale\(1\.0000\)/);
  });
  it('a coin starts at the reels and ends on the counter', () => {
    expect(coinPath([10, 20], [300, 400], 1, 0)).toEqual([10, 20]);
    expect(coinPath([10, 20], [300, 400], 1, 1)).toEqual([300, 400]);
  });
  it('says only what was really won', () => {
    expect(shout({ type: 'line', count: 5, xp: 250 })).toEqual({ text: '5 IN A ROW!', sub: '+250 XP' });
    expect(shout({ type: 'multiplier', multiplier: 3, xp: 900 })?.sub).toBe('×3 +900 XP');
    expect(shout({ type: 'sweep', xp: 25000 })).toBeNull();
    expect(force({ type: 'line', count: 6, xp: 1 })).toBeGreaterThan(force({ type: 'line', count: 3, xp: 1 }));
  });
});

import { describe, expect, it } from 'vitest';
import { createTape, knock } from './tape-physics';

const run = (t: ReturnType<typeof createTape>, seconds: number, fps = 60) => { for (let i = 0; i < Math.round(seconds * fps); i++) t.advance(1 / fps); };
describe('trunk tapes', () => {
  it('fly on gravity alone and come down in their own slot', () => {
    const t = createTape(); t.toss(-240, -300, .7, 360, 90);
    run(t, .3); expect(t.mode).toBe('air'); expect(t.y.x).toBeLessThan(0);
    run(t, 2.4); expect(t.mode).toBe('tray');
    for (const a of [t.x, t.y, t.flip, t.turn]) expect(Math.abs(a.x)).toBeLessThan(.5);
    expect(t.size.x).toBeCloseTo(1, 2);
  });
  it('turn all the way over with a small overshoot, then lie flat', () => {
    const t = createTape(); t.toss(0, -10, .05, 0, 0); run(t, 1.5); t.turnOver(true);
    let top = 0, clear = 0; for (let i = 0; i < 120; i++) { t.advance(1 / 60); top = Math.max(top, t.flip.x); clear = Math.max(clear, t.clearance()); }
    expect(top).toBeGreaterThan(182); expect(top).toBeLessThan(205); expect(clear).toBeGreaterThan(39);
    run(t, 1); expect(t.flip.x).toBeCloseTo(180, 0);
  });
  it('move the same on slow and fast screens', () => {
    const at = (fps: number) => { const t = createTape(); t.toss(-100, -200, .5, 360, 40); run(t, 1, fps); t.turnOver(true); run(t, .25, fps); return t.flip.x; };
    expect(Math.abs(at(30) - at(120))).toBeLessThan(6);
  });
  it('knock apart instead of passing through each other', () => {
    const a = createTape(), b = createTape(); for (const t of [a, b]) { t.toss(0, -5, .02, 0, 0); run(t, 1); }
    a.x.to = 100; b.x.to = 200; b.x.x = 400; a.x.x = -100; let hits = 0;
    for (let i = 0; i < 240; i++) { a.advance(1 / 60); b.advance(1 / 60); if (knock(a, b, 100)) hits++; expect(b.x.x - a.x.x).toBeGreaterThan(99.9); }
    expect(hits).toBeGreaterThan(0);
  });
});

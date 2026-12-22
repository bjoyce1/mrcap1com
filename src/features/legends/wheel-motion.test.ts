import { describe, expect, it } from 'vitest';
import { DEMO_WEDGES, pickWedge, prizeLabel, recordDemoPrize, wedgeAtPointer } from './wheel-prizes';
import { MIN_THROW, STEP, arriveDeg, createPointer, createWheel, planSpin, runOut, spinCamera, wedgeOf } from './wheel-motion';

// The order painted on the owner's rotor art, clockwise from twelve.
const ART = ['100 XP', '1 SPIN', '250 XP', '3 SPINS', '100 XP', '1 SPIN', '500 XP', '5 SPINS'], ALL = [0, 1, 2, 3, 4, 5, 6, 7];
describe('breakthrough wheel motion', () => {
  it('uses the prize order painted on the rotor, duplicates included', () => {
    expect(DEMO_WEDGES.map(prizeLabel)).toEqual(ART);
  });
  it.each(ALL)('stops wedge %i exactly under the pointer, pressed or thrown either way', (i) => {
    for (const throwIt of [{ press: true }, { velocity: -700 }, { velocity: 1100, from: 31 }, { velocity: -900, from: -765.5 }]) {
      const plan = planSpin(i, throwIt), wheel = createWheel(throwIt.from ?? 0);
      if (plan.press) wheel.press(plan.velocity); else wheel.throwBy(plan.velocity);
      for (let t = 0; t < 15 && !wheel.still; t += 1 / 60) wheel.advance(1 / 60);
      expect(wheel.angle).toBe(plan.rest); expect(wedgeAtPointer(plan.rest)).toBe(i); expect(wedgeOf(plan.rest)).toBe(i);
      expect(Math.sign(plan.velocity)).toBe(Math.sign(throwIt.velocity ?? -1));
    }
  });
  it('maps every chosen outcome to its own wedge and never to a twin amount', () => {
    for (let seed = 0; seed < 16; seed++) { const i = pickWedge(seed); expect(wedgeAtPointer(planSpin(i, { press: true }).rest)).toBe(i); }
  });
  it('keeps close to the throw the player made and lasts a believable time', () => {
    for (const i of ALL) for (const v of [-650, -900, 1200]) {
      const plan = planSpin(i, { velocity: v });
      expect(Math.abs(Math.abs(plan.velocity) - Math.abs(v))).toBeLessThan(130); expect(plan.seconds).toBeGreaterThan(4); expect(plan.seconds).toBeLessThan(9);
    }
    expect(Math.abs(planSpin(0, { velocity: -200 }).rest)).toBeGreaterThan(720);
  });
  it('only ever loses speed while it is fast, and sometimes rolls back off the last peg', () => {
    const w = createWheel(); w.throwBy(-900); let last = 900;
    while (Math.abs(w.speed) > 300) { w.step(); expect(Math.abs(w.speed)).toBeLessThan(last + 1.6); last = Math.abs(w.speed); }
    let backs = 0;
    for (let v = MIN_THROW; v < MIN_THROW + 60; v += 2) {
      const b = createWheel(); b.throwBy(v); let far = 0; while (!b.still) { b.step(); far = Math.max(far, b.angle); }
      if (far - b.angle > 15) backs++;
    }
    expect(backs).toBeGreaterThan(0);
  });
  it('rests the same however often the screen draws', () => {
    const end = (fps: number) => { const w = createWheel(); w.press(-930); for (let i = 0; i < 12 * fps && !w.still; i++) w.advance(1 / fps); return w.angle; };
    expect(end(30)).toBe(end(144)); expect(end(60)).toBe(runOut(0, -930, true).rest);
  });
  it('holds the camera centred before the throw and for the outcome', () => {
    const plan = planSpin(3, { press: true });
    for (const s of [0, plan.seconds, 99]) { const c = spinCamera(s, plan); expect(c.x).toBeCloseTo(0, 9); expect(c.y).toBeCloseTo(0, 9); expect(c.scale).toBeCloseTo(1, 9); expect(c.ry).toBeCloseTo(0, 9); }
  });
  it('bends the pointer with each peg, against the turn, and lets it spring back', () => {
    const p = createPointer(); let most = 0, least = 0, pegs = 0;
    for (let a = 0; a > -90; a -= 60 * STEP) { pegs += p.move(a, STEP); most = Math.max(most, p.deg); least = Math.min(least, p.deg); }
    expect(pegs).toBe(2); expect(most).toBeGreaterThan(14); expect(most).toBeLessThan(17); expect(least).toBeLessThan(-3);
    for (let t = 0; t < 1; t += STEP) p.move(-90, STEP); expect(Math.abs(p.deg)).toBeLessThan(.05);
  });
  it('brings the dial in from 450 degrees to rest', () => { expect(arriveDeg(0)).toBe(450); expect(arriveDeg(1.15)).toBe(0); });
  it('resolves one prize per wheel however often the result is asked for', () => {
    const first = recordDemoPrize('motion-single', 3);
    expect(recordDemoPrize('motion-single', 3)).toEqual(first); expect(recordDemoPrize('motion-single', 6)).toEqual(first);
  });
});

import { describe, expect, it } from 'vitest';
import { DEMO_WEDGES, pickWedge, prizeLabel, recordDemoPrize, wedgeAtPointer } from './wheel-prizes';
import { ROCK_SECONDS, SPIN_SECONDS, arriveDeg, crossings, flipperDeg, rotorDeg, settleRock, spinCamera, spinTurns } from './wheel-motion';

// The order painted on the owner's rotor art, clockwise from twelve.
const ART = ['100 XP', '1 SPIN', '250 XP', '3 SPINS', '100 XP', '1 SPIN', '500 XP', '5 SPINS'];
describe('breakthrough wheel motion', () => {
  it('uses the prize order painted on the rotor, duplicates included', () => {
    expect(DEMO_WEDGES.map(prizeLabel)).toEqual(ART);
  });
  it.each([0, 1, 2, 3, 4, 5, 6, 7])('stops wedge %i exactly under the pointer', (i) => {
    expect(spinTurns(i, SPIN_SECONDS)).toBeCloseTo(4 + i / 8, 12);
    expect(wedgeAtPointer(rotorDeg(i, SPIN_SECONDS))).toBe(i);
    expect(rotorDeg(i, SPIN_SECONDS) % 45).toBeCloseTo(0, 9);
    expect(crossings(i, SPIN_SECONDS)).toBe(32 + i);
  });
  it('maps every chosen outcome to its own wedge and never to a twin amount', () => {
    for (let seed = 0; seed < 64; seed++) { const i = pickWedge(seed); expect(wedgeAtPointer(rotorDeg(i, 99))).toBe(i); }
  });
  it('makes 4.375 turns and 35 peg crossings for the preview wedge', () => {
    expect(spinTurns(3, SPIN_SECONDS)).toBeCloseTo(4.375, 12); expect(crossings(3, SPIN_SECONDS)).toBe(35); expect(crossings(3, 0)).toBe(0);
  });
  it('only ever turns one way and starts from rest', () => {
    let last = 0;
    for (let s = 0; s <= SPIN_SECONDS + .5; s += 1 / 120) { const t = spinTurns(3, s); expect(t).toBeGreaterThanOrEqual(last - 1e-9); last = t; }
    expect(spinTurns(3, 1 / 240)).toBeLessThan(.001);
  });
  it('returns the camera to centre before the press and for the outcome', () => {
    for (const s of [0, 4.315, SPIN_SECONDS, 9]) { const c = spinCamera(s); expect(c.x).toBeCloseTo(0, 9); expect(c.y).toBeCloseTo(0, 9); expect(c.scale).toBeCloseTo(1, 9); expect(c.ry).toBeCloseTo(0, 9); }
    const push = spinCamera(1.37); expect(push.scale).toBeCloseTo(1.53, 2); expect(push.ry).toBeCloseTo(-32, 0);
  });
  it('rocks by at most 1.6 degrees and ends on centre', () => {
    for (let t = 0; t <= ROCK_SECONDS; t += .002) expect(Math.abs(settleRock(t))).toBeLessThanOrEqual(1.6);
    expect(settleRock(ROCK_SECONDS)).toBe(0); expect(settleRock(1)).toBe(0);
  });
  it('kicks the pointer about 15 degrees and rebounds about 3', () => {
    expect(flipperDeg(0)).toBeCloseTo(15, 6);
    let low = 0; for (let t = 0; t < .3; t += .001) low = Math.min(low, flipperDeg(t));
    expect(low).toBeLessThan(-2.5); expect(low).toBeGreaterThan(-3.5);
  });
  it('brings the dial in from 450 degrees to rest', () => { expect(arriveDeg(0)).toBe(450); expect(arriveDeg(1.15)).toBe(0); });
  it('resolves one prize per wheel however often the result is asked for', () => {
    const first = recordDemoPrize('motion-single', 3);
    expect(recordDemoPrize('motion-single', 3)).toEqual(first); expect(recordDemoPrize('motion-single', 6)).toEqual(first);
  });
});

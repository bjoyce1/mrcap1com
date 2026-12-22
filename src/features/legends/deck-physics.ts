// The turntable as three separate weights: a motor turning a heavy platter, a record resting on a slipmat, and a hand.
// The record's own show clock says where it would be if nobody touched it; everything a hand does is kept as a
// difference from that, which the slipmat then rubs away. Angles are degrees, clockwise is forward, speeds per second.
export const RPM = 6; // degrees a second for one turn a minute
/** Slipmat grip: how fast a loose record is dragged back to the platter's speed. */
export const SLIPMAT = 900, MOTOR = 380, BRAKE = 300;
const sat = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => { const v = sat(x); return v * v * (3 - 2 * v); };

export function createPlatter() {
  let angle = 0, speed = 0;
  return {
    get angle() { return angle; }, get rpm() { return speed / RPM; },
    /** The motor has only so much torque, so the platter winds up and runs down instead of snapping to speed. */
    advance(dt: number, rpm: number, handsOn = 0) {
      const target = rpm * RPM * (1 - .035 * handsOn), most = (target > speed ? MOTOR : BRAKE) * dt;
      speed += Math.max(-most, Math.min(most, target - speed)); angle = (angle + speed * dt) % 360;
    },
  };
}

export function createRecord() {
  let offset = 0, slip = 0, angle = 0, speed = 0, smooth = 0, hand: number | null = null, base = 0, pulls: number[] = [], age = 0, trim: { from: number; to: number } | null = null;
  return {
    get angle() { return angle; }, get speed() { return speed; }, get held() { return hand !== null; },
    /** Speed left over from a hand, before the slipmat has rubbed it away. */
    get slip() { return slip; },
    grab() { hand = angle; pulls = []; slip = 0; },
    drag(degrees: number) { if (hand !== null) hand += Math.max(-70, Math.min(70, degrees)); },
    /** The record leaves with whatever speed the hand gave it. */
    release(baseSpeed: number) { if (hand === null) return; hand = null; slip = Math.max(-1500, Math.min(1500, smooth - baseSpeed)); },
    nudge(way: number) { slip = way * 640; },
    /** Three quick pulls back under the needle. */
    chop() { pulls = [age, age + .11, age + .22]; },
    advance(dt: number, at: number) {
      const before = angle; age += dt;
      if (hand !== null) { angle += (hand - angle) * (1 - Math.exp(-dt * 70)); offset = angle - at; }
      else {
        while (pulls.length && pulls[0] <= age) { pulls.shift(); slip = -430; }
        const rub = SLIPMAT * dt, was = slip; slip = Math.abs(slip) <= rub ? 0 : slip - Math.sign(slip) * rub;
        offset += (was + slip) / 2 * dt; angle = at + offset;
      }
      base = at; speed = dt > 0 ? (angle - before) / dt : 0; smooth += (speed - smooth) * (1 - Math.exp(-dt / .03));
    },
    /** Brings the label upright by the end: `end` is where the show clock stops and `k` runs from 0 to 1. */
    settle(k: number, end: number) {
      if (k <= 0) { trim = null; return; }
      if (!trim) { hand = null; slip = 0; pulls = []; trim = { from: offset, to: Math.round((end + offset) / 360) * 360 - end }; }
      offset = trim.from + (trim.to - trim.from) * ease(k); angle = base + offset;
    },
  };
}
export type DeckRecord = ReturnType<typeof createRecord>;

/** Height of the needle over the groove, 1 to 0: lowered, touching down, then two small hops. `t` is seconds. */
export function needleHeight(t: number) {
  if (t <= 0) return 1; const fall = .3; if (t < fall) return 1 - (t / fall) ** 2;
  let left = t - fall; for (const [time, high] of [[.15, .13], [.09, .04]]) { if (left < time) return 4 * high * (left / time) * (1 - left / time); left -= time; }
  return 0;
}
/** What the held song should do for a record turning at `speed` when it would normally turn at `normal`. */
export function songRide(speed: number, normal: number) {
  const k = speed / Math.max(60, normal);
  return { rate: Math.max(.25, Math.min(2.4, Math.abs(k))), level: sat(Math.abs(k) * 1.5) * (k < 0 ? .55 : 1) };
}

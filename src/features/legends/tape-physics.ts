// Cassettes as small solid things: thrown from the trunk, caught by the tray, pressed, flipped, knocked together
// and dropped. Pure numbers at a fixed step, so every screen's frame rate gives the same motion. Lengths are
// pixels from the tape's own slot, angles are degrees, `z` is height off the tray.
export const GRAVITY = 3000, STEP = 1 / 240;
type Axis = { x: number; v: number; to: number; hz: number; damp: number };
const axis = (hz: number, damp: number): Axis => ({ x: 0, v: 0, to: 0, hz, damp });
const pull = (a: Axis) => { const w = 2 * Math.PI * a.hz; a.v += (w * w * (a.to - a.x) - 2 * a.damp * w * a.v) * STEP; a.x += a.v * STEP; };
export type Mode = 'box' | 'air' | 'tray' | 'gone';

export function createTape(height = 80) {
  const x = axis(2.6, .72), y = axis(3.4, .5), z = axis(3.2, .5), flip = axis(1.75, .6), turn = axis(2.8, .34), nod = axis(4.5, .6), lean = axis(4.5, .6), size = axis(3, .62);
  size.x = size.to = 1;
  const reel = { angle: 0, speed: 0, to: 0 };
  let mode: Mode = 'box', left = 0, spare = 0, scaleFrom = 1, flight = 1;
  const all = [x, y, z, flip, turn, nod, lean, size];
  const tape = {
    x, y, z, flip, turn, nod, lean, size, reel, height, landed: false,
    get mode() { return mode; },
    /** Thrown from (fromX, fromY) so that gravity alone brings it down in its slot after `seconds`. */
    toss(fromX: number, fromY: number, seconds: number, tumble: number, twist: number, scale = .3) {
      mode = 'air'; left = flight = seconds; scaleFrom = scale; tape.landed = false;
      x.x = fromX; x.v = -fromX / seconds; y.x = fromY; y.v = (-fromY - GRAVITY * seconds * seconds / 2) / seconds;
      flip.x = -tumble; flip.v = tumble / seconds; turn.x = twist; turn.v = -twist / seconds; size.x = scale;
    },
    /** Let go: nothing holds it any more. */
    drop(vx: number, spin: number) { mode = 'gone'; x.v += vx; y.v -= 260; turn.v += spin; flip.v += spin * .8; },
    press(on: boolean) { z.to = on ? -7 : 0; size.to = on ? .955 : 1; if (!on) z.v += 90; },
    /** Turned over by its near edge. A new call part way through carries on from the current angle and speed. */
    turnOver(up: boolean) { flip.to = up ? 180 : 0; z.v += 150; reel.to = up ? 150 : 0; },
    shake(way: number) { x.v += way * 620; turn.v += way * 190; },
    step() {
      if (mode === 'box') return;
      if (mode === 'air') {
        x.x += x.v * STEP; y.v += GRAVITY * STEP; y.x += y.v * STEP; flip.x += flip.v * STEP; turn.x += turn.v * STEP;
        left -= STEP; const k = 1 - Math.max(0, left) / flight; size.x = scaleFrom + (1 - scaleFrom) * k * (2 - k);
        if (left <= 0) {
          // The tray takes most of the speed; what is left becomes a short bounce and a rattle.
          mode = 'tray'; tape.landed = true; x.x = 0; y.x = 0; x.v *= .22; y.v = Math.min(420, y.v * .2); flip.x = 0; flip.v *= .1; turn.x = 0; turn.v *= .3; size.x = 1; size.v = 0;
        }
        return;
      }
      if (mode === 'gone') { y.v += GRAVITY * STEP; x.x += x.v * STEP; y.x += y.v * STEP; turn.x += turn.v * STEP; flip.x += flip.v * STEP; return; }
      for (const a of all) pull(a);
      reel.speed += (reel.to - reel.speed) * (1 - Math.exp(-STEP / .28)); reel.angle = (reel.angle + reel.speed * STEP) % 360;
    },
    advance(seconds: number) { spare += Math.min(.1, seconds); while (spare >= STEP) { spare -= STEP; tape.step(); } },
    /** Height needed for a turning tape to clear the tray: its edge swings through half its own depth. */
    clearance() { return Math.abs(Math.sin(flip.x * Math.PI / 180)) * tape.height / 2 + Math.max(-9, z.x); },
    still() { return mode !== 'air' && mode !== 'gone' && all.every((a) => Math.abs(a.v) < .4 && Math.abs(a.x - a.to) < .04) && Math.abs(reel.to) + Math.abs(reel.speed) < .5; },
  };
  return tape;
}
export type Tape = ReturnType<typeof createTape>;

/** Two tapes sliding into each other: they knock, bounce apart a little and lean back together. True on a fresh hit. */
export function knock(a: Tape, b: Tape, gap: number) {
  const over = gap - (b.x.x - a.x.x), closing = a.x.v - b.x.v;
  if (over <= 0 || closing <= 0) return false;
  const sum = (a.x.v + b.x.v) / 2, back = closing * .22;
  a.x.x -= over / 2; b.x.x += over / 2; a.x.v = sum - back; b.x.v = sum + back;
  a.turn.v -= closing * .06; b.turn.v += closing * .06;
  return closing > 60;
}

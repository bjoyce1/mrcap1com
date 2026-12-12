// The Breakthrough Wheel's motion, taken from the approved promo: one elapsed-time clock drives the rotor, the peg
// crossings and the camera. Pure numbers only, so the landing can be tested for every wedge. Presentation only.
export const SPIN_SECONDS = 4.375, ROCK_SECONDS = .2, ARRIVE_SECONDS = 1.15, WEDGES = 8;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
export const smoothstep = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
export const easeOutBack = (t: number) => { const c = 1.70158, x = clamp01(t) - 1; return 1 + (c + 1) * x * x * x + c * x * x; };
/** Whole turns made `s` seconds after the press, for the wedge at visual index `i` (clockwise from twelve). */
export function spinTurns(i: number, s: number) {
  const u = clamp01(s / SPIN_SECONDS);
  return (4 + i / WEDGES) * (1 - Math.pow(1 - u, 2.42) * (1 + 2.42 * u * Math.exp(-33 * u)));
}
/** CSS degrees: the rotor turns counterclockwise and stops with wedge `i` centred under the pointer. */
export const rotorDeg = (i: number, s: number) => -360 * spinTurns(i, s);
/** Pegs that have passed the pointer so far. */
export const crossings = (i: number, s: number) => Math.floor(spinTurns(i, s) * WEDGES + .5);
/** After the stop: a small damped rock that ends exactly on centre. `t` is seconds past the stop. */
export function settleRock(t: number) {
  const k = clamp01(t / ROCK_SECONDS);
  return k >= 1 ? 0 : 1.6 * Math.sin(k * Math.PI * 2) * (1 - k) * (1 - k);
}
/** The pointer tip: pushed left by a peg, then a small rebound. `t` is seconds since the last crossing. */
export const flipperDeg = (t: number) => t < 0 ? 0 : 15 * Math.exp(-22 * t) * Math.cos(40 * t);
export type Camera = { x: number; y: number; rz: number; ry: number; rx: number; scale: number };
/** The promo's two push-ins. x and y are in wheel diameters; it is exactly centred before the press and at the stop. */
export function spinCamera(s: number): Camera {
  const S = (a: number, b: number) => smoothstep(a, b, s);
  const w = S(0, 1.355) - S(1.395, 2.555), m = S(2.375, 3.235) * (1 - S(3.375, 4.315));
  return { x: .164 * w - .094 * m, y: .06 * w + .336 * m, rz: -9 * w + 5 * m, ry: -32 * w + 16 * m, rx: -5 * w + 16 * m, scale: 1 + .53 * w + .465 * m };
}
/** The dial as the wheel arrives: 450 degrees down to rest, ease-out cubic. */
export const arriveDeg = (t: number) => 450 * (1 - easeOutCubic(t / ARRIVE_SECONDS));
/** Where a point on the tilting rig lands on screen, as an offset from the wheel centre. Every length is in wheel
 * diameters; `persp` is the viewing distance. Used to keep the pointer in frame during the push-ins. */
export function project(c: Camera, px: number, py: number, pz: number, persp: number) {
  const r = Math.PI / 180, cx = Math.cos(c.rx * r), sx = Math.sin(c.rx * r), cy = Math.cos(c.ry * r), sy = Math.sin(c.ry * r), cz = Math.cos(c.rz * r), sz = Math.sin(c.rz * r);
  let x = px * c.scale, y = py * c.scale, z = pz * c.scale;
  [y, z] = [y * cx - z * sx, y * sx + z * cx];
  [x, z] = [x * cy + z * sy, -x * sy + z * cy];
  [x, y] = [x * cz - y * sz, x * sz + y * cz];
  const k = persp / (persp - z);
  return { x: (x + c.x) * k, y: (y + c.y) * k };
}

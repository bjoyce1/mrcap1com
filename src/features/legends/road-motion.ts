// How the slab moves down the street: one speed curve for the whole arrival, across both camera shots, and the
// sprung body that rides on it. Pure numbers with no three.js, so the physics can be tested on its own.
// Lengths are pixels of the side plate: 857 between the axles, 111.6 from hub to road. Time is in seconds.
export const TIRE = 111.6, WHEELBASE = 857, METRE = TIRE / .36;
/** Length of the side shot. The low shot takes over with the car still rolling. */
export const DRIVE_IN = 3.5;
/** Steady cruise, then the brakes go on, then the wheels stop turning (inside the low shot). */
export const CRUISE = 1500, BRAKE_AT = 2.45, REST_AT = DRIVE_IN + 1.72;
// Brake pressure builds over BITE seconds, then holds. It lets go only when the car stands still, and that sudden
// release is what rocks a real car back on its springs.
const BITE = .38, STOPPING = REST_AT - BRAKE_AT, GRIP = CRUISE / (STOPPING - BITE / 2);

/** Speed, braking and distance covered `t` seconds in. Wheel angle is always distance over tire radius: no slip. */
export function roadMotion(t: number) {
  const x = Math.min(STOPPING, Math.max(0, t - BRAKE_AT)), cruise = CRUISE * Math.min(Math.max(t, 0), BRAKE_AT);
  const bite = Math.min(x, BITE), hold = Math.max(0, x - BITE);
  const atHold = CRUISE - GRIP * BITE / 2;
  const speed = x >= STOPPING ? 0 : hold > 0 ? atHold - GRIP * hold : CRUISE - GRIP * bite * bite / (2 * BITE);
  const accel = t <= BRAKE_AT || x >= STOPPING ? 0 : GRIP * bite / BITE;
  const travel = cruise + CRUISE * bite - GRIP * bite ** 3 / (6 * BITE) + atHold * hold - GRIP * hold * hold / 2;
  return { speed, accel, travel, radians: travel / TIRE };
}

/** Where the car sits in the side shot, as an offset from its mark. The camera holds still while the car drives into
 *  frame, then swings along to match its speed, eases a little behind, and runs on slightly as the car brakes. */
export function screenOffset(t: number, distance: number) {
  const pan = 1.3, hold = Math.max(0, distance / CRUISE - pan / 2);
  const s = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const u = Math.min(1, Math.max(0, (t - hold) / pan));
  // Integral of cruise speed minus camera speed, with the camera speed following a smoothstep.
  const closed = CRUISE * (Math.min(t, hold) + pan * (u - u ** 3 + u ** 4 / 2));
  return distance - closed - 46 * s(1.9, 2.75, t) + 118 * s(2.7, 4.1, t);
}

// The body on its springs: it heaves, and it pitches about its middle. Braking loads the front, and both axles run
// over the joints in the road, front first. Computed once at a fixed step, so every frame rate sees the same ride.
const STEP = 1 / 240, SPAN = DRIVE_IN + 5, JOINT = 5 * METRE;
export const bump = (metresPx: number) => { const d = ((metresPx % JOINT) + JOINT) % JOINT, w = 46; return d < w ? 3.4 * Math.sin(Math.PI * d / w) ** 2 : 0; };
function ride() {
  const n = Math.ceil(SPAN / STEP) + 2, heave = new Float32Array(n), pitch = new Float32Array(n);
  const wh = 2 * Math.PI * 1.32, wp = 2 * Math.PI * 1.42, damp = .27, L = WHEELBASE / 2;
  let y = 0, vy = 0, p = 0, vp = 0;
  for (let i = 0; i < n; i++) {
    const m = roadMotion(i * STEP), front = bump(m.travel + L), rear = bump(m.travel - L);
    vy += (wh * wh * ((front + rear) / 2 - y) - 2 * damp * wh * vy) * STEP; y += vy * STEP;
    vp += (wp * wp * ((rear - front) / (2 * L) + m.accel * 3.7e-5 - p) - 2 * damp * wp * vp) * STEP; p += vp * STEP;
    heave[i] = y; pitch[i] = p;
  }
  return { heave, pitch };
}
let table: ReturnType<typeof ride> | undefined;
/** Body height above rest and nose-down pitch in radians. */
export function rideAt(t: number) {
  table ??= ride();
  const x = Math.min(table.heave.length - 2, Math.max(0, t / STEP)), i = Math.floor(x), k = x - i;
  const at = (a: Float32Array) => a[i] + (a[i + 1] - a[i]) * k;
  return { heave: at(table.heave), pitch: at(table.pitch) };
}

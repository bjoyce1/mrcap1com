// The Breakthrough Wheel as a real heavy wheel: bearing drag, a peg on every wedge line, and a springy pointer that
// each peg has to push out of the way. Pure numbers at a fixed step, so the spin that is planned is exactly the spin
// that is played and the landing can be tested for every wedge. Angles are CSS degrees (clockwise is positive).
export const STEP = 1 / 240, ARRIVE_SECONDS = 1.15, WEDGES = 8, WEDGE = 360 / WEDGES;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
export const smoothstep = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
export const easeOutBack = (t: number) => { const c = 1.70158, x = clamp01(t) - 1; return 1 + (c + 1) * x * x * x + c * x * x; };
/** The dial as the wheel arrives: 450 degrees down to rest, ease-out cubic. */
export const arriveDeg = (t: number) => 450 * (1 - easeOutCubic(t / ARRIVE_SECONDS));

// A peg meets the pointer TOUCH degrees early and slips off SLIP degrees late. BEND is pointer degrees per wheel degree.
const TOUCH = 1, SLIP = 4.6, BEND = 2.9;
/** Drag: air and bearing. CAM: a soft notch that holds each wedge centre. PEG: how hard a bent pointer pushes back. */
const AIR = .33, BEARING = 66, CAM = 200, PEG = 97;
const WIND = .3, PUSH = .36, PULL_BACK = 13;
export const MIN_THROW = 620, MAX_THROW = 1250, PRESS_THROW = 930;

/** Which peg the pointer is riding, and from which side it came. */
function createContact() {
  let last: number | null = null, side = 0;
  return {
    /** Pointer push in wheel degrees (signed by travel), plus true on the instant a peg slips off. */
    at(angle: number) {
      // Offset of the nearest peg from the pointer; pegs sit on the wedge lines, half a wedge off centre.
      const u = angle - WEDGE / 2 - Math.round((angle - WEDGE / 2) / WEDGE) * WEDGE, before = last; last = u;
      let slipped = false;
      if (before !== null && !side && Math.abs(u - before) < WEDGE / 2) {
        if (before < -TOUCH && u >= -TOUCH) side = 1; else if (before > TOUCH && u <= TOUCH) side = -1;
      }
      if (side) {
        const along = side * u;
        if (along > SLIP) { side = 0; slipped = true; } else if (along < -TOUCH) side = 0;
      }
      return { bend: side ? side * (side * u + TOUCH) : 0, slipped };
    },
  };
}

/** The pointer: a stiff little spring that pegs bend aside and let go of. Feed it the wheel angle; it returns its own. */
export function createPointer() {
  const contact = createContact(); let x = 0, v = 0, from: number | null = null;
  return {
    get deg() { return x; },
    /** Returns how many pegs slipped past during `dt` seconds. */
    move(angle: number, dt: number) {
      const start = from ?? angle, n = Math.max(1, Math.round(dt / STEP)), h = dt / n; from = angle; let pegs = 0;
      for (let i = 1; i <= n; i++) {
        const c = contact.at(start + (angle - start) * i / n); if (c.slipped) pegs++;
        const w = 2 * Math.PI * 9; v += (-w * w * x - 2 * .2 * w * v) * h; x += v * h;
        // The tip hangs below its pivot, so a wheel turning clockwise swings it anticlockwise. It cannot pass through a peg.
        const held = -c.bend * BEND;
        if (held && (held > 0 ? x < held : x > held)) { v = Math.max(-900, Math.min(900, (held - x) / h)); x = held; }
      }
      return pegs;
    },
    rest() { x = v = 0; from = null; },
  };
}

/** The wheel itself. `throwBy` lets go at a speed; `press` pulls back a little first, the way an arm would. */
export function createWheel(angle = 0) {
  let contact = createContact(), speed = 0, spare = 0, time = 0, still = true;
  let drive: { t: number; from: number; to: number } | null = null;
  const wheel = {
    get angle() { return angle; }, get speed() { return speed; }, get still() { return still; }, get time() { return time; },
    hold(at: number) { angle = at; speed = 0; still = false; drive = null; contact = createContact(); },
    throwBy(v: number) { speed = v; still = false; drive = null; spare = time = 0; },
    press(v: number) { drive = { t: 0, from: angle, to: v }; speed = 0; still = false; spare = time = 0; },
    step() {
      if (still) return; time += STEP;
      const bend = contact.at(angle).bend;
      if (drive) {
        drive.t += STEP; const way = Math.sign(drive.to), before = angle, push = drive.t - WIND;
        if (push <= 0) angle = drive.from - way * PULL_BACK * smoothstep(0, WIND, drive.t);
        else angle = drive.from - way * PULL_BACK + drive.to * push * push / (2 * PUSH);
        speed = (angle - before) / STEP;
        if (push >= PUSH) { speed = drive.to; drive = null; }
        return;
      }
      speed += (-AIR * speed - BEARING * Math.tanh(speed / 13) - CAM * Math.sin(angle * WEDGES * Math.PI / 180) - PEG * bend) * STEP;
      angle += speed * STEP;
      const rest = Math.round(angle / WEDGE) * WEDGE;
      if (Math.abs(speed) < 2.2 && Math.abs(angle - rest) < .16) { angle = rest; speed = 0; still = true; }
    },
    advance(seconds: number) { spare += Math.min(.1, seconds); while (spare >= STEP && !still) { spare -= STEP; wheel.step(); } },
  };
  return wheel;
}

export type Plan = { velocity: number; rest: number; seconds: number; slowAt: number; press: boolean };
/** Runs one throw to its end without showing it. */
export function runOut(from: number, velocity: number, press: boolean): Plan {
  const w = createWheel(from); if (press) w.press(velocity); else w.throwBy(velocity);
  let slowAt = 0, top = false;
  while (!w.still && w.time < 20) { w.step(); const s = Math.abs(w.speed); if (s > 400) top = true; if (top && !slowAt && s < 260) slowAt = w.time; }
  return { velocity, rest: Math.round(w.angle / WEDGE) * WEDGE, seconds: w.time, slowAt, press };
}
/** The wedge under the pointer for a resting angle. */
export const wedgeOf = (rest: number) => ((Math.round(-rest / WEDGE) % WEDGES) + WEDGES) % WEDGES;
/** The prize is chosen before the wheel moves. This finds the throw closest to the player's own, in the player's own
 *  direction, that friction and the pegs bring to rest on that wedge. */
export function planSpin(index: number, { from = 0, velocity = -PRESS_THROW, press = false } = {}): Plan {
  const way = velocity < 0 ? -1 : 1, want = Math.max(MIN_THROW, Math.min(MAX_THROW, Math.abs(velocity)));
  for (let gap = 0; gap < 420; gap += 3) for (const s of gap ? [want + gap, want - gap] : [want]) {
    if (s < MIN_THROW - 40) continue;
    const plan = runOut(from, way * s, press); if (wedgeOf(plan.rest) === index) return plan;
  }
  throw new Error('No throw reaches wedge ' + index);
}

export type Camera = { x: number; y: number; rz: number; ry: number; rx: number; scale: number };
/** A steady camera: a slight lean while the wheel is fast, then a slow push toward the pointer as the last pegs click.
 *  x and y are in wheel diameters; it is exactly centred before the throw and at the end. */
export function spinCamera(s: number, plan: Pick<Plan, 'seconds' | 'slowAt'>): Camera {
  const { seconds: end, slowAt: slow } = plan, S = (a: number, b: number) => smoothstep(a, b, s);
  const w = S(0, 1.3) * (1 - S(slow - 1.1, slow + .6)), m = S(slow - .7, slow + 1.1) * (1 - S(end - .85, end));
  return { x: 0, y: .012 * w + .15 * m, rz: -1.5 * w, ry: -9 * w, rx: 7 * w + 9 * m, scale: 1 + .05 * w + .27 * m };
}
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

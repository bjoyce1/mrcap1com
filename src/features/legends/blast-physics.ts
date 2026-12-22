// The numbers behind the bust-out effects: flying pieces, the spring a Legend jumps on, the cabinet's kick and the
// arc a coin takes to the counter. Pure and fixed-step, so every screen and every test sees the same motion.
export type Kind = 'coin' | 'shard' | 'gem' | 'spark' | 'puff' | 'ring';
export type Piece = {
  kind: Kind; x: number; y: number; vx: number; vy: number;
  /** px/s², and the share of speed lost each second. */
  g: number; drag: number;
  size: number; rot: number; vr: number; age: number; life: number; color: string;
  /** Where it bounces, if it does. */
  floor?: number;
};
export const STEP = 1 / 120;

/** One fixed step. Drag is exponential, so it never depends on the frame rate. */
export function stepPiece(p: Piece, dt = STEP) {
  const keep = Math.exp(-p.drag * dt);
  p.vx *= keep; p.vy = p.vy * keep + p.g * dt;
  p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.age += dt;
  if (p.floor !== undefined && p.y > p.floor && p.vy > 0) {
    p.y = p.floor; p.vy *= -.46; p.vx *= .72; p.vr *= .6;
    if (Math.abs(p.vy) < 40) p.vy = 0;
  }
}

/** A damped spring from 0 to 1, sampled evenly. `bounce` 0 settles without passing 1; toward 1 it swings well past. */
export function springCurve(bounce: number, samples = 30) {
  const zeta = Math.max(.12, 1 - bounce), out: number[] = [], w = 9.5 / zeta;
  let x = 0, v = 0;
  const sub = 24, dt = 1 / (samples * sub);
  for (let i = 0; i <= samples; i++) {
    out.push(x);
    for (let k = 0; k < sub; k++) { v += (w * w * (1 - x) - 2 * zeta * w * v) * dt; x += v * dt; }
  }
  // The end is exact, so nothing is left a hair off its mark.
  out[samples] = 1;
  return out;
}

export type Pose = { x: number; y: number; scale: number; rotate: number };
/** Keyframes for something that leaps from `from` to its own place (0, 0, 1, 0), rising `hop` px on the way. */
export function leapFrames(from: Pose, hop: number, bounce = .5) {
  const curve = springCurve(bounce), last = curve.length - 1;
  return curve.map((s, i) => {
    const t = i / last, k = 1 - s, lift = Math.sin(Math.min(1, t * 2.2) * Math.PI) * hop;
    return {
      offset: t,
      transform: `translate3d(${(from.x * k).toFixed(2)}px,${(from.y * k - lift).toFixed(2)}px,0) scale(${Math.max(.01, 1 + (from.scale - 1) * k).toFixed(4)}) rotate(${(from.rotate * k).toFixed(2)}deg)`,
    };
  });
}

export const MAX_KICK = 1;
/** A cabinet kick: a hard first push that dies away and ends exactly at rest. `power` 0 to 1, `unit` the cabinet width. */
export function kickFrames(power: number, unit: number, dir = 1) {
  const p = Math.max(0, Math.min(MAX_KICK, power)), reach = Math.min(16, unit * .018) * p, n = 16;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, fade = i === n ? 0 : (1 - t) ** 2.2;
    const y = Math.cos(t * Math.PI * 7) * reach * fade, x = Math.sin(t * Math.PI * 5) * reach * .7 * fade * dir;
    return { offset: t, transform: `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${(Math.sin(t * Math.PI * 6) * .55 * p * fade * dir).toFixed(3)}deg) scale(${(1 + .022 * p * fade).toFixed(4)})` };
  });
}
export const kickMs = (power: number) => 220 + 300 * Math.max(0, Math.min(1, power));

/** Where a coin is on its way to the counter: thrown out to the side first, then pulled in faster and faster. */
export function coinPath(from: [number, number], to: [number, number], side: number, t: number): [number, number] {
  const e = t <= 0 ? 0 : t >= 1 ? 1 : t * t * (1.6 - .6 * t), k = 1 - e;
  const span = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const cx = (from[0] + to[0]) / 2 + side * span * .55, cy = Math.min(from[1], to[1]) - span * .28;
  return [k * k * from[0] + 2 * k * e * cx + e * e * to[0], k * k * from[1] + 2 * k * e * cy + e * e * to[1]];
}

type Win = { type: string; count?: number; xp: number; multiplier?: number; wildMultiplier?: number };
/** What a confirmed win shouts. A Legend Sweep says nothing here: its own finale takes over. */
export function shout(win: Win): { text: string; sub: string } | null {
  const xp = win.xp > 0 ? `+${win.xp.toLocaleString('en-US')} XP` : '';
  switch (win.type) {
    case 'line': return { text: `${win.count ?? 3} IN A ROW!`, sub: (win.wildMultiplier ?? 1) > 1 ? `DOUBLE WILD ${xp}` : xp };
    case 'vertical': return { text: 'VERTICAL STACK!', sub: xp };
    case 'supreme': return { text: 'SUPREME!', sub: xp };
    case 'unity': return { text: 'SPC UNITY!', sub: xp };
    case 'bonus': return { text: '713 BONUS!', sub: xp };
    case 'multiplier': return { text: `${win.multiplier === 3 ? 'TRIPLE' : 'DOUBLE'} BONUS!`, sub: `×${win.multiplier ?? 2} ${xp}`.trim() };
    default: return null;
  }
}
/** How hard a win hits, 0 to 1. Every hit is loud; the rare ones are louder. */
export function force(win: Win) {
  const base: Record<string, number> = { sweep: 1, unity: .9, bonus: .95, multiplier: .95, vertical: .85, supreme: .7 };
  return base[win.type] ?? Math.min(1, .45 + .13 * ((win.count ?? 3) - 3) + ((win.wildMultiplier ?? 1) > 1 ? .15 : 0));
}

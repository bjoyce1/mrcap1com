/**
 * The walk through the shop. Scroll position in, camera leg and crate position
 * out. Units are screen heights, so the page is `total + 1` screens tall.
 */
export type StopId = "door" | "crates" | "cds" | "listen" | "hifi" | "counter";
export type V3 = [number, number, number];

export interface Stop {
  id: StopId;
  /** short name on the stop list */
  name: string;
  /** where the camera stands and what it looks at */
  eye: V3;
  look: V3;
  /** vertical field of view on a wide screen */
  fov: number;
  /** meters that have to stay in frame side to side, for narrow screens */
  span: number;
  /** points the camera passes on the way here from the stop before */
  via?: { eye: V3; look: V3 }[];
  /** the lamp that lights the things you can pick up here */
  lamp: V3;
  /** screens spent standing here, and walking here */
  hold: number;
  walk: number;
}

export const STOPS: Stop[] = [
  { id: "door", name: "Door", eye: [0.1, 1.5, 8.5], look: [-0.1, 1.3, 0], fov: 47, span: 6.9, lamp: [0, 3, 4], hold: 0.2, walk: 0 },
  {
    id: "crates", name: "Crates", eye: [-1.0, 1.52, -1.86], look: [-1.0, 0.85, -2.6], fov: 47, span: 0.5, lamp: [-0.7, 2.2, -1.9], hold: 1, walk: 1.15,
    via: [
      { eye: [1.6, 1.57, 0.7], look: [1.3, 1.4, -4] },
      { eye: [1.6, 1.6, -0.6], look: [0.2, 1.25, -4] },
    ],
  },
  { id: "cds", name: "CDs", eye: [2.75, 1.6, -2.45], look: [3.6, 1.48, -2.45], fov: 46, span: 0.5, lamp: [2.6, 2.25, -2.3], hold: 0.45, walk: 0.65, via: [{ eye: [1.1, 1.62, -1.5], look: [2.6, 1.4, -3.2] }] },
  { id: "listen", name: "Listen", eye: [1.62, 1.56, -4.6], look: [3.4, 1.56, -4.6], fov: 46, span: 1.3, lamp: [2.4, 2.4, -4.6], hold: 0.45, walk: 0.55, via: [{ eye: [1.9, 1.6, -3.4], look: [3.3, 1.5, -4.2] }] },
  { id: "hifi", name: "Hi-fi", eye: [-1.24, 1.54, -5.84], look: [-1.24, 1.0, -7.2], fov: 50, span: 1.36, lamp: [-1.1, 2.3, -6.3], hold: 0.45, walk: 0.7, via: [{ eye: [0.9, 1.62, -4.7], look: [0.4, 1.3, -7.2] }] },
  { id: "counter", name: "Counter", eye: [2.2, 1.66, -4.62], look: [2.3, 1.22, -6.2], fov: 48, span: 1.5, lamp: [2.1, 2.3, -5.4], hold: 0.5, walk: 0.7, via: [{ eye: [0.3, 1.62, -5.0], look: [1.6, 1.25, -6.9] }] },
];

/** Screens of scroll per record in the crate. */
export const STEP = 0.105;
const PAD = 0.22;

export interface Plan {
  total: number;
  /** for each stop: where its hold starts and ends */
  holds: { id: StopId; from: number; to: number }[];
  cards: number;
}

export function makePlan(cards: number, stops: Stop[] = STOPS): Plan {
  let u = 0;
  const holds = stops.map((s) => {
    u += s.walk;
    const from = u;
    u += s.id === "crates" ? PAD * 2 + STEP * Math.max(0, cards - 1) : s.hold;
    return { id: s.id, from, to: u };
  });
  return { total: u, holds, cards };
}

export interface Where {
  /** index of the stop we are at, or walking to */
  leg: number;
  /** 0 at the stop before, 1 standing at `leg` */
  t: number;
  /** the stop the panel should talk about */
  stop: StopId;
  /** position in the crate, in records */
  card: number;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function whereAt(plan: Plan, u: number): Where {
  const h = plan.holds;
  let leg = h.findIndex((x) => u <= x.to);
  if (leg < 0) leg = h.length - 1;
  const prev = leg > 0 ? h[leg - 1].to : 0;
  const span = h[leg].from - prev;
  const t = span > 0 ? clamp((u - prev) / span, 0, 1) : 1;
  const stop = h[t < 0.5 && leg > 0 ? leg - 1 : leg].id;
  const c = h.find((x) => x.id === "crates")!;
  return { leg, t, stop, card: clamp((u - c.from - PAD) / STEP, 0, Math.max(0, plan.cards - 1)) };
}

/** Scroll position (in screens) that stands at a stop. */
export function uOfStop(plan: Plan, id: StopId): number {
  const h = plan.holds.find((x) => x.id === id)!;
  if (id === "door") return 0;
  if (id === "crates") return h.from + PAD;
  return (h.from + h.to) / 2;
}

export const uOfCard = (plan: Plan, i: number) => uOfStop(plan, "crates") + clamp(i, 0, plan.cards - 1) * STEP;

/** Flips are whole: a record stays upright with a little give, then goes all the way over. */
export function detent(x: number): number {
  const i = Math.round(x), f = x - i;
  return i + f * f * f * 0.9;
}

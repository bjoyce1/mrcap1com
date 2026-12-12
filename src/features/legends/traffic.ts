// Distant traffic for the skyline cut-outs: tiny running lights that follow the traced lanes by transform alone.
// They face their direction of travel and ease with the game through the freeway's shared rateFor/easeRate
// (data-lg-stage / data-lg-level on .legends-world, set by stage.ts). Decoration only.
import { easeRate, rateFor } from "./freeway-path";

/** A lane: points in percent of its host box, the light type, how many cars and how long one trip takes. */
export type Lane = { points: [number, number][]; kind: "tail" | "head" | "slab"; cars: number; ms: number };

const SLAB_COLORS = ["#b58ad8", "#6fa9c9", "#c9789f", "#7fae8c", "#d9b871"];
const DEG = 180 / Math.PI;

/** Keyframes for one lane at a host size. Leftbound lanes are mirrored instead of turned through 180 degrees. */
export function laneFrames(lane: Lane, width: number, height: number): Keyframe[] {
  const pts = lane.points.map(([x, y]) => [(x / 100) * width, (y / 100) * height]);
  const last = pts.length - 1;
  const facing = pts[last][0] < pts[0][0] ? -1 : 1;
  const seg = pts.map((p, i) => (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0));
  const total = seg.reduce((a, b) => a + b, 0) || 1;
  let walked = 0;
  return pts.map((p, i) => {
    walked += seg[i];
    // The tangent through the neighbouring points, folded so the angle stays within a quarter turn.
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(last, i + 1)];
    const angle = Math.atan2((b[1] - a[1]) * facing, (b[0] - a[0]) * facing) * DEG;
    return {
      transform: `translate3d(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px,0) rotate(${angle.toFixed(1)}deg) scaleX(${facing})`,
      offset: Math.min(1, walked / total),
    };
  });
}

/** A fixed place in the lane for each car: even headway with a small repeatable offset, never random. */
export const stagger = (lane: number, car: number, count: number) =>
  (car + 0.5 + 0.22 * Math.sin(1.69 * lane + 2.396 * car)) / count;

export function runTraffic(host: HTMLElement, lanes: Lane[]): () => void {
  if (typeof host.animate !== "function") return () => {};
  const world = host.closest<HTMLElement>(".legends-world");
  const osReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const phone = window.matchMedia("(max-width: 620px)");
  let cars: HTMLElement[] = [], anims: { a: Animation; lane: Lane }[] = [];
  let rate = 1, applied = 1, frame = 0, last = 0, width = 0, height = 0, key = "";

  const clear = () => { cars.forEach((c) => c.remove()); cars = []; anims = []; key = ""; };
  const layout = () => {
    const box = host.getBoundingClientRect();
    const still = osReduced.matches || world?.classList.contains("reduce-motion");
    if (!box.width || !box.height || still) { clear(); width = height = 0; return; }
    const next = phone.matches ? "phone" : "wide";
    if (next === key && box.width === width && box.height === height) return;
    width = box.width; height = box.height;
    host.style.setProperty("--lg-car", `${Math.max(1.6, Math.min(3.2, width * 0.011)).toFixed(2)}px`);
    if (next === key) {
      // A resize only re-registers the lanes; every car keeps its place and its clock.
      for (const { a, lane } of anims) (a.effect as KeyframeEffect).setKeyframes(laneFrames(lane, width, height));
      return;
    }
    clear(); key = next;
    let slabIdx = 0;
    lanes.forEach((lane, n) => {
      const frames = laneFrames(lane, width, height);
      // Phones get about a third of the cars: each is a moving layer the phone ticks every frame.
      const count = phone.matches ? Math.max(1, Math.round(lane.cars / 3)) : lane.cars;
      for (let i = 0; i < count; i++) {
        const car = document.createElement("i");
        car.className = `lg-car is-${lane.kind}`;
        if (lane.kind === "slab") car.style.setProperty("--slab", SLAB_COLORS[slabIdx++ % SLAB_COLORS.length]);
        host.append(car);
        const a = car.animate(frames, { duration: lane.ms, iterations: Infinity, delay: -lane.ms * stagger(n, i, count) });
        a.updatePlaybackRate(applied);
        cars.push(car); anims.push({ a, lane });
      }
    });
  };

  // Follow the game: ease toward the stage's rate on a short loop that stops once it has settled.
  const target = () => rateFor(world?.dataset.lgStage, Number(world?.dataset.lgLevel));
  const tick = (now: number) => {
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    const goal = target();
    rate = easeRate(rate, goal, dt);
    const settled = Math.abs(rate - goal) < 0.002;
    if (settled) rate = goal;
    if (settled || Math.abs(rate - applied) > 0.004) {
      applied = rate;
      for (const { a } of anims) a.updatePlaybackRate(applied);
    }
    frame = settled ? 0 : requestAnimationFrame(tick);
  };
  const follow = () => {
    if (frame || target() === rate) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  // The root's classes change on every spin and win; relayout only acts when the motion switch itself flips.
  let reduced = world?.classList.contains("reduce-motion") ?? false;
  const mo = new MutationObserver((records) => {
    if (records.some((r) => r.attributeName === "class")) {
      const now = world?.classList.contains("reduce-motion") ?? false;
      if (now !== reduced) { reduced = now; layout(); }
    } else follow();
  });
  if (world) mo.observe(world, { attributes: true, attributeFilter: ["class", "data-lg-stage", "data-lg-level"] });
  const ro = new ResizeObserver(layout);
  ro.observe(host);
  osReduced.addEventListener("change", layout);
  phone.addEventListener("change", layout);
  layout(); follow();
  return () => {
    cancelAnimationFrame(frame);
    ro.disconnect(); mo.disconnect();
    osReduced.removeEventListener("change", layout);
    phone.removeEventListener("change", layout);
    host.style.removeProperty("--lg-car");
    clear();
  };
}

/** Lanes traced on the city cut-outs (marquee/city-left and city-right, from the hero art). */
export const CITY_LANES: Record<"left" | "right", Lane[]> = {
  left: [
    { points: [[-4, 62.6], [30, 63.4], [60, 64.2], [104, 65.2]], kind: "tail", cars: 5, ms: 9200 },
    { points: [[104, 67.4], [60, 66.6], [30, 65.9], [-4, 65.2]], kind: "head", cars: 5, ms: 8600 },
    { points: [[-4, 64.0], [30, 64.8], [60, 65.5], [104, 66.4]], kind: "slab", cars: 2, ms: 10400 },
  ],
  right: [
    { points: [[-4, 83.6], [20, 80], [40, 76.8], [65, 73], [104, 67.4]], kind: "tail", cars: 5, ms: 9800 },
    { points: [[104, 70.2], [65, 75.6], [40, 79.4], [20, 82.6], [-4, 86.2]], kind: "head", cars: 4, ms: 9000 },
    { points: [[-4, 90.4], [15, 89.6], [30, 90.6], [42, 94], [49, 101]], kind: "tail", cars: 3, ms: 6400 },
    { points: [[104, 68.8], [65, 74.2], [40, 78.0], [20, 81.2], [-4, 84.8]], kind: "slab", cars: 2, ms: 10200 },
  ],
};

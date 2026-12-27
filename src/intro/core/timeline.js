// The whole story is authored in "units": 1 unit = one viewport height of scrolling.
// Camera paths, 3D events and HTML stations all read their numbers from this file, so the text and the
// world can never drift apart: change a window here and everything that belongs to it moves along.

export const TOTAL = 25;

export const SCENE_SWITCH = 3.95; // booth (turntable) → universe (inside the record)

export const MOMENTS = {
  needleLift: [1.4, 1.95],
  needleDrop: [1.95, 2.25],
  dive: [2.35, 3.95],
  portal: [3.3, 3.95], // the groove opens around the vanishing point and the tunnel is already behind it
};

// Chapter words fly-through: [appear, fill-screen, pass-through, done]
export const WORDS = [
  { id: 'origin', word: 'ORIGIN', index: '01', tagline: 'Born in South Park. Raised by the block.', through: 'O', u: [5.15, 5.85, 6.3, 6.5], z: -130 },
  { id: 'sound', word: 'SOUND', index: '02', tagline: 'Stream direct. No middleman.', through: 'O', u: [10.35, 11.05, 11.5, 11.7], z: -320 },
  { id: 'legacy', word: 'LEGACY', index: '03', tagline: 'Own the work. Outlast the hype.', through: 'split', u: [14.85, 15.55, 16.0, 16.2], z: -480 },
  { id: 'stage', word: 'STAGE', index: '04', tagline: 'Three decades of shows without missing a beat.', through: 'rise', u: [19.95, 20.65, 21.1, 21.3], z: -640 },
];

export const CHAPTERS = [
  { id: 'origin', label: 'Origin', start: WORDS[0].u[0], end: WORDS[1].u[0] },
  { id: 'sound', label: 'Sound', start: WORDS[1].u[0], end: WORDS[2].u[0] },
  { id: 'legacy', label: 'Legacy', start: WORDS[2].u[0], end: WORDS[3].u[0] },
  { id: 'stage', label: 'Stage', start: WORDS[3].u[0], end: TOTAL },
];

// HTML stations: [in, out]. The outro runs past TOTAL, so it holds to the end.
export const STATIONS = {
  hero: [0, 0.8],
  caption: [0.9, 1.75], // then silence: the needle ride carries itself into the drop
  stepInside: [4.0, 5.05],
  who: [6.55, 7.75],
  timeline: [7.8, 10.3],
  latest: [11.75, 12.95],
  wall: [13.0, 14.8],
  first: [16.25, 17.45],
  book: [17.5, 18.65],
  screening: [18.7, 19.9],
  booking: [21.35, 22.6],
  merch: [22.65, 23.75],
  outro: [23.85, TOTAL + 1],
};

// ── tiny math kit ───────────────────────────────────────────────────────────
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const range = (u, a, b) => clamp((u - a) / (b - a));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeIn = (t) => t * t * t;

// in → hold → out envelope for a [a, b] window with `f` fade length (units)
export function envelope(u, a, b, f = 0.38) {
  if (u < a || u > b) return 0;
  return smooth(clamp((u - a) / f)) * smooth(clamp((b - u) / f));
}

// ── stepped stations: n beats shared out evenly between a station's fades ──────
const steps = ([a, b], lead, tail) => ({
  /** Where beat k of n is centred. */
  at: (k, n) => a + lead + ((k + 0.5) / n) * (b - a - lead - tail),
  /** Position in beats: 0 is the start of the first, n the end of the last. */
  pos: (u, n) => range(u, a + lead, b - tail) * n,
});
export const YEARS = steps(STATIONS.timeline, 0.2, 0.25);
export const WALL = steps(STATIONS.wall, 0.1, 0.25);

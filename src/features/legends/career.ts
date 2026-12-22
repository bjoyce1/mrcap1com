// A player's career: rank, gold records, the daily set and the streak. Pure: it only reads spins the server already
// decided (or a visitor's own guest spins) and turns them into progress to show. Everything here is a keepsake: it never
// grants XP, coins, spins, unlocks or anything of value, and it never touches odds or outcomes.
import { ARTISTS, SYMBOL_MAP } from "./config";
import { localDay } from "./engine";

type CareerWin = { type: string; symbol?: string | null; count?: number; cells?: string[] };
export type CareerSpin = { day: string; xp: number; wins: readonly CareerWin[]; board: readonly (readonly string[])[] };

/** What one Houston day added up to. */
export type DayStats = { spins: number; wins: number; xp: number; best: number; unity: number; hits: number; star: number };
export type Career = { plays: Record<string, number>; days: Record<string, DayStats> };
export const emptyDay = (): DayStats => ({ spins: 0, wins: 0, xp: 0, best: 0, unity: 0, hits: 0, star: 0 });
export const emptyCareer = (): Career => ({ plays: {}, days: {} });

const ARTIST_IDS = new Set<string>(ARTISTS.map((a) => a.id));

// ----- Ranks: lifetime Legends XP, which the server keeps -----
export type Rank = { level: number; name: string; min: number };
export const RANKS: readonly Rank[] = Object.freeze(
  ([
    ["Rookie", 0],
    ["Corner Cypher", 2_500],
    ["Open Mic", 7_500],
    ["Tape Trader", 18_000],
    ["Trunk Rattler", 40_000],
    ["Slab Rider", 80_000],
    ["Mixtape King", 150_000],
    ["Southside Headliner", 260_000],
    ["Studio Boss", 420_000],
    ["713 Heavyweight", 650_000],
    ["Houston Icon", 1_000_000],
    ["Hall of Legends", 2_000_000],
  ] as const).map(([name, min], i) => Object.freeze({ level: i + 1, name, min })),
);
export function rankFor(xp: number): { rank: Rank; next: Rank | null; progress: number; toGo: number } {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].min) i++;
  const rank = RANKS[i], next = RANKS[i + 1] ?? null;
  return { rank, next, progress: next ? Math.min(1, Math.max(0, (xp - rank.min) / (next.min - rank.min))) : 1, toGo: next ? Math.max(0, next.min - xp) : 0 };
}

// ----- Gold records: how often each Legend has been part of a win -----
export type RecordTier = { id: "gold" | "platinum" | "diamond"; label: string; plays: number };
export const RECORDS: readonly RecordTier[] = Object.freeze([
  { id: "gold", label: "Gold Record", plays: 50 },
  { id: "platinum", label: "Platinum Record", plays: 200 },
  { id: "diamond", label: "Diamond Record", plays: 750 },
]);
/** Plays for landing in a win, for that Legend's own line or stack, and for a Legend Sweep. */
export const PLAYS = Object.freeze({ win: 1, feature: 5, sweep: 200, starBonus: 2 });
export function recordFor(plays: number): { tier: RecordTier | null; next: RecordTier | null; progress: number } {
  let tier: RecordTier | null = null, next: RecordTier | null = null;
  for (const r of RECORDS) { if (plays >= r.plays) tier = r; else { next = r; break; } }
  const from = tier?.plays ?? 0;
  return { tier, next, progress: next ? (plays - from) / (next.plays - from) : 1 };
}
/** The plays one spin adds, by Legend. The Legend of the Day counts double. */
export function playsIn(spin: CareerSpin): Record<string, number> {
  const out: Record<string, number> = {}, star = legendOfTheDay(spin.day);
  if (spin.xp <= 0) return out;
  const add = (id: string, n: number) => { out[id] = (out[id] ?? 0) + n; };
  const inWin = new Set<string>();
  for (const win of spin.wins) {
    for (const cell of win.cells ?? []) {
      const [col, row] = cell.split(":").map(Number), id = spin.board[col]?.[row];
      if (id && ARTIST_IDS.has(id)) inWin.add(id);
    }
    if (!win.symbol || !ARTIST_IDS.has(win.symbol)) continue;
    if (win.type === "sweep") add(win.symbol, PLAYS.sweep);
    else if (win.type === "line" || win.type === "vertical") add(win.symbol, PLAYS.feature);
  }
  inWin.forEach((id) => add(id, PLAYS.win));
  if (out[star]) out[star] *= PLAYS.starBonus;
  return out;
}

// ----- The day: one featured Legend and three goals, the same for every player -----
const DAY_MS = 86_400_000;
/** Whole days since 1970 for a Houston date string, so days can be counted without time zones. */
export const dayNumber = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / DAY_MS);
export const dayBefore = (day: string, n = 1) => new Date((dayNumber(day) - n) * DAY_MS).toISOString().slice(0, 10);
/** Every Legend gets a turn before anyone repeats. */
export const legendOfTheDay = (day: string) => ARTISTS[((dayNumber(day) % ARTISTS.length) + ARTISTS.length) % ARTISTS.length].id;

export type Goal = { id: string; text: string; target: number; value: (d: DayStats) => number };
const EASY: readonly Goal[] = [
  { id: "spins", text: "Take 12 spins", target: 12, value: (d) => d.spins },
  { id: "wins", text: "Win on 8 spins", target: 8, value: (d) => d.wins },
];
const HARD: readonly Goal[] = [
  { id: "unity", text: "Hit SPC Unity 7 times", target: 7, value: (d) => d.unity },
  { id: "xp", text: "Earn 9,000 XP today", target: 9000, value: (d) => d.xp },
  { id: "hits", text: "Land a matching line or stack", target: 1, value: (d) => d.hits },
  { id: "best", text: "Score 1,500 XP in one spin", target: 1500, value: (d) => d.best },
];
export function dailySet(day: string): Goal[] {
  const n = dayNumber(day), name = SYMBOL_MAP[legendOfTheDay(day)]?.name ?? "the Legend of the Day";
  return [
    EASY[n % EASY.length],
    { id: "star", text: `Win with ${name} 5 times`, target: 5, value: (d) => d.star },
    HARD[n % HARD.length],
  ];
}
export const goalsDone = (day: string, stats: DayStats | undefined) => dailySet(day).filter((g) => g.value(stats ?? emptyDay()) >= g.target).length;
export const setComplete = (day: string, stats: DayStats | undefined) => goalsDone(day, stats) === 3;

/** Adds one spin. Returns a new career; the old one is left alone. */
export function foldSpin(career: Career, spin: CareerSpin): Career {
  const plays = { ...career.plays }, gained = playsIn(spin), d = { ...(career.days[spin.day] ?? emptyDay()) };
  for (const [id, n] of Object.entries(gained)) plays[id] = (plays[id] ?? 0) + n;
  d.spins++; d.xp += spin.xp; d.best = Math.max(d.best, spin.xp);
  if (spin.xp > 0) d.wins++;
  if (spin.wins.some((w) => w.type === "unity")) d.unity++;
  if (spin.wins.some((w) => w.type === "line" || w.type === "vertical")) d.hits++;
  if (gained[legendOfTheDay(spin.day)]) d.star++;
  return { plays, days: { ...career.days, [spin.day]: d } };
}

/** Days in a row with at least one spin. Today not played yet keeps yesterday's streak alive. */
export function streakOf(days: Career["days"], today = localDay()): number {
  let day = days[today]?.spins ? today : dayBefore(today), n = 0;
  while (days[day]?.spins) { n++; day = dayBefore(day); }
  return n;
}
export type WeekDay = { day: string; letter: string; state: "set" | "played" | "missed" | "today" };
/** The last seven Houston days, oldest first. */
export function weekOf(days: Career["days"], today = localDay()): WeekDay[] {
  return Array.from({ length: 7 }, (_, i) => {
    const day = dayBefore(today, 6 - i), stats = days[day];
    return {
      day, letter: "SMTWTFS"[new Date(dayNumber(day) * DAY_MS).getUTCDay()],
      state: setComplete(day, stats) ? "set" : stats?.spins ? "played" : day === today ? "today" : "missed",
    };
  });
}

export type Moment = { kind: "rank" | "record" | "goal" | "set"; title: string; detail: string; symbol?: string; tier?: RecordTier["id"] };
/** What a spin newly reached, biggest first, for the cabinet's banner. */
export function momentsBetween(before: { career: Career; xp: number }, after: { career: Career; xp: number }, day: string): Moment[] {
  const out: Moment[] = [], was = rankFor(before.xp).rank, now = rankFor(after.xp).rank;
  if (now.level > was.level) out.push({ kind: "rank", title: now.name, detail: `You reached rank ${now.level} of ${RANKS.length}` });
  for (const { id, name } of ARTISTS) {
    const tier = recordFor(after.career.plays[id] ?? 0).tier;
    if (tier && tier.id !== recordFor(before.career.plays[id] ?? 0).tier?.id)
      out.push({ kind: "record", title: `${name} went ${tier.id}`, detail: `${tier.plays} plays on your reels`, symbol: id, tier: tier.id });
  }
  const a = before.career.days[day], b = after.career.days[day];
  if (setComplete(day, b) && !setComplete(day, a)) out.push({ kind: "set", title: "Daily set complete", detail: "Today's gold record is on your week" });
  else for (const g of dailySet(day)) if (g.value(b ?? emptyDay()) >= g.target && g.value(a ?? emptyDay()) < g.target) out.push({ kind: "goal", title: "Daily goal done", detail: g.text });
  return out;
}

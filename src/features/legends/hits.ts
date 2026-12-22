// Order and timing for the win celebration. Pure: reads engine wins, never changes them.
import { ARTISTS } from "./config";

export type HitWin = { type: string; payline?: number; count?: number; symbol?: string; multiplier?: number; wildMultiplier?: number; xp: number; cells: string[] };
export type HitCell = { key: string; col: number; row: number; delay: number };
export type HitStep = { win: HitWin; start: number; cells: HitCell[] };

const ARTIST_IDS = new Set(ARTISTS.map((a) => a.id));
// Include the final reel's 475 ms stagger, its gesture, and a short hold.
export const HIT_STEP_MS = 1990;
// Multipliers (Double and Triple Bonus) play last, as the finale that multiplies everything before them.
const RANK: Record<string, number> = { sweep: 0, supreme: 1, unity: 2, bonus: 3, vertical: 3.5, line: 4, multiplier: 5 };

export const isArtist = (id: string) => ARTIST_IDS.has(id);

/**
 * Which wins to celebrate and when: Legend Sweep first, then Supreme, then SPC Unity, then the 713 Bonus, then vertical stacks, then lines by XP (ties keep
 * payline order), then the Double and Triple Bonus multipliers. At most `maxWins` regular steps (multipliers always play), `perWin` ms apart; inside a step the cells pop left to right,
 * `cellStagger` ms per reel, so a line reads like it is being dealt across the board.
 */
export function hitSchedule(
  wins: HitWin[],
  { maxWins = 4, perWin = HIT_STEP_MS, cellStagger = 95 }: { maxWins?: number; perWin?: number; cellStagger?: number } = {},
): HitStep[] {
  const sorted = wins
    .map((win, index) => ({ win, index }))
    // Lines go biggest first; multipliers keep the engine's order so the finale builds (x2, then x3).
    .sort((a, b) => (RANK[a.win.type] ?? 4) - (RANK[b.win.type] ?? 4) || (a.win.type === "multiplier" ? 0 : b.win.xp - a.win.xp) || a.index - b.index);
  // The cap trims regular wins only; the multiplier finale always plays.
  const ordered = [
    ...sorted.filter((s) => s.win.type !== "multiplier").slice(0, Math.max(0, maxWins)),
    ...sorted.filter((s) => s.win.type === "multiplier"),
  ];
  return ordered.map(({ win }, i) => {
    const cells = win.cells
      .map((key) => {
        const [col, row] = key.split(":").map(Number);
        return { key, col, row };
      })
      .sort((a, b) => a.col - b.col || a.row - b.row);
    const firstCol = cells.length ? cells[0].col : 0;
    return { win, start: i * perWin, cells: cells.map((c) => ({ ...c, delay: win.type === "vertical" && isArtist(win.symbol ?? "") ? (2 - c.row) * 90 : (c.col - firstCol) * cellStagger })) };
  });
}

/** How long one cell's own presentation runs before the next step may start. */
export const STEP_HOLD = Object.freeze({ artist: HIT_STEP_MS, vinyl: 1450 + 220, flat: 1450, none: 680 });
export type FreshStep = HitStep & { fresh: HitCell[]; hold: number };

/**
 * One presentation per cell and show. A cell that an earlier step already struck stays latched and is not presented
 * again, so overlapping wins never replay the same tile; its step only refocuses the line. Multiplier finales always
 * present, because their stamp is the point. Fresh cells are re-timed from the first fresh reel, left to right, and each
 * step lasts only as long as what it actually shows (`kind` names a cell's symbol kind from the settled board).
 */
export function freshSteps(steps: HitStep[], kind: (key: string) => "artist" | "vinyl" | "flat" = () => "flat"): FreshStep[] {
  const struck = new Set<string>();
  return steps.map((step) => {
    const always = step.win.type === "multiplier";
    const pending = step.cells.filter((cell) => always || !struck.has(cell.key));
    const base = pending.length ? Math.min(...pending.map((cell) => cell.delay)) : 0;
    const fresh = pending.map((cell) => ({ ...cell, delay: cell.delay - base }));
    step.cells.forEach((cell) => struck.add(cell.key));
    const last = fresh.length ? Math.max(...fresh.map((cell) => cell.delay)) : 0;
    const kinds = new Set(fresh.map((cell) => kind(cell.key)));
    const hold = !fresh.length ? STEP_HOLD.none : kinds.has("artist") ? STEP_HOLD.artist : last + (kinds.has("vinyl") ? STEP_HOLD.vinyl : STEP_HOLD.flat);
    return { ...step, fresh, hold };
  });
}

/** The roll-up of an already decided amount: it gathers speed, then slows, and ends on exactly `total`. */
export function tally(total: number, t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return total;
  const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  return Math.min(total, Math.round(total * eased));
}

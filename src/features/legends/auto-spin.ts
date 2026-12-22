// The rules for auto spin. Pure. It only ever takes free spins (welcome, then today's), never paid ones, and it stops
// for the moments a player should see for themselves.
import type { Balance } from "./balance";

/** Spins in one run. Starting another is a fresh tap. */
export const AUTO_SPINS = 25;
/** The server allows one spin every 1.2 seconds; this leaves a little room for the trip. */
export const MIN_SPIN_GAP_MS = 1260;

export const autoAllowance = (b: Balance) => Math.max(0, b.welcomeLeft) + Math.max(0, b.dailyLeft);

/** True when the run should end after a spin: the jackpot, the 713 Bonus, or no free spins left. */
export const autoStops = (wins: readonly { type: string }[], balance: Balance) =>
  autoAllowance(balance) <= 0 || wins.some((w) => w.type === "sweep" || w.type === "bonus");

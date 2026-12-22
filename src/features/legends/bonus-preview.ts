// Bonus Play rehearsals for the preview bar: a real round, jackpot, wheel or power-up on a fixed or random board, worked
// out in this browser. Nothing here reaches the server, uses a spin or is kept; game.ts puts the player's totals back.
import { powerAfterSpin, powerForSpin, playSpin, settleSpin, type PowerId, type PowerState } from "../../../supabase/functions/_shared/legends/bonus-play";
import { createBoard, evaluateBoard, secureRandomInt } from "./engine";
import type { SpinResult } from "./account";
import type { Balance } from "./balance";

export type PracticeKind = "free" | "mini" | "major" | "grand" | "wheel" | "power";
export const PRACTICE: readonly { kind: PracticeKind; label: string }[] = [
  { kind: "free", label: "Free Spins Round" }, { kind: "mini", label: "Mini Jackpot" }, { kind: "major", label: "Major Jackpot" },
  { kind: "grand", label: "Grand Jackpot" }, { kind: "wheel", label: "Bonus Wheel" }, { kind: "power", label: "Fill power-up meter" },
];
export const BONUS_ENGINE = { createBoard, evaluateBoard, randomInt: secureRandomInt } as Parameters<typeof playSpin>[0];

/** Six reels of three, read as rows so each board looks here the way it looks on the reels. */
const board = (rows: string[]) => { const grid = rows.map((r) => r.split(" ")); return grid[0].map((_, col) => grid.map((row) => row[col])); };
export const PRACTICE_BOARDS: Record<Exclude<PracticeKind, "power">, string[][]> = {
  free: board(["mic bonus k-rino tape south-park mixer", "bonus mr-cap vinyl speakers bonus klondike-kat", "headphones houston cl-che dope-e mic 3rd-ward"]),
  mini: board(["mic tape vinyl mixer headphones south-park", "k-rino k-rino k-rino k-rino k-rino speakers", "houston mr-cap mic 3rd-ward tape cl-che"]),
  major: board(["klondike-kat mic tape klondike-kat vinyl mixer", "speakers klondike-kat south-park mic klondike-kat headphones", "houston tape klondike-kat 3rd-ward mixer klondike-kat"]),
  grand: board(["k-rino tape vinyl mixer headphones south-park", "speakers speakers speakers speakers speakers speakers", "houston mr-cap mic 3rd-ward tape cl-che"]),
  wheel: board(["mic double vinyl mixer headphones south-park", "mr-cap mr-cap mr-cap speakers triple tape", "houston tape mic 3rd-ward vinyl cl-che"]),
};
/** The wheel rehearsal lands on 3 spins, so it shows the wheel and the round it leads to. */
const REHEARSED_WEDGE = 3;

export function practiceSpin(kind: PracticeKind, { collection, power, armed, balance }: { collection: readonly string[]; power: PowerState | null; armed: PowerId | null; balance: Balance }): SpinResult {
  const next = kind === "power" && power ? powerForSpin(power, armed) : { power: null, picked: false };
  const { board: dealt, outcome } = kind === "power" ? playSpin(BONUS_ENGINE, { power: next.power }) : settleSpin(BONUS_ENGINE, PRACTICE_BOARDS[kind].map((col) => [...col]), { wedge: REHEARSED_WEDGE });
  return {
    board: dealt, outcome: outcome as SpinResult["outcome"], newCharacters: outcome.found.filter((id) => !collection.includes(id)), source: "welcome", balance,
    ...(kind === "power" && power ? { power: powerAfterSpin(power, next) } : {}),
  };
}

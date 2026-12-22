// Bonus Play for SPC Legends (owner request 2026-12-22): free spins rounds, three jackpots, a bonus wheel that really
// pays, and power-ups earned by spinning. Pure and shared by the game page and the legends-spin edge function, so the
// rules a player reads are the rules the server runs. The server decides every award; a page only presents them.
//
// Free spins won here play right away, inside the spin that won them. They are never added to a player's balance, and
// nothing here pays cash, prizes, coins on sale or paid spins.

/** THE SWITCH. Off: the game, its odds and its wording are exactly what they were. Turn it on only after migration 0012
 * is applied and the owner has approved the odds and the new terms. */
export const BONUS_PLAY_LIVE: boolean = false;

export type JackpotTier = "mini" | "major" | "grand";
export type Jackpot = { tier: JackpotTier; name: string; spins: number; how: string };
/** Smallest first. One spin pays only its biggest jackpot. */
export const JACKPOTS: readonly Jackpot[] = Object.freeze([
  { tier: "mini", name: "Mini Jackpot", spins: 25, how: "Five matching symbols in a row on a payline." },
  { tier: "major", name: "Major Jackpot", spins: 100, how: "A Legend Sweep: the same Legend on all six reels." },
  { tier: "grand", name: "Grand Jackpot", spins: 250, how: "Six matching symbols in a row on a payline." },
]);

export const BONUS_RULES = Object.freeze({
  /** The 713 Bonus symbol's share of the reels while Bonus Play is on (3 while it is off). */
  bonusWeight: 5,
  /** Free spins for three 713s, and for four or more. */
  freeSpins: 8,
  freeSpinsMore: 15,
  /** One round never runs longer than this, however many free spins land inside it. */
  maxRound: 300,
});

export type Wedge = { kind: "xp" | "spins"; amount: number };
/** Clockwise from noon, in the order painted on the wheel. Every wedge is as likely as the next. */
export const WHEEL_WEDGES: readonly Wedge[] = Object.freeze([
  { kind: "xp", amount: 100 }, { kind: "spins", amount: 1 }, { kind: "xp", amount: 250 }, { kind: "spins", amount: 3 },
  { kind: "xp", amount: 100 }, { kind: "spins", amount: 1 }, { kind: "xp", amount: 500 }, { kind: "spins", amount: 5 },
]);

export type PowerId = "candy" | "wild-reel";
export type Power = { id: PowerId; name: string; spins: number; text: string };
/** Spins it takes to fill the power-up meter. It waits while a power-up is running. */
export const METER_FULL = 50;
/** Lengths are set so the two are worth about the same: some 5,000 XP more than the same spins without one. */
export const POWERS: readonly Power[] = Object.freeze([
  { id: "candy", name: "Candy Paint", spins: 10, text: "Double XP" },
  { id: "wild-reel", name: "Wild Reel", spins: 20, text: "One full reel turns wild" },
]);
export const powerById = (id: unknown): Power | null => POWERS.find((p) => p.id === id) ?? null;
/** Wild Reel lands on one of the first reels, where lines begin. */
export const WILD_REELS = 3;

export type PowerState = { charge: number; active: PowerId | null; left: number };
/** What the next spin runs with: the power-up already going, or the one just picked if the meter is full. */
export function powerForSpin(state: PowerState, pick: unknown): { power: PowerId | null; picked: boolean } {
  if (state.active && state.left > 0) return { power: state.active, picked: false };
  const chosen = state.charge >= METER_FULL ? powerById(pick) : null;
  return { power: chosen?.id ?? null, picked: !!chosen };
}
/** The meter after a spin. The database does the same sum (legends_commit_play, migration 0012). */
export function powerAfterSpin(state: PowerState, { power, picked }: { power: PowerId | null; picked: boolean }): PowerState {
  if (!power) return { charge: Math.min(METER_FULL, state.charge + 1), active: null, left: 0 };
  const left = (picked ? powerById(power)!.spins : state.left) - 1;
  return { charge: picked ? 0 : state.charge, active: left > 0 ? power : null, left };
}

export type Win = { type: string; xp: number; cells: string[]; count?: number; symbol?: string; multiplier?: number; [extra: string]: unknown };
export type Scored = { xp: number; wins: Win[]; hitCells: string[]; found: string[]; highest: number };
/** The game engine, handed in, because the page and the server each keep their own copy of it. */
export type Engine = {
  createBoard: (randomInt: (n: number) => number, options: { guardian?: boolean; bonusWeight?: number; wildReel?: number | null }) => string[][];
  evaluateBoard: (board: string[][], options?: { wildReel?: number | null }) => Scored;
  randomInt: (n: number) => number;
};

export type Award =
  | { kind: "wheel"; index: number; cells: string[] }
  | { kind: "jackpot"; tier: JackpotTier; spins: number; cells: string[] }
  | { kind: "free-spins"; count: number; spins: number; cells: string[] };
/** One free spin: its board, the XP it paid, and the free spins it added to the round. */
export type RoundSpin = { board: string[][]; xp: number; added: number };
export type Round = { start: number; spins: RoundSpin[]; xp: number; best: number };
export type BonusOutcome = { awards: Award[]; wheelXp: number; round: Round | null };

/** The biggest jackpot a scored board hit, or null. */
export function jackpotOn(wins: readonly Win[]): { jackpot: Jackpot; cells: string[] } | null {
  for (const jackpot of [...JACKPOTS].reverse()) {
    const win = wins.find((w) => (jackpot.tier === "major" ? w.type === "sweep" : w.type === "line" && w.count === (jackpot.tier === "grand" ? 6 : 5)));
    if (win) return { jackpot, cells: [...win.cells] };
  }
  return null;
}
/** Free spins a board's 713s are worth. */
export const spinsFor713 = (count: number) => (count >= 4 ? BONUS_RULES.freeSpinsMore : count === 3 ? BONUS_RULES.freeSpins : 0);

function spinsOn(wins: readonly Win[]): Award[] {
  const out: Award[] = [], hit = jackpotOn(wins), bonus = wins.find((w) => w.type === "bonus");
  if (hit) out.push({ kind: "jackpot", tier: hit.jackpot.tier, spins: hit.jackpot.spins, cells: hit.cells });
  if (bonus?.count) out.push({ kind: "free-spins", count: bonus.count, spins: spinsFor713(bonus.count), cells: [...bonus.cells] });
  return out;
}
const spinsIn = (awards: readonly Award[]) => awards.reduce((n, a) => n + (a.kind === "wheel" ? 0 : a.spins), 0);

/** Plays every free spin of a round at once, the ones they add included. No wheel, power-up or Guardian inside a round. */
export function playRound(engine: Engine, start: number): { round: Round; found: string[]; swept: string[] } {
  let pool = Math.min(BONUS_RULES.maxRound, start), xp = 0, best = 0;
  const spins: RoundSpin[] = [], found = new Set<string>(), swept = new Set<string>();
  while (spins.length < pool) {
    const board = engine.createBoard(engine.randomInt, { bonusWeight: BONUS_RULES.bonusWeight }), scored = engine.evaluateBoard(board);
    const grown = Math.min(BONUS_RULES.maxRound, pool + spinsIn(spinsOn(scored.wins)));
    spins.push({ board, xp: scored.xp, added: grown - pool });
    pool = grown; xp += scored.xp; best = Math.max(best, scored.xp);
    scored.found.forEach((id) => found.add(id));
    scored.wins.forEach((w) => { if (w.type === "sweep" && w.symbol) swept.add(w.symbol); });
  }
  return { round: { start: Math.min(BONUS_RULES.maxRound, start), spins, xp, best }, found: [...found], swept: [...swept] };
}

export type PlayedSpin = { board: string[][]; outcome: Scored & { wildReel?: number; bonus?: BonusOutcome } };
/** One complete spin with Bonus Play on. Everything it won is in `outcome.xp`, and the entries added to `wins` carry
 * their own share of it, so saved spins still add up. */
export function playSpin(engine: Engine, { guardian = false, power = null }: { guardian?: boolean; power?: PowerId | null } = {}): PlayedSpin {
  const wildReel = power === "wild-reel" ? engine.randomInt(WILD_REELS) : null;
  const board = engine.createBoard(engine.randomInt, { guardian, bonusWeight: BONUS_RULES.bonusWeight, wildReel });
  return settleSpin(engine, board, { wildReel, power });
}
/** Scores a finished board and plays out what it won. */
export function settleSpin(engine: Engine, board: string[][], { wildReel = null, power = null, wedge }: { wildReel?: number | null; power?: PowerId | null; wedge?: number } = {}): PlayedSpin {
  const scored = engine.evaluateBoard(board, { wildReel });
  const wins = [...scored.wins], found = new Set(scored.found), awards = spinsOn(wins);
  let xp = scored.xp, spins = spinsIn(awards), wheelXp = 0, round: Round | null = null;
  if (power === "candy" && xp > 0) { wins.push({ type: "power", power, xp, cells: [] }); xp *= 2; }
  const both = wins.filter((w) => w.type === "multiplier");
  if (both.length === 2) {
    const index = wedge ?? engine.randomInt(WHEEL_WEDGES.length), prize = WHEEL_WEDGES[index];
    // The wheel opens first, so its free spins join the round that follows.
    awards.unshift({ kind: "wheel", index, cells: both.flatMap((w) => w.cells) });
    if (prize.kind === "xp") wheelXp = prize.amount; else spins += prize.amount;
    wins.push({ type: "wheel", index, xp: wheelXp, cells: [] }); xp += wheelXp;
  }
  for (const a of awards) if (a.kind === "jackpot") wins.push({ type: "jackpot", tier: a.tier, count: a.spins, xp: 0, cells: [] });
  if (spins > 0) {
    const played = playRound(engine, spins);
    round = played.round; xp += round.xp; played.found.forEach((id) => found.add(id));
    wins.push({ type: "free_spins", count: round.spins.length, xp: round.xp, cells: [], ...(played.swept.length ? { swept: played.swept } : {}) });
  }
  return {
    board,
    outcome: { ...scored, wins, xp, found: [...found], ...(wildReel === null ? {} : { wildReel }), ...(awards.length ? { bonus: { awards, wheelXp, round } } : {}) },
  };
}

/** Entries Bonus Play adds to a spin's wins. They have shows of their own, so the reels' win show leaves them out. */
const BONUS_WINS = new Set(["wheel", "jackpot", "free_spins", "power"]);
export const isBonusWin = (win: { type: string }) => BONUS_WINS.has(win.type);
/** XP that arrives after the reels are done: the wheel's and the round's. */
export const laterXp = (bonus: BonusOutcome | null | undefined) => (bonus ? bonus.wheelXp + (bonus.round?.xp ?? 0) : 0);

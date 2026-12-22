import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as rules from '../../../supabase/functions/_shared/legends/bonus-play';
import * as client from './engine';
import * as server from '../../../supabase/functions/_shared/legends/engine';
import { SYMBOL_WEIGHTS } from './config';
import { autoStops } from './auto-spin';
import { bonusPlayOn } from './bonus-on';
import { guestSpin, guestTry } from './guest';
import { PRACTICE_BOARDS, practiceSpin } from './bonus-preview';
import { restAfter, roundTitle } from './free-spins';
import { powerView } from './power-view';
import { inspectWinningLines } from './unity-paths';

const { BONUS_RULES, JACKPOTS, METER_FULL, POWERS, WHEEL_WEDGES } = rules;
/** Repeatable dice, so a failure can be run again. */
const dice = (seed: number) => (n: number) => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n); };
const engine = (seed: number) => ({ createBoard: client.createBoard, evaluateBoard: client.evaluateBoard, randomInt: dice(seed) }) as unknown as rules.Engine;
const LOSER = [['mic', 'tape', 'south-park'], ['vinyl', 'mixer', 'houston'], ['speakers', 'mic', 'tape'], ['vinyl', 'mixer', 'houston'], ['speakers', 'mic', 'tape'], ['vinyl', 'mixer', 'houston']];
/** An engine whose round boards are always this one. */
const fixed = (board: string[][]) => ({ ...engine(1), createBoard: () => board }) as rules.Engine;

describe('the switch', () => {
  it('ships off, and shows only in development until then', () => {
    expect(rules.BONUS_PLAY_LIVE).toBe(false);
    expect(bonusPlayOn({ DEV: false })).toBe(false);
    expect(bonusPlayOn({ DEV: false }, true)).toBe(true);
    expect(bonusPlayOn({ DEV: true })).toBe(true);
  });
  it('leaves the engines dealing and scoring exactly as before when nothing is asked for', () => {
    expect(SYMBOL_WEIGHTS.bonus).toBe(3);
    const board = client.createBoard(dice(7));
    expect(server.createBoard(dice(7))).toEqual(board);
    expect(client.createBoard(dice(7), { bonusWeight: 3 })).toEqual(board);
    expect(client.evaluateBoard(board)).toEqual(client.evaluateBoard(board, { wildReel: null }));
  });
  it('keeps a guest off it to the plain game', () => {
    for (let i = 0; i < 200; i++) expect(guestTry([], false).outcome.wins.some(rules.isBonusWin)).toBe(false);
  });
});

describe('both engines', () => {
  it('agree on every option Bonus Play uses', () => {
    for (let seed = 0; seed < 300; seed++) {
      const options = { bonusWeight: 5, wildReel: seed % 4 === 3 ? null : seed % 4, guardian: seed % 2 === 0 };
      const board = client.createBoard(dice(seed), options);
      expect(server.createBoard(dice(seed), options)).toEqual(board);
      expect(server.evaluateBoard(board, options)).toEqual(client.evaluateBoard(board, options));
    }
  });
  it('let the Wild Reel stand in for a Legend, but never for a sweep', () => {
    const rows = ['wild', 'k-rino', 'mr-cap', 'cl-che', 'dope-e', 'psk-13'], board = rows.map((id, col) => col ? ['mic', id, 'tape'] : ['wild', 'wild', 'wild']);
    const types = (options?: { wildReel?: number | null }) => client.evaluateBoard(board, options).wins.map((w: { type: string }) => w.type);
    expect(types()).not.toContain('unity');
    expect(types({ wildReel: 0 })).toEqual(expect.arrayContaining(['unity', 'supreme']));
    const sweep = ['wild', ...Array(5).fill('k-rino')].map((id, col) => col ? ['mic', id, 'tape'] : ['wild', 'wild', 'wild']);
    expect(client.evaluateBoard(sweep, { wildReel: 0 }).wins.some((w: { type: string }) => w.type === 'sweep')).toBe(false);
    // The Winning Lines panel tells the same story.
    const wins = client.evaluateBoard(board, { wildReel: 0 }).wins;
    expect(inspectWinningLines(board, wins, 0).qualifying).toHaveLength(0);
    expect(inspectWinningLines(board, wins, 0, 0).qualifying.length).toBeGreaterThan(0);
  });
});

describe('what a spin wins', () => {
  const settle = (kind: keyof typeof PRACTICE_BOARDS, wedge = 0) => rules.settleSpin(fixed(LOSER), PRACTICE_BOARDS[kind], { wedge }).outcome;
  it('pays free spins for 713s and for each jackpot', () => {
    expect(client.evaluateBoard(LOSER).wins).toEqual([]);
    expect(settle('free').bonus!.round!.spins).toHaveLength(BONUS_RULES.freeSpins);
    expect([3, 4, 5, 2].map(rules.spinsFor713)).toEqual([8, 15, 15, 0]);
    for (const j of JACKPOTS) {
      const { bonus, wins } = settle(j.tier);
      expect(bonus!.awards.filter((a) => a.kind === 'jackpot')).toMatchObject([{ tier: j.tier, spins: j.spins }]);
      expect(bonus!.round!.spins).toHaveLength(j.spins);
      expect(wins.find((w) => w.type === 'jackpot')).toMatchObject({ tier: j.tier, count: j.spins });
    }
    expect(roundTitle(settle('grand').bonus!.awards)).toEqual({ tier: 'grand', title: 'Grand Jackpot', from: '250 for 6 in a row' });
  });
  it('opens the wheel only for a Double and a Triple together, and pays the wedge it names', () => {
    WHEEL_WEDGES.forEach((prize, wedge) => {
      const plain = client.evaluateBoard(PRACTICE_BOARDS.wheel).xp, { bonus, xp } = settle('wheel', wedge);
      expect(bonus!.awards[0]).toMatchObject({ kind: 'wheel', index: wedge });
      expect(xp).toBe(plain + (prize.kind === 'xp' ? prize.amount : 0));
      expect(bonus!.round?.spins.length ?? 0).toBe(prize.kind === 'spins' ? prize.amount : 0);
    });
    expect(settle('free').bonus!.awards.some((a) => a.kind === 'wheel')).toBe(false);
  });
  it('adds spins inside a round, never past the cap, and opens no wheel there', () => {
    const more = rules.playRound(fixed(PRACTICE_BOARDS.free), 8).round;
    expect(more.spins).toHaveLength(BONUS_RULES.maxRound);
    expect(more.spins[0].added).toBe(8);
    expect(8 + more.spins.reduce((n, s) => n + s.added, 0)).toBe(BONUS_RULES.maxRound);
    expect(more.xp).toBe(BONUS_RULES.maxRound * client.evaluateBoard(PRACTICE_BOARDS.free).xp);
    const wheels = rules.playRound(fixed(PRACTICE_BOARDS.wheel), 4).round;
    expect(wheels.spins).toHaveLength(4);
  });
  it('always adds up: saved wins, round spins and the total agree', () => {
    let rounds = 0;
    for (let seed = 1; seed <= 1500; seed++) {
      const power = ([null, 'candy', 'wild-reel'] as const)[seed % 3], { board, outcome } = rules.playSpin(engine(seed), { power, guardian: seed % 2 === 0 });
      expect(outcome.wins.reduce((n, w) => n + w.xp, 0)).toBe(outcome.xp);
      const own = client.evaluateBoard(board, { wildReel: outcome.wildReel }).xp;
      expect(outcome.xp - rules.laterXp(outcome.bonus)).toBe(power === 'candy' ? own * 2 : own);
      if (power === 'wild-reel') expect(board[outcome.wildReel!]).toEqual(['wild', 'wild', 'wild']);
      const round = outcome.bonus?.round; if (!round) continue;
      rounds++;
      expect(round.start + round.spins.reduce((n, s) => n + s.added, 0)).toBe(round.spins.length);
      expect(round.spins.every((s) => client.evaluateBoard(s.board).xp === s.xp)).toBe(true);
      expect(round.spins.reduce((n, s) => n + s.xp, 0)).toBe(round.xp);
    }
    expect(rounds).toBeGreaterThan(5);
  });
  it('keeps its odds near what was approved', () => {
    const e = engine(99); let free = 0, wheel = 0; const n = 12000;
    for (let i = 0; i < n; i++) { const wins = e.evaluateBoard(e.createBoard(e.randomInt, { bonusWeight: BONUS_RULES.bonusWeight })).wins; if (wins.some((w) => w.type === 'bonus')) free++; if (wins.filter((w) => w.type === 'multiplier').length === 2) wheel++; }
    expect(n / free).toBeGreaterThan(75); expect(n / free).toBeLessThan(135);
    expect(n / wheel).toBeGreaterThan(90); expect(n / wheel).toBeLessThan(180);
  }, 20000);
});

describe('the power-up meter', () => {
  const start = { charge: 0, active: null, left: 0 } as rules.PowerState;
  it('fills, waits for a pick, runs its length and starts again', () => {
    let s = start;
    expect(rules.powerForSpin(s, 'candy')).toEqual({ power: null, picked: false });
    for (let i = 0; i < METER_FULL + 5; i++) s = rules.powerAfterSpin(s, rules.powerForSpin(s, null));
    expect(s).toEqual({ charge: METER_FULL, active: null, left: 0 });
    expect(rules.powerForSpin(s, 'cash')).toEqual({ power: null, picked: false });
    for (const p of POWERS) {
      let run = rules.powerAfterSpin(s, rules.powerForSpin(s, p.id)), spins = 1;
      expect(run).toEqual({ charge: 0, active: p.id, left: p.spins - 1 });
      // Another pick cannot swap or extend the one that is running.
      while (run.active) { expect(rules.powerForSpin(run, 'candy')).toEqual({ power: p.id, picked: false }); run = rules.powerAfterSpin(run, rules.powerForSpin(run, 'candy')); spins++; }
      expect(spins).toBe(p.spins); expect(run).toEqual(start);
    }
  });
  it('says what is happening in words', () => {
    expect(powerView({ charge: METER_FULL - 1, active: null, left: 0 }, null)).toMatchObject({ mode: 'charging', note: '1 more spin to fill it.' });
    expect(powerView({ charge: METER_FULL, active: null, left: 0 }, 'candy')).toMatchObject({ mode: 'ready', title: 'Candy Paint is ready' });
    expect(powerView({ charge: 0, active: 'wild-reel', left: 1 }, null)).toMatchObject({ mode: 'running', note: 'One full reel turns wild. 1 spin left.' });
  });
});

describe('around the reels', () => {
  it('ends an auto run for anything worth watching', () => {
    const balance = { welcomeLeft: 9, dailyLeft: 0, paidSpins: 0 };
    for (const type of ['wheel', 'jackpot', 'free_spins', 'bonus', 'sweep']) expect(autoStops([{ type }], balance)).toBe(true);
    expect(autoStops([{ type: 'power' }, { type: 'line' }], balance)).toBe(false);
  });
  it('gives guests the same rounds without a balance', () => {
    let round = false;
    for (let i = 0; i < 900 && !round; i++) { const spin = guestTry([], true); round = !!spin.outcome.bonus?.round; expect(spin.balance).toEqual(guestSpin([], LOSER).balance); }
    expect(round).toBe(true);
  });
  it('rehearses every award on its own board', () => {
    const base = { collection: [], power: null, armed: null, balance: { welcomeLeft: 3, dailyLeft: 0, paidSpins: 0 } };
    for (const kind of ['free', 'mini', 'major', 'grand', 'wheel'] as const) { const spin = practiceSpin(kind, base); expect(spin.outcome.bonus?.round).toBeTruthy(); expect(spin.balance).toBe(base.balance); }
    expect(practiceSpin('power', { ...base, power: { charge: METER_FULL, active: null, left: 0 }, armed: 'wild-reel' }).power).toEqual({ charge: 0, active: 'wild-reel', left: 19 });
  });
  it('gives a long round quick rests', () => {
    expect(restAfter({ xp: 0, added: 0, turbo: true })).toBeLessThan(restAfter({ xp: 0, added: 0, turbo: false }));
  });
});

describe('the server', () => {
  const sql = readFileSync('drizzle/migrations/0012_legends_bonus_play.sql', 'utf8'), fn = readFileSync('supabase/functions/legends-spin/index.ts', 'utf8');
  it('checks a pick against the saved meter and stays out of reach of the browser', () => {
    expect(sql).toMatch(/FOR UPDATE/); expect(sql).toMatch(/power_changed/); expect(sql).toMatch(/public\.legends_commit_spin\(_user, _key, _board, _outcome\)/);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.legends_commit_play[^;]*FROM PUBLIC, anon, authenticated;/);
    for (const p of POWERS) expect(sql).toContain(`'${p.id}'`);
  });
  it('uses the old path while the switch is off', () => {
    expect(fn).toMatch(/if \(BONUS_PLAY_LIVE\) result = await bonusSpin/); expect(fn).toMatch(/else \{[\s\S]*legends_commit_spin/);
  });
  it('is listed in the migration journal', () => {
    expect(readFileSync('drizzle/migrations/meta/_journal.json', 'utf8')).toContain('0012_legends_bonus_play');
  });
});

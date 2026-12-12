import { describe, expect, it } from "vitest";
import { evaluateBoard } from "./engine";
import { HIT_STEP_MS, STEP_HOLD, freshSteps, hitSchedule, isArtist, tally, type HitWin } from "./hits";

const line = (payline: number, xp: number, cells: string[], symbol = "k-rino"): HitWin => ({ type: "line", payline, xp, symbol, count: cells.length, cells });

describe("hitSchedule", () => {
  it("lets a sixth-reel layered hit finish before replacing its step", () => {
    const cells = Array.from({ length: 6 }, (_, col) => `${col}:0`);
    const steps = hitSchedule([line(1, 750, cells), line(2, 500, cells)]);
    const lastCell = steps[0].cells.at(-1);
    expect(lastCell?.delay).toBe(475);
    expect(steps[1].start).toBe(HIT_STEP_MS);
    expect(steps[1].start).toBeGreaterThanOrEqual((lastCell?.delay ?? 0) + 900);
  });
  it("celebrates Unity, then the 713 Bonus, then lines by XP", () => {
    const wins: HitWin[] = [
      line(1, 50, ["0:1", "1:1", "2:1"]),
      { type: "bonus", xp: 300, count: 3, cells: ["4:0", "0:2", "2:2"] },
      line(4, 150, ["0:0", "1:1", "2:2", "3:2"]),
      { type: "unity", xp: 2000, cells: ["0:1", "1:1", "2:1", "3:1", "4:1", "5:1"] },
    ];
    expect(hitSchedule(wins).map((s) => s.win.type + (s.win.payline ?? ""))).toEqual(["unity", "bonus", "line4", "line1"]);
  });

  it("keeps payline order for equal XP and caps the number of steps", () => {
    const wins = [line(9, 50, ["0:0", "1:0", "2:0"]), line(2, 50, ["0:1", "1:1", "2:1"]), line(3, 50, ["0:2", "1:2", "2:2"])];
    const steps = hitSchedule(wins, { maxWins: 2, perWin: 1000 });
    expect(steps.map((s) => s.win.payline)).toEqual([9, 2]);
    expect(steps.map((s) => s.start)).toEqual([0, 1000]);
  });

  it("pops cells left to right with a per reel delay", () => {
    const [step] = hitSchedule([{ type: "bonus", xp: 300, count: 3, cells: ["5:1", "1:0", "3:2"] }], { cellStagger: 100 });
    expect(step.cells.map((c) => c.key)).toEqual(["1:0", "3:2", "5:1"]);
    expect(step.cells.map((c) => c.delay)).toEqual([0, 200, 400]);
  });

  it("schedules exactly the cells the engine reports", () => {
    const board = Array.from({ length: 6 }, () => ["mic", "mixer", "headphones"]);
    for (let i = 0; i < 4; i++) board[i][1] = "mr-cap";
    const outcome = evaluateBoard(board);
    const steps = hitSchedule(outcome.wins);
    // The top row is six microphones (750 XP), so it plays before the 4x Mr. CAP line (150 XP).
    expect(steps[0].win).toMatchObject({ symbol: "mic", count: 6 });
    const capStep = steps.find((s) => s.win.symbol === "mr-cap")!;
    expect(capStep.cells.map((c) => c.key)).toEqual(["0:1", "1:1", "2:1", "3:1"]);
    expect(isArtist("mr-cap")).toBe(true);
    expect(isArtist("wild")).toBe(false);
  });

  it("plays Double and Triple Bonus last, after every line", () => {
    const board = [['k-rino','mic','vinyl'],['k-rino','headphones','legend'],['k-rino','houston','mic'],['mixer','vinyl','tape'],['legend','speakers','double'],['triple','mic','mixer']];
    const steps = hitSchedule(evaluateBoard(board).wins);
    expect(steps.map((s) => s.win.type)).toEqual(["line", "multiplier", "multiplier"]);
    expect(steps.slice(1).map((s) => s.win.symbol)).toEqual(["double", "triple"]);
  });

  it("never cuts the multiplier finale when the regular wins hit the cap", () => {
    const wins: HitWin[] = [1, 2, 3, 4, 5].map((p) => line(p, 50, ["0:0", "1:0", "2:0"]));
    wins.push({ type: "multiplier", symbol: "triple", multiplier: 3, xp: 500, cells: ["5:2"] });
    const steps = hitSchedule(wins, { maxWins: 4 });
    expect(steps).toHaveLength(5);
    expect(steps[4].win.symbol).toBe("triple");
  });

  it("returns nothing for a losing spin", () => {
    expect(hitSchedule([])).toEqual([]);
  });
});

describe("freshSteps", () => {
  const kind = (key: string) => (key.endsWith(":0") ? "artist" : key.endsWith(":2") ? "vinyl" : "flat") as "artist" | "vinyl" | "flat";
  it("never presents a cell twice when wins overlap", () => {
    const steps = freshSteps(hitSchedule([line(1, 750, ["0:1", "1:1", "2:1", "3:1"]), line(4, 500, ["0:1", "1:1", "2:2"]), line(5, 100, ["0:1", "1:1", "2:1"])]));
    expect(steps.map((s) => s.fresh.map((c) => c.key))).toEqual([["0:1", "1:1", "2:1", "3:1"], ["2:2"], []]);
    const shown = steps.flatMap((s) => s.fresh.map((c) => c.key));
    expect(new Set(shown).size).toBe(shown.length);
    // Every scheduled cell is still part of its step, so its line can be focused and it stays latched.
    expect(steps[2].cells).toHaveLength(3);
  });
  it("strikes fresh cells left to right from the first fresh reel", () => {
    const [, second] = freshSteps(hitSchedule([line(1, 750, ["0:1", "1:1"]), line(2, 500, ["0:1", "1:1", "2:1", "3:1", "4:1"])]));
    expect(second.fresh.map((c) => [c.key, c.delay])).toEqual([["2:1", 0], ["3:1", 95], ["4:1", 190]]);
  });
  it("gives each step only the time its own cells need", () => {
    const steps = freshSteps(hitSchedule([line(1, 900, ["0:0", "1:0", "2:0"]), line(2, 800, ["0:2", "1:2", "2:2"]), line(3, 700, ["0:1", "1:1", "2:1"]), line(4, 600, ["0:1", "1:1", "2:1"])]), kind);
    expect(steps.map((s) => s.hold)).toEqual([HIT_STEP_MS, 190 + STEP_HOLD.vinyl, 190 + STEP_HOLD.flat, STEP_HOLD.none]);
    expect(steps[3].hold).toBeLessThan(700);
  });
  it("always presents a multiplier finale, even on cells already struck", () => {
    const steps = freshSteps(hitSchedule([line(1, 300, ["0:1", "1:1", "2:1"]), { type: "multiplier", xp: 0, multiplier: 2, cells: ["1:1"] }]));
    expect(steps[1].win.type).toBe("multiplier");
    expect(steps[1].fresh.map((c) => c.key)).toEqual(["1:1"]);
  });
});

describe("tally", () => {
  it("starts at zero and ends on exactly the decided amount", () => {
    for (const total of [1, 999, 26750, 123457]) {
      expect(tally(total, 0)).toBe(0);
      expect(tally(total, 1)).toBe(total);
      expect(tally(total, 1.4)).toBe(total);
    }
  });
  it("never goes backwards or past the amount, speeds up and then slows", () => {
    const total = 26750, values = Array.from({ length: 101 }, (_, i) => tally(total, i / 100));
    values.forEach((value, i) => { expect(value).toBeLessThanOrEqual(total); if (i) expect(value).toBeGreaterThanOrEqual(values[i - 1]); });
    const early = values[10] - values[0], middle = values[55] - values[45], late = values[100] - values[90];
    expect(middle).toBeGreaterThan(early * 5);
    expect(middle).toBeGreaterThan(late * 5);
  });
});

import { describe, expect, it } from "vitest";
import {
  ARTISTS, EDITION_SIZE, cardId, distinctArtists, editionLabel, emptyState, nextSerial,
  parseState, purchase, remaining, soldOut, tokenNumber, type DemoState,
} from "./model";

const buy = (state: DemoState, i: number, times = 1) => {
  for (let n = 0; n < times; n++) state = purchase(state, i).state;
  return state;
};

describe("Series 01 preview rules", () => {
  it("has 12 artists with card IDs SPC-S01-001 through SPC-S01-012", () => {
    expect(ARTISTS).toHaveLength(12);
    expect(cardId(0)).toBe("SPC-S01-001");
    expect(cardId(11)).toBe("SPC-S01-012");
  });

  it("starts every artist at edition 01/87", () => {
    expect(nextSerial(emptyState(), 3)).toBe(1);
    expect(editionLabel(1)).toBe("01/87");
  });

  it("gives repeat copies of one artist the next serial each time", () => {
    const first = purchase(emptyState(), 1);
    const second = purchase(first.state, 1);
    expect(first.copy).toEqual({ i: 1, s: 1 });
    expect(second.copy).toEqual({ i: 1, s: 2 });
    expect(second.state.items).toEqual([{ i: 1, s: 2 }, { i: 1, s: 1 }]);
  });

  it("numbers tokens as (one-based artist index - 1) * 87 + serial", () => {
    expect(tokenNumber({ i: 0, s: 1 })).toBe(1);
    expect(tokenNumber({ i: 1, s: 2 })).toBe(89);
    expect(tokenNumber({ i: 11, s: 87 })).toBe(1044);
  });

  it("counts distinct artists, not copies, toward the 12", () => {
    const state = buy(buy(emptyState(), 1, 3), 4);
    expect(state.items).toHaveLength(4);
    expect(distinctArtists(state)).toBe(2);
  });

  it("sells out an artist at 87 and refuses the 88th copy", () => {
    const state = buy(emptyState(), 2, EDITION_SIZE);
    expect(remaining(state, 2)).toBe(0);
    expect(soldOut(state, 2)).toBe(true);
    expect(nextSerial(state, 2)).toBeNull();
    const extra = purchase(state, 2);
    expect(extra.copy).toBeNull();
    expect(extra.state.items).toHaveLength(EDITION_SIZE);
    expect(soldOut(state, 3)).toBe(false);
  });

  it("restores a saved demo set and discards a tampered one", () => {
    const state = buy(buy(emptyState(), 0, 2), 5);
    expect(parseState(JSON.stringify(state))).toEqual(state);
    expect(parseState(null)).toEqual(emptyState());
    expect(parseState("not json")).toEqual(emptyState());
    expect(parseState(JSON.stringify({ items: [{ i: 0, s: 40 }] }))).toEqual(emptyState());
    expect(parseState(JSON.stringify({ items: [{ i: 0, s: 1 }, { i: 0, s: 1 }, { i: 99, s: 1 }] })).items).toEqual([{ i: 0, s: 1 }]);
  });
});

import { describe, expect, it } from "vitest";
import { road } from "./freeway-path";
import { signsFor } from "./overpass";

const routes = (w: number, h: number, options = {}) => signsFor(road(w, h, false), options).map((s) => s[1]);

describe("overhead freeway signs", () => {
  it("puts signs on the upper road only", () => {
    expect(signsFor(road(1920, 335, true))).toEqual([]);
  });
  it("always carries the 610 centre sign on the compact road, and only that one", () => {
    for (const w of [393, 834, 1024]) expect(routes(w, 208, { compact: true })).toEqual(["610"]);
  });
  it("keeps all three signs where the gutter beside the cabinet has room", () => {
    expect(routes(2097, 342, { gutter: 388 })).toEqual(["45", "69", "610"]);
  });
  it("centres side signs in a tight gutter and drops them when they would be cut", () => {
    const tight = signsFor(road(1650, 279, false), { gutter: 165 });
    expect(tight.map((s) => s[1])).toEqual(["45", "69", "610"]);
    expect(tight[0][0]).toBeCloseTo(82.5);
    expect(tight[1][0]).toBeCloseTo(1650 - 82.5);
    expect(routes(1440, 279, { gutter: 60 })).toEqual(["610"]);
  });
});

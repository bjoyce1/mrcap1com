import { describe, expect, it } from "vitest";
import { CITY_LANES, laneFrames, stagger } from "./traffic";

const lanes = [...CITY_LANES.left, ...CITY_LANES.right];
const parse = (f: Keyframe) => {
  const m = /rotate\((-?[\d.]+)deg\) scaleX\((-?1)\)/.exec(String(f.transform))!;
  return { angle: Number(m[1]), facing: Number(m[2]) };
};

describe("distant skyline traffic", () => {
  it("faces each car along its lane without ever turning through 180 degrees", () => {
    for (const lane of lanes) {
      const frames = laneFrames(lane, 300, 600).map(parse);
      const leftbound = lane.points[lane.points.length - 1][0] < lane.points[0][0];
      for (const f of frames) {
        expect(f.facing).toBe(leftbound ? -1 : 1);
        expect(Math.abs(f.angle)).toBeLessThan(90);
      }
      for (let i = 1; i < frames.length; i++) expect(Math.abs(frames[i].angle - frames[i - 1].angle)).toBeLessThan(90);
    }
  });
  it("gives the same registration for the same size, so a resize back never rerolls", () => {
    for (const lane of lanes) expect(laneFrames(lane, 412, 818)).toEqual(laneFrames(lane, 412, 818));
  });
  it("keeps a stable stagger with every car in its own slot", () => {
    lanes.forEach((lane, n) => {
      const at = Array.from({ length: lane.cars }, (_, i) => stagger(n, i, lane.cars));
      expect(at).toEqual(Array.from({ length: lane.cars }, (_, i) => stagger(n, i, lane.cars)));
      at.forEach((v, i) => {
        expect(v).toBeGreaterThan(0);
        expect(v).toBeLessThan(1);
        if (i) expect(v - at[i - 1]).toBeGreaterThan(0.5 / lane.cars);
      });
    });
  });
});

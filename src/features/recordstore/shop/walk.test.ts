import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { STOPS } from "./path";
import { DoorWalk, doorFor, DOORWAY } from "./walk";

const V = (p: readonly number[]) => new THREE.Vector3(p[0], p[1], p[2]);
const pose = (s: (typeof STOPS)[number]) => ({ eye: V(s.eye), look: V(s.look) });
const [street, ...inside] = STOPS;
/** Shoulder room either side, for the sway of the camera. */
const ROOM = 0.38;

const clears = (at: (t: number) => THREE.Vector3) => {
  let crossed = 0;
  for (let i = 0; i <= 600; i++) {
    const p = at(i / 600);
    if (p.z > 0.05 || p.z < DOORWAY.inner - 0.05) continue;
    crossed++;
    expect(p.x).toBeGreaterThan(DOORWAY.left + ROOM);
    expect(p.x).toBeLessThan(DOORWAY.right - ROOM);
    expect(doorFor(p.z)).toBe(1);
  }
  expect(crossed).toBeGreaterThan(0);
};

describe("walking in", () => {
  for (const s of inside) {
    it(`goes through the open door to ${s.name}, and back out`, () => {
      for (const [a, b] of [[street, s], [s, street]]) {
        const w = new DoorWalk(pose(a), pose(b)), eye = V([0, 0, 0]), look = V([0, 0, 0]);
        clears((t) => (w.at(t, eye, look), eye.clone()));
        w.at(0, eye, look);
        expect(eye.distanceTo(V(a.eye))).toBeLessThan(0.001);
        w.at(1, eye, look);
        expect(eye.distanceTo(V(b.eye))).toBeLessThan(0.001);
        expect(look.distanceTo(V(b.look))).toBeLessThan(0.001);
      }
    });
  }
  it("goes through the door when you scroll in, too", () => {
    const c = STOPS[1], line = new THREE.CatmullRomCurve3([V(street.eye), ...c.via!.map((x) => V(x.eye)), V(c.eye)], false, "centripetal");
    clears((t) => line.getPoint(t));
  });
  it("keeps the door shut until you step up to it", () => {
    expect(doorFor(street.eye[2])).toBe(0);
  });
});

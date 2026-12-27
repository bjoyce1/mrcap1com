import * as THREE from "three";
import { clamp, lerp, smooth } from "./spring";

/** The opening in the shop front, in meters. The wall runs from z 0 back to `inner`. */
export const DOORWAY = { left: 1.1, right: 2.15, middle: 1.625, inner: -0.25 };
const WALL = DOORWAY.inner / 2;
// close together either side of the wall, so the path is straight as it crosses
const STEP = new THREE.Vector3(DOORWAY.middle - 0.025, 1.57, 0.7);
const MAT = new THREE.Vector3(DOORWAY.middle - 0.025, 1.6, -0.6);
const SEE_DOOR = new THREE.Vector3(DOORWAY.middle, 1.36, -1.6);
const SEE_ROOM = new THREE.Vector3(1.05, 1.34, -4.8);

export const outside = (z: number) => z > WALL;

/** How far the door stands open for someone at this distance: it starts to swing as you step up to it. */
export const doorFor = (z: number) => smooth(6, 2.3, z);

/** A walk between the street and the shop floor. It goes through the doorway, whichever way you are headed. */
export class DoorWalk {
  private line: THREE.CatmullRomCurve3;
  private step = 0;
  private inward: boolean;
  private seeOut: THREE.Vector3;
  private seeIn: THREE.Vector3;

  constructor(from: { eye: THREE.Vector3; look: THREE.Vector3 }, to: { eye: THREE.Vector3; look: THREE.Vector3 }) {
    this.inward = from.eye.z > to.eye.z;
    const [a, b] = this.inward ? [from, to] : [to, from];
    this.seeOut = a.look.clone();
    this.seeIn = b.look.clone();
    const pts = [a.eye.clone()];
    if (a.eye.z > STEP.z + 0.5) pts.push(STEP);
    if (b.eye.z < MAT.z - 0.3) pts.push(MAT);
    if (b.eye.z < -5 && b.eye.x < 0.4) pts.push(new THREE.Vector3(0.95, 1.64, -3.7)); // around the bins
    this.line = new THREE.CatmullRomCurve3([...pts, b.eye.clone()], false, "centripetal");
    const p = new THREE.Vector3();
    while (this.step < 1 && this.line.getPointAt(this.step, p).z > STEP.z) this.step = Math.min(1, this.step + 0.01);
  }

  /** Where you are at `t` (0 to 1). Returns how far along you are from the street (0) to the shop floor (1), for blending the lens. */
  at(t: number, eye: THREE.Vector3, look: THREE.Vector3): number {
    const d = this.step, pace = (x: number) => d * smooth(0, 0.58, x) + (1 - d) * smooth(0.4, 1, x);
    const p = clamp(this.inward ? pace(clamp(t)) : pace(1 - clamp(t)));
    this.line.getPointAt(p, eye);
    look.copy(this.seeOut)
      .lerp(SEE_DOOR, smooth(0, Math.max(0.01, d * 0.7), p))
      .lerp(SEE_ROOM, smooth(d * 0.7, lerp(d, 1, 0.4), p))
      .lerp(this.seeIn, smooth(lerp(d, 1, 0.25), 1, p));
    return smooth(d, 1, p);
  }
}

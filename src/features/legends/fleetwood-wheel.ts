// The slab's wheel: laced wires, hub and the long chrome pokes, built as real geometry so it can turn on its axle.
// One unit is the radius of the gold tire stripe. The axle is +z and points away from the car.
import * as T from 'three';

const TAU = Math.PI * 2;
/** Chrome under a Houston dusk: pale sky above, a hot band, a dark skyline, warm road below. */
function chrome() {
  const size = 160, canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!, sky = c.createLinearGradient(0, 0, 0, size);
  for (const [at, color] of [[0, '#6f76a6'], [.2, '#c3c8e6'], [.36, '#fffdf6'], [.45, '#e9c9cf'], [.52, '#2b2030'], [.6, '#4c3547'], [.72, '#d09a72'], [.8, '#8c6a62'], [1, '#1d1724']] as const) sky.addColorStop(at, color);
  c.fillStyle = sky; c.fillRect(0, 0, size, size);
  const spot = c.createRadialGradient(size * .33, size * .27, 1, size * .33, size * .27, size * .2);
  spot.addColorStop(0, '#ffffff'); spot.addColorStop(1, '#ffffff00'); c.fillStyle = spot; c.fillRect(0, 0, size, size);
  const rim = c.createRadialGradient(size / 2, size / 2, size * .36, size / 2, size / 2, size * .5);
  rim.addColorStop(0, '#0a071000'); rim.addColorStop(1, '#0a0710d9'); c.fillStyle = rim; c.fillRect(0, 0, size, size);
  const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; return map;
}
/** A straight rod between two points, thicker at `ra` than at `rb`. */
function rod(a: T.Vector3, b: T.Vector3, ra: number, rb: number, sides: number) {
  const g = new T.CylinderGeometry(rb, ra, a.distanceTo(b), sides, 1, true), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return g.applyQuaternion(q).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
function join(parts: T.BufferGeometry[]) {
  const position: number[] = [], normal: number[] = [], index: number[] = []; let base = 0;
  for (const part of parts) {
    const p = part.getAttribute('position'), n = part.getAttribute('normal'), at = part.getIndex();
    for (let i = 0; i < p.count; i++) { position.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(n.getX(i), n.getY(i), n.getZ(i)); }
    if (at) for (let i = 0; i < at.count; i++) index.push(at.getX(i) + base);
    base += p.count; part.dispose();
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); g.setIndex(index);
  return g;
}
const polar = (r: number, a: number, z: number) => new T.Vector3(r * Math.cos(a), r * Math.sin(a), z);
/** Where the pokes meet the cap, along the axle. */
export const POKE = .8;

export function buildSwanga(opts: { lacing: boolean; cap: boolean }) {
  const matcap = chrome(), paint = (color: string) => new T.MeshMatcapMaterial({ matcap, color, toneMapped: false, side: T.DoubleSide });
  const bright = paint('#ffffff'), wire = paint('#d6d2dc'), shade = paint('#59505f'), dark = new T.MeshBasicMaterial({ color: '#0d0a13', toneMapped: false });
  const hub = new T.Group(), spin = new T.Group(); hub.add(spin);
  const add = (g: T.BufferGeometry, m: T.Material, to: T.Object3D = spin) => { const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; to.add(o); return o; };
  if (opts.lacing) {
    // An unseen plate around the lip hides the parts of the barrel that sit behind the tire.
    const lip = add(new T.RingGeometry(.76, .99, 90, 1), new T.MeshBasicMaterial({ colorWrite: false }), hub); lip.renderOrder = 4; lip.position.z = -.004;
    add(new T.CircleGeometry(.7, 72).translate(0, 0, -.12), dark, hub);
    // The barrel does not visibly turn; the wires crossing it do.
    add(new T.CylinderGeometry(.765, .7, .12, 72, 1, true).rotateX(Math.PI / 2).translate(0, 0, -.06), shade, hub);
    add(new T.TorusGeometry(.758, .013, 8, 90), bright, hub);
    const wires: T.BufferGeometry[] = [], count = 32;
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU, half = TAU / count / 2;
      wires.push(rod(polar(.2, a + .5, .05), polar(.75, a, -.035), .0095, .0085, 5));
      wires.push(rod(polar(.2, a - .5 + half, .02), polar(.75, a + half, -.045), .0095, .0085, 5));
      wires.push(rod(polar(.2, a, -.1), polar(.735, a + half * .5, -.1), .008, .008, 4));
    }
    add(join(wires), wire).renderOrder = 6;
  }
  const body = [new T.CylinderGeometry(.21, .24, .13, 40).rotateX(Math.PI / 2).translate(0, 0, -.02), new T.TorusGeometry(.4, .017, 8, 64).translate(0, 0, .07),
    new T.CylinderGeometry(.07, .12, POKE - .04, 28, 1, true).rotateX(Math.PI / 2).translate(0, 0, (POKE + .04) / 2)];
  const pokes = 10;
  for (let i = 0; i < pokes; i++) {
    const a = i / pokes * TAU;
    body.push(rod(polar(.4, a, .07), polar(.1, a, POKE), .025, .019, 10));
    body.push(rod(polar(.2, a, 0), polar(.41, a, .07), .014, .018, 6));
  }
  add(join(body), bright);
  if (opts.cap) {
    add(new T.CylinderGeometry(.132, .124, .07, 36).rotateX(Math.PI / 2).translate(0, 0, POKE + .03), bright);
    add(new T.SphereGeometry(.13, 32, 16, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0, 0, POKE + .06), bright);
  }
  // Always blended, so fading them never compiles a new shader in the middle of the drive.
  const lace = [wire, shade, dark]; for (const m of lace) m.transparent = true;
  return {
    hub, spin,
    /** At road speed the fine wires melt into a haze; the pokes stay readable. 1 is sharp. */
    sharpness(k: number) { for (const m of lace) { m.opacity = k; m.visible = k > .02; } },
  };
}

import * as THREE from "three";

/** What Blender hands over: baked meshes plus where the fixtures stand. Blender's (x, y, z) is (x, z, -y) here. */
export interface ShopMeta {
  crates: number[];
  hero: number;
  bin: [number, number, number];
  cdRow: number;
  cdGap: [number, number];
  slots: number[];
  slotX: number;
  slotZ: number;
  tt: [number, number];
  hifiZ: number;
  counterZ: number;
  wall: { x: number; z: number; size: number; pitch: number };
  lpad: { x: number; y: number };
  reg: { x: number; y: number; dz: number; w: number; h: number };
  easel: { x: number; y: number };
}
interface Part {
  at: number;
  lo: number[];
  hi: number[];
  n: number;
  tri: number;
  uv: boolean;
}

/** Undo pack.mjs: byte planes back to delta-coded 16-bit values, deltas back to numbers. */
export function unpack(buf: ArrayBuffer): { meta: ShopMeta; geo: Record<string, THREE.BufferGeometry> } {
  const len = new DataView(buf).getUint32(0, true);
  const { parts, ...meta } = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))) as { parts: Record<string, Part> } & ShopMeta;
  const u8 = new Uint8Array(buf, 4 + len);
  const geo: Record<string, THREE.BufferGeometry> = {};
  for (const [k, p] of Object.entries(parts)) {
    let at = p.at;
    const read = (n: number, each: (v: number, i: number) => void) => {
      for (let i = 0; i < n; i++) each(u8[at + i] | (u8[at + n + i] << 8), i);
      at += n * 2;
    };
    const pos = new Float32Array(p.n * 3);
    for (let a = 0; a < 3; a++) {
      let l = 0;
      const s = (p.hi[a] - p.lo[a]) / 65535;
      read(p.n, (d, i) => {
        l = (l + d) & 65535;
        pos[i * 3 + a] = p.lo[a] + l * s;
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    if (p.uv) {
      const uv = new Uint16Array(p.n * 2);
      for (let a = 0; a < 2; a++) {
        let l = 0;
        read(p.n, (d, i) => {
          l = (l + d) & 65535;
          uv[i * 2 + a] = l;
        });
      }
      g.setAttribute("uv", new THREE.BufferAttribute(uv, 2, true));
      // how polished each surface is: mirror strength in the high byte, blur in the low one
      const sh = new Uint8Array(p.n * 2);
      let l = 0;
      read(p.n, (d, i) => {
        l = (l + d) & 65535;
        sh[i * 2] = l >> 8;
        sh[i * 2 + 1] = l & 255;
      });
      g.setAttribute("shine", new THREE.BufferAttribute(sh, 2, true));
    }
    const idx = new Uint32Array(p.tri * 3);
    let hi = 0;
    read(p.tri * 3, (d, i) => {
      idx[i] = hi - d;
      if (d === 0) hi++;
    });
    g.setIndex(new THREE.BufferAttribute(p.n < 65536 ? new Uint16Array(idx) : idx, 1));
    if (p.uv) g.computeVertexNormals();
    geo[k] = g;
  }
  return { meta, geo };
}

export async function loadShop(url: string, signal?: AbortSignal) {
  const res = await fetch(url, { signal });
  if (!res.ok || !res.body) throw new Error(`shop.bin ${res.status}`);
  return unpack(await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}

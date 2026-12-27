import * as THREE from "three";
import type { Card, Sleeve } from "../stock";
import { loadShop, type ShopMeta } from "./loadShop";
import { bakedMaterial, Look, mirror } from "./look";
import { LP, makeBeam, makeCase, makeDisc, makeMeters, makeTape, makeTurntable, makeWindow, paper, sleeveGeometry, type Disc, type JewelCase } from "./models";
import { detent, STOPS, whereAt, type Plan, type StopId } from "./path";
import { backTexture, dividerTexture, dotTexture, footTexture, glassTexture } from "./print";
import type { Sfx } from "./sfx";
import { clamp, lerp, smooth, Spring } from "./spring";
import { doorFor, DoorWalk, outside } from "./walk";

export type Hit = { kind: "card" | "wall" | "poster" | "cd" | "slot"; i: number } | { kind: "platter" | "deck" | "easel" | "held" | "door"; i: 0 };
type Atlas = "ext" | "room" | "furn" | "back";
export interface Assets extends Record<Atlas, string> {
  shop: string;
  glow: string;
  sky: string;
  /** sharper bakes, swapped in once the shop is open */
  fine?: Record<Atlas, string>;
}
export interface Stock {
  plan: Plan;
  cards: Card[];
  cds: Sleeve[];
  wall: Sleeve[];
  posters: Sleeve[];
  slots: { cover: string | null }[];
  easel: Sleeve | null;
}
export interface ShopOptions {
  canvas: HTMLCanvasElement;
  assets: Assets;
  stock: Stock;
  /** right-sized cover for a sleeve; `big` when it is held up close */
  cover: (url: string | null, big?: boolean) => string;
  sfx: Sfx;
  low: boolean;
  /** no gliding camera and no drop sequence */
  calm: boolean;
  onReady: () => void;
  /** a walk through the door has started, and takes this many seconds */
  onWalk?: (seconds: number) => void;
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HALF = Math.PI / 2;
const LEAN = 0.46; // how far the crate leans back, close to square with the camera
const FWD = 1.2; // a flipped sleeve resting on the front board
const UP = V(0, 1, 0);

type Pose = { eye: THREE.Vector3; look: THREE.Vector3; fov: number; sx: number; sy: number };
/** Past this view angle a narrow screen steps back instead of going wider. */
const WIDEST = 60;
type CardObj = { root: THREE.Group; mesh: THREE.Mesh; front?: ReturnType<typeof paper>; back?: ReturnType<typeof paper>; big?: boolean };
interface Held {
  kind: "card" | "cd";
  i: number;
  k: Spring;
  yaw: Spring;
  pitch: Spring;
  open: Spring;
  leaving: boolean;
  /** picked from out on the street: comes out of the crate once you are inside */
  late?: boolean;
}

export class Shop {
  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(45, 1, 0.02, 90);
  private meta!: ShopMeta;
  private tex = new Map<string, THREE.Texture>();
  private loader = new THREE.TextureLoader();
  private legs: { eye: THREE.CatmullRomCurve3; look: THREE.CatmullRomCurve3 }[] = [];
  private outside = new THREE.Group();
  private door = new THREE.Group();
  private swing = new Spring(0, 0.6, 0.72);
  private queued: { u: number; dur: number } | null = null;
  private neon: { mesh: THREE.Mesh; base: THREE.Color }[] = [];
  private glow!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private cards: CardObj[] = [];
  private cases: (JewelCase & { home: THREE.Vector3; homeQ: THREE.Quaternion })[] = [];
  private buttons: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  private pick: THREE.Object3D[] = [];
  /** everything that steps back when a record is in your hands */
  private room: { m: THREE.Material & { color: THREE.Color }; base: THREE.Color }[] = [];
  private focus = new Spring(0, 0.6, 1);
  private disc!: Disc;
  private tt!: ReturnType<typeof makeTurntable>;
  private tape!: ReturnType<typeof makeTape>;
  private meters!: ReturnType<typeof makeMeters>;
  private motes!: THREE.Points;
  private look: Look;
  private baked = {} as Record<Atlas, THREE.MeshBasicMaterial[]>;
  private puddles = new THREE.Group();
  private rim = new THREE.PointLight(0x9a4dff, 0, 0, 2);
  private window!: ReturnType<typeof makeWindow>;
  private counterLp!: THREE.Mesh;
  private landing = new Spring(0, 0.5, 0.82);
  private onCounter: string | null = null;
  private handAt = 0.5;
  private walked = 0;
  private stride = 0;
  private lastEye = V();
  private key = new THREE.PointLight(0xffe9d2, 6, 0, 2);
  private ray = new THREE.Raycaster();

  private u = 0;
  private uTo = 0;
  private crate = new Spring(0, 0.3, 0.74);
  private crateLast = 0;
  private belled = false;
  private flight: { t: number; dur: number; from: Pose; to: number; door: boolean; walk?: DoorWalk; walkTo?: number } | null = null;
  private px = new Spring(0, 0.9, 1);
  private py = new Spring(0, 0.9, 1);
  private held: Held | null = null;
  private ghosts: Held[] = [];
  private hover: Hit | null = null;
  private lift = new Spring(0, 0.35, 0.8);
  private armLift = new Spring(1, 0.32, 1);
  private armAt = new Spring(1.05, 0.62, 1);
  private spin = new Spring(0, 1.1, 1);
  private tapeIn = new Spring(0, 0.6, 0.86);
  private seq: { t: number; from: THREE.Vector3; fromQ: THREE.Quaternion; needle: () => void; dropped: boolean; sleeve: Held | null } | null = null;
  private onPlatter = false;
  private player = { playing: false, progress: 0, slowed: false, slot: -1 };
  private pose: Pose = { eye: V(), look: V(), fov: 45, sx: 0, sy: 0 };

  private raf = 0;
  private last = 0;
  private running = false;
  private w = 1;
  private h = 1;
  private dpr = 1;
  private slow = 0;
  private time = 0;
  private dead = false;
  private ready = false;

  constructor(private o: ShopOptions) {
    this.r = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: false, powerPreference: "high-performance" });
    this.r.toneMapping = THREE.NoToneMapping;
    this.r.setClearColor(0x0c0714);
    this.look = new Look(this.r, o.low);
    const native = window.devicePixelRatio || 1;
    this.dpr = o.low ? Math.min(native, 1.6) : Math.min(1.8, Math.max(1.5, native));
    STOPS.forEach((s, i) => {
      const p = STOPS[Math.max(0, i - 1)], via = s.via ?? [];
      const line = (k: "eye" | "look") => new THREE.CatmullRomCurve3([V(...p[k]), ...via.map((x) => V(...x[k])), V(...s[k])], false, "centripetal");
      this.legs.push({ eye: line("eye"), look: line("look") });
    });
    this.resize();
  }

  // ---------------------------------------------------------------- building
  async load() {
    const a = this.o.assets;
    await Promise.all(["400 40px Anton", "600 30px Archivo", '400 24px "Space Mono"'].map((f) => document.fonts?.load(f).catch(() => null)));
    const [{ meta, geo }, ext, room, furn, back, glow] = await Promise.all([loadShop(a.shop), this.image(a.ext), this.image(a.room), this.image(a.furn), this.image(a.back), this.image(a.glow)]);
    if (this.dead) return;
    this.meta = meta;
    const baked = (k: Atlas, map: THREE.Texture, kind: "in" | "street" | "puddle" = "in") => {
      const m = bakedMaterial(map, kind);
      (this.baked[k] ??= []).push(m);
      if (kind === "in") this.room.push({ m, base: new THREE.Color(0xffffff) });
      return m;
    };
    this.outside.add(new THREE.Mesh(geo.ext, baked("ext", ext, "street")));
    // the door hangs on its right-hand jamb
    const hinge = V(2.15, 0, -0.105);
    const leaf = new THREE.Mesh(geo.door.translate(-hinge.x, 0, -hinge.z), baked("ext", ext));
    const glassMat = new THREE.MeshBasicMaterial({ map: glassTexture(), transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.54), glassMat);
    doorGlass.position.set(1.625 - hinge.x, 1.39, 0);
    doorGlass.renderOrder = 1;
    this.door.position.copy(hinge);
    this.door.add(leaf, doorGlass);
    this.door.userData.hit = { kind: "door", i: 0 };
    this.pick.push(this.door);
    this.scene.add(this.door);
    for (const x of [-2.583, -1.35, -0.117]) {
      const g = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.84), glassMat);
      g.position.set(x, 1.58, -0.1);
      g.renderOrder = 1;
      this.outside.add(g);
    }
    this.scene.add(new THREE.Mesh(geo.room, baked("room", room)), new THREE.Mesh(geo.furn, baked("furn", furn)), new THREE.Mesh(geo.back, baked("back", back)));

    // neon: the tube burns pale, the air around it holds the color
    for (const [k, c] of [["neonA", new THREE.Color(1.9, 0.95, 3.6)], ["neonB", new THREE.Color(3.4, 1.75, 0.62)]] as const) {
      const m = new THREE.Mesh(geo[k], new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
      this.neon.push({ mesh: m, base: c.clone() });
      this.outside.add(m);
    }
    // the whole front again, upside down under the wet street
    this.puddles.scale.y = -1;
    this.puddles.add(new THREE.Mesh(geo.ext, baked("ext", ext, "puddle")), ...this.neon.map((n) => new THREE.Mesh(n.mesh.geometry, new THREE.MeshBasicMaterial({ color: n.base.clone().multiplyScalar(0.2), toneMapped: false }))));
    this.outside.add(this.puddles);
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(9, 3), new THREE.MeshBasicMaterial({ map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.glow.position.set(0, 3.43, 0.25);
    this.glow.renderOrder = 2;
    this.outside.add(this.glow);
    const tube = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 0.75, 3.4), toneMapped: false });
    const line = (len: number, x: number, z: number, along: "x" | "z") => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, len, 8), tube);
      m.rotation.set(along === "z" ? HALF : 0, 0, along === "x" ? HALF : 0);
      m.position.set(x, 2.83, z);
      this.scene.add(m);
    };
    line(7.3, -3.655, -3.92, "z");
    line(7.3, 3.655, -3.92, "z");
    line(7.3, 0, -7.555, "x");

    void this.image(a.sky).then((t) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshBasicMaterial({ map: t, color: 0xb9a9d6, depthWrite: false }));
      m.position.set(0, 20, -28);
      m.renderOrder = -1;
      const low = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ map: t, color: 0x241d33, depthWrite: false }));
      low.position.copy(m.position);
      low.renderOrder = -1;
      this.puddles.add(low);
      this.outside.add(m);
    });
    this.scene.add(this.outside);

    this.key.position.set(0, 3, 4);
    this.scene.add(this.key, this.rim, new THREE.HemisphereLight(0xf3ebff, 0x6a4a40, 1));
    this.reflections();
    this.furnish();
    this.stock();
    this.ready = true;
    this.scroll(this.queued ? 0 : this.uTo, true);
    this.belled = this.swing.x > 0.18;
    this.r.compile(this.scene, this.cam);
    this.frame(0);
    this.o.onReady();
    if (this.queued) this.fly(this.queued.u, this.queued.dur);
    this.queued = null;
    void this.sharpen();
  }

  /** Bring in the sharp bakes one at a time, while the camera is standing still. */
  private async sharpen() {
    const fine = this.o.assets.fine;
    if (!fine) return;
    for (const k of ["ext", "furn", "back", "room"] as const) {
      const t = await this.image(fine[k]).catch(() => null);
      if (!t || this.dead) return;
      await (t.image as HTMLImageElement).decode?.().catch(() => {});
      for (let i = 0; i < 40 && (this.stride > 0.05 || this.held); i++) await new Promise((r) => setTimeout(r, 150));
      if (this.dead) return;
      this.r.initTexture(t);
      const old = this.baked[k][0].map;
      for (const m of this.baked[k]) m.map = t;
      old?.dispose();
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  private image(url: string): Promise<THREE.Texture> {
    const hit = this.tex.get(url);
    if (hit) return Promise.resolve(hit);
    return this.loader.loadAsync(url).then((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy());
      this.tex.set(url, t);
      return t;
    });
  }

  /** The shop reflected in itself: one cube shot from the aisle, with the bulbs turned up. */
  private reflections() {
    const hot = new THREE.Group();
    const ball = (x: number, y: number, z: number, r: number, c: THREE.Color) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
      m.position.set(x, y, z);
      hot.add(m);
    };
    const warm = new THREE.Color(20, 14, 8), violet = new THREE.Color(2.2, 0.9, 5);
    ball(-1, 2.17, -2.35, 0.09, warm);
    ball(2.3, 2.15, -5.85, 0.09, warm);
    ball(-0.4, 2.35, -4.8, 0.08, warm);
    const strip = (x: number, z: number, w: number, d: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), new THREE.MeshBasicMaterial({ color: violet, toneMapped: false }));
      m.position.set(x, 2.83, z);
      hot.add(m);
    };
    for (const s of [-3.6, 3.6]) strip(s, -3.9, 0.05, 7);
    strip(0, -7.5, 7, 0.05);
    this.scene.add(hot);
    this.outside.visible = false;
    const rt = new THREE.WebGLCubeRenderTarget(this.o.low ? 256 : 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const cube = new THREE.CubeCamera(0.05, 40, rt);
    cube.position.copy(mirror.uProbe.value);
    mirror.uEnvOn.value = 0;
    cube.update(this.r, this.scene);
    const gen = new THREE.PMREMGenerator(this.r);
    this.scene.environment = gen.fromCubemap(rt.texture).texture;
    gen.dispose();
    this.cube = rt;
    mirror.uEnv.value = rt.texture as THREE.CubeTexture;
    mirror.uEnvOn.value = 1;
    this.outside.visible = true;
    this.scene.remove(hot);
    hot.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose();
    });
  }
  private cube: THREE.WebGLCubeRenderTarget | null = null;

  private furnish() {
    const m = this.meta, [tx, ty] = m.tt;
    this.tt = makeTurntable();
    this.tt.platter.position.set(tx - 0.045, m.hifiZ + 0.082, -ty);
    this.tt.arm.position.set(tx + 0.165, m.hifiZ + 0.13, -(ty + 0.1));
    this.tt.platter.userData.hit = { kind: "platter", i: 0 };
    this.disc = makeDisc();
    this.disc.root.visible = false;
    this.disc.root.userData.hit = { kind: "platter", i: 0 };
    this.tape = makeTape();
    this.tape.setTitle("");
    this.tape.root.userData.hit = { kind: "deck", i: 0 };
    this.meters = makeMeters();
    this.meters.root.position.set(-0.851, m.hifiZ + 0.0775, -7.0383);
    this.scene.add(this.tt.platter, this.tt.arm, this.disc.root, this.tape.root, this.meters.root);
    // a press anywhere on the deck works, not only on the tape
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.17, 0.36), new THREE.MeshBasicMaterial({ visible: false }));
    deck.position.set(-0.8, m.hifiZ + 0.235, -7.22);
    deck.userData.hit = { kind: "deck", i: 0 };
    this.scene.add(deck);
    this.pick.push(this.tt.platter, this.disc.root, this.tape.root, deck);

    const dot = dotTexture();
    const halo = (x: number, y: number, z: number, s: number, c: number, o: number) => {
      const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: c, opacity: o, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      p.position.set(x, y, z);
      p.scale.setScalar(s);
      this.scene.add(p);
    };
    const bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 2), toneMapped: false }), ball = new THREE.SphereGeometry(0.0425, 20, 14);
    for (const [x, y, z, r] of [[-1, 2.12, -2.35, 0.17], [2.3, 2.1, -5.85, 0.17], [-0.4, 2.3, -4.8, 0.15]]) {
      const b = new THREE.Mesh(ball, bulb);
      b.position.set(x, y + 0.055, z);
      const beam = makeBeam(r * 0.95, r * 6.2, 1.5, 0xffc88a, this.o.low ? 0.085 : 0.1);
      beam.position.set(x, y + 0.005, z);
      this.scene.add(b, beam);
      halo(x, y + 0.03, z, 0.5, 0xffb765, 0.22);
    }
    // the register's window, and the record you brought up
    const { reg, lpad } = m;
    this.window = makeWindow(reg.w, reg.h);
    this.window.root.position.set(reg.x, m.counterZ + reg.dz, -(reg.y + 0.0665));
    this.window.say("OPEN");
    this.counterLp = new THREE.Mesh(sleeveGeometry(), [new THREE.MeshStandardMaterial({ color: 0x8d8478, roughness: 0.8, envMapIntensity: 0.4 }), paper(null, 0.5, !this.o.low), new THREE.MeshStandardMaterial({ color: 0x17101d })]);
    this.counterLp.rotation.set(-HALF, 0, 0.07);
    this.counterLp.position.set(lpad.x, m.counterZ + 0.007, -lpad.y + LP / 2);
    this.counterLp.visible = false;
    this.scene.add(this.window.root, this.counterLp);
    const n = this.o.low ? 40 : 90, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([(Math.random() - 0.5) * 6.6, 0.8 + Math.random() * 1.8, -0.8 - Math.random() * 6.4], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.motes = new THREE.Points(g, new THREE.PointsMaterial({ map: dot, size: 0.012, color: 0xffd9a8, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(this.motes);
  }

  private stock() {
    const { cards, cds, wall, posters, slots, easel } = this.o.stock, m = this.meta;
    const geo = sleeveGeometry(), card = sleeveGeometry(0.322, 0.374, 0.002);
    const edge = new THREE.MeshStandardMaterial({ color: 0x8d8478, roughness: 0.8, envMapIntensity: 0.4 });
    const tan = new THREE.MeshStandardMaterial({ color: 0xc9ad78, roughness: 0.9, envMapIntensity: 0.4 });
    const cardBack = paper(dividerTexture("", true), 0.85);
    this.room.push({ m: cardBack, base: new THREE.Color(0xffffff) });
    const foot = new THREE.Mesh(new THREE.PlaneGeometry(0.372, 0.36).rotateX(-HALF), new THREE.MeshBasicMaterial({ map: footTexture(), transparent: true, depthWrite: false, toneMapped: false }));
    foot.position.set(m.hero, m.bin[2] + 0.0155, -(m.bin[0] + 0.014) - 0.375 + 0.04);
    this.scene.add(foot);
    cards.forEach((c, i) => {
      const root = new THREE.Group();
      let obj: CardObj;
      if (c.type === "divider") {
        const p = paper(dividerTexture(c.label), 0.85);
        obj = { root, mesh: new THREE.Mesh(card, [tan, p, cardBack]), front: p };
      } else {
        const front = paper(null, 0.5, !this.o.low), back = paper(null, 0.55, !this.o.low, 0.1); // the back is for reading
        obj = { root, mesh: new THREE.Mesh(geo, [edge, front, back]), front, back };
        void this.image(this.o.cover(c.sleeve.cover)).then((t) => {
          front.map = t;
          front.color.set(0xffffff);
          front.needsUpdate = true;
          back.map = backTexture(c.sleeve, t.image as CanvasImageSource, 0.4);
          back.color.set(0xffffff);
          back.needsUpdate = true;
        }).catch(() => {});
      }
      obj.mesh.userData.hit = { kind: "card", i };
      root.add(obj.mesh);
      this.scene.add(root);
      this.cards.push(obj);
      this.pick.push(obj.mesh);
    });

    // flat pictures around the room, tinted to the light on the wall they hang on
    const flat = (cover: string | null, size: number, p: THREE.Vector3, ry: number, rx: number, tint: number, hit?: Hit) => {
      const mat = new THREE.MeshBasicMaterial({ color: 0x120c18 });
      const q = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      q.position.copy(p);
      q.rotation.set(rx, ry, 0, "YXZ");
      if (hit) {
        q.userData.hit = hit;
        this.pick.push(q);
      }
      this.scene.add(q);
      void this.image(this.o.cover(cover)).then((t) => {
        mat.map = t;
        mat.color.set(tint);
        this.room.push({ m: mat, base: new THREE.Color(tint) });
        mat.needsUpdate = true;
      }).catch(() => {});
      return q;
    };
    const wl = m.wall;
    wall.slice(0, 5).forEach((s, i) => flat(s.cover, wl.size, V(wl.x + (i - (Math.min(5, wall.length) - 1) / 2) * wl.pitch, wl.z + 0.001 + wl.size / 2, -7.5425), 0, -0.07, 0xffe9d0, { kind: "wall", i }));
    posters.slice(0, 4).forEach((s, i) => flat(s.cover, 0.915, V(-3.685, 1.79, -(1.35 + i * 1.4)), HALF, 0, 0xcbb0a0, { kind: "poster", i }));
    slots.slice(0, 5).forEach((s, i) => {
      flat(s.cover, 0.178, V(3.3825, m.slotZ, -m.slots[i]), -HALF, 0, 0xf0dcc8, { kind: "slot", i });
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.036, 40, 12, 0, Math.PI * 2, 0, HALF).scale(1, 0.34, 1).rotateZ(HALF), new THREE.MeshStandardMaterial({ color: 0x6b3b0a, emissive: 0xff9226, roughness: 0.16, envMapIntensity: 1.3 }));
      b.position.set(3.3815, 1.29, -m.slots[i]);
      b.userData.hit = { kind: "slot", i };
      this.scene.add(b);
      this.buttons.push(b);
      this.pick.push(b);
    });
    if (easel) {
      const e = m.easel, q = flat(easel.cover, LP, V(e.x, m.counterZ + 0.027 + (LP / 2) * Math.cos(0.22), -(e.y - 0.0345 + (LP / 2) * Math.sin(0.22))), 0, -0.22, 0xdccab4, { kind: "easel", i: 0 });
      q.renderOrder = 1;
    }
    const gap = m.cdGap;
    cds.slice(0, 2).forEach((s, i) => {
      const c = makeCase(s, null, this.o.low);
      const home = V(3.585, m.cdRow + 0.0635, -(gap[1] - (gap[1] - gap[0]) * (0.25 + i * 0.5)));
      const homeQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, -HALF, 0, "YXZ"));
      c.root.traverse((x) => (x.userData.hit = { kind: "cd", i }));
      this.scene.add(c.root);
      this.cases.push({ ...c, home, homeQ });
      this.pick.push(c.root);
      void this.image(this.o.cover(s.cover, true)).then((t) => {
        c.cover.map = t;
        c.cover.color.set(0xffffff);
        c.cover.needsUpdate = true;
      }).catch(() => {});
    });
  }

  // ---------------------------------------------------------------- what the page tells it
  scroll(u: number, now = false) {
    this.uTo = u;
    if (now) {
      this.u = u;
      this.crate.set(detent(whereAt(this.o.stock.plan, u).card));
      this.crateLast = Math.round(this.crate.x);
      this.swing.set(doorFor(this.stand(u).eye.z));
    }
    if (this.queued && !now) this.queued.u = u;
    if (!this.flight) return;
    // changed your mind halfway: turn around from where you are
    if (outside(this.stand(u).eye.z) !== outside(this.stand(this.flight.to).eye.z)) this.fly(u);
    else this.flight.to = u;
  }

  private stand(u: number): Pose {
    return this.poseAt(u, { eye: V(), look: V(), fov: 0, sx: 0, sy: 0 });
  }

  /** Walk straight there instead of past every stop in between, after `wait` seconds. The street and the shop only meet at the door. */
  fly(u: number, dur = 1.15, wait = 0) {
    this.uTo = u;
    if (!this.o.calm && !this.ready && this.u < 0.05) this.queued = { u, dur }; // still loading: walk in once the lights are on
    if (this.o.calm || !this.ready) return this.queued ? undefined : this.scroll(u, true);
    const from = { ...this.pose, eye: this.pose.eye.clone(), look: this.pose.look.clone() };
    const door = outside(from.eye.z) !== outside(this.stand(u).eye.z);
    if (door) dur = Math.max(dur, from.eye.z > 4 || !outside(from.eye.z) ? 2.8 : 1.8);
    this.flight = { t: -wait / dur, dur, from, to: u, door };
    if (door) this.o.onWalk?.(dur);
  }

  pointer(x: number, y: number) {
    this.px.to = this.o.calm ? 0 : x;
    this.py.to = this.o.calm ? 0 : y;
  }

  hit(x: number, y: number): Hit | null {
    if (!this.ready) return null;
    this.ray.setFromCamera(new THREE.Vector2(x, y), this.cam);
    const h = this.ray.intersectObjects(this.pick, true)[0];
    let n: THREE.Object3D | null = h?.object ?? null;
    while (n && !n.userData.hit) n = n.parent;
    const hit = (n?.userData.hit as Hit) ?? null;
    if (hit && this.held && !this.held.leaving && hit.kind === this.held.kind && hit.i === this.held.i) return { kind: "held", i: 0 };
    return hit;
  }
  setHover(h: Hit | null) {
    this.hover = h;
  }

  take(kind: "card" | "cd", i: number) {
    this.putBack();
    const g = this.ghosts.findIndex((x) => x.kind === kind && x.i === i);
    const h: Held = g >= 0 ? this.ghosts.splice(g, 1)[0] : { kind, i, k: new Spring(0, 0.72, 0.92), yaw: new Spring(0, 0.6, 0.8), pitch: new Spring(0, 0.5, 1), open: new Spring(0, 0.75, 0.86), leaving: false };
    h.leaving = false;
    h.late = !!this.flight?.door;
    h.k.to = h.late ? 0 : 1;
    if (this.o.calm) h.k.set(1);
    this.held = h;
    if (!h.late) this.o.sfx.slide();
    const c = this.o.stock.cards[i];
    if (kind === "card" && c?.type === "sleeve") {
      const obj = this.cards[i];
      if (!obj.big) {
        obj.big = true;
        void this.image(this.o.cover(c.sleeve.cover, true)).then((t) => {
          if (obj.front) obj.front.map = t;
          if (obj.back) {
            obj.back.map?.dispose();
            obj.back.map = backTexture(c.sleeve, t.image as CanvasImageSource);
            obj.back.color.set(0xffffff);
            obj.back.needsUpdate = true;
          }
        }).catch(() => {});
      }
    }
  }
  putBack() {
    const h = this.held;
    if (!h) return;
    h.leaving = true;
    h.k.to = 0;
    h.open.to = 0;
    h.yaw.to = Math.round(h.yaw.x / (Math.PI * 2)) * Math.PI * 2;
    h.pitch.to = 0;
    if (this.o.calm) h.k.set(0);
    this.ghosts.push(h);
    this.held = null;
  }
  /** Turn it over, or open the jewel case. Returns true when the back (or inside) is showing. */
  turn(on: boolean) {
    const h = this.held;
    if (!h) return;
    if (h.kind === "cd") {
      h.open.to = on ? 1 : 0;
      this.o.sfx.snap();
    } else {
      const n = Math.round(h.yaw.to / Math.PI), odd = Math.abs(n % 2) === 1;
      if (odd !== on) h.yaw.to = (n + (on ? 1 : -1)) * Math.PI;
      this.o.sfx.turn();
    }
    if (this.o.calm) {
      h.yaw.set(h.yaw.to);
      h.open.set(h.open.to);
    }
  }
  /** Finger or mouse on the record: it follows, then falls to whichever side is closer, carrying the throw. */
  drag(dx: number, dy: number) {
    const h = this.held;
    if (!h) return;
    h.yaw.x += dx;
    h.yaw.to = h.yaw.x;
    h.yaw.v = 0;
    h.pitch.x = clamp(h.pitch.x + dy, -0.5, 0.5);
    h.pitch.to = h.pitch.x;
  }
  release(vx: number): boolean {
    const h = this.held;
    if (!h) return false;
    h.pitch.to = 0;
    h.yaw.v = vx;
    if (h.kind === "cd") {
      h.yaw.to = 0;
      return h.open.to > 0.5;
    }
    const n = Math.round((h.yaw.x + vx * 0.18) / Math.PI);
    h.yaw.to = n * Math.PI;
    return Math.abs(n % 2) === 1;
  }

  /** The record leaves the sleeve, crosses the shop and lands on the platter. Resolves when the needle is down. */
  drop(cover: string | null): Promise<void> {
    this.seq = null;
    void this.image(this.o.cover(cover)).then((t) => this.disc.setLabel(t)).catch(() => this.disc.setLabel(null));
    if (this.o.calm || !this.ready) {
      this.onPlatter = true;
      this.disc.root.visible = true;
      this.o.sfx.needle();
      return Promise.resolve();
    }
    const from = V(), q = new THREE.Quaternion();
    const h = this.held;
    if (h?.kind === "card") {
      const g = this.cards[h.i].root;
      g.getWorldQuaternion(q);
      from.set(0, LP / 2, 0).applyMatrix4(g.matrixWorld);
    } else if (h) {
      this.cases[h.i].root.getWorldQuaternion(q);
      this.cases[h.i].root.getWorldPosition(from);
    } else {
      this.cam.getWorldQuaternion(q);
      from.set(0, -0.02, -0.5).applyMatrix4(this.cam.matrixWorld);
    }
    // kept in camera space: the record is in your hands, so it comes along when you walk
    this.cam.worldToLocal(from);
    q.premultiply(this.cam.getWorldQuaternion(new THREE.Quaternion()).invert());
    this.o.sfx.slide();
    this.onPlatter = false;
    return new Promise((done) => {
      this.seq = { t: 0, from, fromQ: q, needle: done, dropped: false, sleeve: h };
    });
  }

  /** What you are buying: it lands on the mat and rings up in the window. */
  setCounter(s: Sleeve | null, price: string) {
    if (!this.ready) return;
    this.window.say(price || "OPEN");
    if (this.onCounter === (s?.id ?? null)) return;
    this.onCounter = s?.id ?? null;
    this.landing.set(0);
    if (!s) return;
    const m = (this.counterLp.material as THREE.Material[])[1] as ReturnType<typeof paper>;
    void this.image(this.o.cover(s.cover, true)).then((t) => {
      const had = !!m.map;
      m.map = t;
      m.color.set(0xffffff);
      if (!had) m.needsUpdate = true;
    }).catch(() => {});
  }

  setPlayer(p: { playing: boolean; progress: number; slowed: boolean; slot: number; title: string; cover: string | null; has: boolean }) {
    const was = this.player;
    this.player = p;
    if (!this.ready) return;
    if (p.slowed !== was.slowed || this.tapeTitle !== p.title) {
      if (this.tapeTitle !== p.title) this.tape.setTitle(p.title);
      this.tapeTitle = p.title;
      if (p.slowed !== was.slowed) this.o.sfx.clack();
      this.tapeIn.to = p.slowed ? 1 : 0;
      if (this.o.calm) this.tapeIn.set(this.tapeIn.to);
    }
    if (this.seq) return;
    if (p.has && this.label !== p.cover) {
      this.label = p.cover;
      void this.image(this.o.cover(p.cover)).then((t) => this.disc.setLabel(t)).catch(() => this.disc.setLabel(null));
    }
    this.onPlatter = p.has;
    this.disc.root.visible = p.has;
  }
  private tapeTitle = "";
  private label: string | null = null;

  // ---------------------------------------------------------------- each frame
  start() {
    if (this.running || this.dead) return;
    this.running = true;
    this.last = performance.now();
    const loop = (t: number) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - this.last) / 1000);
      this.last = t;
      if (!this.ready) return;
      this.frame(dt);
      // drop resolution when the device can't keep up, never below 1
      this.slow = lerp(this.slow, dt > 0.024 ? 1 : 0, 0.03);
      if (this.slow > 0.75 && (this.dpr > 1 || this.look.level > 1)) {
        if (this.dpr > 1) this.dpr = Math.max(1, this.dpr - 0.25);
        else this.look.level = 1;
        this.slow = 0;
        this.resize();
      }
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }
  resize() {
    const c = this.o.canvas;
    this.w = Math.max(1, c.clientWidth);
    this.h = Math.max(1, c.clientHeight);
    this.r.setPixelRatio(this.dpr);
    this.r.setSize(this.w, this.h, false);
    this.look.size(this.w * this.dpr, this.h * this.dpr);
    this.cam.aspect = this.w / this.h;
    if (this.ready && !this.running) this.frame(0);
  }
  private get tall() {
    return this.w / this.h < 0.9;
  }

  /** Vertical view angle that keeps `span` meters in the part of the frame the panel leaves free. */
  private fit(i: number): { fov: number; sx: number; sy: number; back: number } {
    const s = STOPS[i], dist = V(...s.eye).distanceTo(V(...s.look)), door = s.id === "door";
    const free = this.tall ? 0.94 : door ? 0.96 : 0.56;
    const need = 2 * Math.atan(s.span / 2 / dist / ((this.w / this.h) * free)) * THREE.MathUtils.RAD2DEG;
    const half = (d: number) => Math.tan((d * THREE.MathUtils.DEG2RAD) / 2);
    return { fov: clamp(Math.max(s.fov, need), 20, WIDEST), sx: this.tall || door ? 0 : 0.105, sy: this.tall ? (door ? 0.06 : 0.14) : 0, back: need > WIDEST ? half(need) / half(WIDEST) - 1 : 0 };
  }

  private poseAt(u: number, out: Pose): Pose {
    const w = whereAt(this.o.stock.plan, u), i = w.leg, prev = Math.max(0, i - 1);
    let t = w.t;
    if (this.o.calm) t = t < 0.5 ? 0 : 1;
    const e = t * t * (3 - 2 * t), a = this.fit(prev), b = this.fit(i);
    this.legs[i].eye.getPoint(e, out.eye);
    this.legs[i].look.getPoint(e, out.look);
    if (i === 0) {
      out.eye.set(...STOPS[0].eye);
      out.look.set(...STOPS[0].look);
    }
    out.eye.addScaledVector(V().subVectors(out.eye, out.look), lerp(a.back, b.back, e));
    out.fov = lerp(a.fov, b.fov, e);
    out.sx = lerp(a.sx, b.sx, e);
    out.sy = lerp(a.sy, b.sy, e);
    return out;
  }

  private handDistance(size: number, wide = 1): number {
    const v = Math.tan((this.cam.fov * Math.PI) / 360) * 2;
    return Math.max(size / (v * (this.tall ? 0.46 : 0.7)), (size * wide) / (v * this.cam.aspect * (this.tall ? 0.79 : 0.56)));
  }

  private cardPose(i: number, p: number, pos: THREE.Vector3): number {
    const m = this.meta, d = i - p, front = -(m.bin[0] + 0.014), base = m.bin[2] + 0.014;
    const rest = front - 0.375;
    const backZ = (q: number) => rest - (q < 1 ? 0.034 * q : 0.034 + (q - 1) * 0.0094);
    if (d >= 0) {
      pos.set(m.hero, base, backZ(d));
      return -LEAN;
    }
    // each one lands on top of the pile, so its height in the pile is its place in the crate
    const t = clamp(-d), up = i * 0.0044;
    pos.set(m.hero, base + (Math.sin(FWD) * up + 0.002) * t + Math.sin(t * Math.PI) * 0.012, rest + (0.036 - Math.cos(FWD) * up) * t);
    return lerp(-LEAN, FWD, t);
  }

  private frame(dt: number) {
    this.time += dt;
    const { plan, cards } = this.o.stock, sfx = this.o.sfx;
    // camera
    if (this.flight) {
      const f = this.flight;
      f.t += dt / f.dur;
      const e = smooth(0, 1, Math.max(0, f.t)), to = this.stand(f.to);
      let k = e;
      if (f.door) {
        if (!f.walk || f.walkTo !== f.to) f.walk = new DoorWalk(f.from, to);
        f.walkTo = f.to;
        k = f.walk.at(f.t, this.pose.eye, this.pose.look);
        if (!outside(f.from.eye.z)) k = 1 - k;
      } else {
        const mid = f.from.eye.clone().add(to.eye).multiplyScalar(0.5);
        mid.y = Math.max(mid.y, 1.72);
        this.pose.eye.copy(f.from.eye).multiplyScalar((1 - e) ** 2).addScaledVector(mid, 2 * e * (1 - e)).addScaledVector(to.eye, e * e);
        this.pose.look.lerpVectors(f.from.look, to.look, smooth(0, 0.85, f.t));
      }
      this.pose.fov = lerp(f.from.fov, to.fov, k);
      this.pose.sx = lerp(f.from.sx, to.sx, k);
      this.pose.sy = lerp(f.from.sy, to.sy, k);
      if (f.t >= 1) {
        this.u = f.to;
        this.flight = null;
      }
    } else {
      this.u = this.o.calm ? this.uTo : lerp(this.u, this.uTo, 1 - Math.exp(-dt * 8.5));
      this.poseAt(this.u, this.pose);
    }
    const moving = !!this.flight && this.flight.t > 0;
    const w = whereAt(plan, moving ? this.uTo : this.u);
    const inside = this.pose.eye.z < 0.2;
    this.px.step(dt);
    this.py.step(dt);
    const near = this.pose.eye.distanceTo(this.pose.look), sway = Math.min(0.32, near * 0.045) * (0.25 + 0.75 * smooth(0.5, 2.6, Math.abs(this.pose.eye.z)));
    const right = V().subVectors(this.pose.look, this.pose.eye).cross(UP).normalize();
    this.cam.position.copy(this.pose.eye).addScaledVector(right, this.px.x * sway).addScaledVector(UP, -this.py.x * sway * 0.5);
    if (dt > 0 && !this.o.calm) {
      const pace = Math.min(3, this.pose.eye.distanceTo(this.lastEye) / dt);
      this.walked += pace * dt;
      this.stride = lerp(this.stride, Math.min(1, pace / 1.1), 1 - Math.exp(-dt * 7));
      const still = this.time * 0.9;
      this.cam.position.y += Math.sin(this.walked * 5.4) * 0.011 * this.stride + Math.sin(still) * 0.0016;
      this.cam.position.addScaledVector(right, Math.sin(this.walked * 2.7) * 0.012 * this.stride + Math.sin(still * 0.63) * 0.0018);
    }
    this.lastEye.copy(this.pose.eye);
    this.cam.fov = this.pose.fov;
    this.cam.setViewOffset(this.w, this.h, -this.pose.sx * this.w, this.pose.sy * this.h, this.w, this.h);
    this.cam.lookAt(this.pose.look);
    this.cam.rotateZ(clamp(-this.px.v * 0.006, -0.012, 0.012));
    this.cam.updateMatrixWorld();

    // street, door, sign
    this.swing.to = Math.max(doorFor(this.pose.eye.z), this.hover?.kind === "door" ? 0.07 : 0); // ajar under the pointer
    if (this.o.calm) this.swing.set(this.swing.to);
    this.swing.step(dt);
    this.swing.x = Math.max(this.swing.x, smooth(1.5, 0.1, this.pose.eye.z)); // never in the way of someone in a hurry
    this.door.rotation.y = -1.95 * this.swing.x;
    const openNow = this.door.rotation.y < -0.35;
    if (openNow && !this.belled) sfx.bell();
    this.belled = openNow;
    this.outside.visible = this.pose.eye.z > -2.4;
    if (this.outside.visible) {
      const t = this.time, buzz = t < 0.9 ? (Math.sin(t * 61) > 0.2 || t > 0.62 ? 1 : 0.12) : 1 - 0.03 * Math.sin(t * 23) * Math.sin(t * 7.3), second = t < 1.5 ? (t < 1.05 ? 0.1 : Math.sin(t * 77) > -0.1 ? 1 : 0.15) : 1;
      const k = this.o.calm ? [1, 1] : [buzz, second];
      this.neon.forEach((n, i) => (n.mesh.material as THREE.MeshBasicMaterial).color.copy(n.base).multiplyScalar(k[i]));
      this.glow.material.opacity = 0.3 * (k[0] + k[1]);
      this.puddles.visible = this.pose.eye.z > 0.1;
    }
    const lamp = STOPS[w.leg].lamp;
    this.key.position.lerp(V(...lamp), 1 - Math.exp(-dt * 6 || -9));
    this.key.intensity = inside ? 4 - 1.5 * clamp(this.focus.x) : 8;
    this.rim.intensity = inside ? 0.25 + 0.55 * clamp(this.focus.x) : 0;
    this.rim.position.copy(this.cam.position).addScaledVector(right, -1.1).addScaledVector(UP, 0.5).lerp(this.pose.look, 0.34);
    if (this.held?.late && (!this.flight || this.flight.t > 0.8)) {
      this.held.late = false;
      this.held.k.to = 1;
      sfx.slide();
    }
    this.focus.to = this.held && !this.held.late ? 1 : 0;
    this.focus.step(dt);
    const back = 1 - 0.5 * clamp(this.focus.x);
    for (const x of this.room) x.m.color.copy(x.base).multiplyScalar(back);

    // crate
    this.crate.to = detent(this.flight ? whereAt(plan, this.uTo).card : w.card);
    this.crate.step(dt);
    const now = Math.round(this.crate.x);
    if (now !== this.crateLast && dt > 0) {
      if (w.stop === "crates" && !this.flight) sfx.flip(clamp(Math.abs(this.crate.v) / 14));
      this.crateLast = now;
    }
    const hoverCard = this.hover?.kind === "card" && this.hover.i === now;
    this.lift.to = hoverCard ? 1 : 0;
    this.lift.step(dt);
    const showCrate = w.leg <= 2 || this.flight || this.held || this.ghosts.length;
    const pos = V(), q = new THREE.Quaternion(), E = new THREE.Euler();
    this.cards.forEach((c, i) => {
      c.root.visible = !!showCrate;
      const a = this.cardPose(i, this.crate.x, pos);
      const d = i - this.crate.x;
      if (i === now) pos.addScaledVector(V(0, Math.cos(a), Math.sin(a)), this.lift.x * 0.016);
      c.root.position.copy(pos);
      c.root.quaternion.setFromEuler(E.set(a, 0, cards[i].type === "sleeve" ? Math.sin(i * 12.9) * 0.012 : 0));
      const s = d < -0.5 ? 0.3 : clamp(0.5 + d * 0.2, 0.5, 1);
      const dim = this.held?.kind === "card" && this.held.i === i ? 1 : back;
      if (c.front) {
        c.front.shade.value = s;
        if (c.front.map) c.front.color.setScalar(dim);
      }
      if (c.back) {
        c.back.shade.value = d < -0.5 ? 0 : s;
        if (c.back.map) c.back.color.setScalar(dim);
      }
    });
    this.cases.forEach((c) => {
      c.root.position.copy(c.home);
      c.root.quaternion.copy(c.homeQ);
      c.lid.rotation.y = 0;
    });

    // whatever is in hand, and whatever is on its way back
    for (const h of [...this.ghosts, ...(this.held ? [this.held] : [])]) {
      h.k.step(dt);
      h.yaw.step(dt);
      h.pitch.step(dt);
      h.open.step(dt);
      const obj = h.kind === "card" ? this.cards[h.i]?.root : this.cases[h.i]?.root;
      if (!obj) continue;
      const k = h.k.x, isCard = h.kind === "card", size = isCard ? LP : 0.125, wide = isCard ? 1 : 1 + h.open.x * (this.tall ? 1.15 : 1.6);
      const up = V(0, 1, 0).applyQuaternion(obj.quaternion), out = isCard ? smooth(0, 0.5, k) * 0.3 : 0, go = isCard ? smooth(0.22, 1, k) : smooth(0, 1, k);
      const away = isCard ? V() : V(-0.12, 0, 0).multiplyScalar(Math.sin(clamp(k) * Math.PI));
      const home = obj.position.clone().addScaledVector(up, out + (isCard ? size / 2 : 0)).add(away);
      if (h === this.held) this.handAt = this.handDistance(size, wide);
      const hand = V(isCard ? 0 : h.open.x * (this.tall ? 0.071 : 0.08), 0, -this.handDistance(size, wide)).applyMatrix4(this.cam.matrixWorld);
      const bob = this.o.calm ? 0 : Math.sin(this.time * 1.3) * 0.0022;
      hand.y += bob;
      const hq = this.cam.quaternion.clone().multiply(q.setFromEuler(E.set(h.pitch.x + (this.o.calm ? 0 : -this.py.x * 0.1), h.yaw.x + (this.o.calm ? 0 : this.px.x * 0.16), 0, "XYZ")));
      const center = home.lerp(hand, go + (k > 1 ? k - 1 : 0) * 0.4);
      obj.quaternion.slerp(hq, clamp(go));
      obj.position.copy(center);
      if (isCard) {
        obj.position.addScaledVector(V(0, 1, 0).applyQuaternion(obj.quaternion), -size / 2);
        const c = this.cards[h.i];
        const s = (1 - clamp(k * 2)) * 0.5;
        if (c.front) c.front.shade.value = s;
        if (c.back) c.back.shade.value = s;
      } else {
        this.cases[h.i].lid.rotation.y = -2.78 * h.open.x;
        this.cases[h.i].disc.rotation.z = -h.open.x * 1.8;
      }
    }
    this.ghosts = this.ghosts.filter((h) => !(h.k.x < 0.004 && h.k.to === 0 && Math.abs(h.k.v) < 0.05));

    this.hifi(dt);

    this.buttons.forEach((b, i) => {
      const on = this.player.slot === i, hot = this.hover?.kind === "slot" && this.hover.i === i;
      const g = on ? (this.player.playing ? 2.5 + 0.6 * Math.sin(this.time * 7) : 1.7) : hot ? 1.3 : 0.24;
      b.material.emissiveIntensity = lerp(b.material.emissiveIntensity, g, dt > 0 ? 1 - Math.exp(-dt * 14) : 1);
    });
    // the record you are buying comes down on the mat when you get there
    this.landing.to = this.onCounter && w.stop === "counter" ? 1 : 0;
    this.landing.step(dt);
    const down = this.o.calm ? this.landing.to : this.landing.x;
    this.counterLp.visible = down > 0.01;
    this.counterLp.position.y = this.meta.counterZ + 0.007 + Math.max(0, 1 - down) * 0.3;
    this.counterLp.rotation.set(-HALF + Math.max(0, 1 - down) * 0.9, 0, 0.07);

    const arr = this.motes.geometry.attributes.position as THREE.BufferAttribute;
    if (!this.o.calm) {
      for (let i = 0; i < arr.count; i++) {
        let y = arr.getY(i) - dt * (0.006 + (i % 7) * 0.0016);
        if (y < 0.7) y = 2.6;
        arr.setY(i, y);
        arr.setX(i, arr.getX(i) + Math.sin(this.time * 0.3 + i) * dt * 0.006);
      }
      arr.needsUpdate = true;
    }
    // focus on what is in your hands, or on the shelf you are standing at
    const f = clamp(this.focus.x), l = this.look.lens, door = clamp((this.pose.eye.z - 0.4) / 3);
    l.focus = 1 / lerp(1 / Math.max(0.2, near), 1 / this.handAt, f);
    l.strength = lerp(0.85, 0.95, f) * (1 - door);
    l.dead = lerp(0.36, 0.5, f);
    l.most = lerp(0.7, 1, f);
    this.look.bloom = lerp(0.62, 0.8, door);
    this.look.render(this.scene, this.cam, this.time);
  }

  private hifi(dt: number) {
    const { platter, arm, swing, length: L } = this.tt, p = this.player, d = this.disc.root;
    const s = this.seq, playing = p.playing && this.onPlatter;
    this.spin.to = playing || (s && s.t > 1.7) ? (p.slowed ? 0.82 : 1) : 0;
    this.spin.step(dt);
    platter.rotation.y -= this.spin.x * 3.49 * dt;
    const bed = platter.position.clone().add(V(0, 0.0214, 0));
    // where the needle sits for a point in the song, by the law of cosines
    const dx = platter.position.x - arm.position.x, dz = platter.position.z - arm.position.z, D = Math.hypot(dx, dz), toC = Math.atan2(dz, dx);
    const angle = (r: number) => Math.acos(clamp((L * L + D * D - r * r) / (2 * L * D), -1, 1));
    const groove = angle(lerp(0.144, 0.064, clamp(p.progress)));
    const REST = 1.09;
    if (s) {
      s.t += dt;
      const t = s.t;
      if (t > 0.42 && s.sleeve) {
        if (this.held === s.sleeve) this.putBack();
        s.sleeve = null;
      }
      this.armAt.to = t < 1.72 ? REST : angle(0.146);
      this.armLift.to = t < 2.2 ? 1 : 0;
      d.visible = true;
      // out of the sleeve to the right, carried in view, then down onto the platter
      const cq = this.cam.quaternion, side = V(1, 0, 0).applyQuaternion(s.fromQ);
      const out = s.from.clone().addScaledVector(side, smooth(0, 0.45, t) * 0.27).applyMatrix4(this.cam.matrixWorld);
      const carry = V(0.02, -0.015, -0.62).applyMatrix4(this.cam.matrixWorld);
      const a = smooth(0.4, 0.9, t), b = smooth(1.3, 1.86, t);
      const face = cq.clone().multiply(s.fromQ).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), HALF));
      const tilt = this.cam.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(HALF - 0.62, 0, 0.2)));
      d.position.copy(out.lerp(carry, a).lerp(bed, b));
      d.position.y += Math.sin(b * Math.PI) * 0.09;
      d.quaternion.copy(face.slerp(tilt, a).slerp(platter.quaternion, b));
      if (t >= 2.32 && !s.dropped) {
        s.dropped = true;
        this.o.sfx.needle();
        this.onPlatter = true;
        s.needle();
      }
      if (t > 2.5) this.seq = null;
    } else {
      d.visible = this.onPlatter;
      d.position.copy(bed);
      d.quaternion.copy(platter.quaternion);
      const live = this.onPlatter && (p.playing || p.progress > 0);
      this.armAt.to = live ? groove : REST;
      // over the record only when lowered: lift, swing, then down
      this.armLift.to = p.playing && live && Math.abs(this.armAt.x - this.armAt.to) < 0.05 ? 0 : 1;
      if (this.o.calm) {
        this.armAt.set(this.armAt.to);
        this.armLift.set(live && p.playing ? 0 : 1);
      }
    }
    this.armAt.step(dt);
    this.armLift.step(dt);
    swing.rotation.set(0, -(toC - this.armAt.x), 0);
    swing.rotateZ(this.armLift.x * 0.062 - 0.036);

    // tape: lying on the deck, or in the well and turning
    this.tapeIn.step(dt);
    const k = this.tapeIn.x, z = this.meta.hifiZ, tr = this.tape.root;
    tr.position.set(lerp(-0.83, -0.925, smooth(0, 0.75, k)), lerp(z + 0.319, z + 0.246, smooth(0.35, 1, k)) + Math.sin(clamp(k) * Math.PI) * 0.09, lerp(-7.17, -7.0295, smooth(0, 0.6, k)));
    tr.rotation.set(lerp(-HALF, 0, smooth(0.05, 0.7, k)), 0, lerp(0.32, 0, smooth(0, 0.6, k)));
    if (p.slowed && playing) for (const r of this.tape.reels) r.rotation.z -= dt * 2.6;

    const on = this.spin.x;
    this.meters.face.color.setRGB(lerp(0.34, 1.5, on), lerp(0.27, 1.4, on), lerp(0.2, 1.25, on));
    this.meters.needles.forEach((n, i) => {
      const beat = playing ? 0.45 + 0.28 * Math.sin(this.time * (p.slowed ? 7 : 8.6) + i * 0.7) * Math.sin(this.time * 2.3 + i) + 0.14 * Math.sin(this.time * 21 + i * 2) : 0;
      n.rotation.z = lerp(n.rotation.z, 0.72 - beat * 1.35, 1 - Math.exp(-dt * 14));
    });
  }

  /** For tests and stills: jump to a scroll position and settle everything. */
  settle(seconds = 1.5) {
    for (let i = 0; i < seconds * 60; i++) this.frame(1 / 60);
  }

  dispose() {
    this.dead = true;
    this.stop();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const x of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
        (x as THREE.MeshBasicMaterial).map?.dispose();
        x.dispose();
      }
    });
    this.tex.forEach((t) => t.dispose());
    this.scene.environment?.dispose();
    this.cube?.dispose();
    mirror.uEnv.value = null;
    mirror.uEnvOn.value = 0;
    this.look.dispose();
    this.r.dispose();
  }
}

export type { StopId };
